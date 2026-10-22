import React from 'react';
import * as THREE from 'three';
import { Joint } from '../../kit/rig';
import type { V3 } from '../../kit/camera';
import { pixelTexture } from '../../kit/textures';
import { hash2 } from '../../kit/noise';
import { memoTex } from '../../parachute/objets/outils';
import { BRUN, clamp, cles, cubeUnite, memo } from './outils';

// LE CUBE du wombat : un petit bloc brun chocolat, net comme un bloc de jeu (arêtes franches, nuances de texture
// pixel, un reflet doux en haut à gauche de chaque face). Origine : le centre de sa BASE (point de contact).
// Prop `apparition` 0 → 1 : le « pop » élastique, fil rouge de la vidéo (surgit de rien, dépasse, se tasse, se pose).

/** Côté du cube (triché, environ sept fois le vrai, pour qu'il se lise). */
export const COTE_CUBE = 0.15;
/** Durée conseillée du pop, en images : `apparition = (f - imagePop) / DUREE_POP`. */
export const DUREE_POP = 13;

const PX = 16;
/** Texture d'une face : `face` 0…5 (ordre +x, −x, +y, −y, +z, −z), `graine` pour varier d'un cube à l'autre. */
function texFace(face: number, graine: number): THREE.Texture {
  return memoTex(`wcube:${face}:${graine % 7}`, () => {
    const s = 930 + face * 11 + (graine % 7) * 37;
    const dessus = face === 2, dessous = face === 3;
    return pixelTexture(PX, PX, (x, y) => {
      // arête : un pixel clair en haut et à gauche, un pixel sombre en bas et à droite (bloc de jeu)
      if (y === 0 || x === 0) return dessus ? BRUN.reflet : BRUN.clair;
      if (y === PX - 1 || x === PX - 1) return dessous ? BRUN.ombre : BRUN.sombre;
      // reflet doux : un petit « L » clair en haut à gauche
      if ((y === 2 && x >= 2 && x <= 6) || (x === 2 && y >= 3 && y <= 5)) return BRUN.reflet;
      if ((y === 3 && x >= 3 && x <= 5) || (x === 3 && y === 4)) return BRUN.clair;
      // nuances : petits pavés de 2 × 2, quelques grains plus sombres ou plus clairs
      if (hash2(x, y, s + 1) > 0.955) return BRUN.sombre;
      if (hash2(x, y, s + 2) > 0.965) return BRUN.clair;
      const k = hash2(x >> 1, y >> 1, s);
      const ton = BRUN.tons[Math.min(3, Math.floor(k * 4))];
      return dessus && k > 0.6 ? BRUN.arete : ton;
    });
  });
}
const matieres = new Map<string, THREE.MeshStandardMaterial[]>();
function matieresCube(graine: number, brillant: boolean): THREE.MeshStandardMaterial[] {
  const cle = `${graine % 7}/${brillant}`;
  let m = matieres.get(cle);
  if (!m) {
    m = [0, 1, 2, 3, 4, 5].map((face) => new THREE.MeshStandardMaterial({ map: texFace(face, graine), roughness: brillant ? 0.2 : 0.5, metalness: brillant ? 0.15 : 0, envMapIntensity: brillant ? 1.3 : 0.55, emissive: '#ffffff', emissiveMap: texFace(face, graine), emissiveIntensity: brillant ? 0.16 : 0.09 }));
    matieres.set(cle, m);
  }
  return m;
}

/**
 * Le pop : u de 0 à 1 → taille (0 → 1), étirement vertical (à volume constant) et petit saut (en côtés de cube).
 * Il surgit en s'étirant, dépasse, retombe, se tasse (−26 %), rebondit (+10 %) et se pose. u ≥ 1 : exactement au repos.
 */
export function popCube(u: number): { taille: number; etire: number; saut: number } {
  if (u <= 0) return { taille: 0, etire: 1, saut: 0 };
  if (u >= 1) return { taille: 1, etire: 1, saut: 0 };
  const taille = cles(u, [[0, 0], [0.2, 1.16], [0.42, 1], [1, 1]]);
  const etire = cles(u, [[0, 1.3], [0.22, 1.22], [0.42, 1.04], [0.52, 0.74], [0.68, 1.1], [0.84, 0.96], [1, 1]]);
  const saut = u < 0.46 ? 0.42 * Math.sin((Math.PI * u) / 0.46) : 0;
  return { taille, etire, saut };
}

