// LENTERA's painter: one canvas, one fixed 1280x720 playfield scaled to
// the window. Everything is drawn in code — the night, the lantern's
// glow, the keeper, the shadows, the HUD and every screen — so the game
// ships no image files at all.

import { EMBER, FIELD, FONT, LANTERN, PALETTE } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;

/** The fixed night sky: same stars every game, so screenshots are stable. */
const STARS = (() => {
  const rng = createRandom(20261201);
  const stars = [];
  for (let i = 0; i < 110; i += 1) {
    stars.push({
      x: rng.range(0, FIELD.width),
      y: rng.range(0, FIELD.height),
      radius: rng.range(0.6, 2.1),
      phase: rng.range(0, TAU),
    });
  }
  return stars;
})();

function flamePath(ctx, x, y, size) {
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.bezierCurveTo(x + size * 0.55, y - size * 0.35, x + size * 0.5, y + size * 0.45, x, y + size * 0.55);
  ctx.bezierCurveTo(x - size * 0.5, y + size * 0.45, x - size * 0.55, y - size * 0.35, x, y - size);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
  }
  resize();
  window.addEventListener('resize', resize);

  function text(str, x, y, size, color, align = 'center', weight = 700) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function drawBackground(time) {
    const gradient = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.nightEdge);
    gradient.addColorStop(1, PALETTE.night);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const star of STARS) {
      const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(time * 0.7 + star.phase));
      ctx.globalAlpha = twinkle * 0.8;
      ctx.fillStyle = '#dfe6ff';
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.radius, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawLanternGlow(time) {
    const flicker = 0.85 + 0.15 * Math.sin(time * 7) * Math.sin(time * 3.1);
    const glow = ctx.createRadialGradient(LANTERN.x, LANTERN.y, 10, LANTERN.x, LANTERN.y, 300 * flicker);
    glow.addColorStop(0, 'rgba(255, 179, 71, 0.34)');
    glow.addColorStop(0.5, 'rgba(255, 179, 71, 0.10)');
    glow.addColorStop(1, 'rgba(255, 179, 71, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(LANTERN.x - 320, LANTERN.y - 320, 640, 640);
    // The brave-ember ring: catching an ember inside this dashed circle pays triple.
    ctx.save();
    ctx.setLineDash([8, 10]);
    ctx.strokeStyle = 'rgba(255, 179, 71, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(LANTERN.x, LANTERN.y, EMBER.braveRadius, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  function drawLantern(time) {
    // Stone base.
    ctx.fillStyle = '#2a2f42';
    ctx.beginPath();
    ctx.moveTo(LANTERN.x - 34, LANTERN.y + 52);
    ctx.lineTo(LANTERN.x + 34, LANTERN.y + 52);
    ctx.lineTo(LANTERN.x + 26, LANTERN.y + 30);
    ctx.lineTo(LANTERN.x - 26, LANTERN.y + 30);
    ctx.closePath();
    ctx.fill();
    // Glass and flame.
    const flicker = Math.sin(time * 9) * 2 + Math.sin(time * 5.3) * 1.5;
    const glass = ctx.createLinearGradient(LANTERN.x, LANTERN.y - 40, LANTERN.x, LANTERN.y + 30);
    glass.addColorStop(0, '#ffe9a8');
    glass.addColorStop(1, '#ff8c42');
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.arc(LANTERN.x, LANTERN.y, LANTERN.radius - 8, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.lanternCore;
    flamePath(ctx, LANTERN.x, LANTERN.y - 2 + flicker * 0.4, 22 + flicker * 0.3);
    ctx.fill();
    // Iron cap.
    ctx.fillStyle = '#1d2233';
    ctx.beginPath();
    ctx.moveTo(LANTERN.x - 30, LANTERN.y - 34);
    ctx.lineTo(LANTERN.x + 30, LANTERN.y - 34);
    ctx.lineTo(LANTERN.x + 18, LANTERN.y - 52);
    ctx.lineTo(LANTERN.x - 18, LANTERN.y - 52);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a4157';
    ctx.fillRect(LANTERN.x - 3, LANTERN.y - 62, 6, 12);
  }

  function drawKeeper(keeper, time) {
    if (keeper.invuln > 0 && Math.floor(time * 14) % 2 === 0) return;
    const flap = Math.sin(time * 14) * 0.45;
    ctx.save();
    ctx.translate(keeper.x, keeper.y);
    const aimAngle = Math.atan2(keeper.aimY - keeper.y, keeper.aimX - keeper.x);
    ctx.rotate(aimAngle);
    // Wings.
    ctx.fillStyle = PALETTE.keeperGlow;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.ellipse(-4, -16, 16, 7 + flap * 6, -0.5 - flap, 0, TAU);
    ctx.ellipse(-4, 16, 16, 7 + flap * 6, 0.5 + flap, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    // Body.
    const body = ctx.createRadialGradient(-2, -2, 2, 0, 0, 18);
    body.addColorStop(0, PALETTE.keeperGlow);
    body.addColorStop(1, PALETTE.keeper);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, TAU);
    ctx.fill();
    // Eyes look where the keeper aims.
    ctx.fillStyle = '#0b0e1a';
    ctx.beginPath();
    ctx.arc(7, -5, 2.6, 0, TAU);
    ctx.arc(7, 5, 2.6, 0, TAU);
    ctx.fill();
    // Aim tick.
    ctx.strokeStyle = 'rgba(79, 227, 208, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(30, 0);
    ctx.stroke();
    ctx.restore();
  }

  function drawShadow(shadow) {
    ctx.save();
    ctx.translate(shadow.x, shadow.y);
    const spikes = shadow.kind === 'brute' ? 11 : 9;
    ctx.beginPath();
    for (let i = 0; i <= spikes * 2; i += 1) {
      const angle = (i / (spikes * 2)) * TAU + shadow.wobble * 0.4;
      const radius = i % 2 === 0 ? shadow.radius : shadow.radius * 0.72;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    const fill = ctx.createRadialGradient(-4, -5, 2, 0, 0, shadow.radius + 4);
    fill.addColorStop(0, PALETTE.shadow);
    fill.addColorStop(1, PALETTE.shadowDark);
    ctx.fillStyle = fill;
    ctx.fill();
    // Eyes stare at the lantern.
    const look = Math.atan2(LANTERN.y - shadow.y, LANTERN.x - shadow.x);
    const ex = Math.cos(look);
    const ey = Math.sin(look);
    ctx.fillStyle = PALETTE.shadowEye;
    for (const side of [-1, 1]) {
      const px = ex * 4 - ey * side * 6;
      const py = ey * 4 + ex * side * 6;
      ctx.beginPath();
      ctx.arc(px, py, shadow.kind === 'brute' ? 4 : 3, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    if (shadow.kind === 'brute' && shadow.hp < 3) {
      ctx.fillStyle = 'rgba(255, 93, 122, 0.9)';
      for (let i = 0; i < shadow.hp; i += 1) {
        ctx.fillRect(shadow.x - 16 + i * 12, shadow.y - shadow.radius - 14, 9, 4);
      }
    }
  }

  function drawBullets(bullets) {
    for (const bullet of bullets) {
      ctx.fillStyle = 'rgba(255, 209, 102, 0.3)';
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, 11, 0, TAU);
      ctx.fill();
      ctx.fillStyle = PALETTE.bullet;
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, 5, 0, TAU);
      ctx.fill();
    }
  }

  function drawEmbers(embers, time) {
    for (const ember of embers) {
      const pulse = 1 + 0.18 * Math.sin(time * 6 + ember.x);
      ctx.fillStyle = 'rgba(255, 140, 66, 0.3)';
      ctx.beginPath();
      ctx.arc(ember.x, ember.y, 14 * pulse, 0, TAU);
      ctx.fill();
      ctx.save();
      ctx.translate(ember.x, ember.y);
      ctx.rotate(Math.PI / 4 + time * 0.8);
      ctx.fillStyle = PALETTE.ember;
      ctx.fillRect(-6 * pulse, -6 * pulse, 12 * pulse, 12 * pulse);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(-3 * pulse, -3 * pulse, 6 * pulse, 6 * pulse);
      ctx.restore();
    }
  }

  function drawParticles(particles) {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawFloaters(floaters) {
    for (const f of floaters) {
      ctx.globalAlpha = Math.min(1, f.life / 0.5);
      text(f.text, f.x, f.y, 17, f.color, 'center', 800);
    }
    ctx.globalAlpha = 1;
  }

  function drawHud(state) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, FIELD.width, 64);
    ctx.fillStyle = 'rgba(255, 179, 71, 0.25)';
    ctx.fillRect(0, 64, FIELD.width, 2);
    // Lives: the lantern's flames, top left.
    text('NYALA', 28, 18, 11, PALETTE.muted, 'left', 700);
    for (let i = 0; i < 3; i += 1) {
      const x = 40 + i * 34;
      const y = 42;
      if (i < state.flames) {
        ctx.fillStyle = '#ffb347';
        flamePath(ctx, x, y, 11);
        ctx.fill();
        ctx.fillStyle = '#ffe9a8';
        flamePath(ctx, x, y + 2, 5);
        ctx.fill();
      } else {
        ctx.strokeStyle = 'rgba(154, 163, 184, 0.5)';
        ctx.lineWidth = 2;
        flamePath(ctx, x, y, 11);
        ctx.stroke();
      }
    }
    // Score, top centre.
    text('SKOR', FIELD.width / 2, 18, 11, PALETTE.muted, 'center', 700);
    text(String(state.score), FIELD.width / 2, 44, 30, PALETTE.text, 'center', 800);
    // Wave, top right.
    text('GELOMBANG', FIELD.width - 28, 18, 11, PALETTE.muted, 'right', 700);
    text(String(state.wave), FIELD.width - 28, 44, 30, PALETTE.text, 'right', 800);
    // Combo under the score.
    if (state.multiplier > 1) {
      text(`KOMBO x${state.multiplier}`, FIELD.width / 2, 84, 16, PALETTE.bullet, 'center', 800);
    }
    // Death reason / notice, under the top bar.
    if (state.message.timer > 0) {
      ctx.globalAlpha = Math.min(1, state.message.timer);
      text(state.message.text, FIELD.width / 2, 108, 20, PALETTE.danger, 'center', 800);
      ctx.globalAlpha = 1;
    }
    // Wave banner, centre screen.
    if (state.banner.timer > 0) {
      ctx.globalAlpha = Math.min(1, state.banner.timer / 0.6);
      text(state.banner.text, FIELD.width / 2, FIELD.height / 2 - 120, 44, PALETTE.lanternGlow, 'center', 800);
      ctx.globalAlpha = 1;
    }
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(5, 7, 14, 0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('LENTERA', FIELD.width / 2, 190, 96, PALETTE.lanternGlow, 'center', 900);
    text('PENJAGA API TERAKHIR', FIELD.width / 2, 252, 26, PALETTE.text, 'center', 700);
    text('Desa ini hanya punya satu cahaya tersisa.', FIELD.width / 2, 316, 20, PALETTE.text, 'center', 500);
    text('Bayangan merayap dari gelap untuk memadamkannya. Kamu penjaganya.', FIELD.width / 2, 344, 20, PALETTE.text, 'center', 500);
    text('Tangkap bara dekat lentera untuk +75 BARA BERANI.', FIELD.width / 2, 372, 20, PALETTE.bullet, 'center', 700);
    text('GERAK  WASD / Panah      TEMBAK  Mouse / Spasi', FIELD.width / 2, 440, 18, PALETTE.muted, 'center', 700);
    text('Klik atau tekan Spasi untuk mulai', FIELD.width / 2, 500, 22, PALETTE.text, 'center', 800);
    if (best > 0) text(`TERBAIK  ${best}`, FIELD.width / 2, 548, 18, PALETTE.muted, 'center', 700);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(5, 7, 14, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('JEDA', FIELD.width / 2, FIELD.height / 2 - 20, 56, PALETTE.text, 'center', 900);
    text('Tekan P untuk lanjut', FIELD.width / 2, FIELD.height / 2 + 40, 20, PALETTE.muted, 'center', 700);
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(5, 7, 14, 0.8)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('CAHAYA PADAM', FIELD.width / 2, 240, 64, PALETTE.danger, 'center', 900);
    text('Lentera terakhir desa telah padam.', FIELD.width / 2, 296, 20, PALETTE.muted, 'center', 500);
    text('SKOR AKHIR', FIELD.width / 2, 360, 14, PALETTE.muted, 'center', 700);
    text(String(state.score), FIELD.width / 2, 404, 54, PALETTE.text, 'center', 800);
    text(`TERBAIK  ${best}      GELOMBANG  ${state.wave}`, FIELD.width / 2, 462, 18, PALETTE.muted, 'center', 700);
    text('Tekan R atau klik untuk menyalakan lagi', FIELD.width / 2, 524, 22, PALETTE.text, 'center', 800);
  }

  function draw(state, screen, best) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const scale = Math.min(canvas.width / dpr / FIELD.width, canvas.height / dpr / FIELD.height);
    const offsetX = (canvas.width / dpr - FIELD.width * scale) / 2;
    const offsetY = (canvas.height / dpr - FIELD.height * scale) / 2;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#05070e';
    ctx.fillRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offsetX, dpr * offsetY);
    if (state.shake > 0) {
      const amount = state.shake * 18;
      ctx.translate((Math.random() - 0.5) * amount, (Math.random() - 0.5) * amount);
    }
    drawBackground(state.time);
    drawLanternGlow(state.time);
    drawLantern(state.time);
    drawEmbers(state.embers, state.time);
    for (const shadow of state.shadows) drawShadow(shadow);
    drawBullets(state.bullets);
    drawKeeper(state.keeper, state.time);
    drawParticles(state.particles);
    drawFloaters(state.floaters);
    drawHud(state);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best);
  }

  return { draw };
}
