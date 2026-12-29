import test from 'node:test';
import assert from 'node:assert/strict';
import {parts,palettes,cleanLook,loadLook,saveLook,shuffleLook} from '../src/looks.js';

const classic={armor:null,hair:null,glow:null,glasses:null,skin:null};

test('saved looks round-trip black, custom RGB, original and hidden glasses',()=>{
 const data=new Map(),store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)});
 assert.deepEqual(loadLook(store),classic);
 const custom={armor:0,hair:0xff0a02,skin:0xffffff,glow:null,glasses:-1};
 assert.ok(saveLook(custom,store));
 assert.deepEqual(loadLook(store),custom);
 assert.ok(saveLook({},store));
 assert.deepEqual(loadLook(store),classic);
 assert.deepEqual([...data.keys()],['skybreak-look-v1'])
});

test('invalid or inaccessible settings fall back safely and cannot affect progress or stats',()=>{
 const denied=()=>{throw Error('no storage')};
 assert.deepEqual(loadLook(denied),classic);
 assert.equal(saveLook(classic,denied),false);
 assert.deepEqual(loadLook(()=>({getItem:()=>'{invalid'})),classic);
 assert.deepEqual(cleanLook({armor:-1,hair:1.4,skin:'blue',glasses:-2,glow:0x1000000,hp:99}),classic);
 assert.deepEqual(cleanLook({armor:321,stage:11}),{...classic,armor:321})
});

test('each palette has a default and ten unique presets, including a glasses-free option',()=>{
 for(const part of parts){
  const entries=palettes[part];
  assert.equal(entries[0][1],null);
  assert.equal(new Set(entries.map(([,value])=>value)).size,11);
  for(const [,value] of entries)assert.equal(cleanLook({[part]:value})[part],value)
 }
 assert.ok(palettes.glasses.some(([,value])=>value===-1));
 for(let i=0;i<11;i++){
  const look=shuffleLook(()=>i/11);
  assert.deepEqual(cleanLook(look),look);
  for(const part of parts)assert.equal(look[part],palettes[part][i][1])
 }
})
