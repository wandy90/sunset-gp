// The screenshot scenes behind ?shot=start|play|play2|end. Each one plays the
// real rules forward from a fresh grid, the player's car flown by the autopilot,
// so the frame is what a real race looks like and the same seed always gives
// the same frame.
import { STEP } from './config.js';
import { createRace, startCountdown, stepRace } from './race.js';
import { driveAutopilot } from './rivals.js';

const PLAY_SECONDS = 21;
const PLAY2_SECONDS = 40;
const END_LIMIT_SECONDS = 95;

/** Run the race forward `seconds` with the autopilot driving the player. */
function simulate(race, seconds) {
  startCountdown(race);
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const ctl = driveAutopilot(race.player, race.track, race.time);
    stepRace(race, STEP, ctl);
    if (race.phase === 'finished') break;
  }
}

/**
 * Stage the named scene and return { race, screen } to paint.
 * start: the title over the grid. play: lap 1, pack still close. play2: lap 2,
 * drifting through the S-curves. end: the results after a full race.
 */
export function stageShot(name, track, random) {
  const race = createRace(track, random);
  if (name === 'play') {
    simulate(race, PLAY_SECONDS);
    return { race, screen: 'play' };
  }
  if (name === 'play2') {
    simulate(race, PLAY2_SECONDS);
    return { race, screen: 'play' };
  }
  if (name === 'end') {
    simulate(race, END_LIMIT_SECONDS);
    return { race, screen: race.phase === 'finished' ? 'results' : 'play' };
  }
  return { race, screen: 'title' };
}
