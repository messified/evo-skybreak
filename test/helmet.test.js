import test from 'node:test';
import assert from 'node:assert/strict';
import {createHero} from '../src/hero.js';
import {createWorld} from '../src/world.js';
import {helmetDrive,helmetOn} from '../src/helmet.js';

test('the helmet and visor engage only during a speed lap, powered jump or flight',()=>{
 const player={equipped:true,flight:0,boost:0,vx:0,vy:0,vz:0},s={player,rush:null,done:''};
 assert.equal(helmetOn(s),false);
 player.jetJump=true;assert.equal(helmetOn(s),true);
 player.jetJump=false;s.rush={d:0,speed:8};assert.equal(helmetOn(s),true);
 s.rush=null;player.jetpack=true;assert.equal(helmetOn(s),true);
 player.flight=2;player.vz=-9.8;assert.equal(helmetOn(s),false);
 player.vz=-11;assert.equal(helmetOn(s),false);assert.equal(helmetOn(s,true),true);
 player.boost=.5;assert.equal(helmetOn(s),true);
 s.done='won';assert.equal(helmetOn(s),false)
});

test('both pilots hide all hair with a fitted helmet and restore their original heads after landing',()=>{
 const hero=createHero(),helmet=hero.chest.getObjectByName('Flight helmet');
 for(const name of ['EVO','Scarlett','EVO']){
  hero.setLook({hero:name.toLowerCase(),armor:0xddeeff,glow:0x22ffee});
  const head=hero.chest.getObjectByName(name);
  for(const active of [false,true,false,true]){
   hero.update(2.05,{seal:+active,jetpack:active,move:.84,thrust:.75});
   assert.equal(head.visible,!active);assert.equal(helmet.visible,active);
   if(active){
    assert.ok(helmet.quaternion.equals(head.quaternion));
    assert.ok(helmet.position.equals(head.position));
    assert.ok(helmet.scale.equals(head.scale));
    let pieces=0;
    hero.root.traverseVisible(o=>{
     if(o.isMesh&&o.parent===helmet)pieces++;
     assert.notEqual(o,head)
    });
    assert.equal(pieces,2)
   }
  }
  hero.update(3,{seal:1,victory:true});
  assert.ok(head.visible&&!helmet.visible)
 }
});

test('both hair passes stay opaque until the liner seats and fade back on reversal',()=>{
 const rig=createHero(),helm=rig.chest.getObjectByName('Flight helmet');
 for(const name of ['EVO','Scarlett']){
  rig.setLook({hero:name.toLowerCase(),hair:0xafff09});
  const hair=rig.chest.getObjectByName('Hair'),liner=helm.getObjectByName('Liner');
  const passes=hair.children.map(o=>o.material.uniforms.hairOpacity);
  assert.equal(passes.length,2);
  assert.equal(passes[0],passes[1]);
  const history=[];
  for(let i=0;i<=200;i++){
   const n=Math.min(i,200-i);
   rig.update(.4,{seal:n/100,move:1});
   assert.deepEqual(hair.scale.toArray(),[1,1,1]);
   const alpha=passes[0].value;
   if(n<=52)assert.equal(alpha,1);
   if(n>=73)assert.equal(alpha,0);
   if(n>52&&n<73){
    assert.ok(alpha>0&&alpha<1&&hair.visible&&liner.visible);
    assert.deepEqual(liner.scale.toArray(),[1,1,1])
   }
   const frame=[alpha,helm.getObjectByName('Crown 1').position.toArray()];
   if(i<=100)history.push(frame);
   else if(n>24)assert.deepEqual(frame,history[n])
  }
 }
});

test('joints partition the closed helmet using the same buffers for the outline and surface',()=>{
 const hero=createHero(),helm=hero.chest.getObjectByName('Flight helmet');
 const full=helm.children.find(o=>o.isMesh).geometry;
 let index=0;
 for(const group of helm.children.filter(o=>o.isGroup)){
  const [outer,ink]=group.children;
  assert.equal(outer.geometry,ink.geometry);
  assert.equal(outer.geometry.attributes.position,full.attributes.position);
  assert.equal(outer.geometry.drawRange.start,index);
  index+=outer.geometry.drawRange.count
 }
 assert.equal(index,full.attributes.position.count)
});

test('the helmet seals once and reopens while decelerating on a full lap',()=>{
 for(const hz of [30,60,120]){
  const w=createWorld(),s=w.state,drive=helmetDrive();
  for(let i=0;s.points<2&&i<2*hz;i++)w.advance(1/hz,{x:0,z:-1});
  assert.ok(w.ride());
  assert.ok(s.rush);
  let locked=false,opening=false;
  for(let i=0;s.rush&&i<26*hz;i++){
   const last=drive.progress,value=drive.step(s,1/hz,false);
   if(value===1)locked=true;
   if(value<last){assert.ok(locked&&s.rush.speed<=21);opening=true}
   if(opening)assert.ok(value<=last);
   w.advance(1/hz,{x:0,z:0})
  }
  assert.ok(opening&&s.laps===1);
  assert.equal(drive.step(s,.7,false),0)
 }
});

test('mid-fold boosts reverse smoothly, checkpoints and reduced motion set the correct endpoint',()=>{
 const drive=helmetDrive(),s={player:{flight:3,jetpack:true,vx:0,vy:0,vz:9,boost:.6}};
 drive.reset(s,true);assert.equal(drive.progress,1);
 s.player.boost=0;assert.equal(drive.step(s,.12),1);
 for(let i=0;i<22;i++)drive.step(s,1/60);
 const half=drive.progress;
 assert.ok(half>.4&&half<.7);
 s.player.boost=.6;
 assert.equal(drive.step(s,0),half);
 const next=drive.step(s,1/60);assert.ok(next>half&&next<half+.04);
 assert.equal(drive.step(s,.016,true),1);
 s.player.jetpack=false;assert.equal(drive.step(s,.016,true),0);
 drive.reset(s,false);assert.equal(drive.progress,0)
});
