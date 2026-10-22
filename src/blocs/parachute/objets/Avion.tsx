import React from 'react';
import * as THREE from 'three';
import { Box, Joint } from '../../kit/rig';
import type { V3 } from '../../kit/camera';
import { matiereUnie } from '../../pyramide/objets';
import { clamp, lerp, plus, tourne } from './outils';

// Petit bimoteur à hélices des années 1940 (silhouette de Beechcraft 18 : aile basse, deux moteurs en étoile,
// double dérive), en tôle d'aluminium avec des touches rouge brique. Pensé pour être vu DE DESSOUS et DE LOIN :
// la double dérive, les deux gros capots et les saumons d'aile rouges le rendent lisible en silhouette.
// Origine : centre du fuselage, au droit de l'aile. Le nez regarde +Z à cap 0. 1 unité ≈ 1 m (envergure 12,6).

const ALU = '#c5cad0', ALU_CLAIR = '#d6dade', ALU_SOMBRE = '#a4abb3', LIGNE = '#8b929b';
const ROUGE = '#b8442e', ROUGE_SOMBRE = '#8f3423', VITRE = '#2c3a48', NOIR = '#23262b', PALE = '#3b3d42';

/** Repères dans le repère de l'avion (à convertir avec `pointAvion`). */
export const REPERES_AVION = {
  /** centre de la trappe ventrale, sous le fuselage : c'est de là que sortent les caisses */
  trappe: [0, -0.85, -1.7] as V3,
  /** moyeux des deux hélices */
  heliceGauche: [-2.05, -0.2, 2.72] as V3,
  heliceDroite: [2.05, -0.2, 2.72] as V3,
  nez: [0, 0, 3.75] as V3,
  queue: [0, 0.3, -4.6] as V3,
  envergure: 12.6,
  longueur: 8.35,
};

export type PropsAvion = {
  /** centre du fuselage */
  position?: V3;
  /** cap en degrés (0 = le nez vers +Z, 90 = vers +X) */
  cap?: number;
  /** tangage (positif = nez en l'air) et roulis (positif = l'aile du côté +X monte), en degrés */
  tangage?: number;
  roulis?: number;
  /** image courante : les hélices tournent, les moteurs vibrent */
  f?: number;
  /** degrés de rotation des hélices par image (défaut 47) */
  vitesseHelices?: number;
  /** trappe ventrale : 0 = fermée, 1 = grande ouverte */
  trappe?: number;
  echelle?: number;
  ombre?: boolean;
};

const disque = new THREE.CylinderGeometry(1.22, 1.22, 0.02, 16);
const Helice: React.FC<{ at: V3; angle: number }> = ({ at, angle }) => (
  <Joint at={at} rot={[0, 0, angle]}>
    <Box size={[0.26, 0.26, 0.34]} at={[0, 0, -0.05]} color={ROUGE} />
    <Box size={[0.2, 2.5, 0.07]} color={PALE} />
    <Box size={[0.2, 0.3, 0.075]} at={[0, 1.12, 0]} color="#e2b93b" />
    <Box size={[0.2, 0.3, 0.075]} at={[0, -1.12, 0]} color="#e2b93b" />
    {/* disque de flou : l'hélice tourne trop vite pour qu'on voie les pales */}
    <mesh geometry={disque} material={matiereUnie('#dfe3e8', 0, 0.2)} rotation={[Math.PI / 2, 0, 0]} renderOrder={3} />
  </Joint>
);

const Moteur: React.FC<{ sx: 1 | -1; f: number; vitesse: number }> = ({ sx, f, vitesse }) => {
  // vibration du moteur en étoile : un tremblement d'un pixel, déphasé d'un moteur à l'autre
  const v = 0.012 * Math.sin(f * 2.9 + sx), w = 0.01 * Math.sin(f * 3.7 + sx * 2);
  return (
    <Joint at={[sx * 2.05 + v, -0.2 + w, 0]}>
      <Box size={[0.78, 0.62, 2.0]} at={[0, -0.12, 0.35]} color={ALU_SOMBRE} />
      <Box size={[1.0, 1.0, 1.15]} at={[0, 0, 1.95]} color={ALU} />
      <Box size={[1.06, 1.06, 0.2]} at={[0, 0, 2.5]} color={ROUGE} />
      <Box size={[0.7, 0.7, 0.06]} at={[0, 0, 2.6]} color={NOIR} />
      {/* pot d'échappement */}
      <Box size={[0.12, 0.12, 0.5]} at={[sx * -0.5, -0.3, 1.2]} color={NOIR} />
      <Helice at={[0, 0, 2.72]} angle={f * vitesse * sx + (sx > 0 ? 0 : 40)} />
    </Joint>
  );
};

