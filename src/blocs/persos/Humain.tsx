import React, { useMemo } from 'react';
import * as THREE from 'three';
import { random } from 'remotion';
import { Box, Joint, squash } from '../kit/rig';
import type { V3 } from '../kit/camera';
import { noise } from '../../anim/motion';
import { Anneau, BrasPose, G, Particule, Pose } from './humain/poses';
import { deplacementHumain, echelleTete, echelleTorse, poseHumain, poseSequence } from './humain/ouvrier';
import type { ActionHumain, Etape, OptionsAction } from './humain/ouvrier';
import { ObjetsTenus } from './humain/objets';
import { ACTIONS_GARDE, volChapeau } from './humain/garde';
import { _ouvrier } from './humain/ouvrier';
import { ACTIONS_PONT, pointsBras } from './humain/pont';
import type { PosePont } from './humain/pont';
import { cleChantier, estTenuePont, habitsPont } from './humain/pontTextures';
import type { HabitsPont } from './humain/pontTextures';
import { CoiffeTetePont, HabitsBustePont, PARAPLUIE, ParapluieFerme } from './humain/pontTenue';
import { ACTIONS_TUNNEL } from './humain/tunnel';
import { habitsVoyageur } from './humain/tunnelTextures';
import type { HabitsVoyageur } from './humain/tunnelTextures';
import { HabitsBusteVoyageur, MontreVoyageur, TeteVoyageur } from './humain/tunnelTenue';
import type { PoseTunnel } from './humain/tunnelTenue';
import { ACTIONS_MCCURDY } from './humain/mccurdy';
import { cleMcCurdy, estTenueMcCurdy, habitsMcCurdy } from './humain/mccurdyTextures';
import type { EtatElmer, HabitsMcCurdy, TenueMcCurdy } from './humain/mccurdyTextures';
import { BusteMcCurdy, CoiffeMcCurdy, EpauleVide, JupeMcCurdy, LueurFluo, ObjetsMcCurdy } from './humain/mccurdyTenue';
import type { PoseMcCurdy } from './humain/mccurdyTenue';
import { ACTIONS_CHICAGO } from './humain/chicago';
import { cleChicago, estTenueChicago, habitsChicago } from './humain/chicagoTextures';
import type { HabitsChicago, TenueChicago } from './humain/chicagoTextures';
import { BusteChicago, CoiffeChicago, JupeChicago, ObjetsChicago } from './humain/chicagoTenue';
import type { PoseChicago } from './humain/chicagoTenue';
import { ACTIONS_PLONGEUR } from './humain/plongeur';
import { clePlongee, estTenuePlongee, habitsPlongee } from './humain/plongeurTextures';
import type { TenuePlongee } from './humain/plongeurTextures';
import { BustePlongee, MasquePlongee, ObjetsPlongee, PalmePlongee } from './humain/plongeurTenue';
import type { PosePlongee } from './humain/plongeurTenue';
import { ACTIONS_HOOVER } from './humain/hoover';
import { cleHoover, estTenueHoover, habitsHoover } from './humain/hooverTextures';
import type { HabitsHoover, TenueHoover } from './humain/hooverTextures';
import { BusteHoover, CoiffeHoover, ObjetsHoover } from './humain/hooverTenue';
import type { PoseHoover } from './humain/hooverTenue';
import { ACTIONS_CHALOUPE } from './humain/chaloupe';
import { cleChaloupe, estTenueChaloupe, habitsChaloupe } from './humain/chaloupeTextures';
import type { HabitsChaloupe, TenueChaloupe } from './humain/chaloupeTextures';
import { BusteChaloupe, CoiffeChaloupe, JupeChaloupe, ObjetsChaloupe } from './humain/chaloupeTenue';
import type { PoseChaloupe } from './humain/chaloupeTenue';
import { ACTIONS_TERMITES } from './humain/termites';
import { ACTIONS_GIBRALTAR } from './humain/gibraltar';
import { ACTIONS_DINOS } from './humain/dinos';
import { estTenueTermites, habitsTermites } from './humain/termitesTextures';
import type { HabitsTermites } from './humain/termitesTextures';
import { BusteTermites, CoiffeTermites, ObjetsTermites } from './humain/termitesTenue';
import type { PoseTermites } from './humain/termitesTenue';
import {
  avantBrasTex,
  bassinTex,
  bordChapeauDessousTex,
  bordChapeauTex,
  BOUCHE_EXPR,
  calotteCoteTex,
  calotteDessusTex,
  casquetteTex,
  ceinturePagneTex,
  feutreBordTex,
  feutreCoteTex,
  feutreDessusTex,
  FEUTRE_INSIGNE,
  chaussureTex,
  cuisseTex,
  duvetBoutTex,
  duvetTex,
  faceTex,
  filetRouleTex,
  filetTex,
  joueTex,
  mainTex,
  mancheTex,
  montureTex,
  nezTex,
  MOUSTIQUE,
  estOuvrier,
  piedAvantTex,
  pagneTex,
  palDe,
  panPagneTex,
  physiqueOuvrier,
  refletVerreTex,
  sacTex,
  teteArriereTex,
  teteCoteTex,
  teteDessousTex,
  teteDessusTex,
  tibiaTex,
  torseArriereTex,
  torseAvantTex,
  torseCoteTex,
  torseDessusTex,
} from './humain/textures';
import type { BoucheHumain, ExprHumain, Paupiere, Tenue, TenueTex } from './humain/textures';

// Humain « mob » en blocs (design maison) : grosse tête cubique au visage pixel, buste, bras et jambes articulés
// (coudes, genoux). Deux tenues : 'chercheur' (2007 : lunettes, chemise à carreaux, jean) et 'explorateur'
// (chapeau de brousse, filet anti-moustique relevable, sac à dos, cuissardes). Fonction pure de l'image locale f.
// Troisième tenue : 'ouvrier' (égyptien de l'Ancien Empire : peau brune, torse nu, pagne court de lin blanc, cheveux
// noirs courts, pieds nus), avec ses actions (humain/ouvrier.ts) et ses objets tenus (humain/objets.tsx).
// Vidéo 3 : 'garde' (service de la faune de l'Idaho, 1948 : chemise kaki, feutre à larges bords qui peut s'envoler) et
// 'habitant' (civil des années 1940, casquette plate), avec leurs actions (humain/garde.ts). Notice : notices/garde.md.
// Vidéo 5 : 'acheteur' (homme d'affaires américain de 1968, costume bleu ciel, chapeau de cow-boy), 'gentleman' (Londonien
// en noir, melon, parapluie), 'ouvrierChantier' (casque, salopette), et leurs gestes (humain/pont.ts). Notice : notices/humains-pont.md.

