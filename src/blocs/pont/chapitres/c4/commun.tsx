import React from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { Tampon, matiereArizona } from '../../decors/arizona/mailleur';
import { buisson, caillou } from '../../decors/arizona/vegetal';
import { Arizona, REPERES_ARIZONA as RA } from '../../decors/Arizona';
import { PileBlocs, Pont } from '../../decors/Pont';
import { Vanne } from '../../objets/index';

// Ce que les deux plans du chapitre C4 partagent : petits outils, le monde (désert + pont entier + vanne au loin),
// la place de l'acheteur sur le pont.

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** secondes → images */
export const im = (s: number) => Math.round(s * 30);

/** L'acheteur : sur le trottoir sud, au-dessus de l'arche centrale, 0,3 derrière la face intérieure du parapet ; il regarde le sud (+Z). */
export const ACHETEUR: V3 = [0.6, 6, 1.8];
export const GRAINE_ACHETEUR = 'mac';

/** sable rouge du désert (les blocs qui sautent) */
export const SABLE_ROUGE = ['#c96a3e', '#b85a32', '#d98250', '#a84e2c', '#e09a62'];

// cailloux et touffes sèches au premier plan de la vue sous l'arche (S08) : le bas du cadre n'est pas un aplat de sable
let geoArche: THREE.BufferGeometry | null = null;
function premierPlanArche(): THREE.BufferGeometry {
  if (geoArche) return geoArche;
  const t = new Tampon();
  caillou(t, 1.5, 0, 8.7, 23, 1.1);
  caillou(t, 4.2, 0, 8.0, 27, 0.8);
  buisson(t, 3.1, 0, 8.4, 29, 0.9);
  caillou(t, 2.4, 0, 7.2, 31, 0.6);
  buisson(t, 0.6, 0, 7.4, 35, 0.7);
  geoArche = t.geometrie();
  return geoArche;
}

export type PropsMonde = {
  f: number;
  creuse?: number;
  eau?: number;
  /** avancée de la traversée du lézard, ou false */
  lezard?: number | false;
  lezardEch?: number;
  /** ouverture de la vanne, 0 → 1 */
  vanne?: number;
  /** blocs numérotés restés sur le sable (premier plan de S08) */
  restes?: boolean;
};

/** Le désert, le vrai pont entier, la vanne au bout du canal. */
export const Monde: React.FC<PropsMonde> = ({ f, creuse = 0, eau = 0, lezard = false, lezardEch, vanne = 0, restes = false }) => (
  <>
    <Arizona creuse={creuse} eau={eau} f={f} lezard={lezard} lezardEch={lezardEch} />
    <Pont progres={1} maree={0.2} />
    <Vanne position={RA.vanne} largeur={30} ouverture={vanne} f={f} jets={vanne > 0 && vanne < 1 ? 1 : 0} />
    {restes ? (
      <>
        <mesh geometry={premierPlanArche()} material={matiereArizona()} castShadow receiveShadow />
        <PileBlocs position={[-20.6, 0, 16.4]} colonnes={2} rangs={1} etages={2} premier={4200} inegal={0.8} lacet={24} graine={3} />
        <PileBlocs position={[-17.2, 0, 13.2]} colonnes={1} rangs={1} etages={1} premier={4203} lacet={-18} graine={5} />
      </>
    ) : null}
  </>
);
