import React from 'react';
import { AbsoluteFill } from 'remotion';
import { FIN_MARQUE, H, SHOTS, W, ligne, motDe } from './timing';
import { E, kf, noise, wobble, wobbleCos } from '../../anim/motion';
import { Filigrane, visibiliteFiligrane } from '../marque';
import { COULEURS, CX_UTILE, SAFE, TEINTES, TEXTES, coinsPixel } from './habillage/ui';
import { Lettres, unites } from './habillage/texte';
import { AVANCE_MOT, SousTitres } from './habillage/sousTitres';

// Calque 2D GLOBAL de la vidéo « la Grande Pyramide » (posé par l'assemblage par-dessus les chapitres) :
//  1) le HOOK pendant S01 : petit « ENVIRON » + « 1 BLOC / TOUTES LES / 2 MINUTES » en très gros (y ≈ 300-700),
//     complet et lisible dès l'image 0 sans le son, surlignage karaoké calé sur les mots de L01, effacé à la coupe S01 → S02 ;
//  2) la pastille de série « CHANTIERS » en haut à gauche ;
//  3) les sous-titres mot par mot de L02 à L11 (./habillage/sousTitres.tsx), bande y ≈ 1180-1420, et, pendant le
//     hook, le seul début de L01 (« LA GRANDE PYRAMIDE, / C'EST » : le hook ne nomme pas le sujet) ;
//  4) le filigrane de la chaîne (src/blocs/marque), en haut à droite, à partir de S02 (jamais pendant le hook).
// À partir de FIN_MARQUE.from le calque ne dessine RIEN : la fin de marque est seule à l'écran.
// Les calques qui suivent la 3D (badge, compteurs, cadre de visée, étiquettes, « ? »…) sont dans ./habillage/ui.tsx
// et posés par les chapitres. Tout est une fonction pure de f.

const L01 = ligne('L01');

// ---------------------------------------------------------------------------------------------
// 1) HOOK (karaoké de L01)
// ---------------------------------------------------------------------------------------------

/**
 * Image du « toc » (le bloc se cale dans son logement, sur « posé ») : le hook et la pastille sursautent.
 * Défaut : 5 images après le début du mot ; le chapitre C1 peut imposer la sienne (prop `impact`).
 */
export const IMPACT_HOOK_DEFAUT = motDe('L01', 'posé') + 5;

type MotHook = { texte: string; /** fragment du mot de L01 qui l'allume */ dit: string };
type LigneHook = {
  mots: MotHook[];
  /** taille d'un pixel de lettre (capitale = 7 pixels) */
  px: number;
  /** image d'apparition (négative : la ligne est déjà posée à l'image 0) */
  retard: number;
  rot: number;
  /** ligne clé : toujours en jaune */
  cle?: boolean;
  /** petite ligne sur plaque sombre (« ENVIRON ») */
  plaque?: boolean;
};
// retards < 0 : à l'image 0 (l'aperçu TikTok / Reels / Shorts) tout est POSÉ à sa taille : la promesse se lit sans le son
const HOOK: LigneHook[] = [
  { mots: [{ texte: TEXTES.hook.petit, dit: 'environ' }], px: 6, retard: -12, rot: -3, plaque: true },
  { mots: [{ texte: '1', dit: 'un' }, { texte: 'BLOC', dit: 'bloc' }], px: 16, retard: -10, rot: -2 },
  { mots: [{ texte: 'TOUTES', dit: 'toutes' }, { texte: 'LES', dit: 'les' }], px: 7, retard: -8, rot: 1 },
  { mots: [{ texte: '2', dit: '2' }, { texte: 'MINUTES', dit: 'minutes' }], px: 12, retard: -6, rot: -2, cle: true },
];
/** Haut du bloc du hook (il occupe y ≈ 300-700 ; Mondo se tient dessous, vers y 760-960). */
export const HOOK_HAUT = 300;
/** Décalage (images) entre les sorties des lignes du hook (cascade). */
const HOOK_CASCADE = 1;
/** Une ligne du hook n'est plus dessinée HOOK_EFFACE images après le début de sa sortie. */
const HOOK_EFFACE = 4;
/**
 * Début de la sortie du hook : le plus tard possible (« 2 MINUTES » reste jusqu'à la fin du mot), mais la dernière
 * ligne est effacée UNE image avant la coupe S01 → S02 : aucune trace du hook sur le plan suivant.
 */
