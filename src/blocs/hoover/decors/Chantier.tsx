import React from 'react';
import * as THREE from 'three';
import type { Cam, V3 } from '../../kit/camera';
import type { Look } from '../../kit/Stage';
import { DESERT_JOUR, soleil } from '../../kit/saisons';
import { VoxelWorld } from '../../kit/World';
import { hash2 } from '../../kit/noise';
import { E } from '../../../anim/motion';
import { Boite, clamp, construireBoites, cube, LotBoites, matBois, memo } from '../../parachute/decors/interieurs/outils';
import { matBetonFrais, matBetonSec, texLueur } from './chantier/beton';
import { FALAISE, POSE_FALAISE, grilleFalaise, nuanceFalaise, tintFalaise } from './chantier/falaise';
import { VapeurFine } from './chantier/vapeur';

// Le dessus du barrage en construction, à l'échelle humaine (S06, S09, S15) — vidéo 10.
// Des colonnes de 15 × 15 m à hauteurs décalées (multiples de 1,50 m), joints sombres entre elles ; la colonne en cours
// (centrée sur l'origine, dessus à y = 0) est entourée d'un coffrage de planches de 1,50 m ; dedans, les tuyaux d'un
// pouce posés en serpentin, puis la couche fraîche qui monte (`coulee`). Vapeur (`fumee`), falaises du canyon à l'est
// et à l'ouest, câble porteur et benne au-dessus.
// Usage :
//   <Stage width={1080} height={1920} cam={REPERES_CHANTIER.cameras.s09} look={LOOK_CHANTIER_CHALEUR} frame={f} {...REPERES_CHANTIER.ombres}>
//     <Chantier f={f} coulee={c} fumee={1} />
//   </Stage>

/** midi brûlant : soleil haut et blanc au sud-est, brume de chaleur ocre, ciel bleu profond */
export const LOOK_CHANTIER_CHALEUR: Look = {
  ...DESERT_JOUR,
  sunDir: soleil(38, 58),
  sunColor: '#fff2de',
  sunIntensity: 4.4,
  skyLight: '#c9d6ec',
  groundLight: '#d8b27e',
  hemiIntensity: 0.4,
  horizon: '#e6d8bc',
  zenith: '#2a68cf',
  fog: '#e8cf9e',
  fogNear: 70,
  fogFar: 720,
  brumeCiel: 0.07,
  exposure: 0.74,
  bloom: 0.3,
  vignette: 0.38,
  saturation: 0.16,
  contrast: 0.16,
};

const PAS = 15;
const DEMI = 7.45; // demi-largeur d'une colonne (joint de 0,10 entre deux colonnes)
const COUCHE = 1.5;
const IN = 7.41; // face intérieure du coffrage
const FRAIS = 7.36; // demi-largeur de la couche fraîche (décollée du coffrage : pas de faces confondues)
const H_FRAIS = 1.47; // hauteur de la couche fraîche pleine (sous le dessus des planches)

/** hauteur du dessus de la colonne (ix, iz) ; (0, 0) = colonne en cours, dessus à 0 */
const PROCHES: Record<string, number> = {
  '0:0': 0,
  '0:1': 0,
  '-1:1': -1.5,
  '1:1': 1.5,
  '-1:0': 3,
  '1:0': 1.5,
  '-1:-1': 4.5,
  '0:-1': 3,
  '1:-1': 6,
};
export const dessusColonne = (ix: number, iz: number) => {
  const k = `${ix}:${iz}`;
  if (k in PROCHES) return PROCHES[k];
  return COUCHE * (Math.floor(hash2(ix, iz, 1301) * 6) - 2);
};

const COLONNES = memo(() => {
  const sec: Boite[] = [];
  for (let ix = -6; ix <= 6; ix++)
    for (let iz = -2; iz <= 2; iz++) {
      const h = dessusColonne(ix, iz);
      const proche = Math.abs(ix) <= 2 && Math.abs(iz) <= 1;
      const n = proche ? 18 : 10;
      const g = hash2(ix, iz, 1302);
      for (let k = 0; k < n; k++) {
        const y = h - (k + 0.5) * COUCHE;
        // la levée du haut est plus récente : plus grise et plus sombre ; les autres beige clair, une nuance par levée
        const c = k === 0 ? (g > 0.5 ? '#8f8e8a' : '#99968f') : g > 0.6 ? '#b3ac9e' : g > 0.3 ? '#aca699' : '#b7b0a3';
        sec.push({ at: [ix * PAS, y, iz * PAS], size: [2 * DEMI, COUCHE, 2 * DEMI], c, grain: 'uni', ecart: 0.035, pied: 0.78 });
      }
    }
  return construireBoites(sec);
});

