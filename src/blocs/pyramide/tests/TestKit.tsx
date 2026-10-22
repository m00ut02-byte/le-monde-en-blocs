import React from 'react';
import { AbsoluteFill, getInputProps, useCurrentFrame, useVideoConfig } from 'remotion';
import { Look, Stage } from '../../kit/Stage';
import { VoxelWorld } from '../../kit/World';
import { Box, Joint } from '../../kit/rig';
import { Cam, camKeys, V3 } from '../../kit/camera';
import { B, Grid, melangePlateau, nuanceDesert, tintDesert } from '../../kit/voxel';
import { brumeDesert, DESERT_AUBE, DESERT_CREPUSCULE, DESERT_JOUR, DESERT_SOIR, journeeDesert, mixLook } from '../../kit/saisons';
import { tuileCouleur } from '../../kit/textures';
import { E, noise } from '../../../anim/motion';

// Banc d'essai du kit « désert » : un morceau de pyramide en chantier (gradins de parement brut, cœur beige, assise
// de travail avec un logement vide) sur un sol de plateau (melangePlateau) ; au premier plan, quelques pierres
// posées, une plaque de sable mouillé dans du sable sec, des rondins, un affleurement de roche, un personnage
// témoin (pavé de 1,9). La caméra regarde vers le nord-nord-est depuis le sud-ouest (convention : +X = est, +Z = sud) :
// le soleil passe dans son dos, de la droite (aube) à la gauche (crépuscule).
//   images   0 à 119 : les quatre looks tenus une seconde chacun, vus de près ;
//   images 120 à 174 : la journée en accéléré par trois mixLook enchaînés, vue de près ;
//   images 175 à 219 : recul continu de 8 à 300 blocs en matinée (joints, moirage, quadrillage) ;
//   images 220 à 289 : la journée en accéléré par journeeDesert, vue de loin (brume recalée par brumeDesert), crépuscule tenu jusqu'à 299.
// Images fixes de contrôle : --props='{"vue":"macro|pres|moyen|loin","look":"AUBE|JOUR|SOIR|CREPUSCULE"}', '{"u":0.5}',
// '{"regle":{"exposure":1}}' (réglage d'essai par-dessus le look), '{"brut":true}' (sans tintDesert ni nuanceDesert).

const N = 384;
/** centre de la mini-pyramide (x, z) */
const CX = 192, CZ = 150;
const COTE = 64, ASSISES = 26;

// Caméra « de près » : pied de caméra, axe de visée (vers le nord-nord-est) et droite de l'image.
const C0: [number, number] = [CX - 58, CZ + 96];
const AXE: [number, number] = [0.447, -0.894];
const DROITE: [number, number] = [0.894, 0.447];
/** point du sol à la profondeur d (blocs devant la caméra) et à l'écart s (vers la droite de l'image) */
const devant = (d: number, s: number): [number, number] => [C0[0] + AXE[0] * d + DROITE[0] * s, C0[1] + AXE[1] * d + DROITE[1] * s];
const bloc = (d: number, s: number): [number, number] => {
  const [x, z] = devant(d, s);
  return [Math.floor(x), Math.floor(z)];
};

