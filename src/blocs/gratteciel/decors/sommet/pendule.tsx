import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { dxFlexion, EtatDeformation } from '../deformation';
import { PENDULE } from './cotes';
import { Barre, Bx, GEO, clamp01, hh, lisse } from './paves';

// Le pendule amortisseur (« boule de 660 tonnes ») de l'atrium 86-92, modélisé AU REPOS (Sommet.tsx l'enveloppe dans SuitTour).
// Sphère en blocs d'acier doré-bronze faite de plaques empilées (comme celle de Taipei 101), 8 câbles, cadre, 8 vérins rouges.

const { centre: C, rayon: R, bloc: S } = PENDULE;

type Cube = { p: V3; c: THREE.Color };

/** Coquille de la sphère en blocs de 0,5 m (faces jamais dans le plan z = 0 : centre à z = −1, demi-bloc 0,25). */
function cubesSphere(): Cube[] {
  const out: Cube[] = [];
  const n = Math.round(R / S); // 5 (11 blocs de diamètre)
  const dedans = (i: number, j: number, k: number) => Math.hypot(i, j, k) * S <= R - 0.12;
  const or = ['#b98a34', '#c7963c', '#a97b2c', '#cf9f45', '#b3842f'];
  for (let j = -n; j <= n; j++)
    for (let i = -n; i <= n; i++)
      for (let k = -n; k <= n; k++) {
        if (!dedans(i, j, k)) continue;
        if (dedans(i + 1, j, k) && dedans(i - 1, j, k) && dedans(i, j + 1, k) && dedans(i, j - 1, k) && dedans(i, j, k + 1) && dedans(i, j, k - 1)) continue;
        // plaques empilées : un joint sombre toutes les 2 couches, une bande plus claire à l'équateur
        const joint = ((j + 100) % 2 === 1);
        let col = or[Math.floor(hh(i * 31 + k * 7, j) * or.length)];
        if (joint) col = '#7c5822';
        if (j === 0) col = '#d6aa52';
        out.push({ p: [i * S, j * S, k * S], c: new THREE.Color(col) });
      }
  return out;
}

const Sphere: React.FC<{ rot: number }> = ({ rot }) => {
  const mesh = useMemo(() => {
    const cubes = cubesSphere();
    const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 0.55, roughness: 0.38, envMapIntensity: 0.8 });
    const m = new THREE.InstancedMesh(GEO, mat, cubes.length);
    const o = new THREE.Object3D();
    cubes.forEach((c, i) => {
      o.position.set(...c.p);
      o.scale.setScalar(S * 0.985);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, c.c);
    });
    m.castShadow = true;
    m.frustumCulled = false;
    m.receiveShadow = true;
    return m;
  }, []);
  return <primitive object={mesh} rotation={[0, 0, rot]} />;
};

/** Points d'accroche des câbles (en haut de la sphère) et des vérins (en bas), angle k·45° + 22,5°. */
const ANGLES = Array.from({ length: 8 }, (_, k) => ((k * 45 + 22.5) * Math.PI) / 180);

export type PenduleProps = {
  f: number;
  deformation: EtatDeformation;
  /** 0…1 : le cadre se pose, la sphère descend dans l'atrium (rebond), les vérins se fixent (clac vers 0,9) */
  pose?: number;
  /** 0…1 : la sphère part à CONTRE-TEMPS de la tour (sens opposé à dxFlexion au sommet) */
  amortit?: number;
};

/** Décalage de la sphère PAR RAPPORT À LA TOUR (m, le long de x) : opposé au déplacement du sommet. */
export function decalagePendule(e: EtatDeformation, amortit: number): number {
  const d = -amortit * 1.35 * dxFlexion(PENDULE.centre[1], e);
  const M = PENDULE.debattement;
  return M * Math.tanh(d / M);
}

