import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { DECOUPE_SUIVIE, FILIGRANE_DEBUT, HABILLAGE_FIN, HOOK_DERNIERE_IMAGE, Habillage, IMPACT_HOOK_DEFAUT, PAQUETS } from '../Habillage';
import { FIN_MARQUE, H, SHOTS, VOIX, W, motDe } from '../timing';
import type { ShotId } from '../timing';
import { FILIGRANE, FinDeVideo } from '../../marque';
import {
  BANDE_SOUS_TITRES,
  COULEURS,
  CX_UTILE,
  CompteurBlocs,
  CompteurDollars,
  ETIQUETTE_IMPACT,
  EtiquetteGoutte,
  EtiquetteLieu,
  EtiquetteTrajet,
  GrandInterrogation,
  Lettres,
  LigneMetres,
  SAFE,
  TAMPON_CLAQUE,
  TEXTES,
  TamponAnnee,
  haloSombre,
  textePaquet,
  traitEncre,
  traitImage,
  traitPanneau,
} from '../habillage/index';

// Composition PontTestHabillage (durée de toute la vidéo) : l'habillage global (hook, pastille « CHANTIERS »,
// sous-titres, filigrane) sur un fond neutre animé aux teintes du décor attendu (Londres dans la brume, océan,
// Arizona, couchant), + chaque calque de chapitre montré au moment prévu par le storyboard, calé sur la voix avec
// motDe. À partir de FIN_MARQUE.from : la vraie fin de marque. La voix est jouée dans le rendu vidéo.
// Réglages (--props) :
//   {"cles":[0,45,…]}   planche : jusqu'à 9 images clés à 360 × 640 (la taille d'un téléphone) dans une seule image ;
//   {"fond":"londres"|"ocean"|"arizona"|"couchant"|"blanc"|"transparent"}  le MÊME fond sur toute la vidéo ;
//   {"zones":true}      zones couvertes par l'interface TikTok / Shorts + boîte réservée au filigrane ;
//   {"nu":true}         l'habillage global seul (sans les calques de chapitre) ;
//   {"propre":true}     sans les marques du test (bande, pied de page, places réservées) ;
//   {"planche":0|1|2}   planche de lisibilité : tous les textes et tous les signes, sur trois fonds.

const S = SHOTS;
const blocs = (a: string, b: string, t: number, dx: number, dy: number) => `repeating-conic-gradient(${a} 0% 25%, ${b} 0% 50%) ${dx}px ${dy}px / ${t}px ${t}px`;
/** Fonds neutres ANIMÉS (les blocs dérivent lentement : le calque est jugé sur une image qui bouge). */
const fondDe = (nom: string, f: number): React.CSSProperties => {
  const d = f * 1.5;
  switch (nom) {
    case 'londres': // brume gris-bleu, soleil pâle : le pire cas pour le blanc
      return { background: `${blocs('rgba(255,255,255,0.35)', 'rgba(255,255,255,0)', 400, d, 130)}, linear-gradient(180deg, #B9C6D0 0%, #D3D8D8 42%, #8799A6 60%, #5F7483 100%)` };
    case 'ocean':
      return { background: `${blocs('rgba(255,255,255,0.3)', 'rgba(255,255,255,0)', 420, d, 140)}, linear-gradient(180deg, #6FB2E8 0%, #BFE0F5 45%, #2F6FA8 55%, #1D4E82 100%)` };
    case 'arizona': // ciel bleu franc, roche rouge, sable clair : le pire cas pour le jaune
      return { background: `${blocs('rgba(255,236,190,0.35)', 'rgba(255,236,190,0)', 380, d, 120)}, linear-gradient(180deg, #4E9BE3 0%, #9CCBF0 40%, #C8603A 52%, #D98C55 70%, #E8B77A 100%)` };
    case 'couchant': // carte postale : ciel doré, eau turquoise
      return { background: `${blocs('rgba(255,240,180,0.4)', 'rgba(255,240,180,0)', 380, d, 120)}, linear-gradient(180deg, #F29A4A 0%, #F8CF8E 40%, #B5532F 52%, #35B3AE 62%, #2A8F98 100%)` };
    case 'blanc':
      return { background: '#FFFDF6' };
    default:
      return {};
  }
};
/** Fond de chaque plan (celui du décor attendu). */
const FOND_DU_PLAN: Record<ShotId, string> = { S01: 'londres', S02: 'londres', S03: 'londres', S04: 'londres', S05: 'londres', S06: 'ocean', S07: 'arizona', S08: 'arizona', S09: 'arizona', S10: 'couchant', S11: 'arizona' };
const planDe = (f: number): ShotId => (Object.values(SHOTS).find((s) => f >= s.from && f < s.to) ?? SHOTS.S11).id;

