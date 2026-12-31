import test from 'node:test';
import assert from 'node:assert/strict';
import {createEffects,musicLevel} from '../src/effects.js';

function fixture(){
 const notes=[],noise=[],stops=[];
 const param=()=>({setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},setTargetAtTime(){},cancelScheduledValues(){}});
 const node={connect(){}};
 const ctx={currentTime:0,sampleRate:48000,
  createBuffer:()=>({getChannelData:()=>new Float32Array(2)}),
  createGain:()=>({...node,gain:param()}),
  createBiquadFilter:()=>({...node,Q:{},frequency:param()}),
  createBufferSource:()=>({...node,start:t=>noise.push(t),stop(){}}),
  createOscillator:()=>({...node,frequency:{setValueAtTime:f=>notes.push(f)},start(){},stop:t=>stops.push(t)})
 };
 return {ctx,notes,noise,stops,fx:createEffects(ctx)}
}
test('silent steps and a softer music bed',()=>{
 const {fx,notes,noise}=fixture();
 for(let i=0;i<30;i++)fx.play('step');
 assert.deepEqual(notes,[]);assert.deepEqual(noise,[]);
 assert.ok(musicLevel<.29&&musicLevel>.2)
});
test('combat and pickups use the same note in octaves and simultaneous kills share one impact',()=>{
 const {fx,notes,noise}=fixture();
 for(const kind of ['blast','pew','hit','slice','pickup','gate','boost','super','equip','power','charged','destroy'])fx.play(kind);
 assert.ok(noise.length&&notes.length);
 assert.ok(notes.every(f=>Number.isInteger(Math.log2(f/440))));
 const count=notes.length;
 fx.play('destroy');fx.play('destroy');assert.equal(notes.length,count)
});
test('a fast line of rings sustains one voice with no alternating pitches',()=>{
 const {fx,ctx,notes,stops}=fixture();
 for(let i=0;i<30;i++){ctx.currentTime+=.11;fx.play('bonus')}
 assert.deepEqual(notes,[440]);
 fx.silence();assert.ok(stops.at(-1)<ctx.currentTime+.05);
 fx.resume();fx.play('bonus');assert.deepEqual(notes,[440,440])
});
