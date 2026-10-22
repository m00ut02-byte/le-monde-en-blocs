import React from 'react';
import { AbsoluteFill, getInputProps } from 'remotion';
import { CHAPITRES, Cue, H, W } from '../timing';
import { Stage, Look } from '../../kit/Stage';
import { VoxelWorld } from '../../kit/World';
import { Joint, squash } from '../../kit/rig';
import { dist, V3 } from '../../kit/camera';
import { E, kf, wobble } from '../../../anim/motion';
import { getMonde, TINT } from '../../castor/monde';
import { LOOK } from '../../castor/look';
import { BUCHE_POSEE, BucheCastor, Castor } from '../../castor/Castor';
import { Moustiques } from '../../persos/Humain';
import { deplacementHumain, poseHumain, PATAUGE_PAS } from '../../persos/humain/poses';
import type { Pose } from '../../persos/humain/poses';
import { TAMPON_CHUTE, TamponDate } from '../habillage/ui';
import { Habillage } from '../Habillage';
import { ExplorateurPose, melangePose } from './c5/HumainMix';
import { TacheSoleil } from './c5/TacheSoleil';
import {
  ATTERRIT,
  camC5,
  CASTOR_S10,
  CHASSE_0,
  CHASSE_MIX,
  CLIN,
  DECOLLE,
  etatHumain,
  GRUE,
  HEROS,
  LEVE_NEZ,
  leveNezS11,
  MOT,
  PATAUGE_0,
  PERPLEXE_0,
  REGARD_0,
  S10,
  S11,
  SIGNE,
  TACHE,
  tacheGain,
  TAMPON_IMPACT,
  TAPE,
  teteHumain,
  TELEPORTE,
  YAW_BUCHE,
  YAW_S11,
} from './c5/plan';

// Chapitre C5 : S10 (2014, le premier humain sur le barrage) et S11 (clin d'œil final, il tient la pose ;
// la fin de marque suit en coupe franche, posée par l'assemblage).
// f = numéro d'image GLOBAL (de CHAPITRES.C5.from à CHAPITRES.C5.to). Mise en scène détaillée : c5/plan.ts.
// Débogage : --props='{"habillage":true}' pose aussi le calque global (pastille, filigrane, sous-titres) par-dessus ;
// --props='{"tache":0}' éteint la tache de soleil de la crête (pour comparer).

/**
 * Position (écran) du tampon « 2014 » : en haut à gauche, au-dessus du castor, sous la pastille, sans toucher les bras levés.
 * (remontage) il reste posé jusqu'à la coupe (plus de sortie 9 images avant) ; au sommet du 2e petit bond, le coin du
 * chapeau passe ~40 px DERRIÈRE son angle droit pendant 6 images (jamais le visage).
 */
export const TAMPON_C5 = { x: 278, y: 326 };
/** Pendant sa chute, le tampon n'est pas dessiné au-dessus de cette ligne (il ne traverse pas la pastille ANIMAUX). */
const TAMPON_PLAFOND = 230;

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const sm = (a: number, b: number, f: number) => E.inOut(clamp01((f - a) / (b - a)));

/** Look du test (heure dorée boréale), brume réglée sur la distance de la caméra (comme castor/look.ts → lookAt). */
function lookC5(pos: V3, target: V3): Look {
  const d = dist(pos, target);
  const alt = Math.max(0, pos[1] - 30);
  return { ...LOOK, fogNear: 70 + 0.9 * d + 0.5 * alt, fogFar: 380 + 2.4 * d + 0.6 * alt };
}

/** Pose de l'explorateur (image globale) : patauge, + claque (haut du corps de chasseMoustique), + regard vers la crête. */
function poseExplorateur(f: number): { p: Pose; avance: number } {
  const h = etatHumain(f);
  if (h.action === 'victoire') return { p: poseHumain('victoire', h.f, 'explo'), avance: 0 };
  const avance = deplacementHumain('patauge', h.f);
  let p = poseHumain('patauge', h.f, 'explo');
  const lc = f - CHASSE_0;
  const w = sm(CHASSE_MIX.entre[0], CHASSE_MIX.entre[1], lc) * (1 - sm(CHASSE_MIX.sort[0], CHASSE_MIX.sort[1], lc));
  if (w > 0) p = melangePose(p, poseHumain('chasseMoustique', lc, 'explo'), w, [0, 0, avance]);
  if (h.regardHaut > 0) {
    const u = h.regardHaut;
    p = {
      ...p,
      cou: [p.cou[0] * (1 - Math.min(1, u)) - 24 * u, p.cou[1] * (1 - Math.min(1, u)), p.cou[2]],
      regard: u > 0.35 ? [0, 1] : p.regard,
      expr: u > 0.35 ? 'concentre' : p.expr,
      bouche: u > 0.35 ? 'serre' : p.bouche,
    };
  }
  return { p, avance };
}

