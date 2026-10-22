import React from 'react';
import * as THREE from 'three';
import { AbsoluteFill, getInputProps, useCurrentFrame } from 'remotion';
import { Stage } from '../../kit/Stage';
import type { Cam, V3 } from '../../kit/camera';
import { camKeys } from '../../kit/camera';
import { E, kf, wobble } from '../../../anim/motion';
import { Hangar, LOOK_HANGAR, REPERES_HANGAR as RH } from '../decors/Hangar';
import { TerrainAviation, LOOK_TERRAIN, REPERES_TERRAIN as RT } from '../decors/Terrain';
import { MaquetteRoute, LOOK_MAQUETTE_ROUTE, REPERES_MAQUETTE as RM } from '../decors/Maquette';
import { TableStudio, LOOK_TABLE, REPERES_TABLE as RTA } from '../decors/TableStudio';

// Banc d'essai des décors « intérieurs » : une visite de chaque décor aux cadrages prévus (300 images), avec des
// BOUCHE-TROUS (pavés unis) à la place des personnages et des objets des autres agents.
//   0-74    hangar (S06) : la porte s'ouvre, le tas, le garde dans l'embrasure
//   75-149  maquette (S04) : le pointillé suit la route puis franchit les montagnes qui poussent
//   150-209 table d'atelier (S07) : la caisse descend, touche, s'ouvre
//   210-259 terrain (S08) : plan large, une caisse tombe
//   260-299 terrain (S09) : gros plan au ras de l'herbe
// Images fixes : --props=fichier.json avec { "vue": "hangar" | "maquette" | "table" | "terrain", "camNom": "serre",
//   "cam": { … }, "porte": 1, "u": 0.5, "m": 1, "y": 0, "ouvre": 1, "l": 30, "nu": true }

type Entree = { vue?: 'hangar' | 'maquette' | 'table' | 'terrain'; cam?: Partial<Cam>; camNom?: string; porte?: number; u?: number; m?: number; l?: number; nu?: boolean; y?: number; ouvre?: number };

const mats = new Map<string, THREE.MeshStandardMaterial>();
const mat = (c: string) => {
  let m = mats.get(c);
  if (!m) mats.set(c, (m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, metalness: 0 })));
  return m;
};
const P: React.FC<{ at: V3; size: V3; c: string; rot?: V3 }> = ({ at, size, c, rot }) => (
  <mesh position={at} scale={size} rotation={rot ? [rot[0], rot[1], rot[2]] : undefined} material={mat(c)} castShadow receiveShadow>
    <boxGeometry />
  </mesh>
);

