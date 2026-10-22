import { AbsoluteFill, Composition } from 'remotion';
import { STYLE_IDS, StyleId, StyleProvider } from '../style';
import { CHAPTERS, ChapterId } from '../timing';

// Racine de test d'UN chapitre (compositions Ch{N}-{style}), isolée des autres chapitres.
export const chapterRoot = (n: ChapterId, C: React.FC) => {
  const ch = CHAPTERS.find((c) => c.id === n)!;
  const Wrapped: React.FC<{ style: StyleId }> = ({ style }) => (
    <StyleProvider style={style}><AbsoluteFill><C /></AbsoluteFill></StyleProvider>
  );
  const Root: React.FC = () => (
    <>
      {STYLE_IDS.map((s) => (
        <Composition key={s} id={`Ch${n}-${s}`} component={Wrapped} defaultProps={{ style: s }} durationInFrames={ch.duration} fps={30} width={1080} height={1920} />
      ))}
    </>
  );
  return Root;
};
