import React from 'react';
import type { V3 } from '../../../kit/camera';
import { Humain } from '../../../persos/Humain';
import { REPERES_TRIBUNAL as RT } from '../../decors/index';
import { motDe } from '../../timing';

// Les gens du tribunal (S11, S12) : juge, 12 jurés, Holmes au banc des accusés, rescapés qui le désignent, public assis.

/** image où les rescapés commencent à désigner Holmes (« rescapés ») */
export const DESIGNE_DEBUT = motDe('L11', 'rescap') - 2;
/** Holmes relève la tête sur « Le seul jugé » */
export const HOLMES_LEVE = motDe('L11', 'seul', 1) - 6;

/** public debout : [tenue, variante, désigne ?, retard] */
const PUBLIC: ['emigrant' | 'emigrante', string, boolean, number][] = [
  ['emigrante', '0', true, 4], ['emigrant', '1', true, 0], ['emigrante', '1', false, 0],
  ['emigrant', '0', true, 7], ['emigrant', '2', true, 2], ['emigrante', '0', false, 0],
];
/** public assis sur les bancs du fond : [x, rang, tenue, variante] */
const ASSIS: [number, number, 'emigrant' | 'emigrante', string][] = [
  [-3.6, 1, 'emigrante', '1'], [-2.3, 1, 'emigrant', '2'], [2.4, 1, 'emigrant', '0'], [3.6, 1, 'emigrante', '0'],
  [-3.0, 2, 'emigrant', '1'], [-1.6, 2, 'emigrante', '0'], [1.7, 2, 'emigrante', '1'], [3.1, 2, 'emigrant', '2'],
];

export const Salle: React.FC<{ f: number; jugeParle?: boolean; holmes?: boolean; holmesLeve?: boolean }> = ({ f, jugeParle = false, holmes = true, holmesLeve = false }) => {
  const a = RT.accuse;
  return (
    <>
      <Humain f={f} tenue="juge1842" action="assisRoulis" posture="assis" roulis={0} at={RT.juge.assise} yaw={RT.juge.yaw} expr="determine" parle={jugeParle} graine="juge" />
      {RT.jures.map((j, k) => (
        <Humain key={k} f={f + k * 7} tenue="jure1842" variante={String(k % 3)} action="assisRoulis" posture="assis" roulis={0} at={j.assise} yaw={j.yaw + 6 * Math.sin(k * 2.1)} expr={k % 2 ? 'digne' : 'concentre'} graine={`jure${k}`} />
      ))}
      {holmes ? (
        <Humain f={f} tenue="holmes" taille={1.06} action="teteBasse" at={a.assise} yaw={a.yaw} cles={holmesLeve ? { leve: HOLMES_LEVE } : undefined} graine="holmesT" />
      ) : null}
      {RT.public.map((p, k) => {
        const [tenue, variante, designe, retard] = PUBLIC[k];
        // la cible (tête de Holmes) dans le repère de la personne : elle est déjà tournée vers lui
        const dz = Math.hypot(p.at[0] - a.at[0], p.at[2] - a.at[2]);
        const cible: V3 = [0, 1.25, dz];
        return designe ? (
          <Humain key={k} f={f - DESIGNE_DEBUT - retard} tenue={tenue} variante={variante} action="designe" at={p.at} yaw={p.yaw} cible={cible} graine={`pub${k}`} />
        ) : (
          <Humain key={k} f={f + k * 9} tenue={tenue} variante={variante} action="assisRoulis" posture="assis" roulis={0} at={p.assise} yaw={p.yaw} expr="agace" graine={`pub${k}`} />
        );
      })}
      {ASSIS.map(([x, r, tenue, variante], k) => (
        <Humain key={`a${k}`} f={f + k * 5} tenue={tenue} variante={variante} action="assisRoulis" posture="assis" roulis={0} at={[x, 0.47, RT.rangsPublic[r] + 0.2]} yaw={180} expr={k % 2 ? 'agace' : 'neutre'} graine={`as${k}`} />
      ))}
    </>
  );
};
