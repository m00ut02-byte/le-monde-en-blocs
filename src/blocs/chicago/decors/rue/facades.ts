import type { V3 } from '../../../kit/camera';
import { hash2 } from '../../../kit/noise';
import { Chantier, Ouv, Peau, murPerce, ton } from './commun';

// Les FAÇADES de 1860 : basses (2 ou 3 étages), mitoyennes, de bois (faux fronton, pignon) ou de brique (rouge,
// crème, sombre). Fenêtres à carreaux, volets, enseignes peintes, auvents sur poteaux, poteaux d'attache.
// Côté nord : façades sur z = 0 (vers +Z) ; côté sud : sur z = 16 (vers −Z) ; fond de la place : z = 48 (vers −Z).

type TypeLot = 'bois' | 'pignon' | 'brique2' | 'brique3';
export type Lot = { x0: number; x1: number; type: TypeLot; peau: Peau; couleur: string; volets: string; boiserie: string; prof: number; auvent: boolean; attache: boolean; enseigne?: string; seed: number };

export const COTE_NORD = [-110, -101, -93, -86, -78, -70, -63, -55, -47, -40, -33, -26, -18, -10, -3.5, 3.5, 10, 18, 26, 33, 40, 47, 55, 63, 70, 78, 86, 93, 101, 110];
export const COTE_SUD = [-110, -102, -95, -87, -80, -72, -65, -58, -51, -44, -37, -30, -22, 22, 30, 37, 44, 51, 58, 65, 72, 80, 87, 95, 102, 110];
export const FOND_PLACE = [-38, -30, -23, -15, -7.5, 0, 7.5, 15, 23, 30, 38];
/** façade sud et fond de la place */
export const Z_SUD = 16;
export const Z_PLACE = 48;
export const DEMI_PLACE = 22;

const ENSEIGNES = ['SELLERIE', 'FORGE', 'MERCERIE', 'PENSION', 'BAZAR', 'TABAC', 'BOUCHERIE', 'BARBIER', 'TAILLEUR', 'MEUBLES', 'BOULANGERIE', 'LIBRAIRIE', 'CORDONNIER', 'DRAPIER', 'SALOON', 'PHARMACIE', 'GRAINS', 'HORLOGER'];
const BOIS_COUL = ['#9a9282', '#b49a68', '#7e8a76', '#8a5a44', '#a8a08c', '#6e7a84', '#b8a47a', '#7a6a58'];
const VOLETS = ['#3e5a3a', '#5a3428', '#2e4250', '#4a3a2a', '#56603a'];
const TYPES: TypeLot[] = ['bois', 'brique2', 'pignon', 'brique3', 'bois', 'brique2'];

/** Les lots d'une rangée (bornes x), types et couleurs tirés de façon stable. */
export function lots(bornes: number[], graine: number, sautDe?: [number, number]): Lot[] {
  const l: Lot[] = [];
  for (let i = 0; i < bornes.length - 1; i++) {
    const x0 = bornes[i], x1 = bornes[i + 1];
    if (x1 - x0 > 12) continue; // trou de la place (côté sud)
    if (sautDe && x1 > sautDe[0] + 1e-3 && x0 < sautDe[1] - 1e-3) continue;
    const h = (k: number) => hash2(i * 7 + graine, k, 451);
    const type = TYPES[(i * 5 + graine + Math.floor(h(1) * 2)) % TYPES.length];
    const brique = type === 'brique2' || type === 'brique3';
    const peau: Peau = brique ? (['rouge', 'creme', 'rouge', 'sombre'] as Peau[])[Math.floor(h(2) * 4)] : 'bois';
    const couleur = brique ? ton('#f2ece4', 0.92 + 0.12 * h(3)) : BOIS_COUL[Math.floor(h(3) * BOIS_COUL.length)];
    l.push({
      x0, x1, type, peau, couleur,
      volets: VOLETS[Math.floor(h(4) * VOLETS.length)],
      boiserie: h(5) < 0.55 ? '#e2d8c0' : h(5) < 0.8 ? '#4a3626' : '#6a2a22',
      prof: 10 + 4 * h(6),
      auvent: h(7) < 0.62,
      attache: h(8) < 0.45,
      enseigne: h(9) < 0.85 ? ENSEIGNES[(i * 7 + graine * 3) % ENSEIGNES.length] : undefined,
      seed: i * 13 + graine * 101,
    });
  }
  return l;
}

