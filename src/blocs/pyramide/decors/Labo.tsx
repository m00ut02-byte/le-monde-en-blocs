import React, { useMemo } from 'react';
import * as THREE from 'three';
import { GOLDEN_HOUR, Look } from '../../kit/Stage';
import { VoxelWorld, worldMaterials } from '../../kit/World';
import { B, Grid } from '../../kit/voxel';
import { Box, Joint } from '../../kit/rig';
import { hash2 } from '../../kit/noise';
import { pixelTexture } from '../../kit/textures';
import type { Cam, V3 } from '../../kit/camera';
import { geometriePaves } from './plateau/paves';

// LA MAQUETTE DE LABORATOIRE de S08, en rupture totale avec le chantier : un studio sombre et froid,
// une table (tapis de découpe quadrillé bleu-vert), un bac émaillé à DEUX COULOIRS de sable — au fond le
// couloir SEC, devant le couloir HUMIDE — et dans chacun un mini-traîneau chargé d'un mini-bloc.
// Ni pyramide, ni ouvrier, ni soleil du désert. Contenu de scène, à poser dans un <Stage look={LOOK_LABO}> :
//   <Stage cam={REPERES_LABO.cameras.large} look={LOOK_LABO} {...REPERES_LABO.ombres}>
//     <Labo sec={u} bourrelet={b} gouttes={g} mouille={m} humide={v} />
//   </Stage>
// Repère : dessus de la table à y = 0, bac centré à l'origine, long de 12 le long de X ; les traîneaux
// sont tirés vers +X (la droite de l'écran) ; la caméra est en +Z. Un cube de sable = 1 unité.

/** Look « studio de labo » : fond gris-bleu nuit en dégradé, lumière douce et neutre venue d'en haut à gauche, très peu de halo. */
export const LOOK_LABO: Look = {
  ...GOLDEN_HOUR,
  sunDir: [-0.42, 0.8, 0.45],
  sunColor: '#fff0dc',
  sunIntensity: 1.9,
  skyLight: '#c2d2ff',
  groundLight: '#3a4a78',
  hemiIntensity: 0.95,
  horizon: '#141829',
  zenith: '#090b16',
  fog: '#0c0f1e',
  fogNear: 62,
  fogFar: 150,
  exposure: 1.0,
  bloom: 0.1,
  vignette: 0.5,
  saturation: 0.1,
  contrast: 0.06,
  feuillage: 1,
  neige: 0,
  glace: 0,
  etoiles: 0,
};

// ——— dimensions ———
/** Dessus du sable (y) et bord du bac. */
const Y_SABLE = 1;
const Y_BORD = 1.3;
/** Les couloirs : z du milieu, x des deux bouts du sable. */
const COULOIRS = { sec: { z: -1.8 }, humide: { z: 1.8 } } as const;
const X0 = -6, X1 = 6;
/** Échelle du mini-traîneau (1 = bloc d'un cube de sable ; 1,3 pour qu'il se lise en taille téléphone). */
const ECH = 1.5;
/** Course du centre d'un mini-traîneau : u = 0 → X_DEPART, u = 1 → X_BOUT. */
const X_DEPART = -4.0, X_BOUT = 3.6;
/** Avant (nez des patins) et arrière du traîneau par rapport à son centre, collier de corde. */
const NEZ = 1.42 * ECH, ARRIERE = 1.2 * ECH, COLLIER = 0.88 * ECH;
/** Point d'impact des gouttes (centre de la vague de sable mouillé). */
const IMPACT: V3 = [-0.4, Y_SABLE, COULOIRS.humide.z];
const RAYON_VAGUE = 7.6;

export type Couloir = 'sec' | 'humide';
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const xTraineau = (u: number) => lerp(X_DEPART, X_BOUT, clamp(u, 0, 1));

