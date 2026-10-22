// La loutre : géométrie procédurale (colonne vertébrale qui suit le chemin) + dessin Canvas 2D.
// Aucune dépendance à la timeline : tout vient des paramètres.
import { Polyline } from './path';
import { Vec, add, mul, norm, rot, perp, dot, clamp, lerp, kf, E, hash, TAU, deg, mix, sub, len } from './util';
import { drawStar } from './effects';

export const L = 520; // longueur cou → bout de la queue (px monde)
export const HEAD_R = 74;
const N_SPINE = 40;

export type SpinePt = { x: number; y: number; tx: number; ty: number; nx: number; ny: number; w: number; s: number };

export type OtterParams = {
  d: number; // abscisse du cou sur le chemin
  roll: number; // -1 ventre en l'air (flotte sur le dos) … +1 ventre en bas (nage)
  headTilt: number; // degrés, + = museau vers le ventre
  swim: number; // 0..1 : amplitude de l'ondulation
  wavePhase: number;
  restCurve: number; // courbure au repos
  hump: number; // arc du dos (px, vers le haut) pendant le plongeon
  bobY: (x: number) => number; // décalage vertical (houle) au repos
  bobMix: number; // 1 = suit la houle
  blink: number; happy: number; surprise: number; brow: number; mouthOpen: number; squint: number;
  lookAt: Vec | null;
  pawFold: number; pawHold: number; pawReach: number; pawPhase: number;
  hindUp: number;
  earFlick: number; whisker: number; headScale: number;
  frame: number;
};

export type OtterGeo = {
  spine: SpinePt[];
  neck: Vec; T0: Vec; N0: Vec; vent0: Vec;
  C: Vec; fwd: Vec; vent: Vec; dors: Vec; R: number;
  nose: Vec; eye: Vec; chest: Vec; holdPos: Vec; mouth: Vec;
  at: (s: number) => SpinePt;
};

const widthAt = (s: number) =>
  kf(s * 1000, [[0, 58], [70, 70], [220, 82], [420, 80], [580, 68], [720, 52], [850, 36], [940, 22], [1000, 7]]);

export function buildOtter(path: Polyline, p: OtterParams): OtterGeo {
  const spine: SpinePt[] = [];
  const sgn = p.roll >= 0 ? 1 : -1;
  for (let i = 0; i < N_SPINE; i++) {
    const s = i / (N_SPINE - 1);
    const pt = path.at(p.d - s * L);
    const tx = -pt.tx, ty = -pt.ty; // vers la queue
    const nx = -ty, ny = tx;
    const amp = (7 + 48 * Math.pow(s, 1.5)) * p.swim;
    const off = amp * Math.sin(TAU * (p.wavePhase - 1.15 * s)) + (1 - p.swim) * -p.roll * p.restCurve * Math.sin(Math.PI * s);
    const bob = p.bobMix * p.bobY(pt.x + nx * off);
    const hump = -p.hump * Math.sin(Math.PI * Math.min(1, s * 1.25)); // dos qui s'arque hors de l'eau au plongeon
    spine.push({ x: pt.x + nx * off, y: pt.y + ny * off + bob + hump, tx, ty, nx, ny, w: widthAt(s), s });
  }
  // tangentes recalculées après déformation
  for (let i = 0; i < N_SPINE; i++) {
    const a = spine[Math.max(0, i - 1)], b = spine[Math.min(N_SPINE - 1, i + 1)];
    const t = norm({ x: b.x - a.x, y: b.y - a.y });
    spine[i].tx = t.x; spine[i].ty = t.y; spine[i].nx = -t.y; spine[i].ny = t.x;
  }
  const at = (s: number): SpinePt => {
    const f = clamp(s) * (N_SPINE - 1), i = Math.floor(f), u = f - i;
    const a = spine[i], b = spine[Math.min(N_SPINE - 1, i + 1)];
    return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), tx: lerp(a.tx, b.tx, u), ty: lerp(a.ty, b.ty, u), nx: lerp(a.nx, b.nx, u), ny: lerp(a.ny, b.ny, u), w: lerp(a.w, b.w, u), s };
  };
  const s0 = spine[0];
  const neck = { x: s0.x, y: s0.y };
  const T0 = { x: s0.tx, y: s0.ty }, N0 = { x: s0.nx, y: s0.ny };
  const vent0 = mul(N0, sgn);
  const headAngle = -p.roll * deg(p.headTilt);
  const fwd = rot(mul(T0, -1), headAngle);
  const vent = rot(vent0, headAngle);
  const dors = mul(vent, -1);
  const R = HEAD_R * p.headScale;
  const ra = Math.max(0.35, Math.abs(p.roll));
  const C = add(neck, mul(fwd, R * 0.78));
  const nose = add(add(C, mul(fwd, R * 1.08)), mul(vent, R * 0.12 * ra));
  const eye = add(add(C, mul(fwd, R * 0.2)), mul(dors, R * 0.3 * ra));
  const mouth = add(nose, mul(vent, R * 0.2));
  const c = at(0.22);
  const ventC = mul({ x: c.nx, y: c.ny }, sgn);
  const chest = add({ x: c.x, y: c.y }, mul(ventC, c.w * 0.9));
  const holdPos = add({ x: c.x, y: c.y }, mul(ventC, c.w * 1.3 * ra));
  return { spine, neck, T0, N0, vent0, C, fwd, vent, dors, R, nose, eye, chest, holdPos, mouth, at };
}