/** Fenêtre complète : encadrement, appui, linteau, vitre (sombre ou qui s'allume), petits bois, volets. */
function fenetre(ch: Chantier, L: Lot, o: Ouv, k: number, volets: boolean, linteau: boolean) {
  const uni = ch.peaux.uni;
  const h = (j: number) => hash2(L.seed + k * 17, j, 461);
  const tr = L.boiserie;
  const e = 0.07;
  ch.b(uni, [o.xa - e, o.ya, 0], [o.xa, o.yb, 0.04], tr);
  ch.b(uni, [o.xb, o.ya, 0], [o.xb + e, o.yb, 0.04], tr);
  ch.b(uni, [o.xa - e, o.yb, 0], [o.xb + e, o.yb + e, 0.04], tr);
  ch.b(uni, [o.xa - 0.1, o.ya - 0.07, 0], [o.xb + 0.1, o.ya, 0.11], linteau ? '#d6ccb8' : ton(tr, 0.9));
  if (linteau) ch.b(uni, [o.xa - 0.14, o.yb + e, 0], [o.xb + 0.14, o.yb + e + 0.2, 0.05], ton('#d8cfbd', 0.95 + 0.1 * h(1)));
  // vitre au fond de l'embrasure, petits bois (2 × 3 carreaux)
  const chaude = h(2) < 0.42;
  ch.b(chaude ? ch.chaudes : ch.vitres, [o.xa, o.ya, -0.16], [o.xb, o.yb, -0.13], chaude ? '#3a3632' : ton('#34404c', 0.9 + 0.2 * h(3)));
  const xm = (o.xa + o.xb) / 2;
  ch.b(uni, [xm - 0.025, o.ya, -0.13], [xm + 0.025, o.yb, -0.1], tr);
  for (const t of [1 / 3, 2 / 3]) {
    const y = o.ya + (o.yb - o.ya) * t;
    ch.b(uni, [o.xa, y - 0.02, -0.13], [o.xb, y + 0.02, -0.1], tr);
  }
  if (!volets) return;
  const w = (o.xb - o.xa) / 2;
  const v = ton(L.volets, 0.92 + 0.16 * h(4));
  // fermés quand la rue est malade (sauf une fenêtre sur quatre, qui reste éclairée pour la lisibilité)
  const seFerme = h(5) < 0.75;
  const ouverts = seFerme ? ch.voletsOS : ch.voletsO;
  ch.b(ouverts, [o.xa - e - w, o.ya, 0.005], [o.xa - e - 0.01, o.yb, 0.045], v);
  ch.b(ouverts, [o.xb + e + 0.01, o.ya, 0.005], [o.xb + e + w, o.yb, 0.045], v);
  for (const s of [-1, 1]) {
    const xa = s < 0 ? o.xa - e - w : o.xb + e + 0.01, xb = s < 0 ? o.xa - e - 0.01 : o.xb + e + w;
    for (const t of [0.3, 0.7]) ch.b(ouverts, [xa + 0.03, o.ya + (o.yb - o.ya) * t - 0.02, 0.045], [xb - 0.03, o.ya + (o.yb - o.ya) * t + 0.02, 0.06], ton(v, 0.8));
  }
  if (seFerme) {
    ch.b(ch.voletsC, [o.xa, o.ya, -0.07], [xm - 0.01, o.yb, -0.03], v);
    ch.b(ch.voletsC, [xm + 0.01, o.ya, -0.07], [o.xb, o.yb, -0.03], ton(v, 0.94));
    for (const t of [0.2, 0.5, 0.8]) ch.b(ch.voletsC, [o.xa + 0.03, o.ya + (o.yb - o.ya) * t - 0.02, -0.03], [o.xb - 0.03, o.ya + (o.yb - o.ya) * t + 0.02, -0.015], ton(v, 0.78));
  }
}

