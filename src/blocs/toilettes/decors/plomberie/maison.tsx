import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { Bloc, Blocs, BlocsFondus, hh, lisse } from '../../../maison/decors/interieur/cubes';
import { pose, ressort, seg } from '../../../maison/decors/maison/cotes';
import {
  COLONNE, COLONNE_SOUS, LAVABO_SOUS, NIVEAU_LAVABO, NIVEAU_LAVABO_VIDE, NIVEAU_SIPHON_WC, ROULEAU, SIPHON_LAVABO, SIPHON_WC, SOL, VERROU, WC, Y_CHAPEAU,
  colonneInterieure,
} from './cotes';
import { Chemin, Trace, blocsEauNiveau, blocsTuyau, chemin, echantillons, inverse, lerp, lerpP, surChemin, troncon } from './geo';

// La plomberie posée DANS la maison de la vidéo 14 (avec `MaisonTerrain coupe={1}` et `InterieurMaison`).

export type PropsPlomberieMaison = {
  /** horloge globale (volutes, bulles, eau qui coule) */
  f: number;
  /** le WC tombe et se pose (impact à 0,45), puis les tuyaux se tracent (0,45 → 1) */
  cuvette?: number;
  /** cycle de chasse vu dans la maison : bouton enfoncé, tourbillon dans la cuvette */
  chasse?: number;
  /** volutes vertes qui remontent du jardin par le tuyau et sortent de la cuvette */
  odeurs?: number;
  /** le tuyau sous la cuvette se plie en S (clac vers 0,3), le bouchon d'eau bleue se remplit (0,55 → 0,85) */
  siphon?: number;
  /** eau gris-brun qui dévale le siphon, la colonne et part sous le jardin */
  devale?: number;
  /** le siphon du lavabo se vide : bulles, niveau qui baisse, volute verte qui s'échappe (dès 0,7) */
  aspiration?: number;
  /** la colonne monte, traverse plafond et toit ; chapeau posé à 0,85 → 1 */
  ventilation?: number;
  /** flèches d'air bleu clair qui entrent par le chapeau et descendent la colonne */
  air?: number;
  rouleau?: number;
  verrou?: number;
};

const C = {
  porcelaine: '#d8d5cb',
  pvc: '#76828a',
  fond: '#2b3237',
  eau: '#3f9cf0',
  usee: '#9b8a6a',
  odeur: '#b4e48a',
  air: '#6cc8ff',
  chrome: '#c7ced3',
};

const geoBoite = new THREE.BoxGeometry(1, 1, 1);
const mats = new Map<string, THREE.MeshStandardMaterial>();
const mat = (c: string, rough = 0.35) => {
  const k = c + rough;
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: 0 }));
  return mats.get(k)!;
};
/** pavé de a à b (coins opposés) */
const Pave: React.FC<{ a: V3; b: V3; c: string; rough?: number }> = ({ a, b, c, rough }) => (
  <mesh geometry={geoBoite} material={mat(c, rough)} position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]} scale={[b[0] - a[0], b[1] - a[1], b[2] - a[2]]} castShadow receiveShadow />
);

