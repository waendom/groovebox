import assert from 'node:assert/strict';
import * as presets from '../js/state/presets.js';
import {choirPresets,speechPresets} from '../js/state/spoken.js';
import {drumGain,sourceGain,atSourceLevel} from '../js/state/levels.js';
import {migrateInst,migrateProject} from '../js/state/migrate.js';
import {createDemo} from '../js/state/demo.js';
import {MACRY_MODELS} from '../js/state/schema.js';

const clone = o => JSON.parse(JSON.stringify(o));
const check = x => assert.ok(Number.isFinite(x) && x >= .12 && x <= 4);
const banks = [...presets.SYNTH_PRESETS,...presets.FM_PRESETS,...presets.CLASSIC_PRESETS,
  ...presets.ACOUSTIC_PRESETS,...presets.VOCAL_PRESETS,...presets.SAMPLER_PRESETS,
  ...choirPresets,...speechPresets,...MACRY_MODELS.map((_,model)=>()=>{
    const x=presets.MACRY_PRESETS[0]();
    x.p.model=model;
    return x;
  })];
for(const make of banks){
  const o = migrateInst(make());
  const initial=clone(o), g=sourceGain(o);
  check(g);
  assert.deepEqual(clone(o),initial);
  o.name='MY SOUND';
  assert.equal(sourceGain(migrateInst(clone(o))),g);
  assert.equal(sourceGain(atSourceLevel(o)),1);
  assert.equal(sourceGain(clone(o)),g);
}
for (const make of presets.KIT_PRESETS) {
  const kit=migrateInst(make()), old=clone(kit);
  for(const pad of kit.pads)check(drumGain(pad,kit));
  assert.deepEqual(clone(kit),old);
  atSourceLevel(kit);
  assert.ok(kit.pads.every(p=>drumGain(p,kit)===1));
}
for(const make of presets.VOICE_PRESETS)check(drumGain(make()));
const d=migrateProject(createDemo());
assert.deepEqual(clone(migrateProject(clone(d))),clone(d));
assert.equal(sourceGain(presets.ACOUSTIC_PRESETS[6]()),1);
assert.ok(sourceGain(presets.synthPreset('WOBBLE'))<.2);
assert.ok(sourceGain(presets.ACOUSTIC_PRESETS[0]())>2);
console.log('Fixed trims, renaming, save/load, master settings, drums and source renders passed');
