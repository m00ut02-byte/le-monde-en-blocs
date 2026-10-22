import React from 'react';
import { E, kf, wobbleCos } from '../../../anim/motion';
import { COULEURS, CX_UTILE } from '../../barrage/habillage/ui';
import { Lettres, aUnAccent, haloSombre, largeurLettres, traitImage, unites } from './texte';

// Sous-titres mot par mot, PARAMÉTRÉS PAR LE MINUTAGE : la même mécanique que ceux de la vidéo 2
// (src/blocs/pyramide/habillage/sousTitres.tsx, qui importe en dur le timing de la pyramide), sortie de son minutage.
// Une vidéo appelle `creerSousTitres(minutage, reglages)` UNE fois (au niveau du module) avec SON timing.ts et SA
// table de découpe, et reçoit `{ PAQUETS, SousTitres, DECOUPE_SUIVIE }`. La vidéo suivante n'a plus rien à copier :
//   import { creerSousTitres } from '../parachute/habillage/sousTitres';
//   const sous = creerSousTitres({ fps: FPS, voix: VOIX, plans: Object.values(SHOTS), fin: FIN_MARQUE.from }, { decoupe: DECOUPE, partielles: ['L01'] });
//   … <sous.SousTitres f={f} />
// Règles conservées : capitales de 56 px (pixel de lettre 8, réduit jusqu'à 6 pour tenir dans 840 px), découpage
// ÉDITORIAL (2 à 4 mots, « / » = second rang) vérifié contre la voix, secours automatique s'il ne correspond plus,
// mot dit en jaune qui saute, jamais à cheval sur une coupe, rien à partir de `fin`, « 20 » + « 000 » = un nombre.
// Nouveauté : une phrase « partielle » (celle du hook) dont la découpe ne cite QUE les mots que le hook n'écrit pas.

export type MotVoix = { mot: string; debut_s: number; fin_s: number };
export type LigneVoix = { id: string; from: number; to: number; mots: MotVoix[] };
export type PlanMinute = { id: string; from: number; to: number };
export type MinutageSousTitres = {
  fps: number;
  /** phrases placées (VOIX de timing.ts) */
  voix: LigneVoix[];
  /** plans dans l'ordre (Object.values(SHOTS)) : un paquet ne chevauche jamais une coupe */
  plans: PlanMinute[];
  /** première image SANS sous-titre (FIN_MARQUE.from) */
  fin: number;
};
export type ReglagesSousTitres = {
  /** découpage éditorial : un élément = un paquet ; « / » = passage au second rang ; mots de `affiche`, dans l'ordre */
  decoupe: Record<string, string[]>;
  /** phrases dont la découpe ne cite qu'une PARTIE des mots (le reste est écrit par le hook) ; paquets marqués `accroche` */
  partielles?: string[];
  /** phrases sans aucun sous-titre */
  sans?: string[];
  /** centre vertical (défaut 1300 : bande 1180-1420) et horizontal (défaut CX_UTILE = 498) */
  y?: number;
  cx?: number;
  /** largeur utile d'un rang, px (défaut 840) */
  largeur?: number;
  /** pixel de lettre nominal et minimal (défauts 8 et 6) */
  px?: number;
  pxMin?: number;
  /** avance du surlignage sur le minutage (défaut 2 images) et de l'apparition d'un paquet sur son premier mot (défaut 3) */
  avanceMot?: number;
  avancePaquet?: number;
  /** un paquet reste jusqu'à `tenue` images après la fin de son dernier mot, borné au plan (défaut 12) */
  tenue?: number;
};

export type MotMinute = { mot: string; a: number; b: number };
export type Paquet = {
  ligne: string;
  plan: string;
  /** un ou deux rangs de mots */
  rangs: MotMinute[][];
  /** affichage : [a, b[ en images globales, toujours DANS le plan `plan` */
  a: number;
  b: number;
  /** true = le paquet se referme en plein plan ; false = le suivant enchaîne, ou la coupe l'emporte */
  fondu: boolean;
  /** pixel de lettre de ce paquet (capitale = 7 × px) */
  px: number;
  /** true = paquet d'une phrase partielle (pendant le hook) : masqué par `<SousTitres accroche={false} />` */
  accroche?: boolean;
};

