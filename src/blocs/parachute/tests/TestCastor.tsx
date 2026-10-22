import React from 'react';
import { AbsoluteFill, getInputProps, useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage, GOLDEN_HOUR } from '../../kit/Stage';
import { VoxelWorld } from '../../kit/World';
import { B, Grid } from '../../kit/voxel';
import { hash2 } from '../../kit/noise';
import { Cam, camKeys, V3 } from '../../kit/camera';
import { Box, Joint } from '../../kit/rig';
import { noise } from '../../../anim/motion';
import { ASSISE_CAISSE, Castor, deplacementCastor, imagesRetour } from '../../castor/Castor';
import type { ActionCastor, CastorProps } from '../../castor/Castor';

// Banc d'essai des extensions du castor pour la vidéo 3 (300 images), en plans serrés :
//   0-24   caisseVent (castor ordinaire, affolé)        24-48   caisseSerein (Geronimo)
//  48-72   surchauffe                                   72-150  sortCaisse niveaux 1, 2, 3 (26 images chacun)
// 150-272  retourCaisse (soupir, demi-tour, grimpe, bras croisés, regard caméra)
// 272-300  fier (Geronimo) + file (un castor ordinaire passe derrière)
// Une seule action sur toute la durée, en gros plan :
//   --props='{"essai":"surchauffe","variante":"geronimo","niveau":2,"vue":"face"}'  (vue : face, trois, large, cote)

const DIST_RETOUR = 1.3;

// ——— un coin de prairie (mémorisé au niveau du module : une seule instance) ———
function prairie() {
  const g = new Grid(30, 14, 30);
  for (let z = 0; z < 30; z++)
    for (let x = 0; x < 30; x++) {
      g.fill(x, 0, z, x, 1, z, B.stone);
      g.set(x, 2, z, B.dirt);
      g.set(x, 3, z, hash2(x, z, 3) > 0.92 ? B.coarse : B.grass);
      if (hash2(x, z, 12) > 0.93 && Math.hypot(x - 15, z - 15) > 4) g.set(x, 4, z, B.reeds);
    }
  // quelques conifères en fond (du côté opposé à la caméra)
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const x = Math.round(15 + Math.sin(a) * (10 + 3 * hash2(i, 1, 5))), z = Math.round(15 + Math.cos(a) * (10 + 3 * hash2(i, 2, 5)));
    if (x < 1 || x > 28 || z < 1 || z > 28 || (x - 15) * -0.5 + (z - 15) * -0.87 > 1) continue;
    const h = 4 + Math.floor(hash2(i, 3, 5) * 4);
    g.fill(x, 4, z, x, 4 + h, z, i % 4 ? B.log : B.birch);
    for (let k = 2; k <= h + 1; k++) {
      const r = Math.max(0, Math.floor((h + 2 - k) / 2));
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) if (Math.abs(dx) + Math.abs(dz) <= r + 0.5 && (dx || dz || k > h)) g.set(x + dx, 4 + k, z + dz, i % 4 ? B.spruce : B.aspen);
    }
  }
  return g;
}
const PRAIRIE = prairie();

// ——— repère de la scène : origine au sol, sujet tourné vers le soleil ———
const O: V3 = [15, 4, 15];
const YAW = -150;
const loc = (l: V3): V3 => {
  const a = (YAW * Math.PI) / 180;
  return [O[0] + l[0] * Math.cos(a) + l[2] * Math.sin(a), O[1] + l[1], O[2] - l[0] * Math.sin(a) + l[2] * Math.cos(a)];
};

/**
 * Caisse BOUCHE-TROU en planches (la vraie est dans parachute/objets). Intérieur ASSISE_CAISSE.largeur × profondeur,
 * bord avant bas (les pattes s'y agrippent), trois autres parois plus hautes. Ancrage : centre du plancher intérieur.
 */
