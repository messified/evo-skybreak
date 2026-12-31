import {rings,enemies,obstacles,spawn,height,jetpad,flightHeight,skyCourse,launchCost,jumpCost} from './layout.js';
import {bikeUnlocked,enterRush,runRush} from './rush.js';
import {notes} from './tones.js';
const {hypot,min,max,sin,cos,atan2}=Math;
export const clamp=(x,a=0,b=1)=>max(a,min(x,b));
export const groundRange=14;
export const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const easeDir=(a,b,k)=>a+atan2(sin(b-a),cos(b-a))*k;
export function constrain(body,r){
 for (const o of obstacles){
  const d=dist(o,body);
  if(d<r+o.r){
   const a=atan2(body.x-o.x,body.z-o.z);
   body.x=o.x+sin(a)*(o.r+r);body.z=o.z+cos(a)*(o.r+r);
  }
 }
 const k=min(1,(26-r)/hypot(body.x,body.z));
 body.x*=k;body.z*=k;
}
const smooth=u=>u*u*(3-2*u);
export const flightTarget=state=>state.gates[state.passed]??state.pickups.at(-1);
// Use the ring in the run, even if the active layout has not yet been
// selected while checking an interrupted flight.
export function atFinal({player:p,passed,pickups}){
 const end=pickups.at(-1);
 return p.jetpack&&passed===skyCourse.length&&!end.taken&&
  Math.abs(p.y+1.19-end.y)<=1.3&&dist(p,end)<=2.1
}

// The missing gold traces a path between hoops. No duplicates are created,
// so either the early launch or the island detour can yield a perfect run.
function launch(state,p,emit){
 const pad=state.jetpack;
 pad.active=false;state.level=2;
 p.jetpack=p.air=true;p.jetJump=false;p.launchY=p.y;p.vx*=.21;p.vz*=.21;
 p.jumpBuffer=p.start=p.turn=p.aim=p.land=0;
 p.vy=p.power=p.cool=p.hurt=0;p.thrust=.28;
 state.shots.length=0;
 const route=[...state.gates,state.pickups.at(-1)];
 const survivors=state.aliens.filter(a=>a.hp>0);
 for(const [i,e] of survivors.entries()){
  const g=route[Math.floor((i+.5)*route.length/survivors.length)];
  e.x=e.ox=g.x+(i%2?4:-4);e.z=e.oz=g.z-2.5;
  e.y=e.oy=g.y-1.2;e.flying=true;e.delay=1.45;e.hit=e.wind=0;
 }
 const remaining=state.pickups.filter(r=>!r.taken&&!r.aerial);
 for(const [i,r] of remaining.entries()){
  const pos=(i+.5)*state.gates.length/remaining.length;
  const k=Math.floor(pos),u=clamp(pos-k,.22,.78),a=route[k],b=route[k+1];
  r.inSky=true;r.x=a.x+(b.x-a.x)*u;r.z=a.z+(b.z-a.z)*u;r.y=a.y+(b.y-a.y)*smooth(u)
 }
 p.angle=atan2(route[0].x-p.x,route[0].z-p.z);
 emit('jetpack',p);
}

