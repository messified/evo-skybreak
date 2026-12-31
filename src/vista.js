import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { atmosphereNoise } from './sky.js';

// Coordinates are world space. None of these islands belong to the playable ground.
export function createVista(scene) {
  const group = new THREE.Group();
  group.name = 'The outer isles';
  scene.add(group);
  let seed = 842151;
  const rand = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
  const range = (a,b) => a + rand() * (b-a);
  const pick = a => a[Math.floor(rand()*a.length)];
  const tau = Math.PI * 2;
  const colors = new Map();
  function ink(c) {
    if (!colors.has(c)) colors.set(c, new THREE.Color(c));
    return colors.get(c);
  }
  const basalt = [0x345078,0x325875,0x485780,0x3d6485,0x56689a,0x314767];
  const stone = 0xffefce, gold = 0xffb454, slate = 0x234259, core = 0x50ffef;
  const lawn = [0xa8e45a,0x84e27a,0x5dd88e,0x73e29e];
  const root = [0x136878,0x108078,0x1a9e80,0x508d62];
  const sun = [0xff855d,0xff6f78,0xff526a,0xff9c5e];
  const fir = [0x0b8983,0x159e85,0x1cb287,0x48ca90];

  // Batch by distance and side so the camera can discard earlier stretches.
  const sectors = Array.from({length:8},()=>[]);
  // Give the remote landscape a softer light response than the play field.
  // Camera distance and height below the cloud deck both add aerial haze.
  const brush={value:atmosphereNoise()}, breeze={value:0};
  // Let the very distant islands dip behind the horizon. Use the same
  // curvature for the waterfalls so the crest stays attached to the cliff.
  const curve=`
    float horizon(vec3 p){
      return 38.*smoothstep(79.,160.,length(cameraPosition.xz-p.xz));
    }`;
  const lit = new THREE.ShaderMaterial({
    vertexColors:true,uniforms:{brush,breeze},
    vertexShader:`
      uniform float breeze;
      ${curve}
      attribute float canopy;
      varying vec3 shade,rock;
      varying float haze,turf,rocky;
      void main(){
        vec3 p=position;
        p.y-=horizon(position);
        vec3 eye=cameraPosition-p;
        float d=length(eye);
        vec3 n=normalize(normal);
        float warm=dot(n,vec3(.49,.82,.29));
        float rim=pow(1.-abs(dot(n,normalize(eye))),3.);
        vec3 hemi=mix(vec3(.18,.29,.56),vec3(.61,.72,.84),.5+.5*n.y);
        vec3 light=hemi+vec3(.76,.61,.49)*smoothstep(-.32,.97,warm);
        turf=step(.27,color.g-color.b)*step(.13,color.g-color.r)*max(0.,n.y);
        rocky=step(color.r,color.b)*step(color.g,color.b)*step(color.b,.39);
        p.x+=canopy*.08*sin(.72*p.x+.56*p.z+breeze);
        shade=color*light+vec3(.07,.13,.18)*rim*max(0.,warm+.08);
        shade+=vec3(.019,.034,.061)*max(0.,.75-n.y);
        haze=1.-exp(-.000067*d*d-.021*max(0.,4.-p.y));
        rock=p;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform sampler2D brush;
      varying vec3 shade,rock;
      varying float haze,turf,rocky;
      void main(){
        vec2 uv=vec2(rock.x+rock.z*.54,rock.y+.41*rock.z-.08*rock.x);
        vec2 wash=texture2D(brush,uv*vec2(.042,.088)).rg-.5;
        vec2 moss=texture2D(brush,rock.xz*.078).rg;
        float field=smoothstep(.24,.74,moss.x*.72+moss.y*.28);
        vec3 albedo=shade*(1.+.48*wash.x+.31*wash.y);
        albedo=mix(albedo,shade*mix(vec3(.17,.55,.32),vec3(1.2,1.,.63),field),turf);
        float crack=smoothstep(.4,.52,fract(uv.y*.73+wash.x*.51));
        float cliff=texture2D(brush,uv*vec2(.19,.021)).g;
        albedo*=1.+rocky*(.63*(cliff-.5)+.15*(crack-.5));
        vec3 air=mix(vec3(.49,.76,.99),vec3(.19,.53,.99),smoothstep(-7.,29.,rock.y));
        gl_FragColor=vec4(mix(albedo,air,haze),1.);
        #include <colorspace_fragment>
      }`
  });
  let vertices = [], shades = [];
  const canopies=[];
  function point(p,c,v=1) {
    const u=ink(c);
    vertices.push(...p);
    shades.push(u.r*v,u.g*v,u.b*v);
  }
  function tri(a,b,c,tint,lum=1) {
    point(a,tint,lum); point(b,tint,lum); point(c,tint,lum);
  }
  function sides(a,b,colors,lightA=1,lightB=1) {
    for(let i=0;i<a.length;i++) {
      const j=(i+1)%a.length;
      const c=Array.isArray(colors)?colors[i]:colors;
      point(a[i],c,lightA); point(b[i],c,lightB); point(b[j],c,lightB);
      point(a[i],c,lightA); point(b[j],c,lightB); point(a[j],c,lightA);
    }
  }
  function disk(points,center,color,reverse=false) {
    for(let i=0;i<points.length;i++) {
      const j=(i+1)%points.length;
      tri(center,points[reverse?j:i],points[reverse?i:j],color);
    }
  }
  function shape() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(shades,3));
    g.computeVertexNormals();
    const pos=g.attributes.position,normal=g.attributes.normal;
    const wind=new Float32Array(pos.count),radial=new THREE.Vector3();
    for(const {start,end,x,y,z} of canopies)for(let j=start;j<end;j++){
      radial.set(pos.getX(j)-x,(pos.getY(j)-y)*1.68,pos.getZ(j)-z).normalize();
      normal.setXYZ(j,radial.x,radial.y,radial.z);
      wind[j]=1;
    }
    canopies.length=0;
    g.setAttribute('canopy',new THREE.BufferAttribute(wind,1));
    vertices=[]; shades=[];
    return g;
  }
  function batch(x,z) {
    const section=z < -134 ? 6 : z < -70 ? 4 : -1;
    sectors[section>=0 ? section+(x>0?1:0) : x < -46 ? 0 : x > 46 ? 3 : x < 0 ? 1 : 2].push(shape());
  }
  function hoop(x,y,z,r,n,theta=0) {
    const pts=[];
    for (let i=0;i<n;i++) {
      const t = theta + tau*i/n;
      pts.push([x+r*Math.sin(t),y,z+r*Math.cos(t)]);
    }
    return pts;
  }
  function taper(x,y,z,r1,r2,h,c,n=6,theta=0,dx=0,dz=0,cap=true) {
    const top=hoop(x+dx,y+h,z+dz,r2,n,theta);
    const bot=hoop(x,y,z,r1,n,theta);
    if(r2===0) {
      for(let i=0;i<n;i++) tri(top[i],bot[i],bot[(i+1)%n],c);
    } else if(r1===0) {
      for(let i=0;i<n;i++) tri(top[i],bot[i],top[(i+1)%n],c);
    } else sides(top,bot,c,1,0.78);
    if(cap && r2>0) disk(top,[x+dx,y+h,z+dz],c);
    if(cap && r1>0) disk(bot,[x,y,z],c,true);
  }
  function crown(x,y,z,r,c) {
    const start=vertices.length/3;
    const profile=[1,.81,.61,.16];
    const h=[-.12,.24,.48,.56];
    const theta=rand();
    const rings=profile.map((k,i)=>hoop(x+i*.06*r,y+r*h[i],z,r*k,7,theta));
    for(let i=1;i<rings.length;i++) sides(rings[i],rings[i-1],c,.66+i*.15,.5+i*.15);
    disk(rings[0],[x,y-r*.43,z],c,true);
    disk(rings[3],[x+.1*r,y+.59*r,z],c);
    canopies.push({start,end:vertices.length/3,x,y,z});
  }
  function tree(x,y,z,h,coral) {
    // Recess the trunk into a shaded moss bed and slope the outer edge.
    const r=h*(coral?.37:.205);
    disk(hoop(x-.11*h,y+.006,z-.08*h,r,7),[x,y+.08,z],0x3d9467);
    if(coral) {
      const lean=range(-.19,.19)*h;
      taper(x,y-.3,z,h*.07,h*.035,h*.98,0x724555,5,0,lean,0,false);
      for(const i of [-1,1]) {
        taper(x+lean*.45,y+.28*h,z,h*.043,h*.024,h*.45,0x724555,4,0,i*.34*h,0,false);
        crown(x+lean*.45+i*.34*h,y+h*range(.62,.83),z,h*range(.38,.55),pick(sun));
      }
      crown(x+lean,y+h,z,h*.56,pick(sun));
    } else {
      taper(x,y-.14,z,h*.05,h*.042,h*.5,0x345366,4,0,0,0,false);
      const c=pick(fir);
      for(let i=0;i<3;i++)
        taper(x,y+h*(.17+i*.21),z,h*(.24-i*.05),0,h*.48,i===2?pick(fir):c,6,i*.35);
    }
  }
  function pylon(x,y,z,h,broken=false) {
    // Tapered buttresses surround a strip of luminous glass. Open tips
    // on the oldest towers echo the detached shards under the cliffs.
    const unit=h/14;
    function layer(i,j,a,b,color,n=8,angle=Math.PI/8) {
      taper(x,y+i*unit,z,a*unit,b*unit,(j-i)*unit,color,n,angle);
    }
    layer(-.28,1.2,3.3,3.2,slate);
    layer(1.2,1.46,3.25,3.25,gold);
    layer(1.46,2.4,3.18,2.75,stone);
    layer(2.4,3.1,2.54,2.4,slate);
    layer(3.1,3.55,2.45,2.37,core);
    layer(3.55,10.3,2.35,1.24,stone);
    for(let i=0;i<4;i++) {
      const t=i*Math.PI*.5+Math.PI/4;
      const dx=Math.sin(t), dz=Math.cos(t);
      taper(x+dx*2.72*unit,y+2.1*unit,z+dz*2.72*unit,.67*unit,.31*unit,
        6.95*unit,0xcadfdc,4,t,-1.1*unit*dx,-1.1*unit*dz);
    }
    layer(10.29,11,1.3,1.52,slate);
    layer(11,11.3,1.55,1.58,gold);
    if(broken) {layer(11.3,11.6,1.59,1.59,0x379784);return;}
    layer(11.3,12.52,1.17,.7,core);
    layer(12.52,13.1,1.86,1.86,slate);
    layer(13.1,13.36,1.89,1.79,gold);
    layer(13.36,16.86,1.68,.42,stone);
    layer(16.86,17.7,.46,0,gold);
  }
  function shard(x,y,z,r,h,color) {
    taper(x,y-h*.44,z,0,r,h*.44,color);
    taper(x,y,z,r,0,h*.56,0x99fff3);
  }
  // An aqueduct with a stepped cornice and a gold keystone. Its open arch
  // frames the sky from the side, away from the hoops on the flight line.
  function aqueduct(x,y,z,r) {
    const yaw=x>0?-.57:.57, a=Math.cos(yaw), b=Math.sin(yaw);
    const at=(u,v,d=0)=>[x+r*(u*a+d*b),y+r*v,z+r*(d*a-u*b)];
    for(const side of [-1,1]) {
      const [px,,pz]=at(side,0);
      const level=(v,h,s,t,c)=>taper(px,y+r*v,pz,r*s,r*t,r*h,c,8,yaw+.39);
      level(-.08,.38,.52,.45,slate);
      level(.3,.09,.46,.46,gold);
      level(.39,.94,.43,.29,stone);
      level(1.33,.18,.36,.37,slate);
      level(1.51,.09,.37,.36,gold);
    }
    function quad(a,b,c,d,tint){tri(a,b,c,tint);tri(c,d,a,tint)}
    for(let i=0;i<13;i++){
      const t=i*Math.PI/13, u=(i+1)*Math.PI/13;
      const arch=(angle,radius,depth)=>at(Math.cos(angle)*radius,1.6+Math.sin(angle)*radius,depth);
      const key=i===6, d=key?.38:.27, high=key?1.51:1.31, low=key?.61:.72;
      const tint=key?gold:i%2?0xe8e7ce:stone;
      for(const sign of [1,-1]) {
        const p=sign>0?t:u,q=sign>0?u:t;
        quad(arch(p,high,d*sign),arch(q,high,d*sign),arch(q,low,d*sign),arch(p,low,d*sign),tint);
      }
      quad(arch(t,high,d),arch(t,high,-d),arch(u,high,-d),arch(u,high,d),key?gold:0x72cb82);
      quad(arch(u,low,d),arch(u,low,-d),arch(t,low,-d),arch(t,low,d),slate);
      if(key) for(const v of [t,u]){
        const [p,q]=v===t?[high,low]:[low,high];
        quad(arch(v,p,d),arch(v,q,d),arch(v,q,-d),arch(v,p,-d),gold);
      }
    }
    shard(x,y+r*3.64,z,r*.23,r*.81,0x36799b);
  }
  const riverPos=[], riverUV=[], riverColor=[];
  function fall(x,y,z,theta,width,h) {
    const a=Math.sin(theta),b=Math.cos(theta);
    const line=[
      [-1.5,-.015,1,1],[0,-.025,.99,1],[.55,-.18,.98,1],
      [.91,-.61,.95,1],[1.2,-1.15,.92,1],[1.66,-2.36,.88,.97],
      [2.08,-h*.25,.87,.9],[2.7,-h*.60,.79,.53],[3.15,-h,.73,0]
    ];
    const base=rand()*5;
    function vertex(i,t) {
      const [d,dy,k,alpha]=line[i], w=(t-.5)*width*k;
      riverPos.push(x+a*d+w*b,y+.12+dy,z+b*d-w*a);
      riverUV.push(t,base+dy*.072);
      riverColor.push(1,1,1,alpha);
    }
    for(let i=1;i<line.length;i++) {
      vertex(i-1,0);vertex(i,0);vertex(i,1);
      vertex(i-1,0);vertex(i,1);vertex(i-1,1);
    }
  }
  function island(x,y,z,r,h,{spire=0,falls=false,dense=false,natural=false,arch=false,crags=0,flow}={}) {
    const count=dense ? 16 : 11;
    const phi=Math.atan2(-x*.52,-z+10);
    const out=flow??(phi + (x>0?.31:-.31));
    const outline=Array.from({length:count},(_,i)=>{
      const angle=out+tau*(i-.5)/count;
      const R=i<2?r:r*range(.83,1.12);
      return [Math.sin(angle)*R,Math.cos(angle)*R];
    });
    const skewX=r*range(-.35,.35),skewZ=r*range(-.35,.35);
    const ring=(size,drop,jitter=0,shift=0)=>outline.map(([a,b])=>[
      x+size*a+skewX*shift,y-drop+range(-jitter,jitter),z+size*b+skewZ*shift
    ]);
    const turf=ring(.955,0), rim=ring(1,r*.044,r*.021);
    const lip=ring(.996,r*.122,r*.03), base=ring(.95,h*.23,h*.072,.06);
    const belly=ring(.68,h*.47,h*.136,.33), deep=ring(.35,h*.77,h*.11,.52);
    const pointy=ring(.052,h*.98,h*.051,1);
    const cliffs=outline.map(()=>pick(basalt));
    const grass=pick(lawn);
    disk(turf,[x,y,z],grass);
    sides(turf,rim,0x66c675); sides(rim,lip,0x237c69);
    sides(lip,base,cliffs,1.26,1); sides(base,belly,cliffs,1,.8);
    sides(belly,deep,cliffs,.8,.67); sides(deep,pointy,cliffs,.7,.64);
    disk(pointy,[x+skewX,y-h,z+skewZ],pick(basalt),true);

    if(falls) {
      const edge=r*Math.cos(Math.PI/count);
      const a=Math.sin(out),b=Math.cos(out);
      const w=Math.min(r*.26,3.8);
      const fx=x+a*edge, fz=z+b*edge;
      taper(fx-1.4*a,y-.1,fz-1.4*b,w*.78,w*.78,.19,0x4af2e1,10);
      fall(fx,y,fz,out,w,h*1.69);
      fall(fx-b*w*.7,y,fz+a*w*.7,out,w*.22,h*1.46);
    }

    for(let i=1;i<count;i++) {
      const [a,b]=outline[i], [c,d]=outline[(i+1)%count];
      const u=(a+c)*.5, v=(b+d)*.5;
      if(i>1 && i<count-1 && rand()<.68) {
        const rad=r*range(.088,.185), high=h*range(.29,.79);
        const bx=x+u*.88, bz=z+v*.88;
        taper(bx,y-high,bz,rad*.55,rad,high*.91,pick(basalt),5,rand());
        if(rand()<.55)
          taper(bx,y-high-rad*1.93,bz,0,rad*.56,rad*1.94,pick(basalt),5);
      }
      if(rand()<.77) {
        const l=h*range(.11,.57), offset=range(-.24,.24);
        const px=x+u*1.016,pz=z+v*1.016;
        taper(px+offset,y-l-r*.062,pz,0,r*.037,l,pick(root),4,0,-offset);
        taper(px+.4,y-l*.65-r*.064,pz-.1,0,r*.022,l*.65,pick(root),4);
      }
    }
    // Keep the major ruins visible by opening the forest in front of them.
    if(spire) {
      const side = x>0?1:-1;
      pylon(x-side*r*.14,y,z-r*.19,spire);
      pylon(x+side*r*.35,y,z+r*.035,spire*.47,true);
      if(spire>=17) {
        pylon(x-side*r*.52,y,z+.12*r,spire*.34,true);
        shard(x-side*r*.14,y+spire*1.37,z-r*.19,spire*.072,spire*.2,0x189bba);
      }
    }
    if(arch) aqueduct(x,y,z,r*.56);
    if(crags) for(let i=-1;i<=1;i++) {
      const px=x+r*i*.36, pz=z-r*(.36-.15*i*i);
      const s=i===0?1:(i<0?.47:.68), base=r*.3*s, tall=crags*s;
      const drift=(x>0?1:-1)*tall*.16;
      taper(px,y-.2,pz,base,base*.64,tall*.63,0x356b89,5,.4,drift*.45,0,false);
      taper(px+drift*.45,y+tall*.63-.2,pz,base*.64,0,tall*.37,0x7cb4be,5,.4,drift*.55,0,false);
    }
    const trees=dense?14:natural?8:5;
    for(let i=0;i<trees;i++) {
      const t = out+.42+(tau-.84)*(i+rand())/trees;
      const dist=r*range(.51,.805);
      const height=range(.18,.44)*Math.min(r,15)*(arch?.64:1);
      const tx=x+Math.sin(t)*dist, tz=z+Math.cos(t)*dist;
      tree(tx,y,tz,height,rand()<(natural?.2:.4));
    }
    if(dense) {
      for(let i=0;i<4;i++) {
        const dx=(i<2?-1:1)*r*range(.46,.75);
        const depth=r*range(.75,1.1);
        taper(x+dx,y-h*range(.58,.81),z+depth,0,r*.036,h*.28,pick(root),4);
      }
    }
    // A scalloped broken lip of moss trails over each exposed ledge.
    // Use a separate sequence to preserve the original landmark silhouettes.
    const saved=seed;
    for(let i=1;i<count;i++){
      const [ax,az]=outline[i], [bx,bz]=outline[(i+1)%count];
      const lobes=r>10?2:1;
      for(let j=0;j<lobes;j++){
        const t=(j+rand())/lobes;
        const sx=x+((1-t)*ax+t*bx)*.979,sz=z+((1-t)*az+t*bz)*.979;
        const rad=r*range(.058,.148);
        const top=hoop(sx,y+rad*.24,sz,rad*.72,5);
        const rim=hoop(sx,y-rad*.23,sz,rad,5);
        const tip=[sx,y-rad*range(1.1,2.5),sz];
        sides(top,rim,pick([0x47bd71,0x70da64,0x3abe87]),1,.62);
        disk(top,[sx,y+rad*.5,sz],grass);
        disk(rim,tip,pick(root),true);
      }
    }
    // Sloping groves break up the flat crown, leaving a pool at the cascade.
    for(let i=0;i<4;i++){
      const u=out+.94+i*1.28;
      const tx=x+r*.47*Math.sin(u),tz=z+r*.47*Math.cos(u);
      const rad=range(.16,.34)*r;
      const color=pick([grass,0x79d06a,0x32be85]);
      const top=hoop(tx,y+rad*.28,tz,rad*.58,7,u);
      sides(top,hoop(tx,y-.04,tz,rad,7,u),color,1,.75);
      disk(top,[tx,y+rad*.4,tz],color);
    }
    seed=saved;
    batch(x,z);
  }
  // The upper skyline, lower foothills, and near ledges occupy different
  // altitudes so a rising camera reveals new valleys rather than a flat mural.
  island(-42, 4,-60,14,33,{spire:21,falls:true,dense:true});
  island(36,-2,-56,13.8,29,{spire:16,falls:true,dense:true});
  island(-19,-17,-42,7.2,13,{natural:true});
  island(11,-22,-44,8,15,{spire:8});
  island(7,-7,-91,12,32,{natural:true,falls:true});
  island(-71,9,-91,19,44,{natural:true,dense:true});
  island(72,14,-86,15,39,{spire:20,falls:true,dense:true});
  island(54,5,-24,9,21,{natural:true,falls:true});
  island(-52,-7,-21,10,22,{spire:11,falls:true});
  island(-46,-19,3,8,16,{natural:true});
  island(45,-17,1,6,17,{natural:true});
  island(-88,13,-28,13,38,{spire:18});
  island(96,6,-32,19,46,{natural:true,falls:true});
  island(-57,4,27,12,27,{natural:true});
  island(59,-6,24,11,24,{spire:14});
  island(-30,18,-107,8,17,{natural:true,falls:true,flow:.69});
  island(39,8,-116,18,39,{natural:true,crags:22,falls:true,flow:-.94});
  for(let i=0;i<48;i++) {
    const t=range(-2.1,2.1), r=range(46,120);
    const x=Math.sin(t)*r,z=-Math.cos(t)*r;
    const y=range(-30,20)-(Math.abs(x)<21?22:0);
    const rad=range(.52,2.38), h=rad*range(1.7,3.55);
    taper(x,y-h,z,0,rad,h,pick(basalt),5,rand());
    taper(x,y,z,rad*.94,rad*.81,rad*.24,0x3cbf94,5,0);
    batch(x,z);
  }
  // The lower shelves sweep by under the jetpack. Leave a clear channel
  // at flight altitude and a window to the planet beyond the final hoop.
  island(-31,10,-78,9.7,26,{arch:true,falls:true,flow:.87});
  island(29,17,-86,8.5,23,{falls:true,flow:-.66,crags:9});
  island(-11,-10,-68,6,12,{natural:true});
  island(-9,-8,-119,8,20,{falls:true,flow:.5});
  island(-48,14,-140,20,46,{spire:29,falls:true,flow:1.04,dense:true});
  island(-25,4,-133,6.7,16,{crags:8});
  island(24,13,-141,6,19,{natural:true,falls:true,flow:-.72});
  island(40,12,-162,15.8,43,{arch:true,falls:true,flow:-.42});
  island(69,17,-147,13,41,{spire:26});
  island(-24,8,-174,12,27,{crags:18,falls:true,flow:.34});
  island(-63,23,-185,18,42,{crags:28});
  island(22,1,-191,14,32,{spire:20,falls:true,flow:-.55});
  for(let i=0;i<28;i++){
    const x=(i%2?1:-1)*range(20,39),y=range(-11,23),z=range(-170,-63);
    const r=range(.54,1.63),h=r*range(2.4,4.1);
    taper(x,y-h,z,0,r,h,pick(basalt),5,.2);
    taper(x,y,z,r,r*.82,r*.25,pick(lawn),5,.2);
    batch(x,z);
  }
  // Outcrops just beyond both mirrored versions of the southern track.
  island(-92,8,62,13,30,{spire:20,falls:true});
  island(94,3,79,16,35,{natural:true,falls:true});
  island(19,0,89,12,25,{spire:14,falls:true});
  island(-20,-3,90,11,22,{natural:true});
  island(44,11,164,16,29,{spire:19,falls:true});
  island(-51,4,158,15,34,{natural:true,falls:true});
  for (const geometries of sectors) {
    const merged=mergeGeometries(geometries);
    const mesh=new THREE.Mesh(merged,lit);
    mesh.name='Terraced sky islands';
    group.add(mesh);
    for(const g of geometries) g.dispose();
  }

  // Each tuft has its own depth and wind phase. Soft overlapping contours
  // drift between the rock shelves and dissolve the ends of the waterfalls.
  const cloudCenters=[],corners=[],volumes=[];
  function tuft(x,y,z,w,h,alpha){
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
      cloudCenters.push(x,y,z);
      corners.push(u,v);
      volumes.push(w,h,alpha);
    }
  }
  for(const [x,y,z,r] of [
    [-23,-5,52,15],[40,-7,61,17],[-66,4,130,14],[62,1,130,15],[0,-4,133,18],[6,3,178,18],
    [-43,-13,-39,10],[34,-14,-41,12],[-5,-21,-52,12],
    [-24,-14,-81,8],[30,-13,-103,11],[-31,-12,-124,12],[3,-16,-136,9],
    [24,-8,-156,14],[-18,-9,-164,12],[3,-5,-185,16],
    [-64,3,-114,14],[49,4,-144,13],[-65,6,-174,17]
  ]) {
    for(let i=-3;i<=3;i++) {
      const size=r*range(.69,1.13)*(1-.13*Math.abs(i));
      const dx=x+i*r*.57,dy=y+range(-.19,.2)*r,dz=z+range(-.56,.56)*r;
      tuft(dx,dy,dz,size*1.72,size*1.06,.9);
      tuft(dx+size*.51,dy+.44*size,dz+size*.44,size*.6,size*.48,.8);
    }
    tuft(x+1.25*r,y+.36*r,z+r*.4,2.64*r,r*.23,.52);
  }
  // Slender veils just beneath the flight path make speed legible in portrait.
  for(const [x,y,z] of [[-12,3,-51],[15,4,-69],[-13,6,-88],[16,5,-107]]){
    tuft(x,y,z,12,1.55,.42);
    tuft(x+.7,y+.57,z-1,5,1.38,.52);
    tuft(x-3,y-.71,z+2,6,.79,.24);
  }
  const puffs=new THREE.BufferGeometry();
  puffs.setAttribute('position',new THREE.Float32BufferAttribute(cloudCenters,3));
  puffs.setAttribute('uv',new THREE.Float32BufferAttribute(corners,2));
  puffs.setAttribute('volume',new THREE.Float32BufferAttribute(volumes,3));
  const cloudbank=new THREE.Mesh(puffs,new THREE.ShaderMaterial({
    uniforms:{brush,breeze},transparent:true,depthWrite:false,
    vertexShader:`
      uniform float breeze;
      attribute vec3 volume;
      varying vec2 corner,seed;
      varying float alpha;
      void main(){
        vec3 center=position;
        center.x+=1.31*sin(.091*breeze+.11*position.z);
        vec4 p=modelViewMatrix*vec4(center,1.);
        p.xy+=volume.xy*uv;
        corner=uv;
        seed=position.xz*.183;
        alpha=volume.z*(1.-smoothstep(89.,164.,-p.z));
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform float breeze;
      uniform sampler2D brush;
      varying vec2 corner,seed;
      varying float alpha;
      void main(){
        vec2 q=corner*vec2(.89,1.);
        vec2 n=texture2D(brush,q*.48+seed+vec2(.003*breeze,0.)).rg-.5;
        float density=.75-dot(q,q)+.36*n.r+.17*n.g;
        float a=alpha*smoothstep(.0,.31,density)*smoothstep(-.88,-.31,q.y);
        float light=smoothstep(-.37,.77,q.y+q.x*.3+n.x*.3+n.y*.17);
        vec3 rgb=mix(vec3(.34,.65,.94),vec3(1.,.975,.926),light);
        rgb+=vec3(.12,.078,.02)*(1.-smoothstep(.0,.24,density))*light;
        gl_FragColor=vec4(rgb,a);
        #include <colorspace_fragment>
      }`
  }));
  cloudbank.name='Cloud sea';
  cloudbank.renderOrder=-4;
  group.add(cloudbank);

  // Three formations of tiny gulls bank between the islands. A single
  // vertex animation bends the wingtips and glides each flock on a loop.
  const birds=[],flock=[];
  for(const [x,y,z] of [[-25,11,-62],[36,22,-120],[-32,23,-164]]){
    for(let i=0;i<7;i++){
      const dx=x+(i-3)*1.95,dy=y+range(-1,1),dz=z+Math.abs(i-3)*1.4;
      for(const side of [-1,1])for(const [u,v,w] of [
        [0,0,.41],[.51,.22,.02],[0,0,-.31],
        [0,0,-.31],[.51,.22,.02],[.57,.21,-.26],
        [.57,.21,-.26],[.51,.22,.02],[1.23,.025,-.07]
      ]){
        birds.push(u*side,v,w);flock.push(dx,dy,dz);
      }
    }
  }
  const tern=new THREE.BufferGeometry();
  tern.setAttribute('position',new THREE.Float32BufferAttribute(birds,3));
  tern.setAttribute('flock',new THREE.Float32BufferAttribute(flock,3));
  const gliders=new THREE.Mesh(tern,new THREE.ShaderMaterial({
    uniforms:{breeze},side:THREE.DoubleSide,
    vertexShader:`
      uniform float breeze;
      attribute vec3 flock;
      varying vec3 tint;
      void main(){
        float t=breeze*.17+floor(flock.z*.024);
        vec3 center=flock+vec3(9.*sin(t),1.2*cos(t*1.68+.06*flock.x),7.*cos(t));
        vec3 wing=position;
        float spread=abs(wing.x);
        wing.y+=sin(breeze*4.4+flock.x)*.28*spread*spread;
        wing.y+=wing.x*.23*cos(t);
        vec3 p=center+vec3(wing.x*sin(t)+wing.z*cos(t),wing.y,wing.x*cos(t)-wing.z*sin(t));
        tint=mix(vec3(.94,.94,.84),vec3(.14,.30,.48),smoothstep(.06,.72,spread));
        tint=mix(tint,vec3(.47,.74,.98),smoothstep(42.,127.,length(cameraPosition-p)));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 tint;
      void main(){
        gl_FragColor=vec4(tint,1.);
        #include <colorspace_fragment>
      }`
  }));
  gliders.name='Gliding terns';gliders.frustumCulled=false;group.add(gliders);

  // A soft foaming crest gives way to thin sheets of falling water.
  const ribbon=new THREE.BufferGeometry();
  ribbon.setAttribute('position',new THREE.Float32BufferAttribute(riverPos,3));
  ribbon.computeVertexNormals();
  ribbon.setAttribute('uv',new THREE.Float32BufferAttribute(riverUV,2));
  ribbon.setAttribute('color',new THREE.Float32BufferAttribute(riverColor,4));
  const riverMaterial=new THREE.ShaderMaterial({
    uniforms:{brush,breeze},vertexColors:true,transparent:true,
    depthWrite:false,side:THREE.DoubleSide,
    vertexShader:`
      ${curve}
      varying vec2 river;
      varying vec3 foam;
      void main(){
        river=uv;
        foam=vec3(color.a,normal.y,length(cameraPosition-position));
        vec3 p=position;
        p.y-=horizon(position);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 river;
      varying vec3 foam;
      uniform sampler2D brush;
      uniform float breeze;
      void main(){
        vec2 st=river;
        float t=breeze*.65;
        float turbulence=texture2D(brush,vec2(st.x*.54,st.y*.64+t*.82)).g;
        st.x+=(turbulence-.5)*.12;
        vec2 flow=texture2D(brush,vec2(st.x*1.17,st.y*.162+t*.18)).rg;
        float edge=abs(st.x-.5)*2.;
        float white=smoothstep(.55,.83,flow.x+.28*flow.y);
        float crest=smoothstep(.04,.96,abs(foam.y));
        vec3 rgb=mix(vec3(.015,.56,.79),vec3(.38,1.,1.),flow.y);
        rgb=mix(rgb,vec3(.86,1.,1.),max(crest*.82,white*.7+.39*edge));
        rgb=mix(rgb,vec3(.47,.73,.96),smoothstep(34.,131.,foam.z));
        float opacity=foam.x*(1.-smoothstep(.84,1.03,edge))*(.81+.18*white)*(1.-smoothstep(87.,145.,foam.z));
        gl_FragColor=vec4(rgb,opacity);
        #include <colorspace_fragment>
      }`
  });
  riverMaterial.forceSinglePass=true;
  const streams=new THREE.Mesh(ribbon,riverMaterial);
  streams.name='Cascades';
  group.add(streams);

  return (t,player,reduced=false) => {
    breeze.value=reduced ? 0 : t;
  };
}
