/* perf_probe.mjs — measure the stutter in the REAL Windows executable.
 *
 * Faithful or Fickle · (c) 2026 Douglas P. Stoothoff
 *
 * Douglas, 2026-09-18: "find out why in the windows executable it seems to
 * stutter-lag every few seconds". This launches the packaged exe with a
 * remote-debugging port, attaches CDP, and for a soak:
 *   - records every animation frame's delta (the stutter is a frame that
 *     takes 100 ms instead of 16), with wall time, so the PERIOD is measured
 *   - counts and times every persistence write (localStorage.setItem on a
 *     watched key -> IPC -> main-process fsync) and stamps when it happened
 *   - samples the JS heap so a GC sawtooth is visible
 *   - runs the V8 sampling profiler and reports the heaviest self-time
 *     functions and the longest single samples (a long sample = a long task)
 * then correlates: which events sit inside the long frames.
 *
 *   node tools/perf_probe.mjs [--exe "dist-desktop/win-unpacked/Faithful or Fickle.exe"]
 *                             [--soak 40] [--play] [--report _out/perf.json]
 *
 * --play presses the keys that start a run after the splash, so scoring
 * (and therefore the best-score save path) is exercised, not just attract.
 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const A = process.argv.slice(2);
const arg = (n, d) => { const i = A.indexOf('--' + n); return i >= 0 && A[i + 1] && !A[i + 1].startsWith('--') ? A[i + 1] : d; };
const flag = (n) => A.includes('--' + n);
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXE = path.resolve(ROOT, arg('exe', 'dist-desktop/win-unpacked/Faithful or Fickle.exe'));
const SOAK = Number(arg('soak', '40'));
const PORT = Number(arg('port', '9339'));
const REPORT = arg('report', path.join(ROOT, '_out', 'perf-probe.json'));

if (!fs.existsSync(EXE)) { console.error('no exe at ' + EXE); process.exit(2); }
const child = spawn(EXE, ['--remote-debugging-port=' + PORT], { stdio: 'ignore', windowsHide: false });
const kill = () => { try { if (process.platform === 'win32') spawnSync('taskkill', ['/F', '/T', '/PID', String(child.pid)], { stdio: 'ignore' }); else child.kill(); } catch (e) {} };
process.on('exit', kill);

let target = null;
for (let i = 0; i < 120 && !target; i++) {
  await new Promise(r => setTimeout(r, 500));
  try {
    const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    target = list.find(t => t.type === 'page' && /^fof:\/\//.test(t.url)) || list.find(t => t.type === 'page');
  } catch (e) {}
}
if (!target) { console.error('no debug target'); kill(); process.exit(1); }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((ok, bad) => { ws.onopen = ok; ws.onerror = bad; });
let seq = 0; const pending = new Map(); const events = [];
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pending.has(d.id)) { const p = pending.get(d.id); pending.delete(d.id); d.error ? p.bad(new Error(d.error.message)) : p.ok(d.result); }
  else if (d.method) events.push(d);
};
const call = (method, params) => new Promise((ok, bad) => { const id = ++seq; pending.set(id, { ok, bad }); ws.send(JSON.stringify({ id, method, params: params || {} })); setTimeout(() => { if (pending.has(id)) { pending.delete(id); bad(new Error('CDP timeout ' + method)); } }, 15000); });
const ev = async (expr) => { const r = await call('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception && r.exceptionDetails.exception.description)); return r.result.value; };

await call('Runtime.enable'); await call('Page.enable'); await call('Performance.enable'); await call('Profiler.enable');
/* wait for the game object */
for (let i = 0; i < 60; i++) { if (await ev('!!(window.phaserGame || window.game || document.querySelector("canvas"))')) break; await new Promise(r => setTimeout(r, 500)); }
console.log('attached to ' + target.url + '  exe ' + path.basename(EXE));

