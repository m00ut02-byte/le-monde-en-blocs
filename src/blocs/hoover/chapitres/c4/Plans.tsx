import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Look } from '../../../kit/Stage';
import { mixCam } from '../../../kit/camera';
import type { Cam, V3 } from '../../../kit/camera';
import { mixLook } from '../../../kit/saisons';
import { E, kf, noise } from '../../../../anim/motion';
import { GESTES as G, LUMIERE_MONDO, MondoGuide, versEcran } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { BETON_CLES, Humain, POUCE_CLES } from '../../../persos/Humain';
import { Canyon, Chantier, ColonneCoupe, LOOK_CHANTIER_CHALEUR, LOOK_STUDIO_COUPE, REPERES_CANYON as RC, REPERES_CHANTIER as RH, REPERES_COUPE_COLONNE as RK, dessusCouche } from '../../decors/index';
import { LigneMetres } from '../../habillage/index';
import { H, SHOTS, W, motDe } from '../../timing';

// C4 — S13 (coupe : le coulis remplit les tuyaux, pouce levé), S14 (accéléré : le barrage se finit, le lac monte),
// S15 (la légende : crépuscule bleu, puis la lumière revient, l'ouvrier dans la couche pleine n'a que la tête dehors,
// il en sort), S16 (le barrage aujourd'hui au couchant, étincelles, Mondo moment 4 jusqu'à la fin de marque).
// f = image GLOBALE partout ; tout est calé sur SHOTS / motDe.

/** caméra qui respire (jamais figée) */
const vit = (c: Cam, f: number, g: string, a: number): Cam => ({
  ...c,
  pos: [c.pos[0] + a * noise(g + 'x', f / 45), c.pos[1] + a * 0.7 * noise(g + 'y', f / 55), c.pos[2] + a * noise(g + 'z', f / 50)],
});

// ═════════════════════════════════ S13 — la pompe remplit les tuyaux de coulis ═════════════════════════════════
const S13 = SHOTS.S13;
/** le pouce se lève sur le second « béton » */
export const T_POUCE = motDe('L13', 'béton', 1);
/** le coulis entre sur « remplit » (un peu avant) et le dernier serpentin est plein juste avant le pouce */
export const T_REMPLIT = motDe('L13', 'remplit') - 22;
export const T_PLEIN = T_POUCE - 4;
/** gros plan du pouce : ouvrier ≈ 22 % de la largeur (y 550-1055), pompe à droite */
const CAM_POUCE: Cam = { pos: [3.6, 12.9, 8.4], target: [2.2, 10.9, -1.1], fov: 40, bokeh: 0.6 };
const camS13 = (f: number): Cam => {
  const u = kf(f, [[S13.from, 0], [T_PLEIN - 18, 1, E.linear]]);
  const c = RK.cameras.s13;
  // lente poussée vers la colonne (les serpentins qui se remplissent restent lisibles)…
  const p: V3 = [c.pos[0] + (c.target[0] - c.pos[0]) * 0.15 * u, c.pos[1] + (c.target[1] - c.pos[1]) * 0.15 * u, c.pos[2] + (c.target[2] - c.pos[2]) * 0.15 * u];
  // … puis poussée franche sur l'ouvrier et la pompe pour le pouce levé
  const k = kf(f, [[T_PLEIN - 18, 0], [T_POUCE + 4, 1, E.inOut]]);
  return vit(mixCam({ ...c, pos: p }, CAM_POUCE, k), f, 's13', 0.05);
};
export const PlanS13: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS13(f);
  const r = kf(f, [[T_REMPLIT, 0], [T_PLEIN, 1, E.linear]]);
  const l = f - S13.from;
  const t = T_POUCE - S13.from;
  const cles = { arme: t - (POUCE_CLES.leve - POUCE_CLES.arme), leve: t, fin: t + (POUCE_CLES.fin - POUCE_CLES.leve) };
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={LOOK_STUDIO_COUPE} frame={f} {...RK.ombres}>
        <ColonneCoupe f={f} froid={1} remplissage={r} />
        <Humain f={l} action="pouceLeve" tenue="ouvrier1931" variante="1" at={RK.ouvrier.at} yaw={RK.ouvrier.yaw} cles={cles} graine="c4ouv" />
      </Stage>
    </AbsoluteFill>
  );
};

