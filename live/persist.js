(function (w) {
  /* persist.js — the watched keys of the game's localStorage mirrored to
   * files on the desktop (Steam Auto-Cloud) and left alone on the web.
   *
   * v12.20 (2026-09-19). THE STUTTER: persistSet() used to call
   * `localStorage.setItem(k, s)` -- which, by the time it ran, WAS this
   * file's own wrapper -- so every watched write recursed ~10,000 deep until
   * the stack overflowed (swallowed by the try/catch), and every level of
   * that recursion then called fofDesktop.save(): thousands of IPC file
   * writes, each an fsync and two renames on the Electron main thread, for
   * one best-score tick. The main process froze for seconds every time a
   * watched key changed; the renderer's frames hitched while it digested
   * the storm. Measured in the packaged exe by bisection (tools/perf_soak.mjs,
   * _out/fresh_probe.mjs): one setItem of 'fof:steam-achs' wedged the whole
   * app; the same file written once through fofDesktop.save did not. On the
   * web the same bug meant the ORIGINAL setter was never reached, so the
   * watched keys never persisted past the in-memory cache.
   *
   * Now: the original setter is called (origSet), never the wrapper; disk
   * writes are COALESCED per key (trailing 350 ms, one write per key per
   * burst, skipped when the value is unchanged) and flushed on
   * pagehide / the host's dps-flush; a write in flight is never overlapped
   * for the same file. */
  var KEYS = {
    familiarBestScore: 'best.json',
    familiarArcadeHighScoresV1: 'scores.json',
    ffxLibrarySeenV1: 'library.json',
    'fof:steam-achs': 'steam.json',
    'ffof:journey-index': 'journeys.json'
  };
  var cache = {};
  var hydrating = false;
  function desk() { return w.fofDesktop || null; }
  function watched(k) {
    if (KEYS[k]) return true;
    if (String(k).indexOf('ffof:journey:') === 0) return true;
    if (String(k).indexOf('ffx') === 0 || String(k).indexOf('familiar') === 0) return true;
    return false;
  }
  function fileFor(k) {
    if (KEYS[k]) return KEYS[k];
    return String(k).replace(/[^a-z0-9._-]/gi, '_') + '.json';
  }
  var origGet = localStorage.getItem.bind(localStorage);
  var origSet = localStorage.setItem.bind(localStorage);
  var origRm = localStorage.removeItem.bind(localStorage);

  /* ---- coalesced disk writes ------------------------------------------- */
  var DELAY = 350;
  var pendingValue = {};   /* file -> latest string to write */
  var timers = {};         /* file -> timeout */
  var written = {};        /* file -> last string written */
  var inflight = {};       /* file -> promise */
  var stats = { queued: 0, written: 0, skipped: 0 };
  function writeNow(file) {
    var d = desk();
    if (!d) return Promise.resolve();
    var s = pendingValue[file];
    delete timers[file];
    if (s === undefined) return Promise.resolve();
    if (written[file] === s) { stats.skipped++; delete pendingValue[file]; return Promise.resolve(); }
    if (inflight[file]) {
      /* never overlap the same file: run again after the current write */
      return inflight[file].then(function () { return writeNow(file); });
    }
    delete pendingValue[file];
    written[file] = s;
    stats.written++;
    var p = d.save(file, s).catch(function () { delete written[file]; }).then(function () { delete inflight[file]; });
    inflight[file] = p;
    return p;
  }
  function queue(file, s) {
    if (!desk() || hydrating) return;
    pendingValue[file] = s;
    stats.queued++;
    if (timers[file]) clearTimeout(timers[file]);
    timers[file] = setTimeout(function () { writeNow(file); }, DELAY);
  }
  function flushAll() {
    var files = Object.keys(pendingValue);
    return Promise.all(files.map(function (f) { if (timers[f]) clearTimeout(timers[f]); return writeNow(f); }));
  }

  function persistGet(k) {
    if (Object.prototype.hasOwnProperty.call(cache, k)) return cache[k];
    try { return origGet(k); } catch (e) { return null; }
  }
  function persistSet(k, v) {
    var s = String(v);
    cache[k] = s;
    try { origSet(k, s); } catch (e) {}
    queue(fileFor(k), s);
  }
  function persistRemove(k) {
    delete cache[k];
    try { origRm(k); } catch (e) {}
    queue(fileFor(k), 'null');
  }
  localStorage.getItem = function (k) { return watched(k) ? persistGet(k) : origGet(k); };
  localStorage.setItem = function (k, v) { if (watched(k)) persistSet(k, v); else origSet(k, v); };
  localStorage.removeItem = function (k) { if (watched(k)) persistRemove(k); else origRm(k); };

  function hydrate() {
    var d = desk();
    if (!d) return Promise.resolve({ ok: false });
    hydrating = true;
    return d.list().then(function (names) {
      var chain = Promise.resolve();
      (names || []).forEach(function (name) {
        chain = chain.then(function () {
          return d.load(name).then(function (raw) {
            if (raw == null || raw === 'null') return;
            var key = name.replace(/\.json$/, '');
            for (var k in KEYS) if (KEYS[k] === name) key = k;
            if (name.indexOf('ffof_journey_') === 0) key = 'ffof:journey:' + name.slice(13, -5);
            cache[key] = raw;
            written[name] = raw;
            try { origSet(key, raw); } catch (e) {}
          });
        });
      });
      return chain;
    }).then(function () { hydrating = false; return { ok: true }; })
      .catch(function () { hydrating = false; return { ok: false }; });
  }
  w.fofPersistReady = hydrate();
  /* the host asks for a flush before it quits; the page flushes on hide too */
  try { if (desk() && desk().onFlush) desk().onFlush(function () { flushAll().then(function () { if (desk().flushed) desk().flushed(); }); }); } catch (e) {}
  w.addEventListener('pagehide', function () { flushAll(); });
  w.fofPersist = { flush: flushAll, stats: stats, watched: watched, fileFor: fileFor };
})(window);