/* the instruments */
await ev(`(function(){
  if (window.__ft) return;
  var F = window.__ft = { t0: performance.now(), frames: [], saves: [], setItems: [], long: [] };
  var last = performance.now();
  (function loop(now){ var dt = now - last; last = now; F.frames.push(dt); if (dt > 40) F.long.push({ at: now - F.t0, dt: dt }); requestAnimationFrame(loop); })(performance.now());
  var oSet = localStorage.setItem;
  localStorage.setItem = function(k, v){ var t = performance.now(); var r = oSet.call(localStorage, k, v); F.setItems.push({ at: t - F.t0, key: String(k), bytes: String(v).length, ms: performance.now() - t }); return r; };
  var d = window.fofDesktop;
  if (d && d.save) { try { var oSave = d.save.bind(d); Object.defineProperty(window, '__fofSave', { value: oSave }); } catch (e) {} }
})()`);
/* wrap the desktop save through the persist layer: count round trips */
await ev(`(function(){ var d = window.fofDesktop; if (!d || !d.save || d.__wrapped) return 'no-desktop'; try {
  var o = d.save; var w = function(name, json){ var t = performance.now(); var p = o.call(d, name, json); p.then(function(){ window.__ft.saves.push({ at: t - window.__ft.t0, name: name, bytes: String(json).length, ms: performance.now() - t }); }, function(){}); return p; };
  Object.defineProperty(d, 'save', { value: w, configurable: true }); d.__wrapped = 1; return 'wrapped'; } catch (e) { return 'frozen: ' + e.message; } })()`).then(r => console.log('desktop save hook: ' + r));

/* keys */
const key = async (k, code) => { for (const type of ['keyDown', 'keyUp']) await call('Input.dispatchKeyEvent', { type, key: k, code, windowsVirtualKeyCode: code === 'Enter' ? 13 : code === 'Space' ? 32 : 0 }); await new Promise(r => setTimeout(r, 400)); };
if (flag('play')) { console.log('starting a run'); await call('Page.bringToFront'); await new Promise(r => setTimeout(r, 4000)); await key(' ', 'Space'); await new Promise(r => setTimeout(r, 1500)); await key(' ', 'Space'); await key('Enter', 'Enter'); await new Promise(r => setTimeout(r, 2000)); console.log('mode: ' + await ev('window.game&&window.game.gameMode')); await ev('window.__ft.t0=performance.now();window.__ft.frames=[];window.__ft.long=[];'); }

/* profile the soak */
const PROFILE = !flag('no-profile');
if (PROFILE) { await call('Profiler.setSamplingInterval', { interval: Number(arg('sample-us', '1000')) }); await call('Profiler.start'); }
const heap = [];
const hold = flag('play') ? setInterval(() => { call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }).catch(() => {}); }, 900) : null;
for (let s = 0; s < SOAK; s++) {
  await new Promise(r => setTimeout(r, 1000));
  try { const m = await call('Performance.getMetrics'); const h = m.metrics.find(x => x.name === 'JSHeapUsedSize');
    const g = await ev('(function(){var g=window.game;return g?JSON.stringify({mode:g.gameMode,perf:g.perfLevel,ema:+(g.perf&&g.perf.ema||0).toFixed(1),ents:g.entities&&g.entities.length,track:window.musicManager&&window.musicManager.currentTrackId||null}):null})()');
    heap.push({ at: s + 1, mb: +(h.value / 1048576).toFixed(1), game: g ? JSON.parse(g) : null }); } catch (e) {}
  if (flag('play') && s % 3 === 2) await key(' ', 'Space');
}
if (hold) clearInterval(hold);
const prof = PROFILE ? (await call('Profiler.stop')).profile : { nodes: [], samples: [], timeDeltas: [] };
const F = await ev('JSON.stringify(window.__ft)').then(JSON.parse);