export type PropsCube = {
  /** centre de la BASE du cube (point de contact) */
  position?: V3;
  /** rotation en degrés autour de Y */
  lacet?: number;
  /** rotation complète [tangage, lacet, roulis] en degrés (prioritaire sur `lacet`), autour du centre de la base */
  rotation?: V3;
  /** 0 = absent … 1 = posé : le pop élastique (défaut 1). Borné ; passer `(f - imagePop) / DUREE_POP`. */
  apparition?: number;
  /** côté (défaut COTE_CUBE = 0,15) */
  cote?: number;
  /** variante de texture (0…6) */
  graine?: number;
  /** vernis de trophée : très brillant */
  brillant?: boolean;
  /** étirement vertical à volume constant (1 = normal, 0,8 = tassé) ; se multiplie avec celui du pop */
  ecrase?: number;
  ombre?: boolean;
};

export const Cube: React.FC<PropsCube> = ({ position = [0, 0, 0], lacet = 0, rotation, apparition = 1, cote = COTE_CUBE, graine = 0, brillant = false, ecrase = 1, ombre = true }) => {
  const p = popCube(apparition);
  if (p.taille <= 0.001) return null;
  const sy = p.etire * ecrase;
  const sx = 1 / Math.sqrt(Math.max(0.05, sy));
  const t = p.taille * cote;
  return (
    <Joint at={[position[0], position[1] + p.saut * cote, position[2]]} rot={rotation ?? [0, lacet, 0]}>
      <mesh geometry={cubeUnite()} material={matieresCube(graine, brillant)} position={[0, (t * sy) / 2, 0]} scale={[t * sx, t * sy, t * sx]} castShadow={ombre} receiveShadow />
    </Joint>
  );
};

// ——— rangée ou pile de cubes ———
export type Disposition = 'rangee' | 'pile';
export type PlaceCube = { p: V3; lacet: number };

/**
 * Places des n cubes (repère de la pile, origine au sol au centre) : en RANGÉE le long de X, un peu de travers,
 * ou en PILE (2 : l'un sur l'autre ; 3 : deux et un dessus ; 4 : trois et un dessus ; au-delà : pyramide en ligne).
 * L'ordre de la liste est l'ordre d'apparition (le bas d'abord).
 */
export function placesCubes(n: number, disposition: Disposition = 'rangee', cote = COTE_CUBE, graine = 0, ecart = 0.32): PlaceCube[] {
  const h = (i: number, k: number) => hash2(i * 5 + k, graine * 13 + k * 3, 940) - 0.5;
  const out: PlaceCube[] = [];
  if (disposition === 'rangee') {
    const pas = cote * (1 + ecart);
    for (let i = 0; i < n; i++) out.push({ p: [(i - (n - 1) / 2) * pas + h(i, 1) * cote * 0.08, 0, h(i, 2) * cote * 0.26], lacet: h(i, 3) * 30 });
    return out;
  }
  const etages: number[] = [];
  if (n === 2) etages.push(1, 1);
  else {
    let reste = n, base = 1;
    while ((base * (base + 1)) / 2 < n) base++;
    for (let b = base; b >= 1 && reste > 0; b--) {
      const k = Math.min(b, reste);
      etages.push(k);
      reste -= k;
    }
  }
  let i = 0;
  etages.forEach((k, e) => {
    for (let j = 0; j < k; j++, i++) {
      const travers = e === 0 ? 20 : 36;
      out.push({ p: [(j - (k - 1) / 2) * cote * 1.08 + h(i, 1) * cote * 0.1, e * cote, h(i, 2) * cote * (e === 0 ? 0.2 : 0.14)], lacet: h(i, 3) * travers });
    }
  });
  return out;
}

export type PropsPileCubes = {
  /** centre au sol de la rangée ou de la pile */
  position?: V3;
  lacet?: number;
  /** nombre de cubes */
  n?: number;
  disposition?: Disposition;
  /**
   * Apparition un par un : 0 = aucun, 1 = le premier est posé, 2,5 = deux posés et le troisième à mi-pop…
   * Défaut : tous posés. Passer `(f - debut) / intervalle` (l'intervalle doit valoir au moins DUREE_POP pour des pops nets,
   * moins pour qu'ils se chevauchent : voir `chevauche`).
   */
  apparition?: number;
  /** durée d'un pop comptée en « cubes » (défaut 1 : chaque pop occupe tout son créneau ; 2 = deux pops se chevauchent) */
  chevauche?: number;
  cote?: number;
  graine?: number;
  /** écart entre deux cubes d'une rangée, en part de côté (défaut 0,32) */
  ecart?: number;
  brillant?: boolean;
};

