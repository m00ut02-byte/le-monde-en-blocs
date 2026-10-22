import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, bump, kf, wobble } from '../../../../anim/motion';
import { Cam, V3, camKeys, dist, project, shake } from '../../../kit/camera';
import { Stage } from '../../../kit/Stage';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque';
import type { Geste, MondoGuideProps } from '../../../marque';
import { REPERES_TABLE, TableStudio } from '../../../parachute/decors/TableStudio';
import { Poussiere } from '../../../pyramide/objets';
import { ETIQUETTE_IMPACT, EtiquetteFleche, EtiquetteSurtitre, TEXTES } from '../../habillage/index';
import { ANCRES_COUPE, COUPE, CoupeIntestin, Curseur, DEMI_COTE_COUPE, SORTIE_CONTACT_COUPE, surfaceSecteur, trajectoireCubeCoupe } from '../../objets/index';
import { H, SHOTS, W, ligne, motDe } from '../../timing';
import { ENCRE, Eclats2D, FondStudio, JAUNE, LOOK_C4, clamp, lisse, mix } from './commun';

// S08 et S09 — LA COUPE (le cœur de l'explication). Un seul décor, une seule caméra qui ne coupe pas : l'établi du
// studio, le tronçon de tube vu de face sur son berceau, un fond prune.
//   S08 (L08 « Vers la fin, ses parois sont dures ici, souples là. ») : le tronçon pivote face à nous, ses quatre
//        zones se colorent ; le curseur cogne deux fois une zone DURE (rien ne bouge), puis enfonce une zone SOUPLE.
//   S09 (L09 « À chaque contraction, les zones dures sculptent les coins. ») : la pâte ronde arrive ; Mondo presse le
//        tube de sa lune ; quatre contractions : rond → coussin → carré net ; le cube sort et se pose (« pop »).

const S8 = SHOTS.S08, S9 = SHOTS.S09;
const L09 = ligne('L09');
const m8 = (fragment: string) => motDe('L08', fragment);
const m9 = (fragment: string) => motDe('L09', fragment);
const CY = COUPE.centreY, ZF = COUPE.face;
const R_DUR = COUPE.rayonExterieur;
const R_SOUPLE = surfaceSecteur(1)[1] - CY;
const rad = (d: number) => (d * Math.PI) / 180;
/** point de la face avant de la coupe, à l'angle `a` (degrés) et au rayon `r` */
const surFace = (a: number, r: number, z = ZF): V3 => [r * Math.cos(rad(a)), CY + r * Math.sin(rad(a)), z];

// ——— S08 : les instants (images GLOBALES) ———
/** le tronçon a fini de pivoter face à nous */
const FACE = m8('fin');
/** les quatre zones se colorent sur « ses parois » */
const COULEURS = m8('ses') - 1;
/** le curseur cogne la zone dure : « dures », puis « ici » */
const TOC = [m8('dures'), m8('ici')];
/** il enfonce la zone souple sur « souples » */
const MOU = m8('souples');
const MOU_LACHE = m8('là') + 2;
const CURSEUR_PART = MOU_LACHE + 4;

// ——— S09 : les instants ———
/** la pâte ronde arrive du fond */
const PATE = S9.from + 2;
/** les contractions : « chaque », « contrac-TION », « dures », « sculptent » */
const PRESSIONS = [m9('chaque'), m9('contraction') + 8, m9('dures'), m9('sculptent') + 2];
/** la section après chaque contraction : rond → coussin → carré net */
const FORMES = [0.16, 0.38, 0.72, 1];
/** un coin se dessine (les deux dernières contractions) */
const COINS = [PRESSIONS[2] + 2, PRESSIONS[3] + 2];
/** le cube fini sort sur « coins » et touche l'établi sur le silence qui suit */
const SORTIE = m9('coins');
const DUREE_SORTIE = 18;
const POP = SORTIE + Math.round(SORTIE_CONTACT_COUPE * DUREE_SORTIE);
/** où le cube se pose : devant, à GAUCHE (il ne cache pas le bas du tube) */
const CIBLE: V3 = [-2.36, 0, 1.38];

export const T08 = { face: FACE, couleurs: COULEURS, tocs: TOC, mou: MOU };
export const T09 = { pate: PATE, pressions: PRESSIONS, coins: COINS, sortie: SORTIE, pop: POP };

