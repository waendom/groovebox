import assert from 'node:assert/strict';
import { Player } from '../js/sequencer/player.js';
import { Engine } from '../js/audio/engine.js';
import { emptyProject, chain, ph } from '../js/state/demo.js';

const project = emptyProject();
project.song[0][0] = 1;
project.song[1][0] = 2;
project.chains[1] = chain(0);
project.chains[2] = chain(0, 0);
project.phrases[0] = ph({0:'C-4 60 02'});
for (const rate of [44100,48000]) {
  const events = [];
  let now = 0;
  project.bpm = 173;
  const engine = { get now(){return now;}, unlock(){}, stepDur:()=>15/project.bpm,
    resyncFx(){}, stopSequenced(){}, click(t){events.push(t);} };
  const pl = new Player(project,engine);
  pl.startClock = () => {};
  const scheduled = [];
  pl.playStep = t => scheduled.push([pl.stepIndex,t,pl.pos.step,pl.pos.row]);
  pl.start({mode:'song',row:0},2);
  assert.equal(events.length,8);
  const sd = engine.stepDur(), start = .08 + 32*sd;
  for(let i=0;i<72000;i++) {
    now = Math.round(i*.025*rate)/rate;
    pl.schedule();
  }
  assert.ok(scheduled.length>20000);
  for(const [i,[step,t,k,row]] of scheduled.entries()) {
    assert.equal(step,i);
    assert.equal(k,i%16);
    assert.equal(row,i%48<16?0:1);
    assert.ok(Math.abs((t-start)-i*sd)*rate<.001);
  }
  assert.equal(pl.missedSteps,undefined);
  now = pl.next + 7104.25*sd;
  pl.schedule();
  assert.equal(pl.missedSteps,7105);
  assert.equal(pl.pos.step,pl.stepIndex%16);
  assert.equal(pl.pos.row,pl.stepIndex%48<16?0:1);
  pl.stop();
  project.bpm=240;
  scheduled.length=0;
  pl.start({mode:'song',row:0});
  now=pl.next+.18;
  const prev=scheduled.length;
  pl.schedule();
  assert.ok(scheduled.length>prev);
  assert.ok(scheduled.slice(prev).every(([,t])=>t>now));
  assert.equal(pl.missedSteps,7108);
  pl.stop();
  console.log(rate,'Hz: 30 minutes simulated, chain/row/loop timing and stall recovery passed');
}

// A delayed worker load failure must not silently stop playback.
let fallback = false;
globalThis.Worker = class { terminate(){} postMessage(){} };
const pl = new Player(project,{});
pl.clockActive = true;
pl.startClock = () => { fallback = true; };
pl.worker.onerror();
assert.ok(fallback && !pl.worker);

// A stopped count-in should not reappear after an immediate restart.
const cancelled = [];
const e = new Engine(project);
e.ctx={currentTime:.15};
e.clicks=new Set([.1,.5,1].map(start=>({start,o:{stop:t=>cancelled.push(t)},g:{gain:{
  value:.2,cancelScheduledValues(){},setValueAtTime(v){if(start>.15)assert.equal(v,0);},
  linearRampToValueAtTime(v,t){assert.equal(v,0);assert.ok(t<=.155);}
}}})));
e.stopSequenced();
assert.equal(e.clicks.size,0);
assert.deepEqual(cancelled,[.155,.155,.155]);
console.log('Worker fallback and metronome cancellation passed');
