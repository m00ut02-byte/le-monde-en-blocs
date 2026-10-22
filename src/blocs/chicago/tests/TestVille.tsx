import React from 'react';
import { AbsoluteFill, getInputProps, useCurrentFrame } from 'remotion';
import { Stage } from '../../kit/Stage';
import type { Cam, V3 } from '../../kit/camera';
import { Humain } from '../../persos/Humain';
import { Mule } from '../../persos/Mule';
import { RueBoueuse, REPERES_RUE as RR, LOOK_RUE_JOUR, LOOK_MIASME, LOOK_APRES_MIDI } from '../decors/Rue';
import { MaisonBois, reperesMaison } from '../decors/MaisonBois';
import { Pancarte } from '../objets/Pancarte';

// Banc d'essai de la rue (agent « rue ») : 8 vues de 36 images (S03, S03 large, S04, S06, S01, S09, S10, contrechamp).
// Témoins : un humain de 1,9 et la Mule enfoncée de 0,9 ; S06 : la maison roule (avance 0 → 4) et le rondin est porté.
// Props d'entrée facultatives : { vue, cam, avance, porte, enfoncement, eclaboussure }.

const VUES = ['s03', 's03Large', 's04', 's06', 's01', 's09', 's10', 'contrechamp'] as const;
type Vue = (typeof VUES)[number];
const D = 36;

export const ChicagoTestVille: React.FC = () => {
  const frame = useCurrentFrame();
  const p = getInputProps() as { vue?: Vue; cam?: Cam; avance?: number; porte?: number; enfoncement?: number; eclaboussure?: number };
  const vue: Vue = p.vue ?? VUES[Math.min(VUES.length - 1, Math.floor(frame / D))];
  const l = frame % D;
  const cam = p.cam ?? RR.cameras[vue];
  const look = vue === 's04' ? LOOK_MIASME : vue === 's03' || vue === 's03Large' ? LOOK_RUE_JOUR : LOOK_APRES_MIDI;
  const malade = vue === 's04' ? 1 : 0;
  const avance = p.avance ?? (vue === 's06' ? 1.2 + (2.8 * l) / D : 0);
  const porte = p.porte ?? (vue === 's06' ? Math.max(0, (l - 6) / (D - 6)) : 0);
  const emplacement: false | [number, number] = vue === 's01' || vue === 's09' || vue === 's10' || vue === 'contrechamp' ? [-10, 10] : false;
  const yPan = RR.hauteur(RR.s03.pancarte.at[0], RR.s03.pancarte.at[2]);
  const R = reperesMaison(avance, porte, RR.s06.maison.at);
  const temoin: V3 = vue === 's04' ? RR.s04.passant.at : vue === 's10' ? [1.4, 0.25, 1.2] : vue === 's01' || vue === 's09' || vue === 'contrechamp' ? [2.5, 0.25, 1.3] : RR.s03.planteur.at;
  return (
    <AbsoluteFill style={{ background: '#222' }}>
      <Stage width={1080} height={1920} cam={cam} look={look} frame={frame} {...RR.ombres(cam)}>
        <RueBoueuse f={frame} malade={malade} allume={malade} emplacement={emplacement} lumieresX={vue === 's04' || vue.startsWith('s03') ? RR.scene : 0} />
        <Mule f={frame} action="repos" at={RR.s03.mule.at} yaw={RR.s03.mule.yaw} />
        <Pancarte at={[RR.s03.pancarte.at[0], yPan, RR.s03.pancarte.at[2]]} lacet={RR.s03.pancarte.lacet} enfoncement={p.enfoncement ?? 1} eclaboussure={p.eclaboussure ?? 0.8} />
        <Humain f={frame} action="idle" tenue="curieux" at={temoin} yaw={vue === 's04' ? RR.s04.passant.yaw : 0} graine="temoin" />
        {vue === 's06' ? (
          <>
            <MaisonBois at={RR.s06.maison.at} avance={avance} porte={porte} f={frame} />
            <Mule f={frame} action="marche" at={R.mule.at} yaw={R.mule.yaw} />
            {R.porteurs?.map((q, i) => <Humain key={i} f={frame + i * 7} action="idle" tenue="curieux" at={q.at} yaw={q.yaw} graine={'porteur' + i} />)}
            {(['pere', 'mere', 'enfant'] as const).map((k) => (
              <Humain key={k} f={frame} action="idle" tenue="curieux" at={R.places[k].at} yaw={0} taille={k === 'enfant' ? 0.62 : 0.72} graine={k} />
            ))}
          </>
        ) : null}
      </Stage>
    </AbsoluteFill>
  );
};
