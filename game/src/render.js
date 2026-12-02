// Everything the eye sees: the dusk world, the neon circuit, the cars, the
// particles, the HUD, the minimap and the title / pause / results screens.
// One file, one job: drawing only — it never moves a car or keeps score.
import { CAMERA, LAPS, PALETTE, TRACK_WIDTH, WORLD } from './config.js';
import { bestLapOf, formatTime, lapOf, positionsOf } from './race.js';
import { createRandom } from './random.js';

/** Build the renderer for a canvas; it tracks its own size and camera. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const stars = [];
  const rng = createRandom(20261202);
  for (let i = 0; i < 260; i += 1) {
    stars.push({ x: rng() * WORLD.width, y: rng() * WORLD.height, r: 0.6 + rng() * 1.6, tw: rng() * Math.PI * 2 });
  }
  let view = { w: 1280, h: 720, dpr: 1 };
  let camera = { x: 1200, y: 800, zoom: 0.9 };

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    view = { w, h, dpr };
  }
  resize();
  window.addEventListener('resize', resize);

  /** Snap the camera onto the player at once (staged shots simulate without painting). */
  function snapCamera(race) {
    const p = race.player;
    camera.x = p.x + p.vx * CAMERA.lookAhead;
    camera.y = p.y + p.vy * CAMERA.lookAhead;
    camera.zoom = CAMERA.zoomBase + (CAMERA.zoomFast - CAMERA.zoomBase) * Math.min(1, Math.abs(p.speed) / 400);
  }

  /** Where the camera sits this frame, chasing the player. */
  function updateCamera(race) {
    const p = race.player;
    const speed = Math.abs(p.speed);
    const t = Math.min(1, speed / 400);
    const zoom = CAMERA.zoomBase + (CAMERA.zoomFast - CAMERA.zoomBase) * t;
    const tx = p.x + p.vx * CAMERA.lookAhead;
    const ty = p.y + p.vy * CAMERA.lookAhead;
    camera.x += (tx - camera.x) * 0.12;
    camera.y += (ty - camera.y) * 0.12;
    camera.zoom += (zoom - camera.zoom) * 0.08;
  }

  /** Canvas pixels -> world coordinates, for mouse steering. */
  function screenToWorld(x, y) {
    const sx = (x - view.w / 2) / camera.zoom + camera.x;
    const sy = (y - view.h / 2) / camera.zoom + camera.y;
    return { x: sx, y: sy };
  }

  /** The path of the centreline, as a canvas Path2D. */
  function trackPath(track) {
    const path = new Path2D();
    const s = track.samples;
    path.moveTo(s[0].x, s[0].y);
    for (let i = 1; i < s.length; i += 1) path.lineTo(s[i].x, s[i].y);
    path.closePath();
    return path;
  }

  function drawGround(race) {
    const { w, h } = view;
    // Stars and the low sun live in the world, so they parallax with the camera.
    // (The sky gradient itself is painted in screen space by draw().)
    for (const st of stars) {
      const a = 0.35 + 0.3 * Math.sin(race.time * 0.8 + st.tw);
      ctx.fillStyle = `rgba(245, 240, 255, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
    const sun = ctx.createRadialGradient(330, 210, 10, 330, 210, 420);
    sun.addColorStop(0, 'rgba(255, 209, 102, 0.85)');
    sun.addColorStop(0.25, 'rgba(255, 122, 61, 0.5)');
    sun.addColorStop(0.6, 'rgba(255, 46, 99, 0.16)');
    sun.addColorStop(1, 'rgba(255, 46, 99, 0)');
    ctx.fillStyle = sun;
    ctx.beginPath();
    ctx.arc(330, 210, 420, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.sunCore;
    ctx.beginPath();
    ctx.arc(330, 210, 74, 0, Math.PI * 2);
    ctx.fill();
    // Faint dot-grid ground so the dirt reads as ground, not void.
    const step = 110;
    const x0 = Math.floor((camera.x - w / 2 / camera.zoom) / step) * step;
    const x1 = camera.x + w / 2 / camera.zoom;
    const y0 = Math.floor((camera.y - h / 2 / camera.zoom) / step) * step;
    const y1 = camera.y + h / 2 / camera.zoom;
    ctx.fillStyle = PALETTE.groundDot;
    for (let gx = x0; gx < x1; gx += step) {
      for (let gy = y0; gy < y1; gy += step) {
        if (((gx * 73856093) ^ (gy * 19349663)) % 5 === 0) {
          ctx.beginPath();
          ctx.arc(gx, gy, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function drawTrack(race) {
    const track = race.track;
    const path = trackPath(track);
    // Kerbs: alternating red / white dashes hugging the asphalt.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = PALETTE.kerbA;
    ctx.lineWidth = TRACK_WIDTH + 18;
    ctx.setLineDash([30, 30]);
    ctx.stroke(path);
    ctx.strokeStyle = PALETTE.kerbB;
    ctx.lineDashOffset = 30;
    ctx.stroke(path);
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
    // Asphalt, then the neon edges that make the circuit glow at dusk.
    ctx.strokeStyle = PALETTE.asphalt;
    ctx.lineWidth = TRACK_WIDTH;
    ctx.stroke(path);
    ctx.strokeStyle = PALETTE.asphaltEdge;
    ctx.lineWidth = TRACK_WIDTH - 14;
    ctx.stroke(path);
    ctx.strokeStyle = PALETTE.edgeOuter;
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.85;
    ctx.stroke(path);
    ctx.globalAlpha = 1;
    // Centre dashes, faint, so the racing line reads at a glance.
    ctx.strokeStyle = 'rgba(245, 240, 255, 0.28)';
    ctx.lineWidth = 3;
    ctx.setLineDash([26, 34]);
    ctx.stroke(path);
    ctx.setLineDash([]);
    drawBoostPads(race);
    drawFinishLine(race);
  }

  function drawBoostPads(race) {
    const pulse = 0.65 + 0.35 * Math.sin(race.time * 5);
    for (const pad of race.track.pads) {
      ctx.save();
      ctx.translate(pad.x, pad.y);
      ctx.rotate(pad.angle);
      ctx.fillStyle = `rgba(34, 211, 238, ${(0.28 * pulse).toFixed(3)})`;
      ctx.fillRect(-34, -TRACK_WIDTH / 2 + 8, 68, TRACK_WIDTH - 16);
      ctx.fillStyle = `rgba(165, 243, 252, ${(0.9 * pulse).toFixed(3)})`;
      for (let i = -1; i <= 1; i += 1) {
        const y = i * 34;
        ctx.beginPath();
        ctx.moveTo(-16, y - 14);
        ctx.lineTo(10, y);
        ctx.lineTo(-16, y + 14);
        ctx.lineTo(-6, y);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawFinishLine(race) {
    const p = race.track.samples[0];
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    const cols = 8;
    const rows = 2;
    const cw = TRACK_WIDTH / cols;
    const ch = 16;
    for (let c = 0; c < cols; c += 1) {
      for (let r = 0; r < rows; r += 1) {
        ctx.fillStyle = (c + r) % 2 === 0 ? PALETTE.finishA : PALETTE.finishB;
        ctx.fillRect(-ch + r * ch, -TRACK_WIDTH / 2 + c * cw, ch, cw);
      }
    }
    ctx.restore();
  }

  function drawSkidsAndParticles(race) {
    const p = race.particles;
    ctx.fillStyle = 'rgba(10, 6, 20, 0.5)';
    for (const s of p.skids) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, s.life / s.max) * 0.55;
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      ctx.fillRect(-14, -3, 28, 6);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    for (const s of p.smoke) {
      ctx.fillStyle = s.dark ? `rgba(60, 48, 80, ${(0.35 * s.life / s.max).toFixed(3)})` : `rgba(200, 190, 220, ${(0.3 * s.life / s.max).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const s of p.flames) {
      const a = s.life / s.max;
      ctx.fillStyle = `rgba(255, ${Math.round(140 + 80 * a)}, 40, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * a, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const s of p.sparks) {
      ctx.fillStyle = `rgba(255, 220, 120, ${(s.life / s.max).toFixed(3)})`;
      ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
    }
    for (const s of p.confetti) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.life * s.spin);
      ctx.fillStyle = s.color;
      ctx.globalAlpha = Math.min(1, s.life);
      ctx.fillRect(-s.size / 2, -s.size / 2, s.size, s.size * 0.6);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawCar(car, isPlayer, time) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    // Headlight cones into the dusk.
    const beam = ctx.createLinearGradient(20, 0, 130, 0);
    beam.addColorStop(0, 'rgba(255, 240, 180, 0.20)');
    beam.addColorStop(1, 'rgba(255, 240, 180, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(18, -7);
    ctx.lineTo(130, -34);
    ctx.lineTo(130, 34);
    ctx.lineTo(18, 7);
    ctx.closePath();
    ctx.fill();
    // Glow, body, cabin, stripe, number.
    ctx.shadowColor = car.def.color;
    ctx.shadowBlur = isPlayer ? 26 : 14;
    ctx.fillStyle = car.def.color;
    roundRect(-22, -12, 44, 24, 8);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = car.def.dark;
    roundRect(-22, -12, 44, 24, 8);
    ctx.globalAlpha = 0.35;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(12, 8, 28, 0.85)';
    roundRect(-2, -9, 13, 18, 5);
    ctx.fill();
    ctx.fillStyle = 'rgba(245, 240, 255, 0.9)';
    ctx.fillRect(-22, -3, 44, 6);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(car.name[0], -13, 0.5);
    if (isPlayer) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 30 + Math.sin(time * 4) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawSpeedLines(race) {
    const speed = Math.abs(race.player.speed);
    if (speed < 300) return;
    const n = Math.floor((speed - 300) / 28);
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 240, 255, 0.25)';
    ctx.lineWidth = 2;
    for (let i = 0; i < n; i += 1) {
      const side = i % 2 === 0 ? 0 : view.w;
      const y = ((race.time * 900 + i * 173) % view.h);
      const len = 30 + (i % 3) * 22;
      ctx.beginPath();
      ctx.moveTo(side === 0 ? 6 : view.w - 6, y);
      ctx.lineTo(side === 0 ? 6 + len : view.w - 6 - len, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawMinimap(race) {
    const b = race.track.bounds;
    const mw = 232;
    const mh = 148;
    const x0 = view.w - mw - 18;
    const y0 = 16;
    const scale = Math.min(mw / (b.maxX - b.minX), mh / (b.maxY - b.minY));
    const ox = x0 + (mw - (b.maxX - b.minX) * scale) / 2;
    const oy = y0 + (mh - (b.maxY - b.minY) * scale) / 2;
    ctx.save();
    ctx.fillStyle = PALETTE.hudPanel;
    roundRect(x0 - 8, y0 - 8, mw + 16, mh + 16, 12);
    ctx.fill();
    ctx.beginPath();
    const s = race.track.samples;
    ctx.moveTo(ox + (s[0].x - b.minX) * scale, oy + (s[0].y - b.minY) * scale);
    for (let i = 1; i < s.length; i += 1) ctx.lineTo(ox + (s[i].x - b.minX) * scale, oy + (s[i].y - b.minY) * scale);
    ctx.closePath();
    ctx.strokeStyle = 'rgba(245, 240, 255, 0.35)';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = PALETTE.edgeOuter;
    ctx.lineWidth = 2;
    ctx.stroke();
    for (const car of race.cars) {
      ctx.fillStyle = car.def.color;
      ctx.beginPath();
      ctx.arc(ox + (car.x - b.minX) * scale, oy + (car.y - b.minY) * scale, car === race.player ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      if (car === race.player) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.hudPanel;
    roundRect(x, y, w, h, 12);
    ctx.fill();
  }

  function drawHud(race, screen) {
    const player = race.player;
    const { positions } = positionsOf(race);
    const pos = positions.get(player);
    const lap = lapOf(player, race.track);
    const speedKmh = Math.round(Math.abs(player.speed) * 0.45);
    ctx.textBaseline = 'alphabetic';
    // Lap + position, top left.
    panel(16, 16, 208, 92);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('LAP', 32, 40);
    ctx.fillText('POSITION', 128, 40);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(`${lap}/${LAPS}`, 32, 76);
    ctx.fillStyle = pos === 1 ? PALETTE.hudAccent : PALETTE.hudText;
    ctx.fillText(`${pos}${pos === 1 ? 'st' : pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th'}`, 128, 76);
    // Times, top centre.
    panel(view.w / 2 - 150, 16, 300, 92);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText('TIME', view.w / 2, 40);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(formatTime(race.raceTime), view.w / 2, 72);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '600 13px system-ui, sans-serif';
    const best = bestLapOf(player);
    ctx.fillText(best > 0 ? `BEST LAP ${formatTime(best)}` : 'BEST LAP --:--.---', view.w / 2, 96);
    drawMinimap(race);
    // Speed, bottom right.
    panel(view.w - 196, view.h - 124, 180, 108);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(String(speedKmh), view.w - 92, view.h - 60);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText('km/h', view.w - 28, view.h - 60);
    // Boost meter under the speed.
    const boostOn = player.boost > 0;
    const ready = player.boostCooldown <= 0;
    ctx.fillStyle = 'rgba(245, 240, 255, 0.18)';
    roundRect(view.w - 180, view.h - 44, 148, 10, 5);
    ctx.fill();
    ctx.fillStyle = boostOn ? '#ffd166' : ready ? '#22d3ee' : '#5b4a86';
    const frac = boostOn ? player.boost / 1.25 : ready ? 1 : 1 - player.boostCooldown / 2.05;
    roundRect(view.w - 180, view.h - 44, 148 * Math.max(0, Math.min(1, frac)), 10, 5);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(boostOn ? 'BOOST!' : ready ? 'BOOST READY' : 'BOOST…', view.w - 180, view.h - 24);
    // Controls hint, bottom left.
    ctx.fillStyle = 'rgba(245, 240, 255, 0.55)';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText('WASD / arrows — drive    SPACE — drift    P — pause    R — restart', 18, view.h - 18);
    // Countdown and banners, centre — never over the results screen.
    if (screen === 'countdown') {
      const n = Math.ceil(race.countdown);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 120px system-ui, sans-serif';
      ctx.shadowColor = 'rgba(255, 46, 99, 0.8)';
      ctx.shadowBlur = 40;
      ctx.fillText(String(Math.max(1, n)), view.w / 2, view.h / 2 + 40);
      ctx.shadowBlur = 0;
    }
    for (const m of race.messages) {
      if (screen === 'results') break;
      const a = Math.min(1, m.t / 0.4, (m.dur - m.t) / 0.15 + 1);
      ctx.globalAlpha = Math.max(0, Math.min(1, a));
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 64px system-ui, sans-serif';
      ctx.shadowColor = 'rgba(255, 46, 99, 0.7)';
      ctx.shadowBlur = 30;
      ctx.fillText(m.text, view.w / 2, view.h / 2 - 30);
      if (m.sub) {
        ctx.shadowBlur = 0;
        ctx.fillStyle = PALETTE.hudText;
        ctx.font = '600 22px system-ui, sans-serif';
        ctx.fillText(m.sub, view.w / 2, view.h / 2 + 12);
      }
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }
  }

  function drawTitleScreen(race, bestMs) {
    // Whole circuit as the backdrop, then the pitch on top.
    const b = race.track.bounds;
    const pad = 60;
    const zoom = Math.min((view.w - pad * 2) / (b.maxX - b.minX), (view.h - 310) / (b.maxY - b.minY));
    const cx = (b.minX + b.maxX) / 2;
    const cy = (b.minY + b.maxY) / 2;
    ctx.save();
    ctx.translate(view.w / 2, view.h / 2 + 46);
    ctx.scale(zoom, zoom);
    ctx.translate(-cx, -cy);
    drawTrack(race);
    for (const car of race.cars) drawCar(car, car === race.player, race.time);
    ctx.restore();
    ctx.fillStyle = 'rgba(10, 6, 24, 0.45)';
    ctx.fillRect(0, 0, view.w, 150);
    const grad = ctx.createLinearGradient(0, 26, 0, 96);
    grad.addColorStop(0, '#ffd166');
    grad.addColorStop(0.55, '#ff7a3d');
    grad.addColorStop(1, '#ff2e63');
    ctx.textAlign = 'center';
    ctx.fillStyle = grad;
    ctx.font = 'bold 76px system-ui, sans-serif';
    ctx.shadowColor = 'rgba(255, 46, 99, 0.6)';
    ctx.shadowBlur = 32;
    ctx.fillText('SUNSET GP', view.w / 2, 92);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '600 21px system-ui, sans-serif';
    ctx.fillText('A neon-dusk grand prix — 3 laps, 6 cars, one setting sun. Drift the hairpin, ride the boost pads, take the crown.', view.w / 2, 126);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText('WASD / arrows to drive · SPACE to drift · mouse: hold to steer toward the pointer · P pause · R restart', view.w / 2, view.h - 58);
    if (bestMs > 0) {
      ctx.fillStyle = PALETTE.hudAccent;
      ctx.fillText(`BEST RACE ${formatTime(bestMs / 1000)}`, view.w / 2, view.h - 30);
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    const pulse = 0.65 + 0.35 * Math.sin(race.time * 3);
    ctx.globalAlpha = pulse;
    ctx.fillText('CLICK OR PRESS ENTER TO RACE', view.w / 2, 160);
    ctx.globalAlpha = 1;
  }

  function drawPausedScreen() {
    ctx.fillStyle = 'rgba(10, 6, 24, 0.6)';
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText('PAUSED', view.w / 2, view.h / 2 - 10);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText('P / Esc to resume · R to restart', view.w / 2, view.h / 2 + 30);
  }

  function drawResultsScreen(race) {
    ctx.fillStyle = 'rgba(10, 6, 24, 0.62)';
    ctx.fillRect(0, 0, view.w, view.h);
    const { ranked } = positionsOf(race);
    const panelW = 560;
    const panelH = 96 + ranked.length * 44;
    const px = view.w / 2 - panelW / 2;
    const py = view.h / 2 - panelH / 2;
    panel(px, py, panelW, panelH);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText('RACE RESULTS', view.w / 2, py + 48);
    ctx.textAlign = 'left';
    ctx.font = '600 19px system-ui, sans-serif';
    ranked.forEach((car, i) => {
      const y = py + 84 + i * 44;
      const isPlayer = car === race.player;
      ctx.fillStyle = isPlayer ? '#ffd166' : PALETTE.hudText;
      ctx.fillText(`${i + 1}`, px + 28, y);
      ctx.fillStyle = car.def.color;
      ctx.beginPath();
      ctx.arc(px + 66, y - 6, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isPlayer ? '#ffd166' : PALETTE.hudText;
      ctx.fillText(car.name + (isPlayer ? '  (YOU)' : ''), px + 86, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = PALETTE.hudDim;
      ctx.fillText(car.finished ? formatTime(car.finishTime) : 'DNF', px + panelW - 28, y);
      ctx.textAlign = 'left';
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '600 17px system-ui, sans-serif';
    ctx.fillText('R — race again · the sunset is still there', view.w / 2, py + panelH - 18);
  }

  /** Paint one frame. `screen` is title | countdown | play | paused | results. */
  function draw(race, screen, bestMs) {
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    const { w, h } = view;
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#12082b');
    sky.addColorStop(0.55, '#1c0f38');
    sky.addColorStop(1, '#2b1030');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    if (screen === 'title') {
      drawGround(race);
      drawTitleScreen(race, bestMs);
      return;
    }
    updateCamera(race);
    const shakeX = race.shake > 0 ? (Math.random() - 0.5) * race.shake * 22 : 0;
    const shakeY = race.shake > 0 ? (Math.random() - 0.5) * race.shake * 22 : 0;
    ctx.save();
    ctx.translate(view.w / 2, view.h / 2);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.x + shakeX, -camera.y + shakeY);
    drawGround(race);
    drawTrack(race);
    drawSkidsAndParticles(race);
    for (const car of race.cars) drawCar(car, car === race.player, race.time);
    ctx.restore();
    if (screen !== 'results') drawSpeedLines(race);
    if (screen !== 'results') drawHud(race, screen);
    if (screen === 'paused') drawPausedScreen();
    if (screen === 'results') drawResultsScreen(race);
  }

  return { draw, resize, screenToWorld, snapCamera, view: () => view };
}
