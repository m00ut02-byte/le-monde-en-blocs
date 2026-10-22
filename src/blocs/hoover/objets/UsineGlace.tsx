import React from 'react';
import type { Cam, V3 } from '../../kit/camera';
import { B, Grid, melangePlateau, nuanceDesert, tintDesert } from '../../kit/voxel';
import { VoxelWorld } from '../../kit/World';
import { DESERT_JOUR, soleil } from '../../kit/saisons';
import type { Look } from '../../kit/Stage';
import { hash2 } from '../../kit/noise';
import { BlocC, BlocT, G, cubeUnite, mat, rad, versMonde } from '../../pont/objets/outils';
import { cylindre, Tube } from '../../wombat/objets/outils';
import { Halo } from '../../tunnel/objets/outils';
import { Poussiere, Eclats } from '../../pyramide/objets/index';
import { clamp, lerp, texBois, texBrique, texTole, VapeurFroide } from './glace/outils';
import { DIM_PAIN, PainGlace } from './glace/PainGlace';

// Usine à glace de S11 (vidéo 10) : bâtiment frigorifique de brique et de tôle ondulée en plein soleil du
// désert, cuves et tuyaux givrés, vapeur froide qui coule des portes, pains de glace qui sortent par une
// porte haute, dévalent une rampe, traversent un quai et tombent dans une charrette. Un bout de désert
// (sol en voxels du kit + plaine et mesas lointaines) pose la scène. Notice : notices/objets-hoover.md.

// ——— cotes (repère LOCAL de l'usine : origine au sol au centre du bâtiment, façade vers +Z) ———
const XR = 2.5; // axe de la rampe
const Z_FACADE = 4;
const Y_SEUIL = 3.0; // seuil de la porte haute = haut de la rampe
const Z_BAS_RAMPE = 10, Y_QUAI = 1.4, Z_BORD_QUAI = 12.2;
const L_RAMPE = Math.hypot(Z_BAS_RAMPE - Z_FACADE - 0.15, Y_SEUIL - Y_QUAI);
const PENTE = Math.atan2(Y_SEUIL - Y_QUAI, Z_BAS_RAMPE - Z_FACADE - 0.15); // radians
const Z_CHARRETTE = 13.5, Y_FOND_CHARRETTE = 0.55, Y_REBORD = 1.3;

/** Repères de l'usine, en coordonnées LOCALES (à passer dans `pointUsine` si l'usine est déplacée ou tournée). */
export const REPERES_USINE = {
  ySol: 0,
  /** emprise du bâtiment : x −6…6, z −4…4, murs de 6 m, faîtage à 8 m (le long de X) */
  batiment: { x0: -6, x1: 6, z0: -4, z1: 4, hauteurMurs: 6, faitage: 8 },
  /** grande porte basse ouverte (vapeur), centre du seuil */
  porte: [-2.5, 0, 4] as V3,
  /** porte haute d'où sortent les pains, centre du seuil */
  porteHaute: [XR, Y_SEUIL, 4] as V3,
  /** rampe : haut et bas (surface de glisse) */
  rampe: { haut: [XR, Y_SEUIL, Z_FACADE + 0.15] as V3, bas: [XR, Y_QUAI, Z_BAS_RAMPE] as V3, pente: (PENTE * 180) / Math.PI },
  /** quai de bois (dessus à 1,40) et charrette où tombent les pains */
  quai: { centre: [XR, Y_QUAI, 11.1] as V3, bord: [XR, Y_QUAI, Z_BORD_QUAI] as V3 },
  charrette: [XR, 0, Z_CHARRETTE] as V3,
  /** place de l'ouvrier (pieds), tourné vers +X (lacet 90) : il colle sa joue contre le pain debout `painJoue` */
  ouvrier: { pied: [0.9, 0, 8.6] as V3, lacet: 90 },
  /** centre du pain debout posé sur une caisse, à côté de la rampe */
  painJoue: [1.6, 1.0, 8.6] as V3,
  /** point de contact de la joue (face du pain tournée vers −X) */
  joue: [1.45, 1.42, 8.6] as V3,
  /** place libre pour Mondo (calque 2D) : au-dessus du toit, à gauche */
  ciel: [-3, 11, 2] as V3,
};

