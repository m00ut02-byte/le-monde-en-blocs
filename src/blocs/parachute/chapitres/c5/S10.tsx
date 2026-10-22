import React from 'react';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { shake } from '../../../kit/camera';
import { E } from '../../../../anim/motion';
import { ArbreRonge, Castor, SORT_CAISSE, imagesRonge } from '../../../castor/Castor';
import { Poussiere } from '../../../pyramide/objets';
import { Vallee, REPERES_VALLEE as RV } from '../../decors/Vallee';
import { CaisseParachute, REPERES_CAISSE, etatDescente, instantsDescente, pointCaisse } from '../../objets';
import type { OptionsDescente } from '../../objets';
import { ETIQUETTE_IMPACT, EtiquetteSurtitre, TEXTES } from '../../habillage/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { CAM_ESSAI, Parterre, capVers, distXZ, imagesPour, lerp, mix3, pivotPour, rad, sat, versCap } from './commun';

// S10 — « Bilan : un seul castor perdu sur 76. » La vallée au matin, au ras de la prairie.
//  Premier plan (à gauche, au-dessus des sous-titres) : une caisse vient de se poser, « clac », son castor bondit
//  dehors, un peu sonné, puis file vers le ruisseau. Derrière : caisses ouvertes et toiles affaissées, des castors qui
//  filent, un qui saute à l'eau, un qui nage ; un dernier parachute se pose au fond ; un arbre rongé tombe en travers
//  du ruisseau. Étiquette « ARRIVÉS VIVANTS / 75 SUR 76 » sur « seul ».

const S = SHOTS.S10;

// ——— la caméra : au sud-ouest de la mise à l'eau, elle regarde vers le nord-est ———
const AZ = 60;
const U: [number, number] = [Math.sin(rad(AZ)), -Math.cos(rad(AZ))]; // axe de visée (x, z)
const R: [number, number] = [Math.cos(rad(AZ)), Math.sin(rad(AZ))]; // droite de l'écran
const P0: V3 = [14, 1.55, 19];
/** point du sol à `d` unités devant la caméra et `l` unités à droite */
const place = (d: number, l: number, dy = 0): V3 => {
  const x = P0[0] + U[0] * d + R[0] * l, z = P0[2] + U[1] * d + R[1] * l;
  return [x, RV.hauteurSol(x, z) + dy, z];
};
const surSol = (p: V3): V3 => [p[0], RV.hauteurSol(p[0], p[2]), p[2]];
const CAM0: Cam = { pos: P0, target: [P0[0] + U[0] * 20, -0.4, P0[2] + U[1] * 20], fov: 46, bokeh: 0.6, focus: 10 };
const CAM1: Cam = { pos: [P0[0] + U[0] * 1.2 + R[0] * 0.3, 1.5, P0[2] + U[1] * 1.2 + R[1] * 0.3], target: [P0[0] + U[0] * 20 + R[0] * 0.7, -0.33, P0[2] + U[1] * 20 + R[1] * 0.7], fov: 45, bokeh: 0.6, focus: 9.5 };

// ——— les instants ———
export const SEUL = motDe('L10', 'seul');
/** la caisse du premier plan : posée juste avant la coupe, elle s'ouvre (clac) trois images après */
const D_PREMIER: OptionsDescente = { depart: [0, 3, 0], arrivee: [0, 0, 0], debut: S.from - 90, contact: S.from - 60, delaiOuverture: 64, dureeAffaissement: 40, graine: 3 };
const PREMIER_AT = place(9.4, -0.75);
const PREMIER_LACET = -34;
export const CLAC_PREMIER = instantsDescente(D_PREMIER).clac;
const SORT_PREMIER = motDe('L10', 'Bilan') + 1;
const FILE_PREMIER = SORT_PREMIER + 38;
/** le dernier parachute, au fond à gauche */
const TARD_AT = place(16.6, 3.3);
export const CONTACT_TARD = motDe('L10', 'castor') + 2;
const D_TARD: OptionsDescente = { depart: [TARD_AT[0] + 3, TARD_AT[1] + 15, TARD_AT[2] - 2], arrivee: TARD_AT, debut: CONTACT_TARD - 74, contact: CONTACT_TARD, amplitude: 9, graine: 7 };
export const CLAC_TARD = instantsDescente(D_TARD).clac;
/** l'arbre rongé, au bord de l'eau */
const CHUTE_A = 62;
const RONGE_DEBUT = motDe('L10', 'perdu') + 2 - CHUTE_A;
export const IMPACT_ARBRE = RONGE_DEBUT + imagesRonge(CHUTE_A).impact;
export const CRAC_ARBRE = RONGE_DEBUT + imagesRonge(CHUTE_A).crac;
const ARBRE_AT = place(20.3, -1.7);

