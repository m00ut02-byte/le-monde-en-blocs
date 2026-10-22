import React, { useMemo } from 'react';
import * as THREE from 'three';
import { AbsoluteFill, getInputProps } from 'remotion';
import { GOLDEN_HOUR, Look, Stage } from '../../kit/Stage';
import { VoxelWorld } from '../../kit/World';
import { applyCam, Cam, V3 } from '../../kit/camera';
import { Castor } from '../../castor/Castor';
import { Lettrage } from '../c/lettres';
import { Logotype } from '../c/Logotype';
import { Mascotte } from '../c/Mascotte';
import { MARQUE } from '../c/palette';
import { Ciel, CielAube, Grue, Lave, Nuage, Nuages, Panache, Soleil, Ville } from './Decor';
import { CAM_X, CAM_Y, CAM_Z, getMondeBanniere, getPerchoir, GRUE, SURFACE } from './monde';

// Bannière YouTube de la chaîne « LE MONDE EN BLOCS » (2560 × 1440).
// L'idée : le jour se lève sur le monde en blocs (« À demain ! »). Mondo flotte devant le soleil levant —
// la planète bleue sur le disque jaune, comme sur la photo de profil — au-dessus d'un bras de mer ; autour,
// les sujets de la chaîne : montagne et forêt, barrage de castors, pyramide, ville et grue, volcan.
// Tout ce qui se lit tient dans la zone sûre de 1546 × 423 px au centre (téléphone) ; le reste est du décor.
// Couleurs : bleu nuit de la marque (le texte est posé dessus), jaune du soleil, halo ambre serré.

export const L = 2560, H = 1440;
/** Zone visible sur tous les appareils (téléphone) et bandes des autres appareils. */
export const ZONE = { x: 507, y: 508, l: 1546, h: 423 };
const FOV = 30;
/** Focale en pixels : 1 bloc à la distance d mesure F / d pixels. */
const F = H / 2 / Math.tan((FOV * Math.PI) / 360);
/**
 * Ligne d'horizon dans l'image. La mer s'arrête ≈ 14 px plus bas (≈ 959) : elle est SOUS la bande centrale
 * (508 → 931), qui ne montre donc que du ciel, sans liseré d'eau au ras du bord.
 */
const HORIZON = 945;

const CAM: Cam = (() => {
  const pos: V3 = [CAM_X, CAM_Y, CAM_Z];
  const pente = (HORIZON - H / 2) / F;
  return { pos, target: [CAM_X, CAM_Y + pente * 100, CAM_Z - 100], fov: FOV };
})();

const scratch = new THREE.PerspectiveCamera();
/** Direction (monde) du rayon qui passe par le pixel (px, py) de l'image. */
function rayon(px: number, py: number): V3 {
  applyCam(scratch, CAM, L / H);
  const v = new THREE.Vector3((px / L) * 2 - 1, 1 - (py / H) * 2, 0.5).unproject(scratch).sub(scratch.position).normalize();
  return [v.x, v.y, v.z];
}
/** Point du monde vu au pixel (px, py), à la distance d de la caméra. */
const point = (px: number, py: number, d: number): V3 => {
  const r = rayon(px, py);
  return [CAM.pos[0] + r[0] * d, CAM.pos[1] + r[1] * d, CAM.pos[2] + r[2] * d];
};

/**
 * Mondo (centre et diamètre en pixels ; lacet = regard tourné vers le titre) et le soleil derrière lui (centre,
 * rayon) : un vrai disque, dont l'anneau dépasse tout autour de la planète. Le tout tient dans la zone sûre.
 */
const MONDO = { x: 808, y: 718, d: 320, lacet: 12 };
const SOLEIL = { x: 804, y: 764, r: 232 };
/** Bord gauche du bloc de texte (contour compris). */
const TEXTE_X = 1104;

