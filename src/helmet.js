export function helmetOn({player,rush,done}){
 return !done&&!!(rush||player.jetpack||player.jetJump)
}

// Construct the flight shell in the same bind units as the face, using
// the armor's batched color and outline passes. Front is +Z.
export function createHelmet({chest,node,shell,pipe,box,ball,pearl,gloss,flat,accent}){
 const helm=node(chest);
 helm.name='Flight helmet';
 const dark=0x080e22,steel=0x7085aa,china=0xdfeeff,gold=0xffad30,light=0x36faff;
 const seam=(coords,r)=>pipe(helm,coords,r,light,flat,12,accent);
 // Under-shell and swept chin guard.
 shell(helm,[[-10,89,85,2],[16,134,132],[76,166,165],[178,179,162],
  [255,154,153],[317,104,112],[346,34,55]],dark,gloss,28);
 shell(helm,[[-3,87,86,16],[18,125,147,18],[58,155,164,11],[115,175,165,1]],
  0xc4d8ff,pearl,24,0,(p,i,u,v)=>{if(i===3)p[1]-=v>0?44*v:20*(-v)});
 // Deep blue wraparound lens. The upper and lower rims meet at the temples.
 const lens=[[59,152,165,14],[75,165,175,13],[127,181,182,10],[183,185,177,6],[223,177,158,4]];
 shell(helm,lens,0x082553,gloss,40,0,(p,i,u,v)=>{
  p[1]+=i<2?46*u*u:i===4?-31*u*u:0;
  if(v>0)p[2]+=9*v*v*v
 });
 shell(helm,[[191,184,176,2],[226,183,178,-4],[285,157,158,-9],
  [335,118,122,-15],[361,65,80,-15],[371,25,44,-17]],
  0xffffff,pearl,32,0,(p,i,u,v)=>{
   if(i===0)p[1]+=v>0?22*v:7;
   if(i===1)p[1]+=v>0?13*v:0
  });
 // Split central racing stripe, wrapped over the crown to the rear exhaust.
 const spine=[[0,218,190],[0,287,157],[0,346,104],[0,378,12],[0,370,-84],[0,324,-159],[0,241,-192]];
 pipe(helm,spine,24,dark,gloss,28);
 seam(spine.map(([x,y,z])=>[x,y+18*Math.sin((y-218)*.009),z+19*Math.sign(z)]),9);
 for(const side of [-1,1]){
  const path=pts=>pts.map(([x,y,z])=>[side*x,y,z]);
  // Gold brow above the luminous slit in the smoked faceplate.
  pipe(helm,path([[0,210,194],[69,216,177],[136,213,133],[183,183,47]]),9,gold,gloss,15);
  seam(path([[8,151,203],[69,162,187],[124,174,143],[154,177,106]]),8.5);
  pipe(helm,path([[12,70,188],[74,89,168],[136,118,115],[155,133,84]]),9,china,gloss,13);
  // Ceramic ear cups with a recessed illuminated turbine.
  for(const [x,r,w,col,kind,role] of [[170,74,30,dark,gloss],[187,64,25,steel,gloss],
   [203,51,15,dark,gloss],[214,40,9,light,flat,accent],[222,27,6,dark,gloss],[227,13,5,china,flat]]){
   ball(helm,[x*side,147,0],[w,r,r],col,kind,16,role)
  }
  // Swept fins frame the rear even when the camera looks down from above.
  shell(helm,[[139,19,36,-58,156*side],[188,37,98,-82,163*side],
   [244,27,88,-126,164*side],[304,4,7,-212,157*side]],china,pearl,10);
  pipe(helm,path([[179,155,-67],[194,205,-115],[181,251,-164],[158,296,-208]]),9,china,gloss,11);
  seam(path([[146,158,-102],[135,209,-165],[150,261,-199],[158,294,-211]]),7);
  // Rear chevrons are raised on a dark collar, below the nacre crown.
  const ridge=path([[0,114,-191],[67,136,-178],[129,173,-137],[170,191,-83]]);
  pipe(helm,ridge,21,dark,gloss,12);
  seam(ridge.map(([x,y,z])=>[x*1.05,y,z-17]),11);
  pipe(helm,path([[20,236,-196],[72,254,-176],[115,287,-134],[132,305,-86]]),10,china,gloss,13);
  for(let i=0;i<3;i++)box(helm,[side*(52+i*24),77+i*10,-159+i*12],[14,30,16],4,steel,gloss,[0,-side*.52,-side*.26])
 }
 for(const [z,w,color,kind,role] of [[-190,60,gold,gloss],[-203,44,dark,gloss],[-215,25,light,flat,accent]]){
  box(helm,[0,172,z],[w,w,17],4,color,kind,[0,0,Math.PI*.25],role)
 }
 box(helm,[0,43,165],[82,38,35],9,dark,gloss);
 for(let i=-1;i<=1;i++)box(helm,[i*20,46,184],[9,17,4],2,steel,gloss);
 return helm
}
