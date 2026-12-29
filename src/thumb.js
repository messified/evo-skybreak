// Each steering contact owns its own neutral point. Keep normal stick
// travel fixed, then let long drags carry that point with the thumb.
const deadZone=.13;
export function startStick(id,rect,point,fixed,touch){
 const size=rect.width;
 const cx=fixed?rect.x+size/2:point.clientX;
 const cy=fixed?rect.y+rect.height/2:point.clientY;
 return {id,cx,cy,x:cx,y:cy,fixed,radius:size*(touch ? .205 : .26),travel:size*.245,limit:size*.51,sliding:false};
}

export function steer(stick,point,width,height){
 const px=Math.max(0,Math.min(width,point.clientX)),py=Math.max(0,Math.min(height,point.clientY));
 const {cx,cy,fixed,radius,limit}=stick;
 const home=Math.hypot(px-cx,py-cy);
 // Re-anchor only in the dead zone. Snapping back sooner would briefly
 // send EVO the wrong way as a reversing thumb passes through the pad.
 if(fixed&&home<=radius*deadZone){
  stick.x=cx;stick.y=cy;stick.sliding=false
 }
 const dx=px-stick.x,dz=py-stick.y;
 const distance=Math.hypot(dx,dz);
 if(home>limit)stick.sliding=true;
 if(stick.sliding&&distance>radius){
  stick.x=px-dx*radius/distance;
  stick.y=py-dz*radius/distance
 }
 // Steady small involuntary movements and saturate speed at a short reach.
 const f=Math.max(0,Math.min(1,(distance/radius-deadZone)/(1-deadZone)));
 const gain=f*(.76+.24*f)/Math.max(1,distance);
 return {x:dx*gain,z:dz*gain}
}
