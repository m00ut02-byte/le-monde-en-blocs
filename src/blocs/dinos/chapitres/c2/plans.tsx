import React from 'react';
import type { Cam, V3 } from '../../../kit/camera';
import { mixCam, project } from '../../../kit/camera';
import { Humain, EAU_CLES, RECUL_CLES, FROTTE_CLES, ARCHET, archetVaEtVient } from '../../../persos/Humain';
import { MARCHE_VITESSE } from '../../../persos/humain/ouvrier';
import { GESTES as G, LUMIERE_MONDO, MondoGuide, extraitVoix } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { Deinosuchus, reperesDeinosuchus, JAILLIT } from '../../persos/index';
import { Archet, Feu, Gamelle } from '../../objets/index';
import { H, SHOTS, W, ligne, motDe } from '../../timing';
import { RF, SceneForet, borne, entre, kf, surSol, versMonde, vivre, secousse } from './commun';

// Les trois plans du chapitre C2 (vidéo 16, dinosaures) : S04 la berge (priorité 2 : l'eau), S05 le Deinosuchus jaillit,
// S06 le feu à l'archet et la gamelle qui bout. f = image GLOBALE ; tout est calé sur les mots de timing.ts.

const GR = 'zoe';

// ——— instants (mots) ———
export const T = {
  // L04 « Priorité 2 : l'eau. Mais ne te penche jamais au bord d'une rivière. »
  prio: motDe('L04', 'Priorit'),
  eau: motDe('L04', "l'eau"),
  penche: motDe('L04', 'penche'),
  // L05 « Dedans, il y a peut-être Deinosuchus : un crocodile de 10 mètres… qui mangeait des dinosaures. »
  deino: motDe('L05', 'Deinosuchus'),
  un: motDe('L05', 'un'),
  dix: motDe('L05', '10'),
  qui: motDe('L05', 'qui'),
  mangeait: motDe('L05', 'mangeait'),
  dinos: motDe('L05', 'dinosaures'),
  // L06 « Alors tu fais du feu, et tu fais bouillir ton eau : ton corps n'a jamais croisé ces microbes. »
  feu: motDe('L06', 'feu'),
  bouillir: motDe('L06', 'bouillir'),
  microbes: motDe('L06', 'microbes'),
};

// ——— le voyageur au bord de l'eau (S04-S05) ———
const R = RF.riviere;
/** il s'agenouille face à la rivière (vers −Z) ; la caméra le prend de profil en regardant le long de la rivière (rives boisées en haut) */
const YAW_EAU = 180;
const FACE: V3 = [Math.sin((YAW_EAU * Math.PI) / 180), 0, Math.cos((YAW_EAU * Math.PI) / 180)];
/** direction de visée des caméras de profil (perpendiculaire à son regard, vers l'autre rive) */
const VISEE: V3 = [-FACE[2], 0, FACE[0]];
const le = (p: V3, d: V3, k: number, y = p[1]): V3 => [p[0] + d[0] * k, y, p[2] + d[2] * k];
/** pivot du voyageur agenouillé (sa main arrive au-dessus de l'eau, au-delà de la rive z = −14) */
const GENOUX: V3 = surSol(R.genoux[0], -13.5);
/** la main touche presque l'eau pile sur « penche » */
export const TEND = T.penche - EAU_CLES.tend;
const MARCHE = Math.max(1, TEND - SHOTS.S04.from);
const DEPART = le(GENOUX, FACE, -MARCHE_VITESSE * MARCHE);
/** caméra de profil : regarde `cible` depuis `recul` m, à `haut` m au-dessus du sol */
const profil = (cible: V3, recul: number, haut: number, fov: number): Cam => {
  const p = le(cible, VISEE, -recul);
  return { pos: [p[0], RF.hauteurSol(p[0], p[2]) + haut, p[2]], target: cible, fov };
};

// ════════ S04 — il s'approche de la rivière et tend la main ════════
const S4 = SHOTS.S04;
const C4A: Cam = profil(le(GENOUX, FACE, -0.85, 0.5), 4.6, 2.7, 48);
const C4B: Cam = profil(le(GENOUX, FACE, 0.45, 0.4), 4.7, 0.6, 44);
export const camS04 = (f: number) => vivre(mixCam(C4A, C4B, entre(f, S4.from + 4, T.penche + 8)), f, 0.5);
const VoyageurS04: React.FC<{ f: number }> = ({ f }) => (
  <Humain
    f={f - S4.from}
    tenue="voyageur"
    at={DEPART}
    yaw={YAW_EAU}
    graine={GR}
    sequence={[
      { de: 0, action: 'marche' },
      { de: MARCHE, action: 'tendMainEau' },
    ]}
  />
);
const PlanS04: React.FC<{ f: number }> = ({ f }) => (
  <SceneForet f={f} cam={camS04(f)}>
    <VoyageurS04 f={f} />
  </SceneForet>
);