// ——— l'état de la coupe ———
const pression = (f: number) => PRESSIONS.reduce((v, p) => Math.max(v, bump(f, p - 3, p + 7)), 0);
function etatCoupe(f: number) {
  // S08 : le curseur
  const toc = TOC.reduce((v, t) => Math.max(v, bump(f, t - 1, t + 4)), 0);
  const mou = kf(f, [[MOU - 1, 0], [MOU + 5, 1, E.out], [MOU + 8, 0.84], [MOU + 11, 1], [MOU_LACHE, 0.92], [MOU_LACHE + 4, 0, E.out]]) + wobble(f, MOU_LACHE + 4, -0.12, 3.4, 8);
  // S09 : la pâte, les contractions
  const pate = clamp((f - PATE) / 10);
  let forme = 0;
  PRESSIONS.forEach((p, i) => {
    forme = Math.max(forme, FORMES[i] * clamp((f - (p - 1)) / 4));
  });
  const sortie = (f - SORTIE) / DUREE_SORTIE;
  // une dernière poussée chasse le cube
  const contraction = Math.max(pression(f), 0.55 * bump(f, SORTIE - 3, SORTIE + 5));
  return { toc, mou: clamp(mou), pate, forme, contraction, sortie, suivante: clamp((f - (POP + 1)) / 9) };
}

// ——— la caméra : face à la coupe ; `largeur` = largeur de monde visible à la face, la coupe à l'écran en y = `ye` ———
const cadre = (largeur: number, x: number, ye: number, hauteur = 1.5): Cam => {
  const d = largeur / (2 * Math.tan(rad(15)) * (W / H));
  const yT = CY - ((960 - ye) * largeur) / W;
  return { pos: [x + 0.25, yT + hauteur, ZF + d], target: [x, yT, ZF], fov: 30, bokeh: 0.5 };
};
const CAM_ARRIVEE = cadre(5.3, 0.05, 830, 2.1);
const CAM_S08 = cadre(4.0, -0.2, 800); // la coupe = 62 % de la largeur
const CAM_S09 = cadre(4.72, 0, 868, 1.7); // un peu de recul : Mondo entre par le haut
const CAM_CUBE = cadre(5.35, -0.8, 812, 1.9); // le cube se pose à gauche
export const camCoupe = (f: number): Cam => {
  const c = camKeys(f, [
    [S8.from, CAM_ARRIVEE],
    [FACE + 4, CAM_S08, E.out],
    [S9.from - 2, { ...CAM_S08, pos: [CAM_S08.pos[0] - 0.2, CAM_S08.pos[1], CAM_S08.pos[2] - 0.25] }, E.linear],
    [S9.from + 12, CAM_S09, E.inOut],
    [SORTIE - 3, { ...CAM_S09, pos: [CAM_S09.pos[0] + 0.25, CAM_S09.pos[1], CAM_S09.pos[2] - 0.3] }, E.linear],
    [POP - 1, CAM_CUBE, E.inOut],
    [S9.to + 12, { ...CAM_CUBE, pos: [CAM_CUBE.pos[0] - 0.15, CAM_CUBE.pos[1], CAM_CUBE.pos[2] - 0.35] }, E.linear],
  ]);
  // la caméra encaisse chaque contraction, et le cube qui se pose
  let s = shake(c, f, POP, 0.05, 9, 8);
  PRESSIONS.forEach((p, i) => {
    s = shake(s, f, p, 0.014 + 0.004 * i, 10, 11);
  });
  TOC.forEach((t) => {
    s = shake(s, f, t, 0.012, 11, 12);
  });
  return s;
};

