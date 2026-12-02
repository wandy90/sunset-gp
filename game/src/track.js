// The circuit: a Catmull-Rom spline through the control points, sampled into a
// dense centreline so every car can ask "where am I on the track?" in one scan.
// One file, one job: geometry only — no cars, no rules.
import { BOOST_FRACTIONS, TRACK_POINTS, TRACK_WIDTH } from './config.js';

/** One Catmull-Rom segment point. */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/**
 * Build the track from the control points.
 * @returns {{ samples, length, pads, startAngle, bounds }}
 *   samples: dense centreline points {x, y, angle, s, curve} every ~8 px;
 *   pads: boost pads {x, y, angle, s}; startAngle: heading at the line.
 */
export function buildTrack() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const raw = [];
  const SEGMENTS = 24;
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let k = 0; k < SEGMENTS; k += 1) raw.push(catmullRom(p0, p1, p2, p3, k / SEGMENTS));
  }
  // Resample to even spacing so `s` is true distance along the line.
  const samples = [];
  let total = 0;
  for (let i = 0; i < raw.length; i += 1) {
    const a = raw[i];
    const b = raw[(i + 1) % raw.length];
    total += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const SPACING = 8;
  const count = Math.max(8, Math.round(total / SPACING));
  let seg = 0;
  let segStart = 0;
  let segLen = Math.hypot(raw[1][0] - raw[0][0], raw[1][1] - raw[0][1]);
  for (let i = 0; i < count; i += 1) {
    const target = (i / count) * total;
    while (segStart + segLen < target) {
      segStart += segLen;
      seg = (seg + 1) % raw.length;
      const a = raw[seg];
      const b = raw[(seg + 1) % raw.length];
      segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    const t = segLen === 0 ? 0 : (target - segStart) / segLen;
    const a = raw[seg];
    const b = raw[(seg + 1) % raw.length];
    const x = a[0] + (b[0] - a[0]) * t;
    const y = a[1] + (b[1] - a[1]) * t;
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
    samples.push({ x, y, angle, s: target, curve: 0 });
  }
  // Curvature at each sample: how sharply the line turns ahead — the AI brakes for it.
  for (let i = 0; i < samples.length; i += 1) {
    const prev = samples[(i - 6 + samples.length) % samples.length];
    const next = samples[(i + 6) % samples.length];
    let d = next.angle - prev.angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    samples[i].curve = Math.abs(d) / 12;
  }
  const length = total;
  const pads = BOOST_FRACTIONS.map((f) => {
    const s = f * length;
    const p = pointAt(samples, length, s);
    return { x: p.x, y: p.y, angle: p.angle, s };
  });
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of samples) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  return {
    samples,
    length,
    pads,
    startAngle: samples[0].angle,
    bounds: { minX, minY, maxX, maxY },
  };
}

/** Centreline point (with heading and curvature) at distance `s` along the track. */
export function pointAt(samples, length, s) {
  const wrapped = ((s % length) + length) % length;
  const index = Math.floor((wrapped / length) * samples.length) % samples.length;
  return samples[index];
}

/**
 * Where a world point sits on the track: its distance `s` along the centreline,
 * how far off the centre it is (`lateral`, negative = left of driving direction)
 * and the straight-line distance to the centre.
 */
export function locateOnTrack(track, x, y) {
  const { samples, length } = track;
  let best = 0;
  let bestD2 = Infinity;
  for (let i = 0; i < samples.length; i += 1) {
    const dx = samples[i].x - x;
    const dy = samples[i].y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = i;
    }
  }
  const p = samples[best];
  const nx = -Math.sin(p.angle);
  const ny = Math.cos(p.angle);
  return {
    s: p.s,
    index: best,
    lateral: (x - p.x) * nx + (y - p.y) * ny,
    distance: Math.sqrt(bestD2),
    point: p,
  };
}

/** True when a world point is on the asphalt (inside the track edges). */
export function isOnTrack(track, x, y) {
  return locateOnTrack(track, x, y).distance <= TRACK_WIDTH / 2;
}

/** The boost pad under a car, if any (pads are wide chevrons across the road). */
export function padUnderCar(track, x, y) {
  for (const pad of track.pads) {
    const dx = x - pad.x;
    const dy = y - pad.y;
    const along = dx * Math.cos(pad.angle) + dy * Math.sin(pad.angle);
    const across = -dx * Math.sin(pad.angle) + dy * Math.cos(pad.angle);
    if (Math.abs(along) < 34 && Math.abs(across) < TRACK_WIDTH / 2 - 6) return pad;
  }
  return null;
}
