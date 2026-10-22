import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, getInputProps, staticFile, useCurrentFrame } from 'remotion';
import { CUES_FIN, FIN_DUREE, Filigrane, FinDeVideo, visibiliteFiligrane } from './index';

// Démonstration de la marque (composition MarqueTest, 150 images, 1080 × 1920) :
//   images   0 → 107 : le filigrane posé sur 4 images clés de la vidéo du barrage (27 images chacune) ;
//                      sur la première il ARRIVE (comme au début du plan S03), puis il tient ;
//                      sur la quatrième (un visage saute dans sa zone) il S'ÉCLIPSE puis revient ;
//   images 108 → 149 : la fin de marque complète (FinDeVideo, 42 images), filigrane masqué, avec ses sons.
// Vues de contrôle (outils) : --props='{"vue":"filigrane"}' = le filigrane seul sur fond transparent ;
// '{"vue":"fin"}' = la fin seule dès l'image 0 ; '{"zones":true}' = les zones d'interface par-dessus la fin.

const FONDS = ['0126_S03_lac', '0317_S05_penche', '0870_S09_milieu', '1053_S10_bond'];
const PAR_FOND = 27;
const DEBUT_FIN = FONDS.length * PAR_FOND;
/** Sur le 4e fond (l'explorateur au sommet de son saut, le visage dans la zone du filigrane) : démonstration de l'éclipse. */
const ECLIPSE: [number, number] = [3 * PAR_FOND + 10, 3 * PAR_FOND + 17];

/** Zones couvertes par l'interface de TikTok / Shorts (contrôle visuel). */
const Zones: React.FC = () => (
  <>
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 350, background: 'rgba(255,0,60,0.28)' }} />
    <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: 140, background: 'rgba(255,0,60,0.28)' }} />
    <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 120, background: 'rgba(255,0,60,0.28)' }} />
  </>
);

export const MarqueTest: React.FC = () => {
  const f = useCurrentFrame();
  const props = getInputProps() as { vue?: string; zones?: boolean };
  if (props.vue === 'filigrane')
    return (
      <AbsoluteFill>
        <Filigrane f={f} visible={1} />
      </AbsoluteFill>
    );
  if (props.vue === 'fin')
    return (
      <AbsoluteFill style={{ background: '#0E1836' }}>
        <FinDeVideo f={f} />
        {props.zones ? <Zones /> : null}
      </AbsoluteFill>
    );
  const enFin = f >= DEBUT_FIN;
  const fond = FONDS[Math.min(FONDS.length - 1, Math.floor(f / PAR_FOND))];
  return (
    <AbsoluteFill style={{ background: '#0E1836' }}>
      {enFin ? (
        <FinDeVideo f={f - DEBUT_FIN} duree={FIN_DUREE} />
      ) : (
        <Img src={staticFile(`blocs/marque/${fond}.png`)} style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 1920 }} />
      )}
      {/* dans une vidéo : visible = visibiliteFiligrane(f, SHOTS.S03.from, FIN_MARQUE.from) */}
      <Filigrane f={f} visible={visibiliteFiligrane(f, 4, DEBUT_FIN, [ECLIPSE])} />
      {props.zones ? <Zones /> : null}
      {/* les sons de la fin, placés par CUES_FIN (contrôle à l'oreille ; le vrai mixage est fait ailleurs) */}
      {CUES_FIN.filter((c) => c.fichier).map((c) => (
        <Sequence key={c.id} from={DEBUT_FIN + c.image} layout="none">
          <Audio src={staticFile(c.fichier!)} trimBefore={Math.round((c.rogner_s ?? 0) * 30)} volume={Math.pow(10, (c.gain_db ?? 0) / 20)} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
