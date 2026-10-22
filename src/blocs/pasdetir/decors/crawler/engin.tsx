import React from 'react';
import * as THREE from 'three';
import { Boite, Inst, Instances, V3, geoBoite, h1, mat, texGrain } from './outils';

// Le crawler (transporteur à chenilles) : 40 × 35 m sur 4 paires de chenilles à patins, piliers, cabines en coins
// opposés, plateforme mobile grise de 7 m. Repère local : centre du crawler au sol, il avance vers +Z.

/** km/h → m par image (30 i/s) */
const KMH = 1 / 3.6 / 30;

export const CRAWLER = {
  largeur: 40,
  longueur: 35,
  /** dessus du pont du crawler (m au-dessus du sol) */
  hauteurPont: 6.4,
  /** dessus de la plateforme mobile = y 0 du repère des children (m au-dessus du sol) */
  hauteurPlateforme: 13.43,
  /** centre du crawler dans le repère du pas de tir (x, z) : la plateforme couvre x ∈ [−12, 22], z ∈ [−22, 2] */
  centrePasDeTir: [5, -10] as [number, number],
  /** vitesse réelle chargé : 1,6 km/h en m/image */
  vitesse: 1.6 * KMH,
  /** centres des 4 trains (x, z), repère local */
  trains: [[-14, -11.8], [14, -11.8], [-14, 11.8], [14, 11.8]] as [number, number][],
  /** demi-écart des deux chenilles d'un train */
  ecartChenilles: 1.35,
};

// ——— Chenille à patins ———
const CH = { a: 4.2, r: 1.35, yc: 1.5, largeur: 2.3, patin: 0.5, ep: 0.26 };
const PERIM = 4 * CH.a + 2 * Math.PI * CH.r;
const N_PATINS = 46;

/** Position et normale (dans le plan y-z) d'un point du tour de chenille, s ∈ [0, PERIM). */
function surChenille(s: number): { y: number; z: number; ang: number } {
  const { a, r, yc } = CH;
  const L = 2 * a;
  const arc = Math.PI * r;
  if (s < L) return { y: yc + r, z: -a + s, ang: 0 }; // brin du haut, vers +Z
  s -= L;
  if (s < arc) {
    const p = s / r; // avant : de haut en bas en passant par +Z
    return { y: yc + r * Math.cos(p), z: a + r * Math.sin(p), ang: p };
  }
  s -= arc;
  if (s < L) return { y: yc - r, z: a - s, ang: Math.PI }; // brin du bas, vers −Z
  s -= L;
  const p = s / r; // arrière : de bas en haut en passant par −Z
  return { y: yc - r * Math.cos(p), z: -a - r * Math.sin(p), ang: Math.PI + p };
}

/** Patins des chenilles centrées en `centres` (x, z) ; `avance` = distance parcourue (m). */
export function patinsChenilles(centres: [number, number][], avance: number): Inst[] {
  const out: Inst[] = [];
  const ph = ((avance % PERIM) + PERIM) % PERIM;
  centres.forEach(([cx, cz], k) => {
    for (let i = 0; i < N_PATINS; i++) {
      const q = surChenille((i * PERIM) / N_PATINS + ph);
      out.push({ p: [cx, q.y, cz + q.z], r: [q.ang, 0, 0], c: 0.9 + 0.2 * h1(i + k * 50, 2) });
    }
  });
  return out;
}

const texPatin = () => texGrain('#45484a', 0.1, 4, { h: 8, k: 0.6 });
export const matPatin = () => mat('crawlerPatin', '#45484a', { tex: texPatin(), rugo: 0.55, metal: 0.35 });
export const geoPatin = () => geoBoite(CH.largeur, CH.ep, CH.patin * 0.92, 0.5);
const matChassis = () => mat('crawlerChassis', '#5d6266', { tex: texGrain('#5d6266', 0.07, 5, { h: 8, v: 16, k: 0.75 }), rugo: 0.6, metal: 0.25 });
const matRoue = () => mat('crawlerRoue', '#34373a', { rugo: 0.5, metal: 0.4 });
const matMoyeu = () => mat('crawlerMoyeu', '#c99a2e', { rugo: 0.6 });