// ════════ S05 — Deinosuchus ════════
const S5 = SHOTS.S05;
/** le crocodile, devant sa main, la tête vers lui */
export const CROCO: V3 = le([GENOUX[0], R.yEau, GENOUX[2]], FACE, 1.5);
/** de travers, tête vers +X : ses yeux sont juste devant la main, sa gueule jaillit à côté de lui, jamais sur lui */
const YAW_CROCO = 90;
/** durée du jaillissement : la mâchoire claque pile sur « 10 » */
const DUREE_J = 68;
export const JA = T.dix - Math.round(JAILLIT.claque * DUREE_J);
export const SORTIE = JA + Math.round(JAILLIT.sortie * DUREE_J);
export const CLAQUE = T.dix;
/** coupe vers le plan large au moment où l'eau bouillonne */
export const CUT5 = SORTIE - 3;
/** il sursaute quand la tête sort ; chute sur les fesses */
export const REC = SORTIE - RECUL_CLES.sursaut;
export const CHUTE = REC + RECUL_CLES.chute;
/** Mondo surgit après le claquement, pointe le croco sur « qui mangeait des dinosaures » */
export const SURG = T.qui - 4;

/** les yeux montent à la surface sur « Deinosuchus » */
const emerge = (f: number) => entre(f, T.deino - 10, T.deino + 3);
const propsCroco = (f: number) => {
  const tj = (f - JA) / DUREE_J;
  const enJaillit = f >= JA && tj < 1;
  return {
    f: f - S5.from,
    at: [CROCO[0], CROCO[1] - 0.26 * (1 - emerge(f)), CROCO[2]] as V3,
    yaw: YAW_CROCO,
    action: (enJaillit ? 'jaillit' : 'affut') as 'jaillit' | 'affut',
    t: enJaillit ? borne(tj) : undefined,
    duree: DUREE_J,
    regard: [0, 0.2] as [number, number],
    graine: 'croco',
  };
};
export const yeuxCroco = (f: number) => reperesDeinosuchus(propsCroco(f)).yeux;

// sous-plan A : par-dessus son épaule droite, sa main au-dessus de l'eau et les yeux qui émergent derrière
const QA = le(GENOUX, FACE, 1.05, -0.12);
/** au ras de l'eau, de côté : la main d'un côté, les yeux du croco juste devant elle */
const C5A: Cam = { pos: [QA[0] + 2.2, R.yEau + 0.3, QA[2] + 0.1], target: QA, fov: 56 };
const C5A2: Cam = { pos: [QA[0] + 1.95, R.yEau + 0.28, QA[2] + 0.08], target: QA, fov: 54 };
// sous-plan B : trois quarts avant du croco, depuis la clairière (ouverture de la haie), lui et le voyageur dans l'axe
const MB = le(GENOUX, FACE, 1.3, 0.55);
const DIR_B: V3 = [Math.sin((32 * Math.PI) / 180), 0, Math.cos((32 * Math.PI) / 180)];
const C5B: Cam = { pos: le(MB, DIR_B, 6.0, 1.9), target: MB, fov: 48 };
const C5B2: Cam = { pos: le(MB, DIR_B, 6.6, 1.85), target: le(MB, FACE, -0.95, 0.35), fov: 54 };
/** sous-plan C (« qui mangeait des dinosaures ») : large, de côté depuis la berge, le voyageur entier assis et le croco qui replonge */
export const CUT5C = T.qui - 8;
const MC = le(GENOUX, FACE, 0.25, 0.45);
const C5C: Cam = { pos: [MC[0] + 7.4, 1.8, MC[2] + 6.2], target: MC, fov: 44 };
const C5C2: Cam = { pos: [MC[0] + 7.0, 1.7, MC[2] + 5.8], target: MC, fov: 44 };
export const camS05 = (f: number): Cam => {
  if (f < CUT5) return vivre(mixCam(C5A, C5A2, entre(f, S5.from, CUT5)), f, 0.3);
  if (f < CUT5C) return vivre(secousse(mixCam(C5B, C5B2, entre(f, CUT5, CUT5C + 20)), f, CLAQUE, 0.05), f, 0.4);
  return vivre(mixCam(C5C, C5C2, entre(f, CUT5C, S5.to)), f, 0.3);
};
/** position (px) de l'étiquette « 10 M » : au-dessus du dos du crocodile, dans le plan large */
export const POSITION_10M_C2 = (f: number): { x: number; y: number } => {
  const g = Math.max(f, CUT5);
  const p = project(camS05(g), reperesDeinosuchus({ ...propsCroco(g), action: 'affut', t: undefined }).dos, W, H);
  return { x: Math.min(820, Math.max(260, p.x)), y: Math.min(700, Math.max(330, p.y - 330)) };
};
const L05 = ligne('L05');
export const propsMondoS05 = (f: number): MondoGuideProps => ({
  f,
  cam: camS05,
  depuis: CUT5C,
  ecran: { x: 870, y: 790, largeur: 190 },
  voix: extraitVoix(L05, 'qui'),
  lumiere: LUMIERE_MONDO.desert,
  ombre: false,
  gestes: [
    G.surgir({ a: SURG, de: [0, -1.3, 0] }),
    G.exprimer({ debut: SURG, fin: S5.to + 20, expression: 'inquiet' }),
    G.pointer({ a: SURG + 9, fin: S5.to + 20, cible: yeuxCroco(SURG + 9) }),
  ],
});
const VoyageurS05: React.FC<{ f: number }> = ({ f }) => (
  <Humain
    f={f - TEND}
    tenue="voyageur"
    at={GENOUX}
    yaw={YAW_EAU}
    graine={GR}
    sequence={[
      { de: 0, action: 'tendMainEau' },
      { de: REC - TEND, action: 'reculChute', fondu: 2 },
    ]}
  />
);
const PlanS05: React.FC<{ f: number }> = ({ f }) => (
  <SceneForet f={f} cam={camS05(f)}>
    <VoyageurS05 f={f} />
    <Deinosuchus {...propsCroco(f)} />
    {f >= CUT5C ? <MondoGuide {...propsMondoS05(f)} /> : null}
  </SceneForet>
);

