import {enemies, rings, skyCourse, launchCost} from './layout.js';
import {trackLength,ringDistances,ambush} from './rush.js';
import {stages} from './stages.js';
import {notes} from './tones.js';
import {atFinal} from './world.js';

const key='skybreak-rescue-v1';
const lifetime=30*60*1000;
const range=(n,a,b)=>Number.isFinite(n)&&n>=a&&n<=b;
const count=(n,max)=>Number.isInteger(n)&&range(n,0,max);
const position=o=>range(o.x,-32,32)&&range(o.y,-5,48)&&range(o.z,-120,32);
const flag=v=>typeof v==='boolean';

// Save distance and lane instead of serializing the road or its meshes.
// Discard held brake input so a resume cannot eject the player.
function savedLap(r,bonus){
 const {d,lane,speed,chain,peak,collected,next,burst,targets}=r;
 if(!range(d,0,trackLength)||!range(lane,-2.43,2.43)||!range(speed,0,43)||
    !range(burst,0,1)||!count(next,ringDistances.length)||!count(collected,Math.min(next,bonus))||
    !count(chain,peak)||!count(peak,collected)||!Array.isArray(targets)||targets.length>ambush.length||
    targets.some(i=>!count(i,enemies.length-1))||new Set(targets).size!==targets.length)return null;
 // Older pad-based rides always returned to the spawn point.
 const {x,z,angle}=r.returnTo??{x:0,z:21,angle:Math.PI};
 if(!Number.isFinite(x)||!Number.isFinite(z)||Math.hypot(x,z)>26||!Number.isFinite(angle))return null;
 if(next!==ringDistances.filter(at=>at<=d+.55).length)return null;
 const lean=r.lean??0;
 if(!range(lean,-.5,.5))return null;
 return {d,lane,lean,speed,chain,peak,collected,next,burst,targets:[...targets],returnTo:{x,z,angle},brake:0}
}

// Keep only durable game data. No input events, shots, target references,
// settings or page details belong to an interrupted run.
function snapshot(s){
 const p=s.player,{stage,tuned,tuning,bonus=0,laps=0}=s;
 if(!count(stage,notes.length-1)||tuned!==stage||!count(bonus,Number.MAX_SAFE_INTEGER)||!count(laps,Number.MAX_SAFE_INTEGER))return null;
 const rush=s.rush?savedLap(s.rush,bonus):null;
 if(s.rush&&(!rush||p.jetpack||p.air||s.passed||tuning))return null;
 const inBounds=rush?range(p.x,-74,74)&&range(p.y,-5,48)&&range(p.z,10,140):position(p);
 if(s.done||!Number.isFinite(s.time)||s.time<=0||!count(s.passed,skyCourse.length)||
    !Array.isArray(s.pickups)||s.pickups.length!==rings.length||
    !Array.isArray(s.aliens)||s.aliens.length!==enemies.length||
    !inBounds||!count(p.hp,5)||!p.hp||!count(p.armor,5)||!range(p.power,0,6)||
    !range(p.flight,0,s.time)||!range(p.h,p.jetpack?-.5:0,48)||!Number.isFinite(p.angle)||
    !flag(p.jetpack)||!flag(p.air)||!flag(p.jetJump))return null;
 if(s.level!==(p.jetpack?2:1)||s.pickups.at(-1).taken||
    s.points!==s.pickups.filter(r=>r.taken).length||
    s.kills!==s.aliens.filter(e=>e.hp===0).length)return null;
 if(p.jetpack){
  // The flight controller allows five units of travel behind this pad.
  // Read the saved stage, since the menu may be showing another island.
  const back=(stages[stage].pad?.[1]??-5)+5;
  if(!p.air||s.points<launchCost||Math.abs(p.x)>15||!range(p.z,s.pickups.at(-1).z,back))return null;
 }else if(s.passed!==0||(!rush&&Math.hypot(p.x,p.z)>26))return null;
 if(tuning!==0&&(tuning!==stage+1||!atFinal(s)))return null;
 for(const r of s.pickups){
  if(!position(r)||!flag(r.taken)||!flag(r.inSky??false))return null;
 }
 for(const e of s.aliens){
  if(!position(e)||!count(e.hp,2)||!range(e.delay,0,5)||!Number.isFinite(e.angle)||
     !range(e.ox,-32,32)||!range(e.oz,-120,32)||!flag(e.flying??false)||
     (e.flying&&!range(e.oy,-5,48)))return null;
 }
 const {x,y,z,h,air,angle,hp,armor,power,flight,jetpack,jetJump}=p;
 return {
  time:s.time,level:s.level,points:s.points,kills:s.kills,passed:s.passed,stage,tuned,tuning,bonus,laps,rush,
  player:{x,y,z,h,air,angle,hp,armor,power,flight,jetpack,jetJump},
  pickups:s.pickups.map(r=>({x:r.x,y:r.y,z:r.z,taken:r.taken,inSky:!!r.inSky})),
  aliens:s.aliens.map(e=>({x:e.x,y:e.y,z:e.z,ox:e.ox,oz:e.oz,oy:e.flying?e.oy:0,
   angle:e.angle,hp:e.hp,delay:e.delay,flying:!!e.flying}))
 };
}

