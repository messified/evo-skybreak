import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const {PI,sin,cos}=Math, V=T.Vector3;
const rubber=0x121426,carbon=0x20243a,steel=0xa3b9cd,fairing=0xffad12,ice=0xe1efff,
 gold=0xe38b15,led=0x56faff,red=0xff2146;
const paint=1,metal=2,light=3,accent=4;

// Bake the chassis, two wheels and cockpit separately. Only the wheels
// need to spin. The same paint and lighting work on the pad and in the loop.
export function createBike(hand){
 const root=new T.Group(),cockpit=new T.Group();
 root.name='Ring Rush sportbike';
 const material=new T.ShaderMaterial({
  side:T.DoubleSide,
  uniforms:{stripe:{value:new T.Color(led)},boost:{value:0},speed:{value:0}},
  vertexShader:`
   attribute vec4 finish;
   varying vec4 coat;
   varying vec3 n,p;
   void main(){
    coat=finish;n=normalMatrix*normal;
    vec4 v=modelViewMatrix*vec4(position,1.);
    p=v.xyz;gl_Position=projectionMatrix*v;
   }`,
  fragmentShader:`
   uniform vec3 stripe;
   uniform float boost,speed;
   varying vec4 coat;
   varying vec3 n,p;
   void main(){
    vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
    vec3 eye=normalize(-p),r=reflect(-eye,N);
    float edge=1.-max(0.,dot(eye,N));
    float spec=pow(max(0.,dot(r,normalize(vec3(-.4,.72,.59)))),22.);
    float line=1.-smoothstep(.025,.17,abs(r.y+.29*r.x-.28));
    vec3 c=coat.rgb*(.4+.72*max(0.,dot(N,vec3(.43,.78,.45)))+.16*N.y);
    if(coat.w<.5)c+=.012*line+.024*edge;
    else if(coat.w<2.5){
     if(coat.w>1.5)c=coat.rgb*(.12+smoothstep(-.16,.35,r.y)*.84+.26*abs(r.x));
     c+=vec3(.72,.87,1.)*(.27*edge*edge+.88*spec+.16*line);
    }else if(coat.w<3.5)c=coat.rgb*1.5;
    else if(coat.w<4.5)c=stripe*(1.45+boost)+.14;
    else if(coat.w<5.5)c=mix(vec3(.017,.009,.007),vec3(1.,.21,.021),boost);
    else c=coat.rgb*(speed>=(coat.w-6.)?1.7:.071);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`
 });
 const batch=[];
 function add(g,c,k=0){
  const color=new T.Color(c),count=g.attributes.position.count;
  const tint=new Float32Array(count*4);
  for(let i=0;i<count;i++){
   color.toArray(tint,i*4);tint[i*4+3]=k
  }
  g.setAttribute('finish',new T.BufferAttribute(tint,4));
  g.deleteAttribute('uv');
  batch.push(g.index?g.toNonIndexed():g)
 }
 function bake(parent,name){
  const mesh=new T.Mesh(mergeGeometries(batch),material);
  mesh.name=name;parent.add(mesh);
  batch.length=0;return mesh
 }
 function beam(a,b,r,c,k=0,r2=r,n=10){
  const start=new V(...a),end=new V(...b),axis=end.clone().sub(start);
  const g=new T.CylinderGeometry(r2,r,axis.length(),n);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),axis.normalize()));
  add(g.translate(...start.lerp(end,.5).toArray()),c,k)
 }
 function bar(path,r,c,k=0){
  const curve=new T.CatmullRomCurve3(path.map(p=>new V(...p)));
  add(new T.TubeGeometry(curve,path.length*3,r,6),c,k)
 }
 // Cross sections from tail to nose, with a sharp break at the shoulder.
 function panel(rows,c,k=paint){
  const xyz=[],index=[],sides=8;
  rows.forEach(([z,lo,hi,w,x=0],i)=>{
   const b=i*sides;
   for(const [u,v] of [[.63,0],[1,.39],[.92,.78],[.52,1],[-.52,1],[-.92,.78],[-1,.39],[-.63,0]]){
    xyz.push(x+w*u,lo+(hi-lo)*v,z)
   }
   if(i)for(let a=b;a<b+sides;a++){
    const next=b+(a-b+1)%sides;
    index.push(a-sides,next-sides,a,next-sides,next,a)
   }
  });
  const end=xyz.length/3-sides;
  for(let j=1;j<sides-1;j++)index.push(0,j+1,j,end,end+j,end+j+1);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setIndex(index);
  g.computeVertexNormals();add(g,c,k)
 }
 function wheel(z,r,w){
  // Rounded racing slick, recessed hubs, split spokes and twin brake rotors.
  const profile=[[.68,-.48],[.8,-.5],[.93,-.43],[.987,-.25],[1,0],[.987,.25],[.93,.43],[.8,.5],[.68,.48]];
  add(new T.LatheGeometry(profile.map(([a,b])=>new T.Vector2(a*r,b*w)),40).rotateZ(PI/2),rubber);
  beam([-.14,0,0],[.14,0,0],.074,steel,metal);
  for(const s of [-1,1]){
   const x=s*w*.41;
   for(const [radius,thick,c,k] of [[.681,.021,fairing,paint],[.727,.009,led,accent],[.517,.017,steel,metal]]){
    add(new T.TorusGeometry(r*radius,thick,6,36).rotateY(PI/2).translate(x,0,0),c,k)
   }
   for(let i=0;i<5;i++)for(const sl of [-1,1]){
    const a=i*2*PI/5,b=a+sl*.22;
    beam([0,.043*sin(a),.043*cos(a)],[x,r*.69*sin(b),r*.69*cos(b)],.026,carbon,metal,.015,6)
   }
  }
  const tire=bake(root,z>0?'Front slick':'Rear slick');
  tire.position.set(0,r,z);tire.userData.radius=r;return tire
 }
 const wheels=[wheel(-.86,.42,.326),wheel(.88,.395,.235)];
 // Engine cradle, saddle, tank and upswept tail.
 panel([[-.54,.49,.71,.13],[-.25,.28,.89,.22],[.24,.23,.98,.25],[.53,.41,1.09,.18]],carbon,0);
 panel([[-1.22,1.09,1.18,.178],[-.9,.96,1.14,.297],[-.41,.8,.99,.22],[.14,.69,1.04,.2]],fairing);
 panel([[-1.23,1.16,1.22,.161],[-.94,1.11,1.18,.282],[-.68,1.02,1.09,.2]],fairing);
 panel([[-1.226,1.21,1.224,.021],[-.94,1.16,1.188,.058],[-.68,1.076,1.094,.02]],carbon,0);
 panel([[-1.20,1.015,1.13,.18],[-.89,.91,1.1,.231],[-.49,.828,.978,.16]],carbon,0);
 panel([[-.8,1.01,1.11,.19],[-.55,.93,1.02,.21],[-.29,.89,.985,.196],[-.09,.95,1.045,.15]],rubber,0);
 panel([[-.23,.89,1.01,.136],[-.08,.85,1.18,.226],[.15,.84,1.215,.265],[.42,.86,1.14,.18]],fairing);
 panel([[-.08,1.15,1.19,.03],[.15,1.18,1.225,.064],[.39,1.11,1.157,.022]],ice);
 panel([[-.32,.27,.36,.18],[.15,.235,.46,.295],[.54,.38,.58,.18]],fairing);
 // Ram air duct, nose and smoked bubble.
 panel([[.26,.85,1.08,.22],[.53,.755,1.23,.35],[.84,.894,1.14,.315],[1.09,1.01,1.045,.11]],fairing);
 panel([[.46,1.19,1.44,.123],[.55,1.13,1.43,.18],[.82,1.07,1.21,.238],[1.02,1.04,1.08,.094]],0x183352,metal);
 panel([[.88,.93,1.08,.1],[1.08,.982,1.062,.075]],rubber,0);
 panel([[.52,.63,.67,.07],[.76,.786,.848,.16],[.94,.796,.852,.17],[1.19,.66,.697,.103]],fairing);
 for(const s of [-1,1]){
  const path=pts=>pts.map(([x,y,z])=>[x*s,y,z]);
  const strut=(a,b,...opts)=>beam(...path([a,b]),...opts);
  const trim=(pts,...opts)=>bar(path(pts),...opts);
  // Inverted forks, calipers, swingarm, rearsets and clip-ons.
  strut([.161,.395,.88],[.161,1.185,.42],.045,gold,metal);
  strut([.157,.395,.88],[.157,.605,.759],.06,steel,metal);
  strut([.18,.48,.73],[.18,.58,.79],.056,red,paint);
  strut([.21,.42,-.87],[.235,.73,-.14],.067,steel,metal,.092);
  strut([.24,.42,-.86],[.24,.58,-.13],.036,carbon,metal);
  strut([.135,.418,-.86],[.263,.418,-.86],.043,gold,metal);
  strut([.21,.523,-.27],[.43,.523,-.27],.025,steel,metal);
  strut([.07,1.17,.47],[.465,1.165,.318],.031,steel,metal);
  strut([.251,1.17,.399],[.467,1.165,.318],.045,rubber);
  trim([[.25,1.17,.45],[.35,1.175,.46],[.476,1.14,.409]],.011,steel,metal);
  // Sculpted side fairings, gills and winglets.
  panel([[-.15,.45,.68,.026,s*.21],[.16,.32,1.06,.092,s*.216],[.38,.53,1.12,.098,s*.24],[.69,.96,1.09,.074,s*.242]],fairing);
  panel([[-.04,.44,.5,.018,s*.25],[.26,.68,.86,.036,s*.304],[.58,.983,1.06,.021,s*.324]],ice);
  trim([[.245,.405,-.1],[.315,.6,.15],[.345,.84,.4],[.34,.93,.5]],.014,led,accent);
  for(let i=0;i<3;i++)strut([.326,.809+i*.062,.18],[.342,.884+i*.052,.33],.014,carbon);
  panel([[.37,.895,.94,.063,s*.345],[.65,.92,.979,.142,s*.341],[.82,.94,.96,.04,s*.318]],carbon,metal);
  trim([[.47,.933,.39],[.485,.97,.65],[.346,.957,.82]],.012,led,accent);
  trim([[.068,.992,1.075],[.18,1.015,1.02],[.288,1.081,.877]],.04,rubber);
  trim([[.069,1.009,1.098],[.183,1.033,1.042],[.31,1.103,.86]],.018,0xc6ffff,light);
  trim([[.072,1.064,1.044],[.194,1.122,.93],[.285,1.18,.72]],.017,ice,light);
  // High collector and paired underseat cans. The pipe curves up
  // ahead of the tire and stays inside the tail on the way back.
  trim([[.152,.48,-.06],[.141,.699,-.324],[.115,.898,-.604],[.096,.963,-.879]],.041,steel,metal);
  strut([.096,.96,-.82],[.096,1.012,-1.17],.077,carbon,metal,.087,18);
  strut([.096,1.003,-1.13],[.096,1.022,-1.229],.09,steel,metal,.087,20);
  strut([.096,1.022,-1.23],[.096,1.024,-1.236],.072,0x060811,0,.072,20);
  strut([.096,1.024,-1.237],[.096,1.025,-1.24],.042,0x82250a,5,.042,14);
  trim([[.025,1.128,-1.226],[.144,1.169,-1.216],[.254,1.157,-.974],[.27,1.108,-.86]],.04,rubber);
  trim([[.013,1.126,-1.263],[.15,1.174,-1.249],[.278,1.149,-.98],[.273,1.113,-.86]],.022,red,light);
  panel([[-1.193,1.078,1.173,.037,.169*s],[-.957,.958,1.143,.066,.246*s],[-.556,.904,1.007,.034,.206*s]],fairing);
  trim([[.115,1.087,-1.185],[.237,1.082,-1.03],[.265,1.009,-.766]],.014,led,accent)
 }
 bake(root,'Fairings');
 // The cockpit sits in camera space so neither the windscreen nor the
 // gloves can obscure the road at a vertical tangent or on narrow phones.
 panel([[-.25,-.15,-.03,.21],[-.05,-.08,0,.25],[.12,-.22,-.025,.29]],fairing);
 panel([[-.12,-.12,.062,.166],[.012,-.12,.052,.175]],rubber,0);
 for(let i=-6;i<=6;i++){
  beam([i*.021,.011,.018],[i*.021,.033-.005*Math.abs(i),.013],.007,i>3?red:led,i+12)
 }
 for(const s of [-1,1]){
  beam([s*.1,-.042,0],[s*.57,-.042,.056],.025,steel,metal);
  beam([s*.327,-.042,.031],[s*.563,-.042,.056],.035,rubber);
  beam([s*.239,-.082,.034],[s*.239,-.014,.034],.054,gold,metal);
  beam([s*.239,-.014,.034],[s*.239,-.005,.034],.036,steel,metal);
  bar([[s*.24,-.01,-.031],[s*.36,.014,-.05],[s*.555,.006,-.033]],.01,ice,metal);
  panel([[-.077,-.16,-.095,.028,s*.19],[.08,-.18,-.099,.099,s*.294],[.2,-.26,-.13,.056,s*.355]],fairing);
  bar([[s*.143,.048,-.082],[s*.217,.134,-.133],[s*.347,.087,-.075],[s*.56,-.021,.012]],.009,steel,metal)
 }
 bake(cockpit,'Clip-ons');
 function position(parent,lean,travel,burst){
  root.position.copy(parent.position);
  root.quaternion.copy(parent.quaternion);
  root.rotateZ(lean);
  for(const wheel of wheels)wheel.rotation.x=travel/wheel.userData.radius;
  material.uniforms.boost.value=burst
 }
 if(hand)for(const s of [-1,1]){
  const arm=hand.clone();
  arm.quaternion.setFromUnitVectors(new V(0,-1,0),new V(-s*.49,.47,-.79).normalize());
  arm.rotateY(s*.42);
  arm.scale.set(s/600,1/600,1/600);
  arm.position.set(s*.435,-.036,.041).add(new V(0,145,-8).multiply(arm.scale).applyQuaternion(arm.quaternion));
  cockpit.add(arm)
 }
 cockpit.visible=false;
 function view(cam,lean,speed){
  material.uniforms.speed.value=speed*12/41;
  const half=.73*Math.tan(cam.fov*PI/360);
  const size=Math.min(1.35,half/.6,half*cam.aspect/.746);
  cockpit.scale.setScalar(size*.54);
  cockpit.position.set(0,-.733*half,-.73).multiplyScalar(.54).applyQuaternion(cam.quaternion).add(cam.position);
  cockpit.quaternion.copy(cam.quaternion);cockpit.rotateZ(-lean*.55)
 }
 return {root,cockpit,position,view,setLook(look){
  material.uniforms.stripe.value.setHex(look.glow??(look.hero==='scarlett'?0xff3891:led))
 }}
}