/** serpentin de tuyaux d'un pouce sur le dessus de la colonne en cours (12 passes le long de X) */
const SERPENTIN = memo(() => {
  const b: Boite[] = [];
  const c = '#4b5258', e = 0.07, y = e / 2 + 0.004;
  const N = 12, x0 = -6.6, x1 = 6.6, z0 = -6.6, dz = 1.2;
  for (let k = 0; k < N; k++) {
    const z = z0 + k * dz;
    b.push({ at: [0, y, z], size: [x1 - x0 + e, e, e], c, grain: 'uni', ecart: 0.02, pied: 1 });
    if (k < N - 1) {
      const x = k % 2 === 0 ? x1 : x0;
      b.push({ at: [x, y, z + dz / 2], size: [e, e, dz], c, grain: 'uni', ecart: 0.02, pied: 1 });
    }
  }
  // arrivée : colonne montante dans l'angle nord-est, coude vers l'extérieur
  b.push({ at: [x1, 1.0, z0], size: [e, 2.0, e], c, grain: 'uni', pied: 1 });
  b.push({ at: [x1 + 0.45, 2.0, z0], size: [0.9, e, e], c, grain: 'uni', pied: 1 });
  // sortie : autre bout du serpentin (dernière passe finit en x0 si N pair)
  const zf = z0 + (N - 1) * dz, xf = (N - 1) % 2 === 0 ? x1 : x0;
  b.push({ at: [xf, 1.0, zf], size: [e, 2.0, e], c, grain: 'uni', pied: 1 });
  b.push({ at: [xf, 2.0, zf - 0.45], size: [e, e, 0.9], c, grain: 'uni', pied: 1 });
  return construireBoites(b);
});

/** côtés du coffrage dont le voisin est assez bas pour qu'on y voie les montants (N, S, E, O) */
const COTES_COFFRAGE: { n: V3; long: 0 | 2; voisin: [number, number] }[] = [
  { n: [0, 0, -1], long: 0, voisin: [0, -1] },
  { n: [0, 0, 1], long: 0, voisin: [0, 1] },
  { n: [1, 0, 0], long: 2, voisin: [1, 0] },
  { n: [-1, 0, 0], long: 2, voisin: [-1, 0] },
];
/** x des montants extérieurs (tous les 1,50 m) : laisser libre le passage de S15 (x ≈ 1,25 côté sud) */
const MONTANTS = [-7, -5.5, -4, -2.5, -1, 0.5, 2, 3.5, 5, 6.5];

const COFFRAGE = memo(() => {
  const b: Boite[] = [];
  const bois = ['#9c7a55', '#8e6e4b', '#a6835c', '#876848', '#97764f'];
  COTES_COFFRAGE.forEach(({ n, long, voisin }, s) => {
    const ax = long; // axe le long du côté
    const L = ax === 0 ? 2 * IN + 0.16 : 2 * IN - 0.16;
    for (let k = 0; k < 5; k++) {
      const at: V3 = [0, 0.15 + k * 0.3, 0];
      const size: V3 = [0, 0.29, 0];
      at[ax] = 0;
      at[2 - ax] = n[2 - ax] * (IN + 0.04);
      size[ax] = L;
      size[2 - ax] = 0.08;
      b.push({ at, size, c: bois[(k + s) % 5], grain: 'bois', fil: ax as 0 | 2, ecart: 0.06, pied: 0.92 });
    }
    // lisse du haut
    const at: V3 = [0, 1.525, 0], size: V3 = [0, 0.05, 0];
    at[2 - ax] = n[2 - ax] * (IN + 0.05);
    size[ax] = L;
    size[2 - ax] = 0.16;
    b.push({ at, size, c: '#8f6a40', grain: 'bois', fil: ax as 0 | 2 });
    // montants dans le joint, si le voisin est plus bas que le haut du coffrage
    if (dessusColonne(voisin[0], voisin[1]) < 1.4)
      for (const u of MONTANTS) {
        const a: V3 = [0, 0.78, 0], sz: V3 = [0, 1.62, 0];
        a[ax] = u;
        a[2 - ax] = n[2 - ax] * 7.5;
        sz[ax] = 0.14;
        sz[2 - ax] = 0.08;
        b.push({ at: a, size: sz, c: '#7d5a35', grain: 'bois', fil: 1 });
      }
  });
  return construireBoites(b);
});

