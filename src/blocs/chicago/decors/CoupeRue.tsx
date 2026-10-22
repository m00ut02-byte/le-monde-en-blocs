import React from 'react';
import * as THREE from 'three';
import { Cam, V3 } from '../../kit/camera';
import { GOLDEN_HOUR, Look } from '../../kit/Stage';
import { E } from '../../../anim/motion';
import { construireBoites, LotBoites, matBois, matUni, memo } from '../../parachute/decors/interieurs/outils';
import { CALES, CONDUITE, COTES, COUCHES, FUT, IMMEUBLE, LAMPES, STRATES, TETE, VIS } from './lac/coupe';

// S05 « La solution : poser les égouts sur les rues, les recouvrir de terre… et remonter toute la ville. »
// Maquette de la rue en coupe (plan XY, vue de face), look de studio clair. Trois temps pilotés :
//   pose 0…1    la conduite de brique (Ø 1,2) descend au bout de deux cordes et se pose sur l'ancienne rue (y = 0)
//   remblai 0…1 la terre la recouvre couche par couche, la nouvelle rue pavée arrive à y = 1,8 : les portes sont SOUS la rue
//   levee 0…1   les immeubles montent de 1,8 cran par cran sur leurs vérins et se remettent au niveau
// Usage :
//   <Stage width={1080} height={1920} cam={REPERES_COUPE.cameras.s05} look={LOOK_STUDIO_COUPE} frame={f} {...REPERES_COUPE.ombres}>
//     <CoupeRue f={f} pose={p} remblai={r} levee={l} />
//   </Stage>

/** studio clair : fond crème, lumière douce et chaude d'en haut à gauche, devant la coupe */
export const LOOK_STUDIO_COUPE: Look = {
  ...GOLDEN_HOUR,
  sunDir: [-0.72, 0.6, 0.36],
  sunColor: '#fff0dc',
  sunIntensity: 2.5,
  skyLight: '#dfe6f1',
  groundLight: '#a99b88',
  hemiIntensity: 0.9,
  horizon: '#e9e3d8',
  zenith: '#d4d3d0',
  fog: '#e6e0d6',
  fogNear: 90,
  fogFar: 400,
  exposure: 0.92,
  bloom: 0.16,
  vignette: 0.34,
  saturation: 0.14,
  contrast: 0.1,
  neige: 0,
  glace: 0,
  etoiles: 0,
  feuillage: 0,
};

const { P, xF, hausse, conduite, plancher0 } = COTES;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** hauteur dont les immeubles sont montés : 6 crans (un quart de tour de vis chacun), chacun amorti */
export const hausseImmeubles = (levee: number) => {
  const N = 6, t = clamp(levee) * N, k = Math.min(N - 1, Math.floor(t));
  return (hausse * (k + E.inOut(clamp((t - k) / 0.72)))) / N;
};
/** dessus actuel du remblai (y), de 0 à 1,8 */
export const dessusRemblai = (remblai: number) => {
  const n = COTES.couches.length, t = clamp(remblai) * n, k = Math.min(n - 1, Math.floor(t));
  const y0 = k === 0 ? 0 : COTES.couches[k - 1];
  return y0 + (COTES.couches[k] - y0) * clamp(t - k);
};
/** décalage vertical de la conduite (0 = posée) */
const descente = (pose: number) => 7.5 * (1 - E.inOut(clamp(pose / 0.82)));

// ——— Caméras et repères ———
const S05: Cam = { pos: [0.5, 2.6, 27.5], target: [0, 0.45, 0], fov: 40, bokeh: 1.2 };
/** serré sur la conduite (≈ 215 px de diamètre) : les portes sont hors cadre, garder `s05` pour elles */
const S05_SERRE: Cam = { pos: [0.3, 1.5, 14.5], target: [0, 0.9, 0], fov: 40, bokeh: 1.8 };

