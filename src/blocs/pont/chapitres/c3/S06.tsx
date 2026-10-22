import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, kf } from '../../../../anim/motion';
import { Cam, V3, camKeys, project, shake } from '../../../kit/camera';
import { Box, Joint } from '../../../kit/rig';
import { GOLDEN_HOUR, Look, Stage } from '../../../kit/Stage';
import { Arizona, REPERES_ARIZONA as RA } from '../../decors/Arizona';
import { BlocNumerote, PileBlocs } from '../../decors/Pont';
import { EtiquetteLieu, TEXTES } from '../../habillage/index';
import { Camion, Cargo, CARGO, EAU_OCEAN, LOOK_TRAJET, Ocean, REPERES_CAMION, SEUILS_TRAJET, TrajetGlobe, cahotsCamion, camTrajetGlobe, fileCamions, houleCargo, pointTrajetGlobe } from '../../objets/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { sat } from './commun';
import type { EssaiC3 } from './commun';

// S06 — LE VOYAGE (L06 « Un cargo, le canal de Panama, puis des camions. ») : trois vignettes d'une seconde,
// enchaînées par des coupes franches calées sur la phrase.
//   a) le cargo chargé de blocs numérotés tangue sur l'océan, de trois quarts avant, en plongée (corne) ;
//   b) le globe : le pointillé file de Londres à Panama puis en Californie, trois étiquettes ;
//   c) la file de camions descend la route du désert vers nous, un bloc numéroté sur chaque plateau.
// Le granit du cargo et des camions est celui du PONT (`PileBlocs`, `BlocNumerote`) : celui de la brique
// « objets » est plus foncé, la différence se verrait à la coupe vers S07.

const S = SHOTS.S06;
const m = (fragment: string) => motDe('L06', fragment);

// ——— minutage (images GLOBALES) ———
const T_A = S.from;
/** coupe vers le globe : juste avant « le canal » */
const T_B = m('le') - 2;
/** coupe vers les camions : juste avant « puis » */
const T_C = m('puis') - 1;
/** le pointillé : Londres → Panama (atteint sur « Panama ») → Californie */
const T_PANAMA = m('Panama') - 3;
const T_CALIFORNIE = T_PANAMA + 9;
const AVANCE_ETIQUETTE = 2;

/** Instants exportés pour les repères sonores (CUES_C3). */
export const T06 = {
  cargo: T_A,
  globe: T_B,
  camions: T_C,
  londres: T_B + 2,
  panama: T_PANAMA,
  californie: T_CALIFORNIE,
};

// ——————————————————————————— a) le cargo ———————————————————————————
const LOOK_OCEAN: Look = {
  ...GOLDEN_HOUR,
  sunDir: [-0.25, 0.62, 0.74],
  sunColor: '#fff0d6',
  sunIntensity: 3.1,
  skyLight: '#a9c8f0',
  groundLight: '#3f6f9a',
  hemiIntensity: 0.75,
  horizon: '#8cc4e8',
  zenith: '#3f86d8',
  // la brume a la couleur de l'eau au loin : le bord du carré d'océan disparaît
  fog: '#3c7fae',
  fogNear: 55,
  fogFar: 150,
  exposure: 0.98,
  bloom: 0.3,
  vignette: 0.4,
  eau: EAU_OCEAN,
};
const LACET_CARGO = -36;
const HOULE = 1.7;
const CAM_A0: Cam = { pos: [25, 30, 30], target: [1.5, 3.4, 0.4], fov: 40 };
const CAM_A1: Cam = { pos: [22, 26.5, 26.5], target: [2.2, 3.6, 0.2], fov: 40 };

