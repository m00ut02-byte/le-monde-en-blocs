import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, kf, noise, wobble, wobbleCos } from '../../../anim/motion';
import { LigneMetres as LigneMetresV8, TamponAnnee as TamponAnneeV8 } from '../../chicago/habillage/index';
import type { LigneMetresProps as LigneMetresPropsV8, TamponAnneeProps as TamponAnneePropsV8 } from '../../chicago/habillage/index';
import { CompteurBlocs as CompteurBlocsV5, valeurCompteur } from '../../pont/habillage/index';
import type { CompteurBlocsProps as CompteurBlocsPropsV5 } from '../../pont/habillage/index';
import { COULEURS, CX_UTILE, EtiquetteSurtitre, Lettres, LigneKm as LigneKmV6, TamponEncre, clamp, clamp01, coinsPixel, largeurLettres, milliers, pxQuiTient, traitEncre, traitPanneau } from '../../tunnel/habillage/index';
import type { EtiquetteSurtitreProps, LigneKmProps as LigneKmPropsV6, TamponEncreProps } from '../../tunnel/habillage/index';
import { TEXTES } from './textes';

// Calques 2D de la vidéo 10 « le barrage qui aurait mis 125 ans à refroidir ». Les dessins des vidéos 3 à 8 sont repris
// SANS modification (seuls les défauts changent ici) ; dessin neuf : le compteur à icône PILOTÉ qui chauffe
// (CompteurAnnees, sablier) ou givre (CompteurGlace, pain de glace). Tout est une fonction pure de f (image GLOBALE),
// positions en px écran (1080 × 1920), aucun import de timing.

const W = 1080;
const H = 1920;
const CREME = '#FFF1C9';
/** Le rouge de la chaleur (fil rouge de la vidéo) et le bleu glacé (l'eau des tuyaux, la glace). */
export const ROUGE_CHALEUR = '#FF4A26';
export const BLEU_GLACE = '#8EE3FF';

// ---------------------------------------------------------------------------------------------
// 1) RÉGLAGES des vidéos 3 à 8
// ---------------------------------------------------------------------------------------------

export type TamponAnneeProps = TamponAnneePropsV8;
/** S02 « 1931 » (défaut), S14 `texte={TEXTES.S14.annee}` « 1935 » : tampon dateur de la vidéo 3 ; claque à debut + TAMPON_CLAQUE (5). */
export const TamponAnnee: React.FC<TamponAnneeProps> = ({ texte = TEXTES.S02.annee, ...r }) => <TamponAnneeV8 {...r} texte={texte} />;

export type TamponFauxProps = Omit<TamponEncreProps, 'texte' | 'x' | 'y' | 'variante'> & { x?: number; y?: number; texte?: string };
/** S15 « FAUX » : le tampon à l'encre rouge de la vidéo 3, gros et franchement de travers (−12°). ≈ 520 × 230 à px 18. */
export const TamponFaux: React.FC<TamponFauxProps> = ({ texte = TEXTES.S15.faux, x = CX_UTILE, y = 470, px = 18, rot = -12, largeurMax = 700, ...r }) => (
  <TamponEncre {...r} texte={texte} x={x} y={y} px={px} rot={rot} largeurMax={largeurMax} variante="date" />
);

export type EtiquetteTexteProps = Omit<EtiquetteSurtitreProps, 'lignes'> & { texte?: string | readonly string[] };
/** S03 « 4 TUNNELS » : étiquette à pointe de la vidéo 3 (`pop`), (x, y) = la bouche de tunnel visée (bout de la pointe). */
export const EtiquetteTunnels: React.FC<EtiquetteTexteProps> = ({ texte = TEXTES.S03.tunnels, px = 9, entree = 'pop', pointe = true, ...r }) => (
  <EtiquetteSurtitre {...r} lignes={texte} px={px} entree={entree} pointe={pointe} />
);
/** S14 « 2 ANS / D'AVANCE » : étiquette jaune qui tombe et se pose (poussière) ; (x, y) = milieu du BAS. */
export const EtiquetteAvance: React.FC<EtiquetteTexteProps> = ({ texte = TEXTES.S14.avance, px = 11, entree = 'chute', couleur = COULEURS.jaune, largeurMax = 820, ...r }) => (
  <EtiquetteSurtitre {...r} lignes={texte} px={px} entree={entree} couleur={couleur} largeurMax={largeurMax} />
);

