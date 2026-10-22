import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { Cam, V3, camKeys, dist, shake } from '../../../kit/camera';
import { DESERT_JOUR, mixCouleur } from '../../../kit/saisons';
import { E, kf } from '../../../../anim/motion';
import { ContourPointille, GABARIT, Pyramide, blocEcorche } from '../../decors/Pyramide';
import { Plateau, REPERES_PLATEAU as RP } from '../../decors/Plateau';
import { CadreVisee, CompteurBlocs, PalierBlocs, viser } from '../../habillage/ui';
import { H, W } from '../../timing';
import { RocherAvantPlan } from './avantPlan';
import { BOND, T4 } from './reperes';

// S04 — LE COMPTE. Vue écorchée (on regarde sous le parement fantôme pour compter). Départ plein cadre sur UN cube
// au bord d'une assise de la face sud : le cadre de visée se verrouille dessus, compteur à « 1 ». Puis la caméra
// décroche en arrière par bonds élastiques, un tic par bond : la rangée (« Fais »), le pan de mur (« compte »),
// la face (« environ »), la pyramide entière en légère orbite (« 2,3 ») ; le compteur déroule et se bloque sur
// « ≈ 2 300 000 » (« millions »). Sur « blocs » la vague de lumière descend du sommet et referme le parement.
// Le cadre de visée reste accroché à son cube jusqu'à la dernière image (un point clair sur le flanc).

/** Le cube visé : le bloc d'ANGLE (arête sud-ouest) d'une assise du cœur, au tiers de la hauteur. */
export const CUBE_S04 = blocEcorche('S', 44, 0);
const C = CUBE_S04.centre;
const rel = (dx: number, dy: number, dz: number): V3 => [C[0] + dx, C[1] + dy, C[2] + dz];

/** Caméra en coordonnées polaires autour d'une cible : azimut (0 = plein sud, négatif = ouest), élévation, distance. */
function polaire(cible: V3, az: number, elev: number, d: number, fov: number, bokeh = 0): Cam {
  const a = (az * Math.PI) / 180, e = (elev * Math.PI) / 180;
  return { pos: [cible[0] + d * Math.sin(a) * Math.cos(e), cible[1] + d * Math.sin(e), cible[2] + d * Math.cos(a) * Math.cos(e)], target: cible, fov, bokeh };
}

// Les cinq cadrages : un seul recul le long de la diagonale sud-ouest. Le cube d'angle a sa face sud au soleil et
// sa face ouest à l'ombre ; l'arête monte au milieu du cadre, le ciel de part et d'autre.
const PRES = polaire(rel(0, -0.6, 0), -40, 20, 9.6, 34, 1.6);
const RANGEE = polaire(rel(0.6, 1.6, -0.6), -38, 17, 38, 36);
const PAN = polaire(rel(3, 6, -3), -35, 13, 120, 40);
const FACE = polaire(rel(8, -18, -8), -32, 13, 230, 46);
// (tour 1 : focale 72 → 66 et cible plus basse : la pyramide entière occupe les trois quarts de la largeur ; la caméra
// arrive un peu plus loin que son cadrage final et ne cesse plus d'avancer en tournant, voir orbite())
const CIBLE_TOUT: V3 = [-20, 50, 40];
const TOUT = polaire(CIBLE_TOUT, -30, 1.8, 525, 66);

/** Le même cadrage, caméra reculée (k > 0) de k × la distance : la dérive entre deux bonds. */
function recule(cam: Cam, k: number): Cam {
  const p = cam.pos, t = cam.target;
  return { ...cam, pos: [p[0] + (p[0] - t[0]) * k, p[1] + (p[1] - t[1]) * k, p[2] + (p[2] - t[2]) * k] };
}
/** Le cadrage final tourné de `deg` degrés autour de sa cible, en se RAPPROCHANT (la tenue de lecture n'est jamais à l'arrêt). */
const orbite = (deg: number) => polaire(CIBLE_TOUT, -30 + deg, 1.8, 525 - deg * 5, 66);

/** Teinte du parement ravalé en plein soleil de midi : sans elle la face sud brûle (blanc pur, plus de grain). */
const BLANC_CASSE = '#e3dccd';

const [B1, B2, B3, B4] = T4.bonds;
export function camS04(f: number): Cam {
  const cam = camKeys(f, [
    // la caméra « vise » : elle se resserre sur le cube pendant que le cadre se verrouille
    [T4.from, recule(PRES, 0.16)],
    [T4.verrou, PRES, E.out],
    [B1, recule(PRES, 0.03), E.linear],
    // quatre bonds élastiques ; entre deux bonds elle continue de reculer doucement (jamais à l'arrêt)
    [B1 + BOND, RANGEE, E.outBack],
    [B2, recule(RANGEE, 0.03), E.linear],
    [B2 + BOND, PAN, E.outBack],
    [B3, recule(PAN, 0.06), E.linear],
    [B3 + BOND, FACE, E.outBack],
    [B4, recule(FACE, 0.07), E.linear],
    [B4 + BOND + 2, TOUT, E.outBack],
    [T4.to, orbite(9), E.linear],
  ]);
  // le gros « toc » du compteur qui se bloque : la caméra encaisse
  return shake(cam, f, T4.blocage, 4, 8, 8);
}

/** Un saut du compteur par bond (il part 2 images après le bond et arrive avec la caméra). */
export const PALIERS_S04: PalierBlocs[] = [
  { image: B1 + 2, valeur: 200 },
  { image: B2 + 2, valeur: 4_000 },
  { image: B3 + 2, valeur: 30_000 },
];

export const S04: React.FC<{ f: number; essai?: { cam?: Cam } }> = ({ f, essai }) => {
  const cam = essai?.cam ?? camS04(f);
  const d = dist(cam.pos, cam.target);
  const look = RP.lookRecul(DESERT_JOUR, cam);
  const vague = kf(f, [[T4.vagueDebut, 0], [T4.vagueFin, 1, E.linear]]);
  // ombres : fines en gros plan, larges au recul
  const shadowSize = Math.max(14, Math.min(RP.ombresRecul, d * 0.9));
  const shadowCenter: V3 = d > 300 ? [0, 0, 40] : cam.target;
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={look} shadowSize={shadowSize} shadowCenter={shadowCenter} frame={f}>
        <Plateau />
        <RocherAvantPlan />
        <Pyramide ecorche ravalement={vague} brumeBasse={0.0004} lueur={1.5} lueurLargeur={9} teinte={mixCouleur('#ffffff', BLANC_CASSE, vague)} fantome={kf(f, [[B1, 0.03], [B3 + BOND, 0.2, E.linear]])} />
        <ContourPointille pied jusqua={GABARIT.hauteur * (1 - vague)} largeur={0.9} pxMin={5} pxMax={14} bord={2} opacite={kf(f, [[B2, 0], [B2 + BOND, 0.95]])} />
      </Stage>
      <CadreVisee f={f} {...viser(cam, C)} debut={T4.cadre} />
      <CompteurBlocs f={f} debut={T4.verrou} paliers={PALIERS_S04} deroule={T4.deroule} fin={T4.blocage} />
    </AbsoluteFill>
  );
};