/** Garde bouche-trou : 1,9 de haut, chemise kaki, chapeau. */
const Garde: React.FC<{ at: V3; lacet?: number }> = ({ at, lacet = 0 }) => (
  <group position={at} rotation={[0, (lacet * Math.PI) / 180, 0]}>
    <P at={[-0.14, 0.42, 0]} size={[0.24, 0.84, 0.26]} c="#3d3a36" />
    <P at={[0.14, 0.42, 0]} size={[0.24, 0.84, 0.26]} c="#3d3a36" />
    <P at={[0, 1.15, 0]} size={[0.6, 0.66, 0.32]} c="#a8935a" />
    <P at={[-0.4, 1.12, 0]} size={[0.18, 0.66, 0.2]} c="#a8935a" />
    <P at={[0.4, 1.12, 0]} size={[0.18, 0.66, 0.2]} c="#a8935a" />
    <P at={[0, 1.67, 0]} size={[0.46, 0.4, 0.42]} c="#e0b08a" />
    <P at={[0, 1.88, 0]} size={[0.86, 0.06, 0.82]} c="#8a7446" />
    <P at={[0, 1.96, 0]} size={[0.46, 0.16, 0.44]} c="#8a7446" />
  </group>
);
/** Castor bouche-trou (1,2 de long). */
const Castor: React.FC<{ at: V3; lacet?: number }> = ({ at, lacet = 0 }) => (
  <group position={at} rotation={[0, (lacet * Math.PI) / 180, 0]}>
    <P at={[0, 0.32, -0.1]} size={[0.6, 0.56, 0.8]} c="#8a8076" />
    <P at={[0, 0.5, 0.42]} size={[0.56, 0.5, 0.46]} c="#948a80" />
    <P at={[0, 0.08, -0.7]} size={[0.4, 0.1, 0.5]} c="#4a3f38" />
  </group>
);
/** Caisse bouche-trou : deux moitiés à charnière (ouvre 0 → 1), sous un parachute (toile 0 = pas de toile). */
const Caisse: React.FC<{ at: V3; ouvre?: number; toile?: number }> = ({ at, ouvre = 0, toile = 1 }) => (
  <group position={at}>
    {[-1, 1].map((s) => (
      <group key={s} rotation={[0, 0, (-s * ouvre * 78 * Math.PI) / 180]}>
        <P at={[s * 0.36, 0.5, 0]} size={[0.7, 1.0, 1.0]} c={s < 0 ? '#d9b77e' : '#cfab72'} />
        <P at={[s * 0.36, 0.5, 0.505]} size={[0.5, 0.12, 0.02]} c="#3a2c1c" />
      </group>
    ))}
    {toile > 0 ? (
      <group>
        <P at={[0, 4.6, 0]} size={[5.4 * toile, 0.9, 5.4 * toile]} c="#f1ece0" />
        <P at={[0, 5.2, 0]} size={[3.6 * toile, 0.6, 3.6 * toile]} c="#f6f2e8" />
        {[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b], k) => (
          <P key={k} at={[a * 1.4 * toile, 2.6, b * 1.4 * toile]} size={[0.05, 3.5, 0.05]} c="#b8ad94" rot={[b * 0.5 * toile, 0, -a * 0.5 * toile]} />
        ))}
      </group>
    ) : null}
  </group>
);
/** Tas de parachutes bouche-trou : ballots blancs et kaki empilés en cône. */
const Tas: React.FC<{ at: V3; rayon: number; hauteur: number }> = ({ at, rayon, hauteur }) => (
  <group position={at}>
    {Array.from({ length: 46 }, (_, k) => {
      const etage = Math.floor(k / 9), n = k % 9;
      const r = rayon * (1 - etage / 5.6) * (n === 8 ? 0 : 0.72);
      const a = (n / 8) * Math.PI * 2 + etage * 0.5;
      return <P key={k} at={[Math.cos(a) * r, 0.35 + etage * (hauteur / 5.4), Math.sin(a) * r]} size={[1.25, 0.72, 1.0]} c={['#e9e3d0', '#d8d1ba', '#b9b08f', '#f1ece0', '#a39b78'][k % 5]} rot={[0, a + k, (k % 3) * 0.12]} />;
    })}
  </group>
);