export const PenduleRepos: React.FC<PenduleProps> = ({ f, deformation, pose = 1, amortit = 0 }) => {
  if (pose <= 0) return null;
  const cadre = lisse(0, 0.12, pose);
  // descente : du haut de l'atrium (centre + 8,5 m) jusqu'au repos, petit rebond au contact des câbles
  const t = clamp01((pose - 0.1) / 0.55);
  const chute = t < 1 ? 8.5 * (1 - t) * (1 - t) : 0;
  const rebond = t >= 1 ? 0 : -0.45 * Math.sin(Math.PI * lisse(0.75, 1, t));
  const fixe = lisse(0.65, 0.9, pose);
  const clac = pose > 0.88 && pose < 0.98 ? 0.06 * Math.sin(((pose - 0.88) / 0.1) * Math.PI) : 0;
  const dx = decalagePendule(deformation, amortit);
  const L = PENDULE.cadreY - C[1];
  const montee = L - Math.sqrt(Math.max(0, L * L - dx * dx));
  const cx = C[0] + dx;
  const cy = C[1] + chute + rebond + montee - clac;
  const cz = C[2];
  const rot = Math.atan2(dx, L) * 0.6;
  const yA = PENDULE.cadreY - 0.75;
  const Y0 = PENDULE.cadreY;
  const k = cadre;
  const acier = '#55606b';
  const acierF = '#454e57';
  void f;
  return (
    <group>
      {/* cadre sous la dalle de l'étage 92 (dessus à 367,97) : deux poutres maîtresses + traverses */}
      <group position={[0, Y0, C[2]]} scale={[k, k, k]}>
        <Bx a={[-5.6, -0.75, -4.6]} b={[5.6, -0.03, -3.9]} c={acier} metal={0.4} rug={0.5} />
        <Bx a={[-5.6, -0.75, 3.9]} b={[5.6, -0.03, 4.6]} c={acier} metal={0.4} rug={0.5} />
        <Bx a={[-4.6, -0.72, -5.4]} b={[-3.9, -0.06, 5.4]} c={acierF} metal={0.4} rug={0.5} />
        <Bx a={[3.9, -0.72, -5.4]} b={[4.6, -0.06, 5.4]} c={acierF} metal={0.4} rug={0.5} />
        <Bx a={[-4.0, -0.68, -0.32]} b={[4.0, -0.1, 0.32]} c={acierF} metal={0.4} rug={0.5} />
        {/* goussets d'ancrage des câbles */}
        {ANGLES.map((a, i) => (
          <Bx key={i} a={[Math.cos(a) * 3.6 - 0.28, -0.98, Math.sin(a) * 3.6 - 0.28]} b={[Math.cos(a) * 3.6 + 0.28, -0.7, Math.sin(a) * 3.6 + 0.28]} c="#3a4148" metal={0.5} rug={0.45} />
        ))}
      </group>
      {cadre >= 1 ? (
        <>
          {/* 8 câbles : du cadre au haut de la sphère */}
          {ANGLES.map((a, i) => {
            const haut: V3 = [Math.cos(a) * PENDULE.rayonAncrage, yA - 0.2, C[2] + Math.sin(a) * PENDULE.rayonAncrage];
            const r = 1.55;
            const bas: V3 = [cx + Math.cos(a) * r, cy + 2.25, cz + Math.sin(a) * r];
            return <Barre key={i} de={haut} a={bas} e={0.13} c="#3a4048" metal={0.6} rug={0.35} />;
          })}
          {/* sphère */}
          <group position={[cx, cy, cz]}>
            <Sphere rot={rot} />
            {/* calotte d'accroche des câbles */}
            <Bx a={[-1.62, 2.45, -1.62]} b={[1.62, 2.9, 1.62]} c="#6a5228" metal={0.5} rug={0.4} />
            {/* anneau d'accroche des vérins, sous la sphère */}
            <Bx a={[-2.0, -2.0, -2.0]} b={[2.0, -1.55, 2.0]} c="#5a4420" metal={0.5} rug={0.45} />
          </group>
          {/* berceau des vérins : semelle sur le dessus du noyau (y = 344) + 8 vérins rouges */}
          {fixe > 0
            ? ANGLES.map((a, i) => {
                const pied: V3 = [Math.cos(a) * PENDULE.rayonVerins, PENDULE.verinsY + 0.35, C[2] + Math.sin(a) * PENDULE.rayonVerins];
                const att: V3 = [cx + Math.cos(a) * 2.05, cy - 1.78, cz + Math.sin(a) * 2.05];
                const dir = [att[0] - pied[0], att[1] - pied[1], att[2] - pied[2]];
                const Ld = Math.hypot(dir[0], dir[1], dir[2]);
                const corps = Math.min(Ld * 0.55, 2.3);
                const finCorps: V3 = [pied[0] + (dir[0] / Ld) * corps, pied[1] + (dir[1] / Ld) * corps, pied[2] + (dir[2] / Ld) * corps];
                // la tige sort pendant `fixe`
                const tige: V3 = [finCorps[0] + (att[0] - finCorps[0]) * fixe, finCorps[1] + (att[1] - finCorps[1]) * fixe, finCorps[2] + (att[2] - finCorps[2]) * fixe];
                return (
                  <group key={i}>
                    <Bx a={[pied[0] - 0.45, PENDULE.verinsY - 0.28, pied[2] - 0.45]} b={[pied[0] + 0.45, PENDULE.verinsY + 0.3, pied[2] + 0.45]} c="#4a5058" metal={0.3} rug={0.6} />
                    <Barre de={pied} a={finCorps} e={0.42} c="#9a3324" metal={0.25} rug={0.45} />
                    <Barre de={finCorps} a={tige} e={0.18} c="#8f969c" metal={0.7} rug={0.3} />
                  </group>
                );
              })
            : null}
        </>
      ) : null}
      {/* lumière chaude sur la boule (sinon elle tombe dans l'ombre du cadre et des dalles) */}
      <pointLight position={[cx + 0.5, cy + 1.5, cz + 7]} color="#ffd9a0" intensity={18 * cadre} distance={16} decay={1.6} />
      <pointLight position={[cx - 4, cy - 2.5, cz + 4]} color="#ffc27a" intensity={7 * cadre} distance={10} decay={1.6} />
    </group>
  );
};