/* ---- analysis ---------------------------------------------------------- */
const frames = F.frames.slice(60);
const sorted = frames.slice().sort((a, b) => a - b);
const pct = (p) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
const longFrames = F.long;
/* period between long frames */
const gaps = []; for (let i = 1; i < longFrames.length; i++) gaps.push((longFrames[i].at - longFrames[i - 1].at) / 1000);
const median = (a) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
/* which events fall inside long frames */
const inside = (list) => list.filter(e => longFrames.some(l => e.at >= l.at - l.dt - 5 && e.at <= l.at + 5)).length;
/* profiler: self time by function, and the longest single samples */
const nodes = new Map(); prof.nodes.forEach(n => nodes.set(n.id, n));
const self = new Map(); const longest = [];
for (let i = 0; i < prof.samples.length; i++) {
  const n = nodes.get(prof.samples[i]); const dt = (prof.timeDeltas[i] || 0) / 1000;
  const name = (n.callFrame.functionName || '(anonymous)') + ' ' + path.basename(n.callFrame.url || '') + ':' + n.callFrame.lineNumber;
  self.set(name, (self.get(name) || 0) + dt);
  if (dt > 30) longest.push({ ms: +dt.toFixed(1), fn: name });
}
const topSelf = [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([fn, ms]) => ({ fn, ms: Math.round(ms) }));
/* heap sawtooth: drops of more than 8 MB between seconds = a major GC */
const gcs = []; for (let i = 1; i < heap.length; i++) if (heap[i - 1].mb - heap[i].mb > 8) gcs.push({ at: heap[i].at, freedMB: +(heap[i - 1].mb - heap[i].mb).toFixed(1) });

const perfChanges = []; for (let i = 1; i < heap.length; i++) if (heap[i].game && heap[i - 1].game && heap[i].game.perf !== heap[i - 1].game.perf) perfChanges.push({ at: heap[i].at, from: heap[i - 1].game.perf, to: heap[i].game.perf });
const trackChanges = []; for (let i = 1; i < heap.length; i++) if (heap[i].game && heap[i - 1].game && heap[i].game.track !== heap[i - 1].game.track) trackChanges.push({ at: heap[i].at, to: heap[i].game.track });
const out = { perfChanges, trackChanges,
  exe: EXE, url: target.url, soakS: SOAK, play: flag('play'),
  frames: { n: frames.length, meanMs: +(frames.reduce((a, b) => a + b, 0) / frames.length).toFixed(2), p50: +pct(0.5).toFixed(1), p95: +pct(0.95).toFixed(1), p99: +pct(0.99).toFixed(1), max: +sorted[sorted.length - 1].toFixed(1) },
  longFrames: { count: longFrames.length, perMinute: +(longFrames.length / (SOAK / 60)).toFixed(1), medianGapS: median(gaps), worst: longFrames.slice().sort((a, b) => b.dt - a.dt).slice(0, 8) },
  saves: { count: F.saves.length, medianMs: median(F.saves.map(s => s.ms)), maxMs: F.saves.length ? Math.max(...F.saves.map(s => s.ms)) : null, insideLongFrames: inside(F.saves), byName: F.saves.reduce((m, s) => (m[s.name] = (m[s.name] || 0) + 1, m), {}) },
  setItems: { count: F.setItems.length, insideLongFrames: inside(F.setItems), byKey: F.setItems.reduce((m, s) => (m[s.key] = (m[s.key] || 0) + 1, m), {}) },
  heap: { samples: heap, majorGCs: gcs },
  profile: { topSelfMs: topSelf, longestSamples: longest.sort((a, b) => b.ms - a.ms).slice(0, 12) }
};
fs.mkdirSync(path.dirname(REPORT), { recursive: true });
fs.writeFileSync(REPORT, JSON.stringify(out, null, 1));
console.log(JSON.stringify({ perfChanges, trackChanges, frames: out.frames, longFrames: { count: out.longFrames.count, perMinute: out.longFrames.perMinute, medianGapS: out.longFrames.medianGapS }, saves: { count: out.saves.count, medianMs: out.saves.medianMs, maxMs: out.saves.maxMs, insideLong: out.saves.insideLongFrames }, setItems: out.setItems, majorGCs: gcs.length }, null, 1));
console.log('top self time:'); out.profile.topSelfMs.forEach(r => console.log('  ' + String(r.ms).padStart(6) + ' ms  ' + r.fn));
console.log('longest samples:'); out.profile.longestSamples.forEach(r => console.log('  ' + String(r.ms).padStart(6) + ' ms  ' + r.fn));
console.log('worst frames:', JSON.stringify(out.longFrames.worst));
console.log('report ' + REPORT);
kill();
process.exit(0);
