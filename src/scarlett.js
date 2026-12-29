import * as T from 'three'

// Scarlett's high ponytail, star jewelry and stage jacket are built around
// the same animation pivots, charge stages and grip anchors as EVO.
export function createScarlett({
  chest,pelvis,limbs,node,add,ball,box,pipe,shell,sticker,oval,
  paint,pearl,fire,flat,flesh,enamel,conduit,blade,frame,roots,browTint,complexion,regalia,gemstone,iris
}){
  const head=node(null,0,308,8),hair=node(head,0,153,0)
  const eyes=node(head,0,111,0),lids=node(head),mouth=node(head,0,43,0)
  head.name='Scarlett'
  head.scale.setScalar(.72)
  const gold=0xffbb3e,champagne=0xffec9f,velvet=0x25163b,ink=0x100921
  const skin=0xffbe8e,light=0xff217b,steel=0xffffff,cloth=0x141027
  const face=[[0,8,9,71],[8,33,51,46],[26,66,92,23],[48,93,112,13],
    [79,121,127,6],[106,134,136,1],[143,139,138],[187,142,137],[240,140,129],[303,102,99],[346,12,16]]
  shell(head,face,skin,flesh,40)

  // The same four-ray star appears on her earrings, lapel and cuffs.
  function star(o,x,y,z,w,h,color,role=regalia,angle=0){
    const shape=new T.Shape()
    for(let i=0;i<=8;i++){
      const a=i*Math.PI/4,r=i%2?.36:1
      shape[i?'lineTo':'moveTo'](w*Math.cos(a)*r,h*Math.sin(a)*r)
    }
    const g=new T.ExtrudeGeometry(shape,{depth:3,bevelSize:1,bevelThickness:1,bevelSegments:1})
    g.rotateZ(angle).translate(x,y,z)
    add(o,g,color,role===gemstone?flat:enamel,role)
  }
  for(const s of [-1,1]){
    ball(head,[s*136,99,0],[30,39,25],skin,flesh)
    ball(head,[s*151,99,16],[15,22,12],0xdb795d,paint,10,complexion)
    const eye=(shape,z,c)=>sticker(eyes,s,shape,z,c,111,0,face)
    // Outer corners rise into two long ink flicks. The iris tucks under
    // the upper lash rather than floating like a round decal.
    eye([[17,109],[36,126],[65,139],[94,143],[112,137],[103,116],
      [93,102],[78,92],[55,88],[33,94]],6,0x100822)
    eye([[73,137],[99,140],[121,155],[112,135],[96,121]],7,0x100822)
    eye([[86,123],[114,133],[124,138],[109,120],[96,116]],7,0x100822)
    eye([[21,107],[38,119],[63,128],[85,131],[99,127],[94,110],
      [81,99],[63,92],[42,94],[31,98]],11,0xfff9ff)
    const lid=x=>Math.min(129,105+.39*x)
    const irisShape=oval(56,113,23,26,lid).map(([x,y])=>[x,Math.max(y,91+.007*(x-55)**2)])
    sticker(eyes,s,irisShape,16,0x04152d,111,iris,face)
    eye([[17,109],[42,130],[65,140],[92,144],[110,136],[105,121],
      [94,130],[73,131],[51,125],[33,116]],20,0x100822)
    eye([[88,140],[104,141],[120,152],[108,131],[97,126]],21,0x100822)
    pipe(lids,[[20*s,109,148],[55*s,103,137],[90*s,113,118],[112*s,127,94]],4,ink,flat,10)
    sticker(head,s,[[17,141],[44,151],[82,168],[109,166],[86,177],[62,173],[29,154]],
      8,0x421333,0,browTint,face)
    // Optional glasses and temples follow the new cheek profile.
    const contour=[[14,124],[28,149],[82,157],[120,152],[131,132],[119,93],
      [94,78],[47,76],[26,87],[14,124]]
    const glass=(x,y)=>176-.0039*x*x-.001*(y-114)**2
    pipe(head,contour.map(([x,y])=>[s*x,y,glass(x,y)]),5,ink,enamel,32,frame)
    pipe(head,[[s*129,142,108],[s*146,133,65],[s*154,122,0]],6,ink,enamel,7,frame)
    ball(head,[s*123,148,114],[5,2,4],0xffffff,flat,8,frame)
    ball(head,[s*160,75,51],[10,10,8],gold,enamel)
    pipe(head,[[s*160,72,51],[s*166,59,55],[s*170,42,58]],3,gold,enamel)
    star(head,s*170,37,57,17,26,champagne)
    star(head,s*170,37,62,8,15,light,gemstone)
  }
  pipe(head,[[-17,115,175],[0,120,179],[17,115,175]],6,ink,enamel,5,frame)
  // A soft, angled nose and off-center smile.
  sticker(head,1,[[1,86],[7,74],[-1,71],[-5,73]],6,0xd8785b,0,complexion,face)
  pipe(mouth,[[-26,7,126],[-15,0,130],[0,-2,132],[13,0,130],[22,3,128]],2.9,0x591331,flat,12)
  pipe(mouth,[[-8,-7,127],[0,-8,129],[9,-7,127]],1.7,0xffd4ac,flat,6,complexion)
  sticker(head,-1,[[86,83],[103,90],[96,82],[84,78]],5,0xff356b,0,gemstone,face)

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
  ball(hair,[0,70,-45],[163,152,161],0x991533,paint,22,roots)
  ball(hair,[0,5,-72],[145,134,121],0x76112c,paint,18,roots)
  // High, off-center part. Broad bangs cut diagonally above one brow
  // while narrower flyaways carry the silhouette through turns.
  for(const s of [-1,1]){
    lock([[13,327,27,63,52],[95*s,301,58,68,68],[143*s,235,55,39,62],
      [151*s,146,32,28,42],[132*s,50,1,12,22],[114*s,29,-28,1,1]],.07)
    lock([[17,322,33,30,32],[62*s,295,103,63,48],[112*s,240,108,41,36],
      [129*s,189,101,21,15],[109*s,159,112,1,1]],.015)
    lock([[129*s,224,86,28,27],[138*s,151,93,19,22],[128*s,88,99,12,16],
      [123*s,37,119,10,11],[144*s,-9,104,1,1]],.18)
    lock([[148*s,217,8,26,41],[158*s,171,-31,27,49],[152*s,76,-56,26,46],
      [130*s,9,-85,23,30],[104*s,8,-123,1,1]],.19)
    lock([[139*s,126,-21,34,35],[144*s,161,-102,44,52],[105*s,245,-143,57,58],
      [68,299,-132,15,28]],0,[0,0,-1])
  }
  lock([[-133,221,26,13,11],[-93,291,72,61,65],[9,333,59,50,58],
    [80,298,94,25,29],[117,253,95,1,1]])
  lock([[56,275,76,12,11],[40,308,114,47,39],[11,272,145,56,38],
    [-37,217,156,42,26],[-91,184,138,25,17],[-132,139,108,1,1]],.04)
  lock([[47,296,92,9,12],[80,314,99,34,29],[108,282,122,32,35],
    [132,236,108,27,22],[135,179,108,13,12],[114,161,122,1,1]],.045)
  lock([[51,298,115,9,8],[33,308,146,19,16],[2,265,178,19,12],
    [-49,218,179,13,8],[-98,194,155,1,1]],.025)
  lock([[35,328,83,10,9],[-34,352,83,27,28],[-99,314,113,28,25],
    [-145,250,110,17,16],[-145,175,89,1,1]],.055)
  lock([[61,295,73,7,8],[8,335,114,34,34],[-62,312,143,39,28],
    [-111,247,134,27,22],[-145,206,103,1,1]],.022)
  lock([[81,245,80,12,10],[29,205,136,22,18],[-8,175,145,14,13],
    [-41,151,139,1,1]],.037)
  lock([[-42,271,133,9,12],[-98,220,152,19,16],[-130,154,127,21,16],
    [-127,69,110,11,10],[-145,23,128,1,1]],.25)
  lock([[54,308,108,8,9],[67,267,149,14,12],[59,217,145,11,7],
    [68,168,139,1,1]],.075)
  // Two gold pins replace the old crown.
  for(const i of [0,1]){
    pipe(hair,[[88+i*11,96-i*19,156],[122+i*6,109-i*18,143],
      [158,120-i*17,112]],4.5,gold,enamel,10)
  }
  star(hair,103,90,157,18,26,champagne,regalia,-.29)
  star(hair,103,90,162,8,14,light,gemstone,-.29)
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
  // The tail arcs above the crown then trails out beyond the shoulder,
  // so the color dip is visible from the front and during flight.
  ball(hair,[100,165,-150],[69,72,73],velvet,paint,16)
  for(const s of [-1,1]){
    const clasp=new T.TorusGeometry(70,8,8,24)
    clasp.rotateY(1.79).rotateZ(.58).translate(106+16*s,177+12*s,-157)
    add(hair,clasp,gold,enamel)
  }
  star(hair,91,182,-234,45,59,champagne)
  star(hair,91,182,-239,29,43,light,gemstone)
  lock([[113,345,-159,53,49],[199,417,-185,70,68],[281,389,-212,80,77],
    [323,247,-221,69,64],[303,96,-224,52,45],[338,-20,-248,38,32],
    [424,-36,-235,1,1]],1)
  lock([[129,346,-146,34,44],[210,407,-128,57,39],[275,343,-139,60,46],
    [290,206,-152,45,37],[258,97,-153,34,24],[285,3,-154,1,1]],.77)
  lock([[133,345,-189,33,41],[216,388,-241,57,50],[303,297,-264,59,44],
    [283,146,-277,54,37],[241,21,-282,38,27],[255,-69,-279,21,17],
    [314,-110,-261,1,1]],.97)
  lock([[132,371,-182,31,23],[232,445,-195,48,37],[337,370,-202,55,48],
    [378,224,-178,34,29],[414,161,-176,17,16],[458,177,-184,1,1]],.75)
  lock([[136,305,-171,29,42],[183,257,-197,49,48],[218,160,-211,42,36],
    [185,78,-197,24,22],[197,1,-161,1,1]],.73)
  lock([[136,365,-156,20,16],[216,441,-134,34,27],[301,421,-133,37,24],
    [359,352,-151,19,17],[394,293,-156,1,1]],.74)
  lock([[161,344,-142,15,20],[221,313,-104,28,21],[247,230,-121,27,22],
    [204,132,-135,14,19],[216,76,-114,1,1]],.73)
  lock([[161,352,-217,15,20],[211,397,-261,32,22],[272,326,-298,31,26],
    [243,224,-311,23,20],[210,149,-272,14,15],[216,74,-262,1,1]],.86)
  lock([[284,340,-212,20,31],[358,248,-259,31,29],[341,131,-273,31,22],
    [324,34,-276,19,15],[362,-6,-290,16,18],[413,12,-289,1,1]],.94)

  // Short armored biker jacket over a high-neck flight suit. Offset hem,
  // raised collar and cutaway lapels leave an asymmetric line of neon.
  const panel=(o,rows,color=steel,kind=pearl,tag=regalia,warp=null)=>
    shell(o,rows,color,kind,14,tag,warp)
  const line=(o,path,r,color=gold,neon=false)=>
    pipe(o,path,r,color,neon?flat:enamel,9,neon?gemstone:regalia)
  const slant=(p,i,u)=>{p[1]+=u*18}
  panel(chest,[[-13,78,58],[54,74,59],[103,73,66],[189,100,81],
    [228,97,73],[255,60,52],[274,41,36],[336,40,35]],cloth,paint)
  panel(chest,[[276,44,38],[283,48,40],[291,45,38]],gold,enamel)
  panel(chest,[[73,87,70],[91,88,73],[148,101,85],[194,114,87],
    [228,119,72],[245,96,65],[257,67,56]],steel,pearl,regalia,slant)
  panel(chest,[[74,88,72],[81,92,77],[94,92,78],[99,89,74]],light,flat,gemstone,slant)
  panel(chest,[[106,94,79],[110,95,79],[114,94,79]],gold,enamel,regalia,slant)
  panel(chest,[[238,70,60],[252,78,61],[301,84,64],[304,77,62]],
    steel,pearl,regalia,(p,i,u,v)=>{p[1]-=Math.max(0,v)*32})
  panel(chest,[[289,84,65],[299,86,66],[303,82,63]],light,flat,gemstone,
    (p,i,u,v)=>{p[1]-=Math.max(0,v)*32})
  function lapel(points,color,kind){
    const v=points.flat(),g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(v,3))
    g.setIndex([0,1,2,0,2,3])
    const flatSurface=g.toNonIndexed()
    flatSurface.computeVertexNormals()
    add(chest,flatSurface,color,kind,regalia)
  }
  lapel([[-61,249,57],[-5,179,99],[62,260,55],[0,260,71]],ink,paint)
  lapel([[-101,234,55],[-34,147,96],[-9,187,100],[-65,269,62]],steel,pearl)
  lapel([[69,270,56],[-52,98,77],[85,206,77],[103,245,58]],steel,pearl)
  line(chest,[[76,241,75],[46,209,95],[12,174,101],[-7,148,98]],5.5,light,true)
  line(chest,[[82,263,59],[45,226,94],[-14,157,102],[-52,94,72]],5)
  line(chest,[[-76,269,59],[-40,222,88],[-10,181,101]],4.5)
  line(chest,[[0,222,78],[0,205,87],[0,189,96]],4,light,true)
  star(chest,60,166,89,27,37,champagne,regalia,-.22)
  star(chest,60,166,94,13,20,light,gemstone,-.22)
  for(const s of [-1,1]){
    line(chest,[[0,125,-92],[58*s,166,-81],[101*s,217,-47]],9,light,true)
    line(chest,[[0,152,-94],[45*s,183,-86],[87*s,220,-68]],3.5,champagne)
  }
  star(chest,0,190,-101,33,45,champagne)
  star(chest,0,190,-107,19,31,light,gemstone)
  panel(pelvis,[[-48,100,60],[-21,109,68],[13,94,69],[58,81,61]],cloth,paint)
  panel(pelvis,[[-16,109,69],[4,114,77],[37,98,74],[40,92,68]],steel,pearl,regalia,slant)
  panel(pelvis,[[-10,113,76],[1,117,78],[5,112,76]],gold,enamel,regalia,slant)
  box(pelvis,[-10,16,80],[59,38,12],5,gold,enamel,[0,0,.17],regalia)
  box(pelvis,[-10,16,87],[44,23,7],3,cloth,paint,[0,0,.17],regalia)
  box(pelvis,[-10,16,92],[30,9,4],2,light,flat,[0,0,.17],gemstone)
  line(pelvis,[[10,19,81],[48,-18,90],[90,-29,70],[112,15,22]],4,champagne)
  // Twin split coat tails on just one hip, cut away from the knee.
  for(let i=0;i<2;i++){
    const tab=(p,j,u)=>{p[1]+=u*(i?15:32)}
    const z=-28-i*19,x=-137-i*13,bottom=i?-157:-223
    panel(pelvis,[[bottom,4,4,z-27,x-20],[bottom+53,25,11,z-16,x],
      [-52,30,13,z,x+21],[-1,25,12,z+22,-96]],steel,pearl,regalia,tab)
    panel(pelvis,[[bottom+25,17,10,z-21,x-11],[bottom+49,27,13,z-17,x-2]],
      light,flat,gemstone,tab)
    line(pelvis,[[-110,3,z+21],[x-9,-71,z+10],[x-16,bottom+38,z-11]],3)
  }

  for(const {s,arm,fore,hip,knee,boot} of limbs){
    const tape=(p,i,u)=>{p[1]-=u*s*14}
    // One luminous shoulder, the other with a gilded star pin.
    panel(arm,[[-112,29,29],[-76,35,36],[-36,38,38],[17,29,31]],cloth,paint)
    panel(arm,[[-54,39,40],[-24,47,48],[4,48,47],[29,37,39],[40,18,26]],
      steel,pearl,regalia,tape)
    panel(arm,[[-57,43,43],[-51,46,46],[-34,48,49]],
      s>0?light:velvet,s>0?flat:paint,s>0?gemstone:regalia,tape)
    panel(arm,[[-39,48,49],[-33,49,50]],champagne,flat,regalia,tape)
    if(s<0)star(arm,-8,6,47,18,23,champagne)
    else line(arm,[[34,21,26],[39,2,24],[46,-28,22]],6,light,true)
    ball(fore,[0,0,0],[31,32,31],cloth,paint)
    panel(fore,[[-113,29,28],[-99,34,34],[-49,41,42],[-19,40,40],[0,28,31]],steel)
    panel(fore,[[-112,32,32],[-107,36,36],[-91,37,37],[-89,33,33]],light,flat,gemstone)
    panel(fore,[[-81,37,37],[-75,39,39]],gold,enamel)
    line(fore,[[0,-89,35],[12*s,-52,43],[30*s,-26,29]],4,light,true)
    ball(fore,[0,-139,6],[37,42,37],cloth,paint)
    panel(fore,[[-146,39,37,7],[-119,40,40,7],[-112,27,28]],steel)
    for(let i=-1.5;i<=1.5;i++)
      ball(fore,[2*s,-157+2*i,8+i*18],[34-i*i*2,23,12],velvet,paint,8)
    ball(fore,[-19*s,-136,40],[23,22,18],cloth,paint)
    box(fore,[0,-131,44],[33,12,5],3,gold,enamel,null,regalia)

    // Fitted leggings and tall, tapered combat boots.
    panel(hip,[[-142,27,29],[-116,31,34],[-74,38,42],[-32,43,47],
      [-13,41,45],[3,28,26]],cloth,paint)
    panel(hip,[[-91,36,42],[-78,42,46],[-51,44,48]],steel,pearl,regalia,tape)
    panel(hip,[[-84,42,45],[-78,43,47]],s>0?gold:light,
      s>0?enamel:flat,s>0?regalia:gemstone,tape)
    line(hip,[[39*s,-23,23],[38*s,-60,27],[30*s,-111,14]],3.5,light,true)
    ball(knee,[0,0,0],[29,33,31],cloth,paint)
    panel(knee,[[-129,28,30],[-102,27,30],[-49,36,39],[-17,34,38],[0,28,34]],
      steel,pearl)
    panel(knee,[[-18,35,39],[-12,38,41],[-6,37,39]],gold,enamel,regalia,tape)
    panel(knee,[[-54,5,3,39],[-15,22,8,35],[12,20,9,31],[25,3,2,29]],steel)
    line(knee,[[0,10,42],[0,-15,46],[0,-44,44]],4,light,true)
    line(knee,[[0,-18,-40],[0,-54,-42],[0,-103,-32]],4,light,true)
    panel(boot,[[-91,33,53,15],[-88,39,62,16],[-71,39,62,16],
      [-67,36,60,15]],cloth,paint)
    panel(boot,[[-72,38,61,16],[-60,38,59,15],[-47,35,52,10],
      [-40,30,39,5],[-11,28,31],[14,29,30]],steel)
    panel(boot,[[-76,39,62,16],[-68,40,63,16],[-64,37,61,15]],light,flat,gemstone)
    panel(boot,[[-24,30,36,3],[-16,30,36,3]],gold,enamel,regalia,tape)
    line(boot,[[-26,-44,38],[0,-56,73],[26,-44,38]],3.5,champagne)

    // These inlays illuminate in the same five stages as EVO's shell.
    panel(fore,[[-115,36,35],[-108,40,39],[-90,41,41],[-84,36,35]],light,conduit,1)
    for(const z of [-7,41]){
      panel(boot,[[-93,23,18,z],[-90,25,18,z]],light,conduit,1)
      panel(boot,[[-94,14,9,z],[-92,16,11,z]],light,blade,1)
    }
    panel(boot,[[-79,40,62,16],[-72,42,65,16],[-62,39,62,16]],light,conduit,2)
    panel(knee,[[-33,36,42],[-29,39,44],[-19,38,42]],light,conduit,2,tape)
    panel(fore,[[-71,16,29,-5,28*s],[-46,25,31,-11,40*s],
      [-12,19,23,-29,58*s],[33,1,1,-59,93*s]],light,blade,3)
    panel(fore,[[-63,7,25,-7,44*s],[-27,8,20,-17,64*s],[33,1,1,-59,93*s]],light,conduit,3)
    panel(arm,[[-53,46,49],[-47,50,52],[-32,50,51]],light,conduit,4,tape)
    panel(fore,[[-114,18,20,-9,25*s],[-88,21,25,-15,39*s],[-36,1,1,-44,85*s]],light,blade,4)
    panel(arm,[[-34,12,27,-10,39*s],[1,24,34,-17,49*s],[20,17,26,-35,67*s],
      [65,1,1,-78,94*s]],light,blade,5)
    panel(arm,[[-31,6,24,-22,61*s],[-9,9,25,-29,72*s],[65,1,1,-78,94*s]],light,conduit,5)
    panel(fore,[[-150,39,37,6],[-145,43,41,6],[-128,44,42,6],[-123,39,38,6]],light,conduit,5)
  }
  return {head,hair,eyes,lids,mouth}
}
