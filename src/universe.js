import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {atmosphereNoise} from './sky.js'

const turn=2*Math.PI,step=turn/12

// The twelve sockets light clockwise from F♯ at the bottom. Bevels, dial marks
// and both layers of the crystals share a mesh and a single material.
function dial(uniforms){
  const parts=[]
  function add(g,hex,n=0){
    if(g.index)g=g.toNonIndexed()
    const c=new T.Color(hex),ink=new Float32Array(g.attributes.position.count*4)
    for(let i=0;i<ink.length;i+=4){
      ink[i]=c.r;ink[i+1]=c.g;ink[i+2]=c.b;ink[i+3]=n
    }
    g.deleteAttribute('uv')
    g.setAttribute('ink',new T.BufferAttribute(ink,4))
    parts.push(g)
  }
  const gold=0xffae29,sun=0xffde7c,blue=0x152147
  add(new T.CylinderGeometry(4.57,4.62,.5,96,1,true).rotateX(Math.PI/2),blue)
  add(new T.RingGeometry(3.94,4.57,120).translate(0,0,.25),blue)
  function rail(r,t,z,c,n){
    add(new T.TorusGeometry(r,t,7,120).translate(0,0,z),c,n)
  }
  rail(4.58,.082,.23,gold)
  rail(4.48,.025,.26,sun)
  rail(4.29,.041,.254,0x166590,-1)
  rail(4.09,.04,.265,blue)
  rail(3.995,.081,.274,gold)
  rail(3.94,.026,.328,0xa3ffff,-1)
  for(let i=0;i<12;i++){
    const angle=Math.PI-step*i
    const diamond=(w,h,d,z,c,n)=>add(new T.OctahedronGeometry(1)
      .scale(w,h,d).translate(0,4.42,z).rotateZ(angle),c,n)
    diamond(.35,i%3?.49:.55,.16,.326,blue)
    diamond(.273,.443,.137,.414,sun)
    diamond(.195,.354,.116,.493,blue)
    diamond(.148,.294,.115,.552,0x64faff,i+1)
    for(let j=1;j<6;j++){
      const main=j===3
      add(new T.BoxGeometry(main?.052:.029,main?.27:.13,.055)
        .translate(0,4.291,.30).rotateZ(angle-j*step/6),main?sun:gold)
    }
  }
  const geometry=mergeGeometries(parts)
  for(const p of parts)p.dispose()
  return new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      attribute vec4 ink;
      varying vec4 coat;
      varying vec3 N,eye;
      varying vec2 at;
      void main(){
        vec4 q=modelViewMatrix*vec4(position,1.);
        N=normalMatrix*normal;eye=-q.xyz;at=position.xy;coat=ink;
        gl_Position=projectionMatrix*q;
      }`,
    fragmentShader:`
      uniform float clock,level,opening;
      varying vec4 coat;
      varying vec3 N,eye;
      varying vec2 at;
      void main(){
        vec3 n=normalize(N),v=normalize(eye);
        float sun=clamp(dot(n,vec3(.49,.74,.52)),0.,1.);
        float shine=pow(max(0.,dot(reflect(-v,n),normalize(vec3(.48,.71,.44)))),11.);
        float glint=pow(.5+.5*cos(atan(at.y,at.x)*3.+clock*.95),10.);
        vec3 c=coat.rgb*(.46+.93*sun)+vec3(1.,.89,.59)*shine;
        if(coat.a>0.){
          vec3 crystal=mix(coat.rgb,vec3(1.,.57,.07),opening);
          c=mix(vec3(.009,.036,.082),crystal*(.55+.83*sun)+.27*glint,step(coat.a,level));
        }else if(coat.a<0.){
          c=coat.rgb*(.55+.55*glint+.5*opening);
        }else c+=glint*(.017+.54*coat.r);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }))
}

