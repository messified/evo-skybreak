import {parts,colorsFor,cleanLook,loadLook,saveLook,shuffleLook,names,loadHero,saveHero} from './looks.js';
import {advanceSeal} from './helmet.js';

const hex=c=>'#'+c.toString(16).padStart(6,'0');
const $=id=>document.getElementById(id);
const colorOf=([,value,preview])=>preview||hex(value);
const selected=(el,yes)=>el.setAttribute('aria-pressed',String(yes));
const check='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>';

// Only the saved look reaches the game. Preview and shuffle edit a draft.
export function createStudio(display,setMode,campaign){
 const studio=$('studio'),canvas=$('turntable'),swatches=$('swatches');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let hero=loadHero(),draft,part,angle,target,clock,pointer,last=0;
 let focus='both',waveUntil=0,seal=0;
 const helmet=$('helmetView');
 helmet.onclick=()=>{
  selected(helmet,helmet.getAttribute('aria-pressed')!=='true');
  last=0
 };
 const outfits={evo:loadLook(),scarlett:loadLook(undefined,'scarlett')};
 let saved=outfits[hero],palettes=colorsFor(hero);
 const cover=$('cover');
 let repaint=true,lastTuned=-1;
 function drawCover(){
  if(hero!=='scarlett'||(!repaint&&lastTuned===campaign.earned)||document.body.dataset.mode!=='home')return;
  const w=innerWidth,h=innerHeight;
  const ratio=Math.min(2,1920/Math.max(w,h),Math.sqrt(1700000/(w*h)));
  cover.width=Math.max(1,Math.round(w*ratio));cover.height=Math.max(1,Math.round(h*ratio));
  // On narrow screens keep the halo below the chooser and the boots above the logo.
  const top=$('roster').getBoundingClientRect().bottom/h;
  const bottom=$('splash').getBoundingClientRect().top/h;
  display.preview(cover,{...saved,hero},0,1.74,0,{cover:true,top,bottom});
  display.endPreview();repaint=false;lastTuned=campaign.earned
 }
 window.addEventListener('resize',()=>{repaint=true});
 const tabs=Array.from($('parts').children);
 const portrait=document.createElement('canvas'),shirt=$('customize').querySelector('svg');
 portrait.width=portrait.height=96;
 portrait.setAttribute('aria-hidden','true');shirt.after(portrait);
 const custom=document.createElement('label'),picker=document.createElement('input');
 custom.className='paintWheel';
 picker.type='color';picker.setAttribute('aria-label','Pick a custom color');
 custom.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
 custom.append(picker);

 function face(id){
  const photo=document.createElement('canvas');
  photo.width=photo.height=192;
  display.preview(photo,{...outfits[id],hero:id},0,0,0,'portrait');
  const focus=id==='scarlett'?69:106;
  $(id).firstElementChild.getContext('2d').drawImage(photo,(192-focus)/2,id==='scarlett'?26:1,focus,focus,0,0,96,96)
 }
 function apply(){
  saved=outfits[hero];palettes=colorsFor(hero);
  display.setLook({...saved,hero});
  document.body.dataset.hero=hero;
  for(const id of Object.keys(names))selected($(id),id===hero);
  $('studioTitle').textContent='Customize '+names[hero];
  $('catView').hidden=hero!=='scarlett';
  canvas.setAttribute('aria-label',names[hero]+' in your chosen colors. Drag to turn.');
  cover.hidden=hero!=='scarlett';repaint=true;
  const personal=hero==='scarlett'||parts.some(key=>saved[key]!==null);
  shirt.toggleAttribute('hidden',personal);
  portrait.hidden=!personal;
  if(personal)portrait.getContext('2d').drawImage($(hero).firstElementChild,0,0);
  const samples=$('myColors').children;
  ['armor','hair','glow'].forEach((key,i)=>{
   samples[i].style.background=saved[key]===null?colorOf(palettes[key][0]):hex(saved[key])
  })
 }
 function update(){
  if(focus==='cat')focusOn('both');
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
 function focusOn(next){
  focus=next;waveUntil=0;
  const kitty=focus==='cat';
  helmet.hidden=kitty;
  if(kitty){seal=0;selected(helmet,false)}
  $('catLabel').hidden=focus!=='cat';
  selected($('closeView'),focus!=='both');
  selected($('catView'),focus==='cat');
  $('closeView').setAttribute('aria-label',focus==='both'?'Zoom in':'Zoom out');
  $('catView').setAttribute('aria-label',focus==='cat'?'Show Scarlett and Charlie':'See Charlie up close');
  $('turnHint').textContent=kitty?'Tap Charlie to wave':'Drag to turn';
  canvas.setAttribute('role',kitty?'button':'img');
  canvas.tabIndex=kitty?0:-1;
  canvas.setAttribute('aria-label',kitty?'Make Charlie wave. Drag to turn.':names[hero]+' · Drag to turn');
  angle=target=focus==='face'?0:-.18;
  last=0;
  if(!reduced.matches)canvas.animate([{opacity:.48,transform:'scale(1.045)'},{opacity:1,transform:'scale(1)'}],{duration:175})
 }
 $('closeView').onclick=()=>focusOn(focus==='both'?'face':'both');
 $('catView').onclick=()=>focusOn(focus==='cat'?'both':'cat');
 function select(key){
  part=key;
  if(key==='hair'||key==='glasses'||key==='skin')selected(helmet,false);
  tabs.forEach(tab=>selected(tab,tab.dataset.part===key));
  swatches.replaceChildren();
  palettes[key].forEach((entry,index)=>{
   const [label,value]=entry,button=document.createElement('button');
   button.dataset.swatch=index;
   button.title=label;button.setAttribute('aria-label',label);
   button.style.setProperty('--paint',colorOf(entry));
   button.innerHTML=check;
   if(value===-1||(hero==='scarlett'&&part==='glasses'&&value===null))button.className='none';
   button.onclick=()=>{draft[part]=value;update()};
   swatches.append(button)
  });
  swatches.append(custom);
  update()
 }
 function close(save){
  if(save){
   outfits[hero]=draft;
   const stored=saveLook(draft,undefined,hero);
   $('customize').title=stored?'Customize '+names[hero]:'Look applied for this session only';
   face(hero);apply()
  }
  pointer=null;
  studio.hidden=true;
  display.endPreview();
  $('home').classList.add('fitted');
  setMode('home');
  $('customize').focus({preventScroll:true})
 }
 function frame(now){
  if(document.hidden)return;
  if(studio.hidden){drawCover();return}
  const dt=last?Math.min(.075,(now-last)/1000):0;
  if(last&&dt<(pointer?1/62:1/33))return;
  last=now;
  const dpr=Math.min(2,1000/Math.max(1,canvas.clientWidth,canvas.clientHeight));
  const w=Math.max(1,Math.round(canvas.clientWidth*dpr)),h=Math.max(1,Math.round(canvas.clientHeight*dpr));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  else if(reduced.matches&&dt&&!pointer&&angle===target&&!waveUntil)return;
  if(now>=waveUntil)waveUntil=0;
  clock+=dt;
  angle+=(target-angle)*(pointer||reduced.matches?1:1-Math.exp(-dt*16));
  const closed=helmet.getAttribute('aria-pressed')==='true';
  seal=advanceSeal(seal,closed,dt,reduced.matches);
  display.preview(canvas,{...draft,hero,seal},angle,reduced.matches?0:clock,dt,focus,!!waveUntil)
 }

 $('customize').onclick=()=>{
  draft={...saved};angle=target=-.18;last=clock=seal=0;
  selected(helmet,false);
  setMode('studio');studio.hidden=false;
  focusOn('both');select('armor');frame(performance.now());
  $('cancelLook').focus({preventScroll:true})
 };
 $('saveLook').onclick=()=>close(true);
 $('cancelLook').onclick=()=>close(false);
 $('resetLook').onclick=()=>{draft=cleanLook();selected(helmet,false);focusOn('both');update()};
 $('mixLook').onclick=()=>{draft=shuffleLook(Math.random,hero);if(focus==='cat')focusOn('both');update()};
 for(const button of tabs)button.onclick=()=>select(button.dataset.part);
 picker.oninput=picker.onchange=()=>{draft[part]=parseInt(picker.value.slice(1),16);update()};
 function greet(){
  waveUntil=performance.now()+1300;
  last=0
 }
 canvas.onpointerdown=e=>{
  if(pointer||e.button!==0)return;
  pointer={id:e.pointerId,x:e.clientX,y:e.clientY,angle,dragged:false};
  target=angle;
  try{canvas.setPointerCapture(e.pointerId)}catch{}
 };
 canvas.onpointermove=e=>{
  if(e.pointerId!==pointer?.id)return;
  if(!pointer.dragged&&Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)<7)return;
  pointer.dragged=true;
  target=angle=pointer.angle+(e.clientX-pointer.x)*Math.PI*2/canvas.clientWidth;
  if(reduced.matches)last=0
 };
 canvas.onpointercancel=canvas.onpointerup=canvas.onlostpointercapture=e=>{
  if(e.pointerId!==pointer?.id)return;
  if(focus==='cat'&&e.type==='pointerup'&&!pointer.dragged)greet();
  pointer=null
 };
 $('spinLeft').onclick=()=>target-=Math.PI/2;
 $('spinRight').onclick=()=>target+=Math.PI/2;
 studio.onkeydown=e=>{
  if(e.target===picker&&e.key!=='Escape')return;
  if(e.target===canvas&&focus==='cat'&&(e.key==='Enter'||e.key===' '))greet();
  else if(e.key==='ArrowLeft')target-=Math.PI/6;
  else if(e.key==='ArrowRight')target+=Math.PI/6;
  else if(e.key==='Escape')close(false);
  else return;
  e.stopPropagation();e.preventDefault()
 };
 for(const id of Object.keys(names)){
  face(id);
  $(id).disabled=false;
  $(id).onclick=()=>{
   if(id===hero)return;
   hero=id;saveHero(hero);apply();drawCover();
   $('customize').title='Customize '+names[id]
  }
 }
 display.endPreview();apply();$('customize').disabled=false;
 return frame
}