export const PileCubes: React.FC<PropsPileCubes> = ({ position = [0, 0, 0], lacet = 0, n = 3, disposition = 'rangee', apparition, chevauche = 1, cote = COTE_CUBE, graine = 0, ecart, brillant }) => {
  const places = placesCubes(n, disposition, cote, graine, ecart);
  return (
    <Joint at={position} rot={[0, lacet, 0]}>
      {places.map((pl, i) => (
        <Cube key={i} position={pl.p} lacet={pl.lacet} cote={cote} graine={graine + i} brillant={brillant} apparition={apparition === undefined ? 1 : (apparition - i) / chevauche} />
      ))}
    </Joint>
  );
};

// ——— la boulette ronde (hypothétique) ———
/** Rayon de la boulette (à peu près le volume d'un cube). */
export const RAYON_BOULETTE = 0.09;
const TONS_BOULETTE = ['#7d766d', '#756e65', '#878077', '#6d665e', '#918a81'];

/** Sphère en petits blocs (9 de diamètre), rayon 1, couleur par bloc : on lit qu'elle TOURNE quand elle roule. */
const geoBoulette = memo(() => {
  const N = 9, R = N / 2;
  const plein = (x: number, y: number, z: number) => {
    if (x < 0 || y < 0 || z < 0 || x >= N || y >= N || z >= N) return false;
    return Math.hypot(x + 0.5 - R, y + 0.5 - R, z + 0.5 - R) <= R * 0.97;
  };
  const pos: number[] = [], nor: number[] = [], col: number[] = [];
  const c = new THREE.Color();
  const FACES: [V3, V3, V3][] = [
    [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
    [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
    [[0, 1, 0], [0, 0, 1], [1, 0, 0]],
    [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
    [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
    [[0, 0, -1], [0, 1, 0], [1, 0, 0]],
  ];
  for (let x = 0; x < N; x++)
    for (let y = 0; y < N; y++)
      for (let z = 0; z < N; z++) {
        if (!plein(x, y, z)) continue;
        const k = hash2(x * 3 + z * 7, y * 5 + z, 950);
        // une bande plus sombre et une tache claire : des repères qui tournent
        const bande = Math.abs(x + 0.5 - R) < 0.8;
        c.set(bande ? '#57514a' : TONS_BOULETTE[Math.min(4, Math.floor(k * 5))]);
        for (const [n, u, v] of FACES) {
          if (plein(x + n[0], y + n[1], z + n[2])) continue;
          const o: V3 = [x + 0.5 + n[0] * 0.5 - R, y + 0.5 + n[1] * 0.5 - R, z + 0.5 + n[2] * 0.5 - R];
          const coin = (a: number, b: number) => [(o[0] + u[0] * a + v[0] * b) / R, (o[1] + u[1] * a + v[1] * b) / R, (o[2] + u[2] * a + v[2] * b) / R];
          for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) {
            pos.push(...coin(a, b));
            nor.push(...n);
            col.push(c.r, c.g, c.b);
          }
        }
      }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return g;
});
const matBoulette = memo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, envMapIntensity: 0.3 }));

export type PropsBoulette = {
  /** CENTRE de la boulette (elle touche le sol quand y = sol + rayon) */
  position?: V3;
  rayon?: number;
  /** angle de roulement en degrés (elle tourne autour de l'axe horizontal perpendiculaire à `direction`) */
  roule?: number;
  /** direction du roulement dans le plan du sol [x, z] (défaut +X) */
  direction?: [number, number];
  /** échelle d'apparition (défaut 1) */
  echelle?: number;
};
const AXE = new THREE.Vector3();
export const Boulette: React.FC<PropsBoulette> = ({ position = [0, RAYON_BOULETTE, 0], rayon = RAYON_BOULETTE, roule = 0, direction = [1, 0], echelle = 1 }) => {
  if (echelle <= 0.001) return null;
  const l = Math.hypot(direction[0], direction[1]) || 1;
  // axe = haut × direction : rouler vers +X fait tourner autour de −Z
  AXE.set(direction[1] / l, 0, -direction[0] / l);
  const q = new THREE.Quaternion().setFromAxisAngle(AXE, (roule * Math.PI) / 180);
  return <mesh geometry={geoBoulette()} material={matBoulette()} position={position} quaternion={q} scale={rayon * echelle} castShadow receiveShadow />;
};

