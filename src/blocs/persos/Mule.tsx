import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Box, Joint, squash } from '../kit/rig';
import type { V3 } from '../kit/camera';
import { Cubes } from '../pyramide/objets/pave';
import { DOS_Y, GM, deplacementMule, poseMule } from './mule/poses';
import type { ActionMule, OptionsMule, Pose } from './mule/poses';
import { COULEURS_POUSSIERE_MULE, poussiereMule } from './mule/poussiere';
import { boueMuleChicago, deplacementMuleChicago, estActionMuleChicago, poseMuleChicago } from './mule/chicago';
import type { ActionMuleChicago } from './mule/chicago';
import {
  PAL_MULE,
  boisTex,
  caisseTex,
  crinTex,
  cuirTex,
  faceTex,
  gueuleTex,
  joueTex,
  machoireTex,
  museauCoteTex,
  museauTex,
  oeilTex,
  oreilleTex,
  robeTex,
  sabotTex,
  tapisTex,
} from './mule/textures';

// Mule de bât en blocs : robe brune, « nez de farine », grandes oreilles mobiles, gros yeux en relief qui peuvent
// JAILLIR de la tête, naseaux et mâchoire animés, bât de bois à croisillons avec tapis rouge et sangles, et deux
// emplacements de caisse (un par flanc). Tout est piloté par l'image locale f (fonction pure). Notice : notices/mule.md.

export type { ActionMule, OptionsMule, EtapesGag, Pose as PoseMule } from './mule/poses';
export {
  GM as GEOMETRIE_MULE,
  MARCHE_CYCLE,
  MARCHE_VITESSE,
  ARRET,
  RENIFLE_CYCLE,
  STUPEUR,
  RUE,
  DETALE_PATINE,
  GALOP_CYCLE,
  DETALE_VITESSE,
  GAG,
  etapesGag,
  poseMule,
  deplacementMule,
} from './mule/poses';
export { COULEURS_POUSSIERE_MULE, poussiereMule } from './mule/poussiere';
// Vidéo 8 (Chicago 1860) : 'embourbee' et 'tireCharge' (mule/chicago.ts, notice notices/persos-chicago.md)
export type { ActionMuleChicago } from './mule/chicago';
export { ACTIONS_MULE_CHICAGO, EMBOURBEE, TIRE_CHARGE, COULEURS_BOUE, poseMuleChicago, deplacementMuleChicago, boueMuleChicago } from './mule/chicago';

const [CW, CH, CL] = GM.corps;
const [TW, TH, TD] = GM.tete;
const [MW, MH, MD] = GM.museau;

// ————————————————————————————— le bât et ses deux emplacements —————————————————————————————
/** Caisse prévue par défaut sur le bât : largeur (X), hauteur (Y), profondeur (Z, le long de la mule), à taille 1. */
export const CAISSE_BAT: V3 = [0.8, 0.7, 0.9];
/** Hauteur (repère de la mule au repos) du plateau où repose le dessous des caisses. */
export const BAT_PLATEAU_Y = 0.98;
/** Écart entre le flanc de la mule (tapis compris) et la caisse. */
const BAT_JEU = 0.07;
const BAT_Z = -0.05;
/**
 * Emplacement d'une caisse dans le repère de la mule au repos (taille 1) : CENTRE DU DESSOUS de la caisse.
 * cote : +1 = flanc +X (gauche de la mule), −1 = flanc −X. `caisse` : dimensions de la caisse posée.
 */
export const emplacementBat = (cote: 1 | -1, caisse: V3 = CAISSE_BAT): V3 => [cote * (CW / 2 + BAT_JEU + caisse[0] / 2), BAT_PLATEAU_Y, BAT_Z];
/** Les deux emplacements pour la caisse par défaut (CAISSE_BAT). */
export const EMPLACEMENTS_BAT: { gauche: V3; droite: V3 } = { gauche: emplacementBat(1), droite: emplacementBat(-1) };

