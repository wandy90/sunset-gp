// A tiny seeded RNG (mulberry32) so a seed replays the same race: the same
// rival wobble, the same starting shuffle, the same screenshot every time.
/** @returns a function that yields a deterministic pseudo-random number in [0, 1). */
export function createRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick one element of `items` with the seeded RNG. */
export function pick(random, items) {
  return items[Math.floor(random() * items.length)];
}
