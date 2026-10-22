import React from 'react';
import { random } from 'remotion';
import { Stage } from '../../kit/Stage';
import { Cam, shake, V3 } from '../../kit/camera';
import { Box, Joint } from '../../kit/rig';
import { E, kf, wobble, wobbleCos } from '../../../anim/motion';
import { Dring, poseDring, PoseDring } from './Dring';
import type { Expression } from './textures';
import { BoutonAbonne, dessusBouton } from './Bouton';
import { MotPixel } from './glyphes';
import { Filigrane } from './Icone';
import { MARQUE } from './palette';
import { lookStudio, Plateau } from './Studio';

// Fin de vidéo (1 s = 30 images). La voix dit « À demain ! » : le texte est là dès l'image 0,
// Dring tombe déjà, CLAQUE le bouton « ABONNE-TOI » à l'image 4, SONNE (c'est sa signature),
// puis fait un clin d'œil et un salut. Fonction pure de l'image locale f. Format : 1080 × 1920.
// Zones sûres : rien sous y = 1400 (légendes des applis), rien à droite de x = 900 (colonne d'icônes).
// La signature, c'est le filigrane de la vidéo, qui reste à sa place pendant la fin.

export const FIN = {
  duree: 30,
  /** image de l'impact sur le bouton */
  impact: 4,
  /** la sonnerie tient jusqu'à cette image, puis s'éteint */
  finSonnerie: 14,
  /** image du clin d'œil et du salut */
  clin: 18,
  /** échelle de la mascotte par rapport au bouton */
  echelle: 1.65,
  /** hauteur de départ de la chute (blocs au-dessus du bouton) */
  chute: 2.1,
};

const CAM_FIN: Cam = { pos: [1.25, 2.9, 16.4], target: [0.165, 1.66, 0], fov: 26 };

export type EtatFin = {
  enfonce: number;
  flash: number;
  y: number;
  expression: Expression;
  sonne: number;
  pose: PoseDring;
  cam: Cam;
  /** échelle, décalage vertical (px) et angle du texte « À DEMAIN ! » */
  texte: { echelle: number; dy: number; rot: number };
};

export function etatFin(f: number): EtatFin {
  const I = FIN.impact, S = FIN.finSonnerie, C = FIN.clin;
  const avant = f < I;
  // bouton : il frémit en attendant, s'écrase de toute sa course à l'impact, remonte en oscillant
  // et reste un peu enfoncé sous le poids
  const enfonce = avant ? -0.04 * Math.sin(f * 1.7) : 0.22 + 0.78 * wobbleCos(f, I, 1, 2.3, 8.5) + (f >= C ? 0.18 * wobbleCos(f, C, 1, 3, 10) : 0);
  // chute accélérée depuis le haut du cadre (il est visible dès l'image 0)
  const chute = avant ? FIN.chute * (1 - (f / I) ** 2) : 0;
  const sonne = avant ? 0 : f <= S ? 1 : Math.max(0, 1 - (f - S) / (C - S));
  const expression: Expression = avant ? 'neutre' : f < C ? 'content' : 'clin';
  const salut = f >= C ? kf(f, [[C, 0], [C + 4, 1, E.outBack]]) : 0;
  // la vie de base (tic-tac, sonnerie, rebond du clin d'œil), puis l'action par-dessus
  const b = poseDring(f, { expression, sonne, depuis: f >= C ? f - C : undefined, graine: 'fin' });
  const choc = avant ? 0 : wobbleCos(f, I, 1, 2.3, 7.5);
  const pose: PoseDring = {
    ...b,
    s: avant ? 1.2 : b.s * (1 - 0.36 * choc) * (f >= C ? 1 + 0.03 * Math.sin((f - C) * 0.6) : 1),
    incl: avant ? [-7, 0, 3 - 1.5 * f] : [b.incl[0] + 7 * choc, b.incl[1], b.incl[2] + wobble(f, I, 3, 2.6, 6) + salut * 5],
    cloches: avant ? [-14, -14] : [b.cloches[0] + 24 * choc, b.cloches[1] + 24 * choc],
    clochesY: avant ? [1.5, 1.5] : [b.clochesY[0] - choc, b.clochesY[1] - choc],
    pieds: avant ? 4 : b.pieds + 16 * choc,
    mains: [0, salut],
    bras: [-40, 38 + 22 * Math.sin((f - C) * 0.9)],
    brasAvant: [0, 20],
    paupieres: 0,
    regard: avant ? [0, 1] : [0, 0],
  };
  return {
    enfonce,
    flash: f === I ? 0.85 : f === I + 1 ? 0.4 : 0,
    y: dessusBouton(Math.max(0, enfonce)) + chute,
    expression,
    sonne,
    pose,
    cam: shake(CAM_FIN, f, I, 0.07, 11, 10),
    texte: {
      // pop dès l'image 0 (calé sur la voix), puis l'impact le fait sauter
      echelle: avant ? kf(f, [[0, 0.55], [2, 1.1, E.out], [3, 1]]) : kf(f, [[I, 1], [I + 2, 1.18, E.out], [I + 6, 1]]),
      dy: avant ? 0 : wobbleCos(f, I, 22, 3, 7),
      rot: -3 + (avant ? 0 : wobble(f, I, 2.5, 2.5, 6)),
    },
  };
}

