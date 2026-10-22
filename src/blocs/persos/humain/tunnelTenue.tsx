import React from 'react';
import * as THREE from 'three';
import { Box, Joint } from '../../kit/rig';
import type { V3 } from '../../kit/camera';
import { G } from './poses';
import type { Pose } from './poses';
import { coqueTex, grainVoyageur, VOYAGEUR } from './tunnelTextures';

// Pièces en relief du 'voyageur' (vidéo 6) : casque blanc à bande rouge, grosses lunettes d'aviateur (baissées sur les
// yeux, relevées sur le casque, ou décollées en apesanteur), col et sangles qui battent au vent, sac à dos, montre.

const T = G.tete;
const [TW, TH, TD] = G.torse;

/** Ce que les gestes du tunnel ajoutent à la pose (lu par <Humain>). */
export type ExtraTunnel = {
  /** lunettes : 0 = relevées sur le casque … 1 = baissées sur les yeux (absent : 1) */
  visiere?: number;
  /** angles (degrés) des deux pans du col et des deux sangles, soulevés par le vent */
  col?: [number, number];
  sangles?: [number, number];
  /** vidéo 16 : sac porté par défaut avec ce geste (la prop `sac` de <Humain> l'emporte) */
  sac?: boolean;
};
export type PoseTunnel = Pose & { tunnel?: ExtraTunnel };

/** Dimensions utiles (blocs). */
export const CASQUE_VOYAGEUR = { largeur: 0.78, hauteur: 0.28 };
export const LUNETTES_AVIATEUR = { largeur: 0.6, hauteur: 0.25 };

let verre: THREE.MeshStandardMaterial | null = null;
const matVerre = () => (verre ??= new THREE.MeshStandardMaterial({ color: '#bfe6ff', transparent: true, opacity: 0.24, roughness: 0.05, metalness: 0.2, depthWrite: false }));

/** Casque blanc à bande rouge. Origine : le centre de la tête ; +Z = l'avant. Il laisse tout le visage dégagé. */
export const CasqueVoyageur: React.FC = () => {
  const blanc = grainVoyageur('casque', VOYAGEUR.casque);
  const coque = coqueTex(5);
  const bande = grainVoyageur('bande', VOYAGEUR.casqueBande);
  const ombre = grainVoyageur('casqueOmbre', [VOYAGEUR.casqueOmbre]);
  return (
    <>
      <Box size={[0.73, 0.2, 0.74]} at={[0, 0.3, -0.012]} skin={{ py: blanc, ny: ombre, px: coque, nx: coque, pz: coque, nz: coque }} />
      <Box size={[0.58, 0.075, 0.6]} at={[0, 0.432, -0.012]} skin={blanc} />
      {/* la bande, d'avant en arrière */}
      <Box size={[0.15, 0.205, 0.755]} at={[0, 0.3, -0.012]} skin={bande} />
      <Box size={[0.15, 0.08, 0.615]} at={[0, 0.433, -0.012]} skin={bande} />
      {/* couvre-oreilles et nuque */}
      {[1, -1].map((sx) => (
        <React.Fragment key={sx}>
          <Box size={[0.045, 0.32, 0.4]} at={[sx * 0.3425, 0.05, -0.11]} skin={blanc} />
          <Box size={[0.02, 0.15, 0.15]} at={[sx * 0.372, 0.02, -0.08]} color={VOYAGEUR.grisClair} />
        </React.Fragment>
      ))}
      <Box size={[0.73, 0.32, 0.045]} at={[0, 0.05, -0.3425]} skin={blanc} />
    </>
  );
};

/** Un verre et sa monture. */
const Verre: React.FC<{ sx: number }> = ({ sx }) => {
  const m = grainVoyageur('monture', VOYAGEUR.monture, 4, 4);
  const x = sx * 0.15;
  return (
    <>
      <Box size={[0.29, 0.04, 0.06]} at={[x, 0.105, 0]} skin={m} />
      <Box size={[0.29, 0.04, 0.06]} at={[x, -0.105, 0]} skin={m} />
      <Box size={[0.04, 0.17, 0.06]} at={[x + 0.125, 0, 0]} skin={m} />
      <Box size={[0.04, 0.17, 0.06]} at={[x - 0.125, 0, 0]} skin={m} />
      <Box size={[0.29, 0.012, 0.012]} at={[x, 0.131, 0.02]} color={VOYAGEUR.laiton} />
      <mesh material={matVerre()} position={[x, 0, 0.012]} renderOrder={2}>
        <planeGeometry args={[0.21, 0.17]} />
      </mesh>
      <Box size={[0.05, 0.022, 0.004]} at={[x - 0.045, 0.05, 0.016]} color="#ffffff" />
      <Box size={[0.022, 0.022, 0.004]} at={[x - 0.075, 0.025, 0.016]} color="#ffffff" />
    </>
  );
};
/** Les lunettes seules (lunettes qui dérivent, posées…). Origine : entre les deux verres, +Z = l'avant. */
export const LunettesAviateur: React.FC<{ at?: V3; rot?: V3; taille?: number; sangle?: boolean }> = ({ at = [0, 0, 0], rot = [0, 0, 0], taille = 1, sangle = false }) => (
  <Joint at={at} rot={rot} scale={taille}>
    <Verre sx={1} />
    <Verre sx={-1} />
    <Box size={[0.05, 0.05, 0.05]} at={[0, 0.02, 0]} color={VOYAGEUR.laiton} />
    {sangle ? null : [1, -1].map((sx) => <Box key={sx} size={[0.03, 0.06, 0.14]} at={[sx * 0.3, 0, -0.07]} color={VOYAGEUR.monture[0]} />)}
  </Joint>
);

