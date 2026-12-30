import {height} from './layout.js';
import {clamp,constrain} from './world.js';

const {hypot,sin,cos,exp,atan2,PI}=Math;

// Charlie follows the player independently of combat, targeting and pickups.
// Stay close beside her so Charlie remains above the touch controls.
export function createFollower(){
 const pet={x:0,y:0,z:0,angle:0,move:0,flight:false,lift:0};
 let start=true,hop=0;
 function step(t,dt,p,celebrate,reduced,side=1,scout=null){
  const {jetpack:sky,x,y,z,vx,vz}=p;
  const hover=sky||p.h>1.35;
  const span=celebrate?1.17:sky?1.48:1.11;
  let dx=span*side-(sky?.015:.037)*vx;
  let dz=celebrate?.14:sky?.07:-.04-.025*vz;
  if(scout){
   const {yaw,aspect}=scout;
   const offset=side*Math.min(1.69,1.66*aspect),ahead=sky?3.4:2.78;
   dx=offset*cos(yaw)+ahead*sin(yaw);
   dz=offset*sin(yaw)-ahead*cos(yaw)
  }
  const a=start?1:1-exp(-(sky?13:15)*dt);
  const ox=pet.x,oz=pet.z;
  pet.x+=a*(x+dx-pet.x);
  pet.z+=a*(z+dz-pet.z);
  if(!sky){
   // Keep paws out of the hero's boots and on the island, even at the lip.
   const d=hypot(pet.x-x,pet.z-z);
   if(d<.78){
    const heading=atan2(pet.x-x,pet.z-z);
    pet.x=x+.78*sin(heading);pet.z=z+.78*cos(heading)
   }
   constrain(pet,.32)
  }
  const speed=start||!dt?0:hypot(pet.x-ox,pet.z-oz)/dt;
  const run=clamp((speed-.22)/5.3);
  pet.move+=a*((celebrate?0:run)-pet.move);
  const heading=celebrate?-.35*side:sky?PI+clamp(-vx*.05,-.55,.55):
    speed>.42?atan2(pet.x-ox,pet.z-oz):-.26*side-(scout?.yaw??0);
  pet.angle+=atan2(sin(heading-pet.angle),cos(heading-pet.angle))*(start?1:1-exp(-dt*11));
  hop=Math.max(0,hop-dt);
  const bounce=reduced?0:.19*sin(hop*PI/.34);
  const ground=sky?0:height(pet.x,pet.z);
  const level=sky?y+(celebrate?.22:scout?.34:.92)+(reduced?0:.089*sin(t*4.7)):
    ground+.67*p.h;
  const altitude=start?level:pet.y+(level-pet.y)*(1-exp(-dt*16));
  pet.y=sky?altitude:Math.max(ground,altitude);
  pet.lift=bounce;
  pet.flight=hover;
  start=false;
  return pet
 }
 return {step,reset(){start=true;hop=pet.move=0},cheer(){hop=.34}}
}
