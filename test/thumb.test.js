import test from 'node:test';
import assert from 'node:assert/strict';
import {startStick,steer,aim} from '../src/thumb.js';

const at=(clientX,clientY)=>({clientX,clientY});
test('look stick ignores jitter, eases into turns and returns to a fixed center',()=>{
 const stick=startStick(5,{x:100,y:200,width:120,height:120},at(160,260),true,true);
 const sample=(x,y=0)=>aim(stick,at(160+x,260+y));
 assert.equal(sample(3,2).x,0);
 assert.ok(sample(12).x>0&&sample(12).x<sample(23).x&&sample(23).x<.5);
 const diagonal=sample(300,-400);
 assert.ok(Math.abs(diagonal.x-.6)<1e-8&&Math.abs(diagonal.y+.8)<1e-8);
 assert.equal(sample(-200).x,-1);
 assert.deepEqual(sample(0),{x:0,y:0})
});

for(const [w,h,pad] of [[393,665,118],[844,390,120],[1194,834,184]]){
 for(const side of [-1,1]){
  test('Both-axis overdrag, quick reversal and neutral at '+w+'px, side '+side,()=>{
   const x=side<0?100:w-100,y=h-106;
   const rect={x:x-pad/2,y:y-pad/2,width:pad,height:pad};
   for(const [a,b] of [[1,0],[0,-1],[-1,0],[0,1]]){
    const stick=startStick(3,rect,at(x,y),true,true);
    const move=(px,py)=>steer(stick,at(px,py),w,h);
    const edgeX=a===0?x:a<0?0:w,edgeY=b===0?y:b<0?0:h;
    const v=move(edgeX+10*a,edgeY+12*b);
    assert.ok(v.x*a+v.z*b>.99);
    const flip=move(edgeX-a*stick.radius*1.8,edgeY-b*stick.radius*1.8);
    assert.ok(flip.x*a+flip.z*b<-.55,'short thumb reversal');
    const returning=move(x+a*stick.radius*.5,y+b*stick.radius*.5);
    assert.ok(returning.x*a+returning.z*b<=0,'no kick back when crossing the pad');
    const rest=move(x,y);
    assert.equal(Math.hypot(rest.x,rest.z),0);
   }
  })
 }
}
test('Free drag starts neutral, ignores jitter, and holds full speed at a diagonal',()=>{
 const s=startStick(2,{width:124,height:124},at(190,185),false,true);
 const v=steer(s,at(192,186),400,660);
 assert.equal(Math.hypot(v.x,v.z),0);
 const diagonal=steer(s,at(348,27),400,660);
 assert.ok(Math.abs(diagonal.x+diagonal.z)<.001);
 assert.ok(Math.abs(1-Math.hypot(diagonal.x,diagonal.z))<.001)
})

test('first-person long drags retain diagonal input on an arc and still reverse quickly',()=>{
 for(const sign of [-1,1])for(const fixed of [true,false]){
  const s=startStick(1,{x:140,y:180,width:120,height:120},at(200,240),fixed,true);
  const move=(x,z)=>steer(s,at(200+sign*x,240+z),400,600,true);
  move(0,-130);
  for(let i=1;i<=16;i++){
   const angle=i*Math.PI/32,r=130-i*2;
   const v=move(r*Math.sin(angle),-r*Math.cos(angle));
   assert.ok(Math.abs(v.x-sign*Math.sin(angle))<1e-6);
   assert.ok(Math.abs(v.z+Math.cos(angle))<1e-6)
  }
  assert.ok(sign*move(98-s.radius*1.8,0).x<-.55)
 }
});
