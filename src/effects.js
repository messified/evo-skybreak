// Repeated actions share A and its octaves. Distinguish them by their
// attack, decay and air noise so rapid hits don't fight the background.
export const musicLevel=.23;
const note=440;
export function createEffects(ctx){
 const noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.36),ctx.sampleRate);
 const samples=noise.getChannelData(0);
 for(let i=0;i<samples.length;i++)samples[i]=2*Math.random()-1;
 let lastKill=-Infinity,stream=null;
 const bus=ctx.createGain();
 bus.connect(ctx.destination);
 function pulse(hz,level,life,air=false){
  const now=ctx.currentTime,volume=ctx.createGain();
  const source=air?ctx.createBufferSource():ctx.createOscillator();
  if(air){
   source.buffer=noise;
   const filter=ctx.createBiquadFilter();
   filter.type='lowpass';filter.Q.value=.4;
   filter.frequency.setValueAtTime(hz,now);
   filter.frequency.exponentialRampToValueAtTime(hz*.28,now+life);
   source.connect(filter);filter.connect(volume)
  }else{
   source.type='sine';source.frequency.setValueAtTime(hz,now);
   source.connect(volume)
  }
  const gain=volume.gain;
  gain.setValueAtTime(0,now);
  gain.linearRampToValueAtTime(level,now+.012);
  gain.exponentialRampToValueAtTime(.0001,now+life);
  volume.connect(bus);source.start(now);source.stop(now+life+.01)
 }
 // A long string of rings sustains a single voice. Reuse its phase and
 // extend the release instead of retriggering a beep ten times a second.
 function trail(){
  const t=ctx.currentTime;
  if(!stream||t-stream.at>.32){
   const voice=ctx.createOscillator(),level=ctx.createGain();
   voice.frequency.setValueAtTime(note,t);
   level.gain.setValueAtTime(0,t);
   voice.connect(level);level.connect(bus);voice.start(t);
   stream={voice,gain:level.gain,at:t}
  }
  const {voice,gain}=stream;
  stream.at=t;
  gain.cancelScheduledValues(t+.001);
  gain.setTargetAtTime(.026,t,.027);
  gain.setTargetAtTime(0,t+.155,.046);
  voice.stop(t+.52)
 }
 function play(kind){
  switch(kind){
   case 'bonus':trail();break;
   case 'pickup':case 'gate':
    pulse(note,.065,.33);pulse(note*2,.018,.19);break;
   case 'blast':case 'pew':
    pulse(1700,kind==='blast'?.105:.055,.15,true);
    pulse(note/4,.038,.14);break;
   case 'hit':case 'slice':
    pulse(1150,.12,.16,true);pulse(note/2,.065,.2);break;
   case 'destroy':
    // A multi-kill makes one impact, with no queue of delayed clicks.
    if(ctx.currentTime-lastKill<.085)break;
    lastKill=ctx.currentTime;
    pulse(1250,.14,.28,true);pulse(note/4,.09,.29);pulse(note,.072,.51);break;
   case 'charged':case 'ready':case 'power':case 'equip':
    pulse(note/2,.071,.52);pulse(note,.035,.44);break;
   case 'boost':case 'rush':case 'jetpack':
    pulse(2100,.16,.32,true);pulse(note/4,.084,.29);break;
   case 'super':
    pulse(1900,.24,.34,true);pulse(note/8,.21,.75);pulse(note/4,.11,.45);break;
   case 'slash':pulse(2700,.19,.23,true);break;
   case 'land':pulse(480,.08,.13,true);break
  }
 }
 function silence(){
  const t=ctx.currentTime;
  bus.gain.setTargetAtTime(0,t,.009);
  if(stream)stream.voice.stop(t+.045);
  stream=null;lastKill=-Infinity
 }
 function resume(){bus.gain.setTargetAtTime(1,ctx.currentTime,.012)}
 return {play,silence,resume}
}
