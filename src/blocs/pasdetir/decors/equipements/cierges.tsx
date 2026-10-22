import React from 'react';
import * as THREE from 'three';
import { FUSEE, V3 } from '../fusee';
import { COTES_EQUIP } from './cotes';
import { Boite, Lot, barre, clamp01, hache, matiere } from './lot';

// Cierges (allumeurs d'hydrogène) : 2 mâts courts sur la table dont les gerbes d'étincelles en blocs jaunes visent le
// dessous des tuyères. Tout est déterministe (hachage de l'indice + image) : même image = mêmes étincelles.

const SOCLE = matiere('#4a4d50', 0.8, 0.35);
const MAT = matiere('#6d7175', 0.6, 0.45);
const TETE = matiere('#a0442a', 0.6, 0.3, '#ff8a24');
const JAUNE = new THREE.MeshBasicMaterial({ color: '#ffd23c' });
const ORANGE = new THREE.MeshBasicMaterial({ color: '#ff9a2a' });

const N = 80;
const PERIODE = 17;
const G = 9.8;

/** bout de la buse du cierge i et ses deux tuyères visées (au repos) */
export function teteCierge(i: number): { pied: V3; haut: V3; buse: V3; cibles: V3[] } {
  const pied = COTES_EQUIP.cierges.pieds[i];
  const tu = FUSEE.tuyeres.map((t) => [FUSEE.x + t[0], 0.25, FUSEE.z + t[2]] as V3);
  const cibles = i === 0 ? [tu[0], tu[2]] : [tu[1], tu[2]];
  const haut: V3 = [pied[0], COTES_EQUIP.cierges.hauteur - 0.6, pied[2]];
  const m: V3 = [(cibles[0][0] + cibles[1][0]) / 2 - haut[0], 0.25 - haut[1], (cibles[0][2] + cibles[1][2]) / 2 - haut[2]];
  const l = Math.hypot(...m);
  const buse: V3 = [haut[0] + (m[0] / l) * 1.1, haut[1] + (m[1] / l) * 1.1 + 0.25, haut[2] + (m[2] / l) * 1.1];
  return { pied, haut, buse, cibles };
}

export type PropsCierges = {
  f: number;
  /** 0…1 : les gerbes s'allument et s'intensifient */
  allume?: number;
};

export const Cierges: React.FC<PropsCierges> = ({ f, allume = 0 }) => {
  const fixe: Boite[] = [], mats: Boite[] = [], tetes: Boite[] = [], j: Boite[] = [], o: Boite[] = [];
  TETE.emissiveIntensity = 0.15 + 2.2 * allume * (0.8 + 0.2 * Math.sin(f * 1.7));
  for (let c = 0; c < 2; c++) {
    const { pied, haut, buse, cibles } = teteCierge(c);
    fixe.push({ p: [pied[0], 0.27, pied[2]], s: [1.3, 0.5, 1.3], c: 1 });
    mats.push({ p: [pied[0], (0.5 + haut[1]) / 2 + 0.01, pied[2]], s: [0.45, haut[1] - 0.5, 0.45], c: 1 });
    tetes.push(barre([haut[0], haut[1] + 0.25, haut[2]], buse, 0.62, 0.62, 1));
    if (allume <= 0) continue;
    for (let i = 0; i < N; i++) {
      const s = c * 1000 + i;
      if (hache(s * 7.31) > allume * 1.05) continue;
      const ph = hache(s * 3.17) * PERIODE;
      const age = ((f + ph) % PERIODE) / PERIODE;
      const cible = cibles[hache(s * 1.93) < 0.5 ? 0 : 1];
      const tf = (0.5 + 0.22 * hache(s * 5.1)) * 1.0;
      const tc: V3 = [cible[0] + (hache(s * 2.2) - 0.5) * 1.6, cible[1] + (hache(s * 4.4) - 0.5) * 0.5, cible[2] + (hache(s * 6.6) - 0.5) * 1.6];
      const v: V3 = [(tc[0] - buse[0]) / tf, (tc[1] - buse[1]) / tf + 0.5 * G * tf, (tc[2] - buse[2]) / tf];
      const t = age * tf * 1.12;
      const p: V3 = [buse[0] + v[0] * t, buse[1] + v[1] * t - 0.5 * G * t * t, buse[2] + v[2] * t];
      if (p[1] < 0.05) continue;
      const taille = (0.07 + 0.26 * hache(s * 8.8)) * Math.pow(1 - age, 0.5) * (0.6 + 0.4 * allume);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(hache(s) * 6, hache(s + 1) * 6 + f * 0.3, 0));
      (hache(s * 9.7) < 0.6 ? j : o).push({ p, s: [taille, taille, taille], q });
    }
  }
  return (
    <group>
      <Lot boites={fixe} mat={SOCLE} max={2} />
      <Lot boites={mats} mat={MAT} max={2} />
      <Lot boites={tetes} mat={TETE} max={2} />
      <Lot boites={j} mat={JAUNE} max={2 * N} ombre={false} />
      <Lot boites={o} mat={ORANGE} max={2 * N} ombre={false} />
      {allume > 0
        ? [0, 1].map((c) => {
            const b = teteCierge(c).buse;
            return <pointLight key={c} position={b} color="#ffb040" intensity={allume * (90 + 30 * Math.sin(f * 2.3 + c))} distance={18} decay={2} />;
          })
        : null}
    </group>
  );
};
