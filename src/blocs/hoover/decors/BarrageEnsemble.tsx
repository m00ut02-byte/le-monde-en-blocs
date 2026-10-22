import React, { useMemo } from 'react';
import * as THREE from 'three';
import { hash2 } from '../../kit/noise';
import { Box, Joint } from '../../kit/rig';
import { matiereArizona, pave, Tampon, Teinte } from '../../pont/decors/arizona/mailleur';
import {
  BARRAGE,
  getGeoBarrage,
  getGeoTuyaux,
  materiauTuyaux,
  materiauxBarrage,
  nouveauxUniformsBarrage,
  zAmont,
  zAval,
} from './canyon/barrage';

// Le barrage d'ensemble (vues larges) : 221 m, arc vers l'amont, colonnes de 15 × 15 m montées par couches de 1,50 m.
// Tout est piloté par uniforms (voir canyon/barrage.ts) : aucun remaillage à l'image.

export type PropsBarrage = {
  /** 0 → 1 : les colonnes montent par couches, chacune à son rythme (damier décalé) ; 1 = toutes à leur hauteur finie */
  progres?: number;
  /** 0 → 1 : la façade finie se lisse (joints et reprises s'effacent) ; > 0,5 avec progres = 1 : tours de prise, crête, centrale */
  lisse?: number;
  /** 0 → 1 : bloc unique sans joints (chaque colonne rejoint la forme finie, un peu décalée) */
  monolithe?: number;
  /** 0 → 1 : rougeoiement */
  chaleur?: number;
  /** 0 → 1 : fissures noires (rouges si chaleur) qui courent du pied vers les bords, morceaux qui tombent */
  fissures?: number;
  /** 0 → 1 : le béton devient verre fumé, on voit les tuyaux */
  transparence?: number;
  /** 0 → 1 : les tuyaux bleus s'allument par vagues (du bas vers le haut, colonne par colonne) */
  tuyauxAllumes?: number;
  /** 0 → 1 : un reflet bleu glacé court sur la façade, de gauche à droite (S01) */
  reflet?: number;
  /** 0 → 1 : petites étincelles qui scintillent sur le béton (S16) */
  etincelles?: number;
  /** image (braises, flux des tuyaux, étincelles, chute des morceaux) */
  f?: number;
};

const CLE = 'v1';

// ——— finitions : 4 tours de prise d'eau dans le lac, tourelles de crête, centrale au pied ———
let geoFin: THREE.BufferGeometry | null = null;
function getFinitions(): THREE.BufferGeometry {
  if (geoFin) return geoFin;
  const t = new Tampon();
  const b: Teinte = [0.86, 0.83, 0.77];
  const o = { px: 2, teinte: b };
  // tours de prise (2 par rive, dans le lac, dépassent la crête)
  for (const [x, z] of [[-98, -58], [-104, -100], [98, -52], [104, -94]]) {
    pave(t, [x - 9, 0, z - 9], [x + 9, 226, z + 9], 'dalle', o);
    pave(t, [x - 10, 226, z - 10], [x + 10, 229, z + 10], 'dalle', { px: 2, teinte: [0.7, 0.68, 0.64] });
    pave(t, [x - 5, 229, z - 5], [x + 5, 236, z + 5], 'dalle', o);
    for (let y = 150; y < 226; y += 14) pave(t, [x - 9.6, y, z - 9.6], [x + 9.6, y + 1.2, z + 9.6], 'dalle', { px: 2, teinte: [0.66, 0.64, 0.6] });
  }
  // tourelles sur la crête
  for (const x of [-60, -20, 20, 60]) {
    const z = zAmont(x) + 3;
    pave(t, [x - 4, 220, z], [x + 4, 232, z + 8], 'dalle', o);
    pave(t, [x - 4.6, 232, z - 0.6], [x + 4.6, 233.2, z + 8.6], 'dalle', { px: 2, teinte: [0.62, 0.6, 0.56] });
  }
  // parapets de la crête (segments le long de l'arc)
  for (let x = -150; x < 150; x += 6) {
    for (const dz of [0, 12.5]) {
      const z = zAmont(x + 3) + dz;
      pave(t, [x, 221, z], [x + 6, 222.6, z + 1.5], 'dalle', o);
    }
  }
  // centrale en U au pied de la face aval
  const zp = zAval(0, 0) - 4;
  pave(t, [-82, 0, zp], [-36, 46, zp + 62], 'dalle', o);
  pave(t, [36, 0, zp], [82, 46, zp + 62], 'dalle', o);
  pave(t, [-36, 0, zp], [36, 26, zp + 16], 'dalle', o);
  for (const s of [-1, 1]) {
    pave(t, [s > 0 ? 36 : -82, 46, zp], [s > 0 ? 82 : -36, 48, zp + 62], 'dalle', { px: 2, teinte: [0.6, 0.58, 0.55] });
    for (let k = 0; k < 6; k++) pave(t, [s * 36 - (s > 0 ? 0 : 1.2), 12, zp + 6 + k * 9.5], [s * 36 + (s > 0 ? 1.2 : 0), 34, zp + 10 + k * 9.5], 'blanc', { teinte: 0.12 });
  }
  geoFin = t.geometrie();
  return geoFin;
}

