import React, { useEffect, useState } from 'react';
import { AbsoluteFill, continueRender, delayRender } from 'remotion';
import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/600.css';
import '@fontsource/pixelify-sans/700.css';
import '@fontsource/silkscreen/400.css';
import '@fontsource/silkscreen/700.css';
import '@fontsource/press-start-2p/400.css';
import '@fontsource/rubik/800.css';
import '@fontsource/lilita-one/400.css';

// Planche de comparaison des polices installées (correction n° 1 : le « C » de Pixelify se lit « O »).
// Rendue par BarrageTestHabillage avec --props='{"planche":n}'.

const MOTS = ['CE BARRAGE', "L'ESPACE", 'CASTORS', 'GÉNÉRATIONS', '2007 OGQ'];
type Cand = { nom: string; famille: string; poids: number; taille: number };
export const CANDIDATES: Cand[] = [
  { nom: 'Pixelify 700', famille: 'Pixelify Sans', poids: 700, taille: 84 },
  { nom: 'Pixelify 600', famille: 'Pixelify Sans', poids: 600, taille: 84 },
  { nom: 'Pixelify 400', famille: 'Pixelify Sans', poids: 400, taille: 84 },
  { nom: 'Silkscreen 400', famille: 'Silkscreen', poids: 400, taille: 76 },
  { nom: 'Silkscreen 700', famille: 'Silkscreen', poids: 700, taille: 76 },
  { nom: 'Press Start 2P', famille: 'Press Start 2P', poids: 400, taille: 60 },
  { nom: 'Rubik 800', famille: 'Rubik', poids: 800, taille: 84 },
  { nom: 'Lilita One', famille: 'Lilita One', poids: 400, taille: 88 },
];

const ombre = (c: number) => {
  const o: string[] = [];
  for (const [dx, dy] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) o.push(`${dx * c}px ${dy * c}px 0 #1A120C`);
  for (let k = 1; k <= 2; k++) for (const [dx, dy] of [[0, 0], [-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) o.push(`${dx * c + k * c}px ${dy * c + k * c}px 0 ${k === 2 ? '#1A120C' : '#5A3A1E'}`);
  return o.join(',');
};

export const PlanchePolices: React.FC<{ page: number; extra?: React.ReactNode }> = ({ page, extra }) => {
  const [h] = useState(() => delayRender('polices planche'));
  useEffect(() => {
    Promise.all(CANDIDATES.map((c) => document.fonts.load(`${c.poids} 40px "${c.famille}"`, 'CEÉ0'))).then(() => document.fonts.ready).then(() => continueRender(h), () => continueRender(h));
  }, [h]);
  const liste = CANDIDATES.slice(page * 4, page * 4 + 4);
  return (
    <AbsoluteFill style={{ background: 'linear-gradient(180deg,#9c8f86,#6b5a4a)', padding: 30, flexDirection: 'column', gap: 18 }}>
      {liste.map((c) => (
        <div key={c.nom} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ fontFamily: 'sans-serif', fontSize: 26, color: '#fff' }}>{c.nom}</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', columnGap: 34, rowGap: 6 }}>
            {MOTS.map((m, i) => (
              <span key={m} style={{ fontFamily: `"${c.famille}"`, fontWeight: c.poids, fontSize: c.taille, lineHeight: 1.15, color: i % 2 ? '#FFD43B' : '#fff', textShadow: ombre(Math.max(4, Math.round(c.taille / 17))), whiteSpace: 'nowrap' }}>
                {m}
              </span>
            ))}
          </div>
        </div>
      ))}
      {extra}
    </AbsoluteFill>
  );
};
