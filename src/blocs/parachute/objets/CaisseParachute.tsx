import React from 'react';
import { Box, Joint } from '../../kit/rig';
import type { V3 } from '../../kit/camera';
import { attachesCaisse, Caisse, CAISSE, lesOuvertures, Ouverture } from './Caisse';
import { attachesToile, Toile, TOILE } from './Toile';
import { clamp, Fil, lerp, lisse, mix3, plus, texToile, tourne } from './outils';

// LA vedette : la caisse sous son parachute. Tout est fonction pure des props.
// Origine : le point où se trouve le dessous de la caisse quand elle pend à la verticale (c'est donc le point
// de contact à l'atterrissage). La toile est le point fixe du balancier : la caisse se balance dessous.

/** Balancement en degrés : un nombre = gauche-droite (autour de Z ; positif = la caisse part vers +X), ou [gauche-droite, avant-arrière] (positif = vers +Z). */
export type Balancement = number | [number, number];
const lesAngles = (b: Balancement | undefined): [number, number] => (b === undefined ? [0, 0] : typeof b === 'number' ? [b, 0] : b);
/** [gauche-droite, avant-arrière] → rotation de Joint (degrés, YXZ) qui envoie le bas du pendule de ce côté */
const rotPendule = (b: [number, number]): V3 => [-b[1], 0, b[0]];

export const PARACHUTE = {
  /** hauteur de l'anneau où convergent les suspentes, au-dessus du dessous de la caisse */
  anneau: CAISSE.hauteur + 0.85,
  /** hauteur du plan du bord de la toile au-dessus du dessous de la caisse (défaut de `hauteurToile`) */
  hauteurToile: 5.6,
  /** hauteur totale, sommet de la toile compris */
  hauteurTotale: 5.6 + TOILE.fleche,
  /** direction par défaut de l'affaissement (x, z) : en arrière à gauche, hors du passage du castor */
  cote: [-0.75, -0.66] as [number, number],
  /** distance du centre de la toile affaissée au centre de la caisse (pour une toile de diamètre standard) */
  distanceAuSol: 4.3,
} as const;

export type PropsCaisseParachute = {
  /** point où pend le dessous de la caisse (verticale de la toile) : le point de contact à l'atterrissage */
  position?: V3;
  /** rotation de l'ensemble autour de Y, degrés (0 = la fenêtre de la caisse regarde +Z) */
  lacet?: number;
  /** image courante : la toile respire et ondule, les suspentes vibrent (sans elle, tout est immobile) */
  f?: number;
  /** ouverture de la caisse : 0 = fermée … 1 = à plat ; [gauche, droite] pour décaler les deux moitiés */
  ouverture?: Ouverture;
  /** gonflement de la toile : 0 = en torche, 1 = gonflée, jusqu'à 1,2 pour le dépassement du pop */
  gonflement?: number;
  /** balancement de l'ensemble sous la toile, en degrés (voir `Balancement`) */
  balancement?: Balancement;
  /** angle propre de la caisse sous l'anneau (elle suit avec retard) ; défaut : 0,7 × `balancement` */
  balancementCaisse?: Balancement;
  /** affaissement au sol : 0 = en l'air, 1 = la toile étalée par terre, à côté de la caisse */
  affaissement?: number;
  /** direction (x, z) où la toile retombe (défaut PARACHUTE.cote : en arrière à gauche) */
  cote?: [number, number];
  /** hauteur du sol sous la toile affaissée, par rapport à l'origine (défaut 0 : terrain plat) */
  solToile?: number;
  /** écrasement de la caisse (1 = repos ; 0,85 au contact) */
  ecrase?: number;
  /** amplitude de la respiration et de l'ondulation de la toile (défaut 1) */
  respiration?: number;
  ondulation?: number;
  /** diamètre de la toile (défaut TOILE.diametre = 5,6 ≈ 4 largeurs de caisse) */
  diametre?: number;
  /** hauteur du bord de la toile au-dessus du dessous de la caisse (défaut 5,6) : la raccourcir pour un cadrage serré */
  hauteurToile?: number;
  /** épaisseur des suspentes (défaut 0,03 ; 0,06 pour qu'elles se lisent de loin) */
  epaisseurSuspentes?: number;
  /** 'loin' : toile de 9 colonnes, caisse en un pavé, 4 suspentes (ribambelle) */
  detail?: 'pres' | 'loin';
  /** décale respiration et ondulation d'un parachute à l'autre */
  graine?: number;
  echelle?: number;
  /** le castor : posé sur le plancher de la caisse (origine REPERES_CAISSE.plancher), il regarde +Z et suit tous les mouvements */
  children?: React.ReactNode;
};