/** Point local de l'usine → point du monde. */
export const pointUsine = (local: V3, position: V3 = [0, 0, 0], lacet = 0): V3 => versMonde(local, position, lacet);

/** Caméras conseillées (usine à l'origine, lacet 0). */
export const CAM_USINE: { s11: Cam; s11Fin: Cam; large: Cam; ouvrier: Cam } = {
  s11: { pos: [-7.8, 1.6, 24], target: [1.6, 4.2, 6], fov: 43 },
  s11Fin: { pos: [-6.6, 1.5, 21.5], target: [1.6, 3.9, 6.5], fov: 42 },
  large: { pos: [-14, 5, 30], target: [0, 4, 2], fov: 46 },
  ouvrier: { pos: [-1.8, 1.7, 13.5], target: [1.3, 1.45, 8.6], fov: 36, bokeh: 1.2 },
};

/** Midi du désert, soleil haut au sud-ouest (devant-gauche de la caméra conseillée), ombres franches. */
export const LOOK_USINE: Look = {
  ...DESERT_JOUR,
  sunDir: soleil(-38, 52),
  sunIntensity: 4.1,
  fogNear: 70,
  fogFar: 1300,
  exposure: 0.74,
  bloom: 0.3,
};

// ——— sol de désert en voxels (une seule instance par onglet) ———
const SOL_X0 = -36, SOL_Z0 = -40;
let solGrille: Grid | null = null;
function grilleSol(): Grid {
  if (solGrille) return solGrille;
  const g = new Grid(72, 4, 72);
  for (let z = 0; z < 72; z++)
    for (let x = 0; x < 72; x++) {
      const lx = x + SOL_X0, lz = z + SOL_Z0;
      const travail = lx >= -8 && lx <= 10 && lz >= -6 && lz <= 18;
      g.set(x, 0, z, travail && lz >= 3 ? B.piste : melangePlateau(x + 300, 0, z + 300, true, 1.3));
      if (travail || (lx >= -16 && lx <= 14 && lz >= -6)) continue; // rien devant les caméras conseillées
      // cailloux et rochers épars, talus au fond
      const k = hash2(x, z, 780);
      const fond = lz < -24 ? (lz + 24) / -16 : 0;
      if (k > 0.985 || hash2(x >> 2, z >> 2, 781) < 0.12 * fond) g.set(x, 1, z, hash2(x, z, 782) > 0.5 ? B.roche : B.eclats);
      if (fond > 0.5 && hash2(x >> 2, z >> 2, 783) < 0.08) g.set(x, 2, z, B.roche);
    }
  return (solGrille = g);
}

const MESAS: [number, number, number, number, number][] = [
  [-420, -620, 260, 70, 120], [-120, -760, 200, 95, 160], [260, -680, 300, 60, 140], [620, -560, 180, 85, 120], [-760, -420, 220, 55, 160],
];

/** Bout de désert : sol voxel 72 × 72 m autour de l'usine, plaine sans fin, mesas brumeuses à l'horizon. */
export const SolDesert: React.FC = () => (
  <>
    <VoxelWorld grid={grilleSol()} position={[SOL_X0, -1, SOL_Z0]} tint={tintDesert} nuance={nuanceDesert} />
    <mesh geometry={cubeUnite()} material={mat('#c8a072', { rugosite: 1, env: 0.2 })} position={[0, -0.6, 0]} scale={[4000, 1, 4000]} receiveShadow />
    {MESAS.map(([x, z, l, h, p], i) => (
      <group key={i}>
        <mesh geometry={cubeUnite()} material={mat('#a6603e', { rugosite: 1 })} position={[x, h / 2, z]} scale={[l, h, p]} />
        <mesh geometry={cubeUnite()} material={mat('#b8724a', { rugosite: 1 })} position={[x, h * 0.35, z + p * 0.3]} scale={[l * 1.25, h * 0.7, p * 0.6]} />
      </group>
    ))}
  </>
);

