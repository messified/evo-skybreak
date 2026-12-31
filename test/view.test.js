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

test('holding Look turns the running direction smoothly and releasing it keeps the heading',()=>{
 for(const hz of [20,30,60,120]){
  const view=firstPerson(),stick={x:1,y:0};
  for(let i=0;i<hz;i++){
   view.lookStick(stick,1/hz);
   const forward={x:0,z:-1};
   view.steer(forward,false,null,1/hz,true);
   near(forward.x,Math.sin(view.yaw));near(forward.z,-Math.cos(view.yaw))
  }
  const heading=view.yaw;
  near(heading,1.88*(1-.065*(1-Math.exp(-1/.065))));
  stick.x=0;view.lookStick(stick,.1);
  assert.equal(stick.age,0);
  view.steer({x:-1,z:0},false,null,.5);
  near(view.yaw,heading);
  view.lookStick({x:0,y:-1},2);near(view.pitch,.63);
  view.lookStick({x:0,y:1},2);near(view.pitch,-.81);
  view.toggle();view.lookStick({x:-1,y:-1},.5);
  near(view.yaw,heading);near(view.pitch,-.81)
 }
});

test('auto-fire checks horizontal and vertical aim, range and combat state',()=>{
 const view=firstPerson(),{state}=createWorld(),p=state.player;
 const alien=(x,y,z)=>({x:p.x+x,y:p.y+y,z:p.z+z,hp:2});
 const close=alien(0,0,-5),far=alien(0,0,-11);
 state.aliens=[alien(0,0,1),alien(3,0,-5),alien(0,3,-5),alien(0,-1,-15),far,close];
 assert.equal(view.inSights(state),close);
 close.hp=0;assert.equal(view.inSights(state),far);
 view.look(0,.55);assert.equal(view.inSights(state),state.aliens[2]);
 view.reset();view.turn(-.5);assert.equal(view.inSights(state),null);
 view.reset();
 for(const key of ['jetpack','slash','surge']){
  p[key]=1;assert.equal(view.inSights(state),null);p[key]=0
 }
 view.toggle();assert.equal(view.inSights(state),null)
});

