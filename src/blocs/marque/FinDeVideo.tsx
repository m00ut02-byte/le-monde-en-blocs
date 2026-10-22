import React from 'react';
import { random } from 'remotion';
import { Box, Joint } from '../kit/rig';
import { Cam, V3, project, shake } from '../kit/camera';
import { E, bump, kf, wobble, wobbleCos } from '../../anim/motion';
import { BoutonAbonne, TOUCHE, TOUCHE_HAUT } from './c/Fin';
import { Lettrage } from './c/lettres';
import { Mascotte, PX } from './c/Mascotte';
import { MARQUE } from './c/palette';
import { FOND_NUIT, LOOK_NUIT, Studio } from './c/Studio';
import type { Cran, Expression, Parole, Paupiere } from './c/visage';

// FIN DE MARQUE « Le Monde en Blocs » — identique à chaque vidéo, 42 images (1,4 s), 1080 × 1920.
// C'est la nuit, l'aube monte déjà derrière Mondo (« à demain »). Coupe franche depuis le dernier plan.
// Tout se cale sur l'IMPACT du bouton (image I = 9), comme les sons (src/blocs/marque/sons.json, « _fin ») :
//
//   image  0 → 3   l'élan : Mondo, déjà en l'air, ramassée, monte encore un peu et s'étire ; elle crie « À »
//   image  4 → 8   la chute, de plus en plus vite, étirée de 24 % (« de- »)
//   image  9  (I)  CLAC sur « -MAIN » : elle écrase le bouton « ABONNE-TOI » (écrasée de 42 %, bouton enfoncé
//                  de 45 %, éclats de blocs, éclair, secousse de caméra) ; 1re note de la signature
//   image 10 → 13  « À DEMAIN ! » jaillit et se cale (lisible à l'image 13 = 0,43 s)
//   image 12 → 17  le bouton la renvoie : petit bond (2e note de la signature au sommet, image 15)
//   image 21 (I+12) clin d'œil, la tête penche, la lune sursaute, une étincelle part de l'œil (3e note)
//   image 15 → 20  le nom de la chaîne se pose sous « À DEMAIN ! » (lisible 22 images : revue v4)
//   image 32 → 41  elle rouvre l'œil, sourire : l'image qui reste avant que la vidéo reboucle
//
// La voix « À demain ! » (public/blocs/marque/voix/a_demain_N.mp3) : chaque prise commence par 0,2 à 0,37 s
// de silence et de souffle, qu'on ROGNE (`calageVoixFin`) ; le mot « À » s'entend à l'image 3-4, la syllabe
// « -main » commence à l'image 8 et s'ouvre sur l'impact. Les bouches de Mondo sont calées dessus.
// Tout est une fonction pure de l'image locale f.

/** Durée par défaut, en images (= FIN_MARQUE de src/blocs/barrage/timing.ts). */
export const FIN_DUREE = 42;
/** Image locale du claquement du bouton : TOUS les sons se calent dessus. */
export const FIN_IMPACT = 9;
/** Image locale du clin d'œil (3e note de la signature, I + 12). */
export const FIN_CLIN = FIN_IMPACT + 12;
/** Image locale où « À DEMAIN ! » est entièrement lisible. */
export const FIN_TEXTE = FIN_IMPACT + 4;
/** Image locale où le nom de la chaîne est posé. */
export const FIN_NOM = 20;

/** Les trois prises de la voix (chemins relatifs à public/). */
export const VOIX_FIN = ['blocs/marque/voix/a_demain_1.mp3', 'blocs/marque/voix/a_demain_2.mp3', 'blocs/marque/voix/a_demain_3.mp3'] as const;

/** Repères mesurés dans chaque prise (s depuis le début du fichier) — copie de sons.json, « _voix.prises ». */
const PRISES = [
  { debut_mot_s: 0.37, accent_s: 0.51, fin_voix_s: 0.89, couper_apres_s: 1.04 },
  { debut_mot_s: 0.22, accent_s: 0.4, fin_voix_s: 0.85, couper_apres_s: 1.0 },
  { debut_mot_s: 0.2, accent_s: 0.39, fin_voix_s: 0.82, couper_apres_s: 0.97 },
];

