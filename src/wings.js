import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const {sin,cos,PI,exp,min,max,hypot}=Math;

// The leading prism arches up into a high scimitar, then shorter blades
// separate below it. Each cut is a pair of (x, y, half-width) sections
// for the resting and flight poses. Leave sky visible between the tips.
const blades=[
 [[.22,1.24,.035, .22,1.24,.035],
  [.49,1.534,.112, .6,1.584,.129],
  [.813,1.781,.11, 1.22,1.754,.126],
  [.964,1.897,.077, 1.58,1.813,.074],
  [1.079,2.113,0, 1.874,1.96,0]],
 [[.22,1.224,.04, .22,1.224,.04],
  [.553,1.415,.102, .654,1.467,.126],
  [.821,1.523,.088, 1.28,1.483,.106],
  [1.031,1.581,.065, 1.579,1.493,.056],
  [1.185,1.716,0, 1.849,1.535,0]],
 [[.224,1.224,.054, .224,1.224,.054],
  [.547,1.313,.093, .72,1.351,.102],
  [.827,1.313,.094, 1.156,1.265,.111],
  [.968,1.294,.074, 1.347,1.216,.075],
  [1.133,1.308,0, 1.697,1.137,0]],
 [[.22,1.25,.04, .22,1.25,.04],
  [.538,1.199,.086, .641,1.218,.089],
  [.768,1.093,.091, .98,1.066,.106],
  [.892,1.038,.062, 1.14,.964,.064],
  [1.042,.848,0, 1.409,.737,0]],
 [[.216,1.252,.038, .216,1.252,.038],
  [.439,1.101,.085, .531,1.115,.094],
  [.64,.918,.085, .751,.894,.095],
  [.718,.787,.048, .853,.717,.054],
  [.799,.531,0, .987,.472,0]],
 // Violet pauldrons overlap the roots, with a constellation along the top.
 [[.198,1.2,.03, .198,1.2,.03],
  [.36,1.349,.122, .436,1.41,.116],
  [.557,1.5,.112, .72,1.533,.116],
  [.661,1.566,.072, .871,1.566,.079],
  [.814,1.689,0, 1.091,1.603,0]],
 [[.214,1.18,.03, .214,1.18,.03],
  [.375,1.244,.091, .422,1.295,.096],
  [.535,1.324,.078, .673,1.383,.085],
  [.67,1.363,.043, .78,1.398,.054],
  [.843,1.432,0, 1.013,1.408,0]],
 [[.23,1.189,.026, .23,1.189,.026],
  [.383,1.183,.068, .445,1.222,.085],
  [.549,1.177,.077, .61,1.229,.086],
  [.645,1.156,.043, .732,1.206,.048],
  [.791,1.122,0, .913,1.155,0]]
];

