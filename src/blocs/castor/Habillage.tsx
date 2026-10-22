import React, { useEffect, useMemo, useState } from 'react';
import { AbsoluteFill, continueRender, delayRender } from 'remotion';
import '@fontsource/pixelify-sans/700.css';
import '@fontsource/silkscreen/400.css';
import '@fontsource/press-start-2p/400.css';
import { BEATS, FPS, H, MESURE_M, SHOTS, VOIX, W } from './timing';
import type { V3 } from '../kit/camera';
import { E, kf, noise, wobble, wobbleCos } from '../../anim/motion';

// Habillage 2D posé par-dessus la 3D : hook, pastille de série, sous-titres mot par mot,
// cadre « satellite » + ligne de mesure du plan C. Tout est une fonction pure de f.

// ---------------------------------------------------------------------------------------------
// Types publics
// ---------------------------------------------------------------------------------------------

/** Un mot minuté (secondes relatives au début de SA ligne). */
export type VoixMot = { mot: string; debut_s: number; fin_s: number };
export type VoixLigne = { id: string; texte: string; fichier: string; duree_s: number; mots: VoixMot[] };
/** Forme de src/blocs/castor/voix.json. */
export type VoixData = { voix: string; credit: string; lignes: VoixLigne[] };

export type Projeter = (p: V3) => { x: number; y: number; visible: boolean };

export type HabillageProps = {
  f: number;
  voix: VoixData | null;
  /** point du monde → pixels écran (ex. `(p) => project(camAt(f), p, W, H)`) */
  projeter?: Projeter;
  /** extrémités du barrage dans le monde (plan C, ligne de mesure) */
  damEnds?: [V3, V3];
  /** tracé de la crête (points du monde, d'un bout à l'autre) : la ligne de mesure suit l'arc ; repli sur damEnds */
  damPath?: V3[];
  /** coordonnées affichées dans le cadre satellite */
  coords?: string;
};

export const COORDS_COURT = '58°16′N 112°15′O';
export const COORDS_PRECIS = '58°16′15″N 112°15′06″O';

// ---------------------------------------------------------------------------------------------
// Constantes de mise en page (1080×1920) et de style
// ---------------------------------------------------------------------------------------------

/** Zones sûres TikTok / Shorts (px). */
export const SAFE = { haut: 120, bas: 350, droite: 140, gauche: 56 };
/** Centre horizontal de la zone utile (décalé à gauche à cause de la colonne d'icônes). */
const CX_UTILE = (SAFE.gauche + W - SAFE.droite) / 2;

/** Fin d'affichage du hook (début de sa sortie) : « L'ESPACE » reste à l'écran pendant qu'il est dit (i 49-56). */
export const HOOK_FIN = 58;
/** Les sous-titres commencent avec L2 : le hook écrit EST la phrase L1 (pas de doublon en sous-titre). */
export const SOUS_DEBUT = VOIX[1].from - 2;

const C = {
  blanc: '#FFFFFF',
  jaune: '#FFD43B',
  encre: '#1A120C', // contour (brun très sombre, plus chaud que le noir)
  relief: '#5A3A1E', // extrusion « en escalier »
  serie: '#4CAF3A', // vert « bloc d'herbe » = couleur de la série ANIMAUX
  serieClair: '#7DD957',
  serieSombre: '#2C6B1F',
  hud: '#E9FCFF',
  hudOmbre: 'rgba(4,18,26,0.85)',
};

const POLICE_TITRE = '"Pixelify Sans", "Lilita One", sans-serif';
const POLICE_PIXEL = '"Silkscreen", monospace';
const POLICE_CHIFFRES = '"Press Start 2P", monospace';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const clamp01 = (v: number) => clamp(v, 0, 1);
const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);

/** Les polices pixel n'ont pas les signes prime/seconde : on les remplace. */
const pourPixel = (s: string) => s.replace(/′/g, "'").replace(/″/g, '"');

const HUIT_DIRS: [number, number][] = [
  [-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1],
];

