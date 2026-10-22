import React from 'react';
import { AbsoluteFill } from 'remotion';
import { H, W } from '../timing';
import { E, kf, noise, wobble, wobbleCos } from '../../../anim/motion';
import { project } from '../../kit/camera';
import type { Cam, V3 } from '../../kit/camera';
import { BANDE_SOUS_TITRES, COULEURS, CX_UTILE, SAFE, TAMPON_CHUTE, clamp, clamp01, coinsPixel, valeurCompteur } from '../../barrage/habillage/ui';
import type { PointEcran } from '../../barrage/habillage/ui';
import { Lettres, aUnAccent, h01, largeurLettres, pxQuiTient, traitEncre, traitImage, traitPanneau } from './texte';
import type { Trait } from './texte';

// Habillage 2D de la vidéo « la Grande Pyramide » : les calques que les CHAPITRES posent eux-mêmes (ils dépendent
// de la caméra 3D : les points écran viennent de `project(cam, p, W, H)` du kit, ou de `viser()` ci-dessous).
// Tout est une fonction pure de f (image GLOBALE). Tous les textes sont écrits dans le lettrage de la chaîne
// (./texte.tsx : aucune police à charger), tailles données en « pixel de lettre » : une capitale = 7 × px.
//
//   Repris tels quels de la vidéo 1 (src/blocs/barrage/habillage/ui.tsx) : Interrogation (le « ? », sans texte),
//   et, pour mémoire, Etiquette, TamponDate, CompteurAnnees, LigneMesure, BadgeRecord (écrits en Silkscreen : à
//   éviter ici, voir ./texte.tsx) + le style commun (SAFE, CX_UTILE, COULEURS…).
//   Nouveaux : CompteurBlocs, CadreVisee (+ viser), EtiquetteDouble, BadgeTexte, TamponTexte, CompteurAns,
//   LignePointillee, EtiquettePosee, et TEXTES (les textes EXACTS de la vidéo : ne jamais les retaper).

// ---------------------------------------------------------------------------------------------
// Repris de la vidéo 1
// ---------------------------------------------------------------------------------------------

export {
  BADGE_POS,
  BANDE_SOUS_TITRES,
  BadgeRecord,
  COMPTEUR_POS,
  COULEURS,
  CX_UTILE,
  CompteurAnnees,
  Etiquette,
  Glyphes,
  Interrogation,
  LigneMesure,
  POLICES,
  SAFE,
  SERRAGE_TITRE,
  TAMPON_CHUTE,
  TAMPON_POS,
  TamponDate,
  clamp,
  clamp01,
  coinsPixel,
  ombreEscalier,
  usePolicesHabillage,
  valeurCompteur,
} from '../../barrage/habillage/ui';
export type { BadgeRecordProps, CompteurAnneesProps, EtiquetteProps, InterrogationProps, LigneMesureProps, PointEcran, TamponDateProps } from '../../barrage/habillage/ui';
export { Lettres, largeurLettres, pxQuiTient, unites, traitImage, traitPanneau, traitEncre, haloSombre } from './texte';
export type { LettresProps, Trait } from './texte';

// ---------------------------------------------------------------------------------------------
// Les textes EXACTS de la vidéo (contrat : jamais « 7 J / 7 », jamais de date unique, jamais « 1 cube = 1 bloc »)
// ---------------------------------------------------------------------------------------------

export const TEXTES = {
  /** hook (écrit par Habillage) */
  hook: { petit: 'ENVIRON', lignes: ['1 BLOC', 'TOUTES LES', '2 MINUTES'] },
  serie: 'CHANTIERS',
  /** étiquette du cadre de visée (S05, S11) */
  notreBloc: 'NOTRE BLOC',
  S02: { surtitre: 'HYPOTHÈSE DE CALCUL', ligne: '10 H PAR JOUR · TOUS LES JOURS' },
  S03: { surtitre: 'SELON LA TRADITION', unite: 'ANS', de: 0, a: 20 },
  S04: { total: 2_300_000, affiche: '≈ 2 300 000' },
  S05: { lignes: ['IL Y A PLUS DE', '4 500 ANS'] as [string, string] },
  S06: { surtitre: 'EN MOYENNE', texte: '2 À 3 TONNES' },
  S07: { surtitre: 'LA CARRIÈRE', texte: 'JUSTE À CÔTÉ' },
  S08: { surtitre: 'EN LABORATOIRE', ligne: 'EFFORT ÷ 2', complement: 'ENVIRON', seconde: 'SUR LE CHANTIER : PAS PROUVÉ' },
  S09: { surtitre: 'ESTIMATION', lignes: ['QUELQUES MILLIERS', 'À 20 000 HOMMES'] },
} as const;

// ---------------------------------------------------------------------------------------------
// Briques communes
// ---------------------------------------------------------------------------------------------

/** Couleurs propres à cette vidéo (en plus de COULEURS de la vidéo 1). */
export const TEINTES = {
  /** série CHANTIERS : orange d'aube de la marque (palette `orange` de src/blocs/marque) */
  serie: '#F0762B',
  serieClair: '#FFA45C',
  serieSombre: '#A84512',
  /** réserve (« PAS PROUVÉ ») */
  reserve: '#FFB24A', // (tour 1 : jaune-orangé plus clair, l'orange manquait de contraste sur la bande brun foncé)
  bandeReserve: '#3A1A12',
  creme: '#FFF1C9',
  /** bloc de calcaire (icône) */
  pierre: '#EBDCB4',
  pierreClair: '#FFF6DC',
  pierreSombre: '#B79C6B',
};

/** Éclats de pixels autour d'un point (impact) : t = images depuis l'impact. */
const Eclats: React.FC<{ x: number; y: number; t: number; n?: number; rayon?: number; couleurs?: string[]; vers?: 'haut' | 'tout'; graine?: number; duree?: number }> = ({
  x,
  y,
  t,
  n = 10,
  rayon = 150,
  couleurs = [COULEURS.jaune, COULEURS.blanc],
  vers = 'tout',
  graine = 1,
  duree = 16,
}) => {
  if (t < 0 || t > duree) return null;
  const u = t / duree;
  const sortie = 1 - Math.pow(1 - clamp01(u * 1.3), 3);
  return (
    <svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none' }}>
      {Array.from({ length: n }, (_, i) => {
        const base = vers === 'haut' ? Math.PI + (i / Math.max(1, n - 1)) * Math.PI : (i / n) * Math.PI * 2;
        const ang = base + (h01(i, graine) - 0.5) * 0.5;
        const r = (0.35 + 0.65 * h01(i, graine, 2)) * rayon * sortie;
        const chute = vers === 'haut' ? 260 * u * u : 0;
        const s = (10 + 8 * h01(i, graine, 3)) * (1 - u);
        return (
          <g key={i}>
            <rect x={x + Math.cos(ang) * r - s / 2 - 3} y={y + Math.sin(ang) * r + chute - s / 2 - 3} width={s + 6} height={s + 6} fill={COULEURS.encre} opacity={0.8} />
            <rect x={x + Math.cos(ang) * r - s / 2} y={y + Math.sin(ang) * r + chute - s / 2} width={s} height={s} fill={couleurs[i % couleurs.length]} />
          </g>
        );
      })}
    </svg>
  );
};

/** Panneau pixel sombre (bord encre, ombre portée, liseré clair en haut) : le fond de toutes les étiquettes. */
const Panneau: React.FC<{ children: React.ReactNode; fond?: string; pad: string; bord?: number; style?: React.CSSProperties }> = ({ children, fond = COULEURS.panneau, pad, bord = 5, style }) => (
  <div style={{ position: 'relative', ...style }}>
    <div style={{ position: 'absolute', inset: 0, transform: 'translate(7px, 7px)', background: 'rgba(20,12,6,0.5)', clipPath: coinsPixel(6) }} />
    <div style={{ position: 'relative', background: COULEURS.encre, padding: bord, clipPath: coinsPixel(6) }}>
      <div style={{ background: fond, boxShadow: 'inset 0 5px 0 rgba(255,255,255,0.14), inset 0 -6px 0 rgba(0,0,0,0.35)', padding: pad, clipPath: coinsPixel(4), whiteSpace: 'nowrap' }}>{children}</div>
    </div>
  </div>
);

/** Une ligne de texte centrée (la boîte fait 7 × px + extrusion de haut ; un accent dépasse de 3 × px au-dessus). */
const Ligne: React.FC<{ texte: string; trait: Trait; style?: React.CSSProperties }> = ({ texte, trait, style }) => (
  <div style={{ display: 'flex', justifyContent: 'center', ...style }}>
    <Lettres texte={texte} {...trait} />
  </div>
);

/** Bandeau clair du surtitre (encre sur crème ou sur jaune : le meilleur contraste à petite taille). */
const Bandeau: React.FC<{ texte: string; px: number; fond?: string; clair?: string; sombre?: string; padX: number; children?: React.ReactNode }> = ({ texte, px, fond = TEINTES.creme, clair = '#FFFFFF', sombre = '#D9C48E', padX, children }) => (
  <div style={{ position: 'relative', overflow: 'hidden', background: fond, boxShadow: `inset 0 4px 0 ${clair}, inset 0 -5px 0 ${sombre}`, padding: `${Math.round(px * (aUnAccent(texte) ? 4.2 : 2.6))}px ${padX}px ${Math.round(px * 2.6)}px` }}>
    <Ligne texte={texte} trait={traitEncre(px)} />
    {children}
  </div>
);

/** Écart vertical entre deux rangs d'un panneau : plus grand si le rang du dessous porte un accent. */
const ecartRangs = (px: number, dessous: string) => Math.round(px * (aUnAccent(dessous) ? 4.6 : 2.8));
/** Marge haute d'un panneau dont le premier rang est `texte`. */
const margeHaute = (px: number, texte: string) => Math.round(px * (aUnAccent(texte) ? 4.6 : 3));

