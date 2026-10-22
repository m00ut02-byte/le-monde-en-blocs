import React from 'react';
import { AbsoluteFill, getInputProps, useCurrentFrame } from 'remotion';
import { Stage } from '../../kit/Stage';
import { camKeys, Cam, V3 } from '../../kit/camera';
import { DESERT_SOIR, journeeDesert, U_DESERT } from '../../kit/saisons';
import type { Look } from '../../kit/Stage';
import { E, kf } from '../../../anim/motion';
import { Plateau, REPERES_PLATEAU } from '../decors/Plateau';
import { Carriere, CoteDecolle, LOOK_CARRIERE, REPERES_CARRIERE } from '../decors/Carriere';
import { Labo, LOOK_LABO, REPERES_LABO } from '../decors/Labo';
import { assisesAuTemps, ContourPointille, Pyramide } from '../decors/Pyramide';
import { BlocPierre, Corde, reperesTraineau, Traineau } from '../objets';
import { Humain, leveeLevier } from '../../persos/Humain';
import { FileSilhouettes } from '../../persos/Silhouettes';

// Test de la brique « plateau » (300 images), monté COMME UN RÉALISATEUR : les vraies briques des autres agents
// (Pyramide, ContourPointille, BlocPierre, Traineau, Corde, Humain en tenue d'ouvrier, FileSilhouettes) sont posées
// aux repères exportés par Plateau, Carriere et Labo, sans aucune coordonnée écrite à la main.
//   0-74    S03 : grand recul, la fosse se creuse pendant que la pyramide monte dans son contour ;
//   75-139  S07 : départ au fond de la fosse, sortie, révélation de la pyramide en chantier (UNE seule scène) ;
//   140-149 contrôle des caméras de piste : S09 (4 images), S09 à contre-jour (3) et pied de S11 (3), au soir ;
//   150-189 S05 : la carrière (plan moyen, niveau du bas, niveau du haut, notre bloc décollé aux leviers) ;
//   190-224 S06 : le bloc au sol et son pousseur ;
//   225-299 S08 : la maquette de labo, toutes ses props animées (Mondo et sa lune : volumes témoins).

const W = 1080, H = 1920;
const RP = REPERES_PLATEAU, RC = REPERES_CARRIERE, RL = REPERES_LABO;
const AXE = RP.piste.axe;

/** Un convoi sur la piste : traîneau chargé, `detail` haleurs détaillés par file puis `sil` silhouettes, deux cordes. */
const Convoi: React.FC<{ f: number; z: number; detail?: number; sil?: number; notre?: boolean; graine?: string }> = ({ f, z, detail = 0, sil = 4, notre = false, graine = 'c' }) => {
  const y = (zz: number) => RP.piste.hauteur(zz);
  const pente = z > RP.piste.haut[2] && z < RP.piste.bas[2] ? RP.piste.penteRampe : 0;
  const pos: V3 = [AXE, y(z), z];
  const rot: V3 = [-pente, 180, 0];
  const rep = reperesTraineau(pos, rot);
  const ECART = 1.25, PREMIER = 2.3;
  return (
    <>
      <Traineau position={pos} rotation={rot} charge={notre ? 'notre' : 'calcaire'} arrime />
      {([-1, 1] as const).map((c) => {
        const x = AXE + c * 0.62;
        const zDetail = (k: number) => z - PREMIER - k * ECART;
        const zSil0 = z - PREMIER - detail * ECART, zSil1 = zSil0 - (sil - 1) * ECART;
        const zBout = sil > 0 ? zSil1 : zDetail(detail - 1);
        return (
          <React.Fragment key={c}>
            {Array.from({ length: detail }, (_, k) => (
              <Humain key={k} f={f + k * 4 + (c > 0 ? 2 : 0)} action="tireCorde" tenue="ouvrier" graine={`${graine}${c}${k}`} at={[x, RP.hauteurSol(x, zDetail(k)), zDetail(k)]} yaw={180} cote={c > 0 ? 1 : -1} pas={0} />
            ))}
            {sil > 0 ? (
              <FileSilhouettes f={f} type="haleur" n={sil} de={[x, y(zSil0), zSil0]} vers={[x, y(zSil1), zSil1]} yaw={180} pas={0} graine={`${graine}s${c}`} cote={c > 0 ? 1 : -1} contreJour={0.15} />
            ) : null}
            <Corde points={[c > 0 ? rep.attacheDroite : rep.attacheGauche, [x - c * 0.3, y(z - PREMIER) + 0.8, z - PREMIER], [x - c * 0.3, y(zBout) + 0.8, zBout - 0.4]]} f={f} />
          </React.Fragment>
        );
      })}
    </>
  );
};

