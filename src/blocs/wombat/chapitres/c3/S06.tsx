import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, bump, kf, wobble } from '../../../../anim/motion';
import { Cam, V3, camKeys, project, shake } from '../../../kit/camera';
import { Joint, squash } from '../../../kit/rig';
import { Stage } from '../../../kit/Stage';
import { REPERES_TABLE as RT, TableStudio } from '../../../parachute/decors/TableStudio';
import { Wombat } from '../../../persos/Wombat';
import { ETIQUETTE_IMPACT, EtiquetteSurtitre, TAMPON_CLAQUE, TEXTES, TamponRate } from '../../habillage/index';
import { REPERES_TABLEAU as TB, TableauSchema, pointTableau } from '../../objets/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { FondStudio, LOOK_C3, lisse, sat } from './commun';
import type { EssaiC3 } from './commun';

// S06 — LE SCHÉMA RATÉ (L06 « On a longtemps cru à une sortie carrée. Raté : elle est ronde. »)
// Même studio : le tableau d'école sur son chevalet, posé sur la table. Une craie trace le carré pointillé à
// l'arrière du wombat dessiné (« On a longtemps cru »), l'étiquette « SORTIE CARRÉE ? » tombe sur « sortie ».
// Le vrai wombat, au pied du tableau, se rengorge. Sur « Raté », le tampon rouge s'abat en travers du coin du
// dessin : il sursaute, se tasse, rougit, détourne les yeux et gratte la table. Sur « ronde », le carré gonfle et
// devient un rond.

const S = SHOTS.S06;
const m = (fragment: string) => motDe('L06', fragment);

// ——— mise en place ———
const TABLEAU = { position: [0.2, 0, -1.4] as V3, lacet: 2, echelle: 1.02 };
const WOMBAT = { at: [1.2, 0, -0.5] as V3, yaw: -34, taille: 1.5 };
const surTableau = (x: number, y: number, z = 0.03): V3 => pointTableau(TB.surArdoise(x, y, z), TABLEAU.position, TABLEAU.lacet, TABLEAU.echelle);

// ——— minutage (images GLOBALES) ———
const T_TRACE = S.from + 4;
/** la craie trace le carré en quatre traits (un son de craie par trait) */
const DUREE_TRAIT = 6;
const FIN_TRACE = T_TRACE + 4 * DUREE_TRAIT;
const T_ETIQUETTE = m('sortie') - ETIQUETTE_IMPACT;
/** le tampon claque sur « Raté » */
const T_RATE = m('Raté');
const T_GENE = T_RATE + 3;
/** le carré devient rond sur « ronde » */
const T_ROND = m('ronde');
const DUREE_ROND = 12;

/** Instants exportés pour les repères sonores (CUES_C3). */
export const T06 = {
  traits: [0, 1, 2, 3].map((k) => T_TRACE + k * DUREE_TRAIT),
  etiquette: T_ETIQUETTE + ETIQUETTE_IMPACT,
  rate: T_RATE,
  sursaut: T_RATE + 1,
  rond: T_ROND,
  finRond: T_ROND + DUREE_ROND,
};

// ——— la caméra : face au tableau, elle avance doucement ; le tampon la secoue ———
const DEBUT: Cam = { pos: [0.9, 9.9, 14.2], target: [0.45, 1.0, -0.3], fov: 30, bokeh: 0.4 };
const FIN: Cam = { pos: [0.7, 9.4, 13.3], target: [0.45, 0.98, -0.3], fov: 30, bokeh: 0.4 };
export function camS06(f: number): Cam {
  return shake(camKeys(f, [[S.from, DEBUT], [S.to, FIN, E.inOut]]), f, T_RATE, 0.07, 10, 8);
}

/** Point du pourtour du repère (carré de demi-côté d) à l'avancement u : départ au milieu du côté droit, sens inverse des aiguilles (l'ordre des tirets de la brique). */
function pourtour(u: number, d: number): [number, number] {
  const p = (((u % 1) + 1) % 1) * 8; // 8 demi-côtés
  if (p < 1) return [d, d * p];
  if (p < 3) return [d * (2 - p), d];
  if (p < 5) return [-d, d * (4 - p)];
  if (p < 7) return [d * (p - 6), -d];
  return [d, d * (p - 8)];
}

/** La craie qui trace le repère : un bâton blanc, penché, posé sur le tiret en cours ; elle se retire une fois le carré fermé. */
const Craie: React.FC<{ f: number }> = ({ f }) => {
  if (f < T_TRACE - 5 || f > FIN_TRACE + 7) return null;
  const u = sat((f - T_TRACE) / (FIN_TRACE - T_TRACE));
  const [dx, dy] = pourtour(u, TB.marque.demi);
  const c = surTableau(0, 0, 0), ax = surTableau(1, 0, 0), ay = surTableau(0, 1, 0), az = surTableau(0, 0, 1);
  const X: V3 = [ax[0] - c[0], ax[1] - c[1], ax[2] - c[2]], Y: V3 = [ay[0] - c[0], ay[1] - c[1], ay[2] - c[2]], Z: V3 = [az[0] - c[0], az[1] - c[1], az[2] - c[2]];
  const mq = pointTableau(TB.marque.centre, TABLEAU.position, TABLEAU.lacet, TABLEAU.echelle);
  // elle arrive de l'avant, appuie, tremble en écrivant, repart
  const loin = 1 - lisse(T_TRACE - 5, T_TRACE, f) + lisse(FIN_TRACE + 1, FIN_TRACE + 7, f);
  const dz = 0.13 + 0.9 * loin + 0.012 * Math.sin(f * 2.1);
  const p: V3 = [0, 1, 2].map((i) => mq[i] + X[i] * dx + Y[i] * dy + Z[i] * dz) as V3;
  return (
    <group position={p} rotation={[-0.5, 0.35 + 0.1 * Math.sin(f * 1.3), 0.3]}>
      <mesh position={[0, 0, 0.16]} castShadow>
        <boxGeometry args={[0.09, 0.09, 0.36]} />
        <meshStandardMaterial color="#fbf8ec" emissive="#fbf8ec" emissiveIntensity={0.35} roughness={0.9} />
      </mesh>
    </group>
  );
};