// ——— bâtiment ———
const Mur: React.FC<{ x0: number; x1: number; y0: number; y1: number; z: number; brique?: boolean; ep?: number }> = ({ x0, x1, y0, y1, z, brique, ep = 0.4 }) => {
  const l = x1 - x0, h = y1 - y0;
  return <BlocT at={[(x0 + x1) / 2, (y0 + y1) / 2, z]} size={[l, h, ep]} t={brique ? texBrique(l, h) : texTole(l, h)} />;
};
const MurX: React.FC<{ z0: number; z1: number; y0: number; y1: number; x: number; brique?: boolean }> = ({ z0, z1, y0, y1, x, brique }) => {
  const l = z1 - z0, h = y1 - y0;
  return (
    <G at={[x, (y0 + y1) / 2, (z0 + z1) / 2]} rot={[0, 90, 0]}>
      <BlocT at={[0, 0, 0]} size={[l, h, 0.4]} t={brique ? texBrique(l, h) : texTole(l, h)} />
    </G>
  );
};

const GIVRE = '#e6eff3';
const Batiment: React.FC = () => {
  const toit = texTole(13, 5.3, '#9aa0a2', 0.9);
  const pignons: React.ReactNode[] = [];
  for (const x of [-6, 6])
    for (let k = 0; k < 4; k++) {
      const demi = 4.2 * (1 - (k + 0.5) / 4);
      pignons.push(<MurX key={`${x}/${k}`} x={x} z0={-demi} z1={demi} y0={6 + k * 0.5} y1={6.5 + k * 0.5} />);
    }
  return (
    <>
      {/* façade (z = 4) : brique jusqu'à 3 m, tôle au-dessus, porte basse x −3,9…−1,1, porte haute x 1,7…3,3 */}
      <Mur x0={-6} x1={-3.9} y0={0} y1={3} z={3.8} brique />
      <Mur x0={-1.1} x1={6} y0={0} y1={3} z={3.8} brique />
      <Mur x0={-6} x1={1.7} y0={3} y1={6} z={3.85} />
      <Mur x0={3.3} x1={6} y0={3} y1={6} z={3.85} />
      <Mur x0={1.7} x1={3.3} y0={4.6} y1={6} z={3.85} />
      <BlocC at={[-2.5, 3.08, 4.05]} size={[3.4, 0.2, 0.25]} c="#4a4440" metal={0.5} rugosite={0.5} />
      {/* porte coulissante ouverte, sur son rail */}
      <BlocC at={[-4.9, 3.2, 4.3]} size={[3.4, 0.12, 0.12]} c="#3c3632" metal={0.6} rugosite={0.4} />
      <BlocT at={[-5.25, 1.55, 4.28]} size={[2.9, 3.0, 0.12]} t={texTole(2.9, 3, '#8f9a98', 1)} />
      {/* auvent de la porte haute */}
      <BlocT at={[XR, 4.85, 4.45]} size={[2.3, 0.1, 1.1]} t={texTole(2.3, 1.1)} rot={[12, 0, 0]} />
      {/* autres murs */}
      <Mur x0={-6} x1={6} y0={0} y1={3} z={-3.8} brique />
      <Mur x0={-6} x1={6} y0={3} y1={6} z={-3.85} />
      <MurX x={-5.8} z0={-4} z1={4} y0={0} y1={3} brique />
      <MurX x={5.8} z0={-4} z1={4} y0={0} y1={3} brique />
      <MurX x={-5.85} z0={-4} z1={4} y0={3} y1={6} />
      <MurX x={5.85} z0={-4} z1={4} y0={3} y1={6} />
      {pignons}
      {/* intérieur sombre et froid derrière les portes */}
      <BlocC at={[0, 0.02, 0]} size={[11.4, 0.04, 7.4]} c="#3a4650" />
      <BlocC at={[-2.5, 1.6, 1.4]} size={[3.4, 3.2, 0.2]} c="#2a5a78" lueur={0.35} />
      <BlocC at={[XR, 3.85, 2.6]} size={[1.8, 1.8, 0.2]} c="#2a5a78" lueur={0.3} />
      <BlocC at={[XR, Y_SEUIL - 0.08, 3.2]} size={[1.7, 0.16, 1.6]} c="#5d6a70" metal={0.4} />
      {/* toit à deux pans, faîtage le long de X, débord de 0,5 */}
      <BlocT at={[0, 7.0, 2.3]} size={[13, 0.14, 5.3]} t={toit} rot={[23.5, 0, 0]} />
      <BlocT at={[0, 7.0, -2.3]} size={[13, 0.14, 5.3]} t={toit} rot={[-23.5, 0, 0]} />
      <BlocC at={[0, 8.08, 0]} size={[13.1, 0.16, 0.5]} c="#7d8486" metal={0.4} rugosite={0.5} />
      {[-4, 0, 4].map((x) => (
        <group key={x}>
          <BlocT at={[x, 8.45, 0]} size={[0.9, 0.7, 0.9]} t={texTole(0.9, 0.7, '#a7adae')} />
          <BlocC at={[x, 8.88, 0]} size={[1.25, 0.16, 1.25]} c="#868d90" metal={0.4} rugosite={0.5} />
        </group>
      ))}
      {/* tuyau givré qui court le long de la façade puis descend vers le condenseur */}
      <Tube a={[-6.3, 5.45, 4.3]} b={[6.35, 5.45, 4.3]} rayon={0.16} m={mat(GIVRE, { rugosite: 0.9, lueur: 0.08 })} pans={8} />
      <Tube a={[6.35, 5.45, 4.3]} b={[6.35, 1.6, 4.3]} rayon={0.16} m={mat(GIVRE, { rugosite: 0.9, lueur: 0.08 })} pans={8} />
      <Tube a={[6.35, 1.6, 4.3]} b={[8.2, 1.6, 2.6]} rayon={0.16} m={mat(GIVRE, { rugosite: 0.9, lueur: 0.08 })} pans={8} />
      {[-5, -2.5, 0, 2.5, 5].map((x) => <BlocC key={x} at={[x, 5.45, 4.12]} size={[0.12, 0.12, 0.35]} c="#3c3632" />)}
      {[-4.2, -1.6, 1.0, 3.8].map((x) => <BlocC key={`g${x}`} at={[x, 5.45, 4.3]} size={[0.42, 0.42, 0.42]} c="#f4f9fb" lueur={0.12} />)}
    </>
  );
};