/** Le chantier vu de loin : plateau, carrière, pyramide à `assises` assises sous son contour, convois sur la piste. */
const Chantier: React.FC<{ f: number; assises?: number; convois?: boolean }> = ({ f, assises = 75, convois = true }) => (
  <>
    <Plateau />
    <Carriere />
    <Pyramide assises={assises} />
    <ContourPointille depuis={assises} />
    {convois ? [166, 150, 134].map((z, n) => <Convoi key={z} f={f + n * 7} z={z} sil={6} graine={`p${n}`} />) : null}
  </>
);

const PlanS03: React.FC<{ f: number }> = ({ f }) => {
  const u = f / 74;
  const cam = camKeys(f, [[0, RP.cameras.s03Debut], [74, RP.cameras.s03Fin, E.inOut]]);
  // un seul passage du matin au soir, jusqu'au crépuscule rosé (course du soleil du kit)
  const look = RP.lookRecul(journeeDesert(U_DESERT.jour + (1 - U_DESERT.jour) * u), cam);
  // les « vingt ans » : une assise sur le rocher nu, puis la montée à cadence constante, enfin le ravalement
  const n = assisesAuTemps(Math.min(1, f / 62), 1);
  return (
    <Stage width={W} height={H} cam={cam} look={look} {...RP.ombres(cam)}>
      <Plateau creuse={kf(f, [[0, 0], [58, 1, E.linear]])} />
      <Pyramide assises={n} ravalement={kf(f, [[64, 0], [74, 1, E.inOut]])} />
      <ContourPointille depuis={n} trace={kf(f, [[0, 0], [8, 1, E.out]])} />
      {/* silhouettes qui sautillent sur la piste (rendu d'accéléré) */}
      <FileSilhouettes f={f} type="accelere" n={7} de={[AXE - 1, 0, 172]} vers={[AXE + 1, 0, 126]} glisse={0.5 * f} graine="acc" />
    </Stage>
  );
};

/** S07 : après-midi doré (soleil au sud-ouest), entre DESERT_JOUR et DESERT_SOIR. */
const APRES_MIDI = journeeDesert(0.7);

const PlanS07: React.FC<{ f: number }> = ({ f }) => {
  const c = RP.cameras;
  // 140-149 : contrôle des caméras de piste (S09 de trois quarts dos, S09 à contre-jour, pied de S11), au soir
  const piste = f >= 140;
  const cam = piste
    ? f < 144 ? c.s09 : f < 147 ? c.s09ContreJour : c.s11Pied
    : camKeys(f, [[75, c.s07Fond], [98, c.s07Fond2, E.linear], [116, c.s07Sortie, E.in], [139, c.s07Fin, E.out]]);
  const look = piste ? DESERT_SOIR : RP.lookRecul(APRES_MIDI, cam);
  const dep = RC.departTraineau.at;
  const l = f - 75;
  return (
    <Stage width={W} height={H} cam={cam} look={look} {...RP.ombres(cam)}>
      <Chantier f={l} convois={!piste} />
      {piste ? (
        f < 144 ? <Convoi f={l} z={166.5} detail={2} sil={2} notre graine="s9" /> : f < 147 ? <Convoi f={l} z={152} detail={2} sil={2} notre graine="s9" /> : <Convoi f={l} z={124.2} detail={2} sil={2} notre graine="s11" />
      ) : (
        // notre bloc au bas de la rampe : douze haleurs en deux files (quatre détaillés, huit silhouettes)
        <Convoi f={l} z={dep[2]} detail={2} sil={4} notre graine="nb" />
      )}
    </Stage>
  );
};

const INSTANTS_LEVIER = [3];

const PlanS05: React.FC<{ f: number; cote?: CoteDecolle }> = ({ f, cote = 'nord' }) => {
  const c = RC.cameras;
  const cam: Cam = f < 163 ? c.s05Large : f < 172 ? c.s05Bas : f < 181 ? c.s05Haut : c.s05Levier;
  const l = f - 150;
  const leve = f >= 181;
  const ll = f - 181;
  const H1 = RC.carriers.haut, B1 = RC.carriers.bas;
  return (
    <Stage width={W} height={H} cam={cam} look={LOOK_CARRIERE} {...RC.ombres}>
      <Plateau />
      <Carriere decolle={leve ? leveeLevier(ll, INSTANTS_LEVIER) : 0} cote={cote} />
      {/* cuivre : le carrier du haut creuse la saignée sud de notre bloc au ciseau ; pierre : celui du bas l'entaille au pic */}
      {leve ? null : <Humain f={l} action="taille" tenue="ouvrier" graine="ouni" at={H1.at} yaw={H1.lacet} cible={H1.cible} cote={H1.cote} />}
      <Humain f={l + 5} action="pic" tenue="ouvrier" graine="hemi" at={B1.at} yaw={B1.lacet} cible={B1.cible} cote={B1.cote} />
      {/* bois : deux leviers posés sur leurs cales, au nord du bloc */}
      {leve
        ? RC.leviersNord.map((lv, n) => <Humain key={n} f={ll - n * 2} action="levier" tenue="ouvrier" graine={n ? 'mer' : 'ouni'} at={lv.pieds} yaw={lv.lacet} instants={INSTANTS_LEVIER.map((t) => t)} />)
        : null}
    </Stage>
  );
};

