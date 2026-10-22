import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { Look } from '../../../kit/Stage';
import type { V3 } from '../../../kit/camera';
import { hash2, vnoise } from '../../../kit/noise';

/** Bruit lisse de −1 à 1 (caméra portée, petits mouvements). */
export const flotte = (graine: number, t: number) => vnoise(t, 0.5, graine) * 2 - 1;
import { pixelTexture } from '../../../kit/textures';
import { Facade, LOOK_MATIN_DORE } from '../../decors/index';
import type { Ouverture, SpecFacade } from '../../decors/index';
import { LIT_CALE, LotBois, LotVerins, hautVerin, piecesCalage, piecesPoutre } from '../../objets/index';
import type { ItemBois, ItemVerin } from '../../objets/index';
import { cubeUnite, mat, matPure, texPlanches, texSolives, texTerre } from '../../decors/immeubles/outils';
import type { Mur } from '../../decors/immeubles/outils';
import { Lanterne, Poussiere } from '../../../mccurdy/decors/ouest/elements';

// LE DESSOUS DE L'IMMEUBLE (S07, S08), repère propre au chapitre C3 : la tranchée creusée le long de la façade.
// Fond de tranchée (terre) à y = 0. Façade de brique dans le plan z = 0 (tournée vers +Z), x de −48 à 16, posée sur une
// grosse poutre (dessous à `yPoutre`), elle-même sur une rangée de vérins à vis (axe z = Z_RANGEE) posés sur des cales
// (dessus à BASE). Sous l'immeuble : quatre rangées intérieures de vérins sous leurs poutres, le plancher vu de dessous,
// et, tout au fond (z = −16), le jour de la rue de derrière qui passe sous le bâtiment (rais de lumière, poussière).
// Tout ce qui monte (poutres, façade, plancher, vis) suit `levee` par une simple translation : rien n'est reconstruit.

export const PAS = 2.1;
export const Z_RANGEE = -0.17;
/** dessus des cales (et du plancher de travail) sous les vérins */
export const BASE = 2 * LIT_CALE;
export const SECTION = 0.35;
export const X_RANGEE = (i: number) => 3.5 - PAS * i;
export const N_RANGEE = 24;
const RANGS_INT = [-3.2, -6.4, -9.6, -12.8];
const N_INT = 30;
const X_INT = (j: number) => 12 - 1.9 * j;
const X0 = -48, X1 = 16, ZF = -16;
/** dessous de la poutre de façade pour une sortie de vis donnée */
export const yPoutre = (sortie: number) => BASE + hautVerin(sortie);

/** Pénombre chaude sous l'immeuble : soleil très bas DERRIÈRE le bâtiment (il ne passe que par la fente), ciel éteint. */
export const LOOK_DESSOUS: Look = {
  ...LOOK_MATIN_DORE,
  sunDir: [0.22, 0.05, -1],
  sunColor: '#ffbd78',
  sunIntensity: 2.4,
  skyLight: '#8e98b4',
  groundLight: '#4a3420',
  hemiIntensity: 0.5,
  horizon: '#d8a46a',
  zenith: '#5b6d92',
  fog: '#3d2b1e',
  fogNear: 8,
  fogFar: 42,
  exposure: 1.05,
  bloom: 0.62,
  vignette: 0.42,
  saturation: 0.1,
  contrast: 0.12,
};

// ——— façade ———
const BRIQUE: Mur = { genre: 'brique', palette: ['#7c3a2b', '#874230', '#703126', '#904a36', '#7a3e2e', '#82392b', '#965240', '#6c3326'], mortier: '#b2a48c', graine: 83, suie: 0.25 };
const ouvertures: Ouverture[] = Array.from({ length: 17 }, (_, k): Ouverture => {
  const genres: Ouverture['vitre'][] = ['allumee', 'rideau', 'vitrine', 'allumee', 'store', 'rideau'];
  const v = genres[k % genres.length];
  return v === 'vitrine'
    ? { x: 2.2 + 3.7 * k, y: 0.62, w: 2.4, h: 2.3, genre: 'vitrine', vitre: 'vitrine', motif: k % 4, lueur: 0.8, prof: 0.3, linteau: 'pierre' }
    : { x: 2.2 + 3.7 * k, y: 0.78, w: 1.45, h: 2.1, genre: 'fenetre', vitre: v, lueur: v === 'allumee' ? 0.85 : 0.4, appui: true, prof: 0.26 };
});
const SPEC: SpecFacade = { cle: 'chicago-c3-dessous', l: X1 - X0, h: 7, mur: BRIQUE, ouvertures, bandeaux: [{ y: 0, h: 0.46, saillie: 0.05 }, { y: 3.3, h: 0.22, saillie: 0.08 }] };

