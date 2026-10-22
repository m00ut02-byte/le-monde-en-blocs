import React from 'react';
import * as THREE from 'three';
import type { V3 } from '../../kit/camera';
import { pixelTexture } from '../../kit/textures';
import { hash2 } from '../../kit/noise';
import { mat, matPure, cubeUnite, clamp, lerp } from '../../wombat/objets/outils';
import { memoTex, rad } from '../../parachute/objets/outils';
import { grilleTexte, matTexte, ton } from '../decors/foire/commun';

// Accessoires de la vidéo 7 (Elmer McCurdy) : pièce « 1924 », cruche de whisky, sac du butin, revolver,
// pinceau géant, pince du légiste, truelle, petite lanterne de Mondo. Tous en blocs, fonctions pures des props.
// Notice : src/blocs/notices/foire-mccurdy.md

type Pose = { position?: V3; rotation?: V3; echelle?: number };
/** rotation = [x, y, z] en DEGRÉS (Euler d'ordre 'YXZ' : le lacet est le 2e nombre) */
const Pos: React.FC<Pose & { children: React.ReactNode }> = ({ position = [0, 0, 0], rotation = [0, 0, 0], echelle = 1, children }) => (
  <group position={position} rotation={[rad(rotation[0]), rad(rotation[1]), rad(rotation[2]), 'YXZ']} scale={echelle}>
    {children}
  </group>
);
const B: React.FC<{ at: V3; s: V3; c: string | THREE.Material; rot?: V3; ombre?: boolean; rug?: number; metal?: number; lueur?: number }> = ({ at, s, c, rot, ombre = true, rug, metal, lueur }) => (
  <mesh
    geometry={cubeUnite()}
    material={typeof c === 'string' ? mat(c, { rugosite: rug, metal, lueur }) : c}
    position={at}
    scale={s}
    rotation={rot ? [rad(rot[0]), rad(rot[1]), rad(rot[2]), 'YXZ'] : undefined}
    castShadow={ombre}
    receiveShadow
  />
);

/** Éclat en croix (4 branches + cœur), non éclairé, qui pulse avec u 0…1 (0 = rien). */
export const Eclat: React.FC<{ at?: V3; u: number; taille?: number; couleur?: string }> = ({ at = [0, 0, 0], u, taille = 0.1, couleur = '#fff6d0' }) => {
  if (u <= 0 || u >= 1) return null;
  const k = Math.sin(Math.PI * u);
  const s = taille * k;
  const m = matPure(couleur, 2.2);
  return (
    <group position={at} rotation={[0, 0, u * 1.2]}>
      <mesh geometry={cubeUnite()} material={m} scale={[s * 2.2, s * 0.14, s * 0.14]} />
      <mesh geometry={cubeUnite()} material={m} scale={[s * 0.14, s * 2.2, s * 0.14]} />
      <mesh geometry={cubeUnite()} material={m} scale={[s * 0.4, s * 0.4, s * 0.4]} rotation={[0, 0, Math.PI / 4]} />
    </group>
  );
};

// ——————————————————— Pièce ———————————————————
const texPiece = (annee: string, pile: boolean) =>
  memoTex(`mcpiece:${annee}:${pile}`, () => {
    const g = pile ? grilleTexte('ONE|CENT') : grilleTexte(annee);
    const W = 32, H = 32;
    const gw = g[0].length, gh = g.length;
    const k = Math.max(1, Math.floor(Math.min(26 / gw, 20 / gh)));
    const x0 = Math.floor((W - gw * k) / 2), y0 = Math.floor((H - gh * k) / 2) + (pile ? 0 : 2);
    return pixelTexture(W, H, (x, y) => {
      const dx = x - 15.5, dy = y - 15.5, r = Math.hypot(dx, dy);
      if (r > 16) return null;
      if (r > 14.6) return '#e8a35c';
      if (r > 13.6) return '#8f4a22';
      const gx = Math.floor((x - x0) / k), gy = Math.floor((y - y0) / k);
      if (g[gy]?.[gx]) return '#ffe0a8';
      // petit profil (haut de la face) côté année
      if (!pile && y < 9 && y > 3 && Math.abs(dx) < 3 + (y - 3) * 0.3) return '#c06a32';
      const n = hash2(x >> 1, y >> 1, 333);
      return ton('#b8622c', 0.92 + 0.16 * n);
    });
  });

