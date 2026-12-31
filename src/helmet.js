import {BufferGeometry,Mesh,MathUtils,Vector3} from 'three';

const smooth=MathUtils.smoothstep;

// Hold the shell through a fast corner or a brief interruption in thrust.
// A new boost reverses a partial opening from its exact current position.
export function helmetOn({player:p,rush,done},closed=false){
 if(done)return false;
 if(rush)return rush.d<15||rush.speed>(closed?21:24);
 if(p.jetJump)return true;
 if(!p.jetpack)return false;
 return p.flight<1.4||p.boost>0||Math.hypot(p.vx,p.vy,p.vz)>(closed?10.8:12.2)
}
export function advanceSeal(progress,closing,dt,reduced,seconds=1.04){
 if(reduced)return +closing;
 return MathUtils.clamp(progress+(closing?dt/seconds:-dt/.7),0,1)
}

export function helmetDrive(){
 let progress=0,active=false,coast=0;
 return {
  get progress(){return progress},
  reset(state,recovered){
   active=!!recovered&&helmetOn(state);
   progress=+active;coast=active&&state.player.jetpack ? .18 : 0
  },
  step(state,dt,reduced){
   const {rush,player:p}=state;
   if(helmetOn(state,active)){
    active=true;
    coast=p.jetpack ? .18 : 0
   }else{
    coast=state.done||!p.jetpack?0:Math.max(0,coast-dt);
    active=coast>0
   }
   const seconds=rush ? undefined : p.jetJump ? .44 : p.flight<1.4 ? .84 : .48;
   progress=advanceSeal(progress,active,dt,reduced,seconds);
   return progress
  }
 }
}

