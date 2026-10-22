import React from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { Bloc, Blocs, BlocsFondus, CAMP, clamp01, hh, lisse, memo, mix, noise, texHalo } from './outils';

// FEU DE CAMP en blocs : cercle de pierres, bûches croisées « façon Minecraft », lit de cendres ; allumage progressif
// (fumée seule → braises → flammes qui dansent), étincelles, fumée qui monte, halo au sol et lumière ponctuelle chaude
// qui vacille (LA lumière de la scène de nuit S08). Méthode du poêle de la vidéo 14 (pavés instanciés émissifs).

const texSol = memo(() => texHalo('rgba(255,170,80,1)', 'rgba(255,110,30,0.4)', 'rgba(255,70,10,0)'));

/** Vacillement du feu (0,7 … 1), le même que celui de la lumière : pour caler une lueur sur un personnage. */
export const lueurFeu = (f: number) => 0.85 + 0.1 * noise('feuCampA', f / 5) + 0.05 * noise('feuCampB', f / 1.7);

export type PropsFeu = {
  /** image (horloge) : passer l'image GLOBALE */
  f: number;
  /** 0 : bûches froides ; 0 → 0,35 fumée seule ; 0,15 → 0,5 braises ; 0,4 → 0,85 flammes ; 1 : feu vif */
  allume?: number;
  /** centre du foyer, au sol (défaut : cote du contrat (1,5 ; 0 ; 1,5)) */
  at?: V3;
  /** multiplicateur de la lumière ponctuelle (0 = pas de lumière ; défaut 1) */
  lumiere?: number;
  /** hauteur des flammes (défaut 1 ; 0,5 sous la gamelle) */
  flammes?: number;
  /** multiplicateur de la fumée (défaut 1) */
  fumee?: number;
  /** dérive horizontale de la fumée et des étincelles en haut du panache (m) */
  vent?: [number, number];
  /** hauteur de la lumière ponctuelle au-dessus du foyer (défaut 0,8 ; la monter en gros plan) */
  hauteurLumiere?: number;
};

const PIERRES: { a: number; s: V3; c: number }[] = Array.from({ length: 10 }, (_, i) => ({
  a: (i / 10) * Math.PI * 2 + 0.25 * hh(i, 3),
  s: [0.15 + 0.07 * hh(i, 1), 0.11 + 0.07 * hh(i, 2), 0.13 + 0.06 * hh(i, 4)],
  c: 0.75 + 0.35 * hh(i, 5),
}));

