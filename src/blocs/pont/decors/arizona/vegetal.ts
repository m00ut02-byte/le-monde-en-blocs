import { hash2 } from '../../../kit/noise';
import type { V3 } from '../../../kit/camera';
import { pave, Tampon } from './mailleur';

// Plantes, cailloux et maisons de l'Arizona, en pavés ajoutés à un tampon (pied en (x, y0, z)).

const hs = (g: number, k: number) => hash2(g * 13 + k * 7, g * 5 - k * 3, 821);

/** Saguaro : fût côtelé de hauteur H, un à trois bras coudés. */
export function saguaro(t: Tampon, x: number, y0: number, z: number, H: number, g: number, nbBras?: number): Tampon {
  const e = 0.34;
  const te = 0.9 + 0.18 * hs(g, 0);
  const o = { lumBas: 0.68, teinte: te, graine: g };
  const tu = { cote: 'cactus' as const, haut: 'cactusHaut' as const };
  pave(t, [x - e, y0, z - e], [x + e, y0 + H, z + e], tu, o);
  pave(t, [x - e + 0.1, y0 + H, z - e + 0.1], [x + e - 0.1, y0 + H + 0.22, z + e - 0.1], tu, { teinte: te, graine: g + 1 });
  const nb = nbBras ?? (H < 3.6 ? 1 + Math.floor(hs(g, 1) * 1.99) : 1 + Math.floor(hs(g, 1) * 2.99));
  const eb = 0.24;
  for (let k = 0; k < nb; k++) {
    // les deux premiers bras partent vers +x et −x (ils se lisent depuis les caméras du sud), le troisième vers z
    const sx = k === 0 ? (hs(g, 2) > 0.5 ? 1 : -1) : k === 1 ? (hs(g, 2) > 0.5 ? -1 : 1) : 0;
    const sz = k === 2 ? (hs(g, 3) > 0.5 ? 1 : -1) : 0;
    const ha = H * (0.3 + 0.22 * hs(g, 4 + k));
    const len = 0.5 + 0.3 * hs(g, 8 + k);
    const haut = Math.min(H - 0.25 - ha, H * (0.26 + 0.26 * hs(g, 12 + k)));
    const cx = x + sx * (e + len), cz = z + sz * (e + len);
    // coude horizontal puis bras vertical
    const a: V3 = [Math.min(x + sx * e, cx + sx * eb) - (sx === 0 ? eb : 0), y0 + ha - eb, Math.min(z + sz * e, cz + sz * eb) - (sz === 0 ? eb : 0)];
    const b: V3 = [Math.max(x + sx * e, cx + sx * eb) + (sx === 0 ? eb : 0), y0 + ha + eb, Math.max(z + sz * e, cz + sz * eb) + (sz === 0 ? eb : 0)];
    pave(t, a, b, tu, { teinte: te * 0.97, graine: g + 20 + k, sansBas: false });
    pave(t, [cx - eb, y0 + ha + eb, cz - eb], [cx + eb, y0 + ha + haut, cz + eb], tu, { teinte: te, graine: g + 30 + k });
    pave(t, [cx - eb + 0.08, y0 + ha + haut, cz - eb + 0.08], [cx + eb - 0.08, y0 + ha + haut + 0.16, cz + eb - 0.08], tu, { teinte: te, graine: g + 40 + k });
  }
  return t;
}

/** Buisson sec (créosote, tumbleweed) : une touffe de petits pavés paille. */
export function buisson(t: Tampon, x: number, y0: number, z: number, g: number, ech = 1, tuile: 'buisson' | 'fleurs' = 'buisson'): Tampon {
  const n = 8 + Math.floor(hs(g, 0) * 5);
  for (let k = 0; k < n; k++) {
    const centre = k < 2;
    const w = (centre ? 0.13 : 0.06 + 0.07 * hs(g, 1 + k)) * ech, hh = (centre ? 0.42 + 0.2 * hs(g, 2 + k) : 0.16 + 0.36 * hs(g, 8 + k)) * ech;
    const r = centre ? 0.12 : 0.2 + 0.32 * hs(g, 14 + k), ang = hs(g, 20 + k) * 6.283 + k * 2.4;
    const dx = Math.cos(ang) * r * ech, dz = Math.sin(ang) * r * ech;
    const y = centre || hs(g, 30 + k) < 0.6 ? 0 : 0.15 * ech;
    pave(t, [x + dx - w, y0 + y, z + dz - w], [x + dx + w, y0 + y + hh, z + dz + w], tuile, { px: 32, lumBas: 0.6, teinte: 0.82 + 0.3 * hs(g, 26 + k), graine: g + k, sansBas: y === 0 });
  }
  return t;
}

