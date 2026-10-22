import React, { useEffect, useState } from 'react';
import { AbsoluteFill, continueRender, delayRender } from 'remotion';
import '@fontsource/silkscreen/400.css';
import '@fontsource/silkscreen/700.css';
import '@fontsource/press-start-2p/400.css';
import { H, W } from '../timing';
import { E, kf, noise, wobble, wobbleCos } from '../../../anim/motion';

// Habillage 2D réutilisable de la vidéo « le plus grand barrage de castors ».
// Ces composants sont posés par les CHAPITRES (ils dépendent de la caméra 3D : les points
// écran viennent de `project(cam, p, W, H)` du kit). Tout est une fonction pure de f.
//
// Police (correction n° 1) : Pixelify Sans est abandonnée (son « C » se lit « O », son « G » se lit « 6 »).
// Textes : Silkscreen 700 (titres, sous-titres, étiquettes) et Silkscreen 400 (petites lignes HUD) ;
// chiffres des compteurs : Press Start 2P (chasse fixe, rien ne tremble quand les chiffres défilent).

// ---------------------------------------------------------------------------------------------
// Style commun
// ---------------------------------------------------------------------------------------------

/** Zones sûres TikTok / Shorts (px). */
export const SAFE = { haut: 120, bas: 350, droite: 140, gauche: 56 };
/** Centre horizontal de la zone utile (décalé à gauche à cause de la colonne d'icônes à droite). */
export const CX_UTILE = (SAFE.gauche + W - SAFE.droite) / 2;
/** Bande réservée aux sous-titres (aucun composant ne s'y pose par défaut). */
export const BANDE_SOUS_TITRES = { haut: 1180, bas: 1420 };

export const COULEURS = {
  blanc: '#FFFFFF',
  jaune: '#FFD43B',
  orange: '#FF9A1F',
  rouge: '#FF4D3D',
  encre: '#1A120C', // contour (brun très sombre, plus chaud que le noir)
  relief: '#5A3A1E', // extrusion « en escalier »
  serie: '#4CAF3A', // vert « bloc d'herbe » = couleur de la série ANIMAUX
  serieClair: '#7DD957',
  serieSombre: '#2C6B1F',
  hud: '#E9FCFF',
  hudOmbre: 'rgba(4,18,26,0.85)',
  panneau: 'rgba(16,30,38,0.94)',
  panneauChaud: '#2A1F0E',
};

/** Familles CSS. `titre` s'utilise en fontWeight 700, `pixel` en 400. */
export const POLICES = {
  titre: '"Silkscreen", monospace',
  pixel: '"Silkscreen", monospace',
  chiffres: '"Press Start 2P", monospace',
};
/** Resserrement des lettres de Silkscreen (sa chasse est très large), en em. */
export const SERRAGE_TITRE = -0.04;

const A_CHARGER = ['700 80px "Silkscreen"', '400 40px "Silkscreen"', '400 40px "Press Start 2P"'];
const ECHANTILLON = "CEÉÈÊÀÂÇGOQ0123456789'?:°";
let policesPretes = false;
let chargement: Promise<void> | null = null;
function chargerPolices(): Promise<void> {
  if (!chargement) {
    chargement = Promise.all(A_CHARGER.map((p) => document.fonts.load(p, ECHANTILLON)))
      .then(() => document.fonts.ready)
      .then(
        () => {
          policesPretes = true;
        },
        () => {
          policesPretes = true;
        },
      );
  }
  return chargement;
}

/**
 * Charge les polices de l'habillage et retient le rendu (delayRender) tant qu'elles ne sont pas prêtes.
 * À appeler en tête de tout composant qui écrit du texte (les composants de ce fichier l'appellent déjà).
 */
export function usePolicesHabillage(): void {
  const [handle] = useState<number | null>(() => (policesPretes ? null : delayRender('Habillage : chargement des polices')));
  useEffect(() => {
    if (handle === null) return;
    let fait = false;
    chargerPolices().then(() => {
      if (!fait) {
        fait = true;
        continueRender(handle);
      }
    });
  }, [handle]);
}

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const clamp01 = (v: number) => clamp(v, 0, 1);
const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);

/** Les polices pixel n'ont pas les signes prime/seconde : on les remplace. */
export const pourPixel = (s: string) => s.replace(/′/g, "'").replace(/″/g, '"');

const HUIT_DIRS: [number, number][] = [
  [-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1],
];

/**
 * Contour carré net + extrusion « en escalier » façon blocs (text-shadow sans flou).
 * c = épaisseur du contour, pas = taille d'une marche, n = nombre de marches.
 */
export function ombreEscalier(c: number, pas: number, n: number, contour = COULEURS.encre, relief = COULEURS.relief): string {
  const out: string[] = [];
  for (const [dx, dy] of HUIT_DIRS) out.push(`${dx * c}px ${dy * c}px 0 ${contour}`);
  for (let k = 1; k <= n; k++) {
    const col = k === n ? contour : relief;
    for (const [dx, dy] of [[0, 0], ...HUIT_DIRS] as [number, number][]) {
      out.push(`${dx * c + k * pas}px ${dy * c + k * pas}px 0 ${col}`);
    }
  }
  return out.join(',');
}

/** Coins coupés en marches de pixels (clip-path). */
export const coinsPixel = (s: number) =>
  `polygon(${s}px 0, calc(100% - ${s}px) 0, calc(100% - ${s}px) ${s}px, 100% ${s}px, 100% calc(100% - ${s}px), ` +
  `calc(100% - ${s}px) calc(100% - ${s}px), calc(100% - ${s}px) 100%, ${s}px 100%, ${s}px calc(100% - ${s}px), ` +
  `0 calc(100% - ${s}px), 0 ${s}px, ${s}px ${s}px)`;

