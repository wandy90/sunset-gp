// SUNSET GP — every tuning number, colour and the track shape.
// One file, one job: nothing here moves, everything here is read.
export const STEP = 1 / 60;
export const WORLD = { width: 2600, height: 1700 };
export const TRACK_WIDTH = 128;
export const LAPS = 3;
export const BEST_KEY = 'sunset-gp-best-ms';

// The circuit, in driving order. A long sunset straight, a fast right sweeper,
// a hairpin at the top right, a flat-out top straight, an S through the middle
// and a tight left loop back to the line. The spline passes through every point.
export const TRACK_POINTS = [
  [225, 1275], [675, 1388], [1175, 1363], [1650, 1275],
  [2075, 1125], [2313, 825], [2275, 475],
  [2000, 225], [1550, 175], [1175, 250],
  [925, 450], [738, 750], [513, 675],
  [238, 825], [88, 1025],
];

// Fractions of a lap where the neon boost pads sit (main straight, top straight, left loop).
export const BOOST_FRACTIONS = [0.06, 0.38, 0.68];

export const PALETTE = {
  ground: '#17102e',
  groundDot: '#211640',
  asphalt: '#2b2340',
  asphaltEdge: '#3a2f58',
  kerbA: '#ff4d6d',
  kerbB: '#f5f0ff',
  edgeOuter: '#22d3ee',
  edgeInner: '#f472b6',
  boost: '#22d3ee',
  finishA: '#ffffff',
  finishB: '#111111',
  sunCore: '#ffd166',
  sunMid: '#ff7a3d',
  sunEdge: '#ff2e63',
  hudPanel: 'rgba(12, 8, 28, 0.72)',
  hudText: '#f5f0ff',
  hudDim: '#b8a8e0',
  hudAccent: '#ffd166',
};

// Six cars on the grid. The player is SOL; the five rivals each have their own
// top speed, acceleration, grip and racing nerve.
export const CARS = [
  { name: 'SOL', color: '#ff8c1a', dark: '#c25e00', topSpeed: 388, accel: 400, grip: 5.2, nerve: 1.0 },
  { name: 'NOVA', color: '#22d3ee', dark: '#0e7490', topSpeed: 382, accel: 392, grip: 5.0, nerve: 0.97 },
  { name: 'VESPER', color: '#f472b6', dark: '#be185d', topSpeed: 378, accel: 404, grip: 5.4, nerve: 0.94 },
  { name: 'DUSK', color: '#a78bfa', dark: '#6d28d9', topSpeed: 374, accel: 386, grip: 5.1, nerve: 0.9 },
  { name: 'EMBER', color: '#ef4444', dark: '#991b1b', topSpeed: 370, accel: 412, grip: 4.9, nerve: 0.86 },
  { name: 'AURA', color: '#a3e635', dark: '#4d7c0f', topSpeed: 366, accel: 382, grip: 5.3, nerve: 0.82 },
];

export const PHYSICS = {
  brake: 700,
  reverseMax: 150,
  maxTurn: 2.9,
  driftTurn: 1.55,
  driftGrip: 1.7,
  offTrackDrag: 1.6,
  offTrackMax: 0.52,
  boostAccel: 460,
  boostTop: 185,
  boostSeconds: 1.25,
  collidePush: 260,
};

// How far ahead the camera looks, and how much it pulls back at speed.
export const CAMERA = { zoomBase: 1.04, zoomFast: 0.84, lookAhead: 0.22 };
