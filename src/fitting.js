import * as T from 'three';
import {createHero} from './hero.js';
import {createSword} from './sword.js';
import {createWings} from './wings.js';
import {createCharlie} from './charlie.js';
import {atmosphereNoise} from './sky.js';
import {poster} from './poster.js';
import {createLens} from './lens.js';

// An isolated display stand. The hero's shell, face and blade use their
// regular game shaders, with no camera blur, charge effects or jetpack.
function studio(scene,uniforms){
 const backdrop=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms,depthWrite:false,depthTest:false,
  vertexShader:`
   varying vec2 st;
   void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}
  `,
  fragmentShader:`
   uniform float aspect,time,angel;
   varying vec2 st;
   ${poster}
   void main(){
    vec2 p=(st-.5)*vec2(aspect,1.);
    float r=length(p);
    vec3 c=mix(vec3(.002,.006,.032),vec3(.008,.093,.32),exp(-6.6*r*r));
    c+=vec3(.006,.17,.3)*exp(-22.*dot(p,p));
    // A warm light over the shoulders and a cooler reflection near the dais.
    if(angel>.5){
     vec2 h=p-vec2(.07,.095);
     c=mix(c,vec3(.023,.007,.078)+vec3(.128,.049,.29)*exp(-7.*r*r)
       +vec3(.18,.074,.04)*exp(-21.*dot(h,h)),smoothstep(-.45,.16,p.y));
    }
    // Two faint arcs frame the model without competing with the silhouette.
    float a=atan(p.y,p.x);
    float line=abs(r-.363);
    float arc=1.-smoothstep(.0004,.0009+fwidth(r),line);
    arc*=smoothstep(.07,.28,abs(p.x))*(.5+.5*cos(4.*a+time*.21));
    c+=mix(vec3(.01,.12,.18),vec3(.5,.22,.09),angel*smoothstep(-.18,.24,p.y))*arc;
    vec2 grid=p*16.;
    vec2 cell=floor(grid);
    float seed=fract(sin(dot(cell,vec2(13.7,91.)))*4347.8);
    vec2 offset=fract(grid)-(.11+.78*fract(seed*vec2(25.,7.)));
    float dust=exp(-680.*dot(offset,offset))*smoothstep(.6,.85,seed);
    c+=mix(vec3(.23,.7,.95),vec3(1.,.68,.38),angel*seed)*dust*(.48+.3*sin(time*1.8+seed*70.));
    vec2 pool=vec2(p.x*2.7,(p.y+.414)*18.);
    c+=vec3(.005,.175,.42)*exp(-dot(pool,pool));
    if(framing.z>0.)c=coverArt(st,aspect);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`
 }));
 backdrop.frustumCulled=false;backdrop.renderOrder=-2;scene.add(backdrop);
 const pad=new T.Mesh(new T.CylinderGeometry(.94,.90,.046,112),new T.ShaderMaterial({
  uniforms,
  vertexShader:`
   varying vec3 pos;
   varying float top;
   void main(){
    pos=position;top=normal.y;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   uniform float time,yaw,angel,kitty;
   varying vec3 pos;
   varying float top;
   void main(){
    vec2 p=pos.xz;
    float r=length(p),a=atan(p.y,p.x);
    float shine=pow(.5+.5*cos(4.*a-time*.55),10.);
    vec3 cyan=mix(vec3(.035,.65,.95),vec3(1.,.48,.18),angel*(.56+.44*cos(2.*a-.22*time)));
    vec3 c=vec3(.006,.018,.072)+vec3(.008,.15,.36)*pow(r,4.);
    if(top>.5){
     vec2 world=p*vec2(1.+.24*angel*(1.-kitty),1.);
     float shade=1.;
     if(kitty<.5){
      vec2 local=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw))*(world+vec2(.13*angel,0.));
      vec2 d=vec2(abs(local.x)-.225,local.y-.046-.034*sign(local.x))*vec2(5.,3.8);
      shade-=.88*exp(-dot(d,d));
     }
     if(angel>.5){
      // Fit a contact shadow to each paw, even when Charlie turns in close-up.
      float turn=mix(-.25,yaw,kitty);
      vec2 at=world-vec2(.68,.34)*(1.-kitty);
      vec2 q=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*at/mix(1.03,2.64,kitty);
      vec2 body=q*vec2(4.6,3.);
      vec2 foot=(abs(q)-vec2(.112,.2))*vec2(12.,10.);
      shade*=(1.-.65*exp(-dot(body,body)))*(1.-.82*exp(-dot(foot,foot)));
     }
     float rail=abs(r-.735);
     c+=cyan*.43*(1.-smoothstep(.004,.01+fwidth(r),rail));
     float sector=smoothstep(.14,.2,abs(cos(6.*a)));
     float track=1.-smoothstep(.018,.025+fwidth(r),abs(r-.863));
     c+=cyan*sector*track*(.58+.48*shine);
     c+=vec3(.42,.63,.89)*smoothstep(.919,.94,r);
     c*=shade;
    }else{
     c=vec3(.004,.025,.095)+cyan*(.09+.35*shine);
     c+=cyan*.83*smoothstep(.008,.022,pos.y);
    }
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`
 }));
 pad.position.y=-.026;scene.add(pad);
 return {pad}
}