const cylX = new THREE.CylinderGeometry(1, 1, 1, 16);
cylX.rotateZ(Math.PI / 2);

/** Châssis d'une chenille (sans les patins) : flancs, barbotins qui tournent, galets. Centre (x, z) au sol. */
export const ChassisChenille: React.FC<{ x: number; z: number; avance: number }> = ({ x, z, avance }) => {
  const rot = -avance / 1.15;
  const flanc = 0.95;
  return (
    <group position={[x, 0, z]}>
      <Boite min={[-flanc, 0.6, -CH.a]} max={[flanc, 2.4, CH.a]} m={matChassis()} t={1} />
      {[-CH.a, CH.a].map((bz) => (
        <group key={bz} position={[0, CH.yc, bz]} rotation={[rot, 0, 0]}>
          <mesh geometry={cylX} material={matRoue()} scale={[2.0, 1.15, 1.15]} castShadow />
          {[0, 1, 2, 3].map((k) => (
            <mesh key={k} geometry={geoBoite(2.12, 0.3, 0.3, 1)} material={matMoyeu()} position={[0, 0.7 * Math.cos((k * Math.PI) / 2), 0.7 * Math.sin((k * Math.PI) / 2)]} />
          ))}
        </group>
      ))}
      {[-2.6, -1.3, 0, 1.3, 2.6].map((wz) =>
        [-1, 1].map((sx) => (
          <group key={`${wz}${sx}`} position={[sx * 1.03, 0.8, wz]} rotation={[rot * 2.3, 0, 0]}>
            <mesh geometry={cylX} material={matRoue()} scale={[0.12, 0.5, 0.5]} />
            <mesh geometry={geoBoite(0.16, 0.12, 0.6, 1)} material={matMoyeu()} />
          </group>
        )),
      )}
    </group>
  );
};

// ——— Le crawler ———
const matCaisse = () => mat('crawlerCaisse', '#8c9397', { tex: texGrain('#8c9397', 0.06, 7, { h: 6, v: 16, k: 0.8 }), rugo: 0.7, metal: 0.15 });
const matSombre = () => mat('crawlerSombre', '#4c5154', { tex: texGrain('#4c5154', 0.08, 8, { h: 4 }), rugo: 0.7, metal: 0.2 });
const matJaune = () => mat('crawlerJaune', '#d0a134', { rugo: 0.6 });
const matVitre = () => mat('crawlerVitre', '#2a3a4c', { rugo: 0.15, metal: 0.4, emissif: '#1a2a3c', emissifForce: 0.3 });
const matPlateforme = () => mat('plateformeMobile', '#8f8d87', { tex: texGrain('#8f8d87', 0.06, 9, { h: 8, v: 8, k: 0.84 }), rugo: 0.8 });
const matTrou = () => mat('plateformeTrou', '#2c2b29', { rugo: 0.9 });

