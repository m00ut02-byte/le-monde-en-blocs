import { Composition } from 'remotion';
import { KitTest } from '../KitTest';
import { STYLE_IDS } from '../style';

export const KitRoot: React.FC = () => (
  <>
    {STYLE_IDS.map((s) => (
      <Composition key={s} id={`Kit-${s}`} component={KitTest} defaultProps={{ style: s }} durationInFrames={30} fps={30} width={1080} height={1920} />
    ))}
  </>
);