/**
 * Texte en Silkscreen 700 avec les glyphes corrigés : le « W » gras de Silkscreen est un pavé plein
 * (illisible) → il est écrit en 400 ; le « ° » (absent, rendu « * ») → petit carré creux en exposant.
 */
export const Glyphes: React.FC<{ texte: string }> = ({ texte }) => {
  const morceaux = texte.split(/([W°])/);
  return (
    <>
      {morceaux.map((m, i) =>
        m === 'W' ? (
          <span key={i} style={{ fontWeight: 400 }}>
            W
          </span>
        ) : m === '°' ? (
          <span
            key={i}
            style={{
              display: 'inline-block',
              width: '0.28em',
              height: '0.28em',
              boxSizing: 'border-box',
              border: '0.08em solid currentColor',
              verticalAlign: '0.5em',
              margin: '0 0.06em',
            }}
          />
        ) : (
          m
        ),
      )}
    </>
  );
};

/** Hachage déterministe 0..1 (texture des panneaux, éclats). */
const h01 = (a: number, b: number, s = 0) => {
  const v = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

export type PointEcran = { x: number; y: number };

/** Dessine une matrice de pixels (lignes de '#' / '.') en SVG, avec contour sombre et extrusion en marches. */
const Bitmap: React.FC<{ lignes: string[]; px: number; couleur: string; marches?: number }> = ({ lignes, px, couleur, marches = 2 }) => {
  const cases: [number, number][] = [];
  lignes.forEach((l, y) => l.split('').forEach((c, x) => (c === '#' ? cases.push([x, y]) : null)));
  const largeur = lignes[0].length * px;
  const hauteur = lignes.length * px;
  const c = Math.max(3, Math.round(px * 0.45));
  const m = c + marches * c;
  const rects = (dx: number, dy: number, grow: number, fill: string, cle: string) =>
    cases.map(([x, y]) => (
      <rect key={`${cle}${x}-${y}`} x={m + x * px + dx - grow} y={m + y * px + dy - grow} width={px + 2 * grow} height={px + 2 * grow} fill={fill} />
    ));
  return (
    <svg width={largeur + 2 * m + marches * c} height={hauteur + 2 * m + marches * c} style={{ display: 'block', overflow: 'visible' }}>
      {Array.from({ length: marches }, (_, k) => rects((marches - k) * c, (marches - k) * c, c, k === 0 ? COULEURS.encre : COULEURS.relief, `m${k}`))}
      {rects(0, 0, c, COULEURS.encre, 'c')}
      {rects(0, 0, 0, couleur, 'p')}
      {/* reflet en haut à gauche de chaque pixel exposé */}
      {cases
        .filter(([x, y]) => !cases.some(([a, b]) => a === x && b === y - 1))
        .map(([x, y]) => (
          <rect key={`r${x}-${y}`} x={m + x * px} y={m + y * px} width={px} height={Math.max(2, px * 0.22)} fill="rgba(255,255,255,0.55)" />
        ))}
    </svg>
  );
};

/** Éclats de pixels autour d'un point (impact) : t = images depuis l'impact. */
const Eclats: React.FC<{ x: number; y: number; t: number; n?: number; rayon?: number; couleurs?: string[]; vers?: 'haut' | 'tout'; graine?: number }> = ({
  x,
  y,
  t,
  n = 10,
  rayon = 150,
  couleurs = [COULEURS.jaune, COULEURS.blanc],
  vers = 'tout',
  graine = 1,
}) => {
  if (t < 0 || t > 16) return null;
  const u = t / 16;
  return (
    <svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none' }}>
      {Array.from({ length: n }, (_, i) => {
        const base = vers === 'haut' ? Math.PI + (i / (n - 1)) * Math.PI : (i / n) * Math.PI * 2;
        const ang = base + (h01(i, graine) - 0.5) * 0.5;
        const r = (0.35 + 0.65 * h01(i, graine, 2)) * rayon * easeOutCubic(u * 1.3);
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

// ---------------------------------------------------------------------------------------------
// 1) HUD SATELLITE (cadre de visée + balayage + étiquettes tapées)
// ---------------------------------------------------------------------------------------------

export const COORDS_COURT = '58°16′N 112°15′O';
export const COORDS_PRECIS = '58°16′15″N 112°15′06″O';

const CADRE = { g: 52, d: W - 52, h: SAFE.haut + 118, b: H - SAFE.bas - 20 };

const Coin: React.FC<{ x: number; y: number; sx: 1 | -1; sy: 1 | -1 }> = ({ x, y, sx, sy }) => {
  const L = 76, e = 6;
  return (
    <div style={{ position: 'absolute', left: x, top: y, filter: `drop-shadow(2px 2px 0 ${COULEURS.hudOmbre})` }}>
      <div style={{ position: 'absolute', background: COULEURS.hud, left: sx > 0 ? 0 : -L, top: sy > 0 ? 0 : -e, width: L, height: e }} />
      <div style={{ position: 'absolute', background: COULEURS.hud, left: sx > 0 ? 0 : -e, top: sy > 0 ? 0 : -L, width: e, height: L }} />
    </div>
  );
};

/** Variante de Tape avec les glyphes corrigés (°, W). */
const TapeGlyphes: React.FC<{ texte: string; n: number }> = ({ texte, n }) => {
  const k = clamp(Math.floor(n), 0, texte.length);
  return (
    <>
      <Glyphes texte={texte.slice(0, k)} />
      <span style={{ opacity: 0 }}>
        <Glyphes texte={texte.slice(k)} />
      </span>
    </>
  );
};

/** Texte qui se tape lettre par lettre (n = nombre de lettres visibles). */
const Tape: React.FC<{ texte: string; n: number }> = ({ texte, n }) => {
  const k = clamp(Math.floor(n), 0, texte.length);
  return (
    <>
      {texte.slice(0, k)}
      <span style={{ opacity: 0 }}>{texte.slice(k)}</span>
    </>
  );
};

export type HudSatelliteProps = {
  f: number;
  /** image d'entrée (les coins se resserrent) */
  debut: number;
  /** image de fin (le cadre est sorti à `fin`) */
  fin: number;
  /** coordonnées affichées (défaut COORDS_COURT) */
  coords?: string;
  /** ligne du bas (défaut « PARC NATIONAL WOOD BUFFALO · CANADA ») */
  legende?: string;
  /** titre (défaut « IMAGE SATELLITE ») */
  titre?: string;
};

/** Cadre « image satellite » plein écran (sous la pastille de série). */
export const HudSatellite: React.FC<HudSatelliteProps> = ({
  f,
  debut,
  fin,
  coords = COORDS_COURT,
  legende = 'PARC NATIONAL WOOD BUFFALO · CANADA',
  titre = 'IMAGE SATELLITE',
}) => {
  usePolicesHabillage();
  if (f < debut || f >= fin) return null;
  const u = f - debut;
  const entre = kf(f, [[debut, 0], [debut + 9, 1, E.outBack]]);
  const sort = kf(f, [[fin - 6, 0], [fin - 1, 1, E.in]]);
  const ecart = (1 - entre) * 120 + sort * 60;
  const opa = clamp01(entre * 1.4) * (1 - sort);
  const { g, d, h, b } = CADRE;
  // balayage : un passage franc à l'entrée (acquisition), puis des passages discrets
  const periode = 52;
  const ph = u < 16 ? clamp01(u / 16) : ((u - 16) % periode) / periode;
  const yScan = h + (b - h) * ph;
  const forceScan = u < 16 ? 0.55 : 0.22;
  const clign = Math.floor(f / 8) % 2 === 0;
  const tx = 30;
  return (
    <AbsoluteFill style={{ opacity: opa, pointerEvents: 'none' }}>
      <div
        style={{
          position: 'absolute',
          left: g,
          top: h,
          width: d - g,
          height: b - h,
          background: 'repeating-linear-gradient(0deg, rgba(220,250,255,0.05) 0 2px, transparent 2px 6px)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: g,
          width: d - g,
          top: yScan - 140,
          height: 140,
          background: `linear-gradient(180deg, rgba(200,245,255,0) 0%, rgba(200,245,255,${forceScan * 0.35}) 100%)`,
        }}
      />
      <div style={{ position: 'absolute', left: g, width: d - g, top: yScan - 2, height: 3, background: `rgba(235,253,255,${forceScan})` }} />
      <Coin x={g - ecart} y={h - ecart} sx={1} sy={1} />
      <Coin x={d + ecart} y={h - ecart} sx={-1} sy={1} />
      <Coin x={g - ecart} y={b + ecart} sx={1} sy={-1} />
      <Coin x={d + ecart} y={b + ecart} sx={-1} sy={-1} />
      {[
        [(g + d) / 2 - 1, h - ecart, 3, 20],
        [(g + d) / 2 - 1, b + ecart - 20, 3, 20],
        [g - ecart, (h + b) / 2 - 1, 20, 3],
        [d + ecart - 20, (h + b) / 2 - 1, 20, 3],
      ].map(([x, y, w, hh], i) => (
        <div key={i} style={{ position: 'absolute', left: x, top: y, width: w, height: hh, background: COULEURS.hud, opacity: 0.8 }} />
      ))}
      <div
        style={{
          position: 'absolute',
          left: g + tx,
          top: h + 26,
          fontFamily: POLICES.pixel,
          color: COULEURS.hud,
          textShadow: `3px 3px 0 ${COULEURS.hudOmbre}`,
          lineHeight: 1.25,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 40, fontWeight: 700 }}>
          <div style={{ width: 22, height: 22, background: clign ? COULEURS.rouge : 'rgba(255,77,61,0.25)', boxShadow: `3px 3px 0 ${COULEURS.hudOmbre}` }} />
          <span>
            <Tape texte={titre} n={(u - 3) * 1.4} />
          </span>
        </div>
        <div style={{ fontSize: 30, opacity: 0.95, marginTop: 6, letterSpacing: 1 }}>
          <TapeGlyphes texte={pourPixel(coords)} n={(u - 12) * 1.6} />
        </div>
      </div>
      <div
        style={{
          position: 'absolute',
          left: g + tx,
          top: b - 62,
          fontFamily: POLICES.pixel,
          fontSize: 24,
          color: COULEURS.hud,
          opacity: 0.9,
          textShadow: `3px 3px 0 ${COULEURS.hudOmbre}`,
        }}
      >
        <Tape texte={legende} n={(u - 20) * 1.8} />
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// 2) LIGNE DE MESURE (polyline qui suit l'arc, compteur ease-out, flash d'arrivée)
// ---------------------------------------------------------------------------------------------

export type LigneMesureProps = {
  f: number;
  /** tracé en pixels écran, d'un bout à l'autre (≥ 2 points ; la crête projetée du barrage) */
  points: PointEcran[];
  /** début du tracé */
  debut: number;
  /** le tracé atteint le bout et le compteur `valeur` (flash, ding) */
  fin: number;
  valeur?: number;
  unite?: string;
  /** image où tout a disparu (fondu de 5 images avant) ; absent = reste tant que le composant est posé */
  sortie?: number;
  /** position imposée du centre de l'étiquette (sinon : côté opposé au ventre de l'arc, hors bande des sous-titres) */
  etiquette?: PointEcran;
};

export const LigneMesure: React.FC<LigneMesureProps> = ({ f, points, debut: d0, fin: d1, valeur = 800, unite = 'm', sortie, etiquette }) => {
  usePolicesHabillage();
  if (f < d0 - 2 || points.length < 2) return null;
  if (sortie !== undefined && f >= sortie) return null;
  const pts = points;
  const cumul = [0];
  for (let i = 1; i < pts.length; i++) cumul.push(cumul[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  const total = cumul[cumul.length - 1] || 1;
  const A = pts[0];
  const B = pts[pts.length - 1];
  const p = easeOutCubic((f - d0) / Math.max(1, d1 - d0));
  const cible = p * total;
  const trace: PointEcran[] = [A];
  let P = A;
  for (let i = 1; i < pts.length; i++) {
    if (cumul[i] <= cible) {
      trace.push(pts[i]);
      P = pts[i];
      continue;
    }
    const u = (cible - cumul[i - 1]) / (cumul[i] - cumul[i - 1] || 1);
    P = { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * u, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * u };
    trace.push(P);
    break;
  }
  const polyTrace = trace.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' ');
  const normale = (a: PointEcran, b: PointEcran) => {
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: -(b.y - a.y) / l, y: (b.x - a.x) / l };
  };
  const nA = normale(pts[0], pts[1]);
  const nB = normale(pts[pts.length - 2], pts[pts.length - 1]);
  const dx = B.x - A.x, dy = B.y - A.y;
  const len = Math.hypot(dx, dy) || 1;
  let nx = -dy / len, ny = dx / len;
  const milieu = pts[Math.floor(pts.length / 2)];
  const ventre = (milieu.x - (A.x + B.x) / 2) * nx + (milieu.y - (A.y + B.y) / 2) * ny;
  if (ventre > 0) {
    nx = -nx;
    ny = -ny;
  }
  const tick = 26;
  const fini = f >= d1;
  const sort = sortie !== undefined ? kf(f, [[sortie - 5, 1], [sortie, 0, E.in]]) : 1;
  const popA = kf(f, [[d0 - 2, 0], [d0 + 3, 1, E.outBack]]);
  const popB = fini ? kf(f, [[d1, 0], [d1 + 4, 1, E.outBack]]) : 0;
  const tickAt = (q: PointEcran, n: PointEcran, s: number) => (
    <line x1={q.x - n.x * tick * s} y1={q.y - n.y * tick * s} x2={q.x + n.x * tick * s} y2={q.y + n.y * tick * s} />
  );
  const demiL = 190, demiH = 56;
  const off = Math.abs(nx) * demiL + Math.abs(ny) * demiH + 60;
  const lx = etiquette ? etiquette.x : clamp((A.x + B.x) / 2 + nx * off, SAFE.gauche + 190, W - SAFE.droite - 190);
  const ly = etiquette ? etiquette.y : clamp((A.y + B.y) / 2 + ny * off, SAFE.haut + 260, BANDE_SOUS_TITRES.haut - demiH - 40);
  const v = Math.round(valeur * p);
  const popLabel = kf(f, [[d0, 0], [d0 + 5, 1, E.outBack]]);
  const flashLabel = fini ? wobbleCos(f, d1, 0.28, 3.2, 6) : 0;
  const tf = f - d1;
  const chiffres = String(valeur).length;
  return (
    <AbsoluteFill style={{ opacity: sort, pointerEvents: 'none' }}>
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <g stroke={COULEURS.hudOmbre} strokeWidth={16} strokeLinecap="square" strokeLinejoin="round" fill="none">
          {p > 0 ? <polyline points={polyTrace} /> : null}
          {popA > 0 ? tickAt(A, nA, popA) : null}
          {popB > 0 ? tickAt(B, nB, popB) : null}
        </g>
        <g stroke={fini ? COULEURS.jaune : COULEURS.blanc} strokeWidth={7} strokeLinecap="square" strokeLinejoin="round" fill="none">
          {p > 0 ? <polyline points={polyTrace} /> : null}
          {popA > 0 ? tickAt(A, nA, popA) : null}
          {popB > 0 ? tickAt(B, nB, popB) : null}
        </g>
        {!fini && p > 0 ? (
          <g>
            <rect x={P.x - 13} y={P.y - 13} width={26} height={26} fill={COULEURS.hudOmbre} />
            <rect x={P.x - 8} y={P.y - 8} width={16} height={16} fill={COULEURS.blanc} />
            <rect x={P.x - 22} y={P.y - 22} width={44} height={44} fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth={3} />
          </g>
        ) : null}
        {fini && tf < 12 ? (
          <rect
            x={B.x - (14 + tf * 9)}
            y={B.y - (14 + tf * 9)}
            width={2 * (14 + tf * 9)}
            height={2 * (14 + tf * 9)}
            fill="none"
            stroke={COULEURS.jaune}
            strokeWidth={Math.max(1, 8 - tf * 0.6)}
            opacity={1 - tf / 12}
            transform={`rotate(45 ${B.x} ${B.y})`}
          />
        ) : null}
      </svg>
      {fini ? <Eclats x={B.x} y={B.y} t={tf} n={8} rayon={130} graine={3} /> : null}
      <div style={{ position: 'absolute', left: lx, top: ly, transform: `translate(-50%, -50%) scale(${popLabel * (1 + flashLabel)})` }}>
        <div style={{ background: COULEURS.encre, padding: 5, clipPath: coinsPixel(6) }}>
          <div
            style={{
              background: fini ? COULEURS.panneauChaud : COULEURS.panneau,
              padding: '20px 26px 16px',
              clipPath: coinsPixel(4),
              fontFamily: POLICES.chiffres,
              fontSize: 58,
              lineHeight: 1,
              color: fini ? COULEURS.jaune : COULEURS.blanc,
              textShadow: `5px 5px 0 ${COULEURS.encre}`,
              whiteSpace: 'nowrap',
            }}
          >
            <span style={{ display: 'inline-block', width: chiffres * 58, textAlign: 'right' }}>{v}</span>
            <span style={{ fontSize: 44, marginLeft: 16 }}>{unite}</span>
          </div>
        </div>
      </div>
      {fini && tf < 8 ? <AbsoluteFill style={{ background: '#FFF8D8', opacity: 0.22 * Math.exp(-tf / 2.2) }} /> : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// 3) ÉTIQUETTE (panneau pixel + trait en pointillés de pixels vers un point projeté)
// ---------------------------------------------------------------------------------------------

export type EtiquetteProps = {
  f: number;
  /** point visé, en pixels écran (projeté par le chapitre) */
  x: number;
  y: number;
  texte: string;
  debut: number;
  /** début de la sortie (8 images) ; absent = reste */
  fin?: number;
  /** décalage du centre du panneau par rapport au point (défaut 0, -190 : au-dessus) */
  dx?: number;
  dy?: number;
  /** couleur du texte (défaut jaune) */
  couleur?: string;
  /** taille du texte (défaut 58) */
  taille?: number;
  /** petite ligne au-dessus du texte (ex. « PARC NATIONAL ») */
  surtitre?: string;
};

export const Etiquette: React.FC<EtiquetteProps> = ({ f, x, y, texte, debut, fin, dx = 0, dy = -190, couleur = COULEURS.jaune, taille = 58, surtitre }) => {
  usePolicesHabillage();
  if (f < debut) return null;
  if (fin !== undefined && f >= fin + 8) return null;
  const t = f - debut;
  // 1) le repère pulse sur le point, 2) le trait se trace vers le panneau, 3) le panneau pop
  const popPoint = kf(f, [[debut, 0], [debut + 4, 1, E.outBack]]);
  const trace = kf(f, [[debut + 2, 0], [debut + 9, 1, E.out]]);
  const popPan = kf(f, [[debut + 6, 0], [debut + 11, 1, E.outBack]]);
  const ecr = wobbleCos(f, debut + 11, 0.16, 3, 7);
  const sortie = fin !== undefined ? kf(f, [[fin, 1], [fin + 2, 1.08, E.out], [fin + 8, 0, E.in]]) : 1;
  const flotte = noise(`etq${texte}`, f / 16) * 4;
  const cx = x + dx;
  const cy = y + dy + flotte;
  // trait en pixels (carrés espacés) du point vers le bas du panneau
  const bord = { x: cx, y: cy + (dy < 0 ? taille * 0.75 : -taille * 0.75) };
  const lg = Math.hypot(bord.x - x, bord.y - y);
  const n = Math.max(2, Math.floor(lg / 16));
  const visibles = Math.floor(n * trace * sortie);
  const pulse = (t % 24) / 24;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        {Array.from({ length: visibles }, (_, i) => {
          const u = (i + 0.5) / n;
          const px = x + (bord.x - x) * u, py = y + (bord.y - y) * u;
          return (
            <g key={i}>
              <rect x={px - 7} y={py - 7} width={14} height={14} fill={COULEURS.encre} />
              <rect x={px - 4} y={py - 4} width={8} height={8} fill={COULEURS.blanc} />
            </g>
          );
        })}
        {popPoint * sortie > 0 ? (
          <g transform={`translate(${x} ${y}) scale(${popPoint * sortie})`}>
            <rect x={-24 - pulse * 26} y={-24 - pulse * 26} width={48 + pulse * 52} height={48 + pulse * 52} fill="none" stroke={couleur} strokeWidth={5} opacity={1 - pulse} />
            <rect x={-15} y={-15} width={30} height={30} fill={COULEURS.encre} />
            <rect x={-10} y={-10} width={20} height={20} fill={couleur} />
            <rect x={-10} y={-10} width={20} height={6} fill="rgba(255,255,255,0.6)" />
          </g>
        ) : null}
      </svg>
      {popPan > 0 ? (
        <div
          style={{
            position: 'absolute',
            left: cx,
            top: cy,
            transform: `translate(-50%, -50%) scale(${popPan * sortie * (1 + ecr * 0.6)}, ${popPan * sortie * (1 - ecr)})`,
            transformOrigin: '50% 100%',
          }}
        >
          <div style={{ position: 'absolute', inset: 0, transform: 'translate(7px, 7px)', background: 'rgba(20,12,6,0.5)', clipPath: coinsPixel(6) }} />
          <div style={{ position: 'relative', background: COULEURS.encre, padding: 5, clipPath: coinsPixel(6) }}>
            <div
              style={{
                background: COULEURS.panneau,
                boxShadow: 'inset 0 5px 0 rgba(255,255,255,0.14), inset 0 -6px 0 rgba(0,0,0,0.35)',
                padding: `${Math.round(taille * 0.3)}px ${Math.round(taille * 0.5)}px ${Math.round(taille * 0.26)}px`,
                clipPath: coinsPixel(4),
                textAlign: 'center',
                whiteSpace: 'nowrap',
              }}
            >
              {surtitre ? (
                <div style={{ fontFamily: POLICES.pixel, fontSize: Math.round(taille * 0.5), color: COULEURS.hud, letterSpacing: 1, marginBottom: Math.round(taille * 0.12) }}>
                  <Glyphes texte={surtitre} />
                </div>
              ) : null}
              <div
                style={{
                  fontFamily: POLICES.titre,
                  fontWeight: 700,
                  fontSize: taille,
                  lineHeight: 1,
                  letterSpacing: `${SERRAGE_TITRE}em`,
                  color: couleur,
                  textShadow: `${Math.round(taille / 12)}px ${Math.round(taille / 12)}px 0 ${COULEURS.encre}`,
                }}
              >
                <Glyphes texte={texte} />
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// 4) TAMPON DATE (grosse année en bloc qui tombe et s'écrase dans le coin supérieur)
// ---------------------------------------------------------------------------------------------

export type TamponDateProps = {
  f: number;
  annee: number | string;
  /** début de la chute ; l'impact a lieu à debut + TAMPON_CHUTE */
  debut: number;
  /** début de la sortie (8 images) ; absent = reste */
  fin?: number;
  /** centre du bloc (défaut : coin supérieur droit, sous la zone sûre) */
  x?: number;
  y?: number;
};
/** Durée de la chute du tampon (images) : l'impact (son « bloc posé ») tombe à debut + TAMPON_CHUTE. */
export const TAMPON_CHUTE = 6;
export const TAMPON_POS = { x: W - SAFE.droite - 230, y: SAFE.haut + 250 };

export const TamponDate: React.FC<TamponDateProps> = ({ f, annee, debut, fin, x = TAMPON_POS.x, y = TAMPON_POS.y }) => {
  usePolicesHabillage();
  if (f < debut) return null;
  if (fin !== undefined && f >= fin + 8) return null;
  const imp = debut + TAMPON_CHUTE;
  // chute (accélérée) puis écrasement à l'impact, rebond amorti
  const chute = kf(f, [[debut, -620], [imp, 0, E.inQuad]]);
  const ecr = f >= imp ? wobbleCos(f, imp, 0.3, 2.8, 6.5) : -0.12; // > 0 écrasé, < 0 étiré (étiré pendant la chute)
  const rot = f >= imp ? -5 + wobble(f, imp, 6, 2.2, 5) : -14 + 9 * clamp01((f - debut) / TAMPON_CHUTE);
  const sortie = fin !== undefined ? kf(f, [[fin, 0], [fin + 3, -30, E.out], [fin + 8, 700, E.in]]) : 0;
  const echSortie = fin !== undefined ? kf(f, [[fin, 1], [fin + 3, 1.08, E.out], [fin + 8, 0.6, E.in]]) : 1;
  const flotte = f >= imp + 10 ? noise(`tampon${annee}`, f / 18) * 4 : 0;
  const texte = String(annee);
  const taille = 104;
  const tPan = taille * texte.length + 70;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div
        style={{
          position: 'absolute',
          left: x,
          top: y,
          transform: `translate(-50%, -50%) translateY(${chute - sortie + flotte}px) rotate(${rot}deg) scale(${echSortie * (1 + ecr * 0.6)}, ${echSortie * (1 - ecr)})`,
          transformOrigin: '50% 100%',
        }}
      >
        <div style={{ background: COULEURS.encre, padding: 7, clipPath: coinsPixel(8) }}>
          <div
            style={{
              position: 'relative',
              background: '#8A5A2B',
              boxShadow: 'inset 0 9px 0 #B07A41, inset 9px 0 0 #9C6834, inset 0 -11px 0 #5C3A1B, inset -9px 0 0 #6E4622',
              padding: '30px 34px 26px',
              clipPath: coinsPixel(5),
              overflow: 'hidden',
            }}
          >
            {/* grain du bois en pixels (déterministe) */}
            {Array.from({ length: 22 }, (_, i) => (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  left: `${Math.floor(h01(i, 7) * 92)}%`,
                  top: `${12 + Math.floor(h01(i, 9) * 76)}%`,
                  width: 9 * (1 + Math.floor(h01(i, 11) * 4)),
                  height: 9,
                  background: h01(i, 13) > 0.5 ? 'rgba(60,34,14,0.35)' : 'rgba(255,220,160,0.14)',
                }}
              />
            ))}
            <div
              style={{
                position: 'relative',
                fontFamily: POLICES.chiffres,
                fontSize: taille,
                lineHeight: 1,
                color: COULEURS.jaune,
                textShadow: ombreEscalier(6, 6, 2),
                whiteSpace: 'nowrap',
              }}
            >
              {texte}
            </div>
          </div>
        </div>
      </div>
      {f >= imp ? <Eclats x={x - tPan / 2} y={y + 75} t={f - imp} n={6} rayon={110} vers="haut" couleurs={['#B07A41', '#E9D3A6']} graine={5} /> : null}
      {f >= imp ? <Eclats x={x + tPan / 2} y={y + 75} t={f - imp} n={6} rayon={110} vers="haut" couleurs={['#B07A41', '#E9D3A6']} graine={6} /> : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// 5) COMPTEUR D'ANNÉES (chiffres qui roulent + réglette de tics)
// ---------------------------------------------------------------------------------------------

export type CompteurAnneesProps = {
  f: number;
  de: number;
  a: number;
  /** le compteur apparaît (pop, valeur `de`) */
  debut: number;
  /** début du défilement (défaut debut + 6) */
  roule?: number;
  /** il atteint `a` à `fin` (flash) */
  fin: number;
  /** début de la sortie (8 images) ; absent = reste */
  sortie?: number;
  /** centre du panneau (défaut : haut de l'écran, centré dans la zone utile) */
  x?: number;
  y?: number;
};
export const COMPTEUR_POS = { x: CX_UTILE, y: SAFE.haut + 300 };

/** Valeur affichée (continue) : chaque année « tient » puis roule vite vers la suivante (tic). */
export function valeurCompteur(f: number, de: number, a: number, roule: number, fin: number): number {
  const d0 = roule;
  const u = clamp01((f - d0) / Math.max(1, fin - d0));
  const continu = (a - de) * E.inOut(u);
  const n = Math.floor(continu);
  const fr = continu - n;
  return de + n + E.inOut(clamp01((fr - 0.45) / 0.55));
}

export const CompteurAnnees: React.FC<CompteurAnneesProps> = ({ f, de, a, debut, roule = debut + 6, fin, sortie, x = COMPTEUR_POS.x, y = COMPTEUR_POS.y }) => {
  usePolicesHabillage();
  if (f < debut) return null;
  if (sortie !== undefined && f >= sortie + 8) return null;
  const v = f >= fin ? a : valeurCompteur(f, de, a, roule, fin);
  const n = Math.floor(v + 1e-6);
  const fr = v - n;
  const pop = kf(f, [[debut, 0], [debut + 6, 1, E.outBack]]);
  const tic = Math.sin(Math.PI * fr); // 0 → 1 → 0 pendant chaque roulement
  const fini = f >= fin;
  const flash = fini ? wobbleCos(f, fin, 0.22, 3, 6) : 0;
  const echS = sortie !== undefined ? kf(f, [[sortie, 1], [sortie + 2, 1.08, E.out], [sortie + 8, 0, E.in]]) : 1;
  const ech = pop * echS * (1 + 0.05 * tic + flash);
  const texte = String(Math.max(Math.abs(de), Math.abs(a))).length;
  const taille = 96;
  const hCase = taille * 1.25;
  // roulement « compteur kilométrique » : chaque position roule quand toutes les positions plus basses passent de 9 à 0
  const chiffres = Array.from({ length: texte }, (_, i) => {
    const k = texte - 1 - i; // 0 = unités
    const p = Math.pow(10, k);
    const d = Math.floor(v / p) % 10;
    const tourne = Math.max(0, (v % p) - (p - 1));
    return { d, tourne };
  });
  const span = a - de;
  const couleur = fini ? COULEURS.jaune : COULEURS.blanc;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) translateY(${noise('compteur', f / 18) * 4}px) rotate(${noise('compteurR', f / 26) * 0.8}deg) scale(${ech})`, transformOrigin: '50% 50%' }}>
        <div style={{ position: 'absolute', inset: 0, transform: 'translate(8px, 8px)', background: 'rgba(20,12,6,0.45)', clipPath: coinsPixel(8) }} />
        <div style={{ position: 'relative', background: COULEURS.encre, padding: 6, clipPath: coinsPixel(8) }}>
          <div
            style={{
              background: fini ? COULEURS.panneauChaud : COULEURS.panneau,
              boxShadow: 'inset 0 6px 0 rgba(255,255,255,0.12), inset 0 -8px 0 rgba(0,0,0,0.35)',
              padding: '22px 30px 20px',
              clipPath: coinsPixel(5),
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 16,
            }}
          >
            {/* chiffres qui roulent */}
            <div style={{ display: 'flex', gap: 6 }}>
              {chiffres.map((c, i) => (
                <div
                  key={i}
                  style={{
                    position: 'relative',
                    width: taille + 8,
                    height: hCase,
                    overflow: 'hidden',
                    background: 'rgba(0,0,0,0.35)',
                    boxShadow: 'inset 0 6px 0 rgba(0,0,0,0.4)',
                  }}
                >
                  {[0, 1].map((j) => (
                    <div
                      key={j}
                      style={{
                        position: 'absolute',
                        left: 0,
                        width: '100%',
                        top: (j - c.tourne) * hCase + (hCase - taille) / 2 + 4,
                        textAlign: 'center',
                        fontFamily: POLICES.chiffres,
                        fontSize: taille,
                        lineHeight: 1,
                        color: couleur,
                        textShadow: `6px 6px 0 ${COULEURS.encre}`,
                      }}
                    >
                      {(c.d + j) % 10}
                    </div>
                  ))}
                </div>
              ))}
            </div>
            {/* réglette : un tic par année, ceux passés s'allument */}
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, height: 34 }}>
              {Array.from({ length: span + 1 }, (_, i) => {
                const passe = v >= de + i - 0.02;
                const actif = n === de + i || (fini && i === span);
                const bout = i === 0 || i === span;
                const saut = actif ? 1 + 0.5 * (fini ? Math.max(0, flash * 3) : 1 - fr) : 1;
                return (
                  <div
                    key={i}
                    style={{
                      width: 14,
                      height: (bout ? 30 : 20) * saut,
                      background: passe ? COULEURS.jaune : 'rgba(233,252,255,0.3)',
                      boxShadow: `3px 3px 0 ${COULEURS.encre}`,
                    }}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>
      {fini ? <Eclats x={x} y={y} t={f - fin} n={10} rayon={260} graine={9} /> : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// 6) POINT D'INTERROGATION (« ? » en pixels qui pop)
// ---------------------------------------------------------------------------------------------

const POINT_INTERRO = ['.####.', '##..##', '....##', '...##.', '..##..', '..##..', '......', '..##..', '..##..'];

export type InterrogationProps = {
  f: number;
  /** centre, en pixels écran */
  x: number;
  y: number;
  debut: number;
  /** début de la sortie (6 images) ; absent = reste */
  fin?: number;
  /** taille d'un pixel du « ? » (défaut 18 → ~160 px de haut) */
  px?: number;
  couleur?: string;
};

export const Interrogation: React.FC<InterrogationProps> = ({ f, x, y, debut, fin, px = 18, couleur = COULEURS.jaune }) => {
  if (f < debut) return null;
  if (fin !== undefined && f >= fin + 6) return null;
  const pop = kf(f, [[debut, 0], [debut + 6, 1, E.outBack]]);
  const ecr = wobbleCos(f, debut + 4, 0.22, 2.6, 5.5);
  const rot = wobble(f, debut, 16, 1.6, 3.2) + noise('interro', f / 20) * 4;
  const flotte = noise('interroY', f / 15) * 6 + wobble(f, debut, -30, 2, 6);
  const sortie = fin !== undefined ? kf(f, [[fin, 1], [fin + 2, 1.1, E.out], [fin + 6, 0, E.in]]) : 1;
  const s = pop * sortie;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div
        style={{
          position: 'absolute',
          left: x,
          top: y,
          transform: `translate(-50%, -50%) translateY(${flotte}px) rotate(${rot}deg) scale(${s * (1 + ecr * 0.6)}, ${s * (1 - ecr)})`,
          transformOrigin: '50% 100%',
        }}
      >
        <Bitmap lignes={POINT_INTERRO} px={px} couleur={couleur} />
      </div>
      <Eclats x={x} y={y} t={f - debut - 2} n={8} rayon={150} graine={11} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// 7) BADGE « RECORD DU MONDE »
// ---------------------------------------------------------------------------------------------

const ETOILE = ['...#...', '...#...', '#######', '.#####.', '..###..', '.##.##.', '##...##'];

export type BadgeRecordProps = {
  f: number;
  /** début du coup de tampon ; l'impact a lieu à debut + 5 */
  debut: number;
  /** début de la sortie (8 images) ; absent = reste */
  fin?: number;
  /** centre (défaut : au-dessus de la bande des sous-titres) */
  x?: number;
  y?: number;
  texte?: string;
};
export const BADGE_POS = { x: CX_UTILE, y: SAFE.haut + 370 };

export const BadgeRecord: React.FC<BadgeRecordProps> = ({ f, debut, fin, x = BADGE_POS.x, y = BADGE_POS.y, texte = 'RECORD DU MONDE' }) => {
  usePolicesHabillage();
  if (f < debut) return null;
  if (fin !== undefined && f >= fin + 8) return null;
  const imp = debut + 5;
  // arrive en grand depuis l'écran et se « plaque » (impact), puis rebondit
  const approche = kf(f, [[debut, 2.6], [imp, 1, E.in]]);
  const opa = kf(f, [[debut, 0], [debut + 2, 1, E.linear]]);
  const ecr = f >= imp ? wobbleCos(f, imp, 0.22, 3, 6.5) : 0;
  const rot = f >= imp ? -3 + wobble(f, imp, 5, 2.4, 5) : -8;
  const sortie = fin !== undefined ? kf(f, [[fin, 1], [fin + 2, 1.08, E.out], [fin + 8, 0, E.in]]) : 1;
  const flotte = f >= imp + 8 ? noise('badge', f / 18) * 3 : 0;
  // reflet qui traverse le bandeau
  const ph = ((f - imp + 30) % 46) / 12;
  const reflet = f >= imp + 4 && ph <= 1 ? ph : -1;
  const taille = 54;
  const ruban = '#C8341F';
  const rubanSombre = '#7E1C10';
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
          display: 'flex',
          alignItems: 'center',
        }}
      >
        {/* queue gauche du ruban (encoche en pixels) */}
        <div
          style={{
            width: 70,
            height: 92,
            marginRight: -16,
            marginTop: 40,
            background: rubanSombre,
            clipPath: 'polygon(0 0, 100% 0, 100% 100%, 0 100%, 26px 50%)',
            boxShadow: `inset 0 -8px 0 rgba(0,0,0,0.3)`,
          }}
        />
        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ position: 'absolute', inset: 0, transform: 'translate(8px, 8px)', background: 'rgba(20,12,6,0.45)', clipPath: coinsPixel(8) }} />
          <div style={{ position: 'relative', background: COULEURS.encre, padding: 6, clipPath: coinsPixel(8) }}>
            <div
              style={{
                position: 'relative',
                overflow: 'hidden',
                display: 'flex',
                alignItems: 'center',
                gap: 20,
                padding: '20px 30px 18px 22px',
                background: ruban,
                boxShadow: `inset 0 7px 0 #E8583E, inset 0 -9px 0 ${rubanSombre}`,
                clipPath: coinsPixel(5),
              }}
            >
              <Bitmap lignes={ETOILE} px={8} couleur={COULEURS.jaune} marches={1} />
              <div
                style={{
                  fontFamily: POLICES.titre,
                  fontWeight: 700,
                  fontSize: taille,
                  lineHeight: 1,
                  letterSpacing: `${SERRAGE_TITRE}em`,
                  color: COULEURS.jaune,
                  textShadow: ombreEscalier(4, 4, 1),
                  whiteSpace: 'nowrap',
                  marginTop: 4,
                }}
              >
                <Glyphes texte={texte} />
              </div>
              {reflet >= 0 ? (
                <div
                  style={{
                    position: 'absolute',
                    top: -20,
                    bottom: -20,
                    width: 34,
                    left: `${-15 + reflet * 125}%`,
                    background: 'rgba(255,255,255,0.4)',
                    transform: 'skewX(-20deg)',
                  }}
                />
              ) : null}
            </div>
          </div>
        </div>
        {/* queue droite */}
        <div
          style={{
            width: 70,
            height: 92,
            marginLeft: -16,
            marginTop: 40,
            background: rubanSombre,
            clipPath: 'polygon(0 0, 100% 0, calc(100% - 26px) 50%, 100% 100%, 0 100%)',
            boxShadow: `inset 0 -8px 0 rgba(0,0,0,0.3)`,
          }}
        />
      </div>
      {f >= imp ? <Eclats x={x} y={y} t={f - imp} n={12} rayon={330} graine={13} /> : null}
    </AbsoluteFill>
  );
};