type Calcul = {
  /** dessous de la caisse et sa rotation (repère local du parachute) */
  base: V3;
  rotCaisse: V3;
  anneau: V3;
  toile: V3;
  rotToile: V3;
  sol: number;
  a: number;
};

function calcule(p: PropsCaisseParachute): Calcul {
  const yT = p.hauteurToile ?? PARACHUTE.hauteurToile;
  const yA = PARACHUTE.anneau;
  const a = clamp(p.affaissement ?? 0);
  const tenu = 1 - lisse(a * 3); // le balancement s'éteint dès que la toile lâche
  const b = lesAngles(p.balancement).map((v) => v * tenu) as [number, number];
  const bc = (p.balancementCaisse === undefined ? b.map((v) => v * 0.7) : lesAngles(p.balancementCaisse).map((v) => v * tenu)) as [number, number];
  const sol = p.solToile ?? 0;
  const D = p.diametre ?? TOILE.diametre;
  const c0 = p.cote ?? PARACHUTE.cote;
  const lc = Math.hypot(c0[0], c0[1]) || 1;
  const dx = c0[0] / lc, dz = c0[1] / lc;

  const pivot: V3 = [0, yT, 0];
  const anneauPendu = plus(pivot, tourne([0, -(yT - yA), 0], rotPendule(b)));
  const rotCaisse = rotPendule(bc);
  // la caisse reste accrochée sous l'anneau suspendu, même quand l'anneau (détendu) tombe à terre
  const base = plus(anneauPendu, tourne([0, -yA, 0], rotCaisse));

  // toile : en l'air elle s'incline de moitié avec le balancier ; à l'affaissement elle bascule, glisse de côté et se couche
  const dist = PARACHUTE.distanceAuSol + (D - TOILE.diametre) / 2;
  const e = lisse(a);
  const auSol: V3 = [dx * dist, sol + 0.02, dz * dist];
  const toile: V3 = [lerp(0, auSol[0], e), lerp(yT, auSol[1], Math.pow(a, 1.35)), lerp(0, auSol[2], e)];
  const penche = Math.sin(Math.PI * Math.pow(a, 0.75)) * 46;
  const rotB = rotPendule([b[0] * 0.5, b[1] * 0.5]);
  const rotToile: V3 = [rotB[0] + penche * dz, 0, rotB[2] - penche * dx];

  // anneau : il tombe à terre du côté de la toile dès que les suspentes se détendent
  const anneauSol: V3 = [dx * 1.5, sol + 0.05, dz * 1.5];
  const k = lisse(a * 2.4);
  const anneau = mix3(anneauPendu, anneauSol, k);
  anneau[1] = lerp(anneauPendu[1], anneauSol[1], Math.pow(k, 1.8));
  return { base, rotCaisse, anneau, toile, rotToile, sol, a };
}

/**
 * Où est la caisse suspendue, dans le MONDE (pour y accrocher une étiquette, viser avec la caméra, projeter
 * un calque 2D) : dessous de la caisse, rotation [tangage, lacet, roulis] en degrés, centre du volume,
 * centre du plan du bord de la toile, sommet de la toile.
 */