/** Le castor de S10 : il guette (idle), puis 'perplexe' ; son corps suit l'explorateur pendant le bond. */
function castorS10(f: number) {
  const bord: V3 = [212.0, 26.6, 164.6];
  // (v3) juste avant que l'humain ne jaillisse, il jette un coup d'œil au spectateur (chute comique), puis le suit
  const coupOeil = f >= GRUE.fin - 4 && f <= DECOLLE + 7;
  const cible = coupOeil ? camC5(f).pos : f < TELEPORTE ? bord : teteHumain(f);
  const yaw =
    kf(f, [[GRUE.fin - 4, 112], [GRUE.fin + 2, 70, E.outBack], [DECOLLE + 8, 70], [ATTERRIT + 3, 46, E.inOut]]) + wobble(f, ATTERRIT + 3, -6, 2.5, 6);
  if (f < PERPLEXE_0) return { action: 'idle' as const, lf: f - (S10.from - 40), yaw, cible };
  return { action: 'perplexe' as const, lf: f - PERPLEXE_0, yaw, cible };
}

export const C5: React.FC<{ f: number }> = ({ f }) => {
  const monde = getMonde();
  const cam = camC5(f);
  const look = lookC5(cam.pos, cam.target);
  const enS10 = f < S11.from;
  const reglage = getInputProps() as { habillage?: boolean; tache?: number };
  const debug = Boolean(reglage.habillage);

  // ——— S10 ———
  const h = enS10 ? etatHumain(f) : null;
  const ex = enS10 ? poseExplorateur(f) : null;
  const tete = teteHumain(f - 2);
  const c10 = castorS10(f);
  // ——— S11 ——— (il tient la pose face caméra, puis lève le nez vers le haut du cadre : plus de retour vers S01)
  const nez = leveNezS11(f);
  // ——— tache de soleil sur la crête (éteinte dans la mare) ———
  const tache = tacheGain(f) * (reglage.tache ?? 1);

  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={W} height={H} cam={cam} look={look} frame={f}>
        <VoxelWorld grid={monde.grid} tint={TINT} />
        <TacheSoleil grid={monde.grid} zone={TACHE.zone} gain={tache} couleur={TACHE.couleur} yMin={TACHE.yMin} />
        {enS10 && h && ex ? (
          <>
            <ExplorateurPose p={ex.p} at={h.at} yaw={h.yaw} avance={ex.avance} />
            <Moustiques f={f} centre={[tete[0], tete[1] + 0.12, tete[2]]} rayon={f < ATTERRIT ? 0.55 : 0.7} nombre={f < TAPE ? 7 : 6} graine="c5" taille={0.05} />
            <Castor f={c10.lf} action={c10.action} at={CASTOR_S10} yaw={c10.yaw} cible={c10.cible} graine="heros" signe={f >= SIGNE ? '?' : undefined} signeA={SIGNE - PERPLEXE_0} />
          </>
        ) : (
          <>
            <Joint at={HEROS} scale={squash(nez.s)}>
              <Castor f={f - REGARD_0} action="regardeCamera" yaw={YAW_S11} graine="heros" regard={f >= LEVE_NEZ.debut ? [0, nez.regard] : undefined} />
            </Joint>
            {/* la bûche claquée en S01 est toujours là */}
            <Joint at={HEROS} rot={[0, YAW_BUCHE, 0]}>
              <BucheCastor at={BUCHE_POSEE} />
            </Joint>
          </>
        )}
      </Stage>
      {enS10 ? (
        <AbsoluteFill style={{ clipPath: f < TAMPON_IMPACT ? `inset(${TAMPON_PLAFOND}px 0 0 0)` : undefined }}>
          <TamponDate f={f} annee={2014} debut={TAMPON_IMPACT - TAMPON_CHUTE} x={TAMPON_C5.x} y={TAMPON_C5.y} />
        </AbsoluteFill>
      ) : null}
      {debug ? <Habillage f={f} /> : null}
    </AbsoluteFill>
  );
};

