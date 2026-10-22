import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Boite, Inst, Instances, geoBoite, h1, mat, texGalets, texGrain } from './outils';

// Route du crawler (chenillard) : deux voies de galets gris-beige (x ∈ [−20, −8] et [8, 20]) séparées par une bande
// d'herbe, qui part de la porte du hangar (z = ROUTE.zDepart) vers +Z ; marais, palmiers, broussailles, lisière lointaine.

export const ROUTE = {
  voies: [[-20, -8], [8, 20]] as [number, number][],
  /** dessus des voies (m) */
  yVoie: 0.35,
  zDepart: -100,
  zFin: 900,
};

const matHerbe = () => mat('routeHerbe', '#6d8a3f', { tex: texGrain('#6d8a3f', 0.12, 21), rugo: 0.95 });
const matHerbeSeche = () => mat('routeHerbeSeche', '#8f9150', { tex: texGrain('#8f9150', 0.12, 22), rugo: 0.95 });
const matGalets = () => mat('routeGalets', '#b2aa98', { tex: texGalets('#b2aa98'), rugo: 0.95 });
const matBordure = () => mat('routeBordure', '#8f887a', { tex: texGrain('#8f887a', 0.1, 23), rugo: 0.95 });
const matEau = () => mat('routeEau', '#4f6f6c', { rugo: 0.12, metal: 0.3 });
const matTronc = () => mat('palmierTronc', '#8a6b4a', { tex: texGrain('#8a6b4a', 0.14, 24, { h: 3, k: 0.7 }), rugo: 0.9 });
const matPalme = () => mat('palmierPalme', '#4f7a34', { tex: texGrain('#4f7a34', 0.14, 25, { v: 4, k: 0.8 }), rugo: 0.85 });
const matBuisson = () => mat('routeBuisson', '#557a36', { tex: texGrain('#557a36', 0.16, 26), rugo: 0.95 });
const matLisiere = () => mat('routeLisiere', '#41603a', { tex: texGrain('#41603a', 0.12, 27), rugo: 0.95 });

const cube = new THREE.BoxGeometry(1, 1, 1);
const cubeUV = geoBoite(1, 1, 1, 1);

/** Positions déterministes des palmiers, buissons et mares (hors de la route |x| < 26 et du hangar). */
function semis() {
  const palmiers: [number, number, number][] = [];
  for (let i = 0; i < 70; i++) {
    const cote = i % 2 ? 1 : -1;
    const x = cote * (30 + h1(i, 1) * 140);
    const z = -40 + h1(i, 2) * 520;
    palmiers.push([x, z, 0.8 + h1(i, 3) * 0.5]);
  }
  const mares: [number, number, number, number][] = [];
  for (let i = 0; i < 26; i++) {
    const cote = i % 2 ? 1 : -1;
    mares.push([cote * (62 + h1(i, 4) * 220), -30 + h1(i, 5) * 600, 12 + h1(i, 6) * 40, 8 + h1(i, 7) * 26]);
  }
  const buissons: [number, number, number][] = [];
  for (let i = 0; i < 260; i++) {
    const cote = i % 2 ? 1 : -1;
    buissons.push([cote * (23 + h1(i, 8) * 200), -40 + h1(i, 9) * 560, 0.6 + h1(i, 10) * 1.4]);
  }
  return { palmiers, mares, buissons };
}

/** Un palmier en blocs (instances) : tronc courbé de 8 tronçons, 8 palmes tombantes qui ondulent. */
function palmier(x: number, z: number, k: number, i: number, f: number, troncs: Inst[], palmes: Inst[]) {
  const pench = (h1(i, 11) - 0.5) * 0.5;
  const dir = h1(i, 12) * Math.PI * 2;
  let px = x, py = 0, pz = z;
  const seg = 1.4 * k;
  for (let s = 0; s < 8; s++) {
    const a = pench * (s / 8);
    troncs.push({ p: [px, py + seg / 2, pz], r: [0, dir, a], s: [0.55 * k * (1 - s * 0.03), seg * 1.02, 0.55 * k * (1 - s * 0.03)], c: s % 2 ? 0.92 : 1.05 });
    px += -Math.sin(a) * seg * Math.cos(dir);
    pz += Math.sin(a) * seg * Math.sin(dir);
    py += Math.cos(a) * seg;
  }
  const vent = Math.sin(f * 0.06 + i) * 0.06;
  for (let p = 0; p < 8; p++) {
    const az = (p / 8) * Math.PI * 2 + h1(i, 13);
    const L = 4.2 * k;
    // palme : boîte longue inclinée vers le bas depuis le sommet
    const chute = 0.35 + h1(i * 8 + p, 14) * 0.4 + vent;
    palmes.push({
      p: [px + Math.cos(az) * L * 0.45, py - Math.sin(chute) * L * 0.4, pz + Math.sin(az) * L * 0.45],
      r: [0, -az, -chute],
      s: [L, 0.18 * k, 0.9 * k],
      c: 0.85 + h1(i * 8 + p, 15) * 0.3,
    });
  }
  palmes.push({ p: [px, py, pz], s: [1.1 * k, 0.9 * k, 1.1 * k], c: 0.8 });
}

