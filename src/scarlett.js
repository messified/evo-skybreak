import * as T from 'three'

// Scarlett shares the animation rig, hands, charge plates and sword grips.
// Only her head is exchanged. Her regalia ride in the original joint batches.
export function createScarlett({
  chest,pelvis,limbs,node,add,ball,pipe,shell,sticker,oval,
  paint,gloss,fire,flat,flesh,enamel,frame,roots,browTint,complexion,regalia,gemstone,iris
}){
  const head=node(null,0,281,8),hair=node(head,0,153,0)
  const eyes=node(head,0,111,0),lids=node(head),mouth=node(head,0,43,0)
  head.name='Scarlett'
  const gold=0xffb62f,sun=0xffe28b,crimson=0xd01833,velvet=0x54102b
  const skin=0xffbe8e,ink=0x210d25,light=0xff4162
  const face=[[0,9,13,56],[10,44,71,36],[30,87,103,19],[61,126,125,6],
    [97,145,135,1],[133,151,139],[187,155,140],[240,150,132],[303,110,99],[346,12,16]]
  shell(head,face,skin,flesh,40)
  // Faceted gems share the selected light color across the entire suit.
  function ruby(o,x,y,z,w,h,d,sign=1){
    const corners=[[0,1],[.84,.27],[1,-.08],[0,-1],[-1,-.08],[-.84,.27]]
    const pos=[]
    function vertex(p,s,k){return [x+p[0]*s*w,y+p[1]*s*h,z+sign*k*d]}
    function facet(a,b,c){pos.push(...a,...(sign>0?c:b),...(sign>0?b:c))}
    corners.forEach((p,i)=>{
      const q=corners[(i+1)%corners.length]
      const a=vertex(p,1,0),b=vertex(q,1,0),c=vertex(q,.52,1),e=vertex(p,.52,1)
      facet(a,b,c);facet(a,c,e);facet(e,c,[x,y,z+d*1.08*sign])
    })
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.computeVertexNormals()
    add(o,g,light,enamel,gemstone)
  }
  for(const s of [-1,1]){
    ball(head,[s*148,95,0],[34,42,26],skin,flesh)
    ball(head,[s*159,96,16],[15,22,12],0xdb795d,paint,10,complexion)
    const eye=(shape,z,c)=>sticker(eyes,s,shape,z,c,111,0,face)
    // Raised outer lashes, a dark upper iris and reflected light below.
    eye([[15,114],[26,137],[45,151],[73,155],[94,149],[108,140],[124,147],
      [110,128],[102,100],[88,80],[68,71],[43,73],[25,83],[17,99]],6,ink)
    eye([[19,109],[32,132],[50,142],[74,144],[93,136],[101,124],
      [96,100],[83,83],[66,76],[44,77],[30,85],[22,97]],10,0xfffaff)
    const lid=x=>143-Math.pow(x-62,2)*.0105
    sticker(eyes,s,oval(57,111,32,35,lid),16,0x04152d,111,iris,face)
    eye([[88,142],[106,133],[118,137],[105,123]],9,ink)
    pipe(lids,[[20*s,112,148],[55*s,102,137],[90*s,109,118],[110*s,119,102]],4,ink,flat,9)
    sticker(head,s,[[19,151],[43,161],[81,176],[108,172],[86,185],[60,183],[30,166]],
      8,0x60142a,0,browTint,face)
    // An optional lighter frame follows the wider eyes.
    const contour=[[14,124],[28,151],[82,157],[130,151],[138,132],[125,89],
      [96,71],[47,69],[26,82],[14,124]]
    const glass=(x,y)=>177-.0036*x*x-.001*(y-114)**2
    pipe(head,contour.map(([x,y])=>[s*x,y,glass(x,y)]),5,ink,enamel,32,frame)
    pipe(head,[[s*135,142,107],[s*152,133,65],[s*162,122,0]],6,ink,enamel,7,frame)
    ball(head,[s*128,150,112],[5,2,4],0xffffff,flat,8,frame)
    // Teardrop ear cuffs with a rose inset.
    ball(head,[s*163,70,49],[16,16,12],gold,enamel)
    add(head,new T.OctahedronGeometry(1).scale(13,25,12).translate(s*164,42,51),sun,enamel)
    ruby(head,s*164,42,58,9,18,10)
  }
  pipe(head,[[-17,115,176],[0,120,180],[17,115,176]],7,ink,enamel,5,frame)
  ball(head,[0,82,134],[5,8,9],0xf79a72,flesh)
  pipe(mouth,[[-26,5,128],[-15,-1,130],[0,-4,131],[15,-1,130],[26,6,128]],3.1,0x531225,flat,12)
  pipe(mouth,[[-9,-9,128],[0,-10,129],[9,-9,128]],1.7,0xffd4ac,flat,6,complexion)

  // Loft a fluted lock over a curved spine. Each knot controls width and
  // depth independently. The last channel sets how far its tip can sway.
  function lock(knots,sway=0,normal=[0,0,1]){
    const curve=new T.CatmullRomCurve3(knots.map(([x,y,z])=>new T.Vector3(x,y-153,z)))
    const front=new T.Vector3(...normal)
    const sides=knots.some(k=>k[3]>40)?20:12,steps=(knots.length-1)*5
    const ps=[],uv=[],ii=[],tangents=[]
    function profile(t,axis){
      const k=t*(knots.length-1),i=Math.min(knots.length-2,Math.floor(k)),u=k-i
      const a=knots[Math.max(0,i-1)][axis],b=knots[i][axis]
      const c=knots[i+1][axis],d=knots[Math.min(knots.length-1,i+2)][axis]
      return Math.max(.6,b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a))))
    }
    for(let j=0;j<=steps;j++){
      const t=j/steps,p=curve.getPoint(t),axis=curve.getTangent(t)
      const width=profile(t,3),depth=profile(t,4)
      const side=axis.clone().cross(front).normalize()
      const outward=side.clone().cross(axis).normalize()
      for(let k=0;k<=sides;k++){
        const angle=k*Math.PI*2/sides,index=j*(sides+1)+k
        const radius=1+.025*Math.cos(angle*4+.8*t)
        const q=p.clone().addScaledVector(side,Math.sin(angle)*width*radius)
          .addScaledVector(outward,Math.cos(angle)*depth*radius)
        ps.push(q.x,q.y,q.z);uv.push(4*k/sides+.14*t,t)
        tangents.push(axis.x,axis.y,axis.z)
        if(k&&j)ii.push(index-sides-2,index-sides-1,index-1,index-1,index-sides-1,index)
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(ps,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setAttribute('strandAxis',new T.Float32BufferAttribute(tangents,3))
    g.setIndex(ii);g.computeVertexNormals()
    // Weld the normals at the wrap without breaking the strand coordinates.
    const normals=g.attributes.normal,v=new T.Vector3(),other=v.clone()
    for(let j=0;j<=steps;j++){
      const a=j*(sides+1),b=a+sides
      v.fromBufferAttribute(normals,a).add(other.fromBufferAttribute(normals,b)).normalize()
      normals.setXYZ(a,v.x,v.y,v.z);normals.setXYZ(b,v.x,v.y,v.z)
    }
    const offset=128+Math.round(123*Math.sin(knots.at(-1)[0]*.021))
    add(hair,g,(offset<<16)|(Math.round(sway*255)<<8),fire)
  }
  ball(hair,[0,70,-45],[180,157,161],0x991533,paint,22,roots)
  ball(hair,[0,5,-72],[169,139,121],0x76112c,paint,18,roots)
  // Sweep the crown up to an off-center clasp. The parted fringe sits
  // behind the tiara and clears the eyes even when the head banks.
  for(const s of [-1,1]){
    lock([[13,327,27,63,52],[95*s,301,58,73,68],[151*s,235,55,49,62],
      [165*s,146,32,41,45],[142*s,50,1,16,22],[122*s,29,-28,1,1]],.07)
    lock([[17,322,33,30,32],[62*s,295,103,63,48],[119*s,240,108,41,36],
      [132*s,190,101,21,15],[114*s,159,112,1,1]],.015)
    lock([[145*s,215,69,37,27],[151*s,158,80,28,23],[141*s,88,84,19,16],
      [131*s,42,108,13,13],[150*s,14,95,1,1]],.18)
    lock([[162*s,217,8,29,41],[174*s,171,-31,32,49],[170*s,76,-56,35,46],
      [130*s,9,-85,25,30],[104*s,8,-123,1,1]],.19)
    lock([[147*s,126,-21,34,35],[152*s,161,-102,44,52],[110*s,245,-143,57,58],
      [68,299,-132,15,28]],0,[0,0,-1])
  }
  // Layered side part with tapered, overlapping tips. Each wide lock
  // starts under the next so there is no exposed cut in the fringe.
  lock([[-133,221,26,13,11],[-93,291,72,61,65],[9,333,59,50,58],
    [80,298,94,25,29],[117,253,95,1,1]])
  lock([[66,270,66,12,11],[50,307,113,38,39],[3,297,141,43,36],
    [-50,251,151,34,23],[-99,226,135,23,16],[-117,184,116,1,1]],.04)
  lock([[4,304,77,9,12],[52,323,99,32,29],[97,295,123,37,35],
    [142,247,109,28,21],[145,192,104,13,12],[133,169,122,1,1]],.045)
  lock([[67,300,111,9,8],[22,320,142,17,16],[-30,287,173,15,11],
    [-68,252,164,11,8],[-110,238,144,1,1]],.025)
  lock([[31,325,90,10,9],[-36,346,87,25,28],[-95,314,111,25,25],
    [-145,250,110,17,16],[-149,181,89,1,1]],.055)
  lock([[48,301,73,7,8],[8,329,114,31,34],[-61,316,143,32,28],
    [-112,274,130,24,20],[-139,237,120,1,1]],.022)
  lock([[62,329,85,7,6],[92,308,133,13,14],[110,278,152,13,11],
    [138,245,139,11,7],[157,225,112,1,1]],.037)
  for(const s of [-1,1]){
    lock([[s*152,244,63,11,15],[s*169,200,62,20,26],[s*163,128,65,14,17],
      [s*181,78,36,9,11],[s*183,49,21,1,1]],.15)
    lock([[s*156,185,86,9,12],[s*142,143,106,14,13],[s*135,87,107,12,9],
      [s*127,43,127,7,7],[s*146,24,120,1,1]],.14)
  }
  lock([[-124,115,-92,23,35],[-63,179,-161,58,59],[11,266,-169,61,63],
    [83,319,-128,25,24]],0,[0,0,-1])
  // Swept bands gather into the clasp across the back of the head, the
  // angle seen longest while steering. Leave the collar and sword clear.
  lock([[-156,174,-78,24,23],[-121,253,-142,41,41],[-40,311,-151,48,42],
    [39,331,-124,46,39],[96,316,-120,19,17]],0,[0,0,-1])
  lock([[-159,189,-52,12,12],[-129,238,-131,28,28],[-81,274,-179,32,32],
    [-16,302,-189,29,26],[62,314,-160,8,7]],0,[0,0,-1])
  lock([[-151,141,-68,20,26],[-112,126,-156,47,36],[-42,149,-199,44,38],
    [34,217,-208,39,32],[97,294,-143,14,17]],0,[0,0,-1])
  lock([[-113,82,-96,18,24],[-75,64,-160,32,34],[-6,86,-188,42,34],
    [68,157,-195,51,39],[106,247,-163,35,29],[97,306,-134,14,16]],0,[0,0,-1])
  lock([[-60,47,-116,19,18],[5,39,-164,23,24],[94,71,-158,33,23],
    [142,176,-111,30,26],[104,269,-120,12,12]],.02,[0,0,-1])
  // A tied high ponytail trails to her left, above the pack's exhaust.
  ball(hair,[100,159,-150],[74,67,73],crimson,enamel,22)
  for(const s of [-1,1]){
    const clasp=new T.TorusGeometry(70,s===1?11:8,8,28)
    clasp.rotateY(1.79).rotateZ(.39).translate(108+16*s,166+8*s,-157)
    add(hair,clasp,gold,enamel)
  }
  gem(hair,103,158,-223,51,59,15,velvet)
  gem(hair,103,158,-233,45,55,13,gold)
  gem(hair,103,158,-243,36,44,9,sun)
  ruby(hair,103,158,-248,27,36,14,-1)
  lock([[116,331,-161,50,48],[199,361,-187,79,76],[279,294,-214,79,71],
    [284,185,-220,72,61],[265,100,-236,52,43],[296,47,-258,28,30],
    [357,53,-237,1,1]],1)
  lock([[123,329,-142,34,44],[195,353,-126,55,37],[262,298,-143,51,42],
    [272,208,-153,41,39],[243,144,-165,30,26],[243,85,-161,1,1]],.74)
  lock([[133,327,-189,33,41],[217,339,-241,54,46],[271,278,-264,56,44],
    [254,179,-279,53,38],[230,107,-289,36,26],[248,47,-277,21,16],
    [281,23,-241,1,1]],.97)
  lock([[125,349,-186,31,23],[224,380,-208,42,37],[306,303,-202,55,42],
    [327,203,-190,27,29],[355,171,-178,11,11],[383,185,-180,1,1]],.71)
  lock([[136,305,-171,29,42],[171,265,-197,47,48],[186,180,-211,39,36],
    [157,93,-197,26,22],[167,33,-161,1,1]],.73)
  lock([[130,355,-156,20,16],[198,388,-134,34,27],[260,359,-132,33,24],
    [304,309,-158,26,24],[308,250,-152,18,17],[284,203,-125,1,1]],.64)
  lock([[165,333,-142,15,20],[237,298,-104,28,21],[247,230,-121,27,22],
    [219,146,-135,15,19],[228,102,-114,1,1]],.73)
  lock([[166,327,-217,15,20],[201,339,-268,23,22],[238,299,-308,25,18],
    [223,215,-311,18,15],[180,153,-272,12,12],[169,107,-259,1,1]],.86)
  lock([[275,300,-220,20,31],[317,234,-259,31,29],[306,161,-278,29,23],
    [295,115,-285,19,15],[318,77,-296,17,18],[363,86,-289,1,1]],.94)
  // A chased diadem with a faceted stone and two trailing gold bands.
  for(const s of [-1,1]){
    pipe(head,[[0,215,179],[53*s,228,176],[109*s,241,149],[154*s,245,95],[180*s,230,35]],
      12,gold,enamel,15)
    pipe(head,[[0,213,188],[53*s,226,185],[109*s,239,158],[154*s,243,104]],
      3.5,sun,flat,12)
    pipe(head,[[10*s,211,174],[67*s,205,161],[123*s,219,143],[168*s,237,70]],
      5,gold,enamel,13)
    ball(head,[100*s,234,163],[13,14,11],sun,enamel)
  }
  function gem(o,x,y,z,w,h,d,col,k=enamel,tag=0){
    add(o,new T.OctahedronGeometry(1).scale(w,h,d).translate(x,y,z),col,k,tag)
  }
  gem(head,0,233,183,50,64,17,gold)
  gem(head,0,233,193,37,48,16,sun)
  gem(head,0,233,204,26,35,12,velvet)
  ruby(head,0,233,210,22,31,12)
  gem(head,-6,245,223,3,7,2,0xffffff,flat)

  // Narrow gilded pauldrons, fitted plate over the bodysuit, and
  // articulated crimson hip guards move with the shared combat rig.
  const trim=(o,rows,col,n=12)=>shell(o,rows,col,enamel,n,regalia)
  trim(chest,[[227,100,84],[245,119,91],[270,102,79],[281,84,68]],crimson)
  trim(chest,[[265,106,81],[273,106,81],[279,92,76]],gold)
  trim(chest,[[224,108,90],[230,119,98],[235,119,96]],gold)
  gem(chest,0,156,147,51,56,12,velvet,enamel,regalia)
  gem(chest,0,156,155,45,50,14,gold,enamel,regalia)
  gem(chest,0,156,164,33,38,11,sun,enamel,regalia)
  ruby(chest,0,156,170,26,32,12)
  trim(pelvis,[[9,118,93],[28,117,91],[53,114,92],[58,106,82]],crimson)
  trim(pelvis,[[8,120,94],[17,121,95],[21,119,94]],gold)
  for(const s of [-1,1]){
    const front=s*111
    gem(pelvis,0,33,front,43,32,13,gold,enamel,regalia)
    gem(pelvis,0,33,front+s*9,23,21,11,crimson,enamel,regalia)
    for(const d of [-1,1]){
      pipe(chest,[[14*s,139,111*d],[75*s,161,100*d],[122*s,203,62*d]],
        9,gold,enamel,9,regalia)
      pipe(chest,[[0,75,85*d],[60*s,99,75*d],[98*s,133,62*d]],
        7,gold,enamel,8,regalia)
    }
    trim(pelvis,[[-104,7,29,-9,s*151],[-63,44,84,0,s*135],
      [-18,54,93,0,s*115],[10,43,84,0,s*107],[25,17,52,0,s*99]],crimson)
    trim(pelvis,[[-90,24,52,-6,s*145],[-77,41,75,-4,s*139],[-68,44,80,-2,s*136]],gold)
  }
  for(const {s,arm,fore,knee,boot} of limbs){
    trim(arm,[[-20,83,85],[-9,87,86],[19,78,84],[51,53,61],[62,30,39]],gold)
    trim(arm,[[2,86,87],[24,77,83],[46,63,68],[66,31,35],[68,14,15]],crimson)
    trim(arm,[[33,75,80],[41,70,75],[43,66,72]],gold)
    gem(arm,36*s,23,76,25,34,13,gold,enamel,regalia)
    ruby(arm,36*s,23,83,15,22,10)
    trim(fore,[[-73,64,65],[-60,66,68],[-55,65,67]],gold)
    trim(fore,[[-52,66,68],[-29,64,66],[-24,61,63]],crimson)
    trim(knee,[[-24,65,65],[-11,68,66],[-6,63,61]],gold)
    gem(knee,0,0,53,41,32,11,crimson,enamel,regalia)
    gem(knee,0,0,63,19,20,8,gold,enamel,regalia)
    gem(knee,0,-48,83,22,32,11,gold,enamel,regalia)
    ruby(knee,0,-48,90,13,21,7)
    trim(boot,[[-45,79,98,25],[-36,78,96,25],[-33,74,93,25]],gold,14)
    pipe(boot,[[-60,-12,71],[-38,-17,102],[0,-34,122],[38,-17,102],[60,-12,71]],
      5,gold,enamel,16,regalia)
  }
  return {head,hair,eyes,lids,mouth}
}