// Les teintes du ciel sont celles qui RESSORTENT, après l'étalonnage « film » du plateau, au bleu nuit de la
// marque (mesuré sur le rendu : zénith #09132F, derrière le titre #17244C, horizon #25356C) ; halo ambre
// #F5B437 au ras du disque, qui s'éteint en orange vers 420 px du centre du soleil.
const CIEL: Ciel = {
  bas: '#3b466b',
  milieu: '#353e5e',
  haut: '#21283c',
  lueur1: '#ffa038',
  lueur2: '#f47a34',
  bande: '#c4683c',
  gain1: 0.9,
  portee1: 0.02,
  gain2: 0.85,
  portee2: 0.041,
  gainBande: 0.6,
  largeurBande: 0.1,
  hauteurBande: 0.022,
  etoiles: 1.0,
};

/** Réglages d'essai (--props='{"essai":{…}}') : halo général, lampe de Mondo (intensité, teinte), contre-jours, soleil, ambiance. */
type Essai = { bloom?: number; lampe?: number; teinte?: string; rim?: number; soleil?: number; hemi?: number };

/** `soleil` = direction du disque dans le ciel ; `lumiere` = la même, un peu relevée, pour que le sol prenne la lumière. */
const lookAube = (lumiere: V3, essai: Essai = {}): Look => ({
  ...GOLDEN_HOUR,
  sunDir: lumiere,
  sunColor: '#ffb066',
  sunIntensity: essai.soleil ?? 3.6,
  skyLight: '#8fa6ff',
  groundLight: '#4a4058',
  hemiIntensity: essai.hemi ?? 0.85,
  horizon: '#4a5688',
  zenith: '#1c2c60',
  fog: '#565f86',
  fogNear: 110,
  fogFar: 520,
  exposure: 1.0,
  bloom: essai.bloom ?? 0.14,
  vignette: 0.4,
  saturation: 0.08,
  contrast: 0.06,
  feuillage: 0,
  etoiles: 0,
  eau: { peu: '#3f8f9a', profond: '#0b1e44', refletTeinte: '#a79cc8', refletNeutre: 0.35, lisiere: '#1a1f38' },
});

/**
 * Nuages : trois cumulus en blocs, posés « à l'écran » (pixel visé = centre de la base, largeur en pixels).
 * Aucun au-dessus du titre (x 1104 → 1957).
 */
