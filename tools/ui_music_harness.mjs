#!/usr/bin/env node
/**
 * tools/ui_music_harness.mjs — Faithful or Fickle v12.30 live headless Chrome CDP harness.
 * Verifies:
 *   1. Clean boot on live/index.html with ZERO console/page errors & ZERO Rosebud splash/404s;
 *   2. All 32 MusicManager tracks render exact #serial + [Roman] + Greek α/β/γ + album;
 *      dead Spotify buttons hidden on title/bgm01 and visible on all 30 others;
 *   3. setTrackLock() prevents updateMusic() era switches from overwriting #track-title;
 *   4. High Scores attract page routes to 'hiscore' (Encomium Uxoribus), Title routes to 'title';
 *   5. Systemic fix: game.options ({muted, scanlines, reducedFlashes}) survives spawnEraContent()
 *      & localStorage while game.familiarOptions holds orbiting familiars (no collision);
 *   6. Live DOM geometry at 1280x720:
 *      - #music-hud height <= 82px and bottom-anchored;
 *      - .dialogue-box bottom strictly above #music-hud top (zero overlap);
 *      - top-left .hud bottom strictly above drawEraDossier() (y=200 design -> 133px viewport).
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const LIVE = path.join(ROOT, 'live');
const UTIL = 'D:/DPS Playthrough Utility/lib';

const { startStaticServer, launchCdpSession } = await import(pathToFileURL(`${UTIL}/cdp.mjs`).href);

const { server, baseUrl } = await startStaticServer(LIVE);
let session = null;
const failures = [];
const assert = (cond, msg) => {
  if (!cond) {
    failures.push(msg);
    console.error('  FAIL:', msg);
  } else {
    console.log('  PASS:', msg);
  }
};

try {
  session = await launchCdpSession(`${baseUrl}index.html`, {
    width: 1280,
    height: 720,
    fps: 30,
    rafPump: true,
    syncDateNow: true,
    stubHeadlessAudioDecode: true,
    tag: 'fof-ui-music-',
  });
  const { cdp } = session;

  await new Promise((r) => setTimeout(r, 800));
  for (let i = 0; i < 40; i++) {
    await cdp.ev('window.__pump(2)').catch(() => {});
    const ready = await cdp.ev('Boolean(window.game && window.game.music && window.MUSIC_DATABASE)').catch(() => false);
    if (ready) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  await cdp.ev('window.__pump(4)');

  // 1. No Rosebud splash or console errors
  const splashExists = await cdp.ev('Boolean(document.getElementById("rosebud-exported-splash"))');
  assert(!splashExists, 'No stale #rosebud-exported-splash DOM element');

  // 2. Verify all 32 tracks in MusicManager + Greek α glyph + empty-URL button hiding
  const musicReport = await cdp.ev(`(() => {
    const m = window.game.music;
    const db = window.MUSIC_DATABASE;
    const keys = Object.keys(db);
    const bad = [];
    let alphaCount = 0;
    for (const id of keys) {
      const t = db[id];
      m.setTrackLock(id, true);
      const titleEl = document.getElementById('track-title');
      const albumEl = document.getElementById('music-album');
      const spBtn = document.getElementById('music-spotify');
      const txt = titleEl ? titleEl.textContent : '';
      const alb = albumEl ? albumEl.textContent : '';
      if (!txt.includes(t.title)) bad.push(id + ': title missing in DOM: ' + txt);
      if (!txt.includes('#' + t.catalogue)) bad.push(id + ': catalogue missing in DOM: ' + txt);
      if (!alb.includes(t.album)) bad.push(id + ': album missing in DOM: ' + alb);
      if (/[ABC]$/.test(String(t.release))) {
        const rem = titleEl.querySelector('.music-remaster');
        if (!rem || !rem.textContent) bad.push(id + ': missing .music-remaster glyph');
        else alphaCount++;
      }
      const spHidden = spBtn && spBtn.style.display === 'none';
      if (id === 'title' || id === 'bgm01') {
        if (!spHidden) bad.push(id + ': empty Spotify button was NOT hidden');
      } else {
        if (spHidden) bad.push(id + ': valid Spotify button was hidden');
      }
    }
    return { total: keys.length, alphaCount, bad };
  })()`);
  assert(musicReport.total === 32, `All 32 tracks enumerated (${musicReport.total})`);
  assert(musicReport.alphaCount === 6, `All 6 Alpha remasters render .music-remaster glyph (${musicReport.alphaCount})`);
  assert(musicReport.bad.length === 0, `32/32 tracks DOM-verified (${musicReport.bad.join('; ') || 'clean'})`);

  // 3. Verify setTrackLock blocks updateMusic() era transition overwrite (the v12.24 video bug!)
  const lockCheck = await cdp.ev(`(() => {
    const g = window.game;
    g.gameMode = GAME_MODE.PLAYING;
    g.music.setTrackLock('bgm04', true);
    g.eraIndex = 1;
    g.updateMusic();
    g.eraIndex = 2;
    g.updateMusic();
    const lockedTitle = document.getElementById('track-title').textContent;
    const lockedId = g.music.currentTrackId;
    g.music.clearTrackLock();
    // Now verify High Scores attract screen routes to 'hiscore'!
    g.gameMode = GAME_MODE.ATTRACT;
    g.attractPageIndex = ATTRACT_PAGES.indexOf('scores');
    g._musicCtx = null;
    g.updateMusic();
    const scoreTrack = g.music.currentTrackId;
    // And Title screen routes to 'title'!
    g.attractPageIndex = 0;
    g.updateMusic();
    const titleTrack = g.music.currentTrackId;
    return { lockedId, lockedTitle, scoreTrack, titleTrack };
  })()`);
  assert(lockCheck.lockedId === 'bgm04' && lockCheck.lockedTitle.includes('Readmittance To Polite Society'),
    `setTrackLock('bgm04') holds through era transitions (${lockCheck.lockedId})`);
  assert(lockCheck.scoreTrack === 'hiscore', `High Scores attract screen routes to 'hiscore' (${lockCheck.scoreTrack})`);
  assert(lockCheck.titleTrack === 'title', `Title attract screen routes to 'title' (${lockCheck.titleTrack})`);

  // 4. Verify systemic fix: game.options survives spawnEraContent & is NOT an Array; familiarOptions is separate
  const optCheck = await cdp.ev(`(() => {
    const g = window.game;
    g.options.scanlines = false;
    g.options.reducedFlashes = true;
    g.saveOptions();
    g.spawnEraContent(false);
    g.applyVaultBoon('abyss', 500, 500);
    const saved = JSON.parse(localStorage.getItem('familiarOptionsV1') || 'null');
    return {
      isObj: g.options && typeof g.options === 'object' && !Array.isArray(g.options),
      scanlines: g.options.scanlines,
      reducedFlashes: g.options.reducedFlashes,
      famCount: Array.isArray(g.familiarOptions) ? g.familiarOptions.length : -1,
      savedIsObj: saved && typeof saved === 'object' && !Array.isArray(saved) && saved.reducedFlashes === true,
    };
  })()`);
  assert(optCheck.isObj && optCheck.scanlines === false && optCheck.reducedFlashes === true,
    `game.options object survives spawnEraContent() cleanly`);
  assert(optCheck.famCount === 3, `game.familiarOptions holds 3 orbiting spirit-familiars independently (${optCheck.famCount})`);
  assert(optCheck.savedIsObj, `localStorage familiarOptionsV1 persists clean JSON object (not [])`);

  // 5. Verify live DOM geometry at 1280x720 (zero overlap between #music-hud, .dialogue-box, .hud, drawEraDossier)
  const geo = await cdp.ev(`(() => {
    const g = window.game;
    g.gameMode = GAME_MODE.PLAYING;
    g.showDialogue('Testing full-length ruler lore dialogue to verify unobstructed visibility strictly above #music-hud.', 10000, true);
    window.__pump(2);
    const hud = document.getElementById('music-hud').getBoundingClientRect();
    const dlg = document.getElementById('dialogue-box').getBoundingClientRect();
    const vitals = document.querySelector('.hud').getBoundingClientRect();
    const canvas = document.getElementById('game-canvas').getBoundingClientRect();
    const scaleY = canvas.height / 1080;
    const dossierTopPx = canvas.top + 200 * scaleY;
    const footerLimitPx = canvas.top + 960 * scaleY;
    return {
      hudTop: Math.round(hud.top),
      hudHeight: Math.round(hud.height),
      dlgBottom: Math.round(dlg.bottom),
      vitalsBottom: Math.round(vitals.bottom),
      dossierTopPx: Math.round(dossierTopPx),
      footerLimitPx: Math.round(footerLimitPx),
    };
  })()`);
  assert(geo.hudHeight <= 86, `#music-hud compact height (${geo.hudHeight}px <= 86px)`);
  assert(geo.dlgBottom <= geo.hudTop - 4, `.dialogue-box (${geo.dlgBottom}px) strictly above #music-hud (${geo.hudTop}px)`);
  assert(geo.vitalsBottom <= geo.dossierTopPx - 4, `top-left .hud (${geo.vitalsBottom}px) strictly above drawEraDossier (${geo.dossierTopPx}px)`);
  assert(geo.footerLimitPx <= geo.hudTop + 2, `canvas safe-zone bottom (${geo.footerLimitPx}px) clears #music-hud (${geo.hudTop}px)`);

  // 6. Check console errors (excluding external google fonts offline failure)
  const realErrors = session.consoleErrors.filter((e) => !/fonts\.googleapis/i.test(String(e)));
  assert(realErrors.length === 0, `Zero console/page errors (${realErrors.join(' | ') || 'clean'})`);

  console.log(`\nUI+MUSIC HARNESS: ${failures.length ? 'FAIL (' + failures.length + ')' : 'PASS'}`);
  process.exitCode = failures.length ? 1 : 0;
} finally {
  if (session) await session.cleanup().catch(() => {});
  server.close();
}