function feathers(uniforms){
 const folded=[],soaring=[],vane=[],index=[];
 const across=[-1,-.81,-.22,.07,.83,1];
 const along=[0,.31,.594,.782,1];
 // The same bevel and spine are visible from both camera directions.
 // Keep the convex crowns clear of the scabbard, even on the rear face.
 function vertex(dst,row,j,k,u,side,face,guard){
  const p=row[j],a=row[max(0,j-1)],b=row[min(row.length-1,j+1)];
  const dx=b[k]-a[k],dy=b[k+1]-a[k+1];
  const d=p[k+2]*u/hypot(dx,dy);
  const x=p[k]-d*dy,y=p[k+1]+d*dx;
  const bevel=1-Math.abs(u);
  const shell=guard ? min(.066,p[k+2]*1.18)*min(1,bevel*5.6) : 0;
  const h=shell+bevel*p[k+2]*.426;
  dst.push(side*x,y,-.148-.054*x*x-.022*(y-1)+face*h)
 }
 for(const side of [-1,1])for(const [i,row] of blades.entries()){
  const guard=i>=5;
  for(const face of [-1,1]){
   const base=folded.length/3;
   for(const [j,v] of along.entries())for(const [l,u] of across.entries()){
    vertex(folded,row,j,0,u,side,face,guard);
    vertex(soaring,row,j,3,u,side,face,guard);
    vane.push(u,v,i);
    if(j&&l){
     const b=base+j*across.length+l,a=b-across.length;
     if(side===face)index.push(a-1,b,a,b,a-1,b-1);
     else index.push(a-1,a,b,b,b-1,a-1)
    }
   }
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(folded,3));
 geo.setAttribute('soaring',new T.Float32BufferAttribute(soaring,3));
 geo.setAttribute('vane',new T.Float32BufferAttribute(vane,3));
 geo.setIndex(index);
 geo.boundingSphere=new T.Sphere(new T.Vector3(0,1.24,0),2.35);
 const material=new T.ShaderMaterial({
  uniforms,
  vertexShader:`
   attribute vec3 soaring;
   attribute vec3 vane;
   uniform vec4 pose;
   varying vec3 cut;
   void main(){
    vec3 p=mix(position,soaring,pose.x);
    float span=max(0.,abs(p.x)-.21);
    float beat=pose.y+pose.z*sign(p.x);
    float flex=sin(pose.w-2.35*span+.42*vane.z);
    float tip=span*span*vane.y;
    p.y+=beat*span+.031*tip*flex;
    p.z+=span*(.031*flex-.064*pose.x)+.018*tip*cos(pose.w*1.7+vane.z);
    cut=vane;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   varying vec3 cut;
   uniform float time;
   float star(vec2 p){
    vec2 d=abs(p);
    return 1.-smoothstep(.75,1.12,d.x+d.y+3.*d.x*d.y);
   }
   void main(){
    float u=cut.x,v=cut.y,id=cut.z;
    float e=abs(u),aa=clamp(.45*fwidth(u),.013,.21);
    float apex=v+.135*u;
    float glint=pow(.5+.5*cos(8.8*apex+1.014*id-1.83*time),10.);
    vec3 ink=vec3(.144,.061,.359),ice=vec3(.932,.997,1.);
    vec3 violet=vec3(.42,.212,.929),rose=vec3(1.,.133,.564);
    vec3 gold=mix(vec3(.966,.515,.104),vec3(1.,.912,.531),.56+.43*u)+.28*glint;
    // Long icy tables, shorter blue and lilac facets. Stagger the cuts
    // between blades, leaving a bright bevel on the upper cutting edge.
    float bright=smoothstep(.256,.854,v+.032*id);
    float split=step(.536+.042*sin(id*2.),v-.23*u);
    vec3 c=mix(violet,vec3(.554,.407,.985),bright);
    c=mix(c,mix(vec3(.546,.69,1.),ice,bright),step(-.16,u));
    c=mix(c,ice,.27*split);
    c-=vec3(.099,.147,0.)*step(.656,apex)*step(u,-.27);
    c+=.145*(1.-smoothstep(.009,.018+fwidth(apex)*.4,abs(apex-.48)));
    c=mix(c,vec3(1.),.92*smoothstep(.61,.72,u));
    c+=.15*(1.-smoothstep(.017,.045+aa,abs(u-.032)));
    c=mix(c,violet,.76*smoothstep(.49,.79,-u));
    c+=glint*vec3(.17,.167,.24);
    float rail=1.-smoothstep(.057,.089+aa,abs(u+.65));
    c=mix(c,mix(rose,vec3(1.,.754,.957),.71*v),rail*bright);
    if(id<.5)c=mix(c,gold,smoothstep(.65,.76,u));
    if(id>4.5){
     c=mix(ink,violet,.15+.66*split+.2*glint);
     c+=step(.02,u)*vec3(.21,.149,.376);
     c=mix(c,rose,smoothstep(.28,.36,-u));
     c=mix(c,ice,.78*smoothstep(.63,.786,-u));
     if(id<5.5){
      // A thin gold constellation embossed in the leading shoulder blade.
      c=mix(c,gold,smoothstep(.46,.617,u));
      vec2 p=vec2((v-.58)*6.,u);
      float points=max(star(p*1.9),star((p-vec2(1.05,0.))*3.6));
      float shaft=(1.-smoothstep(.033,.061+aa,e))*step(v,.84);
      c=mix(c,gold,max(shaft,points));
     }else{
      c=mix(c,ice,smoothstep(.46,.53,u));
      c=mix(c,gold,(1.-smoothstep(.041,.076+aa,e))*.97);
     }
    }
    c=mix(c,ink,smoothstep(.845-aa,.945+aa,e));
    gl_FragColor=vec4(pow(max(c,vec3(0.)),vec3(2.2)),1.);
    #include <colorspace_fragment>
   }`
 });
 return new T.Mesh(geo,material)
}

function crown(uniforms){
 const shapes=[];
 function add(g,kind=0){
  if(g.index)g=g.toNonIndexed();
  g.deleteAttribute('uv');
  g.setAttribute('finish',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(kind),1));
  shapes.push(g)
 }
 // A twelve-sided diadem with a four-pointed beacon on either face.
 // Its silhouette stays readable from the title screen and chase camera.
 add(new T.TorusGeometry(.351,.019,6,12).rotateX(PI/2));
 for(const d of [-1,1]){
  const rays=[],point=a=>{
   const r=a%2 ? .036 : .096;
   return [r*cos(a*PI/4),1.12*r*sin(a*PI/4),0]
  };
  for(let i=0;i<8;i++){
   const a=point(i),b=point(i+1);
   rays.push(0,0,.034,...a,...b,0,0,-.015,...b,...a)
  }
  const star=new T.BufferGeometry();
  star.setAttribute('position',new T.Float32BufferAttribute(rays,3));
  star.computeVertexNormals();
  star.rotateY(d<0?PI:0);
  add(star.translate(0,0,d*.366));
  add(new T.OctahedronGeometry().scale(.024,.039,.016).translate(0,0,d*.395),2);
  for(const s of [-1,1]){
   add(new T.OctahedronGeometry().scale(.027,.036,.024).translate(s*.127,0,d*.32),1)
  }
  add(new T.OctahedronGeometry().scale(.053,.03,.034).translate(d*.35,0,0),1)
 }
 const geo=mergeGeometries(shapes);
 shapes.forEach(g=>g.dispose());
 const ring=new T.Mesh(geo,new T.ShaderMaterial({
  uniforms,
  vertexShader:`
   attribute float finish;
   varying float kind;
   varying vec3 n,local;
   void main(){
    kind=finish;n=normalMatrix*normal;local=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying float kind;
   varying vec3 n,local;
   uniform float time;
   void main(){
    vec3 N=normalize(n);
    float a=atan(local.z,local.x);
    float phase=a*4.+time*1.49;
    float glint=pow(.5+.5*cos(phase),24.);
    float shine=pow(.5+.5*cos(6.*N.y+1.4*N.x-1.2),3.);
    vec3 c=mix(vec3(.73,.22,.035),vec3(1.,.904,.39),.46+.53*N.y);
    c+=vec3(.28,.35,.54)*(shine+glint);
    float chasing=1.-smoothstep(.001,.004,abs(local.y));
    c+=vec3(.29,.41,.4)*chasing;
    if(kind>.5)c=vec3(1.,.892,.54)+.39*glint;
    if(kind>1.5){
     float facet=.36+.51*N.y+.22*N.x;
     c=mix(vec3(.718,.023,.32),vec3(1.,.26,.617),facet)+vec3(.33,.17,.22)*glint;
     c+=vec3(.51,.57,.5)*pow(max(0.,N.y*.59+N.z*.81),16.);
    }
    gl_FragColor=vec4(pow(max(c,vec3(0.)),vec3(2.2)),1.);
    #include <colorspace_fragment>
   }`
 }));
 // Batch the two occasional reflected star glints into the glow pass.
 const veil=[new T.TorusGeometry(.351,.067,8,12).rotateX(PI/2),
  new T.PlaneGeometry(),new T.PlaneGeometry()];
 for(const [i,g] of veil.entries()){
  g.setAttribute('spark',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(i),1))
 }
 const aura=new T.Mesh(mergeGeometries(veil),new T.ShaderMaterial({
  uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`
   attribute float spark;
   uniform float time;
   varying vec3 n,eye;
   varying vec3 star;
   void main(){
    n=normalMatrix*normal;
    vec4 p=modelViewMatrix*vec4(position,1.);
    star=vec3(0.,0.,-1.);
    if(spark>.5){
     float phase=.96+3.141593*(spark-1.)-.36*time;
     float pulse=pow(max(0.,cos(2.8*time+spark*3.141593)),11.);
     p=modelViewMatrix*vec4(.352*cos(phase),.006,.352*sin(phase),1.);
     p.xy+=position.xy*vec2(.174,.218)*(.5+.5*pulse);
     p.z+=.04;
     star=vec3(position.xy*2.,pulse);
    }
    eye=-p.xyz;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   varying vec3 n,eye;
   varying vec3 star;
   void main(){
    float a=max(0.,dot(normalize(n),normalize(eye)));
    gl_FragColor=vec4(1.,.41,.026,.21*pow(a,4.));
    if(star.z>=0.){
     vec2 d=abs(star.xy);
     float flare=1.-smoothstep(.1,.97,d.x+d.y+19.*d.x*d.y);
     gl_FragColor=vec4(1.,.945,.74,star.z*(flare+.36*exp(-8.*dot(d,d))));
    }
    #include <colorspace_fragment>
   }`
 }));
 veil.forEach(g=>g.dispose());
 ring.add(aura);
 return ring
}

