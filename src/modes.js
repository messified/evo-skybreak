import {frequency,notes} from './tones.js';

// Each alien owns a different degree of the current seven-note mode.
// The path the player takes determines which degree they hear next.
const intervals={
 Ionian:[0,2,4,5,7,9,11],Dorian:[0,2,3,5,7,9,10],
 Phrygian:[0,1,3,5,7,8,10],Lydian:[0,2,4,6,7,9,11],
 Mixolydian:[0,2,4,5,7,9,10],Aeolian:[0,2,3,5,7,8,10],
 Locrian:[0,1,3,5,6,8,10]
};
export const modes=['Lydian','Mixolydian','Dorian','Phrygian','Ionian','Lydian',
 'Aeolian','Locrian','Ionian','Phrygian','Dorian','Lydian'];

export function alienPitch(stage,id){
 const root=notes[stage],steps=intervals[modes[stage]][id];
 // Preserve the letter of the scale degree, including E♯ in B Lydian.
 const names='CDEFGAB',natural=[0,2,4,5,7,9,11],start=names.indexOf(root[0]);
 const letter=(start+id)%7;
 const d=natural[start]+(root.endsWith('♯')?1:root.endsWith('♭')?-1:0)+steps-natural[letter];
 const accidental=(d+18)%12-6;
 const label=names[letter]+(accidental<0?'♭':'♯').repeat(Math.abs(accidental));
 return {hz:frequency(stage)*2**(steps/12),label}
}