/**
 * Contour carré net + extrusion « en escalier » façon blocs (text-shadow sans flou).
 * c = épaisseur du contour, pas = taille d'une marche, n = nombre de marches.
 */
export function ombreEscalier(c: number, pas: number, n: number, contour = C.encre, relief = C.relief): string {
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
const coinsPixel = (s: number) =>
  `polygon(${s}px 0, calc(100% - ${s}px) 0, calc(100% - ${s}px) ${s}px, 100% ${s}px, 100% calc(100% - ${s}px), ` +
  `calc(100% - ${s}px) calc(100% - ${s}px), calc(100% - ${s}px) 100%, ${s}px 100%, ${s}px calc(100% - ${s}px), ` +
  `0 calc(100% - ${s}px), 0 ${s}px, ${s}px ${s}px)`;

// ---------------------------------------------------------------------------------------------
// Polices : chargement + attente (delayRender)
// ---------------------------------------------------------------------------------------------

const POLICES = ['700 80px "Pixelify Sans"', '400 40px "Silkscreen"', '400 40px "Press Start 2P"'];

function usePolices() {
  const [handle] = useState(() => delayRender('Habillage : chargement des polices'));
  useEffect(() => {
    let fait = false;
    const fin = () => {
      if (!fait) {
        fait = true;
        continueRender(handle);
      }
    };
    Promise.all(POLICES.map((p) => document.fonts.load(p, 'AÂÈÉ0850m')))
      .then(() => document.fonts.ready)
      .then(fin, fin);
  }, [handle]);
}

// ---------------------------------------------------------------------------------------------
// 1) HOOK
// ---------------------------------------------------------------------------------------------

type LigneHook = { texte: string; taille: number; couleur: string; retard: number; rot: number };
const HOOK: LigneHook[] = [
  // retard négatif : à l'image 0 la 1re ligne est déjà en plein rebond (lisible dès la 1re image)
  // le texte écrit = la phrase dite (L1), l'argument fort en jaune
  { texte: 'CE BARRAGE', taille: 118, couleur: C.blanc, retard: -4, rot: -2 },
  { texte: 'SE VOIT DEPUIS', taille: 96, couleur: C.blanc, retard: 2, rot: 1 },
  { texte: "L'ESPACE", taille: 178, couleur: C.jaune, retard: 7, rot: -3 },
];
const HOOK_HAUT = 285;

const Hook: React.FC<{ f: number }> = ({ f }) => {
  if (f > HOOK_FIN + 16) return null;
  // secousse du bloc entier quand la bûche frappe le barrage
  const choc = wobble(f, BEATS.impactBuche, 18, 3.6, 7.5);
  const chocEcr = wobbleCos(f, BEATS.impactBuche, 0.09, 3.6, 8);
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        width: W,
        top: HOOK_HAUT,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        transform: `translateY(${choc}px) scale(${1 + chocEcr * 0.6}, ${1 - chocEcr})`,
        transformOrigin: '50% 100%',
      }}
    >
      {HOOK.map((l, i) => {
        const t0 = l.retard;
        if (f < t0) return <div key={i} style={{ height: l.taille * 1.1 }} />;
        // pop : petit → dépassement → rebond amorti, avec écrasement/étirement
        const pop = kf(f, [[t0, 0.72], [t0 + 5, 1, E.outBack]]);
        const ecr = wobbleCos(f, t0, 0.38, 2.6, 6.5); // > 0 = écrasé, < 0 = étiré
        // sortie : anticipation (gonfle) puis s'envole et rétrécit, en cascade
        const e = HOOK_FIN + i * 1.5;
        const sortie = kf(f, [[e, 1], [e + 2, 1.08, E.out], [e + 6, 0, E.in]]);
        const montee = kf(f, [[e + 2, 0], [e + 6, -90, E.in]]);
        const opa = kf(f, [[e + 4, 1], [e + 6, 0, E.linear]]);
        const flotte = noise(`hook${i}`, f / 14) * 3;
        const sx = pop * sortie * (1 + ecr * 0.7);
        const sy = pop * sortie * (1 - ecr);
        const c = Math.max(4, Math.round(l.taille / 16));
        return (
          <div
            key={i}
            style={{
              fontFamily: POLICE_TITRE,
              fontWeight: 700,
              fontSize: l.taille,
              lineHeight: 1.1,
              letterSpacing: l.taille * 0.01,
              wordSpacing: l.taille * 0.16,
              color: l.couleur,
              whiteSpace: 'nowrap',
              textShadow: ombreEscalier(c, c, 3),
              opacity: opa,
              transform: `translateY(${montee + flotte}px) rotate(${l.rot}deg) scale(${sx}, ${sy})`,
              transformOrigin: '50% 90%',
              marginTop: i === 2 ? 4 : 0,
            }}
          >
            {l.texte}
          </div>
        );
      })}
    </div>
  );
};

