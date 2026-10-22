import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { V3 } from '../../kit/camera';
import { Box, Joint } from '../../kit/rig';
import { rnd } from '../../kit/textures';
import { G } from './poses';
import type { Pose } from './poses';
import { equipementPlongee, grainPlongee } from './plongeurTextures';

// Équipement des plongeurs de la vidéo 9 (masque à vitre claire, détendeur, bouteille, palmes) et leurs objets
// (Lampe à faisceau visible, AppareilPhoto à flash, Rateau, Bulles). Unités du Humain (1 = 1 m ; le Humain se pose dans
// un groupe scale={10} dans la vidéo 9). Les objets tenus sont dessinés par le Humain d'après `plo` (pose) ; ils sont
// aussi exportés seuls (src/blocs/poissonglobe/objets/Accessoires.tsx).

const T = G.tete;
const [TW, TH, TD] = G.torse;
const [JW] = G.jambe;

/** Point du détendeur dans le repère de la tête (centre de la tête) : les bulles partent de là. */
export const DETENDEUR_LOCAL: V3 = [-0.15, -0.17, T / 2 + 0.07];
/** Sortie des bulles (repère de la tête) : sur le côté de la tête, pour qu'elles ne passent pas devant la vitre. */
export const BULLES_LOCAL: V3 = [-0.4, -0.12, 0.1];

export type ExtraPlongee = {
  /** image locale du geste (anime les bulles) */
  f: number;
  /** flexion des palmes (degrés) [gauche, droite] */
  palmes?: [number, number];
  lampe?: { de: V3; dir: V3; allume?: number };
  appareil?: { at: V3; dir: V3; flash: number };
  rateau?: { de: V3; vers: V3 };
  /** bulles du détendeur : `periode` entre deux expirations (0 = aucune), `vit` = vitesse d'avance du nageur (les bulles restent en arrière), bouffées ponctuelles */
  bulles?: { de?: V3; periode: number; vit?: number; bouffees?: { f: number; n: number }[] };
};
export type PosePlongee = Pose & { plo?: ExtraPlongee };

const NOIR = '#14181e';
const SILICONE = '#1f262f';
const GRIS = '#8d96a1';

// ——— Matières partagées ———
let mats: Record<string, THREE.Material> | null = null;
function M() {
  if (mats) return mats;
  mats = {
    vitre: new THREE.MeshStandardMaterial({ color: '#cfefff', transparent: true, opacity: 0.14, roughness: 0.05, metalness: 0.1, depthWrite: false }),
    reflet: new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false }),
    jupe: new THREE.MeshStandardMaterial({ color: '#2a3542', transparent: true, opacity: 0.8, roughness: 0.4 }),
    bulle: new THREE.MeshStandardMaterial({ color: '#e9fbff', emissive: '#8fe6ff', emissiveIntensity: 0.45, transparent: true, opacity: 0.72, roughness: 0.08, depthWrite: false }),
    lentille: new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff4d8').multiplyScalar(3), toneMapped: false }),
    ecran: new THREE.MeshBasicMaterial({ color: new THREE.Color('#7fe8ff').multiplyScalar(1.4), toneMapped: false }),
    dome: new THREE.MeshStandardMaterial({ color: '#2b4a66', roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.85 }),
  };
  return mats;
}