export type PropsLabo = {
  /** position du mini-traîneau du couloir SEC le long du couloir, 0 (départ, à gauche) → 1 (bout, à droite) ; défaut 0 */
  sec?: number;
  /** position du mini-traîneau du couloir HUMIDE, 0 → 1 ; défaut 0 */
  humide?: number;
  /** bourrelet de sable devant les patins du traîneau SEC, 0 (rien) → 1 (gros tas) ; le nez du traîneau se cabre avec lui */
  bourrelet?: number;
  /** chute des gouttes (4 cubes bleus) sur le couloir humide, 0 → 1 ; à 0 et à 1 aucune goutte n'est visible */
  gouttes?: number;
  /** vague de sable mouillé (B.sableMouille) qui part du point d'impact et gagne tout le couloir humide, 0 → 1 */
  mouille?: number;
  /** affiche le traîneau de chaque couloir (défaut true, true) */
  traineauSec?: boolean;
  traineauHumide?: boolean;
  /** bouts de corde posés devant les traîneaux (défaut true ; mettre false pour celui que Mondo tire avec une vraie corde) */
  boutSec?: boolean;
  boutHumide?: boolean;
  /** sillons laissés par les patins (défaut true) */
  sillons?: boolean;
  /** table et fond en dégradé (défaut true ; false = le bac seul) */
  studio?: boolean;
  /** accessoires de paillasse au premier plan, sous le bac à l'écran : bécher d'eau et règle graduée (défaut true) */
  accessoires?: boolean;
};

// ——— matières et géométries ———
const BOIS_PATIN = '#8a5a30';
const BOIS_TRAVERSE = '#b07c46';
const CORDE = '#d9b877';
const EMAIL = '#e4e8ee';
const EMAIL_OMBRE = '#b9c0cc';