/** Zones couvertes par l'interface de TikTok / Shorts (rouge) et boîte réservée au filigrane (bleu). */
const Zones: React.FC = () => (
  <>
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: SAFE.bas, background: 'rgba(255,0,60,0.22)' }} />
    <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: SAFE.droite, background: 'rgba(255,0,60,0.22)' }} />
    <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: SAFE.haut, background: 'rgba(255,0,60,0.22)' }} />
    <div style={{ position: 'absolute', left: FILIGRANE.zone.x0, top: FILIGRANE.zone.y0, width: FILIGRANE.zone.x1 - FILIGRANE.zone.x0, height: FILIGRANE.zone.y1 - FILIGRANE.zone.y0, outline: '2px solid rgba(60,160,255,0.9)' }} />
  </>
);
/** Place d'un élément 3D du plan (test seulement). */
const Reserve: React.FC<{ x: number; y: number; w: number; h: number; nom: string; clair?: boolean; rond?: boolean }> = ({ x, y, w, h, nom, clair, rond }) => (
  <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: rond ? '50%' : 0, border: `3px dashed ${clair ? 'rgba(255,240,210,0.6)' : 'rgba(20,20,60,0.45)'}`, color: clair ? 'rgba(255,240,210,0.8)' : 'rgba(20,20,60,0.6)', fontFamily: 'monospace', fontSize: 24, padding: 6, boxSizing: 'border-box', display: 'flex', alignItems: rond ? 'center' : undefined, justifyContent: rond ? 'center' : undefined }}>{nom}</div>
);

// ——— repères des plans (ce qu'un chapitre obtiendrait avec project(cam, p, W, H)) ———
/** S04 : les deux bouts du pont vu en grand recul, de trois quarts (la ligne suit le parapet). */
const PONT_S04 = [
  { x: 110, y: 1010 },
  { x: 880, y: 800 },
];
/** S06 : le globe (vignette du milieu) et ses trois lieux. */
const GLOBE = { x: 498, y: 800, r: 300 };
const LIEUX = { londres: { x: 640, y: 660 }, panama: { x: 470, y: 880 }, californie: { x: 320, y: 730 } };