// ------------------------------------------------------------------ dessin

export type Light = { x: number; y: number; r: number; intensity: number } | null;

const INK = '#17100b';
const BODY = '#5a3a26', BODY_D = '#46291a', CREAM = '#cfa97e', HEAD = '#b48b63', MUZZLE = '#e9d5b6';
const PAW = '#3d2617', PAW_D = '#2e1b10';

let layer: HTMLCanvasElement | null = null;
function getLayer(w: number, h: number) {
  if (!layer) { layer = document.createElement('canvas'); layer.width = w; layer.height = h; }
  return layer;
}

function smoothPath(ctx: CanvasRenderingContext2D, pts: Vec[], close = true) {
  const n = pts.length;
  ctx.moveTo((pts[0].x + pts[1].x) / 2, (pts[0].y + pts[1].y) / 2);
  for (let i = 1; i < n + (close ? 1 : -1); i++) {
    const a = pts[i % n], b = pts[(i + 1) % n];
    ctx.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
  }
  if (close) ctx.closePath();
}

const FUR = Array.from({ length: 110 }, (_, i) => ({
  s: 0.03 + hash(i, 11) * 0.94,
  v: (hash(i, 12) * 2 - 1) * 0.85,
  l: 8 + hash(i, 13) * 9,
  a: (hash(i, 14) - 0.5) * 0.9,
}));

/** Dessine la loutre sur un calque, applique l'éclairage (haut + étoile), puis compose. */
export function drawOtter(ctx: CanvasRenderingContext2D, g: OtterGeo, p: OtterParams, opts: { light: Light; topLight: number; starR: number; starT: number; held: number; dim?: number }) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  const lc = getLayer(W, H).getContext('2d')!;
  lc.setTransform(1, 0, 0, 1, 0, 0);
  lc.clearRect(0, 0, W, H);
  const m = ctx.getTransform();
  lc.setTransform(m);
  paintOtter(lc, g, p, opts);
  // éclairage : dégradé haut → bas (lumière de la surface) + lumière chaude de l'étoile
  lc.globalCompositeOperation = 'source-atop';
  const bb = bounds(g);
  const tl = lc.createLinearGradient(0, bb.y0, 0, bb.y1);
  tl.addColorStop(0, `rgba(255,236,210,${0.16 * opts.topLight})`);
  tl.addColorStop(0.5, 'rgba(0,0,0,0)');
  tl.addColorStop(1, `rgba(0,8,30,${0.3 * opts.topLight + 0.1})`);
  lc.fillStyle = tl;
  lc.fillRect(bb.x0 - 50, bb.y0 - 50, bb.x1 - bb.x0 + 100, bb.y1 - bb.y0 + 100);
  if (opts.light && opts.light.intensity > 0.01) {
    const li = opts.light;
    const rg = lc.createRadialGradient(li.x, li.y, 0, li.x, li.y, li.r);
    rg.addColorStop(0, `rgba(255,205,120,${0.75 * li.intensity})`);
    rg.addColorStop(0.45, `rgba(255,160,70,${0.35 * li.intensity})`);
    rg.addColorStop(1, 'rgba(255,120,40,0)');
    lc.fillStyle = rg;
    lc.fillRect(li.x - li.r, li.y - li.r, li.r * 2, li.r * 2);
  }
  if (opts.dim && opts.dim > 0) {
    lc.fillStyle = `rgba(6,18,40,${opts.dim})`;
    lc.fillRect(bb.x0 - 50, bb.y0 - 50, bb.x1 - bb.x0 + 100, bb.y1 - bb.y0 + 100);
  }
  lc.globalCompositeOperation = 'source-over';
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(lc.canvas, 0, 0);
  ctx.restore();
}