/**
 * Calage d'une prise de la voix (1, 2 ou 3) : la syllabe « -main » commence une image avant l'impact.
 * On joue le fichier à partir de `rogner_s` (silence et souffle enlevés), posé à l'image locale `image`.
 * `mot` / `accent` / `fin` = images locales (fractionnaires) où l'on entend « À », « -main », la fin de la voix.
 */
export function calageVoixFin(prise: 1 | 2 | 3 = 1) {
  const p = PRISES[prise - 1];
  const debutFichier = FIN_IMPACT - 1 - p.accent_s * 30; // image locale (négative) du début du fichier entier
  const mot = debutFichier + p.debut_mot_s * 30;
  const image = Math.floor(mot);
  const r = (x: number) => Math.round(x * 1000) / 1000;
  return { prise, fichier: VOIX_FIN[prise - 1], image, rogner_s: r((image - debutFichier) / 30), couper_apres_s: p.couper_apres_s, mot: r(mot), accent: FIN_IMPACT - 1, fin: r(debutFichier + p.fin_voix_s * 30) };
}
/**
 * Prise retenue par l'utilisateur (décision du 10/10/2026, src/blocs/barrage/CONTRAT.md) : la n° 2, copiée sous le
 * nom canonique public/blocs/marque/voix/a_demain.mp3. Le code et le mixage disent la même chose.
 */
export const PRISE_FIN = 2 as const;
export const VOIX_FIN_CANONIQUE = 'blocs/marque/voix/a_demain.mp3';
/** Image locale où démarre la voix (prise retenue, début rogné) : 2. */
export const FIN_VOIX = calageVoixFin(PRISE_FIN).image;

/** Repère sonore, en images LOCALES de la fin (0 = première image de la fin). Même forme que `Cue` des vidéos. */
export type CueMarque = {
  id: string;
  image: number;
  son: string;
  /** niveau conseillé, la voix étant à 0 dB (sons.json, « gain_db_conseille ») */
  gain_db?: number;
  note?: string;
  /** fichier relatif à public/ */
  fichier?: string;
  /** secondes à sauter au début du fichier (voix : silence et souffle) */
  rogner_s?: number;
};

/**
 * Repères sonores de la fin de marque, en images LOCALES. Image globale = FIN_MARQUE.from + cue.image.
 * Sons de public/blocs/marque/son/ (« signature », « bouton_clac », « etincelle_marque ») + la voix (prise 2 =
 * a_demain.mp3 ; pour une autre prise : `calageVoixFin(1 | 3)`). Gains = sons.json, « gain_db_par_prise.a_demain_2 ».
 */
export const CUES_FIN: CueMarque[] = [
  { id: 'fin_voix', image: FIN_VOIX, son: 'a_demain', fichier: VOIX_FIN_CANONIQUE, rogner_s: calageVoixFin(PRISE_FIN).rogner_s, gain_db: 0, note: "voix « À demain ! » (prise 2), début rogné : « À » à l'image 2,6 (Mondo en l'air), « -main » à l'image 8, la voyelle s'ouvre sur l'impact ; fin de la voix image 21,5 ; couper le fichier après 1,00 s" },
  { id: 'fin_bouton', image: FIN_IMPACT, son: 'bouton_clac', fichier: 'blocs/marque/son/bouton_clac.wav', gain_db: -11.9, note: 'IMPACT : Mondo écrase le bouton « ABONNE-TOI »' },
  { id: 'fin_signature', image: FIN_IMPACT, son: 'signature', fichier: 'blocs/marque/son/signature.wav', gain_db: -15.9, note: "signature sonore, 1re note sur l'impact ; 2e note image 15 (sommet du petit bond), 3e note image 21 (clin d'œil) ; finie à l'image 36" },
  { id: 'fin_clin', image: FIN_CLIN, son: 'etincelle_marque', fichier: 'blocs/marque/son/etincelle_marque.wav', gain_db: -23.6, note: "clin d'œil + étincelle, avec la 3e note de la signature ; elle dure 0,9 s (jusqu'à l'image 48 > 42) : la fondre sur les 6 dernières images, la vidéo reboucle" },
];

