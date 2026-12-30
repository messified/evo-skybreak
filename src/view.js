import {clamp,flightTarget} from './world.js';

const {sin,cos,PI,atan2,min,max,hypot,exp}=Math;
const wrap=a=>atan2(sin(a),cos(a));
const eyeHeight=1.57,alienCenter=1.12;

// Yaw increases clockwise from north (-Z). Hero animations can face a
// target or turn toward the audience without ever steering the camera.
export function createView(){
 // First person is an explicit choice for this play session only.
 let first=false,yaw=0,pitch=-.095,yawSpeed=0;
 let basis=null,focus=null,manual=0,linger=0,freeLook=false,restPitch=pitch;
 function release(){
  basis=focus=null;manual=linger=yawSpeed=0;freeLook=false
 }
 function reset(){release();yaw=0;pitch=restPitch=-.095}
 function toggle(){release();first=!first}
 function turn(angle,tilt=0){
  if(basis!==null)basis=wrap(basis+angle);
  yawSpeed=0;yaw=wrap(yaw+angle);
  pitch=restPitch=clamp(pitch+tilt,-.81,.63)
 }
 function look(angle,tilt=0){
  // Manual aim takes over for this throw. No spring back on release.
  turn(angle,tilt);
  manual=.45;freeLook=true;focus=null
 }
 function drag(dx,dy,width,height){
  const sensitivity=.8*PI/min(width*.8,height*1.24,840);
  look(dx*sensitivity,-dy*sensitivity*.55)
 }
 // Critically damped turns with a bounded angular speed. Carry velocity
 // through changes in direction, but stop immediately on stick release.
 function follow(goal,strength,dt){
  if(!strength&&!focus){yawSpeed=0;return}
  const frequency=focus?19:12;
  const limit=focus?2.9:2.45*clamp(strength*1.45);
  const range=2*limit/frequency;
  // Re-evaluate the moving limit at the same cadence on slower screens.
  const steps=max(1,Math.ceil(dt*120)),step=dt/steps,decay=exp(-frequency*step);
  for(let i=0;i<steps;i++){
   const error=clamp(wrap(goal-yaw),-range,range);
   const correction=frequency*error-yawSpeed;
   yaw=wrap(yaw+error-(error+correction*step)*decay);
   yawSpeed=(yawSpeed+frequency*correction*step)*decay
  }
 }
 function track(state,heading){
  const p=state.player;
  let best=null,score=Infinity;
  for(const e of state.aliens){
   if(!e.hp)continue;
   const dx=e.x-p.x,dz=e.z-p.z,d=hypot(dx,dz);
   if(d<1.25||d>=14)continue;
   const a=atan2(dx,-dz),off=Math.abs(wrap(a-yaw)),along=Math.abs(wrap(a-heading));
   // A wider release cone keeps side steps from alternating targets.
   // Never turn the camera around to chase an alien we've passed.
   if(e===focus&&off<1.08&&along<1.95)return e;
   if((off>.84&&along>.52)||off>1.35||along>1.95)continue;
   const cost=off*.65+along*.35+d*.026;
   if(cost<score){score=cost;best=e}
  }
  return best
 }
 function steer(input,airborne,state,dt=0,looking=false){
  if(!first)return;
  if(airborne){release();input.bearing=PI;return}
  const {x,z}=input;
  const strength=hypot(x,z);
  if(!strength){basis=null;freeLook=false}
  // A held diagonal is a single direction in the world. Feeding camera
  // follow back into this transform would turn a straight run into a spiral.
  if(strength&&basis===null)basis=yaw;
  const axis=basis??yaw;
  input.x=x*cos(axis)-z*sin(axis);
  input.z=z*cos(axis)+x*sin(axis);
  if(state){
   manual=max(0,manual-dt);
   linger=input.fire ? .24 : max(0,linger-dt);
   const following=strength>.08&&!freeLook;
   // Ease out of turn assist while backing up, with no left/right
   // discontinuity when the stick passes through straight back.
   const heading=following?axis+atan2(x,max(0,-z))*clamp(1-z/strength):yaw;
   const aiming=linger>0&&!looking&&!manual;
   focus=aiming?track(state,heading):null;
   if(!looking&&!manual){
    let goal=heading,tilt=restPitch;
    if(focus){
     // Compensate for the distance we travel during the camera easing.
     // Cap the lead at close range so a passing enemy can't whip the view.
     const p=state.player,dx=focus.x-p.x,dz=focus.z-p.z,d=hypot(dx,dz);
     const lead=min(.11,d*.03);
     input.target=focus;
     goal=atan2(dx-p.vx*lead,p.vz*lead-dz);
     tilt=clamp(atan2(focus.y+alienCenter-p.y-eyeHeight,d),-.48,.34)
    }
    follow(goal,following?strength:0,dt);
    pitch+=(tilt-pitch)*(1-exp(-dt*(focus?10:5)))
   }
  }
  input.bearing=PI-yaw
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
  reset,release,toggle,turn,look,drag,steer,relative,flightPitch}
}
