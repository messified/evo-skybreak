import * as THREE from 'three';
import {stages} from './stages.js';

// Tileable brush grain. The large dabs break up the verge, shorter strokes
// catch light on the grass, and the fine grain gives the path a sandy finish.
function meadowGrain() {
  const n=256, data=new Uint8Array(n*n*4);
  let seed=23;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<data.length;i+=4){
    data[i]=data[i+1]=data[i+2]=128;
    data[i+3]=rand()*255;
  }
  function dab(x,z,width,len,angle,c,strength) {
    const u=Math.cos(angle), v=Math.sin(angle);
    const w=Math.ceil(Math.abs(u*width)+Math.abs(v*len));
    const h=Math.ceil(Math.abs(v*width)+Math.abs(u*len));
    for(let j=-h;j<=h;j++)for(let i=-w;i<=w;i++){
      const d=1-((i*u+j*v)/width)**2-((i*v-j*u)/len)**2;
      if(d<=0)continue;
      const k=(((z+j)&255)*n+((x+i)&255))*4+c;
      data[k]=Math.min(255,Math.max(0,data[k]+strength*d));
    }
  }
  for(let i=0;i<3700;i++){
    const x=rand()*n|0,z=rand()*n|0,a=.35*Math.sin(z*Math.PI/64)+rand()*.75;
    const size=1+rand()*2.5;
    if(i<900)dab(x,z,size*2,size*4,a,0,116*(rand()-.5));
    dab(x,z,size*.45,size*1.4,a,1,214*(rand()-.45));
    dab(x,z,size*.52,size*.67,a,2,218*(rand()-.55));
  }
  const tex=new THREE.DataTexture(data,n,n);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.magFilter=THREE.LinearFilter;
  tex.minFilter=THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;
  tex.needsUpdate=true;
  return tex;
}

