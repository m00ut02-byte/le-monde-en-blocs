import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { CALQUES_GLOBAUX, DECOUPE_SUIVIE, FILIGRANE_DEBUT, HABILLAGE_FIN, HOOK_DERNIERE_IMAGE, HOOK_LARGEURS, Habillage, PAQUETS } from '../Habillage';
import { FIN_MARQUE, H, SHOTS, VOIX, W, ligne, motDe } from '../timing';
import type { ShotId } from '../timing';
import { FinDeVideo } from '../../marque';
import { COULEURS, CompteurAnnees, EtiquetteTunnels, Lettres, LigneKm, LigneMetres, TEXTES, clamp01, haloSombre, textePaquet, traitEncre, traitImage, traitPanneau } from '../habillage/index';

// Composition HooverTestHabillage (durée de toute la vidéo) : le calque global (hook, pastille « CHANTIERS »,
// sous-titres, filigrane, calques fixes) sur un fond neutre animé, + les calques que les CHAPITRES posent (4 TUNNELS,
// 125 ANS piloté, 1,50 M, 900 KM) au moment prévu par le storyboard, calés sur la voix avec motDe.
// À partir de FIN_MARQUE.from : la vraie fin de marque.
// Réglages (--props) : {"auto":0|1} planche de 9 images clés à 360 × 640 ; {"cles":[…]} 9 images au choix ;
// {"fond":"chaleur"|"couchant"|"studio"|"ciel"} le même fond partout ; {"planche":0|1|2} planche de lisibilité.

const blocs = (a: string, b: string, t: number, dx: number, dy: number) => `repeating-conic-gradient(${a} 0% 25%, ${b} 0% 50%) ${dx}px ${dy}px / ${t}px ${t}px`;
const fondDe = (nom: string, f: number): React.CSSProperties => {
  const d = f * 1.5;
  const fonds: Record<string, string> = {
    chaleur: `${blocs('rgba(255,255,255,0.08)', 'rgba(255,255,255,0)', 360, d, 100)}, linear-gradient(180deg, #9FC7E0 0%, #E8D2A0 30%, #B5743E 55%, #7A4426 78%, #5A3020 100%)`,
    couchant: `${blocs('rgba(255,255,255,0.08)', 'rgba(255,255,255,0)', 360, d, 100)}, linear-gradient(180deg, #3E5C8A 0%, #E89A5A 32%, #C9C2B0 52%, #6A4A36 75%, #3A2A22 100%)`,
    studio: `${blocs('rgba(255,255,255,0.05)', 'rgba(255,255,255,0)', 320, d, 80)}, radial-gradient(circle at 50% 45%, #5A4436 0%, #2A1E18 60%, #140E0A 100%)`,
    ciel: `${blocs('rgba(255,255,255,0.18)', 'rgba(255,255,255,0)', 380, d, 120)}, linear-gradient(180deg, #2F6FB8 0%, #7FB8E6 45%, #D9CDB0 70%, #A8957A 100%)`,
  };
  return { background: fonds[nom] ?? fonds.chaleur };
};
const FOND_DU_PLAN: Record<ShotId, string> = { S01: 'couchant', S02: 'chaleur', S03: 'chaleur', S04: 'ciel', S05: 'chaleur', S06: 'chaleur', S07: 'chaleur', S08: 'chaleur', S09: 'ciel', S10: 'studio', S11: 'chaleur', S12: 'couchant', S13: 'studio', S14: 'couchant', S15: 'ciel', S16: 'couchant' };
const planDe = (f: number): ShotId => (Object.values(SHOTS).find((s) => f >= s.from && f < s.to) ?? SHOTS.S16).id;

