import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Boite, boites, geoMur, geoPlans, h as hh, matiereBoites, matVitre, mat, Mur, Plan, texMur, texVolet, Vitre, fonce } from './outils';

// FAÇADE GÉNÉRIQUE en brique (ou pierre) : mur percé d'une seule texture, embrasures profondes, appuis, linteaux à
// clé, bandeaux, vitres pixel (sombres, à rideaux, à store, éclairées), volets à persiennes. Repère du mur : x de 0
// à l, y de 0 (bas du mur) à h, façade dans le plan z = 0, tournée vers +Z. Géométries mises en cache par `cle`.

export type Ouverture = {
  /** centre en x, BAS en y (repère du mur) */
  x: number;
  y: number;
  w: number;
  h: number;
  genre?: 'fenetre' | 'vitrine' | 'porte' | 'vide';
  vitre?: Vitre;
  /** motif des marchandises d'une vitrine */
  motif?: number;
  /** émission de la vitre (fenêtre éclairée, vitrine) */
  lueur?: number;
  /** profondeur de l'embrasure (0,2) */
  prof?: number;
  linteau?: 'pierre' | 'arc' | 'aucun';
  appui?: boolean;
  volets?: 'ouverts' | 'fermes';
};

export type SpecFacade = {
  cle: string;
  l: number;
  h: number;
  mur: Mur;
  ouvertures: Ouverture[];
  /** tons de la pierre claire des encadrements */
  pierre?: string[];
  /** couleur des tableaux d'embrasure */
  embrasure?: string;
  /** couleur des volets */
  volet?: string;
  bandeaux?: { y: number; h: number; saillie?: number }[];
};

export const PIERRE_CLAIRE = ['#d8cdb4', '#cfc3a8', '#e0d6c0', '#c9bc9f', '#d4c8ad'];

type Geos = { mur: THREE.BufferGeometry; trims: THREE.BufferGeometry; vitres: { m: THREE.Material; g: THREE.BufferGeometry }[]; volets: THREE.BufferGeometry | null };
const cache = new Map<string, Geos>();

