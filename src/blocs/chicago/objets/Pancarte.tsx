import React, { useMemo } from 'react';
import type { V3 } from '../../kit/camera';
import { hash2 } from '../../kit/noise';
import { cubeUnite, mat } from '../../wombat/objets/outils';
import { matBois } from '../../mccurdy/objets/ouest/bois';
import { PlaqueTexte } from '../../mccurdy/decors/foire/commun';

// PANCARTE « PAS DE FOND » (S03) : trois planches blanchies à la chaux clouées sur un piquet de bois, lettres pixel
// brun-noir sur deux lignes (≈ 0,2 m de haut : lisibles en plan moyen sur téléphone). Repère : `at` = point où le
// piquet entre dans la boue ; le texte regarde +Z à `lacet` 0. `enfoncement` 0 = pointe posée sur la boue, 1 = piquet
// enfoncé de 0,7 (panneau centré à 1,2 au-dessus de la boue). `eclaboussure` 0…1 = temps de l'éclaboussure du coup :
// gerbe de boue qui part en cloche, retombe et laisse des taches ; le panneau vibre pendant ce temps.

export const PANCARTE_CHICAGO = {
  /** profondeur du piquet enfoncé à `enfoncement` 1 */
  profondeur: 0.7,
  /** longueur totale du piquet (pointe comprise) */
  piquet: 2.25,
  /** panneau : largeur, hauteur, épaisseur ; centre au-dessus de la pointe */
  largeur: 1.5,
  hauteur: 0.72,
  centre: 1.9,
  texte: 'PAS DE|FOND',
};

/** Prises conseillées des mains du planteur (repère de la pancarte : x vers la droite du texte, haut du piquet). */
export function prisesPancarte(enfoncement: number): { gauche: V3; droite: V3; sommet: V3 } {
  const P = PANCARTE_CHICAGO;
  const y = P.centre + P.hauteur / 2 - P.profondeur * Math.max(0, Math.min(1, enfoncement));
  return { gauche: [-0.55, y, 0.05], droite: [0.55, y, 0.05], sommet: [0, y + 0.08, 0] };
}

const C = cubeUnite();
export type PropsPancarte = {
  at?: V3;
  /** degrés ; 0 = le texte regarde +Z */
  lacet?: number;
  /** 0 = posée sur la boue (pointe en surface), 1 = enfoncée de 0,7 */
  enfoncement?: number;
  /** 0…1 temps de l'éclaboussure (défaut : suit l'enfoncement entre 0,05 et 0,6) */
  eclaboussure?: number;
  /** inclinaison en degrés (vers l'avant, vers la droite) : une pancarte de travers fait plus vrai */
  penche?: [number, number];
  texte?: string;
};

