import assert from 'node:assert/strict';
import { inst, defaultOf } from '../js/screens/instrument.js';
import { phrase } from '../js/screens/tracker.js';
import { helpState, renderMenu, menuTap, manualPages } from '../js/screens/menu.js';
import { MANUAL } from '../js/screens/manual.js';
import { ACOUSTIC_PRESETS } from '../js/state/presets.js';
import { ph } from '../js/state/demo.js';
import { keyText } from '../js/ui/panel.js';

const ui = { instId: 1, last:{inst:2}, phraseId:0, phrase:{row:3} };
const project = { instruments:{2:defaultOf('fm')}, phrases:{0:ph({0:'E-3 68 01 CHD50 STR03',5:'C-4 60 02'})} };
const app = { project, ui };
const grid = (screen, id) => renderMenu(app,screen,id).rows.map(r=>r.map(c=>c[0]).join('').trimEnd()).join('\n');
function check(screen,id) {
  ui.menu = helpState(id);
  const first = grid(screen,id);
  const help = screen.helpFor(app);
  menuTap(app,'more');
  const more = grid(screen,id);
  for (const [i,[key,description]] of help.keys.entries()) {
    const page = i<4 ? first : more;
    assert.ok(page.includes(keyText(key)) && page.includes(description), key+' / '+description);
  }
  return first;
}
for (const make of ACOUSTIC_PRESETS) {
  const x = project.instruments[1] = make();
  const first = check(inst,'inst');
  if ([17,18,21].includes(x.p.model)) assert.match(check(phrase,'phrase'),/BRH/);
  if ([14,16,20].includes(x.p.model)) assert.match(check(phrase,'phrase'),/STR03/);
  if (x.p.model <= 2) {
    for (const page of [first,check(phrase,'phrase')]) {
      assert.match(page,/STR03/);
      assert.match(page,/DMPFF/);
    }
    ui.phrase.row = 5;
    assert.equal(phrase.helpFor(app),phrase.help);
    ui.phrase.row = 3;
  }
}
project.instruments[1] = defaultOf('choir');
assert.match(check(inst,'inst'),/MIXED/);
project.instruments[1] = defaultOf('vocoder');
assert.match(check(inst,'inst'),/KEYBOARD/);
ui.menu = helpState('inst');
menuTap(app,'tabman');
const read = (titles) => titles.map((title) => {
  const index = MANUAL.findIndex(m=>m.title===title);
  assert.ok(index>=0,title);
  menuTap(app,'man'+index);
  let all = '';
  for (const page of manualPages(index)) {
    assert.ok(page.length<=16 && page.every(line=>line.t.length<=42));
    all += grid(inst,'inst');
    menuTap(app,'mnext');
  }
  return all;
}).join('');
for (const [titles, terms] of [
  [['COMMANDS'], ['STR','DMP','BRH','PUP','PDN']],
  [['INSTRUMENT (I)','ACOUSTIC','VOICES'], ['STR03','DMP','BRH','CHOIR','VOCODER','NINE TYPES','KALIMBA','GONG','UPRIGHT','HANDPAN','HARP','SAX','HARMONICA','CELESTA','SITAR','DUDUK']],
]) { const all = read(titles); for (const term of terms) assert.ok(all.includes(term),term); }
console.log('INST, PHRASE, inherited guitar, other track instruments, MORE and MANUAL passed');
