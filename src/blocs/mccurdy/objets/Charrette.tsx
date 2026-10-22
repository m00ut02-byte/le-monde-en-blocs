import React, { useMemo } from 'react';
import { useCurrentFrame } from 'remotion';
import { V3 } from '../../kit/camera';
import { Boite, boites, matiereBoites } from '../../tunnel/decors/commun';
import { Mule, MuleProps, deplacementMule } from '../../persos/Mule';
import { matUni } from './ouest/bois';

// CHARRETTE DE FOIRE (S08) : plateau rouge à ridelles basses peintes (losanges jaunes et bleus), banc du cocher,
// grandes roues à rayons bleues, deux brancards à l'avant (+X) où s'attelle la Mule existante.
// Repère : pivot au sol sous le centre du plateau, longueur le long de X (avant vers +X), plateau à y = 1,0
// (3,2 × 1,6). `roule` = distance parcourue vers +X : la charrette AVANCE d'autant et ses roues tournent.

export const CHARRETTE = {
  plateauY: 1.0,
  longueur: 3.2,
  largeur: 1.6,
  /** centre du dessus du plateau (où poser le cercueil, yaw 90 = tête vers −X) */
  plateau: [-0.15, 1.0, 0] as V3,
  /** banc du cocher (dessus de l'assise) */
  banc: [1.25, 1.5, 0] as V3,
  /** arrière du plateau, ridelle abattue : là où l'on fait glisser le cercueil */
  arriere: [-1.6, 1.0, 0] as V3,
  /** mule attelée : pivot (repère de la charrette) et lacet */
  mule: { at: [3.35, 0, 0] as V3, yaw: 90 },
  rRoue: 0.78,
  roues: { xAvant: 0.95, xArriere: -0.95, z: 0.98 },
} as const;

const ROUGE = '#c2302a', ROUGE2 = '#a52520', JAUNE = '#f2c230', BLEU = '#2f6fb8', BOIS = '#8a5a34', CREME = '#f3e2b8';

function corps(): Boite[] {
  const l: Boite[] = [];
  const L = CHARRETTE.longueur / 2, W = CHARRETTE.largeur / 2, y = CHARRETTE.plateauY;
  // plateau en planches
  for (let i = 0; i < 8; i++) {
    const z0 = -W + (2 * W * i) / 8, z1 = -W + (2 * W * (i + 1)) / 8 - 0.015;
    l.push({ a: [-L, y - 0.1, z0], b: [L, y, z1], c: i % 2 ? '#9a6a3e' : BOIS });
  }
  // longerons et essieux
  for (const s of [1, -1]) l.push({ a: [-L, y - 0.3, s * W - (s > 0 ? 0.12 : 0)], b: [L, y - 0.1, s * W + (s > 0 ? 0 : 0.12)], c: ROUGE2 });
  for (const x of [CHARRETTE.roues.xAvant, CHARRETTE.roues.xArriere]) l.push({ a: [x - 0.07, CHARRETTE.rRoue - 0.07, -1.05], b: [x + 0.07, CHARRETTE.rRoue + 0.07, 1.05], c: '#3a2a1e' });
  for (const x of [CHARRETTE.roues.xAvant, CHARRETTE.roues.xArriere]) l.push({ a: [x - 0.1, CHARRETTE.rRoue + 0.07, -0.7], b: [x + 0.1, y - 0.3, 0.7], c: '#3a2a1e' });
  // ridelles basses peintes sur les flancs (0,35 de haut) : rouge, filet jaune, losanges
  for (const s of [1, -1]) {
    const z0 = s > 0 ? W - 0.06 : -W, z1 = s > 0 ? W : -W + 0.06;
    l.push({ a: [-L, y, z0], b: [L, y + 0.35, z1], c: ROUGE });
    l.push({ a: [-L, y + 0.33, z0 - 0.01], b: [L, y + 0.4, z1 + 0.01], c: JAUNE, lum: 1.05 });
    for (let k = 0; k < 6; k++) {
      const x = -L + 0.3 + k * ((2 * L - 0.6) / 5);
      const zz = s > 0 ? W : -W - 0.012;
      l.push({ a: [x - 0.1, y + 0.08, zz], b: [x + 0.1, y + 0.27, zz + 0.012], c: k % 2 ? BLEU : JAUNE, lum: 1.05 });
      l.push({ a: [x - 0.05, y + 0.13, zz + (s > 0 ? 0.012 : -0.006)], b: [x + 0.05, y + 0.22, zz + (s > 0 ? 0.02 : 0)], c: CREME });
    }
    // montants aux coins
    for (const x of [-L, L - 0.08]) l.push({ a: [x, y, z0], b: [x + 0.08, y + 0.5, z1], c: JAUNE });
  }
  // ridelle avant et dossier du banc
  l.push({ a: [L - 0.06, y, -W], b: [L, y + 0.35, W], c: ROUGE });
  l.push({ a: [0.95, y + 0.35, -W + 0.05], b: [1.55, y + 0.5, W - 0.05], c: BLEU }); // assise
  l.push({ a: [0.95, y + 0.5, -W + 0.05], b: [1.05, y + 0.95, W - 0.05], c: ROUGE2 }); // dossier
  l.push({ a: [0.94, y + 0.9, -W + 0.04], b: [1.06, y + 0.97, W - 0.04], c: JAUNE });
  // brancards vers la mule (z = ±0,52), palonnier
  for (const s of [1, -1]) {
    l.push({ a: [L - 0.1, y - 0.25, s * 0.52 - 0.05], b: [L + 2.3, y - 0.15, s * 0.52 + 0.05], c: BOIS });
    l.push({ a: [L + 2.2, y - 0.3, s * 0.52 - 0.06], b: [L + 2.4, y - 0.08, s * 0.52 + 0.06], c: '#3a2a1e' });
  }
  l.push({ a: [L + 0.15, y - 0.35, -0.6], b: [L + 0.27, y - 0.22, 0.6], c: '#3a2a1e' });
  // fanions de foire aux montants arrière
  for (const s of [1, -1]) {
    l.push({ a: [-L + 0.02, y + 0.5, s * W - 0.03], b: [-L + 0.06, y + 1.3, s * W + 0.03], c: '#3a2a1e' });
    l.push({ a: [-L + 0.06, y + 1.05, s * W - 0.02], b: [-L + 0.5, y + 1.3, s * W + 0.02], c: s > 0 ? JAUNE : BLEU, lum: 1.05 });
  }
  return l;
}

