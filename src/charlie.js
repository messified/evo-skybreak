import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const {PI,sin,cos,max,min,exp}=Math;
const night=0x30265f,iris=0x7351c9,ink=0x100922,pearl=0xdad2ff;
const gold=0xffc039,rose=0xff1671,aqua=0x5ffdfd;
const fur=0,face=1,coat=2,eye=3,metal=4,light=5,plume=6,paw=7,silk=11,streamer=12;
const V=(x,y,z)=>new T.Vector3(x,y,z);

// Store the markings on the undeformed surfaces so they follow the eyes,
// plume, scarf and flexing paws through both the paint and ink passes.
function finish(uniforms){
 return new T.ShaderMaterial({
  uniforms,
  vertexShader:`
   attribute vec4 tint;
   attribute vec3 mark;
   uniform vec4 paws[4];
   uniform float lift,wind;
   uniform vec4 flick;
   uniform vec2 lids;
   varying vec3 N,P,q;
   varying vec4 dye;
   void main(){
    vec3 p=position,n=normal;
    dye=tint;q=mark;
    if(tint.w>6.5&&tint.w<10.5){
     vec4 stepPose=paws[int(tint.w-7.)];
     float foot=1.-smoothstep(.082,.356,p.y);
     float a=stepPose.w*foot*foot;
     mat2 turn=mat2(cos(a),sin(a),-sin(a),cos(a));
     vec2 pivot=vec2(.047,tint.w<8.5?.193:-.208);
     p.yz=pivot+turn*(p.yz-pivot);
     n.yz=turn*n.yz;
     // Plant the paws, with the elbows and hocks flexing in
     // opposite directions between the paw and the moving shoulder.
     p.z+=foot*stepPose.x+stepPose.z*4.*foot*(1.-foot);
     p.y+=mix(lift,stepPose.y,foot);
    }else if(tint.w>5.5&&tint.w<6.5){
     p.xz+=flick.xy*smoothstep(.07,.88,q.x)+flick.zw*smoothstep(.58,1.,q.x);
    }else if(tint.w>2.5&&tint.w<3.5){
     float openEye=p.x<0.?lids.x:lids.y;
     p.y=mix(.01-.018*q.x*q.x,p.y,openEye);
     dye.r=openEye;
    }
    if(tint.w>11.5){
     float u=mark.x;
     p.y+=.044*u*sin(wind-4.36*u+mark.z);
     p.x+=.025*u*u*cos(.61*wind-5.*u);
    }
    #ifdef OUTLINE
     float edge=tint.w==0. ? .0028 : .0039;
     if(tint.w==5.||tint.w==4.)edge=0.;
     p+=n*edge;
    #endif
    vec4 v=modelViewMatrix*vec4(p,1.);
    N=normalMatrix*n;P=v.xyz;
    gl_Position=projectionMatrix*v;
   }`,
  fragmentShader:`
   uniform vec4 gaze;
   varying vec3 N,P,q;
   varying vec4 dye;
   float line(float x,float w){
    float aa=max(.016,.64*fwidth(x));
    return 1.-smoothstep(w-aa,w+aa,abs(x));
   }
   float flare(vec2 v){
    vec2 h=abs(v);
    float d=h.x+h.y+3.6*h.x*h.y;
    return 1.-smoothstep(.8,1.05+min(.45,.55*fwidth(d)),d);
   }
   float disc(vec2 p,float r){
    float d=length(p),aa=min(.073,.59*fwidth(d)+.005);
    return 1.-smoothstep(r-aa,r+aa,d);
   }
   void main(){
    vec3 n=normalize(N),view=normalize(-P);
    vec3 c=dye.rgb,shine=vec3(0.);
    vec3 lilac=vec3(.58,.37,1.),mint=vec3(.36,1.,1.);
    float kind=dye.w,x=abs(q.x),y=q.y,z=q.z;
    float facing=clamp(dot(n,view),0.,1.),rim=1.-facing;
    float sun=dot(n,normalize(vec3(-.55,.72,.52)));
    float pulse=.78+.22*gaze.w;
    if(kind>.5&&kind<1.5){
     // Violet masks frame the eyes. A four-point guide star crowns the
     // brow, with smaller stars continuing over the back of the head.
     float side=smoothstep(.28,.66,x);
     float sweep=y-.51*x+.16*abs(z);
     float mask=line(sweep+.34,.119)+line(sweep+.585,.046);
     c=mix(c,vec3(.37,.226,.682),side*min(mask,1.));
     float white=1.-smoothstep(-.435,-.394,y+.24*x-.39*max(0.,x-.6));
     c=mix(c,vec3(.77,.707,.998),white*smoothstep(-.28,.77,z));
     float band=line(y-.55*x+.697,.024)*smoothstep(.51,.96,x);
     float diamond=flare(vec2(x/.172,(y-.476)/.261));
     float spark=flare(vec2((x-.243)/.055,(y-.584)/.097));
     float arc=line(y-.315-.61*x,.018)*smoothstep(.12,.17,x)*(1.-smoothstep(.29,.49,x));
     float behind=flare(vec2(x/.219,(y-.056)/.33));
     shine+=mint*band*.78;
     shine+=pulse*(vec3(1.12,.78,.28)*diamond+mint*spark+lilac*arc)*smoothstep(.1,.5,z);
     shine+=(mint*behind+lilac*line(y-.064-.47*x,.039)*smoothstep(.09,.29,x))*smoothstep(.26,.75,-z);
    }else if(kind>1.5&&kind<2.5){
     // Crescent-and-star insignia on the flanks, a luminous spine in flight.
     vec2 uv=vec2(1.61*(z+.34),y-.12);
     float moon=disc(uv,.302)*(1.-disc(uv-vec2(.131,.111),.26));
     float star=flare((uv-vec2(.15,.09))/vec2(.128,.175));
     float flame=line(z-.31*abs(y-.49)-.36,.103)+line(z-.51*abs(y-.54)-.094,.042);
     c=mix(c,vec3(.37,.216,.691),min(1.,flame));
     c=mix(c,vec3(.51,.424,.828),1.-smoothstep(-.66,-.605,y));
     shine+=(lilac*moon+mint*star)*smoothstep(.37,.79,x);
     shine+=pulse*(mint*flare(vec2(x/.31,(z+.19)/.21))+.7*lilac*line(x-.21*abs(z+.19),.024))*smoothstep(.54,.94,y);
    }else if(kind>5.5&&kind<6.5){
     float u=x+.035*y-.028*z;
     float trail=smoothstep(.4,.85,u);
     c=mix(c,vec3(.6,.108,.94),trail);
     shine+=lilac*line(u-.45,.033)+mint*line(u-.54,.017);
     shine+=mix(vec3(.23,.015,.62),vec3(.45,1.,1.),smoothstep(.61,.91,u))*smoothstep(.51,.81,u)*pulse;
    }else if(kind>11.5){
     c=mix(c,vec3(1.,.484,.128),line(abs(y)-.81,.062));
     shine+=vec3(1.,.676,.164)*flare(vec2((x-.81)/.12,y/.78));
    }else if(kind>6.5&&kind<10.5){
     c*=1.-.31*line(x-.333,.047)*smoothstep(.59,.94,z);
     // One heart-shaped cushion and three smaller pads under each paw.
     if(y<-.36){
      float large=length((vec2(x,z)-vec2(.155,-.21+.1*cos(x*7.)))*vec2(2.5,3.3));
      float middle=length(vec2(x,z-.535)*vec2(5.3,4.8));
      float outer=length((vec2(x,z)-vec2(.445,.34)) *vec2(5.7,4.9));
      float d=min(large,min(middle,outer));
      float aa=min(.35,max(.046,fwidth(d)));
      vec3 pink=mix(vec3(1.,.58,.62),vec3(.84,.25,.34),smoothstep(.14,1.,d));
      c=mix(c,pink,1.-smoothstep(1.-aa,1.+aa,d));
     }
    }
    if(kind>2.5&&kind<3.5){
     vec2 uv=q.xy,p=uv-gaze.xy;
     float edge=length(uv);
     float level=smoothstep(-.81,.72,p.y);
     vec3 glass=mix(vec3(.50,1.10,.99),vec3(.032,.45,.79),level);
     glass+=vec3(.22,.26,.09)*line(length(p)-.66,.047)*smoothstep(.07,.73,-y);
     float slit=abs(p.x)*3.92+.74*abs(p.y)+.76*p.y*p.y;
     c=mix(vec3(.029,.024,.117),glass,smoothstep(.80+gaze.z,.911+gaze.z,slit));
     c=mix(c,vec3(.045,.018,.118),smoothstep(.82,.918,edge+.093*y));
     c+=vec3(.05,.08,.2)*smoothstep(.16,.78,y);
     vec2 flash=uv-vec2(-.247,.27)-.23*gaze.xy;
     c+=vec3(.88,.99,1.)*disc(flash*vec2(1.21,1.),.166);
     c+=vec3(.59,.82,1.)*flare(flash/vec2(.36,.54))*gaze.w;
     c+=vec3(.69,.94,1.)*disc(uv-vec2(.21,-.328),.086);
     c=mix(vec3(.061,.029,.137),c,smoothstep(.28,.72,dye.r));
    }else if(kind>4.5&&kind<5.5){
     c+=vec3(.28,.71,.95)*rim+.13*max(0.,sun);
    }else if(kind>3.5&&kind<4.5){
     vec3 r=reflect(-view,n);
     float arc=r.y-.34*r.x;
     c*=mix(vec3(.69,.42,.24),vec3(1.1,1.,.83),smoothstep(-.81,.76,arc));
     c+=vec3(.96,.78,.36)*line(arc-.38,.115);
     c+=vec3(.23,.15,.09)*rim+vec3(.94,.76,.49)*pow(max(0.,dot(r,normalize(vec3(-.36,.74,.59)))),14.);
    }else{
     // Hard anime shadow steps, amethyst skylight, and a bright bevel
     // catching the outline opposite the key light.
     float shadow=smoothstep(-.175,-.12,sun);
     float key=smoothstep(.477,.54,sun);
     c*=mix(vec3(.396,.39,.612),vec3(.799,.761,.94),shadow);
     c+=key*(c*.29+vec3(.028,.024,.066));
     float rimStroke=smoothstep(.585,.71,rim+.102*n.y);
     c+=rimStroke*mix(vec3(.25,.14,.43),vec3(.119,.375,.55),smoothstep(-.3,.75,n.x));
     if(kind>10.5){
      vec3 r=reflect(-view,n);
      c+=vec3(.37,.113,.188)*line(.742*r.y+.2*r.x-.19,.119);
     }
     c+=shine;
    }
    gl_FragColor=vec4(pow(max(vec3(0.),c),vec3(2.2)),1.);
    #include <colorspace_fragment>
   }`
 })
}

