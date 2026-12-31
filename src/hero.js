/*
 * EVO. All forms are built in bind-pose units (512 per game unit).
 * Rigid pieces are batched per joint. A small shared shader gives the
 * plates their nacre, and gives each sculpted lock its own color bands.
 */
import * as T from 'three'
import {parts as lookParts} from './looks.js'
import {createHelmet} from './helmet.js'
import {createScarlett} from './scarlett.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const V=(x,y,z)=>new T.Vector3(x,y,z), PI=Math.PI, TAU=PI*2
const black=0x140e1a, rubber=0x241f36, skin=0xffbe8e, light=0x35ffff
const paint=0, gloss=1, pearl=2, fire=3, flat=4, flesh=5, enamel=6, conduit=7, blade=8, chrome=10
// Negative detail codes label existing geometry inside a joint's batch.
// The hair UVs and skin heights occupying this channel are nonnegative.
const frame=-1,accent=-2,roots=-3,browTint=-4,complexion=-5,regalia=-6,gemstone=-7,iris=-8
const scarlettColors={armor:0x211738,hair:0xd90c35,glow:0xff217b,skin:null,glasses:-1}
// Display colors in the same sRGB palette as the hand-painted armor shader.
const chargeColors=[0x000000,0x1bfcff,0x398bff,0xcb62ff,0xff6727,0xffbd13]
// Each lock bends from its own root. Both passes must use the same curve,
// including the ink silhouette, or the outline will trail the hair.
const windShader=`
  uniform vec4 wind,glasses;
  uniform float scarlett;
  attribute vec3 pigment;
  bool hiddenPart(float finish,vec2 details,float level){
    return (finish>6.5 && details.y>level)||(details.x==${frame}. && glasses.a<0.)
      ||(details.x<=${regalia}. && scarlett<.5);
  }
  // Press only the outer volume of the hairstyle under the closing plates.
  // The hairline and roots stay in place, including during a reversal.
  #ifdef HELMET_HAIR
  uniform float tuckHair;
  vec3 underShell(vec3 p){
    vec3 center=vec3(0.,9.,-5.);
    vec3 delta=p-center;
    float radius=length(delta/vec3(168.,195.,160.));
    return center+delta*mix(1.,1./max(1.,radius),tuckHair);
  }
  #else
  vec3 underShell(vec3 p){return p;}
  #endif
  vec3 comb(vec3 p,float kind,float u){
    if(abs(kind-3.)>.1)return underShell(p);
    float phase=wind.w+pigment.x*6.28-2.4*u;
    float strength=u*u*(.37+.63*smoothstep(-115.,400.,p.y));
    vec2 wave=vec2(sin(phase),cos(phase*.81+1.3));
    if(scarlett>.5){
      // The crown is anchored, the cheek curls barely stir, and the
      // long tail lifts behind the clasp when she accelerates.
      float sway=u*u*pigment.y;
      p.x+=sway*(.5*wind.y+wave.x*(14.+.06*wind.x));
      p.y+=sway*(.46*wind.z+wave.y*11.+.31*wind.x);
      p.z+=sway*(-.88*wind.x+wave.y*12.);
      return underShell(p);
    }
    float pull=wind.x*(1.+pigment.y*.36);
    p.x+=strength*(wind.y+wave.x*(4.+pull*.16));
    p.y+=strength*(wind.z+wave.y*(4.+pull*.12)-.37*pull);
    p.z+=strength*(-pull+wave.x*6.);
    return underShell(p);
  }`
