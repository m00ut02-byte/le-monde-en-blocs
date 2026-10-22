import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useCurrentFrame } from 'remotion';
import type { Look } from '../../kit/Stage';
import type { Cam, V3 } from '../../kit/camera';
import { worldMaterials } from '../../kit/World';
import { soleil } from '../../kit/saisons';
import { hash2 } from '../../kit/noise';
import { pixelTexture } from '../../kit/textures';
import { PlaqueTexte } from '../../mccurdy/decors/foire/commun';
import { Chantier, boites, matPeau, matVitre, ton } from './rue/commun';
import type { Boite, Peau } from './rue/commun';
import { COTE_NORD, COTE_SUD, DEMI_PLACE, FOND_PLACE, Z_PLACE, Z_SUD, facade, lots } from './rue/facades';
import { Bourrelet, FLAQUES, ORNIERES, geoFlaques, hauteurBoue, maillageBoue, matiereBoue, semisBoue, trottoirs } from './rue/boue';
import { BrumeBasse, CHARRETTE_BOUE, CharretteBoue, DrapeauJaune, PlanchesBoue, Reverbere } from './rue/elements';

// LA RUE BOUEUSE DE 1860 (S01, S03, S04, S06, S09, S10). Rue le long de X : boue en relief à y ≈ 0 de z = 2 à 14
// (ornières, flaques, paille, planches jetées), trottoirs de planches (dessus à 0,25) au nord (z 0…2) et au sud
// (z 14…16), façades basses de bois et de brique au nord (plan z = 0, vers +Z) et au sud (plan z = 16, vers −Z),
// réverbères à gaz, poteaux d'attache, charrette penchée. Au sud, en face de l'emplacement, une PLACE boueuse
// (|x| < 22, z 14…48) : c'est là que se posent les caméras de S01, S06, S09, S10 (vue vers le nord).
// La scène de la mule (S03) et du choléra (S04) est vers x = 44.

// —————————————————————————————— looks ——————————————————————————————
/** S03 : jour terne et boueux, ciel couvert gris-bleu, soleil voilé qui découpe encore les ombres. */
export const LOOK_RUE_JOUR: Look = {
  sunDir: soleil(35, 30),
  sunColor: '#efe4d0',
  sunIntensity: 2.1,
  skyLight: '#b4bccb',
  groundLight: '#5c4a38',
  hemiIntensity: 0.95,
  horizon: '#cfccc2',
  zenith: '#8794a8',
  fog: '#b9b2a4',
  fogNear: 30,
  fogFar: 240,
  exposure: 1.0,
  bloom: 0.25,
  vignette: 0.45,
  saturation: -0.08,
  contrast: 0.12,
  eau: { peu: '#5e5442', profond: '#2c2620', profondeur: 0.3, alphaPeu: 0.86, alphaProfond: 0.95, reflet: 0.55, refletTeinte: '#c4c8d0', refletNeutre: 0.4, rive: 0, ecumeForce: 0, vagues: 0.25, scintille: 0.35 },
};
/** S04 : crépuscule verdâtre et malade, ciel jaune-vert bas, brume, lanternes et fenêtres qui découpent. */
export const LOOK_MIASME: Look = {
  sunDir: soleil(-72, 4),
  sunColor: '#d6c47a',
  sunIntensity: 0.9,
  skyLight: '#6e8270',
  groundLight: '#3a3828',
  hemiIntensity: 0.85,
  horizon: '#b3b673',
  zenith: '#2c3a40',
  fog: '#8c955e',
  fogNear: 14,
  fogFar: 150,
  exposure: 1.12,
  bloom: 0.7,
  vignette: 0.55,
  saturation: -0.04,
  contrast: 0.12,
  etoiles: 0.04,
  eau: { peu: '#5e7a34', profond: '#26361c', profondeur: 0.3, alphaPeu: 0.9, alphaProfond: 0.96, reflet: 0.5, refletTeinte: '#b0b874', refletNeutre: 0.5, rive: 0, ecume: '#a8b45e', ecumeForce: 0, vagues: 0.08, scintille: 0.2 },
};
/** S06, S09 : fin d'après-midi chaude, soleil bas au sud-ouest, longues ombres dorées sur la boue luisante. */
export const LOOK_APRES_MIDI: Look = {
  sunDir: soleil(-48, 19),
  sunColor: '#ffcf96',
  sunIntensity: 3.1,
  skyLight: '#a6bede',
  groundLight: '#6a5038',
  hemiIntensity: 0.6,
  horizon: '#f2d2a6',
  zenith: '#6488c4',
  fog: '#e6c69e',
  fogNear: 40,
  fogFar: 360,
  exposure: 0.95,
  bloom: 0.4,
  vignette: 0.45,
  saturation: 0.05,
  contrast: 0.1,
  brumeCiel: 0.05,
  eau: { peu: '#6c5c46', profond: '#2e2820', profondeur: 0.3, alphaPeu: 0.85, alphaProfond: 0.95, reflet: 0.55, refletTeinte: '#e2cca4', refletNeutre: 0.35, rive: 0, ecumeForce: 0, vagues: 0.2, scintille: 0.8 },
};

