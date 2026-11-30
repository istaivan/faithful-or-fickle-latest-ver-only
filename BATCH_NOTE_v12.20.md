# BATCH NOTE v12.20 — the stutter (2026-09-19)

Faithful or Fickle. Douglas: "in the windows executable it seems to stutter-lag
every few seconds" — find out why and fix it substantively, then release the
exe and the three zips.

## What it was

`live/persist.js` recursed into itself. `persistSet()` called
`localStorage.setItem(k, s)`, which by then WAS persist's own wrapper, so every
write of a watched key (best score on every scoring event, high scores, options,
library, journeys, achievements) recursed ~10,000 deep until the stack
overflowed — swallowed by a `try/catch` — and **every level of that recursion
then called `fofDesktop.save()`**: thousands of IPC file writes for one
best-score tick, each an `fsyncSync` and two renames on the Electron main
thread. The main process froze for seconds each time; the renderer's frames
hitched while the browser process digested the storm. On the web build the
same bug meant the ORIGINAL setter was never reached, so watched keys never
persisted past the in-memory cache (best score gone on reload).

## How it was found (tools kept)

`tools/perf_probe.mjs` / `tools/perf_soak.mjs` attach CDP to the packaged exe
and record every animation frame, governor level, music track, heap, and
persistence writes. Bisection in the real exe: `fofSteam.fire()` wedged the
whole app (DevTools endpoint dead, browser calls 30 s+); the DOM toast did
not; a direct `fofDesktop.save('steam.json')` did not; a plain (unwatched)
`localStorage.setItem` did not; `localStorage.setItem('fof:steam-achs', …)`
through persist did. First probe had counted 4,345 setItem calls in 40 s —
that was the recursion.

## The fix

* `live/persist.js`: calls the original setter (`origSet`), never the wrapper;
  disk writes coalesced per key (trailing 350 ms, one write per key per burst,
  skipped when unchanged, never overlapped per file); flushed on `pagehide`
  and on the host's `dps-flush` (then `flushed()` so quit is immediate);
  `window.fofPersist.stats` for the probe.
* `desktop/main.js`: `dps-save` is now async and serialised per file
  (fs.promises open/write/fsync/rename on the libuv pool) so a disk wait can
  never land on the host's UI thread again. `atomicWrite` kept for any
  synchronous caller.

## Measured

12.10 exe: one watched setItem → app wedged (browser process unresponsive
>30 s; renderer evals time out). 12.20 from source, 90 s of play
(`perf_soak.mjs`): mean frame 16.64 ms over 5,644 frames, four frames over
30 ms (all exactly one dropped vsync, 33 ms), four best-score changes → five
coalesced disk writes. Solid 60.

## Also fixed: the bimodal 45 ms rooms

Frame times were bimodal across runs (16.6 ms or 44–52 ms, same exe, same
GPU). Profile of a slow run: `createPattern` + `drawImage` doubled, main
thread idle — raster-bound. `drawTiledSheetCell` created a new 96×96 canvas
and a new pattern PER PLATFORM PER FRAME; dense rooms paid. Now one pattern
per (image, cell, tile size) is cached (`ffx-core.js`), and the fallback tile
pattern in `ffx-entities.js` is cached on the asset. Five packaged soaks after:
16.6–21 ms means, no 45 ms runs.

## Artefacts (KEEP-FOREVER; 12.10 files untouched except dist-desktop/win-unpacked, which the builder replaces)

* `dist-desktop/FaithfulOrFickle-v12.20.0-win64.exe`
* `faithful-or-fickle-v12_20-itch.zip` (460 entries, GAME_VERSION v12.20)
* `faithful-or-fickle-v12_20_FULL.zip` (504 entries)
* `faithful-or-fickle-v12_20-soundtrack-mp3.zip` (32 tracks, copied not re-encoded)
* SHA-256 in `_out/`; packager verify now reads `ffx-core.js` (the shipped game), not the legacy `main.js`.

## Noted, not changed

* The title / attract screen runs at ~12 fps in the exe (frames quantised at
  83–100 ms, JS mostly idle): `drawTitleSplash` / `drawVerticalBackdrops`,
  per-frame `createPattern` on big sheets, and the library exhibit
  `getImageData` bevel (320×320 distance transform per new exhibit) on a
  1920×1080 @ DPR 2 canvas. Gameplay is 60; this is the next perf item.
* Under a 20-per-second SFX storm the renderer shows ~300 ms stalls every
  ~8 s (`sound.currentTime = 0` on media elements served without Range
  support by the `fof://` handler is the suspect). Not reachable in normal
  play at that rate; on the list.

KEEP-FOREVER: 12.10 artefacts untouched. AppIDs 0. No upload.
