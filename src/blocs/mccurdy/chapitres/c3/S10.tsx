import React from 'react';
import * as THREE from 'three';
import { AbsoluteFill } from 'remotion';
import { E, bump, kf, wobble } from '../../../../anim/motion';
import type { Cam, V3 } from '../../../kit/camera';
import { Stage } from '../../../kit/Stage';
import type { Look } from '../../../kit/Stage';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { Humain } from '../../../persos/Humain';
import { Foire, LOOK_ATELIER, REPERES_FOIRE as RF } from '../../decors/index';
import { EtiquetteMannequin, ETIQUETTE_COLLE } from '../../habillage/index';
import { PINCEAU_GEANT, PinceauGeant } from '../../objets/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { Decoupe, camMix, punch } from './commun';

// S10 — « Jusqu'à ce que plus personne ne sache qu'il est vrai. »
// L'atelier : un pinceau géant (tout seul, cartoon) recouvre Elmer d'orange fluo en trois couches, de la tête aux
// pieds (la limite embaumé / fluo descend avec le pinceau : deux Elmer superposés, coupés par un même plan) ; il
// trempe dans le seau « FLUO » entre deux couches. Mondo, en haut à gauche, regarde, gêné ; l'étiquette
// « MANNEQUIN » claque sur « vrai », Mondo sursaute puis hausse les épaules.

const S10 = SHOTS.S10;
const EL: V3 = RF.atelier.elmer;
const SEAU: V3 = RF.atelier.seau;
const VRAI = motDe('L10', 'vrai');
/** l'étiquette se plaque sur « vrai » */
export const ETIQUETTE = VRAI - ETIQUETTE_COLLE;
const MONDO = S10.from + 7;

/** les trois couches : [début, fin, hauteur de départ, hauteur d'arrivée] */
const COUCHES: [number, number, number, number][] = [
  [motDe('L10', "Jusqu'à") + 2, motDe('L10', 'plus') - 2, 2.12, 1.32],
  [motDe('L10', 'plus') + 2, motDe('L10', 'sache') - 9, 1.32, 0.66],
  [motDe('L10', 'sache') - 5, motDe('L10', 'est') - 2, 0.66, -0.02],
];
export const T10 = { couches: COUCHES.map((c) => c[0]), etiquette: ETIQUETTE, vrai: VRAI, mondo: MONDO };

/** hauteur (monde) de la limite peinte à l'image f : au-dessus = fluo */
function limite(f: number): number {
  let h = COUCHES[0][2] + 0.4;
  for (const [a, b, h0, h1] of COUCHES) {
    if (f >= a) h = h0 + (h1 - h0) * kf(f, [[a, 0], [b, 1, E.linear]]);
  }
  return h;
}

/** pointe du pinceau (monde) et inclinaison */
function pinceau(f: number): { p: V3; actif: number; flexion: number } {
  for (let i = 0; i < COUCHES.length; i++) {
    const [a, b] = COUCHES[i];
    if (f >= a - 3 && f <= b + 1) {
      const t = (f - a) / (b - a);
      const x = EL[0] + 0.42 * Math.sin(t * Math.PI * 5 + i); // trois allers-retours par couche
      const approche = kf(f, [[a - 3, 1], [a, 0, E.out]]);
      return { p: [x + 0.9 * approche, limite(f) + 0.06 + 0.5 * approche, EL[2] + 0.42 + 0.3 * approche], actif: 1, flexion: 0.5 + 0.5 * Math.abs(Math.cos(t * Math.PI * 5 + i)) };
    }
    const suiv = COUCHES[i + 1];
    if (suiv && f > b + 1 && f < suiv[0] - 3) {
      // il plonge dans le seau
      const u = kf(f, [[b + 1, 0], [suiv[0] - 3, 1, E.inOut]]);
      const dip = Math.sin(u * Math.PI);
      return { p: [SEAU[0] + 0.05, 0.75 - 0.45 * dip + 0.8 * (1 - dip) * (u < 0.5 ? 1 : 0.6), SEAU[2] + 0.1], actif: 0, flexion: 0.2 };
    }
  }
  // avant : il entre par la droite ; après : il s'envole en haut à droite
  const fin = COUCHES[2][1];
  if (f > fin) {
    const u = kf(f, [[fin + 1, 0], [fin + 10, 1, E.in]]);
    return { p: [EL[0] + 0.3 + 2.2 * u, 0.1 + 2.8 * u, EL[2] + 0.5], actif: 0, flexion: 0 };
  }
  const u = kf(f, [[S10.from, 0], [COUCHES[0][0] - 3, 1, E.out]]);
  return { p: [EL[0] + 2.6 - 1.7 * u, 2.9 - 0.3 * u, EL[2] + 0.72], actif: 0, flexion: 0 };
}