/** le WC (porcelaine pleine, dos à la douche, tourné vers +Z) */
const Cuvette: React.FC<{ chasse: number }> = ({ chasse }) => {
  const { x0, x1, pied: P, cuvette: K, reservoir: R } = WC;
  const appui = lisse(0.0, 0.05, chasse) * (1 - lisse(0.12, 0.2, chasse));
  return (
    <group>
      <Pave a={[x0 + 0.06, SOL, P.z0]} b={[x1 - 0.06, P.y1, P.z1]} c={C.porcelaine} />
      <Pave a={[x0 + 0.04, SOL, P.z0 - 0.03]} b={[x1 - 0.04, SOL + 0.03, P.z1 + 0.03]} c={'#e6e9e8'} />
      {/* cuvette : coque + abattant en anneau */}
      <Pave a={[x0, K.y0, K.z0]} b={[x1, K.y1 - 0.03, K.z1]} c={C.porcelaine} />
      <Pave a={[x0 - 0.005, K.y1 - 0.03, K.z0]} b={[x1 + 0.005, K.y1, K.z0 + 0.07]} c={'#e4e1d8'} />
      <Pave a={[x0 - 0.005, K.y1 - 0.03, K.z1 - 0.07]} b={[x1 + 0.005, K.y1, K.z1]} c={'#e4e1d8'} />
      <Pave a={[x0 - 0.005, K.y1 - 0.03, K.z0]} b={[x0 + 0.065, K.y1, K.z1]} c={'#e4e1d8'} />
      <Pave a={[x1 - 0.065, K.y1 - 0.03, K.z0]} b={[x1 + 0.005, K.y1, K.z1]} c={'#e4e1d8'} />
      <Pave a={[x0 + 0.065, K.y1 - 0.06, K.z0 + 0.07]} b={[x1 - 0.065, K.y1 - 0.029, K.z1 - 0.07]} c={'#c9d6da'} />
      {/* réservoir, son couvercle et son bouton */}
      <Pave a={[x0 + 0.06, K.y1 - 0.03, R.z0]} b={[x1 - 0.06, R.y0, K.z0 + 0.04]} c={C.porcelaine} />
      <Pave a={[x0, R.y0, R.z0]} b={[x1, R.y1, R.z1]} c={C.porcelaine} />
      <Pave a={[x0 - 0.012, R.y1, R.z0 - 0.01]} b={[x1 + 0.012, R.y1 + 0.035, R.z1 + 0.01]} c={'#e4e1d8'} />
      <Pave a={[3.14, R.y1 + 0.035 - 0.012 * appui, -1.57]} b={[3.26, R.y1 + 0.05 - 0.012 * appui, -1.51]} c={C.chrome} rough={0.2} />
    </group>
  );
};

/** Rouleau sur son pied chromé (le rouleau, axe le long de X : on voit son disque depuis la coupe) */
const Rouleau: React.FC<{ p: number }> = ({ p }) => {
  const q = pose(p);
  if (!q.vis) return null;
  const [x, y, z] = ROULEAU.at, h = ROULEAU.haut;
  return (
    <group position={[x, y + q.h * 1.4, z]} scale={[1 / Math.sqrt(q.sq), q.sq, 1 / Math.sqrt(q.sq)]}>
      <Pave a={[-0.08, 0, -0.08]} b={[0.08, 0.018, 0.08]} c={C.chrome} rough={0.2} />
      <Pave a={[-0.012, 0, -0.012]} b={[0.012, h - y, 0.012]} c={C.chrome} rough={0.2} />
      <mesh position={[0.02, h - y + 0.07, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.065, 0.065, 0.11, 20]} />
        <meshStandardMaterial color="#e4e1d8" roughness={0.9} />
      </mesh>
      <mesh position={[0.077, h - y + 0.07, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.024, 0.024, 0.002, 16]} />
        <meshStandardMaterial color="#9a7b55" roughness={0.9} />
      </mesh>
    </group>
  );
};

/** Verrou de la porte de la salle de bain (côté salle de bain) : plaque, targette, voyant vert → rouge */
const Verrou: React.FC<{ p: number }> = ({ p }) => {
  const q = pose(p);
  if (!q.vis) return null;
  const ferme = lisse(0.6, 0.75, p);
  const [x, y, z] = VERROU.at;
  const voyant = new THREE.Color('#3fbf55').lerp(new THREE.Color('#e5412f'), ferme);
  const pop = 1 + 0.35 * Math.sin(Math.PI * lisse(0.6, 0.85, p));
  return (
    <group position={[x, y + q.h * 1.2, z]}>
      <Pave a={[-0.09, -0.06, -0.012]} b={[0.09, 0.06, 0.03]} c={C.chrome} rough={0.2} />
      <Pave a={[-0.06 - 0.06 * ferme, -0.018, -0.03]} b={[0.06 - 0.06 * ferme, 0.018, -0.012]} c={'#aab3ba'} rough={0.2} />
      <mesh position={[0.1, 0, -0.03]} rotation={[0, 0, Math.PI / 2]} scale={pop}>
        <cylinderGeometry args={[0.045, 0.045, 0.03, 18]} />
        <meshStandardMaterial color={voyant} emissive={voyant} emissiveIntensity={0.6} roughness={0.4} />
      </mesh>
    </group>
  );
};

