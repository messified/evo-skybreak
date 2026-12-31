import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,PerspectiveCamera,Vector3} from 'three';
import {createBike} from '../src/bike.js';
import {createHero} from '../src/hero.js';
import {createWorld} from '../src/world.js';
import {enterRush,runRush} from '../src/rush.js';

test('the motorcycle follows the bank and its unequal wheels roll by distance',()=>{
 const bike=createBike(),road=new Group();
 road.position.set(35,18,70);
 road.rotation.set(.28,.51,-.47);
 bike.position(road,.32,18,.9);
 assert.ok(bike.root.position.equals(road.position));
 assert.ok(bike.root.quaternion.angleTo(road.quaternion)<.321);
 for(const name of ['Front slick','Rear slick']){
  const wheel=bike.root.getObjectByName(name);
  assert.ok(Math.abs(wheel.rotation.x*wheel.position.y-18)<1e-6)
 }
 for(const mesh of bike.root.children){
  assert.equal(mesh.geometry.attributes.finish.count,mesh.geometry.attributes.position.count);
  assert.ok(mesh.geometry.attributes.normal.array.every(Number.isFinite))
 }
 bike.position(road,0,0,0);
 assert.ok(bike.root.quaternion.angleTo(road.quaternion)<1e-6);
 assert.equal(bike.root.getObjectByName('Rear slick').rotation.x,0)
});

test('riders hold the bars, face forward and resume normal running off the bike',()=>{
 const rig=createHero();
 for(const hero of ['evo','scarlett']){
  rig.setLook({hero});
  for(const thrust of [.2,1]){
   rig.update(2,{seal:1,riding:true,thrust,move:1});
   const grip=rig.hand.localToWorld(new Vector3(0,-145,8));
   assert.ok(grip.distanceTo(new Vector3(-.36,1.165,.36))<.093);
   const head=rig.chest.getObjectByName('Flight helmet');
   const direction=head.getWorldDirection(new Vector3());
   assert.ok(direction.z>.99&&head.visible)
  }
  rig.update(3,{move:.8});
  assert.equal(rig.chest.parent.position.z,0);
  assert.equal(rig.chest.getObjectByName('Flight helmet').visible,false)
 }
});

test('cockpit stays below the horizon on a tablet and portrait phone at full lean',()=>{
 const bike=createBike();
 for(const aspect of [.46,1.33,2.16])for(const lean of [-.5,0,.5]){
  const cam=new PerspectiveCamera(aspect<1?95:77,aspect,.15,380);
  cam.position.set(0,21,96);cam.rotation.set(1.57,.8,.27);cam.updateMatrixWorld();
  bike.view(cam,lean,36);
  const pos=bike.cockpit.getObjectByName('Clip-ons').geometry.attributes.position;
  bike.cockpit.updateMatrixWorld();
  const v=new Vector3();
  for(let i=0;i<pos.count;i++){
   v.fromBufferAttribute(pos,i).applyMatrix4(bike.cockpit.matrixWorld).project(cam);
   assert.ok(v.y<-.3&&v.z> -1&&v.z<1)
  }
 }
});

test('riding keeps jetpack progress and leans with lane changes before dismounting',()=>{
 for(const equipped of [false,true]){
  const {state:s}=createWorld(),p=s.player;
  s.kills=1;s.aliens[0].hp=0;
  p.equipped=equipped;s.points=+equipped;
  const events=[];
  const emit=kind=>events.push(kind);
  enterRush(s,emit);
  const frame=(x,z)=>runRush(s,1/60,{x,z},emit,()=>{});
  for(let i=0;i<120&&s.rush.d<19;i++)frame(0,0);
  for(let i=0;i<6;i++)frame(1,0);
  assert.ok(s.rush.lean>.1&&s.rush.lean<=.5);
  for(let i=0;i<32&&s.rush;i++)frame(0,1);
  assert.equal(s.rush,null);assert.ok(events.includes('return'));
  assert.equal(p.equipped,equipped);assert.equal(p.jetpack,false)
 }
});