export const REPERES_COUPE = {
  cotes: COTES,
  yAncienneRue: 0,
  yNouvelleRue: hausse,
  /** points projetables (face coupée, z = 0,06) pour les étiquettes 2D */
  etiquettes: {
    /** centre de la conduite posée ; bord haut droit pour la pointe d'une étiquette */
    egout: [0, conduite.cy, 0.06] as V3,
    egoutBord: [0.45, conduite.cy + 0.42, 0.06] as V3,
    /** la ligne de l'ancienne rue (boue), à gauche de la conduite : elle reste visible dans la coupe une fois enterrée */
    ancienneRue: [-1.5, 0, 0.06] as V3,
    /** le dessus de la nouvelle chaussée, à droite */
    nouvelleRue: [1.5, hausse, 0.06] as V3,
  },
  /** centre de la porte du côté `cote` (−1 gauche, 1 droite), selon `levee` */
  porte: (cote: -1 | 1, levee = 0): V3 => [cote * (xF + 0.25), 1.65 + hausseImmeubles(levee), 0.06],
  /** seuil de la porte (y) selon `levee` : 0,55 avant, 2,35 après (la nouvelle rue est à 1,8, le trottoir à 2,05) */
  seuil: (levee = 0) => plancher0 + hausseImmeubles(levee),
  hausseImmeubles,
  dessusRemblai,
  /** Mondo en S05 : à droite, au-dessus de la rue, il pointe vers le haut sur « remonter » (ancre écran pour <MondoGuide ecran>) */
  mondo: { ecran: { x: 820, y: 520, largeur: 200 }, pointe: [3.5, 20, 0] as V3 },
  cameras: { s05: S05, s05Serre: S05_SERRE },
  ombres: { shadowSize: 22, shadowCenter: [0, 2, -3] as V3 },
};

// ——— Studio : socle, table, fond en dégradé ———
const STUDIO = memo(() =>
  construireBoites([
    { at: [0, COTES.yBas - 0.35, -4.65], size: [28, 0.7, 9.9], c: '#dcd7cd', grain: 'uni', ecart: 0.01 },
    { at: [0, COTES.yBas - 0.02, 0.26], size: [28, 0.05, 0.02], c: '#3c3a38', grain: 'uni', pied: 1 },
    { at: [0, COTES.yBas - 1.1, -4], size: [120, 0.8, 52], c: '#c7a983', ecart: 0.02 },
  ]),
);
const matFond = memo(() => {
  // fond de studio : bleu-gris pâle en haut, crème chaud en bas, flaque de lumière au centre
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const g = c.getContext('2d')!;
  const d = g.createLinearGradient(0, 0, 0, 256);
  d.addColorStop(0, '#b9c6d4');
  d.addColorStop(0.45, '#dcdcd8');
  d.addColorStop(0.75, '#ece4d6');
  d.addColorStop(1, '#e2d6c2');
  g.fillStyle = d;
  g.fillRect(0, 0, 64, 256);
  const h = g.createRadialGradient(32, 150, 0, 32, 150, 90);
  h.addColorStop(0, 'rgba(255,250,240,0.55)');
  h.addColorStop(1, 'rgba(255,250,240,0)');
  g.fillStyle = h;
  g.fillRect(0, 0, 64, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: t, fog: false });
});
// matières de la maquette : peu de reflets du ciel (sinon le bas de la coupe vire au mauve)
const matBoisC = memo(() => Object.assign(matBois().clone(), { envMapIntensity: 0.04 }));
const matUniC = memo(() => Object.assign(matUni().clone(), { envMapIntensity: 0.04 }));
const Boites: React.FC<{ lot: LotBoites; ombre?: boolean }> = ({ lot, ombre = true }) => (
  <>
    {lot.bois.getAttribute('position').count > 0 ? <mesh geometry={lot.bois} material={matBoisC()} castShadow={ombre} receiveShadow /> : null}
    {lot.uni.getAttribute('position').count > 0 ? <mesh geometry={lot.uni} material={matUniC()} castShadow={ombre} receiveShadow /> : null}
  </>
);
const geoFond = new THREE.PlaneGeometry(1, 1);
const matLueurCoupe = memo(() => new THREE.MeshBasicMaterial({ vertexColors: true }));
const matCorde = new THREE.MeshStandardMaterial({ color: '#4a3b2c', roughness: 0.9 });
const geoCube = new THREE.BoxGeometry(1, 1, 1);
const matPoussiere = new THREE.MeshStandardMaterial({ color: '#cdb48c', roughness: 1, transparent: true, depthWrite: false });

// rangées de vérins : x (côté droit) et z
const VERINS_X = [xF + 0.9, xF + 3.3, xF + 5.7, xF + 8.1];
const VERINS_Z = [-0.5, -4.6];

const Verins: React.FC<{ jeu: number; tour: number }> = ({ jeu, tour }) => {
  // jeu = hauteur de la fente entre le dessus des fondations (0,25) et le dessous de l'immeuble
  const H = 0.68;
  const n = Math.max(0, Math.min(9, Math.floor((jeu - H - 0.04) / 0.15)));
  const e = Math.max(0, jeu - H - n * 0.15);
  const base = COTES.yTrottoir + Math.min(0, jeu - H);
  return (
    <>
      {VERINS_Z.map((z) =>
        VERINS_X.map((x) => (
          <group key={`${x}:${z}`} position={[x, base, z]}>
            <Boites lot={CALES()[n]} />
            <group position={[0, n * 0.15, 0]}>
              <Boites lot={FUT()} />
              <group position={[0, 0.6, 0]} scale={[1, Math.max(0.001, e), 1]}>
                <Boites lot={VIS()} ombre={false} />
              </group>
              <group position={[0, 0.6 + e, 0]} rotation={[0, tour + x, 0]}>
                <Boites lot={TETE()} />
              </group>
            </group>
          </group>
        )),
      )}
    </>
  );
};

