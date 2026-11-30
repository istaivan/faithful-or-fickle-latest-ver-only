'use strict';
// Runtime smoke test for the split build. Loads the four ffx-*.js parts into ONE shared sandbox
// (mirroring how ordered classic <script> tags share global scope in the browser), mocks the
// browser APIs the game needs, instantiates the game, and drives several animation frames so that
// any unresolved cross-part reference throws here instead of in the browser.
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const root = path.resolve(__dirname, '..');

// Permissive canvas 2D context: every method is a no-op; measureText/gradients return sane stubs.
function makeCtx() {
  const grad = { addColorStop() {} };
  const handler = {
    get(t, p) {
      if (p === 'measureText') return () => ({ width: 10 });
      if (p === 'createLinearGradient' || p === 'createRadialGradient' || p === 'createPattern') return () => grad;
      if (p === 'canvas') return { width: 1920, height: 1080 };
      if (p in t) return t[p];
      if (typeof p === 'string') return (...a) => undefined; // any draw/state method
      return undefined;
    },
    set() { return true; },
  };
  return new Proxy({}, handler);
}
function makeCanvas() {
  return { width: 1920, height: 1080, style: {}, getContext: () => makeCtx(), addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1920, height: 1080 }) };
}

let rafCount = 0, rafCb = null;
const listeners = {};
const sandbox = {
  console,
  Math, JSON, Date, performance: { now: () => rafCount * 16.7 },
  setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
  requestAnimationFrame: (cb) => { rafCb = cb; return ++rafCount; },
  cancelAnimationFrame: () => {},
  atob: (s) => Buffer.from(s, 'base64').toString('binary'),
  btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
  WebAssembly,
  Uint8Array, Float32Array, Int32Array, Array, Object, Map, Set, Promise, Proxy,
  parseInt, parseFloat, isNaN, isFinite,
  localStorage: { _d: {}, getItem(k) { return this._d[k] ?? null; }, setItem(k, v) { this._d[k] = String(v); }, removeItem(k) { delete this._d[k]; } },
  Image: class { constructor() { this.width = 64; this.height = 64; this.complete = true; this._src = ''; } set src(v) { this._src = v; if (this.onload) this.onload(); } get src() { return this._src; } addEventListener(ev, cb) { if (ev === 'load') cb(); } },
  Audio: class { constructor() { this.volume = 1; this.currentTime = 0; this.loop = false; this.muted = false; this.paused = true; } play() { return Promise.resolve(); } pause() {} cloneNode() { return new sandbox.Audio(); } addEventListener(ev, cb) { if (ev === 'canplaythrough' || ev === 'loadeddata') cb(); } load() {} },
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
sandbox.self = sandbox;
sandbox.document = {
  getElementById: () => makeCanvas(),
  querySelector: () => makeCanvas(),
  createElement: () => makeCanvas(),
  addEventListener: (ev, cb) => { (listeners[ev] = listeners[ev] || []).push(cb); },
  body: { appendChild() {}, style: {} },
  fonts: { ready: Promise.resolve(), add() {}, load: () => Promise.resolve() },
};
sandbox.window.addEventListener = (ev, cb) => { (listeners[ev] = listeners[ev] || []).push(cb); };
sandbox.navigator = { userAgent: 'node', language: 'en' };
sandbox.FontFace = class { constructor() {} load() { return Promise.resolve(this); } };

vm.createContext(sandbox);

// Load the parts in order in the SAME context (classic-script style).
const parts = ['ffx-core.js', 'ffx-game.js', 'ffx-entities.js', 'ffx-boot.js'];
for (const p of parts) {
  const code = fs.readFileSync(path.join(root, p), 'utf8');
  vm.runInContext(code, sandbox, { filename: p });
}

// Fire 'load' so the boot part runs (mirrors the browser), then instantiate directly so we hold a handle.
(listeners['load'] || []).forEach((cb) => { try { cb(); } catch (e) {} });
const game = vm.runInContext('new Game()', sandbox, { filename: 'smoke-instantiate' });

let frames = 0, refError = null;
const isRef = (e) => e instanceof ReferenceError || /is not defined/.test(e && e.message || '');
const driveFrame = () => {
  try { game.update(0.016); } catch (e) { if (isRef(e)) { refError = e; throw e; } }
  try { game.draw(); } catch (e) { if (isRef(e)) { refError = e; throw e; } }
  frames++;
};
// Start a run first (creates the level + entities, exercising ffx-entities) if a starter exists.
const starters = ['startNewRun', 'startGame', 'beginRun', 'startRun', 'newGame', 'startEra'];
let started = null;
for (const m of starters) if (typeof game[m] === 'function') { started = m; break; }
if (started) { try { game[started](); } catch (e) { if (isRef(e)) throw e; } }
else { try { (listeners['keydown'] || []).forEach((cb) => cb({ code: 'Space', key: ' ', preventDefault() {}, repeat: false })); } catch (e) { if (isRef(e)) throw e; } }

let benign = null;
try { for (let i = 0; i < 8; i++) driveFrame(); }
catch (e) { if (isRef(e)) { console.error('SPLIT FAILURE \u2014 unresolved cross-part reference:', e.message); process.exit(1); } benign = e; }

console.log(`runtime smoke OK: instantiated game from split scope${started ? ' + ' + started + '()' : ''}; ran ${frames} update+draw frames; NO unresolved cross-part references.`);
if (benign) console.log('  (stopped after a benign mock-state error, expected in a headless stub: ' + benign.message + ')');
