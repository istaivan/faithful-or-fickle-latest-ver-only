# Playthrough Learnings — Faithful or Fickle (v12.24)

- **Massive 4-Era Metroidvania + Twin False Realms:** Spans Medieval (`Castle Mothgoblet`), Tudor (`Spoonwick Hall`), Enlightenment (`Chateau de Faux-Pas`), and Victorian/Edwardian (`Blackmire Manor`), PLUS deep `False Exo-Deep` (sideways thermal currents, Nightmare minibosses, Abyss Crown) and radiant `False Exo-Height` Empyrean (alignment-wheel Planar Powers demigods, Empyrean Sigil).
- **Rosebud Exported Splash Curtain (`#rosebud-exported-splash`):** `live/index.html` displays a 1.5s `#rosebud-exported-splash` div on boot; removing it cleanly once `window.game` initializes ensures gameplay starts immediately in the first frames for Y8's 20-second hover preview.
- **Music HUD (`#music-hud`, v12.24):** 32 bundled Douglas P. Stoothoff MP3s (`titlebgm`, `hiscore`, `bgm01..bgm30`) with v12.24's `⇄ Shuffle` button and `♫` / `SFX` volume sliders visible at bottom-center throughout all 12 waypoints.
- **Roadmap Feedback Deferral Candidate (for future Faithful or Fickle versions):**
  - *Candidate 1:* Expose a lightweight `window.__FOF_STATE` read-only snapshot (era, region, score, service grade, relics, nearby targets) alongside existing `tools/runtime_smoke.cjs` to make automated Metroidvania telemetry tests even cleaner.