// ---------------------------------------------------------------------------------------------
// La chorégraphie
// ---------------------------------------------------------------------------------------------

/** Taille de la mascotte (diamètre 2,85 blocs : les deux tiers du bouton). */
const TAILLE = 1.9;
const RAYON = 0.75 * TAILLE;

type EtatFin = {
  /** hauteur du bas de la mascotte au-dessus du sol */
  y: number;
  ecrase: number;
  enfonce: number;
  expression: Expression;
  regard: [Cran, Cran];
  paupiere: Paupiere;
  parole?: Parole;
  joues: boolean;
  lacet: number;
  roulis: number;
  tangage: number;
  /** décalage vertical de la lune (elle suit avec du retard), en blocs */
  lune: number;
};

/** Bouches de parole calées sur la voix : « À » (3-5), « de » (6-7), « m » (8), puis « -ain » = la bouche de la joie. */
function paroleFin(f: number): Parole | undefined {
  if (f <= 2) return 1;
  if (f <= 5) return 2;
  if (f <= 7) return 3;
  if (f === 8) return 0;
  return undefined;
}

export function etatFin(f: number): EtatFin {
  const I = FIN_IMPACT, C = FIN_CLIN;
  // en l'air dès l'image 0 : elle monte encore un peu (élan), temps suspendu, puis la chute de plus en plus vite
  const vol = kf(f, [[0, 2.15], [3, 2.75, E.out], [4, 2.7], [I, 0, E.inQuad]]);
  // le bouton : enfoncé de 45 % pendant 3 images, il la renvoie (110 %), elle retombe (15 %), il se cale
  const enfonce = f < I ? 0 : kf(f, [[I, 0.45], [I + 2, 0.45], [I + 4, -0.1, E.out], [I + 6, 0.02, E.inOut], [I + 8, 0.16, E.in], [I + 11, -0.04, E.out], [I + 14, 0, E.inOut]]);
  // le petit bond : le bouton la renvoie (elle quitte la touche de l'image 12 à l'image 17, sommet sur la 2e note)
  const bond = kf(f, [[I + 3, 0], [I + 5.5, 0.4, E.out], [I + 8, 0, E.in]]);
  const y = TOUCHE_HAUT + (f < I ? vol : -enfonce * TOUCHE[1] + bond);
  const souffle = f > 30 ? 0.03 * Math.sin((2 * Math.PI * (f - 30)) / 20) : 0; // tenue finale visiblement vivante (revue v4)
  const ecrase =
    f < I
      ? kf(f, [[0, 0.84], [3, 1.06, E.out], [4, 1.04], [I - 2, 1.24, E.in], [I, 1.14]])
      : 1 + wobbleCos(f, I, -0.42, 3.2, 7.5) + wobbleCos(f, I + 8, -0.13, 3.4, 9) + wobbleCos(f, C, 0.07, 3, 8) - 0.05 * bump(f, C - 3, C) + souffle;
  const choc = f >= I && f < I + 3;
  const clin = f >= C && f < C + 11;
  return {
    y,
    ecrase,
    enfonce,
    expression: clin ? 'clin' : 'joie',
    regard: f >= 5 && f < I ? [0, 1] : [0, 0],
    paupiere: choc ? 2 : 0,
    parole: paroleFin(f),
    joues: f >= I,
    lacet: -4 + (f < I ? 0 : kf(f, [[C - 2, 0], [C + 3, 7, E.outBack], [C + 11, 7], [C + 16, 2]])),
    roulis: f < I ? kf(f, [[0, -9], [3, -4, E.out], [I - 2, 6], [I, 0]]) : wobble(f, I, 9, 2.6, 5) + kf(f, [[C - 2, 0], [C + 3, -10, E.outBack], [C + 11, -10], [C + 16, -4]]),
    tangage: f < I ? kf(f, [[0, -6], [3, 3, E.out], [I - 2, 10], [I, 4]]) : 3 + wobble(f, I, -5, 2.4, 6),
    lune: f < I ? kf(f, [[0, -0.25], [3, 0.2, E.out], [I, 1.0, E.in]]) : wobble(f, I, 0.9, 2.2, 4.5) + 1.0 * Math.exp(-(f - I) / 3) + wobble(f, I + 8, 0.3, 2.6, 6) + wobble(f, C, 0.34, 2.6, 5.5) + (f > 30 ? 0.1 * Math.sin((2 * Math.PI * (f - 30)) / 22) : 0),
  };
}

