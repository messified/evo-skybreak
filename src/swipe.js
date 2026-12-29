// Each firing finger owns a short motion history. Measure straight-line
// displacement within that window so jitter and slow drift don't add up.
const windowMs=150,repeatMs=420;
export function startSwipe({clientX:x,clientY:y,timeStamp:t},shortSide){
 const reach=Math.min(42,Math.max(28,shortSide*.076));
 return {trail:[{x,y,t}],reach,ready:-Infinity,dx:0,dy:0}
}

export function trackSwipe(s,{clientX:x,clientY:y,timeStamp:t}){
 if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(t))return 0;
 const {trail,reach}=s;
 // Some slow frames deliver a single big movement with no intermediate
 // samples. Admit only that one jump, never a sum of small slow movements.
 const previous=trail.at(-1),gap=t-previous.t;
 const skipped=gap>windowMs&&gap<460&&Math.hypot(x-previous.x,y-previous.y)>=Math.max(reach*1.18,gap*.11);
 while(trail.length>(skipped?1:0)&&t-trail[0].t>windowMs)trail.shift();
 if(!trail.length)s.dx=s.dy=0;
 let slash=0;
 for(let i=trail.length-1;i>=0;i--){
  const dx=x-trail[i].x,dy=y-trail[i].y;
  if(dx*dx+dy*dy<reach*reach)continue;
  // A through-swipe gets one cut. Reverse direction or lift/rest to
  // start a new stroke, even when this finger is still holding fire.
  if(t>=s.ready&&dx*s.dx+dy*s.dy<=0){
   s.ready=t+repeatMs;s.dx=dx;s.dy=dy;
   slash=Math.sign(Math.abs(dx)>.35*Math.abs(dy)?dx:-dy)
  }
  trail.length=0;
  break
 }
 // Coalesced events can share timestamps. Keep at most one sample per
 // four milliseconds while still checking every event for a crossing.
 if(!trail.length||t-trail.at(-1).t>=4)trail.push({x,y,t});
 return slash
}
