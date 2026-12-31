// Ground waypoints, the launch pad and six flight lines are authored
// separately. A player can leave after eight pickups or follow the trail.
export const stages=[
 {name:'Spark Island',grass:[0x159776,0xaade4a],sky:[0x184cc0,0xc9f0ff],leaf:0xf74350},
 {name:'Coral Run',grass:[0x007e80,0x55ebc6],sky:[0x075baf,0xffcaac],leaf:0xff657c,
  pad:[-3,-6],line:[-3,2,8,7,-1,-6],rise:[12,14,18,18,15,16],
  path:[[2,17],[7,15],[11,11],[16,7],[18,1],[15,-5],[11,-8],[6,-8],[4,-13],[9,-17],[3,-20],[-4,-19],[-10,-16],[-15,-11],[-19,-4],[-18,3],[-14,9],[-8,10],[-6,3]]},
 {name:'Frost Harbor',grass:[0x478bc3,0xe5fffc],sky:[0x3c56bd,0xbdeaff],leaf:0x85dfff,
  pad:[4,-7],line:[4,8,0,-8,-7,2],rise:[14,17,13,12,16,19],
  path:[[-2,17],[-6,14],[-9,10],[-8,5],[-4,1],[1,1],[6,4],[10,1],[15,6],[18,0],[16,-7],[12,-13],[6,-18],[0,-16],[-7,-19],[-13,-14],[-17,-9],[-18,-3],[-11,-4]]},
 {name:'Ember Ridge',grass:[0x812956,0xf09950],sky:[0x56256f,0xffab68],leaf:0xff8817,
  pad:[-5,-7],line:[-5,-9,-4,4,9,4],rise:[13,18,19,14,12,18],
  path:[[0,17],[3,12],[1,7],[-4,6],[-10,8],[-14,4],[-12,-2],[-10,-7],[-16,-10],[-10,-16],[-4,-19],[3,-16],[10,-16],[15,-12],[20,-5],[18,3],[13,7],[9,3],[6,-4]]},
 {name:'Jade Falls',grass:[0x116355,0x5ee292],sky:[0x0068a1,0xa6ffe7],leaf:0x22bf83,
  pad:[1,-5],line:[1,-6,-10,-2,8,10],rise:[15,18,14,16,21,18],
  path:[[-4,19],[-9,16],[-14,12],[-18,6],[-16,0],[-10,-1],[-5,2],[0,2],[6,7],[13,10],[17,5],[19,-1],[15,-8],[11,-14],[5,-18],[-2,-20],[-9,-17],[-14,-12],[-9,-8]]},
 {name:'Sunspire',grass:[0xb26326,0xf8de73],sky:[0x2966be,0xffdf91],leaf:0xe64e36,
  pad:[5,-6],line:[5,-2,5,10,2,-7],rise:[11,15,20,15,12,17],
  path:[[3,18],[8,16],[13,12],[15,6],[10,3],[4,5],[0,1],[-2,-5],[-9,-3],[-13,2],[-10,9],[-16,10],[-20,3],[-18,-5],[-12,-12],[-6,-18],[2,-20],[9,-15],[13,-9]]},
 {name:'Moonlit Grove',grass:[0x293574,0x9c83e6],sky:[0x0d124a,0x948cfa],leaf:0xdd80ff,
  pad:[-4,-6],line:[-4,4,10,1,-9,-3],rise:[15,20,14,11,16,21],
  path:[[0,17],[-5,13],[-3,8],[3,7],[8,10],[12,6],[8,0],[2,-4],[6,-9],[12,-8],[17,-3],[20,-9],[13,-16],[6,-20],[-2,-17],[-10,-15],[-17,-9],[-18,0],[-11,5]]},
 {name:'Prism Peaks',grass:[0x4c3396,0xee94c3],sky:[0x4a23c0,0xffb9eb],leaf:0xff73d4,
  pad:[3,-8],line:[3,10,3,-7,2,-5],rise:[12,17,21,16,12,17],
  path:[[-2,17],[3,13],[9,15],[14,11],[17,4],[12,0],[6,0],[0,-2],[-6,1],[-10,6],[-15,9],[-20,4],[-17,-3],[-13,-10],[-7,-15],[0,-19],[7,-18],[13,-13],[11,-7]]},
 {name:'Cloud Garden',grass:[0x459d8e,0xd6f7ac],sky:[0x3574ce,0xffedf8],leaf:0xffa6c9,
  pad:[-2,-4],line:[-2,-10,-3,7,1,10],rise:[14,12,19,18,13,19],
  path:[[4,19],[9,16],[12,11],[9,6],[4,4],[1,0],[5,-4],[9,-8],[14,-5],[19,-9],[12,-16],[5,-20],[-2,-18],[-9,-17],[-15,-12],[-20,-6],[-18,1],[-11,6],[-6,2]]},
 {name:'Thunder Reef',grass:[0x173762,0x49b0cb],sky:[0x10103c,0x726bba],leaf:0x797dff,
  pad:[-6,-6],line:[-6,4,-4,-10,-1,10],rise:[14,18,12,17,21,18],
  path:[[-3,18],[-8,15],[-7,10],[-2,7],[-5,3],[-11,5],[-16,1],[-14,-6],[-17,-12],[-9,-16],[-3,-20],[4,-15],[12,-16],[17,-10],[19,-3],[16,4],[10,7],[6,2],[4,-5]]},
 {name:'Aurora Vale',grass:[0x283878,0x55deb0],sky:[0x141452,0x62e6d1],leaf:0x51eabd,
  pad:[6,-5],line:[6,-4,-10,1,9,-1],rise:[12,17,20,13,19,15],
  path:[[0,16],[-5,12],[-10,11],[-12,5],[-6,2],[0,4],[6,7],[11,2],[16,7],[21,1],[17,-6],[12,-14],[5,-17],[-1,-21],[-9,-18],[-14,-12],[-20,-7],[-14,-3],[-7,-5]]},
 {name:'Astral Crown',grass:[0x251a53,0x8851ae],sky:[0x090a2b,0x8d58cf],leaf:0xffaf37,
  pad:[0,-7],line:[0,-10,0,10,-1,6],rise:[16,12,19,13,21,15],
  path:[[3,17],[-2,13],[-9,14],[-14,9],[-10,3],[-4,4],[1,1],[-5,-3],[-12,-2],[-18,-6],[-13,-13],[-6,-18],[1,-15],[7,-20],[13,-15],[18,-9],[17,-2],[13,5],[7,8]]}
];

