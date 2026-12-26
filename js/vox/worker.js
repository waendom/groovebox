// The slow half of the SINGER beside the page: text in, pieces out (words.js).
import { buffersOf, prepareWords } from './words.js';
self.onmessage = async ({ data: { id, job } }) => {
  try { const result = await prepareWords(job); self.postMessage({ id, result }, buffersOf(result.pieces)); } catch (e) { self.postMessage({ id, error: String(e?.message ?? e) }); }
};
