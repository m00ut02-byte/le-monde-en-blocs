// Index PARTAGÉ des objets de la vidéo 11 : chaque agent n'y AJOUTE que ses propres lignes export … from.
export {};
export { ChapeauTirage, LOOK_TIRAGE, CAMERA_TIRAGE, CAMERA_TIRAGE_FIN, OMBRES_TIRAGE } from './Tirage';
export { Lanterne, LANTERNE, vacille, Plouf, Ecope, Chale } from './Bord';
export { FouleChaloupe, habitsFoule, meresFoule } from './Foule';
export type { ActionFoule, ConsignePlace, PropsFoule } from './Foule';