/** Caisse de bois bouche-trou (tests, ou en attendant la vraie) : origine au centre du dessous. */
export const CaisseBoucheTrou: React.FC<{ taille?: V3 }> = ({ taille = CAISSE_BAT }) => {
  const [l, h, p] = taille;
  const skin = useMemo(() => {
    const px = (v: number) => Math.max(4, Math.round(v / 0.05));
    const cote = caisseTex(px(p), px(h)), bout = caisseTex(px(l), px(h)), dessus = caisseTex(px(l), px(p), true);
    return { px: cote, nx: cote, pz: bout, nz: bout, py: dessus, ny: dessus };
  }, [l, h, p]);
  return <Box size={[l, h, p]} at={[0, h / 2, 0]} skin={skin} />;
};

type Skins = ReturnType<typeof makeSkins>;
function makeSkins() {
  const flanc = robeTex('flanc', 45, 19, { ventre: 4 });
  const flanc2 = robeTex('flanc2', 45, 19, { ventre: 4 });
  const crin = crinTex();
  const oreille = oreilleTex(false);
  const bois = boisTex('bat', 4, 16, 1);
  return {
    corps: { px: flanc, nx: flanc2, py: robeTex('dos', 20, 45, { raie: true }), ny: robeTex('ventre', 20, 45, { clair: true }), pz: robeTex('poitrail', 20, 19, { ventre: 3 }), nz: robeTex('croupe', 20, 19, { ventre: 2 }) },
    cou: robeTex('cou', 10, 18),
    tete: { pz: faceTex(), px: joueTex(false), nx: joueTex(true), py: robeTex('crane', 14, 12), ny: robeTex('ganache', 14, 12, { clair: true }), nz: robeTex('nuque', 14, 13) },
    museau: { pz: museauTex(), px: museauCoteTex(), nx: museauCoteTex(), py: museauCoteTex(), nz: museauCoteTex(), ny: gueuleTex() },
    machoire: { pz: machoireTex(), py: gueuleTex() },
    machoireCote: museauCoteTex(),
    cuisse: robeTex('cuisse', 6, 12),
    canon: robeTex('canon', 5, 9, { bas: 9 }),
    sabot: sabotTex(),
    crin,
    oreille: { pz: oreilleTex(true), px: oreille, nx: oreille, py: oreille, ny: oreille, nz: oreille },
    queue: robeTex('queue', 3, 10),
    bois,
    boisLong: boisTex('batl', 16, 4, 0),
    cuir: cuirTex(),
    tapis: { py: tapisTex(22, 26), px: tapisTex(26, 9, true), nx: tapisTex(26, 9, true), pz: tapisTex(22, 9, true), nz: tapisTex(22, 9, true) },
  };
}

const C_NASEAU = PAL_MULE.naseau;
const C_PAUPIERE = '#5f4026';
const C_SOURCIL = PAL_MULE.crin[0];
const C_BLANC = PAL_MULE.blanc;
let surpriseMat: THREE.MeshStandardMaterial | null = null;

const Patte: React.FC<{ at: V3; a: number; g: number; sk: Skins }> = ({ at, a, g, sk }) => (
  <Joint at={at} rot={[-a, 0, 0]}>
    <Box size={[0.24, GM.cuisse + 0.04, 0.27]} at={[0, -GM.cuisse / 2 + 0.02, 0]} skin={sk.cuisse} />
    <Joint at={[0, -GM.cuisse, 0]} rot={[g, 0, 0]}>
      <Box size={[0.19, GM.canon + 0.02, 0.21]} at={[0, -GM.canon / 2, 0]} skin={sk.canon} />
      <Box size={[0.23, GM.sabot, 0.25]} at={[0, -GM.canon - GM.sabot / 2, 0.015]} skin={sk.sabot} />
    </Joint>
  </Joint>
);