const PlanS06: React.FC<{ f: number }> = ({ f }) => {
  const b = RC.blocSol;
  const cam = camKeys(f, [[190, RC.cameras.s06], [224, { ...RC.cameras.s06, pos: [RC.cameras.s06.pos[0] - 0.25, RC.cameras.s06.pos[1], RC.cameras.s06.pos[2] + 0.35] }, E.linear]]);
  return (
    <Stage width={W} height={H} cam={cam} look={LOOK_CARRIERE} {...RC.ombres}>
      <Plateau />
      <Carriere notreBloc={false} />
      <BlocPierre notreBloc position={b.base} />
      <Humain f={(f - 190) * 2.4} action="pousseBloc" tenue="ouvrier" graine="mer" at={b.pousseur.at} yaw={b.pousseur.lacet} tourne={70} />
    </Stage>
  );
};

/** Valeurs des props du labo pour une image (0 = début du plan) : la partition de S08. */
function partitionLabo(l: number) {
  // couloir sec : le traîneau laboure par à-coups, le bourrelet grossit
  const sec = kf(l, [[3, 0], [9, 0.07, E.out], [15, 0.08], [21, 0.15, E.out], [27, 0.16], [33, 0.22, E.out]]);
  const bourrelet = kf(l, [[4, 0], [33, 1, E.out]]);
  // quelques gouttes, puis la vague de sable mouillé
  const gouttes = kf(l, [[33, 0], [53, 1, E.linear]]);
  const mouille = kf(l, [[41, 0], [59, 1, E.out]]);
  // couloir humide : le traîneau file
  const humide = kf(l, [[57, 0], [72, 0.8, E.out]]);
  return { sec, bourrelet, gouttes, mouille, humide };
}

const PlanLabo: React.FC<{ f: number }> = ({ f }) => {
  const c = RL.cameras;
  const l = f - 225;
  const cam = camKeys(l, [[0, c.large], [15, c.sec, E.inOut], [37, c.sec], [49, c.humide, E.inOut], [74, c.humide]]);
  const p = partitionLabo(l);
  const tireSec = l < 37;
  const couloir = tireSec ? 'sec' : 'humide';
  const u = tireSec ? p.sec : p.humide;
  const lune = RL.lune(couloir, u);
  return (
    <Stage width={W} height={H} cam={cam} look={LOOK_LABO} {...RL.ombres}>
      <Labo {...p} boutSec={!tireSec} boutHumide={tireSec} />
      {/* volume témoin de Mondo (taille 3 : diamètre 4,5), sa lune qui tire et la vraie corde */}
      <mesh position={RL.mondo.centre}>
        <boxGeometry args={[4.5, 4.5, 4.5]} />
        <meshStandardMaterial color="#2b6ff2" roughness={0.6} />
      </mesh>
      <mesh position={lune}>
        <boxGeometry args={[0.9, 0.9, 0.9]} />
        <meshStandardMaterial color="#fffdf2" roughness={0.6} />
      </mesh>
      <Corde points={[RL.attacheCorde(couloir, u), lune]} f={l} epaisseur={0.16} pas={0.3} />
    </Stage>
  );
};