export type { ActionHumain, ActionOuvrier, ActionGarde, ActionPont, ActionTunnel, ActionMcCurdy, Etape, OptionsAction, Place, QuiQuand } from './humain/ouvrier';
export type { Prise } from './humain/pont';
// Vidéo 7 : Elmer McCurdy (vivant, embaumé, fluo), croque-mort, forains, technicien, légiste, curieux, spectateurs, et leurs
// gestes (humain/mccurdy.ts). Notice : notices/persos-mccurdy.md.
export type { EtatElmer, TenueMcCurdy } from './humain/mccurdyTextures';
// Vidéo 8 : Chicago 1860 (ouvriers à casquette, contremaître, client de l'hôtel, famille, passant, commis) et leurs gestes
// (humain/chicago.ts). Notice : notices/persos-chicago.md.
export type { TenueChicago } from './humain/chicagoTextures';
export { TENUES_CHICAGO, cleChicago } from './humain/chicagoTextures';
export { Rondin, RONDIN_PORTE, COIFFES_CHICAGO, CasquettePlate, MelonBrun, HautDeFormeClient, ChapeauMou, ObjetsChicago } from './humain/chicagoTenue';
export type { ObjetChicago } from './humain/chicagoTenue';
// Vidéo 9 : plongeurs ('plongeur' variantes '0'/'1', 'photographe') et leurs gestes de nage (humain/plongeur.ts). Notice : notices/plongeurs.md.
export type { TenuePlongee } from './humain/plongeurTextures';
export { TENUES_PLONGEE, equipementPlongee } from './humain/plongeurTextures';
export { Lampe, AppareilPhoto, Rateau, Bulles, MasquePlongee, PalmePlongee, DETENDEUR_LOCAL } from './humain/plongeurTenue';
export type { LampeProps, BullesProps, ExtraPlongee, PosePlongee } from './humain/plongeurTenue';
// Vidéo 10 : barrage Hoover 1931 ('ouvrier1931' variantes '0'…'2', 'acrobate', 'ingenieur1931') et leurs gestes
// (humain/hoover.ts). Notice : notices/persos-hoover.md.
export type { TenueHoover } from './humain/hooverTextures';
export { TENUES_HOOVER, cleHoover } from './humain/hooverTextures';
export { CasqueBouilli, ChapeauIngenieur, SelleCorde, SELLE, MarteauPiqueur, MARTEAU, BatonDynamite, Allumette, PlanIngenieur, PLAN_ING, Brin, ObjetsHoover } from './humain/hooverTenue';
export type { ObjetHoover, PoseHoover } from './humain/hooverTenue';
// Vidéo 11 : chaloupe du William Brown (1841 : émigrants, marins, Holmes, le second, le capitaine, Frank et ses sœurs) et
// tribunal de Philadelphie (1842 : juge, jurés), et leurs gestes (humain/chaloupe.ts). Notice : notices/persos-chaloupe.md.
export type { TenueChaloupe } from './humain/chaloupeTextures';
export { TENUES_CHALOUPE, VARIANTES_CHALOUPE, cleChaloupe } from './humain/chaloupeTextures';
export { CoiffeSeule, coiffeChaloupe, MarteauJugeMain, MARTEAU_JUGE, ObjetsChaloupe } from './humain/chaloupeTenue';
export type { ObjetChaloupe, PoseChaloupe } from './humain/chaloupeTenue';
// Vidéo 12 : chercheur de terrain de la caatinga (tenue 'chercheurTerrain') et ses gestes (humain/termites.ts). Notice : notices/humain.md.
export type { TenueTermites } from './humain/termitesTextures';
export { TENUES_TERMITES, TONS_TERRAIN } from './humain/termitesTextures';
export { ChapeauBrousse, BoitierMetre, RubanMetre, METRE, ObjetsTermites } from './humain/termitesTenue';
export type { ObjetTermites, PoseTermites } from './humain/termitesTenue';
export { ACTIONS_TERMITES, MESURE, MESURE_CLES, NOTE_CLES, NOTE_PERIODE, EBAHI_CLES, EBAHI_PAS } from './humain/termites';
// Vidéo 13 : le géologue soulève une carotte (humain/gibraltar.ts). Notice : notices/humain.md.
export { ACTIONS_GIBRALTAR, CAROTTE, CAROTTE_CLES } from './humain/gibraltar';
// Vidéo 16 : gestes du voyageur chez les dinosaures (humain/dinos.ts). Notice : notices/voyageur.md.
export type { ActionDinos } from './humain/ouvrier';
export {
  ACTIONS_DINOS, ARRIVEE_CLES, DEPART_CLES, DEPART_AVANCE, OBSERVE_PERIODE, SOUFFLE_CLES, EAU_CLES, EAU_MAIN, RECUL_CLES, RECUL_DISTANCE,
  ARCHET, FROTTE_CLES, archetVaEtVient, PLATEFORME_RECUL, RETIRE_CLES, CYCAS_MAIN, CROQUE_CLES, INSOUCIANT_PERIODE,
} from './humain/dinos';
export {
  ACTIONS_CHALOUPE,
  BANC,
  LEVE_PIEDS,
  ROULIS,
  roulisChaloupe,
  ECOPE_PERIODE,
  ecopeLance,
  RAME_PERIODE,
  phaseRame,
  LANTERNE_BALAYE_PERIODE,
  SE_LEVE_CLES,
  BASCULE,
  BASCULE_CLES,
  MAIN_EPAULE_CLES,
  LEVE_DEUX_CLES,
  LEVE_DEUX_ECART,
  AGITE_CLES,
  MARTEAU_J_CLES,
  MARTEAU_J_CIBLE,
  DESIGNE_CIBLE,
  ENFANT,
  ENFANT_TAILLE,
  placeMainEpaule,
  placeDeux,
  placeEnfant,
  avanceChaloupe,
} from './humain/chaloupe';
export {
  ACTIONS_HOOVER,
  EPONGE_CLES,
  EPONGE_DUREE,
  SAUTE_PERIODE,
  PIETINE_PAS,
  GLACE_JOUE,
  GLACE_CLES,
  POUCE_CLES,
  MONTRE_PLAN_CLES,
  MONTRE_PLAN_DUREE,
  BETON_ENFONCE,
  BETON_CLES,
  BETON_DUREE,
  ACROBATE,
  SUSP_PERIODE,
  SUSP_PREMIER,
  MARTEAU_PERIODE,
  MARTEAU_FORE,
  ALLUME_CLES,
  ALLUME_DUREE,
  ALLUME_ECART,
  DYNAMITE,
} from './humain/hoover';
export { ACTIONS_PLONGEUR, CENTRE_PLONGEUR, NAGE_VITESSE, PALMAGE, GRATTE_MASQUE_CLES, PHOTO_CLES, RATEAU_CLES, RATEAU_LONG, DECOURAGE_CLES, eclatFlash } from './humain/plongeur';
export {
  ACTIONS_CHICAGO,
  PRISE_BARRE_MAIN,
  BARRE,
  BARRE_CRAN,
  POUSSE_B_CLES,
  POUSSE_B_DUREE,
  progresBarre,
  tourBarre,
  placeBarre,
  GLISSE_V_CLES,
  GLISSE_V_DUREE,
  VERIN_GLISSE,
  RONDIN_PAS,
  RONDIN_LONGUEUR,
  RONDIN_VITESSE,
  RONDIN_ECART,
  placeRondin,
  SIFFLE_CLES,
  SIFFLE_DUREE,
  CHAISE,
  TABLE,
  THE_PREMIER,
  THE_PERIODE,
  THE_GORGEE,
  tasseRepos,
  PERRON_PAS,
  PERRON_LONGUEUR,
  PERRON_VITESSE,
  PERRON_CLES,
  GRATTE_CLES,
  GRATTE_DUREE,
  DESCEND_CLES,
  DESCEND_CIBLE,
  DESCEND_DUREE,
  MANGE_PREMIER,
  MANGE_PERIODE,
  assietteDevant,
  VERRE_CLES,
  VERRE_DUREE,
  verreRepos,
  COUCOU_CLES,
  MOUCHOIR_PAS,
  MOUCHOIR_LONGUEUR,
  MOUCHOIR_VITESSE,
  EVITE_CLES,
  EVITE_ECART,
  BALAI_PERIODE,
  BALAI,
  PLANTE_BOUE_CIBLE,
  avanceChicago,
} from './humain/chicago';
/** Échelle de la tête de l'enfant (vidéo 8) : plus grosse par rapport au corps. À utiliser avec `taille` ≈ 0,6. */
export const TETE_ENFANT = 1.22;
export { TENUES_MCCURDY, BOUCHE_ELMER, cleMcCurdy } from './humain/mccurdyTextures';
export { BrasElmer, BRAS_ELMER, LueurFluo, CORDE_BUSTE, COIFFES_MCCURDY, ChapeauElmer, HautDeForme, Canotier, Casquette76, ChapeauDame } from './humain/mccurdyTenue';
export {
  ACTIONS_MCCURDY,
  BOUCHE_TETE,
  FANFARON_PAS,
  FANFARON_LONGUEUR,
  FANFARON_VITESSE,
  MONTE_CLES,
  MONTE_DUREE,
  MONTE_WAGON,
  DECU_CLES,
  DECU_PAS,
  DECU_LONGUEUR,
  DECU_VITESSE,
  RAIDE_CLES,
  SUSPENDU,
  SUSPENDU_CLES,
  penduleSuspendu,
  PORTE_AXE,
  MONTRE_GOUSSET_CLES,
  ATTEND_DUREE,
  SOUPIRE_CLES,
  REND_CLES,
  REND_DUREE,
  REND_CIBLE,
  PLEURS_CLES,
  PORTE_C_CLES,
  PORTE_C_PAS,
  PORTE_C_LONGUEUR,
  PORTE_C_VITESSE,
  PORTE_C_MAINS,
  PORTE_C_ECART,
  TAPE_CLES,
  TAPE_DUREE,
  TAPE_DISTANCE,
  placeTape,
  TIRE_CIBLE,
  TIRE_M_CLES,
  FIGE_CLES,
  FIGE_RECUL,
  LACHE_CLES,
  RECULE_PAS,
  RECULE_LONGUEUR,
  RECULE_DISTANCE,
  avanceRecule,
  EXAMINE_CLES,
  EXAMINE_DUREE,
  EXAMINE_CIBLE,
  PINCE_LONGUEUR,
  QUEUE_PERIODE,
  GLISSE_CLES,
  GLISSE_DUREE,
  GLISSE_PAS,
  GLISSE_CIBLE,
  SIEGE,
  SURSAUTE_CLES,
  SURSAUTE_DUREE,
  avanceMcCurdy,
} from './humain/mccurdy';
/** Gabarit d'Elmer couché ou debout DANS le cercueil (intérieur 0,62 de large) : épaules et tête resserrées. */
export const GABARIT_CERCUEIL = { largeur: 0.66, epaisseur: 0.9, teteTaille: 0.93 };
// Vidéo 6 : 'voyageur' (combinaison orange, casque blanc, lunettes d'aviateur) et ses gestes (humain/tunnel.ts). Notice : notices/voyageur.md.
export { VOYAGEUR } from './humain/tunnelTextures';
export { CasqueVoyageur, LunettesAviateur, CASQUE_VOYAGEUR, LUNETTES_AVIATEUR } from './humain/tunnelTenue';
export {
  ACTIONS_TUNNEL,
  CENTRE_VOYAGEUR,
  PENCHE_CLES,
  PENCHE_DUREE,
  PENCHE_BORD,
  caillouTrou,
  AJUSTE_CLES,
  AJUSTE_DUREE,
  visiereAjuste,
  PLONGE_CLES,
  PLONGE_APPEL,
  PLONGE_PORTEE,
  PLONGE_VOL,
  PLONGE_DUREE,
  centrePlonge,
  CHUTE_PEUR,
  CHUTE_BASCULE,
  humeurChute,
  APESANTEUR_CLES,
  roulisApesanteur,
  REMONTE_DUREE,
  freinRemonte,
  BORD,
  ATTRAPE_CLES,
  ATTRAPE_DUREE,
  HISSE_CLES,
  HISSE_DUREE,
  ASSIS_CLES,
  MONTRE_CLES,
  MONTRE_DUREE,
  tapesCasque,
  placeAuBord,
} from './humain/tunnel';
export type { TenuePont } from './humain/pontTextures';
export { TENUES_PONT, cleChantier } from './humain/pontTextures';
export { CoiffePont, ParapluieFerme, PARAPLUIE, CHAPEAU_COWBOY, CHAPEAU_MELON, CASQUE_CHANTIER } from './humain/pontTenue';
export {
  ACTIONS_PONT,
  PLANTE_CLES,
  PLANTE_DUREE,
  PANCARTE_PRISE,
  PLANTE_ENFONCE,
  planteCible,
  vibrationPancarte,
  SERRE_CLES,
  SERRE_MAIN,
  SERRE_DISTANCE,
  secousseMain,
  secoussesMain,
  placeFaceAFace,
  VAIN_CLES,
  VAIN_DUREE,
  VAIN_COUP,
  coupsVain,
  tensionCorde,
  PEINT_CLES,
  PEINT_TRAIT,
  PEINT_DUREE,
  PEINT_TRAITS,
  peintCible,
  PINCEAU,
  progresPeinture,
  PLAN_CLES,
  PLAN_DUREE,
  PLAN,
  tourPlan,
  CHERCHE_CLES,
  CHERCHE_DUREE,
  PORTE_PAS,
  PORTE_LONGUEUR,
  PORTE_VITESSE,
  PORTE_CLES,
  BLOC_PORTE,
  avancePorte,
  CALE_CLES,
  CALE_DUREE,
  CALE_CIBLE,
  CALE_COURSE,
  PARAPET,
  PARAPET_CLES,
  PARAPET_DUREE,
  SAUT_PREMIER,
  SAUT_PERIODE,
  SAUT_AIR,
  sautsJoie,
  ACCROCHE_CLES,
  ACCROCHE_DUREE,
  ECRITEAU,
  accrocheCible,
  penduleEcriteau,
  priseHumain,
  mainsHumain,
  pointsBras,
  rotVers,
} from './humain/pont';
export type { VolChapeau } from './humain/garde';
export {
  ACTIONS_GARDE,
  COURT_PAS,
  COURT_LONGUEUR,
  COURT_VITESSE,
  COURT_CLES,
  OUVRE_CLES,
  OUVRE_DUREE,
  ENSEVELI_CLES,
  ENSEVELI_TAS_Y,
  ENSEVELI_CHAPEAU,
  IDEE_CLES,
  IDEE_DUREE,
  APPROCHE_PAS,
  APPROCHE_LONGUEUR,
  APPROCHE_VITESSE,
  APPROCHE_CLES,
  ATTRAPE_CIBLE,
  VIDES_CLES,
  VIDES_DUREE,
  poigneePorte,
  ouverturePorte,
  avanceCourt,
  fouleesCourt,
  avanceApproche,
  volChapeau,
} from './humain/garde';
export type { ExprHumain, BoucheHumain, Tenue, Physique } from './humain/textures';
export { physiqueOuvrier } from './humain/textures';
export {
  MARCHE_PAS,
  MARCHE_LONGUEUR,
  MARCHE_VITESSE,
  DEGAGE_VITESSE,
  CORDE,
  CORDE_DEGAGE,
  TIRE_PERIODE,
  TIRE_PREMIER,
  TIRE_PAS,
  TIRE_ELAN,
  LEVIER_APPUI,
  LEVIER_ANGLES,
  LEVIER_TIENT,
  LEVIER_PREMIER,
  LEVIER_PERIODE,
  POUSSE,
  POUSSE_CLES,
  POUSSE_DUREE,
  TAILLE_CIBLE,
  cibleTaille,
  TAILLE_PERIODE,
  TAILLE_PREMIER,
  PIC_CIBLE,
  PIC_PERIODE,
  PIC_PREMIER,
  PORTEUR_CLES,
  BOIT_CLES,
  BOIT_DUREE,
  FIERTE_CLES,
  FIERTE_DUREE,
  MAINS_HANCHES_CLES,
  jarreTendue,
  boitPrise,
  instantsDe,
  aCoupsTire,
  coupsTaille,
  coupsPic,
  appuisLevier,
  avanceCorde,
  angleLevier,
  leveeLevier,
  mixPose,
  poseSequence,
  versMonde,
  repereHumain,
  mainsCorde,
  placePorteur,
  deplacementHumain,
  poseHumain,
  appuiLevier,
} from './humain/ouvrier';
export { LEVIER, CISEAU, MAILLET, PIC, JARRE, PANIER, LevierBois, CiseauCuivre, MailletBois, PicPierre, JarreTerre, PanierDePains } from './humain/objets';
export {
  ASSISE_Y,
  ASSISE_Z,
  MAINS_CLAVIER,
  CLAVIER,
  BUREAU,
  ECRAN,
  HAUTEUR,
  SCRUTE_DUREE,
  SCRUTE_LUNETTES,
  SURPRIS_DUREE,
  SURPRIS_SAUT,
  SURPRIS_RETOMBE,
  POINTE_DUREE,
  POINTE_COUPS,
  POINTE_FACE,
  POINTE_TOURNE_DEFAUT,
  PATAUGE_PAS,
  PATAUGE_LONGUEUR,
  PATAUGE_VITESSE,
  PATAUGE_EAU_Y,
  PATAUGE_PLOUFS,
  CHASSE_DUREE,
  CHASSE_TAPES,
  VICTOIRE_DUREE,
  VICTOIRE_DECOLLE,
  VICTOIRE_ATTERRIT,
  VICTOIRE_REBOND,
  pointTete,
} from './humain/poses';