export const PlanS06: React.FC<{ f: number; essai?: EssaiC3 }> = ({ f, essai }) => {
  const cam = essai?.cam ?? camS06(f);
  const r = essai?.r ?? {};
  const l = f - S.from;
  const trace = sat((f - T_TRACE) / (FIN_TRACE - T_TRACE));
  const rond = kf(f, [[T_ROND, 0], [T_ROND + DUREE_ROND, 1, E.inOut]]);
  // le wombat : il se rengorge à côté de son portrait ; au tampon il sursaute (écrasé, étiré), retombe et se tasse
  const sursaut = T_RATE + 1;
  const bond = 0.24 * bump(f, sursaut, sursaut + 8) + 0.04 * Math.abs(wobble(f, sursaut + 8, 1, 3.2, 7));
  const etire = 1 - 0.1 * bump(f, T_ETIQUETTE + ETIQUETTE_IMPACT, T_ETIQUETTE + ETIQUETTE_IMPACT + 6) + 0.2 * bump(f, sursaut - 1, sursaut + 5) - 0.18 * bump(f, sursaut + 7, sursaut + 13);
  const gene = lisse(T_GENE, T_GENE + 10, f);
  const at: V3 = [(r.wx ?? WOMBAT.at[0]) + 0.1 * gene, bond, (r.wz ?? WOMBAT.at[2]) + 0.04 * gene];
  // avant le tampon : il regarde son portrait par-dessus l'épaule, puis nous, tout fier
  const regard: [number, number] | undefined = f < T_GENE ? [kf(f, [[S.from, -1], [T_ETIQUETTE, -1], [T_ETIQUETTE + 8, -0.1, E.inOut], [T_RATE - 6, -0.1], [T_RATE, -1, E.out]]), kf(f, [[S.from, 0.7], [T_ETIQUETTE, 0.7], [T_ETIQUETTE + 8, 0.1, E.inOut], [T_RATE - 6, 0.1], [T_RATE, 0.8, E.out]])] : undefined;
  // les calques 2D suivent le tableau
  const zt = TB.zoneTexte, za = TB.zoneTampon;
  const tg = project(cam, surTableau(-zt.taille[0] / 2, TB.hauteur - 0.33), W, H), td = project(cam, surTableau(zt.taille[0] / 2, TB.hauteur - 0.33), W, H);
  const tb = project(cam, surTableau(0, TB.hauteur - 0.33 - zt.taille[1] / 2), W, H);
  // le tampon : en travers du coin bas-droit de la zone prévue (le repère et la tête du dessin restent visibles)
  const ptTampon = project(cam, surTableau(r.tx ?? 0.5 + za.taille[0] * 0.26, r.ty ?? 0.98 - za.taille[1] * 0.5), W, H);
  return (
    <AbsoluteFill style={{ background: '#080a15' }}>
      <Stage width={W} height={H} cam={cam} look={LOOK_C3} {...RT.ombres} shadowCenter={[0, 1.2, 0]} frame={f}>
        <TableStudio f={f} plan={false} outils={false} />
        <FondStudio centre={[0.4, r.fond ?? 2.3]} />
        <TableauSchema position={TABLEAU.position} lacet={TABLEAU.lacet} echelle={TABLEAU.echelle} trace={trace} rond={rond} f={f} />
        <Craie f={f} />
        <Joint at={at} scale={squash(etire)}>
          <Wombat
            f={l}
            suite={[[0, 'repos'], [T_GENE - S.from, 'gene', { cote: 1 }]]}
            at={[0, 0, 0]}
            yaw={(r.yaw ?? WOMBAT.yaw) + 6 * gene}
            taille={r.taille ?? WOMBAT.taille}
            regard={regard}
            poussiere={false}
            graine="c3"
          />
        </Joint>
        {/* appoints : le tableau est éclairé de face, le wombat par une lampe chaude devant à droite */}
        <pointLight position={[-0.6, 3.6, 3.4]} color="#eef2ff" intensity={r.l2 ?? 22} distance={10} decay={1.8} />
        <pointLight position={[2.6, 2.6, 4.4]} color="#ffe6c8" intensity={r.l1 ?? 22} distance={10} decay={1.8} />
      </Stage>
      <EtiquetteSurtitre f={f} x={(tg.x + td.x) / 2} y={tb.y} debut={T_ETIQUETTE} lignes={TEXTES.S06.texte} px={r.px ?? 6} largeurMax={Math.abs(td.x - tg.x)} poussiere={false} borne={false} />
      <TamponRate f={f} x={ptTampon.x} y={ptTampon.y} debut={T_RATE - TAMPON_CLAQUE} texte={TEXTES.S06.tampon} px={r.tpx ?? 12} rot={-10} />
    </AbsoluteFill>
  );
};