function texTapis(): THREE.CanvasTexture {
  // tapis de découpe : bleu-vert sombre, quadrillage fin (1 unité) et fort (4 unités)
  const t = pixelTexture(64, 64, (x, y) => {
    if (x === 0 || y === 0) return '#256560';
    if (x % 16 === 0 || y % 16 === 0) return '#1b4d4b';
    return ((x >> 4) + (y >> 4)) & 1 ? '#174446' : '#153e41';
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function texHalo(): THREE.CanvasTexture {
  const n = 256;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  const d = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  d.addColorStop(0, 'rgba(70,78,104,1)');
  d.addColorStop(0.3, 'rgba(46,52,78,0.9)');
  d.addColorStop(0.65, 'rgba(24,28,50,0.5)');
  d.addColorStop(1, 'rgba(12,15,32,0)');
  g.fillStyle = d;
  g.fillRect(0, 0, n, n);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Mini-traîneau chargé de son mini-bloc. Origine : sur le sable, sous le centre ; l'avant regarde +X. */
const MiniTraineau: React.FC<{ cabre: number; bout: boolean; cube: THREE.BufferGeometry }> = ({ cabre, bout, cube }) => {
  const mat = worldMaterials().solid;
  return (
    // le nez se soulève en pivotant sur l'arrière des patins
    <Joint at={[-ARRIERE, 0, 0]} rot={[0, 0, cabre]} scale={ECH}>
      <group position={[1.2, 0, 0]}>
        {[-0.38, 0.38].map((z) => (
          <group key={z}>
            <Box size={[2.4, 0.2, 0.2]} at={[0, 0.1, z]} color={BOIS_PATIN} />
            {/* nez relevé du patin */}
            <Joint at={[1.18, 0.1, z]} rot={[0, 0, 32]}>
              <Box size={[0.42, 0.2, 0.2]} at={[0.18, 0, 0]} color={BOIS_PATIN} />
            </Joint>
          </group>
        ))}
        {[-0.85, -0.05, 0.75].map((x) => (
          <Box key={x} size={[0.18, 0.12, 1.06]} at={[x, 0.26, 0]} color={BOIS_TRAVERSE} />
        ))}
        {/* mini-bloc (calcaire clair) et ses deux cordes d'arrimage */}
        <mesh geometry={cube} material={mat} position={[-0.55, 0.32, -0.5]} castShadow receiveShadow />
        {[-0.3, 0.2].map((x) => (
          <Box key={x} size={[0.08, 1.04, 1.04]} at={[x, 0.82, 0]} color={CORDE} />
        ))}
        {/* collier de corde sur la traverse avant : le point d'attache */}
        <Box size={[0.26, 0.2, 0.3]} at={[0.75, 0.27, 0]} color={CORDE} />
        {bout
          ? [0, 1, 2, 3, 4].map((j) => (
              <Box key={j} size={[0.3, 0.1, 0.1]} at={[1.05 + j * 0.27, Math.max(0.05, 0.24 - j * 0.07), 0.02 * (j % 2 ? 1 : -1) + j * 0.05]} color={j % 2 ? CORDE : '#c9a560'} />
            ))
          : null}
      </group>
    </Joint>
  );
};

/** Cubes de sable du bourrelet : [x devant le nez, étage, z par rapport à l'axe, taille], du premier né au dernier. */
const TAS: [number, number, number, number][] = (() => {
  const out: [number, number, number, number][] = [];
  // rang du bas : une digue en arc devant les deux patins ; puis un second étage, plus serré
  const bas = [-0.62, 0.62, -0.2, 0.2, -0.95, 0.95, -0.42, 0.42, 0];
  bas.forEach((z, j) => out.push([0.1 + 0.3 * (1 - Math.abs(z)) + 0.12 * hash2(j, 1, 91), 0, z + 0.05 * (hash2(j, 2, 91) - 0.5), 0.46 + 0.12 * hash2(j, 3, 91)]));
  const haut = [-0.4, 0.4, 0, -0.75, 0.75, 0.2];
  haut.forEach((z, j) => out.push([0.22 + 0.22 * (1 - Math.abs(z)) + 0.1 * hash2(j, 4, 91), 1, z, 0.4 + 0.1 * hash2(j, 5, 91)]));
  return out;
})();

/** Les 4 gouttes : x, décalage en z, instant de départ (fraction de `gouttes`). */
const GOUTTES: [number, number, number][] = [[-1.7, 0.55, 0], [-0.3, -0.6, 0.17], [1.1, 0.4, 0.34], [0.2, -0.1, 0.5]];
const CHUTE = 0.42; // durée d'une chute, en fraction de `gouttes`
/** Côté d'une goutte (un cube bleu vif, assez gros pour se lire sur un téléphone). */
const GOUTTE = 0.5;

/** Pénombre autour du bac : un voile sombre posé sur la table, transparent au centre (le bac est dans une flaque de lumière). */
function texPenombre(): THREE.CanvasTexture {
  const n = 256;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  // la table couvre z de −8 (haut de la texture) à 36 : le bac (z = 0) est à 18 % du haut
  const d = g.createRadialGradient(n / 2, n * 0.2, n * 0.16, n / 2, n * 0.2, n * 0.62);
  d.addColorStop(0, 'rgba(5,8,20,0)');
  d.addColorStop(0.45, 'rgba(5,8,20,0.38)');
  d.addColorStop(1, 'rgba(5,8,20,0.8)');
  g.fillStyle = d;
  g.fillRect(0, 0, n, n);
  return new THREE.CanvasTexture(c);
}
const Y_LACHER = 6.2;

/** Sable du couloir sec : une grille de cubes, créée une seule fois (même instance d'une image à l'autre : cache des maillages). */
let grilleCouloirSec: Grid | null = null;
function grilleSec(): Grid {
  if (!grilleCouloirSec) {
    grilleCouloirSec = new Grid(12, 1, 3);
    grilleCouloirSec.fill(0, 0, 0, 11, 0, 2, B.sand);
  }
  return grilleCouloirSec;
}

export const Labo: React.FC<PropsLabo> = ({
  sec = 0, humide = 0, bourrelet = 0, gouttes = 0, mouille = 0,
  traineauSec = true, traineauHumide = true, boutSec = true, boutHumide = true, sillons = true, studio = true, accessoires = true,
}) => {
  const mat = worldMaterials().solid;
  const m = useMemo(() => {
    const tapis = texTapis();
    tapis.repeat.set(7, 11);
    const centre = { min: [-0.5, 0, -0.5] as V3, max: [0.5, 1, 0.5] as V3, ancre: [0.5, 0, 0.5] as V3 };
    return {
      eau: new THREE.MeshStandardMaterial({ color: '#3f9bff', emissive: '#1560e0', emissiveIntensity: 0.35, roughness: 0.2, metalness: 0 }),
      verre: new THREE.MeshStandardMaterial({ color: '#d8ebff', transparent: true, opacity: 0.2, roughness: 0.08, metalness: 0, depthWrite: false }),
      cubeSec: geometriePaves([{ ...centre, tuile: 'sand', pied: 1 }]),
      cubeMouille: geometriePaves([{ ...centre, tuile: 'sableMouille', pied: 1 }]),
      miniBloc: geometriePaves([{ min: [0, 0, 0], max: [1, 1, 1], tuile: 'calcaireClair', teinte: 1.04, pied: 0.88 }]),
      grain: geometriePaves([{ ...centre, tuile: 'sand', teinte: 0.86, pied: 0.62 }]),
      penombre: new THREE.MeshBasicMaterial({ map: texPenombre(), transparent: true, depthWrite: false, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      tapis: new THREE.MeshStandardMaterial({ map: tapis, roughness: 0.82, metalness: 0 }),
      chant: new THREE.MeshStandardMaterial({ color: '#0f2b2e', roughness: 0.9 }),
      halo: new THREE.MeshBasicMaterial({ map: texHalo(), transparent: true, depthWrite: false, fog: false, toneMapped: false }),
      goutte: new THREE.MeshStandardMaterial({ color: '#4fb0ff', emissive: '#1f74ff', emissiveIntensity: 0.9, roughness: 0.25, metalness: 0 }),
      sillonSec: new THREE.MeshStandardMaterial({ color: '#a38d58', roughness: 1 }),
      sillonHumide: new THREE.MeshStandardMaterial({ color: '#6a5632', roughness: 1 }),
    };
  }, []);

  const xs = xTraineau(sec), xh = xTraineau(humide);
  const b = clamp(bourrelet, 0, 1);
  const rayon = clamp(mouille, 0, 1) * RAYON_VAGUE - 0.3;

  // ——— couloir humide : 36 cubes, chacun sec ou mouillé selon l'avancée de la vague ———
  const cellules: React.ReactNode[] = [];
  for (let ix = 0; ix < 12; ix++)
    for (let iz = 0; iz < 3; iz++) {
      const cx = X0 + ix + 0.5, cz = COULOIRS.humide.z - 1 + iz;
      const d = Math.hypot(cx - IMPACT[0], (cz - IMPACT[2]) * 1.4);
      const mouillee = mouille > 0 && d < rayon;
      // le front de la vague : le cube s'enfonce un instant quand l'eau l'atteint
      const creux = mouillee ? -0.07 * clamp(1 - (rayon - d) / 1.1, 0, 1) : 0;
      cellules.push(
        <mesh
          key={`${ix}-${iz}`}
          geometry={mouillee ? m.cubeMouille : m.cubeSec}
          material={mat}
          position={[cx, creux, cz]}
          rotation={[0, (Math.floor(hash2(ix, iz, 5) * 4) * Math.PI) / 2, 0]}
          receiveShadow
        />,
      );
    }

  // ——— gouttes ———
  const g = clamp(gouttes, 0, 1);
  const gouttesVues: React.ReactNode[] = [];
  if (g > 0 && g < 1)
    GOUTTES.forEach(([gx, gz, t0], j) => {
      const u = (g - t0) / CHUTE;
      if (u <= 0) return;
      const x = IMPACT[0] + gx, z = IMPACT[2] + gz;
      if (u < 1) {
        // chute accélérée, la goutte s'étire
        const y = lerp(Y_LACHER, Y_SABLE + 0.22, u * u);
        gouttesVues.push(
          <mesh key={j} position={[x, y, z]} scale={[GOUTTE, GOUTTE * (1 + 0.5 * u), GOUTTE]} material={m.goutte} castShadow>
            <boxGeometry />
          </mesh>,
        );
      } else if (u < 1.5) {
        // impact : quatre éclaboussures qui sautent et rapetissent (pas de flaque)
        const v = (u - 1) / 0.5;
        for (let e = 0; e < 4; e++) {
          const a = (e * Math.PI) / 2 + j;
          gouttesVues.push(
            <mesh key={`${j}e${e}`} position={[x + Math.cos(a) * 0.55 * v, Y_SABLE + 0.07 + 1.1 * v * (1 - v), z + Math.sin(a) * 0.55 * v]} scale={0.24 * (1 - v)} material={m.goutte}>
              <boxGeometry />
            </mesh>,
          );
        }
      }
    });

  // ——— sillons : du point de départ des patins jusqu'à l'arrière du traîneau ———
  const sillon = (x: number, z: number, matiere: THREE.Material, largeur: number, cle: string) => {
    const debut = X_DEPART - ARRIERE, fin = x - ARRIERE + 0.1;
    if (!sillons || fin - debut < 0.05) return null;
    return [-0.38 * ECH, 0.38 * ECH].map((dz) => (
      <mesh key={cle + dz} position={[(debut + fin) / 2, Y_SABLE + 0.008, z + dz]} scale={[fin - debut, 0.016, largeur]} material={matiere} receiveShadow>
        <boxGeometry />
      </mesh>
    ));
  };

  return (
    <group>
      {studio ? (
        <>
          {/* halo du fond, loin derrière la table */}
          <mesh position={[2.5, 4, -34]} rotation={[-0.3, 0, 0]} material={m.halo} renderOrder={-1}>
            <planeGeometry args={[110, 110]} />
          </mesh>
          {/* la table : tapis quadrillé dessus, chant sombre ; elle avance loin vers la caméra (le bas du cadre se perd dans le noir) */}
          <mesh position={[0, -0.35, 14]} material={[m.chant, m.chant, m.tapis, m.chant, m.chant, m.chant]} receiveShadow>
            <boxGeometry args={[28, 0.7, 44]} />
          </mesh>
          <mesh position={[0, 0.004, 14]} rotation={[-Math.PI / 2, 0, 0]} material={m.penombre} renderOrder={1}>
            <planeGeometry args={[28, 44]} />
          </mesh>
        </>
      ) : null}
      {studio && accessoires ? (
        <>
          {/* bécher d'eau (d'où viennent les quelques gouttes) */}
          <mesh position={[3.1, 0.8, 13.2]} material={m.eau}>
            <boxGeometry args={[1.5, 1.6, 1.5]} />
          </mesh>
          <mesh position={[3.1, 1.3, 13.2]} material={m.verre} renderOrder={2}>
            <boxGeometry args={[1.9, 2.6, 1.9]} />
          </mesh>
          {/* règle graduée */}
          <Joint at={[-1.2, 0, 16.4]} rot={[0, 9, 0]}>
            <Box size={[9, 0.12, 0.9]} at={[0, 0.06, 0]} color="#e6c355" />
            {Array.from({ length: 17 }, (_, j) => (
              <Box key={j} size={[0.06, 0.02, j % 4 === 0 ? 0.5 : 0.28]} at={[-4 + j * 0.5, 0.13, -0.45 + (j % 4 === 0 ? 0.25 : 0.14)]} color="#3a2c12" />
            ))}
          </Joint>
        </>
      ) : null}

      {/* ——— le bac émaillé : quatre bords, une cloison entre les couloirs, un fond ——— */}
      <Box size={[12.9, Y_BORD, 0.4]} at={[0, Y_BORD / 2, 3.55]} color={EMAIL} />
      <Box size={[12.9, Y_BORD, 0.4]} at={[0, Y_BORD / 2, -3.55]} color={EMAIL} />
      <Box size={[0.45, Y_BORD, 6.7]} at={[-6.225, Y_BORD / 2, 0]} color={EMAIL} />
      <Box size={[0.45, Y_BORD, 6.7]} at={[6.225, Y_BORD / 2, 0]} color={EMAIL} />
      <Box size={[12, Y_BORD - 0.08, 0.6]} at={[0, (Y_BORD - 0.08) / 2, 0]} color={EMAIL_OMBRE} />
      <Box size={[12.4, 0.1, 7]} at={[0, 0.05, 0]} color={EMAIL_OMBRE} />
      {/* graduations sur le bord avant (une par unité, plus longue tous les 4) */}
      {Array.from({ length: 13 }, (_, j) => (
        <Box key={j} size={[0.07, 0.02, j % 4 === 0 ? 0.3 : 0.16]} at={[X0 + j, Y_BORD + 0.01, 3.55 + (j % 4 === 0 ? 0 : 0.07)]} color="#27314d" />
      ))}
      {/* pastilles de couleur au bout gauche : orange = sec, bleu = humide */}
      <Box size={[0.28, 0.03, 1.5]} at={[-6.225, Y_BORD + 0.015, COULOIRS.sec.z]} color="#ff9a3c" />
      <Box size={[0.28, 0.03, 1.5]} at={[-6.225, Y_BORD + 0.015, COULOIRS.humide.z]} color="#3f9bff" />

      {/* ——— sable ——— */}
      <VoxelWorld grid={grilleSec()} position={[X0, 0, COULOIRS.sec.z - 1.5]} />
      {cellules}

      {/* ——— couloir sec : sillons, traîneau, bourrelet ——— */}
      {sillon(xs, COULOIRS.sec.z, m.sillonSec, 0.26, 's')}
      {traineauSec ? (
        <group position={[xs, Y_SABLE, COULOIRS.sec.z]}>
          <MiniTraineau cabre={3.5 * b} bout={boutSec} cube={m.miniBloc} />
        </group>
      ) : null}
      {b > 0
        ? TAS.map(([dx, etage, dz, t], j) => {
            // les cubes naissent un par un (un petit bond à la naissance), le rang du bas d'abord
            const n = clamp(b * (TAS.length + 2) - j, 0, 1);
            if (n <= 0) return null;
            const s = t * (0.35 + 0.65 * n) * (1 + 0.22 * Math.sin(n * Math.PI));
            return (
              <mesh
                key={j}
                geometry={m.grain}
                material={mat}
                position={[xs + NEZ - 0.1 + dx * ECH, Y_SABLE - 0.06 + etage * 0.32 * n, COULOIRS.sec.z + dz * ECH]}
                rotation={[0, hash2(j, 7, 91) * 1.5, 0]}
                scale={s}
                castShadow
                receiveShadow
              />
            );
          })
        : null}

      {/* ——— couloir humide : sillons fins, traîneau, gouttes ——— */}
      {sillon(xh, COULOIRS.humide.z, m.sillonHumide, 0.14, 'h')}
      {traineauHumide ? (
        <group position={[xh, Y_SABLE, COULOIRS.humide.z]}>
          <MiniTraineau cabre={0} bout={boutHumide} cube={m.miniBloc} />
        </group>
      ) : null}
      {gouttesVues}
    </group>
  );
};

// ——— Repères ———
/** Centre (au sol, sur le sable) du mini-traîneau d'un couloir pour une position u (0 → 1). */
function positionTraineau(couloir: Couloir, u: number): V3 {
  return [xTraineau(u), Y_SABLE, COULOIRS[couloir].z];
}
/** Point d'attache de la corde (collier de la traverse avant) pour une position u (0 → 1) : la lune de Mondo tire de là. */
function attacheCorde(couloir: Couloir, u: number): V3 {
  return [xTraineau(u) + COLLIER, Y_SABLE + 0.3 * ECH, COULOIRS[couloir].z];
}

export const REPERES_LABO = {
  /** dessus de la table (y = 0) et son emprise (elle avance vers la caméra jusqu'à z = 36) */
  table: { y: 0, x0: -14, x1: 14, z0: -8, z1: 36 },
  /** le bac : emprise hors tout, hauteur du bord, dessus du sable */
  bac: { x0: -6.45, x1: 6.45, z0: -3.75, z1: 3.75, yBord: Y_BORD, ySable: Y_SABLE },
  /** les deux couloirs (12 × 3 cubes de sable) : z du milieu ; le sec est au FOND, l'humide DEVANT */
  couloirs: { sec: { z: COULOIRS.sec.z, x0: X0, x1: X1 }, humide: { z: COULOIRS.humide.z, x0: X0, x1: X1 } },
  /** course du CENTRE d'un traîneau : x à u = 0 et à u = 1 ; le traîneau mesure 3,9 de long (nez compris), 1,6 de large, bloc de 1,5 */
  course: { depart: X_DEPART, bout: X_BOUT, longueur: NEZ + ARRIERE, nez: NEZ, arriere: ARRIERE },
  positionTraineau,
  attacheCorde,
  /** dessus du mini-bloc (pour une étiquette ou un regard), pour une position u */
  dessusBloc: (couloir: Couloir, u: number): V3 => [xTraineau(u) - 0.05 * ECH, Y_SABLE + 1.32 * ECH, COULOIRS[couloir].z],
  /** point d'impact des gouttes = centre de la vague ; la lune de Mondo peut « tapoter » ici */
  impact: IMPACT,
  /** hauteur d'où tombent les gouttes */
  yLacher: Y_LACHER,
  /** Mondo : centre du corps conseillé (au-dessus et en arrière du bac, sans le masquer), taille 3 (diamètre 4,5) */
  mondo: { centre: [3.2, 6.9, -3] as V3, taille: 3 },
  /** où tenir la lune pendant qu'elle tire (corde tendue à environ 40° au-dessus de l'horizontale ; au-delà de u = 0,8 la lune sort de la zone sûre de droite), pour un traîneau à la position u */
  lune: (couloir: Couloir, u: number): V3 => {
    const a = attacheCorde(couloir, u);
    return [a[0] + 2.6, a[1] + 2.3, a[2]];
  },
  cameras: {
    /** le bac entier (70 % de la largeur, y ≈ 830-1130 à l'écran), Mondo au-dessus */
    large: { pos: [0, 30, 52], target: [0.3, 1.6, 0], fov: 30 } as Cam,
    /** à peine plus près, sur le couloir sec (au fond) */
    sec: { pos: [-1.0, 29, 50], target: [-0.4, 1.4, -0.6], fov: 30 } as Cam,
    /** après le glissement : sur le couloir humide (devant) */
    humide: { pos: [1.2, 27.5, 50.5], target: [0.8, 1.6, 0.5], fov: 30 } as Cam,
  },
  /** ombres du Stage : zone fine centrée sur le bac */
  ombres: { shadowSize: 15, shadowCenter: [0, 1, 0] as V3 },
};
