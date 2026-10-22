import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, kf, noise, wobbleCos } from '../../../anim/motion';
import { TamponAnnee as TamponAnneeV7 } from '../../mccurdy/habillage/index';
import type { TamponAnneeProps as TamponAnneePropsV7 } from '../../mccurdy/habillage/index';
import { valeurCompteur } from '../../pont/habillage/index';
import { COULEURS, CX_UTILE, EtiquetteSurtitre, Lettres, TamponEncre, clamp01, coinsPixel, pxQuiTient } from '../../tunnel/habillage/index';
import { TEXTES } from './textes';

// Calques 2D de la vidéo « la chaloupe du William Brown » (série HISTOIRES VRAIES). Ton SOBRE et GRAVE : aucun
// confetti, aucun flash, aucun « ding » festif. Réglages des calques des vidéos 3 à 7 (importés, NON modifiés) + un
// panneau neuf (compteur de personnes avec rangée de petites silhouettes : pleines pour 41, fantômes pour 14).
// Tout est une fonction pure de f (image GLOBALE) ; positions en px écran (1080 × 1920) ; aucun import de timing.

/** Lueur de lanterne (le chiffre « 41 » quand la chaloupe est pleine). */
export const CHAUD_LANTERNE = '#FFC878';
/** Bleu nuit froid (le « 14 », l'étiquette « MEURTRIER ? »). */
export const BLEU_NUIT = '#9CC8FF';
/** Rose d'aube (l'étiquette « HÉROS ? »). */
export const ROSE_AUBE = '#FFB49A';

/** Grande silhouette (6 × 10) : tête ronde, épaules, jambes. */
export const ICONE_SILHOUETTE = ['..##..', '.####.', '.####.', '..##..', '######', '######', '######', '.####.', '.#..#.', '.#..#.'];
/** Petite silhouette (3 × 4) de la rangée. */
const MINI = ['.#.', '###', '###', '#.#'];

const Pixels: React.FC<{ motif: readonly string[]; p: number; couleur: string; style?: React.CSSProperties }> = ({ motif, p, couleur, style }) => (
  <svg width={motif[0].length * p} height={motif.length * p} shapeRendering="crispEdges" style={{ display: 'block', ...style }}>
    {motif.flatMap((l, y) => [...l].map((v, x) => (v === '#' ? <rect key={`${x},${y}`} x={x * p} y={y * p} width={p + 0.3} height={p + 0.3} fill={couleur} /> : null)))}
  </svg>
);

// ---------------------------------------------------------------------------------------------
// 1) TAMPONS DATEURS 1841 (S02) et 1842 (S11) : le tampon de la vidéo 7, texte réglé
// ---------------------------------------------------------------------------------------------

export type TamponAnneeProps = TamponAnneePropsV7;
/** Tampon dateur (plaque crème, encre rouge) : « 1841 » par défaut, `texte={TEXTES.annees.S11}` pour 1842. Claque à debut + TAMPON_CLAQUE (5). */
export const TamponAnnee: React.FC<TamponAnneeProps> = ({ texte = TEXTES.annees.S02, ...r }) => <TamponAnneeV7 {...r} texte={texte} />;

// ---------------------------------------------------------------------------------------------
// 2) PANNEAU DE PERSONNES (41 pleines en S03, 14 fantômes en S08)
// ---------------------------------------------------------------------------------------------

type PanneauProps = {
  f: number;
  debut: number;
  /** le nombre est atteint (41 : il se pose et se réchauffe ; 14 : il est posé d'emblée) */
  fin: number;
  total: number;
  valeur?: number;
  sortie?: number;
  x: number;
  y: number;
  px: number;
  mention: string;
  /** 'plein' : compte, petites silhouettes pleines qui s'entassent ; 'vide' : nombre posé, silhouettes fantômes */
  genre: 'plein' | 'vide';
};
/** Petites silhouettes par rang de la rangée. */
const PAR_RANG = 14;

