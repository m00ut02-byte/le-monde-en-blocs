import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, kf, noise } from '../../../anim/motion';
import { Stage } from '../../kit/Stage';
import { mixCam, shake } from '../../kit/camera';
import type { Cam, V3 } from '../../kit/camera';
import { Joint } from '../../kit/rig';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../marque/index';
import type { MondoGuideProps } from '../../marque/index';
import { CHAISE, Humain, PLANTE_BOUE_CIBLE, priseHumain } from '../../persos/Humain';
import { Mule } from '../../persos/Mule';
import { HotelTremont, LOOK_LAC, LOOK_MATIN_DORE, LOOK_RUE_JOUR, REPERES_HOTEL as RH, REPERES_LAC as RL, REPERES_RUE as RR, RueBoueuse, VueLac } from '../decors/index';
import { Eclaboussure, Pancarte, RangeeVerins } from '../objets/index';
import { cubeUnite, mat } from '../../wombat/objets/outils';
import { GrandInterrogation, TAMPON_CLAQUE, TamponAnnee } from '../habillage/index';
import { H, SHOTS, W, motAt, motDe } from '../timing';
import type { Cue } from '../timing';
import sons from '../sons.json';

// Chapitre C1 de la vidéo 8 (l'ACCROCHE) : S01 (1861, l'hôtel Tremont monte sur ses vérins, contre-plongée ; sur
// « clients », la fenêtre : le client sirote son thé, impassible), S02 (Chicago au ras du lac, grue lente, Mondo
// surgit avec un grand « ? »), S03 (la rue-bourbier : la mule embourbée, la pancarte « PAS DE FOND », la mule blasée).
// f = image GLOBALE. Aucun numéro d'image en dur : tout suit SHOTS / motDe.

const S1 = SHOTS.S01, S2 = SHOTS.S02, S3 = SHOTS.S03;
const sat = (t: number) => Math.min(1, Math.max(0, t));
const doux = (t: number) => {
  const x = sat(t);
  return x * x * (3 - 2 * x);
};
const im = (s: number) => Math.round(s * 30);
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** caméra qui vit : léger flottement de caméra portée */
const vit = (c: Cam, f: number, k = 1, g = 'c1'): Cam => {
  const d: V3 = [0.03 * k * noise(g + 'x', f / 40), 0.022 * k * noise(g + 'y', f / 47), 0.02 * k * noise(g + 'z', f / 43)];
  return { ...c, pos: add(c.pos, d), target: add(c.target, d) };
};

// ———————————————————————————— S01 : l'hôtel qui monte ————————————————————————————
/** coupe sur la fenêtre du client : un souffle avant « clients » */
const FENETRE = motDe('L01', 'clients') - 2;
/** la montée par crans (chaque cran = un tour de vis de toute l'équipe), de 0,3 à 1,6 m avant la coupe sur la fenêtre */
const CRANS = 10;
const CRAN_T0 = S1.from + 6;
const CRAN_DUREE = 8;
const CRAN_PAS = Math.floor((FENETRE - CRAN_T0 - CRAN_DUREE) / CRANS);
const LEVEE0 = 0.3, LEVEE_CRAN = 0.13;
const instantCran = (k: number) => CRAN_T0 + k * CRAN_PAS;
/** un cran : la vis pousse (un peu trop), puis l'immeuble se tasse sur ses cales avec un petit rebond */
function cran(t: number): number {
  if (t <= 0) return 0;
  const monte = (LEVEE_CRAN + 0.035) * E.inOut(sat(t / CRAN_DUREE));
  const tasse = -0.035 * E.out(sat((t - CRAN_DUREE) / 4));
  const rebond = t > CRAN_DUREE + 4 ? 0.007 * Math.sin((t - CRAN_DUREE - 4) * 1.1) * Math.exp(-(t - CRAN_DUREE - 4) / 3) : 0;
  return monte + tasse + rebond;
}
/** levée de l'hôtel (m) */
function levee(f: number): number {
  let l = LEVEE0;
  for (let k = 0; k < CRANS; k++) l += cran(f - instantCran(k));
  return l;
}