/** Images de la démonstration (ce qu'un chapitre ferait). */
const C = {
  tunnels: motDe('L03', 'tunnels') - 2,
  ans0: SHOTS.S07.from + 4,
  ans125: motDe('L07', 'ans') + 2,
  m09: motDe('L09', "d'1,50") - 2,
  m09fin: ligne('L09').to - 4,
  km: motDe('L12', '900') - 4,
  kmFin: motDe('L12', 'kilomètres') + 8,
  m15: motDe('L15', "qu'1,50") - 2,
  m15fin: ligne('L15').to - 4,
};
/** Chaleur du monolithe (0…1) que C2 piloterait ; le compteur lit chaleur × 124 + 1. */
const chaleur = (f: number) => Math.pow(clamp01((f - C.ans0) / (C.ans125 - C.ans0)), 0.9);

/** Maquettes : une couche de béton de 1,50 m (S09, S15) et un tuyau en serpentin (S12). */
const Couche: React.FC = () => <div style={{ position: 'absolute', left: 520, top: 820, width: 420, height: 300, background: 'linear-gradient(180deg, #8A8A86, #5E5E5A)', boxShadow: '0 0 0 10px #8A6A3A' }} />;
const POINTS_TUYAU = [
  { x: 180, y: 1080 },
  { x: 860, y: 1080 },
  { x: 860, y: 960 },
  { x: 180, y: 960 },
  { x: 180, y: 840 },
  { x: 860, y: 840 },
];

const Demo: React.FC<{ f: number; plan: ShotId }> = ({ f, plan }) => {
  if (plan === 'S03') return <EtiquetteTunnels f={f} x={360} y={900} debut={C.tunnels} />;
  if (plan === 'S07') return <CompteurAnnees f={f} debut={C.ans0} fin={C.ans125} valeur={1 + 124 * chaleur(f)} />;
  if (plan === 'S09' || plan === 'S15') {
    const d = plan === 'S09' ? C.m09 : C.m15;
    const fin = plan === 'S09' ? C.m09fin : C.m15fin;
    return (
      <>
        <Couche />
        <LigneMetres f={f} bas={{ x: 500, y: 1120 }} haut={{ x: 500, y: 820 }} debut={d} fin={fin} />
      </>
    );
  }
  if (plan === 'S12') return <LigneKm f={f} points={POINTS_TUYAU} debut={C.km} fin={C.kmFin} />;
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

const G = CALQUES_GLOBAUX;
const CLES_AUTO: number[][] = [
  [0, motDe('L01', '125') + 4, HOOK_DERNIERE_IMAGE - 3, G.t1931.debut + 14, C.tunnels + 14, Math.round((C.ans0 + C.ans125) / 2), C.ans125 + 5, G.colonnes.fin + 6, C.m09fin + 3],
  [G.glace.debut + 12, G.glace.fin + 8, C.kmFin + 6, G.t1935.debut + 12, G.avance.debut + 16, G.faux.debut + 12, C.m15fin + 3, G.ans90.fin + 8, FIN_MARQUE.from + 12],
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
  [
    TEXTES.hook.join(' '),
    `${TEXTES.serie}  ${TEXTES.S02.annee}  ${TEXTES.S14.annee}  ${TEXTES.S03.tunnels}`,
    `125 ANS  90 ANS  ${TEXTES.S09.colonnes} ${TEXTES.S09.mention}`,
    `${TEXTES.S09.ligne}  ${TEXTES.S11.ligne}  ${TEXTES.S12.ligne}`,
    `${TEXTES.S14.avance.join(' ')}  ${TEXTES.S15.faux}`,
    'ABCDEFGHIJKLM',
    'NOPQRSTUVWXYZ',
    "0123456789 ÉÈÊÂÀÛÙ ' ? , : /",
    'C O G E Q D 0  DÛ BRÛLANT OÙ',
  ],
  groupes(SOUS_TITRES_A_LIRE.slice(0, 26), 2),
  groupes(SOUS_TITRES_A_LIRE.slice(26), 2),
];
const PlancheLisibilite: React.FC<{ page: number }> = ({ page }) => {
  const lignes = TEXTES_A_LIRE[page] ?? TEXTES_A_LIRE[0];
  const fonds = ['chaleur', 'ciel', 'studio'];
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

export const HooverTestHabillage: React.FC<{ planche?: number; auto?: number; cles?: number[] } & Reglages> = ({ planche, auto, cles, ...r }) => {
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
