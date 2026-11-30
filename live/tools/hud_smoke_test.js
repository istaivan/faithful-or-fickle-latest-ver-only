// HUD layout smoke test — checks that all persistent on-screen HUD rectangles
// (canvas panels + DOM overlay boxes + #music-hud safe zone at 720p->1080p scale)
// don't overlap each other or run off-screen.
// Run: node live/tools/hud_smoke_test.js
// Keep rects in sync with draw* methods in main.js & live/index.html.
const W = 1920, H = 1080;

const rects = {
  domHudBars:    [18, 12, 290, 142],                // .hud vitals (top-left, scaled 1.5x from 720p)
  dossier:       [22, 118 + 82, 470, 262],          // drawEraDossier (y=200..462)
  inventoryHUD:  [22, 392 + 82, 470, 186],          // drawMetroidvaniaHUD (y=474..660)
  bandIndicator: [24, 668, 104, 292],               // drawBandIndicator (y=668..960)
  eraText:       [W - 740, 14, 720, 76],            // .era-indicator (top-right, y=14..90)
  miniMap:       [W - 484, 106, 450, 128],          // drawMiniMap (y=106..234)
  scoreHUD:      [W - 484, 240, 450, 174],          // drawScoreHUD (y=240..414)
  concernHUD:    [W - 484, 420, 450, 168],          // drawConcernHUD (y=420..588)
  loyaltyHUD:    [W - 484, 594, 450, 196],          // drawLoyaltyHUD (y=594..790)
  manorManaBar:  [W - 484, 796, 450, 28],           // drawManorMana (y=796..824)
  spellWheel:    [W - 380 - 28 - 14, (H - 224) - 26, 408, 138], // drawSpellWheel (y=830..968)
  domDialogue:   [560, 818, 800, 146],              // .dialogue-box (centered, bottom:92px -> y<=964)
  musicHud:      [260, 974, 1400, 98],              // #music-hud footer safe-zone (y=974..1072)
};

function overlap(a, b) {
  const [ax, ay, aw, ah] = a, [bx, by, bw, bh] = b;
  const ox = Math.max(0, Math.min(ax + aw, bx + bw) - Math.max(ax, bx));
  const oy = Math.max(0, Math.min(ay + ah, by + bh) - Math.max(ay, by));
  return ox > 0 && oy > 0 ? { ox, oy } : null;
}

const keys = Object.keys(rects);
let problems = 0;
for (let i = 0; i < keys.length; i++) {
  for (let j = i + 1; j < keys.length; j++) {
    const o = overlap(rects[keys[i]], rects[keys[j]]);
    if (o) { problems++; console.log(`OVERLAP: ${keys[i]} x ${keys[j]} -> ${o.ox}x${o.oy}px`); }
  }
}
for (const k of keys) {
  const [x, y, w, h] = rects[k];
  if (x < 0 || y < 0 || x + w > W || y + h > H) { problems++; console.log(`OFF-SCREEN: ${k} [${x},${y},${w},${h}]`); }
}
console.log(problems ? `\n${problems} layout problem(s).` : '\nAll clear: 13 HUD panels + #music-hud safe zone, zero overlaps, nothing off-screen.');
process.exit(problems ? 1 : 0);
