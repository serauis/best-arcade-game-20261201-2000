// LENTERA's world: the keeper, the shadows crawling to the lantern, the
// bullets, the embers, the waves. One fixed step at a time; every number
// it uses lives in config.js and every random draw comes from the seeded
// source, so one seed always replays the same game.

import {
  COMBO,
  EMBER,
  FIELD,
  FLAMES,
  KEEPER,
  LANTERN,
  POOL_SIZE,
  SHADOW_KINDS,
  STEP,
  WAVE,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_WAVE_CLEAR = 4;
export const EVENT_EMBER = 8;
export const EVENT_KILL = 16;
export const EVENT_SHOT = 32;

const TAU = Math.PI * 2;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/**
 * The spawn list for wave `n`: an ordered queue of { kind, delay }.
 * Wave 1 is a ring, wave 2 a spiral, wave 3 zigzag squads, wave 4 adds
 * the first brute, and later waves mix everything and grow.
 */
function planWave(n, rng) {
  const queue = [];
  const push = (kind, delay) => queue.push({ kind, delay });
  const ring = (kind, count, gap) => {
    for (let i = 0; i < count; i += 1) {
      push(kind, gap);
      queue[queue.length - 1].angle = (i / count) * TAU + rng.range(-0.1, 0.1);
    }
  };
  if (n === 1) {
    ring('wisp', 8, 0.9);
  } else if (n === 2) {
    for (let i = 0; i < 10; i += 1) {
      push('wisp', 0.7);
      queue[queue.length - 1].angle = (i / 10) * TAU + i * 0.35;
    }
    ring('darter', 4, 0.8);
  } else if (n === 3) {
    for (let squad = 0; squad < 4; squad += 1) {
      const base = rng.range(0, TAU);
      for (let i = 0; i < 3; i += 1) {
        push('wisp', i === 0 ? 0.8 : 0.25);
        queue[queue.length - 1].angle = base + rng.range(-0.12, 0.12);
      }
    }
    ring('darter', 6, 0.6);
  } else {
    const wisps = 8 + 2 * n;
    const darters = 2 * n;
    const brutes = Math.floor((n - 2) / 2);
    ring('wisp', wisps, Math.max(0.35, 0.8 - n * 0.04));
    ring('darter', darters, 0.55);
    for (let i = 0; i < brutes; i += 1) {
      push('brute', 1.2);
      queue[queue.length - 1].angle = rng.range(0, TAU);
    }
  }
  return queue;
}

export function createWorld(random) {
  const state = {
    keeper: { x: 640, y: 560, aimX: 640, aimY: 200, fireTimer: 0, invuln: 0 },
    bullets: [],
    shadows: [],
    embers: [],
    particles: [],
    floaters: [],
    flames: FLAMES,
    score: 0,
    wave: 1,
    combo: 0,
    comboTimer: 0,
    multiplier: 1,
    spawnQueue: [],
    spawnTimer: 0,
    waveState: 'fighting',
    banner: { text: '', timer: 0 },
    message: { text: '', timer: 0 },
    shake: 0,
    time: 0,
    over: false,
    kills: 0,
  };

  function spawnShadow(kind, angle) {
    const spec = SHADOW_KINDS[kind];
    // Spawn just outside the field's edge in this direction, so a shadow
    // always walks in visibly and never appears on top of the keeper.
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const edgeDist = Math.min(
      Math.abs(cos) < 1e-6 ? Infinity : FIELD.width / 2 / Math.abs(cos),
      Math.abs(sin) < 1e-6 ? Infinity : FIELD.height / 2 / Math.abs(sin),
    );
    const radius = edgeDist + 40 + random.range(0, 30);
    const x = LANTERN.x + Math.cos(angle) * radius;
    const y = LANTERN.y + Math.sin(angle) * radius;
    const speedScale = Math.min(1 + 0.04 * (state.wave - 1), 1.6);
    state.shadows.push({
      kind,
      x,
      y,
      hp: spec.hp,
      speed: spec.speed * speedScale,
      radius: spec.radius,
      points: spec.points,
      emberChance: spec.emberChance,
      wobble: random.range(0, TAU),
      wobbleSpeed: kind === 'darter' ? random.range(5, 7) : random.range(1.5, 2.5),
      wobbleAmp: kind === 'darter' ? 70 : 18,
    });
    if (state.shadows.length > POOL_SIZE) state.shadows.shift();
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = random.range(0, TAU);
      const power = random.range(0.3, 1) * speed;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * power,
        vy: Math.sin(angle) * power,
        life: random.range(0.3, 0.7),
        maxLife: 0.7,
        color,
        size: random.range(2, 5),
      });
    }
    if (state.particles.length > POOL_SIZE * 2) {
      state.particles.splice(0, state.particles.length - POOL_SIZE * 2);
    }
  }

  function floater(x, y, text, color) {
    state.floaters.push({ x, y, text, color, life: 1.1 });
  }

  function loseFlame(reason) {
    state.flames -= 1;
    state.shake = 0.45;
    state.combo = 0;
    state.multiplier = 1;
    state.message = { text: reason, timer: 2.2 };
    burst(LANTERN.x, LANTERN.y, '#ff5d7a', 22, 260);
    if (state.flames <= 0) {
      state.over = true;
      return EVENT_HIT | EVENT_OVER;
    }
    return EVENT_HIT;
  }

  function startWave(n) {
    state.wave = n;
    state.spawnQueue = planWave(n, random);
    state.spawnTimer = 0.6;
    state.waveState = 'fighting';
    state.banner = { text: `GELOMBANG ${n}`, timer: WAVE.bannerSeconds };
  }

  function reset() {
    state.keeper = { x: 640, y: 560, aimX: 640, aimY: 200, fireTimer: 0, invuln: 0 };
    state.bullets = [];
    state.shadows = [];
    state.embers = [];
    state.particles = [];
    state.floaters = [];
    state.flames = FLAMES;
    state.score = 0;
    state.wave = 1;
    state.combo = 0;
    state.comboTimer = 0;
    state.multiplier = 1;
    state.banner = { text: '', timer: 0 };
    state.message = { text: '', timer: 0 };
    state.shake = 0;
    state.time = 0;
    state.over = false;
    state.kills = 0;
    startWave(1);
  }

  /**
   * Advance the world one fixed step. `input` is { moveX, moveY, firing,
   * aimX, aimY, touchX, touchY }; `attract` runs the title-screen demo,
   * where shadows dissolve at the lantern instead of stealing flames.
   * Returns a bitmask of EVENT_* flags.
   */
  function step(dt, input, attract) {
    let events = EVENT_NONE;
    state.time += dt;
    if (state.message.timer > 0) state.message.timer -= dt;
    if (state.banner.timer > 0) state.banner.timer -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.combo = 0;
        state.multiplier = 1;
      }
    }

    // --- the keeper -------------------------------------------------------
    const keeper = state.keeper;
    if (keeper.invuln > 0) keeper.invuln -= dt;
    if (input.touchX !== null && input.touchX !== undefined) {
      const dx = input.touchX - keeper.x;
      const dy = input.touchY - keeper.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 12) {
        keeper.x += (dx / dist) * KEEPER.speed * dt;
        keeper.y += (dy / dist) * KEEPER.speed * dt;
      }
      keeper.aimX = input.aimX;
      keeper.aimY = input.aimY;
    } else {
      const length = Math.hypot(input.moveX, input.moveY) || 1;
      keeper.x += (input.moveX / length) * KEEPER.speed * dt;
      keeper.y += (input.moveY / length) * KEEPER.speed * dt;
      keeper.aimX = input.aimX;
      keeper.aimY = input.aimY;
    }
    keeper.x = Math.min(FIELD.width - 24, Math.max(24, keeper.x));
    keeper.y = Math.min(FIELD.height - 24, Math.max(24, keeper.y));

    // --- firing -----------------------------------------------------------
    keeper.fireTimer -= dt;
    if (input.firing && keeper.fireTimer <= 0 && !attract) {
      const dx = keeper.aimX - keeper.x;
      const dy = keeper.aimY - keeper.y;
      const length = Math.hypot(dx, dy) || 1;
      state.bullets.push({
        x: keeper.x + (dx / length) * (KEEPER.radius + 8),
        y: keeper.y + (dy / length) * (KEEPER.radius + 8),
        vx: (dx / length) * KEEPER.bulletSpeed,
        vy: (dy / length) * KEEPER.bulletSpeed,
        life: 1.1,
      });
      keeper.fireTimer = KEEPER.fireInterval;
      events |= EVENT_SHOT;
    }
    if (attract) {
      // The demo keeper circles the lantern and fires on its own.
      const angle = state.time * 0.5;
      keeper.x = LANTERN.x + Math.cos(angle) * 210;
      keeper.y = LANTERN.y + Math.sin(angle) * 210;
      keeper.fireTimer -= dt;
      if (keeper.fireTimer <= 0 && state.shadows.length > 0) {
        let nearest = state.shadows[0];
        for (const shadow of state.shadows) {
          if (distance(shadow.x, shadow.y, keeper.x, keeper.y) < distance(nearest.x, nearest.y, keeper.x, keeper.y)) nearest = shadow;
        }
        const dx = nearest.x - keeper.x;
        const dy = nearest.y - keeper.y;
        const length = Math.hypot(dx, dy) || 1;
        state.bullets.push({
          x: keeper.x + (dx / length) * (KEEPER.radius + 8),
          y: keeper.y + (dy / length) * (KEEPER.radius + 8),
          vx: (dx / length) * KEEPER.bulletSpeed,
          vy: (dy / length) * KEEPER.bulletSpeed,
          life: 1.1,
        });
        keeper.fireTimer = KEEPER.fireInterval;
      }
    }

    // --- bullets ---------------------------------------------------------
    for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
      const bullet = state.bullets[i];
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      bullet.life -= dt;
      let dead = bullet.life <= 0 || bullet.x < -20 || bullet.x > FIELD.width + 20 || bullet.y < -20 || bullet.y > FIELD.height + 20;
      if (!dead) {
        for (let j = state.shadows.length - 1; j >= 0; j -= 1) {
          const shadow = state.shadows[j];
          if (distance(bullet.x, bullet.y, shadow.x, shadow.y) < shadow.radius + KEEPER.bulletRadius) {
            shadow.hp -= 1;
            dead = true;
            if (shadow.hp <= 0) {
              state.shadows.splice(j, 1);
              state.kills += 1;
              state.combo += 1;
              state.comboTimer = COMBO.window;
              state.multiplier = Math.min(1 + Math.floor(state.combo / COMBO.perStep), COMBO.maxMultiplier);
              const gained = shadow.points * state.multiplier;
              state.score += gained;
              floater(shadow.x, shadow.y, `+${gained}`, '#ffd166');
              burst(shadow.x, shadow.y, '#b78cff', 10, 220);
              if (random.chance(shadow.emberChance)) {
                state.embers.push({ x: shadow.x, y: shadow.y, vx: 0, vy: 0 });
              }
              events |= EVENT_KILL;
            }
            break;
          }
        }
      }
      if (dead) state.bullets.splice(i, 1);
    }

    // --- spawning ---------------------------------------------------------
    if (state.spawnQueue.length > 0) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        const next = state.spawnQueue.shift();
        spawnShadow(next.kind, next.angle ?? random.range(0, TAU));
        state.spawnTimer = Math.max(WAVE.minInterval, WAVE.spawnInterval * Math.pow(WAVE.intervalScale, state.wave - 1));
      }
    }

    // --- shadows crawl to the lantern ------------------------------------
    for (let i = state.shadows.length - 1; i >= 0; i -= 1) {
      const shadow = state.shadows[i];
      shadow.wobble += shadow.wobbleSpeed * dt;
      const dx = LANTERN.x - shadow.x;
      const dy = LANTERN.y - shadow.y;
      const length = Math.hypot(dx, dy) || 1;
      const px = -dy / length;
      const py = dx / length;
      const sway = Math.sin(shadow.wobble) * shadow.wobbleAmp * dt;
      shadow.x += (dx / length) * shadow.speed * dt + px * sway;
      shadow.y += (dy / length) * shadow.speed * dt + py * sway;

      const toLantern = distance(shadow.x, shadow.y, LANTERN.x, LANTERN.y);
      if (toLantern < LANTERN.radius + shadow.radius - 6) {
        state.shadows.splice(i, 1);
        if (attract) {
          burst(shadow.x, shadow.y, '#7b4fd0', 8, 160);
        } else {
          events |= loseFlame('Bayangan mencapai lentera!');
        }
        continue;
      }
      if (!attract && keeper.invuln <= 0 && distance(shadow.x, shadow.y, keeper.x, keeper.y) < shadow.radius + KEEPER.radius - 2) {
        state.shadows.splice(i, 1);
        keeper.invuln = KEEPER.invulnerable;
        burst(keeper.x, keeper.y, '#4fe3d0', 14, 240);
        events |= loseFlame('Bayangan menyentuhmu!');
      }
    }

    // --- embers drift home -------------------------------------------------
    for (let i = state.embers.length - 1; i >= 0; i -= 1) {
      const ember = state.embers[i];
      const dx = LANTERN.x - ember.x;
      const dy = LANTERN.y - ember.y;
      const length = Math.hypot(dx, dy) || 1;
      ember.x += (dx / length) * EMBER.driftSpeed * dt;
      ember.y += (dy / length) * EMBER.driftSpeed * dt;
      if (distance(ember.x, ember.y, LANTERN.x, LANTERN.y) < LANTERN.radius + 6) {
        state.embers.splice(i, 1);
        state.score += EMBER.lanternPoints;
        burst(ember.x, ember.y, '#ffb347', 6, 120);
        continue;
      }
      if (distance(ember.x, ember.y, keeper.x, keeper.y) < EMBER.catchRadius + KEEPER.radius) {
        state.embers.splice(i, 1);
        const brave = distance(keeper.x, keeper.y, LANTERN.x, LANTERN.y) < EMBER.braveRadius;
        const gained = brave ? EMBER.bravePoints : EMBER.points;
        state.score += gained;
        floater(keeper.x, keeper.y - 24, brave ? `BARA BERANI +${gained}` : `+${gained}`, '#ff8c42');
        burst(keeper.x, keeper.y, '#ff8c42', 8, 180);
        events |= EVENT_EMBER;
      }
    }

    // --- particles and floaters -------------------------------------------
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
      const f = state.floaters[i];
      f.y -= 34 * dt;
      f.life -= dt;
      if (f.life <= 0) state.floaters.splice(i, 1);
    }

    // --- wave clear --------------------------------------------------------
    if (!state.over && state.waveState === 'fighting' && state.spawnQueue.length === 0 && state.shadows.length === 0) {
      state.score += WAVE.clearBonus;
      state.waveState = 'banner';
      state.banner = { text: `GELOMBANG ${state.wave} SELESAI  +${WAVE.clearBonus}`, timer: WAVE.bannerSeconds };
      events |= EVENT_WAVE_CLEAR;
    }
    if (state.waveState === 'banner' && state.banner.timer <= 0) {
      startWave(state.wave + 1);
    }

    return events;
  }

  reset();
  return { state, reset, step, startWave };
}
