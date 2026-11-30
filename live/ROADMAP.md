# Faithful or Fickle - Living Roadmap

_Last updated: **v11.50 - RUN MASTERY STARS (kernel-rated lives+service on completion overlay). Prior: v11.41 - MOBILE-AWARE SPLASH / CONTROL TEXT (pure addition; desktop byte-for-byte unchanged). On touch devices, every control-explanation surface (title/attract footers, HOW-TO tutorial pages, the full COMMAND card, pause footer, Journeys naming + list, high-score initials entry, high-score splash, Library exterior + nav, interlude prompt) now describes the on-screen buttons instead of keyboard keys, via a single mobControls() substring-glossary transform applied at render (and at the command-card measure pass too, so wrapping matches). mobControls() is a strict no-op on desktop, so the keyboard build is byte-for-byte identical and all smokes stay green. Mute -> 'use your device volume / silent switch' (no on-screen mute button by design). Verified mobile output with a forced-touch headless harness (which also caught + fixed an early recursion bug). Mobile strings are browser-only (render when IS_TOUCH_DEVICE) - eyeball on a device; awkward phrasings are one-line glossary tweaks. v9.70 remains official.**_

## Maintenance rule

- Update this file after every future interaction that changes the game, assets, design direction, or deferred work.
- Treat this document as the handoff source of truth for later development outside Rosebud, including Claude Opus or other tools that cannot generate media.
- Keep asset references as project-relative paths such as `assets/...` and `assets/audio/...`.


## ⏰ JAM DEADLINE — FINAL

itch.io AI Browser Jam 3 closes **today, Monday 23 June 2026, 8:00 PM Pacific**. **v9.55 is the final pre-deadline submission build** (v9.51 is the safe fallback) — feature-complete and passing the full per-ship verification gate. Items still listed below this line are post-jam / deferred polish, not blockers for submission.

## NEXT BUILD SESSION - build-ready spec (Twin False Realms, Phase 2)

_**STATUS: Twin False Realms PHASE 2 COMPLETE.** Item A (false exo-height) shipped in v9.85. Item B (the false deep’s horizontal thermal currents, ~54 sideways winds) + its mirror (the false height’s ~54 rising thermals + cross-gusts) shipped in v9.90 via one generalized axis-driven current engine. The spec below is retained as the build record._

_Post-jam / judging-period bonus work. **v9.70 remains the official submission; never regress it.** v9.80 is the latest bonus build (false exo-deep populated + doubled + sealed). The two items below are the agreed next-session scope. Build them EXACTLY the way v9.80 built the false exo-deep, inverted upward, and STOP EARLY (catch the stop 10-15% early) so the zip always presents. All art procedural - no AI image generation. Frugal reuse/tint is sanctioned (composite/tint existing sheets to meet stipulations in spirit)._

### A. FALSE EXO-HEIGHT - a non-infringing planar multiverse (mirror of the false exo-deep, UP)

Build a brand-new realm of the **same magnitude** as the false exo-deep, in the heights/sky, themed as an original "outer-planes alignment-wheel" multiverse of **deity / demigod-tier** enemies (Manual-of-the-Planes-style fan-canon, **strictly non-infringing**: invent every name and design; use NO WotC trademarks).

**Mirror reference:** do what v9.80 did for the deep, inverted upward. Grep the source for `FALSE_DEEP_FLOOR_Y`, `buildFalseDeep`, the `'fd'` formation region, the false-deep terrain block in the Level, and the alien band in `drawBackground` - each has a height twin to add.