// ═════════════════════════════════ S14 — le barrage se finit, le lac monte ═════════════════════════════════
const S14 = SHOTS.S14;
/** les colonnes atteignent le sommet (sommet du son « colonnes_montent » à 3,35 s du début du plan) */
export const T_SOMMET = S14.from + 2 + Math.round(3.35 * 30);
/** la façade se lisse (tours de prise, crête) juste après le sommet */
const T_LISSE = T_SOMMET - 4;
const camS14 = (f: number): Cam => {
  const u = kf(f, [[S14.from, 0], [S14.to, 1, E.linear]]);
  const c = RC.cameras.s14;
  // petite poussée et léger travelling vers la droite (accéléré)
  return vit({ ...c, pos: [c.pos[0] + 22 * u, c.pos[1] - 28 * u, c.pos[2] - 50 * u] }, f, 's14', 1.2);
};
export const PlanS14: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS14(f);
  const progres = kf(f, [[S14.from, 0.42], [T_SOMMET, 1, E.inOut]]);
  const lisse = kf(f, [[T_LISSE, 0], [T_LISSE + 26, 1, E.inOut]]);
  const lac = kf(f, [[S14.from, 0.25], [S14.to, 1, E.inOut]]);
  const t = kf(f, [[S14.from + 10, 0], [S14.to - 6, 1, E.inOut]]);
  const look = mixLook(RC.look('chaleur', cam), RC.look('couchant', cam), t);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={look} frame={f} {...RC.ombres(cam)}>
        <Canyon f={f} lac={lac} barrage={{ progres, lisse }} />
      </Stage>
    </AbsoluteFill>
  );
};

// ═════════════════════════════════ S15 — la légende démontée ═════════════════════════════════
const S15 = SHOTS.S15;
/** la lumière revient d'un coup sur « Impossible » */
export const T_LUMIERE = motDe('L15', 'Impossible');
/** la ligne « 1,50 M » part juste avant « qu'1,50 » et claque sur « m. » */
export const T_LIGNE = motDe('L15', "qu'1,50") - 2;
export const T_LIGNE_FIN = Math.max(T_LIGNE + 14, motDe('L15', 'm.') + 2);
/** clés du geste dansBeton (images GLOBALES) : il regarde à gauche, à droite, cligne ; « bah » ; il se hisse ; il enjambe */
export const BETON_S15 = (() => {
  const sort = motDe('L15', 'faisait') + 4;
  return { regarde: T_LUMIERE, hausse: sort - 12, sort, enjambe: sort + (BETON_CLES.enjambe - BETON_CLES.sort), debout: sort + (BETON_CLES.debout - BETON_CLES.sort) };
})();
/** couche pleine : seule la tête (et le casque) dépasse */
const SURFACE = dessusCouche(1);
const ENFONCE = 1.12;
const BORD = 0.5; // BETON_ENFONCE.bord : face intérieure du coffrage sud à z = 7,41
const AT_BETON: V3 = [RH.s15.planche[0], SURFACE, 7.41 - BORD];

