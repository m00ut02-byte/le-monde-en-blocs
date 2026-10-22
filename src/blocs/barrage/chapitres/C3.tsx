import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, kf } from '../../../anim/motion';
import { Cue, H, motAt, SHOTS } from '../timing';
import { BANDE_SOUS_TITRES, Etiquette } from '../habillage/ui';
import { PlanCarte, pointEtiquette } from './c3/PlanCarte';
import { PlanMonde, planS07, pointDents, projeterS07 } from './c3/PlanMonde';
import {
  ALBERTA_MONTE,
  BOUE_DEPART,
  COUPE_A2,
  COUPE_B,
  COUPE_C,
  COUPE_D,
  DENTS_ETINCELLE_G,
  ETIQUETTE_DEBUT,
  ETIQUETTE_FIN,
  FER_DEBUT,
  FONDU_DEBUT,
  FONDU_FIN,
  PARC_DEBUT,
  PLONGEE_DEBUT,
  REPERE_IMPACT,
  RONGE_CHUTE_G,
  RONGE_CRAC_G,
  RONGE_IMPACT_G,
  S06_DEBUT,
  S07_DEBUT,
  S07_FIN,
} from './c3/minutage';

// Chapitre C3 : plans S06 (perdu au fond du parc Wood Buffalo) et S07 (la construction).
// f = numéro d'image GLOBAL de la vidéo (de CHAPITRES.C3.from à CHAPITRES.C3.to).
//
// S06 : maquette du Canada (l'Alberta sort de la carte, le contour du parc s'allume, le repère tombe sur
//       « parc », le panneau « PARC NATIONAL / WOOD BUFFALO » éclot sur « Wood » et tient jusqu'à la fin de
//       « Buffalo »), plongée + fondu vers la vraie forêt dans le silence qui suit, puis vol au ras des cimes
//       pendant « sans route ni sentier » (ombre douce derrière la bande des sous-titres).
// S07 : A1 gros plan, il ronge (copeaux) → craquement sur « Pour », il se fige ; A2 plan large, l'arbre tombe
//       pendant « le bâtir » et touche le sol dans le souffle avant « des » (secousse) ;
//       B il porte une branche (« des branches, ») ; C il tasse la boue sur la crête (1er coup de patte sur « boue ») ;
//       D gros plan « montreDents » : les dents sortent sur « dents », reflet qui balaie pendant « orange, durcies au »,
//       étincelle sur « fer » + étiquette « DENTS / FER » (éclot sur « durcies »).
// Le calque global (pastille, sous-titres) est posé par l'assemblage ; ici, seulement les calques qui suivent la 3D.

/** Teinte (en produit) de l'ombre posée derrière la bande des sous-titres pendant le survol de la forêt. */
const OMBRE_SOUS = '#646f52';
const pc = (y: number) => `${((100 * y) / H).toFixed(2)}%`;