// —————————————————————————————— repères de scène ——————————————————————————————
const XS = 44;
const yawRad = (d: number) => (d * Math.PI) / 180;
const MULE_S03 = { at: [44.2, -0.9, 8.6] as V3, yaw: -25 };
const avantMule: V3 = [Math.sin(yawRad(MULE_S03.yaw)), 0, Math.cos(yawRad(MULE_S03.yaw))];
const CHARRETTE_S03 = {
  at: [MULE_S03.at[0] - avantMule[0] * 3.25, 0, MULE_S03.at[2] - avantMule[2] * 3.25] as V3,
  yaw: (Math.atan2(-avantMule[2], avantMule[0]) * 180) / Math.PI,
  penche: 11,
  enfonce: 0.22,
};
const roueEnfoncee = (): Bourrelet => {
  const a = yawRad(CHARRETTE_S03.yaw), d = CHARRETTE_BOUE.largeur / 2 + 0.13;
  return { x: CHARRETTE_S03.at[0] + Math.sin(a) * d, z: CHARRETTE_S03.at[2] + Math.cos(a) * d, rx: 0.5, rz: 0.16, yaw: CHARRETTE_S03.yaw };
};
/** bourrelets par défaut : la mule embourbée de S03 et la roue enfoncée de la charrette */
export const BOURRELETS_DEFAUT: Bourrelet[] = [{ x: MULE_S03.at[0], z: MULE_S03.at[2], rx: 0.5, rz: 1.38, yaw: MULE_S03.yaw }, roueEnfoncee()];

const LAMPES: V3[] = [
  ...[-82.5, -67.5, -52.5, -37.5, -22.5, -7.5, 7.5, 22.5, 37.5, 52.5, 67.5, 82.5].map((x) => [x, 0.25, 1.72] as V3),
  ...[-90, -75, -60, -47.5, -30, 30, 47.5, 60, 75, 90].map((x) => [x, 0.25, 14.3] as V3),
];

