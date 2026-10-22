import { AbsoluteFill, Img, random, staticFile, useCurrentFrame } from 'remotion';
import { E, kf } from '../anim/motion';
import { GrainOverlay, TextureDefs } from '../style/textures';
import feet from '../../public/disney/otter/pieds.json';

// Test « conte Disney années 50 » : loutre 3D en rendu cellulo (Blender, animée « en 2 »)
// posée dans un décor peint (FLUX) découpé en plans multiplanes.

const BW = 1088; // largeur du décor
const K = 0.86; // échelle du rendu Blender dans le décor
const GROUND = 1650; // ligne des pieds dans le décor
const RW = 1400; // largeur du rendu Blender
type Feet = Record<string, { x: number; y: number; hop: number }>;
const FEET_Y = (feet as Feet)['1'].y; // hauteur du sol dans le rendu Blender
const TX = 544 - (RW / 2) * K, TY = GROUND - FEET_Y * K; // pieds du rendu → décor (544, GROUND)

export const DisneyLoutre: React.FC = () => {
  const f = useCurrentFrame();
  const bf = 1 + 2 * Math.floor(f / 2); // animation « en 2 » : une pose toutes les 2 images
  const ft = (feet as Feet)[String(Math.min(119, bf))];
  const footX = TX + ft.x * K;

  // caméra multiplane : suit la loutre qui arrive, puis avance doucement vers elle
  const z = kf(f, [[0, 1.06], [58, 1.02, E.out], [120, 1.1, E.inOut]]);
  const cx = kf(f, [[0, 588], [58, 544, E.out], [120, 544]]); // départ limité : le bord du rendu Blender reste hors champ
  const cy = kf(f, [[0, 1180], [58, 1220, E.out], [120, 1260, E.inOut]]);
  const plane = (depth: number) => {
    const zz = 1 + (z - 1) * depth;
    let ox = 544 + (cx - 544) * depth, oy = 960 + (cy - 960) * depth;
    // ne jamais sortir du décor
    ox = Math.min(BW - 540 / zz, Math.max(540 / zz, ox));
    oy = Math.min(1920 - 960 / zz, Math.max(960 / zz, oy));
    // petit « flottement de pellicule » (comme un vieux projecteur), sur les 2
    const wx = (random(`gx${Math.floor(f / 2)}`) - 0.5) * 1.4, wy = (random(`gy${Math.floor(f / 2)}`) - 0.5) * 1.4;
    return `translate(${540 + wx}px, ${960 + wy}px) scale(${zz}) translate(${-ox}px, ${-oy}px)`;
  };
  const flicker = 1 + (random(`fl${Math.floor(f / 2)}`) - 0.5) * 0.035;

  return (
    <AbsoluteFill style={{ backgroundColor: '#2b3a36', overflow: 'hidden', filter: `brightness(${flicker})` }}>
      {/* fond peint (plan lointain) */}
      <AbsoluteFill style={{ transformOrigin: '0 0', transform: plane(0.6) }}>
        <Img src={staticFile('disney/bg.png')} style={{ position: 'absolute', left: 0, top: 0, width: BW, height: 1920 }} />
      </AbsoluteFill>

      {/* personnage 3D cellulo (plan du milieu) */}
      <AbsoluteFill style={{ transformOrigin: '0 0', transform: plane(1) }}>
        <div style={{
          position: 'absolute', left: footX - 150 * K, top: GROUND - 24 * K, width: 300 * K, height: 48 * K, borderRadius: '50%',
          background: 'radial-gradient(closest-side, rgba(52,70,58,0.45), rgba(52,70,58,0))', transform: `scale(${1 - Math.min(0.5, ft.hop * 2.2)})`,
        }} />
        <Img src={staticFile(`disney/otter/loutre_${String(bf).padStart(4, '0')}.png`)}
          style={{ position: 'absolute', left: TX, top: TY, width: RW * K, height: 1920 * K, filter: 'saturate(0.9) sepia(0.06) contrast(0.97)' }} />
      </AbsoluteFill>

      {/* roseaux du premier plan (passent devant, défilent plus vite) */}
      <AbsoluteFill style={{ transformOrigin: '0 0', transform: plane(1.45) }}>
        <Img src={staticFile('disney/fg.png')} style={{ position: 'absolute', left: 0, top: 0, width: BW, height: 1920 }} />
      </AbsoluteFill>

      {/* grain de pellicule + vignettage */}
      <AbsoluteFill style={{ opacity: 0.8 }}>
        <svg viewBox="0 0 1080 1920" width="1080" height="1920">
          <TextureDefs boilSeed={0} />
          <GrainOverlay />
        </svg>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