// ——— S08 : le curseur ———
/** angle (degrés) où il appuie : la zone dure de gauche, puis la zone souple du haut */
const ANGLE_DUR = 180, ANGLE_MOU = 90;
function curseur(f: number, e: ReturnType<typeof etatCoupe>) {
  const t = lisse((f - (TOC[1] + 8)) / (MOU - 2 - (TOC[1] + 8))); // 0 = sur le dur, 1 = sur le souple
  const angle = mix(ANGLE_DUR, ANGLE_MOU, t);
  const rSurface = mix(R_DUR, surfaceSecteur(1, e.mou)[1] - CY, t);
  // il arrive, cogne (rebondit : ça résiste), recogne ; passe en haut ; appuie (ça s'enfonce) ; s'en va
  const recul =
    kf(f, [[TOC[0] - 11, 1.5], [TOC[0], 0, E.in], [TOC[0] + 3, 0.2, E.out], [TOC[1] - 1, 0.24], [TOC[1], 0, E.in], [TOC[1] + 3, 0.17, E.out], [TOC[1] + 8, 0.2]]) * (1 - t) +
    0.45 * Math.sin(Math.PI * t) +
    kf(f, [[MOU - 3, 0.16], [MOU, 0, E.in], [MOU_LACHE + 4, 0.02], [CURSEUR_PART, 0.1], [CURSEUR_PART + 8, 1.9, E.in]]) * t;
  const p = surFace(angle, rSurface + recul + 0.02, ZF + 0.14);
  // le corps de la flèche part vers l'extérieur : en bas à gauche pour le dur, en haut à gauche pour le souple
  const corps = mix(238, 122, t);
  return { position: p, roulis: corps + 45 + wobble(f, TOC[0], 7, 4, 9) + wobble(f, TOC[1], 6, 4, 9), appui: Math.max(e.toc, e.mou), visible: f >= TOC[0] - 11 && f < CURSEUR_PART + 8 };
}

// ——— S09 : Mondo presse le tube de sa lune ———
/** de quel côté la lune appuie à chaque contraction (−1 = à gauche de l'écran) */
const COTES = [-1, 1, -1, -1];
function coteLune(f: number): number {
  const cles: [number, number, ((t: number) => number)?][] = [[PRESSIONS[0] - 20, COTES[0]]];
  for (let i = 1; i < PRESSIONS.length; i++) {
    if (COTES[i] === COTES[i - 1]) continue;
    const a = PRESSIONS[i - 1] + 8, b = Math.max(a + 5, Math.min(PRESSIONS[i] - 7, a + 9));
    cles.push([a, COTES[i - 1]], [b, COTES[i], E.inOut]);
  }
  return kf(f, cles);
}
const PRESSE_DEBUT = PRESSIONS[0] - 4, PRESSE_FIN = SORTIE - 3;
/** GESTE maison : la lune vient se plaquer contre une mâchoire dure, prend son élan et PRESSE à chaque contraction. */
const presser: Geste = (c) => {
  if (c.f < PRESSE_DEBUT - 9 || c.f > PRESSE_FIN + 10) return null;
  const s = coteLune(c.f);
  const p = pression(c.f);
  const elan = PRESSIONS.reduce((v, q) => Math.max(v, bump(c.f, q - 8, q - 2)), 0);
  const poids = kf(c.f, [[PRESSE_DEBUT - 8, 0], [PRESSE_DEBUT - 1, 1.06, E.out], [PRESSE_DEBUT + 2, 1], [PRESSE_FIN, 1], [PRESSE_FIN + 9, 0, E.inOut]]);
  const tenu = c.f >= PRESSE_DEBUT - 3 && c.f <= PRESSE_FIN;
  const x = mix(R_DUR, R_DUR - 0.1, p) + 0.3 + 0.22 * elan - 0.15 * p;
  // d'un côté à l'autre : elle passe par-dessus le tube
  const lune: V3 = [s * x, CY + 1.75 * (1 - s * s) + 0.03 * Math.sin(c.f * 0.4), ZF + 0.16];
  const cote = s > 0.3 ? 1 : s < -0.3 ? -1 : 0;
  return {
    lune: { monde: lune, poids, vise: [-Math.sign(s || 1), 0, 0], etire: 1 + 0.25 * elan - 0.22 * p, grossit: 2 },
    dep: [s * (0.07 * p - 0.03 * elan), -0.05 * p + 0.03 * elan, 0],
    ecrase: -0.1 * p + 0.06 * elan,
    roulis: -s * (5 + 10 * p - 4 * elan),
    tangage: 6 + 4 * p,
    expression: tenu ? 'serieux' : undefined,
    joues: tenu && p > 0.35 ? true : undefined,
    paupiere: tenu && p > 0.75 ? 1 : undefined,
    regard: tenu ? [cote, 1] : undefined,
  };
};

