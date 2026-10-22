// Index PARTAGÉ des décors de la vidéo McCurdy : chaque agent n'y AJOUTE que ses propres lignes.
export {};
// — trainfantome : train fantôme de 1976 (S01-S03) et cinéma (S13). Notice : src/blocs/notices/train-fantome.md
export { TrainFantome, Wagonnet, LOOK_TRAIN, REPERES_TRAIN, POTENCE } from './TrainFantome';
export type { PropsTrainFantome } from './TrainFantome';
export { Cinema, LOOK_CINEMA, REPERES_CINEMA, coinsEcran } from './Cinema';
export type { PropsCinema } from './Cinema';
export * from './Ouest';
export * from './Boutique';
export { Poussiere, Lanterne as LanterneSherif, Corbeaux } from './ouest/elements';
export type { Corbeau } from './ouest/elements';
// — foire : foire (tente, musée, entrée, atelier), légiste, cimetière (S09-S12). Notice : src/blocs/notices/foire-mccurdy.md
export { Foire } from './Foire';
export type { PropsFoire, LieuFoire } from './Foire';
export { Legiste } from './Legiste';
export type { PropsLegiste } from './Legiste';
export { Cimetiere } from './Cimetiere';
export type { PropsCimetiere } from './Cimetiere';
export { LOOK_FOIRE, LOOK_ATELIER, LOOK_LEGISTE, LOOK_CIMETIERE, REPERES_FOIRE } from './foire/reperes';
export { Guirlande, AmpouleNue, PlaqueTexte, texTexte, grilleTexte } from './foire/commun';
