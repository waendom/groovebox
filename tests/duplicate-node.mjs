import assert from 'node:assert/strict';
import {phtools} from '../js/screens/tools.js';
import {song,chain,phrase,fxhelp} from '../js/screens/tracker.js';
import {emptyProject,chain as makeChain,ph} from '../js/state/demo.js';
import {migrateProject} from '../js/state/migrate.js';
import {ACOUSTIC_PRESETS} from '../js/state/presets.js';

const p=emptyProject();
p.song[0][0]=p.song[1][0]=0x20;
p.chains[0x20]=makeChain(0x20,0x20);
p.chains[0x20][0].t=7;
p.phrases[0x20]=ph({0:'C-4 60 20 CHD40 STR03',1:'D-4 70 20'});
p.instruments[0x20]=ACOUSTIC_PRESETS[42]();
migrateProject(p);
p.motion[0x20]={test:[7,6]};
p.instruments[0x20].table={rows:[{n:2}]};
const cursor=()=>({row:0,col:0,top:0});
const ui={track:0,chainId:0x20,phraseId:0x20,instId:0x20,mon:[],last:{},song:cursor(),chain:cursor(),phrase:cursor()};
const app={project:p,ui,ensurePhrase(){},msg(s){this.message=s},player:{playing:false},
  engine:{running:false,hits:Array(8).fill({time:-1}),now:0}};
function send(view,...events) {
  for(const type of events) view.input(app, typeof type==='string'?{type}:type);
}
const preview=view=>view.render(app).rows.flat().filter(c=>c[1]==='i r').map(c=>c[0]).join('');
const snapshot=()=>JSON.stringify(p);
const original=snapshot();
send(song,'selToggle','b','paste');
assert.equal(preview(song),'21');
assert.equal(snapshot(),original);
send(song,{type:'move',dir:'right'});
assert.equal(preview(song),'20');
send(song,{type:'move',dir:'left'},'b');
assert.equal(snapshot(),original);
send(song,'paste','a');
assert.equal(p.song[0][0],0x21);
assert.equal(p.song[1][0],0x20);
assert.deepEqual(p.chains[0x21],p.chains[0x20]);
p.chains[0x21][0].t=0;
assert.equal(p.chains[0x20][0].t,7);
assert.equal(ui.clip.cells[0][0],0x20);
send(song,'paste','a'); // different number reuses 20
assert.equal(p.song[0][0],0x20);
send(song,'paste','a'); // skip the detached chain still holding data
assert.equal(p.song[0][0],0x22);
p.motion[0x21]={test:[2]};
send(chain,'selToggle','b','paste');
assert.equal(preview(chain),'22');
send(chain,'a');
assert.equal(p.chains[0x20][0].p,0x22);
assert.equal(p.chains[0x20][0].t,7);
p.motion[0x22].test[0]=99;
p.phrases[0x22][0].fx[0].a=1;
assert.equal(p.motion[0x20].test[0],7);
assert.equal(p.phrases[0x20][0].fx[0].a,0x40);
ui.phrase.col=2;
send(phrase,'selToggle',{type:'move',dir:'down'},'b');
ui.phrase.row=0;
send(phrase,'paste');
assert.equal(preview(phrase),'2121');
send(phrase,'a');
assert.deepEqual(p.phrases[0x20].slice(0,2).map(s=>s.i),[0x21,0x21]);
assert.deepEqual(p.instruments[0x21],p.instruments[0x20]);
p.instruments[0x21].table.rows[0].n=7;
assert.equal(p.instruments[0x20].table.rows[0].n,2);
assert.notEqual(p.instruments[0x21].mods,p.instruments[0x20].mods);
// Cutting a reference keeps the original object. Moving it should too.
send(phrase,'selToggle','del',{type:'move',dir:'down'},'paste','a');
assert.equal(p.phrases[0x20][1].i,0x21);
send(phrase,'selToggle',{type:'opt',dir:'up'},'a');
assert.equal(p.phrases[0x20][0].i,0x21);
assert.equal(p.phrases[0x20][1].i,null);
p.song[0][0]=255;
p.chains[255]=makeChain(1);
send(song,'selToggle','b','paste','a');
assert.equal(p.song[0][0],0);
for(let i=0;i<256;i++)p.chains[i]=makeChain(i);
p.song[0][1]=1;
delete p.chains[3]; // not enough space for both clones
send(song,'selToggle',{type:'move',dir:'right'},'b');
ui.song.col=0;
const full=snapshot();
send(song,'paste','a');
assert.equal(snapshot(),full);
assert.match(app.message,/NO FREE/);
send(song,'b');
console.log('Duplicate preview, references, moves, motion, table, identity, FF wrap and full bank passed');

{
  const fresh=emptyProject(); migrateProject(fresh);
  fresh.chains[32]=makeChain(32,32);
  fresh.chains[32][0].t=5;
  fresh.phrases[32]=ph({0:'D-4 60 20 DMP60'});
  const key='K32.1.0';
  fresh.motion[32]={[key]:[null,170]};
  const u={...ui,place:null,sel:null,phrase:cursor(),chain:cursor(),chainId:32,phraseId:32,
    last:{note:60,inst:32,fx:{c:'DMP',a:160}}};
  const a={...app,project:fresh,ui:u,go(view){u.screen=view;},goView(view){u.screen=view;phtools.enter(a)}};
  phrase.input(a,{type:'b'});
  assert.equal(u.screen,'phtools');
  phtools.input(a,{type:'move',dir:'up'});
  assert.equal(u.tools.row,7);
  assert.match(phtools.render(a).rows[12].map(c=>c[0]).join(''),/DUPLICATE +TO 21 ROW 2/);
  phtools.input(a,{type:'a'}); phtools.input(a,{type:'aUp',tap:true});
  assert.equal(u.screen,'phrase');
  assert.equal(u.phraseId,33);
  assert.deepEqual(fresh.chains[32][2],{p:33,t:5});
  fresh.phrases[33][0].fx[0].a=0;
  fresh.phrases[33][0].n=77;
  fresh.motion[33][key][1]=110;
  assert.equal(fresh.phrases[32][0].n,62);
  assert.equal(fresh.phrases[32][0].fx[0].a,96);
  assert.equal(fresh.motion[32][key][1],170);
  for (let i=0;i<3;i++) {
    u.phrase.row=5; u.phrase.col=3+2*i;
    const open=()=>phrase.input(a,{type:'edit',dir:'up'});
    open(); assert.equal(u.screen,'fxhelp');
    fxhelp.input(a,{type:'b'});
    assert.equal(fresh.phrases[33][5].fx[i],null);
    open(); fxhelp.input(a,{type:'a'});
    assert.deepEqual(fresh.phrases[33][5].fx[i],{c:'DMP',a:160});
    assert.equal(fresh.phrases[33][5].n,null);
  }
  u.chain.row=0;
  for (const ev of ['selToggle','b',{type:'move',dir:'down'},{type:'move',dir:'down'},
    {type:'move',dir:'down'},'paste','paste']) chain.input(a,typeof ev==='string'?{type:ev}:ev);
  assert.equal(fresh.chains[32][3].p,34);
  assert.deepEqual(fresh.phrases[34],fresh.phrases[32]);
  console.log('PHRASE TOOLS, editable copy, double paste and FX1–3 on empty steps passed');
}