/** crépuscule bleu de légende : soleil couché derrière le chantier (contre-jour), ciel bleu nuit, brume froide */
const LOOK_LEGENDE: Look = {
  ...LOOK_CHANTIER_CHALEUR,
  sunDir: [0.15, 0.1, -1],
  sunColor: '#8fa0e0',
  sunIntensity: 0.9,
  skyLight: '#4b5c9a',
  groundLight: '#232a48',
  hemiIntensity: 0.4,
  horizon: '#8c96d2',
  zenith: '#10163a',
  fog: '#39467e',
  fogNear: 18,
  fogFar: 140,
  exposure: 0.62,
  bloom: 0.45,
  vignette: 0.55,
  saturation: 0.05,
  contrast: 0.22,
  brumeCiel: 0.08,
};
/** caméra de la légende : basse, vers le nord, les ouvriers en silhouette sur les colonnes hautes contre le ciel */
const CAM_LEGENDE_A: Cam = { pos: [3.0, 5.2, 9.0], target: [-1, 4.0, -10], fov: 44, bokeh: 0.4 };
const CAM_LEGENDE_B: Cam = { pos: [2.5, 4.7, 6.8], target: [-1, 4.0, -10], fov: 43, bokeh: 0.4 };
/** cadre de S15 éclairé : plus large que REPERES_CHANTIER.cameras.s15, l'ouvrier à droite du centre, sa tête sous le FAUX */
const CAM_S15: Cam = { pos: [2.4, 2.6, 16.5], target: [0.6, 1.2, 6.9], fov: 36, bokeh: 0.8 };
/** quand il se relève sur la planche : recul, sa tête reste sous le FAUX, la planche au-dessus des sous-titres */
const CAM_S15_DEBOUT: Cam = { pos: [2.6, 3.4, 21], target: [0.7, 2.1, 7.2], fov: 36, bokeh: 0.6 };
const camS15 = (f: number): Cam => {
  if (f < T_LUMIERE) {
    const u = kf(f, [[S15.from, 0], [T_LUMIERE, 1, E.inOut]]);
    return vit(mixCam(CAM_LEGENDE_A, CAM_LEGENDE_B, u), f, 's15l', 0.08);
  }
  const u = kf(f, [[T_LUMIERE, 0], [BETON_S15.sort - 4, 1, E.linear]]);
  const c: Cam = { ...CAM_S15, pos: [CAM_S15.pos[0] - 0.2 * u, CAM_S15.pos[1], CAM_S15.pos[2] - 0.5 * u] };
  const k = kf(f, [[BETON_S15.sort - 4, 0], [BETON_S15.debout, 1, E.inOut]]);
  return vit(mixCam(c, CAM_S15_DEBOUT, k), f, 's15', 0.04);
};
/** silhouettes de la légende : sur les colonnes nord (dessus 3, 4,5 et 6 m) */
const SILHOUETTES: { at: V3; yaw: number; v: string; d: number }[] = [
  { at: [-1.6, 3, -8.6], yaw: 12, v: '0', d: 0 },
  { at: [-4.6, 3, -11.2], yaw: 35, v: '2', d: 17 },
  { at: [2.6, 3, -12.6], yaw: -30, v: '1', d: 31 },
];
/** lampes de chantier (halo chaud dans le crépuscule bleu) : sur la colonne nord, et sur un trépied planté dans la couche (sa flaque de lumière sur le béton luisant remplit le bas du cadre) */
const LAMPES: { at: V3; mat: number; force: number; portee: number }[] = [
  { at: [1.2, 3, -9.5], mat: 2.3, force: 10, portee: 18 },
  { at: [-1.6, SURFACE, -1.5], mat: 2.0, force: 14, portee: 12 },
];
const Lampe: React.FC<{ at: V3; mat: number; force: number; portee: number; f: number; i: number }> = ({ at, mat, force, portee, f, i }) => {
  // petit vacillement de la flamme (pur, déterministe)
  const v = 1 + 0.08 * noise('lampe' + i, f / 6);
  return (
    <group position={at}>
      <mesh position={[0, mat / 2, 0]}>
        <boxGeometry args={[0.1, mat, 0.1]} />
        <meshStandardMaterial color="#2a2018" roughness={0.9} />
      </mesh>
      <mesh position={[0.22, mat - 0.05, 0]}>
        <boxGeometry args={[0.3, 0.06, 0.06]} />
        <meshStandardMaterial color="#2a2018" roughness={0.9} />
      </mesh>
      <mesh position={[0.34, mat - 0.3, 0]}>
        <boxGeometry args={[0.22, 0.3, 0.22]} />
        <meshBasicMaterial color="#ffc46a" toneMapped={false} />
      </mesh>
      <pointLight position={[0.34, mat - 0.3, 0.3]} color="#ffb35a" intensity={force * v} distance={portee} decay={1.4} />
    </group>
  );
};