export type PropsPiece = Pose & {
  /** année frappée (défaut « 1924 ») */
  annee?: string | number;
  /** 0…1 : éclat lumineux (un clin d'œil de lumière) */
  eclat?: number;
  /** diamètre en unités (défaut 0,03 : un « cent » un peu grossi pour être lisible) */
  diametre?: number;
};
/**
 * Pièce de cuivre en blocs (16 pans), face « 1924 » vers +Z, revers « ONE CENT » vers −Z. Origine au centre.
 * Gros plan : `diametre` réel 0,03 et caméra à ≈ 0,12, ou `echelle` pour la grossir.
 */
export const Piece: React.FC<PropsPiece> = ({ annee = 1924, eclat = 0, diametre = 0.03, ...pose }) => {
  const face = texPiece(String(annee), false), dos = texPiece(String(annee), true);
  const r = diametre / 2, ep = diametre * 0.12;
  const tranche = mat('#a85a2a', { rugosite: 0.35, metal: 0.75 });
  return (
    <Pos {...pose}>
      <mesh rotation={[Math.PI / 2, 0, 0]} material={tranche} castShadow receiveShadow>
        <cylinderGeometry args={[r * 0.995, r * 0.995, ep, 16, 1, false]} />
      </mesh>
      <mesh position={[0, 0, ep / 2 + 0.0002]} material={matTexte(face, 0.04, 0.45)} scale={[diametre, diametre, 1]}>
        <planeGeometry args={[1, 1]} />
      </mesh>
      <mesh position={[0, 0, -ep / 2 - 0.0002]} rotation={[0, Math.PI, 0]} material={matTexte(dos, 0.04, 0.45)} scale={[diametre, diametre, 1]}>
        <planeGeometry args={[1, 1]} />
      </mesh>
      <Eclat at={[r * 0.55, r * 0.55, ep]} u={eclat} taille={diametre * 0.45} />
      {eclat > 0 && eclat < 1 ? <pointLight position={[0, 0, r * 2]} color="#ffd890" intensity={0.08 * Math.sin(Math.PI * eclat)} distance={0.3} decay={2} /> : null}
    </Pos>
  );
};

// ——————————————————— Cruche ———————————————————
export const CRUCHE = { hauteur: 0.34, anse: [0.11, 0.25, 0] as V3, goulot: [0, 0.33, 0] as V3 };
/** Cruche de whisky en grès (bas brun, haut crème, « XXX »), 0,34 de haut. Origine au centre du fond ; anse vers +X. */
export const Cruche: React.FC<Pose & { marque?: boolean }> = ({ marque = true, ...pose }) => {
  const creme = '#e9dcbc', brun = '#7a4a28';
  const xxx = memoTex('mccruche', () =>
    pixelTexture(13, 5, (x, y) => {
      const lx = x - 1, k = lx % 4;
      return y >= 1 && y <= 3 && lx >= 0 && lx < 12 && k < 3 && (k === y - 1 || k === 3 - y) ? '#3a2416' : creme;
    }),
  );
  return (
    <Pos {...pose}>
      <B at={[0, 0.06, 0]} s={[0.2, 0.12, 0.2]} c={brun} rug={0.4} />
      <B at={[0, 0.17, 0]} s={[0.22, 0.12, 0.22]} c={creme} rug={0.4} />
      <B at={[0, 0.245, 0]} s={[0.17, 0.04, 0.17]} c={creme} rug={0.4} />
      <B at={[0, 0.28, 0]} s={[0.1, 0.04, 0.1]} c={brun} rug={0.4} />
      <B at={[0, 0.315, 0]} s={[0.06, 0.04, 0.06]} c="#b88a5a" rug={0.9} />
      {/* anse */}
      <B at={[0.115, 0.255, 0]} s={[0.04, 0.03, 0.035]} c={brun} rug={0.4} />
      <B at={[0.135, 0.21, 0]} s={[0.03, 0.08, 0.035]} c={brun} rug={0.4} />
      {marque ? (
        <mesh position={[0, 0.17, 0.1105]} material={mat('#ffffff', { map: xxx, rugosite: 0.5 })} scale={[0.14, 0.075, 1]}>
          <planeGeometry args={[1, 1]} />
        </mesh>
      ) : null}
    </Pos>
  );
};