/** La cargaison : deux cales de piles de gros blocs numérotés (granit du pont), solidaires de la houle du navire. */
const Cargaison: React.FC<{ f: number; lacet: number }> = ({ f, lacet }) => {
  const h = houleCargo(f, HOULE, 0);
  const yPont = CARGO.francBord + 0.03;
  const pile = { colonnes: 3, rangs: 5, etages: 2, taille: [2, 1, 1] as V3, ecart: 0.12, desordre: 0.35, inegal: 0.7 };
  const z0 = -(4 * (1 + 0.12 * 1.4) + 1) / 2;
  return (
    <Joint rot={[0, lacet, 0]}>
      <Joint at={[0, h.pilonne, 0]} rot={[h.roulis, 0, h.tangage]}>
        <PileBlocs {...pile} position={[-5.6 - 1, yPont, z0]} premier={21} graine={3} />
        <PileBlocs {...pile} position={[3.8 - 1, yPont, z0]} premier={61} graine={8} />
        {/* sangles d'arrimage par-dessus chaque cale */}
        {[-5.6 + 2.12, 3.8 + 2.12].map((x) =>
          [-1.6, 1.6].map((dx) => <Box key={`${x}${dx}`} size={[0.14, 0.1, 7.2]} at={[x + dx, yPont + 0.06, 0]} color="#3d3a36" />),
        )}
      </Joint>
    </Joint>
  );
};

const VignetteCargo: React.FC<{ f: number; essai?: EssaiC3 }> = ({ f, essai }) => {
  const r = essai?.r ?? {};
  // la caméra descend sur le navire ; la corne la fait vibrer
  const cam = essai?.cam ?? shake(camKeys(f, [[T_A, CAM_A0], [T_B, CAM_A1, E.out]]), f, T_A + 6, 0.12, 11, 7);
  const lacet = r.lacet ?? LACET_CARGO;
  return (
    <AbsoluteFill style={{ background: '#2f6f9c' }}>
      <Stage width={W} height={H} cam={cam} look={LOOK_OCEAN} shadowSize={34} shadowCenter={[2, 0, 0]} frame={f}>
        <Ocean />
        <Cargo f={f * 1.6} lacet={lacet} houle={HOULE} charge={0} fumee={1} ecume={1} />
        <Cargaison f={f * 1.6} lacet={lacet} />
      </Stage>
    </AbsoluteFill>
  );
};

// ——————————————————————————— b) le globe ———————————————————————————
const RECUL_GLOBE = 1.16;
const CAM_GLOBE = camTrajetGlobe({ recul: RECUL_GLOBE });

/** Étoiles en gros pixels au-dessus et au-dessous du globe : le noir de l'espace n'est jamais vide. */
const ETOILES = Array.from({ length: 70 }, (_, i) => {
  const h = (n: number) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };
  const bas = i % 3 !== 0;
  return { x: 30 + h(1) * (W - 60), y: bas ? 1500 + h(2) * 400 : 20 + h(2) * 250, t: h(3) < 0.2 ? 10 : h(3) < 0.55 ? 7 : 4, ph: h(4) * 6.28, c: h(5) < 0.25 ? '#ffe9a8' : h(5) < 0.45 ? '#a9d4ff' : '#ffffff' };
});
const Etoiles: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill>
    {ETOILES.map((e, i) => (
      <div key={i} style={{ position: 'absolute', left: e.x, top: e.y, width: e.t, height: e.t, background: e.c, opacity: 0.45 + 0.45 * Math.sin(f * 0.35 + e.ph) }} />
    ))}
  </AbsoluteFill>
);

const VignetteGlobe: React.FC<{ f: number; essai?: EssaiC3 }> = ({ f, essai }) => {
  const base = essai?.cam ?? CAM_GLOBE;
  // léger travelling avant : le globe grossit pendant que le pointillé avance
  const k = kf(f, [[T_B, 1.03], [T_C, 0.985, E.out]]);
  const cam: Cam = essai?.cam ?? { ...base, pos: [base.target[0] + (base.pos[0] - base.target[0]) * k, base.target[1] + (base.pos[1] - base.target[1]) * k, base.target[2] + (base.pos[2] - base.target[2]) * k] };
  const progres = kf(f, [[T_B + 1, 0], [T_PANAMA, SEUILS_TRAJET.panama, E.inOut], [T_CALIFORNIE, 1, E.inOut]]);
  const pt = (lieu: 'londres' | 'panama' | 'californie') => project(cam, pointTrajetGlobe(lieu), W, H);
  const lo = pt('londres'), pa = pt('panama'), ca = pt('californie');
  return (
    <AbsoluteFill style={{ background: '#02030a' }}>
      <Stage width={W} height={H} cam={cam} look={LOOK_TRAJET} shadowSize={120} frame={f}>
        <TrajetGlobe f={f} progres={progres} />
      </Stage>
      <Etoiles f={f} />
      <EtiquetteLieu f={f} x={lo.x} y={lo.y} debut={T06.londres - AVANCE_ETIQUETTE} texte={TEXTES.S06.londres} couleur="#FFFFFF" />
      <EtiquetteLieu f={f} x={pa.x} y={pa.y} debut={T_PANAMA - AVANCE_ETIQUETTE} texte={TEXTES.S06.panama} />
      <EtiquetteLieu f={f} x={ca.x} y={ca.y} debut={T_CALIFORNIE - AVANCE_ETIQUETTE} texte={TEXTES.S06.californie} couleur="#FFFFFF" />
    </AbsoluteFill>
  );
};