/** Cailloux de roche rouge. */
export function caillou(t: Tampon, x: number, y0: number, z: number, g: number, ech = 1): Tampon {
  const n = 1 + Math.floor(hs(g, 0) * 2.99);
  for (let k = 0; k < n; k++) {
    const w = (0.18 + 0.3 * hs(g, 1 + k)) * ech * (k === 0 ? 1.3 : 0.8), hh = (0.16 + 0.34 * hs(g, 5 + k)) * ech * (k === 0 ? 1.3 : 0.8);
    const dx = k === 0 ? 0 : (hs(g, 9 + k) - 0.5) * 1.3 * ech, dz = k === 0 ? 0 : (hs(g, 13 + k) - 0.5) * 1.3 * ech;
    pave(t, [x + dx - w, y0, z + dz - w * 0.8], [x + dx + w, y0 + hh, z + dz + w * 0.8], { cote: ['roche', 'rocheFissure'], haut: 'roche' }, { lumBas: 0.6, teinte: 0.8 + 0.3 * hs(g, 17 + k), graine: g + k });
  }
  return t;
}

const DIRS8: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/** Palmier : stipe annelé un peu penché, bouquet de huit palmes qui retombent en gradins. */
export function palmier(t: Tampon, x: number, y0: number, z: number, H: number, g: number): Tampon {
  const n = Math.ceil(H);
  const penche = (hs(g, 0) - 0.5) * 1.6, penchez = (hs(g, 1) - 0.5) * 1.0;
  let xt = x, zt = z;
  for (let k = 0; k < n; k++) {
    const u = (k + 1) / n;
    xt = x + Math.round(penche * u * u * 5) / 5;
    zt = z + Math.round(penchez * u * u * 5) / 5;
    const e = k === 0 ? 0.32 : 0.24;
    pave(t, [xt - e, y0 + k * (H / n), zt - e], [xt + e, y0 + (k + 1) * (H / n), zt + e], 'stipe', { lumBas: k === 0 ? 0.65 : 1, teinte: 0.92 + 0.12 * hs(g, 2 + k), graine: g + k });
  }
  const yt = y0 + H;
  const te = 0.9 + 0.16 * hs(g, 30);
  pave(t, [xt - 0.36, yt - 0.1, zt - 0.36], [xt + 0.36, yt + 0.5, zt + 0.36], 'palme', { teinte: te * 0.9, graine: g, sansBas: false });
  DIRS8.forEach(([dx, dz], d) => {
    const diag = dx !== 0 && dz !== 0;
    const pas = diag ? 0.62 : 0.86;
    const leve = [0.34, 0.42, 0.12, -0.5][0] + hs(g, 40 + d) * 0.2;
    for (let s = 0; s < 4; s++) {
      const r = 0.55 + s * pas;
      const cx = xt + dx * r, cz = zt + dz * r;
      const y = yt + leve + [0, 0.1, -0.22, -0.78][s] - (diag ? 0.08 : 0);
      const l = (diag ? 0.36 : 0.46) - s * 0.03, w = 0.32 - s * 0.04;
      const ex = dx === 0 ? w : l, ez = dz === 0 ? w : l;
      if (s < 3) pave(t, [cx - ex, y, cz - ez], [cx + ex, y + 0.14, cz + ez], 'palme', { teinte: te * (1 - s * 0.04), graine: g + d * 7 + s, sansBas: false });
      else pave(t, [cx - ex * 0.7, y, cz - ez * 0.7], [cx + ex * 0.7, y + 0.6, cz + ez * 0.7], 'palme', { teinte: te * 0.86, graine: g + d * 7 + s, sansBas: false });
    }
  });
  return t;
}

/** Maison à colombages du « village anglais » : murs crème et poutres brunes, toit de tuiles en gradins (faîte le long de x). */
export function maison(t: Tampon, x: number, z: number, w: number, d: number, hMur: number, g: number): Tampon {
  pave(t, [x - w / 2, 0, z - d / 2], [x + w / 2, hMur, z + d / 2], 'colombage', { lumBas: 0.8, graine: g });
  const n = Math.ceil(d / 2 / 0.6);
  for (let k = 0; k <= n; k++) {
    const dz = d / 2 + 0.35 - k * 0.6;
    if (dz <= 0.1) break;
    pave(t, [x - w / 2 - 0.3, hMur + k * 0.5, z - dz], [x + w / 2 + 0.3, hMur + k * 0.5 + 0.5, z + dz], 'tuiles', { teinte: 0.9 + 0.14 * hs(g, k), graine: g + k, sansBas: false });
  }
  // cheminée, porte
  pave(t, [x + w / 4 - 0.3, hMur, z - 0.3], [x + w / 4 + 0.3, hMur + n * 0.5 + 1.0, z + 0.3], 'strate', { teinte: 0.8, graine: g });
  pave(t, [x - 0.45, 0, z + d / 2], [x + 0.45, 1.9, z + d / 2 + 0.06], 'stipe', { teinte: 0.6, graine: g });
  return t;
}
