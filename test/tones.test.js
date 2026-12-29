import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,dist,flightTarget} from '../src/world.js';
import {frequency,notes} from '../src/tones.js';

test('the twelve labels and pitches walk clockwise in fifths within C4–B4',()=>{
 assert.deepEqual(notes,['F♯','D♭','A♭','E♭','B♭','F','C','G','D','A','E','B']);
 const pitch=notes.map((_,i)=>69+12*Math.log2(frequency(i)/440));
 assert.deepEqual(pitch.map(Math.round),[66,61,68,63,70,65,60,67,62,69,64,71]);
 for(const [i,n] of pitch.entries()){
  assert.ok(Math.abs(n-Math.round(n))<1e-8);
  assert.equal((Math.round(pitch[(i+1)%12])-Math.round(n)+12)%12,7)
 }
});

function demo(manualTuning,collectAll=false){
 const events=[];
 const world=createWorld((name,actor)=>{
  const {points,passed,tuned,tuning}=world.state;
  events.push({name,actor,points,passed,tuned,tuning})
 },{manualTuning});
 const s=world.state;
 function drive(){
  for(let i=0;i<2500&&!s.done&&!s.tuning;i++){
   const p=s.player,launch=s.jetpack.active&&(!collectAll||s.points===19);
   const goal=p.jetpack?flightTarget(s):launch?s.jetpack:s.pickups.find(r=>!r.taken);
   const d=Math.max(.01,dist(p,goal));
   world.advance(1/60,{x:(goal.x-p.x)/d,z:(goal.z-p.z)/d,fire:true})
  }
  assert.ok(s.tuning||s.done,'the course should reach a challenge or the finish')
 }
 return {...world,drive,log:name=>events.filter(e=>e.name===name)}
}

test('optional gold never changes the twelve automatic unlocks',()=>{
 for(const collectAll of [false,true]){
  const {state:s,drive,log}=demo(false,collectAll);
  drive();
  assert.equal(s.done,'won');
  assert.equal(s.points,20);
  assert.equal(log('tune').length,0);
  const locks=log('note');
  assert.deepEqual(locks.map(e=>e.tuned),[1,2,3,4,5,6,7,8,9,10,11,12]);
  assert.deepEqual(locks.slice(0,5).map(e=>e.points),[1,2,4,6,collectAll?19:8]);
  assert.equal(locks[4].actor,s.jetpack);
  assert.deepEqual(locks.slice(5,11).map(e=>e.passed),[1,2,3,4,5,6]);
  assert.equal(locks.at(-1).actor,s.pickups.at(-1))
 }
});

test('manual challenges freeze the simulation until a single lock launches or wins',()=>{
 const {state:s,drive,advance,log,lockTone,reset}=demo(true);
 assert.equal(lockTone(),false);
 for(const n of [5,12]){
  drive();
  assert.equal(s.done,'');
  assert.equal(s.tuning,n);
  assert.equal(s.tuned,n-1);
  assert.equal(s.player.jetpack,n===12);
  assert.equal(s.jetpack.active,n===5);
  assert.equal(s.pickups.at(-1).taken,false);
  assert.equal(log('tune').at(-1).actor,s.player);
  const before=structuredClone(s);
  for(let i=0;i<60;i++)advance(1/60,{x:1,z:-1,fire:true,jump:true,slash:true,super:true});
  assert.deepEqual(s,before);
  assert.equal(lockTone(),true);
  assert.equal(lockTone(),false);
  assert.equal(s.tuning,0);
  assert.equal(s.tuned,n);
  assert.equal(s.time,before.time);
  assert.equal(s.points,before.points+Number(n===12));
  assert.equal(s.player.armor,before.player.armor);
  assert.equal(s.player.jetpack,true);
  assert.equal(log('jetpack').length,1)
 }
 assert.equal(s.done,'won');
 assert.equal(log('won').length,1);
 assert.equal(log('pickup').length,20);
 assert.equal(log('note').length,12);
 assert.deepEqual(log('tune').map(e=>e.tuning),[5,12]);
 reset();
 assert.equal(s.tuned,0);
 assert.equal(s.tuning,0);
 assert.equal(lockTone(),false)
});
