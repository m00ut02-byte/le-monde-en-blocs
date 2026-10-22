import React from 'react';
import * as THREE from 'three';
import { useCurrentFrame } from 'remotion';
import { useThree } from '@react-three/fiber';
import { Cam, dist, V3 } from '../../kit/camera';
import { GOLDEN_HOUR, Look } from '../../kit/Stage';
import { VoxelWorld } from '../../kit/World';
import { B, Grid } from '../../kit/voxel';
import { soleil } from '../../kit/saisons';
import { brancherBrume, BRUME_BASSE, matierePave, matiereReflet, Matiere } from './londres/paves';
import { CABINES, DEMI_CULEE, getVille, GRUES, L_QUAI, RIVE, Y_QUAI, Y_VILLE, Z_MAX, ZONE_PILES } from './londres/ville';
import { Amarres, Bouee, Convoi, Epaves, Fumees, Mouettes } from './londres/vivant';
import { Bancs, Brume, SoleilBrume } from './londres/brume';
import { BUS } from './londres/Bus';

// LONDRES, 1968 (S01 à S05) : un matin de brume sur la Tamise. À poser tel quel dans un <Stage> (coordonnées MONDE
// du contrat : 1 unité ≈ 1 m, +X = est, +Z = sud, l'eau à y = 0, les quais à y = 1,5, la chaussée du pont à y = 6).
//   const cam = REPERES_LONDRES.cameras.s04;
//   <Stage cam={cam} look={REPERES_LONDRES.look(cam)} frame={f} {...REPERES_LONDRES.ombres(cam)}>
//     <Londres f={f} />
//     <Pont … />
//     <RefletTamise><Pont … /></RefletTamise>      // le reflet du pont dans l'eau (une SECONDE instance)
//     <BusRouge at={REPERES_LONDRES.bus.voie(u)} lacet={90} avance={u * 88} f={f} />
//   </Stage>
// Le fleuve coule le long de Z ; le pont (que ce décor NE dessine PAS) le franchit le long de X, de x = −20 à +20.
// LE FOND DES PLANS EST AU SUD (+Z) : monuments, soleil pâle au sud-est, chemin de paillettes sur l'eau. Les
// caméras se placent donc au NORD du pont (z < 0) ou sur le pont, et regardent vers le sud ou le sud-est.

export { BusRouge, BUS } from './londres/Bus';
export type { PropsBus } from './londres/Bus';
export { Clapot, Bouee, Mouette, Fumee, Chaland, Remorqueur } from './londres/vivant';

const AZ_SOLEIL = 45;
/** Matin de brume : soleil pâle et bas au sud-est qui perce, brume bleutée, lumière pêche, Tamise gris-vert qui reflète. */
export const LOOK_LONDRES: Look = {
  ...GOLDEN_HOUR,
  sunDir: soleil(AZ_SOLEIL, 11),
  sunColor: '#ffcf9c',
  sunIntensity: 3.0,
  skyLight: '#b4c8e6',
  groundLight: '#8d8f96',
  hemiIntensity: 0.82,
  horizon: '#f2d8bc',
  zenith: '#6c90c2',
  fog: '#c3cedd',
  fogNear: 10,
  fogFar: 250,
  brumeCiel: 0.1,
  exposure: 0.95,
  bloom: 0.6,
  vignette: 0.42,
  saturation: 0.16,
  contrast: 0.09,
  neige: 0,
  glace: 0,
  etoiles: 0,
  eau: {
    peu: '#5f8088',
    profond: '#33506a',
    profondeur: 1,
    // eau à moitié transparente : on voit dessous la copie retournée de la ville, c'est le reflet
    alphaPeu: 0.5,
    alphaProfond: 0.5,
    reflet: 0.36,
    refletTeinte: '#d6d9de',
    refletNeutre: 0.45,
    lisiere: '#66778a',
    rive: 0.2,
    ecume: '#eef3f1',
    ecumeForce: 0.75,
    ecumeLargeur: 0.8,
    vagues: 1.15,
    scintille: 1.5,
    vitesse: 0.9,
  },
};