// ---------------------------------------------------------------------------------------------
// 1) BADGE À TEXTE (S02 : « HYPOTHÈSE DE CALCUL » / « 10 H PAR JOUR · TOUS LES JOURS »)
// ---------------------------------------------------------------------------------------------

export type BadgeTexteProps = {
  f: number;
  /** début du coup de tampon ; le badge se plaque à debut + BADGE_PLAQUE (son « tampon ») */
  debut: number;
  /** début de la sortie (8 images) ; absent = reste */
  fin?: number;
  /** centre du badge (défaut BADGE_TEXTE_POS : en haut, centré dans la zone utile) */
  x?: number;
  y?: number;
  /** bandeau du haut (défaut TEXTES.S02.surtitre) */
  surtitre?: string;
  /** ligne principale (défaut TEXTES.S02.ligne) ; si elle dépasse `largeurMax`, elle passe sur deux rangs, coupée AU « · » (le retour à la ligne le remplace : pas de point orphelin en bout de rang) */
  ligne?: string;
  /** pixel de lettre de la ligne (défaut 7 : capitales de 49 px) ; le surtitre fait 4/7 de cette taille */
  px?: number;
  /** largeur maximale d'un rang, px écran (défaut 760) */
  largeurMax?: number;
  /** image où le second rang sursaute et s'allume (ex. motDe('L02', 'tous')) ; absent = jamais */
  accent?: number;
};
/** Images entre `debut` et l'impact du badge. */
export const BADGE_PLAQUE = 4;
// (tour 1 : descendu de 30 px, il était à 10 px du filigrane)
export const BADGE_TEXTE_POS = { x: CX_UTILE, y: SAFE.haut + 245 };

