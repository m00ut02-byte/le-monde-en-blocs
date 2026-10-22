import React, { useMemo } from 'react';
import { useCurrentFrame } from 'remotion';
import { cachedMeshes, worldMaterials } from '../../kit/World';
import { Box, Joint } from '../../kit/rig';
import { B } from '../../kit/voxel';
import type { Cam, V3 } from '../../kit/camera';
import type { Look } from '../../kit/Stage';
import { soleil } from '../../kit/saisons';
import { clamp, LOOK_DOREE, lerp, nuanceNature, teinteNature } from './nature/outils';
import { Montagnes } from './nature/relief';
import { anneauNuages, Nuages } from './nature/nuages';
import { ruisseauX } from './nature/terrainVallee';
import { getTerrainChalet, HUTTE, Y_CRETE_CHALET, YOFF_CHALET, zBarrage, ZONE_CHALET } from './nature/terrainChalet';
import { texBardeaux, texBoutRondin, texFenetre, texPierres, texPlanches, texPorte, texRondins, texTasBois } from './nature/texturesChalet';

// LE CHALET INONDÉ (S03) : un chalet de rondins des années 1940 au bord d'un lac, les pieds dans l'eau ;
// le barrage de castors barre le lac juste derrière lui. À poser tel quel dans un <Stage> :
//   <Stage cam={REPERES_CHALET.cameras.s03} look={REPERES_CHALET.look} {...REPERES_CHALET.ombres}><ChaletInonde niveau={n} /></Stage>
// Coordonnées du décor : origine = milieu du seuil de la porte, sol à y = 0 ; +Z = sud (vers le lac et la caméra).
// Le chalet occupe x −3,5…3,5 et z −6…0 (pignon et porte au sud), le ponton part vers le sud à l'est de la porte.

export type PropsChalet = {
  /** niveau de l'eau, 0 → 1 (défaut 0) : 0 = le chalet a les pieds dans l'eau (y = 0,25) ; 1 = l'eau est montée d'un cran contre la porte (y = 0,875) */
  niveau?: number;
  /** image (défaut : image courante) : balancement des objets qui flottent */
  f?: number;
  /** objets qui flottent (défaut true) */
  flottants?: boolean;
  /** montagnes lointaines et nuages (défaut true) */
  lointain?: boolean;
};

const Y_BAS = 0.25, Y_HAUT = 0.875;
/** y de la surface de l'eau pour un niveau 0 → 1 */
const yEau = (niveau: number) => lerp(Y_BAS, Y_HAUT, clamp(niveau, 0, 1));

const VERT = ['#4d6a48', '#557350', '#466242', '#5c7a55'];
const SOMBRE = ['#6a5038', '#5e4630', '#75593f', '#544029'];