// plan large : caméra basse, de face, la fente sous la base entre y ≈ 870 et 1110 ; trottoir, marches et ouvrier restent fixes
const S01_A: Cam = { pos: [1.75, 0.95, 11.6], target: [0.95, 1.12, 0], fov: 54 };
const S01_B: Cam = { pos: [1.5, 1.03, 10.95], target: [0.9, 1.24, 0], fov: 54 };
function camS01(f: number): Cam {
  if (f < FENETRE) {
    const u = doux((f - S1.from) / (FENETRE - S1.from));
    let c = mixCam(S01_A, S01_B, u);
    // chaque tassement se sent dans la caméra (à peine)
    for (let k = 0; k < CRANS; k++) c = shake(c, f, instantCran(k) + CRAN_DUREE, 0.01, 10, 9);
    return vit(c, f, 0.8, 's01');
  }
  // la fenêtre : à hauteur du visage, on le voit par l'ouverture basse de la guillotine (la vitre du haut reflète)
  const L = levee(f - 3);
  const c = RH.client(L);
  const u = doux((f - FENETRE) / (S1.to - FENETRE));
  const y0 = c.sol[1];
  // caméra basse : chapeau et visage tiennent ensemble dans le carreau du bas, sous la traverse de la guillotine
  return vit({ pos: [c.sol[0] + 0.2 - 0.05 * u, y0 + 1.1, 3.4 - 0.35 * u], target: [c.sol[0], y0 + 1.15, -1.8], fov: 36, bokeh: 1 }, f, 0.4, 's01f');
}

/** le client assis, un peu plus bas que la chaise de l'hôtel (caché par la table et l'appui) : sa tête entière passe sous la traverse */
const GORGEE = FENETRE - 8;
function client(f: number) {
  const L = levee(f);
  const c = RH.client(L);
  const dy = c.siege[1] - c.sol[1] - CHAISE.y - 0.3;
  const at: V3 = [c.sol[0], c.sol[1] + dy, -1.68];
  return {
    f: f - S1.from,
    action: 'assisThe' as const,
    tenue: 'client' as const,
    at,
    yaw: c.yaw,
    appuiY: c.table[1] - at[1],
    // la gorgée finit à la coupe : la tasse redescend et se pose, puis on lit son visage impassible ; pas de vapeur devant la bouche
    instants: [GORGEE - S1.from],
    effets: false,
    // il lève les yeux du journal vers nous : yeux ouverts, impassible (vers le journal, ses paupières mi-closes se lisaient fermées)
    regard: (f >= FENETRE ? [0.1, 0.15] : undefined) as [number, number] | undefined,
    graine: 'client61',
  };
}

const TEMOIN_S01: V3 = [2.55, 0.25, 1.1];
/** premier plan net : une rangée de vérins de rechange posés dans la boue, devant le trottoir */
const Z_RANGEE = 7.35;
const Y_RANGEE = RR.hauteur(1.4, Z_RANGEE) - 0.03;