export const HOOK_SORTIE = Math.min(L01.to - 1, SHOTS.S01.to - 1 - HOOK_EFFACE - (HOOK.length - 1) * HOOK_CASCADE);
/** Dernière image où le hook est encore visible (contrôle : < SHOTS.S01.to). */
export const HOOK_DERNIERE_IMAGE = HOOK_SORTIE + (HOOK.length - 1) * HOOK_CASCADE + HOOK_EFFACE - 1;

/** Image (globale) où le mot de L01 qui contient `fragment` s'allume. */
const allumage = (fragment: string) => motDe('L01', fragment) - AVANCE_MOT;
const TOUS_MOTS = HOOK.flatMap((l) => l.mots);

const Hook: React.FC<{ f: number; impact: number }> = ({ f, impact }) => {
  if (f >= SHOTS.S01.to) return null;
  const choc = wobble(f, impact, 16, 3.6, 7.5);
  const chocEcr = wobbleCos(f, impact, 0.07, 3.6, 8);
  // mot du hook allumé = le dernier mot du hook déjà dit
  let allume: MotHook | null = null;
  for (const m of TOUS_MOTS) if (f >= allumage(m.dit)) allume = m;
  return (
    <div
      style={{
        position: 'absolute',
        left: CX_UTILE - 470,
        width: 940,
        top: HOOK_HAUT,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        transform: `translateY(${choc}px) scale(${1 + chocEcr * 0.6}, ${1 - chocEcr})`,
        transformOrigin: '50% 100%',
      }}
    >
      {HOOK.map((l, i) => {
        const cap = 7 * l.px;
        const c = l.plaque ? 0 : Math.max(4, Math.round(l.px * 0.5)); // contour
        const relief = l.plaque ? 0 : Math.round(l.px * 0.75); // extrusion
        const hauteur = l.plaque ? cap + 2 * Math.round(l.px * 1.6) : cap + 2 * c + relief;
        const marge = i === 0 ? 0 : i === 1 ? 10 : 14;
        const vide = <div key={i} style={{ height: hauteur, marginTop: marge }} />;
        const t0 = l.retard;
        if (f < t0) return vide;
        const e = HOOK_SORTIE + i * HOOK_CASCADE;
        // plus rien de cette ligne à partir de e + HOOK_EFFACE (et donc rien à la coupe S01 → S02)
        if (f >= e + HOOK_EFFACE) return vide;
        const pop = kf(f, [[t0, 0.72], [t0 + 5, 1, E.outBack]]);
        const ecr = wobbleCos(f, t0, 0.38, 2.6, 6.5);
        // sortie en cascade : anticipation (gonfle) puis s'envole et rétrécit ; jamais de texte à moitié transparent
        const sortie = kf(f, [[e, 1], [e + 2, 1.1, E.out], [e + HOOK_EFFACE, 0.55, E.in]]);
        const montee = kf(f, [[e + 2, 0], [e + HOOK_EFFACE, -70, E.in]]);
        const flotte = noise(`hook${i}`, f / 14) * 3;
        const sx = pop * sortie * (1 + ecr * 0.7);
        const sy = pop * sortie * (1 - ecr);
        const mots = l.mots.map((m) => {
          const estAllume = m === allume;
          const tMot = allumage(m.dit);
          // le mot dit saute (écrasement → étirement) ; « 2 MINUTES » donne un vrai coup de poing
          const saut = f >= tMot ? wobbleCos(f, tMot, l.cle ? 0.22 : 0.13, 3.2, 7) : 0;
          const couleur = l.cle || estAllume ? COULEURS.jaune : l.plaque ? TEINTES.creme : COULEURS.blanc;
          const leve = estAllume && !l.cle && !l.plaque;
          return (
            <div
              key={m.texte}
              style={{
                transform: `translateY(${leve ? -5 : 0}px) scale(${1 + saut * 0.6 + (leve ? 0.05 : 0)}, ${1 - saut + (leve ? 0.05 : 0)})`,
                transformOrigin: '50% 90%',
                flexShrink: 0,
              }}
            >
              <Lettres texte={m.texte} px={l.px} couleur={couleur} contour={c} couleurContour={COULEURS.encre} relief={relief} couleurRelief={COULEURS.relief} reflet={!l.plaque} />
            </div>
          );
        });
        return (
          <div
            key={i}
            style={{
              height: hauteur,
              marginTop: marge,
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'flex-end',
              columnGap: l.px * 3.4,
              transform: `translateY(${montee + flotte}px) rotate(${l.rot}deg) scale(${sx}, ${sy})`,
              transformOrigin: '50% 90%',
              // plaque d'ombre douce : le blanc et le jaune se détachent du calcaire au soleil
              filter: l.plaque ? undefined : `drop-shadow(0 ${c}px ${c * 2.4}px rgba(8,5,3,0.55)) drop-shadow(0 0 ${c * 7}px rgba(8,5,3,0.3))`,
            }}
          >
            {l.plaque ? (
              <div style={{ position: 'relative', alignSelf: 'center' }}>
                <div style={{ position: 'absolute', inset: 0, transform: 'translate(6px, 6px)', background: 'rgba(20,12,6,0.45)', clipPath: coinsPixel(6) }} />
                <div style={{ position: 'relative', background: COULEURS.encre, padding: `${Math.round(l.px * 1.6)}px ${Math.round(l.px * 3)}px`, clipPath: coinsPixel(6) }}>{mots}</div>
              </div>
            ) : (
              mots
            )}
          </div>
        );
      })}
    </div>
  );
};

