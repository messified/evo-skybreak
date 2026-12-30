// Each contact owns its neutral point. A long reach can still reverse
// quickly, without losing the original angle while tracing a wide arc.
const deadZone=.13;
export function startStick(id,rect,point,fixed,touch){
 const size=rect.width;
 const cx=fixed?rect.x+size/2:point.clientX;
 const cy=fixed?rect.y+rect.height/2:point.clientY;
 return {id,cx,cy,x:cx,y:cy,fixed,radius:size*(touch ? .205 : .26),travel:size*.245,limit:size*.51,sliding:false,reach:0,farX:cx,farY:cy};
}

// The look stick is a rate control with a fixed center. Pulling back
// from a long reach slows the turn all the way to neutral before reversing.
export function aim(stick,point){
 const dx=point.clientX-stick.cx,dy=point.clientY-stick.cy;
 const d=Math.hypot(dx,dy),reach=stick.travel*1.35;
 const amount=Math.min(1,Math.max(0,(d/reach-deadZone)/(1-deadZone)));
 const gain=amount*(.4+.6*amount)/Math.max(1,d);
 return {x:dx*gain,y:dy*gain}
}

export function steer(stick,point,width,height,anchored=false){
 const px=Math.max(0,Math.min(width,point.clientX)),py=Math.max(0,Math.min(height,point.clientY));
 const {cx,cy,fixed,radius,limit}=stick;
 const home=Math.hypot(px-cx,py-cy);
 // Re-anchor only in the dead zone. Snapping back sooner would briefly
 // send EVO the wrong way as a reversing thumb passes through the pad.
 if(fixed&&home<=radius*deadZone){
  stick.x=cx;stick.y=cy;stick.sliding=false;stick.reach=0
 }
 if(anchored&&!stick.sliding){
  // Keep both axes measured from home until a deliberate inward pull.
  // The virtual center then trails the thumb for quick reversals.
  const pull=stick.reach-home;
  const travel=Math.hypot(px-stick.farX,py-stick.farY);
  if(home>=stick.reach||travel>Math.max(radius*.5,pull*1.25)){
   stick.reach=home;stick.farX=px;stick.farY=py
  }else if(stick.reach>limit&&pull>radius*.65){
   const shift=1-radius/stick.reach;
   stick.x=cx+(stick.farX-cx)*shift;stick.y=cy+(stick.farY-cy)*shift;
   stick.sliding=true
  }
 }else if(home>limit)stick.sliding=true;
 const dx=px-stick.x,dz=py-stick.y;
 const distance=Math.hypot(dx,dz);
 if(stick.sliding&&distance>radius){
  stick.x=px-dx*radius/distance;
  stick.y=py-dz*radius/distance
 }
 // Steady small involuntary movements and saturate speed at a short reach.
 // Give ground steering more travel without delaying a pullback at the edge.
 const full=anchored&&!stick.sliding?Math.max(stick.travel,radius):radius;
 const f=Math.max(0,Math.min(1,(distance-radius*deadZone)/(full-radius*deadZone)));
 const gain=f*(.76+.24*f)/Math.max(1,distance);
 return {x:dx*gain,z:dz*gain}
}