const PlanS01: React.FC<{ f: number }> = ({ f }) => {
  const c = camS01(f);
  const L = levee(f);
  const fen = f >= FENETRE;
  const cl = RH.client(L);
  return (
    <Stage width={W} height={H} cam={c} look={LOOK_MATIN_DORE} frame={f} {...(fen ? { shadowSize: 6, shadowCenter: cl.table } : { shadowSize: 18, shadowCenter: [1, 1, 1] as V3 })}>
      <RueBoueuse f={f} emplacement={[-10, 10]} />
      <HotelTremont f={f} levee={L} fenetreAllumee={fen ? 0.1 : 1} enseigne={fen} />
      {!fen ? <RangeeVerins n={7} pas={0.86} position={[-1.2, Y_RANGEE, Z_RANGEE]} lacet={-6} tour={(i) => 0.7 * i} sortie={(i) => 0.15 + 0.2 * (i % 3)} barre={false} /> : null}
      <Humain {...client(f)} />
      {/* une lumière chaude de côté modèle le visage du client (la lampe de la chambre, baissée, l'écrasait) */}
      {fen ? <pointLight position={[cl.sol[0] + 1.0, cl.sol[1] + 1.4, -1.5]} color="#ffb47a" intensity={0.7} distance={2.4} decay={1.5} /> : null}
      {/* repère fixe sur le trottoir, à hauteur de la fente : un ouvrier qui la surveille */}
      {!fen ? <Humain f={f - S1.from} action="idle" tenue="ouvrier1860" variante="1" at={TEMOIN_S01} yaw={-45} regard={[0.7, -0.6]} graine="temoin61" /> : null}
    </Stage>
  );
};

// ———————————————————————————— S02 : la ville au ras du lac ————————————————————————————
const SURGIT = motDe('L02', 'Pourquoi') - 1;
const QUESTION = SURGIT + 6;
const camS02 = (f: number): Cam => vit(RL.cameras.s02((f - S2.from) / (S2.to - S2.from)), f, 2, 's02');
const propsMondo = (f: number): MondoGuideProps => ({
  f,
  cam: camS02,
  depuis: S2.from,
  retard: 0.6,
  ecran: { x: RL.mondoS02.ecran.x, y: RL.mondoS02.ecran.y, largeur: RL.mondoS02.ecran.largeur, distance: 5 },
  lumiere: LUMIERE_MONDO.desert,
  ombre: false,
  gestes: [
    G.surgir({ a: SURGIT, coucou: false, de: [0, -1.7, 0] }),
    G.exprimer({ debut: SURGIT + 6, fin: S2.to + 6, expression: 'curieux' }),
    G.regarder({ debut: SURGIT + 10, fin: S2.to + 6, vers: RL.mondoS02.regard }),
    G.pencher({ debut: motDe('L02', 'ras') - 5, fin: S2.to + 6, vers: RL.mondoS02.regard, angle: 18, expression: 'inquiet' }),
  ],
});

const PlanS02: React.FC<{ f: number }> = ({ f }) => (
  <Stage width={W} height={H} cam={camS02(f)} look={LOOK_LAC} frame={f} {...RL.ombresS02}>
    <VueLac f={f} />
    <MondoGuide {...propsMondo(f)} />
  </Stage>
);

