import React, { useMemo } from 'react';
import * as THREE from 'three';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { CoupeSol, LOOK_CREPUSCULE_SOUSSOL, REPERES_SOUSSOL } from '../../decors/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { clamp01, lerp, rampe, vivante } from './commun';

// S12 — L12 « Et le chantier n'est pas fini : sous nos pieds, les termites creusent toujours. »
// Le bloc-diagramme au crépuscule (la plus belle image des briques, gardée telle quelle) : surface calme et bleutée,
// dessous les galeries s'allongent encore (reseau 0,8 → 1), les boulettes lumineuses circulent. Une boulette « héros »,
// plus grosse, remonte dans la butte du milieu et sort à son sommet sur « creusent » (petit rebond, lueur chaude).

const S = SHOTS.S12;
const R = REPERES_SOUSSOL;
export const S12_CREUSENT = motDe('L12', 'creusent');
/** la boulette héros : montée de 26 images, sortie au sommet sur « creusent » */
const MONTEE = 26;
const Z = R.coupe.zFace + 0.16;
const SOMMET = R.coupe.sommetButte(1);
export const camS12 = (f: number): Cam => vivante(R.cameras.s12(rampe(f, S.from, S.to + 20)), f, 0.05);

const BouletteHeros: React.FC<{ f: number }> = ({ f }) => {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ffd88e', emissive: '#ff9a3c', emissiveIntensity: 1.8, roughness: 0.6 }), []);
  const geo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const t = (f - (S12_CREUSENT - MONTEE)) / MONTEE; // 0 → 1 pendant la montée
  if (t < 0) return null;
  let p: V3;
  let ecrase = 0;
  if (t < 1) {
    // remonte le cœur de la butte, du pied (y −0,6) au sommet, en ondulant un peu (une galerie qui monte)
    const k = t * t * (3 - 2 * t) * 0.35 + t * 0.65;
    p = [SOMMET[0] + 0.25 * Math.sin(k * 5.5), lerp(-0.6, SOMMET[1] - 0.12, k), Z];
  } else {
    // sortie : petit bond au-dessus du sommet, se pose, s'écrase, reste
    const l = f - S12_CREUSENT;
    const saut = l < 9 ? Math.sin((l / 9) * Math.PI) * 0.42 : l < 15 ? Math.sin(((l - 9) / 6) * Math.PI) * 0.08 : 0;
    ecrase = l >= 9 && l < 13 ? 0.3 * (1 - Math.abs(l - 11) / 2) : 0;
    p = [SOMMET[0] + 0.2 * clamp01(l / 9), SOMMET[1] + 0.14 + saut, SOMMET[2] + 0.1];
  }
  const s = 0.3;
  const lueur = t < 1 ? 1 : 1 - 0.55 * rampe(f, S12_CREUSENT + 14, S12_CREUSENT + 40);
  return (
    <>
      <mesh geometry={geo} material={mat} position={p} scale={[s * (1 + ecrase), s * (1 - ecrase), s * (1 + ecrase)]} />
      <pointLight position={[p[0], p[1] + 0.3, p[2] + 0.6]} color="#ffad5a" intensity={6 * lueur} distance={4} decay={1.6} />
    </>
  );
};

export const PlanS12: React.FC<{ f: number }> = ({ f }) => {
  const u = rampe(f, S.from, S.to);
  const [r0, r1] = R.reglages.s12.reseau;
  return (
    <AbsoluteFill style={{ background: '#1d1a2e' }}>
      <Stage width={W} height={H} cam={camS12(f)} look={LOOK_CREPUSCULE_SOUSSOL} frame={f} {...R.ombres.coupe}>
        <CoupeSol f={f} reseau={lerp(r0, r1, u)} flux={R.reglages.s12.flux} look="crepuscule" />
        <BouletteHeros f={f} />
      </Stage>
    </AbsoluteFill>
  );
};
