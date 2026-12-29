import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Read from the hilt toward the point, one passage on each face.
export const inscriptions=['FOLLOW THE SECOND SUN','FIND THE SLEEPING STAR']

// Each path joins points on this grid. Spaces lift the engraving tool.
// 01234
// 56789
// abcde
// fghij
// klmno
// pqrst
// uvwxy
const script={
  A:'u2y ko', C:'4fwj', D:'2jwf2 2w', E:'4fy fj', F:'0h4 hw',
  G:'2fwy9 9h', H:'0u 4y ke', I:'2w ki', L:'0wy', N:'u0y4',
  O:'2jwf2', P:'u02jf', R:'u02jf hy', S:'42aou', T:'f2j 2w',
  U:'0fwj4', W:'0uhy4'
}

// Bake the incised strokes into a small mipmapped relief map once. A line
// remains legible up close and resolves to gold flecks at running distance.
let tablet
function engrave(){
  if(tablet)return tablet
  const w=1024,h=256,rgba=new Uint8Array(w*h*4)
  function cut(x,y,u,v){
    const dx=u-x,dy=v-y,length=dx*dx+dy*dy
    for(let j=Math.floor(Math.min(y,v))-7;j<=Math.max(y,v)+7;j++){
      for(let i=Math.floor(Math.min(x,u))-7;i<=Math.max(x,u)+7;i++){
        const t=T.MathUtils.clamp(((i-x)*dx+(j-y)*dy)/length,0,1)
        const d=Math.hypot(i-x-t*dx,j-y-t*dy)
        const k=4*(j*w+i)
        rgba[k]=Math.max(rgba[k],255*(1-T.MathUtils.smoothstep(d,2.9,4.1)))
        rgba[k+1]=Math.max(rgba[k+1],255*(1-T.MathUtils.smoothstep(d,4.6,6.4)))
      }
    }
  }
  inscriptions.forEach((line,face)=>{
    const space=c=>c===' ' ? .63 : 1
    const step=(w-48)/[...line].reduce((s,c)=>s+space(c),0)
    let x=24
    for(const c of line){
      const cell=space(c)*step
      const glyph=c===' ' ? 'cgmic' : script[c]
      for(const path of glyph.split(' ')){
        let a,b
        for(const key of path){
          const n=parseInt(key,36)
          const u=x+cell*(.5+(n%5-2)*.16)
          const v=64+128*face+(Math.floor(n/5)-3)*11
          if(a!==undefined)cut(a,b,u,v)
          a=u;b=v
        }
      }
      x+=cell
    }
  })
  // The lower rim catches light opposite the shadow inside each cut.
  for(let k=8*w;k<rgba.length-8*w;k+=4){
    rgba[k+2]=Math.max(0,rgba[k-8*w+1]-rgba[k+1])
    rgba[k+3]=255
  }
  tablet=new T.DataTexture(rgba,w,h)
  tablet.magFilter=T.LinearFilter
  tablet.minFilter=T.LinearMipmapLinearFilter
  tablet.generateMipmaps=true
  tablet.needsUpdate=true
  return tablet
}

const pearl=0,metal=1,light=2,inscribed=3
const pearlBlue=0x99a5e3,ink=0x100e28,gold=0xffaf26,sun=0xffdf83,aqua=0x42fbff