// ——— Tête : masque + détendeur (dans le repère de la tête, centre de la tête) ———
export const MasquePlongee: React.FC<{ cle: string }> = ({ cle }) => {
  const eq = equipementPlongee(cle);
  const cadre = grainPlongee('cadre' + cle, eq.bande);
  const m = M();
  const z = T / 2 + 0.03;
  return (
    <>
      {/* cadre coloré autour de la vitre */}
      <Box size={[0.52, 0.05, 0.07]} at={[0, 0.17, z]} skin={cadre} />
      <Box size={[0.52, 0.045, 0.07]} at={[0, -0.075, z]} skin={cadre} />
      {[1, -1].map((sx) => (
        <Box key={sx} size={[0.05, 0.29, 0.07]} at={[sx * 0.235, 0.048, z]} skin={cadre} />
      ))}
      <Box size={[0.03, 0.2, 0.06]} at={[0, 0.06, z]} color={SILICONE} />
      {/* vitre claire : les yeux restent lisibles */}
      <mesh position={[0, 0.048, z + 0.02]} material={m.vitre} renderOrder={3}>
        <boxGeometry args={[0.42, 0.2, 0.012]} />
      </mesh>
      <mesh position={[-0.13, 0.1, z + 0.03]} rotation={[0, 0, 0.6]} material={m.reflet} renderOrder={4}>
        <planeGeometry args={[0.03, 0.12]} />
      </mesh>
      <mesh position={[0.12, 0.08, z + 0.03]} rotation={[0, 0, 0.6]} material={m.reflet} renderOrder={4}>
        <planeGeometry args={[0.015, 0.07]} />
      </mesh>
      {/* poche du nez */}
      <mesh position={[0, -0.075, T / 2 + 0.045]} material={m.jupe}>
        <boxGeometry args={[0.13, 0.1, 0.07]} />
      </mesh>
      {/* sangle autour de la tête */}
      {[1, -1].map((sx) => (
        <Box key={'s' + sx} size={[0.025, 0.07, T + 0.01]} at={[sx * (T / 2 + 0.012), 0.06, 0]} color={SILICONE} />
      ))}
      <Box size={[T + 0.05, 0.07, 0.025]} at={[0, 0.06, -T / 2 - 0.012]} color={SILICONE} />
      {/* détendeur au coin de la bouche, flexible qui part vers la bouteille */}
      <Box size={[0.13, 0.12, 0.09]} at={[DETENDEUR_LOCAL[0], DETENDEUR_LOCAL[1], DETENDEUR_LOCAL[2] - 0.03]} color={NOIR} />
      <Box size={[0.07, 0.07, 0.02]} at={[DETENDEUR_LOCAL[0] - 0.015, DETENDEUR_LOCAL[1], DETENDEUR_LOCAL[2] + 0.025]} color={eq.palme} />
      <Box size={[0.05, 0.05, 0.36]} at={[DETENDEUR_LOCAL[0] - 0.12, DETENDEUR_LOCAL[1] - 0.06, 0.12]} color={NOIR} />
    </>
  );
};

// ——— Buste : bouteille (et l'appareil sur la poitrine du photographe quand il ne le tient pas) ———
export const BustePlongee: React.FC<{ cle: string; appareilTenu: boolean }> = ({ cle, appareilTenu }) => {
  const eq = equipementPlongee(cle);
  const b = grainPlongee('bt' + cle, eq.bouteille);
  const zb = -TD / 2 - 0.14;
  return (
    <>
      <Box size={[0.3, 0.62, 0.28]} at={[0, TH / 2 + 0.02, zb]} skin={b} />
      <Box size={[0.32, 0.05, 0.3]} at={[0, TH / 2 - 0.16, zb]} color={NOIR} />
      <Box size={[0.32, 0.05, 0.3]} at={[0, TH / 2 + 0.16, zb]} color={NOIR} />
      <Box size={[0.12, 0.1, 0.12]} at={[0, TH / 2 + 0.38, zb]} color={GRIS} />
      <Box size={[0.2, 0.07, 0.08]} at={[0, TH / 2 + 0.44, zb]} color="#5d6670" />
      {cle.startsWith('photographe') && !appareilTenu ? (
        <group position={[0, TH * 0.42, TD / 2 + 0.1]} scale={0.8}>
          <AppareilPhoto flash={0} />
        </group>
      ) : null}
    </>
  );
};

// ——— Palme (dans le repère de la cheville) ———
export const PalmePlongee: React.FC<{ cle: string; flex?: number }> = ({ cle, flex = 0 }) => {
  const eq = equipementPlongee(cle);
  const lame = grainPlongee('lm' + cle, [eq.palme, new THREE.Color(eq.palme).multiplyScalar(0.85).getStyle(), new THREE.Color(eq.palme).lerp(new THREE.Color('#ffffff'), 0.2).getStyle()]);
  return (
    <Joint at={[0, -0.02, 0.18]} rot={[flex * 0.5, 0, 0]}>
      <Box size={[JW + 0.06, 0.03, 0.36]} at={[0, 0, 0.17]} skin={lame} />
      {[1, -1].map((sx) => (
        <Box key={sx} size={[0.03, 0.045, 0.36]} at={[sx * ((JW + 0.06) / 2), 0, 0.17]} color={NOIR} />
      ))}
      <Joint at={[0, 0, 0.35]} rot={[flex * 0.6, 0, 0]}>
        <Box size={[JW + 0.14, 0.022, 0.34]} at={[0, 0, 0.16]} skin={lame} />
        {[1, -1].map((sx) => (
          <Box key={sx} size={[0.03, 0.035, 0.34]} at={[sx * ((JW + 0.14) / 2), 0, 0.16]} color={NOIR} />
        ))}
      </Joint>
    </Joint>
  );
};

