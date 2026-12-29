import assert from 'node:assert/strict';
import {inst, TYPES, defaultOf, setInstType} from '../js/screens/instrument.js';
import {vocalTap} from '../js/screens/vocal-pages.js';
import {makeProjectFile,readProjectFile} from '../js/state/transfer.js';
import {emptyProject} from '../js/state/demo.js';
import {migrateProject,migrateInst} from '../js/state/migrate.js';
import {macrosOf,macroText,setMacro} from '../js/state/macros.js';
import {samples,presets,ENGINES} from '../js/screens/instrument.js';
import {SYNTH_SHELVES,ACOUSTIC_SHELVES,ACOUSTIC_PRESETS,SYNTH_PRESETS,FM_PRESETS,MACRY_PRESETS,CLASSIC_PRESETS,VOCAL_PRESETS} from '../js/state/presets.js';
import {isRecorded,singerPresets} from '../js/state/spoken.js';
import {render} from './vocal-render.mjs';

const project=migrateProject(emptyProject());
const ui={instId:1,track:0,screen:'inst',menu:{open:false},inst:{row:0,col:0,top:0,char:0},mon:[],last:{}};
const app={project,ui,player:{},engine:{hits:project.tracks.map(()=>({time:-1})),instrumentReplaced(){},paramChanged(){},unlock(){},preview(){},samples:{ensure(){},info:()=>null,list:()=>[],seconds:()=>0,buffer:()=>null}},
 dirty(){},snapshot(){},saveSpeechEdit(){},msg(){},go(id){ui.screen=id;}};
const obj=()=>project.instruments[1],page=()=>inst.render(app),lines=()=>page().rows.map(row=>row.map(cell=>cell[0]).join(''));
const event=(type,dir)=>inst.input(app,{type,dir});
app.goView=app.go;app.engine.audition=(...x)=>{app.heard=x;};app.focusAcoustic=()=>{};

// TYPE: six, round and round; what one had comes back
const original=obj(), seen=[];
for(let i=0;i<TYPES.length;i++){event('edit','right');seen.push(obj().type);assert.equal(ui.inst.row,0);assert.ok(lines().length);}
assert.deepEqual(TYPES,['kit','synth','acoustic','singer','grain','sampler']);
assert.equal(new Set(seen).size,6);assert.equal(obj(),original);

// SYNTH: one word, whichever engine; TYPE comes back to the sound it had
setInstType(app,1,'synth');const first=obj();
for(const t of ['synth','fm','macry']){setInstType(app,1,t);assert.match(lines()[2],/SYNTH/);assert.doesNotMatch(lines()[2],/MODULAR|FM|MODELS/);}
event('move','right');assert.equal(ui.inst.tcol,0);
setInstType(app,1,'fm');obj().p.fb=77;const fm=obj();event('edit','right');assert.equal(obj().type,'acoustic');event('edit','left');assert.equal(obj(),fm);event('edit','left');assert.equal(obj().type,'kit');event('edit','right');assert.equal(obj(),fm);
setInstType(app,1,'synth');assert.equal(obj(),first);

// its presets: every one on a shelf, once; the kinds on the left, what they hold on the right
const names=[SYNTH_PRESETS,FM_PRESETS,MACRY_PRESETS,CLASSIC_PRESETS].flat().map(f=>f().name), shelved=SYNTH_SHELVES.flatMap(([,n])=>n);
assert.deepEqual(names.filter(n=>!shelved.includes(n)),[]);assert.deepEqual(shelved.filter((n,i)=>!names.includes(n)||shelved.indexOf(n)!==i),[]);
const list=()=>presets.render(app).rows.map(r=>r.map(c=>c[0]).join('')), press=(type,x={})=>presets.input(app,{type,...x});
const load=()=>{ui.inst.row=2;ui.inst.col=0;ui.screen='inst';event('a');assert.equal(ui.screen,'presets');};
assert.equal(obj().name,'INIT');load();assert.deepEqual([ui.presets.shelf,ui.presets.row,ui.presets.side],[0,0,1]);assert.match(list()[3],/^ *LEAD +5 .*SUPERSAW +MODULAR/);assert.match(list()[4],/^ *BASS +11 .*HOOVER/); // a bare one: SUPERSAW
obj().name='WOBBLE';load();
assert.match(list()[7],/WOBBLE +MODULAR/);assert.equal(ui.presets.side,1); // opens where the sound of now stands
press('move',{dir:'left'});press('move',{dir:'down'});assert.match(list()[3],/LEAD.*E\.PIANO/);
press('tapTab',{tab:'k6'});press('move',{dir:'right'});press('move',{dir:'down'});press('play');assert.equal(app.heard[1],'fm');assert.equal(app.heard[0].name,'VIOLIN');
press('a');assert.equal(ui.screen,'inst');assert.equal(obj().type,'fm');assert.equal(obj().name,'VIOLIN');assert.ok(macrosOf(obj()));assert.ok(!('group' in obj())&&!('note' in obj()));
ui.presets={cat:'synth',shelf:SYNTH_SHELVES.length,row:0,top:0,side:0,back:'inst'};ui.screen='presets';assert.match(list().join(' '),/NONE YET/);press('move',{dir:'right'});press('play');press('a');assert.equal(ui.screen,'presets');press('b');assert.equal(ui.screen,'inst');