// ——————————————————————————— c) la file de camions ———————————————————————————
const VITESSE = 0.42;
const Z_TETE = 1.5;
const FILE = { depart: RA.route.point(Z_TETE), lacet: -90, nombre: 3, ecart: 11.5, vitesse: VITESSE, debut: T_C, premierNumero: 12 };
const CAM_C: V3 = [-39.6, 2.7, 22.5];

/** Le bloc numéroté d'un plateau (granit du pont) et ses sangles : il suit les cahots du châssis. */
const BlocPlateau: React.FC<{ f: number; position: V3; lacet: number; n: number; graine: number }> = ({ f, position, lacet, n, graine }) => {
  const c = cahotsCamion(f, 1, graine), retard = cahotsCamion(f - 2, 1, graine);
  const saute = Math.max(0, -retard.y * 0.6) + 0.03 * retard.choc * Math.abs(Math.sin(f * 0.9));
  const B = REPERES_CAMION.bloc;
  return (
    <Joint at={position} rot={[0, lacet, 0]}>
      <Joint at={[0, c.y, 0]} rot={[c.roulis, 0, c.tangage]}>
        <Joint at={[B[0], B[1] + saute, B[2]]} rot={[0, 0, (retard.tangage - c.tangage) * 0.35]}>
          <BlocNumerote n={n} taille={[2, 1, 1]} hauteur={1 - 0.05 * retard.choc} graine={graine} />
          {[-0.72, 0.72].map((x) => (
            <Box key={x} size={[0.1, 1.07, 1.06]} at={[x, 0.52, 0]} color="#c9862c" />
          ))}
          <Box size={[0.16, 0.18, 0.9]} at={[-1.12, 0.09, 0]} color="#7b5e40" />
          <Box size={[0.16, 0.18, 0.9]} at={[1.12, 0.09, 0]} color="#7b5e40" />
        </Joint>
      </Joint>
    </Joint>
  );
};

const VignetteCamions: React.FC<{ f: number; essai?: EssaiC3 }> = ({ f, essai }) => {
  const r = essai?.r ?? {};
  const file = fileCamions(f, { ...FILE, depart: RA.route.point(r.z0 ?? Z_TETE) });
  const zTete = file[0].position[2];
  // la caméra, au bord de la route, suit le camion de tête qui grossit ; elle tremble à son passage
  const cam: Cam =
    essai?.cam ??
    shake({ pos: [CAM_C[0], CAM_C[1] + 0.25 * sat((f - T_C) / (S.to - T_C)), CAM_C[2]], target: [RA.route.voieSud + 0.3, r.ty ?? 1.2, zTete - 3.4], fov: r.fov ?? 38 }, f, S.to - 12, 0.05, 12, 6);
  return (
    <AbsoluteFill style={{ background: '#bcd8f4' }}>
      <Stage width={W} height={H} cam={cam} look={RA.look('jour', cam)} shadowSize={34} shadowCenter={[RA.route.voieSud, 0, zTete - 8]} frame={f}>
        <Arizona f={f} lezard={false} cactusVedette={false} />
        {file.map((p, i) => (
          <React.Fragment key={i}>
            <Camion {...p} bloc={false} />
            <BlocPlateau f={f} position={p.position} lacet={p.lacet} n={p.n as number} graine={p.graine} />
          </React.Fragment>
        ))}
      </Stage>
    </AbsoluteFill>
  );
};

export const PlanS06: React.FC<{ f: number; essai?: EssaiC3 }> = ({ f, essai }) => {
  if (f < T_B) return <VignetteCargo f={f} essai={essai} />;
  if (f < T_C) return <VignetteGlobe f={f} essai={essai} />;
  return <VignetteCamions f={f} essai={essai} />;
};
