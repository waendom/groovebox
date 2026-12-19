import assert from 'node:assert/strict';
import {speakEnglish,transcribe} from '../js/audio/english.js';
import {phoneCodes,entryCount,diphones} from '../js/audio/english-data.js';
import {samples} from '../js/screens/instrument.js';
const ids=[...new Set(Object.values(phoneCodes).map(s=>s.replace(/[012]/,'')))];
assert.equal(ids.length,39);
assert.equal(entryCount,124926);
assert.equal(Object.keys(diphones).length,1623);
const speech=speakEnglish('I owe you.');
assert.equal(speech.pronunciation,'AY1 | OW1 | Y UW1.');
assert.deepEqual(speech.samples,speakEnglish('AY1 | OW1 | Y UW1.',{phones:true}).samples);
assert.notDeepEqual(speech.samples,speakEnglish('I owe you?').samples);
assert.ok(speech.events.filter(e=>e.key==='pau').length===3);
assert.equal(transcribe('Every little sound feels different.').unknown.length,0);
assert.deepEqual(transcribe('Grooveboxxxxx').unknown,['grooveboxxxxx']);
assert.throws(()=>speakEnglish('XX',{phones:true}));
assert.throws(()=>speakEnglish('   '));
assert.throws(()=>speakEnglish('A'.repeat(221)));
assert.throws(()=>speakEnglish('8'.repeat(180)));
assert.throws(()=>speakEnglish('hi',{pitch:Infinity}));
const check=({samples:x,sr})=>{
 assert.ok(x.length>sr*.15 && x.length<sr*30);
 assert.ok(x.every(y=>Number.isFinite(y)&&Math.abs(y)<.82));
 assert.ok(x.some(y=>Math.abs(y)>.002));
 assert.equal(x[0],0);assert.equal(x.at(-1),0);
};
for(const id of ids)check(speakEnglish('AH0 '+id+' AA1',{phones:true}));
for(const line of ['This is my voice.','Raise your voice!','The quick brown fox jumps over the lazy dog.',
 'Every little sound feels different.',"Don't go. Stay here, please.",'One 2 three 4','Just breathe. Take your time.']){
 for(const bright of [false,true])for(const rate of [.65,1,1.5])check(speakEnglish(line,{bright,rate}));
}
let action='';
const app={ui:{samples:{row:0}},engine:{samples:{list:()=>[]}},
 requestImport(){action='import'},requestSpeech(){action='speech'}};
samples.input(app,{type:'move',dir:'right'});
samples.input(app,{type:'a'});assert.equal(action,'speech');
samples.input(app,{type:'move',dir:'left'});
samples.input(app,{type:'a'});assert.equal(action,'import');
console.log('English voice, stress, 39 phones, 1623 diphones, limits, text and sampler routing passed');
