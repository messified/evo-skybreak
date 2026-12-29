import {notes} from './tones.js';

// A completed inscription survives retries, replays and expired run saves.
// Only a successful tune of the next unearned note can extend it.
const key='skybreak-unlocked-v1';
export function createCampaign(storage=()=>window.localStorage){
 function read(){
  try{
   const n=Number(storage().getItem(key));
   if(Number.isInteger(n)&&n>=0&&n<=notes.length)return n
  }catch{}
  return 0
 }
 let earned=read();
 return {
  get earned(){return earned},
  get next(){return earned===notes.length?0:earned},
  playable(i){return Number.isInteger(i)&&i>=0&&i<notes.length&&i<=earned},
  complete(i){
   earned=Math.max(earned,read());
   if(i!==earned||earned>=notes.length)return false;
   earned++;
   try{storage().setItem(key,String(earned))}catch{}
   return true
  }
 }
}
