'use strict';
class Game {
    constructor() {
        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.keys = {};
        this.camera = { x: 0, y: 0 };
        this.eraIndex = 0;
        this.era = ERA_DATA[0];
        this.runSeed = hashSeed(`${Date.now()}:${Math.random()}:${performance.now()}`);
        this.eraSeeds = ERA_DATA.map((_, index) => hashSeed(`${this.runSeed}:era:${index}`));
        this.rulerProfiles = ERA_DATA.map((_, index) => this.generateRulerProfile(index));
        this.rulerProfile = this.rulerProfiles[0];
        this.gameMode = GAME_MODE.ATTRACT;
        this.previousGameMode = GAME_MODE.ATTRACT;
        // Streaming-catalogue music (Douglas P. Stoothoff) — featured music + HUD.
        try { this.music = (typeof window !== 'undefined' && window.MusicManager) ? new window.MusicManager() : null; if (this.music) this.music.play('title'); } catch (_) { this.music = null; }
        this.attractTimer = 0;
        this.attractPageIndex = 0;
        this.titleMinibosses = [];   // 1-4 minibosses prowling the title-screen edges (lazily spawned)
        this.titleBullets = [];
        this.explainMode = false;
        this.explainIndex = 0;
        this.demoTimer = 0;
        this._explFreeze = null;   // attract loop: when set, holds the explanation step a reader is scrolling so its text does not cycle away
        this._explScrollTrack = null;   // hit-rect of the explanation scroll-column, set while that screen is drawn
        this._libArticleTrack = null; this._libArticleDragging = false;   // Library article scrollbar: hit-rect + active-drag flag
        this._explDots = null;          // hit-cells of the explanation position dots, set while that screen is drawn
        this.highScores = this.loadHighScores();
        this.pendingScoreEntry = null;
        this.activeJourney = null;   // the named journey this run is bound to (null = unsaved quick play)
        this.journeyMenu = null;     // the title-screen JOURNEYS picker state
        this.initialEntry = { letters: ['C', 'A', 'T'], index: 0, charIndexes: [2, 0, 19] };
        this.health = 100;
        this.stretchPower = 100;
        this.mana = 100;
        this.maxMana = 100;
        this.maxHealth = 100;
        this.selectedSpell = 0;
        this.hiddenSpellFound = false;       // the hidden fifth art is gained only by finding its reliquary, never by era
        this.spellCooldown = 0;
        this.magicBursts = [];
        this.bullets = [];
        this.enemyBullets = [];
        this.skirmishShots = [];
        this.shotDrops = [];
        this.spies = [];
        this.familiarOptions = [];
        this.shootCooldown = 0;
        this.shot = { rate: 0.22, spread: 1, pierce: false, level: 1 };
        this.bossFight = null;
        this.bossResolved = false;
        this.traitor = false;
        this.lordAllyTimer = 6;
        this.manorMana = 70; this.manorManaMax = 120; this.interventionTimer = 16; this.infiltratorDrainTimer = 4; this.estateDrainFlash = 0; this.guestAudience = null; this.guestAudienceTimer = 12; this.lordAvatar = { x: 0, y: 0, alpha: 0, scale: 1, wanderX: 0, wanderY: 0, retargetTimer: 0 }; this.consortAvatar = { x: 0, y: 0, alpha: 0, t: 0, dutyTimer: 12, retargetTimer: 4, targetX: 0, targetY: 0 }; this.manaSpendFlash = null; this.spellServiceCd = 0; this.armoryCd = 0;
        this.betrayKeyLatch = false;
        this.entities = [];
        this.cullWasm = loadCullWasm();
        this._cullFallback = new Uint8Array(2048);
        this.perfLevel = 0; // 0 full detail .. 3 lean; raised automatically when frames run slow, lowered when fast
        this.perf = { ema: 16.7, frames: 0, lastEval: 0, lastChange: 0 };
        this.frameSkip = 0;        // MAME-style: 0 = render every frame; N = render 1 of (N+1) frames (sim still runs every frame)
        this.frameSkipCounter = 0;
        this.perfCeil = 3;         // the governor may not raise perfLevel above this; frameskip lowers it to FORCE more detail back
        this.shakeMag = 0;   // screen-shake magnitude (decays each frame)
        this.hitStop = 0;    // brief whole-sim slowdown on heavy impacts (seconds, real-time)
        this.sparks = [];    // lightweight impact-spark particles
        this.items = [];
        this.pickups = [];
        this.candles = [];
        this.gates = [];
        this.concerns = [];
        this.lesserFolk = [];
        this.hiddenBlocks = [];
        this.floorPassages = [];
        this.passageCooldown = 0;
        this.passageHintCooldown = 0;
        this.inventory = { keys: 0, hearts: 0, needs: 0, relics: { rafterRosary: false, graveBoots: false, parlorHex: false, mirrorCollar: false, moonPaw: false, rootWhisker: false, clockworkTail: false, ashBell: false, abyssCrown: false, empyreanSigil: false } };
        this.score = 0;
        this.concernScore = { mundane: 0, arcane: 0 };
        this._mundaneGateAnnounced = false; this._arcaneGateAnnounced = false;
        this.loyalty = { light: 0, dark: 0, prosperity: 0, ruin: 0, harvest: 0, military: 0, helped: 0, harmed: 0 };
        this.concernLog = [];
        this.showConcernLog = false;
        this.bestScore = Number(localStorage.getItem('familiarBestScore') || 0);
        this.scoreMultiplier = 1;
        this.comboCount = 0;
        this.comboTimer = 0;
        this.clawChain = 0;
        this.clawChainTimer = 0;
        this.activeClawMove = CLAW_COMBO_MOVES[0];
        this.attackLatch = false;
        this.secretsFound = 0;
        this.scorePopups = [];
        this.activePowerups = {};
        this.powerupSerial = 0;
        this.clearedRooms = new Set();
        this.mapVisited = new Set();
        this.currentRoom = 0;
        this.roomMessageTimer = 0;
        this.guestTalkCooldown = 0;
        this.attackTimer = 0;
        this.attackCooldown = 0;
        this.isPossessed = false;
        this.possessionTimer = 0;
        this.possessionTask = null;
        this.audioStarted = false;
        this.assets = {};
        this.options = this.loadOptions();
        this.pauseMenuIndex = 0;
        this.pauseMenuRects = [];
        this.audio = { sfxPools: {}, musicTracks: {}, currentMusic: null, currentMusicKey: '', muted: this.options.muted };
        this.lastRegionMusicKey = '';
        this.possessionWasActive = false;
        this.gameComplete = false; this.runDead = false; this.runStartBest = this.bestScore || 0; this.eraGrades = [];
        this.messageHistory = [];

        this.setupEventListeners();
        this.resize();
        window.addEventListener('resize', () => this.resize());
        this.init();
    }

    async init() {
        await this.loadAssets();
        this.level = new Level();
        this.player = new Familiar(380, 840);
        this.spawnEraContent(true);
        this.startLoop();
        try { if (window.fofSteam) window.fofSteam.consider({ launch: true }); } catch (e) {}
    }

    loadHighScores() {
        try {
            const parsed = JSON.parse(localStorage.getItem(HIGH_SCORE_KEY) || 'null');
            if (Array.isArray(parsed) && parsed.length >= 20) return parsed.slice(0, 20);
        } catch (error) {}
        return DEFAULT_HIGH_SCORES.map(entry => ({ ...entry }));
    }

    saveHighScores() {
        localStorage.setItem(HIGH_SCORE_KEY, JSON.stringify(this.highScores.slice(0, 20)));
        try { if (window.fofSteam) window.fofSteam.consider({ score: true }); } catch (e) {}
    }
    resetHighScores() {
        // Wipe the saved board back to the house default ranks (used by the DEL key on the high-scores splash page).
        this.highScores = DEFAULT_HIGH_SCORES.map(entry => ({ ...entry }));
        this.saveHighScores();
        this.playSfx('uiDeny', 0.7);
        this.flashMessage('High scores reset to the house defaults.');
    }

    loadOptions() {
        const defaults = { muted: false, scanlines: true, reducedFlashes: false };
        try {
            const parsed = JSON.parse(localStorage.getItem(OPTIONS_KEY) || 'null');
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return { ...defaults, ...parsed };
        } catch (error) {}
        return defaults;
    }

    saveOptions() {
        localStorage.setItem(OPTIONS_KEY, JSON.stringify(this.options));
    }

    captureJourneyState() {
        // The resumable META of a run \u2014 the rest of each era regenerates deterministically from runSeed + eraIndex.
        return {
            eraIndex: this.eraIndex, runSeed: this.runSeed, score: this.score, lives: this.lives,
            traitor: !!this.traitor, concernScore: { ...this.concernScore }, loyalty: { ...this.loyalty },
            secretsFound: this.secretsFound || 0, estateCondition: this.estateCondition ?? 0.44, bestScore: this.bestScore || 0,
            stage: (ERA_DATA[this.eraIndex] && ERA_DATA[this.eraIndex].label) || ('Era ' + ((this.eraIndex || 0) + 1))
        };
    }
    autosaveJourney() {
        if (!this.activeJourney) return false;
        return saveJourneyRecord(this.activeJourney, this.captureJourneyState());
    }
    beginJourney(name) {
        // Start a fresh run bound to a NAMED journey file, then checkpoint the first era immediately.
        this.startNewRun();                       // (this clears activeJourney) so bind AFTER it
        this.activeJourney = (name || '').toString().slice(0, 12) || 'WANDERER';
        this.autosaveJourney();
        this.flashMessage(`A new journey begins: \u201C${this.activeJourney}\u201D. Your progress is kept between eras.`);
    }
    continueJourney(name) {
        // Resume a saved journey from its last era checkpoint (the era restarts with the saved meta-progression).
        const rec = loadJourneyRecord(name);
        if (!rec || !rec.state) { this.beginJourney(name); return; }
        const s = rec.state;
        this.startNewRun();                       // full clean reset (also spawns the first era)
        this.activeJourney = name;
        this.runSeed = s.runSeed || this.runSeed;
        this.eraSeeds = ERA_DATA.map((_, i) => hashSeed(`${this.runSeed}:era:${i}`));
        this.rulerProfiles = ERA_DATA.map((_, i) => this.generateRulerProfile(i));
        this.eraIndex = Math.max(0, Math.min(ERA_DATA.length - 1, s.eraIndex || 0));
        this.era = ERA_DATA[this.eraIndex];
        this.rulerProfile = this.rulerProfiles[this.eraIndex];
        this.score = s.score || 0; this.lives = s.lives || 9; this.traitor = !!s.traitor;
        this.concernScore = { mundane: 0, arcane: 0, ...(s.concernScore || {}) };
        this.loyalty = { ...this.loyalty, ...(s.loyalty || {}) };
        this.secretsFound = s.secretsFound || 0; this.estateCondition = s.estateCondition ?? 0.44;
        if (s.bestScore && s.bestScore > (this.bestScore || 0)) this.bestScore = s.bestScore;
        this.camera = { x: 0, y: 0 }; this.currentRoom = 0;
        this.spawnEraContent(true);               // rebuild the level for the resumed era
        this.flashMessage(`Journey \u201C${name}\u201D resumed at ${this.era.label}.`);
        this.playSfx('uiSelect', 0.8);
    }
    startNewRun() {
        this.gameMode = GAME_MODE.PLAYING;
        this.attractTimer = 0;
        this.gameComplete = false; this.runDead = false; this.runStartBest = this.bestScore || 0; this.eraGrades = [];
        this.activeJourney = null;   // quick play is unsaved; beginJourney/continueJourney re-bind after this
        this.lives = 9;
        this._liquidHurtCd = 0;
        this._deathLock = false;
        this.eraIndex = 0;
        this.era = ERA_DATA[0];
        this.runSeed = hashSeed(`${Date.now()}:${Math.random()}:${performance.now()}`);
        this.eraSeeds = ERA_DATA.map((_, index) => hashSeed(`${this.runSeed}:era:${index}`));
        this.rulerProfiles = ERA_DATA.map((_, index) => this.generateRulerProfile(index));
        this.rulerProfile = this.rulerProfiles[0];
        this.score = 0;
        this.traitor = false;
        this.concernScore = { mundane: 0, arcane: 0 };
        this._mundaneGateAnnounced = false; this._arcaneGateAnnounced = false;
        this.loyalty = { light: 0, dark: 0, prosperity: 0, ruin: 0, harvest: 0, military: 0, helped: 0, harmed: 0 };
        this.concernLog = [];
        this.showConcernLog = false;
        this.powerupSerial = 0;
        this.camera = { x: 0, y: 0 };
        this.currentRoom = 0;
        this.messageHistory = [];
        this.pauseMenuIndex = 0;
        this.clawChain = 0;
        this.clawChainTimer = 0;
        this.activeClawMove = CLAW_COMBO_MOVES[0];
        this.attackLatch = false;
        this.secretsFound = 0;
        this.estateCondition = 0.44;
        if (this.inventory && this.inventory.relics) { this.inventory.relics.abyssCrown = false; this.inventory.relics.empyreanSigil = false; } // clean slate per run
        this.hiddenSpellFound = false; this.selectedSpell = 0; // the hidden fifth art must be re-found each run
        this._regionSeen = false; this.currentRegionLabel = null; this.regionBanner = null; // signposting starts fresh each run
        this.mapRegionsSeen = new Set();   // every named region the cat has entered \u2014 the fog-of-war for the estate map
        this.bossGrudges = {}; // each run, the bosses forget last run\u2019s insults and start a fresh tally
        this.spawnEraContent(true);
        this.playSfx('uiSelect', 0.8);
    }

    generateRulerProfile(eraIndex) {
        const era = ERA_DATA[eraIndex];
        const seed = this.eraSeeds?.[eraIndex] ?? hashSeed(`${this.runSeed || 1}:era:${eraIndex}`);
        const values = {};
        LORD_ATTRIBUTE_DECK.forEach((attribute, index) => {
            values[attribute.id] = Math.max(1, Math.min(10, Math.round(seededRange(seed, `attribute:${attribute.id}:${index}`, 1, 10))));
        });
        const competence = Math.round((values.acumen * 1.25 + values.authority + values.piety * 0.55 + values.guile * 0.75 + values.sorcery * 0.8 + values.mercy * 0.75 - values.temper * 0.55 - values.vanity * 0.35 - values.avarice * 0.45) / 5.75);
        const danger = Math.max(1, Math.min(10, Math.round((values.temper * 1.2 + values.militarism + values.sorcery * 0.65 + values.authority * 0.45 + values.avarice * 0.4 - values.mercy * 0.45) / 3.25)));
        const competenceScore = Math.max(1, Math.min(10, competence));
        const bent = competenceScore >= 7 ? 'COMPETENT' : competenceScore <= 4 ? 'INCOMPETENT' : 'ERRATIC';
        const traitA = seededPick(seed, 'traitA', RULER_TRAITS);
        const traitB = seededPick(seed, 'traitB', RULER_TRAITS.filter(trait => trait !== traitA));
        const epithet = seededPick(seed, 'epithet', ATTRIBUTE_EPITHETS);
        const topAttributes = LORD_ATTRIBUTE_DECK
            .map(attribute => ({ ...attribute, value: values[attribute.id] }))
            .sort((a, b) => b.value - a.value)
            .slice(0, 4);
        // Independent rolls for wide between-session variance: retinue size and raw cunning, decoupled from competence.
        const armySize = Math.max(1, Math.min(10, Math.round(seededRange(seed, 'armySize', 1, 10))));
        const intelligence = Math.max(1, Math.min(10, Math.round(seededRange(seed, 'intelligence', 1, 10))));
        // Period-true randomized name, fresh per run.
        const np = RULER_NAMES[eraIndex] || RULER_NAMES[0];
        const shortName = `${seededPick(seed, 'rtitle', np.title)} ${seededPick(seed, 'rgiven', np.given)} ${seededPick(seed, 'rsurname', np.surname)}`;
        const displayName = `${shortName}, ${epithet}`;
        // The ruler's married CONSORT: opposite sex, sharing the house surname, busy with their own duty.
        const rulerSex = era.rulerSex || 'f';
        const consortSex = rulerSex === 'm' ? 'f' : 'm';
        const surname = shortName.split(' ').slice(-1)[0];
        const cpool = consortSex === 'm' ? RULER_NAMES[3] : RULER_NAMES[0];
        const consortName = `${seededPick(seed, 'ctitle', cpool.title)} ${seededPick(seed, 'cgiven', cpool.given)} ${surname}`;
        const consort = { name: consortName, sex: consortSex, duty: CONSORT_DUTIES[Math.floor(seededRange(seed, 'cduty', 0, CONSORT_DUTIES.length)) % CONSORT_DUTIES.length] };
        // Motive + the reasons their two strongest attributes run high, so their character has causes, not just numbers.
        const top1 = topAttributes[0]?.id, top2 = topAttributes[1]?.id;
        const motive = ATTRIBUTE_MOTIVES[top1] || 'to be remembered';
        const reason = `Their ${topAttributes[0]?.label} is high: ${ATTRIBUTE_REASONS[top1] || 'no one quite recalls why'}. Their ${topAttributes[1]?.label}: ${ATTRIBUTE_REASONS[top2] || 'likewise a mystery'}.`;
        return { seed, eraIndex, displayName, shortName, consort, values, competence: competenceScore, danger, bent, traits: [traitA, traitB], topAttributes, armySize, intelligence, motive, reason };
    }

    getCurrentEraSeed() {
        return this.eraSeeds?.[this.eraIndex] ?? hashSeed(`${this.runSeed || 1}:era:${this.eraIndex}`);
    }

    rulerRef() {
        // Gender-correct casual reference to the era's possessing ruler, so event-text never contradicts the dossier.
        return (this.era?.rulerSex === 'm') ? 'His Lordship' : 'Her Ladyship';
    }

    getDefenseDifficulty() {
        const profile = this.rulerProfile || this.rulerProfiles?.[this.eraIndex] || this.generateRulerProfile(this.eraIndex);
        const poorMasterBurden = Math.max(0, 6 - profile.competence) * 0.12;
        const dangerousMasterBurden = Math.max(0, profile.danger - 5) * 0.07;
        return Math.max(0.85, Math.min(1.95, 1 + poorMasterBurden + dangerousMasterBurden));
    }

    getBetrayalResistanceBonus() {
        const profile = this.rulerProfile || this.rulerProfiles?.[this.eraIndex] || this.generateRulerProfile(this.eraIndex);
        return Math.max(0.9, Math.min(1.85, 1 + Math.max(0, profile.competence - 5) * 0.11 + Math.max(0, 6 - profile.danger) * 0.05));
    }

    // "Doing well at it": reward scales with how decisively the run is succeeding at its chosen path.
    // Faithful pays more as the estate actually prospers; betrayal pays more as it actually falls to ruin.
    // Commitment (a clean helped-vs-harmed lean) sharpens the bonus; a wishy-washy mix earns little.
    getAlignmentPerformanceBonus(alignment) {
        const net = this.getLoyaltyNet();
        const helped = this.loyalty.helped || 0;
        const harmed = this.loyalty.harmed || 0;
        const total = helped + harmed;
        const commitment = total > 0 ? Math.abs(helped - harmed) / total : 0; // 0..1 decisiveness
        if (alignment === 'faithful') {
            const winning = Math.max(0, net) / 110;            // how prosperous the estate is
            const lean = helped >= harmed ? commitment : 0;     // committed to helping
            return Math.max(1, Math.min(1.6, 1 + winning * 0.42 + lean * 0.22));
        }
        if (alignment === 'betrayal') {
            const winning = Math.max(0, -net) / 110;           // how thoroughly ruined the estate is
            const lean = harmed >= helped ? commitment : 0;     // committed to undoing
            return Math.max(1, Math.min(1.6, 1 + winning * 0.42 + lean * 0.22));
        }
        return 1;
    }

    getPossessionChance() {
        const profile = this.rulerProfile || this.rulerProfiles?.[this.eraIndex] || this.generateRulerProfile(this.eraIndex);
        const temper = profile.values?.temper || 5;
        const sorcery = profile.values?.sorcery || 5;
        const danger = profile.danger || 5;
        const base = Math.max(0.0008, Math.min(0.0025, 0.00105 + temper * 0.000055 + danger * 0.000035 + sorcery * 0.000018));
        return base * (this.inventory?.relics?.clockworkTail ? 0.55 : 1); // Clockwork Tail: far fewer seizures
    }

    async loadAssets() {
        // Eras 2-4 use these standalone backdrops/sprites/portraits; the title screen and the opening
        // medieval run never touch them, so we load the title + first-era + shared sheets FIRST (the
        // splash appears far sooner) and STREAM the rest in the background. Every draw path null-guards
        // missing assets (drawSheetCell, drawBackground), so nothing is dropped permanently -- deferred
        // art simply pops in within ~1s, long before the player could reach era 2.
        const deferred = {
            'familiar-tudor': 'assets/familiar-tudor-sprite.webp',
            'familiar-enlightenment': 'assets/familiar-enlightenment-sprite.webp',
            'familiar-victorian': 'assets/familiar-victorian-sprite.webp',
            'bg-tudor': 'assets/tudor-manor-bg.webp',
            'bg-enlightenment': 'assets/enlightenment-chateau-bg.webp',
            'bg-victorian': 'assets/victorian-manor-bg.webp',
            'portrait-tudor-lady': 'assets/lady-tudor-portrait.webp',
            'portrait-enlightenment-lady': 'assets/lady-enlightenment-portrait.webp',
            'portrait-victorian-lord': 'assets/master-portrait.webp',
        };
        const critical = {
            'familiar-medieval': 'assets/familiar-sprite.webp',
            'bg-medieval': 'assets/medieval-manor-bg.webp',
            'portrait-medieval-lady': 'assets/lady-medieval-portrait.webp',
            enemy: 'assets/horror-enemy.webp',
            tile: 'assets/tileset-medieval.webp',
            ...EXPANDED_VISUAL_ASSETS
        };
        await this.loadImageBatch(critical);
        this.prepareAudio();
        this.loadImageBatch(deferred); // background fill, intentionally not awaited
        this.loadImageBatch(ENHANCEMENT_FX); // lowest priority: subtle accent overlays, also not awaited
        this.loadImageBatch(DEEP_HEIGHT_DECOR); // deep/height parallax decor, also not awaited
        this.loadImageBatch(ROCK_PILLOW_SHEETS); // pillow-raster formation stone-skins, also not awaited
        this.loadImageBatch(BEVEL_RELIEF); // pillow-baked bevelled skins for the Library's pseudo-3D exhibits, not awaited
        this.loadImageBatch(DECOR_DECALS); // terrain decals + sparkles + banners, also not awaited
    }

    loadImageBatch(files) {
        return Promise.all(Object.entries(files).map(([name, path]) => new Promise((resolve) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => {
                this.assets[name] = img;
                // Pre-decode off the critical path so the FIRST drawImage of each asset doesn't stall a
                // frame with a synchronous decode (a big source of the early-seconds jank).
                if (img.decode) img.decode().then(() => {}, () => {});
                resolve();
            };
            img.onerror = () => { console.warn(`Could not load ${path}`); resolve(); };
            img.src = path;
        })));
    }

    prepareAudio() {
        const makeAudio = (path, volume = 0.42, loop = false) => {
            const audio = new Audio(path);
            audio.preload = 'auto';
            audio.loop = loop;
            audio.volume = volume;
            return audio;
        };
        ['legacyManorTheme', 'medievalTheme', 'tudorTheme', 'enlightenmentTheme', 'victorianTheme', 'exteriorTheme', 'skyTheme', 'cryptTheme', 'bossTheme'].forEach(key => {
            this.audio.musicTracks[key] = makeAudio(AUDIO_FILES[key], key === 'legacyManorTheme' ? 0.2 : 0.28, true);
        });
        Object.entries(AUDIO_FILES).forEach(([key, path]) => {
            if (key.includes('Theme')) return;
            this.audio.sfxPools[key] = [makeAudio(path, key === 'stretch' ? 0.22 : 0.5), makeAudio(path, key === 'stretch' ? 0.22 : 0.5)];
        });
        this.audio.theme = this.audio.musicTracks.legacyManorTheme;
        this.audio.stretch = this.audio.sfxPools.stretch?.[0];
        this.audio.hiss = this.audio.sfxPools.hiss?.[0];
        this.applyAudioMuteState();
    }

    unlockAudio() {
        if (this.audioStarted) return;
        this.audioStarted = true;
        // v11.60: streaming catalogue is the featured music — replay the current
        // selection now that a user gesture has unlocked audio.
        try { if (this.music) this.music.resumeCurrent(); } catch (_) {}
        this.setMusicForCurrentRegion(true);
    }

    playSfx(key, volume = 1) {
        if (!this.audioStarted || this.audio.muted) return;
        const pool = this.audio.sfxPools[key];
        if (!pool?.length) return;
        const sound = pool.find(audio => audio.paused || audio.ended) || pool[0];
        sound.currentTime = 0;
        sound.volume = Math.min(1, (key === 'stretch' ? 0.22 : 0.5) * volume * (typeof window.FOF_SFX_GAIN === 'number' ? window.FOF_SFX_GAIN : 1)); // v12.24 SFX slider
        sound.play().catch(() => {});
    }

    // v11.60: drive the streaming catalogue by game mode. Gameplay shuffles a bgm
    // (re-shuffled when the era changes); the title/attract screens play the title
    // track; the initials screen plays the hiscore track.
    updateMusic() {
        if (!this.music) return;
        if (typeof this.music.isLocked === 'function' && this.music.isLocked()) return;
        const M = GAME_MODE, mode = this.gameMode;
        const gameplay = (mode === M.PLAYING || mode === M.PAUSED || mode === M.INTERLUDE ||
                          mode === M.MAP || mode === M.LIBRARY);
        if (gameplay) {
            if (this._musicCtx !== 'play' || this._musicEra !== this.eraIndex) {
                this.music.shuffleGameplay(); this._musicCtx = 'play'; this._musicEra = this.eraIndex;
            }
            return;
        }
        const onScores = (mode === M.INITIALS) ||
                         (mode === M.ATTRACT && ATTRACT_PAGES[this.attractPageIndex] === 'scores') ||
                         (mode === M.COMMANDS && this.explainMode && this.explainIndex >= TUTORIAL_STEPS.length);
        const want = onScores ? 'hiscore' : 'title';
        if (this._musicCtx !== want) { this.music.play(want); this._musicCtx = want; }
    }

    setMusicForCurrentRegion(force = false) {
        if (this.music) return; // streaming catalogue supersedes the per-era ambient themes
        if (!this.audioStarted || this.audio.muted) return;
        let key = `${this.era.id}Theme`;
        const region = this.getRegionName();
        if (region.includes('Sky')) key = 'skyTheme';
        else if (region.includes('Crypt') || region.includes('Cellars')) key = 'cryptTheme';
        else if (region.includes('Rooftops') || region.includes('Town') || region.includes('Countryside') || region.includes('Country') || region.includes('Overworld')) key = 'exteriorTheme';
        if (this.isPossessed || this.activePowerups.clockworkPlum) key = 'bossTheme';
        if (this.bossFight) key = 'bossTheme';
        if (!force && key === this.audio.currentMusicKey) return;
        Object.values(this.audio.musicTracks).forEach(track => {
            if (track !== this.audio.currentMusic) track.pause();
        });
        if (this.audio.currentMusic && this.audio.currentMusic !== this.audio.musicTracks[key]) this.audio.currentMusic.pause();
        const next = this.audio.musicTracks[key] || this.audio.musicTracks.legacyManorTheme;
        this.audio.currentMusic = next;
        this.audio.currentMusicKey = key;
        next.volume = key === 'bossTheme' ? 0.2 : 0.28;
        next.play().catch(() => {});
    }

    applyAudioMuteState() {
        Object.values(this.audio.musicTracks).forEach(track => { track.muted = this.audio.muted; });
        Object.values(this.audio.sfxPools).flat().forEach(sound => { sound.muted = this.audio.muted; });
        if (this.audio.muted && this.audio.currentMusic) this.audio.currentMusic.pause();
        try { if (this.music) this.music.setMuted(this.audio.muted); } catch (_) {}
    }

    setMuted(muted, announce = true) {
        this.audio.muted = muted;
        this.options.muted = muted;
        this.saveOptions();
        this.applyAudioMuteState();
        if (muted) {
            if (announce) this.flashMessage('Audio muted. Even the ghosts lower their voices.');
        } else {
            if (announce) this.flashMessage('Audio restored. The manor resumes making decisions.');
            this.setMusicForCurrentRegion(true);
        }
    }

    toggleMute() {
        this.setMuted(!this.audio.muted);
    }

    setupEventListeners() {
        const unlockAudio = () => this.unlockAudio();
        window.addEventListener('keydown', (event) => {
            this.keys[event.code] = true;
            const handled = this.handleArcadeKeyDown(event.code);
            if (!handled && this.gameMode === GAME_MODE.PLAYING) {
                if (event.code === 'KeyQ') this.cycleSpell(-1);
                if (event.code === 'KeyE') this.cycleSpell(1);
            }
            if (event.code === 'KeyM') this.toggleMute();
            if (event.code === 'KeyF') this.cycleFrameSkip();
            if (['Space', 'Enter', 'Escape', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyJ', 'KeyX', 'KeyK', 'KeyZ', 'KeyQ', 'KeyE', 'KeyC', 'KeyM', 'KeyP', 'KeyB', 'KeyF', 'KeyR', 'Tab', 'Backspace', 'Delete'].includes(event.code)) event.preventDefault();
            unlockAudio();
        });
        window.addEventListener('keyup', (event) => { this.keys[event.code] = false; });
        window.addEventListener('pointerdown', (event) => {
            unlockAudio();
            this.handlePointerDown(event);
        });
        window.addEventListener('wheel', (event) => { this.handleWheel(event); }, { passive: true });
        window.addEventListener('pointermove', (event) => { this.handlePointerMove(event); }, { passive: true });
        window.addEventListener('pointerup', () => { this._libArticleDragging = false; });
        const releaseKeys = () => { for (const k of Object.keys(this.keys)) this.keys[k] = false; this._libArticleDragging = false; };
        window.addEventListener('blur', releaseKeys);
        document.addEventListener('visibilitychange', () => { if (document.hidden) releaseKeys(); });
    }

    handleArcadeKeyDown(code) {
        if (this.gameMode === GAME_MODE.ATTRACT) {
            if (code === 'Space' || code === 'Enter') {
                this.startNewRun();
                return true;
            }
            if (code === 'KeyC') {
                this.previousGameMode = GAME_MODE.ATTRACT;
                this.explainMode = false;
                this.gameMode = GAME_MODE.COMMANDS;
                return true;
            }
            if (code === 'KeyX') {
                // X opens the Explanations (the numbered tutorial pages); press X again to cycle through them.
                this.previousGameMode = GAME_MODE.ATTRACT;
                this.explainMode = true;
                this.explainIndex = 0;
                this._explFreeze = null; this._explScroll = 0;
                this.gameMode = GAME_MODE.COMMANDS;
                this.playSfx('uiSelect', 0.6);
                return true;
            }
            if (code === 'KeyJ') {
                this.openJourneys();
                return true;
            }
            if (code === 'KeyL') {
                this.enterLibrary();
                return true;
            }
            if (code === 'Escape') {
                if (ATTRACT_PAGES[this.attractPageIndex] === 'library') return false;   // on the library exterior, ESC is the browser's (exit fullscreen, etc.)
                this.attractPageIndex = Math.max(0, ATTRACT_PAGES.indexOf('library'));
                this.attractTimer = 0;
                this.playSfx('uiSelect', 0.5);
                return true;
            }
            if (code === 'KeyT') {   // T -> the title page
                this.attractPageIndex = 0;
                this.attractTimer = 0;
                this.playSfx('uiSelect', 0.5);
                return true;
            }
            if (ATTRACT_PAGES[this.attractPageIndex] === 'demo') {   // the explanation page scrolls in the attract loop; scrolling holds the page (see scrollExplanation)
                if (code === 'ArrowDown' || code === 'KeyS' || code === 'PageDown') { this.scrollExplanation(70); return true; }
                if (code === 'ArrowUp' || code === 'KeyW' || code === 'PageUp') { this.scrollExplanation(-70); return true; }
            }
            return false;
        }
        if (this.gameMode === GAME_MODE.JOURNEYS) {
            this.handleJourneyKey(code);
            return true;
        }
        if (this.gameMode === GAME_MODE.INTERLUDE) {
            if (this.interlude && this.interlude.timer > 0.8 && (code === 'Space' || code === 'Enter')) this.proceedToNextEra();
            return true;
        }
        if (this.gameMode === GAME_MODE.COMMANDS) {
            if (this.explainMode && code === 'KeyX') {
                // X walks the splash pages in a stable cycle: explanation 1..N, then the HIGH-SCORES board
                // (index === TUTORIAL_STEPS.length), then back to the TITLE. So X alone always leads all the way home.
                if (this.explainIndex >= TUTORIAL_STEPS.length) {
                    this.explainMode = false;
                    this.gameMode = this.previousGameMode || GAME_MODE.ATTRACT;
                    this.attractPageIndex = 0;
                } else {
                    this.explainIndex++;
                }
                this.playSfx('uiSelect', 0.5);
                return true;
            }
            if (this.explainMode && this.explainIndex >= TUTORIAL_STEPS.length && code === 'Delete') {
                this.resetHighScores();   // DEL on the high-scores splash page wipes the board back to the house defaults
                return true;
            }
            if (this.explainMode && this.explainIndex >= TUTORIAL_STEPS.length && code === 'Escape') {
                this.explainMode = false; this.gameMode = GAME_MODE.ATTRACT;
                this.attractPageIndex = Math.max(0, ATTRACT_PAGES.indexOf('library')); this.attractTimer = 0;
                this.playSfx('uiSelect', 0.55);
                return true;
            }
            if (this.explainMode && (code === 'ArrowDown' || code === 'KeyS' || code === 'PageDown')) { this.scrollExplanation(70); return true; }
            if (this.explainMode && (code === 'ArrowUp' || code === 'KeyW' || code === 'PageUp')) { this.scrollExplanation(-70); return true; }
            if (this.explainMode && code === 'KeyL') { this.enterLibrary(); return true; }
            if (this.explainMode && code === 'KeyT') {
                this.explainMode = false; this.gameMode = GAME_MODE.ATTRACT;
                this.attractPageIndex = 0; this.attractTimer = 0;
                this.playSfx('uiSelect', 0.55);
                return true;
            }
            if (code === 'KeyC' || code === 'Escape' || code === 'Space' || code === 'Enter') {
                this.explainMode = false;
                this.gameMode = this.previousGameMode || GAME_MODE.ATTRACT;
                return true;
            }
            return true;
        }
        if (this.gameMode === GAME_MODE.INITIALS) {
            this.handleInitialsKey(code);
            return true;
        }
        if (this.gameMode === GAME_MODE.PAUSED) {
            this.handlePauseKey(code);
            return true;
        }
        if (this.gameMode === GAME_MODE.PLAYING && (code === 'KeyP' || code === 'Escape')) {
            this.openPauseMenu();
            return true;
        }
        if (this.gameMode === GAME_MODE.PLAYING && code === 'KeyC') {
            this.previousGameMode = GAME_MODE.PLAYING;
            this.gameMode = GAME_MODE.COMMANDS;
            this.playSfx('uiSelect', 0.65);
            return true;
        }
        if (this.gameMode === GAME_MODE.PLAYING && code === 'KeyL') {
            this.showConcernLog = !this.showConcernLog;
            this.playSfx('uiSelect', 0.6);
            return true;
        }
        if (this.gameMode === GAME_MODE.PLAYING && code === 'Tab') {
            this.previousGameMode = GAME_MODE.PLAYING;
            this.gameMode = GAME_MODE.MAP;
            this.attackLatch = true;
            this.playSfx('uiSelect', 0.6);
            return true;
        }
        if (this.gameMode === GAME_MODE.MAP) {
            if (code === 'Tab' || code === 'Escape' || code === 'KeyP') {
                this.gameMode = GAME_MODE.PLAYING; this.keys.Tab = false; this.attackLatch = true; this.playSfx('uiDeny', 0.45);
            }
            return true;
        }
        if (this.gameMode === GAME_MODE.LIBRARY) {
            this.handleLibraryKey(code);
            return true;
        }
        return false;
    }

    openPauseMenu() {
        if (this.gameMode !== GAME_MODE.PLAYING || this.gameComplete) return;
        this.gameMode = GAME_MODE.PAUSED;
        this.pauseMenuIndex = 0;
        this.attackLatch = true;
        this.playSfx('uiSelect', 0.58);
        if (this.audio.currentMusic && !this.audio.muted) this.audio.currentMusic.volume *= 0.55;
    }

    closePauseMenu() {
        if (this.gameMode !== GAME_MODE.PAUSED) return;
        this.gameMode = GAME_MODE.PLAYING;
        this.keys.KeyP = false;
        this.keys.Escape = false;
        this.attackLatch = true;
        this.playSfx('uiSelect', 0.58);
        this.setMusicForCurrentRegion(true);
    }

    getPauseMenuItems() {
        return [
            { label: 'RESUME GAME', detail: 'Return to manor service immediately.', action: () => this.closePauseMenu() },
            { label: `AUDIO: ${this.audio.muted ? 'MUTED' : 'ON'}`, detail: 'Toggle music and sound effects. Shortcut: M.', action: () => this.setMuted(!this.audio.muted) },
            { label: `SCANLINES: ${this.options.scanlines ? 'ON' : 'OFF'}`, detail: 'Toggle the CRT-style raster overlay.', action: () => { this.options.scanlines = !this.options.scanlines; this.saveOptions(); this.playSfx('uiSelect', 0.55); } },
            { label: `FLASHES: ${this.options.reducedFlashes ? 'REDUCED' : 'FULL'}`, detail: 'Reduce possession and overlay flash intensity.', action: () => { this.options.reducedFlashes = !this.options.reducedFlashes; this.saveOptions(); this.playSfx('uiSelect', 0.55); } },
            { label: `FRAMESKIP: ${this.frameSkip === 0 ? 'OFF' : this.frameSkip}`, detail: 'MAME-style trade: render fewer frames to FORCE more detail (rock formations, strata, beasts) in the deeps / heights / exotic realms on a slower machine. Cycles 0\u201312 \u2014 the cat still moves every frame. Shortcut: F.', action: () => this.cycleFrameSkip() },
            { label: 'COMMAND REFERENCE', detail: 'Open the full command card without unpausing.', action: () => { this.previousGameMode = GAME_MODE.PAUSED; this.gameMode = GAME_MODE.COMMANDS; this.playSfx('uiSelect', 0.65); } },
            { label: 'QUIT TO TITLE', detail: 'End this run and return to attract mode.', action: () => this.quitToTitle() }
        ];
    }

    handlePauseKey(code) {
        const items = this.getPauseMenuItems();
        if (code === 'KeyP' || code === 'Escape') {
            this.closePauseMenu();
            return;
        }
        if (code === 'ArrowUp' || code === 'KeyW') {
            this.pauseMenuIndex = (this.pauseMenuIndex + items.length - 1) % items.length;
            this.playSfx('uiSelect', 0.42);
            return;
        }
        if (code === 'ArrowDown' || code === 'KeyS') {
            this.pauseMenuIndex = (this.pauseMenuIndex + 1) % items.length;
            this.playSfx('uiSelect', 0.42);
            return;
        }
        if (code === 'ArrowLeft' || code === 'KeyA' || code === 'ArrowRight' || code === 'KeyD') {
            if (this.pauseMenuIndex >= 1 && this.pauseMenuIndex <= 3) items[this.pauseMenuIndex].action();
            return;
        }
        if (code === 'Space' || code === 'Enter') items[this.pauseMenuIndex].action();
    }

    quitToTitle() {
        if (this.audio.currentMusic) this.audio.currentMusic.pause();
        this.keys = {};
        // If the abandoned run's score qualifies for the high-score list, let the player record their initials
        // before returning to attract — covers both the pause/options "Quit to Title" and any Escape-to-title path.
        if (!this.gameComplete && this.score > 0 && this.qualifiesForHighScore(this.score)) {
            this.pendingScoreEntry = this.buildScoreEntry('CAT');
            this.initialEntry = { letters: ['C', 'A', 'T'], index: 0, charIndexes: [2, 0, 19] };
            this.previousGameMode = GAME_MODE.ATTRACT;
            this.gameMode = GAME_MODE.INITIALS;
            this.playSfx('uiSelect', 0.6);
            this.flashMessage('Your service qualifies for the rolls — record your initials.');
            return;
        }
        this.gameMode = GAME_MODE.ATTRACT;
        this.previousGameMode = GAME_MODE.ATTRACT;
        this.attractPageIndex = 0;
        this.attractTimer = 0;
        this.gameComplete = false; this.runDead = false; this.runStartBest = this.bestScore || 0; this.eraGrades = [];
        this.pendingScoreEntry = null;
        this.spawnTitleMinibosses();   // fresh 1-4 edge-prowlers each time we return to the title
        this.playSfx('uiDeny', 0.5);
    }

    scrollExplanation(delta) {
        // Scrolling an explanation is a deliberate "I am reading this" signal: reset the splash auto-advance timer so the
        // reader is not rushed, and in the attract loop freeze the step that is showing so its text does not cycle away.
        if (this.gameMode === GAME_MODE.ATTRACT && this._explFreeze == null) this._explFreeze = Math.floor((Date.now() / 12900) % TUTORIAL_STEPS.length);
        this._explScroll = Math.max(0, (this._explScroll || 0) + delta);
        this.attractTimer = 0;
    }
    handleWheel(event) {
        const d = event.deltaY > 0 ? 1 : -1;
        const onAttractDemo = this.gameMode === GAME_MODE.ATTRACT && ATTRACT_PAGES[this.attractPageIndex] === 'demo';
        if ((this.gameMode === GAME_MODE.COMMANDS && this.explainMode) || onAttractDemo) this.scrollExplanation(d * 60);
        else if (this.gameMode === GAME_MODE.LIBRARY && this._lib) this._lib.scroll = Math.max(0, (this._lib.scroll || 0) + d * 80);
    }
    handlePointerDown(event) {
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;
        const x = (event.clientX - rect.left) * scaleX;
        const y = (event.clientY - rect.top) * scaleY;
        const onExplain = (this.gameMode === GAME_MODE.COMMANDS && this.explainMode && this.explainIndex < TUTORIAL_STEPS.length)
            || (this.gameMode === GAME_MODE.ATTRACT && ATTRACT_PAGES[this.attractPageIndex] === 'demo');
        if (onExplain) {
            if (this._explScrollTrack) {
                const T = this._explScrollTrack;
                if (x >= T.hitX && x <= T.hitX + T.hitW && y >= T.y && y <= T.y + T.h) {
                    const target = Math.max(0, Math.min(1, (y - T.y) / T.h)) * T.maxScroll;
                    this.scrollExplanation(target - (this._explScroll || 0));   // jump there; same as keys/wheel this also defers the splash auto-advance
                    this.playSfx('uiSelect', 0.4);
                    return;
                }
            }
            const dot = (this._explDots || []).find(d => x >= d.x && x <= d.x + d.w && y >= d.y && y <= d.y + d.h);
            if (dot) {   // click a position dot -> jump to that explanation out of sequence
                if (this.gameMode === GAME_MODE.COMMANDS && this.explainMode) this.explainIndex = dot.index;
                else { this._explFreeze = dot.index; this.attractTimer = 0; }   // attract loop: hold the chosen step and defer the advance
                this._explScroll = 0;
                this.playSfx('uiSelect', 0.5);
                return;
            }
        }
        if (this.gameMode === GAME_MODE.LIBRARY && this._lib) {
            const L = this._lib;
            if (this._libArticleTrack) {                                  // click (or grab) the article scrollbar column
                const T = this._libArticleTrack;
                if (x >= T.hitX && x <= T.hitX + T.hitW && y >= T.y && y <= T.y + T.h) {
                    this._libArticleScrollTo(event.clientY); this._libArticleDragging = true; this.playSfx('uiSelect', 0.4); return;
                }
            }
            const tab = (L.hitTabs || []).find(r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
            if (tab) { if (L.section !== tab.section) { L.section = tab.section; L.scroll = 0; } this.playSfx('uiSelect', 0.55); return; }
            const row = (L.hitRows || []).find(r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
            if (row) { L.idx[L.section] = row.index; L.scroll = 0; this.playSfx('uiSelect', 0.45); return; }
            return;
        }
        if (this.gameMode !== GAME_MODE.PAUSED || !this.pauseMenuRects.length) return;
        const hit = this.pauseMenuRects.find(entry => x >= entry.x && x <= entry.x + entry.w && y >= entry.y && y <= entry.y + entry.h);
        if (!hit) return;
        this.pauseMenuIndex = hit.index;
        const item = this.getPauseMenuItems()[hit.index];
        if (item) item.action();
    }

    handlePointerMove(event) {
        if (!this._libArticleDragging || this.gameMode !== GAME_MODE.LIBRARY || !this._libArticleTrack || !this._lib) return;
        this._libArticleScrollTo(event.clientY);
    }
    _libArticleScrollTo(clientY) {
        const T = this._libArticleTrack; if (!T || !this._lib) return;
        const rect = this.canvas.getBoundingClientRect();
        const y = (clientY - rect.top) * (this.canvas.height / rect.height);
        this._lib.scroll = Math.max(0, Math.min(1, (y - T.y) / T.h)) * T.maxScroll;
    }
    openJourneys() {
        this.journeyMenu = { index: 0, naming: false, name: [], charIndexes: [], cursor: 0 };
        this.gameMode = GAME_MODE.JOURNEYS;
        this.playSfx('uiSelect', 0.6);
    }
    handleJourneyKey(code) {
        const m = this.journeyMenu; if (!m) { this.gameMode = GAME_MODE.ATTRACT; return; }
        if (m.naming) {
            // rotary NAME entry (up to 10 chars from the initials alphabet) \u2014 like naming a 1986 Zelda save file.
            if (code === 'Escape') { m.naming = false; this.playSfx('uiDeny', 0.5); return; }
            if (code === 'ArrowUp' || code === 'ArrowDown' || code === 'KeyW' || code === 'KeyS') {
                if (!m.name.length) { m.name = ['A']; m.charIndexes = [0]; m.cursor = 0; }
                const d = (code === 'ArrowUp' || code === 'KeyW') ? 1 : -1;
                m.charIndexes[m.cursor] = (m.charIndexes[m.cursor] + d + INITIALS_ALPHABET.length) % INITIALS_ALPHABET.length;
                m.name[m.cursor] = INITIALS_ALPHABET[m.charIndexes[m.cursor]];
                this.playSfx('uiSelect', 0.35); return;
            }
            if (code === 'ArrowLeft' || code === 'KeyA') { if (m.cursor > 0) m.cursor--; this.playSfx('uiSelect', 0.3); return; }
            if (code === 'ArrowRight' || code === 'KeyD') {
                if (m.cursor < m.name.length - 1) m.cursor++;
                else if (m.name.length < 10) { m.name.push('A'); m.charIndexes.push(0); m.cursor = m.name.length - 1; }
                this.playSfx('uiSelect', 0.3); return;
            }
            if (code === 'Backspace' || code === 'Delete') {
                if (m.name.length) { m.name.pop(); m.charIndexes.pop(); m.cursor = Math.max(0, Math.min(m.cursor, m.name.length - 1)); }
                this.playSfx('uiDeny', 0.35); return;
            }
            if (code === 'Space' || code === 'Enter') {
                const nm = m.name.join('').trim();
                if (nm.length >= 1) { this.journeyMenu = null; this.beginJourney(nm); }
                else this.playSfx('uiDeny', 0.5);
                return;
            }
            return;
        }
        const journeys = listJourneys();
        const total = journeys.length + 1;   // last item is "+ NEW JOURNEY"
        if (code === 'Escape' || code === 'KeyP') { this.journeyMenu = null; this.gameMode = GAME_MODE.ATTRACT; this.playSfx('uiDeny', 0.5); return; }
        if (code === 'ArrowUp' || code === 'KeyW') { m.index = (m.index - 1 + total) % total; this.playSfx('uiSelect', 0.4); return; }
        if (code === 'ArrowDown' || code === 'KeyS') { m.index = (m.index + 1) % total; this.playSfx('uiSelect', 0.4); return; }
        if (code === 'Space' || code === 'Enter') {
            if (m.index >= journeys.length) { m.naming = true; m.name = []; m.charIndexes = []; m.cursor = 0; this.playSfx('uiSelect', 0.6); }
            else { const j = journeys[m.index]; this.journeyMenu = null; this.continueJourney(j.name); }
            return;
        }
        if (code === 'Backspace' || code === 'Delete' || code === 'KeyR') {
            if (m.index < journeys.length) { deleteJourneyRecord(journeys[m.index].name); m.index = 0; this.playSfx('uiDeny', 0.6); this.flashMessage('Journey erased from the rolls.'); }
            return;
        }
    }
    handleInitialsKey(code) {
        const entry = this.initialEntry;
        if (code === 'ArrowUp' || code === 'KeyW') this.rotateInitial(1);
        else if (code === 'ArrowDown' || code === 'KeyS') this.rotateInitial(-1);
        else if (code === 'ArrowLeft' || code === 'KeyA') entry.index = (entry.index + 2) % 3;
        else if (code === 'ArrowRight' || code === 'KeyD') entry.index = (entry.index + 1) % 3;
        else if (code === 'Space' || code === 'Enter') {
            if (entry.index < 2) entry.index++;
            else this.commitHighScoreEntry();
        }
        this.playSfx('uiSelect', 0.45);
    }

    rotateInitial(direction) {
        const entry = this.initialEntry;
        const next = (entry.charIndexes[entry.index] + direction + INITIALS_ALPHABET.length) % INITIALS_ALPHABET.length;
        entry.charIndexes[entry.index] = next;
        entry.letters[entry.index] = INITIALS_ALPHABET[next];
    }

    spellsUnlocked() {
        // The cat's arcane repertoire grows the deeper it serves: one new art per era (Ash Star first), all four NORMAL
        // arts by the Victorian climax. Always at least one, so offense is never wholly absent. The fifth art is HIDDEN.
        const NORMAL = Math.min(4, MAGIC_SPELLS.length);
        let n = Math.max(1, Math.min(NORMAL, (this.eraIndex || 0) + 1));
        if ((this.eraIndex || 0) === 0 && (this.secretsFound || 0) >= 1 && n < 2) n = 2; // Moth Veil earned partway through era 1, once the first secret is found
        return n;
    }

    spellUnlockedAt(i) {
        // First four arts unlock by era progression; anything beyond is HIDDEN \u2014 granted only by finding its
        // reliquary (this.hiddenSpellFound), never by serving more eras.
        if (i >= 4) return !!this.hiddenSpellFound;
        return i < this.spellsUnlocked();
    }

    cycleSpell(direction) {
        const avail = [];
        for (let i = 0; i < MAGIC_SPELLS.length; i++) if (this.spellUnlockedAt(i)) avail.push(i);
        if (!avail.length) { this.selectedSpell = 0; return; }
        let pos = avail.indexOf(this.selectedSpell); if (pos < 0) pos = 0;
        pos = ((pos + (direction % avail.length)) % avail.length + avail.length) % avail.length;
        this.selectedSpell = avail[pos];
        this.playSfx('uiSelect', 0.7);
        const spell = MAGIC_SPELLS[this.selectedSpell];
        this.flashMessage(`${spell.label}: ${spell.description}. (${spell.tradition}.)`);
    }

    resize() {
        const scale = Math.min(window.innerWidth / DESIGN_WIDTH, window.innerHeight / DESIGN_HEIGHT);
        this.canvas.width = DESIGN_WIDTH;
        this.canvas.height = DESIGN_HEIGHT;
        this.canvas.style.width = `${DESIGN_WIDTH * scale}px`;
        this.canvas.style.height = `${DESIGN_HEIGHT * scale}px`;
        this.ctx.imageSmoothingEnabled = false;
    }

    spawnEraContent(showIntro = false) {
        this.entities = [this.player];
        this.items = [];
        this.pickups = [];
        this.candles = [];
        this.gates = [];
        this.concerns = [];
        this.lesserFolk = [];
        this.hiddenBlocks = [];
        this.floorPassages = [];
        this.passageCooldown = 0;
        this.passageHintCooldown = 0;
        this.inventory.keys = 0;
        this.inventory.hearts = 0;
        this.inventory.needs = 0;
        this.inventory.relics = { rafterRosary: false, graveBoots: false, parlorHex: false, mirrorCollar: false, moonPaw: false, rootWhisker: false, clockworkTail: false, ashBell: false, abyssCrown: !!(this.inventory.relics && this.inventory.relics.abyssCrown), empyreanSigil: !!(this.inventory.relics && this.inventory.relics.empyreanSigil) }; // the two false-realm crowns PERSIST across eras
        this.scoreMultiplier = 1;
        this.comboCount = 0;
        this.comboTimer = 0;
        this.clawChain = 0;
        this.clawChainTimer = 0;
        this.activeClawMove = CLAW_COMBO_MOVES[0];
        this.attackLatch = false;
        this.activePowerups = {};
        this.clearedRooms = new Set();
        this.mapVisited = new Set();
        this.rulerProfile = this.rulerProfiles[this.eraIndex] || this.generateRulerProfile(this.eraIndex);
        this.health = Math.min(100, this.health + 25);
        this.stretchPower = 100;
        this.mana = 100;
        if (!this.maxMana) this.maxMana = 100;
        if (!this.maxHealth) this.maxHealth = 100;
        this.magicBursts = [];
        this.bullets = [];
        this.enemyBullets = [];
        this.skirmishShots = [];
        this.shotDrops = [];
        this.spies = [];
        this.familiarOptions = [];
        this.shootCooldown = 0;
        this.shot = { rate: 0.22, spread: 1, pierce: false, level: 1 };
        this.bossFight = null;
        this.bossResolved = false;
        this.lordAllyTimer = 6;
        this.manorMana = 70; this.manorManaMax = 120; this.interventionTimer = 16; this.infiltratorDrainTimer = 4; this.estateDrainFlash = 0; this.guestAudience = null; this.guestAudienceTimer = 12; this.lordAvatar = { x: 0, y: 0, alpha: 0, scale: 1, wanderX: 0, wanderY: 0, retargetTimer: 0 }; this.consortAvatar = { x: 0, y: 0, alpha: 0, t: 0, dutyTimer: 12, retargetTimer: 4, targetX: 0, targetY: 0 }; this.manaSpendFlash = null; this.spellServiceCd = 0; this.armoryCd = 0;
        this.isPossessed = false;
        this.player.reset(380, 840);
        this.level.configureForEra(this.eraIndex, this.getCurrentEraSeed());
        // pick ONE of the 12 pillow stone-skins for this era's formations — varies per era and per run
        this._fmtTexKey = 'fxRockTex' + String(Math.floor(seededUnit(this.runSeed, 'rocktex:' + this.eraIndex) * 12)).padStart(2, '0');
        this.spawnDisjointVaults();

        this.entities.push(new Enemy(1160, 810, 'haunted armour', 'guard', 2, 0));
        this.entities.push(new Enemy(2025, 415, 'silver spoon spider', 'crawler', 2, 1));
        this.entities.push(new Enemy(3100, 680, 'ancestral embarrassment', 'sine', 3, 5));
        this.entities.push(new Enemy(4580, 520, 'tax phantom', 'swoop', 3, 2));
        this.entities.push(new Enemy(5580, 800, 'guest who overstayed', 'guard', 3, 9));
        this.entities.push(new Enemy(1180, -760, 'weathervane banshee', 'swoop', 4, 12));
        this.entities.push(new Enemy(3660, -1530, 'cloud chapel gargoyle', 'sine', 5, 6));
        this.entities.push(new Enemy(2260, 1580, 'buried prior', 'crawler', 4, 13));
        this.spawnMinibosses();
        this.spawnMenagerie();
        this.spawnSpies();
        this.spawnRetinue();

        // Ground-path House Need (Tier 0.1): guarantees two needs are reachable without the sky-chapel climb,
        // so a run can never softlock at the estate gate. Sits just above the hand-authored banquet shelf at x~2320.
        const needs = this.era.needItems || [this.era.needItem, this.era.needItem, this.era.needItem];
        const needSeed = this.getCurrentEraSeed();
        const needRng = (salt, min, max) => seededRange(needSeed, `need:${salt}`, min, max);
        // The two manor House Needs are scattered across the first two-thirds of the estate (seeded per run) so the
        // player gathers them while travelling right, rather than finding both bunched at the entrance.
        this.items.push({ x: Math.round(needRng('0x', 1800, MANOR_INTERIOR_WIDTH * 0.42)), y: 735, type: needs[0], cell: this.eraIndex, collected: false });
        this.items.push({ x: Math.round(needRng('1x', MANOR_INTERIOR_WIDTH * 0.42, MANOR_INTERIOR_WIDTH * 0.82)), y: Math.round(needRng('1y', 240, 760)), type: needs[1], cell: this.eraIndex, collected: false });
        this.items.push({ x: MANOR_INTERIOR_WIDTH + 14720, y: 705, type: needs[2], cell: this.eraIndex, collected: false });
        // Proportional road House Needs (the road is longer, so it carries more), scattered across its length and
        // into its own deeps/heights so they are gathered while travelling the highway.
        this.items.push({ x: Math.round(MANOR_INTERIOR_WIDTH + needRng('r0x', 6000, (WORLD_WIDTH - MANOR_INTERIOR_WIDTH) * 0.45 + MANOR_INTERIOR_WIDTH - MANOR_INTERIOR_WIDTH)), y: Math.round(needRng('r0y', 240, 760)), type: needs[0], cell: this.eraIndex, collected: false, road: true });
        this.items.push({ x: Math.round(MANOR_INTERIOR_WIDTH + (WORLD_WIDTH - MANOR_INTERIOR_WIDTH) * needRng('r1z', 0.5, 0.9)), y: Math.round(needRng('r1y', 2000, 3400)), type: needs[1], cell: this.eraIndex, collected: false, road: true });
        this.items.push({ x: 3760, y: -1650, type: 'sky tithe sigil', cell: 4, collected: false });
        this.items.push({ x: MANOR_INTERIOR_WIDTH + 54880, y: 240, type: 'countryside writ of night', cell: 5, collected: false });

        this.pickups.push(new Pickup(940, 555, 'relic', 'Rafter Rosary', 'rafterRosary'));
        this.pickups.push(new Pickup(2460, 750, 'relic', 'Grave Boots', 'graveBoots'));
        this.pickups.push(new Pickup(4200, 480, 'relic', 'Parlor Hex', 'parlorHex'));
        // Expanded relics, tucked across the vertical extremes and the long road so they reward exploration.
        this.pickups.push(new Pickup(5240, 3300, 'relic', 'Mirror Collar', 'mirrorCollar'));   // deep crypt
        this.pickups.push(new Pickup(3900, -2900, 'relic', 'Moon Paw', 'moonPaw'));            // high sky
        this.pickups.push(new Pickup(MANOR_INTERIOR_WIDTH + 30360, 740, 'relic', 'Root Whisker', 'rootWhisker')); // far road
        this.pickups.push(new Pickup(6240, 705, 'relic', 'Clockwork Tail', 'clockworkTail'));  // manor
        this.pickups.push(new Pickup(2600, -1900, 'relic', 'Ash Bell', 'ashBell'));            // sky route
        this.pickups.push(new Pickup(1510, 360, 'key', 'Servants Key'));
        this.pickups.push(new Pickup(4720, 700, 'heart', 'Black Heart'));
        this.spawnPowerup(660, 520, 0);
        this.spawnPowerup(1210, 772, 1);
        this.spawnPowerup(2200, 300, 2);
        this.spawnPowerup(3180, 604, 3);
        this.spawnPowerup(3840, 340, 4);
        this.spawnPowerup(4980, 585, 5);
        this.spawnPowerup(5730, 300, 6);
        this.spawnPowerup(940, -980, 8);
        this.spawnPowerup(3480, -1710, 10);
        this.spawnPowerup(2360, 1630, 12);
        this.spawnPowerup(5600, 2220, 14);
        this.spawnConcernMarkers();
        this.spawnLesserFolkMarkers();

        const candleData = [
            [700, 805, 'heart'], [1320, 522, 'key'], [1880, 325, 'heart'], [2720, 740, 'powerup'],
            [3590, 330, 'heart'], [4470, 575, 'key'], [5120, 575, 'powerup'], [5900, 805, 'heart'],
            [820, -720, 'powerup'], [1790, -1180, 'heart'], [3380, -1820, 'key'], [4620, -900, 'powerup'],
            [1240, 1400, 'heart'], [2940, 2020, 'powerup'], [4900, 2400, 'key']
        ];
        this.candles = candleData.map(([x, y, drop]) => new Candle(x, y, drop));
        this.seedLargeWorldContent();

        this.gates.push(new Gate(1760, 500, 76, 420, 'high-stretch', 'Rafter Rosary', () => this.inventory.relics.rafterRosary, null, 1));
        this.gates.push(new Gate(2860, 575, 76, 345, 'locked', 'Servants Key', () => this.inventory.keys > 0, () => { this.inventory.keys--; }, 0));
        this.gates.push(new Gate(3920, 430, 76, 490, 'hex', 'Parlor Hex', () => this.inventory.relics.parlorHex, null, 2));
        this.gates.push(new Gate(MANOR_INTERIOR_WIDTH - 260, 520, 76, 400, 'estate-road', '2 House Needs', () => this.inventory.needs >= 2, null, 3));
        this.gates.push(new Gate(WORLD_WIDTH - 420, 520, 76, 400, 'era-road', 'Era Road', () => this.inventory.needs >= 2, null, 7));

        this.floorPassages = [
            new FloorPassage(1210, 865, 1470, 1205, 'pantry dumwaiter', 'Ride the pantry dumwaiter down through the wall like contraband pudding.', 12),
            new FloorPassage(1470, 1205, 1210, 865, 'pantry dumwaiter return', 'The dumwaiter hauls you up, accusingly scented with gravy.', 12),
            new FloorPassage(3180, 870, 2410, 1652, 'laundry chute', 'Dive through the linen chute. Medieval laundry was mostly gravity and regret.', 13),
            new FloorPassage(2410, 1652, 3180, 870, 'rope-and-basket hoist', 'A creaking wash basket winches you back between floors.', 14),
            new FloorPassage(4380, 520, 1760, -1040, 'priest-hole chimney', 'Scramble up the priest-hole chimney to the roof bones.', 15, () => this.inventory.relics.rafterRosary, 'Rafter Rosary required; the chimney disapproves of ordinary cats.'),
            new FloorPassage(1760, -1040, 4380, 520, 'soot-slick chimney drop', 'Drop through the priest-hole chimney in a cloud of aristocratic soot.', 15),
            new FloorPassage(5650, 825, 5140, 2265, 'bone cellar dumbwaiter', 'A coffin-sized dumbwaiter lowers you to the deep crypt service corridor.', 11),
            new FloorPassage(5140, 2265, 5650, 825, 'bone cellar winch', 'The bone cellar winch grinds upward with suspicious enthusiasm.', 11),
            new FloorPassage(6320, 850, 4040, 472, 'servants ledger shortcut', 'The staff accept your Mundane Service tally and unlatch a servant corridor that skips several humiliating rooms.', 10, () => this.concernScore.mundane >= 35, 'Mundane Service 35 required; the servants are not opening shortcuts for an unproven cat.'),
            new FloorPassage(4040, 472, 6320, 850, 'servants ledger return', 'The servant corridor returns you to the long hall with only mild gossip damage.', 10, () => this.concernScore.mundane >= 35, 'Mundane Service 35 required; the staff still require evidence of usefulness.'),
            new FloorPassage(3560, -1470, 2260, 160, 'witch-post arcane crossing', 'Your Arcane Service score convinces the witch-post to fold space like a badly filed petition.', 9, () => this.concernScore.arcane >= 38, 'Arcane Service 38 required; the witch-post refuses to bend for amateur bureaucracy.'),
            new FloorPassage(2260, 160, 3560, -1470, 'witch-post return crossing', 'The witch-post unfolds the shortcut and deposits you among the roof routes, smelling faintly of ink and thunder.', 9, () => this.concernScore.arcane >= 38, 'Arcane Service 38 required; the return crossing remains aggressively theoretical.')
        ];
        // EXTERIOR PACING: a chain of coach-road waystations down the long overworld. Each rides forward to the
        // next landmark (the last loops back to the first), so the 128-screen road is hops, not a slog.
        const wayScreens = [6, 22, 40, 58, 76, 94, 112, 124];
        const wayNames = ['Wayside Cross', 'Toll Bridge', 'Coach Inn', 'Market Cross', 'Pilgrim Shrine', 'Gallows Hill', 'Mill Crossing', 'Boundary Stone'];
        const ways = wayScreens.map((s, i) => ({ x: MANOR_INTERIOR_WIDTH + s * ROOM_WIDTH + 360, y: 858, name: wayNames[i % wayNames.length] }));
        ways.forEach((w, i) => {
            const next = ways[(i + 1) % ways.length];
            const fp = new FloorPassage(w.x, w.y, next.x, next.y, `${w.name} (coach road)`, `The ${w.name.toLowerCase()} is a coach stop on the long road. You ride ahead to the ${next.name}.`, 12);
            fp.downOnly = true;
            this.floorPassages.push(fp);
        });
        this.waystations = ways;
        this.spawnHiddenTerrainBlocks();
        this.generateDeepLiquids();
        this.generateHeightUpdrafts();
        this.generateFalseDeepCurrents();
        this.generateFalseHeightCurrents();
        this.generateDivineUpdrafts();
        this.buildFalseDeep();
        this.buildFalseHeight();
        this.spawnMinibosses();
        this.scratchedGuests = new Set();

        document.getElementById('era-text').innerText = `${this.era.label} - ${this.era.estate}`;
        if (showIntro) this.playEraIntro();
    }

    playEraIntro() {
        // A short introduction series so the player meets the new era's lord/lady and their character before
        // committing. If they arrive still a traitor, it frames the choice: stay turned, or reswear at the next temptation.
        const p = this.rulerProfile;
        const beats = [];
        if (this.era.epigraph) beats.push({ text: `\u201C${this.era.epigraph}\u201D  \u2014 ${this.era.epigraphBy}`, duration: 4200, portrait: false });
        beats.push({ text: `${this.era.label}. ${this.era.intro}`, duration: 5200 });
        if (this.era.lynwoodNote) beats.push({ text: this.era.lynwoodNote, duration: 6800, portrait: false });
        const newSpell = MAGIC_SPELLS[Math.min(3, this.eraIndex)]; // per-era announce covers only the four normal arts
        if (this.eraIndex === 0) beats.push({ text: `Your paws know but one arcane art so far \u2014 ${newSpell.label}. A new art wakes with each house you serve. (Q/E cycle \u2022 K/Z cast.)`, duration: 5200, portrait: false });
        else if (this.eraIndex < 4) beats.push({ text: `A new arcane art wakes in your paws: ${newSpell.label} \u2014 ${newSpell.description}.`, duration: 5800, portrait: false });
        beats.push({ text: `You are taken to meet the master of the ${this.era.estate}: ${p.displayName}. ${p.bent}, competence ${p.competence}/10, danger ${p.danger}/10 \u2014 notably ${p.traits.join(' and ')}. ${p.reason} Above all, they want ${p.motive}.`, duration: 7600 });
        if (this.traitor || this.getLoyaltyNet() < -15) {
            beats.push({ text: 'You arrive still carrying the last house\u2019s treachery. Rivals will offer their silver again \u2014 but a loyal guest may yet let you reswear your oath. The choice returns at every temptation.', duration: 7200, portrait: false });
        } else {
            beats.push({ text: 'Serve faithfully and you may rally allies to the house; take a rival\u2019s silver and you turn traitor, opening portals to its enemies. The choice is yours, and it recurs.', duration: 7000, portrait: false });
        }
        this.playIntroSequence(beats);
    }

    playIntroSequence(beats) {
        let delay = 0;
        beats.forEach(b => {
            setTimeout(() => {
                if (!this.gameComplete && this.gameMode === GAME_MODE.PLAYING) this.showDialogue(b.text, b.duration, b.portrait !== false);
            }, delay);
            delay += Math.round(b.duration * DIALOGUE_HOLD_SCALE) - 250;
        });
    }

    handleShoot(dt) {
        this.shootCooldown = Math.max(0, this.shootCooldown - dt);
        if (this.gameMode !== GAME_MODE.PLAYING || this.isPossessed) return;
        if (!this.keys.Space || this.shootCooldown > 0) return;
        this.fireVolley();
        this.shootCooldown = this.shot.rate;
    }

    fireVolley() {
        const px = this.player.x + this.player.facing * 70;
        const py = this.player.y - 40;
        const speed = 1180 * this.player.facing;
        const spread = this.shot.spread;
        const dmg = this.shot.level + (this.inventory.relics.rootWhisker ? 1 : 0) + (this.inventory.relics.abyssCrown ? 2 : 0) + (this.inventory.relics.empyreanSigil ? 1 : 0); // Root Whisker +1, Abyss Crown +2, Empyrean Sigil +1 shot damage
        for (let s = 0; s < spread; s++) {
            const vy = (s - (spread - 1) / 2) * 230;
            this.bullets.push(new Bullet(px, py, speed, vy, dmg, '#ffe27a', this.shot.pierce));
        }
        this.familiarOptions.forEach(opt => this.bullets.push(new Bullet(opt.x, opt.y, speed, 0, dmg, '#ffd27a', this.shot.pierce, true)));
        this.playSfx('claw', 0.30 + Math.random() * 0.08);
        if (this.familiarOptions.length) this.playSfx('uiSelect', 0.18);
    }

    updateBullets(dt) {
        this.bullets.forEach(b => {
            b.life -= dt;
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            this.entities.forEach(entity => {
                if (!(entity instanceof Enemy) || entity.dead || b.hit.has(entity)) return;
                if (rectsOverlap(b.bounds(), entity.bounds())) {
                    b.hit.add(entity);
                    entity.damage(b.damage, this);
                    if (!b.pierce) b.life = 0;
                }
            });
            this.spies.forEach(s => {
                if (s.taken || s.gone || s.flee > 0 || b.hit.has(s)) return;
                if (rectsOverlap(b.bounds(), s.bounds())) {
                    b.hit.add(s);
                    s.flee = 0.8; s.fleeDir = b.vx > 0 ? 1 : -1;
                    if (s.side === 'loyalist') {
                        // shooting the loyal guest = REFUSING to reswear = the opposite of B there: you spurn faith, drift fickle
                        this.loyalty.harmed += 1; this.loyalty.dark += 1; this.loyalty.light = Math.max(0, this.loyalty.light - 1);
                        this.awardScore(800, s.x, s.y - 60, 'OATH SPURNED', true, 'betrayal');
                        this.flashMessage('You drive off the loyal guest and spurn the oath \u2014 you drift further from faith.');
                    } else {
                        // shooting the rival = REFUSING the silver = the opposite of B there: you stay faithful
                        this.loyalty.helped += 1; this.loyalty.light += 1; this.loyalty.dark = Math.max(0, this.loyalty.dark - 1);
                        this.awardScore(800, s.x, s.y - 60, 'SILVER REFUSED', true, 'faithful');
                        this.flashMessage('You refuse the rival\u2019s silver and chase them off. The household sleeps a little safer.');
                    }
                    if (!b.pierce) b.life = 0;
                }
            });
            if (this.bossFight && this.bossFight.phase === 'fight' && !b.hit.has('boss')) {
                const bs = this.bossFight.boss;
                if (Math.hypot(b.x - bs.x, b.y - bs.y) < 150) {
                    b.hit.add('boss');
                    this.damageBoss(b.damage);
                    if (!b.pierce) b.life = 0;
                }
            }
        });
        compactInPlace(this.bullets, KEEP_LIVE);
    }

    updateOptions(dt) {
        this.familiarOptions.forEach((opt, i) => {
            opt.angle = (opt.angle || 0) + dt * 3.2;
            const r = 92 + i * 26;
            opt.x = this.player.x + Math.cos(opt.angle + i * 2.1) * r;
            opt.y = (this.player.y - 30) + Math.sin(opt.angle + i * 2.1) * (r * 0.5);
        });
    }

    spawnShotDrop(x, y) {
        const def = SHOT_POWERUPS[Math.floor(Math.random() * SHOT_POWERUPS.length)];
        this.shotDrops.push({ x, y, id: def.id, glyph: def.glyph, color: def.color, label: def.label, life: 16, bob: Math.random() * 6 });
    }

    applyShotPowerup(id) {
        if (id === 'power') this.shot.level = Math.min(5, this.shot.level + 1);
        else if (id === 'spread') this.shot.spread = Math.min(5, this.shot.spread + 1);
        else if (id === 'rapid') this.shot.rate = Math.max(0.07, this.shot.rate - 0.04);
        else if (id === 'pierce') this.shot.pierce = true;
        else if (id === 'option' && this.familiarOptions.length < 3) { this.familiarOptions.push({ angle: Math.random() * Math.PI * 2, x: this.player.x, y: this.player.y }); this.flashMessage('A lesser spirit-familiar joins you \u2014 it orbits the cat and looses a shot each time you fire.'); }
        // Recovering the house's armament lends the estate a little vigour, gated so rapid pickups can't farm it.
        if ((this.armoryCd ?? 0) <= 0) { this.loyalty.prosperity += 1; this.armoryCd = 9; }
    }

    updateShotDrops(dt) {
        this.shotDrops.forEach(d => {
            d.life -= dt; d.bob += dt;
            if (!d.collected && Math.hypot(this.player.x - d.x, this.player.y - d.y) < 72) {
                d.collected = true;
                this.applyShotPowerup(d.id);
                this.playSfx('powerup', 0.7);
                this.awardScore(500, d.x, d.y - 30, d.glyph);
                this.flashMessage(d.label + '.');
            }
        });
        compactInPlace(this.shotDrops, KEEP_DROP);
    }

    spawnSpies() {
        // A mix of Rivals (push betrayal) and Loyalists (pull you back to faith), several of each, so the
        // allegiance decision recurs through the era and can be reversed at the next temptation. Extra tempters
        // lurk at the extreme deeps and heights — the lonely places where a bribe is hardest to refuse.
        const spots = [
            { x: 2980, y: 852, side: 'rival' },
            { x: 4300, y: 852, side: 'loyalist' },
            { x: 5160, y: 852, side: 'rival' },
            { x: 6100, y: 852, side: 'loyalist' },
            { x: 3760, y: -2600, side: 'rival' },     // high sky
            { x: 5200, y: -3800, side: 'loyalist' },   // higher sky
            { x: 2600, y: 3200, side: 'rival' },       // deep crypt
            { x: 4800, y: 4200, side: 'rival' },       // deeper crypt
            { x: 6400, y: 3600, side: 'loyalist' },    // deep crypt
            { x: MANOR_INTERIOR_WIDTH + 9200, y: 852, side: 'rival' },
            { x: MANOR_INTERIOR_WIDTH + 30000, y: 852, side: 'loyalist' },
            { x: MANOR_INTERIOR_WIDTH + 60000, y: 852, side: 'rival' }
        ];
        spots.forEach(s => this.spies.push(new Spy(s.x, s.y, this.eraIndex, s.side)));
    }

    updateSpies(dt) {
        const near = this.spies.find(s => !s.taken && !s.gone && Math.hypot(this.player.x - s.x, this.player.y - s.y) < 130);
        this.nearbySpy = near || null;
        this.spies.forEach(s => {
            s.timer += dt;
            if (s.flee > 0) { s.flee -= dt; s.x += (s.fleeDir || 1) * 280 * dt; if (s.flee <= 0) s.gone = true; }
        });
        if (near && this.keys.KeyB && !this.betrayKeyLatch) {
            this.betrayKeyLatch = true;
            near.taken = true; near.gone = true;
            if (near.side === 'loyalist') {
                this.traitor = false;
                this.loyalty.helped += 2; this.loyalty.light += 3; this.loyalty.prosperity += 2;
                this.loyalty.dark = Math.max(0, this.loyalty.dark - 3); this.loyalty.ruin = Math.max(0, this.loyalty.ruin - 2);
                this.awardScore(1500, near.x, near.y - 60, 'OATH RESWORN', true, 'faithful');
                this.playSfx('relic', 0.7);
                this.flashMessage('A loyal guest takes your paw. You forswear treachery and turn faithful again \u2014 you may now rally allies.');
            } else {
                this.traitor = true;
                this.loyalty.harmed += 2; this.loyalty.dark += 3; this.loyalty.ruin += 2;
                this.awardScore(2500, near.x, near.y - 60, 'RIVAL SILVER', true, 'betrayal');
                this.applyShotPowerup(SHOT_POWERUPS[Math.floor(Math.random() * SHOT_POWERUPS.length)].id);
                this.playSfx('uiDeny', 0.8);
                this.flashMessage('You take the rival\u2019s silver. From here you are a traitor; their kind will seek your portals.');
            }
        }
        if (!this.keys.KeyB) this.betrayKeyLatch = false;
    }

    isTraitor() { return this.traitor || this.getLoyaltyNet() < -15; }

    updateInfiltrators(dt) {
        // Near a shootable creature, B recruits it: as a traitor you open a PORTAL (infiltrator, sabotages the lord);
        // as a loyal familiar you rally an ALLY (green hearts, helps the lord). Tempters take priority over recruiting.
        this.nearbyInfiltratorTarget = null;
        if (!this.nearbySpy) {
            this.nearbyInfiltratorTarget = this.entities.find(e => e instanceof Enemy && !e.dead && !e.infiltrator && !e.ally
                && (e.kind === 'benign' || e.kind === 'deadly' || e.kind === 'mythic')
                && Math.hypot(this.player.x - e.x, this.player.y - e.y) < 150) || null;
        }
        if (this.nearbyInfiltratorTarget && this.keys.KeyB && !this.betrayKeyLatch) {
            this.betrayKeyLatch = true;
            const e = this.nearbyInfiltratorTarget;
            // A great miniboss is far harder to sway than a common creature: only a SMALL chance per attempt (the
            // craftier resist hardest). Common creatures still turn at once \u2014 the contrast is the whole point.
            if (e.miniboss) {
                const swayChance = 0.16 + (10 - ((e.attrs && e.attrs.cunning) || 5)) * 0.018; // ~0.16..0.34
                if (Math.random() > swayChance) {
                    this.flashMessage(`${e.name} shrugs off your overture \u2014 a great power is not so easily turned. Press B again to keep trying.`);
                    this.playSfx('uiDeny', 0.5);
                    return;
                }
            }
            // A swayed miniboss weighs heavily in the end-battle (worth several common units) and skirmishes as a big unit.
            const grand = e.miniboss;
            const weight = grand ? 2.4 + (e.scale || 1.6) : 1;
            if (this.isTraitor()) {
                e.infiltrator = true; e.damageRate = grand ? 12 : 7; e.scoreValue = 3000; e.behavior = 'flutter'; e.swingWeight = weight;
                if (grand) { e.skirmish = true; e.faction = 'enemy'; e.skMelee = 1.1 + (((e.attrs && e.attrs.ferocity) || 5)) * 0.06; }
                this.loyalty.harmed += grand ? 2 : 1; this.loyalty.dark += grand ? 3 : 2; this.loyalty.ruin += grand ? 3 : 2;
                this.awardScore(grand ? 1800 : 700, e.x, e.y - 60, grand ? 'GREAT POWER TURNED' : 'PORTAL OPENED', true, 'betrayal');
                this.playSfx('possessionStart', 0.6);
                this.flashMessage(grand
                    ? `A GREAT POWER \u2014 ${e.name} \u2014 slips through your portal as an infiltrator. It will weigh heavily against your lord at the siege unless you cut it down.`
                    : `You tear a portal and wave ${e.name} inside. It will weaken your lord\u2019s fight \u2014 unless you shoot it first.`);
            } else {
                e.ally = true; e.damageRate = 0; e.scoreValue = 0; e.behavior = 'flutter'; e.hp = Math.max(3, e.hp); e.maxHp = e.hp; e.rallied = true; e.swingWeight = weight;
                if (grand) { e.skirmish = true; e.faction = 'house'; e.skMelee = 1.1 + (((e.attrs && e.attrs.ferocity) || 5)) * 0.06; }
                this.loyalty.helped += grand ? 2 : 1; this.loyalty.light += grand ? 3 : 2; this.loyalty.prosperity += grand ? 2 : 1;
                this.awardScore(grand ? 1800 : 700, e.x, e.y - 60, grand ? 'GREAT POWER RALLIED' : 'ALLY RALLIED', true, 'faithful');
                this.playSfx('heart', 0.7);
                this.flashMessage(grand
                    ? `A GREAT POWER \u2014 ${e.name} \u2014 swears to the house! It will weigh heavily for your lord at the siege. (Do NOT shoot your own allies.)`
                    : `You rally ${e.name} to the house. It joins your allies, circling in green-hearted loyalty. (Do NOT shoot your own allies.)`);
            }
        }
        // Infiltrators especially want in through the cracks at the extreme deeps and heights. While a traitor,
        // the deeper or higher you linger, the more a nearby creature slips in on its own (chance multiplied).
        if (this.isTraitor()) {
            if (this.infiltrationTimer === undefined) this.infiltrationTimer = 4;
            this.infiltrationTimer -= dt;
            if (this.infiltrationTimer <= 0) {
                this.infiltrationTimer = 3.5;
                const y = this.player.y;
                const depthFactor = y > 1800 ? Math.min(3, 1 + (y - 1800) / 1400) : 1;
                const heightFactor = y < -200 ? Math.min(3, 1 + (-200 - y) / 1600) : 1;
                const extreme = Math.max(depthFactor, heightFactor);
                const looseInf = this.countEnemies('inf');
                if (looseInf < 7 && Math.random() < 0.12 * extreme) {
                    const cand = this.entities.find(e => e instanceof Enemy && !e.dead && !e.infiltrator && !e.ally
                        && (e.kind === 'benign' || e.kind === 'deadly' || e.kind === 'mythic')
                        && Math.hypot(this.player.x - e.x, this.player.y - e.y) < 760);
                    if (cand) {
                        cand.infiltrator = true; cand.damageRate = 7; cand.scoreValue = 3000; cand.behavior = 'flutter';
                        this.loyalty.dark += 1; this.loyalty.ruin += 1; // each loose infiltrator gnaws at prosperity
                        this.flashMessage(`${cand.name} slips in through the ${y > 1800 ? 'deep cracks' : y < -200 ? 'high vents' : 'gaps'} on its own. The extremes crawl with the eager.`);
                    }
                }
            }
        }
    }

    penalize(amount, x, y, label) {
        this.score = Math.max(0, this.score - amount);
        this.scorePopups.push({ x, y, points: `-${amount}`, label, life: 1.5, scale: 1.15, seed: Math.random() * 100, color: '#ff4040' });
    }

    spawnRetinue() {
        // First-class standing defenders placed at era start (distinct from the lord's later summoned allies):
        // era-true men-at-arms with idle posts and occasional barks. They count as allies for the climax & possession errands.
        const names = [
            ['man-at-arms', 'crossbowman', 'gate warden', 'pikeman', 'hall sergeant', 'castle bowman'],
            ['halberdier', 'yeoman of the guard', 'billman', 'gate yeoman', 'master-at-arms', 'watch corporal'],
            ['house musketeer', 'estate dragoon', 'porter-sentry', 'gate fusilier', 'guard captain', 'powder sentry'],
            ['estate constable', 'night watchman', 'gate keeper', 'parish bobby', 'house sergeant', 'lodge warden']
        ][this.eraIndex] || ['man-at-arms', 'gate warden', 'pikeman', 'hall sergeant', 'castle bowman', 'crossbowman'];
        const posts = [
            { x: 1640, y: 805 }, { x: 3160, y: 805 }, { x: 4480, y: 540 }, { x: 6040, y: 805 },
            { x: MANOR_INTERIOR_WIDTH + 3600, y: 800 }, { x: MANOR_INTERIOR_WIDTH + 20400, y: 778 }
        ];
        posts.forEach((p, i) => {
            const g = new Enemy(p.x, p.y, names[i % names.length], 'guard', 4, (i + 5) % 16,
                { scale: 0.78, tint: '#73706a', dmg: 0, score: 0, kind: 'benign' });
            g.ally = true; g.retinue = true; g.maxHp = g.hp; g.homeX = p.x; g.barkTimer = 4 + Math.random() * 8;
            this.entities.push(g);
        });
    }

    updateRetinueBarks(dt) {
        if (this.gameMode !== GAME_MODE.PLAYING) return;
        const barks = [
            'Hold the line, little familiar.', 'The walls are sound this hour.', 'No rebels past this post.',
            'Keep to the light, cat.', 'We stand for the house.', 'Eyes to the gate.', 'All quiet \u2014 for now.'
        ];
        for (const e of this.entities) {
            if (!(e instanceof Enemy) || !e.retinue || e.dead) continue;
            e.barkTimer -= dt;
            if (e.barkTimer <= 0) {
                e.barkTimer = 9 + Math.random() * 11;
                if (Math.hypot(this.player.x - e.x, this.player.y - e.y) < 560 && Math.random() < 0.5) {
                    this.flashMessage(`${e.name}: ${barks[Math.floor(Math.random() * barks.length)]}`);
                    break; // one bark at a time
                }
            }
        }
    }

    summonLordAlly(highQuality) {
        // The lord/lady keeps ordering green-hearted defenders into the house on their own. They fly and gather,
        // help in the climax, and (if you are a traitor) turn on you. A genius lord rarely fields high-quality guards.
        const pool = highQuality ? CASUAL_ENEMIES.filter(e => e.kind === 'mythic') : CASUAL_ENEMIES;
        const def = pool[Math.floor(Math.random() * pool.length)] || CASUAL_ENEMIES[0];
        const side = Math.random() < 0.5 ? -1 : 1;
        const ex = Math.max(120, Math.min(WORLD_WIDTH - 120, this.player.x + side * (520 + Math.random() * 420)));
        const y = 300 + Math.random() * 520;
        const e = new Enemy(ex, y, highQuality ? 'royal guardian' : 'house retainer', 'flutter', highQuality ? 6 : 3, def.cell,
            { scale: highQuality ? 0.82 : 0.6, tint: highQuality ? '#9aa6c4' : '#6b6b60', dmg: 0, score: 0, kind: 'benign' });
        e.ally = true;
        e.maxHp = e.hp;
        e.skirmish = true; e.faction = 'house'; e.skMelee = highQuality ? 1.2 : 0.8; // they hunt and fight infiltrators/raiders
        e.allyGuardDamage = highQuality ? 12 : 6; // applied to the cat ONLY when it is a traitor
        this.entities.push(e);
    }

    updateEstateDrain(dt) {
        if (this._raidMsgCd > 0) this._raidMsgCd -= dt;
        if (this.armoryCd > 0) this.armoryCd -= dt;
        if (this._attuneHintCd > 0) this._attuneHintCd -= dt;
        if (this.estateDrainFlash > 0) this.estateDrainFlash -= dt;
        // Live infiltrators gnaw at prosperity over TIME, ticking periodically as they harry the house. Strong
        // enough now that even a flush estate visibly slides back left while infiltrators are loose.
        this.infiltratorDrainTimer -= dt;
        if (this.infiltratorDrainTimer > 0) return;
        this.infiltratorDrainTimer = 2.5;
        const inf = this.countEnemies('inf');
        if (inf > 0) {
            // Proportional bleed while infiltrators persist: ruin climbs AND prosperity is gnawed directly, so the
            // ESTATE meter visibly slides left for as long as any infiltrator is loose.
            this.loyalty.ruin += Math.min(12, inf * 1.1);
            this.loyalty.prosperity = Math.max(0, this.loyalty.prosperity - Math.min(this.loyalty.prosperity, inf * 0.8));
            this.estateDrainFlash = 1.0; // brief pulse on the ESTATE gauge so the bleed is legible
        }
    }

    updateLordInterventions(dt) {
        if (this.gameMode !== GAME_MODE.PLAYING || !this.rulerProfile) return;
        // The ruler accrues Manor Mana and, when the estate is struggling, spends it to try to set things
        // right. Whether it works is rolled on their wit (intelligence): an enrichment layer only.
        this.manorMana = Math.min(this.manorManaMax, this.manorMana + dt * 2.4);
        this.interventionTimer -= dt;
        if (this.interventionTimer > 0) return;
        this.interventionTimer = 9 + Math.random() * 8;
        const inf = this.countEnemies('inf');
        const struggling = this.getLoyaltyNet() < 12 || inf > 0 || this.loyalty.ruin > this.loyalty.prosperity + 4;
        // The ruler also spends on ordinary ambition and upkeep even when the estate is fine, more eagerly the more
        // mana has pooled, so the gauge visibly rises and falls instead of sitting pinned at full.
        const ambitious = this.manorMana > this.manorManaMax * 0.58 && Math.random() < 0.55;
        if ((!struggling && !ambitious) || this.manorMana < 22) return;
        const cost = struggling ? 30 : 22;
        this.manorMana -= cost; this.manaSpendFlash = { amount: cost, timer: 1.6 };
        this.lordIntervention(inf);
    }

    lordIntervention(inf) {
        const lord = this.rulerProfile;
        const name = lord.displayName;
        const L = this.loyalty;
        // Address the most pressing problem.
        let action;
        if (inf > 0) action = 'banish';
        else if (L.ruin > L.prosperity + 4) action = 'repair';
        else if (this.countEnemies('ally') < 2) action = 'summon';
        else action = 'harvest';
        // Roll on wit: shrewd rulers mostly succeed; dull ones waste the mana or make things worse; rarely
        // an action misfires into some unintended-but-harmless utility (neutral).
        const r = Math.random();
        let outcome;
        if (r < 0.06) outcome = 'neutral';
        else if (r < 0.06 + (10 - lord.intelligence) * 0.06) outcome = (Math.random() < 0.4 ? 'backfire' : 'suck');
        else outcome = 'work';
        const wit = `wit ${lord.intelligence}/10`;
        let msg;
        if (action === 'banish') {
            if (outcome === 'work') { this.banishOneInfiltrator(); L.prosperity += 1; msg = `${name} (${wit}) spends Manor Mana and banishes an infiltrator clean out of the walls.`; }
            else if (outcome === 'suck') msg = `${name} (${wit}) spends Manor Mana hunting the infiltrators \u2014 and gropes at shadows. Nothing comes of it.`;
            else if (outcome === 'backfire') { L.ruin += 3; msg = `${name} (${wit}) tries to flush the infiltrators and instead tears open the cellars. The rot spreads.`; }
            else { L.ruin = Math.max(0, L.ruin - 2); msg = `${name} (${wit}) misfires the banishing \u2014 yet somehow scours out an old damp the house never owned to.`; }
        } else if (action === 'repair') {
            if (outcome === 'work') { L.ruin = Math.max(0, L.ruin - 6); L.prosperity += 2; msg = `${name} (${wit}) spends Manor Mana to mend the estate; beams are set right and the books steady.`; }
            else if (outcome === 'suck') msg = `${name} (${wit}) pours Manor Mana into repairs that sink without trace. The ruin holds.`;
            else if (outcome === 'backfire') { L.ruin += 3; msg = `${name} (${wit}) orders repairs by a plan no mason can read; a whole wing comes down instead.`; }
            else { L.harvest += 2; msg = `${name} (${wit}) bungles the repair, but the workmen unearth a forgotten stores-cellar.`; }
        } else if (action === 'summon') {
            if (outcome === 'work') { this.summonLordAlly(true); L.prosperity += 1; msg = `${name} (${wit}) spends Manor Mana to muster a fresh defender to the house.`; }
            else if (outcome === 'suck') msg = `${name} (${wit}) calls for defenders; the muster-horn only wakes the geese.`;
            else if (outcome === 'backfire') { L.ruin += 2; msg = `${name} (${wit}) musters in a panic, and the half-armed rabble do more harm than good.`; }
            else { L.prosperity += 2; msg = `${name} (${wit}) raises no guard, but the assembled folk fall to honest work instead.`; }
        } else {
            if (outcome === 'work') { L.prosperity += 5; L.harvest += 2; msg = `${name} (${wit}) spends Manor Mana to fund the harvest; the coffers and larders fill.`; }
            else if (outcome === 'suck') msg = `${name} (${wit}) funds a harvest the weather and the idle promptly squander.`;
            else if (outcome === 'backfire') { L.ruin += 3; msg = `${name} (${wit}) throws Manor Mana at a harvest scheme that beggars the estate further.`; }
            else { L.light += 2; msg = `${name} (${wit}) wastes the harvest funds, but earns the folk\u2019s goodwill in the trying.`; }
        }
        this.showDialogue(msg, 4200, true);
    }

    banishOneInfiltrator() {
        const ents = this.entities;
        for (let i = 0; i < ents.length; i++) {
            const e = ents[i];
            if (e instanceof Enemy && e.infiltrator && !e.dead) { e.dead = true; this.awardScore(500, e.x, e.y - 40, 'BANISHED', false, 'neutral'); return true; }
        }
        return false;
    }

    updateLordPresence(dt) {
        if (this.manaSpendFlash) { this.manaSpendFlash.timer -= dt; if (this.manaSpendFlash.timer <= 0) this.manaSpendFlash = null; }
        if (this.spellFlash) { this.spellFlash.timer -= dt; if (this.spellFlash.timer <= 0) this.spellFlash = null; }
        if (this.gameMode !== GAME_MODE.PLAYING || !this.rulerProfile) return;
        const av = this.lordAvatar;
        if (!av.x) { av.x = this.player.x; av.y = this.player.y - 300; av.wanderX = av.x; av.wanderY = av.y; av.mode = 'near'; }
        av.retargetTimer -= dt;
        let tx, ty, targetAlpha, targetScale;
        if (this.guestAudience) {
            tx = this.guestAudience.x - 150; ty = this.guestAudience.y - 40; targetAlpha = 0.96; targetScale = 1.18;
        } else if (this.isPossessed) {
            tx = this.player.x + 130; ty = this.player.y - 250; targetAlpha = 0.92; targetScale = 1.24;
        } else {
            // The ruler keeps their own schedule: away on estate business for long, uneven stretches, with only
            // brief passes near the cat. Deliberately ASYMMETRIC — absences are longer and far more variable than
            // the short times they drift close. When the estate is clearly being undermined they may prowl in to
            // investigate, but almost never deduce that the cat is the cause.
            if (av.retargetTimer <= 0) {
                const sabotage = this.isTraitor() || this.loyalty.ruin > this.loyalty.prosperity + 6 || this.countEnemies('inf') > 0;
                const investigate = sabotage && Math.random() < 0.18;
                if (investigate) {
                    av.mode = 'investigate'; av.retargetTimer = 3 + Math.random() * 3;
                    av.wanderX = this.player.x + (Math.random() * 360 - 180);
                    av.wanderY = this.player.y - 240;
                    if (Math.random() < 0.12) this.flashMessage(`${this.rulerProfile.displayName} prowls close, suspicious of the disorder \u2014 but never thinks to blame the cat.`);
                } else if (av.mode === 'away' || Math.random() < 0.62) {
                    av.mode = 'away'; av.retargetTimer = 9 + Math.random() * 16; // 9-25s gone
                    av.wanderX = this.player.x + (Math.random() < 0.5 ? -1 : 1) * (1500 + Math.random() * 2100);
                    av.wanderY = this.player.y - 320 + (Math.random() * 460 - 230);
                } else {
                    av.mode = 'near'; av.retargetTimer = 3 + Math.random() * 4; // 3-7s brief pass
                    av.wanderX = this.player.x + (Math.random() * 980 - 490);
                    av.wanderY = this.player.y - 300 + (Math.random() * 220 - 110);
                }
            }
            tx = av.wanderX; ty = av.wanderY;
            targetAlpha = av.mode === 'away' ? 0.1 : av.mode === 'investigate' ? 0.8 : 0.46;
            targetScale = av.mode === 'investigate' ? 1.12 : 1.0;
        }
        av.x += (tx - av.x) * Math.min(1, dt * 1.7);
        av.y += (ty - av.y) * Math.min(1, dt * 1.7);
        av.alpha += (targetAlpha - av.alpha) * Math.min(1, dt * 2.4);
        av.scale += (targetScale - av.scale) * Math.min(1, dt * 2.4);
    }

    drawLordPresence() {
        const av = this.lordAvatar;
        if (!this.rulerProfile || av.alpha < 0.04) return;
        if (av.x < this.camera.x - 460 || av.x > this.camera.x + DESIGN_WIDTH + 460) return;
        const ctx = this.ctx, t = Date.now() / 620, s = av.scale;
        const bob = Math.sin(t) * 16;
        ctx.save();
        ctx.globalAlpha = Math.min(1, av.alpha);
        ctx.translate(av.x, av.y + bob);
        // regal aura that marks the ruler as personally, imposingly present
        const aura = ctx.createRadialGradient(0, 0, 24, 0, 0, 250 * s);
        aura.addColorStop(0, `${this.era.accent}66`);
        aura.addColorStop(0.6, `${this.era.accent}1f`);
        aura.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = aura;
        ctx.beginPath(); ctx.arc(0, 0, 250 * s, 0, Math.PI * 2); ctx.fill();
        // long shadow beneath, so the figure reads as looming above the floor
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.beginPath(); ctx.ellipse(0, 150 * s, 120 * s, 22 * s, 0, 0, Math.PI * 2); ctx.fill();
        const portrait = this.assets[this.era.portraitAsset];
        const w = 210 * s, h = 264 * s;
        if (portrait) {
            ctx.shadowColor = this.era.accent; ctx.shadowBlur = 26 * av.alpha;
            ctx.drawImage(portrait, -w / 2, -h / 2, w, h);
            ctx.shadowBlur = 0;
        } else {
            ctx.fillStyle = this.era.accent; ctx.fillRect(-w / 2, -h / 2, w, h);
        }
        // a faint regal frame + a crown glint
        ctx.strokeStyle = this.era.accent; ctx.lineWidth = 4; ctx.globalAlpha = Math.min(1, av.alpha) * 0.85;
        ctx.strokeRect(-w / 2, -h / 2, w, h);
        ctx.restore();
    }

    updateConsortPresence(dt) {
        const c = this.rulerProfile?.consort;
        if (this.gameMode !== GAME_MODE.PLAYING || !c) return;
        const cv = this.consortAvatar;
        cv.t = (cv.t || 0) + dt;
        cv.retargetTimer -= dt;
        if (cv.retargetTimer <= 0) {
            cv.retargetTimer = 9 + Math.random() * 7;
            cv.targetX = this.camera.x + DESIGN_WIDTH * (0.12 + Math.random() * 0.74);
            cv.targetY = this.player.y - 240 - Math.random() * 180;
        }
        cv.x += ((cv.targetX ?? this.player.x) - cv.x) * 0.015;   // slow, distant drift
        cv.y += ((cv.targetY ?? this.player.y - 280) - cv.y) * 0.015;
        cv.alpha += ((this.perfLevel >= 2 ? 0 : 0.34) - cv.alpha) * 0.03;
        cv.dutyTimer -= dt;
        if (cv.dutyTimer <= 0) {
            cv.dutyTimer = 20 + Math.random() * 12;
            if (c.duty?.flashes) this.flashMessage(c.duty.flashes[Math.floor(Math.random() * c.duty.flashes.length)].replace('{C}', c.name.split(',')[0]));
        }
    }

    drawConsortPresence() {
        const cv = this.consortAvatar, c = this.rulerProfile?.consort;
        if (!c || !cv || cv.alpha < 0.04 || this.perfLevel >= 2) return;
        if (cv.x < this.camera.x - 320 || cv.x > this.camera.x + DESIGN_WIDTH + 320) return;
        const ctx = this.ctx, bob = Math.sin(cv.t * 1.3) * 12;
        ctx.save();
        ctx.translate(cv.x, cv.y + bob);
        const aura = ctx.createRadialGradient(0, 0, 10, 0, 0, 130);
        aura.addColorStop(0, `${this.era.accent}44`); aura.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = Math.min(0.5, cv.alpha); ctx.fillStyle = aura;
        ctx.beginPath(); ctx.arc(0, 0, 130, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = this.era.accent; ctx.globalAlpha = Math.min(0.42, cv.alpha);
        ctx.beginPath(); ctx.arc(0, -54, 16, 0, Math.PI * 2); ctx.fill();           // head
        ctx.beginPath();
        if (c.sex === 'f') { ctx.moveTo(-10, -40); ctx.lineTo(10, -40); ctx.lineTo(34, 60); ctx.lineTo(-34, 60); ctx.closePath(); } // gown
        else { ctx.moveTo(-16, -40); ctx.lineTo(16, -40); ctx.lineTo(20, 40); ctx.lineTo(10, 64); ctx.lineTo(0, 44); ctx.lineTo(-10, 64); ctx.lineTo(-20, 40); ctx.closePath(); } // coat-tails
        ctx.fill();
        ctx.fillStyle = '#f3dfbd'; ctx.globalAlpha = Math.min(0.5, cv.alpha) * 0.7; ctx.fillRect(-12, -72, 24, 5); // crown/hat glint
        ctx.globalAlpha = Math.min(0.72, cv.alpha + 0.25); ctx.fillStyle = '#f3dfbd';
        ctx.font = '13px Special Elite'; ctx.textAlign = 'center'; ctx.fillText(c.name.split(',')[0], 0, 88);
        ctx.restore();
    }

    updateGuestAudience(dt) {
        if (this.gameMode !== GAME_MODE.PLAYING || !this.rulerProfile) return;
        if (this.guestAudience) { this.guestAudience.timer -= dt; if (this.guestAudience.timer <= 0) this.guestAudience = null; }
        this.guestAudienceTimer -= dt;
        if (this.guestAudienceTimer > 0) return;
        this.guestAudienceTimer = 15 + Math.random() * 12;
        const guests = this.getGuestMarkers();
        if (!guests.length || this.manorMana < 25) return;
        const guest = guests[Math.floor(Math.random() * guests.length)];
        this.manorMana -= 25; this.manaSpendFlash = { amount: 25, timer: 1.6 };
        const lord = this.rulerProfile, L = this.loyalty, name = lord.displayName, gname = guest.name.split(',')[0];
        const r = Math.random();
        let outcome;
        if (r < 0.06) outcome = 'neutral';
        else if (r < 0.06 + (10 - lord.intelligence) * 0.055) outcome = (Math.random() < 0.4 ? 'offend' : 'bore');
        else outcome = 'charm';
        let caption, msg;
        if (outcome === 'charm') { L.prosperity += 3; L.light += 1; caption = 'GUEST CHARMED'; msg = `${name} (wit ${lord.intelligence}/10) entertains ${gname} with Manor Mana and wins them utterly \u2014 the house\u2019s standing rises.`; }
        else if (outcome === 'bore') { caption = 'GUEST UNMOVED'; msg = `${name} spends Manor Mana on ${gname}, who is politely, profoundly bored. Nothing is gained.`; }
        else if (outcome === 'offend') { L.ruin += 3; caption = 'GUEST OFFENDED'; msg = `${name} mishandles ${gname} \u2014 a clumsy word, a worse vintage \u2014 and gives real offence. Talk will spread.`; }
        else { L.harvest += 2; caption = 'AN ODD TURN'; msg = `${name}\u2019s overture to ${gname} goes sideways \u2014 yet the guest leaves a curious gift of provisions.`; }
        this.guestAudience = { x: guest.x, y: guest.y, timer: 3.6, outcome, caption };
        this.showDialogue(msg, 4200, true);
    }

    drawGuestAudience() {
        const ga = this.guestAudience;
        if (!ga || !isNearCamera(ga, this.camera, 900)) return;
        const ctx = this.ctx, t = Date.now() / 220;
        const tone = ga.outcome === 'charm' ? '#9cffd0' : ga.outcome === 'offend' ? '#ff5a7a' : ga.outcome === 'bore' ? '#bca989' : '#fff66b';
        ctx.save();
        ctx.translate(ga.x, ga.y);
        // pulsing audience ring around the guest
        ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t);
        ctx.strokeStyle = tone; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, -30, 96 + Math.sin(t) * 6, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
        // the ruler attends, drawn from the portrait beside the guest
        const portrait = this.assets[this.era.portraitAsset];
        if (portrait) ctx.drawImage(portrait, -240, -150, 150, 188);
        else { ctx.fillStyle = tone; ctx.fillRect(-230, -140, 130, 170); }
        // a connecting flourish + caption
        ctx.strokeStyle = tone; ctx.lineWidth = 3; ctx.globalAlpha = 0.8;
        ctx.beginPath(); ctx.moveTo(-100, -56); ctx.lineTo(-44, -56); ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.fillStyle = tone; ctx.font = '18px "Press Start 2P", monospace'; ctx.textAlign = 'center';
        ctx.fillText(ga.caption, -90, -176);
        ctx.restore();
    }

    updateLordAllies(dt) {
        if (this.gameMode !== GAME_MODE.PLAYING || !this.rulerProfile) return;
        this.lordAllyTimer -= dt;
        if (this.lordAllyTimer > 0) return;
        const lord = this.rulerProfile;
        const allyCount = this.countEnemies('ally');
        const cap = 2 + Math.round(lord.armySize * 0.6); // ~2..8 standing defenders, scaled by retinue size
        if (allyCount < cap) this.summonLordAlly(lord.intelligence >= 9 && Math.random() < 0.18);
        this.lordAllyTimer = Math.max(2.6, 11 - lord.armySize); // larger retinue reinforces faster
    }

    startBossFight() {
        const data = BOSS_DATA[this.eraIndex] || BOSS_DATA[0];
        const net = this.getLoyaltyNet();
        const faith = Math.max(-1, Math.min(1, net / 110));
        const ex = WORLD_WIDTH - 520;
        // Wide between-session variance: the enemy's cunning and the size of its army are rolled independently
        // of each other and of the lord's stats.
        const eseed = hashSeed(`${this.runSeed || 1}:boss:${this.eraIndex}`);
        const enemyIntelligence = Math.max(1, Math.min(10, Math.round(seededRange(eseed, 'eint', 1, 10))));
        const enemyArmySize = Math.max(1, Math.min(10, Math.round(seededRange(eseed, 'earmy', 1, 10))));
        const ruthlessness = Math.max(1, Math.min(10, Math.round(seededRange(eseed, 'eruth', 1, 10))));
        // Randomized rival: period-true title + a grievance (why they come) + a motive (what they mean to take).
        const rivalTitle = seededPick(eseed, 'rivalName', RIVAL_NAMES[this.eraIndex] || RIVAL_NAMES[0]);
        const grievance = seededPick(eseed, 'rivalGriev', RIVAL_GRIEVANCES);
        const rivalMotive = seededPick(eseed, 'rivalMot', RIVAL_MOTIVES);
        const lordName = this.rulerProfile.shortName || this.rulerProfile.displayName || data.champion;
        this.bossFight = {
            phase: 'fight', faith, timer: 0, cutTimer: 0, outcome: null, henchTimer: 0, correctTimer: 3, data,
            enemyIntelligence, enemyArmySize, ruthlessness, grievance, rivalMotive, rivalTitle,
            lordIntelligence: this.rulerProfile.intelligence, lordArmySize: this.rulerProfile.armySize,
            boss: { x: ex + 250, y: 540, hp: 100, max: 100, color: data.color, name: rivalTitle, cell: data.cell, regalia: data.regalia, t: 0 },
            lord: { x: ex - 70, y: 760, hp: 100, max: 100, name: lordName, t: 0 }
        };
        this.setMusicForCurrentRegion(true);
        this.playSfx('gargoyle', 0.7);
        this.spawnBattleLevy(this.bossFight);
        this.marshalEnlistedMinibosses(this.bossFight);
        this.showDialogue(`${lordName} (retinue ${this.rulerProfile.armySize}/10, wit ${this.rulerProfile.intelligence}/10) faces ${rivalTitle} (army ${enemyArmySize}/10, wit ${enemyIntelligence}/10, ruthlessness ${ruthlessness}/10), who comes over ${grievance}, meaning ${rivalMotive}. You may help, but this is their fight.`, 6200);
    }

    // --- COMMON-FOLK BATTLE LEVY + SKIRMISH (shmup + beat-'em-up) ---------------------------------------------
    // At the end-battles, the household's common folk turn out as a levy: "zero-level men-at-arms with pitchforks."
    // They are weak, they melee and they hurl/loose ranged attacks, infiltrators can cut them down (bleeding the
    // estate's prosperity), and the lord's allies defend them. House units and enemy units skirmish each other.
    spawnBattleLevy(bf) {
        const seed = hashSeed(`${this.runSeed || 1}:levy:${this.eraIndex}`);
        const baseX = bf.lord.x - 120;
        const lordArmy = bf.lordArmySize || 5, enemyArmy = bf.enemyArmySize || 5;
        const folkCount = 3 + Math.round(lordArmy * 0.5);       // ~3-8 levymen, scaled by the lord's retinue
        const raiderCount = 2 + Math.round(enemyArmy * 0.4);     // ~2-6 enemy raiders, scaled by the besieging army
        for (let i = 0; i < folkCount; i++) {
            const c = new Enemy(baseX - 80 - i * 70 + seededRange(seed, `fx:${i}`, -40, 40), 720 + seededRange(seed, `fy:${i}`, -40, 60),
                LEVY_NAMES[i % LEVY_NAMES.length], 'levy', 2, 11, { scale: 0.5, tint: '#9c8d6a', dmg: 0, score: 0, kind: 'benign' });
            c.commoner = true; c.skirmish = true; c.skMelee = 0.9; c.faction = 'house';
            c.maxHp = c.hp;
            this.entities.push(c);
        }
        for (let i = 0; i < raiderCount; i++) {
            const r = new Enemy(bf.boss.x - 160 - i * 80 + seededRange(seed, `rx:${i}`, -40, 40), 700 + seededRange(seed, `ry:${i}`, -40, 70),
                'rival skirmisher', 'levy', 3, 7, { scale: 0.56, tint: '#c0394f', dmg: 6, score: 240, kind: 'horror' });
            r.enemyLevy = true; r.skirmish = true; r.skMelee = 1.1; r.faction = 'enemy';
            r.maxHp = r.hp;
            this.entities.push(r);
        }
        this.flashMessage('The household turns out a pitchfork levy. Rival skirmishers spill from the besieging line \u2014 protect your folk!');
    }

    fireSkirmishShot(from, target) {
        if (!this.skirmishShots) this.skirmishShots = [];
        if (this.skirmishShots.length > 90) return; // soft cap
        const ang = Math.atan2(target.y - from.y, target.x - from.x);
        const sp = 560;
        this.skirmishShots.push({ x: from.x, y: from.y - 30, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, faction: from.faction, dmg: 1, life: 1.6, color: from.faction === 'house' ? '#ffe08a' : '#ff6a6a' });
        if (Math.random() < 0.2) this.playSfx('shot', 0.2);
    }

    updateSkirmishShots(dt) {
        if (!this.skirmishShots || !this.skirmishShots.length) return;
        const ents = this.entities;
        for (const s of this.skirmishShots) {
            s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
            if (s.life <= 0) continue;
            for (let i = 0; i < ents.length; i++) {
                const o = ents[i]; if (o.dead) continue;
                const oFaction = (o.ally || o.commoner) ? 'house' : (o.infiltrator || o.enemyLevy) ? 'enemy' : null;
                if (!oFaction || oFaction === s.faction) continue;
                if (Math.abs(o.x - s.x) < 46 * (o.scale || 1) + 8 && Math.abs(o.y - s.y) < 70 * (o.scale || 1) + 8) {
                    o.hp -= s.dmg; s.life = 0;
                    if (o.hp <= 0 && !o.dead) this.onSkirmishKill(o);
                    break;
                }
            }
        }
        this.skirmishShots = this.skirmishShots.filter(s => s.life > 0 && s.x > this.camera.x - 200 && s.x < this.camera.x + DESIGN_WIDTH + 200);
    }

    drawSkirmishShots() {
        if (!this.skirmishShots) return;
        const ctx = this.ctx;
        for (const s of this.skirmishShots) {
            ctx.save(); ctx.globalAlpha = Math.min(1, s.life * 1.4); ctx.fillStyle = s.color; ctx.shadowColor = s.color; ctx.shadowBlur = 8;
            ctx.beginPath(); ctx.arc(s.x, s.y, 5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        }
    }

    onSkirmishKill(victim) {
        victim.dead = true;
        const houseVictim = victim.ally || victim.commoner;
        if (houseVictim) {
            // The household loses a defender — the estate's prosperity bleeds and ruin rises.
            this.loyalty.ruin += victim.commoner ? 2 : 3;
            this.loyalty.prosperity = Math.max(0, this.loyalty.prosperity - (victim.commoner ? 2 : 3));
            this.estateDrainFlash = 1.0;
            if ((this._levyMsgCd ?? 0) <= 0) {
                this._levyMsgCd = 5;
                this.flashMessage(victim.commoner ? 'A rival skirmisher cuts down one of your pitchfork levymen. The estate bleeds.' : 'A defender of the house falls in the melee.');
            }
        } else {
            // A besieger is put down by the levy/allies — a small win for the house.
            this.loyalty.prosperity += 1; this.loyalty.light += 1;
            this.awardScore(300, victim.x, victim.y - 80, 'BESIEGER DOWN', false, 'faithful');
        }
    }

    spawnHenchman(bf, highQuality) {
        const pool = highQuality ? CASUAL_ENEMIES.filter(e => e.kind === 'deadly' || e.kind === 'mythic') : CASUAL_ENEMIES;
        const def = pool.find(e => e.name === bf.data.henchman) || pool[Math.floor(Math.random() * pool.length)] || CASUAL_ENEMIES[0];
        const hx = bf.boss.x - 220 - Math.random() * 360;
        const e = new Enemy(hx, 680 + Math.random() * 120, highQuality ? `elite ${def.name}` : def.name, def.behavior, highQuality ? def.hp + 3 : def.hp, def.cell,
            { scale: highQuality ? def.scale + 0.25 : def.scale, tint: highQuality ? '#d23a6a' : def.tint, dmg: highQuality ? def.dmg + 8 : def.dmg, score: def.score, kind: def.kind });
        this.entities.push(e);
    }

    damageBoss(amount) {
        if (!this.bossFight || this.bossFight.phase !== 'fight') return;
        // The cat's help is real but modest; the lord/lady out-fights the cat by a wide margin.
        this.bossFight.boss.hp = Math.max(0, this.bossFight.boss.hp - amount * 0.35);
        const bs = this.bossFight.boss; this.addShake(4); this.spawnSparks(bs.x, bs.y - 40, '#fff2c0', 8, 280);
    }

    updateBossFight(dt) {
        const bf = this.bossFight;
        bf.timer += dt; bf.boss.t += dt; bf.lord.t += dt;
        if (bf.phase === 'fight') {
            // Live tallies: infiltrators sabotage the champion, allies reinforce them. Net shifts the duel.
            const infCount = this.countEnemies('inf');
            const allyCount = this.countEnemies('ally');
            bf.infCount = infCount;
            bf.allyCount = allyCount;
            const { infW, allyW } = this.weightedAllegiance(); // great powers (minibosses) weigh several common units each
            const swing = (infW - allyW) * 1.3;
            const lordPower = Math.max(1, 9 + bf.faith * 7 - swing);
            const bossPower = Math.max(1, 9 - bf.faith * 7 + swing + ((bf.ruthlessness || 5) - 5) * 0.4);
            bf.boss.hp = Math.max(0, bf.boss.hp - lordPower * dt);
            bf.lord.hp = Math.max(0, bf.lord.hp - bossPower * dt);
            if (bf.boss.hp <= 0) { bf.outcome = 'win'; bf.phase = 'cutscene'; bf.cutTimer = 6; this.playSfx('eraClear', 0.9); }
            else if (bf.lord.hp <= 0) { bf.outcome = 'loss'; bf.phase = 'cutscene'; bf.cutTimer = 7.5; this.playSfx('uiDeny', 0.9); this.buildInvaders(bf); return; }

            // The enemy's standing army feeds henchmen at a rate set by its size (independent of its wit), capped so
            // even a huge army can't endlessly swarm the screen.
            bf.henchTimer -= dt;
            const liveHench = this.countEnemies('hench', bf.boss.x - 1400);
            if (bf.henchTimer <= 0 && liveHench < 7) {
                bf.henchTimer = Math.max(1.6, 5.2 - bf.enemyArmySize * 0.36);
                const geniusHench = bf.enemyIntelligence >= 9 && Math.random() < 0.22; // mirror of the genius lord: rare elite henchmen
                this.spawnHenchman(bf, geniusHench);
            }
            // Smart combatants sniff out a shifting balance of power and make corrections (unlucky for the familiar).
            bf.correctTimer -= dt;
            if (bf.correctTimer <= 0) {
                bf.correctTimer = 3;
                if (bf.lordIntelligence >= 7 && bf.lord.hp < bf.boss.hp - 12 && Math.random() < bf.lordIntelligence / 15) {
                    this.summonLordAlly(bf.lordIntelligence >= 9 && Math.random() < 0.35);
                    this.flashMessage(`${bf.lord.name} reads the room and calls in fresh defenders.`);
                }
                if (bf.enemyIntelligence >= 7 && bf.boss.hp < bf.lord.hp - 12 && Math.random() < bf.enemyIntelligence / 15) {
                    this.spawnHenchman(bf, bf.enemyIntelligence >= 9 && Math.random() < 0.35);
                    this.flashMessage(`${bf.boss.name} senses the tide turn and summons reinforcements.`);
                }
            }
        } else if (bf.phase === 'cutscene') {
            bf.cutTimer -= dt;
            if (bf.invaders) bf.invaders.forEach(v => { v.x += v.sp * dt; v.t += dt; });
            if (bf.cutTimer <= 0) {
                const won = bf.outcome === 'win';
                this.bossResolved = true;
                this.bossFight = null;
                if (won) this.awardScore(12000, this.player.x, this.player.y - 200, 'HOUSE SAVED', true, 'faithful');
                else this.awardScore(4000, this.player.x, this.player.y - 200, 'HOUSE FALLEN', true, 'betrayal');
                this.advanceEra();
            }
        }
    }

    buildInvaders(bf) {
        // The invading army that overruns the fallen house mirrors the infiltrators the cat let in, but glamoured
        // up into eye-candy: larger, glowing, hue-shifting, sparkling, as the familiar slips away to the next era.
        const def = CASUAL_ENEMIES.find(e => e.name === bf.data.henchman) || CASUAL_ENEMIES[0];
        const count = 6 + Math.min(8, (bf.infCount || 0) + Math.round(-bf.faith * 4));
        bf.invaders = [];
        for (let i = 0; i < count; i++) {
            bf.invaders.push({
                x: -240 - i * 190, y: 300 + (i % 3) * 200, cell: def.cell,
                hue: (i * 47) % 360, t: Math.random() * 6, sp: 130 + (i % 4) * 22, scale: 1.5 + (i % 3) * 0.35
            });
        }
    }

    drawBossRegalia(ctx, b) {
        // Procedural era-distinct regalia so each boss reads differently without per-era sprite art.
        const hx = b.x, hy = b.y - 132, t = b.t || 0;
        ctx.save();
        ctx.lineCap = 'round';
        if (b.regalia === 'censer') {
            // Inquisitor of Ashes: a swinging thurible trailing smoke.
            const sw = Math.sin(t * 2.2) * 36;
            ctx.strokeStyle = '#caa15a'; ctx.lineWidth = 4;
            ctx.beginPath(); ctx.moveTo(hx + 70, hy - 40); ctx.lineTo(hx + 70 + sw, hy + 40); ctx.stroke();
            ctx.fillStyle = '#9a7b3a';
            ctx.beginPath(); ctx.arc(hx + 70 + sw, hy + 54, 16, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ff7a3a';
            ctx.beginPath(); ctx.arc(hx + 70 + sw, hy + 54, 7, 0, Math.PI * 2); ctx.fill();
            for (let i = 0; i < 4; i++) {
                ctx.globalAlpha = 0.32 - i * 0.06; ctx.fillStyle = '#cfc2b0';
                ctx.beginPath(); ctx.arc(hx + 70 + sw + Math.sin(t * 3 + i) * 12, hy + 30 - i * 22, 12 + i * 5, 0, Math.PI * 2); ctx.fill();
            }
            ctx.globalAlpha = 1;
        } else if (b.regalia === 'ruff') {
            // Recusant Pursuivant: a stiff white Elizabethan ruff round the neck.
            ctx.fillStyle = '#f3ecdd'; ctx.strokeStyle = '#cbbfa6'; ctx.lineWidth = 2;
            for (let a = -1.15; a <= 1.15; a += 0.18) {
                const rx = hx + Math.sin(a) * 92, ry = hy + 64 + Math.cos(a) * 14;
                ctx.beginPath(); ctx.ellipse(rx, ry, 15, 22, a, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            }
        } else if (b.regalia === 'wig') {
            // Salon Mesmerist: a powdered Enlightenment wig with rolled side-curls.
            ctx.fillStyle = '#ede7ef';
            ctx.beginPath(); ctx.ellipse(hx, hy + 6, 56, 40, 0, Math.PI, Math.PI * 2); ctx.fill();
            for (let s = -1; s <= 1; s += 2) {
                for (let i = 0; i < 3; i++) {
                    ctx.beginPath(); ctx.arc(hx + s * (50 + i * 6), hy + 26 + i * 26, 16, 0, Math.PI * 2); ctx.fill();
                }
            }
            ctx.fillStyle = '#d8d0dc';
            ctx.beginPath(); ctx.ellipse(hx, hy - 8, 40, 22, 0, Math.PI, Math.PI * 2); ctx.fill();
        } else if (b.regalia === 'tophat') {
            // Spiritualist Devourer: a tall mourning top hat with a drifting veil.
            ctx.fillStyle = '#141019';
            ctx.fillRect(hx - 58, hy + 40, 116, 12);          // brim
            ctx.fillRect(hx - 34, hy - 64, 68, 104);          // crown
            ctx.fillStyle = '#3a2440'; ctx.fillRect(hx - 34, hy + 18, 68, 10); // band
            ctx.globalAlpha = 0.4; ctx.fillStyle = '#cdbfe0';
            ctx.beginPath();
            ctx.moveTo(hx - 40, hy + 46);
            for (let i = 0; i <= 6; i++) ctx.lineTo(hx - 40 + i * 14, hy + 70 + Math.sin(t * 3 + i) * 10 + i * 6);
            ctx.lineTo(hx + 40, hy + 46); ctx.closePath(); ctx.fill();
            ctx.globalAlpha = 1;
        }
        ctx.restore();
    }

    drawBossWorld() {
        if (!this.bossFight) return;
        const ctx = this.ctx;
        const bf = this.bossFight;
        const b = bf.boss;
        ctx.save();
        const rivalSheet = this.assets.fxRival;
        if (rivalSheet && rivalSheet.width) {
            // Pillow-drawn RIVAL sorcerer: 3-frame orb-staff cast, facing the lord, tinted by the rival's colour.
            const rcols = 3, rfw = rivalSheet.width / rcols, rfh = rivalSheet.height;
            const rcol = Math.floor((b.t || 0) * 2.5) % 3;
            const dh = 360, dw = dh * (rfw / rfh);
            ctx.save();
            ctx.translate(b.x, b.y + Math.sin((b.t || 0) * 2) * 5);
            try { ctx.drawImage(rivalSheet, rcol * rfw, 0, rfw, rfh, -dw / 2, -dh / 2, dw, dh); } catch (e) { }
            ctx.globalCompositeOperation = 'source-atop'; ctx.globalAlpha = 0.32; ctx.fillStyle = b.color; ctx.fillRect(-dw / 2, -dh / 2, dw, dh);
            ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
            ctx.restore();
        } else {
            const drew = drawSheetCell(ctx, this.assets.enemies, b.cell, b.x - 150, b.y - 180, 300, 360);
            if (!drew) { ctx.fillStyle = b.color; ctx.fillRect(b.x - 120, b.y - 160, 240, 320); }
            ctx.globalCompositeOperation = 'source-atop';
            ctx.globalAlpha = 0.3; ctx.fillStyle = b.color; ctx.fillRect(b.x - 150, b.y - 180, 300, 360);
            ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
        }
        this.drawBossRegalia(ctx, b);
        ctx.restore();
        const l = bf.lord;
        const nobleSheet = this.assets.fxNoble;
        if (nobleSheet && nobleSheet.width) {
            // Pillow-drawn nobles: the possessing RULER swings a sword toward the rival on the right, with the
            // CONSORT (the other spouse) turned out a step behind. Both era-tinted to match the house's colours.
            const cols = 3, rows = 2, nfw = nobleSheet.width / cols, nfh = nobleSheet.height / rows;
            const drawNoble = (px, feetY, sex, scaleMul, phase, animSpeed) => {
                const row = sex === 'm' ? 1 : 0;
                const col = Math.floor(l.t * animSpeed + phase) % 3;
                const dw = 190 * scaleMul, dh = 266 * scaleMul;
                const cy = feetY - dh / 2 + Math.sin(l.t * 3 + phase) * 4;
                ctx.save();
                ctx.translate(px, cy);
                try { ctx.drawImage(nobleSheet, col * nfw, row * nfh, nfw, nfh, -dw / 2, -dh / 2, dw, dh); } catch (e) { }
                ctx.globalCompositeOperation = 'source-atop'; ctx.globalAlpha = 0.3; ctx.fillStyle = this.era.accent; ctx.fillRect(-dw / 2, -dh / 2, dw, dh);
                ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
                ctx.restore();
            };
            const c = this.rulerProfile?.consort;
            if (c) drawNoble(l.x - 132, l.y + 60, c.sex, 0.9, 1.4, 3.2);
            drawNoble(l.x, l.y + 70, this.era?.rulerSex || 'f', 1.0, 0, 5.0);
        } else {
            ctx.save();
            const bob = Math.sin(l.t * 5) * 8;
            ctx.fillStyle = '#2a2230';
            ctx.beginPath(); ctx.moveTo(l.x - 44, l.y + 70 + bob); ctx.lineTo(l.x, l.y - 96 + bob); ctx.lineTo(l.x + 44, l.y + 70 + bob); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#e8d2a0';
            ctx.beginPath(); ctx.arc(l.x, l.y - 78 + bob, 26, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#fff66b'; ctx.lineWidth = 6; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(l.x + 30, l.y - 30 + bob); ctx.lineTo(l.x + 30 + Math.sin(l.t * 9) * 60, l.y - 150 + bob); ctx.stroke();
            ctx.restore();
        }
    }

    drawBossOverlay() {
        if (!this.bossFight) return;
        const ctx = this.ctx;
        const bf = this.bossFight;
        const barW = 760, x = (DESIGN_WIDTH - barW) / 2;
        const drawBar = (y, frac, fill, label) => {
            ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(x - 6, y - 6, barW + 12, 38);
            ctx.fillStyle = '#241c22'; ctx.fillRect(x, y, barW, 26);
            ctx.fillStyle = fill; ctx.fillRect(x, y, barW * Math.max(0, frac), 26);
            ctx.strokeStyle = '#e8d9b8'; ctx.lineWidth = 2; ctx.strokeRect(x, y, barW, 26);
            ctx.fillStyle = '#fff'; ctx.font = '18px Special Elite'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
            ctx.fillText(label, x + 10, y + 13);
        };
        drawBar(54, bf.boss.hp / bf.boss.max, bf.boss.color, bf.boss.name);
        drawBar(100, bf.lord.hp / bf.lord.max, '#7fd6a0', `${bf.lord.name} (your lord)`);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff66b'; ctx.font = '20px Special Elite';
        let tip = bf.faith >= 0.25 ? 'Your faithful service steels their arm.' : bf.faith <= -0.25 ? 'Your betrayals have left them weak. The henchmen close in.' : 'The fight hangs in the balance. Help if you dare.';
        if (bf.allyCount > 0) tip += `  (${bf.allyCount} all${bf.allyCount > 1 ? 'ies' : 'y'} fighting for the house!)`;
        if (bf.infCount > 0) tip += `  (${bf.infCount} infiltrator${bf.infCount > 1 ? 's' : ''} loose \u2014 shoot them to save your lord.)`;
        ctx.fillText(tip, DESIGN_WIDTH / 2, 158);
        if (bf.phase === 'cutscene') {
            ctx.fillStyle = 'rgba(0,0,0,0.78)'; ctx.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
            ctx.textBaseline = 'middle';
            if (bf.outcome === 'win') {
                ctx.fillStyle = '#fff66b'; ctx.font = '52px Special Elite';
                ctx.fillText('THE HOUSE STANDS', DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2 - 40);
                ctx.fillStyle = '#e8d9b8'; ctx.font = '24px Special Elite';
                ctx.fillText(`${bf.lord.name} strikes ${bf.boss.name} down. You served well.`, DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2 + 30);
            } else {
                // Glamoured invading army (eye-candy) marching across the fallen house.
                if (bf.invaders) {
                    bf.invaders.forEach(v => {
                        ctx.save();
                        const sway = Math.sin(v.t * 4) * 10;
                        ctx.filter = `hue-rotate(${Math.round(v.hue + v.t * 40)}deg) saturate(1.7) brightness(1.3)`;
                        ctx.shadowColor = '#ffd27a'; ctx.shadowBlur = 26;
                        const w = 150 * v.scale, h = 200 * v.scale;
                        const drew = drawSheetCell(ctx, this.assets.enemies, v.cell, v.x - w / 2, v.y - h / 2 + sway, w, h);
                        if (!drew) { ctx.fillStyle = '#b23a5a'; ctx.fillRect(v.x - w / 2, v.y - h / 2 + sway, w, h); }
                        ctx.filter = 'none';
                        // sparkles
                        for (let k = 0; k < 4; k++) {
                            const a = v.t * 3 + k * 1.7;
                            ctx.fillStyle = k % 2 ? '#fff' : '#ffe27a';
                            ctx.globalAlpha = 0.5 + 0.5 * Math.sin(v.t * 6 + k);
                            ctx.fillRect(v.x + Math.cos(a) * w * 0.5, v.y + Math.sin(a) * h * 0.4 + sway, 5, 5);
                        }
                        ctx.globalAlpha = 1;
                        ctx.restore();
                    });
                }
                ctx.fillStyle = '#ff5a7a'; ctx.font = '52px Special Elite';
                ctx.fillText('THE HOUSE FALLS', DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2 - 40);
                ctx.fillStyle = '#e8d9b8'; ctx.font = '24px Special Elite';
                ctx.fillText('The infiltrators you let in throw open the gates. A glittering army pours through.', DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2 + 30);
                ctx.fillText('You slip away to the next century, as faithless familiars do.', DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2 + 64);
            }
        }
        ctx.textBaseline = 'alphabetic';
    }

    styleBeast(e) {
        // give a distinctive beast its matching firing pattern + themed bullet colour (true wyrms keep dragon-breath).
        const s = BEAST_COMBAT_STYLE[e.beastArchetype];
        if (s) { e.firePattern = s.pattern; e.bulletColor = s.color; }
    }

    fireEnemyBullets(enemy) {
        if (this.gameMode !== GAME_MODE.PLAYING) return;
        const px = this.player.x, py = this.player.y - 40;
        const ang = Math.atan2(py - enemy.y, px - enemy.x);
        const sp = enemy.bulletSpeed || 520;
        const color = enemy.bulletColor || '#ff4df0';
        const pattern = enemy.firePattern || 'aimed';
        const push = (a, s = sp) => this.enemyBullets.push(new EnemyBullet(enemy.x, enemy.y, Math.cos(a) * s, Math.sin(a) * s, color));
        if (pattern === 'fan') { for (let i = -2; i <= 2; i++) push(ang + i * 0.17); }
        else if (pattern === 'breath') { for (let i = -4; i <= 4; i++) push(ang + i * 0.11, sp * (0.8 + Math.random() * 0.5)); } // raking cone of dragon-breath
        else if (pattern === 'ring') { for (let i = 0; i < 10; i++) push((i / 10) * Math.PI * 2, sp * 0.82); }
        else if (pattern === 'spiral') { const base = (enemy._spiral = (enemy._spiral || 0) + 0.6); for (let i = 0; i < 3; i++) push(base + i * (Math.PI * 2 / 3)); }
        else if (pattern === 'outward') { const n = enemy.crawlNormal || { x: 0, y: -1 }; const base = Math.atan2(n.y, n.x); for (let i = -1; i <= 1; i++) push(base + i * 0.22, sp * 0.9); } // geemer: fixed arc along the rock normal
        else if (pattern === 'sweep') { const dir = (enemy.crawlDir >= 0) ? 0 : Math.PI; push(dir, sp); push(dir, sp * 0.78); } // ripper: flat horizontal volley
        else if (pattern === 'spray') { for (let i = -3; i <= 3; i++) push(ang + i * 0.16, sp * (0.7 + Math.random() * 0.5)); } // gorger: wide tooth-shotgun
        else if (pattern === 'lob') { for (let i = -1; i <= 1; i++) push(ang + i * 0.12, sp * 0.5); } // larva: slow acid cluster
        else if (pattern === 'globs') { for (let i = 0; i < 6; i++) push(ang + (i / 6) * Math.PI * 2, sp * 0.42); } // metroid/jelly: slow drifting globs
        else if (pattern === 'volley') { for (let i = -3; i <= 3; i++) push(ang + i * 0.13, sp * 0.95); } // polyp: many-stalk fan
        else if (pattern === 'cloud') { for (let i = 0; i < 8; i++) push((i / 8) * Math.PI * 2 + Math.random() * 0.3, sp * 0.34); } // spore: drifting puff
        else if (pattern === 'dash') { push(ang, sp * 1.7); push(ang, sp * 1.35); } // comet/voidhorse: fast streak
        else if (pattern === 'wave') { for (let i = -3; i <= 3; i++) push(ang + i * 0.18, sp * 0.6); } // aurora/leviathan: wide slow shimmer
        else if (pattern === 'boulder') { push(ang, sp * 0.55); } // colossus/behemoth: one heavy slow shot
        else if (pattern === 'bolt') { push(ang, sp * 1.5); push(ang + 0.08, sp * 1.4); push(ang - 0.08, sp * 1.4); } // skyram/storm: forked bolt
        else if (pattern === 'beam') { for (let i = 0; i < 8; i++) push(ang + (i / 8) * Math.PI * 2, sp * 1.1); } // prism/eye: radial refracted beams
        else if (pattern === 'firespread') { for (let i = -2; i <= 2; i++) push(ang + i * 0.2, sp * (0.8 + Math.random() * 0.4)); } // phoenix: fiery fan
        else if (pattern === 'pincer') { push(ang + 0.26); push(ang - 0.26); } // mandible: converging pincer
        else { push(ang); push(ang); } // 'aimed' twin tap toward the familiar
    }

    updateEnemyBullets(dt) {
        const px = this.player.x, py = this.player.y, headY = this.player.y - this.player.stretchHeight;
        const cx = this.camera.x, cy = this.camera.y, arr = this.enemyBullets;
        for (let i = 0; i < arr.length; i++) {
            const b = arr[i];
            b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
            if (b.life <= 0) continue;
            if (b.x < cx - 360 || b.x > cx + DESIGN_WIDTH + 360 || b.y < cy - 360 || b.y > cy + DESIGN_HEIGHT + 360) { b.life = 0; continue; }
            if (Math.hypot(b.x - px, b.y - py) < 44 || Math.hypot(b.x - px, b.y - headY) < 44
                || (Math.abs(b.x - px) < 40 && b.y > Math.min(py, headY) - 30 && b.y < py + 50)) {
                let dmg = 9;
                if (this.player.phaseTimer > 0) dmg = 0; // phased
                if (this.activePowerups.serpentScale) dmg = 0;
                else if (this.activePowerups.parasolHex) dmg *= 0.5;
                if (this.inventory.relics.mirrorCollar) dmg *= 0.65;
                if (dmg > 0) { this.health -= dmg; if (Math.random() < 0.5) this.playSfx('hiss', 0.42); this.addShake(6); this.spawnSparks(px, py - 20, '#ff5a6e', 9, 300); }
                b.life = 0;
            }
        }
        compactInPlace(this.enemyBullets, KEEP_LIVE);
    }

    drawEnemyBullets() {
        const ctx = this.ctx, arr = this.enemyBullets, camX = this.camera.x;
        const spinT = Date.now() / 400;
        for (let i = 0; i < arr.length; i++) {
            const b = arr[i];
            if (b.x < camX - 120 || b.x > camX + DESIGN_WIDTH + 120) continue;
            const shape = b._shape || (b._shape = shapeForColor(b.color));
            ctx.save();
            ctx.shadowColor = b.color; ctx.shadowBlur = 10;
            drawGlyphBullet(ctx, b.x, b.y, b.r, shape, b.color, (shape === 'rosette' || shape === 'star') ? spinT : 0);
            ctx.restore();
        }
    }

    drawBullets() {
        const lvl = (this.shot && this.shot.level) || 1;
        const shape = lvl >= 4 ? 'rosette' : lvl === 3 ? 'star' : lvl === 2 ? 'cross' : 'dart';
        const spinT = Date.now() / 300;
        this.bullets.forEach(b => {
            if (b.x < this.camera.x - 120 || b.x > this.camera.x + DESIGN_WIDTH + 120) return;
            this.ctx.save();
            this.ctx.fillStyle = b.color; this.ctx.strokeStyle = b.color; this.ctx.shadowColor = b.color; this.ctx.shadowBlur = 12;
            if (shape === 'dart') { this.ctx.beginPath(); this.ctx.ellipse(b.x, b.y, 16, 7, 0, 0, Math.PI * 2); this.ctx.fill(); }
            else drawGlyphBullet(this.ctx, b.x, b.y, 11, shape, b.color, (shape === 'star' || shape === 'rosette') ? spinT : 0);
            this.ctx.restore();
        });
    }

    drawOptions() {
        const sheet = this.assets.familiarForms;
        const ctx = this.ctx;
        this.familiarOptions.forEach((opt, i) => {
            ctx.save();
            const t = Date.now() / 600 + i * 2.1;
            // spectral halo composited beneath the spirit so it reads as a glowing familiar, not a flat disc
            ctx.globalAlpha = 0.42 + Math.sin(t * 2) * 0.12;
            const grad = ctx.createRadialGradient(opt.x, opt.y, 2, opt.x, opt.y, 30);
            grad.addColorStop(0, 'rgba(255, 226, 150, 0.9)');
            grad.addColorStop(1, 'rgba(255, 198, 88, 0)');
            ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(opt.x, opt.y, 30, 0, Math.PI * 2); ctx.fill();
            // the lesser familiar itself, blitted from the alt-forms sheet (a small ghostly cat-shape), gently bobbing
            ctx.globalAlpha = 0.95;
            const sz = 48 + Math.sin(t * 3) * 3;
            const cell = 1 + (i % 6);
            const drew = sheet && sheet.complete && sheet.naturalWidth ? drawSheetCell(ctx, sheet, cell, opt.x - sz / 2, opt.y - sz / 2 - Math.sin(t * 1.5) * 3, sz, sz, 4, 4) : false;
            if (!drew) {
                // fallback wisp with a cat-eye slit — still naturalistic, never a crude rectangle
                ctx.fillStyle = '#ffe7a8'; ctx.shadowColor = '#ffd27a'; ctx.shadowBlur = 12;
                ctx.beginPath(); ctx.arc(opt.x, opt.y, 11, 0, Math.PI * 2); ctx.fill();
                ctx.shadowBlur = 0; ctx.fillStyle = '#2a1d0a';
                ctx.beginPath(); ctx.ellipse(opt.x, opt.y, 2.4, 7, 0, 0, Math.PI * 2); ctx.fill();
            }
            ctx.restore();
        });
    }

    drawShotDrops() {
        this.shotDrops.forEach(d => {
            if (!isNearCamera(d, this.camera)) return;
            const yy = d.y + Math.sin(d.bob * 3) * 6;
            this.ctx.save();
            this.ctx.fillStyle = d.color; this.ctx.shadowColor = d.color; this.ctx.shadowBlur = 14;
            this.ctx.fillRect(d.x - 18, yy - 18, 36, 36);
            this.ctx.fillStyle = '#1a1018'; this.ctx.font = 'bold 24px Special Elite'; this.ctx.textAlign = 'center'; this.ctx.textBaseline = 'middle';
            this.ctx.fillText(d.glyph, d.x, yy + 1);
            this.ctx.restore();
        });
        this.ctx.textBaseline = 'alphabetic';
    }

    drawSpies() {
        this.spies.forEach(s => {
            if ((s.taken && s.gone) || (s.gone && s.flee <= 0) || !isNearCamera(s, this.camera, 700)) return;
            const yy = s.y + Math.sin(s.timer * 2) * 4 - (s.flee > 0 ? (0.8 - s.flee) * 120 : 0);
            this.ctx.save();
            if (s.flee > 0) this.ctx.globalAlpha = Math.max(0, s.flee / 0.8);
            const spySheet = this.assets.fxSpy;
            if (spySheet && spySheet.width) {
                // Pillow emissary: RIVAL (hooded, offering glowing silver) or LOYALIST (robed, oath-candle).
                const sfw = spySheet.width / 2, sfh = spySheet.height, col = s.side === 'loyalist' ? 1 : 0;
                const dh = 204, dw = dh * (sfw / sfh);
                try { this.ctx.drawImage(spySheet, col * sfw, 0, sfw, sfh, s.x - dw / 2, (yy + 70) - dh, dw, dh); } catch (e) { }
            } else {
                this.ctx.translate(s.x, yy);
                this.ctx.fillStyle = '#23202a';
                this.ctx.beginPath(); this.ctx.moveTo(-40, 70); this.ctx.lineTo(0, -86); this.ctx.lineTo(40, 70); this.ctx.closePath(); this.ctx.fill();
                this.ctx.fillStyle = '#0d0b10';
                this.ctx.beginPath(); this.ctx.arc(0, -70, 22, 0, Math.PI * 2); this.ctx.fill();
                this.ctx.fillStyle = '#d8c98a'; this.ctx.fillRect(-7, -74, 14, 4);
            }
            this.ctx.restore();
            this.ctx.fillStyle = s.side === 'loyalist' ? '#9fe9bd' : '#d8c98a'; this.ctx.font = '15px Special Elite'; this.ctx.textAlign = 'center';
            this.ctx.fillText(s.side === 'loyalist' ? 'Loyalist' : 'Rival', s.x, yy + 92);
        });
        if (this.nearbySpy) {
            const s = this.nearbySpy;
            const msg = s.side === 'loyalist'
                ? 'B: reswear your oath (turn loyal again)   \u2022   or shoot to refuse'
                : 'B: take the rival\u2019s silver (turn traitor)   \u2022   or shoot to refuse';
            this.ctx.save();
            this.ctx.fillStyle = 'rgba(0,0,0,0.72)'; this.ctx.fillRect(s.x - 280, s.y - 208, 560, 50);
            this.ctx.fillStyle = s.side === 'loyalist' ? '#74ff9d' : '#fff66b'; this.ctx.font = '17px Special Elite'; this.ctx.textAlign = 'center';
            this.ctx.fillText(msg, s.x, s.y - 178);
            this.ctx.restore();
        }
        if (this.nearbyInfiltratorTarget) {
            const e = this.nearbyInfiltratorTarget;
            const traitor = this.isTraitor();
            const msg = traitor ? 'B: open a portal, let it in (infiltrator)   \u2022   or shoot it'
                : 'B: rally it as an ally (green hearts)   \u2022   do NOT shoot allies later';
            this.ctx.save();
            this.ctx.fillStyle = 'rgba(0,0,0,0.72)'; this.ctx.fillRect(e.x - 280, e.y - 220, 560, 50);
            this.ctx.fillStyle = traitor ? '#ff8aa0' : '#74ff9d'; this.ctx.font = '17px Special Elite'; this.ctx.textAlign = 'center';
            this.ctx.fillText(msg, e.x, e.y - 190);
            this.ctx.restore();
        }
    }

    spawnLesserBeasts(depthN, heightN) {
        // The mid-size tier: ~0.85-1.0 scale (roughly half-to-three-quarters of the great minibosses), HP/score between
        // fodder and titans, distinct vector archetypes + matching attacks. EQUAL counts in the depths and the heights,
        // spread across both the manor column and the long road so neither region feels sparse.
        const seed = this.getCurrentEraSeed();
        const rng = (salt, min, max) => seededRange(seed, `lesser:${salt}`, min, max);
        const W = MANOR_INTERIOR_WIDTH, roadStart = MANOR_INTERIOR_WIDTH, roadW = WORLD_WIDTH - MANOR_INTERIOR_WIDTH;
        const mk = (name, arch, x, y, behavior, tint) => {
            const e = new Enemy(Math.round(x), Math.round(y), name, behavior, 11 + this.eraIndex * 2, 8, {
                scale: 0.86 + rng(`s:${name}:${Math.round(x)}`, 0, 0.12), tint, dmg: 13 + this.eraIndex, score: 3200,
                kind: 'deadly', shooter: true, fireInterval: 1.5 + rng(`fi:${name}:${Math.round(x)}`, 0, 0.8)
            });
            e.beastArchetype = arch; e.dragonSprite = false; this.styleBeast(e);
            e.miniboss = true; e.lesserBeast = true; e.maxHp = e.hp;
            this.entities.push(e);
            if (seededRange(seed, `llair:${name}:${Math.round(x)}`, 0, 1) > 0.6) this.addMinibossLair(Math.round(x), Math.round(y), y > 800 ? 'crypt' : 'sky', `lb:${name}:${Math.round(x)}:${Math.round(y)}`);
        };
        for (let i = 0; i < depthN; i++) {
            const d = MIDBEAST_DECK.deep[Math.floor(rng(`dpick:${i}`, 0, MIDBEAST_DECK.deep.length - 0.001))];
            const onRoad = (i % 2 === 1);
            const x = onRoad ? roadStart + rng(`dx:${i}`, 2200, roadW - 2200) : rng(`dmx:${i}`, 2200, W - 2200);
            mk(d.name, d.arch, x, rng(`dy:${i}`, 2000, 4200), 'drift', '#5f7a64');
        }
        const bandY = [-980, -2100, -3600];
        for (let i = 0; i < heightN; i++) {
            const s = MIDBEAST_DECK.sky[Math.floor(rng(`spick:${i}`, 0, MIDBEAST_DECK.sky.length - 0.001))];
            const onRoad = (i % 2 === 1);
            const x = onRoad ? roadStart + rng(`sx:${i}`, 2200, roadW - 2200) : rng(`smx:${i}`, 2200, W - 2200);
            mk(s.name, s.arch, x, bandY[i % 3] + rng(`sy:${i}`, -220, 220), 'swoop', '#b6a6d6');
        }
    }

    recordBossGrudge(kind, x, y) {
        // A boss's disguise-avatar has been swatted: tally it and remember the NAMED REGION of the deed (deduped, capped).
        if (!kind) return;
        if (!this.bossGrudges) this.bossGrudges = {};
        const g = this.bossGrudges[kind] || (this.bossGrudges[kind] = { kills: 0, places: [], hinted: false });
        g.kills += 1;
        const place = this.regionLabelAt(x, y);
        if (place && !g.places.includes(place)) { g.places.push(place); if (g.places.length > 5) g.places.shift(); }
        if (!g.hinted) { g.hinted = true; this.flashMessage('The husk bursts to nothing \u2014 yet somewhere far grander, something marks the insult, and the very place of it.'); }
    }

    bossGrudgeTaunt(kind) {
        // Build an obsessive, archaic chap-book grievance referencing a remembered place + the running tally. Returns
        // null if the cat never swatted this boss's avatars (no grudge yet). Heavily combinatorial for variety.
        const g = this.bossGrudges && this.bossGrudges[kind];
        if (!g || g.kills <= 0) return null;
        const place = g.places.length ? g.places[Math.floor(Math.random() * g.places.length)] : 'some nameless corner of this house';
        const pick = arr => arr[Math.floor(Math.random() * arr.length)];
        const open = [
            'Oh-ho! Thou again.',
            'Hark \u2014 I know that gait, that insolent tail!',
            'So! The kitchen-cat is come to court, bold as brass.',
            'Stay! I have an account with thee, whiskers, long overdue.',
            'Ye! Aye, YE \u2014 do not feign so innocent a face!',
            'Mark me well, thou four-legged affront \u2014',
            'By bell and by bone, \u2019tis thee, the very plague of me!',
            'Well met, said the spider to the fly. Thou rememberest not? I do.'
        ];
        const core = [
            'For \u2019twas at {place} that ye fell upon my lesser shape and swatted it like a moth about a lantern,',
            'For at {place} ye made common sport of me, batting my poor guise to and fro as a child bats a shuttlecock,',
            'For ye set upon me at {place} and dispatched my humble avatar with one idle paw, not so much as breaking thy stride,',
            'For at {place} ye trod my borrowed form into the flags as one treads a black-beetle, and went whistling after,',
            'For at {place} ye unmade my disguise with a careless flick, as offhand as a butcher\u2019s boy at his block,',
            'For at {place} ye cuffed me into the dust and then licked thy paw, as though I were no more than spilt cream,'
        ];
        let cc;
        if (g.kills === 1) cc = 'Once \u2014 ONCE \u2014 and once is a wound that will not close.';
        else if (g.kills <= 3) cc = `and not the once, neither, but ${g.kills} times o\u2019er hast thou served me so.`;
        else if (g.kills <= 6) cc = `aye, ${g.kills} times all told \u2014 I have kept the tally, scratched upon the dark where none might rub it out.`;
        else cc = `${g.kills} times! Past all decent reckoning \u2014 I have grown grey, sir, with the very counting of it.`;
        const tail = [
            'I have turned the shame of it over o\u2019 nights, as a miser turns his last coin, and found no sleep in the turning.',
            'A creature remembers, sirrah, as the whipped hound remembers the boot \u2014 and waits, and waits, and is patient as the grave.',
            'Think ye a thing forgets? Nay. I have nursed this grudge in the dark until it cut its own teeth.',
            'And now thou art come to MY house and MY hour, and I shall have the whole of the debt, with interest most cruel.',
            'Laugh whilst thou canst; the ledger of insults is balanced here, this night, and balanced in full.',
            'I have rehearsed this meeting ten thousand times in the black, and in not one of them, cat, dost thou walk away.',
            'So purr thy last pretty purr \u2014 the reckoning is come round at last, as reckonings have a way of doing.'
        ];
        return `${pick(open)} ${pick(core).replace('{place}', place)} ${cc} ${pick(tail)}`;
    }

    bossNoGrudgeLine(kind) {
        // A wounded, indignant opener for a boss the cat NEVER swatted: it is insulted to have been ignored \u2014 it
        // scattered disguise-avatars expressly to be feared, and the cat breezed past every one. Combinatorial variety.
        const pick = a => a[Math.floor(Math.random() * a.length)];
        const open = [
            'Thou dost not know me. I see it plain \u2014 not one flicker of recollection in those insolent whiskers.',
            'We have never met, sayeth thy blank and careless stare. And whose doing is THAT, pray?',
            'So \u2014 a stranger, thou reckonest me? After all my pains?',
            'No flicker? No dawning dread? Nothing at all? I might have known.',
            'Thou breezest into my very lair without so much as a shiver. The EFFRONTERY.'
        ];
        const middle = [
            'I sent a dozen lesser shapes abroad through this house that thou might learn to dread the name \u2014 and thou walkedst PAST them, every one, as a lord walks past a beggar.',
            'I scattered my guises the length of the place like calling-cards, and not once didst thou trouble to swat a single one.',
            'I left pieces of myself fairly in thy path \u2014 glowing, gnashing, all but BEGGING to be noticed \u2014 and thou steppedst over them whistling.',
            'I haunted thy road in a hundred small and patient forms, and earned for it not one swipe of thy idle paw.'
        ];
        const close = [
            'The insult of indifference, sir, is the cruellest cut of all \u2014 and I mean to correct thy education this very hour.',
            'Well! Thou shalt remember me NOW, and at considerable length.',
            'A pity. We might have been famous enemies; instead thou shalt simply be a brief one.',
            'No matter. What was not earned by terror shall now be taught by it.'
        ];
        return `${pick(open)} ${pick(middle)} ${pick(close)}`;
    }

    bossDefeatCoda(kind) {
        // The defeat-moment coda reflects the grudge: if the cat had wronged this boss\u2019s surface disguises, the
        // long-nursed reckoning dies uncollected in the cat\u2019s favour; if the cat never noticed it, it falls as
        // unremembered as it lived. Combinatorial, in the same chap-book register as the awaken taunts.
        const g = this.bossGrudges && this.bossGrudges[kind];
        const pick = a => a[Math.floor(Math.random() * a.length)];
        if (g && g.kills > 0) {
            const tallied = g.kills === 1 ? 'the single insult it had nursed so long' : `all ${g.kills} insults it had tallied in the dark`;
            return '  ' + pick([
                `The grudge it carried \u2014 ${tallied} \u2014 goes with it into the quiet, the reckoning balanced at last in the cat\u2019s favour and never the boss\u2019s.`,
                `So much rehearsal in the black, so many vows of cruel interest, and ${tallied} settles to nothing: the debt-collector, not the debtor, is undone.`,
                `It falls still reciting the ledger; ${tallied} dissolves with it, uncollected, and the cat is owed nothing it ever meant to pay.`,
                `Ten thousand rehearsed endings, and not one of them this: the long account closes, ${tallied} written clean off, the cat strolling free of it.`
            ]);
        }
        return '  ' + pick([
            'It never did make the cat afraid, and now it never shall \u2014 down it goes, as unremembered in its fall as it was in life.',
            'A stranger it came and a stranger it falls; the cat will not recall the face, having barely troubled to learn it.',
            'It wanted, above all else, to be REMEMBERED. It must settle, like so many before it, for merely being gone.',
            'No grudge, no reckoning, no famous enmity \u2014 only a brief acquaintance, ended here, unmourned and unfiled.'
        ]);
    }
    spawnSignatureGuardians() {
        // Eight guaranteed, era-named bosses (one deep + one sky per era): authored signatureBoss FSM encounters with a
        // leash, telegraphed wind-ups, signature attacks, comic lines, and GRUDGES against the cat for swatting their
        // surface-band disguise-avatars. HP bars + guaranteed loot come from the miniboss death path.
        const e = this.eraIndex;
        const mkBoss = (cfg, x, y, tint) => {
            const b = new Enemy(x, y, cfg.name, 'signatureBoss', 22 + e * 5, 7, { scale: cfg.kind === 'gargoyle' ? 1.25 : 1.12, tint, dmg: 15 + e, score: 6000 + e * 1600, kind: 'mythic', bulletColor: cfg.col, bulletSpeed: cfg.pattern === 'bolt' ? 640 : 520 });
            b.miniboss = true; b.maxHp = b.hp;
            b.bossKind = cfg.kind; b.bossMove = cfg.move; b.bossPattern = cfg.pattern; b.telegraph = cfg.tel;
            b.dormantStart = !!cfg.dormant; b.awakenLine = cfg.awaken; b.defeatLine = cfg.defeat;
            this.entities.push(b);
        };
        mkBoss(BOSS_PERSONAS_DEEP[e] || BOSS_PERSONAS_DEEP[0], 5240, 3500, '#5a3a2a');
        mkBoss(BOSS_PERSONAS_SKY[e] || BOSS_PERSONAS_SKY[0], 3900, -2700, '#6a7a9a');
    }

    spawnBossAvatars() {
        // The era's two signature bosses also walk the surface bands wearing weak DISGUISE-AVATARS: ordinary-seeming
        // minor creatures (one or two swats to fell) marked only by a faint luminescence \u2014 glowing eyes + bared teeth \u2014
        // hinting at the greater thing within. Each kill is remembered (count + the region-name of the deed) as the
        // matching boss's grudge, which it hurls back at the cat, in archaic chap-book griping, during its lair fight.
        const e = this.eraIndex;
        const seed = this.getCurrentEraSeed();
        const rng = (salt, a, b) => seededRange(seed, `avatar:${salt}`, a, b);
        const W = MANOR_INTERIOR_WIDTH, roadStart = MANOR_INTERIOR_WIDTH, roadW = WORLD_WIDTH - MANOR_INTERIOR_WIDTH;
        const sky = BOSS_PERSONAS_SKY[e] || BOSS_PERSONAS_SKY[0];
        const deep = BOSS_PERSONAS_DEEP[e] || BOSS_PERSONAS_DEEP[0];
        const mk = (persona, behavior, x, y) => {
            const a = new Enemy(Math.round(x), Math.round(y), persona.avatarName, behavior, 1 + (e > 1 ? 1 : 0), 7,
                { scale: 0.74 + rng(`s:${persona.kind}:${Math.round(x)}`, 0, 0.16), dmg: 8 + e, score: 220, kind: 'horror', tint: persona.col });
            a.avatarOf = persona.kind; a.avatarGlow = persona.tel;
            this.entities.push(a);
        };
        const N = 4 + e;
        for (let i = 0; i < N; i++) {
            const sx = (i % 2 === 0) ? rng(`smx:${i}`, 1400, W - 1400) : roadStart + rng(`srx:${i}`, 1800, roadW - 1800);
            mk(sky, ['flutter', 'hover', 'sine'][i % 3], sx, rng(`sy:${i}`, -680, 120));
            const dx = (i % 2 === 0) ? rng(`dmx:${i}`, 1400, W - 1400) : roadStart + rng(`drx:${i}`, 1800, roadW - 1800);
            mk(deep, (i % 2 ? 'crawl' : 'crawler'), dx, rng(`dy:${i}`, 560, 900));
        }
    }

    spawnMenagerie() {
        // Several dozen casual shmup creatures scattered (deterministically) through the manor and the long road.
        // They move parametrically (no collision), so they never clip through floors; the cat fights them with
        // claw/spells today and with the shmup shot once Tier 3.2 lands. Distance culling keeps this cheap.
        const seed = hashSeed(`menagerie:${this.eraIndex}`);
        const pick = (salt, n) => Math.floor(seededRange(seed, salt, 0, n - 0.0001));
        for (let i = 0; i < 40; i++) {
            const def = CASUAL_ENEMIES[pick(`m:${i}:type`, CASUAL_ENEMIES.length)];
            const x = 760 + Math.round(seededRange(seed, `m:${i}:x`, 0, MANOR_INTERIOR_WIDTH - 1500));
            let y;
            if (def.fly) {
                const band = pick(`m:${i}:band`, 3);
                y = band === 0 ? 320 + Math.round(seededRange(seed, `m:${i}:y0`, -150, 240))
                    : band === 1 ? -1100 + Math.round(seededRange(seed, `m:${i}:y1`, -280, 280))
                        : 1760 + Math.round(seededRange(seed, `m:${i}:y2`, -220, 700));
            } else {
                const band = pick(`m:${i}:gb`, 3);
                y = band === 0 ? 868 : band === 1 ? 1300 : 2320;
            }
            this.entities.push(new Enemy(x, y, def.name, def.behavior, def.hp, def.cell, { scale: def.scale, tint: def.tint, dmg: def.dmg, score: def.score, kind: def.kind }));
        }
        for (let i = 0; i < 18; i++) {
            const def = CASUAL_ENEMIES[pick(`e:${i}:type`, CASUAL_ENEMIES.length)];
            const x = MANOR_INTERIOR_WIDTH + 1400 + Math.round(seededRange(seed, `e:${i}:x`, 0, EXTERIOR_WORLD_WIDTH - 3000));
            const y = def.fly ? 560 + Math.round(seededRange(seed, `e:${i}:y`, -280, 240)) : 868;
            this.entities.push(new Enemy(x, y, def.name, def.behavior, def.hp, def.cell, { scale: def.scale, tint: def.tint, dmg: def.dmg, score: def.score, kind: def.kind }));
        }
        // Deep-crypt-only horrors (only down below, Pitfall-II energy), re-themed per era, spread the long way down.
        const deepPrefix = ERA_DEEP_PREFIX[this.eraIndex] || 'crypt';
        for (let i = 0; i < 32; i++) {
            const def = DEEP_CREATURES[pick(`d:${i}:type`, DEEP_CREATURES.length)];
            const x = 900 + Math.round(seededRange(seed, `d:${i}:x`, 0, MANOR_INTERIOR_WIDTH - 1800));
            const y = 1700 + Math.round(seededRange(seed, `d:${i}:y`, 0, DEEP_FLOOR_Y - 1850));
            this.entities.push(new Enemy(x, y, `${deepPrefix} ${def.name}`, def.behavior, def.hp, def.cell, { scale: def.scale, tint: def.tint, dmg: def.dmg, score: def.score, kind: def.kind }));
        }
        // Sky-only fliers (only up high), re-themed per era, spread the long way up.
        const skyPrefix = ERA_SKY_PREFIX[this.eraIndex] || 'belfry';
        for (let i = 0; i < 28; i++) {
            const def = SKY_CREATURES[pick(`s:${i}:type`, SKY_CREATURES.length)];
            const x = 900 + Math.round(seededRange(seed, `s:${i}:x`, 0, MANOR_INTERIOR_WIDTH - 1800));
            const y = -700 - Math.round(seededRange(seed, `s:${i}:y`, 0, 4000));
            this.entities.push(new Enemy(x, y, `${skyPrefix} ${def.name}`, def.behavior, def.hp, def.cell, { scale: def.scale, tint: def.tint, dmg: def.dmg, score: def.score, kind: def.kind }));
        }
    }

    spawnPowerup(x, y, deckOffset = 0) {
        const index = (this.eraIndex * 7 + deckOffset + this.powerupSerial) % POWERUP_DECK.length;
        this.powerupSerial++;
        this.pickups.push(new Pickup(x, y, 'powerup', POWERUP_DECK[index].label, null, POWERUP_DECK[index]));
    }

    spawnDisjointVaults() {
        // Seal each disjoint vault mouth with a smashable brick and stock its prize. Upper vaults crack from below
        // (up-swipe through the ceiling); lower lava-deep vaults crack from above (down-swipe floor-bomb). The crawl
        // corridor platforms are already built into the level; here we plug the mouth and lay the reward.
        const vaults = (this.level && this.level.disjointVaults) || [];
        vaults.forEach((v, i) => {
            const upper = v.kind === 'upper';
            const seal = new HiddenTerrainBlock({
                x: v.mouthX - 70, y: v.mouthY - 110, w: 140, h: 124,
                type: 'vault', label: upper ? 'mortared firmament vault-seal' : 'mortared lava-deep vault-seal',
                region: upper ? 'sky' : 'crypt', hp: 5, serial: 900 + i, eraIndex: this.eraIndex,
                message: upper ? 'The firmament vault-seal shatters; cold star-air spills from a room that should not be here.'
                    : 'The lava-deep vault-seal caves in; heat and old gold breathe up from the dark below.'
            });
            seal.vaultKind = v.kind;
            this.hiddenBlocks.push(seal);
            // The prize on the reward ledge: a powerup plus a stout score cache; the boon fires when the seal breaks.
            this.spawnPowerup(v.x, v.y - 34, 200 + i * 3 + this.eraIndex * 5);
            this.pickups.push(new Pickup(v.x + 90, v.y - 34, upper ? 'heart' : 'relic', upper ? 'Firmament Black Heart' : 'Deep-Vault Cache'));
        });
    }

    applyVaultBoon(kind, x, y) {
        // Impressive, reason-to-go ramifications. UPPER firmament vaults make the cat itself mightier; LOWER
        // lava-deep vaults bank estate prosperity and arcane standing that swing the era's climax.
        if (kind === 'empyrean') {
            this.inventory.relics.empyreanSigil = true; this._libMarkSeen('Empyrean Sigil');   // a LASTING grace that follows the cat through every era
            this.maxHealth = Math.min(240, (this.maxHealth || 100) + 40);
            this.health = this.maxHealth;
            if (this.shot) this.shot.rate = Math.min(this.shot.rate, 0.13); // the high air quickens the cat's strikes (idempotent floor)
            while (this.familiarOptions.length < 3) this.familiarOptions.push({ angle: Math.random() * Math.PI * 2, x: this.player.x, y: this.player.y });
            this.awardScore(45000, x, y - 90, 'EMPYREAN SIGIL', true, 'faithful');
            this.showDialogue('From the false roof of the world you take the EMPYREAN SIGIL \u2014 a sunwise sigil of beaten gold the height-meter refuses to admit exists. Its blessing settles permanently on the cat: shots fly swifter and bite deeper, and the soul holds more \u2014 a grace that follows you through every era to come.', 6400);
            this.playSfx('eraClear', 0.85);
            return;
        }
        if (kind === 'abyss') {
            this.inventory.relics.abyssCrown = true; this._libMarkSeen('Abyss Crown');          // a LASTING power that follows the cat through every era
            this.maxHealth = Math.min(240, (this.maxHealth || 100) + 40);
            this.health = this.maxHealth;
            while (this.familiarOptions.length < 3) this.familiarOptions.push({ angle: Math.random() * Math.PI * 2, x: this.player.x, y: this.player.y });
            this.awardScore(45000, x, y - 90, 'ABYSS CROWN', true, 'faithful');
            this.showDialogue('From the false bottom of the world you lift the ABYSS CROWN \u2014 a black-iron diadem the depth-meter refuses to admit exists. Its weight settles permanently on the cat: shots bite far deeper and the soul holds more, and it follows you through every era to come.', 6400);
            this.playSfx('eraClear', 0.85);
            return;
        }
        if (kind === 'quintessence') {
            this.hiddenSpellFound = true;                                  // unlocks the hidden fifth art for the rest of this run
            this.selectedSpell = MAGIC_SPELLS.length - 1;                  // hand the new art straight to the cat
            this.mana = this.maxMana || 100;
            this.awardScore(60000, x, y - 90, 'QUINTESSENCE', true, 'faithful');
            this.showDialogue('Sealed past the false firmament you find a mote of pure QUINTESSENCE \u2014 the fifth essence the old schoolmen swore was incorruptible. It melts into your paws and a fifth arcane art wakes there: a single radiant pulse that scours hostile glyphs from the air and calcines every horror at once. (Q/E to select it \u2022 K/Z to cast.)', 6600);
            this.playSfx('eraClear', 0.85);
            return;
        }
        if (kind === 'upper') {
            this.maxHealth = Math.min(180, (this.maxHealth || 100) + 20); // a lasting vigour for the run
            this.health = this.maxHealth;
            if (this.familiarOptions.length < 3) this.familiarOptions.push({ angle: Math.random() * Math.PI * 2, x: this.player.x, y: this.player.y });
            this.awardScore(8000, x, y - 90, 'FIRMAMENT TRIBUTE', true, 'faithful');
            this.showDialogue('A firmament vault opens: star-cold vigour settles into the cat (max health up) and a lesser spirit-familiar pledges to your shots. The high air keeps its bargains.', 5200);
        } else {
            this.applyLoyaltyShift({ prosperity: 10, light: 4, harvest: 4 }, x, y - 120, 'DEEP TRIBUTE');
            this.concernScore.arcane += 6;
            this.awardScore(10000, x, y - 90, 'DEEP-VAULT HOARD', true, 'faithful');
            this.showDialogue('A lava-deep vault opens: old estate gold and bound arcane oaths flood the ledgers (prosperity & Arcane Service surge). The house will fight its siege the richer for your delving.', 5200);
        }
        this.playSfx('eraClear', 0.7);
    }

    spawnHiddenTerrainBlocks() {
        const seed = this.getCurrentEraSeed();
        const jitter = (index, axis, amount) => Math.round(seededRange(seed, `secret:${index}:${axis}`, -amount, amount));
        const secretDefs = [
            { x: 760, y: 604, w: 128, h: 92, type: 'powerup', label: 'cracked pantry plaster', region: 'manor', hp: 2, deckOffset: 7, message: 'A false pantry wall crumbles. A stolen arcade relic rolls out, covered in flour and malice.' },
            { x: 1742, y: 294, w: 132, h: 106, type: 'passage', label: 'sooty chimney brick', region: 'rooftop', hp: 3, targetX: 990, targetY: -520, passageLabel: 'scratch-open chimney flue', message: 'Behind the sooty brickwork, a claw-made flue climbs toward the chapel roof.' },
            { x: 2820, y: 616, w: 122, h: 94, type: 'powerup', label: 'hollow stair stone', region: 'manor', hp: 2, deckOffset: 11, message: 'The stair stone gives way with a scandalised cough. Something useful was hidden underneath.' },
            { x: 3480, y: -1580, w: 150, h: 96, type: 'passage', label: 'moon-cracked witch lintel', region: 'sky', hp: 4, targetX: 5220, targetY: 2188, passageLabel: 'moon lintel drop', message: 'The witch lintel breaks into a secret drop toward the crypt roots.' },
            { x: 4668, y: 1428, w: 148, h: 104, type: 'powerup', label: 'weeping cellar mortar', region: 'cellar', hp: 3, deckOffset: 14, message: 'The cellar mortar sobs apart. A forbidden household boon blinks in the dust.' },
            { x: 5750, y: 2094, w: 170, h: 108, type: 'passage', label: 'crypt cat-door slab', region: 'crypt', hp: 4, targetX: 4040, targetY: 472, passageLabel: 'cat-door crypt return', message: 'A crypt slab snaps open into a cat-sized return route, which is frankly overdue.' },
            { x: MANOR_INTERIOR_WIDTH + 2720, y: 846, w: 150, h: 94, type: 'powerup', label: 'road-spirit milestone', region: 'exterior', hp: 3, deckOffset: 5, message: 'The milestone cracks and pays its toll in power. Old roads respect practical violence.' },
            { x: MANOR_INTERIOR_WIDTH + 18480, y: 700, w: 160, h: 100, type: 'passage', label: 'market culvert stones', region: 'town', hp: 4, targetX: MANOR_INTERIOR_WIDTH + 24560, targetY: 710, passageLabel: 'market culvert crawl', message: 'A market culvert opens, bypassing several suspiciously expensive streets.' },
            { x: MANOR_INTERIOR_WIDTH + 43520, y: 770, w: 168, h: 96, type: 'powerup', label: 'thorn-choked field wall', region: 'countryside', hp: 4, deckOffset: 19, message: 'The field wall sheds thorns and a secret treasure. The hedges pretend not to notice.' },
            // --- Deep crypt: medieval tales & gothic, scratched into the dark below the walking zone ---
            { x: 1180, y: 1880, w: 132, h: 96, type: 'lore', label: 'fox-scratched mortar', region: 'crypt', hp: 3, message: 'Scratched in the crypt mortar: a fox-shaped confession. Reynard pleads guilty on all counts and appeals anyway.' },
            { x: 4200, y: 2360, w: 134, h: 98, type: 'lore', label: 'notched green axe-mark', region: 'crypt', hp: 3, message: 'A green smear and a notched axe-mark. Someone kept a New Year\u2019s beheading-bargain here \u2014 badly, but honourably.' },
            { x: 9400, y: 2920, w: 130, h: 96, type: 'lore', label: 'morality-play playbill', region: 'crypt', hp: 3, message: 'A morality-play playbill, peeling: Everyman has but one appointment, and he is, regrettably, keeping it.' },
            { x: 15600, y: 3380, w: 136, h: 100, type: 'lore', label: 'ploughman\u2019s vision stone', region: 'crypt', hp: 4, message: 'A ploughman\u2019s scratched vision \u2014 a fair field full of folk, most of them complaining about the rent.' },
            { x: 22800, y: 2580, w: 134, h: 98, type: 'lore', label: 'hasty contract slab', region: 'crypt', hp: 4, message: 'A contract signed in haste and pressed into the stone. The small print, on inspection, has small teeth.' },
            { x: 30100, y: 3680, w: 138, h: 100, type: 'lore', label: 'low cellar arch', region: 'crypt', hp: 4, message: 'Carved over a low arch: abandon all, etc. The household insists this is merely the better wine cellar.' },
            { x: 38600, y: 2240, w: 132, h: 96, type: 'lore', label: 'labelled despond patch', region: 'crypt', hp: 3, message: 'A patch of floor helpfully labelled the Slough of Despond. The pilgrim before you left muddy and improved.' },
            { x: 47300, y: 3120, w: 140, h: 102, type: 'lore', label: 'abandoned workbench', region: 'crypt', hp: 4, message: 'A workbench of far better intentions than parts. Something was assembled here, regretted, and left in a hurry.' },
            { x: 56200, y: 2760, w: 138, h: 100, type: 'lore', label: 'stacked earth-boxes', region: 'crypt', hp: 4, message: 'Six boxes of foreign earth, stacked and patient. Whatever you do, do not sign for them.' },
            { x: 64900, y: 3520, w: 134, h: 98, type: 'lore', label: 'mariner\u2019s guilt-relief', region: 'crypt', hp: 3, message: 'An albatross-shaped guilt carved here, worn smooth where some sailor kept touching it for luck he\u2019d forfeited.' },
            { x: 71400, y: 2300, w: 150, h: 104, type: 'powerup', label: 'reliquary false floor', region: 'crypt', hp: 4, deckOffset: 12, message: 'A reliquary\u2019s false floor tips open. A forbidden boon was hidden with the saint\u2019s spare elbow.' },
            // --- Bedrock band: the deep floor, no longer bland ---
            { x: 6200, y: 4496, w: 132, h: 96, type: 'lore', label: 'thimble grave in bedrock', region: 'crypt', hp: 3, message: 'A thimble-sized grave set in the bedrock, marked TOM. The occupant, the chapbooks insist, got better.' },
            { x: 19800, y: 4500, w: 134, h: 98, type: 'lore', label: 'giant-tally on bedrock', region: 'crypt', hp: 3, message: 'A tally of giants chalked on the bedrock, each one crossed out by a small and extremely confident hand.' },
            { x: 34500, y: 4498, w: 136, h: 98, type: 'lore', label: 'bell rung into stone', region: 'crypt', hp: 3, message: 'A faint bell rung into the bedrock still whispers turn again. A cat left one pawprint and excellent career advice.' },
            { x: 52000, y: 4500, w: 140, h: 100, type: 'lore', label: 'fossil-arch in bedrock', region: 'crypt', hp: 4, message: 'A fossil arch in the bedrock: a leviathan that swallowed a prophet, then a whole moral lesson, then this floor.' },
            { x: 68400, y: 4496, w: 150, h: 102, type: 'powerup', label: 'bedrock strongbox', region: 'crypt', hp: 4, deckOffset: 3, message: 'A strongbox set into the bedrock springs. The deep keeps better accounts than the steward.' },
            // --- High sky: chapbook prophecy, fairy tale, and the Chesterton age, aloft above the walking zone ---
            { x: 2600, y: -1180, w: 132, h: 96, type: 'lore', label: 'spire weather-prophecy', region: 'sky', hp: 3, message: 'A weather-prophecy nailed to the spire, in Mother Shipton\u2019s hand: the world ends shortly after it conspicuously doesn\u2019t.' },
            { x: 8800, y: -1940, w: 134, h: 98, type: 'lore', label: 'traveller\u2019s tall-tale carving', region: 'sky', hp: 3, message: 'A traveller\u2019s tall tale carved aloft \u2014 men with their faces in their chests \u2014 lovingly, and entirely falsely, preserved.' },
            { x: 16400, y: -2620, w: 132, h: 96, type: 'lore', label: 'split-arrow in the rafter', region: 'sky', hp: 3, message: 'An outlaw\u2019s arrow split another arrow up here. The greenwood, as ever, keeps meticulous accounts.' },
            { x: 24900, y: -1500, w: 136, h: 100, type: 'lore', label: 'small door, large key', region: 'sky', hp: 4, message: 'A small door, a large key, and the wrong proportions for both. A grin lingers in the air without its cat.' },
            { x: 33600, y: -3260, w: 134, h: 98, type: 'lore', label: 'cloud-wall of tiny ropes', region: 'sky', hp: 4, message: 'Tiny ropes and tinier grievances pinned to the cloud-wall: a large man was staked down here for the crime of size.' },
            { x: 43100, y: -2080, w: 138, h: 100, type: 'lore', label: 'anarchists\u2019 ledge council', region: 'sky', hp: 4, message: 'A council of anarchists met on this ledge. Every single one of them, it emerged, was secretly a policeman.' },
            { x: 53800, y: -2900, w: 136, h: 98, type: 'lore', label: 'suburb war-pennant', region: 'sky', hp: 3, message: 'A pennant of one small suburb that declared war on the future, and won the argument on a charming technicality.' },
            { x: 62400, y: -1700, w: 134, h: 98, type: 'lore', label: 'unsurprising priest\u2019s note', region: 'sky', hp: 3, message: 'A short, unsurprising priest solved a crime on this rafter by simply paying attention. No one noticed him do it.' },
            { x: 70800, y: -3520, w: 150, h: 104, type: 'powerup', label: 'gargoyle\u2019s hollow crown', region: 'sky', hp: 4, deckOffset: 17, message: 'A gargoyle\u2019s hollow crown cracks open mid-leer. A windfall it had been hoarding tumbles loose.' }
        ];
        this.hiddenBlocks = secretDefs.map((block, index) => new HiddenTerrainBlock({ ...block, x: block.x + jitter(index, 'x', block.x >= MANOR_INTERIOR_WIDTH ? 380 : 130), y: block.y + jitter(index, 'y', 86), targetX: block.targetX ? block.targetX + jitter(index, 'tx', 220) : block.targetX, serial: index, eraIndex: this.eraIndex, attune: block.attune || (index % 4 === 1 ? 'scorch' : index % 6 === 3 ? 'resonant' : null) }));

        // --- Destructible RUBBLE bricks throughout the manor AND road at every height stratum, so the down-swipe
        // (and up-swipe) reliably find terrain to crush. The floor band is weighted heaviest (where the cat walks
        // and down-swipes most), and bricks sit just under the walk-line so they never snag ordinary movement but
        // sit squarely inside the brick-bomb's reach. They crumble for a little score and the odd black heart. ---
        const bands = [924, 924, 924, 924, 924, 700, 520, 320, 60, -260, -640, -1180, -1700, -2600, 1180, 1700, 2300, 3100, 3900];
        const mkRubble = (x, baseRegion, tag) => {
            const y = bands[Math.floor(seededRange(seed, `${tag}:b`, 0, bands.length - 0.001))] + Math.round(seededRange(seed, `${tag}:dy`, -36, 36));
            const region = y < -300 ? 'sky' : y > 1600 ? 'crypt' : y > 980 ? 'cellar' : baseRegion;
            return new HiddenTerrainBlock({ x: Math.round(x), y, w: 112, h: 70, type: 'rubble', label: 'cracked strata brick', region, hp: 1, message: 'The cracked brick caves in.', serial: 700 + this.hiddenBlocks.length, eraIndex: this.eraIndex });
        };
        for (let i = 0; i < 150; i++) this.hiddenBlocks.push(mkRubble(seededRange(seed, `rubm:${i}:x`, 600, MANOR_INTERIOR_WIDTH - 600), 'manor', `rubm:${i}`));
        for (let i = 0; i < 200; i++) this.hiddenBlocks.push(mkRubble(MANOR_INTERIOR_WIDTH + seededRange(seed, `rubr:${i}:x`, 600, (WORLD_WIDTH - MANOR_INTERIOR_WIDTH) - 600), 'exterior', `rubr:${i}`));

        // Structural BEDROCK SEALS (smash DOWN to open the shaft into the exotic sub-deep) and FIRMAMENT BARRIERS
        // (smash UP to breach the exotic sky). Tougher than rubble \u2014 a couple of brick-bombs apiece \u2014 and they plug
        // the gap/shaft until broken, then the climb-shaft beyond carries you down or up and back again.
        (this.level.bedrockBreaches || []).forEach((b, i) => {
            this.hiddenBlocks.push(new HiddenTerrainBlock({
                x: b.x - 170, y: b.y, w: 340, h: 150, type: 'bedrock', label: 'structural bedrock seal',
                region: 'crypt', hp: 12, serial: 1100 + i, eraIndex: this.eraIndex,
                message: 'The structural bedrock caves in \u2014 a raw shaft drops away into an exotic deep that no ledger records.'
            }));
        });
        (this.level.skyBreaches || []).forEach((b, i) => {
            this.hiddenBlocks.push(new HiddenTerrainBlock({
                x: b.x - 170, y: b.y - 150, w: 340, h: 150, type: 'firmament', label: 'firmament barrier',
                region: 'sky', hp: 12, serial: 1150 + i, eraIndex: this.eraIndex,
                message: 'The firmament barrier shatters \u2014 cold exotic sky opens overhead, past where any roof should be.'
            }));
        });

        // DESTRUCTIBLE bricks embedded in the SOLID rock formations (generated with the formation geometry): rock-plugs
        // blended into the strata that break to a satisfying crunch \u2014 some hollow, some caching a powerup.
        let fbSerial = 1300;
        (this.level.formations || []).forEach(f => {
            (f.bricks || []).forEach(bk => {
                const block = new HiddenTerrainBlock({
                    x: bk.x, y: bk.y, w: bk.w, h: bk.h, type: bk.type, label: '', region: f.region,
                    hp: bk.type === 'powerup' ? 3 : 2, deckOffset: bk.deck || 0, serial: fbSerial++, eraIndex: this.eraIndex,
                    message: bk.type === 'powerup' ? 'A cache cracks open inside the rock formation!' : 'The formation rock crumbles away \u2014 a hidden pocket opens.'
                });
                block.formationBrick = true; block.formationObj = f; block.cellR = bk.r; block.cellC = bk.c; // false-cap: blends as solid rock, opens a pocket when smashed
                this.hiddenBlocks.push(block);
            });
        });
        // E/J cross-pollination: a FEW exotic formations (capped, so it stays a RARE find) hide a guarded VAULT-CACHE: a real
        // exotic prize (firmament vigour up high, deep prosperity/arcane below) behind the rock, always guarded by a warren-
        // guardian (the v8.95 hook fires on 'vault'). Reuses an existing plug, so the cache is always reachable.
        {
            const plugsByForm = new Map();
            for (const b of this.hiddenBlocks) { if (b.formationBrick && b.type !== 'vault') { if (!plugsByForm.has(b.formationObj)) plugsByForm.set(b.formationObj, []); plugsByForm.get(b.formationObj).push(b); } }
            const exForms = (this.level.formations || []).filter(f => f.exotic && plugsByForm.has(f));
            const exShuf = exForms.map(f => ({ f, k: seededUnit(this.getCurrentEraSeed(), `exvsort:${f.id}`) })).sort((a, b) => a.k - b.k).map(o => o.f);
            const exVaultCap = Math.min(exShuf.length, 8 + this.eraIndex * 2);
            for (let i = 0; i < exVaultCap; i++) {
                const f = exShuf[i];
                const plugs = plugsByForm.get(f);
                const v = plugs[Math.floor(seededUnit(this.getCurrentEraSeed(), `exvaultpick:${f.id}`) * plugs.length)];
                v.type = 'vault'; v.hp = 3; v.vaultKind = f.height ? 'upper' : 'lower';
                v.label = 'exotic vault-cache'; v.message = 'A vault-cache breaks open inside the exotic rock!';
            }
        }
        // you bust DOWN through with the Grave-Boot Drop to follow a hidden descent, and HORIZONTAL ZIGZAG GALLERIES you
        // bust through sideways with claw swipes. Kept clear of the breach drop-columns so they never block a free-fall.
        const breachXs = (this.level.bedrockBreaches || []).map(b => b.x);
        const clearOfBreach = (x) => breachXs.every(bx => Math.abs(bx - x) > 360);
        let blankSerial = 2000;
        const mkBlank = (x, y, w, h, region, type = 'rubble') => new HiddenTerrainBlock({ x: Math.round(x), y: Math.round(y), w, h, type, label: '', region, hp: type === 'falsebedrock' ? 2 : 1, message: type === 'falsebedrock' ? 'What seemed solid bedrock caves away \u2014 a hidden shaft drops below!' : 'A way opens through the rock.', serial: blankSerial++, eraIndex: this.eraIndex });
        const deepBands = [[600, MANOR_INTERIOR_WIDTH - 600], [MANOR_INTERIOR_WIDTH + 600, WORLD_WIDTH - 600]];
        // item H: secret-brick SHAFTS now come in varied STYLES, each with its own LEDGE pattern, so breaking in is a
        // different descent every time instead of one identical straight column. Catch-ledges are thin shaft platforms
        // (footing to climb back out), kept clear of the breach free-fall columns.
        const pushLedge = (lx, ly, lw, region) => { if (clearOfBreach(lx)) this.level.platforms.push({ x: Math.round(lx - lw / 2), y: Math.round(ly), w: lw, h: 30, region, shaft: true, secretLedge: true }); };
        const pushShelf = (leftX, topFlush, region) => { if (clearOfBreach(leftX + 60)) this.level.platforms.push({ x: Math.round(leftX), y: Math.round(topFlush), w: 120, h: 30, region, shaft: true, approachShelf: true }); };
        const buildSecretShaft = (x, topY, n, region, sk) => {
            const style = Math.floor(seededRange(seed, sk + ':style', 0, 4)); // 0 plumb, 1 switchback, 2 chimney, 3 wide
            if (style === 1) {            // SWITCHBACK: the breakable column zig-zags; a catch-ledge sits opposite each turn
                for (let k = 0; k < n; k++) {
                    const off = (k % 2 ? 1 : -1) * 70;
                    this.hiddenBlocks.push(mkBlank(x + off, topY + k * 92, 108, 88, region, k === 0 ? 'falsebedrock' : 'rubble'));
                    if (k > 0) pushLedge(x - off, topY + k * 92 + 46, 132, region);
                }
            } else if (style === 2) {     // CHIMNEY: a straight column flanked by catch-ledges on alternating sides
                for (let k = 0; k < n; k++) this.hiddenBlocks.push(mkBlank(x, topY + k * 92, 108, 88, region, k === 0 ? 'falsebedrock' : 'rubble'));
                for (let k = 1; k < n; k++) pushLedge(x + (k % 2 ? 1 : -1) * 132, topY + k * 92 + 46, 124, region);
            } else if (style === 3) {     // WIDE: a two-block-wide shaft with a single central rest-ledge midway down
                for (let k = 0; k < n; k++) { this.hiddenBlocks.push(mkBlank(x - 56, topY + k * 92, 108, 88, region, k === 0 ? 'falsebedrock' : 'rubble')); this.hiddenBlocks.push(mkBlank(x + 56, topY + k * 92, 108, 88, region, k === 0 ? 'falsebedrock' : 'rubble')); }
                pushLedge(x, topY + Math.floor(n / 2) * 92 + 46, 150, region);
            } else {                      // PLUMB: the classic clean straight drop (no ledges)
                for (let k = 0; k < n; k++) this.hiddenBlocks.push(mkBlank(x, topY + k * 92, 108, 88, region, k === 0 ? 'falsebedrock' : 'rubble'));
            }
            // item M: a varied APPROACH SHELF flush with the top brick, so you can walk on and swipe DOWN through the
            // false floor into the shaft (a fall) — left / right / both / none, instead of the brick always flanked by a
            // plain symmetric zigzag. The shelf sits beside the cap (never under it), so the down-swipe still drops you.
            const shelf = Math.floor(seededRange(seed, sk + ':shelf', 0, 4)); // 0 none, 1 left, 2 right, 3 both
            const bhw = style === 3 ? 110 : 54;
            if (shelf === 1 || shelf === 3) pushShelf(x - bhw - 120, topY, region);
            if (shelf === 2 || shelf === 3) pushShelf(x + bhw, topY, region);
        };
        for (let v = 0; v < 16; v++) { // vertical veins (down-swipe through)
            const [lo, hi] = deepBands[v % 2];
            let x = seededRange(seed, `vein:${v}:x`, lo, hi); for (let g = 0; g < 5 && !clearOfBreach(x); g++) x = seededRange(seed, `vein:${v}:x:${g}`, lo, hi);
            const topY = seededRange(seed, `vein:${v}:y`, 2000, DEEP_FLOOR_Y - 620);
            const n = 3 + Math.floor(seededRange(seed, `vein:${v}:n`, 0, 3));
            buildSecretShaft(x, topY, n, 'crypt', `vein:${v}`); // styled shaft + its ledge pattern (entrance brick disguised as plain bedrock)
        }
        for (let h = 0; h < 12; h++) { // horizontal zigzag galleries (claw-swipe through)
            const [lo, hi] = deepBands[h % 2];
            const x0 = seededRange(seed, `gal:${h}:x`, lo, Math.max(lo + 100, hi - 900));
            const y0 = seededRange(seed, `gal:${h}:y`, 2100, DEEP_FLOOR_Y - 320);
            const n = 4 + Math.floor(seededRange(seed, `gal:${h}:n`, 0, 4));
            for (let k = 0; k < n; k++) { const bx = x0 + k * 104; if (clearOfBreach(bx)) this.hiddenBlocks.push(mkBlank(bx, y0 + Math.sin(k * 0.9) * 68, 102, 82, 'crypt')); }
        }
        for (let e = 0; e < 12; e++) { // exotic sub-deep veins (the deepest hidden routes)
            let x = seededRange(seed, `exvein:${e}:x`, 800, WORLD_WIDTH - 800); for (let g = 0; g < 5 && !clearOfBreach(x); g++) x = seededRange(seed, `exvein:${e}:x:${g}`, 800, WORLD_WIDTH - 800);
            const topY = seededRange(seed, `exvein:${e}:y`, BEDROCK_SEAL_Y + 420, EXOTIC_DEEP_FLOOR_Y - 760);
            const n = 3 + Math.floor(seededRange(seed, `exvein:${e}:n`, 0, 4));
            buildSecretShaft(x, topY, n, 'crypt', `exvein:${e}`); // styled shaft + its ledge pattern (deepest hidden routes)
        }
        for (let h = 0; h < 10; h++) { // exotic sub-deep HORIZONTAL galleries (claw-swipe SIDEWAYS through) \u2014 item B: the exo-deeps were vertical-only
            const x0 = seededRange(seed, `exgal:${h}:x`, 1000, WORLD_WIDTH - 1700);
            const y0 = seededRange(seed, `exgal:${h}:y`, BEDROCK_SEAL_Y + 420, EXOTIC_DEEP_FLOOR_Y - 460);
            const n = 4 + Math.floor(seededRange(seed, `exgal:${h}:n`, 0, 5));
            for (let k = 0; k < n; k++) { const bx = x0 + k * 104; if (clearOfBreach(bx)) this.hiddenBlocks.push(mkBlank(bx, y0 + Math.sin(k * 0.8 + h) * 70, 102, 82, 'crypt', k === 0 ? 'falsebedrock' : 'rubble')); }
        }
        // cross-pollination: contest the secret-shaft CLIMB-LEDGES with crawlers, so descending a hidden shaft (item H) is a
        // warren too. These secretLedge platforms are shaft:true and were excluded from every other crawler pass; seed a
        // bounded, seeded fraction of them with geemers/zoomers so the hidden descent is menaced, not empty.
        const slLedges = this.level.platforms.filter(p => p.secretLedge && p.w >= 110);
        const slCap = Math.min(slLedges.length, 10 + this.eraIndex * 2);
        let slMade = 0;
        for (let i = 0; i < slLedges.length && slMade < slCap; i++) {
            if (seededUnit(seed, `slcrawl:${i}`) >= 0.34) continue; // ~1/3 of secret-shaft ledges carry a guardian
            const p = slLedges[i];
            const geemer = seededUnit(seed, `slct:${i}`) < 0.6;
            const e = new Enemy(Math.round(p.x + p.w / 2), Math.round(p.y - 22), geemer ? 'shaft creeper' : 'shaft scuttler', geemer ? 'geemer' : 'ripper', 3, geemer ? 1 : 4, {
                scale: 0.58, tint: '#9ab0c0', kind: 'horror', shooter: true, firePattern: geemer ? 'outward' : 'sweep',
                fireInterval: 1.8, bulletColor: '#ffcf6b', bulletSpeed: 330, dmg: 7, score: 260
            });
            e.crawlSpeed = geemer ? 60 : 110;
            this.entities.push(e);
            slMade++;
        }
    }

    seedLargeWorldContent() {
        const enemyNames = ['haunted armour', 'silver spoon spider', 'ancestral embarrassment', 'tax phantom', 'guest who overstayed'];
        // Manor interior: seeded clusters of activity strung across the WHOLE width with sharp local peaks and empty
        // valleys between them, re-rolled every run (allows clumping, but never the same clumping twice).
        const seed = this.getCurrentEraSeed();
        const rng = (salt, min, max) => seededRange(seed, `lw:${salt}`, min, max);
        const W = MANOR_INTERIOR_WIDTH, usable = W - 1700;
        const clusters = 16 + Math.floor(rng('nc', 0, 8)); // 16-23 activity clusters
        for (let c = 0; c < clusters; c++) {
            const cx = 850 + Math.max(0, Math.min(usable, usable * ((c + 0.5) / clusters) + rng(`cx:${c}`, -usable / clusters, usable / clusters)));
            const size = 1 + Math.floor(rng(`cs:${c}`, 0, 3.99)); // 1-4 foes per peak
            for (let k = 0; k < size; k++) {
                const x = Math.round(cx + rng(`ex:${c}:${k}`, -360, 360));
                const yr = rng(`ey:${c}:${k}`, 0, 1);
                const y = yr < 0.5 ? 520 + Math.round(rng(`eyo:${c}:${k}`, -40, 80)) : yr < 0.78 ? 795 : yr < 0.9 ? -120 + Math.round(rng(`eyh:${c}:${k}`, -80, 120)) : 1500 + Math.round(rng(`eyd:${c}:${k}`, -60, 900));
                const name = enemyNames[Math.floor(rng(`en:${c}:${k}`, 0, enemyNames.length - 0.001))];
                const behavior = ['sine', 'guard', 'crawler', 'swoop'][Math.floor(rng(`eb:${c}:${k}`, 0, 3.99))];
                this.entities.push(new Enemy(x, y, name, behavior, 2 + Math.floor(rng(`eh:${c}:${k}`, 0, 3)), (c + k + this.eraIndex * 3) % 16));
            }
            // sharp loot peaks at some clusters (not every one, so valleys stay sparse)
            if (rng(`cand:${c}`, 0, 1) > 0.5) this.candles.push(new Candle(Math.round(cx + 120), 760 + Math.round(rng(`cy:${c}`, -380, 40)), rng(`cd:${c}`, 0, 1) > 0.5 ? 'heart' : 'powerup'));
            if (rng(`pw:${c}`, 0, 1) > 0.66) this.spawnPowerup(Math.round(cx - 170), 540 + Math.round(rng(`py:${c}`, -200, 220)), c + this.eraIndex);
            if (rng(`ht:${c}`, 0, 1) > 0.72) this.pickups.push(new Pickup(Math.round(cx + 200), 700 + Math.round(rng(`hy:${c}`, -160, 90)), 'heart', 'Black Heart'));
        }
        // PLAYTEST FIX (v6.85): the clusters above weight foes to the surface, leaving the DEEPS and HEIGHTS thin.
        // Seed dedicated ambient life across the full manor deep band and height band so neither feels empty. (Culled
        // off-screen, so this is near-free per-frame.)
        const deepDenizens = ['haunted armour', 'silver spoon spider', 'tax phantom', 'buried prior', 'crypt gnaw-rat'];
        const skyDenizens = ['guest who overstayed', 'ancestral embarrassment', 'weathervane banshee', 'belfry bat', 'soot sprite'];
        const extraDeep = 30 + this.eraIndex * 7;
        for (let i = 0; i < extraDeep; i++) {
            const x = Math.round(rng(`xdp:${i}:x`, 700, W - 700)), y = Math.round(rng(`xdp:${i}:y`, 1620, DEEP_FLOOR_Y - 200));
            const nm = deepDenizens[Math.floor(rng(`xdp:${i}:n`, 0, deepDenizens.length - 0.001))];
            this.entities.push(new Enemy(x, y, nm, ['crawler', 'guard', 'sine', 'drift'][Math.floor(rng(`xdp:${i}:b`, 0, 3.99))], 2 + Math.floor(rng(`xdp:${i}:h`, 0, 4)), (i + this.eraIndex * 3) % 16, { tint: '#6a7f8a' }));
            if (rng(`xdp:${i}:lt`, 0, 1) > 0.82) this.pickups.push(new Pickup(x + 40, y - 40, 'heart', 'Crypt Black Heart'));
        }
        const extraSky = 26 + this.eraIndex * 6;
        for (let i = 0; i < extraSky; i++) {
            const x = Math.round(rng(`xsk:${i}:x`, 700, W - 700)), y = Math.round(rng(`xsk:${i}:y`, HEIGHT_CEIL + 120, -240));
            const nm = skyDenizens[Math.floor(rng(`xsk:${i}:n`, 0, skyDenizens.length - 0.001))];
            this.entities.push(new Enemy(x, y, nm, ['swoop', 'sine', 'sine'][Math.floor(rng(`xsk:${i}:b`, 0, 2.99))], 2 + Math.floor(rng(`xsk:${i}:h`, 0, 3)), (i + this.eraIndex * 2 + 5) % 16, { tint: '#c8b6ff' }));
            if (rng(`xsk:${i}:lt`, 0, 1) > 0.84) this.pickups.push(new Pickup(x + 40, y - 40, 'heart', 'Spire Black Heart'));
        }
        const exteriorEnemyNames = ['tax phantom', 'guest who overstayed', 'weathervane banshee', 'buried prior', 'root cellar marquis'];
        for (let screen = 2; screen < EXTERIOR_SCREEN_COUNT; screen += 6) {
            const x = MANOR_INTERIOR_WIDTH + screen * ROOM_WIDTH + 460;
            const y = screen % 4 === 0 ? 700 : screen % 4 === 1 ? 520 : screen % 4 === 2 ? 210 : 850;
            const name = exteriorEnemyNames[(screen + this.eraIndex) % exteriorEnemyNames.length];
            const behavior = screen % 3 === 0 ? 'swoop' : screen % 3 === 1 ? 'guard' : 'sine';
            this.entities.push(new Enemy(x, y, name, behavior, name === 'root cellar marquis' ? 7 : 3, (screen + 4 + this.eraIndex * 2) % 16));
            if (screen % 12 === 2) this.spawnPowerup(x + 260, y - 180, screen);
            else this.pickups.push(new Pickup(x + 260, y - 180, 'heart', 'Roadside Black Heart'));
            if (screen % 18 === 8) this.pickups.push(new Pickup(x - 240, y - 160, 'heart', 'Roadside Black Heart'));
        }
        // Waystation mini-objectives: each coach-road landmark is held by an elite that guards a reward cache,
        // giving the long road optional fights and loot to punctuate the fast-travel hops.
        const guardNames = ['toll-keeper wraith', 'gate sergeant', 'road bishop', 'coachman revenant', 'turnpike ogre', 'milestone hermit'];
        (this.waystations || []).forEach((w, i) => {
            const guard = new Enemy(w.x, 800, guardNames[(i + this.eraIndex) % guardNames.length], i % 2 ? 'guard' : 'sine', 7 + i, (i + 3 + this.eraIndex) % 16,
                { scale: 0.95, tint: '#7a5a3a', dmg: 11, score: 1600 + i * 200, kind: 'deadly' });
            this.entities.push(guard);
            this.spawnPowerup(w.x + 150, 720, i * 3 + this.eraIndex);
            this.pickups.push(new Pickup(w.x - 150, 745, 'heart', 'Waystation Cache'));
        });
        // Road DEEPS & HEIGHTS come alive: seeded, clumpy enemy + loot clusters at every vertical band of the road
        // (sharp peaks, empty valleys, never the same), so the extended verticals are populated, not empty scaffolding.
        const rseed = this.getCurrentEraSeed();
        const rr = (salt, min, max) => seededRange(rseed, `roadlife:${salt}`, min, max);
        const roadStart = MANOR_INTERIOR_WIDTH, roadW = WORLD_WIDTH - MANOR_INTERIOR_WIDTH;
        const deepNames = ['cellar wight', 'sump leech', 'molten imp', 'ichor-drinker', 'gallery ghoul', 'tunnel shrieker'];
        const skyNames = ['weathervane banshee', 'belfry harpy', 'kite-wraith', 'storm sprite', 'gull of ill omen', 'spire gargoyle'];
        const roadClusters = 26 + Math.floor(rr('rc', 0, 14));
        for (let c = 0; c < roadClusters; c++) {
            const deep = rr(`dz:${c}`, 0, 1) > 0.5;
            const cx = Math.round(roadStart + 700 + (roadW - 2200) * ((c + 0.5) / roadClusters) + rr(`cx:${c}`, -roadW / roadClusters / 2, roadW / roadClusters / 2));
            const cy = deep ? Math.round(rr(`dy:${c}`, 1900, DEEP_FLOOR_Y - 260)) : Math.round(rr(`hy:${c}`, HEIGHT_CEIL + 100, -360));
            const size = 1 + Math.floor(rr(`sz:${c}`, 0, 2.99));
            for (let k = 0; k < size; k++) {
                const nm = (deep ? deepNames : skyNames)[Math.floor(rr(`nm:${c}:${k}`, 0, 5.99))];
                this.entities.push(new Enemy(cx + Math.round(rr(`ex:${c}:${k}`, -240, 240)), cy + Math.round(rr(`ey:${c}:${k}`, -120, 120)), nm, deep ? 'drift' : 'swoop', 2 + Math.floor(rr(`eh:${c}:${k}`, 0, 4)), (c + k + this.eraIndex * 2) % 16, { tint: deep ? '#6a7f8a' : '#c8b6ff' }));
            }
            if (rr(`lp:${c}`, 0, 1) > 0.45) this.spawnPowerup(cx + 60, cy - 60, c + this.eraIndex);
            if (rr(`lh:${c}`, 0, 1) > 0.55) this.pickups.push(new Pickup(cx - 80, cy - 40, 'heart', deep ? 'Deep-Road Black Heart' : 'Sky-Road Black Heart'));
        }
        // EXOTIC realms come alive too: abyssal lesser-horrors in the sub-deep, planar lesser-spirits in the sky,
        // in seeded clumps full-width, with richer loot (these realms are the deepest secrets).
        const exDeepNames = ['abyssal lurker', 'root-gnaw spawn', 'world-worm larva', 'tartarus shade', 'basalt revenant'];
        const exSkyNames = ['lesser seraph', 'wheel-eye cherub', 'astral jelly', 'void moth', 'choir-wisp', 'gaze-tyrant', 'clockwork ordinal', 'storm-elemental', 'prism-construct', 'astral corsair', 'void watcher'];
        const exClusters = Math.min(96, Math.round((22 + Math.floor(rr('exc', 0, 12))) * Math.sqrt((EXOTIC_DEEP_FLOOR_Y - BEDROCK_SEAL_Y) / 6000))); // item G: scale with the octupled span so the vast realms aren't sparse
        for (let c = 0; c < exClusters; c++) {
            const deep = rr(`exz:${c}`, 0, 1) > 0.5;
            const cx = Math.round(900 + (WORLD_WIDTH - 2400) * ((c + 0.5) / exClusters) + rr(`excx:${c}`, -900, 900));
            const cy = deep ? Math.round(rr(`exdy:${c}`, BEDROCK_SEAL_Y + 380, EXOTIC_DEEP_FLOOR_Y - 220)) : Math.round(rr(`exsy:${c}`, EXOTIC_SKY_TOP + 180, HEIGHT_CEIL - 220));
            const size = 1 + Math.floor(rr(`exsz:${c}`, 0, 2.99));
            for (let k = 0; k < size; k++) {
                const nm = (deep ? exDeepNames : exSkyNames)[Math.floor(rr(`exnm:${c}:${k}`, 0, 4.99))];
                const en = new Enemy(cx + Math.round(rr(`exex:${c}:${k}`, -260, 260)), cy + Math.round(rr(`exey:${c}:${k}`, -130, 130)), nm, deep ? 'drift' : 'swoop', 3 + Math.floor(rr(`exeh:${c}:${k}`, 0, 5)), (c + k + this.eraIndex * 3) % 16, { tint: deep ? '#7bd66a' : '#e6d2ff' });
                en.beastArchetype = exoticArchetypeFor(nm) || (deep ? 'worm' : 'constellation');
                this.entities.push(en);
            }
            if (rr(`exlp:${c}`, 0, 1) > 0.35) this.spawnPowerup(cx + 60, cy - 60, c * 2 + this.eraIndex);
            this.pickups.push(new Pickup(cx - 80, cy - 40, rr(`exlk:${c}`, 0, 1) > 0.5 ? 'relic' : 'heart', deep ? 'Sub-Deep Cache' : 'Planar Cache'));
        }
        // DENSER exotic ambient life (the exo's are chiefly beast-fight arenas): seed extra abyssal/planar horrors
        // across the FULL octupled deep + sky, beyond the clusters above, so the vast realms genuinely teem. Culled off-screen.
        const exDeepExtra = 40 + this.eraIndex * 8;
        for (let i = 0; i < exDeepExtra; i++) {
            const x = Math.round(rr(`exda:${i}:x`, 900, WORLD_WIDTH - 900)), y = Math.round(rr(`exda:${i}:y`, BEDROCK_SEAL_Y + 360, EXOTIC_DEEP_FLOOR_Y - 220));
            const nm = exDeepNames[Math.floor(rr(`exda:${i}:n`, 0, exDeepNames.length - 0.001))];
            const en = new Enemy(x, y, nm, 'drift', 3 + Math.floor(rr(`exda:${i}:h`, 0, 5)), (i + this.eraIndex * 3) % 16, { tint: '#7bd66a' });
            en.beastArchetype = exoticArchetypeFor(nm) || 'worm'; this.entities.push(en);
            if (rr(`exda:${i}:lt`, 0, 1) > 0.88) this.pickups.push(new Pickup(x + 40, y - 40, 'heart', 'Sub-Deep Black Heart'));
        }
        const exSkyExtra = 30 + this.eraIndex * 6;
        for (let i = 0; i < exSkyExtra; i++) {
            const x = Math.round(rr(`exsa:${i}:x`, 900, WORLD_WIDTH - 900)), y = Math.round(rr(`exsa:${i}:y`, EXOTIC_SKY_TOP + 180, HEIGHT_CEIL - 220));
            const nm = exSkyNames[Math.floor(rr(`exsa:${i}:n`, 0, exSkyNames.length - 0.001))];
            const en = new Enemy(x, y, nm, 'swoop', 3 + Math.floor(rr(`exsa:${i}:h`, 0, 4)), (i + this.eraIndex * 2 + 7) % 16, { tint: '#e6d2ff' });
            en.beastArchetype = exoticArchetypeFor(nm) || 'constellation'; this.entities.push(en);
            if (rr(`exsa:${i}:lt`, 0, 1) > 0.88) this.pickups.push(new Pickup(x + 40, y - 40, 'heart', 'Planar Black Heart'));
        }
        // METROID-STYLE crawlers on the deep ledges: surface-hugging GEEMERS (perimeter crawl + fixed outward arc) and
        // pacing RIPPERS (constant patrol + flat horizontal volley). Seeded onto deep + exotic-deep platforms.
        const crawlPlats = this.level.platforms.filter(p => !p.shaft && p.w >= 110 && p.w < 2400 && ((p.deep && p.y > 1700 && p.y < BEDROCK_SEAL_Y) || (p.exotic && p.deep && p.y > BEDROCK_SEAL_Y)));
        const cshuf = crawlPlats.map((p, i) => ({ p, k: rr(`crawlshuf:${i}`, 0, 1) })).sort((a, b) => a.k - b.k).map(o => o.p);
        const crawlCount = Math.min(cshuf.length, 42 + this.eraIndex * 8);
        for (let i = 0; i < crawlCount; i++) {
            const p = cshuf[i];
            const exotic = p.y > BEDROCK_SEAL_Y;
            const geemer = rr(`crawltype:${i}`, 0, 1) < 0.6;
            const cx = p.x + p.w * rr(`crawlpos:${i}`, 0.2, 0.8);
            const name = exotic ? (geemer ? 'gnaw creeper' : 'abyss scuttler') : (geemer ? 'crypt scuttler' : 'tunnel creeper');
            const e = new Enemy(Math.round(cx), p.y - 24, name, geemer ? 'geemer' : 'ripper', exotic ? 5 : 3, geemer ? 1 : 4, {
                scale: exotic ? 0.78 : 0.6, tint: exotic ? '#8fd6b0' : '#9ab0c0', kind: exotic ? 'deadly' : 'horror',
                shooter: true, firePattern: geemer ? 'outward' : 'sweep', fireInterval: 1.6 + rr(`crawlfi:${i}`, 0, 1.2),
                bulletColor: exotic ? '#8affc0' : '#ffcf6b', bulletSpeed: 340 + (exotic ? 120 : 0), dmg: exotic ? 12 : 7, score: exotic ? 520 : 260
            });
            e.crawlSpeed = geemer ? 58 + rr(`crawlsp:${i}`, 0, 40) : 108 + rr(`crawlsp2:${i}`, 0, 70);
            this.entities.push(e);
        }
        // Belt-and-suspenders: if few deep ledges qualified, guarantee a visible geemer/zoomer band along the deep
        // crypt floor so the depths are NEVER barren of crawlers (they sine-wander if no rim is found beneath them).
        if (crawlCount < 22) {
            const floorBandY = Math.min(DEEP_FLOOR_Y - 40, BEDROCK_SEAL_Y - 60);
            const guaranteed = 16 + this.eraIndex * 2;
            for (let i = 0; i < guaranteed; i++) {
                const gx = Math.round(rr(`gcrawlx:${i}`, 2200, MANOR_INTERIOR_WIDTH - 2200));
                const geemer = rr(`gct:${i}`, 0, 1) < 0.6;
                const e = new Enemy(gx, floorBandY - (i % 4) * 360, geemer ? 'crypt scuttler' : 'tunnel creeper', geemer ? 'geemer' : 'ripper', 3, geemer ? 1 : 4, {
                    scale: 0.6, tint: '#9ab0c0', kind: 'horror', shooter: true, firePattern: geemer ? 'outward' : 'sweep',
                    fireInterval: 1.7 + rr(`gcfi:${i}`, 0, 1.1), bulletColor: '#ffcf6b', bulletSpeed: 340, dmg: 7, score: 260
                });
                e.crawlSpeed = geemer ? 60 + rr(`gcsp:${i}`, 0, 40) : 110 + rr(`gcsp2:${i}`, 0, 60);
                this.entities.push(e);
            }
        }
        // item N: crawlers INSIDE the fall-shafts. The breach drop-columns are flanked by staggered catch-ledges
        // (shaft:true), normally excluded above; seed geemers/zoomers onto a fraction so the long plunge/climb is
        // contested rather than empty \u2014 they crawl the ledge rims out over the open column right into the fall path.
        const shaftLedges = this.level.platforms.filter(p => p.shaft && p.exotic && p.w >= 120);
        const shShuf = shaftLedges.map((p, i) => ({ p, k: rr(`shsh:${i}`, 0, 1) })).sort((a, b) => a.k - b.k).map(o => o.p);
        const shaftCrawlCount = Math.min(shShuf.length, 18 + this.eraIndex * 4);
        for (let i = 0; i < shaftCrawlCount; i++) {
            const p = shShuf[i];
            const sky = p.region === 'sky';
            const geemer = rr(`shtype:${i}`, 0, 1) < 0.65;
            const e = new Enemy(Math.round(p.x + p.w * 0.5), p.y - 22,
                sky ? (geemer ? 'firmament creeper' : 'firmament scuttler') : (geemer ? 'shaft creeper' : 'shaft scuttler'),
                geemer ? 'geemer' : 'ripper', 4 + this.eraIndex, geemer ? 1 : 4, {
                scale: 0.62, tint: sky ? '#bfe6ff' : '#8fd6b0', kind: 'deadly', shooter: true, firePattern: geemer ? 'outward' : 'sweep',
                fireInterval: 1.5 + rr(`shfi:${i}`, 0, 1.0), bulletColor: sky ? '#bfe6ff' : '#8affc0', bulletSpeed: 360, dmg: 10, score: 320
            });
            e.crawlSpeed = geemer ? 56 + rr(`shsp:${i}`, 0, 40) : 100 + rr(`shsp2:${i}`, 0, 60);
            this.entities.push(e);
        }
    }

    spawnConcernMarkers() {
        const eraDeck = ERA_CONCERN_SCENARIOS[this.eraIndex] || CONCERN_SCENARIOS;
        const seed = this.getCurrentEraSeed();
        const rng = (salt, min, max) => seededRange(seed, `concern:${salt}`, min, max);
        const W = MANOR_INTERIOR_WIDTH;
        // Walkable height bands across the WHOLE vertical column; common floors weighted heavier so most
        // markers are reachable, but some ride the rooftops, sky, cellar and deep crypt.
        const bands = [770, 770, 660, 540, 480, 320, 250, -200, -1180, 1180, 1180, 1700, 2120, 3100];
        const concerns = [];
        // Localized clumps scattered across the entire manor (sharp peaks of activity) with empty valleys between
        // them, re-rolled every run so the spread is never the same and the middle is no longer dead.
        const clusterCount = 8 + Math.floor(rng('cc', 0, 5)); // 8-12 clusters
        let idxM = 0, idxA = 0, serial = 0;
        const usable = W - 1800;
        for (let c = 0; c < clusterCount; c++) {
            // one cluster per zone (so the whole manor is always covered) jittered within its zone for sharp,
            // never-repeating local peaks and valleys rather than an even comb.
            const zone = (c + 0.5) / clusterCount;
            const cx = 700 + Math.max(0, Math.min(usable, usable * zone + rng(`cx:${c}`, -usable / clusterCount, usable / clusterCount)));
            const size = 2 + Math.floor(rng(`csz:${c}`, 0, 3.99)); // 2-5 markers per clump
            for (let k = 0; k < size; k++) {
                const x = Math.max(360, Math.min(W - 500, cx + rng(`cdx:${c}:${k}`, -640, 640)));
                const y = bands[Math.floor(rng(`cb:${c}:${k}`, 0, bands.length - 0.001))] + rng(`cdy:${c}:${k}`, -90, 90);
                const category = rng(`ccat:${c}:${k}`, 0, 1) > 0.5 ? 'arcane' : 'mundane';
                const deck = eraDeck[category];
                const index = (category === 'arcane' ? idxA++ : idxM++) % deck.length;
                concerns.push({ x: Math.round(x), y: Math.round(y), category, index, ...deck[index], serial: serial++, resolved: false });
            }
        }
        // Road concerns: the same proportional density of clumps across the right-hand road, at every vertical band
        // (its deeps and heights included), re-rolled per run. The road is longer, so it carries proportionally more.
        const roadStart = MANOR_INTERIOR_WIDTH, roadW = WORLD_WIDTH - MANOR_INTERIOR_WIDTH;
        const roadClusters = 10 + Math.floor(rng('rcc', 0, 6));
        const roadUsable = roadW - 2400;
        for (let c = 0; c < roadClusters; c++) {
            const zone = (c + 0.5) / roadClusters;
            const cx = roadStart + 900 + Math.max(0, Math.min(roadUsable, roadUsable * zone + rng(`rcx:${c}`, -roadUsable / roadClusters, roadUsable / roadClusters)));
            const size = 2 + Math.floor(rng(`rcsz:${c}`, 0, 3.99));
            for (let k = 0; k < size; k++) {
                const x = Math.max(roadStart + 400, Math.min(WORLD_WIDTH - 700, cx + rng(`rcdx:${c}:${k}`, -700, 700)));
                const y = bands[Math.floor(rng(`rcb:${c}:${k}`, 0, bands.length - 0.001))] + rng(`rcdy:${c}:${k}`, -90, 90);
                const category = rng(`rccat:${c}:${k}`, 0, 1) > 0.5 ? 'arcane' : 'mundane';
                const deck = eraDeck[category];
                const index = (category === 'arcane' ? idxA++ : idxM++) % deck.length;
                concerns.push({ x: Math.round(x), y: Math.round(y), category, index, ...deck[index], serial: serial++, resolved: false, road: true });
            }
        }
        this.concerns = concerns;
    }

    spawnLesserFolkMarkers() {
        const pool = ERA_LESSER_FOLK[this.eraIndex] || LESSER_FOLK_ARCHETYPES;
        const seed = this.getCurrentEraSeed();
        const rng = (salt, min, max) => seededRange(seed, `folk:${salt}`, min, max);
        const W = MANOR_INTERIOR_WIDTH;
        const bands = [805, 805, 660, 545, 330, 1180, 1700, 2280, -1040];
        const folk = [];
        let serial = 0;
        // Interior folk spread across the entire manor (was clumped in the first eight rooms), re-rolled per run.
        const interiorCount = 12 + Math.floor(rng('ic', 0, 5));
        for (let i = 0; i < interiorCount; i++) {
            const x = Math.round(rng(`ix:${i}`, 500, W - 700));
            const y = Math.round(bands[Math.floor(rng(`ib:${i}`, 0, bands.length - 0.001))] + rng(`idy:${i}`, -70, 70));
            const archetype = pool[Math.floor(rng(`ia:${i}`, 0, pool.length - 0.001))];
            folk.push({ x, y, archetype: 0, ...archetype, serial: serial++, resolved: false });
        }
        // Exterior folk strung out along the long road (kept spread).
        const exteriorCount = 6 + Math.floor(rng('ec', 0, 4));
        for (let i = 0; i < exteriorCount; i++) {
            const x = Math.round(MANOR_INTERIOR_WIDTH + rng(`ex:${i}`, 1400, EXTERIOR_SCREEN_COUNT * ROOM_WIDTH - 2000));
            const archetype = pool[Math.floor(rng(`ea:${i}`, 0, pool.length - 0.001))];
            folk.push({ x, y: 790 + Math.round(rng(`edy:${i}`, -28, 28)), archetype: 0, ...archetype, serial: serial++, resolved: false });
        }
        this.lesserFolk = folk;
    }

    addMinibossLair(mx, my, region, salt) {
        // item L: a small DESTRUCTIBLE lair frame around a miniboss, in one of FOUR seeded builds (arch-and-gate, pillared
        // den, vaulted ceiling, cracked cluster). Every piece is breakable, the ENTRANCE is always a 'vault' lair gate, and
        // the underside is always left open, so the lair marks the den and gives walls to smash WITHOUT ever trapping the cat.
        if (!this.hiddenBlocks) return;
        const seed = hashSeed(`lair:${salt}`);
        let sr = 9000;
        const mk = (x, y, w, h, type, label, hp) => this.hiddenBlocks.push(new HiddenTerrainBlock({ x: Math.round(x), y: Math.round(y), w, h, type, label, region, hp, message: type === 'vault' ? 'You breach the beast\u2019s lair!' : 'Lair stone gives way.', serial: sr++, eraIndex: this.eraIndex }));
        const gateSide = seededRange(seed, 'gs', -1, 1) >= 0 ? 1 : -1;
        const style = Math.floor(seededRange(seed, 'style', 0, 4));
        if (style === 0) {                                                                          // ARCH + GATE
            for (let i = -1; i <= 1; i++) mk(mx + i * 104 - 52, my - 170, 100, 80, 'rubble', '', 2); // overhead arch
            mk(mx + gateSide * 150 - 50, my - 46, 100, 98, 'vault', 'lair gate', 3);                 // destructible entrance
            mk(mx - gateSide * 150 - 50, my - 46, 100, 98, 'rubble', '', 2);                         // opposite wall
        } else if (style === 1) {                                                                   // PILLARED DEN: side pillars, gate-stone high in one
            for (let k = 0; k < 2; k++) { mk(mx - 168, my - 40 - k * 92, 92, 88, 'rubble', '', 2); mk(mx + 76, my - 40 - k * 92, 92, 88, 'rubble', '', 2); }
            mk(mx + gateSide * 168 - 46, my - 132, 92, 88, 'vault', 'lair gate', 3);
        } else if (style === 2) {                                                                   // VAULTED CEILING: brick roof with one destructible keystone, walls open
            for (let i = -2; i <= 1; i++) mk(mx + i * 100 - 50, my - 196, 96, 76, i === 0 ? 'vault' : 'rubble', i === 0 ? 'lair keystone' : '', i === 0 ? 3 : 2);
        } else {                                                                                    // CRACKED CLUSTER: scattered lair stones, destructible entrance among them
            mk(mx + gateSide * 150 - 50, my - 46, 100, 98, 'vault', 'lair gate', 3);
            mk(mx + gateSide * 150 - 50, my - 150, 96, 84, 'rubble', '', 2);
            mk(mx + gateSide * 250 - 48, my - 60, 92, 110, 'rubble', '', 2);
            mk(mx - gateSide * 120 - 50, my - 188, 100, 78, 'rubble', '', 2);
        }
    }

    _formationPerch(wantDeep, salt) {
        // A random slab top on a random EXOTIC formation in the requested realm \u2014 a great miniboss's "home layer", so
        // the suspended rock formations are literally what the big minibosses perch on and patrol around.
        const forms = ((this.level && this.level.formations) || []).filter(f => f.exotic && (wantDeep ? f.deep : f.height) && f.slabs && f.slabs.length);
        if (!forms.length) return null;
        const sd = hashSeed(`${this.runSeed || 1}:perch:${salt}`);
        const f = forms[Math.floor(seededRange(sd, 'f', 0, forms.length)) % forms.length];
        const s = f.slabs[Math.floor(seededRange(sd, 's', 0, f.slabs.length)) % f.slabs.length];
        return { x: Math.round(s.x + s.w / 2), y: Math.round(s.y - 64) };
    }

    spawnMinibosses() {
        // Good minibosses (allied officers/visitors) reinforce the house; evil ones guard the deeps (subterranean
        // horrors) and the heights (mythic terrors). All carry simple competency attributes that scale their stats.
        const seed = hashSeed(`${this.runSeed || 1}:miniboss:${this.eraIndex}`);
        const rng = (salt, min, max) => seededRange(seed, `mb:${salt}`, min, max);
        const W = MANOR_INTERIOR_WIDTH;
        const tier = this.eraIndex; // later eras spicier: more and tougher minibosses
        const rollAttrs = (s, floor) => ({
            might: Math.max(floor, Math.round(rng(`${s}:mi`, 1, 10))),
            cunning: Math.max(floor, Math.round(rng(`${s}:cu`, 1, 10))),
            ferocity: Math.max(floor, Math.round(rng(`${s}:fe`, 1, 10)))
        });
        const make = (name, x, y, attrs, opts) => {
            const hp = (opts.baseHp || 14) + attrs.might * 2 + tier * 2 + (opts.dragon ? (attrs.wingspan || 0) * 3 : 0);
            const e = new Enemy(x, y, name, opts.behavior || 'guardian', hp, opts.cell ?? 12,
                { scale: opts.scale || 1.15, tint: opts.tint, dmg: (opts.baseDmg || 16) + attrs.ferocity * 1.5, score: ((opts.score || 6000) + attrs.might * 400) * (opts.dragon ? DRAGON_SCORE_MULT : 1), kind: opts.kind || 'deadly' });
            e.miniboss = true; e.attrs = attrs;
            if (opts.dragon) { e.dragonSprite = true; e.beastArchetype = exoticArchetypeFor(name) || 'wyrm'; } // vector fallback if the dragon sheet isn't ready
            e.displayTag = opts.dragon
                ? `${name}  [MIG ${attrs.might} CUN ${attrs.cunning} FER ${attrs.ferocity} WNG ${attrs.wingspan}]`
                : `${name}  [MIG ${attrs.might} CUN ${attrs.cunning} FER ${attrs.ferocity}]`;
            if (opts.good) { e.ally = true; e.skirmish = true; e.faction = 'house'; e.skMelee = 0.9 + attrs.ferocity * 0.08; e.allyGuardDamage = 8 + attrs.ferocity; }
            else {
                e.shooter = true; e.fireInterval = Math.max(0.6, 2.1 - attrs.cunning * 0.13); e.bulletSpeed = 460 + attrs.ferocity * 24;
                e.firePattern = opts.dragon ? 'breath' : attrs.cunning >= 7 ? 'spiral' : attrs.cunning >= 4 ? 'fan' : 'aimed';
                if (opts.dragon) { e.fireInterval = Math.max(0.9, 2.4 - attrs.cunning * 0.12); e.bulletColor = opts.tint; }
            }
            this.entities.push(e);
            if (!opts.good && opts.lair !== false && seededRange(seed, `lair:${name}:${Math.round(x)}`, 0, 1) > 0.5) this.addMinibossLair(x, e.y, e.y > 800 ? 'crypt' : 'sky', `mb:${name}:${Math.round(x)}:${Math.round(e.y)}`);
            return e;
        };
        // GOOD: an allied officer near the hall, plus (later eras) a visiting champion.
        const goodCount = 1 + Math.floor(tier / 2);
        for (let i = 0; i < goodCount; i++) {
            const visitor = i > 0;
            make(seededPick(seed, `gn:${i}`, visitor ? MINIBOSS_DECK.goodVisitor : MINIBOSS_DECK.goodOfficer),
                Math.round(rng(`gx:${i}`, 2000, W - 4000)), 720, rollAttrs(`g:${i}`, 4),
                { good: true, scale: 0.95, tint: '#9aa6c4', baseHp: 16, baseDmg: 0, score: 0, behavior: 'flutter', kind: 'benign', cell: 13 });
        }
        // EVIL DEEP: subterranean den-guardians in the crypt band.
        const deepCount = 1 + Math.floor(tier / 2);
        for (let i = 0; i < deepCount; i++) {
            make(seededPick(seed, `dn:${i}`, MINIBOSS_DECK.evilDeep),
                Math.round(rng(`dx:${i}`, 3000, W - 3000)), Math.round(rng(`dy:${i}`, 2200, 3400)), rollAttrs(`d:${i}`, 3),
                { scale: 1.25, tint: '#3f6a55', baseHp: 18, baseDmg: 18, kind: 'deadly', behavior: 'drift', cell: 8 });
        }
        // EVIL HEIGHT: the impressive terrors of the high firmament \u2014 great planar DRAGONS (with a breath weapon and
        // a Wingspan attribute) and the powers of the upper air, spread across the three ascending height bands and
        // growing grander, more numerous and harder-breathing with each era.
        const heightBandY = [-980, -2100, -3600];
        const dragonCount = 2 + tier;            // 2..5 great dragons, climbing the bands
        for (let i = 0; i < dragonCount; i++) {
            const attrs = rollAttrs(`drag:${i}`, 4);
            attrs.wingspan = Math.max(4, Math.round(rng(`drag:${i}:wing`, 4, 10)));
            const band = i % 3;
            make(seededPick(seed, `dragn:${i}`, HEIGHT_MINIBOSS_DECK.dragon),
                Math.round(rng(`dragx:${i}`, 2400, W - 2400)), heightBandY[band] + Math.round(rng(`dragy:${i}`, -260, 260)), attrs,
                { dragon: true, scale: 1.55 + tier * 0.06 + attrs.wingspan * 0.03, tint: ['#ff8a3a', '#9fd0ff', '#caa24a', '#ff5a5a'][this.eraIndex], baseHp: 30, baseDmg: 22, score: 9000, kind: 'mythic', behavior: 'swoop', cell: 4 });
        }
        const planarCount = 1 + Math.floor(tier / 2); // 1..2 planar powers of the upper air
        for (let i = 0; i < planarCount; i++) {
            const pe = make(seededPick(seed, `plan:${i}`, HEIGHT_MINIBOSS_DECK.planar),
                Math.round(rng(`planx:${i}`, 2400, W - 2400)), heightBandY[2] + Math.round(rng(`plany:${i}`, -400, 200)), rollAttrs(`pl:${i}`, 4),
                { scale: 1.4, tint: '#d8b6ff', baseHp: 26, baseDmg: 20, score: 8000, kind: 'mythic', behavior: 'hover', cell: 6 });
            pe.beastArchetype = exoticArchetypeFor(pe.name) || 'throne'; // a hand-vectored planar power, not a sheet cell
            this.styleBeast(pe);
        }

        // === ROAD MENAGERIE: the right-hand highway's skies and deeps carry an even wider bestiary than the manor. ===
        const roadStart = MANOR_INTERIOR_WIDTH, roadW = WORLD_WIDTH - MANOR_INTERIOR_WIDTH;
        const roadTints = ['#ffb24d', '#9fd0ff', '#caa24a', '#ff7a5a'];
        const roadHeightBeasts = 3 + tier; // 3..6 great fliers above the road
        for (let i = 0; i < roadHeightBeasts; i++) {
            const attrs = rollAttrs(`rb:${i}`, 4);
            attrs.wingspan = Math.max(4, Math.round(rng(`rb:${i}:w`, 4, 10)));
            const band = i % 3;
            make(seededPick(seed, `rbn:${i}`, ROAD_BEAST_DECK.height),
                Math.round(roadStart + rng(`rbx:${i}`, 2400, roadW - 2400)), heightBandY[band] + Math.round(rng(`rby:${i}`, -260, 260)), attrs,
                { dragon: true, scale: 1.5 + attrs.wingspan * 0.03, tint: roadTints[this.eraIndex], baseHp: 28, baseDmg: 22, score: 9000, kind: 'mythic', behavior: 'swoop', cell: 4 });
        }
        const roadDeepBeasts = 3 + tier; // 3..6 Metroid-like den-guardians under the road
        for (let i = 0; i < roadDeepBeasts; i++) {
            const rdnm = seededPick(seed, `rdn:${i}`, ROAD_BEAST_DECK.deep);
            const rde = make(rdnm,
                Math.round(roadStart + rng(`rdx:${i}`, 2400, roadW - 2400)), Math.round(rng(`rdy:${i}`, 2200, 3600)), rollAttrs(`rd:${i}`, 3),
                { scale: 1.32, tint: '#5a8f6a', baseHp: 22, baseDmg: 20, kind: 'deadly', behavior: 'drift', cell: 8 });
            rde.beastArchetype = exoticArchetypeFor(rdnm) || 'worm'; // organic den-guardian vector, not a flat sprite cell
            this.styleBeast(rde);
        }

        // === EXOTIC REALMS: the grandest, rarest terrors, beyond the broken bedrock and firmament. ===
        // Abyssal world-monsters hold the EXOTIC SUB-DEEP; planar/celestial powers wheel through the EXOTIC SKY.
        const exoticDeep = 16 + tier * 5; // MANY abyssal world-monsters \u2014 concentrated toward the abyss floor, grander the deeper
        for (let i = 0; i < exoticDeep; i++) {
            const attrs = rollAttrs(`exd:${i}`, 4); attrs.wingspan = Math.round(rng(`exd:${i}:w`, 5, 11));
            const nm = seededPick(seed, `exdn:${i}`, EXOTIC_BEAST_DECK.deep);
            const df = Math.pow(rng(`exd:${i}:df`, 0, 1), 0.55); // biased toward 1 \u2014 denser the DEEPER you go
            const dy = Math.round((BEDROCK_SEAL_Y + 460) + (EXOTIC_DEEP_FLOOR_Y - 240 - (BEDROCK_SEAL_Y + 460)) * df);
            let px = Math.round(rng(`exdx:${i}`, 2400, WORLD_WIDTH - 2400)), py = dy, perched = false;
            if (rng(`exd:${i}:perch`, 0, 1) < 0.55) { const p = this._formationPerch(true, `exd:${this.eraIndex}:${i}`); if (p) { px = p.x; py = p.y; perched = true; } }
            const e = make(nm, px, py, attrs,
                { dragon: true, scale: 1.8 + tier * 0.06 + df * 0.5, tint: '#7bd66a', baseHp: 38, baseDmg: 26, score: 12000, kind: 'mythic', behavior: 'drift', cell: 8 });
            if (perched) { e.homeX = px; e.homeY = py; }
            e.beastArchetype = exoticArchetypeFor(nm) || 'worm';
            if (e.beastArchetype !== 'wyrm') e.dragonSprite = false; // show the distinctive abyssal vector; only true wyrms keep the polished dragon sprite
            this.styleBeast(e);
        }
        const exoticSky = 16 + tier * 5; // MANY planar/celestial powers \u2014 concentrated toward the firmament's top, grander the higher
        const planarTints = ['#ffe9a8', '#bfe6ff', '#e6c8ff', '#fff2d0'];
        for (let i = 0; i < exoticSky; i++) {
            const attrs = rollAttrs(`exs:${i}`, 4); attrs.wingspan = Math.round(rng(`exs:${i}:w`, 6, 12));
            const nm = seededPick(seed, `exsn:${i}`, EXOTIC_BEAST_DECK.sky);
            const sf = Math.pow(rng(`exs:${i}:sf`, 0, 1), 1.8); // biased toward 0 \u2014 denser the HIGHER you go
            const sy = Math.round((EXOTIC_SKY_TOP + 220) + (HEIGHT_CEIL - 240 - (EXOTIC_SKY_TOP + 220)) * sf);
            let px = Math.round(rng(`exsx:${i}`, 2400, WORLD_WIDTH - 2400)), py = sy, perched = false;
            if (rng(`exs:${i}:perch`, 0, 1) < 0.55) { const p = this._formationPerch(false, `exs:${this.eraIndex}:${i}`); if (p) { px = p.x; py = p.y; perched = true; } }
            const e = make(nm, px, py, attrs,
                { dragon: true, scale: 1.75 + tier * 0.06 + (1 - sf) * 0.5, tint: planarTints[this.eraIndex], baseHp: 34, baseDmg: 24, score: 12000, kind: 'mythic', behavior: 'swoop', cell: 6 });
            if (perched) { e.homeX = px; e.homeY = py; }
            e.beastArchetype = exoticArchetypeFor(nm) || 'seraph';
            if (e.beastArchetype !== 'wyrm') e.dragonSprite = false; // show the distinctive planar vector instead of the dragon sprite
            this.styleBeast(e);
        }
        // NEW v6.30: the mid-size tier, equal in number to the great minibosses in each region.
        const depthMini = deepCount + roadDeepBeasts + exoticDeep;
        const heightMini = dragonCount + planarCount + roadHeightBeasts + exoticSky;
        this.spawnLesserBeasts(depthMini, heightMini);
        this.spawnSignatureGuardians(); // two guaranteed era-named crypt/sky bosses (recovered from formerly-dead code)
        this.spawnBossAvatars();         // ...whose weak surface-band disguise-avatars the cat will swat first
    }

    buildFalseDeep() {
        // FALSE EXO-DEEP \u2014 an undocumented band 25% deeper than the charted exo-deep, spanning the FULL WIDTH of every era.
        // The depth meter ends at WORLD_BOTTOM (just under the charted floor), so the whole descent here reads as 'bottom'.
        // Reached by smashing rare false-floor bricks set into the charted abyss floor. Lean + exotic via tinted rock.
        const top = EXOTIC_DEEP_FLOOR_Y, floorY = FALSE_DEEP_FLOOR_Y;
        const seed = this.getCurrentEraSeed();
        const rr = (salt, a, b) => seededRange(seed, `falsedeep:${salt}`, a, b);
        // (Terrain \u2014 chambers, halls, exotic formations, final-final bedrock \u2014 is built ONCE by the Level. Here we only
        // compute synthetic landing spots to aim per-era spawns; the Level's real platforms are what actually catch the cat.)
        const landings = [];
        const cols = Math.max(10, Math.round(WORLD_WIDTH / 3600));
        for (let i = 0; i < cols; i++) {
            landings.push({ x: Math.round((i + 0.5) * (WORLD_WIDTH / cols) + rr(`lx:${i}`, -700, 700)), y: Math.round(rr(`ly:${i}`, top + 1400, floorY - 1400)) });
        }
        const accessN = Math.max(3, Math.round(WORLD_WIDTH / 22000));
        for (let i = 0; i < accessN; i++) {
            const bx = Math.round(rr(`bx:${i}`, 1400, WORLD_WIDTH - 1400));
            this.hiddenBlocks.push(new HiddenTerrainBlock({
                x: bx, y: top - 44, w: 150, h: 96, type: 'passage', label: 'false world-floor brick', region: 'exotic-deep',
                hp: 5, targetX: bx, targetY: Math.round(top + 1800), passageLabel: 'the world-floor gives way',
                message: 'The abyss floor was a lie \u2014 a false brick shatters and the cat drops into a deeper, undocumented dark.'
            }));
        }
        if (!(this.inventory.relics && this.inventory.relics.abyssCrown)) {
            const vx = Math.round(WORLD_WIDTH / 2 + rr('vx', -3000, 3000));
            const vb = new HiddenTerrainBlock({ x: vx, y: Math.round(floorY - 520), w: 168, h: 120, type: 'vault', label: 'black-iron reliquary', region: 'exotic-deep', hp: 4, message: 'A black-iron reliquary, sealed in the false bottom of the world, cracks open.' });
            vb.vaultKind = 'abyss';
            this.hiddenBlocks.push(vb);
        }
        const deck = [...MINIBOSS_DECK.evilDeep, ...EXOTIC_BEAST_DECK.deep, ...EXOTIC_BEAST_DECK.sky];
        const count = Math.max(2, Math.round(deck.length / 8));    // ~1/8 of the roster, hardest tier, ONLY here
        for (let i = 0; i < count; i++) {
            const land = landings[i % landings.length];
            const name = deck[Math.floor(rr(`mb:${i}`, 0, deck.length)) % deck.length];
            const arch = exoticArchetypeFor(name) || 'worm';
            const scale = 2.2 + rr(`ms:${i}`, 0, 1.8);
            const e = new Enemy(land.x, Math.round(land.y), name, 'hover', 80 + (this.eraIndex || 0) * 6 + Math.round(scale * 14), 8,
                { scale, tint: '#c81e5a', dmg: 30, score: 60000, kind: 'nightmare' });
            e.miniboss = true; e.nightmare = true; e.attrs = { might: 11, cunning: 11, ferocity: 11 };
            e.beastArchetype = arch; e.shooter = true; e.fireInterval = 0.8; e.bulletSpeed = 560;
            e.firePattern = arch === 'wyrm' ? 'breath' : 'fan';
            this.styleBeast(e);
            e.tint = '#c81e5a'; e.bulletColor = '#ff2a6a';
            e.hp = Math.round(e.hp * 1.5); e.maxHp = e.hp; e.scoreValue = 60000;
            e.displayTag = `${name}  \u2014 NIGHTMARE`;
            this.entities.push(e);
        }
    }
    buildFalseHeight() {
        // FALSE EXO-HEIGHT per-era spawns. Terrain (chambers, halls, final firmament, exotic formations) is built ONCE by
        // the Level; here we only (re)place per-era inhabitants: rare false-firmament access bricks punched into the
        // charted sky ceiling, the persistent EMPYREAN SIGIL reliquary, and the PLANAR-POWERS demigod minibosses.
        const bot = EXOTIC_SKY_TOP, ceil = FALSE_HEIGHT_CEIL;
        const seed = this.getCurrentEraSeed();
        const rr = (salt, a, b) => seededRange(seed, `falseheight:${salt}`, a, b);
        const landings = [];
        const cols = Math.max(10, Math.round(WORLD_WIDTH / 3600));
        for (let i = 0; i < cols; i++) {
            landings.push({ x: Math.round((i + 0.5) * (WORLD_WIDTH / cols) + rr(`lx:${i}`, -700, 700)), y: Math.round(rr(`ly:${i}`, ceil + 1400, bot - 1400)) });
        }
        // ACCESS: rare destructible bricks set into the rock VERY NEAR THE TOP EDGE of the charted exo-sky; smashing one
        // uncovers an ascending CLOUD-GATE odd passage (colour-cycling, layered border) that rides UP into the bottom half
        // of the hidden false height, landing the cat on the bouncy cloud-cover. The top edge is otherwise sealed.
        const accessN = Math.max(5, Math.round(WORLD_WIDTH / 14000));
        for (let i = 0; i < accessN; i++) {
            const bx = Math.round(rr(`bx:${i}`, 1400, WORLD_WIDTH - 1400));
            this.hiddenBlocks.push(new HiddenTerrainBlock({
                x: bx, y: Math.round(bot + 80 + rr(`by:${i}`, 0, 360)), w: 150, h: 96, type: 'passage', label: 'cloud-cracked firmament brick', region: 'sky',
                hp: 5, targetX: bx, targetY: Math.round(bot - 700), passageLabel: 'ascending cloud-gate', passageStyle: 'skygate', passageCell: 12,
                message: 'The brick crumbles to vapour \u2014 a colour-shifting CLOUD-GATE opens and you rise into a hidden sky above the sky.'
            }));
        }
        // EXPULSION CHUTES: a few ONE-WAY pillow passages adrift in the false height that puff the cat clean out and DOWN to
        // some lower region \u2014 even, for the boldest, the long fall straight into the false exo-deep. New pillow appearance.
        const exits = [
            { fy: 0.18, tx: 0.30, ty: EXOTIC_SKY_TOP + 2600, label: 'cloudfall to the charted sky' },
            { fy: 0.42, tx: 0.62, ty: -300, label: 'cloudfall to the rooftops' },
            { fy: 0.66, tx: 0.45, ty: 3200, label: 'cloudfall to the deep crypt' },
            { fy: 0.84, tx: 0.74, ty: EXOTIC_DEEP_FLOOR_Y + 3200, label: 'the long cloudfall \u2014 all the way to the false Below' }
        ];
        for (let i = 0; i < exits.length; i++) {
            const ex = exits[i];
            const px = Math.round(120 + (WORLD_WIDTH - 240) * (((ex.tx + rr(`ex:${i}:x`, -0.08, 0.08)) % 1 + 1) % 1));
            const py = Math.round(ceil + (bot - ceil) * ex.fy);
            const fp = new FloorPassage(px, py, px, Math.round(ex.ty), ex.label, `A pillow of cloud puffs apart beneath you and you drop, helpless and comfortable, ${ex.label.includes('Below') ? 'the whole impossible height of the world, into the false deep' : 'to a region far below'}.`, 13);
            fp.style = 'expel';
            this.floorPassages.push(fp);
        }
        // the powerful persistent prize: the EMPYREAN SIGIL reliquary near the final firmament (only while unclaimed)
        if (!(this.inventory.relics && this.inventory.relics.empyreanSigil)) {
            const vx = Math.round(WORLD_WIDTH / 2 + rr('vx', -3000, 3000));
            const vb = new HiddenTerrainBlock({ x: vx, y: Math.round(ceil + 520), w: 168, h: 120, type: 'vault', label: 'sunwise gold reliquary', region: 'sky', hp: 4, message: 'A sunwise reliquary of beaten gold, sealed in the false roof of the world, cracks open.' });
            vb.vaultKind = 'empyrean';
            this.hiddenBlocks.push(vb);
        }
        // the HIDDEN FIFTH SPELL: a mote of QUINTESSENCE sealed against the very firmament, well apart from the Sigil
        // (only while undiscovered this run). Finding it grants a per-spell-unlocked art the era progression never gives.
        if (!this.hiddenSpellFound) {
            const qside = rr('qside', 0, 1) < 0.5 ? -1 : 1;
            const qx = Math.max(900, Math.min(WORLD_WIDTH - 900, Math.round(WORLD_WIDTH * 0.5 + qside * WORLD_WIDTH * 0.28 + rr('qx', -5000, 5000))));
            const qb = new HiddenTerrainBlock({ x: qx, y: Math.round(ceil + 300 + rr('qy', 0, 900)), w: 150, h: 110, type: 'vault', label: 'incorruptible reliquary', region: 'sky', hp: 5, message: 'A reliquary sealed against the firmament itself splinters \u2014 light spills out of it.' });
            qb.vaultKind = 'quintessence';
            this.hiddenBlocks.push(qb);
        }
        // PLANAR POWERS \u2014 demigod-tier minibosses that exist ONLY here (~1/8 of the roster), the alignment wheel from
        // the radiant upper planes to the iron lower pits. Original non-infringing names from the planar/celestial decks.
        const deck = [...HEIGHT_MINIBOSS_DECK.planar, ...EXOTIC_BEAST_DECK.sky];
        const count = Math.max(2, Math.round(deck.length / 8));
        for (let i = 0; i < count; i++) {
            const land = landings[i % landings.length];
            const name = deck[Math.floor(rr(`mb:${i}`, 0, deck.length)) % deck.length];
            const arch = exoticArchetypeFor(name) || 'seraph';
            const scale = 2.4 + rr(`ms:${i}`, 0, 2.0);                         // demigod-scale, a grand notch above nightmares
            const lower = rr(`al:${i}`, 0, 1) < 0.5;                           // ~half radiant upper planes, ~half infernal pits
            const tintC = lower ? '#b8413a' : '#f5d56a', bulletC = lower ? '#ff5a3c' : '#ffe27a';
            const e = new Enemy(land.x, Math.round(land.y), name, 'hover', 96 + (this.eraIndex || 0) * 6 + Math.round(scale * 16), 8,
                { scale, tint: tintC, dmg: 32, score: 75000, kind: 'planar' });
            e.miniboss = true; e.planar = true; e.attrs = { might: 12, cunning: 12, ferocity: 12 };
            e.beastArchetype = arch; e.shooter = true; e.fireInterval = 0.78; e.bulletSpeed = 580;
            e.firePattern = arch === 'wyrm' ? 'breath' : 'fan';
            this.styleBeast(e);
            e.tint = tintC; e.bulletColor = bulletC;
            e.hp = Math.round(e.hp * 1.6); e.maxHp = e.hp; e.scoreValue = 75000;
            e.displayTag = `${name}  \u2014 PLANAR POWER`;
            this.entities.push(e);
        }
    }
    generateHeightUpdrafts() {
        // OBJECTIVE J \u2014 reciprocal exo-HEIGHTS surprise: UPDRAFT CURRENTS. Rising air/spirit columns that BUOY the Familiar
        // upward, the mirror of the deeps' falling pipes. Anchored above sky ledges, bounded, fully procedural (particle wisps).
        // A generic, non-infringing traversal staple of innovative metroidvanias (wind tunnels / thermals).
        this.updrafts = [];
        const seed = this.getCurrentEraSeed();
        const rng = (salt, min, max) => seededRange(seed, `updraft:${salt}`, min, max);
        const plats = (this.level && this.level.platforms) || [];
        // sky ledges: those sitting in the heights / exotic-sky band (above the firmament line), wide enough to launch from
        const skyPlats = plats.filter(p => p.y < HEIGHT_CEIL + 240 && p.y > EXOTIC_SKY_TOP + 200 && !p.shaft && !p.bedrock && p.w >= 110);
        const shuffled = skyPlats.map((p, i) => ({ p, k: seededRange(seed, `updraft:order:${i}`, 0, 1) })).sort((a, b) => a.k - b.k).map(o => o.p);
        const CAP = 60; let made = 0;
        for (let i = 0; i < shuffled.length && made < CAP; i++) {
            const p = shuffled[i];
            if (rng(`${i}:roll`, 0, 1) > 0.34) continue;                        // a sampled subset of sky ledges breathe a current
            const rise = Math.min(p.y - (EXOTIC_SKY_TOP + 160), rng(`${i}:h`, 520, 1700));
            if (rise < 240) continue;
            const bottom = Math.round(p.y - 8);                                  // just above the ledge top
            const top = Math.round(bottom - rise);                              // rises UP (more negative y) toward the ceiling
            this.updrafts.push({
                x: Math.round(p.x + p.w / 2), w: Math.round(rng(`${i}:w`, 90, 220)),
                top, bottom,
                lift: rng(`${i}:lift`, 2600, 3500),                             // upward acceleration while inside
                maxRise: rng(`${i}:mr`, 480, 760),                              // capped buoyant rise speed
                kind: rng(`${i}:wisp`, 0, 1) < 0.5 ? 'wind' : 'spark', phase: rng(`${i}:ph`, 0, 6.28)
            });
            made++;
        }
    }
    generateFalseDeepCurrents() {
        // Item B \u2014 the false exo-deep's air runs SIDEWAYS: horizontal thermal currents (the reciprocal of the deeps'
        // falling pipes and the heights' rising columns), each shoving the cat left or right at random. Reuses the updraft
        // machinery on a horizontal axis; bounded + procedural; appended to this.updrafts (kept per era).
        if (!this.updrafts) this.updrafts = [];
        const seed = this.getCurrentEraSeed();
        const rng = (salt, min, max) => seededRange(seed, `hcurrent:${salt}`, min, max);
        const top = EXOTIC_DEEP_FLOOR_Y + 300, bot = FALSE_DEEP_FLOOR_Y - 300, band = bot - top;
        const CAP = 54, COLS = Math.max(8, Math.round(WORLD_WIDTH / 5200));
        let made = 0;
        for (let i = 0; i < COLS * 3 && made < CAP; i++) {
            if (rng(`${i}:on`, 0, 1) > 0.6) continue;
            const cy = Math.round(top + 200 + (band - 400) * rng(`${i}:y`, 0, 1));
            const w = Math.round(rng(`${i}:w`, 640, 1640)), thick = Math.round(rng(`${i}:t`, 130, 300));
            const dir = rng(`${i}:d`, 0, 1) < 0.5 ? -1 : 1;
            this.updrafts.push({
                axis: 'h', x: Math.round(rng(`${i}:x`, 700, WORLD_WIDTH - 700)), w, top: cy - thick / 2, bottom: cy + thick / 2,
                dir, maxPush: rng(`${i}:mp`, 380, 560), tone: 'violet', kind: rng(`${i}:wisp`, 0, 1) < 0.5 ? 'wind' : 'spark', phase: rng(`${i}:ph`, 0, 6.28)
            });
            made++;
        }
    }
    generateFalseHeightCurrents() {
        // The false exo-HEIGHT breathes great RISING thermals (the heights' updrafts writ large) that buoy the cat up its
        // towering void, with the odd sideways cross-gust. Mirror of the false deep's currents. Bounded + procedural.
        if (!this.updrafts) this.updrafts = [];
        const seed = this.getCurrentEraSeed();
        const rng = (salt, min, max) => seededRange(seed, `vcurrent:${salt}`, min, max);
        const top = FALSE_HEIGHT_CEIL + 300, bot = EXOTIC_SKY_TOP - 300;
        const CAP = 54, COLS = Math.max(8, Math.round(WORLD_WIDTH / 5200));
        let made = 0;
        for (let i = 0; i < COLS * 3 && made < CAP; i++) {
            if (rng(`${i}:on`, 0, 1) > 0.6) continue;
            const cxp = Math.round(rng(`${i}:x`, 700, WORLD_WIDTH - 700));
            if (rng(`${i}:cross`, 0, 1) < 0.22) {                                       // ~1 in 5 is a sideways cross-gust
                const cy = Math.round(top + 200 + (bot - top - 400) * rng(`${i}:cy`, 0, 1));
                const w = Math.round(rng(`${i}:cw`, 620, 1500)), thick = Math.round(rng(`${i}:ct`, 130, 280));
                this.updrafts.push({ axis: 'h', x: cxp, w, top: cy - thick / 2, bottom: cy + thick / 2, dir: rng(`${i}:cd`, 0, 1) < 0.5 ? -1 : 1, maxPush: rng(`${i}:cmp`, 360, 520), tone: 'gold', kind: 'spark', phase: rng(`${i}:cph`, 0, 6.28) });
            } else {
                const rise = Math.round(rng(`${i}:h`, 760, 2200));
                const bottom = Math.round(bot - (bot - top - rise) * rng(`${i}:b`, 0, 1));
                this.updrafts.push({ axis: 'v', x: cxp, w: Math.round(rng(`${i}:w`, 100, 230)), top: Math.round(bottom - rise), bottom, lift: rng(`${i}:lift`, 2700, 3700), maxRise: rng(`${i}:mr`, 540, 820), tone: 'gold', kind: rng(`${i}:wisp`, 0, 1) < 0.5 ? 'wind' : 'spark', phase: rng(`${i}:ph`, 0, 6.28) });
            }
            made++;
        }
    }
    generateDeepLiquids() {
        // Liquids CLEAVE TO THE ROCK: every pool/channel is anchored onto a platform top so it flows upon the strata
        // rather than floating in midair. A full continuum is produced \u2014 thin leapable CHANNELS (snakes) running along
        // ledges, mid PONDS, and wide full BASINS/lakes on the broad shelves, halls and the abyss floor. DF-inspired.
        this.liquids = [];
        const theme = DEEP_LIQUID_THEMES[this.eraIndex] || DEEP_LIQUID_THEMES[0];
        const seed = this.getCurrentEraSeed();
        const rng = (salt, min, max) => seededRange(seed, `liquid:${salt}`, min, max);
        const pickKind = (r) => r < 0.4 ? 'molten' : r < 0.72 ? 'ichor' : 'acid';
        const nameFor = (k) => k === 'molten' ? theme.molten : k === 'ichor' ? theme.ichor : theme.acid;
        const tintFor = (k) => k === 'molten' ? theme.moltenTint : k === 'ichor' ? theme.ichorTint : theme.acidTint;
        const bbox = (blobs) => { let a=1e9,b=-1e9,c=1e9,d=-1e9; for (const o of blobs){ a=Math.min(a,o.x-o.r); b=Math.max(b,o.x+o.r); c=Math.min(c,o.y-o.r); d=Math.max(d,o.y+o.r);} return { x:a, y:c, w:b-a, h:d-c }; };
        // Lay a liquid feature resting on a platform top, occupying [x0,x1]; style spans the continuum by radius/density.
        const layFeature = (top, x0, x1, kind, salt) => {
            const w = x1 - x0; if (w < 60) return null;
            const styleR = rng(`${salt}:st`, 0, 1);
            let rMin, rMax, stepF, wob;
            if (w > 560 && styleR > 0.5) { rMin = 46; rMax = Math.min(132, w * 0.14 + 46); stepF = 0.5; wob = 0.10; }   // BASIN / lake (full, dense, flat-ish)
            else if (styleR < 0.34) { rMin = 15; rMax = 30; stepF = 0.78; wob = 0.16; }                                  // CHANNEL / snake (thin, leapable)
            else { rMin = 26; rMax = 70; stepF = 0.62; wob = 0.13; }                                                     // POND (medium)
            const baseR = rng(`${salt}:br`, rMin, rMax);
            const blobs = []; let x = x0, i = 0; const step = Math.max(10, baseR * stepF);
            while (x <= x1) {
                const r = Math.max(11, baseR * rng(`${salt}:${i}:rv`, 0.74, 1.14));
                // anchor: bottom of the blob sits at (a hair into) the ledge top so the liquid rests ON the rock
                const y = Math.round(top - r * 0.72 + Math.sin(i * 0.85 + baseR) * r * wob);
                blobs.push({ x: Math.round(x), y, r: Math.round(r) });
                x += step; i++;
            }
            if (blobs.length < 1) return null;
            return { kind, name: nameFor(kind), tint: tintFor(kind), blobs, ...bbox(blobs) };
        };
        // item C: a VERTICAL magma pipe/column \u2014 blobs stacked DOWNWARD from a ledge, optionally bending at an ELBOW.
        // Lets the deep liquids run vertically (true pipes/columns/elbows), not only as horizontal pools on the rock.
        const layVerticalPipe = (topY, px, depth, kind, salt) => {
            const baseR = rng(`${salt}:r`, 15, 32);
            // DIAGONAL liquid runs: roughly a third of pipes commit to a pronounced single-direction DIAGONAL (a steep slant
            // the whole length); the rest are multi-bend elbows (0..3 bends) whose segments now slant at a varied 22-45 degree
            // angle (diagF 0.4..1.0) rather than a fixed shallow jog. Lateral drift is clamped so a diagonal never runs absurdly far.
            const diagonal = rng(`${salt}:dg`, 0, 1) < 0.3;
            const diagF = diagonal ? rng(`${salt}:df`, 1.0, 1.6) : rng(`${salt}:df`, 0.4, 1.0);
            const startDir = rng(`${salt}:sd`, -1, 1) >= 0 ? 1 : -1;
            const bends = [];
            if (diagonal) bends.push({ y: topY + depth * 0.1, dir: startDir });                 // commit early, run diagonal
            else { const bendCount = Math.floor(rng(`${salt}:nb`, 0, 3.4)); for (let b = 0; b < bendCount; b++) bends.push({ y: topY + depth * ((b + 1) / (bendCount + 1)), dir: startDir * (b % 2 === 0 ? 1 : -1) }); }
            const blobs = []; let y = topY, i = 0, ex = 0; const step = Math.max(10, baseR * 0.7), exCap = Math.min(1100, depth * 0.85);
            while (y <= topY + depth) {
                const r = Math.max(11, baseR * rng(`${salt}:${i}:rv`, 0.72, 1.12));
                let dir = 0; for (const bd of bends) if (y > bd.y) dir = bd.dir;    // deepest passed bend wins
                ex = Math.max(-exCap, Math.min(exCap, ex + dir * step * diagF));    // slant sideways through each bend (clamped)
                blobs.push({ x: Math.round(px + ex + Math.sin(i * 0.7) * baseR * 0.28), y: Math.round(y), r: Math.round(r) });
                y += step; i++;
            }
            if (blobs.length < 2) return null;
            return { kind, name: nameFor(kind), tint: tintFor(kind), blobs, vertical: true, diagonal, ...bbox(blobs) };
        };
        // PROPER LAKES of varying depth: fill a basin region [x0,x1] with several stacked LAYERS of blobs down to `depth`,
        // narrowing toward the bottom for a true basin profile. The renderer's surface->deep gradient then reads it as a real
        // body of liquid with depth (not a thin surface skin). Works for all three kinds. Blob count is bounded (layers capped).
        const layLake = (top, x0, x1, kind, depth, salt) => {
            const w = x1 - x0; if (w < 120) return null;
            const surfR = rng(`${salt}:sr`, 38, Math.min(104, w * 0.11 + 40));
            const layers = Math.max(1, Math.min(7, Math.round(depth / (surfR * 0.78))));
            const stepX = Math.max(18, surfR * 0.5, w / 46);   // coarser steps on very wide lakes so the blob count stays bounded
            const MAXB = 220;
            const blobs = []; let i = 0;
            for (let ly = 0; ly < layers && blobs.length < MAXB; ly++) {
                const ry = top + surfR * 0.2 + ly * surfR * 0.78;
                const r = surfR * (1 - (ly / (layers + 1)) * 0.34);
                const inset = (ly / layers) * w * 0.17;                    // narrow toward the bottom (basin walls)
                for (let x = x0 + inset; x <= x1 - inset && blobs.length < MAXB; x += stepX) {
                    const yy = Math.round(ry + (ly === 0 ? Math.sin(i * 0.8 + surfR) * surfR * 0.12 : 0));
                    blobs.push({ x: Math.round(x), y: yy, r: Math.round(Math.max(12, r * rng(`${salt}:${ly}:${i}:rv`, 0.82, 1.08))) });
                    i++;
                }
            }
            if (blobs.length < 2) return null;
            return { kind, name: nameFor(kind), tint: tintFor(kind), blobs, lake: true, ...bbox(blobs) };
        };
        // Candidate rock surfaces in the deep + exotic-deep (chambers, shelves, halls, bedrock floors) \u2014 not shaft ledges.
        const plats = this.level.platforms.filter(p => p.y > 1700 && !p.shaft && p.w >= 90 && (p.deep || p.hall || (p.bedrock && p.y > 4000)));
        // Seeded shuffle so a capped number of features spreads uniformly across the WHOLE depth (manor, road, and the
        // long exotic sub-deep), not just the upper strata; broad floors/halls are always given their lakes first.
        const shuffled = plats.map((p, idx) => ({ p, k: rng(`shuf:${idx}`, 0, 1) })).sort((a, b) => a.k - b.k).map(o => o.p);
        const wide = shuffled.filter(p => p.w > 1700), narrow = shuffled.filter(p => p.w <= 1700);
        let pi = 0, features = 0; const CAP = 220;
        const placeOn = (p) => {
            const lower = p.y > BEDROCK_SEAL_Y;            // exotic sub-deep gets a denser, more dangerous sea
            if (p.w > 1700) {
                // very broad ledge / the abyss floor: several separate basins with DRY GAPS (kept passable). Some segments are
                // proper deep LAKES (multi-layer, varying depth); the rest stay thin surface basins. Lakes deepen in the sub-deep.
                const segs = 2 + Math.floor(rng(`p:${pi}:segs`, 0, 3.5));
                for (let s = 0; s < segs && features < CAP; s++) {
                    const segW = p.w / segs, sx0 = p.x + s * segW + rng(`p:${pi}:${s}:o`, 60, segW * 0.3);
                    const sx1 = sx0 + segW * rng(`p:${pi}:${s}:cv`, 0.32, 0.7);
                    const sk = pickKind(rng(`p:${pi}:${s}:k`, lower ? 0.12 : 0, 1));
                    const asLake = (sx1 - sx0) > 200 && rng(`p:${pi}:${s}:lk`, 0, 1) < 0.45;
                    const f = asLake
                        ? layLake(p.y, Math.round(sx0), Math.round(sx1), sk, Math.round(rng(`p:${pi}:${s}:dp`, 120, lower ? 620 : 420)), `p:${pi}:${s}`)
                        : layFeature(p.y, Math.round(sx0), Math.round(sx1), sk, `p:${pi}:${s}`);
                    if (f) { this.liquids.push(f); features++; }
                }
            } else {
                const kind = pickKind(rng(`p:${pi}:k`, lower ? 0.12 : 0, 1));
                const cover = rng(`p:${pi}:cv`, 0.34, 0.92);
                const span = p.w * cover, sx0 = p.x + (p.w - span) * rng(`p:${pi}:off`, 0.08, 0.92);
                const f = layFeature(p.y, Math.round(sx0), Math.round(sx0 + span), kind, `p:${pi}`);
                if (f) { this.liquids.push(f); features++; }
            }
            pi++;
        };
        for (const p of wide) { if (features >= CAP) break; placeOn(p); }       // broad floors always get their lakes
        for (const p of narrow) {                                               // the rest, sampled across all depths
            if (features >= CAP) break;
            const lower = p.y > BEDROCK_SEAL_Y;
            if (rng(`p:${pi}:roll`, 0, 1) < (lower ? 0.06 : 0.04) + Math.min(0.4, p.w / 2600)) placeOn(p);
            else pi++;
        }
        // item C: VERTICAL LIQUID PIPES \u2014 columns plunge from ledges through BOTH the regular deeps and the exotic sub-deep,
        // with multi-bend elbows (S-curves, switchbacks), occasional forking branches, and varied liquids (molten dominant,
        // luminous moon-ichor veins and green acid drips too). Real volcanic pipework hanging between the horizontal pools.
        const pipePlats = shuffled.filter(p => p.y > 2000 && p.y < EXOTIC_DEEP_FLOOR_Y - 900 && !p.shaft && p.w >= 120);
        let pipes = 0; const PIPECAP = 64;
        for (let pp = 0; pp < pipePlats.length && pipes < PIPECAP; pp++) {
            const p = pipePlats[pp];
            const lower = p.y > BEDROCK_SEAL_Y;
            if (rng(`pipe:${pp}:roll`, 0, 1) > (lower ? 0.5 : 0.22)) continue;       // denser pipework in the exotic sub-deep
            const floorBelow = EXOTIC_DEEP_FLOOR_Y;                                  // world bottom is the only hard floor; per-band depth caps keep pipes sane
            const maxDepth = Math.max(300, floorBelow - p.y - 200);                  // never plunge past the floor below
            const depth = Math.min(maxDepth, rng(`pipe:${pp}:d`, 420, lower ? 1900 : 950));
            const px = p.x + p.w * rng(`pipe:${pp}:x`, 0.2, 0.8);
            const pk = rng(`pipe:${pp}:k`, 0, 1) < 0.62 ? 'molten' : (rng(`pipe:${pp}:k2`, 0, 1) < 0.6 ? 'ichor' : 'acid');
            const f = layVerticalPipe(p.y, Math.round(px), Math.round(depth), pk, `pipe:${pp}`);
            if (f) { this.liquids.push(f); pipes++; }
            if (rng(`pipe:${pp}:br`, 0, 1) < 0.3) { const f2 = layVerticalPipe(p.y, Math.round(px + rng(`pipe:${pp}:bx`, 64, 170)), Math.round(depth * 0.6), pk, `pipe:${pp}:b`); if (f2) this.liquids.push(f2); }
        }
        // SAFETY: keep the breach DROP COLUMNS clear of liquid so the long fall to the abyss floor is a safe shaft, not
        // a death-dunk. Split each feature at the columns (so no connecting capsule bridges the cleared corridor).
        const breaches = (this.level && this.level.bedrockBreaches) || [];
        if (breaches.length) {
            const clearHalf = 270, carved = [];
            for (const lq of this.liquids) {
                let run = [];
                const flush = () => { if (run.length >= 1) carved.push({ kind: lq.kind, name: lq.name, tint: lq.tint, vertical: lq.vertical, diagonal: lq.diagonal, lake: lq.lake, blobs: run, ...bbox(run) }); run = []; };
                for (const o of lq.blobs) {
                    const inCol = o.y > BEDROCK_SEAL_Y && breaches.some(br => Math.abs(o.x - br.x) < clearHalf);
                    if (inCol) flush(); else run.push(o);
                }
                flush();
            }
            this.liquids = carved.filter(lq => lq.blobs.length >= 1);
        }
    }

    perish(reason) {
        // Retained as a thin wrapper: any "perish" is now a lost life rather than an instant soft-respawn.
        this.loseLife('fell', reason);
    }

    loseLife(cause, reason) {
        // The familiar has nine lives. Each death spends one; spend the ninth and the game ends.
        if (this._deathLock || (this._perishCd || 0) > 0) return;
        this._perishCd = 2.2;
        this._libSaveSeen();
        this.lives = (this.lives ?? 9) - 1;
        this.penalize(1200, this.player.x, this.player.y - 80, 'A LIFE SPENT');
        if (this.lives <= 0) {
            this.lives = 0;
            this._deathLock = true;
            this.playSfx('uiDeny', 0.95);
            this.flashMessage('The ninth life is spent. The house must engage a new cat.');
            this.handleGameOver();
            return;
        }
        this.playSfx('uiDeny', 0.85);
        this.health = this.maxHealth || 100;
        this.stretchPower = 100;
        this.player.vx = 0; this.player.vy = 0;
        this.player.reset(Math.max(380, this.currentRoom * ROOM_WIDTH + 120), 840);
        const word = this.lives === 1 ? 'life' : 'lives';
        const flavor = cause === 'liquid' ? 'The deep liquids drag you under.' : cause === 'fell' ? (reason || 'You fall clean off the world.') : 'You are administratively unmade.';
        this.showDialogue(`${flavor}  (${this.lives} ${word} remaining of nine.)`, 4600);
    }

    handleGameOver() {
        // End the run on the spent ninth life. Mirror the victory path: show the run-summary card (death variant) with
        // the world frozen for a few seconds, THEN record initials if the score qualifies, else fall back to the title.
        if (this.audio.currentMusic) this.audio.currentMusic.pause();
        this.keys = {};
        this.runDead = true;                                 // freezes update + shows drawCompletionOverlay (death variant)
        this.playSfx('uiDeny', 0.6);
        const qualifies = this.score > 0 && this.qualifiesForHighScore(this.score);
        if (qualifies) {
            this.pendingScoreEntry = this.buildScoreEntry('CAT');
            this.initialEntry = { letters: ['C', 'A', 'T'], index: 0, charIndexes: [2, 0, 19] };
            this.previousGameMode = GAME_MODE.ATTRACT;
            setTimeout(() => { if (this.runDead) { this.gameMode = GAME_MODE.INITIALS; this.flashMessage('GAME OVER \u2014 your service qualifies for the rolls; record your initials.'); } }, 5200);
        } else {
            setTimeout(() => { if (this.runDead) { this.runDead = false; this.gameMode = GAME_MODE.ATTRACT; this.previousGameMode = GAME_MODE.ATTRACT; this.attractPageIndex = 0; this.attractTimer = 0; } }, 5200);
        }
    }

    generateDivineUpdrafts() {
        // RARE, GRAND \u201cdivine\u201d thermals \u2014 genuinely strong vents that blow the cat a good way up past the cloud-cover
        // (never all the way to the false ceiling). At most six per era map; horizontal positions are re-randomised every
        // session (Math.random, not the era seed) so they are never in the same place twice. Same base updraft entity as the
        // ordinary thermals (axis 'v'); the divine flag only raises the lift and gives a warm, far more pronounced glow.
        if (!this.updrafts) this.updrafts = [];
        const N = 6, seg = WORLD_WIDTH / N;
        const bottom = Math.round(EXOTIC_SKY_TOP + 200);                            // base just under the cloud-cover, so a cat on the clouds is caught
        for (let i = 0; i < N; i++) {
            const x = Math.round(seg * i + 700 + Math.random() * (seg - 1400));     // one per segment -> spread across the whole map, fresh each run
            const top = Math.round(FALSE_HEIGHT_CEIL + 12500 + Math.random() * 4500); // apex ceiling: well beyond the clouds, ~40-50%% up, never the true top
            this.updrafts.push({ axis: 'v', x, w: Math.round(280 + Math.random() * 150), top, bottom, lift: 5200, maxRise: 1850, tone: 'divine', divine: true, kind: 'halo', phase: Math.random() * 6.28 });
        }
    }
    drawUpdrafts() {
        if (!this.updrafts || !this.updrafts.length) return;
        const ctx = this.ctx, cam = this.camera, t = Date.now() / 1000;
        for (const u of this.updrafts) {
            if (u.x + u.w * 0.5 < cam.x - 80 || u.x - u.w * 0.5 > cam.x + DESIGN_WIDTH + 80) continue;
            if (u.bottom < cam.y - 80 || u.top > cam.y + DESIGN_HEIGHT + 80) continue;
            if (u.divine) {                                            // GRAND divine thermal: a warm shaft of \u201cheaven\u201d light, far more pronounced than the ordinary gold draft
                const h = u.bottom - u.top, x0 = u.x - u.w / 2, cx = u.x;
                ctx.save();
                ctx.globalCompositeOperation = 'lighter';
                const g = ctx.createLinearGradient(x0, 0, x0 + u.w, 0);  // broad warm wash, brightest mid-shaft
                g.addColorStop(0, 'rgba(255,206,120,0.02)'); g.addColorStop(0.5, 'rgba(255,238,198,0.34)'); g.addColorStop(1, 'rgba(255,206,120,0.02)');
                ctx.fillStyle = g; ctx.fillRect(x0, u.top, u.w, h);
                const gc = ctx.createLinearGradient(cx - u.w * 0.2, 0, cx + u.w * 0.2, 0);   // white-hot core
                gc.addColorStop(0, 'rgba(255,255,244,0)'); gc.addColorStop(0.5, 'rgba(255,253,238,0.26)'); gc.addColorStop(1, 'rgba(255,255,244,0)');
                ctx.fillStyle = gc; ctx.fillRect(cx - u.w * 0.2, u.top, u.w * 0.4, h);
                const bloom = ctx.createRadialGradient(cx, u.bottom, 4, cx, u.bottom, u.w);  // warm bloom at the base where the cat is taken up
                bloom.addColorStop(0, 'rgba(255,246,210,0.55)'); bloom.addColorStop(0.5, 'rgba(255,216,132,0.2)'); bloom.addColorStop(1, 'rgba(255,200,110,0)');
                ctx.fillStyle = bloom; ctx.beginPath(); ctx.ellipse(cx, u.bottom, u.w, u.w * 0.6, 0, 0, Math.PI * 2); ctx.fill();
                ctx.shadowColor = 'rgba(255,228,150,0.9)'; ctx.shadowBlur = 12;
                ctx.strokeStyle = 'rgba(255,240,182,0.72)'; ctx.lineWidth = 2.6;
                const Nm = Math.max(12, Math.min(46, Math.round(h / 40)));
                for (let i = 0; i < Nm; i++) {                          // bright golden motes streaming upward
                    const sx = x0 + (Math.sin(i * 12.9898 + u.phase) * 0.5 + 0.5) * u.w;
                    const speed = 320 + (i % 5) * 64;
                    const yy = u.bottom - ((t * speed + i * 53.13 + u.phase * 40) % h);
                    const wob = Math.sin(t * 2.2 + i) * (u.w * 0.14);
                    const len = 22 + (i % 4) * 14;
                    ctx.beginPath(); ctx.moveTo(sx + wob, yy); ctx.lineTo(sx + wob, yy + len); ctx.stroke();
                }
                ctx.shadowBlur = 0;
                ctx.strokeStyle = 'rgba(255,236,170,0.42)'; ctx.lineWidth = 3;
                for (let cyc = 0; cyc < 5; cyc++) {                     // bold ascending chevrons \u2014 the way up
                    const cyy = u.bottom - ((t * 130 + cyc * (h / 5)) % h);
                    ctx.beginPath(); ctx.moveTo(cx - u.w * 0.34, cyy + 18); ctx.lineTo(cx, cyy); ctx.lineTo(cx + u.w * 0.34, cyy + 18); ctx.stroke();
                }
                ctx.restore();
                continue;
            }
            const spark = u.kind === 'spark';
            // per-realm palette: violet for the false deep's sideways winds, gold for the false height's thermals, blue/gold for the charted heights
            const mid = u.tone === 'violet' ? 'rgba(196,128,255,0.12)' : u.tone === 'gold' ? 'rgba(255,228,156,0.12)' : (spark ? 'rgba(255,236,170,0.11)' : 'rgba(190,225,255,0.11)');
            const streak = u.tone === 'violet' ? 'rgba(212,156,255,0.5)' : u.tone === 'gold' ? 'rgba(255,238,176,0.55)' : (spark ? 'rgba(255,224,140,0.5)' : 'rgba(200,232,255,0.5)');
            const chev = u.tone === 'violet' ? 'rgba(212,156,255,0.17)' : u.tone === 'gold' ? 'rgba(255,232,156,0.18)' : (spark ? 'rgba(255,224,140,0.16)' : 'rgba(200,232,255,0.16)');
            if (u.axis === 'h') {
                const x0 = u.x - u.w / 2, yMid = (u.top + u.bottom) / 2, th = u.bottom - u.top;
                const g = ctx.createLinearGradient(x0, 0, x0 + u.w, 0);                // horizontal wash, brightest mid-channel
                g.addColorStop(0, 'rgba(220,240,255,0.01)'); g.addColorStop(0.5, mid); g.addColorStop(1, 'rgba(220,240,255,0.01)');
                ctx.fillStyle = g; ctx.fillRect(x0, u.top, u.w, th);
                ctx.save(); ctx.globalCompositeOperation = 'lighter';
                const N = Math.max(6, Math.min(30, Math.round(u.w / 64)));
                for (let i = 0; i < N; i++) {                                          // motes streaking SIDEWAYS along the flow
                    const sy = u.top + (Math.sin(i * 12.9898 + u.phase) * 0.5 + 0.5) * th;
                    const speed = (210 + (i % 5) * 46) * u.dir;
                    const xx = x0 + ((((t * speed + i * 53.13 + u.phase * 40) % u.w) + u.w) % u.w);
                    const wob = Math.sin(t * 2 + i) * (th * 0.18);
                    const len = (16 + (i % 4) * 11) * u.dir;
                    ctx.strokeStyle = streak; ctx.lineWidth = 2; ctx.beginPath();
                    ctx.moveTo(xx, sy + wob); ctx.lineTo(xx - len, sy + wob); ctx.stroke();
                }
                ctx.restore();
                ctx.strokeStyle = chev; ctx.lineWidth = 2;
                for (let cyc = 0; cyc < 4; cyc++) {                                    // chevrons pointing the way the wind blows
                    const cxx = x0 + ((((t * 92 * u.dir + cyc * (u.w / 4)) % u.w) + u.w) % u.w);
                    ctx.beginPath();
                    ctx.moveTo(cxx - u.dir * 14, yMid - th * 0.3); ctx.lineTo(cxx, yMid); ctx.lineTo(cxx - u.dir * 14, yMid + th * 0.3); ctx.stroke();
                }
            } else {
                const h = u.bottom - u.top, x0 = u.x - u.w / 2;
                const g = ctx.createLinearGradient(0, u.bottom, 0, u.top);
                g.addColorStop(0, 'rgba(200,230,255,0.015)'); g.addColorStop(0.5, mid); g.addColorStop(1, 'rgba(220,240,255,0.01)');
                ctx.fillStyle = g; ctx.fillRect(x0, u.top, u.w, h);
                ctx.save(); ctx.globalCompositeOperation = 'lighter';
                const N = Math.max(6, Math.min(28, Math.round(h / 58)));
                for (let i = 0; i < N; i++) {                                          // rising motes looping up the column
                    const sx = x0 + (Math.sin(i * 12.9898 + u.phase) * 0.5 + 0.5) * u.w;
                    const speed = 210 + (i % 5) * 46;
                    const yy = u.bottom - ((t * speed + i * 53.13 + u.phase * 40) % h);
                    const wob = Math.sin(t * 2 + i) * (u.w * 0.12);
                    const len = 16 + (i % 4) * 11;
                    ctx.strokeStyle = streak; ctx.lineWidth = 2; ctx.beginPath();
                    ctx.moveTo(sx + wob, yy); ctx.lineTo(sx + wob, yy + len); ctx.stroke();
                }
                ctx.restore();
                ctx.strokeStyle = chev; ctx.lineWidth = 2;
                for (let cyc = 0; cyc < 4; cyc++) {                                    // faint upward chevrons hinting the flow
                    const cyy = u.bottom - ((t * 92 + cyc * (h / 4)) % h);
                    ctx.beginPath();
                    ctx.moveTo(u.x - u.w * 0.3, cyy + 14); ctx.lineTo(u.x, cyy); ctx.lineTo(u.x + u.w * 0.3, cyy + 14); ctx.stroke();
                }
            }
        }
    }
    drawDeepLiquids() {
        if (!this.liquids) return; // hazards must always be visible\u2014never hidden by the perf governor
        const ctx = this.ctx, t = Date.now() / 1000, lean = this.perfLevel >= 2;
        const camL = this.camera.x - 80, camR = this.camera.x + DESIGN_WIDTH + 80;
        const camT = this.camera.y - 80, camB = this.camera.y + DESIGN_HEIGHT + 80;
        for (const lq of this.liquids) {
            if (lq.x + lq.w < camL || lq.x > camR || lq.y + lq.h < camT || lq.y > camB) continue;
            const molten = lq.kind === 'molten', acid = lq.kind === 'acid';
            const surf = molten ? '#ffd76a' : acid ? '#d2ff8a' : '#e8faff';
            const mid = molten ? '#b8260a' : acid ? '#2f8a23' : '#3a4f8c';
            const deep = molten ? '#2a0a04' : acid ? '#0c2c08' : '#0e1430';
            ctx.save();
            ctx.shadowColor = lq.tint; ctx.shadowBlur = lean ? 8 : 18;
            // 1) BODY: the union of the blobs + the capsules linking consecutive blobs reads as one curvy, connected
            // ribbon (a river / magma-pipe). Filled with a vertical gradient from a bright surface into darkness.
            const g = ctx.createLinearGradient(0, lq.y, 0, lq.y + lq.h);
            g.addColorStop(0, lq.tint); g.addColorStop(0.22, mid); g.addColorStop(1, deep);
            ctx.fillStyle = g; ctx.strokeStyle = g; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
            const blobs = lq.blobs;
            // connecting capsules (thick strokes between centres)
            for (let i = 1; i < blobs.length; i++) {
                const a = blobs[i - 1], b = blobs[i];
                ctx.lineWidth = Math.min(a.r, b.r) * 1.7;
                ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
            }
            // blob circles, each with a gentle living wobble
            for (let i = 0; i < blobs.length; i++) {
                const b = blobs[i], wob = 1 + Math.sin(t * (molten ? 2.4 : 1.5) + i * 0.9 + b.x * 0.01) * 0.06;
                ctx.beginPath(); ctx.arc(b.x, b.y, b.r * wob, 0, Math.PI * 2); ctx.fill();
            }
            // 2) SURFACE SHEEN: a bright cap arc on the upper side of each pool node
            if (!lean) {
                ctx.shadowBlur = 14; ctx.globalAlpha = 0.8; ctx.strokeStyle = surf; ctx.lineWidth = 3.5;
                for (const b of blobs) {
                    if (b.r < 46) continue; // only the wider pool nodes get a sheen
                    ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.86, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
                }
                // caustic filaments over pool nodes (kind-keyed generated overlay; faint)
                const caus = molten ? this.assets.fxCausLava : acid ? this.assets.fxCausAcid : this.assets.fxCausIchor;
                if (caus && this.perfLevel < 2) {
                    ctx.globalAlpha = 0.42;
                    for (const b of blobs) { if (b.r < 60) continue; ctx.drawImage(caus, b.x - b.r, b.y - 22, b.r * 2, 44); }
                }
            }
            // 3) MOTES rising off the pool nodes
            if (this.perfLevel < 2) {
                ctx.shadowBlur = 8; ctx.globalAlpha = 0.6; ctx.fillStyle = molten ? '#ffb24d' : acid ? '#c2ff7a' : '#cfe8ff';
                for (let i = 0; i < blobs.length; i++) {
                    const b = blobs[i]; if (b.r < 50) continue;
                    const mx = b.x + Math.sin(t * 1.3 + i) * b.r * 0.4;
                    const my = b.y - 6 - ((t * (molten ? 30 : 14) + i * 50) % 80);
                    ctx.beginPath(); ctx.arc(mx, my, molten ? 3 : 2.2, 0, Math.PI * 2); ctx.fill();
                }
            }
            // 4) VERTICAL FLOW \u2014 a magma PIPE plunges, so stream bright droplets DOWNWARD along its course to read as
            // falling flow (this is what distinguishes a vertical pipe from a still horizontal pool).
            if (lq.vertical && !lean && blobs.length >= 2) {
                ctx.shadowBlur = 10; ctx.fillStyle = surf;
                const x0 = blobs[0].x, y0 = blobs[0].y, x1 = blobs[blobs.length - 1].x, y1 = blobs[blobs.length - 1].y;
                for (let k = 0; k < 6; k++) {
                    const f = (t * 0.35 + k / 6) % 1; // 0..1 travels down the pipe, looping
                    const fx = x0 + (x1 - x0) * f + Math.sin((y0 + (y1 - y0) * f) * 0.06) * 4, fy = y0 + (y1 - y0) * f;
                    ctx.globalAlpha = 0.7 * (1 - Math.abs(f - 0.5) * 0.6);
                    ctx.beginPath(); ctx.arc(fx, fy, 3.4, 0, Math.PI * 2); ctx.fill();
                }
            }
            ctx.restore();
        }
    }

    startLoop() {
        let lastTime = performance.now();
        const loop = (time) => {
            const frameMs = time - lastTime;
            const dt = Math.min(frameMs / 1000, 0.033);
            lastTime = time;
            this.trackPerf(frameMs);
            try { this.updateMusic(); } catch (_) {}
            try { this.update(dt); } catch (e) { if (!this._updErrLogged) { console.warn('update error (loop continues):', e); this._updErrLogged = true; } }
            // FRAMESKIP (MAME-style): always simulate, but render only every (frameSkip+1)th frame so skipped frames free a
            // large render budget while gameplay stays full-speed. The freed budget is spent on detail via perfCeil below.
            // Drawing is wrapped so a single bad frame can never halt the rAF loop (which would freeze the attract auto-advance).
            try {
                if (this.frameSkip > 0) {
                    if (this.frameSkipCounter <= 0) { this.draw(); this.frameSkipCounter = this.frameSkip; }
                    else this.frameSkipCounter--;
                } else {
                    this.draw();
                }
            } catch (e) { if (!this._drawErrLogged) { console.warn('draw error (loop continues):', e); this._drawErrLogged = true; } }
            requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
    }

    addShake(mag) { this.shakeMag = Math.min((this.shakeMag || 0) + mag, 30); }

    spawnSparks(x, y, col = '#ffd9a0', count = 8, speed = 260) {
        if (this.perfLevel >= 3) return;                       // lean mode sheds particles
        const n = this.perfLevel >= 1 ? Math.ceil(count * 0.5) : count;
        for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.8);
            this.sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: 0.32 + Math.random() * 0.26, max: 0.58, col, size: 1.5 + Math.random() * 2.4 });
        }
        if (this.sparks.length > 400) this.sparks.splice(0, this.sparks.length - 400);
    }

    updateJuice(realDt) {
        this.shakeMag = Math.max(0, (this.shakeMag || 0) * Math.pow(0.0025, realDt)); // ~fast exponential decay
        if (this.shakeMag < 0.25) this.shakeMag = 0;
        const arr = this.sparks;
        for (let i = arr.length - 1; i >= 0; i--) {
            const s = arr[i]; s.life -= realDt;
            if (s.life <= 0) { arr.splice(i, 1); continue; }
            s.x += s.vx * realDt; s.y += s.vy * realDt; s.vy += 720 * realDt; s.vx *= 0.92;
        }
    }

    drawSparks() {
        if (!this.sparks.length) return;
        const ctx = this.ctx;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const s of this.sparks) {
            const a = Math.max(0, Math.min(1, s.life / s.max));
            ctx.globalAlpha = a;
            ctx.strokeStyle = s.col; ctx.lineWidth = s.size;
            ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * 0.018, s.y - s.vy * 0.018); ctx.stroke();
        }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        ctx.restore();
    }

    trackPerf(frameMs) {
        const p = this.perf;
        // Ignore stalls/tab-switches (huge frames) so one hiccup doesn't trip the governor.
        if (frameMs > 0 && frameMs < 200) p.ema = p.ema * 0.9 + frameMs * 0.1;
        p.frames++;
        if (this.gameMode !== GAME_MODE.PLAYING) return;
        if (p.frames - p.lastEval < 40) return; // evaluate ~every 40 frames
        p.lastEval = p.frames;
        if (p.ema > 23 && this.perfLevel < (this.perfCeil ?? 3)) {
            // Sustained < ~43 fps: shed decorative load a step and hard-compact transient state.
            this.setPerfLevel(this.perfLevel + 1);
            this.reassertPerformance();
        } else if (p.ema < 16 && this.perfLevel > 0 && p.frames - p.lastChange > 180) {
            // Sustained > ~62 fps: restore a step of detail. Recovers readily so the governor doesn't get STUCK lean
            // in the dense deeps/heights/exotic realms and strip them of all their structural detail.
            this.setPerfLevel(this.perfLevel - 1);
        }
    }

    setPerfLevel(n) {
        n = Math.max(0, Math.min(this.perfCeil ?? 3, n)); // frameskip lowers perfCeil, which forces detail back on
        if (n === this.perfLevel) return;
        const up = n > this.perfLevel;
        this.perfLevel = n;
        this.perf.lastChange = this.perf.frames;
        const labels = ['full detail', 'high detail', 'medium detail', 'lean'];
        this.flashMessage(up
            ? `Adaptive detail lowered to ${labels[n]} to keep the manor smooth (it will restore when the frame-rate recovers).`
            : `Frame-rate recovered \u2014 adaptive detail restored to ${labels[n]}.`);
    }

    cycleFrameSkip() {
        // MAME-style frameskip toggle (the F key): 0 \u2192 1 \u2192 ... \u2192 12 \u2192 back to 0. Each step renders one fewer frame in
        // (skip+1), freeing render budget, and LOWERS the governor's detail ceiling so that freed budget is spent showing
        // more, not banked. At high frameskip the governor is pinned to full detail \u2014 the MAME trade: choppier picture, richer scene.
        this.frameSkip = (this.frameSkip + 1) % 13;
        this.frameSkipCounter = 0;
        this.perfCeil = this.frameSkip >= 9 ? 0 : this.frameSkip >= 5 ? 1 : this.frameSkip >= 2 ? 2 : 3;
        if (this.perfLevel > this.perfCeil) this.setPerfLevel(this.perfCeil); // spend the new headroom at once
        this.flashMessage(this.frameSkip === 0
            ? 'Frameskip OFF \u2014 rendering every frame.'
            : `Frameskip ${this.frameSkip} \u2014 drawing 1 of ${this.frameSkip + 1} frames; detail ceiling ${['lean', 'medium', 'high', 'full'][3 - (this.perfCeil)] || 'full'} (the cat still moves every frame).`);
    }

    reassertPerformance() {
        // One-shot hard cleanup of anything that may have crept up, called when the governor sheds a level.
        this.pruneEntities();
        compactInPlace(this.bullets, KEEP_LIVE);
        compactInPlace(this.shotDrops, KEEP_DROP);
        compactInPlace(this.scorePopups, KEEP_LIVE);
        compactInPlace(this.magicBursts, KEEP_LIVE);
        if (this.spies.length > 40) this.spies = this.spies.filter(s => !(s.gone && (s.flee || 0) <= 0));
        if (this.floorPassages.length > 40) this.floorPassages = this.floorPassages.slice(-36);
    }

    pruneEntities() {
        // Dead enemies were never removed, so this.entities grew without bound, dragging every per-frame
        // pass (cull packing, filters, draws) down over time. Compact in place (no allocation) each frame.
        const ents = this.entities;
        let w = 0;
        for (let r = 0; r < ents.length; r++) {
            const e = ents[r];
            if (e === this.player || !e.dead) ents[w++] = e;
        }
        ents.length = w;
    }

    countEnemies(flag, minX) {
        // Allocation-free replacement for repeated this.entities.filter(...).length on the hot path.
        const ents = this.entities;
        let c = 0;
        for (let i = 0; i < ents.length; i++) {
            const e = ents[i];
            if (!(e instanceof Enemy) || e.dead) continue;
            if (flag === 'ally') { if (e.ally) c++; }
            else if (flag === 'inf') { if (e.infiltrator) c++; }
            else if (flag === 'rallied') { if (e.ally && e.rallied) c++; }
            else if (flag === 'hench') { if (!e.ally && !e.infiltrator && !e.miniboss && e.x > minX) c++; }
        }
        return c;
    }

    weightedAllegiance() {
        // Like countEnemies but SUMS swing weight: a swayed great power (miniboss) is worth several common units, so
        // enlisting one shifts the end-battle far more than a common ally/infiltrator. Common units default to weight 1.
        const ents = this.entities; let infW = 0, allyW = 0, infMini = 0, allyMini = 0;
        for (let i = 0; i < ents.length; i++) {
            const e = ents[i]; if (!(e instanceof Enemy) || e.dead) continue;
            if (e.infiltrator) { infW += (e.swingWeight || 1); if (e.miniboss) infMini++; }
            else if (e.ally) { allyW += (e.swingWeight || 1); if (e.miniboss) allyMini++; }
        }
        return { infW, allyW, infMini, allyMini };
    }

    marshalEnlistedMinibosses(bf) {
        // Bring every enlisted GREAT POWER to the siege line so it both fights and is plainly SEEN in the armies:
        // rallied ones flank the lord (house), turned ones loom behind the rival (enemy).
        const ents = this.entities; let na = 0, ni = 0;
        for (let i = 0; i < ents.length; i++) {
            const e = ents[i]; if (!(e instanceof Enemy) || e.dead || !e.miniboss) continue;
            if (e.ally) { e.x = bf.lord.x - 170 - na * 130; e.y = 720 - (na % 2) * 70; e.skirmish = true; e.faction = 'house'; e.behavior = 'guardian'; na++; }
            else if (e.infiltrator) { e.x = bf.boss.x + 170 + ni * 130; e.y = 580 + (ni % 2) * 70; e.skirmish = true; e.faction = 'enemy'; e.behavior = 'guardian'; ni++; }
        }
        bf.greatAllies = na; bf.greatInfiltrators = ni;
        if (na || ni) this.flashMessage(`Great powers take the field \u2014 ${na} for the house, ${ni} against. The siege will feel their weight.`);
    }

    computeCullMask() {
        // One pass producing a per-entity cull byte: bit0 = inside the update box (player-centered),
        // bit1 = inside the camera draw box. Uses WASM when available, else an equivalent JS loop.
        const ents = this.entities;
        const n = ents.length;
        const px = this.player.x, py = this.player.y;
        const camL = this.camera.x - 760, camT = this.camera.y - 760;
        const camR = this.camera.x + DESIGN_WIDTH + 760, camB = this.camera.y + DESIGN_HEIGHT + 760;
        if (this.cullWasm && n <= 16384) {
            const xy = this.cullWasm.xy;
            for (let i = 0; i < n; i++) { const e = ents[i]; xy[i * 2] = e.x; xy[i * 2 + 1] = e.y; }
            this.cullWasm.fn(n, px, py, 2600, 1600, camL, camT, camR, camB);
            return this.cullWasm.mask; // first n bytes valid
        }
        let mask = this._cullFallback;
        if (mask.length < n) { mask = this._cullFallback = new Uint8Array(Math.max(n, mask.length * 2)); }
        for (let i = 0; i < n; i++) {
            const e = ents[i];
            let b = 0;
            if (Math.abs(e.x - px) < 2600 && Math.abs(e.y - py) < 1600) b |= 1;
            if (e.x >= camL && e.x <= camR && e.y >= camT && e.y <= camB) b |= 2;
            mask[i] = b;
        }
        return mask;
    }

    regionLabelAt(x, y) {
        // Map a world position to a named region for signposting. Vertical bands (top -> bottom) over the existing
        // constants, split by manor-interior vs the long road horizontally. Names are evocative, era-agnostic.
        const road = x >= MANOR_INTERIOR_WIDTH;
        if (y < FALSE_HEIGHT_CEIL + 2200) return 'The False Firmament';
        if (y < EXOTIC_SKY_TOP + 1600) return 'The Aether Marches';
        if (y < HEIGHT_CEIL) return 'The Upper Air';
        if (y < -300) return road ? 'The Coach-Road Heights' : 'The Spires & Rooftops';
        if (y < 1180) return road ? this._roadBandLabel(x) : 'The Manor';
        if (y < DEEP_FLOOR_Y) return road ? 'The Buried Road' : 'The Crypt & Cellars';
        if (y < EXOTIC_DEEP_FLOOR_Y) return 'The Exotic Sub-Deep';
        return 'The False Bottom';
    }

    _roadBandLabel(x) {
        const r = (x - MANOR_INTERIOR_WIDTH) / Math.max(1, WORLD_WIDTH - MANOR_INTERIOR_WIDTH);
        return r < 0.34 ? 'The Coach Road' : r < 0.67 ? 'The Market Town' : 'The Open Country';
    }

    updateRegionSign(dt) {
        const rl = this.regionLabelAt(this.player.x, this.player.y);
        if (this.mapRegionsSeen) this.mapRegionsSeen.add(rl);   // discovered for the survey map
        if (rl !== this.currentRegionLabel) {
            this.currentRegionLabel = rl;
            if (this._regionSeen) this.regionBanner = { text: rl, timer: 3.0, max: 3.0 };   // skip the spawn label so it never flashes on load
            this._regionSeen = true;
        }
        if (this.regionBanner) { this.regionBanner.timer -= dt; if (this.regionBanner.timer <= 0) this.regionBanner = null; }
    }

    drawRegionSign() {
        if (!this.regionBanner) return;
        const b = this.regionBanner, ctx = this.ctx;
        const a = Math.max(0, Math.min(Math.min(1, (b.max - b.timer) / 0.4), Math.min(1, b.timer / 0.7)));  // fade in 0.4s, hold, fade out 0.7s
        ctx.save();
        ctx.globalAlpha = a; ctx.textAlign = 'center';
        const cx = DESIGN_WIDTH / 2, cy = 134;
        ctx.fillStyle = '#cdbfa6'; ctx.font = '15px Special Elite';
        ctx.fillText('\u2014  now entering  \u2014', cx, cy - 30);
        ctx.fillStyle = '#f3e6c6'; ctx.font = '34px Special Elite';
        ctx.fillText(b.text, cx, cy + 6);
        const w = Math.min(560, ctx.measureText(b.text).width + 80);
        ctx.strokeStyle = '#9c8f76'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(cx - w / 2, cy + 22); ctx.lineTo(cx + w / 2, cy + 22); ctx.stroke();
        ctx.restore();
    }

    update(dt) {
        this.attractTimer += dt;
        this.demoTimer += dt;
        if (this.gameMode === GAME_MODE.ATTRACT) {
            this.updateTitleMinibosses(dt);
            if (this.attractTimer > 12.5) {
                this.attractTimer = 0;
                this._explFreeze = null; this._explScroll = 0;   // page advanced -> resume the explanation step cycle from the top
                this.attractPageIndex = (this.attractPageIndex + 1) % ATTRACT_PAGES.length;
            }
            return;
        }
        if (this.gameMode === GAME_MODE.INTERLUDE) {
            if (this.interlude) {
                this.interlude.timer += dt;
                if (this.interlude.timer > 11) this.proceedToNextEra();
            }
            return;
        }
        if (this.gameMode === GAME_MODE.LIBRARY) { if (this._lib) { this._lib.t += dt; this._lib.spin *= Math.max(0, 1 - dt * 6); } return; }
        if (this.gameMode === GAME_MODE.PAUSED || this.gameMode === GAME_MODE.COMMANDS || this.gameMode === GAME_MODE.INITIALS || this.gameMode === GAME_MODE.MAP) return;
        if (this.gameComplete || this.runDead) return;
        this.updateJuice(dt);                                   // shake + sparks step on REAL time
        if (this.hitStop > 0) { this.hitStop = Math.max(0, this.hitStop - dt); dt *= 0.18; } // brief whole-sim slow on heavy hits
        this.handleRoomTracking(dt);
        this.updateRegionSign(dt);
        this.handlePowerups(dt);
        this.handleAttack(dt);
        this.handleMagic(dt);
        this.handleShoot(dt);
        this.updateBullets(dt);
        this.updateEnemyBullets(dt);
        this.updateOptions(dt);
        this.updateShotDrops(dt);
        this.updateSpies(dt);
        this.updateInfiltrators(dt);
        this.updateLordAllies(dt);
        this.updateRetinueBarks(dt);
        this.updateEstateDrain(dt);
        this.updateLordInterventions(dt);
        this.updateGuestAudience(dt);
        this.updateLordPresence(dt);
        this.updateConsortPresence(dt);
        if (this.bossFight) this.updateBossFight(dt);
        this.checkStretchSecretHits();
        this.updateMagicBursts(dt);
        this.updateScorePopups(dt);
        this.comboTimer = Math.max(0, this.comboTimer - dt);
        this.clawChainTimer = Math.max(0, this.clawChainTimer - dt);
        this.passageCooldown = Math.max(0, this.passageCooldown - dt);
        this.passageHintCooldown = Math.max(0, this.passageHintCooldown - dt);
        if (this.comboTimer <= 0) this.comboCount = 0;
        if (this.clawChainTimer <= 0) this.clawChain = 0;

        if (!this.activePowerups.clockworkPlum && !this.isPossessed && Math.random() < this.getPossessionChance()) this.triggerPossession();
        if (this.isPossessed) {
            this.possessionTimer -= dt;
            const task = this.possessionTask;
            if (task && !task.resolved) {
                if (task.type === 'defense' && task.entity && !task.entity.dead && Math.hypot(this.player.x - task.entity.x, this.player.y - task.entity.y) < 96) {
                    task.resolved = true;
                    this.resolvePossessionDefense(task.entity);
                    this.creditPossessedService();
                    this.possessionTimer = Math.min(this.possessionTimer, 0.7);
                } else if (task.type === 'mundane' && task.entity && task.entity.resolved) {
                    task.resolved = true; // the lesser-folk proximity check handled the (dark) outcome
                    this.creditPossessedService();
                    this.possessionTimer = Math.min(this.possessionTimer, 0.7);
                } else if (task.type === 'guest' && Math.hypot(this.player.x - task.targetX, this.player.y - task.targetY) < 120) {
                    task.resolved = true;
                    this.resolvePossessionGuest(task);
                    this.creditPossessedService();
                    this.possessionTimer = Math.min(this.possessionTimer, 0.7);
                }
            }
            if (this.possessionTimer <= 0) {
                this.isPossessed = false;
                this.possessionTask = null;
                this.playSfx('possessionEnd', 0.75);
            }
        }
        this.setMusicForCurrentRegion();

        const cullU = this.computeCullMask();
        for (let i = 0; i < this.entities.length; i++) { const entity = this.entities[i]; if (entity === this.player || (cullU[i] & 1)) entity.update(dt, this); }
        this.pruneEntities();
        this.resolveGateBlocking();
        this.resolveHiddenBlockBlocking();
        this.resolveFormationBlocking();
        this.updateFormationCrawlers(dt);
        this.checkFloorPassages();
        this.checkPickups();
        this.checkHouseNeeds();
        this.checkConcerns();
        if (!this._mundaneGateAnnounced && this.concernScore.mundane >= 35) { this._mundaneGateAnnounced = true; this.flashMessage('Mundane Service 35 \u2014 the servants will now unlatch a corridor shortcut for you.'); }
        if (!this._arcaneGateAnnounced && this.concernScore.arcane >= 38) { this._arcaneGateAnnounced = true; this.flashMessage('Arcane Service 38 \u2014 the witch-post will now bend space into a shortcut for you.'); }
        this.checkLesserFolkInteractions();
        this.checkRoomClearBonus();
        this.checkGuestChatter(dt);

        if (this.player.x > WORLD_WIDTH - 260 && this.inventory.needs >= 2 && !this.bossFight && !this.bossResolved) this.startBossFight();
        if (this.health <= 0) this.loseLife('health');

        // Deep hazards: the bedrock can no longer kill by impact, but the molten and moon-ichor seas at the bottom
        // can, and a rare bottomless gap can drop you clean off the world. Mirror Step's phase negates them.
        this.updateSkirmishShots(dt);
        this._levyMsgCd = Math.max(0, (this._levyMsgCd || 0) - dt);
        this._arcMsgCd = Math.max(0, (this._arcMsgCd || 0) - dt);
        this._perishCd = Math.max(0, (this._perishCd || 0) - dt);
        // Announce each distinct deep biome layer as the cat crosses into it (manor and road have their own names).
        if (this.player.y > BEDROCK_SEAL_Y + 120) {
            if (this._deepBand !== 'EX') { this._deepBand = 'EX'; this.flashMessage(EXOTIC_DEEP_BARKS[(this._exDeepBark = ((this._exDeepBark || 0) + 1)) % EXOTIC_DEEP_BARKS.length]); }
        } else if (this.player.y > 1700) {
            const onRoad = this.player.x >= MANOR_INTERIOR_WIDTH;
            const band = this.player.y < 2200 ? 0 : this.player.y < 3400 ? 1 : 2;
            const key = (onRoad ? 'R' : 'M') + band;
            if (this._deepBand !== key) {
                this._deepBand = key;
                const names = onRoad ? (ROAD_DEEP_BIOME_NAMES[this.eraIndex] || ROAD_DEEP_BIOME_NAMES[0]) : (DEEP_BIOME_NAMES[this.eraIndex] || DEEP_BIOME_NAMES[0]);
                this.flashMessage(`You descend into ${names[band]}.`);
            }
        } else if (this.player.y < 1500) {
            this._deepBand = -1;
        }
        // Announce each ascending height biome layer as the cat climbs into it.
        if (this.player.y < HEIGHT_CEIL - 60) {
            if (this._heightBand !== 'EX') { this._heightBand = 'EX'; this.flashMessage(EXOTIC_SKY_BARKS[(this._exSkyBark = ((this._exSkyBark || 0) + 1)) % EXOTIC_SKY_BARKS.length]); }
        } else if (this.player.y < -400) {
            const onRoad = this.player.x >= MANOR_INTERIOR_WIDTH;
            const hb = this.player.y > -1400 ? 0 : this.player.y > -2800 ? 1 : 2;
            const key = (onRoad ? 'R' : 'M') + hb;
            if (this._heightBand !== key) {
                this._heightBand = key;
                const names = onRoad ? (ROAD_HEIGHT_BIOME_NAMES[this.eraIndex] || ROAD_HEIGHT_BIOME_NAMES[0]) : (HEIGHT_BIOME_NAMES[this.eraIndex] || HEIGHT_BIOME_NAMES[0]);
                this.flashMessage(`You climb into ${names[hb]}.`);
            }
        } else if (this.player.y > -200) {
            this._heightBand = -1;
        }
        this._liquidHurtCd = Math.max(0, (this._liquidHurtCd || 0) - dt);
        if (!(this.player.phaseTimer > 0)) {
            if (this.player.y > FALSE_DEEP_FLOOR_Y + 240) {
                this.loseLife('fell', 'You fall past the last foundation of the world into the unlit Below.');
            } else if (this.player.y < FALSE_HEIGHT_CEIL - 240) {
                this.loseLife('fell', 'You soar past the last vault of heaven into the blank, unlit Above.');
            } else if (this.liquids) {
                // Liquids now sit ON the rock (anchored low on each ledge), so test the cat's FEET and lower body
                // against the pools with full radius \u2014 standing in a channel, pond, or basin all sear; leaping over
                // (feet well above the surface) stays safe.
                const px = this.player.x, feetY = this.player.y + 40, bodyY = this.player.y + 12;
                let hit = null;
                for (const lq of this.liquids) {
                    if (px < lq.x - 18 || px > lq.x + lq.w + 18 || feetY < lq.y - 18 || bodyY > lq.y + lq.h + 70) continue;
                    for (const b of lq.blobs) {
                        const dx = px - b.x, rr = b.r, dyF = feetY - b.y, dyB = bodyY - b.y;
                        if (dx * dx + dyF * dyF < rr * rr || dx * dx + dyB * dyB < rr * rr) { hit = lq; break; }
                    }
                    if (hit) break;
                }
                if (hit) {
                    // No longer an instant kill: the liquids sear the familiar for heavy HP damage and fling it
                    // upward so it can scramble out. Linger and the damage will still cost a life.
                    if (this._liquidHurtCd <= 0) {
                        this.health -= 34;
                        this._liquidHurtCd = 0.55;
                        this.addShake(11); this.hitStop = Math.max(this.hitStop, 0.04);
                        this.spawnSparks(this.player.x, this.player.y, hit.kind === 'molten' ? '#ff7a2a' : hit.kind === 'acid' ? '#9fff5a' : '#bfe6ff', 18, 360);
                        this.player.vy = Math.min(this.player.vy, -720);
                        this.player.invulnTimer = Math.max(this.player.invulnTimer || 0, 0.3);
                        this.flashMessage(`The ${hit.name} ${hit.kind === 'molten' ? 'sears' : hit.kind === 'acid' ? 'corrodes' : 'burns'} you!`);
                        this.playSfx('hiss', 0.6);
                        if (this.health <= 0) this.loseLife('liquid');
                    }
                }
            }
        }

        // Estate condition (0 ruined .. 1 booming) eases toward the loyalty net so the world visibly
        // brightens/prospers or grimes/dilapidates as the Familiar wins or loses the house's fortunes.
        const condTarget = Math.max(0, Math.min(1, (this.getLoyaltyNet() + 95) / 215));
        if (this.estateCondition === undefined) this.estateCondition = condTarget;
        this.estateCondition += (condTarget - this.estateCondition) * Math.min(1, dt * 0.7);

        const targetX = Math.max(0, Math.min(WORLD_WIDTH - DESIGN_WIDTH, this.player.x - DESIGN_WIDTH / 2));
        const targetY = Math.max(FALSE_HEIGHT_CEIL - 760, Math.min(FALSE_DEEP_FLOOR_Y - DESIGN_HEIGHT + 760, this.player.y - DESIGN_HEIGHT / 2)); // reach past both caps so the bedrock + firmament are actually visible
        this.camera.x += (targetX - this.camera.x) * 0.11;
        this.camera.y += (targetY - this.camera.y) * 0.08;
        if (!Number.isFinite(this.mana)) this.mana = this.maxMana || 100;     // self-heal any stray NaN
        if (!Number.isFinite(this.health)) this.health = this.maxHealth || 100;
        this.mana = Math.min(100, this.mana + 9 * dt);
        document.getElementById('health-fill').style.width = `${Math.max(0, this.health)}%`;
        document.getElementById('stretch-fill').style.width = `${Math.max(0, Math.min(100, (this.stretchPower / this.getStretchCap()) * 100))}%`;
        // The upper-left "MANOR MANA" bar mirrors the lower-right Manor Mana indicator exactly (the gold standard):
        // same value, same max, in realtime \u2014 fill fraction and value/max numeral both driven by manorMana.
        const mmMax = this.manorManaMax || 1;
        const mmFrac = Math.max(0, Math.min(1, this.manorMana / mmMax));
        document.getElementById('mana-fill').style.width = `${mmFrac * 100}%`;
        const manaNum = document.getElementById('mana-num');
        if (manaNum) manaNum.textContent = `${Math.round(this.manorMana)}/${this.manorManaMax}`;
    }

    handleRoomTracking(dt) {
        const nextRoom = Math.max(0, Math.min(ROOM_NAMES.length - 1, Math.floor(this.player.x / ROOM_WIDTH)));
        if (nextRoom !== this.currentRoom) {
            this.currentRoom = nextRoom;
            this.roomMessageTimer = 2.2;
            if (!this.mapVisited.has(nextRoom)) {
                this.awardScore(SCORE_VALUES.room, this.player.x, this.player.y - 170, 'ROOM');
            }
        }
        this.roomMessageTimer = Math.max(0, this.roomMessageTimer - dt);
        this.mapVisited.add(this.currentRoom);
    }

    handlePowerups(dt) {
        for (const [id, powerup] of Object.entries(this.activePowerups)) {
            powerup.remaining -= dt;
            if (powerup.remaining <= 0) delete this.activePowerups[id];
        }
        this.scoreMultiplier = this.activePowerups.mirrorCrown ? 2 : 1;
        const stretchCap = this.getStretchCap();
        if (this.activePowerups.druidOrb) this.stretchPower = Math.min(stretchCap, this.stretchPower + 13 * dt);
        else this.stretchPower = Math.min(stretchCap, this.stretchPower);
    }

    getStretchCap() {
        return this.activePowerups.atlasMorsel ? 135 : 100;
    }

    updateScorePopups(dt) {
        this.scorePopups.forEach(popup => {
            popup.life -= dt;
            popup.y -= 58 * dt;
            popup.x += Math.sin(popup.seed + popup.life * 8) * 6 * dt;
            popup.scale = 1 + Math.sin((1 - popup.life) * Math.PI) * 0.35;
        });
        compactInPlace(this.scorePopups, KEEP_LIVE);
    }

    awardScore(basePoints, x, y, label = '', comboEligible = true, alignment = 'neutral') {
        if (comboEligible) {
            this.comboCount++;
            this.comboTimer = 3.8;
            if (this.comboCount >= 3) this.playSfx('combo', 0.26);
            else this.playSfx('score', 0.18);
        }
        const comboBonus = comboEligible && this.comboCount >= 3 ? 1 + Math.min(1, (this.comboCount - 2) * 0.12) : 1;
        let grainBonus = 1;
        let perfBonus = 1;
        if (alignment === 'faithful') { grainBonus = this.getDefenseDifficulty(); perfBonus = this.getAlignmentPerformanceBonus('faithful'); }
        else if (alignment === 'betrayal') { grainBonus = this.getBetrayalResistanceBonus(); perfBonus = this.getAlignmentPerformanceBonus('betrayal'); }
        const alignMult = grainBonus * perfBonus;
        const points = Math.round(basePoints * this.scoreMultiplier * comboBonus * alignMult);
        this.score = Math.min(SCORE_MAX, this.score + points);
        if (this.score > this.bestScore) {
            this.bestScore = this.score;
            localStorage.setItem('familiarBestScore', String(this.bestScore));
        }
        let bonusTag = grainBonus > 1.04 ? (alignment === 'faithful' ? ' HARD FAITH' : alignment === 'betrayal' ? ' AGAINST GRAIN' : '') : '';
        if (perfBonus > 1.12) bonusTag += alignment === 'faithful' ? ' ASCENDANT' : ' UNMAKING';
        const comboLabel = comboBonus > 1 ? `${label} x${this.comboCount}${bonusTag}` : `${label}${bonusTag}`;
        this.scorePopups.push({ x, y, points, label: comboLabel, life: 1.25, scale: 1, seed: Math.random() * 100, color: comboBonus > 1 || this.scoreMultiplier > 1 || alignMult > 1.04 ? '#fff66b' : '#ff5a7a' });
    }

    handleMagic(dt) {
        this.spellCooldown = Math.max(0, this.spellCooldown - dt);
        if (!(this.keys.KeyK || this.keys.KeyZ) || this.spellCooldown > 0) return;
        if (!this.spellUnlockedAt(this.selectedSpell)) this.selectedSpell = 0; // never cast a still-locked art (e.g. the hidden spell after a fresh run)
        const spell = MAGIC_SPELLS[this.selectedSpell];
        const cost = Math.round(spell.cost * (this.inventory.relics.moonPaw ? 0.7 : 1)); // Moon Paw: -30% spell cost
        if (this.mana < cost) {
            this.playSfx('uiDeny', 0.8);
            this.flashMessage('Not enough manor-mana. The wallpaper offers only sarcasm.');
            this.spellCooldown = 0.45;
            return;
        }
        this.mana -= cost;
        this.spellCooldown = 0.62;
        this.castSpell(spell);
    }

    spellStrongVs(spell, enemy) {
        const strong = SPELL_STRONG[spell.id];
        if (strong === 'deadly') return enemy.kind === 'deadly';
        if (strong === 'mythic') return enemy.kind === 'mythic';
        if (strong === 'flying') return FLYING_BEHAVIORS.includes(enemy.behavior);
        if (strong === 'ground') return GROUND_BEHAVIORS.includes(enemy.behavior);
        return false;
    }

    castSpell(spell) {
        const x = this.player.x + this.player.facing * 88;
        const y = this.player.y - 70;
        const burst = { x, y, vx: this.player.facing * 820, vy: 0, radius: 84, life: 0.55, spell, hit: new Set() };
        if (spell.id === 'ashStar') {
            burst.vy = -360;
            burst.radius = 98;
        } else if (spell.id === 'rootBell') {
            burst.vx = 0;
            burst.y = this.player.y + 20;
            burst.radius = 190;
            burst.life = 0.9;
        } else if (spell.id === 'mothVeil') {
            this.activePowerups.parasolHex = { id: 'parasolHex', label: 'Moth Veil', icon: 'V', color: spell.color, remaining: 4.5 };
            this.player.floatTimer = 4.5; // levitation: hold jump to drift up to high ledges while the veil holds
            this.flashMessage('Moth Veil lifts you \u2014 hold JUMP to drift up to high places.');
            burst.vx = 0;
            burst.radius = 145;
        } else if (spell.id === 'mirrorStep') {
            this.player.phaseTimer = 0.5; // phase through hazards/thin walls during the specular step
            this.player.x = Math.max(50, Math.min(WORLD_WIDTH - 60, this.player.x + this.player.facing * 340));
            burst.vx = 0;
            burst.radius = 130;
        } else if (spell.id === 'quintessence') {
            burst.x = this.player.x; burst.y = this.player.y - 30;       // a radiant nova centred on the cat itself
            burst.vx = 0; burst.vy = 0; burst.radius = 360; burst.life = 1.1;
            this.enemyBullets = this.enemyBullets.filter(b => Math.hypot((b.x || 0) - this.player.x, (b.y || 0) - this.player.y) > 360); // scour the air of hostile glyphs
            this.shakeMag = Math.max(this.shakeMag || 0, 9);
            this.spellFlash = { timer: 0.32, max: 0.32, color: '#ffe9a8' }; // a brief radiant bloom across the whole view
        }
        burst.life0 = burst.life;                                   // for the cast-glyph fade/scale
        burst.glyph = Math.random() < 0.5;
        burst.grot = Math.random() * Math.PI * 2;
        burst.gspin = (Math.random() < 0.5 ? 1 : -1) * (1.1 + Math.random());
        this.magicBursts.push(burst);
        this.playSfx(spell.sfx, 0.82);
        this.awardScore(spell.score, x, y - 35, spell.label);
    }

    updateMagicBursts(dt) {
        if (this.spellServiceCd > 0) this.spellServiceCd -= dt;
        this.magicBursts.forEach(burst => {
            burst.life -= dt;
            burst.x += burst.vx * dt;
            burst.y += burst.vy * dt;
            burst.radius += 24 * dt;
            this.entities.forEach(entity => {
                if (!(entity instanceof Enemy) || entity.dead || burst.hit.has(entity)) return;
                if (Math.hypot(entity.x - burst.x, entity.y - burst.y) < burst.radius) {
                    burst.hit.add(entity);
                    let damage = burst.spell.id === 'rootBell' ? 1 : (burst.spell.id === 'quintessence' ? 3 : 2);
                    if (this.spellStrongVs(burst.spell, entity)) { // matching element: extra bite + a cue
                        damage += 2;
                        if (!burst._weakShown) { burst._weakShown = true; this.scorePopups.push({ x: entity.x, y: entity.y - 70, points: 'EFFECTIVE', label: '', life: 1.1, scale: 1, seed: Math.random() * 100, color: burst.spell.color }); }
                    }
                    entity.slowTimer = burst.spell.id === 'rootBell' ? 4 : (burst.spell.id === 'quintessence' ? Math.max(entity.slowTimer || 0, 2) : entity.slowTimer);
                    const wasAlive = !entity.dead;
                    const wasEffective = this.spellStrongVs(burst.spell, entity);
                    entity.damage(damage, this);
                    // Magical defence of the house credits estate prosperity + Arcane Service, gated so it can't be
                    // farmed. Felling a foe with its OWN weakness, or putting down a miniboss with magic, is a
                    // notable arcane feat that the house remembers more loudly.
                    if (wasAlive && entity.dead && !entity.ally && !entity.infiltrator && this.spellServiceCd <= 0) {
                        this.loyalty.prosperity += 1; this.spellServiceCd = 7;
                        if (entity.miniboss) {
                            this.concernScore.arcane += 3;
                            this.flashMessage(`You unmake ${entity.name} by sorcery alone \u2014 a feat of Arcane Service the house will not soon forget.`);
                        } else if (wasEffective) {
                            this.concernScore.arcane += 2;
                            if ((this._arcMsgCd ?? 0) <= 0) { this._arcMsgCd = 6; this.flashMessage('Spell matched to weakness \u2014 deft arcane work raises your Arcane Service.'); }
                        } else {
                            this.concernScore.arcane += 1;
                        }
                    }
                }
            });
            this.hiddenBlocks.forEach(block => {
                if (block.broken || burst.hit.has(block)) return;
                const nearestX = Math.max(block.x, Math.min(burst.x, block.x + block.w));
                const nearestY = Math.max(block.y, Math.min(burst.y, block.y + block.h));
                if (Math.hypot(nearestX - burst.x, nearestY - burst.y) < burst.radius) {
                    burst.hit.add(block);
                    this.damageHiddenBlock(block, burst.spell.id === 'rootBell' ? 0.8 : (burst.spell.id === 'quintessence' ? 2.2 : 1.35), `${burst.spell.label} rattles ${block.label}.`, burst.spell.id);
                }
            });
            if (this.bossFight && this.bossFight.phase === 'fight' && !burst.hit.has('boss')) {
                const bs = this.bossFight.boss;
                if (Math.hypot(bs.x - burst.x, bs.y - burst.y) < burst.radius + 110) {
                    burst.hit.add('boss');
                    this.damageBoss(burst.spell.id === 'rootBell' ? 1 : (burst.spell.id === 'quintessence' ? 3 : 2));
                }
            }
        });
        compactInPlace(this.magicBursts, KEEP_LIVE);
    }

    handleAttack(dt) {
        this.attackCooldown = Math.max(0, this.attackCooldown - dt);
        this.attackTimer = Math.max(0, this.attackTimer - dt);
        const pressedAttack = this.keys.KeyJ || this.keys.KeyX;
        if (pressedAttack && !this.attackLatch && this.attackCooldown <= 0) {
            this.activeClawMove = this.selectClawMove();
            this.attackTimer = 0.2 + Math.min(0.12, this.clawChain * 0.012);
            this.attackCooldown = Math.max(0.2, 0.42 - Math.min(0.16, this.clawChain * 0.018));
            this.player.poseTimer = 0.32;
            this.player.poseName = this.activeClawMove.id;
            this.player.poseMove = this.activeClawMove;
            if (this.activeClawMove.id === 'rooflinePounce') this.player.vx += this.player.facing * 130;
            if (this.activeClawMove.id === 'chimneyUppercut') this.player.vy = Math.min(this.player.vy, -520);
            if (this.activeClawMove.launch) this.player.vy = Math.min(this.player.vy, -this.activeClawMove.launch); // rising up-swipe
            if (this.activeClawMove.id === 'graveBootDrop') this.player.vy = Math.max(this.player.vy, 640);
            this.playSfx('claw', 0.58 + Math.min(0.32, this.clawChain * 0.025));
            this.awardScore(this.activeClawMove.score, this.player.x, this.player.y - 142, this.activeClawMove.name, false);
            this.checkAttackHits(this.activeClawMove);
            this.checkGuestScratch();
            this.attackLatch = true;
        }
        if (!pressedAttack) this.attackLatch = false;
    }

    selectClawMove() {
        if (this.clawChainTimer <= 0) this.clawChain = 0;
        this.clawChain = Math.min(CLAW_COMBO_MOVES.length - 1, this.clawChain + 1);
        this.clawChainTimer = 2.2;
        let index = Math.min(this.clawChain - 1, 7);
        const upHeld = this.keys.ArrowUp || this.keys.KeyW;
        const downHeld = this.keys.ArrowDown || this.keys.KeyS;
        const leftHeld = this.keys.ArrowLeft || this.keys.KeyA;
        const rightHeld = this.keys.ArrowRight || this.keys.KeyD;
        // full directional swiping: a horizontal direction (arrow OR WASD) aims the swipe that way before it fires.
        if (rightHeld && !leftHeld) this.player.facing = 1;
        else if (leftHeld && !rightHeld) this.player.facing = -1;
        if (this.player.isStretching || this.player.stretchHeight > 170) index = 8;
        else if (downHeld) index = CLAW_COMBO_MOVES.findIndex(m => m.id === 'graveBootDrop'); // down-swipe floor-smash (grounded or airborne)
        else if (upHeld) index = CLAW_COMBO_MOVES.findIndex(m => m.id === 'risingTalon'); // up-swipe ceiling-smash + launch
        else if (this.clawChain >= 9) index = 11;
        return CLAW_COMBO_MOVES[index] || CLAW_COMBO_MOVES[0];
    }

    getAttackBox(move = this.activeClawMove || CLAW_COMBO_MOVES[0]) {
        let reach = move.reach;
        if (this.inventory.relics.parlorHex) reach += 38;
        if (this.inventory.relics.ashBell) reach += 20;
        if (this.activePowerups.moonBlade) reach += 90;
        if (this.activePowerups.silverCudgel) reach += 55;
        const height = move.height + (this.activePowerups.silverCudgel ? 44 : 0);
        // Brick-bomb swipes: the down-swipe (Grave-Boot Drop) and the up-swipe (Rising Talon) project a stout box
        // straight DOWN through the floor / straight UP through the ceiling, centred on the cat \u2014 the Metroid-bomb
        // analogue used to smash strata bricks and open routes to the disjoint vaults above and below.
        if (move.id === 'graveBootDrop') return { x: this.player.x - 84, y: this.player.y + 30, w: 168, h: 210 };
        if (move.id === 'risingTalon') return { x: this.player.x - 80, y: this.player.y - 300, w: 160, h: 300 };
        const y = this.player.y + move.yOffset - (move.id === 'stretchLadderSlash' ? Math.min(260, this.player.stretchHeight * 0.45) : 0);
        const x = this.player.facing > 0 ? this.player.x + 22 : this.player.x - reach - 22;
        return { x, y, w: reach, h: height };
    }

    checkAttackHits(move = this.activeClawMove || CLAW_COMBO_MOVES[0]) {
        const box = this.getAttackBox(move);
        this.candles.forEach(candle => {
            if (!candle.broken && rectsOverlap(box, candle.bounds())) {
                candle.broken = true;
                this.playSfx('candleBreak', 0.7);
                this.awardScore(SCORE_VALUES.candle, candle.x, candle.y - 90, 'CANDLE');
                this.spawnDrop(candle.x, candle.y - 16, candle.dropType);
                this.flashMessage(candle.dropType === 'key' ? 'A key drops from the candle, as tradition and poor fire safety demand.' : candle.dropType === 'powerup' ? 'An arcade relic falls out. Naturally the candle was overqualified.' : 'A black heart drops. Horrid, but nourishing.');
            }
        });
        this.hiddenBlocks.forEach(block => {
            if (!block.broken && rectsOverlap(box, block.bounds())) this.damageHiddenBlock(block, move.blockDamage, `${move.name} scars ${block.label}.`);
        });
        this.entities.forEach(entity => {
            if (entity instanceof Enemy && rectsOverlap(box, entity.bounds())) {
                let damage = move.damage + (this.activePowerups.ogrePepper ? 1 : 0) + (this.inventory.relics.ashBell ? 1 : 0);
                if (this.activePowerups.opalFang && Math.random() < 0.33) {
                    damage += 2;
                    this.playSfx('crit', 0.85);
                    this.awardScore(300, entity.x, entity.y - 130, 'CRIT');
                }
                entity.damage(damage, this);
            }
        });
        if (this.bossFight && this.bossFight.phase === 'fight') {
            const bs = this.bossFight.boss;
            if (rectsOverlap(box, { x: bs.x - 150, y: bs.y - 180, w: 300, h: 360 })) this.damageBoss(move.damage + 1);
        }
        this._clawCrawlers(box); // crawlers caught in the swipe pop like the pests they are
    }

    checkStretchSecretHits() {
        if (!this.player?.isStretching || this.player.stretchHeight < 90) return;
        const headBox = { x: this.player.x - 46, y: this.player.y - this.player.stretchHeight - 54, w: 92, h: 92 };
        this.hiddenBlocks.forEach(block => {
            if (!block.broken && rectsOverlap(headBox, block.bounds()) && !block.stretchTouched) {
                block.stretchTouched = true;
                this.damageHiddenBlock(block, 0.55, `Stretch pressure worries ${block.label}.`);
            }
            if (!rectsOverlap(headBox, block.bounds())) block.stretchTouched = false;
        });
    }

    damageHiddenBlock(block, amount, hint = '', spellId = null) {
        if (block.broken) return;
        if (block.attune) {
            // Spell-attuned barrier: ordinary shots/claws can't touch it; only the matching spell opens the route.
            const ok = (block.attune === 'scorch' && spellId === 'ashStar') || (block.attune === 'resonant' && spellId === 'rootBell');
            if (!ok) {
                if ((this._attuneHintCd ?? 0) <= 0) {
                    this._attuneHintCd = 2.5;
                    this.flashMessage(block.attune === 'scorch' ? 'A scorch-sealed wall \u2014 only ASH STAR\u2019s fire will open it.' : 'A resonant stone \u2014 only the ROOT BELL will stir it.');
                }
                return;
            }
            this.revealHiddenBlock(block); // the right spell opens it at once
            this.concernScore.arcane += 2;
            return;
        }
        block.hp -= amount;
        block.hurtTimer = 0.35;
        this.playSfx('candleBreak', 0.38);
        if (block.hp > 0) {
            if (hint && block.label && block.type !== 'rubble') this.flashMessage(`${hint} ${Math.ceil(block.hp)} good scratches remain.`);
            return;
        }
        this.revealHiddenBlock(block);
    }

    revealHiddenBlock(block) {
        block.broken = true;
        if (block.formationObj && block.formationObj.brokenCells) block.formationObj.brokenCells[block.cellR + ',' + block.cellC] = true; // open the hidden pocket
        this.spawnSparks(block.x + block.w / 2, block.y + block.h / 2, '#cdbfa6', 9, 240); // rubble dust
        if (block.type === 'bedrock' || block.type === 'firmament') { this.addShake(12); this.hitStop = Math.max(this.hitStop, 0.06); }
        else this.addShake(2.5);
        this.secretsFound++;
        this.awardScore(SCORE_VALUES.secret, block.x + block.w / 2, block.y - 70, 'SECRET', false);
        this.playSfx('secret', 0.86);
        if (block.type === 'powerup') {
            this.spawnPowerup(block.x + block.w / 2, block.y - 58, block.deckOffset || block.serial || 0);
        } else if (block.type === 'passage') {
            const _fp = new FloorPassage(block.x + block.w / 2, block.y + block.h / 2, block.targetX, block.targetY, block.passageLabel || 'secret cat passage', block.message, block.passageCell || 13);
            if (block.passageStyle) _fp.style = block.passageStyle;
            if (block.passageDownOnly) _fp.downOnly = true;
            this.floorPassages.push(_fp);
        } else if (block.type === 'lore') {
            // Literary-inscription easter egg: a sneaky public-domain allusion, a score bounty, and a small boon.
            this.awardScore(2500, block.x + block.w / 2, block.y - 96, 'MARGINALIA', false);
            this.mana = Math.min(this.maxMana || 100, (this.mana || 0) + 22);
            this.health = Math.min(this.maxHealth || 100, (this.health || 0) + 8);
        } else if (block.type === 'vault') {
            this.applyVaultBoon(block.vaultKind, block.x + block.w / 2, block.y);
        } else if (block.type === 'rubble') {
            // A satisfying little crunch: small score, an occasional black heart, and rubble motes.
            this.awardScore(300, block.x + block.w / 2, block.y - 40, 'CRUSHED', false);
            if (((block.serial || 0) % 3) === 0) this.pickups.push(new Pickup(block.x + block.w / 2, block.y - 20, 'heart', 'Rubble Black Heart'));
            this.playSfx('hiss', 0.4);
        } else if (block.type === 'bedrock' || block.type === 'firmament') {
            // Breaching a structural barrier into an exotic realm beyond \u2014 a real prize and a flash.
            const deep = block.type === 'bedrock';
            this.awardScore(6000, block.x + block.w / 2, block.y - 60, deep ? 'BEDROCK BREACHED' : 'FIRMAMENT BREACHED', true, 'faithful');
            this.pickups.push(new Pickup(block.x + block.w / 2, block.y + (deep ? 60 : -40), 'relic', deep ? 'Sub-Deep Relic' : 'Exotic-Sky Relic'));
            this.flashMessage(deep ? 'You breach into the EXOTIC SUB-DEEP.' : 'You breach into the EXOTIC SKY.');
            this.playSfx('eraClear', 0.7);
        }
        this.flashMessage(`${block.message} Secret ${this.secretsFound} found.`);
        if (block.formationBrick) this.spawnWarrenGuardian(block); // cross-pollination: breaking into the rock wakes the warren
    }

    spawnFormationMiniboss(block) {
        // A hidden MINIBOSS, sealed inside the rock, is loosed when the plug breaks. It can be ANY SIZE (small to huge).
        // Most match their realm; a fraction are OUT OF PHASE \u2014 a height terror loosed in the deeps (or vice versa): such
        // a one wears REVERSED colours, is warped larger, is markedly harder to kill, scores 10x, and earns a celebration.
        const f = block.formationObj;
        const inSky = !!(f && f.height);
        const seedN = ((block.serial || 1) * 2654435761) >>> 0;
        const rv = (k) => { const s = Math.sin((seedN % 100000) * 0.0001 + k * 12.9898) * 43758.5453; return s - Math.floor(s); };
        const outOfPhase = rv(1) < 0.22;
        const fromSky = outOfPhase ? !inSky : inSky;   // out of phase => draw the OPPOSITE realm's terror
        const deck = fromSky
            ? [...HEIGHT_MINIBOSS_DECK.dragon, ...HEIGHT_MINIBOSS_DECK.planar, ...EXOTIC_BEAST_DECK.sky]
            : [...MINIBOSS_DECK.evilDeep, ...EXOTIC_BEAST_DECK.deep];
        const name = deck[Math.floor(rv(2) * deck.length) % deck.length];
        const arch = exoticArchetypeFor(name) || (fromSky ? 'constellation' : 'worm');
        const tier = this.eraIndex || 0;
        const sr = rv(3), scale = sr < 0.5 ? 0.8 + rv(4) * 0.7 : (sr < 0.85 ? 1.5 + rv(5) * 1.1 : 2.6 + rv(6) * 1.8); // any size, up to ~4.4x
        const cx = block.x + block.w / 2, cy = block.y + block.h / 2;
        const e = new Enemy(Math.round(cx), Math.round(cy - 10), name, fromSky ? 'hover' : 'drift',
            22 + tier * 3 + Math.round(scale * 8), fromSky ? 6 : 8,
            { scale, tint: fromSky ? '#d8b6ff' : '#3f6a55', dmg: 18 + tier * 2, score: 7000 + tier * 800 + Math.round(scale * 1500), kind: fromSky ? 'mythic' : 'deadly' });
        e.miniboss = true; e.attrs = { might: 5 + tier, cunning: 5 + tier, ferocity: 5 + tier };
        e.beastArchetype = arch;
        e.shooter = true; e.fireInterval = Math.max(0.7, 1.9 - tier * 0.1); e.bulletSpeed = 480 + tier * 20;
        e.firePattern = arch === 'wyrm' ? 'breath' : 'fan';
        this.styleBeast(e);
        if (outOfPhase) {
            e.outOfPhase = true; e.phaseFrom = fromSky ? 'sky' : 'deep';
            e.tint = invertHex(e.tint || (fromSky ? '#d8b6ff' : '#3f6a55'));
            e.bulletColor = invertHex(e.bulletColor || '#ff8a2b');
            e.scale *= 1.25; e.width = 150 * e.scale; e.height = 200 * e.scale;
            e.hp = Math.round(e.hp * 2.4); e.scoreValue = Math.round((e.scoreValue || 9000) * 10); // 10x score, much harder
            e.damageRate = Math.round((e.damageRate || 18) * 1.3);
            e.displayTag = `${name}  \u2014 OUT OF PHASE`;
        } else { e.displayTag = name; }
        e.maxHp = e.hp;
        this.entities.push(e);
        this.flashMessage(outOfPhase
            ? `An OUT-OF-PHASE ${name} tears through the broken rock from the ${fromSky ? 'heights' : 'deeps'}!`
            : `${name} was sealed in the rock \u2014 and is loosed!`);
    }

    spawnWarrenGuardian(block) {
        // A crawler guardian stirs from a broken rock-formation pocket — Metroid's "bomb the wall, something moves":
        // the suspended rock formations (which already carry surface crawlers and bear the great minibosses) now also
        // guard their hidden caches and pockets, so every destructible plug is a potential warren. Caches are always
        // guarded; a hollow pocket wakes a guardian about a third of the time, for variety. Exotic rock breeds tougher ones.
        const f = block.formationObj;
        const cache = block.type === 'powerup' || block.type === 'vault';
        if (!cache && ((block.serial || 0) % 3) !== 0) return;
        // RARELY a hidden MINIBOSS was sealed in the rock rather than a mere crawler \u2014 any size, sometimes OUT OF PHASE.
        { const r = Math.sin(((block.serial || 1) * 40503) * 0.00013) * 43758.5453; if ((r - Math.floor(r)) < 0.12) { this.spawnFormationMiniboss(block); return; } }
        const exotic = !!(f && f.exotic);
        const geemer = ((block.serial || 0) % 2) === 0;
        const cx = block.x + block.w / 2, cy = block.y + block.h / 2;
        const name = exotic ? (geemer ? 'warren gnawer' : 'warren scuttler') : (geemer ? 'rock-pocket creeper' : 'rock-pocket scuttler');
        const e = new Enemy(Math.round(cx), Math.round(cy - 18), name, geemer ? 'geemer' : 'ripper', exotic ? 5 : 3, geemer ? 1 : 4, {
            scale: exotic ? 0.72 : 0.6, tint: exotic ? '#8fd6b0' : '#9ab0c0', kind: exotic ? 'deadly' : 'horror',
            shooter: true, firePattern: geemer ? 'outward' : 'sweep', fireInterval: 1.7,
            bulletColor: exotic ? '#8affc0' : '#ffcf6b', bulletSpeed: 340 + (exotic ? 120 : 0), dmg: exotic ? 12 : 7, score: exotic ? 520 : 260
        });
        e.crawlSpeed = geemer ? 62 : 112;
        this.entities.push(e);
        this.flashMessage(exotic ? 'A warren-guardian uncoils from the broken exotic rock!' : 'A crawler stirs from the broken rock — the warren was guarded.');
    }

    spawnDrop(x, y, type) {
        if (type === 'key') this.pickups.push(new Pickup(x, y, 'key', 'Tiny Key'));
        else if (type === 'powerup') this.spawnPowerup(x, y, Math.floor(Math.random() * POWERUP_DECK.length));
        else this.pickups.push(new Pickup(x, y, 'heart', 'Black Heart'));
    }

    resolveGateBlocking() {
        this.gates.forEach(gate => {
            if (gate.open) return;
            if (gate.canOpen()) {
                if (Math.abs(this.player.x - gate.x) < 86) {
                    gate.open = true;
                    if (gate.consume) gate.consume();
                    this.playSfx('gateOpen', 0.75);
                    this.awardScore(SCORE_VALUES.gate, gate.x + gate.w / 2, gate.y - 40, 'GATE');
                    this.flashMessage(`${gate.label} opens with a noise like class resentment.`);
                }
                return;
            }
            const playerBox = { x: this.player.x - 44, y: this.player.y - 96, w: 88, h: 144 };
            if (rectsOverlap(playerBox, gate)) {
                if (this.player.x < gate.x + gate.w / 2) this.player.x = gate.x - 45;
                else this.player.x = gate.x + gate.w + 45;
                this.player.vx = 0;
                this.flashMessage(`${gate.label} required. The house refuses to be reasonable.`);
            }
        });
    }

    resolveHiddenBlockBlocking() {
        const playerBox = { x: this.player.x - 40, y: this.player.y - 88, w: 80, h: 130 };
        this.hiddenBlocks.forEach(block => {
            if (block.broken || !rectsOverlap(playerBox, block.bounds())) return;
            const blockCenterX = block.x + block.w / 2;
            const blockCenterY = block.y + block.h / 2;
            const dx = this.player.x - blockCenterX;
            const dy = this.player.y - blockCenterY;
            if (Math.abs(dx / block.w) > Math.abs(dy / block.h)) {
                this.player.x = dx < 0 ? block.x - 42 : block.x + block.w + 42;
                this.player.vx = 0;
            } else if (dy < 0) {
                this.player.y = block.y - 42;
                this.player.vy = 0;
                this.player.isGrounded = true;
            } else {
                this.player.y = block.y + block.h + 88;
                this.player.vy = Math.max(0, this.player.vy);
            }
            this.flashMessage(`${block.label}: cracked terrain. Swipe, cast, or stretch-pressure it to uncover the house's secret.`);
        });
    }

    resolveFormationBlocking() {
        // FULLY-SOLID formation blocks: the cat collides with every solid (grid===1) cell like real Metroid rock \u2014 walls
        // block, pockets seal, snaking passages are true corridors. Brick caps are handled by resolveHiddenBlockBlocking;
        // empty cells (shaft / holes / passages / opened pockets) stay passable. Candidates gathered once, then a few
        // min-penetration settle passes (the cat is <=~1.5 cells, so it overlaps at most a handful).
        const forms = this.level && this.level.formations; if (!forms || !forms.length) return;
        const px0 = this.player.x;
        const cand = [];
        for (let fi = 0; fi < forms.length; fi++) {
            const f = forms[fi]; if (!f.grid) continue;
            if (px0 + 240 < f.gx0 || px0 - 240 > f.gx0 + f.cols * f.cell) continue;
            const top = f.gy0, bot = f.gy0 + f.rows * f.cell;
            if (this.player.y + 240 < top || this.player.y - 240 > bot) continue;
            cand.push(f);
        }
        if (!cand.length) return;
        for (let pass = 0; pass < 5; pass++) {
            const pL = this.player.x - 40, pR = this.player.x + 40, pT = this.player.y - 88, pB = this.player.y + 42;
            let best = null, bestArea = 0;
            for (let ci = 0; ci < cand.length; ci++) {
                const f = cand[ci], fx0 = f.gx0, fy0 = f.gy0, cell = f.cell, cols = f.cols, rows = f.rows, grid = f.grid;
                if (pR <= fx0 || pL >= fx0 + cols * cell || pB <= fy0 || pT >= fy0 + rows * cell) continue;
                const c0 = Math.max(0, Math.floor((pL - fx0) / cell)), c1 = Math.min(cols - 1, Math.floor((pR - 1 - fx0) / cell));
                const r0 = Math.max(0, Math.floor((pT - fy0) / cell)), r1 = Math.min(rows - 1, Math.floor((pB - 1 - fy0) / cell));
                for (let r = r0; r <= r1; r++) {
                    const row = grid[r]; if (!row) continue;
                    for (let c = c0; c <= c1; c++) {
                        if (row[c] !== 1) continue; // only SOLID cells block here
                        const bx = fx0 + c * cell, by = fy0 + r * cell;
                        const ox = Math.min(pR, bx + cell) - Math.max(pL, bx);
                        const oy = Math.min(pB, by + cell) - Math.max(pT, by);
                        if (ox <= 0 || oy <= 0) continue;
                        const area = ox * oy;
                        if (area > bestArea) { bestArea = area; best = { bx, by, cell, ox, oy }; }
                    }
                }
            }
            if (!best) break;
            const { bx, by, cell, ox, oy } = best;
            if (ox < oy) { this.player.x += (this.player.x < bx + cell / 2) ? -ox : ox; this.player.vx = 0; }
            else if (this.player.y < by + cell / 2) { this.player.y -= oy; this.player.vy = Math.min(0, this.player.vy); this.player.isGrounded = true; }
            else { this.player.y += oy; this.player.vy = Math.max(0, this.player.vy); }
        }
    }

    // ===== Surface-crawling vermin (perimeter crawlers) =====
    // Little spiked bugs that trace the OUTER SURFACE of the rock formations \u2014 hugging each flat face and turning at
    // every corner exactly like classic surface-crawling arcade vermin. Their paths ARE the formation's solid-mass boundary loops (one per
    // connected lump, since the shaft splits a formation in two, plus loops around large interior holes). Built lazily
    // the first time a formation comes near the camera; only on-screen crawlers are stepped and drawn.
    _traceFormationPerimeter(f) {
        const g = f.grid, cols = f.cols, rows = f.rows, cell = f.cell, gx0 = f.gx0, gy0 = f.gy0;
        if (!g) return [];
        const solid = (r, c) => r >= 0 && r < rows && c >= 0 && c < cols && g[r] && g[r][c] === 1;
        const edges = new Map(); // start-corner "cx,cy" -> [ex,ey]; CW, solid kept on the LEFT of travel
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
            if (!solid(r, c)) continue;
            if (!solid(r - 1, c)) edges.set(c + ',' + r, [c + 1, r]);             // top face: left -> right
            if (!solid(r, c + 1)) edges.set((c + 1) + ',' + r, [c + 1, r + 1]);     // right face: top -> down
            if (!solid(r + 1, c)) edges.set((c + 1) + ',' + (r + 1), [c, r + 1]);   // bottom face: right -> left
            if (!solid(r, c - 1)) edges.set(c + ',' + (r + 1), [c, r]);             // left face: down -> up
        }
        const loops = [], visited = new Set();
        for (const sk of edges.keys()) {
            if (visited.has(sk)) continue;
            const pts = []; let key = sk, guard = 0;
            while (key !== undefined && !visited.has(key) && guard++ < 200000) {
                visited.add(key);
                const e = edges.get(key); if (!e) break;
                const p = key.split(','); pts.push([gx0 + (+p[0]) * cell, gy0 + (+p[1]) * cell]);
                key = e[0] + ',' + e[1];
            }
            if (pts.length >= 4) loops.push(pts);
        }
        return loops;
    }
    _crawlerSample(L, dist) {
        const pts = L.pts, seg = L.seg, total = L.total, nP = pts.length;
        let d = ((dist % total) + total) % total;
        let lo = 0, hi = nP; // seg[0..nP], seg[nP]=total; find i with seg[i] <= d < seg[i+1]
        while (lo + 1 < hi) { const mid = (lo + hi) >> 1; if (seg[mid] <= d) lo = mid; else hi = mid; }
        const a = pts[lo % nP], b = pts[(lo + 1) % nP];
        const segLen = seg[lo + 1] - seg[lo], fr = segLen > 0 ? (d - seg[lo]) / segLen : 0;
        const x = a[0] + (b[0] - a[0]) * fr, y = a[1] + (b[1] - a[1]) * fr;
        let tx = b[0] - a[0], ty = b[1] - a[1]; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
        return { x, y, tx, ty, nx: ty, ny: -tx }; // outward normal (ty,-tx): verified to point into empty space
    }
    _initFormationCrawlers(f) {
        if (f.crawlers !== undefined) return; // build once per formation
        f.crawlers = []; f.perimLoops = [];
        for (const pts of this._traceFormationPerimeter(f)) {
            const seg = [0]; let total = 0;
            for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; total += Math.hypot(b[0] - a[0], b[1] - a[1]); seg.push(total); }
            if (total > f.cell * 3) f.perimLoops.push({ pts, seg, total });
        }
        if (!f.perimLoops.length) return;
        const prng = makeRng(hashSeed('crawl:' + f.id));
        if (prng() < 0.30) return; // ~70% of formations carry a crawler patrol; the rest bare, for variety
        const totalPerim = f.perimLoops.reduce((s, L) => s + L.total, 0);
        const n = Math.max(1, Math.min(6, Math.round(totalPerim / 600)));
        for (let i = 0; i < n; i++) {
            let pick = prng() * totalPerim, li = 0;
            while (li < f.perimLoops.length - 1 && pick > f.perimLoops[li].total) { pick -= f.perimLoops[li].total; li++; }
            const kind = prng() < 0.5 ? 'cinder' : 'tomb';
            const off = (kind === 'cinder' ? 24 : 20) + 8; // origin = body centre; the legs reach in to the rock surface
            const cr = { loop: li, dist: prng() * f.perimLoops[li].total, dir: prng() < 0.5 ? 1 : -1, speed: 30 + prng() * 52, kind, wob: prng() * 6.283, off, dead: false, respawn: 0, _x: 0, _y: 0, _nx: 0, _ny: -1, _tx: 1, _ty: 0 };
            const s = this._crawlerSample(f.perimLoops[li], cr.dist);
            cr._x = s.x + s.nx * off; cr._y = s.y + s.ny * off; cr._nx = s.nx; cr._ny = s.ny; cr._tx = s.tx; cr._ty = s.ty;
            f.crawlers.push(cr);
        }
    }
    _formationNearCamera(f, pad) {
        const cx = this.camera.x, cy = this.camera.y;
        return !(f.x + f.w / 2 < cx - pad || f.x - f.w / 2 > cx + DESIGN_WIDTH + pad || f.baseY < cy - pad || f.baseY - f.h > cy + DESIGN_HEIGHT + pad);
    }
    updateFormationCrawlers(dt) {
        const forms = this.level && this.level.formations; if (!forms) return;
        const px = this.player.x, py = this.player.y;
        const canHurt = !this.bossFight && this.health > 0;
        for (let i = 0; i < forms.length; i++) {
            const f = forms[i];
            if (!this._formationNearCamera(f, 300)) continue;
            this._initFormationCrawlers(f);
            const cs = f.crawlers; if (!cs || !cs.length) continue;
            for (let k = 0; k < cs.length; k++) {
                const cr = cs[k];
                if (cr.dead) { cr.respawn -= dt; if (cr.respawn > 0) continue; cr.dead = false; }
                const L = f.perimLoops[cr.loop]; if (!L) continue;
                cr.dist += cr.dir * cr.speed * dt;
                const s = this._crawlerSample(L, cr.dist);
                cr._tx = s.tx; cr._ty = s.ty; cr._nx = s.nx; cr._ny = s.ny;
                cr._x = s.x + s.nx * cr.off; cr._y = s.y + s.ny * cr.off;
                if (canHurt && (this.player.invulnTimer || 0) <= 0 && Math.abs(cr._x - px) < 42 && Math.abs(cr._y - py) < 54) {
                    this.health -= 11 / 3; // one-third of a tax wraith's bite (its dmg is 11)
                    const kb = this.activePowerups.parasolHex ? 0.5 : 1; // light Metroid-style deflection off the bug
                    this.player.vx = (px >= cr._x ? 1 : -1) * 320 * kb;
                    this.player.vy = Math.min(this.player.vy, -300 * kb);
                    this.player.invulnTimer = 0.65; this.addShake(5);
                    this.spawnSparks(cr._x, cr._y, '#ffd27a', 7, 260); this.playSfx('hiss', 0.4);
                }
                for (let bi = 0; bi < this.bullets.length; bi++) {
                    const b = this.bullets[bi];
                    if (Math.abs(b.x - cr._x) < 22 && Math.abs(b.y - cr._y) < 20) {
                        cr.dead = true; cr.respawn = 6 + Math.random() * 5;
                        this.awardScore(40, cr._x, cr._y - 26, cr.kind === 'cinder' ? 'CINDER MITE' : 'TOMB MITE');
                        this.spawnSparks(cr._x, cr._y, '#cfe08a', 9, 300); this.playSfx('hiss', 0.5);
                        break;
                    }
                }
            }
        }
    }
    _clawCrawlers(box) {
        const forms = this.level && this.level.formations; if (!forms) return;
        for (let i = 0; i < forms.length; i++) {
            const f = forms[i]; if (!this._formationNearCamera(f, 300)) continue;
            const cs = f.crawlers; if (!cs) continue;
            for (let k = 0; k < cs.length; k++) {
                const cr = cs[k]; if (cr.dead) continue;
                if (cr._x > box.x && cr._x < box.x + box.w && cr._y > box.y && cr._y < box.y + box.h) {
                    cr.dead = true; cr.respawn = 6 + Math.random() * 5;
                    this.awardScore(50, cr._x, cr._y - 26, cr.kind === 'cinder' ? 'CINDER MITE' : 'TOMB MITE');
                    this.spawnSparks(cr._x, cr._y, '#cfe08a', 9, 300); this.playSfx('hiss', 0.5);
                }
            }
        }
    }
    drawFormationCrawlers() {
        const forms = this.level && this.level.formations; if (!forms) return;
        const ctx = this.ctx, cx = this.camera.x, cy = this.camera.y, pad = 80, lean = this.perfLevel >= 2;
        for (let i = 0; i < forms.length; i++) {
            const f = forms[i]; if (!this._formationNearCamera(f, 160)) continue;
            const cs = f.crawlers; if (!cs || !cs.length) continue;
            for (let k = 0; k < cs.length; k++) {
                const cr = cs[k]; if (cr.dead) continue;
                if (cr._x < cx - pad || cr._x > cx + DESIGN_WIDTH + pad || cr._y < cy - pad || cr._y > cy + DESIGN_HEIGHT + pad) continue;
                this._drawCrawler(ctx, cr, lean);
            }
        }
    }
    _drawCrawler(ctx, cr, lean) {
        const t = Date.now() / 130 + cr.wob, cinder = cr.kind === 'cinder', r = cinder ? 24 : 20, footH = 10;
        ctx.save();
        ctx.transform(cr._tx, cr._ty, cr._nx, cr._ny, cr._x, cr._y); // local +y points OUTWARD; origin sits at the body centre
        const bob = Math.sin(t * 1.7) * 1.3;
        const body = cinder ? '#bb4a52' : '#9aa24a', shell = cinder ? '#7c2f3a' : '#646a28', spikeC = cinder ? '#f3d785' : '#dfe88a', tread = cinder ? '#ffe9dd' : '#eef7df';
        // CATERPILLAR / SAWTOOTH-TREAD FEET: a row of mini triangles slung under the belly, planting in a travelling wave
        // so the body scuttles along the surface like a little sawtooth tank-tread.
        const feetN = cinder ? 8 : 7, span = r * 0.98, baseY = -r + 3, dir = cr.dir >= 0 ? 1 : -1, slot = (2 * span) / feetN;
        ctx.fillStyle = tread;
        for (let i = 0; i < feetN; i++) {
            const fx = -span + (i + 0.5) * slot;
            let ph = i / feetN - t * 0.9 * dir; ph -= Math.floor(ph);            // 0..1 travelling sawtooth (the tread rolls)
            const lift = footH * (0.32 + 0.68 * ph), w2 = slot * 0.40;           // foot reaches short -> long as it plants
            ctx.beginPath(); ctx.moveTo(fx - w2, baseY); ctx.lineTo(fx + w2, baseY); ctx.lineTo(fx + dir * footH * 0.5, baseY - lift); ctx.closePath(); ctx.fill();
        }
        ctx.fillStyle = body; ctx.beginPath(); ctx.arc(0, bob, r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = shell; ctx.beginPath(); ctx.arc(0, r * 0.2 + bob, r * 0.64, 0, Math.PI * 2); ctx.fill();
        if (!lean) {
            ctx.fillStyle = spikeC; const ns = cinder ? 7 : 6;
            for (let i = 0; i < ns; i++) { const ang = Math.PI * (0.12 + 0.76 * (i + 0.5) / ns); // outward (+y) hemisphere
                const bx = Math.cos(ang) * r, by = bob + Math.sin(ang) * r, tipx = Math.cos(ang) * (r + 9), tipy = bob + Math.sin(ang) * (r + 9), px = -Math.sin(ang) * 3, py = Math.cos(ang) * 3;
                ctx.beginPath(); ctx.moveTo(bx + px, by + py); ctx.lineTo(tipx, tipy); ctx.lineTo(bx - px, by - py); ctx.closePath(); ctx.fill(); }
            const ex = dir * r * 0.42;
            ctx.fillStyle = '#15101a'; ctx.beginPath(); ctx.arc(ex, -r * 0.1 + bob, 3.2, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ffe39a'; ctx.beginPath(); ctx.arc(ex + dir, -r * 0.46 + bob, 1.3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
    }

    passageReadyAtPlayer(allowUp) {
        if (this.passageCooldown > 0 || !this.floorPassages) return false;
        return this.floorPassages.some(p => (allowUp ? !p.downOnly : true) && Math.hypot(this.player.x - p.x, this.player.y - p.y) < p.radius && p.canUse());
    }

    checkFloorPassages() {
        if (this.passageCooldown > 0) return;
        const passage = this.floorPassages.find(entry => Math.hypot(this.player.x - entry.x, this.player.y - entry.y) < entry.radius);
        if (!passage) return;
        // Waystations sit on the road where Up/W is the jump key, so they activate on Down/S only.
        const wantsUse = passage.downOnly ? (this.keys.ArrowDown || this.keys.KeyS) : (this.keys.ArrowDown || this.keys.KeyS || this.keys.ArrowUp || this.keys.KeyW);
        if (!wantsUse) {
            if (this.passageHintCooldown <= 0) {
                this.flashMessage(passage.downOnly ? `${passage.label}: press Down or S to ride the coach road ahead.` : `${passage.label}: press Up/Down or W/S to use this improper route between floors.`);
                this.passageHintCooldown = 2.4;
            }
            return;
        }
        if (!passage.canUse()) {
            this.flashMessage(passage.lockedMessage);
            this.playSfx('uiDeny', 0.72);
            this.passageCooldown = 1.1;
            return;
        }
        this.player.x = passage.targetX;
        this.player.y = passage.targetY;
        this.player.vx = 0;
        this.player.vy = -120;
        this.player.stretchHeight = 0;
        this.player.isStretching = false;
        this.player.clinging = false;
        this.passageCooldown = 1.6;
        this.playSfx('gateOpen', 0.62);
        this.awardScore(180, this.player.x, this.player.y - 120, 'PASSAGE', false);
        this.flashMessage(passage.message);
    }

    checkPickups() {
        this.pickups.forEach(pickup => {
            if (pickup.collected) return;
            if (this.activePowerups.runeFig && Math.abs(this.player.x - pickup.x) < 340 && Math.abs(this.player.y - pickup.y) < 280) {
                pickup.x += (this.player.x - pickup.x) * 0.035;
                pickup.y += ((this.player.y - 70) - pickup.y) * 0.035;
            }
            const hitHead = Math.hypot(this.player.x - pickup.x, this.player.y - this.player.stretchHeight - pickup.y) < 86;
            const hitBody = Math.hypot(this.player.x - pickup.x, this.player.y - pickup.y) < 74;
            if (hitHead || hitBody) {
                pickup.collected = true;
                if (pickup.kind === 'key') {
                    this.inventory.keys++;
                    this._libMarkSeen('House Key');
                    this.playSfx('key', 0.8);
                    this.awardScore(SCORE_VALUES.key, pickup.x, pickup.y - 50, 'KEY');
                    this.flashMessage('Key acquired. Somewhere, a door becomes nervous.');
                    this.loyalty.prosperity += 1; // recovered house property
                } else if (pickup.kind === 'heart') {
                    this.inventory.hearts++;
                    this._libMarkSeen('Heart Tonic');
                    this.health = Math.min(100, this.health + 18);
                    this.playSfx('heart', 0.8);
                    this.awardScore(SCORE_VALUES.heart, pickup.x, pickup.y - 50, 'HEART');
                    this.flashMessage('Black Heart collected. Morally dubious healing.');
                    this.loyalty.prosperity += 1;
                } else if (pickup.kind === 'relic') {
                    this.inventory.relics[pickup.relic] = true;
                    this._libMarkSeen(pickup.label);
                    this.playSfx('relic', 0.85);
                    this.awardScore(SCORE_VALUES.relic, pickup.x, pickup.y - 50, 'RELIC');
                    const relicLines = {
                        rafterRosary: 'Rafter Rosary gained: stretch reaches higher rafters and smug balconies.',
                        graveBoots: 'Grave Boots gained: jump recovers in mid-air once, because death set a precedent.',
                        parlorHex: 'Parlor Hex gained: your claw swipe reaches farther and upsets salons.',
                        mirrorCollar: 'Mirror Collar gained: it turns aside a third of all harm, and reflects vanity back at the gentry.',
                        moonPaw: 'Moon Paw gained: spells cost markedly less, the moon being notoriously bad with money.',
                        rootWhisker: 'Root Whisker gained: your shots strike harder, having consulted the roots about leverage.',
                        clockworkTail: 'Clockwork Tail gained: it ticks against your master\u2019s whims; possession grips you far less often.',
                        ashBell: 'Ash Bell gained: your claw combos bite deeper and reach farther, ringing of cinders.'
                    };
                    this.showDialogue(relicLines[pickup.relic], 4200);
                    this.loyalty.prosperity += 2; this.loyalty.light += 1; // a treasured heirloom restored to the house
                } else if (pickup.kind === 'powerup') {
                    this.applyPowerup(pickup.powerup, pickup.x, pickup.y);
                }
            }
        });
    }

    applyPowerup(powerup, x, y) {
        if (!powerup) return;
        this.awardScore(powerup.score, x, y - 50, powerup.label.toUpperCase());
        if (powerup.duration > 0) {
            this.activePowerups[powerup.id] = { ...powerup, remaining: powerup.duration };
        }
        if (powerup.id === 'clockworkPlum') {
            this.isPossessed = false;
            this.awardScore(600, x, y - 125, 'HAUNT FREEZE');
        }
        if (powerup.id === 'emberAle' || powerup.id === 'phoenixButton') this.health = Math.min(100, this.health + 35);
        if (powerup.id === 'towerGem' || powerup.id === 'coinGrail' || powerup.id === 'goblinVoucher' || powerup.id === 'secretFiggyPudding') {
            this.awardScore(powerup.id === 'secretFiggyPudding' ? SCORE_VALUES.secret : powerup.score, x, y - 95, 'TREASURE');
        }
        this.playSfx(POWERUP_SFX[powerup.id] || 'powerup', 0.86);
        this.flashMessage(`${powerup.label}: ${powerup.description}.`);
    }

    checkRoomClearBonus() {
        if (this.clearedRooms.has(this.currentRoom)) return;
        const startX = this.currentRoom * ROOM_WIDTH;
        const endX = startX + ROOM_WIDTH;
        const roomHasLivingEnemy = this.entities.some(entity => entity instanceof Enemy && !entity.dead && entity.x >= startX && entity.x < endX);
        const roomHasCandle = this.candles.some(candle => !candle.broken && candle.x >= startX && candle.x < endX);
        if (!roomHasLivingEnemy && !roomHasCandle && this.mapVisited.has(this.currentRoom)) {
            this.clearedRooms.add(this.currentRoom);
            this.awardScore(1200, this.player.x, this.player.y - 205, 'ROOM CLEAR', false);
            this.flashMessage(`${ROOM_NAMES[this.currentRoom]} cleared. The house makes a small offended noise.`);
        }
    }

    checkHouseNeeds() {
        this.items.forEach(item => {
            if (item.collected) return;
            const headY = this.player.y - this.player.stretchHeight;
            if (Math.hypot(this.player.x - item.x, headY - item.y) < 90 || Math.hypot(this.player.x - item.x, this.player.y - item.y) < 74) {
                item.collected = true;
                this.inventory.needs++;
                this.concernScore.mundane += 4; // recovering what the house needs is its plainest mundane duty
                this.awardScore(SCORE_VALUES.need, item.x, item.y - 70, 'HOUSE NEED');
                this.showDialogue(`Recovered the ${item.type}. (${this.inventory.needs}/2 House Needs recovered.) The household notes your usefulness \u2014 Mundane Service rises.`, 4100);
            }
        });
    }

    checkConcerns() {
        this.concerns.forEach(concern => {
            if (concern.resolved) return;
            const headY = this.player.y - this.player.stretchHeight;
            const reachedByHead = Math.hypot(this.player.x - concern.x, headY - concern.y) < 96;
            const reachedByBody = Math.hypot(this.player.x - concern.x, this.player.y - concern.y) < 82;
            if (reachedByHead || reachedByBody) this.resolveConcern(concern);
        });
    }

    resolveConcern(concern) {
        concern.resolved = true;
        const arcadeValue = concern.category === 'arcane' ? 1750 : 1250;
        this.awardScore(arcadeValue + concern.points * 35, concern.x, concern.y - 70, concern.category === 'arcane' ? 'ARCANE' : 'MUNDANE', true, 'faithful');
        this.concernScore[concern.category] += concern.points;
        this.applyLoyaltyShift({ light: concern.category === 'mundane' ? 3 : 2, prosperity: concern.category === 'mundane' ? 5 : 3, harvest: 2, helped: 1 }, concern.x, concern.y - 132, concern.category === 'mundane' ? 'STEWARD' : 'WARD');
        const rewardText = this.applyConcernReward(concern);
        this.concernLog.unshift(concern);
        this.concernLog.length = Math.min(this.concernLog.length, 4);
        this.playSfx(concern.category === 'arcane' ? 'concernArcane' : 'concernMundane', 0.78);
        this.playSfx(VISITOR_SFX[concern.visitor] || 'powerup', 0.62);
        const heading = concern.category === 'arcane' ? 'Arcane Concern settled' : 'Mundane Concern settled';
        const visitorLine = concern.dialogue || `${concern.visitor} depart only mildly offended.`;
        const arcaneReaction = this.getHighArcaneVisitorReaction(concern.visitor);
        const v = VISITOR_VERSE[concern.visitor];
        const verseLine = v ? ` They murmur the old words \u2014 \u201C${v.verse}\u201D (${v.by}).` : '';
        this.showDialogue(`${heading}: ${concern.title}. ${this.era.pronoun} has you ${concern.brief}. ${visitorLine}${arcaneReaction ? ` ${arcaneReaction}` : ''}${verseLine} Reward: ${rewardText}.`, arcaneReaction ? 8200 : 6800, false);
    }

    getHighArcaneVisitorReaction(visitor) {
        if (this.concernScore.arcane < HIGH_ARCANE_VISITOR_REACTIONS.threshold) return '';
        return HIGH_ARCANE_VISITOR_REACTIONS.lines[visitor] || '';
    }

    checkLesserFolkInteractions() {
        this.lesserFolk.forEach(folk => {
            if (folk.resolved) return;
            const headY = this.player.y - this.player.stretchHeight;
            const reachedByHead = Math.hypot(this.player.x - folk.x, headY - folk.y) < 92;
            const reachedByBody = Math.hypot(this.player.x - folk.x, this.player.y - folk.y) < 84;
            if (reachedByHead || reachedByBody) this.resolveLesserFolk(folk);
        });
    }

    resolveLesserFolk(folk) {
        folk.resolved = true;
        const controlledByLord = this.isPossessed;
        const lordInt = this.rulerProfile?.intelligence || 5;
        // Rarely, a lord shrewd enough (intelligence threshold) actually gives a competent order while seizing the cat,
        // so the possessed task turns PRODUCTIVE (prosperity) instead of ruinous.
        const competentPossession = controlledByLord && (lordInt >= 9 || (lordInt >= 8 && Math.random() < 0.5));
        if (controlledByLord && !competentPossession) {
            this.applyLoyaltyShift({ dark: 4, ruin: folk.ruin, military: Math.ceil(folk.ruin * 0.65), harmed: 1 }, folk.x, folk.y - 118, 'RUIN');
            this.awardScore(240 + folk.ruin * 70, folk.x, folk.y - 68, 'DARK DUTY', false, 'betrayal');
            const bonus = this.getBetrayalResistanceBonus();
            this.showDialogue(`${folk.role}: ${folk.task}. ${folk.possessed.replace('{RULER}', this.rulerRef())} Dark Service rises; soldiers, hunger, and bad orders gain ground. Betrayal bonus x${bonus.toFixed(2)} for opposing a more competent master.`, 6800, false);
            this.playSfx('uiDeny', 0.64);
        } else if (controlledByLord && competentPossession) {
            this.applyLoyaltyShift({ light: 3, prosperity: folk.prosperity, harvest: Math.ceil(folk.prosperity * 0.6), helped: 1 }, folk.x, folk.y - 118, 'SHREWD ORDER');
            this.concernScore.mundane += 2;
            this.awardScore(520 + folk.prosperity * 70, folk.x, folk.y - 68, 'SHREWD ORDER', false);
            this.showDialogue(`${folk.role}: ${folk.task}. ${folk.free} Your unusually shrewd master (wit ${lordInt}/10) gives a competent order even while seizing you \u2014 the estate prospers despite the possession.`, 6600, false);
            this.playSfx('concernMundane', 0.6);
        } else {
            this.applyLoyaltyShift({ light: 4, prosperity: folk.prosperity, harvest: Math.ceil(folk.prosperity * 0.7), helped: 1 }, folk.x, folk.y - 118, 'PROSPER');
            this.concernScore.mundane += 3;
            this.awardScore(620 + folk.prosperity * 80, folk.x, folk.y - 68, 'COMMON GOOD', false);
            this.showDialogue(`${folk.role}: ${folk.task}. ${folk.free} The estate grows a little more Stardew and a little less siege pit.`, 6200, false);
            this.playSfx('concernMundane', 0.54);
        }
    }

    applyLoyaltyShift(delta, x = this.player.x, y = this.player.y - 160, label = 'ESTATE') {
        Object.entries(delta).forEach(([key, value]) => {
            this.loyalty[key] = Math.max(0, (this.loyalty[key] || 0) + value);
        });
        const net = this.getLoyaltyNet();
        const color = net >= 0 ? '#9cffd0' : '#ff4778';
        this.scorePopups.push({ x, y, points: `${net >= 0 ? '+' : ''}${net}`, label, life: 1.45, scale: 1, seed: Math.random() * 100, color });
    }

    getHouseServiceTotal() {
        return this.concernScore.mundane + this.concernScore.arcane;
    }

    getHouseServiceGrade() {
        const total = this.getHouseServiceTotal();
        if (total >= 180) return { title: 'PARAGON SERVANT', color: '#fff66b', text: 'Every ledger smiles, every witch-post nods, and the house almost appears administratively sane.' };
        if (total >= 115) return { title: 'MODEL FAMILIAR', color: '#9cffd0', text: 'The staff, visitors, clergy, and odd road-things agree: this cat is unnervingly useful.' };
        if (total >= 60) return { title: 'ADEQUATE MENACE', color: '#8af7ff', text: 'Enough domestic and arcane problems were settled that the household may avoid immediate scandal.' };
        if (total >= 25) return { title: 'SPOTTY SERVICE', color: '#ff9b5f', text: 'A few concerns were handled, but many ledgers remain damp, hexed, or aggressively unsigned.' };
        return { title: 'NEGLECTED HOUSE', color: '#ff4778', text: 'Most House Service concerns went unanswered; the manor is filing complaints in several dead languages.' };
    }

    getLoyaltyNet() {
        return Math.round(this.loyalty.light + this.loyalty.prosperity + this.loyalty.harvest - this.loyalty.dark - this.loyalty.ruin - this.loyalty.military);
    }

    getAllegiance() {
        // FAITHFUL (+) vs FICKLE (-) STANCE, distinct from the estate economy net (getLoyaltyNet). Driven only by
        // allegiance-relevant acts so betrayal visibly swings the slider left: live infiltrators you let in, folk you
        // harmed, dark deeds, and the declared-traitor flag pull fickle; folk/allies you helped pull faithful.
        const inf = this.countEnemies('inf');
        const rallied = this.countEnemies('rallied');
        let a = this.loyalty.helped * 4 + rallied * 6 - (this.loyalty.harmed * 4 + this.loyalty.dark * 2 + inf * 6);
        if (this.traitor) a -= 40;
        return Math.round(a);
    }

    getEstateOutcome() {
        const net = this.getLoyaltyNet();
        if (net >= 120) return { title: 'GOLDEN MANOR', color: '#fff66b', text: 'The estates prosper mightily: barns swell, market stalls multiply, peasants argue about jam instead of famine, and the ruling houses accidentally become competent.' };
        if (net >= 55) return { title: 'PROSPEROUS ESTATE', color: '#9cffd0', text: 'The manor economies survive and grow: fields are planted, mills turn, kitchens feed people, and lesser folk begin to trust the Familiar more than the aristocracy.' };
        if (net >= -35) return { title: 'UNCERTAIN HOUSE', color: '#f3dfbd', text: 'The estates limp onward between harvest and horror. Some villages flourish, some gates smoke, and everyone keeps one eye on the road.' };
        if (net >= -95) return { title: 'SIEGE-SHADOWED MANOR', color: '#ff9b5f', text: 'Bad orders and ruined livelihoods invite armed men to the walls. Trade fails, tenants flee, and the house survives only by becoming uglier.' };
        return { title: 'MILITARY OVERRUN', color: '#ff4778', text: 'The manor is overrun. Soldiers pour through the roads, the lesser folk are cut down or scattered, and every human household collapses beneath aristocratic folly.' };
    }

    applyConcernReward(concern) {
        const reward = concern.reward;
        if (!reward) return 'Household gratitude, which is not legal tender';
        if (reward.type === 'key') {
            this.inventory.keys += reward.amount || 1;
            this.awardScore(350, concern.x, concern.y - 120, 'ESTATE KEY', false);
        } else if (reward.type === 'health') {
            this.health = Math.min(100, this.health + (reward.amount || 0));
        } else if (reward.type === 'mana') {
            this.mana = Math.min(100, this.mana + (reward.amount || 0));
        } else if (reward.type === 'healthMana') {
            this.health = Math.min(100, this.health + (reward.health || 0));
            this.mana = Math.min(100, this.mana + (reward.mana || 0));
        } else if (reward.type === 'score') {
            this.awardScore(reward.amount || 0, concern.x, concern.y - 120, 'VISITOR BONUS', false);
        } else if (reward.type === 'powerup') {
            const powerup = POWERUP_DECK.find(entry => entry.id === reward.id);
            if (powerup && powerup.duration > 0) {
                this.activePowerups[powerup.id] = { ...powerup, remaining: powerup.duration };
                if (powerup.id === 'clockworkPlum') this.isPossessed = false;
            }
        }
        this.scorePopups.push({ x: concern.x, y: concern.y - 145, points: reward.label || 'REWARD', label: 'REWARD', life: 1.35, scale: 1, seed: Math.random() * 100, color: concern.color || '#8af7ff' });
        return reward.label || 'Visitor favour';
    }

    checkGuestChatter(dt) {
        this.guestTalkCooldown = Math.max(0, this.guestTalkCooldown - dt);
        if (this.guestTalkCooldown > 0) return;
        const guest = this.getGuestMarkers().find(marker => Math.abs(this.player.x - marker.x) < 130);
        if (!guest) return;
        this.guestTalkCooldown = 7.5;
        const lines = [
            `${guest.name}: "I say, is that cat stretching, or has dinner been delayed again?"`,
            `${guest.name}: "In my country we call this aristocracy. Then we leave."`,
            `${guest.name}: "A charming house. One door screamed at me in Latin."`,
            `${guest.name} awaits the master's attention — your lord or lady receives the guests in person, mana permitting.`
        ];
        this.showDialogue(lines[Math.floor(Math.random() * lines.length)], 3600, false);
    }

    advanceEra() {
        if (this.eraGrades) this.eraGrades.push({ era: this.era.label, grade: this.getHouseServiceGrade() });   // report-card retention
        this.awardScore(SCORE_VALUES.era, this.player.x, this.player.y - 180, 'ERA CLEAR');
        if (this.eraIndex >= ERA_DATA.length - 1) {
            this.finishRun('Against every prediction of Church, salon, Parliament, and basic furniture, you have served four households without being put in a pie. Familiar work complete.');
            return;
        }
        this.playSfx('eraClear', 0.86);
        // Between eras: a House Service grade + estate outcome card before moving on.
        this.interlude = { grade: this.getHouseServiceGrade(), outcome: this.getEstateOutcome(), era: this.era, traitor: this.isTraitor(), timer: 0 };
        this.gameMode = GAME_MODE.INTERLUDE;
    }

    proceedToNextEra() {
        this._libSaveSeen();
        this.applyKarmicCarryover();
        this.eraIndex++;
        this.era = ERA_DATA[this.eraIndex];
        this.camera.x = 0;
        this.currentRoom = 0;
        this.interlude = null;
        this.gameMode = GAME_MODE.PLAYING;
        this.spawnEraContent(true);
        this.autosaveJourney();   // checkpoint the new era to the active named journey
        const r = this._karmicResidue;
        if (r && (Math.abs(r.deed) > 6 || Math.abs(r.estate) > 6)) {
            const rep = r.deed > 6 ? 'a faithful servant' : r.deed < -6 ? 'a known turncoat'
                : r.estate > 6 ? 'a steward of plenty' : 'a bringer of ruin';
            this.flashMessage(`A new household, a fresh ledger \u2014 but word travels: they have heard you were ${rep}.`);
        }
    }

    applyKarmicCarryover() {
        // A new household, a (mostly) clean ledger. The hundreds of deeds from the era just finished do NOT carry over
        // verbatim; instead the familiar's REPUTATION carries as a small KARMIC RESIDUE \u2014 same direction (faithful vs
        // fickle, prosperous vs ruinous), but sqrt-compressed and hard-capped to ~\u00b135 off the neutral defaults, so each
        // era starts near-zero with only a modest head-start or stain. Loyalty STATUS persists; the tallies reset.
        const L = this.loyalty;
        const estateNet = this.getLoyaltyNet();                       // economy lean (can be \u00b1hundreds)
        const deedNet = (L.helped || 0) * 4 - (L.harmed || 0) * 4 - (L.dark || 0) * 2; // allegiance STANCE from persistent deeds (excludes transient live-enemy counts)
        const CAP = 35;
        const karm = (v) => Math.sign(v) * Math.min(CAP, Math.round(Math.sqrt(Math.abs(v)) * 4.2));
        const kEstate = karm(estateNet);                              // \u00b135 economy residue
        const kDeed = karm(deedNet);                                  // \u00b135 allegiance residue (on the allegiance scale)
        // Rebuild the ledger near neutral so getLoyaltyNet() \u2248 kEstate and getAllegiance() \u2248 kDeed (both modest).
        this.loyalty = {
            light: 0, dark: 0,
            prosperity: Math.max(0, kEstate),
            ruin: Math.max(0, -kEstate),
            harvest: 0, military: 0,
            helped: Math.max(0, Math.round(kDeed / 4)),
            harmed: Math.max(0, Math.round(-kDeed / 4))
        };
        // Loyalty STATUS carries: a familiar who ended fickle stays under suspicion; one who reformed sheds the brand.
        this.traitor = this.traitor && (kDeed < 0 || kEstate < -10);
        this._karmicResidue = { estate: kEstate, deed: kDeed };       // for the era-open flash
    }

    finishRun(message) {
        this.gameComplete = true;
        this.playSfx('complete', 0.9);
        if (this.activeJourney) { deleteJourneyRecord(this.activeJourney); this.activeJourney = null; } // a completed journey leaves the rolls
        this.showDialogue(message, 9000);
        const entry = this.buildScoreEntry('CAT');
        if (this.qualifiesForHighScore(entry.score)) {
            this.pendingScoreEntry = entry;
            this.initialEntry = { letters: ['C', 'A', 'T'], index: 0, charIndexes: [2, 0, 19] };
            setTimeout(() => {
                if (this.gameComplete) this.gameMode = GAME_MODE.INITIALS;
            }, 5200);
        }
    }

    buildScoreEntry(initials) {
        const serviceGrade = this.getHouseServiceGrade();
        return {
            initials,
            score: this.score,
            mundane: this.concernScore.mundane,
            arcane: this.concernScore.arcane,
            service: this.getHouseServiceTotal(),
            serviceGrade: serviceGrade.title,
            stage: this.era.label,
            needs: this.inventory.needs,
            relics: Object.values(this.inventory.relics).filter(Boolean).length,
            rooms: this.mapVisited.size,
            secrets: this.secretsFound,
            loyalty: this.getLoyaltyNet(),
            outcome: this.getEstateOutcome().title,
            helped: this.loyalty.helped,
            harmed: this.loyalty.harmed
        };
    }

    qualifiesForHighScore(score) {
        return this.highScores.length < 20 || score > this.highScores[this.highScores.length - 1].score;
    }

    commitHighScoreEntry() {
        if (!this.pendingScoreEntry) {
            this.gameMode = GAME_MODE.ATTRACT;
            return;
        }
        const initials = this.initialEntry.letters.join('').trim() || 'CAT';
        this.highScores.push({ ...this.pendingScoreEntry, initials });
        this.highScores.sort((a, b) => b.score - a.score);
        this.highScores = this.highScores.slice(0, 20);
        this.saveHighScores();
        this.bestScore = Math.max(this.bestScore, this.highScores[0]?.score || 0);
        localStorage.setItem('familiarBestScore', String(this.bestScore));
        this.pendingScoreEntry = null;
        this.gameMode = GAME_MODE.ATTRACT;
        this.attractPageIndex = 1;
        this.attractTimer = 0;
        this.playSfx('eraClear', 0.75);
    }

    triggerPossession() {
        this.isPossessed = true;
        this.playSfx('possessionStart', 0.82);
        // The lord/lady seizes the cat and MARCHES it to a NEARBY task: 80% a mundane household chore (a lesser-folk),
        // 20% a strategic defence errand (a green-heart defender). Duration is ~1.7x the old waggle, still capped.
        const px = this.player.x, py = this.player.y;
        const near = (e) => Math.hypot(e.x - px, e.y - py) < 1700;
        const dist = (e) => Math.hypot(e.x - px, e.y - py);
        const folk = this.lesserFolk.filter(f => !f.resolved && near(f)).sort((a, b) => dist(a) - dist(b));
        const defenders = this.entities.filter(e => e instanceof Enemy && e.ally && !e.dead && near(e)).sort((a, b) => dist(a) - dist(b));
        const guests = this.getGuestMarkers().filter(g => near(g)).sort((a, b) => dist(a) - dist(b));
        // If a guest is close, the lord often shows the cat off to them; otherwise a defence errand or a chore.
        const wantsGuest = guests.length && Math.random() < 0.45;
        const wantsDefense = Math.random() < 0.2;
        let task;
        if (wantsGuest) task = { type: 'guest', targetX: guests[0].x, targetY: guests[0].y, entity: null, guestName: guests[0].name.split(',')[0], label: 'a guest', resolved: false };
        else if (wantsDefense && defenders.length) task = { type: 'defense', targetX: defenders[0].x, targetY: defenders[0].y, entity: defenders[0], label: 'a defender', resolved: false };
        else if (folk.length) task = { type: 'mundane', targetX: folk[0].x, targetY: folk[0].y, entity: folk[0], label: folk[0].role, resolved: false };
        else if (defenders.length) task = { type: 'defense', targetX: defenders[0].x, targetY: defenders[0].y, entity: defenders[0], label: 'a defender', resolved: false };
        else if (guests.length) task = { type: 'guest', targetX: guests[0].x, targetY: guests[0].y, entity: null, guestName: guests[0].name.split(',')[0], label: 'a guest', resolved: false };
        else task = { type: 'fidget', targetX: px + (Math.random() < 0.5 ? -1 : 1) * 420, targetY: py, entity: null, label: 'nothing useful', resolved: false };
        this.possessionTask = task;
        this.possessionTimer = task.type === 'fidget' ? 2.6 : 5.4; // <= ~1.7x the old 3.2s
        const line = this.era.possession[Math.floor(Math.random() * this.era.possession.length)];
        const errand = this.possessionErrandVerb(task);
        this.showDialogue(`${line}  (Seized — you are ${errand}.)`, 3400, false);
    }

    possessionErrandVerb(task) {
        const what = task.type === 'guest' ? task.guestName : task.label;
        let pool = POSSESSION_ERRAND_VERBS[task.type] || POSSESSION_ERRAND_VERBS.fidget;
        if ((this.eraIndex || 0) >= 2 && ORTHON_ERRAND_VERBS[task.type] && Math.random() < 0.5) pool = ORTHON_ERRAND_VERBS[task.type];
        const t = pool[Math.floor(Math.random() * pool.length)];
        return t.replace('{what}', what || 'nothing useful');
    }

    resolvePossessionDefense(ally) {
        // The lord's seizure redeploys a defender to a strategic objective. A shrewd master (high intelligence) gives a
        // competent order that strengthens the line; a dull one mostly bungles it.
        const objectives = [
            ['man the gatehouse', 'sound the alarm', 'raise the portcullis', 'muster the bailey'],
            ['secure the armoury', 'sound the muster', 'bar the postern', 'rally the yeomen'],
            ['post the musketeers', 'guard the powder store', 'hold the carriage drive', 'man the saluting guns'],
            ['lock the area railings', 'light the gate lamps', 'guard the servants\u2019 stair', 'watch the river door']
        ][this.eraIndex] || ['man the gatehouse', 'sound the alarm', 'hold the line', 'guard the door'];
        const objective = objectives[Math.floor(Math.random() * objectives.length)];
        const lordInt = this.rulerProfile?.intelligence || 5;
        const competent = lordInt >= 9 || (lordInt >= 8 && Math.random() < 0.5) ? true : Math.random() < 0.45;
        if (!competent) {
            ally.dead = true;
            this.applyLoyaltyShift({ ruin: 8, military: 5 }, ally.x, ally.y - 80, 'BAD ORDER');
            this.awardScore(180, ally.x, ally.y - 60, 'BUNGLED ORDER', false, 'betrayal');
            this.showDialogue(`${this.rulerProfile.displayName} seizes you to ${objective} \u2014 and botches it. A defender blunders off post and the line wavers.`, 4200, false);
            this.playSfx('uiDeny', 0.6);
        } else {
            this.applyLoyaltyShift({ light: 3, prosperity: 4 }, ally.x, ally.y - 80, 'REDEPLOYED');
            this.awardScore(420, ally.x, ally.y - 60, 'GOOD ORDER', false);
            this.showDialogue(`${this.rulerProfile.displayName} (wit ${lordInt}/10) marches you to ${objective}. The order is sound and the line firms up.`, 4200, false);
            this.playSfx('concernMundane', 0.5);
        }
    }

    creditPossessedService() {
        // Obeying the lord's seizure -- even grudgingly, even when deeply fickle -- slowly rebuilds loyalty to
        // the house. A small, dependable rightward nudge on the ALLEGIANCE gauge for every task performed.
        this.loyalty.helped += 1;
        this.flashMessage('You served under the lord\u2019s hand. Loyalty to the house creeps a little upward.');
    }

    resolvePossessionGuest(task) {
        // The lord/lady marches the cat to perform before a nearby guest and attends in person. Rolled on wit.
        const lord = this.rulerProfile, name = lord.displayName, L = this.loyalty;
        const r = Math.random();
        let outcome;
        if (r < 0.06) outcome = 'neutral';
        else if (r < 0.06 + (10 - lord.intelligence) * 0.05) outcome = 'flop';
        else outcome = 'delight';
        let caption, msg;
        if (outcome === 'delight') { L.prosperity += 3; L.light += 1; caption = 'GUEST DELIGHTED'; msg = `${name} (wit ${lord.intelligence}/10) presents you to ${task.guestName}, who is delighted by the performing familiar.`; }
        else if (outcome === 'flop') { L.ruin += 2; caption = 'A FLOP'; msg = `${name} parades you before ${task.guestName} to general embarrassment; the act falls flat.`; }
        else { L.harvest += 2; caption = 'A CURIOUS GIFT'; msg = `Your turn before ${task.guestName} baffles everyone, yet the guest leaves an odd gift of provisions.`; }
        // Make the ruler physically present at the guest for the audience vignette.
        this.guestAudience = { x: task.targetX, y: task.targetY, timer: 3.6, outcome: outcome === 'delight' ? 'charm' : outcome === 'flop' ? 'offend' : 'neutral', caption };
        this.awardScore(360, task.targetX, task.targetY - 80, caption, false, 'neutral');
        this.showDialogue(msg, 4200, true);
    }

    flashMessage(message) {
        if (this.messageHistory[0] && this.messageHistory[0].text === message) return;
        this.messageHistory.unshift({ text: message, t: Date.now() });
        this.messageHistory.length = Math.min(this.messageHistory.length, 3);
        this.showDialogue(message, 2600, false);
    }

    showDialogue(text, duration = 5000, useRulerPortrait = true) {
        duration = Math.round(duration * DIALOGUE_HOLD_SCALE); // hold a little longer so messages are readable
        const box = document.getElementById('dialogue-box');
        const portrait = document.getElementById('dialogue-portrait');
        const txt = document.getElementById('dialogue-text');
        const img = useRulerPortrait ? this.assets[this.era.portraitAsset] : null;
        portrait.style.backgroundImage = img ? `url(${img.src})` : 'linear-gradient(135deg, #221, #554)';
        txt.innerText = text;
        box.style.display = 'block';
        if (this.dialogueTimeout) clearTimeout(this.dialogueTimeout);
        this.dialogueTimeout = setTimeout(() => { box.style.display = 'none'; }, duration);
    }

    draw() {
        const uiLayer = document.getElementById('ui-layer');
        if (uiLayer) uiLayer.style.display = this.gameMode === GAME_MODE.PLAYING || this.gameMode === GAME_MODE.PAUSED || this.gameMode === GAME_MODE.COMMANDS ? 'block' : 'none';
        this.ctx.clearRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
        this.ctx.save();
        const _shk = this.shakeMag > 0.25 ? this.shakeMag : 0;
        const _sx = _shk ? (Math.random() * 2 - 1) * _shk : 0, _sy = _shk ? (Math.random() * 2 - 1) * _shk : 0;
        this.ctx.translate(-this.camera.x + _sx, -this.camera.y + _sy);
        this.drawBackground();
        this.level.draw(this.ctx, this.assets, this.era, this.eraIndex, this.camera);
        this.drawTerrainDecals();
        this.drawDeepLiquids();
        this.drawUpdrafts();
        this.drawCandles();
        this.drawGates();
        this.drawHiddenTerrainBlocks();
        this.drawFloorPassages();
        this.drawGuests();
        this.drawGuestAudience();
        this.drawConsortPresence();
        this.drawLordPresence();
        this.drawPickups();
        this.drawHouseNeeds();
        this.drawConcerns();
        this.drawLesserFolk();
        const cullD = this.computeCullMask();
        for (let i = 0; i < this.entities.length; i++) { const entity = this.entities[i]; if (entity === this.player || (cullD[i] & 2)) { entity.draw(this.ctx, this.assets, this.era, this); if (this.gameMode === GAME_MODE.PLAYING && entity instanceof Enemy && !entity.dead && entity.name) this._libMarkSeen(entity.name); } }
        this.drawSpies();
        this.drawShotDrops();
        this.drawBossWorld();
        this.drawBullets();
        this.drawEnemyBullets();
        this.drawSkirmishShots();
        this.drawOptions();
        this.drawMagicBursts();
        this.drawAttack();
        this.drawSparks();
        this.drawExitDoor();
        this.drawEnhancementLayer();
        this.ctx.restore();
        if (this.gameMode === GAME_MODE.ATTRACT) {
            this.drawAttractMode();
            this.drawRasterOverlay();
            return;
        }
        if (this.spellFlash) { const fa = Math.max(0, this.spellFlash.timer / (this.spellFlash.max || 0.32)); this.ctx.save(); this.ctx.globalAlpha = fa * 0.45; this.ctx.fillStyle = this.spellFlash.color; this.ctx.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT); this.ctx.restore(); }
        if (this.gameMode === GAME_MODE.PLAYING) this.drawRegionAtmosphere();
        if (this.bossBanner) this.drawBossBanner();
        this.drawEstateConditionOverlay();
        this.drawBossOverlay();
        this.drawRegionSign();
        this.drawEraDossier();
        this.drawMetroidvaniaHUD();
        this.drawScoreHUD();
        this.drawConcernHUD();
        this.drawLoyaltyHUD();
        this.drawManorMana();
        this.drawSpellWheel();
        this.drawMiniMap();
        this.drawScorePopups();
        this.drawMessageTicker();
        this.drawConcernLogOverlay();
        if (this.roomMessageTimer > 0) this.drawRoomBanner();
        if (this.isPossessed) this.drawPossessionOverlay();
        if (this.gameComplete || this.runDead) this.drawCompletionOverlay();
        if (this.gameMode === GAME_MODE.PAUSED) this.drawPauseOverlay();
        if (this.gameMode === GAME_MODE.INTERLUDE) this.drawInterludeOverlay();
        if (this.gameMode === GAME_MODE.COMMANDS) { this.explainMode ? ((this.explainIndex >= TUTORIAL_STEPS.length) ? this.drawSplashHighScores() : this.drawDemoTutorialPage()) : this.drawCommandReference(); }
        if (this.gameMode === GAME_MODE.INITIALS) this.drawInitialsEntry();
        if (this.gameMode === GAME_MODE.JOURNEYS) this.drawJourneys();
        if (this.gameMode === GAME_MODE.MAP) this.drawRegionMap();
        if (this.gameMode === GAME_MODE.LIBRARY) this.drawLibrary();
        this.drawRasterOverlay();
    }

    drawTerrainDecals() {
        // Region-keyed DECALS scattered on the rock (moss/vines/runes in the crypt, frost/soot up high, cobwebs/stains
        // in the manor) + faint SPARKLES behind pickups. Seeded per-platform (stable), camera-culled, governor-gated,
        // and faint so the primary Rosebud terrain stays dominant. From the generated enhancement library.
        if (this.perfLevel >= 2 || this.gameMode !== GAME_MODE.PLAYING) return;
        const ctx = this.ctx, a = this.assets;
        const _rs = ((this.runSeed || 1) % 99991) * 0.000137;
        const hash = (i) => { const s = Math.sin((i + _rs) * 91.7) * 43758.5; return s - Math.floor(s); };
        const setFor = (region) => {
            if (region === 'crypt') return [a.fxMoss, a.fxVine, a.fxRune, a.fxCrack];
            if (region === 'sky') return [a.fxFrost, a.fxSoot, a.fxCrack];
            if (region === 'rooftop') return [a.fxSoot, a.fxCobweb, a.fxCrack];
            if (region === 'town') return [a.fxStain, a.fxSoot, a.fxCrack];
            return [a.fxCrack, a.fxStain, a.fxCobweb];
        };
        ctx.save();
        const plats = this.level.visiblePlatforms(this.camera);
        const limit = this.perfLevel < 1 ? 1e9 : 60; // thin out under load
        let drawn = 0;
        for (const p of plats) {
            if (p.shaft || p.w < 110 || drawn > limit) continue;
            const h = hash(p.x * 0.013 + p.y * 0.017);
            if (h < 0.5) continue; // only ~half the ledges get a decal, so it stays sparse
            const set = setFor(p.region).filter(Boolean);
            if (!set.length) continue;
            const im = set[Math.floor(hash(p.x + p.y) * set.length) % set.length];
            if (!im) continue;
            const s = Math.min(p.w * 0.7, 70 + h * 70);
            const dx = p.x + (p.w - s) * hash(p.x * 0.7);
            ctx.globalAlpha = 0.26 + h * 0.16;
            ctx.drawImage(im, dx, p.y - s * 0.46, s, s);
            drawn++;
        }
        // sparkles behind pickups (juice)
        if (a.fxSparkleA && this.pickups) {
            const t = Date.now() / 1000, camL = this.camera.x - 60, camR = this.camera.x + DESIGN_WIDTH + 60;
            for (const pk of this.pickups) {
                if (pk.collected || pk.x < camL || pk.x > camR) continue;
                const im = (pk.serial || Math.round(pk.x)) % 2 ? a.fxSparkleB : a.fxSparkleA;
                if (!im) continue;
                const pulse = 0.4 + 0.4 * Math.sin(t * 3 + pk.x * 0.05);
                const s = 52 + 10 * Math.sin(t * 2 + pk.y * 0.05);
                ctx.globalAlpha = 0.22 + 0.22 * pulse;
                ctx.drawImage(im, pk.x - s / 2, (pk.y || 0) - s / 2, s, s);
            }
        }
        // heraldry BANNERS hung high on the manor interior walls (flavor; manor only, behind the action)
        if (a.fxBanner0 && this.camera.x < MANOR_INTERIOR_WIDTH) {
            const banners = [a.fxBanner0, a.fxBanner1, a.fxBanner2].filter(Boolean);
            const camL = this.camera.x - 60, camR = this.camera.x + DESIGN_WIDTH + 60;
            for (let bx = Math.floor(camL / 1100) * 1100; bx < camR; bx += 1100) {
                if (bx < 400 || bx > MANOR_INTERIOR_WIDTH - 400) continue;
                const hb = hash(bx * 0.021); if (hb < 0.45) continue;
                const im = banners[Math.floor(hb * banners.length) % banners.length];
                const by = 150 + hb * 90;
                if (by + 160 < this.camera.y || by > this.camera.y + DESIGN_HEIGHT) continue;
                ctx.globalAlpha = 0.5; ctx.drawImage(im, bx + hash(bx) * 200, by, 96, 160);
            }
        }
        ctx.globalAlpha = 1;
        ctx.restore();
    }

    drawEnhancementLayer() {
        // Subtle accent overlay drawn OVER the primary Rosebud art: a low-opacity biome vignette + a sparse drifting
        // atmosphere of motes keyed to the current band. Fully governor-gated so it never costs frames, and kept
        // faint so the game still reads ~90% as the original art. All accents null-guard their (background-loaded) PNGs.
        if (this.perfLevel >= 2 || this.gameMode !== GAME_MODE.PLAYING) return;
        const ctx = this.ctx, a = this.assets, t = Date.now() / 1000;
        const cx = this.camera.x, cy = this.camera.y, py = this.player.y, px = this.player.x;
        // band selection: exotic sky / sky / manor-road / deep / exotic deep
        let vig, par, paccent;
        if (py < HEIGHT_CEIL) { vig = a.fxVigExotic; par = a.fxParStar; paccent = '#dfe9ff'; }
        else if (py < -300) { vig = a.fxVigSky; par = a.fxParMote; paccent = '#c8b6ff'; }
        else if (py > BEDROCK_SEAL_Y) { vig = a.fxVigExotic; par = a.fxParSpore; paccent = '#9bff66'; }
        else if (py > 1700) { vig = a.fxVigDeep; par = a.fxParEmber; paccent = '#ff9a4d'; }
        else { vig = a.fxVigManor; par = a.fxParAsh; paccent = '#b0a890'; }
        ctx.save();
        // vignette (very faint; only at full perf to be safe)
        if (vig && this.perfLevel < 1) {
            ctx.globalAlpha = 0.16;
            ctx.drawImage(vig, cx - 20, cy - 20, DESIGN_WIDTH + 40, DESIGN_HEIGHT + 40);
        }
        // drifting motes (sparse; count thins with perf)
        if (par) {
            const n = this.perfLevel < 1 ? 22 : 12;
            ctx.globalAlpha = 0.5;
            for (let i = 0; i < n; i++) {
                const seedx = (i * 167.13) % 1, seedy = (i * 91.7) % 1;
                const driftX = ((i * 211 + t * (18 + (i % 5) * 6)) % (DESIGN_WIDTH + 120)) - 60;
                const driftY = ((i * 137 - t * (10 + (i % 4) * 5)) % (DESIGN_HEIGHT + 120) + (DESIGN_HEIGHT + 120)) % (DESIGN_HEIGHT + 120) - 60;
                const mx = cx + driftX, my = cy + driftY;
                const s = 10 + (i % 4) * 5, tw = 0.4 + 0.6 * Math.sin(t * 2 + i);
                ctx.globalAlpha = 0.18 + 0.28 * tw;
                ctx.drawImage(par, mx, my, s, s);
            }
        }
        // a faint mist band hugging the floor of the current room
        if (a.fxMist && this.perfLevel < 1) {
            ctx.globalAlpha = 0.12;
            const drift = (t * 12) % 512;
            for (let mx = cx - 512 + drift; mx < cx + DESIGN_WIDTH + 60; mx += 512) ctx.drawImage(a.fxMist, mx, cy + DESIGN_HEIGHT - 200, 512, 160);
        }
        ctx.globalAlpha = 1;
        ctx.restore();
    }

    drawAtmosphereLayer() {
        // Mid-ground PARALLAX for the most-seen surface band (distant towers/chimneys behind the manor, crags/trees
        // behind the town/road) + GODRAYS slanting through the heights. Behind the world, parallax-scrolled, faint,
        // governor-gated. Adds depth to the playfield without touching the primary art.
        if (this.perfLevel >= 2 || this.gameMode !== GAME_MODE.PLAYING) return;
        const ctx = this.ctx, a = this.assets, cx = this.camera.x, cy = this.camera.y, py = this.player.y;
        ctx.save();
        // Surface mid-ground silhouettes (only near the surface band, y ~ -500..1100)
        if (py > -600 && py < 1300) {
            const onRoad = this.player.x >= MANOR_INTERIOR_WIDTH;
            const far = onRoad ? a.fxParaCrags : a.fxParaTowers;
            const near = onRoad ? a.fxParaTrees : a.fxParaChimneys;
            const horizon = 980; // silhouettes stand on the surface line
            // far layer (slow parallax)
            if (far) {
                ctx.globalAlpha = 0.28;
                const px = cx * 0.82; const tile = 512;
                for (let x = cx - (px % tile) - tile; x < cx + DESIGN_WIDTH + tile; x += tile) ctx.drawImage(far, x, horizon - 256, tile, 256);
            }
            // near layer (faster parallax)
            if (near) {
                ctx.globalAlpha = 0.4;
                const px = cx * 0.9; const tile = 512;
                for (let x = cx - (px % tile) - tile; x < cx + DESIGN_WIDTH + tile; x += tile) ctx.drawImage(near, x, horizon - 200, tile, 256);
            }
        }
        // Godrays through the heights / exotic sky
        if (py < -300 && a.fxGodray) {
            ctx.globalAlpha = 0.16;
            const tile = 256;
            for (let x = Math.floor((cx - 100) / tile) * tile; x < cx + DESIGN_WIDTH + 100; x += tile) ctx.drawImage(a.fxGodray, x, cy - 20, tile, Math.min(520, DESIGN_HEIGHT));
        }
        ctx.globalAlpha = 1;
        ctx.restore();
    }

    drawDeepHeightDecor() {
        // Parallax DECOR drawn behind the world: DF-style tower-cap fungus, crystals, stalactites/stalagmites, roots
        // and ore in the deeps; floating isles, distant spires and aurora in the heights/exotic-sky. Seeded + stable
        // per world cell, camera-culled, governor-gated. Faint/behind so the primary Rosebud terrain stays dominant.
        if (this.gameMode !== GAME_MODE.PLAYING) return;
        const ctx = this.ctx, a = this.assets, t = Date.now() / 1000;
        const cx = this.camera.x, cy0 = this.camera.y, cy1 = this.camera.y + DESIGN_HEIGHT;
        const _rs = ((this.runSeed || 1) % 99991) * 0.000137;
        const hash = (i) => { const s = Math.sin((i + _rs) * 12.9898) * 43758.5453; return s - Math.floor(s); };
        ctx.save();
        // SOLID rock formations in the REGULAR deeps + heights \u2014 now drawn from the generated geometry (Level.formations)
        // so the colourful banded masses, their shelf-ledges and the shaft channel match what the player actually stands on.
        this.drawFormations(false);
        // FINE DECOR (fungus / crystals / stalactites / isles / aurora) \u2014 sheds at lean (perfLevel >= 2) to protect FPS,
        // but the big formations above persist at every level.
        // DEEPS: from the normal deep floor down through the exotic sub-deep.
        if (this.perfLevel < 2 && cy1 > 1700) {
            const dTop = Math.max(1760, cy0 - 100), dBot = Math.min(EXOTIC_DEEP_FLOOR_Y + 40, cy1 + 100);
            // tower-cap fungus + crystals + stalagmites, distributed across EVERY visible depth band (grounded at band floors)
            const fung = [a.fxFungus0, a.fxFungus1, a.fxFungus2];
            for (let gx = Math.floor((cx - 200) / 330) * 330; gx < cx + DESIGN_WIDTH + 200; gx += 330)
                for (let band = Math.floor(dTop / 380) * 380; band < dBot; band += 380) {
                    const h = hash(gx * 0.013 + band * 0.0071 + 7); if (h < 0.5) continue;
                    const by = band + 358 + Math.round(hash(gx + band) * 16); if (by < cy0 - 220 || by > cy1 + 220) continue;
                    const bx = gx + hash(gx + band + 1) * 150;
                    ctx.globalAlpha = 0.5;
                    if (h < 0.66 && fung[0]) { const im = fung[Math.floor(hash(gx + band) * 3) % 3]; if (im) { const s = 150 + h * 150; ctx.drawImage(im, bx, by - s, s * 0.75, s); } }
                    else if (h < 0.85 && a.fxCrystal0) { const im = hash(gx + 2) > 0.5 ? a.fxCrystal1 : a.fxCrystal0; if (im) { const s = 110 + h * 90; ctx.drawImage(im, bx, by - s, s * 0.8, s); } }
                    else if (a.fxStalag) { const s = 90 + h * 80; ctx.drawImage(a.fxStalag, bx, by - s, 220, s); }
                }
            // stalactites + roots hanging from each visible band's ceiling
            for (let gx = Math.floor((cx - 200) / 320) * 320; gx < cx + DESIGN_WIDTH + 200; gx += 320)
                for (let band = Math.floor(dTop / 420) * 420; band < dBot; band += 420) {
                    const h = hash(gx * 0.017 + band * 0.009 + 3); if (h < 0.55) continue;
                    const ty = band; if (ty < cy0 - 160 || ty > cy1 + 160) continue;
                    ctx.globalAlpha = 0.45;
                    if (h > 0.76 && a.fxStalac) ctx.drawImage(a.fxStalac, gx, ty, 230, 90 + h * 60);
                    else if (a.fxRoots) ctx.drawImage(a.fxRoots, gx, ty, 200, 160);
                }
            // a few glinting ore veins on the deep walls
            if (this.perfLevel < 1 && a.fxOre) {
                for (let gx = Math.floor((cx - 100) / 540) * 540; gx < cx + DESIGN_WIDTH + 100; gx += 540) {
                    const h = hash(gx * 0.02 + 9); if (h < 0.6) continue;
                    const oy = 2200 + h * (EXOTIC_DEEP_FLOOR_Y - 2400);
                    if (oy < cy0 || oy > cy1) continue;
                    ctx.globalAlpha = 0.45; ctx.drawImage(a.fxOre, gx + hash(gx) * 200, oy, 128, 128);
                }
            }
        }
        // HEIGHTS + EXOTIC SKY: floating isles, distant spires, aurora.
        if (this.perfLevel < 2 && cy0 < -300) {
            if (a.fxSpires) { ctx.globalAlpha = 0.4; const drift = cx * 0.92; ctx.drawImage(a.fxSpires, cx - (drift % 512), -1700, 512, 256); ctx.drawImage(a.fxSpires, cx - (drift % 512) + 512, -1700, 512, 256); }
            const isles = [a.fxIsle0, a.fxIsle1];
            const hTop = Math.max(EXOTIC_SKY_TOP, cy0 - 100), hBot = Math.min(-300, cy1 + 100);
            for (let gx = Math.floor((cx - 200) / 420) * 420; gx < cx + DESIGN_WIDTH + 200; gx += 420)
                for (let band = Math.floor(hTop / 520) * 520; band < hBot; band += 520) {
                    const h = hash(gx * 0.011 + band * 0.0067 + 5); if (h < 0.5) continue;
                    const iy = band + hash(gx + band) * 300; if (iy < cy0 - 200 || iy > cy1 + 200) continue;
                    const im = isles[Math.floor(hash(gx + 6) * 2) % 2]; if (!im) continue;
                    ctx.globalAlpha = 0.5; const s = 140 + h * 130; ctx.drawImage(im, gx + hash(gx + 7) * 180, iy + Math.sin(t * 0.4 + gx) * 12, s, s * 0.6);
                }
            if (cy0 < HEIGHT_CEIL && a.fxAurora) {
                ctx.globalAlpha = 0.4;
                for (let gx = Math.floor((cx - 200) / 512) * 512; gx < cx + DESIGN_WIDTH + 200; gx += 512) {
                    const ay = EXOTIC_SKY_TOP + 200 + hash(gx) * 1500; if (ay < cy0 - 100 || ay > cy1 + 100) continue;
                    ctx.drawImage(a.fxAurora, gx, ay + Math.sin(t * 0.5 + gx * 0.001) * 30, 512, 180);
                }
            }
        }
        ctx.globalAlpha = 1;
        ctx.restore();
    }

    drawFormations(wantExotic) {
        // Render the BLOCKY rock formations from the grid (Level.formations): chunky Metroid-style blocks with bevels,
        // grout, and widely-varying per-block raster "paintedness"; carved cells read as crenellated coral-reef gaps;
        // false brick caps draw identical to solid rock until broken (then their cell opens as a hidden pocket).
        const forms = this.level && this.level.formations; if (!forms || !forms.length) return;
        const ctx = this.ctx, cx = this.camera.x, cy0 = this.camera.y, cy1 = cy0 + DESIGN_HEIGHT;
        const lean = this.perfLevel >= 2;
        const _tx = (!lean && this._fmtTexKey) ? this.assets[this._fmtTexKey] : null;
        this._fmtTexImg = (_tx && _tx.complete && _tx.naturalWidth) ? _tx : null;
        for (const f of forms) {
            if (!!f.exotic !== !!wantExotic || !f.grid) continue;
            const baseY = f.baseY, topY = baseY - f.h;
            if (f.x + f.w / 2 < cx - 600 || f.x - f.w / 2 > cx + DESIGN_WIDTH + 600) continue;
            if (baseY < cy0 - 360 || topY > cy1 + 360) continue;
            const cell = f.cell, gx0 = f.gx0, gy0 = f.gy0, cols = f.cols, rows = f.rows, grid = f.grid, broken = f.brokenCells || {};
            const c0 = Math.max(0, Math.floor((cx - 220 - gx0) / cell)), c1 = Math.min(cols - 1, Math.ceil((cx + DESIGN_WIDTH + 220 - gx0) / cell));
            const r0 = Math.max(0, Math.floor((cy0 - 220 - gy0) / cell)), r1 = Math.min(rows - 1, Math.ceil((cy1 + 220 - gy0) / cell));
            for (let r = r0; r <= r1; r++) {
                const row = grid[r]; if (!row) continue;
                for (let c = c0; c <= c1; c++) {
                    const v = row[c]; if (v === 0) continue;
                    if (v === 2 && broken[r + ',' + c]) continue; // a smashed false brick \u2014 now an open pocket
                    this._drawFormationBlock(ctx, gx0 + c * cell, gy0 + r * cell, cell, f, r, c, lean);
                }
            }
        }
    }

    _cellHash(n) { const s = Math.sin(n * 12.9898 + 7.137) * 43758.5453; return s - Math.floor(s); }
    _formCellTier(f, r, c) {
        // 5-tier organic size field: multi-frequency value noise so cells CLUSTER into same-tier zones at several scales
        // (coarse 3x3 + medium 2x2 + per-cell jitter). High tiers (3,4) merge into big masses; low tiers (0,1) split into
        // small stones; tier 2 is a lone cell-sized block. The mix across a formation reads like real, jumbled geology.
        const a = this._cellHash(f.id * 7.1 + Math.floor(r / 3) * 13.3 + Math.floor(c / 3) * 9.7);
        const b = this._cellHash(f.id * 3.7 + Math.floor(r / 2) * 21.1 + Math.floor(c / 2) * 5.3);
        const j = this._cellHash(f.id * 19.9 + r * 2.1 + c * 1.7);
        return Math.max(0, Math.min(4, Math.floor((a * 0.5 + b * 0.35 + j * 0.15) * 5)));
    }

    _drawFormationBlock(ctx, x, y, s, f, r, c, lean) {
        const pal = f.palette, n = pal.length;
        const h1 = this._cellHash(f.id * 131.1 + r * 17.7 + c * 7.3);
        const h2 = this._cellHash(f.id * 419.3 + r * 31.1 + c * 13.9);
        // 5-TIER organic geology: merge same-tier neighbours (high tiers) / subdivide (low tiers) via grout suppression/addition.
        const solidAt = (rr, cc) => { const row = f.grid[rr]; if (!row) return false; const v = row[cc]; return v === 1 || (v === 2 && !(f.brokenCells && f.brokenCells[rr + ',' + cc])); };
        const tier = this._formCellTier(f, r, c);
        const same = (rr, cc) => solidAt(rr, cc) && this._formCellTier(f, rr, cc) === tier;
        const mUp = tier >= 3 && same(r - 1, c), mDn = tier >= 3 && same(r + 1, c), mLf = tier >= 3 && same(r, c - 1), mRt = tier >= 3 && same(r, c + 1);
        ctx.fillStyle = pal[(r + Math.floor(h1 * n)) % n];                    // strata band by row, shuffled per cell
        ctx.fillRect(x, y, s, s);
        const bev = Math.max(3, Math.round(s * 0.13));                        // chunky raised-block bevel (only on EXPOSED edges)
        ctx.fillStyle = 'rgba(255,255,255,0.16)'; if (!mUp) ctx.fillRect(x, y, s, bev); if (!mLf) ctx.fillRect(x, y, bev, s);
        ctx.fillStyle = 'rgba(0,0,0,0.32)'; if (!mDn) ctx.fillRect(x, y + s - bev, s, bev); if (!mRt) ctx.fillRect(x + s - bev, y, bev, s);
        if (!lean) {                                                         // pillow-raster stone skin (procedural paintedness is the no-sheet fallback)
            if (this._fmtTexImg) {
                drawSheetCell(ctx, this._fmtTexImg, Math.floor(h1 * 16), x, y, s, s, 4, 4);
            } else {
            const dots = Math.floor(h2 * 6), sp = Math.max(6, s - 4);
            if (h1 < 0.30) {
                ctx.fillStyle = 'rgba(0,0,0,0.20)';
                for (let k = 0; k < dots + 3; k++) ctx.fillRect(x + ((h1 * 97 + k * 53) % sp) + 2, y + ((h2 * 131 + k * 37) % sp) + 2, 2 + (k % 2) * 3, 2 + (k % 2) * 2);
                ctx.fillStyle = 'rgba(255,255,255,0.11)';
                for (let k = 0; k < dots + 1; k++) ctx.fillRect(x + ((h2 * 61 + k * 41) % sp) + 2, y + ((h1 * 89 + k * 29) % sp) + 2, 2, 2);
            } else if (h1 < 0.58) {
                ctx.fillStyle = 'rgba(0,0,0,0.15)';
                for (let k = 0; k < (dots >> 1) + 1; k++) ctx.fillRect(x + ((h1 * 71 + k * 47) % sp) + 3, y + ((h2 * 53 + k * 31) % sp) + 3, 3, 2);
            } else if (h1 < 0.78) {
                ctx.strokeStyle = 'rgba(0,0,0,0.13)'; ctx.lineWidth = 1;
                for (let k = 1; k < 3; k++) { ctx.beginPath(); ctx.moveTo(x + 2, y + Math.round(s * k / 3)); ctx.lineTo(x + s - 2, y + Math.round(s * k / 3)); ctx.stroke(); }
            }
            }
        }
        ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = Math.max(1, Math.round(s * 0.03));   // grout only on EXPOSED edges
        ctx.beginPath();
        if (!mUp) { ctx.moveTo(x + 0.5, y + 0.5); ctx.lineTo(x + s - 0.5, y + 0.5); }
        if (!mDn) { ctx.moveTo(x + 0.5, y + s - 0.5); ctx.lineTo(x + s - 0.5, y + s - 0.5); }
        if (!mLf) { ctx.moveTo(x + 0.5, y + 0.5); ctx.lineTo(x + 0.5, y + s - 0.5); }
        if (!mRt) { ctx.moveTo(x + s - 0.5, y + 0.5); ctx.lineTo(x + s - 0.5, y + s - 0.5); }
        ctx.stroke();
        if (tier <= 1) {                                                     // small tiers split into smaller stones (interior grout)
            const div = tier === 0 ? 3 : 2;
            ctx.strokeStyle = 'rgba(0,0,0,0.34)'; ctx.lineWidth = 1; ctx.beginPath();
            for (let k = 1; k < div; k++) { const gx = x + Math.round(s * k / div), gy = y + Math.round(s * k / div); ctx.moveTo(gx, y + 2); ctx.lineTo(gx, y + s - 2); ctx.moveTo(x + 2, gy); ctx.lineTo(x + s - 2, gy); }
            ctx.stroke();
        }
        // PER-BAND STYLE TREATMENT (rock-formation style progression, stages 2-3): vary the block character by zone, not
        // just its hue. The two FALSE realms get weird glowing inclusions (alive, wrong geometry); the deep/high EXTREMES
        // gain a faint ember / rime accent so the long descent reads as hotter and the long climb as colder + brighter.
        // Cheap (a few ops on a fraction of blocks), behind the lean governor, and skipped on the preserved-plain fraction.
        const band = f.band;
        if (!lean && band && !band.plain) {
            const z = band.zone;
            if (z === 'falseDeep' || z === 'falseHeight') {
                if (h2 < 0.5) {
                    ctx.save(); ctx.globalCompositeOperation = 'lighter';
                    ctx.fillStyle = z === 'falseDeep' ? (h1 < 0.5 ? 'rgba(120,255,140,0.5)' : 'rgba(255,80,210,0.5)') : (h1 < 0.5 ? 'rgba(255,220,120,0.5)' : 'rgba(150,235,255,0.5)');
                    const cxg = x + s / 2, cyg = y + s / 2, rr = s * (0.15 + h1 * 0.12);
                    ctx.beginPath(); ctx.moveTo(cxg, cyg - rr); ctx.lineTo(cxg + rr, cyg); ctx.lineTo(cxg, cyg + rr); ctx.lineTo(cxg - rr, cyg); ctx.closePath(); ctx.fill();
                    ctx.restore();
                }
            } else if (z === 'exoDeep' && band.idx >= 5 && h2 < 0.4) {
                ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,110,40,0.26)';
                ctx.fillRect(x + s * 0.5 - 1, y + s * 0.22, 2, s * 0.56); ctx.restore();
            } else if (z === 'exoHeight' && band.idx >= 5 && h2 < 0.4) {
                ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(180,235,255,0.24)';
                ctx.fillRect(x + 2, y + 2, s - 4, Math.max(2, s * 0.1)); ctx.restore();
            }
        }
    }

    _drawPlanarReefs(ctx, cx, cy0, cy1, t, hash) {
        // item E: composited PLANAR REEFS \u2014 chunky shards of recolored ROCK-TEXTURE floating in the exotic void, in wild,
        // clashing palettes after the spirit of the AD&D Outer Planes (our OWN, non-infringing hues). True sprite-sheet
        // COMPOSITING via drawTintedSprite: each reef layers a few rock cells tinted to a vivid palette at moderate alpha,
        // so the rock grain shows THROUGH the colour (recolored rock, not flat blobs), wrapped in a glow and a crystalline rim.
        const sheet = this.assets[this._fmtTexKey] || this.assets.fxRockTex00;
        if (!sheet || !sheet.complete || !sheet.naturalWidth) return;
        const PAL = [
            ['#ff3a1e', '#ff9b2c', '#ffe06a'],  // pyre-orange (a burning lower plane)
            ['#7cff5a', '#2fe39b', '#1ea06a'],  // verdigris-green (a fettered prison plane)
            ['#b23aff', '#7a2cff', '#e85aff'],  // violet-maelstrom (a howling chaos)
            ['#ffd23a', '#ff9b3a', '#fff0b0'],  // aesir-gold (a heroic warring heaven)
            ['#3affe6', '#3a9bff', '#bff0ff'],  // limbo-cyan (raw protean chaos)
            ['#ff4d8f', '#ff7ab0', '#ffc2d8']   // rose-abyss (a sweet poisonous layer)
        ];
        for (let gx = Math.floor((cx - 380) / 720) * 720; gx < cx + DESIGN_WIDTH + 380; gx += 720) {
            const h = hash(gx * 0.017 + 41); if (h < 0.5) continue;
            const baseY = EXOTIC_SKY_TOP + 320 + (HEIGHT_CEIL - EXOTIC_SKY_TOP - 620) * hash(gx * 0.0052 + 43);
            const ry = baseY + Math.sin(t * 0.24 + gx * 0.01) * 16;
            if (ry < cy0 - 300 || ry > cy1 + 300) continue;
            const rx = gx + hash(gx + 6) * 360, size = 130 + h * 150;
            const pal = PAL[Math.floor(hash(gx + 9) * PAL.length) % PAL.length];
            ctx.save();
            ctx.globalAlpha = 0.16; ctx.fillStyle = pal[0];
            ctx.beginPath(); ctx.ellipse(rx, ry, size * 0.92, size * 0.6, 0, 0, Math.PI * 2); ctx.fill();
            for (let s = 0; s < 3; s++) {
                const cell = Math.floor(hash(gx + s * 7 + 3) * 16) % 16;
                const ssz = size * (0.92 - s * 0.2);
                const ox = rx + (hash(gx + s * 11) - 0.5) * size * 0.55;
                const oy = ry + (hash(gx + s * 13) - 0.5) * size * 0.42;
                const { sx, sy, sw, sh } = sheetCellRect(sheet, cell, 4, 4);
                drawTintedSprite(ctx, sheet, sx, sy, sw, sh, ox - ssz / 2, oy - ssz / 2, ssz, ssz, pal[s % pal.length], 0.6 + s * 0.08);
            }
            ctx.globalAlpha = 0.5; ctx.strokeStyle = pal[2]; ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.ellipse(rx, ry, size * 0.7, size * 0.46, hash(gx + 2) * 6.28, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
        }
        ctx.globalAlpha = 1;
    }

    drawExoticBackdrops() {
        // Distinct backdrops for the realms beyond the breakable barriers: a planar VOID with starfield, nebula and
        // floating halos in the exotic sky; a black-basalt cavern with magma/acid glow and stalactites in the sub-deep.
        const ctx = this.ctx, cy0 = this.camera.y, cy1 = this.camera.y + DESIGN_HEIGHT, cx = this.camera.x, t = Date.now() / 1000;
        // RANDOMIZATION PACKAGE: fold the per-run seed into the decor field so EVERY backdrop element (formations, planets,
        // glyphs, geodes, lava-falls, strata) lands in a different place/selection each playthrough \u2014 the realms are never
        // visually identical run to run. _rs shifts the whole hash field; _stratRot rotates the strata colour/texture order.
        const _rs = ((this.runSeed || 1) % 99991) * 0.000137, _stratRot = (this.runSeed || 1) % 6;
        const hash = (i) => { const s = Math.sin((i + _rs) * 12.9898) * 43758.5453; return s - Math.floor(s); };
        // EXOTIC SKY (above the firmament barrier)
        if (cy0 < HEIGHT_CEIL + 200) {
            ctx.save();
            const g = ctx.createLinearGradient(0, EXOTIC_SKY_TOP, 0, HEIGHT_CEIL + 200);
            g.addColorStop(0, '#05030f'); g.addColorStop(0.6, '#0c0820'); g.addColorStop(1, 'rgba(14,10,36,0)');
            ctx.fillStyle = g; ctx.fillRect(cx - 20, EXOTIC_SKY_TOP, DESIGN_WIDTH + 40, (HEIGHT_CEIL + 200) - EXOTIC_SKY_TOP);
            // ESOTERIC strata bands \u2014 faint cosmic texture from the Pillow sky-strata sheet (sheds at perfLevel 2)
            if (this.perfLevel < 3 && this.assets.fxExoSkyStrata) {
                const sbH = 560 + _stratRot * 24, sv0 = Math.max(EXOTIC_SKY_TOP, cy0 - sbH), sv1 = Math.min(HEIGHT_CEIL, cy1 + sbH);
                ctx.globalAlpha = 0.32;
                for (let by = Math.floor(sv0 / sbH) * sbH; by < sv1; by += sbH) {
                    const sc = (((Math.floor((by - EXOTIC_SKY_TOP) / sbH) + _stratRot) % 6) + 6) % 6;
                    for (let tx = cx - 20; tx < cx + DESIGN_WIDTH + 20; tx += 256) ctx.drawImage(this.assets.fxExoSkyStrata, sc * 256, 0, 256, 280, tx, by, 256, sbH);
                }
                ctx.globalAlpha = 1;
            }
            // nebula blooms
            if (this.perfLevel < 3) for (let i = 0; i < 5; i++) {
                const nx = cx + DESIGN_WIDTH * hash(i * 3 + 1), ny = EXOTIC_SKY_TOP + (HEIGHT_CEIL - EXOTIC_SKY_TOP) * hash(i * 3 + 2);
                const rg = ctx.createRadialGradient(nx, ny, 0, nx, ny, 280);
                rg.addColorStop(0, ['rgba(120,90,200,0.18)', 'rgba(90,150,210,0.16)', 'rgba(200,120,180,0.14)'][i % 3]); rg.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = rg; ctx.fillRect(nx - 280, ny - 280, 560, 560);
            }
            // starfield (stable per grid cell) \u2014 the heaviest exo layer; the perf governor sheds it in lean mode (level 3)
            if (this.perfLevel < 3) for (let gx = Math.floor((cx - 40) / 90) * 90; gx < cx + DESIGN_WIDTH + 40; gx += 90)
                for (let gy = EXOTIC_SKY_TOP; gy < Math.min(cy1, HEIGHT_CEIL + 100); gy += 90) {
                    const h = hash(gx * 0.7 + gy * 0.013); if (h < 0.45) continue;
                    const sx = gx + h * 70, sy = gy + hash(gx + gy) * 70, tw = 0.5 + 0.5 * Math.sin(t * 2 + h * 30);
                    ctx.globalAlpha = tw * (0.4 + h * 0.6); ctx.fillStyle = h > 0.85 ? '#ffe9a8' : '#dfe9ff';
                    ctx.beginPath(); ctx.arc(sx, sy, h > 0.9 ? 2.4 : 1.4, 0, Math.PI * 2); ctx.fill();
                }
            // CELESTIAL OBJECTS \u2014 a few parallax planets (one ringed): the multiverse made tangible. (Sheds at perfLevel 2.)
            if (this.perfLevel < 3) for (let gx = Math.floor((cx - 420) / 1100) * 1100; gx < cx + DESIGN_WIDTH + 420; gx += 1100) {
                const h = hash(gx * 0.009 + 13); if (h < 0.5) continue;
                const px = gx + hash(gx + 2) * 420, py = EXOTIC_SKY_TOP + 300 + (HEIGHT_CEIL - EXOTIC_SKY_TOP - 600) * hash(gx * 0.004 + 17); if (py < cy0 - 320 || py > cy1 + 320) continue;
                const pr = 56 + h * 92, pal = [['#5a3a8a', '#231640'], ['#3a6a8a', '#142a36'], ['#8a4a6a', '#321626'], ['#4a7a6a', '#16291f']][Math.floor(hash(gx + 5) * 4) % 4];
                const rg = ctx.createRadialGradient(px - pr * 0.3, py - pr * 0.3, pr * 0.1, px, py, pr);
                rg.addColorStop(0, pal[0]); rg.addColorStop(1, pal[1]); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(px, py, pr, 0, 7); ctx.fill();
                if (h > 0.78) { ctx.strokeStyle = 'rgba(220,200,255,0.4)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(px, py, pr * 1.7, pr * 0.5, 0.5, 0, 7); ctx.stroke(); }
            }
            // ASTROLOGICAL GLYPHS \u2014 faint line-art watermarks (sun, ringed world, mercury, crescent, mars, nodes). (Sheds at 2.)
            if (this.perfLevel < 3) { ctx.globalAlpha = 0.3; for (let gx = Math.floor((cx - 200) / 620) * 620; gx < cx + DESIGN_WIDTH + 200; gx += 620) {
                const h = hash(gx * 0.021 + 23); if (h < 0.55) continue;
                const gy = EXOTIC_SKY_TOP + 200 + (HEIGHT_CEIL - EXOTIC_SKY_TOP - 400) * hash(gx * 0.006 + 29); if (gy < cy0 - 80 || gy > cy1 + 80) continue;
                drawAstroGlyph(ctx, gx + hash(gx + 8) * 200, gy, 40 + h * 42, Math.floor(h * 37), '#cdb8ff');
            } ctx.globalAlpha = 1; }
            // SUSPENDED SKY-CASTLE ISLES \u2014 simplistic curvy floating rock with a flat castle top. (Sheds at perfLevel 3.)
            if (this.perfLevel < 3) for (let gx = Math.floor((cx - 320) / 840) * 840; gx < cx + DESIGN_WIDTH + 320; gx += 840) {
                const h = hash(gx * 0.013 + 31); if (h < 0.55) continue;
                const iy = EXOTIC_SKY_TOP + 350 + (HEIGHT_CEIL - EXOTIC_SKY_TOP - 700) * hash(gx * 0.0045 + 37); if (iy < cy0 - 260 || iy > cy1 + 260) continue;
                drawSkyCastleIsle(ctx, gx + hash(gx + 4) * 320, iy + Math.sin(t * 0.3 + gx) * 10, 120 + h * 160, '#1a1630', 'rgba(180,160,220,0.5)');
            }
            // E: composited PLANAR REEFS of recolored rock-texture, in wild Outer-Planes palettes (sheds at perfLevel 2)
            if (this.perfLevel < 2) this._drawPlanarReefs(ctx, cx, cy0, cy1, t, hash);
            // a couple of slow floating halos
            ctx.globalAlpha = 0.5; ctx.lineWidth = 3;
            for (let i = 0; i < 3; i++) {
                const hx = cx + DESIGN_WIDTH * hash(i * 5 + 7), hy = EXOTIC_SKY_TOP + 200 + (HEIGHT_CEIL - EXOTIC_SKY_TOP - 400) * hash(i * 5 + 9) + Math.sin(t * 0.5 + i) * 30;
                ctx.strokeStyle = ['#e6c8ff', '#bfe6ff', '#ffe9a8'][i % 3]; ctx.beginPath(); ctx.ellipse(hx, hy, 60, 22, 0, 0, Math.PI * 2); ctx.stroke();
            }
            ctx.globalAlpha = 1;
            // distant GALAXY spiral \u2014 one slow parallax pinwheel deep in the void (cheap arm-dot loop, sheds at 2)
            if (this.perfLevel < 3) {
                const gax = cx * 0.3 + 600, gay = EXOTIC_SKY_TOP + (HEIGHT_CEIL - EXOTIC_SKY_TOP) * 0.3;
                if (gay > cy0 - 400 && gay < cy1 + 400) {
                    ctx.save(); ctx.translate(gax, gay); ctx.rotate(t * 0.02);
                    for (let arm = 0; arm < 2; arm++) { ctx.rotate(Math.PI);
                        for (let s = 0; s < 44; s++) { const a = s * 0.3, rr = s * 4.2, pxg = Math.cos(a) * rr, pyg = Math.sin(a) * rr * 0.5;
                            ctx.globalAlpha = 0.5 * (1 - s / 44); ctx.fillStyle = s < 7 ? '#fff2cf' : '#9fb0ff'; ctx.beginPath(); ctx.arc(pxg, pyg, 2.2 * (1 - s / 70), 0, 7); ctx.fill(); } }
                    ctx.globalAlpha = 0.18; const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, 44); cg.addColorStop(0, '#fff2cf'); cg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, 0, 44, 0, 7); ctx.fill();
                    ctx.restore(); ctx.globalAlpha = 1;
                }
            }
            // CONSTELLATIONS \u2014 faint lines joining bright stars into mythic figures (sheds at 2)
            if (this.perfLevel < 3) { ctx.globalAlpha = 0.28; ctx.strokeStyle = '#aeb8ff'; ctx.lineWidth = 1;
                for (let gx = Math.floor((cx - 200) / 900) * 900; gx < cx + DESIGN_WIDTH + 200; gx += 900) {
                    const h = hash(gx * 0.015 + 51); if (h < 0.5) continue;
                    const baseY = EXOTIC_SKY_TOP + 300 + (HEIGHT_CEIL - EXOTIC_SKY_TOP - 600) * hash(gx * 0.005 + 53); if (baseY < cy0 - 150 || baseY > cy1 + 150) continue;
                    const n = 4 + Math.floor(hash(gx + 7) * 3); let pxc = gx, pyc = baseY; const pts = [[pxc, pyc]];
                    ctx.beginPath(); ctx.moveTo(pxc, pyc);
                    for (let k = 1; k < n; k++) { pxc += (hash(gx + k * 13) - 0.5) * 180; pyc += (hash(gx + k * 17) - 0.5) * 160; ctx.lineTo(pxc, pyc); pts.push([pxc, pyc]); }
                    ctx.stroke();
                    ctx.globalAlpha = 0.75; ctx.fillStyle = '#fff2cf'; for (const pp of pts) { ctx.beginPath(); ctx.arc(pp[0], pp[1], 1.8, 0, 7); ctx.fill(); } ctx.globalAlpha = 0.28;
                }
                ctx.globalAlpha = 1;
            }
            // COMETS \u2014 a few streak across with a tapering tail (positions cycle on time)
            if (this.perfLevel < 3) for (let i = 0; i < 3; i++) {
                const period = 9 + i * 3, ph = (t / period) % 1;
                const sxc = cx - 200 + ph * (DESIGN_WIDTH + 400), syc = EXOTIC_SKY_TOP + 200 + (HEIGHT_CEIL - EXOTIC_SKY_TOP - 400) * hash(i * 7 + 61) - ph * 240;
                if (syc < cy0 - 80 || syc > cy1 + 80) continue;
                const tg = ctx.createLinearGradient(sxc, syc, sxc - 120, syc + 60); tg.addColorStop(0, 'rgba(255,240,200,0.85)'); tg.addColorStop(1, 'rgba(160,180,255,0)');
                ctx.strokeStyle = tg; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(sxc, syc); ctx.lineTo(sxc - 120, syc + 60); ctx.stroke();
                ctx.fillStyle = '#fff6e0'; ctx.beginPath(); ctx.arc(sxc, syc, 3.2, 0, 7); ctx.fill();
            }
            // PLANAR RIFTS \u2014 swirling multiverse tears: rotating concentric arcs around a dark core (sheds at 2)
            if (this.perfLevel < 3) for (let gx = Math.floor((cx - 300) / 1300) * 1300; gx < cx + DESIGN_WIDTH + 300; gx += 1300) {
                const h = hash(gx * 0.011 + 71); if (h < 0.62) continue;
                const rx = gx + hash(gx + 3) * 400, ry = EXOTIC_SKY_TOP + 350 + (HEIGHT_CEIL - EXOTIC_SKY_TOP - 700) * hash(gx * 0.007 + 73); if (ry < cy0 - 160 || ry > cy1 + 160) continue;
                ctx.save(); ctx.translate(rx, ry); ctx.rotate(t * 0.5 + gx);
                const rr0 = 30 + h * 40;
                for (let a = 0; a < 4; a++) { ctx.globalAlpha = 0.5 - a * 0.1; ctx.strokeStyle = ['#c98cff', '#8cd0ff', '#ff8cae', '#9f8cff'][a % 4]; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, 0, rr0 - a * 6, (rr0 - a * 6) * 0.6, a * 0.5, a * 0.7, a * 0.7 + Math.PI * 1.4); ctx.stroke(); }
                ctx.globalAlpha = 0.6; const cg2 = ctx.createRadialGradient(0, 0, 0, 0, 0, rr0 * 0.5); cg2.addColorStop(0, 'rgba(10,4,20,0.9)'); cg2.addColorStop(1, 'rgba(60,20,90,0)'); ctx.fillStyle = cg2; ctx.beginPath(); ctx.arc(0, 0, rr0 * 0.5, 0, 7); ctx.fill();
                ctx.restore(); ctx.globalAlpha = 1;
            }
            // GRANULAR POCKET \u2014 rare CELESTIAL SANCTUM: a concentrated bright nebula core ringed by small stars + glyphs
            if (this.perfLevel < 3) for (let gx = Math.floor((cx - 200) / 2600) * 2600; gx < cx + DESIGN_WIDTH + 200; gx += 2600) {
                const h = hash(gx * 0.025 + 91); if (h < 0.72) continue;
                const scx = gx + hash(gx + 2) * 1000, scy = EXOTIC_SKY_TOP + 400 + (HEIGHT_CEIL - EXOTIC_SKY_TOP - 800) * hash(gx * 0.0059 + 93); if (scy < cy0 - 220 || scy > cy1 + 220) continue;
                ctx.save();
                const sg = ctx.createRadialGradient(scx, scy, 0, scx, scy, 120); sg.addColorStop(0, 'rgba(230,210,255,0.5)'); sg.addColorStop(0.5, 'rgba(150,120,220,0.25)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = sg; ctx.fillRect(scx - 120, scy - 120, 240, 240);
                ctx.globalAlpha = 0.7;
                for (let c = 0; c < 10; c++) { const a = c / 10 * 6.28 + t * 0.1, ox = scx + Math.cos(a) * 90, oy = scy + Math.sin(a) * 63;
                    if (c % 3 === 0) drawAstroGlyph(ctx, ox, oy, 28, c, '#dcc8ff'); else { ctx.fillStyle = '#fff2cf'; ctx.beginPath(); ctx.arc(ox, oy, 2.4, 0, 7); ctx.fill(); } }
                ctx.globalAlpha = 0.9; ctx.fillStyle = '#fff6e0'; ctx.beginPath(); ctx.arc(scx, scy, 5, 0, 7); ctx.fill();
                ctx.restore(); ctx.globalAlpha = 1;
            }
            ctx.restore();
        }
        // EXOTIC SUB-DEEP (below the broken bedrock)
        if (cy1 > BEDROCK_SEAL_Y - 100) {
            ctx.save();
            const top = BEDROCK_SEAL_Y - 100;
            const g = ctx.createLinearGradient(0, top, 0, EXOTIC_DEEP_FLOOR_Y + 200);
            g.addColorStop(0, 'rgba(10,6,4,0)'); g.addColorStop(0.4, '#12080a'); g.addColorStop(1, '#1c0a06');
            ctx.fillStyle = g; ctx.fillRect(cx - 20, top, DESIGN_WIDTH + 40, (EXOTIC_DEEP_FLOOR_Y + 200) - top);
            // GEOLOGIC STRATA BANDS \u2014 cheap hue-shifted horizontal layers, deepening with depth (distinct to the sub-deep).
            // Only the few bands crossing the viewport are drawn, so this is near-free regardless of the octupled span.
            const strataTone = ['#1a0f0a', '#22140d', '#1d1812', '#171a16', '#12161c', '#1a1220', '#0f0c14'];
            const bandH = 500 + _stratRot * 26, vis0 = Math.max(top, cy0 - bandH), vis1 = Math.min(EXOTIC_DEEP_FLOOR_Y + 200, cy1 + bandH);
            for (let by = Math.floor(vis0 / bandH) * bandH; by < vis1; by += bandH) {
                const di = Math.floor((by - top) / bandH);
                ctx.globalAlpha = 0.4; ctx.fillStyle = strataTone[(((di + _stratRot) % strataTone.length) + strataTone.length) % strataTone.length];
                ctx.fillRect(cx - 20, by, DESIGN_WIDTH + 40, bandH);
                if (this.perfLevel < 3 && this.assets.fxExoDeepStrata) { // richer geologic texture from the Pillow strata sheet
                    ctx.globalAlpha = 0.5; const sc = (((di + _stratRot) % 6) + 6) % 6;
                    for (let tx = cx - 20; tx < cx + DESIGN_WIDTH + 20; tx += 256) ctx.drawImage(this.assets.fxExoDeepStrata, sc * 256, 0, 256, 280, tx, by, 256, bandH);
                }
                ctx.globalAlpha = 0.45; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 2;
                ctx.beginPath(); ctx.moveTo(cx - 20, by); ctx.lineTo(cx + DESIGN_WIDTH + 20, by + Math.sin(by * 0.01) * 5); ctx.stroke();
            }
            ctx.globalAlpha = 1;
            // (Exotic-deep solid formations are drawn by drawFormations(true) above \u2014 see the exotic-sky section.)
            // MANDELBROT fractal-rock formations embedded in the strata \u2014 granular curvy detail in cheap silhouettes
            if (this.perfLevel < 3) for (let gx = Math.floor((cx - 320) / 880) * 880; gx < cx + DESIGN_WIDTH + 320; gx += 880) {
                const h = hash(gx * 0.017 + 3); if (h < 0.46) continue;
                const fy = top + 420 + (EXOTIC_DEEP_FLOOR_Y - top - 900) * hash(gx * 0.005 + 9); if (fy < cy0 - 320 || fy > cy1 + 320) continue;
                drawFractalRock(ctx, gx + hash(gx + 1) * 320, fy, 170 + h * 230, h * 6.28, h > 0.8 ? '#241019' : '#0d0a11');
            }
            // LAVA-FALL cascades \u2014 thin molten ribbons spilling down through the strata, the surface streaming (animated, cheap)
            if (this.perfLevel < 3) for (let gx = Math.floor((cx - 200) / 760) * 760; gx < cx + DESIGN_WIDTH + 200; gx += 760) {
                const h = hash(gx * 0.023 + 31); if (h < 0.6) continue;
                const fx = gx + hash(gx + 2) * 300, fyTop = top + 200 + (EXOTIC_DEEP_FLOOR_Y - top - 1400) * hash(gx * 0.006 + 19);
                const flen = 300 + h * 700; if (fyTop > cy1 + 100 || fyTop + flen < cy0 - 100) continue;
                const lg = ctx.createLinearGradient(fx, fyTop, fx, fyTop + flen);
                lg.addColorStop(0, 'rgba(255,150,40,0)'); lg.addColorStop(0.5, 'rgba(255,110,30,0.5)'); lg.addColorStop(1, 'rgba(255,60,20,0.22)');
                const fw = 5 + h * 7; ctx.fillStyle = lg; ctx.fillRect(fx - fw / 2, fyTop, fw, flen);
                ctx.fillStyle = 'rgba(255,214,130,0.6)';
                for (let k = 0; k < 4; k++) { const yy = fyTop + ((k * flen / 4 + t * 220) % flen); ctx.beginPath(); ctx.arc(fx + Math.sin(yy * 0.05) * 3, yy, fw * 0.4, 0, 7); ctx.fill(); }
                const pg = ctx.createRadialGradient(fx, fyTop + flen, 0, fx, fyTop + flen, 84); pg.addColorStop(0, 'rgba(255,120,40,0.4)'); pg.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = pg; ctx.fillRect(fx - 84, fyTop + flen - 84, 168, 168);
            }
            // CRYSTAL GLINTS \u2014 little clusters of faceted gems catching the magma light, hue shifting per strata band
            if (this.perfLevel < 3) for (let gx = Math.floor((cx - 200) / 420) * 420; gx < cx + DESIGN_WIDTH + 200; gx += 420) {
                const h = hash(gx * 0.031 + 41); if (h < 0.62) continue;
                const cyq = top + 300 + (EXOTIC_DEEP_FLOOR_Y - top - 500) * hash(gx * 0.0073 + 23); if (cyq < cy0 - 60 || cyq > cy1 + 60) continue;
                const gxq = gx + hash(gx + 5) * 240, band = Math.floor((cyq - top) / 560);
                const gem = ['#b98cff', '#8cd0ff', '#ffcf6a', '#7bff9b', '#ff8cae'][((band % 5) + 5) % 5];
                ctx.save(); ctx.globalAlpha = 0.45 + 0.4 * Math.abs(Math.sin(t * 1.5 + gx)); ctx.fillStyle = gem;
                for (let c = 0; c < 3; c++) { const ox = gxq + c * 9 - 9, oy = cyq + (c % 2) * 7, sz = 5 + h * 7; ctx.beginPath(); ctx.moveTo(ox, oy - sz); ctx.lineTo(ox + sz * 0.6, oy); ctx.lineTo(ox, oy + sz); ctx.lineTo(ox - sz * 0.6, oy); ctx.closePath(); ctx.fill(); }
                ctx.restore();
            }
            // GRANULAR POCKET \u2014 rare dense GEODE clusters: a knot of concentrated crystalline detail amid the broad strata
            if (this.perfLevel < 2) for (let gx = Math.floor((cx - 200) / 2400) * 2400; gx < cx + DESIGN_WIDTH + 200; gx += 2400) {
                const h = hash(gx * 0.027 + 81); if (h < 0.72) continue;
                const gcx = gx + hash(gx + 2) * 900, gcy = top + 400 + (EXOTIC_DEEP_FLOOR_Y - top - 800) * hash(gx * 0.0061 + 83); if (gcy < cy0 - 220 || gcy > cy1 + 220) continue;
                const gi = Math.floor(hash(gx + 9) * 5) % 5, gem = ['#b98cff', '#8cd0ff', '#ffcf6a', '#7bff9b', '#ff8cae'][gi], glow = ['rgba(185,140,255,0.4)', 'rgba(140,208,255,0.4)', 'rgba(255,207,106,0.4)', 'rgba(123,255,155,0.4)', 'rgba(255,140,174,0.4)'][gi];
                ctx.save(); const gg = ctx.createRadialGradient(gcx, gcy, 0, gcx, gcy, 140); gg.addColorStop(0, glow); gg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = gg; ctx.fillRect(gcx - 140, gcy - 140, 280, 280);
                ctx.globalAlpha = 0.8;
                for (let c = 0; c < 14; c++) { const a = hash(gx + c * 31) * 6.28, rad = hash(gx + c * 13) * 70, ox = gcx + Math.cos(a) * rad, oy = gcy + Math.sin(a) * rad * 0.8, sz = 8 + hash(gx + c * 7) * 16, ang = hash(gx + c) * 6.28;
                    ctx.save(); ctx.translate(ox, oy); ctx.rotate(ang); ctx.fillStyle = gem; ctx.beginPath(); ctx.moveTo(0, -sz); ctx.lineTo(sz * 0.5, 0); ctx.lineTo(0, sz); ctx.lineTo(-sz * 0.5, 0); ctx.closePath(); ctx.fill();
                    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(-sz * 0.15, -sz * 0.6, sz * 0.2, sz * 0.5); ctx.restore(); }
                ctx.restore();
            }
            // magma / acid glow pools low down
            if (this.perfLevel < 2) for (let i = 0; i < 5; i++) {
                const mx = cx + DESIGN_WIDTH * hash(i * 4 + 11), my = EXOTIC_DEEP_FLOOR_Y - 40 - 200 * hash(i * 4 + 12);
                const rg = ctx.createRadialGradient(mx, my, 0, mx, my, 260);
                rg.addColorStop(0, i % 2 ? 'rgba(255,90,30,0.20)' : 'rgba(124,255,90,0.16)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = rg; ctx.fillRect(mx - 260, my - 260, 520, 520);
            }
            // stalactites from the broken bedrock ceiling
            ctx.fillStyle = '#08040a';
            for (let sx = Math.floor((cx - 40) / 150) * 150; sx < cx + DESIGN_WIDTH + 40; sx += 150) {
                const h = hash(sx * 0.05), len = 80 + h * 180;
                ctx.beginPath(); ctx.moveTo(sx, top); ctx.lineTo(sx + 28, top); ctx.lineTo(sx + 14, top + len); ctx.closePath(); ctx.fill();
            }
            // ember / acid / spark motes drifting through the VISIBLE depth (richer cinder field at any descent point)
            const moteN = this.perfLevel < 2 ? 44 : 22;
            for (let i = 0; i < moteN; i++) {
                const ex = cx + ((i * 137 + t * 30) % DESIGN_WIDTH), ey = cy0 + (((i * 73 - t * 46) % DESIGN_HEIGHT) + DESIGN_HEIGHT) % DESIGN_HEIGHT;
                const big = i % 7 === 0; ctx.globalAlpha = big ? 0.6 : 0.4; ctx.fillStyle = i % 3 ? '#ff7a3a' : i % 5 ? '#9bff66' : '#ffd27a';
                ctx.beginPath(); ctx.arc(ex, ey, big ? 3.4 : 2, 0, Math.PI * 2); ctx.fill();
            }
            ctx.globalAlpha = 1; ctx.restore();
        }
        // SOLID rock formations of BOTH exotic realms (deep + sky) \u2014 drawn LAST in this backdrop, after both region
        // gradients + decor, so the wildly-colourful masses stay bright (not dimmed by the void gradient) AND so the
        // abyss formations render when the camera is deep, not only when it is up in the exotic sky.
            // FALSE EXO-HEIGHT backdrop: an alien EMPYREAN band above the charted sky, in radiant colours that don't
            // belong to the manor, shimmering, capped by a final-final firmament of weird radiant colour + texture.
            if (cy0 < EXOTIC_SKY_TOP + 100) {
                const hBot = EXOTIC_SKY_TOP, hTop = FALSE_HEIGHT_CEIL, capBot = FALSE_HEIGHT_CEIL + 1500;
                const hv0 = Math.max(hTop - 900, cy0 - 400), hv1 = Math.min(hBot, cy1 + 400);
                if (hv1 > hv0) {
                    const hg = ctx.createLinearGradient(0, hTop - 900, 0, hBot);
                    hg.addColorStop(0, '#1a1430'); hg.addColorStop(0.3, '#241a3e'); hg.addColorStop(0.7, '#2e2a52'); hg.addColorStop(1, '#1b2444');
                    ctx.fillStyle = hg; ctx.fillRect(cx - 20, hv0, DESIGN_WIDTH + 40, hv1 - hv0);
                    ctx.globalCompositeOperation = 'lighter';
                    for (let by = Math.floor(hv0 / 360) * 360; by < hv1; by += 360) {
                        const ph = by * 0.013 + t * 0.4;
                        const hue = (40 + Math.sin(ph) * 60 + (hBot - by) * 0.02) % 360;
                        ctx.fillStyle = `hsla(${hue}, 85%, ${42 + Math.sin(ph * 1.3) * 12}%, 0.10)`;
                        ctx.fillRect(cx - 20, by, DESIGN_WIDTH + 40, 360);
                    }
                    ctx.globalCompositeOperation = 'source-over';
                    if (cy0 < capBot) {
                        const bv0 = Math.max(hTop - 900, cy0 - 200), bv1 = Math.min(capBot, cy1 + 200);
                        const bg = ctx.createLinearGradient(0, hTop - 200, 0, capBot);
                        bg.addColorStop(0, '#3a2e10'); bg.addColorStop(0.35, '#5a4a14'); bg.addColorStop(0.7, '#2e3a52'); bg.addColorStop(1, 'rgba(20,18,40,0)');
                        ctx.fillStyle = bg; ctx.fillRect(cx - 20, bv0, DESIGN_WIDTH + 40, bv1 - bv0);
                        for (let gx = Math.floor((cx - 200) / 240) * 240; gx < cx + DESIGN_WIDTH + 200; gx += 240) {
                            const h1 = hash(gx * 0.011 + 14), h2 = hash(gx * 0.017 + 18);
                            const vy = capBot - 200 - (capBot - (hTop - 200) - 300) * h1;
                            if (vy < cy0 - 200 || vy > cy1 + 200) continue;
                            const vh = (40 + h2 * 80) % 360;
                            ctx.strokeStyle = `hsla(${vh}, 95%, 70%, 0.24)`; ctx.lineWidth = 2 + h2 * 3;
                            ctx.beginPath(); ctx.moveTo(gx, vy);
                            for (let k = 1; k <= 5; k++) ctx.lineTo(gx + k * 48 + Math.sin((vy + k) * 0.3) * 22, vy + Math.sin(gx + k) * 30);
                            ctx.stroke();
                            ctx.fillStyle = `hsla(${(vh + 160) % 360}, 95%, 82%, 0.6)`;
                            ctx.beginPath(); ctx.arc(gx + 60 + h1 * 80, vy - 18, 2 + h2 * 3, 0, 7); ctx.fill();
                        }
                    }
                }
            }
            // FALSE EXO-DEEP backdrop: an alien band below the charted floor in colours that don't belong to the manor,
            // shimmering, ending in a final-final bedrock of genuinely weird colour + texture.
            if (cy1 > EXOTIC_DEEP_FLOOR_Y - 100) {
                const fTop = EXOTIC_DEEP_FLOOR_Y, fBot = FALSE_DEEP_FLOOR_Y, bedTop = FALSE_DEEP_FLOOR_Y - 1500;
                const fv0 = Math.max(fTop, cy0 - 400), fv1 = Math.min(fBot + 900, cy1 + 400);
                if (fv1 > fv0) {
                    const fg = ctx.createLinearGradient(0, fTop, 0, fBot + 900);
                    fg.addColorStop(0, '#0a0014'); fg.addColorStop(0.35, '#160a2e'); fg.addColorStop(0.7, '#0e1d2e'); fg.addColorStop(1, '#06121a');
                    ctx.fillStyle = fg; ctx.fillRect(cx - 20, fv0, DESIGN_WIDTH + 40, fv1 - fv0);
                    ctx.globalCompositeOperation = 'lighter';
                    for (let by = Math.floor(fv0 / 360) * 360; by < fv1; by += 360) {
                        const ph = by * 0.013 + t * 0.4;
                        const hue = (200 + Math.sin(ph) * 90 + (by - fTop) * 0.02) % 360;
                        ctx.fillStyle = `hsla(${hue}, 80%, ${28 + Math.sin(ph * 1.3) * 10}%, 0.10)`;
                        ctx.fillRect(cx - 20, by, DESIGN_WIDTH + 40, 360);
                    }
                    ctx.globalCompositeOperation = 'source-over';
                    if (cy1 > bedTop) {
                        const bv0 = Math.max(bedTop, cy0 - 200), bv1 = Math.min(fBot + 900, cy1 + 200);
                        const bg = ctx.createLinearGradient(0, bedTop, 0, fBot + 200);
                        bg.addColorStop(0, 'rgba(10,2,20,0)'); bg.addColorStop(0.3, '#1a0626'); bg.addColorStop(0.65, '#2a0a1e'); bg.addColorStop(1, '#0c0410');
                        ctx.fillStyle = bg; ctx.fillRect(cx - 20, bv0, DESIGN_WIDTH + 40, bv1 - bv0);
                        for (let gx = Math.floor((cx - 200) / 240) * 240; gx < cx + DESIGN_WIDTH + 200; gx += 240) {
                            const h1 = hash(gx * 0.011 + 4), h2 = hash(gx * 0.017 + 8);
                            const vy = bedTop + 200 + (fBot - bedTop - 300) * h1;
                            if (vy < cy0 - 200 || vy > cy1 + 200) continue;
                            const vh = (300 + h2 * 120) % 360;
                            ctx.strokeStyle = `hsla(${vh}, 90%, 60%, 0.22)`; ctx.lineWidth = 2 + h2 * 3;
                            ctx.beginPath(); ctx.moveTo(gx, vy);
                            for (let k = 1; k <= 5; k++) ctx.lineTo(gx + k * 48 + Math.sin((vy + k) * 0.3) * 22, vy + Math.sin(gx + k) * 30);
                            ctx.stroke();
                            ctx.fillStyle = `hsla(${(vh + 120) % 360}, 95%, 75%, 0.5)`;
                            ctx.beginPath(); ctx.arc(gx + 60 + h1 * 80, vy + 18, 2 + h2 * 3, 0, 7); ctx.fill();
                        }
                    }
                }
            }
        this.drawFormations(true);
    }

    drawBackground() {
        const bg = this.assets[this.era.backgroundAsset];
        const identity = this.era.visualIdentity;
        // Estate condition re-tones the EXISTING backdrop/sprite-sheet assets: prosperous = brighter,
        // richer, warmer; ruined = drained, dim, faintly sepia/grimy. Reset to 'none' before the HUD.
        const cond = this.estateCondition ?? 0.44;
        const prosper = Math.max(0, (cond - 0.5) * 2); // 0..1 above neutral
        const decay = Math.max(0, (0.5 - cond) * 2);    // 0..1 below neutral
        const bright = (1 + prosper * 0.15 - decay * 0.24).toFixed(3);
        const sat = (1 + prosper * 0.33 - decay * 0.46).toFixed(3);
        const sep = (decay * 0.22).toFixed(3);
        const estateFilter = `brightness(${bright}) saturate(${sat}) sepia(${sep})`;
        const useEstateFilter = (prosper > 0.05 || decay > 0.05) && this.perfLevel < 2;
        if (!this._skyGrad || this._skyGradEra !== this.era.id) {
            const g = this.ctx.createLinearGradient(0, WORLD_TOP, 0, WORLD_BOTTOM);
            const sky = identity?.sky || ['#101a38', '#1d2038', '#151018', '#050304'];
            g.addColorStop(0, sky[0]); g.addColorStop(0.32, sky[1]); g.addColorStop(0.62, sky[2]); g.addColorStop(1, sky[3]);
            this._skyGrad = g; this._skyGradEra = this.era.id;
        }
        const skyGradient = this._skyGrad;
        this.ctx.fillStyle = skyGradient;
        this.ctx.fillRect(this.camera.x - 20, this.camera.y - 20, DESIGN_WIDTH + 40, DESIGN_HEIGHT + 40);
        this.drawExoticBackdrops();
        this.drawDeepHeightDecor();
        this.drawFormationCrawlers();
        this.drawAtmosphereLayer();
        this.drawExteriorSurrounds();
        if (useEstateFilter) this.ctx.filter = estateFilter; // tone only the bounded, per-room asset backdrops
        if (bg) {
            const height = DESIGN_HEIGHT;
            const width = bg.width * (height / bg.height);
            for (let x = Math.max(-width, Math.floor((this.camera.x - width) / width) * width); x < Math.min(MANOR_INTERIOR_WIDTH + width, this.camera.x + DESIGN_WIDTH + width); x += width) this.ctx.drawImage(bg, x, 0, width, height);
        }
        this.drawRegionalBackdrops();
        this.drawVerticalBackdrops();
        if (useEstateFilter) this.ctx.filter = 'none';
        const firstRoom = Math.max(0, Math.floor(this.camera.x / ROOM_WIDTH) - 2);
        const lastRoom = Math.min(ROOM_COUNT, Math.ceil((this.camera.x + DESIGN_WIDTH) / ROOM_WIDTH) + 2);
        for (let room = firstRoom; room < lastRoom; room++) {
            const inManor = room < MANOR_ROOM_COUNT;
            const x = room * ROOM_WIDTH;
            this.ctx.fillStyle = inManor ? (room % 2 === 0 ? 'rgba(10, 0, 20, 0.13)' : 'rgba(0, 0, 0, 0.22)') : (room % 2 === 0 ? 'rgba(16, 24, 14, 0.18)' : 'rgba(28, 17, 8, 0.16)');
            this.ctx.fillRect(x, this.camera.y - 20, ROOM_WIDTH, DESIGN_HEIGHT + 40);
            this.ctx.strokeStyle = inManor ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 240, 190, 0.055)';
            this.ctx.lineWidth = 4;
            this.ctx.strokeRect(x, 80, ROOM_WIDTH, 870);
        }
    }

    drawExteriorSurrounds() {
        const identity = this.era.visualIdentity;
        const palette = identity?.palette || ['#101010', '#26351d', '#5d4637', '#2f4b28', this.era.accent];
        const tile = 128;
        const startX = Math.max(0, Math.floor((this.camera.x - 260) / tile) * tile);
        const endX = Math.min(WORLD_WIDTH, this.camera.x + DESIGN_WIDTH + 360);
        const startY = Math.floor((this.camera.y - 220) / tile) * tile;
        const endY = Math.min(FALSE_DEEP_FLOOR_Y + DESIGN_HEIGHT, this.camera.y + DESIGN_HEIGHT + 320);
        for (let y = startY; y < endY; y += tile) {
            for (let x = startX; x < endX; x += tile) {
                const outside = x >= MANOR_INTERIOR_WIDTH;
                const n = Math.sin(x * 0.009 + y * 0.015 + this.eraIndex * 2.7) > 0.05;
                this.ctx.fillStyle = outside ? (n ? palette[2] : palette[3]) : (n ? palette[1] : palette[0]);
                this.ctx.globalAlpha = outside ? 0.42 : 0.22;
                this.ctx.fillRect(x, y, tile, tile);
                this.ctx.globalAlpha = 1;
                this.ctx.strokeStyle = 'rgba(255,255,255,0.025)';
                this.ctx.strokeRect(x, y, tile, tile);
            }
        }
        this.ctx.save();
        this.ctx.globalAlpha = 0.86;
        const visibleStart = Math.max(MANOR_INTERIOR_WIDTH, this.camera.x - 500);
        const visibleEnd = Math.min(WORLD_WIDTH, this.camera.x + DESIGN_WIDTH + 500);
        for (let x = visibleStart; x < visibleEnd; x += 520) {
            const wave = Math.sin(x * 0.003 + this.eraIndex);
            const y = 990 + wave * 95;
            if (this.era.id === 'medieval') this.drawMedievalExteriorMotif(x, y, palette);
            else if (this.era.id === 'tudor') this.drawTudorExteriorMotif(x, y, palette);
            else if (this.era.id === 'enlightenment') this.drawEnlightenmentExteriorMotif(x, y, palette);
            else this.drawVictorianExteriorMotif(x, y, palette);
        }
        this.ctx.fillStyle = 'rgba(10, 7, 8, 0.86)';
        this.ctx.fillRect(MANOR_INTERIOR_WIDTH - 180, 650, 360, 420);
        this.ctx.strokeStyle = this.era.accent;
        this.ctx.lineWidth = 8;
        this.ctx.strokeRect(MANOR_INTERIOR_WIDTH - 180, 650, 360, 420);
        this.ctx.fillStyle = '#f3dfbd';
        this.ctx.font = '18px "Press Start 2P", monospace';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('ESTATE ROAD', MANOR_INTERIOR_WIDTH, 600);
        this.ctx.restore();
    }

    drawMedievalExteriorMotif(x, y, palette) {
        this.ctx.fillStyle = palette[1];
        this.ctx.fillRect(x - 46, y - 34, 92, 68);
        this.ctx.fillStyle = palette[3];
        this.ctx.beginPath();
        this.ctx.arc(x, y - 72, 58, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.fillStyle = palette[4];
        this.ctx.fillRect(x - 22, y - 136, 44, 90);
    }

    drawTudorExteriorMotif(x, y, palette) {
        this.ctx.fillStyle = palette[2];
        this.ctx.fillRect(x - 76, y - 80, 152, 116);
        this.ctx.fillStyle = '#12100d';
        this.ctx.fillRect(x - 64, y - 68, 18, 100);
        this.ctx.fillRect(x + 42, y - 68, 18, 100);
        this.ctx.fillStyle = palette[4];
        this.ctx.beginPath();
        this.ctx.moveTo(x - 92, y - 80);
        this.ctx.lineTo(x, y - 150);
        this.ctx.lineTo(x + 92, y - 80);
        this.ctx.fill();
    }

    drawEnlightenmentExteriorMotif(x, y, palette) {
        this.ctx.strokeStyle = palette[4];
        this.ctx.lineWidth = 5;
        this.ctx.beginPath();
        this.ctx.arc(x, y - 45, 72, 0, Math.PI * 2);
        this.ctx.stroke();
        this.ctx.beginPath();
        this.ctx.moveTo(x - 120, y - 45);
        this.ctx.lineTo(x + 120, y - 45);
        this.ctx.moveTo(x, y - 165);
        this.ctx.lineTo(x, y + 45);
        this.ctx.stroke();
        this.ctx.fillStyle = palette[3];
        this.ctx.fillRect(x - 34, y - 82, 68, 74);
    }

    drawVictorianExteriorMotif(x, y, palette) {
        this.ctx.fillStyle = palette[1];
        this.ctx.fillRect(x - 86, y - 96, 172, 132);
        this.ctx.fillStyle = palette[4];
        this.ctx.fillRect(x - 60, y - 54, 32, 54);
        this.ctx.fillRect(x + 26, y - 54, 32, 54);
        this.ctx.fillStyle = '#050507';
        this.ctx.fillRect(x + 96, y - 170, 42, 206);
        this.ctx.fillStyle = 'rgba(120,150,180,0.28)';
        this.ctx.fillRect(x + 104, y - 214, 26, 48);
    }

    drawRegionalBackdrops() {
        const identity = this.era.visualIdentity || {};
        const firstRoom = Math.max(0, Math.floor(this.camera.x / ROOM_WIDTH) - 2);
        const lastRoom = Math.min(ROOM_COUNT, Math.ceil((this.camera.x + DESIGN_WIDTH) / ROOM_WIDTH) + 2);
        const panels = [
            { asset: 'exteriorBackgrounds', y: -4600, h: 1160, cells: identity.exteriorCells || [0, 1, 2, 3], alpha: 0.42, exteriorOnly: true },
            { asset: 'exteriorBackgrounds', y: -1120, h: 980, cells: identity.exteriorCells || [0, 1, 2, 3], alpha: 0.46, exteriorOnly: true },
            { asset: 'manorBackgrounds', y: 80, h: 840, cells: identity.manorCells || [0, 1, 2, 3], alpha: 0.52, manorOnly: true },
            { asset: 'cryptBackgrounds', y: 1060, h: 780, cells: identity.manorCells || [0, 1, 2, 3], alpha: 0.48, manorOnly: true },
            { asset: 'cryptBackgrounds', y: 2360, h: 1320, cells: identity.manorCells || [0, 1, 2, 3], alpha: 0.55 }
        ];
        this.ctx.save();
        panels.forEach(panel => {
            const image = this.assets[panel.asset];
            if (!image) return;
            this.ctx.globalAlpha = panel.alpha;
            for (let room = firstRoom; room < lastRoom; room++) {
                const inManor = room < MANOR_ROOM_COUNT;
                if (panel.manorOnly && !inManor) continue;
                if (panel.exteriorOnly && inManor) continue;
                const cell = panel.cells[(room + this.eraIndex) % panel.cells.length];
                drawSheetCell(this.ctx, image, cell, room * ROOM_WIDTH, panel.y, ROOM_WIDTH, panel.h);
            }
        });
        this.ctx.restore();
    }

    drawVerticalBackdrops() {
        if (this.perfLevel >= 2) return; // lean mode: skip the deep/sky/bedrock decoration entirely
        const detail = this.perfLevel < 1; // full sub-detail only at full quality
        const palette = this.era.visualIdentity?.palette || ['#101010', '#22152b', '#352117', '#070506', this.era.accent];
        const accent = this.era.accent;
        const ctx = this.ctx;
        const tnow = Date.now();
        ctx.save();
        ctx.globalAlpha = 0.9;
        // --- SKY: spired towers with crenellations, lit windows, waving pennants, and gargoyle bosses ---
        const towerStart = Math.max(0, Math.floor((this.camera.x - 500) / 690) * 690);
        const towerEnd = Math.min(MANOR_INTERIOR_WIDTH, this.camera.x + DESIGN_WIDTH + 800);
        for (let x = towerStart + 360; x < towerEnd; x += 690) {
            const i = Math.floor(x / 690);
            const top = -4100 + (i % 4) * 160;
            const w = 140;
            ctx.fillStyle = i % 2 ? palette[1] : palette[2];
            ctx.fillRect(x, top, w, 4100);
            // crenellated cap
            ctx.fillStyle = palette[0];
            for (let c = 0; c < 5; c++) ctx.fillRect(x + c * 30, top - 26, 18, 30);
            // tapered spire on alternating towers
            if (i % 2) {
                ctx.fillStyle = palette[2];
                ctx.beginPath(); ctx.moveTo(x + w / 2, top - 150); ctx.lineTo(x + 18, top); ctx.lineTo(x + w - 18, top); ctx.closePath(); ctx.fill();
            }
            // windows, some lit and flickering with the era accent
            if (detail) for (let r = 0; r < 7; r++) {
                const wy = top + 220 + r * 520;
                const lit = ((i * 7 + r * 3) % 5) === 0;
                const flick = lit ? 0.55 + Math.sin(tnow / 300 + i + r) * 0.25 : 0.16;
                ctx.globalAlpha = flick;
                ctx.fillStyle = lit ? accent : palette[0];
                ctx.fillRect(x + 40, wy, 26, 46);
                ctx.fillRect(x + 76, wy, 26, 46);
                ctx.globalAlpha = 0.9;
            }
            if (detail) {
            // waving pennant
            const sway = Math.sin(tnow / 520 + i) * 18;
            ctx.fillStyle = accent; ctx.globalAlpha = 0.8;
            ctx.beginPath(); ctx.moveTo(x + w - 6, top + 40); ctx.lineTo(x + w + 70 + sway, top + 64); ctx.lineTo(x + w - 6, top + 92); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = palette[0]; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + w - 6, top + 30); ctx.lineTo(x + w - 6, top + 110); ctx.stroke();
            ctx.globalAlpha = 0.9;
            // gargoyle boss every third tower
            if (i % 3 === 0) {
                ctx.fillStyle = palette[2];
                ctx.beginPath(); ctx.ellipse(x + w / 2, top + 1300, 26, 18, 0, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = accent; ctx.globalAlpha = 0.5;
                ctx.fillRect(x + w / 2 - 10, top + 1296, 5, 5); ctx.fillRect(x + w / 2 + 5, top + 1296, 5, 5);
                ctx.globalAlpha = 0.9;
            }
            }
        }
        // --- DEEP CRYPT: columns with arched niches (skull/urn/root motifs), stalactites, and lantern glow ---
        const cryptStart = Math.max(0, Math.floor((this.camera.x - 500) / 540) * 540);
        const cryptEnd = Math.min(WORLD_WIDTH, this.camera.x + DESIGN_WIDTH + 800);
        for (let x = cryptStart + 260; x < cryptEnd; x += 540) {
            const i = Math.floor(x / 540);
            const cw = 230;
            ctx.fillStyle = palette[0];
            ctx.fillRect(x, 1120, cw, 3100);
            ctx.strokeStyle = `${accent}55`; ctx.lineWidth = 3; ctx.strokeRect(x, 1120, cw, 3100);
            if (detail) {
            // stalactites hanging from the top of the column
            ctx.fillStyle = palette[2];
            for (let s = 0; s < 4; s++) {
                const sx = x + 28 + s * 56;
                ctx.beginPath(); ctx.moveTo(sx, 1120); ctx.lineTo(sx + 14, 1120); ctx.lineTo(sx + 7, 1120 + 40 + (i + s) % 3 * 26); ctx.closePath(); ctx.fill();
            }
            // arched niches with a rotating motif
            for (let n = 0; n < 4; n++) {
                const ny = 1360 + n * 700;
                ctx.fillStyle = '#05030607' === '' ? palette[3] : 'rgba(4,2,6,0.55)';
                ctx.beginPath(); ctx.moveTo(x + 40, ny + 70); ctx.lineTo(x + 40, ny + 18);
                ctx.arc(x + cw / 2, ny + 18, cw / 2 - 40, Math.PI, 0); ctx.lineTo(x + cw - 40, ny + 70); ctx.closePath(); ctx.fill();
                const motif = (i + n) % 3;
                ctx.fillStyle = motif === 2 ? `${accent}` : palette[2];
                ctx.globalAlpha = 0.8;
                if (motif === 0) { // skull
                    ctx.beginPath(); ctx.arc(x + cw / 2, ny + 44, 16, 0, Math.PI * 2); ctx.fill();
                    ctx.fillStyle = palette[0]; ctx.fillRect(x + cw / 2 - 9, ny + 40, 5, 6); ctx.fillRect(x + cw / 2 + 4, ny + 40, 5, 6);
                } else if (motif === 1) { // urn
                    ctx.beginPath(); ctx.moveTo(x + cw / 2 - 14, ny + 30); ctx.quadraticCurveTo(x + cw / 2, ny + 70, x + cw / 2 + 14, ny + 30); ctx.lineTo(x + cw / 2 + 8, ny + 26); ctx.lineTo(x + cw / 2 - 8, ny + 26); ctx.closePath(); ctx.fill();
                } else { // root tangle / lantern glow
                    const glow = 0.4 + Math.sin(tnow / 360 + i + n) * 0.22; ctx.globalAlpha = glow;
                    ctx.beginPath(); ctx.arc(x + cw / 2, ny + 42, 13, 0, Math.PI * 2); ctx.fill();
                }
                ctx.globalAlpha = 0.9;
            }
            }
        }
        // --- BEDROCK: strata, embedded fossils, crack-veins, and buried-brick hints near the deep floor ---
        const bedTop = DEEP_FLOOR_Y - 360;
        ctx.globalAlpha = 0.9;
        for (let layer = 0; layer < 5; layer++) {
            const ly = bedTop + layer * 84;
            ctx.fillStyle = layer % 2 ? palette[2] : palette[0];
            ctx.globalAlpha = 0.5 - layer * 0.05;
            ctx.fillRect(this.camera.x - 60, ly, DESIGN_WIDTH + 120, 84);
        }
        ctx.globalAlpha = 0.9;
        const bStart = Math.floor((this.camera.x - 200) / 320) * 320;
        const bEnd = this.camera.x + DESIGN_WIDTH + 200;
        if (detail) for (let x = bStart; x < bEnd; x += 320) {
            const i = Math.floor(x / 320);
            // crack vein
            ctx.strokeStyle = `${accent}44`; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.moveTo(x + 40, bedTop);
            ctx.lineTo(x + 40 + Math.sin(i) * 30, bedTop + 120);
            ctx.lineTo(x + 40 + Math.sin(i * 2) * 50, bedTop + 300); ctx.stroke();
            // embedded fossil arc / bone every other column
            if (i % 2) {
                ctx.strokeStyle = `${palette[2]}aa`; ctx.lineWidth = 6;
                ctx.beginPath(); ctx.arc(x + 170, bedTop + 220, 60, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
                for (let r = 0; r < 5; r++) { ctx.beginPath(); ctx.moveTo(x + 120 + r * 24, bedTop + 180); ctx.lineTo(x + 120 + r * 24, bedTop + 250); ctx.stroke(); }
            } else {
                // buried-brick hint (echoes the breakable bedrock easter eggs)
                ctx.fillStyle = `${palette[1]}cc`;
                for (let b = 0; b < 3; b++) ctx.fillRect(x + 60 + (b % 2) * 70, bedTop + 150 + b * 34, 64, 28);
            }
        }
        ctx.restore();
    }

    drawCandles() { const ctx = this.ctx, cam = this.camera, era = this.era, a = this.assets, arr = this.candles; for (let i = 0; i < arr.length; i++) { const c = arr[i]; if (isNearCamera(c, cam)) c.draw(ctx, era, a); } }
    drawGates() { const ctx = this.ctx, cam = this.camera, era = this.era, a = this.assets, arr = this.gates; for (let i = 0; i < arr.length; i++) { const g = arr[i]; if (isNearCamera(g, cam, 700)) g.draw(ctx, era, a); } }
    drawHiddenTerrainBlocks() { const ctx = this.ctx, cam = this.camera, era = this.era, a = this.assets, arr = this.hiddenBlocks; for (let i = 0; i < arr.length; i++) { const b = arr[i]; if (!b.broken && !b.formationBrick && isNearCamera(b, cam, 700)) b.draw(ctx, era, a); } }
    drawFloorPassages() { const ctx = this.ctx, cam = this.camera, era = this.era, a = this.assets, arr = this.floorPassages; for (let i = 0; i < arr.length; i++) { const fp = arr[i]; if (isNearCamera(fp, cam, 700)) fp.draw(ctx, era, a); } }
    drawPickups() { const ctx = this.ctx, cam = this.camera, era = this.era, a = this.assets, arr = this.pickups; for (let i = 0; i < arr.length; i++) { const pk = arr[i]; if (isNearCamera(pk, cam)) pk.draw(ctx, era, a); } }

    drawHouseNeeds() {
        this.items.forEach(item => {
            if (item.collected || !isNearCamera(item, this.camera, 700)) return;
            const bob = Math.sin(Date.now() / 290 + item.x) * 8;
            this.ctx.save();
            this.ctx.translate(item.x, item.y + bob);
            this.ctx.shadowColor = this.era.accent;
            this.ctx.shadowBlur = 24;
            const drew = drawSheetCell(this.ctx, this.assets.houseNeeds, item.cell ?? this.eraIndex, -56, -62, 112, 112);
            if (!drew) {
                this.ctx.fillStyle = item.type.includes('hat') ? '#161616' : item.type.includes('spoon') ? '#d7d7df' : item.type.includes('cup') ? '#ead8b1' : '#f4f4f4';
                this.ctx.beginPath();
                this.ctx.arc(0, 0, 34, 0, Math.PI * 2);
                this.ctx.fill();
            }
            this.ctx.shadowBlur = 0;
            this.ctx.fillStyle = '#f4e8c9';
            this.ctx.font = '18px Special Elite';
            this.ctx.textAlign = 'center';
            this.ctx.fillText(item.type, 0, 104);
            this.ctx.restore();
        });
    }

    drawLesserFolk() {
        this.lesserFolk.forEach(folk => {
            if (folk.resolved || !isNearCamera(folk, this.camera, 700)) return;
            const bob = Math.sin(Date.now() / 430 + folk.serial) * 5;
            this.ctx.save();
            this.ctx.translate(folk.x, folk.y + bob);
            this.ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
            this.ctx.beginPath();
            this.ctx.ellipse(0, 52, 56, 12, 0, 0, Math.PI * 2);
            this.ctx.fill();
            const drew = drawSheetCell(this.ctx, this.assets.guests, folk.cell, -48, -118, 96, 158);
            if (!drew) {
                this.ctx.fillStyle = folk.place === 'town' ? '#5e4b33' : folk.place === 'countryside' ? '#3d5a35' : '#51405f';
                this.ctx.fillRect(-28, -58, 56, 96);
                this.ctx.beginPath();
                this.ctx.arc(0, -82, 26, 0, Math.PI * 2);
                this.ctx.fill();
            }
            const net = this.getLoyaltyNet();
            this.ctx.strokeStyle = net >= 0 ? '#9cffd0' : '#ff4778';
            this.ctx.lineWidth = 3;
            this.ctx.strokeRect(-52, -124, 104, 168);
            this.ctx.fillStyle = '#fff66b';
            this.ctx.font = '16px Special Elite';
            this.ctx.textAlign = 'center';
            this.ctx.fillText('LESSER FOLK', 0, -144);
            this.ctx.fillStyle = '#f3dfbd';
            this.ctx.font = '15px Special Elite';
            this.wrapText(folk.role, 0, 70, 210, 18, 'center');
            this.ctx.fillStyle = '#bca989';
            this.ctx.font = '12px Special Elite';
            this.wrapText(folk.task, 0, 110, 230, 16, 'center');
            this.ctx.restore();
        });
    }

    drawConcerns() {
        this.concerns.forEach(concern => {
            if (concern.resolved || !isNearCamera(concern, this.camera, 700)) return;
            const bob = Math.sin(Date.now() / 360 + concern.serial) * 6;
            const arcane = concern.category === 'arcane';
            this.ctx.save();
            this.ctx.translate(concern.x, concern.y + bob);
            const markerColor = concern.color || (arcane ? '#8af7ff' : '#ffd36e');
            this.ctx.shadowColor = markerColor;
            this.ctx.shadowBlur = 18;
            const cell = VISITOR_CELLS[concern.visitor] ?? (concern.serial % 16);
            const drew = drawSheetCell(this.ctx, this.assets.visitors, cell, -56, -76, 112, 132);
            if (!drew) {
                this.ctx.fillStyle = arcane ? 'rgba(20, 34, 58, 0.94)' : 'rgba(58, 38, 20, 0.94)';
                this.ctx.strokeStyle = markerColor;
                this.ctx.lineWidth = 4;
                this.ctx.fillRect(-44, -52, 88, 104);
                this.ctx.strokeRect(-44, -52, 88, 104);
                this.ctx.fillStyle = markerColor;
                this.ctx.font = '34px MedievalSharp';
                this.ctx.textAlign = 'center';
                this.ctx.fillText(concern.icon || (arcane ? '✦' : '§'), 0, -10);
            }
            this.ctx.shadowBlur = 0;
            this.ctx.fillStyle = markerColor;
            this.ctx.font = '20px MedievalSharp';
            this.ctx.textAlign = 'center';
            this.ctx.fillText(arcane ? 'ARCANE' : 'MUNDANE', 0, -92);
            this.ctx.fillStyle = '#f4e8c9';
            this.ctx.font = '15px Special Elite';
            this.ctx.fillText(concern.visitor, 0, 76);
            this.wrapText(concern.title, 0, 100, 210, 18, 'center');
            this.ctx.restore();
        });
    }

    getGuestMarkers() {
        const seed = this.getCurrentEraSeed();
        const W = MANOR_INTERIOR_WIDTH;
        const n = Math.max(3, this.era.guests.length);
        const pool = GUEST_NAMES[this.eraIndex] || GUEST_NAMES[0];
        return this.era.guests.map((_, index) => {
            // Whether the master favours this guest (an ally/important visitor) or merely tolerates an unwanted pest.
            const liked = seededRange(seed, `guest:${index}:like`, 0, 1) > 0.5;
            const name = seededPick(seed, `guest:${index}:name`, pool);
            const reason = liked ? seededPick(seed, `guest:${index}:lr`, GUEST_LIKE_REASONS) : seededPick(seed, `guest:${index}:dr`, GUEST_DISLIKE_REASONS);
            return {
                name, index, liked, reason,
                disposition: liked ? 'favoured' : 'unwanted',
                x: index < 3 ? Math.round(900 + (W - 2600) * ((index + 0.5) / n) + seededRange(seed, `guest:${index}:x`, -520, 520)) : MANOR_INTERIOR_WIDTH + 2300,
                y: 760 + Math.round(seededRange(seed, `guest:${index}:y`, -28, 52)),
                color: ['#87614c', '#566b82', '#6d526f'][index % 3],
                cell: (this.eraIndex * 3 + index) % 16,
                scratched: this.scratchedGuests ? this.scratchedGuests.has(`${this.eraIndex}:${index}`) : false
            };
        });
    }

    checkGuestScratch() {
        // Clawing a guest cuts both ways, and which way depends on whether the master prizes them. Driving off an
        // unwanted guest pleases the house; savaging a favoured, important visitor alienates it. Once per guest.
        if (!this.scratchedGuests) this.scratchedGuests = new Set();
        const guest = this.getGuestMarkers().find(g => !g.scratched && g.x < MANOR_INTERIOR_WIDTH
            && Math.hypot(this.player.x - g.x, (this.player.y) - g.y) < 130);
        if (!guest) return;
        this.scratchedGuests.add(`${this.eraIndex}:${guest.index}`);
        const gname = guest.name.split(',')[0];
        if (guest.liked) {
            this.applyLoyaltyShift({ harmed: 1, dark: 1, ruin: 1 }, guest.x, guest.y - 150, 'GUEST SLIGHTED');
            this.penalize(900, guest.x, guest.y - 90, 'FAVOURITE SCRATCHED');
            this.playSfx('uiDeny', 0.7);
            this.flashMessage(`You savage ${gname}, ${guest.reason} \u2014 a guest the master prizes. The house is mortified; your standing slips.`);
        } else {
            this.applyLoyaltyShift({ helped: 1, light: 1, prosperity: 1 }, guest.x, guest.y - 150, 'PEST DRIVEN OFF');
            this.concernScore.mundane += 1;
            this.awardScore(700, guest.x, guest.y - 90, 'UNWANTED GUEST OUT', true, 'faithful');
            this.playSfx('concernMundane', 0.6);
            this.flashMessage(`You see off ${gname}, ${guest.reason}. The master will be glad to be rid of them \u2014 a small loyal service.`);
        }
    }

    drawGuests() {
        this.getGuestMarkers().forEach((guest, index) => {
            if (!isNearCamera(guest, this.camera, 700)) return;
            this.ctx.save();
            this.ctx.translate(guest.x, guest.y);
            this.ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
            this.ctx.beginPath();
            this.ctx.ellipse(0, 90, 62, 14, 0, 0, Math.PI * 2);
            this.ctx.fill();
            const drew = drawSheetCell(this.ctx, this.assets.guests, guest.cell, -58, -148, 116, 188);
            if (!drew) {
                this.ctx.fillStyle = guest.color;
                this.ctx.fillRect(-32, -64, 64, 120);
                this.ctx.beginPath();
                this.ctx.arc(0, -96, 32, 0, Math.PI * 2);
                this.ctx.fill();
                this.ctx.strokeStyle = this.era.accent;
                this.ctx.lineWidth = 5;
                this.ctx.strokeRect(-38, -70, 76, 132);
            }
            this.ctx.fillStyle = '#f3dfbd';
            this.ctx.font = '20px Special Elite';
            this.ctx.textAlign = 'center';
            this.ctx.fillText(`Guest ${index + 1}`, 0, -166);
            this.ctx.font = '16px Special Elite';
            this.wrapText(guest.name, 0, 118, 250, 22, 'center');
            this.ctx.font = '13px "Press Start 2P", monospace';
            this.ctx.fillStyle = guest.scratched ? '#6c6c6c' : guest.liked ? '#ffd36e' : '#9cffd0';
            this.ctx.fillText(guest.scratched ? 'SEEN TO' : guest.liked ? 'FAVOURED GUEST' : 'UNWANTED GUEST', 0, 150);
            this.ctx.restore();
        });
    }

    drawMagicBursts() {
        this.magicBursts.forEach(burst => {
            this.ctx.save();
            if (burst.spell.id === 'quintessence') {
                // QUINTESSENCE \u2014 a radiant nova: a hot core, concentric expanding rings, and a slowly turning starburst.
                const t = burst.life0 ? 1 - Math.max(0, burst.life) / burst.life0 : 0;   // 0..1 as it blooms
                const a = Math.max(0, burst.life / (burst.life0 || 1));
                const R = burst.radius;
                this.ctx.translate(burst.x, burst.y);
                const g = this.ctx.createRadialGradient(0, 0, 0, 0, 0, R * (0.9 + t * 0.6));
                g.addColorStop(0, `rgba(255,255,245,${0.85 * a})`);
                g.addColorStop(0.4, `rgba(255,233,168,${0.5 * a})`);
                g.addColorStop(1, 'rgba(255,233,168,0)');
                this.ctx.fillStyle = g;
                this.ctx.beginPath(); this.ctx.arc(0, 0, R * (0.9 + t * 0.6), 0, Math.PI * 2); this.ctx.fill();
                this.ctx.lineWidth = 4;
                for (let k = 0; k < 3; k++) {
                    this.ctx.globalAlpha = Math.max(0, a * (1 - k * 0.22));
                    this.ctx.strokeStyle = k === 0 ? '#fffef2' : '#ffe9a8';
                    this.ctx.beginPath(); this.ctx.arc(0, 0, R * (0.45 + k * 0.32 + t * 0.5), 0, Math.PI * 2); this.ctx.stroke();
                }
                this.ctx.globalAlpha = Math.max(0, a * 0.8); this.ctx.strokeStyle = '#fff4cf'; this.ctx.lineWidth = 3;
                const rot = (burst.grot || 0) + t * 1.4;
                for (let sp = 0; sp < 12; sp++) {
                    const ang = rot + (sp / 12) * Math.PI * 2, r0 = R * (0.3 + t * 0.4), r1 = R * (1.0 + t * 0.7);
                    this.ctx.beginPath(); this.ctx.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0); this.ctx.lineTo(Math.cos(ang) * r1, Math.sin(ang) * r1); this.ctx.stroke();
                }
                this.ctx.restore();
                return;
            }
            // arcane GLYPH sigil flashing on cast: rotates + expands + fades with the burst (governor-gated, behind the ring)
            if (this.perfLevel < 2) {
                const gim = burst.glyph ? this.assets.fxGlyphA : this.assets.fxGlyphB;
                if (gim) {
                    const t = burst.life0 ? 1 - Math.max(0, burst.life) / burst.life0 : 0;
                    const gs = burst.radius * (1.5 + t * 0.9);
                    this.ctx.save();
                    this.ctx.translate(burst.x, burst.y);
                    this.ctx.rotate((burst.grot || 0) + t * (burst.gspin || 1));
                    this.ctx.globalAlpha = Math.max(0, (burst.life / (burst.life0 || 1)) * 0.5);
                    this.ctx.drawImage(gim, -gs / 2, -gs / 2, gs, gs);
                    this.ctx.restore();
                }
            }
            this.ctx.globalAlpha = Math.max(0, burst.life * 1.6);
            this.ctx.strokeStyle = burst.spell.color;
            this.ctx.fillStyle = `${burst.spell.color}33`;
            this.ctx.lineWidth = 6;
            this.ctx.beginPath();
            this.ctx.arc(burst.x, burst.y, burst.radius, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.stroke();
            const size = Math.max(96, burst.radius * 1.35);
            const drew = drawSheetCell(this.ctx, this.assets.magic, burst.spell.vfxCell ?? 0, burst.x - size / 2, burst.y - size / 2, size, size);
            if (!drew) {
                this.ctx.fillStyle = burst.spell.color;
                this.ctx.font = '18px "Press Start 2P", monospace';
                this.ctx.textAlign = 'center';
                this.ctx.fillText('✦', burst.x, burst.y + 7);
            }
            this.ctx.restore();
        });
    }

    drawAttack() {
        if (this.attackTimer <= 0) return;
        const move = this.activeClawMove || CLAW_COMBO_MOVES[0];
        const box = this.getAttackBox(move);
        const progress = Math.max(0, Math.min(1, this.attackTimer / 0.32));
        this.ctx.save();
        this.ctx.globalAlpha = 0.32 + progress * 0.68;
        this.ctx.strokeStyle = move.color;
        this.ctx.fillStyle = `${move.color}22`;
        this.ctx.lineWidth = 8 + Math.min(10, this.clawChain);
        const startX = this.player.facing > 0 ? box.x : box.x + box.w;
        const endX = this.player.facing > 0 ? box.x + box.w : box.x;
        const midX = (startX + endX) / 2;
        const midY = box.y + box.h * (0.24 + Math.sin(move.arc) * 0.22);
        this.ctx.beginPath();
        this.ctx.moveTo(startX, box.y + box.h * 0.7);
        this.ctx.quadraticCurveTo(midX, midY - 82, endX, box.y + box.h * 0.26);
        this.ctx.quadraticCurveTo(midX, midY - 24, startX, box.y + box.h * 0.92);
        this.ctx.fill();
        this.ctx.stroke();
        for (let i = 0; i < Math.min(6, 1 + Math.floor(this.clawChain / 2)); i++) {
            const offset = i * 16;
            this.ctx.globalAlpha = 0.45 * progress;
            this.ctx.beginPath();
            this.ctx.moveTo(startX, box.y + 18 + offset);
            this.ctx.quadraticCurveTo(midX, box.y - 40 + offset, endX, box.y + 42 + offset);
            this.ctx.stroke();
        }
        this.ctx.globalAlpha = 1;
        this.ctx.fillStyle = move.color;
        this.ctx.font = '16px "Press Start 2P", monospace';
        this.ctx.textAlign = 'center';
        this.ctx.fillText(`${move.name} x${Math.max(1, this.clawChain)}`, this.player.x, this.player.y - 210);
        this.ctx.restore();
    }

    drawExitDoor() {
        this.ctx.save();
        this.ctx.translate(WORLD_WIDTH - 180, 770);
        const drew = drawSheetCell(this.ctx, this.assets.doors, 3, -82, -226, 164, 292);
        if (!drew) {
            this.ctx.fillStyle = '#130d12';
            this.ctx.fillRect(-70, -210, 140, 260);
            this.ctx.strokeStyle = this.inventory.needs >= 2 ? '#f3dfbd' : this.era.accent;
            this.ctx.lineWidth = 8;
            this.ctx.strokeRect(-70, -210, 140, 260);
            this.ctx.fillStyle = this.era.accent;
            this.ctx.beginPath();
            this.ctx.arc(42, -78, 8, 0, Math.PI * 2);
            this.ctx.fill();
        }
        this.ctx.fillStyle = '#f3dfbd';
        this.ctx.font = '22px Special Elite';
        this.ctx.textAlign = 'center';
        this.ctx.fillText(this.inventory.needs >= 2 ? 'NEXT ERA' : 'NEEDS 2/2', 0, -240);
        this.ctx.restore();
    }

    drawEraDossier() {
        this.ctx.save();
        this.ctx.translate(0, 82); // sit cleanly below the DOM health/stretch/mana bars at 720p..4K
        const profile = this.rulerProfile || this.rulerProfiles?.[this.eraIndex];
        this.ctx.fillStyle = 'rgba(18, 10, 7, 0.82)';
        this.ctx.strokeStyle = this.era.accent;
        this.ctx.lineWidth = 3;
        this.ctx.fillRect(22, 118, 470, 262);
        this.ctx.strokeRect(22, 118, 470, 262);
        const _portImg = this.assets[this.era.portraitAsset];
        if (_portImg && _portImg.width) this.ctx.drawImage(_portImg, 386, 134, 78, 78); // gender-correct per-era portrait
        else drawSheetCell(this.ctx, this.assets.portraits, this.eraIndex, 386, 134, 78, 78);
        this.ctx.fillStyle = '#f3dfbd';
        this.ctx.textAlign = 'left';
        this.ctx.font = '20px MedievalSharp';
        this.ctx.fillText(profile?.shortName || profile?.displayName || this.era.ruler, 42, 150);
        this.ctx.font = '15px Special Elite';
        this.wrapText(this.era.role, 42, 176, 330, 20);
        this.ctx.fillStyle = this.era.accent;
        this.ctx.font = '14px "Press Start 2P", monospace';
        this.ctx.fillText(`MASTER DOSSIER: ${profile?.bent || 'ERRATIC'}`, 42, 232);
        this.ctx.fillStyle = '#f3dfbd';
        this.ctx.font = '13px "Press Start 2P", monospace';
        this.ctx.fillText(`COMP ${profile?.competence || 5}/10   DANGER ${profile?.danger || 5}/10`, 42, 258);
        if (profile?.topAttributes?.length) {
            profile.topAttributes.slice(0, 4).forEach((attribute, index) => {
                const ix = 42 + index * 108;
                const iy = 282;
                drawRasterIcon(this.ctx, this.assets.attributeIcons, attribute.cell, ix, iy, 38, attribute.label.slice(0, 2), attribute.color);
                this.ctx.fillStyle = attribute.color;
                this.ctx.font = '12px "Press Start 2P", monospace';
                this.ctx.fillText(String(attribute.value), ix + 44, iy + 17);
                this.ctx.fillStyle = '#bca989';
                this.ctx.font = '11px Special Elite';
                this.ctx.fillText(attribute.label, ix, iy + 56);
            });
        }
        this.ctx.fillStyle = '#bca989';
        this.ctx.font = '13px Special Elite';
        this.wrapText(profile ? `Wants: ${profile.motive}. Traits: ${profile.traits.join(', ')}.` : this.era.need, 42, 354, 440, 17);
        this.ctx.restore();
    }

    drawMetroidvaniaHUD() {
        this.ctx.save();
        this.ctx.translate(0, 82); // keep below the lowered dossier
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
        this.ctx.strokeStyle = this.era.accent;
        this.ctx.lineWidth = 3;
        this.ctx.fillRect(22, 392, 470, 186);
        this.ctx.strokeRect(22, 392, 470, 186);
        this.ctx.fillStyle = '#f3dfbd';
        this.ctx.font = '19px Special Elite';
        this.ctx.textAlign = 'left';
        this.ctx.fillText(`Keys: ${this.inventory.keys}    Hearts: ${this.inventory.hearts}    Needs: ${this.inventory.needs}/2`, 42, 426);
        this.ctx.fillText(`Attack: J / X     Magic: K / Z     Spells: Q / E     P/Esc: Pause`, 42, 455);
        const relicList = [
            ['Rafter Rosary', 'rafterRosary'], ['Grave Boots', 'graveBoots'], ['Parlor Hex', 'parlorHex'], ['Mirror Collar', 'mirrorCollar'],
            ['Moon Paw', 'moonPaw'], ['Root Whisker', 'rootWhisker'], ['Clockwork Tail', 'clockworkTail'], ['Ash Bell', 'ashBell']
        ];
        this.ctx.font = '13px Special Elite';
        relicList.forEach(([name, key], i) => {
            const col = i % 4, row = Math.floor(i / 4);
            this.ctx.fillStyle = this.inventory.relics[key] ? this.era.accent : '#5d564c';
            this.ctx.fillText(name, 42 + col * 112, 486 + row * 20);
        });
        this.ctx.fillStyle = '#a89576';
        this.ctx.font = '15px Special Elite';
        this.ctx.fillText(`Stretch: Shift  Jump: W/Up  Shoot: Space  Spell: ${MAGIC_SPELLS[this.selectedSpell].label}  M: ${this.audio.muted ? 'Unmute' : 'Mute'}`, 42, 538);
        this.ctx.fillText('Odd floor passages: W/S or ↑/↓ near dumbwaiters, chutes, chimneys, and hoists', 42, 558);
        this.ctx.restore();
        this.drawBandIndicator();
    }

    drawBandIndicator() {
        const onRoad = this.player && this.player.x > MANOR_INTERIOR_WIDTH;
        const ctx = this.ctx;
        const x = 24, y = 668, w = 104, h = 292;
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = this.era.accent; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
        ctx.fillStyle = '#d8c069'; ctx.font = '11px "Press Start 2P", monospace'; ctx.textAlign = 'left';
        ctx.fillText(onRoad ? 'ROAD' : 'SHAFT', x + 10, y + 17);
        const colX = x + 70, colTop = y + 28, colH = h - 40, colW = 22;
        const zones = [
            { top: WORLD_TOP, bot: HEIGHT_CEIL, label: 'EXO-SKY', color: '#23315c' },
            { top: HEIGHT_CEIL, bot: -1800, label: 'SKY', color: '#3b5a8a' },
            { top: -1800, bot: -200, label: 'SPIRES', color: '#4a4368' },
            { top: -200, bot: 1400, label: onRoad ? 'ROAD' : 'MANOR', color: '#5d4637' },
            { top: 1400, bot: 2900, label: 'HALLS', color: '#46361f' },
            { top: 2900, bot: DEEP_FLOOR_Y, label: 'CRYPT', color: '#2f4b28' },
            { top: DEEP_FLOOR_Y, bot: BEDROCK_SEAL_Y, label: 'BEDROCK', color: '#1c1c22' },
            { top: BEDROCK_SEAL_Y, bot: WORLD_BOTTOM, label: 'EXO-DEEP', color: '#3a1530' }
        ];
        // item D: a NON-LINEAR altitude scale. The central bands (heights -> bedrock) read at FULL value, but the two
        // exotic realms are COMPRESSED to ~1/8 so the indicator conceals just how crazy-tall they really are.
        const EXO_SQUASH = 8;
        const coreU = BEDROCK_SEAL_Y - HEIGHT_CEIL;                    // central column, full value
        const exoSkyU = (HEIGHT_CEIL - WORLD_TOP) / EXO_SQUASH;        // exotic sky, squashed
        const exoDeepU = (WORLD_BOTTOM - BEDROCK_SEAL_Y) / EXO_SQUASH; // exotic deep, squashed
        const totalU = exoSkyU + coreU + exoDeepU;
        const toY = (wy) => {
            let du;
            if (wy <= HEIGHT_CEIL) du = (wy - WORLD_TOP) / EXO_SQUASH;
            else if (wy <= BEDROCK_SEAL_Y) du = exoSkyU + (wy - HEIGHT_CEIL);
            else du = exoSkyU + coreU + (wy - BEDROCK_SEAL_Y) / EXO_SQUASH;
            return colTop + (du / totalU) * colH;
        };
        for (const z of zones) {
            const zy = toY(z.top), zh = toY(z.bot) - toY(z.top);
            ctx.fillStyle = z.color; ctx.fillRect(colX - colW / 2, zy, colW, zh);
            ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1; ctx.strokeRect(colX - colW / 2, zy, colW, zh);
            ctx.fillStyle = '#bca989'; ctx.font = '10px Special Elite'; ctx.textAlign = 'right';
            if (zh > 11) ctx.fillText(z.label, colX - colW / 2 - 6, zy + Math.min(zh - 2, 13));
        }
        // live miniboss markers at their depth
        const ents = this.entities;
        for (let i = 0; i < ents.length; i++) {
            const e = ents[i];
            if (e instanceof Enemy && e.miniboss && !e.dead) {
                const my = Math.max(colTop, Math.min(colTop + colH, toY(e.y)));
                ctx.fillStyle = '#ff4778'; ctx.beginPath(); ctx.arc(colX + colW / 2 + 7, my, 4, 0, Math.PI * 2); ctx.fill();
            }
        }
        // player position arrow + tick
        const py = Math.max(colTop, Math.min(colTop + colH, toY(this.player.y)));
        ctx.fillStyle = '#fff'; ctx.fillRect(colX - colW / 2, py - 1, colW, 2);
        ctx.fillStyle = '#fff66b';
        ctx.beginPath(); ctx.moveTo(colX - colW / 2 - 4, py); ctx.lineTo(colX - colW / 2 - 14, py - 6); ctx.lineTo(colX - colW / 2 - 14, py + 6); ctx.closePath(); ctx.fill();
        ctx.restore();
    }

    drawScoreHUD() {
        const x = DESIGN_WIDTH - 484;
        const y = 240;
        this.ctx.save();
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.76)';
        this.ctx.strokeStyle = this.scoreMultiplier > 1 ? '#fff66b' : this.era.accent;
        this.ctx.lineWidth = 3;
        this.ctx.fillRect(x, y, 450, 174);
        this.ctx.strokeRect(x, y, 450, 174);
        this.ctx.textAlign = 'left';
        this.ctx.fillStyle = '#fff66b';
        this.ctx.font = '22px "Press Start 2P", monospace';
        this.ctx.fillText('SCORE', x + 18, y + 34);
        this.ctx.fillStyle = '#f3dfbd';
        this.ctx.font = '28px "Press Start 2P", monospace';
        this.ctx.fillText(formatScore(this.score), x + 18, y + 76);
        this.ctx.fillStyle = '#bca989';
        this.ctx.font = '15px "Press Start 2P", monospace';
        this.ctx.fillText(`BEST ${formatScore(this.bestScore)}`, x + 18, y + 108);
        this.ctx.fillStyle = this.scoreMultiplier > 1 ? '#fff66b' : '#a89576';
        this.ctx.fillText(`MULTI x${this.scoreMultiplier}`, x + 18, y + 132);
        this.ctx.fillStyle = this.comboCount >= 3 ? '#fff66b' : '#a89576';
        this.ctx.fillText(`COMBO ${this.comboCount}`, x + 18, y + 154);
        const active = Object.values(this.activePowerups).slice(0, 4);
        if (active.length) {
            active.forEach((powerup, index) => {
                const ix = x + 248 + index * 48;
                const iy = y + 118;
                drawRasterIcon(this.ctx, this.assets.indicatorIcons, powerup.indicatorCell ?? 0, ix, iy, 34, powerup.icon || '?', powerup.color || '#9cffd0');
                this.ctx.fillStyle = '#9cffd0';
                this.ctx.font = '10px "Press Start 2P", monospace';
                this.ctx.fillText(String(Math.ceil(powerup.remaining)).padStart(2, '0'), ix, iy + 48);
            });
        }
        this.ctx.restore();
    }

    drawManorMana() {
        if (!this.rulerProfile) return;
        const ctx = this.ctx;
        const x = DESIGN_WIDTH - 484, y = 796, w = 450, h = 28;
        const max = this.manorManaMax, frac = Math.max(0, Math.min(1, this.manorMana / max));
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.72)'; ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = this.era.accent; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
        const barX = x + 158, barW = w - 170, barY = y + 8, barH = h - 16;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)'; ctx.fillRect(barX, barY, barW, barH);
        // spent-this-moment ghost: a fading segment to the right of the current fill, so you SEE mana leave
        if (this.manaSpendFlash) {
            const a = Math.max(0, this.manaSpendFlash.timer / 1.6);
            const spentW = barW * (this.manaSpendFlash.amount / max);
            ctx.fillStyle = `rgba(255, 90, 90, ${0.65 * a})`;
            ctx.fillRect(barX + barW * frac, barY, spentW, barH);
        }
        const grad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
        grad.addColorStop(0, this.era.accent); grad.addColorStop(1, '#8af7ff');
        ctx.fillStyle = grad; ctx.fillRect(barX, barY, barW * frac, barH);
        ctx.fillStyle = '#d8c069'; ctx.font = '13px "Press Start 2P", monospace'; ctx.textAlign = 'left';
        ctx.fillText('MANOR MANA', x + 12, y + 20);
        ctx.textAlign = 'center'; ctx.fillStyle = '#06121a';
        ctx.fillText(`${Math.round(this.manorMana)}/${max}`, barX + barW / 2, y + 21);
        ctx.restore();
    }

    drawLoyaltyHUD() {
        const x = DESIGN_WIDTH - 484;
        const y = 594;
        const w = 450, h = 196;
        const net = this.getLoyaltyNet();
        const allegiance = this.getAllegiance();
        const outcome = this.getEstateOutcome();
        const ctx = this.ctx;
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
        ctx.strokeStyle = outcome.color;
        ctx.lineWidth = 3;
        ctx.fillRect(x, y, w, h);
        ctx.strokeRect(x, y, w, h);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#d8c069';
        ctx.font = '15px "Press Start 2P", monospace';
        ctx.fillText("FAMILIAR\u2019S LEDGER", x + 18, y + 26);

        // Nine lives on their own dedicated row inside the ledger, under the title and clear of both sliders below.
        // Filled cat-heads = lives remaining (light, or red at three or fewer), hollow = spent.
        const lives = this.lives ?? 9;
        ctx.fillStyle = '#bca989'; ctx.font = '11px "Press Start 2P", monospace'; ctx.textAlign = 'left';
        ctx.fillText('LIVES', x + 18, y + 48);
        for (let i = 0; i < 9; i++) {
            const px = x + 122 + i * 34, py = y + 44;
            const alive = i < lives;
            ctx.fillStyle = alive ? (lives <= 3 ? '#ff5a7a' : '#9cffd0') : 'rgba(40,30,46,0.75)';
            ctx.strokeStyle = alive ? '#241a0a' : '#55445c'; ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.arc(px, py, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(px - 5, py - 3); ctx.lineTo(px - 8, py - 10); ctx.lineTo(px - 1, py - 6); ctx.closePath(); ctx.fill();
            ctx.beginPath(); ctx.moveTo(px + 5, py - 3); ctx.lineTo(px + 8, py - 10); ctx.lineTo(px + 1, py - 6); ctx.closePath(); ctx.fill();
        }

        const trackX = x + 64, trackW = 358;
        const slider = (label, value, scale, lcol, rcol, lend, rend, word, wordCol, icon) => (rowY) => {
            // icon
            ctx.save(); ctx.translate(x + 30, rowY - 4);
            if (icon === 'heart') {
                ctx.fillStyle = value < -12 ? '#ff5a7a' : value > 12 ? '#9cffd0' : '#d8c069';
                ctx.beginPath(); ctx.arc(-5, -3, 5, Math.PI, 0); ctx.arc(5, -3, 5, Math.PI, 0);
                ctx.lineTo(0, 9); ctx.closePath(); ctx.fill();
            } else { // coin
                ctx.fillStyle = value >= 0 ? '#f3c44b' : '#7d7468';
                ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
                ctx.strokeStyle = '#241a0a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.stroke();
            }
            ctx.restore();
            ctx.fillStyle = '#bca989'; ctx.font = '11px "Press Start 2P", monospace';
            ctx.fillText(label, x + 18, rowY - 18);
            ctx.textAlign = 'right'; ctx.fillStyle = wordCol; ctx.fillText(word, x + w - 18, rowY - 18); ctx.textAlign = 'left';
            ctx.fillStyle = lcol; ctx.fillRect(trackX, rowY, trackW / 2, 14);
            ctx.fillStyle = rcol; ctx.fillRect(trackX + trackW / 2, rowY, trackW / 2, 14);
            ctx.strokeStyle = '#d8c069'; ctx.lineWidth = 2; ctx.strokeRect(trackX, rowY, trackW, 14);
            // Soft compression (tanh) instead of a hard clamp: the marker approaches the ends but never
            // fully pegs, so even a very prosperous estate shows infiltrators steadily dragging it back.
            const half = trackW / 2;
            const m = trackX + half + half * Math.tanh(value * scale / half);
            ctx.fillStyle = '#fff66b'; ctx.fillRect(m - 3, rowY - 7, 6, 28);
            if (icon === 'coin' && this.estateDrainFlash > 0) {
                // A red leftward chevron pulses beside the marker each time infiltrators bleed the coffers.
                const a = 0.35 + 0.45 * this.estateDrainFlash;
                ctx.fillStyle = `rgba(255, 86, 86, ${a})`;
                ctx.beginPath(); ctx.moveTo(m - 12, rowY + 7); ctx.lineTo(m - 26, rowY + 1); ctx.lineTo(m - 12, rowY - 5); ctx.closePath(); ctx.fill();
            }
        };
        const stance = allegiance > 12 ? 'FAITHFUL' : allegiance < -12 ? 'FICKLE' : 'WAVERING';
        // Deeds-based allegiance (how you have acted)
        slider('ALLEGIANCE', allegiance, 2.0, '#3a1620', '#16402a', 'FICKLE', 'FAITHFUL', stance,
            stance === 'FICKLE' ? '#ff5a7a' : stance === 'FAITHFUL' ? '#9cffd0' : '#d8c069', 'heart')(y + 84);
        // End-state estate prosperity (how the house actually fares)
        slider('ESTATE', net, 2.0, '#352b1f', '#5a4413', 'RUIN', 'PROSPER', `${net >= 0 ? '+' : ''}${net} ${outcome.title}`, outcome.color, 'coin')(y + 128);

        // FAMILIAR MANA — the cat's own spell mana, a separate indicator (distinct violet, not the manor-mana blue),
        // sitting just above the lower-right Manor Mana bar so the two read as a pair.
        const fmY = y + 150, fmBarX = x + 132, fmBarW = 290;
        ctx.fillStyle = '#c79bff'; ctx.font = '11px "Press Start 2P", monospace'; ctx.textAlign = 'left';
        ctx.fillText('FAMILIAR MANA', x + 18, fmY + 12);
        ctx.fillStyle = '#1a1226'; ctx.fillRect(fmBarX, fmY, fmBarW, 16);
        const fmFrac = Math.max(0, Math.min(1, this.mana / 100));
        const fmGrad = ctx.createLinearGradient(fmBarX, 0, fmBarX + fmBarW, 0);
        fmGrad.addColorStop(0, '#7a4fd6'); fmGrad.addColorStop(1, '#c79bff');
        ctx.fillStyle = fmGrad; ctx.fillRect(fmBarX, fmY, fmBarW * fmFrac, 16);
        ctx.strokeStyle = '#c79bff'; ctx.lineWidth = 2; ctx.strokeRect(fmBarX, fmY, fmBarW, 16);
        ctx.fillStyle = '#efe6ff'; ctx.font = '9px "Press Start 2P", monospace'; ctx.textAlign = 'center';
        ctx.fillText(`${Math.round(this.mana)}/100`, fmBarX + fmBarW / 2, fmY + 12);

        // DEEDS — kept, but compacted into a little icon-and-number strip (heart / dagger / wheat-sheaf / crossed-swords).
        ctx.textAlign = 'left';
        const dY = y + 184, L = this.loyalty;
        const deed = (dx, color, draw, n) => {
            ctx.save(); ctx.translate(x + dx, dY - 4); ctx.fillStyle = color; ctx.strokeStyle = '#241a0a'; ctx.lineWidth = 1.5; draw(); ctx.restore();
            ctx.fillStyle = '#e8dcc2'; ctx.font = '12px "Press Start 2P", monospace'; ctx.textAlign = 'left'; ctx.fillText(String(n), x + dx + 14, dY + 2);
        };
        // heart (helped)
        deed(22, '#9cffd0', () => { ctx.beginPath(); ctx.arc(-4, -2, 4, Math.PI, 0); ctx.arc(4, -2, 4, Math.PI, 0); ctx.lineTo(0, 7); ctx.closePath(); ctx.fill(); }, L.helped);
        // dagger (harmed)
        deed(120, '#ff7a8c', () => { ctx.fillRect(-1, -8, 2, 12); ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(-3, 4); ctx.lineTo(3, 4); ctx.closePath(); ctx.fill(); ctx.fillRect(-4, -8, 8, 2); }, L.harmed);
        // wheat-sheaf (harvest)
        deed(218, '#f3c44b', () => { ctx.lineWidth = 2; ctx.strokeStyle = '#f3c44b'; ctx.beginPath(); ctx.moveTo(-4, 8); ctx.lineTo(-2, -8); ctx.moveTo(0, 8); ctx.lineTo(0, -9); ctx.moveTo(4, 8); ctx.lineTo(2, -8); ctx.stroke(); }, L.harvest);
        // crossed swords (war)
        deed(316, '#bcd0e0', () => { ctx.lineWidth = 2; ctx.strokeStyle = '#bcd0e0'; ctx.beginPath(); ctx.moveTo(-6, 7); ctx.lineTo(6, -7); ctx.moveTo(6, 7); ctx.lineTo(-6, -7); ctx.stroke(); }, L.military);
        ctx.restore();
    }

    drawConcernHUD() {
        const x = DESIGN_WIDTH - 484;
        const y = 420;
        const pendingMundane = this.concerns.filter(concern => concern.category === 'mundane' && !concern.resolved).length;
        const pendingArcane = this.concerns.filter(concern => concern.category === 'arcane' && !concern.resolved).length;
        const latest = this.concernLog[0];
        this.ctx.save();
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.74)';
        this.ctx.strokeStyle = '#8af7ff';
        this.ctx.lineWidth = 3;
        this.ctx.fillRect(x, y, 450, 168);
        this.ctx.strokeRect(x, y, 450, 168);
        this.ctx.textAlign = 'left';
        this.ctx.fillStyle = '#f3dfbd';
        this.ctx.font = '18px Special Elite';
        this.ctx.fillText('HOUSE SERVICE', x + 18, y + 28);
        this.ctx.textAlign = 'right'; this.ctx.fillStyle = '#8af7ff'; this.ctx.font = '11px "Press Start 2P", monospace'; this.ctx.fillText('(L) LOG', x + 432, y + 26); this.ctx.textAlign = 'left';
        this.ctx.fillStyle = '#ffd36e';
        this.ctx.font = '15px "Press Start 2P", monospace';
        this.ctx.fillText(`MUNDANE ${String(this.concernScore.mundane).padStart(3, '0')}  PEND ${pendingMundane}`, x + 18, y + 60);
        this.ctx.fillStyle = '#8af7ff';
        this.ctx.fillText(`ARCANE  ${String(this.concernScore.arcane).padStart(3, '0')}  PEND ${pendingArcane}`, x + 18, y + 88);
        const grade = this.getHouseServiceGrade();
        this.ctx.fillStyle = grade.color;
        this.ctx.font = '13px "Press Start 2P", monospace';
        this.ctx.fillText(`SERVICE ${String(this.getHouseServiceTotal()).padStart(3, '0')}  ${grade.title}`, x + 18, y + 116);
        this.ctx.fillStyle = '#fff66b';
        this.ctx.font = '12px "Press Start 2P", monospace';
        this.ctx.fillText(`SECRETS ${this.secretsFound}  CLAW ${this.activeClawMove?.name || 'PAW JAB'}`, x + 18, y + 139);
        this.ctx.fillStyle = '#bca989';
        this.ctx.font = '13px Special Elite';
        this.wrapText(latest ? `Latest: ${latest.title}` : 'Find sealed ledgers, witch-posts, cracked blocks, and false walls.', x + 18, y + 156, 404, 16);
        this.ctx.restore();
    }

    drawMessageTicker() {
        // Surface the rolling recent-events feed (flashMessage's messageHistory) bottom-left, fading by age.
        if (this.gameMode !== GAME_MODE.PLAYING || !this.messageHistory.length) return;
        const ctx = this.ctx, now = Date.now(), WINDOW = 7000;
        ctx.save();
        ctx.textAlign = 'left';
        ctx.font = '15px Special Elite';
        let yy = DESIGN_HEIGHT - 136;
        for (let i = 0; i < this.messageHistory.length; i++) {
            const m = this.messageHistory[i], age = now - (m.t || 0);
            if (age > WINDOW) continue;
            const a = Math.max(0, Math.min(0.88, (1 - age / WINDOW) * 0.95));
            const tw = Math.min(600, ctx.measureText(m.text).width + 26);
            ctx.fillStyle = `rgba(0,0,0,${(a * 0.65).toFixed(3)})`;
            ctx.fillRect(142, yy - 16, tw, 23);
            ctx.fillStyle = `rgba(243,223,189,${a.toFixed(3)})`;
            ctx.fillText('\u203A ' + m.text, 150, yy);
            yy -= 27;
        }
        ctx.restore();
    }

    drawConcernLogOverlay() {
        // L-toggled review of the last 4 resolved concerns (visitor, category, reward) \u2014 the fuller concernLog.
        if (!this.showConcernLog || this.gameMode !== GAME_MODE.PLAYING) return;
        const ctx = this.ctx, W = 680, H = 308, x = Math.round((DESIGN_WIDTH - W) / 2), y = 174, log = this.concernLog;
        ctx.save();
        ctx.fillStyle = 'rgba(8,6,14,0.92)';
        ctx.strokeStyle = '#8af7ff'; ctx.lineWidth = 3;
        ctx.fillRect(x, y, W, H); ctx.strokeRect(x, y, W, H);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#f3dfbd'; ctx.font = '22px Special Elite';
        ctx.fillText('RESOLVED CONCERNS', x + 24, y + 38);
        ctx.textAlign = 'right'; ctx.fillStyle = '#8af7ff'; ctx.font = '12px "Press Start 2P", monospace';
        ctx.fillText('L TO CLOSE', x + W - 24, y + 34); ctx.textAlign = 'left';
        ctx.strokeStyle = 'rgba(138,247,255,0.3)'; ctx.beginPath(); ctx.moveTo(x + 24, y + 52); ctx.lineTo(x + W - 24, y + 52); ctx.stroke();
        if (!log.length) {
            ctx.fillStyle = '#bca989'; ctx.font = '16px Special Elite';
            ctx.fillText('No concerns settled yet \u2014 reach sealed ledgers and witch-posts to answer them.', x + 24, y + 100);
        } else {
            let yy = y + 86;
            for (let i = 0; i < log.length; i++) {
                const c = log[i], arc = c.category === 'arcane';
                ctx.fillStyle = c.color || (arc ? '#8af7ff' : '#ffd36e'); ctx.font = '18px Special Elite';
                ctx.fillText(`${i + 1}. ${c.title}`, x + 24, yy);
                ctx.textAlign = 'right'; ctx.fillStyle = arc ? '#8af7ff' : '#ffd36e'; ctx.font = '11px "Press Start 2P", monospace';
                ctx.fillText(arc ? 'ARCANE' : 'MUNDANE', x + W - 24, yy); ctx.textAlign = 'left';
                ctx.fillStyle = '#cdb79a'; ctx.font = '13px Special Elite';
                ctx.fillText(`${c.visitor}  \u2014  ${(c.reward && c.reward.label) || ('+' + c.points + ' service')}`, x + 38, yy + 22);
                yy += 56;
            }
        }
        ctx.restore();
    }

    drawScorePopups() {
        this.ctx.save();
        this.ctx.textAlign = 'center';
        this.scorePopups.forEach(popup => {
            const sx = popup.x - this.camera.x;
            const sy = popup.y - this.camera.y;
            this.ctx.save();
            this.ctx.translate(sx, sy);
            this.ctx.scale(popup.scale, popup.scale);
            this.ctx.globalAlpha = Math.min(1, popup.life);
            this.ctx.font = '20px "Press Start 2P", monospace';
            this.ctx.lineWidth = 5;
            this.ctx.strokeStyle = '#060006';
            this.ctx.fillStyle = popup.color;
            const text = `${popup.label ? `${popup.label} ` : ''}${popup.points}`;
            this.ctx.strokeText(text, 0, 0);
            this.ctx.fillText(text, 0, 0);
            this.ctx.restore();
        });
        this.ctx.restore();
    }

    drawSpellWheel() {
        if (this.gameMode !== GAME_MODE.PLAYING && this.gameMode !== GAME_MODE.PAUSED) return;
        const ctx = this.ctx;
        const n = MAGIC_SPELLS.length;
        const chip = 86, gap = 12, totalW = n * chip + (n - 1) * gap;
        const x0 = DESIGN_WIDTH - totalW - 28;
        const y0 = DESIGN_HEIGHT - 224;
        const moonPaw = this.inventory.relics.moonPaw;
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(x0 - 14, y0 - 26, totalW + 28, chip + 52);
        ctx.fillStyle = '#cdbfa6'; ctx.font = '13px Special Elite'; ctx.textAlign = 'center';
        ctx.fillText('SPELLS  (Q / E to cycle \u2022 K / Z to cast)', x0 + totalW / 2, y0 - 10);
        MAGIC_SPELLS.forEach((spell, i) => {
            const x = x0 + i * (chip + gap);
            const locked = !this.spellUnlockedAt(i);
            const selected = i === this.selectedSpell && !locked;
            const cost = Math.round(spell.cost * (moonPaw ? 0.7 : 1));
            const affordable = this.mana >= cost;
            ctx.globalAlpha = locked ? 0.3 : (affordable ? 1 : 0.42);
            ctx.fillStyle = selected ? spell.color : '#241c22';
            ctx.fillRect(x, y0, chip, chip);
            ctx.strokeStyle = locked ? '#555a52' : (selected ? '#ffffff' : spell.color);
            ctx.lineWidth = selected ? 4 : 2;
            ctx.strokeRect(x, y0, chip, chip);
            const drew = drawSheetCell(ctx, this.assets.magic, spell.vfxCell, x + 13, y0 + 8, chip - 26, chip - 36);
            if (!drew) { ctx.fillStyle = spell.color; ctx.beginPath(); ctx.arc(x + chip / 2, y0 + chip / 2 - 8, 18, 0, Math.PI * 2); ctx.fill(); }
            ctx.fillStyle = selected ? '#1a1018' : '#e8d9b8'; ctx.font = '11px Special Elite';
            ctx.fillText(spell.label, x + chip / 2, y0 + chip - 18);
            if (locked) {
                ctx.fillStyle = '#cdbfa6';
                ctx.fillText('\u2014 LOCKED \u2014', x + chip / 2, y0 + chip - 4);
            } else {
                ctx.fillStyle = selected ? '#1a1018' : (affordable ? '#9cffd0' : '#ff7a7a');
                ctx.fillText(`${cost}${moonPaw ? '\u2193' : ''} mana`, x + chip / 2, y0 + chip - 4);
            }
            ctx.globalAlpha = 1;
        });
        ctx.restore();
    }

    drawMiniMap() {
        const x = DESIGN_WIDTH - 484;
        const y = 106;
        this.ctx.save();
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
        this.ctx.strokeStyle = this.era.accent;
        this.ctx.lineWidth = 3;
        this.ctx.fillRect(x, y, 450, 128);
        this.ctx.strokeRect(x, y, 450, 128);
        this.ctx.fillStyle = '#f3dfbd';
        drawSheetCell(this.ctx, this.assets.ui, 12, x + 374, y + 16, 42, 42);
        this.ctx.font = '18px Special Elite';
        this.ctx.fillText('ESTATE MAP', x + 18, y + 28);
        const trackX = x + 18;
        const trackY = y + 50;
        const trackW = 404;
        const manorW = trackW * (MANOR_INTERIOR_WIDTH / WORLD_WIDTH);
        this.ctx.fillStyle = '#18110f';
        this.ctx.fillRect(trackX, trackY, trackW, 22);
        this.ctx.fillStyle = '#5d4637';
        this.ctx.fillRect(trackX, trackY, manorW, 22);
        this.ctx.fillStyle = '#2f4b28';
        this.ctx.fillRect(trackX + manorW, trackY, trackW - manorW, 22);
        this.ctx.strokeStyle = '#d8c069';
        this.ctx.strokeRect(trackX, trackY, trackW, 22);
        const px = trackX + Math.min(trackW - 4, Math.max(0, (this.player.x / WORLD_WIDTH) * trackW));
        this.ctx.fillStyle = '#fff66b';
        this.ctx.fillRect(px - 3, trackY - 8, 6, 38);
        const visitedFraction = Math.min(1, this.mapVisited.size / ROOM_COUNT);
        this.ctx.fillStyle = '#bca989';
        this.ctx.font = '13px Special Elite';
        this.ctx.fillText(`MANOR ${MANOR_ROOM_COUNT} ROOMS  |  OVERWORLD ${EXTERIOR_SCREEN_COUNT} SCREENS`, x + 18, y + 94);
        this.ctx.fillText(`${ROOM_NAMES[this.currentRoom]} - ${this.getRegionName()} - ${Math.round(visitedFraction * 100)}% charted`, x + 18, y + 116);
        const markGate = (wx, ok, col) => { if (!ok) return; const mx = trackX + Math.min(trackW - 2, Math.max(2, (wx / WORLD_WIDTH) * trackW)); this.ctx.fillStyle = col; this.ctx.beginPath(); this.ctx.moveTo(mx, trackY - 11); this.ctx.lineTo(mx - 5, trackY - 2); this.ctx.lineTo(mx + 5, trackY - 2); this.ctx.closePath(); this.ctx.fill(); };
        markGate(6320, this.concernScore.mundane >= 35, '#ffd36e'); // servants-ledger shortcut
        markGate(3560, this.concernScore.arcane >= 38, '#8af7ff');  // witch-post crossing
        this.ctx.restore();
    }

    getRegionName() {
        if (this.player.x >= MANOR_INTERIOR_WIDTH) {
            const local = this.player.x - MANOR_INTERIOR_WIDTH;
            if (local < 9000) return 'Estate Yard & Manor Town';
            if (local < 32000) return 'Era Town Road';
            if (local < 64000) return 'Countryside Overworld';
            return 'Far Country & Era Road';
        }
        if (this.player.y < -2200) return 'High Sky Chapel Route';
        if (this.player.y < -900) return 'Sky Chapel Route';
        if (this.player.y < 240) return 'Rooftops & Towers';
        if (this.player.y > 2250) return 'Deep Crypts';
        if (this.player.y > 980) return 'Cellars & Estate Roots';
        return 'Manor Interior';
    }

    drawRoomBanner() {
        this.ctx.save();
        this.ctx.globalAlpha = Math.min(1, this.roomMessageTimer);
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
        this.ctx.strokeStyle = this.era.accent;
        this.ctx.lineWidth = 4;
        this.ctx.fillRect(DESIGN_WIDTH / 2 - 330, 125, 660, 74);
        this.ctx.strokeRect(DESIGN_WIDTH / 2 - 330, 125, 660, 74);
        this.ctx.fillStyle = '#f3dfbd';
        this.ctx.font = '34px MedievalSharp';
        this.ctx.textAlign = 'center';
        this.ctx.fillText(ROOM_NAMES[this.currentRoom], DESIGN_WIDTH / 2, 158);
        this.ctx.font = '20px Special Elite';
        this.ctx.fillText(this.getRegionName(), DESIGN_WIDTH / 2, 184);
        this.ctx.restore();
    }

    spawnTitleMinibosses() {
        // 1-4 minibosses prowl the TITLE-SCREEN edges (never straight through the centre), wandering in and out and firing
        // their normal patterns. Each has the same rare chance of being an OUT-OF-PHASE inverted-colour terror as a brick-break.
        this.titleMinibosses = [];
        this.titleBullets = [];
        const W = DESIGN_WIDTH, H = DESIGN_HEIGHT;
        const count = 1 + Math.floor(Math.random() * 4);   // 1..4
        for (let i = 0; i < count; i++) {
            const sky = Math.random() < 0.5;
            const outOfPhase = Math.random() < 0.22;        // same base rate as the in-game brick-break out-of-phase roll
            const fromSky = outOfPhase ? !sky : sky;
            const deck = fromSky
                ? [...HEIGHT_MINIBOSS_DECK.dragon, ...HEIGHT_MINIBOSS_DECK.planar, ...EXOTIC_BEAST_DECK.sky]
                : [...MINIBOSS_DECK.evilDeep, ...EXOTIC_BEAST_DECK.deep];
            const name = deck[Math.floor(Math.random() * deck.length) % deck.length];
            const arch = exoticArchetypeFor(name) || (fromSky ? 'constellation' : 'worm');
            const scale = 0.7 + Math.random() * 0.7;        // modest on the title so several fit around the ring
            const e = new Enemy(0, 0, name, fromSky ? 'hover' : 'drift', 99, fromSky ? 6 : 8,
                { scale, tint: fromSky ? '#d8b6ff' : '#3f6a55', kind: fromSky ? 'mythic' : 'deadly' });
            e.miniboss = true; e.attrs = { might: 6, cunning: 6, ferocity: 6 };
            e.beastArchetype = arch; e.shooter = true;
            e.firePattern = arch === 'wyrm' ? 'breath' : 'fan';
            this.styleBeast(e);
            if (outOfPhase) {
                e.outOfPhase = true; e.phaseFrom = fromSky ? 'sky' : 'deep';
                e.tint = invertHex(e.tint || (fromSky ? '#d8b6ff' : '#3f6a55'));
                e.bulletColor = invertHex(e.bulletColor || '#ff8a2b');
                e.scale *= 1.2; e.width = 150 * e.scale; e.height = 200 * e.scale;
            }
            e.maxHp = e.hp;
            const side = i % 4;
            let hx, hy;
            if (side === 0) { hx = W * (0.12 + Math.random() * 0.76); hy = 56 + Math.random() * 120; }            // top band (clear of centre)
            else if (side === 1) { hx = W * (0.12 + Math.random() * 0.76); hy = H - (90 + Math.random() * 150); } // bottom band
            else if (side === 2) { hx = 80 + Math.random() * 150; hy = H * (0.16 + Math.random() * 0.68); }       // left band
            else { hx = W - (90 + Math.random() * 160); hy = H * (0.16 + Math.random() * 0.68); }                 // right band
            e._title = {
                hx, hy, t: Math.random() * 9,
                ampX: 60 + Math.random() * 120, ampY: 40 + Math.random() * 90,
                fx: 0.3 + Math.random() * 0.5, fy: 0.25 + Math.random() * 0.5,
                px: Math.random() * 6.28, py: Math.random() * 6.28,
                aim: Math.random() * 6.28, spin: (Math.random() * 2 - 1) * 0.5,
                fireT: 0.6 + Math.random() * 1.4, fireInt: 1.5 + Math.random() * 1.8,
                ring: Math.random() < 0.3
            };
            e.x = hx; e.y = hy;
            this.titleMinibosses.push(e);
        }
    }
    updateTitleMinibosses(dt) {
        if (!this.titleMinibosses || !this.titleMinibosses.length) this.spawnTitleMinibosses();
        const W = DESIGN_WIDTH, H = DESIGN_HEIGHT;
        const cxL = W * 0.24, cxR = W * 0.76, cyT = H * 0.18, cyB = H * 0.76;   // central title-safe rect kept clear
        for (const e of this.titleMinibosses) {
            const T = e._title; T.t += dt; T.aim += dt * T.spin;
            let x = T.hx + Math.sin(T.t * T.fx + T.px) * T.ampX;
            let y = T.hy + Math.sin(T.t * T.fy + T.py) * T.ampY;
            if (x > cxL && x < cxR && y > cyT && y < cyB) {   // never wander through the centre: pop to the nearest edge
                const dl = x - cxL, dr = cxR - x, dtp = y - cyT, db = cyB - y, mn = Math.min(dl, dr, dtp, db);
                if (mn === dl) x = cxL - 12; else if (mn === dr) x = cxR + 12; else if (mn === dtp) y = cyT - 12; else y = cyB + 12;
            }
            e.x = x; e.y = y;
            T.fireT -= dt;
            if (T.fireT <= 0) { T.fireT = T.fireInt; this.fireTitleBurst(e); }
        }
        const keep = [];
        for (const b of this.titleBullets) {
            b.life += dt; b.x += b.vx * dt; b.y += b.vy * dt;
            if (b.life < b.maxLife && b.x > -50 && b.x < W + 50 && b.y > -50 && b.y < H + 50) keep.push(b);
        }
        this.titleBullets = keep;
    }
    fireTitleBurst(e) {
        if (this.titleBullets.length > 240) return;
        const T = e._title, ring = T.ring;
        const n = ring ? 12 : (e.firePattern === 'breath' ? 5 : 7);
        const spread = ring ? Math.PI * 2 : (e.firePattern === 'breath' ? 0.34 : 0.92);
        const speed = 150 + Math.random() * 130;
        for (let k = 0; k < n; k++) {
            const a = ring ? (k / n) * Math.PI * 2 : T.aim + (n === 1 ? 0 : (k / (n - 1) - 0.5)) * spread;
            this.titleBullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: 6 + Math.random() * 4, life: 0, maxLife: 3.4, color: e.bulletColor || '#ff8a2b' });
        }
    }
    drawTitleMinibosses() {
        if (!this.titleMinibosses || !this.titleMinibosses.length) return;
        const ctx = this.ctx;
        ctx.save();
        for (const b of this.titleBullets) {                       // bullets first, behind the creatures
            const fade = Math.max(0, 1 - b.life / b.maxLife);
            ctx.globalAlpha = 0.45 + 0.5 * fade;
            ctx.fillStyle = b.color; ctx.shadowColor = b.color; ctx.shadowBlur = 10;
            ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
        for (const e of this.titleMinibosses) {                    // drawn in SCREEN space via their normal renderer
            try { e.draw(ctx, this.assets, this.era || ERA_DATA[0], this); } catch (err) { }
        }
    }
    // ============================ THE BEAST, COURT & LORE LIBRARY ============================
    // A TIE-Fighter-style rotating-exhibit chamber reached by pressing L on the Library splash in attract. Three shelves
    // (BEASTS, COURT, LORE) browsed as a rolodex. BEAST and COURT exhibits use the REAL gameplay graphics one-for-one:
    // beasts are constructed as actual Enemy instances (built exactly as the spawner builds them) and rendered by
    // Enemy.draw; the court are the real era ruler PORTRAIT assets (plus their consorts). LORE entries are rune-medallions.
    _strHash(s) { let h = 5381; s = String(s || ''); for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return Math.abs(h); }
    _titleCase(s) { return String(s || '').replace(/\b([a-z])/g, (m, c) => c.toUpperCase()); }
    _roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r); ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath(); }
    _buildLibraryCatalog() {
        if (this._libCatalog) return this._libCatalog;
        const peril = d => d >= 12 ? 'Grave' : d >= 8 ? 'High' : d >= 5 ? 'Moderate' : 'Slight';
        const behaviourLine = b => ({
            crawl: 'creeps along floors and skirting, nosing for crumbs and trouble',
            flutter: 'flutters in soft erratic loops about the lamps and rafters',
            dive: 'wheels up high, folds its wings, and drops upon the unwary',
            drift: 'drifts the open air on idle currents, watchful and unhurried',
            swoop: 'circles, then stoops in a sudden raking dive',
            hover: 'holds an uncanny hover, fixing its quarry before it strikes'
        }[b] || 'goes about its small malevolent business');
        const beasts = [];
        // 1) CASUAL VERMIN
        for (const e of CASUAL_ENEMIES) {
            const deadly = e.kind === 'deadly';
            beasts.push({
                name: e.name, klass: deadly ? 'Vermin, deadly' : 'Vermin, common', behaviour: e.behavior, peril: peril(e.dmg),
                habitat: e.fly ? 'belfries, rafters and the open air' : 'cellars, crypt-ways and the wainscot',
                spec: { name: e.name, cell: e.cell, behavior: e.behavior, tint: e.tint, kind: e.kind, scale: 1, fly: e.fly },
                body: 'A ' + (deadly ? 'genuinely dangerous' : 'lowly') + ' denizen of the estate that ' + behaviourLine(e.behavior) + '. ' + (deadly ? 'Madame marks it in red ink; its bite carries more than mere impertinence.' : 'More nuisance than menace - though a Familiar with a Need to deliver cannot be casual about anything with teeth.')
            });
        }
        // 2) SIGNATURE GUARDIANS (the eight)
        const guardian = (p, realm, tint) => beasts.push({
            name: p.name, klass: 'Signature Guardian', behaviour: p.move, peril: 'Grave', habitat: realm,
            spec: { name: p.name, cell: 7, behavior: 'signatureBoss', tint, kind: 'mythic', scale: 1.12, bossKind: p.kind, telegraph: p.tel },
            body: 'One of the eight great wardens of the house, and no common vermin. ' + (p.awaken || '') + '  It moves by ' + p.move + ' and looses its wrath in a ' + p.pattern + ' pattern. By day it wears a luminous disguise among the lesser bands; swat that often enough and it will remember, and recite the slight, when at last it wakes to its true size.'
        });
        BOSS_PERSONAS_DEEP.forEach(p => guardian(p, 'the cellars, ossuaries and buried dark', '#5a3a2a'));
        BOSS_PERSONAS_SKY.forEach(p => guardian(p, 'the spires, gables and high cold air', '#6a7a9a'));
        // 3) MINIBOSSES & EXOTIC BEASTS - built the way the spawner builds them, so the exhibit is the gameplay graphic
        const dragTints = ['#ff8a3a', '#9fd0ff', '#caa24a', '#ff5a5a'];
        (MINIBOSS_DECK.evilDeep || []).forEach(nm => beasts.push({
            name: nm, klass: 'Miniboss, deep horror', behaviour: 'drift', peril: 'High', habitat: 'the crypt band and den-galleries of the deep',
            spec: { name: nm, cell: 8, behavior: 'drift', tint: '#3f6a55', kind: 'deadly', scale: 1.25 },
            body: 'A subterranean den-guardian of the crypt band. The house keeps no record of it above stairs; it lairs in the wet dark and resents the light a Familiar carries.'
        }));
        (MIDBEAST_DECK.deep || []).forEach(o => beasts.push({
            name: o.name, klass: 'Lesser exotic horror', behaviour: 'drift', peril: 'High', habitat: 'the jewelled strata of the exotic deep',
            spec: { name: o.name, cell: 8, behavior: 'drift', tint: '#6a8a5a', kind: 'deadly', scale: 1.15, beastArchetype: o.arch },
            body: 'A lesser horror of the exotic deep - smaller kin to the great den-guardians - lairing on the suspended rock far below the cellars.'
        }));
        (HEIGHT_MINIBOSS_DECK.dragon || []).forEach((nm, i) => beasts.push({
            name: nm, klass: 'Miniboss, great dragon', behaviour: 'swoop', peril: 'Grave', habitat: 'the ascending bands of the exotic height',
            spec: { name: nm, cell: 4, behavior: 'swoop', tint: dragTints[i % dragTints.length], kind: 'mythic', scale: 1.6, dragonSprite: true, beastArchetype: exoticArchetypeFor(nm) || 'wyrm' },
            body: 'A great dragon of the high firmament, climbing the ascending bands on slow enormous wings, its breath a raking cone of fire. The grandest terror a Familiar is likely to provoke.'
        }));
        (HEIGHT_MINIBOSS_DECK.planar || []).forEach(nm => beasts.push({
            name: nm, klass: 'Miniboss, planar power', behaviour: 'hover', peril: 'Grave', habitat: 'the thin bright air below the false firmament',
            spec: { name: nm, cell: 6, behavior: 'hover', tint: '#d8b6ff', kind: 'mythic', scale: 1.4, beastArchetype: exoticArchetypeFor(nm) || 'throne' },
            body: 'A power of the upper air, more diagram than beast - one of the alignment-wheel\'s lesser thrones, watchers and elementals, glimpsed where the firmament thins.'
        }));
        (MIDBEAST_DECK.sky || []).forEach(o => beasts.push({
            name: o.name, klass: 'Lesser exotic power', behaviour: 'hover', peril: 'High', habitat: 'the high reaches of the exotic height',
            spec: { name: o.name, cell: 6, behavior: 'hover', tint: '#bcd0ff', kind: 'mythic', scale: 1.2, beastArchetype: o.arch },
            body: 'A lesser power of the exotic height - smaller kin to the great planar terrors - drifting the thin bright air far above the spires.'
        }));
        // 4) ALLIED MINIBOSSES (officers and visiting champions who fight FOR the house)
        (MINIBOSS_DECK.goodOfficer || []).forEach(nm => beasts.push({
            name: nm, klass: 'Allied officer', behaviour: 'flutter', peril: 'Slight', habitat: 'the hall and gate of the house',
            spec: { name: nm, cell: 13, behavior: 'flutter', tint: '#9aa6c4', kind: 'benign', scale: 1.0 },
            body: 'A sworn officer of the house, allied to the cat\'s cause - it holds the hall, keeps the gate, and lends its blade to the defence against the siege.'
        }));
        (MINIBOSS_DECK.goodVisitor || []).forEach(nm => beasts.push({
            name: nm, klass: 'Allied visitor', behaviour: 'flutter', peril: 'Slight', habitat: 'the roads and halls, in season',
            spec: { name: nm, cell: 13, behavior: 'flutter', tint: '#a6b0c8', kind: 'benign', scale: 1.0 },
            body: 'A visiting champion - guest of the house and ally of convenience - lending its strength to the muster when the era turns to war.'
        }));
        // ---- COURT: the lords and ladies (real era portraits) + their consorts (the gameplay presence figure) ----
        const court = [];
        (typeof ERA_DATA !== 'undefined' ? ERA_DATA : []).forEach(era => {
            court.push({
                name: era.ruler, court: true, portrait: era.portraitAsset, accent: era.accent, role: era.role, estate: era.estate,
                body: (era.role || 'Of the House') + ', of ' + era.estate + '. This is the master a Familiar serves through the age - issuing the Needs you carry, seizing the cat in moments of possession to march it to ruinous errands, and presiding over the siege that closes the era. Serve faithfully and the house prospers; turn fickle and it falls.'
            });
            court.push({
                name: 'The Consort of ' + era.estate, court: true, accent: era.accent, role: 'Consort of the House', estate: era.estate,
                body: 'The consort of ' + era.estate + ', spouse to its ruler and a fixture of the household\'s quieter business. Less given to seizing the Familiar than the ruler, but no less a presence at the great occasions of the house - the audience, the banquet, the siege.'
            });
        });
        // ---- LORE / CONCEPTS (authored ASCII; spell text pulled live from MAGIC_SPELLS) ----
        const lore = [
            { title: 'The Familiar and the Bargain', emblem: 'cat', color: '#ffd36e',
              body: 'You are the house cat, and something older than the house has made you an offer. By an old bargain a Familiar may serve the great families of an age - Medieval, Tudor, Enlightenment, Victorian - carrying their small Needs from room to room and age to age. Serve faithfully and doors open; turn fickle and the house turns with you. Either way the cat endures; it is the masters who come and go.' },
            { title: 'Loyalty and Betrayal', emblem: 'scales', color: '#e8d9b8',
              body: 'Every errand run and every Need delivered shifts the great balance the house keeps upon you. Loyalty buys trust, open routes, and the goodwill of lords and ladies; betrayal buys other, sharper freedoms. The balance never forgets, and at each age\'s end the reckoning comes due in the form of a siege.' },
            { title: 'House Service, Mundane and Arcane', emblem: 'service', color: '#cbb88a',
              body: 'Service to the house comes in two ledgers. The Mundane ledger is errands, fetching, and the patient courtesies of a working Familiar. The Arcane ledger is the other work - wards, sigils, and the five essences - that Madame would rather the Vicar did not hear about. A Familiar is judged, in the end, on both.' },
            { title: 'The Five Arcane Arts', emblem: 'spell', color: '#ffe9a8',
              body: 'The house keeps five essences: four of the sublunary world and a fifth from above it. They are cast at need and paid for in the slow regenerating fire a Familiar carries. The fifth, Quintessence, is written in no primer in the house - it is found, not taught, and only by those who climb past the false firmament to where it can be coaxed down.' }
        ];
        for (const s of MAGIC_SPELLS) lore.push({ title: s.label, emblem: 'spell', color: s.color, body: (s.hidden ? '(A hidden art, found only by discovery.)  ' : '') + (s.description || '') + '   --   ' + (s.tradition || '') + '.' });
        lore.push(
            { title: 'The Relics of the House', emblem: 'relic', color: '#d6be8c',
              body: 'Ten heirlooms wait in the house\'s hidden places, each a small permanent grace to the Familiar who finds it - surer footing, a longer reach, a kinder mana, a charmed claw. Two are said to come from beyond the charted world and persist where lesser things are lost. They are not bought; they are discovered, usually behind something that had to be broken first.' },
            { title: 'The Charted Realms', emblem: 'realm', color: '#9fc6e8',
              body: 'Above the ground floor lie the ordinary heights - spires, gables, and rooftops in the cold open air. Below lie the crypt and cellars, damp and patient. Between them sits the house itself, and beyond its walls the grounds and the long coach road. This much is honestly mapped; press Tab in play to study the lie of the land.' },
            { title: 'The Exotic Deeps and Heights', emblem: 'realm', color: '#74ff9d',
              body: 'Past the charted world the house keeps places it does not advertise. The exotic deep falls far below the cellars into riotous, jewelled strata where great beasts lair upon suspended rock; the exotic height climbs far above the spires into thin bright air. Their very geology changes band by band as you travel, and so do their tenants.' },
            { title: 'The False Firmament and the False Bottom', emblem: 'false', color: '#ff2bd6',
              body: 'There is a deep below the deep and a height above the height, and neither is quite real. The false bottom seethes in deranged magenta and violet, all wrong geometry and crawling lightning. The false firmament burns gold and iridescent overhead. Cross far enough in either direction and the house quietly stops pretending to be a house.' },
            { title: 'The Great Wheel', emblem: 'wheel', color: '#ffe39a',
              body: 'Above the false firmament turns an old diagram the schoolmen would recognise: a great wheel of nine planes set like spokes about a still centre, each an alignment of the world\'s moral weather. A Familiar will not walk it, but it may glimpse the wheel turning on the very roof of everything - and, if bold, pocket a sigil from its rim.' },
            { title: 'The Guardians and their Grudges', emblem: 'grudge', color: '#ff8bf0',
              body: 'Eight great wardens keep the high and low reaches, and each leads a quiet double life as a luminous nuisance among the lesser bands. Swat that disguise often enough and the warden remembers the slight precisely. When at last it wakes to its full size, it will recite your offences by name before it tries, with great ceremony, to settle them.' },
            { title: 'The Lynwood Chronicle', emblem: 'chronicle', color: '#e8d9b8',
              body: 'The house keeps a record older than its ledgers, in which a Familiar\'s journeys across the ages are set down. To read it is to see how faithfully - or how fickly - the cat has served, and to be reminded that the next age is always already waiting, patient, for its turn at the door.' }
        );
        // ---- GUESTS: the named callers who bring Needs (real graphics via the visitor cells) + the ambient guest-list of each age ----
        const guests = [];
        const visitorBlurb = {
            'the Pale Clerk': 'A bloodless functionary who arrives to audit the house and leaves a Need in the ledger; civility itself, and twice as cold.',
            'the Hedge Witch': 'A wayside conjurer of small reliable charms, on calling terms with the house and never quite trusted by the Vicar.',
            'Prior Ash-Bell': 'A grey churchman whose bell is heard before he is seen, come to remind the house of debts both spiritual and otherwise.',
            'Black Shuck-in-Waiting': 'A great dark hound that keeps the manner of a courtier, padding the halls as though it held an appointment, which it does.',
            'Sir Squint of the Sealed Letter': 'A peering messenger forever bearing a letter he must not open, and a Need he is only too glad to hand off.',
            'Madam Nettlebone': 'A sharp dowager of the district who calls to be flattered and to flatter no one, trailing errands behind her like a hem.',
            'Old Hob of the Milepost': 'A roadside spirit who knows every distance and every shortcut, and asks small services of any cat going his way.',
            'Brother Barleygrim': 'A round and convivial almoner, generous with ale and with tasks, who treats the Familiar as a colleague in good works.',
            'Mistress Drizzlequill': 'A perpetually damp scrivener taking down the doings of the house, and glad to send a cat off on the strength of a footnote.'
        };
        Object.keys(typeof VISITOR_CELLS !== 'undefined' ? VISITOR_CELLS : {}).forEach(nm => guests.push({
            guest: true, name: nm, klass: 'Named caller upon the house', habitat: 'the audience and the corridor, by appointment and otherwise',
            spec: { name: nm, cell: VISITOR_CELLS[nm], behavior: 'flutter', tint: '#c9b8ea', kind: 'benign', scale: 1.0 },
            body: (visitorBlurb[nm] || ('A recurring caller upon the house. ' + nm + ' arrives bearing a Need for the Familiar to carry.')) + ' Such callers are the source of the errands a working cat runs, and of the small judgements passed on how promptly each is done.'
        }));
        const eraGuestName = ['the Medieval age (1485)', 'the Tudor age', 'the Enlightenment (1764)', 'the Victorian age'];
        const eraGuestTint = ['#b33a55', '#d49b38', '#7bc6e8', '#6aa0ff'];
        (typeof GUEST_NAMES !== 'undefined' ? GUEST_NAMES : []).forEach((arr, ei) => arr.forEach(g => {
            const h = this._strHash(g), fig = { color: eraGuestTint[ei] || '#cbb88a', legs: 2 };
            if (h % 3 === 0) fig.hood = 1; else if (h % 3 === 1) fig.cape = 1;
            if (h % 4 === 0) fig.banner = 1;
            guests.push({
                guest: true, name: g, fig, klass: 'Guest of ' + eraGuestName[ei], habitat: 'the hall and the banquet, in season',
                body: 'One of the company that fills the house in ' + eraGuestName[ei] + ': ' + g + '. Such guests are the weather of the great occasions, to be flattered, watched, and now and then carried a Need on behalf of the master.'
            });
        }));
        // ---- ITEMS: the heirloom relics, the claw-shot graces, and the common pickups (each a distinct procedural glyph) ----
        const items = [];
        const relicInfo = [
            ['Rafter Rosary', '#e8d6a0', 'rosary', 'A loop of worn beads that lengthens the cat stretch, so higher rafters and the smugger balconies come within reach.'],
            ['Grave Boots', '#9ab0c0', 'boots', 'Cold boots out of a forgotten interment that steady the footing on treacherous deep-stone and slick rooftop alike.'],
            ['Parlor Hex', '#c889ff', 'hex', 'A genteel drawing-room curse that adds a generous span to the reach of the claw.'],
            ['Mirror Collar', '#bfe6ff', 'collar', 'A looking-glass collar that turns a part of every blow aside, so the cat takes less than its due of harm.'],
            ['Moon Paw', '#bfd0ff', 'moonPaw', 'A paw blessed under a full moon that makes the arcane essences cheaper to spend.'],
            ['Root Whisker', '#9ad79a', 'rootWhisker', 'A whisker grown long and woody as a root, lending the claw-shot an extra measure of bite.'],
            ['Clockwork Tail', '#e8c87a', 'gear', 'A wound brass tail that keeps the balance true through the most ungainly leap.'],
            ['Ash Bell', '#d8d0c0', 'bell', 'A small grey bell whose toll reaches a further span than any honest paw.'],
            ['Abyss Crown', '#ff2bd6', 'crown', 'A crown out of the false bottom that adds two measures of shot bite, and PERSISTS through every age once found.'],
            ['Empyrean Sigil', '#ffe39a', 'sigil', 'A sigil coaxed down from the great wheel above the false firmament: one more measure of shot bite, and it too PERSISTS across the ages.']
        ];
        relicInfo.forEach(r => items.push({ item: true, name: r[0], color: r[1], glyph: r[2], klass: 'Heirloom relic', habitat: 'hidden places, most often behind something that had to be broken first', body: r[3] }));
        (typeof SHOT_POWERUPS !== 'undefined' ? SHOT_POWERUPS : []).forEach(pw => items.push({
            item: true, name: 'Claw-Grace: ' + this._titleCase(pw.id), color: pw.color, glyph: 'letter', letter: pw.glyph,
            klass: 'A grace upon the claw-shot', habitat: 'felled foes and broken fixtures',
            body: pw.label + '. A passing grace upon the claw-shot, gathered in the field and spent in the having.'
        }));
        items.push({ item: true, name: 'House Key', color: '#ffd76a', glyph: 'key', klass: 'Pickup', habitat: 'the reward of a cleared room or a forced lock', body: 'A plain iron key. The doors and gates of the house answer to it; carry one to pass where the house would rather you did not.' });
        items.push({ item: true, name: 'Heart Tonic', color: '#ff6a8a', glyph: 'heart', klass: 'Pickup', habitat: 'the spoils of the bold', body: 'A restorative the house leaves for its hard-pressed Familiar, mending a measure of the harm a working cat accrues.' });
        this._libCatalog = { beasts, court, guests, items, lore };
        return this._libCatalog;
    }
    enterLibrary() {
        this._buildLibraryCatalog(); this._libEnsureSeen(); this._libSaveSeen();
        if (!this._lib) this._lib = { section: 0, idx: [0, 0, 0, 0, 0], scroll: 0, t: 0, spin: 0 };
        while (this._lib.idx.length < 5) this._lib.idx.push(0);
        if (this._lib.section > 4) this._lib.section = 0;
        this._lib.t = 0; this._lib.scroll = 0;
        this.previousGameMode = GAME_MODE.ATTRACT;
        this.gameMode = GAME_MODE.LIBRARY;
        this.playSfx('uiSelect', 0.7);
    }
    _libSection() { const c = this._buildLibraryCatalog(); return [c.beasts, c.court, c.guests, c.items, c.lore][this._lib.section] || c.beasts; }
    _libEnsureSeen() {
        if (this._libSeen) return;
        let arr = [];
        try { arr = JSON.parse(localStorage.getItem('ffxLibrarySeenV1') || '[]'); if (!Array.isArray(arr)) arr = []; } catch (e) { arr = []; }
        this._libSeen = new Set(arr); this._libSeenDirty = false;
        const c = this._buildLibraryCatalog(), g = new Set();
        for (const b of c.beasts) g.add(b.name);
        for (const it of c.items) if (it.glyph !== 'letter') g.add(it.name);   // relics + key + heart are the collectible (gated) items; the claw-graces always show
        this._libGateNames = g;
    }
    _libMarkSeen(name) {   // record an entry as encountered (cheap; only persists on a checkpoint via _libSaveSeen)
        if (!name) return;
        this._libEnsureSeen();
        if (this._libSeen.has(name) || !this._libGateNames.has(name)) return;
        this._libSeen.add(name); this._libSeenDirty = true;
    }
    _libSaveSeen() { if (!this._libSeen || !this._libSeenDirty) return; try { localStorage.setItem('ffxLibrarySeenV1', JSON.stringify([...this._libSeen])); this._libSeenDirty = false; } catch (e) {} }
    _libGated(entry) { this._libEnsureSeen(); return this._libGateNames.has((entry && entry.name) || ''); }
    _libIsSeen(entry) { return !this._libGated(entry) || this._libSeen.has(entry.name); }
    _libResetSeen() {
        // DEL in the Library wipes the bestiary back to all-unrecorded (mirrors DEL on the high-scores splash). The
        // gate-name set is kept; only the encountered set is cleared, and the empty set is persisted at once so the
        // wipe survives the run. On returning to play, on-screen foes and fresh pickups begin recording it anew.
        this._libEnsureSeen();
        this._libSeen = new Set(); this._libSeenDirty = false;
        try { localStorage.setItem('ffxLibrarySeenV1', JSON.stringify([])); } catch (e) {}
        this.playSfx('uiDeny', 0.7);
        this.flashMessage('The compendium is wiped \u2014 every beast and treasure is returned to unrecorded.');
    }
    _libRevealAll() {
        // Debug companion to DEL (the opposite of the reset): record EVERY gated entry at once, revealing the whole
        // bestiary + treasury. A debugging aid - documented ONLY on the Command Reference page, never advertised on
        // the Library page itself.
        this._libEnsureSeen();
        this._libSeen = new Set(this._libGateNames);
        this._libSeenDirty = true; this._libSaveSeen();
        this.playSfx('uiSelect', 0.7);
        this.flashMessage('The compendium is revealed \u2014 every beast and treasure recorded at once.');
    }
    handleLibraryKey(code) {
        const L = this._lib; if (!L) return;
        const n = this._libSection().length;
        if (code === 'KeyL' || code === 'Escape') { this.gameMode = GAME_MODE.ATTRACT; this.attractPageIndex = Math.max(0, ATTRACT_PAGES.indexOf('library')); this.attractTimer = 0; this.playSfx('uiDeny', 0.45); return; }
        if (code === 'Delete') { this._libResetSeen(); return; }
        if (code === 'KeyR') { this._libRevealAll(); return; }   // hidden debug reveal (documented on the Command Reference page only)
        if (code === 'ArrowLeft' || code === 'KeyA') { L.section = (L.section + 4) % 5; L.scroll = 0; this.playSfx('uiSelect', 0.55); return; }
        if (code === 'ArrowRight' || code === 'KeyD' || code === 'Tab') { L.section = (L.section + 1) % 5; L.scroll = 0; this.playSfx('uiSelect', 0.55); return; }
        if (code === 'ArrowUp' || code === 'KeyW') { L.idx[L.section] = (L.idx[L.section] - 1 + n) % n; L.scroll = 0; this.playSfx('uiSelect', 0.4); return; }
        if (code === 'ArrowDown' || code === 'KeyS') { L.idx[L.section] = (L.idx[L.section] + 1) % n; L.scroll = 0; this.playSfx('uiSelect', 0.4); return; }
        if (code === 'Space' || code === 'PageDown') { L.scroll += 200; return; }
        if (code === 'PageUp' || code === 'Backspace') { L.scroll = Math.max(0, L.scroll - 200); return; }
    }
    _libWrap(ctx, text, maxW) {
        const words = String(text || '').split(/\s+/); const lines = []; let line = '';
        for (const w of words) { const tryLine = line ? line + ' ' + w : w; if (ctx.measureText(tryLine).width > maxW && line) { lines.push(line); line = w; } else line = tryLine; }
        if (line) lines.push(line); return lines;
    }
    _libMakeEnemy(spec) {
        const e = new Enemy(0, 0, spec.name || 'thing', spec.behavior || 'crawl', 12, spec.cell == null ? 0 : spec.cell, { scale: spec.scale || 1, tint: spec.tint, kind: spec.kind || 'horror' });
        e.name = '';                 // the article carries the name; suppress the in-world label
        e.miniboss = false;          // suppress the gameplay HP bar
        e.facing = 1; e.x = 0; e.y = 0;
        if (spec.fly) e.flying = true;
        if (spec.beastArchetype) { e.beastArchetype = spec.beastArchetype; if (this.styleBeast) this.styleBeast(e); }
        if (spec.dragonSprite) e.dragonSprite = true;
        if (spec.bossKind) { e.behavior = 'signatureBoss'; e.bossKind = spec.bossKind; e.telegraph = spec.telegraph || '#ffe39a'; }
        return e;
    }
    _libDrawRealEnemy(ctx, entry, R, t) {
        if (entry._ent === undefined) { try { entry._ent = this._libMakeEnemy(entry.spec); } catch (e) { entry._ent = null; } }
        const e = entry._ent;
        if (!e) { this._exhibitFigure(ctx, this._specFor(entry), R, t); return; }
        e.timer = t; e.gaitPhase = t * 4; e.facing = 1; e.x = 0; e.y = 0; e.hurtTimer = 0; e.dead = false;
        e.moveSpeed = 0; e.attackPulse = 0; e.meleeSwing = 0; e.windPulse = 0; e.wakePulse = 0;
        const base = Math.max(e.width || 150, e.height || 200);
        const pathMul = e.dragonSprite ? 2.15 : e.beastArchetype ? 2.0 : (e.crawlVariant ? 1.2 : 1.08);
        const fit = (R * 1.8) / (base * pathMul);   // size by the creature's true render extent (dragons draw 2.1x wide)
        ctx.save(); ctx.scale(fit, fit);
        const _a = (this.assets && this.assets['enemies-relief']) ? Object.assign({}, this.assets, { enemies: this.assets['enemies-relief'] }) : (this.assets || {});
        try { e.draw(ctx, _a); } catch (err) { ctx.restore(); this._exhibitFigure(ctx, this._specFor(entry), R, t); return; }
        ctx.restore();
    }
    _libDrawCourt(ctx, entry, R, t) {
        const accent = entry.accent || '#ffd36e';
        const img = entry.portrait && this.assets ? (this.assets[entry.portrait + '-relief'] || this.assets[entry.portrait]) : null;
        const aura = ctx.createRadialGradient(0, 0, R * 0.2, 0, 0, R * 1.6);
        aura.addColorStop(0, accent + '55'); aura.addColorStop(0.6, accent + '18'); aura.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = aura; ctx.beginPath(); ctx.arc(0, 0, R * 1.6, 0, Math.PI * 2); ctx.fill();
        if (img && img.width) {
            const w = R * 1.5, h = R * 1.9;
            ctx.drawImage(img, -w / 2, -h / 2, w, h);
            ctx.strokeStyle = accent; ctx.lineWidth = 3; ctx.strokeRect(-w / 2, -h / 2, w, h);
            return;
        }
        // portrait-less consort: the gameplay presence figure - a robed silhouette in the era accent with a hat glint
        const bob = Math.sin(t * 1.2) * R * 0.03; ctx.save(); ctx.translate(0, bob);
        ctx.fillStyle = accent; ctx.globalAlpha = 0.92;
        ctx.beginPath(); ctx.moveTo(-R * 0.36, R * 0.92); ctx.quadraticCurveTo(-R * 0.42, -R * 0.2, 0, -R * 0.46); ctx.quadraticCurveTo(R * 0.42, -R * 0.2, R * 0.36, R * 0.92); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 1; ctx.beginPath(); ctx.ellipse(0, -R * 0.62, R * 0.18, R * 0.21, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f3dfbd'; ctx.globalAlpha = 0.85; ctx.fillRect(-R * 0.15, -R * 0.86, R * 0.3, R * 0.06); ctx.globalAlpha = 1;
        ctx.restore();
    }
    _specFor(entry) {
        const c = (entry.spec && entry.spec.tint) || entry.tint || '#b9a888';
        const k = entry.spec && entry.spec.bossKind;
        if (k) { const m = { gargoyle: { wings: 'bat', horns: 1, legs: 2, bulk: 1.1, bigHead: 1 }, herald: { banner: 1, legs: 2 }, mesmer: { hood: 1, spiral: 1 }, spectre: { wisp: 1 }, marquis: { cape: 1, legs: 2, bulk: 1.1 }, reliquarian: { legs: 2, bulk: 1.05, bigHead: 1 }, anatomist: { blade: 1, legs: 2 }, baron: { bulk: 1.6, legs: 2 } }; return Object.assign({ color: c }, m[k] || {}); }
        const p = { color: c }, fly = entry.spec && entry.spec.fly;
        if (fly) { p.wings = 'moth'; p.bigHead = 1; } else { p.legs = 4; p.tail = 1; }
        return p;
    }
    _exhibitFigure(ctx, s, R, t) {
        const col = s.color || '#b9a888', bob = Math.sin(t * 1.6) * R * 0.04;
        ctx.save(); ctx.translate(0, bob); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        if (s.wings) {
            const flap = Math.sin(t * (s.wings === 'moth' ? 5 : 2.2)) * 0.5 + 0.5, span = R * (s.wings === 'bat' ? 1.25 : 1.0), lift = R * (0.2 + flap * 0.34);
            ctx.fillStyle = col; ctx.globalAlpha = 0.85;
            for (const dir of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, -R * 0.1); if (s.wings === 'bat') { ctx.quadraticCurveTo(dir * span * 0.6, -lift, dir * span, -R * 0.05); ctx.lineTo(dir * span * 0.86, R * 0.05); ctx.lineTo(dir * span * 0.62, R * 0.16); ctx.lineTo(dir * span * 0.4, R * 0.04); ctx.lineTo(dir * span * 0.2, R * 0.2); } else { ctx.quadraticCurveTo(dir * span * 0.7, -lift, dir * span * 0.9, 0); ctx.quadraticCurveTo(dir * span * 0.6, R * 0.5, 0, R * 0.18); } ctx.closePath(); ctx.fill(); }
            ctx.globalAlpha = 1;
        }
        const bulk = s.bulk || 1, bw = R * 0.46 * bulk, hr = R * (s.bigHead ? 0.34 : 0.26);
        ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, R * 0.08, bw, R * 0.72, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(0, -R * 0.62, hr, hr * 1.05, 0, 0, Math.PI * 2); ctx.fill();
        if (s.hood) { ctx.beginPath(); ctx.moveTo(-hr * 1.3, -R * 0.5); ctx.quadraticCurveTo(0, -R * 1.15, hr * 1.3, -R * 0.5); ctx.quadraticCurveTo(0, -R * 0.62, -hr * 1.3, -R * 0.5); ctx.closePath(); ctx.fill(); }
        if (s.horns) { ctx.beginPath(); for (const dir of [-1, 1]) { ctx.moveTo(dir * hr * 0.5, -R * 0.78); ctx.lineTo(dir * hr * 1.1, -R * 1.08); ctx.lineTo(dir * hr * 0.2, -R * 0.82); } ctx.closePath(); ctx.fill(); }
        if (s.cape) { ctx.globalAlpha = 0.78; ctx.beginPath(); ctx.moveTo(-bw, -R * 0.2); ctx.quadraticCurveTo(-R * 0.72, R * 0.8, 0, R * 0.85); ctx.quadraticCurveTo(R * 0.72, R * 0.8, bw, -R * 0.2); ctx.quadraticCurveTo(0, R * 0.1, -bw, -R * 0.2); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1; }
        if (s.legs) { ctx.lineWidth = R * 0.1; ctx.strokeStyle = col; ctx.beginPath(); const lc = s.legs; for (let i = 0; i < lc; i++) { const lx = (-(lc - 1) / 2 + i) * R * 0.24; ctx.moveTo(lx, R * 0.7); ctx.lineTo(lx + Math.sin(t * 3 + i) * R * 0.05, R * 1.0); } ctx.stroke(); }
        if (s.tail) { ctx.lineWidth = R * 0.12; ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(R * 0.3, R * 0.5); ctx.quadraticCurveTo(R * 0.92, R * 0.42 + Math.sin(t * 2) * R * 0.1, R * 0.82, 0); ctx.stroke(); }
        if (s.banner) { ctx.fillStyle = col; ctx.fillRect(R * 0.42, -R * 0.95, R * 0.14, R * 1.4); ctx.globalAlpha = 0.7; ctx.fillRect(R * 0.56, -R * 0.92, R * 0.5, R * 0.5); ctx.globalAlpha = 1; }
        if (s.blade) { ctx.strokeStyle = col; ctx.lineWidth = R * 0.06; ctx.beginPath(); ctx.moveTo(R * 0.3, R * 0.1); ctx.lineTo(R * 0.98, -R * 0.42); ctx.stroke(); }
        if (s.spiral) { ctx.strokeStyle = col; ctx.lineWidth = R * 0.05; ctx.beginPath(); for (let i = 0; i < 40; i++) { const a = i * 0.5 + t * 1.5, rr = i * R * 0.012, xx = Math.cos(a) * rr, yy = -R * 0.62 + Math.sin(a) * rr; if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy); } ctx.stroke(); }
        if (s.wisp) { ctx.globalAlpha = 0.85; ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, -R * 0.4, R * 0.3, R * 0.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
        ctx.restore();
    }
    _libEmblem(ctx, entry, R, t) {
        const col = entry.color || '#ffd36e', spokes = 3 + (this._strHash(entry.title) % 7);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = col; ctx.lineCap = 'round';
        const glow = (w, a) => { ctx.globalAlpha = a * 0.3; ctx.lineWidth = w * 3; ctx.stroke(); ctx.globalAlpha = a; ctx.lineWidth = w; ctx.stroke(); };
        ctx.beginPath(); ctx.arc(0, 0, R * 0.82, 0, Math.PI * 2); ctx.moveTo(R * 0.52, 0); ctx.arc(0, 0, R * 0.52, 0, Math.PI * 2); glow(2, 0.7);
        ctx.beginPath(); for (let i = 0; i < spokes; i++) { const a = t * 0.4 + i * Math.PI * 2 / spokes; ctx.moveTo(Math.cos(a) * R * 0.52, Math.sin(a) * R * 0.52); ctx.lineTo(Math.cos(a) * R * 0.82, Math.sin(a) * R * 0.82); } glow(2, 0.7);
        ctx.beginPath(); for (let i = 0; i < 5; i++) { const a = -t * 0.6 + i * Math.PI * 2 / 5, a2 = -t * 0.6 + ((i + 2) % 5) * Math.PI * 2 / 5; ctx.moveTo(Math.cos(a) * R * 0.3, Math.sin(a) * R * 0.3); ctx.lineTo(Math.cos(a2) * R * 0.3, Math.sin(a2) * R * 0.3); } glow(1.6, 0.7);
        ctx.restore();
    }
    _libFrontTexture(entry) {
        // Render the exhibit FRONT-FACING once into an offscreen canvas (the "skin"), then read its silhouette so the
        // wafer can be extruded + bevelled along the real perimeter. Cached per entry; the rotation reuses the skin.
        if (entry._tex !== undefined) return entry._tex;
        entry._tex = null;
        try {
            if (typeof document === 'undefined' || !document.createElement) return null;
            const S = 320, cv = document.createElement('canvas'); cv.width = S; cv.height = S;
            const tctx = cv.getContext('2d'); if (!tctx) return null;
            const R = S * 0.40;
            tctx.save(); tctx.translate(S / 2, S / 2);
            if (entry.spec) this._libDrawRealEnemy(tctx, entry, R, 0.0001);
            else if (entry.court) this._libDrawCourt(tctx, entry, R, 0.0);
            else if (entry.item) this._libDrawItem(tctx, entry, R, 0.0);
            else if (entry.fig) this._exhibitFigure(tctx, entry.fig, R, 0.0);
            else if (entry.emblem) this._libEmblem(tctx, entry, R, 0.0);
            else this._exhibitFigure(tctx, this._specFor(entry), R, 0.0);
            tctx.restore();
            const bevel = this._libComputeBevel(tctx, S);
            entry._tex = { cv, S, R, bevel, bbox: (bevel && bevel.bbox) ? bevel.bbox : { minx: 0, miny: 0, maxx: S, maxy: S } };
        } catch (e) { entry._tex = null; }
        return entry._tex;
    }
    _libComputeBevel(tctx, S) {
        // READ the rendered graphic and derive a bevel from its PERIMETER: a chamfer distance-transform gives the
        // inner distance from the silhouette edge; its gradient is a cheap surface normal for faux bevel lighting,
        // and a flat dark copy of the silhouette becomes the extruded side material. This is the Pillow technique done
        // at runtime on the live skin (the offline tools/gen_relief.py bakes the same bevel for the real source art).
        let img;
        try { img = tctx.getImageData(0, 0, S, S); } catch (e) { return null; }
        const a = img.data, N = S * S, sil = new Uint8Array(N), INF = 1e6, dist = new Float32Array(N);
        let any = false, minx = S, miny = S, maxx = -1, maxy = -1;
        for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, o = a[i * 4 + 3] > 28 ? 1 : 0; sil[i] = o; dist[i] = o ? INF : 0; if (o) { any = true; if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y; } }
        if (!any) return null;
        for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x; if (!sil[i]) continue; let d = dist[i]; if (x > 0) d = Math.min(d, dist[i - 1] + 1); if (y > 0) d = Math.min(d, dist[i - S] + 1); if (x > 0 && y > 0) d = Math.min(d, dist[i - S - 1] + 1.414); if (x < S - 1 && y > 0) d = Math.min(d, dist[i - S + 1] + 1.414); dist[i] = d; }
        for (let y = S - 1; y >= 0; y--) for (let x = S - 1; x >= 0; x--) { const i = y * S + x; if (!sil[i]) continue; let d = dist[i]; if (x < S - 1) d = Math.min(d, dist[i + 1] + 1); if (y < S - 1) d = Math.min(d, dist[i + S] + 1); if (x < S - 1 && y < S - 1) d = Math.min(d, dist[i + S + 1] + 1.414); if (x > 0 && y < S - 1) d = Math.min(d, dist[i + S - 1] + 1.414); dist[i] = d; }
        const bevelCv = document.createElement('canvas'); bevelCv.width = S; bevelCv.height = S;
        const bctx = bevelCv.getContext('2d'), bimg = bctx.createImageData(S, S), bd = bimg.data, BEV = 11;
        for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
            const i = y * S + x, p = i * 4; if (!sil[i]) { bd[p + 3] = 0; continue; }
            const k = Math.min(1, dist[i] / BEV), edge = 1 - k;            // 1 at rim -> 0 inside
            const gx = (x < S - 1 ? dist[i + 1] : dist[i]) - (x > 0 ? dist[i - 1] : dist[i]);
            const gy = (y < S - 1 ? dist[i + S] : dist[i]) - (y > 0 ? dist[i - S] : dist[i]);
            const lit = Math.max(-1, Math.min(1, (-gx - gy) * 0.6));        // light from the upper-left
            const shade = lit * edge;
            const v = shade >= 0 ? 255 : 0;
            bd[p] = v; bd[p + 1] = v; bd[p + 2] = shade >= 0 ? 240 : 0; bd[p + 3] = Math.round(Math.min(1, Math.abs(shade)) * 165 * edge);
        }
        bctx.putImageData(bimg, 0, 0);
        const darkCv = document.createElement('canvas'); darkCv.width = S; darkCv.height = S;
        const dctx = darkCv.getContext('2d'), dimg = dctx.createImageData(S, S), dd = dimg.data;
        for (let i = 0, p = 0; i < N; i++, p += 4) if (sil[i]) { dd[p] = 13; dd[p + 1] = 11; dd[p + 2] = 18; dd[p + 3] = 255; }
        dctx.putImageData(dimg, 0, 0);
        return { bevelCv, darkCv, bbox: { minx, miny, maxx: maxx + 1, maxy: maxy + 1 } };
    }
    _libDrawExtruded(ctx, tex, cx, cy, R, t) {
        // Fit the creature's actual silhouette bounding-box to the plinth (so head + tail are NEVER clipped), then
        // rotate it as a bevelled WAFER: front face foreshortened by cos(yaw); the silhouette extruded into a slab of
        // profile-layers offset along sin(yaw)*depth; a perimeter bevel-relief catches the light.
        const S = tex.S, bb = tex.bbox || { minx: 0, miny: 0, maxx: S, maxy: S };
        const span = Math.max(bb.maxx - bb.minx, bb.maxy - bb.miny) || S;
        const drawScale = (2 * R * 0.92) / span;
        const bcx = (bb.minx + bb.maxx) / 2, bcy = (bb.miny + bb.maxy) / 2;
        const SW = S * drawScale, ox0 = -bcx * drawScale, oy0 = -bcy * drawScale;
        const yaw = t * 0.7, c = Math.cos(yaw), s = Math.sin(yaw);
        const sScale = (Math.abs(c) < 0.07 ? 0.07 : Math.abs(c)) * (c < 0 ? -1 : 1);
        const depth = R * 0.36, K = 10, dark = tex.bevel && tex.bevel.darkCv, bev = tex.bevel && tex.bevel.bevelCv;
        ctx.save(); ctx.translate(cx, cy);
        if (dark) {
            for (let k = K; k >= 1; k--) {
                const f = k / K, oxd = f * depth * s;
                ctx.save(); ctx.translate(oxd, 0); ctx.scale(sScale, 1); ctx.globalAlpha = 0.5 + 0.45 * (1 - f);
                ctx.drawImage(tex.bevel.darkCv, ox0, oy0, SW, SW); ctx.restore();
            }
        }
        ctx.save(); ctx.scale(sScale, 1);
        ctx.globalAlpha = c < 0 ? 0.8 : 1;
        ctx.drawImage(tex.cv, ox0, oy0, SW, SW);
        if (bev) { ctx.globalAlpha = 0.6 * (0.4 + 0.6 * Math.abs(s)); ctx.drawImage(tex.bevel.bevelCv, ox0, oy0, SW, SW); }
        ctx.restore();
        ctx.restore();
    }
    _libDrawItem(ctx, entry, R, t) {
        const col = entry.color || '#d6be8c', bob = Math.sin(t * 1.5) * R * 0.04, g = entry.glyph;
        ctx.save(); ctx.translate(0, bob);
        const aura = ctx.createRadialGradient(0, 0, R * 0.1, 0, 0, R * 1.25);
        aura.addColorStop(0, col + '44'); aura.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = aura; ctx.beginPath(); ctx.arc(0, 0, R * 1.25, 0, Math.PI * 2); ctx.fill();
        ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = R * 0.12;
        if (g === 'rosary') {
            ctx.lineWidth = R * 0.05; ctx.beginPath(); ctx.arc(0, -R * 0.12, R * 0.5, 0, Math.PI * 2); ctx.stroke();
            for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; ctx.beginPath(); ctx.arc(Math.cos(a) * R * 0.5, -R * 0.12 + Math.sin(a) * R * 0.5, R * 0.07, 0, Math.PI * 2); ctx.fill(); }
            ctx.lineWidth = R * 0.08; ctx.beginPath(); ctx.moveTo(0, R * 0.38); ctx.lineTo(0, R * 0.86); ctx.moveTo(-R * 0.14, R * 0.6); ctx.lineTo(R * 0.14, R * 0.6); ctx.stroke();
        } else if (g === 'boots') {
            for (const dx of [-1, 1]) { ctx.save(); ctx.scale(dx, 1); ctx.beginPath(); ctx.moveTo(R * 0.06, -R * 0.6); ctx.lineTo(R * 0.34, -R * 0.6); ctx.lineTo(R * 0.34, R * 0.4); ctx.lineTo(R * 0.72, R * 0.4); ctx.lineTo(R * 0.72, R * 0.72); ctx.lineTo(R * 0.06, R * 0.72); ctx.closePath(); ctx.fill(); ctx.restore(); }
        } else if (g === 'hex') {
            ctx.lineWidth = R * 0.07; for (const off of [0, Math.PI]) { ctx.beginPath(); for (let i = 0; i < 3; i++) { const a = off + i / 3 * Math.PI * 2 - Math.PI / 2, x = Math.cos(a) * R * 0.62, y = Math.sin(a) * R * 0.62; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.closePath(); ctx.stroke(); }
        } else if (g === 'collar') {
            ctx.lineWidth = R * 0.16; ctx.beginPath(); ctx.arc(0, -R * 0.04, R * 0.5, 0, Math.PI * 2); ctx.stroke();
            ctx.lineWidth = R * 0.04; ctx.beginPath(); ctx.moveTo(0, R * 0.46); ctx.lineTo(-R * 0.16, R * 0.78); ctx.lineTo(R * 0.16, R * 0.78); ctx.closePath(); ctx.fill();
        } else if (g === 'moonPaw') {
            ctx.beginPath(); ctx.arc(-R * 0.12, 0, R * 0.55, Math.PI * 0.35, Math.PI * 1.6); ctx.arc(-R * 0.3, 0, R * 0.5, Math.PI * 1.6, Math.PI * 0.35, true); ctx.closePath(); ctx.fill();
            ctx.beginPath(); ctx.arc(R * 0.36, R * 0.16, R * 0.18, 0, Math.PI * 2); ctx.fill(); for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(R * 0.18 + i * R * 0.18, -R * 0.16, R * 0.07, 0, Math.PI * 2); ctx.fill(); }
        } else if (g === 'rootWhisker') {
            ctx.lineWidth = R * 0.06; for (let k = -1; k <= 1; k += 2) for (let j = 0; j < 2; j++) { ctx.beginPath(); ctx.moveTo(0, R * 0.12); ctx.bezierCurveTo(R * 0.3 * k, -R * 0.1 - j * R * 0.2, R * 0.5 * k, R * 0.2, R * (0.8 - j * 0.3) * k, -R * (0.4 + j * 0.2)); ctx.stroke(); }
        } else if (g === 'gear') {
            ctx.lineWidth = R * 0.12; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.42, Math.sin(a) * R * 0.42); ctx.lineTo(Math.cos(a) * R * 0.64, Math.sin(a) * R * 0.64); ctx.stroke(); }
            ctx.lineWidth = R * 0.1; ctx.beginPath(); ctx.arc(0, 0, R * 0.42, 0, Math.PI * 2); ctx.stroke();
        } else if (g === 'bell') {
            ctx.beginPath(); ctx.moveTo(-R * 0.46, R * 0.4); ctx.quadraticCurveTo(-R * 0.4, -R * 0.5, 0, -R * 0.56); ctx.quadraticCurveTo(R * 0.4, -R * 0.5, R * 0.46, R * 0.4); ctx.closePath(); ctx.fill();
            ctx.beginPath(); ctx.arc(0, R * 0.52, R * 0.11, 0, Math.PI * 2); ctx.fill();
        } else if (g === 'crown') {
            ctx.beginPath(); ctx.moveTo(-R * 0.56, R * 0.32); ctx.lineTo(-R * 0.56, -R * 0.18); ctx.lineTo(-R * 0.26, R * 0.06); ctx.lineTo(0, -R * 0.46); ctx.lineTo(R * 0.26, R * 0.06); ctx.lineTo(R * 0.56, -R * 0.18); ctx.lineTo(R * 0.56, R * 0.32); ctx.closePath(); ctx.fill();
        } else if (g === 'sigil') {
            ctx.lineWidth = R * 0.05; ctx.beginPath(); ctx.arc(0, 0, R * 0.55, 0, Math.PI * 2); ctx.stroke();
            for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.2, Math.sin(a) * R * 0.2); ctx.lineTo(Math.cos(a) * R * 0.62, Math.sin(a) * R * 0.62); ctx.stroke(); }
        } else if (g === 'key') {
            ctx.lineWidth = R * 0.13; ctx.beginPath(); ctx.arc(-R * 0.32, -R * 0.32, R * 0.22, 0, Math.PI * 2); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(-R * 0.18, -R * 0.18); ctx.lineTo(R * 0.5, R * 0.5); ctx.lineTo(R * 0.5, R * 0.28); ctx.moveTo(R * 0.36, R * 0.36); ctx.lineTo(R * 0.36, R * 0.16); ctx.stroke();
        } else if (g === 'heart') {
            ctx.beginPath(); ctx.moveTo(0, R * 0.56); ctx.bezierCurveTo(-R * 0.82, -R * 0.1, -R * 0.32, -R * 0.62, 0, -R * 0.16); ctx.bezierCurveTo(R * 0.32, -R * 0.62, R * 0.82, -R * 0.1, 0, R * 0.56); ctx.closePath(); ctx.fill();
        } else if (g === 'letter') {
            ctx.lineWidth = R * 0.06; ctx.beginPath(); ctx.arc(0, 0, R * 0.62, 0, Math.PI * 2); ctx.stroke();
            ctx.font = `700 ${Math.round(R * 0.96)}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(entry.letter || '?', 0, R * 0.02); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
        } else {
            ctx.beginPath(); ctx.arc(0, 0, R * 0.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
    }
    _drawExhibit(ctx, entry, cx, cy, R, t, locked) {
        ctx.save();
        const pgrad = ctx.createRadialGradient(cx, cy + R * 1.05, R * 0.1, cx, cy + R * 1.05, R * 1.3);
        pgrad.addColorStop(0, 'rgba(255,255,255,0.10)'); pgrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = pgrad; ctx.beginPath(); ctx.ellipse(cx, cy + R * 1.05, R * 1.2, R * 0.34, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(cx, cy + R * 1.05, R * 1.05, R * 0.3, 0, 0, Math.PI * 2); ctx.stroke();
        if (locked) {   // unrecorded: a shadowed unknown turning slowly on the plinth, with a glowing query
            ctx.save(); ctx.translate(cx, cy);
            const sway = Math.sin(t * 0.7) * 0.12;
            ctx.fillStyle = 'rgba(18,15,26,0.92)'; ctx.beginPath(); ctx.ellipse(sway * R * 0.5, 0, R * 0.5, R * 0.74, sway, 0, Math.PI * 2); ctx.fill();
            ctx.globalAlpha = 0.45 + 0.4 * (0.5 + 0.5 * Math.sin(t * 2)); ctx.fillStyle = '#ffd36e';
            ctx.font = '700 ' + Math.round(R * 0.95) + 'px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText('?', 0, R * 0.04); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.globalAlpha = 1;
            ctx.restore(); ctx.restore(); return;
        }
        const tex = this._libFrontTexture(entry);
        if (tex && tex.cv) this._libDrawExtruded(ctx, tex, cx, cy, R, t);
        else this._drawExhibitFlip(ctx, entry, cx, cy, R, t);
        ctx.restore();
    }
    _drawExhibitFlip(ctx, entry, cx, cy, R, t) {
        const yaw = t * 0.8, sx = Math.cos(yaw), back = sx < 0;
        ctx.save(); ctx.translate(cx, cy);
        ctx.scale((back ? -1 : 1) * Math.max(0.18, Math.abs(sx)), 1);
        ctx.globalAlpha = 0.55 + 0.45 * Math.abs(sx);
        try {
            if (entry.spec) this._libDrawRealEnemy(ctx, entry, R, t);
            else if (entry.court) this._libDrawCourt(ctx, entry, R, t);
            else if (entry.item) this._libDrawItem(ctx, entry, R, t);
            else if (entry.fig) this._exhibitFigure(ctx, entry.fig, R, t);
            else if (entry.emblem) this._libEmblem(ctx, entry, R, t);
            else this._exhibitFigure(ctx, this._specFor(entry), R, t);
        } catch (e) { ctx.fillStyle = entry.tint || entry.accent || '#b9a888'; ctx.beginPath(); ctx.ellipse(0, 0, R * 0.5, R * 0.7, 0, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
    }
    drawLibraryEntrance() {
        const ctx = this.ctx, W = DESIGN_WIDTH, H = DESIGN_HEIGHT, t = this.attractTimer, accent = (this.era && this.era.accent) || '#ffd36e';
        ctx.save();
        const c = this._buildLibraryCatalog();
        const show = c.beasts.filter(b => b.spec && b.spec.bossKind);
        const pick = show.length ? show[Math.floor(t / 3) % show.length] : c.beasts[0];
        try { this._drawExhibit(ctx, pick, W / 2, H * 0.45, 150, t); } catch (e) { ctx.save(); ctx.fillStyle = accent; ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.arc(W / 2, H * 0.45, 96, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
        ctx.textAlign = 'center';
        ctx.fillStyle = '#f0e2c0'; ctx.font = '700 62px Georgia, serif'; ctx.fillText('THE LIBRARY', W / 2, 140);
        ctx.fillStyle = 'rgba(255,211,110,0.92)'; ctx.font = 'italic 25px Georgia, serif'; ctx.fillText('A Compendium of Beasts, Court, Guests, Items & Lore', W / 2, 182);
        // BIG, obvious key-cap prompt so entering is unmistakable
        const pulse = 0.5 + 0.5 * Math.sin(t * 3.2);
        const bx = W / 2, by = H * 0.77, bw = 600, bh = 90;
        ctx.save();
        ctx.fillStyle = 'rgba(10,8,18,0.82)'; this._roundRect(ctx, bx - bw / 2, by - bh / 2, bw, bh, 16); ctx.fill();
        ctx.strokeStyle = accent; ctx.lineWidth = 3 + pulse * 2; ctx.shadowColor = accent; ctx.shadowBlur = 14 + pulse * 22;
        this._roundRect(ctx, bx - bw / 2, by - bh / 2, bw, bh, 16); ctx.stroke(); ctx.shadowBlur = 0;
        const kx = bx - bw / 2 + 70, ky = by;
        ctx.fillStyle = accent; this._roundRect(ctx, kx - 32, ky - 32, 64, 64, 10); ctx.fill();
        ctx.fillStyle = '#1a1320'; ctx.font = '700 42px Georgia, serif'; ctx.textBaseline = 'middle'; ctx.fillText('L', kx, ky + 2); ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = '#f4e8c8'; ctx.font = '700 33px Georgia, serif'; ctx.textAlign = 'left'; ctx.fillText(mobControls('PRESS  TO  ENTER  THE  LIBRARY'), kx + 50, ky + 11);
        ctx.restore();
        ctx.textAlign = 'center'; ctx.font = '600 22px Georgia, serif'; ctx.fillStyle = 'rgba(238,228,200,0.72)';
        ctx.fillText(mobControls('SPACE: START          X: EXPLANATIONS'), W / 2, 946);
        ctx.restore();
    }
    drawLibrary() {
        const ctx = this.ctx, W = DESIGN_WIDTH, H = DESIGN_HEIGHT, L = this._lib, t = L.t, accent = (this.era && this.era.accent) || '#ffd36e';
        ctx.save();
        const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0b0a14'); bg.addColorStop(1, '#161020');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = 'rgba(214,190,140,0.5)'; ctx.lineWidth = 3; ctx.strokeRect(40, 28, W - 80, H - 140);
        ctx.textAlign = 'center'; ctx.fillStyle = '#f0e2c0'; ctx.font = '700 46px Georgia, serif'; ctx.fillText('THE LIBRARY', W / 2, 92);
        ctx.font = '600 23px Georgia, serif';
        L.hitTabs = [];
        ['BEASTS', 'COURT', 'GUESTS', 'ITEMS', 'LORE'].forEach((tb, i) => { const tx = W / 2 + (i - 2) * 150; const on = L.section === i; L.hitTabs.push({ x: tx - 64, y: 108, w: 128, h: 42, section: i }); ctx.fillStyle = on ? accent : 'rgba(240,226,192,0.45)'; ctx.fillText(tb, tx, 134); if (on) { ctx.strokeStyle = accent; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(tx - 52, 144); ctx.lineTo(tx + 52, 144); ctx.stroke(); } });
        const list = this._libSection(); const idx = Math.max(0, Math.min(list.length - 1, L.idx[L.section]));
        const listX = 96, listTop = 206, rowH = 33, rows = 15;
        ctx.textAlign = 'left'; ctx.font = '500 19px Georgia, serif';
        const start = Math.max(0, Math.min(Math.max(0, list.length - rows), idx - (rows >> 1)));
        L.hitRows = [];
        for (let i = 0; i < rows && start + i < list.length; i++) {
            const e = list[start + i], sel = (start + i) === idx, y = listTop + i * rowH, known = this._libIsSeen(e);
            L.hitRows.push({ x: listX - 12, y: y - 22, w: 476, h: 30, index: start + i });
            if (sel) { ctx.fillStyle = 'rgba(255,211,110,0.15)'; ctx.fillRect(listX - 12, y - 22, 476, 30); ctx.fillStyle = known ? accent : 'rgba(255,211,110,0.5)'; }
            else ctx.fillStyle = known ? 'rgba(238,228,200,0.66)' : 'rgba(238,228,200,0.3)';
            ctx.fillText((sel ? '\u2023 ' : '  ') + (known ? this._titleCase(e.name || e.title) : '\u2014 unrecorded \u2014'), listX, y);
        }
        ctx.fillStyle = 'rgba(238,228,200,0.5)'; ctx.font = '500 16px Georgia, serif'; ctx.fillText((idx + 1) + ' / ' + list.length, listX, listTop + rows * rowH + 22);
        const gatedList = list.filter(e => this._libGated(e));
        if (gatedList.length) { const kn = gatedList.filter(e => this._libSeen.has(e.name)).length; ctx.fillStyle = kn >= gatedList.length ? 'rgba(150,255,160,0.85)' : 'rgba(255,211,110,0.72)'; ctx.fillText('recorded ' + kn + ' / ' + gatedList.length, listX + 132, listTop + rows * rowH + 22); }
        const entry = list[idx]; const entryKnown = this._libIsSeen(entry);
        this._drawExhibit(ctx, entry, W * 0.75, 336, 122, t, !entryKnown);
        const artX = 632, artW = W - 632 - 78; let ay = 214;
        ctx.textAlign = 'left'; ctx.fillStyle = '#f4e8c8'; ctx.font = '700 31px Georgia, serif'; ctx.fillText(entryKnown ? this._titleCase(entry.name || entry.title) : 'Not Yet Recorded', artX, ay);
        if (entryKnown && entry.court) {
            ay += 30; ctx.font = 'italic 18px Georgia, serif'; ctx.fillStyle = 'rgba(255,211,110,0.85)'; ctx.fillText(entry.role || 'Of the House', artX, ay);
            if (entry.estate) { ay += 24; ctx.fillStyle = 'rgba(238,228,200,0.6)'; ctx.font = 'italic 16px Georgia, serif'; ctx.fillText('Of ' + entry.estate + '.', artX, ay); }
        } else if (entryKnown && entry.klass) {
            ay += 30; ctx.font = 'italic 18px Georgia, serif'; ctx.fillStyle = 'rgba(255,211,110,0.85)';
            ctx.fillText(entry.behaviour ? (entry.klass + '   \u00b7   moves by ' + entry.behaviour + '   \u00b7   peril: ' + entry.peril) : entry.klass, artX, ay);
            if (entry.habitat) { ay += 24; ctx.fillStyle = 'rgba(238,228,200,0.6)'; ctx.font = 'italic 16px Georgia, serif'; ctx.fillText((entry.item ? 'Found: ' : entry.guest ? 'Frequents ' : 'Haunts ') + entry.habitat + '.', artX, ay); }
        }
        ay += 42; const bodyTop = ay;
        ctx.font = '400 19px Georgia, serif'; ctx.fillStyle = 'rgba(240,232,210,0.92)';
        const lines = this._libWrap(ctx, entryKnown ? entry.body : 'This entry is not yet recorded in the compendium. Encounter it in play - meet it in the field, or take it into your keeping - and its likeness and history will be set down here.', artW), lineH = 28, panelH = H - bodyTop - 178, maxScroll = Math.max(0, lines.length * lineH - panelH);
        L.scroll = Math.max(0, Math.min(L.scroll, maxScroll));
        ctx.save(); ctx.beginPath(); ctx.rect(artX - 6, bodyTop - 22, artW + 12, panelH + 8); ctx.clip();
        for (let i = 0; i < lines.length; i++) ctx.fillText(lines[i], artX, bodyTop + i * lineH - L.scroll);
        ctx.restore();
        if (maxScroll > 0) {                                          // right-edge scrollbar: visible thumb, click-to-jump + draggable
            const sbX = artX + artW - 2, sbY = bodyTop - 8, trackH = panelH + 8;
            ctx.fillStyle = 'rgba(255,211,110,0.16)'; ctx.fillRect(sbX, sbY, 7, trackH);
            const thumbH = Math.max(34, trackH * panelH / (lines.length * lineH));
            const thumbY = sbY + (trackH - thumbH) * (maxScroll ? L.scroll / maxScroll : 0);
            ctx.fillStyle = this._libArticleDragging ? '#ffe39a' : 'rgba(255,211,110,0.85)'; ctx.fillRect(sbX, thumbY, 7, thumbH);
            this._libArticleTrack = { y: sbY, h: trackH, hitX: sbX - 22, hitW: 30, maxScroll };
        } else { this._libArticleTrack = null; }
        if (maxScroll > 0 && L.scroll < maxScroll) { ctx.fillStyle = 'rgba(255,211,110,0.6)'; ctx.font = '500 15px Georgia, serif'; ctx.fillText('Space / PgDn / drag bar', artX, 912); }
        ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(238,228,200,0.7)'; ctx.font = '500 17px Georgia, serif';
        ctx.fillText(mobControls('Up / Down  browse      Left / Right  switch shelf      Del  reset records      L / Esc  leave'), W / 2, 944);
        ctx.restore();
    }
    drawAttractMode() {
        const page = ATTRACT_PAGES[this.attractPageIndex];
        this.ctx.save();
        // Lighter wash on the scoreboard so the live gameplay backing still reads behind the engraving; other pages
        // keep the heavier wash for their own legibility.
        this.ctx.fillStyle = page === 'scores' ? 'rgba(0, 0, 0, 0.42)' : 'rgba(0, 0, 0, 0.72)';
        this.ctx.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
        if (page === 'title') this.drawTitleMinibosses();   // prowl the edges behind the title engraving
        if (page === 'scores') this.drawHighScorePage();
        else if (page === 'demo') this.drawDemoTutorialPage();
        else if (page === 'commands') this.drawCommandReference(true);
        else if (page === 'library') this.drawLibraryEntrance();
        else this.drawTitleSplash();
        if (page === 'scores') { this.ctx.textAlign = 'center'; this.ctx.font = 'bold 21px Georgia, serif'; this.ctx.fillStyle = '#ffd76a'; this.ctx.fillText('ESC \u2014 enter the Library exterior', DESIGN_WIDTH / 2, 952); }
        this.ctx.restore();
    }

    drawTitleSplash() {
        const blink = Math.sin(Date.now() / 220) > 0;
        const intro = Math.min(1, this.attractTimer / 2.4);
        const cascadeEase = (value) => 1 - Math.pow(1 - Math.max(0, Math.min(1, value)), 3);
        const drawTitleWord = (word, x, y, size, delay, color, shadowColor, rotation = -0.12) => {
            const p = cascadeEase((intro - delay) / 0.34);
            if (p <= 0) return;
            this.ctx.save();
            this.ctx.translate(x - (1 - p) * 620, y - (1 - p) * 230);
            this.ctx.rotate(rotation);
            this.ctx.globalAlpha = p;
            this.ctx.textAlign = 'center';
            this.ctx.font = `${size}px "Press Start 2P", monospace`;
            this.ctx.lineWidth = Math.max(8, size * 0.12);
            this.ctx.shadowColor = shadowColor;
            this.ctx.shadowBlur = Math.round(size * 0.5); // full fancy glow restored (live only during the brief intro cascade)
            this.ctx.strokeStyle = '#070007';
            this.ctx.fillStyle = color;
            this.ctx.strokeText(word, 0, 0);
            this.ctx.fillText(word, 0, 0);
            this.ctx.restore();
        };
        this.ctx.save();
        if (!this._titleBg && this.assets.titleArt) {
            // Bake the static title art + dark gradient once; identical output, but no per-frame gradient build.
            const c = document.createElement('canvas'); c.width = DESIGN_WIDTH; c.height = DESIGN_HEIGHT;
            const g = c.getContext('2d');
            drawSheetCell(g, this.assets.titleArt, 0, 470, 82, 980, 552);
            const dk = g.createLinearGradient(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
            dk.addColorStop(0, 'rgba(0, 0, 0, 0.28)'); dk.addColorStop(0.45, 'rgba(0, 0, 0, 0.68)'); dk.addColorStop(1, 'rgba(0, 0, 0, 0.88)');
            g.fillStyle = dk; g.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
            this._titleBg = c;
        }
        if (this._titleBg) {
            this.ctx.drawImage(this._titleBg, 0, 0);
        } else {
            drawSheetCell(this.ctx, this.assets.titleArt, 0, 470, 82, 980, 552);
            const dark = this.ctx.createLinearGradient(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
            dark.addColorStop(0, 'rgba(0, 0, 0, 0.28)');
            dark.addColorStop(0.45, 'rgba(0, 0, 0, 0.68)');
            dark.addColorStop(1, 'rgba(0, 0, 0, 0.88)');
            this.ctx.fillStyle = dark;
            this.ctx.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
        }
        this.ctx.save();
        this.ctx.globalAlpha = 0.28 + Math.sin(Date.now() / 180) * 0.08;
        this.ctx.strokeStyle = '#ff4778';
        this.ctx.lineWidth = 4;
        for (let i = -2; i < 8; i++) {
            this.ctx.beginPath();
            this.ctx.moveTo(140 + i * 250, 40);
            this.ctx.lineTo(820 + i * 250, 1040);
            this.ctx.stroke();
        }
        this.ctx.restore();
        if (intro >= 1) {
            // Settled: bake the three fully-glowing title words ONCE into an offscreen canvas, then blit it free
            // every frame. This recovers the rich glow we trimmed for performance, at zero per-frame blur cost.
            if (!this._titleWordsCache) {
                const c = document.createElement('canvas'); c.width = DESIGN_WIDTH; c.height = DESIGN_HEIGHT;
                const g = c.getContext('2d');
                const bake = (word, wx, wy, size, color, shadowColor, rotation) => {
                    g.save(); g.translate(wx, wy); g.rotate(rotation); g.textAlign = 'center';
                    g.font = `${size}px "Press Start 2P", monospace`; g.lineWidth = Math.max(8, size * 0.12);
                    g.strokeStyle = '#070007'; g.fillStyle = color;
                    g.shadowColor = shadowColor; g.shadowBlur = Math.round(size * 0.6);
                    g.strokeText(word, 0, 0); g.fillText(word, 0, 0);
                    g.shadowBlur = Math.round(size * 0.32); g.fillText(word, 0, 0); // second bloom pass for a richer halo
                    g.restore();
                };
                bake('FAITHFUL', 590, 245, 82, '#f3dfbd', '#ff4778', -0.16);
                bake('OR', 965, 482, 54, '#fff66b', '#fff66b', -0.14);
                bake('FICKLE', 1305, 695, 90, '#ff4778', '#ff4778', -0.12);
                this._titleWordsCache = c;
            }
            this.ctx.drawImage(this._titleWordsCache, 0, 0);
        } else {
            drawTitleWord('FAITHFUL', 590, 245, 82, 0.02, '#f3dfbd', '#ff4778', -0.16);
            drawTitleWord('OR', 965, 482, 54, 0.32, '#fff66b', '#fff66b', -0.14);
            drawTitleWord('FICKLE', 1305, 695, 90, 0.58, '#ff4778', '#ff4778', -0.12);
        }
        this.ctx.save();
        const ornamentPulse = 0.78 + Math.sin(Date.now() / 260) * 0.22;
        this.ctx.translate(1515, 740);
        this.ctx.rotate(-0.12);
        this.ctx.globalAlpha = 0.85;
        this.ctx.strokeStyle = '#f3dfbd';
        this.ctx.fillStyle = '#f3dfbd';
        this.ctx.lineWidth = 4;
        for (let i = 0; i < 3; i++) {
            const r = 56 + i * 32 + ornamentPulse * 8;
            this.ctx.beginPath();
            this.ctx.arc(0, 0, r, -0.95, 0.72);
            this.ctx.stroke();
        }
        for (let i = 0; i < 6; i++) {
            const angle = -0.82 + i * 0.28;
            const x = Math.cos(angle) * (132 + i * 8);
            const y = Math.sin(angle) * (132 + i * 8);
            this.ctx.beginPath();
            this.ctx.arc(x, y, 7 + (i % 2) * 4, 0, Math.PI * 2);
            this.ctx.fill();
        }
        this.ctx.font = '32px MedievalSharp';
        this.ctx.textAlign = 'center';
        this.ctx.fillStyle = '#8af7ff';
        this.ctx.fillText('a cat may serve...', -54, 168);
        this.ctx.fillStyle = '#ff4778';
        this.ctx.fillText('or choose otherwise', 26, 206);
        this.ctx.restore();
        this.ctx.textAlign = 'center';
        this.ctx.fillStyle = '#f3dfbd';
        this.ctx.font = '26px MedievalSharp';
        this.ctx.fillText('A gothic arcade Metroidvania of loyalty, possession, secret routes, and household disgrace', DESIGN_WIDTH / 2, 816);
        this.ctx.fillStyle = '#9cffd0';
        this.ctx.font = '16px "Press Start 2P", monospace';
        this.ctx.fillText('NOW: ROAD DEEPS & HEIGHTS, BRICK-BOMB SWIPES, SEALED VAULTS, DRAGONS & FANTASTIC BEASTS, A PITCHFORK LEVY', DESIGN_WIDTH / 2, 850);
        this.ctx.fillStyle = '#fff66b';
        this.ctx.font = '22px "Press Start 2P", monospace';
        if (blink) this.ctx.fillText(mobControls('PRESS SPACE TO START      L: LIBRARY      J: JOURNEYS      X: EXPLANATIONS'), DESIGN_WIDTH / 2, 892);
        this.ctx.fillStyle = '#8af7ff';
        this.ctx.font = '16px "Press Start 2P", monospace';
        this.ctx.fillText(mobControls('X: EXPLANATIONS (X AGAIN TO CYCLE)     C: COMMANDS     P / ESC: PAUSE     M: MUTE'), DESIGN_WIDTH / 2, 928);
        this.ctx.fillStyle = '#968879';
        this.ctx.font = '13px "Press Start 2P", monospace';
        this.ctx.fillText(GAME_VERSION, DESIGN_WIDTH / 2, 954);
        this.drawAnimatedCopyrightLine(1305, 782, -0.12);
        this.ctx.restore();
    }

    drawAnimatedCopyrightLine(x, y, rotation = 0) {
        const text = '(c) 2026 Douglas P. Stoothoff';
        const t = Date.now() / 1000;
        const glyphW = 18, size = 19;
        // INNOVATION: the old line set shadowBlur per glyph (~56 gaussian blurs/frame) and tanked the splash.
        // Instead we bake each letter's full glow ONCE into a little sprite (in a rainbow base hue), then animate
        // them with cheap blits and a single GPU hue-rotate filter that cycles the whole spectrum. Full glow +
        // rainbow + colour-cycle + per-glyph motion are all back, at a fraction of the cost.
        if (!this._copyrightGlyphs) {
            this._copyrightGlyphs = [];
            for (let i = 0; i < text.length; i++) {
                const ch = text[i];
                if (ch === ' ') { this._copyrightGlyphs.push(null); continue; }
                const cv = document.createElement('canvas'); cv.width = 48; cv.height = 48;
                const g = cv.getContext('2d');
                g.textAlign = 'left';
                g.font = `${size}px "Press Start 2P", monospace`; g.lineWidth = 4;
                const col = `hsl(${(i * 16) % 360}, 95%, 64%)`;
                g.shadowColor = col; g.shadowBlur = 12;
                g.strokeStyle = '#050005'; g.fillStyle = col;
                g.strokeText(ch, 8, 30); g.fillText(ch, 8, 30);
                g.shadowBlur = 7; g.fillText(ch, 8, 30); // extra bloom pass, baked in
                this._copyrightGlyphs.push(cv);
            }
        }
        const totalW = text.length * glyphW;
        this.ctx.save();
        this.ctx.translate(x, y);
        this.ctx.rotate(rotation);
        this.ctx.filter = `hue-rotate(${Math.round((t * 42) % 360)}deg)`; // one cheap filter cycles the rainbow
        for (let i = 0; i < text.length; i++) {
            const spr = this._copyrightGlyphs[i];
            if (!spr) continue;
            const phase = t * 4.8 + i * 0.52;
            const stretchRise = Math.max(0, Math.sin(phase * 0.72)) * -9;
            const jumpArc = Math.sin(phase) * 5;
            const dashSway = Math.sin(t * 3.2 + i * 0.22) * 3.5;
            const possessionTwitch = Math.sin(t * 15 + i * 1.7) > 0.92 ? Math.sin(t * 70 + i) * 4 : 0;
            const xOff = -totalW / 2 + i * glyphW + dashSway + possessionTwitch;
            const yOff = jumpArc + stretchRise + Math.cos(t * 2.4 + i * 0.38) * 2;
            this.ctx.drawImage(spr, xOff - 8, yOff - 30);
        }
        this.ctx.filter = 'none';
        // keep the pulsing flourish rings live (cheap strokes), every 7th glyph
        this.ctx.lineWidth = 3;
        for (let i = 0; i < text.length; i += 7) {
            if (text[i] === ' ') continue;
            const phase = t * 4.8 + i * 0.52;
            const dashSway = Math.sin(t * 3.2 + i * 0.22) * 3.5;
            const xOff = -totalW / 2 + i * glyphW + dashSway;
            const yOff = Math.sin(phase) * 5 + Math.max(0, Math.sin(phase * 0.72)) * -9;
            this.ctx.globalAlpha = 0.34;
            this.ctx.strokeStyle = `hsl(${Math.round((t * 42 + i * 16) % 360)}, 90%, 64%)`;
            this.ctx.beginPath(); this.ctx.arc(xOff + 7, yOff - 5, 15 + Math.sin(phase) * 5, 0, Math.PI * 2); this.ctx.stroke();
            this.ctx.globalAlpha = 1;
        }
        this.ctx.restore();
    }

    drawSplashHighScores() {
        // The high-scores board as the final page of the X splash cycle; pressing X here loops back to the title.
        this.drawHighScorePage();
        this.ctx.save();
        this.ctx.textAlign = 'center';
        this.ctx.font = 'bold 26px Georgia, serif';
        this.ctx.fillStyle = '#ffd76a';
        this.ctx.fillText(mobControls('X: BACK TO TITLE      SPACE / C: BACK      ESC: THE LIBRARY      DEL: RESET SCORES'), DESIGN_WIDTH / 2, 952);
        this.ctx.restore();
    }
    drawHighScorePage() {
        this.ctx.save();
        // The uploaded gothic engraving as the board's backdrop \u2014 cover-scaled and semi-transparent so the live
        // gameplay scene behind it still shows through, with a soft dark wash to keep the score rows legible.
        const bg = this.assets.highScoresBg;
        if (bg && bg.width) {
            // ~a third smaller than a full cover-fit, and top-biased so the looming cat's face stays on screen (the
            // earlier cover-fit pushed it off the top); any vertical overflow now falls off the bottom instead.
            const scale = Math.max(DESIGN_WIDTH / bg.width, DESIGN_HEIGHT / bg.height) * 0.66;
            const dw = bg.width * scale, dh = bg.height * scale;
            const dx = (DESIGN_WIDTH - dw) / 2;
            const dy = dh <= DESIGN_HEIGHT ? (DESIGN_HEIGHT - dh) / 2 : -28;
            this.ctx.globalAlpha = 0.5;
            try { this.ctx.drawImage(bg, dx, dy, dw, dh); } catch (e) { }
            const wash = this.ctx.createLinearGradient(0, 0, 0, DESIGN_HEIGHT);
            wash.addColorStop(0, 'rgba(8,7,12,0.18)'); wash.addColorStop(0.5, 'rgba(8,7,12,0.42)'); wash.addColorStop(1, 'rgba(8,7,12,0.30)');
            this.ctx.globalAlpha = 1; this.ctx.fillStyle = wash; this.ctx.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
        }
        this.ctx.textAlign = 'left';
        this.ctx.fillStyle = '#fff66b';
        this.ctx.font = '34px "Press Start 2P", monospace';
        this.ctx.fillText('HIGH SCORES - TOP 20 FAMILIARS', 260, 76);
        this.ctx.fillStyle = '#ff4778';
        this.ctx.font = '16px "Press Start 2P", monospace';
        this.ctx.fillText('RK  INI   SCORE      MND  ARC  SERVICE           ESTATE  STAGE', 250, 126);
        this.highScores.forEach((entry, index) => {
            const y = 162 + index * 34;
            const rankColor = index < 3 ? '#fff66b' : index % 2 ? '#f3dfbd' : '#8af7ff';
            this.ctx.fillStyle = rankColor;
            const mundane = entry.mundane || 0;
            const arcane = entry.arcane || 0;
            const service = entry.service ?? (mundane + arcane);
            const serviceGrade = (entry.serviceGrade || 'OLD SERVICE').slice(0, 13).padEnd(13, ' ');
            const loyalty = entry.loyalty ?? service;
            const line = `${String(index + 1).padStart(2, '0')}  ${entry.initials.padEnd(3, ' ')}  ${formatScore(entry.score)}  ${String(mundane).padStart(3, ' ')}  ${String(arcane).padStart(3, ' ')}  ${serviceGrade}  ${String(loyalty).padStart(5, ' ')}  ${entry.stage}`;
            this.ctx.fillText(line, 250, y);
        });
        // A rotating line from the Lynwood chronicle, beneath the cats keeping their torch-lit vigil.
        const lq = LYNWOOD_QUOTES[Math.floor(Date.now() / 9000) % LYNWOOD_QUOTES.length];
        this.ctx.textAlign = 'center';
        this.ctx.fillStyle = '#e7d6a8'; this.ctx.font = 'italic 21px MedievalSharp';
        this.ctx.fillText(`\u201C${lq}\u201D`, DESIGN_WIDTH / 2, 868);
        this.ctx.fillStyle = '#9c8f73'; this.ctx.font = '12px "Press Start 2P", monospace';
        this.ctx.fillText(LYNWOOD_ATTRIB, DESIGN_WIDTH / 2, 892);
        this.ctx.fillStyle = '#bca989';
        this.ctx.font = '17px Special Elite';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('Main score plus Mundane/Arcane House Service, service grade, estate loyalty, and stage are saved locally.', DESIGN_WIDTH / 2, 918);
        this.ctx.restore();
    }

    drawDemoTutorialPage() {
        // Auto-advance time TRIPLED (4300 -> 12900 ms). When the player is cycling Explanations with X, use the
        // manually-selected page instead of the timer.
        const stepIndex = this.explainMode ? (this.explainIndex % TUTORIAL_STEPS.length) : (this._explFreeze != null ? (this._explFreeze % TUTORIAL_STEPS.length) : Math.floor((Date.now() / 12900) % TUTORIAL_STEPS.length));
        const step = TUTORIAL_STEPS[stepIndex];
        const t = Date.now() / 500;
        const panelX = 190;
        const panelY = 120;
        const panelW = 1540;
        const panelH = 740;
        this.ctx.save();
        this.ctx.fillStyle = '#fff66b';
        this.ctx.font = '34px "Press Start 2P", monospace';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('FAMILIAR FIELD LESSONS', DESIGN_WIDTH / 2, 80);
        this.ctx.fillStyle = '#bca989';
        this.ctx.font = '19px Special Elite';
        this.ctx.fillText('The animation on the left is explained on the right. No more mystery circles.', DESIGN_WIDTH / 2, 112);
        this.ctx.fillStyle = 'rgba(15, 8, 20, 0.91)';
        this.ctx.strokeStyle = '#ff4778';
        this.ctx.lineWidth = 5;
        this.ctx.fillRect(panelX, panelY, panelW, panelH);
        this.ctx.strokeRect(panelX, panelY, panelW, panelH);
        this.ctx.fillStyle = 'rgba(5, 4, 8, 0.62)';
        this.ctx.fillRect(panelX + 36, panelY + 52, 720, 590);
        this.ctx.strokeStyle = '#6b3753';
        this.ctx.lineWidth = 3;
        this.ctx.strokeRect(panelX + 36, panelY + 52, 720, 590);
        this.ctx.fillStyle = '#241512';
        this.ctx.fillRect(panelX + 72, panelY + 510, 648, 38);
        this.ctx.fillStyle = '#5d4637';
        this.ctx.fillRect(panelX + 140, panelY + 360, 230, 28);
        this.ctx.fillRect(panelX + 430, panelY + 268, 228, 28);
        this.ctx.fillStyle = '#2c1d19';
        this.ctx.fillRect(panelX + 68, panelY + 548, 654, 44);
        this.ctx.strokeStyle = '#8a6d55';
        this.ctx.strokeRect(panelX + 68, panelY + 548, 654, 44);
        this.ctx.save();
        this.ctx.translate(step.x, step.y);
        this.ctx.scale(Math.sin(t) > 0 ? 1 : -1, 1);
        const fakeEra = { ...this.era, id: step.possessed ? ERA_DATA[Math.floor((Date.now() / 900) % ERA_DATA.length)].id : this.era.id, familiarAsset: this.era.familiarAsset, accent: this.era.accent };
        const familiar = new Familiar(0, 0);
        familiar.stretchHeight = step.stretch || 0;
        familiar.draw(this.ctx, this.assets, fakeEra, { isPossessed: !!step.possessed });
        this.ctx.restore();
        this.ctx.save();
        this.ctx.strokeStyle = '#fff66b';
        this.ctx.fillStyle = '#fff66b';
        this.ctx.lineWidth = 4;
        this.ctx.font = '16px "Press Start 2P", monospace';
        this.ctx.textAlign = 'center';
        if (step.stretch) {
            this.drawCalloutArrow(step.x + 74, step.y - step.stretch - 34, panelX + 820, panelY + 188, step.callout);
            this.ctx.fillStyle = '#8af7ff';
            this.ctx.fillText('SHIFT HELD', step.x, step.y - step.stretch - 70);
        }
        if (step.spell) {
            const spellX = step.x + 210;
            const spellY = step.y - 90;
            this.ctx.strokeStyle = '#ff7852';
            this.ctx.lineWidth = 8;
            this.ctx.beginPath();
            this.ctx.arc(spellX, spellY, 72 + Math.sin(t) * 18, 0, Math.PI * 2);
            this.ctx.stroke();
            drawSheetCell(this.ctx, this.assets.magic, 0, spellX - 56, spellY - 56, 112, 112);
            this.drawTutorialEnemy(spellX + 205, spellY + 24, t);
            this.drawCalloutArrow(spellX + 62, spellY - 72, panelX + 820, panelY + 188, step.callout);
        }
        if (step.concern) {
            drawSheetCell(this.ctx, this.assets.visitors, 0, step.x + 170, step.y - 190, 130, 162);
            this.ctx.fillStyle = '#ffd36e';
            this.ctx.fillText('MUNDANE / ARCANE', step.x + 236, step.y - 222);
            this.drawCalloutArrow(step.x + 238, step.y - 112, panelX + 820, panelY + 188, step.callout);
        }
        if (step.passage) {
            drawSheetCell(this.ctx, this.assets.doors, 12, step.x + 130, step.y - 170, 126, 148);
            this.ctx.fillStyle = '#8af7ff';
            this.ctx.fillText('W/S', step.x + 194, step.y - 194);
            this.drawCalloutArrow(step.x + 196, step.y - 96, panelX + 820, panelY + 188, step.callout);
        }
        if (step.secretBlock) {
            this.ctx.save();
            this.ctx.fillStyle = '#2b201a';
            this.ctx.strokeStyle = '#fff66b';
            this.ctx.lineWidth = 5;
            this.ctx.fillRect(step.x + 150, step.y - 138, 152, 112);
            this.ctx.strokeRect(step.x + 150, step.y - 138, 152, 112);
            this.ctx.beginPath();
            this.ctx.moveTo(step.x + 172, step.y - 118);
            this.ctx.lineTo(step.x + 220, step.y - 80);
            this.ctx.lineTo(step.x + 192, step.y - 36);
            this.ctx.moveTo(step.x + 252, step.y - 132);
            this.ctx.lineTo(step.x + 234, step.y - 82);
            this.ctx.lineTo(step.x + 286, step.y - 40);
            this.ctx.stroke();
            this.ctx.fillStyle = '#fff66b';
            this.ctx.fillText('SECRET', step.x + 226, step.y - 168);
            this.ctx.strokeStyle = '#ff4778';
            this.ctx.beginPath();
            this.ctx.moveTo(step.x + 42, step.y - 60);
            this.ctx.quadraticCurveTo(step.x + 146, step.y - 176, step.x + 304, step.y - 74);
            this.ctx.stroke();
            this.ctx.restore();
            this.drawCalloutArrow(step.x + 248, step.y - 86, panelX + 820, panelY + 188, step.callout);
        }
        if (step.combo) {
            this.ctx.save();
            this.ctx.translate(step.x + 90, step.y - 40);
            const fake = new Familiar(0, 0);
            fake.poseTimer = 1;
            fake.poseMove = CLAW_COMBO_MOVES[Math.floor((Date.now() / 420) % CLAW_COMBO_MOVES.length)];
            fake.poseName = fake.poseMove.id;
            fake.animTime = Date.now() / 1000;
            fake.drawArticulatedBody(this.ctx, this.assets[this.era.familiarAsset], this.era, false, null, 0, false);
            this.ctx.restore();
            this.ctx.strokeStyle = '#fff66b';
            this.ctx.lineWidth = 8;
            this.ctx.beginPath();
            this.ctx.moveTo(step.x + 168, step.y - 126);
            this.ctx.quadraticCurveTo(step.x + 290, step.y - 224, step.x + 390, step.y - 110);
            this.ctx.stroke();
            this.ctx.fillStyle = '#fff66b';
            this.ctx.fillText('12-MOVE CHAIN', step.x + 290, step.y - 250);
            this.drawCalloutArrow(step.x + 304, step.y - 134, panelX + 820, panelY + 188, step.callout);
        }
        if (step.possessed) {
            this.ctx.strokeStyle = '#ff4778';
            this.ctx.lineWidth = 7 + Math.sin(t * 2) * 4;
            this.ctx.strokeRect(step.x - 150, step.y - 250, 300, 330);
            this.drawCalloutArrow(step.x + 120, step.y - 190, panelX + 820, panelY + 188, step.callout);
        }
        this.ctx.restore();
        // Right panel: a CLIPPED, SCROLLABLE explanation. Long steps (7/11/12) used to overflow the box and crowd
        // the turquoise note; it now lives at the bottom of the scroll content, reachable via a right-edge scrollbar
        // (UP/DOWN keys or the mouse wheel). Short steps fit and show no scrollbar.
        const boxX = panelX + 790, boxY = panelY + 52, boxW = 704, boxH = 590;
        const tx = panelX + 826, tw = 620, contentTop = panelY + 100;
        if (this._explStep !== stepIndex) { this._explStep = stepIndex; this._explScroll = 0; }   // reset scroll on step change
        const renderExpl = (yStart, draw) => {
            let y = yStart;
            this.ctx.fillStyle = '#fff66b'; this.ctx.font = '25px "Press Start 2P", monospace'; y = this.wrapText(step.title, tx, y, 630, 34, 'left', !draw); y += 8;
            this.ctx.fillStyle = '#ff4778'; this.ctx.font = '18px "Press Start 2P", monospace'; y = this.wrapText(mobControls(step.cue), tx, y, tw, 28, 'left', !draw); y += 12;
            this.ctx.fillStyle = '#f3dfbd'; this.ctx.font = '24px Special Elite'; y = this.wrapText(mobControls(step.text), tx, y, tw, 32, 'left', !draw); y += 14;
            if (draw) { this.ctx.strokeStyle = '#3c5a60'; this.ctx.lineWidth = 2; this.ctx.beginPath(); this.ctx.moveTo(tx, y - 18); this.ctx.lineTo(tx + tw, y - 18); this.ctx.stroke(); }
            this.ctx.fillStyle = '#8af7ff'; this.ctx.font = '22px Special Elite'; y = this.wrapText(`Practical note: ${mobControls(step.tip)}`, tx, y + 14, tw, 30, 'left', !draw);
            return y;
        };
        const contentH = renderExpl(contentTop, false) - contentTop + 18;        // MEASURE pass (no draw)
        const maxScroll = Math.max(0, contentH - boxH);
        let scroll = Math.max(0, Math.min(this._explScroll || 0, maxScroll)); this._explScroll = scroll;
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.34)'; this.ctx.fillRect(boxX, boxY, boxW, boxH);
        this.ctx.strokeStyle = '#8af7ff'; this.ctx.lineWidth = 3; this.ctx.strokeRect(boxX, boxY, boxW, boxH);
        this.ctx.save();
        this.ctx.beginPath(); this.ctx.rect(boxX + 2, boxY + 2, boxW - 4, boxH - 4); this.ctx.clip();
        this.ctx.textAlign = 'left';
        renderExpl(contentTop - scroll, true);                                    // DRAW pass (clipped + scrolled)
        this.ctx.restore();
        if (maxScroll > 0) {                                                      // right-edge scroll-column + thumb
            const sbX = boxX + boxW - 14, sbY = boxY + 8, trackH = boxH - 16;
            this.ctx.fillStyle = 'rgba(138,247,255,0.16)'; this.ctx.fillRect(sbX, sbY, 7, trackH);
            const thumbH = Math.max(34, trackH * boxH / contentH);
            const thumbY = sbY + (trackH - thumbH) * (maxScroll ? scroll / maxScroll : 0);
            this.ctx.fillStyle = '#8af7ff'; this.ctx.fillRect(sbX, thumbY, 7, thumbH);
            this._explScrollTrack = { y: sbY, h: trackH, hitX: boxX + boxW - 30, hitW: 30, maxScroll };   // wide clickable column over the thin bar
        } else { this._explScrollTrack = null; }
        if (maxScroll > 0 && scroll < maxScroll - 1) {                            // scroll hint BELOW the box, so it never overlaps the (clipped) text
            this.ctx.textAlign = 'center'; this.ctx.fillStyle = '#8af7ff'; this.ctx.font = '13px "Press Start 2P", monospace';
            this.ctx.fillText('\u25BC  UP / DOWN  (wheel / keys / click the bar)', boxX + boxW / 2, boxY + boxH + 24);
        }
        this.ctx.textAlign = 'center';
        const dotSpan = Math.min(52, 1280 / TUTORIAL_STEPS.length);
        const dotR = Math.min(13, dotSpan / 3.6);
        this._explDots = [];
        TUTORIAL_STEPS.forEach((_, index) => {
            const dx = DESIGN_WIDTH / 2 - (TUTORIAL_STEPS.length - 1) * dotSpan / 2 + index * dotSpan;
            this.ctx.fillStyle = index === stepIndex ? '#fff66b' : '#55445c';
            this.ctx.beginPath();
            this.ctx.arc(dx, 822, dotR, 0, Math.PI * 2);
            this.ctx.fill();
            this._explDots.push({ x: dx - dotSpan / 2, y: 800, w: dotSpan, h: 44, index });   // clickable cell tiling the dot row -> jump to any explanation
        });
        this.ctx.fillStyle = '#ffffff';   // bright white: the explanation screens sit over a (paused) gameplay field, and cream blended into the manor stone floor
        this.ctx.font = '17px "Press Start 2P", monospace';
        this.ctx.fillText(mobControls(this.explainMode ? `X: NEXT EXPLANATION (${stepIndex + 1}/${TUTORIAL_STEPS.length})     SPACE / C / ESC: BACK` : 'SPACE STARTS GAME     X CYCLES EXPLANATIONS     C: COMMAND CARD'), DESIGN_WIDTH / 2, 906);
        this.ctx.fillStyle = '#8af7ff'; this.ctx.font = '14px "Press Start 2P", monospace';
        this.ctx.fillText(mobControls('L: THE LIBRARY (browse beasts, court & lore)        T: BACK TO THE TITLE'), DESIGN_WIDTH / 2, 942);
        this.ctx.restore();
    }

    drawCalloutArrow(fromX, fromY, toX, toY, label) {
        this.ctx.save();
        this.ctx.strokeStyle = '#fff66b';
        this.ctx.fillStyle = '#fff66b';
        this.ctx.lineWidth = 4;
        this.ctx.beginPath();
        this.ctx.moveTo(fromX, fromY);
        this.ctx.lineTo(toX - 20, toY - 8);
        this.ctx.stroke();
        const angle = Math.atan2(toY - 8 - fromY, toX - 20 - fromX);
        this.ctx.beginPath();
        this.ctx.moveTo(toX - 20, toY - 8);
        this.ctx.lineTo(toX - 20 - Math.cos(angle - 0.55) * 22, toY - 8 - Math.sin(angle - 0.55) * 22);
        this.ctx.lineTo(toX - 20 - Math.cos(angle + 0.55) * 22, toY - 8 - Math.sin(angle + 0.55) * 22);
        this.ctx.closePath();
        this.ctx.fill();
        this.ctx.font = '17px Special Elite';
        this.ctx.textAlign = 'left';
        this.ctx.fillStyle = '#fff66b';
        this.wrapText(label, toX, toY, 360, 22);
        this.ctx.restore();
    }

    drawTutorialEnemy(x, y, t) {
        this.ctx.save();
        this.ctx.translate(x, y + Math.sin(t) * 8);
        const drew = drawSheetCell(this.ctx, this.assets.enemies, 1, -58, -92, 116, 136);
        if (!drew) {
            this.ctx.fillStyle = '#391b28';
            this.ctx.fillRect(-40, -82, 80, 118);
            this.ctx.fillStyle = '#ff4778';
            this.ctx.beginPath();
            this.ctx.arc(-16, -38, 8, 0, Math.PI * 2);
            this.ctx.arc(16, -38, 8, 0, Math.PI * 2);
            this.ctx.fill();
        }
        this.ctx.fillStyle = '#ff4778';
        this.ctx.font = '16px "Press Start 2P", monospace';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('ENEMY', 0, -112);
        this.ctx.restore();
    }

    _mapGlyph(ctx, kind, cx, cy, r, color) {
        ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = Math.max(1.5, r * 0.18); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        if (kind === 'crown') { ctx.beginPath(); ctx.moveTo(cx - r, cy + r * 0.6); ctx.lineTo(cx - r, cy - r * 0.3); ctx.lineTo(cx - r * 0.4, cy + r * 0.2); ctx.lineTo(cx, cy - r * 0.7); ctx.lineTo(cx + r * 0.4, cy + r * 0.2); ctx.lineTo(cx + r, cy - r * 0.3); ctx.lineTo(cx + r, cy + r * 0.6); ctx.closePath(); ctx.fill(); }
        else if (kind === 'sigil') { for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); ctx.stroke(); } }
        else if (kind === 'guardian') { ctx.beginPath(); ctx.arc(cx, cy + r * 0.12, r * 0.62, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx - r * 0.5, cy - r * 0.3); ctx.lineTo(cx - r * 0.82, cy - r * 0.92); ctx.moveTo(cx + r * 0.5, cy - r * 0.3); ctx.lineTo(cx + r * 0.82, cy - r * 0.92); ctx.stroke(); }
        else if (kind === 'hearth') { ctx.beginPath(); ctx.moveTo(cx, cy - r * 0.85); ctx.quadraticCurveTo(cx + r * 0.72, cy - r * 0.1, cx + r * 0.32, cy + r * 0.62); ctx.quadraticCurveTo(cx, cy + r * 0.2, cx - r * 0.32, cy + r * 0.62); ctx.quadraticCurveTo(cx - r * 0.72, cy - r * 0.1, cx, cy - r * 0.85); ctx.closePath(); ctx.fill(); }
        else if (kind === 'waystation') { ctx.lineWidth = Math.max(1.5, r * 0.22); ctx.beginPath(); ctx.moveTo(cx - r * 0.5, cy + r * 0.85); ctx.lineTo(cx - r * 0.5, cy - r * 0.85); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx - r * 0.5, cy - r * 0.85); ctx.lineTo(cx + r * 0.7, cy - r * 0.5); ctx.lineTo(cx - r * 0.5, cy - r * 0.18); ctx.closePath(); ctx.fill(); }
        ctx.restore();
    }
    drawRegionMap() {
        // A full-screen survey of the estate: the named regions laid out by altitude (sky at top, deep at bottom) and
        // split the house (left) from the grounds & road (right). Regions the cat has entered are lit; the rest stay
        // unsurveyed. A marker shows where the cat stands. Pure orientation \u2014 no sim runs while it is open.
        const ctx = this.ctx;
        const seen = this.mapRegionsSeen || new Set();
        const pulse = 0.5 + 0.5 * Math.sin(Date.now() / 280);
        ctx.save();
        ctx.fillStyle = 'rgba(8, 6, 12, 0.94)';
        ctx.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
        ctx.textAlign = 'center';
        ctx.fillStyle = this.era.accent;
        ctx.font = '34px "Press Start 2P", monospace';
        ctx.fillText('THE LIE OF THE LAND', DESIGN_WIDTH / 2, 92);
        ctx.fillStyle = '#a89576';
        ctx.font = '15px "Press Start 2P", monospace';
        ctx.fillText(`an estate survey \u2014 ${((this.era && this.era.name) || '').toUpperCase()}`, DESIGN_WIDTH / 2, 124);

        const gx = 360, gw = 1200, gTop = 152, gBot = 842;
        const split = MANOR_INTERIOR_WIDTH / WORLD_WIDTH;
        const splitX = gx + gw * split;
        const bands = [
            { single: 'The False Firmament' },
            { single: 'The Aether Marches' },
            { single: 'The Upper Air' },
            { manor: 'The Spires & Rooftops', road: 'The Coach-Road Heights' },
            { manor: 'The Manor', road3: ['The Coach Road', 'The Market Town', 'The Open Country'] },
            { manor: 'The Crypt & Cellars', road: 'The Buried Road' },
            { single: 'The Exotic Sub-Deep' },
            { single: 'The False Bottom' }
        ];
        const rowH = (gBot - gTop) / bands.length;
        const curLabel = this.player ? this.regionLabelAt(this.player.x, this.player.y) : null;

        ctx.font = '12px "Press Start 2P", monospace';
        ctx.fillStyle = '#7f8aa0';
        ctx.fillText('THE HOUSE', gx + (splitX - gx) / 2, gTop - 14);
        ctx.fillText('THE GROUNDS & THE ROAD', splitX + (gx + gw - splitX) / 2, gTop - 14);
        ctx.textAlign = 'right'; ctx.fillStyle = '#5d6680';
        ctx.fillText('\u2191 SKY', gx - 20, gTop + 18);
        ctx.fillText('DEEP \u2193', gx - 20, gBot - 6);
        const _inv = (this.inventory && this.inventory.relics) || {};
        const landmarks = { 'The Exotic Sub-Deep': { g: 'crown', found: !!_inv.abyssCrown }, 'The False Firmament': { g: 'sigil', found: !!_inv.empyreanSigil }, 'The Spires & Rooftops': { g: 'guardian' }, 'The Crypt & Cellars': { g: 'guardian' }, 'The Manor': { g: 'hearth' }, 'The Coach Road': { g: 'waystation' } };

        const drawCell = (label, x, y, w, h) => {
            const lit = seen.has(label), here = label === curLabel;
            ctx.fillStyle = here ? 'rgba(92,70,30,0.55)' : (lit ? 'rgba(40,44,58,0.5)' : 'rgba(18,18,26,0.4)');
            ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
            ctx.strokeStyle = here ? this.era.accent : (lit ? '#566' : '#2a2a34');
            ctx.lineWidth = here ? 3 : 1.5;
            ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
            ctx.textAlign = 'center';
            if (lit) {
                ctx.fillStyle = here ? '#fff2c0' : '#cdb79a';
                ctx.font = `${Math.min(16, Math.max(12, Math.floor(w / Math.max(10, label.length) * 1.5)))}px Special Elite`;
                ctx.fillText(label, x + w / 2, y + h / 2 + 5);
            } else {
                ctx.fillStyle = '#4a4a56';
                ctx.font = '13px Special Elite';
                ctx.fillText('\u00b7 \u00b7 \u00b7  unsurveyed  \u00b7 \u00b7 \u00b7', x + w / 2, y + h / 2 + 5);
            }
            const lm = landmarks[label];
            if (lm && lit) { const col = lm.found ? '#ffe39a' : ((lm.g === 'crown' || lm.g === 'sigil') ? 'rgba(255,211,110,0.55)' : 'rgba(176,200,230,0.72)'); this._mapGlyph(ctx, lm.g, x + w - 22, y + 20, 9, col); }
        };
        bands.forEach((b, i) => {
            const y = gTop + i * rowH;
            if (b.single) { drawCell(b.single, gx, y, gw, rowH); }
            else if (b.road3) {
                drawCell(b.manor, gx, y, splitX - gx, rowH);
                const rw = (gx + gw - splitX) / 3;
                b.road3.forEach((rl, k) => drawCell(rl, splitX + k * rw, y, rw, rowH));
            } else {
                drawCell(b.manor, gx, y, splitX - gx, rowH);
                drawCell(b.road, splitX, y, gx + gw - splitX, rowH);
            }
        });
        ctx.strokeStyle = '#6b5a3a'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(splitX, gTop); ctx.lineTo(splitX, gBot); ctx.stroke();

        if (this.player) {
            const py = this.player.y;
            let row = 7;
            if (py < FALSE_HEIGHT_CEIL + 2200) row = 0;
            else if (py < EXOTIC_SKY_TOP + 1600) row = 1;
            else if (py < HEIGHT_CEIL) row = 2;
            else if (py < -300) row = 3;
            else if (py < 1180) row = 4;
            else if (py < DEEP_FLOOR_Y) row = 5;
            else if (py < EXOTIC_DEEP_FLOOR_Y) row = 6;
            const mx = gx + Math.max(0, Math.min(1, this.player.x / WORLD_WIDTH)) * gw;
            const my = gTop + row * rowH + rowH / 2;
            ctx.save();
            ctx.shadowColor = this.era.accent; ctx.shadowBlur = 12 + 10 * pulse;
            ctx.fillStyle = '#fff2c0';
            ctx.beginPath(); ctx.arc(mx, my, 7 + 2 * pulse, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = this.era.accent;
            ctx.beginPath(); ctx.arc(mx, my, 3.5, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
            ctx.fillStyle = this.era.accent; ctx.font = '11px "Press Start 2P", monospace'; ctx.textAlign = 'center';
            ctx.fillText('you are here', mx, my - 15);
        }

        let surveyed = 0, totalCells = 0;
        bands.forEach(b => {
            if (b.single) { totalCells += 1; if (seen.has(b.single)) surveyed++; }
            else if (b.road3) { totalCells += 1 + b.road3.length; if (seen.has(b.manor)) surveyed++; b.road3.forEach(r => { if (seen.has(r)) surveyed++; }); }
            else { totalCells += 2; if (seen.has(b.manor)) surveyed++; if (seen.has(b.road)) surveyed++; }
        });
        ctx.textAlign = 'center';
        ctx.fillStyle = '#8af7ff'; ctx.font = '16px "Press Start 2P", monospace';
        ctx.fillText('TAB / ESC \u2014 RETURN', DESIGN_WIDTH / 2, gBot + 52);
        ctx.fillStyle = '#7f8aa0'; ctx.font = '12px "Press Start 2P", monospace';
        ctx.fillText(`regions surveyed: ${surveyed} / ${totalCells}`, DESIGN_WIDTH / 2, gBot + 80);
        const _leg = [['crown', 'great vaults'], ['guardian', 'guardian haunts'], ['waystation', 'road waystations'], ['hearth', 'the manor siege']];
        let _lx = DESIGN_WIDTH / 2 - 392; ctx.textAlign = 'left'; ctx.font = '12px Special Elite';
        for (const _e of _leg) { this._mapGlyph(ctx, _e[0], _lx, gBot + 100, 8, '#b0a585'); ctx.fillStyle = '#9a9078'; ctx.fillText(_e[1], _lx + 16, gBot + 104); _lx += 200; }
        ctx.fillStyle = '#6b6450'; ctx.fillText('(gold = already found)', _lx, gBot + 104); ctx.textAlign = 'center';
        ctx.restore();
    }

    drawCommandReference(attract = false) {
        const ctx = this.ctx;
        ctx.save();
        ctx.fillStyle = attract ? 'rgba(0,0,0,0)' : 'rgba(0, 0, 0, 0.82)';
        ctx.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
        const px = 120, py = 36, pw = 1680, ph = 924;
        ctx.fillStyle = 'rgba(18, 10, 7, 0.94)';
        ctx.strokeStyle = '#8af7ff';
        ctx.lineWidth = 6;
        ctx.fillRect(px, py, pw, ph);
        ctx.strokeRect(px, py, pw, ph);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff66b';
        ctx.font = '36px "Press Start 2P", monospace';
        ctx.fillText('COMMAND REFERENCE', DESIGN_WIDTH / 2, py + 74);

        const labelX = px + 40, detailX = px + 486, detailMaxW = (px + pw - 40) - detailX;
        const top = py + 116, bottom = py + ph - 56;
        const gapFactor = 0.32;
        // Pre-measure how many wrapped lines every detail needs, then pick a line height that fits the panel.
        ctx.font = '18px Special Elite';
        let totalLines = 0;
        const counts = COMMAND_LINES.map(([, detail]) => { const n = this.measureWrap(mobControls(detail), detailMaxW); totalLines += n; return n; });
        const lineH = Math.min(26, (bottom - top) / (totalLines + COMMAND_LINES.length * gapFactor));
        const cmdFont = `${Math.max(12, Math.round(lineH * 0.62))}px "Press Start 2P", monospace`;

        ctx.textAlign = 'left';
        let y = top + lineH;
        COMMAND_LINES.forEach(([command, detail], i) => {
            ctx.fillStyle = '#ff4778';
            ctx.font = cmdFont;
            ctx.fillText(mobControls(command), labelX, y);
            ctx.fillStyle = '#f3dfbd';
            ctx.font = '18px Special Elite';
            this.wrapText(mobControls(detail), detailX, y, detailMaxW, lineH);
            y += counts[i] * lineH + lineH * gapFactor;
        });

        ctx.textAlign = 'center';
        ctx.fillStyle = '#8af7ff';
        ctx.font = '16px "Press Start 2P", monospace';
        ctx.fillText(mobControls(attract ? 'PRESS SPACE TO START' : 'PRESS C / SPACE / ENTER / ESC TO RETURN'), DESIGN_WIDTH / 2, py + ph - 20);
        ctx.restore();
    }

    drawPauseOverlay() {
        const items = this.getPauseMenuItems();
        const outcome = this.getEstateOutcome();
        const grade = this.getHouseServiceGrade();
        const panelX = 460;
        const panelY = 76;
        const panelW = 1000;
        const panelH = 878;   // cleanly clears #music-hud footer safe zone
        this.pauseMenuRects = [];
        this.ctx.save();
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
        this.ctx.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
        this.ctx.strokeStyle = this.options.reducedFlashes ? '#8af7ff' : this.era.accent;
        this.ctx.lineWidth = 8;
        this.ctx.fillStyle = 'rgba(18, 10, 7, 0.95)';
        this.ctx.fillRect(panelX, panelY, panelW, panelH);
        this.ctx.strokeRect(panelX, panelY, panelW, panelH);
        this.ctx.save();
        this.ctx.globalAlpha = 0.18;
        drawSheetCell(this.ctx, this.assets.ui, 0, panelX + 40, panelY + 34, 180, 180);
        drawSheetCell(this.ctx, this.assets.ui, 1, panelX + panelW - 220, panelY + 34, 180, 180);
        this.ctx.restore();

        this.ctx.textAlign = 'center';
        this.ctx.fillStyle = '#fff66b';
        this.ctx.font = '46px "Press Start 2P", monospace';
        this.ctx.fillText('MANOR PAUSED', DESIGN_WIDTH / 2, panelY + 82);
        this.ctx.fillStyle = '#f3dfbd';
        this.ctx.font = '24px MedievalSharp';
        this.ctx.fillText('The Familiar suspends service by ancient household loophole.', DESIGN_WIDTH / 2, panelY + 126);

        const statsY = panelY + 162;
        const stats = [
            [`SCORE ${formatScore(this.score)}`, '#fff66b'],
            [`ROOM ${this.currentRoom + 1}/${ROOM_COUNT}`, '#8af7ff'],
            [`SERVICE ${this.getHouseServiceTotal()} - ${grade.title}`, grade.color],
            [`ESTATE ${this.getLoyaltyNet() >= 0 ? '+' : ''}${this.getLoyaltyNet()} - ${outcome.title}`, outcome.color]
        ];
        stats.forEach(([line, color], index) => {
            this.ctx.fillStyle = color;
            this.ctx.font = '16px "Press Start 2P", monospace';
            this.ctx.fillText(line, DESIGN_WIDTH / 2, statsY + index * 32);
        });

        const startY = panelY + 330;
        items.forEach((item, index) => {
            const x = panelX + 112;
            const y = startY + index * 72;
            const selected = index === this.pauseMenuIndex;
            this.pauseMenuRects.push({ x, y: y - 38, w: panelW - 224, h: 58, index });
            this.ctx.fillStyle = selected ? 'rgba(255, 246, 107, 0.16)' : 'rgba(0, 0, 0, 0.32)';
            this.ctx.strokeStyle = selected ? '#fff66b' : '#4d3440';
            this.ctx.lineWidth = selected ? 4 : 2;
            this.ctx.fillRect(x, y - 38, panelW - 224, 58);
            this.ctx.strokeRect(x, y - 38, panelW - 224, 58);
            this.ctx.textAlign = 'left';
            this.ctx.fillStyle = selected ? '#fff66b' : '#f3dfbd';
            this.ctx.font = '19px "Press Start 2P", monospace';
            this.ctx.fillText(`${selected ? '>' : ' '} ${item.label}`, x + 24, y - 5);
            this.ctx.fillStyle = '#bca989';
            this.ctx.font = '16px Special Elite';
            this.ctx.fillText(item.detail, x + 48, y + 24);
        });

        this.ctx.textAlign = 'center';
        this.ctx.fillStyle = '#8af7ff';
        this.ctx.font = '17px "Press Start 2P", monospace';
        this.ctx.fillText(mobControls('UP/DOWN SELECT     ENTER/SPACE CONFIRM     P/ESC RESUME'), DESIGN_WIDTH / 2, panelY + panelH - 60);
        this.ctx.fillStyle = '#bca989';
        this.ctx.font = '18px Special Elite';
        this.ctx.fillText('Pointer/touch also works on menu entries.', DESIGN_WIDTH / 2, panelY + panelH - 28);
        this.ctx.restore();
    }

    drawJourneys() {
        const ctx = this.ctx, m = this.journeyMenu || { index: 0, naming: false, name: [] };
        ctx.save();
        ctx.fillStyle = 'rgba(8,6,16,0.93)'; ctx.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
        ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = '#f3e6c0'; ctx.font = 'bold 56px Georgia, serif';
        ctx.fillText('JOURNEYS', DESIGN_WIDTH / 2, 120);
        ctx.font = '24px Georgia, serif'; ctx.fillStyle = '#b9c2dd';
        ctx.fillText('Name a journey and the house keeps it between eras \u2014 return any time to continue your service.', DESIGN_WIDTH / 2, 164);
        const journeys = listJourneys();
        if (m.naming) {
            ctx.fillStyle = '#f3e6c0'; ctx.font = 'bold 32px Georgia, serif';
            ctx.fillText('NAME YOUR JOURNEY', DESIGN_WIDTH / 2, 380);
            const shown = (m.name && m.name.length) ? m.name.join('') : '';
            ctx.font = 'bold 66px "Courier New", monospace'; ctx.fillStyle = '#ffd76a';
            ctx.fillText((shown || ' ') + '\u2588', DESIGN_WIDTH / 2, 480);
            ctx.font = '22px Georgia, serif'; ctx.fillStyle = '#b9c2dd';
            ctx.fillText(mobControls('UP / DOWN change letter      LEFT / RIGHT move      SPACE begin      BACKSPACE delete      ESC cancel'), DESIGN_WIDTH / 2, 580);
            ctx.restore(); return;
        }
        const total = journeys.length + 1;
        const top = 280, rowH = 62;
        if (!journeys.length) { ctx.fillStyle = '#8a93ad'; ctx.font = 'italic 24px Georgia, serif'; ctx.fillText('(no saved journeys yet \u2014 choose + NEW JOURNEY to begin one)', DESIGN_WIDTH / 2, top - 36); }
        ctx.font = '30px "Courier New", monospace';
        for (let i = 0; i < total; i++) {
            const y = top + i * rowH;
            const sel = i === (((m.index % total) + total) % total);
            if (sel) { ctx.fillStyle = 'rgba(255,215,106,0.16)'; ctx.fillRect(DESIGN_WIDTH / 2 - 600, y - 38, 1200, 52); }
            ctx.fillStyle = sel ? '#ffd76a' : '#dfe6f5';
            if (i < journeys.length) {
                const j = journeys[i];
                const nm = (j.name || '?').toString().slice(0, 12).padEnd(12, ' ');
                const st = (j.stage || '?').toString().slice(0, 18).padEnd(18, ' ');
                ctx.fillText(`${sel ? '\u25B8 ' : '  '}${nm}   ${st}   ${formatScore(j.score || 0)}`, DESIGN_WIDTH / 2, y);
            } else {
                ctx.fillText(`${sel ? '\u25B8 ' : '  '}+ NEW JOURNEY`, DESIGN_WIDTH / 2, y);
            }
        }
        ctx.font = '22px Georgia, serif'; ctx.fillStyle = '#b9c2dd';
        ctx.fillText(mobControls('UP / DOWN select      SPACE continue / new      DELETE erase      ESC back to title'), DESIGN_WIDTH / 2, 948);
        ctx.restore();
    }
    drawInitialsEntry() {
        const entry = this.initialEntry;
        this.ctx.save();
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.86)';
        this.ctx.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
        this.ctx.textAlign = 'center';
        this.ctx.fillStyle = '#fff66b';
        this.ctx.font = '44px "Press Start 2P", monospace';
        this.ctx.fillText('YOU MADE THE TOP 20', DESIGN_WIDTH / 2, 180);
        this.ctx.fillStyle = '#f3dfbd';
        this.ctx.font = '24px "Press Start 2P", monospace';
        this.ctx.fillText(`SCORE ${formatScore(this.pendingScoreEntry?.score || 0)}`, DESIGN_WIDTH / 2, 250);
        this.ctx.fillText(`MUNDANE ${this.pendingScoreEntry?.mundane || 0}   ARCANE ${this.pendingScoreEntry?.arcane || 0}   SERVICE ${this.pendingScoreEntry?.service || 0}`, DESIGN_WIDTH / 2, 300);
        this.ctx.fillText(`${this.pendingScoreEntry?.serviceGrade || 'HOUSE SERVICE'}   STAGE ${this.pendingScoreEntry?.stage || this.era.label}`, DESIGN_WIDTH / 2, 346);
        for (let i = 0; i < 3; i++) {
            const x = DESIGN_WIDTH / 2 - 150 + i * 150;
            this.ctx.fillStyle = i === entry.index ? '#ff4778' : '#8af7ff';
            this.ctx.strokeStyle = i === entry.index ? '#fff66b' : '#36515c';
            this.ctx.lineWidth = 6;
            this.ctx.strokeRect(x - 52, 420, 104, 112);
            this.ctx.font = '66px "Press Start 2P", monospace';
            this.ctx.fillText(entry.letters[i], x, 500);
            if (i === entry.index) {
                this.ctx.font = '28px "Press Start 2P", monospace';
                this.ctx.fillText('▲', x, 390);
                this.ctx.fillText('▼', x, 575);
            }
        }
        this.ctx.fillStyle = '#bca989';
        this.ctx.font = '22px Special Elite';
        this.ctx.fillText(mobControls('ROTARY INITIAL ENTRY: UP/DOWN changes letter, LEFT/RIGHT moves, SPACE confirms.'), DESIGN_WIDTH / 2, 690);
        this.ctx.fillText(mobControls('Finish the third letter with SPACE or ENTER to post your score.'), DESIGN_WIDTH / 2, 730);
        this.drawHighScoreMini(570, 790);
        this.ctx.restore();
    }

    drawHighScoreMini(x, y) {
        this.ctx.save();
        this.ctx.textAlign = 'left';
        this.ctx.fillStyle = '#ff4778';
        this.ctx.font = '16px "Press Start 2P", monospace';
        this.ctx.fillText('CURRENT BOARD', x, y);
        this.highScores.slice(0, 5).forEach((entry, index) => {
            this.ctx.fillStyle = '#f3dfbd';
            this.ctx.fillText(`${index + 1}. ${entry.initials} ${formatScore(entry.score)} ${entry.stage}`, x, y + 36 + index * 30);
        });
        this.ctx.restore();
    }

    drawPossessionOverlay() {
        const effect = POSSESSION_EFFECTS[this.era.id] || POSSESSION_EFFECTS.medieval;
        const flashScale = this.options.reducedFlashes ? 0.42 : 1;
        const pulse = (0.5 + Math.sin(Date.now() / 95) * 0.5) * flashScale;
        this.ctx.fillStyle = `${effect.aura}${this.options.reducedFlashes ? '18' : '2d'}`;
        this.ctx.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
        this.ctx.strokeStyle = effect.aura;
        this.ctx.lineWidth = 8 + pulse * 10;
        this.ctx.strokeRect(8, 8, DESIGN_WIDTH - 16, DESIGN_HEIGHT - 16);
        this.ctx.save();
        this.ctx.globalAlpha = 0.22 + pulse * 0.18;
        this.ctx.strokeStyle = effect.spark;
        this.ctx.lineWidth = 3;
        for (let i = 0; i < 18; i++) {
            const y = 130 + i * 52;
            this.ctx.beginPath();
            this.ctx.moveTo(0, y);
            for (let x = 0; x < DESIGN_WIDTH; x += 160) this.ctx.lineTo(x + 80, y + Math.sin(Date.now() / 130 + i + x) * 24);
            this.ctx.stroke();
        }
        this.ctx.restore();
        this.ctx.fillStyle = 'white';
        this.ctx.font = 'bold 40px Special Elite';
        this.ctx.textAlign = 'center';
        this.ctx.fillText(`MENTALLY GRABBED BY ${this.era.pronoun}!`, DESIGN_WIDTH / 2, 82);
        this.ctx.fillStyle = effect.eye;
        this.ctx.font = '22px Special Elite';
        this.ctx.fillText(`${effect.name.toUpperCase()} - fur frizzed, eyes lit, controls disputed`, DESIGN_WIDTH / 2, 116);
    }

    drawCompletionOverlay() {
        const dead = !!this.runDead;
        const outcome = this.getEstateOutcome();
        const serviceGrade = this.getHouseServiceGrade();
        const serviceTotal = this.getHouseServiceTotal();
        const net = this.getLoyaltyNet();
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.66)';
        this.ctx.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
        this.ctx.save();
        this.ctx.globalAlpha = 0.48;
        drawSheetCell(this.ctx, this.assets.titleArt, 0, DESIGN_WIDTH / 2 - 430, 72, 860, 484);
        this.ctx.restore();

        this.ctx.save();
        this.ctx.fillStyle = 'rgba(18, 10, 7, 0.92)';
        this.ctx.strokeStyle = outcome.color;
        this.ctx.lineWidth = 6;
        this.ctx.fillRect(330, 84, 1260, 856);
        this.ctx.strokeRect(330, 84, 1260, 856);

        this.ctx.textAlign = 'center';
        this.ctx.fillStyle = '#f3dfbd';
        this.ctx.font = '54px MedievalSharp';
        this.ctx.fillText(dead ? 'THE NINTH LIFE IS SPENT' : 'FAMILIAR DUTIES DISCHARGED', DESIGN_WIDTH / 2, 205);
        this.ctx.font = '28px "Press Start 2P", monospace';
        this.ctx.fillStyle = '#fff66b';
        this.ctx.fillText(`FINAL SCORE ${formatScore(this.score)}   SECRETS ${this.secretsFound}`, DESIGN_WIDTH / 2, 270);

        this.ctx.fillStyle = outcome.color;
        this.ctx.font = '31px "Press Start 2P", monospace';
        this.ctx.fillText(outcome.title, DESIGN_WIDTH / 2, 348);
        this.ctx.fillStyle = '#f3dfbd';
        this.ctx.font = '22px Special Elite';
        this.wrapText(outcome.text, DESIGN_WIDTH / 2 - 480, 396, 960, 30, 'center');

        this.ctx.fillStyle = serviceGrade.color;
        this.ctx.font = '24px "Press Start 2P", monospace';
        this.ctx.fillText(`HOUSE SERVICE: ${serviceGrade.title}`, DESIGN_WIDTH / 2, 512);

        // v11.50: kernel-rated run mastery stars (lives remaining + house service total)
        const masteryStars = (typeof ffx_star_rating === 'function')
            ? ffx_star_rating(this.lives ?? 0, serviceTotal)
            : (this.lives >= 7 && serviceTotal >= 115 ? 3 : (this.lives >= 4 || serviceTotal >= 60 ? 2 : 1));
        const starGlyph = (typeof FFX_KERNEL !== 'undefined' && FFX_KERNEL.stars_text)
            ? FFX_KERNEL.stars_text(masteryStars) : ('\u2605'.repeat(masteryStars) + '\u2606'.repeat(3 - masteryStars));
        this.ctx.fillStyle = '#fff66b';
        this.ctx.font = '32px "Press Start 2P", monospace';
        this.ctx.fillText(`RUN MASTERY  ${starGlyph}`, DESIGN_WIDTH / 2, 548);
        this.runMasteryStars = masteryStars;


        const statY = 572;
        const stats = [
            ['MUNDANE', this.concernScore.mundane, '#ffd36e'],
            ['ARCANE', this.concernScore.arcane, '#8af7ff'],
            ['SERVICE', serviceTotal, serviceGrade.color],
            ['ESTATE', `${net >= 0 ? '+' : ''}${net}`, outcome.color],
            ['HELPED', this.loyalty.helped, '#9cffd0'],
            ['SECRETS', this.secretsFound, '#fff66b']
        ];
        stats.forEach(([label, value, color], index) => {
            const x = 378 + index * 194;
            this.ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
            this.ctx.strokeStyle = color;
            this.ctx.lineWidth = 3;
            this.ctx.fillRect(x, statY, 170, 118);
            this.ctx.strokeRect(x, statY, 170, 118);
            this.ctx.fillStyle = color;
            this.ctx.font = '14px "Press Start 2P", monospace';
            this.ctx.fillText(label, x + 85, statY + 36);
            this.ctx.fillStyle = '#f3dfbd';
            this.ctx.font = '26px "Press Start 2P", monospace';
            this.ctx.fillText(String(value), x + 85, statY + 84);
        });

        const relicCount = (this.inventory && this.inventory.relics) ? Object.values(this.inventory.relics).filter(Boolean).length : 0;
        const regionsSeen = this.mapRegionsSeen ? this.mapRegionsSeen.size : 0;
        const newBest = this.score > (this.runStartBest || 0);
        this.ctx.textAlign = 'center';
        this.ctx.font = '17px \"Press Start 2P\", monospace';
        this.ctx.fillStyle = '#cdbd99';
        this.ctx.fillText(`RELICS ${relicCount}    REGIONS SURVEYED ${regionsSeen}    BEST ${formatScore(newBest ? this.score : this.bestScore)}${newBest ? '   \u2605 NEW BEST \u2605' : ''}`, DESIGN_WIDTH / 2, 700);
        this.ctx.fillStyle = '#bca989';
        this.ctx.font = '23px Special Elite';
        const faithfulLine = this.loyalty.prosperity >= this.loyalty.ruin
            ? `Service note: ${serviceGrade.text} Prosperity ${this.loyalty.prosperity} outpaced ruin ${this.loyalty.ruin}; the Familiar leaves stores, mills, kitchens, and ordinary folk less doomed than expected. Harmed folk ${this.loyalty.harmed}, harvest ${this.loyalty.harvest}, war pressure ${this.loyalty.military}.`
            : `Service note: ${serviceGrade.text} Ruin ${this.loyalty.ruin} overtook prosperity ${this.loyalty.prosperity}; possession and aristocratic orders left the estate closer to famine, patrols, and overrun roads. Harmed folk ${this.loyalty.harmed}, harvest ${this.loyalty.harvest}, war pressure ${this.loyalty.military}.`;
        this.wrapText(faithfulLine, DESIGN_WIDTH / 2 - 500, 742, 1000, 30, 'center');
        if (this.eraGrades && this.eraGrades.length) {                  // per-era House Service report card across the whole run
            const eg = this.eraGrades, cellW = 300, rowW = eg.length * cellW, sx = DESIGN_WIDTH / 2 - rowW / 2, ry = 818;
            this.ctx.textAlign = 'center';
            this.ctx.fillStyle = 'rgba(205,189,153,0.55)'; this.ctx.font = '500 16px Georgia, serif';
            this.ctx.fillText('\u2014  House Service, era by era  \u2014', DESIGN_WIDTH / 2, ry - 18);
            for (let i = 0; i < eg.length; i++) {
                const cx = sx + i * cellW + cellW / 2, gr = eg[i].grade || {};
                this.ctx.fillStyle = '#e8d9b8'; this.ctx.font = '600 19px Georgia, serif';
                this.ctx.fillText(eg[i].era, cx, ry + 6);
                this.ctx.fillStyle = gr.color || '#cdbd99'; this.ctx.font = '17px Special Elite';
                this.ctx.fillText(gr.title || '', cx, ry + 34);
                if (i > 0) { this.ctx.strokeStyle = 'rgba(205,189,153,0.22)'; this.ctx.lineWidth = 1; this.ctx.beginPath(); this.ctx.moveTo(sx + i * cellW, ry - 8); this.ctx.lineTo(sx + i * cellW, ry + 28); this.ctx.stroke(); }
            }
        }
        this.ctx.fillStyle = '#8af7ff';
        this.ctx.font = '18px "Press Start 2P", monospace';
        this.ctx.fillText('HIGH SCORE ENTRY FOLLOWS IF THE BOARD DEEMS YOU WORTHY', DESIGN_WIDTH / 2, 885);
        this.ctx.restore();
    }

    drawEstateConditionOverlay() {
        const cond = this.estateCondition ?? 0.44;
        const prosper = Math.max(0, (cond - 0.55) * 2.2);
        const decay = Math.max(0, (0.45 - cond) * 2.2);
        if (prosper < 0.02 && decay < 0.02) return;
        const ctx = this.ctx;
        const now = performance.now() / 1000;
        ctx.save();
        if (prosper > 0) {
            const glow = ctx.createRadialGradient(DESIGN_WIDTH / 2, DESIGN_HEIGHT * 0.42, 180, DESIGN_WIDTH / 2, DESIGN_HEIGHT * 0.42, DESIGN_WIDTH * 0.72);
            glow.addColorStop(0, `rgba(255, 226, 150, ${(0.11 * prosper).toFixed(3)})`);
            glow.addColorStop(1, 'rgba(255, 208, 120, 0)');
            ctx.fillStyle = glow;
            ctx.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
            for (let i = 0; i < 24; i++) {
                const mx = (i * 137.5 + Math.sin(now * 0.3 + i) * 46) % DESIGN_WIDTH;
                const my = DESIGN_HEIGHT - ((now * 26 + i * 90) % (DESIGN_HEIGHT + 120));
                ctx.globalAlpha = 0.5 * prosper * (0.45 + 0.55 * Math.sin(now * 1.3 + i));
                ctx.fillStyle = '#fff0b4';
                ctx.fillRect(mx, my, 3, 3);
            }
            ctx.globalAlpha = 1;
        }
        if (decay > 0) {
            ctx.fillStyle = `rgba(44, 50, 62, ${(0.16 * decay).toFixed(3)})`;
            ctx.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
            const vig = ctx.createRadialGradient(DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2, DESIGN_HEIGHT * 0.32, DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2, DESIGN_WIDTH * 0.74);
            vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
            vig.addColorStop(1, `rgba(0, 0, 0, ${(0.42 * decay).toFixed(3)})`);
            ctx.fillStyle = vig;
            ctx.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
            for (let i = 0; i < 28; i++) {
                const mx = (i * 97 + now * 16 + Math.sin(now * 0.5 + i) * 30) % DESIGN_WIDTH;
                const my = (now * 20 + i * 70) % (DESIGN_HEIGHT + 100);
                ctx.globalAlpha = 0.55 * decay;
                ctx.fillStyle = '#15110e';
                ctx.fillRect(mx, my, 4, 4);
            }
            ctx.globalAlpha = 1;
        }
        ctx.restore();
    }

    drawInterludeOverlay() {
        const it = this.interlude;
        if (!it) return;
        const ctx = this.ctx;
        ctx.save();
        ctx.fillStyle = 'rgba(6,4,10,0.9)';
        ctx.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#e8d9b8';
        ctx.font = '28px Special Elite';
        ctx.fillText(`${it.era.label} \u2014 ${it.era.estate}`, DESIGN_WIDTH / 2, 220);
        ctx.font = '20px Special Elite';
        ctx.fillStyle = '#bfae8e';
        ctx.fillText('HOUSEHOLD SERVICE COMPLETE', DESIGN_WIDTH / 2, 262);
        // grade
        ctx.fillStyle = it.grade.color; ctx.font = '46px Special Elite';
        ctx.fillText(it.grade.title, DESIGN_WIDTH / 2, 360);
        ctx.fillStyle = '#d8cbb0'; ctx.font = '18px Special Elite';
        this.wrapText(it.grade.text, DESIGN_WIDTH / 2, 398, 1180, 26, 'center');
        // estate outcome
        ctx.fillStyle = it.outcome.color; ctx.font = '40px Special Elite';
        ctx.fillText(it.outcome.title, DESIGN_WIDTH / 2, 540);
        ctx.fillStyle = '#d8cbb0'; ctx.font = '18px Special Elite';
        this.wrapText(it.outcome.text, DESIGN_WIDTH / 2, 578, 1180, 26, 'center');
        ctx.fillStyle = it.traitor ? '#ff8aa0' : '#9cffd0'; ctx.font = '20px Special Elite';
        ctx.fillText(it.traitor ? 'You move on still a traitor. A new lord, a new temptation.' : 'You move on in good faith. A new house, a new master to weigh.', DESIGN_WIDTH / 2, 700);
        if (it.era.epigraph) {
            ctx.fillStyle = '#a89576'; ctx.font = 'italic 17px Special Elite';
            ctx.fillText(`\u201C${it.era.epigraph}\u201D  \u2014 ${it.era.epigraphBy}`, DESIGN_WIDTH / 2, 752);
        }
        // Clergy (KJV) if the run leaned mundane service, the occult (Milton) if it leaned arcane — per the creative mandate.
        const arcaneLean = (this.concernScore?.arcane || 0) >= (this.concernScore?.mundane || 0);
        const verse = arcaneLean ? it.era.occultVerse : it.era.clergyVerse;
        const verseBy = arcaneLean ? it.era.occultBy : it.era.clergyBy;
        if (verse) {
            ctx.fillStyle = arcaneLean ? '#b7a4e0' : '#cdbfa6'; ctx.font = 'italic 16px Special Elite';
            ctx.fillText(`\u201C${verse}\u201D  \u2014 ${verseBy}`, DESIGN_WIDTH / 2, 782);
        }
        if (it.timer > 0.8) {
            ctx.fillStyle = '#fff66b'; ctx.font = '22px "Press Start 2P", monospace';
            ctx.globalAlpha = 0.6 + 0.4 * Math.sin(it.timer * 4);
            ctx.fillText(mobControls('PRESS SPACE TO CONTINUE'), DESIGN_WIDTH / 2, 840);
            ctx.globalAlpha = 1;
        }
        ctx.restore();
    }

    drawBossBanner() {
        const B = this.bossBanner; if (!B) return;
        const t = (Date.now() - B.start) / 1000;
        if (t >= B.max) { this.bossBanner = null; return; }
        let a = 1;
        if (t < 0.45) a = t / 0.45; else if (t > B.max - 0.95) a = Math.max(0, (B.max - t) / 0.95);
        const ctx = this.ctx, cx = DESIGN_WIDTH / 2, cy = 168, halfW = 470;
        ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(10,8,14,0.6)'; ctx.fillRect(cx - halfW, cy - 46, halfW * 2, 96);
        ctx.strokeStyle = B.tint; ctx.lineWidth = 2; ctx.strokeRect(cx - halfW, cy - 46, halfW * 2, 96);
        ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = 1; ctx.strokeRect(cx - halfW + 4, cy - 42, halfW * 2 - 8, 88);
        ctx.fillStyle = 'rgba(205,189,153,0.82)'; ctx.font = '500 17px Georgia, serif';
        ctx.fillText(B.mode === 'fall' ? '\u2726   a warden of the house falls   \u2726' : '\u2726   a warden of the house wakes   \u2726', cx, cy - 16);
        ctx.fillStyle = B.tint; ctx.font = '700 38px Georgia, serif';
        ctx.fillText(B.name, cx, cy + 28);
        ctx.restore();
    }

    drawRegionAtmosphere() {
        // Per-region ATMOSPHERE so each band feels distinct as you traverse it: creeping crypt fog that closes vision,
        // wind streaks scudding the heights, a hot ember-haze rising from the deep, cold motes drifting the firmament.
        // Pure screen-space overlay (no physics), perf-gated, and kept moderate so play stays readable.
        if (this.perfLevel >= 2 || !this.player) return;
        const region = this.regionLabelAt(this.player.x, this.player.y);
        const ctx = this.ctx, W = DESIGN_WIDTH, H = DESIGN_HEIGHT, t = Date.now() / 1000;
        ctx.save();
        if (region === 'The Crypt & Cellars' || region === 'The Buried Road') {
            const vg = ctx.createRadialGradient(W / 2, H * 0.52, H * 0.2, W / 2, H * 0.52, H * 0.74);
            vg.addColorStop(0, 'rgba(10,8,14,0)'); vg.addColorStop(0.68, 'rgba(10,8,14,0.22)'); vg.addColorStop(1, 'rgba(6,4,9,0.58)');
            ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
            for (let i = 0; i < 4; i++) { const fy = H * (0.25 + i * 0.18), drift = ((t * (8 + i * 4) + i * 400) % (W + 600)) - 300; const g = ctx.createRadialGradient(drift, fy, 0, drift, fy, 260); g.addColorStop(0, 'rgba(120,128,140,0.14)'); g.addColorStop(1, 'rgba(120,128,140,0)'); ctx.fillStyle = g; ctx.fillRect(drift - 260, fy - 120, 520, 240); }
        } else if (region === 'The Spires & Rooftops' || region === 'The Coach-Road Heights') {
            ctx.globalAlpha = 0.12; ctx.strokeStyle = '#dce8f2'; ctx.lineWidth = 2;
            for (let i = 0; i < 14; i++) { const sy = (i * 83) % H, sp = ((t * 420 + i * 140) % (W + 300)) - 150; ctx.beginPath(); ctx.moveTo(sp, sy); ctx.lineTo(sp + 90, sy - 14); ctx.stroke(); }
            ctx.globalAlpha = 1;
        } else if (region === 'The Exotic Sub-Deep' || region === 'The False Bottom') {
            const hz = ctx.createLinearGradient(0, H, 0, 0); hz.addColorStop(0, 'rgba(255,90,30,0.16)'); hz.addColorStop(0.5, 'rgba(255,60,40,0.05)'); hz.addColorStop(1, 'rgba(255,60,40,0)');
            ctx.fillStyle = hz; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#ffb86a';
            for (let i = 0; i < 16; i++) { const ex = (i * 127 + (t * 30) % 200) % W, ey = H - ((t * (60 + i * 8) + i * 200) % (H + 200)); ctx.globalAlpha = 0.5 * Math.max(0, ey / H); ctx.beginPath(); ctx.arc(ex, ey, 1.5 + (i % 3), 0, Math.PI * 2); ctx.fill(); }
            ctx.globalAlpha = 1;
        } else if (region === 'The Aether Marches' || region === 'The False Firmament' || region === 'The Upper Air') {
            ctx.fillStyle = '#cfe6ff';
            for (let i = 0; i < 18; i++) { const mx = (i * 111 + (t * 12) % 180) % W, my = ((t * (14 + i * 3) + i * 150) % (H + 100)) - 50, tw = 0.4 + 0.4 * Math.sin(t * 2 + i); ctx.globalAlpha = 0.4 * tw; ctx.beginPath(); ctx.arc(mx, my, 1.4 + (i % 2), 0, Math.PI * 2); ctx.fill(); }
            ctx.globalAlpha = 1;
        }
        ctx.restore();
    }
    drawRasterOverlay() {
        if (!this.options.scanlines || this.perfLevel >= 2) return;
        // The scanline/vignette pattern is static, so bake it once into an offscreen canvas (keyed by accent)
        // and blit a single image each frame instead of ~590 fillRect calls.
        if (!this._scanCanvas || this._scanAccent !== this.era.accent) {
            const c = this._scanCanvas || (this._scanCanvas = document.createElement('canvas'));
            c.width = DESIGN_WIDTH; c.height = DESIGN_HEIGHT;
            const g = c.getContext('2d');
            g.clearRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
            g.globalAlpha = 0.22; g.fillStyle = '#000';
            for (let y = 0; y < DESIGN_HEIGHT; y += 4) g.fillRect(0, y, DESIGN_WIDTH, 2);
            g.globalAlpha = 0.11; g.fillStyle = this.era.accent;
            for (let x = 0; x < DESIGN_WIDTH; x += 6) g.fillRect(x, 0, 1, DESIGN_HEIGHT);
            const vignette = g.createRadialGradient(DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2, 250, DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2, 1050);
            vignette.addColorStop(0, 'rgba(0,0,0,0)');
            vignette.addColorStop(1, 'rgba(0,0,0,0.45)');
            g.globalAlpha = 1; g.fillStyle = vignette;
            g.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
            this._scanAccent = this.era.accent;
        }
        this.ctx.drawImage(this._scanCanvas, 0, 0);
    }

    wrapText(text, x, y, maxWidth, lineHeight, align = 'left', measureOnly = false) {
        const previousAlign = this.ctx.textAlign;
        this.ctx.textAlign = align;
        const words = String(text || '').split(' ');
        let line = '';
        const anchorX = x;
        for (let n = 0; n < words.length; n++) {
            const testLine = `${line}${words[n]} `;
            if (this.ctx.measureText(testLine).width > maxWidth && n > 0) {
                if (!measureOnly) this.ctx.fillText(line.trim(), anchorX, y);
                line = `${words[n]} `;
                y += lineHeight;
            } else line = testLine;
        }
        if (!measureOnly) this.ctx.fillText(line.trim(), anchorX, y);
        this.ctx.textAlign = previousAlign;
        return y + lineHeight; // y baseline for the next block
    }

    measureWrap(text, maxWidth) {
        // Count the lines wrapText would produce for `text` at the current ctx.font (no drawing).
        const words = String(text).split(' ');
        let line = '', lines = 1;
        for (let n = 0; n < words.length; n++) {
            const testLine = `${line}${words[n]} `;
            if (this.ctx.measureText(testLine).width > maxWidth && n > 0) { lines++; line = `${words[n]} `; }
            else line = testLine;
        }
        return lines;
    }
}