const T = G.tete;
const [TW, TH, TD] = G.torse;
const [JW, JD] = G.jambe;

// ——— Matériaux spéciaux (créés une fois) ———
let mats: { monture: THREE.MeshStandardMaterial; verre: THREE.MeshStandardMaterial; reflet: THREE.MeshBasicMaterial; filet: THREE.MeshStandardMaterial } | null = null;
function matsSpeciaux() {
  if (mats) return mats;
  const ft = filetTex().clone();
  ft.needsUpdate = true;
  ft.wrapS = ft.wrapT = THREE.RepeatWrapping;
  ft.repeat.set(3, 3);
  mats = {
    monture: new THREE.MeshStandardMaterial({ map: montureTex(), alphaTest: 0.5, roughness: 0.35, metalness: 0.1, side: THREE.DoubleSide }),
    verre: new THREE.MeshStandardMaterial({ color: '#d8ecff', transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.2, envMapIntensity: 1.6, depthWrite: false }),
    reflet: new THREE.MeshBasicMaterial({ map: refletVerreTex(), alphaTest: 0.5, color: '#e8f2ff', transparent: true, opacity: 0.8 }),
    filet: new THREE.MeshStandardMaterial({ map: ft, transparent: true, alphaTest: 0.35, opacity: 0.85, roughness: 0.9, side: THREE.DoubleSide, depthWrite: false }),
  };
  return mats;
}
const anneauMats = new Map<number, THREE.MeshBasicMaterial>();
function anneauMat(a: number) {
  const k = Math.round(clamp01(a) * 20);
  let m = anneauMats.get(k);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: '#eaf6ff', transparent: true, opacity: k / 20, depthWrite: false, toneMapped: true });
    anneauMats.set(k, m);
  }
  return m;
}
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

