import * as T from 'three';

// One scene pass, a low resolution glow and one full screen composite.
// Work in linear light. The sRGB attachment retains precision in dark armor.
const vertexShader=`
 varying vec2 uv0;
 void main(){uv0=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}
`;
const bright=`
 varying vec2 uv0;
 uniform sampler2D source;
 uniform vec2 pixel;
 vec3 lobe(vec2 offset){
  vec3 c=texture2D(source,uv0+offset*pixel).rgb;
  float l=dot(c,vec3(.29,.56,.15));
  return c*(smoothstep(.62,1.,l)*.70+smoothstep(.68,1.,max(c.r,max(c.g,c.b)))*.3);
 }
 void main(){
  gl_FragColor=vec4(.25*(lobe(vec2(-1,-1))+lobe(vec2(1,1))+lobe(vec2(1,-1))+lobe(vec2(-1,1))),1.);
 }
`;
const spread=`
 varying vec2 uv0;
 uniform sampler2D lightSource;
 uniform vec2 pixel;
 void main(){
  vec2 d=pixel*7.2;
  vec3 c=texture2D(lightSource,uv0).rgb*4.;
  c+=2.*(texture2D(lightSource,uv0+vec2(d.x,0)).rgb+texture2D(lightSource,uv0-vec2(d.x,0)).rgb+
         texture2D(lightSource,uv0+vec2(0,d.y)).rgb+texture2D(lightSource,uv0-vec2(0,d.y)).rgb);
  c+=texture2D(lightSource,uv0+d).rgb+texture2D(lightSource,uv0-d).rgb+
     texture2D(lightSource,uv0+vec2(d.x,-d.y)).rgb+texture2D(lightSource,uv0-vec2(d.x,-d.y)).rgb;
  gl_FragColor=vec4(c*.0625,1.);
 }
`;
const finish=`
 varying vec2 uv0;
 uniform sampler2D source,depthMap,glow;
 uniform vec2 pixel,planes;
 uniform float focus,rush,flight,impact;
 float eyeZ(vec2 p){
  float z=texture2D(depthMap,p).r;
  return planes.x*planes.y/(planes.y-z*(planes.y-planes.x));
 }
 // Estimate the angle subtended by a nearby crease using opposite samples.
 // Equal and opposite slopes cancel on a plane. Ignore depth discontinuities.
 float pairAO(vec2 axis,float z,float reach){
  vec2 d=axis*pixel*reach;
  vec2 relative=(z-vec2(eyeZ(uv0+d),eyeZ(uv0-d)))/max(.0001,reach*pixel.y*z);
  vec2 slope=relative*inversesqrt(vec2(1.)+relative*relative);
  return max(0.,slope.x+slope.y-.125)*(1.-smoothstep(4.,12.,max(abs(relative.x),abs(relative.y))));
 }
 void main(){
  vec2 center=uv0-.5;
  float radius=dot(center,center);
  float z=eyeZ(uv0);
  vec3 c=texture2D(source,uv0).rgb;
  float ao=0.;
#ifdef GALLERY
  // Smaller field of view in portraits. Keep contact shadows in the seams
  // of the armor, between locks and under the chin as the viewer zooms in.
  if(z<15.){
   float r=clamp(.137/(pixel.y*z),2.,19.);
   ao=pairAO(vec2(.92,.39),z,r)+pairAO(vec2(-.39,.92),z,r)
     +pairAO(vec2(.8,-.6),z,r*.42)+pairAO(vec2(.6,.8),z,r*.42)
     +pairAO(vec2(.2,-.98),z,r*2.1)+pairAO(vec2(.98,.2),z,r*2.1);
   ao=min(.52,ao*.123);
  }
  c*=vec3(1.)-vec3(.99,.92,.81)*ao;
  vec3 mist=texture2D(glow,uv0).rgb;
  c+=mist*.14*(1.-.62*c);
  c*=1.-.18*smoothstep(.085,.49,radius);
#else
  if(z<38.){
   float r=clamp(.090/(pixel.y*z),2.0,12.);
   ao=pairAO(vec2(.96,.28),z,r)+pairAO(vec2(-.28,.96),z,r)
     +pairAO(vec2(.89,-.456),z,r*1.96)+pairAO(vec2(.456,.89),z,r*1.96);
   ao=min(.36,ao*.114)*(1.-smoothstep(23.,38.,z));
  }
  // A short focus rolloff separates the foreground from the archipelago.
  float soft=smoothstep(focus+6.,focus+43.,z)*.94+1.4*(1.-smoothstep(.28,.71,z/focus));
  if(soft>.035||rush>.01){
   vec2 spread=pixel*soft;
   vec2 zoom=center*max(0.,radius-.047)*rush*.084;
   vec3 blur=texture2D(source,uv0+vec2(.73,1.)*spread-zoom).rgb+
     texture2D(source,uv0+vec2(1.,-.73)*spread-zoom*.55).rgb+
     texture2D(source,uv0+vec2(-1.,.73)*spread-zoom*.24).rgb+
     texture2D(source,uv0-vec2(.73,1.)*spread-zoom*.08).rgb;
   c=mix(c,blur*.25,.69);
  }
  vec3 haze=texture2D(glow,uv0).rgb;
  c*=vec3(1.)-vec3(1.,.86,.72)*ao;
  c+=haze*(.139+.04*flight+impact*.21)*(vec3(1.)-c*.60);
  // Cool the reflected shadows, keep sunlit edges warm.
  float l=dot(c,vec3(.26,.62,.12));
  c=mix(vec3(l),c,1.035);
  c+=vec3(.003,.012,.030)*pow(1.-min(1.,l),4.)+vec3(.024,.007,-.021)*l;
  c=max(vec3(.0),c*(.925+.095*smoothstep(.075,.6,l)));
  // Edge falloff is independent of the HUD.
  float shade=smoothstep(.04,.49,radius);
  c*=1.-shade*(.20+.06*rush);
  c+=vec3(.012,.06,.12)*rush*shade;
#endif
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
 }`;
