import * as T from 'three';
import {height} from './layout.js';

const {sin,cos,PI,min,max}=Math;
const TAU=PI*2;
const unit=x=>max(0,min(1,x));

// All the streaks, filaments and transparent bands share one dynamic mesh.
// The blast remains at its launch position while the player flies through it.
export function createSuper(scene){
  const geometry=new T.BufferGeometry();
  const pos=new T.BufferAttribute(new Float32Array(12288*3),3).setUsage(T.DynamicDrawUsage);
  const rgba=new T.BufferAttribute(new Float32Array(12288*4),4).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',pos);
  geometry.setAttribute('color',rgba);
  const material=new T.MeshBasicMaterial({
    vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,
    fog:false,toneMapped:false,forceSinglePass:true
  });
  const wave=new T.Mesh(geometry,material);
  wave.name='EVO • Plasma burst';wave.visible=false;wave.frustumCulled=false;
  wave.renderOrder=4;scene.add(wave);
  const white=new T.Color(0xfffee9),ice=new T.Color(0xccffff),aqua=new T.Color(0x14ffff);
  const blue=new T.Color(0x1469ff),amber=new T.Color(0xff980d),sun=new T.Color(0xffe444);
  let cursor=0,fade=1;
  function vertex(v,c,k){
    pos.setXYZ(cursor,v.x,v.y,v.z);
    rgba.setXYZW(cursor++,c.r,c.g,c.b,unit(k)*fade);
  }
  function strip(a,b,c,d,tint,alpha,endTint=tint,endAlpha=alpha){
    vertex(a,tint,alpha);vertex(b,tint,alpha);vertex(c,endTint,endAlpha);
    vertex(c,endTint,endAlpha);vertex(d,endTint,endAlpha);vertex(a,tint,alpha);
  }
  // A camera-facing ribbon tapers independently along each segment.
  const p=new T.Vector3(),q=p.clone(),u=p.clone(),v=p.clone(),m=p.clone(),n=p.clone();
  const eye=new T.Vector3(0,.45,1),perp=p.clone();
  function ribbon(start,end,w1,w2,color,opacity,tip=color,tail=opacity){
    perp.subVectors(end,start).cross(eye).normalize();
    u.copy(start).addScaledVector(perp,w1);v.copy(start).addScaledVector(perp,-w1);
    m.copy(end).addScaledVector(perp,-w2);n.copy(end).addScaledVector(perp,w2);
    strip(u,v,m,n,color,opacity,tip,tail);
  }
  let seed=7148;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const motes=Array.from({length:68},(_,i)=>{
    const a=TAU*(i+rand())/68;
    return {x:cos(a),z:sin(a),reach:.3+rand()*.7,lift:rand()**2*6+.5,
      size:.55+rand()*.9,speed:1+rand()*.62,angle:rand()*TAU};
  });
  const count=128;
  const rim=Array.from({length:count},(_,i)=>{
    const a=TAU*i/count;
    return {a,x:cos(a),z:sin(a),points:Array.from({length:9},()=>new T.Vector3())};
  });
  const zig=Array.from({length:15},(_,i)=>({
    start:i*TAU/15,noise:Array.from({length:10},()=>rand()-.5),phase:rand()*TAU
  }));
  return function tick(t,state,reduced){
    const s=state.shock;
    wave.visible=!!s&&s.radius>.02&&s.age<.95;
    if(!wave.visible)return;
    cursor=0;
    wave.position.set(s.x,s.y,s.z);
    const age=s.age,R=s.radius,breath=unit(R*.36),w=breath*(.73+unit(R/13)*.63);
    const air=s.y>7;
    const ground=air?0:height(s.x,s.z);
    const clock=reduced?0:age*8;
    fade=unit((.95-age)*4.5)*(reduced?.46:1);
    // The front rides the hills. Build continuous concentric gradients
    // from shared radial samples so no cracks show when viewed edge-on.
    for(const f of rim){
      const {a,x,z,points}=f;
      const swirl=sin(a*7+clock)*.6+sin(a*13-clock*2)*.4;
      const r=R+(reduced?0:.125*w*swirl);
      const y=air?0:(height(s.x+r*x,s.z+r*z)-ground)*.85;
      f.level=y;f.pulse=.5+.5*swirl;
      const band=(j,d,h)=>points[j].set(x*max(.05,r+w*d),y+w*h,z*max(.05,r+w*d));
      band(0,-2.65,.17);band(1,-.46,0);band(2,-.13,0);
      band(3,.095,0);band(4,.31,-.05);band(5,.94,-.17);
      band(6,-.58,.62+f.pulse*.98);
      band(7,-1.05-.11*swirl,.12);band(8,-1.19-.11*swirl,.1);
    }
    for(let i=0;i<count;i++){
      const f=rim[i],a=f.points,b=rim[(i+1)%count].points;
      const layer=(j,k,c1,o1,c2,o2)=>strip(a[j],b[j],b[k],a[k],c1,o1,c2,o2);
      layer(0,1,blue,0,blue,.64);
      layer(1,2,blue,.77,aqua,1);
      layer(3,4,aqua,.96,blue,.69);
      layer(4,5,blue,.69,aqua,0);
      if(!reduced){
        layer(2,6,aqua,.6,blue,0);
        if(f.pulse>.26)layer(7,8,white,f.pulse,amber,.96);
      }
      layer(2,3,ice,1,white,1);
    }
    if(!reduced){
      // Broken lightning forks spring out of the curling face of the wave.
      for(let i=0;i<zig.length;i++){
        const bolt=zig[i],gold=i%3===0;
        const origin=bolt.start+age*.31;
        for(let j=0;j<=9;j++){
          const a=origin+j*.033,k=sin(j*PI/9);
          const base=rim[Math.floor(a*count/TAU)%count];
          const noise=bolt.noise[j]+.18*sin(clock*4+j+bolt.phase);
          const r=R+w*k*(noise*1.14-.32);
          q.set(cos(a)*r,base.level+w*k*(.89+noise*1.43),sin(a)*r);
          if(j){
            ribbon(p,q,.108*w,.108*w,gold?amber:blue,.78);
            ribbon(p,q,.043*w,.043*w,gold?sun:ice,1);
          }
          p.copy(q);
        }
      }
      // Long radial rays break into shorter sparks that arc and drift down.
      for(let i=0;i<motes.length;i++){
        const f=motes[i],gold=i%3!==0,hot=gold?amber:blue;
        const life=unit((1-age*f.speed)*3);
        if(!life)continue;
        const dash=i%3===0,run=unit(age*3.5),h=f.lift*(2.4*age-1.65*age*age);
        const range=dash?R*(.73+.24*f.reach):min(R,1+f.reach*(2+7*run));
        const length=dash?min(range*.75,4*f.size):(.22+1.45*(1-run))*f.size;
        const r=max(.6,range-length),scale=life*breath*f.size;
        const y=h+(dash?.15*range:0);
        p.set(f.x*r,y*(r/max(.6,range)),f.z*r);
        q.set(f.x*range,y,f.z*range);
        ribbon(p,q,.013*scale,.145*scale,hot,0,hot,.97);
        ribbon(p,q,0,.066*scale,gold?sun:aqua,.2,white,1);
        if(!dash&&age>.19){
          const flicker=.18+.11*sin(f.angle+clock*1.8);
          p.copy(q);p.y+=scale*flicker;
          ribbon(q,p,.09*scale,0,white,1,gold?sun:aqua,.7);
          p.y-=2*scale*flicker;
          ribbon(q,p,.09*scale,0,white,1,gold?sun:aqua,.7);
        }
      }
    }
    for(const a of [pos,rgba]){
      a.clearUpdateRanges();a.addUpdateRange(0,cursor*a.itemSize);a.needsUpdate=true;
    }
    geometry.setDrawRange(0,cursor);
  };
}