// ———————————————————————————— S03 : la rue-bourbier ————————————————————————————
const MULE = RR.s03.mule;
const yr = (d: number) => (d * Math.PI) / 180;
const AVANT_MULE: [number, number] = [Math.sin(yr(MULE.yaw)), Math.cos(yr(MULE.yaw))];
const GAUCHE_MULE: [number, number] = [AVANT_MULE[1], -AVANT_MULE[0]];
/** caméra sur le flanc gauche de la mule, à 92° de son nez (de face, sa tête claire devient un masque blanc) : on lit l'œil et l'oreille, puis elle tourne la tête vers nous */
const TH = yr(92);
const DIR_CAM: [number, number] = [AVANT_MULE[0] * Math.cos(TH) + GAUCHE_MULE[0] * Math.sin(TH), AVANT_MULE[1] * Math.cos(TH) + GAUCHE_MULE[1] * Math.sin(TH)];
const VISEE: [number, number] = [-DIR_CAM[0], -DIR_CAM[1]];
const DROITE: [number, number] = [-VISEE[1], VISEE[0]];
const surSol = (x: number, z: number): V3 => [x, RR.hauteur(x, z), z];
const relMule = (droite: number, fond: number): [number, number] => [MULE.at[0] + DROITE[0] * droite + VISEE[0] * fond, MULE.at[2] + DROITE[1] * droite + VISEE[1] * fond];
const CENTRE_S03 = relMule(-0.2, 0.6);
const S03_A: Cam = { pos: [CENTRE_S03[0] + DIR_CAM[0] * 10.4, 1.5, CENTRE_S03[1] + DIR_CAM[1] * 10.4], target: [CENTRE_S03[0], 0.88, CENTRE_S03[1]], fov: 46, bokeh: 0.7 };
const S03_B: Cam = { pos: [CENTRE_S03[0] + DIR_CAM[0] * 9.4, 1.42, CENTRE_S03[1] + DIR_CAM[1] * 9.4], target: [CENTRE_S03[0], 0.85, CENTRE_S03[1]], fov: 46, bokeh: 0.7 };
/** premier plan : planches jetées sur la boue (un chemin de fortune), à moitié enlisées */
const PLANCHES: { d: number; l: number; lg: number; lacet: number }[] = [
  { d: 2.2, l: 0.75, lg: 2.4, lacet: 8 },
  { d: 3.4, l: 0.95, lg: 2.2, lacet: -6 },
  { d: 4.5, l: 1.25, lg: 2.3, lacet: 13 },
  { d: 2.6, l: -1.15, lg: 1.6, lacet: -24 },
];
const Planches: React.FC = () => {
  const bois = mat('#6e5034', { rugosite: 0.85 }), boue = mat('#4a3626', { rugosite: 0.4 });
  const o = CENTRE_S03, cam = S03_B.pos;
  return (
    <>
      {PLANCHES.map((p, i) => {
        const x = cam[0] + VISEE[0] * p.d + DROITE[0] * p.l, z = cam[2] + VISEE[1] * p.d + DROITE[1] * p.l;
        const lac = Math.atan2(o[0] - x, o[1] - z) + yr(p.lacet);
        const ax = Math.sin(lac) * p.lg * 0.5, az = Math.cos(lac) * p.lg * 0.5;
        const h0 = RR.hauteur(x - ax, z - az), h1 = RR.hauteur(x + ax, z + az);
        const y = (h0 + h1) / 2 + 0.005;
        const pente = Math.atan2(h1 - h0, p.lg);
        return (
          <group key={i} position={[x, y, z]} rotation={[-pente, lac, 0.04 * (i % 2 ? 1 : -1), 'YXZ']}>
            <mesh geometry={cubeUnite()} material={bois} scale={[0.3, 0.05, p.lg]} castShadow receiveShadow />
            <mesh geometry={cubeUnite()} material={boue} position={[0.04, 0.028, 0.3 - 0.2 * i]} scale={[0.18, 0.012, 0.42]} />
          </group>
        );
      })}
    </>
  );
};

const PLANTE = motDe('L03', 'pancartes');
const CLES_PLANTE = { leve: PLANTE - 12 - S3.from, plante: PLANTE - S3.from, recule: PLANTE + 14 - S3.from };
/** la mule tourne la tête vers nous, blasée, sur « pas de fond » */
const BLASEE = motDe('L03', 'pas') - 6;

const PIQUET = relMule(0.35, 2.8);
const PIED_PANCARTE = surSol(PIQUET[0], PIQUET[1]);
const LACET_CAM = (Math.atan2(DIR_CAM[0], DIR_CAM[1]) * 180) / Math.PI;
const LACET_PLANTEUR = LACET_CAM + 28;
const CIBLE = PLANTE_BOUE_CIBLE(-1);
const PLANTEUR: V3 = (() => {
  const a = yr(LACET_PLANTEUR);
  // repère du personnage → monde : x' = x cos + z sin, z' = −x sin + z cos
  const cx = CIBLE[0] * Math.cos(a) + CIBLE[2] * Math.sin(a), cz = -CIBLE[0] * Math.sin(a) + CIBLE[2] * Math.cos(a);
  return [PIED_PANCARTE[0] - cx, PIED_PANCARTE[1], PIED_PANCARTE[2] - cz];
})();
const qPlanteur = (f: number) => ({ f: f - S3.from, action: 'plantePancarte' as const, at: PLANTEUR, yaw: LACET_PLANTEUR, cles: CLES_PLANTE, cible: CIBLE, graine: 'planteur61', variante: '3', tourne: -25 });

