# BATCH NOTE v12.21 — the music database (2026-09-19)

Faithful or Fickle. Douglas: "super faithfully update the music data and add
url buttons if entire services don't have a button ... touching nothing of the
rest of the game."

## What changed

One value. `live/MusicManager.js` was checked against `DPS_MUSIC_MASTER.txt`
(the master music file built this sitting from the catalogue, the Desktop
texts, every shipped game DB, hearthis, feature.fm's public smart-link pages
and iTunes Lookup, Spotify ids verified by oEmbed). Of the 22 tracks all
already carried track links on all five services except one: `bgm27`
*Eternal Canticle Of The Guardians* pointed its Amazon button at the artist
page; it now points at the track (ASIN B0FX1NQCNJ, from the track's own
feature.fm page). The five buttons (Spotify, SoundCloud, Tidal, Amazon,
Apple) already exist, so none was added. `The Turn Of The Screw` keeps its
blank Spotify and artist-page fallbacks: the master's only Spotify/TIDAL ids
for it were a copy of *Encomium Uxoribus*'s (a copy-paste in an older game
DB, caught by the oEmbed check) and were not written.

## Version

12.20 → 12.21 (+0.01: one change). Zips faithful-or-fickle-v12_21-itch /
_FULL / -soundtrack-mp3; portable dist-desktop/FaithfulOrFickle-v12.21.0-win64.exe.
Nothing else in the game was touched.
