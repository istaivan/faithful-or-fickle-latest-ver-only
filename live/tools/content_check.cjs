'use strict';
const fs=require('fs'),vm=require('vm'),path=require('path');
const root=path.resolve(__dirname,'..');
const ctxProxy=()=>{const grad={addColorStop(){}};return new Proxy({},{get(t,p){if(p==='measureText')return()=>({width:10});if(/createLinear|createRadial|createPattern/.test(p))return()=>grad;if(p==='canvas')return{width:1920,height:1080};if(p in t)return t[p];if(typeof p==='string')return()=>undefined;return undefined;},set(){return true;}});};
const canvas=()=>({width:1920,height:1080,style:{},getContext:()=>ctxProxy(),addEventListener(){},getBoundingClientRect:()=>({left:0,top:0,width:1920,height:1080})});
const listeners={};
const sb={console,Math,Date,JSON,Array,Object,String,Number,Boolean,isNaN,parseInt,parseFloat,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,requestAnimationFrame:()=>0,performance:{now:()=>0},
  Image:class{constructor(){this.width=64;this.height=64;}set src(v){if(this.onload)this.onload();}decode(){return Promise.resolve();}addEventListener(e,c){if(e==='load')c();}},
  Audio:class{constructor(){this.volume=1;}play(){return Promise.resolve();}pause(){}cloneNode(){return new sb.Audio();}addEventListener(e,c){if(e==='canplaythrough'||e==='loadeddata')c();}load(){}},
  localStorage:{getItem:()=>null,setItem(){},removeItem(){}},fetch:()=>Promise.reject(new Error('no net')),WebAssembly:{instantiate:()=>Promise.reject(new Error('x'))},atob:s=>Buffer.from(s,'base64').toString('binary'),btoa:s=>Buffer.from(s,'binary').toString('base64')};
sb.window=sb;sb.globalThis=sb;sb.self=sb;
sb.document={createElement:t=>t==='canvas'?canvas():{style:{},getContext:()=>ctxProxy(),appendChild(){},addEventListener(){}},getElementById:()=>canvas(),body:{appendChild(){},style:{}},addEventListener(){},querySelector:()=>null,fonts:{add(){},ready:Promise.resolve()}};
sb.window.addEventListener=(e,c)=>{(listeners[e]=listeners[e]||[]).push(c);};
sb.navigator={userAgent:'node',language:'en'};sb.FontFace=class{constructor(){}load(){return Promise.resolve(this);}};
vm.createContext(sb);
for(const p of ['ffx-core.js','ffx-game.js','ffx-entities.js','ffx-boot.js']) vm.runInContext(fs.readFileSync(path.join(root,p),'utf8'),sb,{filename:p});
(listeners['load']||[]).forEach(cb=>{try{cb();}catch(e){}});
const game=vm.runInContext('new Game()',sb,{filename:'inst'});
const hashSeed=vm.runInContext('hashSeed',sb);
const MW=vm.runInContext('MANOR_INTERIOR_WIDTH',sb);
const span=a=>a.length?Math.round(Math.max(...a)-Math.min(...a)):0;
function report(runSeed,label){
  game.runSeed=runSeed; game.eraSeeds=[0,1,2,3].map(i=>hashSeed(runSeed+':era:'+i));
  for(let era=0;era<4;era++){
    game.eraIndex=era; game.spawnConcernMarkers(); game.spawnLesserFolkMarkers();
    const cs=game.concerns.map(c=>c.x), fs=game.lesserFolk.filter(f=>f.x<MW).map(f=>f.x);
    const arc=game.concerns.filter(c=>c.category==='arcane').length, mun=game.concerns.length-arc;
    const t1=cs.filter(x=>x<MW/3).length,t2=cs.filter(x=>x>=MW/3&&x<2*MW/3).length,t3=cs.filter(x=>x>=2*MW/3).length;
    console.log(`${label} era ${era}: concerns=${game.concerns.length} (mun ${mun}/arc ${arc}) maxX=${Math.round(Math.max(...cs))}/${MW} thirds=[${t1},${t2},${t3}] | interiorFolk=${fs.length} xSpan=${span(fs)}`);
  }
}
report('runA','A');
report('runB','B'); // different seed -> must differ (never the same twice)


// --- deep liquids + precipice probe ---
const DEEP=vm.runInContext('DEEP_FLOOR_Y',sb);
const Level=vm.runInContext('Level',sb); const lvl=new Level();
game.level=lvl;
game.runSeed='runA'; game.eraSeeds=[0,1,2,3].map(i=>hashSeed('runA:era:'+i));
for(let era=0;era<4;era++){ game.eraIndex=era; lvl.configureForEra(era,game.eraSeeds[era]); game.generateDeepLiquids();
  const molten=game.liquids.filter(l=>l.kind==='molten').length, ichor=game.liquids.filter(l=>l.kind==='ichor').length;
  console.log(`liquids era ${era}: total=${game.liquids.length} molten=${molten} ichor=${ichor}`);
}
// precipice frequency across 200 seeds (era 0)
let withGap=0,two=0;
for(let s=0;s<200;s++){ const seed=hashSeed('seed'+s+':era:0'); lvl.configureForEra(0,seed);
  // count bedrock catch-all segments (gaps => more than 1 full-depth segment)
  const catchAll=lvl.platforms.filter(p=>p.bedrock && p.y>=DEEP+430);
  if(catchAll.length>1) withGap++; if(catchAll.length>2) two++;
}
console.log(`precipices: ${withGap}/200 runs have >=1 gap, ${two}/200 have 2 (era 0)`);

// --- miniboss probe ---
for(let era=0;era<4;era++){ game.eraIndex=era; game.runSeed='runA'; game.eraSeeds=[0,1,2,3].map(i=>hashSeed('runA:era:'+i));
  game.entities=[game.player||{}]; game.spawnMinibosses();
  const mbs=game.entities.filter(e=>e&&e.miniboss);
  const good=mbs.filter(e=>e.ally).length, evil=mbs.filter(e=>!e.ally).length;
  const sample=mbs[0]?`${mbs[0].name} MIG${mbs[0].attrs.might}/CUN${mbs[0].attrs.cunning}/FER${mbs[0].attrs.ferocity} hp${mbs[0].hp}`:'-';
  console.log(`minibosses era ${era}: total=${mbs.length} good=${good} evil=${evil} | sample: ${sample}`);
}

// --- height/dragon miniboss probe ---
for(let era=0;era<4;era++){ game.eraIndex=era; game.runSeed='runA'; game.eraSeeds=[0,1,2,3].map(i=>hashSeed('runA:era:'+i));
  game.entities=[]; game.spawnMinibosses();
  const dragons=game.entities.filter(e=>e.attrs&&e.attrs.wingspan!=null);
  const sky=game.entities.filter(e=>e.miniboss&&e.y<-300).length;
  const d0=dragons[0];
  console.log(`era ${era}: skyMinibosses=${sky} dragons=${dragons.length} sample=${d0?d0.name+' WNG'+d0.attrs.wingspan+' hp'+d0.hp+' breath='+(d0.firePattern==='breath')+' scale'+d0.scale.toFixed(2):'-'}`);
}