const Roue: React.FC<{ at: V3; angle: number }> = ({ at, angle }) => {
  const r = CHARRETTE.rRoue, s = Math.sign(at[2]);
  const mBleu = matUni(BLEU, 0.7), mFer = matUni('#2a2624', 0.5, 0.5), mJaune = matUni(JAUNE, 0.7);
  return (
    <group position={at} rotation={[0, 0, angle]}>
      {/* jante : 12 segments, cerclage de fer */}
      {Array.from({ length: 12 }, (_, k) => {
        const a = (k * Math.PI) / 6;
        return (
          <group key={k} rotation={[0, 0, a]}>
            <mesh position={[0, r - 0.06, 0]} material={mBleu} castShadow>
              <boxGeometry args={[0.43, 0.12, 0.1]} />
            </mesh>
            <mesh position={[0, r - 0.01, 0]} material={mFer}>
              <boxGeometry args={[0.43, 0.03, 0.11]} />
            </mesh>
          </group>
        );
      })}
      {Array.from({ length: 6 }, (_, k) => (
        <mesh key={k} rotation={[0, 0, (k * Math.PI) / 6]} material={mJaune} castShadow>
          <boxGeometry args={[2 * r - 0.2, 0.05, 0.05]} />
        </mesh>
      ))}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, s * 0.04]} material={mBleu}>
        <cylinderGeometry args={[0.13, 0.13, 0.22, 8]} />
      </mesh>
    </group>
  );
};

export type PropsCharrette = {
  /** distance parcourue vers +X (la charrette avance d'autant et les roues tournent) */
  roule?: number;
  at?: V3;
  yaw?: number;
  f?: number;
  /** ce qu'on pose sur le plateau (repère : centre du dessus du plateau, CHARRETTE.plateau) */
  charge?: React.ReactNode;
  /**
   * La Mule attelée : false = pas de mule (défaut) ; true = mule au repos ; ou ses props (action, f, graine…).
   * Elle est placée aux brancards (CHARRETTE.mule) et son avancée propre est compensée : c'est `roule` qui déplace
   * l'attelage. Prendre action 'marche' quand `roule` augmente.
   */
  mule?: boolean | Partial<MuleProps>;
  /** léger cahot vertical quand elle roule (défaut true) */
  cahots?: boolean;
};

export const Charrette: React.FC<PropsCharrette> = ({ roule = 0, at = [0, 0, 0], yaw = 0, f, charge, mule = false, cahots = true }) => {
  const courant = useCurrentFrame();
  const t = f ?? courant;
  const geo = useMemo(() => boites(corps()), []);
  const ang = -roule / CHARRETTE.rRoue;
  const cahot = cahots ? Math.abs(Math.sin(roule * 2.3)) * 0.025 * Math.min(1, roule * 4) : 0;
  const tangage = cahots ? Math.sin(roule * 1.7) * 0.6 * Math.min(1, roule * 4) : 0;
  const pm = mule === false ? null : mule === true ? {} : mule;
  const action = pm?.action ?? 'repos';
  const fm = pm?.f ?? t;
  const avance = pm ? deplacementMule(action, fm, pm) : 0;
  return (
    <group position={at} rotation={[0, (yaw * Math.PI) / 180, 0]}>
      <group position={[roule, 0, 0]}>
        <group position={[0, cahot, 0]} rotation={[0, 0, (tangage * Math.PI) / 180]}>
          <mesh geometry={geo} material={matiereBoites()} castShadow receiveShadow />
          <group position={CHARRETTE.plateau}>{charge}</group>
        </group>
        {[CHARRETTE.roues.xAvant, CHARRETTE.roues.xArriere].map((x) =>
          [1, -1].map((s) => <Roue key={`${x}${s}`} at={[x, CHARRETTE.rRoue, s * CHARRETTE.roues.z]} angle={ang} />),
        )}
        {pm ? (
          <Mule
            {...pm}
            f={fm}
            action={action}
            yaw={CHARRETTE.mule.yaw}
            at={[CHARRETTE.mule.at[0] - avance * (pm.taille ?? 1), 0, 0]}
            caisseGauche={undefined}
            caisseDroite={undefined}
          />
        ) : null}
      </group>
    </group>
  );
};