function bounds(g: OtterGeo) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of g.spine) { x0 = Math.min(x0, s.x - 120); y0 = Math.min(y0, s.y - 120); x1 = Math.max(x1, s.x + 120); y1 = Math.max(y1, s.y + 120); }
  x0 = Math.min(x0, g.C.x - 150); y0 = Math.min(y0, g.C.y - 150); x1 = Math.max(x1, g.C.x + 150); y1 = Math.max(y1, g.C.y + 150);
  return { x0, y0, x1, y1 };
}

function paintOtter(ctx: CanvasRenderingContext2D, g: OtterGeo, p: OtterParams, opts: { starR: number; starT: number; held: number }) {
  const sgn = p.roll >= 0 ? 1 : -1;
  const ra = Math.max(0.35, Math.abs(p.roll));
  const boil = (i: number, k: number) => (hash(i, Math.floor(p.frame / 3) + k * 97) - 0.5) * 2.4;
  const sp = g.spine;
  const bulge = (s: number) => Math.sin(Math.PI * clamp(s / 0.78));
  const edgeA: Vec[] = [], edgeB: Vec[] = [];
  for (let i = 0; i < sp.length; i++) {
    const q = sp[i];
    const wa = q.w * (1 + 0.14 * bulge(q.s) * p.roll), wb = q.w * (1 - 0.14 * bulge(q.s) * p.roll);
    edgeA.push({ x: q.x + q.nx * wa + boil(i, 1), y: q.y + q.ny * wa + boil(i, 2) });
    edgeB.push({ x: q.x - q.nx * wb + boil(i, 3), y: q.y - q.ny * wb + boil(i, 4) });
  }
  const tip = sp[sp.length - 1];
  const body: Vec[] = [...edgeA, { x: tip.x + tip.tx * 10, y: tip.y + tip.ty * 10 }, ...edgeB.slice().reverse()];

  // --- pattes arrière (loin) ---
  const hind = (k: number, near: boolean) => {
    const b = g.at(0.74);
    const ventN = mul({ x: b.nx, y: b.ny }, sgn);
    const T = { x: b.tx, y: b.ty };
    const attach = add({ x: b.x, y: b.y }, mul(ventN, b.w * (near ? 0.55 : 0.2) * ra));
    const upDir = norm(add(mul(ventN, 1), mul(T, 0.4)));
    const flap = Math.sin(TAU * p.pawPhase + (near ? 0 : Math.PI)) * deg(20) * (1 - p.hindUp);
    const swimDir = rot(norm(add(mul(T, 1), mul(ventN, 0.35))), flap * sgn);
    const dir = norm(mix(swimDir, rot(upDir, Math.sin(p.frame * 0.12 + k) * deg(5)), p.hindUp));
    const ln = 60, wd = 15;
    const c = add(attach, mul(dir, ln * 0.55));
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(Math.atan2(dir.y, dir.x));
    ctx.beginPath();
    ctx.ellipse(0, 0, ln * 0.55, wd, 0, 0, TAU);
    ctx.fillStyle = near ? PAW : PAW_D;
    ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.beginPath();
    for (const dy of [-7, 0, 7]) { ctx.moveTo(ln * 0.05, dy * 0.4); ctx.lineTo(ln * 0.52, dy * 1.1); }
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
  };
  hind(0, false);

  // --- corps ---
  ctx.beginPath();
  smoothPath(ctx, body);
  ctx.fillStyle = BODY;
  ctx.fill();
  // ventre / gorge crème (côté ventral)
  ctx.save();
  ctx.beginPath();
  smoothPath(ctx, body);
  ctx.clip();
  const belly: Vec[] = [];
  const n1 = Math.round(0.64 * (sp.length - 1));
  for (let i = 0; i <= n1; i++) { const q = sp[i]; belly.push({ x: q.x + q.nx * q.w * sgn * 1.2, y: q.y + q.ny * q.w * sgn * 1.2 }); }
  for (let i = n1; i >= 0; i--) { const q = sp[i]; const k = 0.42 - 0.3 * Math.pow(q.s / 0.64, 2); belly.push({ x: q.x + q.nx * q.w * sgn * k, y: q.y + q.ny * q.w * sgn * k }); }
  ctx.beginPath();
  smoothPath(ctx, belly);
  ctx.fillStyle = CREAM;
  ctx.globalAlpha = 0.9 * Math.abs(p.roll);
  ctx.fill();
  ctx.globalAlpha = 1;
  // dos plus sombre (côté dorsal)
  const back: Vec[] = [];
  for (let i = 0; i < sp.length; i++) { const q = sp[i]; back.push({ x: q.x - q.nx * q.w * sgn * 1.25, y: q.y - q.ny * q.w * sgn * 1.25 }); }
  for (let i = sp.length - 1; i >= 0; i--) { const q = sp[i]; back.push({ x: q.x - q.nx * q.w * sgn * 0.55, y: q.y - q.ny * q.w * sgn * 0.55 }); }
  ctx.beginPath();
  smoothPath(ctx, back);
  ctx.fillStyle = BODY_D;
  ctx.globalAlpha = 0.7 * Math.max(0.3, Math.abs(p.roll));
  ctx.fill();
  ctx.globalAlpha = 1;
  // poils
  ctx.lineWidth = 1.6; ctx.lineCap = 'round';
  for (const f of FUR) {
    const q = g.at(f.s);
    const x = q.x + q.nx * q.w * f.v, y = q.y + q.ny * q.w * f.v;
    const dir = rot({ x: q.tx, y: q.ty }, f.a + f.v * 0.5 * sgn);
    ctx.strokeStyle = f.v * sgn > 0 ? 'rgba(255,238,215,0.13)' : 'rgba(10,5,2,0.28)';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dir.x * f.l, y + dir.y * f.l); ctx.stroke();
  }
  ctx.restore();
  // contour
  ctx.beginPath();
  smoothPath(ctx, body);
  ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.lineJoin = 'round'; ctx.stroke();

  hind(1, true);

  // --- pattes avant ---
  const a = g.at(0.24);
  const ventA = mul({ x: a.nx, y: a.ny }, sgn);
  const TA = { x: a.tx, y: a.ty };
  const fwdA = mul(TA, -1);
  const attachBody = add({ x: a.x, y: a.y }, mul(ventA, a.w * 0.62 * ra));
  const sh = g.at(0.13);
  const attachShoulder = add({ x: sh.x, y: sh.y }, mul(mul({ x: sh.nx, y: sh.ny }, sgn), sh.w * 0.5 * ra));
  const attach = mix(attachBody, attachShoulder, p.pawHold);
  const LEN = 58;
  const wSwim = Math.max(0, 1 - p.pawFold - p.pawHold - p.pawReach);
  const paw = (near: boolean, ordinal: number) => {
    const side = near ? 1 : -1;
    const swimTip = add(attach, mul(rot(norm(add(TA, mul(ventA, 0.42))), Math.sin(TAU * p.pawPhase + (near ? 0 : Math.PI)) * deg(16) * sgn), LEN));
    const c1 = g.at(0.1);
    const foldTip = add(add({ x: c1.x, y: c1.y }, mul(mul({ x: c1.nx, y: c1.ny }, sgn), c1.w * 0.86 * ra)), mul(fwdA, side * 13));
    // la patte proche se pose sur l'étoile, la patte éloignée l'entoure côté tête
    const holdTip = near
      ? add(add(g.holdPos, mul(TA, opts.starR * 0.3)), mul(ventA, -opts.starR * 0.05))
      : add(add(g.holdPos, mul(TA, -opts.starR * 0.6)), mul(ventA, opts.starR * 0.1));
    const reachTip = add(attach, mul(norm(add(mul(fwdA, 0.9), mul(ventA, 0.75))), LEN * 1.35 + side * 6));
    let tip = { x: 0, y: 0 };
    tip = add(tip, mul(swimTip, wSwim));
    tip = add(tip, mul(foldTip, p.pawFold));
    tip = add(tip, mul(holdTip, p.pawHold));
    tip = add(tip, mul(reachTip, p.pawReach));
    const att = add(attach, mul(TA, side * 6));
    const mid = mix(att, tip, 0.5);
    const ctrl = add(add(mid, mul(ventA, 12 + 6 * p.pawFold + 22 * p.pawHold)), mul(TA, side * 10 * p.pawHold));
    ctx.beginPath();
    ctx.moveTo(att.x, att.y);
    ctx.quadraticCurveTo(ctrl.x, ctrl.y, tip.x, tip.y);
    ctx.strokeStyle = INK; ctx.lineWidth = 21; ctx.lineCap = 'round'; ctx.stroke();
    ctx.strokeStyle = near ? PAW : PAW_D; ctx.lineWidth = 16; ctx.stroke();
    ctx.beginPath(); ctx.arc(tip.x, tip.y, 13.5, 0, TAU);
    ctx.fillStyle = near ? PAW : PAW_D; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
    const td = norm(sub(tip, att));
    ctx.beginPath();
    for (const o of [-5, 0, 5]) { const px = tip.x + td.x * 4 + -td.y * o, py = tip.y + td.y * 4 + td.x * o; ctx.moveTo(px, py); ctx.lineTo(px + td.x * 8, py + td.y * 8); }
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 2; ctx.stroke();
    void ordinal;
  };
  paw(false, 0);
  if (opts.held > 0) drawStar(ctx, g.holdPos.x, g.holdPos.y, opts.starR, opts.starT, 1.0, opts.held);

  // --- tête ---
  const { C, fwd, vent, dors, R } = g;
  const ang = Math.atan2(fwd.y, fwd.x);
  const pt = (f: number, vv: number) => add(add(C, mul(fwd, R * f)), mul(vent, R * vv * ra));
  // crâne
  ctx.beginPath(); ctx.arc(C.x, C.y, R, 0, TAU);
  ctx.fillStyle = HEAD; ctx.fill();
  // calotte plus foncée
  ctx.save(); ctx.beginPath(); ctx.arc(C.x, C.y, R, 0, TAU); ctx.clip();
  ctx.beginPath(); ctx.arc(C.x + dors.x * R * 0.55, C.y + dors.y * R * 0.55, R * 0.95, 0, TAU);
  ctx.fillStyle = 'rgba(90,58,38,0.45)'; ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.arc(C.x, C.y, R, 0, TAU);
  ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.stroke();
  // petite oreille ronde sur le côté du crâne
  const ear = add(pt(-0.42, -0.52), mul(dors, p.earFlick * 4));
  ctx.beginPath(); ctx.arc(ear.x, ear.y, R * 0.15, 0, TAU);
  ctx.fillStyle = '#9a6a48'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.beginPath(); ctx.arc(ear.x + fwd.x * R * 0.03, ear.y + fwd.y * R * 0.03, R * 0.075, 0, TAU); ctx.fillStyle = '#4a2e1c'; ctx.fill();
  // museau
  const mz = pt(0.66, 0.18);
  ctx.beginPath(); ctx.ellipse(mz.x, mz.y, R * 0.47, R * 0.36, ang, 0, TAU);
  ctx.fillStyle = MUZZLE; ctx.fill(); ctx.strokeStyle = 'rgba(23,16,11,0.55)'; ctx.lineWidth = 2.2; ctx.stroke();
  // joue rosée
  if (p.happy > 0.01) {
    const ch = pt(0.1, 0.5);
    ctx.beginPath(); ctx.ellipse(ch.x, ch.y, R * 0.2, R * 0.12, ang, 0, TAU);
    ctx.fillStyle = `rgba(230,120,110,${0.35 * p.happy})`; ctx.fill();
  }
  // moustaches
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,250,240,0.8)';
  // moustaches : en éventail depuis le museau, vers le ventre et l'arrière
  const wo = pt(0.8, 0.42);
  for (const a0 of [-12, 14, 40]) {
    // direction de base = ventre, tournée vers l'arrière (-fwd) de a0 degrés
    const dir = norm(add(mul(vent, Math.cos(deg(a0 + 20 + p.whisker * 6))), mul(fwd, -Math.sin(deg(a0 + 20 + p.whisker * 6)))));
    const l = R * (0.62 + Math.abs(a0) * 0.002);
    const e = add(wo, mul(dir, l));
    const cp = add(add(wo, mul(dir, l * 0.5)), mul(fwd, -4));
    ctx.beginPath(); ctx.moveTo(wo.x, wo.y); ctx.quadraticCurveTo(cp.x, cp.y, e.x, e.y); ctx.stroke();
  }
  // bouche : longe le bas du museau, le coin remonte quand elle sourit
  const m0 = pt(1.04, 0.3);
  const smileK = 1 + 0.6 * p.happy;
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineCap = 'round';
  if (p.mouthOpen > 0.05) {
    const mo = pt(0.82, 0.48);
    ctx.beginPath(); ctx.ellipse(mo.x, mo.y, R * 0.1 * p.mouthOpen + 2, R * 0.14 * p.mouthOpen + 2, ang, 0, TAU);
    ctx.fillStyle = '#3a1a16'; ctx.fill(); ctx.stroke();
  } else {
    const e1 = pt(0.56, 0.46 - 0.14 * p.happy), c1 = pt(0.84, 0.46 + 0.1 * smileK);
    ctx.beginPath(); ctx.moveTo(m0.x, m0.y); ctx.quadraticCurveTo(c1.x, c1.y, e1.x, e1.y); ctx.stroke();
  }
  // nez
  const nz = g.nose;
  ctx.save(); ctx.translate(nz.x, nz.y); ctx.rotate(ang);
  ctx.beginPath(); ctx.moveTo(R * 0.14, 0); ctx.quadraticCurveTo(R * 0.05, -R * 0.14, -R * 0.12, -R * 0.08); ctx.quadraticCurveTo(-R * 0.16, 0.02 * R, -R * 0.1, R * 0.1); ctx.quadraticCurveTo(R * 0.04, R * 0.14, R * 0.14, 0);
  ctx.fillStyle = INK; ctx.fill();
  ctx.beginPath(); ctx.arc(-R * 0.03, -R * 0.045, R * 0.035, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill();
  ctx.restore();
  // œil
  const ey = g.eye;
  const er = R * 0.2 * (1 + 0.3 * p.surprise) * (1 - 0.3 * p.squint);
  ctx.save(); ctx.translate(ey.x, ey.y); ctx.rotate(ang);
  if (p.happy > 0.5) {
    ctx.beginPath(); ctx.arc(0, -sgn * er * 0.3, er * 0.95, sgn > 0 ? 0 : Math.PI, sgn > 0 ? Math.PI : TAU);
    ctx.strokeStyle = INK; ctx.lineWidth = 4.2; ctx.stroke();
  } else {
    const b = Math.max(0.06, p.blink);
    ctx.scale(1, b);
    ctx.beginPath(); ctx.ellipse(0, 0, er, er * 1.1, 0, 0, TAU);
    ctx.fillStyle = '#f4efe6'; ctx.fill();
    let px = 0, py = 0;
    if (p.lookAt) {
      const dir = norm(sub(p.lookAt, ey));
      px = dot(dir, fwd); py = dot(dir, vent);
      const l = Math.hypot(px, py) || 1; const k = Math.min(1, l) / l; px *= k; py *= k;
    }
    ctx.beginPath(); ctx.ellipse(px * er * 0.32, -py * er * 0.35 * sgn, er * 0.72, er * 0.8, 0, 0, TAU);
    ctx.fillStyle = '#1b120d'; ctx.fill();
    ctx.beginPath(); ctx.arc(px * er * 0.32 + er * 0.2, -py * er * 0.35 * sgn + er * 0.3 * sgn, er * 0.22, 0, TAU);
    ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fill();
    ctx.beginPath(); ctx.arc(px * er * 0.32 - er * 0.25, -py * er * 0.35 * sgn - er * 0.25 * sgn, er * 0.1, 0, TAU);
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill();
    ctx.scale(1, 1 / b);
    ctx.beginPath(); ctx.ellipse(0, 0, er, er * 1.1 * b, 0, 0, TAU);
    ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
  }
  // sourcil
  ctx.beginPath();
  const by = (er * 1.45 + R * 0.05 + p.brow * R * 0.07) * sgn;
  ctx.moveTo(-er * 0.9, by - p.brow * 3 * sgn); ctx.quadraticCurveTo(0, by + er * 0.35 * sgn, er * 0.9, by + p.squint * 5 * sgn);
  ctx.strokeStyle = 'rgba(23,16,11,0.75)'; ctx.lineWidth = 3.5; ctx.stroke();
  ctx.restore();

  paw(true, 1);
}

export const otterNosePos = (g: OtterGeo) => g.nose;
export const otterLen = (g: OtterGeo) => len(sub(g.spine[0], g.spine[g.spine.length - 1]));