export const C3: React.FC<{ f: number }> = ({ f }) => {
  const carte = f < FONDU_FIN;
  const monde = f >= FONDU_DEBUT;
  // fondu enchaîné maquette → vraie forêt (avec un léger voile chaud au milieu)
  const opCarte = monde ? kf(f, [[FONDU_DEBUT, 1], [FONDU_FIN, 0, E.inOut]]) : 1;
  const voile = monde && carte ? 0.22 * Math.sin(Math.PI * (1 - opCarte)) : 0;
  const etq = f < FONDU_FIN ? pointEtiquette(f) : null;
  const dents = f >= COUPE_D ? projeterS07(f, pointDents()) : null;
  // ombre sous les sous-titres : monte avec le fondu, tenue jusqu'à la coupe S06 → S07
  const ombreSous = f >= FONDU_DEBUT && f < S07_DEBUT ? kf(f, [[FONDU_DEBUT, 0], [FONDU_FIN, 1, E.inOut]]) : 0;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {monde ? (
        <AbsoluteFill>
          <PlanMonde f={f} />
        </AbsoluteFill>
      ) : null}
      {carte ? (
        <AbsoluteFill style={{ opacity: opCarte }}>
          <PlanCarte f={f} />
        </AbsoluteFill>
      ) : null}
      {voile > 0 ? <AbsoluteFill style={{ background: '#ffe2b0', opacity: voile }} /> : null}

      {/* S06, vraie forêt : ombre douce (comme celle d'un nuage) derrière la bande des sous-titres, en produit :
          les trembles dorés et la brume claire ne passent plus sous « SANS ROUTE / NI SENTIER » (blanc + mot jaune) */}
      {ombreSous > 0 ? (
        <AbsoluteFill
          style={{
            opacity: ombreSous,
            mixBlendMode: 'multiply',
            background: `linear-gradient(to bottom, #fff ${pc(BANDE_SOUS_TITRES.haut - 260)}, ${OMBRE_SOUS} ${pc(BANDE_SOUS_TITRES.haut + 10)}, ${OMBRE_SOUS} ${pc(BANDE_SOUS_TITRES.bas - 10)}, #d9dccf ${pc(BANDE_SOUS_TITRES.bas + 240)}, #fff 100%)`,
          }}
        />
      ) : null}

      {/* S06 : le repère du parc */}
      {etq ? (
        <Etiquette f={f} x={etq.x} y={etq.y} texte="WOOD BUFFALO" surtitre="PARC NATIONAL" debut={ETIQUETTE_DEBUT} fin={ETIQUETTE_FIN} dy={-170} />
      ) : null}

      {/* S07 D : dents durcies au fer. Panneau à GAUCHE de la bouche, sous le visage : le trait ne barre ni les yeux
          ni la bouche, le panneau reste hors de la zone des boutons (140 px à droite) et ne cache plus l'étincelle,
          qui éclate sur la dent de droite. */}
      {dents && planS07(f) === 'D' ? (
        <Etiquette f={f} x={dents.x} y={dents.y} texte="FER" surtitre="DENTS" couleur="#FF9A1F" debut={FER_DEBUT} dx={-300} dy={50} taille={60} />
      ) : null}
    </AbsoluteFill>
  );
};

/**
 * Repères sonores du chapitre (images GLOBALES ; noms de src/blocs/barrage/sons.json).
 * Convention : `image` = image où commence la lecture du fichier (son 0,0 s). Pour une boucle, la note donne la fin.
 */
