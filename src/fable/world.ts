// Le monde : ciel, forêt de pins, lac (surface y = 0), forêt de kelp, fond marin, poissons, neige marine.
// Toutes les données sont générées une fois, de façon déterministe.
import { rng, hash, TAU, clamp, lerp, smoothstep, noise1, Vec } from './util';
import { drawGlow, drawSparkle, glowSprite } from './effects';

export const SURF = 0;
export const BED = 2480;
export type View = { x0: number; y0: number; x1: number; y1: number; zoom: number };

export const waveY = (x: number, f: number) => 5 * Math.sin(x / 95 + f * 0.11) + 3.2 * Math.sin(x / 41 - f * 0.19) + 1.5 * Math.sin(x / 17 + f * 0.31);

// ---------------------------------------------------------------- ciel
const r1 = rng(101);
type Star = { x: number; y: number; r: number; k: number; ph: number; tint: number };
const STARS: Star[] = [];
for (let i = 0; i < 1500; i++) {
  const big = r1() < 0.06;
  STARS.push({ x: -1400 + r1() * 3600, y: -3600 + r1() * 3650, r: big ? 2.2 + r1() * 2.2 : 0.7 + r1() * 1.6, k: 0.06 + r1() * 0.25, ph: r1() * TAU, tint: r1() });
}
// voie lactée : bande diagonale de (−700,−3400) vers (1700,−500)
const MW_A = { x: -700, y: -3300 }, MW_B = { x: 1900, y: -300 };
const MW: Star[] = [];
for (let i = 0; i < 1500; i++) {
  const t = r1();
  const g = (r1() + r1() + r1() - 1.5) * 220;
  const dx = MW_B.x - MW_A.x, dy = MW_B.y - MW_A.y, l = Math.hypot(dx, dy);
  const nx = -dy / l, ny = dx / l;
  MW.push({ x: MW_A.x + dx * t + nx * g, y: MW_A.y + dy * t + ny * g, r: 0.6 + r1() * 1.3, k: 0.1 + r1() * 0.3, ph: r1() * TAU, tint: r1() });
}
export const MOON = { x: 150, y: -1980, r: 115 };

