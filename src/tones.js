export const notes=['F♯','D♭','A♭','E♭','B♭','F','C','G','D','A','E','B'];
// Walk clockwise by seven semitones, keeping each pitch within C4–B4.
export const pitchClass=index=>(6+7*index)%12;
export function frequency(index){
 const semitone=pitchClass(index);
 return 440*2**((semitone-9)/12)
}
