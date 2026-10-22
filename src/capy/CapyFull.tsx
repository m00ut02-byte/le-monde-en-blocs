import { AbsoluteFill, Audio, Sequence, staticFile } from 'remotion';
import { Ch1 } from './chapters/Ch1';
import { Ch2 } from './chapters/Ch2';
import { Ch3 } from './chapters/Ch3';
import { Ch4 } from './chapters/Ch4';
import { Ch5 } from './chapters/Ch5';
import { Ch6 } from './chapters/Ch6';
import { StyleId, StyleProvider } from './style';
import { CHAPTERS } from './timing';

const COMPS = [Ch1, Ch2, Ch3, Ch4, Ch5, Ch6];

/** Vidéo complète (≈ 45,6 s) dans un style donné. */
export const CapyFull: React.FC<{ style: StyleId; withAudio?: boolean }> = ({ style, withAudio = false }) => (
  <StyleProvider style={style}>
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      {CHAPTERS.map((c, i) => {
        const C = COMPS[i];
        return (
          <Sequence key={c.id} from={c.from} durationInFrames={c.duration} name={`Chapitre ${c.id}`}>
            <C />
          </Sequence>
        );
      })}
      {withAudio && <Audio src={staticFile('capy/bande_son.wav')} />}
    </AbsoluteFill>
  </StyleProvider>
);