export type PropsLondres = {
  /** numéro d'image GLOBAL : mouettes, fumées, bateaux, dérive de la brume (défaut : image courante) */
  f?: number;
  /** force de la brume en couches, 0 → 1,5 (défaut 1) : brume basse des façades et voiles du fleuve */
  brume?: number;
  /** couleur des voiles de brume (défaut : celle de LOOK_LONDRES ; à passer si le look est fondu avec un autre) */
  teinteBrume?: string;
  /** soleil qui perce (gros disque pâle, halo, voile de lumière), 0 → 1 (défaut 1) ; sa direction suit `soleil` */
  halo?: number;
  /** direction du soleil si le look n'est pas LOOK_LONDRES (défaut : LOOK_LONDRES.sunDir) */
  soleil?: V3;
  /** reflets de la ville dans l'eau (défaut true) */
  reflets?: boolean;
  /** mouettes (défaut true) */
  mouettes?: boolean;
  /** remorqueur, chalands amarrés, bouées (défaut true) */
  bateaux?: boolean;
  /** fumée des cheminées d'usine (défaut true) */
  fumees?: boolean;
  /** bancs de nuages dans le haut du ciel (défaut true) */
  nuages?: boolean;
};

// ——— La Tamise : l'eau du kit, une couche de blocs d'eau entre deux rangs de pierre cachés dans les quais ———
// (la pierre donne la distance à la rive, donc l'écume le long des murs). Pas de fond : sous l'eau, le reflet.
const TAMISE = new Grid(RIVE * 2 + 2, 1, Z_MAX * 2);
TAMISE.fill(0, 0, 0, RIVE * 2 + 1, 0, Z_MAX * 2 - 1, B.water);
TAMISE.fill(0, 0, 0, 0, 0, Z_MAX * 2 - 1, B.stone);
TAMISE.fill(RIVE * 2 + 1, 0, 0, RIVE * 2 + 1, 0, Z_MAX * 2 - 1, B.stone);
const teinteEau = () => 1;

let matLum: THREE.MeshBasicMaterial | null = null;
let matLumReflet: THREE.MeshBasicMaterial | null = null;
const MATIERES: Matiere[] = ['granit', 'paves', 'brique', 'briqueFen', 'rouge', 'rougeFen', 'pierre', 'pierreFen', 'ardoise', 'route', 'uni'];

/**
 * Reflet dans la Tamise de ce qu'on lui donne (le pont, le bus, un personnage au parapet) : la même chose,
 * retournée sous la surface de l'eau à demi transparente. Y mettre une SECONDE instance des mêmes éléments.
 */
export const RefletTamise: React.FC<{ children: React.ReactNode; brut?: boolean }> = ({ children, brut }) => (
  <group scale={[0.997, -1, 0.997]}>
    <Miroir brut={brut}>{children}</Miroir>
  </group>
);

/** rien d'un reflet ne dépasse au-dessus de l'eau (les fondations retournées d'une pile, un pont qui s'enfonce) */
const PLAN_EAU = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
const reflets = new WeakMap<THREE.Material, THREE.Material>();
/** matière de reflet d'une matière quelconque : même texture, aplat assombri et bleuté, sans éclairage, prise dans la brume */
function versReflet(m: THREE.Material): THREE.Material {
  if (m.userData.reflet) return m;
  let r = reflets.get(m);
  if (!r) {
    const src = m as THREE.MeshStandardMaterial;
    const c = new THREE.Color(0.5, 0.56, 0.62);
    if (src.color) c.multiply(src.color);
    r = brancherBrume(new THREE.MeshBasicMaterial({ map: src.map ?? null, vertexColors: src.vertexColors, color: c, transparent: src.transparent, opacity: src.opacity, alphaTest: src.alphaTest, side: src.side, depthWrite: src.depthWrite, clippingPlanes: [PLAN_EAU] }));
    r.userData.reflet = true;
    reflets.set(m, r);
  }
  return r;
}
/**
 * Remplace, après chaque rendu React, les matières de tout ce qu'il contient par leur version « reflet » (une
 * copie retournée garde sinon son éclairage à l'envers : le dessous des arches deviendrait la face la plus claire).
 */
