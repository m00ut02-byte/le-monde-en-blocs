import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useCurrentFrame } from 'remotion';
import { Look } from '../../kit/Stage';
import { Cam, V3, project } from '../../kit/camera';
import { NUIT, soleil } from '../../kit/saisons';
import { hash2 } from '../../kit/noise';
import { Boite, boites, matiereBoites } from '../../tunnel/decors/commun';
import { Faisceau, matiereNeon } from './trainfantome/effets';

// LE CINÉMA (S13) : salle noire en gradins, rangées de fauteuils rouges, grand écran lumineux encadré de rideaux de
// velours ; faisceau du projecteur qui traverse la salle depuis la cabine ; la lumière de l'écran éclaire les visages.
// L'image du film n'est PAS dans le décor : le chapitre pose l'affiche 2D sur l'écran grâce à `repereEcran` / `coinsEcran`.
// Monde : sol du bas de salle à y = 0, écran au nord (z = −7,5), spectateurs tournés vers −Z (lacet 180).

/** Salle noire lisible : ambiance bleu nuit, brume bleutée, la lumière vient de l'écran. */
export const LOOK_CINEMA: Look = {
  ...NUIT,
  sunDir: soleil(0, 30),
  sunColor: '#8fa8ff',
  sunIntensity: 0.15,
  skyLight: '#4a3c7a',
  groundLight: '#3a1418',
  hemiIntensity: 0.6,
  horizon: '#1d1430',
  zenith: '#0c0818',
  fog: '#221a3c',
  fogNear: 8,
  fogFar: 40,
  exposure: 1.25,
  bloom: 0.75,
  vignette: 0.5,
  saturation: 0.1,
  contrast: 0.08,
  etoiles: 0,
};

const ECRAN = { centre: [0, 2.85, -7.45] as V3, largeur: 5.6, hauteur: 3.2 };
const RANGS = 7;
const PLACES = 10;
const PAS_RANG = 1.0;
const MARCHE = 0.17;
const Z_RANG0 = -2.2;
const X_PLACES = (k: number) => -3.05 + k * 0.62 + (k >= 5 ? 0.4 : 0); // allée centrale entre la 5e et la 6e place

/** un fauteuil (rang r, place k) : assise au-dessus de `sol` */
function fauteuil(l: Boite[], x: number, z: number, sol: number, r: number, k: number) {
  const v = hash2(r, k, 17);
  const rouge = v < 0.5 ? '#a8182a' : '#991526';
  const fonce = '#5e0d18';
  l.push({ a: [x - 0.27, sol + 0.36, z - 0.22], b: [x + 0.27, sol + 0.48, z + 0.22], c: rouge }); // coussin
  l.push({ a: [x - 0.27, sol + 0.4, z + 0.2], b: [x + 0.27, sol + 1.02, z + 0.32], c: rouge }); // dossier
  l.push({ a: [x - 0.24, sol + 0.98, z + 0.21], b: [x + 0.24, sol + 1.06, z + 0.31], c: '#c22a3c' }); // liseré
  l.push({ a: [x - 0.27, sol + 0.4, z + 0.32], b: [x + 0.27, sol + 1.0, z + 0.34], c: fonce }); // dos
  l.push({ a: [x - 0.31, sol, z - 0.05], b: [x - 0.27, sol + 0.6, z + 0.3], c: '#2a1a1e' }); // accoudoirs
  l.push({ a: [x + 0.27, sol, z - 0.05], b: [x + 0.31, sol + 0.6, z + 0.3], c: '#2a1a1e' });
  l.push({ a: [x - 0.12, sol, z - 0.05], b: [x + 0.12, sol + 0.36, z + 0.15], c: '#1e1418' }); // pied
}