const Tete: React.FC<{ p: Pose; sk: Skins }> = ({ p, sk }) => {
  const { ouv, exorb, petite } = p.yeux;
  const gx = Math.max(-1, Math.min(1, Math.round(p.yeux.gx))), gy = Math.max(-1, Math.min(1, Math.round(p.yeux.gy)));
  const oeil = oeilTex(petite > 0.5, gx, gy);
  const k = 1 + 0.42 * exorb; // l'œil grossit…
  const prof = 0.035 + 0.15 * Math.max(0, exorb); // … et sort de la tête
  const c = GM.teteC;
  const faceZ = c[2] + TD / 2;
  const oeilY = c[1] + 0.085;
  const cote = 0.23 * k;
  const mY = c[1] - TH / 2 + MH / 2 - 0.07, mZ = faceZ + MD / 2 - 0.02;
  const hautM = MH * 0.7, basM = MH * 0.3;
  const n = p.naseaux;
  surpriseMat ??= new THREE.MeshStandardMaterial({ color: '#fff0a8', emissive: '#ffd24a', emissiveIntensity: 0.7, roughness: 0.6 });
  return (
    <>
      <Box size={[TW, TH, TD]} at={c} skin={sk.tete} />
      {/* toupet + têtière du licol */}
      <Box size={[0.24, 0.11, 0.16]} at={[0, c[1] + TH / 2 + 0.035, c[2] + TD / 2 - 0.1]} skin={sk.crin} />
      <Box size={[TW + 0.03, 0.05, 0.06]} at={[0, c[1] + TH / 2 + 0.005, c[2] - 0.13]} skin={sk.cuir} />
      {[1, -1].map((sx) => (
        <Box key={sx} size={[0.025, TH * 0.72, 0.06]} at={[sx * (TW / 2 + 0.01), c[1] + 0.07, c[2] - 0.13]} skin={sk.cuir} />
      ))}
      {/* museau : dessus fixe, mâchoire articulée, naseaux en relief ; muserolle du licol */}
      <Joint at={[0, mY, mZ]} scale={[p.museau, p.museau, 1 + (p.museau - 1) * 0.5]}>
        <Box size={[MW, hautM, MD]} at={[0, MH / 2 - hautM / 2, 0]} skin={sk.museau} />
        <Box size={[MW + 0.03, 0.055, 0.07]} at={[0, MH / 2 - 0.08, -MD / 2 + 0.1]} skin={sk.cuir} />
        <Box size={[0.03, hautM, 0.07]} at={[MW / 2 + 0.005, MH / 2 - hautM / 2, -MD / 2 + 0.1]} skin={sk.cuir} />
        <Box size={[0.03, hautM, 0.07]} at={[-MW / 2 - 0.005, MH / 2 - hautM / 2, -MD / 2 + 0.1]} skin={sk.cuir} />
        {[1, -1].map((sx) => (
          <Box key={sx} size={[0.085 * (1 + 0.7 * n), 0.04 * (1 + 2.2 * n), 0.03]} at={[sx * (0.125 + 0.01 * n), MH / 2 - 0.07 - 0.02 * n, MD / 2 + 0.006]} color={C_NASEAU} />
        ))}
        <Joint at={[0, MH / 2 - hautM, -MD / 2 + 0.04]} rot={[p.machoire, 0, 0]}>
          <Box size={[MW - 0.06, basM, MD - 0.06]} at={[0, -basM / 2, (MD - 0.06) / 2]} skin={sk.machoire} fallback={sk.machoireCote} />
        </Joint>
      </Joint>
      {/* yeux en relief : globe blanc à pupille, paupière qui descend, sourcil mobile */}
      {[1, -1].map((sx) => {
        const x = sx * (0.16 + 0.055 * exorb);
        const hPaup = cote * (1 - ouv);
        return (
          <group key={sx}>
            <Box size={[cote, cote, prof]} at={[x, oeilY, faceZ + prof / 2 - 0.006]} skin={{ pz: oeil }} color={C_BLANC} />
            {ouv < 0.97 ? <Box size={[cote + 0.025, hPaup + 0.012, prof + 0.02]} at={[x, oeilY + cote / 2 - hPaup / 2 + 0.006, faceZ + prof / 2]} color={C_PAUPIERE} /> : null}
            <Joint at={[x, oeilY + cote / 2 + 0.04 + p.sourcilY, faceZ + 0.02 + prof * 0.4]} rot={[0, 0, sx * p.sourcilR]}>
              <Box size={[0.23, 0.05, 0.05]} color={C_SOURCIL} />
            </Joint>
          </group>
        );
      })}
      {/* grandes oreilles */}
      {[1, -1].map((sx, i) => (
        <Joint key={sx} at={[sx * 0.19, c[1] + TH / 2 - 0.03, c[2] - 0.1]} rot={p.oreilles[i]}>
          <Box size={[0.16, 0.5, 0.08]} at={[0, 0.25, 0]} skin={sk.oreille} />
        </Joint>
      ))}
      {/* traits de surprise */}
      {p.surprise > 0.02
        ? [-58, 0, 58].map((ang) => (
            <Joint key={ang} at={[0, c[1] + 0.1, c[2]]} rot={[0, 0, ang]}>
              <mesh position={[0, 0.72 + 0.16 * p.surprise, 0.1]} scale={[0.055, 0.24 * p.surprise, 0.055]} material={surpriseMat!}>
                <boxGeometry args={[1, 1, 1]} />
              </mesh>
            </Joint>
          ))
        : null}
    </>
  );
};