const PLANCHES = ['#c9a063', '#b98d52', '#d3ab6e', '#c09658'];
const CaisseTest: React.FC<{ at: V3; yaw?: number }> = ({ at, yaw = 0 }) => {
  const e = 0.05;
  const lx = ASSISE_CAISSE.largeur + 0.02, lz = ASSISE_CAISSE.profondeur + 0.02;
  const mur = 0.6, bord = ASSISE_CAISSE.bord[0];
  return (
    <Joint at={at} rot={[0, yaw, 0]}>
      <Box size={[lx + 2 * e, e, lz + 2 * e]} at={[0, -e / 2, 0]} color="#a57c45" />
      {[0, 1, 2].map((i) => (
        <group key={i}>
          <Box size={[lx + 2 * e, mur / 3 - 0.008, e]} at={[0, (mur / 3) * (i + 0.5), -(lz + e) / 2]} color={PLANCHES[i]} />
          <Box size={[e, mur / 3 - 0.008, lz]} at={[(lx + e) / 2, (mur / 3) * (i + 0.5), 0]} color={PLANCHES[(i + 1) % 4]} />
          <Box size={[e, mur / 3 - 0.008, lz]} at={[-(lx + e) / 2, (mur / 3) * (i + 0.5), 0]} color={PLANCHES[(i + 2) % 4]} />
        </group>
      ))}
      {[0, 1].map((i) => (
        <Box key={i} size={[lx + 2 * e, bord / 2 - 0.008, e]} at={[0, (bord / 2) * (i + 0.5), (lz + e) / 2]} color={PLANCHES[(i + 3) % 4]} />
      ))}
      {/* montants d'angle */}
      {[-1, 1].map((sx) => (
        <Box key={sx} size={[e + 0.012, mur, e + 0.012]} at={[(sx * (lx + e)) / 2, mur / 2, -(lz + e) / 2]} color="#8a6436" />
      ))}
    </Joint>
  );
};

type Vue = 'face' | 'trois' | 'large' | 'cote';
const VUES: Record<Vue, (assis: boolean, z: number) => Cam> = {
  face: (assis, z) => ({ pos: loc([0.15, assis ? 1.0 : 0.75, z + 3.9]), target: loc([0, assis ? 0.72 : 0.45, z + 0.2]), fov: 34, bokeh: 2.5 }),
  trois: (assis, z) => ({ pos: loc([1.9, assis ? 1.1 : 0.85, z + 3.4]), target: loc([0, assis ? 0.7 : 0.45, z + 0.2]), fov: 36, bokeh: 2.5 }),
  large: (_a, z) => ({ pos: loc([1.4, 1.5, z + 4.4]), target: loc([0, 0.6, z - 0.2]), fov: 40, bokeh: 1.5 }),
  cote: (assis, z) => ({ pos: loc([2.8, assis ? 1.0 : 0.8, z + 0.5]), target: loc([0, assis ? 0.75 : 0.5, z]), fov: 36, bokeh: 2.5 }),
};
const ASSISES: ActionCastor[] = ['caisseVent', 'caisseSerein', 'surchauffe', 'sortCaisse', 'assisCroise'];

type Plan = { cam: Cam; castors: (CastorProps & { key: string })[]; caisses: V3[] };

function planEssai(f: number, essai: ActionCastor, variante: CastorProps['variante'], niveau: CastorProps['niveau'], vue: Vue): Plan {
  const assis = ASSISES.includes(essai);
  const retour = essai === 'retourCaisse';
  const z0 = retour ? DIST_RETOUR : 0;
  const z = z0 + deplacementCastor(essai, f, 1, undefined, DIST_RETOUR);
  return {
    cam: VUES[vue](assis && essai !== 'sortCaisse', vue === 'large' ? 0.4 : z),
    castors: [{ key: 'e', f, action: essai, at: loc([0, 0, z0]), yaw: YAW, variante, niveau, distance: DIST_RETOUR, graine: 'essai' }],
    caisses: assis || retour ? [loc([0, 0, 0])] : [],
  };
}

