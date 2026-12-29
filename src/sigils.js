import * as T from 'three'
import {notes,pitchClass} from './tones.js'

// One independent emblem per tuning, clockwise from F sharp. Paths are
// centered in a 96-unit square. They are drawn directly into the steel.
export const emblems=[
  // Compass star, crescent, lyre, comet note.
  'M0 -41 Q4 -8 34 0 Q5 7 0 41 Q-5 7 -34 0 Q-5 -8 0 -41 Z M-25 -29 L-20 -23 M25 29 L20 23',
  'M12 -36 A36 36 0 1 0 22 29 Q-29 21 12 -36 Z M21 -14 V8 M11 -3 H31',
  'M-24 -34 Q-4 -5 -31 -14 Q-31 13 0 28 Q31 13 31 -14 Q4 -5 24 -34 M0 -27 V38 M-12 -6 H12',
  'M8 18 C8 40 -32 46 -29 24 C-27 9 -5 7 8 13 L8 -37 Q19 -24 32 -25 Q30 -8 9 -8 M-29 -13 H-14 M-22 -21 V-5',
  // Whirlpool, six-point ice crystal, all-seeing eye, paired chimes.
  'M27 -27 Q-23 -50 -31 0 C-36 33 0 49 22 24 C42 1 17 -24 -3 -12 Q-17 -3 -7 9 Q0 15 6 5',
  'M0 -40 V40 M-31 -19 L31 19 M31 -19 L-31 19 M-15 -30 L0 -18 L15 -30 M-15 30 L0 18 L15 30',
  'M-35 0 Q0 -42 35 0 Q0 42 -35 0 Z M0 -11 L7 0 0 11 -7 0 Z M0 -38 V-33 M0 33 V38',
  'M-11 21 A11 10 -25 1 1 -12 17 L-12 -24 L29 -36 V10 A11 10 -25 1 1 28 6 M-12 -9 L29 -21',
  // Tuning fork, solar crown, spiral clef, winged pole star.
  'M-22 -34 L-22 -6 Q-22 12 0 16 Q22 12 22 -6 L22 -34 M0 16 V39 M0 -36 L7 -23 0 -11 -7 -23 Z',
  'M0 -17 A17 17 0 1 1 -.1 -17 M0 -38 V-31 M0 38 V31 M-33 0 H-29 M33 0 H29 M-25 -25 L-21 -21 M25 25 L21 21 M-25 25 L-21 21 M25 -25 L21 -21',
  'M-12 31 Q14 49 9 23 L-6 -18 Q-11 -31 3 -39 Q25 -24 -8 -8 C-45 9 -8 34 17 18 C37 4 12 -13 -3 5',
  'M0 -40 L14 -4 0 39 -14 -4 Z M-14 -4 L-34 -23 -27 5 -11 15 M14 -4 L34 -23 27 5 11 15'
]

// On the reverse each ring is a chromatic dial with C at twelve o'clock.
// The diamond marks the root. Its ray ends at the perfect fifth, which
// becomes the next diamond, including the last step from B back to F sharp.
export function orbit(index){
  const root=pitchClass(index)*Math.PI/6
  const fifth=pitchClass(index+1)*Math.PI/6
  const tip=a=>[31*Math.sin(a),-31*Math.cos(a)]
  const [x,y]=tip(root),[u,v]=tip(fifth)
  const arc=a=>tip(root+a).join(' ')
  // Seven steps around the dial. Leave a gap between the two arcs so
  // the line connecting the two stars never reads as a letter.
  return `M${arc(.57)} A31 31 0 0 1 ${arc(1.52)}
   M${arc(2.06)} A31 31 0 0 1 ${arc(3.07)}
   M${x} ${y-11} l10 11 -10 11 -10 -11 Z
   M${x*.69} ${y*.69} L${u*.66} ${v*.66}
   M${u-13} ${v} l10 -3 3 -11 3 11 10 3 -10 3 -3 11 -3 -11 Z`
}

let relief
export function engrave(){
  if(relief)return relief
  const size=96,canvas=document.createElement('canvas')
  canvas.width=size*notes.length
  canvas.height=256
  const ctx=canvas.getContext('2d',{alpha:false})
  ctx.lineCap=ctx.lineJoin='round'
  // Red is the inlay, green is the groove, blue catches light at its rim.
  for(let face=0;face<2;face++)for(let i=0;i<notes.length;i++){
    const path=new Path2D(face?orbit(i):emblems[i])
    ctx.setTransform(1,0,0,1,(i+.5)*size,64+128*face)
    const stroke=(width,color)=>{
      ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke(path)
    }
    ctx.translate(0,2.5);stroke(13,'#0000ff')
    ctx.translate(0,-2.5);stroke(13,'#00ff00')
    stroke(face?7.5:8.6,'#ffff00')
  }
  relief=new T.CanvasTexture(canvas)
  relief.flipY=false
  return relief
}