/** Sangles d'une caisse (elles bougent avec elle) : deux tours de cuir par-dessus et sur la face extérieure. */
const SanglesCaisse: React.FC<{ cote: number; caisse: V3; sk: Skins }> = ({ cote, caisse, sk }) => {
  const [l, h, p] = caisse;
  return (
    <>
      {[-1, 1].map((sz) => (
        <group key={sz}>
          <Box size={[l + BAT_JEU + 0.22, 0.035, 0.07]} at={[-cote * (BAT_JEU + 0.22) * 0.5, h + 0.017, sz * p * 0.27]} skin={sk.cuir} />
          <Box size={[0.035, h + 0.05, 0.07]} at={[cote * (l / 2 + 0.017), h / 2 + 0.01, sz * p * 0.27]} skin={sk.cuir} />
          <Box size={[0.045, 0.07, 0.085]} at={[cote * (l / 2 + 0.02), h * 0.62, sz * p * 0.27]} color={PAL_MULE.boucle} />
        </group>
      ))}
    </>
  );
};

const Bat: React.FC<{ p: Pose; sk: Skins; caisse: V3; caisses: [React.ReactNode, React.ReactNode]; sangles: boolean }> = ({ p, sk, caisse, caisses, sangles }) => (
  <Joint at={[0, DOS_Y, 0]} rot={[0, 0, p.bat]}>
    {/* tapis rouge à raies, retombées sur les flancs */}
    <Box size={[CW + 0.07, 0.05, 1.04]} at={[0, 0.02, BAT_Z]} skin={sk.tapis} />
    {[1, -1].map((sx) => (
      <Box key={sx} size={[0.04, 0.36, 1.04]} at={[sx * (CW / 2 + 0.018), -0.16, BAT_Z]} skin={sk.tapis} />
    ))}
    {/* deux croisillons de bois reliés par des longerons */}
    {[0.3, -0.3].map((z) => (
      <group key={z}>
        {[40, -40].map((a) => (
          <Joint key={a} at={[0, 0.3, BAT_Z + z]} rot={[0, 0, a]}>
            <Box size={[0.09, 0.74, 0.09]} skin={sk.bois} />
          </Joint>
        ))}
      </group>
    ))}
    {[1, -1].map((sx) => (
      <Box key={sx} size={[0.08, 0.08, 0.78]} at={[sx * 0.25, 0.085, BAT_Z]} skin={sk.boisLong} />
    ))}
    {/* sangle de ventre */}
    <Box size={[CW + 0.06, 0.05, 0.1]} at={[0, -CH - 0.02, 0.22]} skin={sk.cuir} />
    {[1, -1].map((sx) => (
      <Box key={sx} size={[0.03, CH - 0.3, 0.1]} at={[sx * (CW / 2 + 0.012), -CH / 2 - 0.17, 0.22]} skin={sk.cuir} />
    ))}
    {/* de chaque côté : le plateau de bois, la caisse posée dessus, ses sangles */}
    {([1, -1] as const).map((sx, i) => {
      const e = emplacementBat(sx, caisse);
      return (
        <group key={sx}>
          <Box size={[caisse[0] * 0.92 + BAT_JEU, 0.05, caisse[2] * 0.8]} at={[e[0] - sx * BAT_JEU * 0.5, e[1] - DOS_Y - 0.026, e[2]]} skin={sk.boisLong} />
          <Joint at={[e[0], e[1] - DOS_Y + p.caisses[i].y, e[2]]} rot={[0, 0, p.caisses[i].r]}>
            {caisses[i]}
            {sangles && caisses[i] ? <SanglesCaisse cote={sx} caisse={caisse} sk={sk} /> : null}
          </Joint>
        </group>
      );
    })}
  </Joint>
);

