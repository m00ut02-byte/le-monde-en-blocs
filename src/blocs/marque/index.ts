// MODULE DE MARQUE « Le Monde en Blocs » — le seul point d'entrée pour toutes les vidéos de la chaîne.
//
//   import { Mondo, Filigrane, visibiliteFiligrane, FinDeVideo, CUES_FIN, PALETTE, Logotype } from '../marque';
//
// - Mondo : la mascotte 3D (petite planète en blocs + lune carrée), à poser dans un <Stage> du kit ou dans
//   le <Studio> de la marque. 9 expressions, 4 bouches de parole, regard, paupières, écrasement, lune-main.
// - MondoPlat : la même mascotte à plat (2D, SVG) pour les calques (icône, signature).
// - Filigrane : calque 2D 1080 × 1920 anti-repost (règle de placement : voir Filigrane.tsx).
// - FinDeVideo : la fin de marque de 42 images (« ABONNE-TOI » claqué, « À DEMAIN ! », clin d'œil) ; CUES_FIN
//   donne ses repères sonores en images locales.
// - PALETTE, Logotype, Lettrage : les couleurs et le lettrage de la chaîne.
//
// Le dessin validé vit dans ./c/ (piste C) : ne pas l'importer directement, passer par ce fichier.

// ——— la mascotte ———
export { Mascotte as Mondo, vieMascotte as vieMondo, orbiteLune, LUNE_MAISON, PX as PX_MONDO } from './c/Mascotte';
export type { MascotteProps as MondoProps, VieMascotte as VieMondo } from './c/Mascotte';
export { EXPRESSIONS } from './c/visage';
export type { Expression, Parole, Paupiere, Cran, EtatVisage } from './c/visage';
export { Mini as MondoPlat } from './c/Mini';
export type { MiniProps as MondoPlatProps } from './c/Mini';

// ——— le plateau de la marque (pour un plan « narrateur » avec Mondo) ———
export { Studio, LOOK_JOUR, LOOK_NUIT, FOND_JOUR, FOND_NUIT, LAMPE_JOUR } from './c/Studio';
export type { Fond, Lampe, OmbreSol } from './c/Studio';

// ——— couleurs et lettrage ———
export { MARQUE as PALETTE, PIGMENTS, TONS_PLAT } from './c/palette';
export type { Tons } from './c/palette';
export { Logotype } from './c/Logotype';
export { Lettrage, largeurTexte, capitale } from './c/lettres';
export type { LettrageProps } from './c/lettres';

// ——— le filigrane ———
export { Filigrane, FILIGRANE, visibiliteFiligrane } from './Filigrane';

// ——— la fin de marque ———
export { FinDeVideo, CUES_FIN, VOIX_FIN, calageVoixFin, FIN_DUREE, FIN_IMPACT, FIN_VOIX, FIN_CLIN, FIN_TEXTE, FIN_NOM, etatFin, camFin } from './FinDeVideo';
export type { CueMarque } from './FinDeVideo';
export { BoutonAbonne } from './c/Fin';

// ——— Mondo guide : la mascotte DANS les scènes (accroche à l'écran, lèvres calées sur la voix, lune-main, gestes) ———
// Détail et exemples : ./guide/MondoGuide.tsx, ./guide/gestes.ts ; rapport : out/blocs/pyramide/rapports/mondo.md
export { MondoGuide, poseMondoGuide, ancreEcran, versEcran, repereCam, retardEcran, profondeurNette, DIAMETRE_MONDO } from './guide';
export { bouchesVoix, energieVoix, syllabes, tracerBouches, enveloppeDe } from './guide';
export { G as GESTES, pointerVers, avanceCorde, dureeTraction, imagesTapes, LUMIERE_MONDO } from './guide';
export { zonesTouchees, BANDE_SOUS_TITRES, COIN_FILIGRANE } from './guide';
export { extraitVoix, imageMot, rangMot } from './guide';
export type { ZoneInterdite } from './guide';
export type { MondoGuideProps, PoseMondo, PlaceEcran, PlaceMonde, AncreEcran, MesureEcran, RepereCam, LigneVoix, MotVoix, OptionsBouches, Syllabe, Geste, Apport, Contexte, CibleLune, Pointage, LumiereMondo } from './guide';
