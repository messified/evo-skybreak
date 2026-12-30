import test from 'node:test';
import assert from 'node:assert/strict';
import {createView} from '../src/view.js';
import {createWorld} from '../src/world.js';
import {createRescue} from '../src/rescue.js';

function memory(){
 const map=new Map();
 return ()=>({getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)})
}
function near(a,b){assert.ok(Math.abs(a-b)<1e-8,`${a} should be close to ${b}`)}

function firstPerson(){
 const view=createView();
 view.toggle();
 return view
}

test('each new game opens in third person while a chosen view survives a level change',()=>{
 const view=createView();
 assert.equal(view.first,false);
 view.toggle();view.reset();
 assert.equal(view.first,true);
 assert.equal(createView().first,false);
 view.toggle();assert.equal(view.first,false)
});

test('rightward drags rotate forward, strafing, attack bearings and directions together',()=>{
 const view=firstPerson();
 view.drag(200,0,400,800);
 const forward={x:0,z:-1},right={x:1,z:0};
 view.steer(forward,false);view.steer(right,false);
 near(forward.x,1);near(forward.z,0);near(forward.bearing,Math.PI/2);
 near(right.x,0);near(right.z,1);
 for(const yaw of [-2,-.4,2.5,5]){
  view.turn(yaw);
  const input={x:.24,z:-.71};
  view.steer(input,false);
  const [x,z]=view.relative(input.x,input.z);
  near(x,.24);near(z,-.71)
 }
 view.toggle();
 const chase={x:0,z:-1};
 view.steer(chase,false);
 assert.deepEqual(chase,{x:0,z:-1});
 view.reset();near(view.yaw,0)
});

test('pitch stays upright and flight restores course steering even after looking backwards',()=>{
 const view=firstPerson(),{state}=createWorld();
 view.turn(Math.PI,10);assert.ok(view.pitch<Math.PI/2);
 view.turn(0,-20);assert.ok(view.pitch> -Math.PI/2);
 const input={x:0,z:-1};
 view.steer(input,true);
 assert.deepEqual(input,{x:0,z:-1,bearing:Math.PI});
 view.flightPitch(state,1);
 near(view.yaw,0);assert.ok(Math.abs(view.pitch)<.5)
});

test('an interrupted run restores the direction of the camera independently of the hero',()=>{
 const rescue=createRescue(memory()),view=firstPerson(),world=createWorld();
 world.advance(.016,{x:1,z:0});
 view.turn(-1.08,.32);
 assert.equal(rescue.save(world.state,view),true);
 const restored=firstPerson();
 assert.equal(rescue.restore(createWorld().state,restored),true);
 near(restored.yaw,view.yaw);near(restored.pitch,view.pitch)
});

test('first-person sword and blast favor the guard in front, even while retreating',()=>{
 const {state,advance}=createWorld(),p=state.player;
 const [front,back]=state.aliens;
 for(const e of state.aliens)e.hp=0;
 Object.assign(front,{x:p.x+4,y:p.y,z:p.z,hp:2});
 Object.assign(back,{x:p.x-2,y:p.y,z:p.z,hp:2});
 advance(1/60,{x:-1,z:0,bearing:Math.PI/2,slash:true,fire:true});
 assert.equal(p.slashTarget,front);
 assert.equal(state.shots[0].target,front);
 near(p.slashAngle,Math.PI/2)
});

test('an untargeted shot can aim due south with bearing zero',()=>{
 const {state,advance}=createWorld();
 state.aliens.length=0;
 advance(1/60,{x:1,z:0,bearing:0,fire:true});
 near(state.shots[0].vx,0);
 assert.ok(state.shots[0].vz>0)
});