export function createGround(scene, {height, rings, obstacles, spawn, stage=0}) {
  const {sin, cos, sqrt, hypot, PI, floor, min, max} = Math, tau = PI*2;
  const {grass:meadow,leaf:blossom}=stages[stage];
  let seed = 0x19a3c10 + 83*stage;
  const r = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const range = (a,b) => a+(b-a)*r(), pick = a => a[floor(r()*a.length)];
  const smooth = THREE.MathUtils.smoothstep;
  const colors = new Map();
  function col(c) {
    if (c.isColor) return c;
    if (!colors.has(c)) colors.set(c,new THREE.Color(c));
    return colors.get(c);
  }
  const slate = 0x285471, dark=0x203552, cream=0xffebc6, chalk=0xfff7db;
  const pale=0xd3d8bf, gold=0xffb033, goldHi=0xffed98, core=0x51fff0;
  const group = new THREE.Group();
  group.name='Sunstone gardens';
  scene.add(group);

  // Geometry is batched by material and motion. The triangular faces have
  // continuous colour at shared vertices, with just a hint of faceting.
  const solid = new THREE.MeshLambertMaterial({vertexColors:true});
  const unlit = new THREE.MeshBasicMaterial({vertexColors:true});
  const makeBatch = (custom=false) => ({xyz:[],rgb:[],extra:custom?[]:null});
  const land=makeBatch(true), stone=makeBatch(), lights=makeBatch(), plants=makeBatch(true);
  const gems=makeBatch(), quartz=makeBatch(), canopy=makeBatch(true);
  const clock={value:0};
  function pack(batch,name,material=solid) {
    if(!batch.xyz.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(batch.xyz,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(batch.rgb,3));
    g.computeVertexNormals();
    if(batch.extra){
      const data=new THREE.Float32BufferAttribute(batch.extra,4);
      g.setAttribute('detail',data);
      if(batch===canopy||batch===land){
        const normal=g.attributes.normal;
        for(let i=0;i<normal.count;i++)if(data.getW(i)>0){
          normal.setXYZ(i,data.getX(i),data.getY(i),data.getZ(i));
        }
      }
    }
    const m = new THREE.Mesh(g,material);
    m.name=name;
    group.add(m);
    batch.xyz = batch.rgb = batch.extra = null;
    return m;
  }
  function point(batch,p,c,k) {
    const v=col(c);
    batch.xyz.push(p[0],p[1],p[2]);
    batch.rgb.push(v.r*k,v.g*k,v.b*k);
    if(batch.extra)batch.extra.push(p[3]??0,p[4]??0,p[5]??0,p[6]??0);
  }
  function tri(batch,a,b,c,u,v=u,w=u,k=1) {
    point(batch,a,u,k); point(batch,b,v,k); point(batch,c,w,k);
  }
  function strip(batch,top,bot,c,bottom=c,variation=0,loop=true) {
    const n=top.length;
    for(let i=0;i<n-(loop?0:1);i++) {
      const j=(i+1)%n, tone=1+variation*(r()-.5);
      tri(batch,top[i],bot[i],bot[j],c,bottom,bottom,tone);
      tri(batch,top[i],bot[j],top[j],c,bottom,c,tone);
    }
  }
  function cap(batch,pts,p,c,reverse=false) {
    for(let i=0;i<pts.length;i++) {
      const j=(i+1)%pts.length;
      tri(batch,p,pts[reverse?j:i],pts[reverse?i:j],c);
    }
  }
  function hoop(x,y,z,rad,n=8,a=0) {
    const pts=[];
    for(let i=0;i<n;i++) pts.push([x+rad*sin(a+i*tau/n),y,z+rad*cos(a+i*tau/n)]);
    return pts;
  }
  function post(x,y,z,w,v,h,c,n=8,a=0,dx=0,dz=0,lid=true,batch=stone) {
    const top=hoop(x+dx,y+h,z+dz,v,n,a), bottom=hoop(x,y,z,w,n,a);
    strip(batch,top,bottom,c,col(c).clone().multiplyScalar(.81),.07);
    if(lid) cap(batch,top,[x+dx,y+h,z+dz],c);
  }
  const curve = new THREE.CatmullRomCurve3([spawn,...rings].map(([x,z])=>new THREE.Vector3(x,0,z)));
  const trail = curve.getPoints(rings.length*5).map(({x,z})=>[x,z]);
  const edges = trail.slice(1).map(([x,z],i)=>{
    const [a,b]=trail[i], u=x-a, v=z-b;
    return {a,b,u,v,q:1/max(1e-5,u*u+v*v)};
  });
  function trackDistance(x,z) {
    let best=1e4;
    for(const {a,b,u,v,q} of edges) {
      const dx=x-a, dz=z-b, t=max(0,min(1,(dx*u+dz*v)*q));
      const d=(dx-u*t)**2 + (dz-v*t)**2;
      if(d<best)best=d;
    }
    return sqrt(best);
  }
  function shade(x,z) {
    let k=1;
    for(const o of obstacles) {
      const u=(x-o.x)/o.r,v=(z-o.z)/o.r;
      if(u>1.9||v>1.9||u< -3.45||v< -3.45)continue;
      const tree=o.type==='tree';
      const p=(.84*u+.54*v+(tree?1.58:.98))/(tree?1.62:1.71);
      const q=(.84*v-.54*u)/(tree?1.47:1.02);
      k *= .48+.52*smooth(p*p+q*q+.093*sin(u*8)*cos(v*7),.53,1.16);
      k *= .37+.63*smooth(u*u+v*v,.2,1.74);
    }
    const margin=hypot(x-spawn[0]+.075,z-spawn[1]+.06);
    k*=.47+.53*smooth(margin,2.97,3.48);
    return k;
  }
  function lawnPoint(x,z) {
    const lane=trackDistance(x,z)-1.4-.104*sin(.67*z+x*.23)-.08*sin(.86*x-z*.34);
    const field=.14*sin(.5*x+.63*z)+.11*sin(.4*z-.26*x)+.14*sin(x*.86-z*.13)+.07*sin(x*1.73+z*1.12);
    const leaf=col(meadow[0]).clone().lerp(col(meadow[1]),max(0,min(1,.46+field+range(-.045,.045))));
    const nx=height(x-.04,z)-height(x+.04,z),nz=height(x,z-.04)-height(x,z+.04);
    const inv=1/hypot(nx,.08,nz);
    return [x,height(x,z),z,nx*inv,.08*inv,nz*inv,1,leaf,lane,shade(x,z)];
  }
  // Each ring has six additional samples, so triangle density stays
  // approximately constant from the middle to the edge of the island.
  const laneData=[];
  function patch(a,b,c) {
    tri(land,a,b,c,a[7],b[7],c[7]);
    laneData.push(a[8],a[9],b[8],b[9],c[8],c[9]);
  }
  let last=[lawnPoint(0,0)];
  const rows=51;
  for(let j=1;j<=rows;j++) {
    const next=[], count=j*6;
    for(let i=0;i<count;i++) {
      const angle=tau*(i+(j===rows?0:range(-.20,.20)))/count;
      const radius=(26/rows)*(j+(j===rows?0:range(-.18,.18)));
      const x=radius*sin(angle), z=radius*cos(angle);
      next.push(lawnPoint(x,z));
    }
    let a=0,b=0;
    while(b<count||j>1&&a<last.length) {
      const p=last[a%last.length], q=next[b%count];
      if(j===1||(b+1)/count<=(a+1)/last.length) {
        patch(p,q,next[(b+1)%count]); b++;
      } else {patch(p,q,last[(a+1)%last.length]); a++;}
    }
    last=next;
  }
  // Layers continue over the lip, so there's always a real cliff even
  // when the view skims the edge of the play area.
  const shoulder=last.map(([x,y,z])=>[x,y-.43,z]);
  const basalt=last.map(([x,y,z])=>[x*.965,y-range(1.8,2.6),z*.965]);
  const deep=last.map(([x,y,z])=>[x*.83,y-range(5,9),z*.83]);
  strip(stone,last,shoulder,0x338261,0x386562,.3);
  strip(stone,shoulder,basalt,0x627688,0x465375,.24);
  strip(stone,basalt,deep,0x465375,0x314264,.21);
  const turf=solid.clone(),grain=meadowGrain();
  turf.onBeforeCompile=s=>{
    s.uniforms.grain={value:grain};
    s.vertexShader='attribute vec2 verge; varying vec4 meadow;\n'+s.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nmeadow=vec4(position.xz,verge);');
    s.fragmentShader='uniform sampler2D grain; varying vec4 meadow;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec4 n=texture2D(grain,meadow.xy*.14)-.5;
      float cloud=texture2D(grain,meadow.xy*.041).r-.5;
      float d=meadow.z+.43*n.r+.19*n.g+.08*n.a;
      vec3 grass=diffuseColor.rgb*(.98+n.g*.49+n.r*.24+n.a*.08+cloud*.28);
      grass*=.81+.19*smoothstep(.0,.46,d);
      vec3 sand=mix(vec3(.97,.665,.255),vec3(.60,.285,.092),smoothstep(-1.1,.07,d));
      sand*=1.+n.b*.38+n.a*.13+n.r*.23+cloud*.13;
      sand+=vec3(.10,.07,.045)*smoothstep(.18,.32,n.b);
      vec3 albedo=mix(sand,grass,smoothstep(-.105,.085,d));
      diffuseColor.rgb=albedo*mix(vec3(.64,.84,1.)*meadow.w,vec3(1.),meadow.w*meadow.w);
    `);
  };
  const terrain=pack(land,'Meadow and winding sun trail',turf);
  terrain.geometry.setAttribute('verge',new THREE.Float32BufferAttribute(laneData,2));

  // Inlaid circular masonry follows the underlying slope. Split the broad
  // paving into separate stones with chamfers and warm/cool metal accents.
  function band(x,z,r0,r1,lift,c,steps,a=0,b=tau,batch=stone,outerLift=lift) {
    const inner=[],outer=[];
    for(let i=0;i<=steps;i++) {
      const t=a+(b-a)*i/steps;
      const u=x+r0*sin(t), v=z+r0*cos(t), q=x+r1*sin(t), f=z+r1*cos(t);
      inner.push([u,height(u,v)+lift,v]);
      outer.push([q,height(q,f)+outerLift,f]);
    }
    if(r0===0) {
      for(let i=0;i<steps;i++) tri(batch,inner[0],outer[i],outer[i+1],c);
    } else strip(batch,inner,outer,c,c,0,false);
  }
  band(0,0,25.13,25.30,.014,gold,192,0,tau,stone,.078);
  band(0,0,25.30,25.97,.078,slate,192);
  band(0,0,25.97,26.06,.078,gold,192,0,tau,stone,.115);
  band(0,0,26.06,26.06,.115,pale,192,0,tau,stone,-.30);
  band(0,0,26.06,26.06,-.30,slate,192,0,tau,stone,-.55);
  for(let i=0;i<64;i++) {
    const a=i*tau/64,b=(i+1)*tau/64;
    band(0,0,25.32,25.94,.101,pick([cream,chalk,pale]),3,a+.001,b-.001);
    band(0,0,25.57,25.72,.112,i%4===0?core:gold,3,a+.009,b-.009,lights);
  }
  const [sx,sz] = spawn;
  function pad(inner,outer,dy,c,batch=stone) {
    band(sx,sz,inner,outer,dy,c,64,0,tau,batch);
  }
  pad(0,.82,.03,dark);
  pad(.68,.707,.044,core,lights);
  pad(.77,.82,.044,slate);
  pad(.82,.92,.034,gold);
  pad(.92,1.77,.025,0x91a49e);
  pad(1.77,2.11,.028,dark);
  pad(1.84,1.98,.038,core,lights);
  pad(2.11,2.22,.035,gold);
  pad(2.22,2.98,.022,slate);
  pad(2.98,3.08,.033,gold);
  band(sx,sz,3.08,3.145,.033,dark,64,0,tau,stone,-.012);
  for(let i=0;i<16;i++) {
    const a=i*tau/16,b=(i+1)*tau/16;
    band(sx,sz,.92,1.77,.038,cream,4,a+.012,b-.012);
    band(sx,sz,2.22,2.98,.042,pale,4,a+.01,b-.01);
    band(sx,sz,2.29,2.90,.056,i%4?chalk:goldHi,4,a+.026,b-.026);
    if(i%2===0){
      // Compass points, inset around the area where the player stands.
      const tile=(r,t,y)=>{
        const x=sx+r*sin(t),z=sz+r*cos(t);
        return [x,height(x,z)+y,z];
      };
      const kite=(width,len,y,color,batch)=>{
        const top=tile(2.62-len,a,y),heel=tile(2.62+len,a,y);
        const left=tile(2.69,a-width,y),right=tile(2.69,a+width,y);
        tri(batch,top,left,heel,color);
        tri(batch,top,heel,right,color);
      };
      kite(.076,.32,.074,slate,stone);
      kite(.037,.177,.088,i%4?gold:core,lights);
    }
    band(sx,sz,1.58,1.605,.055,gold,4,a+.024,b-.024);
  }
  // Interrupted sandstone pavers at the sides of the trail.
  function paver(x,z,a,w,h,c) {
    const poly=[],edge=[];
    for(const [u,v] of [[-.74,1],[.76,1],[1,.55],[1,-.79],[.75,-1],[-.72,-1],[-1,-.68],[-1,.61]]) {
      const X=x+w*u*cos(a)+h*v*sin(a), Z=z+h*v*cos(a)-w*u*sin(a);
      const b=height(X,Z);
      poly.push([x+(X-x)*.9,b+.034,z+(Z-z)*.9]);
      edge.push([X,b+.009,Z]);
    }
    strip(stone,poly,edge,c,0xc48644,.13);
    cap(stone,poly,[x,height(x,z)+.04,z],c);
  }
  for(let i=4;i<trail.length-1;i++) {
    if(r()<.29)continue;
    const [x,z]=trail[i],a=Math.atan2(trail[i+1][0]-x,trail[i+1][1]-z);
    const sign=pick([-1,1]), side=range(.55,1.17)*sign;
    paver(x+side*cos(a),z-side*sin(a),a+range(-.13,.13),range(.20,.46),range(.14,.23),pick([0xffefb6,0xf5c679,0xeab774]));
    if(r()<.45)paver(x-.25*side*cos(a),z+.25*side*sin(a),a,range(.18,.38),.16,0xffdf96);
  }
  // Tiny pale chips collect along the worn edges, away from the running line.
  for(let i=4;i<trail.length-1;i++){
    const [x,z]=trail[i],a=Math.atan2(trail[i+1][0]-x,trail[i+1][1]-z);
    for(let j=0;j<6;j++){
      const d=pick([-1,1])*range(.59,1.53),k=range(-.6,.6);
      const X=x+d*cos(a)+k*sin(a),Z=z-d*sin(a)+k*cos(a);
      const size=range(.025,.094),y=height(X,Z)+.015;
      const pts=hoop(X,y,Z,size,4,j);
      cap(stone,pts,[X,y+.36*size,Z],pick([0xfbdca5,0xffefbc,0xd18d4c]));
    }
  }

  function boulder(x,y,z,size) {
    const angle=r(), c=pick([0x78868b,0x7c9093,0x596f79,0x85a39a]);
    const bottom=hoop(x,y-size*.40,z,size,6,angle);
    const middle=hoop(x,y+size*.32,z,size*.91,6,angle);
    const top=hoop(x+.14*size,y+size*.69,z,size*.58,6,angle);
    strip(stone,middle,bottom,c,slate,.15);
    strip(stone,top,middle,pale,c,.21);
    cap(stone,top,[x+.1*size,y+size*.74,z],pale);
  }
  function shard(x,y,z,w,h,dx,dz,hover=false) {
    const batch=hover?gems:quartz;
    const toe=hoop(x,y,z,hover?w*.05:w*.8,6,.29);
    const edge=hoop(x+dx*.64,y+h*.62,z+dz*.64,w,6,.29);
    const tip=[x+dx,y+h,z+dz];
    for(let i=0;i<6;i++) {
      const j=(i+1)%6, c=[0x1adbcf,0x5ffff2,0x31d8d3,0x397bd6,0x0cb7d8,0x90fff4][i];
      tri(batch,edge[i],toe[i],toe[j],c,0x302684,0x0878b5);
      tri(batch,edge[i],toe[j],edge[j],c,0x0878b5,c);
      tri(batch,tip,edge[i],edge[j],0xeeffff,c,c);
    }
  }
  function monolith(x,y,z,R,H) {
    function layer(level,end,r0,r1,color,batch=stone) {
      post(x,y+level*H,z,r0*R,r1*R,(end-level)*H,color,8,PI/8,0,0,true,batch);
    }
    layer(-.17,.11,1,.95,slate);
    layer(.11,.153,.94,.85,gold);
    layer(.153,.207,.855,.792,cream);
    layer(.207,.26,.72,.71,dark);
    layer(.26,.293,.707,.694,core,lights);
    layer(.293,.48,.72,.54,chalk);
    layer(.48,.525,.55,.58,gold);
    layer(.525,.572,.58,.48,slate);
    layer(.572,.579,.342,.342,core,lights);
    layer(.569,.586,.493,.474,gold);
    layer(.586,.602,.406,.381,dark);
    layer(.602,.608,.318,.318,core,lights);
    // Recessed tracery and a glowing keystone on each face of the drum.
    for(let i=0;i<8;i++) {
      const a=i*PI/4,u=sin(a),v=cos(a);
      const at=(l,s,k)=>[x+R*(u*l+v*s),y+k*H,z+R*(v*l-u*s)];
      const facet=[at(.659,0,.311),at(.594,.091,.384),at(.524,0,.475),at(.594,-.091,.384)];
      tri(stone,facet[0],facet[1],facet[2],gold);
      tri(stone,facet[0],facet[2],facet[3],goldHi);
      const inset=[at(.65,0,.339),at(.603,.05,.386),at(.555,0,.447),at(.603,-.05,.386)];
      tri(lights,inset[0],inset[1],inset[2],0x28b9c8);
      tri(lights,inset[0],inset[2],inset[3],0x49fff4);
    }
    for(let i=0;i<4;i++) {
      const a=i*PI/2+PI*.25, u=sin(a), v=cos(a);
      post(x+u*R*.76,y+.122*H,z+v*R*.76,.22*R,.149*R,H*.38,pale,4,a,-.22*R*u,-.22*R*v);
      const xx=x+.54*R*u, zz=z+.54*R*v;
      post(xx,y+.502*H,zz,.155*R,.097*R,H*.154,cream,4,a);
      post(xx,y+.656*H,zz,.104*R,.094*R,H*.029,gold,4,a);
      post(xx,y+.685*H,zz,.09*R,.086*R,H*.026,core,4,a,0,0,true,lights);
      post(xx,y+.711*H,zz,.092*R,.008*R,H*.072,gold,4,a,-.048*R*u,-.048*R*v);
    }
    shard(x,y+H*.638,z,R*.297,H*.36,0,0,true);
  }
  function crown(x,y,z,R,palette,theta) {
    const [low,main,high]=palette;
    const pointAt=(a,b,offset=0)=>{
      const u=sin(a)*cos(b),v=cos(a)*cos(b),w=sin(b);
      const bumps=1+.081*sin(a*5+theta*5)*cos(b)+.046*sin(a*3+b*5)*cos(b);
      const k=1/hypot(u,w*1.35,v);
      const hue=col(low).clone().lerp(col(main),smooth(w,-.9,.39))
        .lerp(col(high),smooth(w+.17*u,.22,1.12)*.93);
      return [x+R*(u*(bumps+offset)+.12*w),y+R*w*(.73*bumps+offset),z+R*v*(bumps+offset),
        u*k,w*1.35*k,v*k,1,hue];
    };
    // Lobed rounded foliage, trimmed with little fans of overlapping leaves.
    let ring;
    for(let j=0;j<=6;j++) {
      const next=[];
      for(let i=0;i<11;i++) next.push(pointAt(theta+tau*(i+.27*(j%2))/11,PI*(j/6-.5)));
      if(ring)for(let i=0;i<11;i++){
        const m=(i+1)%11,a=ring[i],b=ring[m],c=next[i],d=next[m];
        if(j>1)tri(canopy,c,a,b,c[7],a[7],b[7]);
        if(j<6)tri(canopy,c,b,d,c[7],b[7],d[7]);
      }
      ring=next;
    }
    for(let j=0;j<36;j++){
      const a=range(0,tau),b=range(-.44,1.26),s=range(.088,.187);
      for(let q=-1;q<=1;q++){
        const angle=a+q*s*.84;
        const root=pointAt(angle,b+.15,-.012);
        const tip=pointAt(angle+q*s,b-s*range(.74,1.65),.091);
        const left=pointAt(angle-s*.66,b,.083),right=pointAt(angle+s*.66,b,.083);
        const tone=range(.85,1.27);
        tri(canopy,root,left,tip,root[7],left[7],tip[7],tone);
        tri(canopy,root,tip,right,root[7],tip[7],right[7],tone*1.09);
      }
    }
  }
  function tree(x,y,z,R,H,red) {
    const palette=!stage?(red?[0x872057,0xf74350,0xffbd62]:[0x134162,0x11ac91,0xb6f26c]):
      red?[col(blossom).clone().multiplyScalar(.22),blossom,col(blossom).clone().lerp(col(0xffefd3),.56)]:
        [col(meadow[0]).clone().multiplyScalar(.48),meadow[0],meadow[1]];
    const wood=0x754055;
    let trunk=hoop(x,y-.27,z,R*.52,10,.24);
    for(const [h,dx,w,c] of [[.105,-.05,.33,0x683349],[.24,-.108,.249,0x92504d],[.39,-.13,.227,0x91514c],[.53,-.038,.183,0x6f3b45],[.72,.155,.1,0x50264a]]){
      const next=hoop(x+dx*R,y+H*h,z,w*R,10,.24+h*.42);
      strip(stone,next,trunk,c,wood,.21);
      trunk=next;
    }
    for(let i=0;i<5;i++) {
      const a=tau*i/5+.3,u=sin(a),v=cos(a);
      const h=range(.57,.73)*H;
      post(x-.08*R,y+.315*H,z,.146*R,.084*R,h-.315*H,wood,6,0,u*R*.76,v*R*.76,false);
      crown(x+u*R*.71,y+h,z+v*R*.71,R*range(.55,.79),palette,r());
      post(x+u*.71*R,y-.18,z+v*.71*R,.179*R,.091*R,H*.196+.14,wood,6,0,-u*.71*R-.07*R,-v*.71*R,false);
    }
    crown(x+.14*R,y+.753*H,z,R*.99,palette,.46);
    crown(x-.33*R,y+.826*H,z-.205*R,R*.6,palette,.23);
  }
  let treeCount=0;
  for(const {x,z,r:R,type} of obstacles) {
    const y=height(x,z);
    const tall=z< -12 || Math.abs(x)>17;
    const H=min(tall?6.3:3.72,R*(tall?3.04:2.26));
    if(type==='spire')monolith(x,y,z,R*.985,H);
    else if(type==='tree')tree(x,y,z,R,H,treeCount++%3!==1);
    else {
      shard(x,y-.22,z,R*.39,H*.84,.16*R,.13*R);
      for(let i=0;i<5;i++) {
        const a=tau*i/5+.43,u=sin(a),v=cos(a);
        shard(x+.468*R*u,y-.215,z+.468*R*v,R*.239,H*range(.34,.636),u*.47*R,v*.47*R);
      }
    }
    for(let i=0;i<8;i++) {
      const a=i*tau/8+.3,d=R*range(.71,.96);
      const u=x+sin(a)*d,v=z+cos(a)*d;
      if(type==='crystal' || i%3===0)boulder(u,height(u,v),v,R*range(.144,.31));
    }
  }

  // Low wildflowers, with pockets of denser colour under the landmarks.
  function grass(x,z,h,broad=false) {
    const y=height(x,z)-.027,base=stage?meadow[0]:pick([0x127752,0x208447,0x459535]);
    const tip=stage?meadow[1]:broad?pick([0x4de2ad,0x90ea80,0xb6ed45]):pick([0xc9ef65,0x8ee450,0x74da69,0xbdea68]);
    const light=.47+.53*shade(x,z);
    for(let i=0;i<(broad?8:5);i++) {
      const a=i*tau/5+r(),dx=sin(a),dz=cos(a),w=(broad?.191:.117)*h;
      const X=x+dx*h*.11,Z=z+dz*h*.11;
      const L=h*range(.63,1.25);
      const high=[X+dx*.85*L,y+L,Z+dz*.85*L,L];
      const foot=[X,y,Z];
      const left=[X+.34*dx*L-w*dz,y+L*.64,Z+.34*dz*L+w*dx,L*.36];
      const right=[X+.34*dx*L+w*dz,y+L*.64,Z+.34*dz*L-w*dx,L*.36];
      if(broad){
        const fold=[X+.29*dx*L,y+L*.78,Z+.29*dz*L,L*.58];
        tri(plants,foot,left,fold,base,0x209067,tip,light);
        tri(plants,fold,left,high,tip,0x209067,tip,light);
        tri(plants,foot,fold,right,base,tip,0x208966,light*.72);
        tri(plants,fold,high,right,tip,tip,0x389269,light*.72);
      }else{
        tri(plants,foot,left,right,base,base,base,light);
        tri(plants,left,high,right,base,tip,base,light);
      }
    }
  }
  function bloom(x,z,h,c) {
    const y=height(x,z)+h;
    const top=[x,y,z,h],center=[x,y+.04,z,h];
    tri(plants,[x-.012,y-h,z],[x+.012,y-h,z],top,0x23743e,0x23743e,0x8ec244);
    const heart=hoop(x,y+.014,z,h*.18,5);
    for(const p of heart)p.push(h);
    cap(plants,heart,center,0xffc116);
    for(let i=0;i<5;i++) {
      const a=tau*i/5, u=sin(a), v=cos(a);
      const outer=[x+u*h*.57,y+h*.14-v*h*.18,z+v*h*.57,h];
      const p=[x+(u*.35+v*.205)*h,y-v*h*.076,z+(v*.35-u*.205)*h,h];
      const q=[x+(u*.35-v*.205)*h,y-v*h*.076,z+(v*.35+u*.205)*h,h];
      tri(plants,top,q,outer,0xff9a41,c,c);
      tri(plants,top,outer,p,0xff9a41,c,c);
    }
  }
  for(const {x,z,r:R,type} of obstacles){
    for(let j=0;j<12;j++) {
      const a=tau*(j+r())/12, d=R*range(.76,1.09);
      const xx=x+sin(a)*d,zz=z+cos(a)*d;
      if(trackDistance(xx,zz)<1.57)continue;
      grass(xx,zz,range(.26,.62),true);
      if(type==='tree'||r()<.38)bloom(xx+.09,zz+.1,range(.27,.44),pick([0xfffbcc,0xff72be,0xffc523]));
    }
  }
  for(let i=0;i<2260;i++) {
    const a=r()*tau,d=24.9*sqrt(r()),x=sin(a)*d,z=cos(a)*d;
    if(hypot(x-sx,z-sz)<3.31)continue;
    const lane=trackDistance(x,z);
    if(lane<1.59)continue;
    const pocket=sin(x*.97-z*.65)+sin(z*1.48+x*.42);
    if(pocket<-.43 && lane>2.4) continue;
    const h=range(.11,.343);
    grass(x,z,h);
    if(pocket>.89 && r()<.31) {
      const c=pick([0xff5168,0xfff5de,0xfffaf1,0xffbb23,0xfb65b2,0x9b71ff]);
      for(let j=0;j<3;j++) {
        const X=x+range(-.27,.27),Z=z+range(-.27,.27);
        const size=range(.173,.301);
        grass(X,Z,size*1.21);
        bloom(X,Z,size,c);
      }
    }
    if(lane<2.1 && r()<.22)boulder(x,height(x,z)-.014,z,range(.065,.158));
  }
  // Keep the hero visible through the occasional foreground canopy or spire.
  // Cut a soft-edged opening only in fragments between the camera and EVO.
  const focus = {value:new THREE.Vector3()};
  const prop=solid.clone();
  for(const material of [prop,unlit]){
    material.onBeforeCompile = shader=>{
      shader.uniforms.heroFocus=focus;
      shader.vertexShader='varying vec3 gardenPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\ngardenPoint=(modelMatrix*vec4(transformed,1.)).xyz;');
      shader.fragmentShader='varying vec3 gardenPoint;uniform vec3 heroFocus;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
        #include <clipping_planes_fragment>
        vec3 axis=normalize(cameraPosition-heroFocus);
        vec3 delta=gardenPoint-heroFocus;
        float depth=dot(delta,axis);
        if(depth>.45 && delta.z>.65 && delta.y>-.94){
          float r=length(delta-axis*depth);
          float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
          if(r<1.35+.52*noise) discard;
        }`);
    }
  }
  pack(stone,'Pearlstone, sun gates and orchard trunks',prop);
  pack(lights,'Sunstone channels',unlit);
  function foliage(tall) {
    const mat=tall?solid.clone():new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
    mat.customProgramCacheKey=()=>tall?'sun-garden-tree':'sun-garden-blade';
    mat.onBeforeCompile=s=>{
      if(tall)prop.onBeforeCompile(s);
      s.uniforms.clock=clock;
      s.uniforms.heroFocus=focus;
      s.vertexShader='attribute vec4 detail; uniform float clock; uniform vec3 heroFocus;\n'+s.vertexShader.replace(
        '#include <begin_vertex>',`
          #include <begin_vertex>
          float gust=sin(clock*1.6+position.x*.73+position.z*.68);
          float breeze=sin(clock*3.1+position.z*1.5-position.x*.63);
          ${tall?`
            transformed.x+=.065*gust+.021*breeze;
            transformed.y+=.025*breeze;
          `:`
            float flex=detail.x;
            transformed.x+=flex*(.23*gust+.11*breeze+.08);
            transformed.z+=flex*.13*breeze;
            vec3 gap=position-(heroFocus-vec3(0.,1.18,0.));
            float push=flex*(1.-smoothstep(.12,1.37,dot(gap,gap)));
            transformed.xz+=gap.xz*push*1.32;
            transformed.y-=push*.68;
          `}
        `);
    };
    return mat;
  }
  pack(plants,'Windblown meadow grass and blossoms',foliage(false));
  pack(canopy,'Coral and jade crowns',foliage(true));
  // Wide soft highlights and a sky reflection move across the cut faces.
  const prism=solid.clone();
  prism.onBeforeCompile=s=>{
    prop.onBeforeCompile(s);
    s.uniforms.clock=clock;
    s.fragmentShader='uniform float clock;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eye=normalize(vViewPosition);
      float fresnel=pow(1.-clamp(dot(normal,eye),0.,1.),3.);
      float glint=clamp(dot(reflect(-eye,normal),normalize(vec3(-.15,.65,.72))),0.,1.);
      float band=.5+.5*sin(dot(gardenPoint,vec3(1.1,3.75,-.94))-clock*1.3);
      outgoingLight+=vec3(.36,.93,1.)*(.46*fresnel+pow(glint,9.)+.125*pow(band,8.));
      #include <opaque_fragment>
    `);
  };
  pack(quartz,'Glacial quartz',prism);
  const orbs=pack(gems,'Hover stones',prism);
  function draw(time,hero){
    clock.value=time;
    if(hero)focus.value.set(hero.x,hero.y+1.18,hero.z);
    if(orbs)orbs.position.y=sin(time*2.05)*.092;
  }
  draw.dispose=()=>{
    scene.remove(group);
    const materials=new Set();
    group.traverse(o=>{if(o.isMesh){o.geometry.dispose();materials.add(o.material)}});
    for(const m of materials)m.dispose();
    grain.dispose()
  };
  return draw;
}
