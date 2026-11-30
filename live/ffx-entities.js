'use strict';
class Familiar {
    constructor(x, y) {
        this.width = 126;
        this.height = 126;
        this.facing = 1;
        this.reset(x, y);
    }

    reset(x, y) {
        this.x = x;
        this.y = y;
        this.vx = 0;
        this.vy = 0;
        this.isGrounded = false;
        this.hasDoubleJump = false;
        this.stretchHeight = 0;
        this.isStretching = false;
        this.clinging = false;          // ceiling-cling state (additive: only set while hanging from a ceiling)
        this.clingCeiling = 0;
        this.stretchSoundPlaying = false;
        this.poseTimer = 0;
        this.poseName = 'idle';
        this.poseMove = null;
        this.animTime = 0;
        this.floatTimer = 0; // Moth Veil levitation
        this.phaseTimer = 0; // Mirror Step phase i-frames
    }

    _findCeiling(game, x, headY) {
        // The underside of a platform the stretched head can hook: bottom edge near the head, x within the span.
        if (!game.level || !game.level.platforms) return null;
        let best = null, bestDist = 1e9;
        for (const pf of game.level.platforms) {
            if (pf.shaft || pf.w < 70) continue;
            if (x < pf.x + 10 || x > pf.x + pf.w - 10) continue;
            const bottom = pf.y + pf.h, d = headY - bottom;            // head below the underside by d
            if (d >= -40 && d < 92 && d < bestDist) { bestDist = d; best = bottom; }
        }
        return best;
    }

    _dropCling() {
        this.clinging = false;
        this.isStretching = false;
        this.stretchHeight *= 0.6;          // let go and begin retracting
        this.stretchSoundPlaying = false;
    }

    update(dt, game) {
        this.animTime += dt;
        this.poseTimer = Math.max(0, this.poseTimer - dt);
        if (this.poseTimer <= 0) this.poseName = this.isStretching ? 'stretch' : !this.isGrounded ? 'air' : Math.abs(this.vx) > 80 ? 'run' : 'idle';
        const speed = game.activePowerups.lionCharm ? 780 : 600;
        const jumpForce = game.activePowerups.wyrmBootlace ? -1720 : -1500;
        let gravity = game.activePowerups.batSigil && this.vy > 0 ? 1750 : 3000;
        this.floatTimer = Math.max(0, this.floatTimer - dt);
        this.phaseTimer = Math.max(0, this.phaseTimer - dt);
        if (this.floatTimer > 0) gravity *= 0.4; // Moth Veil: the pneumatic veil buoys the cat for soft, high travel
        const wasGrounded = this.isGrounded;
        this.isGrounded = false;

        if (game.isPossessed) {
            // The lord drives the cat toward the chosen nearby task; era style adds a possessed wobble over real progress.
            const task = game.possessionTask;
            const tx = task ? task.targetX : this.x;
            const dir = Math.abs(tx - this.x) > 44 ? Math.sign(tx - this.x) : 0;
            const style = POSSESSION_EFFECTS[game.era.id]?.style;
            const wob = style === 'thorns' ? Math.sin(Date.now() / 170) * 0.30
                : style === 'cutlery' ? Math.sin(Date.now() / 210) * 0.26
                : style === 'geometry' ? Math.sin(Date.now() / 120) * 0.34
                : Math.sin(Date.now() / 250) * 0.28;
            this.vx = dir * speed * 0.92 + wob * speed;
            if (dir !== 0) this.facing = dir;
            if (Math.sin(Date.now() / 300) > 0.94 && Math.abs(this.vy) < 30) this.vy = jumpForce * 0.55;
        } else {
            if (game.keys.ArrowLeft || game.keys.KeyA) {
                this.vx = -speed;
                this.facing = -1;
            } else if (game.keys.ArrowRight || game.keys.KeyD) {
                this.vx = speed;
                this.facing = 1;
            } else this.vx *= 0.78;

            const wantsJump = game.keys.ArrowUp || game.keys.KeyW;
            // Odd Passages get input priority: standing on a usable (non-down-only) passage, W rides it instead of jumping.
            const passageTakesUp = wasGrounded && wantsJump && typeof game.passageReadyAtPlayer === 'function' && game.passageReadyAtPlayer(true);
            if (wantsJump && this.jumpLatch !== true && !passageTakesUp) {
                if (this.clinging) {
                    this._dropCling(); this.vy = jumpForce * 0.5; game.playSfx('jump', 0.62);   // spring off the underside
                } else if (wasGrounded) {
                    // Jumping while stretched releases the coil as extra height, so stretch becomes real vertical travel.
                    const spring = this.isStretching ? Math.min(1320, this.stretchHeight * 1.85) : 0;
                    this.vy = jumpForce - spring;
                    if (spring > 0) {
                        this.stretchHeight = 0;
                        this.isStretching = false;
                        this.stretchSoundPlaying = false;
                        game.playSfx('jump', 0.72);
                    } else {
                        game.playSfx('jump', 0.58);
                    }
                    this.hasDoubleJump = game.inventory.relics.graveBoots;
                } else if (this.hasDoubleJump) {
                    this.vy = jumpForce * 0.86;
                    this.hasDoubleJump = false;
                    game.playSfx('doubleJump', 0.65);
                    game.flashMessage('Grave Boots kick the air, which complains but complies.');
                }
                this.jumpLatch = true;
            }
            if (passageTakesUp) this.jumpLatch = true; // consume the W so the post-teleport hold can't double-jump
            if (!wantsJump) this.jumpLatch = false;
            // Moth Veil levitation: holding jump while the veil floats you gives a gentle, controllable rise to reach heights.
            if (this.floatTimer > 0 && wantsJump && !wasGrounded) this.vy = Math.max(this.vy - 4200 * dt, -560);

            if (game.keys.ShiftLeft || game.keys.ShiftRight) {
                if (this.clinging) {
                    game.stretchPower -= 18 * dt;                                   // clinging slowly drains the coil
                    if (game.stretchPower <= 0) { game.stretchPower = 0; this._dropCling(); }
                } else if (game.stretchPower > 0) {
                    let maxStretch = game.inventory.relics.rafterRosary ? 760 : 520;
                    if (game.activePowerups.atlasMorsel) maxStretch += 160;
                    this.isStretching = true;
                    this.stretchHeight = Math.min(this.stretchHeight + 780 * dt, maxStretch);
                    game.stretchPower -= 32 * dt;
                    if (!this.stretchSoundPlaying) {
                        game.playSfx('stretch', 0.55);
                        this.stretchSoundPlaying = true;
                    }
                }
            } else {
                if (this.clinging) this._dropCling();                              // releasing Shift lets go of the ceiling
                else {
                    this.isStretching = false;
                    this.stretchHeight *= 0.82;
                    this.stretchSoundPlaying = false;
                    game.stretchPower = Math.min(game.getStretchCap(), game.stretchPower + 22 * dt);
                }
            }
            // CEILING CLING: a stretched head meeting a ceiling underside (while airborne) hooks on; then A/D crawl along
            // the underside, JUMP or DOWN drops, and crawling off the edge drops. Purely ADDITIVE \u2014 when not clinging,
            // every line of the normal stretch/jump/gravity model is untouched (the early-return only fires while hanging).
            if (!this.clinging && this.isStretching && this.stretchHeight > 120 && !wasGrounded) {
                const headY = this.y - this.stretchHeight;
                const ceil = this._findCeiling(game, this.x, headY);
                if (ceil !== null && headY <= ceil + 28 && headY > ceil - 70) {
                    this.clinging = true; this.clingCeiling = ceil; this.y = ceil + this.stretchHeight; this.vy = 0;
                    this.isStretching = true; this.stretchSoundPlaying = false; game.playSfx('stretch', 0.4);
                    if (!this._clungOnce) { this._clungOnce = true; game.flashMessage('Your Familiar hooks the ceiling \u2014 hold Shift to cling, A/D to crawl along it, JUMP or DOWN to drop.'); }
                }
            }
            if (this.clinging) {
                const cs = 340;                                                    // a measured crawl along the underside
                if (game.keys.ArrowLeft || game.keys.KeyA) { this.vx = -cs; this.facing = -1; }
                else if (game.keys.ArrowRight || game.keys.KeyD) { this.vx = cs; this.facing = 1; }
                else this.vx = 0;
                if (game.keys.ArrowDown || game.keys.KeyS) this._dropCling();
                if (this.clinging) {
                    this.prevY = this.y;
                    this.x = Math.max(50, Math.min(WORLD_WIDTH - 60, this.x + this.vx * dt));
                    const headY2 = this.y - this.stretchHeight;
                    const ceil2 = this._findCeiling(game, this.x, headY2);
                    if (ceil2 === null) this._dropCling();                         // crawled off the edge -> fall
                    else { this.clingCeiling = ceil2; this.y = ceil2 + this.stretchHeight; this.vy = 0; this.isGrounded = false; }
                }
                if (this.clinging) return;                                         // cling fully controls position this frame
            }
        }

        this.vy += gravity * dt;
        if (this.vy > 2600) this.vy = 2600; // terminal velocity: keeps fast falls from tunnelling thin ledges
        // OBJECTIVE J: UPDRAFT CURRENTS buoy the Familiar upward in the exo-heights (the mirror of the deeps' falling pipes).
        this.inUpdraft = false; this.inCurrent = false;
        if (game.updrafts && game.updrafts.length) {
            const cx = this.x, cy = this.y;
            for (let i = 0; i < game.updrafts.length; i++) {
                const u = game.updrafts[i];
                if (cx > u.x - u.w * 0.5 && cx < u.x + u.w * 0.5 && cy > u.top && cy < u.bottom) {
                    if (u.axis === 'h') {                   // SIDEWAYS current: a steady shove along dir, applied to position so
                        this.inCurrent = true;              // it never caps the cat's own run speed and can still be fought
                        this.x += u.dir * (u.maxPush || 520) * dt;
                    } else {                                // RISING column: cancel gravity + add lift, up to a capped rise
                        this.inUpdraft = true;
                        this.vy = Math.max(this.vy - (gravity + u.lift) * dt, -u.maxRise);
                    }
                }
            }
        }
        this.prevY = this.y;
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.x = Math.max(50, Math.min(WORLD_WIDTH - 60, this.x));
        if (this.y < FALSE_HEIGHT_CEIL - 2000) {   // TRUE top of the false exo-height. The real boundary is the kill-line at
            this.y = FALSE_HEIGHT_CEIL - 2000;     // FALSE_HEIGHT_CEIL-240 (Game.update); this is only a last-resort backstop (e.g. while
            this.vy = Math.max(0, this.vy);        // Mirror-Step phasing skips that kill). The OLD WORLD_TOP clamp sat far BELOW the false
        }                                          // height, so it froze the cat against the cloud-cover and zeroed every jump/float/up-swipe.
        // (Removed the old "fell past DEEP_FLOOR_Y+700 -> snap back to the surface" clamp: the exotic sub-deep now
        //  extends far below the manor bedrock, so descending past the old deep floor is intended travel. Legitimate
        //  falls are caught by the full-width exotic abyss-floor; only falling past WORLD_BOTTOM costs a life.)
        game.level.checkCollision(this);
    }

    draw(ctx, assets, era, game = null) {
        const img = assets[era.familiarAsset];
        const possessed = game?.isPossessed;
        const effect = possessed ? (POSSESSION_EFFECTS[era.id] || POSSESSION_EFFECTS.medieval) : null;
        const headY = -this.stretchHeight;
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.scale(this.facing, 1);
        if (possessed) this.drawPossessionAura(ctx, effect, headY);
        if (this.stretchHeight > 12) {
            const gradient = ctx.createLinearGradient(0, 0, 0, -this.stretchHeight);
            gradient.addColorStop(0, '#111');
            gradient.addColorStop(1, possessed ? effect.aura : era.accent);
            ctx.fillStyle = gradient;
            ctx.fillRect(-18, -this.stretchHeight, 36, this.stretchHeight + 20);
            ctx.strokeStyle = possessed ? effect.spark : 'rgba(255,255,255,0.13)';
            ctx.lineWidth = possessed ? 6 : 3;
            ctx.strokeRect(-18, -this.stretchHeight, 36, this.stretchHeight + 20);
            this.drawArticulatedBody(ctx, img, era, possessed, effect, headY, true);
        } else {
            this.drawArticulatedBody(ctx, img, era, possessed, effect, 0, false);
        }
        if (possessed) this.drawFrizzedPossessionFace(ctx, effect, headY);
        ctx.restore();
    }