// ——————————————————— Sac du butin ———————————————————
/** Petit sac de toile noué, « $ » imprimé face +Z, 0,26 de haut. Origine au centre du fond. `REPERE_SAC.prise` = le nœud. */
export const REPERE_SAC = { prise: [0, 0.25, 0] as V3 };
export const SacButin: React.FC<Pose & { f?: number }> = ({ f = 0, ...pose }) => {
  const toile = '#c9ad7c';
  const dollar = memoTex('mcdollar', () => {
    const g = ['.##.', '####', '#.#.', '####', '.#.#', '####', '.##.'];
    return pixelTexture(6, 9, (x, y) => (g[y - 1]?.[x - 1] === '#' ? '#5a3a1a' : toile));
  });
  const bal = Math.sin(f * 0.25) * 4;
  return (
    <Pos {...pose}>
      <group rotation={[0, 0, rad(bal)]}>
        <B at={[0, 0.06, 0]} s={[0.2, 0.12, 0.17]} c={toile} />
        <B at={[0, 0.14, 0]} s={[0.17, 0.06, 0.15]} c={ton(toile, 1.04)} />
        <B at={[0, 0.19, 0]} s={[0.08, 0.04, 0.07]} c={ton(toile, 0.9)} />
        <B at={[0, 0.205, 0]} s={[0.095, 0.02, 0.085]} c="#7a3a22" />
        <B at={[-0.02, 0.235, 0]} s={[0.05, 0.04, 0.05]} c={toile} rot={[0, 0, 20]} />
        <B at={[0.025, 0.235, 0]} s={[0.05, 0.035, 0.05]} c={toile} rot={[0, 0, -25]} />
        <mesh position={[0, 0.075, 0.0855]} material={mat('#ffffff', { map: dollar, rugosite: 0.9 })} scale={[0.075, 0.105, 1]}>
          <planeGeometry args={[1, 1]} />
        </mesh>
      </group>
    </Pos>
  );
};

// ——————————————————— Revolver ———————————————————
/** Origine = la prise (milieu de la crosse) ; canon vers +Z, haut +Y ; 0,3 de long. `REPERES_REVOLVER.bouche` = bout du canon. */
export const REPERES_REVOLVER = { prise: [0, 0, 0] as V3, bouche: [0, 0.075, 0.24] as V3 };
export const Revolver: React.FC<Pose & { chien?: number }> = ({ chien = 0, ...pose }) => {
  const acier = mat('#5c6068', { rugosite: 0.35, metal: 0.85 });
  const bois = '#6a3c1e';
  return (
    <Pos {...pose}>
      <B at={[0, -0.02, -0.015]} s={[0.032, 0.1, 0.045]} c={bois} rot={[-14, 0, 0]} />
      <B at={[0, 0.04, 0.0]} s={[0.034, 0.035, 0.07]} c={acier} />
      <B at={[0, 0.062, 0.045]} s={[0.044, 0.044, 0.06]} c={acier} />
      <B at={[0, 0.075, 0.16]} s={[0.022, 0.024, 0.17]} c={acier} />
      <B at={[0, 0.092, 0.235]} s={[0.008, 0.012, 0.01]} c={acier} />
      <B at={[0, 0.088, -0.022 - chien * 0.01]} s={[0.012, 0.03, 0.014]} c={acier} rot={[-25 - chien * 30, 0, 0]} />
      {/* pontet */}
      <B at={[0, 0.005, 0.035]} s={[0.008, 0.008, 0.045]} c={acier} />
      <B at={[0, 0.02, 0.056]} s={[0.008, 0.03, 0.008]} c={acier} />
    </Pos>
  );
};

// ——————————————————— Pinceau géant ———————————————————
export const PINCEAU_GEANT = { longueur: 1.5, prise: [0, 0.15, 0] as V3, pointe: [0, 1.5, 0] as V3, largeur: 0.46 };
/**
 * Pinceau géant de peintre en décors (1,5 de long), axe +Y, poils en haut, plat dans le plan XY.
 * `peinture` 0…1 : la couleur gagne les poils ; `gouttes` + `f` : gouttes qui tombent de la pointe.
 */
