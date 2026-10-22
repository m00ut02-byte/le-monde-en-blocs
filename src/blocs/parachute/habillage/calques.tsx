import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, kf, noise, wobble, wobbleCos } from '../../../anim/motion';
import { COULEURS, CX_UTILE, SAFE, coinsPixel } from '../../barrage/habillage/ui';
import type { PointEcran } from '../../barrage/habillage/ui';
import { Lettres, aUnAccent, h01, largeurLettres, pxQuiTient, traitEncre, traitPanneau } from './texte';
import type { Trait } from './texte';

// Calques 2D que les CHAPITRES de la vidéo « castors parachutés » posent eux-mêmes, après leur <Stage> :
//   EtiquetteSurtitre (étiquette + surtitre, avec ou sans pointe), TamponEncre / TamponAnnee / TamponSurplus,
//   CompteurCastors, CompteurEssais, Fleche / Fleches.
// Tout est une fonction pure de f (image GLOBALE), positions en px écran (1080 × 1920), aucun import de timing :
// le chapitre donne les images (motDe, SHOTS) et les points (project du kit). Textes écrits avec ./texte.tsx.

const W = 1080;
const H = 1920;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const clamp01 = (v: number) => clamp(v, 0, 1);
const CREME = '#FFF1C9';

// ---------------------------------------------------------------------------------------------
// Briques communes
// ---------------------------------------------------------------------------------------------