const cam0: Cam = { pos: [0.55, 1.5, 4.0], target: [0.05, 1.18, -1.1], fov: 46 };
const cam1: Cam = { pos: [0.35, 1.45, 3.45], target: [0.05, 1.16, -1.1], fov: 46 };
function camS10(f: number): Cam {
  const c = camMix(cam0, cam1, kf(f, [[S10.from, 0], [S10.to, 1, E.inOut]]));
  return { ...c, fov: c.fov - 3.5 * punch(f, VRAI) };
}

const PLAN_FLUO = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const PLAN_CIRE = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);

const propsMondo = (f: number): MondoGuideProps => ({
  f,
  cam: camS10,
  depuis: S10.from,
  retard: 0.4,
  ecran: { x: 190, y: 520, largeur: 200 },
  lumiere: LUMIERE_MONDO.studio,
  ombre: false,
  verve: 0,
  gestes: [
    G.surgir({ a: MONDO, coucou: false, de: [-1.4, 0, 0] }),
    G.regarder({ debut: MONDO + 6, fin: VRAI + 3, vers: [EL[0], 1.3, EL[2]] }),
    G.exprimer({ debut: MONDO + 8, fin: VRAI - 1, expression: 'inquiet', joues: true }),
    G.sursauter({ a: VRAI, force: 0.6, duree: 8 }),
    G.hausser({ a: VRAI + 3, fin: S10.to + 12 }),
  ],
});

const look: Look = { ...LOOK_ATELIER, vignette: 0.45 };

export const PlanS10: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS10(f);
  const h = limite(f);
  PLAN_FLUO.constant = -h;
  PLAN_CIRE.constant = h;
  const fluo = Math.max(0, Math.min(1, (2.0 - h) / 2.0));
  const pz = pinceau(f);
  // chaque passage le bouscule un peu (il est raide : il oscille sur ses talons)
  const choc = COUCHES.reduce((s, [a]) => s + wobble(f, a, 1.6, 3, 9), 0) + wobble(f, VRAI, -1.2, 3, 8);
  const tiltX = pz.actif ? 0.6 * Math.sin(f * 1.1) : 0;
  const k = { f: f - S10.from, tenue: 'elmer' as const, action: 'raide' as const, at: [0, 0, 0] as V3, graine: 'elmer' };
  return (
    <AbsoluteFill style={{ background: '#20160f' }}>
      <Stage width={W} height={H} cam={cam} look={look} frame={f} shadowSize={5} shadowCenter={EL}>
        <Foire lieu="atelier" f={f} />
        <pointLight position={[EL[0] + 0.2, 1.4, EL[2] + 1.5]} color="#ff9a3c" intensity={1.4 * fluo} decay={0} />
        <pointLight position={[-1.2, 2.4, 2.2]} color="#fff0dc" intensity={0.55} decay={0} />
        <group position={EL} rotation={[(tiltX * Math.PI) / 180, 0, (choc * Math.PI) / 180]}>
          <Decoupe plan={PLAN_CIRE}>
            <Humain {...k} etat="embaume" />
          </Decoupe>
          <Decoupe plan={PLAN_FLUO}>
            <Humain {...k} etat="fluo" lueur={0.2 + 0.2 * fluo} />
          </Decoupe>
        </group>
        <group position={pz.p} rotation={[(35 * Math.PI) / 180, 0, (-38 * Math.PI) / 180]}>
          <group position={[-PINCEAU_GEANT.pointe[0], -PINCEAU_GEANT.pointe[1], -PINCEAU_GEANT.pointe[2]]}>
            <PinceauGeant f={f} peinture={1} flexion={pz.flexion} />
          </group>
        </group>
        {f >= MONDO - 8 ? <MondoGuide {...propsMondo(f)} /> : null}
      </Stage>
      <EtiquetteMannequin f={f} debut={ETIQUETTE} fin={S10.to + 10} x={510} y={990} px={9} />
      {bump(f, VRAI, VRAI + 6) > 0 ? <AbsoluteFill style={{ background: '#fff4e0', opacity: 0.22 * bump(f, VRAI, VRAI + 6) }} /> : null}
    </AbsoluteFill>
  );
};
