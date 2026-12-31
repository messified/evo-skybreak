import * as T from 'three';
import {height} from './layout.js';

// Only EVO needs a moving silhouette. Project a tiny alpha mask from the
// direction of the key light onto a patch that follows the rolling ground.
export function createSunShadow(scene,renderer,hero){
 const light=new T.OrthographicCamera(-2,2,2,-2,.1,18);
 const mask=new T.WebGLRenderTarget(128,128,{depthBuffer:false});
 const transform=new T.Matrix4();
 const spread={value:.012},strength={value:.44};
 const shader=new T.ShaderMaterial({
  uniforms:{silhouette:{value:mask.texture},lightVP:{value:transform},spread,strength},
  transparent:true,depthWrite:false,
  vertexShader:`
   uniform mat4 lightVP;
   varying vec2 st;
   varying vec2 island;
   void main(){
    vec4 w=modelMatrix*vec4(position,1.);
    st=(lightVP*w).xy*.5+.5;island=w.xz;
    gl_Position=projectionMatrix*viewMatrix*w;
   }`,
  fragmentShader:`
   varying vec2 st;
   varying vec2 island;
   uniform sampler2D silhouette;
   uniform float spread,strength;
   void main(){
    if(dot(island,island)>676.)discard;
    vec2 d=vec2(spread,0.);
    float a=texture2D(silhouette,st).a*2.;
    a+=texture2D(silhouette,st+d).a+texture2D(silhouette,st-d).a;
    a+=texture2D(silhouette,st+d.yx).a+texture2D(silhouette,st-d.yx).a;
    vec2 e=vec2(spread*1.18);
    a+=texture2D(silhouette,st+e).a+texture2D(silhouette,st-e).a;
    e.y=-e.y;
    a+=texture2D(silhouette,st+e).a+texture2D(silhouette,st-e).a;
    gl_FragColor=vec4(.027,.042,.122,.1*strength*a);
    #include <colorspace_fragment>
   }`
 });
 const mesh=new T.Mesh(new T.PlaneGeometry(5.1,5.1,14,14).rotateX(-Math.PI/2),shader);
 const pos=mesh.geometry.attributes.position;
 mesh.frustumCulled=false;mesh.renderOrder=-2;scene.add(mesh);
 const saved=new T.Color();
 return (p,quality,riding)=>{
  mesh.visible=!riding&&p.h<4.5&&quality>.72;
  if(!mesh.visible)return;
  const y=p.y+1.16;
  light.position.set(p.x+6,y+10,p.z+4);
  light.lookAt(p.x,y,p.z);light.updateMatrixWorld();
  transform.multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse);
  const x=p.x-(p.h+1.16)*.6,z=p.z-(p.h+1.16)*.4;
  mesh.position.set(x,0,z);
  for(let i=0;i<pos.count;i++){
   const X=x+pos.getX(i),Z=z+pos.getZ(i);
   pos.setY(i,height(X,Z)+.074)
  }
  pos.needsUpdate=true;
  spread.value=.011+.009*p.h;
  strength.value=.45*(1-T.MathUtils.smoothstep(p.h,0,4.5));
  const alpha=renderer.getClearAlpha();renderer.getClearColor(saved);
  renderer.setClearColor(0,0);renderer.setRenderTarget(mask);renderer.render(hero,light);
  renderer.setRenderTarget(null);renderer.setClearColor(saved,alpha)
 }
}