/** Casque et lunettes sur la tête (repère du centre de la tête). `visiere` : 0 = relevées … 1 = baissées. */
export const TeteVoyageur: React.FC<{ p: Pose; casque: boolean; lunettes: boolean; visiere: number }> = ({ p, casque, lunettes, visiere }) => {
  const c = p.chapeau, l = p.lunettes;
  const v = Math.max(0, Math.min(1, visiere));
  const decolle = Math.abs(l.dz) + Math.abs(l.dy) > 0.06;
  return (
    <>
      {casque ? (
        <Joint at={[0, c.dy, 0]} rot={[c.rx, c.ry ?? 0, c.rz]}>
          <CasqueVoyageur />
        </Joint>
      ) : null}
      {lunettes ? (
        <>
          <LunettesAviateur at={[0, 0.33 - 0.285 * v + l.dy, T / 2 + 0.075 - 0.035 * v + l.dz]} rot={[-16 * (1 - v) + l.rx, 0, l.rz]} sangle={!decolle} />
          {/* la sangle fait le tour du casque, à la hauteur des lunettes (elle ne bascule pas avec elles) */}
          {decolle ? null : (
            <Joint at={[0, 0.33 - 0.285 * v, 0]}>
              {[1, -1].map((sx) => (
                <Box key={sx} size={[0.025, 0.065, 0.74]} at={[sx * 0.378, 0, -0.01]} color={VOYAGEUR.monture[0]} />
              ))}
              <Box size={[0.78, 0.065, 0.025]} at={[0, 0, -0.378]} color={VOYAGEUR.monture[0]} />
            </Joint>
          )}
        </>
      ) : null}
    </>
  );
};

/** Sur le buste (repère du buste : origine aux hanches) : col à deux pans, sangles de ceinture, sac à dos facultatif. */
export const HabitsBusteVoyageur: React.FC<{ p: Pose; sac: boolean }> = ({ p, sac }) => {
  const ex = (p as PoseTunnel).tunnel;
  const col = ex?.col ?? [0, 0], sg = ex?.sangles ?? [0, 0];
  const clair = grainVoyageur('col', [VOYAGEUR.clair, VOYAGEUR.orange[2]]);
  const gris = grainVoyageur('sangle', VOYAGEUR.gris);
  void gris;
  const tsac = grainVoyageur('sac', VOYAGEUR.sac);
  return (
    <>
      {[1, -1].map((sx, i) => (
        <Joint key={sx} at={[sx * 0.14, TH - 0.02, TD / 2 + 0.012]} rot={[-col[i], 0, sx * (8 + col[i] * 0.25)]}>
          <Box size={[0.17, 0.11, 0.028]} at={[0, -0.055, 0]} skin={clair} />
        </Joint>
      ))}
      {[1, -1].map((sx, i) => (
        <Joint key={`s${sx}`} at={[sx * (TW / 2 + 0.012), 0.1, -0.05]} rot={[sg[i] * 0.4, 0, sx * (6 + sg[i])]}>
          <Box size={[0.03, 0.17, 0.13]} at={[0, -0.085, 0]} skin={clair} />
        </Joint>
      ))}
      {sac ? (
        <>
          <Joint at={[0, TH - 0.04, -TD / 2]} rot={[p.sac, 0, 0]}>
            <Box size={[0.44, 0.48, 0.21]} at={[0, -0.26, -0.105]} skin={tsac} />
            <Box size={[0.46, 0.14, 0.23]} at={[0, -0.07, -0.105]} color={VOYAGEUR.sacClair} />
            <Box size={[0.2, 0.16, 0.04]} at={[0, -0.34, -0.225]} color={VOYAGEUR.sacClair} />
            <Box size={[0.08, 0.04, 0.02]} at={[0, -0.14, -0.225]} color={VOYAGEUR.laiton} />
          </Joint>
          {[1, -1].map((sx) => (
            <Box key={`b${sx}`} size={[0.07, 0.46, 0.02]} at={[sx * 0.2, 0.39, TD / 2 + 0.011]} skin={gris} />
          ))}
        </>
      ) : null}
    </>
  );
};

/** Montre au poignet (repère de l'avant-bras : origine au coude, la main est à −0,25). */
export const MontreVoyageur: React.FC = () => (
  <>
    <Box size={[0.2, 0.045, 0.22]} at={[0, -0.165, 0]} color={VOYAGEUR.montre[0]} />
    <Box size={[0.03, 0.09, 0.1]} at={[0.105, -0.165, 0]} color={VOYAGEUR.laiton} />
    <Box size={[0.012, 0.06, 0.07]} at={[0.123, -0.165, 0]} color={VOYAGEUR.montre[1]} />
  </>
);