export function createRescue(getStorage=()=>window.localStorage){
 function forget(){
  try{getStorage().removeItem(key)}catch{}
 }
 function save(state,view){
  try{
   const run=snapshot(state);
   if(!run)return false;
   getStorage().setItem(key,JSON.stringify({savedAt:Date.now(),run,yaw:view?.yaw,pitch:view?.pitch}));
   return true;
  }catch{return false}
 }
 function read(){
  try{
   const raw=getStorage().getItem(key);
   if(!raw)return null;
   const {savedAt,run:data,yaw,pitch}=JSON.parse(raw);
   const age=Date.now()-savedAt;
   if(Number.isFinite(savedAt)&&age>=0&&age<lifetime){
    // The original island and flight now form stage zero. Its old pad
    // challenge disappears, and its final challenge now earns F♯.
    if(data.stage===undefined){
     data.stage=data.tuned=0;
     data.tuning=data.tuning===12?1:0
    }
    const run=snapshot(data);
    if(run){
     if(range(yaw,-Math.PI,Math.PI)&&range(pitch,-1,1))run.camera={yaw,pitch};
     return run
    }
   }
  }catch{}
  forget();return null
 }
 function stage(){
  return read()?.stage??null
 }
 function restore(state,view){
  const run=read();
  if(!run||run.stage!==state.stage)return false;
  if(view&&run.camera){
   view.reset();
   view.turn(run.camera.yaw,run.camera.pitch-view.pitch)
  }
  // Preserve the object identities already held by the renderer.
  const {time,level,kills,points,passed,tuned,tuning,bonus,laps,rush,player,pickups,aliens}=run;
  Object.assign(state,{time,level,kills,points,passed,tuned,tuning,bonus,laps,rush,done:'',shock:null});
  state.shots.length=0;
  Object.assign(state.player,player,{equipped:points>0,immune:1.5,vx:0,vy:0,vz:0,
   jumpBuffer:0,slash:0,slashTarget:null,boost:0,surge:0,hurt:0,cool:0,move:0,turn:0,start:0,aim:0,
   bank:0,pitch:0,land:0,thrust:player.jetpack ? .4 : 0});
  state.jetpack.active=level===1&&points>=launchCost;
  state.gates.forEach((g,i)=>{g.taken=i<passed;g.stamp=0});
  state.pickups.forEach((r,i)=>Object.assign(r,pickups[i]));
  state.aliens.forEach((e,i)=>Object.assign(e,aliens[i],{dead:aliens[i].hp?0:1,hit:0,move:0,wind:0}));
  return true;
 }
 return {save,stage,restore,forget};
}