test('a two-thumb shot hits the sighted alien and never redirects to a flanker',()=>{
 for(const lost of [false,true]){
  const view=firstPerson(),{state,advance}=createWorld(),p=state.player;
  const [front,side]=state.aliens;
  Object.assign(front,{x:p.x,y:p.y,z:p.z-6});
  Object.assign(side,{x:p.x+3,y:p.y,z:p.z});
  const input={x:1,z:0};
  view.steer(input,false,state,1/60,true);
  input.target=view.inSights(state);
  assert.equal(input.target,front);
  input.auto=input.fire=true;
  if(lost)front.hp=0;
  advance(1/60,input);
  near(view.yaw,0);
  if(lost)assert.equal(state.shots.length,0);
  else assert.equal(state.shots[0].target,front)
 }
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

test('holding either side or a diagonal preserves the screen direction at every heading',()=>{
 const state=createWorld().state;
 for(const hz of [20,30,60,120])for(const yaw of [0,1.1,-2.9,Math.PI]){
  const view=firstPerson();
  view.turn(yaw);
  for(const [x,z] of [[-1,0],[1,0],[-.6,-.8],[.8,-.6],[.7,.3],[-.18,.005],[0,-1],[0,0]]){
   for(let i=0;i<hz*3;i++){
    const input={x,z};
    view.steer(input,false,state,1/hz);
    near(view.yaw,yaw);near(input.bearing,Math.PI-yaw);
    const [side,forward]=view.relative(input.x,input.z);
    near(side,x);near(forward,z)
   }
  }
 }
});

test('a long sidestep stays lateral in the simulation, even after a reversal',()=>{
 for(const sign of [-1,1]){
  const view=firstPerson(),world=createWorld(),p=world.state.player;
  const start=p.z;
  for(const side of [sign,-sign]){
   const x0=p.x;
   for(let i=0;i<180;i++){
    const input={x:side*.16,z:0};
    view.steer(input,false,world.state,1/60);
    world.advance(1/60,input);
    near(p.z,start);near(view.yaw,0)
   }
   assert.ok((p.x-x0)*side>3)
  }
 }
});

test('tracking a live alien keeps a held strafe sideways relative to the sights',()=>{
 const view=firstPerson(),world=createWorld(),{state}=world,p=state.player;
 const [target,other]=state.aliens;
 state.aliens=[target,other];
 Object.assign(target,{x:0,z:p.z-10,y:p.y,ox:0,oz:p.z-10});
 Object.assign(other,{x:4,z:p.z-5,y:p.y,ox:4,oz:p.z-5});
 for(let i=0;i<28;i++){
  const input={x:1,z:0,fire:true};
  view.steer(input,false,state,1/60);
  assert.equal(input.target,target);
  const [side,forward]=view.relative(input.x,input.z);
  near(side,1);near(forward,0);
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

test('losing a target or releasing fire freezes the heading without a delayed turn',()=>{
 for(const lost of ['release','defeated','out of range']){
  const {state}=createWorld(),view=firstPerson(),p=state.player;
  const enemy={x:p.x+4,y:p.y,z:p.z-6,hp:2};
  state.aliens=[enemy];
  for(let i=0;i<6;i++){
   const before=view.yaw;
   view.steer({x:-1,z:0,fire:true},false,state,1/60);
   assert.ok(view.yaw>before&&view.yaw-before<=2.9/60)
  }
  const heading=view.yaw;
  if(lost==='defeated')enemy.hp=0;
  if(lost==='out of range')enemy.z-=30;
  for(let i=0;i<150;i++){
   const input={x:-1,z:0,fire:lost!=='release'};
   view.steer(input,false,state,1/60);
   near(view.yaw,heading);
   const [side,forward]=view.relative(input.x,input.z);
   near(side,-1);near(forward,0)
  }
 }
});

test('manual turns during a sidestep take effect immediately and never spring back',()=>{
 const view=firstPerson(),{state}=createWorld();
 for(let i=0;i<240;i++){
  if(i===30)view.drag(200,0,400,800);
  if(i===80)view.look(-Math.PI);
  const input={x:1,z:0};
  view.steer(input,false,state,1/60);
  near(view.yaw,i<30?0:i<80?Math.PI/2:-Math.PI/2);
  const [side,forward]=view.relative(input.x,input.z);
  near(side,1);near(forward,0)
 }
});

test('near misses on the approaching island alien assist both fire modes without steering Look',()=>{
 for(const hz of [30,60,120])for(const auto of [false,true]){
  const view=firstPerson(),world=createWorld(),{state}=world;
  view.look(-.33);
  const {yaw,pitch}=view;
  for(let i=0;i<hz*2&&!state.kills;i++){
   const input={x:0,z:0,fire:!auto};
   view.steer(input,false,state,1/hz,true);
   const target=view.aimShot(input,state,auto);
   if(i===0){
    assert.equal(target,state.aliens[0]);
    assert.equal(input.target,target);
    assert.equal(input.fire,true)
   }
   world.advance(1/hz,input);
   near(view.yaw,yaw);near(view.pitch,pitch)
  }
  assert.equal(state.kills,1);
  assert.equal(view.aimShot({},state,true),null)
 }
});

test('aim favors the centered alien, tolerates small slips and releases on a deliberate turn',()=>{
 const view=firstPerson(),{state}=createWorld(),p=state.player;
 const front={x:p.x,y:p.y,z:p.z-9,hp:2},side={x:p.x+1.1,y:p.y,z:p.z-4,hp:2};
 state.aliens=[side,front];
 assert.equal(view.aimShot({},state,true),front);
 const input={x:1,z:0,fire:true};
 view.steer(input,false,state,1/60);
 assert.equal(view.aimShot(input,state,false),front);
 state.aliens=[front];
 front.x=p.x+1.93;
 assert.equal(view.aimShot({},state,true),front);
 assert.equal(firstPerson().inSights(state),null);
 view.look(-.38);
 const miss={};
 assert.equal(view.aimShot(miss,state,true),null);
 assert.ok(!miss.fire);
 view.look(.38);
 assert.equal(view.aimShot({},state,true),null)
});

test('manual shots cannot snap to a rear attacker or a stale target between physics ticks',()=>{
 for(const stale of [false,true]){
  const view=firstPerson(),{state,advance}=createWorld(),p=state.player;
  const [back,front]=state.aliens;
  state.aliens=[back,front];
  Object.assign(back,{x:p.x,y:p.y,z:p.z+3});
  Object.assign(front,{x:p.x,y:p.y,z:p.z-6,hp:stale?1:0});
  const input={x:0,z:0,fire:true};
  view.steer(input,false,state,1/60,true);
  assert.equal(view.aimShot(input,state,false),stale?front:null);
  front.hp=0;
  advance(1/60,input);
  assert.equal(state.shots[0].target,null);
  assert.ok(state.shots[0].vz<0)
 }
});

test('assist respects trigger release, close passes, flight, Ring Rush and camera switches',()=>{
 const view=firstPerson(),{state}=createWorld(),p=state.player;
 const e={x:p.x,y:p.y,z:p.z-5,hp:2};
 state.aliens=[e];
 assert.equal(view.aimShot({},state,true),e);
 assert.equal(view.aimShot({},state,false),null);
 e.x=p.x+1.47;
 assert.equal(view.aimShot({},state,true),null);
 Object.assign(e,{x:p.x+.86,z:p.z-.18});
 assert.equal(view.aimShot({},state,true),null);
 Object.assign(e,{x:p.x,z:p.z-5});
 for(const key of ['jetpack','slash','surge']){
  p[key]=1;
  const input={fire:true};
  assert.equal(view.aimShot(input,state,true),null);
  assert.deepEqual(input,{fire:true});p[key]=0
 }
 state.rush={};
 assert.equal(view.aimShot({},state,true),null);
 state.rush=null;view.toggle();
 const third={fire:true};
 assert.equal(view.aimShot(third,state,false),null);
 assert.deepEqual(third,{fire:true})
});