export type CompteurColonnesProps = CompteurBlocsPropsV5;
/** S09 « 200 COLONNES » : compteur à bloc de la vidéo 5 (le bloc = une colonne) ; « COLONNES » se plaque à `mentionDebut`. */
export const CompteurColonnes: React.FC<CompteurColonnesProps> = ({ total = TEXTES.S09.colonnes, mention = TEXTES.S09.mention, ...r }) => <CompteurBlocsV5 {...r} total={total} mention={mention} />;

export type LigneMetresProps = LigneMetresPropsV8;
/** S09 et S15 « 1,50 M » : ligne VERTICALE de la vidéo 8 (bas = pied de la couche, haut = bas + 1,50 m projeté). */
export const LigneMetres: React.FC<LigneMetresProps> = ({ total = TEXTES.S09.metres, pas = 0.25, ...r }) => <LigneMetresV8 {...r} total={total} pas={pas} />;

export type LigneKmProps = LigneKmPropsV6;
/** S12 « 900 KM » : ligne de la vidéo 6 qui se déroule le long d'un tuyau projeté (`points`), « 0 KM » → « 900 KM ». */
export const LigneKm: React.FC<LigneKmProps> = ({ km = TEXTES.S12.km, graduations = 9, ...r }) => <LigneKmV6 {...r} km={km} graduations={graduations} />;

// ---------------------------------------------------------------------------------------------
// 2) DESSIN NEUF : compteur à icône piloté, qui CHAUFFE (années) ou GIVRE (glace)
// ---------------------------------------------------------------------------------------------