// ACOUSTIC opens with its knobs, whatever was looked at before
setInstType(app,1,'acoustic');assert.equal(page().encs.length,8); // (six knobs, and the two corners of the envelope)
event('instView');assert.notEqual(page().encs.length,8);
project.instruments[9]=migrateInst(defaultOf('acoustic'));ui.instId=9;assert.equal(page().encs.length,8);ui.instId=1;
// its presets stand on shelves, too: every one of the sixty once, and the list opens where the sound of now stands, or its instrument
{const names=ACOUSTIC_PRESETS.map(f=>f().name),on=ACOUSTIC_SHELVES.flatMap(([,n])=>n);assert.equal(on.length,60);assert.deepEqual([...on].sort(),[...names].sort());}
obj().name='NYL MUTE';load();assert.match(list()[3+ui.presets.row],/NYL MUTE +NYLON/);assert.equal(ACOUSTIC_SHELVES[ui.presets.shelf][0],'GUITAR');
press('move',{dir:'left'});press('move',{dir:'down'});press('move',{dir:'right'});press('move',{dir:'down'});assert.match(list().join(' '),/KEYS [A-G]/);press('play');assert.equal(app.heard[0].name,'HARP AIR');
press('a');assert.equal(obj().name,'HARP AIR');assert.equal(obj().type,'acoustic');assert.equal(page().encs.length,8);
obj().name='MINE';load();assert.match(list()[3+ui.presets.row],/HARP/);press('b');

// songs from before: a choir keeps its page and its sound; TYPE leads on from SINGER's place
project.instruments[1]=migrateInst(defaultOf('choir'));Object.assign(ui.inst,{row:0,tcol:0,col:0,view:'params'});assert.ok(isRecorded(obj()));
assert.match(lines()[2],/VOCAL/);assert.equal(obj().p.direct,255);assert.ok(lines()[8].includes('MIXED'));
for(const n of [0,128,255]){vocalTap(app,'mix'+n);assert.equal(obj().p.balance,n);}
for(let i=0;i<5;i++){vocalTap(app,'v'+i);assert.equal(obj().p.vowel,i);}
event('instView');assert.equal(page().encs.length,8);event('instView');
{const {out}=render(obj(),{note:52});assert.ok(out.every(v=>Number.isFinite(v)&&Math.abs(v)<1)&&out.some(v=>Math.abs(v)>.01));}
ui.inst.row=0;event('edit','left');assert.equal(obj().type,'acoustic');
assert.ok(isRecorded(VOCAL_PRESETS[0]())&&!isRecorded(defaultOf('acoustic'))&&!isRecorded(singerPresets[6]()));

// VOCODER is a SINGER that speaks the same text; it stays one when the song is saved and read again
project.instruments[1]={type:'vocoder',name:'ROBO',text:' One,\n two. ',tone:1,note:60,tic:3,p:{vol:150,pan:40,cutoff:90,reso:20,route:1,tune:26,d:255}};
const copy=migrateProject(readProjectFile(makeProjectFile(project,[])).project).instruments[1];
assert.deepEqual([copy.type,copy.name,copy.text,copy.tic,copy.p.mode,copy.p.voice,copy.p.vol,copy.p.pan,copy.p.route,copy.p.tune,'tone' in copy],['singer','ROBO','One, two.',3,0,4,150,40,1,16,false]);
assert.deepEqual(migrateInst(structuredClone(copy)),copy);assert.ok(!macrosOf(copy));
assert.equal(migrateInst({type:'vocoder',name:'X'}).text,'I owe you.');

// the choir of SINGER
project.instruments[1]=migrateInst(singerPresets[6]());Object.assign(ui.inst,{row:4,area:1,top:0});assert.match(lines().join(' '),/VOICE +CHOIR/);

// SPEECH beside IMPORT on the sample list
let action='';const lib={ui:{samples:{row:0}},engine:{samples:{list:()=>[]}},requestImport(){action='import'},requestSpeech(){action='speech'}};
samples.input(lib,{type:'move',dir:'right'});samples.input(lib,{type:'a'});assert.equal(action,'speech');samples.input(lib,{type:'move',dir:'left'});samples.input(lib,{type:'a'});assert.equal(action,'import');
const x=migrateInst(defaultOf('choir'));setMacro(x,0,42);assert.equal(x.p.balance,42);assert.ok(macroText(x,0)!=='---'&&Object.keys(ENGINES).length===3);
console.log('Six types, three engines, shelves of SYNTH and ACOUSTIC, knobs first, old choir, VOCODER to SINGER and SPEECH passed');
