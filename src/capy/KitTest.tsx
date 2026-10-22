import { AbsoluteFill } from 'remotion';
import { Capi } from './Capi';
import { Caption, Poop, Sparkle, Tuft } from './props';
import { Frame, Ground, PAL, StyleId, StyleProvider } from './style';

export const KitTest: React.FC<{ style: StyleId }> = ({ style }) => (
  <StyleProvider style={style}>
    <AbsoluteFill>
      <Frame tint={PAL.sky}>
        <Ground y={1250} />
        <Tuft x={140} y={1270} />
        <Tuft x={930} y={1280} scale={0.8} />
        <Capi pose={{ x: 470, y: 1250, scale: 1.25 }} face={{ chew: 0.6, lid: 0.45 }} />
        <Poop x={260} y={1580} kind="dure" />
        <Poop x={780} y={1590} kind="molle" />
        <Sparkle x={860} y={1480} size={34} />
        <Capi pose={{ x: 300, y: 760, scale: 0.6 }} face={{ surprise: 1 }} />
        <Capi pose={{ x: 760, y: 760, scale: 0.6, flip: true }} face={{ happy: 1, puff: 0.8 }} />
      </Frame>
      <Caption text="Ce capybara mange ses crottes." from={0} to={999} y={300} />
    </AbsoluteFill>
  </StyleProvider>
);