const h01 = (a: number, b: number, s = 0) => {
  const v = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
/** Mélange de deux couleurs #RRGGBB. */
const mix = (a: string, b: string, t: number) => {
  const A = hex(a);
  const B = hex(b);
  const u = clamp01(t);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * u)).join(',')})`;
};
/** Trois arrêts : blanc → orange → rouge. */
const couleurChaleur = (u: number) => (u < 0.5 ? mix('#FFFFFF', '#FFB347', u * 2) : mix('#FFB347', ROUGE_CHALEUR, (u - 0.5) * 2));

/** Dessin en pixels (rangs de caractères, '.' = vide), en SVG net. */
const Pixels: React.FC<{ rangs: readonly string[]; px: number; couleurs: Record<string, string> }> = ({ rangs, px, couleurs }) => (
  <svg width={rangs[0].length * px} height={rangs.length * px} shapeRendering="crispEdges" style={{ display: 'block', flexShrink: 0 }}>
    {rangs.flatMap((rang, y) => [...rang].map((v, x) => (couleurs[v] ? <rect key={`${x}-${y}`} x={x * px} y={y * px} width={px + 0.3} height={px + 0.3} fill={couleurs[v]} /> : null)))}
  </svg>
);

/** Éclats de pixels autour d'un point (t = images depuis l'impact). */
const Eclats: React.FC<{ x: number; y: number; t: number; n?: number; rayon?: number; couleurs: string[]; graine?: number; duree?: number }> = ({ x, y, t, n = 12, rayon = 380, couleurs, graine = 1, duree = 18 }) => {
  if (t < 0 || t > duree) return null;
  const u = t / duree;
  const sortie = 1 - Math.pow(1 - clamp01(u * 1.3), 3);
  return (
    <svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none' }}>
      {Array.from({ length: n }, (_, i) => {
        const ang = (i / n) * Math.PI * 2 + (h01(i, graine) - 0.5) * 0.5;
        const r = (0.35 + 0.65 * h01(i, graine, 2)) * rayon * sortie;
        const s = (10 + 8 * h01(i, graine, 3)) * (1 - u);
        return (
          <g key={i}>
            <rect x={x + Math.cos(ang) * r - s / 2 - 3} y={y + Math.sin(ang) * r - s / 2 - 3} width={s + 6} height={s + 6} fill={COULEURS.encre} opacity={0.8} />
            <rect x={x + Math.cos(ang) * r - s / 2} y={y + Math.sin(ang) * r - s / 2} width={s} height={s} fill={couleurs[i % couleurs.length]} />
          </g>
        );
      })}
    </svg>
  );
};

/** Sablier (10 × 14) : bois (B), cadre (k), verre (g), sable (s) ; le sable du haut descend avec `u`. */
export const ICONE_SABLIER = [
  'kkkkkkkkkk',
  'kBBBBBBBBk',
  'kkkkkkkkkk',
  '.gssssssg.',
  '..gssssg..',
  '...gssg...',
  '....ss....',
  '...g.sg...',
  '..g..s.g..',
  '.g..sss.g.',
  '.gssssssg.',
  'kkkkkkkkkk',
  'kBBBBBBBBk',
  'kkkkkkkkkk',
];
const TEINTES_SABLIER: Record<string, string> = { k: '#2A1A10', B: '#B5733A', g: '#BFE6F5', s: '#F2C14E' };
/** Pain de glace (12 × 12) en perspective : dessus clair (T, h), face bleue (A), cœur laiteux (W), flanc sombre (F). */
export const ICONE_GLACE = [
  '...kkkkkkkk.',
  '..kTTTTTTTkk',
  '.kTTThTTTkFk',
  'kkkkkkkkkFFk',
  'kAAhAAAAkFFk',
  'kAhAAWWAkFFk',
  'kAAAWWWAkFFk',
  'kAAAAWAAkFFk',
  'kAAAAAAAkFFk',
  'kAAAAAAAkFk.',
  'kAAAAAAAkk..',
  'kkkkkkkkk...',
];
const TEINTES_GLACE: Record<string, string> = { k: '#1B3550', T: '#E6FAFF', h: '#FFFFFF', A: '#8FD6F2', W: '#E9FBFF', F: '#4FA6D0' };

/** Sablier dont le sable passe du haut vers le bas avec u (0…1). */
function sablierA(u: number): string[] {
  const haut = [3, 4, 5]; // rangs du sable du haut (vidés par le haut)
  const bas = [10, 9]; // rangs du sable du bas (remplis par le bas)
  const r = ICONE_SABLIER.map((l) => l);
  const vide = Math.floor(clamp01(u) * 3.2);
  haut.slice(0, vide).forEach((i) => (r[i] = r[i].replace(/s/g, '.')));
  if (u < 0.35) r[bas[1]] = '.g......g.';
  if (u < 0.08) r[bas[0]] = '.g......g.';
  return r;
}

type Ambiance = 'chaud' | 'calme' | 'froid';
type PanneauCompteurProps = {
  f: number;
  debut: number;
  fin: number;
  total: number;
  de: number;
  valeur?: number;
  sortie?: number;
  x: number;
  y: number;
  px: number;
  icone: readonly string[];
  teintes: Record<string, string>;
  /** texte sur la même ligne, après le nombre (« ANS ») */
  suffixe?: string;
  /** plaque crème sous le nombre (« T / JOUR ») */
  mention?: string;
  ambiance: Ambiance;
  nom: string;
};

/** Géométrie du panneau : largeur du nombre FINAL (le nombre est calé à droite, il ne bouge pas en grandissant). */
function geometriePanneau(px: number, total: number, icone: readonly string[], suffixe?: string, mention?: string) {
  const relief = traitPanneau(px, '').relief ?? 0;
  const largNombre = largeurLettres(milliers(total), px) + relief;
  const pxS = Math.round(px * 0.72);
  const largSuffixe = suffixe ? largeurLettres(suffixe, pxS) + (traitPanneau(pxS, '').relief ?? 0) : 0;
  const pxIcone = Math.max(4, Math.round((px * 9.6) / icone.length));
  const ecart = Math.round(px * 1.4);
  const ligne = icone[0].length * pxIcone + ecart + largNombre + (suffixe ? Math.round(px * 2.2) + largSuffixe : 0);
  const pxMention = mention ? Math.max(5, Math.round(px * 0.62)) : 0;
  const largMention = mention ? largeurLettres(mention, pxMention) + 2 * Math.round(pxMention * 3) : 0;
  const interieur = Math.max(ligne, largMention);
  const padX = Math.round(px * 1.8);
  const padY = Math.round(px * 1.3);
  const hLigne = Math.max(icone.length * pxIcone, 7 * px + relief);
  const hMention = mention ? 7 * pxMention + 2 * Math.round(pxMention * 2.2) : 0;
  return { relief, largNombre, pxS, largSuffixe, pxIcone, ecart, pxMention, interieur, padX, padY, hLigne, hMention, largeur: interieur + 2 * padX + 10, hauteur: hLigne + (mention ? Math.round(px * 1.1) + hMention : 0) + 2 * padY + 10 };
}

const PanneauCompteur: React.FC<PanneauCompteurProps> = ({ f, debut, fin, total, de, valeur, sortie, x, y, px, icone, teintes, suffixe, mention, ambiance, nom }) => {
  if (f < debut) return null;
  if (sortie !== undefined && f >= sortie + 8) return null;
  const g = geometriePanneau(px, total, icone, suffixe, mention);
  const fini = f >= fin;
  const tf = f - fin;
  const v = fini ? total : clamp(valeur ?? valeurCompteur(f, debut, fin, total, de), Math.min(de, total), Math.max(de, total));
  const n = Math.floor(v + 1e-6);
  const u = clamp01((v - de) / Math.max(1e-6, total - de));
  const chaud = ambiance === 'chaud';
  const froid = ambiance === 'froid';
  // chaleur : 0 → 1 pendant la montée (le panneau rougit, le nombre vire du blanc au rouge, tout tremble)
  const ch = chaud ? Math.pow(u, 1.2) : 0;
  const pop = kf(f, [[debut, 0], [debut + 6, 1, E.outBack]]);
  const flash = fini ? wobbleCos(f, fin, 0.24, 3, 6) : 0;
  const echS = sortie !== undefined ? kf(f, [[sortie, 1], [sortie + 2, 1.08, E.out], [sortie + 8, 0, E.in]]) : 1;
  const tremble = chaud ? ch * 5 : 0;
  const tx = (h01(f, 1, nom.length) - 0.5) * 2 * tremble;
  const ty = (h01(f, 2, nom.length) - 0.5) * 2 * tremble;
  const couleurNombre = chaud ? (fini ? ROUGE_CHALEUR : couleurChaleur(ch)) : froid ? (fini ? BLEU_GLACE : COULEURS.blanc) : fini ? COULEURS.jaune : COULEURS.blanc;
  const fond = chaud ? mix('#101E26', '#3E0C05', ch) : froid ? (fini ? '#123448' : '#10242E') : fini ? COULEURS.panneauChaud : '#101E26';
  const lisere = chaud ? mix('#1A120C', '#3A0A04', ch) : COULEURS.encre;
  const couleurDing = chaud ? ROUGE_CHALEUR : froid ? BLEU_GLACE : COULEURS.jaune;
  // l'icône sautille tant que ça compte (jamais figée), sursaute au ding ; le sablier se RETOURNE au ding
  const saute = fini ? wobble(f, fin, -24, 3, 6) : -Math.round(px * 0.6 * Math.abs(Math.sin(f * 0.8)));
  const ecrIcone = fini ? wobbleCos(f, fin, 0.2, 3.4, 7) : 0.08 * Math.cos(f * 1.7);
  const retourne = icone === ICONE_SABLIER && fini ? kf(tf, [[0, 0], [8, 180, E.outBack]]) : 0;
  const rangsIcone = icone === ICONE_SABLIER ? sablierA(fini && tf >= 4 ? 0 : u) : icone;
  const tic = fini ? 0 : 0.035 * Math.abs(Math.sin(f * 1.3));
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {/* halo de chaleur derrière le panneau */}
      {chaud && ch > 0.05 ? (
        <div style={{ position: 'absolute', left: x - g.largeur, top: y - g.hauteur * 1.4, width: g.largeur * 2, height: g.hauteur * 2.8, borderRadius: '50%', background: `radial-gradient(ellipse, rgba(255,80,30,${0.55 * ch}) 0%, rgba(255,120,40,${0.25 * ch}) 35%, rgba(255,120,40,0) 68%)`, opacity: echS }} />
      ) : null}
      {/* air qui tremble au-dessus du panneau (chaud) */}
      {chaud && ch > 0.1 ? (
        <svg width={W} height={H} style={{ position: 'absolute', inset: 0, overflow: 'visible', opacity: Math.min(1, ch * 1.4) * echS }}>
          {[-0.32, -0.1, 0.12, 0.34].map((k, i) => {
            const x0 = x + k * g.largeur;
            const y0 = y - g.hauteur / 2 - 18;
            const hh = 70 + 50 * ch;
            const ph = f * 0.35 + i * 1.7;
            const d = Array.from({ length: 9 }, (_, j) => {
              const yy = y0 - (j / 8) * hh;
              const xx = x0 + Math.sin(ph + j * 0.9) * 10 * ch;
              return `${j === 0 ? 'M' : 'L'}${xx.toFixed(1)} ${yy.toFixed(1)}`;
            }).join(' ');
            return <path key={i} d={d} fill="none" stroke={i % 2 ? '#FFD08A' : '#FF8A4A'} strokeWidth={6} strokeLinecap="round" opacity={0.75 - 0.15 * i} />;
          })}
        </svg>
      ) : null}
      {fini ? (
        <div style={{ position: 'absolute', inset: 0, opacity: echS }}>
          <div style={{ position: 'absolute', left: x - 480, top: y - 480, width: 960, height: 960, borderRadius: '50%', background: chaud ? 'radial-gradient(circle, rgba(255,120,70,0.9) 0%, rgba(255,70,30,0.5) 28%, rgba(255,60,20,0.16) 52%, rgba(255,60,20,0) 70%)' : froid ? 'radial-gradient(circle, rgba(220,250,255,0.9) 0%, rgba(140,225,255,0.5) 28%, rgba(120,210,255,0.16) 52%, rgba(120,210,255,0) 70%)' : 'radial-gradient(circle, rgba(255,236,160,0.9) 0%, rgba(255,205,80,0.5) 28%, rgba(255,190,60,0.16) 52%, rgba(255,190,60,0) 70%)', opacity: 0.25 + 0.75 * Math.exp(-tf / 5), transform: `scale(${kf(tf, [[0, 0.35], [6, 1.1, E.out], [16, 0.9, E.inOut]])})` }} />
          {tf < 14 ? (
            <svg width={W} height={H} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
              <rect x={x - (230 + tf * 22)} y={y - (230 + tf * 22)} width={2 * (230 + tf * 22)} height={2 * (230 + tf * 22)} fill="none" stroke={couleurDing} strokeWidth={Math.max(1, 12 - tf * 0.8)} opacity={0.9 * (1 - tf / 14)} transform={`rotate(45 ${x} ${y})`} />
            </svg>
          ) : null}
          <Eclats x={x} y={y} t={tf} n={14} rayon={420} graine={nom.length * 17} couleurs={[couleurDing, COULEURS.blanc, chaud ? '#FFB347' : froid ? '#D8F6FF' : COULEURS.jaune]} />
          {tf < 8 ? <AbsoluteFill style={{ background: froid ? '#E6FAFF' : '#FFF4C8', opacity: 0.2 * Math.exp(-tf / 2.2) }} /> : null}
        </div>
      ) : null}
      <div style={{ position: 'absolute', left: x + tx, top: y + ty, transform: `translate(-50%, -50%) translateY(${noise(`${nom}Y`, f / 18) * 3}px) rotate(${noise(`${nom}R`, f / 26) * 0.8}deg) scale(${pop * echS * (1 + flash * 0.6 + tic)}, ${pop * echS * (1 - flash + tic)})`, transformOrigin: '50% 60%' }}>
        <div style={{ position: 'relative' }}>
          <div style={{ position: 'absolute', inset: 0, transform: 'translate(7px, 7px)', background: 'rgba(20,12,6,0.5)', clipPath: coinsPixel(6) }} />
          <div style={{ position: 'relative', background: lisere, padding: 5, clipPath: coinsPixel(6) }}>
            <div style={{ background: fond, boxShadow: `inset 0 5px 0 rgba(255,255,255,0.14), inset 0 -6px 0 rgba(0,0,0,0.35)${froid ? ', inset 0 0 0 6px rgba(190,240,255,0.35)' : ''}${chaud ? `, inset 0 0 ${Math.round(30 * ch)}px rgba(255,90,30,${0.6 * ch})` : ''}`, padding: `${g.padY}px ${g.padX}px`, clipPath: coinsPixel(4) }}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: Math.round(px * 1.1) }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: g.ecart, height: g.hLigne }}>
                  <div style={{ transform: `translateY(${saute}px) rotate(${retourne}deg) scale(${1 + ecrIcone * 0.6}, ${1 - ecrIcone})`, transformOrigin: '50% 60%' }}>
                    <Pixels rangs={rangsIcone} px={g.pxIcone} couleurs={teintes} />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'flex-end', gap: Math.round(px * 2.2) }}>
                    <div style={{ width: g.largNombre, display: 'flex', justifyContent: 'flex-end', whiteSpace: 'nowrap' }}>
                      <Lettres texte={milliers(n)} {...traitPanneau(px, couleurNombre)} />
                    </div>
                    {suffixe ? <Lettres texte={suffixe} {...traitPanneau(g.pxS, fini ? couleurNombre : COULEURS.blanc)} /> : null}
                  </div>
                </div>
                {mention ? (
                  <div style={{ width: g.interieur, height: g.hMention, background: froid ? '#E8FAFF' : CREME, boxShadow: `inset 0 4px 0 #FFFFFF, inset 0 -5px 0 ${froid ? '#9FCFE2' : '#D9C48E'}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Lettres texte={mention} {...traitEncre(pxQuiTient(mention, g.pxMention, g.interieur - 24))} />
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>
      {/* givre : petites bouffées de vapeur froide qui coulent du pain de glace */}
      {froid
        ? Array.from({ length: 5 }, (_, i) => {
            const periode = 34;
            const t = (((f - debut + i * 7) % periode) + periode) % periode;
            const a = t / periode;
            const x0 = x - g.largeur / 2 + g.padX + 5 + g.pxIcone * (2 + 2 * i);
            const y0 = y - g.hauteur / 2 + g.padY + 5 + g.hLigne * 0.85;
            const s = 14 + 22 * a;
            return <div key={i} style={{ position: 'absolute', left: x0 - s / 2 + Math.sin(a * 5 + i) * 8, top: y0 + a * 70, width: s, height: s, background: 'rgba(235,250,255,0.75)', opacity: pop * echS * 0.7 * Math.sin(Math.PI * a), borderRadius: 3 }} />;
          })
        : null}
    </AbsoluteFill>
  );
};