// ——— les caisses déjà ouvertes (toile à plat) : distance, écart, lacet ———
const CAISSES: { at: V3; lacet: number; graine: number }[] = [
  { at: place(14.4, 2.2), lacet: -95, graine: 11 },
  { at: place(17.6, -3.1), lacet: -40, graine: 12 },
  { at: place(13.6, -2.9), lacet: -110, graine: 13 },
  { at: place(5.6, 1.45), lacet: -150, graine: 16 },
];

// ——— les castors ———
const BERGE = RV.ruisseau.miseALEau;
const EAU: V3 = [RV.ruisseau.x(BERGE[2] + 0.6) - 1.3, RV.ruisseau.yAmont, BERGE[2] + 0.6];
const VIF = 1.35; // ils filent : les bonds de `file` joués plus vite
type Course = { de: V3; vers: V3; depart: number; graine: string; taille?: number };
/** le plongeur : il court jusqu'à la berge, saute, « plouf », nage */
const PLONGEUR_DE = surSol(mix3(BERGE, CAISSES[1].at, 4.4 / distXZ(BERGE, CAISSES[1].at)));
const PLONGEUR: Course = { de: PLONGEUR_DE, vers: BERGE, depart: S.from - 12, graine: 'plonge' };
const SAUT_PLONGEUR = PLONGEUR.depart + Math.ceil(imagesPour('file', distXZ(PLONGEUR.de, BERGE), 1, VIF));
export const PLOUF = SAUT_PLONGEUR + 9;
const COURSES: Course[] = [
  { de: place(14.6, 3.3), vers: place(19.6, 4.4), depart: S.from - 22, graine: 'c2' },
  { de: place(12.6, -1.6), vers: place(19.4, 1.4), depart: S.from + 14, graine: 'c3', taille: 0.92 },
];
/** celui qui sort de la caisse du second plan */
const SORT_SECOND = SEUL + 6;

const camS10 = (f: number): Cam => {
  const k = sat((f - S.from) / (S.to - S.from));
  const base: Cam = { ...CAM0, pos: mix3(CAM0.pos, CAM1.pos, E.out(k)), target: mix3(CAM0.target, CAM1.target, E.out(k)), fov: lerp(CAM0.fov, CAM1.fov, k) };
  return shake(shake(base, f, CLAC_PREMIER, 0.035, 10, 9), f, IMPACT_ARBRE, 0.03, 8, 8);
};

/** Un castor qui file en ligne droite (il suit le relief). */
const Coureur: React.FC<{ f: number; c: Course; jusqua?: number }> = ({ f, c, jusqua }) => {
  const l = Math.min(f, jusqua ?? f) - c.depart;
  if (l < 0) return null;
  const cap = capVers(c.de, c.vers);
  const taille = c.taille ?? 1;
  const [sx, sz] = versCap(cap);
  const lv = l * VIF;
  const a = Math.min(distXZ(c.de, c.vers), pivotAvance(lv, taille));
  const y = RV.hauteurSol(c.de[0] + sx * a, c.de[2] + sz * a);
  // arrivé au bord de l'eau : il s'arrête, renifle, regarde autour
  if (pivotAvance(lv, taille) >= distXZ(c.de, c.vers)) return <Castor f={l} action="idle" at={[c.vers[0], y, c.vers[2]]} yaw={cap} taille={taille} graine={c.graine} />;
  return <Castor f={lv} action="file" at={[c.de[0], lerp(c.de[1], y, 0.999), c.de[2]]} yaw={cap} taille={taille} graine={c.graine} />;
};
const pivotAvance = (l: number, taille: number) => -pivotPour([0, 0, 0], 0, 'file', l, taille)[2];

