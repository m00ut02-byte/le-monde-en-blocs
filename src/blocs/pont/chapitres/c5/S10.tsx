import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { mixCam } from '../../../kit/camera';
import { E, kf } from '../../../../anim/motion';
import { Humain, mainsHumain, versMonde } from '../../../persos/Humain';
import type { Etape } from '../../../persos/Humain';
import { Cubes } from '../../../pyramide/objets';
import type { Cube } from '../../../pyramide/objets';
import { Arizona, REPERES_ARIZONA as RA } from '../../decors/Arizona';
import { Pont } from '../../decors/Pont';
import { Bateau } from '../../objets/index';
import { ETIQUETTE_FLECHE_IMPACT, EtiquetteTrajet, TAMPON_CLAQUE, TEXTES, TamponAnnee } from '../../habillage/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { Appoint, BELVEDERE as B, Belvedere, CAM_ESSAI, LOOK_S10, TEINTE_PONT, lookPour } from './commun';

// S10 — LA CARTE POSTALE (L10 « Trois ans plus tard, le pont de Londres enjambe un lac d'Arizona. »).
// Depuis un belvédère de la rive est, au couchant : le pont gris de Londres file en enfilade sur l'eau turquoise, le
// soleil doré dans l'axe, palmiers, roche rouge au fond. Au premier plan l'acheteur pose devant « son » pont, ravi ;
// des touristes le photographient (flashs, déclics) ; un petit bateau sort de sous une arche. La caméra monte doucement.

const S = SHOTS.S10;

// ——— les instants (images GLOBALES) ———
/** le tampon « 1971 » claque sur « Trois ans plus tard » */
export const TAMPON = motDe('L10', 'ans') + 2;
/** « LONDRES » tombe sur « Londres », « → ARIZONA » se déplie sur « d'Arizona » */
export const ETIQUETTE = motDe('L10', 'Londres');
export const ARIZONA_DEPLIE = motDe('L10', "d'Arizona");
/** il saute de joie sur « enjambe » */
const SAUT = motDe('L10', 'enjambe') - 2;
/** les flashs des touristes : [image, touriste] */
export const FLASHS: [number, number][] = [
  [S.from + 16, 0],
  [motDe('L10', 'pont') + 1, 1],
  [motDe('L10', 'Londres') + 9, 0],
  [motDe('L10', 'un') + 2, 2],
  [motDe('L10', 'lac') + 3, 1],
  [ARIZONA_DEPLIE + 12, 0],
  [ARIZONA_DEPLIE + 20, 2],
];
/** le bateau : il sort de sous l'arche (image où sa proue passe le parapet sud) */
const BATEAU_X = 8.5;
const BATEAU_Z0 = -9;
const BATEAU_V = 0.27;
export const BATEAU_SORT = S.from + Math.round((2.5 - BATEAU_Z0) / BATEAU_V);

// ——— la caméra : au-dessus du belvédère, en légère plongée (l'eau turquoise se voit, les gens tiennent le bas du
//     cadre, le pont le tiers central) ; elle monte et avance doucement (ouverture) ———
const CAM_0: Cam = { pos: [41.6, 6.9, 26.9], target: [-2, -0.5, 0.2], fov: 41, bokeh: 0.3, focus: 24 };
const CAM_1: Cam = { pos: [40.4, 7.7, 26.3], target: [-2, -1.4, 0.2], fov: 41, bokeh: 0.3, focus: 26 };
export const camS10 = (f: number): Cam => {
  const c = mixCam(CAM_0, CAM_1, kf(f, [[S.from, 0], [S.from + 70, 0.86, E.out], [S.to, 1]]));
  return { ...c, pos: [c.pos[0], c.pos[1] + 0.02 * Math.sin(f / 13), c.pos[2] + 0.03 * Math.sin(f / 17)] };
};

// ——— l'acheteur : il pose devant son pont, de trois quarts ———
const ACHETEUR: V3 = [34.35, B.y, 21.75];
const LACET_ACHETEUR = 98;
/** il lève le visage vers la caméra (elle est en plongée : sans cela le bord du chapeau lui cache les yeux) */
const REGARD_ACHETEUR: [number, number] = [0.5, 1.6];
const SUITE: Etape[] = [
  { de: 0, action: 'frotteMains', tourne: -30 },
  { de: SAUT - S.from - 9, action: 'sauteJoie', instants: [9, 36], fondu: 6 },
  { de: SAUT - S.from + 58, action: 'frotteMains', tourne: -30, fondu: 10 },
];