/** Éclats soulevés par le claquement : petits cubes or / crème qui giclent du bouton. */
const Eclats: React.FC<{ f: number }> = ({ f }) => {
  const t = (f - FIN.impact) / 30;
  if (t < 0 || t > 0.62) return null;
  const y0 = dessusBouton(0.8);
  return (
    <>
      {Array.from({ length: 18 }, (_, i) => {
        const r = (k: string) => random(`fin-eclat-${k}-${i}`);
        const cote = i % 2 ? 1 : -1;
        const v: V3 = [cote * (1.4 + 2.8 * r('vx')), 2.6 + 3.4 * r('vy'), -0.6 + 2.4 * r('vz')];
        const p: V3 = [cote * (0.5 + 0.8 * r('x')) + v[0] * t, y0 + v[1] * t - 10 * t * t, 0.3 + v[2] * t];
        const taille = (0.07 + 0.07 * r('s')) * Math.max(0, 1 - t / 0.62);
        return (
          <Joint key={i} at={p} rot={[r('a') * 360 + f * 23, r('b') * 360 + f * 17, 0]} scale={taille}>
            <Box size={[1, 1, 1]} color={i % 3 === 0 ? '#FFE6BC' : i % 3 === 1 ? '#FF9C00' : '#FFD060'} />
          </Joint>
        );
      })}
    </>
  );
};

/** La scène de fin complète. `largeur` permet de la poser en petit (maquette) : tout est mis à l'échelle. */
export const FinDring: React.FC<{ f: number; largeur?: number; /** montre le filigrane de la vidéo, resté en place */ filigrane?: boolean }> = ({ f, largeur = 1080, filigrane = true }) => {
  const k = largeur / 1080;
  const hauteur = Math.round(1920 * k);
  const e = etatFin(f);
  return (
    <div style={{ position: 'relative', width: largeur, height: hauteur, overflow: 'hidden', background: MARQUE.nuit }}>
      <Stage width={largeur} height={hauteur} cam={e.cam} look={lookStudio()} shadowSize={5} shadowCenter={[0, 1, 0]}>
        <Plateau halo={14} haloAt={[0.3, 1.6, -2.4]} />
        <BoutonAbonne enfonce={e.enfonce} flash={e.flash} />
        <Dring f={f} at={[0, e.y, 0]} scale={FIN.echelle} expression={e.expression} sonne={e.sonne} pose={e.pose} graine="fin" />
        <Eclats f={f} />
      </Stage>
      <div style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, transform: `scale(${k})`, transformOrigin: '0 0' }}>
        <div style={{ position: 'absolute', left: 498, top: 318 + e.texte.dy, transform: `translate(-50%, -50%) rotate(${e.texte.rot}deg) scale(${e.texte.echelle})` }}>
          <MotPixel texte="À DEMAIN !" px={13} couleur={MARQUE.or} contour={MARQUE.encre} relief={MARQUE.rougeSombre} marches={1} />
        </div>
        {filigrane ? <Filigrane style={{ position: 'absolute', left: 56, top: 124 }} /> : null}
      </div>
    </div>
  );
};