const Miroir: React.FC<{ children: React.ReactNode; brut?: boolean }> = ({ children, brut }) => {
  const ref = React.useRef<THREE.Group>(null);
  const { gl } = useThree();
  React.useLayoutEffect(() => {
    gl.localClippingEnabled = true;
    if (brut) return;
    ref.current?.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const m = mesh.material;
      mesh.material = Array.isArray(m) ? m.map(versReflet) : versReflet(m);
      mesh.castShadow = false;
    });
  });
  return <group ref={ref}>{children}</group>;
};

export const Londres: React.FC<PropsLondres> = ({ f, brume = 1, teinteBrume = LOOK_LONDRES.fog, halo = 1, soleil: dirSoleil = LOOK_LONDRES.sunDir, reflets = true, mouettes = true, bateaux = true, fumees = true, nuages = true }) => {
  const courant = useCurrentFrame();
  const t = f ?? courant;
  const v = getVille();
  BRUME_BASSE.uBrumeD.value = 0.03 * brume;
  // fenêtres, lanternes, cadrans : au-dessus de 1 pour accrocher le halo
  matLum ??= brancherBrume(new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(2.3, 2.0, 1.6) }));
  matLumReflet ??= brancherBrume(new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.1, 0.95, 0.75) }));
  const flottants = bateaux ? (
    <>
      <Convoi f={t} />
      <Amarres f={t} />
      <Bouee at={[-9.5, 0, 27]} f={t} />
      <Bouee at={[-10.8, 0, 4.8]} f={t} graine={8} taille={0.55} />
      <Epaves f={t} />
      <Bouee at={[8.5, 0, -24]} f={t} couleur="#2f6b4a" graine={3} />
      <Bouee at={[-4, 0, -58]} f={t} graine={5} />
    </>
  ) : null;
  return (
    <group>
      {/* tout le décor est écrit en coordonnées internes : z interne = −z du monde */}
      <group scale={[1, 1, -1]}>
        {MATIERES.map((m) => (v.geos[m] ? <mesh key={m} geometry={v.geos[m]} material={matierePave(m)} castShadow receiveShadow /> : null))}
        <mesh geometry={v.lumieres} material={matLum} />
        {reflets ? (
          <group scale={[1, -1, 1]}>
            {MATIERES.map((m) => (v.geos[m] ? <mesh key={m} geometry={v.geos[m]} material={matiereReflet(m)} /> : null))}
            <mesh geometry={v.lumieres} material={matLumReflet} />
            <Miroir>{flottants}</Miroir>
          </group>
        ) : null}
        {flottants}
        {fumees ? <Fumees f={t} /> : null}
        {mouettes ? <Mouettes f={t} /> : null}
        <Brume f={t} couleur={teinteBrume} force={brume} />
      </group>
      <VoxelWorld grid={TAMISE} position={[-RIVE - 1, -0.875, -Z_MAX]} tint={teinteEau} />
      {nuages ? <Bancs azimut={AZ_SOLEIL} /> : null}
      {halo > 0 ? <SoleilBrume dir={dirSoleil} couleur={LOOK_LONDRES.sunColor} force={halo} /> : null}
    </group>
  );
};

// ——— Repères (coordonnées MONDE) ———
const v3 = (x: number, y: number, z: number): V3 => [x, y, z];
const Y_PARAPET = Y_VILLE + 0.6;
/** on roule à gauche : vers l'est côté nord (z < 0), vers l'ouest côté sud. La chaussée du pont ne fait que 3 de large (z de −1,5 à 1,5) : le bus (2 de large) déborde sur l'axe, deux bus ne se croisent pas. */
const Z_VOIE = 0.5;