// cuves verticales (à gauche) et condenseur couché (à droite)
const Cuves: React.FC = () => {
  const acier = mat('#b4babb', { metal: 0.55, rugosite: 0.45, env: 0.6 });
  const cercle = mat('#6f7577', { metal: 0.5, rugosite: 0.5 });
  const givre = mat(GIVRE, { rugosite: 0.9, lueur: 0.08 });
  const beton = mat('#bdb3a2', { rugosite: 1 });
  const cuves: [number, number][] = [[-8.7, -1.6], [-8.7, 1.7]];
  return (
    <>
      {cuves.map(([x, z], i) => (
        <group key={i}>
          <mesh geometry={cubeUnite()} material={beton} position={[x, 0.2, z]} scale={[3.0, 0.4, 3.0]} castShadow receiveShadow />
          <mesh geometry={cylindre(10)} material={acier} position={[x, 3.6, z]} scale={[1.3, 6.4, 1.3]} castShadow receiveShadow />
          {[1.2, 2.9, 4.6, 6.2].map((y) => <mesh key={y} geometry={cylindre(10)} material={cercle} position={[x, y, z]} scale={[1.36, 0.14, 1.36]} castShadow />)}
          <mesh geometry={cylindre(10)} material={cercle} position={[x, 7.0, z]} scale={[0.9, 0.4, 0.9]} castShadow />
          <Tube a={[x, 7.1, z]} b={[x, 7.6, z]} rayon={0.14} m={givre} pans={6} />
          <Tube a={[x, 7.6, z]} b={[-6.0, 5.2, z * 0.6]} rayon={0.14} m={givre} pans={6} />
          {/* givre au pied */}
          <mesh geometry={cylindre(10)} material={givre} position={[x, 0.65, z]} scale={[1.34, 0.5, 1.34]} />
        </group>
      ))}
      {/* condenseur : gros cylindre couché sur deux berceaux, échelle */}
      <G at={[8.4, 1.7, 0.6]} rot={[90, 0, 0]}>
        <mesh geometry={cylindre(10)} material={acier} scale={[0.95, 4.6, 0.95]} castShadow receiveShadow />
        {[-1.8, 0, 1.8].map((y) => <mesh key={y} geometry={cylindre(10)} material={cercle} position={[0, y, 0]} scale={[1.0, 0.12, 1.0]} castShadow />)}
      </G>
      {[-1, 2.2].map((z) => <BlocC key={z} at={[8.4, 0.45, z]} size={[1.7, 0.9, 0.4]} c="#7a6e62" />)}
      <Tube a={[8.4, 2.6, -1.4]} b={[8.4, 6.8, -1.4]} rayon={0.12} m={acier} pans={6} />
      <Tube a={[8.4, 6.8, -1.4]} b={[6.2, 6.8, -1.4]} rayon={0.12} m={acier} pans={6} />
    </>
  );
};

