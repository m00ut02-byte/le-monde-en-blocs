import React from 'react';
import { AbsoluteFill, getInputProps } from 'remotion';
import { CHAPITRES, Cue, SHOTS } from '../timing';
import { Habillage } from '../Habillage';
import { TAMPON_CHUTE } from '../habillage/ui';
import { SURPRIS_SAUT } from '../../persos/Humain';
import { PlanTerre } from './c2/PlanTerre';
import { DOIGT_COUPS, EssaiC2, PlanBureau } from './c2/PlanBureau';
import {
  COUPE_POINTE,
  COUPE_VISAGE,
  ELLIPSE_DEBUT,
  FONDU_DEBUT,
  FONDU_FIN,
  INTERRO_DEBUT,
  MOT_2007,
  REPERE_IMPACT,
  S04_DEBUT,
  S05_DEBUT,
  S05_FIN,
  SURPRIS_DEBUT,
  TAMPON_FIN,
  ZOOM_DEBUT,
  ZOOM_FIN,
} from './c2/minutage';

// Chapitre C2 : S04 (la Terre en blocs, « personne ne le connaissait ») et S05 (2007, le chercheur
// le repère sur son globe virtuel : il scrute, il sursaute, il montre l'écran). f = image GLOBALE (de CHAPITRES.C2.from à CHAPITRES.C2.to).
// Tout le minutage vient de c2/minutage.ts (dérivé de SHOTS / motAt).

export * from './c2/minutage';
export { camS05, CHERCHEUR_AT, CHERCHEUR_YAW } from './c2/PlanBureau';
export { camS04, repereEcran } from './c2/PlanTerre';

/** Aperçu de contrôle : `--props='{"chap":"C2","habillage":1}'` pose l'habillage global par-dessus. */
const apercuHabillage = (): boolean => {
  try {
    return Boolean((getInputProps() as { habillage?: unknown }).habillage);
  } catch {
    return false;
  }
};

/**
 * Essais de cadrage du bureau : `--props` = `{"essaisC2":[{"f":300,"cam":{…},"beta":38,…}, …]}` ;
 * l'image n du rendu montre l'essai n (image f du film, réglages imposés). Voir EssaiC2.
 */
const essais = (): EssaiC2[] | null => {
  try {
    return ((getInputProps() as { essaisC2?: EssaiC2[] }).essaisC2 ?? null) as EssaiC2[] | null;
  } catch {
    return null;
  }
};

export const C2: React.FC<{ f: number }> = ({ f }) => {
  const es = essais();
  if (es && es.length) {
    const e = es[Math.min(es.length - 1, Math.max(0, f - CHAPITRES.C2.from))];
    return (
      <AbsoluteFill style={{ background: '#000' }}>
        <PlanBureau f={e.f} essai={e} />
        {apercuHabillage() ? <Habillage f={e.f} /> : null}
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {f < SHOTS.S05.from ? <PlanTerre f={f} /> : <PlanBureau f={f} />}
      {apercuHabillage() ? <Habillage f={f} /> : null}
    </AbsoluteFill>
  );
};

const MI_ZOOM = Math.round((ZOOM_DEBUT + ZOOM_FIN) / 2);
const SAUT = SURPRIS_DEBUT + SURPRIS_SAUT;

/** Repères sonores du chapitre (images GLOBALES, noms de src/blocs/barrage/sons.json). */
export const CUES_C2: Cue[] = [
  // ——— S04 : montée vers l'espace, la Terre, l'épingle, le « ? » ———
  { id: 'c2_vent', image: S04_DEBUT, son: 'vent_altitude', gain_db: -8, note: `suite du vent de C1 ; fondu de sortie de ${FONDU_DEBUT} à ${FONDU_FIN + 6} (on quitte l'atmosphère)` },
  { id: 'c2_whoosh_planete', image: S04_DEBUT, son: 'whoosh_planete', gain_db: -2, note: `montée en orbite ; sommet du fichier (1,6 s) ≈ image ${S04_DEBUT + 48}, la Terre entière se pose` },
  { id: 'c2_repere', image: REPERE_IMPACT, son: 'repere_carte', gain_db: -3, note: 'l’épingle touche le globe sur « personne » (impact à 0,0 s)' },
  { id: 'c2_question', image: INTERRO_DEBUT, son: 'question_comique', note: '« ? » sur « connaissait »' },
  // ——— S05 : le bureau de 2007 ———
  { id: 'c2_ventilateur', image: S05_DEBUT, son: 'ventilateur_pc', gain_db: -2, note: `ambiance du bureau (boucle) de ${S05_DEBUT} à ${S05_FIN} ; fondu d'entrée 4 images, coupe franche à la fin` },
  { id: 'c2_clavier', image: S05_DEBUT, son: 'clavier_rafale', note: `il tape (plan large, puis hors champ pendant la vue de l'écran) ; fondu de sortie de ${COUPE_VISAGE - 4} à ${COUPE_VISAGE} (au contrechamp il ne tape plus : il scrute)` },
  { id: 'c2_tampon', image: MOT_2007, son: 'repere_carte', gain_db: -4, note: `tampon « 2007 » qui tombe (début de chute ${MOT_2007 - TAMPON_CHUTE}, impact ${MOT_2007} ; il sort à ${TAMPON_FIN})` },
  { id: 'c2_entree', image: ZOOM_DEBUT - 1, son: 'clavier_entree', note: 'coup d’« Entrée » qui lance le zoom (coupe sur la vue subjective de l’écran)' },
  { id: 'c2_zoom1', image: ZOOM_DEBUT + 1, son: 'ui_zoom_bloup', gain_db: -3, note: 'globe virtuel : 1er palier de zoom' },
  { id: 'c2_zoom2', image: MI_ZOOM, son: 'ui_zoom_bloup', gain_db: -5, note: '2e palier de zoom (jusqu’au barrage)' },
  { id: 'c2_ellipse', image: ELLIPSE_DEBUT - 1, son: 'souris_double_clic', gain_db: -3, note: 'hors champ (on est sur son visage qui se penche) : il entoure le barrage sur « repère » ; l’ellipse rouge se voit au plan suivant' },
  { id: 'c2_sursaut', image: SAUT - 11, son: 'swing_buche', gain_db: -6, note: `souffle du sursaut : le fichier finit pile sur le saut (image ${SAUT}, « sur »)` },
  { id: 'c2_sursaut_eclat', image: SAUT, son: 'etincelle', gain_db: -6, note: 'les lunettes s’envolent, les bras jaillissent (découverte)' },
  { id: 'c2_doigt1', image: DOIGT_COUPS[0], son: 'souris_clic', gain_db: 2, note: `le doigt tape la vitre de l’écran sur « Earth » (plan lui + écran, depuis ${COUPE_POINTE})` },
  { id: 'c2_doigt2', image: DOIGT_COUPS[1], son: 'souris_clic', gain_db: 0, note: `2e coup de doigt, ${S05_FIN - DOIGT_COUPS[1]} image(s) avant la coupe (à supprimer s’il tombe à moins de 2 images de la fin du plan)` },
];
