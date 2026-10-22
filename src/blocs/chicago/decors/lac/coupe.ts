import { hash2, vnoise } from '../../../kit/noise';
import { Boite, construireBoites, LotBoites, memo } from '../../../parachute/decors/interieurs/outils';

// COUPE DE LA RUE (S05) : géométries construites UNE fois. Maquette coupée sur le plan z = 0 (face vue de face),
// profonde de P vers −Z. Ancienne chaussée (boue) à y = 0 de x = −2,25 à 2,25, anciens trottoirs de planches de
// 2,25 à 3 (dessus à 0,25), façades des immeubles sur x = ±3. Trois couleurs franches : terre du remblai (ocre), brique
// de la conduite (rouge), nouvelle rue (pavés gris-bleu) ; le reste (vieux sol, immeubles) est sourd ou clair.

export const COTES = {
  /** profondeur de la maquette (vers −Z) */
  P: 9,
  /** façades sur x = ±xF ; chaussée de −xC à xC */
  xF: 3,
  xC: 2.25,
  /** bord extérieur des immeubles et du sol */
  xB: 13.5,
  /** bas des strates, dessus du socle */
  yBas: -6,
  /** dessus du trottoir de 1860, dessus des fondations */
  yTrottoir: 0.25,
  /** la rue monte de 1,8 (et les immeubles aussi) */
  hausse: 1.8,
  /** la conduite : diamètre 1,2, posée sur l'ancienne rue (centre à y = 0,6) */
  conduite: { r: 0.6, cy: 0.6 },
  /** couches du remblai (dessus de chaque couche) ; la dernière est la nouvelle chaussée pavée */
  couches: [0.31, 0.62, 0.93, 1.24, 1.55, 1.8],
  /** niveaux des planchers (dessus) et hauteur d'étage */
  plancher0: 0.55,
  etage: 3.2,
  etages: 4,
};
const { P, xF, xC, xB, yBas, conduite } = COTES;
const zc = -P / 2;

// ——— Le vieux sol en strates (cubes de 0,5) + fondations de pierre + anciens trottoirs ———
export const STRATES = memo((): LotBoites => {
  const b: Boite[] = [];
  const s = 0.5;
  for (let x = -xB; x < xB - 1e-6; x += s)
    for (let y = yBas; y < 0 - 1e-6; y += s) {
      const cx = x + s / 2, cy = y + s / 2;
      const h = hash2(Math.round(cx * 4), Math.round(cy * 4), 901);
      const b2 = -2.6 + 1.2 * (vnoise(cx * 0.21, 0.3, 902) - 0.5);
      const b3 = -4.3 + 1.2 * (vnoise(cx * 0.17, 2.1, 903) - 0.5);
      let c: string;
      if (Math.abs(cx) >= xF && cy > -1) c = h > 0.66 ? '#8f8c85' : h > 0.33 ? '#86837c' : '#9a978f'; // fondations
      else if (cy > -0.5) c = h > 0.6 ? '#3f2f22' : h > 0.25 ? '#36281d' : '#463427'; // boue de l'ancienne rue (plus sombre que le remblai)
      else if (cy > b2) c = h > 0.92 ? '#3d3e2a' : h > 0.55 ? '#4e5134' : h > 0.2 ? '#565a3a' : '#484b30'; // marais (tourbe)
      else if (cy > b3) c = h > 0.84 ? '#4a7f98' : h > 0.45 ? '#617279' : '#5a6b72'; // limon gorgé d'eau, poches d'eau
      else c = h > 0.95 ? '#9a9890' : h > 0.5 ? '#868b90' : h > 0.2 ? '#7f848a' : '#8a8f94'; // argile bleue
      const j = (cy > -0.5 ? 0.04 : cy > b2 ? 0.07 : cy > b3 ? 0.03 : 0) + (hash2(Math.round(cx * 4), Math.round(cy * 4), 905) > 0.7 ? 0.04 : 0);
      b.push({ at: [cx, cy, (-P + j) / 2], size: [s, s, P + j], c, grain: 'uni', ecart: 0.05, pied: 1 });
    }
  // pieux de bois sous les fondations, racines du marais (ils dépassent un peu de la coupe)
  for (const sg of [-1, 1])
    for (const x of [xF + 0.4, xF + 2.6, xF + 4.8, xF + 7, xF + 9.2]) b.push({ at: [sg * x, -2.6, (0.14 - P) / 2], size: [0.3, 3.2, P + 0.14], c: '#4a3626', fil: 1 });
  for (let i = 0; i < 26; i++) {
    const x = -xB + 0.4 + hash2(i, 1, 906) * (2 * xB - 0.8), l = 0.25 + hash2(i, 2, 906) * 0.5;
    b.push({ at: [x, -0.55 - l / 2 - hash2(i, 3, 906) * 0.6, (0.15 - P) / 2], size: [0.06, l, P + 0.15], c: '#3b3a28', grain: 'uni', pied: 1 });
  }
  // dessus des fondations (de 0 à 0,25) sous les immeubles
  for (const sg of [-1, 1])
    for (let x = xF; x < xB - 1e-6; x += 0.5) b.push({ at: [sg * (x + 0.25), 0.125, zc], size: [0.5, 0.25, P], c: hash2(x, sg, 904) > 0.5 ? '#a3a098' : '#97948c', grain: 'uni', ecart: 0.04, pied: 1 });
  // anciens trottoirs de planches (dessus à 0,25)
  for (const sg of [-1, 1]) for (let k = 0; k < 3; k++) b.push({ at: [sg * (xC + 0.125 + k * 0.25), 0.125, zc], size: [0.24, 0.25, P], c: k % 2 ? '#8b7253' : '#967c5b', fil: 2 });
  return construireBoites(b);
});