export const Pancarte: React.FC<PropsPancarte> = ({ at = [0, 0, 0], lacet = 0, enfoncement = 1, eclaboussure, penche = [-3, 4], texte = PANCARTE_CHICAGO.texte }) => {
  const P = PANCARTE_CHICAGO;
  const e = Math.max(0, Math.min(1, enfoncement));
  const s = Math.max(0, Math.min(1, eclaboussure ?? (e - 0.05) / 0.55));
  const vib = s > 0 && s < 1 ? Math.sin(s * 34) * Math.exp(-5 * s) * 7 : 0;
  const dy = -P.profondeur * e;
  const piquet = matBois('#7a5c40');
  const chaux = useMemo(() => [0, 1, 2].map((i) => matBois(['#ddd2b8', '#d4c8ac', '#e2d8c0'][i])), []);
  const pl = P.hauteur / 3;
  return (
    <group position={at} rotation={[0, (lacet * Math.PI) / 180, 0]}>
      <group rotation={[((penche[0] + vib * 0.4) * Math.PI) / 180, 0, ((penche[1] + vib) * Math.PI) / 180]}>
        <group position={[0, dy, 0]}>
          {/* piquet carré et sa pointe */}
          <mesh geometry={C} material={piquet} position={[0, 0.15 + (P.piquet - 0.15) / 2, -0.06]} scale={[0.1, P.piquet - 0.15, 0.1]} castShadow />
          <mesh geometry={C} material={piquet} position={[0, 0.075, -0.06]} scale={[0.06, 0.15, 0.06]} />
          {/* trois planches clouées, petits jours entre elles, traverse au dos */}
          {[0, 1, 2].map((i) => (
            <mesh key={i} geometry={C} material={chaux[i]} position={[0.01 * (hash2(i, 1, 7) - 0.5), P.centre + P.hauteur / 2 - pl * (i + 0.5), 0.02]} rotation={[0, 0, 0.012 * (i - 1)]} scale={[P.largeur - 0.03 * i, pl - 0.025, 0.05]} castShadow receiveShadow />
          ))}
          {[-1, 1].map((sx) =>
            [0, 1, 2].map((i) => (
              <mesh key={`${sx}${i}`} geometry={C} material={mat('#3a3430', { metal: 0.5, rugosite: 0.5 })} position={[sx * (P.largeur / 2 - 0.08), P.centre + P.hauteur / 2 - pl * (i + 0.5), 0.05]} scale={0.025} />
            )),
          )}
          <PlaqueTexte texte={texte} at={[0, P.centre, 0.047]} h={P.hauteur * 0.8} o={{ fond: null, encre: '#2a1a12', marge: 1 }} />
          {/* coulures de boue au bas du panneau et sur le piquet */}
          {s > 0 ? [-0.52, -0.1, 0.46].map((x, i) => <mesh key={'c' + i} geometry={C} material={mat('#4a3626', { rugosite: 0.5 })} position={[x, P.centre - P.hauteur / 2 + 0.035, 0.05]} scale={[0.07, 0.05 + 0.015 * i, 0.012]} />) : null}
        </group>
      </group>
      <Eclaboussure s={s} />
    </group>
  );
};

/** Gerbe de boue au pied du piquet : 26 mottes en cloche, couronne qui se soulève, taches qui restent. */
export const Eclaboussure: React.FC<{ s: number; at?: V3 }> = ({ s, at = [0, 0, 0] }) => {
  if (s <= 0) return null;
  const boue = mat('#4a3828', { rugosite: 0.35, env: 0.8 }), boueC = mat('#5e4632', { rugosite: 0.4, env: 0.7 });
  return (
    <group position={at}>
      {Array.from({ length: 26 }, (_, i) => {
        const h = (k: number) => hash2(i, k, 77);
        const a = h(1) * Math.PI * 2, v = 1.2 + 1.8 * h(2), up = 2.2 + 2.4 * h(3);
        const tt = Math.min(s, 0.55) * 0.9; // vol (s), retombée à s ≈ 0,5
        const x = Math.cos(a) * v * tt, z = Math.sin(a) * v * tt, y = Math.max(0, up * tt - 9.8 * tt * tt * 0.75);
        const pose = s > 0.5;
        const t = 0.035 + 0.04 * h(4);
        return <mesh key={i} geometry={C} material={i % 3 ? boue : boueC} position={[x, pose ? 0.012 : y + 0.02, z]} rotation={[h(5) * 3, h(6) * 3, 0]} scale={pose ? [t * 1.6, 0.015, t * 1.6] : [t, t, t]} />;
      })}
      {/* couronne de boue soulevée autour du piquet, qui retombe */}
      {s < 0.6
        ? Array.from({ length: 10 }, (_, i) => {
            const a = (i / 10) * Math.PI * 2, r = 0.12 + 0.3 * s, hh = 0.16 * Math.sin((s / 0.6) * Math.PI);
            return <mesh key={'k' + i} geometry={C} material={boueC} position={[Math.cos(a) * r, hh / 2, Math.sin(a) * r]} rotation={[0, -a, 0]} scale={[0.07, hh + 0.01, 0.1]} />;
          })
        : null}
      <mesh geometry={C} material={boue} position={[0, 0.008, 0]} scale={[0.5 * Math.min(1, s * 3), 0.012, 0.42 * Math.min(1, s * 3)]} />
    </group>
  );
};
