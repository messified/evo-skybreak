import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const {sin,cos,PI,exp,min,max,hypot}=Math;

// Each row describes the quill's control point and tip when folded, then
// when spread. Long flight feathers, middle coverts and the small mantle
// overlap on both faces so the same wing works seen from front or behind.
const plumes=[
 [[.50,1.73,1.04,1.91, .72,1.80,1.82,1.66,.128],
  [.65,1.56,1.135,1.68, .93,1.70,1.86,1.43,.132],
  [.74,1.46,1.114,1.49, 1.01,1.61,1.77,1.265,.095],
  [.81,1.31,1.16,1.235, 1.09,1.48,1.796,1.01,.145],
  [.84,1.16,1.076,1.025, 1.05,1.36,1.655,.85,.124],
  [.82,1.08,1.041,.764, .98,1.22,1.43,.635,.148],
  [.77,.98,.88,.638, .91,1.05,1.164,.591,.119],
  [.63,.89,.74,.402, .76,.96,.924,.44,.124],
  [.50,.84,.554,.48, .55,.82,.647,.47,.086]],
 [[.438,1.53,.798,1.615, .611,1.73,1.265,1.565,.099],
  [.67,1.48,.925,1.455, .804,1.64,1.373,1.354,.114],
  [.703,1.316,.868,1.245, .878,1.43,1.195,1.16,.092],
  [.692,1.231,.93,1.06, .89,1.303,1.243,.973,.116],
  [.66,1.108,.828,.867, .83,1.18,1.042,.799,.103],
  [.59,.988,.671,.719, .708,1.02,.85,.709,.094],
  [.451,.91,.56,.618, .551,.92,.642,.594,.071]],
 [[.353,1.388,.664,1.475, .438,1.57,.948,1.51,.089],
  [.492,1.321,.685,1.306, .63,1.449,.891,1.29,.088],
  [.523,1.26,.749,1.18, .695,1.30,.968,1.128,.093],
  [.535,1.156,.64,1.016, .599,1.228,.83,.982,.088],
  [.473,1.045,.596,.852, .503,1.123,.696,.853,.091]]
];

