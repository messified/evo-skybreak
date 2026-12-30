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

test('new players start in first person and a view choice survives reloads and restarts',()=>{
 const storage=memory(),view=createView(storage);
 assert.equal(view.first,true);
 view.toggle();view.reset();
 assert.equal(view.first,false);
 assert.equal(createView(storage).first,false);
 view.toggle();
 assert.equal(createView(storage).first,true);
 const privateView=createView(()=>{throw Error('blocked')});
 assert.equal(privateView.first,true);
 privateView.toggle();
 assert.equal(privateView.first,false)
});

test('rightward drags rotate forward, strafing, attack bearings and directions together',()=>{
 const view=createView(memory());
 view.drag(160,0,400,800);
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
 const view=createView(memory()),{state}=createWorld();
 view.turn(Math.PI,10);assert.ok(view.pitch<Math.PI/2);
 view.turn(0,-20);assert.ok(view.pitch> -Math.PI/2);
 const input={x:0,z:-1};
 view.steer(input,true);
 assert.deepEqual(input,{x:0,z:-1,bearing:Math.PI});
 view.flightPitch(state,1);
 near(view.yaw,0);assert.ok(Math.abs(view.pitch)<.5)
});

test('an interrupted run restores the direction of the camera independently of the hero',()=>{
 const rescue=createRescue(memory()),view=createView(memory()),world=createWorld();
 world.advance(.016,{x:1,z:0});
 view.turn(-1.08,.32);
 assert.equal(rescue.save(world.state,view),true);
 const restored=createView(memory());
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