function planBanc(f: number): Plan {
  const caisse = [loc([0, 0, 0])];
  if (f < 24)
    return {
      cam: camKeys(f, [[0, VUES.trois(true, 0)], [24, { ...VUES.trois(true, 0), pos: loc([1.0, 1.05, 2.3]) }]]),
      castors: [{ key: 'vent', f: f + 20, action: 'caisseVent', at: loc([0, 0, 0]), yaw: YAW, graine: 'vent' }],
      caisses: caisse,
    };
  if (f < 48)
    return {
      cam: camKeys(f, [[24, { ...VUES.trois(true, 0), pos: loc([-1.1, 1.1, 2.3]) }], [48, { ...VUES.trois(true, 0), pos: loc([-0.8, 1.05, 2.3]) }]]),
      castors: [{ key: 'serein', f: f - 24 + 30, action: 'caisseSerein', at: loc([0, 0, 0]), yaw: YAW, variante: 'geronimo', graine: 'geronimo' }],
      caisses: caisse,
    };
  if (f < 72)
    return {
      cam: camKeys(f, [[48, VUES.face(true, 0)], [72, { ...VUES.face(true, 0), pos: loc([0.4, 1.0, 2.4]) }]]),
      castors: [{ key: 'chaud', f: f - 48 + 30, action: 'surchauffe', at: loc([0, 0, 0]), yaw: YAW, graine: 'chaud' }],
      caisses: caisse,
    };
  if (f < 150) {
    const n = (Math.floor((f - 72) / 26) + 1) as 1 | 2 | 3;
    const l = (f - 72) % 26;
    const z = deplacementCastor('sortCaisse', l);
    return {
      cam: { pos: loc([1.5, 1.0, 4.3 + z * 0.4]), target: loc([0, 0.5, 0.2 + z * 0.6]), fov: 38, bokeh: 2 },
      castors: [{ key: `sort${n}`, f: l, action: 'sortCaisse', niveau: n, at: loc([0, 0, 0]), yaw: YAW, variante: 'geronimo', graine: 'geronimo' }],
      caisses: caisse,
    };
  }
  if (f < 272) {
    const l = f - 150;
    const I = imagesRetour(DIST_RETOUR);
    const z = DIST_RETOUR + deplacementCastor('retourCaisse', l, 1, undefined, DIST_RETOUR);
    return {
      cam: camKeys(l, [
        [0, { pos: loc([0.9, 0.8, DIST_RETOUR + 2.5]), target: loc([0, 0.5, DIST_RETOUR + 0.1]), fov: 36, bokeh: 2.5 }],
        [I.demiTour, { pos: loc([1.0, 0.85, DIST_RETOUR + 2.6]), target: loc([0, 0.45, DIST_RETOUR]), fov: 36, bokeh: 2.5 }],
        [I.dedans, { pos: loc([1.0, 1.0, 2.9]), target: loc([0, 0.55, 0.2]), fov: 36, bokeh: 2.5 }],
        [I.croise, { pos: loc([0.7, 1.05, 2.5]), target: loc([0, 0.8, 0.2]), fov: 34, bokeh: 3 }],
        [I.fin, { pos: loc([0.45, 1.0, 2.3]), target: loc([0, 0.84, 0.2]), fov: 33, bokeh: 3 }],
      ]),
      castors: [{ key: 'retour', f: l, action: 'retourCaisse', distance: DIST_RETOUR, at: loc([0, 0, DIST_RETOUR]), yaw: YAW, variante: 'geronimo', graine: 'geronimo', cible: l < I.demiTour ? loc([0.8, 2.2, z + 2]) : undefined }],
      caisses: caisse,
    };
  }
  const l = f - 272;
  return {
    cam: { pos: loc([1.2, 0.9, 4.2]), target: loc([0, 0.55, -0.2]), fov: 38, bokeh: 1.5 },
    castors: [
      { key: 'fier', f: l, action: 'fier', at: loc([0, 0, 0]), yaw: YAW, variante: 'geronimo', graine: 'geronimo' },
      { key: 'file', f: l + 6, action: 'file', at: loc([1.3, 0, -1.3]), yaw: YAW - 90, graine: 'jeune' },
    ],
    caisses: [],
  };
}

export const ParachuteTestCastor: React.FC = () => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const props = getInputProps() as { essai?: ActionCastor; variante?: CastorProps['variante']; niveau?: 1 | 2 | 3; vue?: Vue };
  const plan = props.essai ? planEssai(f, props.essai, props.variante, props.niveau, props.vue ?? 'trois') : planBanc(f);
  const vit: V3 = [0.02 * noise('cx', f / 40), 0.015 * noise('cy', f / 50), 0];
  const cam: Cam = { ...plan.cam, pos: [plan.cam.pos[0] + vit[0], plan.cam.pos[1] + vit[1], plan.cam.pos[2]] };
  return (
    <AbsoluteFill>
      <Stage width={width} height={height} cam={cam} look={GOLDEN_HOUR} shadowSize={6} shadowCenter={plan.cam.target}>
        <VoxelWorld grid={PRAIRIE} />
        {plan.caisses.map((c, i) => (
          <CaisseTest key={i} at={c} yaw={YAW} />
        ))}
        {plan.castors.map(({ key, ...c }) => (
          <Castor key={key} {...c} />
        ))}
      </Stage>
    </AbsoluteFill>
  );
};