const Demo: React.FC<{ f: number; plan: ShotId; decor?: boolean }> = ({ f, plan, decor = true }) => {
  if (plan === 'S01')
    // tampon « 1968 » qui claque sur le mot (le hook occupe le haut ; Mondo à gauche, l'Américain et sa pancarte au centre)
    return (
      <>
        {decor ? <Reserve x={60} y={820} w={200} h={220} nom="MONDO" /> : null}
        {decor ? <Reserve x={290} y={760} w={400} h={400} nom="AMÉRICAIN + PANCARTE" /> : null}
        <TamponAnnee f={f} debut={Math.max(0, motDe('L01', '1968') - TAMPON_CLAQUE)} fin={S.S01.to - 10} />
      </>
    );
  if (plan === 'S03')
    // le compteur apparaît sur « deux » et claque sur « dollars » (ding de caisse)
    return (
      <>
        {decor ? <Reserve x={170} y={700} w={660} h={440} nom="POIGNÉE DE MAIN + VALISE" /> : null}
        <CompteurDollars f={f} debut={motDe('L03', 'deux') - 2} fin={motDe('L03', 'dollars') + 3} />
      </>
    );
  if (plan === 'S04')
    // la ligne se déroule d'une rive à l'autre à partir de « pont » et arrive sur « 300 » ; le « ? » claque sur « mètres »
    return (
      <>
        {decor ? <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}><polyline points={PONT_S04.map((p) => `${p.x},${p.y + 70}`).join(' ')} fill="none" stroke="#8E97A6" strokeWidth={90} /></svg> : null}
        <LigneMetres f={f} points={PONT_S04} debut={motDe('L04', 'pont')} fin={motDe('L04', '300') + 4} etiquette={{ x: 440, y: 800 }} />
        <GrandInterrogation f={f} x={770} y={520} debut={motDe('L04', 'mètres')} />
      </>
    );
  if (plan === 'S05')
    // le compteur apparaît sur « dix », claque sur « mille » ; « BLOCS » se plaque sur « blocs »
    return (
      <>
        {decor ? <Reserve x={150} y={720} w={700} h={420} nom="LE PONT SE DÉMONTE" /> : null}
        <CompteurBlocs f={f} debut={motDe('L05', 'dix') - 2} fin={motDe('L05', 'mille') + 4} mentionDebut={motDe('L05', 'blocs')} />
      </>
    );
  if (plan === 'S06') {
    // vignette du globe (pendant « le canal de Panama ») : une étiquette à pointe par étape du trajet
    const a = motDe('L06', 'le') - 2;
    const b = motDe('L06', 'puis') - 3;
    if (f < a - 2 || f >= b + 8) return decor ? <Reserve x={150} y={720} w={700} h={420} nom={f < a ? 'CARGO' : 'CAMIONS'} clair /> : null;
    return (
      <>
        {decor ? <Reserve x={GLOBE.x - GLOBE.r} y={GLOBE.y - GLOBE.r} w={2 * GLOBE.r} h={2 * GLOBE.r} nom="GLOBE + TRAJET" rond clair /> : null}
        <EtiquetteLieu f={f} {...LIEUX.londres} texte={TEXTES.S06.londres} debut={a} fin={b} />
        <EtiquetteLieu f={f} {...LIEUX.panama} texte={TEXTES.S06.panama} debut={motDe('L06', 'Panama') - ETIQUETTE_IMPACT} fin={b} />
        <EtiquetteLieu f={f} {...LIEUX.californie} texte={TEXTES.S06.californie} debut={motDe('L06', 'Panama') + 7} fin={b} />
      </>
    );
  }
  if (plan === 'S08')
    // « 0 GOUTTE » tombe sur « goutte »
    return (
      <>
        {decor ? <Reserve x={90} y={760} w={800} h={360} nom="LE PONT SUR LE SABLE SEC" clair /> : null}
        {decor ? <Reserve x={700} y={330} w={220} h={220} nom="MONDO" clair /> : null}
        <EtiquetteGoutte f={f} x={CX_UTILE - 120} y={700} debut={motDe('L08', 'goutte') - ETIQUETTE_IMPACT} />
      </>
    );
  if (plan === 'S10')
    // tampon « 1971 » sur « tard », « LONDRES » sur « Londres », « → ARIZONA » sur « d'Arizona »
    return (
      <>
        {decor ? <Reserve x={90} y={800} w={800} h={340} nom="CARTE POSTALE : LE PONT SUR LE LAC" /> : null}
        <TamponAnnee f={f} texte={TEXTES.S10.annee} x={748} y={360} debut={motDe('L10', 'tard') - TAMPON_CLAQUE} />
        <EtiquetteTrajet f={f} x={CX_UTILE} y={720} debut={motDe('L10', 'Londres') - ETIQUETTE_IMPACT} suite={motDe('L10', 'Arizona')} />
      </>
    );
  // S02, S07, S09, S11 : aucun calque d'information (les pancartes, la règle, les numéros sont des objets 3D)
  return null;
};

type Reglages = { fond?: string; zones?: boolean; nu?: boolean; propre?: boolean };

/** Une image de la vidéo de test (fonction pure de f). */
const Scene: React.FC<{ f: number } & Reglages> = ({ f, fond, zones, nu, propre }) => {
  const plan = planDe(f);
  const enFin = f >= FIN_MARQUE.from;
  const paquet = PAQUETS.find((p) => f >= p.a && f < p.b);
  return (
    <AbsoluteFill style={fondDe(fond ?? FOND_DU_PLAN[plan], f)}>
      {enFin ? <FinDeVideo f={f - FIN_MARQUE.from} /> : null}
      {!enFin && !propre ? <div style={{ position: 'absolute', left: 0, width: W, top: BANDE_SOUS_TITRES.haut, height: BANDE_SOUS_TITRES.bas - BANDE_SOUS_TITRES.haut, border: '2px dashed rgba(40,40,80,0.25)', boxSizing: 'border-box' }} /> : null}
      {!nu && !enFin ? <Demo f={f} plan={plan} decor={!propre} /> : null}
      <Habillage f={f} />
      {zones ? <Zones /> : null}
      <div style={{ position: 'absolute', left: 16, bottom: 12, fontFamily: 'monospace', fontSize: 26, color: 'rgba(255,255,255,0.85)', textShadow: '0 0 4px #000, 0 0 4px #000', display: propre ? 'none' : undefined }}>
        {enFin
          ? `f ${f} · FIN DE MARQUE (${f - FIN_MARQUE.from}) · habillage coupé à ${HABILLAGE_FIN}`
          : `f ${f} · ${plan} · ${paquet ? `${paquet.ligne} [${Math.round(paquet.a)}-${Math.round(paquet.b)}] px ${paquet.px}` : '—'} · hook ≤ ${HOOK_DERNIERE_IMAGE} · choc ${IMPACT_HOOK_DEFAUT} · filigrane ≥ ${FILIGRANE_DEBUT}${Object.values(DECOUPE_SUIVIE).every(Boolean) ? '' : ' · DÉCOUPE AUTO !'}`}
      </div>
    </AbsoluteFill>
  );
};

