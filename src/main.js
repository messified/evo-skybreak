import {createWorld,clamp,flightTarget} from './world.js';
import {createRenderer} from './render.js';
import {launchCost,jumpCost} from './layout.js';
import {createRadar} from './radar.js';
import {startStick,steer} from './thumb.js';
import {createRescue} from './rescue.js';
const $=id=>document.getElementById(id);
const {sin,min,max,PI}=Math;
let mode='home',display,finish=0,tipTime=0,last=0,armorTip=0;
const island='Level 1 · Spark Island',relay='Level 2 · Sky Relay';
const world=createWorld((kind,origin)=>{
 display?.event(kind,origin);effect(kind);
 if(kind==='equip')hint('Jetpack on! Charge it with gold rings.',2.7,island);
 if(kind==='destroy'&&state.kills===1)armorTip=state.time+3;
 if(kind==='jumpready')hint('Jet jump unlocked! '+(touch()?'Tap the arrows.':'Press Space.'),2.2);
 if(kind==='power')hint('Shield up! Faster blasts!',1.6);
 if(kind==='ready')hint('Jetpack charged! Run to the blue pad.',3.1,island);
 if(kind==='jetpack')hint('Fly through 6 blue rings to power the beacon!',3.1,relay);
 if(kind==='gate'&&state.passed===state.gates.length)hint('Fly through gold to relight the beacon!',Infinity,relay);
 if(kind==='hurt'&&!state.player.jetpack&&!state.jetpack.active)hint('Hold '+(touch()?'⚡':'F')+' to blast aliens!',1.65);
 if(kind==='charged')hint(touch()?'Tap Super Blast when you’re ready!':'Press Q to unleash Super Blast!',2.45,'Armor charged');
 if(kind==='super')hint('Super Blast!',.86);
 if(kind==='won'||kind==='lost'){rescue.forget();finish=kind==='won'?2.65:.7;hint('',0)}
});
const state=world.state;
const rescue=createRescue();
const touch=()=>document.body.classList.contains('touch');
let lefty=false;
try{lefty=localStorage.getItem('skybreak-lefty')==='yes'}catch{}
function applyLayout(){
 document.body.classList.toggle('lefty',lefty);
 $('lefty').setAttribute('aria-checked',String(lefty));
 $('moveKeys').textContent=lefty?'Arrows':'WASD';
 const move=$('details').querySelector('[data-move]');
 if(move)move.textContent=movementLabel()
}
const movementLabel=()=>touch()?(lefty?'right stick':'left stick'):(lefty?'arrow keys or IJKL':'WASD or arrow keys');
$('lefty').onclick=()=>{
 clear();lefty=!lefty;applyLayout();
 try{localStorage.setItem('skybreak-lefty',lefty?'yes':'no')}catch{}
};
applyLayout();
if(navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches)document.body.classList.add('touch');
window.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')document.body.classList.add('touch')},true);
const music=new Audio('__MUSIC__');music.loop=true;music.volume=.29;
let enabled=true,ctx,engine;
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
function audio(){
 if(!enabled||mode!=='play'||document.hidden){music.pause();setThrust(0);return}
 try{ctx??=new (window.AudioContext||window.webkitAudioContext)();ctx.resume().catch(()=>{});}catch{}
 music.play().catch(()=>{});
}
function tone(a,b,life,gain=.07,type='sine',offset=0){
 if(!enabled||!ctx)return;
 const t=ctx.currentTime+offset,osc=ctx.createOscillator(),g=ctx.createGain();
 osc.type=type;osc.frequency.setValueAtTime(a,t);osc.frequency.exponentialRampToValueAtTime(b,t+life);
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(gain,t+.009);g.gain.exponentialRampToValueAtTime(.0001,t+life);
 osc.connect(g);g.connect(ctx.destination);osc.start(t);osc.stop(t+life+.01)
}
function effect(kind){
 switch(kind){
 case 'step':{
  const p=state.player;
  const left=Math.floor((p.stride+.51)/PI)%2;
  tone(left?121:104,47,.079,.044*p.move,'triangle');
  tone(left?490:415,137,.038,.012*p.move,'triangle',.009);break
 }
 case 'jump':tone(240,790,.24,.08,'triangle');break;
 case 'jetjump':tone(65,340,.39,.17,'triangle');tone(155,940,.31,.024,'sawtooth');break;
 case 'equip':tone(90,520,.22,.09,'triangle');tone(182,78,.17,.15,'triangle',.13);break;
 case 'land':tone(130,52,.13,.08,'triangle');break;
 case 'blast':tone(730,95,.16,.076,'triangle');tone(125,49,.12,.12);break;
 case 'pew':tone(410,118,.36,.036,'triangle');break;
 case 'hit':tone(192,46,.12,.09,'triangle');break;
 case 'destroy':tone(238,29,.37,.18,'triangle');tone(98,32,.34,.14);tone(340,510+state.player.armor*160,.32,.073,'sine',.13);break;
 case 'charged':tone(155,1530,.72,.095,'triangle');tone(860,2120,.4,.047,'sine',.37);break;
 case 'super':tone(85,1390,.13,.065,'sawtooth');tone(221,27,.88,.33,'sine',.075);tone(104,26,1.08,.2,'triangle',.14);tone(1630,46,.72,.054,'sawtooth',.09);break;
 case 'pickup':tone(1010,1100,.15,.115);tone(1550,1600,.27,.08,'sine',.063);break;
 case 'power':tone(207,1840,.66,.1,'triangle');tone(780,1950,.63,.072,'sine',.11);break;
 case 'ready':tone(370,800,.3,.11,'triangle');tone(610,1320,.47,.11,'sine',.14);break;
 case 'jetpack':tone(85,635,1.43,.21,'triangle');tone(47,176,1.12,.12,'sine');tone(415,2060,.91,.046,'sawtooth',.1);break;
 case 'boost':tone(150,990,.49,.12,'triangle');tone(102,46,.65,.15);break;
 case 'gate':tone(370,1220,.22,.085,'triangle');tone(1160,1640,.24,.064,'sine',.07);tone(88,280,.45,.12,'triangle');break;
 case 'hurt':tone(173,55,.38,.097,'sawtooth');break;
 case 'won':tone(270,1650,.76,.12,'triangle');tone(800,2330,1.05,.09,'sine',.27);break;
 case 'lost':tone(320,50,.77,.09,'triangle')
 }
}
$('sound').onclick=()=>{
 enabled=!enabled;$('sound').setAttribute('aria-pressed',enabled);
 try{localStorage.setItem('skybreak-mute',enabled?'no':'yes')}catch{}
 audio();tone(550,740,.16);$('sound').blur()
};
const keys=new Set(),blasts=new Set(),jumps=new Set(),knob=$('stick').firstElementChild;
const owners=new Map();
let blurTimer=0;
function cancelBlur(){
 if(blurTimer){clearTimeout(blurTimer);blurTimer=0}
}
let stick=null,x=0,z=0,jump=false,fire=false,superQueued=false;
function queueSuper(){
 if(mode==='play'&&!state.done&&state.player.armor===5&&!state.shock)superQueued=true
}
$('super').onclick=e=>{if(e.detail===0)queueSuper();$('super').blur()};
function rest(){
 x=z=0;stick=null;knob.style.transform='';$('stick').classList.remove('active')
}
function clear(){
 cancelBlur();
 for(const [id,{node}] of owners)if(node.hasPointerCapture(id))node.releasePointerCapture(id);
 owners.clear();
 rest();keys.clear();blasts.clear();jumps.clear();jump=fire=superQueued=false;
 state.player.jumpBuffer=0;
 for(const id of ['attack','jump'])$(id).classList.remove('down')
}
function move(e){
 if(!owners.has(e.pointerId))return;
 cancelBlur();
 if(e.pointerType==='mouse'&&!e.buttons){release(e);return}
 if(stick?.id!==e.pointerId)return;
 ({x,z}=steer(stick,e,innerWidth,innerHeight));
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
 if(steering){
  if(stick)return;
  stick=startStick(id,$('stick').getBoundingClientRect(),e,node===$('stick'),finger);
  $('stick').classList.add('active');
  move(e)
 }else if(node===$('jump')){
  jump=true;jumps.add(id);node.classList.add('down')
 }else{fire=true;blasts.add(id);$('attack').classList.add('down')}
}
function release(e){
 const id=e.pointerId,owner=owners.get(id);
 if(!owner)return;
 if(e.type==='lostpointercapture'&&e.target!==owner.node)return;
 owners.delete(id);
 const cancelled=e.type==='pointercancel'||e.type==='touchcancel';
 if(stick?.id===id)rest();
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
for(const id of ['view','stick','attack','jump','super'])$(id).addEventListener('pointerdown',press);
window.addEventListener('pointermove',move,true);
for(const action of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(action,release,true);

// Cancel browser pan, zoom and pull-to-refresh at the start of gameplay
// gestures. Leave buttons in the toolbar and scrollable dialogs usable.
function keepOnStage(e){
 if(mode!=='play'||!e.cancelable)return;
 if(e.type==='touchstart'&&$('tools').contains(e.target))return;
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
 if(e.metaKey||e.altKey||e.ctrlKey)return;
 if(e.code==='Escape'||(e.code==='KeyP'&&mode!=='home')){
  if(e.repeat)return;
  if(mode==='play')pause();
  else if(mode==='pause')resume();
  else if(!$('shade').hidden)home();
  return
 }
 if(mode==='home'&&$('shade').hidden&&e.code==='Enter'&&e.target===document.body&&!e.repeat){$('launch').click();return}
 if(mode==='play'&&e.code==='KeyQ'){e.preventDefault();if(!e.repeat)queueSuper();return}
 if(mode!=='play'||!arrows.includes(e.code))return;
 e.preventDefault();keys.add(e.code);
 if(!e.repeat&&(e.code==='Space'||(!lefty&&e.code==='KeyJ')))jump=true;
 if(e.code==='KeyF'||(!lefty&&e.code==='KeyK'))fire=true
});
window.addEventListener('keyup',e=>keys.delete(e.code));
// Browser chrome can briefly take focus during a long drag. Never simulate
// a pause-button press for that. Pause immediately on a real app switch.
function interrupt(){
 if(mode==='play'||mode==='pause')rescue.save(state);
 clear();pause();music.pause();setThrust(0)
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
const radar=createRadar();
function disk(x,z,r,c){map.beginPath();map.arc(x,z,r,0,PI*2);map.fillStyle=c;map.fill()}
function hud(){
 const p=state.player,s=4.6;
 if(enabled&&!document.hidden)setThrust(state.done?0:p.thrust);
 document.body.classList.toggle('flying',p.jetpack);
 const action=p.jetpack?'Boost':state.points>=jumpCost?'Jet jump':'Jump';
 if($('jumpText').textContent!==action){$('jump').setAttribute('aria-label',action);$('jumpText').textContent=action}
 const fuel=p.jetpack?Math.round(p.thrust*launchCost):min(state.points,launchCost);
 const label=p.jetpack?(p.boost?'Boost':'Thrust'):state.jetpack.active?'Launch ready':'Jetpack '+fuel+'/'+launchCost;
 if($('fuelLabel').textContent!==label)$('fuelLabel').textContent=label;
 $('jetHud').classList.toggle('full',fuel===launchCost);
 for(let i=0;i<launchCost;i++)$('fuel').children[i].classList.toggle('lit',i<fuel);
 const full=p.armor===5,armLabel=full?'Super Blast':'Armor '+p.armor+'/5';
 if($('superText').textContent!==armLabel)$('superText').textContent=armLabel;
 $('super').classList.toggle('full',full);
 $('super').classList.toggle('explain',state.time<armorTip&&!full&&!state.done);
 if($('super').getAttribute('aria-disabled')!==String(!full))$('super').setAttribute('aria-disabled',String(!full));
 $('charge').classList.toggle('active',p.power>0);
 if($('count').textContent!==''+state.points){
  $('count').textContent=state.points;
  if(state.points&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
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
 if(!state.done&&state.jetpack.active&&state.time>=tipTime)hint('Follow the blue diamond to launch!',Infinity);
 $('hint').style.opacity=state.time<tipTime?1:0;
 if($('skyCount').textContent!==''+state.passed)$('skyCount').textContent=state.passed;
 map.setTransform(1,0,0,1,135,135);map.clearRect(-135,-135,270,270);
 radar(map,p,s);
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
 map.rotate(-p.angle);disk(0,0,12,'#113767');
 map.beginPath();map.moveTo(0,17);map.lineTo(-10,-10);map.lineTo(0,-6);map.lineTo(10,-10);map.closePath();map.strokeStyle='#061c56';map.lineWidth=4;map.stroke();map.fillStyle='#fff';map.fill();
}
function hint(message,duration,chapter=''){$('chapter').textContent=chapter;$('tip').textContent=message;tipTime=state.time+duration}
function setMode(next){
 clear();mode=next;document.body.dataset.mode=mode;
 $('shade').hidden=true;$('tools').inert=false;$('home').inert=false;
 audio();
 if(mode==='play')$('view').focus({preventScroll:true})
}
function modal(tag,title,detail,label,action,restart=false){
 $('lefty').hidden=mode!=='home'&&mode!=='pause';
 $('kicker').textContent=tag;$('headline').textContent=title;$('details').innerHTML=detail;
 $('proceed').textContent=label;$('proceed').onclick=action;$('restart').hidden=!restart;
 $('tools').inert=true;$('home').inert=true;$('shade').hidden=false;$('proceed').focus({preventScroll:true})
}
const controls=()=>'<p>Move with the <b data-move>'+movementLabel()+'</b>. '+(touch()?'Tap the <b>arrows</b> to jump or boost. Hold <b>⚡</b> to fire.':'Press <b>Space</b> to jump or boost. Hold <b>F</b> or click to fire.')+'</p>';
const battle=()=>'<p>Beat <b>5 aliens</b> to charge your armor. '+(touch()?'Tap <b>Super Blast</b>':'Press <b>Q</b> for <b>Super Blast</b>')+' when you’re ready.</p>';
const mission='<p>Get your jetpack with <b>1 gold ring</b>. Jet jump at <b>4</b>. At <b>8</b>, head to the <b>blue launch pad</b>.</p><p>Fly through <b>6 blue rings</b> and the last gold ring to light the sky beacon.</p>';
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
function home(){
 if(mode!=='home')rescue.forget();
 setMode('home');$('launch').focus({preventScroll:true});
 if(gameFullscreen){
  gameFullscreen=false;
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  else if(document.webkitFullscreenElement)document.webkitExitFullscreen?.()
 }
}
function play(){
 if(!display)return;
 rescue.forget();
 world.reset();display.reset();armorTip=finish=0;music.currentTime=0;setMode('play');expand();
 hint('The beacon’s out! Grab a ring to get your jetpack.',5,island);
 hud();display.draw(0);last=performance.now()
}
function pause(recovered=false){
 if((mode!=='play'&&!recovered)||state.done)return;
 setMode('pause');
 if(recovered){
  const label=state.player.jetpack?relay:island;
  modal(label,'Welcome back','<p><b>'+state.points+'/20 gold rings</b> &nbsp;·&nbsp; '+state.kills+'/7 aliens</p><p>Pick up where you left off.</p>','Resume',resume,true);
  return
 }
 const guide=state.player.jetpack?'<p>Steer through <b>6 blue rings</b>, then the big <b>gold ring</b>. EVO handles the climb.</p>':state.jetpack.active?'<p>Run to the <b>blue launch pad</b>. The remaining gold rings will follow you into the sky.</p>':mission;
 modal(state.player.jetpack?relay:island,'Paused',guide+controls()+battle(),'Resume',resume,true)
}
function resume(){setMode('play');expand();last=performance.now()}
function results(){
 const won=state.done==='won';
 setMode(state.done);
 const seconds=state.time.toFixed(1);
 let record=false;
 if(won)try{
  const best=+localStorage.getItem('skybreak-relay-best');
  if(!best||state.time<best){record=!!best;localStorage.setItem('skybreak-relay-best',state.time)}
 }catch{}
 const stats='<p><b>'+state.points+'/20 gold</b> &nbsp;·&nbsp; '+state.passed+'/6 blue &nbsp;·&nbsp; '+state.kills+'/7 aliens</p>';
 const perfect=state.points===20&&state.kills===7;
 modal(won?(record?'New best time':'Sky Relay complete'):'Shield down',won?(perfect?'Perfect clear!':'Beacon lit!'):'Try again!',stats+(won?'<p>Sky beacon restored in <b>'+seconds+' seconds</b></p>':'<p>Hold <b>'+(touch()?'⚡':'F')+'</b> for automatic fire.</p>'),won?'Play again':'Retry',play)
}
$('launch').onclick=$('restart').onclick=play;$('back').onclick=home;$('pause').onclick=()=>pause();
$('help').onclick=()=>modal('EVO  /  Skybreak','How to play',controls()+mission+battle(),'Play',play);
function loop(now){
 requestAnimationFrame(loop);
 if(mode!=='play'||document.hidden)return;
 const dt=clamp((now-last)*.001,0,.09);last=now;
 if(!state.done){
  const input={x:x+down('KeyD','ArrowRight','KeyL')-down('KeyA','ArrowLeft','KeyJ'),z:z+down('KeyS','ArrowDown','KeyK')-down('KeyW','ArrowUp','KeyI'),fire:fire||!!blasts.size||keys.has('KeyF')||(!lefty&&keys.has('KeyK')),jump};
  const n=max(1,Math.ceil(dt*60));
  input.super=superQueued;
  for(let i=0;i<n;i++){world.advance(dt/n,input);input.jump=input.super=false}
  jump=fire=superQueued=false
 }else{finish-=dt;if(finish<=0){results();return}}
 display.draw(dt);hud()
}
function problem(){
 $('problem').hidden=false;$('problem').textContent='EVO needs 3D graphics. Open the game in a recent version of Safari or Chrome with WebGL enabled.'
}
try{
 display=createRenderer($('view'),state);
 if(rescue.restore(state)){
  display.reset(true);hud();pause(true)
 }
 display.draw(0);
 $('launch').disabled=false;$('startText').textContent='Play';
 requestAnimationFrame(loop)
}catch(e){problem();console.error(e)}
$('view').addEventListener('webglcontextlost',e=>{e.preventDefault();interrupt()});
$('view').addEventListener('webglcontextrestored',()=>{display?.draw(0)});