// ---------------------------------------------------------------------------------------------
// 2) PASTILLE DE SÉRIE « ANIMAUX »
// ---------------------------------------------------------------------------------------------

/** Patte en pixels (7×6), 1 = plein. */
const PATTE = ['0100010', '1100011', '0001000', '0111110', '1111111', '0111110'];

const Patte: React.FC<{ px: number; couleur: string }> = ({ px, couleur }) => (
  <div style={{ position: 'relative', width: 7 * px, height: 6 * px, flexShrink: 0 }}>
    {PATTE.flatMap((ligne, y) =>
      ligne.split('').map((v, x) =>
        v === '1' ? (
          <div key={`${x}-${y}`} style={{ position: 'absolute', left: x * px, top: y * px, width: px, height: px, background: couleur }} />
        ) : null,
      ),
    )}
  </div>
);

const Pastille: React.FC<{ f: number }> = ({ f }) => {
  // entrée : petit pop dès l'image 0 (lisible tout de suite)
  const pop = kf(f, [[0, 0.86], [6, 1, E.outBack]]);
  const hop = wobble(f, BEATS.impactBuche, -7, 3.2, 7);
  // plan E : la pastille se resserre (espacement, marges, taille)
  const serre = kf(f, [[SHOTS.E.from, 0], [SHOTS.E.from + 10, 1, E.inOut]]);
  const serreRebond = wobbleCos(f, SHOTS.E.from + 10, 0.04, 3, 7);
  const echelle = pop * (1 - 0.08 * serre) * (1 + (serre > 0 ? serreRebond : 0));
  const pad = 16 - 5 * serre;
  const espace = 4 - 3 * serre;
  // reflet qui traverse de temps en temps
  const cycle = 90;
  const ph = ((f + 40) % cycle) / 14;
  const reflet = ph <= 1 ? ph : -1;
  return (
    <div
      style={{
        position: 'absolute',
        left: SAFE.gauche,
        top: SAFE.haut + 14,
        transform: `translateY(${hop}px) scale(${echelle})`,
        transformOrigin: '0% 50%',
      }}
    >
      {/* ombre portée en bloc */}
      <div style={{ position: 'absolute', inset: 0, transform: 'translate(6px, 6px)', background: 'rgba(20,12,6,0.45)', clipPath: coinsPixel(6) }} />
      {/* contour sombre */}
      <div style={{ position: 'relative', background: C.encre, padding: 4, clipPath: coinsPixel(6) }}>
        <div
          style={{
            position: 'relative',
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            gap: 12 - 3 * serre,
            padding: `10px ${pad}px 12px ${pad - 2}px`,
            background: C.serie,
            boxShadow: `inset 0 5px 0 ${C.serieClair}, inset 0 -6px 0 ${C.serieSombre}`,
            clipPath: coinsPixel(4),
          }}
        >
          <Patte px={5} couleur={C.blanc} />
          <span
            style={{
              fontFamily: POLICE_PIXEL,
              fontSize: 34,
              lineHeight: 1,
              letterSpacing: espace,
              color: C.blanc,
              textShadow: `3px 3px 0 ${C.serieSombre}`,
              marginTop: 2,
            }}
          >
            ANIMAUX
          </span>
          {reflet >= 0 ? (
            <div
              style={{
                position: 'absolute',
                top: -20,
                bottom: -20,
                width: 26,
                left: `${-20 + reflet * 130}%`,
                background: 'rgba(255,255,255,0.45)',
                transform: 'skewX(-20deg)',
              }}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------------------------
// 3) SOUS-TITRES MOT PAR MOT
// ---------------------------------------------------------------------------------------------

type MotT = { mot: string; a: number; b: number };
type Paquet = { ligne: string; mots: MotT[]; a: number; b: number; /** false = le paquet suivant enchaîne sans fondu */ fondu?: boolean };

/** Suites de mots affichées d'un bloc (nombres en chiffres : le même « 800 » que le compteur). */
const FUSIONS: { mots: string[]; en: string }[] = [{ mots: ['huit', 'cents'], en: String(MESURE_M) }];
const brut = (m: string) => m.replace(/[.,;:!?…]+$/, '').toLowerCase();
function fusionne(mots: MotT[]): MotT[] {
  const out: MotT[] = [];
  for (let i = 0; i < mots.length; i++) {
    const r = FUSIONS.find((fu) => fu.mots.every((w, k) => mots[i + k] && brut(mots[i + k].mot) === w));
    if (!r) {
      out.push(mots[i]);
      continue;
    }
    const der = mots[i + r.mots.length - 1];
    const ponct = der.mot.match(/[.,;:!?…]+$/)?.[0] ?? '';
    out.push({ mot: r.en + ponct, a: mots[i].a, b: der.b });
    i += r.mots.length - 1;
  }
  return out;
}

/** Mots minutés en images absolues de la vidéo (voix.json si présent, sinon répartition de VOIX). */
export function motsMinutes(voix: VoixData | null): { id: string; mots: MotT[] }[] {
  if (voix) {
    const res: { id: string; mots: MotT[] }[] = [];
    for (const l of voix.lignes) {
      const v = VOIX.find((x) => x.id === l.id);
      if (!v) continue;
      res.push({
        id: l.id,
        mots: fusionne(l.mots.map((m) => ({ mot: m.mot, a: v.from + m.debut_s * FPS, b: v.from + m.fin_s * FPS }))),
      });
    }
    return res;
  }
  // repli : mots répartis sur la durée de la ligne, au prorata de leur longueur
  return VOIX.map((v) => {
    const mots = v.texte.split(/\s+/).filter(Boolean);
    const poids = mots.map((m) => m.length + 2.5);
    const total = poids.reduce((s, p) => s + p, 0);
    const a0 = v.from + 1;
    const duree = Math.max(1, v.to - 4 - a0);
    let acc = 0;
    return {
      id: v.id,
      mots: mots.map((m, i) => {
        const a = a0 + (acc / total) * duree;
        acc += poids[i];
        return { mot: m, a, b: a0 + (acc / total) * duree };
      }),
    };
  });
}

const FIN_PHRASE = /[.,;:!?…]$/;
/** Longueur max d'un paquet sur une ligne (lettres + espaces) à 84 px. */
const MAX_LETTRES = 17;

/** Regroupe en paquets de 2 à 4 mots (coupure sur ponctuation, pause, ou longueur). */
export function paquets(voix: VoixData | null): Paquet[] {
  const res: Paquet[] = [];
  for (const l of motsMinutes(voix)) {
    let cur: MotT[] = [];
    const pousse = () => {
      if (cur.length) res.push({ ligne: l.id, mots: cur, a: cur[0].a, b: cur[cur.length - 1].b });
      cur = [];
    };
    l.mots.forEach((m, i) => {
      cur.push(m);
      const suiv = l.mots[i + 1];
      const lettres = cur.reduce((s, x) => s + x.mot.length, 0) + cur.length - 1;
      const restants = l.mots.length - 1 - i;
      const coupe =
        !suiv ||
        cur.length >= 4 ||
        (cur.length >= 2 && FIN_PHRASE.test(m.mot)) ||
        (cur.length >= 2 && suiv.a - m.b > 0.35 * FPS) ||
        (cur.length >= 2 && lettres + 1 + suiv.mot.length > MAX_LETTRES);
      // évite de laisser un mot seul à la fin (le paquet passe alors sur 2 lignes)
      if (coupe && !(suiv && restants === 1 && cur.length < 4 && lettres + 1 + suiv.mot.length <= MAX_LETTRES + 2)) pousse();
    });
    pousse();
  }
  // durée d'affichage : jusqu'au paquet suivant, au plus fin du dernier mot + 12 images
  return res.map((p, i) => {
    const suiv = res[i + 1];
    const fin = p.b + 12;
    const enchaine = !!suiv && suiv.a - 2 <= fin;
    return { ...p, a: p.a - 2, b: enchaine ? suiv.a - 2 : fin, fondu: !enchaine };
  });
}

const nettoie = (m: string) => m.replace(/[.,;:…]+$/, '').toUpperCase();

/** Hauteur (centre) des sous-titres. */
export const SOUS_Y = H - SAFE.bas - 190;

const SousTitres: React.FC<{ f: number; liste: Paquet[] }> = ({ f, liste }) => {
  const p = liste.find((x) => f >= x.a && f < x.b && f >= SOUS_DEBUT);
  if (!p) return null;
  const t0 = Math.max(p.a, SOUS_DEBUT);
  const pop = kf(f, [[t0, 0.8], [t0 + 4, 1, E.outBack]]);
  const ecr = wobbleCos(f, t0, 0.12, 3, 8);
  const sortie = p.fondu ? kf(f, [[p.b - 3, 1], [p.b, 0.85, E.in]]) : 1;
  const opa = p.fondu ? kf(f, [[p.b - 3, 1], [p.b, 0, E.linear]]) : 1;
  // mot actif : dernier mot commencé
  let actif = 0;
  p.mots.forEach((m, i) => {
    if (f >= m.a - 1) actif = i;
  });
  return (
    <div
      style={{
        position: 'absolute',
        left: CX_UTILE - 440,
        width: 880,
        top: SOUS_Y,
        transform: `translateY(-50%) scale(${pop * sortie * (1 + ecr * 0.5)}, ${pop * sortie * (1 - ecr)})`,
        transformOrigin: '50% 60%',
        opacity: opa,
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'center',
        alignItems: 'baseline',
        columnGap: 56,
        rowGap: 0,
      }}
    >
      {p.mots.map((m, i) => {
        const estActif = i === actif;
        // les mots longs grossissent moins (sinon ils mangent l'espace avec leurs voisins : « GÉNÉRATIONSDE »)
        const long = nettoie(m.mot).length > 8;
        const saut = estActif ? (long ? 1.03 : 1.06) + wobbleCos(f, Math.max(m.a - 1, t0), long ? 0.04 : 0.1, 4, 9) : 1;
        return (
          <span
            key={i}
            style={{
              display: 'inline-block',
              fontFamily: POLICE_TITRE,
              fontWeight: 700,
              fontSize: 84,
              lineHeight: 1.12,
              color: estActif ? C.jaune : C.blanc,
              textShadow: ombreEscalier(5, 5, 2),
              transform: `scale(${saut}) translateY(${estActif ? -4 : 0}px)`,
              transformOrigin: '50% 80%',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            {nettoie(m.mot)}
          </span>
        );
      })}
    </div>
  );
};

// ---------------------------------------------------------------------------------------------
// 4) CADRE SATELLITE + LIGNE DE MESURE (plan C)
// ---------------------------------------------------------------------------------------------

const CADRE = { g: 52, d: W - 52, h: SAFE.haut + 118, b: H - SAFE.bas - 20 };

const Coin: React.FC<{ x: number; y: number; sx: 1 | -1; sy: 1 | -1 }> = ({ x, y, sx, sy }) => {
  const L = 76, e = 6;
  const ombre = `drop-shadow(2px 2px 0 ${C.hudOmbre})`;
  return (
    <div style={{ position: 'absolute', left: x, top: y, filter: ombre }}>
      <div style={{ position: 'absolute', background: C.hud, left: sx > 0 ? 0 : -L, top: sy > 0 ? 0 : -e, width: L, height: e }} />
      <div style={{ position: 'absolute', background: C.hud, left: sx > 0 ? 0 : -e, top: sy > 0 ? 0 : -L, width: e, height: L }} />
    </div>
  );
};

const Tape: React.FC<{ texte: string; n: number }> = ({ texte, n }) => {
  const k = clamp(Math.floor(n), 0, texte.length);
  return (
    <>
      {texte.slice(0, k)}
      <span style={{ opacity: 0 }}>{texte.slice(k)}</span>
    </>
  );
};

const CadreSatellite: React.FC<{ f: number; coords: string }> = ({ f, coords }) => {
  const { from, to } = SHOTS.C;
  if (f < from || f >= to) return null;
  const u = f - from;
  const entre = kf(f, [[from, 0], [from + 9, 1, E.outBack]]);
  const sort = kf(f, [[to - 6, 0], [to - 1, 1, E.in]]);
  const ecart = (1 - entre) * 120 + sort * 60;
  const opa = clamp01(entre * 1.4) * (1 - sort);
  const { g, d, h, b } = CADRE;
  // balayage : un passage franc à l'entrée (acquisition), puis des passages discrets
  const acq = clamp01(u / 16);
  const periode = 52;
  const ph = u < 16 ? acq : ((u - 16) % periode) / periode;
  const yScan = h + (b - h) * ph;
  const forceScan = u < 16 ? 0.55 : 0.22;
  const clign = Math.floor(f / 8) % 2 === 0;
  const tx = 30;
  return (
    <AbsoluteFill style={{ opacity: opa, pointerEvents: 'none' }}>
      {/* trame de lignes très légère à l'intérieur du cadre */}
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
      {/* bande de balayage */}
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
      {/* coins de visée */}
      <Coin x={g - ecart} y={h - ecart} sx={1} sy={1} />
      <Coin x={d + ecart} y={h - ecart} sx={-1} sy={1} />
      <Coin x={g - ecart} y={b + ecart} sx={1} sy={-1} />
      <Coin x={d + ecart} y={b + ecart} sx={-1} sy={-1} />
      {/* repères au milieu des bords */}
      {[
        [(g + d) / 2 - 1, h - ecart, 3, 20],
        [(g + d) / 2 - 1, b + ecart - 20, 3, 20],
        [g - ecart, (h + b) / 2 - 1, 20, 3],
        [d + ecart - 20, (h + b) / 2 - 1, 20, 3],
      ].map(([x, y, w, hh], i) => (
        <div key={i} style={{ position: 'absolute', left: x, top: y, width: w, height: hh, background: C.hud, opacity: 0.8 }} />
      ))}
      {/* étiquettes HUD */}
      <div
        style={{
          position: 'absolute',
          left: g + tx,
          top: h + 26,
          fontFamily: POLICE_PIXEL,
          color: C.hud,
          textShadow: `3px 3px 0 ${C.hudOmbre}`,
          lineHeight: 1.25,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 42 }}>
          <div style={{ width: 22, height: 22, background: clign ? '#FF4D3D' : 'rgba(255,77,61,0.25)', boxShadow: `3px 3px 0 ${C.hudOmbre}` }} />
          <span>
            <Tape texte="IMAGE SATELLITE" n={(u - 3) * 1.4} />
          </span>
        </div>
        <div style={{ fontSize: 30, opacity: 0.92, marginTop: 6, letterSpacing: 1 }}>
          <Tape texte={pourPixel(coords)} n={(u - 12) * 1.6} />
        </div>
      </div>
      <div
        style={{
          position: 'absolute',
          left: g + tx,
          top: b - 62,
          fontFamily: POLICE_PIXEL,
          fontSize: 24,
          color: C.hud,
          opacity: 0.85,
          textShadow: `3px 3px 0 ${C.hudOmbre}`,
        }}
      >
        <Tape texte="PARC NATIONAL WOOD BUFFALO · CANADA" n={(u - 20) * 1.8} />
      </div>
    </AbsoluteFill>
  );
};

const Mesure: React.FC<{ f: number; projeter: Projeter; damEnds: [V3, V3]; damPath?: V3[] }> = ({ f, projeter, damEnds, damPath }) => {
  const { mesureDebut: d0, mesureFin: d1 } = BEATS;
  if (f < d0 - 2 || f >= SHOTS.C.to) return null;
  // tracé écran : la crête projetée (repli : la corde entre les deux bouts)
  const pts = (damPath && damPath.length >= 2 ? damPath : damEnds).map(projeter);
  if (pts.some((q) => !q.visible)) return null;
  const cumul = [0];
  for (let i = 1; i < pts.length; i++) cumul.push(cumul[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  const total = cumul[cumul.length - 1] || 1;
  const A = pts[0];
  const B = pts[pts.length - 1];
  const p = easeOutCubic((f - d0) / (d1 - d0));
  // points tracés jusqu'à p × longueur, tête P interpolée sur le segment courant
  const cible = p * total;
  const trace: { x: number; y: number }[] = [A];
  let P = A;
  for (let i = 1; i < pts.length; i++) {
    if (cumul[i] <= cible) {
      trace.push(pts[i]);
      P = pts[i];
      continue;
    }
    const u = (cible - cumul[i - 1]) / (cumul[i] - cumul[i - 1] || 1);
    P = { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * u, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * u, visible: true };
    trace.push(P);
    break;
  }
  const polyTrace = trace.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' ');
  /** normale unitaire au segment (a → b) */
  const normale = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: -(b.y - a.y) / l, y: (b.x - a.x) / l };
  };
  // tics de bout perpendiculaires à la tangente locale (premier et dernier segment)
  const nA = normale(pts[0], pts[1]);
  const nB = normale(pts[pts.length - 2], pts[pts.length - 1]);
  const dx = B.x - A.x, dy = B.y - A.y;
  const len = Math.hypot(dx, dy) || 1;
  // étiquette : sur la normale de la corde, côté lac (côté opposé au ventre de l'arc), dans l'aplat vide
  let nx = -dy / len, ny = dx / len;
  const milieu = pts[Math.floor(pts.length / 2)];
  const ventre = (milieu.x - (A.x + B.x) / 2) * nx + (milieu.y - (A.y + B.y) / 2) * ny;
  if (ventre > 0) {
    nx = -nx;
    ny = -ny;
  }
  const tick = 26;
  const fini = f >= d1;
  const sort = kf(f, [[SHOTS.C.to - 6, 1], [SHOTS.C.to - 1, 0, E.in]]);
  const popA = kf(f, [[d0 - 2, 0], [d0 + 3, 1, E.outBack]]);
  const popB = fini ? kf(f, [[d1, 0], [d1 + 4, 1, E.outBack]]) : 0;
  const tickAt = (q: { x: number; y: number }, n: { x: number; y: number }, s: number) => (
    <line x1={q.x - n.x * tick * s} y1={q.y - n.y * tick * s} x2={q.x + n.x * tick * s} y2={q.y + n.y * tick * s} />
  );
  // étiquette du compteur : au milieu de la corde, décalée sur la normale côté lac, gardée dans la zone sûre
  const demiL = 190, demiH = 56;
  const off = Math.abs(nx) * demiL + Math.abs(ny) * demiH + 60;
  const lx = clamp((A.x + B.x) / 2 + nx * off, SAFE.gauche + 190, W - SAFE.droite - 190);
  const ly = clamp((A.y + B.y) / 2 + ny * off, SAFE.haut + 260, H - SAFE.bas - 320);
  const valeur = Math.round(MESURE_M * p);
  const popLabel = kf(f, [[d0, 0], [d0 + 5, 1, E.outBack]]);
  const flashLabel = fini ? wobbleCos(f, d1, 0.28, 3.2, 6) : 0;
  const tf = f - d1;
  const etincelles = fini && tf < 12;
  return (
    <AbsoluteFill style={{ opacity: sort, pointerEvents: 'none' }}>
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        {/* contour sombre */}
        <g stroke={C.hudOmbre} strokeWidth={16} strokeLinecap="square" strokeLinejoin="round" fill="none">
          {p > 0 ? <polyline points={polyTrace} /> : null}
          {popA > 0 ? tickAt(A, nA, popA) : null}
          {popB > 0 ? tickAt(B, nB, popB) : null}
        </g>
        <g stroke={fini ? C.jaune : C.blanc} strokeWidth={7} strokeLinecap="square" strokeLinejoin="round" fill="none">
          {p > 0 ? <polyline points={polyTrace} /> : null}
          {popA > 0 ? tickAt(A, nA, popA) : null}
          {popB > 0 ? tickAt(B, nB, popB) : null}
        </g>
        {/* tête du tracé */}
        {!fini && p > 0 ? (
          <g>
            <rect x={P.x - 13} y={P.y - 13} width={26} height={26} fill={C.hudOmbre} />
            <rect x={P.x - 8} y={P.y - 8} width={16} height={16} fill={C.blanc} />
            <rect x={P.x - 22} y={P.y - 22} width={44} height={44} fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth={3} />
          </g>
        ) : null}
        {/* flash d'arrivée : anneau carré + éclats de pixels */}
        {etincelles ? (
          <g>
            <rect
              x={B.x - (14 + tf * 9)}
              y={B.y - (14 + tf * 9)}
              width={2 * (14 + tf * 9)}
              height={2 * (14 + tf * 9)}
              fill="none"
              stroke={C.jaune}
              strokeWidth={Math.max(1, 8 - tf * 0.6)}
              opacity={1 - tf / 12}
              transform={`rotate(45 ${B.x} ${B.y})`}
            />
            {Array.from({ length: 8 }, (_, i) => {
              const ang = (i / 8) * Math.PI * 2 + 0.3;
              const r = 22 + easeOutCubic(tf / 12) * 110;
              const s = 14 * (1 - tf / 12);
              return (
                <rect key={i} x={B.x + Math.cos(ang) * r - s / 2} y={B.y + Math.sin(ang) * r - s / 2} width={s} height={s} fill={i % 2 ? C.blanc : C.jaune} />
              );
            })}
          </g>
        ) : null}
      </svg>
      {/* compteur */}
      <div
        style={{
          position: 'absolute',
          left: lx,
          top: ly,
          transform: `translate(-50%, -50%) scale(${popLabel * (1 + flashLabel)})`,
        }}
      >
        <div style={{ background: C.encre, padding: 5, clipPath: coinsPixel(6) }}>
          <div
            style={{
              background: fini ? '#2A1F0E' : 'rgba(10,26,34,0.96)',
              padding: '20px 26px 16px',
              clipPath: coinsPixel(4),
              fontFamily: POLICE_CHIFFRES,
              fontSize: 58,
              lineHeight: 1,
              color: fini ? C.jaune : C.blanc,
              textShadow: `5px 5px 0 ${C.encre}`,
              whiteSpace: 'nowrap',
              textAlign: 'right',
              width: 5 * 58 + 6,
            }}
          >
            {valeur}
            <span style={{ fontSize: 44, marginLeft: 16 }}>m</span>
          </div>
        </div>
      </div>
      {/* petit flash plein écran */}
      {fini && tf < 8 ? <AbsoluteFill style={{ background: '#FFF8D8', opacity: 0.22 * Math.exp(-tf / 2.2) }} /> : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// Composant principal
// ---------------------------------------------------------------------------------------------

export const Habillage: React.FC<HabillageProps> = ({ f, voix, projeter, damEnds, damPath, coords = COORDS_COURT }) => {
  usePolices();
  const liste = useMemo(() => paquets(voix), [voix]);
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <CadreSatellite f={f} coords={coords} />
      {projeter && damEnds ? <Mesure f={f} projeter={projeter} damEnds={damEnds} damPath={damPath} /> : null}
      <SousTitres f={f} liste={liste} />
      <Hook f={f} />
      <Pastille f={f} />
    </AbsoluteFill>
  );
};