let mondeCache: Grid | null = null;
function monde(): Grid {
  if (mondeCache) return mondeCache;
  const g = new Grid(N, 34, N);
  // sol du plateau : une couche (dessus à y = 1)
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) g.set(x, 0, z, melangePlateau(x, 0, z));
  // piste damée qui file vers le pied de la pyramide
  for (let d = 16; d < 70; d++) for (let s = -6; s <= -3; s++) { const [x, z] = bloc(d, s + d * 0.05); g.set(x, 0, z, B.piste); }
  // plaque de sable sec, sable mouillé au milieu, un peu de l'ancien sable (B.sand) à droite pour comparer
  for (let d = 3; d <= 9.5; d += 0.5) for (let s = -3; s <= 3.5; s += 0.5) { const [x, z] = bloc(d, s); g.set(x, 0, z, B.sableDesert); }
  for (let d = 4.6; d <= 6.6; d += 0.5) for (let s = -1.2; s <= 1; s += 0.5) { const [x, z] = bloc(d, s); g.set(x, 0, z, B.sableMouille); }
  for (let d = 4.6; d <= 6.6; d += 0.5) for (let s = 2.2; s <= 3.2; s += 0.5) { const [x, z] = bloc(d, s); g.set(x, 0, z, B.sand); }
  // pyramide en chantier : 5 assises de montée pour 4 blocs de retrait, rang extérieur en parement brut
  for (let k = 0; k < ASSISES; k++) {
    const r = Math.floor((k * 4) / 5);
    const x0 = CX - COTE / 2 + r, x1 = CX + COTE / 2 - 1 - r, z0 = CZ - COTE / 2 + r, z1 = CZ + COTE / 2 - 1 - r;
    g.fill(x0, 1 + k, z0, x1, 1 + k, z1, B.calcaireClair);
    g.fill(x0 + 1, 1 + k, z0 + 1, x1 - 1, 1 + k, z1 - 1, B.calcaire);
  }
  // assise de travail : la moitié nord déjà posée, sa dernière rangée a UN logement vide
  {
    const k = ASSISES, r = Math.floor((k * 4) / 5);
    const x0 = CX - COTE / 2 + r, x1 = CX + COTE / 2 - 1 - r, z0 = CZ - COTE / 2 + r;
    g.fill(x0, 1 + k, z0, x1, 1 + k, CZ, B.calcaire);
    g.fill(x0, 1 + k, z0, x1, 1 + k, z0, B.calcaireClair);
    g.fill(x0, 1 + k, z0, x0, 1 + k, CZ, B.calcaireClair);
    g.fill(x1, 1 + k, z0, x1, 1 + k, CZ, B.calcaireClair);
    g.set(CX - 3, 1 + k, CZ, B.air);
  }
  // tas de blocs du cœur en attente (calcaire beige en assises) : pour juger la pierre de taille à 40 puis 300 blocs
  {
    const [x, z] = bloc(48, 5);
    for (let k = 0; k < 5; k++) g.fill(x - 6 + k, 1 + k, z - 6 + k, x + 5 - k, 1 + k, z + 5 - k, B.calcaire);
    g.set(x - 2, 6, z, B.calcaireMoyen);
  }
  // pierres posées : parement brut (blanc cassé) et calcaire du cœur (beige), en tas
  {
    const [x, z] = bloc(10.6, 0.9);
    g.set(x, 1, z, B.calcaireClair); g.set(x, 2, z, B.calcaireClair); g.set(x + 1, 1, z, B.calcaireClair); g.set(x, 1, z + 1, B.calcaireClair);
    g.set(x + 2, 1, z, B.calcaire); g.set(x + 2, 1, z - 1, B.calcaire); g.set(x + 2, 2, z - 1, B.calcaire); g.set(x + 1, 2, z, B.calcaire);
    g.set(x + 1, 1, z - 1, B.calcaire);
  }
  // un bloc de calcaire « un ton plus clair », seul
  { const [x, z] = bloc(8.6, -1.6); g.set(x, 1, z, B.calcaireMoyen); }
  // rondins
  { const [x, z] = bloc(12.5, -2.6); g.set(x, 1, z, B.log); g.set(x - 1, 1, z, B.log); }
  // affleurement de roche (côtés en lits continus)
  { const [x, z] = bloc(19, 3.4); g.fill(x, 1, z - 2, x + 4, 1, z, B.roche); g.fill(x + 1, 2, z - 2, x + 4, 2, z - 1, B.roche); g.fill(x + 2, 3, z - 2, x + 3, 3, z - 2, B.roche); }
  mondeCache = g;
  return g;
}

// ——— caméras ———
const P3 = (d: number, s: number, y: number): V3 => { const [x, z] = devant(d, s); return [x, y, z]; };
const CAMS: Record<'macro' | 'pres' | 'moyen' | 'loin', Cam> = {
  /** à 3 blocs du tas de pierres : le grain, le joint */
  macro: { pos: P3(7.6, -1.4, 2.5), target: P3(10.8, 1.4, 2.0), fov: 38 },
  /** à une dizaine de blocs : témoin, pierres, sable mouillé ; la pyramide et le ciel derrière */
  pres: { pos: P3(0, 0, 2.7), target: P3(10, 0, 3.15), fov: 42 },
  /** à 30 blocs des gradins */
  moyen: { pos: [CX - 54, 7, CZ + 52], target: [CX - 26, 9.5, CZ + 26], fov: 40 },
  /** à 300 blocs, depuis le sud-sud-ouest, de haut */
  loin: { pos: [CX - 80, 42, CZ + 300], target: [CX - 4, 22, CZ], fov: 31 },
};
const LOOKS: Record<string, Look> = { AUBE: DESERT_AUBE, JOUR: DESERT_JOUR, SOIR: DESERT_SOIR, CREPUSCULE: DESERT_CREPUSCULE };
const ORDRE = ['AUBE', 'JOUR', 'SOIR', 'CREPUSCULE'] as const;
/** distance caméra → pyramide dans la vue de loin : la brume est recalée dessus */
const D_LOIN = 315;

