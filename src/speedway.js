import * as T from 'three';
import {createBike} from './bike.js';
import {rushSide,trackLength,loopStart,loopEnd,roadFrame,roadPoint,ringDistances,trailLane,ambush,rails} from './rush.js';

const {min,max,PI,sin,cos}=Math;
const smooth=T.MathUtils.smoothstep;
const V=T.Vector3;
function paint(w,h,draw){
 const c=document.createElement('canvas');c.width=w;c.height=h;
 draw(c.getContext('2d'));
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 return map
}
function arrow(g,x,y,w,h,color){
 g.fillStyle=color;g.beginPath();
 for(const [a,b] of [[-1,1],[0,0],[1,1],[1,.44],[0,-.56],[-1,.44]])g.lineTo(x+a*w,y+b*h);
 g.closePath();g.fill()
}
function deck(g){
 const sheen=g.createLinearGradient(0,0,512,0);
 ['#103453','#266486','#29759c','#184268','#143051'].forEach((c,i)=>sheen.addColorStop(i*.25,c));
 g.fillStyle=sheen;g.fillRect(0,0,512,1024);
 for(let i=0;i<512;i++){
  g.fillStyle='rgba(60,204,252,'+(.08*(1+sin(i*41)))+')';
  g.fillRect(i,0,1,1024)
 }
 for(let y=0;y<1024;y+=256){
  g.fillStyle='#0a243d';g.fillRect(0,y,512,4);
  g.fillStyle='#609aba';g.fillRect(0,y+4,512,2);
  for(let i=0;i<2;i++){
   g.save();if(i){g.translate(512,0);g.scale(-1,1)}
   for(const [x,w,color] of [[0,32,'#0e2441'],[30,10,'#ff7b22'],[38,5,'#ffe287'],[54,2,'#5bcded'],[180,3,'#60a3ba']]){
    g.fillStyle=color;g.fillRect(x,y,w,256)
   }
   g.fillStyle='#84e4ff';g.fillRect(181,y,4,94);
   g.fillStyle='#fff7d2';g.fillRect(5,y+15,18,126);
   for(let j=0;j<4;j++){
    g.fillStyle='#123855';g.fillRect(63,y+12+j*13,15,7)
   }
   g.restore()
  }
 }
 for(let y=190;y<810;y+=512)for(let i=0;i<2;i++)arrow(g,256,y+i*57,56,33,'#6ad7f6')
}
function strip(g){
 g.fillStyle='#172c57';g.fillRect(0,0,256,512);
 const grad=g.createLinearGradient(0,0,0,512);
 grad.addColorStop(0,'#ffcd18');grad.addColorStop(.51,'#ff5824');grad.addColorStop(1,'#e51c49');
 g.fillStyle=grad;g.fillRect(13,7,230,498);
 g.fillStyle='#ffea78';for(const x of [14,235])g.fillRect(x,8,7,496);
 for(let i=0;i<4;i++){
  arrow(g,128,82+i*112,94,67,'#dd3410');arrow(g,128,75+i*112,94,67,'#fffbd1')
 }
}
function ribbon(group,frames,profile,material,repeat=1){
 const pos=[],uv=[],idx=[],n=profile.length;
 for(let i=0;i<frames.length;i++){
  const {frame,scale=1}=frames[i];
  for(let j=0;j<n;j++){
   const [x,y]=profile[j],v=roadPoint(frame,x*scale,y);
   pos.push(v.x,v.y,v.z);uv.push(j/(n-1),i*repeat/(frames.length-1));
   const k=i*n+j;
   if(i&&j)idx.push(k-n-1,k-n,k,k-n-1,k,k-1)
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geo.setIndex(idx);geo.computeVertexNormals();
 const mesh=new T.Mesh(geo,material);group.add(mesh);return mesh
}
const basis=new T.Matrix4();
function orient(q,f){
 // Heroes face +Z in their local space. Their local left points screen-right.
 q.setFromRotationMatrix(basis.makeBasis(f.right.clone().negate(),f.up,f.forward))
}
// A single open tube around the launch straight. Its UVs follow the
// banking road, so the braided lights always leave the ring lane clear.
function bikePortal(){
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  uniforms:{time:{value:0}},
  vertexShader:`
   varying vec2 st;
   void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,
  fragmentShader:`
   uniform float time;
   varying vec2 st;
   void main(){
    float a=st.x*6.2831853;
    float u=st.y;
    float fade=smoothstep(.0,.12,u)*(1.-smoothstep(.73,1.,u));
    float spiral=abs(sin(2.*a-9.*u+time*.9));
    float ribbon=1.-smoothstep(.015,.09,spiral);
    float fringe=1.-smoothstep(0.,.035,abs(spiral-.17));
    float halo=exp(-spiral*4.);
    float ring=1.-smoothstep(.012,.061,abs(sin(22.*u)));
    float segments=smoothstep(.03,.22,sin(a*12.-time*1.5));
    vec3 tint=mix(vec3(.025,.86,1.),vec3(.69,.085,1.),.5+.5*sin(a*2.-9.*u+time*.9));
    vec3 c=mix(vec3(.016,.025,.17),tint,smoothstep(.02,.52,halo+ring+fringe));
    c+=vec3(.37,.41,.48)*ribbon+vec3(.35,.42,.34)*ring;
    gl_FragColor=vec4(c,fade*min(.98,.36+.32*halo+.65*ribbon+.51*fringe+.6*ring*segments));
    #include <colorspace_fragment>
   }
  `
 });
 const profile=Array.from({length:49},(_,i)=>{
  const a=i*2*PI/48;return [5.05*cos(a),1.36+5.05*sin(a)]
 });
 return {profile,material}
}
export function createSpeedway(scene,state,ringMat,hand){
 const bike=createBike(hand);
 scene.add(bike.root,bike.cockpit);
 const road=new T.Group();scene.add(road);
 const surface=paint(512,1024,deck);surface.wrapT=T.RepeatWrapping;
 const basic=(color,map=null)=>new T.MeshBasicMaterial({color,map,side:T.DoubleSide});
 const pavement=basic(0xffffff,surface),booster=basic(0xffffff,paint(256,512,strip));
 const edge=basic(0x142851),rail=basic(0x29edff),white=basic(0xf1feff),amber=basic(0xff952a);
 const shadow=new T.Mesh(new T.CircleGeometry(1,32),new T.MeshBasicMaterial({color:0x031334,opacity:.6,transparent:true,side:T.DoubleSide}));
 shadow.scale.set(.57,1.35,1);road.add(shadow);
 const root=new T.Group();road.add(root);
 const rings=new T.InstancedMesh(new T.TorusGeometry(.72,.13,10,32),ringMat,ringDistances.length);
 rings.frustumCulled=false;road.add(rings);
 const temp=new T.Object3D();
 const glow=new T.InstancedMesh(new T.BoxGeometry(.21,.18,2.05),white,220);
 glow.frustumCulled=false;road.add(glow);
 const arches=new T.InstancedMesh(new T.TorusGeometry(4.38,.135,8,36,PI),white,36);
 arches.frustumCulled=false;road.add(arches);
 const portal=bikePortal();
 let stage=-1,side,frames,tunnel;
 // The flanking lights are aligned with the actual bend and only stretch
 // during a boost, so they never cut through the player or the ring lane.
 const streaks=new T.InstancedMesh(new T.BoxGeometry(.027,.027,1),basic(0xb9faff),28);
 streaks.frustumCulled=false;road.add(streaks);
 function setup(){
  stage=state.stage;side=rushSide(stage);
  for(const child of root.children)child.geometry.dispose();
  root.clear();
  const line=(a,b,steps)=>Array.from({length:steps+1},(_,i)=>{
   const d=a+(b-a)*i/steps;
   return {frame:roadFrame(d,side),scale:.42+.58*smooth(min(d,trackLength-d),0,18)}
  });
  // Keep the tube clear of the camera as the entry road widens.
  const opening=line(6,47,48);
  for(const section of opening)section.scale=1;
  tunnel=ribbon(root,opening,portal.profile,portal.material);
  const path=line(0,trackLength,900);
  ribbon(root,path,[[-3.8,0],[3.8,0]],pavement,34);
  ribbon(root,path,[[-3.84,.08],[-3.84,-.38],[-3.15,-.7],[3.15,-.7],[3.84,-.38],[3.84,.08]],edge);
  glow.count=0;
  for(const k of [-1,1]){
   const w=k*3.8;
   ribbon(root,path,[[w,.14],[w*.96,.14],[w*.96,.01],[w,-.1]],rail);
   ribbon(root,path,[[w,-.29],[w,-.19]],amber);
   for(let i=25;i<path.length-25;i+=9){
    const {frame,scale}=path[i];
    temp.position.copy(roadPoint(frame,w*scale,.13));orient(temp.quaternion,frame);
    temp.updateMatrix();glow.setMatrixAt(glow.count++,temp.matrix)
   }
  }
  glow.instanceMatrix.needsUpdate=true;
  arches.count=0;
  for(const d of rails){
   ribbon(root,line(d-8,d,22),[[-2.95,.052],[2.95,.052]],booster);
   for(let j=0;j<5;j++){
    const f=roadFrame(d+j*3,side);
    temp.position.copy(f.center);orient(temp.quaternion,f);
    temp.updateMatrix();arches.setMatrixAt(arches.count,temp.matrix);
    arches.setColorAt(arches.count++,j%2?rail.color:amber.color)
   }
  }
  arches.instanceMatrix.needsUpdate=arches.instanceColor.needsUpdate=true;
  frames=ringDistances.map(d=>roadFrame(d,side))
 }
 function draw(t,hero,cat,aliens,reduced){
  const r=state.rush; // Keep the whole road dormant until a rider opts in.
  bike.cockpit.visible=false;
  bike.root.visible=road.visible=!!r;
  if(!r)return;
  if(stage!==state.stage)setup();
  tunnel.visible=!reduced&&r.d<57;
  portal.material.uniforms.time.value=t;
  const frame=roadFrame(r.d,side);
  orient(hero.quaternion,frame);
  const lean=r.lean*(reduced ? .28 : 1);
  bike.position(hero,lean,r.d,min(1,r.burst*5));
  hero.rotateZ(lean);
  shadow.position.copy(roadPoint(frame,r.lane,.033));
  orient(shadow.quaternion,frame);shadow.rotateX(-PI/2);
  if(cat){
   cat.position.copy(roadPoint(frame,r.lane>0?r.lane-1.44:r.lane+1.44,1.12+.09*sin(6*t)));
   cat.position.addScaledVector(frame.forward,-.68);
   orient(cat.quaternion,frame)
  }
  streaks.visible=!reduced&&r.burst>0;
  if(streaks.visible){
   for(let i=0;i<streaks.count;i++){
    const f=roadFrame(r.d-10+((i*17.33-t*29)%34+34)%34,side);
    temp.position.copy(roadPoint(f,(i%2?1:-1)*(3.95+sin(i*51)*.48),1.9+1.6*cos(i*6.72)));
    orient(temp.quaternion,f);temp.scale.z=(2+.7*sin(i))*min(1,r.burst*5);temp.updateMatrix();
    streaks.setMatrixAt(i,temp.matrix)
   }
   temp.scale.z=1;streaks.instanceMatrix.needsUpdate=true
  }
  rings.count=0;
  for(let i=r.next;i<frames.length&&ringDistances[i]<r.d+105;i++){
   const f=frames[i],lane=trailLane(i,stage,state.laps);
   temp.position.copy(roadPoint(f,lane,1.22));orient(temp.quaternion,f);temp.updateMatrix();
   rings.setMatrixAt(rings.count++,temp.matrix)
  }
  rings.instanceMatrix.needsUpdate=true;
  r.targets.forEach((id,j)=>{
   const i=ambush[j],f=frames[i],a=aliens[id];
   a.shade.visible=false;a.root.visible=r.next<=i&&state.aliens[id].hp>0;
   if(a.root.visible){
    a.root.position.copy(roadPoint(f,trailLane(i,stage,state.laps),.36));
    orient(a.root.quaternion,f);a.root.rotateY(PI);a.update(t,{wind:.7})
   }
  })
 }
 function cockpit(cam,reduced){
  bike.root.visible=false;
  bike.cockpit.visible=true;
  bike.view(cam,reduced?0:state.rush.lean,state.rush.speed)
 }
 return {draw,cockpit,setLook:bike.setLook,model:bike.root}
}

export function rushCamera(cam,state,first,reduced){
  const side=rushSide(state.stage),r=state.rush,d=r.d,frame=roadFrame(d,side);
  const ease=first?1:smooth(d,0,13)*smooth(trackLength-d,0,19);
  const follow=first?frame:roadFrame(d-6.3,side);
  const eye=roadPoint(follow,first?r.lane:r.lane*.57,first?1.58:3.06);
  if(!first&&d<6.3)eye.addScaledVector(follow.forward,d-6.3);
  const ahead=roadFrame(d+(first?6:4.6),side);
  const look=roadPoint(ahead,first?r.lane:r.lane*.32,first?1.23:1.1);
  if(first&&d+6>trackLength)look.addScaledVector(ahead.forward,d+6-trackLength);
  const rider=roadPoint(frame,r.lane,1.2);
  if(!first)look.lerp(rider,.58*(1-smooth(cam.aspect,.52,1.18)));
  // At the loop's vertical tangents the road normal, rather than world Y,
  // keeps the horizon continuous. Reduced motion uses a stationary side shot.
  const sideView=reduced||(!first&&state.laps%2===0);
  const remote=sideView?smooth(d,loopStart-42,loopStart-4)*(1-smooth(d,loopEnd+3,loopEnd+38)):0;
  const up=follow.up.clone();
  if(remote){
   // Follow the rider while pulling away, then frame the entire loop.
   // A direct interpolation to the loop center loses the rider on entry.
   const wide=smooth(d,loopStart-19,loopStart)*(1-smooth(d,loopEnd,loopEnd+18));
   const focus=rider.clone().lerp(new V(0,22,126),wide);
   const boom=focus.clone().add(new V(0,0,max(35,32/cam.aspect)));
   eye.lerp(boom,remote);
   look.lerp(focus,smooth(remote,0,.18));up.lerp(new V(0,1,0),remote)
  }
  const q=new T.Quaternion().setFromRotationMatrix(basis.lookAt(eye,look,up));
  cam.position.lerp(eye,ease);cam.quaternion.slerp(q,ease);
  return remote>.045
}
