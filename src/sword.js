import * as T from 'three';
import {createBlade} from './blade.js';

const {sin,cos,PI,min,max}=Math;
const {smoothstep:smooth,lerp}=T.MathUtils;
const v=(...xyz)=>new T.Vector3(...xyz);

// One curved ribbon follows the cutting edge. The bright, narrow line and
// the translucent wake are shaded together, with no particles per frame.
function makeWake(){
 const g=new T.PlaneGeometry(1,1,22,1);
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  uniforms:{fade:{value:1}},
  vertexShader:`
   varying vec2 st;
   void main(){
    st=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec2 st;
   uniform float fade;
   void main(){
    float a=st.x, b=st.y;
    float edge=smoothstep(.86,.98,b);
    float line=1.-smoothstep(.0,.016,abs(b-.85+.07*sin(a*3.14)));
    float white=max(line,edge);
    vec3 c=mix(vec3(.10,.18,1.),vec3(.04,.95,1.),b);
    c=mix(c,vec3(.94,1.,1.),white);
    float alpha=fade*smoothstep(.0,.82,a)*(.58*b*b+.71*white+.06);
    gl_FragColor=vec4(c,min(alpha,.97));
    #include <colorspace_fragment>
   }`
 });
 const o=new T.Mesh(g,mat);o.frustumCulled=false;o.renderOrder=5;
 return o
}
export function createSword(scene,hero){
 const blade=createBlade();
 const mount=new T.Group();
 hero.root.add(mount);mount.add(blade);
 const hand=hero.hand;
 // The close camera uses the same glove geometry, enamel and lit runes.
 // Keep this rig independent of the third-person head and its silhouette.
 const pov=new T.Group(),glove=hand.clone(),edge=blade.clone();
 const sleeve=new T.Mesh(new T.CylinderGeometry(.105,.156,.78,12),new T.MeshStandardMaterial({color:0x191b36,metalness:.4}));
 const guard=hand.clone();
 scene.add(pov);pov.add(glove,edge,sleeve,guard);
 const arc=makeWake();scene.add(arc);
 const viewArc=makeWake();pov.add(viewArc);
 const grip=v(),tip=v(),side=v(),dir=v(),face=v(),basis=new T.Matrix4();
 const down=v(0,-1,0),out=v(0,0,1),wrist=v(0,-145,8);
 const rest=v(),held=v(),q0=new T.Quaternion(),q1=q0.clone(),inv=q0.clone();
 const target=v(),camEye=v(),look=v(),tangent=v(),toward=v();
 function equip(t,p,win,tuned){
  const age=.42-p.slash,cut=2*smooth(age,.074,.246)-1;
  const draw=win?0:smooth(age,.005,.077)*smooth(p.slash,.005,.118);
  mount.visible=true;hero.root.visible=true;pov.visible=false;
  blade.userData.update(t,draw,tuned);
  // Mount just outside the jetpack while leaving the thrusters clear.
  rest.set(-294,275,p.equipped?-296:-157);
  hero.chest.localToWorld(rest);hero.root.worldToLocal(rest);
  inv.copy(hero.root.quaternion).invert();
  hero.chest.getWorldQuaternion(q0).premultiply(inv);
  q0.multiply(q1.setFromAxisAngle(out,-2.14));
  mount.position.copy(rest);mount.quaternion.copy(q0);
  mount.scale.setScalar(.91+.09*draw);
  if(draw){
   held.copy(wrist);hand.localToWorld(held);hero.root.worldToLocal(held);
   mount.position.lerp(held,draw);
   const lift=sin(draw*PI);
   mount.position.x-=.54*lift;mount.position.y+=.4*lift;
   const theta=-1.56*cut*p.slashDir;
   dir.set(sin(theta),.14-.41*cut,cos(theta)).normalize();
   side.set(cos(theta),0,-sin(theta));
   face.crossVectors(side,dir);
   q1.setFromRotationMatrix(basis.makeBasis(side,dir,face));
   mount.quaternion.slerp(q1,draw)
  }
  arc.visible=draw>0&&age>.07&&age<.35;
  if(!arc.visible)return;
  arc.rotation.y=p.slashAngle;
  arc.position.set(p.x,p.y+1.17,p.z);
  const pos=arc.geometry.attributes.position;
  for(let i=0;i<=22;i++){
   const a=i/22,u=smooth(age-.11*(1-a),.074,.246);
   const theta=(1-2*u)*p.slashDir*1.57;
   const r=2.46+1.85*smooth(age,.11,.33),y=.59-u*.95;
   pos.setXYZ(i,r*sin(theta),y,r*cos(theta));
   pos.setXYZ(i+23,1.03*sin(theta),.5*y,1.03*cos(theta))
  }
  pos.needsUpdate=true;
  arc.material.uniforms.fade.value=smooth(age,.07,.13)*smooth(p.slash,.07,.18);
 }
 function viewPose(u,s,sx,sy){
  const phase=2*smooth(u,.073,.247)-1;
  const cross=s*phase,hit=1-phase*phase;
  grip.set((.25+.48*cross)*sx,(-.63+.18*hit-.09*phase)*sy,-.73-.17*hit);
  tip.set((1.98*cross-.4)*sx,(1.13-.46*phase)*sy,-1.49-.79*hit);
  dir.subVectors(tip,grip).normalize();
  tip.copy(grip).addScaledVector(dir,1.59)
 }
 function fists(cam,p,t,reduced){
  // Place the actual gauntlets in screen-relative positions so both fit
  // in portrait, and keep their shared armor and charge materials live.
  const h=.73*Math.tan(cam.fov*PI/360),w=h*cam.aspect;
  const size=min(1.1,h/.57,w/.65)/520;
  for(const sign of [-1,1]){
   const arm=sign>0?glove:guard;
   const swing=reduced?0:.055*sign*p.move*sin(p.stride)+.013*sin(t*3);
   const punch=reduced?0:max(sign>0&&p.cool?sin(PI*p.cool/p.period):0,p.surge>.2?sin(PI*(p.surge-.2)/.75):0);
   grip.set(sign*w*(.48-.25*punch+swing),h*(-.70+.24*punch+swing),-.73-.16*punch);
   dir.set(-sign*w*.47,h*.61,-.42-.4*punch).normalize();
   arm.quaternion.setFromUnitVectors(down,dir);
   arm.rotateY(sign*.48);
   arm.scale.set(sign*size,size,size);
   arm.position.copy(wrist).multiplyScalar(-size).applyQuaternion(arm.quaternion).add(grip)
  }
 }
 function closeUp(cam,p,win,reduced,first=false,t=0){
  const age=.42-p.slash;
  const push=win||reduced?0:smooth(age,0,.117)*smooth(p.slash,0,.148);
  const near=push>.9;
  // Keep both thumbs live throughout. Only the lens and view model change.
  pov.visible=near;hero.root.visible=!near;
  edge.visible=viewArc.visible=sleeve.visible=true;
  guard.visible=false;
  if(first){
   hero.root.visible=arc.visible=false;pov.visible=true;
   pov.position.copy(cam.position);pov.quaternion.copy(cam.quaternion);
   pov.scale.setScalar(.55);
   if(!p.slash){
    edge.visible=viewArc.visible=sleeve.visible=false;
    guard.visible=true;fists(cam,p,t,reduced);
    return 0
   }
  }else{
   if(!push)return 0;
   const enemy=p.slashTarget;
   toward.set(sin(p.slashAngle),0,cos(p.slashAngle));
   tangent.set(-toward.z,0,toward.x);
   const d=enemy?max(1.68,(enemy.x-p.x)*toward.x+(enemy.z-p.z)*toward.z):4.5;
   const height=enemy?T.MathUtils.clamp(enemy.y-p.y,-1.65,1.65):0;
   camEye.set(p.x,p.y+1.68,p.z).addScaledVector(toward,-.32+.34*push);
   camEye.addScaledVector(tangent,.12+1.09*sin(push*PI));
   target.set(p.x,p.y+1.05+height,p.z).addScaledVector(toward,d);
   cam.getWorldDirection(look).multiplyScalar(10).add(cam.position);
   cam.position.lerp(camEye,push);
   cam.lookAt(look.lerp(target,push));
   cam.rotateZ(.067*p.slashDir*push*cos(PI*smooth(age,.08,.24)));
   cam.fov=lerp(cam.fov,cam.aspect<.9?84:68,push);
   cam.updateProjectionMatrix();
   if(!near)return push;
   pov.position.copy(cam.position);pov.quaternion.copy(cam.quaternion);
  }
  const sy=.73*Math.tan(cam.fov*PI/360),sx=min(.72,sy*cam.aspect);
  const pos=viewArc.geometry.attributes.position;
  for(let i=0;i<=22;i++){
   const u=age-.11*(1-i/22);
   viewPose(u,p.slashDir,sx,sy);
   pos.setXYZ(i,tip.x,tip.y,tip.z);
   pos.setXYZ(i+23,grip.x,grip.y,grip.z)
  }
  pos.needsUpdate=true;viewArc.material.uniforms.fade.value=smooth(p.slash,.12,.2)*.84;
  edge.position.copy(grip);
  side.crossVectors(dir,out).normalize();face.crossVectors(side,dir);
  edge.quaternion.setFromRotationMatrix(basis.makeBasis(side,dir,face));
  edge.rotateY(.24*p.slashDir);edge.scale.setScalar(.89);
  // Map the knuckles to the hilt, aiming the forearm out of the lower
  // corner. Compact the view model so an approaching alien can't clip it.
  dir.set(grip.x-sx*.88,grip.y+sy*1.22,grip.z+.30).normalize();
  glove.quaternion.setFromUnitVectors(down,dir);
  glove.scale.setScalar(1/475);
  glove.position.copy(wrist).multiplyScalar(-1/475).applyQuaternion(glove.quaternion).add(grip);
  sleeve.position.copy(glove.position).addScaledVector(dir,-.34);
  sleeve.quaternion.setFromUnitVectors(down,dir).multiply(q0.setFromAxisAngle(out,PI));
  pov.scale.setScalar(.55);
  return first?1:push
 }
 // On the title card the blade is already drawn. Tilt it toward the
 // camera while keeping its flat visible and the hilt in the glove.
 function present(t,tuned){
  pov.visible=arc.visible=false;
  grip.copy(wrist);hand.localToWorld(grip);hero.root.worldToLocal(grip);
  mount.position.copy(grip);
  dir.set(-.465,-.66,.55).normalize();
  side.crossVectors(dir,out).normalize();face.crossVectors(side,dir);
  hero.root.getWorldQuaternion(inv).invert();
  mount.quaternion.setFromRotationMatrix(basis.makeBasis(side,dir,face)).premultiply(inv);
  mount.scale.setScalar(.91);
  blade.userData.update(t,.32,tuned)
 }
 return {equip,closeUp,blade,present}
}
