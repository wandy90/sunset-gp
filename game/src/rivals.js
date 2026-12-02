// The rival drivers: each one chases a point up the racing line, brakes for
// the corners it can see coming, drifts the hairpin, and keeps the field close
// with a whisper of rubber-banding — never enough to feel rigged.
import { angleDiff } from './car.js';
import { pointAt } from './track.js';

/** Per-rival state: its racing line offset and its nerve wobble. */
export function createDriver(def, random) {
  return {
    def,
    lineOffset: (random() - 0.5) * 44,
    wobble: random() * Math.PI * 2,
    wobbleSpeed: 0.4 + random() * 0.5,
  };
}

/**
 * What a rival does this step: {throttle, steer, drift}.
 * `gapToPlayer` is positive when the rival is ahead — the banding pulls it back.
 */
export function driveRival(driver, car, track, time, gapToPlayer) {
  const speed = Math.abs(car.speed);
  const lookAhead = 150 + speed * 0.55;
  const target = pointAt(track.samples, track.length, car.lastS + lookAhead);
  const wobble = Math.sin(time * driver.wobbleSpeed + driver.wobble) * 10;
  const tx = target.x - Math.sin(target.angle) * (driver.lineOffset + wobble);
  const ty = target.y + Math.cos(target.angle) * (driver.lineOffset + wobble);
  const wantAngle = Math.atan2(ty - car.y, tx - car.x);
  const steer = Math.max(-1, Math.min(1, angleDiff(wantAngle, car.angle) * 2.4));

  // The corner ahead sets the target speed; a sharp one means brake, drift, go.
  const ahead = pointAt(track.samples, track.length, car.lastS + lookAhead * 1.6);
  const corner = Math.max(target.curve, ahead.curve);
  let targetSpeed = car.def.topSpeed * (1 - Math.min(0.55, corner * 1.9)) * driver.def.nerve;
  targetSpeed *= gapToPlayer > 500 ? 0.95 : gapToPlayer < -500 ? 1.05 : 1;
  if (car.offTrack) targetSpeed = Math.min(targetSpeed, 240);

  let throttle = 1;
  let drift = false;
  if (speed > targetSpeed + 30) throttle = -0.7;
  else if (speed > targetSpeed) throttle = 0.15;
  if (corner > 0.055 && speed > 240 && Math.abs(steer) > 0.45) drift = true;
  return { throttle, steer, drift };
}

/**
 * The autopilot that flies the player's car for the staged screenshots: it
 * follows the line, brakes late, drifts the hairpin, and never lifts on a straight.
 */
export function driveAutopilot(car, track, time) {
  const speed = Math.abs(car.speed);
  const lookAhead = 170 + speed * 0.6;
  const target = pointAt(track.samples, track.length, car.lastS + lookAhead);
  const wantAngle = Math.atan2(target.y - car.y, target.x - car.x);
  const steer = Math.max(-1, Math.min(1, angleDiff(wantAngle, car.angle) * 2.6));
  const ahead = pointAt(track.samples, track.length, car.lastS + lookAhead * 1.7);
  const corner = Math.max(target.curve, ahead.curve);
  const targetSpeed = car.def.topSpeed * (1 - Math.min(0.5, corner * 1.8));
  let throttle = 1;
  let drift = false;
  if (speed > targetSpeed + 30) throttle = -0.7;
  else if (speed > targetSpeed) throttle = 0.2;
  if (corner > 0.05 && speed > 250 && Math.abs(steer) > 0.4) drift = true;
  return { throttle, steer, drift };
}
