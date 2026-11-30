const fs=require('fs'),vm=require('vm');
const parts=['ffx-core.js','ffx-game.js','ffx-entities.js'].map(f=>fs.readFileSync(f,'utf8'));
const ctx={Math,Date,console,window:{},document:{},performance:{now:()=>0}};
ctx.window=ctx; vm.createContext(ctx);
const analysis=`
const stdev=a=>{const m=a.reduce((s,v)=>s+v,0)/a.length;return Math.sqrt(a.reduce((s,v)=>s+(v-m)**2,0)/a.length);};
const lvl=new Level();
for(let era=0;era<4;era++){
  lvl.configureForEra(era);
  const P=lvl.platforms;
  const surf=P.filter(p=>p.bedrock && p.y < DEEP_FLOOR_Y+430).sort((a,b)=>a.x-b.x);
  const ys=surf.map(p=>p.y); const minY=Math.min(...ys),maxY=Math.max(...ys);
  const deep=P.find(p=>p.bedrock && p.y>=DEEP_FLOOR_Y+430);
  let gaps=0; for(let i=1;i<surf.length;i++) if(surf[i].x > surf[i-1].x+surf[i-1].w+1) gaps++;
  const catchAll = deep && deep.x<=0 && deep.x+deep.w>=MANOR_INTERIOR_WIDTH;
  const heights=P.filter(p=>!p.shaft && !p.bedrock && (p.region==='sky'||p.region==='rooftop') && p.y < -240);
  const hx=heights.map(p=>p.x), hy=heights.map(p=>p.y);
  const shaft=P.filter(p=>p.shaft && p.x>=1600 && p.x<2600).sort((a,b)=>a.y-b.y);
  let maxGap=0; const gapSet=new Set();
  for(let i=1;i<shaft.length;i++){const g=shaft[i].y-shaft[i-1].y; maxGap=Math.max(maxGap,g); gapSet.add(g);}
  console.log('era '+era+': BEDROCK surf='+surf.length+' ySpread='+Math.round(maxY-minY)+' yStdev='+stdev(ys).toFixed(1)+' horizGaps='+gaps+' catchAll='+catchAll+' | HEIGHTS n='+heights.length+' xStdev='+Math.round(stdev(hx))+' yStdev='+Math.round(stdev(hy))+' | SHAFT ledges='+shaft.length+' maxVgap='+maxGap+' distinctGaps='+gapSet.size);
}
`;
vm.runInContext(parts.join('\n')+analysis, ctx);

// content-spread check
const g=new Game(); g.startNewRun();
for(let era=0;era<4;era++){
  g.eraIndex=era; g.configureForEra(era); 
  const cs=g.concerns.map(c=>c.x), fs=g.lesserFolk.filter(f=>f.x<MANOR_INTERIOR_WIDTH).map(f=>f.x);
  const span=a=>a.length?Math.round(Math.max(...a)-Math.min(...a)):0;
  const arc=g.concerns.filter(c=>c.category==='arcane').length, mun=g.concerns.filter(c=>c.category==='mundane').length;
  console.log('era '+era+': concerns='+g.concerns.length+' (mun '+mun+'/arc '+arc+') xSpan='+span(cs)+' maxX='+Math.round(Math.max(...cs))+' | interiorFolk='+fs.length+' xSpan='+span(fs));
}
