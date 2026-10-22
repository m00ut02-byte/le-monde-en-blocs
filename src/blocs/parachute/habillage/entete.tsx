import React from 'react';
import { E, kf, noise, wobble, wobbleCos } from '../../../anim/motion';
import { COULEURS, CX_UTILE, SAFE, coinsPixel } from '../../barrage/habillage/ui';
import { Lettres, unites } from './texte';

// Hook karaoké et pastille de série, PARAMÉTRÉS (aucun import de timing) : la mécanique du hook et de la pastille
// de la vidéo 2 (src/blocs/pyramide/Habillage.tsx, liés en dur au minutage et aux textes de la pyramide), sortie de
// sa vidéo. Une vidéo décrit ses lignes, ses images d'allumage (calculées avec SON motDe) et la coupe ; rien à copier.

// ---------------------------------------------------------------------------------------------
// HOOK KARAOKÉ
// ---------------------------------------------------------------------------------------------

export type MotHook = {
  texte: string;
  /** image (globale) où la voix dit ce mot : il s'allume et saute ; absent = jamais dit (il ne s'allume pas) */
  allume?: number;
};
export type LigneHook = {
  mots: MotHook[];
  /** taille d'un pixel de lettre (capitale = 7 × px) */
  px: number;
  /** inclinaison, degrés */
  rot?: number;
  /** ligne clé : toujours en jaune, saut plus fort */
  cle?: boolean;
  /** petite ligne sur plaque sombre */
  plaque?: boolean;
  /** image d'apparition (défaut : déjà posée à l'image 0) */
  retard?: number;
};
/** Décalage (images) entre les sorties des lignes (cascade) et durée d'effacement d'une ligne. */
export const HOOK_CASCADE = 1;
export const HOOK_EFFACE = 4;
/**
 * Début de la sortie d'un hook de `n` lignes : le plus tard possible (`finVoix` = fin du dernier mot), mais la
 * dernière ligne est effacée UNE image avant `coupe` : aucune trace du hook sur le plan suivant.
 */
export const sortieHook = (n: number, coupe: number, finVoix: number) => Math.min(finVoix - 1, coupe - 1 - HOOK_EFFACE - (n - 1) * HOOK_CASCADE);
/** Dernière image où un hook de `n` lignes sorti à `sortie` est encore visible. */
export const derniereImageHook = (n: number, sortie: number) => sortie + (n - 1) * HOOK_CASCADE + HOOK_EFFACE - 1;
/** Largeur (px écran) de chaque ligne, lettres seules (contrôle : < 884, la zone utile). */
export const largeursHook = (lignes: LigneHook[]) => lignes.map((l) => l.mots.reduce((s, m) => s + unites(m.texte) * l.px, 0) + (l.mots.length - 1) * l.px * 3.4);

export type HookKaraokeProps = {
  f: number;
  lignes: LigneHook[];
  /** début de la sortie en cascade (voir sortieHook) */
  sortie: number;
  /** première image du plan suivant : plus RIEN à partir d'elle */
  coupe: number;
  /** image d'un choc dans l'image (le hook sursaute) ; absent = pas de sursaut */
  impact?: number;
  /** image à partir de laquelle plus aucun mot n'est allumé (la voix dit autre chose) ; absent = le dernier reste allumé */
  eteint?: number;
  /** haut du bloc (défaut 300) et centre horizontal (défaut CX_UTILE) */
  haut?: number;
  cx?: number;
};