/** Le chalet de rondins : corps, bouts de rondins croisés aux angles, pignons, toit de bardeaux en gradins, cheminée, porte, fenêtres. */
const Batiment: React.FC = () => {
  const t = useMemo(
    () => ({
      sud: texRondins(7, 3, 0),
      cote: texRondins(6, 3, 1),
      bout: texBoutRondin(),
      porte: texPorte(),
      fenetre: texFenetre(),
      pierreL: texPierres(7.3, 0.3, 0),
      chem: texPierres(1, 7, 1),
      volet: texPlanches(0.5, 1.2, true, VERT, 2),
      cadre: texPlanches(1.5, 0.2, false, SOMBRE, 3),
      tas: texTasBois(2.8, 1.5),
    }),
    [],
  );
  const angles: React.ReactNode[] = [];
  for (let r = 0; r < 6; r++) {
    const y = 0.3 + 0.25 + r * 0.5;
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const zc = sz > 0 ? -0.22 : -5.78;
        if (r % 2 === 0) angles.push(<Box key={`${r}${sx}${sz}`} size={[0.34, 0.42, 0.42]} at={[sx * 3.66, y, zc]} skin={{ px: t.bout, nx: t.bout }} fallback={t.bout} color="#6b4a2a" />);
        else angles.push(<Box key={`${r}${sx}${sz}`} size={[0.42, 0.42, 0.34]} at={[sx * 3.28, y, sz > 0 ? 0.16 : -6.16]} skin={{ pz: t.bout, nz: t.bout }} fallback={t.bout} color="#6b4a2a" />);
      }
  }
  const pignons: React.ReactNode[] = [];
  for (let j = 0; j < 5; j++) {
    const w = 7 - 1.17 * (j + 1);
    const tex = texRondins(Math.round(w * 4) / 4, 0.5, 5 + j);
    for (const z of [-0.2, -5.8]) pignons.push(<Box key={`${j}${z}`} size={[w, 0.5, 0.36]} at={[0, 3.55 + j * 0.5, z]} skin={tex} />);
  }
  const toit: React.ReactNode[] = [];
  for (let i = 0; i < 7; i++) {
    const ext = 4.15 - i * 0.585;
    const larg = i === 6 ? ext * 2 : 0.95;
    const tex = texBardeaux(Math.round(larg * 4) / 4, 7.3, i);
    const texBord = texBardeaux(7.3, 0.5, i + 9);
    const texPignon = texBardeaux(Math.round(larg * 4) / 4, 0.5, i + 20);
    const y = 3.3 + 0.25 + i * 0.5;
    if (i === 6) toit.push(<Box key="faite" size={[larg, 0.5, 7.3]} at={[0, y, -3]} skin={{ py: tex, px: texBord, nx: texBord, pz: texPignon, nz: texPignon }} color="#5a4a3c" />);
    else
      for (const s of [-1, 1]) toit.push(<Box key={`${i}${s}`} size={[larg, 0.5, 7.3]} at={[s * (ext - larg / 2), y, -3]} skin={{ py: tex, px: texBord, nx: texBord, pz: texPignon, nz: texPignon }} color="#5a4a3c" />);
  }
  return (
    <group>
      {/* soubassement de pierre, corps de rondins */}
      <Box size={[7.3, 0.3, 6.3]} at={[0, 0.15, -3]} skin={t.pierreL} />
      <Box size={[7, 3, 6]} at={[0, 1.8, -3]} skin={{ pz: t.sud, nz: t.sud, px: t.cote, nx: t.cote }} color="#6b4a2a" />
      {angles}
      {pignons}
      {toit}
      {/* cheminée de pierre contre le mur ouest */}
      <Box size={[1, 7.4, 1]} at={[-4.0, 3.7, -3.4]} skin={t.chem} />
      <Box size={[1.24, 0.24, 1.24]} at={[-4.0, 7.5, -3.4]} color="#6d675f" />
      {/* porte, encadrement, marche */}
      <Box size={[1.12, 2.1, 0.1]} at={[0, 1.35, 0.03]} skin={{ pz: t.porte }} color="#4a2f1b" />
      <Box size={[1.5, 0.2, 0.16]} at={[0, 2.5, 0.05]} skin={t.cadre} />
      <Box size={[0.18, 2.1, 0.16]} at={[-0.66, 1.35, 0.05]} color="#5e4630" />
      <Box size={[0.18, 2.1, 0.16]} at={[0.66, 1.35, 0.05]} color="#5e4630" />
      <Box size={[1.7, 0.3, 0.7]} at={[0, 0.15, 0.4]} skin={t.pierreL} />
      {/* fenêtre du pignon sud, volets verts */}
      <Box size={[1.1, 1.1, 0.08]} at={[2.15, 2.0, 0.03]} skin={{ pz: t.fenetre }} color="#d8cbac" />
      <Box size={[0.46, 1.16, 0.07]} at={[1.32, 2.0, 0.05]} skin={t.volet} />
      <Box size={[0.46, 1.16, 0.07]} at={[2.98, 2.0, 0.05]} skin={t.volet} />
      <Box size={[1.3, 0.1, 0.2]} at={[2.15, 1.4, 0.08]} color="#b9a988" />
      <Box size={[1.1, 1.1, 0.08]} at={[-2.15, 2.0, 0.03]} skin={{ pz: t.fenetre }} color="#d8cbac" />
      <Box size={[0.46, 1.16, 0.07]} at={[-2.98, 2.0, 0.05]} skin={t.volet} />
      <Box size={[0.46, 1.16, 0.07]} at={[-1.32, 2.0, 0.05]} skin={t.volet} />
      {/* fenêtres des murs est et ouest */}
      <Box size={[0.08, 1.1, 1.1]} at={[3.53, 2.0, -1.5]} skin={{ px: t.fenetre }} color="#d8cbac" />
      <Box size={[0.08, 1.1, 1.1]} at={[-3.53, 2.0, -2.4]} skin={{ nx: t.fenetre }} color="#d8cbac" />
      {/* tas de bois contre le mur est */}
      <Box size={[0.9, 1.5, 2.8]} at={[4.0, 0.75, -4.2]} skin={{ px: t.tas, pz: t.tas, nz: t.tas }} color="#7a5a38" />
    </group>
  );
};

