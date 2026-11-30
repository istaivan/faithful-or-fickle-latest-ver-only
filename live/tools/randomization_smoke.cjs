// randomization_smoke.cjs — regression guard for the per-run randomization package (v7.30+).
// Proves that two different run seeds produce a different world (decor + structure + strata tints) at EVERY era,
// while a single run stays internally stable (frozen time). Run: `node tools/randomization_smoke.cjs`.
// Exits non-zero on any regression so it can gate the build ritual.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.resolve(__dirname, '..');

// A ctx that accumulates a checksum of every draw-call coordinate, so two renders are comparable.
function recCtx(state) {
    const c = {}; const acc = (...xs) => { for (const x of xs) { if (typeof x === 'number' && isFinite(x)) state.sum = (state.sum * 1.0000001 + Math.round(x * 7)) >>> 0; } };
    ['moveTo', 'lineTo', 'fillRect', 'strokeRect', 'arc', 'ellipse', 'quadraticCurveTo', 'bezierCurveTo', 'arcTo', 'rect', 'translate', 'drawImage'].forEach(m => c[m] = (...a) => acc(...a));
    ['save', 'restore', 'beginPath', 'closePath', 'fill', 'stroke', 'clip', 'rotate', 'scale', 'setTransform', 'setLineDash', 'clearRect'].forEach(m => c[m] = () => {});
    c.createLinearGradient = () => ({ addColorStop() {} }); c.createRadialGradient = () => ({ addColorStop() {} }); c.measureText = () => ({ width: 10 });
    return new Proxy(c, { get: (o, k) => k in o ? o[k] : 0, set: (o, k, v) => { o[k] = v; return true; } });
}
const OUT = {};
const ctx = { Math, Date: { now: () => 424242 }, console, JSON }; // frozen time => animation can't create spurious diffs
ctx.window = ctx; ctx.requestAnimationFrame = () => 0; ctx.addEventListener = () => {}; ctx.removeEventListener = () => {}; ctx.OUT = OUT; ctx.recCtx = recCtx;
ctx.Image = class { constructor() { this.width = 64; this.height = 64; } set src(v) {} }; ctx.Audio = class { play() { return { catch() {} }; } };
ctx.document = { getElementById: () => ({ getContext: () => recCtx({ sum: 0 }), style: {}, addEventListener() {} }), createElement: () => ({ getContext: () => recCtx({ sum: 0 }) }), addEventListener() {}, body: { appendChild() {} } };
ctx.localStorage = { getItem: () => null, setItem() {} }; ctx.performance = { now: () => 0 }; ctx.setTimeout = () => 0; ctx.setInterval = () => 0; ctx.cancelAnimationFrame = () => 0;
vm.createContext(ctx);
const parts = ['ffx-core.js', 'ffx-game.js', 'ffx-entities.js'].map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n');
vm.runInContext(parts + `
;(function () {
  function decorSum(runSeed, camY) {
    const g = new Game(); g.runSeed = runSeed; g.eraSeeds = ERA_DATA.map((_, i) => hashSeed(runSeed + ':era:' + i));
    g.eraIndex = 2; g.perfLevel = 0; g.gameMode = GAME_MODE.PLAYING;
    const st = { sum: 0 }; g.ctx = recCtx(st);
    g.assets.fxExoDeepStrata = { width: 1536, height: 280 }; g.assets.fxExoSkyStrata = { width: 1536, height: 280 };
    g.camera = { x: 6000, y: camY }; g.drawExoticBackdrops(); return st.sum;
  }
  function structSig(eraIndex, runSeed) {
    const L = new Level(); L.configureForEra(eraIndex, hashSeed(runSeed + ':era:' + eraIndex));
    let pos = 0, biome = 0; for (const p of L.platforms) { pos = (pos * 1.0000001 + Math.round(p.x) + Math.round(p.y) * 3 + Math.round(p.w) * 7) >>> 0; biome = (biome * 1.0000001 + ((p.biome || 0) + 1) * ((Math.round(p.y) % 97) + 1)) >>> 0; }
    return { pos, biome, n: L.platforms.length };
  }
  OUT.decDeepA = decorSum(hashSeed('A'), 28000); OUT.decDeepB = decorSum(hashSeed('B'), 28000);
  OUT.decSkyA = decorSum(hashSeed('A'), -16000); OUT.decSkyB = decorSum(hashSeed('B'), -16000);
  OUT.decDeepA2 = decorSum(hashSeed('A'), 28000); // same seed again => must match (stable within a run)
  OUT.eras = {}; for (let e = 0; e < 4; e++) { const a = structSig(e, 'A'), b = structSig(e, 'B'); OUT.eras[e] = { layout: a.pos !== b.pos, tint: a.biome !== b.biome }; }
  OUT.erasDistinct = new Set([0, 1, 2, 3].map(e => structSig(e, 'A').pos)).size === 4;
})();
`, ctx);

const checks = [];
checks.push(['decor deep differs per run', OUT.decDeepA !== OUT.decDeepB]);
checks.push(['decor sky differs per run', OUT.decSkyA !== OUT.decSkyB]);
checks.push(['decor stable within a run', OUT.decDeepA === OUT.decDeepA2]);
for (let e = 0; e < 4; e++) { checks.push([`era ${e} layout differs per run`, OUT.eras[e].layout]); checks.push([`era ${e} tints differ per run`, OUT.eras[e].tint]); }
checks.push(['four eras mutually distinct', OUT.erasDistinct]);

let ok = true;
for (const [name, pass] of checks) { console.log((pass ? 'PASS' : 'FAIL') + '  ' + name); if (!pass) ok = false; }
console.log(ok ? '\nrandomization smoke OK' : '\nrandomization smoke FAILED');
process.exit(ok ? 0 : 1);
