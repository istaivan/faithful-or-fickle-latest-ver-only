# AGENTS — working on Faithful or Fickle

Read `ROADMAP.md` first (the HANDOFF CARD and Standing Rules).

- **Additive only & Keep-Forever:** Never delete, overwrite, or prune any prior version's zips (`faithful-or-fickle-v*_FULL.zip`, `*-itch.zip`, `*_ARCHIVE_FULL.zip`), `promo/v*/`, or `BATCH_NOTE_v*.md`.
- **Version bumps:** Bump `VERSION`, `live/main.js` (`GAME_VERSION`), `live/index.html` (`<title>` + `?v=` query tags), and regenerate `live/ffx-*.js` via `python live/tools/build_split.py`. Bump by **`0.01 × magnitude`** and record the exact arithmetic in `ROADMAP.md` and `BATCH_NOTE_v<VER>.md`.
- **Single source of truth for JS:** Edit `live/main.js`, then run `python live/tools/build_split.py` (which verifies byte-identical split into `ffx-core.js`, `ffx-game.js`, `ffx-entities.js`, `ffx-boot.js`). Never hand-edit `ffx-*.js` out of sync with `main.js`.
- **Music System (Douglas P. Stoothoff instrumental catalogue only):** All 32 bundled tracks in `live/assets/music/*.mp3` are cross-indexed against `D:\Dps phaser projects\DPS_MUSIC_MASTER.txt` and Desktop masters. Run `python tools/check_music_db.py` after any music change.
- **UE5 + C Kernel parity:** `tools/wasm/ffx_kernel.c` is byte-identical to `ue5/Source/FaithfulOrFickle/Private/ffx_kernel.c`. Verify via `node tools/wasm/test_ffx_kernel.mjs` and `tools/verify_migration.ps1`.
- **Heavy jobs:** Run `tools/battery.sh`, `tools/ship.sh`, `tools/ubt_build.ps1`, and `tools/record_take.mjs` through `python "D:/dps phaser projects/tools/gentle.py"` and relay every `GENTLE-RELEASE RAM before X -> after Y` line verbatim in chat.