// —————————————————————————————— construction (une fois par variante) ——————————————————————————————
type Facades = { geos: Partial<Record<Peau, THREE.BufferGeometry>>; vitres: THREE.BufferGeometry; chaudes: THREE.BufferGeometry; voletsO: THREE.BufferGeometry; voletsOS: THREE.BufferGeometry; voletsC: THREE.BufferGeometry; enseignes: Chantier['enseignes'] };
const cacheFacades = new Map<string, Facades>();
function construireFacades(saut: [number, number] | null): Facades {
  const cle = saut ? saut.join(',') : '-';
  const deja = cacheFacades.get(cle);
  if (deja) return deja;
  const ch = new Chantier();
  ch.repere(0, 1);
  for (const L of lots(COTE_NORD, 3, saut ?? undefined)) facade(ch, L);
  ch.repere(Z_SUD, -1);
  for (const L of lots(COTE_SUD, 11)) facade(ch, L);
  ch.repere(Z_PLACE, -1);
  for (const L of lots(FOND_PLACE, 23)) facade(ch, L);
  // arrière-plans : toits de la seconde rangée (nord et sud), deux clochers, palissades de la place
  const u = ch.peaux.uni;
  for (let i = 0; i < 26; i++) {
    const h = (k: number) => hash2(i, k, 991);
    const x = -115 + i * 9 + 3 * h(1), w = 6 + 6 * h(2), H = 5 + 7 * h(3);
    const pe = ch.peaux[(['rouge', 'sombre', 'creme', 'bois'] as Peau[])[Math.floor(h(4) * 4)]];
    const c = ton('#d8d0c4', 0.8 + 0.2 * h(8));
    pe.push({ a: [x, 0, -34 + 6 * h(5)], b: [x + w, H, -16 - 2 * h(6)], c });
    u.push({ a: [x - 0.2, H, -34.2 + 6 * h(5)], b: [x + w + 0.2, H + 0.3, -15.8 - 2 * h(6)], c: '#4a4440' });
    if (Math.abs(x) > DEMI_PLACE + 4 || h(7) < 0.3) pe.push({ a: [x, 0, 32 + 4 * h(5)], b: [x + w, H, 46 + 6 * h(6)], c });
  }
  for (const [cx, cz, s] of [[-34, -62, 1], [58, -84, 0.8], [-62, 70, 0.9]] as [number, number, number][]) {
    u.push({ a: [cx - 3 * s, 0, cz - 3 * s], b: [cx + 3 * s, 17 * s, cz + 3 * s], c: '#8a7e70' });
    for (let k = 0; k < 6; k++) u.push({ a: [cx - (2.4 - k * 0.38) * s, (17 + k * 2.2) * s, cz - (2.4 - k * 0.38) * s], b: [cx + (2.4 - k * 0.38) * s, (19.2 + k * 2.2) * s, cz + (2.4 - k * 0.38) * s], c: k % 2 ? '#3e4448' : '#4a5054' });
  }
  for (const s of [-1, 1]) for (let z = 25; z < Z_PLACE - 0.5; z += 1.2) u.push({ a: [s * DEMI_PLACE - (s > 0 ? 0.12 : 0), -0.2, z], b: [s * DEMI_PLACE + (s > 0 ? 0 : 0.12), 1.9 + 0.25 * hash2(Math.round(z * 3), s, 995), z + 1.15], c: hash2(Math.round(z * 3), s, 996) < 0.5 ? '#6a5a48' : '#5e5040' });
  // la place : abreuvoir, bois de charpente empilé, tonneaux
  u.push({ a: [-13, 0, 17.2], b: [-10, 0.7, 18.0], c: '#5e4e3c' }, { a: [-12.9, 0.55, 17.3], b: [-10.1, 0.66, 17.9], c: '#4a5a5a' });
  for (let k = 0; k < 5; k++) u.push({ a: [11 - k * 0.05, k * 0.22, 27], b: [15.5 + k * 0.05, k * 0.22 + 0.2, 28.6], c: k % 2 ? '#a08060' : '#8a6c4e' });
  for (const [x, z] of [[-16.5, 25.5], [-15.8, 26.4], [-17.1, 26.6]]) u.push({ a: [x - 0.28, 0, z - 0.28], b: [x + 0.28, 0.85, z + 0.28], c: '#6a4a30' });
  const g: Partial<Record<Peau, THREE.BufferGeometry>> = {};
  for (const p of ['bois', 'rouge', 'creme', 'sombre', 'uni'] as Peau[]) if (ch.peaux[p].length) g[p] = boites(ch.peaux[p]);
  const r: Facades = { geos: g, vitres: boites(ch.vitres), chaudes: boites(ch.chaudes), voletsO: boites(ch.voletsO), voletsOS: boites(ch.voletsOS), voletsC: boites(ch.voletsC), enseignes: ch.enseignes };
  cacheFacades.set(cle, r);
  return r;
}

type Sol = { boue: THREE.BufferGeometry; semis: THREE.BufferGeometry; trottoirs: THREE.BufferGeometry };
const cacheSol = new Map<string, Sol>();
function construireSol(b: Bourrelet[]): Sol {
  const cle = JSON.stringify(b);
  let s = cacheSol.get(cle);
  if (!s) cacheSol.set(cle, (s = { boue: maillageBoue(b), semis: boites(semisBoue(b)), trottoirs: boites(trottoirs()) }));
  return s;
}
let geoEau: THREE.BufferGeometry | null = null;
let geoLentilles: THREE.BufferGeometry | null = null;
let matLentilles: THREE.MeshStandardMaterial | null = null;
function lentilles(): THREE.MeshStandardMaterial {
  if (!matLentilles) {
    const t = pixelTexture(32, 32, (x, y) => {
      const n = hash2(x >> 1, y >> 1, 997) * 0.6 + hash2(x >> 2, y >> 2, 998) * 0.4;
      if (n < 0.5) return null;
      return ['#6e7e2e', '#8a9a3a', '#5a6a28', '#9aaa48'][Math.floor(hash2(x, y, 999) * 4)];
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.NearestFilter;
    matLentilles = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, roughness: 0.6, metalness: 0, envMapIntensity: 0.4 });
  }
  return matLentilles;
}

