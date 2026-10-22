import { useLayoutEffect, useRef } from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { renderFrame } from './render';
import { W, H } from './timeline';

/** « Une étoile pour la loutre » — 10 s, 1080×1920, tout en Canvas 2D procédural. */
export const LoutreFable: React.FC = () => {
  const frame = useCurrentFrame();
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    renderFrame(ctx, frame);
  }, [frame]);
  return (
    <AbsoluteFill style={{ background: '#04060f' }}>
      <canvas ref={ref} width={W} height={H} style={{ width: '100%', height: '100%', display: 'block' }} />
    </AbsoluteFill>
  );
};
