// Clock worker: ticks for the sequencer. Timers in a worker keep running when the page is
// hidden or the screen is off, where page timers are slowed down to about once a second.
let id = null;
onmessage = (e) => {
  clearInterval(id);
  id = e.data > 0 ? setInterval(() => postMessage(0), e.data) : null;
};