export function createCharlie(){
 const paws=Array.from({length:4},()=>new T.Vector4());
 const uniforms={paws:{value:paws},lift:{value:0},flick:{value:new T.Vector4()},
  lids:{value:new T.Vector2(1,1)},gaze:{value:new T.Vector4()},wind:{value:0}};
 const material=finish(uniforms),batches=new Map();
 const outline=new T.ShaderMaterial({
  side:T.BackSide,uniforms,defines:{OUTLINE:1},vertexShader:material.vertexShader,
  fragmentShader:`void main(){
   gl_FragColor=vec4(.004,.0014,.014,1.);
   #include <colorspace_fragment>
  }`
 });
 function joint(parent,name,x=0,y=0,z=0){
  const node=new T.Group();node.name=name;node.position.set(x,y,z);
  parent?.add(node);batches.set(node,[]);
  return node
 }
 function put(node,g,hex,kind=fur,mark){
  const n=g.attributes.position.count,tint=new Float32Array(n*4);
  const r=(hex>>16)/255,b=(hex&255)/255,v=((hex>>8)&255)/255;
  for(let i=0;i<n;i++){
   tint[i*4]=r;tint[i*4+1]=v;tint[i*4+2]=b;tint[i*4+3]=kind
  }
  g.deleteAttribute('uv');
  g.setAttribute('mark',mark||new T.BufferAttribute(new Float32Array(n*3),3));
  g.setAttribute('tint',new T.BufferAttribute(tint,4));
  batches.get(node).push(g)
 }
 function oval(node,center,radii,color,kind=fur,res=14,yaw=0,toes=false){
  const g=new T.SphereGeometry(1,res,Math.max(6,Math.round(res*.67)));
  const p=g.attributes.position;
  const mark=kind===face||kind===coat||kind===eye||toes?p.clone():null;
  if(kind===face){
   const norm=g.attributes.normal;
   for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),f=1-.127*y;
    p.setX(i,x*f);
    // Transform the original analytic normals as well, including the
    // coincident vertices around the sphere seam and poles.
    norm.setXYZ(i,x/f,y+.127*x*x/f,p.getZ(i))
   }
  }
  if(kind===eye){
   const outward=Math.sign(center[0]);
   for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i);
    p.setY(i,y*(1-.41*x*x)+.21*outward*x)
   }
  }
  if(toes)for(let i=0;i<p.count;i++){
   const u=Math.abs(p.getX(i))-.33,z=p.getZ(i);
   p.setY(i,max(-.896,p.getY(i)));
   if(z>0)p.setZ(i,z*(1-.072*exp(-118*u*u)))
  }
  g.scale(...radii).rotateY(yaw).translate(...center);
  put(node,g,color,kind,mark)
 }
 function curve(node,points,radius,color,kind=fur,tip=1){
  const path=new T.CatmullRomCurve3(points.map(p=>V(...p)));
  const tube=new T.TubeGeometry(path,9,radius,6,false);
  if(tip!==1){
   const {position,normal,uv}=tube.attributes;
   for(let i=0;i<position.count;i++){
    const d=uv.getX(i)*(tip-1)*radius;
    position.setXYZ(i,position.getX(i)+d*normal.getX(i),position.getY(i)+d*normal.getY(i),position.getZ(i)+d*normal.getZ(i))
   }
  }
  put(node,tube,color,kind)
 }
 // A tapered sweep with elliptical sections and a rounded point. Parallel
 // transport keeps the same outward winding on both sides of the kitten.
 function tuft(node,stations,color,kind=fur,n=9){
  const pos=[],idx=[],axis=V(0,0,0),u=V(1,0,0),v=V(0,0,0);
  const points=stations.map(([x,y,z])=>V(x,y,z));
  for(let j=0;j<stations.length;j++){
   axis.subVectors(points[min(j+1,points.length-1)],points[max(0,j-1)]).normalize();
   if(Math.abs(axis.dot(u))>.97)u.set(0,1,0);
   v.crossVectors(axis,u).normalize();u.crossVectors(v,axis).normalize();
   for(let i=0;i<n;i++){
    const a=2*PI*i/n;
    const p=points[j].clone().addScaledVector(u,stations[j][3]*cos(a)).addScaledVector(v,stations[j][4]*sin(a));
    pos.push(p.x,p.y,p.z);
    if(j){
     const left=(j-1)*n+i,right=(j-1)*n+(i+1)%n;
     idx.push(left,right,right+n,left,right+n,left+n)
    }
   }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
  put(node,g,color,kind)
  for(let j=0;j<stations.length;j++){
   const c=stations[j][5];
   if(c!==undefined)for(let i=0;i<n;i++)g.attributes.tint.setXYZ(j*n+i,(c>>16)/255,((c>>8)&255)/255,(c&255)/255)
  }
 }
 // Sculpt the ear from an indigo outer wall through the bright rolled lip
 // and down into the rose-colored cup. Add swept tufts at the pointed tips.
 function earCup(ear,s){
  const outline=new T.CatmullRomCurve3([
   V(-.09,-.033,0),V(-.074,.009,0),V(-.003,.111,0),V(.081,.172,0),
   V(.091,.176,0),V(.094,.115,0),V(.099,.033,0),V(.078,-.025,0),V(.013,-.047,0)
  ],true);
  const n=24,edge=outline.getSpacedPoints(n),pos=[],idx=[];
  const shell=[
   [.001,-.069,0x231948],[.55,-.057,night],[.83,-.033,0x433093],
   [.983,-.011,0x8063f9],[1,.016,0x5e40ac],[.951,.041,0x211a53],
   [.824,.053,0x2f205e],[.753,.055,0xefa1ff],[.701,.05,0xfe55b2],
   [.59,.036,0xad296e],[.36,.021,0x731d61],[.001,.018,0x551b54]
  ];
  for(let j=0;j<shell.length;j++){
   const [scale,depth]=shell[j];
   for(let i=0;i<n;i++){
    const x=.024+scale*(edge[i].x-.024),y=.049+scale*(edge[i].y-.049);
    pos.push(s*x,y,depth-.26*y-.071*x);
    if(j){
     const a=(j-1)*n+i,b=(j-1)*n+(i+1)%n;
     if(s>0)idx.push(a,a+n,b,b,a+n,b+n);else idx.push(a,b,a+n,b,b+n,a+n)
    }
   }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
  put(ear,g,night);
  for(let j=0;j<shell.length;j++){
   const c=shell[j][2];
   for(let i=0;i<n;i++)g.attributes.tint.setXYZ(j*n+i,(c>>16)/255,((c>>8)&255)/255,(c&255)/255)
  }
  for(let j=0;j<3;j++){
   const x=s*(.006+j*.019),h=.067+.035*sin(1.5*j);
   tuft(ear,[
    [x-.012*s,-.012,.053,.022,.014,iris],[x,.023,.056,.018,.011],
    [x+.003*s,h*.61,.045,.013,.009],[x+s*(.028-j*.011),h,.036,.001,.001,0xfff7fa]
   ],pearl)
  }
  for(let j=0;j<2;j++){
   const h=.095-j*.046;
   tuft(ear,[
    [.074*s,h,-.025,.024,.027],[.092*s,h+.04,-.041,.019,.021,0x6142c2],
    [.101*s,h+.076,-.073,.01,.012,0x1167bf],
    [(.12+.018*j)*s,h+.118-j*.023,-.121,.001,.001,aqua]
   ],night,fur,7)
  }
  // Gold cuff along the outer helix.
  const cuff=new T.TorusGeometry(.022,.0055,6,15);
  put(ear,cuff.rotateY(s*.72).translate(s*.094,.036,-.006),gold,metal)
 }

 // Two creased silk tails are anchored at the knot. Their gold hems and
 // little star stamps are painted in ribbon coordinates before the flutter.
 function ribbon(node,j){
  const verts=[],norms=[],idx=[],steps=14;
  const line=new T.CatmullRomCurve3([
   V(.118,.434,.107),V(.168,.46-j*.042,.014),V(.21,.43-j*.051,-.066),
   V(.25,.469-j*.078,-.162),V(.32-j*.032,.478-j*.149,-.341+j*.106)
  ]);
  for(let i=0;i<=steps;i++){
   const u=i/steps,p=line.getPoint(u);
   for(let k=0;k<8;k++){
    const a=PI*k*.25,b=cos(a),side=sin(a);
    const w=(.028+.022*sin(u*PI))*(j?.77:1);
    const fork=max(0,u-.83)*.41*(1-Math.abs(b));
    verts.push(p.x+.008*side+.011*b,p.y+w*b,p.z+.008*side+.024*b+fork);
    norms.push(u,b,j);
    if(i){
     const l=(i-1)*8+k,r=(i-1)*8+(k+1)%8;
     idx.push(l,r,r+8,l,r+8,l+8)
    }
   }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(idx);g.computeVertexNormals();
  put(node,g,j?0xbf115f:rose,streamer,new T.Float32BufferAttribute(norms,3))
 }
 const root=joint(null,'Charlie'),rig=joint(root,'Spirit cat'),body=joint(rig,'Body');
 const head=joint(body,'Head',0,.588,.216),eyes=joint(head,'Eyes',0,-.006,0);
 const tail=joint(body,'Tail',0,.348,-.293);
 const ears=[],wings=[];
 oval(body,[0,.344,-.065],[.151,.143,.336],night,coat,26);
 oval(body,[0,.364,.149],[.128,.157,.137],0x453974,fur,16);
 oval(head,[0,0,0],[.212,.163,.177],night,face,36);
 for(let j=-1;j<=1;j++){
  const x=.036*j;
  tuft(head,[
   [x,.126,.015,.038,.036],[x+.007,.151,-.011,.031,.029,0x513497],
   [x+.02,.16,-.038,.021,.021,0x7350b9],[x+.059,.183-.016*j*j,-.094,.001,.001,0xc59dff]
  ],night,fur,7)
 }

 // The scarf crosses the front of the chest and breaks into ribbons on
 // the right, opposite the arc of the glowing plume.
 const scarf=new T.LatheGeometry([
  [.111,.378],[.142,.386],[.157,.414],[.145,.428],[.159,.446],[.154,.47],[.124,.477]
 ].map(p=>new T.Vector2(...p)),28);
 put(body,scarf.scale(1,1,.934).rotateZ(.106).translate(.044,.005,.173),rose,silk);
 const fold=new T.TorusGeometry(.141,.021,8,26);
 put(body,fold.rotateX(PI/2).scale(1,.73,.985).rotateZ(-.205).translate(0,.425,.174),0xfc3086,silk);
 const hem=new T.TorusGeometry(.151,.005,6,28);
 put(body,hem.rotateX(PI/2).scale(1,1,.946).rotateZ(.106).translate(0,.395,.173),gold,metal);
 oval(body,[.127,.43,.112],[.049,.054,.044],rose,silk);
 ribbon(body,0);ribbon(body,1);
 const tag=joint(body,'Star bell',0,.403,.321);
 put(tag,new T.TorusGeometry(.014,.0048,6,14).translate(0,-.008,.005),gold,metal);
 oval(tag,[0,-.059,.005],[.043,.043,.024],gold,metal,16);
 put(tag,new T.TorusGeometry(.036,.0055,6,20).translate(0,-.059,.019),0xffdc67,metal);
 oval(tag,[0,-.059,.018],[.035,.035,.01],0x521553,silk,14);
 const star=new T.BufferGeometry(),rays=[0,-.06,.042],sides=[];
 for(let j=0;j<8;j++){
  const r=j%2?.015:.052,a=j*PI/4;
  rays.push(cos(a)*r,-.06+sin(a)*r,.027);
  sides.push(0,j+1,(j+1)%8+1)
 }
 star.setAttribute('position',new T.Float32BufferAttribute(rays,3));star.setIndex(sides);star.computeVertexNormals();
 put(tag,star,0xffe071,metal);
 oval(tag,[0,-.06,.04],[.01,.012,.006],aqua,light,8);
 oval(tag,[0,-.108,.014],[.012,.014,.011],gold,metal,9);

 // Almond eyes, high brows and a smiling muzzle, with narrow tufts of
 // luminous fur fanning out from the cheeks.
 oval(head,[0,-.089,.156],[.061,.031,.035],0xcbc0fa,fur,14);
 for(const s of [-1,1]){
  oval(head,[s*.029,-.063,.168],[.052,.036,.036],pearl,fur,18);
  curve(head,[[0,-.055,.203],[s*.007,-.074,.203],[s*.029,-.081,.202],[s*.048,-.072,.201]],.0037,ink,fur,.53);
  oval(eyes,[s*.087,0,.164],[.069,.052,.027],0xffffff,eye,24,s*.354);
  curve(head,[[s*.047,.055,.165],[s*.082,.071,.147],[s*.12,.081,.119],[s*.143,.09,.086]],.0067,0xbd95ff,fur,.19);
  tuft(head,[
   [s*.131,.004,.125,.013,.009],[s*.151,.015,.113,.013,.008],
   [s*.182,.043,.086,.001,.001]
  ],ink,fur,7);
  for(const k of [-1,1]){
   curve(head,[[s*.068,-.068+.007*k,.19],[s*.131,-.057+.015*k,.16],
    [s*.203,-.049+.03*k,.111],[s*.264,-.041+.054*k,.078]],.0028,0xc4bbff,light,.16)
  }
  for(let j=0;j<3;j++){
   const y=-.017-.036*j;
   tuft(head,[
    [s*.141,y,.014,.039,.043,night],[s*.188,y+.004,.014,.027,.041],
    [s*.215,y+.011,.008,.017,.026],
    [s*(.27-j*.014),y+.046-.025*j,-.035-j*.022,.001,.001,j===1?aqua:0xaa84ff]
   ],[0x332577,0x6a3aca,0x9381d9][j],fur,7)
  }
  for(let j=0;j<2;j++)tuft(body,[
   [s*.055,.385,.216,.043,.039,night],[s*(.068+.018*j),.333,.248,.033,.026],
   [s*(.051+.025*j),.277+.014*j,.237,.022,.018],[s*(.023+.061*j),.232+.028*j,.212,.002,.002,pearl]
  ],0x7764c0,fur,7);
  const ear=joint(head,'Ear',s*.111,.085,-.008);
  ears.push(ear);earCup(ear,s);

  // Three overlapping, pointed light feathers emerge from each shoulder.
  const wing=joint(body,'Sky wing',s*.103,.419,-.015);
  wings.push(wing);
  for(let j=2;j>=0;j--){
   const x=s*(.367-j*.058),y=.233-j*.094,z=-.184-j*.084;
   tuft(wing,[
    [0,0,0,.024,.028,0x4f6bdd],[x*.34,y*.29,z*.4,.066,.042],
    [x*.54,y*.43,z*.63,.063,.037],[x*.75,y*.65,z*.81,.036,.022,0x8dfbff],
    [x,y,z,.002,.002,0xedffff]
   ],[0x65fff5,0x596bff,0xdb36db][j],light);
   curve(wing,[[0,0,0],[x*.45,y*.39+.029,z*.52],[x*.89,y*.81+.012,z*.92]],.008,0xd6ffff,light)
  }
  oval(wing,[s*.037,0,-.007],[.049,.04,.047],gold,metal)
 }
 tuft(head,[
  [0,-.064,.201,.002,.003,ink],[0,-.047,.204,.025,.014],[0,-.04,.202,.019,.011,0xff6a9e],
  [0,-.038,.201,.002,.001]
 ],0x9b1f65,silk,12);
 oval(head,[-.006,-.044,.216],[.007,.003,.003],0xffdae5,light,7);

 // Distinct long forelegs and angled haunches. The four paws share one
 // indexed batch and retain their pink cushions during the victory wave.
 for(let i=0;i<4;i++){
  const front=i<2,x=(i%2?1:-1)*(front?.099:.108),z=front?.171:-.23,k=paw+i;
  tuft(rig,[
   [x,.415,z,.013,.023],[x,.353,z,.058,front?.067:.091],
   [x,.294,z+(front?-.022:.025),front?.061:.074,front?.063:.095],
   [x,.226,z+(front?-.035:.054),.051,front?.05:.065],
   [x,.145,z-.029,.038,.039,0x584394],[x,.087,z-.006,.038,.045,0x7c60c8],
   [x,.037,z+.004,.037,.044]
  ],night,k,12);
  tuft(rig,[
   [x,.139,z-.026,.041,.044,0x5d51c9],[x,.13,z-.023,.041,.044,aqua],
   [x,.122,z-.019,.041,.044,0x4260eb]
  ],iris,k,12);
  oval(rig,[x,.081,z],[.043,.054,.049],iris,k,12);
  oval(rig,[x,.042,z+.022],[.058,.042/.896,.074],0x8d82cf,k,18,0,true)
 }
 const path=new T.CatmullRomCurve3([
  V(0,0,0),V(-.052,.01,-.069),V(-.152,.045,-.112),V(-.216,.104,-.094),
  V(-.248,.212,-.065),V(-.278,.272,.01),V(-.309,.29,.102),V(-.373,.262,.17)
 ]);
 const plumeGeo=new T.TubeGeometry(path,42,1,16,false);
 const {position,normal,uv}=plumeGeo.attributes,axis=new T.BufferAttribute(new Float32Array(position.count*3),3);
 for(let i=0;i<position.count;i++){
  const u=uv.getX(i),p=path.getPointAt(u);
  const flame=max(0,sin(PI*min(1,max(0,(u-.43)/.57))));
  const ruffle=1+.16*flame*cos(PI*6*uv.getY(i)+5*u);
  const radius=(.027+.041*flame)*ruffle*min(1,(1-u)/.208);
  position.setXYZ(i,p.x+radius*normal.getX(i),p.y+radius*normal.getY(i),p.z+radius*normal.getZ(i));
  axis.setXYZ(i,u,sin(2*PI*uv.getY(i)),cos(2*PI*uv.getY(i)))
 }
 plumeGeo.computeVertexNormals();
 put(tail,plumeGeo,night,plume,axis);

 for(const [joint,shapes] of batches){
  if(!shapes.length)continue;
  const mesh=new T.Mesh(mergeGeometries(shapes),material);
  mesh.name='Charlie · '+joint.name;mesh.geometry.computeBoundingSphere();mesh.geometry.boundingSphere.radius+=.19;
  joint.add(mesh);
  if(joint!==eyes&&joint!==tag&&!wings.includes(joint))joint.add(new T.Mesh(mesh.geometry,outline));
  for(const shape of shapes)shape.dispose()
 }
 batches.clear();

 let stride=0,cheer=0;
 function update(t,{dt=1/60,move=0,flight=false,victory=false,reduced=false,preview=false}={}){
  const run=flight||victory?0:min(1,max(0,move)),motion=reduced?0:1;
  const step=min(.1,max(0,dt));
  uniforms.wind.value=motion*t*(flight?9.2:5.8);
  stride=(stride+step*(8+12.5*run))%(2*PI);
  cheer=victory?cheer+step:0;
  const perkUp=victory?(reduced?1:min(1,cheer*4.7,preview?max(0,(1.19-cheer)*5):1)):0;
  const pulse=sin(stride),rest=(1-run)*motion;
  const lift=.005*sin(t*3.1)*rest+.026*run*motion*pulse*pulse;
  body.position.y=uniforms.lift.value=lift;
  body.rotation.x=.041*run*motion*cos(stride+.7);
  rig.position.y=flight?.024*sin(t*5)*motion:0;
  for(let i=0;i<4;i++){
   const front=i<2;
   // The pairs gather from a diagonal trot into a short bounding gallop.
   const a=stride+(i%2?PI*(1-.73*run):0)+(front?0:PI-.42);
   const swing=max(0,-sin(a))*run;
   const reach=flight?(front?.117:-.108):.146*cos(a)*run;
   const wave=i===1?perkUp:0;
   const height=flight?.095+.009*motion*sin(t*5+i):.086*swing;
   const flex=flight?(front?-.28:.44):swing*(.31-.49*cos(a));
   paws[i].set(reach*(1-wave)+wave*.194,
    height*(1-wave)+wave*(.202+.031*motion*sin(cheer*13)),
    (front?-.034:.038)*(flight?1:swing),
    flex*(1-wave)-wave*(1.08+.15*motion*sin(cheer*13)))
  }
  const curious=max(0,cos(t*1.29-.63))**5*rest;
  const glance=rest*(.17*sin(t*1.18)+.095*sin(t*.62));
  const sniff=max(0,cos(t*1.36-2.19))**6*rest;
  head.rotation.set(-.109-.073*curious+.035*run*pulse*motion+.033*sniff*cos(t*16),
   glance,.174*curious-.035*rest*sin(t*2.2)-.165*perkUp,'YXZ');
  head.position.y=.588+.004*sniff*sin(t*16);
  const blink=t%6.57;
  const squint=max(0,1-Math.abs(blink-1.39)/.119,1-Math.abs(blink-4.82)/.136,
   .78-Math.abs(blink-5.164)/.099);
  const lid=max(.056,1-squint*1.38*motion),wink=min(1,max(0,(.251-Math.abs(cheer-.59))/.115));
  uniforms.lids.value.set(lid,max(.062,lid-1.47*wink*motion));
  uniforms.gaze.value.set(.06*rest*Math.tanh(4*sin(t*1.32+.31)),.044*curious,
   .052*curious,.5+.49*motion*sin(4.2*t));
  tag.rotation.set(-.085-.057*sin(2*stride)*run*motion-.096*perkUp,
   -.15*glance,.107*sin(t*3.1)*rest+.23*run*motion*cos(stride));
  for(let i=0;i<2;i++){
   const s=i?1:-1,perk=max(0,cos(t*3.16+i*2.4))**18;
   ears[i].rotation.set((flight?-.22:0)-.17*perk*motion,.17*s,-s*(.028+.19*perk*motion-.06*curious));
   wings[i].visible=flight;
   wings[i].rotation.set(.23*cos(t*13)*motion,0,s*(.165+.40*sin(t*13)*motion))
  }
  // The tip lags the first sweep and curls back before the base moves.
  tail.rotation.set((flight?-.86:-.19*run)+.075*motion*cos(t*3.4),
   .19*motion*cos(t*2.7),.15*motion*sin(t*2.7));
  uniforms.flick.value.set(.04*motion*sin(t*3.5-.8),.038*motion*cos(t*3.1),
   .025*motion*sin(t*3.5-1.58),.029*motion*cos(t*3.1-1.13))
 }
 update(0,{dt:0});
 return {root,update}
}