const Corps: React.FC<{ p: Pose; sk: Skins; caisse: V3; caisses: [React.ReactNode, React.ReactNode]; sangles: boolean; bat: boolean }> = ({ p, sk, caisse, caisses, sangles, bat }) => {
  const sq = squash(p.s);
  // la tête ne subit qu'une partie de l'écrasement : le visage reste lisible
  const teteScale: V3 = [sq[0] ** -0.6, sq[1] ** -0.6, sq[2] ** -0.6];
  const respire = 1 + 0.02 * p.respire;
  const zs = [GM.avantZ, GM.avantZ, GM.arriereZ, GM.arriereZ];
  return (
    <Joint at={[p.pos[0], p.pos[1] + GM.hancheY, p.pos[2] + p.pivotZ]} rot={[p.pitch, p.lacet, p.roll]}>
      <Joint at={[0, -GM.hancheY, -p.pivotZ]}>
        <Joint at={[0, GM.ventreY + CH / 2, 0]} scale={[respire, 1, 1]}>
          <Box size={[CW, CH, CL]} skin={sk.corps} />
        </Joint>
        {p.pattes.map((j, i) => (
          <Patte key={i} at={[(i % 2 ? -1 : 1) * GM.patteX, GM.hancheY, zs[i]]} a={j.a + p.pitch} g={j.g} sk={sk} />
        ))}
        {/* queue : tronçon de robe + toupet de crin (suit en retard) */}
        <Joint at={GM.queue} rot={p.queue[0]}>
          <Box size={[0.12, 0.42, 0.12]} at={[0, -0.2, 0]} skin={sk.queue} />
          <Joint at={[0, -0.4, 0]} rot={p.queue[1]}>
            <Box size={[0.18, 0.4, 0.18]} at={[0, -0.19, 0]} skin={sk.crin} />
          </Joint>
        </Joint>
        {/* harnais : bricole (poitrail) et avaloire (croupe) */}
        {bat ? (
          <>
            <Box size={[CW + 0.06, 0.09, 0.035]} at={[0, 1.3, CL / 2 + 0.012]} skin={sk.cuir} />
            <Box size={[CW + 0.06, 0.09, 0.035]} at={[0, 1.24, -CL / 2 - 0.012]} skin={sk.cuir} />
            {[1, -1].map((sx) => (
              <group key={sx}>
                <Box size={[0.03, 0.09, 0.42]} at={[sx * (CW / 2 + 0.012), 1.3, CL / 2 - 0.2]} skin={sk.cuir} />
                <Box size={[0.03, 0.09, 0.42]} at={[sx * (CW / 2 + 0.012), 1.24, -CL / 2 + 0.2]} skin={sk.cuir} />
              </group>
            ))}
            <Bat p={p} sk={sk} caisse={caisse} caisses={caisses} sangles={sangles} />
          </>
        ) : null}
        {/* encolure + crinière, puis la tête */}
        <Joint at={GM.cou} rot={p.cou}>
          <Box size={[0.4, 0.84, 0.44]} at={[0, 0.24, -0.02]} skin={sk.cou} />
          <Box size={[0.11, 0.74, 0.12]} at={[0, 0.3, -0.27]} skin={sk.crin} />
          <Joint at={[0, GM.couLong, 0.02]} rot={p.tete} scale={teteScale}>
            <Tete p={p} sk={sk} />
          </Joint>
        </Joint>
      </Joint>
    </Joint>
  );
};

