// Tête cartoon de loutre (style « sitcom animée ») : toutes les parties du visage sont pilotables.
// Repère local : centre de la tête en (0, 0), cou en (0, 96). Largeur ≈ 250.

export type Face = {
  open: number; // ouverture des yeux : 1 normal, 1.3 écarquillés, 0.5 plissés
  lid: number; // paupière supérieure : 0 levée, 1 fermée (clignement, air blasé ≈ 0.45)
  pupil: number; // taille des pupilles : 1 normal, 0.55 minuscules (choc)
  lookX: number; // -1 gauche … 1 droite
  lookY: number; // -1 haut … 1 bas
  browY: number; // sourcils : négatif = montés
  browA: number; // angle : + = intérieur levé (inquiet/surpris), - = froncé (colère)
  mouthOpen: number; // 0 fermée … 1 grande ouverte
  mouthW: number; // largeur : 1 normal
  smile: number; // -1 coins en bas … 1 grand sourire
  round: number; // 0 bouche normale … 1 « O »
  teeth: number; // 0/1 dents visibles (cri)
  blush: number; // rougeur des joues (colère/gêne)
  tilt: number; // inclinaison de la tête (degrés)
};

export const FACES: Record<string, Face> = {
  neutral: { open: 1, lid: 0.08, pupil: 1, lookX: 0, lookY: 0, browY: 0, browA: 0, mouthOpen: 0, mouthW: 1, smile: 0.25, round: 0, teeth: 0, blush: 0, tilt: 0 },
  happy: { open: 1, lid: 0.05, pupil: 1.05, lookX: 0, lookY: 0, browY: -6, browA: 4, mouthOpen: 0.35, mouthW: 1.1, smile: 1, round: 0, teeth: 0, blush: 0.3, tilt: 0 },
  shock: { open: 1.35, lid: 0, pupil: 0.5, lookX: 0, lookY: 0, browY: -22, browA: 10, mouthOpen: 0.75, mouthW: 0.7, smile: -0.2, round: 0.85, teeth: 0, blush: 0, tilt: 0 },
  worried: { open: 1.1, lid: 0, pupil: 0.75, lookX: 0, lookY: 0.3, browY: -12, browA: 16, mouthOpen: 0.15, mouthW: 0.8, smile: -0.6, round: 0, teeth: 0, blush: 0, tilt: 0 },
  angry: { open: 0.85, lid: 0.3, pupil: 0.55, lookX: 0, lookY: 0, browY: 14, browA: -28, mouthOpen: 0.9, mouthW: 1.3, smile: -1, round: 0, teeth: 1, blush: 0.7, tilt: 0 },
  bored: { open: 0.95, lid: 0.5, pupil: 0.9, lookX: 0, lookY: 0, browY: 4, browA: -2, mouthOpen: 0, mouthW: 0.85, smile: -0.15, round: 0, teeth: 0, blush: 0, tilt: 0 },
  smug: { open: 0.95, lid: 0.42, pupil: 0.9, lookX: 0.4, lookY: 0, browY: -4, browA: -8, mouthOpen: 0.05, mouthW: 1.05, smile: 0.7, round: 0, teeth: 0, blush: 0, tilt: 0 },
};

/** Mélange de deux visages (t : 0 → a, 1 → b). */
export function mixFace(a: Face, b: Face, t: number): Face {
  const o = {} as Face;
  (Object.keys(a) as (keyof Face)[]).forEach((k) => (o[k] = a[k] + (b[k] - a[k]) * t));
  return o;
}

export type HeadLook = { fur: string; furDark: string; mask: string; brow: string; frosted?: string; bushy?: boolean };
export const LOOKS: Record<string, HeadLook> = {
  heros: { fur: '#6B4630', furDark: '#4E3121', mask: '#E9D9C0', brow: '#1B1410' },
  pote: { fur: '#9A8068', furDark: '#7A6250', mask: '#E6DDD0', brow: '#3A322C', frosted: '#CFC8BE', bushy: true },
};

const INK = '#1B1410';

