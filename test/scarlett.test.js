import test from 'node:test';
import assert from 'node:assert/strict';
import {createHero} from '../src/hero.js';
import {createCharlie} from '../src/charlie.js';
import {createWings} from '../src/wings.js';
import {loadHero,saveHero,colorsFor,loadLook,saveLook} from '../src/looks.js';
import {createFollower} from '../src/follow.js';
import {createWorld,dist,flightTarget} from '../src/world.js';
import {height,obstacles,setLevel} from '../src/layout.js';

test('choosing Scarlett remembers her outfit without changing the original EVO or sword progress',()=>{
 const data=new Map([['skybreak-unlocked-v1','8']]);
 const store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)});
 const old={...loadLook(store),hair:0x00afff,glasses:-1};
 saveLook(old,store);
 assert.equal(loadHero(store),'evo');
 assert.ok(saveHero('scarlett',store));
 const red={...loadLook(store,'scarlett'),hair:0xe31551,glasses:0};
 assert.equal(red.armor,null);
 assert.ok(saveLook(red,store,'scarlett'));
 assert.deepEqual(loadLook(store,loadHero(store)),red);
 assert.equal(data.get('skybreak-unlocked-v1'),'8');
 assert.equal(colorsFor('scarlett').glasses[0][0],'No glasses');
 assert.equal(colorsFor('evo').glasses[0][0],'Midnight');
 assert.ok(saveHero('evo',store));
 assert.deepEqual(loadLook(store,loadHero(store)),old);
 assert.deepEqual(loadLook(store,'scarlett'),red);
 assert.equal(saveHero('unknown',store),false);
 assert.equal(loadHero(()=>{throw Error()}),'evo')
});

test('switching heroes repeatedly preserves the weapon hand, appearance and animation rig',()=>{
 const hero=createHero(),hand=hero.hand,count=hero.chest.children.length;
 const m=hand.children.find(o=>o.material?.uniforms?.armor).material;
 for(let i=0;i<10;i++){
  hero.setLook({hero:'scarlett'});
  assert.equal(m.uniforms.scarlett.value,1);
  assert.equal(m.uniforms.glasses.value.w,-1);
  hero.setLook({hero:'scarlett',glasses:0});
  assert.equal(m.uniforms.glasses.value.w,1);
  hero.update(i,{armor:i%6,jetpack:true,thrust:1,move:.9});
  hero.setLook({hero:'evo'});
  assert.equal(m.uniforms.scarlett.value,0);
  assert.equal(m.uniforms.glasses.value.w,0);
  assert.equal(hero.chest.children.length,count);
  assert.equal(hero.hand,hand)
 }
});

test('Charlie waves and winks, rests his paw, and spreads his wings alongside Scarlett',()=>{
 const cat=createCharlie(),hero=createHero();
 hero.setLook({hero:'scarlett'});
 const wings=createWings(hero),pair=[];
 let u;
 cat.root.traverse(node=>{
  if(node.name==='Sky wing')pair.push(node);
  if(node.isMesh)u=node.material.uniforms
 });
 assert.equal(pair.length,2);
 assert.ok(pair.every(wing=>!wing.visible));
 for(let i=1;i<=36;i++)cat.update(i/60,{victory:true,preview:true});
 assert.ok(u.paws.value[1].y>.1);
 assert.ok(u.lids.value.x>.95&&u.lids.value.y<.1);
 cat.update(.75);
 assert.equal(u.paws.value[1].y,0);
 assert.equal(u.lids.value.y,1);
 const pose={flight:true,jetpack:true,thrust:1,dt:0};
 cat.update(1,pose);hero.update(1,pose);wings.update(1,pose);
 assert.ok(pair.every(wing=>wing.visible));
 assert.equal(wings.root.children[0].material.uniforms.pose.value.x,1);
 for(const part of [hero.root,cat.root]){
  part.updateMatrixWorld(true);
  part.traverse(node=>assert.ok(node.matrixWorld.elements.every(Number.isFinite)))
 }
});

test('Charlie stays on the island, takes off alongside Scarlett and never changes gameplay',()=>{
 for(let i=0;i<12;i++){
  setLevel(i);
  const world=createWorld(),s=world.state,cat=createFollower();
  world.reset(i);
  const p=s.player;
  let tookOff=false;
  for(let n=0;n<2500&&!s.done;n++){
   const goal=p.jetpack?flightTarget(s):s.jetpack.active?s.jetpack:s.pickups.find(o=>!o.taken);
   const d=Math.max(.01,dist(p,goal));
   world.advance(1/60,{x:(goal.x-p.x)/d,z:(goal.z-p.z)/d,fire:true});
   const pet=cat.step(n/60,1/60,Object.freeze({...p}),false,false);
   assert.ok([pet.y,pet.x,pet.z,pet.angle,pet.move].every(Number.isFinite));
   assert.ok(dist(p,pet)<3.6);
   if(p.jetpack){assert.ok(pet.flight);tookOff=true}
   else {
    assert.ok(pet.y>=height(pet.x,pet.z)-1e-4);
    assert.ok(Math.hypot(pet.x,pet.z)<26);
    for(const o of obstacles)assert.ok(dist(pet,o)>=o.r-.02)
   }
  }
  assert.ok(tookOff);assert.equal(s.done,'won');
  assert.equal(s.points,20);assert.equal(s.passed,6);
  cat.cheer();
  assert.equal(cat.step(1,.05,p,true,true).lift,0);
  cat.reset();assert.ok(cat.step(1,0,p,false,false).flight)
 }
 setLevel(0)
})
