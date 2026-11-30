/* perf_soak.mjs — a long gameplay soak of the REAL exe with a frame recorder.
 *
 * Faithful or Fickle · (c) 2026 Douglas P. Stoothoff
 *
 * Douglas, 2026-09-18: "stutter-lag every few seconds" in the Windows
 * executable. This spawns the packaged exe with a debug port, starts a run
 * with synthetic key events (window.dispatchEvent -- CDP Input.dispatchKeyEvent
 * proved to hang against this app), holds RIGHT and taps SPACE, and records:
 *   every animation frame delta (stutter = a long frame), with wall time
 *   once a second: game mode, governor level, its EMA, entity count, music
 *   track, JS heap, score; and how many persistence writes happened
 * Then it prints the long frames, the period between them, and every change
 * of governor level / music track / heap drop that sits near one.
 *
 *   node tools/perf_soak.mjs [--soak 90] [--no-play] [--profile] [--report _out/perf-soak.json]
 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const A = process.argv.slice(2);
const arg = (n, d) => { const i = A.indexOf('--' + n); return i >= 0 && A[i + 1] && !A[i + 1].startsWith('--') ? A[i + 1] : d; };
const flag = (n) => A.includes('--' + n);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXE = path.resolve(ROOT, arg('exe', 'dist-desktop/win-unpacked/Faithful or Fickle.exe'));
const SOAK = Number(arg('soak', '90')), PORT = Number(arg('port', '9351'));
const REPORT = path.resolve(ROOT, arg('report', '_out/perf-soak.json'));

spawnSync('taskkill', ['/F', '/IM', 'Faithful or Fickle.exe'], { stdio: 'ignore' }); if (flag('kill-electron')) spawnSync('taskkill', ['/F', '/IM', 'electron.exe'], { stdio: 'ignore' });
const APP = arg('app', null);   /* --exe <electron.exe> --app <project dir> runs from source */
const child = spawn(EXE, (APP ? [APP] : []).concat(['--remote-debugging-port=' + PORT]), { stdio: 'ignore', detached: false });
const kill = () => { try { spawnSync('taskkill', ['/F', '/T', '/PID', String(child.pid)], { stdio: 'ignore' }); } catch (e) {} };
process.on('exit', kill);
const log = (...a) => console.log(...a);