export type PropsCoupeRue = {
  /** image (lueurs, poussière) */
  f?: number;
  /** 0 → 1 : la conduite descend et se pose sur l'ancienne rue */
  pose?: number;
  /** 0 → 1 : la terre recouvre la conduite par couches, la nouvelle rue monte à 1,8 */
  remblai?: number;
  /** 0 → 1 : les immeubles montent de 1,8 sur leurs vérins */
  levee?: number;
  /** fond de studio et socle (défaut true) */
  studio?: boolean;
};

export const CoupeRue: React.FC<PropsCoupeRue> = ({ f = 0, pose = 1, remblai = 0, levee = 0, studio = true }) => {
  const dy = descente(pose);
  // tassement à la pose (écrasement puis retour), cordes qui remontent une fois la conduite posée
  const contact = clamp((pose - 0.82) / 0.18);
  const tasse = pose > 0.82 && pose < 1 ? Math.sin(Math.PI * contact) : 0;
  const yCorde = conduite.cy * 2 + dy + 9 * E.in(clamp((pose - 0.88) / 0.12));
  const h = hausseImmeubles(levee);
  const tour = clamp(levee) * 6 * (Math.PI / 2);
  const n = COTES.couches.length;
  const vacille = 0.94 + 0.06 * Math.sin(f * 0.23) * Math.sin(f * 0.071 + 1);
  matLueurCoupe().color.setScalar(vacille);
  matPoussiere.opacity = 0.75 * (1 - contact) * (contact > 0 ? 1 : 0);
  return (
    <group>
      <Boites lot={STRATES()} />
      {/* la conduite */}
      <group position={[0, dy, 0]} scale={[1 + 0.05 * tasse, 1 - 0.09 * tasse, 1]}>
        <mesh geometry={CONDUITE().uni} material={matUniC()} castShadow receiveShadow />
      </group>
      {pose < 1 && yCorde < 40
        ? [-0.32, 0.32].map((x) => <mesh key={x} geometry={geoCube} material={matCorde} position={[x, (yCorde + 40) / 2, -0.4]} scale={[0.05, 40 - yCorde, 0.05]} castShadow />)
        : null}
      {contact > 0 && contact < 1
        ? [-1, 1].flatMap((s) =>
            [0, 1, 2].map((i) => {
              const u = E.out(contact);
              const k = 0.18 + 0.12 * i;
              return <mesh key={`${s}${i}`} geometry={geoCube} material={matPoussiere} position={[s * (0.7 + u * (0.5 + i * 0.35)), 0.1 + u * (0.25 + 0.15 * i), 0.25 + i * 0.12]} scale={k * (0.6 + u)} rotation={[i, s * u * 2, 0]} renderOrder={6} />;
            }),
          )
        : null}
      {/* le remblai, tranche par tranche (chaque couche monte de son lit avec un petit rebond) */}
      {COUCHES().map((lot, i) => {
        const q = clamp(remblai * n - i);
        if (q <= 0) return null;
        const y0 = i === 0 ? 0 : COTES.couches[i - 1];
        const s = Math.max(0.001, E.outBack(q) * 0.9 + 0.1 * q);
        return (
          <group key={i} position={[0, y0, 0]} scale={[1, s, 1]}>
            <group position={[0, -y0, 0]}>
              <Boites lot={lot} />
            </group>
          </group>
        );
      })}
      {/* les deux immeubles (le gauche est le miroir du droit, autres couleurs) et leurs vérins */}
      {([-1, 1] as const).map((s) => (
        <group key={s} scale={[s, 1, 1]}>
          <group position={[0, h, 0]}>
            <Boites lot={IMMEUBLE()[s > 0 ? 1 : 0]} />
            <mesh geometry={LAMPES().uni} material={matLueurCoupe()} />
          </group>
          {h > 0.001 ? <Verins jeu={h} tour={tour} /> : null}
        </group>
      ))}
      {studio ? (
        <>
          <Boites lot={STUDIO()} />
          <mesh geometry={geoFond} material={matFond()} position={[0, 6, -24]} scale={[90, 70, 1]} />
        </>
      ) : null}
    </group>
  );
};
