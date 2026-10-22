// Index PARTAGÉ des objets de la vidéo McCurdy : chaque agent n'y AJOUTE que ses propres lignes.
export {};
export * from './Cercueil';
export * from './TrainVapeur';
export * from './Charrette';
// — foire : accessoires (S04-S12). Notice : src/blocs/notices/foire-mccurdy.md
export { Piece, Cruche, SacButin, Revolver, PinceauGeant, Pince, Truelle, Lanterne, Eclat, CRUCHE, REPERE_SAC, REPERES_REVOLVER, PINCEAU_GEANT, PINCE, TRUELLE, LANTERNE } from './Accessoires';
export type { PropsPiece } from './Accessoires';