const mondoVisible = (f: number) => f >= S9.from;
export const propsMondo = (f: number): MondoGuideProps => {
  const cam = camCoupe(f);
  const cube = trajectoireCubeCoupe((f - SORTIE) / DUREE_SORTIE, CIBLE).position;
  return {
    f,
    cam: camCoupe,
    depuis: S9.from,
    ecran: { x: 540, y: 448, largeur: 214, distance: dist(cam.pos, cam.target) - 0.75 },
    voix: L09,
    lumiere: LUMIERE_MONDO.studio,
    retard: 0.5,
    verve: 0.55,
    ombre: false,
    visible: mondoVisible(f),
    gestes: [
      // il descend du haut du cadre, juste avant sa phrase
      G.surgir({ a: S9.from + 9, de: [0, 2.3, 0], coucou: false }),
      presser,
      // le cube sort : il le suit des yeux, sursaute au « pop », ravi
      G.regarder({ debut: SORTIE - 1, fin: S9.to + 20, vers: [cube[0], cube[1] + DEMI_COTE_COUPE, cube[2]], tete: 1.3 }),
      G.rebondir({ a: POP, force: 0.9, surprise: 4, joie: 40 }),
    ],
  };
};

// ——— calques 2D ———
/** Chevrons qui se referment sur le tube des deux côtés, à chaque contraction : on LIT la pression sans le son. */
const Chevrons: React.FC<{ f: number; cam: Cam }> = ({ f, cam }) => {
  const formes: React.ReactNode[] = [];
  PRESSIONS.forEach((p, i) => {
    const t = (f - (p - 4)) / 13;
    if (t <= 0 || t >= 1) return;
    const entre = lisse(t / 0.5), opa = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
    for (const cote of [-1, 1])
      for (const dy of [-1, 1]) {
        const a = cote > 0 ? dy * 24 : 180 - dy * 24;
        const o = project(cam, surFace(a, R_DUR + 0.62 - 0.3 * entre), W, H);
        const g = 30 + 4 * i;
        formes.push(
          <g key={`${i}${cote}${dy}`} transform={`translate(${o.x},${o.y}) scale(${cote},1)`} opacity={opa}>
            <polyline points={`${g * 0.55},${-g} ${-g * 0.45},0 ${g * 0.55},${g}`} fill="none" stroke={ENCRE} strokeWidth={26} strokeLinejoin="miter" strokeLinecap="square" />
            <polyline points={`${g * 0.55},${-g} ${-g * 0.45},0 ${g * 0.55},${g}`} fill="none" stroke={JAUNE} strokeWidth={13} strokeLinejoin="miter" strokeLinecap="square" />
          </g>,
        );
      }
  });
  if (!formes.length) return null;
  return (
    <AbsoluteFill>
      <svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>{formes}</svg>
    </AbsoluteFill>
  );
};

