// Sparks, smoke, boost flames, speed lines and skid marks — everything that
// makes speed visible without a sound. One file, one job: particles only.
export function createParticles() {
  return { sparks: [], smoke: [], flames: [], lines: [], skids: [], confetti: [] };
}

function push(list, item, cap) {
  list.push(item);
  if (list.length > cap) list.splice(0, list.length - cap);
}

/** White-hot sparks thrown off a drifting tyre. */
export function spawnSparks(particles, x, y, angle, count) {
  for (let i = 0; i < count; i += 1) {
    const a = angle + Math.PI + (Math.random() - 0.5) * 1.6;
    const sp = 120 + Math.random() * 260;
    push(particles.sparks, {
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 0.28 + Math.random() * 0.25, max: 0.5, size: 2 + Math.random() * 2.5,
    }, 220);
  }
}

/** Grey dust kicked up off the asphalt edge and the dirt beyond it. */
export function spawnSmoke(particles, x, y, count, dark) {
  for (let i = 0; i < count; i += 1) {
    push(particles.smoke, {
      x: x + (Math.random() - 0.5) * 14, y: y + (Math.random() - 0.5) * 14,
      vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40 - 14,
      life: 0.5 + Math.random() * 0.5, max: 1, size: 6 + Math.random() * 9, dark: Boolean(dark),
    }, 220);
  }
}

/** The boost flame licking out of a car's tail. */
export function spawnFlame(particles, x, y, angle) {
  push(particles.flames, {
    x, y, vx: -Math.cos(angle) * 260, vy: -Math.sin(angle) * 260,
    life: 0.22, max: 0.22, size: 7 + Math.random() * 6,
  }, 160);
}

/** A confetti burst for the finish line. */
export function spawnConfetti(particles, x, y, count) {
  const colors = ['#ffd166', '#ff2e63', '#22d3ee', '#f472b6', '#a3e635'];
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const sp = 120 + Math.random() * 320;
    push(particles.confetti, {
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120,
      life: 1 + Math.random() * 0.9, max: 1.9, size: 3 + Math.random() * 4,
      color: colors[i % colors.length], spin: (Math.random() - 0.5) * 12,
    }, 300);
  }
}

/** A short-lived speed line streaking past at the screen edge. */
export function spawnSpeedLine(particles, x, y, angle) {
  push(particles.lines, { x, y, angle, life: 0.18, max: 0.18 }, 60);
}

/** Lay a skid mark under a drifting car; old marks fade out. */
export function laySkid(particles, x, y, angle) {
  const last = particles.skids[particles.skids.length - 1];
  if (last && Math.hypot(last.x - x, last.y - y) < 12) return;
  push(particles.skids, { x, y, angle, life: 2.4, max: 2.4 }, 420);
}

/** Advance every particle and fade the skid marks. */
export function stepParticles(particles, dt) {
  const stepList = (list, drag, gravity) => {
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const p = list[i];
      p.life -= dt;
      if (p.life <= 0) {
        list.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.max(0, 1 - drag * dt);
      p.vy *= Math.max(0, 1 - drag * dt);
      if (gravity) p.vy += gravity * dt;
      if (p.size !== undefined && p.max > 0.6) p.size += 14 * dt;
    }
  };
  stepList(particles.sparks, 2.2, 0);
  stepList(particles.smoke, 1.4, -20);
  stepList(particles.flames, 4, 0);
  stepList(particles.confetti, 1.1, 320);
  stepList(particles.lines, 0, 0);
  for (let i = particles.skids.length - 1; i >= 0; i -= 1) {
    particles.skids[i].life -= dt;
    if (particles.skids[i].life <= 0) particles.skids.splice(i, 1);
  }
}
