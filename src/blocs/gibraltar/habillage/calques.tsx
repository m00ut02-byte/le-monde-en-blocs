import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, kf, noise, wobble, wobbleCos } from '../../../anim/motion';
import { LigneMetres as LigneMetresV5 } from '../../pont/habillage/index';
import { valeurCompteur } from '../../pont/habillage/index';
import { COULEURS, CX_UTILE, EtiquetteSurtitre, Fleche, LigneKm, clamp, clamp01, coinsPixel, milliers, traitEncre, traitPanneau } from '../../tunnel/habillage/index';
import type { PointEcran } from '../../tunnel/habillage/index';
import { Lettres, largeurLettres, pxQuiTient, unites } from './texte';
import { TEXTES } from './textes';

// Calques 2D de la vidéo « et si on bouchait le détroit de Gibraltar ? » (série ET SI… ?). Ton curieux et joueur, puis
// grandiose. Réglages des calques des vidéos 3 à 6 (importés, NON modifiés : LigneKm, Fleche, EtiquetteSurtitre, ligne
// de mesure v5) + dessins neufs : robinet pixel qui se ferme, panneau de mesure à icône animée (niveau qui baisse /
// monte, sablier), tampon à deux rangs, étiquette « × 1 000 AMAZONE », ligne « + DE 1 KM ».
// Tout est une fonction pure de f (image GLOBALE) ; positions en px écran (1080 × 1920) ; aucun import de timing.

const W = 1080;
const H = 1920;
const CREME = '#F6E7C1';
const ROUGE_TAMPON = '#C23426';
const BLEU_EAU = '#3C8FD0';
const BLEU_CLAIR = '#8FD3F5';