/** la couche fraîche (boîte unité de 0 à 1 en y, mise à l'échelle) */
const FRAICHE = memo(() => construireBoites([{ at: [0, 0.5, 0], size: [2 * FRAIS, 1, 2 * FRAIS], c: '#ffffff', grain: 'uni', ecart: 0, pied: 1 }]));
/** tas de béton déversé par la benne, qui s'étale à mesure que la couche monte */
const TAS = memo(() =>
  construireBoites([
    { at: [-2.6, 0.25, -1.8], size: [3.2, 0.5, 2.6], c: '#ffffff', grain: 'uni', ecart: 0.04, pied: 1 },
    { at: [-2.2, 0.55, -2.0], size: [1.8, 0.5, 1.6], c: '#ffffff', grain: 'uni', ecart: 0.04, pied: 1 },
    { at: [-0.6, 0.15, -1.2], size: [1.6, 0.3, 1.4], c: '#ffffff', grain: 'uni', ecart: 0.04, pied: 1 },
    { at: [-3.8, 0.18, -0.3], size: [1.4, 0.36, 1.5], c: '#ffffff', grain: 'uni', ecart: 0.04, pied: 1 },
    { at: [-2.9, 0.82, -1.7], size: [0.8, 0.3, 0.8], c: '#ffffff', grain: 'uni', ecart: 0.04, pied: 1 },
  ]),
);

const BENNE = memo(() =>
  construireBoites([
    { at: [0, 1.25, 0], size: [2.2, 2.0, 2.2], c: '#5d4b3b', grain: 'uni', ecart: 0.03 },
    { at: [0, 2.3, 0], size: [2.4, 0.16, 2.4], c: '#3f342a', grain: 'uni' },
    { at: [0, 0.12, 0], size: [1.2, 0.3, 1.2], c: '#3a3029', grain: 'uni' },
    { at: [0, 3.2, 0], size: [0.14, 1.9, 0.14], c: '#2e2a26', grain: 'uni' },
    { at: [0, 4.1, 0], size: [2.6, 0.16, 0.2], c: '#2e2a26', grain: 'uni' },
  ]),
);
/** accessoires sur la colonne sud (premier plan de S09) : pile de planches, botte de tuyaux, seaux, pelle */
const ACCESSOIRES = memo(() => {
  const b: Boite[] = [];
  for (let k = 0; k < 6; k++) b.push({ at: [-4.2 + (k % 2) * 0.05, 0.05 + k * 0.1, 12.2], size: [3.6, 0.09, 0.3 + 0.02 * k], c: k % 2 ? '#9c7a55' : '#8a6a47', grain: 'bois', fil: 0, rot: [0, 8 + k * 3, 0] });
  for (let k = 0; k < 7; k++) b.push({ at: [-0.6, 0.05 + (k > 3 ? 0.09 : 0), 14.2 + (k % 4) * 0.1], size: [5.2, 0.07, 0.07], c: '#4b5258', grain: 'uni', fil: 0, rot: [0, -20, 0] });
  b.push({ at: [-0.6, 0.06, 14.3], size: [0.08, 0.14, 0.6], c: '#6b4a2c', grain: 'bois', rot: [0, -20, 0] });
  b.push({ at: [-2.6, 0.06, 13.7], size: [0.08, 0.14, 0.6], c: '#6b4a2c', grain: 'bois', rot: [0, -20, 0] });
  for (const [x, z] of [[5.4, 11.6], [5.9, 12.1]]) {
    b.push({ at: [x, 0.22, z], size: [0.38, 0.44, 0.38], c: '#5a5f63', grain: 'uni' });
    b.push({ at: [x, 0.45, z], size: [0.42, 0.04, 0.42], c: '#3b3f42', grain: 'uni' });
  }
  b.push({ at: [4.6, 0.03, 13.4], size: [1.5, 0.05, 0.07], c: '#7a5634', grain: 'bois', rot: [0, 35, 0] });
  b.push({ at: [3.95, 0.04, 13.85], size: [0.32, 0.03, 0.3], c: '#4a4d50', grain: 'uni', rot: [0, 35, 0] });
  return construireBoites(b);
});
const matCable = new THREE.MeshStandardMaterial({ color: '#2b2622', roughness: 0.7, metalness: 0.4 });