const Cabine: React.FC<{ sx: 1 | -1; sz: 1 | -1; f: number }> = ({ sx, sz, f }) => {
  // cabine en coin : déborde du caisson vers ±Z, vitrée sur ses deux faces extérieures
  const x0 = sx > 0 ? 15.4 : -20.4, x1 = sx > 0 ? 20.4 : -15.4;
  const z0 = sz > 0 ? 17.3 : -20.3, z1 = sz > 0 ? 20.3 : -17.3;
  const zf = sz > 0 ? z1 : z0;
  const xf = sx > 0 ? x1 : x0;
  const gyro = 0.5 + 0.5 * Math.sin(f * 0.35 + (sx > 0 ? 0 : 2));
  return (
    <group>
      <Boite min={[x0, 4.0, z0]} max={[x1, 7.2, z1]} m={matCaisse()} t={1} />
      <Boite min={[x0 - 0.1, 7.2, z0 - 0.1]} max={[x1 + 0.1, 7.45, z1 + 0.1]} m={matSombre()} t={1} />
      {/* vitres : épaisseur qui dépasse la face (jamais coplanaire) */}
      <Boite min={[x0 + 0.5, 5.6, zf - 0.06]} max={[x1 - 0.5, 6.9, zf + 0.06]} m={matVitre()} t={1} ombre={false} />
      <Boite min={[xf - 0.06, 5.6, z0 + 0.5]} max={[xf + 0.06, 6.9, z1 - 0.5]} m={matVitre()} t={1} ombre={false} />
      {/* gyrophare orangé qui pulse */}
      <mesh position={[(x0 + x1) / 2, 7.75, (z0 + z1) / 2]}>
        <boxGeometry args={[0.5, 0.6, 0.5]} />
        <meshStandardMaterial color="#e08a2a" emissive="#ff8a1a" emissiveIntensity={0.4 + 2.2 * gyro} />
      </mesh>
    </group>
  );
};

/** Plateforme mobile dans le repère du pas de tir : dessus à y = 0, haute de 7 m, trou des flammes sous la fusée. */
const Plateforme: React.FC = () => (
  <group>
    <Boite min={[-12, -7, -22]} max={[-4, 0, 2]} m={matPlateforme()} t={2} />
    <Boite min={[4, -7, -22]} max={[22, 0, 2]} m={matPlateforme()} t={2} />
    <Boite min={[-4, -7, -6]} max={[4, 0, 2]} m={matPlateforme()} t={2} />
    <Boite min={[-4, -7, -22]} max={[4, 0, -14]} m={matPlateforme()} t={2} />
    {/* fond sombre du trou, 1 m plus bas que le dessus du pont */}
    <Boite min={[-3.98, -6.6, -13.98]} max={[3.98, -6.0, -6.02]} m={matTrou()} t={2} ombre={false} />
    {/* liseré sombre en haut des flancs (dépasse de 4 cm) */}
    <Boite min={[-12.04, -0.9, 1.96]} max={[22.04, -0.4, 2.04]} m={matSombre()} t={1} ombre={false} />
    <Boite min={[21.96, -0.9, -22.04]} max={[22.04, -0.4, 2.04]} m={matSombre()} t={1} ombre={false} />
    <Boite min={[-12.04, -0.9, -22.04]} max={[-11.96, -0.4, 2.04]} m={matSombre()} t={1} ombre={false} />
  </group>
);