/** Attaque réelle de la voix dans chaque fichier Lxx.wav (s) : les fichiers commencent 30 ms avant. */
const ATTAQUE_FICHIER_S = 0.035;
/** Écart entre deux mots, en pixels de lettre. */
const ECART_MOTS = 5;

/**
 * Texte affiché d'un mot : capitales ; la ponctuation finale tombe (« . ; : … »), sauf « ? » et « ! » ;
 * la virgule ne reste qu'au MILIEU d'un rang.
 */
export function afficheMot(mot: string, finDeRang: boolean): string {
  let t = mot.toUpperCase().replace(/\s*[.;:…]+$/, '');
  if (finDeRang) t = t.replace(/,$/, '');
  return t;
}
const texteRang = (rang: MotMinute[]) => rang.map((m, i) => afficheMot(m.mot, i === rang.length - 1));
/** Largeur d'un rang, en pixels de lettre. */
export const unitesRang = (rang: MotMinute[]) => texteRang(rang).reduce((s, t) => s + unites(t), 0) + ECART_MOTS * (rang.length - 1);

/** Petits mots qui ne terminent pas un paquet (découpage automatique de secours). */
const LIANTS = new Set(['LE', 'LA', 'LES', 'UN', 'UNE', 'DES', 'DE', 'DU', 'AU', 'AUX', 'ET', 'OU', 'NI', 'NE', 'QUE', 'POUR', 'PAR', 'SUR', 'SOUS', 'SANS', 'EN', 'À', 'DANS', 'IL', 'ILS', 'ELLE', 'ON', 'CE']);

export type SousTitresCrees = {
  /** tous les paquets de la vidéo, dans l'ordre */
  PAQUETS: Paquet[];
  /** true pour chaque phrase dont le découpage vient de la table (false = secours automatique : la table ne suit plus la voix) */
  DECOUPE_SUIVIE: Record<string, boolean>;
  SousTitres: React.FC<{ f: number; /** false = sans les paquets des phrases partielles (défaut true) */ accroche?: boolean }>;
  /** réglages effectifs (repères pour les contrôles) */
  Y: number;
  AVANCE_MOT: number;
  AVANCE_PAQUET: number;
};

