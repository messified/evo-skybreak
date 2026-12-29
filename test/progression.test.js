import test from 'node:test';
import assert from 'node:assert/strict';
import {layout,setLevel,rings,jetpad,obstacles,enemies,skyCourse,spawn} from '../src/layout.js';
import {stages} from '../src/stages.js';
import {notes} from '../src/tones.js';
import {createWorld,dist,flightTarget} from '../src/world.js';
import {createRescue} from '../src/rescue.js';

test('each note has its own island, flight path and unobstructed map landmarks',()=>{
 assert.equal(stages.length,notes.length);
 const islands=new Set(),courses=new Set();
 for(const i of stages.keys()){
  setLevel(i);
  assert.equal(layout.stage,i);
  assert.equal(layout.obstacles,obstacles);
  assert.deepEqual(layout.rings,[...rings.slice(0,-1),jetpad]);
  assert.equal(rings.length,20);
  assert.equal(skyCourse.length,6);
  assert.equal(enemies.length,7);
  assert.equal(obstacles.length,19);
  islands.add(JSON.stringify(layout.rings));
  courses.add(JSON.stringify(skyCourse));
  for(const o of obstacles){
   assert.ok(o.r>0&&Number.isFinite(layout.height(o.x,o.z)));
   for(const [x,z] of [spawn,...layout.rings,...enemies]){
    assert.ok(Math.hypot(o.x-x,o.z-z)>o.r+.77,stages[i].name+' blocked at '+[x,z])
   }
  }
 }
 assert.equal(islands.size,notes.length);
 assert.equal(courses.size,notes.length);
 setLevel(0)
});

// Use the real movement and combat simulation. Both the eight-ring shortcut
// and the entire ground trail must support a perfect gold score at every rate.
for(const hz of [30,60,120])for(const ground of [8,19]){
 test('twelve complete stages with '+ground+' island rings at '+hz+' Hz',()=>{
  const earned=[],launches=[];
  const world=createWorld(name=>{
   if(name==='note')earned.push(world.state.tuned);
   if(name==='jetpack')launches.push(world.state.points)
  },{manualTuning:true});
  const s=world.state;
  for(const [i,spec] of stages.entries()){
   setLevel(i);
   world.reset(i);
   assert.deepEqual([s.stage,s.level,s.points,s.passed,s.tuned,s.tuning],[i,1,0,0,i,0]);
   assert.equal(world.lockTone(),false);
   for(let frame=0;frame<48*hz&&!s.done&&!s.tuning;frame++){
    const p=s.player;
    const goal=p.jetpack?flightTarget(s):s.points>=ground?s.jetpack:s.pickups.find(r=>!r.taken);
    const d=Math.max(.01,dist(p,goal));
    world.advance(1/hz,{x:(goal.x-p.x)/d,z:(goal.z-p.z)/d,fire:true})
   }
   assert.equal(launches[i],ground,spec.name);
   assert.equal(earned.length,i);
   assert.deepEqual([s.level,s.points,s.passed,s.tuned,s.tuning],[2,19,6,i,i+1],spec.name);
   assert.equal(s.pickups.at(-1).taken,false);
   assert.ok(s.kills>0&&s.player.armor===Math.min(5,s.kills));
   assert.equal(world.lockTone(),true);
   assert.equal(world.lockTone(),false);
   assert.equal(s.done,'won');
   assert.equal(s.points,20);
   assert.equal(earned[i],i+1)
  }
  assert.equal(earned.length,12);
  setLevel(0)
 })
}

test('an interrupted run selects its original map before restoring a nonzero stage',()=>{
 const storage={raw:null,getItem(){return this.raw},setItem(k,v){this.raw=v},removeItem(){this.raw=null}};
 const rescue=createRescue(()=>storage),world=createWorld();
 for(const i of stages.keys()){
  setLevel(i);
  world.reset(i);
  world.advance(1/60,{x:0,z:-1});
  assert.ok(rescue.save(world.state));
  const other=(i+1)%notes.length;
  setLevel(other);
  world.reset(other);
  assert.equal(rescue.stage(),i);
  assert.equal(rescue.restore(world.state),false);
  setLevel(rescue.stage());
  world.reset(i);
  assert.ok(rescue.restore(world.state));
  assert.deepEqual(world.state.pickups.map(r=>[r.x,r.z]),rings);
  assert.deepEqual(world.state.gates.map(g=>[g.x,g.y,g.z]),skyCourse);
  assert.equal(world.state.tuned,i)
 }
 setLevel(0)
});

test('backing up to the flight boundary preserves the save on every stage',()=>{
 const storage={raw:null,getItem(){return this.raw},setItem(k,v){this.raw=v},removeItem(){this.raw=null}};
 const rescue=createRescue(()=>storage),world=createWorld();
 for(const i of stages.keys()){
  setLevel(i);
  world.reset(i);
  const s=world.state,p=s.player;
  for(let frame=0;frame<1800&&!p.jetpack;frame++){
   const goal=s.jetpack.active?s.jetpack:s.pickups.find(r=>!r.taken);
   const d=Math.max(.01,dist(p,goal));
   world.advance(1/60,{x:(goal.x-p.x)/d,z:(goal.z-p.z)/d,fire:true})
  }
  for(let frame=0;frame<180;frame++)world.advance(1/60,{x:0,z:1});
  assert.equal(p.z,jetpad[1]+5);
  assert.ok(rescue.save(s),stages[i].name);
  setLevel(0);
  assert.equal(rescue.stage(),i)
 }
});
