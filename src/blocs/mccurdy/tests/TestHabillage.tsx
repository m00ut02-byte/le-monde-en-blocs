import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { DECOUPE_SUIVIE, FILIGRANE_DEBUT, HABILLAGE_FIN, HOOK_DERNIERE_IMAGE, HOOK_LARGEURS, Habillage, PAQUETS } from '../Habillage';
import { FIN_MARQUE, H, SHOTS, VOIX, W, motDe } from '../timing';
import type { ShotId } from '../timing';
import { FinDeVideo } from '../../marque';
import { AfficheSheFreak, COULEURS, CX_UTILE, Compteur46, EtiquetteMannequin, Lettres, SuiteTampons, TAMPON_CLAQUE, TEXTES, TamponAnnee, haloSombre, hauteurAffiche, textePaquet, traitEncre, traitImage, traitPanneau } from '../habillage/index';

// Composition McCurdyTestHabillage (durée de toute la vidéo) : le calque global (hook, pastille « HISTOIRES VRAIES »,
// sous-titres, filigrane) sur un fond neutre animé aux teintes du décor attendu, + chaque calque de chapitre au moment
// prévu par le storyboard, calé sur la voix avec motDe. À partir de FIN_MARQUE.from : la vraie fin de marque.
// Réglages (--props) : {"auto":0|1} planche de 9 images clés à 360 × 640 ; {"cles":[…]} 9 images au choix ;
// {"fond":"neon"|"sepia"|"pale"|"blanc"} le même fond partout ; {"planche":0|1|2} planche de lisibilité (tous les textes) ;
// {"affiche":true} l'affiche « SHE FREAK » seule, 900 px de large.

const blocs = (a: string, b: string, t: number, dx: number, dy: number) => `repeating-conic-gradient(${a} 0% 25%, ${b} 0% 50%) ${dx}px ${dy}px / ${t}px ${t}px`;
const fondDe = (nom: string, f: number): React.CSSProperties => {
  const d = f * 1.5;
  switch (nom) {
    case 'neon': // train fantôme / cinéma : nuit verte et violette
      return { background: `${blocs('rgba(255,255,255,0.06)', 'rgba(255,255,255,0)', 300, d, 90)}, radial-gradient(circle at 30% 40%, #3FBF6A 0%, #1D5A3A 25%, #2A1446 55%, #120A22 100%)` };
    case 'sepia': // flash-back chaud
      return { background: `${blocs('rgba(255,255,255,0.18)', 'rgba(255,255,255,0)', 380, d, 120)}, linear-gradient(180deg, #F6C27A 0%, #E89A52 40%, #B8763E 55%, #7A5A30 100%)` };
    case 'pale': // légiste, cimetière : blanc-vert pâle, le pire cas pour le blanc
      return { background: `${blocs('rgba(255,255,255,0.35)', 'rgba(255,255,255,0)', 380, d, 120)}, linear-gradient(180deg, #E6EFE6 0%, #C9D8CC 50%, #9FB3A3 100%)` };
    case 'blanc':
      return { background: '#FFFDF6' };
    default:
      return {};
  }
};
const FOND_DU_PLAN: Record<ShotId, string> = { S01: 'neon', S02: 'neon', S03: 'neon', S04: 'sepia', S05: 'sepia', S06: 'sepia', S07: 'sepia', S08: 'sepia', S09: 'neon', S10: 'sepia', S11: 'pale', S12: 'pale', S13: 'neon' };
const planDe = (f: number): ShotId => (Object.values(SHOTS).find((s) => f >= s.from && f < s.to) ?? SHOTS.S13).id;

/** Images de la démonstration (ce qu'un chapitre ferait). */
const C = {
  t1976: motDe('L01', '1976') - TAMPON_CLAQUE,
  t1911: motDe('L04', '1911') - TAMPON_CLAQUE,
  d46: motDe('L05', '46') - 4,
  f46: motDe('L05', 'dollars') + 2,
  s46: motDe('L05', 'police') - 8,
  suite: [motDe('L09', 'Fêtes'), motDe('L09', 'musées'), motDe('L09', 'trains'), motDe('L09', 'pendant')].map((i) => i - TAMPON_CLAQUE),
  etiq: motDe('L10', 'personne') - 5,
  t1977: motDe('L12', '1977') - TAMPON_CLAQUE,
};
const LARG_AFFICHE = 460;

