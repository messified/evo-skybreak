import {clamp,flightTarget} from './world.js';

const {sin,cos,PI,atan2,min,max}=Math;
const setting='skybreak-camera-v1';

// Yaw increases clockwise from north (-Z). Hero animations can face a
// target or turn toward the audience without ever steering the camera.
export function createView(storage=()=>window.localStorage){
 let first=true,yaw=0,pitch=-.095;
 try{first=storage().getItem(setting)!=='third'}catch{}
 function reset(){yaw=0;pitch=-.095}
 function toggle(){
  first=!first;
  try{storage().setItem(setting,first?'first':'third')}catch{}
 }
 function turn(angle,tilt=0){
  yaw=atan2(sin(yaw+angle),cos(yaw+angle));
  pitch=clamp(pitch+tilt,-.81,.63)
 }
 function drag(dx,dy,width,height){
  const sensitivity=PI/min(width*.8,height*1.24,840);
  turn(dx*sensitivity,-dy*sensitivity*.55)
 }
 function steer(input,airborne){
  if(!first)return;
  input.bearing=PI-(airborne?0:yaw);
  if(airborne)return;
  const {x,z}=input;
  input.x=x*cos(yaw)-z*sin(yaw);
  input.z=z*cos(yaw)+x*sin(yaw)
 }
 function relative(x,z){
  return [x*cos(yaw)+z*sin(yaw),z*cos(yaw)-x*sin(yaw)]
 }
 // Air controls stay parallel to the course. Anticipate climbs without
 // pitching down through a hoop as it passes under the pilot's eyes.
 function flightPitch(state,dt){
  const p=state.player,g=flightTarget(state);
  const target=clamp(atan2(g.y-p.y-1.46,max(5,p.z-g.z)),-.42,.48);
  pitch+=(target-pitch)*(1-Math.exp(-dt*6));
  yaw=0
 }
 return {get first(){return first},get yaw(){return yaw},get pitch(){return pitch},
  reset,toggle,turn,drag,steer,relative,flightPitch}
}
