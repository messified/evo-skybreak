import {rings,skyCourse,jetpad,flightHeight,launchCost} from './layout.js';

export const notes=['F♯','D♭','A♭','E♭','B♭','F','C','G','D','A','E','B'];
// Walk clockwise by seven semitones, keeping each pitch within C4–B4.
export function frequency(index){
 const semitone=(6+7*index)%12;
 return 440*2**((semitone-9)/12)
}

const milestones=[1,2,4,6];
export const launchNote=milestones.length+1;
export function islandNotes(points){
 let n=0;
 while(n<milestones.length&&points>=milestones[n])n++;
 return n
}

// Both the game and interrupted runs use the same challenge boundaries.
export function challengeAt({player:p,points,passed}){
 if(!p.jetpack){
  return points>=launchCost&&Math.hypot(p.x-jetpad[0],p.z-jetpad[1])<1.65?launchNote:0
 }
 const [x,z]=rings.at(-1);
 return passed===skyCourse.length&&Math.abs(p.y-flightHeight)<=1.3&&Math.hypot(p.x-x,p.z-z)<=2.1?notes.length:0
}