const Demo: React.FC<{ f: number; plan: ShotId }> = ({ f, plan }) => {
  if (plan === 'S01') return <TamponAnnee f={f} debut={C.t1976} x={760} y={820} />;
  if (plan === 'S04') return <TamponAnnee f={f} debut={C.t1911} texte={TEXTES.annees.S04} x={760} y={820} />;
  if (plan === 'S05') return <Compteur46 f={f} debut={C.d46} fin={C.f46} sortie={C.s46} />;
  if (plan === 'S09') return <SuiteTampons f={f} debuts={C.suite} />;
  if (plan === 'S10') return <EtiquetteMannequin f={f} debut={C.etiq} x={CX_UTILE} y={860} />;
  if (plan === 'S12') return <TamponAnnee f={f} debut={C.t1977} texte={TEXTES.annees.S12} x={760} y={820} />;
  if (plan === 'S13')
    return (
      <div style={{ position: 'absolute', left: CX_UTILE - LARG_AFFICHE / 2, top: 1130 - hauteurAffiche(LARG_AFFICHE) }}>
        <AfficheSheFreak largeur={LARG_AFFICHE} lueur={0.85 + 0.15 * Math.sin(f / 3)} f={f} />
      </div>
    );
  return null;
};

type Reglages = { fond?: string };
const Scene: React.FC<{ f: number } & Reglages> = ({ f, fond }) => {
  const plan = planDe(f);
  const enFin = f >= FIN_MARQUE.from;
  const paquet = PAQUETS.find((p) => f >= p.a && f < p.b);
  return (
    <AbsoluteFill style={fondDe(fond ?? FOND_DU_PLAN[plan], f)}>
      {enFin ? <FinDeVideo f={f - FIN_MARQUE.from} /> : <Demo f={f} plan={plan} />}
      <Habillage f={f} />
      <div style={{ position: 'absolute', left: 16, bottom: 12, fontFamily: 'monospace', fontSize: 24, color: 'rgba(255,255,255,0.85)', textShadow: '0 0 4px #000, 0 0 4px #000' }}>
        {enFin
          ? `f ${f} · FIN DE MARQUE · habillage coupé à ${HABILLAGE_FIN}`
          : `f ${f} · ${plan} · ${paquet ? `${paquet.ligne} px ${paquet.px}` : '—'} · hook ≤ ${HOOK_DERNIERE_IMAGE} (${HOOK_LARGEURS.map(Math.round).join('/')}) · filigrane ≥ ${FILIGRANE_DEBUT}${Object.values(DECOUPE_SUIVIE).every(Boolean) ? '' : ' · DÉCOUPE AUTO !'}`}
      </div>
    </AbsoluteFill>
  );
};

const CLES_AUTO: number[][] = [
  [0, C.t1976 + 12, motDe('L02', 'détache') + 4, motDe('L03', 'homme') + 4, C.t1911 + 10, C.f46 + 6, motDe('L06', 'expose') + 2, motDe('L08', 'frères') + 2, C.suite[3] + 10],
  [C.etiq + 12, motDe('L11', '1924') + 6, C.t1977 + 10, motDe('L13', 'apercevoir') + 4, motDe('L13', 'Freak') + 4, motDe('L13', '1967') + 6, SHOTS.S13.to - 2, FIN_MARQUE.from + 12, motDe('L07', 'pièce') + 4],
];