export const PlanS15: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS15(f);
  const legende = f < T_LUMIERE;
  // retour de la lumière : petit éclat (surexposition qui retombe en 6 images)
  const eclat = legende ? 0 : kf(f, [[T_LUMIERE, 1], [T_LUMIERE + 7, 0, E.out]]);
  const assombri = kf(f, [[S15.from, 0.55], [S15.from + 22, 1, E.inOut]]);
  const lookL = mixLook(LOOK_CHANTIER_CHALEUR, LOOK_LEGENDE, assombri);
  const look: Look = legende ? lookL : { ...LOOK_CHANTIER_CHALEUR, exposure: LOOK_CHANTIER_CHALEUR.exposure * (1 + 0.45 * eclat) };
  const cles = Object.fromEntries(Object.entries(BETON_S15).map(([k, v]) => [k, v - S15.from]));
  // la mesure de la couche, juste à côté de lui : du fond de la couche (dessus de l'ancienne levée) à la surface
  // (posée plus loin dans la couche, à gauche : elle reste entre y ≈ 700 et 1100, au-dessus des sous-titres)
  const bas = versEcran(cam, [-2.5, 0, -3]);
  const haut = versEcran(cam, [-2.5, SURFACE, -3]);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={look} frame={f} {...RH.ombres}>
        <Chantier f={f} coulee={1} fumee={legende ? 1 : 0.45} />
        {legende
          ? (
            <>
              {SILHOUETTES.map((s, i) => <Humain key={i} f={f + s.d} action="idle" tenue="ouvrier1931" variante={s.v} at={s.at} yaw={s.yaw} graine={`leg${i}`} />)}
              {LAMPES.map((l, i) => <Lampe key={i} {...l} f={f} i={i} />)}
            </>
          )
          : (
            <Humain
              f={f - S15.from}
              action="dansBeton"
              tenue="ouvrier1931"
              variante="2"
              at={AT_BETON}
              yaw={0}
              enfoncement={ENFONCE}
              cles={cles}
              cible={[0, 0.06, 0.6]}
              tourne={-20}
              graine="c4beton"
            />
          )}
      </Stage>
      {legende ? null : <LigneMetres f={f} bas={bas} haut={haut} debut={T_LIGNE} fin={T_LIGNE_FIN} cote="gauche" />}
    </AbsoluteFill>
  );
};

// ═════════════════════════════════ S16 — le barrage aujourd'hui ═════════════════════════════════
const S16 = SHOTS.S16;
/** les étincelles s'allument sur « durcir » */
export const T_DURCIR = motDe('L16', 'durcir');
/** Mondo surgit sur « tard », sourit sur « durcir » */
export const T_MONDO = motDe('L16', 'tard') + 2;
const camS16 = (f: number): Cam => {
  const u = kf(f, [[S16.from, 0], [S16.to, 1, E.inOut]]);
  return vit(mixCam(RC.cameras.s16, RC.cameras.s16Fin, u), f, 's16', 0.8);
};
const ECRAN_MONDO = { x: 842, y: 900, largeur: 225, tailleMax: 1 };
const propsMondoS16 = (f: number): MondoGuideProps => {
  const fin = S16.to + 60;
  return {
    f,
    cam: camS16,
    depuis: S16.from,
    ecran: ECRAN_MONDO,
    lumiere: LUMIERE_MONDO.soir,
    ombre: false,
    retard: 0.6,
    visible: f >= T_MONDO - 14,
    gestes: [
      G.surgir({ a: T_MONDO, de: [1.5, -0.3, 0], coucou: false }),
      G.regarder({ debut: T_MONDO, fin: T_DURCIR - 2, vers: [-10, 120, 60], tete: 0.6 }),
      G.exprimer({ debut: T_MONDO + 2, fin: T_DURCIR, expression: 'curieux', paupiere: 1 }),
      G.exprimer({ debut: T_DURCIR, fin, expression: 'joie', joues: true, paupiere: 2 }),
      G.hocher({ a: T_DURCIR + 4, fois: 2 }),
    ],
  };
};
export const PlanS16: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS16(f);
  const etincelles = kf(f, [[T_DURCIR - 4, 0], [T_DURCIR + 10, 1, E.out]]);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={RC.look('couchant', cam)} frame={f} {...RC.ombres(cam)}>
        <Canyon f={f} lac={1} barrage={{ lisse: 1, etincelles }} />
        <MondoGuide {...propsMondoS16(f)} />
      </Stage>
    </AbsoluteFill>
  );
};