function feathers(uniforms){
 const folded=[],soaring=[],vane=[],index=[];
 const across=[-1,-.89,-.5,0,.48,.87,1];
 const flight=[0,.105,.24,.39,.52,.63,.68,.71,.76,.804,.827,.87,.925,.973,1];
 const covert=[0,.116,.25,.4,.55,.69,.78,.86,.924,.973,1];
 // Give the barbs a slight sweep towards the point and arch them over
 // the shaft. The change in depth at each overlapping layer is physical.
 function vertex(dst,f,k,start,u,v,layer,side,face,seed){
  const [x,y]=start,cx=f[k],cy=f[k+1],tx=f[k+2],ty=f[k+3];
  const w=1-v,dx=w*(cx-x)+v*(tx-cx),dy=w*(cy-y)+v*(ty-cy);
  // Broad round coverts and asymmetrical knife-like flight feathers.
  const fullness=sin(PI*v**(.926+.155*layer+.09*seed));
  const width=f[8]*(k?1.13:1)*fullness**(.74-.117*layer)*(1-.105*u);
  const d=u*width/hypot(dx,dy);
  const a=w*w*x+2*v*w*cx+v*v*tx-d*dy;
  const lift=f[3]>1.4 ? .092 : .028*seed;
  const curl=lift*sin(2*PI*v)*v*(k ? .62 : 1)*(1-.24*layer);
  const b=w*w*y+2*v*w*cy+v*v*ty+d*dx+curl;
  const arch=(.027+.024*layer+.006*seed)*Math.sqrt(max(0,1-u*u))*sin(PI*v)**.36;
  dst.push(side*a,b,-.144-.047*a*a-.029*(b-1)+face*arch)
 }
 for(const side of [-1,1])for(const [layer,row] of plumes.entries()){
  for(const [i,f] of row.entries()){
   const seed=(.61*i+.27*layer)%1;
   const along=layer?covert:flight;
   const start=[.211+.041*(2-layer)+.053*seed,1.12-.022*i-.042*seed];
   for(const face of [-1,1]){
    const offset=folded.length/3;
    for(const [j,v] of along.entries())for(const [l,s] of across.entries()){
     // Little splits on the trailing edge break up the outer silhouette.
     const split=!layer&&s<0&&((j===7&&i%3!==2)||(j===10&&i%3!==0));
     const u=split?s*(.64+.17*seed):s;
     vertex(folded,f,0,start,u,v,layer,side,face,seed);
     vertex(soaring,f,4,start,u,v,layer,side,face,seed);
     vane.push(s,v,layer,seed+(i===0?2:0));
     if(j&&l){
      const b=offset+j*across.length+l,a=b-across.length;
      if(side===face)index.push(a-1,b,a,b,a-1,b-1);
      else index.push(a-1,a,b,b,b-1,a-1)
     }
    }
   }
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(folded,3));
 geo.setAttribute('soaring',new T.Float32BufferAttribute(soaring,3));
 geo.setAttribute('vane',new T.Float32BufferAttribute(vane,4));
 geo.setIndex(index);
 geo.computeVertexNormals();
 geo.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),2.25);
 const material=new T.ShaderMaterial({
  uniforms,
  vertexShader:`
   attribute vec3 soaring;
   attribute vec4 vane;
   uniform vec4 pose;
   varying vec4 feather;
   varying float pearl;
   void main(){
    vec3 p=mix(position,soaring,pose.x);
    float span=max(0.,abs(p.x)-.21);
    float beat=pose.y+pose.z*sign(p.x);
    float flex=sin(pose.w-2.35*span+vane.z*.41+.53*fract(vane.w));
    float tip=span*span*vane.y;
    p.y+=beat*span+.029*tip*flex;
    p.z+=span*(.035*flex-.071*pose.x)+.015*tip*cos(pose.w*1.7+vane.w);
    feather=vane;
    vec3 N=normalMatrix*normal;
    pearl=dot(N,vec3(.63,.8,.32))+.27*p.y+.145*span;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   varying vec4 feather;
   varying float pearl;
   uniform float time;
   void main(){
    float u=feather.x,v=feather.y,layer=feather.z;
    float seed=fract(feather.w),crest=step(1.,feather.w);
    float edge=abs(u),dist=v-(.175+.045*layer)*edge*(1.-.34*edge);
    float aa=clamp(fwidth(v),.002,.05),blur=clamp(fwidth(u),.012,.4);
    float shine=pow(.5+.5*cos(9.*dist+layer*1.6+.93*seed-time*1.42),8.);
    // Tilt the cool opal reflection across each arched vane. A warm,
    // deeper violet pocket near the shaft separates successive tiers.
    float light=smoothstep(.39,.966,v+.083*layer+.042*seed);
    float shadow=1.-smoothstep(-.88,.43,u);
    float gleam=.5+.5*sin(pearl*6.9+seed*4.+dist*3.-time*.53);
    vec3 plum=mix(vec3(.552,.525,.741),vec3(.81,.603,.73),gleam);
    vec3 cream=mix(vec3(.833,.958,1.),vec3(1.,.944,.881),gleam);
    vec3 white=mix(plum,cream,.1+.90*light);
    white-=vec3(.136,.15,.108)*shadow+vec3(.195,.17,.1)*edge*edge;
    white+=vec3(.103,.108,.097)*smoothstep(-.09,.38,u);
    white+=vec3(.088,.054,.089)*shine;
    float ridge=1.-smoothstep(.036,.102+blur,edge);
    white+=.047*ridge;
    // Sweep fine pairs of barbs away from a lacquered central rib.
    float freq=136.-25.*layer+seed*12.;
    float grain=sin(freq*dist)+.57*sin(1.57*freq*dist+.4);
    white+=.031*grain*(1.-smoothstep(.009,.031,fwidth(dist)));
    vec3 gold=mix(vec3(.7,.292,.062),vec3(1.,.85,.42),.62+.31*u);
    gold+=vec3(.32,.42,.54)*shine;
    float vein=ridge*(1.-smoothstep(.49,.925+.07*seed,v));
    float curl=abs(v+.19*u*u+.061*u-(.815+.065*seed));
    float scroll=1.-smoothstep(.009,.023+aa,curl);
    float lip=smoothstep(.65,.91,u)*smoothstep(.13,.57,v);
    float gild=max(crest*lip,vein*(.39+.21*seed+.2*layer));
    if(layer>1.5||crest>.5)gild=max(gild,scroll*(.94-.25*seed));
    vec3 c=mix(white,gold,gild);
    c=mix(c,vec3(.263,.225,.418),.76*smoothstep(.845,1.,edge));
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
 add(new T.TorusGeometry(.35,.026,12,76).rotateX(PI/2));
 add(new T.TorusGeometry(.298,.007,5,56).rotateX(PI/2),1);
 for(const d of [-1,1]){
  // The diamond setting echoes the crest on Scarlett's brow. Four cuts
  // on each side give the ruby a distinct table and a darker bevel.
  const jewel=new T.LatheGeometry([[0,0],[1,.31],[1,.52],[.53,.91],[0,1]]
   .map(([x,y])=>new T.Vector2(x,y)),4).toNonIndexed();
  jewel.computeVertexNormals();
  jewel.rotateX(d*PI/2);
  add(jewel.clone().scale(.065,.087,.044).translate(0,0,d*.337));
  add(jewel.scale(.043,.062,.041).translate(0,0,d*.357),2);
  add(new T.OctahedronGeometry().scale(.036,.047,.033).translate(d*.35,0,0),1);
  for(const s of [-1,1]){
   add(new T.OctahedronGeometry().scale(.039,.017,.018).rotateY(.38*s*d).translate(s*.098,0,d*.337),1)
  }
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
    float chasing=pow(.5+.5*cos(a*24.),8.)*(1.-smoothstep(.003,.011,abs(local.y)));
    c+=vec3(.11,.18,.3)*chasing;
    if(kind>.5)c=vec3(1.,.892,.54)+.39*glint;
    if(kind>1.5){
     float facet=.36+.51*N.y+.22*N.x;
     c=mix(vec3(.66,.013,.16),vec3(1.,.33,.45),facet)+vec3(.33,.17,.22)*glint;
     c+=vec3(.51,.57,.5)*pow(max(0.,N.y*.59+N.z*.81),16.);
    }
    gl_FragColor=vec4(pow(c,vec3(2.2)),1.);
    #include <colorspace_fragment>
   }`
 }));
 // Batch the two occasional reflected star glints into the glow pass.
 const veil=[new T.TorusGeometry(.35,.077,10,56).rotateX(PI/2),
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
  root.position.set(anchor.x,anchor.y-.705,anchor.z);
  wings.rotation.y=.24*Math.tanh(hero.chest.rotation.y*4.);
  halo.position.set(0,2.41+.018*sin(t*2.12)*m,.015);
  halo.rotation.set(.166+.026*sin(1.63*t)*m,0,.028*cos(t*1.6)*m-bank*.16);
 }
 update(0);
 return {root,update}
}