/** Une façade complète et son corps de bâtiment. */
export function facade(ch: Chantier, L: Lot) {
  const { x0, x1 } = L;
  const W = x1 - x0, xc = (x0 + x1) / 2;
  const h = (k: number) => hash2(L.seed, k, 433);
  const mur = ch.peaux[L.peau], uni = ch.peaux.uni;
  const brique = L.peau !== 'bois';
  const niv = L.type === 'brique3' ? [0, 3.8, 7.0, 10.0] : L.type === 'brique2' ? [0, 3.8, 7.2] : [0, 3.5, 6.5];
  const Ht = niv[niv.length - 1];
  const sommet = L.type === 'bois' ? Ht + 1.1 + 0.9 * h(1) : L.type === 'pignon' ? Ht : Ht + 0.55;
  const tr = L.boiserie;
  // corps du bâtiment (toit plat ou à deux pans le long de Z), cheminées
  ch.b(mur, [x0 + 0.03, 0, -L.prof], [x1 - 0.03, Ht - 0.15, -0.2], ton(L.couleur, 0.8));
  if (!brique) {
    for (let k = 0; k < 5; k++) {
      const hw = (W / 2) * (1 - k / 5.4);
      ch.b(uni, [xc - hw, Ht - 0.15 + k * 0.42, -L.prof - 0.2], [xc + hw, Ht + 0.27 + k * 0.42, -0.3], k % 2 ? '#4e4440' : '#585048');
    }
  }
  for (const s of [-1, 1]) {
    if (h(20 + s) < 0.6) {
      const x = s < 0 ? x0 + 0.8 : x1 - 1.4;
      const zc = -L.prof * (0.3 + 0.4 * h(22 + s));
      ch.b(ch.peaux[brique ? L.peau : 'rouge'], [x, Ht - 0.2, zc - 0.35], [x + 0.6, Ht + 1.6 + (brique ? 0 : 1.4), zc + 0.35], '#d8d0c8');
      ch.b(uni, [x - 0.05, Ht + 1.6 + (brique ? 0 : 1.4), zc - 0.4], [x + 0.65, Ht + 1.72 + (brique ? 0 : 1.4), zc + 0.4], '#4a4440');
    }
  }
  // ——— ouvertures ———
  const ouv: Ouv[] = [];
  const rez: { o: Ouv; porte: boolean }[] = [];
  const yv = brique ? 0.75 : 0.8, yh = brique ? 3.0 : 2.7;
  if (W >= 7.5) {
    rez.push({ o: { xa: xc - 0.6, xb: xc + 0.6, ya: 0.27, yb: 2.65 }, porte: true });
    rez.push({ o: { xa: x0 + 0.7, xb: xc - 0.95, ya: yv, yb: yh }, porte: false });
    rez.push({ o: { xa: xc + 0.95, xb: x1 - 0.7, ya: yv, yb: yh }, porte: false });
  } else {
    const gauche = h(2) < 0.5;
    const xp = gauche ? x0 + 1.25 : x1 - 1.25;
    rez.push({ o: { xa: xp - 0.55, xb: xp + 0.55, ya: 0.27, yb: 2.6 }, porte: true });
    rez.push({ o: gauche ? { xa: x0 + 2.2, xb: x1 - 0.6, ya: yv, yb: yh } : { xa: x0 + 0.6, xb: x1 - 2.2, ya: yv, yb: yh }, porte: false });
  }
  for (const r of rez) ouv.push(r.o);
  const etages: { o: Ouv; k: number }[] = [];
  for (let e = 1; e < niv.length - 1; e++) {
    const n = Math.max(2, Math.round(W / (brique ? 2.1 : 2.5)));
    const ww = brique ? 0.95 : 0.9, wh = brique ? 1.75 : 1.5;
    const y0 = niv[e] + (brique ? 0.75 : 0.8);
    for (let i = 0; i < n; i++) {
      const x = x0 + (W * (i + 0.5)) / n;
      const o = { xa: x - ww / 2, xb: x + ww / 2, ya: y0, yb: y0 + wh };
      ouv.push(o);
      etages.push({ o, k: e * 10 + i });
    }
  }
  if (L.type === 'pignon') {
    const o = { xa: xc - 0.4, xb: xc + 0.4, ya: Ht + 0.7, yb: Ht + 1.7 };
    etages.push({ o, k: 99 });
  }
  // mur de façade percé
  murPerce(ch, mur, x0, x1, 0, sommet, ouv, -0.2, 0, L.couleur, brique ? 0.07 : 0.04, L.seed);
  if (L.type === 'pignon') {
    const pas = 0.45, n = 7;
    const ouvP = [etages[etages.length - 1].o];
    for (let k = 0; k < n; k++) {
      const hw = (W / 2) * (1 - (k + 1) / (n + 0.8));
      murPerce(ch, mur, xc - hw, xc + hw, Ht + k * pas, Ht + (k + 1) * pas, ouvP, -0.2, 0, L.couleur, 0.03, L.seed + k);
      const hr = (W / 2 + 0.35) * (1 - k / (n + 0.8));
      for (const s of [-1, 1]) ch.b(uni, [xc + s * hr - (s > 0 ? 0.8 : 0), Ht + k * pas, -L.prof], [xc + s * hr + (s > 0 ? 0 : 0.8), Ht + (k + 1) * pas, 0.35], k % 2 ? '#4a3e38' : '#544842');
    }
    ch.b(uni, [xc - 0.6, Ht + n * pas, -L.prof], [xc + 0.6, Ht + n * pas + 0.25, 0.35], '#3e3430');
  }
  // ——— boiseries, pierre, corniches ———
  if (brique) {
    // chaînes d'angle et cordons de pierre claire
    for (const s of [0, 1]) {
      let y = 0.25, k = 0;
      while (y < Ht - 0.1) {
        const w = k % 2 ? 0.32 : 0.55, yb = Math.min(Ht, y + 0.34);
        const c = ton('#d8cfbd', 0.92 + 0.12 * hash2(L.seed + s, k, 471));
        if (s === 0) ch.b(uni, [x0, y, 0], [x0 + w, yb - 0.03, 0.04], c);
        else ch.b(uni, [x1 - w, y, 0], [x1, yb - 0.03, 0.04], c);
        y = yb;
        k++;
      }
    }
    for (let e = 1; e < niv.length - 1; e++) ch.b(uni, [x0, niv[e] - 0.05, 0], [x1, niv[e] + 0.14, 0.07], '#cfc5b2');
    const cor = h(3) < 0.5 ? '#3e3a36' : '#5a4a3a';
    ch.b(uni, [x0 - 0.02, Ht + 0.05, 0], [x1 + 0.02, Ht + 0.4, 0.42], cor);
    ch.b(uni, [x0 - 0.02, Ht + 0.4, 0], [x1 + 0.02, Ht + 0.5, 0.5], ton(cor, 1.15));
    for (let x = x0 + 0.15; x < x1 - 0.1; x += 0.32) ch.b(uni, [x, Ht - 0.14, 0], [x + 0.13, Ht + 0.05, 0.16], ton(cor, 1.1));
  } else {
    for (const xa of [x0, x1 - 0.16]) ch.b(uni, [xa, 0, 0], [xa + 0.16, sommet, 0.05], tr);
    ch.b(uni, [x0, niv[1] - 0.12, 0], [x1, niv[1] + 0.08, 0.07], tr);
    if (L.type === 'bois') {
      // faux fronton : corniche à consoles, ressaut central
      ch.b(uni, [x0 - 0.05, sommet - 0.32, 0], [x1 + 0.05, sommet, 0.32], ton(tr, 0.95));
      ch.b(uni, [x0 - 0.08, sommet, 0], [x1 + 0.08, sommet + 0.08, 0.36], ton(tr, 0.82));
      for (let x = x0 + 0.4; x < x1 - 0.2; x += 1.1) ch.b(uni, [x, sommet - 0.62, 0], [x + 0.12, sommet - 0.32, 0.24], ton(tr, 0.9));
      if (h(4) < 0.6) {
        murPerce(ch, mur, xc - 1.4, xc + 1.4, sommet, sommet + 0.6, [], -0.2, 0, L.couleur, 0, L.seed + 7);
        ch.b(uni, [xc - 1.48, sommet + 0.6, 0], [xc + 1.48, sommet + 0.7, 0.3], ton(tr, 0.82));
      }
    } else {
      ch.b(uni, [x0, Ht - 0.1, 0], [x1, Ht + 0.06, 0.3], ton(tr, 0.9));
    }
  }
  // ——— rez-de-chaussée : vitrines, porte, enseigne ———
  const yE = brique ? 3.35 : 3.05;
  for (const { o, porte } of rez) {
    // encadrement épais (pilastres) et seuil
    ch.b(uni, [o.xa - 0.14, 0, 0], [o.xa, o.yb + 0.12, 0.08], tr);
    ch.b(uni, [o.xb, 0, 0], [o.xb + 0.14, o.yb + 0.12, 0.08], tr);
    ch.b(uni, [o.xa - 0.14, o.yb, 0], [o.xb + 0.14, o.yb + 0.14, 0.1], tr);
    if (porte) {
      const tp = ton(L.volets, 0.85);
      ch.b(uni, [o.xa, 0.27, -0.2], [o.xb, o.yb - 0.45, -0.16], tp);
      for (const y of [0.55, 1.35]) for (const s of [0, 1]) ch.b(uni, [o.xa + 0.1 + s * (o.xb - o.xa) * 0.5, y, -0.16], [o.xa + (o.xb - o.xa) * (0.5 + s * 0.5) - 0.1, y + 0.6, -0.13], ton(tp, 0.82));
      ch.b(uni, [o.xb - 0.24, 1.2, -0.16], [o.xb - 0.16, 1.28, -0.1], '#c8a050');
      const imposte = hash2(L.seed, 31, 433) < 0.6;
      ch.b(imposte ? ch.chaudes : ch.vitres, [o.xa, o.yb - 0.42, -0.17], [o.xb, o.yb, -0.14], imposte ? '#3a3632' : '#2e3842');
      ch.b(uni, [o.xa, o.yb - 0.47, -0.16], [o.xb, o.yb - 0.42, -0.12], tr);
    } else {
      const chaude = h(5) < 0.65;
      ch.b(chaude ? ch.chaudes : ch.vitres, [o.xa, o.ya, -0.17], [o.xb, o.yb, -0.14], chaude ? '#3c3834' : '#2e3842');
      const n = Math.max(2, Math.round((o.xb - o.xa) / 0.9));
      for (let i = 1; i < n; i++) {
        const x = o.xa + ((o.xb - o.xa) * i) / n;
        ch.b(uni, [x - 0.03, o.ya, -0.14], [x + 0.03, o.yb, -0.1], tr);
      }
      ch.b(uni, [o.xa, o.ya + (o.yb - o.ya) * 0.72 - 0.03, -0.14], [o.xb, o.ya + (o.yb - o.ya) * 0.72 + 0.03, -0.1], tr);
      ch.b(uni, [o.xa - 0.14, o.ya - 0.1, 0], [o.xb + 0.14, o.ya, 0.16], ton(tr, 0.9));
      // marchandises derrière la vitre (on les devine)
      for (let i = 0; i < 5; i++) {
        const x = o.xa + 0.2 + (o.xb - o.xa - 0.5) * hash2(L.seed, i, 481);
        const c = ['#c8a050', '#7a3a30', '#e0d8c0', '#4a6a8a', '#8a6a3a'][i];
        const hh = 0.2 + 0.35 * hash2(L.seed, i, 482);
        ch.b(uni, [x, o.ya + 0.02, -0.6], [x + 0.28, o.ya + 0.02 + hh, -0.3], c);
      }
    }
  }
  // bandeau d'enseigne
  if (L.enseigne) {
    const pan = h(6) < 0.5 ? '#2a2420' : h(6) < 0.75 ? '#e6dcc0' : '#5a2a22';
    const encre = pan === '#e6dcc0' ? '#2a1c14' : h(7) < 0.5 ? '#f0e2b8' : '#e8c050';
    ch.enseignes.push({ texte: L.enseigne, at: ch.p(xc, yE, 0.1), h: 0.4, lacet: ch.dir > 0 ? 0 : Math.PI, panneau: pan, encre });
    if (L.type === 'bois' && h(8) < 0.7) ch.enseignes.push({ texte: L.enseigne, at: ch.p(xc, sommet - 1.05, 0.1), h: 0.55, lacet: ch.dir > 0 ? 0 : Math.PI, panneau: ton(L.couleur, 1.15), encre: '#3a2a1e' });
  }
  for (const { o, k } of etages) fenetre(ch, L, o, k, !brique || h(9) < 0.5 || k === 99, brique);
  // auvent sur poteaux au-dessus du trottoir
  const yA = brique ? 3.75 : 3.15;
  if (L.auvent) {
    const c = h(10) < 0.5 ? '#5a4632' : '#6e665a';
    for (let s = 0; s < 3; s++) ch.b(uni, [x0 + 0.05, yA - s * 0.08, s * 0.62], [x1 - 0.05, yA + 0.08 - s * 0.08, (s + 1) * 0.62 + 0.04], ton(c, 1 - s * 0.05));
    ch.b(uni, [x0 + 0.05, yA - 0.42, 1.82], [x1 - 0.05, yA - 0.1, 1.9], ton(c, 0.85));
    const postes = W > 7 ? [x0 + 0.25, xc, x1 - 0.25] : [x0 + 0.25, x1 - 0.25];
    for (const x of postes) ch.b(uni, [x - 0.07, 0.25, 1.72], [x + 0.07, yA - 0.1, 1.86], ton(c, 0.9));
  }
  // poteaux d'attache plantés dans la boue au bord du trottoir
  if (L.attache && ch.dir > 0) {
    const c = '#5e4a36';
    const xa = x0 + 1.0, xb = x1 - 1.0;
    for (const x of [xa, xb]) ch.b(uni, [x - 0.08, -0.4, 2.3], [x + 0.08, 1.0, 2.46], c);
    ch.b(uni, [xa - 0.1, 0.84, 2.32], [xb + 0.1, 0.96, 2.44], ton(c, 1.1));
  }
}

/** Repères simples : centre de la façade d'un lot (pour poser un drapeau, une lanterne). */
export function centreLot(L: Lot, zf: number, dir: 1 | -1, y: number): V3 {
  return [(L.x0 + L.x1) / 2, y, zf + dir * 0.1];
}
