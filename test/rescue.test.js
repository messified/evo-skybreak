import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,flightTarget} from '../src/world.js';
import {createRescue} from '../src/rescue.js';

function fixture(){
 const storage={
  raw:null,getItem(){return this.raw},setItem(k,v){this.raw=v},removeItem(){this.raw=null}
 };
 return {...createWorld(),storage,...createRescue(()=>storage)};
}

test('an interrupted jump resumes safely without firing queued shots',()=>{
 const {state,save,restore,advance,reset,storage,forget}=fixture();
 assert.equal(save(state),false);
 advance(1/60,{x:0,z:-1,jump:true,fire:true});
 assert.ok(state.shots.length);
 const y=state.player.y;
 assert.ok(save(state));
 assert.ok(!storage.raw.includes('shots'));
 reset();
 const player=state.player;
 assert.ok(restore(state));
 assert.equal(state.player,player);
 assert.equal(player.y,y);
 assert.ok(player.air);
 assert.equal(player.immune,1.5);
 assert.deepEqual([player.vx,player.vy,player.vz,state.shots.length],[0,0,0,0]);
 forget();
 assert.equal(restore(state),false);
 state.done='won';
 assert.equal(save(state),false);
});

test('flight, gates, armor and migrated gold survive a fresh world',()=>{
 const {state:s,save,restore,advance}=fixture();
 const p=s.player;
 for(let i=0;i<2400&&s.passed<2;i++){
  const goal=p.jetpack?flightTarget(s):s.jetpack.active?s.jetpack:s.pickups.find(r=>!r.taken);
  const x=goal.x-p.x,z=goal.z-p.z,d=Math.max(.01,Math.hypot(x,z));
  advance(1/60,{x:x/d,z:z/d,fire:true});
 }
 assert.equal(s.passed,2);
 assert.equal(s.tuned,7);
 assert.ok(p.armor>0);
 assert.ok(save(s));
 const world=createWorld(),out=world.state;
 assert.ok(restore(out));
 assert.deepEqual([out.time,out.kills,out.points,out.level,out.player.armor],[s.time,s.kills,s.points,2,p.armor]);
 assert.ok(out.player.jetpack&&out.player.air);
 assert.equal(out.tuned,7);
 assert.equal(flightTarget(out).i,2);
 assert.deepEqual(out.pickups.map(r=>[r.x,r.y,r.z,r.taken]),s.pickups.map(r=>[r.x,r.y,r.z,r.taken]));
 world.advance(1/60,{x:0,z:-1,fire:true});
 assert.ok(out.time>s.time&&Number.isFinite(out.player.y));
 for(let i=0;i<1200&&!out.done;i++){
  const goal=flightTarget(out),dx=goal.x-out.player.x,dz=goal.z-out.player.z;
  const length=Math.max(.01,Math.hypot(dx,dz));
  world.advance(1/60,{x:dx/length,z:dz/length,fire:true});
 }
 assert.equal(out.done,'won');
 assert.equal(out.passed,6);
 assert.equal(out.points,20);
 assert.equal(out.tuned,12);
});

test('both interrupted tuning challenges reopen without awarding the pending note twice',()=>{
 const {save,restore,storage}=fixture();
 const events=[];
 const fresh=()=>createWorld(name=>events.push(name),{manualTuning:true});
 let world=fresh();
 for(const n of [5,12]){
  const s=world.state,p=s.player;
  for(let i=0;i<1800&&!s.tuning;i++){
   const goal=p.jetpack?flightTarget(s):s.jetpack.active?s.jetpack:s.pickups.find(r=>!r.taken);
   const x=goal.x-p.x,z=goal.z-p.z,d=Math.max(.01,Math.hypot(x,z));
   world.advance(1/60,{x:x/d,z:z/d,fire:true})
  }
  assert.equal(s.tuning,n);
  assert.ok(save(s));
  const raw=storage.raw;
  const altered=JSON.parse(raw);
  altered.run.player.z+=5;
  storage.raw=JSON.stringify(altered);
  assert.equal(restore(fresh().state),false,'reject a challenge away from its trigger');
  storage.raw=raw;
  world=fresh();
  const restored=world.state;
  const count=events.length;
  assert.ok(restore(restored));
  assert.equal(restored.tuning,n);
  assert.equal(restored.tuned,n-1);
  assert.equal(restored.pickups.at(-1).taken,false);
  assert.equal(restored.points,s.points);
  world.advance(.05,{x:1,z:0,fire:true});
  assert.equal(restored.time,s.time);
  assert.equal(events.length,count);
  assert.ok(world.lockTone());
  assert.equal(world.lockTone(),false);
  assert.equal(restored.tuned,n);
  assert.equal(restored.tuning,0)
 }
 assert.equal(world.state.done,'won');
 assert.equal(world.state.points,20);
 assert.equal(events.filter(e=>e==='note').length,12);
 assert.equal(events.filter(e=>e==='tune').length,2)
});

test('saves from before tuning derive their pitch count from existing gold',()=>{
 const {state,advance,storage,save,restore}=fixture();
 for(let i=0;i<120&&state.points<2;i++)advance(1/60,{x:0,z:-1});
 assert.equal(state.points,2);
 assert.ok(save(state));
 const old=JSON.parse(storage.raw);
 delete old.run.tuning;
 delete old.run.tuned;
 storage.raw=JSON.stringify(old);
 const loaded=createWorld().state;
 assert.ok(restore(loaded));
 assert.equal(loaded.tuned,2);
 assert.equal(loaded.tuning,0)
});

test('invalid or stale data leaves the current run untouched',()=>{
 const {storage,state,save,restore,advance}=fixture();
 advance(.016,{x:1,z:0});
 assert.ok(save(state));
 const fresh=JSON.parse(storage.raw),before=structuredClone(state);
 for(const bad of ['{',null,{}, {...fresh,savedAt:Date.now()-1800000},
  {...fresh,savedAt:Date.now()+60000},
  {...fresh,run:{...fresh.run,tuned:12}},
  {...fresh,run:{...fresh.run,tuning:5}},
  {...fresh,run:{...fresh.run,aliens:[]}},
  {...fresh,run:{...fresh.run,player:{...fresh.run.player,x:'3'}}}]){
  storage.raw=typeof bad==='string'?bad:JSON.stringify(bad);
  assert.equal(restore(state),false);
  assert.deepEqual(state,before);
 }
});

test('unavailable storage and quota errors leave the game playable',()=>{
 const {state,advance}=createWorld();
 advance(.016,{x:1,z:0});
 const deny=()=>{throw new Error('storage blocked')};
 for(const get of [deny,()=>({setItem:deny,getItem:deny,removeItem:deny})]){
  const r=createRescue(get);
  assert.equal(r.save(state),false);
  assert.equal(r.restore(state),false);
  r.forget();
 }
});
