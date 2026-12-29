import * as T from 'three'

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

// Draw the entire backdrop in a single pass. Screen-space parallax keeps
// the planet in view on portrait tablets and broad desktop windows alike.
export function createSky(scene,camera){
  const uniforms={
    ice:{value:giant()},cotton:{value:clouds()},ratio:{value:camera.aspect},
    slope:{value:0},drift:{value:0},px:{value:0},brush:{value:atmosphereNoise()},
    bank:{value:0},lift:{value:0},zoom:{value:1}
  }
  const material=new T.ShaderMaterial({
    uniforms,depthWrite:false,depthTest:false,
    vertexShader:`
      varying vec2 v;
      void main(){
        v=vec2(uv.x,1.-uv.y);
        gl_Position=vec4(position.xy,1.,1.);
      }`,
    fragmentShader:`
      uniform sampler2D ice,cotton,brush;
      uniform float ratio,slope,drift,px,bank,lift,zoom;
      varying vec2 v;
      void main(){
        vec2 xy=(v-.5)*vec2(ratio,1.)*zoom;
        xy+=bank*vec2(xy.y,-xy.x);
        float y=xy.y+.5+slope;
        float x=xy.x+px;
        vec3 blue=mix(vec3(.008,.073,.41),vec3(.037,.39,.95),smoothstep(-.10,.18,y));
        vec3 haze=vec3(.57,.85,1.);
        vec3 sky=mix(blue,haze,smoothstep(.08,.41,y));
        sky=mix(sky,vec3(.12,.54,.92),smoothstep(.47,1.10,y));
        vec2 vapor=texture2D(brush,vec2(x*.39+drift,y*1.97+.29)).rg;
        float wisp=smoothstep(.535,.78,vapor.r*.74+vapor.g*.26);
        sky=mix(sky,vec3(.9,.96,1.),.21*wisp);
        vec2 q=vec2(x-(.052+.036*lift)*ratio,y-.074);
        vec2 uvPlanet=vec2(.5+q.x/.88,.5-q.y/.462);
        vec4 world=texture2D(ice,clamp(uvPlanet,0.,1.));
        sky=mix(sky,world.rgb,world.a*(1.-smoothstep(.04,.275,y)*.85));
        // Curl the warm crown of the cloud deck at two different scales.
        vec2 weather=vec2(x*.67+drift,y+.35-lift*.025);
        vec2 gust=texture2D(brush,weather).rg-.5;
        vec2 grain=texture2D(brush,weather*4.7-drift*.57).gr-.5;
        vec2 warp=gust*.061+grain*.014;
        vec2 cloudUV=vec2(xy.x*.48+.5+drift*1.8+px*2.,1.065-y+lift*.026);
        vec4 cloud=texture2D(cotton,cloudUV+warp);
        vec4 farCloud=texture2D(cotton,(cloudUV-.5)*1.44+vec2(.11,.28)-warp*.42);
        sky=mix(sky,farCloud.rgb,.5*farCloud.a);
        float a=cloud.a*(1.-smoothstep(.56,1.1,y))*.94;
        vec3 tint=cloud.rgb*(1.+.16*gust.y+.11*grain.y);
        sky=mix(sky,tint,a);
        // Warm, directional light above the right shoulder of the island.
        vec2 sun=vec2(.52-x,y+.16);
        float soft=1./(1.+dot(sun,sun)*11.);
        float shaft=texture2D(brush,vec2(sun.x/max(.1,sun.y)*.17,.29+drift)).g;
        sky+=vec3(1.,.8,.46)*soft*(.32+.19*shaft);
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`
  })
  const plane=new T.Mesh(new T.PlaneGeometry(2,2),material)
  plane.frustumCulled=false
  plane.renderOrder=-5000
  plane.name='Aurora and the cloud sea'
  scene.add(plane)
  return (time,p,reduced=false)=>{
    uniforms.ratio.value=camera.aspect
    uniforms.px.value=.0011*camera.position.x
    uniforms.slope.value=T.MathUtils.clamp((-.48-camera.rotation.x)*.52,-.13,.056)
    uniforms.drift.value=reduced?0:.00074*time
    uniforms.lift.value=T.MathUtils.smoothstep(camera.position.y,8,27)
    uniforms.bank.value=reduced?0:camera.rotation.z
    uniforms.zoom.value=1+(camera.fov-(camera.aspect<1?60:54))*.012
  }
}