    drawArticulatedBody(ctx, img, era, possessed, effect, headY, stretched) {
        const t = this.animTime * 8;
        const attack = this.poseTimer > 0 && this.poseMove;
        const run = this.poseName === 'run';
        const air = this.poseName === 'air' || !this.isGrounded;
        const crouch = this.poseName === 'graveBootDrop';
        const squash = attack ? 0.92 : crouch ? 0.82 : air ? 1.04 : 1;
        const stretch = stretched ? 1.08 : attack ? 1.16 : 1;
        const bodyY = headY;
        const bob = stretched ? 0 : Math.sin(t) * (run ? 5 : 2);
        ctx.save();
        ctx.translate(0, bodyY + bob);
        ctx.scale(stretch, squash);
        ctx.shadowColor = possessed ? effect.aura : era.accent;
        ctx.shadowBlur = possessed ? 22 : attack ? 14 : 0;
        if (img) {
            ctx.globalAlpha = 0.42;
            ctx.drawImage(img, -this.width / 2, -this.height / 2, this.width, this.height);
            ctx.globalAlpha = 1;
        }
        ctx.fillStyle = possessed ? '#151016' : '#080808';
        ctx.strokeStyle = possessed ? effect.spark : attack ? this.poseMove.color : era.accent;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(0, -18, attack ? 62 : 54, air ? 42 : 36, attack ? -0.16 : 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(26, -58, 42, 34, attack ? -0.1 : 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = possessed ? effect.eye : '#f3dfbd';
        ctx.beginPath();
        ctx.arc(42, -64, 6 + (attack ? 2 : 0), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#070707';
        ctx.beginPath();
        ctx.moveTo(12, -88);
        ctx.lineTo(24, -122 + Math.sin(t) * 5);
        ctx.lineTo(38, -88);
        ctx.moveTo(46, -88);
        ctx.lineTo(62, -118 + Math.cos(t) * 5);
        ctx.lineTo(68, -82);
        ctx.fill();
        ctx.stroke();
        const pawPhase = run ? Math.sin(t) : attack ? 1 : 0;
        const reach = attack ? 36 + Math.min(38, this.poseMove.reach * 0.18) : 0;
        this.drawLimb(ctx, -36, -4, -62 - pawPhase * 12, 32 + pawPhase * 4, attack ? this.poseMove.color : '#111');
        this.drawLimb(ctx, 28, -2, 56 + reach, attack ? -34 : 30 - pawPhase * 4, attack ? this.poseMove.color : '#111');
        this.drawLimb(ctx, -28, 14, -50 + pawPhase * 16, 58, '#111');
        this.drawLimb(ctx, 34, 12, 52 - pawPhase * 16, 56, '#111');
        ctx.strokeStyle = attack ? this.poseMove.color : '#111';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(-52, -26);
        ctx.quadraticCurveTo(-112, -74 + Math.sin(t) * 18, -86, attack ? -132 : -86);
        ctx.stroke();
        ctx.strokeStyle = possessed ? effect.eye : '#bca989';
        ctx.lineWidth = 2;
        for (let side of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(52, -56);
            ctx.lineTo(90, -68 + side * 12);
            ctx.moveTo(52, -52);
            ctx.lineTo(92, -50 + side * 10);
            ctx.stroke();
        }
        if (attack) {
            ctx.fillStyle = this.poseMove.color;
            ctx.font = '12px "Press Start 2P", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(this.poseMove.name, 0, -140);
        }
        ctx.restore();
    }

    drawLimb(ctx, x1, y1, x2, y2, color) {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = 12;
        ctx.lineCap = 'round';
        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2 - 18;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.quadraticCurveTo(mx, my, x2, y2);
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(x2, y2, 14, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    drawPossessionAura(ctx, effect, headY) {
        const pulse = 0.5 + Math.sin(Date.now() / 80) * 0.5;
        ctx.save();
        ctx.shadowColor = effect.aura;
        ctx.shadowBlur = 26 + pulse * 18;
        ctx.strokeStyle = effect.aura;
        ctx.lineWidth = 7;
        ctx.globalAlpha = 0.58;
        ctx.beginPath();
        ctx.ellipse(0, headY - 10, 78 + pulse * 10, 84 + pulse * 12, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 0.36;
        if (effect.style === 'thorns') {
            for (let i = 0; i < 9; i++) {
                const angle = -Math.PI * 0.85 + i * Math.PI * 0.21;
                ctx.beginPath();
                ctx.moveTo(Math.cos(angle) * 72, headY + Math.sin(angle) * 72);
                ctx.lineTo(Math.cos(angle) * 102, headY + Math.sin(angle) * 102);
                ctx.stroke();
            }
        } else if (effect.style === 'cutlery') {
            for (let i = -2; i <= 2; i++) {
                ctx.beginPath();
                ctx.moveTo(i * 24, headY - 112);
                ctx.lineTo(i * 10, headY - 62);
                ctx.stroke();
            }
        } else if (effect.style === 'geometry') {
            ctx.beginPath();
            ctx.moveTo(0, headY - 118);
            ctx.lineTo(92, headY - 10);
            ctx.lineTo(0, headY + 88);
            ctx.lineTo(-92, headY - 10);
            ctx.closePath();
            ctx.stroke();
        } else {
            for (let i = 0; i < 4; i++) {
                ctx.beginPath();
                ctx.arc(0, headY - 10, 54 + i * 17 + pulse * 8, 0, Math.PI * 2);
                ctx.stroke();
            }
        }
        ctx.restore();
    }

    drawFrizzedPossessionFace(ctx, effect, headY) {
        ctx.save();
        ctx.strokeStyle = effect.spark;
        ctx.fillStyle = effect.eye;
        ctx.lineWidth = 4;
        ctx.shadowColor = effect.eye;
        ctx.shadowBlur = 20;
        for (let i = 0; i < 16; i++) {
            const base = -Math.PI * 0.95 + i * (Math.PI * 1.9 / 15);
            const rootX = Math.cos(base) * 36;
            const rootY = headY - 48 + Math.sin(base) * 28;
            const length = 26 + ((i * 7) % 19);
            ctx.beginPath();
            ctx.moveTo(rootX, rootY);
            ctx.lineTo(rootX + Math.cos(base) * length, rootY + Math.sin(base) * length);
            ctx.stroke();
        }
        ctx.beginPath();
        ctx.ellipse(-24, headY - 14, 11, 16, 0, 0, Math.PI * 2);
        ctx.ellipse(24, headY - 14, 11, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = effect.aura;
        ctx.globalAlpha = 0.75;
        for (let i = 0; i < 5; i++) {
            const x = -58 + i * 29;
            ctx.beginPath();
            ctx.moveTo(x, headY + 38);
            ctx.lineTo(x + 14, headY + 50);
            ctx.lineTo(x - 4, headY + 66);
            ctx.stroke();
        }
        ctx.restore();
    }
}

class Enemy {
    constructor(x, y, name, behavior = 'guard', hp = 2, cell = 0, opts = {}) {
        this.x = x;
        this.y = y;
        this.baseX = x;
        this.baseY = y;
        this.name = name;
        this.behavior = behavior;
        this.scale = opts.scale ?? 1;
        this.width = 150 * this.scale;
        this.height = 200 * this.scale;
        this.timer = Math.random() * 10;
        this.hp = hp;
        this.maxHp = hp;
        // Force the cell onto a creature (never furniture) unless this is intentionally a haunted object.
        this.cell = opts.hauntObject ? cell : creatureCellFor(name, cell);
        this.dead = false;
        this.hurtTimer = 0;
        this.slowTimer = 0;
        this.miniboss = false;
        this.serial = (Enemy._serialSeq = (Enemy._serialSeq || 0) + 1); // stable per-enemy id (dragon frame phase, decor jitter)
        this.damageRate = opts.dmg ?? 18;
        this.tint = opts.tint || null;
        this.scoreValue = opts.score ?? SCORE_VALUES.enemy;
        this.kind = opts.kind || 'horror';
        this.crawlDir = Math.random() < 0.5 ? -1 : 1;
        this.infiltrator = false;
        this.ally = false;
        // A portion of the dangerous flyers fire shmup-style patterns at the familiar with their own bullets.
        const flying = ['swoop', 'dive', 'sine', 'flutter', 'hover', 'drift', 'guardian'].includes(behavior);
        this.shooter = !!opts.shooter || (flying && (this.kind === 'deadly' || this.kind === 'mythic') && Math.random() < 0.5);
        this.firePattern = opts.firePattern || ['aimed', 'fan', 'aimed', 'spiral'][Math.floor(Math.random() * 4)];
        this.fireInterval = opts.fireInterval || (1.5 + Math.random() * 1.3);
        this.fireTimer = Math.random() * this.fireInterval;
        this.bulletColor = opts.bulletColor || (this.kind === 'mythic' ? '#ff4df0' : '#ff8a2b');
        this.bulletSpeed = opts.bulletSpeed || 520;
        // CRAWLER VARIETY (~32x looks for geemers/zoomers): wild geometric SHAPE + SIZE (up to ~4x) + SPEED (up to ~4x) + a
        // tangent SWAY (wobble) and a normal HOP (bounce) that vary by type, sometimes dramatically. Seeded off the per-enemy
        // serial so each is stable but diverse; the underlying perimeter-crawl / pace BEHAVIOR is left unchanged.
        if (this.behavior === 'geemer' || this.behavior === 'ripper') {
            const seedN = (this.serial * 2654435761) >>> 0;
            const rv = (k) => { const s = Math.sin((seedN % 100000) * 0.0001 + k * 12.9898) * 43758.5453; return s - Math.floor(s); };
            this.crawlVariant = true;
            const SHAPES = ['orb', 'urchin', 'hex', 'star', 'diamond', 'trilobite', 'blob', 'lobed'];
            this.crawlShape = SHAPES[Math.floor(rv(1) * SHAPES.length) % SHAPES.length];
            const sr = rv(2); const scaleMul = sr < 0.7 ? 0.7 + rv(3) * 0.95 : (sr < 0.92 ? 1.6 + rv(4) * 1.2 : 2.7 + rv(5) * 1.3);
            this.scale *= scaleMul; this.width = 150 * this.scale; this.height = 200 * this.scale;
            const pr = rv(6); this.crawlSpeedMul = pr < 0.7 ? 0.7 + rv(7) * 0.7 : (pr < 0.92 ? 1.5 + rv(8) * 1.3 : 2.6 + rv(9) * 1.4);
            const wr = rv(10); this.wobbleAmp = wr < 0.34 ? 0 : (wr < 0.8 ? 4 + rv(11) * 16 : 22 + rv(12) * 26);
            this.wobbleFreq = 2 + rv(13) * 7;
            this.bounceAmp = rv(14) < 0.42 ? 6 + rv(15) * 24 : 0;
            this.bounceFreq = 3 + rv(16) * 5;
            this.shellSpin = (this.crawlShape === 'urchin' || this.crawlShape === 'star' || this.crawlShape === 'hex' || this.crawlShape === 'diamond') ? (rv(17) - 0.5) * 1.4 : 0;
        }
    }

    bounds() { const s = this.scale; return { x: this.x - 58 * s, y: this.y - 82 * s, w: 116 * s, h: 150 * s }; }

    drawBossForm(ctx, kind, col, t) {
        // A large, distinctive procedural FORM that frames the body so each of the eight signature guardians reads as
        // itself at a glance. Only one boss is ever on screen, so this can be lavish. Drawn AROUND the body, not over
        // it, so the base figure stays visible; the small shared kind-silhouette still sits on top. Boss-only.
        const W = this.width * 0.5, H = this.height * 0.5;
        ctx.save(); ctx.translate(this.x, this.y); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        if (kind === 'gargoyle') {
            ctx.fillStyle = col; ctx.strokeStyle = 'rgba(40,46,54,0.8)'; ctx.lineWidth = 3;
            for (const d of [-1, 1]) {
                ctx.save(); ctx.scale(d, 1);
                const flap = Math.sin(t * 2) * 0.06;
                ctx.beginPath(); ctx.moveTo(W * 0.3, -H * 0.5);
                ctx.quadraticCurveTo(W * 1.6, -H * (0.9 + flap), W * 2.1, -H * 0.2);
                ctx.lineTo(W * 1.5, -H * 0.05); ctx.lineTo(W * 1.7, H * 0.25); ctx.lineTo(W * 1.0, H * 0.15);
                ctx.lineTo(W * 1.15, H * 0.5); ctx.lineTo(W * 0.5, H * 0.2);
                ctx.quadraticCurveTo(W * 0.35, -H * 0.1, W * 0.3, -H * 0.5); ctx.closePath();
                ctx.globalAlpha = 0.95; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
                ctx.beginPath(); ctx.moveTo(W * 0.4, -H * 0.3); ctx.lineTo(W * 1.5, -H * 0.02); ctx.moveTo(W * 0.45, 0); ctx.lineTo(W * 1.55, H * 0.22); ctx.stroke();
                ctx.restore();
            }
        } else if (kind === 'herald') {
            ctx.strokeStyle = '#6b5836'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(W * 0.9, -H * 1.1); ctx.lineTo(W * 0.9, H * 0.9); ctx.stroke();
            ctx.fillStyle = col; const wav = Math.sin(t * 3) * 8;
            ctx.beginPath(); ctx.moveTo(W * 0.9, -H * 1.05);
            ctx.quadraticCurveTo(W * 1.9, -H * 0.9 + wav, W * 2.3, -H * 0.55);
            ctx.quadraticCurveTo(W * 1.7, -H * 0.5, W * 1.9, -H * 0.18 + wav);
            ctx.quadraticCurveTo(W * 1.4, -H * 0.2, W * 0.9, -H * 0.1); ctx.closePath();
            ctx.globalAlpha = 0.9; ctx.fill(); ctx.globalAlpha = 1;
            ctx.strokeStyle = 'rgba(80,40,40,0.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(W * 1.55, -H * 0.75); ctx.lineTo(W * 1.55, -H * 0.4); ctx.moveTo(W * 1.4, -H * 0.58); ctx.lineTo(W * 1.7, -H * 0.58); ctx.stroke();
            ctx.fillStyle = col; ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.moveTo(-W * 0.5, -H * 0.45); ctx.lineTo(W * 0.5, -H * 0.45); ctx.lineTo(W * 0.4, H * 0.5); ctx.lineTo(-W * 0.4, H * 0.5); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
        } else if (kind === 'mesmer') {
            ctx.strokeStyle = col; ctx.globalAlpha = 0.85;
            for (let i = 0; i < 3; i++) {
                const rot = t * (0.6 + i * 0.5) * (i % 2 ? -1 : 1), rx = W * (1.3 + i * 0.35), ry = H * (0.5 + i * 0.18);
                ctx.save(); ctx.rotate(rot); ctx.lineWidth = 3 + i; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
            }
            ctx.globalAlpha = 0.5; ctx.lineWidth = 2.5; ctx.beginPath();
            for (let a = 0; a < Math.PI * 6; a += 0.3) { const rr = a * 2.2, px = Math.cos(a + t) * rr, py = -H * 0.2 + Math.sin(a + t) * rr; a === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py); }
            ctx.stroke(); ctx.globalAlpha = 1;
        } else if (kind === 'spectre') {
            ctx.fillStyle = col; ctx.globalAlpha = 0.5;
            ctx.beginPath(); ctx.moveTo(-W * 0.9, -H * 0.4); ctx.quadraticCurveTo(-W * 1.1, H * 0.3, -W * 0.6, H * 1.2);
            const teeth = 6; for (let k = 0; k <= teeth; k++) { const fx = -W * 0.6 + (W * 1.2) * (k / teeth), fy = H * 1.2 + Math.sin(t * 3 + k) * (H * 0.12) + (k % 2 ? H * 0.18 : 0); ctx.lineTo(fx, fy); }
            ctx.quadraticCurveTo(W * 1.1, H * 0.3, W * 0.9, -H * 0.4); ctx.closePath(); ctx.fill();
            ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.moveTo(-W * 0.55, -H * 0.5); ctx.quadraticCurveTo(0, -H * 1.05, W * 0.55, -H * 0.5); ctx.quadraticCurveTo(0, -H * 0.7, -W * 0.55, -H * 0.5); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
        } else if (kind === 'marquis') {
            ctx.fillStyle = col;
            ctx.beginPath(); ctx.moveTo(-W * 1.2, -H * 0.3); ctx.quadraticCurveTo(-W * 1.3, -H * 0.55, -W * 0.7, -H * 0.6);
            ctx.lineTo(W * 0.7, -H * 0.6); ctx.quadraticCurveTo(W * 1.3, -H * 0.55, W * 1.2, -H * 0.3);
            ctx.lineTo(W * 0.9, H * 1.15); ctx.lineTo(-W * 0.9, H * 1.15); ctx.closePath();
            ctx.globalAlpha = 0.85; ctx.fill(); ctx.globalAlpha = 1;
            ctx.strokeStyle = 'rgba(40,28,18,0.7)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -H * 0.55); ctx.lineTo(0, H * 1.1); ctx.stroke();
            ctx.fillStyle = '#5a4632'; for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.arc(k * W * 0.35, H * 1.12, 5 + Math.abs(k), 0, Math.PI * 2); ctx.fill(); }
        } else if (kind === 'reliquarian') {
            ctx.fillStyle = col; ctx.strokeStyle = 'rgba(70,60,40,0.8)'; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.rect(-W * 0.7, -H * 1.2, W * 1.4, H * 0.7); ctx.globalAlpha = 0.9; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
            ctx.beginPath(); ctx.moveTo(-W * 0.7, -H * 1.2); ctx.lineTo(0, -H * 1.6); ctx.lineTo(W * 0.7, -H * 1.2); ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(0, -H * 1.6); ctx.lineTo(0, -H * 1.82); ctx.moveTo(-W * 0.12, -H * 1.72); ctx.lineTo(W * 0.12, -H * 1.72); ctx.stroke();
            for (let k = -1; k <= 1; k++) { const hx = k * W * 0.5; ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(hx, H * 0.4); ctx.lineTo(hx, H * 0.7 + Math.sin(t * 2 + k) * 4); ctx.stroke(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(hx, H * 0.74 + Math.sin(t * 2 + k) * 4, 5, 0, Math.PI * 2); ctx.fill(); }
        } else if (kind === 'anatomist') {
            ctx.fillStyle = '#e8efe9'; ctx.globalAlpha = 0.6;
            ctx.beginPath(); ctx.moveTo(-W * 0.45, -H * 0.4); ctx.lineTo(W * 0.45, -H * 0.4); ctx.lineTo(W * 0.5, H * 0.9); ctx.lineTo(-W * 0.5, H * 0.9); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
            ctx.strokeStyle = '#cfe6da'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(W * 0.7, H * 0.1); ctx.lineTo(W * 1.1, -H * 0.9); ctx.stroke();
            ctx.fillStyle = '#eaf6ee'; ctx.beginPath(); ctx.moveTo(W * 1.1, -H * 0.9); ctx.lineTo(W * 1.22, -H * 1.15); ctx.lineTo(W * 1.0, -H * 1.0); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-W * 0.7, H * 0.2);
            for (let k = 0; k < 6; k++) { const sx = -W * 0.7 - k * W * 0.18, sy = H * 0.2 + Math.sin(k * 0.9) * H * 0.12; ctx.lineTo(sx, sy); } ctx.stroke();
            ctx.fillStyle = col; for (let k = 0; k < 6; k++) { const sx = -W * 0.7 - k * W * 0.18, sy = H * 0.2 + Math.sin(k * 0.9) * H * 0.12; ctx.beginPath(); ctx.arc(sx, sy, 3, 0, Math.PI * 2); ctx.fill(); }
        } else if (kind === 'baron') {
            ctx.fillStyle = col;
            ctx.beginPath(); ctx.moveTo(-W * 1.25, -H * 0.2); ctx.quadraticCurveTo(-W * 1.4, -H * 0.55, -W * 0.6, -H * 0.62);
            ctx.lineTo(W * 0.6, -H * 0.62); ctx.quadraticCurveTo(W * 1.4, -H * 0.55, W * 1.25, -H * 0.2);
            ctx.quadraticCurveTo(W * 1.5, H * 0.7, W * 0.7, H * 1.15); ctx.lineTo(-W * 0.7, H * 1.15); ctx.quadraticCurveTo(-W * 1.5, H * 0.7, -W * 1.25, -H * 0.2); ctx.closePath();
            ctx.globalAlpha = 0.9; ctx.fill(); ctx.globalAlpha = 1;
            ctx.fillStyle = 'rgba(120,150,110,0.7)'; for (let k = -2; k <= 2; k++) { const dx = k * W * 0.4, dy = H * 1.1 + ((t * 30 + k * 20) % 30); ctx.beginPath(); ctx.ellipse(dx, dy, 3, 6, 0, 0, Math.PI * 2); ctx.fill(); }
        }
        ctx.restore();
    }
    drawKindSilhouette(ctx, kind, col) {
        // A small kind-specific silhouette accent (horns, coronet, brass rings, shroud...) above the body, shared by a
        // boss and its disguise-avatars so the family resemblance is legible in hindsight. Caller sets alpha/shadow.
        const topY = this.y - this.height * 0.34;
        ctx.save();
        ctx.translate(this.x, topY); ctx.scale(this.scale, this.scale);
        ctx.strokeStyle = col || '#e8d9b8'; ctx.fillStyle = col || '#e8d9b8';
        ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        if (kind === 'gargoyle') {
            ctx.beginPath(); ctx.moveTo(-9, 2); ctx.lineTo(-14, -15); ctx.moveTo(9, 2); ctx.lineTo(14, -15); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(-20, 8); ctx.quadraticCurveTo(-30, -6, -19, -15); ctx.moveTo(20, 8); ctx.quadraticCurveTo(30, -6, 19, -15); ctx.stroke();
        } else if (kind === 'herald') {
            ctx.beginPath(); ctx.moveTo(-10, 6); ctx.lineTo(14, -8); ctx.lineTo(24, -16); ctx.lineTo(27, -6); ctx.lineTo(16, -2); ctx.closePath(); ctx.stroke();
        } else if (kind === 'mesmer') {
            for (let r = 7; r <= 19; r += 6) { ctx.beginPath(); ctx.arc(0, -4, r, 0, Math.PI * 2); ctx.stroke(); }
        } else if (kind === 'spectre') {
            ctx.beginPath(); ctx.moveTo(-18, 6); ctx.lineTo(-11, -12); ctx.lineTo(-4, -1); ctx.lineTo(0, -17); ctx.lineTo(4, -1); ctx.lineTo(11, -12); ctx.lineTo(18, 6); ctx.stroke();
        } else if (kind === 'marquis') {
            ctx.beginPath(); ctx.moveTo(-16, 4); ctx.lineTo(-16, -8); ctx.lineTo(-8, -2); ctx.lineTo(0, -13); ctx.lineTo(8, -2); ctx.lineTo(16, -8); ctx.lineTo(16, 4); ctx.closePath(); ctx.stroke();
        } else if (kind === 'reliquarian') {
            ctx.strokeRect(-12, -12, 24, 16); ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(0, -21); ctx.moveTo(-4, -18); ctx.lineTo(4, -18); ctx.stroke();
        } else if (kind === 'anatomist') {
            ctx.beginPath(); ctx.moveTo(-16, 6); ctx.lineTo(15, -14); ctx.lineTo(21, -9); ctx.lineTo(-11, 11); ctx.closePath(); ctx.stroke();
        } else if (kind === 'baron') {
            ctx.beginPath(); ctx.moveTo(-15, 4); ctx.lineTo(-15, -9); ctx.lineTo(-6, -3); ctx.lineTo(0, -13); ctx.lineTo(6, -3); ctx.lineTo(15, -9); ctx.lineTo(15, 4); ctx.closePath(); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(-8, 6); ctx.lineTo(-8, 12); ctx.moveTo(8, 6); ctx.lineTo(8, 12); ctx.stroke();
        }
        ctx.restore();
    }

    damage(amount, game) {
        if (this.dead) return;
        this.hp -= amount;
        this.hurtTimer = 0.15;
        if (game.spawnSparks) { game.spawnSparks(this.x, this.y - this.height * 0.3, '#fff2c0', 5, 220); game.addShake(1.6); }
        if (this.ally && this.hp > 0 && !game.isTraitor() && !this.warnedFire) {
            this.warnedFire = true;
            game.flashMessage('Mind your fire — that is one of your own allies!');
        }
        if (this.hp <= 0) {
            this.dead = true;
            if (this.avatarOf && game.recordBossGrudge) game.recordBossGrudge(this.avatarOf, this.x, this.y); // swatting a boss\u2019s disguise feeds its grudge
            game.addShake(this.miniboss ? 8 : 3.5);
            game.spawnSparks(this.x, this.y - this.height * 0.3, this.tint || '#ffd9a0', this.miniboss ? 24 : 11, this.miniboss ? 440 : 300);
            if (this.miniboss) game.hitStop = Math.max(game.hitStop, 0.05);
            if (this.ally) {
                if (game.isTraitor()) {
                    // A traitor gunning down the lord's green-hearted defenders: 4x an infiltrator bounty, POSITIVE.
                    game.awardScore(12000, this.x, this.y - 120, 'DEFENDER DOWN', true, 'betrayal');
                    game.loyalty.harmed += 1; game.loyalty.dark += 1;
                    game.playSfx('crit', 0.7);
                    game.flashMessage('You gun down one of the lord\u2019s green-hearted defenders. The rivals cheer.');
                } else {
                    // A loyal familiar killing an ally is a grievous treachery — heavy penalty, and the rivals come calling.
                    game.penalize(12000, this.x, this.y - 120, 'ALLY SLAIN');
                    game.loyalty.harmed += 3; game.loyalty.dark += 3; game.loyalty.ruin += 2;
                    game.traitor = true;
                    game.playSfx('uiDeny', 0.9);
                    game.flashMessage('You cut down a loyal ally. The rivals smell blood and come bearing silver.');
                    game.spies.push(new Spy(game.player.x + 150, game.player.y, game.eraIndex, 'rival'));
                }
                return;
            }
            if (this.infiltrator) {
                // Double-cross: the traitor cat guns down an infiltrator it once let in. Big bounty + a step back toward faith.
                game.awardScore(this.scoreValue, this.x, this.y - 120, 'DOUBLE AGENT', true, 'faithful');
                game.loyalty.helped += 2; game.loyalty.light += 2;
                game.playSfx('secret', 0.7);
                game.flashMessage(`${this.name} is cut down at the portal\u2019s mouth. A traitor\u2019s bounty, and the house breathes easier.`);
                return;
            }
            if (this.miniboss) {
                if (this.outOfPhase) {
                    // OUT-OF-PHASE TERROR BANISHED \u2014 a cross-realm horror torn back across the veil. A true EVENT: the 10x
                    // score is already baked into scoreValue; here we throw a dramatic multi-burst rainbow celebration with a
                    // hard screen jolt, hitstop, a triple spoils cache, and a ringing message the house will remember.
                    game.awardScore(this.scoreValue || 60000, this.x, this.y - 160, 'OUT-OF-PHASE BANISHED', true, 'faithful');
                    game.playSfx('eraClear', 0.95); game.playSfx('crit', 0.8);
                    const cols = ['#ff3a6a', '#ffd23a', '#3affe6', '#b23aff', '#7cff5a', '#ff8a2c'];
                    for (let b = 0; b < 6; b++) game.spawnSparks(this.x + (Math.random() - 0.5) * 90, this.y - 40 + (Math.random() - 0.5) * 90, cols[b], 26, 520);
                    game.spawnSparks(this.x, this.y - 40, '#ffffff', 30, 360);
                    game.shakeMag = Math.max(game.shakeMag || 0, 24); game.hitStop = Math.max(game.hitStop || 0, 0.22);
                    for (let s = 0; s < 3; s++) game.spawnPowerup(this.x + (s - 1) * 72, this.y, Math.floor(Math.random() * POWERUP_DECK.length));
                    game.spawnShotDrop(this.x - 52, this.y); game.spawnShotDrop(this.x + 52, this.y);
                    if (game.isTraitor()) { game.loyalty.dark += 4; } else { game.loyalty.light += 6; game.loyalty.prosperity += 4; }
                    game.flashMessage(`The OUT-OF-PHASE ${this.name} is torn back across the veil and BANISHED! A ${this.phaseFrom === 'sky' ? 'terror of the heights loosed in the deeps' : 'horror of the deeps loosed in the heights'}, felled for ten times the glory \u2014 the house will speak of this for generations.`);
                    return;
                }
                const dragonClass = (this.scoreValue || 0) >= 40000; // the great x8 beasts: dragons + exotic titans
                const beastClass = !dragonClass && this.lesserBeast; // the mid-tier abyssal/planar beasts: a notch below the titans
                const felledLabel = dragonClass ? 'GREAT BEAST FELLED' : beastClass ? 'BEAST FELLED' : 'MINIBOSS FELLED';
                game.awardScore(this.scoreValue || 6000, this.x, this.y - 150, felledLabel, true, game.isTraitor() ? 'betrayal' : 'faithful');
                game.playSfx('crit', 0.95);
                // Guaranteed strong reward, and the deed steadies (or, if a traitor, further unsettles) the house.
                if (Math.random() < 0.5) game.spawnPowerup(this.x, this.y, Math.floor(Math.random() * POWERUP_DECK.length));
                else { game.spawnShotDrop(this.x, this.y); game.spawnShotDrop(this.x + 40, this.y); }
                if (dragonClass) {
                    // A great beast is delightfully hard to bring down, so its fall is an EVENT: a burst of sparks in
                    // its own colour, an extra cache of spoils, and a heavier jolt of the screen.
                    const col = this.bulletColor || this.tint || '#ffd9a0';
                    game.spawnSparks(this.x, this.y - 40, col, 30, 440);
                    game.spawnSparks(this.x, this.y - 40, '#fff2c0', 16, 300);
                    game.shakeMag = Math.max(game.shakeMag || 0, 15); game.hitStop = Math.max(game.hitStop || 0, 0.13);
                    game.spawnPowerup(this.x + 60, this.y, Math.floor(Math.random() * POWERUP_DECK.length));
                    game.spawnShotDrop(this.x - 50, this.y);
                } else if (beastClass) {
                    // A mid-tier beast earns a modest flourish \u2014 a smaller spark burst and a light jolt \u2014 so its fall reads
                    // as a real kill between the chaff and the titans (this is what marks it as a tracked lesser beast).
                    const col = this.bulletColor || this.tint || '#ffd9a0';
                    game.spawnSparks(this.x, this.y - 32, col, 14, 300);
                    game.shakeMag = Math.max(game.shakeMag || 0, 8); game.hitStop = Math.max(game.hitStop || 0, 0.07);
                }
                if (game.isTraitor()) { game.loyalty.dark += 2; } else { game.loyalty.light += 3; game.loyalty.prosperity += 2; }
                if (this.defeatLine) game.flashMessage(this.defeatLine + (this.bossKind && game.bossDefeatCoda ? game.bossDefeatCoda(this.bossKind) : '')); else game.flashMessage(dragonClass
                    ? `${this.name} is brought down at last \u2014 a great beast of the ${this.y > 1800 ? 'deeps' : 'heights'} felled. The house will tell of this for years.`
                    : beastClass
                        ? `${this.name} is laid low \u2014 the ${this.y > 1800 ? 'deeps' : 'heights'} lose one of their lesser terrors.`
                        : `${this.name} is brought down. The ${this.y > 1800 ? 'depths' : this.y < -200 ? 'heights' : 'house'} are quieter for it.`);
                if (this.bossKind && this.defeatLine) game.bossBanner = { name: this.name, tint: this.telegraph || '#ffe39a', start: Date.now(), max: 3.8, mode: 'fall' };   // defeat nameplate \u2014 a bookend to the awaken plate
                return;
            }
            game.awardScore(this.scoreValue, this.x, this.y - 120, this.kind === 'mythic' ? 'MYTHIC' : 'ENEMY');
            // Driving off a tormentor of the household (tax phantoms, pressmen, bailiffs, oversaying guests) is a
            // small loyal service in itself — the folk are safer for it. A traitor takes no such credit.
            if (!game.isTraitor() && /tax|phantom|overstay|tithe|bailiff|press|inspector|exciseman|dun\b/i.test(this.name)) {
                game.loyalty.helped += 1; game.loyalty.light += 1; game.concernScore.mundane += 1;
                game.flashMessage('You see off a tormentor of the house. The tenants breathe a little easier, and the estate\u2019s books with them.');
            }
            game.playSfx(ENEMY_SFX[this.name] || 'enemyPhantom', 0.72);
            const casual = this.kind === 'benign' || this.kind === 'deadly' || this.kind === 'mythic';
            if (casual) {
                if (Math.random() < 0.26) game.spawnShotDrop(this.x, this.y);
                else if (Math.random() < 0.14) game.pickups.push(new Pickup(this.x, this.y, 'heart', 'Black Heart'));
                else if (this.kind === 'mythic' && Math.random() < 0.2) game.spawnPowerup(this.x, this.y, Math.floor(Math.random() * POWERUP_DECK.length));
            } else if (Math.random() < 0.18) {
                game.spawnPowerup(this.x, this.y, Math.floor(Math.random() * POWERUP_DECK.length));
            } else {
                const dropsKey = Math.random() < 0.35;
                game.pickups.push(new Pickup(this.x, this.y, dropsKey ? 'key' : 'heart', dropsKey ? 'Bone Key' : 'Black Heart'));
            }
            game.flashMessage(`${this.name} defeated. Even the wallpaper looks relieved.`);
        }
    }

    _findHome(game) {
        // The platform this enemy stands on (top just below its spawn, x within span) \u2014 for surface-hugging crawlers.
        if (!game || !game.level) return null;
        let best = null, bestDy = 220;
        for (const p of game.level.platforms) {
            if (p.shaft || p.w < 80) continue;
            if (this.baseX < p.x - 12 || this.baseX > p.x + p.w + 12) continue;
            const dy = p.y - this.baseY;
            if (dy >= -48 && dy < bestDy) { bestDy = dy; best = p; }
        }
        return best;
    }

    update(dt, game) {
        if (this.dead) return;
        if (game.activePowerups.clockworkPlum) {
            this.hurtTimer = Math.max(0, this.hurtTimer - dt);
            return;
        }
        this.slowTimer = Math.max(0, this.slowTimer - dt);
        const timeScale = this.slowTimer > 0 ? 0.32 : 1;
        this.timer += dt * timeScale;
        this.hurtTimer = Math.max(0, this.hurtTimer - dt);
        if (this.behavior === 'geemer') {
            // METROID-STYLE perimeter crawler: hugs its home ledge and walks around the whole rim (top -> side ->
            // underside -> side), oriented to the surface, and fires a fixed outward arc along the rock's normal.
            if (this.homePlat === undefined) this.homePlat = this._findHome(game) || null;
            const p = this.homePlat;
            if (p) {
                const m = 24 * this.scale;
                const L = p.x - m, T = p.y - m, W = p.w + 2 * m, H = p.h + 2 * m, per = 2 * (W + H);
                if (this.perimS === undefined) this.perimS = (((this.baseX - L) % per) + per) % per;
                this.perimS = (((this.perimS + this.crawlDir * (this.crawlSpeed || 64) * (this.crawlSpeedMul || 1) * timeScale * dt) % per) + per) % per;
                const s = this.perimS; let x, y, nx, ny;
                if (s < W) { x = L + s; y = T; nx = 0; ny = -1; }
                else if (s < W + H) { x = L + W; y = T + (s - W); nx = 1; ny = 0; }
                else if (s < 2 * W + H) { x = L + W - (s - (W + H)); y = T + H; nx = 0; ny = 1; }
                else { x = L; y = T + H - (s - (2 * W + H)); nx = -1; ny = 0; }
                const sway = this.wobbleAmp ? Math.sin(this.timer * this.wobbleFreq) * this.wobbleAmp : 0;   // tangent wobble
                const hop = this.bounceAmp ? Math.abs(Math.sin(this.timer * this.bounceFreq)) * this.bounceAmp : 0; // outward bounce
                this.x = x + (-ny) * sway + nx * hop; this.y = y + nx * sway + ny * hop;
                this.crawlNormal = { x: nx, y: ny }; this.surfAngle = Math.atan2(ny, nx);
            } else { this.x = this.baseX + Math.sin(this.timer * 1.3) * 150; this.y = this.baseY; }
        } else if (this.behavior === 'ripper') {
            // METROID-STYLE pacer: marches at constant speed along its ledge, turning hard at each edge (no waver),
            // and looses a flat horizontal volley the way it faces. Indestructible-feeling, predictable, dodgeable.
            if (this.homePlat === undefined) this.homePlat = this._findHome(game) || null;
            const p = this.homePlat;
            this.x += this.crawlDir * (this.crawlSpeed || 120) * (this.crawlSpeedMul || 1) * timeScale * dt;
            if (p) {
                this.y = p.y - 24 * this.scale - (this.bounceAmp ? Math.abs(Math.sin(this.timer * this.bounceFreq)) * this.bounceAmp : 0);
                const lo = p.x + 16, hi = p.x + p.w - 16;
                if (this.x < lo) { this.x = lo; this.crawlDir = 1; } else if (this.x > hi) { this.x = hi; this.crawlDir = -1; }
            } else if (Math.abs(this.x - this.baseX) > 240) { this.crawlDir *= -1; this.x = this.baseX + Math.sign(this.x - this.baseX) * 240; }
            this.surfAngle = 0; this.facing = this.crawlDir;
        } else if (this.behavior === 'crawler') {
            this.x = this.baseX + Math.sin(this.timer * 1.4) * 220;
        } else if (this.behavior === 'crawl') {
            this.x = this.baseX + Math.sin(this.timer * 1.1) * 260;
            this.y = this.baseY;
        } else if (this.behavior === 'flutter') {
            this.x = this.baseX + Math.sin(this.timer * 1.7) * 150 + Math.sin(this.timer * 3.3) * 40;
            this.y = this.baseY + Math.cos(this.timer * 2.6) * 92;
        } else if (this.behavior === 'dive') {
            this.x = this.baseX + Math.sin(this.timer * 1.2) * 210;
            this.y = this.baseY + Math.abs(Math.sin(this.timer * 1.6)) * 210 - 40;
        } else if (this.behavior === 'drift') {
            this.x = this.baseX + Math.sin(this.timer * 0.5) * 120;
            this.y = this.baseY + Math.cos(this.timer * 0.7) * 70;
        } else if (this.behavior === 'hover') {
            this.x = this.baseX + Math.sin(this.timer * 0.9) * 46;
            this.y = this.baseY + Math.sin(this.timer * 2.2) * 30;
        } else if (this.behavior === 'swoop') {
            this.x = this.baseX + Math.sin(this.timer * 0.9) * 180;
            this.y = this.baseY + Math.sin(this.timer * 2.4) * 115;
        } else if (this.behavior === 'sine') {
            this.x = this.baseX + Math.cos(this.timer * 0.85) * 145;
            this.y = this.baseY + Math.sin(this.timer * 2) * 44;
        } else if (this.behavior === 'guardian') {
            this.x = this.baseX + Math.cos(this.timer * 0.48) * 120;
            this.y = this.baseY + Math.sin(this.timer * 1.25) * 36;
        } else if (this.behavior === 'signatureBoss') {
            // AUTHORED BOSS FSM: a leashed lair-guardian that sleeps until the cat draws near, then cycles
            // hunt -> telegraphed wind-up -> signature attack -> recover. Movement + attack vary by bossKind.
            const P = game.player; const dx = P.x - this.x; const dist = Math.hypot(dx, (P.y - 40) - this.y) || 1;
            const lx = (v) => Math.max(this.baseX - 1700, Math.min(this.baseX + 1700, v));
            const ly = (v) => Math.max(this.baseY - 1300, Math.min(this.baseY + 1300, v));
            this.bossState = this.bossState || 'idle';
            if (!this.awoke) {
                if (this.dormantStart) { this.x = this.baseX; this.y = this.baseY; }                              // a perfectly still statue
                else { this.x = this.baseX + Math.cos(this.timer * 0.5) * 120; this.y = this.baseY + Math.sin(this.timer * 1.1) * 40; }
                if (dist < (this.dormantStart ? 660 : 1150)) {
                    this.awoke = true; this.wakePulse = 1;
                    const wt = game.bossGrudgeTaunt ? game.bossGrudgeTaunt(this.bossKind) : null;   // a remembered insult trumps everything
                    let wake = wt;
                    if (!wake) wake = (game.bossNoGrudgeLine && Math.random() < 0.6) ? game.bossNoGrudgeLine(this.bossKind) : this.awakenLine; // never swatted? a wounded "ye ignored me" opener
                    if (wake) game.flashMessage(wake);
                    game.bossBanner = { name: this.name, tint: this.telegraph || '#ffe39a', start: Date.now(), max: 3.8 };   // dramatic nameplate the moment a warden wakes
                    game.playSfx('eraClear', 0.5); if (this.dormantStart) game.addShake(7);
                    this.bossState = this.dormantStart ? 'waking' : 'hunt';
                    this.bossTimer = this.dormantStart ? 0.9 : 1.0 + Math.random() * 0.6;
                }
            } else {
                this.bossTimer = (this.bossTimer || 0) - dt * timeScale;
                if (this.bossState === 'waking') {
                    this.y = this.baseY - (1 - Math.max(0, this.bossTimer) / 0.9) * 48;                            // rise off the ledge
                    if (this.bossTimer <= 0) { this.bossState = 'hunt'; this.bossTimer = 0.9 + Math.random() * 0.7; }
                } else if (this.bossState === 'hunt') {
                    const mv = this.bossMove || 'swoop'; let tx, ty;
                    if (mv === 'stalk') { tx = P.x + Math.sign(dx || 1) * 150; ty = this.baseY; }
                    else if (mv === 'hover') { tx = P.x + Math.cos(this.timer * 1.3) * 220; ty = P.y - 280 + Math.sin(this.timer * 2) * 40; }
                    else if (mv === 'phase') { tx = P.x + Math.cos(this.timer * 0.6) * 300; ty = P.y - 170 + Math.sin(this.timer * 1.1) * 130; }
                    else { tx = P.x + Math.cos(this.timer * 0.9) * 240; ty = P.y - 320 + Math.sin(this.timer * 2.2) * 80; }
                    const k = Math.min(1, dt * (mv === 'stalk' ? 1.5 : 2.2));
                    this.x += (lx(tx) - this.x) * k; this.y += (ly(ty) - this.y) * k;
                    if (this.bossTimer <= 0) { this.bossState = 'windup'; this.bossTimer = 0.55; }
                } else if (this.bossState === 'windup') {
                    this.windPulse = 1 - Math.max(0, this.bossTimer) / 0.55;                                       // telegraph builds 0 -> 1
                    if (this.bossTimer <= 0) {
                        this.bossState = 'attack'; this.bossTimer = 0.14; this.windPulse = 1;
                        if (this.bossKind === 'gargoyle') {
                            this.firePattern = 'ring'; game.fireEnemyBullets(this);                                // a burst of flung stone
                            this.firePattern = 'boulder'; game.fireEnemyBullets(this);                             // a heavy plunging slab
                            game.addShake(9); game.playSfx('crit', 0.5);
                        } else {
                            this.firePattern = this.bossPattern || 'fan'; game.fireEnemyBullets(this);
                            if (this.bossKind === 'mesmer') { game.fireEnemyBullets(this); game.fireEnemyBullets(this); } // dense spiral
                            if (this.bossKind === 'anatomist') game.fireEnemyBullets(this);                          // a second clinical volley
                            game.playSfx('enemyPhantom', 0.5);
                        }
                    }
                } else if (this.bossState === 'attack') {
                    if (this.bossTimer <= 0) { this.bossState = 'recover'; this.bossTimer = 0.7 + Math.random() * 0.6; }
                } else {
                    const tx = this.baseX + Math.cos(this.timer * 0.5) * 200, ty = this.baseY + Math.sin(this.timer * 0.9) * 70;
                    this.x += (tx - this.x) * Math.min(1, dt * 1.6); this.y += (ty - this.y) * Math.min(1, dt * 1.6);
                    if (this.bossTimer <= 0) { const near = dist < 1700; this.bossState = near ? 'hunt' : 'idle'; this.awoke = near; this.bossTimer = 1.0 + Math.random(); }
                }
                this.tauntCd = (this.tauntCd ?? (5 + Math.random() * 4)) - dt;
                if (this.tauntCd <= 0) {                                       // obsessive grudges resurface through the fight
                    this.tauntCd = 9 + Math.random() * 7;
                    if (this.bossState !== 'windup' && game.bossGrudgeTaunt) { const gt = game.bossGrudgeTaunt(this.bossKind); if (gt) game.flashMessage(gt); }
                }
                this.facing = Math.sign(P.x - this.x) || this.facing;
            }
            this.windPulse = Math.max(0, (this.windPulse || 0) - dt * 1.4);
            this.wakePulse = Math.max(0, (this.wakePulse || 0) - dt * 1.2);
        } else {
            this.x = this.baseX + Math.cos(this.timer * 0.7) * 90;
            this.y = this.baseY + Math.sin(this.timer * 2) * 44;
        }
        if (this.infiltrator) {
            // Fitful sneak-raids: most of the time an infiltrator just flutters, but now and then it darts at
            // the nearest green ally, nips it, and slinks back to cover before it can be caught.
            this.raidState = this.raidState || 'idle';
            if (this.raidState === 'raid') {
                const t = this.raidTarget;
                if (!t || t.dead || !(t.ally || t.commoner)) { this.raidState = 'retreat'; this.raidStateTimer = 0.4; }
                else {
                    this.x += (t.x - this.x) * Math.min(1, dt * 3.2);
                    this.y += (t.y - this.y) * Math.min(1, dt * 3.2);
                    if (Math.hypot(t.x - this.x, t.y - this.y) < 64) {
                        t.hp -= 0.7;
                        if (t.hp <= 0 && !t.dead) {
                            if (t.commoner) { game.onSkirmishKill(t); }
                            else { t.dead = true; game.loyalty.ruin += 3;
                                if ((game._raidMsgCd ?? 0) <= 0) { game.flashMessage('An infiltrator picks off one of your allies in a sneak raid.'); game._raidMsgCd = 6; } }
                        }
                        this.raidState = 'retreat'; this.raidStateTimer = 0.5 + Math.random() * 0.7;
                    }
                }
            } else if (this.raidState === 'retreat') {
                this.x += (this.baseX - this.x) * Math.min(1, dt * 2.4);
                this.y += (this.baseY - this.y) * Math.min(1, dt * 2.4);
                this.raidStateTimer -= dt;
                if (this.raidStateTimer <= 0) this.raidState = 'idle';
            } else {
                this.raidCooldown = (this.raidCooldown ?? 2 + Math.random() * 4) - dt;
                if (this.raidCooldown <= 0) {
                    this.raidCooldown = 3 + Math.random() * 5;
                    let best = null, bd = 1e9; const ents = game.entities;
                    for (let i = 0; i < ents.length; i++) { const a = ents[i]; if ((a.ally || a.commoner) && !a.dead) { const d = Math.hypot(a.x - this.x, a.y - this.y); if (d < bd && d < 1000) { bd = d; best = a; } } }
                    if (best && Math.random() < 0.7) { this.raidState = 'raid'; this.raidTarget = best; }
                }
            }
        }
        // SKIRMISH units (levy commoners, enemy raiders, and actively-defending allies) seek the nearest opposing
        // unit, close to melee, and loose ranged shots: a mix of beat-'em-up and shmup on the battle line.
        if (this.skirmish && !this.dead) {
            const houseSide = this.ally || this.commoner;
            let best = null, bd = 1e9; const ents = game.entities;
            for (let i = 0; i < ents.length; i++) {
                const o = ents[i]; if (o === this || o.dead) continue;
                const oHouse = o.ally || o.commoner, oEnemy = o.infiltrator || o.enemyLevy;
                if ((houseSide && oEnemy) || (!houseSide && oHouse)) { const d = Math.hypot(o.x - this.x, o.y - this.y); if (d < bd && d < 1500) { bd = d; best = o; } }
            }
            if (best) {
                const advance = bd > 64 ? Math.min(1, dt * 2.6) : 0;
                this.x += (best.x - this.x) * advance;
                this.y += (best.y - this.y) * advance;
                if (bd < 70) { best.hp -= (this.skMelee || 0.9) * dt; if (best.hp <= 0 && !best.dead) game.onSkirmishKill(best); }
                this.skFire = (this.skFire ?? Math.random() * 1.2) - dt;
                if (this.skFire <= 0 && bd < 950 && bd > 50) { this.skFire = 0.9 + Math.random() * 1.0; game.fireSkirmishShot(this, best); }
            } else {
                this.x += (this.baseX - this.x) * Math.min(1, dt * 1.6);
                this.y += (this.baseY - this.y) * Math.min(1, dt * 1.6);
            }
        }
        const headY = game.player.y - game.player.stretchHeight;
        const reach = this.scale < 1 ? 76 * this.scale + 34 : 112;
        if (Math.hypot(game.player.x - this.x, headY - this.y) < reach || Math.hypot(game.player.x - this.x, game.player.y - this.y) < reach - 10) {
            let damageRate = this.damageRate;
            if (this.ally) damageRate = game.isTraitor() ? (this.allyGuardDamage || 6) : 0;
            if (game.player.phaseTimer > 0) damageRate = 0; // Mirror Step: phased through the aether, untouchable
            if (game.activePowerups.serpentScale) {
                damageRate = 0;
                if (Math.random() < 0.02) game.playSfx('shieldHit', 0.35);
            } else if (game.activePowerups.parasolHex) damageRate *= 0.48;
            if (game.inventory.relics.mirrorCollar) damageRate *= 0.65; // Mirror Collar turns aside a third of harm
            game.health -= damageRate * dt;
            if (damageRate > 0 && Math.random() < 0.055) game.playSfx('hiss', 0.44);
            // MELEE STRIKE animation (pawing/swiping) for ALL enemies on a cooldown while in contact range \u2014 shooters do
            // both this and their ranged fire. Purely the visible tell; the damage is the contact rate above.
            this.meleeCd = (this.meleeCd ?? Math.random() * 0.6) - dt;
            if (this.meleeCd <= 0 && !this.ally && this.hurtTimer <= 0 && damageRate > 0) {
                this.meleeCd = 0.72 + Math.random() * 0.5;
                this.attackPulse = 1; this.meleeSwing = 1;
                if (this.behavior !== 'geemer' && this.behavior !== 'ripper') this.facing = Math.sign(game.player.x - this.x) || this.facing;
            }
        } else { this.meleeCd = Math.min(this.meleeCd ?? 0.4, 0.4); }
        if (this.shooter && !this.ally && !this.infiltrator) {
            this.fireTimer -= dt;
            if (this.fireTimer <= 0) {
                this.fireTimer = this.fireInterval;
                const onScreen = this.x > game.camera.x - 120 && this.x < game.camera.x + DESIGN_WIDTH + 120;
                if (onScreen && Math.hypot(game.player.x - this.x, game.player.y - this.y) < 1500) {
                    if (this.behavior !== 'geemer' && this.behavior !== 'ripper') this.facing = Math.sign(game.player.x - this.x) || this.facing;
                    this.attackPulse = 1; // lunge tell
                    game.fireEnemyBullets(this);
                }
            }
        }
        // ---- shared articulation state (gait, facing, attack lunge, hurt recoil) for posture animation in draw ----
        const ndx = this.x - (this._px ?? this.x), ndy = this.y - (this._py ?? this.y);
        this._px = this.x; this._py = this.y;
        this.moveSpeed = Math.hypot(ndx, ndy) / Math.max(dt, 0.001);
        this.gaitPhase = (this.gaitPhase || 0) + dt * (4 + Math.min(14, this.moveSpeed * 0.02));
        if (this.behavior !== 'geemer') { if (ndx > 0.6) this.facing = 1; else if (ndx < -0.6) this.facing = -1; }
        this.attackPulse = Math.max(0, (this.attackPulse || 0) - dt * 2.8);
        this.meleeSwing = Math.max(0, (this.meleeSwing || 0) - dt * 3.0);
    }

    draw(ctx, assets) {
        if (this.dead) return;
        if (this.outOfPhase) {
            // PHASE-SHIMMER: a pulsing, inverted halo marks a cross-realm horror that does not belong here.
            const tt = Date.now() / 1000, R = this.width * (0.7 + Math.sin(tt * 6) * 0.08);
            ctx.save();
            ctx.globalAlpha = 0.26 + Math.sin(tt * 9) * 0.12;
            ctx.strokeStyle = this.tint || '#fff'; ctx.lineWidth = 3 + Math.sin(tt * 7) * 2;
            ctx.beginPath(); ctx.ellipse(this.x, this.y, R, R * 1.15, 0, 0, Math.PI * 2); ctx.stroke();
            ctx.globalAlpha = 0.15; ctx.fillStyle = this.bulletColor || this.tint || '#fff';
            ctx.beginPath(); ctx.ellipse(this.x + Math.sin(tt * 5) * 5, this.y, R * 0.9, R * 1.05, 0, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
        }
        ctx.save();
        if (this.hurtTimer > 0) ctx.globalAlpha = 0.45;
        ctx.save();
        const _cx = this.x, _cy = this.y, _face = this.facing === -1 ? -1 : 1;
        if (this.behavior === 'geemer' && this.surfAngle !== undefined) {
            ctx.translate(_cx, _cy); ctx.rotate(this.surfAngle + Math.PI / 2);
            ctx.translate(0, Math.sin(this.gaitPhase || 0) * 2); // little crawl wobble along the surface
            ctx.translate(-_cx, -_cy);
        } else {
            const sp = Math.min(1, (this.moveSpeed || 0) / 560);
            const bob = this.flying ? Math.sin(this.gaitPhase || 0) * 4 : Math.abs(Math.sin(this.gaitPhase || 0)) * 5 * sp;
            const lean = Math.max(-0.16, Math.min(0.16, (this.moveSpeed || 0) * 0.00026 * _face));
            const lunge = this.attackPulse || 0;
            const breath = Math.sin(this.timer * 2.1) * 0.018;
            const shake = this.hurtTimer > 0 ? Math.sin(this.timer * 70) * 0.10 : 0;
            ctx.translate(_cx + _face * lunge * 16, _cy - bob);
            ctx.rotate(lean + shake);
            ctx.scale(_face * (1 + lunge * 0.10), (1 - lunge * 0.06) + breath);
            ctx.translate(-_cx, -_cy);
        }
        if (this.crawlVariant) {
            drawCrawlerShell(ctx, this, Date.now() / 1000);
        } else if (this.dragonSprite && assets.fxDragon && assets.fxDragon.width) {
            // Pillow-drawn DRAGON: 4-frame wing-flap strip, flapped by time, flipped to face, era-tinted (sprite-only).
            const sheet = assets.fxDragon, frames = 4, fw = sheet.width / frames, fh = sheet.height;
            const fr = Math.floor((Date.now() / 150 + (this.serial || 0)) % frames);
            const dw = this.width * 2.1, dh = this.height * 2.1;
            ctx.save();
            ctx.translate(this.x, this.y - dh * 0.12);
            const ta = (this.hurtTimer > 0 ? 0.5 : 1) * 0.4;
            try { drawTintedSprite(ctx, sheet, fr * fw, 0, fw, fh, -dw / 2, -dh / 2, dw, dh, this.tint, ta); } catch (e) { } // facing handled by the articulation transform
            ctx.restore();
        } else if (this.beastArchetype) {
            // Original hand-authored vector creature (exotic realms) \u2014 no sprite sheet.
            drawExoticCreature(ctx, this, Date.now() / 1000);
        } else {
        const drew = drawSheetCell(ctx, assets.enemies, this.cell, this.x - this.width / 2, this.y - this.height / 2, this.width, this.height);
        if (!drew && assets.enemy) ctx.drawImage(assets.enemy, this.x - this.width / 2, this.y - this.height / 2, this.width, this.height);
        if (this.tint) {
            ctx.globalCompositeOperation = 'source-atop';
            ctx.globalAlpha = (this.hurtTimer > 0 ? 0.45 : 1) * 0.32;
            ctx.fillStyle = this.tint;
            ctx.fillRect(this.x - this.width / 2, this.y - this.height / 2, this.width, this.height);
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = this.hurtTimer > 0 ? 0.45 : 1;
        }
        }
        ctx.restore();
        if ((this.meleeSwing || 0) > 0.2 && !this.ally && this.perfLevel !== 3) {
            // ARTICULATED striking limb: a two-segment arm (shoulder -> elbow -> clawed paw) that winds up high and
            // follows through low as the swing decays, with a slash crescent trailing the paw. Reads as a real swipe.
            const sw = this.meleeSwing, f = this.facing === -1 ? -1 : 1;
            ctx.save();
            ctx.translate(this.x, this.y); ctx.scale(f, 1);
            const reach = this.width * 0.46 + 16;
            const sx = this.width * 0.10, sy = -this.height * 0.06;                 // shoulder anchored on the body
            const swingAng = -0.78 + (1 - sw) * 1.5;                                // raised wind-up -> low follow-through
            const ex = sx + Math.cos(swingAng - 0.35) * reach * 0.5, ey = sy + Math.sin(swingAng - 0.35) * reach * 0.5; // elbow
            const cx = ex + Math.cos(swingAng) * reach * 0.62, cy = ey + Math.sin(swingAng) * reach * 0.62;             // clawed paw
            ctx.lineCap = 'round'; ctx.lineJoin = 'round';
            ctx.strokeStyle = this.tint || '#caa68a'; ctx.lineWidth = Math.max(5, this.width * 0.12);
            ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.lineTo(cx, cy); ctx.stroke();   // the arm itself
            ctx.fillStyle = this.tint || '#caa68a'; ctx.beginPath(); ctx.arc(cx, cy, Math.max(4, this.width * 0.07), 0, Math.PI * 2); ctx.fill(); // paw knuckle
            ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5;
            for (let k = -1; k <= 1; k++) { const a = swingAng + k * 0.32; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * 13, cy + Math.sin(a) * 13); ctx.stroke(); } // three claws
            ctx.globalAlpha = Math.min(0.9, sw);
            const rr = 22 + this.scale * 20, sweep = (1 - sw) * 1.1;
            ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(cx, cy, rr * 0.5, -1.0 + sweep, 0.5 + sweep); ctx.stroke(); // crescent trailing the paw
            ctx.restore();
        }
        if (this.scale >= 0.7) {
            ctx.fillStyle = '#e8d9b8';
            ctx.font = `${Math.round(15 * Math.min(1, this.scale))}px Special Elite`;
            ctx.textAlign = 'center';
            ctx.fillText(this.miniboss && this.displayTag ? this.displayTag : this.name, this.x, this.y + this.height / 2 + 24);
        }
        if (this.miniboss && this.maxHp) {
            const bw = 120 * this.scale, frac = Math.max(0, this.hp / this.maxHp);
            const by = this.y - this.height / 2 - 16;
            ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(this.x - bw / 2, by, bw, 8);
            ctx.fillStyle = this.ally ? '#74ff9d' : '#ff5a5a'; ctx.fillRect(this.x - bw / 2, by, bw * frac, 8);
            ctx.strokeStyle = '#e8d9b8'; ctx.lineWidth = 1; ctx.strokeRect(this.x - bw / 2, by, bw, 8);
        }
        if (this.avatarOf && !this.dead) {
            // a faint luminescence on the weak disguise: glowing eyes + a hint of bared teeth \u2014 the menace within
            const gw = this.avatarGlow || '#ff7a4a';
            const pulse = 0.55 + 0.45 * Math.sin(this.timer * 4 + (this.serial || 0));
            const sc = Math.max(0.7, this.scale), eo = 11 * sc, ey = this.y - this.height * 0.2;
            ctx.save();
            ctx.shadowColor = gw; ctx.shadowBlur = 8 + 10 * pulse;
            ctx.globalAlpha = 0.5 + 0.4 * pulse; ctx.fillStyle = gw;
            ctx.beginPath(); ctx.arc(this.x - eo, ey, 3.4 * sc, 0, Math.PI * 2); ctx.arc(this.x + eo, ey, 3.4 * sc, 0, Math.PI * 2); ctx.fill();
            ctx.globalAlpha = 0.3 + 0.3 * pulse; ctx.fillStyle = '#fff6e0'; ctx.shadowBlur = 4;
            for (let k = -2; k <= 2; k++) ctx.fillRect(this.x + k * 4 * sc - 1, ey + 9 * sc, 2, 4 * sc);
            ctx.globalAlpha = 0.4 + 0.3 * pulse; this.drawKindSilhouette(ctx, this.avatarOf, gw);   // a faint boss-flavoured silhouette \u2014 the resemblance, in hindsight
            ctx.restore();
        }
        if (this.behavior === 'signatureBoss') {
            if (this.perfLevel !== 3) this.drawBossForm(ctx, this.bossKind, this.tint || this.telegraph || '#e8d9b8', this.timer || 0);
            if ((this.windPulse || 0) > 0.02) {                                  // a wind-up telegraph ring before each strike
                const tc = this.telegraph || '#ff6a6a';
                ctx.save();
                ctx.globalAlpha = Math.min(0.85, this.windPulse);
                ctx.strokeStyle = tc; ctx.lineWidth = 3 + this.windPulse * 5;
                ctx.beginPath(); ctx.arc(this.x, this.y - this.height * 0.18, (90 + this.windPulse * 90) * this.scale, 0, Math.PI * 2); ctx.stroke();
                ctx.globalAlpha = Math.min(0.5, this.windPulse * 0.6); ctx.fillStyle = tc;
                ctx.beginPath(); ctx.arc(this.x, this.y - this.height * 0.18, 38 * this.scale, 0, Math.PI * 2); ctx.fill();
                ctx.restore();
            }
            if ((this.wakePulse || 0) > 0.02) {                                  // a bright flash the moment it wakes
                ctx.save(); ctx.globalAlpha = Math.min(0.9, this.wakePulse); ctx.fillStyle = '#fff2c0';
                ctx.beginPath(); ctx.arc(this.x, this.y - this.height * 0.2, 20 * this.scale, 0, Math.PI * 2); ctx.fill(); ctx.restore();
            }
            ctx.save(); ctx.globalAlpha = 0.92; ctx.shadowColor = this.telegraph || '#fff2c0'; ctx.shadowBlur = 7; this.drawKindSilhouette(ctx, this.bossKind, this.telegraph || '#e8d9b8'); ctx.restore();
        }
        if (this.infiltrator) {
            const ring = 64 * Math.max(0.7, this.scale);
            const spin = this.timer * 2.4;
            ctx.font = 'bold 22px Special Elite';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            for (let k = 0; k < 6; k++) {
                const a = spin + (k / 6) * Math.PI * 2;
                const ix = this.x + Math.cos(a) * ring;
                const iy = (this.y - 20) + Math.sin(a) * (ring * 0.55);
                ctx.fillStyle = k % 2 === 0 ? '#ff5a7a' : '#fff66b';
                ctx.shadowColor = '#ff5a7a';
                ctx.shadowBlur = 10;
                ctx.fillText('I', ix, iy);
            }
            ctx.shadowBlur = 0;
            ctx.textBaseline = 'alphabetic';
        }
        if (this.ally) {
            const ring = 64 * Math.max(0.7, this.scale);
            const spin = -this.timer * 2.2;
            ctx.font = 'bold 20px Special Elite';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            for (let k = 0; k < 6; k++) {
                const a = spin + (k / 6) * Math.PI * 2;
                const hx = this.x + Math.cos(a) * ring;
                const hy = (this.y - 20) + Math.sin(a) * (ring * 0.55);
                ctx.fillStyle = '#74ff9d';
                ctx.shadowColor = '#3cff88';
                ctx.shadowBlur = 10;
                ctx.fillText('\u2665', hx, hy);
            }
            ctx.shadowBlur = 0;
            ctx.textBaseline = 'alphabetic';
        }
        if (this.miniboss) {
            const bw = 200, bx = this.x - bw / 2, by = this.y - this.height / 2 - 46;
            ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(bx - 3, by - 3, bw + 6, 20);
            ctx.fillStyle = '#3a1020'; ctx.fillRect(bx, by, bw, 14);
            ctx.fillStyle = '#ff5a7a'; ctx.fillRect(bx, by, bw * Math.max(0, this.hp / this.maxHp), 14);
            ctx.strokeStyle = '#e8d9b8'; ctx.lineWidth = 2; ctx.strokeRect(bx, by, bw, 14);
            ctx.fillStyle = '#fff66b'; ctx.font = '15px Special Elite'; ctx.textAlign = 'center';
            ctx.fillText(this.name, this.x, by - 8);
        }
        ctx.restore();
    }
}

class Pickup {
    constructor(x, y, kind, label, relic = null, powerup = null) {
        this.x = x;
        this.y = y;
        this.kind = kind;
        this.label = label;
        this.relic = relic;
        this.powerup = powerup;
        this.collected = false;
        this.timer = Math.random() * 10;
    }

    draw(ctx, era, assets = {}) {
        if (this.collected) return;
        this.timer += 0.035;
        const bob = Math.sin(this.timer) * 7;
        ctx.save();
        ctx.translate(this.x, this.y + bob);
        ctx.shadowColor = era.accent;
        ctx.shadowBlur = this.kind === 'relic' ? 22 : 12;
        let drew = false;
        if (this.kind === 'powerup') {
            drew = drawRasterIcon(ctx, assets.indicatorIcons, this.powerup?.indicatorCell ?? 0, -42, -42, 84, this.powerup?.icon || '?', this.powerup?.color || era.accent);
            if (!drew) {
                const cell = POWERUP_DECK.findIndex(entry => entry.id === this.powerup?.id);
                drew = drawSheetCell(ctx, assets.powerups, Math.max(0, cell) % 16, -42, -42, 84, 84);
            }
        } else {
            const indicatorCell = this.kind === 'key' ? 14 : this.kind === 'heart' ? 15 : null;
            if (indicatorCell !== null) drew = drawRasterIcon(ctx, assets.indicatorIcons, indicatorCell, -38, -38, 76, this.kind === 'key' ? 'K' : 'H', this.kind === 'key' ? '#d8c069' : '#ff4778');
            if (!drew) {
                const cell = this.kind === 'relic' ? 10 : PICKUP_CELLS[this.kind];
                drew = drawSheetCell(ctx, assets.breakables, cell ?? 8, -38, -38, 76, 76);
            }
        }
        if (!drew) {
            if (this.kind === 'key') {
                ctx.fillStyle = '#d8c069';
                ctx.fillRect(-26, -6, 52, 12);
                ctx.fillRect(10, -18, 12, 36);
                ctx.strokeStyle = '#d8c069';
                ctx.lineWidth = 7;
                ctx.beginPath();
                ctx.arc(-28, 0, 16, 0, Math.PI * 2);
                ctx.stroke();
            } else if (this.kind === 'heart') {
                ctx.fillStyle = '#7b0c24';
                ctx.beginPath();
                ctx.moveTo(0, 26);
                ctx.bezierCurveTo(-55, -10, -22, -48, 0, -18);
                ctx.bezierCurveTo(22, -48, 55, -10, 0, 26);
                ctx.fill();
            } else {
                ctx.fillStyle = this.powerup?.color || era.accent;
                ctx.fillRect(-30, -30, 60, 60);
                ctx.fillStyle = '#050505';
                ctx.fillRect(-20, -20, 40, 40);
                ctx.fillStyle = '#f3dfbd';
                ctx.font = '24px MedievalSharp';
                ctx.textAlign = 'center';
                ctx.fillText(this.powerup?.icon || 'R', 0, 9);
            }
        }
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#f4e8c9';
        ctx.font = '16px Special Elite';
        ctx.textAlign = 'center';
        ctx.fillText(this.label, 0, 58);
        ctx.restore();
    }
}

class HiddenTerrainBlock {
    constructor({ x, y, w, h, type, label, region, hp = 3, deckOffset = 0, targetX = x, targetY = y, passageLabel = 'secret passage', message = 'A secret opens.', passageStyle = null, passageCell = 13, passageDownOnly = false, serial = 0, eraIndex = 0, attune = null }) {
        this.x = x;
        this.y = y;
        this.w = w;
        this.h = h;
        this.type = type;
        this.label = label;
        this.region = region;
        this.maxHp = hp;
        this.hp = hp;
        this.deckOffset = deckOffset;
        this.targetX = targetX;
        this.targetY = targetY;
        this.passageLabel = passageLabel;
        this.message = message;
        this.passageStyle = passageStyle;
        this.passageCell = passageCell;
        this.passageDownOnly = passageDownOnly;
        this.serial = serial;
        this.eraIndex = eraIndex;
        this.attune = attune;
        this.broken = false;
        this.hurtTimer = 0;
        this.stretchTouched = false;
    }

    bounds() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }

    draw(ctx, era, assets = {}) {
        if (this.broken) return;
        this.hurtTimer = Math.max(0, this.hurtTimer - 0.035);
        // Metroid/Castlevania-style HIDDEN block: render as the SAME terrain as the surrounding rock, betrayed only by a
        // faint discoloration + a barely-there seam. No label, no bright outline, no idle cracks. Cracks + a flash appear
        // ONLY while it is being struck, so the player gets feedback that the segment is breaking.
        const terrainBase = REGION_TERRAIN_CELLS[this.region] ?? this.eraIndex;
        const terrainCell = (terrainBase + (era.visualIdentity?.terrainOffset || 0)) % 16; // match the rock run (no offset)
        ctx.save();
        const drew = drawTiledSheetCell(ctx, assets.terrain, terrainCell, this.x, this.y, this.w, this.h, 64);
        if (!drew) {
            ctx.fillStyle = this.region === 'crypt' ? '#1a111a' : this.region === 'sky' ? '#273145' : this.region === 'countryside' ? '#314025' : '#2b201a';
            ctx.fillRect(this.x, this.y, this.w, this.h);
        }
        // faint discoloration tell, keyed subtly to what lies within (very low alpha \u2014 a sharp eye, not a billboard).
        // EXCEPTION: 'falsebedrock' shows NO tell and NO seam at all \u2014 it is meant to be utterly indistinguishable from
        // the surrounding rock, so the shaft it caps is a total surprise until a swipe caves it in.
        if (this.type !== 'falsebedrock') {
            const tell = this.type === 'passage' ? 'rgba(150,200,230,0.09)' : this.type === 'lore' ? 'rgba(200,160,230,0.09)'
                : (this.type === 'powerup' || this.type === 'relic' || this.type === 'vault') ? 'rgba(232,210,140,0.10)' : 'rgba(15,12,18,0.13)';
            ctx.fillStyle = tell; ctx.fillRect(this.x, this.y, this.w, this.h);
            ctx.strokeStyle = 'rgba(0,0,0,0.16)'; ctx.lineWidth = 1; ctx.strokeRect(this.x + 0.5, this.y + 0.5, this.w - 1, this.h - 1);
        }
        if (this.attune) { // spell-locked: a very faint elemental shimmer, no text
            ctx.globalAlpha = 0.09 + 0.05 * Math.sin(Date.now() / 520 + this.serial);
            ctx.fillStyle = this.attune === 'scorch' ? '#ff7852' : '#74ff9d';
            ctx.fillRect(this.x, this.y, this.w, this.h); ctx.globalAlpha = 1;
        }
        if (this.hurtTimer > 0) { // struck: cracks grow with damage + a bright flash
            const dmg = Math.max(0, 1 - this.hp / this.maxHp);
            ctx.globalAlpha = 0.5 + 0.4 * Math.sin(Date.now() / 38);
            ctx.strokeStyle = this.attune === 'scorch' ? '#ff7852' : this.attune === 'resonant' ? '#74ff9d' : '#ffd9a0';
            ctx.lineWidth = 2; ctx.beginPath();
            const cracks = 2 + Math.floor(dmg * 4);
            for (let i = 0; i < cracks; i++) {
                const sx = this.x + 10 + ((i * 37 + this.serial * 19) % Math.max(20, this.w - 20)), sy = this.y + 6;
                ctx.moveTo(sx, sy); ctx.lineTo(sx + (i % 2 ? 16 : -16), sy + this.h * 0.5); ctx.lineTo(sx + (i % 2 ? -9 : 9), sy + this.h - 4);
            }
            ctx.stroke(); ctx.globalAlpha = 1;
        }
        ctx.restore();
    }
}

class Candle {
    constructor(x, y, dropType) {
        this.x = x;
        this.y = y;
        this.dropType = dropType;
        this.broken = false;
        this.timer = Math.random() * 100;
    }
    bounds() { return { x: this.x - 28, y: this.y - 80, w: 56, h: 92 }; }
    draw(ctx, era, assets = {}) {
        if (this.broken) return;
        this.timer += 0.08;
        ctx.save();
        ctx.translate(this.x, this.y);
        const drew = drawSheetCell(ctx, assets.breakables, 0, -38, -94, 76, 112);
        if (!drew) {
            ctx.fillStyle = '#c8b38c';
            ctx.fillRect(-10, -45, 20, 48);
            ctx.fillStyle = '#67452e';
            ctx.fillRect(-24, 2, 48, 12);
            ctx.fillStyle = Math.sin(this.timer) > 0 ? '#ffd16b' : '#ff8b39';
            ctx.beginPath();
            ctx.moveTo(0, -82);
            ctx.quadraticCurveTo(24, -55, 0, -42);
            ctx.quadraticCurveTo(-18, -56, 0, -82);
            ctx.fill();
            ctx.strokeStyle = era.accent;
            ctx.lineWidth = 2;
            ctx.strokeRect(-25, -82, 50, 97);
        }
        ctx.restore();
    }
}

class Gate {
    constructor(x, y, w, h, type, label, canOpen, consume = null, cell = 0) {
        this.x = x;
        this.y = y;
        this.w = w;
        this.h = h;
        this.type = type;
        this.label = label;
        this.canOpen = canOpen;
        this.consume = consume;
        this.cell = cell;
        this.open = false;
    }
    draw(ctx, era, assets = {}) {
        if (this.open) return;
        ctx.save();
        const drew = drawSheetCell(ctx, assets.doors, this.cell, this.x - 18, this.y, this.w + 36, this.h);
        if (!drew) {
            ctx.fillStyle = this.type === 'locked' ? 'rgba(52, 32, 16, 0.86)' : 'rgba(18, 12, 28, 0.86)';
            ctx.fillRect(this.x, this.y, this.w, this.h);
            ctx.strokeStyle = era.accent;
            ctx.lineWidth = 5;
            ctx.strokeRect(this.x, this.y, this.w, this.h);
            for (let y = this.y + 18; y < this.y + this.h; y += 38) {
                ctx.beginPath();
                ctx.moveTo(this.x, y);
                ctx.lineTo(this.x + this.w, y + 12);
                ctx.stroke();
            }
        }
        ctx.fillStyle = '#f3dfbd';
        ctx.font = '16px Special Elite';
        ctx.textAlign = 'center';
        ctx.fillText(this.label, this.x + this.w / 2, this.y - 14);
        ctx.restore();
    }
}

class FloorPassage {
    constructor(x, y, targetX, targetY, label, message, cell = 12, canUse = () => true, lockedMessage = 'This passage is presently too smug to open.') {
        this.x = x;
        this.y = y;
        this.targetX = targetX;
        this.targetY = targetY;
        this.label = label;
        this.message = message;
        this.cell = cell;
        this.canUse = canUse;
        this.lockedMessage = lockedMessage;
        this.radius = 104;
    }
    draw(ctx, era, assets = {}) {
        const t = Date.now() / 420;
        ctx.save();
        ctx.translate(this.x, this.y);
        if (this.style === 'skygate') {
            // ASCENDING CLOUD-GATE: a colour-cycling mouth ringed by a weird, wobbling, LAYERED border. Reuses the door
            // sprite but is unmistakably otherworldly — the one improper way UP into the hidden false exo-height.
            const tc = Date.now() / 1000, hue = (tc * 90) % 360;
            for (let L = 5; L >= 1; L--) {                                  // nested wobbling rings, each a phase-shifted cycling hue
                ctx.save(); ctx.rotate(Math.sin(tc * 0.8 + L) * 0.04 * L);
                const e = L * 8;
                ctx.strokeStyle = `hsla(${(hue + L * 45) % 360}, 90%, ${52 + Math.sin(tc * 2 + L) * 18}%, ${0.52 - L * 0.06})`;
                ctx.lineWidth = 3; ctx.strokeRect(-54 - e, -72 - e, 108 + e * 2, 128 + e * 2);
                ctx.restore();
            }
            ctx.shadowColor = `hsl(${hue}, 95%, 65%)`; ctx.shadowBlur = 22 + Math.sin(tc * 3) * 8;
            const drew = drawSheetCell(ctx, assets.doors, this.cell, -54, -72, 108, 128);
            if (!drew) { ctx.fillStyle = `hsla(${hue}, 70%, 30%, 0.88)`; ctx.fillRect(-48, -64, 96, 112); }
            ctx.globalCompositeOperation = 'overlay';                       // cycling wash over the gateway mouth
            ctx.fillStyle = `hsla(${(hue + 60) % 360}, 95%, 60%, 0.35)`; ctx.fillRect(-50, -66, 100, 116);
            ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = 0;
            ctx.fillStyle = '#ffffff'; ctx.font = '16px Special Elite'; ctx.textAlign = 'center';
            ctx.fillText('↑', 0, -86 + Math.sin(t) * 4);
            ctx.fillText(this.label, 0, 78);
            ctx.fillStyle = '#e7ddff'; ctx.font = '13px Special Elite';
            ctx.fillText('W or ↑ to ascend', 0, 98);
        } else if (this.style === 'expel') {
            // PILLOW EXPULSION CHUTE: a puffy quilted cushion that visibly puffs the cat DOWNWARD — a one-way fall out of
            // the false height to somewhere far below. Wholly procedural (no sheet), unmistakably a soft ejector.
            const tc = Date.now() / 1000;
            ctx.shadowColor = 'rgba(255,200,232,0.85)'; ctx.shadowBlur = 18;
            ctx.fillStyle = '#ffe9f6';
            ctx.beginPath(); ctx.ellipse(0, -22, 62, 50, 0, 0, Math.PI * 2); ctx.fill();
            for (const c of [[-50, -54], [50, -54], [-50, 12], [50, 12]]) { ctx.beginPath(); ctx.arc(c[0], c[1], 18, 0, Math.PI * 2); ctx.fill(); }
            const grd = ctx.createRadialGradient(0, -28, 6, 0, -22, 66);
            grd.addColorStop(0, 'rgba(255,255,255,0.9)'); grd.addColorStop(1, 'rgba(233,150,212,0.0)');
            ctx.fillStyle = grd; ctx.beginPath(); ctx.ellipse(0, -22, 62, 50, 0, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = 'rgba(190,110,168,0.5)'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(-40, -44); ctx.lineTo(40, 2); ctx.moveTo(40, -44); ctx.lineTo(-40, 2); ctx.stroke();
            ctx.strokeStyle = 'rgba(255,170,222,0.85)'; ctx.lineWidth = 3;
            for (let k = 0; k < 3; k++) { const yy = 34 + ((tc * 140 + k * 22) % 48); ctx.beginPath(); ctx.moveTo(-18, yy); ctx.lineTo(0, yy + 13); ctx.lineTo(18, yy); ctx.stroke(); }
            ctx.shadowBlur = 0; ctx.fillStyle = '#fff0f8'; ctx.font = '15px Special Elite'; ctx.textAlign = 'center';
            ctx.fillText('↓ EXPEL ↓', 0, -18);
            ctx.fillText(this.label, 0, 84);
            ctx.fillStyle = '#f3c8e4'; ctx.font = '13px Special Elite';
            ctx.fillText('W/S to drop out', 0, 102);
        } else {
            ctx.shadowColor = era.accent;
            ctx.shadowBlur = 16 + Math.sin(t) * 5;
            ctx.globalAlpha = 0.95;
            const drew = drawSheetCell(ctx, assets.doors, this.cell, -54, -72, 108, 128);
            if (!drew) {
                ctx.fillStyle = 'rgba(20, 13, 8, 0.88)';
                ctx.strokeStyle = era.accent;
                ctx.lineWidth = 4;
                ctx.fillRect(-48, -64, 96, 112);
                ctx.strokeRect(-48, -64, 96, 112);
                ctx.beginPath();
                ctx.moveTo(-34, -28);
                ctx.lineTo(34, -28);
                ctx.moveTo(-34, 8);
                ctx.lineTo(34, 8);
                ctx.stroke();
            }
            ctx.shadowBlur = 0;
            ctx.fillStyle = '#f3dfbd';
            ctx.font = '16px Special Elite';
            ctx.textAlign = 'center';
            ctx.fillText(this.downOnly ? '↓' : '↕', 0, -82 + Math.sin(t) * 4);
            ctx.fillText(this.label, 0, 70);
            ctx.fillStyle = '#bca989';
            ctx.font = '13px Special Elite';
            ctx.fillText(this.downOnly ? 'S or ↓' : 'W/S or ↑/↓', 0, 90);
        }
        ctx.restore();
    }
}

class Level {
    constructor() { this.platforms = []; this.configureForEra(0); }
    configureForEra(eraIndex, seed = hashSeed(`level:${eraIndex}:stable`)) {
        const shift = eraIndex * 12;
        // RANDOMIZATION PACKAGE (part 2): a per-run rotation of the strata/biome TINTS, so platform colouring down the
        // deeps + across the heights + through both exotic realms differs each playthrough, not just per era.
        const biomeRot = (seed >>> 5) % 8;
        const rotDeck = (deck) => deck && deck.length ? deck.map((_, i) => deck[(i + biomeRot) % deck.length]) : deck;
        const jitter = (salt, amount) => Math.round(seededRange(seed, salt, -amount, amount));
        const widthJitter = (salt, amount) => Math.round(seededRange(seed, salt, -amount, amount));
        // Seeded structural phases: which rooms become climb-shafts and which carry each platform tier shifts every
        // run, so the skeleton itself (not just the jitter on it) is never laid out the same way twice.
        const sp = (salt, mod) => Math.floor(seededRange(seed, `phase:${salt}`, 0, mod - 0.0001));
        const shaftPeriod = 5 + Math.floor(seededRange(seed, 'shaftPeriod', 0, 2.99)); // 5-7 rooms between shafts
        const shaftPhase = sp('shaft', shaftPeriod);
        const pA = sp('pa', 3), pB = sp('pb', 4), pRoof = sp('proof', 6), pTower = sp('ptower', 8), pSky = sp('psky', 10), pCellar = sp('pcellar', 7), pCrypt = sp('pcrypt', 9);
        const eA = sp('ea', 5), eB = sp('eb', 7), eRoof = sp('eroof', 11);
        const roadShaftPhase = sp('roadshaft', 5);
        const isRoadShaft = (screen) => (screen + roadShaftPhase) % 5 === 0; // climb-shaft screens on the road
        this.platforms = [];
        for (let room = 0; room < MANOR_ROOM_COUNT; room++) {
            const x = room * ROOM_WIDTH;
            const gapBase = room % 12 === 5 ? 150 : room % 12 === 9 ? 220 : 80;
            const gap = Math.max(56, gapBase + jitter(`manor:${room}:gap`, 52));
            const mainW = Math.max(520, ROOM_WIDTH - gap);
            const floorY = FLOOR_Y + (room % 4 === 0 ? 0 : 18) + jitter(`manor:${room}:floorY`, room < 8 ? 8 : 20);
            const isShaft = (room + shaftPhase) % shaftPeriod === 0; // seeded climb-shaft cadence
            if (isShaft) {
                // Split the main floor to open a central shaft mouth aligned with the ledge column.
                this.platforms.push({ x, y: floorY, w: 340, h: 200, region: 'manor' });
                this.platforms.push({ x: x + 460, y: floorY, w: 340, h: 200, region: 'manor' });
                // Zig-zag wall ledges spanning the WHOLE vertical column (high sky -> deep crypt). Sides still
                // broadly alternate so the climb stays possible, but the vertical gap, horizontal inset, and width
                // are all seeded-variable (and most irregular up in the heights), so no era shows a clean staircase.
                let sy = -4500, li = 0;
                while (sy <= DEEP_FLOOR_Y - 200) {
                    const reg = sy < -1600 ? 'sky' : sy < -300 ? 'rooftop' : sy < 1000 ? 'manor' : sy < 1640 ? 'cellar' : 'crypt';
                    const highUp = sy < -300; // heights get wider scatter
                    const side = li % 2 === 0 ? x + 140 : x + 460;
                    const lx = side + Math.round(seededRange(seed, `shaft:${room}:${li}:x`, highUp ? -150 : -70, highUp ? 150 : 70));
                    const lw = Math.max(150, 200 + Math.round(seededRange(seed, `shaft:${room}:${li}:w`, highUp ? -60 : -30, highUp ? 90 : 60)));
                    // occasional wide rest-ledge so the irregular climb still has footing
                    const rest = seededRange(seed, `shaft:${room}:${li}:rest`, 0, 1) > 0.86;
                    this.platforms.push({ x: lx, y: sy, w: rest ? lw + 160 : lw, h: 34, region: reg, shaft: true });
                    sy += 168 + Math.round(seededRange(seed, `shaft:${room}:${li}:gap`, -34, highUp ? 118 : 64));
                    li++;
                }
            } else {
                this.platforms.push({ x, y: floorY, w: mainW, h: 200, region: 'manor' });
            }
            if ((room + pA) % 3 === 0) this.platforms.push({ x: x + 120 + jitter(`manor:${room}:a:x`, 46), y: 650 - shift + (room % 5) * 16 + jitter(`manor:${room}:a:y`, 32), w: Math.max(260, 360 + widthJitter(`manor:${room}:a:w`, 60)), h: 42, region: 'manor' });
            if ((room + pB) % 4 === 0) this.platforms.push({ x: x + 250 + jitter(`manor:${room}:b:x`, 52), y: 510 + (room % 6) * 22 + jitter(`manor:${room}:b:y`, 34), w: Math.max(250, 330 + widthJitter(`manor:${room}:b:w`, 54)), h: 42, region: 'manor' });
            if ((room + pRoof) % 6 === 0) this.platforms.push({ x: x + 110 + jitter(`manor:${room}:roof:x`, 54), y: 320 + shift + jitter(`manor:${room}:roof:y`, 38), w: Math.max(280, 390 + widthJitter(`manor:${room}:roof:w`, 70)), h: 42, region: 'rooftop' });
            if ((room + pTower) % 8 === 0) this.platforms.push({ x: x + 200 + jitter(`manor:${room}:tower:x`, 58), y: -80 - (room % 5) * 120 + jitter(`manor:${room}:tower:y`, 54), w: Math.max(290, 410 + widthJitter(`manor:${room}:tower:w`, 70)), h: 38, region: 'rooftop' });
            if ((room + pSky) % 10 === 0) this.platforms.push({ x: x + 130 + jitter(`manor:${room}:sky:x`, 64), y: -1180 - (room % 7) * 130 + jitter(`manor:${room}:sky:y`, 58), w: Math.max(320, 450 + widthJitter(`manor:${room}:sky:w`, 84)), h: 38, region: 'sky' });
            if ((room + pCellar) % 7 === 0) this.platforms.push({ x: x + 80 + jitter(`manor:${room}:cellar:x`, 50), y: 1260 + (room % 3) * 170 + jitter(`manor:${room}:cellar:y`, 44), w: Math.max(300, 430 + widthJitter(`manor:${room}:cellar:w`, 74)), h: 46, region: 'cellar' });
            if ((room + pCrypt) % 9 === 0) this.platforms.push({ x: x + 180 + jitter(`manor:${room}:crypt:x`, 58), y: 2140 + (room % 4) * 180 + jitter(`manor:${room}:crypt:y`, 48), w: Math.max(360, 520 + widthJitter(`manor:${room}:crypt:w`, 88)), h: 46, region: 'crypt' });
        }
        for (let screen = 0; screen < EXTERIOR_SCREEN_COUNT; screen++) {
            const x = MANOR_INTERIOR_WIDTH + screen * ROOM_WIDTH;
            const region = screen < 14 ? 'exterior' : screen < 40 ? 'town' : 'countryside';
            const groundY = 920 + Math.sin((screen + eraIndex) * 0.7) * 34 + jitter(`exterior:${screen}:groundY`, 24);
            if (isRoadShaft(screen)) {
                // leave a descent gap mid-screen (a mouth into the road-deeps); the shaft ledges below/around let you climb back
                this.platforms.push({ x, y: groundY, w: 300, h: 210, region });
                this.platforms.push({ x: x + 560, y: groundY, w: ROOM_WIDTH + 12 - 560, h: 210, region });
            } else {
                this.platforms.push({ x, y: groundY, w: ROOM_WIDTH + 12, h: 210, region });
            }
            if ((screen + eA) % 5 === 0) this.platforms.push({ x: x + 130 + jitter(`exterior:${screen}:a:x`, 70), y: 680 + (screen % 3) * 48 + jitter(`exterior:${screen}:a:y`, 36), w: Math.max(240, 330 + widthJitter(`exterior:${screen}:a:w`, 70)), h: 42, region });
            if ((screen + eB) % 7 === 0) this.platforms.push({ x: x + 360 + jitter(`exterior:${screen}:b:x`, 78), y: 470 + (screen % 4) * 56 + jitter(`exterior:${screen}:b:y`, 42), w: Math.max(230, 310 + widthJitter(`exterior:${screen}:b:w`, 68)), h: 42, region });
            if ((screen + eRoof) % 11 === 0) this.platforms.push({ x: x + 180 + jitter(`exterior:${screen}:roof:x`, 82), y: 250 + jitter(`exterior:${screen}:roof:y`, 52), w: Math.max(330, 460 + widthJitter(`exterior:${screen}:roof:w`, 92)), h: 42, region: 'rooftop' });
        }
        this.platforms.push(
            // Hand-authored setpieces and service passages on top of the generated massive estate.
            // (Bedrock is generated separately below as a richly varied, undulating surface.)
            { x: 720, y: 650 - shift, w: 400, h: 42, region: 'manor' },
            { x: 1320, y: 535, w: 360, h: 42, region: 'manor' },
            { x: 1800, y: 360 + shift, w: 450, h: 42, region: 'rooftop' },
            { x: 2320, y: 810, w: 420, h: 42, region: 'manor' },
            { x: 2920, y: 665, w: 520, h: 42, region: 'manor' },
            { x: 3340, y: 380, w: 430, h: 42, region: 'rooftop' },
            { x: 3980, y: 560, w: 470, h: 42, region: 'manor' },
            { x: 4660, y: 780, w: 420, h: 42, region: 'manor' },
            { x: 5100, y: 640, w: 450, h: 42, region: 'manor' },
            { x: 5320, y: 370, w: 430, h: 42, region: 'rooftop' },

            // Strange service passages: dumbwaiters, laundry chutes, priest-holes, and basket hoists.
            { x: 1160, y: 900, w: 112, h: 22, region: 'manor' },
            { x: 1410, y: 1248, w: 138, h: 34, region: 'cellar' },
            { x: 3120, y: 900, w: 128, h: 22, region: 'manor' },
            { x: 2350, y: 1702, w: 148, h: 34, region: 'crypt' },
            { x: 4320, y: 550, w: 136, h: 28, region: 'manor' },
            { x: 1690, y: -1008, w: 150, h: 34, region: 'sky' },
            { x: 5588, y: 900, w: 126, h: 22, region: 'manor' },
            { x: 5070, y: 2310, w: 156, h: 34, region: 'crypt' },

            // House Service score-gated shortcuts.
            { x: 6270, y: 900, w: 120, h: 24, region: 'manor' },
            { x: 3980, y: 520, w: 150, h: 28, region: 'manor' },
            { x: 3488, y: -1410, w: 160, h: 34, region: 'sky' },
            { x: 2200, y: 210, w: 150, h: 34, region: 'rooftop' },

            // Rooftop, tower, and sky chapel route.
            { x: 2220, y: 135, w: 340, h: 38, region: 'rooftop' },
            { x: 1640, y: 20, w: 310, h: 38, region: 'rooftop' },
            { x: 1120, y: 85, w: 330, h: 38, region: 'rooftop' },
            { x: 520, y: 190, w: 340, h: 38, region: 'rooftop' },
            { x: 980, y: -120, w: 330, h: 38, region: 'rooftop' },
            { x: 1440, y: -420, w: 350, h: 38, region: 'sky' },
            { x: 760, y: -640, w: 420, h: 38, region: 'sky' },
            { x: 1320, y: -900, w: 410, h: 38, region: 'sky' },
            { x: 1840, y: -1130, w: 380, h: 38, region: 'sky' },
            { x: 2480, y: -1320, w: 460, h: 38, region: 'sky' },
            { x: 3260, y: -1510, w: 560, h: 38, region: 'sky' },
            { x: 3920, y: -1280, w: 440, h: 38, region: 'sky' },
            { x: 4520, y: -1010, w: 420, h: 38, region: 'sky' },
            { x: 5060, y: -700, w: 420, h: 38, region: 'sky' },

            // Exterior estate yards, cellars, crypt shelves, and deep roots.
            { x: 1120, y: 1110, w: 300, h: 46, region: 'cellar' },
            { x: 760, y: 1050, w: 260, h: 46, region: 'cellar' },
            { x: 1080, y: 1260, w: 390, h: 46, region: 'cellar' },
            { x: 1660, y: 1500, w: 500, h: 46, region: 'cellar' },
            { x: 2200, y: 1715, w: 470, h: 46, region: 'crypt' },
            { x: 2800, y: 1940, w: 430, h: 46, region: 'crypt' },
            { x: 3440, y: 2160, w: 560, h: 46, region: 'crypt' },
            { x: 4660, y: 2380, w: 620, h: 46, region: 'crypt' },
            { x: 5180, y: 2260, w: 520, h: 46, region: 'crypt' },
            { x: 5660, y: 2500, w: 540, h: 46, region: 'crypt' },
            { x: 5800, y: 2140, w: 420, h: 46, region: 'crypt' },
            { x: 3960, y: 1760, w: 440, h: 46, region: 'cellar' },
            { x: 4550, y: 1480, w: 430, h: 46, region: 'cellar' },
            { x: 5080, y: 1210, w: 380, h: 46, region: 'cellar' }
        );

        // --- BEDROCK: a richly varied walkable floor, as undulating as the central band, not one flat slab. ---
        // A deep catch-all normally guarantees no fall is fatal; the surface slabs on top give the variation. But a
        // RARE bottomless precipice (seeded per run) punches a true hole through both, so falling there drops you
        // clean off the world. Often there are none; occasionally one; rarely two.
        const precipices = [];
        const precipRoll = seededRange(seed, 'precip:roll', 0, 1);
        const gapCount = precipRoll > 0.92 ? 2 : precipRoll > 0.62 ? 1 : 0;
        for (let p = 0; p < gapCount; p++) {
            const gx = seededRange(seed, `precip:x:${p}`, 6000, MANOR_INTERIOR_WIDTH - 6000);
            const gw = seededRange(seed, `precip:w:${p}`, 360, 540);
            precipices.push({ x0: gx - gw / 2, x1: gx + gw / 2 });
        }
        const inGap = (x0, x1) => precipices.some(g => x1 > g.x0 && x0 < g.x1);
        // Catch-all built as segments that skip the precipice ranges.
        let segStart = -40;
        const sorted = precipices.slice().sort((a, b) => a.x0 - b.x0);
        for (const g of sorted) {
            if (g.x0 > segStart) this.platforms.push({ x: segStart, y: DEEP_FLOOR_Y + 440, w: g.x0 - segStart, h: 700, region: 'crypt', bedrock: true });
            segStart = g.x1;
        }
        this.platforms.push({ x: segStart, y: DEEP_FLOOR_Y + 440, w: (MANOR_INTERIOR_WIDTH + 40) - segStart, h: 700, region: 'crypt', bedrock: true });
        for (let room = 0; room < MANOR_ROOM_COUNT; room++) {
            const bx = room * ROOM_WIDTH;
            // long swell + a second harmonic + per-room seeded jitter => an irregular rolling floor, different each era
            const swell = Math.sin((room + eraIndex * 1.7) * 0.5) * 90 + Math.sin((room + eraIndex) * 1.27) * 38;
            const featureRoll = seededRange(seed, `bed:${room}:feat`, 0, 1);
            let bedY = DEEP_FLOOR_Y + 30 + swell + jitter(`bed:${room}:y`, 72);
            let h = 360;
            if (featureRoll > 0.80) { bedY -= 150 + jitter(`bed:${room}:mound`, 70); h = 560; }      // raised outcrop / mound
            else if (featureRoll < 0.18) { bedY += 108 + jitter(`bed:${room}:basin`, 50); }            // sunken basin
            if (inGap(bx - 26, bx + ROOM_WIDTH + 26)) continue; // leave the precipice open to the Below
            // slabs overlap their neighbours so the rolling steps never open a fall-through
            this.platforms.push({ x: bx - 26, y: Math.round(bedY), w: ROOM_WIDTH + 52, h, region: 'crypt', bedrock: true });
        }

        // --- HEIGHTS de-regularization: break the staircase grid in the sky/rooftop bands with seeded, per-era
        // jitter so no two eras (and no stretch of one era) read as a clean repeating diagonal. Shaft ledges are
        // already irregular (above) and skipped; bounds stay within stretch+jump (and Moth Veil) reach. ---
        for (let i = 0; i < this.platforms.length; i++) {
            const p = this.platforms[i];
            if (p.shaft || p.bedrock) continue;
            if ((p.region === 'sky' || p.region === 'rooftop') && p.y < -240) {
                p.x += Math.round(seededRange(seed, `heightJit:${i}:x`, -150, 150));
                p.y += Math.round(seededRange(seed, `heightJit:${i}:y`, -78, 78));
                p.w = Math.max(170, p.w + Math.round(seededRange(seed, `heightJit:${i}:w`, -90, 120)));
            }
        }

        // --- DEEP BIOMES: the lower world is layered into three stacked regions, each with its own per-era terrain
        // biome, so descending crosses distinct "levels" (and they are wholly different from one era to the next). ---
        const biomeCells = rotDeck(DEEP_BIOME_DECK[eraIndex] || DEEP_BIOME_DECK[0]);
        const deepBand = (y) => y < 2200 ? 0 : y < 3400 ? 1 : 2; // upper / mid / lower deep
        for (const p of this.platforms) {
            if (p.bedrock) { p.biome = biomeCells[2]; continue; }
            if ((p.region === 'crypt' || p.region === 'cellar') && p.y > 1640) p.biome = biomeCells[deepBand(p.y)];
        }
        // Extra deep chambers so the deeps are an extensive level to traverse, not an empty drop: seeded ledges and
        // landings strung through all three bands across the whole width, tagged with the band's biome.
        const chamberCount = 120 + Math.floor(seededRange(seed, 'deepChambers', 0, 60));
        for (let c = 0; c < chamberCount; c++) {
            const cx = Math.round(seededRange(seed, `dch:${c}:x`, 400, MANOR_INTERIOR_WIDTH - 900));
            const cy = Math.round(seededRange(seed, `dch:${c}:y`, 1780, DEEP_FLOOR_Y - 220));
            const cw = Math.round(seededRange(seed, `dch:${c}:w`, 150, 430));
            this.platforms.push({ x: cx, y: cy, w: cw, h: 34, region: 'crypt', biome: biomeCells[deepBand(cy)], deep: true });
        }
        // A few broad set-piece "halls" anchor each deep band as landmark rooms (den-guardian arenas).
        for (let b = 0; b < 3; b++) {
            const hallY = [1980, 3000, DEEP_FLOOR_Y - 360][b];
            for (let h = 0; h < 3; h++) {
                const hx = Math.round(seededRange(seed, `hall:${b}:${h}:x`, 1500, MANOR_INTERIOR_WIDTH - 2200));
                this.platforms.push({ x: hx, y: hallY + Math.round(seededRange(seed, `hall:${b}:${h}:y`, -60, 60)), w: Math.round(seededRange(seed, `hall:${b}:${h}:w`, 620, 1080)), h: 40, region: 'crypt', biome: biomeCells[b], deep: true, hall: true });
            }
        }

        // --- HEIGHT BIOMES: the climb crosses three ascending layers (eaves -> spires -> high firmament), each with
        // its own per-era terrain biome, mirroring the deeps so going UP is as rich and distinct as going DOWN. ---
        const heightCells = rotDeck(HEIGHT_BIOME_DECK[eraIndex] || HEIGHT_BIOME_DECK[0]);
        const heightBand = (y) => y > -1400 ? 0 : y > -2800 ? 1 : 2; // eaves / spires / firmament
        for (const p of this.platforms) {
            if (p.shaft || p.bedrock || p.deep) continue;
            if ((p.region === 'sky' || p.region === 'rooftop') && p.y < -300) p.biome = heightCells[heightBand(p.y)];
        }
        const skyChamberCount = 96 + Math.floor(seededRange(seed, 'skyChambers', 0, 54));
        for (let c = 0; c < skyChamberCount; c++) {
            const cx = Math.round(seededRange(seed, `sch:${c}:x`, 400, MANOR_INTERIOR_WIDTH - 900));
            const cy = Math.round(seededRange(seed, `sch:${c}:y`, HEIGHT_CEIL, -360));
            const cw = Math.round(seededRange(seed, `sch:${c}:w`, 150, 420));
            this.platforms.push({ x: cx, y: cy, w: cw, h: 32, region: cy < -1600 ? 'sky' : 'rooftop', biome: heightCells[heightBand(cy)], height: true });
        }
        // Broad "aerie" set-pieces anchor each height band as landmark roosts (the great winged minibosses circle here).
        for (let b = 0; b < 3; b++) {
            const aerieY = [-980, -2100, -3600][b];
            for (let h = 0; h < 3; h++) {
                const ax = Math.round(seededRange(seed, `aerie:${b}:${h}:x`, 1500, MANOR_INTERIOR_WIDTH - 2200));
                this.platforms.push({ x: ax, y: aerieY + Math.round(seededRange(seed, `aerie:${b}:${h}:y`, -70, 70)), w: Math.round(seededRange(seed, `aerie:${b}:${h}:w`, 600, 1040)), h: 38, region: aerieY < -1600 ? 'sky' : 'rooftop', biome: heightCells[b], height: true, aerie: true });
            }
        }

        // --- DISJOINT VAULTS, above AND below: sealed pockets marooned off the main climb, walled by smashable
        // brick. You break IN with the up-swipe (firmament vaults) or the down-swipe floor-bomb (lava-deep vaults),
        // then thread a hidden FF-style crawl corridor \u2014 a low tunnel that zig-zags in height \u2014 to the reward.
        // Game.spawnDisjointVaults seals the mouths and stocks the prizes from this.disjointVaults. ---
        this.disjointVaults = [];
        const buildVault = (kind, cx, cy, biome) => {
            const region = kind === 'upper' ? 'sky' : 'crypt';
            const dir = cx > MANOR_INTERIOR_WIDTH / 2 ? -1 : 1;
            // The reward ledge, tucked at the far end of the corridor.
            this.platforms.push({ x: cx - 150, y: cy, w: 300, h: 30, region, biome, disjoint: true, vault: true });
            // Hidden zig-zag crawl corridor: paired floor + low ceiling segments (a ~120px crawl gap) stepping toward
            // the mouth, each segment offset in height so it snakes rather than running straight.
            let tx = cx + dir * 150, ty = cy;
            for (let s = 0; s < 3; s++) {
                const segW = 240;
                const fx = dir > 0 ? tx : tx - segW;
                this.platforms.push({ x: fx, y: ty + 28, w: segW, h: 26, region, biome, disjoint: true, crawl: true });       // floor
                this.platforms.push({ x: fx, y: ty - 96, w: segW, h: 26, region, biome, disjoint: true, crawl: true });       // low ceiling
                tx += dir * segW; ty += (s % 2 === 0 ? 1 : -1) * 84; // zig-zag step
            }
            // The mouth is where the corridor meets open space; the seal brick goes here (placed by the Game).
            this.disjointVaults.push({ kind, x: cx, y: cy, mouthX: dir > 0 ? tx - 120 : tx + 120, mouthY: ty + 14, biome });
        };
        // Upper firmament vaults (smash UP to crack the ceiling brick, then crawl the corridor).
        const upperCount = 2 + Math.floor(seededRange(seed, 'vaultU', 0, 2.99)); // 2-4
        for (let d = 0; d < upperCount; d++) {
            buildVault('upper', Math.round(seededRange(seed, `vu:${d}:x`, 2200, MANOR_INTERIOR_WIDTH - 2600)), Math.round(seededRange(seed, `vu:${d}:y`, HEIGHT_CEIL + 120, -2600)), heightCells[2]);
        }
        // Lower lava-deep vaults (smash DOWN through the floor brick, drop in, crawl to the prize amid the molten dark).
        const lowerCount = 2 + Math.floor(seededRange(seed, 'vaultL', 0, 2.99)); // 2-4
        for (let d = 0; d < lowerCount; d++) {
            buildVault('lower', Math.round(seededRange(seed, `vl:${d}:x`, 2200, MANOR_INTERIOR_WIDTH - 2600)), Math.round(seededRange(seed, `vl:${d}:y`, 2600, DEEP_FLOOR_Y - 160)), biomeCells[2]);
        }
        // Keep a flat list of anchor points for any legacy reference.
        this.disjointSpaces = this.disjointVaults.map(v => ({ x: v.x, y: v.y, kind: v.kind }));

        // === ROAD VERTICAL WORLD ===========================================================================
        // The right-hand road is no longer a single flat lane: it gets its OWN deeps (especially rich and
        // Metroid-like) and heights, distinct in biome from the manor, with climb-shafts at every shaft screen so
        // the familiar can always get back up onto the road, plus its own sealed vaults.
        const roadStart = MANOR_INTERIOR_WIDTH, roadW = WORLD_WIDTH - MANOR_INTERIOR_WIDTH;
        const roadDeepCells = DEEP_BIOME_DECK[(eraIndex + 2) % 4];
        const roadHeightCells = HEIGHT_BIOME_DECK[(eraIndex + 2) % 4];
        // Climb-shafts: full-column ledges at every shaft screen (descend into the deeps AND climb back to the road).
        for (let s = 0; s < EXTERIOR_SCREEN_COUNT; s++) {
            if (!isRoadShaft(s)) continue;
            const sx = roadStart + s * ROOM_WIDTH + 250;
            let li = 0;
            for (let sy = -4200; sy <= DEEP_FLOOR_Y - 200;) {
                const reg = sy < -1600 ? 'sky' : sy < -300 ? 'rooftop' : sy < 1000 ? 'exterior' : sy < 1640 ? 'cellar' : 'crypt';
                const side = li % 2 === 0 ? sx : sx + 300;
                const biome = sy < -300 ? roadHeightCells[sy < -2800 ? 2 : sy < -1400 ? 1 : 0] : sy > 1640 ? roadDeepCells[sy < 2200 ? 0 : sy < 3400 ? 1 : 2] : undefined;
                this.platforms.push({ x: side + jitter(`rshaft:${s}:${li}:x`, 60), y: sy, w: 200 + widthJitter(`rshaft:${s}:${li}:w`, 70), h: 32, region: reg, shaft: true, road: true, biome });
                sy += 168 + Math.round(seededRange(seed, `rshaft:${s}:${li}:gap`, -30, 90));
                li++;
            }
        }
        // Road bedrock: a catch-all (segmented around 0-2 rare bottomless precipices) + an undulating walkable surface.
        const roadPrecip = [];
        const rpRoll = seededRange(seed, 'roadPrecip:roll', 0, 1);
        const roadGaps = rpRoll > 0.9 ? 2 : rpRoll > 0.55 ? 1 : 0;
        for (let p = 0; p < roadGaps; p++) {
            const gx = roadStart + seededRange(seed, `rprecip:${p}:x`, 6000, roadW - 6000);
            const gw = seededRange(seed, `rprecip:${p}:w`, 360, 560);
            roadPrecip.push({ x0: gx - gw / 2, x1: gx + gw / 2 });
        }
        const inRoadGap = (a, b) => roadPrecip.some(g => b > g.x0 && a < g.x1);
        let segX = roadStart - 20;
        for (const g of roadPrecip.slice().sort((a, b) => a.x0 - b.x0)) {
            if (g.x0 > segX) this.platforms.push({ x: segX, y: DEEP_FLOOR_Y + 440, w: g.x0 - segX, h: 700, region: 'crypt', bedrock: true, road: true });
            segX = g.x1;
        }
        this.platforms.push({ x: segX, y: DEEP_FLOOR_Y + 440, w: (WORLD_WIDTH + 40) - segX, h: 700, region: 'crypt', bedrock: true, road: true });
        for (let s = 0; s < EXTERIOR_SCREEN_COUNT; s++) {
            const bx = roadStart + s * ROOM_WIDTH;
            const swell = Math.sin((s + eraIndex * 1.4) * 0.5) * 86 + Math.sin((s + eraIndex) * 1.2) * 36;
            let bedY = DEEP_FLOOR_Y + 30 + swell + jitter(`rbed:${s}:y`, 70);
            let h = 360; const fr = seededRange(seed, `rbed:${s}:f`, 0, 1);
            if (fr > 0.8) { bedY -= 150 + jitter(`rbed:${s}:m`, 64); h = 560; } else if (fr < 0.18) bedY += 110 + jitter(`rbed:${s}:b`, 48);
            if (inRoadGap(bx - 24, bx + ROOM_WIDTH + 24)) continue; // leave the road precipice open to the void
            this.platforms.push({ x: bx - 24, y: Math.round(bedY), w: ROOM_WIDTH + 48, h, region: 'crypt', bedrock: true, road: true });
        }
        // Road deeps \u2014 EXTRA dense chambers + interconnecting ledges (Metroid-rich) + broad halls, across all bands.
        const roadDeepBand = (y) => y < 2200 ? 0 : y < 3400 ? 1 : 2;
        const roadChambers = 360 + Math.floor(seededRange(seed, 'roadDeepCh', 0, 140)); // far denser than the manor
        for (let c = 0; c < roadChambers; c++) {
            const cx = Math.round(roadStart + seededRange(seed, `rdc:${c}:x`, 300, roadW - 900));
            const cy = Math.round(seededRange(seed, `rdc:${c}:y`, 1780, DEEP_FLOOR_Y - 200));
            this.platforms.push({ x: cx, y: cy, w: Math.round(seededRange(seed, `rdc:${c}:w`, 140, 420)), h: 32, region: 'crypt', biome: roadDeepCells[roadDeepBand(cy)], deep: true, road: true });
        }
        for (let b = 0; b < 3; b++) for (let hh = 0; hh < 4; hh++) {
            const hy = [1980, 3000, DEEP_FLOOR_Y - 360][b];
            this.platforms.push({ x: Math.round(roadStart + seededRange(seed, `rhall:${b}:${hh}:x`, 1200, roadW - 2200)), y: hy + Math.round(seededRange(seed, `rhall:${b}:${hh}:y`, -60, 60)), w: Math.round(seededRange(seed, `rhall:${b}:${hh}:w`, 640, 1120)), h: 40, region: 'crypt', biome: roadDeepCells[b], deep: true, road: true, hall: true });
        }
        // Road heights \u2014 ascending chambers + aeries above the road, distinct biome from the manor.
        const roadHeightBand = (y) => y > -1400 ? 0 : y > -2800 ? 1 : 2;
        const roadSky = 240 + Math.floor(seededRange(seed, 'roadSkyCh', 0, 110));
        for (let c = 0; c < roadSky; c++) {
            const cx = Math.round(roadStart + seededRange(seed, `rsc:${c}:x`, 300, roadW - 900));
            const cy = Math.round(seededRange(seed, `rsc:${c}:y`, HEIGHT_CEIL, -360));
            this.platforms.push({ x: cx, y: cy, w: Math.round(seededRange(seed, `rsc:${c}:w`, 150, 410)), h: 30, region: cy < -1600 ? 'sky' : 'rooftop', biome: roadHeightCells[roadHeightBand(cy)], height: true, road: true });
        }
        for (let b = 0; b < 3; b++) for (let hh = 0; hh < 3; hh++) {
            const ay = [-980, -2100, -3600][b];
            this.platforms.push({ x: Math.round(roadStart + seededRange(seed, `raerie:${b}:${hh}:x`, 1200, roadW - 2200)), y: ay + Math.round(seededRange(seed, `raerie:${b}:${hh}:y`, -70, 70)), w: Math.round(seededRange(seed, `raerie:${b}:${hh}:w`, 600, 1040)), h: 38, region: ay < -1600 ? 'sky' : 'rooftop', biome: roadHeightCells[b], height: true, road: true, aerie: true });
        }
        // Road vaults (upper firmament + lower lava-deep), reusing the same sealed-vault + crawl-corridor builder.
        const roadUpper = 2 + Math.floor(seededRange(seed, 'rVaultU', 0, 2.99));
        for (let d = 0; d < roadUpper; d++) buildVault('upper', Math.round(roadStart + seededRange(seed, `rvu:${d}:x`, 1800, roadW - 2600)), Math.round(seededRange(seed, `rvu:${d}:y`, HEIGHT_CEIL + 120, -2600)), roadHeightCells[2]);
        const roadLower = 3 + Math.floor(seededRange(seed, 'rVaultL', 0, 2.99)); // road deeps are richer: more vaults
        for (let d = 0; d < roadLower; d++) buildVault('lower', Math.round(roadStart + seededRange(seed, `rvl:${d}:x`, 1800, roadW - 2600)), Math.round(seededRange(seed, `rvl:${d}:y`, 2600, DEEP_FLOOR_Y - 160)), roadDeepCells[2]);
        this.disjointSpaces = this.disjointVaults.map(v => ({ x: v.x, y: v.y, kind: v.kind }));

        // === EXOTIC REALMS BEYOND THE BREAKABLE BARRIERS ===================================================
        // Smash DOWN through the structural bedrock seals to drop into the exotic sub-deep; smash UP through the
        // firmament barriers to breach the exotic sky. Each realm is its own strange biome with a catch/ceiling
        // floor, scattered chambers, a climb-shaft back to the breach, and (for the deep) its own acid/lava sea.
        // Breach anchors are stored for the Game to plug with smashable seal/barrier blocks.
        this.bedrockBreaches = [];
        this.skyBreaches = [];
        const exoticDeepCell = [10, 14, 8, 5][(eraIndex + biomeRot) % 4] ?? 10;  // roots / river-stone / dirt / slate (verified dark)
        const exoticSkyCell = [7, 2, 13, 6][(eraIndex + biomeRot) % 4] ?? 7;      // clouds / filigree / stained-glass / pale stone (verified airy)
        // deepest catch-floor + ceiling for the exotic sub-deep (above WORLD_BOTTOM+240 fall-line)
        // VARIED exotic abyss floor (never a flat slab \u2014 as varied as anything in the Metroid series): a seeded bedrock
        // HEIGHTFIELD of rolling hills, sudden tall SPIRES, broad sunken BASINS, flat MESAS and jutting overhang shelves,
        // so the bottom of the sub-deep is dramatic terrain. Still a continuous catch-floor; only the rare precipices
        // (punched later) are bottomless. Each segment runs solidly down past the kill-line so nothing falls through.
        {
            const fseed = hashSeed(`${seed}:abyssfloor`);
            const fr = (s, a, b) => seededRange(fseed, s, a, b);
            const baseY = EXOTIC_DEEP_FLOOR_Y + 60, bottom = WORLD_BOTTOM + 760;
            let x = -120;
            while (x < WORLD_WIDTH + 120) {
                const segW = Math.round(fr(`w:${Math.round(x)}`, 200, 560));
                const roll = Math.sin(x * 0.00021 + 3) * 360 + Math.sin(x * 0.00057 + 1) * 220; // low-freq rolling hills + valleys
                let top = baseY - roll;
                const feat = fr(`feat:${Math.round(x)}`, 0, 1);
                if (feat > 0.9) top -= fr(`spire:${Math.round(x)}`, 700, 1480);        // a sudden TALL SPIRE rising into the abyss
                else if (feat > 0.78) top += fr(`basin:${Math.round(x)}`, 280, 520);   // a sunken BASIN / valley
                else if (feat > 0.62) top -= fr(`mesa:${Math.round(x)}`, 220, 480);    // a raised MESA / plateau
                top += fr(`j:${Math.round(x)}`, -70, 70);                              // fine jitter so it never reads as smooth
                top = Math.max(baseY - 1520, Math.min(baseY + 300, Math.round(top)));  // clamp above the kill-line
                this.platforms.push({ x: Math.round(x), y: top, w: segW + 2, h: Math.round(bottom - top), region: 'crypt', bedrock: true, exotic: true });
                if (top < baseY - 620 && fr(`oh:${Math.round(x)}`, 0, 1) > 0.5) {      // an overhang shelf jutting from a tall peak
                    this.platforms.push({ x: Math.round(x - fr(`ohx:${Math.round(x)}`, 40, 160)), y: Math.round(top + fr(`ohy:${Math.round(x)}`, 120, 340)), w: Math.round(segW + fr(`ohw:${Math.round(x)}`, 80, 220)), h: 56, region: 'crypt', bedrock: true, exotic: true });
                }
                x += segW;
            }
        }
        // STRATA: the long descent is layered into distinct dark biome bands (rotated per era) so it never reads as
        // one slab of boring bedrock \u2014 dirt -> roots -> river-stone -> slate, deepening as you go. Verified-dark cells.
        const darkPalette = [8, 10, 14, 5]; // dirt, roots, river-stone, slate (from Pillow brightness ranking)
        const exTop = BEDROCK_SEAL_Y + 200, exBot = EXOTIC_DEEP_FLOOR_Y - 120, exSpan = exBot - exTop;
        const strataN = 4;
        const strataCell = (y) => darkPalette[(Math.min(strataN - 1, Math.floor((y - exTop) / exSpan * strataN)) + eraIndex + biomeRot) % darkPalette.length];
        // exotic sub-deep chambers (full width, dense + maze-like) \u2014 density scales with the (now ~3x larger) band
        const exoticDeepN = Math.min(1600, Math.round((420 + Math.floor(seededRange(seed, 'exDeepN', 0, 220))) * (exSpan / 2000))); // item A: capped so the octupled span stays performant (still maze-dense)
        for (let c = 0; c < exoticDeepN; c++) {
            const y = Math.round(seededRange(seed, `exd:${c}:y`, exTop + 120, exBot));
            this.platforms.push({ x: Math.round(seededRange(seed, `exd:${c}:x`, 300, WORLD_WIDTH - 900)), y, w: Math.round(seededRange(seed, `exd:${c}:w`, 150, 460)), h: 32, region: 'crypt', biome: strataCell(y), deep: true, exotic: true });
        }
        // partial intermediate SHELVES at each strata boundary (with wide gaps) \u2014 landing structure + visible layering
        for (let s = 1; s < strataN; s++) {
            const sy = Math.round(exTop + exSpan * (s / strataN));
            for (let x = Math.round(seededRange(seed, `shelf:${s}:o`, 0, 1400)); x < WORLD_WIDTH - 600; x += Math.round(seededRange(seed, `shelf:${s}:${x}:g`, 1100, 2200))) {
                this.platforms.push({ x, y: sy, w: Math.round(seededRange(seed, `shelf:${s}:${x}:w`, 380, 880)), h: 30, region: 'crypt', biome: strataCell(sy), deep: true, exotic: true });
            }
        }
        // exotic sky chambers (above the firmament barrier)
        const exoticSkyN = Math.min(450, Math.round((150 + Math.floor(seededRange(seed, 'exSkyN', 0, 100))) * ((HEIGHT_CEIL - EXOTIC_SKY_TOP) / 1920))); // item A: scale + cap with the octupled sky span
        for (let c = 0; c < exoticSkyN; c++) {
            this.platforms.push({ x: Math.round(seededRange(seed, `exs:${c}:x`, 300, WORLD_WIDTH - 900)), y: Math.round(seededRange(seed, `exs:${c}:y`, EXOTIC_SKY_TOP + 140, HEIGHT_CEIL - 220)), w: Math.round(seededRange(seed, `exs:${c}:w`, 150, 440)), h: 30, region: 'sky', biome: exoticSkyCell, height: true, exotic: true });
        }
        // EXOTIC SET-PIECES: broad black-basalt HALLS in the sub-deep (more of them, spread through the strata) and
        // floating CELESTIAL SANCTUMS in the sky, landmark arenas for the abyssal world-monsters and planar powers.
        const hallN = Math.min(30, Math.max(6, Math.round(6 * exSpan / 2000))); // item A: capped for the octupled span
        for (let h = 0; h < hallN; h++) {
            const hy = Math.round(seededRange(seed, `exhall:${h}:y`, exTop + 300, exBot - 200));
            this.platforms.push({ x: Math.round(seededRange(seed, `exhall:${h}:x`, 1400, WORLD_WIDTH - 2400)), y: hy, w: Math.round(seededRange(seed, `exhall:${h}:w`, 720, 1280)), h: 44, region: 'crypt', biome: strataCell(hy), deep: true, exotic: true, hall: true });
        }
        const sancN = Math.min(18, Math.max(6, Math.round(6 * (HEIGHT_CEIL - EXOTIC_SKY_TOP) / 1920))); // item A: scale + cap with the sky span
        for (let s = 0; s < sancN; s++) {
            const sy = Math.round(seededRange(seed, `exsanc:${s}:y`, EXOTIC_SKY_TOP + 260, HEIGHT_CEIL - 360));
            this.platforms.push({ x: Math.round(seededRange(seed, `exsanc:${s}:x`, 1400, WORLD_WIDTH - 2400)), y: sy, w: Math.round(seededRange(seed, `exsanc:${s}:w`, 700, 1240)), h: 40, region: 'sky', biome: exoticSkyCell, height: true, exotic: true, aerie: true });
        }
        // === FALSE EXO-DEEP TERRAIN (built once) ====================================================================
        // An undocumented band a further 25%% deep, the FULL WIDTH of the world: floating exotic chambers + a final-final
        // bedrock of weird rock at the very bottom. The charted abyss floor above doubles as this layer's ceiling; the
        // Game punches rare false-floor bricks into it for access.
        {
            const fseed = hashSeed(`${seed}:falsedeep`);
            const fr = (s, a, b) => seededRange(fseed, s, a, b);
            const fdTop = EXOTIC_DEEP_FLOOR_Y + 200, fdBot = FALSE_DEEP_FLOOR_Y - 200, fdSpan = fdBot - fdTop;
            const fdCell = [10, 5, 14, 8][(eraIndex + biomeRot) % 4] ?? 10;
            const fdN = Math.min(1400, Math.round(360 * (fdSpan / 2000)));
            for (let c = 0; c < fdN; c++) {
                const y = Math.round(fr(`fd:${c}:y`, fdTop + 120, fdBot));
                this.platforms.push({ x: Math.round(fr(`fd:${c}:x`, 300, WORLD_WIDTH - 900)), y, w: Math.round(fr(`fd:${c}:w`, 150, 480)), h: 32, region: 'crypt', biome: fdCell, deep: true, exotic: true, falseDeep: true });
            }
            const fdHalls = Math.min(26, Math.max(5, Math.round(6 * fdSpan / 2000)));
            for (let h = 0; h < fdHalls; h++) {
                const hy = Math.round(fr(`fdh:${h}:y`, fdTop + 300, fdBot - 200));
                this.platforms.push({ x: Math.round(fr(`fdh:${h}:x`, 1400, WORLD_WIDTH - 2400)), y: hy, w: Math.round(fr(`fdh:${h}:w`, 700, 1240)), h: 44, region: 'crypt', biome: fdCell, deep: true, exotic: true, falseDeep: true, hall: true });
            }
            // FINAL-FINAL BEDROCK: a weird heightfield at the very bottom; every segment runs solidly past the kill-line.
            const fbBase = FALSE_DEEP_FLOOR_Y, fbBot = FALSE_DEEP_FLOOR_Y + 900;
            let fx2 = -120;
            while (fx2 < WORLD_WIDTH + 120) {
                const segW = Math.round(fr(`fb:w:${Math.round(fx2)}`, 180, 520));
                let top = fbBase - (Math.sin(fx2 * 0.00026 + 5) * 300 + Math.sin(fx2 * 0.00071 + 2) * 180);
                const feat = fr(`fb:f:${Math.round(fx2)}`, 0, 1);
                if (feat > 0.88) top -= fr(`fb:sp:${Math.round(fx2)}`, 600, 1300);
                else if (feat > 0.74) top += fr(`fb:ba:${Math.round(fx2)}`, 240, 460);
                top += fr(`fb:j:${Math.round(fx2)}`, -60, 60);
                top = Math.max(fbBase - 1320, Math.min(fbBase + 260, Math.round(top)));
                this.platforms.push({ x: Math.round(fx2), y: top, w: segW + 2, h: Math.round(fbBot - top), region: 'crypt', bedrock: true, exotic: true, falseBedrock: true });
                fx2 += segW;
            }
        }
        // === FALSE EXO-HEIGHT TERRAIN (built once) =================================================================
        // An undocumented band a quarter higher again, the FULL WIDTH of the world: floating celestial chambers + a
        // final-final FIRMAMENT of weird radiant rock capping the very top. The charted exotic-sky ceiling below is this
        // layer's threshold; the Game punches rare false-firmament bricks into it for access.
        {
            const hseed = hashSeed(`${seed}:falseheight`);
            const hr = (s, a, b) => seededRange(hseed, s, a, b);
            const fhBot = EXOTIC_SKY_TOP - 900, fhTop = FALSE_HEIGHT_CEIL + 200, fhSpan = fhBot - fhTop;
            const fhCell = [7, 2, 13, 6][(eraIndex + biomeRot) % 4] ?? 7;  // clouds / filigree / stained-glass / pale stone (airy)
            const fhN = Math.min(1400, Math.round(360 * (fhSpan / 2000)));
            for (let c = 0; c < fhN; c++) {
                const y = Math.round(hr(`fh:${c}:y`, fhTop, fhBot - 120));
                this.platforms.push({ x: Math.round(hr(`fh:${c}:x`, 300, WORLD_WIDTH - 900)), y, w: Math.round(hr(`fh:${c}:w`, 150, 480)), h: 32, region: 'sky', biome: fhCell, height: true, exotic: true, falseHeight: true });
            }
            const fhHalls = Math.min(26, Math.max(5, Math.round(6 * fhSpan / 2000)));
            for (let hh = 0; hh < fhHalls; hh++) {
                const hy = Math.round(hr(`fhh:${hh}:y`, fhTop + 200, fhBot - 300));
                this.platforms.push({ x: Math.round(hr(`fhh:${hh}:x`, 1400, WORLD_WIDTH - 2400)), y: hy, w: Math.round(hr(`fhh:${hh}:w`, 700, 1240)), h: 44, region: 'sky', biome: fhCell, height: true, exotic: true, falseHeight: true, aerie: true });
            }
            // CLOUD-COVER BASE: the FLOOR of the false height is a fluffy, BOUNCY cloud-cover the cat lands on when it
            // rises in (in the spirit of the 1986 arcade's cloud-bonus after a beanstalk). Full width, walkable but springy.
            {
                let cx2 = 0;
                while (cx2 < WORLD_WIDTH) {
                    const cw = Math.round(hr(`cloud:w:${cx2}`, 220, 460));
                    const cyy = Math.round((EXOTIC_SKY_TOP - 520) + Math.sin(cx2 * 0.0007) * 20 + hr(`cloud:j:${cx2}`, -8, 8)); // nearly flat: walkable without inter-cloud falls
                    this.platforms.push({ x: Math.round(cx2), y: cyy, w: cw + 60, h: 150, region: 'sky', biome: fhCell, height: true, exotic: true, falseHeight: true, cloud: true });
                    cx2 += cw;
                }
            }
            // GUARANTEED CLIMB COLUMNS: zig-zag ledge ladders (each within one jump of the next) from just above the
            // cloud-base all the way up to the firmament, so the false height is ALWAYS climbable on foot between the
            // sparse chambers (the rising thermals are then a bonus boost, never a requirement).
            {
                const climbN = Math.max(6, Math.round(WORLD_WIDTH / 20000));
                for (let k = 0; k < climbN; k++) {
                    const colX = Math.round(hr(`climbx:${k}`, 1700, WORLD_WIDTH - 1700));
                    let sy = EXOTIC_SKY_TOP - 760, side = 0;
                    while (sy > FALSE_HEIGHT_CEIL + 760) {
                        const lx = colX + (side ? 140 : -300) + Math.round(hr(`climb:${k}:${Math.round(sy)}:j`, -36, 36));
                        this.platforms.push({ x: lx, y: Math.round(sy), w: 210, h: 30, region: 'sky', biome: fhCell, height: true, exotic: true, falseHeight: true });
                        sy -= 300; side ^= 1;
                    }
                }
            }
            // CLOUD-ISLES: big fluffy floating islands scattered through the false height - generous landing pads and the
            // realm's signature "islands in the sky" silhouette (they reuse the bouncy, always-footing-safe cloud system).
            {
                const isleN = Math.max(12, Math.round(WORLD_WIDTH / 8500));
                for (let k = 0; k < isleN; k++) {
                    const ix = Math.round(hr(`isle:${k}:x`, 600, WORLD_WIDTH - 1200));
                    const iy = Math.round(hr(`isle:${k}:y`, FALSE_HEIGHT_CEIL + 1100, EXOTIC_SKY_TOP - 1500));
                    const iw = Math.round(hr(`isle:${k}:w`, 360, 760));
                    this.platforms.push({ x: ix, y: iy, w: iw, h: 96, region: 'sky', biome: fhCell, height: true, exotic: true, falseHeight: true, cloud: true });
                }
            }
            // FINAL-FINAL FIRMAMENT: a weird heightfield CAPPING the very top; the cap runs solidly above the top kill-line.
            const ffCap = FALSE_HEIGHT_CEIL, ffTopEdge = FALSE_HEIGHT_CEIL - 900;
            let hx = -120;
            while (hx < WORLD_WIDTH + 120) {
                const segW = Math.round(hr(`ff:w:${Math.round(hx)}`, 180, 520));
                let bottom = ffCap + (Math.sin(hx * 0.00026 + 5) * 300 + Math.sin(hx * 0.00071 + 2) * 180); // crest hangs DOWN from the cap
                const feat = hr(`ff:f:${Math.round(hx)}`, 0, 1);
                if (feat > 0.88) bottom += hr(`ff:sp:${Math.round(hx)}`, 600, 1300);   // jagged stalactite-spires plunging down
                else if (feat > 0.74) bottom -= hr(`ff:ba:${Math.round(hx)}`, 240, 460);
                bottom += hr(`ff:j:${Math.round(hx)}`, -60, 60);
                bottom = Math.max(ffCap - 260, Math.min(ffCap + 1320, Math.round(bottom)));
                this.platforms.push({ x: Math.round(hx), y: ffTopEdge, w: segW + 2, h: Math.round(bottom - ffTopEdge), region: 'sky', biome: fhCell, height: true, bedrock: true, exotic: true, falseFirmament: true });
                hx += segW;
            }
        }
        // Breaches across manor + road: a smashable seal/barrier + a full climb-shaft so you can always return.
        const breachXs = [];
        const span = WORLD_WIDTH - 4000;
        const breachCount = 6 + Math.floor(seededRange(seed, 'breachN', 0, 4));
        for (let i = 0; i < breachCount; i++) breachXs.push(Math.round(2000 + span * ((i + 0.5) / breachCount) + seededRange(seed, `breach:${i}:x`, -700, 700)));
        for (const bx of breachXs) {
            // DOWN breach: a clean CENTRAL DROP COLUMN (free-fall straight to the abyss floor, ~140px clear at bx) is
            // flanked by staggered catch-ledges hugging the walls so the cat can climb back up. Ledges begin below the
            // bedrock catch-all so the drop through the broken seal is unobstructed.
            // item M/H: each breach drop-shaft picks a catch-ledge STYLE so the column isn't always a symmetric zigzag.
            // 0 = zigzag (alternating walls); 1 = single-wall (one side hugs the rock, the FAR side is an open fall lane,
            // so a down-swipe there drops you clean); 2 = clusters (two ledges a side, then swap). All keep a 300px
            // vertical step within the ~375px jump + stretch-jump, so every style is still climbable.
            const dStyle = Math.floor(seededRange(seed, `exdsty:${bx}`, 0, 3)) % 3;
            let li = 0;
            for (let sy = DEEP_FLOOR_Y + 1240; sy < EXOTIC_DEEP_FLOOR_Y - 150; sy += 300) {
                const side = dStyle === 1 ? 0 : dStyle === 2 ? (Math.floor(li / 2) % 2) : (li % 2);
                const lx = side ? bx + 78 + Math.round(seededRange(seed, `exdsh:${bx}:${li}:j`, 0, 20)) : bx - 228 + Math.round(seededRange(seed, `exdsh:${bx}:${li}:j`, -20, 0));
                this.platforms.push({ x: lx, y: sy, w: 150, h: 26, region: 'crypt', biome: strataCell(sy), exotic: true, shaft: true }); // central column bx-78..bx+78 stays clear for the fall
                li++;
            }
            this.bedrockBreaches.push({ x: bx, y: BEDROCK_SEAL_Y, targetY: BEDROCK_SEAL_Y + 360 });
            // two SIDE footing nubs beside the gap so the cat can stand to down-swipe the seal WITHOUT plugging the drop
            this.platforms.push({ x: bx - 280, y: BEDROCK_SEAL_Y - 40, w: 120, h: 24, region: 'crypt', biome: exoticDeepCell, exotic: true });
            this.platforms.push({ x: bx + 160, y: BEDROCK_SEAL_Y - 40, w: 120, h: 24, region: 'crypt', biome: exoticDeepCell, exotic: true });
            // UP breach: shaft from the firmament ceiling up into the exotic sky; barrier plugged near HEIGHT_CEIL.
            // item H: the UP-shaft varies its ledge style too \u2014 0 zigzag, 1 single-side (open drift lane), 2 clusters.
            const uStyle = Math.floor(seededRange(seed, `exusty:${bx}`, 0, 3)) % 3;
            li = 0;
            for (let sy = HEIGHT_CEIL - 120; sy >= EXOTIC_SKY_TOP + 160; sy -= 300) {
                const side = uStyle === 1 ? 0 : uStyle === 2 ? (Math.floor(li / 2) % 2) : (li % 2);
                this.platforms.push({ x: (side ? bx + 240 : bx) + Math.round(seededRange(seed, `exssh:${bx}:${li}:j`, -50, 50)), y: sy, w: 210, h: 28, region: 'sky', biome: exoticSkyCell, exotic: true, shaft: true });
                li++;
            }
            this.skyBreaches.push({ x: bx, y: HEIGHT_CEIL, targetY: HEIGHT_CEIL - 360 });
            // a guaranteed ledge just BELOW the firmament barrier, so the cat has footing to up-swipe it
            this.platforms.push({ x: bx - 150, y: HEIGHT_CEIL + 50, w: 300, h: 26, region: 'sky', biome: exoticSkyCell, exotic: true });
        }
        // Punch a gap in the deep bedrock catch-alls at each down-breach AND carve a clean vertical chimney down through
        // the exotic chambers at each breach, so the fall to the abyss floor is unobstructed. The deepest exotic floor
        // still catches the fall; the smashable seal plugs the gap until the down-swipe breaks it.
        const gapW = 340, dropHalf = 120, rebuilt = [];
        // Rare BOTTOMLESS PRECIPICES: a couple of narrow gaps in the abyss floor, placed well away from breach landings,
        // so a careless step there drops the cat clean off the world into the lethal Below (the falls that still kill).
        const breachXsAll = this.bedrockBreaches.map(b => b.x);
        const precipiceXs = [];
        for (let s = 0; s < 30 && precipiceXs.length < 3; s++) {
            const cand = Math.round(seededRange(seed, `precip:${s}`, 2600, WORLD_WIDTH - 2600));
            if (breachXsAll.every(bx => Math.abs(bx - cand) > 820) && precipiceXs.every(px => Math.abs(px - cand) > 5000)) precipiceXs.push(cand);
        }
        const precW = 210;
        this.precipiceXs = precipiceXs;
        const inDropColumn = (p) => p.exotic && p.deep && !p.shaft && !p.hall && p.y > BEDROCK_SEAL_Y
            && this.bedrockBreaches.some(b => (p.x + p.w) > b.x - dropHalf && p.x < b.x + dropHalf);
        for (const p of this.platforms) {
            if (p.bedrock && !p.exotic && p.y > 4000 && p.y < 6200) {
                let segs = [[p.x, p.x + p.w]];
                for (const b of this.bedrockBreaches) {
                    const g0 = b.x - gapW / 2, g1 = b.x + gapW / 2, next = [];
                    for (const [a, c] of segs) {
                        if (g1 <= a || g0 >= c) { next.push([a, c]); continue; }
                        if (g0 > a) next.push([a, g0]);
                        if (g1 < c) next.push([g1, c]);
                    }
                    segs = next;
                }
                for (const [a, c] of segs) if (c - a > 4) rebuilt.push({ ...p, x: a, w: c - a });
            } else if (p.bedrock && p.exotic && p.y > 10000) {
                // abyss floor: punch the rare bottomless precipices
                let segs = [[p.x, p.x + p.w]];
                for (const gx of precipiceXs) {
                    const g0 = gx - precW / 2, g1 = gx + precW / 2, next = [];
                    for (const [a, c] of segs) {
                        if (g1 <= a || g0 >= c) { next.push([a, c]); continue; }
                        if (g0 > a) next.push([a, g0]);
                        if (g1 < c) next.push([g1, c]);
                    }
                    segs = next;
                }
                for (const [a, c] of segs) if (c - a > 4) rebuilt.push({ ...p, x: a, w: c - a });
            } else if (inDropColumn(p)) {
                continue; // carved out to keep the drop clear
            } else rebuilt.push(p);
        }
        this.platforms = rebuilt;
        this.seedRockFormations(seed);
        this.buildPlatformBuckets();
    }
    seedRockFormations(seed) {
        // SOLID rock formations \u2014 free-standing layered rock masses, as solid as the bedrock, that the great minibosses
        // use as their lairs / specific layers. Each is a tapered stack of solid ledge-slabs with a clear vertical SHAFT
        // channel punched straight through it (fall down it, or climb the staggered shelves), plus DESTRUCTIBLE bricks
        // embedded in some shelves (a few hide loot). Generated per run+era so positions, sizes, styles and colours vary.
        this.formations = [];
        const rng = (s, a, b) => seededRange(seed, `rf:${s}`, a, b);
        const breachX = (this.bedrockBreaches || []).map(b => b.x).concat((this.skyBreaches || []).map(b => b.x));
        const precip = this.precipiceXs || [];
        const clearOfShafts = (fx, w) => breachX.every(bx => Math.abs(bx - fx) > w / 2 + 360) && precip.every(px => Math.abs(px - fx) > w / 2 + 240);
        const regions = [
            { key: 'xd', yLo: BEDROCK_SEAL_Y + 1000, yHi: EXOTIC_DEEP_FLOOR_Y - 1200, spacing: 3000, floating: false, deep: true,  height: false, exotic: true,  region: 'crypt', biome: 8, bias: 'bottom' },
            { key: 'fd', yLo: EXOTIC_DEEP_FLOOR_Y + 900, yHi: FALSE_DEEP_FLOOR_Y - 1300, spacing: 2700, floating: false, deep: true,  height: false, exotic: true,  region: 'crypt', biome: 8, bias: 'none' },
            { key: 'fh', yLo: FALSE_HEIGHT_CEIL + 1300, yHi: EXOTIC_SKY_TOP - 900,       spacing: 2700, floating: true,  deep: false, height: true,  exotic: true,  region: 'sky',   biome: 6, bias: 'none' },
            { key: 'xs', yLo: EXOTIC_SKY_TOP + 1000,  yHi: HEIGHT_CEIL - 1000,         spacing: 3200, floating: true,  deep: false, height: true,  exotic: true,  region: 'sky',   biome: 6, bias: 'top' },
            { key: 'rd', yLo: 2200,                   yHi: DEEP_FLOOR_Y - 700,         spacing: 2700, floating: false, deep: true,  height: false, exotic: false, region: 'crypt', biome: 9, bias: 'none' },
            { key: 'rh', yLo: HEIGHT_CEIL + 600,      yHi: -900,                       spacing: 2900, floating: true,  deep: false, height: true,  exotic: false, region: 'sky',   biome: 7, bias: 'none' },
        ];
        let fid = 0;
        const DENSE = 16; // 16x denser fields than the original sparse spacing, per request
        for (const rg of regions) {
            const placed = []; // bboxes already placed in THIS region: solid+dense formations must NOT fuse into
            const spacing = Math.max(120, Math.round(rg.spacing / DENSE)); // impassable rock, so we pack them non-overlapping
            for (let slot = 0; ; slot++) {
                const gx = 1800 + slot * spacing;
                if (gx > WORLD_WIDTH - 1800) break;
                if (rng(`${rg.key}:${slot}:on`, 0, 1) < 0.05) continue; // nearly every dense slot carries one
                // WILDLY varying scale: most are mid-sized, but some are tiny outcrops and some are towering giants.
                let w = Math.round(rng(`${rg.key}:${slot}:w`, 140, 560));
                let h = Math.round(rng(`${rg.key}:${slot}:h`, 260, rg.exotic ? 880 : 740));
                if (rng(`${rg.key}:${slot}:giant`, 0, 1) > 0.90) { w = Math.round(w * rng(`${rg.key}:${slot}:gw`, 1.4, 2.0)); h = Math.round(h * rng(`${rg.key}:${slot}:gh`, 1.4, 1.9)); }
                const fx = Math.round(gx + rng(`${rg.key}:${slot}:jx`, -spacing * 0.42, spacing * 0.42));
                if (!clearOfShafts(fx, w)) continue; // never block a breach free-fall or a precipice
                let f = rng(`${rg.key}:${slot}:yf`, 0, 1);
                if (rg.bias === 'bottom') f = Math.pow(f, 0.6); else if (rg.bias === 'top') f = 1 - Math.pow(f, 0.6);
                let baseY = Math.round(rg.yLo + (rg.yHi - rg.yLo) * f);
                // BEDROCK CONTIGUITY (at certain times): a deep formation grows straight out of the floor bedrock and
                // merges with it (no gap). Crypt formations meet the bottom of the crypt bedrock; exotic-deep ones meet
                // the abyss-floor heightfield. Rooted ones extend their base down ONTO the bedrock crest.
                let rooted = false;
                if (rg.key === 'rd' && rng(`${rg.key}:${slot}:root`, 0, 1) < 0.32) { baseY = DEEP_FLOOR_Y; if (h > DEEP_FLOOR_Y - 1600) h = DEEP_FLOOR_Y - 1600; rooted = true; }
                else if (rg.key === 'xd' && rng(`${rg.key}:${slot}:root`, 0, 1) < 0.32) { baseY = Math.round(EXOTIC_DEEP_FLOOR_Y - rng(`${rg.key}:${slot}:rdep`, 0, 320)); rooted = true; }
                else if (rg.key === 'fd' && rng(`${rg.key}:${slot}:root`, 0, 1) < 0.34) { baseY = Math.round(FALSE_DEEP_FLOOR_Y - rng(`${rg.key}:${slot}:rdep`, 0, 360)); rooted = true; }
                else if (rg.key === 'fh' && rng(`${rg.key}:${slot}:root`, 0, 1) < 0.34) { baseY = Math.round(FALSE_HEIGHT_CEIL + h + rng(`${rg.key}:${slot}:rdep`, 200, 560)); rooted = true; } // hangs from the final firmament cap
                // Keep regular-deep formation TOPS below the surface corridor (rooted ones already capped above).
                if (!rooted && rg.key === 'rd' && baseY - h < 1500) baseY = Math.min(rg.yHi, h + 1500);
                // NON-OVERLAP packing: keep navigable gaps (the cat is ~80x130). Skip this candidate if its box, grown by
                // a margin, overlaps any already placed in this region. Disjoint blobs leave a CONNECTED free space (you
                // can always route around them), which guarantees the dense solid field stays traversable.
                const x0 = fx - w / 2, x1 = fx + w / 2, y0 = baseY - h, y1 = baseY, mX = 108, mY = 148;
                let clash = false;
                for (let pi = placed.length - 1; pi >= 0; pi--) { const b = placed[pi];
                    if (x0 - mX < b.x1 && x1 + mX > b.x0 && y0 - mY < b.y1 && y1 + mY > b.y0) { clash = true; break; } }
                if (clash) continue;
                placed.push({ x0, x1, y0, y1 });
                const style = ['mesa', 'spire', 'column'][Math.min(2, Math.floor(rng(`${rg.key}:${slot}:st`, 0, 3)))];
                const band = this._formationBand(baseY);
                const palette = this._formationPalette(seed, fid, rg, band);
                const built = this._buildFormationSolid(seed, fid, fx, baseY, w, h, style, rg);
                this.formations.push({ id: fid, x: fx, baseY, w, h, style, floating: rg.floating, exotic: rg.exotic, deep: rg.deep, height: rg.height, region: rg.region, rooted, palette, band, shaftX: built.shaftX, shaftHalf: built.shaftHalf, slabs: built.slabs, bricks: built.bricks, grid: built.grid, cell: built.cell, gx0: built.gx0, gy0: built.gy0, cols: built.cols, rows: built.rows, brokenCells: {} });
                fid++;
            }
        }
    }
    _formationBand(baseY) {
        // Classify a formation by its vertical position into the style-progression zones (foundation for varying palette
        // AND, in later passes, the block treatment by band). 8 graded bands down the exo-deep and up the exo-height; the
        // false realms are flagged 'weird'; the normal ground zones are gentle; the small preserved-plain fraction is rolled
        // per-formation inside _formationPalette, not here.
        const y = baseY;
        if (y <= EXOTIC_SKY_TOP) return { zone: 'falseHeight', idx: 0, weird: true };
        if (y <= HEIGHT_CEIL) { const t = (HEIGHT_CEIL - y) / Math.max(1, HEIGHT_CEIL - EXOTIC_SKY_TOP); return { zone: 'exoHeight', idx: Math.max(0, Math.min(7, Math.floor(t * 8))), weird: false }; }
        if (y < 0) return { zone: 'heightGentle', idx: 0, weird: false };
        if (y <= DEEP_FLOOR_Y) return { zone: 'cryptGentle', idx: 0, weird: false };
        if (y >= EXOTIC_DEEP_FLOOR_Y) return { zone: 'falseDeep', idx: 0, weird: true };
        const t = (y - DEEP_FLOOR_Y) / Math.max(1, EXOTIC_DEEP_FLOOR_Y - DEEP_FLOOR_Y); return { zone: 'exoDeep', idx: Math.max(0, Math.min(7, Math.floor(t * 8))), weird: false };
    }
    _formationPalette(seed, fid, rg, band) {
        // WILDLY COLOURFUL strata, randomised per run + era (the seed already carries both). Exotic formations get the
        // most riotous schemes (saturated split-complementary or full around-the-wheel rainbows); the regular deeps/heights
        // get vivid-but-coherent analogous shimmers so the gothic manor still reads as itself.
        const fr = (s, a, b) => seededRange(seed, `rfp:${fid}:${s}`, a, b);
        band = band || { zone: rg.exotic ? (rg.deep ? 'exoDeep' : 'exoHeight') : (rg.deep ? 'cryptGentle' : 'heightGentle'), idx: 0, weird: !!rg.exotic };
        const dull = fr('plain', 0, 1) < 0.15;                                    // ~15% kept deliberately PLAIN/bland for contrast (the preserved solid look)
        band.plain = dull;                                                        // record the plain roll so the per-band block-treatment pass also skips motifs here
        const z = band.zone, bi = band.idx;
        let baseHue, sat, scheme;
        if (dull) { baseHue = fr('ph', 16, 46); sat = 7 + fr('ps', 0, 13); scheme = 0; }
        else if (z === 'falseDeep')   { baseHue = (fr('fd', 0, 1) < 0.5 ? 120 : 312) + fr('fdj', -16, 16); sat = 72 + fr('s', 0, 22); scheme = 1; }   // weird: toxic green / hot magenta (false-deep Tempest theme)
        else if (z === 'falseHeight') { baseHue = (fr('fh', 0, 1) < 0.5 ? 45 : 186) + fr('fhj', -14, 14); sat = 64 + fr('s', 0, 26); scheme = 1; }    // weird: celestial gold / iridescent cyan (false-height planar theme)
        else if (z === 'exoDeep')     { baseHue = 28 + bi * 27 + fr('edj', -12, 12); sat = 50 + bi * 3 + fr('s', 0, 16); scheme = bi >= 5 ? 1 : 0; }  // 1/8 progression: earth -> ember -> abyssal
        else if (z === 'exoHeight')   { baseHue = 210 - bi * 14 + fr('ehj', -12, 12); sat = 44 + bi * 4 + fr('s', 0, 16); scheme = bi >= 5 ? 2 : 0; } // 1/8 progression: stone-blue -> cyan -> pale celestial
        else if (z === 'heightGentle'){ baseHue = 205 + fr('hg', -22, 22); sat = 22 + fr('s', 0, 16); scheme = 0; }                                  // gentle cool stone (ground -> ordinary heights)
        else                          { baseHue = 24 + fr('cg', -16, 26); sat = 24 + fr('s', 0, 16); scheme = 0; }                                   // gentle earthy (ground -> crypts)
        const n = 4 + Math.floor(fr('n', 0, 4));                                   // 4..7 strata bands
        const pal = [];
        for (let i = 0; i < n; i++) {
            let hue;
            if (scheme === 0) hue = baseHue + i * fr(`hs:${i}`, 10, 24) * (i % 2 ? 1 : -1);
            else if (scheme === 1) hue = baseHue + (i % 2 ? 150 + fr(`hc:${i}`, -28, 28) : fr(`ho:${i}`, -12, 12));
            else hue = baseHue + i * (330 / n) + fr(`hr:${i}`, -16, 16);
            const light = Math.max(dull ? 22 : 28, Math.min(dull ? 56 : 70, (dull ? 36 : 44) + fr(`l:${i}`, -12, 20) + (i % 2) * 6));
            pal.push(hslHex(hue, Math.max(6, Math.min(92, sat + fr(`sv:${i}`, -8, 8))), light));
        }
        return pal;
    }
    _buildFormationSolid(seed, fid, ox, baseY, w, h, style, rg) {
        // BLOCKY rock formation \u2014 a grid of chunky Metroid-scale blocks (triple-thickness-platform sized) with blocky
        // deletions eaten out (crenellated, coral-reef), a clear vertical shaft, and false destructible bricks that CAP
        // hidden pockets (break them \u2014 DOWN+claw \u2014 for hidden chambers, Norfair / Maridia / FF-style). Solid cells emit
        // one-way platform tops; brick cells are full-blocking destructibles; empty cells are the holes / shaft / pockets.
        // ONE fast numeric PRNG seeded per formation (deterministic by fid), instead of hashing a fresh string key on
        // every per-cell draw \u2014 at dense counts that string-hashing dominated level-build time. The key arg is ignored;
        // determinism now comes from the fixed draw order.
        const _fp = makeRng(hashSeed(`rfb:${fid}`));
        const rng = (_s, a, b) => a + _fp() * (b - a);
        const cell = Math.round(rng('cell', 84, 124));                  // chunky block unit (wider than the cat, varies per formation)
        const cols = Math.max(2, Math.round(w / cell));
        const rows = Math.max(3, Math.round(h / cell));
        const gx0 = Math.round(ox - (cols * cell) / 2);
        const gy0 = Math.round(baseY - rows * cell);
        const grid = [];
        const colTop = [];
        for (let c = 0; c < cols; c++) colTop[c] = Math.floor(rng(`ct:${c}`, 0, Math.min(rows - 2, 2.6))); // crenellated top
        for (let r = 0; r < rows; r++) { grid[r] = []; for (let c = 0; c < cols; c++) grid[r][c] = (r >= colTop[c]) ? 1 : 0; }
        // BLOCKY deletions \u2014 punch 1\u20132 cell holes through the body for the crenellated coral-reef character
        const holes = Math.round(rng('holes', cols * rows * 0.10, cols * rows * 0.24));
        for (let i = 0; i < holes; i++) {
            const hr = Math.floor(rng(`hr:${i}`, 1, rows)), hc = Math.floor(rng(`hc:${i}`, 0, cols));
            const hh = 1 + Math.floor(rng(`hh:${i}`, 0, 1.8)), hw2 = 1 + Math.floor(rng(`hw:${i}`, 0, 1.8));
            for (let r = hr; r < Math.min(rows, hr + hh); r++) for (let c = hc; c < Math.min(cols, hc + hw2); c++) grid[r][c] = 0;
        }
        // a clear vertical SHAFT (one chunky column; cell >= 84 keeps it wider than the cat so the fall is clean)
        const shaftCol = Math.max(0, Math.min(cols - 1, Math.floor(rng('shaftcol', 0, cols))));
        for (let r = 0; r < rows; r++) grid[r][shaftCol] = 0;
        const shaftX = Math.round(gx0 + shaftCol * cell + cell / 2), shaftHalf = Math.round(cell / 2);
        // keep some footing on the bottom row
        let baseSolid = 0; for (let c = 0; c < cols; c++) if (grid[rows - 1][c]) baseSolid++;
        if (baseSolid < 2) for (let c = 0; c < cols; c++) if (c !== shaftCol) grid[rows - 1][c] = 1;
        // SNAKING interior passages (large formations only): 2-cell-tall winding tunnels the cat can actually walk/drop
        // through (1-cell tall is shorter than the cat), in WILDLY varied forms \u2014 random start edge or shaft, vertical
        // drift, jog frequency, length, reversals. Full collision makes them real Metroid corridors; each starts at the
        // shaft or an edge so the cat can enter, then snakes through the rock.
        if (cols >= 5 && rows >= 8) {
            const nPass = 1 + Math.floor(rng('np', 0, 1.5)); // usually 1, sometimes 2
            for (let p = 0; p < nPass; p++) {
                const fromShaft = rng(`pfs:${p}`, 0, 1) < 0.5;
                let c = fromShaft ? shaftCol : (rng(`ped:${p}`, 0, 1) < 0.5 ? 0 : cols - 1);
                let r = 2 + Math.floor(rng(`pr:${p}`, 0, Math.max(1, rows - 5)));
                let stepC = (c <= 0) ? 1 : (c >= cols - 1) ? -1 : (rng(`psc:${p}`, 0, 1) < 0.5 ? 1 : -1);
                const drift = rng(`pdr:${p}`, 0, 1) < 0.5 ? 1 : -1;          // overall vertical lean
                const jog = 0.18 + rng(`pj:${p}`, 0, 0.34);                  // how often it steps vertically
                const len = Math.round(cols * 1.2 + rng(`pl:${p}`, 0, cols * 1.3));
                for (let s = 0; s < len; s++) {
                    if (r >= 1 && r + 1 < rows && c >= 0 && c < cols) { grid[r][c] = 0; grid[r + 1][c] = 0; } // 2-tall
                    if (rng(`pjq:${p}:${s}`, 0, 1) < jog) {
                        r += (rng(`pjd:${p}:${s}`, 0, 1) < 0.62 ? drift : -drift);
                        r = Math.max(1, Math.min(rows - 3, r));
                    } else {
                        c += stepC;
                        if (c <= 0) { c = 0; stepC = 1; } else if (c >= cols - 1) { c = cols - 1; stepC = -1; }
                    }
                }
            }
        }
        // FALSE BRICKS capping hidden pockets: take a column's exposed top, carve a 1\u20132 cell pocket below it, cap with a brick.
        const bricks = [];
        const expo = [];
        for (let c = 0; c < cols; c++) {
            if (c === shaftCol) continue;
            let tr = -1; for (let r = 0; r < rows; r++) { if (grid[r][c] === 1) { tr = r; break; } }
            if (tr >= 0 && tr < rows - 2) expo.push([tr, c]);
        }
        const brickCap = Math.round(rng('bn', 1, 4));
        for (let i = 0; i < brickCap && expo.length; i++) {
            const idx = Math.floor(rng(`bpick:${i}`, 0, expo.length)) % expo.length;
            const [tr, c] = expo.splice(idx, 1)[0];
            const depth = 1 + Math.floor(rng(`bd:${i}`, 0, 1.8));
            for (let r = tr + 1; r <= Math.min(rows - 2, tr + depth); r++) grid[r][c] = 0; // the hidden pocket
            grid[tr][c] = 2; // the false cap (looks like ordinary blocky rock)
            const loot = rng(`bloot:${i}`, 0, 1) < 0.5;
            bricks.push({ x: gx0 + c * cell, y: gy0 + tr * cell, w: cell, h: cell, type: loot ? 'powerup' : 'rubble', deck: Math.floor(rng(`bdeck:${i}`, 0, POWERUP_DECK.length)), r: tr, c });
        }
        // COLLISION: merge each row's exposed-top solid cells (solid with non-solid above) into horizontal-run platforms.
        const slabs = [];
        for (let r = 0; r < rows; r++) {
            let runStart = -1;
            for (let c = 0; c <= cols; c++) {
                const exposed = c < cols && grid[r][c] === 1 && (r === 0 || grid[r - 1][c] !== 1);
                if (exposed && runStart < 0) runStart = c;
                else if (!exposed && runStart >= 0) {
                    const x = gx0 + runStart * cell, ww = (c - runStart) * cell;
                    const slab = { x, y: gy0 + r * cell, w: ww, h: Math.round(cell * 0.5) };
                    slabs.push(slab);
                    this.platforms.push({ x, y: slab.y, w: ww, h: slab.h, region: rg.region, biome: rg.biome, deep: rg.deep, height: rg.height, exotic: rg.exotic, formation: fid });
                    runStart = -1;
                }
            }
        }
        return { shaftX, shaftHalf, slabs, bricks, cell, gx0, gy0, cols, rows, grid };
    }
    buildPlatformBuckets() {
        // Spatial X-buckets: file each platform in every 1024px x-bin its span overlaps, so per-frame collision and
        // visible-platform queries scan only the few dozen platforms near the camera instead of all ~7900. Big FPS win,
        // which lets the governor keep more detail on-screen (more of the deeps/heights/exotic scene survives).
        const BW = 1024; this._bw = BW; const buckets = new Map(); const plats = this.platforms;
        for (let i = 0; i < plats.length; i++) {
            const p = plats[i]; const b0 = Math.floor(p.x / BW), b1 = Math.floor((p.x + p.w) / BW);
            for (let b = b0; b <= b1; b++) { let arr = buckets.get(b); if (!arr) { arr = []; buckets.set(b, arr); } arr.push(p); }
        }
        this._buckets = buckets; this._qtag = 0;
    }
    _platformsInX(x0, x1) {
        // Gather candidates from the x-bins overlapping [x0,x1], de-duping wide platforms (filed in many bins) via a per-query tag.
        if (!this._buckets) return this.platforms;
        const BW = this._bw, b0 = Math.floor(x0 / BW), b1 = Math.floor(x1 / BW), tag = ++this._qtag, out = [];
        for (let b = b0; b <= b1; b++) { const arr = this._buckets.get(b); if (!arr) continue;
            for (let i = 0; i < arr.length; i++) { const p = arr[i]; if (p._qt !== tag) { p._qt = tag; out.push(p); } } }
        return out;
    }
    visiblePlatforms(camera = null) {
        if (!camera) return this.platforms;
        const minX = camera.x - 420;
        const maxX = camera.x + DESIGN_WIDTH + 420;
        const minY = camera.y - 520;
        const maxY = camera.y + DESIGN_HEIGHT + 520;
        return this._platformsInX(minX, maxX).filter(platform => platform.x + platform.w >= minX && platform.x <= maxX && platform.y + platform.h >= minY && platform.y <= maxY);
    }
    checkCollision(player) {
        const nearby = this._platformsInX(player.x - 1060, player.x + 1060).filter(platform => Math.abs((platform.x + platform.w / 2) - player.x) < Math.max(980, platform.w / 2 + 80) && Math.abs((platform.y + platform.h / 2) - player.y) < 980 + player.stretchHeight);
        const feet = player.y + 42;
        const prevFeet = (player.prevY ?? player.y) + 42;
        nearby.forEach(platform => {
            if (platform.cloud && player.floatTimer > 0) return;   // BRUTE FORCE: Moth Veil makes cloud-cover intangible so the veil always frees the cat from the clouds
            const overX = player.x + 40 > platform.x && player.x - 40 < platform.x + platform.w;
            // Swept one-way landing: if the feet crossed the platform top this frame while descending, land solidly on it.
            // (Fixes falling/stretch-dropping straight through platforms at speed.)
            if (overX && player.vy >= 0 && prevFeet <= platform.y + (platform.cloud ? platform.h : 16) && feet >= platform.y) {
                player.y = platform.y - 42;
                if (platform.cloud) { const vin = player.vy; player.isGrounded = true; player.vy = vin > 820 ? -Math.min(760, vin * 0.5) : 0; } // cloud: always a footing (jump always works); only a hard fall springs
                else { player.vy = 0; player.isGrounded = true; }
            } else if (overX && player.y + 42 > platform.y && player.y - 42 < platform.y + platform.h && player.vy > 0 && player.y < platform.y + (platform.cloud ? platform.h : 30)) {
                player.y = platform.y - 42;
                if (platform.cloud) { const vin = player.vy; player.isGrounded = true; player.vy = vin > 820 ? -Math.min(760, vin * 0.5) : 0; } // cloud: always a footing (jump always works); only a hard fall springs
                else { player.vy = 0; player.isGrounded = true; }
            }
            const headY = player.y - player.stretchHeight;
            if (player.x + 38 > platform.x && player.x - 38 < platform.x + platform.w && headY + 40 > platform.y && headY - 40 < platform.y + platform.h && player.isStretching) {
                player.stretchHeight = Math.max(0, player.y - (platform.y + platform.h + 42));
            }
        });
    }
    _drawVectorFloor(ctx, platform, kind, t) {
        // Atari-Tempest-style glowing neon VECTOR floor/ceiling. PERF: the old version set ctx.shadowBlur on ~16 separate
        // stroke() calls PER segment (x ~10 visible segments = ~160 gaussian-blurred strokes/frame) - that was the slowdown.
        // Here there is NO per-stroke shadowBlur at all: glow is faked by a two-pass additive stroke (one fat + faint, one
        // thin + bright) over 'lighter' blending, and every layer is batched into ONE path (one beginPath, two strokes).
        // A single rect clip keeps the art inside the block. ~3-4 layers per segment => well under a tenth of the old cost.
        const px = platform.x, py = platform.y, pw = platform.w, ph = platform.h, band = Math.min(ph, 560);
        ctx.save();
        ctx.fillStyle = 'rgba(4,5,12,0.97)';                       // inverted rock: the void-dark the neon sits on
        ctx.fillRect(px, py, pw, ph);
        ctx.beginPath(); ctx.rect(px, py, pw, ph); ctx.clip();     // keep strokes inside this block (no seam overdraw)
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        const glow = (color, w, a) => {                            // cheap fake-glow: fat+faint then thin+bright, NO shadowBlur
            ctx.strokeStyle = color;
            ctx.globalAlpha = Math.max(0, a) * 0.26; ctx.lineWidth = w * 3.4; ctx.stroke();
            ctx.globalAlpha = Math.max(0, a);        ctx.lineWidth = w;        ctx.stroke();
        };
        if (kind === 'exo') {
            // EXO-DEEP: the classic Tempest playfield - a cool electric-cyan well of ribs + depth bands, with a sweep.
            const step = 58;
            ctx.beginPath();
            for (let gx = px - (((px % step) + step) % step); gx <= px + pw; gx += step) { ctx.moveTo(gx, py); ctx.lineTo(gx, py + band); }
            for (let k = 1; k <= 5; k++) { const gy = py + band * (k / 5) * (k / 5); ctx.moveTo(px, gy); ctx.lineTo(px + pw, gy); }
            glow('#00e7ff', 1.5, 0.5 + 0.16 * Math.sin(t * 2 + px * 0.01));
            ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + pw, py); glow('#9bf3ff', 2.1, 0.85);            // bright top rim
            ctx.beginPath();                                                                                     // travelling vertical sweep (the dazzle)
            for (let so = -1; so <= 1; so++) { const sx = px + ((((t * 220 + px) % pw) + pw) % pw) + so * 4; ctx.moveTo(sx, py); ctx.lineTo(sx, py + band); }
            glow('#e8ffff', 1.4, 0.5 + 0.4 * Math.sin(t * 6));
        } else if (kind === 'falseDeep') {
            // FALSE-DEEP: deranged, denser, hotter - a magenta DIAMOND lattice + flickering radial starbursts + sweeping
            // violet lightning. Distinctly wilder than the exo-deep grid.
            const d = 64, flick = 0.5 + 0.5 * Math.sin(t * 9 + px * 0.02);
            ctx.beginPath();
            for (let gx = px - (((px % d) + d) % d) - d; gx <= px + pw + d; gx += d) {
                ctx.moveTo(gx, py); ctx.lineTo(gx + band, py + band);
                ctx.moveTo(gx, py + band); ctx.lineTo(gx + band, py);
            }
            glow('#ff2bd6', 1.4, 0.42 + 0.14 * flick);
            ctx.beginPath();                                                                                     // radial starbursts at lattice nodes
            for (let gx = px - (((px % d) + d) % d); gx <= px + pw; gx += d) {
                const cy = py + d * 1.5; if (cy > py + band) continue;
                for (let a = 0; a < 6; a++) { const ang = a * Math.PI / 3 + t * 0.8; ctx.moveTo(gx, cy); ctx.lineTo(gx + Math.cos(ang) * 22, cy + Math.sin(ang) * 22); }
            }
            glow('#ff8bf0', 1.3, 0.55 * flick);
            ctx.beginPath();                                                                                     // sweeping violet lightning (the dazzle)
            for (let b = 0; b < 3; b++) {
                let lx = px + ((((t * 300 + b * pw / 3 + px) % pw) + pw) % pw), ly = py + 8;
                ctx.moveTo(lx, ly);
                for (let seg = 0; seg < 5; seg++) { lx += Math.sin(t * 7 + b + seg) * 26; ly += band / 5; ctx.lineTo(lx, ly); }
            }
            glow('#caa8ff', 1.6, 0.55 + 0.4 * Math.sin(t * 5 + px));
            ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + pw, py); glow('#ff9bf0', 2.1, 0.85);            // rim
        } else {
            // FIRMAMENT CAP: the Manual-of-the-Planes Great Wheel as vector weirdness - repeating golden medallions, each
            // an alignment-wheel (outer ring + NINE spokes, one per plane) around a pentagram sacred-geometry core, with
            // planar sigils + astral star-ticks between. Slowly turning.
            const CELL = 360, rot = t * 0.25, i0 = Math.floor(px / CELL), i1 = Math.ceil((px + pw) / CELL);
            ctx.beginPath();
            for (let i = i0; i <= i1; i++) {
                const cx = i * CELL + CELL / 2, cy = py + band * 0.46, R = Math.min(band * 0.4, 132);
                ctx.moveTo(cx + R, cy); ctx.arc(cx, cy, R, 0, Math.PI * 2);                                       // outer wheel
                ctx.moveTo(cx + R * 0.62, cy); ctx.arc(cx, cy, R * 0.62, 0, Math.PI * 2);                         // inner ring
                for (let sp = 0; sp < 9; sp++) { const ang = rot + sp * (Math.PI * 2 / 9); ctx.moveTo(cx + Math.cos(ang) * R * 0.62, cy + Math.sin(ang) * R * 0.62); ctx.lineTo(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R); }
                for (let sp = 0; sp < 5; sp++) { const a1 = -rot * 1.4 + sp * (Math.PI * 2 / 5), a2 = -rot * 1.4 + ((sp + 2) % 5) * (Math.PI * 2 / 5); ctx.moveTo(cx + Math.cos(a1) * R * 0.34, cy + Math.sin(a1) * R * 0.34); ctx.lineTo(cx + Math.cos(a2) * R * 0.34, cy + Math.sin(a2) * R * 0.34); }
            }
            glow('#ffe39a', 1.5, 0.5 + 0.14 * Math.sin(t * 1.6 + px * 0.006));
            ctx.beginPath();                                                                                     // planar sigils + astral star-ticks between wheels
            for (let i = i0; i <= i1; i++) {
                const cx = i * CELL + CELL / 2, cy = py + band * 0.46, R = Math.min(band * 0.4, 132);
                const sx = cx + CELL / 2, sy = cy;
                ctx.moveTo(sx - 10, sy - 10); ctx.lineTo(sx + 10, sy + 10); ctx.moveTo(sx + 10, sy - 10); ctx.lineTo(sx - 10, sy + 10); ctx.moveTo(sx, sy - 14); ctx.lineTo(sx, sy + 14);
                for (let st = 0; st < 4; st++) { const a = t * 0.5 + i + st, rr = R + 16 + st * 9; ctx.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); ctx.lineTo(cx + Math.cos(a) * (rr + 8), cy + Math.sin(a) * (rr + 8)); }
            }
            glow('#fff4cf', 1.3, 0.55 + 0.4 * Math.sin(t * 3));
            ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + pw, py); glow('#ffe9b0', 2.1, 0.8);             // rim
        }
        ctx.restore();
    }
    draw(ctx, assets, era, eraIndex = 0, camera = null) {
        this.visiblePlatforms(camera).forEach(platform => {
            if (platform.formation !== undefined) return; // formation slabs are drawn (colourfully) by Game.drawFormations
            if (platform.cloud) {                          // fluffy bouncy cloud-cover: puffy white lobes, no rock texture
                const t = Date.now() / 1000;
                ctx.save();
                ctx.fillStyle = 'rgba(150,170,210,0.18)';
                ctx.beginPath(); ctx.ellipse(platform.x + platform.w / 2, platform.y + platform.h * 0.72, platform.w * 0.55, platform.h * 0.7, 0, 0, Math.PI * 2); ctx.fill();
                const lobes = Math.max(3, Math.round(platform.w / 90));
                for (let i = 0; i <= lobes; i++) {
                    const lx = platform.x + (i / lobes) * platform.w;
                    const bob = Math.sin(t * 1.4 + i + platform.x * 0.01) * 4;
                    const r = platform.h * (0.5 + 0.28 * Math.sin(i * 2.3 + platform.x));
                    const g = ctx.createRadialGradient(lx, platform.y + 8 + bob, 2, lx, platform.y + 8 + bob, r + 14);
                    g.addColorStop(0, 'rgba(255,255,255,0.98)'); g.addColorStop(0.7, 'rgba(244,248,255,0.92)'); g.addColorStop(1, 'rgba(214,226,248,0.2)');
                    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lx, platform.y + 8 + bob, r + 12, 0, Math.PI * 2); ctx.fill();
                }
                ctx.restore();
                return;
            }
            if (platform.bedrock && platform.exotic && (platform.region === 'crypt' || platform.falseFirmament)) {
                const kind = platform.falseFirmament ? 'firmament' : (platform.falseBedrock ? 'falseDeep' : 'exo');
                this._drawVectorFloor(ctx, platform, kind, Date.now() / 1000);   // three distinct neon-vector looks; perf-tuned (no per-stroke shadowBlur)
                return;
            }
            const terrainBase = REGION_TERRAIN_CELLS[platform.region] ?? eraIndex;
            const terrainCell = platform.biome != null ? platform.biome : (terrainBase + (era.visualIdentity?.terrainOffset || 0)) % 16;
            const usedExpandedTile = drawTiledSheetCell(ctx, assets.terrain, terrainCell, platform.x, platform.y, platform.w, platform.h, 96);
            if (!usedExpandedTile) {
                if (assets.tile) { if (!assets._tilePattern) assets._tilePattern = ctx.createPattern(assets.tile, 'repeat'); ctx.fillStyle = assets._tilePattern || '#444'; }
                else ctx.fillStyle = '#444';
                ctx.fillRect(platform.x, platform.y, platform.w, platform.h);
            }
            ctx.strokeStyle = era.accent;
            ctx.lineWidth = 3;
            ctx.strokeRect(platform.x, platform.y, platform.w, platform.h);
        });
    }
}

function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
