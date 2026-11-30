# BATCH NOTE v12.30 — Music System Cross-Index, Systemic Fixes, HUD Overlaps & Modernization (2026-11-23)

## Version Arithmetic

`v12.24` → **`v12.30`** (`+0.06` = `0.01 × 6` substantive change areas):

1. **Music System Master DB Cross-Index (`+0.01`):**
   - Cross-verified all 32 bundled MP3s in `live/assets/music/` by SHA-256 (`32/32` byte-identical to Desktop masters in `320 for COBY` / `OST-JAM`), embedded ID3 tags, `D:\Dps phaser projects\DPS_MUSIC_MASTER.txt` (`2026-11-05`), and live Spotify oEmbed (`30/30` published tracks verified).
   - Fixed every metadata misclassification in `live/MusicManager.js`:
     - `bgm28`: release `239` (collided with *Platypus*) → **`391`** (`CCCXCI`), album `Palimpsest of Fallen Hegemony` → **`SamāššEšrā`**, canonical title **`Palimpsest Of Fallen Hegemony 02 — Halcyon Serenity`**, direct Amazon track ASIN.
     - `bgm27`: album `Smells Like Terran Spirit V` → **`Naděžnъ`**, updated Apple track URL.
     - `bgm25`: restored canonical title **`Akrasia's A Bitch And Then`**, fixed album `Тврьдо / Tvrido` → **`Тврьдо / Tvirdo`**, updated Spotify track ID (`2q61a9T0WyHs6CsviFjlq1`).
     - `bgm03`: album `SalasEsra` → **`ŠalāšEšrā`**, canonical title **`The Death Knight (01 - Wandering The Aubergine Threads Of Madness)`**.
     - `bgm18` & `bgm20`: fixed `Тврьдо / Tvrido` → **`Тврьдо / Tvirdo`**; upgraded `bgm20` Apple URL.
     - `bgm02` & `bgm29` & `bgm30`: updated Spotify (`bgm02`), Amazon direct track ASIN (`bgm29`), and canonical title (`bgm30`).
     - Added verified `#NNNN` catalogue serials to all 32 entries, house-standard `1.35em` serif Greek `α/β/γ` remaster glyphs with tooltips, hidden empty-URL streaming buttons (`spotify` on `title`/`bgm01`), and a synchronized `#music-mute` HUD button.
2. **Root Cause of v12.24 Video Audio-vs-Display Mismatch + Runtime Sync (`+0.01`):**
   - Identified exact root cause: `Game.prototype.updateMusic()` ran `this.music.shuffleGameplay()` whenever `this._musicEra !== this.eraIndex` on era transitions — overwriting `#track-title` on screen with a random track (e.g., *Akrasia*) after the recorder had already cued a different MP3 (e.g., *Readmittance To Polite Society*), causing ~1/3 of waypoints to desync while ~2/3 (non-era-switch waypoints) stayed matched.
   - Added atomic `setTrackLock()` / `clearTrackLock()` / `isLocked()` to `MusicManager`, cleanly disposes old `Audio` objects on track switch, routes High Scores attract page to `'hiscore'` (was `'title'`), and adds `window.blur` / `visibilitychange` held-key release safety.
3. **Critical Systemic Bug Fix (`this.options` Collision) + Source Unification (`+0.01`):**
   - Fixed a longstanding property collision where `Game` stored Gradius-style orbiting spirit-familiars in `this.options = []`, then overwrote `this.options = this.loadOptions()` in the constructor, and then wiped user options back to `[]` in `spawnEraContent()` — silently breaking Pause Menu `SCANLINES` / `FLASHES` toggles and corrupting `familiarOptionsV1` in `localStorage`. Renamed orbiting familiars to `this.familiarOptions` and guarded `loadOptions()` against legacy array entries.
   - Re-unified `live/main.js` (which had drifted at `v12.20`) with `live/ffx-{core,game,entities,boot}.js` via `live/tools/build_split.py` (byte-identical verified).
4. **Complete HUD, Dialogue & Attract Overlap Elimination (`+0.01`):**
   - Compacted `#music-hud` footer safe zone (`bottom: 6px`, `<= 74px` tall), raised `.dialogue-box` to `bottom: 92px`, compacted top-left DOM `.hud` (`top: 8px`) clear of `drawEraDossier()`, realigned the entire left & right HUD columns (`drawEraDossier`, `drawMetroidvaniaHUD`, `drawBandIndicator`, `drawMessageTicker`, `drawMiniMap`, `drawScoreHUD`, `drawConcernHUD`, `drawLoyaltyHUD`, `drawManorMana`, `drawSpellWheel`), and lifted every attract/overlay footer (`Title`, `High Scores`, `Field Lessons`, `Command Reference`, `Library`, `Region Map`, `Pause`, `Journeys`, `Completion`) strictly above `#music-hud`.
   - Removed stale `#rosebud-exported-splash` + broken `__rosebud/rosebud-icon.png` 404 + `mix-blend-mode: overlay` compositor stall from `live/index.html`.
5. **2026-11-23 DPS Workflow Modernization & UE5.8 L3 (`+0.01`):**
   - Added `VERSION`, root `ROADMAP.md`, root `AGENTS.md`, `tools/check_music_db.py`, `tools/ui_music_harness.mjs`, 2-lane RAM-aware `tools/battery.sh` (`(X/Y)`), dynamic keep-forever `tools/package_ffx_zips.py`, and `tools/ship.sh`.
   - Re-verified C99 kernel parity & rebuilt UE5.8 L3 DLL (`UnrealEditor-FaithfulOrFickle.dll`).
6. **Purposeful Objective-Solving Playthrough AI & Fresh Promo Suite (`+0.01`):**
   - Rewrote `tools/record_take.mjs` AI to actively locate and solve House Needs, Relics, Mundane/Arcane Concerns, Lesser Folk, Secret Vaults, Floor Passages, and combat encounters with zero aimless back-and-forth pacing or unindicated periodic jumping; enforces strict 1:1 DOM `#track-title`/`#music-album` assertions on every waypoint.
   - Generated fresh `promo/v12.30/` (5-minute 16:9 & 4:3 MP4s `< 50 MB` + 45-image Catty store art suite `PACK PASS`).

KEEP-FOREVER: `faithful-or-fickle-v12_24_FULL.zip` and `promo/v12.24/` untouched.
