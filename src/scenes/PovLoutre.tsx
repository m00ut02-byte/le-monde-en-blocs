import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import { blinkAt, E, kf, noise, wobble, wobbleCos } from '../anim/motion';
import { FACES, Face, mixFace } from '../pov/CartoonHead';
import { Character, HEROS, POTE, talk } from '../pov/Character';

// Test sans son, style « Hoodie Guy Stories » : décor photo fixe, corps réels découpés,
// têtes cartoon SVG animées, rocher du premier plan découpé pour passer derrière.

const W = 1088;
const HX = 600, HY = 1700, HS = 0.78; // héros : pieds + échelle
const PX = 850, PY = 1660, PS = 0.8; // pote

const set = (base: Face, over: Partial<Face>): Face => ({ ...base, ...over });

const Caption: React.FC<{ text: string; big?: boolean }> = ({ text, big }) => (
  <div style={{
    position: 'absolute', left: 60, right: 60, top: big ? 1050 : 1110, textAlign: 'center',
    fontFamily: 'Arial, Helvetica, sans-serif', fontWeight: 900, fontSize: big ? 66 : 44, color: big ? '#FFE14D' : '#fff',
    textShadow: '0 0 6px #000, 2px 2px 0 #000, -2px 2px 0 #000, 2px -2px 0 #000, -2px -2px 0 #000',
  }}>{text}</div>
);

