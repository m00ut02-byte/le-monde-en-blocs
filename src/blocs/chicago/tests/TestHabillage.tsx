import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { E, kf } from '../../../anim/motion';
import { DECOUPE_SUIVIE, FILIGRANE_DEBUT, HABILLAGE_FIN, HOOK_DERNIERE_IMAGE, HOOK_LARGEURS, Habillage, PAQUETS } from '../Habillage';
import { FIN_MARQUE, H, SHOTS, VOIX, W, motDe } from '../timing';
import type { ShotId } from '../timing';
import { FinDeVideo } from '../../marque';
import { COULEURS, CompteurJours, CompteurOuvriers, CompteurVerins, EtiquetteCoupe, FlecheHaut, LigneMetres, Lettres, TAMPON_CLAQUE, TEXTES, TamponAnnee, TamponCholera, clamp01, haloSombre, textePaquet, traitEncre, traitImage, traitPanneau } from '../habillage/index';

// Composition ChicagoTestHabillage (durée de toute la vidéo) : le calque global (hook, pastille « CHANTIERS »,
// sous-titres, filigrane) sur un fond neutre animé aux teintes du décor attendu, + chaque calque de chapitre au moment
// prévu par le storyboard, calé sur la voix avec motDe. À partir de FIN_MARQUE.from : la vraie fin de marque.
// Réglages (--props) : {"auto":0|1} planche de 9 images clés à 360 × 640 ; {"cles":[…]} 9 images au choix ;
// {"fond":"dore"|"lac"|"boue"|"miasme"|"studio"|"apresmidi"|"penombre"|"blanc"} le même fond partout ;
// {"planche":0|1|2} planche de lisibilité (tous les textes).

const blocs = (a: string, b: string, t: number, dx: number, dy: number) => `repeating-conic-gradient(${a} 0% 25%, ${b} 0% 50%) ${dx}px ${dy}px / ${t}px ${t}px`;
const fondDe = (nom: string, f: number): React.CSSProperties => {
  const d = f * 1.5;
  const fonds: Record<string, string> = {
    dore: `${blocs('rgba(255,255,255,0.14)', 'rgba(255,255,255,0)', 360, d, 100)}, linear-gradient(180deg, #F7D58A 0%, #E9A85A 45%, #9A5A34 62%, #5A3A22 100%)`,
    lac: `${blocs('rgba(255,255,255,0.12)', 'rgba(255,255,255,0)', 360, d, 100)}, linear-gradient(180deg, #B9C8D6 0%, #8DA3B8 45%, #5E7C8E 60%, #4A5A4A 100%)`,
    boue: `${blocs('rgba(255,255,255,0.08)', 'rgba(255,255,255,0)', 320, d, 80)}, linear-gradient(180deg, #A9A79A 0%, #8A7E66 40%, #5E4A32 60%, #3E2E1E 100%)`,
    miasme: `${blocs('rgba(255,255,255,0.06)', 'rgba(255,255,255,0)', 320, d, 80)}, radial-gradient(circle at 60% 35%, #C9D27A 0%, #7E9A4A 25%, #3E5A32 55%, #1E2A1A 100%)`,
    studio: `${blocs('rgba(255,255,255,0.3)', 'rgba(255,255,255,0)', 380, d, 120)}, linear-gradient(180deg, #F2EEE6 0%, #DCD6CA 60%, #BDB5A6 100%)`,
    apresmidi: `${blocs('rgba(255,255,255,0.12)', 'rgba(255,255,255,0)', 360, d, 100)}, linear-gradient(180deg, #F0B870 0%, #D98A4A 40%, #8A4A2A 62%, #4A2A1A 100%)`,
    penombre: `${blocs('rgba(255,255,255,0.05)', 'rgba(255,255,255,0)', 300, d, 90)}, radial-gradient(circle at 30% 40%, #E8A84A 0%, #8A5A2A 18%, #3A2A1E 45%, #14100C 100%)`,
    blanc: '#FFFDF6',
  };
  return { background: fonds[nom] ?? fonds.dore };
};
const FOND_DU_PLAN: Record<ShotId, string> = { S01: 'dore', S02: 'lac', S03: 'boue', S04: 'miasme', S05: 'studio', S06: 'apresmidi', S07: 'penombre', S08: 'penombre', S09: 'apresmidi', S10: 'dore' };
const planDe = (f: number): ShotId => (Object.values(SHOTS).find((s) => f >= s.from && f < s.to) ?? SHOTS.S10).id;

/** Images de la démonstration (ce qu'un chapitre ferait). */
const C = {
  t1861: Math.max(0, motDe('L01', '1861') - TAMPON_CLAQUE),
  cholera: motDe('L04', 'choléra') - TAMPON_CLAQUE,
  egout: motDe('L05', 'égouts') - 5,
  ancienne: motDe('L05', 'rues') - 5,
  nouvelle: motDe('L05', 'terre') + 4,
  remonter: motDe('L05', 'remonter'),
  dVerins: SHOTS.S07.from + 8,
  fVerins: motDe('L07', 'vérins') + 4,
  mVerins: motDe('L07', 'vérins'),
  dOuv: motDe('L08', '600') - 4,
  fOuv: motDe('L08', 'ouvriers') + 2,
  mOuv: motDe('L08', 'ouvriers'),
  monte: motDe('L09', 'monte'),
  jours: motDe('L09', 'jours') + 4,
};
const jourDe = (img: number) => 1 + 4 * clamp01((img - C.monte) / (C.jours - C.monte));