/** morceaux qui tombent de la façade quand elle se fissure */
const MORCEAUX = Array.from({ length: 26 }, (_, k) => {
  const x = (hash2(k, 1, 781) - 0.5) * 230;
  const y = 40 + hash2(k, 2, 781) * 160;
  return { x, y, z: zAval(x, y) + 1.5, s: 3 + 4 * hash2(k, 3, 781), debut: 0.3 + 0.55 * hash2(k, 4, 781), rot: hash2(k, 5, 781) };
});

export const BarrageEnsemble: React.FC<PropsBarrage> = ({
  progres = 1, lisse = 0, monolithe = 0, chaleur = 0, fissures = 0, transparence = 0, tuyauxAllumes = 0, reflet = 0, etincelles = 0, f = 0,
}) => {
  const U = useMemo(nouveauxUniformsBarrage, []);
  const M = useMemo(() => materiauxBarrage(U, CLE), [U]);
  const MT = useMemo(() => materiauTuyaux(U, CLE), [U]);
  U.uProgres.value = progres;
  U.uMono.value = monolithe;
  U.uLisse.value = lisse;
  U.uChaleur.value = chaleur;
  U.uFiss.value = fissures;
  U.uTransp.value = transparence;
  U.uAllume.value = tuyauxAllumes;
  U.uReflet.value = reflet;
  U.uEtinc.value = etincelles;
  U.uT.value = f / 30;
  const finitions = progres >= 0.999 && monolithe < 0.01 && lisse > 0.5;
  return (
    <group>
      <mesh geometry={getGeoBarrage()} material={transparence > 0.001 ? M.verre : M.opaque} customDepthMaterial={M.ombre} castShadow={transparence < 0.5} receiveShadow renderOrder={transparence > 0.001 ? 3 : 0} />
      {transparence > 0.02 ? <mesh geometry={getGeoTuyaux()} material={MT} renderOrder={2} /> : null}
      {finitions ? <mesh geometry={getFinitions()} material={matiereArizona()} castShadow receiveShadow /> : null}
      {fissures > 0.3
        ? MORCEAUX.map((m, k) => {
            const t = (fissures - m.debut) * 4;
            if (t <= 0) return null;
            const yy = m.y - 140 * t * t;
            if (yy < 2) return null;
            return (
              <Joint key={k} at={[m.x, yy, m.z + 18 * t]} rot={[t * 200 * m.rot, t * 90, t * 150]}>
                <Box size={[m.s, m.s * 0.8, m.s]} color={chaleur > 0.4 ? '#a8705a' : '#b9ad9a'} />
              </Joint>
            );
          })
        : null}
    </group>
  );
};

export { BARRAGE };
