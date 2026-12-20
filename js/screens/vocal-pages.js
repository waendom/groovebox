import { VOWELS } from '../state/schema.js';
import { clamp } from '../state/notes.js';
import { auditionKey } from '../state/acoustic.js';
import { prepareSpeech, prepared } from '../audio/vocoder.js';
import { info, hints } from '../ui/panel.js';
import { STEP, wrap } from './common.js';

// The right panel starts in column 30. Text stays in Grid.put (escaped),
// while SVG frames and touch zones contain only fixed labels and numbers.
const actions=['SPEAK','STOP'];
function key(g,x,y,w,label,on,data,height=1.6){
  g.gfx(x,y,w,height,'<rect x="2" y="1" width="'+(8*w-4)+'" height="'+(17*height-2)+'" fill="none" stroke="currentColor" stroke-width="1"/>');
  g.put(Math.round(x+(w-label.length)/2),Math.floor(y+height/2),label,on?'i c':'h');
  g.zone(x,y,w,height,label,'data-vkey="'+data+'"');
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
export function renderChoir(g,app,o){
  const c=app.ui.inst, n=o.p.balance;
  g.put(0,6,'VOICE',c.row===3?'h':'d');
  for(const [x,label,v] of [[7,'FEMALE',0],[15,'MIXED',128],[24,'MALE',255]]){
    g.put(x,5,label,n===v?'i':'').zone(x-.5,4.9,label.length+1,1.3,label,'data-vkey="mix'+v+'"');
  }
  const pos=6+Math.round(148*n/255);
  g.gfx(7.5,6.3,20,1.6,'<path stroke="currentColor" stroke-width="2" d="M6 13H154 M6 7V19 M80 6V20 M154 7V19"/><rect x="'+(pos-5)+'" y="5" width="10" height="16" fill="currentColor"/>');
  g.enc(7.5,6.2,20,1.9,{label:'Choir mix',max:255,get:()=>o.p.balance,fmt:v=>Math.round(v*100/255)+'% male',
    absolute:true,focus:()=>{c.row=3;},set:v=>blend(app,o,Math.abs(v-128)<=4?128:v)});
  g.put(0,9,'VOWEL',c.row===4?'h':'d');
  VOWELS.forEach((v,i)=>key(g,7+i*4.4,8.5,4.4,v,o.p.vowel===i,'v'+i,2));
  if(c.row>=3){
    info(g,app,[[c.row===3?'VOICE '+Math.round(100*(255-n)/255)+'% F / '+Math.round(100*n/255)+'% M':'VOWEL '+VOWELS[o.p.vowel]+'  CHANGE WHILE HOLDING A KEY','h']]);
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
  if (!text) { app.msg('ENTER ENGLISH TEXT'); return; }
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
    else if (!hear) app.msg('TEXT READY / C-4 ORIGINAL SPEED');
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
  field.style.cssText = 'position:absolute;z-index:4;left:calc(5 * var(--cw));top:calc(5 * var(--lh));' +
    'width:calc(24 * var(--cw));height:calc(6 * var(--lh));resize:none;overflow:auto;touch-action:pan-y;' +
    'font:inherit;color:var(--hi);background:var(--bg);caret-color:currentColor;outline:none;' +
    'border:1px solid var(--fg);border-radius:0;padding:4px;user-select:text;-webkit-user-select:text;';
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
  g.put(0,4,'ROOT C-4','d').put(12,4,(pending?.tone ?? o.tone) ? 'CARRIER ◀▶' : 'SPEECH  ◀▶','a');
  g.zone(11,4,12,1,'Switch speech or carrier','data-vkey="tone"');
  g.put(0,6,'TEXT',active ? 'i c' : 'd');
  g.gfx(5,5,24,6,'<rect x="1" y="1" width="190" height="100" fill="none" stroke="currentColor"/>');
  let line = pending?.text ?? o.text;
  for (let y=0; y<5 && line.length; y++) {
    let len = line.length > 22 ? line.lastIndexOf(' ',22) : line.length;
    if (len <= 0) len = 22;
    const more = y === 4 && line.length > len;
    g.put(6,6+y,more ? line.slice(0,19)+'...' : line.slice(0,len),'h');
    line = line.slice(len).trimStart();
  }
  g.zone(5,5,24,6,'Edit English text','data-vkey="text"');
  actions.forEach((s,i)=>key(g,5+i*12,12,11,s,c.row===4&&i===(c.col||0),s,2));
  if (c.row >= 3) {
    info(g,app,[[editingSpeech(app) ? 'DONE SAVES / ESC CANCELS' : 'C-4 ORIGINAL / C-5 2X / C-3 HALF SPEED','h']]);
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