const COULEURS_ECLATS = ['#FFC21A', '#FFDC5A', '#FFF4DC', '#FFFFFF', '#FF9A3C'];

/** Éclats de blocs qui giclent du bouton à l'impact (t = images depuis l'impact). */
const Eclats: React.FC<{ t: number; graine: string; nombre: number; force: number }> = ({ t, graine, nombre, force }) => {
  if (t < 0 || t > 22) return null;
  const s = t / 30;
  return (
    <>
      {Array.from({ length: nombre }, (_, i) => {
        const cote = i % 2 ? 1 : -1;
        const v = (2.6 + random(`${graine}v${i}`) * 3.6) * force;
        const vy = (4.5 + random(`${graine}y${i}`) * 5.5) * force;
        const x = cote * (0.9 + random(`${graine}r${i}`) * 1.3 + v * s);
        const z = 0.6 + (random(`${graine}z${i}`) - 0.3) * 1.2 + v * s * 0.3;
        const y = Math.max(0.06, TOUCHE_HAUT * 0.8 + vy * s - 17 * s * s);
        const taille = (0.1 + random(`${graine}t${i}`) * 0.13) * (1 - (t / 22) * 0.7);
        return (
          <Joint key={i} at={[x, y, z]} rot={[t * (20 + i * 3), t * (14 + i * 5), 0]}>
            <Box size={[taille, taille, taille]} color={COULEURS_ECLATS[i % COULEURS_ECLATS.length]} />
          </Joint>
        );
      })}
    </>
  );
};

// Cadrage (zones d'interface : rien d'important sous y = 1570 ni à droite de x = 940) : la scène est centrée
// sur x ≈ 490 (bouton de x ≈ 70 à x ≈ 910), le pied du bouton est à y ≈ 1500. (revue v4 : 0.235 → 0.27, le socle
// bleu débordait de 5 px au-delà de x = 940.)
const CIBLE: V3 = [0.27, 3.0, 0];
const DISTANCE = 28.6;
const ELEVATION = (7 * Math.PI) / 180;
const CAM_FIN: Cam = { pos: [CIBLE[0], CIBLE[1] + DISTANCE * Math.sin(ELEVATION), DISTANCE * Math.cos(ELEVATION)], target: CIBLE, fov: 22 };
/** Plan du cyclo, et point du cyclo situé derrière le centre de la mascotte posée (vu de la caméra). */
const Z_FOND = -9;
const HALO: V3 = (() => {
  const c: V3 = [0, TOUCHE_HAUT + RAYON, 0];
  const k = (c[2] - Z_FOND) / (CAM_FIN.pos[2] - c[2]);
  return [c[0] - (CAM_FIN.pos[0] - c[0]) * k, c[1] - (CAM_FIN.pos[1] - c[1]) * k, Z_FOND];
})();

