// The page of the old choir (type 'choir' in songs from before 12/2026): the mix of women and men, and the vowel.
import { VOWELS } from '../state/schema.js';
import { clamp } from '../state/notes.js';
import { auditionKey } from '../state/acoustic.js';
import { info, hints } from '../ui/panel.js';
import { STEP, wrap } from './common.js';

// Match the drum pads. Every frame, label and touch target uses the same
// cell coordinates. The page starts at line 2 (g.oy), one cell from the frame (g.ox).
const WIDTH = 23;
const BOX = { x: 3, y: 6, w: WIDTH, h: 6 };
const PAD_Y = BOX.y + BOX.h + 1;
function frame(g, {x, y, w, h}, focused, title) {
  const [tl, tr, bl, br, hz, vt] = focused
    ? ['╔', '╗', '╚', '╝', '═', '║'] : ['┌', '┐', '└', '┘', '─', '│'];
  const ink = focused ? 'h' : 'd', rule = hz.repeat(w - 2);
  g.put(x, y, tl + rule + tr, ink).put(x, y + h - 1, bl + rule + br, ink);
  for (let i = 1; i < h - 1; i++) {
    g.put(x, y + i, vt, ink).put(x + w - 1, y + i, vt, ink);
  }
  if (title) g.put(x + 2, y, ' ' + title + ' ', focused ? 'h' : '');
}

function vowels(g, selected, focused) {
  // Shared dividers keep the original three cells of padding and text.
  const x = BOX.x + 1;
  g.put(x, PAD_Y, '┌───┬───┬───┬───┬───┐', 'd');
  g.put(x, PAD_Y + 2, '└───┴───┴───┴───┴───┘', 'd');
  g.put(x, PAD_Y + 1, '│   │   │   │   │   │', 'd');
  VOWELS.forEach((v, i) => {
    const left = x + 4 * i;
    if (focused && i === selected) frame(g, {x: left, y: PAD_Y, w: 5, h: 3}, true);
    g.put(left + 1, PAD_Y + 1, ' ' + v + ' ', i === selected ? 'i' : 'h');
    g.zone(left + .5, PAD_Y, 4, 3, v, 'data-vkey="v' + i + '"');
  });
}

function blend(app,o,n){
  app.ui.inst.row=3;
  o.p.balance=clamp(Math.round(n),0,255);
  app.engine.paramChanged(app.ui.instId);
}
function vowel(app,o,n){
  app.ui.inst.row=4;
  o.p.vowel=n;
  app.engine.paramChanged(app.ui.instId);
}
export function renderChoir(g, app, o) {
  const c = app.ui.inst, n = o.p.balance;
  frame(g, BOX, c.row === 3, 'VOICE');
  // Three equal columns. The end stops lie under the label centres.
  for (const [left, label, value] of [[4, 'FEMALE', 0], [11, 'MIXED', 128], [18, 'MALE', 255]]) {
    const inset = (7 - label.length) / 2;
    const ink = n === value ? 'i' : 'h';
    g.put(left + Math.ceil(inset), 7, label, Number.isInteger(inset) ? ink : ink + ' o');
    g.zone(left, 6, 7, 2, label, 'data-vkey="mix' + value + '"');
  }
  const pos = 12 + Math.round(112 * n / 255);
  g.gfx(6, 8, 17, 3,
    '<path class="px-d" d="M12 24h112v3H12z M11 18h2v15H11z M67 18h2v15h-2z M123 18h2v15h-2z"/>' +
    '<rect class="px" x="' + (pos - 6) + '" y="15" width="12" height="21"/>' +
    '<rect class="px-bg" x="' + (pos - 1) + '" y="18" width="2" height="15"/>');
  g.enc(7.5, 8, 14, 3, {
    label: 'Choir mix', max: 255, get: () => o.p.balance, fmt: v => Math.round(v * 100 / 255) + '% male',
    absolute: true, focus: () => { c.row = 3; }, set: v => blend(app, o, Math.abs(v - 128) <= 4 ? 128 : v),
  });
  vowels(g, o.p.vowel, c.row === 4);
  if(c.row>=3){
    info(g,app,[[c.row===3?'VOICE '+Math.round(100*(255-n)/255)+'% WOMEN, '+Math.round(100*n/255)+'% MEN':'VOWEL '+VOWELS[o.p.vowel]+'  CAN CHANGE WHILE IT SOUNDS','h']]);
    hints(g,[['A+←→',c.row===3?'MIX':'VOWEL'],['A','HEAR'],['A+B','RESET']]);
  }
}

export function vocalTap(app,k){
  const o=app.project.instruments[app.ui.instId];
  if(o?.type!=='choir')return;
  app.snapshot({type:'edit'});
  if(k.startsWith('mix'))blend(app,o,+k.slice(3));else vowel(app,o,+k.slice(1));
}
export function pageInput(app,ev,o) {
  const c = app.ui.inst;
  if(c.row<3)return false;
  if(ev.type==='move' && (ev.dir==='up'||ev.dir==='down')){
    c.row=wrap(c.row+(ev.dir==='down'?1:-1),5);c.col=0;return true;
  }
  if(ev.type==='edit'||ev.type==='del'||ev.type==='move'){
    if(ev.type==='move')app.snapshot({type:'edit'});
    if(c.row===3)blend(app,o,ev.type==='del'?128:o.p.balance+STEP[ev.dir]*(ev.type==='move'?16:1));
    else vowel(app,o,ev.type==='del'?0:wrap(o.p.vowel+Math.sign(STEP[ev.dir]),5));
    return true;
  }
  if(ev.type==='a'){app.engine.preview(app.ui.instId,auditionKey(o));return true;}
  return false;
}
