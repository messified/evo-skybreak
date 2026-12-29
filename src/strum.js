// Standard guitar tuning, low to high. The fretted B on the third string
// rings against the open B. Leave both E strings open for the Esus2.
const open=[40,45,50,55,59,64];
export const frets=[0,2,4,4,0,0];
export const strings=open.map((midi,i)=>440*2**((midi+frets[i]-69)/12));
export const rate=32000;
const length=rate*5;

// A travelling wave bounces along each string. The distance between the
// pick and bridge sets the notches in its spectrum. As the string settles,
// tension falls and each round trip absorbs some of the brighter partials.
function strike(mix,hz,index,random){
 const start=Math.round(rate*[0,.028,.052,.071,.089,.109][index]);
 const strength=[1.25,1,.94,.47,.45,.94][index];
 const pitch=hz*2**([-.9,.5,1.2,-2.4,1,-.9][index]/1200);
 const period=rate/pitch,pluck=Math.round(period*(.136+.018*random()));
 const line=new Float32Array(length);
 const sustain=Math.exp(-1/(pitch*(1.41-index*.069)));
 const loss=[.23,.19,.14,.092,.068,.043][index];
 const width=16-index;
 let tension=.0049*period,last=0;
 const relax=Math.exp(-1/(rate*.049));
 for(let i=0;i<period-pluck-1;i++){
  const noise=(random()-.5)*.28;
  last=.45*last+.55*noise;
  const pick=(i<width?Math.sin(Math.PI*i/width):0)+last;
  line[i]+=pick;line[i+pluck]-=pick
 }
 for(let i=0;i<length-start;i++){
  tension*=relax;
  const read=i-period+tension,j=Math.floor(read),f=read-j;
  if(j>0){
   const a=line[j-1]+line[j+1]-2*line[j],b=line[j]+line[j+2]-2*line[j+1];
   line[i]+=sustain*((1-f)*(line[j]+loss*a)+f*(line[j+1]+loss*b))
  }
  mix[start+i]+=line[i]*strength
 }
}

// Guitar body and sound hole resonances. Each mode is driven by all six strings.
function resonate(out,input,hz,q,gain){
 const w=2*Math.PI*hz/rate,a=Math.sin(w)/(2*q),amp=gain*a/(1+a);
 const c=2*Math.cos(w)/(1+a),d=(1-a)/(1+a);
 let prev=0,older=0;
 for(let i=2;i<input.length;i++){
  const y=amp*(input[i]-input[i-2])+c*prev-d*older;
  out[i]+=y;older=prev;prev=y
 }
}

export function renderStrum(){
 let seed=7246;
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
 const waves=new Float32Array(length),body=new Float32Array(length);
 strings.forEach((hz,i)=>strike(waves,hz,i,random));
 for(const [freq,q,gain] of [[91,3,4.4],[183,4,1.9],[236,5,.64],
  [335,4,1.67],[523,6,.68],[740,4,.58],[1280,3,.48],[2650,1.6,.41]])
  resonate(body,waves,freq,q,gain);
 // Short early reflections and a wider, softer tail behind the direct sound.
 const stereo=[];
 let peak=0;
 for(const offsets of [[733,1031,1543,2113],[877,1151,1361,2309]]){
  const channel=new Float32Array(length);
  for(const delay of offsets){
   let low=0;
   const line=new Float32Array(delay);
   for(let i=0;i<length;i++){
    const tap=i%delay,echo=line[tap];
    low+=.53*(echo-low);
    line[tap]=body[i]+.878*low;
    channel[i]+=.138*echo
   }
  }
  for(let i=0;i<length;i++){
   const fade=Math.min(1,(length-i)/16000);
   const y=Math.tanh(.31*(body[i]+.49*waves[i]+channel[i]))*fade;
   channel[i]=y;peak=Math.max(peak,Math.abs(y))
  }
  stereo.push(channel)
 }
 for(const channel of stereo)for(let i=0;i<length;i++)channel[i]*=.86/peak;
 return stereo
}