// ——— matières ———
const matsSol = new Map<string, THREE.MeshStandardMaterial>();
function matRepete(nom: 'terre' | 'planches' | 'solives', rx: number, ry: number, teinte = '#ffffff') {
  const cle = `${nom}/${rx}/${ry}/${teinte}`;
  let m = matsSol.get(cle);
  if (!m) {
    const base = nom === 'terre' ? texTerre() : nom === 'planches' ? texPlanches() : texSolives();
    const t = base.clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.needsUpdate = true;
    m = mat(teinte, { map: t, rugosite: 1 }).clone();
    m.map = t;
    matsSol.set(cle, m);
  }
  return m;
}

/** Dégradé doux (filtré) pour les rais et les flaques de lumière : additif, le noir est transparent. */
const texRai = (() => {
  let t: THREE.Texture | null = null;
  return () => {
    if (t) return t;
    t = pixelTexture(64, 16, (x, y) => {
      const u = x / 63, v = Math.abs(y / 15 - 0.5) * 2;
      const lon = Math.pow(1 - u, 1.4) * Math.min(1, u / 0.08);
      const tra = Math.max(0, 1 - v * v);
      const stries = 0.75 + 0.25 * hash2(x >> 3, y >> 2, 9101);
      const k = Math.round(255 * lon * tra * stries);
      return '#' + [k, Math.round(k * 0.86), Math.round(k * 0.62)].map((n) => n.toString(16).padStart(2, '0')).join('');
    });
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearFilter;
    return t;
  };
})();
const texTache = (() => {
  let t: THREE.Texture | null = null;
  return () => {
    if (t) return t;
    t = pixelTexture(32, 32, (x, y) => {
      const d = Math.hypot((x - 15.5) / 15.5, (y - 15.5) / 15.5);
      const k = Math.round(255 * Math.pow(Math.max(0, 1 - d), 1.6) * (0.85 + 0.15 * hash2(x >> 2, y >> 2, 9102)));
      return '#' + [k, Math.round(k * 0.84), Math.round(k * 0.58)].map((n) => n.toString(16).padStart(2, '0')).join('');
    });
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearFilter;
    return t;
  };
})();
const matsAdd = new Map<string, THREE.MeshBasicMaterial>();
function matAdd(nom: 'rai' | 'tache', brut: number) {
  const force = Math.round(brut * 40) / 40;
  const cle = `${nom}/${force}`;
  let m = matsAdd.get(cle);
  if (!m)
    matsAdd.set(
      cle,
      (m = new THREE.MeshBasicMaterial({ map: nom === 'rai' ? texRai() : texTache(), color: new THREE.Color('#ffffff').multiplyScalar(force), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false })),
    );
  return m;
}
const geoQuad = new Map<string, THREE.BufferGeometry>();
/** Quadrilatère a-b-c-d (monde) avec UV : u de a vers b (le long du rai), v de a vers d. */
function quad(cle: string, a: V3, b: V3, c: V3, d: V3) {
  let g = geoQuad.get(cle);
  if (!g) {
    g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    geoQuad.set(cle, g);
  }
  return g;
}

/** Rais de jour : ils sortent de sous l'immeuble entre deux vérins de façade et traversent la tranchée en descendant. */
const Rais: React.FC<{ f: number; sol: number; haut: number; force?: number; zTache?: number }> = ({ f, sol, haut, force = 1, zTache = 2.9 }) => {
  const liste = useMemo(() => Array.from({ length: 11 }, (_, k) => X_RANGEE(k) - PAS / 2 + (hash2(k, 1, 9103) - 0.5) * 0.5), []);
  return (
    <group>
      {liste.map((x, k) => {
        const ep = 0.16 + 0.12 * hash2(k, 2, 9104);
        const z0 = -3.5, z1 = 3.6;
        const y0 = haut - 0.05, y1 = sol + 0.05;
        const vac = 0.8 + 0.2 * Math.sin(f * 0.07 + k * 1.9);
        const g = quad(`rai${k}/${sol}/${haut}`, [x - ep, y0, z0], [x - ep - 0.55, y1, z1], [x + ep - 0.55, y1, z1], [x + ep, y0, z0]);
        const g2 = quad(`raiv${k}/${sol}/${haut}`, [x, y0 + 0.2, z0], [x - 0.55, y1 + 0.2, z1], [x - 0.55, y1 - 0.12, z1], [x, y0 - 0.25, z0]);
        // flaque de lumière là où le rai touche le sol
        const t = quad(`tache${k}/${sol}/${zTache}`, [x - 0.62, sol + 0.012, 0.35], [x - 0.62 - 0.1 * zTache, sol + 0.012, zTache], [x - 0.12 - 0.1 * zTache, sol + 0.012, zTache], [x - 0.12, sol + 0.012, 0.35]);
        return (
          <React.Fragment key={k}>
            <mesh geometry={g} material={matAdd('rai', 0.75 * force * vac)} renderOrder={5} />
            <mesh geometry={g2} material={matAdd('rai', 0.55 * force * vac)} renderOrder={5} />
            <mesh geometry={t} material={matAdd('tache', 0.8 * force * vac)} renderOrder={4} />
          </React.Fragment>
        );
      })}
    </group>
  );
};