function construire(s: SpecFacade): Geos {
  const pierre = s.pierre ?? PIERRE_CLAIRE;
  const emb = s.embrasure ?? fonce(s.mur.palette[0], 0.62);
  const t: Boite[] = [];
  const pi = (k: number, j: number) => pierre[Math.floor(hh(k, j, 611) * pierre.length)];
  const groupes = new Map<string, { m: THREE.Material; l: Plan[] }>();
  const volets: Plan[] = [];
  s.ouvertures.forEach((o, k) => {
    const x0 = o.x - o.w / 2, x1 = o.x + o.w / 2, y0 = o.y, y1 = o.y + o.h;
    const p = o.prof ?? (o.genre === 'porte' ? 0.5 : 0.2);
    const genre = o.genre ?? 'fenetre';
    // tableaux d'embrasure (faces intérieures du trou)
    t.push({ a: [x0 - 0.1, y0, -p], b: [x0, y1, -0.015], c: emb, lum: 0.9 });
    t.push({ a: [x1, y0, -p], b: [x1 + 0.1, y1, -0.015], c: emb, lum: 0.9 });
    t.push({ a: [x0 - 0.1, y1, -p], b: [x1 + 0.1, y1 + 0.1, -0.015], c: fonce(emb, 0.8) });
    if (genre !== 'porte') t.push({ a: [x0 - 0.1, y0 - 0.1, -p], b: [x1 + 0.1, y0, -0.015], c: fonce(emb, 1.1) });
    // appui saillant et ses deux consoles
    if ((o.appui ?? genre === 'fenetre') && genre !== 'porte') {
      t.push({ a: [x0 - 0.09, y0 - 0.11, -0.02], b: [x1 + 0.09, y0 + 0.005, 0.13], c: pi(k, 1) });
      t.push({ a: [x0 + 0.02, y0 - 0.22, -0.02], b: [x0 + 0.12, y0 - 0.11, 0.08], c: pi(k, 2), lum: 0.9 });
      t.push({ a: [x1 - 0.12, y0 - 0.22, -0.02], b: [x1 - 0.02, y0 - 0.11, 0.08], c: pi(k, 3), lum: 0.9 });
    }
    // linteau
    const lin = o.linteau ?? 'pierre';
    if (lin === 'pierre') {
      t.push({ a: [x0 - 0.14, y1, -0.02], b: [x1 + 0.14, y1 + 0.28, 0.05], c: pi(k, 4) });
      t.push({ a: [o.x - 0.13, y1 - 0.03, -0.02], b: [o.x + 0.13, y1 + 0.36, 0.09], c: pi(k, 5) });
      t.push({ a: [x0 - 0.2, y1 + 0.28, -0.02], b: [x1 + 0.2, y1 + 0.37, 0.11], c: pi(k, 6) });
    } else if (lin === 'arc') {
      t.push({ a: [x0 - 0.12, y1, -0.02], b: [x1 + 0.12, y1 + 0.16, 0.05], c: pi(k, 4) });
      t.push({ a: [x0 + o.w * 0.1, y1 + 0.16, -0.02], b: [x1 - o.w * 0.1, y1 + 0.27, 0.05], c: pi(k, 5) });
      t.push({ a: [x0 + o.w * 0.3, y1 + 0.27, -0.02], b: [x1 - o.w * 0.3, y1 + 0.35, 0.06], c: pi(k, 6) });
      t.push({ a: [o.x - 0.11, y1 - 0.02, -0.02], b: [o.x + 0.11, y1 + 0.4, 0.09], c: pi(k, 7) });
    }
    // vitre au fond de l'embrasure
    if (genre !== 'porte') {
      const v: Vitre = genre === 'vide' ? 'cadre' : o.vitre ?? (genre === 'vitrine' ? 'vitrine' : 'sombre');
      const lu = o.lueur ?? (v === 'allumee' ? 1.1 : v === 'vitrine' ? 0.9 : 0);
      const cle = `${v}/${lu}/${o.motif ?? 0}`;
      if (!groupes.has(cle)) groupes.set(cle, { m: matVitre(v, lu, o.motif ?? 0), l: [] });
      groupes.get(cle)!.l.push({ x: o.x, y: y0, w: o.w, h: o.h, z: -p + 0.003 });
    }
    // volets
    if (o.volets === 'ouverts') {
      const wv = o.w / 2 + 0.03;
      volets.push({ x: x0 - 0.06 - wv / 2, y: y0, w: wv, h: o.h, z: 0.025 }, { x: x1 + 0.06 + wv / 2, y: y0, w: wv, h: o.h, z: 0.025 });
    } else if (o.volets === 'fermes') {
      volets.push({ x: o.x - o.w / 4, y: y0, w: o.w / 2 - 0.01, h: o.h, z: -0.05 }, { x: o.x + o.w / 4, y: y0, w: o.w / 2 - 0.01, h: o.h, z: -0.05 });
    }
  });
  // bandeaux de pierre, en blocs de tons différents
  (s.bandeaux ?? []).forEach((b, j) => {
    const n = Math.max(1, Math.round(s.l / 1.3));
    for (let i = 0; i < n; i++) t.push({ a: [(i * s.l) / n, b.y, -0.02], b: [((i + 1) * s.l) / n - 0.01, b.y + b.h, b.saillie ?? 0.1], c: pi(i, 40 + j) });
  });
  const trous = s.ouvertures.map((o) => ({ x0: o.x - o.w / 2, x1: o.x + o.w / 2, y0: o.y, y1: o.y + o.h }));
  return {
    mur: geoMur(s.l, s.h, trous),
    trims: boites(t),
    vitres: [...groupes.values()].map((g) => ({ m: g.m, g: geoPlans(g.l) })),
    volets: volets.length ? geoPlans(volets) : null,
  };
}

const matsMur = new Map<string, THREE.MeshStandardMaterial>();
function matMur(s: SpecFacade): THREE.MeshStandardMaterial {
  let m = matsMur.get(s.cle);
  if (!m) {
    const coulures = s.ouvertures.filter((o) => (o.genre ?? 'fenetre') === 'fenetre').map((o) => ({ x0: o.x - o.w * 0.45, x1: o.x + o.w * 0.45, y: o.y - 0.12 }));
    m = new THREE.MeshStandardMaterial({ map: texMur(s.cle, s.l, s.h, s.mur, coulures), roughness: 0.93, metalness: 0, envMapIntensity: 0.3 });
    m.shadowSide = THREE.DoubleSide;
    matsMur.set(s.cle, m);
  }
  return m;
}

export const Facade: React.FC<{ spec: SpecFacade; position?: [number, number, number]; lacet?: number }> = ({ spec, position = [0, 0, 0], lacet = 0 }) => {
  const g = useMemo(() => {
    let v = cache.get(spec.cle);
    if (!v) cache.set(spec.cle, (v = construire(spec)));
    return v;
  }, [spec]);
  const mv = mat(spec.volet ?? '#3f5a3c', { map: texVolet(), rugosite: 0.85 });
  mv.shadowSide = THREE.DoubleSide;
  return (
    <group position={position} rotation={[0, lacet, 0]}>
      <mesh geometry={g.mur} material={matMur(spec)} castShadow receiveShadow />
      <mesh geometry={g.trims} material={matiereBoites()} castShadow receiveShadow />
      {g.vitres.map((v, i) => (
        <mesh key={i} geometry={v.g} material={v.m} receiveShadow />
      ))}
      {g.volets ? <mesh geometry={g.volets} material={mv} castShadow receiveShadow /> : null}
    </group>
  );
};