export const Crawler: React.FC<{
  f: number;
  /** 0…1 : les chenilles défilent, léger tangage, gyrophares */
  roule?: number;
  /** distance parcourue (m), pour que les patins collent au sol ; par défaut f × CRAWLER.vitesse × roule */
  avance?: number;
  /** centre du crawler au sol (monde) */
  at?: V3;
  /** cap (rad) ; 0 = il avance vers +Z */
  yaw?: number;
  /** dessinés dans le repère du pas de tir, dessus de la plateforme à y = 0 (Fusee, TourOmbilicale…) */
  children?: React.ReactNode;
}> = ({ f, roule = 0, avance, at = [0, 0, 0], yaw = 0, children }) => {
  const av = avance ?? f * CRAWLER.vitesse * roule;
  const tang = roule * 0.0035 * Math.sin((f * 2 * Math.PI) / 75);
  const roulis = roule * 0.0025 * Math.sin((f * 2 * Math.PI) / 110 + 1);
  const bob = roule * 0.03 * Math.sin((f * 2 * Math.PI) / 37);
  const centresChenilles: [number, number][] = [];
  CRAWLER.trains.forEach(([tx, tz]) => {
    centresChenilles.push([tx - CRAWLER.ecartChenilles, tz], [tx + CRAWLER.ecartChenilles, tz]);
  });
  const [cpx, cpz] = CRAWLER.centrePasDeTir;
  return (
    <group position={at} rotation={[0, yaw, 0]}>
      {/* trains : chenilles (au sol, sans tangage) */}
      <Instances geo={geoPatin()} m={matPatin()} items={patinsChenilles(centresChenilles, av)} max={8 * N_PATINS} />
      {centresChenilles.map(([x, z]) => (
        <ChassisChenille key={`${x}${z}`} x={x} z={z} avance={av} />
      ))}
      {CRAWLER.trains.map(([tx, tz]) => (
        <group key={`${tx}${tz}`}>
          <Boite min={[tx - 2.6, 3.08, tz - 5.2]} max={[tx + 2.6, 3.7, tz + 5.2]} m={matSombre()} t={1} />
          {/* pilier (vérin) entre le train et le caisson */}
          <Boite min={[tx - 1.5, 3.6, tz - 1.5]} max={[tx + 1.5, 4.8 + bob, tz + 1.5]} m={matJaune()} t={1} />
          {[-1, 1].map((s) => (
            <mesh key={s} position={[tx + s * 2.0, 4.2, tz + s * 3]} castShadow>
              <cylinderGeometry args={[0.45, 0.45, 1.4, 12]} />
              <meshStandardMaterial color="#b9b6ae" roughness={0.3} metalness={0.6} />
            </mesh>
          ))}
        </group>
      ))}
      {/* caisson, pont, cabines et plateforme : tanguent ensemble */}
      <group position={[0, CRAWLER.hauteurPont + bob, 0]} rotation={[tang, 0, roulis]}>
        <group position={[0, -CRAWLER.hauteurPont, 0]}>
          <Boite min={[-20, 4.6, -17.5]} max={[20, 6.4, 17.5]} m={matCaisse()} t={1.5} />
          <Boite min={[-12, 3.75, -14]} max={[12, 4.65, 14]} m={matSombre()} t={1} />
          {/* moteurs et groupes électrogènes sous le caisson */}
          {[-6, 0, 6].map((x) => (
            <Boite key={x} min={[x - 2.2, 3.3, -6]} max={[x + 2.2, 3.8, 6]} m={matChassis()} t={1} />
          ))}
          <Cabine sx={1} sz={1} f={f} />
          <Cabine sx={-1} sz={-1} f={f} />
          {/* garde-corps jaunes sur le pourtour du pont */}
          {Array.from({ length: 21 }, (_, i) => -20 + i * 2).map((x) =>
            [-17.2, 17.2].map((z) => <Boite key={`${x}${z}`} min={[x - 0.08 + (x === -20 ? 0.3 : x === 20 ? -0.3 : 0), 6.4, z - 0.08]} max={[x + 0.08 + (x === -20 ? 0.3 : x === 20 ? -0.3 : 0), 7.5, z + 0.08]} m={matJaune()} t={1} ombre={false} />),
          )}
          {[-17.2, 17.2].map((z) => (
            <Boite key={z} min={[-19.75, 7.4, z - 0.1]} max={[19.75, 7.56, z + 0.1]} m={matJaune()} t={1} ombre={false} />
          ))}
          {/* cheminées d'échappement */}
          {[-18.4, 18.4].map((x) => (
            <mesh key={x} position={[x, 8.0, x > 0 ? -15 : 15]} castShadow>
              <cylinderGeometry args={[0.4, 0.45, 3.2, 10]} />
              <meshStandardMaterial color="#3c3e40" roughness={0.6} />
            </mesh>
          ))}
          {/* plateforme mobile + children dans le repère du pas de tir */}
          <group position={[-cpx, CRAWLER.hauteurPlateforme, -cpz]}>
            <Plateforme />
            {children}
          </group>
        </group>
      </group>
    </group>
  );
};