export const PlomberieMaison: React.FC<PropsPlomberieMaison> = ({
  f, cuvette = 0, chasse = 0, odeurs = 0, siphon = 0, devale = 0, aspiration = 0, ventilation = 0, air = 0, rouleau = 0, verrou = 0,
}) => {
  const qWC = pose(seg(cuvette, 0, 0.5));
  const trace = lisse(0.45, 1, cuvette); // les tuyaux se tracent après l'impact
  // ——— forme du siphon : droit → S (dépassement et rebond = « clac ») ———
  const kS = siphon <= 0.12 ? 0 : ressort(seg(siphon, 0.12, 0.5));
  const plein = lisse(0.5, 0.85, siphon);
  const trWC: Trace = { x: SIPHON_WC.x, R: SIPHON_WC.R, prof: 0.06, pas: 0.016, rayon: 0.07, pts: lerpP(SIPHON_WC.droit, SIPHON_WC.enS, kS) };
  const montee = sortieVent(ventilation);
  const yHaut = lerp(COLONNE.yBouchon, Y_CHAPEAU, montee);
  const trCol = colonneInterieure(yHaut);

  const g = useMemo(() => {
    const lav = echantillons(SIPHON_LAVABO.pts, SIPHON_LAVABO.rayon ?? 0.04, SIPHON_LAVABO.pas ?? 0.022);
    const sous = echantillons(COLONNE_SOUS.pts, COLONNE_SOUS.rayon ?? 0.2, COLONNE_SOUS.pas ?? 0.05);
    const lavSous = echantillons(LAVABO_SOUS.pts, LAVABO_SOUS.rayon ?? 0.1, LAVABO_SOUS.pas ?? 0.04);
    return { lav, sous, lavSous };
  }, []);
  const wc = echantillons(trWC.pts, trWC.rayon!, trWC.pas!);
  const col = echantillons(trCol.pts, 0.05, trCol.pas!);

  const bords: Bloc[] = [], fonds: Bloc[] = [], eau: Bloc[] = [], usee: Bloc[] = [], bulles: Bloc[] = [], vol: Bloc[] = [], airB: Bloc[] = [];
  if (trace > 0) {
    // ordre de pose : siphon du WC, colonne (du haut vers le bas), sous la dalle, puis le lavabo
    const L1 = wc.L, L2 = col.L, L3 = g.sous.L;
    const s = trace * (L1 + L2 + L3);
    blocsTuyau(trWC, wc.ech, s, bords, fonds);
    blocsTuyau(trCol, col.ech, s - L1, bords, fonds);
    blocsTuyau(COLONNE_SOUS, g.sous.ech, s - L1 - L2, bords, fonds);
    blocsTuyau(SIPHON_LAVABO, g.lav.ech, trace * g.lav.L * 1.4, bords, fonds);
    blocsTuyau(LAVABO_SOUS, g.lavSous.ech, (trace - 0.3) * 1.5 * g.lavSous.L, bords, fonds);
    // bouchon de la colonne (avant la ventilation) ou chapeau
    const capS = 1 + 0.25 * Math.sin(Math.min(1, montee * 6) * Math.PI) * (montee < 0.98 ? 1 : 0);
    if (trace > 0.5 && montee < 0.97) {
      bords.push({ p: [COLONNE.x - COLONNE.R / 2, yHaut + 0.012, COLONNE.z], s: [COLONNE.R + 0.01, 0.03, 2 * COLONNE.R + 0.03 * capS], c: 0.92 });
    }
  }
  // chapeau : petite toiture sur deux pattes au-dessus du sommet
  const qCh = pose(seg(ventilation, 0.82, 1));
  if (qCh.vis) {
    const y = Y_CHAPEAU + 0.1 + qCh.h * 1.5;
    const k = qCh.sq;
    for (const dz of [-1, 1]) bords.push({ p: [COLONNE.x - 0.04, y - 0.05, COLONNE.z + dz * (COLONNE.R - 0.01)], s: [0.03, 0.1, 0.02] });
    bords.push({ p: [COLONNE.x - COLONNE.R / 2, y + 0.01 * k, COLONNE.z], s: [0.2, 0.035 * k, 0.32], c: 0.8 });
    bords.push({ p: [COLONNE.x - COLONNE.R / 2, y + 0.04 * k, COLONNE.z], s: [0.14, 0.03 * k, 0.2], c: 0.8 });
  }

  // ——— eau au repos : bouchon du siphon du WC, siphon du lavabo ———
  const devaleActive = devale > 0.02 && devale < 0.98;
  if (trace > 0.3 && plein > 0) {
    const fondU = 0.28 - (SIPHON_WC.R - 0.014);
    blocsEauNiveau(trWC, wc.ech, lerp(fondU, NIVEAU_SIPHON_WC, plein), eau, 1, sAbscisseCrete(wc));
  }
  if (trace > 0.6) {
    const vide = lisse(0.12, 0.8, aspiration);
    const vague = 0.012 * Math.sin(f * 0.9) * lisse(0.05, 0.2, aspiration) * (1 - lisse(0.8, 1, aspiration));
    blocsEauNiveau(SIPHON_LAVABO, g.lav.ech, lerp(NIVEAU_LAVABO, NIVEAU_LAVABO_VIDE, vide) + vague, eau, 1, sAbscisseCrete(g.lav));
  }
  // eau dans la cuvette (le haut du bouchon) et tourbillon de la chasse
  const qEau = Math.max(lisse(0.7, 0.9, siphon), lisse(0.02, 0.1, chasse) * (1 - lisse(0.6, 0.9, chasse)) * (trace > 0 ? 1 : 0));
  if (qEau > 0) eau.push({ p: [3.2, WC.cuvette.y1 - 0.024, -1.26], s: [0.25 * qEau, 0.012, 0.32 * qEau], c: 1.15 });
  const tourb = lisse(0.03, 0.1, chasse) * (1 - lisse(0.35, 0.5, chasse));
  if (tourb > 0) {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + f * 0.45, r = 0.12 * (0.6 + 0.4 * hh(i, 3));
      eau.push({ p: [3.2 + Math.cos(a) * r * 0.75, WC.cuvette.y1 - 0.012, -1.26 + Math.sin(a) * r], s: 0.035 * tourb, r: [0, -a, 0], c: 1.3 });
    }
  }

  // ——— chemins : eau qui dévale (cuvette → siphon → colonne → sous le jardin) et volutes (dans l'autre sens) ———
  const tWC = troncon(trWC);
  const tCol = troncon({ ...trCol, pts: [[COLONNE.z, 0.36], [COLONNE.z, 0.12]] });
  const tSous = { x: COLONNE_SOUS.x - 0.015, R: COLONNE.R, ech: g.sous.ech, L: g.sous.L };
  if (devaleActive && trace > 0.9) {
    const ch = chemin([tWC, tCol, tSous]);
    const tete = lisse(0, 0.5, devale) * (ch.L + 0.4), queue = lisse(0.35, 1, devale) * (ch.L + 0.4);
    for (let s = Math.max(0, queue); s < Math.min(ch.L, tete); s += 0.03) {
      const q = surChemin(ch, s);
      const bord = Math.min(1, (tete - s) / 0.25, (s - queue) / 0.25);
      const larg = 2 * (q.R - 0.016) * (0.55 + 0.4 * Math.min(1, bord));
      usee.push({ p: q.p, s: [0.04, 0.034, larg], r: [Math.atan2(q.tz, q.ty), 0, 0], c: 0.9 + 0.2 * Math.sin(s * 22 - f * 1.6) });
    }
  }
  if (odeurs > 0 && trace > 0.9) {
    const sortie: Trace = { x: 3.2, R: 0.1, pas: 0.04, pts: [[-1.26, 0.52], [-1.26, 0.72], [-1.18, 1.0], [-1.1, 1.65]] };
    const tSortie = troncon(sortie);
    const ch: Chemin = chemin([inverse(tSous), inverse(tCol), inverse(tWC), tSortie]);
    const blocage = lisse(0.55, 0.8, siphon);
    // abscisse où les volutes butent : juste après la crête du S, à l'entrée de l'eau
    const sBute = tSous.L + tCol.L + (tWC.L - sAbscisseCrete(tWC)) + 0.03;
    const front = lisse(0, 0.65, odeurs) * ch.L * 1.05;
    const N = 46;
    for (let i = 0; i < N; i++) {
      let s = ((i / N) * ch.L + f * 0.03 + hh(i, 5) * 0.2) % ch.L;
      if (s > front) continue;
      const bute = sBute - 0.02 - 0.09 * hh(i, 6) - 0.03 * Math.abs(Math.sin(f * 0.35 + i * 1.7));
      if (s > bute) s = lerp(s, bute, blocage);
      const q = surChemin(ch, s);
      const dehors = s > ch.L - tSortie.L * 0.85;
      const u = dehors ? (s - (ch.L - tSortie.L * 0.85)) / (tSortie.L * 0.85) : 0;
      const j = (hh(i, 7) - 0.5) * (dehors ? 0.25 * u + 0.05 : q.R * 0.7);
      const t = (s - (ch.L - 1.0)) / 1.0;
      const taille = dehors ? 0.05 + 0.08 * u : 0.042 + 0.012 * hh(i, 8);
      const o = lisse(0, 0.25, odeurs) * (dehors ? 1 - lisse(0.55, 1, t) : 1) * (0.55 + 0.45 * hh(i, 9));
      vol.push({ p: [q.p[0] + (dehors ? j * 0.6 : 0.012), q.p[1] + (dehors ? 0.05 * Math.sin(f * 0.2 + i) : -q.tz * j), q.p[2] + (dehors ? j : q.ty * j)], s: taille, r: [f * 0.02 + i, i, 0], o });
    }
  }
  // volute qui s'échappe du lavabo quand son siphon est vidé
  const fuite = lisse(0.68, 0.9, aspiration);
  if (fuite > 0) {
    for (let i = 0; i < 12; i++) {
      const t = ((f * 0.012 + i / 12) % 1);
      vol.push({ p: [2.7 + 0.08 * Math.sin(t * 7 + i), 1.0 + t * 0.75, -0.27 + 0.12 * Math.sin(t * 5 + i * 2) * t], s: 0.05 + 0.07 * t, r: [i, t * 3, 0], o: fuite * (1 - lisse(0.6, 1, t)) * 0.9 });
    }
  }
  // bulles : remontent dans le siphon du lavabo et éclatent dans la vasque
  const bul = lisse(0.1, 0.25, aspiration) * (1 - lisse(0.8, 0.95, aspiration));
  if (bul > 0) {
    for (let i = 0; i < 10; i++) {
      const t = (f * 0.06 + hh(i, 11)) % 1;
      const y = lerp(0.56, 1.02, t);
      const ec = y > 0.98 ? 1.6 : 1;
      bulles.push({ p: [SIPHON_LAVABO.x - 0.015, y, -0.29 + (hh(i, 12) - 0.5) * 0.03], s: (0.018 + 0.012 * hh(i, 13)) * ec * bul, c: 1 });
    }
  }
  // ——— air : chevrons qui plongent dans le chapeau, puis petits pavés qui descendent la colonne ———
  const ka = lisse(0, 0.3, air);
  if (ka > 0) {
    for (let k = 0; k < 3; k++) {
      const t = (f * 0.022 + k / 3) % 1;
      const y = Y_CHAPEAU + 0.7 - t * 0.55;
      const o = lisse(0, 0.15, t) * (1 - lisse(0.75, 1, t));
      for (let m = -2; m <= 2; m++) airB.push({ p: [COLONNE.x + 0.08, y + Math.abs(m) * 0.06, COLONNE.z + m * 0.06], s: 0.065 * o * ka, c: 1 });
    }
    const Lc = Y_CHAPEAU - 0.4;
    for (let i = 0; i < 24; i++) {
      const t = (f * 0.012 + i / 24) % 1;
      airB.push({ p: [COLONNE.x - 0.03, Y_CHAPEAU - t * Lc, COLONNE.z + (hh(i, 21) - 0.5) * 0.06], s: 0.035 * ka * (1 - lisse(0.85, 1, t)), r: [0, t * 4, 0] });
    }
  }

  return (
    <group>
      {qWC.vis ? (
        <group position={[0, qWC.h * 2.4, 0]}>
          <group position={[3.2, SOL, -1.26]} scale={[1 / Math.sqrt(qWC.sq), qWC.sq, 1 / Math.sqrt(qWC.sq)]}>
            <group position={[-3.2, -SOL, 1.26]}>
              <Cuvette chasse={chasse} />
            </group>
          </group>
        </group>
      ) : null}
      <Blocs blocs={bords} couleur={C.pvc} max={1400} rugosite={0.5} ombres />
      <Blocs blocs={fonds} couleur={C.fond} max={700} rugosite={0.9} />
      <Blocs blocs={eau} couleur={C.eau} emissif="#1d6fd0" force={0.35} max={500} rugosite={0.15} />
      <Blocs blocs={usee} couleur={C.usee} emissif="#4a3d26" force={0.25} max={300} rugosite={0.3} opacite={0.88} />
      <Blocs blocs={bulles} couleur="#e8f6ff" emissif="#bfe6ff" force={0.6} max={20} rugosite={0.2} />
      <BlocsFondus blocs={vol} couleur={C.odeur} emissif="#7fd05a" force={0.55} opacite={0.85} max={80} />
      <Blocs blocs={airB} couleur={C.air} emissif="#2f9cff" force={0.45} max={60} rugosite={0.4} />
      <Rouleau p={rouleau} />
      <Verrou p={verrou} />
    </group>
  );
};

