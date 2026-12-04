// Deterministic seeded pseudo-random generator (mulberry32) and URL parameter helpers.

/** Parse an integer seed from URL `?seed=`, falling back to `fallback`. */
export function parseSeedFromUrl(fallback = 7) {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('seed');
  if (raw === null) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/** Parse optional `?shot=` staging parameter from the URL. */
export function parseShotFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get('shot');
}

/** Deterministic 32-bit PRNG returning floats in [0, 1). */
export function createRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Return a random float in [min, max) using `rng`. */
export function randRange(rng, min, max) {
  return min + rng() * (max - min);
}