export const Avion: React.FC<PropsAvion> = ({ position = [0, 0, 0], cap = 0, tangage = 0, roulis = 0, f = 0, vitesseHelices = 47, trappe = 0, echelle = 1 }) => {
  const t = clamp(trappe);
  return (
    <Joint at={position} rot={[-tangage, cap, roulis]} scale={echelle}>
      {/* fuselage : nez, cabine, arrière qui s'affine et remonte */}
      <Box size={[0.7, 0.7, 0.5]} at={[0, -0.12, 3.5]} color={ROUGE} />
      <Box size={[1.0, 1.0, 0.7]} at={[0, -0.05, 2.95]} color={ALU_CLAIR} />
      <Box size={[1.3, 1.4, 3.8]} at={[0, 0, 0.7]} color={ALU} />
      <Box size={[1.16, 1.2, 1.5]} at={[0, 0.06, -1.95]} color={ALU} />
      <Box size={[0.9, 0.95, 1.2]} at={[0, 0.16, -3.2]} color={ALU_CLAIR} />
      <Box size={[0.6, 0.62, 0.9]} at={[0, 0.27, -4.15]} color={ALU} />
      {/* filet rouge le long du fuselage, lignes de tôle */}
      {[1, -1].map((sx) => (
        <React.Fragment key={sx}>
          <Box size={[0.03, 0.16, 5.2]} at={[sx * 0.655, 0.12, 0.0]} color={ROUGE} />
          <Box size={[0.03, 0.14, 1.5]} at={[sx * 0.585, 0.16, -1.95]} color={ROUGE} />
          {[1.6, 0.3, -1.0].map((z) => (
            <Box key={z} size={[0.02, 1.4, 0.04]} at={[sx * 0.656, 0, z]} color={LIGNE} />
          ))}
          {/* hublots de cabine */}
          {[1.25, 0.55, -0.15, -0.85].map((z) => (
            <Box key={z} size={[0.03, 0.3, 0.38]} at={[sx * 0.66, 0.38, z]} color={VITRE} />
          ))}
        </React.Fragment>
      ))}
      {/* pare-brise et toit du poste */}
      <Box size={[1.12, 0.36, 0.5]} at={[0, 0.42, 2.42]} color={VITRE} />
      <Box size={[0.08, 0.38, 0.52]} at={[0, 0.42, 2.42]} color={ALU} />
      {/* dessous : lignes de tôle (c'est la face qu'on voit) */}
      {[2.0, 0.9, -0.4].map((z) => (
        <Box key={z} size={[1.3, 0.02, 0.04]} at={[0, -0.705, z]} color={LIGNE} />
      ))}

      {/* aile basse en trois tronçons, léger dièdre, saumons rouges */}
      <Box size={[2.2, 0.24, 2.3]} at={[0, -0.52, 0.35]} color={ALU_SOMBRE} />
      {([1, -1] as const).map((sx) => (
        <Joint key={sx} at={[sx * 0.9, -0.5, 0]} rot={[0, 0, sx * 4.5]}>
          <Box size={[2.5, 0.24, 2.1]} at={[sx * 1.25, 0, 0.4]} color={ALU} />
          <Box size={[2.2, 0.18, 1.6]} at={[sx * 3.55, 0.01, 0.33]} color={ALU_CLAIR} />
          <Box size={[0.75, 0.14, 1.1]} at={[sx * 5.0, 0.02, 0.28]} color={ROUGE} />
          {/* volets et ailerons : un liseré plus sombre au bord de fuite */}
          <Box size={[4.4, 0.03, 0.06]} at={[sx * 2.5, -0.125, -0.45]} color={LIGNE} />
          <Box size={[0.04, 0.03, 1.9]} at={[sx * 2.5, -0.125, 0.4]} color={LIGNE} />
          {/* bande rouge sous l'aile, lisible de dessous */}
          <Box size={[0.5, 0.03, 1.55]} at={[sx * 3.7, -0.1, 0.33]} color={ROUGE_SOMBRE} />
        </Joint>
      ))}
      <Moteur sx={-1} f={f} vitesse={vitesseHelices} />
      <Moteur sx={1} f={f} vitesse={vitesseHelices} />

      {/* empennage : plan fixe et DOUBLE dérive */}
      <Box size={[4.3, 0.14, 1.0]} at={[0, 0.5, -4.15]} color={ALU} />
      {[1, -1].map((sx) => (
        <React.Fragment key={sx}>
          <Box size={[0.14, 1.25, 1.0]} at={[sx * 2.15, 0.62, -4.2]} color={ALU_CLAIR} />
          <Box size={[0.15, 0.36, 0.8]} at={[sx * 2.15, 1.3, -4.25]} color={ROUGE} />
        </React.Fragment>
      ))}
      {/* roulette de queue */}
      <Box size={[0.12, 0.3, 0.2]} at={[0, -0.15, -3.9]} color={NOIR} />

      {/* trappe ventrale : un trou sombre sous l'arrière de la cabine, un panneau qui bascule vers le bas */}
      <Box size={[0.86, 0.02, 1.16]} at={[0, -0.705 - 0.004 * t, -1.7]} color={t > 0.02 ? NOIR : LIGNE} />
      <Joint at={[-0.43, -0.71, -1.7]} rot={[0, 0, -t * 82]}>
        <Box size={[0.86, 0.05, 1.16]} at={[0.43, -0.03, 0]} color={ALU_SOMBRE} />
        <Box size={[0.7, 0.02, 0.9]} at={[0.43, -0.06, 0]} color={ALU} />
      </Joint>
    </Joint>
  );
};