// ——— rampe, quai, charrette ———
const yRampe = (z: number) => Y_SEUIL - ((z - Z_FACADE - 0.15) / (Z_BAS_RAMPE - Z_FACADE - 0.15)) * (Y_SEUIL - Y_QUAI);
const Rampe: React.FC = () => {
  const bois = '#8c7558', poteau = '#7a6448';
  const legs: React.ReactNode[] = [];
  for (const z of [5.2, 7.4, 9.6]) for (const s of [-1, 1]) {
    const h = yRampe(z) - 0.12;
    legs.push(<BlocC key={`${z}/${s}`} at={[XR + s * 0.42, h / 2, z]} size={[0.14, h, 0.14]} c={poteau} />);
  }
  for (const z of [10.2, 12.0]) for (const s of [-1, 1]) legs.push(<BlocC key={`q${z}/${s}`} at={[XR + s * 0.42, (Y_QUAI - 0.12) / 2, z]} size={[0.14, Y_QUAI - 0.12, 0.14]} c={poteau} />);
  return (
    <>
      <G at={[XR, Y_SEUIL, Z_FACADE + 0.15]} rot={[(PENTE * 180) / Math.PI, 0, 0]}>
        <BlocT at={[0, -0.05, L_RAMPE / 2]} size={[0.9, 0.1, L_RAMPE + 0.1]} t={texTole(0.9, L_RAMPE, '#b8bebe', 0.3)} />
        {[-1, 1].map((s) => <BlocT key={s} at={[s * 0.5, 0.06, L_RAMPE / 2]} size={[0.1, 0.32, L_RAMPE]} t={texBois(L_RAMPE, 0.32, bois)} />)}
        <BlocC at={[0, -0.18, L_RAMPE / 2]} size={[0.7, 0.16, L_RAMPE]} c="#6c5a44" />
      </G>
      {/* quai : plateau de 0,9 × 2,2 à 1,40, bordé de planches */}
      <BlocT at={[XR, Y_QUAI - 0.05, 11.1]} size={[0.9, 0.1, 2.2]} t={texTole(0.9, 2.2, '#b8bebe', 0.3)} />
      {[-1, 1].map((s) => <BlocT key={s} at={[XR + s * 0.5, Y_QUAI + 0.06, 11.1]} size={[0.1, 0.32, 2.2]} t={texBois(2.2, 0.32, bois)} />)}
      <BlocC at={[XR, Y_QUAI - 0.18, 11.1]} size={[0.8, 0.16, 2.2]} c="#6c5a44" />
      {legs}
    </>
  );
};

