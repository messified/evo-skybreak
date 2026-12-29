export const notes=['F♯','D♭','A♭','E♭','B♭','F','C','G','D','A','E','B'];
// Walk clockwise by seven semitones, keeping each pitch within C4–B4.
export function frequency(index){
 const semitone=(6+7*index)%12;
 return 440*2**((semitone-9)/12)
}
