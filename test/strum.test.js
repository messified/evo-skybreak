import test from 'node:test';
import assert from 'node:assert/strict';
import {rate,renderStrum,strings,frets} from '../src/strum.js';

test('the universe opens on Esus2 with both outer E strings open',()=>{
 assert.deepEqual(frets,[0,2,4,4,0,0]);
 assert.deepEqual(strings.map(f=>Math.round(69+12*Math.log2(f/440))),[40,47,54,59,59,64])
});

test('the rendered strum has the five distinct fundamentals, stereo sustain and a quiet release',()=>{
 const channels=renderStrum();
 assert.equal(channels.length,2);
 const [left,right]=channels;
 for(const ch of channels){
  assert.equal(ch.length,rate*5);
  const peak=ch.reduce((p,v)=>Math.max(p,Math.abs(v)),0);
  assert.ok(peak>.5&&peak<1);
  assert.ok(Math.abs(ch.at(-1))<.0001)
 }
 assert.notDeepEqual(left,right);
 // Check the actual sounding pitches after the pick has crossed all six strings.
 function magnitude(hz){
  let x=0,y=0;
  for(let i=0;i<rate;i++){
   const phase=2*Math.PI*i/rate,at=i+Math.round(.15*rate);
   const v=.5*(left[at]+right[at])*(1-Math.cos(phase));
   x+=v*Math.cos(phase*hz);y+=v*Math.sin(phase*hz)
  }
  return Math.hypot(x,y)/rate
 }
 for(const hz of new Set(strings)){
  assert.ok(magnitude(hz)>.002,'Missing string at '+hz);
  assert.ok(magnitude(hz)>3*Math.max(magnitude(hz-4),magnitude(hz+4)))
 }
 assert.ok(magnitude(strings[2])>5*magnitude(220),'The suspended note should be F♯, not A')
})