export const CartoonHead: React.FC<{ face: Face; look: HeadLook; uid: string }> = ({ face: F, look: K, uid }) => {
  const eyeY = -14;
  const ex = 44;
  const ry = 33 * F.open;
  const rx = 29 * (0.92 + 0.08 * F.open);
  const lidY = (y: number) => y - ry + 2 * ry * Math.min(1, Math.max(0, F.lid));
  const pr = 9.5 * F.pupil;
  const px = F.lookX * (rx - pr - 6), py = F.lookY * (ry - pr - 6);

  // bouche (sous le nez)
  const mw = 34 * F.mouthW, mh = 4 + 50 * F.mouthOpen, my = 52;
  const corner = -F.smile * 10;
  let mouth: React.ReactNode;
  if (F.round > 0.5 && F.mouthOpen > 0.1) {
    const r = 10 + 18 * F.mouthOpen;
    mouth = (
      <g>
        <ellipse cx={0} cy={my + r * 0.7} rx={r * 0.8} ry={r} fill="#4A1414" stroke={INK} strokeWidth={5} />
        <ellipse cx={0} cy={my + r * 1.25} rx={r * 0.45} ry={r * 0.32} fill="#D9706A" />
      </g>
    );
  } else if (F.mouthOpen > 0.06) {
    const yell = F.teeth > 0.5;
    const top = yell ? `M ${-mw} ${my + 8} Q 0 ${my - 6} ${mw} ${my + 8}` : `M ${-mw} ${my + corner} Q 0 ${my - 6 + F.smile * 6} ${mw} ${my + corner}`;
    const shape = yell
      ? `${top} Q ${mw * 1.02} ${my + mh + 12} 0 ${my + mh + 12} Q ${-mw * 1.02} ${my + mh + 12} ${-mw} ${my + 8} Z`
      : `${top} Q ${mw * 0.6} ${my + mh + 8} 0 ${my + mh + 6} Q ${-mw * 0.6} ${my + mh + 8} ${-mw} ${my + corner} Z`;
    mouth = (
      <g>
        <clipPath id={`mc${uid}`}><path d={shape} /></clipPath>
        <path d={shape} fill="#4A1414" />
        <g clipPath={`url(#mc${uid})`}>
          <ellipse cx={0} cy={my + mh + 4} rx={mw * 0.6} ry={mh * 0.45} fill="#D9706A" />
          {F.teeth > 0.5 && <rect x={-mw} y={my - 6} width={mw * 2} height={16 + mh * 0.14} fill="#fff" />}
        </g>
        <path d={shape} fill="none" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
      </g>
    );
  } else {
    mouth = <path d={`M ${-mw} ${my + corner - 2} Q ${-mw / 2} ${my + 10 + F.smile * 8} 0 ${my} Q ${mw / 2} ${my + 10 + F.smile * 8} ${mw} ${my + corner - 2}`} fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />;
  }

  const head = 'M 0 -100 C 72 -100 122 -62 124 -8 C 126 46 96 88 50 98 C 28 103 -28 103 -50 98 C -96 88 -126 46 -124 -8 C -122 -62 -72 -100 0 -100 Z';
  return (
    <g transform={`rotate(${F.tilt} 0 90)`}>
      {/* oreilles */}
      {[-1, 1].map((s) => (
        <g key={s}>
          <circle cx={s * 96} cy={-66} r={25} fill={K.fur} stroke={INK} strokeWidth={5} />
          <circle cx={s * 96} cy={-64} r={12} fill={K.furDark} />
        </g>
      ))}
      {/* crâne */}
      <path d={head} fill={K.fur} stroke={INK} strokeWidth={6} />
      <clipPath id={`hc${uid}`}><path d={head} /></clipPath>
      <g clipPath={`url(#hc${uid})`}>
        {K.frosted && <ellipse cx={0} cy={-92} rx={110} ry={46} fill={K.frosted} />}
        <ellipse cx={0} cy={26} rx={96} ry={78} fill={K.mask} />
        {/* ombrage plat en bas à droite */}
        <path d="M 60 -80 C 140 -40 140 70 40 104 L 140 140 L 160 -100 Z" fill="#000" opacity={0.13} />
        {F.blush > 0.01 && [-1, 1].map((s) => <ellipse key={s} cx={s * 70} cy={30} rx={26} ry={15} fill="#E0564A" opacity={0.55 * F.blush} />)}
      </g>
      {/* yeux */}
      {[-1, 1].map((s) => {
        const cx = s * ex;
        return (
          <g key={s}>
            <clipPath id={`e${s}${uid}`}><ellipse cx={cx} cy={eyeY} rx={rx} ry={ry} /></clipPath>
            <ellipse cx={cx} cy={eyeY} rx={rx} ry={ry} fill="#fff" />
            <g clipPath={`url(#e${s}${uid})`}>
              <circle cx={cx + px} cy={eyeY + py} r={pr} fill="#111" />
              <circle cx={cx + px - pr * 0.35} cy={eyeY + py - pr * 0.4} r={pr * 0.32} fill="#fff" />
              {/* paupière */}
              {/* paupière inclinée comme le sourcil (colère : intérieur bas ; inquiet : intérieur haut) */}
              <g transform={`rotate(${s * F.browA * 0.7} ${cx} ${lidY(eyeY)})`}>
                <rect x={cx - rx - 20} y={eyeY - ry - 40} width={rx * 2 + 40} height={lidY(eyeY) - (eyeY - ry - 40)} fill={K.mask} />
                {(F.lid > 0.03 || F.browA < -8) && <path d={`M ${cx - rx - 20} ${lidY(eyeY)} L ${cx + rx + 20} ${lidY(eyeY)}`} stroke={INK} strokeWidth={5} />}
              </g>
            </g>
            <ellipse cx={cx} cy={eyeY} rx={rx} ry={ry} fill="none" stroke={INK} strokeWidth={5} />
          </g>
        );
      })}
      {/* sourcils */}
      {[-1, 1].map((s) => {
        const cx = s * ex, y = eyeY - 33 * Math.max(1, F.open) - 12 + F.browY;
        const w = K.bushy ? 13 : 9;
        return (
          <path key={s} d={`M ${cx - 24} ${y + 2} Q ${cx} ${y - 8} ${cx + 24} ${y + 2}`} transform={`rotate(${s * F.browA} ${cx} ${y})`}
            stroke={K.brow} strokeWidth={w} fill="none" strokeLinecap="round" />
        );
      })}
      {/* nez + moustaches */}
      <path d="M -17 24 C -17 12 17 12 17 24 C 17 34 6 40 0 40 C -6 40 -17 34 -17 24 Z" fill={INK} />
      <ellipse cx={-6} cy={20} rx={5} ry={3} fill="#fff" opacity={0.7} />
      {[-1, 1].map((s) => (
        <path key={s} d={`M ${s * 40} 44 L ${s * 98} 34 M ${s * 42} 52 L ${s * 102} 54 M ${s * 40} 60 L ${s * 94} 72`} stroke={INK} strokeWidth={3} strokeLinecap="round" opacity={0.75} />
      ))}
      {mouth}
    </g>
  );
};
