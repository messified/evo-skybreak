import assert from 'node:assert/strict';
import test from 'node:test';
import {PerspectiveCamera} from 'three';
import {rushCamera} from '../src/speedway.js';
import {createWorld,dist} from '../src/world.js';
import {setLevel,spawn,obstacles} from '../src/layout.js';
import {ambush,boostPad,goldTotal,loopStart,loopEnd,roadFrame,roadPoint,ringDistances,rushSide,trackLength,trailLane} from '../src/rush.js';
import {createRescue} from '../src/rescue.js';

function step(world,x=0,z=0,extra={},hz=60){
 world.advance(1/hz,{x,z,...extra})
}
function start(world){
 const s=world.state,p=s.player,pad=boostPad(s.stage);
 for(let i=0;i<120&&!s.rush;i++){
  const d=Math.max(1,dist(pad,p));
  step(world,(pad.x-p.x)/d,(pad.z-p.z)/d)
 }
 assert.ok(s.rush,'drive onto boost pad on level '+(s.stage+1))
}
function lap(world,hz=60,guide=true){
 const s=world.state;
 let peak=0;
 for(let i=0;s.rush&&i<22*hz;i++){
  const r=s.rush;
  peak=Math.max(peak,r.speed);
  const lane=guide?trailLane(r.next,s.stage,s.laps):0;
  step(world,lane/2.42,0,{},hz);
  assert.ok(Number.isFinite(s.player.y));
  assert.ok(Math.abs(r.lane)<=2.43)
 }
 assert.equal(s.rush,null);
 assert.ok(peak>36);
 assert.ok(dist(s.player,{x:spawn[0],z:spawn[1]})<.01)
}

test('both handed tracks have continuous frames, inside banking and a full inversion',()=>{
 for(const side of [-1,1]){
  let prior=roadFrame(0,side);
  for(let d=.5;d<trackLength;d+=.5){
   const f=roadFrame(d,side);
   assert.ok(f.center.distanceTo(prior.center)<.65);
   assert.ok(f.up.dot(prior.up)>.98);
   assert.ok(Math.abs(f.forward.dot(f.up))<1e-8);
   assert.ok(Math.abs(f.right.length()-1)<1e-8);
   prior=f
  }
  const bend=roadFrame(64,side),before=roadFrame(60,side),after=roadFrame(68,side);
  assert.ok(bend.up.y<.93&&after.forward.sub(before.forward).dot(bend.up)>0);
  assert.ok(roadFrame((loopStart+loopEnd)/2,side).up.y<-.99);
  assert.ok(roadFrame(loopStart,side).center.distanceTo(roadFrame(loopEnd,side).center)>8)
 }
});

test('the chase and wide cameras keep both edge lanes in frame on phones and tablets',()=>{
 for(const aspect of [.46,1.33,2.2])for(const laps of [0,1]){
  const cam=new PerspectiveCamera(aspect<1?71:64,aspect,.15,380);
  for(const stage of [0,1])for(const lane of [-2.42,2.42]){
   for(let d=16;d<trackLength-20;d+=.75){
    const f=roadFrame(d,rushSide(stage));
    rushCamera(cam,{rush:{d,lane},stage,laps},false,false);
    cam.updateMatrixWorld();
    const point=roadPoint(f,lane,1.1).project(cam);
    assert.ok(Math.abs(point.x)<.89&&Math.abs(point.y)<.89&&point.z<1,
     JSON.stringify({point,d,aspect,lane,stage,laps}))
   }
  }
 }
});

test('every island has a reachable side route without blocking its main trail',()=>{
 try{
  for(let stage=0;stage<12;stage++){
   setLevel(stage);
   const world=createWorld();world.reset(stage);
   const s=world.state,pad=boostPad(stage);
   for(const o of obstacles)assert.ok(dist(pad,o)>o.r+1.5);
   assert.equal(Math.sign(pad.x),rushSide(stage));
   start(world);lap(world,60,false);
   assert.ok(s.bonus>50&&s.bonus<ringDistances.length);
   assert.equal(s.points,0);
   assert.equal(s.player.power,6);
   assert.equal(s.kills,s.player.armor);
   assert.ok(s.kills>0);
   assert.equal(s.laps,1);
   assert.equal(s.jetpack.active,false);
   assert.equal(s.player.jetpack,false)
  }
 }finally{setLevel(0)}
});

for(const hz of [30,60,120])test('steering earns extra rings and repeated laps keep score at '+hz+' Hz',()=>{
 let bonuses=0,boosts=0;
 const world=createWorld(kind=>{if(kind==='bonus')bonuses++;if(kind==='boost')boosts++});
 const s=world.state;
 for(let i=1;i<=2;i++){
  start(world);lap(world,hz);
  assert.equal(s.laps,i);
  assert.equal(s.kills,ambush.length*i);
  assert.equal(s.player.armor,Math.min(s.kills,5));
  assert.equal(s.bonus,bonuses);
  assert.equal(s.bonus,ringDistances.length*i);
  assert.ok(boosts>=4*i)
 }
 const total=goldTotal(s);
 for(let i=0;i<60&&!s.points;i++)step(world,0,-1);
 assert.equal(s.points,1);
 assert.ok(s.player.equipped);
 assert.equal(goldTotal(s),total+1);
 world.reset();assert.equal(goldTotal(s),0);assert.equal(s.laps,0)
});

test('an interruption halfway around the loop restores the lane, crossings and remaining targets',()=>{
 let data;
 const rescue=createRescue(()=>({getItem:()=>data,setItem:(_,value)=>data=value,removeItem:()=>{data=null}}));
 const world=createWorld();start(world);
 const s=world.state;
 for(let i=0;i<900&&s.rush.d<(loopStart+loopEnd)/2;i++)step(world);
 assert.ok(s.player.y>36);
 assert.ok(rescue.save(s));
 const copy=createWorld();assert.ok(rescue.restore(copy.state));
 assert.deepEqual(copy.state.rush,s.rush);
 lap(copy,60,false);lap(world,60,false);
 assert.equal(goldTotal(copy.state),goldTotal(s));
 assert.equal(copy.state.kills,s.kills);
 const bad=JSON.parse(data);bad.run.rush.next=0;data=JSON.stringify(bad);
 assert.equal(rescue.restore(copy.state),false)
});

test('manual boost and a deliberate pull back provide speed and an early exit',()=>{
 const world=createWorld();start(world);
 const s=world.state;
 step(world,0,0,{jump:true});assert.ok(s.player.boost>0);
 for(let i=0;i<60;i++)step(world);
 assert.ok(s.bonus>0);
 for(let i=0;i<16;i++)step(world,0,1);
 assert.ok(s.rush);step(world);
 assert.equal(s.rush.brake,0);
 for(let i=0;i<32;i++)step(world,0,1);
 assert.equal(s.rush,null);
 assert.equal(s.laps,0);
 assert.ok(s.bonus>0);
 assert.equal(s.player.boost,0);
 assert.equal(s.player.power,0)
});