export function drawSky(ctx: CanvasRenderingContext2D, f: number, v: View) {
  // fond
  const g = ctx.createLinearGradient(0, -3600, 0, 0);
  g.addColorStop(0, '#040513');
  g.addColorStop(0.45, '#0a0d2c');
  g.addColorStop(0.85, '#121a44');
  g.addColorStop(1, '#1c2b58');
  ctx.fillStyle = g;
  ctx.fillRect(v.x0 - 10, Math.min(v.y0, -3600) - 10, v.x1 - v.x0 + 20, 20 - Math.min(v.y0, -3600));
  // voie lactée : nappes douces
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    ctx.strokeStyle = t < 0.5 ? '#6a74d8' : t < 0.8 ? '#9a8ae6' : '#dccfff';
    ctx.globalAlpha = 0.016 + 0.012 * t;
    ctx.lineWidth = 760 - 640 * t;
    ctx.beginPath(); ctx.moveTo(MW_A.x, MW_A.y); ctx.quadraticCurveTo(700 + 60 * Math.sin(i), -2300, MW_B.x, MW_B.y); ctx.stroke();
  }
  // nébulosités colorées
  ctx.globalAlpha = 1;
  drawGlow(ctx, 300, -2600, 700, 'rgba(120,70,190,1)', 0.22);
  drawGlow(ctx, 1200, -1300, 600, 'rgba(40,120,170,1)', 0.2);
  drawGlow(ctx, -300, -900, 500, 'rgba(160,80,120,1)', 0.12);
  ctx.restore();
  // étoiles
  const tw = (s: Star) => 0.55 + 0.45 * Math.sin(f * s.k + s.ph);
  ctx.save();
  for (const s of MW) {
    if (s.x < v.x0 || s.x > v.x1 || s.y < v.y0 || s.y > v.y1) continue;
    ctx.globalAlpha = 0.6 * tw(s);
    ctx.fillStyle = s.tint > 0.7 ? '#ffe9c9' : '#dfe8ff';
    ctx.fillRect(s.x, s.y, s.r, s.r);
  }
  for (const s of STARS) {
    if (s.x < v.x0 - 20 || s.x > v.x1 + 20 || s.y < v.y0 - 20 || s.y > v.y1 + 20) continue;
    const a = tw(s);
    ctx.globalAlpha = a;
    ctx.fillStyle = s.tint > 0.8 ? '#ffe3b8' : s.tint < 0.15 ? '#bcd4ff' : '#ffffff';
    if (s.r > 2.2) {
      drawGlow(ctx, s.x, s.y, s.r * 7, 'rgba(200,215,255,1)', 0.5 * a);
      ctx.globalAlpha = a;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 0.8, 0, TAU); ctx.fill();
      if (s.r > 3.6) drawSparkle(ctx, s.x, s.y, s.r * 5, 0.5 * a, f * 0.01 + s.ph);
    } else {
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 0.75, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
  // lune (croissant)
  const m = MOON;
  drawGlow(ctx, m.x + m.r * 0.35, m.y, m.r * 6, 'rgba(255,240,200,1)', 0.35);
  drawGlow(ctx, m.x + m.r * 0.4, m.y, m.r * 2.2, 'rgba(255,245,220,1)', 0.5);
  ctx.save();
  ctx.beginPath();
  ctx.arc(m.x, m.y, m.r, -Math.PI / 2, Math.PI / 2, false);
  ctx.arc(m.x - m.r * 0.42, m.y, m.r * 0.86, Math.PI / 2, -Math.PI / 2, true);
  ctx.closePath();
  ctx.fillStyle = '#fbf4de';
  ctx.fill();
  // cratères
  ctx.clip();
  ctx.fillStyle = 'rgba(190,175,140,0.35)';
  for (const [cx, cy, cr] of [[0.55, -0.3, 0.14], [0.7, 0.25, 0.1], [0.45, 0.55, 0.08], [0.8, -0.05, 0.06]]) {
    ctx.beginPath(); ctx.arc(m.x + cx * m.r, m.y + cy * m.r, cr * m.r, 0, TAU); ctx.fill();
  }
  ctx.restore();
  // lueur d'horizon
  const hg = ctx.createLinearGradient(0, -700, 0, 0);
  hg.addColorStop(0, 'rgba(90,140,190,0)');
  hg.addColorStop(1, 'rgba(90,150,190,0.28)');
  ctx.fillStyle = hg;
  ctx.fillRect(v.x0 - 10, -700, v.x1 - v.x0 + 20, 700);
}

// ---------------------------------------------------------------- pins (silhouette à l'horizon)
const r2 = rng(202);
type Pine = { x: number; h: number; w: number; layer: number };
const PINES: Pine[] = [];
for (let x = -1800; x < 2600; x += 22 + r2() * 30) PINES.push({ x, h: 110 + r2() * 230, w: 34 + r2() * 40, layer: r2() < 0.45 ? 0 : 1 });
PINES.sort((a, b) => a.layer - b.layer);

export function drawPines(ctx: CanvasRenderingContext2D, v: View, f: number) {
  if (v.y0 > 40 || v.y1 < -420) return;
  // brume
  const mg = ctx.createLinearGradient(0, -260, 0, 10);
  mg.addColorStop(0, 'rgba(120,160,200,0)');
  mg.addColorStop(1, 'rgba(120,160,200,0.22)');
  for (const layer of [0, 1]) {
    ctx.fillStyle = layer === 0 ? '#0b1536' : '#060b22';
    ctx.beginPath();
    for (const p of PINES) {
      if (p.layer !== layer || p.x < v.x0 - 100 || p.x > v.x1 + 100) continue;
      const h = p.h * (layer === 0 ? 0.75 : 1), w = p.w;
      const sway = Math.sin(f * 0.03 + p.x) * 1.5;
      ctx.moveTo(p.x - w, 6);
      // sapin : 3 étages
      for (let k = 0; k < 3; k++) {
        const yk = -h * (0.33 * k), wk = w * (1 - 0.22 * k);
        ctx.lineTo(p.x - wk, yk);
        ctx.lineTo(p.x - wk * 0.35, yk - h * 0.2);
      }
      ctx.lineTo(p.x + sway, -h - 10);
      for (let k = 2; k >= 0; k--) {
        const yk = -h * (0.33 * k), wk = w * (1 - 0.22 * k);
        ctx.lineTo(p.x + wk * 0.35, yk - h * 0.2);
        ctx.lineTo(p.x + wk, yk);
      }
      ctx.lineTo(p.x + w, 6);
    }
    ctx.fill();
    if (layer === 0) { ctx.fillStyle = mg; ctx.fillRect(v.x0 - 10, -260, v.x1 - v.x0 + 20, 270); }
  }
}

