import React from 'react';
import { AbsoluteFill, getInputProps, useCurrentFrame } from 'remotion';
import { Stage, Look } from '../../kit/Stage';
import { Cam, camKeys, dist, shake, V3 } from '../../kit/camera';
import { brumeDesert, DESERT_AUBE, DESERT_JOUR, DESERT_SOIR, journeeDesert } from '../../kit/saisons';
import { E, kf } from '../../../anim/motion';
import {
  AssiseTravail,
  assisesAuTemps,
  ContourPointille,
  GABARIT,
  lookAssise,
  lookGrandRecul,
  PlateauLointain,
  blocEcorche,
  Pyramide,
  reperesAssise,
  REPERES_ASSISE,
} from '../decors/Pyramide';
import { Plateau, REPERES_PLATEAU } from '../decors/Plateau';
import { HAUTEUR_TRAINEAU, instantsPose, PoseDuBloc, poseBloc, Traineau } from '../objets';

// Composition de test de la brique « pyramide » (300 images), écrite COMME UN RÉALISATEUR : chaque partie
// monte un plan du storyboard avec les briques des autres (Plateau, objets) et les repères de celle-ci.
//   A   0 →  70 : S03, la montée accélérée dans son contour pointillé, sur le vrai plateau, du matin au soir ;
//   B  70 →  92 : S03 (fin), le ravalement descend du sommet à la base ;
//   C  92 → 150 : S04, la vue écorchée (d'un cube à la pyramide entière), puis la vague qui referme le parement ;
//   G 150 → 172 : la pyramide en chantier à mi-hauteur vue de la carrière (S07), du haut de la rampe (S09), du pied (S11) ;
//   D 172 → 222 : S01 sur l'assise de travail (image 0, travelling avant, pose du bloc, recul) ;
//   E 222 → 256 : S02 (travelling latéral, trois logements qui se remplissent) ;
//   F 256 → 300 : S11, côté ouest, le soir (remontée de l'arête, passage du coin avec le contour, logement vide).
// Les pavés bruns sont des mannequins d'échelle (les ouvriers sont une autre brique).
//
// Planche de contrôle : `--props=fichier.json` avec {"planche":1} rend seulement les images clés (l'image i montre CLES[i]).

export const CLES = [0, 5, 16, 32, 48, 60, 69, 76, 83, 91, 93, 100, 110, 122, 132, 140, 149, 152, 162, 168, 172, 190, 207, 214, 221, 224, 240, 254, 258, 268, 280, 287, 293, 299];

const W = 1080, H = 1920;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/**
 * Mode essai (réglage des caméras) : --props=fichier.json avec {"essais":[{"pos":[x,y,z],"target":[x,y,z],"fov":32}, …]} ;
 * l'image i montre l'essai i (assise de travail, ou pyramide seule si `pyr` = nombre d'assises).
 */
type Essai = {
  pyr?: number; ravalement?: number; ecorche?: boolean; pos: V3; target: V3; fov: number; bokeh?: number;
  cote?: 'est' | 'ouest'; soir?: boolean; jour?: number; vides?: number[]; equipes?: number[]; contour?: boolean; ombre?: number;
  recul?: number; brumeBasse?: number; plateau?: boolean; modele?: number;
};

// ——— mannequins de test (échelle et ombres) ———
const Mannequin: React.FC<{ at: V3; h?: number }> = ({ at, h = 1.9 }) => (
  <group position={at}>
    <mesh position={[0, h * 0.42, 0]} castShadow receiveShadow>
      <boxGeometry args={[0.42, h * 0.84, 0.3]} />
      <meshStandardMaterial color="#8a5a3a" roughness={0.9} />
    </mesh>
    <mesh position={[0, h * 0.84 + 0.22, 0]} castShadow receiveShadow>
      <boxGeometry args={[0.44, 0.44, 0.44]} />
      <meshStandardMaterial color="#7a4c30" roughness={0.9} />
    </mesh>
  </group>
);

/**
 * Une équipe pour le logement k : le traîneau des objets et son bloc, deux files de mannequins devant, deux aux
 * leviers derrière. `impact` = image du « toc » (le traîneau arrive, s'arrête en face, le bloc glisse dans son logement).
 */
