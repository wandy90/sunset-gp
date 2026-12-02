// One racing car: its pose, its speed, and the arcade physics that move it.
// Throttle, steering and drift go in; a car that slides, grips and boosts comes out.
import { PHYSICS, TRACK_WIDTH } from './config.js';
import { locateOnTrack, padUnderCar } from './track.js';

/** A fresh car on the grid, facing down the straight. */
export function createCar(def, x, y, angle) {
  return {
    def,
    name: def.name,
    x,
    y,
    angle,
    speed: 0,
    vx: 0,
    vy: 0,
    drifting: false,
    offTrack: false,
    boost: 0,
    boostCooldown: 0,
    distance: 0,
    lap: 0,
    finished: false,
    finishTime: 0,
    lapTimes: [],
    lapStart: 0,
    lastS: 0,
    spin: 0,
  };
}

/** Wrap an angle difference into (-PI, PI]. */
export function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d <= -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Advance one car a fixed step. `ctl` is {throttle (-1..1), steer (-1..1), drift}.
 * Returns events the race needs: { boosted, offTrack }.
 */
export function stepCar(car, ctl, track, dt) {
  const events = { boosted: false, offTrack: false };
  const def = car.def;
  const speedSign = car.speed >= 0 ? 1 : -1;
  const speedAbs = Math.abs(car.speed);

  // Longitudinal: throttle, braking, reverse, and the boost shove.
  let top = def.topSpeed + (car.boost > 0 ? PHYSICS.boostTop : 0);
  if (car.offTrack) top *= PHYSICS.offTrackMax;
  if (ctl.throttle > 0) {
    car.speed += ctl.throttle * def.accel * dt * (car.boost > 0 ? 1.35 : 1);
    if (car.boost > 0) car.speed += PHYSICS.boostAccel * dt;
  } else if (ctl.throttle < 0) {
    if (car.speed > 12) car.speed += ctl.throttle * PHYSICS.brake * dt;
    else car.speed = Math.max(-PHYSICS.reverseMax, car.speed + ctl.throttle * def.accel * 0.6 * dt);
  } else {
    car.speed -= car.speed * 0.25 * dt;
  }
  if (car.speed > top) car.speed = Math.max(top, car.speed - PHYSICS.brake * 1.4 * dt);
  if (car.speed < -PHYSICS.reverseMax) car.speed = -PHYSICS.reverseMax;

  // Steering: sharper at speed, sharper still while drifting, dead at a standstill.
  const speedFactor = Math.min(1, speedAbs / 240);
  car.drifting = Boolean(ctl.drift) && speedAbs > 210 && ctl.throttle > 0;
  const turnRate = PHYSICS.maxTurn * (car.drifting ? PHYSICS.driftTurn : 1) * speedFactor;
  car.angle += ctl.steer * turnRate * dt * speedSign;
  if (car.spin !== 0) {
    car.angle += car.spin * dt;
    car.spin *= Math.max(0, 1 - 3 * dt);
    if (Math.abs(car.spin) < 0.05) car.spin = 0;
  }

  // Velocity chases the heading: grip pulls it in fast, a drift lets it slide.
  const grip = (car.drifting ? PHYSICS.driftGrip : def.grip) * dt;
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const k = Math.min(1, grip);
  car.vx += (fx * car.speed - car.vx) * k;
  car.vy += (fy * car.speed - car.vy) * k;
  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Off the asphalt the car drags and its top speed is cut; on a pad it boosts.
  const loc = locateOnTrack(track, car.x, car.y);
  car.offTrack = loc.distance > TRACK_WIDTH / 2 + 4;
  if (car.offTrack) {
    car.speed -= car.speed * PHYSICS.offTrackDrag * dt;
    events.offTrack = true;
  }
  car.boost = Math.max(0, car.boost - dt);
  car.boostCooldown = Math.max(0, car.boostCooldown - dt);
  const pad = padUnderCar(track, car.x, car.y);
  if (pad && car.boostCooldown <= 0 && car.speed > 60) {
    car.boost = PHYSICS.boostSeconds;
    car.boostCooldown = PHYSICS.boostSeconds + 0.8;
    events.boosted = true;
  }

  // Unwrapped distance along the track, so laps and positions never jump.
  let ds = loc.s - car.lastS;
  if (ds < -track.length / 2) ds += track.length;
  else if (ds > track.length / 2) ds -= track.length;
  car.distance += ds;
  car.lastS = loc.s;
  return events;
}

/** Push two overlapping cars apart and trade a little speed between them. */
export function separateCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = 44;
  if (d === 0 || d >= min) return false;
  const push = (min - d) / 2;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const avg = (a.speed + b.speed) / 2;
  a.speed = avg + (a.speed - avg) * 0.5;
  b.speed = avg + (b.speed - avg) * 0.5;
  return true;
}