function plan(f: number): { cam: Cam; look: Look; titre: string } {
  const vivant = (c: Cam, amp: number): Cam => {
    const dx = noise('tkx', f / 23) * amp, dy = noise('tky', f / 19) * amp * 0.6;
    return { ...c, pos: [c.pos[0] + dx, c.pos[1] + dy, c.pos[2]] };
  };
  const avance = (t: number): Cam => {
    const a = CAMS.pres;
    return { ...a, pos: [a.pos[0] + AXE[0] * 1.2 * t, a.pos[1] - 0.1 * t, a.pos[2] + AXE[1] * 1.2 * t] };
  };
  if (f < 120) {
    const i = Math.min(3, Math.floor(f / 30));
    return { cam: vivant(avance(f / 120), 0.04), look: LOOKS[ORDRE[i]], titre: `DESERT_${ORDRE[i]}` };
  }
  if (f < 175) {
    // fondu « brut » : trois mixLook enchaînés à parts égales (ce que ferait un chapitre sans journeeDesert)
    const x = ((f - 120) / 54) * 3;
    const i = Math.min(2, Math.floor(x));
    return { cam: vivant(avance(1), 0.04), look: mixLook(LOOKS[ORDRE[i]], LOOKS[ORDRE[i + 1]], x - i), titre: `mixLook(${ORDRE[i]}, ${ORDRE[i + 1]}, ${(x - i).toFixed(2)})` };
  }
  if (f < 220) {
    const cam = camKeys(f, [[175, avance(1)], [193, CAMS.moyen, E.inOut], [219, CAMS.loin, E.inOut]]);
    const t = Math.min(1, Math.max(0, (f - 185) / 34));
    return { cam, look: mixLook(DESERT_JOUR, brumeDesert(DESERT_JOUR, D_LOIN), t), titre: 'DESERT_JOUR · recul 8 → 300 blocs' };
  }
  const u = Math.min(1, (f - 220) / 69);
  return { cam: vivant(CAMS.loin, 0.5), look: brumeDesert(journeeDesert(u), D_LOIN), titre: `journeeDesert(${u.toFixed(2)}) + brumeDesert` };
}

const SOL_LOINTAIN = tuileCouleur('roche');
/** largeur de la couronne de sol lointain autour de la grille */
const L = 3500;

export const PyramideTestKit: React.FC = () => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const props = getInputProps() as { vue?: keyof typeof CAMS; look?: string; u?: number; raw?: boolean; brut?: boolean; regle?: Partial<Look>; sansTitre?: boolean };
  let { cam, look, titre } = plan(f);
  if (props.vue) cam = CAMS[props.vue];
  if (props.look && LOOKS[props.look]) { look = LOOKS[props.look]; titre = `DESERT_${props.look}`; }
  if (props.u !== undefined) { look = journeeDesert(props.u); titre = `journeeDesert(${props.u})`; }
  if (props.vue === 'loin' && (props.look || props.u !== undefined)) { look = brumeDesert(look, D_LOIN); titre += ' + brumeDesert'; }
  if (props.regle) look = { ...look, ...props.regle };
  if (props.vue) titre += ` · ${props.vue}`;
  const hauteur = cam.pos[1];
  const loin = hauteur > 30;
  const temoin = P3(7.2, 0.25, 1);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage
        width={width}
        height={height}
        cam={cam}
        look={look}
        raw={Boolean(props.raw)}
        shadowSize={loin ? 150 : hauteur > 5 ? 80 : 75}
        shadowCenter={loin ? [CX, 0, CZ] : hauteur > 5 ? [CX - 30, 0, CZ + 30] : P3(45, 0, 0)}
      >
        <VoxelWorld grid={monde()} tint={props.brut ? undefined : tintDesert} nuance={props.brut ? undefined : nuanceDesert} />
        {/* sol lointain : quatre grands plans AUTOUR de la grille, au niveau du dessus des blocs (y = 1). Jamais un plan
            glissé juste sous la grille : à 300 blocs, la profondeur ne les départage plus et le sol clignote. */}
        {([[N / 2, -L / 2, N + 2 * L, L], [N / 2, N + L / 2, N + 2 * L, L], [-L / 2, N / 2, L, N], [N + L / 2, N / 2, L, N]] as const).map(([x, z, w, h], i) => (
          <mesh key={i} position={[x, 1, z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[w, h]} />
            <meshStandardMaterial color={SOL_LOINTAIN} roughness={0.95} metalness={0} />
          </mesh>
        ))}
        {/* personnage témoin : 1,9 de haut, peau brune, pagne de lin blanc, cheveux noirs */}
        <Joint at={temoin} rot={[0, 205, 0]}>
          <Box size={[0.24, 0.8, 0.3]} at={[-0.16, 0.4, 0]} color="#8a5a3c" />
          <Box size={[0.24, 0.8, 0.3]} at={[0.16, 0.4, 0]} color="#8a5a3c" />
          <Box size={[0.64, 0.4, 0.4]} at={[0, 0.95, 0]} color="#efe7d6" />
          <Box size={[0.6, 0.36, 0.34]} at={[0, 1.31, 0]} color="#8a5a3c" />
          <Box size={[0.5, 0.42, 0.44]} at={[0, 1.69, 0]} color="#8a5a3c" />
          <Box size={[0.52, 0.1, 0.46]} at={[0, 1.88, 0]} color="#1c1612" />
        </Joint>
      </Stage>
      {props.sansTitre ? null : (
        <div style={{ position: 'absolute', left: 36, bottom: 36, padding: '8px 16px', background: 'rgba(0,0,0,0.55)', color: '#fff', font: '600 30px monospace', borderRadius: 6 }}>
          {titre} · {f}
        </div>
      )}
    </AbsoluteFill>
  );
};
