'use strict';
window.addEventListener('load', () => { window.game = new Game(); });

/* =======================================================================
   MOBILE TOUCH CONTROLS  (additive, self-contained)
   - Engages only on touch-primary devices; desktop is byte-for-byte unaffected.
   - Injects its own <style> + control DOM; never touches the render/update loop.
   - Drives the game purely by dispatching synthetic KeyboardEvents, which route
     through the game's EXISTING keydown/keyup listeners. The game cannot tell a
     touch from a real key, so all game logic runs completely unchanged.
   - HOLD buttons (movement, fire, claw, cast, stretch, betray) keydown on press
     and keyup on release (the game reads these from keys[] every frame).
   - TAP buttons (menu nav, spell-cycle, pause, map, card) are handled by the game
     on keydown, so a synthetic keydown+keyup fires them once (with optional repeat).
   ======================================================================= */
(function () {
  'use strict';
  var TOUCH = (typeof window !== 'undefined') &&
    (('ontouchstart' in window) || (navigator.maxTouchPoints > 0) ||
     (window.matchMedia && window.matchMedia('(pointer: coarse)').matches));
  if (!TOUCH) return;

  function onReady(fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  onReady(function () {
    // ---------- synthetic key dispatch ----------
    function kd(code) { window.dispatchEvent(new KeyboardEvent('keydown', { code: code, key: code, bubbles: true })); }
    function ku(code) { window.dispatchEvent(new KeyboardEvent('keyup',   { code: code, key: code, bubbles: true })); }
    function tap(code) { kd(code); ku(code); }

    // ---------- styles ----------
    var css = document.createElement('style');
    css.textContent =
      "#mc-root{position:fixed;inset:0;z-index:60;pointer-events:none;touch-action:none;-webkit-user-select:none;user-select:none;font-family:'Special Elite','Press Start 2P',system-ui,sans-serif;}" +
      "#mc-root *{box-sizing:border-box;-webkit-tap-highlight-color:transparent;}" +
      ".mc-btn{pointer-events:auto;touch-action:none;position:absolute;display:flex;align-items:center;justify-content:center;text-align:center;color:#e8d9b8;background:rgba(14,11,17,0.5);border:2px solid rgba(205,189,153,0.62);border-radius:14px;font-size:13px;line-height:1.05;letter-spacing:.5px;box-shadow:0 2px 10px rgba(0,0,0,.4);transition:background .04s,transform .04s;user-select:none;-webkit-user-select:none;}" +
      ".mc-btn.on{background:rgba(205,189,153,.82);color:#1a140c;border-color:#ffe9a8;transform:scale(.95);}" +
      ".mc-cluster{position:absolute;inset:0;pointer-events:none;display:none;}" +
      ".mc-move,.mc-down,.mc-jump,.mc-fire,.mc-claw,.mc-cast,.mc-betray,.mc-ok,.mc-back{border-radius:50%;}" +
      ".mc-move{width:64px;height:64px;font-size:25px;}" +
      ".mc-down{width:58px;height:58px;font-size:23px;}" +
      ".mc-stretch{width:54px;height:54px;border-radius:14px;font-size:11px;}" +
      ".mc-jump{width:76px;height:76px;font-size:15px;background:rgba(44,33,20,.55);}" +
      ".mc-fire{width:66px;height:66px;font-size:14px;background:rgba(62,22,22,.5);}" +
      ".mc-claw{width:60px;height:60px;font-size:13px;}" +
      ".mc-cast{width:60px;height:60px;font-size:13px;background:rgba(28,40,55,.5);}" +
      ".mc-small{width:46px;height:46px;border-radius:12px;font-size:14px;}" +
      ".mc-betray{width:50px;height:50px;font-size:17px;background:rgba(50,20,55,.5);}" +
      ".mc-util{width:50px;height:42px;border-radius:10px;font-size:12px;}" +
      ".mc-d{width:58px;height:58px;border-radius:13px;font-size:23px;}" +
      ".mc-ok{width:74px;height:74px;font-size:30px;background:rgba(30,55,30,.5);}" +
      ".mc-back{width:58px;height:58px;font-size:22px;background:rgba(55,30,30,.5);}" +
      /* --- PLAY: left movement (bottom-left) --- */
      ".mc-p-left{left:calc(16px + env(safe-area-inset-left));bottom:calc(24px + env(safe-area-inset-bottom));}" +
      ".mc-p-right{left:calc(148px + env(safe-area-inset-left));bottom:calc(24px + env(safe-area-inset-bottom));}" +
      ".mc-p-down{left:calc(85px + env(safe-area-inset-left));bottom:calc(20px + env(safe-area-inset-bottom));}" +
      ".mc-p-str{left:calc(87px + env(safe-area-inset-left));bottom:calc(98px + env(safe-area-inset-bottom));}" +
      /* --- PLAY: right actions (bottom-right) --- */
      ".mc-p-jump{right:calc(20px + env(safe-area-inset-right));bottom:calc(22px + env(safe-area-inset-bottom));}" +
      ".mc-p-fire{right:calc(104px + env(safe-area-inset-right));bottom:calc(30px + env(safe-area-inset-bottom));}" +
      ".mc-p-cast{right:calc(30px + env(safe-area-inset-right));bottom:calc(106px + env(safe-area-inset-bottom));}" +
      ".mc-p-claw{right:calc(112px + env(safe-area-inset-right));bottom:calc(100px + env(safe-area-inset-bottom));}" +
      ".mc-p-q{right:calc(182px + env(safe-area-inset-right));bottom:calc(34px + env(safe-area-inset-bottom));}" +
      ".mc-p-e{right:calc(182px + env(safe-area-inset-right));bottom:calc(90px + env(safe-area-inset-bottom));}" +
      ".mc-p-b{right:calc(186px + env(safe-area-inset-right));bottom:calc(146px + env(safe-area-inset-bottom));}" +
      /* --- PLAY: utility (top-right) --- */
      ".mc-p-pause{right:calc(16px + env(safe-area-inset-right));top:calc(14px + env(safe-area-inset-top));}" +
      ".mc-p-map{right:calc(74px + env(safe-area-inset-right));top:calc(14px + env(safe-area-inset-top));}" +
      ".mc-p-card{right:calc(132px + env(safe-area-inset-right));top:calc(14px + env(safe-area-inset-top));}" +
      /* --- MENU: d-pad (bottom-left, + shape) --- */
      ".mc-p-dup{left:calc(80px + env(safe-area-inset-left));bottom:calc(152px + env(safe-area-inset-bottom));}" +
      ".mc-p-dleft{left:calc(18px + env(safe-area-inset-left));bottom:calc(92px + env(safe-area-inset-bottom));}" +
      ".mc-p-dright{left:calc(142px + env(safe-area-inset-left));bottom:calc(92px + env(safe-area-inset-bottom));}" +
      ".mc-p-ddown{left:calc(80px + env(safe-area-inset-left));bottom:calc(32px + env(safe-area-inset-bottom));}" +
      /* --- MENU: confirm/back (bottom-right) --- */
      ".mc-p-ok{right:calc(24px + env(safe-area-inset-right));bottom:calc(30px + env(safe-area-inset-bottom));}" +
      ".mc-p-back{right:calc(108px + env(safe-area-inset-right));bottom:calc(36px + env(safe-area-inset-bottom));}" +
      /* --- ATTRACT pills (bottom-center, above the menu cluster) --- */
      ".mc-attract{position:absolute;left:0;right:0;bottom:calc(150px + env(safe-area-inset-bottom));display:none;gap:10px;justify-content:center;align-items:center;flex-wrap:wrap;padding:0 18px;pointer-events:none;}" +
      ".mc-pill{pointer-events:auto;touch-action:none;padding:13px 20px;border-radius:24px;border:2px solid rgba(205,189,153,.7);background:rgba(14,11,17,.62);color:#e8d9b8;font-size:14px;letter-spacing:.5px;box-shadow:0 2px 10px rgba(0,0,0,.4);user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;font-family:inherit;}" +
      ".mc-pill.on{background:rgba(205,189,153,.85);color:#1a140c;}" +
      /* --- rotate-to-landscape prompt --- */
      "#mc-rotate{position:fixed;inset:0;z-index:80;display:none;align-items:center;justify-content:center;background:rgba(8,6,10,.95);color:#e8d9b8;text-align:center;pointer-events:auto;font-family:'Special Elite','Press Start 2P',system-ui,sans-serif;}" +
      ".mc-rot-inner{display:flex;flex-direction:column;align-items:center;gap:16px;font-size:19px;line-height:1.5;padding:26px;}" +
      ".mc-rot-icon{font-size:62px;animation:mc-rot-spin 2.4s ease-in-out infinite;}" +
      "@keyframes mc-rot-spin{0%{transform:rotate(0)}45%{transform:rotate(90deg)}100%{transform:rotate(90deg)}}" +
      "#mc-rot-anyway{margin-top:6px;padding:11px 20px;border-radius:22px;border:2px solid rgba(205,189,153,.6);background:rgba(14,11,17,.6);color:#cdbd99;font-size:13px;font-family:inherit;}" +
      /* --- larger touch targets on tablets / big screens --- */
      "@media (min-width:860px) and (min-height:560px){" +
        ".mc-move{width:82px;height:82px;font-size:31px;}.mc-down{width:74px;height:74px;}.mc-stretch{width:68px;height:68px;font-size:13px;}" +
        ".mc-jump{width:96px;height:96px;font-size:18px;}.mc-fire{width:84px;height:84px;font-size:17px;}.mc-claw{width:76px;height:76px;font-size:16px;}.mc-cast{width:76px;height:76px;font-size:16px;}" +
        ".mc-small{width:58px;height:58px;font-size:16px;}.mc-betray{width:64px;height:64px;font-size:21px;}.mc-util{width:62px;height:52px;font-size:14px;}" +
        ".mc-d{width:74px;height:74px;font-size:30px;}.mc-ok{width:94px;height:94px;font-size:38px;}.mc-back{width:74px;height:74px;font-size:28px;}" +
        ".mc-p-right{left:calc(184px + env(safe-area-inset-left));}.mc-p-down{left:calc(104px + env(safe-area-inset-left));}.mc-p-str{left:calc(108px + env(safe-area-inset-left));bottom:calc(124px + env(safe-area-inset-bottom));}" +
        ".mc-p-fire{right:calc(132px + env(safe-area-inset-right));}.mc-p-cast{bottom:calc(132px + env(safe-area-inset-bottom));}.mc-p-claw{right:calc(140px + env(safe-area-inset-right));bottom:calc(126px + env(safe-area-inset-bottom));}" +
        ".mc-p-q{right:calc(232px + env(safe-area-inset-right));}.mc-p-e{right:calc(232px + env(safe-area-inset-right));bottom:calc(110px + env(safe-area-inset-bottom));}.mc-p-b{right:calc(236px + env(safe-area-inset-right));bottom:calc(186px + env(safe-area-inset-bottom));}" +
        ".mc-p-dup{left:calc(96px + env(safe-area-inset-left));bottom:calc(186px + env(safe-area-inset-bottom));}.mc-p-dleft{bottom:calc(106px + env(safe-area-inset-bottom));}.mc-p-dright{left:calc(172px + env(safe-area-inset-left));bottom:calc(106px + env(safe-area-inset-bottom));}.mc-p-ddown{left:calc(96px + env(safe-area-inset-left));}" +
        ".mc-pill{font-size:16px;padding:15px 24px;}" +
      "}";
    document.head.appendChild(css);

    // ---------- DOM ----------
    var root = document.createElement('div'); root.id = 'mc-root'; document.body.appendChild(root);

    var rotate = document.createElement('div'); rotate.id = 'mc-rotate';
    rotate.innerHTML =
      '<div class="mc-rot-inner"><div class="mc-rot-icon">\u21BB</div>' +
      '<div>Turn your device to <b>landscape</b><br>to serve the house.</div>' +
      '<button id="mc-rot-anyway" type="button">play in portrait anyway</button></div>';
    root.appendChild(rotate);

    var held = [];   // every HOLD/repeat button, so we can force-release on mode change / blur

    function mk(parent, cls, label) {
      var b = document.createElement('div'); b.className = 'mc-btn ' + cls; b.innerHTML = label;
      parent.appendChild(b); return b;
    }
    function bindHold(btn, code) {
      btn._code = code;
      var down = function (e) { if (e) { e.preventDefault(); e.stopPropagation(); } if (btn._on) return; btn._on = true; btn.classList.add('on'); kd(code); };
      var up = function (e) { if (e) { e.preventDefault(); e.stopPropagation(); } if (!btn._on) return; btn._on = false; btn.classList.remove('on'); ku(code); };
      btn._release = up;
      btn.addEventListener('touchstart', down, { passive: false });
      btn.addEventListener('touchend', up, { passive: false });
      btn.addEventListener('touchcancel', up, { passive: false });
      held.push(btn);
    }
    function bindTap(btn, code, repeat) {
      var to = null, iv = null;
      var clear = function () { if (to) { clearTimeout(to); to = null; } if (iv) { clearInterval(iv); iv = null; } };
      var down = function (e) { if (e) { e.preventDefault(); e.stopPropagation(); } btn.classList.add('on'); tap(code); if (repeat) { to = setTimeout(function () { iv = setInterval(function () { tap(code); }, 120); }, 330); } };
      var up = function (e) { if (e) { e.preventDefault(); e.stopPropagation(); } btn.classList.remove('on'); clear(); };
      btn._release = up;
      btn.addEventListener('touchstart', down, { passive: false });
      btn.addEventListener('touchend', up, { passive: false });
      btn.addEventListener('touchcancel', up, { passive: false });
      held.push(btn);
    }
    function releaseAll() { for (var i = 0; i < held.length; i++) { if (held[i]._release) held[i]._release(); } }

    // ----- PLAY cluster -----
    var play = document.createElement('div'); play.className = 'mc-cluster mc-play'; root.appendChild(play);
    bindHold(mk(play, 'mc-move mc-p-left', '\u25C0'), 'ArrowLeft');
    bindHold(mk(play, 'mc-move mc-p-right', '\u25B6'), 'ArrowRight');
    bindHold(mk(play, 'mc-down mc-p-down', '\u25BC'), 'ArrowDown');
    bindHold(mk(play, 'mc-stretch mc-p-str', 'STR<br>\u2195'), 'ShiftLeft');
    bindHold(mk(play, 'mc-jump mc-p-jump', 'JUMP'), 'ArrowUp');
    bindHold(mk(play, 'mc-fire mc-p-fire', 'FIRE'), 'Space');
    bindHold(mk(play, 'mc-claw mc-p-claw', 'CLAW'), 'KeyJ');
    bindHold(mk(play, 'mc-cast mc-p-cast', 'CAST'), 'KeyK');
    bindTap(mk(play, 'mc-small mc-p-q', '\u25C1Q'), 'KeyQ');
    bindTap(mk(play, 'mc-small mc-p-e', 'E\u25B7'), 'KeyE');
    bindHold(mk(play, 'mc-betray mc-p-b', 'B'), 'KeyB');
    bindTap(mk(play, 'mc-util mc-p-pause', '\u2225'), 'KeyP');
    bindTap(mk(play, 'mc-util mc-p-map', 'MAP'), 'Tab');
    bindTap(mk(play, 'mc-util mc-p-card', '?'), 'KeyC');

    // ----- MENU cluster (paused / commands / interlude / journeys / initials / library / map) -----
    var menu = document.createElement('div'); menu.className = 'mc-cluster mc-menu'; root.appendChild(menu);
    bindTap(mk(menu, 'mc-d mc-p-dup', '\u25B2'), 'ArrowUp', true);
    bindTap(mk(menu, 'mc-d mc-p-dleft', '\u25C0'), 'ArrowLeft', true);
    bindTap(mk(menu, 'mc-d mc-p-dright', '\u25B6'), 'ArrowRight', true);
    bindTap(mk(menu, 'mc-d mc-p-ddown', '\u25BC'), 'ArrowDown', true);
    bindTap(mk(menu, 'mc-ok mc-p-ok', '\u2713'), 'Space');
    bindTap(mk(menu, 'mc-back mc-p-back', '\u2715'), 'Escape');
    var att = document.createElement('div'); att.className = 'mc-attract'; menu.appendChild(att);
    function mkPill(label, code) { var p = document.createElement('div'); p.className = 'mc-pill'; p.innerHTML = label; att.appendChild(p); bindTap(p, code); return p; }
    mkPill('\u25B6 START', 'Space');
    mkPill('LIBRARY', 'KeyL');
    mkPill('JOURNEYS', 'KeyJ');
    mkPill('HOW TO PLAY', 'KeyX');

    // rotate "play anyway"
    var portraitOverride = false;
    var anyway = document.getElementById('mc-rot-anyway');
    if (anyway) anyway.addEventListener('click', function (e) { e.preventDefault(); portraitOverride = true; });

    // ---------- per-frame: orientation + cluster swap by game mode ----------
    var wasPlaying = false, lastShownPlay = false;
    function frame() {
      var g = window.game;
      var mode = g && g.gameMode;
      var portrait = window.innerHeight > window.innerWidth;
      if (portrait && !portraitOverride) {
        if (lastShownPlay) releaseAll();
        rotate.style.display = 'flex';
        play.style.display = 'none'; menu.style.display = 'none'; lastShownPlay = false; wasPlaying = false;
      } else {
        rotate.style.display = 'none';
        var playing = (mode === 'playing');
        if (wasPlaying && !playing) releaseAll();   // never leave a key stuck when leaving play
        play.style.display = playing ? 'block' : 'none';
        menu.style.display = playing ? 'none' : 'block';
        att.style.display = (mode === 'attract') ? 'flex' : 'none';
        wasPlaying = playing; lastShownPlay = playing;
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    // ---------- safety + sizing ----------
    window.addEventListener('blur', releaseAll);
    document.addEventListener('visibilitychange', function () { if (document.hidden) releaseAll(); });
    window.addEventListener('orientationchange', function () {
      releaseAll();
      setTimeout(function () { if (window.game && typeof window.game.resize === 'function') window.game.resize(); }, 90);
    });
  });
})();