/** Maquette de coupe très simple (S05) pour voir les étiquettes en situation : sol, conduite, remblai, deux immeubles. */
const CoupeTest: React.FC<{ f: number }> = ({ f }) => {
  const remblai = kf(f, [[C.nouvelle - 6, 0], [C.nouvelle + 10, 1, E.inOut]]);
  const levee = kf(f, [[C.remonter, 0], [C.remonter + 24, 1, E.inOut]]) * 150;
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 0, top: 930, width: W, height: 250, background: 'repeating-linear-gradient(180deg, #8A6A44 0 40px, #75583A 40px 80px)' }} />
      <div style={{ position: 'absolute', left: 0, top: 930 - 150 * remblai, width: W, height: 150 * remblai, background: '#A47E52', boxShadow: 'inset 0 6px 0 #6E8A3A' }} />
      <div style={{ position: 'absolute', left: 438, top: 810, width: 120, height: 120, borderRadius: '50%', background: '#A8452E', boxShadow: 'inset 0 0 0 14px #7A2E1E' }} />
      <div style={{ position: 'absolute', left: 30, top: 470 - levee, width: 300, height: 460, background: '#B5643E', boxShadow: 'inset 0 0 0 8px #6E3A22' }} />
      <div style={{ position: 'absolute', left: 700, top: 520 - levee, width: 300, height: 410, background: '#A9583A', boxShadow: 'inset 0 0 0 8px #6E3A22' }} />
    </AbsoluteFill>
  );
};

const Demo: React.FC<{ f: number; plan: ShotId }> = ({ f, plan }) => {
  if (plan === 'S01') return <TamponAnnee f={f} debut={C.t1861} x={760} y={820} />;
  if (plan === 'S04') return <TamponCholera f={f} debut={C.cholera} />;
  if (plan === 'S05')
    return (
      <>
        <CoupeTest f={f} />
        <EtiquetteCoupe f={f} texte={TEXTES.S05.egout} x={498} y={800} debut={C.egout} fin={C.nouvelle - 2} />
        <EtiquetteCoupe f={f} texte={TEXTES.S05.ancienne} x={250} y={935} debut={C.ancienne} couleur={COULEURS.blanc} />
        <EtiquetteCoupe f={f} texte={TEXTES.S05.nouvelle} x={760} y={780} debut={C.nouvelle} />
        <FlecheHaut f={f} x={498} y={610} debut={C.remonter - 4} poussees={[C.remonter, C.remonter + 20]} hauteur={260} />
      </>
    );
  if (plan === 'S07') return <CompteurVerins f={f} debut={C.dVerins} fin={C.fVerins} mentionDebut={C.mVerins} />;
  if (plan === 'S08') return <CompteurOuvriers f={f} debut={C.dOuv} fin={C.fOuv} mentionDebut={C.mOuv} />;
  if (plan === 'S09')
    return (
      <>
        <CompteurJours f={f} valeur={jourDe} debut={C.monte - 4} />
        <LigneMetres f={f} bas={{ x: 820, y: 1080 }} haut={{ x: 820, y: 720 }} debut={C.monte} fin={C.jours} />
      </>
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
  [0, motDe('L01', 'Chicago') + 4, motDe('L01', 'soulève') + 4, HOOK_DERNIERE_IMAGE - 3, SHOTS.S02.from + 30, motDe('L03', 'pas') + 6, C.cholera + 12, C.egout + 12, C.remonter + 8],
  [motDe('L06', 'habitants') + 4, C.mVerins - 6, C.fVerins + 8, C.fOuv + 8, C.monte + 22, C.jours + 6, motDe('L10', 'escalier') + 4, SHOTS.S10.to - 4, FIN_MARQUE.from + 12],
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
  [TEXTES.hook.join(' '), `${TEXTES.serie}  ${TEXTES.S01.annee}  ${TEXTES.S04.tampon}`, `6 000 ${TEXTES.S07.mention}  600 ${TEXTES.S08.mention}`, `${TEXTES.S05.egout}  ${TEXTES.S05.ancienne}  ${TEXTES.S05.nouvelle}`, `${TEXTES.S09.ligne}  ${TEXTES.S09.jour} 1 → 5`, 'ABCDEFGHIJKLM', 'NOPQRSTUVWXYZ', "0123456789 ÉÈÊÂÔ ' ? , : →", 'C O G Q D 0 E  CHICAGO CHOLÉRA'],
  groupes(SOUS_TITRES_A_LIRE.slice(0, 20), 2),
  groupes(SOUS_TITRES_A_LIRE.slice(20), 2),
];
const PlancheLisibilite: React.FC<{ page: number }> = ({ page }) => {
  const lignes = TEXTES_A_LIRE[page] ?? TEXTES_A_LIRE[0];
  const fonds = ['dore', 'studio', 'penombre'];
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

export const ChicagoTestHabillage: React.FC<{ planche?: number; auto?: number; cles?: number[] } & Reglages> = ({ planche, auto, cles, ...r }) => {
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
