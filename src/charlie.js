import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const {PI,sin,cos,max,min,exp}=Math;
const ginger=0xff9434,cream=0xfff3d8,ink=0x602533;
const gold=0xffba21,scarlet=0xed2346;
const fur=0,face=1,coat=2,eye=3,metal=4,light=5,plume=6,paw=7,silk=11;
const V=(x,y,z)=>new T.Vector3(x,y,z);

// One small tile of tapered hairs for all views of Charlie. The coat shader
// combs them in different directions and mipmaps fade them at game distance.
let brushed;
function brush(){
 if(brushed)return brushed;
 const dim=128,field=new Float32Array(dim*dim);
 let seed=2743;
 function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 for(let i=0;i<4200;i++){
  const x=random()*dim,y=Math.floor(random()*dim),span=5+Math.floor(22*random());
  const lean=random()*2.7-1.35,contrast=(random()-.5)*116;
  for(let j=0;j<span;j++){
   const t=j/span,u=x+t*lean,k=Math.floor(u),a=contrast*sin(PI*t),row=((y+j)&127)*dim;
   field[row+(k&127)]+=a*(1-u+k);
   field[row+((k+1)&127)]+=a*(u-k)
  }
 }
 const data=Uint8Array.from(field,n=>max(0,min(255,n+128)));
 const tex=new T.DataTexture(data,dim,dim,T.RedFormat);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;
 tex.generateMipmaps=true;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
 tex.needsUpdate=true;
 return brushed=tex
}

