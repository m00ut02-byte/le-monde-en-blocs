import React, { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import type { V3 } from '../../kit/camera';
import { fbm, hash2 } from '../../kit/noise';
import { clamp, lerp, memoTex } from './outils';
import { pixelTexture } from '../../kit/textures';

// La TOILE du parachute : une coupole ronde en blocs. Chaque colonne d'une grille carrée porte un pavé
// dont la hauteur suit la forme de la coupole : la toile se gonfle (d'une « torche » étroite à la coupole,
// avec dépassement), respire, ondule (une vague court sur le bord), puis s'affaisse en un tas de plis au sol.
// Huit fuseaux (panneaux) alternent deux blancs, séparés par des coutures grises ; le bord est festonné
// (il remonte entre deux suspentes) ; un évent sombre marque le sommet.
// Un seul maillage instancié par toile : tout est recalculé à chaque image à partir des props (fonction pure).
// Origine : le centre du PLAN DU BORD (là où convergeraient les suspentes), y vers le haut.

export const TOILE = {
  /** diamètre de la toile gonflée (≈ 4 fois la largeur de la caisse) */
  diametre: 5.6,
  /** hauteur de la coupole gonflée */
  fleche: 2.05,
  /** nombre de suspentes (et de fuseaux) */
  suspentes: 8,
} as const;

export type FormeToile = {
  /** 0 = en torche (fermée), 1 = gonflée ; peut dépasser 1 (pop d'ouverture : 1,15) */
  gonflement: number;
  /** 0 = en l'air, 1 = à plat au sol, en plis */
  affaissement: number;
  /** image courante (respiration, ondulation) */
  f: number;
  /** amplitude de la respiration (défaut 1 ; 0 = aucune) */
  respiration: number;
  /** amplitude de l'ondulation (défaut 1 ; 0 = aucune) */
  ondulation: number;
  /** décale les mouvements d'une toile à l'autre */
  graine: number;
  diametre: number;
};

type Cellule = { x: number; z: number; rho: number; th: number; feston: number; teinte: THREE.Color; voisins: number[]; bord: boolean };
type Grille = { n: number; c: number; cellules: Cellule[] };
const grilles = new Map<number, Grille>();
const N_FUSEAUX = TOILE.suspentes;
/** nombre de terrasses de la coupole */
const TERRASSES = 7;
/** décalage angulaire : une suspente à 22,5° (aucune dans l'axe de la caméra de face) */
const TH0 = Math.PI / N_FUSEAUX;

/** rayon relatif du contour selon l'angle : il rentre de 9 % au droit de chaque suspente (bord festonné vu de dessus) */
const contour = (th: number) => 0.91 + 0.09 * Math.abs(Math.sin((N_FUSEAUX / 2) * (th - TH0)));

function grille(n: number): Grille {
  const deja = grilles.get(n);
  if (deja) return deja;
  const c = 1 / n; // en fraction du diamètre
  const index = new Map<string, number>();
  const cellules: Cellule[] = [];
  const BLANCS = ['#fffaf0', '#dcdde3'];
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * c, z = (j - (n - 1) / 2) * c;
      const r = Math.hypot(x, z) * 2; // 0 au centre, 1 au bord
      const th = Math.atan2(z, x);
      const rho = r / contour(th);
      if (rho > 1.0) continue;
      // fuseau, couture radiale (au droit d'une suspente), couture en anneau, évent
      const a = ((th - TH0) / (2 * Math.PI)) * N_FUSEAUX;
      const fuseau = ((Math.floor(a) % N_FUSEAUX) + N_FUSEAUX) % N_FUSEAUX;
      const ecart = Math.abs(a - Math.round(a)) * ((2 * Math.PI) / N_FUSEAUX) * (r / 2); // distance à la couture, en fraction du diamètre
      let couleur = BLANCS[fuseau % 2];
      if (n >= 13 && ecart < c * 0.5 && r > 0.2) couleur = '#b3b7c2';
      if (n >= 13 && Math.abs(rho - 0.56) < c * 1.05) couleur = couleur === '#b3b7c2' ? '#a9adb9' : couleur === BLANCS[0] ? '#ebe7de' : '#cfd0d7';
      if (r < c * 1.3) couleur = '#7c818c';
      const teinte = new THREE.Color(couleur);
      // léger gris d'ombre vers le bord + grain stable
      teinte.multiplyScalar((1 - 0.08 * rho * rho) * (0.98 + 0.03 * hash2(i, j, 811)));
      index.set(`${i}:${j}`, cellules.length);
      cellules.push({ x, z, rho, th, feston: Math.abs(Math.sin((N_FUSEAUX / 2) * (th - TH0))), teinte, voisins: [i - 1, j, i + 1, j, i, j - 1, i, j + 1], bord: false });
    }
  for (const ce of cellules) {
    const v = ce.voisins, out: number[] = [];
    for (let k = 0; k < 8; k += 2) {
      const id = index.get(`${v[k]}:${v[k + 1]}`);
      if (id === undefined) ce.bord = true;
      else out.push(id);
    }
    ce.voisins = out;
  }
  const g = { n, c, cellules };
  grilles.set(n, g);
  return g;
}

