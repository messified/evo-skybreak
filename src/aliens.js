import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The helmet, lanterns, two floating pincers and exhaust each use one draw.
// All seven enemies share the same vertex buffers.
let parts;
const tau = Math.PI * 2;
const dark = 0x20153c, grape = 0x5221a3, plum = 0x8d32df;
const orchid = 0xc164ff, pink = 0xff469a, pearl = 0xffeaff;

function model() {
  const V = THREE.Vector3;
  const body = [], glow = [], fist = [], exhaust = [];
  const components = [];
  function geometry(batch, xyz, colors, indices) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    const tris = g.toNonIndexed();
    g.dispose();
    batch.push(tris);
    components.push(tris);
    return tris;
  }
  // A sweep down the centre of an antenna, claw, or engine part. The
  // cross-section can change colour and taper at each station.
  function sweep(batch, path, n = 8, power = 1) {
    const positions = [], colors = [], indices = [];
    const points = path.map(([x,y,z]) => new V(x,y,z));
    const unit = new V(1,0,0), axis = new V(), vertical = new V();
    const curve = x => Math.sign(x) * Math.pow(Math.abs(x), power);
    for (let j=0; j<path.length; j++) {
      const [, , , w, h, hex] = path[j], c = new THREE.Color(hex);
      axis.subVectors(points[Math.min(j+1,points.length-1)], points[Math.max(0,j-1)]).normalize();
      if (Math.abs(axis.dot(unit)) > 0.995) unit.set(0,0,1);
      vertical.crossVectors(axis, unit).normalize();
      unit.crossVectors(vertical, axis).normalize();
      for (let i=0; i<n; i++) {
        const t = tau*i/n;
        const p = points[j].clone().addScaledVector(unit, w*curve(Math.cos(t)))
          .addScaledVector(vertical, h*curve(Math.sin(t)));
        positions.push(p.x,p.y,p.z);
        colors.push(c.r,c.g,c.b);
        if (j) {
          const a=(j-1)*n+i, b=(j-1)*n+(i+1)%n;
          indices.push(a,b,b+n, a,b+n,a+n);
        }
      }
    }
    return geometry(batch, positions, colors, indices);
  }
  // Rounded beetle shell with a dark inset face and a raised brow.
  const shell = [
    [-.58,0,0,0,dark],[-.56,.28,.21,.01,grape],
    [-.48,.43,.34,.025,plum],[-.34,.56,.46,.04,orchid],
    [-.14,.62,.52,.05,plum],[.07,.63,.51,.04,plum],
    [.22,.60,.46,.025,orchid],[.32,.568,.395,.009,0xcd7cff],
    [.35,.553,.37,.005,grape],[.37,.544,.354,0,0x331458],
    [.40,.526,.32,0,0x1a1032],[.44,.495,.286,0,0x070426],
    [.486,.419,.228,0,0x0d0c2d],[.51,.30,.164,0,0x120d2b],
    [.527,0,0,0,0x130d2a]
  ];
  sweep(body,shell.map(([z,w,h,y,c])=>[0,y,z,w,h,c]),28,.82);

  for (const side of [-1, 1]) {
    const s=side;
    // Thick striped feelers tipped with a pair of luminous warning lights.
    sweep(body,[
      [s*.334,.352,-.04,.132,.136,dark],
      [s*.408,.458,-.07,.121,.118,grape],
      [s*.444,.5,-.08,.102,.10,pink],
      [s*.471,.527,-.09,.080,.080,0xff74cb],
      [s*.488,.552,-.094,.066,.066,dark],
      [s*.558,.635,-.12,.047,.047,grape],
      [s*.569,.699,-.136,.04,.04,dark]
    ],10);
    sweep(glow,[
      [s*.577,.638,-.133,0,0,0xff3d00],
      [s*.577,.685,-.133,.076,.076,0xff7400],
      [s*.577,.736,-.133,.063,.063,0xffd327],
      [s*.577,.785,-.133,0,0,0xfff7ad]
    ],8);
    // Earpieces are visible in profile and from the air.
    sweep(body,[
      [.504*s,-.045,-.043,.26,.26,dark],
      [.595*s,-.045,-.043,.228,.228,grape],
      [.649*s,-.045,-.043,.209,.209,orchid],
      [.669*s,-.045,-.043,.174,.174,0xffb1ef],
      [.671*s,-.045,-.043,.146,.146,dark],
      [.685*s,-.045,-.043,.122,.122,0x2c0a62],
      [.700*s,-.045,-.043,.101,.101,pink],
      [.707*s,-.045,-.043,.075,.075,0xff9ad1],
      [.71*s,-.045,-.043,0,0,0xff68af]
    ],16);
    // Twin pinstripes on the brow, swept away from the visor.
    for(const j of [0,1]){
      const x=.27+j*.105;
      sweep(body,[
        [s*x,.443-j*.052,.244,0,0,grape],
        [s*x,.505-j*.048,.168,.025,.025,0xfab1ff],
        [s*(x+.052),.524-j*.044,.031,.024,.026,pink],
        [s*(x+.082),.441-j*.055,-.133,0,0,grape]
      ],7);
    }
    // Almond-shaped eye with an orange rim and a warm, nearly white core.
    const outline = [[.053,-.048],[.148,-.112],[.244,-.126],[.321,-.09],
      [.373,-.016],[.39,.055],[.384,.134],[.336,.121],[.078,.013]];
    if (s<0) outline.reverse();
    const pos = [], colors = [], faces = [], count=outline.length;
    for (const [scale,z,color] of [[1,.530,0xff4c02],[.84,.541,0xffad00],[.49,.546,0xfff177],[0,.55,0xffffdc]]) {
      const c=new THREE.Color(color);
      for (let i=0;i<count;i++) {
        const x=.238+(outline[i][0]-.238)*scale, y=outline[i][1]*scale;
        const a=pos.length/3-count, b=i===count-1?a-count+1:a+1;
        pos.push(s*x,y,z-.22*x*x-.24*y*y);
        colors.push(c.r,c.g,c.b);
        if (a>=0) faces.push(a,b,b+count,a,b+count,a+count);
      }
    }
    geometry(glow,pos,colors,faces);
    // Two little cheek lamps flank the inset glass.
    sweep(glow,[
      [s*.247,-.187,.518,0,0,pink],
      [s*.282,-.179,.513,.016,.016,0xff98c2],
      [s*.348,-.154,.490,.018,.018,pink],
      [s*.384,-.125,.455,0,0,0xff417d]
    ],6);
    // Short, swept-back fins below the ears.
    sweep(body,[
      [.31*s,-.28,-.06,.13,.16,dark],
      [.36*s,-.386,-.201,.11,.123,grape],
      [.40*s,-.46,-.322,.071,.088,pink],
      [.46*s,-.522,-.466,0,0,0xffb4ef]
    ],6);
  }
  // Contrasting dorsal stripe and glowing rear turbine.
  sweep(body,[
    [0,.185,-.504,.035,.03,0xff98d6],[0,.376,-.418,.080,.05,pink],
    [0,.501,-.26,.107,.054,pink],[0,.546,-.08,.123,.061,0xff6fc7],
    [0,.527,.058,.131,.059,pink],[0,.47,.194,.083,.048,0xff469a],
    [0,.372,.319,0,0,0xffdae1]
  ],8);
  sweep(body,[
    [0,.01,-.646,.17,.163,dark],[0,.01,-.635,.22,.212,0xe383ff],
    [0,.01,-.601,.245,.24,grape],[0,.01,-.514,.256,.246,dark]
  ],10);
  sweep(glow,[
    [0,.01,-.656,0,0,0xfff894],[0,.01,-.652,.125,.125,0xff8300],
    [0,.01,-.647,.17,.17,0xff3462]
  ],10);

  // The flow axis points down. The exhaust is animated independently.
  sweep(body,[
    [0,-.34,0,.316,.27,grape],[0,-.48,0,.288,.246,0x624a9f],
    [0,-.497,0,.273,.241,dark],[0,-.534,0,.222,.202,0x110f25],
    [0,-.57,0,.237,.21,0xff4b9b],[0,-.595,0,.215,.198,dark],
    [0,-.597,0,0,0,dark]
  ],12);
  sweep(exhaust,[
    [0,0,0,.16,.14,0xfffacb],[0,-.099,0,.111,.11,0xffd324],
    [0,-.173,-.009,.062,.061,0xff7636],[0,-.259,-.016,0,0,0xff00b6]
  ],9);
  // Floating gauntlet. Mirroring the entire mesh preserves winding in Three.
  sweep(fist,[
    [0,0,-.267,0,0,dark],[0,0,-.19,.105,.13,grape],
    [0,0,-.085,.19,.189,plum],[0,0,-.033,.215,.212,dark],
    [0,0,-.019,.217,.219,0xfface9],[0,0,.016,.216,.22,orchid],
    [0,0,.115,.19,.204,plum],[0,0,.151,.16,.17,dark],
    [0,0,.164,0,0,0x27122b]
  ],10);
  for (const side of [-1,1]) {
    sweep(fist,[
      [0,.073*side,.079,.103,.107,0xb637a0],
      [0,.118*side,.172,.091,.088,pink],
      [-.016,.119*side,.233,.074,.07,pearl],
      [-.045,.088*side,.297,.052,.049,0xe0c8ff],
      [-.086,.023*side,.363,0,0,pearl]
    ],7);
  }
  const out = [body,glow,fist,exhaust].map(batch=>mergeGeometries(batch,false));
  components.forEach(g=>g.dispose());
  return out;
}