const Equipe: React.FC<{ cote: 'est' | 'ouest'; k: number; f: number; impact: number; arrivee?: number; graine?: number }> = ({ cote, k, f, impact, arrivee = 12, graine = 0 }) => {
  const R = reperesAssise(cote);
  const L = R.logements[k];
  const POSE = { depart: [L.arret[0], R.yTerrasse + HAUTEUR_TRAINEAU, L.arret[2]] as V3, logement: L.sol, impact, poussees: 1 as const };
  const pose = poseBloc(f, POSE);
  const ins = instantsPose(POSE);
  const charge = f < ins.leviers;
  // le traîneau longe la rangée vers le coin : de `approche` à `arret`, arrêté quand les leviers mordent
  const u = clamp01((f - (ins.leviers - arrivee)) / arrivee);
  const xT = L.approche[0] + (L.arret[0] - L.approche[0]) * (1 - (1 - u) * (1 - u));
  const posT: V3 = [xT, R.yTerrasse + pose.sautTraineau, L.arret[2] + pose.reculTraineau];
  const cellule: V3 = [Math.floor(Math.abs(L.sol[0])), R.yTerrasse, -58];
  const hal = R.zoneHaleurs(k);
  const lev = R.zoneLeviers(k);
  const dx = xT - L.arret[0];
  const pers: V3[] = [];
  for (let i = 0; i < 4; i++) {
    const x = hal.de[0] + (hal.a[0] - hal.de[0]) * (i / 4.2) + dx;
    pers.push([x, hal.de[1], hal.de[2] - hal.ecartFiles / 2], [x + 0.4 * R.signe, hal.de[1], hal.de[2] + hal.ecartFiles / 2]);
  }
  // après la pose, les deux hommes aux leviers sont au sud du bloc
  const leviers = charge ? lev.arriere.map((p): V3 => [p[0] + dx, p[1], p[2]]) : lev.sud;
  return (
    <group>
      <Traineau position={posT} lacet={90 * R.signe} charge={charge ? 'calcaire' : false} celluleBloc={cellule} />
      {charge ? null : <PoseDuBloc f={f} {...POSE} cellule={cellule} graine={graine} />}
      {pers.map((p, i) => (
        <Mannequin key={i} at={p} />
      ))}
      {leviers.map((p, i) => (
        <Mannequin key={`l${i}`} at={p} />
      ))}
    </group>
  );
};

/** Version figée pour le mode essai : traîneau chargé, à l'approche (logement central) ou arrêté en face. */
const EquipeFixe: React.FC<{ cote: 'est' | 'ouest'; k: number; approche?: boolean }> = ({ cote, k, approche }) => (
  <Equipe cote={cote} k={k} f={approche ? 0 : 100} impact={approche ? 37 : 1000} />
);