test('a held diagonal stays straight as the view turns to face it at different frame rates',()=>{
 const state=createWorld().state;
 for(const hz of [20,60,120])for(const a of [-1.3,-.785,-.29,.25,.785,1.3]){
  const view=firstPerson();
  view.turn(2.9);
  for(let i=0;i<hz;i++){
   const input={x:Math.sin(a),z:-Math.cos(a)};
   view.steer(input,false,state,1/hz);
   near(input.x,Math.sin(2.9+a));near(input.z,-Math.cos(2.9+a));
   near(input.bearing,Math.PI-view.yaw)
  }
  assert.ok(Math.cos(view.yaw-2.9-a)>.99999);
  view.steer({x:0,z:0},false,state,1/hz);
  const next={x:0,z:-1};
  view.steer(next,false,state,1/hz);
  near(next.x,Math.sin(view.yaw));near(next.z,-Math.cos(view.yaw))
 }
});

test('sideways fire keeps the same alien in the sights and does not bend the run',()=>{
 const view=firstPerson(),world=createWorld(),{state}=world,p=state.player;
 const [target,other]=state.aliens;
 state.aliens=[target,other];
 Object.assign(target,{x:0,z:p.z-10,y:p.y,ox:0,oz:p.z-10});
 Object.assign(other,{x:4,z:p.z-5,y:p.y,ox:4,oz:p.z-5});
 for(let i=0;i<28;i++){
  const input={x:1,z:0,fire:true};
  view.steer(input,false,state,1/60);
  assert.equal(input.target,target);
  near(input.x,1);near(input.z,0);
  world.advance(1/60,input);
  assert.ok(state.shots.filter(s=>s.friend).every(s=>s.target===target))
 }
 assert.ok(Math.abs(view.yaw-Math.atan2(target.x-p.x,p.z-target.z))<.06);
 target.hp=0;
 const next={x:1,z:0,fire:true};
 view.steer(next,false,state,1/60);
 assert.notEqual(next.target,target)
});

test('manual aim overrides automatic tracking and never spins toward an enemy behind',()=>{
 const view=firstPerson(),state=createWorld().state,p=state.player;
 state.aliens=[{x:p.x,y:p.y,z:p.z+5,hp:2}];
 view.steer({x:0,z:-1,fire:true},false,state,.05);
 near(view.yaw,0);
 view.drag(40,-12,400,800);
 const {yaw,pitch}=view;
 state.aliens[0].z=p.z-5;
 for(let i=0;i<60;i++){
  const input={x:1,z:-1,fire:true};
  view.steer(input,false,state,1/60,true);
  near(view.yaw,yaw);near(view.pitch,pitch);
  assert.equal(input.target,undefined)
 }
 view.toggle();
 const chase={x:1,z:-1,fire:true};
 view.steer(chase,false,state,.05);
 assert.deepEqual(chase,{x:1,z:-1,fire:true})
});

test('turns ease in, stay speed limited and stop on release across frame rates',()=>{
 const state=createWorld().state;
 for(const hz of [20,30,60,120]){
  const view=firstPerson(),dt=1/hz;
  for(let i=0;i<hz/2;i++){
   const before=view.yaw;
   view.steer({x:1,z:0},false,state,dt);
   const speed=(view.yaw-before)/dt;
   assert.ok(speed>=0&&speed<=2.45);
   if(!i)assert.ok(speed<1.1)
  }
  assert.ok(view.yaw>1.06&&view.yaw<1.12);
  const atRelease=view.yaw;
  for(let i=0;i<hz;i++)view.steer({x:0,z:0},false,state,dt);
  near(view.yaw,atRelease)
 }
});

test('reversing a sustained turn smoothly changes camera direction',()=>{
 const view=firstPerson(),state=createWorld().state;
 const step=x=>view.steer({x,z:0},false,state,1/60);
 for(let i=0;i<12;i++)step(1);
 const before=view.yaw;
 step(-1);
 assert.ok(view.yaw>before&&view.yaw-before<.04);
 for(let i=0;i<10;i++)step(-1);
 assert.ok(view.yaw<before)
});
