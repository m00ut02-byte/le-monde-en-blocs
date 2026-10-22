import React from 'react';
import type { V3 } from '../../../kit/camera';
import type { Look } from '../../../kit/Stage';
import { Poussiere } from '../../../pyramide/objets';
import { CAISSE } from '../../objets';
import { LOOK_TERRAIN, REPERES_TERRAIN as RT } from '../../decors/Terrain';

// Ce que les deux plans du chapitre C4 partagent : Geronimo, la caisse au point de chute, la lumière.

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const lisse = (t: number) => {
  const u = clamp(t);
  return u * u * (3 - 2 * u);
};

/** Geronimo : un rien plus petit que l'adulte de référence, pour que sa tête tienne sous le couvercle de la vraie caisse. */
export const TAILLE = 0.9;
export const GRAINE = 'geronimo';
/** Le point de chute (centre de la croix) : la caisse y tombe en S08 et y reste, ouverte, en S09. */
export const CHUTE: V3 = RT.chute;
/** Orientation de la caisse (et de Geronimo assis dedans) : un peu tournée vers la gauche, vers le soleil et la caméra. */
export const LACET = -10;
/** Dessus du plancher de la caisse au-dessus de l'herbe. */
export const Y_PLANCHER = CAISSE.plancher;
const A = (LACET * Math.PI) / 180;
/** Direction « devant la caisse » (+Z local de la caisse) dans le monde. */
export const DEVANT: V3 = [Math.sin(A), 0, Math.cos(A)];
/** Point du monde à `d` devant le centre de la caisse (au sol). */
export const devant = (d: number): V3 => [CHUTE[0] + DEVANT[0] * d, 0, CHUTE[2] + DEVANT[2] * d];

/**
 * Bord où s'agrippent les pattes de Geronimo assis (repère du castor, taille 1).
 * Caisse FERMÉE : le vrai seuil de la fenêtre (0,375 au-dessus du plancher, à z = 0,53), ramené à la taille du castor.
 * Caisse OUVERTE À PLAT : il n'y a plus de bord avant (les deux moitiés sont couchées de chaque côté) : on prend le
 * réglage le plus bas admis par la brique, les pattes retombent devant lui.
 */
export const BORD_FERMEE: [number, number] = [(CAISSE.seuil - CAISSE.plancher) / TAILLE, 0.5];
export const BORD_OUVERTE: [number, number] = [0.35, 0.5];

/** La lumière du terrain : celle du décor, soleil un rien plus doré. */
export const LOOK_C4: Look = { ...LOOK_TERRAIN, sunColor: '#ffe9c4', bloom: 0.3 };

const TERRE = ['#7fae3c', '#5f9a2e', '#9cc24e', '#cdbf95', '#b9ad82', '#4c8426'];
/** Herbe et poussière soulevées quand la caisse touche le sol, puis quand chaque moitié claque à plat. */
export const ChocCaisse: React.FC<{ f: number; contact: number; aPlat: number; force?: number }> = ({ f, contact, aPlat, force = 1 }) => (
  <>
    <Poussiere f={f} origine={[CHUTE[0], 0.05, CHUTE[2]]} depart={contact} anneau={0.62} quantite={Math.round(46 * force)} taille={0.85} force={1.5 * force} vie={22} pesanteur={5} sol={0} couleur={TERRE} graine={contact} />
    {[-1, 1].map((sx) => (
      <Poussiere key={sx} f={f} origine={[CHUTE[0] + sx * 1.5 * Math.cos(A), 0.06, CHUTE[2] - sx * 1.5 * Math.sin(A)]} depart={aPlat + (sx > 0 ? 2 : 0)} direction={[sx, 0.6, 0.2]} etendue={[0.3, 0, 0.5]} quantite={Math.round(20 * force)} taille={0.8} force={1.2} vie={20} pesanteur={5} sol={0} couleur={TERRE} graine={contact + 2 + sx} />
    ))}
  </>
);