// ——— La conduite de brique (deux rangs de briques en anneau), origine au point de pose (x = 0, y = 0) ———
export const CONDUITE = memo(() => {
  const b: Boite[] = [];
  const L = P + 0.04, z = (-P + 0.04) / 2;
  // trois rangs de briques (anneau de 0,36 à 0,6) : briques en relief de 7 cm devant un lit de mortier clair,
  // joints visibles entre les briques et entre les rangs ; intérieur gris foncé, filet d'eau au fond
  const rangs: [number, number, number, number][] = [[0.36, 0.44, 0, 14], [0.445, 0.52, 0.5, 17], [0.525, 0.6, 0.25, 20]];
  rangs.forEach(([r0, r1, dec, n], j) => {
    const rm = (r0 + r1) / 2;
    const corde = (2 * Math.PI * rm) / n;
    for (let i = 0; i < n; i++) {
      const th = ((i + dec) / n) * 2 * Math.PI;
      const rot: [number, number, number] = [0, 0, (th * 180) / Math.PI + 90];
      const at: [number, number, number] = [Math.cos(th) * rm, conduite.cy + Math.sin(th) * rm, 0];
      // mortier (pleine longueur, face avant à z = 0)
      b.push({ at: [at[0], at[1], z - 0.02], size: [corde * 1.08, r1 - r0 + 0.012, L - 0.04], c: '#b9b1a3', grain: 'uni', ecart: 0.03, pied: 1, rot });
      // brique : face avant à z = 0,11, un peu plus courte que la corde (joint)
      const h = hash2(i, j, 911);
      const c = h > 0.75 ? '#c95a3c' : h > 0.5 ? '#b44a30' : h > 0.25 ? '#d0684a' : '#a9452d';
      b.push({ at: [at[0], at[1], 0.11 - 0.06], size: [corde * 0.84, r1 - r0 - 0.012, 0.12], c, grain: 'uni', ecart: 0.07, pied: 1, rot });
    }
  });
  b.push({ at: [0, conduite.cy, -1.2], size: [0.66, 0.66, 0.05], c: '#3b3936', grain: 'uni', pied: 1 });
  b.push({ at: [0, conduite.cy - 0.33, z], size: [0.36, 0.05, L - 0.1], c: '#5d8797', grain: 'uni', pied: 1 });
  return construireBoites(b);
});