/** Poussière qui tombe de la poutre quand l'immeuble monte d'un cran (`crans` = images des à-coups). */
export const ChutePoussiere: React.FC<{ f: number; crans: number[]; y: number; de: number; a: number; z?: number }> = ({ f, crans, y, de, a, z = Z_RANGEE + 0.2 }) => {
  const n = 46;
  return (
    <group>
      {crans.flatMap((c, k) => {
        const u = f - c;
        if (u < 0 || u > 26) return [];
        return Array.from({ length: n }, (_, i) => {
          const r = (s: number) => hash2(i + k * 101, s, 9110);
          const t = Math.max(0, u - r(1) * 4) / 30;
          const x = de + (a - de) * r(2);
          const py = y - 0.02 - 0.5 * t - 4.5 * t * t;
          const pz = z + (r(3) - 0.3) * 0.5 + 0.25 * t;
          const s = 0.025 + 0.035 * r(4);
          if (py < 0.02) return null;
          return <mesh key={`${k}/${i}`} geometry={cubeUnite()} material={matPoussiere(Math.max(0, 1 - u / 26))} position={[x, py, pz]} scale={[s, s, s]} />;
        });
      })}
    </group>
  );
};
const matsP = new Map<number, THREE.MeshBasicMaterial>();
function matPoussiere(o: number) {
  const k = Math.round(o * 8) / 8;
  let m = matsP.get(k);
  if (!m) matsP.set(k, (m = new THREE.MeshBasicMaterial({ color: '#c9a77e', transparent: true, opacity: 0.85 * k, depthWrite: false })));
  return m;
}

export type PropsDessous = {
  f: number;
  /** sortie des vis de toutes les rangées (0 → 1) ; la poutre et l'immeuble suivent */
  sortie: number;
  /** tour de la tête du vérin de façade n° i (radians) ; défaut : angles variés et fixes */
  tour?: (i: number) => number;
  /** vérins de façade NON dessinés (posés à part par le plan) */
  sans?: number[];
  /** plancher de travail (planches) le long de la façade : large (S07, on s'y agenouille) ou étroit (S08, sous les vérins) */
  plancher: 'large' | 'etroit';
  lanternes?: V3[];
  /** force des rais de jour */
  jour?: number;
};

