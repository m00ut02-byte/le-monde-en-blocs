import React, { useMemo } from 'react';
import * as THREE from 'three';
import { random } from 'remotion';
import { GOLDEN_HOUR, Look, Stage } from '../../kit/Stage';
import type { Cam, V3 } from '../../kit/camera';

// Le « studio » de la marque, monté sur le plateau du kit (même soleil à ombres douces, mêmes tons film
// que les vidéos). Trois lumières, comme sur un tournage :
//   - la principale : chaude, en haut à gauche à ~38° (le soleil du plateau) ;
//   - le contre-jour : crème, derrière à droite, qui pose un liseré clair sur le bord droit et le dessus ;
//   - l'ambiance : bleue et faible, qui garde les ombres de la planète bien bleues.
// Le fond est un cyclo peint : un halo radial centré derrière la mascotte (jour : jaune soleil qui fonce
// vers les bords ; nuit : halo d'aube sur un ciel bleu nuit étoilé). Sous la mascotte, une ombre de
// contact ovale et douce.

/** Studio de JOUR (logo, photo de profil, narrateur). */
export const LOOK_JOUR: Look = {
  ...GOLDEN_HOUR,
  sunDir: [-0.42, 0.6, 0.72],
  sunColor: '#ffe2b0',
  sunIntensity: 1.5,
  skyLight: '#b4c0f0',
  groundLight: '#6070b8',
  hemiIntensity: 0.9,
  // le ciel du plateau est caché par le cyclo : il ne sert qu'aux reflets, qu'on garde clairs et bleutés
  horizon: '#c8d0f0',
  zenith: '#8090d0',
  fog: '#000000',
  fogNear: 500,
  fogFar: 2000,
  exposure: 1.0,
  bloom: 0.08,
  vignette: 0.12,
  saturation: 0.16,
  contrast: 0.05,
};

/** Lampe principale du studio de jour, pour une mascotte de taille 1 posée à l'origine. */
export const LAMPE_JOUR: Lampe = { at: [-1.2, 2.1, 2.0], intensite: 12 };

/** Studio de NUIT, juste avant l'aube (fin de vidéo « À demain ! »). */
export const LOOK_NUIT: Look = {
  ...GOLDEN_HOUR,
  sunDir: [-0.45, 0.6, 0.66],
  sunColor: '#ffe6c2',
  sunIntensity: 2.1,
  skyLight: '#9db8ff',
  groundLight: '#33448f',
  hemiIntensity: 1.5,
  horizon: '#7f9cf5',
  zenith: '#3b4fa8',
  fog: '#101a40',
  fogNear: 26,
  fogFar: 44,
  exposure: 1.0,
  bloom: 0.2,
  vignette: 0.3,
  saturation: 0.16,
  contrast: 0.05,
};

export type Fond = {
  /** couleurs du halo, du centre vers le bord : [position 0 → 1, couleur] */
  halo: [number, string][];
  /** couleur au-delà du halo */
  bord: string;
  /** rayon du halo, en blocs */
  rayon: number;
  /** étoiles carrées dans le ciel (nuit) */
  etoiles?: boolean;
  /** gain de luminosité du fond (les tons film du plateau ternissent les couleurs vives : on compense) */
  gain?: number;
};

/** La lampe principale : une source proche, en haut à gauche, dont la lumière décroît en travers du visage. */
export type Lampe = { at: V3; intensite: number; couleur?: string };

/**
 * Fond de JOUR : halo jaune soleil qui fonce vers les bords. Les teintes sont celles À PEINDRE pour que
 * l'étalonnage du plateau les RENDE de #FFD84A (centre) à #F2A100 (bords) — contrôlé à la pipette.
 */
export const FOND_JOUR: Fond = {
  halo: [[0, '#ffdc60'], [0.5, '#ffcc40'], [1, '#f07c00']],
  bord: '#f07c00',
  rayon: 2.5,
  gain: 1.5,
};

/** Fond de NUIT : halo d'aube (jaune → orange) qui monte derrière la mascotte, ciel bleu nuit étoilé. */
export const FOND_NUIT: Fond = {
  halo: [[0, '#ffd24a'], [0.45, '#ffc030'], [0.68, '#ff8a3c'], [0.86, '#7a3f6a'], [1, '#2a3058']],
  bord: '#2a3058',
  rayon: 3.9,
  etoiles: true,
  gain: 1.2,
};