/** Largeur (px) de chaque ligne du hook (contrôle : toutes < 884, la largeur de la zone utile). */
export const HOOK_LARGEURS = HOOK.map((l) => l.mots.reduce((s, m) => s + unites(m.texte) * l.px, 0) + (l.mots.length - 1) * l.px * 3.4);

// ---------------------------------------------------------------------------------------------
// 2) PASTILLE DE SÉRIE « CHANTIERS »
// ---------------------------------------------------------------------------------------------

/** Trois gradins en pixels (11 × 6) : la pyramide en chantier. '#' = face au soleil, 'o' = côté à l'ombre. */
const GRADINS = ['....##o....', '....##o....', '..#####oo..', '..#####oo..', '########ooo', '########ooo'];

const Gradins: React.FC<{ px: number }> = ({ px }) => (
  <div style={{ position: 'relative', width: 11 * px, height: 6 * px, flexShrink: 0 }}>
    {GRADINS.flatMap((rang, y) =>
      rang.split('').map((v, x) =>
        v === '.' ? null : <div key={`${x}-${y}`} style={{ position: 'absolute', left: x * px, top: y * px, width: px + 0.3, height: px + 0.3, background: v === '#' ? COULEURS.blanc : '#FFD9B0' }} />,
      ),
    )}
  </div>
);

/** Image où la pastille commence à se ranger (plus petite, immobile : elle ne vit que pendant le hook), et durée. */
const PASTILLE_RANGE = SHOTS.S02.from + 12;
const PASTILLE_RANGE_DUREE = 8;