const PanneauPersonnes: React.FC<PanneauProps> = ({ f, debut, fin, total, valeur, sortie, x, y, px, mention, genre }) => {
  if (f < debut) return null;
  if (sortie !== undefined && f >= sortie + 8) return null;
  const plein = genre === 'plein';
  const fini = f >= fin;
  const v = plein ? (fini ? total : Math.max(0, Math.min(total, valeur ?? valeurCompteur(f, debut, fin, total)))) : total;
  const n = Math.floor(v + 1e-6);
  // entrée douce (pas de rebond festif), sortie en fondu
  const entree = kf(f, [[debut, 0], [debut + 8, 1, E.out]]);
  const echS = sortie !== undefined ? kf(f, [[sortie, 1], [sortie + 8, 0, E.in]]) : 1;
  const ecr = plein && fini ? wobbleCos(f, fin, 0.12, 3, 8) : 0; // le nombre se POSE (léger tassement), rien de plus
  const chaud = plein ? clamp01((f - fin) / 6) : 0;
  const couleurNb = plein ? (chaud > 0.5 ? CHAUD_LANTERNE : COULEURS.blanc) : BLEU_NUIT;
  const p = px;
  const pIcone = Math.round(p * 0.95);
  const pMini = Math.max(4, Math.round(p * 0.42));
  const pMention = Math.max(4, Math.round(p * 0.36));
  const rangs = Math.ceil(total / PAR_RANG);
  const souffle = noise(`pers${genre}`, f / 20) * 3; // le panneau respire (jamais figé)
  const opa = entree * (plein ? 1 : kf(f, [[debut, 0], [debut + 10, 1, E.out]])) * (sortie !== undefined ? echS : 1);
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {plein && chaud > 0 ? (
        <div style={{ position: 'absolute', left: x - 360, top: y - 300, width: 720, height: 600, borderRadius: '50%', background: 'radial-gradient(closest-side, rgba(255,190,110,0.28), rgba(255,170,80,0))', opacity: chaud * echS }} />
      ) : null}
      <div style={{ position: 'absolute', left: x, top: y, opacity: opa, transform: `translate(-50%, -50%) translateY(${souffle + (1 - entree) * 24}px) scale(${(0.92 + 0.08 * entree) * (1 + ecr * 0.5)}, ${(0.92 + 0.08 * entree) * (1 - ecr)})`, transformOrigin: '50% 70%' }}>
        <div style={{ position: 'relative' }}>
          <div style={{ position: 'absolute', inset: 0, transform: 'translate(6px, 7px)', background: 'rgba(0,0,0,0.45)', clipPath: coinsPixel(6) }} />
          <div style={{ position: 'relative', background: '#C9D3DC', padding: 4, clipPath: coinsPixel(6) }}>
            <div style={{ background: 'rgba(12,22,36,0.94)', boxShadow: 'inset 0 4px 0 rgba(255,255,255,0.08), inset 0 -5px 0 rgba(0,0,0,0.4)', padding: `${Math.round(p * 1.3)}px ${Math.round(p * 2)}px ${Math.round(p * 1.1)}px`, clipPath: coinsPixel(4), display: 'flex', flexDirection: 'column', alignItems: 'center', gap: Math.round(p * 0.9) }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: Math.round(p * 1.6) }}>
                <Pixels motif={ICONE_SILHOUETTE} p={pIcone} couleur={plein ? '#E8DCC4' : 'rgba(200,214,230,0.55)'} />
                <div style={{ display: 'flex', gap: Math.round(p * 0.5) }}>
                  {String(plein ? Math.max(n, 0) : total)
                    .padStart(String(total).length, ' ')
                    .split('')
                    .map((ch, i) => (
                      <div key={i} style={{ width: 6 * p, display: 'flex', justifyContent: 'center' }}>
                        {ch === ' ' ? null : <Lettres texte={ch} px={p} couleur={couleurNb} relief={Math.round(p * 0.6)} couleurRelief="#05090F" />}
                      </div>
                    ))}
                </div>
              </div>
              {/* la rangée : 41 petites silhouettes qui s'entassent (pleines), ou 14 places vides (fantômes) */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: Math.round(pMini * 0.8) }}>
                {Array.from({ length: rangs }, (_, r) => (
                  <div key={r} style={{ display: 'flex', gap: Math.round(pMini * 1.1) }}>
                    {Array.from({ length: Math.min(PAR_RANG, total - r * PAR_RANG) }, (_, c) => {
                      const i = r * PAR_RANG + c;
                      if (plein) {
                        const la = i < n;
                        const arrive = la ? clamp01((v - i) * 1.5) : 0;
                        return <Pixels key={c} motif={MINI} p={pMini} couleur={la ? '#E8DCC4' : 'rgba(232,220,196,0.12)'} style={{ transform: `translateY(${(1 - arrive) * -pMini * 3}px)` }} />;
                      }
                      const t = debut + 8 + i * 2; // les places vides s'allument une à une, doucement
                      const a = kf(f, [[t, 0], [t + 6, 1, E.out]]);
                      return <Pixels key={c} motif={MINI} p={pMini} couleur={`rgba(170,196,226,${0.12 + 0.4 * a})`} />;
                    })}
                  </div>
                ))}
              </div>
              <Lettres texte={mention} px={pMention} couleur={plein ? '#E8DCC4' : 'rgba(200,214,230,0.85)'} />
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

