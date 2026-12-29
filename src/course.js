import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {clamp} from './world.js';

// The hoops share a mesh. Small chevrons point inward on the charged hoop.
// Each radial stripe is driven by the tube's own coordinates, so the
// crossing animation costs the same on a wide display and a tablet.
function rimGeometry(){
 const pieces=[new T.TorusGeometry(2.98,.195,12,80)];
 for(let i=0;i<4;i++){
  const arc=new T.TorusGeometry(3.32,.058,6,21,1.17);
  pieces.push(arc.rotateZ(i*Math.PI/2+.2));
 }
 return mergeGeometries(pieces);
}
function trimGeometry(){
 const pieces=[];
 for(const s of [-1,1]){
  const flare=(coords,z=0)=>{
   const shape=new T.Shape(coords.map(([x,y])=>new T.Vector2(x*s,y)));
   pieces.push(new T.ShapeGeometry(shape).translate(0,0,z))
  };
  flare([[3.37,0],[4.23,.63],[4.06,.12],[3.71,0],[4.06,-.12],[4.23,-.63]]);
  flare([[3.71,.48],[4.62,.97],[4.42,.62],[4.12,.46],[4.23,.72]]);
  flare([[3.71,-.48],[4.62,-.97],[4.42,-.62],[4.12,-.46],[4.23,-.72]]);
 }
 return mergeGeometries(pieces)
}
export function createCourse(scene,state,star){
 const group=new T.Group();scene.add(group);
 const rim=rimGeometry(),trim=trimGeometry();
 const shine=new T.SpriteMaterial({map:star,color:0xd8ffff,depthWrite:false,blending:T.AdditiveBlending});
 const hoops=state.gates.map((gate,i)=>{
  const root=new T.Group();group.add(root);root.position.set(gate.x,gate.y,gate.z);
  const mat=new T.ShaderMaterial({
   uniforms:{clock:{value:0},charged:{value:0},fade:{value:1}},
   transparent:true,depthWrite:false,side:T.FrontSide,
   vertexShader:`
    varying vec3 n; varying vec3 p;
    void main(){
     p=position;n=normalMatrix*normal;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
   fragmentShader:`
    varying vec3 n;varying vec3 p;
    uniform float clock,charged,fade;
    void main(){
     vec3 N=normalize(n);
     float angle=atan(p.y,p.x);
     float radius=length(p.xy);
     float gleam=pow(max(0.,dot(N,normalize(vec3(.4,1.,.8)))),9.);
     float chase=smoothstep(.63,.95,cos(angle*4.-clock*3.6));
     vec3 col=mix(vec3(.001,.035,.30),vec3(.00,.81,1.),smoothstep(.03,.93,N.z));
     col+=vec3(.04,.23,.24)*gleam;
     col+=vec3(.65,.68,.67)*smoothstep(.98,1.,N.z)*(.54+.46*chase);
     if(radius>3.24)col=mix(vec3(.005,.18,.65),vec3(.53,1.,1.),chase);
     col+=charged*(vec3(.24,.39,.32)*chase+vec3(0.,.095,.03));
     gl_FragColor=vec4(col,fade);
     #include <colorspace_fragment>
    }`
  });
  const band=new T.Mesh(rim,mat);root.add(band);
  const fins=new T.Mesh(trim,new T.MeshBasicMaterial({color:0xc3ffff,side:T.DoubleSide}));
  root.add(fins);
  const glints=[new T.Sprite(shine),new T.Sprite(shine)];root.add(...glints);
  return {root,mat,band,fins,glints}
 });
 const rush=new T.InstancedMesh(new T.ConeGeometry(.019,1,4).rotateX(Math.PI/2),
  new T.MeshBasicMaterial({color:0xd6fcff,transparent:true,opacity:.67,depthWrite:false}),36);
 rush.frustumCulled=false;group.add(rush);
 const scratch=new T.Object3D();
 return (t,reduced)=>{
  const p=state.player;
  group.visible=p.jetpack&&!state.done;
  if(!group.visible)return;
  for(let i=0;i<hoops.length;i++){
   const o=hoops[i],g=state.gates[i],lead=i-state.passed;
   const age=g.taken?state.time-g.stamp:0,fade=clamp(1-age/.33);
   o.root.visible=lead<=3&&fade>0&&(!reduced||!g.taken);
   if(!o.root.visible)continue;
   o.root.position.set(g.x,g.y,g.z);
   const charged=lead===0;
   o.root.scale.setScalar(1+(1-fade)*.59);
   o.mat.uniforms.clock.value=reduced?0:t;
   o.mat.uniforms.fade.value=fade*(lead<=0?1:lead===1?.86:lead===2?.62:.33);
   o.mat.uniforms.charged.value=charged?1:0;
   o.fins.visible=charged;
   o.fins.scale.setScalar(reduced?1:1+.036*Math.sin(t*5.6));
   o.band.rotation.z=reduced?0:t*.34;
   for(const [j,s] of o.glints.entries()){
    s.visible=charged;
    const a=(reduced?.73:t*1.24)+j*Math.PI;
    s.position.set(2.98*Math.cos(a),2.98*Math.sin(a),.23);
    s.scale.setScalar(.98+.34*Math.sin(a*3))
   }
  }
  // Short streaks outside the flight line give a boost some visible speed.
  rush.visible=!reduced&&p.move>.1&&p.boost>0;
  if(rush.visible){
   rush.material.opacity=.68*clamp(p.boost*6);
   for(let i=0;i<rush.count;i++){
    const a=i*2.39996,r=3.7+i%5;
    const u=(t*1.75+i*.618)%1;
    scratch.position.set(p.x+Math.cos(a)*r,p.y+1.45+Math.sin(a)*r,p.z-16+u*22);
    scratch.scale.set(1,1,.35+2.25*Math.sin(u*Math.PI));scratch.updateMatrix();
    rush.setMatrixAt(i,scratch.matrix)
   }
   rush.instanceMatrix.needsUpdate=true
  }
 }
}
