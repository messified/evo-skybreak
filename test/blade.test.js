import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,dist,flightTarget} from '../src/world.js';

function demo(hz=60){
 const events=[];
 const world=createWorld((name,actor)=>events.push({name,actor,time:world.state.time}));
 const {state}=world,p=state.player;
 const step=(input={})=>world.advance(1/hz,{x:0,z:0,...input});
 const log=name=>events.filter(e=>e.name===name);
 return {state,p,step,log,reset:world.reset}
}

test('a lone swipe starts play, respects recovery and leaves steering and blasts usable',()=>{
 const {p,step,log,state,reset}=demo();
 step({slash:true,slashDir:-1});
 assert.equal(log('slash')[0].actor,p);
 assert.equal(p.slash,.42);
 assert.equal(p.slashAngle,Math.PI);
 assert.equal(p.slashTarget,null);
 assert.ok(state.time>0);
 step({slash:true,slashDir:1,x:1,fire:true});
 assert.equal(log('slash').length,1);
 assert.equal(p.slashDir,-1);
 assert.ok(p.vx>0);
 assert.equal(log('blast').length,1);
 for(let i=0;i<25;i++)step();
 assert.equal(p.slash,0);
 assert.equal(log('slice').length,0);
 step({slash:true,x:1});
 assert.equal(log('slash').length,2);
 assert.equal(p.slashDir,1);
 assert.equal(p.slashAngle,Math.PI/2);
 reset();
 assert.equal(state.player.slash,0);
});

for(const dir of [-1,1]){
 test('swipe '+dir+' cuts through a group in order without retargeting behind EVO',()=>{
  const {state,p,step,log}=demo();
  const offsets=[[0,-2],[-2.6,-2.6],[2.6,-2.6],[0,2.75],[0,-6.5]];
  for(const [i,[dx,dz]] of offsets.entries()){
   Object.assign(state.aliens[i],{x:p.x+dx,z:p.z+dz,y:p.y})
  }
  step({slash:true,slashDir:dir});
  assert.equal(p.slashAngle,Math.PI);
  assert.equal(p.slashTarget,state.aliens[0]);
  assert.equal(state.kills,0);
  for(let i=0;i<15;i++)step();
  assert.equal(p.slashTarget,state.aliens[0],'keep the same camera target through impact');
  for(let i=0;i<15;i++)step();
  assert.equal(p.slashTarget,null);
  const victims=dir===1?[1,0,2]:[2,0,1];
  assert.deepEqual(log('slice').map(e=>e.actor.id),victims);
  assert.deepEqual(log('destroy').map(e=>e.actor.id),victims);
  assert.equal(state.kills,3);
  assert.equal(p.armor,3);
  assert.ok(state.aliens.slice(3).every(e=>e.hp===2));
  for(const hit of log('slice')){
   const elapsed=hit.time-log('slash')[0].time;
   assert.ok(elapsed>=.08&&elapsed<=.28)
  }
 })
}

test('the blade clears incoming shots in its arc and leaves friendly shots alone',()=>{
 const {state,p,step}=demo();
 p.angle=Math.PI;
 const shot={x:p.x,y:p.y+1.1,z:p.z-3,vx:0,vy:0,vz:5,age:0,friend:false};
 const friendly={...shot,friend:true},behind={...shot,z:p.z+3,vz:-5};
 state.shots.push(shot,friendly,behind);
 step({slash:true});
 for(let i=0;i<16;i++)step();
 assert.deepEqual(state.shots,[friendly,behind]);
});

test('sword-only combat on island and in flight can charge a single Super Blast',()=>{
 const {state,p,step,log}=demo();
 for(let i=0;i<1800&&!state.done;i++){
  const target=p.jetpack?flightTarget(state):state.jetpack.active?state.jetpack:state.pickups.find(r=>!r.taken);
  const d=Math.max(.01,dist(p,target));
  const close=state.aliens.some(e=>e.hp>0&&dist(p,e)<=(p.jetpack?6:5));
  step({x:(target.x-p.x)/d,z:(target.z-p.z)/d,slash:!p.slash&&close,super:p.armor===5})
 }
 assert.equal(state.done,'won');
 assert.equal(log('blast').length,0);
 const launch=log('jetpack')[0].time;
 assert.ok(log('slice').some(e=>e.time<launch));
 assert.ok(log('slice').some(e=>e.time>launch));
 assert.equal(log('charged').length,1);
 assert.equal(log('super').length,1);
 assert.equal(p.armor,state.kills-5);
 assert.equal(state.kills,new Set(log('destroy').map(e=>e.actor.id)).size);
});
