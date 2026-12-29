import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// The twelve lights leave the dial and become the teeth around the bow.
export function createKey(scene,end){
 const key=new T.Group();scene.add(key);
 const amber=new T.MeshStandardMaterial({color:0xffc034,emissive:0xb45100,roughness:.23,metalness:.42});
 const parts=[new T.TorusGeometry(.63,.108,8,40).translate(0,.76,0),
  new T.TorusGeometry(.39,.046,6,36).translate(0,.76,0),
  new T.CylinderGeometry(.103,.123,1.66,10).translate(0,-.68,0)];
 for(const [x,y,w,h] of [[0,-.11,.45,.135],[.205,-1.36,.54,.187],[.14,-1,.39,.15],[.42,-1.25,.14,.2]])
  parts.push(new T.BoxGeometry(w,h,.165).translate(x,y,0));
 const metal=new T.Mesh(mergeGeometries(parts),amber);key.add(metal);
 for(const part of parts)part.dispose();
 const center=new T.Mesh(new T.OctahedronGeometry(.29),new T.MeshBasicMaterial({color:0x8cffff}));
 center.position.y=.76;center.scale.y=1.3;key.add(center);
 const gems=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xedffff}),12);
 gems.frustumCulled=false;key.add(gems);
 const temp=new T.Object3D(),{smoothstep:s}=T.MathUtils;
 return (t,reduced)=>{
  key.visible=t>0&&t<1.69;
  if(!key.visible)return;
  const turn=s(t,.86,1.62);
  key.position.set(end.x,end.y+1.32-turn*1.32,end.z-3.88-1.56*turn);
  key.rotation.z=.92+(reduced?0:turn*1.57);
  const form=s(t,.19,.66)*(1-s(t,1.13,1.68));
  center.rotation.y=reduced?0:t*4;
  metal.scale.setScalar(form);center.scale.set(form,1.25*form,form);
  center.position.y=form*.76;
  for(let i=0;i<12;i++){
   const f=reduced?1:s(t,.035*i,.31+.035*i);
   const a=(i/6)*Math.PI+(reduced?0:1-f);
   const r=.635*form+3.25*(1-f),size=(1-s(t,1.13,1.68))*(1.7-f);
   temp.position.set(r*Math.sin(a),r*Math.cos(a)+.76*form,.09);
   temp.rotation.z=-a;temp.scale.set(.061*size,.101*size,.064*size);temp.updateMatrix();
   gems.setMatrixAt(i,temp.matrix)
  }
  gems.instanceMatrix.needsUpdate=true
 }
}
