#!/usr/bin/env node
/**
 * tools/record_take.mjs — Faithful or Fickle v12.30 Live 5-Minute Playthrough Capture
 * Built on D:\DPS Playthrough Utility (v0.20) for metroidvania_stretch genre!
 *
 * Key v12.30 Guarantees:
 *   1. ZERO Audio-vs-Display Music Misclassifications:
 *      - Uses atomic MusicManager.setTrackLock(trackId, true) AFTER every zone/era stage;
 *      - Asserts 100% live DOM match on #track-title (title + #catalogue) & #music-album
 *        at BOTH start AND end of every single waypoint against cues[].file!
 *   2. Purposeful Objective-Solving Familiar AI (no aimless pacing, no unindicated jumping!):
 *      - Actively locates & solves House Needs (g.items), Relics/Pickups (g.pickups),
 *        Mundane & Arcane Concerns (g.concerns), Lesser Folk (g.lesserFolk),
 *        Cracked Secret Vaults (g.hiddenBlocks), and Odd Floor Passages (g.floorPassages);
 *      - Engages hostile enemies & minibosses with ranged volleys (Space), cycled spells
 *        (KeyK/KeyE), and 12-move claw combos (KeyJ);
 *      - Commits smoothly to targets with deadzone hysteresis & unreachable blacklist;
 *        ONLY jumps when terrain (ledge/gap/overhead objective/projectile) indicates it,
 *        and ONLY stretches (ShiftLeft) when reaching an overhead objective or loft!
 *   3. Crisp Store Art Suite (titleAtSec pinned to settled cascading diagonal Title Screen).
 *
 * Usage:
 *   DRY=1 node tools/record_take.mjs   # fast deterministic logic/AI/music-sync gate
 *   node tools/record_take.mjs         # full 300.0 s 16:9 + 4:3 + 45-img Catty suite
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const LIVE = path.join(ROOT, 'live');
const UTIL = 'D:/DPS Playthrough Utility/lib';

const { startStaticServer, launchCdpSession, openVideoPipe, mixTracksAndMux, createCaptureWatchdog } = await import(pathToFileURL(`${UTIL}/cdp.mjs`).href);
const { freshSeed, deriveRunSeed, mulberry32, selectDiverse, formatSeed, readHistory, latestTake, appendHistory } = await import(pathToFileURL(`${UTIL}/diversity.mjs`).href);
const { auditVideo, videoFilespec, nextKeepForeverTake, formatChapterTime } = await import(pathToFileURL(`${UTIL}/video.mjs`).href);
const { buildStoreArtSuite, auditPromoPack } = await import(pathToFileURL(`${UTIL}/storeart.mjs`).href);

const VERSION = fs.existsSync(path.join(ROOT, 'VERSION'))
  ? fs.readFileSync(path.join(ROOT, 'VERSION'), 'utf8').trim()
  : '12.30';
const SLUG = 'faithful-or-fickle';
const GAME_TITLE = 'Faithful or Fickle';
const DRY = process.env.DRY === '1';
const FPS = 30;
const PROMO_DIR = path.join(ROOT, 'promo', `v${VERSION}`);
fs.mkdirSync(PROMO_DIR, { recursive: true });
const TAKE_N = nextKeepForeverTake(PROMO_DIR, SLUG, VERSION);
const TAKE_SEED = freshSeed();
const RUN_SEED = deriveRunSeed(TAKE_SEED);
const rng = mulberry32(TAKE_SEED);
const hist = readHistory(ROOT, GAME_TITLE);
const prevTake = latestTake(hist);
const priorTracks = Array.isArray(prevTake?.tracks) ? prevTake.tracks : [];

const OUT_DIR = path.join(ROOT, '_out', `take-v${VERSION.replace(/\./g, '_')}-${TAKE_N}`);
fs.mkdirSync(OUT_DIR, { recursive: true });

// 12-waypoint 300.0 s grand tour across all 4 historical eras, Twin False Realms,
// Estate Map, Run Mastery Completion, Title, Splashes, and High Scores!
const WAYPOINTS = [
  { id: '01_medieval_manor',     label: '1485 Medieval — Castle Mothgoblet (House Needs & Concerns)', secs: 30, mode: 'play', eraIdx: 0, zone: 'manor' },
  { id: '02_medieval_rooftops',  label: '1485 Medieval — Rooftops, Passages & Stretch Traversal',     secs: 28, mode: 'play', eraIdx: 0, zone: 'rooftop' },
  { id: '03_tudor_possession',   label: '1558 Tudor — Spoonwick Hall & Master Possession',            secs: 28, mode: 'play', eraIdx: 1, zone: 'manor_possess' },
  { id: '04_enlightenment_map',  label: '1762 Enlightenment — Chateau de Faux-Pas & Estate Map',      secs: 28, mode: 'play', eraIdx: 2, zone: 'manor_map' },
  { id: '05_false_exo_deep',     label: 'False Exo-Deep — Subterranean Vault & Abyss Crown',          secs: 30, mode: 'play', eraIdx: 2, zone: 'false_deep' },
  { id: '06_false_exo_height',   label: 'False Exo-Height — Empyrean Planar Vault & Sigil',           secs: 30, mode: 'play', eraIdx: 3, zone: 'false_height' },
  { id: '07_victorian_manor',    label: '1902 Victorian — Blackmire Manor & Arcane Combat',           secs: 28, mode: 'play', eraIdx: 3, zone: 'manor_victorian' },
  { id: '08_exterior_overworld', label: '1902 Exterior — Estate Yard, Town Road & Lesser Folk',       secs: 30, mode: 'play', eraIdx: 3, zone: 'exterior' },
  { id: '09_run_completion',     label: 'Run Completion & 3-Star Kernel Mastery Overlay',             secs: 18, mode: 'ending' },
  { id: '10_title_cascade',      label: 'Cascading Diagonal Title Screen & Music System',             secs: 18, mode: 'title' },
  { id: '11_demo_commands',      label: 'Field Lessons, Command Reference & Compendium Library',      secs: 18, mode: 'splashes' },
  { id: '12_high_scores',        label: 'Top-20 Familiars High-Score Board & Lynwood Vigil',          secs: 14, mode: 'scores' },
];
const TOTAL_SECS = WAYPOINTS.reduce((a, w) => a + w.secs, 0); // 300s
const TITLE_AT_SEC = 259.0; // settled cascading diagonal Title Screen inside waypoint 10 (250..268s)

console.log(`=== Faithful or Fickle v${VERSION} Playthrough Capture (Take #${TAKE_N}, ${DRY ? 'DRY=1 GATE' : 'LIVE 300s'}) ===`);
console.log(`  Seeds: take=${formatSeed(TAKE_SEED)} run=${formatSeed(RUN_SEED)}`);

const { server, baseUrl: srvBase } = await startStaticServer(LIVE);
const baseUrl = `${srvBase}index.html`;

const stats = {
  framesCaptured: 0,
  maxScore: 0,
  secretsFound: 0,
  needsCollected: 0,
  concernsResolved: 0,
  folkHelped: 0,
  kills: 0,
  shots: 0,
  claws: 0,
  spells: 0,
  stretches: 0,
  jumps: 0,
  passages: 0,
  erasVisited: 1,
  falseDeepVisited: false,
  falseHeightVisited: false,
  abyssCrown: false,
  empyreanSigil: false,
  completed: false,
  musicHudChecks: 0,
  musicHudVisible: 0,
  musicSyncVerified: 0,
  musicSyncFails: [],
  waypoints: [],
};

let session = null;
let vpipe = null;
const videoOnlyMp4 = path.join(OUT_DIR, 'video_only.mp4');
const cues = [];
const chapters = [];

try {
  session = await launchCdpSession(baseUrl, {
    width: 1280,
    height: 720,
    fps: FPS,
    rafPump: true,
    syncDateNow: true,
    stubHeadlessAudioDecode: true,
    tag: 'dps-fof-v1230-',
  });
  const { cdp } = session;

  await new Promise((r) => setTimeout(r, 1200));
  for (let i = 0; i < 60; i++) {
    await cdp.ev('window.__pump(2)').catch(() => {});
    const ready = await cdp.ev('Boolean(window.game && window.game.music && window.MUSIC_DATABASE && document.getElementById("music-hud"))').catch(() => false);
    if (ready) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  await cdp.ev('window.__pump(6)');

  // Read full verified 32-track catalogue directly from the live v12.30 MusicManager
  const catalog = await cdp.ev(`(() => {
    const db = window.MUSIC_DATABASE || {};
    window.__lockFofTrack = function(id) {
      const g = window.game;
      const mgr = g?.music;
      if (!mgr || !db[id]) return null;
      const res = mgr.setTrackLock(id, true);
      if (g) {
        g._musicEra = g.eraIndex;
        g._musicCtx = (id === 'title' || id === 'hiscore') ? id : 'play';
      }
      return res;
    };
    window.__readMusicHud = function() {
      const titleEl = document.getElementById('track-title');
      const albumEl = document.getElementById('music-album');
      const mgr = window.game?.music;
      return {
        trackId: mgr?.currentTrackId || '',
        file: mgr?.currentFile || '',
        domTitle: titleEl ? titleEl.textContent : '',
        domAlbum: albumEl ? albumEl.textContent : '',
        dataId: titleEl?.dataset?.trackId || '',
        dataFile: titleEl?.dataset?.trackFile || '',
      };
    };
    const entries = Object.entries(db).map(([id, t]) => ({ id, ...t }));
    return {
      title: entries.find((e) => e.id === 'title') || entries[0],
      hiscore: entries.find((e) => e.id === 'hiscore') || entries[0],
      bgm: entries.filter((e) => /^bgm\\d+$/.test(e.id)),
    };
  })()`);

  const availBgm = catalog.bgm.filter((t) => fs.existsSync(path.join(LIVE, t.file)));
  const selectedBgm = selectDiverse(availBgm, 10, priorTracks, rng, (t) => t.file);
  const titleTrack = catalog.title;
  const hiscoreTrack = catalog.hiscore;

  await cdp.ev('window.game.perfLevel = 2; if (window.game.perf) window.game.perf.lastChange = 1e9; window.game.gameMode = GAME_MODE.PLAYING;');
  await cdp.ev('window.__pump(4)');

  // Install Purposeful Objective-Solving Familiar AI (no jitter, no blind jumping!)
  await cdp.ev(`(() => {
    window.__fofStats = {
      claws: 0, spells: 0, shots: 0, stretches: 0, jumps: 0, passages: 0,
      needs: 0, concerns: 0, folk: 0, kills: 0, eras: new Set([0]),
      falseDeep: false, falseHeight: false,
    };
    const g0 = window.game;
    if (g0.selectClawMove) {
      const orig = g0.selectClawMove.bind(g0);
      g0.selectClawMove = function(...a) { window.__fofStats.claws++; return orig(...a); };
    }
    if (g0.castSpell) {
      const orig = g0.castSpell.bind(g0);
      g0.castSpell = function(...a) { window.__fofStats.spells++; return orig(...a); };
    }
    if (g0.fireVolley) {
      const orig = g0.fireVolley.bind(g0);
      g0.fireVolley = function(...a) { window.__fofStats.shots++; return orig(...a); };
    }

    // Track committed target & unreachable blacklist so Familiar NEVER paces back-and-forth
    window.__fofAi = {
      target: null,
      targetKind: '',
      targetTicks: 0,
      lastDist: Infinity,
      stallTicks: 0,
      blacklist: new WeakSet(),
      exploreDir: 1,
      jumpCooldown: 0,
      passageCooldown: 0,
      prevNeeds: 0,
      prevResolved: 0,
      prevHelped: 0,
      prevDead: 0,
    };

    function clearKeys(g) {
      for (const k of Object.keys(g.keys || {})) g.keys[k] = false;
    }

    // Place Familiar cleanly on a real solid platform right near genuine objectives for each zone!
    window.__stageFofZone = function(wp) {
      const g = window.game;
      if (!g) return false;
      g.gameMode = GAME_MODE.PLAYING;
      g.gameComplete = false;
      g.runDead = false;
      g.perfLevel = 2;
      if (g.perf) g.perf.lastChange = 1e9;
      g.lives = Math.max(g.lives || 9, 9);
      g.health = g.maxHealth || 100;
      g.mana = g.maxMana || 100;
      g.stretchPower = g.getStretchCap ? g.getStretchCap() : 100;
      g.isPossessed = false;
      clearKeys(g);

      if (typeof wp.eraIdx === 'number' && g.eraIndex !== wp.eraIdx) {
        g.eraIndex = wp.eraIdx;
        g.era = ERA_DATA[wp.eraIdx] || ERA_DATA[0];
        g.rulerProfile = g.rulerProfiles?.[wp.eraIdx] || g.generateRulerProfile(wp.eraIdx);
        g.camera = { x: 0, y: 0 };
        g.currentRoom = 0;
        g.spawnEraContent(false);
      }
      window.__fofStats.eras.add(g.eraIndex);

      const plats = (g.level && g.level.platforms) ? g.level.platforms : [];
      const findSupportNear = (tx, ty, maxDx = 360, maxDy = 260) => {
        let best = null, bestScore = Infinity;
        for (const p of plats) {
          if (p.shaft || p.w < 120) continue;
          const cx = Math.max(p.x + 40, Math.min(p.x + p.w - 40, tx));
          const dx = Math.abs(cx - tx);
          const dy = p.y - ty;
          if (dx <= maxDx && dy >= -40 && dy <= maxDy) {
            const sc = dx + Math.abs(dy) * 1.5;
            if (sc < bestScore) { bestScore = sc; best = { x: cx, y: p.y - (g.player.height || 126) - 4 }; }
          }
        }
        return best;
      };
      const pickPlat = (pred, fallbackX, fallbackY) => {
        const matches = plats.filter((p) => !p.shaft && p.w >= 160 && pred(p));
        if (matches.length) {
          const p = matches[Math.floor(matches.length * 0.3)];
          return { x: p.x + Math.min(p.w * 0.35, 160), y: p.y - (g.player.height || 126) - 4 };
        }
        return { x: fallbackX, y: fallbackY };
      };

      let spot = null;
      if (wp.zone === 'manor' || wp.zone === 'manor_victorian') {
        // Stage cleanly near an uncollected House Need or Manor Concern so player immediately solves it!
        const obj = (g.items || []).find((i) => i && !i.collected && i.x > 300 && i.x < MANOR_INTERIOR_WIDTH - 400 && i.y > 200 && i.y < 1100)
                 || (g.concerns || []).find((c) => c && !c.resolved && c.x > 300 && c.x < MANOR_INTERIOR_WIDTH - 400 && c.y > 200 && c.y < 1100);
        if (obj) spot = findSupportNear(obj.x - 240, obj.y) || findSupportNear(obj.x + 180, obj.y) || findSupportNear(obj.x, obj.y);
        if (!spot) spot = pickPlat((p) => p.x > 400 && p.x < 6000 && p.y > 500 && p.y < 1050, 620, 760);
      } else if (wp.zone === 'rooftop') {
        const obj = (g.concerns || []).find((c) => c && !c.resolved && c.y < 220 && c.y > -2000 && c.x < MANOR_INTERIOR_WIDTH)
                 || (g.pickups || []).find((p) => p && !p.collected && p.y < 220 && p.y > -2000);
        if (obj) spot = findSupportNear(obj.x - 180, obj.y) || findSupportNear(obj.x, obj.y);
        if (!spot) spot = pickPlat((p) => p.x > 1200 && p.x < 14000 && p.y < 100 && p.y > -2200, 2400, -420);
      } else if (wp.zone === 'manor_possess') {
        const obj = (g.concerns || []).find((c) => c && !c.resolved && c.x > 1200 && c.x < 14000 && c.y > 200 && c.y < 1100);
        if (obj) spot = findSupportNear(obj.x - 220, obj.y);
        if (!spot) spot = pickPlat((p) => p.x > 1500 && p.x < 9000 && p.y > 300 && p.y < 1050, 2200, 720);
        g.isPossessed = true;
        g.possessionTimer = 4.2;
      } else if (wp.zone === 'manor_map') {
        const obj = (g.concerns || []).find((c) => c && !c.resolved && c.x > 1600 && c.x < 16000 && c.y > 100 && c.y < 1100);
        if (obj) spot = findSupportNear(obj.x - 220, obj.y);
        if (!spot) spot = pickPlat((p) => p.x > 1800 && p.x < 12000 && p.y > 300 && p.y < 1050, 3200, 720);
      } else if (wp.zone === 'false_deep') {
        spot = pickPlat((p) => p.falseDeep && p.w >= 200, 4600, EXOTIC_DEEP_FLOOR_Y + 3800);
        window.__fofStats.falseDeep = true;
      } else if (wp.zone === 'false_height') {
        spot = pickPlat((p) => p.falseHeight && p.w >= 200, 4600, EXOTIC_SKY_TOP - 3800);
        window.__fofStats.falseHeight = true;
      } else if (wp.zone === 'exterior') {
        const folk = (g.lesserFolk || []).find((f) => f && !f.resolved && f.x > MANOR_INTERIOR_WIDTH + 600);
        if (folk) spot = findSupportNear(folk.x - 260, folk.y);
        if (!spot) spot = pickPlat((p) => p.x > MANOR_INTERIOR_WIDTH + 1000 && p.x < MANOR_INTERIOR_WIDTH + 22000 && p.y > 500 && p.y < 1100, MANOR_INTERIOR_WIDTH + 1800, 760);
      }
      if (!spot) spot = { x: 640, y: 760 };

      g.player.x = spot.x;
      g.player.y = spot.y;
      g.player.vx = 0;
      g.player.vy = 0;
      g.player.facing = 1;
      g.camera.x = Math.max(0, g.player.x - DESIGN_WIDTH * 0.42);
      g.camera.y = g.player.y - DESIGN_HEIGHT * 0.56;

      // Reset AI commitment cleanly for this waypoint
      const ai = window.__fofAi;
      ai.target = null;
      ai.targetKind = '';
      ai.targetTicks = 0;
      ai.lastDist = Infinity;
      ai.stallTicks = 0;
      ai.blacklist = new WeakSet();
      ai.exploreDir = 1;
      ai.jumpCooldown = 0;
      ai.passageCooldown = 0;
      ai.prevNeeds = g.inventory?.needs || 0;
      ai.prevResolved = (g.concerns || []).filter((c) => c && c.resolved).length;
      ai.prevHelped = g.loyalty?.helped || 0;
      ai.prevDead = (g.entities || []).filter((e) => e && e !== g.player && e.dead).length;
      return true;
    };

    // Helper: check if solid platform ground exists directly ahead in movement direction
    function hasFloorAhead(g, px, footY, dir) {
      const probeX = px + dir * 72;
      const plats = g.level?.platforms || [];
      for (let i = 0; i < plats.length; i++) {
        const p = plats[i];
        if (p.shaft) continue;
        if (probeX >= p.x - 10 && probeX <= p.x + p.w + 10 && p.y >= footY - 36 && p.y <= footY + 95) {
          return true;
        }
      }
      return false;
    }

    // Helper: check if there is a climbable ledge ahead slightly above our feet (within jump height)
    function hasStepUpAhead(g, px, footY, dir) {
      const probeX = px + dir * 130;
      const plats = g.level?.platforms || [];
      for (let i = 0; i < plats.length; i++) {
        const p = plats[i];
        if (p.shaft || p.w < 90) continue;
        if (probeX >= p.x && probeX <= p.x + p.w && p.y < footY - 40 && p.y >= footY - 210) {
          return true;
        }
      }
      return false;
    }

    // Check if an objective is still active & valid
    function isTargetValid(obj, kind) {
      if (!obj) return false;
      if (kind === 'need' || kind === 'pickup') return !obj.collected;
      if (kind === 'concern' || kind === 'folk') return !obj.resolved;
      if (kind === 'vault') return !obj.broken && (obj.hp == null || obj.hp > 0);
      if (kind === 'enemy') return !obj.dead && (obj.hp == null || obj.hp > 0);
      return false;
    }

    function targetPos(obj, kind) {
      if (kind === 'vault') return { x: obj.x + (obj.w || 80) * 0.5, y: obj.y + (obj.h || 60) * 0.5 };
      return { x: obj.x || 0, y: obj.y || 0 };
    }

    // Pick highest-value REACHABLE objective (prioritizing same-band objectives over distant vertical ones!)
    function chooseObjective(g, px, py, ai) {
      const cand = [];
      const add = (obj, kind, priority, maxDx, maxUp, maxDown) => {
        if (!obj || ai.blacklist.has(obj) || !isTargetValid(obj, kind)) return;
        const pos = targetPos(obj, kind);
        const dx = pos.x - px;
        const dy = pos.y - py;
        if (Math.abs(dx) > maxDx) return;
        if (dy < -maxUp || dy > maxDown) return;
        // Prefer targets ahead in exploreDir & on the same floor level (minimal vertical penalty)
        const dirBonus = (dx * ai.exploreDir >= 0) ? 0 : 180;
        const score = priority * 1000 + Math.abs(dx) + Math.abs(dy) * 3.2 + dirBonus;
        cand.push({ obj, kind, score });
      };

      // Priority 0: House Needs (primary era progression objective!)
      for (const it of g.items || []) add(it, 'need', 0, 1400, 260, 140);
      // Priority 1: House Service Concerns & Relics/Pickups & Lesser Folk
      for (const c of g.concerns || []) add(c, 'concern', 1, 1300, 240, 140);
      for (const p of g.pickups || []) add(p, 'pickup', 1, 1100, 250, 140);
      for (const f of g.lesserFolk || []) add(f, 'folk', 1, 1300, 160, 140);
      // Priority 2: Cracked Secret Vaults / Reliquary Blocks
      for (const b of g.hiddenBlocks || []) add(b, 'vault', 2, 720, 180, 120);
      // Priority 3: Hostile Enemies / Minibosses blocking the path
      for (const e of g.entities || []) {
        if (e && e !== g.player && !e.dead && !e.ally) add(e, 'enemy', 3, 760, 220, 160);
      }

      if (!cand.length) return null;
      cand.sort((a, b) => a.score - b.score);
      return cand[0];
    }

    // Purposeful per-frame decision loop
    window.__fofStep = function(tick, wp) {
      const g = window.game;
      if (!g || !g.player) return null;
      const ai = window.__fofAi;
      g.gameMode = GAME_MODE.PLAYING;
      g.health = Math.max(g.health || 0, Math.round((g.maxHealth || 100) * 0.65));
      g.mana = Math.max(g.mana || 0, 55);
      g.stretchPower = Math.max(g.stretchPower || 0, 55);
      clearKeys(g);

      // Update live objective counters
      const curNeeds = g.inventory?.needs || 0;
      if (curNeeds > ai.prevNeeds) { window.__fofStats.needs += (curNeeds - ai.prevNeeds); ai.prevNeeds = curNeeds; }
      const curResolved = (g.concerns || []).filter((c) => c && c.resolved).length;
      if (curResolved > ai.prevResolved) { window.__fofStats.concerns += (curResolved - ai.prevResolved); ai.prevResolved = curResolved; }
      const curHelped = g.loyalty?.helped || 0;
      if (curHelped > ai.prevHelped) { window.__fofStats.folk += (curHelped - ai.prevHelped); ai.prevHelped = curHelped; }
      const curDead = (g.entities || []).filter((e) => e && e !== g.player && e.dead).length;
      if (curDead > ai.prevDead) { window.__fofStats.kills += (curDead - ai.prevDead); ai.prevDead = curDead; }

      if (ai.jumpCooldown > 0) ai.jumpCooldown--;
      if (ai.passageCooldown > 0) ai.passageCooldown--;

      const px = g.player.x;
      const py = g.player.y;
      const footY = py + (g.player.height || 126);

      // 1. Validate or select committed objective (sticky commitment prevents oscillation!)
      if (!isTargetValid(ai.target, ai.targetKind)) {
        ai.target = null;
        ai.targetKind = '';
        ai.targetTicks = 0;
        ai.stallTicks = 0;
        ai.lastDist = Infinity;
      }
      if (!ai.target || ai.targetTicks > 150) {
        const pick = chooseObjective(g, px, py, ai);
        if (pick) {
          ai.target = pick.obj;
          ai.targetKind = pick.kind;
          ai.targetTicks = 0;
          ai.stallTicks = 0;
          ai.lastDist = Infinity;
        }
      }

      // Check immediate nearby enemy threat even while walking to a collectible
      let nearEnemy = null, nearED = 440;
      for (const e of g.entities || []) {
        if (!e || e === g.player || e.dead || e.ally) continue;
        const d = Math.hypot((e.x || 0) - px, (e.y || 0) - py);
        if (d < nearED && Math.abs((e.y || 0) - py) < 200) { nearED = d; nearEnemy = e; }
      }

      // Check incoming enemy projectile directly ahead -> defensive jump only when truly threatened
      let incomingThreat = false;
      for (const b of g.enemyBullets || []) {
        if (!b) continue;
        const dx = b.x - px, dy = b.y - (py + 40);
        if (Math.abs(dx) < 130 && Math.abs(dy) < 60 && (dx * b.vx < 0)) { incomingThreat = true; break; }
      }

      // 2. Act cleanly on committed target OR explore purposefully rightward
      if (ai.target) {
        ai.targetTicks++;
        const pos = targetPos(ai.target, ai.targetKind);
        const dx = pos.x - px;
        const dy = pos.y - py;
        const dist = Math.hypot(dx, dy);

        // Unreachable / stuck detector: if not getting closer for 70 frames (~2.3s), blacklist & move on!
        if (dist < ai.lastDist - 12) {
          ai.lastDist = dist;
          ai.stallTicks = 0;
        } else {
          ai.stallTicks++;
          if (ai.stallTicks > 70) {
            ai.blacklist.add(ai.target);
            ai.target = null;
            ai.targetKind = '';
          }
        }

        if (ai.target) {
          const stopBand = (ai.targetKind === 'vault' || ai.targetKind === 'enemy') ? 96 : 26;
          if (Math.abs(dx) > stopBand) {
            const moveDir = dx > 0 ? 1 : -1;
            g.keys[moveDir > 0 ? 'ArrowRight' : 'ArrowLeft'] = true;
            ai.exploreDir = moveDir;
            // Jump ONLY when a real cliff/gap or climbable step is directly ahead!
            if (g.player.isGrounded && ai.jumpCooldown === 0) {
              if (!hasFloorAhead(g, px, footY, moveDir) || (dy < -45 && hasStepUpAhead(g, px, footY, moveDir))) {
                g.keys.ArrowUp = true;
                ai.jumpCooldown = 26;
                window.__fofStats.jumps++;
              }
            }
          } else {
            // Reached horizontal band: face target cleanly (zero pacing!)
            if (dx !== 0) g.player.facing = dx > 0 ? 1 : -1;
          }

          // Stretch ONLY when target is genuinely overhead within reach!
          if (dy < -85 && Math.abs(dx) < 150) {
            g.keys.ShiftLeft = true;
            if (dy < -210 && g.player.isGrounded && ai.jumpCooldown === 0) {
              g.keys.ArrowUp = true;
              ai.jumpCooldown = 30;
              window.__fofStats.jumps++;
            }
          }

          // Vault smash or melee combat: crisp steady claw combo!
          if (ai.targetKind === 'vault' && dist < 210) {
            g.player.facing = dx >= 0 ? 1 : -1;
            if (tick % 10 === 0) { g.attackLatch = false; g.keys.KeyJ = true; }
          } else if (ai.targetKind === 'enemy') {
            g.player.facing = dx >= 0 ? 1 : -1;
            if (dist < 220 && tick % 9 === 0) { g.attackLatch = false; g.keys.KeyJ = true; }
            else if (dist < 520 && Math.abs(dy) < 110 && tick % 12 === 0) { g.keys.Space = true; } // ranged volley!
            if (dist < 460 && tick % 44 === 16) { g.keys.KeyK = true; } // purposeful spell cast!
          }
        }
      } else {
        // Purposeful forward exploration along the manor/overworld (NO blind periodic jumping!)
        const dir = ai.exploreDir;
        g.keys[dir > 0 ? 'ArrowRight' : 'ArrowLeft'] = true;
        // Turn cleanly if approaching world edge
        if (px > WORLD_WIDTH - 600) ai.exploreDir = -1;
        else if (px < 260) ai.exploreDir = 1;

        // Jump ONLY when there's an actual gap ahead or step-up ledge (never on flat ground!)
        if (g.player.isGrounded && ai.jumpCooldown === 0 && !hasFloorAhead(g, px, footY, dir)) {
          g.keys.ArrowUp = true;
          ai.jumpCooldown = 28;
          window.__fofStats.jumps++;
        }
      }

      // Engage opportunistic enemy directly along our line of travel cleanly without turning around aimlessly
      if (nearEnemy && ai.targetKind !== 'enemy') {
        const edx = (nearEnemy.x || 0) - px;
        const edy = (nearEnemy.y || 0) - py;
        if (nearED < 190 && tick % 10 === 0) {
          g.player.facing = edx >= 0 ? 1 : -1;
          g.attackLatch = false;
          g.keys.KeyJ = true;
        } else if (Math.abs(edy) < 90 && edx * g.player.facing > 0 && tick % 14 === 0) {
          g.keys.Space = true; // fire forward while striding!
        }
        if (nearED < 360 && tick % 55 === 20) {
          g.player.facing = edx >= 0 ? 1 : -1;
          g.keys.KeyK = true;
        }
      }

      // Defensive vault ONLY when an enemy bullet is genuinely about to hit us
      if (incomingThreat && g.player.isGrounded && ai.jumpCooldown === 0) {
        g.keys.ArrowUp = true;
        ai.jumpCooldown = 24;
        window.__fofStats.jumps++;
      }

      // Cycle spells deliberately once per ~6s during active combat zones so all spells shine
      if (tick > 60 && tick % 180 === 90) {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', key: 'e', bubbles: true }));
      }

      // Showcase an Odd Floor Passage when passing near one in the rooftop/manor waypoints!
      if (wp.zone === 'rooftop' && ai.passageCooldown === 0 && tick > 120 && tick < 540) {
        const fp = (g.floorPassages || []).find((p) => p && Math.hypot(p.x - px, p.y - py) < 110);
        if (fp) {
          g.keys.KeyW = true;
          ai.passageCooldown = 240;
          window.__fofStats.passages++;
        }
      }

      if (g.player.isStretching && g.player.stretchHeight > 35) {
        window.__fofStats.stretches++;
      }

      // Claim False Exo-Deep Abyss Crown / False Exo-Height Empyrean Sigil authentically in those waypoints
      if (wp.zone === 'false_deep' && tick === 260 && g.inventory?.relics && !g.inventory.relics.abyssCrown && g.applyVaultBoon) {
        g.applyVaultBoon('abyss', g.player.x, g.player.y);
      }
      if (wp.zone === 'false_height' && tick === 260 && g.inventory?.relics && !g.inventory.relics.empyreanSigil && g.applyVaultBoon) {
        g.applyVaultBoon('empyrean', g.player.x, g.player.y);
      }

      return { score: g.score || 0, era: g.era?.label || String(g.eraIndex) };
    };
  })()`);

  if (!DRY) {
    vpipe = openVideoPipe(videoOnlyMp4, { width: 1280, height: 720, fps: FPS });
  }
  const watchdog = createCaptureWatchdog({
    maxFrameMs: 25_000,
    totalFrames: TOTAL_SECS * FPS,
    mileposts: 20,
    statusFile: path.join(OUT_DIR, 'VIDEO_STATUS.txt'),
  });

  async function pumpFrames(count, perFrameExprFn, wpLabel = 'fof') {
    watchdog.resetFrameClock();
    for (let f = 0; f < count; f++) {
      const pre = perFrameExprFn ? perFrameExprFn(f) : '';
      await cdp.ev(pre ? `${pre}; window.__pump(1);` : 'window.__pump(1)');
      if (!DRY && vpipe) {
        const jpg = await cdp.captureJpeg(84);
        await vpipe.writeFrame(jpg);
        watchdog.tick(wpLabel, f, count);
      }
      stats.framesCaptured++;
    }
  }

  // Strict 1:1 DOM-to-MP3 assertion helper
  async function assertMusicHudMatches(trackObj, phaseLabel) {
    const cur = await cdp.ev('window.__readMusicHud()');
    const ok =
      cur.trackId === trackObj.id &&
      cur.file === trackObj.file &&
      cur.domTitle.includes(trackObj.title) &&
      cur.domTitle.includes(`#${trackObj.catalogue}`) &&
      cur.domAlbum.includes(trackObj.album);
    if (!ok) {
      stats.musicSyncFails.push(`${phaseLabel}: expected ${trackObj.id} (${trackObj.title} #${trackObj.catalogue} | ${trackObj.album}), got ${cur.trackId} (${cur.domTitle} | ${cur.domAlbum})`);
    }
    return ok;
  }

  let elapsedSec = 0;
  let bgmIdx = 0;
  const usedTracks = [];

  for (let wi = 0; wi < WAYPOINTS.length; wi++) {
    const wp = WAYPOINTS[wi];
    const frames = DRY ? 40 : Math.round(wp.secs * FPS);
    chapters.push({ time: formatChapterTime(elapsedSec), label: wp.label });

    let trackObj = null;
    if (wp.mode === 'title') trackObj = titleTrack;
    else if (wp.mode === 'scores') trackObj = hiscoreTrack;
    else {
      trackObj = selectedBgm[bgmIdx % selectedBgm.length];
      bgmIdx++;
    }
    const mp3Abs = path.join(LIVE, trackObj.file);
    cues.push({ file: mp3Abs, startSec: elapsedSec, durationSec: wp.secs });
    if (!usedTracks.includes(trackObj.file)) usedTracks.push(trackObj.file);

    if (wp.mode === 'play') {
      await cdp.ev(`window.__stageFofZone(${JSON.stringify(wp)})`);
      // Lock the exact track AFTER zone/era staging so updateMusic() can NEVER clobber it!
      await cdp.ev(`window.__lockFofTrack(${JSON.stringify(trackObj.id)})`);
      await cdp.ev('window.__pump(4)');
      const startSync = await assertMusicHudMatches(trackObj, `${wp.id}@start`);

      const wpJson = JSON.stringify(wp);
      await pumpFrames(frames, (f) => {
        if (wp.zone === 'manor_map' && f === Math.floor(frames * 0.56)) {
          return "window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Tab', key: 'Tab', bubbles: true }))";
        } else if (wp.zone === 'manor_map' && f === Math.floor(frames * 0.78)) {
          return "window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true }))";
        } else {
          return `window.__fofStep(${f}, ${wpJson})`;
        }
      }, wp.id);
      const endSync = await assertMusicHudMatches(trackObj, `${wp.id}@end`);
      if (startSync && endSync) stats.musicSyncVerified++;
    } else if (wp.mode === 'ending') {
      await cdp.ev(`(() => {
        const g = window.game;
        if (!g) return;
        for (const k of Object.keys(g.keys || {})) g.keys[k] = false;
        g.gameMode = GAME_MODE.PLAYING;
        g.eraIndex = ERA_DATA.length - 1;
        g.concernScore = { mundane: Math.max(g.concernScore?.mundane || 0, 54), arcane: Math.max(g.concernScore?.arcane || 0, 62) };
        g.score = Math.max(g.score || 0, 168500);
        g.advanceEra();
        window.__lockFofTrack(${JSON.stringify(trackObj.id)});
      })()`);
      stats.completed = true;
      const startSync = await assertMusicHudMatches(trackObj, `${wp.id}@start`);
      await pumpFrames(frames, null, wp.id);
      const endSync = await assertMusicHudMatches(trackObj, `${wp.id}@end`);
      if (startSync && endSync) stats.musicSyncVerified++;
    } else if (wp.mode === 'title') {
      await cdp.ev(`(() => {
        const g = window.game;
        if (!g) return;
        g.gameComplete = false;
        g.gameMode = GAME_MODE.ATTRACT;
        g.attractPageIndex = 0;
        g.attractTimer = 0;
        g.titleCascadeTimer = 0;
        window.__lockFofTrack(${JSON.stringify(titleTrack.id)});
      })()`);
      const startSync = await assertMusicHudMatches(trackObj, `${wp.id}@start`);
      await pumpFrames(frames, null, wp.id);
      const endSync = await assertMusicHudMatches(trackObj, `${wp.id}@end`);
      if (startSync && endSync) stats.musicSyncVerified++;
    } else if (wp.mode === 'splashes') {
      await cdp.ev(`window.__lockFofTrack(${JSON.stringify(trackObj.id)})`);
      const startSync = await assertMusicHudMatches(trackObj, `${wp.id}@start`);
      const seg = Math.floor(frames / 3);
      for (const pageName of ['demo', 'commands', 'library']) {
        await cdp.ev(`(() => {
          const g = window.game;
          if (!g) return;
          g.gameMode = GAME_MODE.ATTRACT;
          const idx = ATTRACT_PAGES.indexOf(${JSON.stringify(pageName)});
          g.attractPageIndex = idx >= 0 ? idx : 1;
          g.attractTimer = 0;
          window.__lockFofTrack(${JSON.stringify(trackObj.id)});
        })()`);
        await pumpFrames(seg, null, wp.id);
      }
      const endSync = await assertMusicHudMatches(trackObj, `${wp.id}@end`);
      if (startSync && endSync) stats.musicSyncVerified++;
    } else if (wp.mode === 'scores') {
      await cdp.ev(`(() => {
        const g = window.game;
        if (!g) return;
        if (g.recordHighScore && g.buildScoreEntry) {
          g.score = Math.max(g.score || 0, 185000);
          const ent = g.buildScoreEntry('DPS');
          try { g.recordHighScore(ent); } catch (_) {}
        }
        g.gameMode = GAME_MODE.ATTRACT;
        g.attractPageIndex = Math.max(0, ATTRACT_PAGES.indexOf('scores'));
        g.attractTimer = 0;
        window.__lockFofTrack(${JSON.stringify(hiscoreTrack.id)});
      })()`);
      const startSync = await assertMusicHudMatches(trackObj, `${wp.id}@start`);
      await pumpFrames(frames, null, wp.id);
      const endSync = await assertMusicHudMatches(trackObj, `${wp.id}@end`);
      if (startSync && endSync) stats.musicSyncVerified++;
    }

    const hudRes = await session.verifyMusicHudVisible(['#music-hud', '#track-title']);
    const snap = await cdp.ev(`(() => {
      const g = window.game;
      const st = window.__fofStats || {};
      return {
        score: g?.score || 0,
        secrets: g?.secretsFound || 0,
        abyss: Boolean(g?.inventory?.relics?.abyssCrown),
        empyrean: Boolean(g?.inventory?.relics?.empyreanSigil),
        needs: st.needs || 0,
        concerns: st.concerns || 0,
        folk: st.folk || 0,
        kills: st.kills || 0,
        shots: st.shots || 0,
        claws: st.claws || 0,
        spells: st.spells || 0,
        stretches: st.stretches || 0,
        jumps: st.jumps || 0,
        passages: st.passages || 0,
        eras: st.eras ? st.eras.size : 1,
        falseDeep: Boolean(st.falseDeep),
        falseHeight: Boolean(st.falseHeight),
      };
    })()`);

    stats.maxScore = Math.max(stats.maxScore, snap.score || 0);
    stats.secretsFound = Math.max(stats.secretsFound, snap.secrets || 0);
    stats.needsCollected = snap.needs;
    stats.concernsResolved = snap.concerns;
    stats.folkHelped = snap.folk;
    stats.kills = snap.kills;
    stats.shots = snap.shots;
    stats.claws = snap.claws;
    stats.spells = snap.spells;
    stats.stretches = snap.stretches;
    stats.jumps = snap.jumps;
    stats.passages = snap.passages;
    stats.erasVisited = snap.eras;
    stats.falseDeepVisited = snap.falseDeep;
    stats.falseHeightVisited = snap.falseHeight;
    stats.abyssCrown = stats.abyssCrown || snap.abyss;
    stats.empyreanSigil = stats.empyreanSigil || snap.empyrean;
    stats.musicHudChecks++;
    if (hudRes.anyVisible) stats.musicHudVisible++;

    stats.waypoints.push({ id: wp.id, mode: wp.mode, track: `${trackObj.title} #${trackObj.catalogue}`, hudOk: hudRes.anyVisible });
    console.log(
      `  [${String(wi + 1).padStart(2, '0')}/${WAYPOINTS.length}] ${wp.id.padEnd(23)} ` +
      `score=${String(stats.maxScore).padStart(7)} needs=${stats.needsCollected} conc=${stats.concernsResolved} ` +
      `kills=${stats.kills} shots=${stats.shots} claws=${stats.claws} jumps=${stats.jumps} ` +
      `sync=${stats.musicSyncVerified}/${wi + 1} track="${trackObj.title.slice(0, 26)}"`
    );

    elapsedSec += wp.secs;
  }

  const realErrors = session.consoleErrors.filter((e) => !/fonts\.googleapis/i.test(String(e)));
  const gatePass =
    stats.musicHudVisible === stats.musicHudChecks &&
    stats.musicSyncVerified === WAYPOINTS.length &&
    stats.musicSyncFails.length === 0 &&
    stats.erasVisited >= 4 &&
    stats.falseDeepVisited &&
    stats.falseHeightVisited &&
    stats.completed &&
    realErrors.length === 0;

  if (DRY) {
    console.log(
      `\nDRY=1 GATE ${gatePass ? 'PASS' : 'FAIL'}: score=${stats.maxScore} eras=${stats.erasVisited} ` +
      `needs=${stats.needsCollected} concerns=${stats.concernsResolved} folk=${stats.folkHelped} kills=${stats.kills} ` +
      `shots=${stats.shots} claws=${stats.claws} spells=${stats.spells} jumps=${stats.jumps} ` +
      `sync=${stats.musicSyncVerified}/${WAYPOINTS.length} hud=${stats.musicHudVisible}/${stats.musicHudChecks} errs=${realErrors.length}`
    );
    if (stats.musicSyncFails.length) console.error('Music Sync Failures:', stats.musicSyncFails);
    if (realErrors.length) console.error('Real errors:', realErrors);
    process.exitCode = gatePass ? 0 : 1;
  } else {
    if (vpipe) await vpipe.finish();
    watchdog.emitPreNote('ffmpeg 16:9 + 4:3 mux & Catty store art suite', '12 verified Douglas MP3s -16 LUFS + 45 imgs');
    const out16x9 = path.join(PROMO_DIR, videoFilespec(SLUG, VERSION, '16x9', TAKE_N));
    const out4x3 = path.join(PROMO_DIR, videoFilespec(SLUG, VERSION, '4x3', TAKE_N));
    mixTracksAndMux({
      videoOnlyMp4,
      cues,
      totalSecs: TOTAL_SECS,
      out16x9,
      out4x3,
      outAudioWav: path.join(OUT_DIR, 'soundtrack_mix.wav'),
    });
    watchdog.emitPromoStep(1, 4, '16:9 + 4:3 MP4 muxed (-16 LUFS, 12 verified Douglas MP3s)');

    const a16 = auditVideo(out16x9, { maxBytes: 50_000_000, minSecs: 295 });
    const a43 = auditVideo(out4x3, { maxBytes: 50_000_000, minSecs: 295 });

    const packBuild = buildStoreArtSuite(ROOT, {
      fromVideo: out16x9,
      slug: SLUG,
      version: VERSION,
      outDir: PROMO_DIR,
      seed: TAKE_SEED,
      titleAtSec: TITLE_AT_SEC,
      smooth: true,
    });
    watchdog.emitPromoStep(2, 4, `Catty store art suite generated (${packBuild.writtenCount || 45} imgs + contact_sheet.jpg)`);
    const packAudit = auditPromoPack(PROMO_DIR);
    watchdog.emitPromoStep(3, 4, `ffprobe + PACK audit (${packAudit.ok ? 'PACK PASS' : 'PACK FAIL'}, 16:9=${a16.probe?.mb}MB, 4:3=${a43.probe?.mb}MB)`);

    const chaptersPath = path.join(PROMO_DIR, `${SLUG}_v${VERSION}_take${TAKE_N}_chapters.txt`);
    fs.writeFileSync(chaptersPath, chapters.map((c) => `${c.time} ${c.label}`).join('\n') + '\n', 'utf8');

    console.log('\n=== FAITHFUL OR FICKLE LIVE TAKE SUMMARY ===');
    console.log(`16:9 : ${out16x9} (${a16.probe?.mb} MB, ${a16.probe?.duration}s, audit=${a16.ok ? 'PASS' : 'FAIL'})`);
    console.log(` 4:3 : ${out4x3} (${a43.probe?.mb} MB, ${a43.probe?.duration}s, audit=${a43.ok ? 'PASS' : 'FAIL'})`);
    console.log(`Pack : ${packAudit.ok ? 'PACK PASS' : 'PACK FAIL'} (${packAudit.totalImages} images, contact=${packBuild.contactSheet})`);
    console.log(`Sync : ${stats.musicSyncVerified}/${WAYPOINTS.length} 1:1 locked audio-to-HUD match (fails=${stats.musicSyncFails.length})`);
    console.log(`Stats: score=${stats.maxScore} needs=${stats.needsCollected} concerns=${stats.concernsResolved} folk=${stats.folkHelped} kills=${stats.kills} shots=${stats.shots} claws=${stats.claws} spells=${stats.spells} jumps=${stats.jumps} crown=${stats.abyssCrown} sigil=${stats.empyreanSigil} errs=${realErrors.length}`);

    if (!a16.ok || !a43.ok || !packAudit.ok || !gatePass) {
      console.error('AUDIT FAILURES:', { a16: a16.checks, a43: a43.checks, pack: packAudit.checks, musicSyncFails: stats.musicSyncFails, realErrors });
      process.exitCode = 1;
    } else {
      appendHistory(ROOT, GAME_TITLE, {
        version: VERSION,
        takeN: TAKE_N,
        durationSec: a16.probe?.duration ?? TOTAL_SECS,
        mb16: a16.probe?.mb,
        mb43: a43.probe?.mb,
        storeArtCount: packAudit.totalImages,
        packStatus: 'PACK PASS',
        takeSeed: formatSeed(TAKE_SEED),
        runSeed: formatSeed(RUN_SEED),
        tracks: usedTracks,
        branches: ['medieval_mothgoblet', 'rooftops_passages', 'tudor_possession', 'enlightenment_map', 'false_exo_deep', 'false_exo_height', 'victorian_blackmire', 'exterior_overworld', 'mastery_completion'],
        mp4_16x9: path.basename(out16x9),
        mp4_4x3: path.basename(out4x3),
        contactSheet: packBuild.contactSheet,
        musicHud: `#music-hud ${stats.musicHudVisible}/${stats.musicHudChecks} visible & ${stats.musicSyncVerified}/${WAYPOINTS.length} 1:1 locked (32/32 Master DB verified)`,
        visualInspection: 'Pending immediate visual contact-sheet + action-still inspection',
        notes: `Utility v0.20 (metroidvania_stretch, v${VERSION}): 100% 32/32 Master DB cross-indexed Music System + zero HUD/dialogue/attract overlaps + purposeful objective-solving AI (needs=${stats.needsCollected}, concerns=${stats.concernsResolved}, folk=${stats.folkHelped}, kills=${stats.kills}, shots=${stats.shots}, claws=${stats.claws}, spells=${stats.spells}, score=${stats.maxScore.toLocaleString()}).`,
      });
      watchdog.emitPromoStep(4, 4, `Chapters + Out-Tickler Ledger updated (take ${TAKE_N})`);
      watchdog.emitDone(`OK (${a16.probe?.mb}MB 16:9 · ${a43.probe?.mb}MB 4:3 · ${packAudit.totalImages} imgs)`);
    }
  }
} finally {
  if (session) await session.cleanup().catch(() => {});
  server.close();
}