export type OptionsBoulette = {
  /** point où elle est posée au départ : le SOMMET de la pierre bombée (point de contact) */
  sommet: V3;
  /** rayon de courbure du dôme de la pierre (défaut 0,45) */
  rayonDome?: number;
  /** direction de la pente [x, z] (défaut +X) */
  direction?: [number, number];
  /** hauteur du sol où elle tombe */
  sol: number;
  /** image où elle se met à rouler */
  debut: number;
  rayon?: number;
  /** images passées sur le dôme avant de décrocher (défaut 24) */
  dureeRoule?: number;
  /** angle où elle quitte le dôme, en degrés (défaut 58) */
  angleDecroche?: number;
  /** rebond (défaut 0,42) */
  rebond?: number;
};
export type EtatBoulette = {
  /** props prêtes : `<Boulette {...etat.props} />` */
  props: Required<Pick<PropsBoulette, 'position' | 'roule' | 'direction' | 'rayon'>>;
  phase: 'pose' | 'roule' | 'tombe' | 'sol';
  /** images des chocs au sol déjà passés */
  chocs: number[];
};
const G = 9.8 / 900; // unités par image²

function simulerBoulette(t: number, o: OptionsBoulette): EtatBoulette {
  const r = o.rayon ?? RAYON_BOULETTE, R = (o.rayonDome ?? 0.45) + r, T = o.dureeRoule ?? 24;
  const dl = Math.hypot(...(o.direction ?? [1, 0])) || 1;
  const d: [number, number] = [(o.direction ?? [1, 0])[0] / dl, (o.direction ?? [1, 0])[1] / dl];
  const C: V3 = [o.sommet[0], o.sommet[1] + r - R, o.sommet[2]];
  const tm = (clamp((o.angleDecroche ?? 58) / 180, 0.05, 0.5)) * Math.PI;
  const sur = (th: number): V3 => [C[0] + R * Math.sin(th) * d[0], C[1] + R * Math.cos(th), C[2] + R * Math.sin(th) * d[1]];
  if (t <= 0) {
    // anticipation : elle hésite, un petit recul juste avant de partir
    const recul = -0.035 * Math.sin(Math.PI * clamp((t + 7) / 7));
    return { props: { position: sur(recul), roule: (recul * R * 180) / (Math.PI * r), direction: d, rayon: r }, phase: 'pose', chocs: [] };
  }
  const EXP = 2.3;
  if (t <= T) {
    const th = tm * Math.pow(t / T, EXP);
    return { props: { position: sur(th), roule: (th * R * 180) / (Math.PI * r), direction: d, rayon: r }, phase: 'roule', chocs: [] };
  }
  // chute libre puis rebonds : simulation image par image (déterministe)
  const w = (tm * EXP) / T, v0 = R * w;
  let h = R * Math.sin(tm), y = C[1] + R * Math.cos(tm);
  let vh = v0 * Math.cos(tm), vy = -v0 * Math.sin(tm);
  let roule = (tm * R) / r;
  const ySol = o.sol + r, e = o.rebond ?? 0.42;
  const chocs: number[] = [];
  let auSol = false;
  let reste = t - T;
  let image = T;
  while (reste > 0) {
    const dt = Math.min(1, reste);
    if (!auSol) {
      vy -= G * dt;
      y += vy * dt;
      if (y <= ySol) {
        y = ySol;
        chocs.push(o.debut + Math.round(image + dt));
        if (Math.abs(vy) < 0.022) {
          auSol = true;
          vy = 0;
        } else {
          vy = -vy * e;
          vh *= 0.78;
        }
      }
    } else vh = Math.max(0, vh - 0.0016 * dt);
    h += vh * dt;
    roule += (vh * dt) / r;
    reste -= dt;
    image += dt;
    if (auSol && vh <= 0) break;
  }
  return { props: { position: [C[0] + h * d[0], y, C[2] + h * d[1]], roule: (roule * 180) / Math.PI, direction: d, rayon: r }, phase: auSol ? 'sol' : 'tombe', chocs };
}

/** Trajectoire de la boulette à l'image f : posée au sommet, elle hésite, roule sur la pente, décroche, tombe, rebondit, roule et s'arrête. */
export function trajectoireBoulette(f: number, o: OptionsBoulette): EtatBoulette {
  return simulerBoulette(f - o.debut, o);
}
/** Instants utiles (sons, poussière, coupe) : départ, décrochage, chocs au sol, arrêt. */
export function instantsBoulette(o: OptionsBoulette): { depart: number; decroche: number; chocs: number[]; arret: number } {
  const T = o.dureeRoule ?? 24;
  let arret = o.debut + T, prec = simulerBoulette(T, o).props.position;
  let chocs: number[] = [];
  for (let t = T + 1; t < T + 400; t++) {
    const e = simulerBoulette(t, o);
    chocs = e.chocs;
    if (e.phase === 'sol' && Math.hypot(e.props.position[0] - prec[0], e.props.position[2] - prec[2]) < 1e-6) {
      arret = o.debut + t;
      break;
    }
    prec = e.props.position;
    arret = o.debut + t;
  }
  return { depart: o.debut, decroche: o.debut + T, chocs, arret };
}