/** Le ponton de planches sur pilotis, et la clôture à demi noyée. */
const Ponton: React.FC = () => {
  const t = useMemo(() => ({ pont: texPlanches(1.8, 12, false), poteau: texPlanches(0.25, 2.2, true, SOMBRE, 6), lisse: texPlanches(8, 0.12, false, SOMBRE, 7) }), []);
  return (
    <group>
      <Box size={[1.8, 0.14, 12]} at={[P.x, P.y - 0.07, P.z0 + 6]} skin={{ py: t.pont }} color="#7a5f3e" />
      {[0.4, 4, 8, 11.7].map((dz) =>
        [-0.95, 0.95].map((dx) => <Box key={`${dz}${dx}`} size={[0.24, dz > 11 ? 3.0 : 2.4, 0.24]} at={[P.x + dx, dz > 11 ? 0.4 : 0.1, P.z0 + dz]} skin={t.poteau} />),
      )}
      {/* clôture à l'ouest de la porte, les pieds dans l'eau */}
      {[-12, -10, -8, -6, -4.4].map((x) => (
        <Box key={x} size={[0.2, 1.5, 0.2]} at={[x, 0.55, 3.4]} skin={t.poteau} />
      ))}
      <Box size={[7.8, 0.12, 0.1]} at={[-8.2, 1.05, 3.4]} skin={t.lisse} />
      <Box size={[7.8, 0.12, 0.1]} at={[-8.2, 0.62, 3.4]} skin={t.lisse} />
    </group>
  );
};

/** ponton : axe x, dessus du tablier, début (côté chalet) et bout */
const P = { x: 6.6, y: 0.84, z0: 1.2, z1: 13.2 };

/** Objets qui flottent : position (x, z), phase du balancement. Ils suivent le niveau de l'eau. */
const FLOTTANTS = {
  tonneau: [0.4, 3.4] as [number, number],
  chaise: [3.9, 7.4] as [number, number],
  seau: [4.4, 2.5] as [number, number],
  planche: [9.6, 9.5] as [number, number],
  buche1: [3.2, 12.5] as [number, number],
  buche2: [2.0, 9.6] as [number, number],
  barque: [9.0, 14.2] as [number, number],
};