/** montée de la colonne : rapide puis petit rebond en haut */
function sortieVent(v: number) {
  const t = seg(v, 0, 0.8);
  return Math.min(1, 1 - Math.pow(1 - t, 2.2));
}

/** abscisse (depuis l'entrée) de la crête : premier creux en descendant, puis la fin de la remontée (bout de la crête) */
function sAbscisseCrete(t: { ech: { y: number; s: number }[] }) {
  const e = t.ech, n = e.length;
  let i = 0;
  while (i + 1 < n && e[i + 1].y <= e[i].y + 1e-4) i++;
  while (i + 1 < n && e[i + 1].y >= e[i].y - 1e-4) i++;
  return e[i].s;
}

export const POINTS_PLOMBERIE = {
  cuvette: [3.2, WC.cuvette.y1, -1.26] as V3,
  reservoir: [3.2, WC.reservoir.y1, -1.54] as V3,
  siphon: [SIPHON_WC.x, 0.42, -1.4] as V3,
  lavabo: [2.7, 1.0, -0.27] as V3,
  siphonLavabo: [SIPHON_LAVABO.x, 0.6, -0.24] as V3,
  /** pied de colonne sous la dalle (dessiné sur la face coupée) */
  piedColonne: [4.05, -0.7, COLONNE.z] as V3,
  /** fin de MON tuyau sous la dalle : le tuyau enterré du jardin peut partir de n'importe quel point entre z = −1,5 et −0,3 à y = −0,7 */
  raccordJardin: [4.05, -0.7, -0.3] as V3,
  chapeau: [COLONNE.x, Y_CHAPEAU + 0.1, COLONNE.z] as V3,
  rouleau: [ROULEAU.at[0], ROULEAU.haut + 0.07, ROULEAU.at[2]] as V3,
  verrou: VERROU.at,
};