export const PinceauGeant: React.FC<Pose & { peinture?: number; couleur?: string; f?: number; gouttes?: boolean; flexion?: number }> = ({
  peinture = 1, couleur = '#ff7a12', f = 0, gouttes = true, flexion = 0, ...pose
}) => {
  const bois = '#b8783e', virole = mat('#c9ccd2', { rugosite: 0.3, metal: 0.8 });
  const poils = '#e9d9b4';
  const L = PINCEAU_GEANT.largeur;
  const n = 7;
  const lueur = 0.35;
  return (
    <Pos {...pose}>
      <B at={[0, 0.42, 0]} s={[0.07, 0.84, 0.06]} c={bois} rug={0.6} />
      <B at={[0, 0.03, 0]} s={[0.09, 0.06, 0.07]} c={ton(bois, 0.8)} rug={0.6} />
      <B at={[0, 0.88, 0]} s={[0.1, 0.08, 0.07]} c={ton(bois, 1.1)} rug={0.5} />
      <mesh geometry={cubeUnite()} material={virole} position={[0, 0.99, 0]} scale={[L, 0.16, 0.12]} castShadow />
      {Array.from({ length: n }, (_, i) => {
        const x = ((i + 0.5) / n - 0.5) * L;
        const hl = 0.42 + 0.04 * hash2(i, 1, 51);
        const bend = flexion * (0.6 + 0.4 * hash2(i, 2, 52));
        const peint = clamp(peinture * 1.4 - hash2(i, 3, 53) * 0.4);
        const hp = hl * peint;
        return (
          <group key={i} position={[x, 1.07, 0]} rotation={[rad(bend * 25), 0, 0]}>
            <B at={[0, (hl - hp) / 2, 0]} s={[L / n + 0.004, hl - hp, 0.1]} c={poils} rug={0.95} />
            {hp > 0.002 ? <B at={[0, hl - hp / 2, 0]} s={[L / n + 0.006, hp, 0.105]} c={couleur} rug={0.4} lueur={lueur} /> : null}
          </group>
        );
      })}
      {gouttes && peinture > 0.3
        ? [0, 1, 2].map((k) => {
            const per = 26, t = ((f + k * 9) % per) / per;
            const x = (hash2(Math.floor((f + k * 9) / per), k, 54) - 0.5) * L * 0.8;
            return <B key={'g' + k} at={[x, 1.48 - 0.9 * t * t - 0.02, 0]} s={[0.035, 0.05 + 0.03 * t, 0.035]} c={couleur} lueur={lueur} ombre={false} />;
          })
        : null}
    </Pos>
  );
};

// ——————————————————— Pince ———————————————————
export const PINCE = { longueur: 0.2, prise: [0, 0, 0] as V3, bec: [0, 0, 0.2] as V3 };
/** Pince de légiste (brucelles), 0,2 de long : origine à la prise, becs vers +Z ; `serre` 0…1 ferme les branches. */
export const Pince: React.FC<Pose & { serre?: number }> = ({ serre = 0, ...pose }) => {
  const acier = mat('#c8ced6', { rugosite: 0.25, metal: 0.9 });
  const ang = lerp(7, 0.6, clamp(serre));
  return (
    <Pos {...pose}>
      <B at={[0, 0, -0.03]} s={[0.014, 0.014, 0.03]} c={acier} />
      {[1, -1].map((s) => (
        <group key={s} position={[0, 0, -0.02]} rotation={[0, rad(s * ang), 0]}>
          <B at={[0, 0, 0.1]} s={[0.008, 0.012, 0.2]} c={acier} />
          <B at={[s * -0.004, 0, 0.198]} s={[0.006, 0.01, 0.012]} c={acier} />
        </group>
      ))}
    </Pos>
  );
};

// ——————————————————— Truelle ———————————————————
export const TRUELLE = { prise: [0, 0, 0] as V3, lame: [0, -0.13, 0.17] as V3 };
/** Truelle de maçon : origine au milieu du manche (bois), lame plate horizontale en dessous, pointe vers +Z. */
export const Truelle: React.FC<Pose & { beton?: number }> = ({ beton = 0, ...pose }) => {
  const acier = mat('#aeb4bb', { rugosite: 0.3, metal: 0.85 });
  return (
    <Pos {...pose}>
      <B at={[0, 0, 0]} s={[0.04, 0.04, 0.13]} c="#9a5a2a" rug={0.6} />
      <B at={[0, -0.045, 0.07]} s={[0.012, 0.09, 0.012]} c={acier} rot={[-25, 0, 0]} />
      {/* lame en losange : gradins */}
      <B at={[0, -0.13, 0.11]} s={[0.17, 0.008, 0.07]} c={acier} />
      <B at={[0, -0.13, 0.17]} s={[0.12, 0.008, 0.05]} c={acier} />
      <B at={[0, -0.13, 0.215]} s={[0.065, 0.008, 0.04]} c={acier} />
      <B at={[0, -0.13, 0.25]} s={[0.025, 0.008, 0.03]} c={acier} />
      {beton > 0 ? <B at={[0.02, -0.123, 0.13]} s={[0.1 * beton, 0.008, 0.06]} c="#9b9b96" /> : null}
    </Pos>
  );
};

