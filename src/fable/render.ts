// Rendu d'une image complète (Canvas 2D) : ciel, lac et reflets, monde sous-marin, loutre, effets, post-traitement.
import { W, H, camAt, otterGeo, otterParams, starState, meteorPos, snap, bubblesAt, STAR_R, T_IMPACT, T_ENTER, T_TAIL, T_GRAB, T_OUT, T_LAND, T_CAM_DOWN, surfaceBob } from './timeline';
import { drawOtter, Light } from './otter';
import { drawSky, drawPines, drawWaterBase, drawRays, drawUnderSurface, drawKelpLayer, drawSeabed, drawFish, drawSnowLayer, waveY, MOON, View } from './world';
import { drawStar, drawGlow, drawSparkle, makeDroplets, drawDroplets, drawRipples, drawFoam, drawBubble } from './effects';
import { clamp, smoothstep, lerp, hash, decay, bump, TAU, mix, wobble } from './util';

let skyCanvas: HTMLCanvasElement | null = null, blurCanvas: HTMLCanvasElement | null = null, grainCanvas: HTMLCanvasElement | null = null, hatchCanvas: HTMLCanvasElement | null = null, bloomCanvas: HTMLCanvasElement | null = null;
function aux() {
  if (!skyCanvas) {
    skyCanvas = document.createElement('canvas'); skyCanvas.width = W; skyCanvas.height = H;
    blurCanvas = document.createElement('canvas'); blurCanvas.width = W / 2; blurCanvas.height = H / 2;
    bloomCanvas = document.createElement('canvas'); bloomCanvas.width = W / 4; bloomCanvas.height = H / 4;
    grainCanvas = document.createElement('canvas'); grainCanvas.width = grainCanvas.height = 256;
    const g = grainCanvas.getContext('2d')!;
    const img = g.createImageData(256, 256);
    for (let i = 0; i < 256 * 256; i++) {
      const v = 128 + (hash(i, 77) + hash(i, 78) - 1) * 110;
      img.data[i * 4] = v; img.data[i * 4 + 1] = v; img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    hatchCanvas = document.createElement('canvas'); hatchCanvas.width = hatchCanvas.height = 48;
    const h = hatchCanvas.getContext('2d')!;
    h.strokeStyle = 'rgba(0,0,0,1)'; h.lineWidth = 1.2;
    for (let k = -1; k < 5; k++) { h.beginPath(); h.moveTo(k * 12 - 24, 48); h.lineTo(k * 12 + 24, 0); h.stroke(); }
  }
  return { skyCanvas: skyCanvas!, blurCanvas: blurCanvas!, grainCanvas: grainCanvas!, hatchCanvas: hatchCanvas!, bloomCanvas: bloomCanvas! };
}

const DROPS_IMPACT = makeDroplets(1, 60, -Math.PI / 2, 1.7, 27, 1.1);
const DROPS_ENTER = makeDroplets(2, 45, -Math.PI / 2 - 0.3, 1.5, 19);
const DROPS_TAIL = makeDroplets(3, 30, -Math.PI / 2 + 0.5, 1.3, 17, 0.9);
const DROPS_OUT = makeDroplets(4, 130, -Math.PI / 2, 2.1, 36, 1.35);
const DROPS_OUT2 = makeDroplets(7, 60, -Math.PI / 2, 2.8, 20, 1.0);
const DROPS_LAND = makeDroplets(5, 55, -Math.PI / 2, 2.2, 21, 1.1);

function setCam(ctx: CanvasRenderingContext2D, cam: { x: number; y: number; zoom: number }, mirror = false) {
  const z = cam.zoom;
  ctx.setTransform(z, 0, 0, mirror ? -z : z, W / 2 - cam.x * z, H / 2 - cam.y * z);
}
function viewOf(cam: { x: number; y: number; zoom: number }): View {
  const hw = W / 2 / cam.zoom, hh = H / 2 / cam.zoom;
  return { x0: cam.x - hw, y0: cam.y - hh, x1: cam.x + hw, y1: cam.y + hh, zoom: cam.zoom };
}
function clipWater(ctx: CanvasRenderingContext2D, v: View, f: number, below: boolean) {
  ctx.beginPath();
  const x0 = v.x0 - 20, x1 = v.x1 + 20;
  ctx.moveTo(x0, waveY(x0, f));
  for (let x = x0; x <= x1; x += 10) ctx.lineTo(x, waveY(x, f));
  ctx.lineTo(x1, waveY(x1, f));
  if (below) { ctx.lineTo(x1, Math.max(v.y1, 50) + 50); ctx.lineTo(x0, Math.max(v.y1, 50) + 50); }
  else { ctx.lineTo(x1, Math.min(v.y0, -50) - 50); ctx.lineTo(x0, Math.min(v.y0, -50) - 50); }
  ctx.closePath();
  ctx.clip();
}

/** Étoile filante : traînée effilée + tête + étincelles. */
function drawMeteor(ctx: CanvasRenderingContext2D, f: number) {
  if (f < 14 || f > T_IMPACT + 2) return;
  const head = meteorPos(f);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.globalCompositeOperation = 'lighter';
  const N = 30;
  const pts = Array.from({ length: N + 1 }, (_, k) => meteorPos(f - k * 0.9));
  const left: { x: number; y: number }[] = [], right: { x: number; y: number }[] = [];
  for (let k = 0; k <= N; k++) {
    const a = pts[Math.max(0, k - 1)], b = pts[Math.min(N, k + 1)];
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
    const w = 9 * (1 - k / N) ** 0.8 + 0.5;
    left.push({ x: pts[k].x - (dy / l) * w, y: pts[k].y + (dx / l) * w });
    right.push({ x: pts[k].x + (dy / l) * w, y: pts[k].y - (dx / l) * w });
  }
  const tg = ctx.createLinearGradient(head.x, head.y, pts[N].x, pts[N].y);
  tg.addColorStop(0, 'rgba(255,250,235,0.95)');
  tg.addColorStop(0.3, 'rgba(255,210,150,0.6)');
  tg.addColorStop(1, 'rgba(255,160,90,0)');
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.moveTo(left[0].x, left[0].y);
  for (const q of left) ctx.lineTo(q.x, q.y);
  for (let k = N; k >= 0; k--) ctx.lineTo(right[k].x, right[k].y);
  ctx.closePath();
  ctx.fill();
  drawGlow(ctx, head.x, head.y, 180, 'rgba(255,190,110,1)', 0.8);
  drawGlow(ctx, head.x, head.y, 60, 'rgba(255,245,220,1)', 1);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(head.x, head.y, 9, 0, TAU); ctx.fill();
  // étincelles qui se détachent
  for (let i = 0; i < 40; i++) {
    const born = 14 + hash(i, 40) * (T_IMPACT - 14);
    const dt = f - born;
    if (dt < 0 || dt > 22) continue;
    const o = meteorPos(born);
    const a = hash(i, 41) * TAU, sp = 2 + hash(i, 42) * 5;
    const x = o.x + Math.cos(a) * sp * dt + 10 * dt * 0.3, y = o.y + Math.sin(a) * sp * dt + 0.08 * dt * dt;
    ctx.globalAlpha = (1 - dt / 22) * 0.9;
    ctx.fillStyle = hash(i, 43) > 0.5 ? '#ffd27a' : '#ffffff';
    ctx.beginPath(); ctx.arc(x, y, 2 + hash(i, 44) * 3, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

/** Tout ce qui est au-dessus de l'eau (ciel, pins, météore, loutre) — utilisé aussi pour le reflet. */
function drawAbove(ctx: CanvasRenderingContext2D, f: number, v: View, cam: { x: number; y: number; zoom: number }, mirror: boolean) {
  ctx.save();
  clipWater(ctx, v, f, false);
  drawSky(ctx, f, v);
  drawPines(ctx, v, f);
  drawMeteor(ctx, f);
  ctx.restore();
  void cam; void mirror;
}

export function renderFrame(ctx: CanvasRenderingContext2D, f: number) {
  const A = aux();
  const cam = camAt(f);
  const v = viewOf(cam);
  const above = smoothstep(260, -40, cam.y); // 1 = caméra franchement au-dessus de l'eau
  const geo = otterGeo(f);
  const prm = otterParams(f);
  const st = starState(f, geo.holdPos);
  const starVis = st.mode !== 'none';
  const starLightI = st.mode === 'held' ? 1 : st.mode === 'rest' || st.mode === 'sink' ? smoothstep(900, 180, Math.hypot(st.x - geo.C.x, st.y - geo.C.y)) : 0;
  const light: Light = starVis && st.mode !== 'sky' ? { x: st.x, y: st.y, r: 400, intensity: 0.8 * starLightI * (0.6 + 0.4 * (0.5 + 0.5 * Math.sin(f * 0.35))) } : null;
  const sn = snap(f), snPrev = snap(f - 1);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, W, H);

  // ---------------- au-dessus de l'eau
  const skyVisible = v.y0 < 60;
  setCam(ctx, cam);
  if (skyVisible) drawAbove(ctx, f, v, cam, false);

  // ---------------- reflet : monde mirroir rendu dans un calque
  const reflA = 0.62 * above;
  if (reflA > 0.01 && v.y1 > -20) {
    const sc = A.skyCanvas.getContext('2d')!;
    sc.setTransform(1, 0, 0, 1, 0, 0);
    sc.clearRect(0, 0, W, H);
    setCam(sc, cam, true);
    const mv: View = { ...v, y0: -v.y1, y1: -v.y0 };
    drawAbove(sc, f, mv, cam, true);
    // la loutre (partie émergée) se reflète aussi
    sc.save(); clipWater(sc, mv, f, false);
    drawOtter(sc, geo, prm, { light: null, topLight: 0.6, starR: STAR_R, starT: f, held: st.mode === 'held' ? 1 : 0, dim: 0.25 });
    sc.restore();
  }

  // ---------------- sous l'eau
  ctx.save();
  clipWater(ctx, v, f, true);
  drawWaterBase(ctx, v);
  drawRays(ctx, f, v, 1 - 0.55 * above, cam, W, H);
  drawUnderSurface(ctx, f, v, Math.pow(1 - above, 1.6));
  drawKelpLayer(ctx, f, v, 0);
  drawSnowLayer(ctx, f, 0, v);
  const bedLight = st.mode === 'rest' || st.mode === 'held' || (st.mode === 'sink' && st.u > 0.6) ? { x: st.x, y: st.y, i: st.mode === 'sink' ? (st.u - 0.6) / 0.4 : 1 } : { x: 0, y: 0, i: 0 };
  drawSeabed(ctx, f, v, bedLight);
  if (st.mode === 'sink' || st.mode === 'rest') {
    const depthGlow = st.mode === 'sink' ? 1.6 : 1.2;
    drawStar(ctx, st.x, st.y, STAR_R, f, depthGlow, 1);
  }
  drawFish(ctx, f, v, sn.neck, snPrev.neck);
  drawKelpLayer(ctx, f, v, 1);
  drawSnowLayer(ctx, f, 1, v);
  // lueur montante de l'étoile qui coule (vue depuis la surface)
  if (st.mode === 'sink') drawGlow(ctx, st.x, st.y, 420 + 300 * st.u, 'rgba(255,170,80,1)', 0.5);
  ctx.restore();

  // ---------------- la loutre (non découpée : elle traverse la surface)
  const topLight = clamp(1 - sn.neck.y / 2600) * 0.9 + 0.1;
  drawOtter(ctx, geo, prm, { light, topLight, starR: STAR_R, starT: f, held: st.mode === 'held' ? 1 : 0 });

  // ---------------- bulles, kelp proche (flou), teinte, reflets
  ctx.save();
  clipWater(ctx, v, f, true);
  if (f > 96 && f < 300) {
    const bs = bubblesAt(f);
    for (const b of bs) { if (b.x > v.x0 - 20 && b.x < v.x1 + 20 && b.y > v.y0 - 20 && b.y < v.y1 + 20) drawBubble(ctx, b.x, b.y, b.r, b.a); }
  }
  // kelp de premier plan : demi-résolution floutée
  if (v.y1 > 200) {
    const bc = A.blurCanvas.getContext('2d')!;
    bc.setTransform(1, 0, 0, 1, 0, 0);
    bc.clearRect(0, 0, W / 2, H / 2);
    bc.setTransform(cam.zoom / 2, 0, 0, cam.zoom / 2, W / 4 - cam.x * cam.zoom / 2, H / 4 - cam.y * cam.zoom / 2);
    drawKelpLayer(bc, f, v, 2);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.filter = 'blur(5px)';
    ctx.globalAlpha = 0.9;
    ctx.drawImage(A.blurCanvas, 0, 0, W, H);
    ctx.filter = 'none';
    ctx.restore();
  }
  drawSnowLayer(ctx, f, 2, v);
  // eau de nuit vue d'en haut + reflet du ciel (bandes décalées = ondulation)
  if (above > 0.01) {
    ctx.fillStyle = `rgba(7,16,44,${0.72 * above})`;
    ctx.fillRect(v.x0 - 20, -40, v.x1 - v.x0 + 40, v.y1 - v.y0 + 200);
    if (reflA > 0.01) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = reflA;
      const surfScreen = H / 2 - cam.y * cam.zoom;
      const step = 4;
      for (let y = Math.max(0, Math.floor(surfScreen) - 8); y < H; y += step) {
        const wy = (y - H / 2) / cam.zoom + cam.y; // y monde
        const dx = (7 * Math.sin(wy / 26 + f * 0.21) + 4 * Math.sin(wy / 9.5 - f * 0.33) + 2 * Math.sin(wy / 3.7 + f * 0.5)) * cam.zoom * Math.min(1, wy / 120 + 0.3);
        ctx.drawImage(A.skyCanvas, 0, y, W, step, dx, y, W, step);
      }
      ctx.restore();
    }
    // scintillement de la lune sur l'eau
    if (v.x1 > MOON.x - 300 && v.x0 < MOON.x + 300) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 90; i++) {
        const y = 15 + hash(i, 61) ** 1.5 * 900, x = MOON.x + (hash(i, 62) - 0.5) * (120 + y * 0.35);
        const a = (0.25 + 0.45 * Math.max(0, Math.sin(f * (0.15 + hash(i, 63) * 0.2) + hash(i, 64) * TAU))) * above * (1 - y / 1000);
        ctx.globalAlpha = a;
        ctx.fillStyle = '#fff3d0';
        ctx.fillRect(x - 6 - hash(i, 65) * 10, y, 12 + hash(i, 65) * 20, 2.2);
      }
      ctx.restore();
    }
    // lueur de l'étoile engloutie vue d'au-dessus
    if (st.mode === 'sink' || st.mode === 'rest') drawGlow(ctx, st.x, st.y, 320 + 500 * (st.mode === 'sink' ? st.u : 1), 'rgba(255,170,90,1)', 1.0 * above * Math.exp(-st.y / 1000));
  }
  ctx.restore();

  // ---------------- ligne de surface
  if (v.y0 < 80 && v.y1 > -80) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineWidth = 2.6 / cam.zoom + 1;
    ctx.strokeStyle = `rgba(200,240,255,${0.35 + 0.3 * above})`;
    ctx.beginPath();
    for (let x = v.x0 - 10; x <= v.x1 + 10; x += 8) ctx.lineTo(x, waveY(x, f));
    ctx.stroke();
    // reflets scintillants le long de la surface
    for (let i = 0; i < 60; i++) {
      const x = -1500 + hash(i, 51) * 4000;
      if (x < v.x0 || x > v.x1) continue;
      const a = Math.max(0, Math.sin(f * (0.12 + hash(i, 52) * 0.25) + hash(i, 53) * TAU)) * 0.6;
      ctx.globalAlpha = a;
      ctx.fillStyle = '#eafaff';
      ctx.fillRect(x - 8, waveY(x, f) - 1, 16 + hash(i, 54) * 20, 2);
    }
    ctx.restore();
  }

  // ---------------- éclaboussures, ondes, mousse (monde)
  ctx.save();
  const splash = (t0: number, x: number, drops: ReturnType<typeof makeDroplets>, seed: number, spread: number, ripples: number, maxR: number) => {
    const dt = f - t0;
    if (dt < 0 || dt > 60) return;
    const y = waveY(x, f);
    drawRipples(ctx, x, y, t0, f, ripples, maxR);
    drawFoam(ctx, x, y, t0, f, seed, 30, spread);
    drawDroplets(ctx, drops, x, y - 4, dt, 1.7, y);
  };
  splash(T_IMPACT, 60, DROPS_IMPACT, 11, 170, 5, 600);
  { const e = snap(T_ENTER).nose; splash(T_ENTER, e.x, DROPS_ENTER, 12, 150, 4, 420); }
  { const t = snap(T_TAIL).tail; splash(T_TAIL, t.x, DROPS_TAIL, 13, 120, 3, 320); }
  { const o = snap(T_OUT).neck; splash(T_OUT, o.x, DROPS_OUT, 14, 260, 5, 700); splash(T_OUT + 3, o.x + 40, DROPS_OUT2, 15, 120, 0, 10); }
  { const l = snap(T_LAND).neck; splash(T_LAND, l.x - 120, DROPS_LAND, 16, 300, 5, 650); }
  // impact de l'étoile : flash + colonne d'eau lumineuse
  if (f >= T_IMPACT && f < T_IMPACT + 20) {
    const k = 1 - (f - T_IMPACT) / 20;
    drawGlow(ctx, 60, 0, 300 + 200 * (1 - k), 'rgba(255,200,120,1)', k * 0.9);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = k * 0.8;
    ctx.fillStyle = '#fff4dc';
    ctx.beginPath(); ctx.ellipse(60, -60 * (1 - k) - 20, 24 * k + 6, 90 * (1 - k * 0.3) + 20, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // prise de l'étoile : éclat radial
  if (f >= T_GRAB && f < T_GRAB + 14) {
    const k = (f - T_GRAB) / 14;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(255,230,170,${0.55 * (1 - k)})`; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU + 0.2, r0 = 70 + 420 * k, r1 = r0 + 60 + 120 * (1 - k);
      ctx.beginPath(); ctx.moveTo(st.x + Math.cos(a) * r0, st.y + Math.sin(a) * r0); ctx.lineTo(st.x + Math.cos(a) * r1, st.y + Math.sin(a) * r1); ctx.stroke();
    }
    drawGlow(ctx, st.x, st.y, 500 * (0.3 + k), 'rgba(255,210,140,1)', (1 - k) * 0.45);
    ctx.restore();
  }
  // petites étincelles autour de l'étoile tenue, à la fin
  if (st.mode === 'held' && f > 262) {
    for (let i = 0; i < 14; i++) {
      const born = 262 + hash(i, 81) * 40, dt = (f - born + 200) % 44;
      const a = hash(i, 82) * TAU, r = 40 + dt * 2.2;
      drawSparkle(ctx, st.x + Math.cos(a) * r, st.y + Math.sin(a) * r - dt * 0.8, 8 + hash(i, 83) * 8, (1 - dt / 44) * 0.8, dt * 0.1);
    }
  }
  ctx.restore();

  // ---------------- écran : écume de traversée, lignes de vitesse, flashs
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (const tc of [T_CAM_DOWN, T_OUT + 2]) {
    const k = bump(f, tc - 6, tc + 8);
    if (k <= 0) continue;
    ctx.save();
    setCam(ctx, cam);
    clipWater(ctx, v, f, true);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 90; i++) {
      const x = hash(i, 91 + tc) * W, y0 = hash(i, 92 + tc) * H;
      const dir = tc === T_CAM_DOWN ? -1 : 1;
      const y = ((y0 + dir * (f - tc) * (12 + hash(i, 93) * 20)) % H + H) % H;
      const r = 6 + hash(i, 94) * 26;
      ctx.globalAlpha = k * 0.6;
      ctx.strokeStyle = '#e8fbff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(220,250,255,0.25)'; ctx.fill();
    }
    ctx.fillStyle = `rgba(210,240,255,${0.18 * k * k})`;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  // lignes de vitesse (remontée)
  {
    const k = smoothstep(220, 230, f) * (1 - smoothstep(T_OUT - 2, T_OUT + 4, f));
    if (k > 0) {
      const d = sn.dir;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (let i = 0; i < 34; i++) {
        const side = hash(i, 101) < 0.5 ? -1 : 1;
        const px = W / 2 + side * (330 + hash(i, 102) * 240) - d.x * 300, py = ((hash(i, 103) * H + (f * (40 + hash(i, 104) * 50)) * -d.y * 1) % H + H) % H;
        const l = 160 + hash(i, 105) * 260;
        ctx.globalAlpha = k * (0.15 + 0.3 * hash(i, 106));
        ctx.strokeStyle = '#dff6ff'; ctx.lineWidth = 1.5 + hash(i, 107) * 2.5;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + d.x * l, py + d.y * l); ctx.stroke();
      }
      ctx.restore();
    }
  }
  // flashs plein écran
  const flash = 0.45 * decay(f, T_IMPACT, 4) + 0.22 * decay(f, T_GRAB, 5) + 0.18 * decay(f, T_OUT, 4);
  if (flash > 0.01) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255,230,190,${Math.min(0.7, flash)})`;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  // ---------------- post : halo doux, vignette, grain, trame
  {
    const bc = A.bloomCanvas.getContext('2d')!;
    bc.setTransform(1, 0, 0, 1, 0, 0);
    bc.clearRect(0, 0, W / 4, H / 4);
    bc.drawImage(ctx.canvas, 0, 0, W / 4, H / 4);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.16;
    ctx.filter = 'blur(7px)';
    ctx.drawImage(A.bloomCanvas, 0, 0, W, H);
    ctx.filter = 'none';
    ctx.restore();
  }
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.8);
  vg.addColorStop(0, 'rgba(2,4,14,0)');
  vg.addColorStop(1, 'rgba(2,4,14,0.6)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  ctx.globalAlpha = 0.2;
  const ox = Math.floor(hash(f, 201) * 256), oy = Math.floor(hash(f, 202) * 256);
  ctx.translate(-ox, -oy);
  ctx.fillStyle = ctx.createPattern(A.grainCanvas, 'repeat')!;
  ctx.fillRect(0, 0, W + 256, H + 256);
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = 0.035;
  ctx.fillStyle = ctx.createPattern(A.hatchCanvas, 'repeat')!;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  // ---------------- titre
  const tk = smoothstep(274, 292, f);
  if (tk > 0) {
    ctx.save();
    ctx.globalAlpha = tk * 0.92;
    ctx.fillStyle = '#fff4df';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'italic 60px "Segoe Script", "Gabriola", "Brush Script MT", cursive';
    ctx.shadowColor = 'rgba(255,200,120,0.6)';
    ctx.shadowBlur = 18;
    ctx.fillText('une étoile pour la loutre', W / 2, 1690 + (1 - tk) * 14);
    ctx.restore();
  }
  // fondu d'ouverture
  const fadeIn = 1 - smoothstep(0, 14, f);
  if (fadeIn > 0) { ctx.fillStyle = `rgba(0,0,0,${fadeIn})`; ctx.fillRect(0, 0, W, H); }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  void lerp; void mix; void wobble; void surfaceBob;
}