// —————————————————————————————— composant ——————————————————————————————
export type PropsRue = {
  /** image (réverbères qui vacillent, brume, drapeau) ; défaut : image courante */
  f?: number;
  /**
   * true : zone x −26…26, z −18…0 laissée VIDE (hôtel, îlot) ; [x0, x1] : vide seulement de x0 à x1 (la rue comble le
   * reste avec ses façades aux bornes −26, −18, −10, ±3,5, 10, 18, 26). Le trottoir devant reste.
   */
  emplacement?: boolean | [number, number];
  /** 0…1 (S04) : flaques qui montent et verdissent (lentilles), brume basse jaune-vert, volets clos, drapeau jaune */
  malade?: number;
  /** 0 = jour ; 1 = réverbères et fenêtres allumés (S04) */
  allume?: number;
  /** x autour duquel (±26) les réverbères allumés éclairent vraiment (défaut 44, la scène S03 / S04) */
  lumieresX?: number;
  /** la charrette penchée de S03 (défaut true) */
  charrette?: boolean;
  /** bourrelets de boue autour de ce qui est embourbé (défaut : la mule et la roue de S03) */
  bourrelets?: Bourrelet[];
};

export const RueBoueuse: React.FC<PropsRue> = ({ f, emplacement = false, malade = 0, allume = 0, lumieresX = XS, charrette = true, bourrelets = BOURRELETS_DEFAUT }) => {
  const courant = useCurrentFrame();
  const t = f ?? courant;
  const saut: [number, number] | null = emplacement === true ? [-26, 26] : emplacement ? emplacement : null;
  const F = construireFacades(saut);
  const sol = construireSol(bourrelets);
  geoEau ??= geoFlaques(FLAQUES);
  geoLentilles ??= geoFlaques(FLAQUES, 1.18, false);
  const m = Math.max(0, Math.min(1, malade));
  const a = Math.max(0, Math.min(1, allume));
  const chaude = matVitre(true);
  chaude.emissiveIntensity = 2.2 * a;
  const niveauEau = -0.09 + 0.12 * m;
  const malades = m > 0.5;
  // sol lointain sous tout le décor (y = −0,6), emplacement compris (rien d'autre n'y est posé)
  const sols = useMemo(() => {
    const pieces: [number, number, number, number][] = [];
    pieces.push([-400, 400, -400, 400]);
    return pieces;
  }, []);
  return (
    <group>
      <mesh geometry={sol.boue} material={matiereBoue()} receiveShadow />
      <mesh geometry={sol.semis} material={matPeau('uni')} receiveShadow castShadow />
      <mesh geometry={sol.trottoirs} material={matPeau('bois')} receiveShadow castShadow />
      {sols.map(([x0, x1, z0, z1], i) => (
        <mesh key={i} position={[(x0 + x1) / 2, -0.6, (z0 + z1) / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[x1 - x0, z1 - z0]} />
          <meshStandardMaterial color="#3a2e24" roughness={1} />
        </mesh>
      ))}
      {(Object.keys(F.geos) as Peau[]).map((p) => (
        <mesh key={p} geometry={F.geos[p]} material={matPeau(p)} castShadow receiveShadow />
      ))}
      <mesh geometry={F.vitres} material={matVitre(false)} receiveShadow />
      <mesh geometry={F.chaudes} material={chaude} receiveShadow />
      <mesh geometry={F.voletsO} material={matPeau('bois')} castShadow receiveShadow />
      {malades ? <mesh geometry={F.voletsC} material={matPeau('bois')} castShadow receiveShadow /> : <mesh geometry={F.voletsOS} material={matPeau('bois')} castShadow receiveShadow />}
      {F.enseignes.map((e, i) => (
        <PlaqueTexte key={i} texte={e.texte} at={e.at} h={e.h} rot={[0, e.lacet, 0]} o={{ fond: null, encre: e.encre, marge: 2 }} panneau={e.panneau} bordPanneau={0.1} />
      ))}
      {LAMPES.map((p, i) => (
        <Reverbere key={i} at={p} allume={a} f={t} graine={i} lumiere={Math.abs(p[0] - lumieresX) < 26} />
      ))}
      <PlanchesBoue />
      {charrette ? <CharretteBoue at={CHARRETTE_S03.at} yaw={CHARRETTE_S03.yaw} penche={CHARRETTE_S03.penche} enfonce={CHARRETTE_S03.enfonce} /> : null}
      {/* flaques : eau du kit (couleur du look), lentilles vert-de-gris quand la rue est malade */}
      <mesh geometry={geoEau} material={worldMaterials().water} position={[0, niveauEau, 0]} receiveShadow renderOrder={1} />
      {m > 0.3 ? <mesh geometry={geoLentilles} material={lentilles()} position={[0, niveauEau + 0.006, 0]} receiveShadow /> : null}
      <BrumeBasse force={m} f={t} x0={lumieresX - 24} x1={lumieresX + 30} />
      {m > 0.3 ? <DrapeauJaune at={DRAPEAU.at} f={t} lacet={DRAPEAU.lacet} /> : null}
    </group>
  );
};

const DRAPEAU = { at: [50.6, 4.75, 0.04] as V3, lacet: 0 };

// —————————————————————————————— repères et caméras ——————————————————————————————
const cam = (pos: V3, target: V3, fov: number, extra: Partial<Cam> = {}): Cam => ({ pos, target, fov, ...extra });

export const REPERES_RUE = {
  ySol: 0,
  yTrottoir: 0.25,
  /** hauteur de la boue (quantifiée, celle du maillage par défaut) */
  hauteur: (x: number, z: number) => hauteurBoue(x, z, BOURRELETS_DEFAUT),
  rue: { z0: 2, z1: 14, trottoirNord: [0, 2] as [number, number], trottoirSud: [14, Z_SUD] as [number, number], facadeNord: 0, facadeSud: Z_SUD },
  place: { demiX: DEMI_PLACE, z0: 14, z1: Z_PLACE },
  emplacement: { x0: -26, x1: 26, z0: -18, z1: 0 },
  ornieres: ORNIERES,
  flaques: FLAQUES,
  lampes: LAMPES,
  /** x de la scène de la mule et du choléra */
  scene: XS,
  s03: {
    /** la Mule embourbée : pivot à 0,9 sous la boue */
    mule: MULE_S03,
    charrette: CHARRETTE_S03,
    /** pied de la pancarte (point où le piquet entre dans la boue), lacet en degrés */
    pancarte: { at: [45.0, 0, 10.1] as V3, lacet: -12 },
    /** le planteur, à droite de sa pancarte (vu de la caméra s03), tourné vers elle */
    planteur: { at: [45.85, 0, 9.75] as V3, yaw: -80 },
  },
  s04: { passant: { at: [42.5, 0.25, 1.15] as V3, yaw: 90 }, drapeau: DRAPEAU },
  s06: {
    /** MaisonBois au départ (avance 0), elle roule vers +X dans la rue, face sud vers la place */
    maison: { at: [-5, 0, 8] as V3, avance: [0, 4] as [number, number] },
  },
  looks: { jour: LOOK_RUE_JOUR, miasme: LOOK_MIASME, apresMidi: LOOK_APRES_MIDI },
  cameras: {
    /** la mule enfoncée au premier plan, la pancarte et le planteur derrière à droite, charrette penchée au fond */
    s03: cam([44.9, 2.0, 15.3], [44.4, 0.85, 9.2], 54),
    /** plus large : rue, façades nord, mule et charrette */
    s03Large: cam([48.5, 2.6, 15.2], [43.5, 1.6, 6.5], 52),
    /** enfilade vers l'est au crépuscule : flaques vertes devant, brume, volets, drapeau, réverbères */
    s04: cam([37.2, 1.6, 12.6], [47.5, 2.1, 4.0], 52),
    /** la maison qui roule, vue depuis la place (face sud, grande fenêtre) */
    s06: cam([1.2, 2.8, 25], [-0.6, 2.3, 8], 50),
    /** l'hôtel (ou l'îlot) depuis la place, contre-plongée */
    s01: cam([3, 1.4, 25], [0, 8.5, 0], 54),
    /** l'îlot de Lake Street entier, plus haut et plus loin */
    s09: cam([-5, 2.6, 31], [0, 6.5, 0], 58),
    /** le perron de l'hôtel, à hauteur d'homme */
    s10: cam([2.3, 1.55, 6.6], [0, 1.6, 0.6], 46),
    /** contrechamp vers le sud : la place, ses façades du fond */
    contrechamp: cam([0, 1.7, 3], [0, 2.4, 30], 50),
  },
  /** zone d'ombres conseillée */
  ombres: (c: Cam) => ({ shadowSize: Math.max(12, Math.min(60, Math.hypot(c.pos[0] - c.target[0], c.pos[2] - c.target[2]) * 1.4)), shadowCenter: c.target }),
};
export type { Bourrelet };