const Pastille: React.FC<{ f: number; impact: number }> = ({ f, impact }) => {
  // (déjà posée à l'image 0 : l'aperçu de la vidéo montre la pastille à sa taille)
  const pop = kf(f, [[-6, 0.86], [0, 1, E.outBack]]);
  const hop = wobble(f, impact, -7, 3.2, 7);
  // rangée après le hook : échelle 1 → 0,8
  const range = kf(f, [[PASTILLE_RANGE, 0], [PASTILLE_RANGE + PASTILLE_RANGE_DUREE, 1, E.inOut]]);
  // un seul reflet, pendant le hook
  const ph = (f - 50) / 14;
  const reflet = ph >= 0 && ph <= 1 ? ph : -1;
  const ech = pop * (1 - 0.22 * range);
  return (
    <div style={{ position: 'absolute', left: SAFE.gauche, top: SAFE.haut + 14, transform: `translateY(${hop}px) scale(${ech})`, transformOrigin: '0% 50%' }}>
      <div style={{ position: 'absolute', inset: 0, transform: 'translate(6px, 6px)', background: 'rgba(20,12,6,0.45)', clipPath: coinsPixel(6) }} />
      <div style={{ position: 'relative', background: COULEURS.encre, padding: 4, clipPath: coinsPixel(6) }}>
        <div
          style={{
            position: 'relative',
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            height: 54,
            boxSizing: 'border-box',
            padding: '0 18px 0 14px',
            background: TEINTES.serie,
            boxShadow: `inset 0 5px 0 ${TEINTES.serieClair}, inset 0 -6px 0 ${TEINTES.serieSombre}`,
            clipPath: coinsPixel(4),
          }}
        >
          <Gradins px={5} />
          <Lettres texte={TEXTES.serie} px={4} couleur={COULEURS.blanc} relief={3} couleurRelief={TEINTES.serieSombre} />
          {reflet >= 0 ? <div style={{ position: 'absolute', top: -20, bottom: -20, width: 26, left: `${-20 + reflet * 130}%`, background: 'rgba(255,255,255,0.45)', transform: 'skewX(-20deg)' }} /> : null}
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------------------------
// Composant principal
// ---------------------------------------------------------------------------------------------

/** Le filigrane de la chaîne arrive au début de S02 (jamais pendant le hook : la première seconde est au sujet). */
export const FILIGRANE_DEBUT = SHOTS.S02.from;
/** Première image SANS habillage : la fin de marque est seule à l'écran. */
export const HABILLAGE_FIN = FIN_MARQUE.from;

export type HabillageProps = {
  /** image GLOBALE de la vidéo (0 … DURATION − 1) */
  f: number;
  /** image du « toc » de S01 (défaut IMPACT_HOOK_DEFAUT) : le hook et la pastille sursautent */
  impact?: number;
  /** false = ne pas dessiner le filigrane de la chaîne (défaut true : l'assemblage n'a RIEN à poser) */
  filigrane?: boolean;
  /** intervalles [de, à] (images globales) où un visage traverse la zone du filigrane : il s'éclipse (défaut : aucun) */
  eclipses?: [number, number][];
  /** false = sans les sous-titres (défaut true) */
  sousTitres?: boolean;
  /**
   * false = sans le paquet d'accroche « LA GRANDE PYRAMIDE, / C'EST » (images 3 à 56, pendant le hook ; défaut true).
   * À couper seulement si le plan S01 a besoin de la bande des sous-titres pendant la première seconde et demie.
   */
  sousTitreAccroche?: boolean;
};

const SANS_ECLIPSE: [number, number][] = [];

export const Habillage: React.FC<HabillageProps> = ({ f, impact = IMPACT_HOOK_DEFAUT, filigrane = true, eclipses = SANS_ECLIPSE, sousTitres = true, sousTitreAccroche = true }) => {
  // fin de marque : plus rien (ni pastille, ni filigrane, ni sous-titre) — coupe franche avec le plan S11
  if (f >= HABILLAGE_FIN) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', width: W, height: H }}>
      {sousTitres ? <SousTitres f={f} accroche={sousTitreAccroche} /> : null}
      <Hook f={f} impact={impact} />
      <Pastille f={f} impact={impact} />
      {filigrane ? <Filigrane f={f} visible={visibiliteFiligrane(f, FILIGRANE_DEBUT, HABILLAGE_FIN, eclipses)} /> : null}
    </AbsoluteFill>
  );
};

// (repères exportés pour les contrôles et pour le son)
export { PAQUETS, SOUS_Y, AVANCE_MOT, AVANCE_PAQUET } from './habillage/sousTitres';
// Les calques des chapitres vivent dans ./habillage/ui.tsx ; les quatre noms imposés par le contrat sont aussi
// réexportés d'ici, pour qu'un `import { CompteurBlocs } from '../Habillage'` fonctionne.
export { BadgeTexte, CadreVisee, CompteurBlocs, EtiquetteDouble } from './habillage/ui';
export type { BadgeTexteProps, CadreViseeProps, CompteurBlocsProps, EtiquetteDoubleProps } from './habillage/ui';
/** Images où chaque mot du hook s'allume (karaoké), dans l'ordre : ENVIRON, 1, BLOC, TOUTES, LES, 2, MINUTES. */
export const HOOK_ALLUMAGES = TOUS_MOTS.map((m) => ({ texte: m.texte, image: allumage(m.dit) }));
