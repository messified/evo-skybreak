import * as T from 'three'
import {stages} from './stages.js'

const TAU = Math.PI*2
const clamp = x => Math.max(0,Math.min(1,x))
function canvas(w,h) {
  const c=document.createElement('canvas')
  c.width=w; c.height=h
  return c.getContext('2d')
}
function texture(ctx) {
  const map=new T.CanvasTexture(ctx.canvas)
  map.colorSpace=T.SRGBColorSpace
  map.minFilter=T.LinearMipmapLinearFilter
  return map
}

// Tileable, multiscale brush grain. Bake the octaves once, then reuse the
// same texture for cirrus, cloud contours and the distant cliffs.
let brushed
export function atmosphereNoise(){
  if(brushed)return brushed
  const size=256, pixels=new Uint8Array(size*size*4)
  let seed=13016
  const lattice=Float32Array.from({length:size*size},()=>(
    (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296
  ))
  function noise(x,y,f){
    const u=x*f/size,v=y*f/size,i=u|0,j=v|0
    let a=u-i,b=v-j
    a*=a*(3-2*a);b*=b*(3-2*b)
    const right=(i+1)%f,below=(j+1)%f
    return (lattice[i+size*j]*(1-a)+lattice[right+size*j]*a)*(1-b)+
      (lattice[i+size*below]*(1-a)+lattice[right+size*below]*a)*b
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const k=4*(y*size+x)
    let f=4,a=.49
    let broad=0,detail=0
    for(let n=0;n<6;n++){
      const b=noise(x,y,f)
      broad+=a*b
      if(n>=2)detail+=a*b*4
      a*=.52;f*=2
    }
    pixels[k]=255*clamp(broad)
    pixels[k+1]=255*clamp(detail)
    pixels[k+2]=255*lattice[k/4];pixels[k+3]=255
  }
  brushed=new T.DataTexture(pixels,size,size)
  brushed.wrapS=brushed.wrapT=T.RepeatWrapping
  brushed.magFilter=T.LinearFilter
  brushed.minFilter=T.LinearMipmapLinearFilter
  brushed.generateMipmaps=brushed.needsUpdate=true
  return brushed
}

// Bake a striped, oblique ice giant. Each latitude is projected onto the
// sphere before the bands are painted so they curve toward the limb.
function giant() {
  const c=canvas(1600,840),R=288
  c.translate(800,420);c.rotate(-.307)
  const halo=c.createRadialGradient(0,0,R*.88,0,0,R*1.41)
  halo.addColorStop(0,'#d6ffffba')
  halo.addColorStop(.4,'#78e6ff4c')
  halo.addColorStop(1,'#86eaff00')
  c.fillStyle=halo;c.fillRect(-408,-408,816,816)
  function rings(front){
    c.save()
    c.scale(1,.187)
    for(let i=0;i<160;i++){
      const t=i/160,r=R*(1.39+t*1.17)
      if((t>.29&&t<.315)||(t>.68&&t<.735)||(t>.77&&t<.81)||(t>.84&&t<.945))continue
      const fade=.5+.5*Math.sin(t*43+.6*Math.sin(t*13))
      const intensity=t<.32?.38:t<.7?.92:t<.84?.43:.72
      c.globalAlpha=intensity*(.58+.26*fade+.14*Math.sin(i*1.79))*(front?1:.75)
      c.beginPath()
      c.arc(0,0,r,front?0:Math.PI,front?Math.PI:TAU)
      c.lineWidth=3.3
      c.strokeStyle=fade>.65?'#fff1df':fade<.33?'#77dfff':'#cbdfff'
      c.stroke()
    }
    c.restore()
  }
  rings(false)
  const globe=canvas(R*2,R*2), pixels=globe.createImageData(R*2,R*2),p=pixels.data
  for(let j=0;j<2*R;j++){
    const y=(j+.5)/R-1
    for(let i=0;i<2*R;i++){
      const x=(i+.5)/R-1, q=x*x+y*y
      if(q>1)continue
      const z=Math.sqrt(1-q),idx=4*(j*R*2+i)
      const lat=y*.982-z*.187
      const wobble=.007*Math.sin(18*x+12*lat)+.003*Math.cos(49*x-32*lat)
      const l=lat+wobble
      const broad=(.5+.5*Math.sin(21*l+Math.cos(7*l)))
      const pearl=(.5+.5*Math.cos(l*49+.57*Math.sin(x*12+l*6)))**4
      const strand=(.5+.5*Math.cos(120*l+2.9*Math.sin(l*44+x*3)))**5
      const sun=clamp(.4-.67*x-.7*y+.24*z)
      const rim=(1-z)**3,lit=sun*sun
      const white=clamp(.22*broad+.16*strand+.27*pearl)
      const rgb=[
        18+112*lit+white*141+46*pearl*lit,
        93+108*lit+white*83+15*broad,
        175+50*lit+white*52
      ]
      for(let k=0;k<3;k++){
        const edge=[255,252,240][k]
        const c=rgb[k]+rim*(edge-rgb[k])*(.43+.59*sun)
        p[idx+k]=c+(edge-c)*.54*lit
      }
      p[idx+3]=clamp((1-q)*R*.5)*255
    }
  }
  globe.putImageData(pixels,0,0)
  c.drawImage(globe.canvas,-R,-R)
  rings(true)
  return texture(c)
}

// A tile of concentric clusters, with a warm sunlit lip and a blue base.
// Only built once, so the clouds drift without per-frame geometry updates.
function clouds() {
  const w=2048,h=1024,c=canvas(w,h)
  let seed=96542
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const between=(a,b)=>a+rand()*(b-a)
  function tuft(x,y,r,aspect,strength,soft){
    const cloud=c.createRadialGradient(x-.19*r,y-.59*r,.1*r,x+.08*r,y+.57*r,1.54*r)
    cloud.addColorStop(0,'#fffcee')
    cloud.addColorStop(.28,'#fff6ec')
    cloud.addColorStop(.45,'#edeefa')
    cloud.addColorStop(.68,'#d2e5ff')
    cloud.addColorStop(.84,'#beddfa')
    cloud.addColorStop(1,'#a4d7ff')
    c.globalAlpha=strength*.84
    c.fillStyle=cloud
    c.beginPath();c.ellipse(x,y,r*aspect,r,0,0,TAU);c.fill()
    if(!soft&&r>12){
      c.lineWidth=Math.max(.8,r*.036)
      c.beginPath();c.ellipse(x,y,r*aspect,r,0,-2.58,-1.08)
      c.strokeStyle='#fffcf5a0';c.stroke()
    }
  }
  function bank(x,y,r,opacity){
    const parts=[]
    for(let i=-4;i<=4;i++){
      const u=i*.25,s=between(.37,.68)*(1-.64*Math.abs(u))
      parts.push([u*r*1.1,r*(u*u*.34-.55*s),r*s,between(1,1.34)])
    }
    const puffs=[]
    for(const [px,py,pr] of parts){
      for(let n=0;n<7;n++){
        const a=between(-2.9,-.13)
        puffs.push([px+Math.cos(a)*pr,py+Math.sin(a)*pr*.82,pr*between(.12,.36),between(.98,1.36)])
      }
    }
    const baseShade=c.createLinearGradient(0,y-r*1.15,0,y+r*.87)
    baseShade.addColorStop(0,'#bdd8fa00')
    baseShade.addColorStop(.72,'#b9dffdb0')
    baseShade.addColorStop(1,'#c2e9ff00')
    for(let offset=-w;offset<=w;offset+=w) {
      const ox=x+offset
      if(ox<-2*r||ox>w+2*r)continue
      c.save()
      c.translate(ox,0)
      for(const [dx,dy,s,k] of parts)tuft(dx,y+dy,s,k,opacity,false)
      for(const [dx,dy,s,k] of puffs)tuft(dx,y+dy,s,k,opacity*.82,s<8)
      c.globalAlpha=opacity
      c.fillStyle=baseShade
      c.beginPath();c.ellipse(0,y+r*.24,r*1.55,r*.68,0,0,TAU);c.fill()
      c.restore()
    }
  }
  for(let i=0;i<28;i++)bank(i*76,between(194,250),between(32,81),.55)
  for(const [x,y,r] of [[190,181,128],[385,178,108],[594,204,89],[838,215,144],
    [970,209,81],[1122,233,76],[1335,221,78],[1521,182,156],[1724,229,175],[1880,198,107],[2040,174,101]]){
    bank(x,y,r,.97)
  }
  for(let i=0;i<15;i++)bank(i*144,between(288,410),between(89,138),.77)
  for(let i=0;i<10;i++)bank(i*217,between(501,657),between(120,182),.53)
  for(let i=0;i<7;i++)bank(i*315,between(781,948),between(128,273),.27)
  const map=texture(c)
  map.wrapS=T.RepeatWrapping
  return map
}

// Planet center, scale and tilt, then its reflected light, middle sky,
// cloud highlights, sunlight and the strength of the night sky.
const heavens=[
  [.052,.074,1,0,0xffffff,0x37a8f9,0xffffff,0xffe6b5,0],        // Spark Island
  [-.152,.042,.79,-.65,0xffc397,0xc48495,0xffe5d2,0xffbc86,0], // Coral Run
  [.164,.057,.67,.21,0xa6faff,0x65bdf7,0xd9f9ff,0x9fdcff,0],   // Frost Harbor
  [-.086,.079,1.23,-.41,0xff975e,0xde626b,0xfa9281,0xff8036,.39], // Ember Ridge
  [.19,.04,.84,.09,0x92ffc8,0x1ebfbe,0xc7ffde,0xcaffb6,0],     // Jade Falls
  [-.128,.095,1.13,.16,0xffe39a,0xe99755,0xffedac,0xffca5c,0], // Sunspire
  [.115,.062,1.17,-.67,0xaabaff,0x383387,0x6860cc,0x544cbc,1],  // Moonlit Grove
  [-.17,.054,.83,.41,0xffaaf9,0xd660d1,0xfdbbfb,0xfa92ef,.53], // Prism Peaks
  [.086,.041,.6,-.18,0xffeeed,0x7fc3fb,0xffedfc,0xffdbdc,0],    // Cloud Garden
  [-.144,.02,.92,-.93,0x9b8ff1,0x2f326f,0x494b97,0x466bd2,.74], // Thunder Reef
  [-.18,.051,.68,.15,0x92ffef,0x193579,0x4674a4,0x4497b2,1],   // Aurora Vale
  [.184,.072,.82,-.55,0xffcb82,0x38135a,0x663e99,0x9860b4,1.28] // Astral Crown
]

// Pack stars, the crown constellation and its dust lane into independent
// channels. Only the first visit to a twilight level needs to paint them.
function constellations(){
  const c=canvas(1536,512)
  c.fillStyle='#000';c.fillRect(0,0,1536,512)
  c.globalCompositeOperation='lighter'
  let seed=8941
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  function flare(x,y,r){
    c.globalAlpha=1
    c.beginPath()
    for(let i=0;i<8;i++){
      const s=i%2?r*.18:r,a=i*Math.PI/4
      c.lineTo(x+s*Math.cos(a),y+s*Math.sin(a))
    }
    c.fill()
    for(let k=1;k<=4;k++){
      c.globalAlpha=.36/k
      c.beginPath();c.arc(x,y,r*k*.39,0,TAU);c.fill()
    }
  }
  c.fillStyle='#f00'
  for(let i=0;i<1700;i++){
    const x=rand()*1536,y=rand()*512,r=.56+rand()**3*1.56
    if(i%37===0)flare(x,y,3+rand()*6)
    else{
      c.globalAlpha=.36+.64*rand()
      c.beginPath();c.arc(x,y,r,0,TAU);c.fill()
    }
  }
  c.fillStyle='#00f'
  for(let i=0;i<3800;i++){
    const x=rand()*1536,y=252+71*Math.sin(x*TAU/1536)+(rand()+rand()-1)*109
    const r=.69+1.34*rand()
    c.globalAlpha=.2+.79*rand()
    c.fillRect(x,y,r,r)
  }
  c.translate(768,311)
  c.fillStyle=c.strokeStyle='#0f0'
  const crown=[[-151,-29],[-76,1],[-52,-18],[0,-67],[52,-18],[76,1],
    [151,-29],[110,34],[0,54],[-110,34]]
  c.globalAlpha=.78;c.lineWidth=1.8
  c.beginPath()
  for(const [x,y] of crown)c.lineTo(x,y)
  c.closePath();c.stroke()
  for(const [x,y] of crown)flare(x,y,y===-67?20:11)
  const map=texture(c)
  map.wrapS=T.RepeatWrapping
  return map
}

// The title and game have separate cameras but share these large textures.
let planetTexture,cloudTexture,starTexture
// Draw the entire backdrop in a single pass. Screen-space parallax keeps
// the planet in view on portrait tablets and broad desktop windows alike.
export function createSky(scene,camera,portrait=false){
  const uniforms={
    ice:{value:planetTexture??=giant()},cotton:{value:cloudTexture??=clouds()},ratio:{value:camera.aspect},
    framing:{value:new T.Vector3()},
    slope:{value:0},drift:{value:0},px:{value:0},brush:{value:atmosphereNoise()},
    bank:{value:0},lift:{value:0},zoom:{value:1},
    zenith:{value:new T.Color()},middle:{value:new T.Color()},horizon:{value:new T.Color()},
    sea:{value:new T.Color()},puffs:{value:new T.Color()},sunlight:{value:new T.Color()},
    vaporLight:{value:new T.Color()},planetLight:{value:new T.Color()},
    orbit:{value:new T.Vector4()},tilt:{value:new T.Vector2()},
    night:{value:new T.Vector3()},stars:{value:null}
  }
  let current=-1
  function changeSky(index){
    current=index
    const [x,y,size,roll,tone,mid,cloud,sun,dark]=heavens[index]
    const u=uniforms
    u.orbit.value.set(x,y,1/size,index===0?0:.69)
    u.tilt.value.set(Math.cos(roll),Math.sin(roll))
    u.planetLight.value.setHex(tone)
    u.puffs.value.setHex(cloud)
    if(dark&&!u.stars.value)u.stars.value=starTexture??=constellations()
    u.night.value.set(dark,index*.237,index===10?1:index===11?2:0)
    if(index===0){
      // Original linear colors of the daylight opening.
      u.zenith.value.setRGB(.008,.073,.41)
      u.middle.value.setRGB(.037,.39,.95)
      u.horizon.value.setRGB(.57,.85,1)
      u.sea.value.setRGB(.12,.54,.92)
      u.vaporLight.value.setRGB(.9,.96,1)
      u.sunlight.value.setRGB(1,.8,.46)
    }else{
      const [top,bottom]=stages[index].sky
      u.zenith.value.setHex(top)
      u.middle.value.setHex(mid)
      u.horizon.value.setHex(bottom)
      u.sea.value.copy(u.middle.value).lerp(u.horizon.value,.31)
      u.vaporLight.value.copy(u.puffs.value).lerp(u.zenith.value,.24)
      u.sunlight.value.setHex(sun)
    }
  }
  changeSky(0)
  const material=new T.ShaderMaterial({
    uniforms,defines:portrait?{COVER:1}:{},depthWrite:false,depthTest:false,
    vertexShader:`
      varying vec2 v;
      void main(){
        v=vec2(uv.x,1.-uv.y);
        gl_Position=vec4(position.xy,1.,1.);
      }`,
    fragmentShader:`
      uniform sampler2D ice,cotton,brush,stars;
      uniform float ratio,slope,drift,px,bank,lift,zoom;
      uniform vec3 zenith,middle,horizon,sea,puffs,sunlight,vaporLight,planetLight,night;
      uniform vec4 orbit;
      uniform vec2 tilt;
      varying vec2 v;
      #ifdef COVER
      uniform vec3 framing;
      // Follow the character's projection as the title moves between a
      // tall phone and a wide tablet. All radii are in model units.
      vec3 sunrise(vec3 sky){
        vec2 p=(v-framing.xy)*vec2(ratio,-1.)*framing.z;
        vec2 u=p+vec2(.24,-.25);
        float r=length(u);
        vec2 normal=u/max(.01,r);
        float streak=texture2D(brush,.26*normal).g;
        float beam=texture2D(brush,.8*normal).g;
        vec3 rose=vec3(1.,.187,.114),honey=vec3(1.,.65,.17),iceLight=vec3(.184,.62,1.);
        vec3 c=sky*mix(vec3(.24,.25,.53),vec3(.9,.82,1.),smoothstep(.25,1.12,v.y));
        c+=mix(rose,honey,.48)*exp(-1.51*r*r)*(.41+streak*.73+beam*.21);
        c+=vec3(.22,.07,.28)*exp(-1.32*abs(r-1.19))*abs(beam-.3);
        c+=iceLight*exp(-3.4*length(p-vec2(.96,-.59)))*.78;
        // A trailing arc of light behind the flight silhouette.
        float fall=exp(-.77*p.x*p.x);
        float path=p.y+1.18-p.x*(.21*p.x+.17);
        float w=fwidth(path);
        float hairline=1.-smoothstep(.001,.005+w,abs(path));
        float rim=1.-smoothstep(.0008,.002+w,abs(path+.097*fall));
        float veil=exp(-9.*abs(path))*(.42+.38*streak);
        c+=mix(rose,honey,.52+.43*cos(4.*p.x))*fall*(.81*hairline+.35*rim+.8*veil);
        // Distant flecks catch the backlight, with the largest ones
        // breaking into fine four-point stars.
        vec2 z=p*4.;
        vec2 id=floor(z);
        vec3 seed=texture2D(brush,(id+.5)/49.).rgb;
        vec2 q=(fract(z)-.5)*1.4+fract(seed.rg*23.)-.5;
        float radius=length(q);
        float core=exp(-radius*radius*1480.);
        float points=exp(-8.6*radius-120.*min(abs(q.x),abs(q.y)));
        float flake=core+points*1.45+exp(-radius*radius*58.)*.18;
        c+=mix(iceLight,honey,seed.r)*flake*smoothstep(.46,.8,fract(seed.g*19.3))*smoothstep(.62,1.2,r);
        return c;
      }
      #endif
      vec3 starlight(vec2 p){
        float shift=night.z>1.5 ? .14*ratio : night.y;
        vec3 lights=texture2D(stars,vec2(.5+(p.x+shift)*.625,.5-p.y*1.875)).rgb;
        vec3 glow=lights.r*night.x*vec3(.75,.85,1.);
        if(night.z>.5){
          // Vertical ribbons drawn from the existing brush map. The lower
          // hem stays in focus while the light diffuses toward the zenith.
          float wave=sin(7.4*p.x+drift*128.);
          vec2 rays=texture2D(brush,vec2(p.x*1.31+.16*p.y+drift*12.,.3*p.y+drift*4.)).rg;
          float h=.063+.067*wave+.104*(rays.r-.5)-p.y;
          float hem=smoothstep(-.012,.012,h);
          float curtain=hem*(1.-smoothstep(.0,.20,h));
          float rim=hem*(1.-smoothstep(.0,.034,h));
          float strands=.18+.82*smoothstep(.23,.77,rays.g);
          if(night.z<1.5){
            vec3 aurora=mix(vec3(.016,.96,.57),vec3(.37,.034,.78),smoothstep(.0,.144,h));
            glow+=aurora*strands*(.56*curtain+.51*rim);
            glow+=vec3(.065,.27,.54)*strands*(1.-smoothstep(.0,.052,abs(h-.066)));
          }else{
            glow+=vec3(.49,.066,.85)*strands*curtain*.49;
            glow+=vec3(.57,.32,1.)*lights.b;
            // Keep a single crown even when the star tile wraps on a TV.
            float crown=lights.g*(1.-smoothstep(.18,.32,abs(p.x+shift)));
            glow+=vec3(1.,.63,.15)*crown*1.53;
          }
        }
        return glow*smoothstep(-.265,-.225,p.y)*(1.-smoothstep(.074,.238,p.y));
      }
      void main(){
        vec2 xy=(v-.5)*vec2(ratio,1.)*zoom;
        xy+=bank*vec2(xy.y,-xy.x);
        float y=xy.y+.5+slope;
        float x=xy.x+px;
        vec3 blue=mix(zenith,middle,smoothstep(-.10,.18,y));
        vec3 sky=mix(blue,horizon,smoothstep(.08,.41,y));
        sky=mix(sky,sea,smoothstep(.47,1.10,y));
        vec2 vapor=texture2D(brush,vec2(x*.39+drift,y*1.97+.29)).rg;
        float wisp=smoothstep(.535,.78,vapor.r*.74+vapor.g*.26);
        sky=mix(sky,vaporLight,.21*wisp);
        if(night.x>0.&&y<.24)sky+=starlight(vec2(x,y));
        vec2 q=vec2(x-(orbit.x+.036*lift)*ratio,y-orbit.y);
        q=mat2(tilt.x,tilt.y,-tilt.y,tilt.x)*q*orbit.z;
        vec2 uvPlanet=vec2(.5+q.x/.88,.5-q.y/.462);
        vec4 world=texture2D(ice,clamp(uvPlanet,0.,1.));
        world.rgb=mix(world.rgb,vec3(dot(world.rgb,vec3(.26,.64,.10))),orbit.w)*planetLight;
        sky=mix(sky,world.rgb,world.a*(1.-smoothstep(.04,.275,y)*.85));
        // Curl the warm crown of the cloud deck at two different scales.
        vec2 weather=vec2(x*.67+drift,y+.35-lift*.025);
        vec2 gust=texture2D(brush,weather).rg-.5;
        vec2 grain=texture2D(brush,weather*4.7-drift*.57).gr-.5;
        vec2 warp=gust*.061+grain*.014;
        vec2 cloudUV=vec2(xy.x*.48+.5+drift*1.8+px*2.,1.065-y+lift*.026);
        vec4 cloud=texture2D(cotton,cloudUV+warp);
        vec4 farCloud=texture2D(cotton,(cloudUV-.5)*1.44+vec2(.11,.28)-warp*.42);
        sky=mix(sky,farCloud.rgb*puffs,.5*farCloud.a);
        float a=cloud.a*(1.-smoothstep(.56,1.1,y))*.94;
        vec3 tint=cloud.rgb*(1.+.16*gust.y+.11*grain.y);
        sky=mix(sky,tint*puffs,a);
        // Warm, directional light above the right shoulder of the island.
        vec2 sun=vec2(.52-x,y+.16);
        float soft=1./(1.+dot(sun,sun)*11.);
        float shaft=texture2D(brush,vec2(sun.x/max(.1,sun.y)*.17,.29+drift)).g;
        sky+=sunlight*soft*(.32+.19*shaft);
        #ifdef COVER
        sky=sunrise(sky);
        #endif
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`
  })
  const plane=new T.Mesh(new T.PlaneGeometry(2,2),material)
  plane.frustumCulled=false
  plane.renderOrder=-5000
  plane.name='Aurora and the cloud sea'
  scene.add(plane)
  return (time,p,reduced=false,stage=0)=>{
    if(current!==stage)changeSky(stage)
    if(portrait){
      const v=camera.view
      uniforms.framing.value.set(.5-v.offsetX/v.fullWidth,.5-v.offsetY/v.fullHeight,
        20*Math.tan(camera.fov*Math.PI/360))
    }
    uniforms.ratio.value=camera.aspect
    uniforms.px.value=.0011*camera.position.x
    uniforms.slope.value=T.MathUtils.clamp((-.48-camera.rotation.x)*.52,-.13,.056)
    uniforms.drift.value=reduced?0:.00074*time
    uniforms.lift.value=T.MathUtils.smoothstep(camera.position.y,8,27)
    uniforms.bank.value=reduced?0:camera.rotation.z
    uniforms.zoom.value=1+(camera.fov-(camera.aspect<1?60:54))*.012
  }
}
