(function (w) {
  var STEAM_ACHS = [
    { id: 'FIRST_FAMILIAR', name: 'First Familiar', desc: 'Begin a journey on the estate.' },
    { id: 'FIRST_ERA', name: 'First Era', desc: 'Enter an era of the house.' },
    { id: 'FAITHFUL_DEED', name: 'Faithful Deed', desc: 'Resolve a concern for the faithful.' },
    { id: 'FICKLE_DEED', name: 'Fickle Deed', desc: 'Resolve a concern for the fickle.' },
    { id: 'POSSESSION', name: 'Possession', desc: 'Possess a host.' },
    { id: 'SPELL_CAST', name: 'Spell Cast', desc: 'Cast a spell.' },
    { id: 'LIBRARY_OPEN', name: 'Library Open', desc: 'Open the beast library.' },
    { id: 'HIGH_SCORE', name: 'High Score', desc: 'Place a score on the board.' },
    { id: 'JOURNEY_SAVED', name: 'Journey Saved', desc: 'Save a named journey.' },
    { id: 'BOSS_FELLED', name: 'Boss Felled', desc: 'Fell a signature boss.' },
    { id: 'DRAGON_FELLED', name: 'Dragon Felled', desc: 'Fell a dragon.' },
    { id: 'THREE_STARS', name: 'Three Stars', desc: 'Earn three mastery stars.' },
    { id: 'MUSIC_OF_THE_ESTATE', name: 'Music of the Estate', desc: 'Shuffle the in-game beds.' },
    { id: 'NINE_LIVES', name: 'Nine Lives', desc: 'Hold nine lives.' },
    { id: 'RELIC_HELD', name: 'Relic Held', desc: 'Pick up a relic.' },
    { id: 'MANOR_MAP', name: 'Manor Map', desc: 'Open the estate survey.' },
    { id: 'EXOTIC_REALM', name: 'Exotic Realm', desc: 'Enter an exotic realm.' },
    { id: 'CEILING_CLING', name: 'Ceiling Cling', desc: 'Cling to a ceiling.' },
    { id: 'MINIBOSS', name: 'Miniboss', desc: 'Fell a miniboss.' },
    { id: 'SHMUP_FIRE', name: 'Shmup Fire', desc: 'Fire in the sky chapel.' },
    { id: 'THUMB_FAMILIAR', name: 'Thumb Familiar', desc: 'Play with touch.' },
    { id: 'LEDGER_FULL', name: 'Ledger Full', desc: 'Fill the dual ledger.' },
    { id: 'ERA_CLEARED', name: 'Era Cleared', desc: 'Clear an era.' },
    { id: 'QUINTESSENCE', name: 'Quintessence', desc: 'Cast Quintessence Nova.', hidden: true }
  ];
  var KEY = 'fof:steam-achs';
  var unlocked = new Set();
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      unlocked = new Set(raw ? JSON.parse(raw) : []);
    } catch (e) { unlocked = new Set(); }
  }
  load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(Array.from(unlocked))); } catch (e) {} }
  function fire(id) {
    if (unlocked.has(id)) return false;
    var def = STEAM_ACHS.find(function (a) { return a.id === id; });
    if (!def) return false;
    unlocked.add(id); save();
    var n = document.createElement('div');
    n.textContent = '★ ' + def.name + ' — ' + def.desc;
    Object.assign(n.style, { position:'fixed', top:'14px', left:'50%', transform:'translateX(-50%)',
      background:'#1a1008', color:'#e8c268', border:'1px solid #e8c268', padding:'8px 12px',
      zIndex:'99999', fontFamily:'Special Elite, serif', fontSize:'14px' });
    document.body.appendChild(n);
    setTimeout(function () { n.remove(); }, 4500);
    return true;
  }
  function consider(extra) {
    extra = extra || {};
    if (extra.launch) fire('FIRST_FAMILIAR');
    if (extra.era) fire('FIRST_ERA');
    if (extra.faithful) fire('FAITHFUL_DEED');
    if (extra.fickle) fire('FICKLE_DEED');
    if (extra.possess) fire('POSSESSION');
    if (extra.spell) fire('SPELL_CAST');
    if (extra.library) fire('LIBRARY_OPEN');
    if (extra.score) fire('HIGH_SCORE');
    if (extra.journey) fire('JOURNEY_SAVED');
    if (extra.boss) fire('BOSS_FELLED');
    if (extra.dragon) fire('DRAGON_FELLED');
    if ((extra.stars|0) >= 3) fire('THREE_STARS');
    if (extra.shuffle) fire('MUSIC_OF_THE_ESTATE');
    if ((extra.lives|0) >= 9) fire('NINE_LIVES');
    if (extra.relic) fire('RELIC_HELD');
    if (extra.map) fire('MANOR_MAP');
    if (extra.exotic) fire('EXOTIC_REALM');
    if (extra.cling) fire('CEILING_CLING');
    if (extra.mini) fire('MINIBOSS');
    if (extra.shmup) fire('SHMUP_FIRE');
    if (extra.mobile) fire('THUMB_FAMILIAR');
    if (extra.ledger) fire('LEDGER_FULL');
    if (extra.cleared) fire('ERA_CLEARED');
    if (extra.nova) fire('QUINTESSENCE');
  }
  w.fofSteam = { STEAM_ACHS: STEAM_ACHS, consider: consider, fire: fire };
  if (STEAM_ACHS.length !== 24) console.warn('[fof steam] expected 24');
})(window);