export function creerSousTitres(m: MinutageSousTitres, r: ReglagesSousTitres): SousTitresCrees {
  const Y = r.y ?? 1300;
  const CX = r.cx ?? CX_UTILE;
  const LARGEUR = r.largeur ?? 840;
  const PX = r.px ?? 8;
  const PX_MIN = r.pxMin ?? 6;
  const AVANCE_MOT = r.avanceMot ?? 2;
  const AVANCE_PAQUET = r.avancePaquet ?? 3;
  const TENUE = r.tenue ?? 12;
  const partielles = new Set(r.partielles ?? []);
  const sans = new Set(r.sans ?? []);
  const dernier = m.plans[m.plans.length - 1];
  const planDe = (f: number): PlanMinute => m.plans.find((s) => f >= s.from && f < s.to) ?? dernier;
  const planId = (id: string): PlanMinute => m.plans.find((s) => s.id === id) ?? dernier;

  const pxPaquet = (rangs: MotMinute[][]): number => {
    const u = Math.max(...rangs.map(unitesRang));
    return u * PX <= LARGEUR ? PX : Math.max(PX_MIN, Math.floor((LARGEUR / u) * 2) / 2);
  };

  /** Mots minutés d'une phrase ; « 20 » + « 000 » → un seul mot « 20 000 ». */
  const motsMinutes = (l: LigneVoix): MotMinute[] => {
    const mots: MotMinute[] = l.mots.map((x, i) => {
      const a = l.from + x.debut_s * m.fps;
      // premier mot : l'alignement le donne 1 à 4 images après l'attaque réelle → recalé sur l'attaque du fichier
      return { mot: x.mot, a: i === 0 ? Math.min(a, l.from + ATTAQUE_FICHIER_S * m.fps + AVANCE_MOT) : a, b: l.from + x.fin_s * m.fps };
    });
    const out: MotMinute[] = [];
    for (const x of mots) {
      const der = out[out.length - 1];
      if (der && /^\d{1,3}$/.test(der.mot) && /^\d{3}[.,;:!?…]?$/.test(x.mot)) out[out.length - 1] = { mot: `${der.mot} ${x.mot}`, a: der.a, b: x.b };
      else out.push(x);
    }
    return out;
  };

  /** Lit les rangs d'un paquet à partir du mot k ; null si les mots ne correspondent pas. */
  const lire = (mots: MotMinute[], k0: number, paquet: string): { rangs: MotMinute[][]; k: number } | null => {
    let k = k0;
    const rangs: MotMinute[][] = [];
    for (const texte of paquet.split(' / ')) {
      const rang: MotMinute[] = [];
      let acc = '';
      while (acc !== texte) {
        const x = mots[k++];
        if (!x) return null;
        acc = acc ? `${acc} ${x.mot}` : x.mot;
        if (acc.length > texte.length || !texte.startsWith(acc)) return null;
        rang.push(x);
      }
      rangs.push(rang);
    }
    return { rangs, k };
  };

  /** Applique la table à une phrase ; null si elle ne correspond pas aux mots de la voix. */
  const decoupeEditoriale = (l: LigneVoix, mots: MotMinute[]): MotMinute[][][] | null => {
    const table = r.decoupe[l.id];
    if (!table) return null;
    const partielle = partielles.has(l.id);
    let k = 0;
    const paquets: MotMinute[][][] = [];
    for (const p of table) {
      let lu = lire(mots, k, p);
      // phrase partielle : on saute les mots que la table ne cite pas (ils sont écrits ailleurs, par le hook)
      if (!lu && partielle) for (let d = k + 1; d < mots.length && !lu; d++) lu = lire(mots, d, p);
      if (!lu) return null;
      paquets.push(lu.rangs);
      k = lu.k;
    }
    return partielle || k === mots.length ? paquets : null;
  };

  /** Secours : programmation dynamique, 2 à 4 mots par paquet, coupure après une ponctuation, jamais après un petit mot. */
  const decoupeAuto = (mots: MotMinute[]): MotMinute[][][] => {
    const n = mots.length;
    const best: number[] = [0];
    const prev: number[] = [0];
    for (let j = 1; j <= n; j++) {
      best[j] = Infinity;
      const der = mots[j - 1].mot;
      const fin = j === n ? 0 : /[.?!:;…]$/.test(der) ? -30 : /,$/.test(der) ? -12 : LIANTS.has(afficheMot(der, true)) ? 25 : 0;
      for (let i = Math.max(0, j - 4); i < j; i++) {
        const g = mots.slice(i, j);
        const dedans = g.slice(0, -1).filter((x) => /[.?!:;…]$/.test(x.mot)).length * 60;
        const large = Math.max(0, unitesRang(g) * PX_MIN - LARGEUR) * 2;
        const c = best[i] + 10 + (g.length === 1 ? 40 : 0) + dedans + large + fin;
        if (c < best[j]) {
          best[j] = c;
          prev[j] = i;
        }
      }
    }
    const out: MotMinute[][][] = [];
    for (let j = n; j > 0; j = prev[j]) out.unshift([mots.slice(prev[j], j)]);
    return out;
  };

  const DECOUPE_SUIVIE: Record<string, boolean> = {};
  const bruts: Omit<Paquet, 'fondu'>[] = [];
  for (const l of m.voix) {
    if (sans.has(l.id)) continue;
    const partielle = partielles.has(l.id);
    const mots = motsMinutes(l);
    const edito = decoupeEditoriale(l, mots);
    DECOUPE_SUIVIE[l.id] = edito !== null;
    // une phrase partielle dont la table ne suit plus la voix n'est PAS sous-titrée (le hook la porte déjà)
    if (!edito && partielle) continue;
    for (const rangs of edito ?? decoupeAuto(mots)) {
      const tous = rangs.flat();
      bruts.push({ ligne: l.id, plan: planDe(Math.round(tous[0].a)).id, rangs, a: tous[0].a, b: tous[tous.length - 1].b, px: pxPaquet(rangs), ...(partielle ? { accroche: true } : {}) });
    }
  }
  // durée d'affichage : jusqu'au paquet suivant (s'il suit de près), sinon fin du dernier mot + TENUE images,
  // toujours bornée au plan (jamais à cheval sur une coupe) et à la fin de marque
  const PAQUETS: Paquet[] = bruts.map((p, i) => {
    const plan = planId(p.plan);
    const suiv = bruts[i + 1];
    const debut = Math.max(plan.from, p.a - AVANCE_PAQUET);
    const fin = Math.min(plan.to, m.fin, p.b + TENUE);
    const enchaine = !!suiv && suiv.plan === p.plan && suiv.a - AVANCE_PAQUET <= fin;
    return { ...p, a: debut, b: enchaine ? suiv.a - AVANCE_PAQUET : fin, fondu: !enchaine && fin < plan.to };
  });

  const SousTitres: SousTitresCrees['SousTitres'] = ({ f, accroche = true }) => {
    if (f >= m.fin) return null;
    const p = PAQUETS.find((x) => f >= x.a && f < x.b);
    if (!p || (p.accroche && !accroche)) return null;
    const t0 = p.a;
    const pop = kf(f, [[t0, 0.8], [t0 + 4, 1, E.outBack]]);
    const ecr = wobbleCos(f, t0, 0.12, 3, 8);
    // sortie en plein plan : le paquet reste PLEIN et s'aplatit en 2 images ; à une coupe, il tient jusqu'à la dernière image
    const ferme = p.fondu ? kf(f, [[p.b - 2.5, 0], [p.b, 1, E.in]]) : 0;
    const px = p.px;
    const gabarit = traitImage(px, COULEURS.blanc);
    const surplus = 2 * (gabarit.contour ?? 0) + (gabarit.relief ?? 0);
    const tous = p.rangs.flat();
    let actif = 0;
    tous.forEach((x, i) => {
      if (f >= x.a - AVANCE_MOT) actif = i;
    });
    let idx = 0;
    return (
      <div
        style={{
          position: 'absolute',
          left: CX - LARGEUR / 2 - 40,
          width: LARGEUR + 80,
          top: Y,
          transform: `translateY(-50%) scale(${pop * (1 + ecr * 0.5) * (1 + 0.08 * ferme)}, ${pop * (1 - ecr) * (1 - 0.85 * ferme)})`,
          transformOrigin: '50% 60%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          filter: haloSombre(px),
        }}
      >
        {p.rangs.map((rang, ri) => {
          const textes = texteRang(rang);
          // deux rangs : ils se touchent presque (le contour fait l'écart), sauf si le second porte un accent
          const ecartRang = ri === 0 ? 0 : textes.some(aUnAccent) ? Math.round(px * 3.2) - surplus + (gabarit.contour ?? 0) * 2 : Math.round(px * 0.6);
          return (
            <div key={ri} style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-end', columnGap: ECART_MOTS * px - surplus, marginTop: ecartRang }}>
              {rang.map((x, i) => {
                const k = idx++;
                const estActif = k === actif;
                const txt = textes[i];
                const chiffre = /^\d/.test(txt);
                // le mot actif grossit, mais jamais de plus de ~13 px de chaque côté (pas de mots collés)
                const marge = 26 / Math.max(1, largeurLettres(txt, px));
                const tMot = Math.max(x.a - AVANCE_MOT, t0);
                const saut = estActif ? 1 + Math.min(chiffre ? 0.1 : 0.06, marge * 0.6) + Math.min(0.1, marge * 0.4) * wobbleCos(f, tMot, 1, 4, 9) : 1;
                return (
                  <div key={i} style={{ transform: `scale(${saut}) translateY(${estActif ? -4 : 0}px)`, transformOrigin: '50% 80%', flexShrink: 0 }}>
                    <Lettres texte={txt} {...traitImage(px, estActif ? COULEURS.jaune : COULEURS.blanc)} />
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    );
  };

  return { PAQUETS, DECOUPE_SUIVIE, SousTitres, Y, AVANCE_MOT, AVANCE_PAQUET };
}