// ——— Le remblai : une géométrie par couche (pour la faire monter tranche par tranche) ———
const TERRE = ['#7f5f40', '#6c5036'];
export const COUCHES = memo((): LotBoites[] =>
  COTES.couches.map((yHaut, i) => {
    const b: Boite[] = [];
    const y0 = i === 0 ? 0 : COTES.couches[i - 1];
    const s = 0.25;
    for (let x = -xF; x < xF - 1e-6; x += s) {
      const cx = x + s / 2;
      const bas = Math.abs(cx) > xC && i === 0 ? COTES.yTrottoir : y0;
      const cy = (bas + yHaut) / 2;
      if (Math.hypot(cx, cy - conduite.cy) < conduite.r + 0.06) continue;
      const h = hash2(Math.round(cx * 8), i, 921);
      if (i === 5 && Math.abs(cx) < xC) {
        // nouvelle chaussée pavée (gris-bleu), bordures de granit
        const bord = Math.abs(cx) > xC - 0.25;
        b.push({ at: [cx, cy, zc], size: [s, yHaut - y0, P], c: bord ? '#b3b3ad' : h > 0.66 ? '#7d8996' : h > 0.33 ? '#8a95a1' : '#74808c', grain: 'uni', ecart: 0.07, pied: 1 });
        continue;
      }
      // terre brune en deux tons alternés par couche, grain par motte, quelques cailloux gris et mottes sombres
      const caillou = h > 0.965 ? '#8d8478' : h < 0.06 ? '#4f3b29' : TERRE[i % TERRE.length];
      b.push({ at: [cx, cy, zc], size: [s, yHaut - bas, P], c: caillou, grain: 'uni', ecart: 0.12, pied: 1 });
    }
    if (i === 5) {
      // nouveaux trottoirs de planches (dessus à 2,05) et bordure qui dépasse
      for (const sg of [-1, 1]) for (let k = 0; k < 3; k++) b.push({ at: [sg * (xC + 0.125 + k * 0.25), yHaut + 0.125, zc], size: [0.24, 0.25, P], c: k % 2 ? '#b08b5d' : '#bb966a', fil: 2 });
      for (const sg of [-1, 1]) b.push({ at: [sg * (xC - 0.1), yHaut + 0.06, zc], size: [0.2, 0.12, P], c: '#c0c0ba', grain: 'uni', pied: 1 });
    }
    return construireBoites(b);
  }),
);

