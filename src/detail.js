import * as T from 'three';
import {height} from './layout.js';

const {sin,cos,PI,min,max,exp}=Math;
const tau=Math.PI*2;
// Billboards for dust, jet wash and drifting seeds. Timing lives in world
// space so wind and footsteps continue naturally as the camera swings.
export function createDetail(scene){
 const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
 const centers=new T.InstancedBufferAttribute(new Float32Array(256*4),4);
 const shades=new T.InstancedBufferAttribute(new Float32Array(256*4),4);
 geo.setAttribute('centerRadius',centers);geo.setAttribute('ink',shades);
 const mat=new T.ShaderMaterial({depthWrite:false,transparent:true,
  vertexShader:`
   attribute vec4 centerRadius,ink;
   varying vec2 q;
   varying vec4 tint;
   void main(){
    vec4 pos=modelViewMatrix*vec4(centerRadius.xyz,1.);
    pos.xy+=position.xy*centerRadius.w;
    q=uv*2.-1.;tint=ink;
    gl_Position=projectionMatrix*pos;
   }`,
  fragmentShader:`
   varying vec2 q;
   varying vec4 tint;
   void main(){
    float r=max(0.,1.-dot(q,q));
    float soft=r*r*(.81+.19*sin(q.x*8.+q.y*12.));
    float light=pow(r,12.)+.43*soft;
    gl_FragColor=vec4(tint.rgb,abs(tint.a)*(tint.a<0.?soft:light));
    #include <colorspace_fragment>
   }`});
 const motes=new T.Mesh(geo,mat);motes.frustumCulled=false;motes.renderOrder=2;scene.add(motes);
 let cursor=0;
 function put(x,y,z,size,r,g,b,a){
  if(cursor>=256||size<=.001)return;
  centers.setXYZW(cursor,x,y,z,size);shades.setXYZW(cursor++,r,g,b,a);
 }
 let seed=468;
 const rand=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296);
 const drift=Array.from({length:136},()=>{
  const a=rand()*tau,r=Math.sqrt(rand())*23,x=r*cos(a),z=r*sin(a);
  return {x,z,y:height(x,z)+.3+rand()*2.98,s:.08+rand()*.17,phase:rand()*tau};
 });
 const puffs=[];
 function event(kind,p){
  const step=kind==='step',land=kind==='land',jet=kind==='jetjump'||kind==='jetpack';
  if(!step&&!land&&!jet&&kind!=='jump')return;
  const s=Math.floor((p.stride+.51)/PI)%2?1:-1;
  const side=step?.18*s:0;
  const x=p.x+side*cos(p.angle),z=p.z-side*sin(p.angle);
  for(let k=0;k<(step?3:jet?22:12);k++){
   const a=rand()*tau,r=(step?.14:.32)+.21*rand(),v=(jet?4.8:land?2.2:1.12)*(.44+.56*rand());
   puffs.push({x:x+cos(a)*r,y:height(x,z)+.13,z:z+sin(a)*r,vx:cos(a)*v-p.vx*.12,vz:sin(a)*v-p.vz*.12,
     vy:(.45+rand())*(jet?1.5:.7),s:(step?.64:jet?1.66:.91)*(.55+rand()*.7),age:0,rate:(step?2.9:1.65)*(.85+.3*rand()),jet})
  }
 }
 function draw(dt,t,p,reduced){
  cursor=0;
  if(reduced)puffs.length=0;
  for(let i=puffs.length-1;i>=0;i--){
   const a=puffs[i];
   a.age+=dt*a.rate;
   if(a.age>=1){puffs.splice(i,1);continue}
   const u=a.age;
   a.x+=a.vx*dt;a.z+=a.vz*dt;a.y+=a.vy*dt;a.vx*=exp(-dt*2.1);a.vz*=exp(-dt*2.1);
   put(a.x,a.y,a.z,a.s*(.39+1.36*u),a.jet?.67:1.,a.jet?.95:.84,a.jet?1.:.49,-.65*(1-u)**2)
  }
  if(!reduced&&!p.jetpack)for(const f of drift){
   const fade=min(1,1.4-.005*((f.x-p.x)**2+(f.z-p.z)**2));
   if(fade<=0)continue;
   const k=t*.77+f.phase;
   put(f.x+1.38*sin(k),f.y+.32*cos(1.41*k),f.z+.69*cos(k),f.s*(1+.28*sin(2*k)),1.,1.,.68,fade*(.44+.27*cos(3*k)));
  }
  geo.instanceCount=cursor;motes.visible=cursor>0;
  if(cursor)centers.needsUpdate=shades.needsUpdate=true
 }
 return {event,draw,reset(){puffs.length=0}}
}

export function createShield(scene){
 const uniforms={clock:{value:0},energy:{value:0}};
 const shell=new T.Mesh(new T.SphereGeometry(1.34,36,26),new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms,
  vertexShader:`
   varying vec3 eye,n;
   varying vec2 st;
   void main(){
    n=normalMatrix*normal;st=uv;
    vec4 p=modelViewMatrix*vec4(position,1.);
    eye=-p.xyz;gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   uniform float clock,energy;
   varying vec3 eye,n;
   varying vec2 st;
   void main(){
    float facing=abs(dot(normalize(n),normalize(eye)));
    float fresnel=pow(1.-facing,3.);
    vec2 u=st*vec2(22.,12.702);
    u.x+=clock*.67;
    vec2 f=vec2(1.,1.73205);
    vec2 a=mod(u,f)-.5*f,b=mod(u+.5*f,f)-.5*f;
    vec2 h=abs(dot(a,a)<dot(b,b)?a:b);
    float cell=dot(h,vec2(.5,.866025));
    float edge=smoothstep(.455,.495,max(cell,h.x));
    float wave=pow(.5+.5*sin(15.*st.y-3.*clock),12.);
    float opacity=(.53*fresnel+.058+.15*edge+.15*wave)*(1.-smoothstep(.3,.81,facing));
    vec3 c=mix(vec3(.01,.69,1.),vec3(1.,.86,.23),wave);
    c+=fresnel*.71;
    gl_FragColor=vec4(c,opacity*energy);
    #include <colorspace_fragment>
   }`
 }));
 shell.scale.y=1.075;
 scene.add(shell);
 return (t,p,win,reduced)=>{
  shell.visible=p.power>0&&!win;
  if(!shell.visible)return;
  shell.position.set(p.x,p.y+1.15,p.z);
  uniforms.clock.value=reduced?0:t;
  uniforms.energy.value=min(1,p.power*3,(6-p.power)*5);
 }
}
