import { Kit } from './kit.js';

/** One hit alone, n samples long at most: [left, right]. */
export function oneHit(numbers, sr, n) {
  const kit = new Kit(sr), l = new Float32Array(n), r = new Float32Array(n), out = [[l, r], [l, r]];
  kit.message(0, numbers);
  for (let i = 0; i < n && kit.awake; i += 128) kit.render(out, i, Math.min(n, i + 128));
  return [l, r];
}