const Planche: React.FC<{ cles: number[] } & Reglages> = ({ cles, ...r }) => (
  <AbsoluteFill style={{ background: '#101014' }}>
    {cles.slice(0, 9).map((f, i) => (
      <div key={i} style={{ position: 'absolute', left: (i % 3) * 360, top: Math.floor(i / 3) * 640, width: 360, height: 640, overflow: 'hidden' }}>
        <div style={{ width: W, height: H, transform: 'scale(0.33333)', transformOrigin: '0 0', position: 'relative' }}>
          <Scene f={f} {...r} />
        </div>
      </div>
    ))}
  </AbsoluteFill>
);

// ——— planche de lisibilité : tous les textes (calques, puis sous-titres), tous les signes ———
const SOUS_TITRES_A_LIRE = PAQUETS.map((p) => textePaquet(p).map((r) => r.join(' ')).join(' '));
const groupes = (t: string[], n: number) => Array.from({ length: Math.ceil(t.length / n) }, (_, i) => t.slice(i * n, i * n + n).join('  '));
const TEXTES_A_LIRE: string[][] = [
  [TEXTES.hook.join(' '), `${TEXTES.serie}  ${TEXTES.S10.etiquette}`, `${TEXTES.S05.affiche}  1976 1911 1977 1924`, `${TEXTES.S13.titre.join(' ')} ${TEXTES.S13.annee}  1916 1933`, 'ABCDEFGHIJKLM', 'NOPQRSTUVWXYZ', "0123456789 $ ÀÉÈÊÔ ' ? ! : , -", 'WHISKY MCCURDY OKLAHOMA', 'C O G Q D 0  FANTÔME'],
  groupes(SOUS_TITRES_A_LIRE.slice(0, 22), 2),
  groupes(SOUS_TITRES_A_LIRE.slice(22), 2),
];
const PlancheLisibilite: React.FC<{ page: number }> = ({ page }) => {
  const lignes = TEXTES_A_LIRE[page] ?? TEXTES_A_LIRE[0];
  const fonds = ['neon', 'pale', 'sepia'];
  return (
    <AbsoluteFill>
      {lignes.map((t, i) => {
        const h = H / lignes.length;
        const px = Math.min(7, Math.floor((1000 / Math.max(1, t.length * 6.6)) * 2) / 2);
        return (
          <div key={i} style={{ position: 'absolute', left: 0, top: i * h, width: W, height: h, ...fondDe(fonds[i % 3], 40 * i), display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 20, paddingLeft: 30, boxSizing: 'border-box' }}>
            <div style={{ filter: haloSombre(px) }}>
              <Lettres texte={t} {...traitImage(px, i % 2 ? COULEURS.jaune : COULEURS.blanc)} />
            </div>
            <div style={{ display: 'flex', gap: 24, alignItems: 'center' }}>
              <div style={{ background: COULEURS.panneau, padding: '14px 12px 12px' }}>
                <Lettres texte={t} {...traitPanneau(Math.min(4.5, px * 0.6), COULEURS.jaune)} />
              </div>
              <div style={{ background: '#FFF1C9', padding: '14px 12px 12px' }}>
                <Lettres texte={t} {...traitEncre(Math.min(4, px * 0.55))} />
              </div>
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

export const McCurdyTestHabillage: React.FC<{ planche?: number; auto?: number; cles?: number[]; affiche?: boolean } & Reglages> = ({ planche, auto, cles, affiche, ...r }) => {
  const f = useCurrentFrame();
  if (planche !== undefined) return <PlancheLisibilite page={planche} />;
  if (affiche)
    return (
      <AbsoluteFill style={{ ...fondDe('neon', f), alignItems: 'center', justifyContent: 'center' }}>
        <AfficheSheFreak largeur={900} lueur={1} f={f} />
      </AbsoluteFill>
    );
  if (auto !== undefined) return <Planche cles={CLES_AUTO[auto] ?? CLES_AUTO[0]} {...r} />;
  if (cles && cles.length) return <Planche cles={cles} {...r} />;
  return (
    <AbsoluteFill>
      <Scene f={f} {...r} />
      {VOIX.map((l) => (
        <Sequence key={l.id} from={l.from} layout="none">
          <Audio src={staticFile(l.fichier)} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