/** Équerres jaunes qui claquent sur les quatre coins quand ils se dessinent. */
const Equerres: React.FC<{ f: number; cam: Cam }> = ({ f, cam }) => {
  const i = f >= COINS[1] ? 1 : f >= COINS[0] ? 0 : -1;
  if (i < 0 || f >= SORTIE + 3) return null;
  const t = f - COINS[i];
  const duree = i === 0 ? COINS[1] - COINS[0] : SORTIE + 3 - COINS[1];
  const pop = 1 + 0.9 * Math.exp(-t / 2.2) + (i === 1 ? 0.07 * Math.sin(t * 0.9) : 0);
  const opa = (i === 0 ? 0.85 : 1) * clamp((duree - t) / 3);
  const ecart = i === 0 ? 0.13 : 0.06; // au premier coup le coin est encore rond : l'équerre le « vise » d'un peu plus loin
  const signes: [number, number][] = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  return (
    <AbsoluteFill>
      <svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
        {ANCRES_COUPE.coins.map((c, k) => {
          const [sx, sy] = signes[k];
          const o = project(cam, [c[0] + sx * ecart, c[1] + sy * ecart, c[2]], W, H);
          const g = 44 * pop;
          // équerre ouverte vers le centre : ses deux branches longent les côtés du carré
          const pts = `${-sx * g},0 0,0 0,${sy * g}`;
          return (
            <g key={k} transform={`translate(${o.x},${o.y})`} opacity={opa}>
              <polyline points={pts} fill="none" stroke={ENCRE} strokeWidth={28} strokeLinejoin="miter" strokeLinecap="square" />
              <polyline points={pts} fill="none" stroke={JAUNE} strokeWidth={14} strokeLinejoin="miter" strokeLinecap="square" />
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};

const BOIS = ['#e9cfa0', '#c9a268', '#f4e6c6', '#a67c4c'];

export const PlanCoupe: React.FC<{ f: number }> = ({ f }) => {
  const cam = camCoupe(f);
  const e = etatCoupe(f);
  const s08 = f < S9.from;
  // S08 : le tronçon arrive de trois quarts (on voit que c'est un bout de tube) et pivote face à nous
  const lacet = kf(f, [[S8.from, -46], [FACE, 0, E.out]]) + wobble(f, FACE - 3, 5, 2.4, 6);
  const couleurs = clamp((f - COULEURS) / 9);
  const sursaut = 1 + wobble(f, COULEURS + 2, 0.045, 3.2, 7) + 0.02 * bump(f, PATE + 6, PATE + 13);
  const cur = curseur(f, e);
  const pDur = project(cam, surFace(146, R_DUR - 0.03), W, H);
  const pMou = project(cam, surFace(54, R_SOUPLE - 0.02), W, H);
  const pToc = project(cam, surFace(ANGLE_DUR, R_DUR), W, H);
  const cube = trajectoireCubeCoupe(e.sortie, CIBLE);
  return (
    <AbsoluteFill style={{ background: '#0c0916' }}>
      <Stage width={W} height={H} cam={cam} look={LOOK_C4} {...REPERES_TABLE.ombres} frame={f}>
        <TableStudio f={f} outils={false} plan={false} studio={false} />
        <FondStudio z={-1.35} centre={[0, 2.2]} halo={11} />
        {/* façade de bois sous le plateau : sans elle, le vide entre le plateau et l'étagère fait une bande noire sous les sous-titres */}
        <mesh position={[0, -1.85, 1.9]}>
          <boxGeometry args={[8.2, 2.5, 0.12]} />
          <meshStandardMaterial color="#8a5f30" roughness={0.9} />
        </mesh>
        <pointLight position={[1.2, 3.4, 6.5]} color="#fff1e2" intensity={46} distance={15} decay={2} />
        <pointLight position={[-3.2, 1.6, 4.2]} color="#ffd9c0" intensity={14} distance={9} decay={2} />
        <CoupeIntestin
          f={f}
          lacet={lacet}
          echelle={sursaut}
          couleurs={couleurs}
          enfonce={[0, e.mou, 0.9 * e.toc, 0]}
          pate={s08 ? 0 : e.pate}
          contraction={e.contraction}
          forme={e.forme}
          sortie={e.sortie}
          cible={CIBLE}
          suivante={e.suivante}
        />
        {cur.visible ? <Curseur position={cur.position} roulis={cur.roulis} appui={cur.appui} echelle={0.92} /> : null}
        <Poussiere f={f} origine={[cube.position[0], 0.04, cube.position[2]]} depart={POP} anneau={DEMI_COTE_COUPE} quantite={26} taille={0.55} force={1.1} vie={16} pesanteur={5} sol={0} couleur={BOIS} graine={POP} />
        <MondoGuide {...propsMondo(f)} />
      </Stage>
      {/* S08 : les deux étiquettes, et le « toc » muet du curseur sur le dur */}
      <EtiquetteSurtitre f={f} x={pDur.x} y={pDur.y} lignes={TEXTES.S08.dur} px={8} entree="pop" pointe debut={TOC[0] - ETIQUETTE_IMPACT} fin={S8.to - 7} />
      <EtiquetteSurtitre f={f} x={pMou.x} y={pMou.y} lignes={TEXTES.S08.souple} px={7} entree="pop" pointe debut={MOU - ETIQUETTE_IMPACT} fin={S8.to - 7} />
      {TOC.map((t) => (
        <Eclats2D key={t} f={f} a={t} x={pToc.x - 8} y={pToc.y} angle={180} ouverture={150} n={4} longueur={40} duree={8} />
      ))}
      {/* S09 : la pression, les coins, l'étiquette */}
      <Chevrons f={f} cam={cam} />
      <Equerres f={f} cam={cam} />
      {s08 ? null : <EtiquetteFleche f={f} x={498} y={298} debut={m9('contraction') - 5} suite={COINS[1]} />}
    </AbsoluteFill>
  );
};