/** Planche : jusqu'à 9 images clés, chacune à 360 × 640 (taille téléphone). */
const Planche: React.FC<{ cles: number[] } & Reglages> = ({ cles, ...r }) => (
  <AbsoluteFill style={{ background: '#101014' }}>
    {cles.slice(0, 9).map((f, i) => (
      <div key={i} style={{ position: 'absolute', left: (i % 3) * 360, top: Math.floor(i / 3) * 640, width: 360, height: 640, overflow: 'hidden' }}>
        <div style={{ width: W, height: H, transform: 'scale(0.33333)', transformOrigin: '0 0', position: 'relative' }}>
          <Scene f={f} {...r} />
        </div>
        <div style={{ position: 'absolute', right: 0, bottom: 0, background: 'rgba(0,0,0,0.7)', color: '#fff', fontFamily: 'monospace', fontSize: 13, padding: '1px 5px' }}>
          {f} · {planDe(f)}
        </div>
      </div>
    ))}
  </AbsoluteFill>
);

// ——— planche de lisibilité : tous les textes de la vidéo (calques, puis sous-titres), tous les signes ———
const SOUS_TITRES_A_LIRE = PAQUETS.map((p) => textePaquet(p).map((r) => r.join(' ')).join(' '));
const groupes = (t: string[], n: number) => Array.from({ length: Math.ceil(t.length / n) }, (_, i) => t.slice(i * n, i * n + n).join('  '));
const TEXTES_A_LIRE: string[][] = [
  [
    TEXTES.hook.join(' '),
    `${TEXTES.serie}  ${TEXTES.S01.annee}  ${TEXTES.S10.annee}`,
    `${TEXTES.S03.affiche}  ${TEXTES.S04.ligne} ?`,
    `${TEXTES.S05.affiche}  ${TEXTES.S08.texte}`,
    `${TEXTES.S06.londres} ${TEXTES.S06.panama} ${TEXTES.S06.californie}`,
    TEXTES.S10.texte,
    `${TEXTES.S01.pancarte}  ${TEXTES.S02.pancarte}  ABCDEFGHIJ`,
    'KLMNOPQRSTUVWXYZ',
    "0123456789 $ → ÀÇÉÈ ' ? : ,",
    'C O G Q D 0  GOUTTE BLOCS LONDRES',
  ],
  groupes(SOUS_TITRES_A_LIRE.slice(0, 16), 2),
  groupes(SOUS_TITRES_A_LIRE.slice(16), 2),
];
const PlancheLisibilite: React.FC<{ page: number }> = ({ page }) => {
  const lignes = TEXTES_A_LIRE[page] ?? TEXTES_A_LIRE[0];
  const fonds = ['londres', 'arizona', 'couchant'];
  return (
    <AbsoluteFill>
      {lignes.map((t, i) => {
        const h = H / lignes.length;
        const px = Math.min(7, Math.floor((1000 / Math.max(1, t.length * 6.6)) * 2) / 2);
        return (
          <div key={i} style={{ position: 'absolute', left: 0, top: i * h, width: W, height: h, ...fondDe(fonds[i % 3], 40 * i), display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 26, paddingLeft: 30, boxSizing: 'border-box' }}>
            {/* en haut : style sous-titre (contour + extrusion + halo) ; en bas : style panneau et style bandeau */}
            <div style={{ filter: haloSombre(px) }}>
              <Lettres texte={t} {...traitImage(px, i % 2 ? COULEURS.jaune : COULEURS.blanc)} />
            </div>
            <div style={{ display: 'flex', gap: 24, alignItems: 'center' }}>
              <div style={{ background: COULEURS.panneau, padding: '16px 14px 14px' }}>
                <Lettres texte={t} {...traitPanneau(Math.min(4.5, px * 0.6), COULEURS.jaune)} />
              </div>
              <div style={{ background: '#FFF1C9', padding: '16px 12px 14px' }}>
                <Lettres texte={t} {...traitEncre(Math.min(4, px * 0.55))} />
              </div>
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

export const PontTestHabillage: React.FC<{ planche?: number; cles?: number[] } & Reglages> = ({ planche, cles, ...r }) => {
  const f = useCurrentFrame();
  if (planche !== undefined) return <PlancheLisibilite page={planche} />;
  if (cles && cles.length) return <Planche cles={cles} {...r} />;
  return (
    <AbsoluteFill>
      <Scene f={f} {...r} />
      {/* la voix, phrase par phrase, exactement là où timing.ts la pose (contrôle de la synchro à l'oreille) */}
      {VOIX.map((l) => (
        <Sequence key={l.id} from={l.from} layout="none">
          <Audio src={staticFile(l.fichier)} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