/** Caméra de la fin : lente poussée en avant (1,2 bloc sur toute la durée), secousse à l'impact. */
export function camFin(f: number, duree = FIN_DUREE): Cam {
  const pousse = kf(f, [[0, 0], [FIN_IMPACT, 0.55, E.in], [duree - 1, 1.2, E.out]]);
  const u = pousse / DISTANCE;
  const c: Cam = { ...CAM_FIN, pos: [CAM_FIN.pos[0], CAM_FIN.pos[1] - (CAM_FIN.pos[1] - CIBLE[1]) * u, CAM_FIN.pos[2] * (1 - u)] };
  return shake(c, f, FIN_IMPACT, 0.09, 10, 10);
}

/** Étincelle en pixels (croix à 4 branches), centrée sur (x, y) ; k = 0 → 1 → 0. */
const Etincelle: React.FC<{ x: number; y: number; k: number; px?: number; couleur?: string }> = ({ x, y, k, px = 8, couleur = MARQUE.creme }) => {
  if (k <= 0.02) return null;
  const bras = Math.max(1, Math.round(1 + 3 * k));
  const cases: [number, number][] = [[0, 0]];
  for (let i = 1; i <= bras; i++) cases.push([i, 0], [-i, 0], [0, i], [0, -i]);
  if (k > 0.5) cases.push([1, 1], [-1, 1], [1, -1], [-1, -1]);
  return (
    <>
      {cases.map(([cx, cy], i) => (
        <div key={i} style={{ position: 'absolute', left: Math.round(x + (cx - 0.5) * px), top: Math.round(y + (cy - 0.5) * px), width: px, height: px, background: cx === 0 && cy === 0 ? MARQUE.blanc : couleur, boxShadow: `0 0 0 2px ${MARQUE.nuit}` }} />
      ))}
      {cases.map(([cx, cy], i) => (
        <div key={`p${i}`} style={{ position: 'absolute', left: Math.round(x + (cx - 0.5) * px), top: Math.round(y + (cy - 0.5) * px), width: px, height: px, background: cx === 0 && cy === 0 ? MARQUE.blanc : couleur }} />
      ))}
    </>
  );
};

/** La scène 3D seule. */
const FinScene: React.FC<{ f: number; duree: number }> = ({ f, duree }) => {
  const e = etatFin(f);
  const t = f - FIN_IMPACT;
  // éclair chaud de 2 images à l'impact : le bouton « s'allume »
  const eclair = t === 0 ? 18 : t === 1 ? 10 : t > 1 ? 5 * Math.exp(-(t - 1) / 2.5) : 0;
  const centre: V3 = [0, e.y + RAYON, 0];
  return (
    <Studio
      width={1080}
      height={1920}
      cam={camFin(f, duree)}
      look={LOOK_NUIT}
      fond={FOND_NUIT}
      halo={HALO}
      sol="#1c2348"
      contreJour={5}
      lampe={{ at: [centre[0] - 2.2, centre[1] + 2.0, 3.6], intensite: 34, couleur: '#ffe6c2' }}
      centre={[0, 2.2, 0]}
      ombres={5.5}
    >
      <BoutonAbonne enfonce={e.enfonce} />
      <Mascotte
        f={f + 40}
        taille={TAILLE}
        hauteur={e.y / TAILLE}
        ecrase={e.ecrase}
        appui="bas"
        vie={false}
        expression={e.expression}
        regard={e.regard}
        paupiere={e.paupiere}
        parole={e.parole}
        joues={e.joues}
        rot={[e.tangage, e.lacet, e.roulis]}
        luneDecal={[0, e.lune, 0]}
      />
      <Eclats t={t} graine="clac" nombre={22} force={1} />
      <Eclats t={t - 8} graine="rebond" nombre={8} force={0.55} />
      <pointLight position={[0, 1.6, 2.6]} color="#fff2c8" intensity={eclair} decay={2} />
    </Studio>
  );
};

/**
 * Fin de vidéo de la chaîne, plein cadre 1080 × 1920, autonome (son propre plateau 3D).
 * `f` = image LOCALE (0 = première image de la fin) ; `duree` = nombre d'images (42 par défaut).
 */
