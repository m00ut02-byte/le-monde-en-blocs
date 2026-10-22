import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Box, Joint } from '../../kit/rig';
import { LUNE, texLune } from '../c/corps';
import { Mascotte, PX } from '../c/Mascotte';
import { eclairerMondo, LUMIERE_MONDO, tonsPour } from './lumiere';
import { MondoGuideProps, poseMondoGuide } from './pose';

// MONDO GUIDE : la mascotte de la chaîne posée DANS une scène 3D du kit (<Stage>), pour guider le spectateur.
//
//   <Stage width={1080} height={1920} cam={camAt(f)} look={DESERT_AUBE}>
//     …le décor…
//     <MondoGuide f={f} cam={camAt} ecran={{ x: 230, y: 860, largeur: 216 }} voix={ligne('L01')}
//                 gestes={[G.pointer({ a: motDe('L01', 'bloc'), fin: motDe('L01', 'toutes'), cible: LOGEMENT })]} />
//   </Stage>
//
// - il s'accroche à l'écran (prop `ecran` : pixel + largeur) et y reste pendant un mouvement de caméra, avec un
//   léger retard élastique ; ou il se pose dans le monde (prop `monde`) ;
// - ses lèvres suivent la voix (prop `voix`), tout son corps accompagne la parole ;
// - sa lune est sa main : elle pointe, tire, tapote, hausse (prop `gestes`, voir gestes.ts) ; sa position MONDE est
//   donnée par poseMondoGuide(mêmes props).lune ;
// - il a sa propre lumière (prop `lumiere`, voir lumiere.ts) : son bleu reste bleu sous le soleil chaud du désert,
//   son visage reste lisible à l'ombre, et il prend quand même la lumière et les ombres de la scène.
// - `voix={extraitVoix(ligne('L11'), ['On', 1])}` quand il ne dit qu'un morceau de la phrase ; `imageMot(ligne, mot)` pour
//   caler un geste sur un mot ; `G.surgir({ …, bord })` pour monter de derrière une arête du décor (ligne de coupe).
// Notice complète : out/blocs/pyramide/rapports/mondo.md ; essai « comme un réalisateur » : pyramide/tests/TestMondo.tsx.
// Fonction pure de l'image : aucune animation interne.

export const MondoGuide: React.FC<MondoGuideProps> = (props) => {
  const pose = poseMondoGuide(props);
  const lumiere = props.lumiere ?? LUMIERE_MONDO.desert;
  const tons = tonsPour(lumiere);
  const corps = useRef<THREE.Group>(null);
  const lune = useRef<THREE.Group>(null);
  const ombre = props.ombre ?? true;
  const gl = useThree((s) => s.gl);
  const plans = useMemo(() => [new THREE.Plane()], []);
  // les matières de Mondo guide (qui lui sont propres) reçoivent sa lumière locale, avant le dessin de l'image ;
  // la ligne de coupe d'un geste (surgir de derrière un bord) devient un plan de coupe de ces mêmes matières
  useLayoutEffect(() => {
    if (pose.coupe) {
      plans[0].normal.set(...pose.coupe.normale);
      plans[0].constant = pose.coupe.constante;
      gl.localClippingEnabled = true;
    }
    eclairerMondo(corps.current, lune.current, lumiere, ombre, pose.coupe ? plans : null);
  });
  if (!pose.visible) return null;
  return (
    <>
      <group ref={corps}>
        <Mascotte
          f={props.f}
          at={pose.at}
          rot={pose.rot}
          taille={pose.taille}
          hauteur={0}
          ecrase={pose.ecrase}
          expression={pose.expression}
          regard={pose.regard}
          paupiere={pose.paupiere}
          joues={pose.joues}
          parole={pose.parole}
          lune={false}
          graine={props.graine ?? 'mondo'}
          tons={tons}
        />
      </group>
      <group ref={lune}>
        <Joint at={pose.lune} rot={pose.luneRot} scale={pose.luneEchelle}>
          <Box size={[LUNE * PX, LUNE * PX, LUNE * PX]} skin={texLune(tons)} />
        </Joint>
      </group>
    </>
  );
};
