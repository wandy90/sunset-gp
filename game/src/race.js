// The race itself: the grid, the countdown, the laps, the positions, the finish.
// It owns the cars and the clock; the renderer only paints what it finds here.
import { CARS, LAPS, STEP } from './config.js';
import { createCar, separateCars, stepCar } from './car.js';
import { createDriver, driveRival } from './rivals.js';
import { createParticles, laySkid, spawnConfetti, spawnFlame, spawnSmoke, spawnSparks, stepParticles } from './particles.js';
import { pointAt } from './track.js';

export const PHASE_TITLE = 'title';
export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACING = 'racing';
export const PHASE_FINISHED = 'finished';

/** The whole race, fresh: cars on the grid behind the line, clock at zero. */
export function createRace(track, random) {
  const cars = [];
  const drivers = [];
  // Shuffle the five rivals into grid slots 1-5; the player always starts last.
  const rivals = [1, 2, 3, 4, 5];
  for (let i = rivals.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [rivals[i], rivals[j]] = [rivals[j], rivals[i]];
  }
  const order = [...rivals, 0];
  order.forEach((carIndex, gridSlot) => {
    const def = CARS[carIndex];
    const row = Math.floor(gridSlot / 2);
    const side = gridSlot % 2 === 0 ? -1 : 1;
    const s = track.length - 70 - row * 62;
    const p = pointAt(track.samples, track.length, s);
    const x = p.x - Math.sin(p.angle) * side * 30;
    const y = p.y + Math.cos(p.angle) * side * 30;
    const car = createCar(def, x, y, p.angle);
    car.lastS = s;
    car.distance = s - track.length;
    car.lapMark = 0;
    cars.push(car);
    drivers.push(createDriver(def, random));
  });
  return {
    track,
    cars,
    drivers,
    player: cars[5],
    particles: createParticles(),
    phase: PHASE_TITLE,
    time: 0,
    raceTime: 0,
    countdown: 0,
    goFlash: 0,
    shake: 0,
    messages: [],
    finishedAt: 0,
    bestMs: 0,
  };
}

/** Show a centre banner for `seconds`. */
export function banner(race, text, sub, seconds) {
  race.messages.push({ text, sub: sub ?? '', t: seconds, dur: seconds });
}

/** Leave the title screen: lights, then GO. */
export function startCountdown(race) {
  if (race.phase !== PHASE_TITLE) return;
  race.phase = PHASE_COUNTDOWN;
  race.countdown = 3.0;
}

/** The lap a car is on, 1..LAPS, from its next lap mark. */
export function lapOf(car, track) {
  return Math.min(LAPS, Math.max(1, Math.round(car.lapMark / track.length)));
}

/** Positions right now: 1st is the car furthest along (or finished first). */
export function positionsOf(race) {
  const ranked = [...race.cars].sort((a, b) => {
    const ka = a.finished ? 100000 - a.finishTime : a.distance;
    const kb = b.finished ? 100000 - b.finishTime : b.distance;
    return kb - ka;
  });
  const positions = new Map();
  ranked.forEach((car, i) => positions.set(car, i + 1));
  return { ranked, positions };
}

function crossLapMark(race, car) {
  const mark = car.lapMark;
  car.lapMark += race.track.length;
  if (mark === 0) {
    car.lapStart = race.raceTime;
  } else if (mark === LAPS * race.track.length) {
    const lapTime = race.raceTime - car.lapStart;
    car.lapTimes.push(lapTime);
    car.finished = true;
    car.finishTime = race.raceTime;
    if (car === race.player) {
      race.phase = PHASE_FINISHED;
      race.finishedAt = race.time;
      const { positions } = positionsOf(race);
      const pos = positions.get(car);
      banner(race, 'FINISH!', `P${pos} — ${formatTime(car.finishTime)}`, 4);
      spawnConfetti(race.particles, car.x, car.y - 40, 90);
    }
  } else {
    const lapTime = race.raceTime - car.lapStart;
    car.lapTimes.push(lapTime);
    car.lapStart = race.raceTime;
    if (car === race.player) {
      const lap = lapOf(car, race.track);
      banner(race, lap === LAPS ? 'FINAL LAP' : `LAP ${lap}`, `Lap ${car.lapTimes.length} — ${formatTime(lapTime)}`, 2.2);
    }
  }
}