export type CompteurPersonnesProps = {
  f: number;
  /** apparition (fondu doux) */
  debut: number;
  /** « 41 » est atteint : le nombre se pose et prend la couleur de la lanterne (aucun flash) */
  fin: number;
  /** valeur continue imposée par le chapitre (ex. passagers déjà montés) ; absent = montée régulière */
  valeur?: number;
  /** début de la sortie (8 images, fondu) ; absent = reste */
  sortie?: number;
  x?: number;
  y?: number;
  /** pixel de lettre des chiffres (défaut 14) */
  px?: number;
  total?: number;
  mention?: string;
};
/** S03 : « 41 » avec grande silhouette ; 41 petites silhouettes pleines s'entassent sur 3 rangs pendant le compte. ≈ 560 × 400 px. */
export const CompteurPersonnes: React.FC<CompteurPersonnesProps> = ({ x = CX_UTILE, y = 430, px = 22, total = TEXTES.S03.total, mention = TEXTES.S03.mention, ...r }) => (
  <PanneauPersonnes {...r} x={x} y={y} px={px} total={total} mention={mention} genre="plein" />
);

export type Compteur14Props = {
  f: number;
  /** apparition (fondu lent, le nombre est déjà posé : on ne compte pas les victimes) */
  debut: number;
  sortie?: number;
  x?: number;
  y?: number;
  px?: number;
  total?: number;
  mention?: string;
};
/** S08 : « 14 » bleu froid, posé ; 14 silhouettes FANTÔMES (places vides) s'allument une à une, très pâles. ≈ 560 × 330 px. */
export const Compteur14: React.FC<Compteur14Props> = ({ x = CX_UTILE, y = 420, px = 22, total = TEXTES.S08.total, mention = TEXTES.S08.mention, ...r }) => (
  <PanneauPersonnes {...r} fin={r.debut} x={x} y={y} px={px} total={total} mention={mention} genre="vide" />
);

// ---------------------------------------------------------------------------------------------
// 3) « 6 MOIS » (S12) : coup de tampon d'encre du greffe, sur le coup de marteau
// ---------------------------------------------------------------------------------------------

export type Etiquette6MoisProps = { f: number; /** il claque à debut + TAMPON_CLAQUE (5) */ debut: number; fin?: number; x?: number; y?: number; px?: number; rot?: number; texte?: string };
/** Tampon du greffe (vidéo 3, plaque crème, encre rouge) « 6 MOIS », légèrement de travers. */
export const Etiquette6Mois: React.FC<Etiquette6MoisProps> = ({ x = CX_UTILE, y = 450, px = 15, rot = -6, texte = TEXTES.S12.mois, ...r }) => <TamponEncre {...r} x={x} y={y} px={px} rot={rot} texte={texte} />;

// ---------------------------------------------------------------------------------------------
// 4) « HÉROS ? » / « MEURTRIER ? » (S13)
// ---------------------------------------------------------------------------------------------

export type EtiquettesVerdictProps = {
  f: number;
  /** début de « HÉROS ? » (impact à + ETIQUETTE_IMPACT = 5) */
  debutHeros: number;
  /** début de « MEURTRIER ? » */
  debutMeurtrier: number;
  /** sortie (8 images) ; absent = elles restent */
  fin?: number;
  /** milieu du BAS de chaque étiquette (défaut 330, 560 et 610, 780 : en quinconce) */
  heros?: { x: number; y: number };
  meurtrier?: { x: number; y: number };
  /** pixel de lettre (défaut 7, réduit pour que « MEURTRIER ? » tienne en 640 px ; les deux à la même taille) */
  px?: number;
};
/** Les deux étiquettes de la question finale, à la même taille, l'une rose d'aube à gauche, l'autre bleu nuit à droite. */
export const EtiquettesVerdict: React.FC<EtiquettesVerdictProps> = ({ f, debutHeros, debutMeurtrier, fin, heros = { x: 330, y: 560 }, meurtrier = { x: 610, y: 780 }, px = 11 }) => {
  const p = pxQuiTient(TEXTES.S13.meurtrier, px, 640);
  return (
    <>
      <EtiquetteSurtitre f={f} x={heros.x} y={heros.y} debut={debutHeros} fin={fin} lignes={TEXTES.S13.heros} px={p} largeurMax={900} couleur={ROSE_AUBE} entree="chute" poussiere={false} />
      <EtiquetteSurtitre f={f} x={meurtrier.x} y={meurtrier.y} debut={debutMeurtrier} fin={fin} lignes={TEXTES.S13.meurtrier} px={p} largeurMax={900} couleur={BLEU_NUIT} entree="chute" poussiere={false} />
    </>
  );
};