function clearance(x,z,[a,b],[c,d]){
 const u=c-a,v=d-b,t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v)));
 return Math.hypot(x-a-u*t,z-b-v*t)
}

// Keep rocks and trees out of both the full trail and the shortcut to
// the launch pad. The seed fixes the scenery across retries and saves.
export function scenery(index,spawn){
 const {path,pad}=stages[index],points=[spawn,...path,pad],props=[];
 const segments=points.slice(1).map((p,i)=>[points[i],p]);
 segments.push([path[7],pad]);
 let seed=41123+index*729;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const main=['','tree','crystal','spire','tree','spire','tree','crystal','tree','spire','crystal','spire'][index];
 const enemies=[1,4,7,10,12,15,17].map((i,k)=>{
  const [x,z]=path[i],a=index*1.15+k*2.5;
  return [x+Math.sin(a)*2.8,z+Math.cos(a)*2.8]
 });
 for(let i=0;i<550&&props.length<19;i++){
  const angle=random()*2*Math.PI,rad=23*Math.sqrt(random()),r=1.16+random()*.68;
  const x=rad*Math.sin(angle),z=rad*Math.cos(angle);
  const rampX=path[0][0]>0?-x:x;
  if(rampX>1&&z>13&&z<21)continue;
  if(Math.hypot(x,z-21)<5||segments.some(([a,b])=>clearance(x,z,a,b)<r+1.86)||
    enemies.some(([a,b])=>Math.hypot(x-a,z-b)<r+.83)||props.some(p=>Math.hypot(x-p.x,z-p.z)<r+p.r+1.38))continue;
  const type=props.length%2?['crystal','tree','spire'][i%3]:main;
  props.push({x,z,r,type})
 }
 return {props,enemies}
}
