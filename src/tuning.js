// Each level pairs a rail minimum with a starting pitch, both in cents.
// Keep the scale constant so a given drag always changes pitch equally.
const span=140;
const settings=[
 [-70,-53],[-46,68],[-86,-60],[-56,58],[-98,-79],[-40,83],
 [-78,-49],[-52,74],[-90,-69],[-62,60],[-100,-88],[-44,85]
];

export function createTuner(parent,{sound,complete,back}){
 parent.classList.add('tuneStage');
 const wave='<span class="tuneWave" aria-hidden="true">'+[10,26,42,18,32,68,100,56,30,48,25,12]
  .map(h=>'<i style="height:'+h+'%"></i>').join('')+'</span>';
 parent.innerHTML=`
  <section class="tunePanel" role="dialog" aria-modal="true" aria-labelledby="tuneTitle" aria-describedby="tuneHint">
   <header>
    <div class="tuneIndex"><span></span><i> · </i><span></span></div>
    <h2 id="tuneTitle"></h2>
   </header>
   <div class="tuneDisplay">
    ${wave}
    <button type="button" class="tuneListen">
     <strong></strong>
     <span><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M2 8h5l6-5v18l-6-5H2z"/><path d="M16 8q4 4 0 8m3-11q7 7 0 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
     </svg>Listen</span>
    </button>
    ${wave}
   </div>
   <div class="tuneDeck">
    <div id="tuneHint" role="status"></div>
    <div class="tuneControl">
     <div class="tuneRail" aria-hidden="true"><i class="tuneMark"></i><i class="tuneKnob"></i></div>
     <input class="tuneSlide" type="range" step="1" aria-describedby="tuneHint">
    </div>
    <div class="tuneLabels" aria-hidden="true"><span>Lower</span><span>Higher</span></div>
    <div class="tuneActions">
     <button type="button" class="tuneBack">Back</button>
     <button type="button" class="tuneAssist">
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M10 3q1 9 10 10-9 1-10 10Q9 14 0 13 9 12 10 3M19 0q.5 4.5 5 5-4.5.5-5 5-.5-4.5-5-5 4.5-.5 5-5"/></svg>
      Tune for me
     </button>
    </div>
   </div>
  </section>`;
 const get=selector=>parent.querySelector(selector);
 const listen=get('.tuneListen'),slide=get('.tuneSlide'),assist=get('.tuneAssist'),leave=get('.tuneBack');
 const hint=get('#tuneHint'),rail=get('.tuneRail'),knob=get('.tuneKnob');
 let low=-70,value=0,lastTone=0,timer=0,closed=true,dragging=false;
 const railX=cents=>(cents-low)*100/span+'%';
 function paint(cents){
  value=cents;
  slide.value=cents;
  slide.setAttribute('aria-valuetext',cents?Math.abs(cents)+' cents '+(cents<0?'low':'high'):'In tune');
  parent.style.setProperty('--tuneX',railX(cents));
  parent.style.setProperty('--tuneOffset',cents*.24+'%')
 }
 function hit(){
  if(closed||parent.hidden)return;
  closed=true;
  paint(0);
  parent.classList.add('tuneHit');
  hint.textContent='In tune!';
  sound(0);
  timer=setTimeout(()=>{
   timer=0;
   if(!parent.hidden&&parent.isConnected)complete()
  },510)
 }
 function change(cents,crossing=false){
  if(closed){slide.value=value;return}
  // Keep at least a fingertip-sized target, even on the smallest phones.
  // A quick drag can cross it between two events without landing inside.
  const margin=Math.max(9,Math.min(17,22*span/rail.clientWidth));
  if(Math.abs(cents)<=margin||(crossing&&cents*value<0)){hit();return}
  paint(cents);
  const now=performance.now();
  if(now-lastTone>=40){lastTone=now;sound(cents)}
 }
 slide.addEventListener('pointerdown',e=>{
  const box=knob.getBoundingClientRect();
  dragging=e.clientX>=box.left&&e.clientX<=box.right;
  lastTone=-Infinity;
  if(dragging&&!closed)sound(value)
 });
 slide.addEventListener('input',()=>{
  change(slide.valueAsNumber,dragging);
  dragging=true
 });
 listen.onclick=()=>{
  if(closed)return;
  sound(0);
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
   listen.animate([{filter:'brightness(1.6)'},{filter:'brightness(1)'}],{duration:510})
  }
 };
 assist.onclick=hit;
 leave.onclick=()=>{
  if(closed)return;
  closed=true;back()
 };
 parent.addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey)return;
  const key=e.key;
  if(key==='Tab'){
   const items=[listen,slide,leave,assist];
   items[(items.indexOf(e.target)+(e.shiftKey?3:1))%4].focus({preventScroll:true})
  }else if(key==='Escape')leave.click();
  else if(key==='Enter'&&e.target===slide)hit();
  else if(['ArrowRight','ArrowUp','ArrowLeft','ArrowDown'].includes(key)){
   const delta=key==='ArrowLeft'||key==='ArrowDown'?-7:7;
   change(Math.max(low,Math.min(low+span,value+delta)))
  }else return;
  e.preventDefault();e.stopPropagation()
 });
 return function show(note,index,name=''){
  clearTimeout(timer);
  closed=false;dragging=false;lastTone=-Infinity;
  parent.classList.remove('tuneHit');
  get('.tuneIndex span').textContent='Level '+index+' of 12';
  get('.tuneIndex i').hidden=!name;
  get('.tuneIndex span:last-child').textContent=name;
  const title=get('#tuneTitle');
  for(const label of [title,listen.querySelector('strong')]){
   label.textContent=(label===title?'Tune ':'')+note[0];
   if(note.length>1){
    const accidental=document.createElement('small');
    accidental.textContent=note.slice(1);
    label.append(accidental)
   }
  }
  const pitch=note.replace('♭',' flat').replace('♯',' sharp');
  listen.setAttribute('aria-label','Listen to '+pitch);
  slide.setAttribute('aria-label','Tune to '+pitch);
  hint.innerHTML='Slide the <b>blue orb</b> to the <b>gold ring</b>.';
  const [minimum,start]=settings[index-1];
  low=minimum;
  slide.min=low;
  slide.max=low+span;
  parent.style.setProperty('--tuneTarget',railX(0));
  paint(start);
  slide.focus({preventScroll:true})
 }
}
