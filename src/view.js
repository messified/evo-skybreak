import {clamp,flightTarget,groundRange} from './world.js';

const {sin,cos,PI,atan2,min,max,hypot,exp}=Math;
const wrap=a=>atan2(sin(a),cos(a));
const eyeHeight=1.57,alienCenter=1.12;

// Yaw increases clockwise from north (-Z). Hero animations can face a
// target or turn toward the audience without ever steering the camera.
export function createView(){
 // First person is an explicit choice for this play session only.
 let first=false,yaw=0,pitch=-.095,yawSpeed=0;
 let focus=null,lock=null,manual=0,restPitch=pitch;
 function release(){
  focus=lock=null;manual=yawSpeed=0
 }
 function reset(){release();yaw=0;pitch=restPitch=-.095}
 function toggle(){release();first=!first}
 function turn(angle,tilt=0){
  yawSpeed=0;yaw=wrap(yaw+angle);
  pitch=restPitch=clamp(pitch+tilt,-.81,.63)
 }
 function look(angle,tilt=0){
  // Give the player time to finish a manual adjustment before tracking.
  turn(angle,tilt);
  manual=.45;focus=null
 }
 // Holding the stick keeps turning even when no pointer events arrive.
 // Ease in over the first few frames and stop on the release frame.
 function lookStick(stick,dt){
  if(!first||!stick)return;
  const {x,y}=stick;
  if(!x&&!y){stick.age=0;return}
  const t=stick.age??0;
  stick.age=t+dt;
  const ramp=.065;
  const elapsed=dt-ramp*exp(-t/ramp)*(1-exp(-dt/ramp));
  look(x*1.88*elapsed,-y*.98*elapsed)
 }
 function drag(dx,dy,width,height){
  const sensitivity=.8*PI/min(width*.8,height*1.24,840);
  look(dx*sensitivity,-dy*sensitivity*.55)
 }
 // Only an active target can drive the camera. Keep its turn rate bounded.
 function follow(goal,dt){
  const frequency=19,limit=2.9,range=2*limit/frequency;
  // Re-evaluate the moving limit at the same cadence on slower screens.
  const steps=max(1,Math.ceil(dt*120)),step=dt/steps,decay=exp(-frequency*step);
  for(let i=0;i<steps;i++){
   const error=clamp(wrap(goal-yaw),-range,range);
   const correction=frequency*error-yawSpeed;
   yaw=wrap(yaw+error-(error+correction*step)*decay);
   yawSpeed=(yawSpeed+frequency*correction*step)*decay
  }
 }
 function canAssist({player:p,rush,done}){
  return first&&!rush&&!done&&!p.jetpack&&!p.slash&&p.surge<.4
 }
 function track(state){
  // Start held-fire tracking on the same alien as the Look stick.
  const p=state.player,centered=inSights(state);
  // At arm's length the bolt can bend without spinning the camera.
  if(centered)return hypot(centered.x-p.x,centered.z-p.z)<1.25?null:centered;
  let best=null,score=Infinity;
  for(const e of state.aliens){
   if(!e.hp)continue;
   const dx=e.x-p.x,dz=e.z-p.z,d=hypot(dx,dz);
   if(d<1.25||d>=groundRange)continue;
   if(Math.abs(atan2(e.y+alienCenter-p.y-eyeHeight,d)-pitch)>.45)continue;
   const off=Math.abs(wrap(atan2(dx,-dz)-yaw));
   // Keep the current target through small side steps. Moving the stick
   // alone must never select a new target or turn us toward a flanker.
   if(e===focus&&off<1.08)return e;
   if(off>.84)continue;
   const cost=off+d*.026;
   if(cost<score){score=cost;best=e}
  }
  return best
 }
 // Score in the camera's sight plane so pitch, diagonals and strafing
 // get the same assistance. Give an existing lock a small release margin.
 function inSights(state){
  const p=state.player;
  if(!canAssist(state))return null;
  const c=cos(pitch),s=sin(pitch);
  let best=null,score=Infinity;
  for(const e of state.aliens){
   if(e.hp<=0)continue;
   const dx=e.x-p.x,dz=e.z-p.z;
   if(hypot(dx,dz)>=groundRange)continue;
   const [side,back]=relative(dx,dz),dy=e.y+alienCenter-p.y-eyeHeight;
   const ahead=dy*s-back*c;
   if(back>=0||ahead<=0)continue;
   const held=e===lock;
   const miss=hypot(side,dy*c+back*s);
   // Body radius plus about six degrees. Cap the angle at point-blank
   // range so passing an alien can't grab one beside the player.
   const radius=min(.6*ahead,.85+ahead*(held ? .14 : .10));
   if(miss>radius)continue;
   const cost=miss/radius+.014*ahead-(held ? .1 : 0);
   if(cost<score){best=e;score=cost}
  }
  return best
 }
 function aimShot(input,state,auto){
  if((!auto&&!input.fire)||!canAssist(state)){
   lock=null;return null
  }
  // Resolve after steering. Manual Look always owns the camera, even
  // while the shot tracks a moving target.
  lock=input.target??inSights(state);
  if(lock&&!input.fire)input.fire=input.auto=true;
  if(input.fire)input.target=lock;
  return lock
 }
 function steer(input,airborne,state,dt=0,looking=false){
  if(!first)return;
  if(airborne){release();input.bearing=PI;return}
  manual=max(0,manual-dt);
  focus=state&&input.fire&&!looking&&!manual&&canAssist(state)?track(state):null;
  let tilt=restPitch;
  if(focus){
   // Compensate for the distance we travel during the camera easing.
   const p=state.player,dx=focus.x-p.x,dz=focus.z-p.z,d=hypot(dx,dz);
   const lead=min(.11,d*.03);
   input.target=focus;
   follow(atan2(dx-p.vx*lead,p.vz*lead-dz),dt);
   tilt=clamp(atan2(focus.y+alienCenter-p.y-eyeHeight,d),-.48,.34)
  }else yawSpeed=0;
  pitch+=(tilt-pitch)*(1-exp(-dt*(focus?10:5)));

  // Project the stick onto the CURRENT camera axes after any aim adjustment.
  // Holding left stays screen-left, even while looking around or firing.
  const {x,z}=input,c=cos(yaw),s=sin(yaw);
  input.x=x*c-z*s;
  input.z=z*c+x*s;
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
  reset,release,toggle,turn,look,lookStick,drag,inSights,aimShot,steer,relative,flightPitch}
}