// ——— mode exploration (réglage des caméras et de la lumière sans toucher au code) ———
//   npx remotion still src/index.ts PyramideTestPlateau x.png --gl=angle --props=essai.json
//   essai.json : {"vue":"carriere","cam":{"pos":[…],"target":[…],"fov":40},"u":0.19,"look":{"hemiIntensity":0.25}}
//   ou plusieurs essais d'un coup, un par image : {"essais":[{…},{…}]} puis
//   npx remotion render src/index.ts PyramideTestPlateau dossier --sequence --image-format=png --frames=0-1 --gl=angle --props=essais.json
// vue : 'carriere' (plan rapproché : plateau, carrière, ouvriers) | 'plateau' (le chantier : pyramide à h assises,
// contour, convois) | 'labo'
type Essai = {
  vue?: 'carriere' | 'plateau' | 'labo';
  cam?: Cam;
  /** instant de la journée du désert (0 = aube, 0,192 = matinée, 0,89 = soir, 1 = crépuscule) */
  u?: number;
  look?: Partial<Look>;
  /** assises posées (vue plateau) */
  h?: number;
  creuse?: number;
  ombres?: number;
  /** vue labo : image de la partition (0 à 74) ou props directes */
  labo?: Record<string, number>;
  l?: number;
  /** vue carrière : côté et valeur du décollement, image locale des ouvriers */
  cote?: CoteDecolle;
  decolle?: number;
  /** vue carrière : ajoute le bloc au sol de S06 et son pousseur */
  s06?: boolean;
  /** vue plateau : z du convoi de notre bloc sur la piste (seul convoi affiché alors) */
  zNotre?: number;
  /** false : look brut, sans lookRecul */
  recul?: boolean;
};
const Exploration: React.FC<{ e: Essai; f: number }> = ({ e, f }) => {
  const cam = e.cam ?? RC.cameras.s05Large;
  if (e.vue === 'labo')
    return (
      <Stage width={W} height={H} cam={cam} look={{ ...LOOK_LABO, ...e.look }} {...RL.ombres}>
        <Labo {...(e.l !== undefined ? partitionLabo(e.l) : {})} {...e.labo} />
      </Stage>
    );
  const base = journeeDesert(e.u ?? U_DESERT.jour);
  if (e.vue === 'plateau') {
    const look = { ...(e.recul === false ? base : RP.lookRecul(base, cam)), ...e.look };
    const ombres = e.ombres ? { shadowSize: e.ombres } : RP.ombres(cam);
    return (
      <Stage width={W} height={H} cam={cam} look={look} {...ombres}>
        <Plateau creuse={e.creuse ?? 1} />
        <Carriere />
        <Pyramide assises={e.h ?? 75} />
        <ContourPointille depuis={e.h ?? 75} />
        {e.zNotre
          ? null
          : [166, 150, 134].map((z, n) => <Convoi key={z} f={f + n * 7} z={z} sil={6} graine={`p${n}`} />)}
        <Convoi f={f} z={e.zNotre ?? RC.departTraineau.at[2]} detail={2} sil={e.zNotre ? 2 : 4} notre graine="nb" />
      </Stage>
    );
  }
  const b = RC.blocSol;
  const H1 = RC.carriers.haut, B1 = RC.carriers.bas;
  const t = e.l ?? 12;
  const leve = e.decolle !== undefined;
  return (
    <Stage width={W} height={H} cam={cam} look={{ ...LOOK_CARRIERE, ...(e.u !== undefined ? { sunDir: base.sunDir } : {}), ...e.look }} shadowSize={e.ombres ?? RC.ombres.shadowSize}>
      <Plateau />
      <Carriere decolle={e.decolle ?? 0} cote={e.cote ?? 'nord'} />
      {leve ? null : <Humain f={t} action="taille" tenue="ouvrier" graine="ouni" at={H1.at} yaw={H1.lacet} cible={H1.cible} cote={H1.cote} />}
      <Humain f={t + 5} action="pic" tenue="ouvrier" graine="hemi" at={B1.at} yaw={B1.lacet} cible={B1.cible} cote={B1.cote} />
      {leve ? RC.leviersNord.map((lv, n) => <Humain key={n} f={t} action="levier" tenue="ouvrier" graine={n ? 'mer' : 'ouni'} at={lv.pieds} yaw={lv.lacet} instants={[t - 8]} />) : null}
      {e.s06 ? (
        <>
          <BlocPierre notreBloc position={b.base} />
          <Humain f={40} action="pousseBloc" tenue="ouvrier" graine="mer" at={b.pousseur.at} yaw={b.pousseur.lacet} tourne={70} />
        </>
      ) : null}
    </Stage>
  );
};

export const PyramideTestPlateau: React.FC = () => {
  const f = useCurrentFrame();
  const props = getInputProps() as Essai & { essais?: Essai[] };
  const essai = props?.essais ? props.essais[Math.min(f, props.essais.length - 1)] : props && (props.vue || props.cam) ? props : null;
  if (essai)
    return (
      <AbsoluteFill style={{ background: '#000' }}>
        <Exploration e={essai} f={f} />
      </AbsoluteFill>
    );
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {f < 75 ? <PlanS03 f={f} /> : f < 150 ? <PlanS07 f={f} /> : f < 190 ? <PlanS05 f={f} /> : f < 225 ? <PlanS06 f={f} /> : <PlanLabo f={f} />}
    </AbsoluteFill>
  );
};