function faireNuages(soleil: V3): Nuage[] {
  const liste: [px: number, py: number, largeur: number, dist: number, graine: number][] = [
    [330, 270, 520, 800, 3],
    [2100, 330, 430, 760, 11],
    [905, 190, 300, 900, 7],
  ];
  const mix = (a: string, b: string, t: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;
  return liste.map(([px, py, largeur, dist, graine]) => {
    const r = rayon(px, py);
    const proche = Math.exp(-Math.acos(Math.min(1, r[0] * soleil[0] + r[1] * soleil[1] + r[2] * soleil[2])) / 0.55);
    return {
      at: point(px, py, dist),
      largeur: (largeur * dist) / F,
      graine,
      // dessous ambre près du soleil, mauve au loin ; faces bleu nuit ; liseré chaud côté soleil
      dessous: mix('#75667c', '#e09458', proche),
      face: '#343d5c',
      soleil: mix('#3a3f5c', '#8a6a66', Math.min(1, proche * 1.3)),
      ombre: '#2c3450',
      dessus: '#232a42',
      cote: px < SOLEIL.x ? 1 : -1,
    };
  });
}

const Scene: React.FC<{ brut?: boolean; sansCastor?: boolean; essai?: Essai }> = ({ brut, sansCastor, essai = {} }) => {
  const monde = getMondeBanniere();
  const perchoir = getPerchoir();
  const { soleil, look, nuages, centre, lacet } = useMemo(() => {
    const s = rayon(SOLEIL.x, SOLEIL.y);
    const lumiere: V3 = [s[0], 0.15, s[2]];
    // Mondo mesure 1,5 bloc : la distance qui lui donne le diamètre voulu à l'image
    const c = point(MONDO.x, MONDO.y, (1.5 * F) / MONDO.d);
    const face = (Math.atan2(CAM.pos[0] - c[0], CAM.pos[2] - c[2]) * 180) / Math.PI;
    return { soleil: s, look: lookAube(lumiere, essai), nuages: faireNuages(s), centre: c, lacet: face };
  }, []);
  const pc = perchoir.castor;
  return (
    <Stage width={L} height={H} cam={CAM} look={look} shadowSize={235} shadowCenter={[CAM_X, 10, 205]} frame={12} raw={brut}>
      <CielAube ciel={CIEL} soleil={soleil} rayon={Math.atan(SOLEIL.r / F)} centre={CAM.pos} />
      <Soleil dir={soleil} depuis={CAM.pos} rayon={Math.atan(SOLEIL.r / F)} />
      <Nuages nuages={nuages} />
      <VoxelWorld grid={monde.grid} />
      {/* la mer continue jusqu'à l'horizon, au-delà de la grille */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[CAM_X, SURFACE - 0.02, -2000]}>
        <planeGeometry args={[9000, 4000]} />
        <meshBasicMaterial color="#27386e" />
      </mesh>
      {/* débouchage : une lumière bleue de face, sans ombres, pour que les masses à contre-jour ne tombent pas au noir */}
      <directionalLight position={[CAM_X + 60, CAM_Y + 80, CAM_Z + 200]} color="#7f95e8" intensity={0.55} />
      <Ville immeubles={monde.immeubles} />
      <Grue at={monde.grue} h={GRUE.h} fleche={GRUE.fleche} contre={GRUE.contre} />
      <Lave cellules={monde.lave} cratere={monde.cratere} />
      <Panache at={monde.cratere} />
      {/* premier plan (coin bas-gauche) : un castor sur un bout de barrage regarde le jour se lever */}
      {sansCastor ? null : (
        <>
          <VoxelWorld grid={perchoir.grid} position={perchoir.position} />
          <Castor f={38} action="idle" at={pc} yaw={52} taille={1.8} graine="banniere" regard={[0.35, 0.55]} />
          <pointLight position={[pc[0] + 2.2, pc[1] + 2.4, pc[2] + 3]} color="#b8c4ff" intensity={20} decay={2} distance={10} />
        </>
      )}
      {/* Mondo : éclairé comme en studio (lampe en haut à gauche, débouchage bleu, deux contre-jours du soleil).
          La lampe est un peu jaune-vert et le halo général (bloom) très faible : sinon le bleu vire au violet.
          Contrôlé à la pipette : la plaque du visage tombe sur #2B6FED (marque : #2B6FF2). */}
      <Mascotte f={0} vie={false} expression="joie" joues regard={[1, 0]} at={[centre[0], centre[1] - 0.75, centre[2]]} hauteur={0} rot={[2, lacet + MONDO.lacet, -5]} />
      <pointLight position={[centre[0] - 1.1, centre[1] + 1.1, centre[2] + 2.5]} color={essai.teinte ?? '#eaffc8'} intensity={essai.lampe ?? 30} decay={2} distance={7} />
      <pointLight position={[centre[0] + 1.7, centre[1] - 0.2, centre[2] + 2.3]} color="#8fd0ff" intensity={6} decay={2} distance={7} />
      <pointLight position={[centre[0] - 1.5, centre[1] + 0.9, centre[2] - 1.3]} color="#ffb060" intensity={essai.rim ?? 6} decay={2} distance={5} />
      <pointLight position={[centre[0] + 1.5, centre[1] + 0.9, centre[2] - 1.3]} color="#ffb060" intensity={essai.rim ?? 6} decay={2} distance={5} />
    </Stage>
  );
};

// ---------------------------------------------------------------------------------------------
// Le texte (2D, pixels nets) : logotype + slogan, dans la zone sûre
// ---------------------------------------------------------------------------------------------

/**
 * Slogan : même promesse que « CHAQUE JOUR, UN FAIT ÉTONNANT », en 25 signes — il tient sous le logotype en
 * pixels de 5 (le lettrage de la chaîne n'a pas de virgule). Les `SLOGAN_FORT` derniers mots sont en jaune.
 * Il est posé sur une plaque bleu nuit (comme les étiquettes de la planche de marque) : crème sur nuit = 16:1.
 */
export const SLOGAN = 'UN FAIT ÉTONNANT PAR JOUR';
const SLOGAN_FORT = 2;

const Texte: React.FC = () => {
  // logotype : pixel de lettre de 16 → capitales de 112 px (28 px sur un téléphone), 832 px de large
  const px = 16, contour = 7, relief = 7, largeur = 52 * px + 2 * contour + relief;
  const mots = SLOGAN.split(' ');
  const coin = 5;
  return (
    <div style={{ position: 'absolute', left: TEXTE_X, top: ZONE.y + 32, display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
      {/* un halo sombre derrière les lettres : le bord du halo du soleil ne mange pas « LE » ni « EN » */}
      <div style={{ filter: 'drop-shadow(0 0 20px rgba(14,24,54,0.6)) drop-shadow(0 0 6px rgba(14,24,54,0.5))' }}>
        <Logotype px={px} mascotte={false} fond="sombre" />
      </div>
      {/* slogan : mot par mot, justifié dans une plaque de la largeur du logotype (coins en pixel) */}
      <div
        style={{
          marginTop: 5,
          width: largeur,
          boxSizing: 'border-box',
          padding: '5px 16px 9px',
          background: MARQUE.nuit,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          clipPath: `polygon(${coin}px 0, calc(100% - ${coin}px) 0, calc(100% - ${coin}px) ${coin}px, 100% ${coin}px, 100% calc(100% - ${coin}px), calc(100% - ${coin}px) calc(100% - ${coin}px), calc(100% - ${coin}px) 100%, ${coin}px 100%, ${coin}px calc(100% - ${coin}px), 0 calc(100% - ${coin}px), 0 ${coin}px, ${coin}px ${coin}px)`,
        }}
      >
        {mots.map((m, i) => (
          <Lettrage key={i} texte={m} px={5} couleur={i >= mots.length - SLOGAN_FORT ? MARQUE.jaune : MARQUE.creme} />
        ))}
      </div>
    </div>
  );
};

const Guides: React.FC = () => (
  <>
    {[
      [0, ZONE.y, L, ZONE.h, '#ff4d6d'],
      [(L - 1855) / 2, ZONE.y, 1855, ZONE.h, '#ffd84a'],
      [ZONE.x, ZONE.y, ZONE.l, ZONE.h, '#5cf2a0'],
    ].map(([x, y, l, h, c], i) => (
      <div key={i} style={{ position: 'absolute', left: x as number, top: y as number, width: l as number, height: h as number, boxSizing: 'border-box', border: `3px dashed ${c}` }} />
    ))}
  </>
);

/**
 * Options de contrôle : --props='{"guides":true}' trace les zones, '{"sansTexte":true}' le décor seul,
 * '{"brut":true}' sans effets, '{"sansCastor":true}' sans le premier plan, '{"essai":{…}}' pour régler la lumière.
 */
export const MarqueBanniere: React.FC = () => {
  const props = getInputProps() as { guides?: boolean; brut?: boolean; sansTexte?: boolean; sansCastor?: boolean; essai?: Essai };
  return (
    <AbsoluteFill style={{ background: MARQUE.nuit }}>
      <Scene brut={props.brut} sansCastor={props.sansCastor} essai={props.essai} />
      {props.sansTexte ? null : <Texte />}
      {props.guides ? <Guides /> : null}
    </AbsoluteFill>
  );
};