/** État de la forme à une image : facteurs communs à toutes les colonnes. */
function facteurs(o: FormeToile) {
  const g = Math.max(0, o.gonflement), a = clamp(o.affaissement);
  const t = o.f + o.graine * 37.3;
  const souffle = Math.sin(t * 0.21) * 0.6 + Math.sin(t * 0.083 + 1.3) * 0.4;
  const vivant = (1 - a) * clamp(g * 1.5);
  // rayon : de 15 % (torche) à 100 %, il dépasse au pop ; la respiration l'élargit quand la coupole s'aplatit
  const gg = Math.min(g, 1);
  const rayon = (lerp(0.15, 1, gg * gg * (3 - 2 * gg)) + Math.max(0, g - 1) * 0.9) * (1 + 0.022 * souffle * o.respiration * vivant) * (1 + 0.1 * a);
  // flèche : la torche est longue (1,45 ×), la coupole gonflée fait 1 ×, le dépassement l'écrase
  const fleche = TOILE.fleche * (o.diametre / TOILE.diametre) * lerp(1.45, 1, gg) * (1 - Math.max(0, g - 1) * 1.1) * (1 - 0.05 * souffle * o.respiration * vivant);
  return { g, a, t, rayon, fleche, vivant };
}

/** Hauteur du dessus de la toile au point (x, z) donné en fraction du diamètre (repère de la toile). */
function dessus(ce: { x: number; z: number; rho: number; th: number; feston: number }, o: FormeToile, k: ReturnType<typeof facteurs>): number {
  const D = o.diametre;
  const rho = Math.min(1, ce.rho);
  // coupole : dessus presque plat, bord qui tombe ; en torche le profil devient une ogive
  const p = lerp(1.3, 2.3, Math.min(1, k.g));
  // profil en TERRASSES (anneaux nets, style blocs) : elles s'étirent et respirent sans jamais sauter
  const profil = Math.pow(Math.max(0, 1 - Math.pow(rho, p)), 0.62);
  let y = (k.fleche * Math.round(profil * TERRASSES)) / TERRASSES;
  // ondulation : une grande houle lente sur toute la toile + une vague rapide qui court sur le bord
  const amp = 0.055 * D * o.ondulation * k.vivant * 0.42;
  y += amp * rho * rho * Math.sin(3 * ce.th + k.t * 0.17) + amp * 0.75 * Math.pow(rho, 4) * Math.sin(5 * ce.th - k.t * 0.43);
  // les fuseaux bombent entre deux suspentes
  y += 0.035 * D * 0.42 * rho * rho * (ce.feston - 0.5) * Math.min(1, k.g);
  if (k.a > 0) {
    // affaissement : l'air s'échappe par le centre d'abord, la toile claque en retombant puis reste en plis
    const centre = Math.pow(1 - k.a, 1.25 + 1.2 * (1 - rho));
    const plis = (0.025 + 0.2 * Math.pow(fbm(ce.x * 5 + o.graine * 3.1, ce.z * 5, 5, 3), 1.6) + 0.05 * Math.max(0, Math.sin(ce.x * 23 + ce.z * 9))) * D * (0.35 + 0.65 * (1 - rho * 0.6));
    const claque = Math.sin(Math.PI * k.a) * 0.045 * D * Math.sin(4 * ce.th + k.t * 0.5 + rho * 5);
    y = y * centre + k.a * plis + claque * rho;
  }
  return y;
}

/** Feston : de combien le bord descend en pointe au droit d'une suspente (feston = 0) ; rien entre deux (feston = 1). */
const pointeDuBord = (feston: number, o: FormeToile, k: ReturnType<typeof facteurs>) => 0.075 * o.diametre * Math.pow(1 - feston, 1.6) * Math.min(1, k.g) * (1 - k.a);

