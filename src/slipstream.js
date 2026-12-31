import * as T from 'three'

const {max,min,hypot,exp}=Math
const smooth=T.MathUtils.smoothstep
const capacity=72, lifetime=.47

// Save both tips after skeletal animation, in world coordinates. Turning
// the character then leaves the previous part of each wake hanging in air.
export function createSlipstream(scene,packRoot){
  const history=Array.from({length:capacity},()=>({
    tips:[new T.Vector3(),new T.Vector3()],time:0,power:0,boost:0
  }))
  let head=0,length=0,power=0,boost=0
  const geometry=new T.BufferGeometry()
  function stream(name,size){
    const a=new T.BufferAttribute(new Float32Array(4*capacity*size),size)
    a.setUsage(T.DynamicDrawUsage)
    geometry.setAttribute(name,a)
    return a
  }
  const center=stream('position',3),direction=stream('heading',3),life=stream('wake',4)
  const indices=[]
  for(let i=0;i<capacity-1;i++){
    for(const j of [4*i,4*i+2])indices.push(j,j+1,j+4,j+1,j+5,j+4)
  }
  geometry.setIndex(indices)
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{clock:{value:0}},
    vertexShader:`
      attribute vec3 heading;
      attribute vec4 wake;
      varying vec4 plume;
      void main(){
        plume=wake;
        vec4 point=modelViewMatrix*vec4(position,1.);
        vec3 tangent=mat3(modelViewMatrix)*heading;
        // Perpendicular to the projected path even when flying toward
        // the camera. Extrusion in view space preserves perspective.
        vec2 projected=tangent.xy*point.z-point.xy*tangent.z;
        vec2 normal2=vec2(-projected.y,projected.x);
        normal2*=inversesqrt(max(dot(normal2,normal2),.000001));
        float extent=(.068+.046*wake.w)*(.42+.58*wake.z);
        float taper=(1.-wake.y)*(.76+.38*smoothstep(.0,.19,wake.y));
        point.xy+=normal2*(extent*taper*wake.x);
        gl_Position=projectionMatrix*point;
      }`,
    fragmentShader:`
      varying vec4 plume;
      uniform float clock;
      void main(){
        float side=abs(plume.x),age=plume.y,thrust=plume.z,boost=plume.w;
        float edge=max(.028,fwidth(side)*.54);
        float core=1.-smoothstep(.12-edge,.23+edge,side);
        float glow=1.-smoothstep(.07,.94,side);
        float sheen=1.-smoothstep(.015,.1+edge,abs(side-.62));
        float glint=pow(.5+.5*cos(11.*age-8.*clock),8.)*boost;
        vec3 col=mix(vec3(.018,.53,1.),vec3(.08,1.,1.),glow);
        col=mix(col,vec3(.92,1.,1.),core*(1.-.45*age));
        col+=glint*vec3(.32,.2,.14);
        float opacity=thrust*(1.-smoothstep(.02,1.,age))*(.73+.22*boost);
        float ink=.57*core+.49*glow+.29*sheen*boost;
        gl_FragColor=vec4(col,opacity*min(1.,ink));
        #include <colorspace_fragment>
      }`
  })
  const wake=new T.Mesh(geometry,material)
  wake.name='EVO • Wingtip vapor'
  wake.frustumCulled=false
  wake.visible=false
  scene.add(wake)

  const tangent=new T.Vector3(),point=new T.Vector3()
  function sample(i){return history[(head+capacity-i)%capacity]}
  function reset(){
    wake.visible=false
    length=power=boost=0
  }
  return function tick(t,dt,state,reduced){
    const p=state.player
    if(reduced||state.done||(!p.jetpack&&!state.rush)||!packRoot.visible){reset();return}
    if(length&&(t<sample(0).time||t-sample(0).time>.16))reset()
    const speed=hypot(p.vx,p.vz,p.vy)
    const target=smooth(speed,3.4,9.2)
    const step=1-exp(-min(.1,max(0,dt))*17)
    power+=(target-power)*step
    boost+=((p.boost>0?1:0)-boost)*step
    if(power<.01&&target===0&&(!length||sample(0).power<.01)){
      // Stop emitting when hovering. The old trail still dissipates.
      power=0
      if(!length)return
    }
    if(!length||sample(0).time<t){
      head=(head+1)%capacity
      length=min(capacity,length+1)
    }
    const row=sample(0)
    row.time=t;row.power=power;row.boost=boost
    // Outer ends of the upper gold foils, including their sweep in Z.
    for(let j=0;j<2;j++)packRoot.localToWorld(row.tips[j].set(j?.838:-.838,.434,-.254))
    if(length>1&&row.tips[0].distanceToSquared(sample(1).tips[0])>25)length=1
    while(length>1&&t-sample(length-1).time>lifetime)length--
    if(length<2){wake.visible=false;return}
    let alive=false
    for(let i=0;i<length;i++){
      const current=sample(i),prev=sample(max(0,i-1)),next=sample(min(length-1,i+1))
      const age=min(1,(t-current.time)/(lifetime*(.79+.21*current.boost)))
      const strength=i===length-1?0:current.power
      if(strength>.01&&age<1)alive=true
      for(let wing=0;wing<2;wing++){
        const a=prev.tips[wing],b=current.tips[wing],c=next.tips[wing]
        tangent.subVectors(c,a)
        point.copy(b)
        if(i>0&&i<length-1)point.multiplyScalar(.62).addScaledVector(a,.19).addScaledVector(c,.19)
        for(let k=0;k<2;k++){
          const index=i*4+wing*2+k
          center.setXYZ(index,point.x,point.y,point.z)
          direction.setXYZ(index,tangent.x,tangent.y,tangent.z)
          life.setXYZW(index,k?1:-1,age,strength,current.boost)
        }
      }
    }
    if(!alive&&power===0){reset();return}
    wake.visible=alive
    material.uniforms.clock.value=t
    geometry.setDrawRange(0,12*(length-1))
    center.needsUpdate=direction.needsUpdate=life.needsUpdate=true
  }
}