const Flottants: React.FC<{ y: number; f: number }> = ({ y, f }) => {
  const t = useMemo(
    () => ({
      douves: texPlanches(0.7, 0.9, true, ['#8a6a44', '#7b5d3a', '#96744c']),
      bois: texPlanches(1.6, 0.3, false),
      bout: texBoutRondin(),
      coque: texPlanches(2.8, 0.4, false, ['#5f7f8a', '#567480', '#69899a'], 8),
    }),
    [],
  );
  // flottement : chaque objet monte, descend et roule un peu, avec sa propre phase
  const flot = (n: number, amp = 0.05): [number, number, number] => [Math.sin(f / 17 + n * 1.9) * amp, Math.sin(f / 23 + n * 2.7) * 5, Math.cos(f / 19 + n * 1.3) * 4];
  const obj = (nom: keyof typeof FLOTTANTS, n: number, dy: number, lacet: number, enfant: React.ReactNode, incl: V3 = [0, 0, 0]) => {
    const [x, z] = FLOTTANTS[nom];
    const [h, rx, rz] = flot(n);
    return (
      <Joint key={nom} at={[x + Math.sin(f / 61 + n) * 0.12, y + dy + h, z + Math.cos(f / 53 + n * 2) * 0.12]} rot={[incl[0] + rx, lacet + Math.sin(f / 90 + n) * 6, incl[2] + rz]}>
        {enfant}
      </Joint>
    );
  };
  return (
    <group>
      {obj('tonneau', 0, 0.12, 20, (
        <>
          <Box size={[0.7, 0.9, 0.7]} skin={t.douves} />
          <Box size={[0.74, 0.07, 0.74]} at={[0, 0.26, 0]} color="#3d3a36" />
          <Box size={[0.74, 0.07, 0.74]} at={[0, -0.26, 0]} color="#3d3a36" />
        </>
      ), [14, 0, 9])}
      {obj('chaise', 1, 0.02, -35, (
        <>
          <Box size={[0.5, 0.07, 0.5]} color="#a07a4c" />
          <Box size={[0.5, 0.62, 0.07]} at={[0, 0.3, -0.22]} color="#94703f" />
          {[[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].map(([a, b], i) => (
            <Box key={i} size={[0.07, 0.42, 0.07]} at={[a, -0.22, b]} color="#84633a" />
          ))}
        </>
      ), [-62, 0, 8])}
      {obj('seau', 2, 0.06, 0, (
        <>
          <Box size={[0.36, 0.36, 0.36]} color="#8f979b" />
          <Box size={[0.3, 0.03, 0.3]} at={[0, 0.17, 0]} color="#3f4a50" />
        </>
      ), [10, 0, -12])}
      {obj('planche', 3, 0.0, 28, <Box size={[1.6, 0.07, 0.3]} skin={t.bois} />)}
      {obj('buche1', 4, 0.02, 70, <Box size={[0.95, 0.3, 0.3]} skin={{ px: t.bout, nx: t.bout }} color="#5a3d22" />)}
      {obj('buche2', 5, 0.02, -20, <Box size={[1.2, 0.34, 0.34]} skin={{ px: t.bout, nx: t.bout }} color="#5a3d22" />)}
      {obj('barque', 6, 0.1, 8, (
        <>
          <Box size={[1.1, 0.12, 2.8]} at={[0, -0.16, 0]} color="#4f6a74" />
          <Box size={[0.1, 0.44, 2.8]} at={[-0.55, 0, 0]} skin={{ nx: t.coque, px: t.coque }} color="#5f7f8a" />
          <Box size={[0.1, 0.44, 2.8]} at={[0.55, 0, 0]} skin={{ nx: t.coque, px: t.coque }} color="#5f7f8a" />
          <Box size={[1.2, 0.44, 0.1]} at={[0, 0, -1.4]} color="#567480" />
          <Box size={[0.8, 0.44, 0.1]} at={[0, 0, 1.4]} color="#567480" />
          <Box size={[1.0, 0.06, 0.3]} at={[0, 0.06, -0.3]} color="#a5855a" />
        </>
      ))}
    </group>
  );
};

/** Teinte du terrain : celle de la nature, avec un barrage éclairci (il doit se lire derrière le chalet). */
const teinteChalet = (x: number, y: number, z: number, id: number): number => (id === B.dam || id === B.sticks || id === B.branches || id === B.brush || id === B.logEnd ? 1.05 : id === B.mud || id === B.wetMud ? 1.1 : teinteNature(x, y, z, id));

const NUAGES = anneauNuages([0, 0, -150], 7, 20, 150);

export const ChaletInonde: React.FC<PropsChalet> = ({ niveau = 0, f, flottants = true, lointain = true }) => {
  const courant = useCurrentFrame();
  const t = getTerrainChalet();
  const m = cachedMeshes(t.grille, teinteChalet, nuanceNature);
  const mats = worldMaterials();
  const y = yEau(niveau);
  const pos: V3 = [ZONE_CHALET.x0, -YOFF_CHALET, ZONE_CHALET.z0];
  return (
    <group>
      <mesh geometry={m.solid} material={mats.solid} position={pos} castShadow receiveShadow />
      {/* l'eau de la grille est au niveau haut : on abaisse son maillage (les cubes cachent ce qui dépasse) */}
      <mesh geometry={m.water} material={mats.water} position={[pos[0], pos[1] + y - Y_HAUT, pos[2]]} receiveShadow renderOrder={1} />
      <Batiment />
      <Ponton />
      {flottants ? <Flottants y={y} f={f ?? courant} /> : null}
      {lointain ? (
        <>
          <group position={[0, -7, 60]}>
            <Montagnes ech={8} riviere={ruisseauX} />
          </group>
          <Nuages liste={NUAGES} />
        </>
      ) : null}
    </group>
  );
};

/** Après-midi d'été au bord du lac : soleil au sud-ouest (azimut −48°, hauteur 30°), pignon sud éclairé, mur est à l'ombre. */
const LOOK_CHALET: Look = {
  ...LOOK_DOREE,
  sunDir: soleil(-48, 29),
  sunColor: '#ffe0b0',
  sunIntensity: 3.4,
  horizon: '#e4ecec',
  zenith: '#4a8ee0',
  fog: '#dfe5dc',
  fogNear: 50,
  fogFar: 1300,
  exposure: 0.92,
  bloom: 0.38,
  eau: { peu: '#4f9a8c', profond: '#0f3550', lisiere: '#22331c' },
};

const crete = (x: number, dz = 0): V3 => [x + 0.5, Y_CRETE_CHALET, zBarrage(x + 0.5) + dz];

export const REPERES_CHALET = {
  /** milieu du seuil de la porte (sol) ; la porte fait 1,1 × 2,1, son bas est à y = 0,3 */
  porte: [0, 0, 0] as V3,
  /** emprise du chalet au sol et hauteur du faîte */
  chalet: { x0: -3.5, x1: 3.5, z0: -6, z1: 0, faite: 6.8 },
  /** y de la surface de l'eau pour un niveau 0 → 1 (0,25 → 0,875) */
  yEau,
  /** le castor fier sur la crête du barrage (dessus, dégagé), à droite du chalet vu de la caméra ; il regarde vers le sud-est (lacet conseillé 35) */
  castor: crete(5),
  castorLacet: 35,
  /** un second castor plus loin sur la crête */
  castor2: crete(8),
  /** talus du barrage côté lac, sous le castor : là où il tasse la boue (y = dessus du talus, à fleur d'eau) */
  castorTalus: crete(5, 2.2),
  /** l'habitant qui patauge devant sa porte : pieds au fond (y = 0), eau aux mollets puis à mi-cuisse */
  habitant: [2.6, 0, 4.6] as V3,
  /** variante plus au large : fond à y = −1, eau à la taille */
  habitantProfond: [1.5, -1, 14.5] as V3,
  /** point d'accroche d'une étiquette (« McCALL, IDAHO ») : au-dessus du faîte */
  etiquette: [0, 7.9, -3] as V3,
  /** le barrage : axe z pour un x, y de la crête, bouts */
  barrage: { z: zBarrage, yCrete: Y_CRETE_CHALET, bouts: [crete(-28), crete(27)] as [V3, V3] },
  /** la hutte de castors dans le lac, à l'ouest */
  hutte: [HUTTE.x, 1 + HUTTE.h, HUTTE.z] as V3,
  /** ponton : axe x, y du tablier, début et bout */
  ponton: { x: P.x, y: P.y, debut: [P.x, P.y, P.z0] as V3, bout: [P.x, P.y, P.z1] as V3 },
  /** objets qui flottent : (x, z) de chacun */
  flottants: FLOTTANTS,
  look: LOOK_CHALET,
  ombres: { shadowSize: 34, shadowCenter: [2, 1, -2] as V3 },
  cameras: {
    /** S03, plan moyen : depuis le sud-est, à hauteur d'homme au-dessus de l'eau ; pignon au soleil, mur est à l'ombre, barrage et castor à droite */
    s03: { pos: [11, 3.8, 27], target: [2.0, 3.2, -3], fov: 46 } as Cam,
    /** S03, fin : la caméra s'est un peu approchée et abaissée (l'eau monte contre la porte) */
    s03Fin: { pos: [10.2, 3.3, 24], target: [1.9, 3.0, -3], fov: 46 } as Cam,
    /** plan large de situation : le lac, la hutte, le chalet, tout le barrage */
    large: { pos: [16, 9, 30], target: [0, 1.5, -5], fov: 50 } as Cam,
  },
};