export const CUES_C3: Cue[] = [
  // ——— S06 : maquette ———
  { id: 'c3_carte_whoosh', image: S06_DEBUT, son: 'whoosh_planete', gain_db: -16, note: "arrivée sur la maquette (sommet du fichier à 1,6 s ≈ l'Alberta en haut) ; discret sous la voix" },
  { id: 'c3_alberta_bloup', image: ALBERTA_MONTE + 4, son: 'ui_zoom_bloup', gain_db: -13, note: "l'Alberta jaillit de la maquette (anticipation à +0, montée à +5)" },
  { id: 'c3_parc_tics', image: PARC_DEBUT, son: 'tics_mesure', gain_db: -10, note: 'le contour pointillé du parc s’allume (couper à 0,6 s, fondu 0,2 s)' },
  { id: 'c3_repere', image: REPERE_IMPACT, son: 'repere_carte', gain_db: -8, note: 'impact du repère sur « parc » (impact à 0,0 s du fichier)' },
  { id: 'c3_etiquette_clic', image: ETIQUETTE_DEBUT + 6, son: 'souris_clic', gain_db: -6, note: 'le panneau « WOOD BUFFALO » éclot (sur « Wood »)' },
  { id: 'c3_plongee', image: PLONGEE_DEBUT, son: 'whoosh_envol', gain_db: -14, note: `piqué vers la forêt : ${FONDU_FIN - PLONGEE_DEBUT} images jusqu'à la fin du fondu (image ${FONDU_FIN}), dans le silence entre « Buffalo, » et « sans » ; inversé si possible (sommet sur la fin du fondu), sinon tel quel` },
  // ——— S06 : la vraie forêt ———
  { id: 'c3_vent_foret', image: FONDU_DEBUT, son: 'vent_altitude', gain_db: -20, note: `boucle ; fondu d'entrée 6 i, fondu de sortie jusqu'à l'image ${SHOTS.S06.to} (le vent baisse quand on descend)` },
  { id: 'c3_ambiance_foret', image: FONDU_FIN, son: 'ambiance_marais_boreal', gain_db: -16, note: `boucle ; fondu d'entrée 10 i, jusqu'à l'image ${S07_FIN} (fondu de sortie 8 i) : la forêt, le lac, les oiseaux` },
  { id: 'c3_huard', image: motAt('L05', 10), son: 'huard', gain_db: -18, note: 'huard lointain sur « route ni sentier » (solitude du lieu)' },
  // ——— S07 : la construction ———
  { id: 'c3_ronge', image: S07_DEBUT - 4, son: 'rongement_bois', gain_db: -9, note: `boucle ; commence 4 images AVANT la coupe (dès la fin de « sentier. » : le son amène l'image), fondu d'entrée 3 i ; s'arrête net à l'image ${RONGE_CRAC_G} (craquement)` },
  { id: 'c3_crac', image: RONGE_CRAC_G, son: 'craquement_branches', gain_db: -6, note: 'le tronc craque sur « Pour » ; le castor se fige' },
  { id: 'c3_coupe_a2', image: COUPE_A2, son: 'craquement_branches', gain_db: -14, note: "second craquement, plus faible, sur la coupe vers le plan large (l'arbre bascule)" },
  { id: 'c3_chute_feuilles', image: RONGE_CHUTE_G, son: 'branches_portees', gain_db: -10, note: `feuillage qui fouette l’air pendant la chute (${RONGE_IMPACT_G - RONGE_CHUTE_G} images utiles, sous « le bâtir »)` },
  { id: 'c3_chute_swing', image: RONGE_IMPACT_G - 11, son: 'swing_buche', gain_db: -6, note: `l'arbre tombe (le fichier finit pile sur l'impact ${RONGE_IMPACT_G}) ; chute visible dès ${RONGE_CHUTE_G}` },
  { id: 'c3_impact_arbre', image: RONGE_IMPACT_G, son: 'impact_buche', gain_db: -3, note: "impact de l'arbre au sol (secousse caméra), dans le souffle entre « bâtir : » et « des branches » : ne couvre aucun mot" },
  { id: 'c3_impact_eclats', image: RONGE_IMPACT_G + 1, son: 'eclats', gain_db: -9, note: `feuilles et brindilles qui retombent (couper à la coupe ${COUPE_B})` },
  { id: 'c3_branche', image: COUPE_B, son: 'branches_portees', gain_db: -8, note: `il porte la branche en bondissant, sur « des branches, » (jusqu'à la coupe ${COUPE_C})` },
  { id: 'c3_boue', image: BOUE_DEPART + 6, son: 'boue_tassee', gain_db: -5, note: `tapes de boue : 1er coup de patte sur « boue » (${BOUE_DEPART + 6}), 2e à ${BOUE_DEPART + 12}` },
  { id: 'c3_boue_queue', image: BOUE_DEPART + 20, son: 'queue_claque', gain_db: -16, note: 'claque de queue sur la boue, sous « et des » (très bas, sans écho si possible)' },
  { id: 'c3_dents_ding', image: motAt('L06', 11), son: 'etincelle', gain_db: -12, note: 'le reflet commence à balayer les dents (« orange »)' },
  { id: 'c3_fer_clic', image: FER_DEBUT + 6, son: 'souris_clic', gain_db: -8, note: 'le panneau « DENTS / FER » éclot (sur « durcies »)' },
  { id: 'c3_fer_etincelle', image: DENTS_ETINCELLE_G, son: 'etincelle', gain_db: -4, note: `étincelle sur les dents : part 2 images avant « fer » (${motAt('L06', 14)}), pleine taille sur la voyelle` },
];