export type MuleProps = OptionsMule & {
  /** image LOCALE de l'action (0 = début) */
  f: number;
  /**
   * 'repos' (vivant) · 'marche' (chargée, avance) · 'arret' (s'arrête, tourne la tête vers la caisse `cote`) ·
   * 'renifle' · 'stupeur' (yeux exorbités, oreilles dressées) · 'rue' · 'detale' (avance) · 'gag' (tout l'enchaînement)
   */
  action?: ActionMule;
  /** vidéo 8 (Chicago) : 'embourbee' ou 'tireCharge' ; remplace `action` quand il est donné */
  geste?: ActionMuleChicago;
  /** pivot au sol, sous le milieu du corps */
  at?: V3;
  /** rotation autour de Y en degrés (0 = regarde +Z) */
  yaw?: number;
  /** échelle (1 = dos à 1,6 bloc, 2,7 blocs du nez à la queue) */
  taille?: number;
  /** décale les micro-mouvements (clignements, oreilles, queue) */
  graine?: string;
  /** impose le regard : [x, y] dans −1..1 (x > 0 vers +X local, y > 0 vers le haut) ; tourne aussi un peu la tête */
  regard?: [number, number];
  /** ce qu'on pose sur le flanc +X (gauche de la mule) : un nœud dont l'origine est le centre du dessous de la caisse */
  caisseGauche?: React.ReactNode;
  /** ce qu'on pose sur le flanc −X (droite de la mule) */
  caisseDroite?: React.ReactNode;
  /** dimensions des caisses posées (défaut CAISSE_BAT) : règle l'écartement, les plateaux et les sangles */
  tailleCaisse?: V3;
  /** sangles de cuir autour des caisses (défaut : oui) */
  sangles?: boolean;
  /** bât et harnais (défaut : oui ; false = mule nue) */
  bat?: boolean;
  /** couleurs de la poussière, ou false pour la couper */
  poussiere?: string[] | false;
};

export const Mule: React.FC<MuleProps> = ({
  f,
  action = 'repos',
  at = [0, 0, 0],
  yaw = 0,
  taille = 1,
  graine = 'mule',
  regard,
  caisseGauche,
  caisseDroite,
  tailleCaisse = CAISSE_BAT,
  sangles = true,
  bat = true,
  poussiere = COULEURS_POUSSIERE_MULE,
  cote,
  phase,
  avant,
  etapes,
  geste,
}) => {
  const sk = useMemo(makeSkins, []);
  const o: OptionsMule = { cote, phase, avant, etapes };
  const chi = geste && estActionMuleChicago(geste) ? geste : null;
  const p = chi ? poseMuleChicago(chi, f, graine, o) : poseMule(action, f, graine, o);
  if (regard) {
    p.yeux.gx = regard[0] * 1.5;
    p.yeux.gy = regard[1] * 1.5;
    p.tete = [p.tete[0] - regard[1] * 12, p.tete[1] + regard[0] * 26, p.tete[2]];
  }
  const avance = chi ? deplacementMuleChicago(chi, f) : deplacementMule(action, f, o);
  return (
    <Joint at={at} rot={[0, yaw, 0]} scale={taille}>
      {poussiere ? <Cubes cubes={chi ? boueMuleChicago(chi, f, o) : poussiereMule(action, f, o, poussiere)} lueur={0.05} /> : null}
      <Joint at={[0, 0, avance]} scale={squash(p.s)}>
        <Corps p={p} sk={sk} caisse={tailleCaisse} caisses={[caisseGauche, caisseDroite]} sangles={sangles} bat={bat} />
      </Joint>
    </Joint>
  );
};