type Skins = ReturnType<typeof makeSkinsBase>;
function makeSkins(tenue: TenueTex): Skins {
  const cote = torseCoteTex(tenue);
  const chausDessus = chaussureTex(tenue, true), chausCote = chaussureTex(tenue, false);
  const main = mainTex(tenue), paume = mainTex(tenue, true);
  const socle = makeSkinsBase(tenue, cote, chausDessus, chausCote, main, paume);
  // tenues de la vidéo 9 : habits dans humain/plongeurTextures.ts
  if (estTenuePlongee(tenue)) {
    const h = habitsPlongee(tenue);
    return { ...socle, torse: h.torse, manche: h.manche, avantBras: h.avantBras, main: h.main, cuisse: h.cuisse, tibia: h.tibia, chaussure: h.chaussure } as unknown as Skins;
  }
  // tenue de la vidéo 12 : habits dans humain/termitesTextures.ts
  if (estTenueTermites(tenue)) {
    const h = habitsTermites(tenue, palDe(tenue));
    return { ...socle, torse: h.torse, manche: h.manche, avantBras: h.avantBras, cuisse: h.cuisse, tibia: h.tibia, chaussure: h.chaussure, ter: h } as unknown as Skins;
  }
  // tenues de la vidéo 11 : habits dans humain/chaloupeTextures.ts
  if (estTenueChaloupe(tenue)) {
    const h = habitsChaloupe(tenue, palDe(tenue));
    return { ...socle, torse: h.torse, manche: h.manche, avantBras: h.avantBras, cuisse: h.cuisse, tibia: h.tibia, chaussure: h.chaussure, cha: h } as unknown as Skins;
  }
  // tenues de la vidéo 10 : habits dans humain/hooverTextures.ts
  if (estTenueHoover(tenue)) {
    const h = habitsHoover(tenue, palDe(tenue));
    return { ...socle, torse: h.torse, manche: h.manche, avantBras: h.avantBras, cuisse: h.cuisse, tibia: h.tibia, chaussure: h.chaussure, hoo: h } as unknown as Skins;
  }
  // tenues de la vidéo 8 : habits dans humain/chicagoTextures.ts
  if (estTenueChicago(tenue)) {
    const h = habitsChicago(tenue, palDe(tenue));
    return { ...socle, torse: h.torse, manche: h.manche, avantBras: h.avantBras, cuisse: h.cuisse, tibia: h.tibia, chaussure: h.chaussure, chi: h } as unknown as Skins;
  }
  // tenues de la vidéo 5 : leurs habits viennent de humain/pontTextures.ts (la tête reste celle de textures.ts)
  if (estTenueMcCurdy(tenue)) {
    const h = habitsMcCurdy(tenue, palDe(tenue));
    return { ...socle, torse: h.torse, manche: h.manche, avantBras: h.avantBras, cuisse: h.cuisse, tibia: h.tibia, chaussure: h.chaussure, mcc: h } as unknown as Skins;
  }
  if (tenue === 'voyageur') {
    const v = habitsVoyageur(palDe(tenue));
    return { ...socle, torse: v.torse, manche: v.manche, avantBras: v.avantBras, main: v.main, cuisse: v.cuisse, tibia: v.tibia, chaussure: v.chaussure, voyageur: v } as unknown as Skins;
  }
  if (!estTenuePont(tenue)) return socle;
  const pont = habitsPont(tenue, palDe(tenue));
  return { ...socle, torse: pont.torse, manche: pont.manche, avantBras: pont.avantBras, cuisse: pont.cuisse, tibia: pont.tibia, chaussure: pont.chaussure, pont } as unknown as Skins;
}
function makeSkinsBase(tenue: TenueTex, cote: THREE.Texture, chausDessus: THREE.Texture, chausCote: THREE.Texture, main: THREE.Texture, paume: THREE.Texture) {
  return {
    nez: nezTex(tenue),
    tete: { px: teteCoteTex(tenue, true), nx: teteCoteTex(tenue, false), py: teteDessusTex(tenue), ny: teteDessousTex(tenue), nz: teteArriereTex(tenue) },
    torse: { pz: torseAvantTex(tenue), nz: torseArriereTex(tenue), px: cote, nx: cote, py: torseDessusTex(tenue), ny: bassinTex(tenue) },
    manche: mancheTex(tenue),
    avantBras: avantBrasTex(tenue),
    main: { px: main, nx: main, pz: main, nz: main, py: main, ny: paume },
    // (ouvrier : le dessus de la cuisse est de la PEAU ; avec la texture du bassin, un liseré de lin apparaissait sous le pagne)
    cuisse: { py: estOuvrier(tenue) ? cuisseTex(tenue) : bassinTex(tenue), px: cuisseTex(tenue), nx: cuisseTex(tenue), pz: cuisseTex(tenue), nz: cuisseTex(tenue), ny: cuisseTex(tenue) },
    tibia: tibiaTex(tenue),
    chaussure: { py: chausDessus, px: chausCote, nx: chausCote, pz: estOuvrier(tenue) ? piedAvantTex(tenue) : chausCote, nz: chausCote, ny: chausCote },
    calotte: { py: calotteDessusTex(), px: calotteCoteTex(), nx: calotteCoteTex(), pz: calotteCoteTex(), nz: calotteCoteTex(), ny: calotteCoteTex() },
    bord: { py: bordChapeauTex(), ny: bordChapeauDessousTex(), px: bordChapeauDessousTex(), nx: bordChapeauDessousTex(), pz: bordChapeauDessousTex(), nz: bordChapeauDessousTex() },
    filetRoule: filetRouleTex(),
    sac: { nz: sacTex('dos'), px: sacTex('cote'), nx: sacTex('cote'), py: sacTex('dessus'), ny: sacTex('dessus'), pz: sacTex('cote') },
    duvet: { px: duvetBoutTex(), nx: duvetBoutTex(), py: duvetTex(), ny: duvetTex(), pz: duvetTex(), nz: duvetTex() },
    pagne: { pz: pagneTex('avant'), nz: pagneTex('avant'), px: pagneTex('cote'), nx: pagneTex('cote'), py: pagneTex('dessus'), ny: pagneTex('dessus') },
    pan: panPagneTex(),
    ceinture: ceinturePagneTex(),
    joue: joueTex(tenue),
    pont: null as HabitsPont | null,
    voyageur: null as HabitsVoyageur | null,
    mcc: null as HabitsMcCurdy | null,
    chi: null as HabitsChicago | null,
    hoo: null as HabitsHoover | null,
    cha: null as HabitsChaloupe | null,
    ter: null as HabitsTermites | null,
  };
}
const skinCache = new Map<TenueTex, Skins>();
const skinsDe = (t: TenueTex) => {
  let s = skinCache.get(t);
  if (!s) skinCache.set(t, (s = makeSkins(t)));
  return s;
};

// ——— Morceaux ———
const Bras: React.FC<{ b: BrasPose; sx: number; sk: Skins; poignet?: React.ReactNode }> = ({ b, sx, sk, poignet }) => (
  <group position={[sx * G.epaule[0], G.epaule[1], G.epaule[2]]} quaternion={b.q}>
    <Box size={[0.2, 0.33, 0.22]} at={[0, -0.12, 0]} fallback={sk.manche} />
    <Joint at={[0, -G.bras1, 0]} rot={[b.coude, 0, 0]}>
      <Box size={[0.19, 0.2, 0.21]} at={[0, -0.1, 0]} fallback={sk.avantBras} />
      <Box size={[0.17, 0.12, 0.19]} at={[0, -G.bras2, 0]} skin={sk.main} />
      {b.doigt ? <Box size={[0.055, 0.14, 0.055]} at={[-sx * 0.045, -G.bras2 - 0.12, 0.05]} skin={sk.main} /> : null}
      {poignet}
    </Joint>
  </group>
);

const Jambe: React.FC<{ r: V3; genou: number; pied?: number; sx: number; sk: Skins; nu?: boolean; palme?: React.ReactNode }> = ({ r, genou, pied = 0, sx, sk, nu, palme }) => (
  <Joint at={[sx * G.hancheX, 0, 0]} rot={r}>
    <Box size={[JW, G.cuisse, JD]} at={[0, -G.cuisse / 2, 0]} skin={sk.cuisse} />
    <Joint at={[0, -G.cuisse, 0]} rot={[genou, 0, 0]}>
      <Box size={[JW - 0.005, 0.22, JD - 0.005]} at={[0, -0.11, 0]} fallback={sk.tibia} skin={sk.pont ? { py: sk.pont.cuisse.px } : undefined} />
      {/* cheville : pied = 0 pour les anciennes actions (rendu inchangé) */}
      <Joint at={[0, -0.26, 0]} rot={[pied, 0, 0]}>
        {nu ? (
          // pied nu : pas plus large que la jambe et plus épais qu'une semelle, pour qu'on ne lise jamais une sandale
          <Box size={[JW - 0.004, 0.105, JD + 0.05]} at={[0, 0.0125, 0.026]} skin={sk.chaussure} />
        ) : (
          <Box size={[JW + 0.01, 0.08, JD + 0.07]} at={[0, 0, 0.035]} skin={sk.chaussure} />
        )}
        {palme}
      </Joint>
    </Joint>
  </Joint>
);

