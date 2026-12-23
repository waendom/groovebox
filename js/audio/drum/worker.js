// Works out one hit of a simulated drum away from the page, for the picture of DRUM SYNTH: the numbers of packet.js in,
// two channels out. The same code as in the audio worklet, so the picture is the sound.
import { oneHit } from './one.js';

self.onmessage = (e) => {
  const { id, numbers, sr, n } = e.data, [l, r] = oneHit(numbers, sr, n);
  self.postMessage({ id, l, r }, [l.buffer, r.buffer]);
};
