import { VOWELS } from '../state/schema.js';
import { clamp } from '../state/notes.js';
import { auditionKey } from '../state/acoustic.js';
import { prepareSpeech, prepared } from '../audio/vocoder.js';
import { info, hints, PAGE_X } from '../ui/panel.js';
import { STEP, wrap } from './common.js';

// Match the drum pads. Every frame, label and touch target uses the same
// cell coordinates. The page starts at line 2 (g.oy), one cell from the frame (g.ox).
const WIDTH = 23;
const BOX = { x: 3, y: 6, w: WIDTH, h: 6 };
const TEXT = { x: BOX.x + 2, y: BOX.y + 1, w: BOX.w - 4, h: BOX.h - 2 };
const PAD_Y = BOX.y + BOX.h + 1;
const actions = ['SPEAK', 'STOP'];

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

function pad(g, x, w, label, key, focused) {
  frame(g, {x, y: PAD_Y, w, h: 3}, focused);
  // .s-o is the screen's half-cell correction for even labels like STOP.
  const inset = (w - label.length) / 2;
  const ink = 'h';
  g.put(x + Math.ceil(inset), PAD_Y + 1, label, Number.isInteger(inset) ? ink : ink + ' o');
  g.zone(x, PAD_Y, w, 3, label, 'data-vkey="' + key + '"');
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

// One native field sits above the grid. Transport and meter repaints replace
// the SVG layer, never the focused field or an IME composition in progress.
const edits = new WeakMap();
const submissions = new WeakMap();

export function editingSpeech(app) {
  return edits.has(app);
}

function submit(app, o, line, tone = o.tone, hear = false) {
  const { engine, ui } = app, id = ui.instId;
  const text = line.replace(/\s+/g, ' ').trim();
  if (!text) { app.msg('TYPE AN ENGLISH TEXT'); return; }
  const ticket = { text, tone };
  submissions.set(o, ticket);
  const current = () => app.project.instruments[id] === o && submissions.get(o) === ticket;
  if (hear) engine.stopSpeech();
  const version = engine.speechVersion;
  if (!prepared(o) || text !== o.text || tone !== o.tone) app.msg('PREPARING SPEECH...');
  return prepareSpeech(ticket).then(async clip => {
    if (!current()) return;
    if (o.text !== text || o.tone !== tone) {
      app.snapshot();
      if (o.name === (o.tone ? 'CARRIER' : 'SPEECH')) o.name = tone ? 'CARRIER' : 'SPEECH';
      o.text = text;
      o.tone = tone;
      app.saveSpeechEdit();
    }
    await prepareSpeech(o);
    if (!current()) return;
    submissions.delete(o);
    if (ui.instId !== id || ui.screen !== 'inst') return;
    if (clip.unknown.length) app.msg('SPELLED OUT ' + clip.unknown[0].toUpperCase().slice(0,19));
    else if (!hear) app.msg('TEXT READY. C-4 PLAYS AT NORMAL SPEED');
    if (hear && engine.speechVersion === version) engine.audition(o, 'vocoder', 60);
  }).catch(e => {
    if (!current()) return;
    submissions.delete(o);
    app.msg(String(e.message || e).toUpperCase().slice(0,41));
  });
}

function beginText(app, o) {
  const { ui } = app;
  if (ui.screen !== 'inst' || o.type !== 'vocoder' || ui.menu?.open || ui.inst.view === 'vocalKnobs' || edits.has(app)) return;
  const id = ui.instId, screen = document.getElementById('screen');
  const field = document.createElement('textarea');
  field.value = submissions.get(o)?.text ?? o.text;
  field.maxLength = 220;
  field.inputMode = 'text';
  field.enterKeyHint = 'done';
  field.autocomplete = 'off';
  field.lang = 'en';
  field.setAttribute('data-vocoder-text', '');
  field.setAttribute('aria-label', 'Vocoder text');
  field.style.cssText = 'position:absolute;z-index:4;resize:none;overflow:auto;touch-action:pan-y;' +
    `left:calc(${TEXT.x + PAGE_X} * var(--cw));top:calc(${TEXT.y + 1} * var(--lh));` +
    `width:calc(${TEXT.w} * var(--cw));height:calc(${TEXT.h} * var(--lh));` +
    'font:inherit;line-height:var(--lh);color:var(--hi);background:var(--bg);caret-color:currentColor;' +
    'white-space:pre-wrap;overflow-wrap:anywhere;outline:none;border:0;border-radius:0;padding:0;margin:0;' +
    'user-select:text;-webkit-user-select:text;';
  ui.inst.row = 3;
  const finish = (save = true) => {
    if (edits.get(app)?.field !== field) return;
    edits.delete(app);
    document.removeEventListener('pointerdown', outside, true);
    field.remove();
    app.dirty();
    if (save && app.project.instruments[id] === o && ui.instId === id &&
        field.value !== (submissions.get(o)?.text ?? o.text)) {
      return submit(app, o, field.value, submissions.get(o)?.tone ?? o.tone);
    }
  };
  // The deck prevents default pointer events, so it needn't cause native blur.
  const outside = e => {
    if (e.target !== field) finish(!e.target.closest?.('[data-key="b"]'));
  };
  edits.set(app, { field, finish, owner:o });
  field.addEventListener('blur', () => finish());
  field.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter' || e.key === 'Escape') {
      e.preventDefault();
      finish(e.key === 'Enter');
    }
  });
  field.addEventListener('beforeinput', e => {
    if (!e.isComposing && (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph')) {
      e.preventDefault();
      finish();
    }
  });
  document.addEventListener('pointerdown', outside, true);
  screen.appendChild(field);
  // Stay inside the tap / EDIT release so mobile browsers allow keyboard focus.
  field.focus();
  field.setSelectionRange(field.value.length, field.value.length);
  app.dirty();
}