/** Pagne court de lin (ouvrier) : un pavé autour des hanches, qui suit à moitié le buste, et un pan avant qui ballotte. */
const Pagne: React.FC<{ p: Pose; sk: Skins }> = ({ p, sk }) => {
  const l = p.largeur ?? 1, e = p.epaisseur ?? 1;
  return (
    <Joint at={[0, p.hanche, 0]} rot={[p.torse[0] * 0.3, p.torse[1] * 0.5, p.torse[2] * 0.5]}>
      {/* ceinture serrée à la taille, jupe un peu évasée qui s'arrête au-dessus du genou */}
      <Box size={[(TW + 0.035) * l, 0.07, (TD + 0.05) * e]} at={[0, 0.05, 0]} fallback={sk.ceinture} />
      <Box size={[(TW + 0.09) * l, 0.29, (TD + 0.11) * e]} at={[0, -0.13, 0]} skin={sk.pagne} />
      {/* pan avant en pointe (deux pavés), qui pend à la verticale et ballotte avec un temps de retard */}
      <Joint at={[0.035, 0.03, ((TD + 0.11) * e) / 2 + 0.014]} rot={[-p.torse[0] * 0.3 - (p.pagne ?? 0), 0, 0]}>
        <Box size={[0.2, 0.17, 0.03]} at={[0, -0.085, 0]} fallback={sk.pan} />
        <Box size={[0.12, 0.1, 0.028]} at={[0, -0.22, 0]} fallback={sk.pan} />
      </Joint>
    </Joint>
  );
};

const Lunettes: React.FC<{ p: Pose }> = ({ p }) => {
  const m = matsSpeciaux();
  const l = p.lunettes;
  return (
    <Joint at={[0, 0.04 + l.dy, T / 2 + 0.035 + l.dz]} rot={[l.rx, 0, l.rz]}>
      <mesh material={m.monture} castShadow>
        <planeGeometry args={[0.48, 0.24]} />
      </mesh>
      <mesh material={m.verre} position={[0, 0, -0.004]} renderOrder={2}>
        <planeGeometry args={[0.46, 0.22]} />
      </mesh>
      <mesh material={m.reflet} position={[0, 0, 0.003]}>
        <planeGeometry args={[0.48, 0.24]} />
      </mesh>
      {[1, -1].map((sx) => (
        <React.Fragment key={sx}>
          <Box size={[0.09, 0.022, 0.022]} at={[sx * 0.28, 0.095, -0.005]} color="#2a1c16" />
          <Box size={[0.022, 0.022, 0.36]} at={[sx * 0.33, 0.095, -0.19]} color="#2a1c16" />
        </React.Fragment>
      ))}
    </Joint>
  );
};

const Chapeau: React.FC<{ p: Pose; sk: Skins; filet: number }> = ({ p, sk, filet }) => {
  const m = matsSpeciaux();
  const c = p.chapeau;
  const L = 0.8 * filet; // longueur du filet baissé
  const demi = 0.48;
  return (
    <Joint at={[0, T / 2 - 0.05 + c.dy, 0]} rot={[c.rx - 3, 0, c.rz]}>
      {/* calotte en deux étages (silhouette de chapeau de brousse) */}
      <Box size={[0.68, 0.22, 0.68]} at={[0, 0.11, 0]} skin={sk.calotte} />
      <Box size={[0.56, 0.08, 0.5]} at={[0, 0.25, 0]} skin={sk.calotte} />
      <Box size={[0.98, 0.05, 0.98]} at={[0, 0.02, 0]} skin={sk.bord} />
      {/* filet relevé : un bourrelet de maille semi-transparente autour de la calotte */}
      {filet < 0.98 ? (
        <mesh material={m.filet} position={[0, 0.075, 0]} renderOrder={3}>
          <boxGeometry args={[0.72, 0.07 * (1 - filet) + 0.01, 0.72]} />
        </mesh>
      ) : null}
      {/* filet baissé : quatre pans qui tombent du bord */}
      {filet > 0.02
        ? ([
            [0, demi, 0],
            [0, -demi, Math.PI],
            [demi, 0, Math.PI / 2],
            [-demi, 0, -Math.PI / 2],
          ] as [number, number, number][]).map(([x, z, ry], i) => (
            <mesh key={i} material={m.filet} position={[x, 0.0 - L / 2, z]} rotation={[0, ry, 0]} renderOrder={3}>
              <planeGeometry args={[demi * 2, L]} />
            </mesh>
          ))
        : null}
    </Joint>
  );
};

// ——— Coiffes de la vidéo 3 ———
type SkinsFeutre = { bord: Record<string, THREE.Texture>; calotte: Record<string, THREE.Texture>; haut: Record<string, THREE.Texture> };
let feutre: SkinsFeutre | null = null;
function skinsFeutre(): SkinsFeutre {
  if (feutre) return feutre;
  const c = feutreCoteTex(), h = feutreCoteTex(true), d = feutreBordTex(true);
  feutre = {
    bord: { py: feutreBordTex(), ny: d, px: d, nx: d, pz: d, nz: d },
    calotte: { py: feutreDessusTex(), ny: d, px: c, nx: c, pz: c, nz: c },
    haut: { py: feutreDessusTex(), ny: d, px: h, nx: h, pz: h, nz: h },
  };
  return feutre;
}
/** Dimensions du feutre du garde (blocs) : largeur du bord, hauteur totale. */
export const CHAPEAU_GARDE = { bord: 1.06, hauteur: 0.33 };
/** Le feutre seul. Origine : centre de la base de la calotte (le dessous du bord), +Z = l'avant (l'insigne). */
const Feutre: React.FC = () => {
  const sk = skinsFeutre();
  return (
    <>
      <Box size={[CHAPEAU_GARDE.bord, 0.045, CHAPEAU_GARDE.bord]} at={[0, 0.0225, 0]} skin={sk.bord} />
      <Box size={[0.68, 0.2, 0.68]} at={[0, 0.125, 0]} skin={sk.calotte} />
      <Box size={[0.5, 0.11, 0.5]} at={[0, 0.275, 0]} skin={sk.haut} />
      <Box size={[0.1, 0.09, 0.02]} at={[0, 0.115, 0.345]} color={FEUTRE_INSIGNE} />
    </>
  );
};
/** Feutre à larges bords du garde, posé où l'on veut (chapeau tombé, accroché…). `at` = centre du dessous du bord ; `rot` en degrés (YXZ). */
export const ChapeauGarde: React.FC<{ at?: V3; rot?: V3; taille?: number }> = ({ at = [0, 0, 0], rot = [0, 0, 0], taille = 1 }) => (
  <Joint at={at} rot={rot} scale={taille}>
    <Feutre />
  </Joint>
);
/** Feutre sur la tête (repère de la tête) : repoussé en arrière, il laisse voir le front ; suit p.chapeau avec un temps de retard. */
const FeutreTete: React.FC<{ p: Pose }> = ({ p }) => {
  const c = p.chapeau;
  return (
    <Joint at={[0, T / 2 - 0.085 + c.dy, -0.02]} rot={[c.rx - 6, c.ry ?? 0, c.rz]}>
      <Feutre />
    </Joint>
  );
};
/** Casquette plate de l'habitant. */
const Casquette: React.FC<{ p: Pose }> = ({ p }) => {
  const c = p.chapeau;
  const t = casquetteTex(), v = casquetteTex(true);
  return (
    <Joint at={[0, T / 2 - 0.02 + c.dy, 0]} rot={[c.rx * 0.6 + 5, c.ry ?? 0, c.rz * 0.6]}>
      <Box size={[0.7, 0.1, 0.72]} at={[0, 0.05, -0.01]} skin={t} />
      <Box size={[0.6, 0.05, 0.4]} at={[0, 0.1, 0.12]} skin={t} />
      <Box size={[0.52, 0.035, 0.2]} at={[0, 0.02, 0.44]} skin={v} />
    </Joint>
  );
};

const Sac: React.FC<{ p: Pose; sk: Skins }> = ({ p, sk }) => (
  <Joint at={[0, TH - 0.04, -TD / 2]} rot={[p.sac, 0, 0]}>
    <Box size={[0.46, 0.54, 0.22]} at={[0, -0.28, -0.11]} skin={sk.sac} />
    <Box size={[0.56, 0.13, 0.15]} at={[0, 0.03, -0.12]} skin={sk.duvet} />
  </Joint>
);

export const Particules: React.FC<{ parts: Particule[]; anneaux?: Anneau[] }> = ({ parts, anneaux = [] }) => (
  <>
    {parts.map((q, i) => (
      <Joint key={i} at={q.p} rot={q.r ?? [0, 0, 0]}>
        <Box size={[q.s, q.s, q.s]} color={q.c} />
      </Joint>
    ))}
    {anneaux.map((a, i) => (
      <mesh key={`a${i}`} position={a.p} rotation={[-Math.PI / 2, 0, Math.PI / 4]} material={anneauMat(a.a)} renderOrder={4}>
        <ringGeometry args={[a.r * 0.82, a.r, 4, 1]} />
      </mesh>
    ))}
  </>
);