// The liner is opaque behind the hair before this blend begins. Both
// outlines and highlights fade together, with no exposed scalp in between.
const hairBlend=`
  #ifdef HELMET_HAIR
    uniform float hairOpacity;
    #define SURFACE_ALPHA hairOpacity
  #else
    #define SURFACE_ALPHA 1.
  #endif
`
function surface() {
  const dyes=Object.fromEntries(lookParts.map(name=>[name,{value:new T.Vector4(0,0,0,0)}]))
  return new T.ShaderMaterial({
    uniforms:{...dyes,skyTint:{value:new T.Color(0xc9f0ff)},groundTint:{value:new T.Color(0x159776)},scarlett:{value:0},impact:{value:0},charge:{value:new T.Vector4()},ion:{value:new T.Vector3()},wind:{value:new T.Vector4()}},
    defaultAttributeValues:{strandAxis:[0,1,0]},
    vertexShader:`
      ${windShader}
      attribute float finish;
      attribute vec2 details;
      attribute vec3 strandAxis;
      varying vec3 flow;
      uniform vec4 charge,hair,skin,glow;
      varying vec3 vN, vC, vP;
      varying float kind;
      varying vec2 art;
      void main(){
        if(hiddenPart(finish,details,charge.x)){
          gl_Position=vec4(2.,2.,2.,1.);
          return;
        }
        vC=pigment; kind=finish; art=details;
        flow=normalMatrix*strandAxis;
        if(glasses.a>0. && details.x==${frame}. && finish>5.5)vC=glasses.rgb;
        if(skin.a>0. && (finish==5. || details.x==${complexion}.)){
          vC=skin.rgb*pigment/vec3(1.,190./255.,142./255.);
        }
        if(hair.a>0.){
          if(details.x==${roots}.)vC=hair.rgb*pigment.r+vec3(.018,.012,.035);
          if(details.x==${browTint}.)vC=hair.rgb*.19+vec3(.048,.025,.035);
        }
        if(glow.a>0. && details.x==${accent}.){
          kind=4.;
          vC=glow.rgb*1.14;
        }
        if(scarlett>.5){
          if(finish==5.)art.y=position.x;
          if(details.x==${gemstone}.)vC=glow.rgb*1.2+vec3(.062,.035,.081);
          if(details.x==${iris}.){
            kind=9.;
            // Both eyes share a light source. Mirror the iris centers,
            // but keep the glints and pupils in the same head space.
            art=vec2((position.x-sign(position.x)*56.)/23.,(position.y-2.)/26.);
          }
        }
        vN=normalMatrix*normal;
        if(finish==${chrome}.){
          // Continuous lens curvature, independent of the faceted edge trim.
          art.x=position.z;
          vN=normalMatrix*normalize(vec3(position.x,(position.y-141.)*.83,position.z-12.));
        }
        vec4 pp=modelViewMatrix*vec4(comb(position,finish,details.y),1.);
        vP=pp.xyz; gl_Position=projectionMatrix*pp;
      }`,
    fragmentShader:`
      ${hairBlend}
      uniform float impact,scarlett;
      uniform vec4 charge,armor,hair,glow;
      varying vec3 flow;
      uniform vec3 ion,skyTint,groundTint;
      // An analytic environment in world space keeps the horizon level as
      // the pilot banks, with no extra scene renders on mobile.
      vec3 mirrorLens(vec3 ref,float edge){
        vec3 r=ref*mat3(viewMatrix);
        float h=r.y+.014*sin(r.x*6.+r.z*4.)+.007*sin(r.z*13.);
        float blur=clamp(.58*fwidth(h),.014,.13);
        vec3 sky=mix(vec3(.98)+skyTint*.10,vec3(.22,.31,.42)+skyTint*.18,smoothstep(.015,.55,h));
        vec3 ground=mix(vec3(.044,.064,.11),vec3(.76,.81,.89)+groundTint*.18,smoothstep(.02,.75,-h));
        vec3 c=mix(ground,sky,smoothstep(-blur,blur,h));
        float strip=abs(r.x+.39*r.y-.52*r.z);
        c+=vec3(.84,.89,1.)*(1.-smoothstep(.028,.074+blur,strip))*.72;
        c+=vec3(.56,.64,.78)*(1.-smoothstep(.01,.028+blur,abs(strip-.13)));
        c+=vec3(1.,.96,.87)*pow(max(0.,dot(r,normalize(vec3(6.,10.,4.)))),48.);
        return mix(c,vec3(.92,.97,1.),.85*edge*edge);
      }
      varying vec3 vN,vC,vP;
      varying float kind;
      varying vec2 art;
      vec3 turquoise(vec2 p){
        float r=length(p);
        float aa=clamp(fwidth(r)*.58,.012,.15);
        float lower=smoothstep(-.62,.68,-p.y);
        vec3 color=mix(vec3(.016,.084,.24),vec3(.008,.91,.88),lower);
        float ray=atan(p.y,p.x);
        float spokes=.5+.5*sin(27.*ray+2.*sin(7.*ray)+8.*r);
        color+=vec3(.23,.18,.11)*spokes*(1.-smoothstep(.03,.10,aa));
        color+=vec3(.39,.35,.12)*lower*(1.-smoothstep(.02,.21,abs(r-.76)));
        color=mix(color,vec3(.008,.034,.13),smoothstep(.87-aa,.95+aa,r));
        float pupil=length((p-vec2(0.,.043))*vec2(1.07,.93));
        color=mix(vec3(.012,.025,.10),color,smoothstep(.59-aa,.60+aa,pupil));
        vec2 h=p-vec2(-.36,.39);
        color+=vec3(.23,.46,.67)*exp2(-6.*dot(h,h));
        color+=vec3(.53,.8,1.)*(1.-smoothstep(.00,.17,abs(p.y-.51+.13*p.x)))*.19;
        color+=vec3(1.15)*(1.-smoothstep(.19-aa,.22+aa,length(h)));
        color+=vec3(.87,1.,1.)*(1.-smoothstep(.1-aa,.13+aa,length(p-vec2(.39,-.31))));
        color+=vec3(.85,1.,1.)*(1.-smoothstep(.042-aa,.065+aa,length(p-vec2(.03,.61))));
        return color;
      }
      vec3 satin(vec3 n,vec3 eye,float facing,float d,float rim){
        // Run the light across the lock, perpendicular to its fibers.
        // A continuous spine tangent avoids abrupt glints at face joins.
        vec3 t=flow-n*dot(n,flow);
        t*=inversesqrt(max(dot(t,t),1.e-16));
        float f=6.283185*art.x,h=art.y;
        float ripple=.57*sin(2.*f+2.2*h)+.35*cos(5.*f-3.*h);
        float fiber=ripple*(1.-smoothstep(.05,.23,fwidth(art.x)));
        // Route the signature dual-color dip through the flyaway locks,
        // leaving the crown true to the selected color.
        float dip=smoothstep(.32,.77,vC.g)*smoothstep(.49,.75,h+.058*ripple);
        vec3 orchid=mix(vec3(1.,.024,.56),vec3(.46,.139,1.),smoothstep(.66,.96,h+.051*fiber));
        float cherry=smoothstep(.19,.59,hair.r-max(hair.g,hair.b));
        vec3 base=mix(hair.rgb*mix(vec3(1.),vec3(.96,.64,.44),cherry),orchid,dip);
        float lit=smoothstep(.21,.255,d+.046*fiber);
        float shade=smoothstep(-.46,-.39,d);
        float streak=dot(t,normalize(eye+vec3(-.41,.82,.53)))+.12+.073*fiber;
        float arc=1.-smoothstep(.07,.09,abs(streak));
        float line=1.-smoothstep(.017,.027,abs(streak+.03));
        float edge=smoothstep(.11,.55,facing);
        vec3 c=base*(.29+.30*shade+.38*lit+.075*fiber)+vec3(.029,.008,.033);
        c*=.57+.43*edge;
        c+=mix(base,vec3(1.,.56,.42),.57)*(.21*arc+.18*line)*edge;
        c+=vec3(.083,.047,.04)*smoothstep(.68,.78,d);
        c+=mix(vec3(.96,.12,.24),vec3(.54,.23,1.),dip)*.16*rim;
        c+=orchid*dip*(.12+.11*edge);
        return c;
      }
      vec3 filigree(vec3 n,vec3 ref,float d,float rim){
        float lit=smoothstep(-.07,-.015,d);
        float angle=ref.y+.22*ref.x;
        float gleam=1.-smoothstep(.13,.17,abs(angle-.49));
        float glint=1.-smoothstep(.03,.06,abs(angle+.53));
        vec3 color=vC*mix(vec3(.61,.39,.54),vec3(1.08,.96,.84),lit);
        color+=vec3(1.,.95,.76)*(.48*gleam+.32*glint+.25*rim);
        color+=vec3(.15,.086,.22)*smoothstep(.19,.22,-n.y);
        return color;
      }
      // Crisp two-tone tailoring with a cold edge light and rose bounce.
      vec3 jacket(vec3 n,float d,float edge,vec3 fabric){
        float lit=smoothstep(.07,.106,d);
        float fold=smoothstep(.53,.58,n.y+.21*n.x);
        float rim=smoothstep(.63,.68,edge);
        vec3 c=fabric*(.54+.57*lit+.21*fold);
        c+=vec3(.046,.037,.107)*lit+vec3(.061,.042,.123)*fold;
        c+=mix(vec3(.44,.35,.93),glow.rgb,smoothstep(-.3,.57,n.x))*.47*rim;
        return c;
      }
      void main(){
        vec3 n=normalize(vN), eye=normalize(-vP);
        vec3 ref=reflect(-eye,n);
        float facing=max(0.,dot(n,eye));
        float edge=1.-facing;
        float d=dot(n,vec3(.42,.71,.55));
        float fill=.60+.25*n.y+.15*d;
        float rim=smoothstep(.6,.93,edge);
        vec3 c=vC*(.68+.32*fill);
        if(scarlett>.5 && kind<.5){
          c=jacket(n,d,edge,vC);
        }
        else if(kind>.5 && kind<1.5){
          c += vec3(.30,.38,.56)*pow(max(0.,dot(ref,vec3(-.52,.8,.3))),12.);
          c+=rim*vec3(.06,.12,.22);
        }
        else if(kind>1.5 && kind<2.5 && scarlett>.5){
          c=jacket(n,d,edge,armor.rgb*vC);
          if(charge.x>.5){
            float band=1.-smoothstep(.12,.16,abs(ref.y+.31*ref.x-.54));
            c+=ion*((.24+edge+.66*band)*(.095*charge.x+.17*charge.y)
              +(.37+edge)*(.39*charge.w+.58*charge.z));
          }
        }
        else if(kind>1.5 && kind<2.5){
          // A dark Tahitian shell with flowing bands of lilac, rose and turquoise.
          float w=ref.y+.48*ref.x+.27*ref.z+.11*sin(ref.x*6.+art.y);
          float phase=6.2*w+ref.z*2.+art.y;
          vec3 color=.5+.5*cos(phase+vec3(0.,2.3,4.2));
          vec3 sheen=mix(vec3(.45,.40,.69),vec3(1.,.97,1.),color);
          float stripe=.5+.5*sin(6.4*w+.4);
          float band=pow(stripe,3.);
          float line=pow(stripe,22.);
          float key=pow(max(0.,dot(ref,normalize(vec3(.65,.59,.58)))),9.);
          float base=.09+.12*fill;
          c=(vec3(.83,.78,1.05)*base+sheen*(.095+band*.38+line*.19+key*.33)*(.64+.36*fill))*vC;
          float horizon=smoothstep(.28,.76,ref.y);
          c*=vec3(.74,.71,.9)+.29*horizon;
          if(armor.a>0.){
            // Tinted enamel below the existing layers of nacre, so even
            // black and white plates retain the flowing reflections.
            vec3 baseCoat=armor.rgb*vC*(.23+.48*fill+.11*band+.043*horizon);
            c=c*.56+baseCoat+sheen*(.15*line+.13*key);
          }
          c+=rim*vec3(.28,.35,.43)+.085*vec3(.3,.65,1.)*horizon;
          c+=vec3(.94,.85,.61)*smoothstep(.82,.99,d)*.38;
          c+=vec3(.14,.48,.63)*smoothstep(.62,.96,dot(n,vec3(-.8,.55,-.18)))*edge;
          c*=.40+.60*smoothstep(.02,.19,facing);
          if(charge.x>.5){
            float strength=.14+.075*charge.x+.18*charge.y;
            float reflection=.19+.55*band+.44*line+.64*edge;
            vec3 metal=mix(c,c*ion, .55)+ion*strength*reflection;
            c=metal+vec3(.34,.50,.55)*line*strength;
            c+=ion*(charge.w*.35+charge.z*.58)*(edge+.46);
          }
        }
        else if(kind>2.5 && kind<3.5 && scarlett>.5){
          c=satin(n,eye,facing,d,rim);
        }
        else if(kind>2.5 && kind<3.5){
          float h=art.y;
          float f=art.x;
          float t=h+.105*cos(f*6.28)+.046*sin(f*15.+h*2.);
          float groove=.5+.5*cos(12.56*f+.55);
          float strand=smoothstep(.74,.99,groove);
          vec3 red=mix(vec3(.30,.005,.065),vec3(1.,.044,.018),smoothstep(.07,.57,t));
          red+=vec3(.18,.060,.018)*groove;
          vec3 gold=mix(vec3(1.,.34,.003),vec3(1.,.96,.25),smoothstep(.48,.93,t));
          vec3 shine=vec3(.57,.46,.25),gloss=vec3(.42,.24,.145);
          vec3 border=vec3(.42,.15,.026),tip=vec3(1.,.81,.45);
          if(hair.a>0.){
            vec3 dye=hair.rgb,light=mix(dye,vec3(.82,.91,1.),.55);
            red=mix(dye*.28+vec3(.014,.008,.032),dye*.91+.026,smoothstep(.04,.52,t));
            red+=light*.15*groove;
            gold=mix(dye*.86+light*.15,mix(light,vec3(1.),.43),smoothstep(.59,.98,t));
            shine=light*.53;gloss=light*.41;border=light*.35;tip=light;
          }
          c=mix(red,gold,smoothstep(.49,.655,t+.065*strand));
          c*=.62+.38*smoothstep(-.5,.6,d);
          c*=.58+.42*smoothstep(.03,.48,h);
          // Warm longitudinal glints with a soft transverse catch light.
          float arc=1.-smoothstep(.018,.138,abs(ref.y-.54-.21*n.x));
          c+=shine*smoothstep(.52,.84,t)*strand;
          c+=gloss*arc*(.31+.69*groove);
          c*=.57+.43*smoothstep(.01,.25,facing);
          c+=rim*border*smoothstep(.16,.8,h);
          c+=tip*smoothstep(.72,.99,h)*(.28+.38*edge);
        }
        else if(kind>3.5 && kind<4.5){
          c=vC;
          if(glow.a>0. && art.x==${accent}.)c+=vec3(.10+.21*rim);
        }
        else if(kind>4.5 && kind<5.5){
          float shade=smoothstep(-.55,-.02,.38*d+.62*n.y);
          c=vC*mix(vec3(.89,.67,.61),vec3(1.,1.,1.),shade);
          c+=vec3(.106,.084,.103)*rim;
          c+=vec3(.032,.043,.062)*smoothstep(.47,.95,d);
          c*=1.-.2*smoothstep(156.,219.,art.x);
          if(scarlett>.5){
            float jaw=smoothstep(-.72,-.11,n.y+.29*d);
            c=vC*mix(vec3(.93,.81,.84),vec3(1.035,1.05,1.11),jaw);
            c*=1.-.19*smoothstep(150.,178.,art.x+.21*art.y);
            c+=vec3(.092,.076,.101)*rim;
            vec2 cheek=vec2(abs(art.y)-85.,art.x-76.)/vec2(38.,21.);
            float blush=exp2(-1.37*dot(cheek,cheek));
            c=mix(c,c*vec3(1.04,.67,.68)+vec3(.051,.011,.028),.72*blush);
            c+=vec3(.12,.082,.061)*exp2(-5.*dot(cheek,cheek));
          }
        }
        else if(kind>9.5){
          c=mix(vC,mirrorLens(ref,edge),smoothstep(20.,90.,art.x));
        }
        else if(kind>8.5){c=turquoise(art);}
        else if(kind>6.5){
          // Charged inlays have a white ceramic center and a saturated edge.
          float shine=.17+.39*charge.y+.62*charge.z+.39*charge.w;
          float shineLine=pow(max(0.,dot(ref,normalize(vec3(.28,.68,.67)))),9.);
          float center=smoothstep(.17,.92,facing);
          if(kind<7.5){
            // Keep the charge tier on the outer vanes and the power-up
            // flash. The inlay underneath still carries EVO's chosen hue.
            vec3 inlay=ion;
            if(glow.a>0.)inlay=mix(ion,glow.rgb,.67*(1.-max(charge.w,charge.z)));
            c=inlay*(1.18+.35*center)+vec3(.32+shine)*center;
          }else{
            c=mix(vec3(.09,.08,.18),ion,.69+.24*d);
            c+=ion*shine+vec3(.55)*shineLine+rim*.34;
          }
        }
        else if(kind>5.5){
          c=vC+vec3(.12,.21,.3)*rim+pow(max(0.,dot(ref,normalize(vec3(.31,.7,.64)))),24.)*.6;
          if(scarlett>.5&&abs(art.x - ${frame}.)>.1){
            c=filigree(n,ref,d,rim);
            if(art.x< -6.5){
              float facet=clamp(.42+.5*n.y-.37*n.x,0.,1.);
              c=vC*(.43+.91*facet)+vec3(1.,.72,.69)*pow(facet,5.)*.83;
              c+=vec3(.25,.14,.27)*smoothstep(.20,.76,-n.y)+rim*.29;
            }
          }
        }
        c=mix(c,vec3(1.,.70,.56),impact*.72);
        gl_FragColor=vec4(pow(max(c,vec3(0.)),vec3(2.2)),SURFACE_ALPHA);
        #include <colorspace_fragment>
      }`
  })
}
export function createHero(){
  const mat=surface(), batches=new Map(), suits=[]
  const strideScale=1.27
  function setLook(look={}){
    const alternate=look.hero==='scarlett'
    const next=alternate?scarlett:evo
    if(head!==next.head){
      next.head.quaternion.copy(head.quaternion)
      next.hair.quaternion.copy(hair.quaternion)
      head.removeFromParent()
      chest.add(next.head)
      ;({head,hair,eyes,lids,mouth}=next)
      for(const {s,arm,hip} of limbs){
        arm.position.set(s*(alternate?122:163),alternate?228:214,0)
        arm.scale.setScalar(alternate?1.17:1)
        hip.position.x=s*(alternate?55:71)
        hip.scale.setScalar(alternate?strideScale:1)
      }
      pelvis.position.y+=346*(strideScale-1)*(alternate?1:-1)
      for(const {geo,split,count} of suits)
        geo.setDrawRange(alternate?split:0,alternate?count-split:split)
    }
    mat.uniforms.scarlett.value=+alternate
    for(const name of lookParts){
      const color=look[name]??(alternate?scarlettColors[name]:null)
      const mode=color==null?0:name==='glasses'&&color===-1?-1:1
      mat.uniforms[name].value.set((color>>16&255)/255,(color>>8&255)/255,(color&255)/255,mode)
    }
  }
  function node(parent,x=0,y=0,z=0){
    const obj=new T.Group()
    obj.position.set(x,y,z)
    if(parent) parent.add(obj)
    batches.set(obj,[])
    return obj
  }
  function add(obj,g,color,kind=paint,phase=0){
    const count=g.attributes.position.count
    const C=new Float32Array(count*3),K=new Float32Array(count),D=new Float32Array(count*2)
    const R=(color>>16)/255, G=((color>>8)&255)/255, B=(color&255)/255
    const tex=g.attributes.uv
    for(let i=0;i<count;i++){
      C[3*i]=R;C[3*i+1]=G;C[3*i+2]=B
      K[i]=kind
      D[2*i]=kind===fire?tex.getX(i):kind===flesh?g.attributes.position.getY(i):Math.min(0,phase)
      D[2*i+1]=kind===fire?tex.getY(i):Math.max(0,phase)
    }
    g.deleteAttribute('uv')
    g.setAttribute('pigment',new T.BufferAttribute(C,3))
    g.setAttribute('finish',new T.BufferAttribute(K,1))
    g.setAttribute('details',new T.BufferAttribute(D,2))
    batches.get(obj).push(g.index?g.toNonIndexed():g)
  }
  function ball(o,p,xyz,col,k=paint,n=12,role=0){
    const g=new T.SphereGeometry(1,n,Math.max(5,Math.floor(n*.67)))
    g.scale(...xyz).translate(...p)
    add(o,g,col,k,role)
  }
  function box(o,p,xyz,r,col,k=paint,rotation,role=0){
    let g=new RoundedBoxGeometry(...xyz,1,r)
    if(rotation)g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rotation)))
    g.translate(...p)
    add(o,g,col,k,role)
  }
  function pipe(o,coords,r,col,k=flat,ns=0,role=0){
    const curve=new T.CatmullRomCurve3(coords.map(e=>V(...e)))
    add(o,new T.TubeGeometry(curve,ns||Math.max(coords.length,5),r,6),col,k,role)
  }
  // Elliptical lofts. Rows define y, width, depth, forward and lateral offset.
  function shell(o,rows,col=0xffffff,k=pearl,N=12,phase=0,warp=null,half=0){
    const positions=[],idx=[]
    rows.forEach(([y,w,d,z=0,x=0],i)=>{
      for(let j=0;j<N;j++){
        const a=half?PI*(j/(N-1)+(half<0?1:0)):TAU*j/N, dv=Math.cos(a),du=Math.sin(a)
        const p=[x+w*du,y,z+d*dv]
        if(warp)warp(p,i,du,dv)
        positions.push(...p)
        if(i>0){
          const a=(i-1)*N+j,b=(i-1)*N+(j+1)%N
          idx.push(a,b,a+N,b,b+N,a+N)
        }
      }
    })
    const top=(rows.length-1)*N
    for(let i=1;i<N-1;i++) idx.push(0,i+1,i,top,top+i,top+i+1)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.setIndex(idx); g.computeVertexNormals()
    add(o,g,col,k,phase)
  }
  const root=node(), bind=node(root); bind.scale.setScalar(1/512)
  const pelvis=node(bind,0,345), chest=node(pelvis,0,15)
  let head=node(chest,0,281,8), hair=node(head,0,153,0)
  let eyes=node(head,0,111,0), lids=node(head), mouth=node(head,0,43,0)
  const evo={head,hair,eyes,lids,mouth}
  head.name='EVO'
  // The angular chin and rounded cheeks support fitted glasses and curved eyes.
  const faceRings=[[0,8,10,57],[11,47,72,34],[33,92,105,16],[58,122,120,7],[94,139,134,1],[132,148,138],[174,154,140],[225,150,134],[288,121,110],[332,65,68],[342,14,19]]
  shell(head,faceRings,skin,flesh,32)
  const skinDepth=(x,y,rings=faceRings)=>{
    const i=Math.max(1,rings.findIndex(r=>r[0]>=y)),a=rings[i-1],b=rings[i]
    const mix=c=>T.MathUtils.lerp(a[c]||0,b[c]||0,(y-a[0])/(b[0]-a[0]))
    return mix(3)+mix(2)*Math.sqrt(Math.max(.04,1-(x/mix(1))**2))
  }
  function sticker(o,s,contour,z,col,yc=111,role=0,rings=faceRings){
    const c=contour.reduce((p,v)=>[p[0]+v[0]/contour.length,p[1]+v[1]/contour.length],[0,0])
    let ps=[]
    const push=([x,y])=>ps.push(s*x,y-yc,skinDepth(x,y,rings)+z)
    for(let i=0;i<contour.length;i++){
      push(c)
      push(contour[i]); push(contour[(i+1)%contour.length])
    }
    let g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(ps,3))
    g.computeVertexNormals()
    if(g.attributes.normal.getZ(0)<0){
      const ix=[]
      for(let j=0;j<ps.length/3;j+=3) ix.push(j,j+2,j+1)
      g.setIndex(ix)
    }
    add(o,g,col,flat,role)
  }
  const oval=(cx,cy,w,h,cap=()=>Infinity)=>Array.from({length:24},(_,i)=>{
    const a=TAU*i/24,x=cx+w*Math.cos(a)
    return [x,Math.min(cy+h*Math.sin(a),cap(x))]
  })
  for(const s of [-1,1]){
    ball(head,[151*s,93,0],[39,46,28],skin,flesh)
    ball(head,[157*s,91,18],[23,30,14],0xdc785e,paint,12,complexion)
    ball(head,[151*s,82,27],[15,13,7],skin,flesh)
    // Eye whites, blue irises below the sloping eyelid and twin catch lights.
    sticker(eyes,s,[[14,110],[40,130],[83,149],[112,151],[106,118],[92,91],[75,81],[38,80],[25,86],[17,98]],5,black)
    sticker(eyes,s,[[18,109],[45,125],[82,141],[105,144],[99,117],[88,96],[71,86],[39,84],[27,90]],9,0xfffaff)
    const lid=x=>98+.51*x
    sticker(eyes,s,oval(55,110,27,30,lid),14,0x100e33)
    sticker(eyes,s,oval(55,110,24,27,lid),17,0x1847e4)
    sticker(eyes,s,oval(55,101,20,16,lid),19,0x1b9cff)
    sticker(eyes,s,oval(54,113,14,20,lid),21,0x050e27)
    sticker(eyes,s,oval(46,116,7.5,7),24,0xffffff)
    sticker(eyes,s,oval(63,95,3,3),24,0xe7ffff)
    pipe(lids,[[21*s,110,147],[53*s,101,138],[91*s,108,113],[105*s,115,101]],4,black,flat,9)
    const brow=[[15,124],[44,152],[93,194],[114,205],[102,181],[65,153],[30,130]]
    sticker(head,s,brow,8,0x1c1015,0,browTint)
    sticker(head,s,oval(101,63,14,5),4,0xff977b,0,complexion)
    const contour=[[16,108],[27,136],[80,154],[135,154],[145,143],[136,94],[121,74],[82,68],[35,71],[20,83],[16,108]]
    const glass=(x,y)=>169-.0035*x*x-.0008*(y-108)**2
    pipe(head,contour.map(([x,y])=>[s*x,y,glass(x,y)]),5.8,0x090916,enamel,36,frame)
    pipe(head,contour.slice(0,5).map(([x,y])=>[x*s,y,glass(x,y)]),9,0x090914,enamel,17,frame)
    pipe(head,[[142*s,145,96],[149*s,140,57],[154*s,131,5],[151*s,124,-22]],8,0x100d17,enamel,8,frame)
    ball(head,[132*s,149,114],[6,2,4],0xf2ffff,flat,8,frame)
  }
  pipe(head,[[-19,116,168],[0,124,171],[19,116,168]],8.5,0x0c0814,enamel,5,frame)
  ball(head,[0,78,131],[6,9,10],0xf6986c,flesh)
  pipe(mouth,[[-25,-3,120],[0,3,130],[25,-3,120]],2.9,0x400f19)
  // A swept, fluted volume follows a quadratic spine for every lock.
  function quill(a,b,c,width,depth,orientation){
    const curve=new T.QuadraticBezierCurve3(V(...a),V(...b),V(...c))
    const forward=V(Math.sin(orientation),.03,Math.cos(orientation))
    const ps=[],uv=[],ii=[]
    const widths=[.43,.76,.97,1,.93,.74,.53,.31,.14,.012]
    const N=12
    for(let j=0;j<widths.length;j++){
      const t=j/(widths.length-1),p=curve.getPoint(t),tangent=curve.getTangent(t)
      const right=tangent.clone().cross(forward).normalize()
      const normal=right.clone().cross(tangent).normalize()
      for(let k=0;k<=N;k++){
        const i=j*(N+1)+k,a=k*TAU/N
        const r=widths[j]*(k%3===0?1.09:.99)
        let v=p.clone().addScaledVector(right,Math.sin(a)*width*r).addScaledVector(normal,Math.cos(a)*depth*r)
        ps.push(...v.toArray());uv.push(k/3+.09*t,t)
        if(j&&k)ii.push(i-N-2,i-N-1,i-1,i-1,i-N-1,i)
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(ps,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(ii);g.computeVertexNormals()
    g.translate(0,-153,0)
    const seed=Math.floor(128+127*Math.sin(c[0]*.034+c[1]*.064))
    const drag=Math.floor(124-110*Math.cos(orientation))
    add(hair,g,(seed<<16)|(drag<<8),fire)
  }
  ball(hair,[0,107,-41],[163,119,149],0x65101f,paint,20,roots)
  ball(hair,[0,26,-92],[149,134,116],0x500916,paint,12,roots)
  // Crown with a high curled peak, a central bang, paired swept wings and nape.
  quill([0,222,-6],[44,546,-65],[-18,648,-132],104,87,0)
  quill([-44,262,56],[-138,425,24],[-80,570,-63],85,79,-.6)
  quill([48,261,48],[158,408,-10],[154,528,-78],83,77,.6)
  for(const s of [-1,1]){
    quill([s*83,204,22],[s*243,340,-31],[s*235,469,-126],76,78,s*.81)
    quill([s*99,163,4],[s*280,254,-24],[s*294,380,-106],69,77,s*.83)
    quill([s*123,165,-42],[s*262,168,-102],[s*310,293,-199],59,73,s*.96)
    quill([s*112,130,-77],[s*218,107,-144],[s*280,216,-258],53,57,s*.96)
    quill([s*90,89,-83],[s*207,47,-115],[s*257,121,-243],43,42,s*.81)
    quill([s*40,195,114],[s*136,254,155],[s*128,420,117],63,58,s*.28)
    quill([s*107,164,82],[s*198,189,105],[s*218,314,55],44,50,s*.65)
    quill([s*105,140,-65],[s*215,264,-218],[s*208,416,-295],76,61,s*2.31)
    quill([s*75,147,-108],[s*111,333,-241],[s*91,501,-301],84,68,s*2.84)
    quill([s*69,84,-103],[s*167,104,-223],[s*182,243,-332],64,61,s*2.7)
    quill([s*31,67,-90],[s*102,61,-179],[s*104,144,-320],48,39,s*2.55)
  }
  quill([0,163,130],[-40,317,173],[46,450,143],62,53,0)
  quill([0,262,63],[5,363,96],[-6,511,55],67,65,0)
  quill([8,221,-108],[26,342,-202],[-8,530,-266],82,65,PI)
  for(const s of [-1,1]){
    quill([s*64,229,-8],[s*171,347,-50],[s*196,487,-142],68,71,s*.78)
    quill([s*67,145,-138],[s*179,243,-198],[s*167,374,-317],73,66,s*2.76)
  }
  quill([0,94,-131],[3,248,-294],[3,379,-362],85,62,PI)
  quill([0,46,-111],[-34,81,-240],[4,201,-341],61,57,PI)
  // Segmented pearl shell. The V surfaces in front and behind make an
  // unmistakable silhouette even while sprinting away from the camera.
  shell(chest,[[-6,79,63],[26,81,67],[110,96,81],[178,133,97],[220,139,90],[249,86,60],[282,68,48]],rubber,gloss)
  shell(chest,[[29,86,72],[48,96,76],[91,102,84],[168,138,108],[196,145,102],[218,142,93],[245,103,77],[254,70,65]],0xffffff,pearl,16)
  shell(chest,[[248,54,43],[249,76,61],[276,75,56],[291,58,46],[320,49,36]],0x9093a9,pearl)
  shell(pelvis,[[-46,126,85],[-37,141,89],[27,103,78],[30,94,74]],0xf6f7ff,pearl,14,1)
  shell(pelvis,[[14,108,83],[17,111,86],[50,109,83],[54,88,73]],0x151423,gloss)
  for(const s of [-1,1]){
    box(pelvis,[0,35,84*s],[108,40,26],7,0x363244,gloss)
    box(pelvis,[0,35,96*s],[80,27,11],4,black)
    box(pelvis,[0,35,103*s],[54,10,6],3,light,flat,null,accent)
    // Floating crest set into the front and back of the breastplate.
    const crest=(r,z,c,k)=>box(chest,[0,155,z*s],[r,r,13],5,c,k,[0,0,PI/4],c===light?accent:0)
    crest(65,117,black,gloss)
    crest(49,125,0xffb453,enamel)
    crest(38,133,0x211630,gloss)
    crest(25,141,light,flat)
    for(const d of [-1,1]){
      const seam=[[0,160,d*108],[55*s,199,d*95],[107*s,243,d*53]]
      pipe(chest,seam,17,black,gloss,7)
      pipe(chest,seam.map(([x,y,z])=>[x,y+5,z+6*d]),12,0xe5dfff,pearl,8,accent)
    }
  }
  const limbs=[]
  for(const s of [-1,1]){
    const arm=node(chest,s*163,214,0), fore=node(arm,0,-105,0)
    ball(arm,[0,-56,0],[44,65,48],rubber,gloss)
    shell(arm,[[-102,41,40],[-78,49,52],[-29,55,53],[-18,40,44]],0xffffff,pearl,10,.4)
    shell(arm,[[-50,60,69],[-43,79,77],[-11,81,82],[32,65,75],[56,34,50],[61,15,26]],0xffffff,pearl,10,.15,(p,i,u)=>{p[1]-=s*u*16})
    shell(arm,[[-44,77,77],[-39,83,81],[-31,84,83],[-29,79,79]],0x86edff,enamel,10,accent,(p,i,u)=>{p[1]-=s*u*16})
    ball(fore,[0,0,0],[44,42,44],rubber,gloss)
    shell(fore,[[-115,50,50],[-110,58,60],[-44,61,66],[-7,55,58],[7,41,41]],0xffffff,pearl,12,1)
    shell(fore,[[-107,54,53],[-102,61,62],[-84,62,63],[-81,56,57]],0x12e9ff,flat,12,accent)
    ball(fore,[0,-145,8],[59,49,55],0x5d576d,pearl)
    shell(fore,[[-149,58,51,5],[-126,65,61,7],[-111,61,56],[-104,42,42]],0xeeeaff,pearl,10,.6)
    for(let i=-1.5;i<=1.5;i++)ball(fore,[2*s,-165+2*i,10+i*27],[54-i*i*2,37,18],0xded8ec,pearl,10)
    ball(fore,[-22*s,-137,60],[42,29,27],0xe9e8ff,pearl)
    const hip=node(pelvis,s*71,0,0),knee=node(hip,0,-135,0),boot=node(knee,0,-125,0)
    ball(hip,[0,-37,0],[55,79,56],rubber,gloss)
    shell(hip,[[-117,42,45],[-111,57,60],[-79,60,62],[-19,66,63],[2,44,47]],0xe0deff,pearl,12,.1)
    ball(knee,[0,0,0],[48,45,54],rubber,gloss)
    shell(knee,[[-131,54,49],[-126,60,61],[-111,60,57],[-88,54,58],[-33,67,73],[-19,62,62],[-17,44,53]],0xffffff,pearl,12,2)
    shell(boot,[[-91,62,87,25],[-85,77,98,25],[-65,76,98,25],[-59,73,95,23]],0x151523,gloss,14)
    shell(boot,[[-67,74,96,25],[-54,76,98,25],[-28,70,92,23],[-21,64,82,17],[3,61,66,7],[21,57,58]],0xffffff,pearl,14,.4)
    shell(boot,[[0,60,63],[3,65,67],[20,63,65],[24,53,53]],0xd8e5ff,pearl)
    for(const d of [-1,1]){
      box(knee,[0,-53,70*d],[47,69,16],7,0x25182f,gloss)
      box(knee,[0,-48,78*d],[21,39,8],4,light,flat,null,accent)
    }
    shell(boot,[[-67,73,95,25],[-62,79,100,25],[-55,79,98,25],[-49,71,90,24]],0x8ec6e8,enamel,14,accent)
    // A charge builds from the gauntlets out to the boots and pauldrons.
    // The swept vanes sit outside the pack so their silhouettes survive flight.
    shell(fore,[[-110,60,60],[-105,66,67],[-80,67,68],[-76,63,64]],light,conduit,12,1)
    // In flight the camera sees the soles head on. Recess two glowing
    // stabilizers in each heel so the charge is readable below the jets.
    for(const z of [-12,60]){
      shell(boot,[[-93,43,31,z],[-90,43,32,z]],light,conduit,8,1)
      shell(boot,[[-94,23,17,z],[-92,26,20,z]],light,blade,8,1)
    }
    shell(boot,[[-78,76,99,25],[-74,81,102,25],[-57,81,102,25],[-54,77,99,25]],light,conduit,14,2)
    shell(knee,[[-64,67,70],[-61,70,75],[-37,73,79],[-34,69,74]],light,conduit,12,2)
    shell(fore,[[-74,25,36,-8,46*s],[-48,44,50,-22,61*s],[-10,30,36,-47,94*s],[38,2,2,-94,135*s]],light,blade,7,3)
    shell(fore,[[-52,8,39,-37,84*s],[-33,13,34,-54,96*s],[37,1,1,-94,135*s]],light,conduit,6,3)
    shell(arm,[[-46,76,78],[-43,85,84],[-21,88,90],[-18,81,84]],light,conduit,12,4,(p,i,u)=>{p[1]-=s*u*16})
    shell(fore,[[-121,30,30,-12,41*s],[-95,33,41,-26,62*s],[-37,2,2,-72,123*s]],light,blade,7,4)
    shell(arm,[[-39,24,45,-14,62*s],[-3,43,57,-23,76*s],[25,29,47,-46,99*s],[73,2,2,-92,126*s]],light,blade,8,5)
    shell(arm,[[-35,9,29,-27,94*s],[-13,16,38,-36,105*s],[68,1,1,-91,126*s]],light,conduit,6,5)
    shell(fore,[[-151,56,57,6],[-147,66,64,6],[-123,69,70,6],[-119,65,66,6]],light,conduit,12,5)
    limbs.push({s,arm,fore,hip,knee,boot})
  }
  // Geometry draw ranges belong to the joint, so both outline passes and
  // the cloned first-person gauntlet change outfits without extra draws.
  const originalCounts=new Map()
  for(const o of [chest,pelvis,...limbs.flatMap(l=>[l.arm,l.fore,l.hip,l.knee,l.boot])]){
    originalCounts.set(o,batches.get(o).reduce((n,g)=>n+g.attributes.position.count,0))
  }
  const scarlett=createScarlett({
    chest,pelvis,limbs,node,add,ball,box,pipe,shell,sticker,oval,
    paint,pearl,fire,flat,flesh,enamel,conduit,blade,frame,roots,browTint,complexion,regalia,gemstone,iris
  })
  const helmet=createHelmet({chest,node,batches,pipe,ball,box,shell,pearl,gloss,flat,accent,chrome})
  const ink=new T.ShaderMaterial({
    side:T.BackSide,
    uniforms:mat.uniforms,
    vertexShader:`
      ${windShader}
      attribute float finish;
      attribute vec2 details;
      uniform vec4 charge;
      uniform vec4 hair;
      varying vec3 lineColor;
      void main(){
        if(hiddenPart(finish,details,charge.x)){
          gl_Position=vec4(2.,2.,2.,1.);
          return;
        }
        float size=finish>3.5 && finish<4.5 ? 0. : (finish>2.5 && finish<3.5 ? 4.5 : 3.5);
        lineColor=vec3(.003,.001,.006);
        if(scarlett>.5){
          size*=.89;
          if(finish==3.){
            size=1.72;
            lineColor+=.053*hair.rgb*hair.rgb;
          }
        }
        if(finish>6.5 && finish<7.5)size=0.;
        vec3 p=comb(position,finish,details.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p+normal*size,1.);
      }`,
    fragmentShader:`
      ${hairBlend}
      varying vec3 lineColor;
      void main(){
        gl_FragColor=vec4(lineColor,SURFACE_ALPHA);
        #include <colorspace_fragment>
      }`
  })
  const tuckHair={value:0},hairOpacity={value:1}
  function hairPass(base){
    const pass=base.clone()
    pass.defines={HELMET_HAIR:1}
    pass.uniforms={...base.uniforms,tuckHair,hairOpacity}
    pass.transparent=true
    return pass
  }
  const hairMat=hairPass(mat),hairInk=hairPass(ink)
  for(const [o,pieces] of batches){
    if(!pieces.length)continue
    if(o===scarlett.hair)for(const piece of pieces){
      if(!piece.attributes.strandAxis)piece.setAttribute('strandAxis',
        new T.BufferAttribute(new Float32Array(piece.attributes.position.count*3),3))
    }
    const geo=mergeGeometries(pieces)
    if(originalCounts.has(o)){
      const split=originalCounts.get(o)
      suits.push({geo,split,count:geo.attributes.position.count})
      geo.setDrawRange(0,split)
    }
    const isHair=o===evo.hair||o===scarlett.hair
    if(isHair)o.name='Hair'
    o.add(new T.Mesh(geo,isHair?hairMat:mat))
    if(o!==eyes&&o!==scarlett.eyes)o.add(new T.Mesh(geo,isHair?hairInk:ink))
    if(o===helmet.root)helmet.bind(geo,mat,ink)
    for(const piece of pieces)piece.dispose()
  }
  batches.clear()
  // One cycle of the ankle path, sampled at 30 degree intervals. Forward
  // travel at contact cancels movement at 2.19 radians per game unit.
  // Each pair of legs uses the same curve half a cycle apart.
  const ankleZ=[0,-126,-210,-225,-209,-175,-114,-24,80,161,185,117]
  const ankleY=[92,111,183,237,278,289,278,249,214,185,161,103]
  const anklePitch=[0,.17,.74,1.23,1.51,1.47,1.21,.86,.43,.04,-.29,-.17]
  function trace(keys,x){
    const i=Math.floor(x),f=x-i
    const a=keys[(i+11)%12],b=keys[i%12],c=keys[(i+1)%12],d=keys[(i+2)%12]
    return b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)))
  }
  const {sin,cos,exp,atan2,acos,tanh}=Math
  const {lerp,clamp,smoothstep}=T.MathUtils
  const inverseHip=new T.Quaternion()
  let lastArmor=0,chargedAt=-10,previousTime=-10,windLag=0,lean=0,liftLag=0
  function update(t,{
    move=0,stride=0,air=false,h=1,vy=0,attack=0,hurt=0,victory=false,menu=false,
    jetpack=false,armor=0,surge=0,turn=0,land=0,start=0,bank=0,thrust=0,aim=0,
    dt=1/60,reduced=false,slash=0,slashDir=1,seal=0,riding=false
  }={}){
    const fly=jetpack&&!victory,jump=air&&!fly&&!victory
    const secondary=reduced ? .26 : 1
    if(victory){move=land=start=bank=turn=thrust=aim=attack=lean=0}
    const reset=t<previousTime||t-previousTime>.2
    previousTime=t
    const spring=reset?1:1-exp(-Math.min(.09,dt)*14)
    lean+=spring*(turn*secondary-lean)
    const tuck=jump ? smoothstep(h,.01,vy>0 ? .74 : 1.04) : 0
    const run=fly?0:smoothstep(move,0,.86)*(1-tuck)*(1-.7*land)
    const stridePhase=sin(stride),cycle=cos(2*stride)
    const pulse=sin(t*2.84)+.18*sin(t*5.68-.4)
    const rest=(1-run)*(1-air)*(1-attack)*(1-victory)
    const weight=rest*sin(t*1.09+.87)*secondary
    const speed=fly ? .28+.39*move+.53*thrust : move
    const wind=speed*secondary
    windLag+=spring*(wind-windLag)
    liftLag+=spring*(land-liftLag)
    const rise=tanh(vy*.19)
    const absorb=land*secondary
    const launch=start*secondary
    const hover=fly?sin(3.82*t+.6)*secondary:0
    const glance=secondary*rest*(.16*sin(t*1.26)+.18*tanh(3.4*sin(t*.79-.25)))
    const guard=menu ? .41 : 0
    const power=attack>0?Math.sin(PI*Math.pow(Math.min(1,attack),.73))**2:0
    const hit=smoothstep(power,.04,.97)
    const recover=sin(attack*TAU)*power
    const cheer=victory ? .9+.085*sin(9*t) : 0
    const bounce=victory?Math.max(0,sin(t*6))*46:0
    // Discharge retains the full suit for the launch, then restores the
    // current charge. Gate all pose overrides out of the victory animation.
    const age=victory ? 1 : .95-surge
    const flash=1-T.MathUtils.smoothstep(age,.18,.73)
    const tier=flash>0?5:armor
    if(armor>lastArmor)chargedAt=t
    lastArmor=armor
    const flaring=tier===5 ? .5+.5*Math.sin(t*8) : 0
    const rgb=chargeColors[tier]
    mat.uniforms.ion.value.set((rgb>>16)/255,((rgb>>8)&255)/255,(rgb&255)/255)
    mat.uniforms.charge.value.set(tier,flaring,flash,t>=chargedAt?Math.exp(-7*(t-chargedAt)):0)
    const pose=T.MathUtils.smoothstep(age,0,.075)*(1-T.MathUtils.smoothstep(age,.32,.55))
    const open=T.MathUtils.smoothstep(age,.08,.185)
    const cutAge=.42-slash
    const draw=victory?0:smoothstep(cutAge,0,.077)*smoothstep(slash,0,.12)
    const cut=slashDir*(smoothstep(cutAge,.078,.254)*2-1)
    mat.uniforms.impact.value=hurt*(reduced ? .37 : .57+.43*sin(t*45))
    mat.uniforms.wind.value.set(
      79*windLag+20*launch+42*pose*open,
      -76*lean+52*bank*secondary+run*17*sin(stride-.75)*secondary,
      (run*11*cos(2*stride-.85)+liftLag*64-86*land-16*rise)*secondary,
      t*(reduced?1.9:5.8))
    const shift=-17*run*cos(stride-.33)+14*weight+15*lean
    const yaw=.165*run*stridePhase-.07*weight
    const riseHeight=run*(-20*cycle+1)-absorb*46-hurt*15
    const star=head===scarlett.head
    const legs=star?strideScale:1
    pelvis.position.set(shift,346*legs+riseHeight+bounce+11*hover+rest*pulse*3,0)
    pelvis.rotation.set(0,yaw,fly?-.08*bank:0)
    const twist=(-.46*stridePhase*run+.09*weight)*(1-hit)
    const rake=.26*run+.17*launch+.13*absorb+tuck*(.19-.12*rise)
    const bankBody=-.24*lean-.058*weight+.045*run*cos(stride)
    const tracking=aim*(1-pose)
    chest.position.y=15+pulse*(3+rest*3)-6*run*cos(stride*2-.6)-9*absorb
    chest.rotation.set(
      rake+(fly ? .09*move-.05*rise : .045)+.085*hit-hurt*.26-.1*cheer,
      twist+tracking*.91+.46*hit-.19*recover-guard*.47+.19*lean,
      bankBody+.095*hit+.08*bank,'YXZ')
    head.rotation.set(
      -.59*rake-.09*absorb+(fly?-.17*move-.13*thrust:.024*pulse)-.14*cheer-.62*guard,
      -.81*(yaw+twist)-.42*hit+.19*recover+.15*tracking+guard*.47+glance+.16*lean,
      -.48*bankBody-.32*bank+.13*glance+.02*pulse)
    hair.rotation.set(-.046*windLag-.012*sin(3*t)*secondary,.055*lean,-.03*lean+.064*bank)
    if(draw>0){
      pelvis.position.y-=draw*(fly?5:26)
      chest.rotation.y=lerp(chest.rotation.y,-.28-.61*cut,draw)
      chest.rotation.x+=draw*(.13+.16*cut*slashDir)
      head.rotation.y=lerp(head.rotation.y,.18+.49*cut,draw)
      head.rotation.z+=draw*.1*cut
    }
    if(pose>0){
      pelvis.position.y+=pose*(-31+49*open)
      chest.rotation.x=T.MathUtils.lerp(chest.rotation.x,.37-.59*open,pose)
      chest.rotation.y*=1-pose
      head.rotation.x+=pose*(.17-.39*open)
      hair.rotation.x-=pose*open*.19
    }
    // Sit above the saddle and fold forward at the waist. Counter-rotate
    // the neck so both pilots look up the track instead of into the tank.
    if(riding){
      const crouch=.68+.09*thrust
      pelvis.position.set(0,550,-179)
      pelvis.rotation.set(0,0,0)
      chest.position.y=15
      chest.rotation.set(crouch,0,0)
      head.rotation.set(.09-crouch,0,0)
    }
    const closure=victory?0:seal
    tuckHair.value=T.MathUtils.smoothstep(closure,.26,.66)
    hairOpacity.value=1-T.MathUtils.smoothstep(closure,.52,.73)
    hair.visible=hairOpacity.value>0
    helmet.pose(head,closure)
    const blink=Math.pow(Math.max(0,cos(1.73*t-2.3+.17*sin(2*t))),240)*(1-hit)
    eyes.scale.y=1-.93*blink
    eyes.visible=blink<.77
    lids.visible=!eyes.visible
    if(head===scarlett.head)mouth.scale.set(victory?1.3:1,victory?1.45:1,1)
    else mouth.scale.set(victory?1.22:1,victory?-1.85:1,1)
    const step=((stride/TAU)%1+1)%1*12
    for(const {s,arm,fore,hip,knee,boot} of limbs){
      if(star)arm.position.x=s*(122-12*pose)
      if(riding){
        // Bring each knee forward around the tank, then fold back to the
        // footrest. Scarlett's longer leg requires a deeper knee angle.
        const shin=star ? .84 : .415
        // Cancel the thigh spread to keep each shin parallel to the chassis.
        hip.rotation.set(star?-1.17:-.92,0,s*(star?.69:.73),'XZY')
        knee.rotation.set(shin,0,0)
        knee.quaternion.premultiply(inverseHip.copy(hip.quaternion).invert())
        boot.rotation.set(.11-shin,s*.07,0,'XZY')
        arm.rotation.set((star?-.6:-.73)-chest.rotation.x,0,s*(star?.31:.11),'XZY')
        fore.rotation.set(star?-.68:-.46,0,-s*.09)
        continue
      }
      const phase=step+(s<0?6:0)
      const reach=s<0?hit:0
      const swing=run*s*sin(stride-.15)
      const roll=s*((star?.139:.176)-.065*run+.06*launch+.084*absorb)-shift/(279*legs)
      let hipX,kneeX,bootX
      if(fly){
        const flutter=secondary*sin(t*4.17+.38*s)
        hipX=.055+.2*move+s*(.167+.072*flutter)+.13*rise-.19*bank*s
        kneeX=.38+.14*move-s*.126+.14*thrust+.06*flutter
        bootX=.51+.074*flutter+.09*thrust
      }else{
        // Analytical two-link solve keeps a stance foot still while the
        // body drops into contact, rolls over the toe, and pushes away.
        const z=lerp(s*(star?34:17),trace(ankleZ,phase),run)+hip.position.x*sin(yaw)/legs
        const y=lerp(92,trace(ankleY,phase),run)
        const drop=((pelvis.position.y-bounce)/legs-y)/cos(roll)
        const length=Math.sqrt(drop*drop+z*z)
        // A soft limit avoids snapping the knee through full extension.
        const reachLength=length<248?length:248+11.6*(1-exp((248-length)/11.6))
        kneeX=acos(clamp((reachLength*reachLength-33850)/33750,-.96,.999))
        hipX=atan2(-z,drop)-atan2(125*sin(kneeX),135+125*cos(kneeX))
        bootX=run*trace(anklePitch,phase)-hipX-kneeX
        if(tuck>0){
          hipX=lerp(hipX,-.27+s*.81-.24*rise,tuck)
          kneeX=lerp(kneeX,.93-s*.2+.28*rise,tuck)
          bootX=lerp(bootX,.26+.14*rise-.14*s,tuck)
        }
      }
      hip.rotation.set(hipX,0,roll+tuck*s*.085,'ZXY')
      knee.rotation.x=kneeX
      boot.rotation.set(bootX,s*(.11-.073*run),-roll,'XZY')
      const drive=.06-run*.18-.94*swing+.16*run*s*cos(stride)-.78*guard-.17*hurt
      let upper=drive+.05*weight+tuck*(.47*s-.55*rise)
      let spread=.32+.023*pulse+.089*run+.18*absorb+.08*guard+2.31*cheer
      let elbow=-.49-.54*run-.23*swing-1.32*guard-.33*hit-.27*cheer-.055*pulse
      if(star){
        // Lead with the sword shoulder. Keep the other hand near the hip.
        spread-=rest*(s<0?.13:.035)
        upper+=rest*(s<0?-.12:.28)
        elbow+=rest*(s<0?.16:-.52)
      }
      if(jump){spread+=tuck*(.74-.34*rise);elbow-=.42*tuck}
      if(fly){
        spread=1.02-.25*move-.12*thrust+.087*hover+.38*s*bank
        upper=.15+.44*move+.15*thrust-.13*rise+.13*hover*s
        elbow=-.72+.06*pulse-.18*s*bank+.16*move
      }
      arm.rotation.set(lerp(upper,-1.74-.12*recover,reach),
        lerp(-s*(.095+.075*run),-.45,reach),
        s*(spread+(victory?0:tier*.047))*(1-reach),'YXZ')
      fore.rotation.set(elbow*(1-reach),-s*(.16+.25*run)*(1-reach),0)
      if(draw>0){
        // Reach over the shoulder, sweep across the body and counterbalance
        // with the free gauntlet. The blade follows the knuckles.
        arm.rotation.x=lerp(arm.rotation.x,s<0?-1.37+.22*slashDir*cut:.34,draw)
        arm.rotation.y=lerp(arm.rotation.y,s<0?.54-.92*cut:.36,draw)
        arm.rotation.z=lerp(arm.rotation.z,s<0?-.21:.85,draw)
        fore.rotation.x=lerp(fore.rotation.x,s<0?-.32:-.67,draw)
        fore.rotation.y=lerp(fore.rotation.y,0,draw)
      }
      if(pose>0){
        // Coil fists at the sternum, then snap both arms wide.
        const blend=(a,b)=>T.MathUtils.lerp(a,b,pose)
        const arc=head===scarlett.head?1.83:1.56
        arm.rotation.set(blend(arm.rotation.x,-.77+.66*open),blend(arm.rotation.y,-s*.42*(1-open)),blend(arm.rotation.z,s*(.29+arc*open)),'YXZ')
        fore.rotation.x=blend(fore.rotation.x,-1.61+1.36*open)
        fore.rotation.y=blend(fore.rotation.y,-s*.68*(1-open))
        hip.rotation.z=blend(hip.rotation.z,s*.39)
        if(!air){
          hip.rotation.x=blend(hip.rotation.x,-.52+.42*open)
          knee.rotation.x=blend(knee.rotation.x,.93-.75*open)
          boot.rotation.z=-hip.rotation.z*.74
        }
      }
    }
  }
  update(0)
  function setEnvironment({sky,grass}){
    mat.uniforms.skyTint.value.setHex(sky[1])
    mat.uniforms.groundTint.value.setHex(grass[0])
  }
  return {root,chest,hand:limbs.find(l=>l.s===-1).fore,update,setLook,setEnvironment}
}
