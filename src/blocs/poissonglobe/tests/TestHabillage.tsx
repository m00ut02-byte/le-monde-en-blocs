import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { DECOUPE_SUIVIE, FILIGRANE_DEBUT, HABILLAGE_FIN, HOOK_DERNIERE_IMAGE, HOOK_LARGEURS, Habillage, PAQUETS } from '../Habillage';
import { FIN_MARQUE, H, SHOTS, VOIX, W, motDe } from '../timing';
import type { ShotId } from '../timing';
import { FinDeVideo } from '../../marque';
import { COULEURS, CadrePhoto, CompteurJours, EtiquetteGeante, EtiquettesHypotheses, Lettres, LigneMetres, RegleCm, SuiteTampons, TAMPON_CLAQUE, TEXTES, TamponAnnee, clamp01, haloSombre, textePaquet, traitEncre, traitImage, traitPanneau } from '../habillage/index';

// Composition PoissonGlobeTestHabillage (durée de toute la vidéo) : le calque global (hook, pastille « ANIMAUX »,
// sous-titres, filigrane) sur un fond neutre bleu-vert animé, + chaque calque de chapitre au moment prévu par le
// storyboard, calé sur la voix avec motDe. À partir de FIN_MARQUE.from : la vraie fin de marque.
// Réglages (--props) : {"auto":0|1} planche de 9 images clés à 360 × 640 ; {"cles":[…]} 9 images au choix ;
// {"fond":"jour"|"nuit"|"dore"|"clair"} le même fond partout ; {"planche":0|1|2} planche de lisibilité.

const blocs = (a: string, b: string, t: number, dx: number, dy: number) => `repeating-conic-gradient(${a} 0% 25%, ${b} 0% 50%) ${dx}px ${dy}px / ${t}px ${t}px`;
const fondDe = (nom: string, f: number): React.CSSProperties => {
  const d = f * 1.5;
  const fonds: Record<string, string> = {
    jour: `${blocs('rgba(255,255,255,0.10)', 'rgba(255,255,255,0)', 360, d, 100)}, linear-gradient(180deg, #7FD8D2 0%, #2FA3A8 40%, #1D7C86 62%, #C9B98A 78%, #A8956A 100%)`,
    nuit: `${blocs('rgba(255,255,255,0.06)', 'rgba(255,255,255,0)', 320, d, 80)}, linear-gradient(180deg, #24507A 0%, #163A5E 45%, #0E2A44 70%, #4A5A62 100%)`,
    dore: `${blocs('rgba(255,255,255,0.10)', 'rgba(255,255,255,0)', 360, d, 100)}, linear-gradient(180deg, #CFE7C0 0%, #8FC7A8 35%, #D8B870 70%, #B08E52 100%)`,
    clair: `${blocs('rgba(255,255,255,0.25)', 'rgba(255,255,255,0)', 380, d, 120)}, linear-gradient(180deg, #CFF4EE 0%, #A6E4DC 60%, #E8DDB8 100%)`,
  };
  return { background: fonds[nom] ?? fonds.jour };
};
const FOND_DU_PLAN: Record<ShotId, string> = { S01: 'jour', S02: 'jour', S03: 'jour', S04: 'clair', S05: 'jour', S06: 'clair', S07: 'jour', S08: 'jour', S09: 'nuit', S10: 'jour', S11: 'dore', S12: 'dore', S13: 'dore', S14: 'dore', S15: 'jour', S16: 'jour' };
const planDe = (f: number): ShotId => (Object.values(SHOTS).find((s) => f >= s.from && f < s.to) ?? SHOTS.S16).id;

/** Images de la démonstration (ce qu'un chapitre ferait). */
const C = {
  dLigne: motDe('L02', '2') - 2,
  fLigne: motDe('L02', 'mètres') + 6,
  tampons: [motDe('L03', 'autre'), motDe('L03', 'autre', 1), motDe('L03', 'pendant'), motDe('L03', '15')].map((i) => i - TAMPON_CLAQUE),
  hypo: [motDe('L04', 'courants'), motDe('L04', 'farceurs'), motDe('L04', 'extraterrestres')].map((i) => i - 2),
  flash: motDe('L05', 'surprend'),
  t2011: motDe('L05', 'artiste') - TAMPON_CLAQUE,
  regle: motDe('L06', '12') - 6,
  geante: motDe('L07', '30') - 5,
  jour0: motDe('L09', 'jour'),
  jour8: motDe('L09', 'semaine') + 6,
};
const jourDe = (img: number) => 1 + 7 * clamp01((img - C.jour0) / (C.jour8 - C.jour0));