void H;

export const PlanS10: React.FC<{ f: number }> = ({ f }) => {
  const cam = CAM_ESSAI ?? camS10(f);
  // ——— la caisse du premier plan et son castor ———
  const e1 = etatDescente(f, D_PREMIER);
  const plancher = pointCaisse(REPERES_CAISSE.plancher, PREMIER_AT, PREMIER_LACET);
  const lSort = f - SORT_PREMIER;
  const [ax, az] = versCap(PREMIER_LACET);
  const pose1: V3 = [plancher[0] + ax * SORT_CAISSE.avance, 0, plancher[2] + az * SORT_CAISSE.avance];
  const but1 = place(19, 2.6);
  const capFile = capVers(pose1, but1);
  let premier: React.ReactNode;
  if (lSort < 0) {
    premier = <Castor f={f - S.from + 20} action="caisseVent" vent={0.12} graine="premier" bord={[0.4, 0.46]} />;
  } else if (f < FILE_PREMIER) {
    // il retombe sur l'herbe (le plancher est 0,125 plus haut) et tourne déjà la tête vers l'eau
    const bas = sat((lSort - SORT_CAISSE.envol) / (SORT_CAISSE.sol - SORT_CAISSE.envol));
    premier = <Castor f={lSort} action="sortCaisse" niveau={1} at={[plancher[0], plancher[1] * (1 - bas), plancher[2]]} yaw={PREMIER_LACET} graine="premier" regard={f > FILE_PREMIER - 9 ? [1, 0] : undefined} />;
  } else {
    const l = (f - FILE_PREMIER) * VIF;
    // il pivote en trois bonds vers le ruisseau, puis file
    const cap = lerp(PREMIER_LACET, capFile, E.out(sat((f - FILE_PREMIER) / 9)));
    const [sx, sz] = versCap(capFile);
    const a = pivotAvance(l, 1);
    premier = <Castor f={l} action="file" at={pivotPour([pose1[0] + sx * a, 0, pose1[2] + sz * a], cap, 'file', l)} yaw={cap} graine="premier" />;
  }
  // ——— le plongeur ———
  const tSaut = f - SAUT_PLONGEUR;
  const capPl = capVers(PLONGEUR.de, BERGE);
  let plongeur: React.ReactNode;
  if (tSaut < 0) plongeur = <Coureur f={f} c={PLONGEUR} />;
  else if (f < PLOUF) {
    const k = tSaut / (PLOUF - SAUT_PLONGEUR);
    const p = mix3(BERGE, EAU, k);
    const l = (SAUT_PLONGEUR - PLONGEUR.depart) * VIF;
    plongeur = <Castor f={l} action="file" at={pivotPour([p[0], p[1] + 0.75 * Math.sin(Math.PI * k) + 0.2 * (1 - k), p[2]], capPl, 'file', l)} yaw={capPl} graine="plonge" />;
  } else {
    const l = f - PLOUF;
    const capN = lerp(capPl, 0, sat(l / 14));
    plongeur = <Castor f={l} action="nage" at={pivotPour([RV.ruisseau.x(EAU[2] + l * 0.02) - 1.3 + 1.3 * sat(l / 40), EAU[1], EAU[2] + l * 0.02], capN, 'nage', l)} yaw={capN} graine="plonge" />;
  }
  // ——— le dernier parachute ———
  const eT = etatDescente(f, D_TARD);
  const insT = instantsDescente(D_TARD);
  // ——— l'étiquette ———
  const debutEtiquette = SEUL - ETIQUETTE_IMPACT;
  const lRonge = f - RONGE_DEBUT;
  const nageur0 = 0.5;
  return (
    <>
      <Stage width={W} height={H} cam={cam} look={RV.look('matin', cam)} frame={f} {...RV.ombres(cam)}>
        <Vallee />
        <Parterre cle="s10" origine={[P0[0], P0[2]]} axe={U} d0={3.8} d1={8.6} ouverture={0.31} nombre={120} libre={(x, z) => Math.hypot(x - PREMIER_AT[0], z - PREMIER_AT[2]) > 2.2 && Math.hypot(x - CAISSES[3].at[0], z - CAISSES[3].at[2]) > 1.9} />
        {/* caisses ouvertes, toiles affaissées */}
        {CAISSES.map((c, i) => (
          <CaisseParachute key={i} position={c.at} lacet={c.lacet} ouverture={1} affaissement={1} f={f} graine={c.graine} solToile={0}>
            {i === 1 && f < SORT_SECOND ? <Castor f={f - S.from + 7} action="caisseVent" vent={0.1} graine="second" bord={[0.4, 0.46]} /> : null}
          </CaisseParachute>
        ))}
        {f >= SORT_SECOND ? (
          <Castor f={f - SORT_SECOND} action="sortCaisse" niveau={1} at={pointCaisse(REPERES_CAISSE.plancher, CAISSES[1].at, CAISSES[1].lacet)} yaw={CAISSES[1].lacet} graine="second" />
        ) : null}
        {/* premier plan */}
        <CaisseParachute {...e1.props} position={[PREMIER_AT[0], PREMIER_AT[1] + (e1.props.position[1] - 0), PREMIER_AT[2]]} lacet={PREMIER_LACET} f={f} cote={[-1, 0.1]}>
          {lSort < 0 ? premier : null}
        </CaisseParachute>
        {lSort >= 0 ? premier : null}
        {[-1, 1].map((sx) => (
          <Poussiere key={sx} f={f} origine={[PREMIER_AT[0] + Math.cos(rad(PREMIER_LACET)) * sx * 1.5, 0.05, PREMIER_AT[2] - Math.sin(rad(PREMIER_LACET)) * sx * 1.5]} depart={CLAC_PREMIER + 7 + (sx > 0 ? 2 : 0)} direction={[sx * 0.6, 0.6, 0.3]} etendue={[0.3, 0, 0.5]} quantite={22} taille={0.8} force={1.2} vie={22} sol={0} couleur={['#cdbf95', '#b9ad82', '#d9cda6']} graine={sx + 4} />
        ))}
        <Poussiere f={f} origine={[pose1[0], 0.04, pose1[2]]} depart={SORT_PREMIER + SORT_CAISSE.sol} anneau={0.3} quantite={18} taille={0.7} force={0.9} vie={18} sol={0} couleur={['#cdbf95', '#9fb56a', '#d9cda6']} graine={9} />
        {/* ceux qui filent */}
        {COURSES.map((c, i) => (
          <Coureur key={i} f={f} c={c} />
        ))}
        {plongeur}
        <Poussiere f={f} origine={[EAU[0], EAU[1] + 0.05, EAU[2]]} depart={PLOUF} anneau={0.35} quantite={40} taille={0.9} force={1.5} vie={20} sol={EAU[1]} couleur={['#f2fbff', '#cfeaf7', '#9fd2ec']} graine={21} />
        {/* un qui nage déjà */}
        <Castor f={f - S.from + 40} action="nage" at={[RV.ruisseau.x(nageur0 + (f - S.from + 40) * 0.02), RV.ruisseau.yAmont, nageur0]} yaw={0} graine="nageur" />
        {/* le dernier parachute */}
        <CaisseParachute {...eT.props} f={f} lacet={-30} />
        <Poussiere f={f} origine={[TARD_AT[0], TARD_AT[1] + 0.04, TARD_AT[2]]} depart={insT.contact} anneau={0.62} quantite={50} taille={1.3} force={1.5} vie={26} sol={TARD_AT[1]} couleur={['#cdbf95', '#b9ad82', '#d9cda6', '#a59a70']} graine={31} />
        {/* l'arbre rongé qui tombe en travers du ruisseau */}
        <ArbreRonge f={lRonge} at={ARBRE_AT} yaw={-AZ} chuteA={CHUTE_A} cote={-1} />
        <Castor f={lRonge} action="ronge" at={ARBRE_AT} yaw={-AZ} chuteA={CHUTE_A} cote={-1} graine="ronge" />
      </Stage>
      <EtiquetteSurtitre f={f} x={498} y={560} debut={debutEtiquette} lignes={TEXTES.S10.texte} surtitre={TEXTES.S10.surtitre} px={11} />
    </>
  );
};