const h01 = (a: number, b: number, s = 0) => {
  const v = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Une grille de pixels : `cellules` = [x, y, couleur]. */
const Grille: React.FC<{ p: number; l: number; h: number; cellules: [number, number, string][]; style?: React.CSSProperties }> = ({ p, l, h, cellules, style }) => (
  <svg width={l * p} height={h * p} shapeRendering="crispEdges" style={{ display: 'block', flexShrink: 0, overflow: 'visible', ...style }}>
    {cellules.map(([x, y, c], i) => (
      <rect key={i} x={x * p} y={y * p} width={p + 0.3} height={p + 0.3} fill={c} />
    ))}
  </svg>
);
const motif = (lignes: readonly string[], teintes: Record<string, string>): [number, number, string][] =>
  lignes.flatMap((l, y) => [...l].flatMap((v, x) => (teintes[v] ? [[x, y, teintes[v]] as [number, number, string]] : [])));

/** Losange qui s'ouvre et petit flash au « ding » (t = images depuis le ding). */
const Ding: React.FC<{ x: number; y: number; t: number; couleur?: string; rayon?: number; flash?: boolean }> = ({ x, y, t, couleur = COULEURS.jaune, rayon = 150, flash = true }) => {
  if (t < 0 || t >= 12) return null;
  const r = rayon + t * 26;
  return (
    <>
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <rect x={x - r} y={y - r} width={2 * r} height={2 * r} fill="none" stroke={couleur} strokeWidth={Math.max(1, 12 - t)} opacity={0.85 * (1 - t / 12)} transform={`rotate(45 ${x} ${y})`} />
        {Array.from({ length: 10 }, (_, i) => {
          const a = (i / 10) * Math.PI * 2 + (h01(i, 7) - 0.5) * 0.5;
          const d = (rayon * 0.9 + (0.4 + 0.6 * h01(i, 9)) * rayon * 1.1) * (1 - Math.pow(1 - clamp01(t / 10), 3));
          const s = (10 + 8 * h01(i, 11)) * (1 - t / 12);
          return <rect key={i} x={x + Math.cos(a) * d - s / 2} y={y + Math.sin(a) * d - s / 2} width={s} height={s} fill={i % 2 ? COULEURS.blanc : couleur} stroke={COULEURS.encre} strokeWidth={3} />;
        })}
      </svg>
      {flash && t < 7 ? <AbsoluteFill style={{ background: '#FFF4C8', opacity: 0.16 * Math.exp(-t / 2) }} /> : null}
    </>
  );
};

/** Coque commune des panneaux : liseré clair, fond sombre, ombre portée, coins pixel. */
const Coque: React.FC<{ chaud: boolean; children: React.ReactNode; pad: string }> = ({ chaud, children, pad }) => (
  <div style={{ position: 'relative' }}>
    <div style={{ position: 'absolute', inset: 0, transform: 'translate(7px, 8px)', background: 'rgba(10,14,24,0.5)', clipPath: coinsPixel(6) }} />
    <div style={{ position: 'relative', background: chaud ? '#FFE9A6' : '#D9E6EE', padding: 5, clipPath: coinsPixel(6) }}>
      <div style={{ background: 'rgba(14,24,38,0.95)', boxShadow: 'inset 0 4px 0 rgba(255,255,255,0.08), inset 0 -5px 0 rgba(0,0,0,0.4)', padding: pad, clipPath: coinsPixel(4) }}>{children}</div>
    </div>
  </div>
);

// ---------------------------------------------------------------------------------------------
// 0) POSITIONS PAR DÉFAUT
// ---------------------------------------------------------------------------------------------

/** Positions par défaut des calques fixes (px écran). Tout dans le HAUT (y ≤ 560) sauf les deux lignes qui suivent la 3D. */
export const POSITIONS_DEFAUT = {
  /** S02 : tracé de la ligne 14 KM (du nord au sud du goulet, à gauche de la maquette) ; panneau auto au-dessus */
  ligne14Km: { points: [{ x: 230, y: 760 }, { x: 250, y: 900 }] as PointEcran[] },
  /** S02 : centre du robinet */
  robinet: { x: 330, y: 430 },
  /** S03 : grosse flèche VAPEUR (de → vers), étiquette (milieu du BAS) ; petites flèches FLEUVES et leur étiquette */
  vapeur: { de: { x: 330, y: 680 }, vers: { x: 330, y: 370 }, etiquette: { x: 330, y: 350 } },
  fleuves: { fleches: [{ de: { x: 760, y: 420 }, vers: { x: 780, y: 580 } }, { de: { x: 880, y: 420 }, vers: { x: 860, y: 580 } }] as { de: PointEcran; vers: PointEcran }[], etiquette: { x: 820, y: 400 } },
  /** S04, S06, S11 : centres des panneaux de mesure */
  metreAn: { x: CX_UTILE, y: 400 },
  ans: { x: CX_UTILE, y: 400 },
  metreJour: { x: CX_UTILE, y: 400 },
  /** S07, S12 : centres des tampons */
  millions: { x: CX_UTILE, y: 430 },
  deuxAns: { x: CX_UTILE, y: 420 },
  /** S08 : tracé de la ligne « + DE 1 KM » (haut puis bas de la couche de sel) ; panneau auto au-dessus */
  ligneSel: { points: [{ x: 800, y: 880 }, { x: 800, y: 1110 }] as PointEcran[] },
  /** S10 : centre de l'étiquette × 1 000 AMAZONE */
  amazone: { x: CX_UTILE, y: 410 },
} as const;

// ---------------------------------------------------------------------------------------------
// 1) S02 : LIGNE « 14 KM » (LigneKm de la vidéo 6) et ROBINET pixel qui se ferme
// ---------------------------------------------------------------------------------------------

export type Ligne14KmProps = {
  f: number;
  /** la ligne se déroule de debut à fin (« 0 KM » → « 14 KM », CLAQUE à fin) */
  debut: number;
  fin: number;
  /** sortie (6 images) ; absent = reste */
  sortie?: number;
  /** tracé projeté (≥ 2 points, px écran ; peut bouger à chaque image) */
  points?: PointEcran[];
  /** milieu du BAS du panneau (défaut : centré au-dessus du tracé) */
  etiquette?: PointEcran;
  px?: number;
};
/** « 14 KM » : LigneKm (v6) réglée sur 14 km, 7 graduations (une tous les 2 km). */
export const Ligne14Km: React.FC<Ligne14KmProps> = ({ f, debut, fin, sortie, points = POSITIONS_DEFAUT.ligne14Km.points, etiquette, px = 10 }) => (
  <LigneKm f={f} debut={debut} fin={fin} sortie={sortie} points={points} etiquette={etiquette} km={TEXTES.S02.km} unite={TEXTES.S02.unite} graduations={7} px={px} />
);

export type IconeRobinetProps = {
  f: number;
  /** le panneau apparaît (pop), l'eau coule */
  debut: number;
  /** la poignée tourne (6 images) et l'eau s'arrête : image du « clac » */
  ferme: number;
  /** sortie (8 images) ; absent = reste */
  sortie?: number;
  x?: number;
  y?: number;
  /** pixel de l'icône (défaut 15 : ≈ 290 × 320 px) */
  p?: number;
};
// Robinet vu de côté (16 × 9) : P = plaque murale, m = métal, H = reflet, S = ombre du métal.
const ROBINET = [
  '................',
  '................',
  'PP..............',
  'PPmHHHHHHHHHH...',
  'PPmmmmmmmmmmmm..',
  'PPSSSSSSSSSmmm..',
  'PP........mmmS..',
  '..........mmmS..',
  '..........SSSS..',
];
const TEINTES_ROBINET: Record<string, string> = { P: '#7E8A96', m: '#C9D3DC', H: '#F2F7FA', S: '#7F8E9C' };

/** Robinet pixel : l'eau coule du bec, la poignée rouge pivote d'un quart de tour (vue de face → vue de bout), le filet se coupe, une dernière goutte tombe. */
export const IconeRobinet: React.FC<IconeRobinetProps> = ({ f, debut, ferme, sortie, x = POSITIONS_DEFAUT.robinet.x, y = POSITIONS_DEFAUT.robinet.y, p = 15 }) => {
  if (f < debut) return null;
  if (sortie !== undefined && f >= sortie + 8) return null;
  const pop = kf(f, [[debut, 0.5], [debut + 6, 1, E.outBack]]);
  const opa = kf(f, [[debut, 0], [debut + 3, 1, E.linear]]);
  const sortieK = sortie !== undefined ? kf(f, [[sortie, 1], [sortie + 2, 1.06, E.out], [sortie + 8, 0, E.in]]) : 1;
  const tour = kf(f, [[ferme - 6, 0], [ferme, 1, E.inOut]]);
  const ferme1 = f >= ferme;
  const clac = ferme1 ? wobbleCos(f, ferme, 0.2, 3.2, 7) : 0;
  const L = 16;
  const HT = 19; // 9 rangs de robinet + 10 rangs d'eau
  const cell: [number, number, string][] = motif(ROBINET, TEINTES_ROBINET);
  // filet d'eau (colonnes 11-12, du rang 9 au rang 17) ; après la fermeture, le bas du filet tombe et se vide
  const tf = f - ferme;
  const chute = ferme1 ? Math.floor(tf * 1.6) : 0;
  const hautFilet = 9 + chute;
  for (let r = hautFilet; r <= 17; r++) {
    const clair = (r + Math.floor(f * 0.8)) % 3 === 0;
    cell.push([11, r, clair ? BLEU_CLAIR : BLEU_EAU], [12, r, clair ? BLEU_EAU : BLEU_CLAIR]);
  }
  // éclaboussures au pied du filet tant qu'il coule
  if (hautFilet <= 17) {
    const k = Math.floor(f / 3) % 2;
    cell.push([9 + k, 18, BLEU_CLAIR], [14 - k, 18, BLEU_CLAIR], [10, 17 - k, BLEU_EAU], [13, 17 - k, BLEU_EAU]);
  }
  // une dernière goutte se forme au bec, puis tombe
  if (ferme1 && tf >= 6 && tf < 20) {
    const g = tf < 11 ? 9 : 9 + Math.floor((tf - 11) * 1.3);
    if (g <= 18) cell.push([11, g, BLEU_CLAIR], [12, g, BLEU_EAU]);
  }
  // poignée : tige (rangs 1-2) et barre rouge (rang 0) qui se raccourcit en tournant
  const largBarre = 7 * (1 - tour) + 2 * tour;
  const souffle = noise('robinet', f / 18) * 3;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', left: x, top: y, opacity: opa * Math.min(1, sortieK), transform: `translate(-50%, -50%) translateY(${souffle}px) scale(${pop * sortieK * (1 + clac * 0.4)}, ${pop * sortieK * (1 - clac * 0.6)})`, transformOrigin: '50% 70%' }}>
        <Coque chaud={ferme1 && tf < 14} pad={`${Math.round(p * 1.2)}px ${Math.round(p * 1.6)}px ${Math.round(p * 0.6)}px`}>
          <div style={{ position: 'relative', width: L * p, height: HT * p }}>
            <Grille p={p} l={L} h={HT} cellules={cell} />
            {/* tige de la poignée */}
            <div style={{ position: 'absolute', left: 6 * p, top: 1 * p, width: 2 * p, height: 2 * p, background: '#9AA7B3', boxShadow: `inset ${-Math.round(p * 0.5)}px 0 0 #6F7C88` }} />
            {/* barre rouge : vue de face (7 pixels) → vue de bout (2 pixels) */}
            <div style={{ position: 'absolute', left: 7 * p - (largBarre * p) / 2, top: 0, width: largBarre * p, height: 1.4 * p, background: '#D8402F', boxShadow: `inset 0 ${Math.round(p * 0.35)}px 0 #FF8A6E, inset 0 ${-Math.round(p * 0.3)}px 0 #8E2116`, transform: `rotate(${ferme1 ? wobble(f, ferme, 8, 3, 6) : 0}deg)` }} />
          </div>
        </Coque>
      </div>
      {ferme1 ? <Ding x={x} y={y} t={tf} couleur={COULEURS.rouge} rayon={140} flash={false} /> : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// 2) S03 : FLÈCHES « VAPEUR » (grosse, vers le haut) et « FLEUVES » (petites)
// ---------------------------------------------------------------------------------------------

export type FlechesEvaporationProps = {
  f: number;
  /** la grosse flèche jaillit (touche à + 5) et « VAPEUR » se pose */
  debutVapeur: number;
  /** les petites flèches jaillissent l'une après l'autre et « FLEUVES » se pose */
  debutFleuves: number;
  /** sortie ; absent = restent */
  fin?: number;
  vapeur?: { de: PointEcran; vers: PointEcran; etiquette?: PointEcran };
  fleuves?: { fleches: { de: PointEcran; vers: PointEcran }[]; etiquette?: PointEcran };
};
/** Grosse flèche crème « VAPEUR » vers le haut (épaisseur 34), deux petites flèches bleues « FLEUVES » (épaisseur 9) : le déséquilibre se voit. */
export const FlechesEvaporation: React.FC<FlechesEvaporationProps> = ({ f, debutVapeur, debutFleuves, fin, vapeur = POSITIONS_DEFAUT.vapeur, fleuves = POSITIONS_DEFAUT.fleuves }) => {
  const ev = vapeur.etiquette ?? { x: vapeur.vers.x, y: vapeur.vers.y - 10 };
  const ef = fleuves.etiquette ?? POSITIONS_DEFAUT.fleuves.etiquette;
  // la vapeur « respire » : la grosse flèche monte un peu, sans arrêt
  const monte = f >= debutVapeur ? Math.sin((f - debutVapeur) / 6) * 6 : 0;
  return (
    <>
      <Fleche f={f} de={{ x: vapeur.de.x, y: vapeur.de.y + monte }} vers={{ x: vapeur.vers.x, y: vapeur.vers.y + monte }} debut={debutVapeur} fin={fin} couleur="#F4F1E6" epaisseur={34} marge={10} />
      <EtiquetteSurtitre f={f} x={ev.x} y={ev.y} debut={debutVapeur + 3} fin={fin} lignes={TEXTES.S03.vapeur} px={10} couleur={COULEURS.blanc} entree="pop" />
      {fleuves.fleches.map((fl, i) => (
        <Fleche key={i} f={f} de={fl.de} vers={fl.vers} debut={debutFleuves + i * 4} fin={fin} couleur={BLEU_CLAIR} epaisseur={9} marge={8} graine={i + 1} />
      ))}
      <EtiquetteSurtitre f={f} x={ef.x} y={ef.y} debut={debutFleuves + 2} fin={fin} lignes={TEXTES.S03.fleuves} px={6} couleur={BLEU_CLAIR} entree="pop" />
    </>
  );
};

// ---------------------------------------------------------------------------------------------
// 3) PANNEAUX DE MESURE à icône animée : S04 « −1 M / AN », S06 « ≈ 1 000 ANS », S11 « +10 M / JOUR »
// ---------------------------------------------------------------------------------------------

/** Quai (pierre) et eau : le niveau baisse (ou monte) ; algues découvertes au-dessus de l'eau qui baisse. 10 × 11. */
const IconeNiveau: React.FC<{ p: number; u: number; sens: 'baisse' | 'monte'; f: number }> = ({ p, u, sens, f }) => {
  const c: [number, number, string][] = [];
  const niv = sens === 'baisse' ? 2 + Math.round(clamp01(u) * 6) : 8 - Math.round(clamp01(u) * 6);
  for (let y = 0; y < 11; y++) {
    c.push([0, y, (y + 1) % 4 === 0 ? '#857D70' : '#B9B2A4'], [1, y, y % 4 === 1 ? '#857D70' : '#CFC8B8'], [2, y, '#A39B8C']);
    if (y % 2 === 0) c.push([3, y, '#F4F1E6']);
  }
  if (sens === 'baisse') for (let y = 2; y < niv; y++) c.push([2, y, '#5E7A3A']);
  for (let y = niv; y < 11; y++) for (let x = 3; x < 10; x++) c.push([x, y, y === niv ? ((x + Math.floor(f / 4)) % 3 === 0 ? '#FFFFFF' : BLEU_CLAIR) : y > 8 ? '#2B6FA8' : BLEU_EAU]);
  // flèche jaune qui pousse dans le sens du mouvement
  const fl = sens === 'baisse' ? ['.##.', '.##.', '####', '.##.'] : ['.##.', '####', '.##.', '.##.'];
  const dy = Math.round(Math.abs(Math.sin(f / 5)) * 1.4) * (sens === 'baisse' ? 1 : -1);
  const y0 = (sens === 'baisse' ? niv - 5 : niv - 5) + dy;
  fl.forEach((l, j) => [...l].forEach((v, i) => v === '#' && y0 + j >= 0 && c.push([5 + i, y0 + j, COULEURS.jaune])));
  return <Grille p={p} l={10} h={11} cellules={c} />;
};

/** Sablier (9 × 13) : le sable du haut se vide dans le bas (u 0 → 1), filet au col tant qu'il coule. */
const IconeSablier: React.FC<{ p: number; u: number; f: number }> = ({ p, u, f }) => {
  const c: [number, number, string][] = [];
  const BOIS = '#9A6431';
  const VERRE = 'rgba(200,232,244,0.35)';
  const SABLE = '#F2C14E';
  for (let x = 0; x < 9; x++) c.push([x, 0, BOIS], [x, 12, BOIS]);
  const larg = [7, 7, 5, 3, 1, 1, 1, 3, 5, 7, 7]; // rangs 1 à 11
  const k = clamp01(u);
  const hautPlein = Math.round((1 - k) * 4); // rangs de sable en haut (de 4 à 0), posés au fond du bulbe
  const basPlein = Math.round(k * 4);
  larg.forEach((w, i) => {
    const y = i + 1;
    const x0 = (9 - w) / 2;
    for (let x = x0; x < x0 + w; x++) {
      const sable = (y >= 5 - hautPlein && y <= 4 && y >= 1) || (y >= 12 - basPlein && y <= 11);
      c.push([x, y, sable ? SABLE : VERRE]);
    }
  });
  if (k < 1) for (let y = 5; y < 12 - basPlein; y++) if ((y + Math.floor(f / 2)) % 2 === 0) c.push([4, y, SABLE]);
  return <Grille p={p} l={9} h={13} cellules={c} />;
};

type PanneauMesureProps = {
  f: number;
  debut: number;
  fin: number;
  sortie?: number;
  x: number;
  y: number;
  px: number;
  avant: string;
  total: number;
  apres: string;
  /** true = le nombre défile de 0 à total (chiffres fixes) ; false = posé d'emblée */
  compte: boolean;
  valeur?: number;
  icone: (u: number) => React.ReactNode;
  /** largeur de l'icône en px (pour la mise en page) */
  nom: string;
};

/** Icône animée + « avant » + nombre (cases fixes) + « après » (crème). Pop à debut, CLAQUE à fin (jaune, losange). */
const PanneauMesure: React.FC<PanneauMesureProps> = ({ f, debut, fin, sortie, x, y, px, avant, total, apres, compte, valeur, icone, nom }) => {
  if (f < debut) return null;
  if (sortie !== undefined && f >= sortie + 8) return null;
  const fini = f >= fin;
  const v = !compte || fini ? total : Math.max(0, Math.min(total, valeur ?? valeurCompteur(f, debut, fin, total)));
  const gabarit = milliers(total);
  const affiche = milliers(Math.floor(v + 1e-6)).padStart(gabarit.length, ' ');
  const caseChiffre = (unites('0') + 1) * px;
  const caseEspace = Math.round(2.5 * px);
  const entree = kf(f, [[debut, 0.6], [debut + 6, 1, E.outBack]]);
  const opaE = kf(f, [[debut, 0], [debut + 3, 1, E.linear]]);
  const sortieK = sortie !== undefined ? kf(f, [[sortie, 1], [sortie + 2, 1.06, E.out], [sortie + 8, 0, E.in]]) : 1;
  const ding = fini ? wobbleCos(f, fin, 0.22, 3.2, 7) : 0;
  const souffle = noise(`mes${nom}`, f / 18) * 3;
  const couleurNb = fini ? COULEURS.jaune : COULEURS.blanc;
  const u = clamp01((f - debut) / Math.max(1, fin - debut + 24));
  const av = avant.trim();
  const ap = apres.trim();
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {fini ? <Ding x={x} y={y} t={f - fin} /> : null}
      <div style={{ position: 'absolute', left: x, top: y, opacity: opaE * Math.min(1, sortieK), transform: `translate(-50%, -50%) translateY(${souffle}px) scale(${entree * sortieK * (1 + ding * 0.4)}, ${entree * sortieK * (1 - ding * 0.6)})`, transformOrigin: '50% 70%' }}>
        <Coque chaud={fini} pad={`${Math.round(px * 1.6)}px ${Math.round(px * 2.2)}px`}>
          <div style={{ display: 'flex', alignItems: 'center', gap: Math.round(px * 2) }}>
            {icone(u)}
            <div style={{ display: 'flex', alignItems: 'flex-end' }}>
              {av ? <Lettres texte={av} {...traitPanneau(px, couleurNb)} style={{ marginRight: avant.endsWith(' ') ? Math.round(px * 3) : Math.round(px * 0.6) }} /> : null}
              {[...affiche].map((ch, i) => (
                <div key={i} style={{ width: gabarit[i] === ' ' ? caseEspace : caseChiffre, display: 'flex', justifyContent: 'center' }}>
                  {ch === ' ' ? null : <Lettres texte={ch} {...traitPanneau(px, couleurNb)} />}
                </div>
              ))}
              {ap ? <Lettres texte={ap} {...traitPanneau(px, CREME)} style={{ marginLeft: Math.round(px * 3) }} /> : null}
            </div>
          </div>
        </Coque>
      </div>
    </AbsoluteFill>
  );
};

export type CompteurMesureProps = {
  f: number;
  /** le panneau apparaît (pop) ; le nombre défile (sauf S04, posé d'emblée) */
  debut: number;
  /** CLAQUE (jaune, losange, petit flash) */
  fin: number;
  /** valeur continue imposée ; absent = défilé régulier */
  valeur?: number;
  /** début de la sortie (8 images) ; absent = reste */
  sortie?: number;
  x?: number;
  y?: number;
  /** pixel de lettre (défaut 10 ; 9 pour +10 M / JOUR) */
  px?: number;
};
/** S04 « −1 M / AN » : quai et eau qui baisse, flèche jaune vers le bas. ≈ 700 × 190 px. */
export const CompteurMetreAn: React.FC<CompteurMesureProps> = ({ x = POSITIONS_DEFAUT.metreAn.x, y = POSITIONS_DEFAUT.metreAn.y, px = 10, ...r }) => (
  <PanneauMesure {...r} x={x} y={y} px={px} avant={TEXTES.S04.avant} total={TEXTES.S04.total} apres={TEXTES.S04.apres} compte={false} nom="an" icone={(u) => <IconeNiveau p={Math.round(px * 1.1)} u={u} sens="baisse" f={r.f} />} />
);
/** S06 « ≈ 1 000 ANS » : sablier qui se vide, le nombre défile 0 → 1 000. ≈ 700 × 200 px. */
export const CompteurAns: React.FC<CompteurMesureProps> = ({ x = POSITIONS_DEFAUT.ans.x, y = POSITIONS_DEFAUT.ans.y, px = 10, ...r }) => (
  <PanneauMesure {...r} x={x} y={y} px={px} avant={TEXTES.S06.avant} total={TEXTES.S06.total} apres={TEXTES.S06.apres} compte nom="ans" icone={(u) => <IconeSablier p={Math.round(px * 1.0)} u={u} f={r.f} />} />
);
/** S11 « +10 M / JOUR » : quai et eau qui monte, flèche jaune vers le haut, le nombre défile 0 → 10. ≈ 760 × 190 px. */
export const CompteurMetreJour: React.FC<CompteurMesureProps> = ({ x = POSITIONS_DEFAUT.metreJour.x, y = POSITIONS_DEFAUT.metreJour.y, px = 9, ...r }) => (
  <PanneauMesure {...r} x={x} y={y} px={px} avant={TEXTES.S11.avant} total={TEXTES.S11.total} apres={TEXTES.S11.apres} compte nom="jour" icone={(u) => <IconeNiveau p={Math.round(px * 1.15)} u={u} sens="monte" f={r.f} />} />
);

// ---------------------------------------------------------------------------------------------
// 4) TAMPONS À L'ENCRE (dessin de TamponEncre v3, lettrage Gibraltar, un ou deux rangs) : S07, S12
// ---------------------------------------------------------------------------------------------

/** Images entre `debut` et le claquement d'un tampon (comme la vidéo 3). */
export const TAMPON_CLAQUE_G = 5;

export type TamponGibraltarProps = {
  f: number;
  /** il claque à debut + TAMPON_CLAQUE_G (5) */
  debut: number;
  fin?: number;
  x?: number;
  y?: number;
  px?: number;
  rot?: number;
  /** un rang par élément */
  rangs?: readonly string[];
  largeurMax?: number;
};
const Tampon: React.FC<Required<Omit<TamponGibraltarProps, 'fin'>> & { fin?: number }> = ({ f, debut, fin, x, y, px, rot, rangs, largeurMax }) => {
  if (f < debut) return null;
  if (fin !== undefined && f >= fin + 8) return null;
  const imp = debut + TAMPON_CLAQUE_G;
  const p = Math.min(...rangs.map((r) => pxQuiTient(r, px, largeurMax)));
  const plaque = kf(f, [[debut, 2.4], [imp, 1, E.inQuad]]);
  const opa = kf(f, [[debut, 0], [debut + 2, 1, E.linear]]);
  const ecr = f >= imp ? wobbleCos(f, imp, 0.28, 2.8, 6.5) : 0;
  const r = f >= imp ? rot + wobble(f, imp, 7, 2.2, 5) : rot - 10 + 10 * clamp01((f - debut) / TAMPON_CLAQUE_G);
  const sortie = fin !== undefined ? kf(f, [[fin, 1], [fin + 2, 1.08, E.out], [fin + 8, 0, E.in]]) : 1;
  const flotte = f >= imp + 10 ? noise(`tamponG${rangs[0]}`, f / 18) * 3 : 0;
  const filet = Math.max(4, Math.round(p * 0.6));
  const padX = Math.round(p * 2.6);
  const padY = Math.round(p * 2);
  const accent = (t: string) => /[ÀÉÈÊÎÔÂÙÛ]/.test(t);
  const largeur = Math.max(...rangs.map((t) => largeurLettres(t, p))) + 2 * (padX + 2 * filet + 6);
  const hauteur = rangs.length * 7 * p + 2 * (padY + 2 * filet + 6);
  const tf = f - imp;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {tf >= 0 && tf < 10 ? (
        <svg width={W} height={H} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
          <rect x={x - largeur / 2 - tf * 14} y={y - hauteur / 2 - tf * 14} width={largeur + tf * 28} height={hauteur + tf * 28} fill="none" stroke={ROUGE_TAMPON} strokeWidth={Math.max(1, 10 - tf)} opacity={0.75 * (1 - tf / 10)} transform={`rotate(${rot} ${x} ${y})`} />
        </svg>
      ) : null}
      <div style={{ position: 'absolute', left: x, top: y + flotte, opacity: opa, transform: `translate(-50%, -50%) rotate(${r}deg) scale(${plaque * sortie * (1 + ecr * 0.6)}, ${plaque * sortie * (1 - ecr)})` }}>
        <div style={{ position: 'absolute', inset: 0, transform: 'translate(8px, 8px)', background: 'rgba(20,12,6,0.45)', clipPath: coinsPixel(8) }} />
        <div style={{ position: 'relative', background: COULEURS.encre, padding: 6, clipPath: coinsPixel(8) }}>
          <div style={{ position: 'relative', background: CREME, boxShadow: 'inset 0 5px 0 #FFFFFF, inset 0 -6px 0 #D9C48E', padding: filet, clipPath: coinsPixel(5) }}>
            <div style={{ border: `${filet}px solid ${ROUGE_TAMPON}`, padding: `${padY}px ${padX}px`, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              {rangs.map((t, i) => (
                <Lettres key={i} texte={t} {...traitEncre(p)} couleur={ROUGE_TAMPON} style={{ marginTop: i === 0 ? (accent(t) ? Math.round(p * 2) : 0) : accent(t) ? Math.round(p * 3.4) : Math.round(p * 1.6) }} />
              ))}
            </div>
            {Array.from({ length: 9 }, (_, i) => (
              <div key={i} style={{ position: 'absolute', left: `${4 + Math.floor(h01(i, 17) * 90)}%`, top: h01(i, 19) > 0.5 ? filet : undefined, bottom: h01(i, 19) > 0.5 ? undefined : filet, width: filet * (1 + Math.floor(h01(i, 23) * 3)), height: filet, background: CREME }} />
            ))}
          </div>
        </div>
      </div>
      {tf >= 0 ? <Ding x={x} y={y} t={tf} couleur={ROUGE_TAMPON} rayon={Math.max(220, largeur * 0.55)} flash={false} /> : null}
    </AbsoluteFill>
  );
};
/** S07 « −6 MILLIONS / D'ANNÉES » : tampon d'encre rouge sur deux rangs, de travers (−6°). ≈ 760 × 330 px. */
export const TamponMillions: React.FC<TamponGibraltarProps> = ({ x = POSITIONS_DEFAUT.millions.x, y = POSITIONS_DEFAUT.millions.y, px = 12, rot = -6, rangs = TEXTES.S07.rangs, largeurMax = 700, ...r }) => (
  <Tampon {...r} x={x} y={y} px={px} rot={rot} rangs={rangs} largeurMax={largeurMax} />
);
/** S12 « < 2 ANS » : tampon d'encre rouge, un rang, gros (px 16), de travers (+5°). */
export const TamponDeuxAns: React.FC<TamponGibraltarProps> = ({ x = POSITIONS_DEFAUT.deuxAns.x, y = POSITIONS_DEFAUT.deuxAns.y, px = 16, rot = 5, rangs = [TEXTES.S12.ans], largeurMax = 700, ...r }) => (
  <Tampon {...r} x={x} y={y} px={px} rot={rot} rangs={rangs} largeurMax={largeurMax} />
);

// ---------------------------------------------------------------------------------------------
// 5) S08 : LIGNE « + DE 1 KM » (tracé v5 + panneau neuf, comme LigneKm de la vidéo 6)
// ---------------------------------------------------------------------------------------------

export type LigneSelProps = {
  f: number;
  /** la ligne se déroule de debut à fin (haut → bas de la couche), le panneau CLAQUE à fin */
  debut: number;
  fin: number;
  sortie?: number;
  /** tracé projeté (haut puis bas de la couche de sel ; ≥ 2 points, px écran ; peut bouger à chaque image) */
  points?: PointEcran[];
  /** milieu du BAS du panneau (défaut : centré au-dessus du tracé) */
  etiquette?: PointEcran;
  px?: number;
};
/** Ligne de mesure jaune le long de l'épaisseur du sel (8 graduations) ; panneau « + DE 1 KM » posé dès le début, il claque à fin. */
export const LigneSel: React.FC<LigneSelProps> = ({ f, debut, fin, sortie, points = POSITIONS_DEFAUT.ligneSel.points, etiquette, px = 10 }) => {
  if (f < debut || points.length < 2) return null;
  if (sortie !== undefined && f >= sortie + 6) return null;
  const fini = f >= fin;
  const texte = TEXTES.S08.sel;
  const relief = traitPanneau(px, '').relief ?? 0;
  const largTexte = largeurLettres(texte, px) + relief;
  const padX = Math.round(px * 2.8);
  const largeur = largTexte + 2 * padX + 10;
  const xs = points.map((q) => q.x);
  const ys = points.map((q) => q.y);
  const voulu = etiquette ?? { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: Math.min(...ys) - 54 };
  const ex = clamp(voulu.x, 56 + largeur / 2, W - 140 - largeur / 2);
  const pop = kf(f, [[debut, 0], [debut + 6, 1, E.outBack]]);
  const ecr = fini ? wobbleCos(f, fin, 0.24, 3, 6.5) : 0;
  const echS = sortie !== undefined ? kf(f, [[sortie, 1], [sortie + 2, 1.08, E.out], [sortie + 6, 0, E.in]]) : 1;
  return (
    <>
      <LigneMetresV5 f={f} points={points} debut={debut} fin={fin} sortie={sortie} texte="KM" etiquette={{ x: W / 2, y: -900 }} graduations={8} px={px} />
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        <div style={{ position: 'absolute', left: ex, top: voulu.y + noise('sel', f / 17) * 3, width: largeur, marginLeft: -largeur / 2, transform: `translateY(-100%) rotate(${fini ? wobble(f, fin, 4, 2.4, 6) : 0}deg) scale(${pop * echS * (1 + ecr * 0.6)}, ${pop * echS * (1 - ecr)})`, transformOrigin: '50% 100%' }}>
          <div style={{ position: 'relative' }}>
            <div style={{ position: 'absolute', inset: 0, transform: 'translate(7px, 7px)', background: 'rgba(20,12,6,0.5)', clipPath: coinsPixel(6) }} />
            <div style={{ position: 'relative', background: COULEURS.encre, padding: 5, clipPath: coinsPixel(6) }}>
              <div style={{ background: fini ? COULEURS.panneauChaud : COULEURS.panneau, boxShadow: 'inset 0 5px 0 rgba(255,255,255,0.14), inset 0 -6px 0 rgba(0,0,0,0.35)', padding: `${Math.round(px * 2.6)}px ${padX}px`, clipPath: coinsPixel(4) }}>
                <div style={{ width: largTexte, display: 'flex', justifyContent: 'center', whiteSpace: 'nowrap' }}>
                  <Lettres texte={texte} {...traitPanneau(px, fini ? COULEURS.jaune : COULEURS.blanc)} />
                </div>
              </div>
            </div>
          </div>
        </div>
        {fini ? <Ding x={ex} y={voulu.y - 60} t={f - fin} rayon={largeur * 0.4} flash={false} /> : null}
      </AbsoluteFill>
    </>
  );
};

// ---------------------------------------------------------------------------------------------
// 6) S10 : ÉTIQUETTE « × 1 000 » + bandeau « AMAZONE »
// ---------------------------------------------------------------------------------------------

export type EtiquetteAmazoneProps = {
  f: number;
  /** « × 1 000 » jaillit (pop) et CLAQUE à debut + 6 */
  debut: number;
  /** le bandeau crème « AMAZONE » se plaque (défaut debut + 8) */
  mentionDebut?: number;
  sortie?: number;
  x?: number;
  y?: number;
  /** pixel de lettre de « × 1 000 » (défaut 17) */
  px?: number;
};
/** Gros « × 1 000 » jaune sur panneau sombre, bandeau crème « AMAZONE » dessous ; petites vagues pixel qui défilent. ≈ 640 × 300 px. */
export const EtiquetteAmazone: React.FC<EtiquetteAmazoneProps> = ({ f, debut, mentionDebut, sortie, x = POSITIONS_DEFAUT.amazone.x, y = POSITIONS_DEFAUT.amazone.y, px = 17 }) => {
  if (f < debut) return null;
  if (sortie !== undefined && f >= sortie + 8) return null;
  const choc = debut + 6;
  const tm = mentionDebut ?? debut + 8;
  const pop = kf(f, [[debut, 0.3], [choc, 1, E.outBack]]);
  const opa = kf(f, [[debut, 0], [debut + 3, 1, E.linear]]);
  const ecr = f >= choc ? wobbleCos(f, choc, 0.24, 3.2, 7) : 0;
  const sortieK = sortie !== undefined ? kf(f, [[sortie, 1], [sortie + 2, 1.06, E.out], [sortie + 8, 0, E.in]]) : 1;
  const plaque = kf(f, [[tm, 1.35], [tm + 4, 1, E.outBack]]);
  const ecrM = f >= tm ? wobbleCos(f, tm + 2, 0.18, 3, 7) : 0;
  const tremble = f >= choc ? noise('amz', f / 2.5) * 2.2 : 0;
  const pM = Math.round(px * 0.55);
  const largFois = largeurLettres(TEXTES.S10.fois, px);
  const vagues: [number, number, string][] = [];
  const nV = Math.max(8, Math.floor(largFois / pM / 1.2));
  for (let i = 0; i < nV; i++) {
    const ph = (i + Math.floor(f / 2)) % 4;
    vagues.push([i, ph === 0 ? 0 : 1, ph === 0 ? '#FFFFFF' : BLEU_CLAIR], [i, 2, BLEU_EAU]);
  }
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <Ding x={x} y={y} t={f - choc} rayon={170} />
      <div style={{ position: 'absolute', left: x + tremble, top: y, opacity: opa * Math.min(1, sortieK), transform: `translate(-50%, -50%) scale(${pop * sortieK * (1 + ecr * 0.5)}, ${pop * sortieK * (1 - ecr)})`, transformOrigin: '50% 70%' }}>
        <Coque chaud={f >= choc && f < choc + 14} pad={`${Math.round(px * 1.4)}px ${Math.round(px * 2)}px ${Math.round(px * 1.0)}px`}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: Math.round(px * 0.8) }}>
            <Lettres texte={TEXTES.S10.fois} {...traitPanneau(px, f >= choc ? COULEURS.jaune : COULEURS.blanc)} reflet />
            <Grille p={Math.round(pM * 1.2)} l={nV} h={3} cellules={vagues} />
            <div style={{ height: 7 * pM + Math.round(pM * 2.6), display: 'flex', alignItems: 'center' }}>
              {f >= tm ? (
                <div style={{ background: CREME, boxShadow: 'inset 0 4px 0 #FFFFFF, inset 0 -5px 0 #D9C08A', padding: `${Math.round(pM * 1.0)}px ${Math.round(pM * 2.2)}px`, clipPath: coinsPixel(4), transform: `scale(${plaque * (1 + ecrM * 0.5)}, ${plaque * (1 - ecrM)})` }}>
                  <Lettres texte={TEXTES.S10.mention} {...traitEncre(pM)} />
                </div>
              ) : null}
            </div>
          </div>
        </Coque>
      </div>
    </AbsoluteFill>
  );
};