// Each joint owns a contiguous range in the assembled shell. While it moves,
// both passes draw that range using the same vertex buffers as the full suit.
export function createHelmet({chest,node,batches,shell,pipe,box,ball,pearl,gloss,flat,accent,chrome}){
 const helm=node(chest),parts=[];
 helm.name='Flight helmet';
 function panel(name,start,end,pivot,offset,angles,fold){
  const joint=node(helm);
  joint.name=name;
  parts.push({joint,start,end,pivot:new Vector3(...pivot),offset:new Vector3(...offset),angles,fold});
  return joint
 }
 const dark=0x080e22,steel=0x7085aa,china=0xdfeeff,gold=0xffad30,light=0x36faff;
 const seam=(joint,coords,r)=>pipe(joint,coords,r,light,flat,12,accent);
 const guard=panel('Chin guard',0,.35,[0,0,0],[0,-14,0],[0,0,0],[.68,.09,.68]);
 shell(guard,[[-3,87,86,16],[18,125,147,18],[58,155,164,11],[115,175,165,1]],
  0xc4d8ff,pearl,24,0,(p,i,u,v)=>{if(i===3)p[1]-=v>0?44*v:20*(-v)});
 box(guard,[0,43,165],[82,38,35],9,dark,gloss);
 for(let i=-1;i<=1;i++)box(guard,[i*20,46,184],[9,17,4],2,steel,gloss);
 const liner=panel('Liner',.28,.52,[0,55,0],[0,0,0],[0,0,0],[.84,.03,.82]);
 shell(liner,[[-10,89,85,2],[16,134,132],[76,166,165],[178,179,162],
  [250,149,146],[317,106,111],[351,36,55]],dark,gloss,28,0,(p,i,u,v)=>{
   if(v>0)p[2]-=v*[0,0,64,64,20,9,0][i]
  });

 // The wraparound glass drops from beneath the brow around the temple hinge.
 const glass=panel('Visor',.52,.84,[0,155,0],[0,40,0],[-.65,0,0],[.76,.08,.75]);
 const lens=[[59,152,165,14],[75,165,175,13],[127,181,182,10],[183,185,177,6],[223,177,158,4]];
 shell(glass,lens,0x082553,chrome,40,0,(p,i,u,v)=>{
  p[1]+=i<2?46*u*u:i===4?-31*u*u:0;
  if(v>0)p[2]+=9*v*v*v
 });
 const crest=panel('Crest',.59,.90,[0,240,-163],[0,-48,-12],[-.44,0,0],[.05,.25,.08]);
 const spine=[[0,218,190],[0,287,157],[0,346,104],[0,378,12],[0,370,-84],[0,324,-159],[0,241,-192]];
 pipe(crest,spine,24,dark,gloss,28);
 seam(crest,spine.map(([x,y,z])=>[x,y+18*Math.sin((y-218)*.009),z+19*Math.sign(z)]),9);
 for(const side of [-1,1]){
  const path=pts=>pts.map(([x,y,z])=>[side*x,y,z]);
  const cup=panel('Temple '+side,.055,.43,[side*174,147,0],[side*-66,-123,-69],[.72,0,0],[.25,.2,.2]);
  for(const [x,r,w,col,kind,role] of [[170,74,30,dark,gloss],[187,64,25,steel,gloss],
   [203,51,15,dark,gloss],[214,40,9,light,flat,accent],[222,27,6,dark,gloss],[227,13,5,china,flat]]){
   ball(cup,[x*side,147,0],[w,r,r],col,kind,16,role)
  }
  ball(cup,[side*160,88,0],[37,54,37],dark,gloss,16);
  // Two half domes pivot independently and meet precisely along the crest.
  const crown=panel('Crown '+side,.24,.73,[side*170,190,0],[side*33,-98,-23],
   [.14,side*.25,-side*1.36],[.34,.24,.46]);
  shell(crown,[[191,184,176,2],[226,183,178,-4],[285,157,158,-9],
   [335,118,122,-15],[361,65,80,-15],[371,25,44,-17]],
   0xffffff,pearl,17,0,(p,i,u,v)=>{
    if(i===0)p[1]+=v>0?22*v:7;
    if(i===1)p[1]+=v>0?13*v:0
   },side);
  pipe(crown,path([[0,210,194],[69,216,177],[136,213,133],[183,183,47]]),9,gold,gloss,15);
  pipe(crown,path([[20,236,-196],[72,254,-176],[115,287,-134],[132,305,-86]]),10,china,gloss,13);
  seam(glass,path([[8,190,196],[69,193,178],[124,193,143],[154,185,106]]),5);
  pipe(glass,path([[12,70,188],[74,89,168],[136,118,115],[155,133,84]]),9,china,gloss,13);
  const fin=panel('Fin '+side,.19,.59,[side*157,160,-72],[side*36,-92,-26],
    [.78,0,-side*.45],[.22,.17,.2]);
  shell(fin,[[139,19,36,-58,156*side],[188,37,98,-82,163*side],
   [244,27,88,-126,164*side],[304,4,7,-212,157*side]],china,pearl,10);
  pipe(fin,path([[179,155,-67],[194,205,-115],[181,251,-164],[158,296,-208]]),9,china,gloss,11);
  seam(fin,path([[146,158,-102],[135,209,-165],[150,261,-199],[158,294,-211]]),7);
  const rear=panel('Rear plate '+side,.31,.70,[side*150,125,-130],[side*51,-73,7],
    [0,side*.55,-side*.44],[.1,.35,.38]);
  const ridge=path([[0,114,-191],[67,136,-178],[129,173,-137],[170,191,-83]]);
  pipe(rear,ridge,21,dark,gloss,12);
  seam(rear,ridge.map(([x,y,z])=>[x*1.05,y,z-17]),11);
  for(let i=0;i<3;i++)box(rear,[side*(52+i*24),77+i*10,-159+i*12],[14,30,16],4,steel,gloss,[0,-side*.52,-side*.26])
 }
 const lock=panel('Rear lock',.71,1,[0,172,-195],[0,-79,-30],[0,0,-Math.PI/4],[.08,.08,.08]);
 for(const [z,w,color,kind,role] of [[-190,60,gold,gloss],[-203,44,dark,gloss],[-215,25,light,flat,accent]]){
  box(lock,[0,172,z],[w,w,17],4,color,kind,[0,0,Math.PI*.25],role)
 }

 let cursor=0;
 for(const part of parts){
  const shapes=batches.get(part.joint);
  part.first=cursor;
  for(const g of shapes)cursor+=g.attributes.position.count;
  part.count=cursor-part.first;
  batches.get(helm).push(...shapes);
  batches.delete(part.joint)
 }
 const solid=[];
 function bind(geo,material,ink){
  solid.push(...helm.children.filter(o=>o.isMesh));
  for(const {joint,first,count} of parts){
   const view=new BufferGeometry();
   for(const [name,attr] of Object.entries(geo.attributes))view.setAttribute(name,attr);
   view.setDrawRange(first,count);
   joint.add(new Mesh(view,material),new Mesh(view,ink))
  }
 }
 const origin=new Vector3();
 function pose(head,value){
  helm.visible=value>0;
  head.visible=value<.84;
  if(!helm.visible)return;
  helm.position.copy(head.position);
  helm.scale.copy(head.scale);
  helm.quaternion.copy(head.quaternion);
  for(const mesh of solid)mesh.visible=value===1;
  for(const {joint,start,end,pivot,offset,angles,fold} of parts){
   joint.visible=value<1&&value>start;
   if(!joint.visible)continue;
   const u=1-smooth(value,start,end);
   joint.rotation.set(angles[0]*u,angles[1]*u,angles[2]*u);
   joint.scale.set(1-(1-fold[0])*u,1-(1-fold[1])*u,1-(1-fold[2])*u);
   origin.copy(pivot).multiply(joint.scale).applyQuaternion(joint.quaternion);
   joint.position.copy(pivot).sub(origin).addScaledVector(offset,u)
  }
 }
 return {root:helm,bind,pose}
}
