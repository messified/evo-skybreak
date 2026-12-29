import test from 'node:test';
import assert from 'node:assert/strict';
import {startSwipe,trackSwipe} from '../src/swipe.js';

const point=(clientX,clientY,timeStamp)=>({clientX,clientY,timeStamp});
test('a dropped frame can preserve a deliberate flick without accumulating slow movement',()=>{
 const s=startSwipe(point(318,572,0),393);
 assert.equal(trackSwipe(s,point(312,569,270)),0);
 assert.equal(trackSwipe(s,point(270,552,601)),-1);
 assert.equal(trackSwipe(s,point(239,539,1052)),0);
 assert.equal(trackSwipe(s,point(120,532,2322)),0);
});
test('horizontal, diagonal and vertical slashes work at phone and tablet sizes',()=>{
 for(const width of [320,393,768,1024]){
  for(const [x,y,dir] of [[1,0,1],[-1,0,-1],[.8,.8,1],[-.8,.8,-1],[.1,1,-1],[-.1,-1,1]]){
   const s=startSwipe(point(100,100,0),width);
   const cuts=[];
   for(let i=1;i<=12;i++){
    const d=width<600?i*3:i*4;
    const slash=trackSwipe(s,point(100+x*d,100+y*d,i*10));
    if(slash)cuts.push(slash)
   }
   assert.deepEqual(cuts,[dir])
  }
 }
});

test('jitter, slow drifts and a small slip during a held blast are ignored',()=>{
 const s=startSwipe(point(0,0,0),393);
 for(let i=1;i<=240;i++)assert.equal(trackSwipe(s,point(i,4*(i%2),i*10)),0);
 assert.equal(trackSwipe(s,point(221,4,2410)),0);
 assert.equal(trackSwipe(s,point(219,2,4000)),0);
 assert.equal(trackSwipe(s,point(180,5,4090)),-1)
});

test('a continuous drag triggers once, then a deliberate reversal triggers again',()=>{
 const s=startSwipe(point(0,0,0),768);
 const cuts=[];
 for(let i=1;i<=36;i++){
  const dir=trackSwipe(s,point(i*10,0,i*20));
  if(dir)cuts.push(dir)
 }
 assert.deepEqual(cuts,[1]);
 assert.equal(trackSwipe(s,point(305,0,770)),-1);
 assert.equal(trackSwipe(s,point(375,0,850)),0);
 assert.equal(trackSwipe(s,point(312,0,1175)),0);
 assert.equal(trackSwipe(s,point(371,0,1190)),1)
});

test('same-timestamp events, an interrupted contact and a fresh finger stay independent',()=>{
 const a=startSwipe(point(300,24,42),390);
 const b=startSwipe(point(70,280,42),390);
 assert.equal(trackSwipe(a,point(287,25,42)),0);
 assert.equal(trackSwipe(a,point(264,28,42)),-1);
 assert.equal(trackSwipe(b,point(105,280,42)),1);
 assert.equal(trackSwipe(a,{timeStamp:500}),0);
 assert.equal(trackSwipe(a,point(264,28,600)),0);
 assert.equal(trackSwipe(a,point(220,28,670)),-1)
});