// ——— Les immeubles coupés (côté droit, x > 0 ; le gauche est le miroir avec d'autres couleurs) ———
const PAPIERS: string[][] = [
  ['#b8c4b4', '#c9bc9c', '#aab8c6', '#c2b8c8'],
  ['#c9bc9c', '#b4c3cc', '#bfc7ae', '#cdbfae'],
];
export const IMMEUBLE = memo(() =>
  [0, 1].map((v) => {
    const b: Boite[] = [];
    const X0 = xF, X1 = xB;
    const mur = 0.45, xi = X0 + mur;
    const { plancher0, etage, etages } = COTES;
    const yToit = plancher0 + etage * etages;
    const creme = v ? '#e9e0cd' : '#e4dccb';
    // poutre de sole (bois sombre) et plancher du rez-de-chaussée
    b.push({ at: [(X0 + X1) / 2, 0.4, zc], size: [X1 - X0, 0.3, P], c: '#5b4330', fil: 0 });
    b.push({ at: [(xi + X1) / 2, 0.52, zc], size: [X1 - xi, 0.06, P - 0.3], c: '#a77b4e', fil: 0 });
    // mur de façade : plein derrière la coupe, percé (porte, fenêtres) dans la tranche coupée
    const zOuv = 1.3;
    b.push({ at: [X0 + mur / 2, (0.55 + yToit) / 2, -zOuv - (P - zOuv) / 2], size: [mur, yToit - 0.55, P - zOuv], c: creme, grain: 'uni', ecart: 0.03 });
    const trous: [number, number][] = [[0.55, 2.75]];
    for (let k = 1; k < etages; k++) trous.push([plancher0 + etage * k + 0.85, plancher0 + etage * k + 2.45]);
    let y = 0.55;
    for (const [a, c] of [...trous, [yToit, yToit] as [number, number]]) {
      if (a > y) b.push({ at: [X0 + mur / 2, (y + a) / 2, -zOuv / 2], size: [mur, a - y, zOuv], c: creme, grain: 'uni', ecart: 0.03 });
      y = c;
    }
    for (let k = 1; k < etages; k++) {
      const yf = plancher0 + etage * k;
      b.push({ at: [X0 + mur / 2, yf + 1.65, -zOuv / 2], size: [0.06, 1.6, zOuv], c: '#9fbdd0', grain: 'uni', pied: 1 });
      b.push({ at: [X0 + mur / 2, yf + 1.65, -zOuv / 2], size: [0.1, 0.07, zOuv], c: '#f2ede2', grain: 'uni', pied: 1 });
      b.push({ at: [X0 + mur / 2 - 0.02, yf + 0.82, -zOuv / 2], size: [mur + 0.18, 0.08, zOuv + 0.1], c: '#cfc8b8', grain: 'uni', pied: 1 });
    }
    // porte d'entrée ouverte vers l'intérieur, face à la coupe (verte, panneaux, bouton de laiton)
    b.push({ at: [xi + 0.55, 1.65, -0.09], size: [1.1, 2.2, 0.08], c: v ? '#3f6b4a' : '#36597a', grain: 'uni', ecart: 0.02 });
    for (const yy of [1.05, 2.15]) b.push({ at: [xi + 0.55, yy, -0.04], size: [0.75, 0.75, 0.03], c: v ? '#4c7c57' : '#42678a', grain: 'uni', pied: 1 });
    b.push({ at: [xi + 1.0, 1.55, -0.03], size: [0.08, 0.08, 0.05], c: '#d9b25a', grain: 'uni', pied: 1 });
    b.push({ at: [X0 + mur / 2, 2.83, -zOuv / 2], size: [mur + 0.2, 0.16, zOuv + 0.1], c: '#cfc8b8', grain: 'uni', pied: 1 });
    // planchers des étages (tranche crème, dessus de bois), toit d'ardoise, corniche, cheminée de pierre
    for (let k = 1; k <= etages; k++) {
      const yf = plancher0 + etage * k;
      b.push({ at: [(xi + X1) / 2, yf - 0.14, zc], size: [X1 - xi, 0.22, P], c: creme, grain: 'uni', ecart: 0.02 });
      if (k < etages) b.push({ at: [(xi + X1) / 2, yf - 0.02, zc + 0.15], size: [X1 - xi, 0.05, P - 0.3], c: '#b08455', fil: 0 });
    }
    b.push({ at: [(X0 + X1) / 2, yToit + 0.06, zc], size: [X1 - X0, 0.1, P], c: '#5d6168', grain: 'uni' });
    b.push({ at: [X0 + 0.25, yToit + 0.32, zc], size: [1.1, 0.5, P + 0.2], c: '#d6cdbb', grain: 'uni' });
    b.push({ at: [X0 - 0.2, yToit + 0.62, zc], size: [0.7, 0.12, P + 0.3], c: '#cbc2b0', grain: 'uni' });
    b.push({ at: [X0 + 4.5, yToit + 1.0, -5.5], size: [0.9, 1.9, 0.9], c: '#8d8a85', grain: 'uni' });
    b.push({ at: [X0 + 4.5, yToit + 2.0, -5.5], size: [1.05, 0.14, 1.05], c: '#5f5c58', grain: 'uni' });
    // mur du fond de chaque pièce (papier peint), fenêtre du fond lumineuse, mobilier
    for (let k = 0; k < etages; k++) {
      const y0 = plancher0 + etage * k, y1 = y0 + etage - 0.25;
      b.push({ at: [(xi + X1) / 2, (y0 + y1) / 2, -P + 0.15], size: [X1 - xi, y1 - y0, 0.3], c: PAPIERS[v][k], grain: 'uni', ecart: 0.02 });
      b.push({ at: [(xi + X1) / 2, y0 + 0.12, -P + 0.33], size: [X1 - xi, 0.24, 0.06], c: '#8a6a4a', grain: 'uni', pied: 1 });
    }
    const meuble = (x: number, y: number, z: number, sx: number, sy: number, sz: number, c: string, grain: 'bois' | 'uni' = 'bois') => b.push({ at: [x + X0 - 4, y + sy / 2, z], size: [sx, sy, sz], c, grain });
    const f = (k: number) => plancher0 + etage * (v ? [0, 2, 1, 3][k] : k);
    // boutique (rez-de-chaussée) : comptoir, étagères, bocaux bleus, jaunes et verts
    meuble(8.6, f(0), -4.2, 3.2, 1.0, 0.8, '#7a5536');
    meuble(8.6, f(0) + 1.0, -4.2, 3.4, 0.06, 0.95, '#9c7048');
    for (let k = 0; k < 3; k++) {
      meuble(9.3, f(0) + 1.3 + k * 0.6, -8.45, 4.2, 0.07, 0.6, '#8a6440');
      for (let i = 0; i < 7; i++) {
        const c = ['#4f76a8', '#d8b24a', '#5e8f5a', '#e3d7b8'][(i + k + v) % 4];
        meuble(7.5 + i * 0.6, f(0) + 1.37 + k * 0.6, -8.45, 0.32, 0.34 - (i % 2) * 0.08, 0.32, c, 'uni');
      }
    }
    // salon : table, deux chaises, tableau
    meuble(8.0, f(1), -5.5, 1.8, 0.78, 1.0, '#8b5e3c');
    for (const dx of [-1.3, 1.3]) {
      meuble(8.0 + dx, f(1), -5.5, 0.45, 0.45, 0.45, '#6e4a30');
      meuble(8.0 + dx * 1.18, f(1) + 0.45, -5.5, 0.08, 0.6, 0.45, '#6e4a30');
    }
    meuble(10.8, f(1) + 1.2, -P + 0.33, 1.3, 0.9, 0.05, '#c9a24a', 'uni');
    meuble(10.8, f(1) + 1.28, -P + 0.37, 1.1, 0.74, 0.03, '#6f8aa0', 'uni');
    // chambre : lit à couverture bleue, armoire
    meuble(8.8, f(2), -6.8, 2.3, 0.45, 1.5, '#7a5536');
    meuble(8.8, f(2) + 0.45, -6.8, 2.2, 0.16, 1.45, '#5b7ea6', 'uni');
    meuble(7.85, f(2) + 0.45, -6.8, 0.45, 0.2, 1.1, '#efe9dc', 'uni');
    meuble(12.4, f(2), -7.6, 1.2, 2.3, 0.7, '#6b4a31');
    // grenier : caisses et tonneau
    meuble(7.2, f(3), -6.5, 1.1, 0.8, 0.9, '#a4804f');
    meuble(7.4, f(3) + 0.8, -6.6, 0.8, 0.6, 0.7, '#b48e5b');
    meuble(9.6, f(3), -7.4, 0.8, 1.1, 0.8, '#6e4b30');
    return construireBoites(b);
  }),
);