// ════════ S06 — le feu à l'archet, puis la gamelle qui bout ════════
const S6 = SHOTS.S06;
const FEU = RF.feu;
/** la flamme prend juste après « feu » */
export const FLAMME = T.feu + 2;
const FROTTE0 = FLAMME - FROTTE_CLES.flamme;
/** coupe sur le gros plan de la gamelle juste avant « bouillir » */
export const CUT6 = T.bouillir - 6;
/** le voyageur à genoux face au feu (il regarde −X) */
const V6: V3 = surSol(FEU[0] + 1.3, FEU[2] + 0.1);
const YAW_V6 = -90;
/** archet de la brique camp aligné sur son geste : foret au bas de son bâton, arc qui suit sa main droite */
const ARCHET_AT = versMonde(V6, YAW_V6, [ARCHET.pointe[0], 0, ARCHET.pointe[2] - 0.11]);
const ARCHET_YAW = YAW_V6 - 90;
const tArchet = (l: number) => {
  const scie = (archetVaEtVient(l) - 0.5) * 2;
  const dz = -0.02 - 0.5 * ARCHET.course * scie;
  return Math.asin(Math.max(-1, Math.min(1, dz / 0.17))) / (2 * Math.PI);
};
const M6: V3 = [(V6[0] + FEU[0]) / 2 + 0.1, 0.62, (V6[2] + FEU[2]) / 2];
const C6A: Cam = { pos: [M6[0] - 0.45 * 4.8, 1.25, M6[2] - 0.89 * 4.8], target: M6, fov: 42 };
const C6A2: Cam = { pos: [M6[0] - 0.45 * 4.3, 1.2, M6[2] - 0.89 * 4.3], target: [M6[0], 0.6, M6[2]], fov: 41 };
const C6B: Cam = { pos: [FEU[0] + 0.55, 1.12, FEU[2] + 0.8], target: [FEU[0], 0.42, FEU[2]], fov: 36 };
const C6B2: Cam = { pos: [FEU[0] + 0.48, 1.02, FEU[2] + 0.68], target: [FEU[0], 0.43, FEU[2]], fov: 34 };
export const camS06 = (f: number): Cam =>
  f < CUT6 ? vivre(mixCam(C6A, C6A2, entre(f, S6.from, CUT6)), f, 0.3) : vivre(mixCam(C6B, C6B2, entre(f, CUT6, S6.to)), f, 0.15);
export const allumeS06 = (f: number) => kf(f, [[S6.from, 0], [FLAMME - 10, 0.3], [FLAMME, 0.5], [FLAMME + 14, 1]]);
export const boutS06 = (f: number) => kf(f, [[CUT6, 0.2], [T.bouillir + 2, 0.45], [T.bouillir + 16, 0.9], [S6.to, 1]]);
export const microbesS06 = (f: number) => kf(f, [[CUT6 + 6, 0], [T.bouillir + 16, 0.2], [T.microbes - 8, 0.27], [S6.to - 2, 1]]);
const PlanS06: React.FC<{ f: number }> = ({ f }) => {
  if (f < CUT6) {
    const l = f - FROTTE0;
    return (
      <SceneForet f={f} cam={camS06(f)}>
        <Humain f={l} action="frotteBaton" tenue="voyageur" at={V6} yaw={YAW_V6} graine={GR} />
        <Archet
          t={tArchet(l)}
          f={f}
          at={ARCHET_AT}
          yaw={ARCHET_YAW}
          fumee={entre(f, S6.from - 10, FLAMME - 8) * (1 - entre(f, FLAMME + 2, FLAMME + 14))}
          braise={entre(f, S6.from, FLAMME - 4)}
        />
        <Feu f={f} at={FEU} allume={allumeS06(f)} />
      </SceneForet>
    );
  }
  return (
    <SceneForet f={f} cam={camS06(f)}>
      <Feu f={f} at={FEU} flammes={0.25} lumiere={0.35} hauteurLumiere={1.2} fumee={0.25} />
      <Gamelle f={f} at={FEU} bout={boutS06(f)} microbes={microbesS06(f)} />
    </SceneForet>
  );
};

export const PLANS_C2 = { S04: PlanS04, S05: PlanS05, S06: PlanS06 };
