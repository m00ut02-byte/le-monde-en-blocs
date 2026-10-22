// MONDO GUIDE — Mondo dans les scènes (voir MondoGuide.tsx). Point d'entrée : passer par '../marque' (index.ts de la marque).
export { MondoGuide } from './MondoGuide';
export { poseMondoGuide, zonesTouchees, BANDE_SOUS_TITRES, COIN_FILIGRANE } from './pose';
export type { MondoGuideProps, PoseMondo, PlaceEcran, PlaceMonde, ZoneInterdite } from './pose';
export { ancreEcran, versEcran, repereCam, retardEcran, profondeurNette, DIAMETRE_MONDO } from './ecran';
export type { AncreEcran, MesureEcran, RepereCam } from './ecran';
export { bouchesVoix, energieVoix, syllabes, tracerBouches, enveloppeDe, extraitVoix, imageMot, rangMot } from './levres';
export type { LigneVoix, MotVoix, OptionsBouches, Syllabe } from './levres';
export { G, pointerVers, avanceCorde, dureeTraction, imagesTapes } from './gestes';
export type { Geste, Apport, Contexte, CibleLune, Pointage } from './gestes';
export { LUMIERE_MONDO } from './lumiere';
export type { LumiereMondo } from './lumiere';