function camS03(f: number): Cam {
  const u = doux((f - S3.from) / (S3.to - S3.from));
  return vit(shake(mixCam(S03_A, S03_B, u), f, PLANTE, 0.025, 9, 7), f, 0.8, 's03');
}

const PlanS03: React.FC<{ f: number }> = ({ f }) => {
  const c = camS03(f);
  const q = qPlanteur(f);
  const pr = priseHumain('pancarte', q);
  const splash = sat((f - PLANTE) / 22);
  return (
    <Stage width={W} height={H} cam={c} look={LOOK_RUE_JOUR} frame={f} {...RR.ombres(c)}>
      <RueBoueuse f={f} />
      <Planches />
      <Mule f={f - S3.from} geste="embourbee" at={[MULE.at[0], 0, MULE.at[2]]} yaw={MULE.yaw} cote={1} bat={false} avant={BLASEE - S3.from} graine="mule61" />
      <Humain {...q} tenue="ouvrier1860" />
      {pr ? (
        <Joint at={pr.at} rot={pr.rot}>
          <group rotation={[0, yr(LACET_CAM - 8 - pr.rot[1]), 0]}>
            <Pancarte enfoncement={0} eclaboussure={0} penche={[0, 0]} />
          </group>
        </Joint>
      ) : null}
      {f >= PLANTE ? <Eclaboussure s={splash} at={add(PIED_PANCARTE, [0, 0.01, 0])} /> : null}
    </Stage>
  );
};

// ———————————————————————————— le chapitre ————————————————————————————
const TAMPON = motAt('L01', 0) - TAMPON_CLAQUE;

export const C1: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill style={{ background: '#1c1a18' }}>
    {f < S2.from ? <PlanS01 f={f} /> : f < S3.from ? <PlanS02 f={f} /> : <PlanS03 f={f} />}
    {f < S2.from ? <TamponAnnee f={f} debut={TAMPON} fin={FENETRE - 40} x={770} y={1530} /> : null}
    {f >= S2.from && f < S3.from ? <GrandInterrogation f={f} x={RL.mondoS02.ecran.x + 150} y={RL.mondoS02.ecran.y - 260} debut={QUESTION} fin={motDe('L02', 'ras') - 8} px={22} /> : null}
  </AbsoluteFill>
);

// ———————————————————————————— les repères sonores ————————————————————————————
type Son = { repere_s?: Record<string, number | number[]>; duree_s?: number; gain_db_conseille?: number };
const s = sons as unknown as Record<string, Son>;
const rep = (id: string, k: string) => {
  const v = s[id].repere_s![k];
  return im(Array.isArray(v) ? v[0] : v);
};
const gain = (id: string, d = 0) => (s[id].gain_db_conseille ?? 0) + d;
const CLIQUETS = ['cliquet_verin_a', 'cliquet_verin_b', 'cliquet_verin_c'];