/** `voy` (voyageur seulement) : lunettes d'aviateur portées ou non, leur position (0 relevées … 1 baissées), sac à dos. */
const Corps: React.FC<{ p: Pose; sk: Skins; tenue: Tenue; filet: number; lunettes: boolean; face: THREE.Texture; coiffe?: boolean; cleTex?: string; voy?: { lunettes: boolean; visiere: number; sac: boolean }; sansBrasDroit?: boolean; plo?: { cle: string; palmes: [number, number]; appareilTenu: boolean } }> = ({ p, sk, tenue, filet, lunettes, face, coiffe = true, cleTex = tenue, voy, sansBrasDroit, plo }) => {
  const headSkin = useMemo(() => ({ ...sk.tete, pz: face }), [sk, face]);
  // la tête ne subit qu'une partie de l'écrasement (le visage reste lisible) ; sans carrure ni écrasement propre,
  // ces deux échelles valent exactement celles d'origine
  const teteScale = echelleTete(p);
  const r = p.respire;
  const j = p.joues ?? 0;
  return (
    <>
      <Joint at={[0, p.hanche, 0]}>
        <Jambe r={p.jambes[0].r} genou={p.jambes[0].genou} pied={p.jambes[0].pied} sx={1} sk={sk} nu={tenue === 'ouvrier'} palme={plo ? <PalmePlongee cle={plo.cle} flex={plo.palmes[0]} /> : undefined} />
        <Jambe r={p.jambes[1].r} genou={p.jambes[1].genou} pied={p.jambes[1].pied} sx={-1} sk={sk} nu={tenue === 'ouvrier'} palme={plo ? <PalmePlongee cle={plo.cle} flex={plo.palmes[1]} /> : undefined} />
      </Joint>
      {tenue === 'ouvrier' ? <Pagne p={p} sk={sk} /> : null}
      {sk.mcc && tenue === 'curieuse' ? <JupeMcCurdy p={p} hb={sk.mcc} /> : null}
      {sk.chi && tenue === 'mere' ? <JupeChicago p={p} hb={sk.chi} /> : null}
      {sk.cha ? <JupeChaloupe p={p} hb={sk.cha} cleTex={cleTex} /> : null}
      <Joint at={[0, p.hanche, 0]} rot={p.torse} scale={echelleTorse(p)}>
        <Joint scale={[1 + 0.012 * r, 1 + 0.012 * r, 1 + 0.03 * r]}>
          <Box size={[TW, TH, TD]} at={[0, TH / 2, 0]} skin={sk.torse} />
        </Joint>
        <Bras b={p.bras[0]} sx={1} sk={sk} poignet={voy ? <MontreVoyageur /> : undefined} />
        {sansBrasDroit && sk.mcc ? <EpauleVide hb={sk.mcc} fl={cleTex === 'elmer:fluo'} /> : <Bras b={p.bras[1]} sx={-1} sk={sk} />}
        {sk.mcc ? <BusteMcCurdy cleTex={cleTex} p={p} hb={sk.mcc} /> : null}
        {sk.chi ? <BusteChicago cleTex={cleTex} p={p} hb={sk.chi} /> : null}
        {sk.hoo ? <BusteHoover cleTex={cleTex} hb={sk.hoo} /> : null}
        {sk.cha ? <BusteChaloupe cleTex={cleTex} hb={sk.cha} /> : null}
        {sk.ter ? <BusteTermites p={p} /> : null}
        {sk.pont ? <HabitsBustePont tenue={cleTex} p={p} hb={sk.pont} /> : null}
        {tenue === 'explorateur' ? <Sac p={p} sk={sk} /> : null}
        {voy ? <HabitsBusteVoyageur p={p} sac={voy.sac} /> : null}
        {plo ? <BustePlongee cle={plo.cle} appareilTenu={plo.appareilTenu} /> : null}
        <Joint at={[G.cou[0], G.cou[1] + 0.008 * r, G.cou[2] + p.couAvance]} rot={p.cou}>
          <Joint scale={teteScale}>
            <Joint at={[0, T / 2, 0]}>
              <Box size={[T, T, T]} skin={headSkin} />
              <Box size={[0.08, 0.07, 0.045]} at={[0, -0.065, T / 2 + 0.02]} skin={sk.nez} />
              {/* joues gonflées : deux petits pavés qui sortent sur les côtés du bas du visage */}
              {j > 0.02
                ? [1, -1].map((sx) => <Box key={sx} size={[0.09 * j, 0.24, 0.3]} at={[sx * (T / 2 + 0.045 * j - 0.004), -0.115, 0.12]} skin={sk.joue} />)
                : null}
              {lunettes ? <Lunettes p={p} /> : null}
              {tenue === 'explorateur' ? <Chapeau p={p} sk={sk} filet={filet} /> : null}
              {tenue === 'garde' && coiffe ? <FeutreTete p={p} /> : null}
              {tenue === 'habitant' && coiffe ? <Casquette p={p} /> : null}
              {sk.pont && coiffe ? <CoiffeTetePont tenue={cleTex} p={p} /> : null}
              {sk.mcc ? <CoiffeMcCurdy cleTex={cleTex} p={p} coiffe={coiffe} /> : null}
              {sk.chi ? <CoiffeChicago cleTex={cleTex} p={p} coiffe={coiffe} /> : null}
              {sk.hoo ? <CoiffeHoover cleTex={cleTex} p={p} coiffe={coiffe} /> : null}
              {sk.cha ? <CoiffeChaloupe cleTex={cleTex} p={p} coiffe={coiffe} /> : null}
              {sk.ter ? <CoiffeTermites cleTex={cleTex} p={p} coiffe={coiffe} /> : null}
              {voy ? <TeteVoyageur p={p} casque={coiffe} lunettes={voy.lunettes} visiere={voy.visiere} /> : null}
              {plo ? <MasquePlongee cle={plo.cle} /> : null}
            </Joint>
          </Joint>
        </Joint>
      </Joint>
    </>
  );
};

/** Parapluie du gentleman : dans la main libre comme une canne (la pointe cherche le sol), ou pendu au creux du bras. */
const ParapluieTenu: React.FC<{ p: Pose; cote?: 1 | -1 }> = ({ p, cote }) => {
  const ex = (p as PosePont).pont;
  const mode = ex?.parapluie ?? 'canne';
  if (mode === 'aucun') return null;
  const c = ex?.parapluieCote ?? ((cote ? -cote : 1) as 1 | -1);
  const b = pointsBras(p, c > 0 ? 0 : 1);
  if (mode === 'bras') {
    // la poignée recourbée passe sur l'avant-bras ; il pend à la verticale
    const k = 0.45;
    const h: V3 = [b.coude[0] + (b.main[0] - b.coude[0]) * k, b.coude[1] + (b.main[1] - b.coude[1]) * k - 0.17, b.coude[2] + (b.main[2] - b.coude[2]) * k - 0.05];
    return <ParapluieFerme de={h} vers={[h[0], h[1] - 1, h[2] - 0.04]} />;
  }
  // canne : main basse, la pointe va chercher le sol un peu devant ; main haute, il prolonge l'avant-bras
  const bas = Math.max(0, Math.min(1, (1.02 - b.main[1]) / 0.22));
  const av: V3 = [b.main[0] - b.coude[0], b.main[1] - b.coude[1], b.main[2] - b.coude[2]];
  const n = Math.hypot(av[0], av[1], av[2]) || 1;
  const d: V3 = [c * 0.05 * bas + (av[0] / n) * (1 - bas), -bas + (av[1] / n) * (1 - bas), 0.14 * bas + (av[2] / n) * (1 - bas)];
  return <ParapluieFerme de={[b.main[0], b.main[1] + 0.03, b.main[2]]} vers={[b.main[0] + d[0], b.main[1] + 0.03 + d[1], b.main[2] + d[2]]} />;
};