// WebGL and Canvas2D number rows in opposite directions. Reuse the same
// pixel storage, including row views, for the entire time the panel is open.
export function surface(canvas,alpha=false){
 const {width:w,height:h}=canvas,ctx=canvas.getContext('2d',{alpha});
 const image=ctx.createImageData(w,h),pixels=new Uint8Array(image.data.buffer);
 const stride=4*w,tmp=new Uint8Array(stride);
 const rows=Array.from({length:h},(_,i)=>pixels.subarray(i*stride,(i+1)*stride));
 return {canvas,w,h,pixels,present(){
  for(let i=0,j=h-1;i<j;i++,j--){
   tmp.set(rows[i]);rows[i].set(rows[j]);rows[j].set(tmp)
  }
  ctx.putImageData(image,0,0)
 }}
}

export function createFitting(renderer,campaign,reduced){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(16.65,1,.1,30);
 camera.position.set(0,1.68,10);camera.lookAt(0,1.185,0);
 const model=createHero();scene.add(model.root);
 const sword=createSword(scene,model);
 const idle={slash:0,equipped:false};
 const uniforms={framing:{value:new T.Vector3()},brush:{value:atmosphereNoise()},time:{value:0},aspect:{value:1},yaw:{value:0},angel:{value:0},kitty:{value:0}};
 const {pad}=studio(scene,uniforms);
 const wings=createWings(model),cat=createCharlie();
 scene.add(cat.root);
 const lens=createLens(renderer,camera,true);
 const target=new T.WebGLRenderTarget(1,1,{depthBuffer:false,colorSpace:T.SRGBColorSpace});
 let output;
 function preview(canvas,look,angle,t,dt,view,wave){
  const w=canvas.width,h=canvas.height;
  if(!w||!h)return;
  const angel=look.hero==='scarlett',cover=!!view?.cover;
  const kitty=view==='cat',face=view==='face';
  if(!output||output.canvas!==canvas||output.w!==w||output.h!==h||output.angel!==angel||output.view!==view){
   if(!output||output.w!==w||output.h!==h||output.canvas!==canvas){
    output=surface(canvas);
    target.setSize(w,h);lens.size(w,h)
   }
   output.angel=angel;output.view=view;
   uniforms.aspect.value=camera.aspect=w/h;
   camera.clearViewOffset();
   camera.fov=16.65*Math.max(1,(angel?.96:.76)/camera.aspect);
   if(face){
    const frame=Math.max(angel?1.72:1.92,1.42/camera.aspect);
    camera.fov=2*Math.atan(frame/20)*180/Math.PI;
    camera.setViewOffset(w,h,0,-h*(angel?.615:.52)/frame,w,h)
   }
   if(kitty)camera.fov=16.65*Math.max(1,.94/camera.aspect);
   if(cover){
    const tall=h>=w;
    const framing=tall?Math.max(2.81/Math.max(.18,view.bottom-view.top),4.04/camera.aspect):
     Math.max(3.42,5.92/camera.aspect);
    camera.fov=2*Math.atan(framing/20)*180/Math.PI;
    const y=tall?.5-(view.top+view.bottom)/2-.08/framing:.05;
    camera.setViewOffset(w,h,tall?-.013*w:-.203*w,y*h,w,h)
   }
   camera.updateProjectionMatrix()
  }
  if(cover){
   const v=camera.view;
   uniforms.framing.value.set(.5-v.offsetX/v.fullWidth,.5+v.offsetY/v.fullHeight,
    20*Math.tan(camera.fov*Math.PI/360))
  }else uniforms.framing.value.z=0;
  pad.visible=!cover;
  pad.scale.x=angel&&!kitty?1.24:1;
  uniforms.angel.value=+angel;uniforms.kitty.value=+kitty;
  uniforms.time.value=reduced.matches?0:t;uniforms.yaw.value=angle;
  model.setLook(look);
  model.root.position.set(angel&&view!=='portrait'&&!face?-.13:0,0,0);
  model.root.rotation.set(cover?-.035:0,cover?-.27:angle,cover?.085:0,'YXZ');
  const pose={dt,seal:look.seal??0,reduced:reduced.matches,jetpack:cover,attack:cover?.45:0,thrust:cover?.7:0};
  model.update(t,pose);
  wings.root.visible=angel;
  if(angel)wings.update(t,pose);
  cat.root.visible=angel&&view!=='portrait'&&!face;
  if(cat.root.visible){
   cat.root.position.set(kitty?0:cover?.80:.68,cover?.28:0,kitty?0:cover?.66:.34);
   cat.root.scale.setScalar(kitty?2.64:cover?1.22:1.03);
   cat.root.rotation.set(0,kitty?angle:cover?-.41:-.25,cover?-.16:0);
   cat.update(t,{dt,move:0,flight:cover,reduced:reduced.matches,victory:kitty&&wave,preview:kitty})
  }
  if(cover)sword.present(t,campaign.earned);
  else sword.equip(uniforms.time.value,idle,false,campaign.earned);
  model.root.visible=!kitty;
  // No resize, clear or copy from the game's visible framebuffer.
  const previous=renderer.getRenderTarget();
  try{
   lens.draw(scene,10,0,0,0,target);
   renderer.readRenderTargetPixels(target,0,0,w,h,output.pixels)
  }finally{renderer.setRenderTarget(previous)}
  output.present()
 }
 function endPreview(){
  if(!output)return;
  output=null;target.dispose();lens.release()
 }
 return {preview,endPreview}
}