let geoSalle: THREE.BufferGeometry | null = null;
function salle(): THREE.BufferGeometry {
  if (geoSalle) return geoSalle;
  const l: Boite[] = [];
  // sol de devant (moquette bordeaux), gradins
  l.push({ a: [-5, -0.1, -8.2], b: [5, 0, Z_RANG0 - 0.6], c: '#3a1220' });
  for (let r = 0; r < RANGS; r++) {
    const z0 = Z_RANG0 - 0.6 + r * PAS_RANG, sol = r * MARCHE;
    l.push({ a: [-5, -0.1, z0], b: [5, sol, z0 + PAS_RANG], c: r % 2 ? '#3a1220' : '#36101e' });
    l.push({ a: [-5, sol - 0.03, z0 - 0.01], b: [5, sol + 0.005, z0 + 0.04], c: '#5a2030' }); // nez de marche
    for (let k = 0; k < PLACES; k++) fauteuil(l, X_PLACES(k), Z_RANG0 + r * PAS_RANG, sol, r, k);
  }
  // fond de salle
  l.push({ a: [-5, -0.1, Z_RANG0 - 0.6 + RANGS * PAS_RANG], b: [5, RANGS * MARCHE, 9], c: '#2c0e18' });
  // murs latéraux : tenture bordeaux à plis, lambris en bas
  for (const s of [-1, 1]) {
    const x = s * 4.9;
    for (let z = -8.2, k = 0; z < 9; z += 0.4, k++) {
      const pli = k % 2 ? 0.06 : 0;
      l.push({ a: [s > 0 ? x - 0.1 - pli : x, 1.1, z], b: [s > 0 ? x : x + 0.1 + pli, 5.6, z + 0.4], c: k % 2 ? '#4a1424' : '#3e1020' });
    }
    l.push({ a: [s > 0 ? x - 0.14 : x, 0, -8.2], b: [s > 0 ? x : x + 0.14, 1.1, 9], c: '#2a1612' });
  }
  // mur de l'écran, cadre noir, scène
  l.push({ a: [-5, 0, -8.3], b: [5, 6, -8.1], c: '#160c14' });
  const { centre: c, largeur: w, hauteur: h } = ECRAN;
  l.push({ a: [-w / 2 - 0.18, c[1] - h / 2 - 0.18, -7.62], b: [w / 2 + 0.18, c[1] + h / 2 + 0.18, -7.5], c: '#0c0a0e' });
  l.push({ a: [-4.9, 0, -8.1], b: [4.9, 0.7, -7.1], c: '#3a2216' }); // estrade
  l.push({ a: [-4.9, 0.66, -7.15], b: [4.9, 0.72, -7.05], c: '#6a4428' });
  // rideaux rouges de part et d'autre, plis
  for (const s of [-1, 1])
    for (let k = 0; k < 6; k++) {
      const x0 = s * (w / 2 + 0.1 + k * 0.28);
      const x1 = x0 + s * 0.28;
      const avance = k % 2 ? 0.12 : 0;
      l.push({ a: [Math.min(x0, x1), 0.7, -7.45 + avance], b: [Math.max(x0, x1), 5.4, -7.3 + avance], c: k % 2 ? '#c2182e' : '#a31226' });
    }
  // lambrequin en haut
  for (let k = 0; k < 20; k++) {
    const x = -4.9 + k * 0.49;
    l.push({ a: [x, 4.55 - (k % 2) * 0.12, -7.25], b: [x + 0.49, 5.6, -7.1], c: k % 2 ? '#b0152a' : '#c81d33' });
  }
  l.push({ a: [-4.9, 4.5, -7.12], b: [4.9, 4.58, -7.06], c: '#d9a640' }); // galon doré
  // plafond (caissons) et mur du fond avec la lucarne de la cabine
  for (let z = -8; z < 9; z += 2) l.push({ a: [-5, 5.6, z], b: [5, 5.8, z + 1.8], c: '#1e1222' });
  l.push({ a: [-5, 0, 8.6], b: [5, 6, 8.8], c: '#1c0e16' });
  l.push({ a: [-0.5, 3.75, 8.55], b: [0.5, 4.35, 8.6], c: '#fff4d6' });
  geoSalle = boites(l);
  return geoSalle;
}

/** Repère de l'écran : centre, taille, normale (+Z, vers la salle), coins dans l'ordre haut-gauche, haut-droit, bas-droit, bas-gauche. */
const repereEcran = {
  centre: ECRAN.centre,
  largeur: ECRAN.largeur,
  hauteur: ECRAN.hauteur,
  normale: [0, 0, 1] as V3,
  coins: [
    [-ECRAN.largeur / 2, ECRAN.centre[1] + ECRAN.hauteur / 2, ECRAN.centre[2] + 0.02],
    [ECRAN.largeur / 2, ECRAN.centre[1] + ECRAN.hauteur / 2, ECRAN.centre[2] + 0.02],
    [ECRAN.largeur / 2, ECRAN.centre[1] - ECRAN.hauteur / 2, ECRAN.centre[2] + 0.02],
    [-ECRAN.largeur / 2, ECRAN.centre[1] - ECRAN.hauteur / 2, ECRAN.centre[2] + 0.02],
  ] as [V3, V3, V3, V3],
};

/**
 * Projette l'écran en pixels pour la caméra donnée : coins (hg, hd, bd, bg), centre, largeur et hauteur apparentes.
 * Sert à poser l'affiche 2D (`AfficheSheFreak`) exactement sur l'écran (la caméra des plans regarde l'écran de face :
 * le quadrilatère est quasi rectangulaire, un simple positionnement absolu suffit).
 */
export function coinsEcran(c: Cam, W = 1080, H = 1920) {
  const pts = repereEcran.coins.map((p) => project(c, p, W, H));
  const ce = project(c, repereEcran.centre, W, H);
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  return {
    coins: pts.map((p) => [p.x, p.y] as [number, number]),
    centre: [ce.x, ce.y] as [number, number],
    gauche: Math.min(...xs),
    haut: Math.min(...ys),
    largeur: Math.max(...xs) - Math.min(...xs),
    hauteur: Math.max(...ys) - Math.min(...ys),
  };
}

export type PropsCinema = {
  /** image (scintillement du film, poussière du faisceau) ; défaut : image courante */
  f?: number;
  /** luminosité de l'écran et de sa lumière sur la salle, 0…1 (défaut 1) */
  lueur?: number;
  /** couleur de l'écran (défaut blanc bleuté ; l'affiche posée par-dessus en 2D le recouvre) */
  couleurEcran?: string;
  /** faisceau du projecteur depuis la cabine (défaut true) */
  faisceau?: boolean;
};