/** Point du repère de l'avion → point du monde. */
export function pointAvion(local: V3, p: Pick<PropsAvion, 'position' | 'cap' | 'tangage' | 'roulis' | 'echelle'>): V3 {
  const e = p.echelle ?? 1;
  return plus(p.position ?? [0, 0, 0], tourne([local[0] * e, local[1] * e, local[2] * e], [-(p.tangage ?? 0), p.cap ?? 0, p.roulis ?? 0]));
}

export type OptionsPassage = {
  /** points de passage (centre du fuselage) à `debut` et à `fin` */
  de: V3;
  a: V3;
  debut: number;
  fin: number;
  /** images où la trappe est ouverte : [ouverture, fermeture] (défaut : fermée) */
  trappe?: [number, number];
  echelle?: number;
  graine?: number;
};
/**
 * Passage de l'avion en ligne droite : position, cap, léger roulis et tangage qui vivent, trappe.
 * À passer tel quel : <Avion {...passageAvion(f, o)} />. `pointAvion(REPERES_AVION.trappe, passageAvion(f, o))`
 * donne le point de largage d'une caisse à l'image f.
 */
export function passageAvion(f: number, o: OptionsPassage): Required<Pick<PropsAvion, 'position' | 'cap' | 'tangage' | 'roulis' | 'f' | 'trappe' | 'echelle'>> {
  const u = (f - o.debut) / Math.max(1, o.fin - o.debut); // non borné : il continue sa route avant et après
  const g = (o.graine ?? 0) * 1.7;
  const dx = o.a[0] - o.de[0], dy = o.a[1] - o.de[1], dz = o.a[2] - o.de[2];
  const cap = (Math.atan2(dx, dz) * 180) / Math.PI;
  const pente = (Math.atan2(dy, Math.hypot(dx, dz)) * 180) / Math.PI;
  const houle = 0.22 * Math.sin(f * 0.085 + g) + 0.1 * Math.sin(f * 0.21 + g * 2);
  const tr = o.trappe ? clamp((f - o.trappe[0]) / 8) * (1 - clamp((f - o.trappe[1]) / 10)) : 0;
  return {
    position: [lerp(o.de[0], o.a[0], u), lerp(o.de[1], o.a[1], u) + houle, lerp(o.de[2], o.a[2], u)],
    cap,
    tangage: pente + 1.6 * Math.cos(f * 0.085 + g),
    roulis: 3.2 * Math.sin(f * 0.06 + g) + 1.2 * Math.sin(f * 0.17 + g * 3),
    f,
    // la trappe s'ouvre avec un petit rebond
    trappe: tr >= 1 && o.trappe ? 1 - 0.12 * Math.exp(-(f - o.trappe[0] - 8) / 5) * Math.abs(Math.sin((f - o.trappe[0] - 8) * 0.6)) : tr,
    echelle: o.echelle ?? 1,
  };
}