const Charrette: React.FC<{ f: number }> = ({ f }) => {
  const z0 = Z_CHARRETTE, bois = '#8a7254';
  const roue = mat('#5e4c38', { rugosite: 0.9 });
  const tas: V3[] = [[XR - 0.55, 0.69, z0 - 0.5], [XR + 0.1, 0.69, z0 - 0.45], [XR - 0.3, 0.69, z0 + 0.6], [XR + 0.55, 0.69, z0 + 0.55], [XR - 0.2, 0.97, z0 + 0.1], [XR + 0.45, 0.97, z0 - 0.15]];
  return (
    <>
      <BlocT at={[XR, Y_FOND_CHARRETTE - 0.08, z0]} size={[2.3, 0.16, 2.5]} t={texBois(2.3, 2.5, bois)} />
      {[-1, 1].map((s) => <BlocT key={`l${s}`} at={[XR + s * 1.1, (Y_FOND_CHARRETTE + Y_REBORD) / 2, z0]} size={[0.1, Y_REBORD - Y_FOND_CHARRETTE, 2.5]} t={texBois(2.5, 0.75, bois)} />)}
      {[-1, 1].map((s) => (
        <G key={`b${s}`} at={[XR, (Y_FOND_CHARRETTE + Y_REBORD) / 2, z0 + s * 1.2]} rot={[0, 90, 0]}>
          <BlocT at={[0, 0, 0]} size={[0.1, Y_REBORD - Y_FOND_CHARRETTE, 2.3]} t={texBois(2.3, 0.75, bois)} />
        </G>
      ))}
      {[-1, 1].map((sx) => [-1, 1].map((sz) => (
        <group key={`${sx}/${sz}`}>
          <mesh geometry={cylindre(8)} material={roue} position={[XR + sx * 1.25, 0.5, z0 + sz * 0.75]} rotation={[0, 0, Math.PI / 2]} scale={[0.5, 0.14, 0.5]} castShadow receiveShadow />
          <BlocC at={[XR + sx * 1.33, 0.5, z0 + sz * 0.75]} size={[0.06, 0.16, 0.16]} c="#3a3330" metal={0.5} />
        </group>
      )))}
      {/* timon */}
      {[-1, 1].map((s) => <Tube key={`t${s}`} a={[XR + s * 0.35, 0.5, z0 + 1.25]} b={[XR + s * 0.25, 0.12, z0 + 3.0]} rayon={0.06} m={mat('#6a573f')} pans={6} />)}
      {tas.map((p, i) => <PainGlace key={i} f={f} position={p} rotation={[0, (i % 2) * 6 - 3, 0]} fume={0} graine={i + 20} lueur={0.8} />)}
      <VapeurFroide f={f + 40} origine={[XR, 1.15, z0]} etendue={[0.9, 0.05, 1.0]} vitesse={[0, -0.05, 0.25]} n={9} vie={70} taille={[0.2, 0.9]} sol={0} opacite={0.32} graine={5} />
    </>
  );
};

// ——— trajectoire d'un pain : porte haute → rampe → quai → chute dans la charrette ———
const POUSSE = 0.5, V0 = 1.5, ACC = 1.6, V_BORD = 1.6;
const T_RAMPE = (-V0 + Math.sqrt(V0 * V0 + 2 * ACC * L_RAMPE)) / ACC;
const V_BAS = V0 + ACC * T_RAMPE;
const L_QUAI = Z_BORD_QUAI - Z_BAS_RAMPE;
const DEC = (V_BAS * V_BAS - V_BORD * V_BORD) / (2 * L_QUAI);
const T_QUAI = (V_BAS - V_BORD) / DEC;
const Y_CHUTE = 1.0, DY_CHUTE = Y_QUAI + DIM_PAIN[1] / 2 - Y_CHUTE;
const T_CHUTE = Math.sqrt((2 * DY_CHUTE) / 9.8);
/** Durée (s) entre la sortie de la porte et l'arrivée dans la charrette. */
export const DUREE_PAIN = POUSSE + T_RAMPE + T_QUAI + T_CHUTE;