// Sweep twelve overlapping, curved vanes back under the bezel. Each
// vane uses the same polar grid, so the seams stay closed on the way out.
function shutter(uniforms){
  const points=[],idx=[],radial=16,across=6
  for(let n=0;n<12;n++){
    for(let i=0;i<=radial;i++)for(let j=0;j<=across;j++){
      const k=points.length/3
      points.push(i/radial,j/across,n)
      if(i&&j)idx.push(k-across-2,k-1,k,k-across-2,k,k-across-1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setIndex(idx)
  g.boundingSphere=new T.Sphere(new T.Vector3(),4.28)
  return new T.Mesh(g,new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      uniform float opening;
      varying vec4 plate;
      void main(){
        float u=position.x,v=position.y,id=position.z;
        float inner=4.07*opening*(1.-.16*v*(1.-v)*(1.-opening));
        float r=mix(inner,4.09,u);
        float a=1.570796-id*.523599+(v-.5)*.537+.88*(1.-r*.2445)-.58*opening;
        vec3 p=vec3(r*cos(a),r*sin(a),.09+.065*(1.-v)+.03*u);
        plate=vec4(r,v,id+1.,a);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float level,clock,opening;
      varying vec4 plate;
      void main(){
        float r=plate.x,v=plate.y;
        float lit=step(plate.z,level);
        float glimmer=.5+.5*cos(plate.w*2.+r*.58-clock*.64);
        vec3 c=mix(vec3(.005,.012,.044),vec3(.031,.09,.20),glimmer);
        c+=vec3(.033,.032,.093)*pow(1.-v,4.);
        c*=1.-.88*smoothstep(.82,.99,v);
        float edge=1.-smoothstep(.01,.043,v);
        c+=vec3(.41,.21,.023)*edge;
        float channel=1.-smoothstep(.008,.025,abs(v-.095));
        c+=vec3(.02,.6,.9)*channel*lit*(.16+.66*glimmer)*smoothstep(.75,3.1,r);
        float seam=abs(r-3.63);
        c+=vec3(.12,.48,.77)*lit*(1.-smoothstep(.018,.051,seam));
        float aperture=abs(r-4.05*opening);
        c+=vec3(.12,.71,1.)*opening/(1.+125.*aperture*aperture);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }))
}

// A concave sky behind the aperture. Warp the game's tileable cloud
// octaves along a logarithmic spiral, then feather dust over the arms.
function galaxy(uniforms){
  const g=new T.RingGeometry(.0001,4.17,96,12)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const r=Math.hypot(p.getX(i),p.getY(i))/4.17
    p.setZ(i,-1.82+1.68*r**4)
  }
  return new T.Mesh(g,new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      varying vec2 sky;
      void main(){
        sky=position.xy*.25;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float clock,opening;
      uniform sampler2D clouds;
      varying vec2 sky;
      mat2 rotate(float a){
        float c=cos(a),s=sin(a);
        return mat2(c,s,-s,c);
      }
      void main(){
        float r=length(sky);
        vec2 p=sky-vec2(.392,.318);
        vec2 disk=rotate(-.49)*p;
        disk.y*=1.44;
        float d=length(disk);
        vec2 flow=rotate(3.25*log(.145+d)-.044*clock-.23*opening)*disk;
        vec2 broad=texture2D(clouds,flow*.55+vec2(.64,.01*clock)).rg;
        vec2 fine=texture2D(clouds,flow*1.45+.20*broad).rg;
        vec2 grit=texture2D(clouds,flow*3.4+.11*fine).gb;
        vec2 mist=texture2D(clouds,sky*.83-.17*fine).rg;
        float grain=.43*fine.g+.26*grit.x+.31*mist.y;
        float warp=(broad.r-.5)*.54+(fine.r-.5)*.21+(grain-.5)*.08;
        float lane=flow.y+warp*(.25+.71*d);
        float arm=exp2(-abs(lane)*6.7);
        float curl=exp2(-abs(lane-.083)*26.);
        float dust=smoothstep(.33,.67,.36*grain+.34*fine.r+.30*mist.r);
        float fall=exp2(-1.89*d*d);
        vec3 deep=vec3(.002,.005,.037)+vec3(.075,.016,.19)*dust;
        vec3 gas=mix(vec3(.53,.055,.59),vec3(.018,.51,1.),
                     smoothstep(-.25,.29,lane-.04+mist.x-.5));
        vec3 c=deep+gas*(.11+.45*dust)*(arm+.58*curl)*(.41+fall);
        c+=vec3(.24,.11,.65)*fall*arm*(.4+grain);
        c+=vec3(1.,.37,.21)*arm*arm*fall*(.15+.82*dust);
        c*=.68+.53*grain;
        c+=vec3(.43,.69,1.)*smoothstep(.74,.96,grit.y)*(.23+arm+curl);
        float core=1./(1.+120.*d*d);
        c+=vec3(1.,.61,.25)*core*1.38+vec3(1.,.91,.84)*core*core;
        c+=vec3(1.,.78,.43)*exp2(-abs(p.y)*163.-abs(p.x)*4.);
        float edge=1.-clamp(r,0.,1.);
        c+=vec3(.054,.49,1.)*exp2(-edge*32.)*(.7+.7*broad.y);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }))
}

// A small foreground world cuts across the star field. Its rings share
// the planet's transform so the far half disappears behind the globe.
function planet(uniforms){
  const world=new T.SphereGeometry(.48,32,18),ice=new T.RingGeometry(.607,.843,64,4)
  world.rotateX(.27)
  ice.rotateX(1.27)
  for(const mesh of [world,ice]){
    const p=mesh.attributes.position,r=new Float32Array(p.count)
    if(mesh===ice)for(let i=0;i<p.count;i++)r[i]=Math.hypot(p.getX(i),p.getY(i),p.getZ(i))
    mesh.setAttribute('orbit',new T.BufferAttribute(r,1))
  }
  const result=new T.Mesh(mergeGeometries([world,ice]),new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,
    vertexShader:`
      attribute float orbit;
      varying float radius;
      varying vec2 coord;
      varying vec3 N,V;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        radius=orbit;coord=uv;N=normalMatrix*normal;V=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform float clock;
      uniform sampler2D clouds;
      varying float radius;
      varying vec2 coord;
      varying vec3 N,V;
      void main(){
        vec3 c;
        if(radius>.5){
          if(radius>.741&&radius<.777)discard;
          float line=.5+.5*sin(274.*radius);
          c=mix(vec3(.32,.09,.08),vec3(1.,.69,.28),.24+.71*line);
        }else{
          vec3 n=normalize(N);
          float shade=smoothstep(-.15,.85,dot(n,normalize(vec3(1.,.47,-.22))));
          float rim=1.-max(0.,dot(n,normalize(V)));
          float cloud=texture2D(clouds,coord*vec2(1.,2.)+vec2(clock*.015,0.)).r;
          float wave=.5+.5*cos(53.*coord.y+6.*cloud);
          c=vec3(.005,.004,.045)+vec3(.018,.018,.13)*cloud;
          c+=mix(vec3(.033,.11,.68),vec3(.16,.91,1.),wave*.7)*shade;
          c+=vec3(.28,.69,1.)*pow(rim,3.)*(.15+.92*shade);
        }
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }))
  world.dispose();ice.dispose()
  result.position.set(-2.28,.64,-.68)
  result.rotation.z=.37
  return result
}

function stars(uniforms){
  const geo=new T.InstancedBufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
  geo.setIndex([0,1,2,0,2,3])
  const count=460,coords=new Float32Array(count*4)
  for(let i=0;i<count;i++){
    const a=i*2.39996323,r=3.86*Math.sqrt((i+.5)/count)
    const t=Math.sin(i*47.63)*.5+.5
    const size=i%17===0?.18+.12*t:.036+.069*t
    coords.set([r*Math.cos(a),r*Math.sin(a),-1.59+1.53*(r/4.17)**4+.19*t,size],i*4)
  }
  geo.setAttribute('point',new T.InstancedBufferAttribute(coords,4))
  geo.instanceCount=count
  geo.boundingSphere=new T.Sphere(new T.Vector3(),4.4)
  return new T.Mesh(geo,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec4 point;
      uniform float clock;
      varying vec2 offset;
      varying vec3 light;
      void main(){
        float phase=dot(point.xy,vec2(17.,13.));
        float sparkle=.67+.33*sin(clock*2.42+phase);
        light=mix(vec3(.41,.8,1.),vec3(1.,.83,.42),.5+.5*cos(phase*2.))*sparkle;
        vec3 p=point.xyz;
        p.xy+=position.xy*point.w*(.56+.44*sparkle);
        offset=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 offset;
      varying vec3 light;
      void main(){
        float r=dot(offset,offset);
        float crosshair=1./(1.+3600.*min(offset.x*offset.x,offset.y*offset.y));
        float glow=2.2/(1.+89.*r)+.63*crosshair;
        gl_FragColor=vec4(light*glow,max(0.,1.-r));
        #include <colorspace_fragment>
      }`
  }))
}

export function createUniverse(scene,finish){
  const root=new T.Group()
  root.name='The circle of fifths'
  root.position.set(finish.x,finish.y,finish.z-6)
  root.visible=false
  scene.add(root)
  const uniforms={clouds:{value:atmosphereNoise()},clock:{value:0},level:{value:0},opening:{value:0}}
  const iris=shutter(uniforms)
  root.add(dial(uniforms),iris,planet(uniforms),galaxy(uniforms),stars(uniforms))
  return (t,tuned,opening,reduced)=>{
    root.visible=tuned>=0
    if(!root.visible)return
    uniforms.clock.value=reduced?0:t
    uniforms.level.value=tuned
    const fraction=T.MathUtils.smoothstep(opening,.12,.94)
    uniforms.opening.value=fraction
    iris.visible=fraction<1
  }
}