// ——— Lampe : origine = poignée, faisceau le long de +Z ———
const faisceauMats = new Map<string, THREE.ShaderMaterial>();
function faisceauMat(couleur: string, force: number) {
  const k = couleur + Math.round(force * 40);
  let m = faisceauMats.get(k);
  if (!m) {
    m = new THREE.ShaderMaterial({
      uniforms: { c: { value: new THREE.Color(couleur) }, k: { value: force } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 c; uniform float k; varying vec2 vUv; void main(){ float a = pow(clamp(vUv.y, 0.001, 1.0), 2.2) * k; a = clamp(a, 0.0, 1.0); gl_FragColor = vec4(c * a, a); }',
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    faisceauMats.set(k, m);
  }
  return m;
}
export type LampeProps = {
  /** 0 = éteinte … 1 = allumée */
  allume?: number;
  /** longueur du faisceau visible (unités locales ; 3,5 = 3,5 m sous un Humain) */
  portee?: number;
  /** demi-ouverture du faisceau (degrés) */
  ouverture?: number;
  couleur?: string;
  /** éclaire aussi la scène (projecteur) ; false = seulement le faisceau visible */
  lumiere?: boolean;
  /** intensité du projecteur */
  intensite?: number;
};
export const Lampe: React.FC<LampeProps> = ({ allume = 1, portee = 3.5, ouverture = 13, couleur = '#fff1cf', lumiere = true, intensite = 8 }) => {
  const m = M();
  const cible = useMemo(() => new THREE.Object3D(), []);
  const r = Math.tan((ouverture * Math.PI) / 180) * portee;
  return (
    <>
      <Box size={[0.07, 0.07, 0.2]} at={[0, 0, 0]} color="#2a2f37" />
      <Box size={[0.1, 0.1, 0.07]} at={[0, 0, 0.12]} color="#e0a52a" />
      {allume > 0.02 ? (
        <>
          <mesh position={[0, 0, 0.158]} material={m.lentille}>
            <boxGeometry args={[0.075, 0.075, 0.01]} />
          </mesh>
          <mesh position={[0, 0, 0.16 + portee / 2]} rotation={[-Math.PI / 2, 0, 0]} material={faisceauMat(couleur, 0.32 * allume)} renderOrder={5}>
            <coneGeometry args={[r, portee, 20, 1, true]} />
          </mesh>
          <mesh position={[0, 0, 0.16 + portee * 0.3]} rotation={[-Math.PI / 2, 0, 0]} material={faisceauMat(couleur, 0.4 * allume)} renderOrder={5}>
            <coneGeometry args={[r * 0.35, portee * 0.6, 14, 1, true]} />
          </mesh>
          {lumiere ? (
            <>
              <primitive object={cible} position={[0, 0, 4]} />
              <spotLight position={[0, 0, 0.17]} target={cible} angle={(ouverture * 1.6 * Math.PI) / 180} penumbra={0.7} intensity={intensite * allume} distance={0} decay={0} color={couleur} />
            </>
          ) : null}
        </>
      ) : null}
    </>
  );
};

// ——— Appareil photo à caisson : origine = centre du caisson, objectif vers +Z ———
export const AppareilPhoto: React.FC<{ flash?: number; lumiere?: boolean }> = ({ flash = 0, lumiere = true }) => {
  const m = M();
  const fl = Math.max(0, Math.min(1, flash));
  const flashMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), []);
  flashMat.color.set('#d8e4ec').lerp(new THREE.Color('#ffffff'), fl).multiplyScalar(1 + 5 * fl);
  return (
    <>
      <Box size={[0.3, 0.2, 0.16]} color="#1b2027" />
      <Box size={[0.32, 0.04, 0.18]} at={[0, 0.1, 0]} color="#3a434e" />
      {[1, -1].map((sx) => (
        <React.Fragment key={sx}>
          <Box size={[0.05, 0.17, 0.06]} at={[sx * 0.19, -0.02, 0]} color={NOIR} />
          {/* bras articulé et torche de flash */}
          <Box size={[0.03, 0.2, 0.03]} at={[sx * 0.22, 0.17, 0]} color={GRIS} />
          <Box size={[0.12, 0.03, 0.03]} at={[sx * 0.27, 0.27, 0]} color={GRIS} />
          <Box size={[0.1, 0.1, 0.09]} at={[sx * 0.33, 0.27, 0.04]} color="#2a2f37" />
          <mesh position={[sx * 0.33, 0.27, 0.088]} material={flashMat}>
            <boxGeometry args={[0.08, 0.08, 0.01]} />
          </mesh>
        </React.Fragment>
      ))}
      {/* hublot de l'objectif, écran au dos */}
      <mesh position={[0, -0.01, 0.12]} material={m.dome}>
        <boxGeometry args={[0.15, 0.15, 0.08]} />
      </mesh>
      <Box size={[0.17, 0.03, 0.03]} at={[0, -0.01 + 0.085, 0.12]} color={NOIR} />
      <mesh position={[0, 0.0, -0.083]} material={m.ecran}>
        <boxGeometry args={[0.15, 0.09, 0.008]} />
      </mesh>
      {fl > 0.02 ? (
        <>
          {[1, -1].map((sx) => (
            <mesh key={sx} position={[sx * 0.33, 0.27, 0.16]} material={flashMat} scale={0.03 + 0.09 * fl}>
              <sphereGeometry args={[1, 10, 8]} />
            </mesh>
          ))}
          {lumiere ? <pointLight position={[0, 0.27, 0.5]} intensity={3 * fl} distance={0} decay={0} color="#ffffff" /> : null}
        </>
      ) : null}
    </>
  );
};

// ——— Râteau : origine = la tête du râteau (au sable), manche le long de +Y ———
export const Rateau: React.FC<{ longueur?: number }> = ({ longueur = 1.5 }) => {
  const bois = grainPlongee('rbois', ['#a87444', '#9a683b', '#b47f4e']);
  return (
    <>
      <Box size={[0.045, longueur, 0.045]} at={[0, longueur / 2, 0]} skin={bois} />
      <Box size={[0.5, 0.06, 0.07]} at={[0, 0.03, 0]} color="#2fae4a" />
      <Box size={[0.1, 0.1, 0.07]} at={[0, 0.09, 0]} color="#2fae4a" />
      {Array.from({ length: 8 }, (_, i) => (
        <Box key={i} size={[0.025, 0.1, 0.025]} at={[-0.22 + (i * 0.44) / 7, -0.03, 0.03]} color="#268f3d" />
      ))}
    </>
  );
};

// ——— Bulles : des cubes clairs qui montent en zigzag et grossissent ———
export type BullesProps = {
  /** image (locale) */
  f: number;
  /** point d'émission */
  de?: V3;
  /** images entre deux expirations (grappes de 3 à 6 bulles) ; 0 = pas d'émission régulière */
  periode?: number;
  /** émission continue (1 bulle toutes les `continu` images) au lieu de grappes */
  continu?: number;
  /** bouffées ponctuelles : `n` bulles à l'image `f` */
  bouffees?: { f: number; n: number }[];
  /** vitesse de montée (unités par image) */
  montee?: number;
  /** taille d'une bulle (unités) */
  taille?: number;
  /** durée de vie (images) */
  vie?: number;
  /** dérive par image (ex. [0, 0, −v] pour un nageur qui avance de v le long de +Z) */
  derive?: V3;
  graine?: string;
  /** fonction de position de la source à l'image e (prioritaire sur `de`) : pour un objet qui file */
  source?: (e: number) => V3;
};
export const Bulles: React.FC<BullesProps> = ({ f, de = [0, 0, 0], periode = 60, continu, bouffees = [], montee = 0.03, taille = 0.05, vie = 55, derive = [0, 0, 0], graine = 'b', source }) => {
  const m = M();
  const em: { e: number; k: number }[] = [];
  if (continu && continu > 0) {
    for (let e = Math.floor((f - vie) / continu) * continu; e <= f; e += continu) if (e >= 0 || source) em.push({ e, k: e });
  } else if (periode > 0) {
    const off = Math.floor(rnd(graine, 1, 2) * periode);
    for (let c = Math.floor((f - vie - off) / periode); c * periode + off <= f; c++) {
      const n = 3 + Math.floor(rnd(graine + 'n', c, 0) * 4);
      for (let i = 0; i < n; i++) em.push({ e: c * periode + off + i * 2 + Math.floor(rnd(graine, c, i) * 2), k: c * 31 + i });
    }
  }
  bouffees.forEach((b, j) => {
    for (let i = 0; i < b.n; i++) em.push({ e: b.f + Math.floor(i * 0.6), k: 1000 + j * 97 + i });
  });
  return (
    <>
      {em.map(({ e, k }) => {
        const a = f - e;
        if (a < 0 || a >= vie - 0.5) return null;
        const r1 = rnd(graine + 'x', k, 3), r2 = rnd(graine + 'z', k, 5), r3 = rnd(graine + 's', k, 7);
        const s0 = source ? source(e) : de;
        const s = taille * (0.6 + 0.9 * r3) * (1 + a / vie * 0.6) * (a > vie - 6 ? (vie - a) / 6 : 1);
        const x = s0[0] + derive[0] * a + (r1 - 0.5) * taille * 2 + Math.sin(a * 0.35 + k) * taille * 0.8;
        const z = s0[2] + derive[2] * a + (r2 - 0.5) * taille * 2 + Math.cos(a * 0.3 + k) * taille * 0.8;
        const y = s0[1] + derive[1] * a + montee * a * (0.8 + 0.5 * r3) + 0.0004 * a * a;
        return (
          <mesh key={k} position={[x, y, z]} rotation={[a * 0.1, a * 0.13 + k, 0]} material={m.bulle} scale={s} renderOrder={6}>
            <boxGeometry args={[1, 1, 1]} />
          </mesh>
        );
      })}
    </>
  );
};

// ——— Ce que le Humain dessine d'après la pose (repère de l'action qui avance) ———
const _mm = new THREE.Matrix4();
const _o = new THREE.Vector3();
const _hy = new THREE.Vector3(0, 1, 0);
function quatVers(dir: V3, haut: V3 = [0, 1, 0]): THREE.Quaternion {
  const d = new THREE.Vector3(...dir).normalize();
  const h = new THREE.Vector3(...haut);
  if (Math.abs(d.dot(h)) > 0.98) h.set(0, 0, 1);
  _mm.lookAt(d, _o.set(0, 0, 0), h);
  return new THREE.Quaternion().setFromRotationMatrix(_mm);
}
function quatAxeY(dir: V3): THREE.Quaternion {
  return new THREE.Quaternion().setFromUnitVectors(_hy, new THREE.Vector3(...dir).normalize());
}
export const ObjetsPlongee: React.FC<{ plo: ExtraPlongee; graine: string }> = ({ plo, graine }) => (
  <>
    {plo.lampe ? (
      <group position={plo.lampe.de} quaternion={quatVers(plo.lampe.dir)}>
        <Lampe allume={plo.lampe.allume ?? 1} />
      </group>
    ) : null}
    {plo.appareil ? (
      <group position={plo.appareil.at} quaternion={quatVers(plo.appareil.dir)}>
        <AppareilPhoto flash={plo.appareil.flash} />
      </group>
    ) : null}
    {plo.rateau ? (
      <group position={plo.rateau.de} quaternion={quatAxeY([plo.rateau.vers[0] - plo.rateau.de[0], plo.rateau.vers[1] - plo.rateau.de[1], plo.rateau.vers[2] - plo.rateau.de[2]])}>
        <Rateau longueur={Math.hypot(plo.rateau.vers[0] - plo.rateau.de[0], plo.rateau.vers[1] - plo.rateau.de[1], plo.rateau.vers[2] - plo.rateau.de[2])} />
      </group>
    ) : null}
    {plo.bulles && plo.bulles.de ? (
      <Bulles f={plo.f} de={plo.bulles.de} periode={plo.bulles.periode} bouffees={plo.bulles.bouffees} derive={[0, 0, -(plo.bulles.vit ?? 0)]} graine={graine} />
    ) : null}
  </>
);
