import { AbsoluteFill, Img, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { bump, E, kf, wobble, wobbleCos } from '../anim/motion';
import { GrainOverlay, TextureDefs } from '../style/textures';
import { handCircle, jitter, Marker, paperShadow, StarSticker, Tape, TornPaper } from '../vox/Collage';

// Vidéo test 10 s, style « Vox collage » avec la loutre au crayon générée en local (FLUX.2 klein).
// Anecdote : les loutres de mer ont un caillou préféré, rangé dans une poche de peau sous le bras.

const OTTER_W = 560; // sticker 608×1076 affiché à 560 px de large
const OTTER_H = (1076 * OTTER_W) / 608;
const OTTER_LEFT = 540 - OTTER_W / 2;
const OTTER_BOTTOM = 1612;
const OTTER_TOP = OTTER_BOTTOM - OTTER_H;
const ROCK = { x: 533, y: 1123 }; // centre du caillou dans la scène
const ARMPIT = { x: 352, y: 1062 }; // poche sous le bras

const TITLE = 'Impact, "Arial Black", sans-serif';
const HAND = '"Ink Free", "Segoe Print", cursive';
const NEWS = 'Georgia, "Times New Roman", serif';

/** Collage « claqué » sur la page : arrive grand et décollé, se plaque avec un ressort. */
function useSlap(t0: number, from = 1.35, rotFrom = -8) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = f < t0 ? 0 : spring({ frame: f - t0, fps, config: { damping: 13, stiffness: 230 } });
  return { visible: f >= t0, scale: from - (from - 1) * s, rot: (1 - s) * rotFrom, lift: 1 - s };
}

