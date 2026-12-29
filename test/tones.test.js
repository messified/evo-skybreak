import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,dist,flightTarget} from '../src/world.js';
import {frequency,notes,pitchClass} from '../src/tones.js';
import {emblems,orbit} from '../src/sigils.js';

test('each note has a distinct symbol and a reverse chart that closes the circle at B',()=>{
 assert.equal(emblems.length,notes.length);
 const charts=notes.map((_,i)=>orbit(i));
 assert.equal(new Set([...emblems,...charts]).size,notes.length*2);
 for(const [i,chart] of charts.entries()){
  assert.doesNotMatch(chart,/NaN|undefined|Infinity/);
  assert.equal(pitchClass(i+1),(pitchClass(i)+7)%12);
  assert.equal(pitchClass(i),Math.round(69+12*Math.log2(frequency(i)/440))%12)
 }
 assert.equal(orbit(notes.length),orbit(0))
});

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

test('early and late launches earn the same single note at the finish',()=>{
 for(const collectAll of [false,true]){
  const {state:s,drive,log}=demo(false,collectAll);
  drive();
  assert.equal(s.done,'won');
  assert.equal(s.points,20);
  assert.equal(log('tune').length,0);
  assert.equal(log('jetpack')[0].points,collectAll?19:8);
  assert.equal(log('jetpack')[0].tuned,0);
  assert.ok(log('gate').every(e=>e.tuned===0));
  assert.equal(log('note').length,1);
  assert.deepEqual(log('note')[0],{name:'note',actor:s.pickups.at(-1),points:20,passed:6,tuned:1,tuning:0})
 }
});

test('only the final ring freezes the simulation until the stage note is tuned',()=>{
 const {state:s,drive,advance,log,lockTone,reset}=demo(true);
 assert.equal(lockTone(),false);
 drive();
 assert.equal(s.done,'');
 assert.equal(s.tuning,1);
 assert.equal(s.tuned,0);
 assert.equal(s.player.jetpack,true);
 assert.equal(s.jetpack.active,false);
 assert.equal(s.pickups.at(-1).taken,false);
 assert.equal(log('tune')[0].actor,s.player);
 assert.equal(log('note').length,0);
 assert.equal(log('jetpack').length,1);
 const before=structuredClone(s);
 for(let i=0;i<60;i++)advance(1/60,{x:1,z:-1,fire:true,jump:true,slash:true,super:true});
 assert.deepEqual(s,before);
 assert.equal(lockTone(),true);
 assert.equal(lockTone(),false);
 assert.equal(s.tuning,0);
 assert.equal(s.tuned,1);
 assert.equal(s.time,before.time);
 assert.equal(s.points,before.points+1);
 assert.equal(s.player.armor,before.player.armor);
 assert.equal(s.done,'won');
 assert.equal(log('won').length,1);
 assert.equal(log('pickup').length,20);
 assert.equal(log('note').length,1);
 assert.deepEqual(log('tune').map(e=>e.tuning),[1]);
 reset();
 assert.equal(s.stage,0);
 assert.equal(s.tuned,0);
 assert.equal(s.tuning,0);
 assert.equal(lockTone(),false)
});

test('only valid note indexes can start a stage',()=>{
 const world=createWorld();
 for(const n of [-1,12,.2,NaN,'1'])assert.throws(()=>world.reset(n),RangeError);
 assert.equal(world.state.stage,0)
});