/** lampes (lueur chaude, non éclairée) : suspensions des pièces et lanterne de façade, côté droit */
export const LAMPES = memo(() => {
  const b: Boite[] = [];
  const { plancher0, etage, etages } = COTES;
  for (let k = 0; k < etages; k++) {
    const y = plancher0 + etage * (k + 1) - 0.25;
    b.push({ at: [xF + 3.4, y - 0.75, -4.5], size: [0.34, 0.26, 0.34], c: '#ffd796', grain: 'uni', pied: 1, ecart: 0 });
    b.push({ at: [xF + 3.4, y - 0.3, -4.5], size: [0.03, 0.6, 0.03], c: '#3a3028', grain: 'uni', pied: 1, ecart: 0 });
    b.push({ at: [(xF + 0.45 + xB) / 2, y - 1.4, -P + 0.33], size: [1.0, 1.2, 0.02], c: '#fff2d8', grain: 'uni', pied: 1, ecart: 0 });
  }
  // lanterne accrochée à la façade, au-dessus de la porte (côté rue)
  b.push({ at: [xF - 0.32, 3.15, -0.7], size: [0.26, 0.36, 0.26], c: '#ffd27f', grain: 'uni', pied: 1, ecart: 0 });
  b.push({ at: [xF - 0.16, 3.42, -0.7], size: [0.34, 0.05, 0.05], c: '#2c2a28', grain: 'uni', pied: 1, ecart: 0 });
  return construireBoites(b);
});

// ——— Vérins (petits, schématiques) : cales en croix + fût de fonte + vis ———
export const CALES = memo((): LotBoites[] =>
  Array.from({ length: 10 }, (_, n) => {
    const b: Boite[] = [];
    for (let i = 0; i < n; i++) {
      const y = i * 0.15 + 0.075;
      const c = i % 2 ? '#a07a4c' : '#8c6a42';
      if (i % 2) for (const d of [-0.24, 0.24]) b.push({ at: [d, y, 0], size: [0.16, 0.15, 0.78], c, fil: 2 });
      else for (const d of [-0.24, 0.24]) b.push({ at: [0, y, d], size: [0.78, 0.15, 0.16], c, fil: 0 });
    }
    return construireBoites(b);
  }),
);
export const FUT = memo(() =>
  construireBoites([
    { at: [0, 0.04, 0], size: [0.44, 0.08, 0.44], c: '#34373b', grain: 'uni' },
    { at: [0, 0.29, 0], size: [0.34, 0.42, 0.34], c: '#3d4146', grain: 'uni' },
    { at: [0, 0.55, 0], size: [0.27, 0.1, 0.27], c: '#454a50', grain: 'uni' },
  ]),
);
export const VIS = memo(() => construireBoites([{ at: [0, 0.5, 0], size: [0.12, 1, 0.12], c: '#9aa1a8', grain: 'uni', pied: 1 }]));
export const TETE = memo(() =>
  construireBoites([
    { at: [0, 0.04, 0], size: [0.3, 0.08, 0.3], c: '#50555b', grain: 'uni', pied: 1 },
    { at: [0, 0.04, 0], size: [1.0, 0.05, 0.05], c: '#6b5236', grain: 'uni', pied: 1 },
  ]),
);