**Constants** (top of main.js, beside the deep twins):
- `FALSE_HEIGHT_CEIL = EXOTIC_SKY_TOP - 24000` (= -44300). Band = [FALSE_HEIGHT_CEIL, EXOTIC_SKY_TOP] = 24,000px (matches the false deep's 24k).
- Re-ceiling the kill-zone (mirror the deep's re-floor): extend the camera clamp UP - the `Math.max(WORLD_TOP, ...)` in the camera targetY (the deep edited the `Math.min` side to FALSE_DEEP_FLOOR_Y) becomes `Math.max(FALSE_HEIGHT_CEIL, ...)`. Add/extend a top-kill: `if (player.y < FALSE_HEIGHT_CEIL - 240) loseLife('soared', '...past the last vault of heaven...')`.
- Height meter pegs at "top" equally: ensure the height/depth meter (the band table running BEDROCK_SEAL_Y->WORLD_BOTTOM and its sky counterpart) clamps so the false height reads as the very top (mirror: the deep meter ends at WORLD_BOTTOM, so the false deep reads as "bottom").

**Access** (per-era spawns; new method `buildFalseHeight()`, called in `spawnEraContent` beside `buildFalseDeep`): rare `'passage'` `HiddenTerrainBlock` "false-firmament bricks" punched into the TOP of the exotic-sky ceiling; smash UP to breach, `targetY` up inside the band. Mirror the deep's access bricks. Per-era spawns (access bricks, prize, planar minibosses) go here; this.entities/this.hiddenBlocks are cleared per era so these re-spawn correctly.

**Terrain - built ONCE in the Level** (mirror the false-deep terrain block; place right after it). Terrain is fixed geometry: do NOT push it per-era (that was the v9.80 dup bug we fixed). Add ~1,400 floating celestial chambers + broad landing halls across the full width in [FALSE_HEIGHT_CEIL+200, EXOTIC_SKY_TOP-200], tagged `falseHeight:true`; PLUS a **FINAL-FINAL FIRMAMENT** - a weird heightfield CAPPING the very top (hanging DOWN from FALSE_HEIGHT_CEIL), ~500 segments, every segment running solidly past the top kill-line, tagged `falseFirmament:true`. Match v9.80's verified counts (1,396 platforms / 514 cap segments).

**Formations** - add an `'fh'` region to the Level `regions` array (mirror `'fd'`): `{ key:'fh', yLo: FALSE_HEIGHT_CEIL+1300, yHi: EXOTIC_SKY_TOP-900, spacing:2700, floating:true, deep:false, height:true, exotic:true, region:'sky', biome:6, bias:'none' }`, PLUS a rooted-to-firmament branch (`else if (rg.key==='fh' && rng(...) < 0.34) { baseY = FALSE_HEIGHT_CEIL + rng(...); rooted=true; }`). Target ~725 formations (matches the deep). They inherit destructible bricks + formation-miniboss hooks + riotous exotic palettes for free.

**Background** - an alien **EMPYREAN band** in `drawBackground` for [FALSE_HEIGHT_CEIL, EXOTIC_SKY_TOP] (mirror the false-deep alien band): a radiant/prismatic celestial wash (gold/white/aurora) with additive shimmer sheets, ending in a weird **final-firmament visual** at the very top - radiant nacre / starfield / prismatic veins (the empyrean answer to the deep's oily glowing-veined bedrock). Extend render bounds UP: the exterior-surround `startY` (mirror the `endY` change to FALSE_DEEP_FLOOR_Y), and the sky gradient top if a seam appears. The camera-viewport sky fill already covers the band, like the deep.

**Minibosses - the PLANAR POWERS tier** (NEW, exclusive to the false height, ~1/8 of the roster like the deep's nightmare tier, but demigod/deity-scale - a grand notch above nightmare). Reuse `exoticArchetypeFor` + `drawExoticCreature` + the 128-pattern hatch; add new archetypes or tinted variants per plane (radiant gold for the upper planes; infernal iron/crimson for the lower). Distribute across the alignment wheel below. Mirror the nightmare spawn block in `buildFalseDeep` (scale, x1.5 HP, big score, e.planar flag), tuned grander.

**Non-infringing alignment-wheel spec** (the creative core). These are ORIGINAL names. The bracketed planes are listed ONLY so the spectrum is mapped correctly - **DO NOT use the bracketed names, nor any WotC creature names (devil, demon, modron, slaad, archon, guardinal, eladrin, yugoloth, githyanki, etc.) as labels.** Invent procedural designs; no AI art.
- LG [Mount Celestia] -> **The Sevenfold Aurelium** - Lanterned Wardens (radiant winged tribunal-seraphs)
- NG [Elysium] -> **The Blessed Glades** - Beast-Saints (haloed guardian-beasts)
- CG [Arborea] -> **The Wild Empyrean** - Free Choristers (riotous star-dancers)
- LN [Mechanus] -> **The Geared Concordance** - Inevitors (clockwork tribunal-engines)
- N  [Outlands] -> **The Balanced Marches** - Grey Arbiters
- CN [Limbo] -> **The Churning Expanse** - Chaos-Titans (form-shifting toad-lords)
- LE [Nine Hells] -> **The Nine Iron Pits** - Pit-Barons (horned iron tyrants)
- NE [Hades] -> **The Grey Famine** - Soul-Brokers (gaunt merchants of misery)
- CE [The Abyss] -> **The Unmaking Gulf** - Maw-Princes (devouring lords). USE THIS NAME, not "Abyss," to avoid colliding with the deep's Abyss Crown.

Arrange the band so the wheel reads as a spectrum (e.g., good-aligned realms toward one horizontal end, evil toward the other; lawful vs chaotic banded by depth-within-the-layer). ~9 realms; each contributes >=1 demigod miniboss; total ~1/8 of the roster (match the deep's nightmare share).

**Persistent prize** - a celestial twin of the Abyss Crown: the **EMPYREAN SIGIL**, via a new `applyVaultBoon('empyrean')` case (mirror the `'abyss'` case) found in a vault `HiddenTerrainBlock` in the false height. Persists across eras (add `empyreanSigil` to `inventory.relics`). Grant a DISTINCT powerful boon so it complements rather than duplicates the Crown - suggestion: +shot damage AND an extra mid-air dash/float (or a brief damage-reflecting aura). Wire its effect where the Crown is wired (the dmg calc; plus the new movement effect in `Familiar.update`).

### B. HORIZONTAL THERMAL CURRENTS in the false exo-deep

Re-use the heights' **thermal updraft** system (`generateHeightUpdrafts` / `drawUpdrafts` / the lift branch in `Familiar.update`, stored in `this.updrafts`), but inside the false exo-deep, oriented **HORIZONTALLY with random directions** - lateral "the air runs sideways" currents that shove the cat left/right (the reciprocal of the deep's vertical falling pipes).
- Add an `axis` ('v'|'h') + `dir` (+1|-1) + `push` (speed) to the current objects (or a parallel `this.crossCurrents` array). Generate horizontal bands within [EXOTIC_DEEP_FLOOR_Y, FALSE_DEEP_FLOOR_Y] each era (mirror `generateHeightUpdrafts` but with horizontal extents + a random dir); **CAP the count** (like the updraft cap).
- `Familiar.update`: while inside a horizontal current, add lateral velocity toward `dir` (reduce horizontal control, push sideways), clamped to a capped lateral speed - the lateral analog of the updraft lift.
- `drawUpdrafts`: branch on `axis` - horizontal channel wash + mote-streaks drifting sideways + flow chevrons pointing along `dir`. Reuse the exact procedural recipe, rotated 90 degrees (wind=blue, spark=gold as today).

### Verification + ship ritual (same gate as every release)
Terrain built ONCE in the Level (no per-era dup). `node --check` -> integrity sweep (add new fields to the allowlist: `crossCurrents` and any new `this.X` arrays; the platform/formation tags falseHeight/falseFirmament are data, not method calls) -> `python3 tools/build_split.py` -> 3 smokes (runtime/HUD/rand) -> a **Level-build harness** (copy /tmp/fdcheck.cjs pattern) counting falseHeight platforms / `fh` formations / final-firmament segments and asserting magnitude ~= the false deep (1,396 / 725 / 514). Bump version (-> ~v9.85). Add a COMPLETION_ROADMAP.md changelog row + update this file. `cp` both roadmaps to /mnt/user-data/outputs. Build the zip. `present_files`. Catch the stop 10-15% early so the zip always presents.

**Magnitude targets (match v9.80 false deep):** ~1,400 platforms - ~725 formations - ~500 final-cap segments - ~1/8-roster exclusive miniboss tier - 1 persistent cross-era prize - alien band + weird final-cap visual - rare access bricks - render-bound extension. The false height should feel every bit as substantial as the false deep, just radiant instead of abyssal.

## Current project identity

- Current title: **Faithful or Fickle**.
- Previous working title: **Familiar: Stretching Through Time**.
- Genre: 2D browser Metroidvania / exploratory platformer.
- Player: a stretchy cat Familiar serving incompetent occult aristocrats.
- Tone: dark comic horror, British/European aristocratic satire, public-domain folklore, gothic absurdity, old chapbook/jest-book energy.
- Setting: era-shifting manor/castle world spanning late medieval, Tudor, Enlightenment/rococo, and early 1900s/Victorian-Edwardian occult households.
- Core loop:
  - Explore manor, castle exterior, rooftops, sky chapel routes, cellars, crypts, and deep roots.
  - Use stretch traversal to reach high items/platforms.
  - Fight/avoid horror household enemies.
  - Survive possession windows that disrupt control.
  - Collect House Needs, relics, powerups, score, and House Service concerns.

## Current technical architecture

- Buildless browser project.
- Main files:
  - `index.html`: canvas, HTML HUD layer, dialogue overlay, health/stretch/mana bars.
  - `main.js`: game engine, player, enemies, level/platforms, UI drawing, scoring, magic, powerups, concerns.
- Rendering: Canvas 2D, procedural overlays and sprites/background assets.
- Audio: HTMLAudioElement manager in `main.js` now uses named manifests, pooled SFX, mute toggle, era music, and region music switching.
- Options: lightweight localStorage-backed options under `familiarOptionsV1` for mute, scanline overlay, and reduced possession/overlay flashes.
- No bundler, no transpiler.

## Current controls

- Move: `A/D`, `ArrowLeft/ArrowRight`.
- Jump: `W`, `ArrowUp`, `Space`.
- Stretch: `Shift`.
- Attack: `J` or `X`.
- Cast selected spell: `K` or `Z`.
- Cycle spells: `Q` / `E`.
- Use odd floor passages: `W/S` or `ArrowUp/ArrowDown` near dumbwaiters, chutes, chimneys, hoists, and winches.
- Start from attract/title screen: `Space` or `Enter`.
- Command reference: `C` during attract mode or gameplay.
- Pause/options overlay: `P` or `Escape` during gameplay; navigate with `Up/Down` or `W/S`, confirm with `Space`/`Enter`, resume with `P`/`Escape`, pointer/touch entries are supported.
- Mute: `M`, also available from pause/options.
- High-score initials entry: `Up/Down` rotates current character, `Left/Right` moves slot, `Space/Enter` confirms.

## Implemented systems

### Era structure

- New runs now create deterministic session seeds and per-era seeds used by ruler profiles and layout variation.
- Each era now generates a randomized lord/lady profile with original attributes: Acumen, Authority, Piety, Guile, Sorcery, Temper, Vanity, Militarism, Mercy, and Avarice.
- Ruler profiles include randomized epithets, two trait descriptors, top attributes, competence/danger ratings, and a bent label such as `COMPETENT`, `ERRATIC`, or `INCOMPETENT`.
- Competence, danger, temper, and sorcery now modestly affect possession pressure, making some masters more volatile than others.
- Four era data entries exist in `ERA_DATA`:
  - Medieval: Lady Ysabel Mothgoblet / Castle Mothgoblet.
  - Tudor: Dame Prudence Spoonwick / Spoonwick Hall.
  - Enlightenment: Madame Clotilde de Faux-Pas / Chateau de Faux-Pas.
  - Victorian/Edwardian: Lord Algernon Blackmire / Blackmire Manor.
- Era guest NPCs now use original, historically flavored period names/roles rather than generic placeholders.
- Era progression occurs when the player reaches the far right with enough House Needs.

### Vertical/exterior world expansion

- Each era now uses a massive side-view estate footprint:
  - `MANOR_ROOM_COUNT = 96`, making the internal manor/castle side-view map a full large Metroidvania-scale estate.
  - `EXTERIOR_SCREEN_COUNT = 128`, making the exterior manor town/countryside layer a broad overworld-scale side-view route.
  - `WORLD_WIDTH = MANOR_INTERIOR_WIDTH + EXTERIOR_WORLD_WIDTH`.
  - `WORLD_TOP = -5200`.
  - `WORLD_BOTTOM = 4200`.
- Camera tracks across the larger manor and exterior overworld while rendering only nearby rooms/platforms for performance.
- Regions currently recognized by `getRegionName()`:
  - Manor Interior
  - Rooftops & Towers
  - Sky Chapel Route / High Sky Chapel Route
  - Cellars & Estate Roots
  - Deep Crypts
  - Estate Yard & Manor Town
  - Era Town Road
  - Countryside Overworld
  - Far Country & Era Road
- `Level.configureForEra()` procedurally expands each era with:
  - 96 manor/castle rooms of side-view floors, galleries, rooftops, sky routes, cellars, crypts, and repeated traversal shelves.
  - 128 exterior overworld screens covering estate yard, town roads, countryside, far country, and era road.
  - Hand-authored setpieces and existing odd service-route landings layered on top.
  - Seeded per-run/per-era gap, shelf, floor, and overworld-platform jitter so manor layouts are not identical between runs while remaining stable during the active run.
- Each `ERA_DATA` entry now has a `visualIdentity` describing its distinct manor/interior look, exterior town/countryside look, palette, sky colors, asset-sheet cell ranges, and terrain offset:
  - Medieval: sooty Norman stone, walled bailey, thorn woods, muddy pilgrim road.
  - Tudor: red-brick galleries, black oak beams, hedged hunting park, market gables, tiltyard.
  - Enlightenment: rococo salons, laboratories, formal star gardens, canals, clockwork follies.
  - Victorian/Edwardian: gaslit corridors, iron conservatories, rail halt, soot town, cemetery lanes, foggy moor.

### Possession effects

- Master Possession now has differentiated per-era control/visual treatments via `POSSESSION_EFFECTS`:
  - Medieval: thorn-crown shock aura.
  - Tudor: gilt cutlery seizure aura.
  - Enlightenment: rational galvanic geometry aura.
  - Victorian/Edwardian: ectoplasmic mesmerist leash aura.
- While mentally grabbed, the familiar visibly frizzes like a shocked/wet cat, gains glowing eyes, and receives a controller-specific glowing outline/overlay distinct from the global possession screen tint.

### Strange manor floor passages

- `FloorPassage` traversal objects now provide odd inter-floor shortcuts activated with `W/S` or `ArrowUp/ArrowDown` near the marker.
- Current passages include pantry dumbwaiters, a laundry chute, rope-and-basket hoist return, priest-hole chimney route, soot-slick chimney drop, and a bone-cellar dumbwaiter/winch pair.
- One chimney route is gated by Rafter Rosary to preserve some Metroidvania progression.

### Magic system

- Current spells in `MAGIC_SPELLS`:
  - `ASH STAR`: projectile/ember burst damage.
  - `MOTH VEIL`: short protection via `parasolHex`-like effect.
  - `ROOT BELL`: area pulse that slows enemies.
  - `MIRROR STEP`: short dash/teleport.
- Player state includes:
  - `mana`
  - `selectedSpell`
  - `spellCooldown`
  - `magicBursts`
- Mana regenerates over time and is visible in the HTML HUD.

### Combat, combos, secrets, and enemies

- Attack uses `J` / `X` with a forward hitbox.
- Claw combat now supports a 12-move old-arcade-style combo chain using original move names and broad non-infringing genre conventions:
  - Paw Jab
  - Double Rake
  - Mantelpiece Cross
  - Tail Candelabra
  - Chimney Uppercut
  - Mourning Flurry
  - Roofline Pounce
  - Crypt Breaker
  - Stretch Ladder Slash
  - Grave-Boot Drop
  - Parlor Hex Wheel
  - Familiar Riot
- Combo move selection reacts to posture/state: grounded chain count, airborne down attacks, stretch state, upward Parlor Hex finishers, and longer chain finishers.
- The Familiar is now drawn with articulated procedural posture overlays: body/head, ears, paws, tail, whiskers, stretch body, attack reach, run/air/stretch/attack poses, and possession effects.
- Cracked terrain/false wall secrets are implemented as destructible blocks that can be damaged by claw swipes, magic bursts, and stretch pressure.
- Hidden cracked terrain can reveal powerups or spawn new floor-passage routes.
- Secrets found are tracked in run state, HUD, score entries, and completion overlay.
- Current destructible secret examples include pantry plaster, chimney bricks, stair stones, witch lintels, cellar mortar, crypt cat-door slabs, road-spirit milestones, market culverts, and thorny field walls.
- Existing enemies include base manor enemies and vertical-world enemies:
  - haunted armour
  - silver spoon spider
  - ancestral embarrassment
  - tax phantom
  - guest who overstayed
  - weathervane banshee
  - cloud chapel gargoyle
  - buried prior
  - root cellar marquis
- Enemy constructor supports custom HP.
- Root Bell slow uses `slowTimer` and reduced time scale.
- `guardian` behavior exists for larger enemies.

### Arcade front-end, high scores, and powerups

- Full 1980s/early-1990s arcade-style attract shell now exists on canvas.
- Title/splash screen now presents **FAITHFUL OR FICKLE** as a dramatic cascading diagonal movie-title reveal: FAITHFUL enters first from the upper-left, OR lands in the middle, and FICKLE finishes toward the lower-right with ornate gothic flourish.
- A color-cycling animated copyright line, `(c) 2026 Douglas P. Stoothoff`, sits just below the FICKLE landing area; its letters bob, stretch upward, dash sideways, pulse with spell-ring accents, and twitch subtly to echo the Familiar's gameplay moves.
- Title/splash screen starts gameplay with `Space` / `Enter` and now advertises claw combos breaking cracked blocks to reveal hidden powerups and passages.
- Attract mode rotates between title, top-20 high scores, dynamic demonstration/tutorial, and command reference pages.
- Demonstration/tutorial page is now more verbose and intelligible, pairing each animation with explicit labels, callout arrows, control cues, and explanatory text for stretch, spells, House Service markers, odd passages, possession, destructible secret terrain, and claw-combo posture changes.
- High-score table stores 20 positions locally under `familiarArcadeHighScoresV1` with initials, main score, Mundane subscore, Arcane subscore, combined Service total/grade, needs, relics, rooms, secrets found, estate outcome, and stage reached.
- End-of-run high-score qualification opens a rotary three-character initials entry.
- Command reference is available with `C` during attract mode and gameplay.
- Main score HUD exists.
- Best score saved in `localStorage` as `familiarBestScore`.
- Combo counter and multiplier are active.
- Rising score popups are active.
- Pause/options overlay is implemented as a canvas menu that freezes gameplay while keeping keyboard and pointer/touch handlers active. It shows run score, room progress, House Service, and estate status; it can resume, toggle audio, toggle scanlines, toggle reduced flashes, open the command card, or quit to title.
- Powerup deck includes 20 entries:
  - Moon Blade
  - Lion Charm
  - Druid Orb
  - Tower Gem
  - Serpent Scale
  - Ogre Pepper
  - Mirror Crown
  - Bat Sigil
  - Coin Grail
  - Clockwork Plum
  - Rune Fig
  - Ember Ale
  - Silver Cudgel
  - Phoenix Button
  - Wyrm Bootlace
  - Goblin Voucher
  - Parasol Hex
  - Atlas Morsel
  - Opal Fang
  - Figgy Pudding
- Powerups affect combat, movement, scoring, pickups, damage, possession, stretch cap/regeneration, etc.

### House Service secondary score system

- Separate score tracks:
  - Mundane Concerns
  - Arcane Concerns
- HUD panel: **HOUSE SERVICE**, showing Mundane score, Arcane score, pending concern counts, combined Service total, and live Service grade.
- Concern markers are placed across the world and can be resolved by body/head contact.
- Concern totals persist across era transitions during a run.
- Combined House Service grades are implemented:
  - Neglected House
  - Spotty Service
  - Adequate Menace
  - Model Familiar
  - Paragon Servant
- Concern visitors currently include:
  - the Pale Clerk
  - Mistress Drizzlequill
  - Brother Barleygrim
  - Old Hob of the Milepost
  - Prior Ash-Bell
  - the Hedge Witch
  - Black Shuck-in-Waiting
  - Sir Squint of the Sealed Letter
  - Madam Nettlebone
- Visitor-specific rewards are implemented:
  - Pale Clerk: key or score bonus depending on concern.
  - Mistress Drizzlequill: Bat Sigil slow-fall boon.
  - Brother Barleygrim: health restoration.
  - Old Hob: Lion Charm speed boost.
  - Prior Ash-Bell: health and mana.
  - Hedge Witch: Druid Orb stretch regeneration.
  - Black Shuck-in-Waiting: Serpent Scale shield.
  - Sir Squint: mana restoration.
  - Madam Nettlebone: Clockwork Plum possession freeze.
- Visitor-specific high-Arcane-Service reaction dialogue now triggers when the Arcane Service score reaches 38 or higher, giving each House Service visitor a distinct response to the Familiar's occult reputation.
- Concern content deliberately uses original/public-domain folklore flavor, not protected AD&D names/lore.

### Faithful/Fickle estate fate layer

- A choices-matter estate axis now tracks the Familiar's helpful versus harmful consequences across the run:
  - `light`
  - `dark`
  - `prosperity`
  - `ruin`
  - `harvest`
  - `military`
  - `helped`
  - `harmed`
- Ordinary lesser-folk markers now appear across the manor, town, and countryside:
  - Kitchen scullion
  - Dairy maid
  - Tenant bean grower
  - Miller apprentice
  - Charcoal burner
  - Wash-house widow
  - Market clerk
  - Hedge nurse
- Touching lesser folk while the Familiar is free helps their day-to-day work, raises prosperity/harvest/helped, and awards **COMMON GOOD** points.
- Touching lesser folk during Master Possession harms their work, raises ruin/military/harmed, creates **DARK DUTY** consequences, and now scores with the betrayal/alignment multiplier.
- Resolving House Service concerns now also nudges the estate toward light/prosperity/helped outcomes and scores as faithful service.
- Main scoring supports an optional alignment argument: neutral, faithful, or betrayal.
- Faithful actions receive a larger **HARD FAITH** multiplier when defending an incompetent/dangerous master is harder than normal.
- Betrayal/dark-duty actions receive an **AGAINST GRAIN** multiplier when undermining a more competent or stable master is harder than normal.
- HUD panel: **FAITHFUL / FICKLE**, showing estate score, current outcome title, helped/harmed counts, harvest, and war pressure.
- High-score entries now store estate loyalty, outcome title, helped count, and harmed count; the high-score page shows estate outcome and loyalty.
- Completion overlay now prominently shows:
  - final estate outcome title
  - Mundane House Service score
  - Arcane House Service score
  - combined Service score and grade
  - loyalty/estate score
  - helped and harmed folk
  - harvest and war pressure
  - prosperity-versus-ruin narrative summary

## Media expansion completed for handoff

Because future work may happen outside Rosebud without asset generation, a large reusable media bank was generated in this pass.

### Existing pre-expansion assets

Visuals before this pass included roughly:

- 4 familiar sprites:
  - `assets/familiar-sprite.webp`
  - `assets/familiar-tudor-sprite.webp`
  - `assets/familiar-enlightenment-sprite.webp`
  - `assets/familiar-victorian-sprite.webp`
- 4 backgrounds:
  - `assets/medieval-manor-bg.webp`
  - `assets/tudor-manor-bg.webp`
  - `assets/enlightenment-chateau-bg.webp`
  - `assets/victorian-manor-bg.webp`
- 4 portraits:
  - `assets/lady-medieval-portrait.webp`
  - `assets/lady-tudor-portrait.webp`
  - `assets/lady-enlightenment-portrait.webp`
  - `assets/master-portrait.webp`
- 1 enemy sprite:
  - `assets/horror-enemy.webp`
- 1 tileset:
  - `assets/tileset-medieval.webp`
- Audio before this pass:
  - `assets/audio/manor-theme.mp3`
  - `assets/audio/stretch-sfx.mp3`
  - `assets/audio/hiss-sfx.mp3`

### New visual asset sheets generated

Each of the following is intentionally a 16-up sheet or concept pack. Together they add 256+ visual candidates for later slicing, cropping, or direct use as sheets.

- `assets/familiar-alt-forms-16up.webp`
  - 16 alternate familiar forms and possible skins.
- `assets/lord-lady-portrait-pack-16up.webp`
  - 16 aristocrat/visitor portrait concepts.
- `assets/household-horror-enemies-16up.webp`
  - 16 horror household enemy sprites.
- `assets/folklore-visitor-monsters-16up.webp`
  - 16 folklore visitor/monster NPCs, including Pale Clerk and Hedge Witch-style figures.
- `assets/castle-exterior-background-pack-16up.webp`
  - 16 exterior/castle/estate background thumbnails.
- `assets/crypt-cellar-background-pack-16up.webp`
  - 16 crypt/cellar/deep underground background panels.
- `assets/manor-room-background-pack-16up.webp`
  - 16 interior manor room background panels.
- `assets/terrain-tiles-16-biomes.webp`
  - 16 terrain/tile texture biomes.
- `assets/ui-frames-icons-16up.webp`
  - 16 UI frames/icons.
- `assets/magic-spell-vfx-16up.webp`
  - 16 magic/VFX sprites.
- `assets/powerups-relics-16up.webp`
  - 16 powerup/relic icons.
- `assets/house-need-items-16up.webp`
  - 16 House Need/quest item icons.
- `assets/guest-npc-sprites-16up.webp`
  - 16 guest NPC sprites.
- `assets/era-door-gate-props-16up.webp`
  - 16 doors/gates/traversal props.
- `assets/candles-breakables-drops-16up.webp`
  - 16 breakables and drop items.
- `assets/title-marketing-art-pack-16up.webp`
  - 16 title/menu/key art concepts.

### New audio generated

48 new audio files were generated, expanding audio by at least 16:1 over the original 3 audio assets.

Music loops:

- `assets/audio/theme-medieval-lute-choir-loop.mp3`
- `assets/audio/theme-tudor-spoon-hall-loop.mp3`
- `assets/audio/theme-enlightenment-salon-loop.mp3`
- `assets/audio/theme-victorian-seance-loop.mp3`
- `assets/audio/theme-castle-exterior-loop.mp3`
- `assets/audio/theme-sky-chapel-loop.mp3`
- `assets/audio/theme-crypt-cellar-loop.mp3`
- `assets/audio/theme-boss-witchcourt-loop.mp3`

Core movement/combat/UI SFX:

- `assets/audio/sfx-jump-cat-spring.mp3`
- `assets/audio/sfx-double-jump-grave-boots.mp3`
- `assets/audio/sfx-claw-swipe.mp3`
- `assets/audio/sfx-critical-claw.mp3`
- `assets/audio/sfx-candle-break.mp3`
- `assets/audio/sfx-door-creak-gate-open.mp3`
- `assets/audio/sfx-key-pickup.mp3`
- `assets/audio/sfx-heart-pickup.mp3`
- `assets/audio/sfx-relic-pickup.mp3`
- `assets/audio/sfx-powerup-arcade.mp3`
- `assets/audio/sfx-score-popup.mp3`
- `assets/audio/sfx-combo-rise.mp3`

Spell/possession SFX:

- `assets/audio/sfx-ash-star-cast.mp3`
- `assets/audio/sfx-moth-veil-cast.mp3`
- `assets/audio/sfx-root-bell-cast.mp3`
- `assets/audio/sfx-mirror-step-cast.mp3`
- `assets/audio/sfx-possession-start.mp3`
- `assets/audio/sfx-possession-end.mp3`

Enemy SFX:

- `assets/audio/sfx-enemy-defeat-armour.mp3`
- `assets/audio/sfx-enemy-spoon-spider.mp3`
- `assets/audio/sfx-enemy-phantom-poof.mp3`
- `assets/audio/sfx-banshee-swoop.mp3`
- `assets/audio/sfx-gargoyle-grind.mp3`
- `assets/audio/sfx-root-cellar-marquis.mp3`

House Service / visitor SFX:

- `assets/audio/sfx-concern-resolved-mundane.mp3`
- `assets/audio/sfx-concern-resolved-arcane.mp3`
- `assets/audio/sfx-pale-clerk-reward.mp3`
- `assets/audio/sfx-hedge-witch-reward.mp3`
- `assets/audio/sfx-black-shuck-reward.mp3`
- `assets/audio/sfx-prior-ashbell-reward.mp3`
- `assets/audio/sfx-madam-nettlebone-reward.mp3`

Powerup/resource/fanfare/UI SFX:

- `assets/audio/sfx-clockwork-plum-freeze.mp3`
- `assets/audio/sfx-mirror-crown-multiplier.mp3`
- `assets/audio/sfx-damage-shield-hit.mp3`
- `assets/audio/sfx-mana-regain.mp3`
- `assets/audio/sfx-stretch-power-refill.mp3`
- `assets/audio/sfx-era-clear-fanfare.mp3`
- `assets/audio/sfx-game-complete-fanfare.mp3`
- `assets/audio/sfx-ui-select-parchment.mp3`
- `assets/audio/sfx-ui-deny-manor.mp3`
- `assets/audio/sfx-secret-discovered.mp3`

## Asset integration status

### Visual integration completed in current pass

- Added 32-up raster icon sheets for the lord/lady attribute and pickup/indicator language:
  - `assets/raster-attribute-icons-32up.webp`
  - `assets/raster-pickup-indicator-icons-32up.webp`
- Added an 8x4 `drawRasterIcon(...)` helper in `main.js` with procedural fallback rendering.
- The compact era/ruler dossier now uses raster attribute icons for the current ruler's top stats.
- Powerup pickups and active-effect timers now use raster pickup/indicator icons where available.
- Added 4x4 sprite-sheet helpers in `main.js`:
  - `sheetCellRect(...)`
  - `drawSheetCell(...)`
  - `drawTiledSheetCell(...)`
- The expanded visual bank is now loaded and actively used in gameplay:
  - `assets/household-horror-enemies-16up.webp` for distinct enemy cells.
  - `assets/guest-npc-sprites-16up.webp` for era guest NPCs.
  - `assets/folklore-visitor-monsters-16up.webp` for House Service concern visitors.
  - `assets/powerups-relics-16up.webp` for powerups/relic style pickups.
  - `assets/house-need-items-16up.webp` for House Need quest items.
  - `assets/era-door-gate-props-16up.webp` for gates and the era exit door.
  - `assets/candles-breakables-drops-16up.webp` for candles and drops.
  - `assets/terrain-tiles-16-biomes.webp` for region-specific platform textures.
  - `assets/manor-room-background-pack-16up.webp`, `assets/castle-exterior-background-pack-16up.webp`, and `assets/crypt-cellar-background-pack-16up.webp` for layered regional backdrops.
  - `assets/magic-spell-vfx-16up.webp` for spell burst art.
  - `assets/lord-lady-portrait-pack-16up.webp` and `assets/ui-frames-icons-16up.webp` for HUD embellishment.
  - `assets/title-marketing-art-pack-16up.webp` on the completion overlay.
- Older single sprites/backgrounds remain as fallbacks and era anchors.

### Audio integration completed in current pass

- Added a named `AUDIO_FILES` manifest and pooled SFX/music structure in `main.js`.
- Region and era music now switches among manor, exterior, sky chapel, crypt/cellar, and possession/boss tracks after the first user gesture.
- Added `M` mute/unmute toggle.
- Wired SFX for jump, double jump, stretch, claw attack, crits, candles, gates, pickups, powerups, spell casts, possession start/end, concern resolution, visitor rewards, enemy defeats, era clear, and game completion.
- Existing audio filenames are already descriptive/purpose-based, so no asset rename was needed.

## Deferred gameplay/design tasks

### Level/world structure

- Expand from one long horizontal run to a true Metroidvania map:
  - room graph
  - named regions (DONE v10.25 - regionLabelAt names every zone; crossing into one raises a fading banner)
  - backtracking loops
  - shortcuts
  - locked routes based on relics/spells/House Service scores
- Expand current odd floor passages into a fuller secret-route network with era-specific destinations and hazards.
- Add authored map graphs and landmarks inside the now-massive generated manor/overworld footprints so the 96-room interiors and 128-screen exteriors become more intentionally routed.
- Add fast-travel, region gates, and signposting for the expanded estate scale. (Signposting DONE v10.25; fast-travel + region gates remain.)
- Secret cracked terrain now exists with scoring, `sfx-secret-discovered`, hidden powerups, and secret passage creation; expand this into full secret rooms and chained secret-route networks.

### Traversal and abilities

- Cracked terrain/false walls can now become secret traversal links when broken; current revealed routes use existing FloorPassage mechanics.
- Expand stretch mechanic:
  - ceiling cling (DONE v10.20 - hook the ceiling underside, crawl along it with A/D, drop on jump/down/release/edge; drains the stretch coil)
  - stretch grapple to hooks/bells
  - body bridge
  - stretch recoil launch (DONE - jumping while stretched releases the coil as a large spring up onto high platforms)
  - squeezing through grates
- Add region-specific traversal hazards:
  - roof wind
  - crypt water/fog
  - chapel bell shockwaves
  - hedge maze thorns
  - black river currents
- Expand relics beyond current three:
  - Rafter Rosary
  - Grave Boots
  - Parlor Hex
  - add Mirror Collar, Moon Paw, Root Whisker, Clockwork Tail, Ash Bell.

### Magic system

- Balance mana costs and cooldowns.
- Add more spells or upgrades:
  - Moonbeam Fence
  - Chapel Ash
  - Witch-Court Seal
  - Black Dog Blink
  - Basilisk Punctuation
  - Nettle Spark
  - Time Plum
- Add spell-specific unlocks (DONE - QUINTESSENCE, the hidden fifth spell, unlocks by discovery via its own flag rather than by era), enemy weaknesses (DONE - SPELL_STRONG element matchups give bonus damage + an EFFECTIVE cue), and traversal uses.
- Add spell icons from `assets/magic-spell-vfx-16up.webp` or `assets/ui-frames-icons-16up.webp`.

### Enemy/visitor expansion

- Give every enemy a distinct sprite, behavior, damage pattern, and drop table.
- Add minibosses (DONE for the eight guaranteed SIGNATURE GUARDIANS incl. Root Cellar Marquis + Bell Tower Gargoyle - now authored boss FSMs with leash, telegraphed wind-ups, signature attacks, comic awaken/defeat lines, AND a double life as weak luminescent surface-band disguise-avatars whose swatting builds per-place grudges the boss taunts you with; the three below remain as distinct-mechanic ideas):
  - The Pale Clerk as audit hazard.
  - Hedge Witch as rival/ally duel.
  - Root Cellar Marquis boss.
  - Bell Tower Gargoyle guardian.
  - Witch-Court tribunal encounter.
- Keep folklore/public-domain inspiration generic and original; do not copy protected AD&D monsters, stat blocks, proper nouns, settings, or lore.

### Presentation & discovery

- **The Beast & Lore Library - a rotating-exhibit chamber (TIE Fighter "library" style).** A dedicated viewable area / game mode (e.g. GAME_MODE.LIBRARY, reached from the title/attract menu, a pause-menu item, and/or a hotkey like the map's Tab; freezes the sim) that lets the player browse everything the game contains, inspired by the LucasArts TIE Fighter in-flight encyclopedia where each craft rotated slowly on a pedestal beside its dossier. Two catalogs reached through a "rotary rolodex" dial (spin with arrows / scroll / drag to bring an entry to the front; two tabs or two concentric rings):
  - **MONSTERS:** every creature in the game - the casual enemies (CASUAL_ENEMIES), per-era guards, the eight signature guardians AND their disguise-avatars, the exotic deep/sky and false-realm beasts (leviathans, tarasques, seraphim, thrones, the Planar Powers), the lesser folk, and spies. Each is shown LARGE and ROTATING (reuse the existing procedural canvas-vector creature draws; "rotation" = a draw transform / facing sweep / faux-3D turntable via horizontal-scale oscillation + shading, NOT a real 3D model and NOT any new art). Each gets a dossier: name, kind/archetype, behaviour, attack pattern, which realm/vertical band it lairs in, a danger rating, and a flavour blurb in the chapbook register.
  - **CONCEPTS:** the game's ideas, mechanics and lore - loyalty/betrayal and the Orthon familiar; House Service (Mundane/Arcane); the five arcane arts incl. the hidden QUINTESSENCE; the ten relics; every realm (charted heights/crypt, exotic sky/deep, the false firmament and false bottom, the alignment-wheel multiverse); the boss grudge system; the Lynwood Chronicle lore; and the Manual-of-the-Planes Great-Wheel cosmology now drawn on the firmament cap. Each with its explanation text.
  - **All explanation texts:** collate the copy that already exists (MAGIC_SPELLS descriptions + traditions, relic descriptions, region/zone lore, boss awaken/defeat lines, COMMAND_LINES, tutorial steps) into one structured catalog, and author the missing creature dossiers (habitat, danger, behaviour) in the established voice.
  - Optional COLLECTION meta-goal: entries start as silhouette / "unrecorded" and unlock as the player first encounters each creature or concept in play (reuse a "seen" set in the spirit of mapRegionsSeen), turning the library into a bestiary to complete.
  - Build order (multi-session): (1) the structured catalog data layer [DONE v10.65]; (2) the rolodex dial UI + navigation + the freeze/mode plumbing [DONE v10.65]; (3) the rotating-model renderer [DONE v10.65 - param-driven tinted silhouettes + rune-medallions on a cos-scaleX turntable]; (4) the text/dossier panels [DONE v10.65]; (5) discovery gating + the collection tally [remaining]. Real one-for-one gameplay graphics via constructed Enemy instances [DONE v10.70]; the COURT shelf of lords/ladies via real portrait assets [DONE v10.70]; obvious key-cap entry prompt [DONE v10.70]. Pseudo-3D bevelled wafer-extrusion rotation skinned with the real graphic, perimeter bevel via runtime chamfer transform + a Pillow gen_relief.py baking bevelled relief from the real source art [DONE v10.75]; ESC->library-exterior signposting from the title/high-scores/explanation splashes [DONE v10.75]. Remaining: the GUESTS shelf and the ITEMS shelf (relics, powerups, pickups) - next pass, straight into the universal rotating-exhibit renderer; extend the Pillow bevel to the pickup/item cells; push the wafer toward medium-voxel depth; discovery-gating/collection tally; a true facing-sweep; and possibly curating the long ~176-entry beast list.

### Environment art - rock-formation style progression

- **Make the rock formations progress in STYLE by vertical band instead of reading as bland solid-colour blocks.** Today every formation uses one shared treatment (_drawFormationBlock: strata bands + bevel + grout + stone-skin) and only its HUE varies (_formationPalette), so they look samey everywhere. Wanted: a progression where the whole STYLE - palette AND treatment (block shape / tier-merge behaviour, surface skin, bevel + grout character, overlay motifs, even geometry) - changes by where the formation sits:
  - **8 distinct styles descending the EXO-DEEP** (DEEP_FLOOR_Y -> EXOTIC_DEEP_FLOOR_Y, one per 1/8) so the long abyssal descent visibly changes character as you go down.
  - **8 distinct styles ascending the EXO-HEIGHT** (HEIGHT_CEIL -> EXOTIC_SKY_TOP, one per 1/8) so the towering climb changes character as you rise.
  - **UTTERLY WEIRD, theme-aligned styles in the FALSE EXO-DEEP and FALSE EXO-HEIGHT**, matching those realms' established vector themes: false-deep = the deranged magenta/violet Tempest-lightning bio-weirdness (toxic glow, fractal/diamond growths, wrong geometry); false-height = the celestial Manual-of-the-Planes alignment-wheel weirdness (golden sacred-geometry rock, planar-sigil inclusions, impossible/iridescent strata).
  - **GENTLER variation in the normal ground zones** - ground->crypt (0 -> DEEP_FLOOR_Y) and ground->ordinary heights (HEIGHT_CEIL -> 0): a subtle shift, not riotous.
  - **KEEP A SMALL FRACTION plain/solid** (the current bland look) for contrast, so the variety reads as deliberate.
  - Implementation sketch: a _formationBand(baseY) classifier (zone + 0..7 band index) feeding both _formationPalette (band-characteristic hue families/saturation/scheme; weird palettes for the false zones; gentle for ground; a plain-roll for the preserved fraction) AND _drawFormationBlock (per-band bevel/grout/skin selection, tier-merge bias, and cheap additive glow/motif overlays for the false zones). Reuse the existing pillow stone-skins (ROCK_PILLOW_SHEETS) + procedural fallbacks; keep everything behind the perf governor (lean path) and verified with an op-counting harness like the Tempest floors got.
  - Build order (multi-session): (1) band classification + progressive PALETTE [STARTED v10.60]; (2) per-band block TREATMENT (bevel/grout/skin/tier bias); (3) weird false-zone geometry + glow motifs; (4) the ground-zone gentle pass; (5) tuning + locking the preserved-plain fraction.

### House Service expansion

- Mundane/Arcane Concern scores now gate two shortcut pairs:
  - Mundane Service 35 unlocks a servants ledger shortcut and return route.
  - Arcane Service 38 unlocks a witch-post crossing and return route.
- Expand those first progression gates into a fuller network of score-locked servant, clergy, witch, and road-spirit routes.
- Add visitor-specific repeat encounters beyond the newly added high-Arcane-Service reaction lines.
- Add concern chains:
  - Pale Clerk audit chain.
  - Hedge Witch boundary chain.
  - Prior Ash-Bell clergy counter-hex chain.
  - Black Shuck gate protection chain.
- Add a post-era House Service grade screen.

### Narrative/dialogue

- Add larger dialogue pools by era, region, visitor, and House Service reputation tier.
- Add possession dialogue by current region and active concern.
- Add guest chatter based on House Service scores.
- Add unlock dialogue for new relics and spells.
- Expand attract-mode tutorial pages with more enemy, visitor, spell, and scoring demonstrations.

### UI/HUD

- Compact ruler dossiers now display randomized master/lady competence, danger, bent, top attributes, and trait text with raster icons.
- Pause/options overlay now exists with persistent audio, scanline, and reduced-flash settings plus command-card access and quit-to-title.
- Continue improving ruler profile presentation into an optional expanded dossier/log screen if the compact HUD becomes crowded.
- Add spell wheel or compact spell cards.
- Improve minimap into vertical region map.
- Add concern log overlay.
- Expand final score breakdown beyond the newly added estate and House Service verdicts:
  - best score comparison
  - era clear bonuses
  - secrets
  - room-charting percentage
  - relic collection count

### Balancing

- Balance faithful defense and betrayal resistance multipliers so against-the-grain scoring remains meaningful without runaway score inflation.
- Balance seeded layout jitter bounds and manually verify House Needs, relics, service markers, secret blocks, gates, and shortcuts remain reachable across many seeds.
- Balance possession frequency now that ruler danger/temper/sorcery can alter possession pressure.
- Balance claw combo damage, score awards, secret block HP, and how quickly magic/stretch can reveal secret terrain.
- Balance vertical traversal difficulty.
- Balance mana regeneration and spell costs.
- Balance enemy HP and damage.
- Balance powerup durations and drop rates.
- Balance concern rewards to avoid trivializing keys/health/mana.
- Ensure all House Needs are reachable without softlocks.

### Technical polish

- Split `main.js` into modules eventually:
  - `game.js`
  - `player.js`
  - `level.js`
  - `enemy.js`
  - `items.js`
  - `audio.js`
  - `ui.js`
  - `data.js`
- Add simple asset manifest.
- Add debug teleport/dev controls behind a flag for testing vertical routes.
- Add save/load for options and best score only; avoid persistent level state unless needed.
- Keep browser-native, buildless ESM.

## Known risks / handoff cautions

- Generated 16-up sheets are currently used through runtime 4x4 cropping helpers rather than sliced into individual files.
- Future Opus/handoff users can still place, add, or replace new asset sheets later; add them to `EXPANDED_VISUAL_ASSETS` or `AUDIO_FILES`, then assign cells in the relevant draw/audio mappings.
- Some generated sheets include blurred or indistinct faces by design/safety; use them as portraits/silhouettes or crop around useful non-face elements.
- The game still keeps procedural fallbacks for resilience if a sheet fails to load.
- HTML/CSS overlays are not visible in runtime canvas screenshots, so verify HUD/DOM by code inspection too.
- The game should remain non-infringing: use broad old-school fantasy/tabletop atmosphere, public-domain folklore, and original names only.

## Last verified status

- After the pause/options overlay pass, static browser-ESM validation passed with no blocking diagnostics.
- A fresh runtime smoke test also passed with no console/runtime errors or resource failures, and the canvas attract title screen rendered correctly.
- Manual route testing should still verify: seeded layout jitter reachability across many seeds, free Familiar helps lesser folk, possessed Familiar harms them, **HARD FAITH** and **AGAINST GRAIN** score labels appear in play, compact ruler dossier readability, and pause/options navigation during active play.
