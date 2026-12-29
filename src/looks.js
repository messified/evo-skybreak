// A look holds sRGB color values. Null restores the original hand-painted
// finish for a part, and -1 removes the glasses.
export const parts=['armor','hair','glow','glasses','skin'];
export const names={evo:'EVO',scarlett:'Scarlett'};
const heroKey='skybreak-hero-v1';
// Preserve existing players' EVO colors under the original key.
const lookKey=hero=>hero==='scarlett'?'skybreak-scarlett-look-v1':'skybreak-look-v1';
export function loadHero(storage=()=>window.localStorage){
 try{return storage().getItem(heroKey)==='scarlett'?'scarlett':'evo'}catch{return 'evo'}
}
export function saveHero(hero,storage=()=>window.localStorage){
 if(hero!=='evo'&&hero!=='scarlett')return false;
 try{storage().setItem(heroKey,hero);return true}catch{return false}
}
const paint=[
 ['Silver',0xdeeaff],['Gold',0xffb52b],['Crimson',0xed2245],
 ['Tangerine',0xff6e1f],['Orchid',0xfc59c4],['Violet',0x8541ef],
 ['Cobalt',0x175cff],['Lagoon',0x07d9ed],['Emerald',0x16d688],['Onyx',0x181729]
];
export const palettes={
 armor:[['Black pearl',null,'linear-gradient(135deg,#19203d 18%,#9f88bb 37%,#374467 55%,#1baabe 74%,#263151)'],...paint],
 hair:[['Solar flare',null,'linear-gradient(140deg,#fff596,#ffae00 32%,#ef2011 54%,#6b0415)'],...paint.slice(0,4),
  ['Chestnut',0x944629],...paint.slice(5)],
 glow:[['Ice',null,'#35ffff'],['Moonlight',0xffffff],['Sunbeam',0xffe224],['Fire',0xff394c],
  ['Amber',0xff871d],['Pink',0xff63e0],['UV',0xa353ff],['Plasma',0x417bff],['Aqua',0x00c9ff],['Mint',0x15ffa0],['Lime',0xbcff1c]],
 glasses:[['Midnight',null,'#121326'],['No glasses',-1,'#132c52'],...paint.slice(0,9)],
 skin:[['Original',null,'#ffbe8e'],['Porcelain',0xffe6d5],['Peach',0xffd1ad],['Sand',0xf0b580],
  ['Honey',0xd99b69],['Bronze',0xc38158],['Copper',0xb56847],['Umber',0x905232],
  ['Walnut',0x733f2c],['Mahogany',0x583024],['Ebony',0x3d231c]]
};
const angel={
 ...palettes,
 armor:[['Midnight violet',null,'linear-gradient(145deg,#7144a2,#211738 41%,#ffbf59 45%,#170f30 54%,#574682)'],...paint],
 hair:[['Cherry blaze',null,'linear-gradient(150deg,#ff4657,#d90c35 48%,#dc16ac 76%,#672ae0)'],...palettes.hair.slice(1)],
 glow:[['Neon rose',null,'#ff217b'],...palettes.glow.slice(1)],
 glasses:[['No glasses',null,'#132c52'],['Midnight',0x121326],...paint.slice(0,9)]
};
export const colorsFor=hero=>hero==='scarlett'?angel:palettes;
export function cleanLook(input){
 const result={};
 for(const part of parts){
  const c=input?.[part];
  result[part]=Number.isInteger(c)&&c>=(part==='glasses'?-1:0)&&c<=0xffffff?c:null
 }
 return result
}
export function shuffleLook(random=Math.random,hero='evo'){
 return Object.fromEntries(parts.map(part=>{
  const list=colorsFor(hero)[part],index=Math.floor(random()*list.length);
  return [part,list[index][1]]
 }))
}
export function loadLook(storage=()=>window.localStorage,hero='evo'){
 try{return cleanLook(JSON.parse(storage().getItem(lookKey(hero))))}catch{return cleanLook()}
}
export function saveLook(look,storage=()=>window.localStorage,hero='evo'){
 try{storage().setItem(lookKey(hero),JSON.stringify(cleanLook(look)));return true}catch{return false}
}