/** Éclats de pixels autour d'un point (impact) : t = images depuis l'impact. */
const Eclats: React.FC<{ x: number; y: number; t: number; n?: number; rayon?: number; couleurs?: string[]; vers?: 'haut' | 'tout'; graine?: number; duree?: number }> = ({ x, y, t, n = 10, rayon = 150, couleurs = [COULEURS.jaune, COULEURS.blanc], vers = 'tout', graine = 1, duree = 16 }) => {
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

const Ligne: React.FC<{ texte: string; trait: Trait; style?: React.CSSProperties }> = ({ texte, trait, style }) => (
  <div style={{ display: 'flex', justifyContent: 'center', ...style }}>
    <Lettres texte={texte} {...trait} />
  </div>
);
/** Bandeau clair du surtitre (encre sur crème : le meilleur contraste à petite taille). */
const Bandeau: React.FC<{ texte: string; px: number; padX: number; fond?: string }> = ({ texte, px, padX, fond = CREME }) => (
  <div style={{ background: fond, boxShadow: 'inset 0 4px 0 #FFFFFF, inset 0 -5px 0 #D9C48E', padding: `${Math.round(px * (aUnAccent(texte) ? 4.2 : 2.6))}px ${padX}px ${Math.round(px * 2.6)}px` }}>
    <Ligne texte={texte} trait={traitEncre(px)} />
  </div>
);
const ecartRangs = (px: number, dessous: string) => Math.round(px * (aUnAccent(dessous) ? 4.6 : 2.8));
const margeHaute = (px: number, texte: string) => Math.round(px * (aUnAccent(texte) ? 4.6 : 3));

/** Dessin en pixels : rangs de caractères, une couleur par caractère ('.' = vide). */
const Pixels: React.FC<{ rangs: string[]; px: number; couleurs: Record<string, string> }> = ({ rangs, px, couleurs }) => (
  <div style={{ position: 'relative', width: rangs[0].length * px, height: rangs.length * px, flexShrink: 0 }}>
    {rangs.flatMap((rang, y) => [...rang].map((v, x) => (v === '.' ? null : <div key={`${x}-${y}`} style={{ position: 'absolute', left: x * px, top: y * px, width: px + 0.3, height: px + 0.3, background: couleurs[v] }} />)))}
  </div>
);

// ---------------------------------------------------------------------------------------------
// 1) ÉTIQUETTE AVEC SURTITRE (« McCALL, IDAHO », « AUCUNE ROUTE », « S'OUVRE À / L'ATTERRISSAGE », « GERONIMO »,
//    « 75 SUR 76 » surtitre « ARRIVÉS VIVANTS »)
// ---------------------------------------------------------------------------------------------

export type EtiquetteSurtitreProps = {
  f: number;
  /** point d'appui, px écran : le milieu du BAS de l'étiquette (le bout de la pointe si `pointe`) s'y pose ; peut bouger à chaque image */
  x: number;
  y: number;
  /** début de l'entrée ; l'impact (son) a lieu à debut + ETIQUETTE_IMPACT */
  debut: number;
  /** début de la sortie (8 images) ; absent = reste jusqu'à la coupe */
  fin?: number;
  /** une ligne, ou plusieurs (une par rang) */
  lignes: string | readonly string[];
  /** petite ligne au-dessus (bandeau crème, encre) */
  surtitre?: string;
  /** pixel de lettre (défaut 7 : capitales de 49 px), réduit si un rang dépasse `largeurMax` (défaut 760) */
  px?: number;
  largeurMax?: number;
  /** couleur du texte (défaut jaune) */
  couleur?: string;
  /** 'chute' (défaut) : tombe et se pose ; 'pop' : jaillit du point d'appui (étiquette accrochée à un personnage) */
  entree?: 'chute' | 'pop';
  /** true = petite pointe sous le panneau, qui reste sur (x, y) même si le panneau est ramené dans la zone utile */
  pointe?: boolean;
  /** poussière à l'impact (défaut : true pour 'chute' sans pointe) */
  poussiere?: boolean;
  /** true (défaut) = panneau ramené dans la zone utile (x 56-940, haut ≥ 205) */
  borne?: boolean;
};
/** Images entre `debut` et l'impact de l'étiquette. */
export const ETIQUETTE_IMPACT = 5;
/** Hauteur de la pointe (px). */
export const ETIQUETTE_POINTE = 26;
/** Hauteur de la chute d'entrée (px) : courte, pour ne pas traverser la ligne d'en-tête (pastille, filigrane). */
export const ETIQUETTE_CHUTE_PX = 140;
const ETIQUETTE_HAUT_MIN = 205;

function geometrieEtiquette(lignes: string | readonly string[], surtitre: string | undefined, px: number, largeurMax: number) {
  const rangs = typeof lignes === 'string' ? [lignes] : [...lignes];
  const p = Math.min(...rangs.map((r) => pxQuiTient(r, px, largeurMax)));
  const pSur = Math.max(3.5, Math.round(((p * 4) / 7) * 2) / 2);
  const padX = Math.round(p * 3.6);
  const relief = traitPanneau(p, '').relief ?? 0;
  const hSur = surtitre ? Math.round(pSur * (aUnAccent(surtitre) ? 4.2 : 2.6)) + 7 * pSur + Math.round(pSur * 2.6) : 0;
  const hCorps = margeHaute(p, rangs[0]) + rangs.length * (7 * p + relief) + rangs.slice(1).reduce((s, r) => s + ecartRangs(p, r), 0) + Math.round(p * 3);
  const largeur = Math.max(...rangs.map((r) => largeurLettres(r, p) + relief), surtitre ? largeurLettres(surtitre, pSur) : 0) + 2 * padX + 10;
  return { rangs, p, pSur, padX, largeur, hauteur: hSur + hCorps + 10 };
}
/** Encombrement (px écran) d'une étiquette : elle occupe y − hauteur → y, centrée sur x (pointe comprise). */
export function boiteEtiquette(p: Pick<EtiquetteSurtitreProps, 'lignes' | 'surtitre' | 'px' | 'largeurMax' | 'pointe'>): { largeur: number; hauteur: number } {
  const g = geometrieEtiquette(p.lignes, p.surtitre, p.px ?? 7, p.largeurMax ?? 760);
  return { largeur: g.largeur, hauteur: g.hauteur + (p.pointe ? ETIQUETTE_POINTE : 0) };
}

export const EtiquetteSurtitre: React.FC<EtiquetteSurtitreProps> = ({ f, x: xDemande, y: yDemande, debut, fin, lignes, surtitre, px = 7, largeurMax = 760, couleur = COULEURS.jaune, entree = 'chute', pointe = false, poussiere, borne = true }) => {
  if (f < debut) return null;
  if (fin !== undefined && f >= fin + 8) return null;
  const { rangs, p, pSur, padX, largeur, hauteur } = geometrieEtiquette(lignes, surtitre, px, largeurMax);
  const hPointe = pointe ? ETIQUETTE_POINTE : 0;
  const zone = W - SAFE.droite - SAFE.gauche;
  const x = borne && largeur <= zone ? clamp(xDemande, SAFE.gauche + largeur / 2, W - SAFE.droite - largeur / 2) : xDemande;
  const y = borne ? Math.max(yDemande, ETIQUETTE_HAUT_MIN + hauteur + hPointe) : yDemande;
  const imp = debut + ETIQUETTE_IMPACT;
  const chute = entree === 'chute' ? kf(f, [[debut, -ETIQUETTE_CHUTE_PX], [imp, 0, E.inQuad]]) : 0;
  const pop = entree === 'pop' ? kf(f, [[debut, 0], [imp, 1, E.outBack]]) : 1;
  const ecr = f >= imp ? wobbleCos(f, imp, entree === 'pop' ? 0.16 : 0.26, 2.8, 6.5) : entree === 'chute' ? -0.14 : 0;
  const rot = f >= imp ? wobble(f, imp, 5, 2.2, 5.5) : entree === 'chute' ? -6 + 6 * clamp01((f - debut) / ETIQUETTE_IMPACT) : 0;
  // accrochée à un personnage : elle se balance doucement au bout de sa pointe (jamais figée)
  const balance = pointe && f >= imp + 6 ? noise('etqBalance', f / 16) * 1.6 : 0;
  const opa = kf(f, [[debut, 0], [debut + 2, 1, E.linear]]);
  const sortie = fin !== undefined ? kf(f, [[fin, 1], [fin + 2, 1.08, E.out], [fin + 8, 0, E.in]]) : 1;
  const demi = largeur / 2 + 4;
  const avecPoussiere = poussiere ?? (entree === 'chute' && !pointe);
  // la pointe reste sous le point demandé, sans sortir du panneau
  const xPointe = clamp(xDemande - x, -largeur / 2 + 34, largeur / 2 - 34);
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div
        style={{
          position: 'absolute',
          left: x,
          top: y,
          width: largeur,
          marginLeft: -largeur / 2,
          opacity: opa,
          transform: `translateY(-100%) translateY(${chute}px) rotate(${rot + balance}deg) scale(${pop * sortie * (1 + ecr * 0.6)}, ${pop * sortie * (1 - ecr)})`,
          transformOrigin: `${50 + (xPointe / largeur) * 100}% 100%`,
        }}
      >
        <div style={{ position: 'relative' }}>
          <div style={{ position: 'absolute', inset: 0, transform: 'translate(7px, 7px)', background: 'rgba(20,12,6,0.5)', clipPath: coinsPixel(6) }} />
          <div style={{ position: 'relative', background: COULEURS.encre, padding: 5, clipPath: coinsPixel(6) }}>
            <div style={{ clipPath: coinsPixel(4) }}>
              {surtitre ? <Bandeau texte={surtitre} px={pSur} padX={padX} /> : null}
              <div style={{ background: COULEURS.panneau, boxShadow: 'inset 0 -6px 0 rgba(0,0,0,0.35)', padding: `${margeHaute(p, rangs[0])}px ${padX}px ${Math.round(p * 3)}px`, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                {rangs.map((r, i) => (
                  <Ligne key={i} texte={r} trait={traitPanneau(p, couleur)} style={i === 0 ? undefined : { marginTop: ecartRangs(p, r) }} />
                ))}
              </div>
            </div>
          </div>
        </div>
        {pointe ? (
          // pointe en escalier (3 marches), encre
          <div style={{ position: 'relative', height: hPointe, marginTop: -2 }}>
            {[0, 1, 2].map((k) => (
              <div key={k} style={{ position: 'absolute', left: largeur / 2 + xPointe - (24 - k * 8), top: k * 9, width: 2 * (24 - k * 8), height: 10, background: COULEURS.encre }} />
            ))}
          </div>
        ) : null}
      </div>
      {avecPoussiere && f >= imp ? <Eclats x={x - demi} y={y} t={f - imp} n={6} rayon={120} vers="haut" couleurs={['#EBDCB4', '#FFF6DC']} graine={61} /> : null}
      {avecPoussiere && f >= imp ? <Eclats x={x + demi} y={y} t={f - imp} n={6} rayon={120} vers="haut" couleurs={['#EBDCB4', '#FFF6DC']} graine={62} /> : null}
      {entree === 'pop' && f >= imp ? <Eclats x={xDemande} y={y - hauteur / 2 - hPointe} t={f - imp} n={8} rayon={largeur * 0.62} graine={63} duree={12} /> : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// 2) TAMPON À L'ENCRE (« 1948 » : tampon dateur ; « SURPLUS · 1945 » : pochoir militaire)
// ---------------------------------------------------------------------------------------------

export type TamponEncreProps = {
  f: number;
  /** début du coup de tampon ; il claque à debut + TAMPON_CLAQUE (image du son) */
  debut: number;
  /** début de la sortie (8 images) ; absent = reste */
  fin?: number;
  /** centre du tampon, px écran */
  x: number;
  y: number;
  texte: string;
  /** pixel de lettre (défaut 12 : capitales de 84 px), réduit si le texte dépasse `largeurMax` (défaut 700) */
  px?: number;
  largeurMax?: number;
  /** 'date' (défaut) : plaque crème, encre rouge, double filet ; 'pochoir' : plaque kaki, lettres crème (surplus militaire) */
  variante?: 'date' | 'pochoir';
  /** inclinaison au repos, degrés (défaut -6) */
  rot?: number;
};
/** Images entre `debut` et le claquement d'un tampon. */
export const TAMPON_CLAQUE = 5;
const ROUGE_TAMPON = '#C23426';
const KAKI = '#5C6B3C';

export const TamponEncre: React.FC<TamponEncreProps> = ({ f, debut, fin, x, y, texte, px = 12, largeurMax = 700, variante = 'date', rot = -6 }) => {
  if (f < debut) return null;
  if (fin !== undefined && f >= fin + 8) return null;
  const imp = debut + TAMPON_CLAQUE;
  const p = pxQuiTient(texte, px, largeurMax);
  // il arrive grand et transparent, se plaque à sa taille à l'impact, s'écrase et rebondit
  const plaque = kf(f, [[debut, 2.4], [imp, 1, E.inQuad]]);
  const opa = kf(f, [[debut, 0], [debut + 2, 1, E.linear]]);
  const ecr = f >= imp ? wobbleCos(f, imp, 0.28, 2.8, 6.5) : 0;
  const r = f >= imp ? rot + wobble(f, imp, 7, 2.2, 5) : rot - 10 + 10 * clamp01((f - debut) / TAMPON_CLAQUE);
  const sortie = fin !== undefined ? kf(f, [[fin, 1], [fin + 2, 1.08, E.out], [fin + 8, 0, E.in]]) : 1;
  const flotte = f >= imp + 10 ? noise(`tampon${texte}`, f / 18) * 3 : 0;
  const date = variante === 'date';
  const encre = date ? ROUGE_TAMPON : CREME;
  const fond = date ? CREME : KAKI;
  const filet = Math.max(4, Math.round(p * 0.6));
  const padX = Math.round(p * 3);
  const padY = Math.round(p * 2.2);
  const largeur = largeurLettres(texte, p) + 2 * (padX + 2 * filet + 6);
  const hauteur = 7 * p + 2 * (padY + 2 * filet + 6);
  const tf = f - imp;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {/* éclaboussure d'encre à l'impact : un anneau carré qui s'ouvre et s'efface */}
      {tf >= 0 && tf < 10 ? (
        <svg width={W} height={H} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
          <rect x={x - largeur / 2 - tf * 14} y={y - hauteur / 2 - tf * 14} width={largeur + tf * 28} height={hauteur + tf * 28} fill="none" stroke={date ? ROUGE_TAMPON : CREME} strokeWidth={Math.max(1, 10 - tf)} opacity={0.75 * (1 - tf / 10)} transform={`rotate(${rot} ${x} ${y})`} />
        </svg>
      ) : null}
      <div style={{ position: 'absolute', left: x, top: y + flotte, opacity: opa, transform: `translate(-50%, -50%) rotate(${r}deg) scale(${plaque * sortie * (1 + ecr * 0.6)}, ${plaque * sortie * (1 - ecr)})` }}>
        <div style={{ position: 'absolute', inset: 0, transform: 'translate(8px, 8px)', background: 'rgba(20,12,6,0.45)', clipPath: coinsPixel(8) }} />
        <div style={{ position: 'relative', background: COULEURS.encre, padding: 6, clipPath: coinsPixel(8) }}>
          <div style={{ position: 'relative', background: fond, boxShadow: date ? 'inset 0 5px 0 #FFFFFF, inset 0 -6px 0 #D9C48E' : 'inset 0 5px 0 #7C8C54, inset 0 -6px 0 #3E4A26', padding: filet, clipPath: coinsPixel(5) }}>
            {/* double filet du tampon */}
            <div style={{ border: `${filet}px solid ${encre}`, padding: `${padY}px ${padX}px`, display: 'flex', justifyContent: 'center' }}>
              <Lettres texte={texte} px={p} couleur={encre} relief={date ? 0 : Math.max(2, Math.round(p * 0.4))} couleurRelief="#2E381B" />
            </div>
            {/* usure de l'encre : quelques pixels de la couleur du fond mordent le filet (déterministe) */}
            {Array.from({ length: 9 }, (_, i) => (
              <div key={i} style={{ position: 'absolute', left: `${4 + Math.floor(h01(i, 17) * 90)}%`, top: h01(i, 19) > 0.5 ? filet : undefined, bottom: h01(i, 19) > 0.5 ? undefined : filet, width: filet * (1 + Math.floor(h01(i, 23) * 3)), height: filet, background: fond }} />
            ))}
          </div>
        </div>
      </div>
      {f >= imp ? <Eclats x={x} y={y} t={tf} n={12} rayon={Math.max(260, largeur * 0.75)} couleurs={date ? [ROUGE_TAMPON, CREME] : [CREME, '#A9B77A']} graine={71} /> : null}
    </AbsoluteFill>
  );
};

export type TamponFixeProps = Omit<TamponEncreProps, 'texte' | 'x' | 'y' | 'variante'> & { x?: number; y?: number; texte?: string };
/** Place par défaut du tampon « 1948 » : à droite du sujet, entre le hook (y ≤ 700) et les sous-titres (y ≥ 1180). */
export const TAMPON_ANNEE_POS = { x: 748, y: 800 };
/** Tampon d'année de S01 (« 1948 », tampon dateur). `debut = motDe('L01', '1948') − TAMPON_CLAQUE` pour claquer sur le mot. */
export const TamponAnnee: React.FC<TamponFixeProps> = ({ texte = '1948', x = TAMPON_ANNEE_POS.x, y = TAMPON_ANNEE_POS.y, px = 10, ...r }) => <TamponEncre {...r} texte={texte} x={x} y={y} px={px} variante="date" />;
/** Place par défaut du pochoir « SURPLUS · 1945 » : en haut, centré (le chapitre le pose plutôt sur le tas projeté). */
export const TAMPON_SURPLUS_POS = { x: CX_UTILE, y: 420 };
/** Pochoir militaire de S06 (« SURPLUS · 1945 »). */
export const TamponSurplus: React.FC<TamponFixeProps> = ({ texte = 'SURPLUS · 1945', x = TAMPON_SURPLUS_POS.x, y = TAMPON_SURPLUS_POS.y, px = 8, rot = -4, ...r }) => <TamponEncre {...r} texte={texte} x={x} y={y} px={px} rot={rot} variante="pochoir" />;

// ---------------------------------------------------------------------------------------------
// 3) COMPTEUR DE CASTORS (S02 : 0 → 76, icône, ding final)
// ---------------------------------------------------------------------------------------------

/** Parachute + caisse en pixels (11 × 12). W = toile, w = fuseau à l'ombre, s = suspente, b = bois, d = bois sombre. */
const ICONE_PARACHUTE = ['...WWWWW...', '.WWwWWWwWW.', 'WWWwWWWwWWW', 'WWWwWWWwWWW', 'W.WW.W.WW.W', 's.........s', '.s.......s.', '..s.....s..', '...s...s...', '...bbbbb...', '...bdbdb...', '...bbbbb...'];
/** Tête de castor en pixels (9 × 8). b = pelage, c = joue claire, k = œil, n = truffe, t = dents. */
const ICONE_CASTOR = ['bb.....bb', 'bbbbbbbbb', 'bkbbbbbkb', 'bbbbbbbbb', 'bccnnnccb', 'bccnnnccb', '.bctttcb.', '..bbbbb..'];
const TEINTES_ICONE: Record<string, string> = { W: '#FFFFFF', w: '#C9D6E2', s: '#E8D9B0', b: '#B9824A', d: '#7A4E24', c: '#E2B987', k: '#1A120C', n: '#3B2410', t: '#FFFFFF' };

export type CompteurCastorsProps = {
  f: number;
  /** le compteur apparaît (pop) à `de` */
  debut: number;
  /** il atteint `total` et CLAQUE (jaune, flash, éclats) : image du « ding » */
  fin: number;
  /** nombre final (défaut 76) et de départ (défaut 0) */
  total?: number;
  de?: number;
  /** valeur continue imposée par le chapitre (ex. le nombre de parachutes déjà ouverts) ; absent = montée régulière */
  valeur?: number;
  /** début de la sortie (8 images) ; absent = reste */
  sortie?: number;
  /** centre du panneau (défaut COMPTEUR_CASTORS_POS : en haut, centré dans la zone utile) */
  x?: number;
  y?: number;
  /** pixel de lettre des chiffres (défaut 16 : chiffres de 112 px) */
  px?: number;
  /** icône à gauche du nombre (défaut 'parachute') */
  icone?: 'parachute' | 'castor';
};
export const COMPTEUR_CASTORS_POS = { x: CX_UTILE, y: 400 };
/** Valeur affichée (continue) à l'image f, sans `valeur` imposée : départ vif, arrivée posée sur `fin`. */
export function valeurCastors(f: number, debut: number, fin: number, total = 76, de = 0): number {
  if (f >= fin) return total;
  const u = clamp01((f - debut - 4) / Math.max(1, fin - debut - 4));
  return de + (total - de) * (1 - Math.pow(1 - u, 1.35));
}

export const CompteurCastors: React.FC<CompteurCastorsProps> = ({ f, debut, fin, total = 76, de = 0, valeur, sortie, x = COMPTEUR_CASTORS_POS.x, y = COMPTEUR_CASTORS_POS.y, px = 16, icone = 'parachute' }) => {
  if (f < debut) return null;
  if (sortie !== undefined && f >= sortie + 8) return null;
  const fini = f >= fin;
  const v = fini ? total : clamp(valeur ?? valeurCastors(f, debut, fin, total, de), Math.min(de, total), Math.max(de, total));
  const n = Math.floor(v + 1e-6);
  const fr = v - n;
  const pop = kf(f, [[debut, 0], [debut + 6, 1, E.outBack]]);
  const tic = fini ? 0 : Math.sin(Math.PI * fr);
  const flash = fini ? wobbleCos(f, fin, 0.24, 3, 6) : 0;
  const echS = sortie !== undefined ? kf(f, [[sortie, 1], [sortie + 2, 1.08, E.out], [sortie + 8, 0, E.in]]) : 1;
  const couleur = fini ? COULEURS.jaune : COULEURS.blanc;
  const trait = traitPanneau(px, couleur);
  const nb = String(Math.round(Math.max(Math.abs(de), Math.abs(total)))).length;
  const chiffres = String(n).padStart(nb, ' ').split('');
  const relief = trait.relief ?? 0;
  const largCase = 6 * px + relief + Math.round(px * 0.8);
  const tf = f - fin;
  const pxIcone = Math.round(px * 0.62);
  // l'icône se balance comme sous sa toile, et sursaute au ding
  const balance = Math.sin(f / 5.5) * 7 + (fini ? wobble(f, fin, 22, 3, 6) : 0);
  const nbCases = 19;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {fini ? (
        <div
          style={{
            position: 'absolute',
            left: x - 460,
            top: y - 460,
            width: 920,
            height: 920,
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(255,236,160,0.9) 0%, rgba(255,205,80,0.5) 28%, rgba(255,190,60,0.16) 52%, rgba(255,190,60,0) 70%)',
            opacity: (0.25 + 0.75 * Math.exp(-tf / 5) + 0.05 * Math.sin(f / 7)) * echS,
            transform: `scale(${kf(f, [[fin, 0.35], [fin + 6, 1.1, E.out], [fin + 16, 0.9, E.inOut]])})`,
          }}
        />
      ) : null}
      <div
        style={{
          position: 'absolute',
          left: x,
          top: y,
          transform: `translate(-50%, -50%) translateY(${noise('castorsY', f / 18) * 3}px) rotate(${noise('castorsR', f / 26) * 0.8}deg) scale(${pop * echS * (1 + 0.03 * tic + flash * 0.6)}, ${pop * echS * (1 + 0.03 * tic - flash)})`,
          transformOrigin: '50% 60%',
        }}
      >
        <div style={{ position: 'absolute', inset: 0, transform: 'translate(8px, 8px)', background: 'rgba(20,12,6,0.45)', clipPath: coinsPixel(8) }} />
        <div style={{ position: 'relative', background: COULEURS.encre, padding: 6, clipPath: coinsPixel(8) }}>
          <div
            style={{
              background: fini ? COULEURS.panneauChaud : COULEURS.panneau,
              boxShadow: 'inset 0 5px 0 rgba(255,255,255,0.14), inset 0 -8px 0 rgba(0,0,0,0.35)',
              padding: `${Math.round(px * 1.5)}px ${Math.round(px * 2.2)}px ${Math.round(px * 1.5)}px`,
              clipPath: coinsPixel(5),
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: Math.round(px * 1.1),
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: Math.round(px * 2) }}>
              <div style={{ transform: `rotate(${balance}deg)`, transformOrigin: '50% 0%' }}>
                <Pixels rangs={icone === 'parachute' ? ICONE_PARACHUTE : ICONE_CASTOR} px={icone === 'parachute' ? pxIcone : Math.round(pxIcone * 1.2)} couleurs={TEINTES_ICONE} />
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {chiffres.map((ch, i) => {
                  // le chiffre des unités saute à chaque castor compté (jamais figé pendant la montée)
                  const saute = !fini && i === nb - 1 ? -Math.round(px * 0.5 * (1 - fr)) : 0;
                  return (
                    <div key={i} style={{ width: largCase, height: 9 * px + relief, background: 'rgba(0,0,0,0.35)', boxShadow: 'inset 0 6px 0 rgba(0,0,0,0.4)', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                      {ch === ' ' ? null : (
                        <div style={{ transform: `translateY(${saute}px)` }}>
                          <Lettres texte={ch} {...trait} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            {/* jauge : 19 cases (4 castors par case), celles atteintes s'allument */}
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 24 }}>
              {Array.from({ length: nbCases }, (_, i) => {
                const seuil = de + ((total - de) * (i + 1)) / nbCases;
                const atteint = v >= seuil - 1e-6;
                const neuf = atteint && v < seuil + (total - de) / nbCases;
                const saut = fini ? 1 + 0.7 * Math.max(0, wobbleCos(f, fin + i * 0.6, 1, 3, 7)) : neuf ? 1.5 : 1;
                return <div key={i} style={{ width: Math.round(px * 0.9), height: Math.min(24, 14 * saut), background: atteint ? (fini ? COULEURS.jaune : COULEURS.blanc) : 'rgba(233,252,255,0.25)', boxShadow: `3px 3px 0 ${COULEURS.encre}` }} />;
              })}
            </div>
          </div>
        </div>
      </div>
      {fini && tf < 14 ? (
        <svg width={W} height={H} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
          <rect x={x - (230 + tf * 22)} y={y - (230 + tf * 22)} width={2 * (230 + tf * 22)} height={2 * (230 + tf * 22)} fill="none" stroke={COULEURS.jaune} strokeWidth={Math.max(1, 12 - tf * 0.8)} opacity={0.9 * (1 - tf / 14)} transform={`rotate(45 ${x} ${y})`} />
        </svg>
      ) : null}
      {fini ? <Eclats x={x} y={y} t={tf} n={14} rayon={400} duree={18} graine={81} /> : null}
      {fini && tf < 8 ? <AbsoluteFill style={{ background: '#FFF4C8', opacity: 0.22 * Math.exp(-tf / 2.2) }} /> : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// 4) COMPTEUR D'ESSAIS (S08 : « ESSAI N° 1 », « 2 », « 3 »… qui claque à chaque largage)
// ---------------------------------------------------------------------------------------------

export type CompteurEssaisProps = {
  f: number;
  /** image de chaque largage, dans l'ordre : le numéro claque à ces images (images du son) */
  essais: number[];
  /** apparition du panneau (défaut : essais[0] − 3 ; il affiche alors déjà « 1 », qui claque à essais[0]) */
  debut?: number;
  /** début de la sortie (8 images) ; absent = reste jusqu'à la coupe */
  fin?: number;
  /** coin HAUT-GAUCHE du panneau (défaut COMPTEUR_ESSAIS_POS : en haut à gauche, sous la pastille) */
  x?: number;
  y?: number;
  /** pixel de lettre du libellé (défaut 7 : capitales de 49 px) ; le numéro fait 1,5 fois cette taille */
  px?: number;
  /** libellé (défaut « ESSAI N° ») */
  libelle?: string;
};
export const COMPTEUR_ESSAIS_POS = { x: SAFE.gauche, y: 222 };
/** Encombrement (px écran) du compteur d'essais : { largeur, hauteur }. */
export function boiteCompteurEssais(p: Pick<CompteurEssaisProps, 'px' | 'libelle'> = {}): { largeur: number; hauteur: number } {
  const g = geometrieEssais(p.px ?? 7, p.libelle ?? 'ESSAI N°');
  return { largeur: g.largeur, hauteur: g.hauteur };
}
function geometrieEssais(px: number, libelle: string) {
  const pNum = Math.round(px * 1.5 * 2) / 2;
  const reliefNum = traitPanneau(pNum, '').relief ?? 0;
  const largCase = 6 * pNum + reliefNum + Math.round(pNum * 2);
  const hCase = 7 * pNum + reliefNum + Math.round(pNum * 2.4);
  const padX = Math.round(px * 3);
  const ecart = Math.round(px * 2.4);
  const largeur = padX * 2 + largeurLettres(libelle, px) + (traitPanneau(px, '').relief ?? 0) + ecart + largCase + 12 + 8;
  return { pNum, reliefNum, largCase, hCase, padX, ecart, largeur, hauteur: hCase + 2 * Math.round(px * 1.6) + 12 + 8 };
}

export const CompteurEssais: React.FC<CompteurEssaisProps> = ({ f, essais, debut, fin, x = COMPTEUR_ESSAIS_POS.x, y = COMPTEUR_ESSAIS_POS.y, px = 7, libelle = 'ESSAI N°' }) => {
  if (!essais.length) return null;
  const t0 = debut ?? essais[0] - 3;
  if (f < t0) return null;
  if (fin !== undefined && f >= fin + 8) return null;
  const { pNum, reliefNum, largCase, hCase, padX, ecart, largeur, hauteur } = geometrieEssais(px, libelle);
  // numéro courant : celui du dernier largage (au moins 1 dès l'apparition)
  let k = 0;
  essais.forEach((t, i) => {
    if (f >= t) k = i;
  });
  const tk = Math.max(essais[k], t0);
  const dt = f - tk;
  const pop = kf(f, [[t0, 0], [t0 + 5, 1, E.outBack]]);
  // claquement : le numéro arrive gros et se plaque (3 images), le panneau encaisse (écrasement, coup de tête)
  const frappe = kf(f, [[tk, 1.9], [tk + 3, 1, E.inQuad]]);
  const ecr = dt >= 3 ? wobbleCos(f, tk + 3, 0.2, 3.2, 7) : 0;
  const coup = dt >= 3 ? wobble(f, tk + 3, 9, 3, 7) : 0;
  const tilt = dt >= 3 ? wobble(f, tk + 3, -3.5, 2.6, 6) : 0;
  // éclair bref : un liseré jaune autour de la case (le numéro reste jaune sur sombre, toujours lisible)
  const eclair = dt >= 3 && dt < 9 ? 1 - (dt - 3) / 6 : 0;
  const sortie = fin !== undefined ? kf(f, [[fin, 1], [fin + 2, 1.06, E.out], [fin + 8, 0, E.in]]) : 1;
  const flotte = noise('essais', f / 20) * 2.5;
  // les éclats partent du coin haut-droit de la case (jamais par-dessus le numéro)
  const cx = x + largeur - padX + 6;
  const cy = y + 10;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', left: x, top: y + flotte + coup, transform: `rotate(${tilt}deg) scale(${pop * sortie * (1 + ecr * 0.4)}, ${pop * sortie * (1 - ecr)})`, transformOrigin: '0% 50%' }}>
        <div style={{ position: 'absolute', inset: 0, transform: 'translate(7px, 7px)', background: 'rgba(20,12,6,0.5)', clipPath: coinsPixel(6) }} />
        <div style={{ position: 'relative', background: COULEURS.encre, padding: 6, clipPath: coinsPixel(6) }}>
          <div style={{ background: COULEURS.panneau, boxShadow: 'inset 0 5px 0 rgba(255,255,255,0.14), inset 0 -6px 0 rgba(0,0,0,0.35)', padding: `${Math.round(px * 1.6)}px ${padX}px`, clipPath: coinsPixel(4), display: 'flex', alignItems: 'center', gap: ecart, whiteSpace: 'nowrap' }}>
            <Lettres texte={libelle} {...traitPanneau(px, COULEURS.blanc)} />
            <div style={{ position: 'relative', width: largCase, height: hCase, background: 'rgba(0,0,0,0.4)', boxShadow: eclair > 0 ? `0 0 0 ${Math.round(2 + 6 * eclair)}px ${COULEURS.jaune}` : 'inset 0 6px 0 rgba(0,0,0,0.4)', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
              <div style={{ transform: `scale(${frappe})`, opacity: kf(f, [[tk, 0.55], [tk + 2, 1, E.linear]]) }}>
                <Lettres texte={String(k + 1)} px={pNum} couleur={COULEURS.jaune} relief={reliefNum} couleurRelief={COULEURS.encre} />
              </div>
            </div>
          </div>
        </div>
        {/* bâtons de comptage sous le panneau : un par essai déjà fait */}
        <div style={{ position: 'absolute', left: 14, top: '100%', marginTop: 10, display: 'flex', gap: 8 }}>
          {essais.map((t, i) =>
            f >= t + 3 || (i === 0 && f >= t0 + 3) ? (
              <div key={i} style={{ width: 14, height: 30 * Math.min(1, kf(f, [[Math.max(t, t0) + 3, 0], [Math.max(t, t0) + 7, 1, E.outBack]])), background: i === k ? COULEURS.jaune : COULEURS.blanc, boxShadow: `0 0 0 4px ${COULEURS.encre}` }} />
            ) : null,
          )}
        </div>
      </div>
      {essais.map((t, i) => (f >= Math.max(t, t0) + 3 ? <Eclats key={i} x={cx} y={cy} t={f - Math.max(t, t0) - 3} n={8} rayon={150} duree={12} graine={91 + i} /> : null))}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// 5) FLÈCHES (S07, plan technique : elles désignent les charnières)
// ---------------------------------------------------------------------------------------------

export type FlecheProps = {
  f: number;
  /** départ (queue) et cible (la pointe s'arrête `marge` px avant), px écran : projeter les points à CHAQUE image si la caméra bouge */
  de: PointEcran;
  vers: PointEcran;
  /** la flèche jaillit (6 images) ; elle touche à debut + FLECHE_TOUCHE (image du son) */
  debut: number;
  /** début de la sortie (5 images) ; absent = reste */
  fin?: number;
  couleur?: string;
  /** épaisseur du trait, px (défaut 18) */
  epaisseur?: number;
  /** écart entre la pointe et la cible, px (défaut 14 : la flèche désigne sans cacher) */
  marge?: number;
  /** graine du petit va-et-vient (décale les flèches d'un groupe) */
  graine?: number;
};
/** Images entre `debut` et l'arrivée de la pointe. */
export const FLECHE_TOUCHE = 5;

export const Fleche: React.FC<FlecheProps> = ({ f, de, vers, debut, fin, couleur = COULEURS.jaune, epaisseur = 18, marge = 14, graine = 0 }) => {
  if (f < debut) return null;
  if (fin !== undefined && f >= fin + 5) return null;
  const dx = vers.x - de.x;
  const dy = vers.y - de.y;
  const long = Math.hypot(dx, dy);
  if (long < 1) return null;
  const ux = dx / long;
  const uy = dy / long;
  const tete = epaisseur * 2.6; // longueur de la pointe
  // elle jaillit de sa queue (dépassement amorti), puis tape doucement vers la cible, sans jamais se figer
  const pousse = kf(f, [[debut, 0.15], [debut + FLECHE_TOUCHE, 1, E.outBack]]);
  const tape = f >= debut + FLECHE_TOUCHE ? -Math.abs(Math.sin((f - debut - FLECHE_TOUCHE + graine * 7) / 5.5)) * 10 + wobble(f, debut + FLECHE_TOUCHE, 12, 3, 7) : 0;
  const sortie = fin !== undefined ? kf(f, [[fin, 1], [fin + 5, 0, E.in]]) : 1;
  const L = Math.max(tete + 4, (long - marge) * pousse * sortie);
  const bx = de.x + ux * (L + tape); // bout de la pointe
  const by = de.y + uy * (L + tape);
  const qx = de.x + ux * tape * 0.4; // queue
  const qy = de.y + uy * tape * 0.4;
  const cx = bx - ux * tete; // base de la pointe
  const cy = by - uy * tete;
  const nx = -uy;
  const ny = ux;
  const demi = epaisseur * 1.35;
  const pointe = `${bx},${by} ${cx + nx * demi},${cy + ny * demi} ${cx - nx * demi},${cy - ny * demi}`;
  const opa = kf(f, [[debut, 0], [debut + 2, 1, E.linear]]) * (sortie > 0.05 ? 1 : 0);
  const t = f - debut - FLECHE_TOUCHE;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', opacity: opa }}>
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <line x1={qx} y1={qy} x2={cx + ux * 2} y2={cy + uy * 2} stroke={COULEURS.encre} strokeWidth={epaisseur + 12} strokeLinecap="square" />
        <polygon points={pointe} fill={COULEURS.encre} stroke={COULEURS.encre} strokeWidth={12} strokeLinejoin="miter" />
        <line x1={qx} y1={qy} x2={cx + ux * 2} y2={cy + uy * 2} stroke={couleur} strokeWidth={epaisseur} strokeLinecap="square" />
        <polygon points={pointe} fill={couleur} />
        {/* onde au contact */}
        {t >= 0 && t < 8 ? <rect x={vers.x - (10 + t * 6)} y={vers.y - (10 + t * 6)} width={2 * (10 + t * 6)} height={2 * (10 + t * 6)} fill="none" stroke={couleur} strokeWidth={Math.max(1, 7 - t * 0.7)} opacity={0.9 * (1 - t / 8)} transform={`rotate(45 ${vers.x} ${vers.y})`} /> : null}
      </svg>
    </AbsoluteFill>
  );
};

export type FlechesProps = Omit<FlecheProps, 'de' | 'vers' | 'graine'> & {
  /** une flèche par élément */
  fleches: { de: PointEcran; vers: PointEcran }[];
  /** décalage entre deux flèches, images (défaut 4 : jamais toutes en même temps) */
  decalage?: number;
};
/** Plusieurs flèches décalées d'un temps (la i-ème touche à debut + i × decalage + FLECHE_TOUCHE). */
export const Fleches: React.FC<FlechesProps> = ({ fleches, decalage = 4, debut, ...r }) => (
  <>
    {fleches.map((fl, i) => (
      <Fleche key={i} {...r} {...fl} debut={debut + i * decalage} graine={i} />
    ))}
  </>
);