// ——————————————————— Lanterne ———————————————————
export const LANTERNE = { hauteur: 0.34, anneau: [0, 0, 0] as V3, flamme: [0, -0.2, 0] as V3 };
/**
 * Petite lanterne-tempête (0,34 de haut) : origine = l'anneau du haut (elle PEND dessous et se balance avec `f`),
 * flamme qui vacille, lumière orange (`lumiere` = intensité, 0 = éteinte). `balance` 0…1 règle l'amplitude.
 */
export const Lanterne: React.FC<Pose & { f?: number; lumiere?: number; balance?: number; couleur?: string }> = ({ f = 0, lumiere = 1, balance = 1, couleur = '#c23a22', ...pose }) => {
  const metal = mat(couleur, { rugosite: 0.45, metal: 0.5 });
  const fer = mat('#2c2826', { rugosite: 0.5, metal: 0.6 });
  const vitre = mat('#ffe2a0', { rugosite: 0.1, opacite: 0.28, lueur: 0.4 * lumiere });
  const sw = balance * (Math.sin(f * 0.17) * 7 + Math.sin(f * 0.43 + 1) * 2);
  const vac = 0.85 + 0.15 * Math.sin(f * 0.9) * Math.sin(f * 0.37 + 2) + 0.05 * hash2(f, 0, 61);
  return (
    <Pos {...pose}>
      <group rotation={[rad(sw * 0.4), 0, rad(sw)]}>
        <mesh geometry={cubeUnite()} material={fer} position={[0, -0.01, 0]} scale={[0.07, 0.015, 0.015]} />
        <mesh geometry={cubeUnite()} material={fer} position={[-0.035, -0.03, 0]} scale={[0.012, 0.05, 0.012]} />
        <mesh geometry={cubeUnite()} material={fer} position={[0.035, -0.03, 0]} scale={[0.012, 0.05, 0.012]} />
        <mesh geometry={cubeUnite()} material={metal} position={[0, -0.065, 0]} scale={[0.09, 0.03, 0.09]} castShadow />
        <mesh geometry={cubeUnite()} material={metal} position={[0, -0.09, 0]} scale={[0.13, 0.025, 0.13]} castShadow />
        <mesh geometry={cubeUnite()} material={vitre} position={[0, -0.18, 0]} scale={[0.115, 0.15, 0.115]} renderOrder={5} />
        {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b], i) => (
          <mesh key={i} geometry={cubeUnite()} material={fer} position={[a * 0.058, -0.18, b * 0.058]} scale={[0.014, 0.16, 0.014]} castShadow />
        ))}
        <mesh geometry={cubeUnite()} material={metal} position={[0, -0.27, 0]} scale={[0.14, 0.04, 0.14]} castShadow />
        <mesh geometry={cubeUnite()} material={metal} position={[0, -0.305, 0]} scale={[0.11, 0.03, 0.11]} castShadow />
        {lumiere > 0 ? (
          <>
            <mesh geometry={cubeUnite()} material={matPure('#ffb23a', 3 * lumiere)} position={[0, -0.2, 0]} scale={[0.035, 0.05 * vac, 0.035]} />
            <mesh geometry={cubeUnite()} material={matPure('#fff2b0', 3.6 * lumiere)} position={[0, -0.185 + 0.012 * vac, 0]} scale={[0.018, 0.035 * vac, 0.018]} />
            <pointLight position={[0, -0.18, 0]} color="#ffa64a" intensity={1.4 * lumiere * vac} distance={3} decay={1.6} />
          </>
        ) : null}
      </group>
    </Pos>
  );
};