const matSec = memo(() => matBetonSec());
const matFraisChaud = memo(() => Object.assign(matBetonFrais().clone(), { emissiveMap: texLueur() }));
const BoitesBeton: React.FC<{ lot: LotBoites; mat: THREE.Material; ombre?: boolean }> = ({ lot, mat, ombre = true }) =>
  lot.uni.getAttribute('position').count > 0 ? <mesh geometry={lot.uni} material={mat} castShadow={ombre} receiveShadow /> : null;
const matBoisC = memo(() => matBois());

// ——— Caméras et repères ———
const S09: Cam = { pos: [-7.5, 8.6, 20.5], target: [2.0, 0.2, 5.6], fov: 42, bokeh: 0.5 };
const S06: Cam = { pos: [0.4, 3.5, 10.2], target: [-2.3, 2.0, 3.0], fov: 40, bokeh: 1.4 };
const S15: Cam = { pos: [3.4, 3.9, 12.2], target: [1.25, 1.2, 6.2], fov: 38, bokeh: 1.2 };

/** hauteur du dessus de la couche fraîche pour `coulee` */
export const dessusCouche = (coulee: number) => H_FRAIS * clamp(coulee);

export const REPERES_CHANTIER = {
  /** dessus de la colonne en cours (sous la couche fraîche) : y = 0 */
  dessus: [0, 0, 0] as V3,
  dessusCouche,
  dessusColonne,
  /** coffrage : demi-largeur intérieure, hauteur des planches ; le béton frais occupe |x|, |z| < 7,36 */
  coffrage: { demi: IN, hauteur: 1.5, couche: COUCHE, colonne: 15 },
  /** places de 3 ouvriers (pieds) ; [1] est DANS la couche : y = dessusCouche(coulee) */
  ouvriers: {
    /** sur la colonne sud (dessus 0), contre le coffrage, face au sud */
    coffrage: { at: [2.8, 0, 8.6] as V3, yaw: -15 },
    /** dans la couche fraîche, il piétine (pieds sur le béton frais) */
    pietine: (coulee: number) => ({ at: [-2.6, dessusCouche(coulee), 3.2] as V3, yaw: 20 }),
    /** sur la colonne sud-est, une levée plus haut (dessus 1,5) */
    haut: { at: [10.2, 1.5, 10.4] as V3, yaw: -50 },
  },
  /** S06 : l'ouvrier qui saute d'une botte sur l'autre, sur le béton frais (couche pleine) */
  s06Ouvrier: { at: [-2.6, H_FRAIS, 3.2] as V3, yaw: 25 },
  /** S15 : debout DANS la couche (pieds sur l'ancienne levée, béton à la poitrine à coulee ≈ 0,5, soit 0,74 m, vérifié avec ouvrier1931 à 0,62), puis il enjambe vers le sud */
  s15: { debout: [1.25, 0, 5.9] as V3, yaw: 0, enjambe: [1.25, 0, 8.7] as V3, planche: [1.25, 1.53, 7.45] as V3, coulee: 0.5 },
  /** ligne « 1,50 M » contre la face extérieure du coffrage sud (projeter les deux bouts) */
  regle150: { bas: [4.25, 0, 7.62] as V3, haut: [4.25, 1.5, 7.62] as V3 },
  /** point de déversement de la benne (dessus du tas) */
  tas: [-2.5, 0.9, -1.8] as V3,
  cameras: { s06: S06, s09: S09, s15: S15 },
  ombres: { shadowSize: 34, shadowCenter: [0, 0, 0] as V3 },
};

export type PropsChantier = {
  /** image (vapeur, benne qui se balance) */
  f?: number;
  /** 0 → 1 : la couche fraîche monte dans le coffrage (0 : serpentin à nu ; 1 : couche pleine à 1,47) */
  coulee?: number;
  /** 0 → 1 : vapeur de chaleur au-dessus du béton frais (et des levées récentes) */
  fumee?: number;
  /** 0 → 1 : lueur orangée du béton frais (fil rouge « chaleur », S06 ; défaut 0) */
  chaleur?: number;
  /** falaises (défaut true) */
  falaises?: boolean;
  /** câble porteur et benne (défaut true) ; `benneX` = abscisse de la benne (défaut 22) */
  benne?: boolean;
  benneX?: number;
  /** coffrage et serpentin (défaut true) */
  coffrage?: boolean;
};

