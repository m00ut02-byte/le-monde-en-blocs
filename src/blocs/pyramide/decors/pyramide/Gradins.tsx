import React, { useMemo } from 'react';
import { geometrieAssises, geometrieLisse } from './geometries';
import { GABARIT } from './gabarit';
import { creerMatieresPyramide } from './matieres';

// LA PYRAMIDE : gradins générés hors grille (un maillage par paquet de dix assises complètes, un par assise
// isolée ; toutes les géométries sont en cache), tronquée à un nombre d'assises quelconque, ravalée du
// sommet vers la base, ou montrée en « écorché » (cœur visible sous un parement fantôme).

const borne = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const PAQUET = 10;

/** Échelle verticale du « pop » d'une assise en fonction de sa progression (0 → 1) : jaillit, dépasse, se tasse. */
export function popAssise(p: number): [number, number] {
  const u = borne(p, 0, 1);
  const sortie = (t: number) => 1 - (1 - t) * (1 - t) * (1 - t);
  // monte de 5 % à 114 % sur la première moitié, puis retombe à 100 %
  const sy = u < 0.55 ? 0.05 + (1.14 - 0.05) * sortie(u / 0.55) : 1.14 - 0.14 * (0.5 - 0.5 * Math.cos((Math.PI * (u - 0.55)) / 0.45));
  const sxz = u < 0.55 ? 0.992 + 0.008 * sortie(u / 0.55) : 1;
  return [sxz, sy];
}

export type PropsPyramide = {
  /**
   * Nombre d'assises posées, de 0 à 150, FRACTIONNAIRE : la partie décimale est la progression du « pop »
   * de l'assise en cours (75 = 75 assises, terrasse à y = 75 ; 75,4 = la 76e est en train de jaillir).
   * Défaut : 150 (pyramide complète en gradins bruts).
   */
  assises?: number;
  /**
   * Front du ravalement, 0 → 1, qui DESCEND du sommet (0 = rien, 1 = arrivé à la base) : au-dessus du front,
   * les gradins sont remplacés par quatre faces lisses blanc cassé à joints fins. À 1 : pyramide achevée.
   * En vue écorchée, le même réglage est la vague de lumière qui referme le parement.
   */
  ravalement?: number;
  /**
   * Vue « écorchée » (compte des blocs) : sous le front, on voit les blocs du CŒUR (gradins beiges) à travers
   * un parement fantôme translucide ; au-dessus du front, le parement est plein. Défaut false.
   */
  ecorche?: boolean;
  /** opacité du parement fantôme (défaut 0,2) */
  fantome?: number;
  /** force de la lueur qui accompagne le front (défaut 1 ; 0 = pas de lueur) */
  lueur?: number;
  /** étalement de la lueur sous le front, en assises (défaut 6) */
  lueurLargeur?: number;
  /** couleur de la lueur (défaut blanc doré) */
  lueurCouleur?: string;
  /** dessine le dessus beige de la dernière assise (défaut true ; false quand un autre décor pose sa terrasse) */
  dessus?: boolean;
  /** teinte multiplicative de la pierre, '#rrggbb' (défaut blanc : aucune) */
  teinte?: string;
  /** la pyramide projette et reçoit des ombres (défaut true) */
  ombres?: boolean;
  /**
   * Brume basse : nappe de poussière au ras du plateau qui noie le pied de la pyramide (densité par unité de
   * trajet ; défaut 0 = aucune). Ordres de grandeur : 0,004 vu du haut du chantier, 0,0004 pour un grand recul au sol.
   */
  brumeBasse?: number;
  /** hauteur (y) du dessus de la nappe de brume basse (défaut 45) */
  brumeHauteur?: number;
  /**
   * Modelé des flancs en gradins vus de LOIN, 0 → 1 (défaut 0,6) : la face qui tourne le dos au soleil du look est
   * assombrie et refroidie d'un bloc, comme sur une pyramide lisse (sans cela les dessus des gradins, toujours
   * éclairés, la « remontent » et les deux faces visibles ont presque le même ton). Sans effet de près
   * (un bloc de plus de 30 pixels) ni sur le parement ravalé, qui a son vrai éclairage. 0 = aucun.
   */
  modele?: number;
};