// ---------------------------------------------------------------- sous l'eau
export function drawWaterBase(ctx: CanvasRenderingContext2D, v: View) {
  const g = ctx.createLinearGradient(0, 0, 0, 3200);
  g.addColorStop(0, '#1a7382');
  g.addColorStop(0.12, '#135a6e');
  g.addColorStop(0.4, '#0a3550');
  g.addColorStop(0.75, '#061d33');
  g.addColorStop(1, '#030d1c');
  ctx.fillStyle = g;
  ctx.fillRect(v.x0 - 10, -20, v.x1 - v.x0 + 20, 3300);
}

const RAYS = Array.from({ length: 11 }, (_, i) => ({ x: -500 + i * 230 + hash(i, 5) * 120, w: 70 + hash(i, 6) * 120, k: 0.012 + hash(i, 7) * 0.012, ph: hash(i, 8) * TAU, a: 0.7 + hash(i, 9) * 0.5 }));
let rayCanvas: HTMLCanvasElement | null = null;
/** Rayons de lumière (god rays) : calque quart de résolution flouté, additif. */
export function drawRays(ctx: CanvasRenderingContext2D, f: number, v: View, strength: number, cam: { x: number; y: number; zoom: number }, W: number, H: number) {
  if (strength <= 0.01 || v.y1 < 0 || v.y0 > 1900) return;
  if (!rayCanvas) { rayCanvas = document.createElement('canvas'); rayCanvas.width = W / 4; rayCanvas.height = H / 4; }
  const rc = rayCanvas.getContext('2d')!;
  rc.setTransform(1, 0, 0, 1, 0, 0);
  rc.clearRect(0, 0, rc.canvas.width, rc.canvas.height);
  const z = cam.zoom / 4;
  rc.setTransform(z, 0, 0, z, rc.canvas.width / 2 - cam.x * z, rc.canvas.height / 2 - cam.y * z);
  rc.globalCompositeOperation = 'lighter';
  for (const r of RAYS) {
    const sx = r.x + Math.sin(f * r.k + r.ph) * 90;
    const tilt = 0.28 + Math.sin(f * r.k * 0.7 + r.ph) * 0.08;
    const top = -40, bot = 2000;
    const wTop = r.w * (0.9 + 0.3 * Math.sin(f * 0.03 + r.ph)), wBot = r.w * 3.2;
    const g = rc.createLinearGradient(0, top, 0, bot);
    const a = 0.26 * r.a * strength * (0.8 + 0.2 * Math.sin(f * 0.05 + r.ph));
    g.addColorStop(0, `rgba(200,245,255,${a})`);
    g.addColorStop(0.35, `rgba(150,220,240,${a * 0.5})`);
    g.addColorStop(1, 'rgba(100,180,220,0)');
    rc.fillStyle = g;
    rc.beginPath();
    rc.moveTo(sx - wTop, top);
    rc.lineTo(sx + wTop, top);
    rc.lineTo(sx + wBot + tilt * (bot - top), bot);
    rc.lineTo(sx - wBot + tilt * (bot - top), bot);
    rc.closePath();
    rc.fill();
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'lighter';
  ctx.filter = 'blur(6px)';
  ctx.drawImage(rayCanvas, 0, 0, W, H);
  ctx.filter = 'none';
  ctx.restore();
}

/** Lueur de la surface vue d'en dessous + petits reflets caustiques. */
export function drawUnderSurface(ctx: CanvasRenderingContext2D, f: number, v: View, strength: number) {
  if (strength <= 0.01 || v.y0 > 500) return;
  const g = ctx.createLinearGradient(0, 0, 0, 420);
  g.addColorStop(0, `rgba(190,240,255,${0.55 * strength})`);
  g.addColorStop(0.3, `rgba(150,225,245,${0.18 * strength})`);
  g.addColorStop(1, 'rgba(120,200,230,0)');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = g;
  ctx.fillRect(v.x0 - 10, 0, v.x1 - v.x0 + 20, 420);
  // caustiques : taches lumineuses dérivantes
  for (let i = 0; i < 70; i++) {
    const x = -900 + hash(i, 31) * 2900 + Math.sin(f * 0.025 + i) * 50;
    const y = 20 + hash(i, 32) * 380 + Math.cos(f * 0.02 + i * 0.7) * 25;
    if (x < v.x0 - 80 || x > v.x1 + 80) continue;
    const a = (0.08 + 0.08 * Math.sin(f * 0.11 + i * 1.3)) * strength * (1 - y / 420);
    ctx.globalAlpha = Math.max(0, a);
    ctx.fillStyle = '#d8f8ff';
    ctx.beginPath(); ctx.ellipse(x, y, 60 + hash(i, 33) * 60, 14 + hash(i, 34) * 14, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- kelp
const r3 = rng(303);
type Kelp = { x: number; h: number; amp: number; k: number; ph: number; layer: number; lean: number; blades: number; seed: number };
const KELP: Kelp[] = [];
for (let i = 0; i < 34; i++) {
  const layer = i < 13 ? 0 : i < 26 ? 1 : 2;
  KELP.push({ x: -700 + r3() * 2600, h: layer === 2 ? 900 + r3() * 1300 : 1100 + r3() * 1400, amp: 40 + r3() * 70, k: 0.018 + r3() * 0.014, ph: r3() * TAU, layer, lean: (r3() - 0.5) * 160, blades: 90 + r3() * 50, seed: i });
}
const kelpX = (k: Kelp, z: number, f: number) => {
  const u = z / k.h;
  return k.x + k.lean * u * u + k.amp * Math.pow(u, 1.4) * Math.sin(f * k.k + k.ph + u * 3.2) + 14 * Math.sin(f * k.k * 2.3 + u * 9 + k.ph);
};
const KELP_COL = [['#0d3a3a', '#145550'], ['#155a44', '#1f7a5a'], ['#1b6e4e', '#2f9a68']];

export function drawKelpLayer(ctx: CanvasRenderingContext2D, f: number, v: View, layer: number) {
  if (v.y0 > BED + 100) return;
  const [dark, light] = KELP_COL[layer];
  const scale = layer === 0 ? 0.8 : layer === 1 ? 1 : 1.25;
  for (const k of KELP) {
    if (k.layer !== layer) continue;
    const base = BED + 30 + hash(k.seed, 2) * 50;
    const top = base - k.h;
    if (top > v.y1 + 100 || base < v.y0 - 100) continue;
    const xmin = k.x - k.amp - Math.abs(k.lean) - 200, xmax = k.x + k.amp + Math.abs(k.lean) + 200;
    if (xmax < v.x0 || xmin > v.x1) continue;
    const segs = 26;
    const pts: Vec[] = [];
    for (let i = 0; i <= segs; i++) { const z = (i / segs) * k.h; pts.push({ x: kelpX(k, z, f), y: base - z }); }
    // tige effilée
    ctx.beginPath();
    const left: Vec[] = [], right: Vec[] = [];
    for (let i = 0; i <= segs; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(segs, i + 1)];
      const tx = b.x - a.x, ty = b.y - a.y, l = Math.hypot(tx, ty) || 1;
      const nx = -ty / l, ny = tx / l;
      const w = (9 - 6 * (i / segs)) * scale;
      left.push({ x: pts[i].x + nx * w, y: pts[i].y + ny * w });
      right.push({ x: pts[i].x - nx * w, y: pts[i].y - ny * w });
    }
    ctx.moveTo(left[0].x, left[0].y);
    for (const p of left) ctx.lineTo(p.x, p.y);
    for (let i = segs; i >= 0; i--) ctx.lineTo(right[i].x, right[i].y);
    ctx.closePath();
    ctx.fillStyle = dark;
    ctx.fill();
    // feuilles
    const nb = Math.floor(k.h / k.blades);
    for (let j = 1; j <= nb; j++) {
      const z = j * k.blades + hash(k.seed, j) * 30;
      if (z > k.h - 40) break;
      const y = base - z;
      if (y < v.y0 - 200 || y > v.y1 + 200) continue;
      const x = kelpX(k, z, f);
      const z2 = z + 30, dx = kelpX(k, z2, f) - x;
      const tang = Math.atan2(-30, dx);
      const side = j % 2 ? 1 : -1;
      const ln = (70 + hash(k.seed, j + 50) * 70) * scale;
      const wd = ln * 0.26;
      const flutter = Math.sin(f * 0.07 + j * 1.3 + k.ph) * 0.22;
      const ang = tang + side * (1.15 + flutter);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(ln * 0.45, -wd * (1 + 0.4 * Math.sin(f * 0.05 + j)), ln, -wd * 0.2);
      ctx.quadraticCurveTo(ln * 0.55, wd * 0.9, 0, 0);
      ctx.fillStyle = dark;
      ctx.fill();
      ctx.strokeStyle = light;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 2 * scale;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.restore();
    }
    // nervure claire
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (const p of pts) ctx.lineTo(p.x, p.y);
    ctx.strokeStyle = light; ctx.lineWidth = 2 * scale; ctx.globalAlpha = 0.45; ctx.stroke(); ctx.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------- fond marin
const r4 = rng(404);
type Rock = { x: number; y: number; rx: number; ry: number; seed: number; col: number };
const ROCKS: Rock[] = [];
for (let i = 0; i < 46; i++) ROCKS.push({ x: -900 + r4() * 2900, y: BED + 10 + r4() * 160, rx: 40 + r4() * 150, ry: 25 + r4() * 70, seed: i, col: r4() });
ROCKS.sort((a, b) => a.y - b.y);
const SEASTARS = [{ x: 1180, y: BED + 70, r: 34, c: '#e2667a' }, { x: 420, y: BED + 120, r: 28, c: '#f2a35a' }, { x: -300, y: BED + 90, r: 30, c: '#d87ab8' }];
const SHELLS = Array.from({ length: 18 }, (_, i) => ({ x: -800 + hash(i, 71) * 2800, y: BED + 40 + hash(i, 72) * 140, r: 8 + hash(i, 73) * 12, a: hash(i, 74) * TAU }));
const URCHINS = [{ x: 640, y: BED + 150 }, { x: 1320, y: BED + 130 }, { x: -120, y: BED + 160 }];

export function drawSeabed(ctx: CanvasRenderingContext2D, f: number, v: View, light: { x: number; y: number; i: number }) {
  if (v.y1 < BED - 200) return;
  // sable
  const sg = ctx.createLinearGradient(0, BED, 0, BED + 500);
  sg.addColorStop(0, '#1b3350');
  sg.addColorStop(1, '#0a1626');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.moveTo(v.x0 - 10, BED + 60);
  for (let x = v.x0 - 10; x <= v.x1 + 40; x += 40) ctx.lineTo(x, BED + 20 + 22 * Math.sin(x / 140) + 10 * Math.sin(x / 53));
  ctx.lineTo(v.x1 + 40, BED + 900); ctx.lineTo(v.x0 - 10, BED + 900); ctx.closePath(); ctx.fill();
  // ondulations du sable
  ctx.strokeStyle = 'rgba(120,160,200,0.12)'; ctx.lineWidth = 2;
  for (let k = 0; k < 7; k++) {
    const y = BED + 90 + k * 55;
    ctx.beginPath();
    for (let x = v.x0 - 10; x <= v.x1 + 40; x += 30) ctx.lineTo(x, y + 6 * Math.sin(x / 60 + k));
    ctx.stroke();
  }
  // rochers
  for (const r of ROCKS) {
    if (r.x + r.rx < v.x0 || r.x - r.rx > v.x1) continue;
    ctx.beginPath();
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * TAU;
      const wob = 1 + 0.18 * (hash(r.seed, i % 14) - 0.5);
      const px = r.x + Math.cos(a) * r.rx * wob, py = r.y + Math.sin(a) * r.ry * wob - (Math.sin(a) < 0 ? r.ry * 0.2 : 0);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    const base = r.col < 0.5 ? [40, 64, 92] : [56, 70, 96];
    ctx.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`;
    ctx.fill();
    ctx.strokeStyle = 'rgba(5,12,25,0.7)'; ctx.lineWidth = 2.5; ctx.stroke();
    // face éclairée (haut)
    ctx.save(); ctx.clip();
    ctx.fillStyle = 'rgba(140,190,220,0.14)';
    ctx.beginPath(); ctx.ellipse(r.x - r.rx * 0.15, r.y - r.ry * 0.55, r.rx * 0.75, r.ry * 0.45, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // coquillages, étoiles de mer, oursins
  for (const s of SHELLS) {
    if (s.x < v.x0 || s.x > v.x1) continue;
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a);
    ctx.beginPath(); ctx.moveTo(0, s.r * 0.4);
    for (let i = 0; i <= 6; i++) { const a = Math.PI + (i / 6) * Math.PI; ctx.lineTo(Math.cos(a) * s.r, Math.sin(a) * s.r * 0.8 + s.r * 0.4); }
    ctx.closePath(); ctx.fillStyle = '#c9b8a3'; ctx.fill(); ctx.strokeStyle = 'rgba(20,20,30,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.beginPath(); for (let i = 1; i < 6; i++) { const a = Math.PI + (i / 6) * Math.PI; ctx.moveTo(0, s.r * 0.4); ctx.lineTo(Math.cos(a) * s.r, Math.sin(a) * s.r * 0.8 + s.r * 0.4); }
    ctx.strokeStyle = 'rgba(20,20,30,0.35)'; ctx.stroke();
    ctx.restore();
  }
  for (const s of SEASTARS) {
    if (s.x < v.x0 - 50 || s.x > v.x1 + 50) continue;
    ctx.save(); ctx.translate(s.x, s.y); ctx.scale(1, 0.55); ctx.rotate(Math.sin(f * 0.01) * 0.1);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2; const rr = i % 2 ? s.r * 0.45 : s.r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath(); ctx.fillStyle = s.c; ctx.lineJoin = 'round'; ctx.strokeStyle = s.c; ctx.lineWidth = 10; ctx.stroke(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 5; i++) { const a = (i * TAU) / 5 - Math.PI / 2; for (let k = 1; k <= 2; k++) { ctx.beginPath(); ctx.arc(Math.cos(a) * s.r * 0.35 * k, Math.sin(a) * s.r * 0.35 * k, 3, 0, TAU); ctx.fill(); } }
    ctx.restore();
  }
  for (const u of URCHINS) {
    if (u.x < v.x0 - 60 || u.x > v.x1 + 60) continue;
    ctx.strokeStyle = '#2a1d3a'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU; const l = 28 + 10 * hash(i, 91) + 2 * Math.sin(f * 0.1 + i); ctx.moveTo(u.x, u.y); ctx.lineTo(u.x + Math.cos(a) * l, u.y + Math.sin(a) * l * 0.7); }
    ctx.stroke();
    ctx.beginPath(); ctx.ellipse(u.x, u.y, 22, 15, 0, 0, TAU); ctx.fillStyle = '#3a2652'; ctx.fill();
  }
  // anémones
  for (const [ax, ay, col] of [[960, BED + 140, '#d96a8a'], [60, BED + 125, '#e9a35a']] as const) {
    if (ax < v.x0 - 80 || ax > v.x1 + 80) continue;
    ctx.strokeStyle = col; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const a = Math.PI + (i / 13) * Math.PI;
      const sway = Math.sin(f * 0.06 + i * 0.8) * 0.25;
      ctx.beginPath(); ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo(ax + Math.cos(a + sway) * 30, ay + Math.sin(a + sway) * 40, ax + Math.cos(a + sway * 2) * 46, ay + Math.sin(a) * 58);
      ctx.stroke();
    }
    ctx.beginPath(); ctx.ellipse(ax, ay + 4, 26, 12, 0, 0, TAU); ctx.fillStyle = col; ctx.fill();
  }
  // lumière de l'étoile sur le fond
  if (light.i > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.5 * light.i;
    ctx.drawImage(glowSprite('rgba(255,170,80,1)'), light.x - 520, light.y - 300, 1040, 600);
    ctx.restore();
  }
}

// ---------------------------------------------------------------- poissons
type School = { cx: number; cy: number; rx: number; ry: number; period: number; n: number; dir: number; seed: number; size: number; col: string };
const SCHOOLS: School[] = [
  { cx: 260, cy: 1250, rx: 420, ry: 170, period: 330, n: 18, dir: 1, seed: 1, size: 1, col: '#b5d9e8' },
  { cx: 900, cy: 1900, rx: 360, ry: 260, period: 410, n: 24, dir: -1, seed: 2, size: 0.8, col: '#cfe6ee' },
  { cx: 500, cy: 700, rx: 500, ry: 120, period: 520, n: 12, dir: 1, seed: 3, size: 1.25, col: '#9fc9dc' },
];
function fishPos(s: School, i: number, f: number, otter: Vec): Vec {
  const a = (f / s.period) * TAU * s.dir + s.seed;
  const c = { x: s.cx + Math.cos(a) * s.rx, y: s.cy + Math.sin(a) * s.ry };
  const r = 40 + hash(i, s.seed * 10) * 140, b = hash(i, s.seed * 10 + 1) * TAU + Math.sin(f * 0.02 + i) * 0.4;
  let x = c.x + Math.cos(b) * r + Math.sin(f * 0.05 + i * 1.7) * 12, y = c.y + Math.sin(b) * r * 0.6 + Math.cos(f * 0.04 + i) * 8;
  // fuite devant la loutre
  const dx = x - otter.x, dy = y - otter.y, d = Math.hypot(dx, dy);
  const R = 340;
  if (d < R) { const k = (R - d) / R; const push = k * k * 260; x += (dx / (d || 1)) * push; y += (dy / (d || 1)) * push; }
  return { x, y };
}
export function drawFish(ctx: CanvasRenderingContext2D, f: number, v: View, otter: Vec, otterPrev: Vec) {
  if (v.y1 < 300 || v.y0 > BED) return;
  for (const s of SCHOOLS) {
    for (let i = 0; i < s.n; i++) {
      const p = fishPos(s, i, f, otter), q = fishPos(s, i, f - 1, otterPrev);
      if (p.x < v.x0 - 60 || p.x > v.x1 + 60 || p.y < v.y0 - 60 || p.y > v.y1 + 60) continue;
      const vx = p.x - q.x, vy = p.y - q.y;
      const ang = Math.atan2(vy, vx);
      const sz = 20 * s.size * (0.8 + 0.4 * hash(i, 77));
      const wig = Math.sin(f * 0.75 + i * 2.1) * 0.35;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(sz, 0);
      ctx.quadraticCurveTo(0, -sz * 0.45, -sz * 0.9, 0);
      ctx.quadraticCurveTo(0, sz * 0.45, sz, 0);
      ctx.fillStyle = s.col; ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-sz * 0.8, 0);
      ctx.lineTo(-sz * 1.35, -sz * 0.35 + wig * sz * 0.5);
      ctx.lineTo(-sz * 1.35, sz * 0.35 + wig * sz * 0.5);
      ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(sz * 0.9, 0); ctx.quadraticCurveTo(0, -sz * 0.42, -sz * 0.85, 0);
      ctx.strokeStyle = 'rgba(40,70,100,0.55)'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.beginPath(); ctx.arc(sz * 0.6, -sz * 0.08, sz * 0.09, 0, TAU); ctx.fillStyle = '#1a2a3a'; ctx.fill();
      ctx.restore();
    }
  }
}

// ---------------------------------------------------------------- neige marine (3 plans de parallaxe)
export const SNOW_LAYERS = [0.78, 1, 1.3];
const SNOW = SNOW_LAYERS.map((p, li) => Array.from({ length: 150 }, (_, i) => ({ x: -1200 + hash(i, 500 + li) * 3600, y: hash(i, 600 + li) * 3400, r: (1 + hash(i, 700 + li) * 2) * p, a: 0.12 + hash(i, 800 + li) * 0.4, ph: hash(i, 900 + li) * TAU })));
export function drawSnowLayer(ctx: CanvasRenderingContext2D, f: number, li: number, v: View) {
  const p = SNOW_LAYERS[li];
  ctx.fillStyle = '#dff4ff';
  for (const s of SNOW[li]) {
    const y = ((s.y + f * 0.35 * p) % 3400 + 3400) % 3400;
    const x = s.x + Math.sin(f * 0.02 + s.ph) * 25;
    if (x < v.x0 || x > v.x1 || y < v.y0 || y > v.y1) continue;
    ctx.globalAlpha = s.a * (0.7 + 0.3 * Math.sin(f * 0.1 + s.ph));
    ctx.beginPath(); ctx.arc(x, y, s.r, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export const vignetteNoise = (seed: number, t: number) => noise1(seed, t);
export const ss = smoothstep;
export const lp = lerp;
export const cl = clamp;