const CABLE = { y: 64, z: -12, fleche: 7, x0: -130, x1: 130 };
const yCable = (x: number) => CABLE.y - CABLE.fleche * (1 - Math.pow(x / CABLE.x1, 2));

export const Chantier: React.FC<PropsChantier> = ({ f = 0, coulee = 0, fumee = 0, chaleur, falaises = true, benne = true, benneX = 22, coffrage = true }) => {
  const c = clamp(coulee);
  const h = c * H_FRAIS;
  const ch = clamp(chaleur ?? 0);
  const mf = matFraisChaud();
  mf.emissive.set('#ffffff');
  mf.emissiveIntensity = ch * 2.2;
  // tas : apparaît avec les premières bennes, s'étale quand la couche se remplit
  const tas = clamp(c * 10) * (1 - E.inOut(clamp((c - 0.55) / 0.4)));
  const balance = Math.sin(f * 0.045) * 0.05 + Math.sin(f * 0.11 + 1) * 0.015;
  return (
    <group>
      <BoitesBeton lot={COLONNES()} mat={matSec()} />
      {coffrage ? (
        <>
          <BoitesBeton lot={ACCESSOIRES()} mat={matSec()} />
          <mesh geometry={ACCESSOIRES().bois} material={matBoisC()} castShadow receiveShadow />
          <BoitesBeton lot={SERPENTIN()} mat={matSec()} ombre={false} />
          <mesh geometry={COFFRAGE().bois} material={matBoisC()} castShadow receiveShadow />
        </>
      ) : null}
      {h > 0.004 ? (
        <group scale={[1, h, 1]}>
          <mesh geometry={FRAICHE().uni} material={mf} receiveShadow castShadow />
        </group>
      ) : null}
      {tas > 0.01 ? (
        <group position={[0, h - 0.02, 0]} scale={[1, tas, 1]}>
          <mesh geometry={TAS().uni} material={mf} castShadow receiveShadow />
        </group>
      ) : null}
      <VapeurFine f={f} force={fumee * (0.4 + 0.6 * clamp(c * 3))} zone={[-6.8, -6.8, 6.8, 6.8]} y={h} n={420} hauteur={2.4} taille={0.25} graine={1} />
      {falaises ? (
        <>
          <group position={POSE_FALAISE.position} scale={FALAISE.pas}>
            <VoxelWorld grid={grilleFalaise()} tint={tintFalaise} nuance={nuanceFalaise} />
          </group>
          <group scale={[-1, 1, 1]} position={[0, 0, -30]}>
            <group position={POSE_FALAISE.position} scale={FALAISE.pas}>
              <VoxelWorld grid={grilleFalaise()} tint={tintFalaise} nuance={nuanceFalaise} />
            </group>
          </group>
          {/* fond du canyon, très bas, noyé dans la brume */}
          <mesh geometry={cube()} position={[0, -95, -150]} scale={[260, 2, 500]}>
            <meshStandardMaterial color="#8a5c3c" roughness={1} />
          </mesh>
        </>
      ) : null}
      {benne ? (
        <>
          {Array.from({ length: 26 }, (_, i) => {
            const xa = CABLE.x0 + ((CABLE.x1 - CABLE.x0) * i) / 26, xb = CABLE.x0 + ((CABLE.x1 - CABLE.x0) * (i + 1)) / 26;
            const ya = yCable(xa), yb = yCable(xb);
            const l = Math.hypot(xb - xa, yb - ya);
            return (
              <mesh key={i} geometry={cube()} material={matCable} position={[(xa + xb) / 2, (ya + yb) / 2, CABLE.z]} rotation={[0, 0, Math.atan2(yb - ya, xb - xa)]} scale={[l, 0.32, 0.32]} />
            );
          })}
          <group position={[benneX, yCable(benneX), CABLE.z]} rotation={[balance * 0.4, 0, balance]}>
            <mesh geometry={cube()} material={matCable} position={[0, -11, 0]} scale={[0.14, 22, 0.14]} />
            <mesh geometry={cube()} material={matCable} position={[0, 0, 0]} scale={[1.6, 0.7, 0.7]} />
            <group position={[0, -26.2, 0]}>
              <mesh geometry={BENNE().uni} material={matSec()} castShadow receiveShadow />
            </group>
          </group>
        </>
      ) : null}
    </group>
  );
};