/** caméra au ras de l'eau, au nord-ouest de la pile d'abscisse x, presque de profil (S02) : un bus qui roule vers l'ouest montre son visage */
const camS02 = (x: number): Cam => ({ pos: [x - 9.5, 0.9, -13.5], target: [x + 0.8, 4.0, 0], fov: 50 });

export const REPERES_LONDRES = {
  /** niveaux */
  yEau: 0,
  yQuai: Y_QUAI,
  yChaussee: Y_VILLE,
  yParapet: Y_PARAPET,
  /** les rives sont à x = ±20 ; le quai bas va de 20 à 34, la ville haute (y = 6) commence à 34 */
  xRive: RIVE,
  quais: {
    y: Y_QUAI,
    ouest: { x0: -RIVE - L_QUAI, x1: -RIVE },
    est: { x0: RIVE, x1: RIVE + L_QUAI },
    /** quais sans entrepôt : de z = −26 (est) ou −40 (ouest) au nord, jusqu'à z = 26 au sud */
    libre: { zNordEst: -26, zNordOuest: -40, zSudEst: 40, zSudOuest: 26 },
  },
  /** la culée : elle prolonge la chaussée (y = 6) de x = ±20 à ±34, entre z = −2,8 et 2,8, parapets compris */
  culee: { demiLargeur: DEMI_CULEE, xVille: RIVE + L_QUAI },
  /** ZONE DÉGAGÉE du quai pour les piles de blocs de S05 (rive ouest, côté nord) : 12 × 8, sol à y = 1,5 */
  quaiPiles: {
    centre: v3((ZONE_PILES.x0 + ZONE_PILES.x1) / 2, Y_QUAI, -(ZONE_PILES.z0 + ZONE_PILES.z1) / 2),
    /** étendue le long de X, le long de Z */
    taille: [ZONE_PILES.x1 - ZONE_PILES.x0, ZONE_PILES.z1 - ZONE_PILES.z0] as [number, number],
    x0: ZONE_PILES.x0,
    x1: ZONE_PILES.x1,
    z0: -ZONE_PILES.z1,
    z1: -ZONE_PILES.z0,
    y: Y_QUAI,
    /** le bloc qu'on peint en très gros plan (centre du dessous, au bord nord de la zone) et l'ouvrier au pinceau, à sa droite à l'écran */
    blocPeint: v3(-26, Y_QUAI, -13.7),
    peintre: v3(-24.9, Y_QUAI, -14.4),
    peintreLacet: -110,
  },
  /** cabines téléphoniques rouges (pied) et grues de quai (pied) */
  cabines: CABINES.map((c) => v3(c[0], c[1], -c[2])),
  grues: GRUES.map((g) => v3(g.s * (RIVE + 2.5), Y_QUAI, -g.z)),
  /** les parapets du pont : dessus à y = 6,6 ; le parapet SUD (z = 2,1 à 2,5) est celui du fond des plans */
  parapet: {
    y: Y_PARAPET,
    zSud: 2.3,
    zNord: -2.3,
    /** S01 : l'acheteur debout sur le trottoir sud (z de 1,5 à 2,1), contre le parapet, tourné vers la caméra, et la pancarte plantée sur le parapet */
    acheteur: v3(-7.8, Y_VILLE, 1.8),
    acheteurLacet: -80,
    pancarte: v3(-9.0, Y_PARAPET, 2.3),
    /** S03 : les deux hommes face à face contre le parapet sud (ils se serrent la main au-dessus de x = 0) */
    poigneeGauche: v3(-0.62, Y_VILLE, 1.8),
    poigneeDroite: v3(0.62, Y_VILLE, 1.8),
    valise: v3(0, Y_PARAPET, 2.3),
  },
  /** le bus : voies, hauteur de chaussée, trajet d'une rive à l'autre */
  bus: {
    y: Y_VILLE,
    zVersEst: -Z_VOIE,
    zVersOuest: Z_VOIE,
    lacetVersEst: 90,
    lacetVersOuest: -90,
    /** position sur la voie, u de 0 à 1 d'une ville haute à l'autre (x de −44 à +44 vers l'est ; l'inverse avec sens = −1) */
    voie: (u: number, sens: 1 | -1 = 1): V3 => [sens * (-44 + 88 * u), Y_VILLE, -sens * Z_VOIE],
    longueurTrajet: 88,
    dimensions: BUS,
  },
  /** direction du soleil (vecteur unitaire) et son azimut (0 = sud, 90 = est) */
  soleil: LOOK_LONDRES.sunDir,
  azimutSoleil: AZ_SOLEIL,
  looks: { londres: LOOK_LONDRES },
  /** look d'un plan : brume de distance reculée en grand recul (sinon le pont se noie) */
  look: (cam?: Cam): Look => {
    if (!cam) return LOOK_LONDRES;
    const d = dist(cam.pos, cam.target);
    return d < 20 ? LOOK_LONDRES : { ...LOOK_LONDRES, fogNear: LOOK_LONDRES.fogNear + (d - 20) * 0.7, fogFar: LOOK_LONDRES.fogFar + (d - 20) * 2 };
  },
  /** props d'ombres du Stage adaptées à la caméra */
  ombres: (cam: Cam): { shadowSize: number; shadowCenter: V3 } => {
    const d = dist(cam.pos, cam.target);
    if (d < 10) return { shadowSize: 10, shadowCenter: cam.target };
    return { shadowSize: Math.min(70, Math.max(16, d * 1.15)), shadowCenter: [cam.target[0] + (cam.target[0] - cam.pos[0]) * 0.2, 0, cam.target[2] + (cam.target[2] - cam.pos[2]) * 0.2] };
  },
  camS02,
  cameras: {
    /** S01, gros plan trois quarts : caméra sur la chaussée, l'acheteur et sa pancarte au parapet sud (à droite), le pont file en enfilade vers la rive est (point de fuite à gauche : c'est là que le bus s'éloigne), la tour d'horloge au fond */
    s01: { pos: [-13.9, 7.3, 0.9], target: [-7.96, 7.95, 1.73], fov: 50, bokeh: 1.2 } as Cam,
    /** S01, variante en travers du pont (prévoir l'acheteur en [−9, 6, 1.8], lacet −115) : le dôme et le soleil derrière lui, mais plus d'enfilade ni de bus */
    s01Soleil: { pos: [-13.2, 7.35, -1.6], target: [-8.6, 7.3, 2.0], fov: 40, bokeh: 1.4 } as Cam,
    /** S02, au ras de l'eau, presque de profil, sur la deuxième pile (x = −4,5) : la pile, deux demi-arches, le bus au-dessus */
    s02: camS02(-4.5),
    /** S03, rapproché : par-dessus le parapet nord, les deux hommes au parapet sud, la ville derrière */
    s03: { pos: [1.5, 7.6, -3.6], target: [0.2, 7.0, 1.8], fov: 50, bokeh: 1.2 } as Cam,
    /** S04, grand recul en enfilade trois quarts, depuis le quai ouest : tout le pont d'une rive à l'autre, le dôme et le soleil au fond */
    s04: { pos: [-32, 11, -27], target: [-2, 4, 5], fov: 64 } as Cam,
    /** S05, le démontage : trois quarts plus serré sur le pont */
    s05Pont: { pos: [-19, 8.5, -17], target: [-2, 4.4, 1.5], fov: 50 } as Cam,
    /** S05, très gros plan sur un bloc de la zone des piles (l'ouvrier au pinceau) */
    s05Bloc: { pos: [-27.2, 2.2, -16.2], target: [-25.9, 1.85, -13.7], fov: 30, bokeh: 2.4 } as Cam,
    /** S05, le quai : les piles de blocs au premier plan, le pont (ou ce qu'il en reste) et le soleil derrière */
    s05Quai: { pos: [-33.2, 4.6, -21.5], target: [-23.5, 2.4, -9.5], fov: 46 } as Cam,
  },
};