export const PovLoutre: React.FC = () => {
  const f = useCurrentFrame();

  // ---------- plans ----------
  const shot = f < 96 ? 1 : f < 156 ? 2 : f < 222 ? 3 : 4;

  // ---------- héros ----------
  const shockT = 32;
  let hFace: Face = FACES.neutral;
  if (f >= 10 && f < shockT) hFace = set(FACES.neutral, { lookY: kf(f, [[10, 0], [16, 0.85]]), lookX: -0.1, tilt: kf(f, [[10, 0], [18, 7]]), smile: 0 });
  if (f >= shockT && f < 156) hFace = set(FACES.shock, { mouthOpen: f >= 46 && f <= 92 ? 0.25 + talk(f, 46, 92, 'h1') : 0.75, round: f >= 46 && f <= 92 ? 0 : 0.85, lookX: f > 100 ? 0.75 : 0 });
  if (f >= 96 && f < 156) hFace = set(FACES.worried, { lookX: 0.8 });
  if (f >= 156 && f < 222) hFace = set(FACES.angry, { mouthOpen: 0.2 + talk(f, 160, 214, 'h2', 0.8), tilt: 7 * Math.sin((f - 156) * 0.5) * (f < 200 ? 1 : 0.3) });
  if (f >= 222) hFace = set(FACES.angry, { mouthOpen: 0, teeth: 0, smile: -1, browY: 12, lookX: -0.6, blush: kf(f, [[222, 0.7], [290, 0.2]]) });
  const hBlink = Math.min(blinkAt(f, 4), blinkAt(f, 130));
  hFace = { ...hFace, lid: Math.max(hFace.lid, 1 - hBlink) };

  // marche vers la gauche, derrière le rocher (plan 4)
  const walk = f >= 232 ? Math.min(1, (f - 232) / 6) : 0;
  const hx = kf(f, [[232, HX], [292, 170, E.inQuad]]);
  const stepPh = Math.max(0, f - 232) * 0.55;
  const hState = {
    x: hx, y: HY, s: HS, flip: f >= 226,
    rot: walk * 4 * Math.sin(stepPh) + wobble(f, shockT, -6, 2.5, 5),
    bob: walk * 16 * Math.abs(Math.sin(stepPh)) + 26 * Math.max(0, wobble(f, shockT, 1, 2.2, 6)),
    squash: wobble(f, shockT, -0.07, 2.6, 6) + wobble(f, 156, 0.06, 3, 6) + 0.008 * Math.sin(f * 0.13),
    headDy: wobble(f, shockT, -22, 2.4, 5) + wobble(f, 160, 12, 3, 5) + walk * 6 * Math.sin(stepPh * 2),
    headRot: 2 * noise('hh', f / 18),
    face: hFace,
  };

  // ---------- pote ----------
  let pFace: Face = set(FACES.bored, { lookX: f > 36 ? -0.7 : 0 });
  if (f >= 96 && f < 156) pFace = set(FACES.bored, { mouthOpen: talk(f, 102, 146, 'p1', 0.5), lookX: f < 136 ? -0.6 : -0.2, lookY: f >= 136 && f < 150 ? -1 : 0, lid: f >= 136 && f < 150 ? 0.25 : 0.5 });
  if (f >= 222) pFace = set(FACES.bored, { lookX: f < 278 ? kf(f, [[228, -0.4], [270, -1]]) : 0, mouthOpen: talk(f, 266, 296, 'p2', 0.45) });
  if (f >= 282) pFace = mixFace(pFace, set(FACES.smug, { lookX: 0, mouthOpen: pFace.mouthOpen }), Math.min(1, (f - 282) / 4));
  const pBlink = Math.min(blinkAt(f, 58), blinkAt(f, 118), blinkAt(f, 252), blinkAt(f, 290));
  pFace = { ...pFace, lid: Math.max(pFace.lid, 1 - pBlink) };
  const pState = { x: PX, y: PY, s: PS, flip: true, squash: 0.01 * Math.sin(f * 0.11 + 1), headRot: 1.5 * noise('ph', f / 22) + (f >= 136 && f < 150 ? -4 : 0), headDy: wobble(f, 136, -6, 2, 5), face: pFace };

  // ---------- caméra ----------
  let z = 1, cx = W / 2, cy = 960;
  if (shot === 1) { z = kf(f, [[0, 1.08], [96, 1.16, E.linear]]); cx = 640; cy = 1100; }
  if (shot === 2) { z = kf(f, [[96, 1.75], [156, 1.85, E.linear]]); cx = PX - 30; cy = 1010; }
  if (shot === 3) { z = kf(f, [[156, 2.2], [160, 2.55, E.out], [222, 2.65, E.linear]]); cx = HX; cy = 960; }
  if (shot === 4) { z = 1.1; cx = 560; cy = 1120; }
  cx = Math.min(W - 540 / z, Math.max(540 / z, cx));
  cy = Math.min(1920 - 960 / z, Math.max(960 / z, cy));
  const shake = shot === 3 ? wobbleCos(f, 157, 14, 9, 7) : 0;
  const hand = { x: 4 * noise('cx', f / 25), y: 4 * noise('cy', f / 25) };
  const cam = `translate(${540 + hand.x + shake}px, ${960 + hand.y}px) scale(${z}) translate(${-cx}px, ${-cy}px)`;

  return (
    <AbsoluteFill style={{ backgroundColor: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transformOrigin: '0 0', transform: cam }}>
        {/* décor fixe */}
        <Img src={staticFile('pov/bg_source.png')} style={{ position: 'absolute', left: 0, top: 0, width: W, height: 1920 }} />
        {/* ombres de contact */}
        {[{ x: PX, y: PY, s: PS, k: 1 }, { x: hx, y: HY, s: HS, k: 1 - Math.min(1, hState.bob / 120) }].map((o, i) => (
          <div key={i} style={{ position: 'absolute', left: o.x - 190 * o.s, top: o.y - 26 * o.s, width: 380 * o.s, height: 52 * o.s, borderRadius: '50%', background: 'radial-gradient(closest-side, rgba(25,15,8,0.55), rgba(25,15,8,0))', transform: `scale(${o.k})` }} />
        ))}
        {/* personnages */}
        <Character def={POTE} st={pState} />
        <Character def={HEROS} st={hState} />
        {/* premier plan découpé : le rocher passe devant */}
        <Img src={staticFile('pov/rocher_avant.png')} style={{ position: 'absolute', left: 0, top: 0, width: W, height: 1920 }} />
      </AbsoluteFill>

      {/* titre + sous-titres */}
      {shot === 1 && (
        <div style={{ position: 'absolute', left: 48, top: 120, background: '#fff', borderRadius: 14, padding: '14px 22px', fontFamily: 'Arial, sans-serif', fontWeight: 700, fontSize: 40, color: '#000', maxWidth: 640, lineHeight: 1.15 }}>
          POV : t'as perdu ton caillou préféré
        </div>
      )}
      {f >= 46 && f < 94 && <Caption text="attends… il est où mon caillou ?!" />}
      {f >= 100 && f < 154 && <Caption text="c'est juste un caillou, frérot" />}
      {f >= 158 && f < 220 && <Caption text="JUSTE UN CAILLOU ?!" big />}
      {f >= 264 && f < 300 && <Caption text="…il revient dans 2 minutes" />}
    </AbsoluteFill>
  );
};
