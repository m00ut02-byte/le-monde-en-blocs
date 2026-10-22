import React from 'react';
import { AbsoluteFill, getInputProps, useCurrentFrame } from 'remotion';
import { Stage } from '../../kit/Stage';
import { Cam, V3 } from '../../kit/camera';
import { ForetCretace, Fronde, LookForet, NomCameraForet, REPERES_FORET as RF } from '../decors/Foret';

// Banc d'essai de la FORÊT DU CRÉTACÉ : visite des caméras conseillées (REPERES_FORET.cameras) dans les trois looks,
// avec un BOUCHE-TROU humain de 1,9 m au centre du camp pour l'échelle (le vrai voyageur est fait par une autre brique).
// Mode exploration (images fixes) : --props='{"vue":"camp","look":"nuit","f":30,"cam":{…},"nus":true,"ecrase":1,"graines":1}'

const W = 1080, H = 1920;
const VUES: NomCameraForet[] = ['clairiere', 'sousFronde', 'berge', 'camp', 'arbre', 'sentier', 'solRasant', 'cycas', 'recul'];
const LOOKS: LookForet[] = ['jour', 'matin', 'nuit'];

type Essai = { vue?: NomCameraForet; look?: LookForet; f?: number; cam?: Cam; nus?: boolean; ecrase?: number; graines?: number };

/** humain de 1,9 m (pavés orange), pied 2 cm au-dessus du sol, regarde +Z */
const BoucheTrou: React.FC<{ at: V3 }> = ({ at }) => (
  <group position={[at[0], at[1] + 0.02, at[2]]}>
    <mesh position={[0, 0.45, 0]} castShadow><boxGeometry args={[0.36, 0.9, 0.24]} /><meshStandardMaterial color="#3a4a5a" roughness={0.9} /></mesh>
    <mesh position={[0, 1.2, 0]} castShadow><boxGeometry args={[0.5, 0.62, 0.3]} /><meshStandardMaterial color="#e8752a" roughness={0.85} /></mesh>
    <mesh position={[0, 1.7, 0]} castShadow><boxGeometry args={[0.4, 0.4, 0.4]} /><meshStandardMaterial color="#c8c4b8" roughness={0.6} /></mesh>
  </group>
);

const Scene: React.FC<{ f: number; vue: NomCameraForet; look: LookForet; cam?: Cam; nus?: boolean; ecrase?: number; graines?: number }> = ({ f, vue, look, cam, nus, ecrase, graines }) => {
  const c = cam ?? RF.cameras[vue];
  return (
    <Stage width={W} height={H} cam={c} look={RF.look(look, c)} frame={f} {...RF.ombres(c)}>
      <ForetCretace look={look} f={f} fougeresEcrasees={ecrase ?? (vue === 'sentier' ? 0.5 : 0)} grainesCycas={graines ?? (vue === 'cycas' ? 0.6 : 0)} />
      {nus ? null : <BoucheTrou at={RF.centre} />}
      {vue === 'sousFronde' && !nus ? <Fronde at={[-2.6, 0.2, 6.3]} yaw={-150} longueur={2.6} inclinaison={42} roulis={-20} f={f} /> : null}
    </Stage>
  );
};

const Etiquette: React.FC<{ texte: string }> = ({ texte }) => (
  <div style={{ position: 'absolute', left: 30, top: 30, padding: '8px 18px', background: 'rgba(0,0,0,0.55)', color: '#fff', font: '600 30px sans-serif', borderRadius: 8 }}>{texte}</div>
);

export const DinosTestForet: React.FC = () => {
  const fr = useCurrentFrame();
  const p = getInputProps() as Essai;
  if (p.vue || p.cam) {
    const t = p.f ?? fr;
    return (
      <AbsoluteFill>
        <Scene f={t} vue={p.vue ?? 'camp'} look={p.look ?? 'jour'} cam={p.cam} nus={p.nus} ecrase={p.ecrase} graines={p.graines} />
      </AbsoluteFill>
    );
  }
  // visite : 9 caméras × 3 looks, ≈ 11 images chacun, léger travelling
  const seg = 300 / (VUES.length * LOOKS.length);
  const i = Math.min(VUES.length * LOOKS.length - 1, Math.floor(fr / seg));
  const vue = VUES[Math.floor(i / 3)], look = LOOKS[i % 3];
  const u = (fr - Math.floor(fr / (seg * 3)) * seg * 3) / (seg * 3);
  const c0 = RF.cameras[vue];
  const cam: Cam = { ...c0, pos: [c0.pos[0] + (u - 0.5) * 0.4, c0.pos[1], c0.pos[2] + (0.5 - u) * 0.3] };
  return (
    <AbsoluteFill>
      <Scene f={fr} vue={vue} look={look} cam={cam} graines={vue === 'cycas' ? u : undefined} ecrase={vue === 'sentier' ? u : undefined} />
      <Etiquette texte={`${vue} — ${look}`} />
    </AbsoluteFill>
  );
};