export const Feu: React.FC<PropsFeu> = ({ f, allume = 1, at = CAMP.feu, lumiere = 1, flammes = 1, fumee = 1, vent = [0.25, -0.1], hauteurLumiere = 0.8 }) => {
  const a = clamp01(allume);
  const B = lisse(0.15, 0.5, a); // braises
  const F = lisse(0.4, 0.85, a); // flammes
  const S = a <= 0.001 ? 0 : 0.35 + 0.65 * lisse(0, 0.12, a) * (1 - 0.45 * F); // fumée : épaisse à l'allumage, plus légère ensuite
  const vit = lueurFeu(f);

  // ——— pierres (posées à y ≥ 0,02) ———
  const pierres: Bloc[] = PIERRES.map((p, i) => ({
    p: [0.43 * Math.cos(p.a), 0.02 + p.s[1] / 2, 0.43 * Math.sin(p.a)],
    s: p.s,
    r: [0, p.a + 0.3 * hh(i, 7), 0.12 * (hh(i, 8) - 0.5)],
    c: p.c,
  }));
  // ——— bûches croisées : X en bas, Z au-dessus ———
  const buches: Bloc[] = [
    { p: [0, 0.095, -0.11], s: [0.62, 0.085, 0.085], r: [0, 0.08, 0], c: 1 },
    { p: [0, 0.098, 0.12], s: [0.6, 0.09, 0.09], r: [0, -0.06, 0], c: 0.9 },
    { p: [-0.11, 0.17, 0], s: [0.085, 0.085, 0.6], r: [0, 0.05, 0], c: 0.95 },
    { p: [0.12, 0.175, 0.01], s: [0.09, 0.09, 0.58], r: [0, -0.09, 0], c: 1.05 },
  ];
  const bouts: Bloc[] = [];
  buches.forEach((b, i) => {
    const s = b.s as V3, long = s[0] > s[2];
    for (const sg of [-1, 1])
      bouts.push({ p: [b.p[0] + (long ? sg * (s[0] / 2 + 0.004) : 0), b.p[1], b.p[2] + (long ? 0 : sg * (s[2] / 2 + 0.004))], s: [long ? 0.012 : s[0] * 0.8, s[1] * 0.8, long ? s[2] * 0.8 : 0.012], r: b.r, c: 0.9 + 0.2 * hh(i, sg) });
  });

  // ——— braises : sur les bûches et dans les cendres ———
  const braises: Bloc[] = [];
  if (B > 0.01)
    for (let i = 0; i < 16; i++) {
      const ang = hh(i, 11) * Math.PI * 2, r = 0.05 + 0.2 * hh(i, 12);
      const y = i < 9 ? 0.06 : 0.14 + 0.08 * hh(i, 13);
      const pul = 0.55 + 0.45 * Math.sin(f * 0.21 + i * 1.9);
      braises.push({ p: [r * Math.cos(ang), y, r * Math.sin(ang)], s: (0.035 + 0.025 * hh(i, 14)) * Math.min(1, B * 1.5), c: (0.5 + 0.7 * pul) * B });
    }

  // ——— flammes : colonnes de cubes qui dansent, et langues qui se détachent ———
  const coeur: Bloc[] = [], milieu: Bloc[] = [], bout: Bloc[] = [];
  if (F > 0.01) {
    const COL = 11;
    for (let j = 0; j < COL; j++) {
      const ang = j === 0 ? 0 : (j / (COL - 1)) * Math.PI * 2 + 0.4 * hh(j, 21);
      const r = j === 0 ? 0 : 0.09 + 0.08 * hh(j, 22);
      const cx = r * Math.cos(ang), cz = r * Math.sin(ang);
      const grand = j === 0 ? 1 : 0.55 + 0.35 * hh(j, 23);
      const h = (0.28 + 0.42 * (0.5 + 0.5 * noise(`flc${j}`, f / 4.5 + j * 2.3))) * grand * F * flammes;
      const s0 = 0.12 - 0.03 * (r / 0.17);
      const n = Math.max(1, Math.round(h / 0.07));
      for (let k = 0; k < n; k++) {
        const u = k / n;
        const y = 0.17 + k * 0.065;
        const bal = 0.025 * u * Math.sin(f * 0.55 + j * 1.7 + k * 0.9) + 0.03 * u * noise(`fla${j}`, f / 6);
        const s = s0 * (1 - u * 0.65);
        const bl: Bloc = { p: [cx * (1 - 0.5 * u) + bal, y, cz * (1 - 0.5 * u) + 0.6 * bal], s: [s, s * 1.2, s], r: [0, j + 0.5 * Math.sin(f * 0.1 + j), 0], c: 0.85 + 0.3 * hh(j * 13 + k, Math.floor(f / 3)) };
        (u < 0.34 ? coeur : u < 0.7 ? milieu : bout).push(bl);
      }
      // langue détachée : monte au-dessus de la colonne, rapetisse
      const cyc = (f / 9 + hh(j, 24)) % 1;
      const yl = 0.17 + h + 0.05 + cyc * 0.32 * F * flammes;
      const sl = 0.06 * (1 - cyc) * F;
      if (sl > 0.005) (cyc < 0.35 ? milieu : bout).push({ p: [cx * 0.4 + 0.04 * Math.sin(f * 0.4 + j), yl, cz * 0.4], s: [sl, sl * 1.3, sl], r: [0, j, 0] });
    }
  }

  // ——— étincelles ———
  const etincelles: Bloc[] = [];
  const nE = Math.round(16 * F + 4 * B * (1 - F));
  for (let i = 0; i < nE; i++) {
    const per = 38 + Math.floor(30 * hh(i, 31));
    const t = ((f + hh(i, 32) * per) % per) / per;
    const ang = hh(i, 33) * Math.PI * 2 + t * 3 * (hh(i, 34) - 0.5);
    const r = 0.12 * hh(i, 35) + t * 0.25;
    const y = 0.3 + t * (1.1 + 1.0 * hh(i, 36)) * (0.6 + 0.4 * F);
    etincelles.push({
      p: [r * Math.cos(ang) + vent[0] * t * t + 0.04 * Math.sin(f * 0.7 + i), y, r * Math.sin(ang) + vent[1] * t * t],
      s: 0.028 * (1 - t) + 0.006,
      c: 0.8 + 0.4 * hh(i, Math.floor(f / 2)),
    });
  }

  // ——— fumée (gris chaud translucide, jamais blanc) ———
  const volutes: Bloc[] = [];
  if (S > 0.01) {
    const N = 26;
    for (let i = 0; i < N; i++) {
      const per = 80 + Math.floor(40 * hh(i, 41));
      const t = ((f + hh(i, 42) * per) % per) / per;
      const haut = 2.0 + 0.9 * hh(i, 43);
      const y = 0.25 + t * haut + 0.35 * F;
      const tour = 0.15 * t + 0.05;
      const dx = vent[0] * t * t * 2 + tour * Math.sin(f * 0.04 + i * 2.1);
      const dz = vent[1] * t * t * 2 + tour * Math.cos(f * 0.05 + i * 1.3);
      const s = (0.05 + 0.17 * t) * (0.7 + 0.5 * hh(i, 44));
      const o = (t < 0.12 ? t / 0.12 : 1 - (t - 0.12) / 0.88) * S * fumee;
      volutes.push({ p: [dx, y, dz], s, r: [t * 0.8 + i, t * 1.3 + i * 0.7, 0], c: 0.85 + 0.25 * hh(i, 45), o });
    }
  }

  const halo = texSol();
  const charbon = mix('#6a4528', '#2c2019', lisse(0.2, 1, a));
  return (
    <group position={at}>
      {/* lit de cendres (y 0,02 → 0,045) */}
      <mesh position={[0, 0.0325, 0]} receiveShadow>
        <boxGeometry args={[0.62, 0.025, 0.62]} />
        <meshStandardMaterial color={mix('#5f5850', '#3a332d', a)} roughness={1} />
      </mesh>
      <Blocs blocs={pierres} couleur="#857e72" max={10} rugosite={0.95} ombres />
      <Blocs blocs={buches} couleur={charbon} max={4} rugosite={0.95} ombres />
      <Blocs blocs={bouts} couleur="#b89064" emissif="#ff5a10" force={0.6 * B} max={8} rugosite={0.9} />
      <Blocs blocs={braises} couleur="#ff5a1a" emissif="#ff3c08" force={2.4} max={16} />
      <Blocs blocs={bout} couleur="#e8420e" emissif="#d83000" force={0.9} max={80} />
      <Blocs blocs={milieu} couleur="#f57a14" emissif="#e86000" force={1.0} max={80} />
      <Blocs blocs={coeur} couleur="#f8b030" emissif="#f08a10" force={1.05} max={60} />
      <Blocs blocs={etincelles} couleur="#ffb347" emissif="#ff8a20" force={1.6} max={24} />
      <BlocsFondus blocs={volutes} couleur="#5e5650" opacite={0.5} max={32} />
      {B > 0.01 ? (
        <>
          <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={5}>
            <planeGeometry args={[3.4, 3.4]} />
            <meshBasicMaterial map={halo} transparent opacity={(0.12 * B + 0.16 * F) * vit} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </mesh>
          <pointLight
            position={[0.03 * noise('feuLx', f / 4), hauteurLumiere + 0.06 * noise('feuLy', f / 3), 0.03 * noise('feuLz', f / 4)]}
            color="#ff9444"
            intensity={lumiere * (1.2 * B + 5 * F) * vit}
            distance={18}
            decay={1.5}
          />
        </>
      ) : null}
    </group>
  );
};