/**
 * La pyramide, centrée à l'origine, base à y = 0 (voir GABARIT). À poser dans un <Stage>.
 * Tout est piloté par les props : aucune géométrie n'est recalculée d'une image à l'autre.
 */
export const Pyramide: React.FC<PropsPyramide> = ({
  assises = GABARIT.assises,
  ravalement = 0,
  ecorche = false,
  fantome = 0.2,
  lueur = 1,
  lueurLargeur = 6,
  lueurCouleur = '#fff1c4',
  dessus = true,
  teinte = '#ffffff',
  ombres = true,
  brumeBasse = 0,
  brumeHauteur = 45,
  modele = 0.6,
}) => {
  const M = useMemo(() => creerMatieresPyramide(), []);
  const TOTAL = GABARIT.assises;
  const N = borne(assises, 0, TOTAL);
  const r = borne(ravalement, 0, 1);
  // assise où commence le parement ravalé (TOTAL = pas de parement ravalé)
  const front = Math.round(TOTAL * (1 - r));
  const entieres = Math.min(Math.floor(N + 1e-6), front);
  const frac = N - Math.floor(N + 1e-6);
  const enCours = frac > 1e-4 && Math.floor(N) < front ? Math.floor(N) : -1;
  const chapeau = front < TOTAL;
  const retrait = ecorche ? 1 : 0;

  // ——— réglages des matières pour cette image ———
  const U = M.uniformes;
  U.uHaut.value = chapeau && entieres === front ? -1 : enCours >= 0 ? enCours : entieres - 1;
  U.uFront.value = front;
  // la lueur s'allume quand le front part du sommet et s'éteint quand il touche la base
  const enveloppe = Math.min(1, r / 0.04) * Math.min(1, (1 - r) / 0.05);
  U.uLueur.value = lueur * (r > 0 && r < 1 ? enveloppe : 0);
  U.uLueurLarg.value = lueurLargeur;
  U.uLueurCol.value.set(lueurCouleur);
  U.uTeinte.value.set(teinte);
  U.uFantome.value = fantome;
  U.uBrumeBas.value = Math.max(0, brumeBasse);
  U.uBrumeHaut.value = brumeHauteur;
  U.uModele.value = Math.max(0, Math.min(1, modele));

  const matGradins = useMemo(() => (ecorche ? [M.coeur, M.coeur] : [M.brut, M.coeur]), [M, ecorche]);

  // ——— gradins : paquets de dix assises complètes, puis les assises isolées, puis celle qui jaillit ———
  const pieces: React.ReactNode[] = [];
  // sans dessus (un autre décor pose la terrasse), la dernière assise est toujours rendue seule, sans son cœur
  const finPaquets = dessus ? entieres : entieres - 1;
  let i = 0;
  while (i < entieres) {
    const paquet = i % PAQUET === 0 && i + PAQUET <= finPaquets;
    const fin = paquet ? i + PAQUET : i + 1;
    const dernier = fin === entieres;
    const geo = geometrieAssises(i, fin, retrait, dernier && dessus);
    pieces.push(<mesh key={`a${i}`} geometry={geo} material={matGradins} castShadow={ombres} receiveShadow={ombres} />);
    i = fin;
  }
  if (enCours >= 0) {
    const [sxz, sy] = popAssise(frac);
    pieces.push(
      <group key="pop" position={[0, enCours, 0]} scale={[sxz, sy, sxz]}>
        <mesh geometry={geometrieAssises(enCours, enCours + 1, retrait, dessus)} material={matGradins} position={[0, -enCours, 0]} castShadow={ombres} receiveShadow={ombres} />
      </group>,
    );
  }

  // ——— parement ravalé au-dessus du front : la pyramide lisse, réduite autour de son sommet ———
  const s = (TOTAL - front) / TOTAL;
  return (
    <group>
      {pieces}
      {chapeau ? (
        <mesh geometry={geometrieLisse()} material={M.lisse} position={[0, GABARIT.hauteur, 0]} scale={[s, s, s]} castShadow={ombres} receiveShadow={ombres} />
      ) : null}
      {ecorche && front > 0 && fantome > 0.001 ? (
        <mesh geometry={geometrieLisse()} material={M.fantome} position={[0, GABARIT.hauteur, 0]} renderOrder={4} />
      ) : null}
    </group>
  );
};