// The markings live on the undeformed surfaces, so they follow the round
// cheeks, blinking eyes and curling tail without a separate decal pass.
function finish(uniforms){
 return new T.ShaderMaterial({
  uniforms,
  vertexShader:`
   attribute vec4 tint;
   attribute vec3 mark;
   uniform vec4 paws[4];
   uniform float lift;
   uniform vec4 flick;
   uniform vec2 lids;
   varying vec3 N,P,q;
   varying vec4 dye;
   void main(){
    vec3 p=position,n=normal;
    dye=tint;q=mark;
    if(tint.w>6.5&&tint.w<10.5){
     vec4 stepPose=paws[int(tint.w-7.)];
     float foot=1.-smoothstep(.086,.302,p.y);
     float a=stepPose.w*foot*foot;
     mat2 turn=mat2(cos(a),sin(a),-sin(a),cos(a));
     vec2 pivot=vec2(.056,tint.w<8.5?.193:-.208);
     p.yz=pivot+turn*(p.yz-pivot);
     n.yz=turn*n.yz;
     // Plant the white socks, with the elbows and hocks flexing in
     // opposite directions between the paw and the moving shoulder.
     p.z+=foot*stepPose.x+stepPose.z*4.*foot*(1.-foot);
     p.y+=mix(lift,stepPose.y,foot);
    }else if(tint.w>5.5&&tint.w<6.5){
     p.xz+=flick.xy*smoothstep(.07,.88,q.x)+flick.zw*smoothstep(.58,1.,q.x);
    }else if(tint.w>2.5&&tint.w<3.5){
     float openEye=p.x<0.?lids.x:lids.y;
     p.y=mix(.012-.021*q.x*q.x,p.y,openEye);
     dye.r=openEye;
    }
    vec4 v=modelViewMatrix*vec4(p,1.);
    N=normalMatrix*n;P=v.xyz;
    gl_Position=projectionMatrix*v;
   }`,
  fragmentShader:`
   uniform sampler2D furMap;
   uniform vec4 gaze;
   varying vec3 N,P,q;
   varying vec4 dye;
   float line(float x,float w){
    float aa=max(.016,.64*fwidth(x));
    return 1.-smoothstep(w-aa,w+aa,abs(x));
   }
   float furSpot(vec2 uv,vec2 scale){
    vec2 v=uv/scale;
    return exp(-dot(v,v));
   }
   void main(){
    vec3 n=normalize(N),view=normalize(-P);
    vec3 c=dye.rgb,milk=vec3(1.,.948,.836);
    float kind=dye.w,x=abs(q.x),y=q.y,z=q.z;
    float facing=clamp(dot(n,view),0.,1.),rim=1.-facing;
    float sun=dot(n,normalize(vec3(-.55,.72,.52)));
    float grain=0.;
    if(kind>.5&&kind<1.5){
     // A soft cream blaze, curved tabby stripes and warm whisker pads.
     vec2 hair=vec2(q.x*(.82+.3*y)+.043*sin(y*7.+q.x*5.),.57*y-.31*z);
     grain=texture2D(furMap,hair).r-.5;
     float h=y+.48*smoothstep(.03,.96,-z);
     float ridge=q.x+.019*sin(6.*h)+.079*grain;
     float center=line(ridge,.025+.085*smoothstep(.24,.94,h))*smoothstep(.19,.54,h);
     float sweep=x-.335+.066*sin(h*4.7-.8)+.104*grain;
     float side=line(sweep,.029+.081*smoothstep(.35,1.,h))*smoothstep(.32,.68,h);
     float arch=y+.25*z-.086*sin(z*4.)+.071*grain;
     float cheek=(line(arch-.16,.079)+line(arch+.083,.052))*smoothstep(.38,.97,x);
     float band=max(max(center,side),min(1.,cheek));
     c=mix(vec3(1.,.718,.34),vec3(.98,.46,.115),smoothstep(-.38,.86,y));
     c+=vec3(.04,.104,.067)*furSpot(vec2(x-.44,y-.26),vec2(.31,.175))*max(0.,z);
     c=mix(c,vec3(.70,.239,.087),band*(.81+.23*grain));
     float blaze=-.37+.49*exp(-29.*x*x)+.043*cos(x*13.)+.108*grain;
     c=mix(c,milk,(1.-smoothstep(blaze-.084,blaze+.061,y))*smoothstep(-.12,.52,z));
     vec2 lid=vec2(x-.39,y+.063)/vec2(.283,.414);
     c*=1.-.25*furSpot(vec2(length(lid)-.82,0.),vec2(.35,1.))*smoothstep(.54,.93,z);
     c=mix(c,vec3(1.,.54,.48),.57*furSpot(vec2(x-.626,y+.418),vec2(.168,.113))*smoothstep(.25,.6,z));
    }else if(kind>1.5&&kind<2.5){
     grain=texture2D(furMap,vec2(z+.21*y*y,.45*y+.4*q.x)).r-.5;
     float back=line(q.x+.06*grain,.092)*smoothstep(.24,.77,y);
     float u=(z+.21*y*y+.018*sin(y*9.))*2.38+.12*grain;
     float band=line(fract(u+.5)-.5,.124+.04*y);
     float side=band*smoothstep(-.26,.6,y+.13*cos(17.*z));
     c=mix(c,vec3(.70,.226,.064),.85*max(back,side));
     c=mix(c,milk,1.-smoothstep(-.46,-.30,y-.07*cos(4.*z)+.08*grain));
     c*=1.-.22*smoothstep(.15,.98,z)*smoothstep(.03,.73,y);
    }else if(kind>5.5&&kind<6.5){
     grain=texture2D(furMap,vec2(.55*y+.27*z,.82*x)).r-.5;
     float band=line(fract(x*4.18+.23+.11*y+.13*grain)-.5,.154);
     c=mix(c,vec3(.70,.23,.071),.80*band);
     c=mix(c,milk,smoothstep(.735,.823,x+.016*y+.05*grain));
     c*=.77+.23*smoothstep(.0,.28,x);
    }else if(kind>6.5&&kind<10.5){
     c*=1.-.24*line(x-.333,.043)*smoothstep(.59,.94,z);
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
     float glint=gaze.w;
     vec3 iris=mix(vec3(.38,1.,.77),vec3(.016,.24,.405),smoothstep(-.85,.46,p.y));
     float fibres=texture2D(furMap,vec2(atan(p.y,p.x)*.159155,.21*length(p))).r-.5;
     iris+=vec3(.24,.33,.26)*fibres;
     iris+=vec3(.23,.19,.05)*line(length(p)-.694,.024)*smoothstep(.15,.82,-p.y);
     float pupil=length((p-vec2(0.,.086))*vec2(1.09,.97));
     c=mix(iris,vec3(.046,.029,.107),1.-smoothstep(.55+gaze.z,.616+gaze.z,pupil));
     c=mix(c,vec3(.069,.027,.082),smoothstep(.797,.93,edge));
     c+=vec3(.094,.128,.238)*smoothstep(.15,.7,y);
     c+=vec3(.12,.18,.25)*furSpot(uv-vec2(.1,.49),vec2(.76,.18));
     vec2 flash=uv-vec2(-.291,.32)-.27*gaze.xy;
     c+=vec3(.24,.38,.52)*furSpot(flash,vec2(.35,.37));
     c=mix(c,vec3(1.),1.-smoothstep(.143,.217,length(flash)-.026*glint));
     c+=vec3(.44,.60,.72)*glint*furSpot(flash,vec2(.36,.028));
     c+=vec3(.7,1.,1.)*(1.-smoothstep(.071,.13,length(uv-vec2(.355,-.298)+.19*gaze.xy)));
     c+=vec3(.65,.94,1.)*(1.-smoothstep(.038,.074,length(uv-vec2(-.53,.079))));
     c=mix(vec3(.16,.048,.075),c,smoothstep(.28,.72,dye.r));
    }else if(kind>4.5&&kind<5.5){
     c+=vec3(.28,.71,.95)*rim+.13*max(0.,sun);
    }else if(kind>3.5&&kind<4.5){
     vec3 r=reflect(-view,n);
     float arc=r.y-.34*r.x;
     c*=mix(vec3(.69,.42,.24),vec3(1.1,1.,.83),smoothstep(-.81,.76,arc));
     c+=vec3(.96,.78,.36)*line(arc-.38,.115);
     c+=vec3(.23,.15,.09)*rim+vec3(.94,.76,.49)*pow(max(0.,dot(r,normalize(vec3(-.36,.74,.59)))),14.);
    }else{
     // Warm key, soft cool underside and backlight caught by the fur.
     float wrap=smoothstep(-.82,1.02,sun);
     c*=mix(vec3(.68,.46,.54),vec3(1.07,1.055,1.015),wrap);
     c+=vec3(.014,.044,.096)*max(0.,n.x)*rim;
     float fluff=smoothstep(.23,.98,rim+.188*grain);
     c+=vec3(.31,.258,.152)*fluff*(.59+.41*n.y);
     c+=vec3(.062,.052,.036)*pow(max(sun,0.),7.);
     c*=1.+.166*grain;
     if(kind>10.5){
      vec3 r=reflect(-view,n);
      c+=vec3(.26,.16,.19)*pow(max(0.,dot(r,normalize(vec3(-.2,.65,.74)))),5.);
      c+=.097*vec3(1.,.4,.32)*line(r.y+.29*r.x-.30,.058);
     }
    }
    gl_FragColor=vec4(pow(max(vec3(0.),c),vec3(2.2)),1.);
    #include <colorspace_fragment>
   }`
 })
}