function texHalo(fond: Fond): THREE.CanvasTexture {
  const n = 512;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  g.fillStyle = fond.bord;
  g.fillRect(0, 0, n, n);
  const d = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  for (const [t, couleur] of fond.halo) d.addColorStop(t, couleur);
  g.fillStyle = d;
  g.fillRect(0, 0, n, n);
  // le bord du halo se fond dans le cyclo (et laisse voir les étoiles) : alpha 1 → 0 sur le dernier quart
  const a = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  a.addColorStop(0, 'rgba(0,0,0,1)');
  a.addColorStop(0.72, 'rgba(0,0,0,1)');
  a.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = a;
  g.fillRect(0, 0, n, n);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Étoiles carrées (pixels nets), déterministes. */
function texEtoiles(): THREE.CanvasTexture {
  const n = 256;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  for (let i = 0; i < 150; i++) {
    const x = Math.floor(random(`ex${i}`) * n), y = Math.floor(random(`ey${i}`) * n);
    const r = random(`et${i}`);
    g.fillStyle = r > 0.8 ? '#fff4dc' : r > 0.45 ? '#b9c8ff' : '#6f84c8';
    const s = r > 0.9 ? 2 : 1;
    g.fillRect(x, y, s, s);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 4);
  return t;
}

function texOmbre(): THREE.CanvasTexture {
  const n = 128;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  const d = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  // alphaMap lit le canal vert : dégradé de gris opaque (blanc = ombre pleine, noir = rien)
  g.fillStyle = '#000000';
  g.fillRect(0, 0, n, n);
  d.addColorStop(0, '#ffffff');
  d.addColorStop(0.4, '#b0b0b0');
  d.addColorStop(1, '#000000');
  g.fillStyle = d;
  g.fillRect(0, 0, n, n);
  return new THREE.CanvasTexture(c);
}

export type OmbreSol = {
  /** centre de l'ombre au sol */
  at: V3;
  /** largeur et profondeur de l'ovale, en blocs */
  taille: [number, number];
  couleur: string;
  /** opacité au centre */
  force: number;
};

export const Studio: React.FC<{
  width: number;
  height: number;
  cam: Cam;
  look?: Look;
  fond?: Fond;
  /** point du monde derrière lequel le halo est centré (x, y) et plan z du cyclo */
  halo?: V3;
  /** ombre(s) de contact ovale(s) sous la mascotte */
  ombre?: OmbreSol | OmbreSol[];
  /** sol mat qui reçoit les ombres (couleur), ou rien : la mascotte flotte devant le cyclo */
  sol?: string;
  /** intensité du contre-jour */
  contreJour?: number;
  /** lampe principale proche (dégradé de lumière en travers de la mascotte) */
  lampe?: Lampe;
  /** centre de la zone d'ombres fines */
  centre?: V3;
  ombres?: number;
  children: React.ReactNode;
}> = ({ width, height, cam, look = LOOK_JOUR, fond = FOND_JOUR, halo = [0, 1.1, -6], ombre, sol, contreJour = 2.6, lampe, centre = [0, 0.9, 0], ombres = 3.2, children }) => {
  const m = useMemo(() => {
    const base = { fog: false, toneMapped: false } as const;
    return {
      bord: new THREE.MeshBasicMaterial({ color: fond.bord, ...base }),
      halo: new THREE.MeshBasicMaterial({ map: texHalo(fond), transparent: true, depthWrite: false, ...base }),
      etoiles: fond.etoiles ? new THREE.MeshBasicMaterial({ map: texEtoiles(), transparent: true, depthWrite: false, ...base }) : null,
      ombre: texOmbre(),
      sol: sol ? new THREE.MeshLambertMaterial({ color: sol }) : null,
    };
  }, [fond, sol]);
  const gain = fond.gain ?? 1;
  m.bord.color.set(fond.bord).multiplyScalar(gain);
  m.halo.color.setScalar(gain);
  const ombresSol = ombre ? (Array.isArray(ombre) ? ombre : [ombre]) : [];
  return (
    <Stage width={width} height={height} cam={cam} look={look} shadowSize={ombres} shadowCenter={centre}>
      {/* le cyclo : aplat de la couleur des bords, puis le halo, puis les étoiles */}
      <mesh position={[halo[0], halo[1], halo[2] - 0.02]} material={m.bord} renderOrder={-3}>
        <planeGeometry args={[400, 400]} />
      </mesh>
      {m.etoiles ? (
        <mesh position={[halo[0], halo[1] + 6, halo[2] - 0.01]} material={m.etoiles} renderOrder={-2}>
          <planeGeometry args={[40, 40]} />
        </mesh>
      ) : null}
      <mesh position={halo} material={m.halo} renderOrder={-1}>
        <planeGeometry args={[fond.rayon * 2, fond.rayon * 2]} />
      </mesh>
      {m.sol ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, halo[2] + 100]} material={m.sol} receiveShadow>
          <planeGeometry args={[400, 200]} />
        </mesh>
      ) : null}
      {ombresSol.map((o, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[o.at[0], o.at[1] + 0.004, o.at[2]]} scale={[o.taille[0], o.taille[1], 1]}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial color={o.couleur} alphaMap={m.ombre} transparent opacity={o.force} depthWrite={false} fog={false} toneMapped={false} />
        </mesh>
      ))}
      {/* contre-jour crème, derrière à droite : il n'éclaire que les flancs et le dessus (aucune ombre portée) */}
      <directionalLight position={[6, 3.2, -6]} color="#fff4dc" intensity={contreJour} />
      {lampe ? <pointLight position={lampe.at} color={lampe.couleur ?? '#ffe2b0'} intensity={lampe.intensite} decay={2} /> : null}
      {children}
    </Stage>
  );
};
