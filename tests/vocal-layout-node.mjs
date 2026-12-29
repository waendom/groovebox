// Test the actual 44 × 21 screen buffers and their overlaid hit areas. The page starts at column 1, line 2 (its
// own column 0, line 1): X, Y; the status panel at column 32.
import assert from 'node:assert/strict';
import { inst, defaultOf, presets } from '../js/screens/instrument.js';
import { emptyProject } from '../js/state/demo.js';
import { migrateInst, migrateProject } from '../js/state/migrate.js';
import { VOCAL_PRESETS } from '../js/state/presets.js';
import { VOWELS, acousticParams, VOCAL_MODEL } from '../js/state/schema.js';

const project = migrateProject(emptyProject());
const ui = { instId: 2, track: 1, screen: 'inst', inst: { row: 0, col: 0, top: 0, char: 0 }, last: {}, mon: [] };
const app = { project, ui, player: {}, engine: { hits: project.tracks.map(() => ({time:-1})), paramChanged() {} } };
const render = () => inst.render(app);
const text = row => row.map(c => c[0]).join('');
const X = 1, Y = 1;
const panel = g => g.rows.slice(0, 19).map(row => row.slice(32));
const coords = markup => Array.from(markup.matchAll(/calc\(([-.\d]+) \*/g), m => Number(m[1]));
const zone = (g, k) => coords(g.overlays.find(s => s.includes('data-vkey="' + k + '"')));
project.instruments[2] = migrateInst(defaultOf('acoustic'));
const status = panel(render());
delete project.instruments[2];
assert.deepEqual(panel(render()), status);

for (const type of ['choir']) {
  const o = project.instruments[2] = migrateInst(defaultOf(type));
  const labels = VOWELS;
  for (const row of [0, 3, 4]) for (let choice = 0; choice < labels.length; choice++) {
    ui.inst.row = row;
    o.p.vowel = choice;
    const g = render();
    assert.deepEqual(panel(g), status);
    assert.ok(g.rows.slice(4, 19).every(r => r[30][0] === ' ' && r[31][0] === ' ' && r[0][0] === ' '));
    for (const y of [5, 12, 16]) assert.equal(text(g.rows[y + Y]).slice(0, 30).trim(), '');
    const areas = g.overlays.filter(s => s.includes('data-vkey') || s.includes('data-enc')).map(coords);
    for (const [i, a] of areas.entries()) {
      const [x,y,w,h] = a;
      assert.ok(a.every(v => Number.isInteger(v*2)) && x >= X && x+w <= 30 && y+h <= 19);
      for (const [l,t,b,d] of areas.slice(i+1)) assert.ok(x+w <= l || l+b <= x || y+h <= t || t+d <= y);
    }
    labels.forEach((label, i) => {
      const [x,y,w,h] = zone(g, 'v'+i);
      assert.deepEqual([x,y,w,h], [X+4.5+4*i,Y+13,4,3]);
      const margin = -.5;
      const focused = row === 4 && choice === i;
      if (focused) {
        assert.equal(g.rows[y][x+margin][0], '╔');
        assert.equal(g.rows[y+2][x+w-1-margin][0], '╝');
      }
      const mid = g.rows[y+1];
      const start = text(mid).indexOf(label, x+1);
      const shift = mid[start][1].split(' ').includes('o') ? -0.5 : 0;
      assert.equal(start + shift + label.length/2, x+w/2);
    });
  }
  {
    for (const [n,name] of [[0,'FEMALE'],[128,'MIXED'],[255,'MALE']]) {
      render().encs[0].set(n);
      const g = render(), [x,,w] = zone(g,'mix'+n);
      const rail = g.overlays.find(s => s.includes('<rect class="px"'));
      const thumb = Number(rail.match(/<rect class="px" x="(\d+)"/)[1]) + 6;
      assert.equal(coords(rail)[0] + thumb/8, x+w/2);
      const labelX = text(g.rows[7 + Y]).indexOf(name, x);
      const shift = g.rows[7 + Y][labelX][1].includes('o') ? -.5 : 0;
      assert.equal(labelX + shift + name.length/2, x+w/2);
    }
  }
}

// LOAD of an old voice shows what SINGER has: VOCAL is not offered any more. Existing songs retain their original voice IDs, as
// exercised by vocal-node.mjs.
ui.presets = { cat:'singer', tab:'own', row:0, top:0 };
const voices = presets.render(app).rows.map(text);
assert.match(voices[0], /PRESETS SINGER/);
assert.deepEqual(voices.slice(3, 12).map(l => l.slice(3, 16).trim()), ['SOUL F', 'EDGE F', 'SOUL M', 'VELVET M', 'CLEAR M', 'SMOKE M', 'CHOIR', 'CHOIR F', 'CHOIR M']);
const solo = project.instruments[2] = migrateInst(VOCAL_PRESETS[0]());
Object.assign(ui.inst, { view: 'params', viewId: 2 });
ui.inst.row = 3 + acousticParams(VOCAL_MODEL).filter(d => d.k !== 'model').findIndex(d => d.k === 'voice'); // (MODEL is not offered: TYPE says VOCAL)
for (let i=0; i<5; i++) inst.input(app, {type:'edit', dir:'right'});
assert.equal(solo.p.voice, 1);
console.log('Vocal layout, focus, hit areas, status panel and solo selection passed');
