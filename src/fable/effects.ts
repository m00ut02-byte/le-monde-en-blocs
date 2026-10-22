// Effets : étoile, halos, éclats, gouttes, ondes, bulles. Tous déterministes.
import { TAU, hash, clamp, Vec } from './util';

const sprites = new Map<string, HTMLCanvasElement>();
/** Halo radial pré-rendu (256 px) pour une couleur donnée. */
export function glowSprite(color: string) {
  let c = sprites.get(color);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d')!;
    const rg = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    rg.addColorStop(0, color);
    rg.addColorStop(0.25, color.replace(/[\d.]+\)$/, '0.55)'));
    rg.addColorStop(0.6, color.replace(/[\d.]+\)$/, '0.12)'));
    rg.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
    g.fillStyle = rg;
    g.fillRect(0, 0, 256, 256);
    sprites.set(color, c);
  }
  return c;
}

/** Halo additif. `color` au format rgba(r,g,b,1). */
export function drawGlow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha = 1) {
  if (alpha <= 0.002 || r <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = clamp(alpha);
  ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

export function starPath(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rotation: number, inner = 0.5) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = rotation - Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * inner;
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/** Éclat à 4 branches. */
export function drawSparkle(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, alpha: number, rotation = 0, color = '#fff6d6') {
  if (alpha <= 0.002) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.globalAlpha = clamp(alpha);
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.lineTo(Math.cos(a) * size, Math.sin(a) * size);
    const b = a + Math.PI / 4;
    ctx.lineTo(Math.cos(b) * size * 0.16, Math.sin(b) * size * 0.16);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** L'étoile tombée : halo chaud, corps à 5 branches arrondi, cœur blanc, éclats tournants. */
export function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, t: number, glow = 1, alpha = 1) {
  if (alpha <= 0.002) return;
  const pulse = 1 + 0.06 * Math.sin(t * 0.35) + 0.03 * Math.sin(t * 0.9 + 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  drawGlow(ctx, x, y, r * 7 * glow * pulse, 'rgba(255,150,60,1)', 0.55 * alpha);
  drawGlow(ctx, x, y, r * 3.2 * pulse, 'rgba(255,215,130,1)', 0.9 * alpha);
  const rot = Math.sin(t * 0.05) * 0.15;
  ctx.lineJoin = 'round';
  starPath(ctx, x, y, r * pulse, rot, 0.52);
  ctx.fillStyle = '#ffd36a';
  ctx.strokeStyle = '#ffb347';
  ctx.lineWidth = r * 0.28;
  ctx.stroke();
  ctx.fill();
  starPath(ctx, x, y, r * 0.62 * pulse, rot, 0.5);
  ctx.fillStyle = '#fff3c4';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.22, 0, TAU);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  // éclats
  for (let i = 0; i < 3; i++) {
    const a = t * 0.07 * (i % 2 ? 1 : -1) + i * 2.1;
    const dist = r * (1.5 + 0.5 * Math.sin(t * 0.13 + i * 1.7));
    const s = r * (0.35 + 0.2 * Math.sin(t * 0.3 + i));
    drawSparkle(ctx, x + Math.cos(a) * dist, y + Math.sin(a) * dist, s, 0.8 * alpha, t * 0.04 + i);
  }
  ctx.restore();
}

export type Droplet = { ax: number; ay: number; vx: number; vy: number; r: number; life: number; hue: number };
/** Jet de gouttes déterministe. dir = angle moyen (rad, -π/2 = vers le haut). */
export function makeDroplets(seed: number, n: number, dir: number, spread: number, speed: number, size = 1): Droplet[] {
  const out: Droplet[] = [];
  for (let i = 0; i < n; i++) {
    const a = dir + (hash(i, seed) - 0.5) * spread;
    const sp = speed * (0.35 + hash(i, seed + 1) ** 0.7 * 0.9);
    out.push({ ax: (hash(i, seed + 2) - 0.5) * 30, ay: (hash(i, seed + 3) - 0.5) * 10, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: size * (2.5 + hash(i, seed + 4) ** 2 * 9), life: 18 + hash(i, seed + 5) * 24, hue: hash(i, seed + 6) });
  }
  return out;
}
/** Dessine les gouttes à dt images après l'émission (balistique + traînée). */
export function drawDroplets(ctx: CanvasRenderingContext2D, d: Droplet[], ox: number, oy: number, dt: number, g = 1.7, surfaceY?: number) {
  if (dt < 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (const p of d) {
    if (dt > p.life) continue;
    const x = ox + p.ax + p.vx * dt, y = oy + p.ay + p.vy * dt + 0.5 * g * dt * dt;
    if (surfaceY !== undefined && y > surfaceY + 6 && dt > 4) continue; // retombée dans l'eau
    const k = 1 - dt / p.life;
    const vyn = p.vy + g * dt;
    const px = x - p.vx * 0.55, py = y - vyn * 0.55;
    ctx.globalAlpha = 0.9 * k;
    ctx.strokeStyle = p.hue > 0.6 ? '#e8fbff' : '#bfe9f5';
    ctx.lineWidth = p.r * (0.6 + 0.4 * k);
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
    ctx.fillStyle = '#f4fdff';
    ctx.beginPath(); ctx.arc(x, y, p.r * (0.55 + 0.45 * k), 0, TAU); ctx.fill();
  }
  ctx.restore();
}

/** Ondes concentriques (ellipses aplaties) depuis t0. */
export function drawRipples(ctx: CanvasRenderingContext2D, x: number, y: number, t0: number, f: number, count = 4, maxR = 420, speed = 1, squash = 0.22) {
  const dt = f - t0;
  if (dt < 0) return;
  ctx.save();
  ctx.lineWidth = 2.5;
  for (let i = 0; i < count; i++) {
    const age = dt - i * 7;
    if (age < 0) continue;
    const r = age * 9 * speed + 10;
    if (r > maxR) continue;
    const a = clamp(1 - r / maxR) * 0.55 * (i === 0 ? 1 : 0.7);
    ctx.strokeStyle = `rgba(230,246,255,${a})`;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * squash, 0, 0, TAU); ctx.stroke();
  }
  ctx.restore();
}

export function drawBubble(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, alpha: number) {
  if (alpha <= 0.01) return;
  ctx.globalAlpha = alpha;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = 'rgba(200,240,255,0.16)'; ctx.fill();
  ctx.strokeStyle = 'rgba(225,250,255,0.85)'; ctx.lineWidth = Math.max(1, r * 0.16); ctx.stroke();
  ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.38, r * 0.22, 0, TAU);
  ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill();
  ctx.globalAlpha = 1;
}

/** Mousse : disque de petites bulles blanches qui s'étalent et s'effacent. */
export function drawFoam(ctx: CanvasRenderingContext2D, x: number, y: number, t0: number, f: number, seed: number, n = 26, spread = 160, squash = 0.3) {
  const dt = f - t0;
  if (dt < 0 || dt > 40) return;
  const k = dt / 40;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const a = hash(i, seed) * TAU, rr = (0.2 + hash(i, seed + 1) * 0.8) * spread * (0.3 + 0.7 * Math.sqrt(k));
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * squash;
    const r = (3 + hash(i, seed + 2) * 9) * (1 - 0.5 * k);
    ctx.globalAlpha = 0.6 * (1 - k) * (0.6 + 0.4 * hash(i, seed + 3));
    ctx.fillStyle = '#e4f7ff';
    ctx.beginPath(); ctx.arc(px, py, r, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

export const polar = (x: number, y: number, a: number, r: number): Vec => ({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r });