/** Format seconds as M:SS.mmm. */
export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

/** Best lap of a car in seconds, or 0 when it has none yet. */
export function bestLapOf(car) {
  return car.lapTimes.length === 0 ? 0 : Math.min(...car.lapTimes);
}

/**
 * Advance the race one fixed step. `playerCtl` is {throttle, steer, drift}.
 * During the countdown the cars hold; after the finish they cruise on.
 */
export function stepRace(race, dt, playerCtl) {
  race.time += dt;
  for (const m of race.messages) m.t -= dt;
  race.messages = race.messages.filter((m) => m.t > 0);
  race.shake = Math.max(0, race.shake - dt * 1.4);
  race.goFlash = Math.max(0, race.goFlash - dt);

  if (race.phase === PHASE_COUNTDOWN) {
    race.countdown -= dt;
    if (race.countdown <= 0) {
      race.phase = PHASE_RACING;
      race.goFlash = 0.9;
      banner(race, 'GO!', '', 0.9);
    }
    stepParticles(race.particles, dt);
    return;
  }
  if (race.phase === PHASE_TITLE) {
    stepParticles(race.particles, dt);
    return;
  }

  const racing = race.phase === PHASE_RACING;
  if (racing) race.raceTime += dt;
  const playerPos = race.player.distance;
  for (let i = 0; i < race.cars.length; i += 1) {
    const car = race.cars[i];
    const ctl = i === 5
      ? playerCtl
      : racing
        ? driveRival(race.drivers[i], car, race.track, race.time, car.distance - playerPos)
        : { throttle: car.finished ? 0.25 : 0.6, steer: 0, drift: false };
    if (i !== 5 && !racing) {
      // Cruising after the finish: follow the line gently.
      const ahead = pointAt(race.track.samples, race.track.length, car.lastS + 200);
      const want = Math.atan2(ahead.y - car.y, ahead.x - car.x);
      let d = want - car.angle;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      ctl.steer = Math.max(-1, Math.min(1, d * 2));
    }
    const events = stepCar(car, ctl, race.track, dt);
    if (racing && !car.finished && car.distance >= car.lapMark) crossLapMark(race, car);
    if (events.boosted && car === race.player) race.shake = Math.max(race.shake, 0.12);
    // Drift smoke, sparks and skid marks; boost flames; dust off the road.
    if (car.drifting) {
      const bx = car.x - Math.cos(car.angle) * 18;
      const by = car.y - Math.sin(car.angle) * 18;
      spawnSparks(race.particles, bx, by, car.angle, 2);
      spawnSmoke(race.particles, bx, by, 1, false);
      laySkid(race.particles, bx - Math.sin(car.angle) * 9, by + Math.cos(car.angle) * 9, car.angle);
      laySkid(race.particles, bx + Math.sin(car.angle) * 9, by - Math.cos(car.angle) * 9, car.angle);
    }
    if (car.boost > 0) {
      spawnFlame(race.particles, car.x - Math.cos(car.angle) * 24, car.y - Math.sin(car.angle) * 24, car.angle);
    }
    if (car.offTrack && Math.abs(car.speed) > 120) {
      spawnSmoke(race.particles, car.x, car.y, 1, true);
    }
  }

  // Bumper to bumper: push overlapping cars apart, shake the camera on a hit.
  for (let i = 0; i < race.cars.length; i += 1) {
    for (let j = i + 1; j < race.cars.length; j += 1) {
      if (separateCars(race.cars[i], race.cars[j])) {
        if (race.cars[i] === race.player || race.cars[j] === race.player) race.shake = Math.max(race.shake, 0.22);
      }
    }
  }
  stepParticles(race.particles, dt);
}

/** Restart the race from the grid with a fresh shuffle. */
export function resetRace(race, random) {
  const fresh = createRace(race.track, random);
  race.cars = fresh.cars;
  race.drivers = fresh.drivers;
  race.player = fresh.player;
  race.particles = fresh.particles;
  race.phase = PHASE_TITLE;
  race.time = 0;
  race.raceTime = 0;
  race.countdown = 0;
  race.goFlash = 0;
  race.shake = 0;
  race.messages = [];
  race.finishedAt = 0;
}

export { STEP };
