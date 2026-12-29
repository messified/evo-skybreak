import test from 'node:test';
import assert from 'node:assert/strict';
import {createCampaign} from '../src/campaign.js';
import {modes,alienPitch} from '../src/modes.js';
import {notes,frequency} from '../src/tones.js';

test('every completed level permanently lights one new segment, even across reloads',()=>{
 const data=new Map();
 const store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)});
 for(let i=0;i<12;i++){
  const journey=createCampaign(store);
  assert.equal(journey.next,i);
  assert.ok(journey.playable(i));
  assert.equal(journey.playable(i+1),false);
  assert.equal(journey.complete(i+1),false);
  assert.equal(journey.complete(i),true);
  assert.equal(journey.complete(i),false);
  assert.equal(journey.complete(0),false);
  assert.equal(journey.earned,i+1)
 }
 const finished=createCampaign(store);
 assert.equal(finished.earned,12);
 assert.equal(finished.next,0);
 for(let i=0;i<12;i++)assert.equal(finished.playable(i),true);
 assert.equal(finished.complete(12),false)
});

test('storage errors and invalid progress never block play or unlock other stages',()=>{
 for(const storage of [()=>{throw Error('denied')},()=>({getItem:()=>'-1'}),()=>({getItem:()=>'777'}),()=>({getItem:()=>'no'})]){
  const journey=createCampaign(storage);
  assert.equal(journey.next,0);
  assert.equal(journey.playable(null),false);
  assert.equal(journey.complete(0),true);
  assert.equal(journey.next,1)
 }
});

test('every alien has a distinct in-mode pitch with a matching note label',()=>{
 assert.equal(modes.length,notes.length);
 assert.equal(new Set(modes).size,7);
 for(let stage=0;stage<12;stage++){
  const tones=Array.from({length:7},(_,i)=>alienPitch(stage,i));
  assert.equal(tones[0].hz,frequency(stage));
  assert.equal(tones[0].label,notes[stage]);
  assert.equal(new Set(tones.map(x=>x.label)).size,7);
  const steps=tones.map(x=>Math.round(12*Math.log2(x.hz/tones[0].hz)));
  for(const [i,{hz,label}] of tones.entries()){
   const n={C:0,D:2,E:4,F:5,G:7,A:9,B:11}[label[0]]+
    (label.endsWith('♯')?1:-1)*(label.length-1);
   assert.equal((n+12)%12,Math.round(69+12*Math.log2(hz/440))%12);
   assert.ok([1,2].includes((steps[i+1]??12)-steps[i]))
  }
  if(modes[stage]==='Lydian')assert.deepEqual(steps,[0,2,4,6,7,9,11])
 }
 assert.equal(modes.at(-1),'Lydian')
})