export type HumainProps = {
  /** image LOCALE de l'action (0 = début) */
  f: number;
  /** action jouée (facultative quand `sequence` est donné ; 'idle' par défaut) */
  action?: ActionHumain;
  tenue: Tenue;
  /** pivot au sol (pour 'patauge' : au fond, l'eau arrive à PATAUGE_EAU_Y au-dessus) */
  at?: V3;
  /** rotation autour de Y en degrés (0 = regarde +Z) */
  yaw?: number;
  /** impose le regard : [x, y] dans −1..1 (x > 0 vers +X local, y > 0 vers le haut) ; tourne aussi un peu la tête */
  regard?: [number, number];
  /** décale les micro-mouvements (clignements, regards, rythme de frappe…) */
  graine?: string;
  /** 'pointe' : rotation (degrés) de la tête + buste vers la caméra ; > 0 = vers sa gauche (+X) */
  tourne?: number;
  /** explorateur : filet anti-moustique 0 = relevé (roulé sur le chapeau) → 1 = baissé */
  filet?: number;
  /** impose une expression (et sa bouche par défaut) — utile pour un narrateur */
  expr?: ExprHumain;
  /** impose une bouche */
  bouche?: BoucheHumain;
  /** la bouche bouge comme s'il parlait */
  parle?: boolean;
  /** lunettes (par défaut : oui pour 'chercheur', non pour 'explorateur') */
  lunettes?: boolean;
  /** échelle (1 = 1,9 bloc de haut) */
  taille?: number;
  /** ouvrier : graine du physique (carnation, coupe, carrure) ; par défaut = `graine`. Même valeur = même homme d'un plan à l'autre */
  physique?: string;
  /** enchaînement d'actions sur l'horloge `f` (remplace `action`) : transitions fondues, avances cumulées */
  sequence?: Etape[];
  /** garde, habitant : false = tête nue (défaut : coiffé) */
  chapeau?: boolean;
  /**
   * garde : image (de l'horloge `f`) où le chapeau s'envole. Il frémit 8 images avant, quitte la tête, monte, redescend
   * en tournoyant et reste posé au sol, là où il est tombé (le personnage, lui, continue). Trajectoire : volChapeau().
   */
  chapeauEnvol?: number;
  /** déplacement horizontal total du chapeau envolé, repère du personnage (défaut [0.35, 0, −0.6] : en arrière, sur sa gauche) */
  chapeauDerive?: V3;
  /** hauteur du sol où le chapeau se pose, par rapport à `at` (défaut 0) */
  chapeauSol?: number;
  /** gentleman : false = sans parapluie (défaut : il l'a, tenu comme une canne ou pendu au bras selon le geste) */
  parapluie?: boolean;
  /**
   * voyageur : lunettes d'aviateur, 0 = relevées sur le casque … 1 = baissées sur les yeux. Absent : ce que dit le geste
   * ('pencheTrou' : relevées ; 'ajusteLunettes' : il les baisse ; les autres : baissées). `lunettes={false}` les enlève.
   */
  visiere?: number;
  /** voyageur : sac à dos (défaut : sans, sauf avec les gestes de la vidéo 16 qui le portent) */
  sac?: boolean;
  /** elmer : 'vivant' (défaut, 1911), 'embaume' (peau de cire pâle, yeux fermés, bouche entrouverte, raide) ou 'fluo' (repeint en orange fluo, lumineux) */
  etat?: EtatElmer;
  /** elmer : le bras droit s'est détaché (manche vide à l'épaule ; le bras seul : <BrasElmer />) */
  sansBrasDroit?: boolean;
  /** forain : 'b' = le second jumeau ; spectateur : '0'…'3' ; ouvrier1931, acrobate : '0'…'2' (absent : tiré de la graine) */
  variante?: string;
  /** elmer dans le cercueil : épaules et tête resserrées (GABARIT_CERCUEIL) ; automatique pour 'porte' */
  cercueil?: boolean;
  /** elmer fluo : intensité de la lueur (0…1, défaut 0,32) */
  lueur?: number;
  /** plongeur, photographe : false = sans masque, bouteille ni palmes (défaut : équipé) */
  equipe?: boolean;
} & OptionsAction;

export const Humain: React.FC<HumainProps> = ({
  f,
  action = 'idle',
  tenue,
  at = [0, 0, 0],
  yaw = 0,
  regard,
  graine = 'humain',
  tourne,
  filet = 0,
  expr,
  bouche,
  parle,
  lunettes,
  taille = 1,
  physique,
  sequence,
  cote,
  meneur,
  instants,
  periode,
  pas,
  cles,
  cible,
  tient,
  effets,
  retard = 0,
  appuiY,
  pente = 0,
  allure,
  tasY,
  chapeau = true,
  chapeauEnvol,
  chapeauDerive,
  chapeauSol,
  parapluie = true,
  visiere,
  sac,
  humeur,
  frein,
  assis,
  etat = 'vivant',
  sansBrasDroit = false,
  variante,
  cercueil,
  lueur,
  lampe,
  balaye,
  equipe = true,
  enfoncement,
  posture,
  roulis,
}) => {
  // ouvrier : carnation, coupe et carrure tirées de la graine (une équipe n'est pas faite de clones)
  const ph = tenue === 'ouvrier' ? physiqueOuvrier(physique ?? graine) : null;
  // ouvrier de chantier : variante (chemise, casque, carnation) tirée de la graine
  const estMcc = estTenueMcCurdy(tenue);
  const cleTex: TenueTex = ph ? ph.tex : estTenuePlongee(tenue) ? (clePlongee(tenue as TenuePlongee, variante, physique ?? graine) as TenueTex) : tenue === 'ouvrierChantier' ? cleChantier(physique ?? graine) : estTenueChicago(tenue) ? (cleChicago(tenue as TenueChicago, variante, physique ?? graine) as TenueTex) : estTenueHoover(tenue) ? (cleHoover(tenue as TenueHoover, variante, physique ?? graine) as TenueTex) : estTenueChaloupe(tenue) ? (cleChaloupe(tenue as TenueChaloupe, variante, physique ?? graine) as TenueTex) : estMcc ? (cleMcCurdy(tenue as TenueMcCurdy, etat, variante, physique ?? graine) as TenueTex) : tenue;
  const gabarit = cercueil || (cercueil === undefined && tenue === 'elmer' && (action === 'porte' || sequence?.some((e) => e.action === 'porte'))) ? GABARIT_CERCUEIL : null;
  const sk = skinsDe(cleTex);
  const options = { tourne, cote, meneur, instants, periode, pas, cles, cible, tient, effets, appuiY, allure, tasY, humeur, frein, assis, lampe, balaye, enfoncement, posture, roulis, ...(ph ? { largeur: ph.largeur, epaisseur: 1 + (ph.largeur - 1) * 0.6, teteTaille: ph.tete } : {}), ...(gabarit ?? {}), ...(tenue === 'enfant' ? { teteTaille: TETE_ENFANT } : {}) };
  // `retard` décale la posture, pas le déplacement (file à la corde : en vague, mais solidaire)
  const fp = f - retard;
  const suite = sequence ? poseSequence(sequence, fp, graine, options) : null;
  const p = suite ? suite.pose : poseHumain(action, fp, graine, options);
  if (regard) {
    p.regard = [Math.max(-1, Math.min(1, regard[0] * 1.5)), Math.max(-1, Math.min(1, regard[1] * 1.5))];
    p.cou = [p.cou[0] - regard[1] * 12, p.cou[1] + regard[0] * 22, p.cou[2]];
  }
  if (expr) {
    p.expr = expr;
    p.bouche = BOUCHE_EXPR[expr];
  }
  if (bouche) p.bouche = bouche;
  if (parle) {
    const v = noise(graine + 'parle', fp / 2.6);
    p.bouche = v > 0.25 ? 'ouvert' : v > -0.2 ? (p.expr === 'content' || p.expr === 'emerveille' ? 'sourire' : 'neutre') : 'O';
  }
  // vidéo 7 : Elmer embaumé ou fluo est inerte (yeux fermés, bouche entrouverte dessinée par sa texture, pas de souffle) ;
  // le croque-mort a la figure longue
  if (tenue === 'elmer' && etat !== 'vivant') {
    p.expr = 'neutre';
    p.bouche = 'aucune';
    p.paupiere = 2;
    p.regard = [0, 0];
    p.respire = 0;
    p.joues = 0;
  }
  if (tenue === 'croqueMort') {
    const e = p.teteS ?? [1, 1, 1];
    p.teteS = [e[0] * 0.9, e[1] * 1.13, e[2] * 0.95];
  }
  const gx = Math.round(Math.max(-1, Math.min(1, p.regard[0])));
  const gy = Math.round(Math.max(-1, Math.min(1, p.regard[1])));
  const face = faceTex(cleTex, p.expr, p.paupiere as Paupiere, gx, gy, p.bouche);
  const avance = sequence ? (retard ? poseSequence(sequence, f, graine, options).avance : (suite as { avance: number }).avance) : deplacementHumain(action, f, options);
  // sol en pente : l'avance monte avec lui (le corps reste d'aplomb), la poussière de ses pas aussi
  // garde : chapeau qui s'envole (il part du dessus de la tête telle qu'elle était à l'image `chapeauEnvol`)
  let coiffe = chapeau && !p.chapeau.cache;
  let vol: ReturnType<typeof volChapeau> | null = null;
  if (tenue === 'garde' && chapeau && chapeauEnvol !== undefined) {
    if (f >= chapeauEnvol) {
      const fe = chapeauEnvol - retard;
      const pe = sequence ? poseSequence(sequence, fe, graine, options).pose : poseHumain(action, fe, graine, options);
      const ave = sequence ? poseSequence(sequence, chapeauEnvol, graine, options).avance : deplacementHumain(action, chapeauEnvol, options);
      const d = _ouvrier.pointTeteS(pe, [0, T / 2, 0]);
      coiffe = false;
      vol = volChapeau(f - chapeauEnvol, [d[0] + pe.pos[0], d[1] + pe.pos[1], d[2] + pe.pos[2] + ave], { sol: chapeauSol, derive: chapeauDerive });
    } else if (f >= chapeauEnvol - 8) {
      const u = (f - (chapeauEnvol - 8)) / 8;
      p.chapeau = { ...p.chapeau, dy: p.chapeau.dy + 0.05 * u * u + 0.012 * Math.sin(f * 2.4) * u, rx: p.chapeau.rx - 12 * u * u + 3 * Math.sin(f * 2.1) * u };
    }
  }
  const tanPente = pente ? Math.tan((pente * Math.PI) / 180) : 0;
  if (tanPente) p.particules = p.particules.map((q) => ({ ...q, p: [q.p[0], q.p[1] + q.p[2] * tanPente, q.p[2]] }));
  return (
    <Joint at={at} rot={[0, yaw, 0]} scale={taille}>
      <group position={[0, avance * tanPente, avance]}>
        <JointLueur fluo={cleTex === 'elmer:fluo'} lueur={lueur} at={p.pos} rot={p.rot} scale={squash(p.s)}>
          <Corps
            p={p}
            sk={sk}
            tenue={tenue}
            filet={filet}
            lunettes={tenue === 'voyageur' ? false : (lunettes ?? (tenue === 'chercheur' || tenue === 'legiste'))}
            face={face}
            coiffe={coiffe}
            cleTex={cleTex}
            voy={tenue === 'voyageur' ? { lunettes: lunettes !== false, visiere: visiere ?? (p as PoseTunnel).tunnel?.visiere ?? 1, sac: sac ?? (p as PoseTunnel).tunnel?.sac ?? false } : undefined}
            sansBrasDroit={sansBrasDroit}
            plo={estTenuePlongee(tenue) && equipe ? { cle: cleTex, palmes: (p as PosePlongee).plo?.palmes ?? [0, 0], appareilTenu: !!(p as PosePlongee).plo?.appareil } : undefined}
          />
        </JointLueur>
        {(p as PoseMcCurdy).mcc?.objets?.length ? <ObjetsMcCurdy objets={(p as PoseMcCurdy).mcc!.objets!} /> : null}
        {(p as PoseChicago).chi?.objets?.length ? <ObjetsChicago objets={(p as PoseChicago).chi!.objets!} /> : null}
        {(p as PoseHoover).hoo?.objets?.length ? <ObjetsHoover objets={(p as PoseHoover).hoo!.objets!} /> : null}
        {(p as PoseChaloupe).chal?.objets?.length ? <ObjetsChaloupe objets={(p as PoseChaloupe).chal!.objets!} cleTex={cleTex} /> : null}
        {(p as PoseTermites).ter?.objets?.length ? <ObjetsTermites objets={(p as PoseTermites).ter!.objets!} /> : null}
        {(p as PosePlongee).plo ? <ObjetsPlongee plo={(p as PosePlongee).plo!} graine={graine} /> : null}
        {p.objets && p.objets.length ? <ObjetsTenus objets={p.objets} /> : null}
        {tenue === 'gentleman' && parapluie ? <ParapluieTenu p={p} cote={cote} /> : null}
      </group>
      <Particules parts={p.particules} anneaux={p.anneaux} />
      {vol ? <ChapeauGarde at={vol.p} rot={vol.r} /> : null}
    </Joint>
  );
};
/** Nombre d'actions ajoutées par la vidéo 3 (sert aussi à garantir que humain/garde.ts est chargé avec Humain). */
export const NB_ACTIONS_GARDE = ACTIONS_GARDE.length;
/** Nombre de gestes ajoutés par la vidéo 5 (garantit que humain/pont.ts est chargé avec Humain). */
export const NB_ACTIONS_PONT = ACTIONS_PONT.length;
/** Articulation du corps, avec la lueur de l'orange fluo quand il le faut. */
const JointLueur: React.FC<{ fluo: boolean; lueur?: number; at: V3; rot: V3; scale: V3; children?: React.ReactNode }> = ({ fluo, lueur, at, rot, scale, children }) =>
  fluo ? (
    <LueurFluo intensite={lueur}>
      <Joint at={at} rot={rot} scale={scale}>
        {children}
      </Joint>
    </LueurFluo>
  ) : (
    <Joint at={at} rot={rot} scale={scale}>
      {children}
    </Joint>
  );