export const ParachuteTestDecorsInterieurs: React.FC = () => {
  const f = useCurrentFrame();
  const e = getInputProps() as Entree;
  const vue = e.vue ?? (f < 75 ? 'hangar' : f < 150 ? 'maquette' : f < 210 ? 'table' : 'terrain');
  const fixe = e.vue !== undefined;
  const l = e.l ?? f;
  const surcharge = (c: Cam): Cam => ({ ...c, ...(e.cam ?? {}) }) as Cam;

  if (vue === 'hangar') {
    const t = fixe ? l : f;
    const porte = e.porte ?? kf(t, [[12, 0], [40, 1, E.out]]) + wobble(t, 40, 0.04, 3, 6);
    const base = (RH.cameras as Record<string, Cam>)[e.camNom ?? 'plan'];
    const cam = surcharge(fixe ? base : camKeys(t, [[0, base], [74, { ...base, pos: [base.pos[0] + 0.25, base.pos[1], base.pos[2] - 0.5] }, E.linear]]));
    return (
      <AbsoluteFill style={{ background: '#000' }}>
        <Stage width={1080} height={1920} cam={cam} look={LOOK_HANGAR} {...RH.ombres}>
          <Hangar f={t} porte={porte} />
          {e.nu ? null : (
            <>
              <Tas at={RH.tas.centre} rayon={RH.tas.rayon} hauteur={RH.tas.hauteur} />
              {porte > 0.5 ? <Garde at={RH.garde.embrasure} lacet={RH.garde.lacet} /> : null}
            </>
          )}
        </Stage>
      </AbsoluteFill>
    );
  }

  if (vue === 'maquette') {
    const t = fixe ? l : f - 75;
    const u = e.u ?? kf(t, [[4, 0], [68, 1, E.inOut]]);
    const m = e.m ?? RM.montagnesPour(u);
    const cam = surcharge(e.camNom ? (RM.cameras as Record<string, Cam>)[e.camNom] : RM.camera(u, m));
    return (
      <AbsoluteFill style={{ background: '#000' }}>
        <Stage width={1080} height={1920} cam={cam} look={LOOK_MAQUETTE_ROUTE} {...RM.ombres}>
          <MaquetteRoute f={t} pointille={u} montagnes={m} />
        </Stage>
      </AbsoluteFill>
    );
  }

  if (vue === 'table') {
    const t = fixe ? l : f - 150;
    const y = e.y ?? kf(t, [[0, RTA.yDepart], [26, 0, E.in]]) + Math.max(0, wobble(t, 26, 0.12, 4, 9));
    const ouvre = e.ouvre ?? kf(t, [[30, 0], [40, 1, E.outBack]]);
    const base = (RTA.cameras as Record<string, Cam>)[e.camNom ?? 'plan'];
    const cam = surcharge(fixe ? base : camKeys(t, [[0, RTA.cameras.haut], [26, RTA.cameras.plan, E.inOut], [59, RTA.cameras.serre, E.inOut]]));
    return (
      <AbsoluteFill style={{ background: '#000' }}>
        <Stage width={1080} height={1920} cam={cam} look={LOOK_TABLE} {...RTA.ombres}>
          <TableStudio f={t} />
          {e.nu ? null : <Caisse at={[0, y, 0]} ouvre={ouvre} toile={0.5 * (1 - 0.6 * ouvre)} />}
        </Stage>
      </AbsoluteFill>
    );
  }

  // terrain : S08 (plan large) puis S09 (ras de l'herbe)
  const s09 = fixe ? (e.camNom ?? '').startsWith('s09') : f >= 260;
  const t = fixe ? l : s09 ? f - 260 : f - 210;
  const base = (RT.cameras as Record<string, Cam>)[e.camNom ?? (s09 ? 's09Ras' : 's08Large')];
  const cam = surcharge(fixe ? base : s09 ? camKeys(t, [[0, RT.cameras.s09Ras], [39, RT.cameras.s09Fin, E.inOut]]) : base);
  const y = e.y ?? (s09 ? 0 : kf(t, [[0, RT.yLacher], [30, 0, E.in]]) + Math.max(0, wobble(t, 30, 0.2, 4, 8)));
  const ouvre = e.ouvre ?? (s09 ? 1 : kf(t, [[32, 0], [40, 1, E.outBack]]));
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={1080} height={1920} cam={cam} look={LOOK_TERRAIN} {...RT.ombres(cam)}>
        <TerrainAviation f={fixe ? l : f} />
        {e.nu ? null : (
          <>
            <Caisse at={[RT.chute[0], y, RT.chute[2]]} ouvre={ouvre} toile={s09 ? 0 : 1 - 0.7 * ouvre} />
            <Garde at={s09 ? RT.garde.s09Fin : RT.garde.s08} lacet={RT.garde.lacet} />
            {ouvre > 0.6 ? <Castor at={s09 ? RT.castor.arret : RT.castor.sortie} lacet={20} /> : null}
          </>
        )}
      </Stage>
    </AbsoluteFill>
  );
};