export type CompteurAnneesProps = {
  f: number;
  /** le compteur apparaît (pop) */
  debut: number;
  /** il atteint `total` et CLAQUE (ding rouge si chaud, jaune sinon) ; le sablier se retourne */
  fin: number;
  /** nombre final (défaut 125) et de départ (défaut 1) */
  total?: number;
  de?: number;
  /** années PILOTÉES par le chapitre (ex. la chaleur du monolithe × 125) ; absent = montée régulière (départ franc, arrivée freinée) */
  valeur?: number;
  /** true (défaut) : le panneau ROUGIT, le nombre vire du blanc au rouge, l'air tremble au-dessus ; false = calme (S16) */
  chauffe?: boolean;
  /** défaut « ANS » */
  unite?: string;
  /** début de la sortie (8 images) ; absent = reste */
  sortie?: number;
  /** centre du panneau (défaut CX_UTILE, 420) */
  x?: number;
  y?: number;
  /** pixel des chiffres (défaut 14) */
  px?: number;
};
/**
 * S07 « 1 → 125 ANS » (chauffe) et S16 « 1 → 90 ANS » (`total={TEXTES.S16.total} chauffe={false}`) : sablier qui se vide
 * puis se retourne au ding, nombre + « ANS ». ≈ 640 × 190 à px 14 (`boiteCompteurAnnees()`).
 */