export const CUES_C1: Cue[] = [
  // ambiances très basses
  { id: 'c1_rue_s01', image: S1.from, son: 'rue_1860', gain_db: gain('rue_1860', -6), note: `boucle sous S01 (jusqu'à ${S2.from})` },
  { id: 's01_immeuble', image: S1.from, son: 'immeuble_monte', gain_db: gain('immeuble_monte', -5), note: "grondement de l'hôtel qui monte" },
  { id: 's01_poutre', image: instantCran(4), son: 'poutre_grince', gain_db: gain('poutre_grince', -7), note: 'grincement sous la base' },
  ...Array.from({ length: CRANS }, (_, k) => ({
    id: `s01_cran${k + 1}`,
    image: instantCran(k) - rep(CLIQUETS[k % 3], 'tik'),
    son: CLIQUETS[k % 3],
    gain_db: gain(CLIQUETS[k % 3], -13),
    note: `cran ${k + 1} de la montée (discret)`,
  })),
  { id: 's01_tampon', image: TAMPON + TAMPON_CLAQUE - rep('tampon_claque', 'impact'), son: 'tampon_claque', gain_db: gain('tampon_claque'), note: 'tampon « 1861 »' },
  { id: 's01_tasse', image: GORGEE + 22 - rep('tasse_the', 'tink'), son: 'tasse_the', gain_db: gain('tasse_the'), note: 'le client repose sa tasse, rien ne tremble' },
  { id: 's02_coupe', image: S2.from - rep('whoosh_coupe_a', 'arrivee'), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -3), note: 'coupe S01 → S02' },
  { id: 's02_lac', image: S2.from, son: 'lac_clapotis', gain_db: gain('lac_clapotis', -4), note: `boucle sous S02 (jusqu'à ${S3.from})` },
  { id: 's02_vent', image: S2.from, son: 'vent_mouettes', gain_db: gain('vent_mouettes', -3), note: `boucle sous S02 (jusqu'à ${S3.from})` },
  { id: 's02_mondo', image: SURGIT - rep('mondo_apparait', 'pop'), son: 'mondo_apparait', gain_db: gain('mondo_apparait'), note: 'Mondo surgit en bas du cadre' },
  { id: 's02_question', image: QUESTION - rep('question_pop', 'impact'), son: 'question_pop', gain_db: gain('question_pop'), note: 'le grand « ? »' },
  { id: 's03_coupe', image: S3.from - rep('whoosh_coupe_b', 'arrivee'), son: 'whoosh_coupe_b', gain_db: gain('whoosh_coupe_b', -3), note: 'coupe S02 → S03' },
  { id: 'c1_rue_s03', image: S3.from, son: 'rue_1860', gain_db: gain('rue_1860', -6), note: `boucle sous S03 (jusqu'à ${S3.to})` },
  { id: 's03_patauge', image: S3.from + 2 - rep('mule_patauge', 'efforts'), son: 'mule_patauge', gain_db: gain('mule_patauge', -2), note: 'la mule se débat' },
  { id: 's03_patauge2', image: S3.from + 46, son: 'mule_patauge', gain_db: gain('mule_patauge', -5), note: 'elle se débat encore' },
  { id: 's03_ploc', image: PLANTE - rep('pancarte_ploc', 'impact'), son: 'pancarte_ploc', gain_db: gain('pancarte_ploc'), note: 'la pancarte plantée sur « pancartes »' },
  { id: 's03_eclabousse', image: PLANTE + 1 - rep('eclaboussure_boue', 'impact'), son: 'eclaboussure_boue', gain_db: gain('eclaboussure_boue', -3), note: 'la boue gicle' },
  { id: 's03_pas', image: PLANTE + 14 - rep('pas_boue_a', 'impact'), son: 'pas_boue_a', gain_db: gain('pas_boue_a', -4), note: 'le planteur recule d’un pas' },
  { id: 's03_souffle', image: BLASEE + 6 - rep('mule_souffle', 'debut'), son: 'mule_souffle', gain_db: gain('mule_souffle'), note: 'la mule nous regarde, blasée : « pfff »' },
].sort((a, b) => a.image - b.image);

/** Temps forts du chapitre (images globales). */
export const REPERES_C1 = { fenetre: FENETRE, tampon1861: TAMPON + TAMPON_CLAQUE, crans: Array.from({ length: CRANS }, (_, k) => instantCran(k)), surgit: SURGIT, question: QUESTION, plante: PLANTE, blasee: BLASEE };
