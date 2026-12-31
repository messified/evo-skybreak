import * as T from 'three';
import {helmetDrive} from './helmet.js';
import {createHero} from './hero.js';
import {createFitting,surface} from './fitting.js';
import {createWings} from './wings.js';
import {createCharlie} from './charlie.js';
import {createFollower} from './follow.js';
import {createKey} from './key.js';
import {createUniverse} from './universe.js';
import {stages} from './stages.js';
import {notes} from './tones.js';
import {createSword} from './sword.js';
import {createJetpack} from './jetpack.js';
import {createAlien} from './aliens.js';
import {createVista} from './vista.js';
import {createGround} from './ground.js';
import {createSky} from './sky.js';
import {layout,height,launchCost} from './layout.js';
import {clamp,dist,flightTarget} from './world.js';
import {createSpeedway,rushCamera} from './speedway.js';
import {createCourse} from './course.js';
import {createBeacon} from './beacon.js';
import {createSuper} from './super.js';
import {createLens} from './lens.js';
import {createSunShadow} from './sun.js';
import {createDetail,createShield} from './detail.js';
import {createSlipstream} from './slipstream.js';
const {sin,cos,min,max,PI,hypot}=Math;
const v3=(...a)=>new T.Vector3(...a);
const basic=(color,opts={})=>new T.MeshBasicMaterial({color,...opts});
function texture(type){
 const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');
 const grad=g.createRadialGradient(64,64,0,64,64,64);
 grad.addColorStop(0,'white');grad.addColorStop(.55,'rgba(255,255,255,.52)');grad.addColorStop(1,'rgba(255,255,255,0)');
 g.fillStyle=grad;g.fillRect(0,0,128,128);
 if(type==='star'){g.fillStyle='white';g.beginPath();g.moveTo(64,1);
  for(let i=0;i<4;i++){let a=i*PI/2,b=a-PI/4;g.quadraticCurveTo(64+cos(b)*8,64+sin(b)*8,64+cos(a)*63,64+sin(a)*63)}
  g.fill()}
 return new T.CanvasTexture(c)
}
export function createRenderer(canvas,state,campaign,view){
 const renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance'});
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(54,1,.15,380);
 const lens=createLens(renderer,cam);
 scene.background=new T.Color(0xa8defa);scene.fog=new T.Fog(0xb1e6ff,31,151);
 scene.add(new T.HemisphereLight(0xfffcf1,0xb7c7ff,1.86));
 const key=new T.DirectionalLight(0xffebcd,2.12);key.position.set(6,10,4);scene.add(key);
 const rim=new T.DirectionalLight(0x94edff,.85);rim.position.set(-6,3,-8);scene.add(rim);
 const skies=createSky(scene,cam),vista=createVista(scene);
 let ground=createGround(scene,layout),terrain=layout.stage,previousLight=campaign.earned;
 function setLight(){
  const {sky}=stages[terrain];
  hero.setEnvironment(stages[terrain]);
  scene.fog.color.set(terrain?sky[1]:0xb1e6ff);
  key.color.set(0xffebcd).lerp(new T.Color(sky[1]),terrain ? .29:0);
  rim.color.set(0x94edff).lerp(new T.Color(sky[0]),terrain ? .32:0)
 }
 const helmet=helmetDrive();
 const hero=createHero();scene.add(hero.root);
 setLight();
 const sword=createSword(scene,hero);
 const castShadow=createSunShadow(scene,renderer,hero.root);
 const pack=createJetpack(),prop=createJetpack();
 hero.chest.add(pack.root);
 const detail=createDetail(scene),shield=createShield(scene),slipstream=createSlipstream(scene,pack.root);
 pack.root.position.set(0,124,-178);pack.root.scale.setScalar(512);
 scene.add(prop.root);prop.root.scale.setScalar(.71);
 const star=texture('star'),blur=texture('radial');
 const course=createCourse(scene,state,star);
 const lighthouse=createBeacon(scene),shockwave=createSuper(scene);
 const shiny=new T.SpriteMaterial({map:star,color:0xfffcd8,depthWrite:false,blending:T.AdditiveBlending});
 const circle=new T.PlaneGeometry(1,1,5,5);
 const shade=basic(0x1d1631,{transparent:true,opacity:.63,depthWrite:false,map:blur});
 function shadow(x,z,r){
  const m=new T.Mesh(circle.clone(),shade);m.rotation.x=-PI/2;scene.add(m);
  m.move=(x,z,s=r)=>{
   m.position.set(x,0,z);
   const a=m.geometry.attributes.position;
   for(let i=0;i<a.count;i++){
    let dx=a.getX(i)*s,dz=-a.getY(i)*s*.79;
    a.setZ(i,height(x+dx,z+dz)+.054)
   }
   m.scale.set(s,s*.79,1);a.needsUpdate=true;m.geometry.boundingSphere=null
  };m.move(x,z);return m
 }
 const shadowHero=shadow(0,0,2.65);
 const follower=createFollower();
 let angel=false,wings,cat,catShade;
 function setLook(look){
  hero.setLook(look);speedway.setLook(look);
  angel=look.hero==='scarlett';
  if(angel&&!cat){
   wings=createWings(hero);
   cat=createCharlie();scene.add(cat.root);cat.root.scale.setScalar(1.12);
   catShade=shadow(0,0,1.12)
  }
  if(cat){
   wings.root.visible=cat.root.visible=angel;
   catShade.visible=false;follower.reset()
  }
 }
 const aliens=state.aliens.map((e,i)=>{let ai=createAlien(i);scene.add(ai.root);return {...ai,shade:shadow(e.x,e.z,2.5)}});
 const ringGeo=new T.TorusGeometry(.77,.146,18,64);
 const ringMat=new T.ShaderMaterial({
 uniforms:{time:{value:0}},
 vertexShader:`varying vec3 n,eye;varying vec2 tex;void main(){
  vec4 local=vec4(position,1.);
  vec3 norm=normal;
  #ifdef USE_INSTANCING
  local=instanceMatrix*local;norm=mat3(instanceMatrix)*norm;
  #endif
  n=normalMatrix*norm;tex=uv;
  vec4 mv=modelViewMatrix*local;
  eye=-mv.xyz;gl_Position=projectionMatrix*mv;
 }`,
 fragmentShader:`varying vec3 n,eye;varying vec2 tex;uniform float time;
 void main(){
 vec3 N=normalize(n),V=normalize(eye),R=reflect(-V,N);
 float theta=tex.x*6.2831853;
 float across=cos(tex.y*6.2831853);
 float band=R.y+.17*R.x+.12*sin(4.*R.z+theta);
 float sky=smoothstep(-.27,.03,band);
 vec3 bronze=mix(vec3(.36,.065,.004),vec3(1.,.42,.01),smoothstep(-.24,.2,-band));
 vec3 col=mix(bronze,mix(vec3(1.,.45,.014),vec3(1.,.84,.18),smoothstep(0.,.62,band)),sky);
 col+=vec3(.35,.42,.19)*pow(1.-min(1.,abs(band-.09)),16.);
 float shine=pow(max(0.,dot(R,normalize(vec3(.46,.62,.63)))),14.);
 float sweep=pow(.5+.5*cos(theta*3.-time*2.8),20.);
 col+=vec3(1.,.97,.82)*(1.14*shine+.34*sweep*smoothstep(-.55,.28,N.y));
 // Double chased bevel and fine notches in the rim.
 float rail=abs(abs(across)-.78);
 float etched=(1.-smoothstep(.012,.065,rail))*(1.-smoothstep(.09,.46,fwidth(across)));
 col=mix(col,vec3(.57,.18,.008),.72*etched);
 col+=vec3(.31,.34,.14)*(1.-smoothstep(.06,.25,rail));
 float badge=pow(.5+.5*cos(8.*theta),78.)*(1.-smoothstep(.42,.76,abs(across)));
 col=mix(col,vec3(1.,.92,.52),badge);
 col=mix(vec3(.42,.083,.008),col,smoothstep(.02,.42,dot(N,V)));
 col+=vec3(.96,.37,.01)*pow(1.-max(0.,dot(N,V)),5.);
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`});
 const speedway=createSpeedway(scene,state,ringMat,hero.hand);
 const rings=state.pickups.map((r,i)=>{
  const root=new T.Group(),m=new T.Mesh(ringGeo,ringMat);root.add(m);scene.add(root);
  const glint=new T.Sprite(shiny);root.add(glint);glint.position.set(.52,.55,.14);
  const sh=shadow(r.x-.16,r.z-.11,1.83);
  return {root,m,glint,sh,caught:-1}
 });
 const ball=new T.SphereGeometry(.21,12,9),shotPool=[];
 const colors=[0xff3656,0x12ecff,0xffd530];
 const materials=colors.map(c=>basic(c)),core=basic(0xffffff);
 const haloMats=colors.map(color=>new T.SpriteMaterial({map:blur,color,opacity:.77,depthWrite:false,blending:T.AdditiveBlending}));
 const pad=new T.Group();let jet=state.jetpack;
 pad.position.set(jet.x,jet.y-1.3,jet.z);scene.add(pad);
 const pool=new T.Mesh(new T.CircleGeometry(1.45,40),basic(0x0c346e,{transparent:true,opacity:.77}));
 pool.rotation.x=-PI/2;pad.add(pool);
 const padRim=new T.Mesh(new T.TorusGeometry(1.43,.069,7,48),basic(0x71ffff));padRim.rotation.x=PI/2;pad.add(padRim);
 const glow=new T.Sprite(haloMats[1]);glow.scale.set(4.5,3,1);glow.position.y=1.3;pad.add(glow);
 const cells=[],arrows=new T.Group();pad.add(arrows);
 for(let i=0;i<launchCost;i++){
  const a=2*PI/launchCost;
  const cell=new T.Mesh(new T.RingGeometry(.78,1.25,8,1,a*i+.05,a-.1),basic(0x305791));
  cell.rotation.x=-PI/2;cell.position.y=.03;pad.add(cell);cells.push(cell)
 }
 for(let i=0;i<2;i++)for(const side of [-1,1]){
  const bar=new T.Mesh(new T.BoxGeometry(.82,.22,.14),basic(i?0xffffff:0x3dfaff));
  bar.position.set(.29*side,.63*i,0);bar.rotation.z=-side*.64;arrows.add(bar)
 }
 const pillars=[];
 for(let i=0;i<16;i++){
  const a=i*PI/8,bar=new T.Mesh(new T.CylinderGeometry(.018,.031,.58,4),basic(i%3===0?0xffffff:0x64faff));
  bar.position.set(1.28*cos(a),0,1.28*sin(a));pad.add(bar);pillars.push(bar);
 }
 const goal=rings.at(-1).root;
 const universe=createUniverse(scene,state.pickups.at(-1));
 const finalKey=createKey(scene,state.pickups.at(-1));
 goal.scale.setScalar(2.75);
 const edge=new T.Mesh(new T.TorusGeometry(1.035,.017,6,64),basic(0xfff6a0));goal.add(edge);
 const sparks=new T.Group();goal.add(sparks);
 for(let i=0;i<12;i++){
  const a=i*PI/6,diamond=new T.Mesh(new T.OctahedronGeometry(.059),basic(i%3?0xffdc30:0xe4ffff));
  diamond.position.set(cos(a)*1.06,sin(a)*1.06,0);diamond.scale.y=i%3?1.65:3.3;diamond.rotation.z=a-PI/2;
  sparks.add(diamond)
 }
 const beacon=document.getElementById('beacon');
 function addShot(){
  const body=new T.Mesh(ball,core);scene.add(body);
  const light=new T.Sprite(haloMats[1]);light.scale.set(1.5,1.5,1.5);scene.add(light);
  const trail=new T.Mesh(new T.ConeGeometry(.185,1.14,10).rotateX(-PI/2).translate(0,0,-.56),materials[1]);
  body.add(trail);
  const shell=new T.Mesh(new T.TorusGeometry(.235,.056,6,14),materials[0]);body.add(shell);
  return {body,trail,light,shell}
 }
 const spark=new T.InstancedMesh(new T.OctahedronGeometry(1),basic(0xffffff),256);spark.frustumCulled=false;scene.add(spark);
 const parts=[],transfers=[],mat=new T.Object3D(),tint=new T.Color();
 // Feed each fallen guard's energy back to EVO, curving toward the
 // suit even if he takes off or changes direction during the transfer.
 function drawTransfers(p,t,first){
  for(let i=transfers.length-1;i>=0;i--){
   const a=transfers[i],age=t-a.time;
   if(age>.6){transfers.splice(i,1);continue}
   for(let j=0;j<13&&spark.count<256;j++){
    const u=(age-.011*j)/.46;
    if(u<=0||u>=1)continue;
    const f=u*u*(3-2*u),arc=sin(PI*f);
    mat.position.set(a.x+(p.x-a.x)*f+arc*a.side,a.y+(p.y-a.y)*f+1.1+arc*1.65,a.z+(p.z-a.z)*f);
    if(first&&dist(mat.position,p)<1.45)continue;
    mat.scale.setScalar((1-j/13)*.18);mat.rotation.set(t*6,j,t*3);mat.updateMatrix();
    spark.setMatrixAt(spark.count,mat.matrix);spark.setColorAt(spark.count++,tint.setHex(j<2?0xffffff:j<6?0xffda45:0x37edff))
   }
  }
 }
 function burst(origin,kind,n){
  const col=kind==='pickup'?[0xffc400,0xff7b00,0xfffdc1]:kind==='destroy'?[0xb247ff,0xff9221,0xffffff]:kind==='hurt'?[0xff3961,0xffb555]:kind==='land'?[0xfff4cd,0xc0d67d]:kind==='won'||kind==='power'?[0xffde1b,0x00eeed,0xff3c65,0xffffff]:[0x24faff,0xffffff,0x33adff];
  let big=kind==='won'||kind==='power';
  for(let i=0;i<n;i++){
   let a=Math.random()*6.28,s=(1+Math.random()*4)*(big?1.5:1);
   parts.push({x:origin.x,y:origin.y+(kind==='destroy'?1:0),z:origin.z,vx:s*cos(a),vy:big?Math.random()*8+4:Math.random()*4+.4,vz:s*sin(a),life:1,decay:big?.64:kind==='blast'?4.8:1.7+Math.random(),color:col[i%col.length],size:(big?.135:.091)*(1+Math.random()*.6)})
  }
  if(parts.length>256)parts.splice(0,parts.length-256)
 }
 let elapsed=0,shake=0,snap=true,width=0,H=0,intro=0,outro=0,look=0,boostFov=0,attach=0;
 let pan=0,run=0,roll=0,impact=0,quality=1,slow=0;
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
 const target=document.getElementById('target');
 function resize(){
  width=window.innerWidth;H=window.innerHeight;
  renderer.setPixelRatio(min(window.devicePixelRatio||1,1.85,Math.sqrt(2100000/(width*H)))*quality);
  renderer.setSize(width,H,false);lens.size();cam.aspect=width/H;cam.fov=cam.aspect<1?60:54;cam.updateProjectionMatrix();snap=true
 }
 resize();window.addEventListener('resize',resize);
 const point=v3(),at=v3();
 function direct(p){
  if(state.done||state.rush){beacon.hidden=target.hidden=true;return}
  let next=null,d=100;
  for(const r of state.pickups)if(!r.taken&&(!r.aerial||p.jetpack)&&dist(p,r)<d){next=r;d=dist(p,r)}
  if(state.jetpack.active)next=state.jetpack;
  if(p.jetpack&&!state.done)next=flightTarget(state);
  beacon.hidden=true;
  target.classList.toggle('fuel',state.jetpack.active);
  target.classList.toggle('sky',p.jetpack&&!next?.aerial);
  if(!next||(p.jetpack&&p.flight<.96)){target.hidden=true;return}
  point.set(next.x,next.y,next.z).project(cam);
  if(point.z>=-1&&point.z<1&&Math.abs(point.x)<.91&&point.y>-.83&&point.y<.8){
   target.hidden=true;
   if(state.jetpack.active&&point.y<.52){
    point.set(next.x,next.y+1.45,next.z).project(cam);
    beacon.hidden=false;beacon.style.left=clamp((1+point.x)*width*.5,54,width-54)+'px';
    beacon.style.top=(1-point.y)*H*.5+'px'
   }
   return
  }
  let x=next.x-p.x,z=next.z-p.z;
  if(view.first&&!p.jetpack)[x,z]=view.relative(x,z);
  const s=min((width*.41)/Math.abs(x||.001),(H*.31)/Math.abs(z||.001));
  target.hidden=false;target.style.transform='translate('+(width*.5+s*x-21)+'px,'+(H*.54+s*z-21)+'px) rotate('+Math.atan2(z,x)+'rad)'
 }
 function draw(dt){
  elapsed+=dt;const t=elapsed,p=state.player,win=state.done==='won';
  const first=view.first&&!win;
  if(p.jetpack)view.flightPitch(state,dt);
  // Only reduce internal pixel count after sustained slow frames. HUD and
  // touch targets retain their native resolution on older tablets.
  if(dt>0&&elapsed>1.6&&quality>.7){
   slow=max(0,slow+(dt>.029?dt:-dt*.8));
   if(slow>1.65){quality*=.815;slow=0;resize()}
  }
  if(window.innerWidth!==width||H!==window.innerHeight)resize();
  const jump=p.jetpack?0:p.h;
  const takeoff=T.MathUtils.smoothstep(p.flight,0,1.28);
  intro=clamp(intro+dt*((p.move>.05||p.air||p.cool) ? 1.85 : .74));
  if(win)outro+=dt;
  // Carry the approach through the center of the hoop before EVO turns to cheer.
  const end=state.pickups.at(-1);
  const crossing=win&&!reduced.matches&&outro<.39;
  const glide=win&&!reduced.matches?1.88*(1-(1-clamp(outro/.61))**2):0;
  const x=p.x+(end.x-p.x)*glide,z=p.z+(end.z-p.z)*glide;
  const final=state.stage===notes.length-1,turnAt=final?1.96:.69;
  const cheer=win&&outro>turnAt;
  goal.scale.setScalar(2.75*(1+.43*T.MathUtils.smoothstep(outro,.21,.39)));
  const reveal=reduced.matches?0:1-T.MathUtils.smoothstep(intro,.06,1);
  const finish=reduced.matches?0:T.MathUtils.smoothstep(outro,1.78,3.15);
  const approach=win?T.MathUtils.smoothstep(outro,0,.74)*(1-T.MathUtils.smoothstep(outro,1.7,2.58)):0;
  hero.root.position.set(x-approach*.48,p.y-approach*.37,z);
  hero.root.rotation.order='YXZ';
  hero.root.rotation.y=cheer?Math.atan2(sin(p.angle),cos(p.angle))*Math.exp(-max(0,outro-turnAt)*7):p.angle;
  hero.root.rotation.x=cheer?0:p.pitch;
  hero.root.rotation.z=cheer?0:p.bank;
  const riding=!!state.rush;
  pack.root.visible=p.equipped&&!riding;
  if(pack.root.visible){
   attach=clamp(attach+dt*3.7);
   pack.root.scale.setScalar(512*(reduced.matches?1:1-(1-attach)**3+.12*sin(PI*attach)));
   pack.update(t,cheer?.48:p.thrust);
  }
  prop.root.visible=!p.equipped&&!riding;
  if(prop.root.visible){
   const starter=state.pickups[0];
   prop.root.position.set(starter.x,starter.y+.145*sin(t*3),starter.z);
   prop.root.rotation.set(-.24,PI+.42*sin(t*2),.07*cos(t*3));prop.update(t,.14);
  }
  pad.visible=!p.jetpack||p.flight<1.5;
  if(pad.visible){
   const lit=state.jetpack.active||p.jetpack;
   padRim.material.color.setHex(lit?0x71ffff:0x4675b0);
   for(const [i,cell] of cells.entries())cell.material.color.setHex(i<state.points?0x45faff:0x305791);
   glow.visible=arrows.visible=lit;
   arrows.position.y=1.25+.21*sin(t*4);arrows.rotation.y=Math.atan2(p.x-jet.x,p.z+10-jet.z);
   for(let i=0;i<pillars.length;i++){
    const u=(t*.46+i*.382)%1;
    pillars[i].visible=lit;
    pillars[i].position.y=.21+u*3.15;pillars[i].scale.y=.15+sin(u*PI)*.85;
   }
  }
  sparks.rotation.z=t*.68;
  const ready=p.move<.02&&!p.air&&!p.cool&&!p.slash&&!state.points;
  const seal=helmet.step(state,dt,reduced.matches);
  const pose={...p,dt,seal,riding,reduced:reduced.matches,move:cheer?0:p.move,air:!cheer&&p.air,attack:p.cool>0&&!win?1-p.cool/p.period:0,hurt:p.hurt*2,victory:cheer,menu:!win&&ready};
  hero.update(t,pose);
  if(angel){
   wings.root.visible=!riding;
   if(!riding)wings.update(t,pose);
   const side=(first||cam.aspect<.96)&&!document.body.classList.contains('lefty')?-1:1;
   const leader=win?{...p,x:hero.root.position.x,y:hero.root.position.y,z:hero.root.position.z,vx:0,vz:0}:p;
   const pet=follower.step(t,dt,leader,cheer,reduced.matches,side,first?{yaw:view.yaw,aspect:cam.aspect}:null);
   cat.root.position.set(pet.x,pet.y+pet.lift,pet.z);
   cat.root.rotation.set(0,pet.angle,0);
   cat.update(t,{dt,move:pet.move,flight:pet.flight,victory:cheer,reduced:reduced.matches});
   catShade.visible=!state.rush&&!p.jetpack&&p.h<3;
   if(catShade.visible)catShade.move(pet.x,pet.z,1.16-pet.lift*.86)
  }
  const lit=win&&!reduced.matches?T.MathUtils.lerp(previousLight,campaign.earned,T.MathUtils.smoothstep(outro,.06,.67)):campaign.earned;
  sword.equip(t,p,!!state.done,lit,riding);
  shadowHero.visible=!state.rush&&hypot(x,z)<25.8&&p.h<5;
  if(shadowHero.visible)shadowHero.move(x,z,max(.95,1.88-p.h*.26));
  castShadow(p,quality,riding);
  ringMat.uniforms.time.value=reduced.matches?0:t;
  detail.draw(dt,t,p,reduced.matches);
  shield(t,p,win||first,reduced.matches);
  for(let i=0;i<aliens.length;i++){
   const e=state.aliens[i],o=aliens[i];o.shade.visible=e.hp>0&&!e.flying;o.root.visible=e.dead<1;
   if(e.dead>=1)continue;
   o.root.position.set(e.x,e.y,e.z);o.root.rotation.set(0,e.angle,0);o.update(t,e);if(o.shade.visible)o.shade.move(e.x,e.z);
  }
  speedway.draw(t,hero.root,angel?cat.root:null,aliens,reduced.matches);
  slipstream(t,dt,state,reduced.matches);
  for(let i=0;i<rings.length;i++){
   const r=state.pickups[i],o=rings[i];
   if(!first&&r.taken&&!r.aerial&&o.caught>=0&&t-o.caught<.245){
    const k=clamp((t-o.caught)/.245),pull=1-(1-k)**2;
    o.root.visible=true;o.sh.visible=false;
    o.root.position.set(r.x+(p.x-r.x)*pull,r.y+(p.y+1.18-r.y)*pull+.56*sin(PI*k),r.z+(p.z-r.z)*pull);
    o.root.rotation.y=.17+PI*k;o.root.scale.setScalar(1-pull*.99);
    o.glint.scale.setScalar(.68+1.24*k);
    continue;
   }
   o.root.visible=r.aerial?p.jetpack&&state.passed>=state.gates.length-2&&(!r.taken||crossing):!r.taken&&(!r.inSky||p.z-r.z<36);
   o.sh.visible=o.root.visible&&!r.aerial&&!r.inSky;
   if(!o.root.visible)continue;
   o.root.position.set(r.x,r.y+.115*sin(t*2.54+i),r.z);
   o.root.rotation.x=-.19;o.root.rotation.y=sin(t*2.03+i*.87)*(r.aerial?.09:r.inSky?.27:.59);
   const shine=max(0,sin(t*3.47+i*1.7))**6;
   o.glint.scale.setScalar(.15+.94*shine);
  }
  while(shotPool.length<state.shots.length)shotPool.push(addShot());
  for(let i=0;i<shotPool.length;i++){
   const s=state.done?null:state.shots[i],o=shotPool[i];o.body.visible=o.light.visible=!!s;if(!s)continue;
   // Grow a shot into view beyond the gauntlets. The trail extends
   // behind the projectile and would otherwise pass through the lens.
   const size=first?clamp((dist(s,p)-.6)/2.8):1;
   if(!size){o.body.visible=o.light.visible=false;continue}
   o.light.scale.setScalar(1.5*size);
   const c=s.strong?2:s.friend?1:0;
   o.light.material=haloMats[c];o.body.position.set(s.x,s.y,s.z);o.light.position.copy(o.body.position);
   o.trail.material=o.shell.material=materials[c];o.body.scale.setScalar(size*(s.strong?1.65:s.friend?1.02:1.34));
   o.body.lookAt(s.x+s.vx,s.y+s.vy,s.z+s.vz)
  }
  spark.count=0;
  for(let i=parts.length-1;i>=0;i--){
   const v=parts[i];v.life-=dt*v.decay;if(v.life<=0){parts.splice(i,1);continue}
   v.x+=dt*v.vx;v.y+=v.vy*dt;v.z+=dt*v.vz;v.vy-=dt*12;
   if(first&&dist(v,p)<1.25)continue;
   mat.position.set(v.x,v.y,v.z);mat.rotation.set(v.y,t*6,v.x);mat.scale.setScalar(v.life*v.size);mat.scale.y*=1.8;mat.updateMatrix();
   spark.setMatrixAt(spark.count,mat.matrix);spark.setColorAt(spark.count++,tint.setHex(v.color))
  }
  drawTransfers(p,t,first);
  spark.instanceMatrix.needsUpdate=true;if(spark.instanceColor)spark.instanceColor.needsUpdate=true;
  const scale=cam.aspect<.92?1.07:1;
  shake=reduced.matches?0:shake*Math.exp(-10*dt);
  const motion=reduced.matches?0:1,live=win?0:1;
  const smooth=snap?1:1-Math.exp(-dt*10);
  at.lerp(point.set(x+live*p.vx*.093,p.y-jump*.685,z+live*p.vz*.097),smooth);snap=false;
  const zoom=reveal+finish*.93;
  const follow=1-Math.exp(-dt*5.4);
  look+=(clamp(p.vz/7.65,-.5,1)*live-look)*follow;
  pan+=(clamp(p.vx/8,-1,1)*live-pan)*follow;
  run+=(p.move*live-run)*follow;
  roll+=((p.jetpack?-.079*p.bank:.017*pan)*motion*live-roll)*smooth;
  impact=max(0,impact-3.6*dt);
  const high=takeoff*(1-finish);
  const rush=motion*live*clamp((p.boost>0?.82:0)+p.surge*.84+max(0,p.vy)*.035);
  const acceleration=state.rush?min(1,state.rush.speed/36):0;
  boostFov+=(rush*6+motion*run*1.7+acceleration*(first?7:14)-boostFov)*smooth;
  const wantedFov=(first?clamp(90-19*(cam.aspect-.5),70,93):cam.aspect<1?59:52)+boostFov;
  if(Math.abs(wantedFov-cam.fov)>.01){cam.fov=wantedFov;cam.updateProjectionMatrix()}
  if(first){
   const step=motion*run*(p.air?0:1);
   const eye=1.57-.11*takeoff+.024*step*cos(2*p.stride)-.073*motion*sin(p.land*PI);
   cam.position.set(x,p.y+eye+.22*shake*cos(t*124),z);
   cam.rotation.set(view.pitch,-view.yaw,p.jetpack?roll*.58:.004*step*sin(p.stride),'YXZ')
  }else{
   const dip=motion*(.14*sin(p.land*PI)+.018*run*cos(2*p.stride)*(1-takeoff));
   const orbit=motion*(reveal*(.67+.8*sin(PI*reveal))-sin(PI*finish)*1.46);
   cam.position.set(at.x+sin(t*139)*shake+orbit-pan*motion*.46,
    at.y+(6.35-3.79*zoom-1.91*high+look*.58*(1-high))*scale+cos(t*124)*shake-dip,
    at.z+(9.45-4.6*zoom-.82*high+.42*run)*scale);
   cam.lookAt(at.x+pan*(.68+.32*high),at.y+1.51-.29*zoom,at.z-(3.45+1.55*high-look*3.22)*(1-zoom));
   cam.rotateZ(roll);
   if(win){
    const k=reduced.matches?1:T.MathUtils.smoothstep(outro,.06,.73);
    const distance=cam.aspect<.95?15:12.4;
    cam.position.lerp(point.set(end.x+motion*.63*sin(outro*1.28),end.y+1.3,end.z-6+distance-finish*.87),k);
    cam.lookAt(end.x,end.y+.32-.43*finish,end.z-6);
   }
  }
  const wide=state.rush&&rushCamera(cam,state,first,reduced.matches);
  // Ease closer during assembly on the straight, without changing the
  // rider's velocity, course, or the player's first-person aiming axes.
  if(state.rush&&!first&&!wide&&seal>0&&seal<1&&!reduced.matches){
   const focus=sin(PI*seal)**2;
   point.set(p.x,p.y+1.42,p.z);
   cam.position.lerp(point,.31*focus);
   const aimed=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(cam.position,point,cam.up));
   cam.quaternion.slerp(aimed,focus*.87)
  }
  const strike=sword.closeUp(cam,p,!!state.done,reduced.matches,first&&!wide&&!riding,t);
  if(riding&&first&&!wide){
   hero.root.visible=false;
   speedway.cockpit(cam,reduced.matches)
  }
  if(angel){
   cat.root.visible=strike<.35&&(!first||cat.root.position.distanceTo(cam.position)>1.2);
   if(!cat.root.visible)catShade.visible=false
  }
  cam.updateMatrixWorld();
  finalKey(final?outro:0,reduced.matches);
  universe(t,p.jetpack&&p.z< -49?campaign.earned:-1,final?T.MathUtils.smoothstep(outro,.9,2.24):0,reduced.matches);
  course(t,reduced.matches);lighthouse(t,state,0);shockwave(t,state,reduced.matches);
  skies(t,p,reduced.matches,terrain,first?view.yaw:null,!!state.rush);vista(t,p,reduced.matches);ground(t,p,reduced.matches);direct(p);
  if(strike>.48)target.hidden=true;
  lens.draw(scene,first&&!wide?1:cam.position.distanceTo(point.set(x,p.y+1,z)),clamp(boostFov/6+1.6*strike*(1-strike)),high,impact*motion)
 }
 // Render an enlarged view of the actual sword on demand. Reuse the
 // game's WebGL context so phones don't need a second graphics buffer.
 function inspect(canvas,reverse,count=campaign.earned){
  sword.blade.userData.update(elapsed,0,count);
  const camera=new T.OrthographicCamera(-1.12,1.12,.405,-.405,.1,10);
  camera.position.z=4;
  const gallery=new T.Scene(),model=sword.blade.clone();
  gallery.background=new T.Color(0x061633);
  model.rotation.set(0,reverse?PI:0,-PI/2,'ZYX');model.position.x=-.74;
  gallery.add(model);
  // Give each engraving enough pixels even if gameplay has lowered
  // resolution to maintain speed. Keep the paused frame untouched.
  try{renderIcon(canvas,gallery,camera,false)}
  finally{sword.blade.userData.update(elapsed,0,campaign.earned)}
 }
 // Reuse the actual gold bike instead of loading a second thumbnail asset.
 function bikeIcon(canvas){
  const gallery=new T.Scene(),model=speedway.model.clone();
  model.visible=true;model.position.set(0,0,0);model.rotation.set(0,1.05,0);
  gallery.add(model);
  const camera=new T.OrthographicCamera(-1.34,1.34,.88,-.88,.1,20);
  camera.position.set(0,1.78,7);camera.lookAt(0,.7,0);
  renderIcon(canvas,gallery,camera,true)
 }
 function renderIcon(canvas,gallery,camera,alpha){
  const image=surface(canvas,alpha),previous=renderer.getRenderTarget();
  const clear=renderer.getClearAlpha();
  const frame=new T.WebGLRenderTarget(image.w,image.h,{
   colorSpace:T.SRGBColorSpace,samples:min(4,renderer.capabilities.maxSamples)
  });
  try{
   if(alpha)renderer.setClearAlpha(0);
   renderer.setRenderTarget(frame);renderer.render(gallery,camera);
   renderer.readRenderTargetPixels(frame,0,0,image.w,image.h,image.pixels);
   image.present()
  }finally{
   renderer.setRenderTarget(previous);renderer.setClearAlpha(clear);frame.dispose();
  }
 }
 // A small, short-lived pitch label also gives feedback with sound off.
 function showPitch(alien,label){
  point.set(alien.x,alien.y+1.86,alien.z).project(cam);
  if(point.z>1||point.z< -1||Math.abs(point.x)>.99||Math.abs(point.y)>.95)return;
  const badge=document.createElement('span');
  badge.className='alienTone';
  badge.textContent='♪ '+label;
  badge.style.left=clamp((point.x+1)*width*.5,34,width-34)+'px';
  badge.style.top=clamp((1-point.y)*H*.5,64,H-30)+'px';
  document.getElementById('gameui').append(badge);
  badge.animate([{opacity:0},{opacity:1,offset:.09},{opacity:1,offset:.63},
    {opacity:0,translate:reduced.matches?'0':'0 -32px'}],{duration:810}).onfinish=()=>badge.remove()
 }
 let fitting;
 return {draw,inspect,bikeIcon,showPitch,get seal(){return helmet.progress},
  setLook,
  preview(canvas,look,angle,t,dt,view,wave){
   fitting??=createFitting(renderer,campaign,reduced);
   fitting.preview(canvas,look,angle,t,dt,view,wave)
  },
  endPreview(){fitting?.endPreview()},
  reset(recovered=false){
   helmet.reset(state,recovered);
   document.querySelectorAll('.alienTone').forEach(b=>b.remove());
   if(terrain!==layout.stage){
    ground.dispose();terrain=layout.stage;ground=createGround(scene,layout);setLight();
    rings.forEach((o,i)=>{const r=state.pickups[i];o.sh.move(r.x-.16,r.z-.11)})
   }
   jet=state.jetpack;pad.position.set(jet.x,jet.y-1.3,jet.z);
   previousLight=campaign.earned;
   follower.reset();
   detail.reset();
   for(const o of rings){o.caught=-1;o.root.scale.setScalar(1)}
   transfers.length=parts.length=0;shake=intro=outro=look=boostFov=attach=pan=run=roll=impact=0;snap=true;
   if(recovered)intro=attach=1
  },event(kind,origin){
   if(kind==='rush'||kind==='return'){
    snap=true;pan=look=roll=0;intro=1;follower.reset();
    transfers.length=parts.length=0
   }
   if(angel&&(kind==='pickup'||kind==='charged'))follower.cheer();
   if(kind==='note')previousLight=campaign.earned;
   if(!reduced.matches){
    detail.event(kind,origin);
    if(kind==='pickup'&&!origin.aerial)rings[origin.i].caught=elapsed
   }
   if(kind==='pickup'||kind==='gate')impact=.47;
   if(kind==='super'||kind==='jetpack')impact=1;
   if(kind==='slice')impact=.85;
   if(kind==='gate'){
    for(let j=0;j<16;j++){
     const a=j*PI/8;
     burst({x:origin.x+2.86*cos(a),y:origin.y+2.86*sin(a),z:origin.z},kind,2)
    }
   }
   if(kind==='hurt')shake=.18;
   if(kind==='destroy'){
    shake=.105;
    if(!reduced.matches)transfers.push({x:origin.x,y:origin.y,z:origin.z,time:elapsed,side:origin.id%2?1.4:-1.4})
   }
   if(kind==='super')shake=.28;
   const n={bonus:9,rush:46,won:22,blast:6,pickup:24,power:65,ready:36,jetpack:55,jetjump:22,equip:17,charged:29,super:68,boost:13,hit:12,destroy:33,land:8,hurt:15}[kind]||0;
   if(n)burst(origin,kind==='bonus'?'pickup':kind,kind==='pickup'&&origin.aerial?4:n);
 }}
}