/** Nombre de gestes ajoutés par la vidéo 7 (garantit que humain/mccurdy.ts est chargé avec Humain). */
export const NB_ACTIONS_MCCURDY = ACTIONS_MCCURDY.length;
/** Nombre de gestes ajoutés par la vidéo 6 (garantit que humain/tunnel.ts est chargé avec Humain). */
export const NB_ACTIONS_TUNNEL = ACTIONS_TUNNEL.length;
/** Nombre de gestes ajoutés par la vidéo 8 (garantit que humain/chicago.ts est chargé avec Humain). */
export const NB_ACTIONS_CHICAGO = ACTIONS_CHICAGO.length;

// ——— Moustiques ———
/** Position (déterministe) du i-ème moustique d'un nuage. */
export function moustiquePos(f: number, centre: V3, rayon: number, i: number, graine = 'moustiques'): V3 {
  const R = (k: number) => random(`${graine}:${i}:${k}`);
  const w1 = 0.12 + 0.14 * R(1), w2 = 0.2 + 0.2 * R(2), w3 = 0.3 + 0.3 * R(3);
  const p1 = R(4) * 6.28, p2 = R(5) * 6.28, p3 = R(6) * 6.28;
  // trajectoire en boucles + petits sauts brusques (le bruit rapide donne le vol en zigzag)
  const jx = noise(`${graine}${i}jx`, f / 3.2), jy = noise(`${graine}${i}jy`, f / 2.7), jz = noise(`${graine}${i}jz`, f / 3.5);
  const sens = R(7) > 0.5 ? 1 : -1;
  return [
    centre[0] + rayon * (0.75 * Math.sin(sens * w1 * f + p1) + 0.25 * Math.sin(w3 * f + p3) + 0.18 * jx),
    centre[1] + rayon * (0.45 * Math.sin(w2 * f + p2) + 0.15 * jy),
    centre[2] + rayon * (0.75 * Math.cos(sens * w1 * f * 0.93 + p1) + 0.25 * Math.cos(w3 * f * 1.1 + p2) + 0.18 * jz),
  ];
}

/** Nuage de moustiques : petits pixels sombres qui tournent de façon erratique (déterministe), ailes qui battent. */
export const Moustiques: React.FC<{ f: number; centre: V3; rayon?: number; nombre?: number; graine?: string; taille?: number }> = ({
  f,
  centre,
  rayon = 0.6,
  nombre = 7,
  graine = 'moustiques',
  taille = 0.045,
}) => (
  <>
    {Array.from({ length: nombre }, (_, i) => {
      const p = moustiquePos(f, centre, rayon, i, graine);
      const q = moustiquePos(f + 1, centre, rayon, i, graine);
      const yawM = (Math.atan2(q[0] - p[0], q[2] - p[2]) * 180) / Math.PI;
      const bat = (f + i) % 2 === 0 ? 35 : -25;
      return (
        <Joint key={i} at={p} rot={[0, yawM, 0]}>
          <Box size={[taille * 0.6, taille * 0.6, taille]} color={MOUSTIQUE.corps} />
          {[1, -1].map((sx) => (
            <Joint key={sx} at={[sx * taille * 0.3, taille * 0.25, 0]} rot={[0, 0, sx * bat]}>
              <Box size={[taille * 0.9, taille * 0.12, taille * 0.5]} at={[sx * taille * 0.45, 0, 0]} color={MOUSTIQUE.aile} />
            </Joint>
          ))}
        </Joint>
      );
    })}
  </>
);
/** Nombre de gestes ajoutés par la vidéo 9 (garantit que humain/plongeur.ts est chargé avec Humain). */
export const NB_ACTIONS_PLONGEUR = ACTIONS_PLONGEUR.length;
/** Nombre de gestes ajoutés par la vidéo 10 (garantit que humain/hoover.ts est chargé avec Humain). */
export const NB_ACTIONS_HOOVER = ACTIONS_HOOVER.length;
/** Nombre de gestes ajoutés par la vidéo 11 (garantit que humain/chaloupe.ts est chargé avec Humain). */
export const NB_ACTIONS_CHALOUPE = ACTIONS_CHALOUPE.length;
/** Nombre de gestes ajoutés par la vidéo 12 (garantit que humain/termites.ts est chargé avec Humain). */
export const NB_ACTIONS_TERMITES = ACTIONS_TERMITES.length;
/** Nombre de gestes ajoutés par la vidéo 13 (garantit que humain/gibraltar.ts est chargé avec Humain). */
export const NB_ACTIONS_GIBRALTAR = ACTIONS_GIBRALTAR.length;
export const NB_ACTIONS_DINOS = ACTIONS_DINOS.length;
