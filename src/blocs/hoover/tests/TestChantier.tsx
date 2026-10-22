import React from 'react';
import { AbsoluteFill, getInputProps, useCurrentFrame } from 'remotion';
import { Stage, Look } from '../../kit/Stage';
import type { Cam, V3 } from '../../kit/camera';
import { versEcran } from '../../marque';
import { Humain } from '../../persos/Humain';
import { Chantier, LOOK_CHANTIER_CHALEUR, REPERES_CHANTIER as RC } from '../decors/Chantier';
import { ColonneCoupe, LOOK_STUDIO_COUPE, REPERES_COUPE_COLONNE as RK } from '../decors/ColonneCoupe';

// Banc d'essai de la brique « chantier » (300 images) :
//   0-149   chantier rapproché : coulee 20→120, fumee 1 ; caméra s09 (0-59), s06 (60-109), s15 (110-149)
//   150-299 coupe de colonne : froid 150→235 (caméra s10), remplissage 235→295 (caméra s13)
// Témoins : un humain existant à l'échelle 1 (tenue provisoire en attendant `ouvrier1931`), pour la cote 1,50 m.
// Calques de contrôle : bande des sous-titres, repères projetés. Props d'entrée :
//   { "vue": "s06"|"s09"|"s15"|"s10"|"s13", "coulee", "fumee", "chaleur", "froid", "remplissage", "cam": {…}, "regle": {…}, "nu": true }
type Props = { vue?: 's06' | 's09' | 's15' | 's10' | 's13'; coulee?: number; fumee?: number; chaleur?: number; froid?: number; remplissage?: number; cam?: Cam; regle?: Partial<Look>; nu?: boolean };
const clamp = (v: number) => Math.min(1, Math.max(0, v));

const Point: React.FC<{ p: { x: number; y: number }; nom: string }> = ({ p, nom }) => (
  <div style={{ position: 'absolute', left: p.x - 9, top: p.y - 9, width: 18, height: 18, borderRadius: 9, background: '#ff2bd6', border: '3px solid white' }}>
    <div style={{ position: 'absolute', left: 22, top: -6, color: 'white', font: 'bold 24px sans-serif', textShadow: '0 0 4px black', whiteSpace: 'nowrap' }}>{nom}</div>
  </div>
);
const Bande: React.FC = () => (
  <div style={{ position: 'absolute', left: 0, right: 0, top: 1180, height: 240, background: 'rgba(255,0,0,0.10)', borderTop: '2px dashed #f55', borderBottom: '2px dashed #f55' }} />
);

export const HooverTestChantier: React.FC = () => {
  const frame = useCurrentFrame();
  const ip = getInputProps() as Props;
  const vue = ip.vue ?? (frame < 60 ? 's09' : frame < 110 ? 's06' : frame < 150 ? 's15' : frame < 235 ? 's10' : 's13');
  if (vue === 's06' || vue === 's09' || vue === 's15') {
    const coulee = ip.coulee ?? (vue === 's15' ? RC.s15.coulee : vue === 's06' ? 1 : clamp((frame - 20) / 100));
    const fumee = ip.fumee ?? 1;
    const cam = ip.cam ?? RC.cameras[vue];
    const o = RC.ouvriers;
    const pts: [V3, string][] = [[RC.regle150.bas, '0'], [RC.regle150.haut, '1,50'], [RC.tas, 'tas']];
    return (
      <AbsoluteFill>
        <Stage width={1080} height={1920} cam={cam} look={{ ...LOOK_CHANTIER_CHALEUR, ...(ip.regle ?? {}) }} frame={frame} {...RC.ombres}>
          <Chantier f={frame} coulee={coulee} fumee={fumee} chaleur={ip.chaleur ?? (vue === 's06' ? 1 : 0)} />
          {vue === 's09' ? <Humain f={frame} action="idle" tenue="ouvrier1931" variante="1" at={o.coffrage.at} yaw={o.coffrage.yaw} graine="t1" /> : null}
          {vue === 's09' ? <Humain f={frame + 9} action="idle" tenue="ouvrier1931" variante="2" at={o.haut.at} yaw={o.haut.yaw} graine="t2" /> : null}
          {vue === 's06' ? <Humain f={frame} action="idle" tenue="ouvrier1931" variante="0" at={RC.s06Ouvrier.at} yaw={RC.s06Ouvrier.yaw} graine="t3" /> : null}
          {vue === 's15' ? <Humain f={frame} action="idle" tenue="ouvrier1931" variante="1" at={RC.s15.debout} yaw={RC.s15.yaw} graine="t4" /> : null}
        </Stage>
        {ip.nu ? null : (
          <>
            <Bande />
            {pts.map(([p, nom]) => (
              <Point key={nom} p={versEcran(cam, p)} nom={nom} />
            ))}
          </>
        )}
      </AbsoluteFill>
    );
  }
  const froid = ip.froid ?? (vue === 's13' ? 1 : clamp((frame - 150) / 85));
  const remplissage = ip.remplissage ?? (vue === 's13' ? clamp((frame - 235) / 60) : 0);
  const cam = ip.cam ?? RK.cameras[vue];
  const pts: [V3, string][] = [[RK.couche(0), 'couche 0'], [RK.regle150(2).bas, '0'], [RK.regle150(2).haut, '1,50'], [RK.pompe, 'pompe']];
  return (
    <AbsoluteFill>
      <Stage width={1080} height={1920} cam={cam} look={{ ...LOOK_STUDIO_COUPE, ...(ip.regle ?? {}) }} frame={frame} {...RK.ombres}>
        <ColonneCoupe f={frame} froid={froid} remplissage={remplissage} />
        <Humain f={frame} action="idle" tenue="ouvrier1931" variante="1" at={RK.ouvrier.at} yaw={RK.ouvrier.yaw} graine="t5" />
      </Stage>
      {ip.nu ? null : (
        <>
          <Bande />
          {pts.map(([p, nom]) => (
            <Point key={nom} p={versEcran(cam, p)} nom={nom} />
          ))}
        </>
      )}
    </AbsoluteFill>
  );
};
