import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Skybreak's far lighthouse. Each of the six gates wakes one pair of
// flight feathers, from the base of the crown outward to the wingtips.
export function createBeacon(scene){
  const root=new T.Group()
  root.name='The Dawn Beacon'
  root.position.z=-111
  scene.add(root)
  const brass=0xffac29,gold=0xffdf78,pearl=0xe6f1ff,steel=0x536998
  const night=0x172347,deep=0x16203c,blue=0x4afaff,ice=0xc6ffff
  const pieces=[]
  function add(g,c,charge=0){
    if(g.index)g=g.toNonIndexed()
    g.deleteAttribute('uv')
    const col=new T.Color(c),a=new Float32Array(g.attributes.position.count*4)
    for(let i=0;i<a.length;i+=4){
      a[i]=col.r;a[i+1]=col.g;a[i+2]=col.b;a[i+3]=charge
    }
    g.setAttribute('tint',new T.BufferAttribute(a,4))
    pieces.push(g)
  }
  function band(y,b,h,r,c,q=0,x=0,z=0){
    add(new T.CylinderGeometry(r,b,h,16).translate(x,y+h/2,z),c,q)
  }
  const base=[
    [-9,.15,7,1.5,steel],[-2,1.48,.8,1.9,brass],[-1.2,1.9,5.8,2.24,night],
    [4.6,2.24,2.1,3.7,pearl],[6.7,3.7,.42,3.91,brass],[7.12,3.92,1.13,4.2,deep],
    [8.25,4.25,.32,4.24,blue,1],[8.57,4.24,1.1,3.5,steel],[9.67,3.5,.4,3.5,gold],
    [10.07,3.5,.72,2.61,night],[10.79,2.6,.3,2.67,blue,2],
    [11.09,2.67,.48,3.14,brass],[11.57,3.14,.38,3.12,pearl],
    [11.95,3.12,.57,2.43,deep],[12.52,2.43,.13,2.41,gold],[12.65,2.41,.05,1.6,steel],
    [12.7,1.63,.22,1.75,blue,7],[12.92,1.75,.18,1.38,gold]
  ]
  for(const row of base)band(...row)
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4
    add(new T.OctahedronGeometry().scale(.38,4,.45).translate(0,1.48,1.91).rotateY(a),pearl)
    add(new T.OctahedronGeometry().scale(.25,1.5,.3).translate(0,7.52,3.85).rotateY(a),gold)
  }
  add(new T.OctahedronGeometry().scale(1.43,2.2,1.43).rotateY(.28).translate(0,14.56,0),ice,7)
  for(const s of [-1,1]){
    function fin(points,thick,c,q=0,z=0){
      const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(s*x,y)))
      const g=new T.ExtrudeGeometry(shape,{depth:thick,bevelThickness:.08,bevelSize:.05,bevelSegments:1})
      const p=g.attributes.position
      for(let j=0;j<p.count;j++)p.setZ(j,p.getZ(j)-thick*.5+z-.18*Math.abs(p.getX(j)))
      g.computeVertexNormals();add(g,c,q)
    }
    fin([[1,8],[6,10],[10,16],[8,20],[5.4,14],[2.1,12]],1.72,night)
    fin([[1.7,9],[5.6,11.1],[9.6,17],[7,10.8],[3.6,8.4]],1.91,brass)
    // Three layered, swept blades and gold spine on each side.
    for(let k=0;k<3;k++){
      const x=6.1+k*2.2,y=14.3-k*1.24,tip=8.15+k*3.35,top=28.5-k*3.25
      fin([[x-1,y-1],[x-.85,y+2],[tip,top],[tip+.98,top-5],[x+1.45,y+1]],1.52,pearl)
      fin([[x-.82,y+.4],[tip,top],[tip+.1,top-2.1],[x-.35,y+.28]],1.68,brass)
      fin([[x-.47,y],[tip+.06,top-2.6],[tip+.54,top-5.2],[x+.97,y+1]],1.74,steel)
      fin([[x-.35,y+.33],[tip+.1,top-3.15],[tip+.31,top-5.1],[x+.37,y+1.85]],1.95,blue,6-k)
      fin([[x-1.23,y+1.5],[x+.33,y+3.7],[x+1.49,y+2.2],[x-.55,y-1.13]],2.03,night)
      fin([[x-1.15,y+1.6],[x+.33,y+3.7],[x+.74,y+3.13],[x-.87,y+1.04]],2.17,gold)
      add(new T.OctahedronGeometry().scale(.59,1.25,.48).translate(s*x,y+1.59,1.25-.18*x),ice,3-k)
    }
    fin([[1.75,11.6],[3,11.2],[4.2,17.6],[3.1,16.35]],1.1,gold)
    fin([[2.25,11.8],[3.05,12],[3.91,16.75],[3.2,15.9]],1.26,blue,7)
  }
  const uniforms={stage:{value:0},ignite:{value:0},flash:{value:0}}
  const geo=mergeGeometries(pieces)
  pieces.forEach(g=>g.dispose())
  const structure=new T.Mesh(geo,new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      attribute vec4 tint;
      varying vec4 shade;
      varying vec3 N;
      varying float depth;
      void main(){
        N=normalMatrix*normal;
        shade=tint;
        vec4 p=modelViewMatrix*vec4(position,1.);
        depth=-p.z;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform float stage,ignite,flash;
      varying vec4 shade;
      varying vec3 N;
      varying float depth;
      void main(){
        vec3 n=normalize(N);
        vec3 c=shade.rgb*(.53+.44*dot(n,normalize(vec3(.58,.86,.64))));
        c+=vec3(.34,.41,.55)*pow(max(0.,dot(n,normalize(vec3(.2,.61,.7)))),14.);
        c+=vec3(.04,.075,.12)*pow(1.-abs(n.z),2.);
        if(shade.a>.5){
          float lit=max(step(shade.a,stage),ignite);
          vec3 off=vec3(.007,.022,.068)+.037*max(n.y,0.);
          c=mix(off,shade.rgb*(.78+.51*n.y+.76*flash+.45*ignite),lit);
        }
        c=mix(c,vec3(.44,.796,1.),.83*smoothstep(32.,164.,depth));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }))
  root.add(structure)
  const rays=new T.Group()
  root.add(rays)
  function ray(x,y,dx,r,color,opacity){
    const geo=new T.CylinderGeometry(r*2,r,40,10,1,true)
    geo.translate(0,20,0);geo.rotateZ(-dx)
    const core=r<.5
    const m=new T.Mesh(geo,new T.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,blending:core?T.NormalBlending:T.AdditiveBlending}))
    m.renderOrder=core?1:0
    m.position.set(x,y,-.1)
    m.userData.light=opacity
    rays.add(m)
  }
  for(const s of [-1,1]){
    ray(0,14,s*.48,.25,0xffbe26,.82)
    ray(0,14,s*.48,.84,0xffaf15,.23)
    ray(s*3.9,17,s*.215,.26,blue,.81)
    ray(s*3.9,17,s*.215,.73,blue,.36)
    ray(s*3.9,17,s*.32,.07,gold,.9)
  }
  ray(0,14,0,.29,blue,.76)
  ray(0,14,0,1.17,blue,.26)
  const spray=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xffffff,fog:false}),216)
  spray.frustumCulled=false
  root.add(spray)
  const obj=new T.Object3D(),color=new T.Color()
  const burst=[[-4.4,21,.11],[4.7,22,.29],[-5.3,24,.72],[4,19,1.05],[-3.5,20,1.43],[4.6,21.5,1.77]]
  for(let i=0;i<216;i++)spray.setColorAt(i,color.setHex([gold,blue,0xffffff,0xff8b16,0xffeb61][i%5]))
  let passed=0,stamp=-10
  return (time,state,winTime=0)=>{
    const stage=state.passed||0
    if(stage>passed)stamp=time
    passed=stage
    const light=T.MathUtils.smoothstep(winTime,0,.36)
    uniforms.stage.value=stage
    uniforms.flash.value=Math.exp(-4*(time-stamp))
    uniforms.ignite.value=light
    rays.visible=light>0
    spray.visible=winTime>0&&winTime<3.05
    if(rays.visible){
      rays.scale.y=.28+.72*light
      rays.position.y=14*(1-rays.scale.y)
      rays.children.forEach((m,i)=>m.material.opacity=m.userData.light*light*(.88+.12*Math.sin(time*8+i)))
    }
    if(!spray.visible)return
    spray.count=0
    for(const [x,y,start] of burst){
      const u=(winTime-start)/1.23
      if(u<0||u>1)continue
      for(let j=0;j<36;j++){
        const a=j*2.4+start,r=(2.4+1.3*Math.sin(j*34))*(1-(1-u)**3)
        const size=.105*(1-u*u)
        obj.position.set(x+r*Math.cos(a),y+r*Math.sin(a)-2.4*u*u,1.64+Math.sin(j*7)*r*.54)
        obj.scale.set(size*2.5,size,size)
        obj.rotation.z=a
        obj.updateMatrix()
        spray.setMatrixAt(spray.count++,obj.matrix)
      }
    }
    spray.instanceMatrix.needsUpdate=true
  }
}