export const PyramideTestPyramide: React.FC = () => {
  const brut = useCurrentFrame();
  const props = getInputProps() as { planche?: number; essais?: Essai[] };
  const essai = props.essais ? props.essais[Math.min(props.essais.length - 1, brut)] : null;
  const f = props.planche ? CLES[Math.min(CLES.length - 1, brut)] : brut;
  const RP = REPERES_PLATEAU;

  let cam: Cam;
  let look: Look;
  let scene: React.ReactNode;
  let shadowSize: number | undefined;
  let shadowCenter: V3 | undefined;
  let titre: string;

  if (essai) {
    const e = essai;
    const cote = e.cote ?? 'est';
    cam = { pos: e.pos, target: e.target, fov: e.fov, bokeh: e.bokeh };
    look = e.jour !== undefined ? journeeDesert(e.jour) : e.soir ? DESERT_SOIR : DESERT_AUBE;
    shadowSize = e.ombre ?? Math.max(11, Math.min(120, dist(cam.pos, cam.target) * 1.1));
    titre = `essai ${JSON.stringify(e.pos)} > ${JSON.stringify(e.target)} fov ${e.fov}`;
    if (e.pyr !== undefined) {
      const d = dist(cam.pos, cam.target);
      look = e.plateau ? brumeDesert(look, d) : lookGrandRecul(look, d);
      shadowSize = e.ombre ?? RP.ombresRecul;
      shadowCenter = [0, 0, 0];
      scene = (
        <>
          {e.plateau ? <Plateau /> : <PlateauLointain ombrePyramide={e.pyr} />}
          <Pyramide assises={e.pyr} ravalement={e.ravalement ?? 0} ecorche={e.ecorche} modele={e.modele} />
          {e.contour ? <ContourPointille depuis={e.ecorche ? 0 : e.pyr} pied={e.ecorche} /> : null}
        </>
      );
    } else {
      look = e.recul ? lookGrandRecul(look, e.recul) : lookAssise(look);
      scene = (
        <>
          <AssiseTravail cote={cote} vides={e.vides ?? [4]} brumeBasse={e.brumeBasse} />
          {(e.equipes ?? []).map((k) => (
            <EquipeFixe key={k} cote={cote} k={k} approche={k === 4} />
          ))}
          {e.contour ? <ContourPointille depuis={76} pas={5} /> : null}
        </>
      );
    }
  } else if (f < 92) {
    // ——— A et B : S03, la montée accélérée puis le ravalement, sur le vrai plateau ———
    const t = clamp01((f - 3) / 63); // les « vingt ans » : 0 → 1 (le ding tombe à l'image 66)
    const n = assisesAuTemps(t, 1);
    const r = kf(f, [[70, 0], [88, 1, E.inOut]]);
    cam = camKeys(f, [
      [0, RP.cameras.s03Debut],
      [66, RP.cameras.s03Fin, E.inOut],
    ]);
    // un seul passage du matin au soir, puis le crépuscule rosé pendant le ravalement
    look = brumeDesert(journeeDesert(kf(f, [[0, 0.04], [66, 0.86], [90, 0.97]])), dist(cam.pos, [0, 40, 0]));
    shadowSize = RP.ombresRecul;
    shadowCenter = [0, 0, 60];
    titre = f < 70 ? `A · S03 montée : ${n.toFixed(1)} assises (t = ${t.toFixed(2)})` : `B · S03 ravalement ${r.toFixed(2)}`;
    scene = (
      <>
        <Plateau creuse={0.15 + 0.85 * t} />
        <Pyramide assises={n} ravalement={r} brumeBasse={0.0004} />
        <ContourPointille depuis={n} trace={kf(f, [[0, 0.02], [5, 1, E.out]])} opacite={kf(f, [[64, 1], [69, 0]])} />
      </>
    );
  } else if (f < 150) {
    // ——— C : S04, l'écorché, du cube à la pyramide, puis la vague ———
    const cube = blocEcorche('S', 40, 92).devant;
    const pres: Cam = { pos: [cube[0] + 2.6, cube[1] + 2.2, cube[2] + 6.5], target: [cube[0], cube[1] + 0.3, cube[2]], fov: 34 };
    const rangee: Cam = { pos: [cube[0] + 9, cube[1] + 8, cube[2] + 30], target: [cube[0], cube[1], cube[2]], fov: 34 };
    const face: Cam = { pos: [-120, 70, 420], target: [0, 55, 60], fov: 34 };
    const tout: Cam = { pos: [-560, 120, 900], target: [0, 66, 0], fov: 34 };
    cam = camKeys(f, [
      [92, pres],
      [98, pres],
      [103, rangee, E.outBack],
      [108, rangee],
      [114, face, E.outBack],
      [119, face],
      [126, tout, E.outBack],
    ]);
    const r = kf(f, [[128, 0], [145, 1, E.inOut]]);
    const d = dist(cam.pos, cam.target);
    look = d > 150 ? brumeDesert(DESERT_SOIR, d) : DESERT_SOIR;
    shadowSize = Math.max(14, Math.min(RP.ombresRecul, d * 0.9));
    shadowCenter = d > 300 ? [0, 0, 0] : cam.target;
    titre = `C · S04 écorché, vague ${r.toFixed(2)}`;
    scene = (
      <>
        <Plateau />
        <Pyramide ecorche ravalement={r} brumeBasse={0.0004} />
        <ContourPointille pied jusqua={GABARIT.hauteur * (1 - r)} largeur={0.9} pxMin={5} pxMax={14} bord={2} opacite={0.95} />
      </>
    );
  } else if (f < 172) {
    // ——— G : la pyramide en chantier à mi-hauteur, vue depuis le plateau (S07, S09, S11) ———
    const plan = f < 160 ? 0 : f < 166 ? 1 : 2;
    cam = [RP.cameras.s07Fin, RP.cameras.s09, RP.cameras.s11Pied][plan];
    const d = dist(cam.pos, [0, 40, 0]);
    look = plan === 0 ? brumeDesert(DESERT_JOUR, d) : plan === 1 ? brumeDesert(DESERT_JOUR, 220) : DESERT_SOIR;
    shadowSize = plan === 0 ? RP.ombresRecul : plan === 1 ? 160 : 60;
    shadowCenter = plan === 0 ? [0, 0, 60] : plan === 1 ? [-45, 0, 150] : [-45, 0, 110];
    titre = ['G · S07 : la pyramide vue de la carrière', 'G · S09 : du haut de la rampe', 'G · S11 : au pied sud'][plan];
    scene = (
      <>
        <Plateau />
        <Pyramide assises={75} brumeBasse={plan === 0 ? 0.0004 : 0} />
        <ContourPointille depuis={75} />
      </>
    );
  } else if (f < 222) {
    // ——— D : S01 sur l'assise de travail ———
    const C = REPERES_ASSISE.cameras;
    const I = 204; // le « toc »
    cam = shake(
      camKeys(f, [
        [172, C.s01Image0],
        [204, C.s01Avant, E.linear],
        [208, C.s01Avant],
        [221, C.s01Recul, E.inOut],
      ]),
      f, I, 0.07, 10, 8,
    );
    look = lookAssise(DESERT_AUBE);
    const d = dist(cam.pos, cam.target);
    shadowSize = Math.max(11, Math.min(80, d * 1.1));
    titre = 'D · S01 : image 0, travelling avant, pose, recul';
    scene = (
      <>
        <AssiseTravail cote="est" vides={[4, 1, 7]} />
        <Equipe cote="est" k={4} f={f} impact={I} arrivee={9} />
        <Equipe cote="est" k={1} f={f} impact={300} />
        <Equipe cote="est" k={7} f={f} impact={300} />
      </>
    );
  } else if (f < 256) {
    // ——— E : S02, trois « toc » ———
    const C = REPERES_ASSISE.cameras;
    cam = camKeys(f, [
      [222, C.s02Debut],
      [256, C.s02Fin, E.linear],
    ]);
    look = lookAssise(DESERT_AUBE);
    shadowSize = 16;
    const tocs = [229, 240, 251];
    const vides = [0, 3, 6].filter((k, i) => f < tocs[i]);
    titre = `E · S02 : travelling, logements vides ${vides.join(' ')}`;
    scene = (
      <>
        <AssiseTravail cote="est" vides={[0, 3, 6]} />
        {[0, 3, 6].map((k, i) => (
          <Equipe key={k} cote="est" k={k} f={f} impact={tocs[i]} arrivee={6} graine={i + 1} />
        ))}
      </>
    );
  } else {
    // ——— F : S11, côté ouest, le soir ———
    const R = reperesAssise('ouest');
    const C = R.cameras;
    cam = camKeys(f, [
      [256, C.s11AreteBas],
      [270, C.s11AreteMilieu, E.in],
      [281, C.s11AreteHaut, E.linear],
      [291, C.s11Arrivee, E.out],
    ]);
    look = lookAssise(DESERT_SOIR);
    const d = dist(cam.pos, cam.target);
    shadowSize = Math.max(12, Math.min(120, d * 1.1));
    titre = 'F · S11 : remontée de l’arête, contour, logement vide';
    scene = (
      <>
        <AssiseTravail cote="ouest" vides={[4]} />
        <ContourPointille depuis={R.yRangee} pas={5} pxMax={40} />
      </>
    );
  }

  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={W} height={H} cam={cam} look={look} shadowSize={shadowSize} shadowCenter={shadowCenter}>
        {scene}
      </Stage>
      <div style={{ position: 'absolute', left: 30, bottom: 26, color: '#fff', font: '600 26px monospace', textShadow: '0 2px 6px #000', opacity: 0.85 }}>
        {titre} · image {f}
      </div>
    </AbsoluteFill>
  );
};
