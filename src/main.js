import {createWorld,clamp,flightTarget} from './world.js';
import {canRide,bikeUnlocked,trackLength,goldTotal} from './rush.js';
import {createEffects,musicLevel} from './effects.js';
import {createView} from './view.js';
import {createRenderer} from './render.js';
import {createCampaign} from './campaign.js';
import {stages} from './stages.js';
import {modes,alienPitch} from './modes.js';
import {rate,renderStrum} from './strum.js';
import {launchCost,jumpCost,setLevel} from './layout.js';
import {createRadar} from './radar.js';
import {startStick,steer,aim} from './thumb.js';
import {startSwipe,trackSwipe} from './swipe.js';
import {createRescue} from './rescue.js';
import {createTuner} from './tuning.js';
import {emblems,orbit} from './sigils.js';
import {createStudio} from './studio.js';
import {notes,frequency} from './tones.js';
const $=id=>document.getElementById(id);
const {sin,min,max,PI}=Math;
const campaign=createCampaign(),view=createView();
const stageLabel=i=>'Level '+(i+1)+' · '+notes[i]+' · '+stages[i].name;
let lastNote=-1,bladeTip=false,justEarned=false,introducing=false;
let mode='home',display,studioFrame,finish=0,tipTime=0,last=0,armorTip=0;
const heroName=()=>document.body.dataset.hero==='scarlett'?'Scarlett':'EVO';
const noteName=()=>notes[state.stage];
const chapter=()=>stageLabel(state.stage);
const finaleDuration=4.8,strumAt=1.42;
const world=createWorld((kind,origin)=>{
 display?.event(kind,origin);effect(kind,origin);
 if(kind==='bike'){
  hint(touch()?'Tap Ride for a bonus lap!':'Press R for a bonus lap!',3,'Bike unlocked');
  revealBike()
 }
 if(kind==='rush'){
  clear();warp();
  hint('Steer for rings. Hold back to exit.',2.4,'Ring Rush · Lap '+(state.laps+1))
 }
 if(kind==='return'){
  clear();warp();
  let record='Streak · '+origin.peak;
  if(!origin.early)try{
   const key='skybreak-lap-'+state.stage,best=Number(localStorage.getItem(key))||0;
   if(origin.collected>best)localStorage.setItem(key,String(origin.collected));
   record=best&&origin.collected>best?'New lap record!':'Best lap · '+max(origin.collected,best)+' rings'
  }catch{}
  const prize=origin.collected>=20?' · Shield up!':'';
  hint('+'+origin.collected+' bonus rings'+prize,2.8,record)
 }
 if(kind==='slash')bladeTip=true;
 if(kind==='tune'){beginTuning();return}
 if(kind==='note'){
  justEarned=campaign.complete(state.stage);
  playPitch(state.stage)
 }
 if(kind==='equip')hint(bikeUnlocked(state)?'Collect 8 gold rings for takeoff!':'One more ring unlocks the bike!',2.45,'Jetpack equipped');
 if(kind==='destroy'&&!state.rush&&state.kills===1)armorTip=state.time+3;
 if(kind==='jumpready')hint('Jet jump unlocked! '+(touch()?'Tap the arrows.':'Press Space.'),2.2);
 if(kind==='power')hint('Shield up! Faster blasts!',1.6);
 if(kind==='ready')hint('Jetpack charged! Run to the blue pad.',3.1,chapter());
 if(kind==='jetpack'){
  restLook();hint('Fly through six blue rings to reach '+noteName()+'!',3.1,chapter())
 }
 if(kind==='gate'&&state.passed===state.gates.length)hint('Fly through gold to tune '+noteName()+'!',Infinity,chapter());
 if(kind==='hurt'&&state.time>=tipTime&&!state.player.jetpack&&!state.jetpack.active)hint(touch()?'Swipe from ⚡ to swing your sword!':'Press E for a sword strike!',2.2);
 if(kind==='charged'&&!state.rush)hint(touch()?'Tap Super Blast when you’re ready!':'Press Q to unleash Super Blast!',2.45,'Armor charged');
 if(kind==='super')hint('Super Blast!',.86);
 if(kind==='won'||kind==='lost'){rescue.forget();finish=kind==='won'?(state.stage===notes.length-1?finaleDuration:1.64):.7;hint('',0)}
},{manualTuning:true});
const state=world.state;
const rescue=createRescue();
const touch=()=>document.body.classList.contains('touch');
let lefty=false;
try{lefty=localStorage.getItem('skybreak-lefty')==='yes'}catch{}
function introLabel(){
 return view.first?lookHint():heroName()==='Scarlett'?'Scarlett & Charlie · '+noteName():chapter()
}
function applyLayout(){
 document.body.classList.toggle('lefty',lefty);
 $('lefty').setAttribute('aria-checked',String(lefty));
 $('moveKeys').textContent=lefty?'IJKL':'WASD';
 const label=view.first?'Third person':'First person';
 $('cameraLabel').textContent=label;
 const action='Switch to '+label.toLowerCase();
 $('camera').setAttribute('aria-label',action);
 $('camera').title=action+' (V)';
 document.body.dataset.view=view.first?'first':'third';
 $('firstPerson').setAttribute('aria-pressed',String(view.first));
 $('thirdPerson').setAttribute('aria-pressed',String(!view.first));
 const instructions=$('details').querySelector('[data-controls]');
 if(instructions)instructions.innerHTML=controlText();
 if(introducing)$('chapter').textContent=introLabel();
}
function switchView(first){
 if(view.first===first||(mode==='play'&&state.done))return;
 restLook();view.toggle();
 applyLayout();
 if(mode==='play'){
  if(first&&touch()&&!state.rush&&!state.player.jetpack&&state.time>=tipTime)hint(lookHint(),3);
  $('view').focus({preventScroll:true})
 }
}
$('camera').onclick=()=>switchView(!view.first);
$('firstPerson').onclick=()=>switchView(true);
$('thirdPerson').onclick=()=>switchView(false);
const lookHint=()=>touch()?(lefty?'Left':'Right')+' stick · Aim to auto-fire':'Drag to look around · V to switch view';
$('lefty').onclick=()=>{
 clear();lefty=!lefty;applyLayout();
 try{localStorage.setItem('skybreak-lefty',lefty?'yes':'no')}catch{}
};
applyLayout();
if(navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches)document.body.classList.add('touch');
window.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')document.body.classList.add('touch')},true);
const music=new Audio('__MUSIC__');music.loop=true;music.volume=musicLevel;
let enabled=true,ctx,engine,effects;
try{enabled=localStorage.getItem('skybreak-mute')!=='yes'}catch{}
$('sound').setAttribute('aria-pressed',enabled);
function setThrust(amount){
 if(!ctx)return;
 if(!engine){
  if(amount<=0)return;
  const noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate),data=noise.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=2*Math.random()-1;
  const loop=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
  filter.type='lowpass';filter.Q.value=1.1;gain.gain.value=0;loop.buffer=noise;loop.loop=true;
  loop.connect(filter);filter.connect(gain);gain.connect(ctx.destination);loop.start();
  engine={filter,gain,amount:0}
 }
 if(Math.abs(amount-engine.amount)<.025&&(!engine.amount||amount>0))return;
 engine.amount=amount;
 engine.gain.gain.setTargetAtTime(.18*amount,ctx.currentTime,.052);
 engine.filter.frequency.setTargetAtTime(115+amount*920,ctx.currentTime,.076)
}
let guitar,chord;
function prepareGuitar(){
 if(guitar||!enabled||!ctx)return;
 const stereo=renderStrum();
 guitar=ctx.createBuffer(2,stereo[0].length,rate);
 stereo.forEach((channel,i)=>guitar.copyToChannel(channel,i))
}
function stopChord(){
 if(chord){chord.stop();chord=null}
}
function openGate(){
 if(!enabled||!ctx||document.hidden)return;
 prepareGuitar();
 const source=ctx.createBufferSource(),level=ctx.createGain();
 level.gain.value=.68;
 source.buffer=guitar;source.connect(level);level.connect(ctx.destination);
 source.onended=()=>{if(chord===source)chord=null};
 chord=source;source.start()
}
function audio(){
 const finale=state.stage===notes.length-1&&(state.tuning||state.done==='won');
 if(!enabled||document.hidden||mode==='home'||!finale)stopChord();
 if(!enabled||mode!=='play'||document.hidden||finale){music.pause();effects?.silence();setThrust(0);return}
 try{ctx??=new (window.AudioContext||window.webkitAudioContext)();ctx.resume().catch(()=>{});}catch{}
 if(ctx&&!effects){
  effects=createEffects(ctx);
  // On devices where media volume is read-only, set the mix in Web Audio.
  if(music.volume>musicLevel+.01&&ctx.createMediaElementSource){
   const level=ctx.createGain();level.gain.value=musicLevel;
   ctx.createMediaElementSource(music).connect(level);level.connect(ctx.destination)
  }
 }
 effects?.resume();
 music.play().catch(()=>{});
}
function tone(a,b,life,gain=.07,type='sine',offset=0){
 if(!enabled||!ctx)return;
 const t=ctx.currentTime+offset,osc=ctx.createOscillator(),g=ctx.createGain();
 osc.type=type;osc.frequency.setValueAtTime(a,t);osc.frequency.exponentialRampToValueAtTime(b,t+life);
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(gain,t+.009);g.gain.exponentialRampToValueAtTime(.0001,t+life);
 osc.connect(g);g.connect(ctx.destination);osc.start(t);osc.stop(t+life+.01)
}
// Bend one voice as the thumb moves instead of stacking oscillators.
let tuningVoice;
function stopPitch(){
 if(!tuningVoice)return;
 const {osc,gain}=tuningVoice,now=ctx.currentTime;
 gain.gain.cancelScheduledValues(now);gain.gain.setTargetAtTime(.0001,now,.028);
 osc.stop(now+.16);tuningVoice=null
}
function playPitch(index,cents=0){
 if(!enabled||document.hidden)return;
 try{ctx??=new (window.AudioContext||window.webkitAudioContext)();ctx.resume().catch(()=>{})}catch{return}
 const f=frequency(index)*2**(cents/1200),now=ctx.currentTime;
 if(!cents){
  stopPitch();
  tone(f,f,.87,.18);tone(2*f,2*f,.43,.047);return
 }
 if(!tuningVoice){
  const osc=ctx.createOscillator(),gain=ctx.createGain();
  osc.frequency.value=f;gain.gain.value=.0001;
  osc.connect(gain);gain.connect(ctx.destination);osc.start();tuningVoice={osc,gain}
 }
 const {osc,gain}=tuningVoice;
 osc.frequency.setTargetAtTime(f,now,.018);gain.gain.cancelScheduledValues(now);
 gain.gain.setTargetAtTime(.14,now,.009);gain.gain.setTargetAtTime(.0001,now+.18,.1)
}
function effect(kind,origin){
 if(document.hidden||kind==='step')return;
 if(kind==='destroy')display?.showPitch(origin,alienPitch(state.stage,origin.id).label);
 if(!enabled||!ctx)return;
 switch(kind){
 case 'jump':tone(240,790,.24,.06,'triangle');break;
 case 'jetjump':tone(65,340,.39,.11,'triangle');break;
 case 'hurt':tone(173,55,.38,.065,'triangle');break;
 case 'won':if(state.stage!==notes.length-1)tone(112,38,.94,.15,'sine',.65);break;
 case 'lost':tone(320,50,.77,.08,'triangle');break;
 default:effects?.play(kind)
 }
}
$('sound').onclick=()=>{
 enabled=!enabled;$('sound').setAttribute('aria-pressed',enabled);
 try{localStorage.setItem('skybreak-mute',enabled?'no':'yes')}catch{}
 audio();$('sound').blur()
};
const keys=new Set(),blasts=new Set(),jumps=new Set(),knob=$('stick').firstElementChild;
const owners=new Map();
let blurTimer=0;
function cancelBlur(){
 if(blurTimer){clearTimeout(blurTimer);blurTimer=0}
}
let stick=null,head=null,looking=null,x=0,z=0,jump=false,fire=false,superQueued=false;
let slash=0;
function flick(owner,e){
 if(!owner?.swipe)return;
 const cut=trackSwipe(owner.swipe,e);
 if(!cut)return;
 owner.swung=true;
 if(state.player.slash<.15)slash=cut
}
function queueSuper(){
 if(mode==='play'&&!state.done&&state.player.armor===5&&!state.shock)superQueued=true
}
$('super').onclick=e=>{if(e.detail===0)queueSuper();$('super').blur()};
function rest(){
 x=z=0;stick=null;knob.style.transform='';$('stick').classList.remove('active')
}
function restLook(){
 head=null;
 $('sight').classList.remove('locked');
 $('lookStick').firstElementChild.style.transform='';
 $('lookStick').classList.remove('active')
}
function clear(){
 cancelBlur();
 for(const [id,{node}] of owners)if(node.hasPointerCapture(id))node.releasePointerCapture(id);
 owners.clear();looking=null;view.release();
 slash=0;
 rest();restLook();keys.clear();blasts.clear();jumps.clear();jump=fire=superQueued=false;
 state.player.jumpBuffer=0;
 for(const id of ['attack','jump'])$(id).classList.remove('down')
}
function move(e){
 if(!owners.has(e.pointerId))return;
 cancelBlur();
 if(e.pointerType==='mouse'&&!e.buttons){release(e);return}
 const owner=owners.get(e.pointerId);
 if(head?.id===e.pointerId){
  Object.assign(head,aim(head,e));
  owner.node.firstElementChild.style.transform='translate('+head.x*head.travel+'px,'+head.y*head.travel+'px)';
  return
 }
 if(owner.look){
  const dx=e.clientX-owner.x,dy=e.clientY-owner.y;
  if(!owner.dragged&&Math.hypot(dx,dy)<5)return;
  blasts.delete(e.pointerId);
  looking=e.pointerId;
  owner.dragged=true;owner.x=e.clientX;owner.y=e.clientY;
  if(!head&&!state.rush&&view.first&&!state.player.jetpack)view.drag(dx,dy,innerWidth,innerHeight);
  return
 }
 flick(owner,e);
 if(stick?.id!==e.pointerId)return;
 ({x,z}=steer(stick,e,innerWidth,innerHeight,!state.player.jetpack));
 knob.style.transform='translate('+x*stick.travel+'px,'+z*stick.travel+'px)'
}
function press(e){
 if(mode!=='play'||state.done||e.button!==0)return;
 cancelBlur();
 const node=e.currentTarget,id=e.pointerId;
 e.preventDefault();
 const finger=e.pointerType==='touch'||e.pointerType==='pen';
 const steeringSide=lefty?e.clientX>innerWidth*.45:e.clientX<innerWidth*.55;
 const steering=node===$('stick')||(node===$('view')&&finger&&steeringSide);
 // A contact keeps the job it started with, even over Pause or another
 // thumb's button. Window listeners still work if capture is unavailable.
 owners.set(id,{node,finger});
 try{node.setPointerCapture(id)}catch{}
 if(node===$('super')){queueSuper();return}
 if(node===$('lookStick')){
  if(head||!view.first||state.player.jetpack)return;
  head=startStick(id,node.getBoundingClientRect(),e,true,finger);
  node.classList.add('active');
  move(e)
 }else if(steering){
  if(stick)return;
  stick=startStick(id,$('stick').getBoundingClientRect(),e,node===$('stick'),finger);
  $('stick').classList.add('active');
  move(e)
 }else if(state.rush){
  jump=true;jumps.add(id);$('jump').classList.add('down')
 }else if(node===$('view')&&view.first&&!state.player.jetpack){
  Object.assign(owners.get(id),{look:true,x:e.clientX,y:e.clientY,fireAt:performance.now()+230});
  if(!finger)blasts.add(id)
 }else if(node===$('jump')){
  jump=true;jumps.add(id);node.classList.add('down')
 }else{
  // Let a flick draw the blade before a shot can steal the target.
  const owner=owners.get(id);
  owner.swipe=startSwipe(e,min(innerWidth,innerHeight));owner.fireAt=performance.now()+118;
  blasts.add(id);$('attack').classList.add('down')
 }
}
function release(e){
 const id=e.pointerId,owner=owners.get(id);
 if(!owner)return;
 if(e.type==='lostpointercapture'&&e.target!==owner.node)return;
 if(e.type==='pointerup')flick(owner,e);
 if(owner.look&&!owner.dragged&&!owner.held&&(e.type==='pointerup'||e.type==='touchend'))fire=true;
 if(owner.swipe&&!owner.swung&&!owner.held&&(e.type==='pointerup'||e.type==='touchend'))fire=true;
 owners.delete(id);
 if(looking===id)looking=null;
 const cancelled=e.type==='pointercancel'||e.type==='touchcancel';
 if(stick?.id===id)rest();
 if(head?.id===id)restLook();
 if(jumps.delete(id)&&!jumps.size){
  $('jump').classList.remove('down');
  if(cancelled){jump=false;state.player.jumpBuffer=0}
 }
 if(blasts.delete(id)&&!blasts.size){
  $('attack').classList.remove('down');
  if(cancelled)fire=false
 }
 if(cancelled&&owner.node===$('super'))superQueued=false
}
for(const id of ['view','stick','lookStick','attack','jump','super'])$(id).addEventListener('pointerdown',press);
window.addEventListener('pointermove',move,true);
for(const action of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(action,release,true);

// Cancel browser pan, zoom and pull-to-refresh at the start of gameplay
// gestures. Leave buttons in the toolbar and scrollable dialogs usable.
function keepOnStage(e){
 if(mode!=='play'||!e.cancelable)return;
 if(e.type==='touchstart'&&($('tools').contains(e.target)||$('ride').contains(e.target)))return;
 e.preventDefault()
}
for(const name of ['touchstart','touchmove','gesturestart','gesturechange','gestureend']){
 window.addEventListener(name,keepOnStage,{capture:true,passive:false})
}
function endTouches(e){
 if(!e.touches.length)for(const [pointerId,owner] of owners)if(owner.finger)release({pointerId,type:e.type})
}
window.addEventListener('touchend',endTouches,true);
window.addEventListener('touchcancel',endTouches,true);
const arrows=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyA','KeyS','KeyD','KeyW','Space','KeyJ','KeyF','KeyK','KeyI','KeyL'];
window.addEventListener('keydown',e=>{
 if(e.metaKey||e.altKey||e.ctrlKey||mode==='tune'||mode==='studio')return;
 if(e.code==='Escape'&&$('dialog').classList.contains('artifact')&&!$('shade').hidden){$('back').click();return}
 if(e.code==='Escape'||(e.code==='KeyP'&&mode!=='home')){
  if(e.repeat)return;
  if(mode==='play')pause();
  else if(mode==='pause')resume();
  else if(!$('shade').hidden)home();
  return
 }
 if(mode==='home'&&$('shade').hidden&&e.code==='Enter'&&e.target===document.body&&!e.repeat){$('launch').click();return}
 if(mode==='play'&&e.code==='KeyV'){e.preventDefault();if(!e.repeat)switchView(!view.first);return}
 if(mode==='play'&&e.code==='KeyR'){e.preventDefault();if(!e.repeat)ride();return}
 if(mode==='play'&&e.code==='KeyQ'){e.preventDefault();if(!e.repeat)queueSuper();return}
 if(mode==='play'&&e.code==='KeyE'){
  e.preventDefault();if(!e.repeat&&state.player.slash<.15)slash=-state.player.slashDir;return
 }
 if(mode!=='play'||!arrows.includes(e.code))return;
 e.preventDefault();keys.add(e.code);
 if(!e.repeat&&(e.code==='Space'||(!lefty&&e.code==='KeyJ')))jump=true;
 if(e.code==='KeyF'||(!lefty&&e.code==='KeyK'))fire=true
});
window.addEventListener('keyup',e=>keys.delete(e.code));
// Browser chrome can briefly take focus during a long drag. Never simulate
// a pause-button press for that. Pause immediately on a real app switch.
function interrupt(){
 if(mode==='play'||mode==='pause'||mode==='tune')rescue.save(state,view);
 if(mode==='tune')pause(true,false)
 clear();pause();music.pause();setThrust(0);stopChord()
}
window.addEventListener('blur',()=>{
 keys.clear();cancelBlur();
 if(mode!=='play')return;
 if(!touch()){interrupt();return}
 blurTimer=setTimeout(()=>{
  blurTimer=0;
  if(document.hidden||!document.hasFocus())interrupt()
 },600)
});
window.addEventListener('focus',cancelBlur);
document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt()});
window.addEventListener('pagehide',interrupt);
window.addEventListener('pageshow',e=>{if(e.persisted){clear();last=performance.now()}});
window.addEventListener('orientationchange',clear);
document.addEventListener('contextmenu',e=>e.preventDefault());
function down(a,b,c){return +(keys.has(a)||keys.has(b)||(lefty&&keys.has(c)))}
const hearts=$('hearts'),bars=$('charge').children;
$('armor').innerHTML='<i></i>'.repeat(5);$('fuel').innerHTML='<i></i>'.repeat(launchCost);
hearts.innerHTML='<svg viewBox="0 0 24 24"><use href="#heart"/></svg>'.repeat(5);
const map=$('map').getContext('2d');
let radar=createRadar();
function disk(x,z,r,c){map.beginPath();map.arc(x,z,r,0,PI*2);map.fillStyle=c;map.fill()}
const bikeButton=$('ride'),reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
function ride(){
 if(mode!=='play'||!world.ride())return;
 $('view').focus({preventScroll:true});hud()
}
bikeButton.onclick=ride;
function revealBike(){
 bikeButton.hidden=false;
 if(reducedMotion.matches)return;
 bikeButton.animate([
  {transform:'translateX(-30%) scale(.7)',opacity:0},
  {transform:'translateX(6%) scale(1.09)',opacity:1,offset:.3},
  {transform:'none',opacity:1}
 ],{duration:540,easing:'ease-out'});
 bikeButton.querySelector('canvas').animate([
  {transform:'rotate(-14deg) translateY(-10%)'},
  {transform:'rotate(-14deg) translateY(-10%)',offset:.48},
  {transform:'none'}
 ],{duration:850,easing:'ease-out'})
}
function warp(){
 if(reducedMotion.matches)return;
 $('warp').animate([
  {transform:'scale(.54) rotate(-18deg)',opacity:0},
  {opacity:.95,offset:.22},
  {transform:'scale(2.2) rotate(22deg)',opacity:0}
 ],{duration:520,easing:'ease-out'})
}
function rushMeter(r){
 map.setTransform(1,0,0,1,135,135);map.clearRect(-135,-135,270,270);
 map.save();
 disk(0,0,128,'#061e40ec');
 const arc=(progress,width,color)=>{
  map.beginPath();map.arc(0,0,114,.75*PI,(.75+1.5*progress)*PI);
  map.lineWidth=width;map.strokeStyle=color;map.lineCap='round';map.stroke()
 };
 arc(1,15,'#3c5878');arc(r.d/trackLength,15,r.burst?'#ffae21':'#45fff5');
 map.textAlign='center';map.fillStyle='#fafcff';map.font='italic 900 99px Exo,sans-serif';
 if(view.first)map.font='italic 900 74px Exo,sans-serif';
 map.fillText(view.first?Math.floor(100*r.d/trackLength)+'%':Math.round(r.speed*2.237),0,27);
 map.font='900 38px Exo,sans-serif';map.fillStyle='#ffdc60';map.fillText(view.first?'LAP':'MPH',0,74);
 map.restore()
}
function hud(){
 const p=state.player,s=4.6,r=state.rush;
 const visor=$('visor');
 const seal=display.seal;
 visor.hidden=!view.first||seal===0;
 if(!visor.hidden){
  visor.style.setProperty('--seal',String(seal));
  const speed=r?r.speed:Math.hypot(p.vx,p.vy,p.vz);
  const mph=String(Math.round(speed*2.237));
  const info=r?r.burst?'Boost':'Ring Rush':p.jetpack||p.jetJump?'Alt '+Math.round(p.y)+' m':'Speed';
  if($('flightInfo').textContent!==info)$('flightInfo').textContent=info;
  if($('velocity').textContent!==mph){
   $('velocity').textContent=mph;
   $('speedReadout').style.setProperty('--speed',min(100,Math.round(100*speed/(r?42:16)))+'%')
  }
 }
 document.body.classList.toggle('racing',!!r);
 bikeButton.hidden=!canRide(state);
 $('map').setAttribute('aria-label',r?'Speed and lap progress':'Map of power rings and aliens');
 if(state.stage!==lastNote){
  lastNote=state.stage;
  const dial=$('pitch');
  dial.firstElementChild.textContent=noteName();
  dial.lastElementChild.textContent='Lv '+(state.stage+1);
  dial.setAttribute('aria-label',chapter());
  if(lastNote&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
   dial.animate([{transform:'scale(1.19)',background:'#2a8fd8'},{transform:'scale(1)'}],{duration:480})
 }
 document.body.toggleAttribute('data-cut',p.slash>0);
 document.body.toggleAttribute('data-win',state.done==='won');
 if(!r&&!bladeTip&&state.points>0&&state.time>tipTime&&!p.jetpack&&!state.done){
  hint(touch()?'Swipe from ⚡ to swing your sword!':'Press E to swing your sword!',2.3,'Close combat');bladeTip=true
 }
 if(enabled&&mode==='play'&&!document.hidden)setThrust(state.done?0:p.thrust);
 document.body.classList.toggle('flying',p.jetpack);
 const action=r||p.jetpack?'Boost':state.points>=jumpCost?'Jet jump':'Jump';
 if($('jumpText').textContent!==action){$('jump').setAttribute('aria-label',action);$('jumpText').textContent=action}
 const streak=r?.chain?(r.chain-1)%10+1:0;
 const cells=r?10:launchCost;
 if($('fuel').childElementCount!==cells)$('fuel').innerHTML='<i></i>'.repeat(cells);
 const fuel=r?streak:p.jetpack?Math.round(p.thrust*launchCost):min(state.points,launchCost);
 const label=r?r.chain?r.chain+' in a row':'Grab 10 to boost':p.jetpack?(p.boost?'Boost':'Thrust'):state.jetpack.active?'Launch ready':'Jetpack '+fuel+'/'+launchCost;
 if($('fuelLabel').textContent!==label)$('fuelLabel').textContent=label;
 $('jetHud').classList.toggle('full',fuel===cells);
 for(let i=0;i<cells;i++)$('fuel').children[i].classList.toggle('lit',i<fuel);
 const full=p.armor===5,armLabel=full?'Super Blast':'Armor '+p.armor+'/5';
 if($('superText').textContent!==armLabel)$('superText').textContent=armLabel;
 $('super').classList.toggle('full',full);
 $('super').classList.toggle('explain',state.time<armorTip&&!full&&!state.done);
 if($('super').getAttribute('aria-disabled')!==String(!full))$('super').setAttribute('aria-disabled',String(!full));
 $('charge').classList.toggle('active',p.power>0);
 const total=goldTotal(state);
 if($('count').textContent!==''+total){
  $('count').textContent=total;
  if(total&&(!r||r.chain%10===0)&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
   $('total').animate([{transform:'scale(1)'},{transform:'scale(1.11)',borderColor:'#ffe77e'},{transform:'scale(1)'}],{duration:290,easing:'ease-out'})
 }
 for(let i=0;i<5;i++){
  hearts.children[i].classList.toggle('lost',i>=p.hp);
  bars[i].classList.toggle('lit',i<Math.ceil(p.power/1.2));
  $('armor').children[i].classList.toggle('lit',i<p.armor)
 }
 $('attack').classList.toggle('super',p.power>0);
 $('flash').style.opacity=Math.min(.84,p.hurt*1.95);
 if(p.jetpack&&!state.done){
  const next=flightTarget(state);
  if(p.z-next.z<3.6&&Math.abs(p.x-next.x)>2.65)hint(p.x>next.x?'← Steer left':'Steer right →',.15);
 }
 if(!r&&!state.done&&state.jetpack.active&&state.time>=tipTime)hint('Follow the blue diamond to launch!',Infinity);
 $('hint').style.opacity=state.time<tipTime?1:0;
 if(r){rushMeter(r);return}
 if($('skyCount').textContent!==''+state.passed)$('skyCount').textContent=state.passed;
 map.setTransform(1,0,0,1,135,135);map.clearRect(-135,-135,270,270);
 if(view.first&&!p.jetpack)map.rotate(-view.yaw);
 radar(map,p,s);
 for(let i=0;i<12;i++){
  const angle=i*PI/6+PI/2;
  map.beginPath();map.arc(0,0,127,angle-.229,angle+.229);
  map.strokeStyle=i<campaign.earned?'#ffdb42':i===state.stage?'#6bffff':'#334c74';
  map.lineWidth=9;map.stroke()
 }
 if(p.jetpack){
  // Show the full slalom on the flight map and brighten the next hoop.
  const mx=x=>x*4.2,mz=z=>(z+51)*2.1;
  const path=[...state.gates,state.pickups.at(-1)];
  map.beginPath();map.moveTo(mx(state.jetpack.x),mz(state.jetpack.z));
  for(const g of path)map.lineTo(mx(g.x),mz(g.z));
  map.strokeStyle='#bcf4ff9c';map.lineWidth=4;map.stroke();
  for(const e of state.aliens)if(e.hp>0)disk(mx(e.x),mz(e.z),6,'#ff487c');
  for(const [i,g] of path.entries()){
   const dx=mx(g.x),dz=mz(g.z);
   if(g.taken){disk(dx,dz,5,'#a8d6df88');continue}
   if(i===state.passed)disk(dx,dz,16+4*sin(state.time*6),g.aerial?'#ffd93899':'#20f6ff70');
   disk(dx,dz,10,g.aerial?'#ffcf19':'#59fcff');disk(dx,dz,5,'#0a3568')
  }
  map.translate(mx(p.x),mz(p.z));
 }else{
 if(state.jetpack.active){
  const j=state.jetpack;map.save();map.translate(s*j.x,s*j.z);map.rotate(PI/4);
  disk(0,0,16+4*sin(state.time*6),'#33ffff44');map.fillStyle='#05ffff';map.fillRect(-9,-9,18,18);
  map.lineWidth=2.4;map.strokeStyle='#fff';map.strokeRect(-9,-9,18,18);map.restore()
 }
 for(const r of state.pickups)if(!r.taken&&(!r.aerial||p.jetpack)){
  if(r.aerial)disk(s*r.x,s*r.z,16+4*sin(state.time*6),'#ffd43870');
  disk(s*r.x,s*r.z,8,'#ffcf19');map.lineWidth=1.4;map.strokeStyle='#fff7a4';map.stroke();disk(s*r.x,s*r.z,3.5,'#734007')
 }
 for(const a of state.aliens)if(a.hp>0){
  map.save();map.translate(s*a.x,s*a.z);map.rotate(PI/4);
  map.fillStyle='#ff4478';map.fillRect(-6,-6,12,12);map.strokeStyle='#ff9dbb';map.strokeRect(-6,-6,12,12);map.restore()
 }
 map.translate(s*p.x,s*p.z);
 }
 map.rotate(view.first?-(PI-(p.jetpack?0:view.yaw)):-p.angle);
 if(view.first){
  map.beginPath();map.moveTo(0,0);map.arc(0,0,45,PI/2-.67,PI/2+.67);map.closePath();
  map.fillStyle='#9effff60';map.fill()
 }
 disk(0,0,12,'#113767');
 map.beginPath();map.moveTo(0,17);map.lineTo(-10,-10);map.lineTo(0,-6);map.lineTo(10,-10);map.closePath();map.strokeStyle='#061c56';map.lineWidth=4;map.stroke();map.fillStyle='#fff';map.fill();
}
function hint(message,duration,chapter=''){introducing=false;$('chapter').textContent=chapter;$('tip').textContent=message;tipTime=state.time+duration}
function setMode(next){
 clear();stopPitch();mode=next;document.body.dataset.mode=mode;
 $('tuner').hidden=mode!=='tune';$('gameui').inert=mode==='tune';
 $('shade').hidden=true;$('tools').inert=false;$('home').inert=false;
 audio();
 if(mode==='play')$('view').focus({preventScroll:true})
 if(mode==='home'){document.body.removeAttribute('data-win');document.body.removeAttribute('data-cut')}
}
function modal(tag,title,detail,label,action,restart=false){
 $('keyInfo').hidden=$('inspect').hidden=mode!=='home'&&mode!=='pause';
 $('dialog').classList.remove('artifact','award');
 $('dialog').classList.toggle('options',mode==='pause'||mode==='home');
 $('proceed').disabled=false;
 $('back').hidden=false;$('back').onclick=home;
 $('perspective').hidden=$('lefty').hidden=mode!=='home'&&mode!=='pause';
 $('kicker').textContent=tag;$('headline').textContent=title;$('details').innerHTML=detail;
 $('proceed').textContent=label;$('proceed').onclick=action;$('restart').hidden=!restart;
 $('tools').inert=true;$('home').inert=true;$('shade').hidden=false;$('proceed').focus({preventScroll:true})
}
function controlText(){
 if(state.rush&&mode==='pause')return 'Steer left and right. '+(touch()?'Tap the <b>arrows</b>':'Press <b>Space</b>')+' to boost. Pull back for half a second to return to the island.';
 const ground=view.first&&(mode==='home'||!state.player.jetpack);
 if(touch()){
  const move='Move with the <b>'+(lefty?'right':'left')+' stick</b>. ';
  const aim=ground?'Aim with the <b>'+(lefty?'left':'right')+' stick</b>. Keep your thumb on it to auto-fire. Aim near an alien and the crosshairs turn gold. ':'';
  return move+aim+'Tap the <b>arrows</b> to jump or boost. Hold <b>⚡</b> to fire. Swipe from <b>⚡</b> to swing your sword.'
 }
 return 'Move with <b>'+(lefty?'IJKL':'WASD')+'</b>. '+(ground?'Drag or use <b>← →</b> to turn. ':'')+'Press <b>Space</b> to jump or boost. Hold <b>F</b> to fire. Press <b>E</b> to swing your sword and <b>V</b> to switch view.'
}
const controls=()=>'<p data-controls>'+controlText()+'</p>';
const battle=()=>'<p>Beat <b>5 aliens</b> to charge your armor. '+(touch()?'Tap <b>Super Blast</b>':'Press <b>Q</b> for <b>Super Blast</b>')+' when you’re ready.</p>';
const mission='<p>Collect <b>8 gold rings</b> for takeoff. Fly through <b>6 blue rings</b> and tune the note at the final gold ring. Beat <b>1 alien</b> or grab <b>2 gold rings</b> to unlock <b>Ride</b> for optional bonus laps.</p>';
const showTuner=createTuner($('tuner'),{
 sound:cents=>playPitch(state.tuning-1,cents),
 complete(){
  if(mode!=='tune'||!state.tuning)return;
  setMode('play');world.lockTone();
  display.draw(0);hud();last=performance.now()
 },
 back(){if(mode==='tune')pause(true,false)}
});
function beginTuning(){
 setMode('tune');$('tools').inert=true;
 showTuner(noteName(),state.tuning,stages[state.stage].name);
 playPitch(state.tuning-1);
 if(state.tuning===notes.length)prepareGuitar()
}
// Some embedded browsers leave the outer sheet in charge of system
// gestures. Use native fullscreen when offered and otherwise stay inline.
let gameFullscreen=false;
function expand(){
 if(!touch()||navigator.standalone||matchMedia('(display-mode: standalone)').matches||
   document.fullscreenElement||document.webkitFullscreenElement)return;
 const root=document.documentElement;
 try{
  if(document.fullscreenEnabled&&root.requestFullscreen){
   root.requestFullscreen({navigationUI:'hide'}).then(()=>{gameFullscreen=true}).catch(()=>{})
  }else if(document.webkitFullscreenEnabled&&root.webkitRequestFullscreen){
   root.webkitRequestFullscreen();gameFullscreen=true
  }
 }catch{}
}
function refreshHome(){
 const i=campaign.next;
 $('stageName').textContent=stageLabel(i);
 $('startText').textContent=i?'Continue':'Play'
}
function home(){
 if(mode!=='home')rescue.forget();
 setMode('home');switchView(false);refreshHome();$('launch').focus({preventScroll:true});
 if(gameFullscreen){
  gameFullscreen=false;
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  else if(document.webkitFullscreenElement)document.webkitExitFullscreen?.()
 }
}
function play(index=campaign.next){
 if(!display||!campaign.playable(index))return;
 rescue.forget();
 const changed=state.stage!==index;
 setLevel(index);world.reset(index);view.reset();
 if(changed)radar=createRadar();
 display.reset();bladeTip=campaign.earned>0;justEarned=false;
 armorTip=finish=0;music.currentTime=0;setMode('play');expand();
 hint(index===0?'Grab a gold ring for your jetpack!':'Collect 8 gold rings for takeoff.',4,introLabel());introducing=true;
 hud();display.draw(0);last=performance.now()
}
function pause(reopen=false,welcome=reopen){
 if((mode!=='play'&&!reopen)||state.done)return;
 setMode('pause');
 if(welcome){
  const label=chapter();
  modal(label,'Welcome back','<p><b>'+goldTotal(state)+' gold rings</b> &nbsp;·&nbsp; '+state.kills+'/7 aliens</p><p>Pick up where you left off.</p>','Resume',resume,true);
  return
 }
 if(state.rush){
  modal(chapter(),'Ring Rush','<p>Steer your bike into aliens to knock them out. Chain <b>10 rings</b> to boost. Collect <b>20</b> in a lap for a shield.</p>'+controls(),'Resume',resume,true);
  return
 }
 const guide=state.tuning?'<p>Resume to tune <b>'+notes[state.tuning-1]+'</b> and '+(state.tuning===12?'open the universe':'light your sword')+'.</p>':state.player.jetpack?'<p>Steer through <b>6 blue rings</b>, then the big <b>gold ring</b>. '+heroName()+' handles the climb.</p>':state.jetpack.active?'<p>Run to the <b>blue launch pad</b>. The remaining gold rings will follow you into the sky.</p>':mission;
 modal(chapter(),'Paused',guide+controls()+battle(),'Resume',resume,true)
}
function resume(){setMode('play');expand();last=performance.now();if(state.tuning)beginTuning()}
function swordMarkup(){
 const keys=notes.map((n,i)=>'<button type="button" class="'+(i<campaign.earned?'on':'')+'" aria-label="Play '+n+'">'+n+'</button>').join('');
 return '<div class="swordShow"><canvas id="bladeView" width="1120" height="405" aria-label="Sword with '+campaign.earned+' of 12 symbols lit"></canvas></div>'+
  '<div class="cells">'+keys+'</div>'
}
// Previewing a symbol never changes the sword's permanent lights.
function listenToSword(reverse=false){
 const frame=$('bladeView').parentElement;
 frame.querySelector('.echo')?.remove();
 const echo=document.createElement('div');
 echo.className='echo';echo.setAttribute('aria-hidden','true');echo.hidden=true;
 frame.append(echo);
 $('details').querySelectorAll('.cells button').forEach((button,i)=>{
  button.onclick=()=>{
   playPitch(i);
   echo.style.left=(33.26+4.185*(i+.5))+'%';
   echo.innerHTML='<svg viewBox="-54 -54 108 108" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"><path d="'+(reverse?orbit(i):emblems[i])+'"/></svg>';
   echo.hidden=false;
   const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
   if(!still)echo.animate([{opacity:0,transform:'translate(-50%,22%) scale(.68)'},{opacity:1,transform:'translate(-50%,0) scale(1)'}],{duration:150});
   clearTimeout(echo.timer);
   echo.timer=setTimeout(()=>echo.hidden=true,1350)
  }
 })
}
function displayAward(){
 $('dialog').classList.add('award');
 const canvas=$('bladeView');
 display.inspect(canvas,false);listenToSword();
 if(!justEarned||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const before=canvas.cloneNode(false);
 before.removeAttribute('id');before.setAttribute('aria-hidden','true');
 canvas.parentElement.prepend(before);
 display.inspect(before,false,campaign.earned-1);
 // Sweep the new light across the section just tuned. The two views
 // come directly from the same physical weapon worn by the hero.
 const pos=33.26+4.185*(campaign.earned-1);
 canvas.animate([{clipPath:'inset(0 '+(100-pos)+'% 0 0)'},{clipPath:'inset(0 '+(95-pos)+'% 0 0)',offset:.74},{clipPath:'inset(0 0% 0 0)'}],{duration:840,delay:180,fill:'backwards'});
 const chip=$('details').querySelectorAll('.cells button')[state.stage];
 chip.animate([{background:'#183155',color:'#acbcdc'},{transform:'scale(1.28)',background:'#fff9bc',offset:.64},{transform:'scale(1)'}],{duration:720,delay:195,fill:'backwards'})
}
function results(){
 const won=state.done==='won',final=state.stage===notes.length-1;
 setMode(state.done);
 const seconds=state.time.toFixed(1);
 let record=false;
 if(won)try{
  const key='skybreak-best-'+state.stage;
  const best=+localStorage.getItem(key);
  if(!best||state.time<best){record=!!best;localStorage.setItem(key,state.time)}
 }catch{}
 const stats='<p class="scoreline"><b>'+goldTotal(state)+'</b> gold' + (state.bonus?' (+'+state.bonus+' bonus)':'') + ' · <b>'+state.passed+'/6</b> blue · <b>'+state.kills+'/7</b> aliens</p>';
 if(!won){
  modal(chapter(),'Try again!',stats+'<p>Hold <b>'+(touch()?'⚡':'F')+'</b> for automatic fire.</p>','Retry',()=>play(state.stage));
  return
 }
 const earned=campaign.earned,action=final?'Play again':'Next level';
 const next=final?'The sword is fully lit.':'Next up · '+stageLabel(state.stage+1);
 const title=final?'Universe unlocked!':noteName()+' tuned!';
 const line='<p class="litCount"><b>'+earned+'/12</b> symbols lit · '+(record?'New best · ':'')+seconds+'s</p>';
 modal(chapter(),title,swordMarkup()+line+stats+'<p class="upNext">'+next+'</p>',action,()=>play(final?0:state.stage+1));
 displayAward()
}
$('launch').onclick=()=>play();$('restart').onclick=()=>play(state.stage);
$('back').onclick=home;$('pause').onclick=()=>pause();
$('help').onclick=()=>modal(heroName()+'  /  Skybreak','How to play',(heroName()==='Scarlett'?'<p>Scarlett is an angel warrior. Her cat <b>Charlie</b> runs beside her and flies when she takes off.</p>':'')+controls()+mission+battle(),'Play',()=>play());
function viewArtifact(key,fromHome=false){
 const paused=mode==='pause',recovered=$('headline').textContent==='Welcome back';
 const goBack=()=>{if(paused)pause(true,recovered);else if(fromHome)home();else $('help').onclick()};
 let reverse=false;
 function showFace(){
  $('kicker').textContent=reverse?'Circle of fifths':'Twelve symbols';
  $('swordClue').textContent=reverse?'The stars mark notes a fifth apart.':'Tap a note to hear it and see its symbol.';
  display.inspect($('bladeView'),reverse);listenToSword(reverse)
 }
 if(key){
  const buttons=notes.map((n,i)=>'<button aria-label="'+stageLabel(i)+'" class="pitchKey '+(i<campaign.earned?'lit':campaign.playable(i)?'available':'locked')+'" style="--a:'+(i*30+180)+'deg">'+n+'</button>').join('');
  let selected=paused?state.stage:campaign.next;
  const choose=i=>{
   selected=i;
   $('circle').querySelector('strong').textContent='Lv '+(i+1);
   $('circle').querySelector('small').textContent=notes[i]+' '+modes[i];
   $('circle').querySelectorAll('button').forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
   $('selectedLevel').textContent=stages[i].name;
   $('gateInfo').textContent=!campaign.playable(i)?'Tune '+notes[i-1]+' to unlock':i<campaign.earned?'Tuned · '+campaign.earned+'/12 lit':'Tune '+notes[i]+' to light the next symbol';
   $('proceed').disabled=!campaign.playable(i);
   $('proceed').textContent=!campaign.playable(i)?'Locked':paused&&state.stage===i?'Resume':i<campaign.earned?'Replay':'Play'
  };
  modal('Twelve levels','Circle of fifths','<div id="circle">'+buttons+'<div class="stageCore"><strong></strong><small></small></div></div><p class="chosen"><b id="selectedLevel"></b><span id="gateInfo"></span></p>','Play',()=>{
   if(paused&&selected===state.stage)resume();
   else if(campaign.playable(selected))play(selected)
  });
  $('circle').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{playPitch(i);choose(i)});
  choose(selected)
 }else modal('',heroName()+'’s sword',swordMarkup()+'<p id="swordClue"></p><p><b>'+campaign.earned+'/12</b> symbols lit'+(campaign.earned===12?'':' · Tune '+notes[campaign.earned]+' next')+'</p>','Turn over',()=>{reverse=!reverse;showFace()});
 $('keyInfo').hidden=$('inspect').hidden=$('perspective').hidden=$('lefty').hidden=true;
 $('dialog').classList.remove('options');$('dialog').classList.add('artifact');
 $('back').onclick=goBack;
 if(!key)showFace()
}
$('levels').onclick=()=>viewArtifact(true,true);
$('inspect').onclick=()=>viewArtifact(false);
$('keyInfo').onclick=()=>viewArtifact(true);
function loop(now){
 requestAnimationFrame(loop);
 if(mode==='studio'||mode==='home'){studioFrame(now);return}
 if(mode!=='play'||document.hidden)return;
 const dt=clamp((now-last)*.001,0,.09);last=now;
 if(!state.done){
  for(const id of blasts){
   const owner=owners.get(id);
   if(!owner.swung&&now>=owner.fireAt)owner.held=fire=true
  }
  const turn=view.first&&!state.player.jetpack&&!state.rush;
  const rotate=keys.has('ArrowRight')-keys.has('ArrowLeft');
  if(turn&&head)view.lookStick(head,dt);
  else if(turn&&rotate)view.look(rotate*dt*1.88);
  const input={x:x+down('KeyD',turn?null:'ArrowRight','KeyL')-down('KeyA',turn?null:'ArrowLeft','KeyJ'),z:z+down('KeyS','ArrowDown','KeyK')-down('KeyW','ArrowUp','KeyI'),fire:fire||keys.has('KeyF')||(!lefty&&keys.has('KeyK')),jump};
  const n=max(1,Math.ceil(dt*60));
  if(!state.rush)view.steer(input,state.player.jetpack,state,dt,head!==null||looking!==null);
  const auto=head&&!slash&&!superQueued&&!blasts.size;
  const target=view.aimShot(input,state,auto);
  $('sight').classList.toggle('locked',!!target);
  input.super=superQueued;
  for(let i=0;i<n;i++){
   const swing=state.player.slash;
   input.slash=!!slash&&!swing;
   if(input.slash){input.slashDir=slash;slash=0}
   const speed=swing>.125&&swing<.355 ? .42 : swing>0 ? .74 : 1;
   world.advance(speed*dt/n,input);input.jump=input.super=false
  }
  jump=fire=superQueued=false
 }else{
  // Follow the key turn on screen, even on slower phones or after a tab switch.
  const cue=finaleDuration-strumAt;
  if(finish>cue&&finish-dt<=cue)openGate();
  finish-=dt;
  if(finish<=0){results();return}
 }
 display.draw(dt);hud()
}
function problem(){
 $('problem').hidden=false;$('problem').textContent='EVO needs 3D graphics. Open the game in a recent version of Safari or Chrome with WebGL enabled.'
}
try{
 const saved=rescue.stage();
 const initial=campaign.playable(saved)?saved:campaign.next;
 if(initial){setLevel(initial);world.reset(initial);radar=createRadar()}
 display=createRenderer($('view'),state,campaign,view);
 studioFrame=createStudio(display,setMode,campaign);
 display.bikeIcon(bikeButton.querySelector('canvas'));
 if(rescue.restore(state,view)){
  display.reset(true);hud();pause(true)
 }
 display.draw(0);
 $('launch').disabled=false;refreshHome();
 requestAnimationFrame(loop)
}catch(e){problem();console.error(e)}
$('view').addEventListener('webglcontextlost',e=>{e.preventDefault();interrupt()});
$('view').addEventListener('webglcontextrestored',()=>{display?.draw(0)});