export const CompteurAnnees: React.FC<CompteurAnneesProps> = ({ total = TEXTES.S07.total, de = TEXTES.S07.de, chauffe = true, unite = TEXTES.S07.unite, x = CX_UTILE, y = 420, px = 14, ...r }) => (
  <PanneauCompteur {...r} total={total} de={de} x={x} y={y} px={px} icone={ICONE_SABLIER} teintes={TEINTES_SABLIER} suffixe={unite} ambiance={chauffe ? 'chaud' : 'calme'} nom={chauffe ? 'anneesC' : 'annees'} />
);

export type CompteurGlaceProps = Omit<CompteurAnneesProps, 'chauffe' | 'unite'> & { /** plaque sous le nombre (défaut « T / JOUR ») */ mention?: string };
/**
 * S11 « 1 000 T / JOUR » : pain de glace qui fume de froid (vapeur qui coule), nombre 0 → 1 000 (espace des milliers),
 * plaque bleutée « T / JOUR » dessous ; ding bleu glacé à `fin`. ≈ 560 × 290 à px 14 (`boiteCompteurGlace()`).
 */
export const CompteurGlace: React.FC<CompteurGlaceProps> = ({ total = TEXTES.S11.tonnes, de = 0, mention = TEXTES.S11.mention, x = CX_UTILE, y = 420, px = 14, ...r }) => (
  <PanneauCompteur {...r} total={total} de={de} x={x} y={y} px={px} icone={ICONE_GLACE} teintes={TEINTES_GLACE} mention={mention} ambiance="froid" nom="glace" />
);

/** Encombrements (px écran), centrés sur (x, y). */
export function boiteCompteurAnnees(p: { px?: number; total?: number } = {}): { largeur: number; hauteur: number } {
  const g = geometriePanneau(p.px ?? 14, p.total ?? TEXTES.S07.total, ICONE_SABLIER, TEXTES.S07.unite);
  return { largeur: g.largeur, hauteur: g.hauteur };
}
export function boiteCompteurGlace(p: { px?: number } = {}): { largeur: number; hauteur: number } {
  const g = geometriePanneau(p.px ?? 14, TEXTES.S11.tonnes, ICONE_GLACE, undefined, TEXTES.S11.mention);
  return { largeur: g.largeur, hauteur: g.hauteur };
}
