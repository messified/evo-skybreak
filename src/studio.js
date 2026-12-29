import {parts,palettes,cleanLook,loadLook,saveLook,shuffleLook} from './looks.js';

const hex=c=>'#'+c.toString(16).padStart(6,'0');
const $=id=>document.getElementById(id);
const colorOf=([,value,preview])=>preview||hex(value);
const selected=(el,yes)=>el.setAttribute('aria-pressed',String(yes));
const check='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>';

// Only the saved look reaches the game. Preview and shuffle edit a draft.
export function createStudio(display,setMode){
 const studio=$('studio'),canvas=$('turntable'),swatches=$('swatches');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let saved=loadLook(),draft,part,angle,target,clock,pointer,last=0;
 const tabs=Array.from($('parts').children);
 const portrait=document.createElement('canvas'),shirt=$('customize').querySelector('svg');
 portrait.width=portrait.height=96;
 portrait.setAttribute('aria-hidden','true');shirt.after(portrait);
 const custom=document.createElement('label'),picker=document.createElement('input');
 custom.className='paintWheel';
 picker.type='color';picker.setAttribute('aria-label','Pick a custom color');
 custom.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
 custom.append(picker);

 function apply(){
  display.setLook(saved);
  const personal=parts.some(key=>saved[key]!==null);
  shirt.toggleAttribute('hidden',personal);
  portrait.hidden=!personal;
  if(personal){
   // Show the saved player's face even when the editor is closed.
   const photo=document.createElement('canvas');
   photo.width=photo.height=192;
   display.preview(photo,saved,0,0,0);
   portrait.getContext('2d').drawImage(photo,43,1,106,106,0,0,96,96);
  }
  display.endPreview();
  const samples=$('myColors').children;
  ['armor','hair','glow'].forEach((key,i)=>{
   samples[i].style.background=saved[key]===null?colorOf(palettes[key][0]):hex(saved[key])
  })
 }
 function update(){
  const value=draft[part],list=palettes[part];
  const index=list.findIndex(([,c])=>c===value);
  const buttons=swatches.querySelectorAll('button');
  buttons.forEach((button,i)=>selected(button,index===i));
  custom.classList.toggle('picked',index<0);
  picker.value=value===null||value===-1?'#448cff':hex(value);
  custom.style.setProperty('--chosen',picker.value);
  $('colorName').textContent=index<0?'Custom '+hex(value).toUpperCase():list[index][0];
  last=0
 }
 function select(key){
  part=key;
  tabs.forEach(tab=>selected(tab,tab.dataset.part===key));
  swatches.replaceChildren();
  palettes[key].forEach((entry,index)=>{
   const [label,value]=entry,button=document.createElement('button');
   button.dataset.swatch=index;
   button.title=label;button.setAttribute('aria-label',label);
   button.style.setProperty('--paint',colorOf(entry));
   button.innerHTML=check;
   if(value===-1)button.className='none';
   button.onclick=()=>{draft[part]=value;update()};
   swatches.append(button)
  });
  swatches.append(custom);
  update()
 }
 function close(save){
  if(save){
   saved=draft;
   const stored=saveLook(saved);
   $('customize').title=stored?'Customize EVO':'Look applied for this session only'
  }
  pointer=null;
  studio.hidden=true;
  if(save)apply();
  else display.endPreview();
  $('home').classList.add('fitted');
  setMode('home');
  $('customize').focus({preventScroll:true})
 }
 function frame(now){
  if(document.hidden||studio.hidden)return;
  const dt=last?Math.min(.075,(now-last)/1000):0;
  if(last&&dt<(pointer?1/62:1/33))return;
  last=now;
  const dpr=Math.min(2,1000/Math.max(1,canvas.clientWidth,canvas.clientHeight));
  const w=Math.max(1,Math.round(canvas.clientWidth*dpr)),h=Math.max(1,Math.round(canvas.clientHeight*dpr));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  else if(reduced.matches&&dt&&!pointer&&angle===target)return;
  clock+=dt;
  angle+=(target-angle)*(pointer||reduced.matches?1:1-Math.exp(-dt*16));
  display.preview(canvas,draft,angle,reduced.matches?0:clock,dt)
 }

 $('customize').onclick=()=>{
  draft={...saved};angle=target=-.18;last=clock=0;
  setMode('studio');studio.hidden=false;
  select('armor');frame(performance.now());
  $('cancelLook').focus({preventScroll:true})
 };
 $('saveLook').onclick=()=>close(true);
 $('cancelLook').onclick=()=>close(false);
 $('resetLook').onclick=()=>{draft=cleanLook();target=0;update()};
 $('mixLook').onclick=()=>{draft=shuffleLook();update()};
 for(const button of tabs)button.onclick=()=>select(button.dataset.part);
 picker.oninput=picker.onchange=()=>{draft[part]=parseInt(picker.value.slice(1),16);update()};
 canvas.onpointerdown=e=>{
  if(pointer||e.button!==0)return;
  pointer={id:e.pointerId,x:e.clientX,angle};
  target=angle;
  try{canvas.setPointerCapture(e.pointerId)}catch{}
 };
 canvas.onpointermove=e=>{
  if(e.pointerId!==pointer?.id)return;
  target=angle=pointer.angle+(e.clientX-pointer.x)*Math.PI*2/canvas.clientWidth;
  if(reduced.matches)last=0
 };
 canvas.onpointercancel=canvas.onpointerup=canvas.onlostpointercapture=e=>{
  if(e.pointerId===pointer?.id)pointer=null
 };
 $('spinLeft').onclick=()=>target-=Math.PI/2;
 $('spinRight').onclick=()=>target+=Math.PI/2;
 studio.onkeydown=e=>{
  if(e.target===picker&&e.key!=='Escape')return;
  if(e.key==='ArrowLeft')target-=Math.PI/6;
  else if(e.key==='ArrowRight')target+=Math.PI/6;
  else if(e.key==='Escape')close(false);
  else return;
  e.stopPropagation();e.preventDefault()
 };
 apply();$('customize').disabled=false;
 return frame
}