export const BadgeTexte: React.FC<BadgeTexteProps> = ({
  f,
  debut,
  fin,
  x = BADGE_TEXTE_POS.x,
  y = BADGE_TEXTE_POS.y,
  surtitre = TEXTES.S02.surtitre,
  ligne = TEXTES.S02.ligne,
  px = 7,
  largeurMax = 760,
  accent,
}) => {
  if (f < debut) return null;
  if (fin !== undefined && f >= fin + 8) return null;
  const imp = debut + BADGE_PLAQUE;
  const approche = kf(f, [[debut, 2.3], [imp, 1, E.in]]);
  const opa = kf(f, [[debut, 0], [debut + 2, 1, E.linear]]);
  const ecr = f >= imp ? wobbleCos(f, imp, 0.2, 3, 6.5) : 0;
  const rot = f >= imp ? -2 + wobble(f, imp, 4, 2.4, 5) : -7;
  const sortie = fin !== undefined ? kf(f, [[fin, 1], [fin + 2, 1.08, E.out], [fin + 8, 0, E.in]]) : 1;
  const flotte = f >= imp + 8 ? noise('badgeTexte', f / 18) * 3 : 0;
  // rangs : une ligne si elle tient, sinon coupée au « · » (qui disparaît : le retour à la ligne joue son rôle)
  const coupe = ligne.indexOf(' · ');
  const rangs = largeurLettres(ligne, px) <= largeurMax || coupe < 0 ? [ligne] : [ligne.slice(0, coupe), ligne.slice(coupe + 3)];
  const p = Math.min(...rangs.map((r) => pxQuiTient(r, px, largeurMax)));
  const pSur = Math.max(3, Math.round(((p * 4) / 7) * 2) / 2);
  const padX = Math.round(p * 4);
  const allume = accent !== undefined && f >= accent;
  const saut = allume ? wobbleCos(f, accent as number, 0.16, 3.2, 7) : 0;
  // reflet qui traverse le bandeau, une fois après l'impact
  const ph = (f - imp - 8) / 12;
  const reflet = ph >= 0 && ph <= 1 ? ph : -1;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div
        style={{
          position: 'absolute',
          left: x,
          top: y,
          opacity: opa,
          transform: `translate(-50%, -50%) translateY(${flotte}px) rotate(${rot}deg) scale(${approche * sortie * (1 + ecr * 0.5)}, ${approche * sortie * (1 - ecr)})`,
          transformOrigin: '50% 60%',
        }}
      >
        <div style={{ position: 'absolute', inset: 0, transform: 'translate(8px, 8px)', background: 'rgba(20,12,6,0.5)', clipPath: coinsPixel(8) }} />
        <div style={{ position: 'relative', background: COULEURS.encre, padding: 6, clipPath: coinsPixel(8) }}>
          <div style={{ clipPath: coinsPixel(5) }}>
            <Bandeau texte={surtitre} px={pSur} fond={COULEURS.jaune} clair="#FFEA8A" sombre="#D9A521" padX={padX}>
              {reflet >= 0 ? <div style={{ position: 'absolute', top: -20, bottom: -20, width: 30, left: `${-15 + reflet * 125}%`, background: 'rgba(255,255,255,0.55)', transform: 'skewX(-20deg)' }} /> : null}
            </Bandeau>
            <div
              style={{
                background: COULEURS.panneau,
                boxShadow: 'inset 0 -7px 0 rgba(0,0,0,0.35)',
                padding: `${margeHaute(p, rangs[0])}px ${padX}px ${Math.round(p * 3.2)}px`,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
              }}
            >
              {rangs.map((r, i) => (
                <Ligne
                  key={i}
                  texte={r}
                  trait={traitPanneau(p, i === 0 || allume ? COULEURS.jaune : COULEURS.blanc)}
                  style={i === 0 ? undefined : { marginTop: ecartRangs(p, r), transform: `scale(${1 + saut * 0.6}, ${1 - saut})`, transformOrigin: '50% 100%' }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
      {f >= imp ? <Eclats x={x} y={y} t={f - imp} n={12} rayon={360} graine={21} /> : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// 2) COMPTEUR DE BLOCS (S04 : 1 → centaines → dizaines de milliers → déroulé → « ≈ 2 300 000 »)
// ---------------------------------------------------------------------------------------------

/** Un palier du compteur : à l'image `image` (un bond de caméra), il saute à `valeur` (un tic), puis continue de grimper doucement. */
export type PalierBlocs = { image: number; valeur: number };
export type LoiBlocs = {
  /** le compteur apparaît à « 1 » */
  debut: number;
  /** paliers triés par image, tous avant `deroule` */
  paliers: PalierBlocs[];
  /** début du déroulé rapide (tics en roulement) */
  deroule: number;
  /** blocage sur `total` (gros « toc », halo) */
  fin: number;
  total: number;
};
/** Durée (images) du saut vers un palier. */
export const SAUT_PALIER = 5;
/** Pendant un palier le compteur compte encore : + 0,06 % par image (seuls les derniers chiffres tournent). */
const CROISIERE = 0.0006;

/** Paliers par défaut : centaines à 40 % du trajet debut → deroule, dizaines de milliers à 75 %. */
export function paliersBlocsDefaut(debut: number, deroule: number): PalierBlocs[] {
  const d = Math.max(2, deroule - debut);
  return [
    { image: debut + Math.round(d * 0.4), valeur: 200 },
    { image: debut + Math.round(d * 0.75), valeur: 30_000 },
  ];
}

/**
 * Valeur (continue, ≥ 1) affichée par le compteur de blocs à l'image f. Indépendante de tout modèle 3D :
 * elle suit la vraie pyramide (≈ 2,3 millions), jamais le nombre de cubes du décor. Pendant un palier la
 * valeur grimpe encore un peu (le compteur ne se fige jamais, et un palier n'est pas un chiffre affirmé).
 */
export function valeurBlocs(f: number, loi: LoiBlocs): number {
  if (f >= loi.fin) return loi.total;
  const pal = loi.paliers.filter((p) => p.image < loi.deroule);
  const croisiere = (k: number, g: number) => (k < 0 ? 1 : pal[k].valeur * (1 + CROISIERE * Math.max(0, g - pal[k].image - SAUT_PALIER)));
  const hors = (g: number): number => {
    let k = -1;
    pal.forEach((p, i) => {
      if (g >= p.image) k = i;
    });
    if (k < 0) return 1;
    const t = pal[k].image;
    if (g >= t + SAUT_PALIER) return croisiere(k, g);
    const v0 = Math.log(croisiere(k - 1, t));
    return Math.exp(v0 + (Math.log(pal[k].valeur) - v0) * E.out((g - t) / SAUT_PALIER));
  };
  if (f < loi.deroule) return hors(f);
  const v0 = hors(loi.deroule);
  const u = clamp01((f - loi.deroule) / Math.max(1, loi.fin - loi.deroule));
  return v0 + (loi.total - v0) * Math.pow(u, 1.7);
}

/** « 2300000 » → [« 2 », « 300 », « 000 »]. */
export const groupesMilliers = (n: number): string[] => {
  const s = String(Math.max(0, Math.round(n)));
  const out: string[] = [];
  for (let i = s.length; i > 0; i -= 3) out.unshift(s.slice(Math.max(0, i - 3), i));
  return out;
};

export type CompteurBlocsProps = {
  f: number;
  /** le compteur apparaît (pop) et affiche « 1 » */
  debut: number;
  /** sauts du compteur, un par bond de caméra (défaut : paliersBlocsDefaut(debut, deroule)) */
  paliers?: PalierBlocs[];
  /** début du déroulé rapide */
  deroule: number;
  /** blocage sur « ≈ total » : choc, halo, le « ≈ » apparaît */
  fin: number;
  /** nombre final (défaut TEXTES.S04.total = 2 300 000) */
  total?: number;
  /** début de la sortie (8 images) ; absent = reste */
  sortie?: number;
  /** centre du panneau (défaut COMPTEUR_BLOCS_POS : y ≈ 300-450, centré dans la zone utile) */
  x?: number;
  y?: number;
  /** pixel de lettre des chiffres (défaut 9 : chiffres de 63 px de haut) */
  px?: number;
  /** petit bloc de calcaire à gauche du nombre (défaut true) */
  icone?: boolean;
};
export const COMPTEUR_BLOCS_POS = { x: CX_UTILE, y: 372 };

/** Images des tics du compteur (pour le son) : chaque palier, puis le blocage final (dernier élément). */
export const ticsBlocs = (p: Pick<CompteurBlocsProps, 'debut' | 'paliers' | 'deroule' | 'fin'>): number[] => [
  ...(p.paliers ?? paliersBlocsDefaut(p.debut, p.deroule)).filter((q) => q.image < p.deroule).map((q) => q.image),
  p.fin,
];

/** Petit bloc de calcaire en pixels (face au soleil, côté à l'ombre). */
const IconeBloc: React.FC<{ c: number }> = ({ c }) => {
  const u = c / 8;
  const b = Math.max(3, Math.round(u * 0.7));
  return (
    <div style={{ position: 'relative', width: c, height: c, flexShrink: 0, background: TEINTES.pierre, boxShadow: `0 0 0 ${b}px ${COULEURS.encre}, ${u}px ${u}px 0 ${b}px ${COULEURS.encre}` }}>
      <div style={{ position: 'absolute', left: 0, top: 0, right: 0, height: u * 1.5, background: TEINTES.pierreClair }} />
      <div style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: u * 1.5, background: TEINTES.pierreSombre }} />
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: u * 1.5, background: TEINTES.pierreSombre }} />
      <div style={{ position: 'absolute', left: u * 2, top: u * 3.5, width: u * 2, height: u, background: TEINTES.pierreSombre, opacity: 0.6 }} />
      <div style={{ position: 'absolute', left: u * 4, top: u * 5, width: u, height: u, background: TEINTES.pierreSombre, opacity: 0.6 }} />
    </div>
  );
};

/** Une case de compteur : un chiffre centré ; `glisse` (0..1) = il roule vers le suivant (le suivant monte par-dessous). */
const CaseChiffre: React.FC<{ haut: string; bas: string; glisse: number; trait: Trait; fond?: boolean; /** air autour du chiffre, en pixels de lettre (défaut 1,2) */ air?: number }> = ({ haut, bas, glisse, trait, fond, air = 1.2 }) => {
  const px = trait.px;
  const relief = trait.relief ?? 0;
  const larg = 6 * px + relief + Math.round(px * air);
  const hCase = HAUT_CASE * px + relief;
  return (
    <div style={{ position: 'relative', width: larg, height: hCase, overflow: 'hidden', background: fond ? 'rgba(0,0,0,0.35)' : undefined, boxShadow: fond ? 'inset 0 6px 0 rgba(0,0,0,0.4)' : undefined }}>
      {[haut, bas].map((ch, j) =>
        ch === '' || (j === 1 && glisse <= 0) ? null : (
          <div key={j} style={{ position: 'absolute', left: 0, width: larg, top: (j - glisse) * hCase + Math.round((HAUT_CASE - 7) * px * 0.5), display: 'flex', justifyContent: 'center' }}>
            <Lettres texte={ch} {...trait} />
          </div>
        ),
      )}
    </div>
  );
};
/** Hauteur d'une case de compteur, en pixels de lettre (7 de chiffre + 1 d'air en haut et en bas). */
const HAUT_CASE = 9;

export const CompteurBlocs: React.FC<CompteurBlocsProps> = ({
  f,
  debut,
  paliers,
  deroule,
  fin,
  total = TEXTES.S04.total,
  sortie,
  x = COMPTEUR_BLOCS_POS.x,
  y = COMPTEUR_BLOCS_POS.y,
  px = 9,
  icone = true,
}) => {
  if (f < debut) return null;
  if (sortie !== undefined && f >= sortie + 8) return null;
  const pal = (paliers ?? paliersBlocsDefaut(debut, deroule)).filter((p) => p.image < deroule);
  const loi: LoiBlocs = { debut, paliers: pal, deroule, fin, total };
  const v = valeurBlocs(f, loi);
  const vPrec = valeurBlocs(f - 1, loi);
  const n = Math.max(1, Math.floor(v + 1e-6));
  const fini = f >= fin;
  const groupes = groupesMilliers(n);
  const nbChiffres = String(n).length;
  const nbMax = String(Math.round(total)).length;
  // tics : pop d'entrée, un sursaut à chaque palier, le choc final
  const pop = kf(f, [[debut, 0], [debut + 5, 1, E.outBack]]);
  let tic = 0;
  let dernierTic = debut;
  for (const p of pal) {
    if (f >= p.image) {
      tic += wobbleCos(f, p.image, 0.14, 3.4, 8);
      dernierTic = p.image;
    }
  }
  const roule = f >= deroule && !fini;
  const choc = fini ? wobbleCos(f, fin, 0.24, 3, 6) : 0;
  const tremble = roule ? { x: (h01(f, 3) - 0.5) * 5, y: (h01(f, 7) - 0.5) * 5 } : fini ? { x: wobble(f, fin, 7, 9, 9), y: wobble(f, fin, -9, 7, 9) } : { x: 0, y: 0 };
  const echS = sortie !== undefined ? kf(f, [[sortie, 1], [sortie + 2, 1.08, E.out], [sortie + 8, 0, E.in]]) : 1;
  const ecr = tic + choc;
  const flotte = fini ? noise('blocsY', f / 18) * 3 : 0;
  const couleur = fini ? COULEURS.jaune : COULEURS.blanc;
  const trait = traitPanneau(px, couleur);
  const tf = f - fin;
  // colonnes : le chiffre, et pour celles qui tournent (≥ 0,6 chiffre par image) une position de roulement
  const colonnes = [...String(n)].map((c, i) => {
    const k = nbChiffres - 1 - i; // 0 = unités
    const vitesse = Math.abs(v - vPrec) / Math.pow(10, k);
    // le chiffre de tête ne roule jamais : même au plus fort du déroulé on lit l'ordre de grandeur
    const tourne = !fini && vitesse >= 0.6 && i > 0;
    return { d: Number(c), glisse: tourne ? 0.15 + 0.7 * h01(f, k, 5) : 0 };
  });
  let idx = 0;
  const hIcone = Math.round(px * 6.4);
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {/* halo du blocage : éclat puis lueur qui respire derrière le panneau */}
      {fini ? (
        <div
          style={{
            position: 'absolute',
            left: x - 520,
            top: y - 520,
            width: 1040,
            height: 1040,
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(255,236,160,0.95) 0%, rgba(255,205,80,0.55) 28%, rgba(255,190,60,0.18) 52%, rgba(255,190,60,0) 70%)',
            opacity: (0.3 + 0.7 * Math.exp(-tf / 5) + 0.05 * Math.sin(f / 7)) * echS,
            transform: `scale(${kf(f, [[fin, 0.35], [fin + 6, 1.1, E.out], [fin + 16, 0.9, E.inOut]]) + 0.02 * Math.sin(f / 9)})`,
          }}
        />
      ) : null}
      {fini && tf < 14 ? (
        <svg width={W} height={H} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
          {[0, 45].map((a) => (
            <rect
              key={a}
              x={x - (60 + tf * 30)}
              y={y - (60 + tf * 30)}
              width={2 * (60 + tf * 30)}
              height={2 * (60 + tf * 30)}
              fill="none"
              stroke={a ? COULEURS.blanc : COULEURS.jaune}
              strokeWidth={Math.max(1, 12 - tf * 0.8)}
              opacity={(1 - tf / 14) * (a ? 0.6 : 0.9)}
              transform={`rotate(${a} ${x} ${y})`}
            />
          ))}
        </svg>
      ) : null}
      <div
        style={{
          position: 'absolute',
          left: x + tremble.x,
          top: y + tremble.y + flotte,
          transform: `translate(-50%, -50%) scale(${pop * echS * (1 + ecr * 0.6)}, ${pop * echS * (1 - ecr)})`,
          transformOrigin: '50% 60%',
        }}
      >
        <Panneau fond={fini ? COULEURS.panneauChaud : COULEURS.panneau} pad={`${Math.round(px * 1.6)}px ${Math.round(px * 3)}px ${Math.round(px * 2)}px`} bord={6}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: Math.round(px * 1.2) }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: Math.round(px * 2.4) }}>
              {icone ? (
                <div style={{ transform: `rotate(${-6 + wobble(f, dernierTic, 16, 3, 7) + (fini ? wobble(f, fin, 24, 3, 6) : 0)}deg)`, marginRight: Math.round(px * 0.6) }}>
                  <IconeBloc c={hIcone} />
                </div>
              ) : null}
              {fini ? (
                <div style={{ transform: `scale(${kf(f, [[fin, 0], [fin + 4, 1, E.outBack]])})`, transformOrigin: '50% 50%' }}>
                  <Lettres texte="≈" {...trait} />
                </div>
              ) : null}
              {/* chiffres serrés dans un groupe, groupes de milliers nettement séparés : « 2 300 000 » se lit d'un coup d'œil */}
              <div style={{ display: 'flex', alignItems: 'center', gap: Math.round(px * 3) }}>
                {groupes.map((g, gi) => (
                  <div key={gi} style={{ display: 'flex' }}>
                    {[...g].map((_, ci) => {
                      const c = colonnes[idx++];
                      return <CaseChiffre key={ci} haut={String(c.d)} bas={String((c.d + 1) % 10)} glisse={c.glisse} trait={trait} air={0.5} />;
                    })}
                  </div>
                ))}
              </div>
            </div>
            {/* jauge des ordres de grandeur : une case par chiffre, celles atteintes s'allument (tics visuels) */}
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, height: 26 }}>
              {Array.from({ length: nbMax }, (_, i) => {
                const atteint = i < nbChiffres;
                const neuf = i === nbChiffres - 1;
                const saut = neuf && !fini ? 1 + 0.9 * Math.max(0, wobbleCos(f, roule ? f - (f % 3) : dernierTic, 1, 3, 9)) : fini ? 1 + 0.8 * Math.max(0, wobbleCos(f, fin + i, 1, 3, 7)) : 1;
                return <div key={i} style={{ width: Math.round(px * 3.4), height: Math.min(26, 14 * saut), background: atteint ? (fini ? COULEURS.jaune : COULEURS.blanc) : 'rgba(233,252,255,0.25)', boxShadow: `3px 3px 0 ${COULEURS.encre}` }} />;
              })}
            </div>
          </div>
        </Panneau>
      </div>
      {pal.map((p, i) => (
        <Eclats key={i} x={x} y={y} t={f - p.image} n={6} rayon={300} duree={10} couleurs={[COULEURS.blanc, TEINTES.pierre]} graine={31 + i} />
      ))}
      {fini ? <Eclats x={x} y={y} t={tf} n={16} rayon={470} duree={20} graine={41} /> : null}
      {fini && tf < 8 ? <AbsoluteFill style={{ background: '#FFF4C8', opacity: 0.3 * Math.exp(-tf / 2.2) }} /> : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// 3) CADRE DE VISÉE (« celui-là » : notre bloc ; version vide en tirets pour le logement de S11)
// ---------------------------------------------------------------------------------------------

export type Visee = { x: number; y: number; taille: number; visible: boolean };
/**
 * Projette un point du monde (centre d'un cube de côté `cote` blocs) et donne de quoi poser le cadre :
 * `<CadreVisee f={f} {...viser(cam, [x, y, z])} debut={…} />`. `marge` : le cadre déborde du cube (1,35 = 35 % plus grand).
 */
export function viser(cam: Cam, p: V3, cote = 1, marge = 1.35): Visee {
  const c = project(cam, p, W, H);
  const haut = project(cam, [p[0], p[1] + 1, p[2]], W, H);
  const pxBloc = Math.hypot(haut.x - c.x, haut.y - c.y);
  return { x: c.x, y: c.y, taille: pxBloc * cote * marge, visible: c.visible };
}

export type CadreViseeProps = {
  f: number;
  /** centre visé, en pixels écran (project du kit, ou viser()) */
  x: number;
  y: number;
  /** côté du cadre, px écran (défaut 170) ; en dessous de CADRE_MINI il devient un point clair pulsant */
  taille?: number;
  /** false = rien n'est dessiné (point derrière la caméra) */
  visible?: boolean;
  /** apparition : le cadre arrive grand et tourné, se verrouille à debut + CADRE_VERROU (tic sec) */
  debut: number;
  /** début de la sortie (4 images) ; absent = reste */
  fin?: number;
  /** false = déjà verrouillé à `debut` (raccord à une coupe) ; défaut true */
  verrouillage?: boolean;
  /** version VIDE : tirets qui défilent, pas de coins pleins (le logement vide de S11) */
  vide?: boolean;
  /** intervalle(s) [de, à[ (images globales) pendant lesquels le cadre clignote (3 images allumé, 3 éteint) */
  clignote?: [number, number] | [number, number][];
  /** petite étiquette accrochée au cadre (ex. TEXTES.notreBloc) */
  etiquette?: string;
  /** apparition de l'étiquette (défaut : au verrouillage) et début de sa sortie (défaut : avec le cadre) */
  etiquetteDebut?: number;
  etiquetteFin?: number;
  /** côté de l'étiquette (défaut 'haut') */
  etiquetteCote?: 'haut' | 'bas';
  /** pixel de lettre de l'étiquette (défaut 5 : capitales de 35 px) */
  etiquettePx?: number;
  couleur?: string;
};
/** Images entre `debut` et le verrouillage du cadre (le tic). */
export const CADRE_VERROU = 6;
/** Côté (px) sous lequel le cadre est remplacé par un point clair. */
export const CADRE_MINI = 30;

export const CadreVisee: React.FC<CadreViseeProps> = ({
  f,
  x,
  y,
  taille = 170,
  visible = true,
  debut,
  fin,
  verrouillage = true,
  vide = false,
  clignote,
  etiquette,
  etiquetteDebut,
  etiquetteFin,
  etiquetteCote = 'haut',
  etiquettePx = 5,
  couleur = COULEURS.blanc,
}) => {
  if (!visible || f < debut) return null;
  if (fin !== undefined && f >= fin + 4) return null;
  const verrou = verrouillage ? debut + CADRE_VERROU : debut;
  // verrouillage : arrive grand et tourné, dépasse un peu, se cale
  const k = verrouillage ? kf(f, [[debut, 2.3], [verrou - 1, 0.9, E.out], [verrou + 2, 1, E.outBack]]) : 1;
  const rot = verrouillage ? kf(f, [[debut, 38], [verrou - 1, 0, E.out]]) : 0;
  const opaIn = verrouillage ? kf(f, [[debut, 0], [debut + 2, 1, E.linear]]) : 1;
  const sortie = fin !== undefined ? kf(f, [[fin, 0], [fin + 4, 1, E.in]]) : 0;
  const intervalles = (clignote ? (typeof clignote[0] === 'number' ? [clignote] : clignote) : []) as [number, number][];
  const eteint = intervalles.some(([de, a]) => f >= de && f < a && Math.floor((f - de) / 3) % 2 === 1);
  const pouls = f >= verrou ? 1 + 0.018 * Math.sin((f - verrou) / 5) : 1;
  const s = taille * k * pouls * (1 + 0.18 * sortie);
  const opa = opaIn * (1 - sortie) * (eteint ? 0 : 1);
  const tVerrou = f - verrou;
  // (pas d'éclair blanc dans un viseur VIDE : il dessinait un bloc fantôme dans le logement au moment où on le découvre vide)
  const flash = verrouillage && !vide && tVerrou >= 0 && tVerrou < 6 ? 0.5 * (1 - tVerrou / 6) : 0;
  const e = clamp(taille * 0.035, 4, 8); // épaisseur du trait clair
  const bord = e + 8; // trait encre dessous (le cadre blanc se détache du calcaire au soleil)
  const etqT0 = etiquetteDebut ?? verrou;
  const etqFin = etiquetteFin ?? fin;
  const etqPop = etiquette && f >= etqT0 ? kf(f, [[etqT0, 0], [etqT0 + 5, 1, E.outBack]]) * (etqFin !== undefined ? kf(f, [[etqFin, 1], [etqFin + 4, 0, E.in]]) : 1) : 0;

  if (taille * k < CADRE_MINI) {
    // trop petit pour un cadre : un point clair qui pulse (le signe « celui-là » dans les grands reculs)
    const c = clamp(taille, 12, CADRE_MINI);
    const ph = ((f - debut) % 22) / 22;
    return (
      <AbsoluteFill style={{ pointerEvents: 'none', opacity: opa }}>
        <svg width={W} height={H} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
          <rect x={x - c / 2 - ph * 22} y={y - c / 2 - ph * 22} width={c + ph * 44} height={c + ph * 44} fill="none" stroke={COULEURS.encre} strokeWidth={8} opacity={0.5 * (1 - ph)} />
          <rect x={x - c / 2 - ph * 22} y={y - c / 2 - ph * 22} width={c + ph * 44} height={c + ph * 44} fill="none" stroke={couleur} strokeWidth={4} opacity={0.95 * (1 - ph)} />
          <rect x={x - c / 2 - 5} y={y - c / 2 - 5} width={c + 10} height={c + 10} fill={COULEURS.encre} />
          <rect x={x - c / 2} y={y - c / 2} width={c} height={c} fill={couleur} />
        </svg>
      </AbsoluteFill>
    );
  }

  const h = s / 2;
  const L = s * 0.27; // longueur d'un coin
  const coins = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([sx, sy]) => `M ${sx * h} ${sy * (h - L)} L ${sx * h} ${sy * h} L ${sx * (h - L)} ${sy * h}`);
  const tiret = s / 7.5;
  const trou = s / 10;
  // étiquette : onglet collé au cadre, bord gauche aligné sur le cadre (borné à la zone utile)
  const etqPad = Math.round(etiquettePx * 2.4);
  const etqLarg = etiquette ? largeurLettres(etiquette, etiquettePx) + 2 * etqPad + 10 : 0;
  const etqHaut = 7 * etiquettePx + 2 * Math.round(etiquettePx * 2) + 10;
  const etqX = clamp(x - taille / 2 - bord / 2, SAFE.gauche, W - SAFE.droite - etqLarg);
  const etqY = etiquetteCote === 'haut' ? y - taille / 2 - etqHaut - 8 : y + taille / 2 + 8;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0, overflow: 'visible', opacity: opa }}>
        <g transform={`translate(${x} ${y}) rotate(${rot})`}>
          {flash > 0 ? <rect x={-h} y={-h} width={s} height={s} fill={couleur} opacity={flash} /> : null}
          {vide ? (
            <>
              <rect x={-h} y={-h} width={s} height={s} fill="none" stroke={COULEURS.encre} strokeWidth={bord + 2} strokeDasharray={`${tiret + 8} ${trou - 8}`} strokeDashoffset={-(f * 1.3) + 4} opacity={0.92} />
              <rect x={-h} y={-h} width={s} height={s} fill="none" stroke={couleur} strokeWidth={e + 2} strokeDasharray={`${tiret} ${trou}`} strokeDashoffset={-(f * 1.3)} />
            </>
          ) : (
            <>
              <rect x={-h} y={-h} width={s} height={s} fill="none" stroke={COULEURS.encre} strokeWidth={bord} opacity={0.92} />
              {coins.map((d, i) => (
                <path key={`o${i}`} d={d} fill="none" stroke={COULEURS.encre} strokeWidth={e * 2.4 + 8} strokeLinecap="square" strokeLinejoin="miter" />
              ))}
              <rect x={-h} y={-h} width={s} height={s} fill="none" stroke={couleur} strokeWidth={e} />
              {coins.map((d, i) => (
                <path key={`c${i}`} d={d} fill="none" stroke={couleur} strokeWidth={e * 2.4} strokeLinecap="square" strokeLinejoin="miter" />
              ))}
            </>
          )}
          {/* onde du verrouillage */}
          {verrouillage && tVerrou >= 0 && tVerrou < 9 ? <rect x={-h - tVerrou * 7} y={-h - tVerrou * 7} width={s + tVerrou * 14} height={s + tVerrou * 14} fill="none" stroke={couleur} strokeWidth={Math.max(1, 6 - tVerrou * 0.6)} opacity={0.8 * (1 - tVerrou / 9)} /> : null}
        </g>
      </svg>
      {etqPop > 0 && etiquette ? (
        <div style={{ position: 'absolute', left: etqX, top: etqY, opacity: eteint ? 0 : 1 - sortie, transform: `scale(${etqPop})`, transformOrigin: etiquetteCote === 'haut' ? '0% 100%' : '0% 0%' }}>
          <div style={{ background: COULEURS.encre, padding: 5, clipPath: coinsPixel(5) }}>
            <div style={{ background: couleur, padding: `${Math.round(etiquettePx * 2)}px ${etqPad}px`, clipPath: coinsPixel(3) }}>
              <Ligne texte={etiquette} trait={traitEncre(etiquettePx)} />
            </div>
          </div>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// 4) ÉTIQUETTE DOUBLE (S08 : « EN LABORATOIRE » / « EFFORT ÷ 2 » + « ENVIRON » / « SUR LE CHANTIER : PAS PROUVÉ »)
// ---------------------------------------------------------------------------------------------

export type EtiquetteDoubleProps = {
  f: number;
  /** l'onglet du surtitre claque (il reste tout le plan) */
  debut: number;
  /** la ligne principale s'inscrit sous l'onglet (ding) */
  ligneDebut: number;
  /** le complément s'ajoute au bout de la ligne principale ; absent = pas de complément */
  complementDebut?: number;
  /**
   * la seconde ligne (la réserve) s'ajoute dessous ; absent = pas de seconde ligne. Elle peut arriver AVANT la
   * ligne principale (la réserve d'abord) : la ligne principale s'intercale alors entre l'onglet et elle.
   */
  secondeDebut?: number;
  /** début de la sortie (8 images) ; absent = reste jusqu'à la coupe */
  fin?: number;
  /** coin HAUT-GAUCHE de l'étiquette (défaut ETIQUETTE_DOUBLE_POS : en haut à gauche, sous la pastille) */
  x?: number;
  y?: number;
  /** textes (défauts : TEXTES.S08) */
  surtitre?: string;
  ligne?: string;
  complement?: string;
  seconde?: string;
  /** pixel de lettre de la ligne principale (défaut 7 : capitales de 49 px) */
  px?: number;
};
/** (y = 210 : 16 px sous la pastille rangée ; l'étiquette complète occupe y 210-443, Mondo se tient dessous en S08) */
export const ETIQUETTE_DOUBLE_POS = { x: SAFE.gauche, y: 210 };

/** Encombrement (px écran) de l'étiquette double complète, pour cadrer le plan : { largeur, hauteur }. */
export function boiteEtiquetteDouble(p: Pick<EtiquetteDoubleProps, 'surtitre' | 'ligne' | 'complement' | 'seconde' | 'px'> = {}): { largeur: number; hauteur: number } {
  const g = geometrieDouble(p.surtitre ?? TEXTES.S08.surtitre, p.ligne ?? TEXTES.S08.ligne, p.complement ?? TEXTES.S08.complement, p.seconde ?? TEXTES.S08.seconde, p.px ?? 7, true);
  return { largeur: Math.max(g.lPleine, g.lSec) + 2 * g.padX + 10 + 7, hauteur: g.hautCorps + g.hLigne + g.hSec + 10 + 7 };
}

function geometrieDouble(surtitre: string, ligne: string, complement: string, seconde: string, px: number, avecComplement: boolean) {
  const pSur = Math.max(3, Math.round(((px * 4) / 7) * 2) / 2);
  const padX = Math.round(px * 3.6);
  const relief = traitPanneau(px, '').relief ?? 0;
  const lLigne = largeurLettres(ligne, px) + relief;
  const lComp = largeurLettres(` ${complement}`, px) + px; // l'espace + le mot, recollés à la ligne
  const lPleine = lLigne + (avecComplement ? lComp : 0);
  const pSec = pxQuiTient(seconde, Math.round(px * 0.7 * 2) / 2, lPleine + px);
  const lSec = largeurLettres(seconde, pSec) + (traitPanneau(pSec, '').relief ?? 0);
  const hLigne = margeHaute(px, ligne) + 7 * px + relief + Math.round(px * 2.8);
  const hSec = margeHaute(pSec, seconde) + 7 * pSec + (traitPanneau(pSec, '').relief ?? 0) + Math.round(pSec * 3);
  // hauteur de l'onglet (bandeau + bord), moins le chevauchement de 5 px avec le corps
  const hautCorps = Math.round(pSur * (aUnAccent(surtitre) ? 4.2 : 2.6)) + 7 * pSur + Math.round(pSur * 2.6) + 10 - 5;
  return { pSur, padX, lLigne, lComp, lPleine, pSec, lSec, hLigne, hSec, hautCorps };
}

export const EtiquetteDouble: React.FC<EtiquetteDoubleProps> = ({
  f,
  debut,
  ligneDebut,
  complementDebut,
  secondeDebut,
  fin,
  x = ETIQUETTE_DOUBLE_POS.x,
  y = ETIQUETTE_DOUBLE_POS.y,
  surtitre = TEXTES.S08.surtitre,
  ligne = TEXTES.S08.ligne,
  complement = TEXTES.S08.complement,
  seconde = TEXTES.S08.seconde,
  px = 7,
}) => {
  if (f < debut) return null;
  if (fin !== undefined && f >= fin + 8) return null;
  const { pSur, padX, lLigne, lComp, pSec, lSec, hLigne, hSec, hautCorps } = geometrieDouble(surtitre, ligne, complement, seconde, px, complementDebut !== undefined);
  // 1) onglet : coup de tampon
  const impSur = debut + 3;
  const approche = kf(f, [[debut, 1.9], [impSur, 1, E.in]]);
  const ecrSur = f >= impSur ? wobbleCos(f, impSur, 0.18, 3.2, 7) : 0;
  const opa = kf(f, [[debut, 0], [debut + 2, 1, E.linear]]);
  // 2) ligne principale : elle se déroule sous l'onglet
  const aLigne = f >= ligneDebut;
  const deroule = aLigne ? kf(f, [[ligneDebut, 0], [ligneDebut + 5, 1, E.outBack]]) : 0;
  const ecrLigne = aLigne ? wobbleCos(f, ligneDebut + 4, 0.14, 3.2, 7) : 0;
  // éclair du « ding » : 4 images seulement, et léger (au-delà le jaune de la ligne se noyait dans le voile clair)
  const ding = aLigne && f >= ligneDebut + 3 ? Math.max(0, 1 - (f - ligneDebut - 3) / 4) : 0;
  // 3) complément : la ligne s'allonge
  const aComp = complementDebut !== undefined && f >= complementDebut;
  const ouvre = aComp ? kf(f, [[complementDebut as number, 0], [(complementDebut as number) + 4, 1, E.out]]) : 0;
  const sautComp = aComp ? wobbleCos(f, (complementDebut as number) + 3, 0.2, 3.2, 7) : 0;
  // 4) seconde ligne (la réserve) : une bande glisse sous la ligne principale
  const aSec = secondeDebut !== undefined && f >= secondeDebut;
  const glisse = aSec ? kf(f, [[secondeDebut as number, 0], [(secondeDebut as number) + 5, 1, E.outBack]]) : 0;
  const sautSec = aSec ? wobbleCos(f, (secondeDebut as number) + 4, 0.16, 3.2, 7) : 0;
  const aCorps = aLigne || aSec;
  // largeur du corps : celle de ce qui est écrit, pas plus (il s'élargit quand le complément ou la réserve arrivent)
  const elargit = aSec ? kf(f, [[secondeDebut as number, 0], [(secondeDebut as number) + 4, 1, E.out]]) : 0;
  const largeurCorps = 2 * padX + Math.max(lLigne + ouvre * lComp, elargit * lSec);
  const sortie = fin !== undefined ? kf(f, [[fin, 1], [fin + 2, 1.06, E.out], [fin + 8, 0, E.in]]) : 1;
  const flotte = noise('etqDouble', f / 20) * 2.5;
  // « LIBELLÉ : VERDICT » : le verdict de la seconde ligne est en couleur de réserve
  const deuxPoints = seconde.indexOf(' : ');
  const secA = deuxPoints >= 0 ? seconde.slice(0, deuxPoints + 2) : seconde;
  const secB = deuxPoints >= 0 ? seconde.slice(deuxPoints + 2) : '';
  const traitSec = (c: string) => traitPanneau(pSec, c);
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', left: x, top: y + flotte, opacity: opa, transform: `scale(${sortie})`, transformOrigin: '0% 0%' }}>
        {/* corps : ligne principale + seconde ligne (sous l'onglet, qui reste devant) */}
        {aCorps ? (
          <div style={{ position: 'absolute', left: 0, top: hautCorps, transform: `scale(${1 + ecrLigne * 0.4}, ${1 - ecrLigne})`, transformOrigin: '0% 0%' }}>
            <div style={{ position: 'absolute', inset: 0, transform: 'translate(7px, 7px)', background: 'rgba(20,12,6,0.5)', clipPath: coinsPixel(6) }} />
            <div style={{ position: 'relative', background: COULEURS.encre, padding: 5, clipPath: coinsPixel(6) }}>
              <div style={{ clipPath: coinsPixel(4), width: largeurCorps, overflow: 'hidden' }}>
                <div style={{ height: Math.max(0, deroule) * hLigne, overflow: 'hidden' }}>
                  <div
                    style={{
                      position: 'relative',
                      height: hLigne,
                      boxSizing: 'border-box',
                      background: COULEURS.panneau,
                      boxShadow: 'inset 0 5px 0 rgba(255,255,255,0.14), inset 0 -6px 0 rgba(0,0,0,0.35)',
                      padding: `${margeHaute(px, ligne)}px ${padX}px 0`,
                      display: 'flex',
                      alignItems: 'flex-start',
                    }}
                  >
                    <Lettres texte={ligne} {...traitPanneau(px, COULEURS.jaune)} />
                    {complementDebut !== undefined ? (
                      <div style={{ width: ouvre * lComp, overflow: 'hidden', flexShrink: 0 }}>
                        <div style={{ width: lComp, paddingLeft: px - (traitPanneau(px, '').relief ?? 0), boxSizing: 'border-box', transform: `scale(${1 + sautComp * 0.5}, ${1 - sautComp})`, transformOrigin: '50% 100%' }}>
                          <Lettres texte={` ${complement}`} {...traitPanneau(px, COULEURS.blanc)} />
                        </div>
                      </div>
                    ) : null}
                    {ding > 0 ? <div style={{ position: 'absolute', inset: 0, background: '#FFF4C8', opacity: 0.45 * ding }} /> : null}
                  </div>
                </div>
                {secondeDebut !== undefined ? (
                  <div style={{ height: Math.max(0, glisse) * hSec, overflow: 'hidden' }}>
                    <div
                      style={{
                        height: hSec,
                        boxSizing: 'border-box',
                        background: TEINTES.bandeReserve,
                        boxShadow: `inset 0 4px 0 ${COULEURS.encre}, inset 0 -6px 0 rgba(0,0,0,0.35)`,
                        padding: `${margeHaute(pSec, seconde)}px ${padX}px 0`,
                        display: 'flex',
                        alignItems: 'flex-start',
                        transform: `scale(${1 + sautSec * 0.3}, ${1 - sautSec})`,
                        transformOrigin: '0% 0%',
                      }}
                    >
                      <Lettres texte={secA} {...traitSec(COULEURS.blanc)} />
                      {secB ? <Lettres texte={secB} {...traitSec(TEINTES.reserve)} style={{ marginLeft: pSec - (traitSec('').relief ?? 0) }} /> : null}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}
        {/* onglet du surtitre : encre sur crème */}
        <div style={{ position: 'relative', display: 'inline-block', transform: `rotate(${f >= impSur ? wobble(f, impSur, 3, 2.4, 6) : -5}deg) scale(${approche * (1 + ecrSur * 0.5)}, ${approche * (1 - ecrSur)})`, transformOrigin: '0% 100%' }}>
          <div style={{ position: 'absolute', inset: 0, transform: 'translate(6px, 6px)', background: 'rgba(20,12,6,0.45)', clipPath: coinsPixel(5) }} />
          <div style={{ position: 'relative', background: COULEURS.encre, padding: 5, clipPath: coinsPixel(5) }}>
            <div style={{ clipPath: coinsPixel(3) }}>
              <Bandeau texte={surtitre} px={pSur} padX={Math.round(pSur * 4)} />
            </div>
          </div>
        </div>
      </div>
      {aLigne ? <Eclats x={x + lLigne + 2 * padX} y={y + hautCorps + hLigne / 2} t={f - ligneDebut - 3} n={8} rayon={150} graine={51} /> : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// 5) TAMPON À TEXTE (S05 : « IL Y A PLUS DE » / « 4 500 ANS » : une DATE, rien d'autre)
// ---------------------------------------------------------------------------------------------

export type TamponTexteProps = {
  f: number;
  /** début de la chute ; l'impact (son « bloc posé ») a lieu à debut + TAMPON_CHUTE */
  debut: number;
  /** début de la sortie (8 images) ; absent = reste */
  fin?: number;
  /** centre de la planche (défaut TAMPON_TEXTE_POS : en haut, centré dans la zone utile) */
  x?: number;
  y?: number;
  /** [petite ligne, grande ligne] (défaut TEXTES.S05.lignes) */
  lignes?: readonly [string, string];
  /** pixel de lettre de la grande ligne (défaut 11 : capitales de 77 px) ; la petite fait la moitié */
  px?: number;
};
export const TAMPON_TEXTE_POS = { x: CX_UTILE, y: SAFE.haut + 215 };

export const TamponTexte: React.FC<TamponTexteProps> = ({ f, debut, fin, x = TAMPON_TEXTE_POS.x, y = TAMPON_TEXTE_POS.y, lignes = TEXTES.S05.lignes, px = 11 }) => {
  if (f < debut) return null;
  if (fin !== undefined && f >= fin + 8) return null;
  const imp = debut + TAMPON_CHUTE;
  // (tour 1) il ne tombe plus du haut de l'écran à travers la pastille et le filigrane : il se PLAQUE sur place, comme un
  // coup de tampon (il arrive grand et transparent, se cale à sa taille à l'impact)
  const chute = 0;
  const plaque = kf(f, [[debut, 2.3], [imp, 1, E.inQuad]]);
  const opaPlaque = kf(f, [[debut, 0], [debut + 2, 1, E.linear]]);
  const ecr = f >= imp ? wobbleCos(f, imp, 0.3, 2.8, 6.5) : -0.12;
  const rot = f >= imp ? -3 + wobble(f, imp, 6, 2.2, 5) : -12 + 9 * clamp01((f - debut) / TAMPON_CHUTE);
  const sortie = fin !== undefined ? kf(f, [[fin, 0], [fin + 3, -30, E.out], [fin + 8, 700, E.in]]) : 0;
  const echSortie = fin !== undefined ? kf(f, [[fin, 1], [fin + 3, 1.08, E.out], [fin + 8, 0.6, E.in]]) : 1;
  const flotte = f >= imp + 10 ? noise('tamponTexte', f / 18) * 4 : 0;
  const pPetit = Math.max(3, Math.round(px * 0.5 * 2) / 2);
  const grand: Trait = { px, couleur: COULEURS.jaune, contour: Math.round(px * 0.5), couleurContour: COULEURS.encre, relief: Math.round(px * 0.6), couleurRelief: '#3B2410' };
  const petit: Trait = { px: pPetit, couleur: TEINTES.creme, contour: 0, relief: Math.max(2, Math.round(pPetit * 0.6)), couleurRelief: '#3B2410' };
  const demi = (Math.max(largeurLettres(lignes[1], px), largeurLettres(lignes[0], pPetit)) + 2 * 34 + 14) / 2;
  const hPlanche = 7 * pPetit + 7 * px + px * 5;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) scale(${plaque})`, opacity: opaPlaque }}>
      <div
        style={{
          position: 'relative',
          transform: `translateY(${chute - sortie + flotte}px) rotate(${rot}deg) scale(${echSortie * (1 + ecr * 0.6)}, ${echSortie * (1 - ecr)})`,
          transformOrigin: '50% 100%',
        }}
      >
        <div style={{ position: 'absolute', inset: 0, transform: 'translate(9px, 9px)', background: 'rgba(20,12,6,0.45)', clipPath: coinsPixel(8) }} />
        <div style={{ position: 'relative', background: COULEURS.encre, padding: 7, clipPath: coinsPixel(8) }}>
          <div
            style={{
              position: 'relative',
              background: '#8A5A2B',
              boxShadow: 'inset 0 9px 0 #B07A41, inset 9px 0 0 #9C6834, inset 0 -11px 0 #5C3A1B, inset -9px 0 0 #6E4622',
              padding: `${Math.round(px * 2.4)}px 34px ${Math.round(px * 2.2)}px`,
              clipPath: coinsPixel(5),
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: Math.round(px * 1.5),
            }}
          >
            {/* grain du bois en pixels (déterministe) */}
            {Array.from({ length: 26 }, (_, i) => (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  left: `${Math.floor(h01(i, 7) * 92)}%`,
                  top: `${10 + Math.floor(h01(i, 9) * 80)}%`,
                  width: 9 * (1 + Math.floor(h01(i, 11) * 4)),
                  height: 9,
                  background: h01(i, 13) > 0.5 ? 'rgba(60,34,14,0.35)' : 'rgba(255,220,160,0.14)',
                }}
              />
            ))}
            <Ligne texte={lignes[0]} trait={petit} style={{ position: 'relative' }} />
            <Ligne texte={lignes[1]} trait={grand} style={{ position: 'relative' }} />
          </div>
        </div>
      </div>
      </div>
      {f >= imp ? <Eclats x={x - demi} y={y + hPlanche / 2} t={f - imp} n={6} rayon={110} vers="haut" couleurs={['#B07A41', '#E9D3A6']} graine={5} /> : null}
      {f >= imp ? <Eclats x={x + demi} y={y + hPlanche / 2} t={f - imp} n={6} rayon={110} vers="haut" couleurs={['#B07A41', '#E9D3A6']} graine={6} /> : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// 6) COMPTEUR D'ANS (S03 : 0 → 20, surtitre « SELON LA TRADITION », claque « 20 ANS »)
// ---------------------------------------------------------------------------------------------

export type CompteurAnsProps = {
  f: number;
  /** le compteur apparaît (pop) à la valeur `de` */
  debut: number;
  /** début du défilement (défaut debut + 6) ; ignoré si `valeur` est fourni */
  roule?: number;
  /** il atteint `a` et CLAQUE (flash, « ding ») */
  fin: number;
  de?: number;
  a?: number;
  /**
   * valeur continue imposée par le chapitre (ex. l'année qui correspond à la hauteur de la pyramide à l'image f) ;
   * absent = loi de la vidéo 1 (chaque année tient puis roule). À partir de `fin`, le compteur affiche `a`.
   */
  valeur?: number;
  /** surtitre (défaut TEXTES.S03.surtitre) et image où il apparaît (défaut `debut` ; sa place est réservée avant) */
  surtitre?: string;
  surtitreDebut?: number;
  /** unité écrite après le nombre (défaut « ANS ») */
  unite?: string;
  /** début de la sortie (8 images) ; absent = reste */
  sortie?: number;
  /** centre du panneau (défaut COMPTEUR_ANS_POS) */
  x?: number;
  y?: number;
  /** pixel de lettre des chiffres (défaut 12 : chiffres de 84 px de haut) */
  px?: number;
};
export const COMPTEUR_ANS_POS = { x: CX_UTILE, y: SAFE.haut + 250 };

export const CompteurAns: React.FC<CompteurAnsProps> = ({
  f,
  debut,
  roule = debut + 6,
  fin,
  de = TEXTES.S03.de,
  a = TEXTES.S03.a,
  valeur,
  surtitre = TEXTES.S03.surtitre,
  surtitreDebut = debut,
  unite = TEXTES.S03.unite,
  sortie,
  x = COMPTEUR_ANS_POS.x,
  y = COMPTEUR_ANS_POS.y,
  px = 12,
}) => {
  if (f < debut) return null;
  if (sortie !== undefined && f >= sortie + 8) return null;
  const fini = f >= fin;
  const v = fini ? a : clamp(valeur ?? valeurCompteur(f, de, a, roule, fin), Math.min(de, a), Math.max(de, a));
  const n = Math.floor(v + 1e-6);
  const fr = v - n;
  const pop = kf(f, [[debut, 0], [debut + 6, 1, E.outBack]]);
  const tic = Math.sin(Math.PI * fr);
  const flash = fini ? wobbleCos(f, fin, 0.24, 3, 6) : 0;
  const echS = sortie !== undefined ? kf(f, [[sortie, 1], [sortie + 2, 1.08, E.out], [sortie + 8, 0, E.in]]) : 1;
  const nb = String(Math.max(Math.abs(de), Math.abs(a))).length;
  const couleur = fini ? COULEURS.jaune : COULEURS.blanc;
  const trait = traitPanneau(px, couleur);
  const pUnite = Math.round(px * 0.75 * 2) / 2;
  // roulement « compteur kilométrique » ; les zéros de tête ne sont pas écrits (case vide)
  const chiffres = Array.from({ length: nb }, (_, i) => {
    const k = nb - 1 - i;
    const p = Math.pow(10, k);
    const glisse = Math.max(0, (v % p) - (p - 1));
    const ecrit = (val: number) => (k > 0 && Math.floor(val / p) === 0 ? '' : String(Math.floor(val / p) % 10));
    return { haut: ecrit(n), bas: ecrit(n + 1), glisse };
  });
  const span = Math.abs(a - de);
  const aSur = f >= surtitreDebut;
  const popSur = aSur && surtitreDebut > debut ? kf(f, [[surtitreDebut, 0.6], [surtitreDebut + 5, 1, E.outBack]]) : 1;
  const pSur = Math.max(3, Math.round(px / 3));
  const sautUnite = fini ? wobbleCos(f, fin + 2, 0.2, 3.2, 7) : 0;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div
        style={{
          position: 'absolute',
          left: x,
          top: y,
          transform: `translate(-50%, -50%) translateY(${noise('ans', f / 18) * 3}px) rotate(${noise('ansR', f / 26) * 0.7}deg) scale(${pop * echS * (1 + 0.04 * tic + flash * 0.6)}, ${pop * echS * (1 + 0.04 * tic - flash)})`,
          transformOrigin: '50% 60%',
        }}
      >
        <div style={{ position: 'absolute', inset: 0, transform: 'translate(8px, 8px)', background: 'rgba(20,12,6,0.45)', clipPath: coinsPixel(8) }} />
        <div style={{ position: 'relative', background: COULEURS.encre, padding: 6, clipPath: coinsPixel(8) }}>
          <div style={{ clipPath: coinsPixel(5), background: COULEURS.panneau }}>
            {/* bandeau du surtitre : sa place est réservée dès le début (le panneau ne change pas de taille) */}
            <div style={{ opacity: aSur ? 1 : 0, transform: `scale(${popSur})`, transformOrigin: '50% 100%' }}>
              <Bandeau texte={surtitre} px={pSur} padX={Math.round(pSur * 6)} />
            </div>
            <div
              style={{
                background: fini ? COULEURS.panneauChaud : COULEURS.panneau,
                boxShadow: 'inset 0 -8px 0 rgba(0,0,0,0.35)',
                padding: `${Math.round(px * 1.4)}px 30px ${Math.round(px * 1.6)}px`,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: Math.round(px * 1.2),
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: Math.round(px * 2) }}>
                <div style={{ display: 'flex', gap: 6 }}>
                  {chiffres.map((c, i) => (
                    <CaseChiffre key={i} haut={c.haut} bas={c.bas} glisse={c.glisse} trait={trait} fond />
                  ))}
                </div>
                <div style={{ transform: `scale(${1 + sautUnite * 0.5}, ${1 - sautUnite})`, transformOrigin: '50% 100%', marginBottom: px }}>
                  <Lettres texte={unite} {...traitPanneau(pUnite, couleur)} />
                </div>
              </div>
              {/* réglette : un tic par an, ceux passés s'allument ; un grand tic tous les 5 ans */}
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 7, height: 32 }}>
                {Array.from({ length: span + 1 }, (_, i) => {
                  const an = Math.min(de, a) + i;
                  const passe = v >= an - 0.02;
                  const actif = n === an || (fini && i === span);
                  const grandTic = i % 5 === 0;
                  const saut = actif ? 1 + 0.5 * (fini ? Math.max(0, flash * 3) : 1 - fr) : 1;
                  return <div key={i} style={{ width: 11, height: Math.min(32, (grandTic ? 26 : 16) * saut), background: passe ? COULEURS.jaune : 'rgba(233,252,255,0.3)', boxShadow: `3px 3px 0 ${COULEURS.encre}` }} />;
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
      {fini ? <Eclats x={x} y={y + 20} t={f - fin} n={12} rayon={330} graine={9} /> : null}
      {fini && f - fin < 8 ? <AbsoluteFill style={{ background: '#FFF4C8', opacity: 0.22 * Math.exp(-(f - fin) / 2.2) }} /> : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// 7) LIGNE POINTILLÉE SANS CHIFFRE (S07 : du bord de la carrière au pied de la pyramide)
// ---------------------------------------------------------------------------------------------

export type LignePointilleeProps = {
  f: number;
  /** tracé en pixels écran, du départ à l'arrivée (≥ 2 points projetés par le chapitre) */
  points: PointEcran[];
  /** début du tracé */
  debut: number;
  /** le tracé atteint le bout (flash, « ding ») */
  fin: number;
  /** image où tout a disparu (fondu de 5 images avant) ; absent = reste */
  sortie?: number;
  /** écart entre deux pavés du pointillé, px (défaut 30) */
  pas?: number;
  couleur?: string;
};

export const LignePointillee: React.FC<LignePointilleeProps> = ({ f, points, debut, fin, sortie, pas = 30, couleur = COULEURS.blanc }) => {
  if (f < debut - 2 || points.length < 2) return null;
  if (sortie !== undefined && f >= sortie) return null;
  const cumul = [0];
  for (let i = 1; i < points.length; i++) cumul.push(cumul[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  const total = cumul[cumul.length - 1] || 1;
  const a = (d: number): PointEcran => {
    const dd = clamp(d, 0, total);
    let i = 1;
    while (i < points.length - 1 && cumul[i] < dd) i++;
    const u = (dd - cumul[i - 1]) / (cumul[i] - cumul[i - 1] || 1);
    return { x: points[i - 1].x + (points[i].x - points[i - 1].x) * u, y: points[i - 1].y + (points[i].y - points[i - 1].y) * u };
  };
  const p = 1 - Math.pow(1 - clamp01((f - debut) / Math.max(1, fin - debut)), 3);
  const n = Math.max(2, Math.round(total / pas));
  const fini = f >= fin;
  const tf = f - fin;
  const opa = sortie !== undefined ? kf(f, [[sortie - 5, 1], [sortie, 0, E.in]]) : 1;
  const A = points[0];
  const B = points[points.length - 1];
  const popA = kf(f, [[debut - 2, 0], [debut + 3, 1, E.outBack]]);
  const popB = fini ? kf(f, [[fin, 0], [fin + 4, 1, E.outBack]]) : 0;
  const tete = a(p * total);
  // une lueur parcourt le pointillé après l'arrivée (la ligne reste vivante)
  const onde = fini ? ((tf * 0.045) % 1.4) - 0.2 : -1;
  const borne = (q: PointEcran, s: number, plein: boolean) => (
    <g transform={`translate(${q.x} ${q.y}) scale(${s})`}>
      <rect x={-19} y={-19} width={38} height={38} fill={COULEURS.encre} />
      <rect x={-13} y={-13} width={26} height={26} fill={plein ? COULEURS.jaune : couleur} />
      <rect x={-13} y={-13} width={26} height={7} fill="rgba(255,255,255,0.6)" />
    </g>
  );
  return (
    <AbsoluteFill style={{ opacity: opa, pointerEvents: 'none' }}>
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        {Array.from({ length: n - 1 }, (_, i) => {
          const u = (i + 1) / n;
          if (u > p) return null;
          const q = a(u * total);
          const neuf = clamp01((p - u) * n * 0.6); // le pavé qui vient d'apparaître grossit
          const lueur = fini ? Math.max(0, 1 - Math.abs(u - onde) * 9) : 0;
          const c = 13 * (0.5 + 0.5 * neuf) * (1 + 0.5 * lueur);
          return (
            <g key={i}>
              <rect x={q.x - c / 2 - 4} y={q.y - c / 2 - 4} width={c + 8} height={c + 8} fill={COULEURS.encre} />
              <rect x={q.x - c / 2} y={q.y - c / 2} width={c} height={c} fill={fini ? COULEURS.jaune : couleur} />
            </g>
          );
        })}
        {!fini && p > 0 ? (
          <g>
            <rect x={tete.x - 13} y={tete.y - 13} width={26} height={26} fill={COULEURS.encre} />
            <rect x={tete.x - 8} y={tete.y - 8} width={16} height={16} fill={couleur} />
          </g>
        ) : null}
        {popA > 0 ? borne(A, popA, fini) : null}
        {popB > 0 ? borne(B, popB, true) : null}
        {fini && tf < 12 ? (
          <rect x={B.x - (14 + tf * 9)} y={B.y - (14 + tf * 9)} width={2 * (14 + tf * 9)} height={2 * (14 + tf * 9)} fill="none" stroke={COULEURS.jaune} strokeWidth={Math.max(1, 8 - tf * 0.6)} opacity={1 - tf / 12} transform={`rotate(45 ${B.x} ${B.y})`} />
        ) : null}
      </svg>
      {fini ? <Eclats x={B.x} y={B.y} t={tf} n={8} rayon={130} graine={3} /> : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// 8) ÉTIQUETTE POSÉE (S06 « 2 À 3 TONNES », S07 « JUSTE À CÔTÉ », S09 « QUELQUES MILLIERS / À 20 000 HOMMES »)
// ---------------------------------------------------------------------------------------------

export type EtiquettePoseeProps = {
  f: number;
  /** point d'appui en pixels écran : le milieu du BAS du panneau s'y pose (ex. le dessus du bloc, projeté) */
  x: number;
  y: number;
  /** début de la chute ; l'impact (choc sourd) a lieu à debut + ETIQUETTE_CHUTE */
  debut: number;
  /** début de la sortie (8 images) ; absent = reste */
  fin?: number;
  /** une ligne, ou plusieurs (une par rang) */
  lignes: string | readonly string[];
  /** petite ligne au-dessus (bandeau crème) */
  surtitre?: string;
  /** pixel de lettre (défaut 7 : capitales de 49 px), réduit si un rang dépasse `largeurMax` (défaut 760 px écran) */
  px?: number;
  largeurMax?: number;
  /** couleur du texte (défaut jaune) */
  couleur?: string;
  /** false = pas de poussière à l'impact (étiquette qui ne se pose sur rien) ; défaut true */
  poussiere?: boolean;
  /**
   * true (défaut) = le panneau est ramené dans la zone utile s'il en sort (x 56-940, haut ≥ 205 : sous la ligne de la
   * pastille et du filigrane) : un bloc suivi par `project` peut frôler un bord sans couper le texte. false = (x, y) tels quels.
   */
  borne?: boolean;
};
/** Images entre `debut` et l'impact de l'étiquette posée. */
export const ETIQUETTE_CHUTE = 5;
/** Une étiquette posée bornée ne monte jamais plus haut que ce y (px) : la ligne de la pastille et du filigrane reste libre. */
export const ETIQUETTE_HAUT_MIN = 205;

/** Encombrement (px écran) d'une étiquette posée : { largeur, hauteur } (elle occupe y − hauteur → y, centrée sur x). */
export function boiteEtiquettePosee(p: Pick<EtiquettePoseeProps, 'lignes' | 'surtitre' | 'px' | 'largeurMax'>): { largeur: number; hauteur: number } {
  const g = geometriePosee(p.lignes, p.surtitre, p.px ?? 7, p.largeurMax ?? 760);
  return { largeur: g.largeur, hauteur: g.hauteur };
}
function geometriePosee(lignes: string | readonly string[], surtitre: string | undefined, px: number, largeurMax: number) {
  const rangs = typeof lignes === 'string' ? [lignes] : [...lignes];
  const p = Math.min(...rangs.map((r) => pxQuiTient(r, px, largeurMax)));
  const pSur = Math.max(3, Math.round(((p * 4) / 7) * 2) / 2);
  const padX = Math.round(p * 3.6);
  const relief = traitPanneau(p, '').relief ?? 0;
  const hSur = surtitre ? Math.round(pSur * (aUnAccent(surtitre) ? 4.2 : 2.6)) + 7 * pSur + Math.round(pSur * 2.6) : 0;
  const hCorps = margeHaute(p, rangs[0]) + rangs.length * (7 * p + relief) + rangs.slice(1).reduce((s, r) => s + ecartRangs(p, r), 0) + Math.round(p * 3);
  const largeur = Math.max(...rangs.map((r) => largeurLettres(r, p) + relief), surtitre ? largeurLettres(surtitre, pSur) : 0) + 2 * padX + 10;
  return { rangs, p, pSur, padX, largeur, hauteur: hSur + hCorps + 10 };
}

export const EtiquettePosee: React.FC<EtiquettePoseeProps> = ({ f, x: xDemande, y: yDemande, debut, fin, lignes, surtitre, px = 7, largeurMax = 760, couleur = COULEURS.jaune, poussiere = true, borne = true }) => {
  if (f < debut) return null;
  if (fin !== undefined && f >= fin + 8) return null;
  const { rangs, p, pSur, padX, largeur, hauteur } = geometriePosee(lignes, surtitre, px, largeurMax);
  const zone = W - SAFE.droite - SAFE.gauche;
  const x = borne && largeur <= zone ? clamp(xDemande, SAFE.gauche + largeur / 2, W - SAFE.droite - largeur / 2) : xDemande;
  const y = borne ? Math.max(yDemande, ETIQUETTE_HAUT_MIN + hauteur) : yDemande;
  const imp = debut + ETIQUETTE_CHUTE;
  const chute = kf(f, [[debut, -360], [imp, 0, E.inQuad]]);
  const ecr = f >= imp ? wobbleCos(f, imp, 0.26, 2.8, 6.5) : -0.14;
  const rot = f >= imp ? wobble(f, imp, 5, 2.2, 5.5) : -6 + 6 * clamp01((f - debut) / ETIQUETTE_CHUTE);
  const opa = kf(f, [[debut, 0], [debut + 2, 1, E.linear]]);
  const sortie = fin !== undefined ? kf(f, [[fin, 1], [fin + 2, 1.08, E.out], [fin + 8, 0, E.in]]) : 1;
  const demi = largeur / 2 + 4;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div
        style={{
          position: 'absolute',
          left: x,
          top: y,
          opacity: opa,
          transform: `translate(-50%, -100%) translateY(${chute}px) rotate(${rot}deg) scale(${sortie * (1 + ecr * 0.6)}, ${sortie * (1 - ecr)})`,
          transformOrigin: '50% 100%',
        }}
      >
        <div style={{ position: 'absolute', inset: 0, transform: 'translate(7px, 7px)', background: 'rgba(20,12,6,0.5)', clipPath: coinsPixel(6) }} />
        <div style={{ position: 'relative', background: COULEURS.encre, padding: 5, clipPath: coinsPixel(6) }}>
          <div style={{ clipPath: coinsPixel(4) }}>
            {surtitre ? <Bandeau texte={surtitre} px={pSur} padX={padX} /> : null}
            <div
              style={{
                background: COULEURS.panneau,
                boxShadow: 'inset 0 -6px 0 rgba(0,0,0,0.35)',
                padding: `${margeHaute(p, rangs[0])}px ${padX}px ${Math.round(p * 3)}px`,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
              }}
            >
              {rangs.map((r, i) => (
                <Ligne key={i} texte={r} trait={traitPanneau(p, couleur)} style={i === 0 ? undefined : { marginTop: ecartRangs(p, r) }} />
              ))}
            </div>
          </div>
        </div>
      </div>
      {poussiere && f >= imp ? <Eclats x={x - demi} y={y} t={f - imp} n={6} rayon={120} vers="haut" couleurs={[TEINTES.pierre, TEINTES.pierreClair]} graine={61} /> : null}
      {poussiere && f >= imp ? <Eclats x={x + demi} y={y} t={f - imp} n={6} rayon={120} vers="haut" couleurs={[TEINTES.pierre, TEINTES.pierreClair]} graine={62} /> : null}
    </AbsoluteFill>
  );
};

/** Rappel de la bande réservée aux sous-titres (aucun calque de ce fichier ne s'y pose par défaut). */
export const BANDE = BANDE_SOUS_TITRES;
/** (trait des textes posés sur l'image, réexporté pour les chapitres qui écrivent un texte libre) */
export const traitTexteImage = traitImage;