// Grip at the local origin, point at +1.78 Y. All rigid parts share one draw.
export function createBlade(){
  const root=new T.Group(),pieces=[]
  root.name='EVO • Engraved sword'
  function add(g,color,finish=metal){
    if(g.index)g=g.toNonIndexed()
    g.deleteAttribute('uv')
    const coat=new Float32Array(g.attributes.position.count*4)
    for(let i=0;i<coat.length;i+=4){
      coat[i]=(color>>16)/255;coat[i+1]=((color>>8)&255)/255
      coat[i+2]=(color&255)/255;coat[i+3]=finish
    }
    g.setAttribute('coat',new T.BufferAttribute(coat,4))
    pieces.push(g)
  }
  function band(y,base,top,h,c,f=metal,roll=0){
    add(new T.CylinderGeometry(top,base,h,10).rotateZ(roll).translate(0,y,0),c,f)
  }
  function plate(points,depth,c,f=metal,bevel=.006){
    const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
    const g=new T.ExtrudeGeometry(shape,{depth,bevelSegments:1,bevelSize:bevel,bevelThickness:bevel})
    add(g.translate(0,0,-depth/2),c,f)
  }
  function diamond(y,xr,yr,depth,c,f=metal){
    plate([[0,y-yr],[xr,y],[0,y+yr],[-xr,y]],depth,c,f,.004)
  }

  // The dark central flat sits below two raised gold rails. Cyan channels
  // separate the rails from the silver cutting edges on both sides.
  const stations=[
    [.25,.098,.043,1],[.365,.135,.06,1],[.48,.117,.06,1],
    [1.34,.108,.06,.96],[1.49,.123,.06,.94],[1.57,.093,.036,.77],[1.78,0,0,0]
  ]
  function section([y,w,r,d],sx,sz){
    return [[0,.023],[r,.023],[r+.006*d,.035],[r+.013*d,.035],
      [r+.018*d,.031],[w-.024*d,.017],[w-.010*d,.008],[w,0]]
      .map(([x,z])=>[x*sx,y,z*sz*d])
  }
  const finish=[[pearlBlue,pearl],[ink,metal],[sun,metal],[0x026cd4,metal],
    [aqua,light],[0xf6ffff,light],[0x183761,metal]]
  for(const sx of [-1,1])for(const sz of [-1,1]){
    let lower=section(stations[0],sx,sz)
    for(const row of stations.slice(1)){
      const upper=section(row,sx,sz)
      for(let i=0;i<finish.length;i++){
        const a=lower[i],b=lower[i+1],c=upper[i+1],d=upper[i]
        const points=sx===sz?[a,b,c,a,c,d]:[a,c,b,a,d,c]
        if(!row[1])points.length=3
        const g=new T.BufferGeometry()
        g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3))
        g.computeVertexNormals()
        const lettered=i===0&&row[0]>.365&&row[0]<=1.49
        add(g,...(lettered?[pearlBlue,inscribed]:finish[i]))
      }
      lower=upper
    }
  }
  diamond(1.538,.028,.043,.054,gold)
  diamond(1.538,.014,.022,.065,aqua,light)

  // A wrapped grip and a counterweight shaped like the point of the blade.
  band(0,.057,.058,.33,pearlBlue,pearl)
  for(let i=-2;i<=2;i++)band(.044*i,.06,.06,.014,gold,metal,-.26)
  for(const side of [-1,1]){
    band(side*.144,.07,.07,.032,gold)
    band(side*.121,.064,.064,.009,aqua,light)
  }
  band(-.19,.072,.088,.06,pearlBlue,pearl)
  band(-.234,.059,.085,.03,sun)
  band(-.266,.009,.059,.044,gold)
  diamond(-.193,.034,.046,.161,ink)
  diamond(-.193,.024,.034,.178,aqua,light)

  // Swept quillons echo the wings on EVO's jetpack.
  for(const s of [-1,1]){
    const wing=(p,...spec)=>plate(p.map(([x,y])=>[s*x,y]),...spec)
    wing([[.032,.157],[.255,.105],[.345,.344],[.179,.25],[.059,.284]],.072,ink)
    wing([[.052,.169],[.25,.121],[.331,.323],[.18,.231],[.065,.266]],.086,gold)
    wing([[.062,.192],[.23,.146],[.299,.279],[.174,.209],[.058,.241]],.10,pearlBlue,pearl)
    wing([[.107,.187],[.222,.157],[.25,.205],[.218,.186]],.115,aqua,light,.003)
    wing([[.035,.234],[.124,.235],[.171,.431],[.065,.335]],.068,gold)
    wing([[.058,.244],[.118,.252],[.149,.375],[.094,.31]],.08,pearlBlue,pearl)
  }
  diamond(.218,.158,.136,.124,ink)
  diamond(.218,.143,.127,.141,gold)
  diamond(.218,.111,.105,.16,pearlBlue,pearl)
  diamond(.218,.072,.084,.177,sun)
  diamond(.218,.056,.068,.198,aqua,light)
  add(new T.OctahedronGeometry(1).scale(.04,.052,.141).translate(0,.218,0),0xe9ffff,light)

  const uniforms={passages:{value:engrave()},time:{value:0},power:{value:0}}
  const material=new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      attribute vec4 coat;
      varying vec4 paint;
      varying vec3 surface,eye,local;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        surface=normalMatrix*normal;
        eye=-p.xyz; local=position; paint=coat;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform sampler2D passages;
      uniform float time,power;
      varying vec4 paint;
      varying vec3 surface,eye,local;
      void main(){
        vec3 n=normalize(surface),v=normalize(eye),r=reflect(-v,n);
        float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
        float phase=6.*(r.y+.54*r.x+.16*r.z)+local.y*3.;
        float band=pow(.5+.5*cos(phase),10.);
        float glint=pow(max(0.,dot(r,normalize(vec3(.45,.7,.62)))),15.);
        float sweep=pow(.5+.5*cos(local.y*3.8-time*2.6),16.);
        vec3 c=paint.rgb;
        if(paint.a<.5||paint.a>2.5){
          vec3 sheen=.59+.34*cos(phase+vec3(.3,2.7,4.3));
          c*=.17+sheen*(.16+.4*band+.44*glint);
          c+=vec3(.28,.53,.7)*rim;
          if(paint.a>2.5){
            vec2 p=vec2((local.y-.365)/1.125,local.z>0.?.25+local.x/.24:.75-local.x/.24);
            vec3 etch=texture2D(passages,p).rgb;
            vec3 glyph=mix(vec3(1.,.73,.21),vec3(.93,1.,1.),power);
            glyph+=vec3(.1,.22,.42)*sweep;
            c=mix(c*.65,vec3(.03,.012,.08),etch.g);
            c=mix(c,glyph,etch.r)+vec3(.3,.46,.61)*etch.b;
          }
        }else if(paint.a<1.5){
          c*=.89+.22*n.y;
          c+=vec3(1.,.93,.74)*(.25*band+.56*glint+.17*sweep);
        }else{
          c=mix(c,vec3(.76,.94,1.),power*.73);
          c+=vec3(.43,.27,.22)*(sweep+.41*rim+.26*power);
        }
        gl_FragColor=vec4(pow(max(c,vec3(0.)),vec3(2.2)),1.);
        #include <colorspace_fragment>
      }`
  })
  root.add(new T.Mesh(mergeGeometries(pieces),material))
  for(const g of pieces)g.dispose()
  root.userData.update=(t,power=0)=>{
    uniforms.time.value=t
    uniforms.power.value=T.MathUtils.clamp(power,0,1)
  }
  return root
}