// ——— Repères sonores (images globales) ———
/** Premier « plouf » de pied dans l'eau visible dans le plan (patauge : un pas toutes les PATAUGE_PAS images). */
const PREMIER_PLOUF = (() => {
  let t = PATAUGE_0 + PATAUGE_PAS - 2;
  while (t < S10.from + 4) t += PATAUGE_PAS;
  return t;
})();

/** Repères sonores du chapitre (images globales, noms de sons.json). Tout suit SHOTS / motAt('L10', …). */
export const CUES_C5: Cue[] = [
  { id: 'c5_ambiance_marais', image: S10.from, son: 'ambiance_marais_boreal', gain_db: -14, note: `boucle, de ${S10.from} jusqu'à la fin du chapitre (${CHAPITRES.C5.to}) ; -6 dB en S11 (à partir de ${S11.from}) ; coupe franche ou fondu de 2 images sur la fin de marque (${CHAPITRES.C5.to})` },
  { id: 'c5_moustiques', image: S10.from, son: 'moustiques', gain_db: -17, note: `boucle autour de la tête de l'explorateur, jusqu'à ${S10.to} ; descendre de 8 dB à partir du fouetté (${GRUE.debut}-${GRUE.fin})` },
  { id: 'c5_pas_marais', image: PREMIER_PLOUF, son: 'pas_marais', gain_db: -6, note: `ploufs du personnage tous les ${PATAUGE_PAS} images (${PREMIER_PLOUF}, ${PREMIER_PLOUF + PATAUGE_PAS}, ${PREMIER_PLOUF + 2 * PATAUGE_PAS}) ; plus de plouf après ${GRUE.debut} (on quitte la mare) ; le fichier a 4 pas à 0/0,62/1,22/1,86 s (±4 images)` },
  { id: 'c5_claque', image: TAPE, son: 'claque_joue', gain_db: -3, note: `il se claque la joue (moustique), 2 images après le début de « humain » (${MOT.humain})` },
  { id: 'c5_grue', image: GRUE.debut - 6, son: 'whoosh_envol', gain_db: -15, note: `fouetté par-dessus la crête (${GRUE.debut} → ${GRUE.fin}), dans le silence entre « dessus ? » et « C'était » (${MOT.cetait}) : il couvre le souffle de la prise` },
  { id: 'c5_bond', image: DECOLLE, son: 'swing_buche', gain_db: -9, note: `l'explorateur jaillit de derrière la crête (visible à partir de ${DECOLLE + 4})` },
  { id: 'c5_jingle', image: ATTERRIT - 18, son: 'jingle_victoire', gain_db: -11, note: `temps fort (0,6 s) sur l'atterrissage (${ATTERRIT}) = « 2014 » (${MOT.an2014})` },
  { id: 'c5_atterrissage', image: ATTERRIT, son: 'impact_buche', gain_db: -9, note: 'atterrissage sur la crête + impact du tampon « 2014 » + fin de la poussée de caméra (même image)' },
  { id: 'c5_question', image: SIGNE, son: 'question_comique', gain_db: -12, note: 'le « ? » du castor perplexe' },
  { id: 'c5_demi_tour', image: S11.from, son: 'swing_buche', gain_db: -17, note: `coupe sur le demi-tour du castor vers la caméra (${S11.from} → ${S11.from + 5})` },
  { id: 'c5_tape_poitrail', image: REGARD_0 + 17, son: 'boue_tassee', gain_db: -20, note: `facultatif : il se tape deux fois le poitrail (${REGARD_0 + 17} et ${REGARD_0 + 20})` },
  { id: 'c5_clin', image: CLIN, son: 'etincelle', gain_db: -11, note: `clin d'œil + étincelle ; à éteindre avant la fin de marque (${S11.to})` },
  { id: 'c5_final', image: CLIN, son: 'musique_final', gain_db: -10, note: `ponctuation finale (accent à 0 s) — au choix du mixage : le plan ne boucle plus et la fin de marque (${S11.to}) a sa propre signature, il ne reste que ${S11.to - CLIN} images : à fondre avant ${S11.to}, ou à supprimer` },
  { id: 'c5_leve_nez', image: LEVE_NEZ.debut, son: 'whoosh_envol', gain_db: -22, note: `facultatif : le castor lève le nez vers le haut du cadre (${LEVE_NEZ.debut} → ${LEVE_NEZ.haut}) et la caméra amorce un panoramique vers le haut ; souffle court qui monte jusqu'à la coupe franche (${S11.to}), à couper net sur la fin de marque` },
];
