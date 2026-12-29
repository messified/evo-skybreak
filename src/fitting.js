import * as T from 'three';
import {createHero} from './hero.js';
import {createSword} from './sword.js';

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
   uniform float aspect,time;
   varying vec2 st;
   void main(){
    vec2 p=(st-.5)*vec2(aspect,1.);
    float r=length(p);
    vec3 c=mix(vec3(.002,.006,.032),vec3(.008,.093,.32),exp(-6.6*r*r));
    c+=vec3(.006,.17,.3)*exp(-22.*dot(p,p));
    // Two faint arcs frame the model without competing with the silhouette.
    float a=atan(p.y,p.x);
    float line=abs(r-.363);
    float arc=1.-smoothstep(.0004,.0009+fwidth(r),line);
    arc*=smoothstep(.07,.28,abs(p.x))*(.5+.5*cos(4.*a+time*.21));
    c+=vec3(.01,.12,.18)*arc;
    vec2 grid=p*16.;
    vec2 cell=floor(grid);
    float seed=fract(sin(dot(cell,vec2(13.7,91.)))*4347.8);
    vec2 offset=fract(grid)-(.11+.78*fract(seed*vec2(25.,7.)));
    float dust=exp(-680.*dot(offset,offset))*smoothstep(.6,.85,seed);
    c+=vec3(.23,.7,.95)*dust*(.48+.3*sin(time*1.8+seed*70.));
    vec2 pool=vec2(p.x*2.7,(p.y+.414)*18.);
    c+=vec3(.005,.175,.42)*exp(-dot(pool,pool));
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
   uniform float time,yaw;
   varying vec3 pos;
   varying float top;
   void main(){
    vec2 p=pos.xz;
    float r=length(p),a=atan(p.y,p.x);
    float shine=pow(.5+.5*cos(4.*a-time*.55),10.);
    vec3 cyan=vec3(.035,.65,.95);
    vec3 c=vec3(.006,.018,.072)+vec3(.008,.15,.36)*pow(r,4.);
    if(top>.5){
     // Soft contact under each boot follows the angle of the figure.
     vec2 local=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw))*p;
     vec2 d=vec2(abs(local.x)-.225,local.y-.046-.034*sign(local.x))*vec2(5.,3.8);
     c*=1.-.88*exp(-dot(d,d));
     float rail=abs(r-.735);
     c+=cyan*.43*(1.-smoothstep(.004,.01+fwidth(r),rail));
     float sector=smoothstep(.14,.2,abs(cos(6.*a)));
     float track=1.-smoothstep(.018,.025+fwidth(r),abs(r-.863));
     c+=cyan*sector*track*(.58+.48*shine);
     c+=vec3(.42,.63,.89)*smoothstep(.919,.94,r);
    }else{
     c=vec3(.004,.025,.095)+cyan*(.09+.35*shine);
     c+=cyan*.83*smoothstep(.008,.022,pos.y);
    }
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`
 }));
 pad.position.y=-.026;scene.add(pad)
}

// WebGL and Canvas2D number rows in opposite directions. Reuse the same
// pixel storage, including row views, for the entire time the panel is open.
function surface(canvas){
 const {width:w,height:h}=canvas,ctx=canvas.getContext('2d',{alpha:false});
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
 const uniforms={time:{value:0},aspect:{value:1},yaw:{value:0}};
 studio(scene,uniforms);
 const target=new T.WebGLRenderTarget(1,1,{
  samples:Math.min(4,renderer.capabilities.maxSamples),colorSpace:T.SRGBColorSpace
 });
 let output;
 function preview(canvas,look,angle,t,dt){
  const w=canvas.width,h=canvas.height;
  if(!w||!h)return;
  if(!output||output.canvas!==canvas||output.w!==w||output.h!==h){
   output=surface(canvas);
   target.setSize(w,h);
   uniforms.aspect.value=camera.aspect=w/h;
   camera.fov=16.65*Math.max(1,.76/camera.aspect);
   camera.updateProjectionMatrix()
  }
  uniforms.time.value=reduced.matches?0:t;uniforms.yaw.value=angle;
  model.setLook(look);
  model.root.rotation.y=angle;
  model.update(t,{dt,reduced:reduced.matches});
  sword.equip(uniforms.time.value,idle,false,campaign.earned);
  // No resize, clear or copy from the game's visible framebuffer.
  const previous=renderer.getRenderTarget();
  try{
   renderer.setRenderTarget(target);
   renderer.render(scene,camera);
   renderer.readRenderTargetPixels(target,0,0,w,h,output.pixels)
  }finally{renderer.setRenderTarget(previous)}
  output.present()
 }
 function endPreview(){
  if(!output)return;
  output=null;target.dispose()
 }
 return {preview,endPreview}
}
