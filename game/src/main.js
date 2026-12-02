// Boot and the one loop: input is read every frame, the race advances in fixed
// 1/60 s steps, and the renderer paints what is there. The game moves between
// five screens: title, countdown, play, paused and results.
//
// ?seed=N fixes the grid shuffle and rival wobble. ?shot=start|play|play2|end
// (with &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { buildTrack } from './track.js';
import { createRace, PHASE_COUNTDOWN, PHASE_FINISHED, PHASE_RACING, PHASE_TITLE, resetRace, startCountdown, stepRace } from './race.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput, readKeys } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { angleDiff } from './car.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const track = buildTrack();
const renderer = createRenderer(canvas);

window.addEventListener('error', (event) => {
  status.textContent = `ERROR: ${event.message}`;
});

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const random = createRandom(seed);
  const { race, screen } = stageShot(name, track, random);
  renderer.snapCamera(race);
  let painted = 0;
  function paint() {
    renderer.draw(race, screen, readBest());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const random = createRandom(seed);
  let race = createRace(track, random);
  let screen = 'title';
  let best = readBest();

  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    resetRace(race, createRandom(Math.floor(Math.random() * 4294967296)));
    startCountdown(race);
    screen = 'countdown';
    announce('Lights out in 3, 2, 1…');
  }

  /** The player's controls: keys first, else the mouse steers toward the pointer. */
  function playerControls() {
    const keys = readKeys(input);
    if (keys.hasKeys || input.pointer.down) {
      if (input.pointer.down && !keys.hasKeys) {
        const world = renderer.screenToWorld(input.pointer.x, input.pointer.y);
        const want = Math.atan2(world.y - race.player.y, world.x - race.player.x);
        const steer = Math.max(-1, Math.min(1, angleDiff(want, race.player.angle) * 2.2));
        return { throttle: 1, steer, drift: false };
      }
      return { throttle: keys.throttle, steer: keys.steer, drift: keys.drift };
    }
    return { throttle: 0, steer: 0, drift: false };
  }

  function handleActions() {
    const { actions } = input.takeActions();
    if (actions & ACTION_RESTART && (screen === 'play' || screen === 'paused' || screen === 'results')) {
      startRace();
      return;
    }
    if (actions & ACTION_CONFIRM) {
      if (screen === 'title' || screen === 'results') startRace();
      else if (screen === 'paused') screen = 'play';
    }
    if (actions & ACTION_PAUSE) {
      if (screen === 'play') {
        screen = 'paused';
        announce('Paused.');
      } else if (screen === 'paused') {
        screen = 'play';
        announce('Racing.');
      }
    }
  }

  function step() {
    if (screen === 'title') return;
    if (screen === 'paused') return;
    const ctl = screen === 'countdown' || screen === 'play' ? playerControls() : { throttle: 0, steer: 0, drift: false };
    stepRace(race, STEP, ctl);
    if (race.phase === PHASE_RACING && screen === 'countdown') screen = 'play';
    if (race.phase === PHASE_FINISHED && screen !== 'results') {
      screen = 'results';
      const totalMs = Math.round(race.player.finishTime * 1000);
      if (best === 0 || totalMs < best) {
        best = totalMs;
        saveBest(best);
      }
      announce(`Finished. Total ${race.player.finishTime.toFixed(3)} seconds.`);
    }
  }

  let accumulator = 0;
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    while (accumulator >= STEP && screen !== 'title' && screen !== 'paused') {
      step();
      accumulator -= STEP;
      if (screen === 'title' || screen === 'paused') break;
    }
    if (screen === 'title' || screen === 'paused') accumulator = 0;
    renderer.draw(race, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'play') {
      screen = 'paused';
      announce('Paused.');
    }
  });

  announce('Sunset GP. Press Enter or click to race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
