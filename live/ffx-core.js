'use strict';
const GAME_VERSION = 'v12.30';
// ── v11.50 dual-path: run mastery stars (mirrors tools/wasm/ffx_kernel.c) ──
const FFX_KERNEL = {
  start_lives() { return 9; },
  star_rating(lives_left, service_total) {
    const L = lives_left >>> 0;
    const s = service_total | 0;
    // 3★: 7+ lives and MODEL+ service (>=115); 2★: 4+ lives or ADEQUATE+ (>=60); else 1★
    if (L >= 7 && s >= 115) return 3;
    if (L >= 4 || s >= 60) return 2;
    return 1;
  },
  stars_text(n) {
    const k = Math.max(1, Math.min(3, n | 0));
    return '\u2605'.repeat(k) + '\u2606'.repeat(3 - k);
  },
};
function ffx_star_rating(lives_left, service_total) {
  return FFX_KERNEL.star_rating(lives_left, service_total);
}

// Tiny WebAssembly module: one native pass over packed entity positions producing a per-entity cull mask
// (bit0 = inside the player-centered update box, bit1 = inside the camera draw box). Pure JS fallback below.
const CULL_WASM_B64 = 'AGFzbQEAAAABDQFgCX99fX19fX19fQADAgEABQMBAAMHFQIGbWVtb3J5AgAIY3VsbE1hc2sAAAqTAQGQAQMCfwR9AX9BACEJAkADQCAJIABPDQEgCUEIbCEKIAoqAgAhCyAKQQRqKgIAIQwgCyABk4shDSAMIAKTiyEOQQAhDyANIANdIA4gBF1xBEAgD0EBciEPCyALIAVgIAsgB19xIAwgBmAgDCAIX3FxBEAgD0ECciEPC0GAgAggCWogDzoAACAJQQFqIQkMAAsLCw==';
function loadCullWasm() {
    try {
        const bin = Uint8Array.from(atob(CULL_WASM_B64), c => c.charCodeAt(0));
        const inst = new WebAssembly.Instance(new WebAssembly.Module(bin), {});
        return { fn: inst.exports.cullMask, xy: new Float32Array(inst.exports.memory.buffer, 0, 16384 * 2), mask: new Uint8Array(inst.exports.memory.buffer, 131072, 65536) };
    } catch (e) { return null; }
}
// In-place array compaction (no per-frame allocation, unlike Array.filter which builds a fresh array each frame).
function compactInPlace(arr, keep) { let w = 0; for (let r = 0; r < arr.length; r++) { if (keep(arr[r])) arr[w++] = arr[r]; } arr.length = w; }
const KEEP_LIVE = o => o.life > 0;
const KEEP_DROP = d => !d.collected && d.life > 0;

const DESIGN_WIDTH = 1920;
const DESIGN_HEIGHT = 1080;
const ROOM_WIDTH = 800;
const MANOR_ROOM_COUNT = 96;
const EXTERIOR_SCREEN_COUNT = 128;
const MANOR_INTERIOR_WIDTH = MANOR_ROOM_COUNT * ROOM_WIDTH;
const EXTERIOR_WORLD_WIDTH = EXTERIOR_SCREEN_COUNT * ROOM_WIDTH;
const WORLD_WIDTH = MANOR_INTERIOR_WIDTH + EXTERIOR_WORLD_WIDTH;
const ROOM_COUNT = MANOR_ROOM_COUNT + EXTERIOR_SCREEN_COUNT;
const WORLD_TOP = -20500;      // item A: exotic SKY octupled \u2014 ceiling pushed far above the firmament (meter conceals the true height)
const WORLD_BOTTOM = 53400;    // item A: exotic SUB-DEEP octupled \u2014 a vast Super-Metroid descent (kill-zone sits below)
const HEIGHT_CEIL = -4900;      // top of the NORMAL heights; the breakable firmament barrier sits along here
const EXOTIC_SKY_TOP = -20300;  // item A: ceiling of the octupled exotic sky realm (above the firmament barrier)
const DEEP_FLOOR_Y = 4600;      // manor bedrock pushed far down so the deep crypt extends a long way below
const BEDROCK_SEAL_Y = 4980;    // the breakable structural-bedrock layer (smash DOWN through it to go deeper)
const EXOTIC_DEEP_FLOOR_Y = 53000;
const FALSE_DEEP_FLOOR_Y = EXOTIC_DEEP_FLOOR_Y + 24000;
const FALSE_HEIGHT_CEIL = EXOTIC_SKY_TOP - 24000; // undocumented FALSE exo-HEIGHT, a quarter higher; the true ceiling-kill (the height meter still ends at WORLD_TOP, so this layer reads as 'top') // undocumented FALSE exo-deep, 25% deeper; the true kill-floor (the depth meter still ends at WORLD_BOTTOM, so this layer reads as 'bottom') // item A: floor of the octupled exotic sub-deep \u2014 ~8x deeper (kill-zone sits below)
// The great dragon-class beasts (heights, road skies, and the exotic realms) are delightfully hard to bring down, so
// their kill value is multiplied by this over a normal miniboss. Applied in spawnMinibosses' make() to every dragon-flagged foe.
const DRAGON_SCORE_MULT = 8;
const FLOOR_Y = 920;

const ERA_DATA = [
    {
        id: 'medieval',
        label: '1485 AD',
        estate: 'Castle Mothgoblet',
        ruler: 'Lady Ysabel Mothgoblet',
        role: 'Lady of the House - witch, widow, accountant of curses',
        pronoun: 'HER LADYSHIP',
        rulerSex: 'f',
        inspiration: 'Chaucerian fabliaux, Reynard trickster tales, late medieval jest-books',
        need: 'Recover the Silver Eyeball before the bishop notices it blinking in the soup.',
        needItem: 'silver eyeball',
        needItems: ['silver eyeball', 'weeping reliquary', "bishop's curse-ledger"],
        epigraph: 'Whan that Aprille with his shoures soote\u2026',
        epigraphBy: 'Geoffrey Chaucer',
        lynwoodNote: 'The old folk still speak of the Lances of Lynwood \u2014 the blue crosslet on argent \u2014 and of young Sir Eustace, who held his orphaned nephew Arthur\u2019s lands against their own grasping kinsman, Fulk Clarenham. \u201CThe house of Lynwood had long been famed for loyalty, which had often cost them dear.\u201D',
        clergyVerse: 'Pride goeth before destruction.',
        clergyBy: 'KJV, Proverbs 16:18',
        occultVerse: 'The mind is its own place.',
        occultBy: 'Milton, Paradise Lost',
        accent: '#b33a55',
        familiarAsset: 'familiar-medieval',
        backgroundAsset: 'bg-medieval',
        portraitAsset: 'portrait-medieval-lady',
        guests: ['Mistress Alys Brome, alewife of alarming prophecies', 'Jan van Foldt, Flemish tapestry factor who keeps unfolding', 'Sir Osric Clatterhelm, hollow knight and unpaid tenant'],
        visualIdentity: {
            manor: 'sooty Norman stone keeps, rush-strewn halls, chapel lofts, damp kitchens, crenellated servant stairs',
            exterior: 'walled bailey, sheep-cropped commons, plague-cross lanes, thorn woods, muddy pilgrim road, abbey ruins',
            palette: ['#100b0a', '#352117', '#5d4637', '#7d8a62', '#b33a55'],
            sky: ['#141923', '#232434', '#2b1d20', '#12080a'],
            manorCells: [0, 1, 2, 3],
            exteriorCells: [0, 1, 2, 3],
            terrainOffset: 0
        },
        intro: "Familiar, stretch yourself useful. The bishop is dining at seven, the soup is judging me, and my silver eyeball has rolled into the architecture.",
        pickup: "Excellent. If the bishop asks, it is a devotional pearl with opinions.",
        possession: ["Left, beast! No, my left. The other treason!", "Jump as if Heaven charged admission!", "Stretch less like a miracle and more like staff!", "Bite the hollow knight. Politely, we're not Saxons.", "Onward — to court like Reynard, and just as confidently guilty!", "Mind the Green Knight's wager; necks are non-refundable.", "Down, familiar, to the undercroft — the tithe-barn accounts and I are no longer on speaking terms.", "Up, up! The relic-pedlar swears this is a saint’s elbow; I have my doubts, and so does the saint.", "Mind the reeve! He counts hens the way I count enemies — twice, and with feeling.", "Onward, before the plague-doctor returns; his beak is long and his bill is longer."]
    },
    {
        id: 'tudor',
        label: '1589 AD',
        estate: 'Spoonwick Hall',
        ruler: 'Dame Prudence Spoonwick',
        role: 'Lady of the House - witch, hostess, cutlery tyrant',
        pronoun: 'HER LADYSHIP',
        rulerSex: 'f',
        inspiration: 'Scoggin jests, Merry Tales, Nasreddin-like court foolery, Rabelaisian appetite',
        need: 'Fetch the Parliamentary Spoon; it has more backbone than the guests.',
        needItem: 'parliamentary spoon',
        needItems: ['parliamentary spoon', "queen's confiscated astrolabe", 'sealed writ of attainder'],
        epigraph: 'Uneasy lies the head that wears a crown.',
        epigraphBy: 'William Shakespeare',
        lynwoodNote: 'In the gatehouse hangs a moth-eaten pennon, a faded blue crosslet \u2014 last relic of the Lances of Lynwood. The drawbridge sat unraised so long that grass grew it fast to the ground, and only the old seneschal\u2019s flower-beds still remember the name.',
        clergyVerse: 'The race is not to the swift.',
        clergyBy: 'KJV, Ecclesiastes 9:11',
        occultVerse: 'Better to reign in Hell than serve in Heaven.',
        occultBy: 'Milton, Paradise Lost',
        accent: '#d49b38',
        familiarAsset: 'familiar-tudor',
        backgroundAsset: 'bg-tudor',
        portraitAsset: 'portrait-tudor-lady',
        guests: ['Hendrick Quillpress, Dutch pamphleteer of troublesome margins', 'Monsieur Étienne Frill, dancing master wanted in three counties', 'Cousin Balthazar Spoonwick, mostly hat and legal menace'],
        visualIdentity: {
            manor: 'red-brick Tudor galleries, black oak beams, plaster roses, hidden priest holes, banquet corridors',
            exterior: 'hedged hunting park, market-town gables, tiltyard, orchard grids, muddy coach road, river wharf',
            palette: ['#130b08', '#3d1f12', '#704020', '#2e5330', '#d49b38'],
            sky: ['#24170d', '#3b2514', '#1d2c1b', '#080807'],
            manorCells: [4, 5, 6, 7],
            exteriorCells: [4, 5, 6, 7],
            terrainOffset: 4
        },
        intro: "There you are, my elastic blasphemy. The guests have arrived, and tragically none are edible until after grace. Fetch my Parliamentary Spoon.",
        pickup: "Aha! The spoon returns to governance. Try not to look more competent than it.",
        possession: ["March, moggy! The Frenchman is improvising again!", "Up! Up! Like ambition, but less treasonous!", "Stop grooming. That is the vicar's job today.", "Stretch to the rafters and eavesdrop patriotically.", "Sign nothing in red, moggy — we have read the Faust pamphlet.", "Quick, beast — hide the rosary; the commissioners are valuing the chapel by the candlestick.", "Stretch to the gallery! The king has wed again and the portraits must be rehung before luncheon.", "Do not eat the swan. The swan is the king’s, the sauce is mine, and the blame would be entirely yours.", "Left, toward the priest-hole — and not a word; the walls are Protestant this season."]
    },
    {
        id: 'enlightenment',
        label: '1764 AD',
        estate: 'Chateau de Faux-Pas',
        ruler: 'Madame Clotilde de Faux-Pas',
        role: 'Lady of the House - salon witch, tea absolutist',
        pronoun: 'HER LADYSHIP',
        rulerSex: 'f',
        inspiration: 'Voltairean satire, Candide, Gulliver-style absurd travel, Sternean digression',
        need: 'Retrieve the Philosophical Teacup before it proves the table does not exist.',
        needItem: 'philosophical teacup',
        needItems: ['philosophical teacup', "orrery's missing planet", 'heretical encyclopedia volume'],
        epigraph: 'A little learning is a dangerous thing.',
        epigraphBy: 'Alexander Pope',
        lynwoodNote: 'A visiting antiquary swears the Lynwood arms are no fable but lifted whole from Froissart\u2019s Chronicle \u2014 the same old Canon who tells of Orthon, the familiar spirit that served its lord and brought him true tidings out of every land by night. (You twitch your whiskers and say nothing.)',
        clergyVerse: 'There is no new thing under the sun.',
        clergyBy: 'KJV, Ecclesiastes 1:9',
        occultVerse: 'Long is the way and hard, that out of Hell leads up to light.',
        occultBy: 'Milton, Paradise Lost',
        accent: '#7bc6e8',
        familiarAsset: 'familiar-enlightenment',
        backgroundAsset: 'bg-enlightenment',
        portraitAsset: 'portrait-enlightenment-lady',
        guests: ['Baron Otto von Starch, Prussian certainty enthusiast', 'Signor Bellino Velluto, opera ghost in the wrong aria', 'Mrs. Tabitha Quire, pamphleteer allergic to evidence'],
        visualIdentity: {
            manor: 'rococo salons, blue-white plaster, mirrors, experimental laboratories, marble staircases, rationally smug wallpaper',
            exterior: 'formal star gardens, canal town, clockwork follies, clipped avenues, salon promenades, geometric farms',
            palette: ['#0b1320', '#21304a', '#3e6f86', '#d8c9a8', '#7bc6e8'],
            sky: ['#091626', '#163a52', '#2d5b6f', '#081017'],
            manorCells: [8, 9, 10, 11],
            exteriorCells: [8, 9, 10, 11],
            terrainOffset: 8
        },
        intro: "Mon petit catastrophe, the salon debates whether cats possess reason. Disprove them by stealing back my Philosophical Teacup.",
        pickup: "Splendid. The cup concludes that free will is best served with biscuits.",
        possession: ["To the right, in the name of Reason badly applied!", "Leap! Gravity is merely aristocratic propaganda!", "Stretch, darling. The baron is short of perspective.", "Knock over the bust. It has been smug since Tuesday.", "Forward, like Gulliver — ignore the small persons and their small ropes.", "Forward, familiar, to the coffee-house — I have a theory of everything and threepence toward proving it.", "Up the bookcase! The Encyclopédie is alphabetical and my creditors are not far behind.", "Mind the speculating widow; her shares are imaginary but her temper is empirically verified.", "Stretch toward the orrery — if Newton can move the heavens, you can reach the brandy."]
    },
    {
        id: 'victorian',
        label: '1908 AD',
        estate: 'Blackmire Manor',
        ruler: 'Lord Algernon Blackmire',
        role: 'Lord of the House - warlock, amateur spiritualist, professional inconvenience',
        pronoun: 'HIS LORDSHIP',
        rulerSex: 'm',
        inspiration: 'The Diary of a Nobody, Three Men in a Boat, Pickwickian social absurdity, Edwardian farce',
        need: 'Recover the Séance Top Hat before Aunt Euphemia starts receiving the furniture.',
        needItem: 'séance top hat',
        needItems: ['séance top hat', "medium's stolen ectoplasm jar", 'premature mourning brooch'],
        epigraph: 'Tho\u2019 much is taken, much abides.',
        epigraphBy: 'Alfred, Lord Tennyson',
        lynwoodNote: 'The morning-room\u2019s newest treasure is a calf-bound romance \u2014 Miss Yonge\u2019s Lances of Lynwood, fresh from 1855 \u2014 and the whole household is besotted. \u201CA diligent perusal of the romances of chivalry filled him with emulation.\u201D The children play at being Sir Eustace and his Gascon squire Gaston d\u2019Aubricour, and a footman has taken to calling you Orthon.',
        clergyVerse: 'He maketh me to lie down in green pastures.',
        clergyBy: 'KJV, Psalm 23',
        occultVerse: 'Awake, arise, or be for ever fall\u2019n.',
        occultBy: 'Milton, Paradise Lost',
        accent: '#6aa0ff',
        familiarAsset: 'familiar-victorian',
        backgroundAsset: 'bg-victorian',
        portraitAsset: 'portrait-victorian-lord',
        guests: ['Aunt Euphemia Blackmire, dreadful with ectoplasm', 'Inspector Jules Pince-Nez, wallpaper-measuring criminologist', 'Professor Klaus Schnurrbart, mesmerist trapped in his own moustache'],
        visualIdentity: {
            manor: 'gaslit Victorian corridors, iron conservatories, séance rooms, smoking parlours, service bells, wallpaper gloom',
            exterior: 'rail halt, soot town, cemetery lanes, telegraph fields, industrial canal, foggy moor and lamplit high street',
            palette: ['#07080d', '#182033', '#36415d', '#29504f', '#6aa0ff'],
            sky: ['#05070d', '#11182a', '#1d2e3c', '#07070a'],
            manorCells: [12, 13, 14, 15],
            exteriorCells: [12, 13, 14, 15],
            terrainOffset: 12
        },
        intro: "Ah, my elongated little associate. The séance has begun without the top hat, which means the dead are arriving underdressed.",
        pickup: "Capital! Now the ghosts may be received with proper millinery and only moderate screaming.",
        possession: ["Steady on! Go that way before Aunt Euphemia manifests pudding!", "Jump, familiar! Think of Empire, then think better of it!", "Stretch upward. The ceiling has been keeping secrets.", "Do not hiss at the Belgian. He has charts.", "Through the looking-glass door, familiar — mind the grin without the cat.", "Pay attention like a small unsurprising priest; the culprit is in the room.", "To the conservatory, familiar — the séance medium is late and the spirits are unionised.", "Up to the gasolier! Aunt Euphemia is announcing the engagement, and someone must escape.", "Mind the railway shares; they rise like steam and fall like everyone who bought them.", "Stretch toward the antimacassar — respectability is a thin cloth over a thinner conscience."]
    }
];

const MANOR_ROOM_NAMES = [
    'Gatehouse', 'Pantry of Suspect Ham', 'Portrait Stair', 'Bell Tower',
    'Guest Wing', 'Occult Library', 'Upper Gallery', 'Servants Hall',
    'Chapel Loft', 'Kitchen Smoke Maze', 'Gallery of Bad Ancestors', 'West Solar',
    'Banquet Hall', 'Laundry Drop', 'Priest-Hole Stair', 'Rafter Archive'
];
const EXTERIOR_REGION_NAMES = [
    'Estate Yard', 'Manor Town', 'Countryside Road', 'Hedge Fields',
    'River Crossing', 'Old Chapel Grounds', 'Market Lane', 'Far Common',
    'Cemetery Rise', 'Woodland Boundary', 'Mill Road', 'Era Road Gate'
];
const ROOM_NAMES = Array.from({ length: ROOM_COUNT }, (_, index) => {
    if (index < MANOR_ROOM_COUNT) return MANOR_ROOM_NAMES[index % MANOR_ROOM_NAMES.length];
    return EXTERIOR_REGION_NAMES[(index - MANOR_ROOM_COUNT) % EXTERIOR_REGION_NAMES.length];
});

function isNearCamera(entity, camera, margin = 520) {
    if (!camera) return true;
    return entity.x > camera.x - margin && entity.x < camera.x + DESIGN_WIDTH + margin && entity.y > camera.y - margin && entity.y < camera.y + DESIGN_HEIGHT + margin;
}