export const Chenillard: React.FC<{
  f: number;
  /** false : sans palmiers ni buissons (plus rapide pour les plans serrés) */
  vegetation?: boolean;
}> = ({ f, vegetation = true }) => {
  const s = useMemo(semis, []);
  const troncs: Inst[] = [];
  const palmes: Inst[] = [];
  if (vegetation) s.palmiers.forEach(([x, z, k], i) => palmier(x, z, k, i, f, troncs, palmes));
  const buissons: Inst[] = vegetation ? s.buissons.map(([x, z, h], i) => ({ p: [x, h / 2, z], s: [h * 1.8, h, h * 1.6], r: [0, h1(i, 16) * 3, 0], c: 0.8 + h1(i, 17) * 0.4 })) : [];
  const { zDepart: z0, zFin: z1, yVoie } = ROUTE;
  return (
    <group>
      {/* sol d'herbe rase */}
      <Boite min={[-1500, -2, -1500]} max={[1500, 0, 1500]} m={matHerbe()} t={6} ombre={false} />
      {/* bandes d'herbe sèche le long de la route */}
      <Boite min={[-34, -0.5, z0]} max={[-21.5, 0.08, z1]} m={matHerbeSeche()} t={3} ombre={false} />
      <Boite min={[21.5, -0.5, z0]} max={[34, 0.08, z1]} m={matHerbeSeche()} t={3} ombre={false} />
      {/* voies de galets, bordures, bande d'herbe centrale */}
      {ROUTE.voies.map(([a, b]) => (
        <React.Fragment key={a}>
          <Boite min={[a, -0.6, z0]} max={[b, yVoie, z1]} m={matGalets()} t={1.5} ombre={false} />
          <Boite min={[a - 1.5, -0.6, z0]} max={[a + 0.02, yVoie - 0.12, z1]} m={matBordure()} t={1.5} ombre={false} />
          <Boite min={[b - 0.02, -0.6, z0]} max={[b + 1.5, yVoie - 0.12, z1]} m={matBordure()} t={1.5} ombre={false} />
        </React.Fragment>
      ))}
      <Boite min={[-6.48, -0.6, z0]} max={[6.48, 0.2, z1]} m={matHerbe()} t={3} ombre={false} />
      {/* mares du marais (le dessus de l'eau est 6 cm au-dessus de l'herbe) */}
      {s.mares.map(([x, z, w, d], i) => (
        <Boite key={i} min={[x - w / 2, -0.3, z - d / 2]} max={[x + w / 2, 0.05 + i * 0.004, z + d / 2]} m={matEau()} t={4} ombre={false} />
      ))}
      {/* lisière lointaine de forêt basse */}
      {Array.from({ length: 30 }, (_, i) => (
        <Boite key={i} min={[-900 + i * 60, 0, -700 - h1(i, 18) * 60]} max={[-840 + i * 60 - 0.5, 12 + h1(i, 19) * 14, -650 - h1(i, 18) * 60]} m={matLisiere()} t={4} ombre={false} />
      ))}
      {vegetation ? (
        <>
          <Instances geo={cubeUV} m={matTronc()} items={troncs} max={70 * 8} />
          <Instances geo={cubeUV} m={matPalme()} items={palmes} max={70 * 9} />
          <Instances geo={cube} m={matBuisson()} items={buissons} max={260} ombre={false} />
        </>
      ) : null}
    </group>
  );
};
