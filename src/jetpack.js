import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// A radial turbine on either side of the flight controller. Geometry is
// batched once, with the two exhaust plumes driven entirely on the GPU.
const tau=2*Math.PI
const shell=0, metal=1, lamp=2, flame=3
const nacre=0xa9baef, graphite=0x171832, obsidian=0x0b0920, silver=0xbddef9
const gold=0xffaf25, honey=0xffdc76, mint=0x6cffff, aqua=0x00ccff

export function createJetpack(){
  const root=new T.Group()
  root.name='EVO • Twin plasma drive'
  const parts=[],plumes=[]
  function add(g,c,finish=metal){
    if(g.index)g=g.toNonIndexed()
    g.deleteAttribute('uv')
    const a=new Float32Array(g.attributes.position.count*4)
    for(let i=0;i<a.length;i+=4){
      a[i]=(c>>16)/255;a[i+1]=((c>>8)&255)/255;a[i+2]=(c&255)/255;a[i+3]=finish
    }
    g.setAttribute('coat',new T.BufferAttribute(a,4))
    ;(finish===flame?plumes:parts).push(g)
  }
  function plate(x,y,z,w,h,d,r,c,f=metal,roll=0,yaw=0){
    const g=r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d)
    add(g.rotateZ(roll).rotateY(yaw).translate(x,y,z),c,f)
  }
  function band(x,y,r,b,h,c,f=metal,n=16){
    add(new T.CylinderGeometry(r,b,h,n).translate(x,y,0),c,f)
  }
  // Beveled airfoils, swept up and back as they extend out from the tanks.
  function foil(s,points,d,c,f){
    const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(s*x,y)))
    const g=new T.ExtrudeGeometry(shape,{depth:d,bevelSegments:1,bevelSize:.006,bevelThickness:.005})
    const p=g.attributes.position
    for(let i=0;i<p.count;i++){
      p.setZ(i,p.getZ(i)-d*.5-(Math.abs(p.getX(i))-.38)*.44)
    }
    g.computeVertexNormals()
    add(g,c,f)
  }
  plate(0,0,.008,.52,.38,.17,.058,graphite)
  plate(0,.008,0,.355,.41,.213,.056,nacre,shell)
  for(const s of [-1,1]){
    const x=s*.316
    foil(s,[[.34,.13],[.82,.4],[.735,.206],[.38,-.101]],.091,graphite,metal)
    foil(s,[[.397,.149],[.84,.439],[.763,.278],[.405,.04]],.112,nacre,shell)
    foil(s,[[.399,.15],[.84,.439],[.811,.379],[.403,.107]],.13,gold,metal)
    foil(s,[[.43,.008],[.731,.238],[.696,.175],[.43,-.034]],.107,mint,lamp)
    foil(s,[[.38,-.12],[.612,.021],[.528,-.137],[.39,-.212]],.075,nacre,shell)
    foil(s,[[.412,-.122],[.608,.018],[.58,-.04],[.434,-.15]],.084,gold,metal)

    band(x,0,.144,.131,.463,obsidian)
    band(x,.049,.154,.148,.214,nacre,shell)
    band(x,.144,.153,.164,.038,gold)
    band(x,.159,.156,.159,.013,honey,lamp)
    band(x,.192,.131,.135,.058,aqua,lamp)
    band(x,.195,.133,.134,.017,mint,lamp)
    band(x,.235,.168,.14,.041,graphite)
    band(x,.269,.157,.168,.042,nacre,shell)
    band(x,.3,.138,.16,.027,gold)
    band(x,.316,.128,.135,.012,honey)
    band(x,.321,.115,.115,.01,obsidian)
    band(x,.326,.095,.095,.008,aqua,lamp)
    for(let i=0;i<8;i++){
      const a=i*tau/8
      plate(x+Math.sin(a)*.075,.333,Math.cos(a)*.075,.027,.014,.067,0,graphite,metal,0,a+.36)
    }
    band(x,.344,.035,.053,.023,silver)
    band(x,.357,.023,.029,.014,mint,lamp)

    // Four luminous status rails are recessed in the pressure vessel.
    for(let k=0;k<4;k++){
      const a=k*Math.PI/2,u=Math.sin(a),v=Math.cos(a)
      plate(x+u*.147,.042,v*.147,.092,.189,.021,.01,graphite,metal,0,a)
      plate(x+u*.162,.048,v*.162,.047,.144,.014,.006,aqua,lamp,0,a)
      plate(x+u*.173,.06,v*.173,.018,.098,.006,0,0xe4ffff,lamp,0,a)
    }
    band(x,-.071,.154,.145,.032,gold)
    band(x,-.11,.14,.126,.043,graphite)
    band(x,-.141,.13,.122,.03,mint,lamp)
    band(x,-.174,.133,.149,.036,nacre,shell)
    band(x,-.224,.151,.118,.073,graphite)
    band(x,-.262,.124,.155,.032,nacre,shell)
    band(x,-.296,.154,.157,.038,gold)
    band(x,-.324,.157,.149,.02,obsidian)
    band(x,-.338,.128,.12,.014,mint,lamp)
    const profile=[[.114,0],[.132,.080],[.117,.181],[.094,.232],[.082,.412],[.054,.57],[.038,.64],[.026,.79],[.001,1]]
    const jet=new T.LatheGeometry(profile.reverse().map(([r,h])=>new T.Vector2(r,-h-.345)),16)
    add(jet.translate(x,0,0),0xffffff,flame)

    // Mirrored covers make the hovering power-up readable as it turns.
    const z=s*.12
    plate(0,0,z,.238,.238,.041,.026,gold,metal,Math.PI/4)
    plate(0,0,z+s*.023,.191,.191,.044,.022,graphite,metal,Math.PI/4)
    plate(0,0,z+s*.052,.138,.138,.023,.015,aqua,lamp,Math.PI/4)
    plate(0,0,z+s*.069,.083,.083,.014,.007,0xe6ffff,lamp,Math.PI/4)
  }

  const uniforms={power:{value:0},time:{value:0}}
  function batch(pieces,isJet){
    const geo=mergeGeometries(pieces)
    for(const g of pieces)g.dispose()
    const material=new T.ShaderMaterial({
      uniforms,
      defines:isJet?{PLASMA:1}:{},
      vertexShader:`
        uniform float time,power;
        attribute vec4 coat;
        varying vec4 plating;
        varying vec3 N,eye;
        varying float height;
        void main(){
          vec3 p=position;
          height=0.;
          #ifdef PLASMA
            float h=clamp(-p.y-.345,0.,1.);
            float side=sign(p.x);
            float wave=sin(19.*h+time*41.+side*5.);
            float kick=sin(26.*time+side)+.7*sin(58.*time+side*5.);
            p.x+=h*h*(.008+.036*power)*wave+side*h*(.018+.104*power);
            p.z-=h*h*.117;
            p.y=-.345-h*(.136+.79*power)*(.99+.076*kick+.037*wave);
            height=h;
          #endif
          plating=coat;
          vec4 v=modelViewMatrix*vec4(p,1.);
          N=normalMatrix*normal;
          eye=-v.xyz;
          gl_Position=projectionMatrix*v;
        }`,
      fragmentShader:`
        uniform float time,power;
        varying vec4 plating;
        varying vec3 N,eye;
        varying float height;
        void main(){
          vec3 n=normalize(N),v=normalize(eye);
          float edge=1.-max(0.,dot(n,v));
          vec3 c=plating.rgb;
          #ifdef PLASMA
            float q=height+.32*edge+.04*sin(28.*height+time*31.);
            c=mix(vec3(.23,1.,1.),vec3(1.,1.,.98),smoothstep(.02,.19,q));
            c=mix(c,vec3(1.,.88,.12),smoothstep(.23,.48,q));
            c=mix(c,vec3(1.,.29,.015),smoothstep(.47,.78,q));
            c=mix(c,vec3(1.,.035,.02),smoothstep(.75,1.,q));
          #else
            vec3 r=reflect(-v,n);
            float spec=pow(max(0.,dot(r,normalize(vec3(.45,.7,.62)))),12.);
            float band=r.y+.55*r.x+.2*r.z;
            float line=pow(.5+.5*cos(7.*band),9.);
            if(plating.a<.5){
              vec3 pearl=.60+.28*cos(6.*band+vec3(.3,2.7,4.3));
              c*=.21+pearl*(.15+.43*line+.43*spec);
              c+=vec3(.35,.58,.71)*pow(edge,4.);
            }else if(plating.a<1.5){
              c*=.8+.22*n.y;
              c+=vec3(.97,.94,.8)*(.38*spec+.21*line);
            }else{
              c+=.12*sin(time*5.)+.15*power;
            }
          #endif
          gl_FragColor=vec4(pow(max(c,vec3(0.)),vec3(2.2)),1.);
          #include <colorspace_fragment>
        }`
    })
    const m=new T.Mesh(geo,material)
    root.add(m)
    return m
  }
  batch(parts,false)
  const jets=batch(plumes,true)
  jets.visible=false
  function update(t,throttle=0){
    uniforms.time.value=t
    uniforms.power.value=T.MathUtils.clamp(throttle,0,1)
    jets.visible=throttle>.001
  }
  return {root,update}
}
