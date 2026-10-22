import { GABARIT_CANOT, GABARIT_CHALOUPE, demiLargeur } from './coque';

// Les 41 places de la chaloupe (repère de la chaloupe : plancher y = 0, proue +X, bâbord/tribord ±Z).
// Indices FIXES (contrat) : 0 = le second, 1 = Holmes, 2 = Frank, 3 et 4 = ses sœurs, puis le reste.

export type Place = {
  x: number;
  z: number;
  /** hauteur de l'APPUI dans le repère de la chaloupe : dessus du banc (assis) ou plancher (accroupi, debout) */
  y: number;
  /** rotation autour de Y (radians) d'un personnage dont la face regarde +Z à 0 : +π/2 = regarde la proue, −π/2 = regarde la poupe */
  yaw: number;
  pose: 'assis' | 'accroupi' | 'debout';
};

const G = GABARIT_CHALOUPE;
const VERS_POUPE = -Math.PI / 2;
const VERS_PROUE = Math.PI / 2;
const r2 = (v: number) => Math.round(v * 1000) / 1000;
/** petit écart de regard par place, fixe (pas de hasard au rendu) */
const ecart = (i: number) => r2(0.22 * Math.sin(i * 2.39 + 0.7));

/** z des 4 places d'un banc, resserrées vers la proue où la coque s'amincit */
function zBanc(x: number): number[] {
  const interieur = demiLargeur(G, x, G.hBanc + 0.4) - 0.08;
  const k = Math.min(1, interieur / 1.12);
  return [-0.84 * k, -0.28 * k, 0.28 * k, 0.84 * k].map(r2);
}

export const PLACES_CHALOUPE: Place[] = (() => {
  const p: Place[] = [];
  // 0 : le second, debout SUR l'assise de poupe (y = 0,45 : il domine la chaloupe), face à la proue
  p.push({ x: -3.95, z: 0, y: G.hBanc, yaw: VERS_PROUE, pose: 'debout' });
  // 1 : Holmes, assis à l'arrière (assise de poupe), à tribord, face à la proue
  p.push({ x: -3.86, z: 0.58, y: G.hBanc, yaw: VERS_PROUE - 0.15, pose: 'assis' });
  const bancs = G.bancs;
  // 2 : Frank, banc 3 (x = −1,1), place extérieure tribord ; 3 et 4 : ses sœurs, banc 4 (x = 0), tribord
  const zF = zBanc(bancs[2]);
  const zS = zBanc(bancs[3]);
  p.push({ x: bancs[2], z: zF[3], y: G.hBanc, yaw: VERS_POUPE + 0.12, pose: 'assis' });
  p.push({ x: bancs[3], z: zS[3], y: G.hBanc, yaw: VERS_POUPE + 0.1, pose: 'assis' });
  p.push({ x: bancs[3], z: zS[2], y: G.hBanc, yaw: VERS_POUPE - 0.05, pose: 'assis' });
  // 5 : marin assis à l'arrière, bâbord ; 6 : marin assis à la proue
  p.push({ x: -3.86, z: -0.58, y: G.hBanc, yaw: VERS_PROUE + 0.15, pose: 'assis' });
  p.push({ x: 3.88, z: 0, y: G.hBanc, yaw: VERS_POUPE, pose: 'assis' });
  // 7 → 31 : les 25 autres places des bancs (4 par banc), face à la poupe (vers le second)
  bancs.forEach((x, b) => {
    zBanc(x).forEach((z) => {
      if (p.some((q) => q.x === x && q.z === z)) return;
      p.push({ x, z, y: G.hBanc, yaw: r2(VERS_POUPE + ecart(p.length)), pose: 'assis' });
    });
    void b;
  });
  // 32 → 40 : 9 accroupis au fond, entre les bancs
  const accroupis: [number, number][] = [
    [-2.75, 0], [-1.65, 0.3], [-1.65, -0.42], [-0.55, 0], [0.55, -0.3], [0.55, 0.42], [1.65, 0], [2.75, 0.25], [2.75, -0.35],
  ];
  accroupis.forEach(([x, z], i) => p.push({ x, z, y: 0, yaw: r2((i % 2 ? VERS_POUPE : VERS_PROUE) + ecart(i + 50) * 2), pose: 'accroupi' }));
  return p;
})();

/**
 * Les 14 places vidées en S06-S08 : Frank (2), ses sœurs (3, 4) et 11 hommes assis en place EXTÉRIEURE
 * (contre le plat-bord). Les places 0, 1, 5, 6 (équipage) ne sont jamais vidées.
 * L'agent « persos » doit habiller ces 11 places en hommes (émigrants).
 */
export const PLACES_VIDEES: number[] = (() => {
  const ext = PLACES_CHALOUPE.map((q, i) => ({ q, i })).filter(({ q, i }) => i >= 7 && q.pose === 'assis' && Math.abs(q.z) > 0.5);
  // 12 places extérieures disponibles : on en garde une (banc de proue, bâbord) pour qu'il reste du monde au bord
  const garde = ext.filter(({ q }) => !(q.x > 3 && q.z < 0)).map(({ i }) => i);
  return [2, 3, 4, ...garde.slice(0, 11)];
})();

/** Les 4 places du canot du capitaine (repère du canot) : 0 = capitaine à la barre, 1 et 2 = rameurs, 3 = marin à la proue. */
export const PLACES_CANOT: Place[] = (() => {
  const g = GABARIT_CANOT;
  return [
    { x: -1.62, z: 0, y: g.hBanc, yaw: VERS_PROUE, pose: 'assis' },
    { x: g.bancs[0], z: 0, y: g.hBanc, yaw: VERS_POUPE, pose: 'assis' },
    { x: g.bancs[1], z: 0, y: g.hBanc, yaw: VERS_POUPE, pose: 'assis' },
    { x: 1.62, z: 0, y: g.hBanc, yaw: VERS_POUPE, pose: 'assis' },
  ];
})();