export function createWings(hero){
 const root=new T.Group(),pose=new T.Vector4(),uniforms={pose:{value:pose},time:{value:0}};
 const wings=feathers(uniforms),halo=crown(uniforms);
 root.name='Scarlett • Celestial wings';
 root.add(wings,halo);hero.root.add(root);
 const anchor=new T.Vector3();
 let open=0,last=-1;
 function update(t,{jetpack=false,move=0,air=false,bank=0,thrust=0,slash=0,victory=false,reduced=false,dt=1/60}={}){
  const kick=slash>0?sin(PI*slash/.42):0;
  const goal=victory ? .68 : jetpack ? 1 : air ? .54 : .07*move+.25*kick;
  const snap=t<last||t-last>.24||dt<=0;
  open+=(goal-open)*(snap?1:1-exp(-min(dt,.1)*8));last=t;
  const m=reduced ? .18 : 1;
  const wave=sin(t*2.84+.4)*.022+open*(.103+.045*thrust)*sin(t*5.2);
  pose.set(open,wave*m,-bank*.085,t*(reduced ? .7 : 3.45));
  uniforms.time.value=reduced?0:t;
  // Follow the moving shoulders without copying the full upper-body twist
  // of a sword stroke. Leave space for the scabbard behind the feathers.
  hero.chest.getWorldPosition(anchor);
  hero.root.worldToLocal(anchor);
  root.position.set(anchor.x,anchor.y-.88,anchor.z);
  wings.rotation.y=.24*Math.tanh(hero.chest.rotation.y*4.);
  halo.position.set(0,2.398+.018*sin(t*2.12)*m,.015);
  halo.rotation.set(.18+.026*sin(1.63*t)*m,0,.028*cos(t*1.6)*m-bank*.16);
 }
 update(0);
 return {root,update}
}