let target = null;
for (let i = 0; i < 90 && !target; i++) {
  await new Promise(r => setTimeout(r, 500));
  try { const l = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); target = l.find(t => t.type === 'page' && /fof:/.test(t.url)) || l.find(t => t.type === 'page'); } catch (e) {}
}
if (!target) { log('no debug target'); kill(); process.exit(1); }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((ok, bad) => { ws.onopen = ok; ws.onerror = bad; });
let seq = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { const p = pending.get(d.id); pending.delete(d.id); p(d); } else if (d.method && /crashed|detached|Page\.frameNavigated|Runtime\.executionContextsCleared/.test(d.method)) log('EVENT ' + d.method + ' ' + JSON.stringify(d.params).slice(0, 200)); };
ws.onclose = () => { log('websocket closed'); };
const call = (method, params) => new Promise((ok) => { const id = ++seq; pending.set(id, ok); ws.send(JSON.stringify({ id, method, params: params || {} })); setTimeout(() => { if (pending.has(id)) { pending.delete(id); ok({ error: { message: 'timeout ' + method } }); } }, 20000); });
const ev = async (expr) => { const r = await call('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.error) throw new Error(r.error.message); if (r.result && r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.text); return r.result && r.result.result ? r.result.result.value : undefined; };
await call('Runtime.enable'); await call('Page.enable'); await call('Inspector.enable');
for (let i = 0; i < 40; i++) { if (await ev('!!(window.game && window.game.gameMode)')) break; await new Promise(r => setTimeout(r, 500)); }
log('attached; mode ' + await ev('window.game.gameMode'));

const synth = (type, k, code, vk) => ev(`(function(){var e=new KeyboardEvent('${type}',{key:${JSON.stringify(k)},code:'${code}',keyCode:${vk},which:${vk},bubbles:true,cancelable:true});window.dispatchEvent(e);return 1;})()`);
const tap = async (k, code, vk, ms) => { await synth('keydown', k, code, vk); await new Promise(r => setTimeout(r, ms || 80)); await synth('keyup', k, code, vk); };

const shot = async (name) => { try { const r = await call('Page.captureScreenshot', { format: 'png' }); if (r.result) fs.writeFileSync(path.join(ROOT, '_out', name), Buffer.from(r.result.data, 'base64')); } catch (e) {} };
if (!flag('no-play')) {
  await new Promise(r => setTimeout(r, 3000));
  await tap(' ', 'Space', 32); await new Promise(r => setTimeout(r, 1500));
  await tap(' ', 'Space', 32); await new Promise(r => setTimeout(r, 600));
  await tap('Enter', 'Enter', 13); await new Promise(r => setTimeout(r, 2500));
  log('mode after start: ' + await ev('window.game.gameMode'));
}
/* the frame recorder + persistence counter */
await ev(`(function(){var F=window.__ft={t0:performance.now(),long:[],n:0,sum:0,sets:[]};var last=performance.now();
  (function f(t){var dt=t-last;last=t;F.n++;F.sum+=dt;if(dt>30)F.long.push([+(t-F.t0).toFixed(0),+dt.toFixed(0)]);requestAnimationFrame(f);})(performance.now());
  var o=localStorage.setItem;localStorage.setItem=function(k,v){F.sets.push([+(performance.now()-F.t0).toFixed(0),String(k),String(v).length]);return o.call(localStorage,k,v);};return 1;})()`);
if (flag('profile')) { await call('Profiler.enable'); await call('Profiler.setSamplingInterval', { interval: 1000 }); await call('Profiler.start'); }

const tl = [];
let holdRight = true;
const hold = setInterval(() => { if (holdRight) synth('keydown', 'ArrowRight', 'ArrowRight', 39).catch(() => {}); }, 600);
for (let i = 0; i < SOAK; i++) {
  await new Promise(r => setTimeout(r, 1000));
  if (!flag('no-play')) {
    if (i % 4 === 3) await tap(' ', 'Space', 32, 120);
    if (i % 11 === 10) { holdRight = !holdRight; await synth('keyup', 'ArrowRight', 'ArrowRight', 39); if (!holdRight) await synth('keydown', 'ArrowLeft', 'ArrowLeft', 37); else await synth('keyup', 'ArrowLeft', 'ArrowLeft', 37); }
  }
  try {
    const g = await ev("(function(){var g=window.game;var mm=window.musicManager||window.music||(g&&g.music)||null;return JSON.stringify({mode:g&&g.gameMode,perf:g&&g.perfLevel,ema:g&&g.perf?+g.perf.ema.toFixed(1):null,ents:g&&g.entities?g.entities.length:null,track:mm&&mm.currentTrackId||null,score:g&&g.score,mb:performance.memory?+(performance.memory.usedJSHeapSize/1048576).toFixed(1):null,lives:g&&g.lives,dead:g&&g.runDead})})()");
    tl.push(Object.assign({ t: i + 1 }, JSON.parse(g)));
  } catch (e) { tl.push({ t: i + 1, err: String(e.message).slice(0, 60) }); }
  process.stdout.write(tl[tl.length - 1].mode === 'playing' ? '.' : (tl[tl.length - 1].mode || '?')[0]);
}
clearInterval(hold);
process.stdout.write('\n');
let prof = null;
if (flag('profile')) { const r = await call('Profiler.stop'); prof = r.result && r.result.profile; }
const F = JSON.parse(await ev('JSON.stringify(window.__ft)'));
const PS = await ev('JSON.stringify(window.fofPersist?window.fofPersist.stats:null)').catch(() => 'n/a');
/* what did the page fetch while playing? (resource timing, by name, since the recorder started) */
const RES = await ev("(function(){var t0=window.__ft.t0;var m={};performance.getEntriesByType('resource').forEach(function(e){if(e.startTime<t0)return;var n=e.name.split('/').slice(3).join('/').split('?')[0];m[n]=(m[n]||0)+1;});return JSON.stringify(Object.entries(m).sort(function(a,b){return b[1]-a[1];}).slice(0,12));})()").catch(e=>'ERR '+e.message);
log('resources fetched during the soak (top): ' + RES);

/* ---- analysis ------------------------------------------------------------ */
const gaps = []; for (let i = 1; i < F.long.length; i++) gaps.push((F.long[i][0] - F.long[i - 1][0]) / 1000);
gaps.sort((a, b) => a - b);
const changes = [];
for (let i = 1; i < tl.length; i++) {
  const a = tl[i - 1], b = tl[i];
  if (a.perf !== b.perf) changes.push({ t: b.t, what: 'governor ' + a.perf + '->' + b.perf, ema: b.ema });
  if (a.track !== b.track) changes.push({ t: b.t, what: 'music ' + b.track });
  if (a.mb != null && b.mb != null && a.mb - b.mb > 6) changes.push({ t: b.t, what: 'heap -' + (a.mb - b.mb).toFixed(1) + ' MB (GC)' });
  if (a.mode !== b.mode) changes.push({ t: b.t, what: 'mode ' + b.mode });
}
/* which long frames sit within 1.5 s after a change */
const explained = F.long.map(([at, dt]) => { const near = changes.filter(c => Math.abs(c.t * 1000 - at) < 1500).map(c => c.what); const sets = F.sets.filter(s => Math.abs(s[0] - at) < dt + 20).map(s => s[1]); return { atS: +(at / 1000).toFixed(1), dt, near, sets }; });
let topSelf = [];
if (prof) {
  const nodes = new Map(); prof.nodes.forEach(n => nodes.set(n.id, n)); const self = new Map();
  for (let i = 0; i < prof.samples.length; i++) { const n = nodes.get(prof.samples[i]); const dt = (prof.timeDeltas[i] || 0) / 1000; const name = (n.callFrame.functionName || '(anon)') + ' ' + path.basename(n.callFrame.url || '') + ':' + n.callFrame.lineNumber; self.set(name, (self.get(name) || 0) + dt); }
  topSelf = [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 16).map(([fn, ms]) => ({ fn, ms: Math.round(ms) }));
}
const out = { exe: EXE, soakS: SOAK, meanFrameMs: +(F.sum / F.n).toFixed(2), frames: F.n, longFrames: F.long.length, longPerMinute: +(F.long.length / (SOAK / 60)).toFixed(1), medianGapS: gaps.length ? +gaps[gaps.length >> 1].toFixed(2) : null, worst: F.long.slice().sort((a, b) => b[1] - a[1]).slice(0, 10), explained, changes, sets: F.sets.length, setsByKey: F.sets.reduce((m, s) => (m[s[1]] = (m[s[1]] || 0) + 1, m), {}), timeline: tl, topSelf };
fs.mkdirSync(path.dirname(REPORT), { recursive: true }); fs.writeFileSync(REPORT, JSON.stringify(out, null, 1));
log('mean frame ' + out.meanFrameMs + ' ms over ' + F.n + ' frames; long (>30 ms) ' + F.long.length + ' = ' + out.longPerMinute + '/min; median gap ' + out.medianGapS + ' s');
log('worst: ' + JSON.stringify(out.worst));
log('changes: ' + JSON.stringify(changes));
log('long frames explained: ' + JSON.stringify(explained.slice(0, 40)));
log('persistence writes: ' + F.sets.length + ' ' + JSON.stringify(out.setsByKey) + '  disk: ' + PS);
if (topSelf.length) { log('top self time:'); topSelf.forEach(r => log('  ' + String(r.ms).padStart(6) + ' ms  ' + r.fn)); }
log('report ' + REPORT);
kill(); process.exit(0);