export const Dessous: React.FC<PropsDessous> = ({ f, sortie, tour, sans = [], plancher, lanternes = [], jour = 1 }) => {
  const yP = yPoutre(sortie);
  const ySol = plancher === 'large' ? BASE : 0;
  // vérins : façade puis rangées intérieures (même nombre d'items à chaque image)
  const verins: ItemVerin[] = [];
  for (let i = 0; i < N_RANGEE; i++) {
    const t = tour ? tour(i) : 4.3 + hash2(i, 1, 9120) * 1.4;
    verins.push({ at: [X_RANGEE(i), BASE, Z_RANGEE], lacet: (hash2(i, 2, 9121) - 0.5) * 0.12, tour: t, sortie, barre: tour ? true : hash2(i, 3, 9122) > 0.3, cache: sans.includes(i) });
  }
  RANGS_INT.forEach((z, r) => {
    for (let j = 0; j < N_INT; j++) {
      const x = X_INT(j) + (r % 2) * 0.95;
      verins.push({ at: [x, BASE, z], lacet: (hash2(j, r, 9123) - 0.5) * 0.4, tour: 3 + hash2(j, r, 9124) * 6, sortie, barre: hash2(j, r, 9125) > 0.45 });
    }
  });
  const bois = useMemo(() => {
    const out: ItemBois[] = [];
    // cales en croix sous chaque vérin intérieur (la façade a son plancher de travail)
    RANGS_INT.forEach((z, r) => {
      for (let j = 0; j < N_INT; j++) {
        const x = X_INT(j) + (r % 2) * 0.95;
        out.push(...piecesCalage({ position: [x, 0, z], hauteur: BASE, largeur: 0.7, pieces: 2, lacet: (hash2(j, r, 9126) - 0.5) * 30 + 45, max: 2, graine: j + 31 * r }));
      }
    });
    // piles de sûreté entre les rangées
    for (let k = 0; k < 14; k++) out.push(...piecesCalage({ position: [10 - 4.1 * k, 0, -1.7 - 3.2 * (k % 4)], hauteur: 0.75, largeur: 1.0, pieces: 3, lacet: (hash2(k, 7, 9127) - 0.5) * 24, max: 5, graine: 70 + k }));
    return out;
  }, []);
  // poutres (elles montent) : façade + intérieures
  const poutres: ItemBois[] = [
    ...piecesPoutre({ position: [(X0 + X1) / 2, yP, Z_RANGEE], longueur: X1 - X0, section: SECTION }),
    ...RANGS_INT.flatMap((z) => piecesPoutre({ position: [(X0 + X1) / 2, yP, z], longueur: X1 - X0, section: 0.3 })),
  ];
  const yMur = yP + SECTION;
  const lx = X1 - X0;
  const planche = plancher === 'large' ? { z0: -0.62, z1: 1.45 } : { z0: -0.62, z1: 0.16 };
  return (
    <group>
      {/* fond de tranchée et talus d'en face (planches de soutènement) */}
      <mesh geometry={cubeUnite()} material={matRepete('terre', 70, 30)} position={[(X0 + X1) / 2, -0.25, -3]} scale={[lx + 20, 0.5, 30]} receiveShadow />
      <mesh geometry={cubeUnite()} material={matRepete('terre', 70, 3)} position={[(X0 + X1) / 2, 0.75, 6.6]} scale={[lx + 20, 1.5, 2]} receiveShadow />
      <mesh geometry={cubeUnite()} material={matRepete('planches', 60, 2, '#8a6a4c')} position={[(X0 + X1) / 2, 0.7, 5.58]} scale={[lx + 20, 1.4, 0.06]} receiveShadow castShadow />
      {/* plancher de travail le long de la façade */}
      <mesh geometry={cubeUnite()} material={matRepete('planches', lx / 2, (planche.z1 - planche.z0) * 2, '#b08a62')} position={[(X0 + X1) / 2, BASE / 2, (planche.z0 + planche.z1) / 2]} scale={[lx, BASE, planche.z1 - planche.z0]} receiveShadow castShadow />
      <LotBois items={bois} />
      <LotVerins items={verins} />
      {/* l'immeuble (il monte avec les vis) */}
      <LotBois items={poutres} />
      <mesh geometry={cubeUnite()} material={matRepete('solives', lx / 1.5, 10, '#9a8270')} position={[(X0 + X1) / 2, yMur + 0.12, ZF / 2 - 0.15]} scale={[lx, 0.24, -ZF - 0.3]} receiveShadow castShadow />
      <Facade spec={SPEC} position={[X0, yMur, 0]} />
      {/* masse de l'immeuble derrière la façade (bloque le soleil au-dessus de la fente) */}
      <mesh geometry={cubeUnite()} material={mat('#3a2620')} position={[(X0 + X1) / 2, yMur + 4, ZF / 2 - 0.4]} scale={[lx, 7.5, -ZF - 0.6]} castShadow />
      {/* le jour de la rue de derrière, vu sous l'immeuble */}
      <mesh geometry={cubeUnite()} material={matPure('#ffdcaa', 2.2 * jour)} position={[(X0 + X1) / 2, yP / 2, ZF - 0.3]} scale={[lx, yP + 0.3, 0.1]} />
      <pointLight position={[-2, 0.45, -1.6]} color="#ffd29a" intensity={2.6 * jour} distance={7} decay={1.4} />
      <pointLight position={[-9, 0.45, -1.6]} color="#ffd29a" intensity={2.2 * jour} distance={7} decay={1.4} />
      <pointLight position={[-16, 0.45, -1.6]} color="#ffd29a" intensity={1.8 * jour} distance={7} decay={1.4} />
      <Rais f={f} sol={ySol} haut={yP - 0.05} force={jour} zTache={plancher === 'large' ? 1.4 : 2.9} />
      <Poussiere centre={[-2, 0.9, 0.6]} etendue={[5, 0.7, 1.4]} f={f} n={70} taille={0.022} force={0.8 * jour} />
      {lanternes.map((p, k) => (
        <Lanterne key={k} at={p} f={f} graine={k} piquet={0} force={k === 0 ? 1.1 : 0.85} portee={8} />
      ))}
    </group>
  );
};