export function createLens(renderer,cam,gallery=false){
 const scene=new T.Scene(),view=new T.Camera();
 const tri=new T.BufferGeometry();
 tri.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
 const screen=new T.Mesh(tri);screen.frustumCulled=false;scene.add(screen);
 const depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
 const image=new T.WebGLRenderTarget(1,1,{depthTexture,samples:Math.min(4,renderer.capabilities.maxSamples),colorSpace:T.SRGBColorSpace});
 const light=new T.WebGLRenderTarget(1,1,{depthBuffer:false}),blur=light.clone();
 const pixel=new T.Vector2();
 const uniforms={source:{value:image.texture},depthMap:{value:depthTexture},lightSource:{value:light.texture},glow:{value:blur.texture},
   pixel:{value:pixel},planes:{value:new T.Vector2(cam.near,cam.far)},rush:{value:0},focus:{value:12},flight:{value:0},impact:{value:0}};
 const make=fragmentShader=>new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,depthTest:false,depthWrite:false});
 const extract=make(bright),soften=make(spread),grade=make(finish);
 if(gallery)grade.defines={GALLERY:1};
 function pass(mat,target){
  screen.material=mat;renderer.setRenderTarget(target);renderer.render(scene,view);
 }
 let ok=true;
 function size(width,height){
  if(width&&height)pixel.set(width,height);
  else renderer.getDrawingBufferSize(pixel);
  const w=Math.max(1,pixel.x),h=Math.max(1,pixel.y);
  image.setSize(w,h);
  for(const rt of [light,blur])rt.setSize(Math.ceil(w/4),Math.ceil(h/4));
  pixel.set(1/w,1/h);
  renderer.setRenderTarget(image);
  const gl=renderer.getContext();
  ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
  renderer.setRenderTarget(null);
 }
 function draw(world,focus,rush,flight,impact,output=null){
  if(!ok){renderer.setRenderTarget(output);renderer.render(world,cam);return}
  uniforms.focus.value=focus;uniforms.rush.value=rush;uniforms.flight.value=flight;uniforms.impact.value=impact;
  renderer.setRenderTarget(image);renderer.render(world,cam);
  pass(extract,light);pass(soften,blur);pass(grade,output);
 }
 return {size,draw,release(){image.dispose();light.dispose();blur.dispose()}}
}