export function poseSuspendue(p: Pick<PropsCaisseParachute, 'position' | 'lacet' | 'balancement' | 'balancementCaisse' | 'affaissement' | 'hauteurToile' | 'echelle' | 'cote' | 'solToile' | 'diametre'>): { base: V3; rotation: V3; centre: V3; toile: V3; sommet: V3 } {
  const c = calcule(p);
  const ech = p.echelle ?? 1, lacet = p.lacet ?? 0, pos = p.position ?? [0, 0, 0];
  const monde = (v: V3): V3 => plus(pos, tourne([v[0] * ech, v[1] * ech, v[2] * ech], [0, lacet, 0]));
  const centreLocal = plus(c.base, tourne([0, CAISSE.plancher + (CAISSE.hauteur - CAISSE.plancher) / 2, 0], c.rotCaisse));
  return {
    base: monde(c.base),
    rotation: [c.rotCaisse[0], lacet, c.rotCaisse[2]],
    centre: monde(centreLocal),
    toile: monde(c.toile),
    sommet: monde(plus(c.toile, tourne([0, TOILE.fleche * ((p.diametre ?? TOILE.diametre) / TOILE.diametre) * (1 - c.a), 0], c.rotToile))),
  };
}

const COULEUR_SUSPENTE = '#e6dfcc';
let anneauTex: ReturnType<typeof texToile> | null = null;

export const CaisseParachute: React.FC<PropsCaisseParachute> = (p) => {
  const { position = [0, 0, 0], lacet = 0, f = 0, ouverture, gonflement = 1, ecrase = 1, respiration = 1, ondulation = 1, diametre = TOILE.diametre, epaisseurSuspentes, detail = 'pres', graine = 0, echelle = 1, children } = p;
  const c = calcule(p);
  const loin = detail === 'loin';
  const ep = epaisseurSuspentes ?? (loin ? 0.06 : 0.03);
  const forme = { gonflement, affaissement: c.a, f, respiration, ondulation, graine, diametre };
  const nSusp = loin ? 4 : TOILE.suspentes;
  const bord = attachesToile(forme, nSusp).map((v) => plus(c.toile, tourne(v, c.rotToile)));
  const accroches = attachesCaisse(ouverture).map((v) => plus(c.base, tourne([v[0], v[1] * ecrase, v[2]], c.rotCaisse)));
  // suspentes : tendues en vol (elles vibrent à peine), molles et couchées à terre quand la toile s'affaisse
  const mou = lisse(c.a * 2.2);
  const [og, od] = lesOuvertures(ouverture);
  const detendu = Math.max(mou, clamp(Math.max(og, od) * 3) * 0.5);
  anneauTex ??= texToile('anneauParachute', 4, 4, ['#b9bcc2', '#a7abb2', '#c8cbd0'], { bord: '#6d7077' });
  return (
    <Joint at={position} rot={[0, lacet, 0]} scale={echelle}>
      <Joint at={c.toile} rot={c.rotToile}>
        <Toile {...forme} detail={loin ? 'loin' : 'pres'} />
      </Joint>
      {bord.map((b, i) => (
        <Fil key={i} a={c.anneau} b={b} ep={ep} couleur={COULEUR_SUSPENTE} mou={mou * (0.5 + 0.12 * (i % 3))} sol={c.sol + 0.03} ombre={!loin} troncons={loin ? 2 : 5} />
      ))}
      {accroches.map((q, i) => (loin && i % 2 ? null : <Fil key={i} a={c.anneau} b={q} ep={ep * 1.15} couleur="#8a7d52" mou={detendu * (0.3 + 0.08 * i)} sol={c.sol + 0.03} ombre={!loin} troncons={loin ? 2 : 4} />))}
      {loin ? null : (
        <Joint at={c.anneau} rot={[0, 45, 0]}>
          <Box size={[0.11, 0.07, 0.11]} skin={anneauTex} />
        </Joint>
      )}
      <Joint at={c.base} rot={c.rotCaisse}>
        <Caisse ouverture={ouverture} ecrase={ecrase} detail={detail}>
          {children}
        </Caisse>
      </Joint>
    </Joint>
  );
};

/** Version lointaine prête à l'emploi (ribambelle de parachutes) : mêmes props, `detail="loin"`. */
export const ParachuteLoin: React.FC<Omit<PropsCaisseParachute, 'detail' | 'children'>> = (p) => <CaisseParachute {...p} detail="loin" />;
