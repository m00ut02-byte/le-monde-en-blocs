import { Img, random, staticFile } from 'remotion';
import { CartoonHead, Face, HeadLook, LOOKS } from './CartoonHead';

// Personnage = corps réel découpé (photo FLUX + SAM2) + tête cartoon SVG accrochée au cou.

export type CharDef = { src: string; w: number; h: number; neck: { x: number; y: number }; headScale: number; look: HeadLook; uid: string };

export const HEROS: CharDef = { src: 'pov/corps_heros.png', w: 460, h: 1124, neck: { x: 230, y: 206 }, headScale: 0.95, look: LOOKS.heros, uid: 'heros' };
export const POTE: CharDef = { src: 'pov/corps_pote.png', w: 504, h: 1142, neck: { x: 252, y: 214 }, headScale: 1.05, look: LOOKS.pote, uid: 'pote' };

export type CharState = {
  x: number; // position des pieds dans le décor
  y: number;
  s: number; // échelle
  rot?: number; // inclinaison du corps (degrés, autour des pieds)
  squash?: number; // + = tassé, - = étiré
  bob?: number; // décollage vertical (px)
  flip?: boolean; // regarder vers la gauche
  headRot?: number; // inclinaison de la tête en plus du visage
  headDy?: number; // rebond de la tête (retard)
  face: Face;
};

export const Character: React.FC<{ def: CharDef; st: CharState }> = ({ def, st }) => {
  const sq = st.squash ?? 0;
  const hs = def.headScale;
  const fx = st.flip ? -1 : 1;
  return (
    <div style={{
      position: 'absolute', left: 0, top: 0, transformOrigin: '0 0',
      transform: `translate(${st.x}px, ${st.y - (st.bob ?? 0)}px) rotate(${st.rot ?? 0}deg) scale(${st.s * (1 + sq) * fx}, ${st.s * (1 - sq)}) translate(${-def.w / 2}px, ${-def.h}px)`,
    }}>
      <Img src={staticFile(def.src)} style={{ position: 'absolute', left: 0, top: 0, width: def.w, height: def.h }} />
      <svg viewBox="-140 -130 280 260" style={{
        position: 'absolute', overflow: 'visible',
        left: def.neck.x - 140 * hs, top: def.neck.y - (96 + 130) * hs, width: 280 * hs, height: 260 * hs,
        transformOrigin: `${140 * hs}px ${(96 + 130) * hs}px`,
        transform: `translateY(${st.headDy ?? 0}px) rotate(${st.headRot ?? 0}deg) scaleX(${fx})`,
      }}>
        <CartoonHead face={st.face} look={def.look} uid={def.uid} />
      </svg>
    </div>
  );
};

/** Bouche qui parle : ouvertures irrégulières façon syllabes entre a et b. */
export function talk(f: number, a: number, b: number, seed: string, amp = 0.75) {
  if (f < a || f > b) return 0;
  const k = Math.floor((f - a) / 3);
  const u = ((f - a) % 3) / 3;
  const r0 = random(`${seed}${k}`), r1 = random(`${seed}${k + 1}`);
  const v = r0 + (r1 - r0) * u;
  const edge = Math.min(1, (f - a) / 3, (b - f) / 3);
  return Math.max(0, (0.12 + amp * v) * edge);
}
