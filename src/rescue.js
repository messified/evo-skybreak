import {enemies, rings, skyCourse, launchCost} from './layout.js';
import {islandNotes,launchNote,challengeAt} from './tones.js';

const key='skybreak-rescue-v1';
const lifetime=30*60*1000;
const range=(n,a,b)=>Number.isFinite(n)&&n>=a&&n<=b;
const count=(n,max)=>Number.isInteger(n)&&range(n,0,max);
const position=o=>range(o.x,-32,32)&&range(o.y,-5,48)&&range(o.z,-120,32);
const flag=v=>typeof v==='boolean';

// Keep only durable game data. No input events, shots, target references,
// settings or page details belong to an interrupted run.
function snapshot(s){
 const p=s.player;
 if(s.done||!Number.isFinite(s.time)||s.time<=0||!count(s.passed,skyCourse.length)||
    !Array.isArray(s.pickups)||s.pickups.length!==rings.length||
    !Array.isArray(s.aliens)||s.aliens.length!==enemies.length||
    !position(p)||!count(p.hp,5)||!p.hp||!count(p.armor,5)||!range(p.power,0,6)||
    !range(p.flight,0,s.time)||!range(p.h,p.jetpack?-.5:0,48)||!Number.isFinite(p.angle)||
    !flag(p.jetpack)||!flag(p.air)||!flag(p.jetJump))return null;
 if(s.level!==(p.jetpack?2:1)||s.pickups.at(-1).taken||
    s.points!==s.pickups.filter(r=>r.taken).length||
    s.kills!==s.aliens.filter(e=>e.hp===0).length)return null;
 if(p.jetpack){
  if(!p.air||s.points<launchCost||Math.abs(p.x)>15||!range(p.z,rings.at(-1)[1],0))return null;
 }else if(s.passed!==0||Math.hypot(p.x,p.z)>26)return null;
 // Older saves predate the circle. Their gold and hoop counts determine
 // exactly which notes have been earned, without replaying pickup events.
 const tuned=p.jetpack?launchNote+s.passed:islandNotes(s.points);
 const tuning=s.tuning===undefined?0:s.tuning;
 if(s.tuned!==undefined&&s.tuned!==tuned)return null;
 if(tuning!==0&&(tuning!==tuned+1||tuning!==challengeAt(s)))return null;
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
  time:s.time,level:s.level,points:s.points,kills:s.kills,passed:s.passed,tuned,tuning,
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
 function save(state){
  try{
   const run=snapshot(state);
   if(!run)return false;
   getStorage().setItem(key,JSON.stringify({savedAt:Date.now(),run}));
   return true;
  }catch{return false}
 }
 function restore(state){
  let run;
  try{
   const raw=getStorage().getItem(key);
   if(!raw)return false;
   const {savedAt,run:data}=JSON.parse(raw);
   const age=Date.now()-savedAt;
   if(Number.isFinite(savedAt)&&age>=0&&age<lifetime)run=snapshot(data);
  }catch{}
  if(!run){forget();return false}
  // Preserve the object identities already held by the renderer.
  const {time,level,kills,points,passed,tuned,tuning,player,pickups,aliens}=run;
  Object.assign(state,{time,level,kills,points,passed,tuned,tuning,done:'',shock:null});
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
 return {save,restore,forget};
}