function hashSeed(value) {
    let h = 2166136261;
    const text = String(value);
    for (let i = 0; i < text.length; i++) {
        h ^= text.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return h >>> 0;
}

function makeRng(seed) {
    let t = seed >>> 0;
    return () => {
        t += 0x6D2B79F5;
        let r = Math.imul(t ^ (t >>> 15), 1 | t);
        r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
        return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
}

function seededUnit(seed, salt) {
    return makeRng(hashSeed(`${seed}:${salt}`))();
}

function seededRange(seed, salt, min, max) {
    return min + seededUnit(seed, salt) * (max - min);
}

function seededPick(seed, salt, list) {
    return list[Math.floor(seededUnit(seed, salt) * list.length) % list.length];
}

const MAGIC_SPELLS = [
    { id: 'ashStar', label: 'ASH STAR', cost: 18, color: '#ff7852', score: 250, vfxCell: 0, sfx: 'ashStar', description: 'a diagonal ember sigil drawn from the choleric fire of the sublunary sphere; it calcines horrors and, Her Ladyship insists, lightly toasts any Need that has rolled somewhere theological', tradition: 'After Empedocles\u2019 four roots and Heraclitus\u2019 ever-living fire, by way of the alchemists\u2019 calcination' },
    { id: 'mothVeil', label: 'MOTH VEIL', cost: 24, color: '#b7d7ff', score: 400, vfxCell: 1, sfx: 'mothVeil', description: 'a brief pneumatic veil begged from the roof-spirits; it wards the soul (which the Greeks drew as a moth, psyche) and is, by Madame\u2019s reasoning, why the Teacup still believes in the table', tradition: 'From the Stoic pneuma and the Neoplatonic veil that screens the One from grubby matter' },
    { id: 'rootBell', label: 'ROOT BELL', cost: 30, color: '#74ff9d', score: 500, vfxCell: 2, sfx: 'rootBell', description: 'a chthonic chime tuned below the music of the spheres; the manor dead slow to listen, which is also how a s\u00e9ance top hat keeps wandering off', tradition: 'Pythagoras\u2019 harmony of the spheres rung downward into the melancholic earth, where the dead keep better time' },
    { id: 'mirrorStep', label: 'MIRROR STEP', cost: 22, color: '#f7f7ff', score: 350, vfxCell: 3, sfx: 'mirrorStep', description: 'a specular short step through the aether the furniture pretends not to own; handy for overtaking a bishop, a baron, or a Spoon with parliamentary ambitions', tradition: 'The Platonic mirror in which the higher world stoops to the lower, refined by the schoolmen\u2019s fifth essence' },
    { id: 'quintessence', label: 'QUINTESSENCE', cost: 40, color: '#ffe9a8', score: 1200, vfxCell: 0, sfx: 'mothVeil', hidden: true, description: 'the fifth essence itself, coaxed down from beyond the false firmament \u2014 a single radiant pulse that scours the air of hostile glyphs and calcines every horror at once; Madame files it under \u201cminor miracles, do not mention to the Vicar\u201d', tradition: 'The schoolmen\u2019s quinta essentia, the incorruptible aether above the four sublunary roots, here briefly persuaded to descend' }
];

// Each spell is potent against a matching foe: Ash Star calcines the truly dangerous, Moth Veil scatters
// flyers, Root Bell drags down ground-crawlers, Mirror Step unmakes the rarer mythics. (+2 bonus on a match.)
const SPELL_STRONG = { ashStar: 'deadly', mothVeil: 'flying', rootBell: 'ground', mirrorStep: 'mythic' };
const FLYING_BEHAVIORS = ['flutter', 'swoop', 'dive', 'hover', 'sine', 'drift', 'guardian'];
const GROUND_BEHAVIORS = ['crawl', 'crawler'];
// household-horror sheet with per-type scale/tint/behaviour. kind: benign (chip fodder), deadly (bites back),
// mythic (rarer, worth more). Drawn inspiration: Deathsmiles swarms, Quartet 2 menageries, Side Arms options.
const CASUAL_ENEMIES = [
    // crawlers — mice, rats, vermin, beetles, toads
    { name: 'pantry mouse', cell: 1, behavior: 'crawl', hp: 1, dmg: 3, score: 120, scale: 0.42, tint: '#cdbfa6', kind: 'benign', fly: false },
    { name: 'larder rat', cell: 1, behavior: 'crawl', hp: 1, dmg: 5, score: 160, scale: 0.55, tint: '#9a8b73', kind: 'benign', fly: false },
    { name: 'wainscot shrew', cell: 1, behavior: 'crawl', hp: 1, dmg: 3, score: 120, scale: 0.4, tint: '#bda', kind: 'benign', fly: false },
    { name: 'tithe-barn vole', cell: 1, behavior: 'crawl', hp: 1, dmg: 4, score: 140, scale: 0.46, tint: '#c2b08c', kind: 'benign', fly: false },
    { name: 'silver-spoon beetle', cell: 5, behavior: 'crawl', hp: 2, dmg: 6, score: 220, scale: 0.5, tint: '#7d8a6b', kind: 'benign', fly: false },
    { name: 'cellar toad', cell: 13, behavior: 'crawl', hp: 2, dmg: 7, score: 240, scale: 0.6, tint: '#5e7a4e', kind: 'benign', fly: false },
    { name: 'plague flea', cell: 1, behavior: 'crawl', hp: 1, dmg: 8, score: 200, scale: 0.34, tint: '#6b4a3a', kind: 'deadly', fly: false },
    { name: 'midden adder', cell: 13, behavior: 'crawl', hp: 3, dmg: 12, score: 360, scale: 0.7, tint: '#4a6a3a', kind: 'deadly', fly: false },
    { name: 'gout-footed rat king', cell: 5, behavior: 'crawl', hp: 4, dmg: 14, score: 520, scale: 0.85, tint: '#8a6a4a', kind: 'deadly', fly: false },
    // flutterers — bats, moths
    { name: 'belfry bat', cell: 12, behavior: 'flutter', hp: 1, dmg: 4, score: 150, scale: 0.5, tint: '#6a6480', kind: 'benign', fly: true },
    { name: 'candle moth', cell: 12, behavior: 'flutter', hp: 1, dmg: 2, score: 110, scale: 0.4, tint: '#d8c98a', kind: 'benign', fly: true },
    { name: 'soot moth', cell: 12, behavior: 'flutter', hp: 1, dmg: 3, score: 120, scale: 0.42, tint: '#5a5550', kind: 'benign', fly: true },
    { name: 'rafter bat', cell: 12, behavior: 'flutter', hp: 2, dmg: 6, score: 230, scale: 0.6, tint: '#544e6a', kind: 'benign', fly: true },
    { name: 'vampire bat', cell: 12, behavior: 'dive', hp: 2, dmg: 11, score: 320, scale: 0.62, tint: '#7a3a44', kind: 'deadly', fly: true },
    { name: 'tithe-moth swarm', cell: 12, behavior: 'flutter', hp: 1, dmg: 5, score: 180, scale: 0.36, tint: '#b8a86a', kind: 'deadly', fly: true },
    // birds — crows, ravens, owls, sparrows, magpies
    { name: 'gutter sparrow', cell: 2, behavior: 'drift', hp: 1, dmg: 3, score: 130, scale: 0.46, tint: '#a89a82', kind: 'benign', fly: true },
    { name: 'churchyard crow', cell: 2, behavior: 'swoop', hp: 2, dmg: 7, score: 250, scale: 0.62, tint: '#2e2e34', kind: 'benign', fly: true },
    { name: 'tithe-thief magpie', cell: 2, behavior: 'swoop', hp: 2, dmg: 6, score: 240, scale: 0.58, tint: '#3a3a48', kind: 'benign', fly: true },
    { name: 'belfry owl', cell: 2, behavior: 'hover', hp: 2, dmg: 8, score: 280, scale: 0.66, tint: '#8a7a5a', kind: 'benign', fly: true },
    { name: 'gallows raven', cell: 2, behavior: 'dive', hp: 3, dmg: 12, score: 400, scale: 0.72, tint: '#1f1f26', kind: 'deadly', fly: true },
    { name: 'plague kite', cell: 2, behavior: 'dive', hp: 3, dmg: 13, score: 440, scale: 0.78, tint: '#5a4a3a', kind: 'deadly', fly: true },
    // mythical — benign sprites and deadlier conjurings
    { name: 'hearth pixie', cell: 6, behavior: 'hover', hp: 1, dmg: 2, score: 220, scale: 0.44, tint: '#9adfff', kind: 'mythic', fly: true },
    { name: 'will-o-wisp', cell: 6, behavior: 'drift', hp: 1, dmg: 6, score: 280, scale: 0.4, tint: '#74ff9d', kind: 'mythic', fly: true },
    { name: 'brownie underfoot', cell: 13, behavior: 'crawl', hp: 2, dmg: 4, score: 300, scale: 0.5, tint: '#b98a5a', kind: 'mythic', fly: false },
    { name: 'hob of the hall', cell: 9, behavior: 'crawl', hp: 3, dmg: 9, score: 420, scale: 0.7, tint: '#7a5a8a', kind: 'mythic', fly: false },
    { name: 'corpse-candle sprite', cell: 6, behavior: 'flutter', hp: 2, dmg: 8, score: 360, scale: 0.46, tint: '#bda0ff', kind: 'mythic', fly: true },
    { name: 'lesser gargoyle', cell: 6, behavior: 'sine', hp: 3, dmg: 10, score: 460, scale: 0.74, tint: '#7d7d86', kind: 'mythic', fly: true },
    { name: 'imp of small debts', cell: 9, behavior: 'swoop', hp: 2, dmg: 9, score: 380, scale: 0.6, tint: '#b04a3a', kind: 'mythic', fly: true },
    { name: 'banshee waif', cell: 6, behavior: 'dive', hp: 3, dmg: 13, score: 520, scale: 0.78, tint: '#cfe0ff', kind: 'mythic', fly: true },
    { name: 'cockatrice chick', cell: 13, behavior: 'crawl', hp: 4, dmg: 15, score: 640, scale: 0.86, tint: '#6a8a4a', kind: 'mythic', fly: false },
    { name: 'wyrmling', cell: 9, behavior: 'sine', hp: 4, dmg: 14, score: 680, scale: 0.9, tint: '#4a8a6a', kind: 'mythic', fly: true },
    { name: 'parish gremlin', cell: 9, behavior: 'flutter', hp: 2, dmg: 7, score: 320, scale: 0.52, tint: '#8a7a3a', kind: 'mythic', fly: true },
    // deadlier household horrors (reuse named-SFX cells)
    { name: 'spoon spider brood', cell: 5, behavior: 'crawl', hp: 2, dmg: 9, score: 300, scale: 0.56, tint: '#9a9a7a', kind: 'deadly', fly: false },
    { name: 'haunted gauntlet', cell: 0, behavior: 'crawl', hp: 3, dmg: 12, score: 420, scale: 0.7, tint: '#8a8a94', kind: 'deadly', fly: false },
    { name: 'tax wraith', cell: 2, behavior: 'drift', hp: 3, dmg: 11, score: 440, scale: 0.74, tint: '#5a6a7a', kind: 'deadly', fly: true },
    { name: 'unpaid footman', cell: 0, behavior: 'crawl', hp: 3, dmg: 10, score: 400, scale: 0.72, tint: '#7a6a5a', kind: 'deadly', fly: false }
];

// Shmup weapon / option pickups (the classic gamut). Dropped by fodder and candles; collected on contact.
// Deep-crypt-only horrors (Pitfall II "scorpion" energy) and sky-only fliers. Placed exclusively in their bands,
// re-themed per era via a name prefix and tint so each century's depths and heights feel distinct.
const DEEP_CREATURES = [
    { name: 'scorpion', cell: 13, behavior: 'crawl', hp: 2, dmg: 14, score: 300, scale: 0.5, tint: '#3a2a18', kind: 'deadly' },
    { name: 'grave worm', cell: 1, behavior: 'crawl', hp: 2, dmg: 9, score: 240, scale: 0.6, tint: '#6a5a4a', kind: 'deadly' },
    { name: 'bone centipede', cell: 5, behavior: 'crawl', hp: 3, dmg: 12, score: 360, scale: 0.6, tint: '#cfc4a8', kind: 'deadly' },
    { name: 'sump leech', cell: 13, behavior: 'hover', hp: 2, dmg: 10, score: 280, scale: 0.46, tint: '#4a2a3a', kind: 'deadly' },
    { name: 'ossuary beetle', cell: 5, behavior: 'crawl', hp: 2, dmg: 8, score: 260, scale: 0.5, tint: '#5a5a44', kind: 'deadly' },
    { name: 'tomb spider', cell: 1, behavior: 'crawl', hp: 3, dmg: 13, score: 380, scale: 0.62, tint: '#2e2630', kind: 'deadly' },
    { name: 'mold horror', cell: 9, behavior: 'drift', hp: 3, dmg: 9, score: 340, scale: 0.66, tint: '#4a6a3a', kind: 'mythic' },
    { name: 'drowned hand', cell: 0, behavior: 'crawl', hp: 2, dmg: 11, score: 300, scale: 0.55, tint: '#3a4a5a', kind: 'deadly' },
    { name: 'barrow wight', cell: 6, behavior: 'drift', hp: 4, dmg: 13, score: 520, scale: 0.72, tint: '#9aa8b8', kind: 'mythic' },
    { name: 'sewer cockatrice', cell: 13, behavior: 'crawl', hp: 4, dmg: 15, score: 560, scale: 0.78, tint: '#5a7a4a', kind: 'mythic' },
    { name: 'gravewax slug', cell: 1, behavior: 'crawl', hp: 2, dmg: 7, score: 220, scale: 0.5, tint: '#7a6a4a', kind: 'benign' },
    { name: 'lantern eel', cell: 6, behavior: 'hover', hp: 2, dmg: 9, score: 300, scale: 0.5, tint: '#74ffd0', kind: 'mythic' }
];
const SKY_CREATURES = [
    { name: 'roof wyvern', cell: 9, behavior: 'sine', hp: 3, dmg: 11, score: 360, scale: 0.7, tint: '#6a8ac0', kind: 'mythic' },
    { name: 'storm sprite', cell: 6, behavior: 'flutter', hp: 1, dmg: 6, score: 220, scale: 0.42, tint: '#bfe0ff', kind: 'mythic' },
    { name: 'bell harpy', cell: 2, behavior: 'dive', hp: 3, dmg: 12, score: 420, scale: 0.7, tint: '#c0a86a', kind: 'mythic' },
    { name: 'weather-vane shrike', cell: 2, behavior: 'swoop', hp: 2, dmg: 8, score: 280, scale: 0.56, tint: '#8a8a9a', kind: 'deadly' },
    { name: 'cloud ray', cell: 12, behavior: 'drift', hp: 3, dmg: 7, score: 300, scale: 0.74, tint: '#aab8d0', kind: 'mythic' },
    { name: 'spire gargoyle', cell: 6, behavior: 'hover', hp: 4, dmg: 13, score: 520, scale: 0.78, tint: '#7d7d86', kind: 'mythic' },
    { name: 'lightning imp', cell: 9, behavior: 'flutter', hp: 1, dmg: 9, score: 260, scale: 0.46, tint: '#fff27a', kind: 'deadly' },
    { name: 'gable raven', cell: 2, behavior: 'swoop', hp: 2, dmg: 7, score: 250, scale: 0.58, tint: '#26262e', kind: 'benign' },
    { name: 'comet moth', cell: 12, behavior: 'flutter', hp: 1, dmg: 4, score: 200, scale: 0.4, tint: '#e0c8ff', kind: 'benign' },
    { name: 'aether jelly', cell: 6, behavior: 'drift', hp: 2, dmg: 8, score: 320, scale: 0.6, tint: '#9affe0', kind: 'mythic' },
    { name: 'chimney swift swarm', cell: 12, behavior: 'flutter', hp: 1, dmg: 5, score: 200, scale: 0.38, tint: '#5a4a3a', kind: 'deadly' },
    { name: 'thunder roc', cell: 9, behavior: 'dive', hp: 4, dmg: 14, score: 620, scale: 0.9, tint: '#4a5a7a', kind: 'mythic' }
];
const ERA_DEEP_PREFIX = ['crypt', 'reliquary', 'catacomb', 'sewer'];
const ERA_SKY_PREFIX = ['belfry', 'spire', 'observatory', 'gable'];

const SHOT_POWERUPS = [
    { id: 'power', glyph: 'P', color: '#ff5a7a', label: 'Power Up: claw-shot grows fiercer' },
    { id: 'spread', glyph: 'S', color: '#74ff9d', label: 'Spread: the shot forks wider' },
    { id: 'rapid', glyph: 'R', color: '#fff66b', label: 'Rapid: the shot quickens' },
    { id: 'pierce', glyph: 'I', color: '#b7d7ff', label: 'Pierce: the shot runs clean through' },
    { id: 'option', glyph: 'O', color: '#ffd27a', label: 'Option: a rotating familiar-spark joins you' }
];

// Per-era climax boss. The LORD/LADY fights it, not the cat. Faithfulness decides the outcome.
const BOSS_DATA = [
    { name: 'The Inquisitor of Ashes', cell: 7, color: '#d86a3a', champion: 'Lord Blackmire', henchman: 'unpaid footman', regalia: 'censer' },
    { name: 'The Recusant Pursuivant', cell: 7, color: '#6a8ad8', champion: 'Lady Tudor', henchman: 'haunted gauntlet', regalia: 'ruff' },
    { name: 'The Salon Mesmerist', cell: 7, color: '#b06ad8', champion: 'Madame Enlightenment', henchman: 'tax wraith', regalia: 'wig' },
    { name: 'The Spiritualist Devourer', cell: 7, color: '#6ad8a0', champion: 'The Victorian Master', henchman: 'gallows raven', regalia: 'tophat' }
];

// The besieging rival is rolled fresh each run: a period-true antagonist title, a grievance that explains WHY they
// come for the house, and a motive for what they mean to take. Their competency (wit, army, ruthlessness) is rolled
// independently of the lord's, so no two sieges are the same matchup.
const RIVAL_NAMES = [
    ['The Inquisitor of Ashes', 'The Attainted Heir', 'The Pestilence Friar', 'The Border Reaver', 'The Excommunicate Knight', 'The Sumptuary Assessor'],
    ['The Recusant Pursuivant', 'The Priest-Hunter', 'The Dissolution Commissioner', 'The Star-Chamber Informer', 'The Poison Apothecary', 'The Escheator Royal'],
    ['The Salon Mesmerist', 'The Duelling Philosophe', 'The Farmer-General of Taxes', 'The Counterfeit Comte', 'The Mesmeric Quack', 'The Encyclopaedist Spy'],
    ['The Spiritualist Devourer', 'The Garrotte-Club Master', 'The Workhouse Beadle', 'The Resurrection Man', 'The Fog-Bound Strangler', 'The Receiver in Bankruptcy']
];
const RIVAL_GRIEVANCES = [
    'an old debt the house has never paid', 'a bloodline claim to these very lands', 'a heresy they swear the house harbours',
    'a fortune they say was stolen from their kin', 'a humiliation suffered at last season\u2019s feast', 'a writ of seizure they mean to enforce in person',
    'a marriage the house broke off', 'a relic the house keeps that they believe is theirs'
];
const RIVAL_MOTIVES = [
    'to seize the estate entire and salt its memory', 'to drag the master to a reckoning before witnesses',
    'to strip the house of its name and titles', 'to take back what they insist was always owed',
    'to burn the muniment room and every record in it', 'to leave nothing but a cautionary tale'
];

class Bullet {
    constructor(x, y, vx, vy, damage, color, pierce = false, fromOption = false) {
        this.x = x; this.y = y; this.vx = vx; this.vy = vy;
        this.damage = damage; this.color = color; this.pierce = pierce;
        this.fromOption = fromOption; this.life = 1.1; this.hit = new Set();
    }
    bounds() { return { x: this.x - 14, y: this.y - 8, w: 28, h: 16 }; }
}

class EnemyBullet {
    constructor(x, y, vx, vy, color = '#ff4df0') {
        this.x = x; this.y = y; this.vx = vx; this.vy = vy;
        this.color = color; this.life = 3.4; this.r = 11;
    }
    bounds() { return { x: this.x - this.r, y: this.y - this.r, w: this.r * 2, h: this.r * 2 }; }
}

class Spy {
    constructor(x, y, era, side = 'rival') {
        this.x = x; this.y = y; this.baseY = y; this.era = era; this.side = side;
        this.taken = false; this.gone = false; this.timer = Math.random() * 6; this.flee = 0;
    }
    bounds() { return { x: this.x - 46, y: this.y - 92, w: 92, h: 150 }; }
}

const CLAW_COMBO_MOVES = [
    { id: 'pawJab', name: 'PAW JAB', reach: 132, height: 88, yOffset: -94, damage: 1, blockDamage: 1, color: '#f8e9bd', arc: 0.18, score: 60 },
    { id: 'doubleRake', name: 'DOUBLE RAKE', reach: 158, height: 104, yOffset: -102, damage: 1, blockDamage: 1.25, color: '#ffd36e', arc: 0.3, score: 90 },
    { id: 'mantelpieceCross', name: 'MANTELPIECE CROSS', reach: 184, height: 116, yOffset: -112, damage: 2, blockDamage: 1.45, color: '#ff9b5f', arc: 0.46, score: 135 },
    { id: 'tailCandelabra', name: 'TAIL CANDELABRA', reach: 212, height: 128, yOffset: -116, damage: 2, blockDamage: 1.7, color: '#8af7ff', arc: 0.62, score: 190 },
    { id: 'chimneyUppercut', name: 'CHIMNEY UPPERCUT', reach: 164, height: 182, yOffset: -162, damage: 2, blockDamage: 2.1, color: '#9cffd0', arc: 0.82, score: 260 },
    { id: 'mourningFlurry', name: 'MOURNING FLURRY', reach: 238, height: 150, yOffset: -126, damage: 3, blockDamage: 2.5, color: '#d99bff', arc: 1.02, score: 340 },
    { id: 'rooflinePounce', name: 'ROOFLINE POUNCE', reach: 206, height: 164, yOffset: -134, damage: 3, blockDamage: 2.7, color: '#fff66b', arc: 1.16, score: 420 },
    { id: 'cryptBreaker', name: 'CRYPT BREAKER', reach: 254, height: 174, yOffset: -138, damage: 4, blockDamage: 3.2, color: '#ff4778', arc: 1.32, score: 540 },
    { id: 'stretchLadderSlash', name: 'STRETCH LADDER SLASH', reach: 190, height: 250, yOffset: -230, damage: 2, blockDamage: 2.8, color: '#8af7ff', arc: 1.42, score: 380 },
    { id: 'graveBootDrop', name: 'GRAVE-BOOT DROP', reach: 176, height: 210, yOffset: -92, damage: 3, blockDamage: 6, color: '#b280ff', arc: 1.52, score: 440, smashDown: true },
    { id: 'parlorHexWheel', name: 'PARLOR HEX WHEEL', reach: 292, height: 186, yOffset: -148, damage: 4, blockDamage: 3.6, color: '#f7f7ff', arc: 1.68, score: 680 },
    { id: 'familiarRiot', name: 'FAMILIAR RIOT', reach: 326, height: 220, yOffset: -172, damage: 5, blockDamage: 4.2, color: '#fff66b', arc: 1.9, score: 900 },
    { id: 'risingTalon', name: 'RISING TALON', reach: 158, height: 268, yOffset: -262, damage: 3, blockDamage: 6, color: '#9cffd0', arc: 1.36, score: 360, launch: 760, smashUp: true }
];

const POWERUP_DECK = [
    { id: 'moonBlade', label: 'Moon Blade', icon: '☾', color: '#b7d7ff', duration: 15, score: 1200, description: 'longer claw arc', indicatorCell: 13 },
    { id: 'lionCharm', label: 'Lion Charm', icon: 'L', color: '#ffb347', duration: 14, score: 1400, description: 'faster familiar stride', indicatorCell: 25 },
    { id: 'druidOrb', label: 'Druid Orb', icon: 'O', color: '#74ff9d', duration: 18, score: 1600, description: 'stretch slowly refills while held', indicatorCell: 19 },
    { id: 'towerGem', label: 'Tower Gem', icon: '♦', color: '#ffd84d', duration: 0, score: 2500, description: 'pure score treasure', indicatorCell: 1 },
    { id: 'serpentScale', label: 'Serpent Scale', icon: 'S', color: '#66e3a6', duration: 16, score: 1300, description: 'damage shield', indicatorCell: 12 },
    { id: 'ogrePepper', label: 'Ogre Pepper', icon: '!', color: '#ff504d', duration: 12, score: 1800, description: 'double attack damage', indicatorCell: 17 },
    { id: 'mirrorCrown', label: 'Mirror Crown', icon: 'M', color: '#f7f7ff', duration: 20, score: 3000, description: '2x scoring', indicatorCell: 2 },
    { id: 'batSigil', label: 'Bat Sigil', icon: 'B', color: '#b280ff', duration: 12, score: 1500, description: 'slower falling', indicatorCell: 29 },
    { id: 'coinGrail', label: 'Coin Grail', icon: 'G', color: '#ffde75', duration: 0, score: 5000, description: 'rare bonus chalice', indicatorCell: 18 },
    { id: 'clockworkPlum', label: 'Clockwork Plum', icon: 'P', color: '#7cf8ff', duration: 10, score: 2200, description: 'freezes hauntings', indicatorCell: 15 },
    { id: 'runeFig', label: 'Rune Fig', icon: 'F', color: '#e48bff', duration: 18, score: 900, description: 'magnetizes drops', indicatorCell: 27 },
    { id: 'emberAle', label: 'Ember Ale', icon: 'A', color: '#ff8848', duration: 0, score: 750, description: 'heals and embarrasses clergy', indicatorCell: 16 },
    { id: 'silverCudgel', label: 'Silver Cudgel', icon: 'C', color: '#c9d6df', duration: 14, score: 1600, description: 'wider attack hitbox', indicatorCell: 31 },
    { id: 'phoenixButton', label: 'Phoenix Button', icon: '✹', color: '#ff6b6b', duration: 0, score: 3200, description: 'restores health', indicatorCell: 9 },
    { id: 'wyrmBootlace', label: 'Wyrm Bootlace', icon: 'W', color: '#9cffd0', duration: 15, score: 1100, description: 'extra jump lift', indicatorCell: 25 },
    { id: 'goblinVoucher', label: 'Goblin Voucher', icon: 'V', color: '#9dd35f', duration: 0, score: 1750, description: 'questionable treasure', indicatorCell: 21 },
    { id: 'parasolHex', label: 'Parasol Hex', icon: 'H', color: '#ff9bd2', duration: 18, score: 1250, description: 'softens knockback and damage', indicatorCell: 12 },
    { id: 'atlasMorsel', label: 'Atlas Morsel', icon: 'T', color: '#ffc16b', duration: 16, score: 1350, description: 'higher stretch cap', indicatorCell: 19 },
    { id: 'opalFang', label: 'Opal Fang', icon: 'F', color: '#d8ffff', duration: 12, score: 1900, description: 'critical swipes', indicatorCell: 30 },
    { id: 'secretFiggyPudding', label: 'Figgy Pudding', icon: '?', color: '#f0c090', duration: 0, score: 10000, description: 'massive secret bonus', indicatorCell: 26 }
];

const LORD_ATTRIBUTE_DECK = [
    { id: 'acumen', label: 'Acumen', icon: 'QUILL', cell: 0, color: '#ffd36e', short: 'planning and estates sense' },
    { id: 'authority', label: 'Authority', icon: 'CROWN', cell: 1, color: '#fff66b', short: 'command presence' },
    { id: 'piety', label: 'Piety', icon: 'BELL', cell: 2, color: '#d8f0ff', short: 'clergy leverage' },
    { id: 'guile', label: 'Guile', icon: 'MASK', cell: 3, color: '#ff9bd2', short: 'plots and false smiles' },
    { id: 'sorcery', label: 'Sorcery', icon: 'STAR', cell: 4, color: '#8af7ff', short: 'occult competence' },
    { id: 'temper', label: 'Temper', icon: 'GOBLET', cell: 5, color: '#ff504d', short: 'possession volatility' },
    { id: 'vanity', label: 'Vanity', icon: 'MIRROR', cell: 6, color: '#f7f7ff', short: 'self-regard and delays' },
    { id: 'militarism', label: 'Militarism', icon: 'PIKES', cell: 7, color: '#c9d6df', short: 'war pressure' },
    { id: 'mercy', label: 'Mercy', icon: 'HAND', cell: 8, color: '#9cffd0', short: 'kindness to lesser folk' },
    { id: 'avarice', label: 'Avarice', icon: 'COIN', cell: 9, color: '#ffde75', short: 'tax appetite' }
];

const ATTRIBUTE_EPITHETS = ['the Ledger-Baffled', 'of the Damp Signature', 'the Overruled', 'of Three Bad Decrees', 'the Candle-Arguing', 'of Suspicious Hats', 'the Improperly Advised', 'of the Long Apology'];
const RULER_TRAITS = ['generous by accident', 'martial before breakfast', 'pious when watched', 'clever in invoices', 'vain in mirrors', 'occultly overconfident', 'temperamental near bells', 'merciful on alternate Tuesdays'];
// Common-folk levymen who turn out for the household at the end-battles.
const LEVY_NAMES = ['Hob with the pitchfork', 'Goodman Toss', 'Wat the hedger', 'Madge the milkmaid', 'Old Colm', 'the reeve\u2019s boy', 'Tibb the swineherd', 'Ann of the dairy', 'Dod the thatcher', 'the smith\u2019s prentice'];
// Visiting personages (guests), rolled per run so the house entertains different company every time.
const GUEST_NAMES = [
    ['a wool-merchant of the Staple', 'a pardoner with relics', 'the sheriff\u2019s deputy', 'a pilgrim-knight', 'a Hanse factor', 'the bishop\u2019s legate', 'a Lance of Lynwood in the blue crosslet', 'Sir Fulk Clarenham, who covets a neighbour\u2019s lands'],
    ['a court favourite', 'a Genoese banker', 'a player-poet', 'the Queen\u2019s purveyor', 'a Low-Country weaver', 'a recusant cousin', 'an antiquary tracing the faded Lynwood crosslet'],
    ['a salon philosophe', 'an East-India nabob', 'a castrato singer', 'a foreign ambassador', 'a coffee-house wit', 'a speculating widow', 'a Froissart-quoting antiquary chasing the Orthon legend'],
    ['a railway speculator', 'a spiritualist medium', 'an industrialist\u2019s wife', 'a colonial governor', 'a sensation-novelist', 'a Harley-Street alienist', 'a young lady lost in the Lances of Lynwood', 'a curate who plays at being Sir Eustace']
];
const GUEST_LIKE_REASONS = ['who flatters the master endlessly', 'who holds a note of the master\u2019s debt', 'who promises a profitable match', 'who brings news the master craves', 'who is kin the master dare not slight'];
const GUEST_DISLIKE_REASONS = ['who has long worn out their welcome', 'who sniffs too near the master\u2019s secrets', 'who came uninvited and will not leave', 'who insulted the master\u2019s table', 'who is a creditor in poor disguise'];

// Authentic public-domain lines from Charlotte M. Yonge, "The Lances of Lynwood" (1855), woven through the game as
// a recurring chronicle \u2014 a tale of a familiar-served house whose loyalty "often cost them dear."
const LYNWOOD_QUOTES = [
    'The house of Lynwood had long been famed for loyalty, which had often cost them dear.',
    'There are the Lances of Lynwood. Keep your seat, and meet your father like a brave Knight\u2019s son.',
    'A cavalier, every inch of you!',
    'Mere strength is little.',
    'A diligent perusal of the romances of chivalry filled him with emulation.',
    'One year at Bordeaux is worth four elsewhere.',
    'If I find a man does his duty in my service, I care not whence he comes.',
    'Old friends should be brethren in arms.',
    'If we acquit ourselves as well as our fathers, we shall have little to be ashamed of.',
    'All goes ill in his absence.'
];
const LYNWOOD_ATTRIB = '\u2014 Charlotte M. Yonge, The Lances of Lynwood (1855)';

// Varied phrasings for the lord's seizure errand, so frequent possessions don't read identically. {what} is filled
// with the chore's folk-role or the guest's name.
const POSSESSION_ERRAND_VERBS = {
    mundane: ['marched toward the {what}', 'dragged over to meddle with the {what}', 'steered in to spoil the work of the {what}', 'walked stiff-legged at the {what}'],
    defense: ['marched toward a defender at the line', 'sent to redeploy a defender', 'pointed at the nearest green-hearted defender'],
    guest: ['marched over to perform for {what}', 'made to caper before {what}', 'presented like a curiosity to {what}'],
    fidget: ['jerked about with no clear plan', 'walked in a pointless circle', 'set to chase your own tail for an audience of none']
};
// From the Enlightenment on, the household has caught the Orthon legend (see the era chronicle notes) and the master
// half-believes the cat is Froissart's news-bringing familiar.
const ORTHON_ERRAND_VERBS = {
    mundane: ['dispatched, as their Orthon, to trouble the {what}', 'sent like the spirit Orthon to unsettle the {what}'],
    guest: ['shown off, as the household Orthon, to {what}', 'sent as their pet Orthon to amaze {what}']
};
// Minibosses come in two moral kinds. GOOD ones fight FOR the house (allied officers and visiting champions).
// EVIL ones are the den-guardians of the deeps (subterranean horrors) and the mythic terrors of the heights
// (folklore/mythology creatures in the public domain \u2014 chimera, griffon, wyrm \u2014 used in this game's own terms).
// Each carries three simple competency attributes (might / cunning / ferocity), less elaborate than a ruler's deck.
const MINIBOSS_DECK = {
    goodOfficer: ['the House Serjeant', 'the Steward-at-Arms', 'the Captain of the Hall', 'the Reeve-Marshal', 'the Gate-Warden', 'the Master of Horse', 'the Bailiff-Champion', 'the Yeoman-Provost', 'the Constable of the Keep', 'the Sword-Steward', 'the Hall-Marshal', 'the Watch-Captain', 'the Seneschal-at-Arms', 'the Castellan', 'the Provost-Serjeant', 'the Keeper of the Gate'],
    goodVisitor: ['a Pilgrim-Knight', 'the Warden-Abbot', 'a Visiting Champion', 'the Hedge-Witch Ally', 'a Wandering Paladin', 'the Friar-Errant', 'a Crusader-Guest', 'the Mendicant Sage', 'a Tourney Victor', 'the Grail-Seeker', 'an Errant Margrave', 'the Cunning-Woman', 'a Palmer of the Road', 'the Bell-Founder Adept', 'a Sworn Hospitaller', 'the Lay-Brother Champion'],
    evilDeep: ['the Sump Leviathan', 'the Cellar Gnawer', 'the Bone-Cistern Dweller', 'the Deep Wet Thing', 'the Cistern Naga', 'the Ossuary Behemoth', 'the Many-Throated Gorger', 'the Pallid Cyst-Polyp', 'the Drowned Larva-King', 'the Mandible Reaver', 'the Spore-Choked Horror', 'the Gelid Cistern-Jelly', 'the Catacomb Worm', 'the Sewer Hydra', 'the Crypt Tarasque', 'the Gnawing Dark-Mother'],
    evilHeight: ['the Rafter Wyrm', 'the Steeple Chimera', 'the Gloom-Griffon', 'the Belfry Terror', 'the Gable Seraph', 'the Gargoyle Eye-Tyrant', 'the Thunder-Eave Stormbird', 'the Rose-Window Wheel', 'the Attic Throne', 'the Spectral Void-Horse', 'the Cupola Constellation', 'the Lantern Watching-Eye', 'the Vault-Rib Cherub', 'the Squall-Spire Stormcloud', 'the Weathercock Comet', 'the Verdigris Sky-Colossus']
};
// The truly impressive terrors of the high firmament: planar great-dragons and the powers of the upper air. Vaguely
// in the spirit of a "manual of the planes" \u2014 elemental, astral and infernal/celestial beings \u2014 rendered in this
// game's own public-domain-mythology terms (wyrm, drake, archon, aeon, elemental), infringing on nothing.
const HEIGHT_MINIBOSS_DECK = {
    dragon: ['the Brass Firmament Wyrm', 'the Storm-Tyrant Drake', 'the Gilded Sky-Serpent', 'the Ember Roc-Dragon', 'the Astral Leviathan-Wyrm', 'the Verdigris Cloud-Dragon', 'the Hoarfrost Spire-Drake', 'the Cobalt Tempest-Wyrm', 'the Sunwise Gold-Dragon', 'the Obsidian Vault-Drake', 'the Pale Comet-Serpent', 'the Thundering Brass-Wyrm', 'the Mirror-Scaled Sky-Dragon', 'the Sable Eclipse-Drake', 'the Argent Zephyr-Wyrm', 'the Crimson Vesper-Dragon', 'the Opaline Welkin-Serpent', 'the Iron Steeple-Wyrm', 'the Smouldering Roc-Drake', 'the Glasswing Astral-Dragon'],
    planar: ['a Marches Archon', 'the Brass Aeon of the Welkin', 'an Empyrean Watcher', 'the Storm-Elemental Lord', 'a Throne of the High Air', 'the Quicksilver Planetar', 'a Blazing Comet-Herald', 'an Aurora-Veil Power', 'a Marble Sky-Colossus', 'a Celestial Aries-Power', 'a Refracting Prism-Power', 'an Empyrean Phoenix', 'a Choir-Archon of the Vault', 'the Ophan of Turning Wheels', 'a Seraph of the Thunderhead', 'the Tetramorph Cherub', 'a Planetar of the Morning', 'the Maelstrom-Elemental', 'a Herald of the Falling Star', 'the Borealis Throne-Power', 'a Colossus of Weathered Marble', 'the Ram-Horned Sky-Power', 'a Prism-Winged Aeon', 'the Watching Demiurge-Eye', 'a Tempest Archon', 'the Gilded Empyreal Throne', 'a Comet-Maned Herald', 'the Aurora Choir-Power', 'a Statue-Pale Colossus', 'the Refracting Glass-Archon', 'a Welkin Storm-Elemental', 'the Astral Wheel-of-Eyes']
};
// The ROAD heights teem with an even wider menagerie of fantastic beasts \u2014 the public-domain mythological roots the
// roleplaying tradition itself draws on (griffin, manticore, chimera, basilisk, hydra, roc, sphinx, harpy, wyvern,
// phoenix, simurgh, salamander, plus Carroll's and Arthurian public-domain creatures). No trademarked monsters.
const ROAD_BEAST_DECK = {
    height: ['a Roc of the Crossroads', 'a Hippogriff', 'a Gryphon', 'a Manticore', 'a Cockatrice', 'a Wyvern', 'a Phoenix', 'a Sphinx of the Milestones', 'a Harpy Queen', 'a Simurgh', 'a Thunderbird', 'the Jabberwock', 'the Questing Beast', 'a Lindworm', 'a Ziz of the Heights'],
    deep: ['a Basilisk', 'a Hydra', 'a Lamia', 'a Magma Salamander', 'an Amphisbaena', 'a Cave Troll', 'a Grendel-kin', 'a Bone Naga', 'a Carrion Worm', 'a Catoblepas', 'a Membrane-Drinker', 'a Carapace Reaver', 'a Pulsing Deep-Larva', 'a Throat of the Abyss', 'a Cyst Anemone-Colony', 'a Bursting Spore-Brood']
};
// The EXOTIC realms beyond the broken bedrock and firmament: abyssal world-monsters below, planar/celestial powers
// above \u2014 all public-domain myth (Norse, Greek, biblical, Mesopotamian, Provençal). No trademarked monsters.
const EXOTIC_BEAST_DECK = {
    deep: ['the Tarasque', 'Nidhogg the Root-Gnawer', 'a J\u00f6rmungandr-spawn', 'Fafnir the Hoard-Wyrm', 'a Lesser Leviathan', 'a Behemoth-calf', 'an Echidna of the Deep', 'a Three-Headed Cerberus', 'the Lambton Worm', 'a Typhonic Horror', 'a Membrane-Drinker of the Abyss', 'a Great Carapace Reaver', 'an Elder Deep-Larva', 'a Gaping Throat of the Abyss', 'a Vast Cyst Anemone-Colony', 'a Towering Spore-Brood', 'a Sea-Drowned Kraken-Spawn', 'a Gnashing Bone-Hydra', 'the Pit-Mother Echidna', 'a Coiling Abyss-Naga', 'the Gorging Pit-Throat', 'a Bloated Cyst-Leviathan', 'the Mandible Pit-Reaver', 'a Spore-Veiled Colossus-Grub', 'the Tarasque of the Sump', 'a Many-Headed Sewer-Wyrm', 'the Behemoth of the Black Silt', 'a Polyp-Crowned Anemone-Titan', 'the Larval Pit-God', 'a Carapace Pit-Crawler', 'the Gelatinous Abyss-Jelly', 'a Worm-Cathedral Colony'],
    sky: ['a Seraph of the Void', 'an Ophan of Wheels-and-Eyes', 'an Empyreal Throne', 'Anzu the Storm-Bird', 'a Pegasus of the Outer Dark', 'a Living Constellation', 'an Aeon of the Planar Marches', 'a Cherub of Four Faces', 'a Demiurge\u2019s Watching Eye', 'a Choir-Archon', 'a Blazing Comet-Herald', 'an Aurora-Veil Power', 'a Marble Sky-Colossus', 'a Celestial Aries-Power', 'a Refracting Prism-Power', 'an Empyrean Phoenix', 'a Burning Solar-Seraph', 'the Wheel-Within-Wheel Ophan', 'an Empyreal War-Throne', 'a Storm-Crowned Anzu', 'the Pegasus of the Black Stars', 'a Living Zodiac-Constellation', 'an Aeon of the Glass Marches', 'a Six-Winged Cherub-Lord', 'the All-Seeing Demiurge', 'a Choir-Archon Triumphant', 'the Great Comet-Herald', 'an Aurora Throne-Veil', 'a Colossus of the High Vault', 'the Celestial Battering-Ram', 'a Prism-Archon of Refraction', 'the Phoenix of the Empyrean']
};

// Each distinctive beast archetype fights as distinctively as it looks: its own firing pattern + themed bullet colour.
// (true wyrms have no entry here, so they keep the raking dragon-breath.) Applied via styleBeast() at spawn.
const BEAST_COMBAT_STYLE = {
    tarasque: { pattern: 'sweep', color: '#ffd76a' }, leviathan: { pattern: 'wave', color: '#9fe9ff' },
    behemoth: { pattern: 'boulder', color: '#ffb24d' }, multihead: { pattern: 'fan', color: '#ff7a7a' },
    eyetyrant: { pattern: 'beam', color: '#ff4778' }, jelly: { pattern: 'globs', color: '#b7d7ff' },
    seraph: { pattern: 'ring', color: '#fff2c0' }, cherub: { pattern: 'ring', color: '#ffe9a8' },
    wheel: { pattern: 'spiral', color: '#ffe9a8' }, throne: { pattern: 'ring', color: '#f3e6c0' },
    stormbird: { pattern: 'bolt', color: '#bfe6ff' }, stormcloud: { pattern: 'bolt', color: '#bfe6ff' },
    voidhorse: { pattern: 'dash', color: '#c9b6ff' }, constellation: { pattern: 'beam', color: '#fff7c0' },
    eye: { pattern: 'beam', color: '#c9b6ff' }, construct: { pattern: 'ring', color: '#9fe9ff' },
    // NEW v6.05 species
    metroid: { pattern: 'globs', color: '#9fffe0' }, mandible: { pattern: 'pincer', color: '#b6ff5a' },
    larva: { pattern: 'lob', color: '#ffd66a' }, gorger: { pattern: 'spray', color: '#ff6a6a' },
    polyp: { pattern: 'volley', color: '#ff9bd2' }, spore: { pattern: 'cloud', color: '#cdffcd' },
    comet: { pattern: 'dash', color: '#fff2a8' }, aurora: { pattern: 'wave', color: '#bfa8ff' },
    colossus: { pattern: 'boulder', color: '#e8e0cf' }, skyram: { pattern: 'bolt', color: '#bfe6ff' },
    prism: { pattern: 'beam', color: '#ff8aff' }, phoenixfire: { pattern: 'firespread', color: '#ff7a3a' }
};

// NEW v6.30 mid-size beast tier: half-to-three-quarters the bulk of the great minibosses. A distinct class between
// the band fodder and the titans, seeded into BOTH the depths and the heights in numbers equal to the minibosses.
// Each carries a vector archetype (so it draws distinctively and inherits its matching attack via styleBeast).
// The eight SIGNATURE-GUARDIAN personas (one sky + one deep per era). Each boss also seeds weak surface-band
// DISGUISE-AVATARS (avatarName) the cat swats early; defeating those builds the boss's grudge (count + place-names).
const BOSS_PERSONAS_SKY = [
    { name: 'Bell Tower Gargoyle', avatarName: 'a roosting gargoyle', kind: 'gargoyle', move: 'swoop', pattern: 'ring', col: '#cfd6dd', tel: '#dfe6ee', dormant: true,
      awaken: 'The bell-tower gargoyle cracks its stone joints and yawns. \u201cFour hundred years on that ledge,\u201d it grinds, \u201cand the first thing to climb up is a cat. Typical.\u201d',
      defeat: 'The Bell Tower Gargoyle settles back into mere statuary with a long stony sigh, having decided the ledge was overrated anyway.' },
    { name: 'Spire Pursuivant', avatarName: 'a spire herald', kind: 'herald', move: 'swoop', pattern: 'fan', col: '#ffd36e', tel: '#ffe39a',
      awaken: 'The Spire Pursuivant unrolls a writ the length of a banner. \u201cBy proclamation,\u201d he announces to no one in particular, \u201cthis airspace is RESERVED.\u201d The cat is not on the list.',
      defeat: 'The Spire Pursuivant is brought down mid-proclamation, his writ fluttering off the spire to be read, eventually, by a startled pigeon.' },
    { name: 'Observatory Mesmer', avatarName: 'a brass-eyed acolyte', kind: 'mesmer', move: 'hover', pattern: 'spiral', col: '#b7a8ff', tel: '#cabcff',
      awaken: 'The Observatory Mesmer turns a slow spiral of brass and asks, in a voice like a clock running backward, whether the cat has truly CONSIDERED sitting very still.',
      defeat: 'The Observatory Mesmer loses the thread of its own hypnosis and, mesmerised by its own spiral, quietly winds down.' },
    { name: 'Gable Spectre', avatarName: 'a gable wisp', kind: 'spectre', move: 'phase', pattern: 'wave', col: '#cdeaff', tel: '#e2f3ff',
      awaken: 'The Gable Spectre seeps out from between the roof-slates, trailing the particular chill of a house that disapproves of guests after nine.',
      defeat: 'The Gable Spectre thins to a draught and is gone, leaving only the faint smell of an argument it forgot to finish.' }
];
const BOSS_PERSONAS_DEEP = [
    { name: 'Root Cellar Marquis', avatarName: 'a cellar pretender', kind: 'marquis', move: 'stalk', pattern: 'boulder', col: '#b88a5a', tel: '#d6ad82',
      awaken: 'The Root Cellar Marquis rises through the floor of his own cellar, brushing soil from a coat two centuries out of fashion. \u201cTrespass,\u201d he rumbles, \u201cis SO common.\u201d',
      defeat: 'The Root Cellar Marquis sinks back into his cellar with the wounded dignity of a man who has decided the party was beneath him.' },
    { name: 'Ossuary Reliquarian', avatarName: 'a bone sexton', kind: 'reliquarian', move: 'stalk', pattern: 'spray', col: '#d8cdb0', tel: '#ece3cd',
      awaken: 'The Ossuary Reliquarian sorts a tray of relics, frowns at a gap in the collection, and looks at the cat with the eye of a curator who has spotted a vacancy.',
      defeat: 'The Ossuary Reliquarian comes apart into a very tidy pile, its relics neatly catalogued at last.' },
    { name: 'Catacomb Anatomist', avatarName: 'a prosector\u2019s apprentice', kind: 'anatomist', move: 'stalk', pattern: 'bolt', col: '#7fd0a8', tel: '#a4e4c6',
      awaken: 'The Catacomb Anatomist sharpens an instrument no honest trade requires and observes that the cat presents \u201ca FASCINATING articulation of the spine.\u201d',
      defeat: 'The Catacomb Anatomist concludes its study abruptly, the specimen having declined to hold still and then declined, rudely, to lose.' },
    { name: 'Sewer Baron', avatarName: 'a sewer factor', kind: 'baron', move: 'stalk', pattern: 'globs', col: '#86b58e', tel: '#a8d0b0',
      awaken: 'The Sewer Baron wades up from his domain in a coat that drips with authority and several other things, and demands to know who let the air in.',
      defeat: 'The Sewer Baron returns to his depths with a dignified gurgle, his realm \u2014 to everyone\u2019s relief \u2014 entirely his own again.' }
];
const MIDBEAST_DECK = {
    deep: [
        { name: 'a Stalking Gnaw-Hound', arch: 'mandible' }, { name: 'a Cleft Maw-Lurker', arch: 'gorger' },
        { name: 'a Pallid Deep-Larva', arch: 'larva' }, { name: 'a Sump Polyp-Thing', arch: 'polyp' },
        { name: 'a Drifting Membrane-Spawn', arch: 'metroid' }, { name: 'a Lesser Carapace-Reaver', arch: 'worm' },
        { name: 'a Spore-Choked Hulk', arch: 'spore' }, { name: 'a Cyst-Brood Snapper', arch: 'jelly' },
        { name: 'a Gristle Naga-Thing', arch: 'worm' }, { name: 'a Lesser Bone-Behemoth', arch: 'behemoth' },
        { name: 'a Twin-Gullet Gorger', arch: 'gorger' }, { name: 'a Brine Polyp-Cluster', arch: 'polyp' },
        { name: 'a Crawling Spore-Sack', arch: 'spore' }, { name: 'a Pale Mandible-Crawler', arch: 'mandible' },
        { name: 'a Sodden Cyst-Jelly', arch: 'jelly' }, { name: 'a Lesser Sump-Hydra', arch: 'multihead' }
    ],
    sky: [
        { name: 'a Wheeling Harrier-Power', arch: 'wheel' }, { name: 'a Gaunt Comet-Wisp', arch: 'comet' },
        { name: 'a Lesser Aurora-Veil', arch: 'aurora' }, { name: 'a Cirrus Sky-Ram', arch: 'skyram' },
        { name: 'a Refracting Glimmer-Power', arch: 'prism' }, { name: 'a Choir-Acolyte', arch: 'cherub' },
        { name: 'a Stormling of the Marches', arch: 'stormbird' }, { name: 'a Watching Lesser-Eye', arch: 'eye' },
        { name: 'a Lesser Seraph-Fledgling', arch: 'seraph' }, { name: 'a Squall-Wisp Elemental', arch: 'stormcloud' },
        { name: 'a Minor Throne-Glimmer', arch: 'throne' }, { name: 'a Drifting Constellation-Mote', arch: 'constellation' },
        { name: 'a Pale Comet-Acolyte', arch: 'comet' }, { name: 'a Lesser Prism-Veil', arch: 'prism' },
        { name: 'a Marble Sky-Statuette', arch: 'colossus' }, { name: 'a Spinning Lesser-Wheel', arch: 'wheel' }
    ]
};

// Period-appropriate name pools per era (gender matches each era's established ruler), drawn fresh each run so the
// master of the house is a different, era-true person every time.
const RULER_NAMES = [
    { title: ['Lady', 'Dame', 'the Widow', 'Goodwife', 'Abbess'], given: ['Ysabel', 'Maud', 'Alianor', 'Cecily', 'Avice', 'Edeva', 'Rohese', 'Sybilla'], surname: ['Mothgoblet', 'de Vere', 'Ravensworth', 'of Gallowmere', 'Blackfen', 'Thistlewode', 'de Mowbray', 'Crowmarsh'] },
    { title: ['Dame', 'Mistress', 'Lady', 'the Widow'], given: ['Prudence', 'Tabitha', 'Joan', 'Bridget', 'Temperance', 'Eleanor', 'Griselda', 'Marion'], surname: ['Spoonwick', 'Hartlebury', 'Fennimore', 'Quayle', 'Ashdown', 'Pottersby', 'Greenleaf', 'Marlowe'] },
    { title: ['Madame', 'Lady', 'the Dowager', 'Comtesse'], given: ['Clotilde', 'Hortense', 'Seraphine', 'Amabel', 'Philippa', 'Octavia', 'Celestine', 'Rosamund'], surname: ['de Faux-Pas', 'Beaumont', 'Wycherley', 'de la Brume', 'Quennell', 'Harcourt-Snipe', 'Vandeleur', 'Pemberton'] },
    { title: ['Lord', 'Sir', 'the Honourable', 'Colonel', 'Baron'], given: ['Algernon', 'Mortimer', 'Cornelius', 'Percival', 'Augustus', 'Bartholomew', 'Reginald', 'Horatio'], surname: ['Blackmire', 'Grimsditch', 'Thorne', 'Cadwallader', 'Featherstonehaugh', 'Vane', 'Crouchback', 'Mallory'] }
];
// Why a given attribute runs high (a realistic backstory fragment) and what it makes the ruler ultimately WANT.
const ATTRIBUTE_REASONS = {
    acumen: 'keeps the ledgers like scripture after a near-ruin in their youth', authority: 'was obeyed from the cradle and has never been refused twice',
    piety: 'fears a very specific, personalised damnation', guile: 'learned early that a smile costs less than a bribe',
    sorcery: 'has read too far into the books that ought to stay shut', temper: 'inherited a famous family rage and a famous family goblet',
    vanity: 'commissioned eleven portraits and approved of none', militarism: 'measures worth in pikes and files every slight as a campaign',
    mercy: 'was once poor enough to remember exactly how it felt', avarice: 'built the whole fortune on something best not asked about'
};
const ATTRIBUTE_MOTIVES = {
    acumen: 'to keep the estate solvent enough to outlast every rival house', authority: 'absolute, unquestioned rule over every soul on the land',
    piety: 'to buy or frighten a way into heaven', guile: 'to win without ever being seen to play',
    sorcery: 'a power the crypt has not yet agreed to surrender', temper: 'mostly, to be left alone before the bells ring',
    vanity: 'to be adored, painted, and never once contradicted', militarism: 'a war small enough to win and loud enough to be noticed',
    mercy: 'the house remembered as kind, whatever it costs', avarice: 'more, and then a little more than that'
};

// The ruler is always married; while one spouse possesses the cat, the CONSORT runs the other half of the house.
// Their duty (chosen per run) is what you see them busy with as they drift through the background.
const CONSORT_DUTIES = [
    { label: 'household command', flashes: ['{C} drills the house-guard along the wall \u2014 a show of force the rivals will hear of.', '{C} reviews the gun-crews; for a moment the muster stands sharper.'] },
    { label: 'the guests', flashes: ['{C} sweeps the long gallery, dazzling the visitors so none think to watch the cat.', '{C} holds court among the guests; the salon glitters and forgets to be suspicious.'] },
    { label: 'the upper rooms', flashes: ['{C} drifts the upper floor on a slow inspection, counting candlesticks and sins alike.', '{C} glides room to room above, and the servants stand a little straighter.'] },
    { label: 'the stores', flashes: ['{C} prowls the cellars tallying stores, and the steward suddenly finds his sums.', '{C} tours the larders; the kitchen pretends it was always this tidy.'] }
];

// Subterranean liquids for the deep levels. Two families: MOLTEN (lethal heat) and the game's own arcane fluid,
// "moon-ichor" (a luminous, half-alive liquid that bleeds up from the deepest stone). Each era flavours and
// escalates them. The layered hot / strange deep-fluid idea-space is inspired by the genre's deep-cave tradition,
// rendered here in this game's own terms.
const DEEP_LIQUID_THEMES = [
    { molten: 'tallow-magma sump', ichor: 'grave-mere of moon-ichor', acid: 'verdigris bile-acid', moltenTint: '#ff5a1e', ichorTint: '#9fe9ff', acidTint: '#7cff5a', count: 3 },
    { molten: 'rendering-vat magma', ichor: 'quicksilver moon-ichor', acid: 'saltpetre aqua-fortis', moltenTint: '#ff6a22', ichorTint: '#c8b6ff', acidTint: '#9bff66', count: 4 },
    { molten: 'phlogiston magma', ichor: 'aether-ichor distillate', acid: 'vitriol-green dissolvent', moltenTint: '#ff7b2c', ichorTint: '#b6ffe6', acidTint: '#6fff7a', count: 5 },
    { molten: 'foundry lava', ichor: 'gaslit spectral ichor', acid: 'chlorotic gasworks acid', moltenTint: '#ff4d12', ichorTint: '#a9c2ff', acidTint: '#86ff4d', count: 6 }
];

const SCORE_VALUES = {
    candle: 50,
    key: 250,
    heart: 150,
    relic: 3000,
    need: 5000,
    enemy: 1000,
    room: 200,
    gate: 750,
    era: 25000,
    secret: 10000
};

const GAME_MODE = { ATTRACT: 'attract', PLAYING: 'playing', PAUSED: 'paused', COMMANDS: 'commands', INITIALS: 'initials', INTERLUDE: 'interlude', JOURNEYS: 'journeys', MAP: 'map', LIBRARY: 'library' };
// SCORE DISPLAY: one extra (9th) digit, and the top 3 highest-denomination positions roll over into BASE-36 (0-9 then
// A-Z) once the score passes 99,999,999 and reaches 100,000,000 \u2014 so the score can climb to 'ZZZ999999' (\u224846.66 billion).
// Below 100M it shows as plain 9-digit decimal. The STORED score is always a raw integer; this is purely a DISPLAY
// transform, so all arithmetic, high-score ranking and save/load stay correct. Used everywhere a cumulative score is shown.
const SCORE_MAX = 46655999999; // 'ZZZ999999' = base-36 top-3 (the millions count) + 6 decimal (the sub-million remainder)
function formatScore(n) {
    n = Math.max(0, Math.min(SCORE_MAX, Math.floor(n || 0)));
    if (n < 100000000) return String(n).padStart(9, '0');
    const millions = Math.floor(n / 1000000), low = n % 1000000;
    return millions.toString(36).toUpperCase().padStart(3, '0') + String(low).padStart(6, '0');
}

// NAMED JOURNEYS \u2014 save/continue like the 1986 Legend of Zelda cartridge: the player names a save file and the game
// checkpoints to it at each era. Stored in localStorage (the downloadable build has a real browser; harnesses stub it).
// One slot-index lists the journeys; each journey is its own key. Pattern ported from the prior games' SaveSystem.
const JOURNEY_PREFIX = 'ffof:journey:';
const JOURNEY_INDEX_KEY = 'ffof:journey-index';
const JOURNEY_SCHEMA = 1;
const MAX_JOURNEYS = (typeof window !== 'undefined' && window.fofDesktop) ? 12 : 8;
function listJourneys() {
    try { const a = JSON.parse(localStorage.getItem(JOURNEY_INDEX_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
}
function saveJourneyRecord(name, state) {
    if (!name) return false;
    try {
        const payload = { schema: JOURNEY_SCHEMA, savedAt: Date.now(), name, state };
        localStorage.setItem(JOURNEY_PREFIX + name, JSON.stringify(payload));
        let idx = listJourneys();
        const meta = { name, savedAt: payload.savedAt, stage: state.stage || '?', eraIndex: state.eraIndex || 0, score: state.score || 0 };
        const ex = idx.findIndex(s => s.name === name);
        if (ex >= 0) idx[ex] = meta; else idx.push(meta);
        idx.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
        if (idx.length > MAX_JOURNEYS) { for (const d of idx.slice(MAX_JOURNEYS)) localStorage.removeItem(JOURNEY_PREFIX + d.name); idx = idx.slice(0, MAX_JOURNEYS); }
        localStorage.setItem(JOURNEY_INDEX_KEY, JSON.stringify(idx));
        try { if (window.fofSteam) window.fofSteam.consider({ journey: true }); } catch (e) {}
        return true;
    } catch (e) { return false; }
}
function loadJourneyRecord(name) {
    try { const raw = localStorage.getItem(JOURNEY_PREFIX + name); if (!raw) return null; const p = JSON.parse(raw); return (p && p.state) ? p : null; } catch (e) { return null; }
}
function deleteJourneyRecord(name) {
    try { localStorage.removeItem(JOURNEY_PREFIX + name); localStorage.setItem(JOURNEY_INDEX_KEY, JSON.stringify(listJourneys().filter(s => s.name !== name))); return true; } catch (e) { return false; }
}
const ATTRACT_PAGES = ['title', 'demo', 'commands', 'library', 'scores'];
// Global readability multiplier: every dialogue box, flash toast, and interlude beat is held this much longer
// so a human can actually finish reading lord/lady action reports, concern text, and seizure lines.
const DIALOGUE_HOLD_SCALE = 1.5;
const INITIALS_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ.-!?0123456789 ';
const HIGH_SCORE_KEY = 'familiarArcadeHighScoresV1';
const OPTIONS_KEY = 'familiarOptionsV1';
const DEFAULT_HIGH_SCORES = [
    ['CAT', 125000, 74, 66, '1908 AD'], ['MOG', 98000, 61, 48, '1764 AD'], ['PAW', 84500, 55, 42, '1589 AD'], ['HSS', 72000, 47, 36, '1589 AD'], ['FUR', 65000, 39, 31, '1485 AD'],
    ['BIS', 59000, 38, 24, '1485 AD'], ['HEX', 54000, 31, 29, '1485 AD'], ['PUD', 50000, 28, 22, '1485 AD'], ['RAT', 45500, 26, 19, '1485 AD'], ['ORB', 41000, 24, 18, '1485 AD'],
    ['WET', 37000, 20, 16, '1485 AD'], ['YOW', 33000, 18, 14, '1485 AD'], ['ASH', 29000, 16, 12, '1485 AD'], ['FNG', 25000, 14, 10, '1485 AD'], ['SOT', 21000, 12, 8, '1485 AD'],
    ['KEY', 18000, 9, 8, '1485 AD'], ['OLD', 15000, 8, 6, '1485 AD'], ['MTH', 12000, 6, 5, '1485 AD'], ['BOG', 9000, 4, 4, '1485 AD'], ['NEW', 5000, 2, 1, '1485 AD']
].map(([initials, score, mundane, arcane, stage]) => ({ initials, score, mundane, arcane, stage, needs: 0, relics: 0, rooms: 0 }));

const IS_TOUCH_DEVICE = (typeof window !== 'undefined') && (('ontouchstart' in window) || (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches));
// On touch devices the splash / tutorial / command / pause / menu screens must describe the ON-SCREEN
// buttons, not keyboard keys. mobControls() rewrites control phrasings to the touch controls; it is a
// strict no-op on desktop (returns the string unchanged), so the keyboard build is byte-for-byte identical.
function mobControls(s) {
    if (!IS_TOUCH_DEVICE || typeof s !== 'string') return s;
    const G = [
        // long phrases / whole sentences first
        ['ROTARY INITIAL ENTRY: UP/DOWN changes letter, LEFT/RIGHT moves, SPACE confirms.', 'ROTARY INITIAL ENTRY: the D-PAD changes the letter and moves it; the \u2713 button confirms.'],
        ['Finish the third letter with SPACE or ENTER to post your score.', 'Finish the third letter with the \u2713 button to post your score.'],
        ['Up / Down  browse      Left / Right  switch shelf      Del  reset records      L / Esc  leave', 'D-PAD  browses & switches shelf              the \u2715 button  leaves'],
        ['Hold Shift to extend upward; JUMP while stretched to spring up onto high platforms', 'Hold the STRETCH button to extend upward; tap JUMP while stretched to spring up onto high platforms'],
        ['J or X for claw swipe; repeat for long claw-combo chains', 'the CLAW button \u2014 tap it repeatedly for long claw-combo chains'],
        ['J / X CLAW    K / Z MAGIC    Q / E SPELLS', 'CLAW  \u00b7  CAST  \u00b7  Q / E CYCLE'],
        ['PRESS W / S OR UP / DOWN NEAR MARKER', 'TAP THE \u25B2 / \u25BC BUTTON NEAR A MARKER'],
        ['CHAIN J / X; MIX JUMP, STRETCH, UP, DOWN', 'CHAIN CLAW; MIX JUMP, STRETCH, \u25B2, \u25BC'],
        ['JUMP (W/Up) while stretched', 'tap JUMP while stretched'],
        ['Jump is now W/Up; Space is your gun.', 'Jump is the JUMP button; FIRE is your gun.'],
        ['Space fires a shot in the way you face.', 'The FIRE button fires a shot in the way you face.'],
        ['Hold DOWN (S / \u2193) while you claw', 'Hold the \u25BC button while you claw'],
        ['Hold UP (W / \u2191) for the RISING TALON', 'Hold JUMP for the RISING TALON'],
        ['Cycle spells with Q/E before casting.', 'Cycle spells with the Q / E buttons before casting.'],
        ['press up or down to travel', 'tap the \u25B2 or \u25BC button to travel'],
        ['C opens/closes this command reference during play', 'The ? button opens / closes this command reference during play'],
        ['P or Escape opens the pause and options overlay', 'The PAUSE button opens the pause and options overlay'],
        ['Tab opens a full survey map', 'The MAP button opens a full survey map'],
        ['In the Library (L),', 'In the Library (the LIBRARY button on the title),'],
        ['K or Z casts selected spell', 'The CAST button casts the selected spell'],
        ['Q / E rotate spells', 'The Q / E buttons rotate spells'],
        ['J / X NEAR CRACKED BLOCKS', 'CLAW NEAR CRACKED BLOCKS'],
        ['B NEAR SPIES, RIVALS & LOYALISTS', 'THE B BUTTON NEAR SPIES, RIVALS & LOYALISTS'],
        ['M toggles audio', 'Use your device volume / silent switch'],
        // footer phrases
        ['X: EXPLANATIONS (X AGAIN TO CYCLE)', 'HOW-TO BUTTON (TAP AGAIN TO CYCLE)'],
        ['PRESS C / SPACE / ENTER / ESC TO RETURN', 'TAP THE \u2715 BUTTON TO RETURN'],
        ['PRESS SPACE TO CONTINUE', 'TAP THE \u2713 BUTTON TO CONTINUE'],
        ['PRESS SPACE TO START', 'TAP THE START BUTTON'],
        ['SPACE / C / ESC: BACK', 'THE \u2715 BUTTON GOES BACK'],
        ['X: NEXT EXPLANATION', 'HOW-TO \u2014 NEXT'],
        ['SPACE STARTS GAME', 'TAP START'],
        ['X CYCLES EXPLANATIONS', 'HOW-TO CYCLES PAGES'],
        ['C: COMMAND CARD', '? = COMMAND CARD'],
        ['SPACE / C: BACK', ''],
        ['SPACE: START', 'START BUTTON'],
        ['X: EXPLANATIONS', 'HOW-TO BUTTON'],
        ['L: THE LIBRARY', 'LIBRARY BUTTON'],
        ['L: LIBRARY', 'LIBRARY BUTTON'],
        ['J: JOURNEYS', 'JOURNEYS BUTTON'],
        ['C: COMMANDS', '? BUTTON'],
        ['P / ESC: PAUSE', 'PAUSE BUTTON'],
        ['M: MUTE', ''],
        ['X: BACK TO TITLE', 'THE \u2715 BUTTON'],
        ['T: BACK TO THE TITLE', ''],
        ['ESC: THE LIBRARY', 'THE \u2715 BUTTON \u2192 LIBRARY'],
        ['DEL: RESET SCORES', ''],
        ['UP/DOWN SELECT', 'D-PAD SELECTS'],
        ['ENTER/SPACE CONFIRM', 'the \u2713 BUTTON CONFIRMS'],
        ['P/ESC RESUME', 'the \u2715 BUTTON RESUMES'],
        ['UP / DOWN change letter', 'D-PAD changes letter'],
        ['LEFT / RIGHT move', '\u25C0 \u25B6 move'],
        ['SPACE begin', 'the \u2713 button begins'],
        ['BACKSPACE delete', ''],
        ['ESC cancel', 'the \u2715 button cancels'],
        ['UP / DOWN select', 'D-PAD selects'],
        ['SPACE continue / new', 'the \u2713 button continues / starts new'],
        ['DELETE erase', ''],
        ['ESC back to title', 'the \u2715 button goes back'],
        // key tags in labels / remaining inline refs (after the specific phrases)
        ['BETRAY (B)', 'BETRAY (B button)'],
        ['ALLEGIANCE (B)', 'ALLEGIANCE (B button)'],
        ['INFILTRATORS / ALLIES (B)', 'INFILTRATORS / ALLIES (B button)'],
        ['ESTATE SURVEY (Tab)', 'ESTATE SURVEY (MAP button)'],
        ['HOLD SHIFT', 'HOLD THE STRETCH BUTTON'],
        ['SPACE TO FIRE', 'TAP FIRE'],
        ['holding up/down', 'holding the \u25B2 / \u25BC button'],
        ['W/S or Up/Down', 'the \u25B2 / \u25BC buttons'],
        ['A/D or ArrowLeft/ArrowRight', 'the \u25C0 / \u25B6 buttons'],
        ['W or ArrowUp', 'the JUMP button'],
        ['Space (shmup fire)', 'the FIRE button'],
        ['portals (B)', 'portals (the B button)'],
        ['(W/Up)', '(JUMP)']
    ];
    for (let i = 0; i < G.length; i++) { if (G[i][0]) s = s.split(G[i][0]).join(G[i][1]); }
    return s.replace(/\s{2,}$/, '').replace(/\s{6,}/g, '      ');
}
const COMMAND_LINES = [
    ['MOVE', 'A/D or ArrowLeft/ArrowRight'],
    ['JUMP', 'W or ArrowUp'],
    ['SHOOT', 'Space (shmup fire)'],
    ['BETRAY (B)', 'near Spy: take silver  \u2022  as traitor near a creature: open a portal'],
    ['STRETCH', 'Hold Shift to extend upward; JUMP while stretched to spring up onto high platforms'],
    ['ATTACK', 'J or X for claw swipe; repeat for long claw-combo chains'],
    ['COMBO SHAPING', 'Attack while airborne, stretching, or holding up/down for variant finishers'],
    ['BREAK SECRETS', 'Swipe cracked terrain blocks; spells and stretch pressure can also reveal secrets'],
    ['MAGIC', 'K or Z casts selected spell. Spells also OPEN ROUTES: Moth Veil floats you up to high ledges (hold JUMP), Mirror Step phases through hazards and thin walls, Ash Star burns scorch-sealed walls, Root Bell stirs resonant stone. Each spell also hits its matching foe harder.'],
    ['SPELL SELECT', 'Q / E rotate spells'],
    ['ALLEGIANCE (B)', 'near a Rival: take silver (turn traitor) \u2022 near a Loyalist: reswear oath (turn loyal). Reversible anytime.'],
    ['INFILTRATORS / ALLIES (B)', 'as traitor: open a portal (infiltrator, sabotages your lord) \u2022 as loyal: rally an ally (green hearts, aids your lord)'],
    ['DOUBLE-CROSS', 'Shoot infiltrators for a bounty. NEVER shoot your own allies when loyal (\u221212000!). As a traitor, shooting the lord\u2019s green-heart guards pays +12000.'],
    ['ODD PASSAGES', 'W/S or Up/Down near dumbwaiters, chutes, chimneys, hoists (convenience teleports)'],
    ['WAYSTATIONS', 'On the long road, W/S or Up/Down at a coach-road landmark fast-travels you ahead to the next. Each landmark hides an elite + loot cache.'],
    ['ESTATE SURVEY (Tab)', 'Tab opens a full survey map of the estate \u2014 every named region you have entered, the house vs the grounds & road, and a marker for where you stand. Unentered regions stay unsurveyed.'],
    ['DESCEND / CLIMB', 'The zig-zag shafts run the WHOLE column \u2014 high sky to deep crypt. Bedrock catches falls (no death). Both extremes run deep/high and teem with unique beasts.'],
    ['EXTREME SPACES', 'Spies bribe harder at the deeps & heights; as a traitor, infiltrators slip in on their own far more there. Rich pickings, real danger.'],
    ['HOUSE SERVICE', 'High Mundane/Arcane scores unlock routes and visitor reactions. GUESTS are tended by your lord/lady, who periodically spends Manor Mana to entertain them \u2014 keep the estate prosperous and the audiences go well.'],
    ['COMMAND CARD', 'C opens/closes this command reference during play'],
    ['PAUSE / OPTIONS', 'P or Escape opens the pause and options overlay'],
    ['MUTE', 'M toggles audio'],
    ['FRAMESKIP (F)', 'MAME-style detail/smoothness trade: F cycles frameskip 0 \u2192 1 \u2192 \u2026 \u2192 12 \u2192 off. Each step draws one fewer frame (the cat still MOVES every frame) and raises the adaptive-detail ceiling \u2014 turn it up to force the deeps, heights and exotic realms to show their full detail (rock formations, strata, beasts) on a slower machine, at the cost of a choppier picture.'],
    ['THE ORTHON FAMILIAR', 'Froissart tells of Orthon, a spirit that served its lord and brought him true tidings from every land by night. Your possessing master treats you as just such a familiar \u2014 and, like Orthon, you may stay faithful or turn.'],
    ['THE LYNWOOD CHRONICLE', 'Across the eras you meet echoes of Yonge\u2019s Lances of Lynwood (1855): the blue crosslet on argent, loyal Sir Eustace, his orphaned ward Arthur, the Gascon squire Gaston d\u2019Aubricour, and the covetous kinsman Fulk Clarenham \u2014 a tale of loyalty that \u201Coften cost them dear.\u201D'],
    ['THE COMPENDIUM (Library)', 'In the Library (L), Del wipes all discovery records back to unrecorded. R is a hidden debug key that does the opposite \u2014 it records every entry at once; it is intentionally not shown on the Library page itself.'],
    ['OBJECTIVE', 'Recover 2 House Needs, survive possession, reach the era door \u2014 then HELP YOUR LORD survive the climax boss. Your loyalty decides their fate.']
];

const TUTORIAL_STEPS = [
    {
        title: '1. STRETCH TO REACH HIGH ROUTES',
        cue: 'HOLD SHIFT',
        text: 'The cat is not a glowing circle: the long black column is your Familiar stretching upward. Use it like a living ladder to touch high platforms, relics, House Needs, candles, and balcony exits. JUMP (W/Up) while stretched to spring up and land solidly on platforms above you.',
        tip: 'Stretch drains Stretch Power. The bigger the stretch when you jump, the higher you spring. Falls now land you cleanly on platforms instead of dropping through.',
        x: 480,
        y: 790,
        stretch: 310,
        callout: 'Your head can collect objects while the body anchors below.'
    },
    {
        title: '2. FIGHT WITH CLAWS OR SELECTED MAGIC',
        cue: 'J / X CLAW    K / Z MAGIC    Q / E SPELLS',
        text: 'The pulsing ring is a spell impact zone, not decoration. Claws hit in front of your face; magic costs Manor Mana but can strike horrors, slow them, shield you, or blink you forward.',
        tip: 'If the circle overlaps an enemy, the spell can damage or affect it. Cycle spells with Q/E before casting.',
        x: 500,
        y: 690,
        spell: true,
        enemy: true,
        callout: 'Orange circle = Ash Star blast radius.'
    },
    {
        title: '3. HOUSE SERVICE MARKERS ARE SIDE JOBS',
        cue: 'TOUCH VISITOR MARKERS',
        text: 'Glowing visitors are not random ghosts. Touch them with your body or stretched head to resolve Mundane or Arcane household problems, earn subscores, and receive keys, health, mana, or powerups.',
        tip: 'House Service raises your final arcade board stats and may become route-gating later.',
        x: 520,
        y: 740,
        concern: true,
        callout: 'Visitor marker: settle the absurd errand for reward.'
    },
    {
        title: '4. ODD PASSAGES MOVE BETWEEN FLOORS',
        cue: 'PRESS W / S OR UP / DOWN NEAR MARKER',
        text: 'Dumbwaiters, laundry chutes, chimneys, baskets, and hoists are fast vertical routes. Stand near the marked contraption, then press up or down to travel to another part of the manor.',
        tip: 'Some passages require relics such as the Rafter Rosary before the house lets you abuse architecture.',
        x: 560,
        y: 810,
        passage: true,
        callout: 'Passage prop: use vertical inputs when the prompt appears.'
    },
    {
        title: '5. POSSESSION: THE LORD MARCHES YOU TO A TASK',
        cue: 'SURVIVE THE LORD / LADY ERRAND',
        text: 'When the screen crackles and the cat\u2019s eyes glow, your aristocratic master seizes the Familiar and marches it to a NEARBY task \u2014 usually a mundane household chore (meddling with a scullion, miller, sweep, or other manor folk), occasionally a strategic errand to a green-hearted defender. You lose the controls while they steer; their orders almost always make the estate worse.',
        tip: 'Lasts only a few seconds and ends once the errand is done; Clockwork Plum can freeze it. Most masters bungle the order (ruin), but a rare shrewd lord makes the estate prosper. The manor folk differ by era \u2014 villeins, footmen, sweeps, and the like.',
        x: 560,
        y: 760,
        possessed: true,
        callout: 'Glowing eyes + twitchy aura = the lord is steering you to a chore.'
    },
    {
        title: '6. CRACKED TERRAIN HIDES ROUTES AND RELICS',
        cue: 'J / X NEAR CRACKED BLOCKS',
        text: 'Some stones, false walls, chimney bricks, thorn knots, and moonlit plaster blocks can be clawed apart. Several hide powerups; others reveal improper passages the house hoped you would not notice. Violet-cracked blocks are inscriptions \u2014 break them for a score bounty and a sip of mana, and read what long-dead hands scratched into the deep and the heights.',
        tip: 'Claw swipes always work. Magic bursts and stretch pressure can also weaken secret blocks from awkward angles.',
        x: 520,
        y: 790,
        secretBlock: true,
        callout: 'Cracked terrain: break it to uncover powerups or new routes.'
    },
    {
        title: '7. CLAW COMBOS CHANGE WITH POSTURE',
        cue: 'CHAIN J / X; MIX JUMP, STRETCH, UP, DOWN',
        text: 'The Familiar now has an old-arcade claw chain: jabs, rakes, uppercuts, tail wheels, drop attacks, stretch slashes, and riot finishers. Your posture changes the move and the cat animates with articulated paws, spine, tail, ears, and whiskers. Hold DOWN (S / \u2193) while you claw for the GRAVE-BOOT DROP \u2014 a brick-bomb that smashes the floor beneath you to break DOWN through strata into the lava-deeps. Hold UP (W / \u2191) for the RISING TALON \u2014 an up-swipe that cracks the ceiling and launches you UP toward the firmament.',
        tip: 'Those two swipes are your Metroid-style bombs: smash the mortared VAULT-SEALS (above and below) and thread the hidden, zig-zagging crawl corridors to the vaults. Lower lava-vaults bank estate prosperity & Arcane Service for the siege; upper firmament-vaults give the cat lasting vigour and another spirit-familiar.',
        x: 520,
        y: 790,
        combo: true,
        callout: 'UP+claw = Rising Talon (smash up / launch). DOWN+claw = Grave-Boot Drop (smash down through strata).'
    },
    {
        title: '8. SHOOT LIKE A SHMUP',
        cue: 'SPACE TO FIRE',
        text: 'Space fires a shot in the way you face. Dozens of creatures crawl and fly through every house \u2014 mice, bats, ravens, wisps, gargoyles, and deep-crypt scorpions and sky wyverns found only far below or high above. Fodder drops weapon pickups: P power, S spread, R rapid, I pierce, O rotating Option sparks that fire with you.',
        tip: 'Jump is now W/Up; Space is your gun. Options orbit you and add firepower.',
        x: 520,
        y: 760,
        callout: 'Clear swarms for score and powerups; explore the depths and the heights for rare beasts.'
    },
    {
        title: '9. LOYALTY IS A CHOICE YOU KEEP MAKING',
        cue: 'B NEAR SPIES, RIVALS & LOYALISTS',
        text: 'Rivals offer silver to betray your lord (turn traitor); Loyalists let you reswear your oath (turn loyal). They appear repeatedly, so you can flip allegiance whenever you like. As a TRAITOR you open portals (B) to let creatures in as Infiltrators that sabotage your lord. As LOYAL you rally Allies (green hearts) that defend the house.',
        tip: 'Shoot infiltrators for a bounty. NEVER shoot your own allies when loyal (\u221212000). The lord also fields green-heart guards on their own \u2014 as a traitor those are worth +12000 each, but a genius lord\u2019s elite guards bite back.',
        x: 520,
        y: 760,
        callout: 'Rotating "I" ring = infiltrator (yours, sabotage). Rotating green hearts = ally (the house\u2019s defender).'
    },
    {
        title: '10. THE CLIMAX: YOUR LORD FIGHTS, NOT YOU',
        cue: 'REACH THE ERA DOOR',
        text: 'At the era\u2019s end your lord or lady faces a boss in single combat \u2014 you cannot leave until their fate is shown. Your record decides it: faithful service makes them win handily; betrayal leaves them weak as henchmen swarm. Infiltrators you let in weaken them; allies you rallied reinforce them. You may help with your shots, but they out-fight you by a wide margin.',
        tip: 'Every house rolls fresh: the lord\u2019s retinue and wit, and the enemy\u2019s army size and cunning, all vary wildly. A smart lord or smart enemy will summon reinforcements when they sense the tide turn.',
        x: 520,
        y: 760,
        callout: 'THE HOUSE STANDS or THE HOUSE FALLS \u2014 then you drift to the next century.'
    },
    {
        title: '11. THE DEEPS AND THE HEIGHTS RUN FAR',
        cue: 'STRETCH-JUMP & RIDE THE SHAFTS',
        text: 'Every house is a tall world. The zig-zag shafts run the whole column, from the high sky down to the deep crypt far below the floor. Drop down the open centre to descend; spring up the ledges (stretch then jump) to climb. Each extreme has its own beasts \u2014 scorpions, grave worms and tomb spiders in the depths; wyverns, harpies and thunder rocs in the heights \u2014 and they differ every era.',
        tip: 'The abyss floor catches almost every fall, so plunging is mostly safe travel \u2014 BUT the deepest level now floods with molten rock and luminous moon-ichor that will unmake you, and a rare bottomless precipice can drop you clean off the world. Mirror Step phases you through the liquids. The deeper or higher you go, the more spies offer silver, and as a traitor the more infiltrators sneak in on their own.',
        x: 520,
        y: 760,
        callout: 'Both extremes are rich in score and danger. Stretch+Jump is your ladder \u2014 but mind the molten seas.'
    },
    {
        title: '12. TAX PHANTOMS, THE LEVY, AND MINIBOSSES',
        cue: 'DEFEND YOUR FOLK; FELL THE GUARDIANS',
        text: 'TAX PHANTOMS are named for what they are: the lingering spectres of unjust tithes, arrears and seized rents \u2014 grievances that never died. While they haunt the estate they drag its PROSPERITY down (the ESTATE meter slides left), exactly as a let-in Infiltrator does. Cut them down and the tenants breathe easier: your loyalty rises and the bleed stops. At the end-battles the household turns out a LEVY of common folk \u2014 zero-level men-at-arms with pitchforks \u2014 who melee and loose ranged blows; infiltrators and rival skirmishers will cut them down (bleeding prosperity), so your rallied ALLIES must defend them.',
        tip: 'MINIBOSSES come good and evil: allied officers and visiting champions fight FOR the house; subterranean horrors guard the deeps and mythic terrors haunt the heights. Each has competency attributes \u2014 Might, Cunning, Ferocity \u2014 that scale its toughness, aim and bite.',
        x: 520,
        y: 760,
        callout: 'Infiltrators AND tax phantoms drain prosperity while they persist \u2014 clear them to stop the bleed.'
    },
    {
        title: '13. BRICK-BOMBS, LIQUIDS & SEALED VAULTS',
        cue: 'DOWN-SWIPE SMASHES DOWN; UP-SWIPE SMASHES UP',
        text: 'Hold DOWN while clawing for the GRAVE-BOOT DROP \u2014 a brick-bomb that smashes the floor to break DOWN through the strata \u2014 and UP for the RISING TALON, which cracks the ceiling and launches you upward. The deepest level is no safe drop: it floods with lethal MOLTEN rock and luminous MOON-ICHOR, and the descending biome layers each have their own name (announced as you cross into them). A rare bottomless precipice can drop you clean off the world.',
        tip: 'The deep seas come in three flavours \u2014 molten LAVA, mana MOON-ICHOR, and green ACID \u2014 all damaging now rather than instantly fatal. Crack mortared VAULT-SEALS, and the tougher STRUCTURAL BEDROCK below (smash down) and FIRMAMENT BARRIERS above (smash up) to breach exotic realms beyond. Lower vaults bank prosperity & Arcane Service; upper vaults grant lasting vigour. Mirror Step phases you through the liquids.',
        x: 520,
        y: 760,
        callout: 'DOWN+claw = smash down to the lava-deeps. UP+claw = smash up to the firmament. Both open vaults.'
    },
    {
        title: '14. THE ROAD IS A WORLD OF ITS OWN',
        cue: 'THE RIGHT-HAND ROAD HAS DEEPS AND HEIGHTS TOO',
        text: 'The right-hand road is no longer a flat lane: it has its OWN deeps (denser and more maze-like than the manor) and its OWN heights, with distinct biomes and names. Climb-shafts open at intervals \u2014 drop through a gap in the road into the underworld, then ride the shaft ledges (or Rising Talon / Moth Veil) back UP to the road. Concerns and House Needs are strewn through the road and its deeps and heights in the same proportion as the manor.',
        tip: 'Some things live ONLY on the road \u2014 a whole menagerie of public-domain fantastic beasts rules its skies (roc, gryphon, manticore, wyvern, sphinx, hydra, the jabberwock, the questing beast and more) with maze-guardians below \u2014 while GUESTS are found only in the manor. The road hides its own sealed vaults.',
        x: 520,
        y: 760,
        combo: true,
        callout: 'Drop into the road-deeps through the shaft gaps; the shaft ledges always carry you back up.'
    },
    {
        title: '15. BREACH THE EXOTIC SUB-DEEP & SKY',
        cue: 'DOWN+CLAW THE SEAL, THEN FALL THE SHAFT',
        text: 'Far below the lava-deeps lies a vast HIDDEN REALM. Smash the STRUCTURAL BEDROCK SEAL with a DOWN+claw (Grave-Boot Drop) to open a shaft, then ride the clean central column straight DOWN \u2014 a long free-fall into the EXOTIC SUB-DEEP, where public-domain leviathans, tarasques, world-serpents and behemoths lair in the dark. Mirror its opposite above: a UP+claw (Rising Talon) cracks the FIRMAMENT BARRIER, and you climb the shaft ledges into the EXOTIC SKY of seraphim, thrones, and living constellations.',
        tip: 'The fall is now a true plunge \u2014 the open centre of each breach shaft drops you all the way to the abyss floor, which catches you; only a rare bottomless precipice costs a life. The deep seas (molten LAVA, moon-ICHOR, green ACID) now pool ON the rock as lakes and channels: hop the thin channels and skirt the wide lakes along the dry rock between them. Mirror Step phases you through liquid in a pinch.',
        x: 520,
        y: 760,
        combo: true,
        callout: 'DOWN+claw seal \u2192 free-fall to the sub-deep. UP+claw barrier \u2192 climb to the exotic sky.'
    }
];

const EXPANDED_VISUAL_ASSETS = {
    familiarForms: 'assets/familiar-alt-forms-16up.webp',
    portraits: 'assets/lord-lady-portrait-pack-16up.webp',
    enemies: 'assets/household-horror-enemies-16up.webp',
    visitors: 'assets/folklore-visitor-monsters-16up.webp',
    exteriorBackgrounds: 'assets/castle-exterior-background-pack-16up.webp',
    cryptBackgrounds: 'assets/crypt-cellar-background-pack-16up.webp',
    manorBackgrounds: 'assets/manor-room-background-pack-16up.webp',
    terrain: 'assets/terrain-tiles-16-biomes.webp',
    ui: 'assets/ui-frames-icons-16up.webp',
    magic: 'assets/magic-spell-vfx-16up.webp',
    powerups: 'assets/powerups-relics-16up.webp',
    attributeIcons: 'assets/raster-attribute-icons-32up.webp',
    indicatorIcons: 'assets/raster-pickup-indicator-icons-32up.webp',
    houseNeeds: 'assets/house-need-items-16up.webp',
    guests: 'assets/guest-npc-sprites-16up.webp',
    doors: 'assets/era-door-gate-props-16up.webp',
    breakables: 'assets/candles-breakables-drops-16up.webp',
    titleArt: 'assets/title-marketing-art-pack-16up.webp'
};

// A curated handful of the 256-PNG enhancement library is actually wired (loaded in the BACKGROUND, drawn at low
// opacity and governor-gated) so the primary Rosebud art stays dominant (~90%). The full set ships in assets/fx.
const ENHANCEMENT_FX = {
    fxParEmber: 'assets/fx/particle-ember.png', fxParStar: 'assets/fx/particle-star.png',
    fxParSnow: 'assets/fx/particle-snow.png', fxParSpore: 'assets/fx/particle-spore.png',
    fxParAsh: 'assets/fx/particle-ash.png', fxParMote: 'assets/fx/particle-mote.png',
    fxVigManor: 'assets/fx/vignette-biome05.png', fxVigDeep: 'assets/fx/vignette-biome08.png',
    fxVigSky: 'assets/fx/vignette-biome03.png', fxVigExotic: 'assets/fx/vignette-biome11.png',
    fxCausLava: 'assets/fx/caustic-lava0.png', fxCausIchor: 'assets/fx/caustic-ichor0.png',
    fxCausAcid: 'assets/fx/caustic-acid0.png', fxMist: 'assets/fx/mist00.png'
};

// Curated deep/height DECOR silhouettes (background-loaded, governor-gated, drawn behind the world as parallax).
const DEEP_HEIGHT_DECOR = {
    fxFungus0: 'assets/fx/fungus0.png', fxFungus1: 'assets/fx/fungus2.png', fxFungus2: 'assets/fx/fungus4.png',
    fxCrystal0: 'assets/fx/crystal0.png', fxCrystal1: 'assets/fx/crystal3.png',
    fxStalac: 'assets/fx/stalactite0.png', fxStalag: 'assets/fx/stalagmite0.png',
    fxRoots: 'assets/fx/roots0.png', fxOre: 'assets/fx/orevein0.png',
    fxIsle0: 'assets/fx/isle0.png', fxIsle1: 'assets/fx/isle3.png',
    fxSpires: 'assets/fx/spirerow0.png', fxAurora: 'assets/fx/aurora0.png',
    fxExoDeepStrata: 'assets/fx/exo-deep-strata.png', fxExoSkyStrata: 'assets/fx/exo-sky-strata.png'
};
// 12 brand-new PILLOW-RASTER stone-skin sheets (4x4 tiles, semi-transparent embossed overlay) that dress the
// blocky formations the same way the exo strata sheets dress the deep/sky. One sheet per era, varied per run.
const ROCK_PILLOW_SHEETS = {
    fxRockTex00: 'assets/fx/rock-pillow-00.png',
    fxRockTex01: 'assets/fx/rock-pillow-01.png',
    fxRockTex02: 'assets/fx/rock-pillow-02.png',
    fxRockTex03: 'assets/fx/rock-pillow-03.png',
    fxRockTex04: 'assets/fx/rock-pillow-04.png',
    fxRockTex05: 'assets/fx/rock-pillow-05.png',
    fxRockTex06: 'assets/fx/rock-pillow-06.png',
    fxRockTex07: 'assets/fx/rock-pillow-07.png',
    fxRockTex08: 'assets/fx/rock-pillow-08.png',
    fxRockTex09: 'assets/fx/rock-pillow-09.png',
    fxRockTex10: 'assets/fx/rock-pillow-10.png',
    fxRockTex11: 'assets/fx/rock-pillow-11.png'
};

// Curated terrain DECALS (scattered on the rock per region), pickup SPARKLES, and manor BANNERS \u2014 background-loaded
// and governor-gated, drawn faint over the primary art for texture variety. From the 298-PNG enhancement library.
const DECOR_DECALS = {
    fxCrack: 'assets/fx/decal-crack1.png', fxMoss: 'assets/fx/decal-moss0.png', fxVine: 'assets/fx/decal-vine0.png',
    fxFrost: 'assets/fx/decal-frost0.png', fxSoot: 'assets/fx/decal-soot0.png', fxRune: 'assets/fx/decal-rune0.png',
    fxCobweb: 'assets/fx/decal-cobweb0.png', fxStain: 'assets/fx/decal-stain0.png',
    fxSparkleA: 'assets/fx/sparkle03.png', fxSparkleB: 'assets/fx/sparkle09.png',
    fxBanner0: 'assets/fx/heraldry02.png', fxBanner1: 'assets/fx/heraldry07.png', fxBanner2: 'assets/fx/heraldry11.png',
    fxParaTowers: 'assets/fx/parallax-towers0.png', fxParaChimneys: 'assets/fx/parallax-chimneys0.png',
    fxParaCrags: 'assets/fx/parallax-crags0.png', fxParaTrees: 'assets/fx/parallax-trees0.png',
    fxGodray: 'assets/fx/godray02.png',
    fxGlyphA: 'assets/fx/glyph04.png', fxGlyphB: 'assets/fx/glyph10.png',
    fxDragon: 'assets/fx/dragon-sheet.png',
    fxNoble: 'assets/fx/noble-sheet.png',
    fxSpy: 'assets/fx/spy-sheet.png',
    fxRival: 'assets/fx/rival-sheet.png',
    highScoresBg: 'assets/highscores-bg.png'
};

const AUDIO_FILES = {
    legacyManorTheme: 'assets/audio/manor-theme.mp3',
    stretch: 'assets/audio/stretch-sfx.mp3',
    hiss: 'assets/audio/hiss-sfx.mp3',
    medievalTheme: 'assets/audio/theme-medieval-lute-choir-loop.mp3',
    tudorTheme: 'assets/audio/theme-tudor-spoon-hall-loop.mp3',
    enlightenmentTheme: 'assets/audio/theme-enlightenment-salon-loop.mp3',
    victorianTheme: 'assets/audio/theme-victorian-seance-loop.mp3',
    exteriorTheme: 'assets/audio/theme-castle-exterior-loop.mp3',
    skyTheme: 'assets/audio/theme-sky-chapel-loop.mp3',
    cryptTheme: 'assets/audio/theme-crypt-cellar-loop.mp3',
    bossTheme: 'assets/audio/theme-boss-witchcourt-loop.mp3',
    jump: 'assets/audio/sfx-jump-cat-spring.mp3',
    doubleJump: 'assets/audio/sfx-double-jump-grave-boots.mp3',
    claw: 'assets/audio/sfx-claw-swipe.mp3',
    crit: 'assets/audio/sfx-critical-claw.mp3',
    candleBreak: 'assets/audio/sfx-candle-break.mp3',
    gateOpen: 'assets/audio/sfx-door-creak-gate-open.mp3',
    key: 'assets/audio/sfx-key-pickup.mp3',
    heart: 'assets/audio/sfx-heart-pickup.mp3',
    relic: 'assets/audio/sfx-relic-pickup.mp3',
    powerup: 'assets/audio/sfx-powerup-arcade.mp3',
    score: 'assets/audio/sfx-score-popup.mp3',
    combo: 'assets/audio/sfx-combo-rise.mp3',
    ashStar: 'assets/audio/sfx-ash-star-cast.mp3',
    mothVeil: 'assets/audio/sfx-moth-veil-cast.mp3',
    rootBell: 'assets/audio/sfx-root-bell-cast.mp3',
    mirrorStep: 'assets/audio/sfx-mirror-step-cast.mp3',
    possessionStart: 'assets/audio/sfx-possession-start.mp3',
    possessionEnd: 'assets/audio/sfx-possession-end.mp3',
    enemyArmour: 'assets/audio/sfx-enemy-defeat-armour.mp3',
    enemySpoonSpider: 'assets/audio/sfx-enemy-spoon-spider.mp3',
    enemyPhantom: 'assets/audio/sfx-enemy-phantom-poof.mp3',
    banshee: 'assets/audio/sfx-banshee-swoop.mp3',
    gargoyle: 'assets/audio/sfx-gargoyle-grind.mp3',
    rootMarquis: 'assets/audio/sfx-root-cellar-marquis.mp3',
    concernMundane: 'assets/audio/sfx-concern-resolved-mundane.mp3',
    concernArcane: 'assets/audio/sfx-concern-resolved-arcane.mp3',
    paleClerk: 'assets/audio/sfx-pale-clerk-reward.mp3',
    hedgeWitch: 'assets/audio/sfx-hedge-witch-reward.mp3',
    blackShuck: 'assets/audio/sfx-black-shuck-reward.mp3',
    priorAshBell: 'assets/audio/sfx-prior-ashbell-reward.mp3',
    madamNettlebone: 'assets/audio/sfx-madam-nettlebone-reward.mp3',
    clockworkPlum: 'assets/audio/sfx-clockwork-plum-freeze.mp3',
    mirrorCrown: 'assets/audio/sfx-mirror-crown-multiplier.mp3',
    shieldHit: 'assets/audio/sfx-damage-shield-hit.mp3',
    manaRegain: 'assets/audio/sfx-mana-regain.mp3',
    stretchRefill: 'assets/audio/sfx-stretch-power-refill.mp3',
    eraClear: 'assets/audio/sfx-era-clear-fanfare.mp3',
    complete: 'assets/audio/sfx-game-complete-fanfare.mp3',
    uiSelect: 'assets/audio/sfx-ui-select-parchment.mp3',
    uiDeny: 'assets/audio/sfx-ui-deny-manor.mp3',
    secret: 'assets/audio/sfx-secret-discovered.mp3'
};

const POWERUP_SFX = {
    clockworkPlum: 'clockworkPlum',
    mirrorCrown: 'mirrorCrown',
    serpentScale: 'blackShuck',
    druidOrb: 'hedgeWitch',
    batSigil: 'banshee',
    lionCharm: 'powerup',
    runeFig: 'stretchRefill'
};

const VISITOR_SFX = {
    'the Pale Clerk': 'paleClerk',
    'Mistress Drizzlequill': 'banshee',
    'Brother Barleygrim': 'heart',
    'Old Hob of the Milepost': 'stretchRefill',
    'Prior Ash-Bell': 'priorAshBell',
    'the Hedge Witch': 'hedgeWitch',
    'Black Shuck-in-Waiting': 'blackShuck',
    'Sir Squint of the Sealed Letter': 'manaRegain',
    'Madam Nettlebone': 'madamNettlebone'
};

const ENEMY_SFX = {
    'haunted armour': 'enemyArmour',
    'silver spoon spider': 'enemySpoonSpider',
    'ancestral embarrassment': 'enemyPhantom',
    'tax phantom': 'enemyPhantom',
    'guest who overstayed': 'enemyArmour',
    'weathervane banshee': 'banshee',
    'cloud chapel gargoyle': 'gargoyle',
    'buried prior': 'priorAshBell',
    'root cellar marquis': 'rootMarquis'
};

const VISITOR_CELLS = {
    'the Pale Clerk': 0,
    'the Hedge Witch': 1,
    'Prior Ash-Bell': 2,
    'Black Shuck-in-Waiting': 3,
    'Sir Squint of the Sealed Letter': 4,
    'Madam Nettlebone': 5,
    'Old Hob of the Milepost': 6,
    'Brother Barleygrim': 7,
    'Mistress Drizzlequill': 8
};

const REGION_TERRAIN_CELLS = { manor: 0, rooftop: 5, sky: 6, cellar: 8, crypt: 7, exterior: 3, town: 4, countryside: 9 };
// The deeps are not one crypt but several stacked biome layers, COMPLETELY different per era. Each era assigns its
// own terrain-biome cells (from the 16-biome sheet) and names to three descending deep bands, so descending feels
// like crossing distinct subterranean regions. (Layered-deep idea-space inspired by the genre's deep-cave games,
// realised in this game's own terms.)
const DEEP_BIOME_DECK = [
    [8, 10, 14],  // 1485: dirt undercroft -> rooty ossuary -> wet tallow-deep    (cells: dirt, roots, river-stone)
    [4, 8, 5],    // Tudor: brick cellars -> dirt warren -> slate rendering-deep
    [0, 14, 10],  // Enlightenment: cobble catacomb -> river grotto -> rooty phlogiston-deep
    [5, 8, 14]    // Victorian: slate sub-level -> dirt sewer -> river foundry-deep
];
const DEEP_BIOME_NAMES = [
    ['the Crypt Undercroft', 'the Fungal Ossuary', 'the Drowned Tallow-Deep'],
    ['the Brick Cellars', 'the Saltpetre Warren', 'the Rendering-Deep'],
    ['the Vaulted Catacomb', 'the Aether Grotto', 'the Phlogiston-Deep'],
    ['the Gasworks Sub-Level', 'the Sewer Cathedral', 'the Foundry-Deep']
];
// The heights climb through three ascending biome layers, equally distinct per era \u2014 the eaves, the spires, and a
// half-planar high firmament where the great winged things wheel. Terrain biome cells chosen apart from the deeps.
const HEIGHT_BIOME_DECK = [
    [6, 2, 7],    // 1485: pale-stone eaves -> filigree spires -> cloud Rafter Firmament   (cells: pale stone, filigree, clouds)
    [6, 15, 7],   // Tudor: leaded roofs -> scrollwork spires -> cloud Brass Welkin
    [2, 12, 7],   // Enlightenment: filigree roofs -> clockwork glass spires -> cloud Aether Marches
    [15, 13, 7]   // Victorian: scroll soot-eaves -> stained-glass spires -> cloud Gaslit Empyrean
];
const HEIGHT_BIOME_NAMES = [
    ['the Gargoyle Eaves', 'the Storm Spires', 'the Rafter Firmament'],
    ['the Leaded Roofs', 'the Banner Spires', 'the Brass Welkin'],
    ['the Orrery Roofs', 'the Glass Spires', 'the Aether Marches'],
    ['the Soot Eaves', 'the Iron Spires', 'the Gaslit Empyrean']
];
// The ROAD beneath and above the right-hand highway is its own country, distinct from the manor's.
const ROAD_DEEP_BIOME_NAMES = [
    ['the Coaching-Inn Cellars', 'the Highwayman Warrens', 'the Drowned Toll-Road'],
    ['the Carrier\u2019s Vaults', 'the Smuggler Sumps', 'the Plague-Pit Deep'],
    ['the Turnpike Catacombs', 'the Quarry Galleries', 'the Canal-Bottom Deep'],
    ['the Railway Cutting', 'the Sewer Mains', 'the Sunken Terminus']
];
const ROAD_HEIGHT_BIOME_NAMES = [
    ['the Gallows-Crossroads Air', 'the Beacon Heights', 'the Pilgrim\u2019s Welkin'],
    ['the Maypole Heights', 'the Steeple Road', 'the Falconer\u2019s Sky'],
    ['the Milestone Heights', 'the Balloon Reaches', 'the Comet Road'],
    ['the Telegraph Heights', 'the Viaduct Sky', 'the Smokestack Empyrean']
];
const PICKUP_CELLS = { key: 6, heart: 5, relic: 10 };
// Crossing-barks for the exotic realms \u2014 rotated so the descent/ascent reads freshly, and written to name the solid
// rock formations and the great beasts that lair on them, tying the abyss + firmament geology to its monsters.
const EXOTIC_DEEP_BARKS = [
    'You drop into the EXOTIC SUB-DEEP \u2014 where world-serpents coil and colossi lair on the floating rock-shelves.',
    'You drop into the EXOTIC SUB-DEEP. The strata here keep no ledger: vast banded rocks hang in the dark, each one some leviathan\u2019s throne.',
    'You drop into the EXOTIC SUB-DEEP, past the last foundation any steward ever surveyed \u2014 great beasts roost on the bright rock-towers below.'
];
const EXOTIC_SKY_BARKS = [
    'You rise into the EXOTIC PLANAR SKY \u2014 where the powers wheel and seraphim perch on islands of glowing stone.',
    'You rise into the EXOTIC PLANAR SKY. Floating rock-shelves drift the void, each crowned by a thing with rather too many wings.',
    'You rise into the EXOTIC PLANAR SKY, past where any honest roof should end \u2014 thrones of living rock hang here, and things sit upon them.'
];
const POSSESSION_EFFECTS = {
    medieval: { name: 'thorn-crown shock', aura: '#ff476f', eye: '#fff3a6', spark: '#b33a55', style: 'thorns' },
    tudor: { name: 'gilt cutlery seizure', aura: '#ffd45f', eye: '#fffbcc', spark: '#d49b38', style: 'cutlery' },
    enlightenment: { name: 'rational galvanic salon', aura: '#7cf8ff', eye: '#e8fdff', spark: '#7bc6e8', style: 'geometry' },
    victorian: { name: 'ectoplasmic mesmerist leash', aura: '#9ab7ff', eye: '#d9e4ff', spark: '#6aa0ff', style: 'ectoplasm' }
};

function sheetCellRect(image, cellIndex, columns = 4, rows = 4) {
    const col = cellIndex % columns;
    const row = Math.floor(cellIndex / columns) % rows;
    return { sx: col * image.width / columns, sy: row * image.height / rows, sw: image.width / columns, sh: image.height / rows };
}

const BEVEL_RELIEF = {
    'enemies-relief': 'assets/fx/enemies-relief.png',
    'portrait-medieval-lady-relief': 'assets/fx/portrait-medieval-lady-relief.png',
    'portrait-tudor-lady-relief': 'assets/fx/portrait-tudor-lady-relief.png',
    'portrait-enlightenment-lady-relief': 'assets/fx/portrait-enlightenment-lady-relief.png',
    'portrait-victorian-lord-relief': 'assets/fx/portrait-victorian-lord-relief.png'
};
function drawSheetCell(ctx, image, cellIndex, x, y, w, h, columns = 4, rows = 4) {
    if (!image) return false;
    const { sx, sy, sw, sh } = sheetCellRect(image, cellIndex, columns, rows);
    ctx.drawImage(image, sx, sy, sw, sh, x, y, w, h);
    return true;
}

// Draw a sprite tinted by colour, affecting ONLY the sprite's own opaque pixels. Compositing source-atop directly on
// the main canvas would flood the whole destination rect (the opaque world behind the sprite) with the tint \u2014 which
// is exactly what turned large dragons into solid colour boxes. We composite on a scratch canvas (transparent except
// the sprite) so the tint lands on the creature, not the sky behind it.
let _spriteTintCanvas = null;
function drawTintedSprite(ctx, img, sx, sy, sw, sh, dx, dy, dw, dh, tint, alpha) {
    const cw = Math.max(1, Math.round(dw)), ch = Math.max(1, Math.round(dh));
    if (!_spriteTintCanvas && typeof document !== 'undefined') _spriteTintCanvas = document.createElement('canvas');
    if (!_spriteTintCanvas || !tint) { ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh); return; }
    const sc = _spriteTintCanvas;
    if (sc.width !== cw) sc.width = cw;
    if (sc.height !== ch) sc.height = ch;
    const sctx = sc.getContext('2d');
    sctx.clearRect(0, 0, cw, ch);
    sctx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
    sctx.globalCompositeOperation = 'source-atop';
    sctx.globalAlpha = alpha;
    sctx.fillStyle = tint;
    sctx.fillRect(0, 0, cw, ch);
    sctx.globalCompositeOperation = 'source-over';
    sctx.globalAlpha = 1;
    ctx.drawImage(sc, dx, dy, dw, dh);
}

// Invert a hex colour (used for OUT-OF-PHASE minibosses \u2014 a cross-realm horror wears reversed colours).
function invertHex(hex) {
    if (!hex || hex[0] !== '#') return hex || '#ffffff';
    let h = hex.slice(1);
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    if (h.length !== 6) return hex;
    const r = 255 - parseInt(h.slice(0, 2), 16), g = 255 - parseInt(h.slice(2, 4), 16), b = 255 - parseInt(h.slice(4, 6), 16);
    return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');
}

// CRAWLER SHELL \u2014 a procedural geometric body for the zoomer/geemer crawlers, giving them wild visual variety (8 shapes
// x size buckets x palette = dozens of looks) while their perimeter-crawl / pace behavior is unchanged. Drawn centered on
// the (already surface-oriented) transform, with beady eyes and gait legs so it reads as a living little bug.
function drawCrawlerShell(ctx, e, t) {
    const R = Math.max(7, e.width * 0.32), tint = e.tint || '#9ab0c0', g = (e.timer || 0) * 7;
    ctx.save();
    ctx.translate(e.x, e.y - R * 0.15);
    if (e.shellSpin) ctx.rotate(e.shellSpin * t);
    ctx.scale(1, 1 + Math.sin(g) * 0.06);
    const shape = e.crawlShape || 'orb';
    ctx.beginPath();
    if (shape === 'urchin') { const n = 11; for (let i = 0; i < n * 2; i++) { const a = Math.PI * i / n, rr = (i % 2 === 0) ? R * 1.55 : R * 0.72; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); }
    else if (shape === 'hex') { for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * R * 1.1, Math.sin(a) * R * 1.1); } ctx.closePath(); }
    else if (shape === 'star') { for (let i = 0; i < 10; i++) { const a = Math.PI * i / 5 - Math.PI / 2, rr = (i % 2 === 0) ? R * 1.4 : R * 0.6; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); }
    else if (shape === 'diamond') { ctx.moveTo(0, -R * 1.25); ctx.lineTo(R * 0.82, 0); ctx.lineTo(0, R * 1.25); ctx.lineTo(-R * 0.82, 0); ctx.closePath(); }
    else if (shape === 'trilobite') { ctx.ellipse(0, 0, R * 0.82, R * 1.12, 0, 0, 7); }
    else if (shape === 'lobed') { const n = 7; for (let i = 0; i < n; i++) { const a = Math.PI * 2 * i / n, px = Math.cos(a) * R, py = Math.sin(a) * R; if (!i) ctx.moveTo(px, py); else ctx.quadraticCurveTo(Math.cos(a - Math.PI / n) * R * 1.32, Math.sin(a - Math.PI / n) * R * 1.32, px, py); } ctx.closePath(); }
    else if (shape === 'blob') { const n = 9; for (let i = 0; i < n; i++) { const a = Math.PI * 2 * i / n, rr = R * (0.82 + 0.26 * Math.sin(i * 1.7 + (e.serial || 0))); ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); }
    else { ctx.arc(0, 0, R, 0, 7); }
    ctx.fillStyle = tint; ctx.fill();
    ctx.lineWidth = Math.max(1.4, R * 0.12); ctx.strokeStyle = 'rgba(8,8,18,0.55)'; ctx.stroke();
    if (shape === 'trilobite') { ctx.lineWidth = Math.max(1, R * 0.08); for (let s = -2; s <= 2; s++) { ctx.beginPath(); ctx.ellipse(0, s * R * 0.34, R * 0.72 * (1 - Math.abs(s) * 0.13), R * 0.15, 0, 0, 7); ctx.stroke(); } }
    const ey = -R * 0.12, er = Math.max(1.6, R * 0.13);
    ctx.fillStyle = '#0e0b1c'; ctx.beginPath(); ctx.arc(-R * 0.3, ey, er, 0, 7); ctx.arc(R * 0.3, ey, er, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-R * 0.26, ey - er * 0.3, er * 0.4, 0, 7); ctx.arc(R * 0.34, ey - er * 0.3, er * 0.4, 0, 7); ctx.fill();
    ctx.strokeStyle = tint; ctx.lineWidth = Math.max(1.4, R * 0.1);
    for (let s = -1; s <= 1; s += 2) for (let l = 0; l < 3; l++) { const lx = s * (R * 0.42 + l * R * 0.2), sw = Math.sin(g + l + (s > 0 ? 0 : 1.6)) * R * 0.16; ctx.beginPath(); ctx.moveTo(lx, R * 0.5); ctx.lineTo(lx + sw, R * 0.92); ctx.stroke(); }
    ctx.restore();
}

// The household-horror enemy sheet (16 cells) is a MIX: cells 0,1,3,4,7,9,11,13,14,15 are creatures/monsters, while
// 2,5,6,8,10,12 are inert furniture/objects (candelabra, umbrella, house, portrait, chairs). Enemies must draw from the
// creature cells, not furniture \u2014 so a phantom never renders as a candlestick. Verified by slicing+viewing the sheet.
const ENEMY_CREATURE_CELLS = [0, 1, 3, 4, 7, 9, 11, 13, 14, 15];
function creatureCellFor(name, fallbackCell = 0) {
    const n = (name || '').toLowerCase();
    if (/spider|arachnid|widow/.test(n)) return 1;
    if (/snake|serpent|worm|naga|amphisbaena|lindworm|wyrm|hydra|adder|asp/.test(n)) return 14;
    if (/knight|sergeant|levy|guard|ogre|troll|sentinel|golem|armou?r|brute|sapper|grenadier|halberd|pike|gate/.test(n)) return 0;
    if (/witch|warlock|mesmer|hex|sorcer|occultist|coven|enchant/.test(n)) return 3;
    if (/imp|gargoyle|drinker|devil|fiend|gremlin|familiar/.test(n)) return 4;
    if (/blob|ooze|slime|jelly|leech|sludge|pudding|gel/.test(n)) return 11;
    if (/reaper|grim|death|prior|wight|ghoul|lich|cultist|monk|hood/.test(n)) return 9;
    if (/banshee|harpy|wraith|spectre|specter|kite|gull|bat|moth|raven|crow|winged|flying|gargoyle-?wing/.test(n)) return 13;
    if (/inspector|baron|marquis|keeper|bishop|coachman|turnpike|toll|clerk|anatomist|reliquarian|hermit|tax|bureaucr|solicitor|steward|magistrate/.test(n)) return 7;
    if (/teapot|kettle|pot|skull|haunt|relic|urn/.test(n)) return 15;
    // fallback: keep the spawn's chosen index but force it into the creature set so it never lands on furniture
    return ENEMY_CREATURE_CELLS[Math.abs(Math.floor(fallbackCell)) % ENEMY_CREATURE_CELLS.length];
}

// Map an exotic creature's name to one of a handful of hand-drawn vector archetypes.
function exoticArchetypeFor(name) {
    const n = (name || '').toLowerCase();
    // --- NEW dragon-size species (v6.00): deep = Metroid-organic, sky = celestial. Checked first so their tokens win. ---
    if (/membrane|nucleus-|metroid/.test(n)) return 'metroid';
    if (/carapace|reaver|mandible|chitin/.test(n)) return 'mandible';
    if (/larva|grub/.test(n)) return 'larva';
    if (/throat|gorger|gullet|devourer/.test(n)) return 'gorger';
    if (/polyp|cyst|anemone|coral/.test(n)) return 'polyp';
    if (/spore|fungal|brood|mycel/.test(n)) return 'spore';
    if (/comet|meteor|herald/.test(n)) return 'comet';
    if (/aurora|borealis/.test(n)) return 'aurora';
    if (/colossus|titan|marble|statue/.test(n)) return 'colossus';
    if (/aries|sky-ram/.test(n)) return 'skyram';
    if (/prism|refract/.test(n)) return 'prism';
    if (/empyrean phoenix|firebird/.test(n)) return 'phoenixfire';
    if (/jelly/.test(n)) return 'jelly';
    if (/behemoth|troll|revenant|shade/.test(n)) return 'behemoth';
    if (/tarasque/.test(n)) return 'tarasque';
    if (/cerberus|echidna|typhon|hydra|multi/.test(n)) return 'multihead';
    if (/leviathan/.test(n)) return 'leviathan';
    if (/fafnir|wyrm|drake|dragon/.test(n)) return 'wyrm';
    if (/nidhogg|j\u00f6rmungandr|jormungandr|lambton|carrion|worm|naga|lurker|gnaw|larva/.test(n)) return 'worm';
    if (/seraph|aeon|archon|choir|angel|planetar/.test(n)) return 'seraph';
    if (/tyrant|beholder|gazer|gaze-|many-eye/.test(n)) return 'eyetyrant';
    if (/modron|construct|ordinal|clockwork|prism|cube|geometr/.test(n)) return 'construct';
    if (/elemental|storm-elem|tempest|maelstrom/.test(n)) return 'stormcloud';
    if (/ophan|wheel/.test(n)) return 'wheel';
    if (/throne|empyreal/.test(n)) return 'throne';
    if (/anzu|storm-bird|thunder|\bmoth\b/.test(n)) return 'stormbird';
    if (/pegasus|horse/.test(n)) return 'voidhorse';
    if (/cherub/.test(n)) return 'cherub';
    if (/demiurge|\beye\b|watching|watcher/.test(n)) return 'eye';
    if (/constellation|astral|wisp|corsair/.test(n)) return 'constellation';
    return null;
}

// Render an original, hand-authored vector creature for the exotic realms (no sprite sheet). Centered on (e.x,e.y).
// --- AutoCAD 2.5/2.6-era vector HATCHING (non-infringing homage) ---------------------------------------------------------
// Mid-1980s CAD/CAM (notably AutoCAD 2.5/2.6) "filled" regions not with solid colour but with even, straight pen-plotter
// hatch lines (the ANSI31 family) to NOTIONALLY indicate colour/material. hexHue maps a body's tint to a hatch ANGLE +
// whether it cross-hatches, so each creature's colour reads as a distinct line pattern. cadHatch assumes the ctx is already
// translated to the body centre and clips the hatch to an ellipse (rw x rh) so the lines stay inside the limb/segment.
function hexHue(hex) {
    if (typeof hex !== 'string') return 280;
    let h = hex.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join('');
    const r = parseInt(h.slice(0, 2), 16) / 255, g = parseInt(h.slice(2, 4), 16) / 255, b = parseInt(h.slice(4, 6), 16) / 255;
    if (isNaN(r) || isNaN(g) || isNaN(b)) return 280;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (d === 0) return 0;
    let hue; if (mx === r) hue = ((g - b) / d) % 6; else if (mx === g) hue = (b - r) / d + 2; else hue = (r - g) / d + 4;
    hue *= 60; if (hue < 0) hue += 360; return hue;
}
function cadHatch(ctx, rw, rh, opts = {}) {
    const angleDeg = opts.angle != null ? opts.angle : 45;
    const spacing = Math.max(4, opts.spacing || Math.min(rw, rh) * 0.16);
    ctx.save();
    ctx.beginPath(); ctx.ellipse(0, 0, rw, rh, 0, 0, Math.PI * 2); ctx.clip();   // keep lines inside the segment
    ctx.strokeStyle = opts.color || 'rgba(6,5,12,0.5)'; ctx.lineWidth = opts.lineWidth || 1;
    ctx.shadowBlur = 0; ctx.globalAlpha = opts.alpha != null ? opts.alpha : 0.5;
    const span = Math.max(rw, rh) * 2.2;
    const drawSet = (deg) => {
        ctx.save(); ctx.rotate(deg * Math.PI / 180); ctx.beginPath();
        for (let o = -span; o <= span; o += spacing) { ctx.moveTo(o, -span); ctx.lineTo(o, span); }
        ctx.stroke(); ctx.restore();
    };
    drawSet(angleDeg);
    if (opts.cross) drawSet(angleDeg + 90);
    ctx.restore();
}
// --- Varied shmup projectile glyphs (non-infringing) -------------------------------------------------------------------
// Enemy fire is no longer all circles: each enemy TYPE (keyed by its bullet colour) fires a distinct vector glyph \u2014
// rosettes, crosses, saltires, stars, and abstract forms that resemble letters of various alphabets (Greek sigma/omega,
// Hebrew aleph, a Norse-style rune). Geometric approximations only. Player fire varies by shot-power level.
const _BULLET_SHAPES = ['rosette', 'cross', 'saltire', 'star', 'sigma', 'omega', 'aleph', 'rune'];
function shapeForColor(c) {
    let h = 0; const s = String(c || ''); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return _BULLET_SHAPES[h % _BULLET_SHAPES.length];
}
function drawGlyphBullet(ctx, x, y, r, shape, color, spin) {
    ctx.save();
    ctx.translate(x, y); if (spin) ctx.rotate(spin);
    ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineWidth = Math.max(2, r * 0.36); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    switch (shape) {
        case 'cross': { const a = r * 0.4, b = r * 1.15; ctx.fillRect(-a, -b, a * 2, b * 2); ctx.fillRect(-b, -a, b * 2, a * 2); break; }
        case 'saltire': { ctx.beginPath(); ctx.moveTo(-r, -r); ctx.lineTo(r, r); ctx.moveTo(r, -r); ctx.lineTo(-r, r); ctx.stroke(); break; }
        case 'rosette': { const n = 6; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.46, 0, Math.PI * 2); ctx.fill(); } ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2); ctx.fill(); break; }
        case 'star': { const n = 5; ctx.beginPath(); for (let i = 0; i < n * 2; i++) { const rr = i % 2 ? r * 0.46 : r * 1.2; const a = i / (n * 2) * Math.PI * 2 - Math.PI / 2; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); break; }
        case 'sigma': { ctx.beginPath(); ctx.moveTo(r * 0.9, -r); ctx.lineTo(-r * 0.9, -r); ctx.lineTo(r * 0.2, 0); ctx.lineTo(-r * 0.9, r); ctx.lineTo(r * 0.9, r); ctx.stroke(); break; }
        case 'omega': { ctx.beginPath(); ctx.arc(0, -r * 0.1, r * 0.82, Math.PI * 0.85, Math.PI * 0.15, true); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-r * 0.7, r); ctx.lineTo(-r * 0.28, r * 0.42); ctx.moveTo(r * 0.7, r); ctx.lineTo(r * 0.28, r * 0.42); ctx.stroke(); break; }
        case 'aleph': { ctx.beginPath(); ctx.moveTo(-r, -r); ctx.lineTo(r, r); ctx.moveTo(r * 0.55, -r); ctx.lineTo(-r * 0.1, -r * 0.1); ctx.moveTo(-r * 0.55, r); ctx.lineTo(r * 0.1, r * 0.1); ctx.stroke(); break; }
        case 'rune': { ctx.beginPath(); ctx.moveTo(0, -r * 1.15); ctx.lineTo(0, r * 1.15); ctx.moveTo(0, -r * 0.5); ctx.lineTo(r * 0.8, -r); ctx.moveTo(0, 0); ctx.lineTo(r * 0.8, -r * 0.4); ctx.stroke(); break; }
        default: { ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 0.7; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.restore();
}
function drawExoticCreature(ctx, e, t) {
    const arch = e.beastArchetype;
    if (!arch) return false;
    const R = Math.max(e.width, e.height) / 2;            // body radius
    const accent = e.tint || '#c8b6ff';
    const sky = e.y < 0;
    const dark = sky ? '#1a1530' : '#120a06';
    // CAD hatch style derived from the creature's colour: hue picks the line ANGLE, and some hues cross-hatch.
    const _hue = hexHue(accent);
    const _hsalt = (((e.serial || 0) + 1) * 2654435761) >>> 0;            // per-creature pattern salt
    const _hatchAngle = Math.floor((_hue % 360) / 45) * 45 + ((_hsalt & 1) ? 22.5 : 0);   // 8 angle buckets (0..157.5)
    const _hatchCross = ((_hsalt >>> 1) & 1) === 0;                        // single vs cross-hatch
    const _hatchSpace = (R * (0.08 + 0.045 * ((_hsalt >>> 2) & 3))) * (((_hsalt >>> 4) & 1) ? 0.6 : 1); // 4 density tiers x doubling
    const _hatchInk = 'rgba(6,5,12,0.5)';        // dark pen lines for LIGHT body fills
    const _hatchLite = accent || '#cbb6ff';      // accent pen lines for DARK body fills
    const flutter = Math.sin(t * 3 + (e._ph || (e._ph = Math.random() * 6))) * 0.18;
    const bob = Math.sin(t * 1.6 + (e._ph || 0)) * R * 0.06;
    const eye = (x, y, r, col = '#fff', look = 0.3) => {
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.78, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x + r * look, y, r * 0.42, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(x + r * look, y, r * 0.2, 0, Math.PI * 2); ctx.fill();
    };
    ctx.save();
    ctx.translate(e.x, e.y + bob);
    if (e.facing < 0) ctx.scale(-1, 1);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.shadowColor = accent; ctx.shadowBlur = sky ? 26 : 14;

    if (arch === 'seraph' || arch === 'cherub') {
        // radiant body + three pairs of wings + halo + faces
        ctx.fillStyle = accent; ctx.globalAlpha = 0.9;
        for (let s = -1; s <= 1; s += 2) for (let w = 0; w < 3; w++) {
            const a = (-0.5 + w * 0.5 + flutter) * s;
            ctx.save(); ctx.rotate(a); ctx.beginPath();
            ctx.ellipse(s * R * 0.7, -R * 0.1, R * 0.85, R * 0.3, s * 0.5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        }
        ctx.globalAlpha = 1; ctx.fillStyle = '#f6efff';
        ctx.beginPath(); ctx.ellipse(0, 0, R * 0.42, R * 0.6, 0, 0, Math.PI * 2); ctx.fill();
        cadHatch(ctx, R * 0.42, R * 0.6, { angle: _hatchAngle, cross: _hatchCross, color: _hatchInk, spacing: _hatchSpace });
        ctx.strokeStyle = accent; ctx.lineWidth = R * 0.09;
        ctx.beginPath(); ctx.arc(0, -R * 0.7, R * 0.34, 0, Math.PI * 2); ctx.stroke(); // halo
        if (arch === 'cherub') { for (let i = 0; i < 4; i++) eye(Math.cos(i / 4 * 6.28) * R * 0.2, Math.sin(i / 4 * 6.28) * R * 0.22 - R * 0.05, R * 0.12, accent, 0.2); }
        else { eye(0, -R * 0.05, R * 0.16, accent, 0); }
    } else if (arch === 'wheel') {
        // ophan: concentric spinning rings studded with eyes
        ctx.rotate(t * 0.6); ctx.strokeStyle = accent; ctx.fillStyle = accent;
        for (let r = 1; r >= 0.4; r -= 0.3) { ctx.lineWidth = R * 0.08; ctx.beginPath(); ctx.arc(0, 0, R * r, 0, Math.PI * 2); ctx.stroke(); }
        for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; eye(Math.cos(a) * R * 0.7, Math.sin(a) * R * 0.7, R * 0.12, '#ffe9a8', 0.2); }
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, R * 0.18, 0, Math.PI * 2); ctx.fill();
    } else if (arch === 'throne') {
        ctx.fillStyle = '#f3e6c0'; ctx.strokeStyle = accent; ctx.lineWidth = R * 0.07;
        ctx.beginPath(); ctx.moveTo(-R * 0.6, R * 0.6); ctx.lineTo(-R * 0.5, -R * 0.7); ctx.lineTo(R * 0.5, -R * 0.7); ctx.lineTo(R * 0.6, R * 0.6); ctx.closePath(); ctx.fill(); ctx.stroke();
        cadHatch(ctx, R * 0.5, R * 0.62, { angle: _hatchAngle, cross: _hatchCross, color: _hatchInk, spacing: _hatchSpace });
        for (let i = 0; i < 5; i++) { const a = -1 + i * 0.5 + flutter; ctx.save(); ctx.rotate(a); ctx.fillStyle = accent; ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.ellipse(0, -R * 0.9, R * 0.12, R * 0.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
        ctx.globalAlpha = 1; eye(0, -R * 0.1, R * 0.18, accent, 0);
    } else if (arch === 'stormbird') {
        ctx.fillStyle = accent;
        for (let s = -1; s <= 1; s += 2) { ctx.save(); ctx.rotate(s * (0.3 + flutter)); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(s * R * 1.3, -R * 0.5); ctx.lineTo(s * R * 0.9, R * 0.2); ctx.closePath(); ctx.fill(); ctx.restore(); }
        ctx.fillStyle = '#2a2030'; ctx.beginPath(); ctx.ellipse(0, 0, R * 0.4, R * 0.62, 0, 0, Math.PI * 2); ctx.fill();
        cadHatch(ctx, R * 0.4, R * 0.62, { angle: _hatchAngle, cross: _hatchCross, color: _hatchLite, spacing: R * 0.13, alpha: 0.4 });
        ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.moveTo(0, -R * 0.5); ctx.lineTo(R * 0.22, -R * 0.7); ctx.lineTo(0, -R * 0.78); ctx.closePath(); ctx.fill();
        eye(R * 0.12, -R * 0.45, R * 0.1, '#ff5a5a', 0.2);
        ctx.strokeStyle = '#fff7c0'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0, R * 0.5); ctx.lineTo(-R * 0.15, R * 0.9); ctx.lineTo(R * 0.1, R * 1.0); ctx.lineTo(-R * 0.05, R * 1.4); ctx.stroke();
    } else if (arch === 'voidhorse') {
        ctx.fillStyle = '#0e0b1c'; ctx.strokeStyle = accent; ctx.lineWidth = R * 0.06;
        ctx.beginPath(); ctx.ellipse(0, 0, R * 0.7, R * 0.42, 0, 0, Math.PI * 2); ctx.fill();
        cadHatch(ctx, R * 0.7, R * 0.42, { angle: _hatchAngle, cross: _hatchCross, color: _hatchLite, spacing: R * 0.12, alpha: 0.45 });
        ctx.beginPath(); ctx.moveTo(R * 0.5, -R * 0.1); ctx.quadraticCurveTo(R * 0.95, -R * 0.5, R * 0.8, -R * 0.85); ctx.lineTo(R * 0.62, -R * 0.8); ctx.quadraticCurveTo(R * 0.7, -R * 0.45, R * 0.4, -R * 0.2); ctx.closePath(); ctx.fill();
        for (let s = -1; s <= 1; s += 2) { ctx.save(); ctx.rotate(s * (0.4 + flutter)); ctx.fillStyle = accent; ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.ellipse(-R * 0.2, -R * 0.2, R * 0.8, R * 0.28, 0.4, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
        ctx.globalAlpha = 1; for (let i = 0; i < 4; i++) { ctx.fillStyle = '#0e0b1c'; ctx.fillRect(-R * 0.5 + i * R * 0.3, R * 0.3, R * 0.08, R * 0.5); }
        eye(R * 0.7, -R * 0.55, R * 0.08, '#c9b6ff', 0.2);
    } else if (arch === 'constellation') {
        const pts = []; for (let i = 0; i < 7; i++) pts.push([Math.cos(i * 1.7 + (e._ph || 0)) * R * (0.5 + (i % 3) * 0.2), Math.sin(i * 2.1 + (e._ph || 0)) * R * (0.4 + (i % 2) * 0.3)]);
        ctx.strokeStyle = accent; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.7; ctx.beginPath();
        pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
        ctx.globalAlpha = 1; ctx.fillStyle = '#fff7c0';
        pts.forEach((p, i) => { const tw = 0.6 + 0.4 * Math.sin(t * 4 + i); ctx.globalAlpha = tw; ctx.beginPath(); ctx.arc(p[0], p[1], R * 0.08 + (i % 3) * 2, 0, Math.PI * 2); ctx.fill(); });
    } else if (arch === 'eye') {
        ctx.strokeStyle = accent; ctx.lineWidth = 2; ctx.globalAlpha = 0.5;
        for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28 + t * 0.3; ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.8, Math.sin(a) * R * 0.8); ctx.lineTo(Math.cos(a) * R * 1.25, Math.sin(a) * R * 1.25); ctx.stroke(); }
        ctx.globalAlpha = 1; eye(0, 0, R * 0.78, accent, 0.25 * Math.sin(t));
        for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28 + t * 0.5; eye(Math.cos(a) * R * 1.05, Math.sin(a) * R * 1.05, R * 0.12, accent, 0.2); }
    } else if (arch === 'jelly') {
        ctx.fillStyle = accent; ctx.globalAlpha = 0.5;
        ctx.beginPath(); ctx.arc(0, 0, R * 0.7, Math.PI, 0); ctx.lineTo(R * 0.7, R * 0.2); ctx.lineTo(-R * 0.7, R * 0.2); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 0.8; ctx.strokeStyle = accent; ctx.lineWidth = 3;
        for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * R * 0.25, R * 0.1); ctx.quadraticCurveTo(i * R * 0.25 + Math.sin(t * 3 + i) * R * 0.2, R * 0.7, i * R * 0.25, R * 1.1); ctx.stroke(); }
        ctx.globalAlpha = 1; eye(0, -R * 0.15, R * 0.14, '#fff', 0);
    } else if (arch === 'worm') {
        // segmented coiling body along a sine curve, head with a maw
        const segs = 9;
        for (let i = segs; i >= 0; i--) {
            const px = (i - segs) * R * 0.34, py = Math.sin(i * 0.7 + t * 2 + (e._ph || 0)) * R * 0.4;
            ctx.fillStyle = i === 0 ? '#2a1208' : dark; ctx.strokeStyle = accent; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(px, py, R * (0.5 - i * 0.03), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        const hx = R * 0.1, hy = Math.sin(t * 2 + (e._ph || 0)) * R * 0.4;
        ctx.fillStyle = '#3a0a0a'; ctx.beginPath(); ctx.arc(hx + R * 0.3, hy, R * 0.3, -0.6, 0.6); ctx.lineTo(hx + R * 0.5, hy); ctx.closePath(); ctx.fill(); // maw
        eye(hx, hy - R * 0.18, R * 0.12, '#ff5a5a', 0.2);
    } else if (arch === 'leviathan') {
        ctx.fillStyle = dark; ctx.strokeStyle = accent; ctx.lineWidth = R * 0.06;
        ctx.beginPath(); ctx.ellipse(0, 0, R * 1.1, R * 0.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = accent; for (let i = -1; i <= 1; i += 2) { ctx.save(); ctx.beginPath(); ctx.moveTo(i * R * 0.4, -R * 0.5); ctx.lineTo(i * R * 0.6, -R * 1.0); ctx.lineTo(i * R * 0.8, -R * 0.45); ctx.closePath(); ctx.fill(); ctx.restore(); } // dorsal fins
        ctx.fillStyle = '#fff'; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.moveTo(-R + i * R * 0.28, R * 0.1); ctx.lineTo(-R + i * R * 0.28 + R * 0.1, R * 0.35); ctx.lineTo(-R + i * R * 0.28 + R * 0.2, R * 0.1); ctx.closePath(); ctx.fill(); } // teeth
        eye(-R * 0.55, -R * 0.12, R * 0.16, '#9fe9ff', -0.2);
    } else if (arch === 'behemoth') {
        ctx.fillStyle = dark; ctx.strokeStyle = accent; ctx.lineWidth = R * 0.06;
        ctx.beginPath(); ctx.ellipse(0, -R * 0.1, R * 0.95, R * 0.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        for (let i = -1; i <= 1; i += 2) { ctx.fillRect(i * R * 0.5 - R * 0.1, R * 0.3, R * 0.2, R * 0.7); }
        ctx.beginPath(); ctx.ellipse(R * 0.85, -R * 0.25, R * 0.35, R * 0.32, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); // head
        ctx.strokeStyle = '#e8d9b8'; ctx.lineWidth = R * 0.08; for (let i = -1; i <= 1; i += 2) { ctx.beginPath(); ctx.moveTo(R * 0.85, -R * 0.5); ctx.lineTo(R * 0.85 + i * R * 0.2, -R * 0.85); ctx.stroke(); } // horns
        eye(R * 0.98, -R * 0.28, R * 0.1, '#ff7a3a', 0.2);
    } else if (arch === 'multihead') {
        ctx.fillStyle = dark; ctx.strokeStyle = accent; ctx.lineWidth = R * 0.06;
        ctx.beginPath(); ctx.ellipse(0, R * 0.2, R * 0.7, R * 0.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        for (let s = -1; s <= 1; s++) {
            const hx = s * R * 0.55, hy = -R * 0.5 + Math.sin(t * 2 + s) * R * 0.08;
            ctx.strokeStyle = accent; ctx.lineWidth = R * 0.22; ctx.beginPath(); ctx.moveTo(s * R * 0.3, R * 0.1); ctx.lineTo(hx, hy); ctx.stroke();
            ctx.fillStyle = dark; ctx.beginPath(); ctx.ellipse(hx, hy, R * 0.26, R * 0.3, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            eye(hx, hy - R * 0.05, R * 0.09, '#ff5a5a', 0.2);
        }
    } else if (arch === 'tarasque') {
        ctx.fillStyle = '#3a2a1a'; ctx.strokeStyle = accent; ctx.lineWidth = R * 0.06;
        ctx.beginPath(); ctx.arc(0, R * 0.1, R * 0.85, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); // shell dome
        ctx.fillStyle = accent; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * R * 0.3, -R * 0.4); ctx.lineTo(i * R * 0.3 - R * 0.08, -R * 0.75); ctx.lineTo(i * R * 0.3 + R * 0.08, -R * 0.75); ctx.closePath(); ctx.fill(); } // spikes
        ctx.fillStyle = '#3a2a1a'; ctx.beginPath(); ctx.ellipse(R * 0.85, R * 0.15, R * 0.3, R * 0.22, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        eye(R * 0.95, R * 0.1, R * 0.09, '#ffd76a', 0.2);
    } else if (arch === 'eyetyrant') {
        // beholder-like: a floating orb with one great eye + radiating eyestalks (each a tiny eye)
        ctx.fillStyle = dark; ctx.strokeStyle = accent; ctx.lineWidth = R * 0.06;
        const stalks = 9;
        for (let i = 0; i < stalks; i++) {
            const a = (i / stalks) * Math.PI * 2 + t * 0.4, len = R * (0.9 + 0.18 * Math.sin(t * 2 + i));
            const ex = Math.cos(a) * len, ey = Math.sin(a) * len;
            ctx.strokeStyle = accent; ctx.lineWidth = R * 0.07; ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5); ctx.quadraticCurveTo(Math.cos(a + flutter) * len * 0.7, Math.sin(a + flutter) * len * 0.7, ex, ey); ctx.stroke();
            ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(ex, ey, R * 0.12, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = ['#ff5a5a', '#9fe9ff', '#ffd76a', '#b6ff9f'][i % 4]; ctx.beginPath(); ctx.arc(ex, ey, R * 0.06, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(0, 0, R * 0.55, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        eye(0, 0, R * 0.34, '#ff4778', 0.18);
        ctx.fillStyle = '#fff'; for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.2, Math.sin(a) * R * 0.2 + R * 0.42); ctx.lineTo(Math.cos(a) * R * 0.2 + R * 0.05, R * 0.55); ctx.lineTo(Math.cos(a) * R * 0.2 - R * 0.05, R * 0.55); ctx.closePath(); ctx.fill(); } // toothy maw
    } else if (arch === 'construct') {
        // modron-like lawful construct: a geometric core (cube), gear ring, and rigid spokes
        ctx.save(); ctx.rotate(t * 0.5);
        ctx.strokeStyle = accent; ctx.lineWidth = R * 0.08; ctx.fillStyle = dark;
        ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, rr = i % 2 ? R * 0.95 : R * 0.7; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); ctx.stroke(); // gear ring
        ctx.restore();
        ctx.save(); ctx.rotate(-t * 0.3 + Math.PI / 4);
        ctx.fillStyle = sky ? '#2a2550' : '#241a10'; ctx.strokeStyle = accent; ctx.lineWidth = R * 0.06;
        ctx.fillRect(-R * 0.42, -R * 0.42, R * 0.84, R * 0.84); ctx.strokeRect(-R * 0.42, -R * 0.42, R * 0.84, R * 0.84); // cube core
        ctx.restore();
        eye(0, 0, R * 0.2, '#9fe9ff', 0.1);
        ctx.fillStyle = accent; for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; ctx.fillRect(Math.cos(a) * R * 0.95 - R * 0.05, Math.sin(a) * R * 0.95 - R * 0.05, R * 0.1, R * 0.1); } // corner nodes
    } else if (arch === 'stormcloud') {
        // storm-elemental: a churning cloud body with crackling lightning + a glaring eye
        ctx.fillStyle = sky ? '#2b2c44' : '#222' ; ctx.strokeStyle = accent; ctx.lineWidth = R * 0.05;
        for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, rr = R * (0.5 + 0.12 * Math.sin(t * 2.2 + i)); ctx.beginPath(); ctx.arc(Math.cos(a) * R * 0.42, Math.sin(a) * R * 0.32, rr * 0.6, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(0, 0, R * 0.55, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#bfe6ff'; ctx.lineWidth = R * 0.05; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 9);
        for (let s = -1; s <= 1; s += 2) { ctx.beginPath(); ctx.moveTo(0, -R * 0.1); ctx.lineTo(s * R * 0.3, R * 0.35); ctx.lineTo(s * R * 0.16, R * 0.4); ctx.lineTo(s * R * 0.5, R * 0.85); ctx.stroke(); } // forked lightning
        ctx.globalAlpha = 1; eye(0, -R * 0.05, R * 0.18, '#fff2a8', 0.2);
    } else if (arch === 'metroid') {
        // floating membranous dome with inner nuclei and dripping fangs
        ctx.globalAlpha = 0.42; ctx.fillStyle = accent;
        ctx.beginPath(); ctx.arc(0, -R * 0.1, R * 0.82, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1; ctx.fillStyle = dark;
        for (let i = 0; i < 4; i++) { const a = i / 4 * 6.28 + t; ctx.beginPath(); ctx.arc(Math.cos(a) * R * 0.3, -R * 0.1 + Math.sin(a) * R * 0.3, R * 0.18, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = '#ff5a7a'; for (let i = 0; i < 4; i++) { const a = i / 4 * 6.28 + t; ctx.beginPath(); ctx.arc(Math.cos(a) * R * 0.3, -R * 0.1 + Math.sin(a) * R * 0.3, R * 0.08, 0, Math.PI * 2); ctx.fill(); }
        ctx.strokeStyle = '#fff'; ctx.lineWidth = R * 0.06;
        for (let s = -1; s <= 1; s += 2) { ctx.beginPath(); ctx.moveTo(s * R * 0.35, R * 0.5); ctx.lineTo(s * R * 0.5, R * 0.95 + Math.sin(t * 3) * R * 0.1); ctx.stroke(); ctx.beginPath(); ctx.moveTo(s * R * 0.12, R * 0.55); ctx.lineTo(s * R * 0.18, R * 1.05); ctx.stroke(); }
    } else if (arch === 'mandible') {
        // exoskeletal insectoid: segmented thorax, snapping mandibles, compound eye
        ctx.fillStyle = dark; ctx.strokeStyle = accent; ctx.lineWidth = R * 0.06;
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(-i * R * 0.4, 0, R * 0.4 - i * 0.04 * R, R * 0.34, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
        ctx.beginPath(); ctx.ellipse(R * 0.45, 0, R * 0.38, R * 0.34, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = accent; ctx.lineWidth = R * 0.12;
        for (let s = -1; s <= 1; s += 2) { const o = Math.sin(t * 4) * 0.12; ctx.beginPath(); ctx.moveTo(R * 0.7, s * R * 0.1); ctx.quadraticCurveTo(R * 1.1, s * (R * 0.2 + o * R), R * 0.95, s * R * 0.5); ctx.stroke(); }
        for (let s = -1; s <= 1; s += 2) for (let l = 0; l < 3; l++) { ctx.lineWidth = R * 0.05; ctx.beginPath(); ctx.moveTo(-l * R * 0.3, s * R * 0.3); ctx.lineTo(-l * R * 0.3 - R * 0.12, s * R * 0.7); ctx.stroke(); }
        eye(R * 0.5, -R * 0.05, R * 0.16, '#b6ff5a', 0.1);
    } else if (arch === 'larva') {
        // segmented grub with glowing innards and a small maw
        const segs = 7;
        for (let i = segs; i >= 0; i--) { const px = (i - segs / 2) * R * 0.3, py = Math.sin(i * 0.8 + t * 2 + (e._ph || 0)) * R * 0.3; const g = 0.4 + 0.6 * Math.abs(Math.sin(i * 0.6 + t * 3)); ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(px, py, R * 0.36, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = g * 0.7; ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(px, py, R * 0.18, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
        const hx = (0 - segs / 2) * R * 0.3, hy = Math.sin(t * 2 + (e._ph || 0)) * R * 0.3;
        ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(hx, hy, R * 0.4, 0, Math.PI * 2); ctx.fill();
        eye(hx - R * 0.12, hy - R * 0.1, R * 0.1, '#ffe06a', 0.2); eye(hx + R * 0.12, hy - R * 0.1, R * 0.1, '#ffe06a', -0.2);
        ctx.fillStyle = '#3a0a0a'; ctx.beginPath(); ctx.arc(hx, hy + R * 0.16, R * 0.12, 0, Math.PI * 2); ctx.fill();
    } else if (arch === 'gorger') {
        // bulbous body that is mostly maw, ringed with teeth and peripheral eyes
        ctx.fillStyle = dark; ctx.strokeStyle = accent; ctx.lineWidth = R * 0.06;
        ctx.beginPath(); ctx.arc(0, 0, R * 0.85, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        const gape = 0.5 + 0.25 * Math.sin(t * 2.5);
        ctx.fillStyle = '#2a0608'; ctx.beginPath(); ctx.arc(0, 0, R * 0.55 * gape, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff';
        for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28; const rr = R * 0.55 * gape; ctx.beginPath(); ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); ctx.lineTo(Math.cos(a) * (rr - R * 0.14), Math.sin(a) * (rr - R * 0.14)); ctx.lineTo(Math.cos(a + 0.2) * rr, Math.sin(a + 0.2) * rr); ctx.closePath(); ctx.fill(); }
        for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28 + t * 0.4; eye(Math.cos(a) * R * 0.75, Math.sin(a) * R * 0.75, R * 0.08, '#ff5a5a', 0.2); }
    } else if (arch === 'polyp') {
        // anemone colony: a base with waving stalks tipped in tiny mouths
        ctx.fillStyle = dark; ctx.strokeStyle = accent; ctx.lineWidth = R * 0.06;
        ctx.beginPath(); ctx.ellipse(0, R * 0.5, R * 0.7, R * 0.3, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        for (let i = -3; i <= 3; i++) { const sway = Math.sin(t * 2 + i) * R * 0.18; ctx.strokeStyle = accent; ctx.lineWidth = R * 0.1; ctx.beginPath(); ctx.moveTo(i * R * 0.18, R * 0.4); ctx.quadraticCurveTo(i * R * 0.18 + sway, -R * 0.2, i * R * 0.22 + sway, -R * 0.7); ctx.stroke(); ctx.fillStyle = ['#ff5a7a', '#b6ff5a', '#9fe9ff'][(i + 3) % 3]; ctx.beginPath(); ctx.arc(i * R * 0.22 + sway, -R * 0.72, R * 0.08, 0, Math.PI * 2); ctx.fill(); }
    } else if (arch === 'spore') {
        // fungal cap on a stalk, shedding drifting spores
        ctx.fillStyle = dark; ctx.strokeStyle = accent; ctx.lineWidth = R * 0.06;
        ctx.fillRect(-R * 0.12, 0, R * 0.24, R * 0.7);
        ctx.beginPath(); ctx.arc(0, 0, R * 0.6, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = accent; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(-R * 0.45 + i * R * 0.18, -R * 0.1, R * 0.06, 0, Math.PI * 2); ctx.fill(); }
        ctx.globalAlpha = 0.5; ctx.fillStyle = '#cdffcd';
        for (let i = 0; i < 6; i++) { const py = -(((t * 30 + i * 20) % (R * 1.4))); ctx.beginPath(); ctx.arc(Math.sin(i + t) * R * 0.4, py, R * 0.05, 0, Math.PI * 2); ctx.fill(); }
        ctx.globalAlpha = 1; eye(0, -R * 0.2, R * 0.1, '#3a5a2a', 0);
    } else if (arch === 'comet') {
        // blazing nucleus with a streaming tail
        ctx.globalAlpha = 0.6; ctx.fillStyle = accent;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-R * 1.6, -R * 0.4); ctx.lineTo(-R * 1.5, 0); ctx.lineTo(-R * 1.6, R * 0.4); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 0.85; ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(0, 0, R * 0.7, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1; ctx.fillStyle = '#fff7c0'; ctx.beginPath(); ctx.arc(0, 0, R * 0.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, R * 0.3, 0, Math.PI * 2); ctx.fill();
        eye(0, 0, R * 0.16, '#ff7a3a', 0);
        for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28 + t; ctx.strokeStyle = '#fff7c0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.6, Math.sin(a) * R * 0.6); ctx.lineTo(Math.cos(a) * R * 0.9, Math.sin(a) * R * 0.9); ctx.stroke(); }
    } else if (arch === 'aurora') {
        // rippling ribbons of polar light
        ctx.lineWidth = R * 0.14; ctx.globalAlpha = 0.7;
        const cols = ['#9fffd0', '#bfa8ff', '#9fd8ff', '#fff2a8'];
        for (let r = 0; r < 4; r++) { ctx.strokeStyle = cols[r]; ctx.beginPath(); for (let x = -R; x <= R; x += R * 0.12) { const y = Math.sin(x * 0.04 + t * 2 + r) * R * 0.4 - R * 0.1 + r * R * 0.12; (x === -R) ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke(); }
        ctx.globalAlpha = 1; ctx.fillStyle = '#fff';
        for (let i = 0; i < 5; i++) { const tw = 0.5 + 0.5 * Math.sin(t * 4 + i); ctx.globalAlpha = tw; ctx.beginPath(); ctx.arc(Math.cos(i * 1.6) * R * 0.7, Math.sin(i * 2.2) * R * 0.5, R * 0.05, 0, Math.PI * 2); ctx.fill(); }
        ctx.globalAlpha = 1; eye(0, -R * 0.1, R * 0.13, '#bfa8ff', 0.1);
    } else if (arch === 'colossus') {
        // a marble winged giant
        ctx.fillStyle = '#e8e0cf'; ctx.strokeStyle = accent; ctx.lineWidth = R * 0.06;
        ctx.fillRect(-R * 0.35, -R * 0.5, R * 0.7, R * 1.1); ctx.strokeRect(-R * 0.35, -R * 0.5, R * 0.7, R * 1.1);
        ctx.beginPath(); ctx.arc(0, -R * 0.65, R * 0.26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        for (let s = -1; s <= 1; s += 2) { ctx.fillRect(s * R * 0.35 - (s < 0 ? R * 0.18 : 0), -R * 0.4, R * 0.18, R * 0.7); }
        ctx.fillStyle = accent; ctx.globalAlpha = 0.6;
        for (let s = -1; s <= 1; s += 2) { ctx.save(); ctx.rotate(s * (0.4 + flutter)); ctx.beginPath(); ctx.moveTo(0, -R * 0.3); ctx.lineTo(s * R * 1.1, -R * 0.7); ctx.lineTo(s * R * 0.7, R * 0.1); ctx.closePath(); ctx.fill(); ctx.restore(); }
        ctx.globalAlpha = 1; eye(0, -R * 0.65, R * 0.08, accent, 0);
    } else if (arch === 'skyram') {
        // a celestial ram (Aries) with great curled horns and storm wisps
        ctx.fillStyle = dark; ctx.strokeStyle = accent; ctx.lineWidth = R * 0.06;
        ctx.beginPath(); ctx.ellipse(0, 0, R * 0.55, R * 0.42, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = accent; ctx.lineWidth = R * 0.12;
        for (let s = -1; s <= 1; s += 2) { ctx.beginPath(); ctx.arc(s * R * 0.4, -R * 0.2, R * 0.4, Math.PI * 0.2, Math.PI * 1.7, (s < 0)); ctx.stroke(); }
        ctx.fillStyle = accent; ctx.globalAlpha = 0.55;
        for (let s = -1; s <= 1; s += 2) { ctx.save(); ctx.rotate(s * (0.3 + flutter)); ctx.beginPath(); ctx.ellipse(s * R * 0.6, R * 0.1, R * 0.7, R * 0.22, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
        ctx.globalAlpha = 1; eye(R * 0.18, -R * 0.02, R * 0.1, '#fff2a8', 0.2);
    } else if (arch === 'prism') {
        // a refracting crystalline aeon throwing prismatic beams
        ctx.save(); ctx.rotate(t * 0.4);
        const cols = ['#ff8a8a', '#8affb0', '#8ab0ff'];
        for (let k = 0; k < 3; k++) { ctx.fillStyle = cols[k]; ctx.globalAlpha = 0.5; ctx.save(); ctx.rotate(k * 0.3 + t * 0.2); ctx.beginPath(); ctx.moveTo(0, -R * 0.9); ctx.lineTo(R * 0.5, R * 0.5); ctx.lineTo(-R * 0.5, R * 0.5); ctx.closePath(); ctx.fill(); ctx.restore(); }
        ctx.globalAlpha = 1; ctx.restore();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = R * 0.05;
        for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + t * 0.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * R * 1.2, Math.sin(a) * R * 1.2); ctx.stroke(); }
        eye(0, 0, R * 0.18, '#ffffff', 0.1);
    } else if (arch === 'phoenixfire') {
        // a flaming bird of rebirth
        ctx.fillStyle = accent;
        for (let s = -1; s <= 1; s += 2) { ctx.save(); ctx.rotate(s * (0.4 + flutter)); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s * R * 0.8, -R * 0.9, s * R * 1.3, -R * 0.3); ctx.quadraticCurveTo(s * R * 0.9, -R * 0.1, 0, R * 0.1); ctx.closePath(); ctx.fill(); ctx.restore(); }
        ctx.fillStyle = '#ff7a3a'; ctx.beginPath(); ctx.ellipse(0, 0, R * 0.34, R * 0.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.moveTo(0, -R * 0.5); ctx.lineTo(R * 0.18, -R * 0.7); ctx.lineTo(0, -R * 0.8); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#ffb24d'; ctx.lineWidth = R * 0.05;
        for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(0, R * 0.4); ctx.quadraticCurveTo(i * R * 0.3, R * 0.9, i * R * 0.2, R * 1.3); ctx.stroke(); }
        eye(R * 0.12, -R * 0.45, R * 0.09, '#fff', 0.2);
    } else { // 'wyrm' and fallback: a coiled dragon
        ctx.fillStyle = dark; ctx.strokeStyle = accent; ctx.lineWidth = R * 0.06;
        ctx.beginPath(); ctx.ellipse(0, 0, R * 0.8, R * 0.45, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        for (let s = -1; s <= 1; s += 2) { ctx.save(); ctx.rotate(s * (0.5 + flutter)); ctx.fillStyle = accent; ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(R * 1.2, -R * 0.4); ctx.lineTo(R * 0.7, R * 0.3); ctx.closePath(); ctx.fill(); ctx.restore(); }
        ctx.globalAlpha = 1; ctx.fillStyle = dark; ctx.beginPath(); ctx.ellipse(R * 0.8, -R * 0.2, R * 0.32, R * 0.26, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#e8d9b8'; ctx.lineWidth = R * 0.06; ctx.beginPath(); ctx.moveTo(R * 0.85, -R * 0.4); ctx.lineTo(R * 1.0, -R * 0.7); ctx.stroke();
        eye(R * 0.9, -R * 0.22, R * 0.1, '#ff7a3a', 0.2);
    }
    // BLANKET CAD HATCH: every remaining miniboss archetype also gets a central-body hatch so the WHOLE roster is mottled
    // (the four bespoke bodies above already carry their own clipped hatch; skip the pure wireframe/scatter forms).
    if (!['seraph', 'stormbird', 'voidhorse', 'throne', 'constellation', 'eye', 'wheel'].includes(arch)) {
        cadHatch(ctx, R * 0.6, R * 0.7, { angle: _hatchAngle, cross: _hatchCross, color: _hatchLite, spacing: _hatchSpace, alpha: 0.4 });
    }
    ctx.restore();
    return true;
}

function drawRasterIcon(ctx, image, cellIndex, x, y, size = 44, fallback = '?', color = '#fff66b') {
    const drew = drawSheetCell(ctx, image, cellIndex, x, y, size, size, 8, 4);
    if (drew) return true;
    ctx.save();
    ctx.fillStyle = '#0a0710';
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.fillRect(x, y, size, size);
    ctx.strokeRect(x, y, size, size);
    ctx.fillStyle = color;
    ctx.font = `${Math.floor(size * 0.34)}px "Press Start 2P", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(fallback).slice(0, 2), x + size / 2, y + size / 2 + 1);
    ctx.restore();
    return false;
}

// === Exotic-realm diversification helpers (v6.65): cheap procedural detail that makes the two exo's look unlike
// anything else in the game. "Do a lot with a little" \u2014 a recognisable Mandelbrot silhouette is just a cardioid path
// plus a few circles; astrological glyphs are simple line-art; sky-castle isles are one curved closed path.
function drawFractalRock(ctx, ox, oy, scale, rot, fill) {
    // Mandelbrot-set SILHOUETTE (main cardioid + period bulbs): fractal-suggestive yet performance-economical.
    ctx.save(); ctx.translate(ox, oy); ctx.rotate(rot || 0); ctx.scale(scale, scale); ctx.fillStyle = fill;
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) { const th = i / 40 * Math.PI * 2, x = 0.5 * Math.cos(th) - 0.25 * Math.cos(2 * th), y = 0.5 * Math.sin(th) - 0.25 * Math.sin(2 * th); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.closePath(); ctx.fill();
    for (const b of [[-1, 0, 0.25], [-1.33, 0, 0.085], [0.27, 0.5, 0.085], [0.27, -0.5, 0.085]]) { ctx.beginPath(); ctx.arc(b[0], b[1], b[2], 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
}
function drawAstroGlyph(ctx, x, y, s, idx, stroke) {
    // simple line-art astronomical/alchemical glyphs (sun, ringed world, mercury, crescent, mars, node) \u2014 always render
    ctx.save(); ctx.translate(x, y); ctx.strokeStyle = stroke; ctx.fillStyle = stroke; ctx.lineWidth = Math.max(1, s * 0.06);
    const k = ((idx % 6) + 6) % 6;
    if (k === 0) { ctx.beginPath(); ctx.arc(0, 0, s * 0.5, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, s * 0.08, 0, 7); ctx.fill(); }
    else if (k === 1) { ctx.beginPath(); ctx.arc(0, 0, s * 0.32, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.ellipse(0, 0, s * 0.62, s * 0.2, 0.5, 0, 7); ctx.stroke(); }
    else if (k === 2) { ctx.beginPath(); ctx.arc(0, -s * 0.05, s * 0.26, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(0, -s * 0.46, s * 0.18, 0.2, Math.PI - 0.2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, s * 0.21); ctx.lineTo(0, s * 0.52); ctx.moveTo(-s * 0.13, s * 0.36); ctx.lineTo(s * 0.13, s * 0.36); ctx.stroke(); }
    else if (k === 3) { ctx.beginPath(); ctx.arc(s * 0.16, 0, s * 0.42, 0.6, Math.PI * 2 - 0.6); ctx.stroke(); }
    else if (k === 4) { ctx.beginPath(); ctx.arc(-s * 0.1, s * 0.1, s * 0.32, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.moveTo(s * 0.13, -s * 0.13); ctx.lineTo(s * 0.48, -s * 0.48); ctx.moveTo(s * 0.48, -s * 0.24); ctx.lineTo(s * 0.48, -s * 0.48); ctx.lineTo(s * 0.24, -s * 0.48); ctx.stroke(); }
    else { ctx.beginPath(); ctx.arc(0, 0, s * 0.12, 0, 7); ctx.fill(); for (let a = 0; a < 6; a++) { const an = a / 6 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(an) * s * 0.2, Math.sin(an) * s * 0.2); ctx.lineTo(Math.cos(an) * s * 0.5, Math.sin(an) * s * 0.5); ctx.stroke(); } }
    ctx.restore();
}
function drawSkyCastleIsle(ctx, ox, oy, w, fill, topColor) {
    // simplistic-yet-curvy floating isle (rounded underside + a flat castle top): one cheap closed curve + a cap.
    ctx.save(); ctx.fillStyle = fill;
    const hw = w / 2, topY = oy, botY = oy + w * 0.62;
    ctx.beginPath(); ctx.moveTo(ox - hw, topY);
    ctx.quadraticCurveTo(ox - hw * 0.6, topY * 0.5 + botY * 0.5, ox - hw * 0.28, topY * 0.18 + botY * 0.82);
    ctx.quadraticCurveTo(ox, botY, ox + hw * 0.28, topY * 0.18 + botY * 0.82);
    ctx.quadraticCurveTo(ox + hw * 0.6, topY * 0.5 + botY * 0.5, ox + hw, topY);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = topColor; ctx.fillRect(ox - hw, topY - Math.max(2, w * 0.04), w, Math.max(2, w * 0.06));
    // a tower or two with spire roofs rising from the castle top \u2014 simple yet castle-like
    ctx.fillStyle = fill;
    const tw = w * 0.15, th = w * (0.26 + (Math.abs(Math.round(ox)) % 3) * 0.06);
    for (const tx of [ox - hw * 0.5, ox + hw * 0.32]) {
        ctx.fillRect(tx - tw / 2, topY - th, tw, th);
        ctx.beginPath(); ctx.moveTo(tx - tw * 0.72, topY - th); ctx.lineTo(tx, topY - th - tw * 0.9); ctx.lineTo(tx + tw * 0.72, topY - th); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
}

// LARGE FREESTANDING ROCK FORMATION \u2014 a big standalone mass (mesa / spire / column, or a floating sky-isle) filled with
// HORIZONTAL STRATA BANDS of varying tone, so the exotic realms read as layered geology rather than bare platforms.
// palette: array of band colours (top\u2192bottom). opts: { style:'mesa'|'spire'|'column', floating:bool, lean:bool }.
function hslHex(h, s, l) {
    // HSL (h in degrees, s/l in %) -> #rrggbb. Used for the wildly-colourful per-run+era rock-formation strata.
    h = ((h % 360) + 360) % 360; s = Math.max(0, Math.min(100, s)) / 100; l = Math.max(0, Math.min(100, l)) / 100;
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
    let r, g, b;
    if (h < 60) { r = c; g = x; b = 0; } else if (h < 120) { r = x; g = c; b = 0; } else if (h < 180) { r = 0; g = c; b = x; }
    else if (h < 240) { r = 0; g = x; b = c; } else if (h < 300) { r = x; g = 0; b = c; } else { r = c; g = 0; b = x; }
    const to = (v) => ('0' + Math.round((v + m) * 255).toString(16)).slice(-2);
    return '#' + to(r) + to(g) + to(b);
}

function drawRockFormation(ctx, ox, baseY, w, h, palette, opts) {
    opts = opts || {}; const style = opts.style || 'mesa', floating = !!opts.floating, hw = w / 2, topY = baseY - h;
    ctx.save();
    ctx.beginPath();
    if (style === 'spire') {
        ctx.moveTo(ox - hw, baseY); ctx.lineTo(ox - hw * 0.42, topY + h * 0.22); ctx.lineTo(ox - hw * 0.1, topY);
        ctx.lineTo(ox + hw * 0.1, topY); ctx.lineTo(ox + hw * 0.42, topY + h * 0.22); ctx.lineTo(ox + hw, baseY);
    } else if (style === 'column') {
        ctx.moveTo(ox - hw, baseY); ctx.lineTo(ox - hw * 0.94, topY + h * 0.5); ctx.lineTo(ox - hw * 0.82, topY);
        ctx.lineTo(ox + hw * 0.82, topY); ctx.lineTo(ox + hw * 0.94, topY + h * 0.5); ctx.lineTo(ox + hw, baseY);
    } else { // mesa / butte: broad flat top tapering outward at the base
        ctx.moveTo(ox - hw, baseY); ctx.lineTo(ox - hw * 0.8, topY + h * 0.12); ctx.lineTo(ox - hw * 0.58, topY);
        ctx.lineTo(ox + hw * 0.58, topY); ctx.lineTo(ox + hw * 0.8, topY + h * 0.12); ctx.lineTo(ox + hw, baseY);
    }
    let yBot = baseY;
    if (floating) { yBot = baseY + h * 0.5; ctx.lineTo(ox + hw * 0.3, baseY + h * 0.3); ctx.lineTo(ox, yBot); ctx.lineTo(ox - hw * 0.3, baseY + h * 0.3); }
    ctx.closePath();
    ctx.save(); ctx.clip();
    const bandN = palette.length, y0 = topY, bandH = (yBot - y0) / bandN;
    for (let i = 0; i < bandN; i++) {
        const by = y0 + i * bandH;
        ctx.fillStyle = palette[i % palette.length]; ctx.fillRect(ox - hw - 6, by, w + 12, bandH + 1.5);
        ctx.fillStyle = 'rgba(0,0,0,0.20)'; ctx.fillRect(ox - hw - 6, by, w + 12, 2);                 // stratum separator
        if (!opts.lean) { ctx.fillStyle = 'rgba(0,0,0,0.12)';                                          // cheap sediment specks/cracks
            for (let s = 0; s < 3; s++) { const sx = ox - hw + ((i * 53 + s * 97) % Math.max(1, w | 0)), sy = by + ((s * 31) % Math.max(1, bandH | 0)); ctx.fillRect(sx, sy, 3 + (s % 2) * 4, 2); } }
    }
    ctx.restore(); // unclip
    ctx.strokeStyle = 'rgba(0,0,0,0.42)'; ctx.lineWidth = 2; ctx.stroke();                              // outline gives the mass form
    if (!opts.lean) { const sg = ctx.createLinearGradient(ox - hw, 0, ox + hw, 0); sg.addColorStop(0, 'rgba(255,255,255,0.05)'); sg.addColorStop(0.5, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(0,0,0,0.32)'); ctx.fillStyle = sg; ctx.fill(); }
    ctx.restore();
}

/* v12.20 (2026-09-19): THE PATTERN CACHE. This used to create a NEW 96x96
 * canvas, redraw the sheet cell into it and call createPattern on EVERY
 * platform, EVERY frame -- a texture upload per platform per frame, and a
 * canvas for the garbage collector. Rooms with many platforms in view ran
 * at 45 ms a frame in the exe (measured: runs were bimodal, 16.6 ms in
 * sparse rooms, 44-52 ms in dense ones; the JS profile showed createPattern
 * and drawImage doubled while the main thread sat idle waiting on raster).
 * A CanvasPattern is reusable across frames and contexts; one per
 * (image, cell, tile size) is made and kept. */
const TILE_PATTERN_CACHE = new WeakMap();
function tiledSheetPattern(ctx, image, cellIndex, tileSize) {
    let byKey = TILE_PATTERN_CACHE.get(image);
    if (!byKey) { byKey = new Map(); TILE_PATTERN_CACHE.set(image, byKey); }
    const key = cellIndex + '|' + tileSize;
    let pattern = byKey.get(key);
    if (pattern !== undefined) return pattern;
    const off = document.createElement('canvas');
    off.width = tileSize;
    off.height = tileSize;
    const offCtx = off.getContext('2d');
    drawSheetCell(offCtx, image, cellIndex, 0, 0, tileSize, tileSize);
    pattern = ctx.createPattern(off, 'repeat') || null;
    byKey.set(key, pattern);
    return pattern;
}
function drawTiledSheetCell(ctx, image, cellIndex, x, y, w, h, tileSize = 96) {
    if (!image) return false;
    const pattern = tiledSheetPattern(ctx, image, cellIndex, tileSize);
    if (!pattern) return false;
    ctx.fillStyle = pattern;
    ctx.fillRect(x, y, w, h);
    return true;
}

const CONCERN_SCENARIOS = {
    mundane: [
        { title: 'Tenant Goose Uprising', visitor: 'the Pale Clerk', icon: '☖', color: '#e9dcc4', brief: 'redirect the rent geese before they unionise in the chapel', points: 14, reward: { type: 'key', amount: 1, label: '+1 Estate Key' }, dialogue: 'The Pale Clerk scratches a tally in air: "One cat-length of service rendered. I shall mark the screaming livestock as technically paid."' },
        { title: 'Roof Tax Inspection', visitor: 'Mistress Drizzlequill', icon: '⌂', color: '#b9c7d8', brief: 'hide the illegal battlements beneath decorative misery', points: 18, reward: { type: 'powerup', id: 'batSigil', label: 'Bat Sigil: slow-fall boon' }, dialogue: 'Mistress Drizzlequill shuts her rain-spotted ledger: "The roof is damp, improbable, and therefore exempt. For now."' },
        { title: 'Cellar Beer Schism', visitor: 'Brother Barleygrim', icon: '♜', color: '#d6a15b', brief: 'settle whether the ale is haunted or merely French', points: 16, reward: { type: 'health', amount: 24, label: '+24 Health' }, dialogue: 'Brother Barleygrim sniffs the barrel: "Not possessed. Merely ambitious. A lesser sin, and taxable."' },
        { title: 'Coach Road Petition', visitor: 'Old Hob of the Milepost', icon: '♞', color: '#c8b06e', brief: 'move the estate road six inches away from the ancestral curse', points: 20, reward: { type: 'powerup', id: 'lionCharm', label: 'Lion Charm: faster stride' }, dialogue: 'Old Hob taps the milepost twice: "Road shifted, curse offended, horse satisfied. Miracles do come in municipal sizes."' },
        { title: 'Silver Pantry Audit', visitor: 'the Pale Clerk', icon: '☖', color: '#e9dcc4', brief: 'explain why twelve spoons have become one extremely long spoon', points: 22, reward: { type: 'score', amount: 3500, label: '+3500 Audit Bonus' }, dialogue: 'The Pale Clerk pales further: "I accept the long spoon as twelve spoons standing in series. Never speak of this audit again."' }
    ],
    arcane: [
        { title: 'Clergy Counter-Hex', visitor: 'Prior Ash-Bell', icon: '✚', color: '#d8f0ff', brief: 'file a polite denial while the font tries to bite everyone', points: 19, reward: { type: 'healthMana', health: 18, mana: 28, label: '+18 Health, +28 Mana' }, dialogue: 'Prior Ash-Bell lowers his smoky censer: "The font has ceased biting. I shall call this orthodoxy and hurry away."' },
        { title: 'Wizard Border Dispute', visitor: 'the Hedge Witch', icon: '✦', color: '#9cffd0', brief: 'prove the moonbeam fence is on our side of the hedge', points: 24, reward: { type: 'powerup', id: 'druidOrb', label: 'Druid Orb: stretch regeneration' }, dialogue: 'The Hedge Witch adjusts a hat full of beetles: "Fine. Your moonbeam fence may remain, but it owes my nettles an apology."' },
        { title: 'Black Dog at the Gate', visitor: 'Black Shuck-in-Waiting', icon: '◆', color: '#b280ff', brief: 'feed it chapel ash and refuse eye contact like a professional', points: 21, reward: { type: 'powerup', id: 'serpentScale', label: 'Serpent Scale: damage shield' }, dialogue: 'Black Shuck-in-Waiting vanishes with a courteous growl: "Tell the household I found the cat professionally unsettling."' },
        { title: 'Basilisk in Correspondence', visitor: 'Sir Squint of the Sealed Letter', icon: '◈', color: '#ffe680', brief: 'answer without looking directly at the punctuation', points: 26, reward: { type: 'mana', amount: 45, label: '+45 Manor Mana' }, dialogue: 'Sir Squint rustles inside the envelope: "Averting one’s gaze is excellent manners. I withdraw my full stop."' },
        { title: 'Witch-Court Summons', visitor: 'Madam Nettlebone', icon: '☾', color: '#ff9bd2', brief: 'delay proceedings until their familiars start billing overtime', points: 28, reward: { type: 'powerup', id: 'clockworkPlum', label: 'Clockwork Plum: freezes possession' }, dialogue: 'Madam Nettlebone folds the summons into a moth: "Adjourned. Your cat has weaponised bureaucracy against witches."' }
    ]
};

const HIGH_ARCANE_VISITOR_REACTIONS = {
    threshold: 38,
    lines: {
        'the Pale Clerk': 'The Pale Clerk peers over a spectral ledger: "Your Arcane Service is unusually tidy. I have moved you from Cat, Suspicious to Cat, Instrumental."',
        'Mistress Drizzlequill': 'Mistress Drizzlequill blinks rain from her lashes: "The witch-posts are speaking well of you, which is illegal in three parishes and useful in all of them."',
        'Brother Barleygrim': 'Brother Barleygrim clasps his barrel charm: "Even the troublesome fonts now recognise your pawprint. That is not doctrine, but it is convenient."',
        'Old Hob of the Milepost': 'Old Hob knocks his milepost with approval: "High arcane service, long roads shortened. The old ways will let you pass with fewer nettle-based questions."',
        'Prior Ash-Bell': 'Prior Ash-Bell bows through his smoke: "Your warding work is noted. I shall describe the cat as providentially irregular."',
        'the Hedge Witch': 'The Hedge Witch grins beneath her beetle hat: "Your Arcane Service has teeth now. My nettles are impressed, and they hate everything."',
        'Black Shuck-in-Waiting': 'Black Shuck-in-Waiting lowers its ember eyes: "The gates know your scent. Continue, little household omen."',
        'Sir Squint of the Sealed Letter': 'Sir Squint rustles with bureaucratic awe: "Your occult correspondence is now properly terrifying. I have sealed myself out of respect."',
        'Madam Nettlebone': 'Madam Nettlebone taps the summons-moth: "The witch-court recognises your service. Do not look smug; it attracts committees."'
    }
};

// Era-specific concern wording. Era 0 (medieval) reuses CONCERN_SCENARIOS; later centuries get period-true
// titles/briefs/dialogue, keeping the same folkloric visitors so their verses, SFX, and reactions still fire.
const ERA_CONCERN_SCENARIOS = [
    null, // 1485 medieval -> falls back to CONCERN_SCENARIOS
    { // Tudor
        mundane: [
            { title: 'Subsidy Roll Reckoning', visitor: 'the Pale Clerk', icon: '\u2616', color: '#e9dcc4', brief: 'reconcile the King\u2019s subsidy with the household\u2019s creative arithmetic', points: 16, reward: { type: 'key', amount: 1, label: '+1 Estate Key' }, dialogue: 'The Pale Clerk dries his quill: \"The roll now balances, provided no one counts twice. I shall ensure no one counts at all.\"' },
            { title: 'Chimney Tax Survey', visitor: 'Mistress Drizzlequill', icon: '\u2302', color: '#b9c7d8', brief: 'disguise the third illegal hearth as a large and patriotic ornament', points: 18, reward: { type: 'powerup', id: 'batSigil', label: 'Bat Sigil: slow-fall boon' }, dialogue: 'Mistress Drizzlequill squints up the flue: \"One hearth, ornamental, loyal to the Crown. The smoke is merely enthusiasm.\"' },
            { title: 'Communion Wine Inquiry', visitor: 'Brother Barleygrim', icon: '\u265C', color: '#d6a15b', brief: 'establish whether the sacramental wine is merely corked or doctrinally suspect', points: 16, reward: { type: 'health', amount: 24, label: '+24 Health' }, dialogue: 'Brother Barleygrim swirls the cup: \"Corked, not cursed. A clerical relief and a vintner\u2019s scandal.\"' },
            { title: 'Enclosure Boundary Plea', visitor: 'Old Hob of the Milepost', icon: '\u265E', color: '#c8b06e', brief: 'shift the new hedge before the commoners and the lawyers both arrive', points: 20, reward: { type: 'powerup', id: 'lionCharm', label: 'Lion Charm: faster stride' }, dialogue: 'Old Hob pats the fresh-set stake: \"Hedge moved, riot postponed, lawyers disappointed. A good Tudor afternoon.\"' },
            { title: 'Plate for the Royal Progress', visitor: 'the Pale Clerk', icon: '\u2616', color: '#e9dcc4', brief: 'account for the gilt cups the Queen\u2019s progress will expect to admire', points: 22, reward: { type: 'score', amount: 3500, label: '+3500 Audit Bonus' }, dialogue: 'The Pale Clerk counts on spectral fingers: \"Twelve cups, one suspiciously bright. I record it as zeal and move along.\"' }
        ],
        arcane: [
            { title: 'Recusant Chapel Warding', visitor: 'Prior Ash-Bell', icon: '\u271A', color: '#d8f0ff', brief: 'bless the hidden chapel without anyone official noticing the blessing', points: 20, reward: { type: 'healthMana', health: 18, mana: 28, label: '+18 Health, +28 Mana' }, dialogue: 'Prior Ash-Bell pockets his censer: \"The chapel is warded and, officially, a pantry. Heaven keeps the secret; I keep the key.\"' },
            { title: 'Cunning-Folk Boundary Suit', visitor: 'the Hedge Witch', icon: '\u2726', color: '#9cffd0', brief: 'prove the charm-stones predate the parish and outrank the vicar', points: 24, reward: { type: 'powerup', id: 'druidOrb', label: 'Druid Orb: stretch regeneration' }, dialogue: 'The Hedge Witch taps the oldest stone: \"Older than the steeple, older than the tithe. The vicar may pray; the stones stay.\"' },
            { title: 'Barghest on the Causeway', visitor: 'Black Shuck-in-Waiting', icon: '\u25C6', color: '#b280ff', brief: 'appease the spectral hound on the market road with the proper ash', points: 21, reward: { type: 'powerup', id: 'serpentScale', label: 'Serpent Scale: damage shield' }, dialogue: 'Black Shuck-in-Waiting pads aside: \"Toll paid in chapel ash. The causeway is yours, household omen.\"' },
            { title: 'Cipher Despatch from Abroad', visitor: 'Sir Squint of the Sealed Letter', icon: '\u25C8', color: '#ffe680', brief: 'answer the cockatrice-coded letter without meeting its gaze', points: 26, reward: { type: 'mana', amount: 45, label: '+45 Manor Mana' }, dialogue: 'Sir Squint reseals the wax: \"Decoded sidelong, answered askance. The cockatrice salutes your professional cowardice.\"' },
            { title: 'Witch-Assize Adjournment', visitor: 'Madam Nettlebone', icon: '\u263E', color: '#ff9bd2', brief: 'stall the assize until its familiars demand danger money', points: 28, reward: { type: 'powerup', id: 'clockworkPlum', label: 'Clockwork Plum: freezes possession' }, dialogue: 'Madam Nettlebone files the writ into a moth: \"Adjourned. The familiars have struck for better terms; the court folds.\"' }
        ]
    },
    { // Enlightenment
        mundane: [
            { title: 'Salt-Tax Ledger Dispute', visitor: 'the Pale Clerk', icon: '\u2616', color: '#e9dcc4', brief: 'reconcile the salt revenue with what the steward swears was \u201Cevaporation\u201D', points: 16, reward: { type: 'key', amount: 1, label: '+1 Estate Key' }, dialogue: 'The Pale Clerk blots a tear of ink: \"The salt has evaporated into the steward\u2019s pocket. I file it under natural philosophy.\"' },
            { title: 'Window Tax Assessment', visitor: 'Mistress Drizzlequill', icon: '\u2302', color: '#b9c7d8', brief: 'brick up the surplus windows so artfully they become a feature', points: 18, reward: { type: 'powerup', id: 'batSigil', label: 'Bat Sigil: slow-fall boon' }, dialogue: 'Mistress Drizzlequill admires the masonry: \"Six fewer windows, infinitely more taste. The dark is now deliberate.\"' },
            { title: 'Coffee versus Communion', visitor: 'Brother Barleygrim', icon: '\u265C', color: '#d6a15b', brief: 'rule whether the fashionable bitter drink is a stimulant or a heresy', points: 16, reward: { type: 'health', amount: 24, label: '+24 Health' }, dialogue: 'Brother Barleygrim sips and shudders: \"A stimulant, not a sin \u2014 though it makes men argue like theologians.\"' },
            { title: 'Turnpike Toll Petition', visitor: 'Old Hob of the Milepost', icon: '\u265E', color: '#c8b06e', brief: 'reroute the carriage drive around the new toll and the standing curse', points: 20, reward: { type: 'powerup', id: 'lionCharm', label: 'Lion Charm: faster stride' }, dialogue: 'Old Hob rattles the toll-board: \"Drive rerouted, curse bypassed, toll-keeper out of pocket. Progress, of a municipal sort.\"' },
            { title: 'Porcelain Cabinet Audit', visitor: 'the Pale Clerk', icon: '\u2616', color: '#e9dcc4', brief: 'explain why the inventory lists one fewer S\u00E8vres vase than the floor does', points: 22, reward: { type: 'score', amount: 3500, label: '+3500 Audit Bonus' }, dialogue: 'The Pale Clerk recounts twice: \"An extra vase is a surplus, not a theft. I shall reason myself into believing it.\"' }
        ],
        arcane: [
            { title: 'Mesmerist Counter-Sermon', visitor: 'Prior Ash-Bell', icon: '\u271A', color: '#d8f0ff', brief: 'file an orthodox objection while the mesmerist\u2019s pendulum hypnotises the pews', points: 20, reward: { type: 'healthMana', health: 18, mana: 28, label: '+18 Health, +28 Mana' }, dialogue: 'Prior Ash-Bell blinks awake: \"The congregation is un-mesmerised and merely bored. I shall take boredom as a victory for doctrine.\"' },
            { title: 'Enlightened Hedge Dispute', visitor: 'the Hedge Witch', icon: '\u2726', color: '#9cffd0', brief: 'prove the herb-garden\u2019s old magic survived being reclassified as botany', points: 24, reward: { type: 'powerup', id: 'druidOrb', label: 'Druid Orb: stretch regeneration' }, dialogue: 'The Hedge Witch crushes a leaf: \"They named it Latin and thought it tamed. The magic merely changed its filing.\"' },
            { title: 'Shadow at the Observatory', visitor: 'Black Shuck-in-Waiting', icon: '\u25C6', color: '#b280ff', brief: 'feed the black hound telescope-ash and avoid its astronomical stare', points: 21, reward: { type: 'powerup', id: 'serpentScale', label: 'Serpent Scale: damage shield' }, dialogue: 'Black Shuck-in-Waiting dims its eyes: \"Ash of burnt star-charts, well offered. I withdraw to the unmapped dark.\"' },
            { title: 'Encyclopaedic Basilisk Entry', visitor: 'Sir Squint of the Sealed Letter', icon: '\u25C8', color: '#ffe680', brief: 'answer the self-writing entry without reading the dangerous footnote', points: 26, reward: { type: 'mana', amount: 45, label: '+45 Manor Mana' }, dialogue: 'Sir Squint blots the margin: \"Answered without consulting the footnote that petrifies. Reason, prudently incomplete.\"' },
            { title: 'Salon Witch-Tribunal', visitor: 'Madam Nettlebone', icon: '\u263E', color: '#ff9bd2', brief: 'adjourn the fashionable tribunal until its familiars unionise', points: 28, reward: { type: 'powerup', id: 'clockworkPlum', label: 'Clockwork Plum: freezes possession' }, dialogue: 'Madam Nettlebone snaps her fan: \"Adjourned. The familiars have formed a committee, which even witches cannot survive.\"' }
        ]
    },
    { // Victorian
        mundane: [
            { title: 'Poor-Rate Reckoning', visitor: 'the Pale Clerk', icon: '\u2616', color: '#e9dcc4', brief: 'reconcile the parish poor-rate with the workhouse\u2019s optimistic ledgers', points: 16, reward: { type: 'key', amount: 1, label: '+1 Estate Key' }, dialogue: 'The Pale Clerk closes the parish book: \"The rate is paid, the poor remain poor, the ledger remains optimistic. All very modern.\"' },
            { title: 'Sanitary Inspection', visitor: 'Mistress Drizzlequill', icon: '\u2302', color: '#b9c7d8', brief: 'present the cesspit as a water feature before the inspector descends', points: 18, reward: { type: 'powerup', id: 'batSigil', label: 'Bat Sigil: slow-fall boon' }, dialogue: 'Mistress Drizzlequill caps her pencil: \"A water feature of robust character. I shall recommend it breathe less.\"' },
            { title: 'Temperance Society Visit', visitor: 'Brother Barleygrim', icon: '\u265C', color: '#d6a15b', brief: 'persuade the temperance ladies the cellar is a museum of regret', points: 16, reward: { type: 'health', amount: 24, label: '+24 Health' }, dialogue: 'Brother Barleygrim bows the ladies out: \"A museum, they agreed \u2014 educational, cautionary, and discreetly still stocked.\"' },
            { title: 'Railway Easement Petition', visitor: 'Old Hob of the Milepost', icon: '\u265E', color: '#c8b06e', brief: 'bend the new railway cutting around the family vault and its grudge', points: 20, reward: { type: 'powerup', id: 'lionCharm', label: 'Lion Charm: faster stride' }, dialogue: 'Old Hob thumps a sleeper: \"Cutting curved, ancestors un-disturbed, shareholders mildly disturbed. The vault keeps its grudge to itself.\"' },
            { title: 'Silver Service Stocktake', visitor: 'the Pale Clerk', icon: '\u2616', color: '#e9dcc4', brief: 'account for the canteen of cutlery the s\u00E9ance keeps rearranging', points: 22, reward: { type: 'score', amount: 3500, label: '+3500 Audit Bonus' }, dialogue: 'The Pale Clerk counts the spoons twice: \"All present, all faintly haunted. I record the rearrangement as enthusiastic dusting.\"' },
            { title: 'The Missing Third Volume', visitor: 'Miss Honoria Pleydell', icon: '\u2756', color: '#d8c98a', brief: 'recover the strayed third volume of The Lances of Lynwood before the literary salon convenes', points: 20, reward: { type: 'score', amount: 3800, label: '+3800 Salon Acclaim' }, dialogue: 'Miss Pleydell clasps the rescued volume: \"Sir Eustace is delivered, the salon is delivered, and I shall faint only decoratively. Bless you, little Orthon.\"' }
        ],
        arcane: [
            { title: 'Spiritualist Counter-Rite', visitor: 'Prior Ash-Bell', icon: '\u271A', color: '#d8f0ff', brief: 'bless the drawing-room before the medium books a return engagement', points: 20, reward: { type: 'healthMana', health: 18, mana: 28, label: '+18 Health, +28 Mana' }, dialogue: 'Prior Ash-Bell folds his stole: \"The room is blessed and the medium re-booked elsewhere. Providence enjoys a cancellation.\"' },
            { title: 'Allotment Charm Dispute', visitor: 'the Hedge Witch', icon: '\u2726', color: '#9cffd0', brief: 'defend the garden\u2019s wardings from the new gas-lit improvement committee', points: 24, reward: { type: 'powerup', id: 'druidOrb', label: 'Druid Orb: stretch regeneration' }, dialogue: 'The Hedge Witch re-buries a charm: \"They would gaslight my nettles into respectability. The wardings hold; the committee wilts.\"' },
            { title: 'Hound on the Foggy Embankment', visitor: 'Black Shuck-in-Waiting', icon: '\u25C6', color: '#b280ff', brief: 'placate the spectral dog in the river-fog with chapel ash and no eye contact', points: 21, reward: { type: 'powerup', id: 'serpentScale', label: 'Serpent Scale: damage shield' }, dialogue: 'Black Shuck-in-Waiting melts into the fog: \"Ash accepted, gaze avoided. The embankment is clear until the next bad night.\"' },
            { title: 'Mourning-Letter Basilisk', visitor: 'Sir Squint of the Sealed Letter', icon: '\u25C8', color: '#ffe680', brief: 'reply to the black-edged letter without meeting the engraving\u2019s eye', points: 26, reward: { type: 'mana', amount: 45, label: '+45 Manor Mana' }, dialogue: 'Sir Squint seals the reply: \"Condolences offered sidelong; the engraving keeps its lethal stare to itself. Most correct.\"' },
            { title: 'Spiritualist Inquest', visitor: 'Madam Nettlebone', icon: '\u263E', color: '#ff9bd2', brief: 'adjourn the inquest until the table-rappers demand overtime', points: 28, reward: { type: 'powerup', id: 'clockworkPlum', label: 'Clockwork Plum: freezes possession' }, dialogue: 'Madam Nettlebone taps the table thrice: \"Adjourned. The spirits now bill by the rap, and even the dead respect a rate card.\"' },
            { title: 'The Orthon S\u00E9ance', visitor: 'Madam Nettlebone', icon: '\u2727', color: '#cdbfe8', brief: 'persuade the s\u00E9ance table the house familiar is Froissart\u2019s Orthon, not a draught from the flue', points: 24, reward: { type: 'healthMana', health: 16, mana: 30, label: '+16 Health, +30 Mana' }, dialogue: 'Madam Nettlebone lowers her veil: \"It answered to Orthon and brought true tidings out of three counties. The sceptics have fled; the believers have subscribed.\"' }
        ]
    }
];

// Public-domain verses woven into concern resolutions: KJV for the clergy visitors, Milton for the occult ones.
const VISITOR_VERSE = {
    'Prior Ash-Bell': { verse: 'Resist the devil, and he will flee from you.', by: 'KJV, James 4:7' },
    'Brother Barleygrim': { verse: 'Wine is a mocker, strong drink is raging.', by: 'KJV, Proverbs 20:1' },
    'the Hedge Witch': { verse: 'These thoughts that wander through eternity.', by: 'Milton, Paradise Lost' },
    'Black Shuck-in-Waiting': { verse: 'Through the palpable obscure.', by: 'Milton, Paradise Lost' },
    'Sir Squint of the Sealed Letter': { verse: 'Silence was pleased.', by: 'Milton, Paradise Lost' },
    'Madam Nettlebone': { verse: 'Better to reign in Hell than serve in Heaven.', by: 'Milton, Paradise Lost' }
};

const CONCERN_MARKERS = [
    { x: 560, y: 770, category: 'mundane', index: 0 },
    { x: 1520, y: 486, category: 'mundane', index: 1 },
    { x: 2620, y: 760, category: 'mundane', index: 2 },
    { x: 4960, y: 590, category: 'mundane', index: 3 },
    { x: 1120, y: -190, category: 'arcane', index: 0 },
    { x: 2060, y: -1200, category: 'arcane', index: 1 },
    { x: 3740, y: -1580, category: 'arcane', index: 2 },
    { x: 5260, y: 1160, category: 'mundane', index: 4 },
    { x: 2480, y: 1660, category: 'arcane', index: 3 },
    { x: 5480, y: 2210, category: 'arcane', index: 4 }
];

const LESSER_FOLK_ARCHETYPES = [
    { role: 'Kitchen scullion', task: 'scrubs copper pots before they develop political opinions', free: 'You bat a dropped spoon back into reach. Supper service steadies, and nobody is boiled by accident.', possessed: 'Your master makes you scatter the pans as a lesson in hierarchy. Dinner becomes smoke and military biscuits.', prosperity: 7, ruin: 9, cell: 8, place: 'manor' },
    { role: 'Dairy maid', task: 'coaxes anxious goats into producing breakfast', free: 'You purr the goats calm. Milk, cheese, and one suspiciously confident butter pat enter the estate economy.', possessed: 'The Lord directs a goat inspection by shrieking through your whiskers. The goats enlist with the enemy out of spite.', prosperity: 9, ruin: 11, cell: 9, place: 'exterior' },
    { role: 'Tenant bean grower', task: 'plants beans, cabbages, and plausible excuses near the road', free: 'You chase crows from the bean rows. The village stores fill like a tiny Harvest Moon miracle with teeth.', possessed: 'The Lady orders ornamental trenches through the crop. Soldiers admire the symmetry while everyone goes hungry.', prosperity: 10, ruin: 13, cell: 10, place: 'exterior' },
    { role: 'Miller apprentice', task: 'keeps the millstone turning and fingers attached', free: 'You tug the stuck mill cord loose. Flour dust sparkles; bread returns to being likely.', possessed: 'Your master demands flour for war accounts and ruins the gear train. The mill coughs once and gives up.', prosperity: 8, ruin: 10, cell: 11, place: 'town' },
    { role: 'Charcoal burner', task: 'hauls fuel for hearths, smiths, and suspicious laboratories', free: 'You guide the fuel cart around a sinkhole. Workshops stay warm and the smith offers a respectful nod.', possessed: 'Possessed paws overturn the cart into the lane. Cold forges mean broken tools and louder soldiers.', prosperity: 8, ruin: 12, cell: 12, place: 'countryside' },
    { role: 'Wash-house widow', task: 'boils linens, gossip, and the occasional haunted sock', free: 'You hook the laundry line back up. Clean sheets improve morale beyond what aristocracy deserves.', possessed: 'The Lord insists every sheet is a surrender flag. Panic spreads from the wash-house to the barracks.', prosperity: 7, ruin: 10, cell: 13, place: 'manor' },
    { role: 'Market clerk', task: 'counts turnips, rent pennies, and legal disappointments', free: 'You nudge the ledger away from spilled ink. Fair accounts keep the stalls open and tempers merely British.', possessed: 'The Lady paws a new tax into the book. Trade shutters, smugglers flourish, and soldiers smell opportunity.', prosperity: 9, ruin: 12, cell: 14, place: 'town' },
    { role: 'Hedge nurse', task: 'gathers herbs for fevers, bites, and class resentment', free: 'You carry a moonleaf sprig in your teeth. The sickroom eases; even the ghosts lower their voices.', possessed: 'Your master makes you bury the herbs as contraband salad. Fever spreads and the manor begins counting coffins.', prosperity: 10, ruin: 14, cell: 15, place: 'countryside' }
];

const ERA_LESSER_FOLK = [
    // 1485 — medieval manor: villeins, reeves, and the sordid specialists of a witch-run estate.
    [
        { role: 'Villein ploughman', task: 'breaks the home field before the frost and the bailiff', free: 'You steer the ox off a buried stone. The furrow runs true and the barns fatten.', possessed: '{RULER} makes you spook the ox into the millpond. The field goes unploughed; hunger files paperwork.', prosperity: 9, ruin: 12, cell: 8, place: 'exterior' },
        { role: 'Manor reeve', task: 'tallies the tenants\u2019 dues without starting a revolt', free: 'You nose the tally-sticks into order. Rents are fair, and the village merely grumbles.', possessed: '{RULER} paws three extra tithes into the reckoning. Tenants flee to the woods and the rebels recruit.', prosperity: 8, ruin: 13, cell: 9, place: 'manor' },
        { role: 'Ale-wife', task: 'brews the small beer that keeps the household upright', free: 'You guard the mash from rats. The ale comes out drinkable, even respectable.', possessed: '{RULER} sours every barrel as a sermon on temperance. The garrison drinks ditchwater and tempers fray.', prosperity: 7, ruin: 10, cell: 10, place: 'manor' },
        { role: 'Swineherd', task: 'drives the pigs to mast in the chestnut wood', free: 'You herd the strays back. Winter bacon is assured; the pigs forgive you eventually.', possessed: '{RULER} marches the herd into the moat for symmetry. The pigs defect; so, nearly, does dinner.', prosperity: 9, ruin: 11, cell: 11, place: 'countryside' },
        { role: 'Falconer\u2019s boy', task: 'keeps the mews clean and the hawks unmutinous', free: 'You calm the merlin with a slow blink. The hunt provisions the high table.', possessed: 'Possessed paws loose every jess at once. The hawks emigrate; the larder notices immediately.', prosperity: 8, ruin: 10, cell: 12, place: 'manor' },
        { role: 'Leech-woman', task: 'sets bones and bleeds fevers in the undercroft', free: 'You fetch the right jar of leeches. The sickroom quiets and the dying reconsider.', possessed: '{RULER} makes you overturn the medicine chest. Fever spreads; the coffin-maker raises his rates.', prosperity: 10, ruin: 14, cell: 13, place: 'manor' },
        { role: 'Midden-raker', task: 'carts the filth out before it reaches the well', free: 'You drag the rake clear of the cistern. The water stays clean; the plague stays theoretical.', possessed: '{RULER} tips the midden toward the well \u201Cfor the roses.\u201D The water turns; the doctor turns up.', prosperity: 7, ruin: 12, cell: 14, place: 'town' },
        { role: 'Tallow chandler', task: 'dips the rushlights that hold back the dark', free: 'You steady the cooling rack. The hall stays lit and the night-watch stays awake.', possessed: '{RULER} has you spill the tallow into the stairwell. The watch falls, the gate goes dark, the enemy notes both.', prosperity: 8, ruin: 11, cell: 15, place: 'manor' }
    ],
    // Tudor — yeomen, grooms, gong-farmers, and the queen\u2019s paperwork.
    [
        { role: 'Yeoman tenant', task: 'holds the best acreage and the loudest opinions', free: 'You walk the boundary stones true. The harvest is taxed but survivable.', possessed: '{RULER} moves a boundary stone with your paw. A lawsuit blooms; the neighbours arm.', prosperity: 9, ruin: 12, cell: 8, place: 'exterior' },
        { role: 'Scullery groom', task: 'turns the spit and dodges the cook\u2019s ladle', free: 'You catch the falling roast. Dinner reaches the high table intact.', possessed: '{RULER} makes you upend the dripping-pan into the fire. The kitchen burns; the feast becomes a fast.', prosperity: 7, ruin: 10, cell: 9, place: 'manor' },
        { role: 'Sumptuary clerk', task: 'records who may wear which forbidden colour', free: 'You blot the ledger before it lies. The fines are fair; the gentry merely sulk.', possessed: '{RULER} paws a ruinous fine onto every sleeve. Trade in cloth collapses and smugglers cheer.', prosperity: 8, ruin: 12, cell: 10, place: 'town' },
        { role: 'Gong-farmer', task: 'empties the privies by night, as law and nose demand', free: 'You lead him round the sleeping hounds. The cesspit is cleared; the manor breathes.', possessed: '{RULER} routes the cart through the great hall \u201Cfor efficiency.\u201D Morale, and several tapestries, are lost.', prosperity: 7, ruin: 11, cell: 11, place: 'town' },
        { role: 'Ratcatcher', task: 'keeps the granary from voting with its teeth', free: 'You flush the nest into his sack. The grain stores hold through winter.', possessed: '{RULER} frees the rats \u201Cas spies.\u201D They infiltrate the larder; the siege gains an inside ally.', prosperity: 9, ruin: 13, cell: 12, place: 'manor' },
        { role: 'Stillroom maid', task: 'distils the cordials, physic, and quiet poisons', free: 'You steady the alembic. Medicines flow; the household stays standing.', possessed: '{RULER} mislabels every bottle through you. The physic turns to peril; the apothecary flees.', prosperity: 9, ruin: 12, cell: 13, place: 'manor' },
        { role: 'Fletcher', task: 'feathers the arrows the muster will need', free: 'You hold the shafts straight. The armoury fills; the walls grow teeth.', possessed: '{RULER} has you snap the bowstaves \u201Cfor kindling.\u201D The muster arrives unarmed and unamused.', prosperity: 8, ruin: 13, cell: 14, place: 'countryside' },
        { role: 'Drover', task: 'walks the cattle to market down the long road', free: 'You keep the herd off the wheat. The town is fed and the tolls are paid.', possessed: '{RULER} scatters the herd into the hedges. The market starves; the soldiers requisition the rest.', prosperity: 9, ruin: 11, cell: 15, place: 'countryside' }
    ],
    // Enlightenment — footmen, valets, powder-monkeys, link-boys: reason badly applied.
    [
        { role: 'Liveried footman', task: 'carries trays and rumours across the salon', free: 'You retrieve a dropped decanter. The salon glitters; the alliances hold.', possessed: '{RULER} makes you fling the tray at the Ambassador. Diplomacy ends; the cannon begin.', prosperity: 8, ruin: 12, cell: 8, place: 'manor' },
        { role: 'Philosophe\u2019s valet', task: 'keeps the great man\u2019s papers and contradictions in order', free: 'You weight the manuscript against the draught. The treatise survives to annoy the Church.', possessed: '{RULER} has you feed the only draft to the fire \u201Cfor warmth.\u201D A decade of reason, gone.', prosperity: 9, ruin: 11, cell: 9, place: 'manor' },
        { role: 'Coffee-house pot-boy', task: 'pours the bitter fuel of revolution and gossip', free: 'You rescue the spilling pot. The wits stay caffeinated and merely seditious.', possessed: '{RULER} scalds the radicals through your paw. The mob\u2019s mood curdles into something with torches.', prosperity: 7, ruin: 12, cell: 10, place: 'town' },
        { role: 'Powder-monkey', task: 'runs charges to the estate\u2019s saluting guns', free: 'You keep the powder dry and the fuse short. The walls answer the enemy in kind.', possessed: '{RULER} marches a lit match toward the magazine. The defence nearly defends itself to pieces.', prosperity: 8, ruin: 15, cell: 11, place: 'countryside' },
        { role: 'Scullery maid', task: 'scours the copper for the chef\u2019s impossible sauces', free: 'You fish the ring from the sink. The kitchen runs; the banquet impresses the creditors.', possessed: '{RULER} has you salt the sugar and sugar the salt. The banquet fails; the creditors call in loans.', prosperity: 7, ruin: 10, cell: 12, place: 'manor' },
        { role: 'Link-boy', task: 'lights the gentry home through unlit, larcenous streets', free: 'You shield the flame from the wind. The guests arrive unrobbed and grateful.', possessed: '{RULER} snuffs your link in the worst lane. The guests are fleeced; the watch is somewhere else.', prosperity: 8, ruin: 11, cell: 13, place: 'town' },
        { role: 'Apothecary\u2019s apprentice', task: 'grinds the powders that cure or quietly do not', free: 'You steady the pestle. The remedies work; the fevers retreat in good order.', possessed: '{RULER} swaps the labels through you. The cure becomes the complaint; the bills become the crisis.', prosperity: 9, ruin: 13, cell: 14, place: 'countryside' },
        { role: 'Kennel hand', task: 'feeds the hunting pack that guards the grounds by night', free: 'You calm the alpha before the feeding. The pack patrols; poachers reconsider.', possessed: '{RULER} looses the whole pack into the ballroom. The grounds go unguarded; the hedges fill with men.', prosperity: 8, ruin: 12, cell: 15, place: 'manor' }
    ],
    // Victorian — scullery maids, climbing boys, mudlarks, factory hands: empire and soot.
    [
        { role: 'Scullery maid', task: 'blacks the range before the household stirs', free: 'You nudge the kettle off the flame in time. Breakfast happens; the day proceeds.', possessed: '{RULER} makes you bank the flue shut. The kitchen fills with smoke and the cook with resignation.', prosperity: 7, ruin: 10, cell: 8, place: 'manor' },
        { role: 'Climbing boy', task: 'sweeps the flues the size of a frightened child', free: 'You drop the brush-line down true. The chimney clears; the fire draws clean.', possessed: '{RULER} wedges the poor boy fast through your meddling. The hearth chokes; the house panics.', prosperity: 8, ruin: 12, cell: 9, place: 'manor' },
        { role: 'Factory hand', task: 'minds the looms that fund the whole pretence', free: 'You free the jammed shuttle. The mill runs; the wages, such as they are, arrive.', possessed: '{RULER} has you foul the main belt. The looms stop; the workers and the radicals compare notes.', prosperity: 9, ruin: 13, cell: 10, place: 'town' },
        { role: 'Costermonger', task: 'barrows fruit and rumour through the market lanes', free: 'You steady the toppling barrow. The stalls stay stocked; the lane stays fed.', possessed: '{RULER} tips the barrow into the gutter. Prices spike; the hungry crowd finds a cause.', prosperity: 8, ruin: 11, cell: 11, place: 'town' },
        { role: 'Mudlark', task: 'scavenges the tideline for coal, rope, and the odd corpse', free: 'You drag the good rope clear of the mud. The docks find it useful; you find a farthing.', possessed: '{RULER} sends the child into the rising tide. The river nearly claims the estate\u2019s cheapest labour.', prosperity: 7, ruin: 12, cell: 12, place: 'countryside' },
        { role: 'Knife-grinder', task: 'puts an edge on every blade the great house owns', free: 'You steady the wheel. The kitchen and the gardeners stay sharp and unbloodied.', possessed: '{RULER} grinds the cutlery to needles through you. The servants bleed; the dinner is postponed indefinitely.', prosperity: 8, ruin: 11, cell: 13, place: 'town' },
        { role: 'Parlour maid', task: 'dusts the heirlooms and overhears the conspiracies', free: 'You catch the slipping vase. The drawing-room\u2019s secrets, and porcelain, stay intact.', possessed: '{RULER} has you shatter the séance bell mid-sitting. The spirits, and the investors, take offence.', prosperity: 8, ruin: 10, cell: 14, place: 'manor' },
        { role: 'Stable boy', task: 'keeps the carriage horses calm for the night escape', free: 'You gentle the mare before the storm. The bolt-route stays ready if the walls fail.', possessed: '{RULER} spooks the team through your paws. The carriage bolts empty; the family\u2019s escape bolts with it.', prosperity: 9, ruin: 12, cell: 15, place: 'manor' }
    ]
];

const LESSER_FOLK_MARKERS = [
    { x: 920, y: 805, archetype: 0 },
    { x: 2280, y: 805, archetype: 1 },
    { x: 3380, y: 330, archetype: 5 },
    { x: 3960, y: 545, archetype: 2 },
    { x: 5180, y: 805, archetype: 6 },
    { x: 6240, y: 805, archetype: 3 },
    { x: 2600, y: 2280, archetype: 7 },
    { x: 4600, y: -1040, archetype: 4 },
    { x: MANOR_INTERIOR_WIDTH + 1760, y: 812, archetype: 1 },
    { x: MANOR_INTERIOR_WIDTH + 5240, y: 790, archetype: 2 },
    { x: MANOR_INTERIOR_WIDTH + 12480, y: 775, archetype: 3 },
    { x: MANOR_INTERIOR_WIDTH + 24840, y: 778, archetype: 6 },
    { x: MANOR_INTERIOR_WIDTH + 43860, y: 775, archetype: 4 },
    { x: MANOR_INTERIOR_WIDTH + 60240, y: 740, archetype: 7 }
];
