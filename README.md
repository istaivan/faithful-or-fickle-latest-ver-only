# Faithful or Fickle — Living Roadmap & Handoff Card

## HANDOFF CARD (2026-11-23 — `v12.30`)

- **Title:** *Faithful or Fickle* (Gothic Arcade Metroidvania — Douglas P. Stoothoff)
- **Current Shipped Version:** **`v12.30`** (prior keep-forever archive: `faithful-or-fickle-v12_24_FULL.zip`, `promo/v12.24/`)
- **Version Bump Arithmetic:** `12.24 + (0.01 × 6) = v12.30`
  1. `+0.01` — Complete 32-track Music System cross-index against `DPS_MUSIC_MASTER.txt` (`2026-11-05`) + Desktop SHA-256 masters + live Spotify oEmbed (`live/MusicManager.js`)
  2. `+0.01` — Runtime audio-to-HUD atomic sync + High Scores attract `'hiscore'` routing + `window.blur` key-release safety (`live/main.js` / `ffx-game.js`)
  3. `+0.01` — Critical systemic fix for `this.options` property collision (orbiting spirit-familiars `this.familiarOptions` vs user options `{ muted, scanlines, reducedFlashes }`) + single-source re-unification of `live/main.js` with `ffx-{core,game,entities,boot}.js`
  4. `+0.01` — Complete HUD, dialogue, and attract/overlay overlap elimination above `#music-hud` + removal of stale Rosebud splash 404 & `mix-blend-mode: overlay` compositor stall (`live/index.html`, `live/main.js`, `live/tools/hud_smoke_test.js`)
  5. `+0.01` — 2026-11-23 DPS workflow modernization (`VERSION`, root `ROADMAP.md`/`AGENTS.md`, `tools/check_music_db.py`, `tools/ui_music_harness.mjs`, 2-lane RAM-aware `tools/battery.sh` `(X/Y)`, dynamic `tools/package_ffx_zips.py`, `tools/ship.sh`, UE5.8 L3 UBT rebuild)
  6. `+0.01` — Purposeful objective-solving playthrough AI + 1:1 locked audio-to-HUD assertions in `tools/record_take.mjs` + fresh `promo/v12.30/` 5-minute 16:9 & 4:3 videos + 45-image store art suite
- **UE5 Migration Status:** **L3** (`ue5/Binaries/Win64/UnrealEditor-FaithfulOrFickle.dll`, C99 kernel byte-identical `tools/wasm/ffx_kernel.c` === `ue5/Source/FaithfulOrFickle/Private/ffx_kernel.c`, `test_ffx_kernel.mjs` 1e-9 parity)
- **Full Legacy Design Log:** Preserved in [live/ROADMAP.md](live/ROADMAP.md) and [live/COMPLETION_ROADMAP.md](live/COMPLETION_ROADMAP.md).

## Standing Rules

1. **Keep-Forever Packaging:** Every version zip (`*-itch.zip`, `*_FULL.zip`, `*_ARCHIVE_FULL.zip`) and `promo/v*/` stays on disk forever. Packaging is strictly additive.
2. **Single Source of Truth:** Edit `live/main.js`, then run `python live/tools/build_split.py`.
3. **Music Purity & Cross-Index:** Douglas P. Stoothoff instrumental catalogue only (`32/32` verified by `python tools/check_music_db.py`). Display format: `<Title> #<Serial> [<Roman>] <α/β/γ>`.
4. **Harness & Ship Gates:** Run `tools/battery.sh` (`0 not`) and `tools/ship.sh` through `gentle.py`.

## v12.30 Music Database Audit Corrections (32/32 Verified)

All 32 MP3s in `live/assets/music/` matched `32/32` byte-for-byte (SHA-256) against Douglas's canonical Desktop masters (`320 for COBY` / `OST-JAM`), and all 30 published Spotify URLs verified live via Spotify oEmbed:

| Slot | Serial | Fixed Release | Fixed Title / Album / URL Correction |
|---|---|---|---|
| `title` | `#1101` | `[DXXXII]` | Added `#1101`; hid dead empty Spotify button (master row carried copy-pasted *Encomium Uxoribus* links) |
| `bgm01` | `#1100` | `[DXXXI]` | Added `#1100`; hid dead empty Spotify button (master row carried copy-pasted *Rumbling Cave* links) |
| `bgm02` | `#0946` | `[CCCLXXVI]` | Added `#0946`; updated Spotify track URL to `1FruN0xwrBLnnguvk7A0qc` |
| `bgm03` | `#0917` | `[CCCXLVII]` | Added `#0917`; fixed album diacritics `SalasEsra` → `ŠalāšEšrā` and canonical title |
| `bgm18` | `#0983` | `[CDXIII]` | Added `#0983`; fixed album transliteration typo `Тврьдо / Tvrido` → `Тврьдо / Tvirdo` |
| `bgm20` | `#0987` | `[CDXVII]` | Added `#0987`; fixed `Tvirdo` typo; upgraded Apple track link (`1818264785?i=1818265065`) |
| `bgm25` | `#0990` | `[CDXIX]` | Added `#0990`; restored canonical title `Akrasia's A Bitch And Then`, fixed `Tvirdo`, upgraded Spotify (`2q61a9T0WyHs6CsviFjlq1`) |
| `bgm27` | `#1053` | `[CDLXXXIII]` | Added `#1053`; fixed misclassified album `Smells Like Terran Spirit V` → `Naděžnъ`; upgraded Apple link |
| `bgm28` | `#0961` | `[CCCXCI]` | Added `#0961`; fixed colliding release `239` (Platypus!) → `391` (`CCCXCI`), fixed album `Palimpsest of Fallen Hegemony` → `SamāššEšrā`, upgraded Amazon track link |
| `bgm29` | `#0821` | `[CCLI]` | Added `#0821`; upgraded Amazon link from album page to direct track ASIN (`B0CWJZ44Z5`) |
| `bgm30` | `#1091` | `[DXXII]` | Added `#1091`; canonical title `Mirror Fall OST 06 — Stratospheric Starkness` |
| All 32 | `#0586A`–`#1101` | All verified | Every track carries `#serial`, Roman numeral, house-standard `1.35em` serif Greek `α` on all 6 remasters, and atomic `setTrackLock()` sync |

## Interaction Log

- **2026-11-23 (`v12.30`, `+0.06` = `0.01 × 6`):** Full Music System Master DB cross-index + atomic runtime/recorder track sync; fixed `this.options` / `this.familiarOptions` collision & unified `main.js` <-> `ffx-*.js`; eliminated all HUD/dialogue/attract `#music-hud` & top-left vitals overlaps + removed broken Rosebud splash; modernized to 2026-11-23 DPS workflow (`tools/check_music_db.py`, `tools/ui_music_harness.mjs`, `tools/battery.sh`, `tools/ship.sh`, UE5.8 L3 rebuild); rewrote playthrough AI to solve objectives purposefully without jitter/blind jumping; captured fresh `promo/v12.30/` suite.
