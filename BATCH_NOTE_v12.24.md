# BATCH NOTE v12.24 — shuffle button + volume sliders (2026-09-19)

Douglas: "doing nothing else at all to the game, enable volume sliders and the
shuffle button in faithful or fickle, then re-release."

## What changed (three controls, nothing else)

The music HUD (bottom centre) gains a controls row between the album line and
the streaming buttons:

- **⇄ Shuffle** — jumps to a *different* gameplay track than the one playing
  (`MusicManager.shuffleNext`); counts toward the Steam shuffle consideration
  like the automatic era shuffle. The pick sticks until the game changes
  context (title ↔ play ↔ initials) as before.
- **♫ slider** — music volume 0–100 (`MusicManager.setVolume`, which already
  existed but had no control). Default 50, remembered in
  `localStorage.fof_music_volume`.
- **SFX slider** — sound-effects volume 0–100, remembered in
  `localStorage.fof_sfx_volume`, published as `window.FOF_SFX_GAIN`; the one
  line in `ffx-game.js` `playSfx` multiplies by it. Default 100 = exactly the
  old loudness.

Arrow keys / M pressed while a slider has focus stay in the HUD (do not move
Orthon or toggle mute); the slider blurs on release so the keyboard returns to
the game. Mute (M) still overrides both sliders as before.

Files: `live/index.html` (CSS + markup), `live/MusicManager.js`
(`setupControls`, `shuffleNext`), `live/ffx-game.js` (one line). Backups in
`_out/*.before-v12_24.*`.

## Version

12.21 → 12.24 (+0.01 × 3 controls). Zips faithful-or-fickle-v12_24-itch /
_FULL / -soundtrack-mp3; portable dist-desktop/FaithfulOrFickle-v12.24.0-win64.exe.