export const FinDeVideo: React.FC<{ f: number; duree?: number }> = ({ f, duree = FIN_DUREE }) => {
  const t = f - FIN_IMPACT;
  const cam = camFin(f, duree);
  // « À DEMAIN ! » jaillit à l'impact et se cale à l'image 13 (dépassement amorti), puis bat sur « -main »
  const pop = t < 1 ? 0 : kf(f, [[FIN_IMPACT + 1, 0.3], [FIN_IMPACT + 3, 1.14, E.out], [FIN_TEXTE, 1, E.inOut]]) + wobble(f, FIN_TEXTE, 0.03, 3, 7) + 0.045 * bump(f, FIN_CLIN - 1, FIN_CLIN + 5);
  const roulis = t < 1 ? 0 : -3 + wobble(f, FIN_IMPACT + 1, -6, 2.6, 6);
  const blanc = t === 0 ? 0.34 : t === 1 ? 0.14 : 0;
  // le nom de la chaîne : il se pose sous « À DEMAIN ! » après la voix
  const nom = kf(f, [[FIN_NOM - 5, 0], [FIN_NOM, 1, E.outBack]]);
  // étincelle du clin d'œil : elle part du coin de l'œil fermé (à droite de l'écran)
  const e = etatFin(f);
  // (à droite du corps, sous la lune : jamais devant le visage ni devant la lune)
  const oeil = project(cam, [15.5 * PX * TAILLE, e.y + RAYON + 0.5 * PX * TAILLE, 6 * PX * TAILLE], 1080, 1920);
  const kClin = bump(f, FIN_CLIN, FIN_CLIN + 10);
  const kClin2 = bump(f, FIN_CLIN + 3, FIN_CLIN + 11);
  // scintillements du dernier tiers (l'image tenue reste vivante)
  const scintille = (graine: number, x: number, y: number, debut: number) => <Etincelle key={graine} x={x} y={y} k={0.75 * bump(f, debut, debut + 8)} px={6} couleur={MARQUE.jauneClair} />;
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, overflow: 'hidden', background: MARQUE.nuit }}>
      <FinScene f={f} duree={duree} />
      <div style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, pointerEvents: 'none' }}>
        {/* « À DEMAIN ! » : centré sur x = 495, capitales de 98 px, de x ≈ 80 à x ≈ 910 */}
        <div style={{ position: 'absolute', left: 495 - 500, width: 1000, top: 372, display: 'flex', justifyContent: 'center', transform: `scale(${pop}) rotate(${roulis}deg)`, transformOrigin: '50% 70%', opacity: t < 1 ? 0 : 1 }}>
          <Lettrage texte={[['À ', MARQUE.creme], ['DEMAIN', MARQUE.jaune], [' !', MARQUE.creme]]} px={14} contour={6} relief={7} couleurRelief={MARQUE.bleuSombre} reflet />
        </div>
        {/* le nom de la chaîne, en signature */}
        <div style={{ position: 'absolute', left: 495 - 500, width: 1000, top: 562 + (1 - nom) * 16, display: 'flex', justifyContent: 'center', opacity: Math.max(0, Math.min(1, nom * 1.5)) }}>
          <Lettrage texte={[['LE MONDE ', MARQUE.creme], ['EN BLOCS', MARQUE.jaune]]} px={7} contour={3} relief={3} couleurRelief={MARQUE.bleuSombre} />
        </div>
        <Etincelle x={oeil.x + 22 * kClin} y={oeil.y - 14 * kClin} k={kClin} px={12} />
        <Etincelle x={oeil.x + 78} y={oeil.y + 70} k={0.6 * kClin2} px={7} couleur={MARQUE.jauneClair} />
        {scintille(1, 168, 318, 29)}
        {scintille(2, 842, 300, 33)}
        {scintille(3, 905, 668, 31)}
        <div style={{ position: 'absolute', inset: 0, background: '#FFFFFF', opacity: blanc }} />
      </div>
    </div>
  );
};