const Slap: React.FC<{ t0: number; x: number; y: number; rot: number; seed: string; from?: number; rotFrom?: number; children: React.ReactNode }> = ({ t0, x, y, rot, seed, from, rotFrom, children }) => {
  const f = useCurrentFrame();
  const s = useSlap(t0, from, rotFrom);
  if (!s.visible) return null;
  const j = jitter(f, seed);
  return (
    <div style={{ position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) translate(${j.x}px, ${j.y}px) rotate(${rot + s.rot + j.r}deg) scale(${s.scale})`, filter: paperShadow(s.lift) }}>
      {children}
    </div>
  );
};

export const VoxLoutre: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();

  // ---------- caméra (zoom + point visé), le fond bouge moins que le premier plan (profondeur) ----------
  const z = kf(f, [[0, 1.18], [26, 1, E.out], [84, 1], [104, 1.42, E.inOut], [150, 1.42], [174, 1, E.inOut], [300, 1.05, E.linear]]);
  const fx = kf(f, [[0, 540], [84, 540], [104, 470, E.inOut], [150, 470], [174, 540, E.inOut]]);
  const fy = kf(f, [[0, 1000], [26, 960, E.out], [84, 960], [104, 1060, E.inOut], [150, 1060], [174, 960, E.inOut], [300, 990, E.linear]]);
  const shake = wobbleCos(f, 44, 7, 8, 10) + wobbleCos(f, 184, 6, 8, 10) + wobbleCos(f, 244, 5, 8, 10);
  const shakeY = wobbleCos(f, 44, 5, 10, 10) + wobbleCos(f, 184, 4, 10, 10) + wobbleCos(f, 244, 4, 10, 10);
  const cam = (depth: number) => {
    const zz = 1 + (z - 1) * depth;
    const ox = 540 + (fx - 540) * depth, oy = 960 + (fy - 960) * depth;
    return `translate(${540 + shake * depth}px, ${960 + shakeY * depth}px) scale(${zz}) translate(${-ox}px, ${-oy}px)`;
  };

  // ---------- loutre ----------
  const drop = f < 32 ? 0 : spring({ frame: f - 32, fps, config: { damping: 11, stiffness: 120 } });
  const hopJoy = f >= 232 && f <= 248 ? 4 * 120 * ((f - 232) / 16) * (1 - (f - 232) / 16) : 0;
  const hopWow = 70 * bump(f, 184, 196);
  const oy = (1 - drop) * 1300 - hopJoy - hopWow;
  const squash =
    wobble(f, 43, 0.08, 3, 6) +
    kf(f, [[176, 0], [182, 0.06, E.out], [184, -0.05]]) * (f < 186 ? 1 : 0) + wobble(f, 196, 0.06, 3, 6) +
    kf(f, [[224, 0], [231, 0.09, E.out], [233, -0.06]]) * (f < 234 ? 1 : 0) + wobble(f, 248, 0.09, 3, 6) +
    0.008 * Math.sin(f * 0.12);
  const proud = f >= 108 && f < 172 ? Math.sin((f - 108) * 0.45) * 3.5 * Math.min(1, (172 - f) / 12) : 0;
  const orot = (1 - drop) * -12 + 1.2 * Math.sin(f * 0.07) + proud + wobble(f, 248, 4, 2.5, 5);
  const oj = jitter(f, 'otter', 3, 1.2, 0.3);
  const face =
    (f >= 64 && f < 68) || (f >= 276 && f < 280) ? 'blink'
    : (f >= 184 && f < 226) ? 'wow'
    : (f >= 108 && f < 172) || f >= 226 ? 'happy'
    : 'neutral';

  // ---------- éléments ----------
  const circleP = kf(f, [[92, 0], [108, 1, E.out]]);
  const arrowP = kf(f, [[120, 0], [132, 1, E.out]]);
  const clipIn = f < 180 ? 0 : spring({ frame: f - 180, fps, config: { damping: 14, stiffness: 150 } });
  const typed = 'Elle le range dans une poche de peau, sous son bras.'.slice(0, Math.max(0, Math.floor((f - 190) * 1.7)));
  const pitP = kf(f, [[206, 0], [220, 1, E.out]]);
  const pitArrowP = kf(f, [[200, 0], [214, 1, E.out]]);
  const rockAnn = 1 - kf(f, [[170, 0], [178, 1]]);
  const pitAnn = 1 - kf(f, [[224, 0], [231, 1]]);

  return (
    <AbsoluteFill style={{ backgroundColor: '#EDE6D6', overflow: 'hidden' }}>
      {/* fond collage (profondeur 0.75) */}
      <AbsoluteFill style={{ transformOrigin: '0 0', transform: cam(0.75) }}>
        <Img src={staticFile('vox/bg.jpg')} style={{ position: 'absolute', left: -4, top: 0, width: 1088, height: 1920 }} />
      </AbsoluteFill>

      {/* premier plan (profondeur 1) */}
      <AbsoluteFill style={{ transformOrigin: '0 0', transform: cam(1) }}>
        {/* titre */}
        <Slap t0={6} x={540} y={205} rot={-3} seed="s1" rotFrom={-10}>
          <TornPaper w={880} h={136} color="#FBF8F0" seed="strip1">
            <span style={{ fontFamily: TITLE, fontSize: 88, color: '#1B1B1B', letterSpacing: 1 }}>LES LOUTRES DE MER</span>
          </TornPaper>
        </Slap>
        <Slap t0={15} x={540} y={348} rot={2} seed="s2" rotFrom={9}>
          <TornPaper w={960} h={136} color="#F2C230" seed="strip2">
            <span style={{ fontFamily: TITLE, fontSize: 80, color: '#1B1B1B', letterSpacing: 1 }}>ONT UN CAILLOU PRÉFÉRÉ</span>
          </TornPaper>
        </Slap>
        <Slap t0={22} x={150} y={150} rot={-38} seed="tp1" from={1.6}>
          <Tape seed="t1" />
        </Slap>

        {/* ombre portée au sol de la loutre */}
        <div style={{ position: 'absolute', left: 540 - 230, top: OTTER_BOTTOM - 40, width: 460, height: 70, borderRadius: '50%', background: 'radial-gradient(closest-side, rgba(40,28,15,0.28), rgba(40,28,15,0))', transform: `scale(${(1 - Math.min(1, (oy < 0 ? -oy : 0) / 260)) * Math.min(1, drop * 1.3)})`, opacity: drop > 0 ? 1 : 0 }} />

        {/* loutre (pivot : bas du sticker) */}
        <div style={{
          position: 'absolute', left: OTTER_LEFT, top: OTTER_TOP, width: OTTER_W, height: OTTER_H,
          transformOrigin: '50% 100%',
          transform: `translate(${oj.x}px, ${oy + oj.y}px) rotate(${orot + oj.r}deg) scale(${1 + squash}, ${1 - squash})`,
          filter: paperShadow(Math.max(1 - drop, Math.min(1, (hopJoy + hopWow) / 140))),
          opacity: f >= 32 ? 1 : 0,
        }}>
          {(['neutral', 'blink', 'happy', 'wow'] as const).map((k) => (
            <Img key={k} src={staticFile(`vox/otter_${k}.png`)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: face === k ? 1 : 0 }} />
          ))}
        </div>

        {/* cercle rouge autour du caillou + étiquette manuscrite */}
        <AbsoluteFill style={{ opacity: rockAnn }}>
          <Marker w={1080} h={1920} progress={circleP} width={11} d={handCircle(ROCK.x, ROCK.y, 128, 128, 'c1')} />
          <Slap t0={112} x={318} y={872} rot={-7} seed="lab" from={1.5} rotFrom={-14}>
            <TornPaper w={340} h={112} color="#FFFFFF" seed="label">
              <span style={{ fontFamily: HAND, fontSize: 46, color: '#C22F1C', fontWeight: 700 }}>toujours le même !</span>
            </TornPaper>
          </Slap>
          <Marker w={1080} h={1920} progress={arrowP} width={9}
            d={`M 320 932 C 335 1010 365 1058 398 1092 M 398 1092 L 362 1086 M 398 1092 L 392 1056`} />
        </AbsoluteFill>

        {/* coupure de journal */}
        {f >= 180 && (
          <div style={{ position: 'absolute', left: 540, top: 1700, transform: `translate(-50%, -50%) translateY(${(1 - clipIn) * 520}px) rotate(${-2 + (1 - clipIn) * 8}deg)`, filter: paperShadow(1 - clipIn) }}>
            <TornPaper w={930} h={290} color="#F6F0E2" seed="clip">
              <div style={{ width: 840, textAlign: 'left' }}>
                <div style={{ fontFamily: TITLE, fontSize: 40, color: '#C22F1C', letterSpacing: 2, marginBottom: 10 }}>LE SAVIEZ-VOUS ?</div>
                <div style={{ fontFamily: NEWS, fontWeight: 700, fontSize: 50, lineHeight: 1.18, color: '#1E1A16', minHeight: 120 }}>{typed}</div>
              </div>
            </TornPaper>
            <div style={{ position: 'absolute', left: -40, top: -26, transform: 'rotate(-24deg)' }}><Tape seed="t3" w={150} h={46} /></div>
          </div>
        )}
        {/* flèche vers la poche sous le bras */}
        <AbsoluteFill style={{ opacity: pitAnn }}>
        <Marker w={1080} h={1920} progress={pitArrowP} width={9}
          d={`M 170 1540 C 120 1400 170 1180 ${ARMPIT.x - 62} ${ARMPIT.y + 22} M ${ARMPIT.x - 62} ${ARMPIT.y + 22} L ${ARMPIT.x - 96} ${ARMPIT.y + 34} M ${ARMPIT.x - 62} ${ARMPIT.y + 22} L ${ARMPIT.x - 74} ${ARMPIT.y + 56}`} />
        <Marker w={1080} h={1920} progress={pitP} width={9} d={handCircle(ARMPIT.x, ARMPIT.y, 58, 50, 'c2')} />
        </AbsoluteFill>

        {/* étoiles de joie */}
        {[
          { x: 190, y: 640, t: 236, s: 96 },
          { x: 900, y: 600, t: 241, s: 128 },
          { x: 930, y: 1000, t: 246, s: 76 },
        ].map((st, i) => {
          const s = f < st.t ? 0 : spring({ frame: f - st.t, fps, config: { damping: 8, stiffness: 170 } });
          if (s <= 0) return null;
          const j = jitter(f, `st${i}`, 3, 1.5, 2);
          return (
            <div key={i} style={{ position: 'absolute', left: st.x, top: st.y, transform: `translate(-50%, -50%) translate(${j.x}px, ${j.y}px) rotate(${(f - st.t) * 1.2 + j.r}deg) scale(${s})` }}>
              <StarSticker size={st.s} />
            </div>
          );
        })}
      </AbsoluteFill>

      {/* grain papier par-dessus tout */}
      <AbsoluteFill>
        <svg viewBox="0 0 1080 1920" width="1080" height="1920">
          <TextureDefs boilSeed={0} />
          <GrainOverlay />
        </svg>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