type EtatPain = { p: V3; rx: number; hauteur: number; visible: boolean };
function etatPain(t: number): EtatPain {
  const hy = DIM_PAIN[1] / 2;
  if (t < POUSSE) {
    // il sort de la porte haute, poussé (de z = 3,4 à 4,15), et bascule au bord
    const z = lerp(3.15, Z_FACADE + 0.15, t / POUSSE);
    const b = clamp((t / POUSSE - 0.7) / 0.3);
    return { p: [XR, Y_SEUIL + hy - b * 0.08, z], rx: (b * b * PENTE * 180) / Math.PI, hauteur: 1, visible: true };
  }
  const tr = t - POUSSE;
  if (tr < T_RAMPE) {
    const s = V0 * tr + 0.5 * ACC * tr * tr;
    const z = Z_FACADE + 0.15 + s * Math.cos(PENTE), y = Y_SEUIL - s * Math.sin(PENTE);
    const fin = clamp((s - (L_RAMPE - 0.5)) / 0.5);
    const cahot = Math.sin(tr * 31) * 0.6 * (1 - fin);
    return { p: [XR, y + hy / Math.cos(PENTE), z], rx: ((1 - fin * fin) * PENTE * 180) / Math.PI + cahot, hauteur: 1, visible: true };
  }
  const tq = tr - T_RAMPE;
  if (tq < T_QUAI) {
    const s = V_BAS * tq - 0.5 * DEC * tq * tq;
    const choc = Math.max(0, 1 - tq / 0.25);
    return { p: [XR, Y_QUAI + hy, Z_BAS_RAMPE + s], rx: 0, hauteur: 1 - 0.1 * choc * Math.sin(Math.PI * Math.min(1, tq / 0.12)), visible: true };
  }
  const tc = tq - T_QUAI;
  if (tc < T_CHUTE) {
    return { p: [XR, Y_QUAI + hy - 4.9 * tc * tc, Z_BORD_QUAI + V_BORD * tc], rx: 28 * (tc / T_CHUTE), hauteur: 1, visible: true };
  }
  // dans la charrette : écrasé, puis il se tasse dans le tas (caché par les ridelles)
  const ta = tc - T_CHUTE;
  if (ta > 1.2) return { p: [0, 0, 0], rx: 0, hauteur: 1, visible: false };
  const ecrase = ta < 0.2 ? 1 - 0.15 * Math.sin((Math.PI * ta) / 0.2) : 1;
  return { p: [XR, Y_CHUTE - 0.3 * clamp(ta / 0.45), Z_BORD_QUAI + V_BORD * T_CHUTE + 0.12 * clamp(ta / 0.3)], rx: 28 * (1 - clamp(ta / 0.25)), hauteur: ecrase, visible: true };
}

/** Période entre deux pains (images) pour un `debit` donné (1 → 30 images, 0,2 → 72 images). */
export const periodePains = (debit: number) => Math.round(lerp(82, 30, clamp(debit)));

/** Images où un pain tombe dans la charrette, entre f0 et f1 (pour caler un son « tchac »). */
export function chutesPains(f0: number, f1: number, debit = 1): number[] {
  if (debit <= 0) return [];
  const P = periodePains(debit), d = Math.round(DUREE_PAIN * 30), r: number[] = [];
  for (let k = Math.floor((f0 - d) / P) - 1; k * P + d <= f1; k++) if (k * P + d >= f0) r.push(k * P + d);
  return r;
}

const Pains: React.FC<{ f: number; debit: number }> = ({ f, debit }) => {
  if (debit <= 0) return null;
  const P = periodePains(debit);
  const vie = DUREE_PAIN + 1.3;
  const out: React.ReactNode[] = [];
  const chutes: number[] = [];
  for (let k = Math.floor(f / P); k * P > f - vie * 30 - P; k--) {
    const age = (f - k * P) / 30;
    if (age < 0) continue;
    const e = etatPain(age);
    if (age >= DUREE_PAIN - 0.01) chutes.push(k * P + Math.round(DUREE_PAIN * 30));
    if (!e.visible) continue;
    out.push(<PainGlace key={k} f={f} position={e.p} rotation={[e.rx, ((hash2(k, 1, 790) - 0.5) * 6), 0]} hauteur={e.hauteur} fume={0.6} gouttes={false} graine={k} sol={0} />);
  }
  const zc = Z_BORD_QUAI + V_BORD * T_CHUTE;
  return (
    <>
      {out}
      {chutes.length ? (
        <>
          <Poussiere f={f} origine={[XR, Y_REBORD - 0.1, zc]} depart={chutes} quantite={16} couleur={['#f2faff', '#dff2fb', '#ffffff']} taille={1.4} force={0.8} vie={24} sol={0} />
          <Eclats f={f} origine={[XR, Y_CHUTE + 0.1, zc]} depart={chutes} quantite={5} couleur={['#bfe8fa', '#e8f8ff', '#9fd8f2']} taille={0.8} sol={Y_CHUTE - 0.1} />
        </>
      ) : null}
    </>
  );
};

