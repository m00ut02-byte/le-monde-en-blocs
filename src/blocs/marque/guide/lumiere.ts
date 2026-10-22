import * as THREE from 'three';
import { PIGMENTS, Tons } from '../c/palette';

// La LUMIÈRE PROPRE de Mondo guide.
//
// Le piège (vu sur la bannière) : sous un soleil chaud et bas, le bleu de Mondo s'éteint (il n'y a presque pas de
// bleu dans cette lumière), puis l'étalonnage « film » et le halo le tirent vers le violet ; à contre-jour son
// visage tombe dans le noir. La bannière s'en sortait avec 4 lampes ponctuelles : impossible dans une scène, elles
// éclairent aussi le décor et les personnages voisins (une tache verdâtre sur le calcaire).
//
// Ici la lumière locale est portée par la MATIÈRE de Mondo, pas par des lampes :
//   - `propre`  : une part de ses couleurs est émise telle quelle (comme s'il était éclairé de face par une lampe
//                 douce qui ne touche que lui) : son bleu reste bleu et son visage lisible, même à l'ombre ;
//   - `couleur` : la teinte de cette lampe (un rien jaune-vert : elle compense le virage au violet de l'étalonnage) ;
//   - `reponse` : ce qu'il renvoie des VRAIES lumières de la scène (soleil, ciel, ombres portées du décor). C'est ce
//                 qui le garde DANS la scène : un flanc au soleil, un flanc à l'ombre, la teinte de l'ambiance.
// Rien ne déborde sur le décor. Mondo guide a ses propres textures (un jeu de pigments par réglage) : la mascotte
// de la fin de marque et du logo n'est pas touchée.

export type LumiereMondo = {
  /** part de lumière propre (0 = aucune : Mondo ne dépend que de la scène) */
  propre: number;
  /** teinte de la lumière propre */
  couleur: string;
  /** réponse aux lumières de la scène (couleur multipliée à ce qu'il reçoit) */
  reponse: string;
  /** part de lumière propre de la lune (par défaut : comme le corps) */
  lune?: number;
  /** réponse de la lune aux lumières de la scène (par défaut : comme le corps) */
  reponseLune?: string;
  /** reflets du ciel sur ses blocs (0,35 = réglage du kit) */
  reflets?: number;
  /** assombrit ses blancs (yeux, calotte de glace) pour qu'ils ne brûlent pas dans le halo : 1 = pigments de la marque */
  blancs?: number;
};

/**
 * Réglages prêts à l'emploi, contrôlés à la pipette sur la plaque du visage (cible : le bleu de la marque #2B6FF2,
 * teinte 220°) dans src/blocs/pyramide/tests/TestMondo.tsx. Passer l'un d'eux à la prop `lumiere` de <MondoGuide> ;
 * un réglage est FIXE pour un plan (ne pas l'animer image par image : chaque variante crée ses textures).
 */
export const LUMIERE_MONDO = {
  /** soleil bas et chaud du désert, aube ou matin (DESERT_AUBE, DESERT_JOUR) */
  desert: { propre: 1.15, couleur: '#f2fbe8', reponse: '#b4cec2', lune: 0.3, reponseLune: '#b9c0c4', reflets: 0.3, blancs: 0.82 } as LumiereMondo,
  /** soir orangé (DESERT_SOIR, DESERT_CREPUSCULE) : la lumière est plus rouge, on la filtre davantage */
  soir: { propre: 1.2, couleur: '#eefbe6', reponse: '#a8c6ba', lune: 0.32, reponseLune: '#aab8c0', reflets: 0.28, blancs: 0.82 } as LumiereMondo,
  /** look studio / maquette de labo : lumière douce, fond sombre */
  studio: { propre: 0.8, couleur: '#f2fbea', reponse: '#c4d6cf', lune: 0.2, reponseLune: '#c8ccd0', reflets: 0.35, blancs: 0.88 } as LumiereMondo,
  /** aucune correction : la mascotte telle que le kit l'éclaire (pour comparer) */
  brut: { propre: 0, couleur: '#000000', reponse: '#ffffff', reflets: 0.35 } as LumiereMondo,
};

const cacheTons = new Map<string, Tons>();
/** Jeu de pigments réservé à un réglage de lumière (mêmes couleurs que la marque, textures et matières à part). */
export function tonsPour(l: LumiereMondo): Tons {
  const cle = JSON.stringify(l);
  let t = cacheTons.get(cle);
  if (!t) {
    if (cacheTons.size > 24) console.warn('MondoGuide : trop de réglages de lumière différents (ne pas animer la prop `lumiere`).');
    const k = l.blancs ?? 1;
    const foncer = (c: string) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
    t = k === 1 ? { ...PIGMENTS } : { ...PIGMENTS, glace: [foncer(PIGMENTS.glace[0]), foncer(PIGMENTS.glace[1])], visage: { ...PIGMENTS.visage, blanc: foncer(PIGMENTS.visage.blanc), reflet: foncer(PIGMENTS.visage.reflet) } };
    cacheTons.set(cle, t);
  }
  return t;
}

const noir = new THREE.Color('#000000');
const tmp = new THREE.Color();

function regler(m: THREE.Material, propre: number, couleur: string, reponse: string, reflets: number) {
  const s = m as THREE.MeshStandardMaterial;
  if (!s.isMeshStandardMaterial) return;
  if (propre > 0) {
    if (s.emissiveMap !== s.map) {
      s.emissiveMap = s.map;
      s.needsUpdate = true;
    }
    s.emissive.set(couleur);
    s.emissiveIntensity = propre;
  } else {
    if (s.emissiveMap) {
      s.emissiveMap = null;
      s.needsUpdate = true;
    }
    s.emissive.copy(noir);
  }
  if (!s.color.equals(tmp.set(reponse))) s.color.copy(tmp);
  s.envMapIntensity = reflets;
}

/**
 * Applique le réglage aux matières de Mondo (`corps`) et de sa lune (`lune`), et règle ses ombres portées.
 * À appeler après chaque rendu React (les expressions changent de textures, donc de matières).
 */
export function eclairerMondo(corps: THREE.Object3D | null, lune: THREE.Object3D | null, l: LumiereMondo, ombre: boolean, coupe: THREE.Plane[] | null = null) {
  const passe = (racine: THREE.Object3D | null, propre: number, reponse: string) => {
    racine?.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = ombre;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        regler(m, propre, l.couleur, reponse, l.reflets ?? 0.35);
        // ligne de coupe (G.surgir avec `bord`) : les matières sont propres à Mondo guide, rien d'autre n'est coupé
        if (m.clippingPlanes !== coupe) {
          m.clippingPlanes = coupe;
          m.clipShadows = true;
        }
      }
    });
  };
  passe(corps, l.propre, l.reponse);
  passe(lune, l.lune ?? l.propre, l.reponseLune ?? l.reponse);
}
