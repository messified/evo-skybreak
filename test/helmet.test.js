import test from 'node:test';
import assert from 'node:assert/strict';
import {createHero} from '../src/hero.js';
import {helmetOn} from '../src/helmet.js';

test('the helmet and visor engage only during a speed lap, powered jump or flight',()=>{
 const player={equipped:true},s={player,rush:null,done:''};
 assert.equal(helmetOn(s),false);
 player.jetJump=true;assert.equal(helmetOn(s),true);
 player.jetJump=false;s.rush={};assert.equal(helmetOn(s),true);
 s.rush=null;player.jetpack=true;assert.equal(helmetOn(s),true);
 s.done='won';assert.equal(helmetOn(s),false)
});

test('both pilots hide all hair with a fitted helmet and restore their original heads after landing',()=>{
 const hero=createHero(),helmet=hero.chest.getObjectByName('Flight helmet');
 for(const name of ['EVO','Scarlett','EVO']){
  hero.setLook({hero:name.toLowerCase(),armor:0xddeeff,glow:0x22ffee});
  const head=hero.chest.getObjectByName(name);
  for(const active of [false,true,false,true]){
   hero.update(2.05,{helmeted:active,jetpack:active,move:.84,thrust:.75});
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
  hero.update(3,{helmeted:true,victory:true});
  assert.ok(head.visible&&!helmet.visible)
 }
});