export const HookKaraoke: React.FC<HookKaraokeProps> = ({ f, lignes, sortie: debutSortie, coupe, impact, eteint, haut = 300, cx = CX_UTILE }) => {
  if (f >= coupe) return null;
  const choc = impact === undefined ? 0 : wobble(f, impact, 16, 3.6, 7.5);
  const chocEcr = impact === undefined ? 0 : wobbleCos(f, impact, 0.07, 3.6, 8);
  // mot allumé = le dernier mot DIT (l'ordre de la voix n'est pas forcément celui du hook)
  let allume: MotHook | null = null;
  let tAllume = -Infinity;
  for (const l of lignes) for (const m of l.mots) if (m.allume !== undefined && f >= m.allume && m.allume >= tAllume) [allume, tAllume] = [m, m.allume];
  if (eteint !== undefined && f >= eteint) allume = null;
  // (les mots allumés en même temps le sont ensemble : « EN » + « PARACHUTE » sur « parachuté »)
  const estAllume = (m: MotHook) => allume !== null && m.allume === tAllume;
  return (
    <div
      style={{
        position: 'absolute',
        left: cx - 470,
        width: 940,
        top: haut,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        transform: `translateY(${choc}px) scale(${1 + chocEcr * 0.6}, ${1 - chocEcr})`,
        transformOrigin: '50% 100%',
      }}
    >
      {lignes.map((l, i) => {
        const cap = 7 * l.px;
        const c = l.plaque ? 0 : Math.max(4, Math.round(l.px * 0.5)); // contour
        const relief = l.plaque ? 0 : Math.round(l.px * 0.75); // extrusion
        const hauteur = l.plaque ? cap + 2 * Math.round(l.px * 1.6) : cap + 2 * c + relief;
        const marge = i === 0 ? 0 : 14;
        const vide = <div key={i} style={{ height: hauteur, marginTop: marge }} />;
        const t0 = l.retard ?? -12 + 2 * i;
        if (f < t0) return vide;
        const e = debutSortie + i * HOOK_CASCADE;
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
          const on = estAllume(m);
          // le mot dit saute (écrasement → étirement) ; la ligne clé donne un vrai coup de poing
          const saut = m.allume !== undefined && f >= m.allume ? wobbleCos(f, m.allume, l.cle ? 0.22 : 0.13, 3.2, 7) : 0;
          const couleur = l.cle || on ? COULEURS.jaune : l.plaque ? '#FFF1C9' : COULEURS.blanc;
          const leve = on && !l.plaque;
          return (
            <div key={m.texte} style={{ transform: `translateY(${leve ? -5 : 0}px) scale(${1 + saut * 0.6 + (leve ? 0.04 : 0)}, ${1 - saut + (leve ? 0.04 : 0)})`, transformOrigin: '50% 90%', flexShrink: 0 }}>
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
              transform: `translateY(${montee + flotte}px) rotate(${l.rot ?? 0}deg) scale(${sx}, ${sy})`,
              transformOrigin: '50% 90%',
              // plaque d'ombre douce : le blanc et le jaune se détachent d'un ciel clair ou d'un nuage
              filter: l.plaque ? undefined : `drop-shadow(0 ${c}px ${c * 2.4}px rgba(8,5,3,0.55)) drop-shadow(0 0 ${c * 7}px rgba(8,5,3,0.3))`,
            }}
          >
            {l.plaque ? (
              <div style={{ position: 'relative', alignSelf: 'center' }}>
                <div style={{ position: 'absolute', inset: 0, transform: 'translate(6px, 6px)', background: 'rgba(20,12,6,0.45)', clipPath: coinsPixel(6) }} />
                <div style={{ position: 'relative', background: COULEURS.encre, padding: `${Math.round(l.px * 1.6)}px ${Math.round(l.px * 3)}px`, clipPath: coinsPixel(6), display: 'flex', columnGap: l.px * 3.4 }}>{mots}</div>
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

// ---------------------------------------------------------------------------------------------
// PASTILLE DE SÉRIE
// ---------------------------------------------------------------------------------------------

/** Patte en pixels (7 × 6), l'icône de la série ANIMAUX (celle de la vidéo 1). '#' = plein, 'o' = demi-teinte. */
export const ICONE_PATTE = ['.#...#.', '##...##', '...#...', '.#####.', '#######', '.#####.'];
/** Série ANIMAUX : vert « bloc d'herbe » (couleurs de la vidéo 1). */
export const SERIE_ANIMAUX = { texte: 'ANIMAUX', icone: ICONE_PATTE, fond: COULEURS.serie, clair: COULEURS.serieClair, sombre: COULEURS.serieSombre, demiTeinte: '#D5F5C6' };

export type PastilleSerieProps = {
  f: number;
  /** nom de la série, en capitales */
  texte: string;
  /** icône en pixels : rangs de '#' (blanc), 'o' (demi-teinte), '.' (vide) */
  icone: string[];
  /** couleurs de la série */
  fond: string;
  clair: string;
  sombre: string;
  demiTeinte?: string;
  /** image d'un choc (la pastille sursaute) ; absent = pas de sursaut */
  impact?: number;
  /** image où elle se range (échelle 1 → 0,78, puis immobile) : en général quelques images après la fin du hook */
  range: number;
};

/** Pastille de série en haut à gauche (x 56 →, y 134-196 : la ligne d'en-tête, le filigrane est à droite). */
export const PastilleSerie: React.FC<PastilleSerieProps> = ({ f, texte, icone, fond, clair, sombre, demiTeinte = clair, impact, range: tRange }) => {
  // déjà posée à l'image 0 : l'aperçu de la vidéo montre la pastille à sa taille
  const pop = kf(f, [[-6, 0.86], [0, 1, E.outBack]]);
  const hop = impact === undefined ? 0 : wobble(f, impact, -7, 3.2, 7);
  const range = kf(f, [[tRange, 0], [tRange + 8, 1, E.inOut]]);
  // un seul reflet, pendant le hook
  const ph = (f - 50) / 14;
  const reflet = ph >= 0 && ph <= 1 ? ph : -1;
  const px = 5;
  return (
    <div style={{ position: 'absolute', left: SAFE.gauche, top: SAFE.haut + 14, transform: `translateY(${hop}px) scale(${pop * (1 - 0.22 * range)})`, transformOrigin: '0% 50%' }}>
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
            background: fond,
            boxShadow: `inset 0 5px 0 ${clair}, inset 0 -6px 0 ${sombre}`,
            clipPath: coinsPixel(4),
          }}
        >
          <div style={{ position: 'relative', width: icone[0].length * px, height: icone.length * px, flexShrink: 0 }}>
            {icone.flatMap((rang, y) => [...rang].map((v, x) => (v === '.' ? null : <div key={`${x}-${y}`} style={{ position: 'absolute', left: x * px, top: y * px, width: px + 0.3, height: px + 0.3, background: v === '#' ? COULEURS.blanc : demiTeinte }} />)))}
          </div>
          <Lettres texte={texte} px={4} couleur={COULEURS.blanc} relief={3} couleurRelief={sombre} />
          {reflet >= 0 ? <div style={{ position: 'absolute', top: -20, bottom: -20, width: 26, left: `${-20 + reflet * 130}%`, background: 'rgba(255,255,255,0.45)', transform: 'skewX(-20deg)' }} /> : null}
        </div>
      </div>
    </div>
  );
};