// ————————————————————————————— repères MONDE (caméra, calques 2D, objets à accrocher) —————————————————————————————
const rad = (d: number) => (d * Math.PI) / 180;
const T = (v: V3) => new THREE.Matrix4().makeTranslation(v[0], v[1], v[2]);
const R = (r: V3) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rad(r[0]), rad(r[1]), rad(r[2]), 'YXZ'));
const S = (s: V3) => new THREE.Matrix4().makeScale(s[0], s[1], s[2]);
const chaine = (...ms: THREE.Matrix4[]) => ms.reduce((a, b) => a.clone().multiply(b), new THREE.Matrix4());
const point = (m: THREE.Matrix4, v: V3 = [0, 0, 0]): V3 => new THREE.Vector3(...v).applyMatrix4(m).toArray() as V3;

export type ReperesMule = {
  /** centre du dessous de chaque caisse (monde), mouvements du bât compris */
  caisseGauche: V3;
  caisseDroite: V3;
  /** centre de chaque caisse par défaut (monde) : cible de caméra pour le castor qui est dedans */
  centreCaisseGauche: V3;
  centreCaisseDroite: V3;
  /** centre de la tête, bout du nez, milieu du dos (monde) */
  tete: V3;
  nez: V3;
  dos: V3;
  /** pivot au sol, avancée comprise (monde) */
  sol: V3;
  /** point d'attache de la corde de traction, derrière la croupe (monde) : vidéo 8, 'tireCharge' */
  palonnier: V3;
};

/** Où sont les caisses, la tête et le nez de la mule dans le MONDE à l'image locale f (mêmes props que <Mule>). */
export function reperesMule(props: Pick<MuleProps, 'f' | 'action' | 'geste' | 'at' | 'yaw' | 'taille' | 'graine' | 'regard' | 'tailleCaisse' | 'cote' | 'phase' | 'avant' | 'etapes'>): ReperesMule {
  const { f, action = 'repos', at = [0, 0, 0], yaw = 0, taille = 1, graine = 'mule', regard, tailleCaisse = CAISSE_BAT } = props;
  const o: OptionsMule = { cote: props.cote, phase: props.phase, avant: props.avant, etapes: props.etapes };
  const chi = props.geste && estActionMuleChicago(props.geste) ? props.geste : null;
  const p = chi ? poseMuleChicago(chi, f, graine, o) : poseMule(action, f, graine, o);
  if (regard) p.tete = [p.tete[0] - regard[1] * 12, p.tete[1] + regard[0] * 26, p.tete[2]];
  const avance = chi ? deplacementMuleChicago(chi, f) : deplacementMule(action, f, o);
  const racine = chaine(T(at), R([0, yaw, 0]), S([taille, taille, taille]), T([0, 0, avance]));
  const corps = chaine(racine, S(squash(p.s)), T([p.pos[0], p.pos[1] + GM.hancheY, p.pos[2] + p.pivotZ]), R([p.pitch, p.lacet, p.roll]), T([0, -GM.hancheY, -p.pivotZ]));
  const bat = chaine(corps, T([0, DOS_Y, 0]), R([0, 0, p.bat]));
  const caisse = (sx: 1 | -1, i: number) => {
    const e = emplacementBat(sx, tailleCaisse);
    return chaine(bat, T([e[0], e[1] - DOS_Y + p.caisses[i].y, e[2]]), R([0, 0, p.caisses[i].r]));
  };
  const g = caisse(1, 0), d = caisse(-1, 1);
  const tete = chaine(corps, T(GM.cou), R(p.cou), T([0, GM.couLong, 0.02]), R(p.tete));
  return {
    caisseGauche: point(g),
    caisseDroite: point(d),
    centreCaisseGauche: point(g, [0, tailleCaisse[1] / 2, 0]),
    centreCaisseDroite: point(d, [0, tailleCaisse[1] / 2, 0]),
    tete: point(tete, GM.teteC),
    nez: point(tete, [0, GM.teteC[1] - TH / 2 + MH / 2, GM.teteC[2] + TD / 2 + MD]),
    dos: point(corps, [0, DOS_Y, 0]),
    sol: point(racine),
    palonnier: point(corps, [0, GM.hancheY + 0.08, GM.arriereZ - 0.62]),
  };
}