const forme = (p: Partial<FormeToile>): FormeToile => ({ gonflement: p.gonflement ?? 1, affaissement: p.affaissement ?? 0, f: p.f ?? 0, respiration: p.respiration ?? 1, ondulation: p.ondulation ?? 1, graine: p.graine ?? 0, diametre: p.diametre ?? TOILE.diametre });

/**
 * Les points d'accroche des suspentes sur le bord de la toile (repère de la toile : origine au centre du plan
 * du bord). Ils suivent le gonflement, la respiration, l'ondulation et l'affaissement.
 */
export function attachesToile(p: Partial<FormeToile> = {}, nombre: number = TOILE.suspentes): V3[] {
  const o = forme(p), k = facteurs(o);
  const out: V3[] = [];
  for (let i = 0; i < nombre; i++) {
    const th = TH0 + (i * 2 * Math.PI) / nombre;
    const r = (o.diametre / 2) * contour(th) * k.rayon * 0.97;
    const ce = { x: (Math.cos(th) * contour(th) * 0.97) / 2, z: (Math.sin(th) * contour(th) * 0.97) / 2, rho: 0.97, th, feston: 0 };
    const y = k.a > 0.5 ? Math.max(0.02, dessus(ce, o, k) - 0.05) : dessus({ ...ce, rho: 1 }, o, k) - 0.12 - pointeDuBord(0, o, k);
    out.push([Math.cos(th) * r, y, Math.sin(th) * r]);
  }
  return out;
}

/** Hauteur du sommet de la toile à cette image (repère de la toile). */
export function sommetToile(p: Partial<FormeToile> = {}): number {
  const o = forme(p);
  return dessus({ x: 0, z: 0, rho: 0, th: 0, feston: 0 }, o, facteurs(o));
}

let matToile: THREE.MeshStandardMaterial | null = null;
function matiere() {
  if (!matToile) {
    const grain = memoTex('toileParachute', () => pixelTexture(8, 8, (x, y) => ['#ffffff', '#f6f6f4', '#fbfbf9', '#f1f1ef'][Math.floor(hash2(x, y, 820) * 4)]));
    // un peu de lumière propre : la toile laisse passer le jour, son dessous n'est jamais noir
    matToile = new THREE.MeshStandardMaterial({ map: grain, roughness: 0.96, metalness: 0, envMapIntensity: 0.3, emissive: new THREE.Color('#fff0dc'), emissiveIntensity: 0.24 });
  }
  return matToile;
}
const cubeUnite = new THREE.BoxGeometry(1, 1, 1);

export type PropsToile = Partial<FormeToile> & {
  /** 'pres' : 21 colonnes de large ; 'loin' : 9 (ribambelle au loin) ; ou le nombre de colonnes (impair) */
  detail?: 'pres' | 'loin' | number;
  ombre?: boolean;
};

/** La toile seule, dans son repère (à placer et incliner par le parent). */
export const Toile: React.FC<PropsToile> = ({ detail = 'pres', ombre = true, ...p }) => {
  const o = forme(p);
  const n = typeof detail === 'number' ? detail : detail === 'loin' ? 9 : 21;
  const gr = grille(n);
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const k = facteurs(o);
    const D = o.diametre, pas = gr.c * D * k.rayon;
    const hauts = gr.cellules.map((ce) => dessus(ce, o, k));
    const M = new THREE.Matrix4(), pos = new THREE.Vector3(), ech = new THREE.Vector3(), q = new THREE.Quaternion();
    const epMin = Math.min(0.14, gr.c * D * 0.5);
    gr.cellules.forEach((ce, i) => {
      let bas = hauts[i];
      for (const v of ce.voisins) bas = Math.min(bas, hauts[v]);
      bas -= epMin;
      if (ce.bord) bas -= pointeDuBord(ce.feston, o, k);
      // au sol, la toile est pleine : les pavés descendent jusqu'à terre
      if (k.a > 0) bas = lerp(bas, Math.min(bas, 0), k.a * k.a);
      const haut = Math.max(hauts[i], bas + epMin);
      pos.set(ce.x * D * k.rayon, (haut + bas) / 2, ce.z * D * k.rayon);
      ech.set(pas * 1.015, haut - bas, pas * 1.015);
      M.compose(pos, q, ech);
      m.setMatrixAt(i, M);
      m.setColorAt(i, ce.teinte);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  return <instancedMesh key={n} ref={ref} args={[cubeUnite, matiere(), gr.cellules.length]} castShadow={ombre} receiveShadow frustumCulled={false} />;
};