// A thrust limit and drag give the pack time to spool up and coast.
// A damped lift controller keeps the pilot in the flight lane without
// requiring a second joystick for altitude.
function fly(state,p,dt,input){
 p.flight+=dt;
 const next=flightTarget(state),prev=state.gates[state.passed-1];
 const stick=hypot(input.x,input.z),throttle=clamp(stick);
 const boost=p.boost>0;
 const drive=(boost?16:p.hurt?6:9.8)*smooth(clamp((p.flight-.18)/.83))/max(1,stick);
 const dxv=input.x*drive-p.vx,dzv=input.z*drive-p.vz;
 const turning=p.vx*input.x+p.vz*input.z<0;
 const drag=stick<.08?3.6:turning?8.8:6.8;
 const accel=min(1-Math.exp(-drag*dt),dt*(boost?56:37)/max(.01,hypot(dxv,dzv)));
 const ax=dxv*accel/dt;
 p.vx+=dxv*accel;p.vz+=dzv*accel;
 p.x+=p.vx*dt;
 if(Math.abs(next.x-p.x)>=2.65)p.vz=max(p.vz,-max(0,p.z-next.z-3.2)*4.8);
 p.z+=p.vz*dt;
 const gap=p.z-next.z,dx=next.x-p.x;
 const aligned=Math.abs(dx)<2.65;
 const back=prev?prev.z+2:jetpad[1]+5;
 if(Math.abs(p.x)>15){p.x=clamp(p.x,-15,15);p.vx=0}
 // Slow before a missed hoop and leave room to line up again.
 p.z=clamp(p.z,next.z,back);
 if(p.z===back&&p.vz>0)p.vz=0;
 if(p.z===next.z&&p.vz<0)p.vz=0;
 // A short pull toward the center helps a thumbstick or diagonal keys
 // finish the crossing cleanly, even at full boost.
 if(aligned&&gap<4.4){
  const assist=smooth(clamp(1-gap/4.4));
  p.x+=dx*(1-Math.exp(-dt*assist*26));
  p.vx*=Math.exp(-dt*assist*14);
 }
 const ahead=p.z+p.vz*.235;
 const lane=prev?prev.y+(next.y-prev.y)*smooth(clamp((prev.z-ahead)/(prev.z-next.z))):next.y;
 const desired=lane-1.19+.11*sin(p.flight*3.25)+.19*(boost?1:0);
 const gravity=24;
 const output=p.flight<.12 ? gravity : clamp(gravity+32*(desired-p.y)-8.7*p.vy,0,68);
 p.vy+=dt*(output-gravity);
 p.y+=p.vy*dt;p.h=p.y-height(p.x,p.z);
 const bank=clamp(p.vx*.031+ax*.006,-.55,.55);
 const pitch=clamp(.08-p.vz*.021-p.vy*.034,-.24,.52);
 const spring=1-Math.exp(-dt*7);
 p.bank+=(bank-p.bank)*spring;p.pitch+=(pitch-p.pitch)*spring;
 const burn=clamp(output/62+.2*throttle+(boost?.36:0),.16,1);
 p.thrust+=(burn-p.thrust)*(1-Math.exp(-dt*13));
}
export function createWorld(onEvent=()=>{},{manualTuning=false}={}){
 const state={};
 function reset(stage=0){
  if(!Number.isInteger(stage)||stage<0||stage>=notes.length)throw new RangeError('Invalid stage');
  const [x,z]=spawn;
  Object.assign(state,{time:0,kills:0,points:0,bonus:0,laps:0,rush:null,level:1,done:'',player:{x,z,y:height(x,z),vx:0,vz:0,vy:0,h:0,air:false,angle:.12,move:0,stride:0,hp:5,immune:1,hurt:0,cool:0,power:0,equipped:false,jetpack:false,jetJump:false,flight:0,boost:0,thrust:0,bank:0,pitch:0},
   stage,tuned:stage,tuning:0,shock:null,jetpack:{x:jetpad[0],z:jetpad[1],y:height(...jetpad)+1.45,active:false},
   passed:0,gates:skyCourse.map(([x,y,z],i)=>({x,y,z,i,taken:false,stamp:0})),
   pickups:rings.map(([x,z],i)=>{
    const aerial=i===rings.length-1;
    return {x,z,y:(aerial?flightHeight:height(x,z))+1.19,i,taken:false,aerial}
   }),
   aliens:enemies.map(([x,z],i)=>({x,z,y:height(x,z),ox:x,oz:z,id:i,hp:2,delay:1.6+.24*(i%4),angle:0,hit:0,dead:0,wind:0})),
   shots:[]});
  Object.assign(state.player,{armor:0,surge:0,turn:0,aim:0,land:0,start:0,jumpBuffer:0,
   slash:0,slashDir:1,slashAngle:Math.PI,slashTarget:null});
 }
 function pickup(ring){
  const locked=!bikeUnlocked(state);
  ring.taken=true;state.points++;onEvent('pickup',ring);
  if(locked&&bikeUnlocked(state))onEvent('bike',state.player)
 }
 function lockTone(){
  const n=state.tuning;
  if(n!==state.stage+1||state.done||!atFinal(state))return false;
  state.tuning=0;
  const final=state.pickups.at(-1);
  pickup(final);
  state.tuned=n;onEvent('note',final);
  state.done='won';onEvent('won',state.player);
  return true
 }
 function defeat(e){
  const p=state.player;
  const locked=!bikeUnlocked(state);
  e.hp=0;e.hit=1;state.kills++;
  const before=p.armor;
  p.armor=min(5,before+1);
  onEvent('destroy',e);
  if(locked&&!state.rush)onEvent('bike',p);
  if(before<5&&p.armor===5)onEvent('charged',p)
 }
 function advanceBlade(p,input){
  if(!p.slash)p.slashTarget=null;
  const reach=p.jetpack?6:5;
  if(input.slash&&!p.slash){
   p.slash=.42;p.slashDir=input.slashDir<0?-1:1;
   // Lock one bearing at draw time so hitting the first alien can't
   // spin the blade around toward a second target behind the player.
   p.slashAngle=input.bearing??(p.jetpack?p.angle:hypot(input.x,input.z)>.1?atan2(input.x,input.z):Math.PI);
   let nearest=reach;
   for(const e of state.aliens){
    if(!e.hp||Math.abs(e.y-p.y)>2.65)continue;
    const d=dist(e,p);
    if(input.bearing!=null&&facing(p,e,input.bearing)<.55*d)continue;
    if(d<=nearest){nearest=d;p.slashTarget=e;p.slashAngle=atan2(e.x-p.x,e.z-p.z)}
   }
   onEvent('slash',p)
  }
  // 80 ms draw, 200 ms cutting arc, 140 ms recovery. The swept
  // region grows in swipe order so low frame rates can't skip a hit.
  if(p.slash>.34||p.slash<.14)return;
  const fx=sin(p.slashAngle),fz=cos(p.slashAngle);
  const progress=(.34-p.slash)/.20,edge=2*progress-1+.3; // Allow for the width of a target.
  function swept(o,y){
   const dx=o.x-p.x,dz=o.z-p.z,d=hypot(dx,dz);
   if(d>reach||Math.abs(y-p.y)>2.65)return false;
   if(d<1.3)return true;
   return dx*fx+dz*fz>=-.12*d&&p.slashDir*(dz*fx-dx*fz)<=edge*d
  }
  for(const e of state.aliens)if(e.hp>0&&swept(e,e.y)){
   onEvent('slice',e);
   defeat(e)
  }
  for(let i=state.shots.length-1;i>=0;i--){
   const s=state.shots[i];
   if(!s.friend&&swept(s,s.y-1.1))state.shots.splice(i,1)
  }
 }
 function advanceShock(dt,p,pressed){
  if(pressed&&p.armor===5&&!state.shock){
   p.armor=0;p.surge=.95;p.immune=max(p.immune,1.5);
   if(p.jetpack)p.boost=max(1.15,p.boost);
   // The guard ahead can be nearly three hoop intervals away when
   // the fifth kill lands. Give a sky burst enough reach to catch it.
   state.shock={x:p.x,y:p.y+1.17,z:p.z,age:0,radius:0,range:p.jetpack?46:24};
   onEvent('super',state.shock)
  }
  const wave=state.shock;
  if(!wave)return;
  wave.age+=dt;
  wave.radius=wave.range*(1-(1-clamp(wave.age/.75))**2);
  for(const e of state.aliens)if(e.hp>0&&hypot(dist(e,wave),e.y+1.1-wave.y)<=wave.radius)defeat(e);
  for(let i=state.shots.length-1;i>=0;i--){
   const s=state.shots[i];
   if(!s.friend&&dist(s,wave)<=wave.radius)state.shots.splice(i,1)
  }
  if(wave.age>=.95)state.shock=null
 }
 function facing(p,e,a){return (e.x-p.x)*sin(a)+(e.z-p.z)*cos(a)}
 function fire(from,target,friend,bearing=from.angle){
  const a=target?atan2(target.x-from.x,target.z-from.z):bearing;
  const v=friend?23:5.4;
  const y=from.y+1.17, vx=v*sin(a),vz=v*cos(a);
  const vy=target?(target.y+1.13-y)*v/max(dist(from,target),.8):0;
  state.shots.push({x:from.x,y,z:from.z,vx,vz,vy,age:0,friend,target:friend?target:null,strong:friend&&from.power>0});
  onEvent(friend?'blast':'pew',{x:from.x+sin(a)*.84,z:from.z+cos(a)*.84,y});
 }
 function damage(){
  const p=state.player;
  if(p.immune>0||p.power>0)return;
  if(p.jetpack){
   if(!p.boost){p.immune=1.7;p.hurt=.39;onEvent('hurt',p)}
   return
  }
  p.immune=2;p.hp--;p.hurt=.48;onEvent('hurt',p);
  if(p.hp<=0){state.done='lost';onEvent('lost',p)}
 }
 function advance(dt,input){
  if(state.done||state.tuning||dt<=0)return;
  // Wait for the first action before the clock and alien attacks begin.
  if(state.time===0&&!input.x&&!input.z&&!input.fire&&!input.jump&&!input.slash)return;
  const p=state.player;
  state.time+=dt;
  for (let k of ['power','immune','hurt','cool','boost','surge','jumpBuffer','slash']) p[k]=max(0,p[k]-dt);
  p.start=max(0,p.start-dt*3.6);p.land=max(0,p.land-dt*3.85);
  advanceShock(dt,p,input.super);
  if(state.rush){
   runRush(state,dt,input,onEvent,defeat);return
  }
  if(p.jetpack&&input.jump&&!p.boost){p.boost=.64;onEvent('boost',p)}
  const moving=hypot(input.x,input.z),oldYaw=p.angle;
  if(p.jetpack)fly(state,p,dt,input);
  else{
   const ox=p.x,oz=p.z,before=hypot(p.vx,p.vz);
   const reversal=p.vx*input.x+p.vz*input.z<-.2;
   // Give steering a softer onset while keeping the same braking and top speed.
   const response=p.air?9.4:moving<.02?21:reversal?15:11.5;
   const scale=(p.power?9.1:7.65)/max(1,moving),follow=1-Math.exp(-response*dt);
   p.vx+=(input.x*scale-p.vx)*follow;p.vz+=(input.z*scale-p.vz)*follow;
   p.x+=p.vx*dt;p.z+=p.vz*dt;constrain(p,.58);
   // Animate distance actually travelled. Deflect the velocity along
   // barriers so EVO can slide along a wall without running in place.
   p.vx=(p.x-ox)/dt;p.vz=(p.z-oz)/dt;
   if(!p.air&&before<1&&hypot(p.vx,p.vz)>=1&&moving>.3)p.start=1;
  }
  const speed=hypot(p.vx,p.vz);
  p.move=min(1,speed/7);
  if(!p.jetpack){
   if(input.jump&&(!p.air||p.vy<0))p.jumpBuffer=.115;
   if(p.jumpBuffer>0&&!p.air){
    p.jumpBuffer=p.land=0;
    p.jetJump=state.points>=jumpCost;p.vy=9.7;p.air=true;onEvent('jump',p);
    if(p.jetJump)onEvent('jetjump',p);
   }
   if(!p.air){
    const step=Math.floor((p.stride+.51)/Math.PI);
    p.stride+=speed*dt*2.19;
    if(speed>1.15&&Math.floor((p.stride+.51)/Math.PI)!==step)onEvent('step',p)
   }
   const assist=p.jetJump?clamp(p.vy/8):0;
   p.thrust=assist;
   p.vy+=(assist*14-24)*dt;p.h+=p.vy*dt;
   p.y=height(p.x,p.z)+p.h;
   if(p.h<=0){
    p.h=p.vy=0;p.y=height(p.x,p.z);
    if(p.air){p.land=p.jetJump?1:.78;onEvent('land',p)}
    p.air=p.jetJump=false
   }
  }
  advanceBlade(p,input);
  let nearest=null,near=p.jetpack?18:groundRange;
  // First-person shots carry a target or an explicit miss. The other
  // modes keep their existing nearest-alien targeting.
  const validTarget=input.target?.hp>0&&!p.jetpack&&dist(input.target,p)<near;
  if(validTarget)nearest=input.target;
  else if(input.target===undefined||p.jetpack){
   let best=Infinity;
   for(const e of state.aliens){
    if(!e.hp||(p.jetpack&&e.z>=p.z+2))continue;
    const d=dist(e,p);
    if(d>=near)continue;
    const score=input.bearing==null?d:d+(facing(p,e,input.bearing)<.55*d?near:0);
    if(score<best){nearest=e;best=score}
   }
  }
  // A shot queued before a physics step must not retarget a flanker
  // if the alien under the crosshairs has died or moved out of range.
  if(input.fire&&(!input.auto||validTarget)&&p.cool<=0&&p.surge<.4){
   p.period=p.power?.225:.39;p.cool=p.period;
   fire(p,nearest,true,input.bearing)
  }
  if(p.slash>.14){
   p.angle=easeDir(p.angle,p.slashAngle,1-Math.exp(-dt*30));
   p.aim*=Math.exp(-dt*24)
  }else if(p.jetpack)p.angle=easeDir(p.angle,Math.PI-clamp(p.vx*.05,-.68,.68),1-Math.exp(-dt*8));
  else{
   const tracking=nearest&&(input.fire||p.cool>0);
   const bearing=tracking?atan2(nearest.x-p.x,nearest.z-p.z):p.angle;
   const heading=moving>.1?atan2(input.x,input.z):bearing;
   p.angle=easeDir(p.angle,heading,1-Math.exp(-dt*(p.air?12:14)));
   const delta=bearing-p.angle;
   const aim=tracking?clamp(atan2(sin(delta),cos(delta)),-1.1,1.1):0;
   p.aim+=(aim-p.aim)*(1-Math.exp(-dt*16))
  }
  p.turn+=(clamp((p.angle-oldYaw)/(dt*9),-1,1)-p.turn)*(1-Math.exp(-dt*12));
  const gate=state.gates[state.passed];
  if(p.jetpack&&gate&&p.z-gate.z<=.32&&Math.abs(p.x-gate.x)<2.1&&Math.abs(p.y+1.19-gate.y)<1.3){
   gate.taken=true;gate.stamp=state.time;state.passed++;
   p.boost=max(p.boost,.46);
   onEvent('gate',gate)
  }
  for(const ring of state.pickups){
   if(ring.taken||ring.aerial)continue;
   if(ring.inSky){
    if(dist(ring,p)>2.65||Math.abs(p.y+1.19-ring.y)>2.2)continue;
   }else if(dist(ring,p)>(p.power>0?2.55:1.53))continue;
   pickup(ring);
   if(p.jetpack)continue;
   if(state.points===1){p.equipped=true;onEvent('equip',p)}
   if(state.points===jumpCost)onEvent('jumpready',p);
   if(state.points===launchCost){state.jetpack.active=true;onEvent('ready',state.jetpack)}
   if(state.points%5===0){p.power=6;p.hp=min(5,p.hp+1);onEvent('power',p)}
  }
  if(state.jetpack.active&&dist(p,state.jetpack)<1.65)launch(state,p,onEvent);
  // Each stage earns one note at its final gold, after the island and flight.
  if(atFinal(state)){
   state.tuning=state.stage+1;
   if(manualTuning){
    p.slash=p.jumpBuffer=0;p.slashTarget=null;
    onEvent('tune',p);return
   }
   lockTone();return
  }
  for(const e of state.aliens){
   if(e.hp<=0){e.dead=min(1,e.dead+dt*2.2);continue}
   e.hit=max(0,e.hit-dt*5);
   if(e.flying){
    e.x=e.ox+1.1*sin(state.time*1.55+e.id);e.z=e.oz+.8*cos(state.time*1.45+e.id);
    e.y=e.oy+.37*sin(state.time*2.3+e.id);
    e.angle=easeDir(e.angle,atan2(p.x-e.x,p.z-e.z),min(1,dt*7));
    if(e.z<p.z&&dist(e,p)<16){
     e.delay-=dt;e.wind=clamp(1-e.delay/.8);
     if(e.delay<=0){fire(e,p,false);e.delay=3}
    }else e.wind=0;
    continue
   }
   const d=dist(e,p),active=!p.jetpack&&d<10.8;
   const a=atan2(p.x-e.x,p.z-e.z);
   let dx=e.ox+.84*cos(e.id+state.time*.78)-e.x,dz=e.oz+.7*sin(e.id+state.time)-e.z;
   e.wind=0;
   if(active){
    e.delay-=dt;e.wind=clamp(1-e.delay/.7);
    if(e.delay<=0){fire(e,p,false);e.delay=2.65+e.id%3*.27}
    const approach=d>4.9?1.75:d<3?-1.45:0;
    const side=sin(state.time*1.5+e.id)*1.1;
    dx=sin(a)*approach+cos(a)*side;dz=cos(a)*approach-sin(a)*side;
    if(e.hit>0){dx-=sin(a)*3*e.hit;dz-=cos(a)*3*e.hit}
    if(d<1.15&&p.h<1.3&&p.slash<=.14){damage();dx-=sin(a)*3;dz-=cos(a)*3}
   }else{e.delay=max(1.15,e.delay)}
   e.angle=easeDir(e.angle,a,min(1,dt*7));e.move=min(1,hypot(dx,dz)*.48);
   for(const other of state.aliens){
    if(other===e||other.hp<=0)continue;
    const gap=dist(e,other);if(gap>=2.1)continue;
    dx+=(e.x-other.x)*(2.1-gap)*2;dz+=(e.z-other.z)*(2.1-gap)*2
   }
   const k=min(1,3/max(1,hypot(dx,dz)));
   e.x+=dt*dx*k;e.z+=dt*dz*k;constrain(e,.77);e.y=height(e.x,e.z);
  }
  for(let i=state.shots.length-1;i>=0;i--){
   const s=state.shots[i];s.age+=dt;
   if(s.target?.hp>0){
    const d=max(.01,dist(s,s.target));
    s.vx=(s.target.x-s.x)*23/d;s.vz=(s.target.z-s.z)*23/d;
    s.vy=clamp((s.target.y+1.12-s.y)*23/d,-32,32)
   }
   s.x+=dt*s.vx;s.z+=dt*s.vz;s.y+=s.vy*dt;
   let consume=false;
   if(s.friend){
    for(const e of state.aliens){
     if(e.hp<=0||dist(e,s)>1.12||Math.abs(s.y-e.y-1.1)>1.38)continue;
     consume=true;e.hp-=s.strong?2:1;e.hit=1;
     if(e.hp<=0)defeat(e);else onEvent('hit',s);
     break
    }
   }else if(dist(s,p)<.78&&Math.abs(s.y-p.y-1.05)<1.02){damage();consume=true}
   if(consume||s.age>(s.friend?.85:2.65)||(!p.jetpack&&hypot(s.x,s.z)>29)||s.y<height(s.x,s.z)-.1)state.shots.splice(i,1)
  }
 }
 reset();return {state,reset,advance,lockTone,ride:()=>enterRush(state,onEvent)}
}