// ——— les touristes : de dos ou de trois quarts dos, au garde-corps, l'appareil à l'œil ———
type Touriste = { at: V3; yaw: number; tenue: 'chercheur' | 'explorateur' | 'habitant'; graine: string; retard: number; taille: number; cote: 1 | -1 };
const TOURISTES: Touriste[] = [
  { at: [34.3, B.y, 23.85], yaw: -106, tenue: 'explorateur', graine: 'tina', retard: 0, taille: 0.96, cote: 1 },
  { at: [34.35, B.y, 23.1], yaw: -116, tenue: 'chercheur', graine: 'bob', retard: 9, taille: 1.02, cote: -1 },
  // un troisième en bas, sur la promenade, au bord de l'eau
  { at: [16.2, RA.rives.yPromenade, 11.2], yaw: -150, tenue: 'habitant', graine: 'ray', retard: 17, taille: 1.0, cote: 1 },
];
/** l'appareil photo (boîtier, objectif, viseur) tenu devant le visage ; `eclair` 0 → 1 = le flash */
function appareil(t: Touriste, l: number, eclair: number): { cubes: Cube[]; flash: V3 } {
  const q = { f: l + 40 - t.retard, action: 'chercheBloc' as const, at: t.at, yaw: t.yaw, taille: t.taille, graine: t.graine, cote: t.cote, cles: { un: 6, deux: 100000, trouve: 200000 }, tourne: 8 };
  const m = mainsHumain(q);
  const main = m.gauche[1] > m.droite[1] ? m.gauche : m.droite;
  // devant le visage, à la hauteur de la main levée
  const c = versMonde([0, 0, 0.42], { at: [t.at[0], Math.max(main[1] - 0.06, t.at[1] + 1.5 * t.taille), t.at[2]], yaw: t.yaw });
  const av = versMonde([0, 0, 0.6], { at: [t.at[0], c[1], t.at[2]], yaw: t.yaw });
  const r: V3 = [0, t.yaw, 0];
  const cubes: Cube[] = [
    { p: c, t: [0.3, 0.2, 0.14], r, couleur: '#2a2c30' },
    { p: [c[0], c[1] + 0.07, c[2]], t: [0.31, 0.05, 0.15], r, couleur: '#c9ccd2' },
    { p: [(c[0] + av[0]) / 2 + (av[0] - c[0]) * 0.1, c[1] - 0.01, (c[2] + av[2]) / 2 + (av[2] - c[2]) * 0.1], t: [0.13, 0.13, 0.12], r, couleur: '#16181b' },
    { p: [c[0], c[1] + 0.14, c[2]], t: [0.1, 0.08, 0.08], r, couleur: '#dfe2e8' },
  ];
  void eclair;
  return { cubes, flash: [c[0], c[1] + 0.34, c[2]] };
}

const Touristes: React.FC<{ f: number }> = ({ f }) => {
  const l = f - S.from;
  return (
    <>
      {TOURISTES.map((t, i) => {
        // l'éclair du flash : 1 image pleine, 3 images de traîne
        const e = Math.max(0, ...FLASHS.filter(([, qui]) => qui === i).map(([im]) => (f < im ? 0 : Math.max(0, 1 - (f - im) / 4))));
        const a = appareil(t, l, e);
        // petit recul du corps à chaque déclic
        const recul = 0.03 * e;
        const at: V3 = [t.at[0] + recul, t.at[1], t.at[2]];
        return (
          <React.Fragment key={i}>
            <Humain f={l + 40 - t.retard} action="chercheBloc" cles={{ un: 6, deux: 100000, trouve: 200000 }} tourne={8} cote={t.cote} tenue={t.tenue} at={at} yaw={t.yaw} taille={t.taille} graine={t.graine} />
            <Cubes cubes={a.cubes} />
            {e > 0 ? (
              <>
                <Cubes cubes={[{ p: a.flash, t: 0.12 + 0.4 * e, r: [0, t.yaw + 45 * e, 45], couleur: '#fffdf0' }, { p: a.flash, t: [0.04, 1.5 * e, 0.04], r: [0, t.yaw, 0], couleur: '#fffdf0' }, { p: a.flash, t: [1.5 * e, 0.04, 0.04], r: [0, t.yaw, 0], couleur: '#fffdf0' }]} lueur={3} ombre={false} />
                <pointLight position={a.flash} color="#fff6e0" intensity={14 * e} distance={7} decay={1.6} />
              </>
            ) : null}
          </React.Fragment>
        );
      })}
    </>
  );
};

export const PlanS10: React.FC<{ f: number }> = ({ f }) => {
  const cam = CAM_ESSAI ?? camS10(f);
  const l = f - S.from;
  const saute = f >= SAUT - 9 && f < SAUT + 58;
  const zB = BATEAU_Z0 + l * BATEAU_V;
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={lookPour(LOOK_S10, cam)} frame={f} {...RA.ombres(cam)}>
        <Arizona cartePostale f={f} />
        <Pont progres={1} numeros={0} lampes={1} maree={0.2} patine={0.35} poussiere={0} teinte={TEINTE_PONT} />
        <Belvedere />
        {/* la face du pont tournée vers nous est à contre-jour : appoint chaud venu du sud-est, et lueur des lampadaires */}
        <Appoint depuis={[30, 16, 34]} />
        <pointLight position={[B.x0 + 0.6, B.y + 3, 24.5]} color="#ffc070" intensity={10} distance={9} decay={1.5} />
        <Bateau position={[BATEAU_X + 0.25 * Math.sin(l / 21), RA.canal.yPlein, zB]} lacet={-90 + 4 * Math.sin(l / 17)} f={f} allure={0.75} graine={3} />
        <Humain f={l} sequence={SUITE} tenue="acheteur" at={ACHETEUR} yaw={LACET_ACHETEUR} graine="mac" expr={saute ? undefined : 'ravi'} regard={REGARD_ACHETEUR} />
        <Humain f={l + 30} action="idle" tenue="gentleman" at={[16.0, RA.rives.yPromenade, 13.4]} yaw={-140} graine="lord" expr="flegme" />
        <Touristes f={f} />
      </Stage>
      <TamponAnnee f={f} debut={TAMPON - TAMPON_CLAQUE} fin={ETIQUETTE - 12} texte={TEXTES.S10.annee} x={600} y={330} px={11} />
      <EtiquetteTrajet f={f} x={498} y={400} debut={ETIQUETTE - ETIQUETTE_FLECHE_IMPACT} suite={ARIZONA_DEPLIE} />
    </AbsoluteFill>
  );
};