export function syncSpeechEditor(app) {
  const edit = edits.get(app);
  if (!edit) return;
  const {ui} = app;
  if (ui.screen !== 'inst' || ui.menu.open || ui.inst.view === 'vocalKnobs' ||
      app.project.instruments[ui.instId] !== edit.owner) edit.finish(false);
}

export function renderSpeechPage(g,app,o) {
  const c = app.ui.inst, pending = submissions.get(o), active = c.row === 3;
  const tone = (pending?.tone ?? o.tone) ? 'CARRIER' : 'SPEECH';
  g.put(0, 4, 'TONE', 'd').put(9, 4, tone, 'h').put(17, 4, '◀▶', 'a').put(21, 4, 'ROOT C-4', 'd');
  g.zone(9, 4, 10, 1, 'Switch speech or carrier', 'data-vkey="tone"');
  frame(g, BOX, active, 'TEXT');
  let line = editingSpeech(app) ? '' : pending?.text ?? o.text;
  for (let i = 0; i < TEXT.h && line; i++) {
    let len = line.length > TEXT.w ? line.lastIndexOf(' ', TEXT.w) : line.length;
    if (len <= 0) len = TEXT.w;
    const more = i === TEXT.h - 1 && line.length > TEXT.w;
    g.put(TEXT.x, TEXT.y + i, more ? line.slice(0, TEXT.w - 3) + '...' : line.slice(0, len), 'h');
    line = line.slice(len).trimStart();
  }
  g.zone(BOX.x, BOX.y, BOX.w, BOX.h, 'Edit English text', 'data-vkey="text"');
  actions.forEach((label, i) => pad(g, BOX.x + i * 12, 11, label, label, c.row === 4 && i === c.col));
  if (c.row >= 3) {
    info(g,app,[[editingSpeech(app) ? 'DONE SAVES / ESC CANCELS' : 'C-4: NORMAL SPEED. C-5: DOUBLE, C-3: HALF','h']]);
    hints(g,[['A',active?'TEXT':actions[c.col||0]],['B','ENV'],active?['A+←→','TONE']:['SHIFT+←','PHRASE']]);
  }
}
export function vocalTap(app,k){
  const c=app.ui.inst,o=app.project.instruments[app.ui.instId];
  if(o?.type==='choir'){
    app.snapshot({type:'edit'});
    if(k.startsWith('mix'))blend(app,o,+k.slice(3));else vowel(app,o,+k.slice(1));
  }else if(o?.type==='vocoder'){

    if (k === 'text') return beginText(app,o);
    const pending = submissions.get(o), line = pending?.text ?? o.text, tone = pending?.tone ?? o.tone;
    if (k === 'tone') { c.row=3; return submit(app,o,line,1-tone); }
    c.row=4; c.col=+(k === 'STOP');
    if (k === 'STOP') app.engine.stopSpeech();
    if (k === 'SPEAK') return submit(app,o,line,tone,true);
  }
}
export function pageInput(app,ev,o) {
  const c = app.ui.inst;
  if(c.row<3)return false;
  if(ev.type==='move' && (ev.dir==='up'||ev.dir==='down')){
    c.row=wrap(c.row+(ev.dir==='down'?1:-1),5);c.col=0;return true;
  }
  if(o.type==='choir'){
    if(ev.type==='edit'||ev.type==='del'||ev.type==='move'){
      if(ev.type==='move')app.snapshot({type:'edit'});
      if(c.row===3)blend(app,o,ev.type==='del'?128:o.p.balance+STEP[ev.dir]*(ev.type==='move'?16:1));
      else vowel(app,o,ev.type==='del'?0:wrap(o.p.vowel+Math.sign(STEP[ev.dir]),5));
      return true;
    }
    if(ev.type==='a'){app.engine.preview(app.ui.instId,auditionKey(o));return true;}
  }else{
    if(c.row===3 && ev.type==='edit' && ['left','right'].includes(ev.dir)){vocalTap(app,'tone');return true;}
    if(ev.type==='move'){c.col=ev.dir==='left'?0:1;return true;}
    if (c.row === 3 && ev.type === 'aUp' && ev.tap) { beginText(app,o); return true; }
    if (ev.type === 'a') {
      if (c.row === 4) vocalTap(app,actions[c.col||0]);
      return true;
    }
  }
  return false;
}