export type PropsUsineGlace = {
  /** image courante (pains, vapeur) : passer l'image GLOBALE pour éviter les sauts d'un plan à l'autre */
  f: number;
  /** 0…1 : cadence des pains (1 = un pain par seconde, 0 = aucun) ; défaut 1 */
  debit?: number;
  /** 0…1 : force de la vapeur froide qui coule des portes ; défaut 1 */
  vapeur?: number;
  /** position du coin de référence (sol au centre du bâtiment) */
  position?: V3;
  /** orientation en degrés autour de Y (0 = façade vers +Z) */
  lacet?: number;
  /** le bout de désert (sol voxel, plaine, mesas) ; défaut true */
  sol?: boolean;
  /** le pain debout sur sa caisse à côté de la rampe (pour l'ouvrier) ; défaut true */
  painJoue?: boolean;
  /** halos de froid aux portes ; défaut true */
  halos?: boolean;
};

/** Usine à glace en plein désert (S11). Voir REPERES_USINE, CAM_USINE, LOOK_USINE. */
export const UsineGlace: React.FC<PropsUsineGlace> = ({ f, debit = 1, vapeur = 1, position = [0, 0, 0], lacet = 0, sol = true, painJoue = true, halos = true }) => {
  const R = REPERES_USINE;
  return (
    <group position={position} rotation={[0, rad(lacet), 0]}>
      {sol ? <SolDesert /> : null}
      <Batiment />
      <Cuves />
      <Rampe />
      <Charrette f={f} />
      {/* pains en réserve, visibles par la grande porte */}
      {[[-3.3, 0.14, 2.6], [-2.6, 0.14, 2.7], [-1.9, 0.14, 2.6], [-3.0, 0.42, 2.6], [-2.2, 0.42, 2.65], [-2.6, 0.7, 2.6]].map((p, i) => (
        <PainGlace key={i} f={f} position={p as V3} rotation={[0, 90, 0]} fume={0} graine={40 + i} lueur={1} />
      ))}
      {painJoue ? (
        <>
          <BlocT at={[R.painJoue[0], 0.07, R.painJoue[2]]} size={[0.8, 0.14, 0.8]} t={texBois(0.8, 0.8, '#9a8466')} />
          <BlocT at={[R.painJoue[0], 0.3, R.painJoue[2]]} size={[0.6, 0.32, 0.6]} t={texBois(0.6, 0.32, '#8a7254')} />
          <PainGlace f={f} position={R.painJoue} rotation={[0, 90, 0]} debout gouttes sol={0} graine={3} fume={1} />
        </>
      ) : null}
      <Pains f={f} debit={debit} />
      {vapeur > 0 ? (
        <>
          <VapeurFroide f={f} origine={[-2.5, 0.9, 4.2]} etendue={[1.3, 0.8, 0.15]} vitesse={[0, -0.15, 1.1]} n={44} vie={95} taille={[0.2, 0.95]} sol={0} debit={vapeur} opacite={0.36} graine={1} />
          <VapeurFroide f={f + 17} origine={[XR, 3.4, 4.2]} etendue={[0.7, 0.3, 0.1]} vitesse={[0, -0.5, 0.7]} n={18} vie={60} taille={[0.12, 0.6]} sol={0} debit={vapeur} opacite={0.34} graine={2} />
        </>
      ) : null}
      {halos ? (
        <>
          <Halo at={[-2.5, 1.5, 3.4]} taille={6} couleur="#7fd0ff" opacite={0.35} />
          <Halo at={[XR, 3.8, 3.4]} taille={3.2} couleur="#7fd0ff" opacite={0.3} />
        </>
      ) : null}
    </group>
  );
};