// The shell shares EVO's view-space studio lighting. The visor keeps its
// own dark glass response, including during the travelling impact flash.
function lacquer(){
  return new THREE.ShaderMaterial({
    vertexColors:true,fog:true,
    uniforms:{
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      reaction:{value:new THREE.Vector3()}
    },
    vertexShader:`
      #include <fog_pars_vertex>
      varying vec3 N, P, paint, eye;
      void main(){
        vec4 mvPosition=modelViewMatrix*vec4(position,1.);
        P=position;
        N=normalMatrix*normal;
        paint=color;
        eye=-mvPosition.xyz;
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      #include <fog_pars_fragment>
      uniform vec3 reaction;
      varying vec3 N, P, paint, eye;
      void main(){
        vec3 n=normalize(N), v=normalize(eye), r=reflect(-v,n);
        float facing=max(0.,dot(n,v));
        float edge=1.-facing;
        float key=max(0.,dot(n,vec3(.44,.72,.53)));
        float visor=smoothstep(.37,.427,P.z);
        float curve=r.y+.37*r.x-.12*r.z;
        float ribbon=1.-smoothstep(.018,.27,abs(curve-.47));
        float pin=pow(max(0.,dot(r,normalize(vec3(.53,.62,.56)))),42.);
        float sky=smoothstep(.21,.92,r.y);
        float rim=smoothstep(.59,.93,edge);
        vec3 nacre=mix(vec3(.18,.28,.89),vec3(1.,.34,.84),smoothstep(-.65,.35,r.x));
        vec3 shell=paint*(.29+.79*key+.12*n.y)*vec3(.78,.87,1.);
        shell+=nacre*(.017+.052*sky+.23*ribbon*ribbon);
        shell+=vec3(.032,.58,.98)*.53*smoothstep(.45,.93,-n.x)*(.46+edge);
        shell+=vec3(.72,.19,.87)*rim*.46;
        shell+=vec3(.78,.74,1.)*.38*smoothstep(.78,.95,edge)*max(0.,n.y);
        vec3 glass=paint*.68+vec3(.002,.002,.012)+vec3(.040,.057,.17)*sky;
        glass+=vec3(.093,.19,.37)*ribbon*ribbon*.44;
        vec3 c=mix(shell,glass,visor)+vec3(1.,.87,.94)*pin*(.84-.56*visor);
        float warn=reaction.x, hit=reaction.y;
        // A rising orange heat in the shell signals the impending attack.
        c=mix(c,c*vec3(1.32,.72,.46)+vec3(.76,.084,.004)*(.25+.72*key+.27*rim),
              warn*(1.-.89*visor));
        float wave=1.-smoothstep(.014,.184,abs(P.y-reaction.z));
        float heat=hit*(1.-.87*visor);
        vec3 copper=c*vec3(.96,.35,.56)+vec3(.68,.094,.017)*(.22+.78*key);
        c=mix(c,copper,heat*.85);
        c+=vec3(1.,.40,.13)*heat*(.13+.61*ribbon+.65*wave);
        c+=vec3(1.24,.91,.64)*hit*(rim*.88+smoothstep(.76,.98,key)*.25);
        c*=.66+.34*smoothstep(0.,.16,facing);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
}

export function createAlien(index=0) {
  const [shell,bulbs,claw,flame] = parts || (parts = model());
  const root = new THREE.Group(), bob = new THREE.Group(), head = new THREE.Group();
  root.name = 'Spark imp ' + index;
  root.add(bob);
  bob.add(head);
  const finish = lacquer();
  const light = new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const gaze={value:0};
  light.onBeforeCompile=shader=>{
    shader.uniforms.squint=gaze;
    shader.vertexShader='uniform float squint;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       if(position.z>.49 && position.y>-.13){
         transformed.y=position.y*(1.-squint)-.016*squint;
         transformed.z+=.005*squint;
       }`
    );
  };
  head.add(new THREE.Mesh(shell,finish),new THREE.Mesh(bulbs,light));
  const jet = new THREE.Mesh(flame, light);
  jet.position.y=-.584;
  bob.add(jet);
  const claws = [-1,1].map(side=>{
    const m=new THREE.Mesh(claw,finish);
    bob.add(m);
    return m;
  });
  const phase=index*2.39996, {sin,cos} = Math;
  function update(t, {wind=0,hit=0,move=0,dead=0}={}) {
    const beat=t*3.8+phase;
    const pop=sin(Math.PI*dead);
    bob.visible=dead<.999;
    if(!bob.visible) return;
    const size=(1-dead*dead)*(1+.29*pop);
    bob.position.set(.031*wind*sin(t*50),1.125+.078*sin(beat)+wind*.085+hit*.12+pop*.29,-.17*hit);
    const recoil=hit*sin(hit*6.28);
    bob.rotation.set(.16*move-.05*wind-.32*hit-.2*pop,dead*4.8+.1*recoil,.06*sin(beat*.73)+dead*1.4-.13*recoil);
    bob.scale.set(size*(1+.074*hit),size*(1-.125*hit),size);
    const curious=(1-wind)*(1-hit)*Math.pow(Math.max(0,cos(.41*beat)),4);
    head.rotation.set(-.31+.04*sin(beat+.5)+.078*wind,.035*sin(.71*beat)+.17*curious*sin(beat),.061*cos(beat)+.135*curious);
    head.scale.set(1+.072*wind,1-.044*wind,1+.036*wind);
    const pulse=.78+.22*sin(t*26);
    jet.scale.set(1+.28*wind,.84+.16*sin(beat*6)+.28*move+.48*wind,1+.28*wind);
    for(let i=0; i<2; i++) {
      const m=claws[i], side=i*2-1;
      m.position.set(side*(.763+.043*cos(beat)+.13*hit-.14*wind+.48*pop),
        -.151+.085*side*sin(beat+.4)+wind*.122+.12*pop,
        .16+.056*side*cos(beat)+.578*wind-.19*hit);
      m.rotation.set(-.24+.132*sin(beat+side)-.08*wind,-side*(.31+.39*wind),
        side*(.16+.19*sin(.95*beat)+.93*wind+dead*5));
      m.scale.set(side*(1+.23*wind),1+.23*wind,1+.23*wind);
    }
    const flash=Math.max(hit,Math.max(0,1-Math.abs(dead-.24)*4.1));
    finish.uniforms.reaction.value.set(pulse*wind*wind,flash,.78-1.48*hit);
    const blink=Math.pow(Math.max(0,cos(beat*.47+.91)),174);
    gaze.value=.84*blink*(1-wind)*(1-hit)+.21*wind+.29*hit;
    light.color.setRGB(1,1+.67*wind+.42*flash,1+wind*3+.31*flash);
  }
  update(0);
  return {root,update};
}
