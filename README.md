# SUNSET GP


[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)

[![rank](https://make.fun/badge/best-racing-game-20261202-2000/wandy90/sunset-gp/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)

[![reward](https://make.fun/badge/best-racing-game-20261202-2000/wandy90/sunset-gp/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)


**A neon-dusk grand prix where the racing line is the gamble: brake late into the hairpin, drift the S-curves on sparks, and ride the glowing boost pads down the sunset straight — six cars, three laps, one setting sun, and a field that stays on your bumper to the flag.**

![Title screen](screenshots/1-start.jpg)

![Mid-action — lap 2, the pack on the sunset straight](screenshots/2-play.jpg)

![Mid-action — lap 3, overtaking on the sweeper](screenshots/3-play2.jpg)

![Race over — SOL takes the win](screenshots/4-end.jpg)


## How it plays

- **One rule, fifteen seconds a lap:** three laps of a single memorable circuit — a long sunset straight, a fast right sweeper, a hairpin, a flat-out top straight, an S through the middle and a tight left loop back to the line.
- **Depth for a hundred races:** six cars with their own top speed, acceleration, grip and nerve; rivals brake for the corners they can see coming, drift the hairpin, and rubber-band just enough to keep the field close for a whole race. You start sixth — the comeback is the game.
- **Risk pays:** the neon boost pads shove you forward, but they sit on the straights where everyone can see them; the hairpin rewards a late brake and a long drift, and the dirt beyond the kerbs drags you down, so the fastest line is never the safest one.
- **Feel:** drift sparks and skid marks, boost flames, headlight cones into the dusk, speed lines at full tilt, screen shake on contact, a 3-2-1 lights start, lap banners, live positions and a minimap that always shows where the fight is.

## Controls

| Input | Action |
|---|---|
| Arrows / WASD | Drive (up accelerates, down brakes/reverses, left/right steer) |
| Space / Shift | Drift — sharper turn, sliding tail, sparks |
| Mouse (hold) | Steer toward the pointer and accelerate |
| Click / Enter | Start the race, race again from the results |
| P / Esc | Pause |
| R | Restart from the grid |

## Screens

Title (the whole circuit as a map, with the grid) → 3-2-1 countdown → race with lap counter, position, race/best-lap times, minimap and speed → results with the full standings and times. Best race time persists in your browser.

## Play it

Serve `game/` with any static server and open `game/index.html`:

```sh
node serve.ts   # http://localhost:8080
```

`?seed=N` fixes the grid shuffle and rival wobble; `?shot=start|play|play2|end&seed=N` stages the screenshot scenes used above. The game is plain static files — no build step, no network requests, no libraries.

## Structure

- `game/src/config.js` — every tuning number, colour, the track shape and the six cars
- `game/src/random.js` — seeded RNG so a seed replays the same race
- `game/src/track.js` — the Catmull-Rom circuit: centreline, curvature, boost pads, finish line
- `game/src/car.js` — one car's arcade physics: throttle, steering, drift, boost, off-track drag
- `game/src/rivals.js` — the rival drivers and the autopilot that flies the screenshots
- `game/src/particles.js` — sparks, smoke, boost flames, speed lines, skid marks, confetti
- `game/src/input.js` — keyboard + pointer controls
- `game/src/race.js` — the grid, the countdown, the laps, the positions, the finish
- `game/src/render.js` — the dusk world, the neon circuit, the cars, the HUD, the minimap, the screens
- `game/src/shots.js` — the staged screenshot scenes (real races, autopilot-flown)
- `game/src/main.js` — boot and the fixed-step game loop


MIT licensed. Built for the [make.fun Best Racing Game bounty](https://make.fun/c/best-racing-game-20261202-2000).