/** Maquette : un cercle de sable vu de dessus (anneau à rayons), pour voir la ligne « 2 M » en situation. */
const CercleTest: React.FC = () => (
  <div style={{ position: 'absolute', left: 140, top: 520, width: 720, height: 720, borderRadius: '50%', background: 'repeating-conic-gradient(#D9C99A 0deg 6deg, #9E8A5E 6deg 12.86deg)', boxShadow: 'inset 0 0 0 0 #000' }}>
    <div style={{ position: 'absolute', left: 216, top: 216, width: 288, height: 288, borderRadius: '50%', background: 'repeating-radial-gradient(#EFE3BE 0 10px, #CDBB8A 10px 18px)' }} />
  </div>
);
/** Maquette : le poisson de 12 cm (S06), une simple pastille ovale. */
const PoissonTest: React.FC = () => <div style={{ position: 'absolute', left: 280, top: 720, width: 440, height: 220, borderRadius: '50%', background: 'radial-gradient(circle at 70% 40%, #B8A27A, #6E5A3A)', boxShadow: '0 30px 30px rgba(0,0,0,0.25)' }} />;

const Demo: React.FC<{ f: number; plan: ShotId }> = ({ f, plan }) => {
  if (plan === 'S02')
    return (
      <>
        <CercleTest />
        <LigneMetres f={f} points={[{ x: 140, y: 880 }, { x: 860, y: 880 }]} debut={C.dLigne} fin={C.fLigne} sortie={motDe('L02', 'labyrinthe') - 4} />
      </>
    );
  if (plan === 'S03') return <SuiteTampons f={f} debuts={C.tampons} />;
  if (plan === 'S04') return <EtiquettesHypotheses f={f} points={[{ x: 330, y: 900 }, { x: 640, y: 860 }, { x: 498, y: 700 }]} debuts={C.hypo} />;
  if (plan === 'S05')
    return (
      <>
        <CadrePhoto f={f} debut={C.flash} />
        <TamponAnnee f={f} debut={C.t2011} x={620} y={1020} px={8} />
      </>
    );
  if (plan === 'S06')
    return (
      <>
        <PoissonTest />
        <RegleCm f={f} x={500} y={940} longueur={440} debut={C.regle} />
      </>
    );
  if (plan === 'S07') return <EtiquetteGeante f={f} debut={C.geante} />;
  if (plan === 'S09') return <CompteurJours f={f} valeur={jourDe} debut={C.jour0 - 4} />;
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
  [0, motDe('L01', 'cercle') + 4, HOOK_DERNIERE_IMAGE - 3, C.fLigne + 6, C.tampons[3] + 14, C.hypo[0] + 10, C.hypo[1] + 10, C.hypo[2] + 12, C.flash + 3],
  [C.flash + 22, C.regle + 20, C.geante + 14, C.jour0 + 30, motDe('L10', 'coquillages') + 4, motDe('L12', 'œuvre') + 4, motDe('L13', 'œufs') + 3, motDe('L16', 'zéro') + 4, FIN_MARQUE.from + 12],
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
  [TEXTES.hook.join(' '), `${TEXTES.serie}  ${TEXTES.S02.ligne}  ${TEXTES.S06.regle}  ${TEXTES.S07.etiquette}`, TEXTES.S03.annees.join(' ') + '  ' + TEXTES.S05.annee, TEXTES.S04.hypotheses.join('  '), `${TEXTES.S09.jour} 1 2 3 4 5 6 7 8`, 'ABCDEFGHIJKLM', 'NOPQRSTUVWXYZ', "0123456789 ÉÈÊÂÀÇ Œ ' ? , :", "C O G E Q D 0  L'ŒUVRE ŒUFS CHEF-D'ŒUVRE"],
  groupes(SOUS_TITRES_A_LIRE.slice(0, 24), 2),
  groupes(SOUS_TITRES_A_LIRE.slice(24), 2),
];
const PlancheLisibilite: React.FC<{ page: number }> = ({ page }) => {
  const lignes = TEXTES_A_LIRE[page] ?? TEXTES_A_LIRE[0];
  const fonds = ['jour', 'clair', 'nuit'];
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

export const PoissonGlobeTestHabillage: React.FC<{ planche?: number; auto?: number; cles?: number[] } & Reglages> = ({ planche, auto, cles, ...r }) => {
  const f = useCurrentFrame();
  if (planche !== undefined) return <PlancheLisibilite page={planche} />;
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