export function createCharlie(){
 const paws=Array.from({length:4},()=>new T.Vector4());
 const uniforms={paws:{value:paws},lift:{value:0},flick:{value:new T.Vector4()},
  lids:{value:new T.Vector2(1,1)},gaze:{value:new T.Vector4()},furMap:{value:brush()}};
 const material=finish(uniforms),batches=new Map();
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
 // A single closed ear shell goes over the warm rolled rim and down
 // into the pink cup. The outer wall remains visible in the chase camera.
 function earCup(ear,s){
  const outline=new T.CatmullRomCurve3([
   V(-.11,-.035,0),V(-.086,.027,0),V(-.022,.114,0),V(.046,.174,0),
   V(.068,.173,0),V(.087,.14,0),V(.108,.036,0),V(.092,-.034,0),V(.013,-.058,0)
  ],true);
  const n=32,edge=outline.getSpacedPoints(n),pos=[],idx=[];
  const shell=[
   [.001,-.074,0xe95521],[.46,-.066,0xff7734],[.81,-.042,0xff9b3a],
   [.968,-.014,0xffb451],[1,.018,0xffa139],[.967,.043,0xffb854],
   [.863,.062,0xffce7e],[.754,.064,0xffeca7],[.702,.058,0xffb58a],
   [.635,.042,0xf76673],[.55,.021,0xe94d66],[.36,.014,0xff7993],[.001,.009,0xff9fb1]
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
  put(ear,g,ginger);
  for(let j=0;j<shell.length;j++){
   const c=shell[j][2];
   for(let i=0;i<n;i++)g.attributes.tint.setXYZ(j*n+i,(c>>16)/255,((c>>8)&255)/255,(c&255)/255)
  }
  for(let j=0;j<3;j++){
   const x=s*(.001+j*.022),h=.074+.034*sin(1.5*j);
   tuft(ear,[
    [x-.012*s,-.012,.065,.026,.017,0xffac6c],[x,.024,.064,.023,.013],
    [x+.003*s,h*.61,.054,.013,.009],[x+s*(.022-j*.007),h,.038,.001,.001,0xfff7e9]
   ],cream)
  }
 }
 const root=joint(null,'Charlie'),rig=joint(root,'Kitten'),body=joint(rig,'Body');
 const head=joint(body,'Head',0,.535,.205),eyes=joint(head,'Eyes',0,-.014,0);
 const tail=joint(body,'Tail',0,.309,-.285);
 const ears=[],wings=[];
 oval(body,[0,.294,-.055],[.192,.188,.321],ginger,coat,28);
 oval(body,[0,.253,.159],[.15,.133,.149],cream,fur,21);
 oval(head,[0,0,0],[.27,.207,.218],ginger,face,42);
 for(let j=-1;j<=1;j++){
  const x=.044*j;
  tuft(head,[
   [x,.163,.035,.036,.045,0xe36823],[x+.004,.193,.023,.027,.026],
   [x+.022,.209-.009*j*j,.004,.016,.015,0xffb54a],[x+.044,.228-.012*j*j,-.012,.001,.001,0xffdc76]
  ],0xff9228)
 }

 // A rolled satin ribbon, loop and swinging enamel pendant.
 const band=new T.LatheGeometry([
  [.164,.287],[.18,.289],[.191,.301],[.194,.321],[.193,.344],[.185,.361],[.16,.367]
 ].map(p=>new T.Vector2(...p)),36);
 put(body,band.scale(1,1,.94).translate(0,0,.156),scarlet,silk);
 for(const y of [.296,.351]){
  const hem=new T.TorusGeometry(.188,.0045,6,32);
  put(body,hem.rotateX(PI/2).scale(1,1,.944).translate(0,y,.156),0xff6353,silk)
 }
 const tag=joint(body,'Star bell',0,.306,.341);
 put(tag,new T.TorusGeometry(.014,.0055,7,16).translate(0,-.007,.004),gold,metal);
 oval(tag,[0,-.062,.005],[.055,.055,.018],gold,metal,22);
 put(tag,new T.TorusGeometry(.045,.006,8,26).translate(0,-.062,.015),gold,metal);
 oval(tag,[0,-.062,.016],[.042,.042,.007],0xca2943,silk,18);
 const star=new T.BufferGeometry(),rays=[0,-.062,.034],sides=[];
 for(let j=0;j<8;j++){
  const r=j%2?.014:.037,a=j*PI/4;
  rays.push(cos(a)*r,-.062+sin(a)*r,.023);
  sides.push(0,j+1,(j+1)%8+1)
 }
 star.setAttribute('position',new T.Float32BufferAttribute(rays,3));star.setIndex(sides);star.computeVertexNormals();
 put(tag,star,0xffdf63,metal);

 // Soft jowls, pink nose, whisker roots and a curved smile.
 oval(head,[0,-.12,.179],[.073,.04,.041],cream,fur,18);
 for(const s of [-1,1]){
  oval(head,[s*.04,-.08,.203],[.06,.047,.041],cream,fur,20);
  curve(head,[[0,-.068,.245],[s*.008,-.09,.243],[s*.031,-.103,.24],[s*.056,-.091,.242]],.0048,ink,fur,.46);
  oval(eyes,[s*.107,0,.196],[.074,.084,.035],0xffffff,eye,26,s*.35);
  for(const [x,y,z] of [[.063,-.074,.241],[.079,-.082,.234],[.062,-.09,.241]]){
   oval(head,[s*x,y,z],[.0033,.0033,.003],0xc67b56,fur,7)
  }
  for(const k of [-1,1]){
   curve(head,[[s*.076,-.083+.01*k,.227],[s*.13,-.078+.014*k,.205],
    [s*.22,-.078+.024*k,.165],[s*.318,-.09+.048*k,.119]],.0035,0x793933,fur,.36)
  }
  for(let j=0;j<3;j++){
   const x=s*(.295-j*.012),y=-.04-.033*j;
   tuft(head,[
    [s*.17,y,.027,.046,.063,0xfd8228],[s*.226,y+.006,.046,.035,.049],
    [s*.257,y+.011,.036,.02,.026],[x,y+.028-.016*j,.021,.001,.001,j===0?0xffac46:0xffeda3]
   ],[0xff9d36,0xffbe68,0xffe9b6][j])
  }
  // Little cream locks fanning out below the collar.
  tuft(body,[
   [s*.061,.281,.218,.04,.04],[s*.078,.231,.251,.043,.026],
   [s*.068,.181,.249,.028,.021],[s*.041,.151,.236,.002,.002]
  ],cream);
  const ear=joint(head,'Ear',s*.152,.116,-.008);
  ears.push(ear);earCup(ear,s);

  // Three overlapping, pointed light feathers emerge from each shoulder.
  const wing=joint(body,'Sky wing',s*.125,.393,-.02);
  wings.push(wing);
  for(let j=2;j>=0;j--){
   const x=s*(.385-j*.062),y=.217-j*.113,z=-.156-j*.092;
   tuft(wing,[
    [0,0,0,.024,.028,0x4f6bdd],[x*.34,y*.29,z*.4,.066,.042],
    [x*.54,y*.43,z*.63,.063,.037],[x*.75,y*.65,z*.81,.036,.022,0x8dfbff],
    [x,y,z,.002,.002,0xedffff]
   ],[0x94fbff,0x42baff,0x8263ff][j],light);
   curve(wing,[[0,0,0],[x*.45,y*.39+.029,z*.52],[x*.89,y*.81+.012,z*.92]],.008,0xd6ffff,light)
  }
  oval(wing,[s*.037,0,-.007],[.049,.04,.047],gold,metal)
 }
 tuft(head,[
  [0,-.078,.241,.005,.004,0x672232],[0,-.068,.244,.018,.012,0xa52248],
  [0,-.056,.244,.03,.017],[0,-.048,.244,.026,.015,0xfe7582],
  [0,-.044,.242,.014,.01,0xffadb4],[0,-.043,.241,.001,.001]
 ],0xe84162,silk,16);
 oval(head,[-.008,-.052,.259],[.009,.0035,.003],0xffe2d9,light,8);

 // Four legs share a single indexed batch. Preserve generous haunches on
 // the back pair and a slimmer forearm above each white sock.
 for(let i=0;i<4;i++){
  const front=i<2,x=(i%2?1:-1)*(front?.108:.119),z=front?.171:-.23,k=paw+i;
  oval(rig,[x,.221,z+(front?-.016:.019)],[front?.073:.091,.113,front?.079:.112],ginger,k,16);
  oval(rig,[x,.159,z-.012],[.057,.084,.061],0xf4761e,k);
  oval(rig,[x,.1,z],[.059,.066,.064],cream,k);
  oval(rig,[x,.05,z+.022],[.072,.05/.896,.088],cream,k,22,0,true)
 }
 const path=new T.CatmullRomCurve3([
  V(0,0,0),V(-.035,.018,-.068),V(-.136,.049,-.106),V(-.235,.144,-.111),
  V(-.26,.246,-.059),V(-.232,.281,.019),V(-.162,.271,.063),V(-.122,.244,.07)
 ]);
 const plumeGeo=new T.TubeGeometry(path,42,1,16,false);
 const {position,normal,uv}=plumeGeo.attributes,axis=new T.BufferAttribute(new Float32Array(position.count*3),3);
 for(let i=0;i<position.count;i++){
  const u=uv.getX(i),p=path.getPointAt(u);
  const radius=(.041+.03*sin(PI*.74*u))*Math.sqrt(max(0,1-max(0,(u-.844)/.156)**2));
  position.setXYZ(i,p.x+radius*normal.getX(i),p.y+radius*normal.getY(i),p.z+radius*normal.getZ(i));
  axis.setXYZ(i,u,sin(2*PI*uv.getY(i)),cos(2*PI*uv.getY(i)))
 }
 plumeGeo.computeVertexNormals();
 put(tail,plumeGeo,ginger,plume,axis);

 for(const [joint,shapes] of batches){
  if(!shapes.length)continue;
  const mesh=new T.Mesh(mergeGeometries(shapes),material);
  mesh.name='Charlie · '+joint.name;mesh.geometry.computeBoundingSphere();mesh.geometry.boundingSphere.radius+=.19;
  joint.add(mesh);
  for(const shape of shapes)shape.dispose()
 }
 batches.clear();

 let stride=0,cheer=0;
 function update(t,{dt=1/60,move=0,flight=false,victory=false,reduced=false,preview=false}={}){
  const run=flight||victory?0:min(1,max(0,move)),motion=reduced?0:1;
  const step=min(.1,max(0,dt));
  stride=(stride+step*(9+14*run))%(2*PI);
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
   const reach=flight?(front?.117:-.108):.123*cos(a)*run;
   const wave=i===1?perkUp:0;
   const height=flight?.095+.009*motion*sin(t*5+i):.086*swing;
   const flex=flight?(front?-.28:.44):swing*(.31-.49*cos(a));
   paws[i].set(reach*(1-wave)+wave*.16,
    height*(1-wave)+wave*(.15+.031*motion*sin(cheer*13)),
    (front?-.034:.038)*(flight?1:swing),
    flex*(1-wave)-wave*(1.08+.15*motion*sin(cheer*13)))
  }
  const curious=max(0,cos(t*1.29-.63))**5*rest;
  const glance=rest*(.17*sin(t*1.18)+.095*sin(t*.62));
  const sniff=max(0,cos(t*1.36-2.19))**6*rest;
  head.rotation.set(-.109-.073*curious+.035*run*pulse*motion+.033*sniff*cos(t*16),
   glance,.174*curious-.035*rest*sin(t*2.2)-.165*perkUp,'YXZ');
  head.position.y=.535+.004*sniff*sin(t*16);
  const blink=t%6.57;
  const squint=max(0,1-Math.abs(blink-1.39)/.119,1-Math.abs(blink-4.82)/.136,
   .78-Math.abs(blink-5.164)/.099);
  const lid=max(.056,1-squint*1.38*motion),wink=min(1,max(0,(.251-Math.abs(cheer-.59))/.115));
  uniforms.lids.value.set(lid,max(.062,lid-1.47*wink*motion));
  uniforms.gaze.value.set(.06*rest*Math.tanh(4*sin(t*1.32+.31)),.044*curious,
   .027*curious,.5+.49*motion*sin(4.2*t));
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
  uniforms.flick.value.set(.058*motion*sin(t*3.5-.8),.038*motion*cos(t*3.1),
   .046*motion*sin(t*3.5-1.58),.029*motion*cos(t*3.1-1.13))
 }
 update(0,{dt:0});
 return {root,update}
}
