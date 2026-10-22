import React from 'react';
import { V3 } from '../../../kit/camera';
import { hash2 } from '../../../kit/noise';
import { matBois, matUni } from '../../../mccurdy/objets/ouest/bois';

// LE MARTEAU DU JUGE (S12) : socle rond de bois, maillet tenu par une main dans une manche de robe noire.
// Repère local : socle posé à l'origine (dessus du pupitre), le maillet repose sur le socle, manche vers +X,
// le juge est du côté +X / −Z… on oriente le tout avec `yaw`. Pivot du geste = coude, local [0,62, 0,12, 0].

const COUDE: V3 = [0.62, 0.12, 0];
const lisse = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** angle de levée du maillet (degrés, 0 = posé) pour `coup` 0…1 ; l'impact tombe à coup = 0,58 */
export function angleMarteau(coup: number): number {
  if (coup < 0.4) return 38 * lisse(0, 0.4, coup); // levée
  if (coup < 0.5) return 38 + 6 * lisse(0.4, 0.5, coup); // anticipation
  if (coup < 0.58) { const t = (coup - 0.5) / 0.08; return 44 * (1 - t * t); } // frappe (accélère)
  const r = (coup - 0.58) / 0.42; // rebond amorti
  return Math.max(0, 7 * Math.sin(r * Math.PI * 2.2) * Math.exp(-r * 5));
}

/** instant de l'impact, en valeur de `coup` (pour caler le son et l'onde) */
export const IMPACT_MARTEAU = 0.58;

export type PropsMarteau = {
  /** 0…1 : levée, anticipation, frappe (à 0,58), rebond, petite onde de poussière */
  coup: number;
  at?: V3;
  /** lacet en degrés (0 : manche vers +X) */
  yaw?: number;
  /** main et manche noire (défaut true) ; false si la main du personnage tient le maillet */
  main?: boolean;
  f?: number;
  /** échelle (1 = maillet de 0,34 m) */
  taille?: number;
};

export const MarteauJuge: React.FC<PropsMarteau> = ({ coup, at = [0, 0, 0], yaw = 0, main = true, f = 0, taille = 1 }) => {
  const a = (angleMarteau(coup) * Math.PI) / 180;
  const imp = coup >= IMPACT_MARTEAU ? (coup - IMPACT_MARTEAU) / (1 - IMPACT_MARTEAU) : -1;
  const ecrase = imp >= 0 ? Math.exp(-imp * 14) : 0; // écrasement de la tête à l'impact
  const bois = matBois('#5a3220');
  const boisClair = matBois('#7a4a2c');
  const laiton = matUni('#c89a44', 0.35, 0.75);
  const noir = matUni('#15110e', 0.85);
  const peau = matUni('#e0aa84', 0.8);
  const respire = 0.004 * Math.sin(f * 0.11);
  return (
    <group position={at} rotation={[0, (yaw * Math.PI) / 180, 0]} scale={taille}>
      {/* socle rond (octogone) */}
      <mesh position={[0, 0.02, 0]} material={bois} castShadow receiveShadow scale={[1 + 0.06 * ecrase, 1 - 0.1 * ecrase, 1 + 0.06 * ecrase]}>
        <cylinderGeometry args={[0.1, 0.11, 0.04, 8]} />
      </mesh>
      <mesh position={[0, 0.042, 0]} material={laiton}>
        <cylinderGeometry args={[0.07, 0.07, 0.006, 8]} />
      </mesh>
      {/* maillet + avant-bras : tournent autour du coude */}
      <group position={[COUDE[0], COUDE[1] + respire, COUDE[2]]} rotation={[0, 0, -a]}>
        <group position={[-COUDE[0], -COUDE[1], -COUDE[2]]}>
          {/* tête du maillet couchée en travers, posée sur le socle */}
          <group position={[0, 0.09, 0]} scale={[1 + 0.18 * ecrase, 1 - 0.2 * ecrase, 1 + 0.18 * ecrase]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} material={boisClair} castShadow>
              <cylinderGeometry args={[0.042, 0.042, 0.17, 8]} />
            </mesh>
            {[-1, 1].map((s) => (
              <mesh key={s} position={[0, 0, s * 0.07]} rotation={[Math.PI / 2, 0, 0]} material={laiton}>
                <cylinderGeometry args={[0.045, 0.045, 0.02, 8]} />
              </mesh>
            ))}
          </group>
          {/* manche */}
          <mesh position={[0.17, 0.095, 0]} rotation={[0, 0, Math.PI / 2 - 0.08]} material={bois} castShadow>
            <cylinderGeometry args={[0.014, 0.018, 0.3, 6]} />
          </mesh>
          {main ? (
            <>
              <mesh position={[0.31, 0.11, 0]} material={peau} castShadow>
                <boxGeometry args={[0.1, 0.075, 0.09]} />
              </mesh>
              <mesh position={[0.285, 0.1, 0.05]} material={peau}>
                <boxGeometry args={[0.05, 0.035, 0.03]} />
              </mesh>
              <mesh position={[0.52, 0.125, 0]} material={noir} castShadow>
                <boxGeometry args={[0.34, 0.13, 0.14]} />
              </mesh>
              <mesh position={[0.38, 0.12, 0]} material={matUni('#efe8da', 0.8)}>
                <boxGeometry args={[0.03, 0.1, 0.11]} />
              </mesh>
            </>
          ) : null}
        </group>
      </group>
      {/* petite onde de poussière au choc */}
      {imp >= 0 && imp < 0.85
        ? Array.from({ length: 14 }, (_, k) => {
            const an = (k / 14) * Math.PI * 2 + hash2(k, 1, 3);
            const d = 0.06 + 0.22 * Math.pow(imp / 0.85, 0.6) * (0.7 + 0.5 * hash2(k, 2, 3));
            const y = 0.03 + 0.08 * Math.sin(Math.min(1, imp / 0.85) * Math.PI) * hash2(k, 3, 3);
            const s = 0.018 * (1 - imp / 0.85) + 0.006;
            return (
              <mesh key={k} position={[Math.cos(an) * d, y, Math.sin(an) * d]} rotation={[k, k * 2, 0]} material={matUni('#d8c4a0', 1)}>
                <boxGeometry args={[s, s, s]} />
              </mesh>
            );
          })
        : null}
    </group>
  );
};