export const Cinema: React.FC<PropsCinema> = ({ f, lueur = 1, couleurEcran = '#c9d4f4', faisceau = true }) => {
  const courant = useCurrentFrame();
  const t = f ?? courant;
  // le film « vit » : scintillement doux de la projection
  const vacille = 0.9 + 0.06 * Math.sin(t * 0.7) + 0.04 * (hash2(Math.floor(t / 3), 1, 44) - 0.5);
  const l = Math.max(0, lueur) * vacille;
  const matEcran = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false, fog: false }), []);
  matEcran.color.set(couleurEcran).multiplyScalar(0.2 + 0.62 * l);
  const cible = useMemo(() => new THREE.Object3D(), []);
  cible.position.set(0, 0.8, 2.5);
  cible.updateMatrixWorld();
  const veilleuse = matiereNeon('#ffb35a', 0.55);
  const sortie = matiereNeon('#38ff7a', 0.7);
  return (
    <group>
      <mesh geometry={salle()} material={matiereBoites()} castShadow receiveShadow />
      <mesh position={[0, ECRAN.centre[1], ECRAN.centre[2]]} material={matEcran}>
        <planeGeometry args={[ECRAN.largeur, ECRAN.hauteur]} />
      </mesh>
      {/* veilleuses d'allée (marches) et appliques murales, panneau de sortie vert */}
      {Array.from({ length: RANGS }, (_, r) => (
        <mesh key={r} position={[0.12, r * MARCHE + 0.06, Z_RANG0 - 0.55 + r * PAS_RANG]} material={veilleuse}>
          <boxGeometry args={[0.12, 0.05, 0.03]} />
        </mesh>
      ))}
      {[-1, 1].flatMap((s) =>
        [-3, 1.5, 6].map((z) => (
          <mesh key={`${s}${z}`} position={[s * 4.75, 3.2, z]} material={veilleuse}>
            <boxGeometry args={[0.1, 0.3, 0.3]} />
          </mesh>
        )),
      )}
      <mesh position={[-4.75, 2.6, 7.6]} material={sortie}>
        <boxGeometry args={[0.06, 0.25, 0.6]} />
      </mesh>
      {faisceau ? <Faisceau de={[0, 4.05, 8.5]} vers={[0, ECRAN.centre[1], ECRAN.centre[2] + 0.2]} r0={0.1} r1={2.2} couleur="#cfe0ff" force={0.28 * l} f={t} /> : null}

      {/* lumière de l'écran sur la salle (visages des spectateurs), appliques chaudes faibles */}
      <primitive object={cible} />
      <spotLight position={[0, ECRAN.centre[1], ECRAN.centre[2] + 0.4]} target={cible} color="#c8d6ff" intensity={38 * l} distance={22} decay={1.4} angle={0.85} penumbra={0.9} castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-bias={-0.0006} />
      <pointLight position={[0, 2.8, -5.8]} color="#b8c8ff" intensity={6 * l} distance={9} decay={1.4} />
      {[-1, 1].map((s) => (
        <pointLight key={`r${s}`} position={[s * 3.4, 2.6, -6.2]} color="#ff6070" intensity={4 * (0.4 + 0.6 * l)} distance={5} decay={1.5} />
      ))}
      {[-1, 1].map((s) => (
        <pointLight key={s} position={[s * 4.4, 3.2, 1.5]} color="#ff9a52" intensity={1.6} distance={5} decay={1.6} />
      ))}
    </group>
  );
};

const cam = (pos: V3, target: V3, fov: number, bokeh?: number): Cam => ({ pos, target, fov, ...(bokeh ? { bokeh } : {}) });

/** Repères du cinéma. */
export const REPERES_CINEMA = {
  repereEcran,
  /**
   * Les fauteuils : `assise` = dessus du coussin (bassin d'un personnage assis), `pied` = sol devant le fauteuil,
   * lacet 180 (regard vers l'écran). rang 0 = le plus près de l'écran ; place 0 = côté ouest ; allée entre 4 et 5.
   */
  fauteuils: Array.from({ length: RANGS }, (_, r) =>
    Array.from({ length: PLACES }, (_, k) => {
      const z = Z_RANG0 + r * PAS_RANG, sol = r * MARCHE, x = X_PLACES(k);
      return { rang: r, place: k, assise: [x, sol + 0.48, z] as V3, pied: [x, sol, z - 0.3] as V3, lacet: 180 };
    }),
  ).flat(),
  cameras: {
    /** S13 : depuis le fond de la salle, l'écran plein largeur en haut, les têtes des spectateurs en bas */
    s13: cam([0.35, 3.2, 7.2], [0, 2.4, -7.5], 46),
    /** S13 (fin) : lente avancée, l'écran remplit le cadre au-dessus des derniers rangs */
    s13Fin: cam([0.25, 2.85, 4.6], [0, 2.55, -7.5], 46),
  },
};
