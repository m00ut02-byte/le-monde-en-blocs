import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { DECOUPE_SUIVIE, FILIGRANE_DEBUT, HABILLAGE_FIN, HOOK_DERNIERE_IMAGE, HOOK_LARGEURS, Habillage, IMPACT_HOOK_DEFAUT, PAQUETS } from '../Habillage';
import { FIN_MARQUE, H, SHOTS, VOIX, W, motDe } from '../timing';
import type { ShotId } from '../timing';
import { FILIGRANE, FinDeVideo } from '../../marque';
import {
  BANDE_SOUS_TITRES,
  COULEURS,
  CX_UTILE,
  CompteurVitesse,
  ETIQUETTE_IMPACT,
  EtiquetteLieu,
  EtiquettePoids,
  EtiquetteRecord,
  EtiquetteTemperature,
  GrandInterrogation,
  Lettres,
  LigneKm,
  Pastille42,
  SAFE,
  TEXTES,
  clamp01,
  haloSombre,
  textePaquet,
  traitEncre,
  traitImage,
  traitPanneau,
} from '../habillage/index';

// Composition TunnelTestHabillage (durée de toute la vidéo) : l'habillage global (hook, pastille « ET SI… ? »,
// sous-titres, filigrane) sur un fond neutre animé aux teintes du décor attendu (prairie, espace, tunnel, centre blanc
// doré, île de nuit), + chaque calque de chapitre montré au moment prévu par le storyboard, calé sur la voix avec motDe.
// À partir de FIN_MARQUE.from : la vraie fin de marque. La voix est jouée dans le rendu vidéo.
// Réglages (--props) :
//   {"auto":0|1}        planche : 9 images clés calculées (image 0, un sous-titre par phrase, chaque calque) à 360 × 640 ;
//   {"cles":[0,45,…]}   planche : jusqu'à 9 images clés au choix ;
//   {"fond":"prairie"|"espace"|"tunnel"|"centre"|"ile"|"blanc"}  le MÊME fond sur toute la vidéo ;
//   {"zones":true}      zones couvertes par l'interface TikTok / Shorts + boîte réservée au filigrane ;
//   {"nu":true}         l'habillage global seul ; {"propre":true} sans les marques du test ;
//   {"planche":0|1|2}   planche de lisibilité : tous les textes et tous les signes, sur trois fonds.

const S = SHOTS;
const blocs = (a: string, b: string, t: number, dx: number, dy: number) => `repeating-conic-gradient(${a} 0% 25%, ${b} 0% 50%) ${dx}px ${dy}px / ${t}px ${t}px`;
/** Fonds neutres ANIMÉS (les blocs dérivent lentement : le calque est jugé sur une image qui bouge). */
const fondDe = (nom: string, f: number): React.CSSProperties => {
  const d = f * 1.5;
  switch (nom) {
    case 'prairie': // ciel bleu franc, herbe vive : le pire cas pour le jaune
      return { background: `${blocs('rgba(255,255,255,0.3)', 'rgba(255,255,255,0)', 400, d, 130)}, linear-gradient(180deg, #4E9BE3 0%, #A9D4F5 42%, #6FBF4A 52%, #4E9A36 100%)` };
    case 'espace':
      return { background: `${blocs('rgba(255,255,255,0.06)', 'rgba(255,255,255,0)', 300, d, 90)}, radial-gradient(circle at 46% 44%, #F2A04A 0%, #D9522B 18%, #7A2A22 30%, #141a3a 34%, #070a1c 100%)` };
    case 'tunnel': // strates de roche grise et brune
      return { background: `${blocs('rgba(0,0,0,0.12)', 'rgba(0,0,0,0)', 260, 60, d * 8)}, linear-gradient(90deg, #5B6068 0%, #8A8F98 18%, #2A2420 30%, #2A2420 70%, #8A6A4A 82%, #5E4630 100%)` };
    case 'centre': // blanc doré : le pire cas pour le blanc ET le jaune
      return { background: `${blocs('rgba(255,255,255,0.4)', 'rgba(255,255,255,0)', 380, d, 120)}, radial-gradient(circle at 46% 45%, #FFFFFF 0%, #FFF3B8 30%, #FFD45A 70%, #F5A62A 100%)` };
    case 'ile': // nuit claire et bleutée, sable clair
      return { background: `${blocs('rgba(200,220,255,0.1)', 'rgba(200,220,255,0)', 380, d, 120)}, linear-gradient(180deg, #14224E 0%, #2C4A8C 45%, #2A5E9A 55%, #C9C4A8 66%, #A9A68E 100%)` };
    case 'blanc':
      return { background: '#FFFDF6' };
    default:
      return {};
  }
};
/** Fond de chaque plan (celui du décor attendu). */
const FOND_DU_PLAN: Record<ShotId, string> = { S01: 'prairie', S02: 'espace', S03: 'espace', S04: 'espace', S05: 'prairie', S06: 'tunnel', S07: 'centre', S08: 'tunnel', S09: 'ile', S10: 'espace', S11: 'espace' };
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
/** S02 : le tunnel de la coupe, du haut en bas (la ligne de mesure le suit, un peu décalée). */
const TUNNEL_S02 = [
  { x: 560, y: 520 },
  { x: 560, y: 1120 },
];
/** S11 : le globe, Paris et Tokyo, les milieux des autres tunnels. */
const GLOBE = { x: 498, y: 800, r: 340 };
const LIEUX = { paris: { x: 300, y: 640 }, tokyo: { x: 730, y: 700 } };
const TUNNELS_42 = [
  { x: 515, y: 760 },
  { x: 330, y: 930 },
  { x: 660, y: 960 },
  { x: 500, y: 1090 },
];
/** Images où la vitesse de la démonstration atteint son maximum (S06) puis retombe à zéro (S08). */
const V_MAX = motDe('L06', 'mille') + 4;
const vitesseDemo = (f: number) => (f < S.S08.from ? TEXTES.S06.max * Math.pow(clamp01((f - S.S06.from - 6) / (V_MAX - S.S06.from - 6)), 1.6) : TEXTES.S06.max * Math.pow(1 - clamp01((f - S.S08.from) / (S.S08.to - 8 - S.S08.from)), 1.4));

const Demo: React.FC<{ f: number; plan: ShotId; decor?: boolean }> = ({ f, plan, decor = true }) => {
  if (plan === 'S01') return decor ? <Reserve x={150} y={760} w={700} h={400} nom="TROU + VOYAGEUR + MONDO" /> : null;
  if (plan === 'S02')
    // la ligne se déroule dès « creuser » et arrive sur « mille »
    return <LigneKm f={f} points={TUNNEL_S02} debut={motDe('L02', 'creuser')} fin={motDe('L02', 'mille') + 4} />;
  if (plan === 'S03')
    // « RECORD : 12 KM » jaillit du forage sur « 12 »
    return (
      <>
        {decor ? <Reserve x={120} y={700} w={760} h={440} nom="HAUT DE LA COUPE + FORAGE" clair /> : null}
        <EtiquetteRecord f={f} x={498} y={700} debut={motDe('L03', '12') - ETIQUETTE_IMPACT} />
      </>
    );
  if (plan === 'S04')
    // « ≈ 5 500 °C » jaillit de la graine sur « Soleil »
    return (
      <>
        {decor ? <Reserve x={300} y={720} w={400} h={400} nom="GRAINE + PETIT SOLEIL" rond clair /> : null}
        <EtiquetteTemperature f={f} x={498} y={690} debut={motDe('L04', 'surface') - ETIQUETTE_IMPACT} />
      </>
    );
  if (plan === 'S05')
    return (
      <>
        {decor ? <Reserve x={150} y={760} w={700} h={400} nom="LE VOYAGEUR PREND SON ÉLAN" /> : null}
        <GrandInterrogation f={f} x={760} y={560} debut={motDe('L05', 'imaginons')} fin={motDe('L05', 'Tu') - 6} />
      </>
    );
  if (plan === 'S06')
    // le compteur apparaît à l'entrée du plan, monte et CLAQUE sur « mille »
    return (
      <>
        {decor ? <Reserve x={330} y={640} w={340} h={500} nom="VOYAGEUR" clair /> : null}
        <CompteurVitesse f={f} valeur={vitesseDemo(f)} debut={S.S06.from + 4} claque={V_MAX} />
      </>
    );
  if (plan === 'S07')
    // « 0 KG » jaillit sur « pèses », s'efface avant « Mais tu fonces »
    return (
      <>
        {decor ? <Reserve x={330} y={700} w={340} h={440} nom="VOYAGEUR" /> : null}
        <EtiquettePoids f={f} x={CX_UTILE} y={600} debut={motDe('L07', 'pèses') - ETIQUETTE_IMPACT} fin={motDe('L07', 'Mais') - 4} />
      </>
    );
  if (plan === 'S08')
    // le compteur est déjà là (pas de `debut`) et redescend ; il sort avant la coupe
    return (
      <>
        {decor ? <Reserve x={330} y={640} w={340} h={500} nom="VOYAGEUR" clair /> : null}
        <CompteurVitesse f={f} valeur={vitesseDemo(f)} sortie={S.S08.to - 8} />
      </>
    );
  if (plan === 'S10') return decor ? <Reserve x={250} y={560} w={500} h={560} nom="CHRONOMÈTRE 42:00 (3D)" rond clair /> : null;
  if (plan === 'S11') {
    const a = motDe('L11', 'Paris') - ETIQUETTE_IMPACT;
    const b = motDe('L11', '42');
    return (
      <>
        {decor ? <Reserve x={GLOBE.x - GLOBE.r} y={GLOBE.y - GLOBE.r} w={2 * GLOBE.r} h={2 * GLOBE.r} nom="" rond clair /> : null}
        <EtiquetteLieu f={f} {...LIEUX.paris} texte={TEXTES.S11.paris} debut={a} fin={motDe('L11', 'aussi') - 4} />
        <EtiquetteLieu f={f} {...LIEUX.tokyo} texte={TEXTES.S11.tokyo} debut={a + 6} fin={motDe('L11', 'aussi') - 4} />
        {TUNNELS_42.map((p, i) => (
          <Pastille42 key={i} f={f} {...p} debut={i === 0 ? b : motDe('L11', 'aussi') + 2 + (i - 1) * 5} />
        ))}
      </>
    );
  }
  return decor ? <Reserve x={150} y={720} w={700} h={420} nom="ÎLE DE NUIT" clair /> : null; // S09 : aucun calque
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
          : `f ${f} · ${plan} · ${paquet ? `${paquet.ligne} [${Math.round(paquet.a)}-${Math.round(paquet.b)}] px ${paquet.px}` : '—'} · hook ≤ ${HOOK_DERNIERE_IMAGE} (${HOOK_LARGEURS.map(Math.round).join('/')}) · choc ${IMPACT_HOOK_DEFAUT} · filigrane ≥ ${FILIGRANE_DEBUT}${Object.values(DECOUPE_SUIVIE).every(Boolean) ? '' : ' · DÉCOUPE AUTO !'}`}
      </div>
    </AbsoluteFill>
  );
};

/** Images clés de la planche de synthèse : image 0, un sous-titre par phrase, chaque calque. */
const CLES_AUTO: number[][] = [
  [0, motDe('L01', 'travers') + 5, motDe('L02', 'mille') + 12, motDe('L03', '12') + 10, motDe('L03', 'égratignure') + 6, motDe('L04', 'Soleil') + 4, motDe('L05', 'imaginons') + 8, motDe('L05', 'sautes') + 4, motDe('L06', 'vingt') + 4],
  [V_MAX + 8, motDe('L07', 'rien') + 2, motDe('L07', 'fonces') + 4, motDe('L08', 'plus') + 4, motDe('L09', 'pile') + 6, motDe('L10', '42') + 8, motDe('L11', 'Paris') + 12, motDe('L11', 'aussi') + 22, FIN_MARQUE.from + 12],
];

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
    `${TEXTES.serie}  ${TEXTES.serieExact}  ${TEXTES.S02.ligne}`,
    `${TEXTES.S03.texte}  ${TEXTES.S04.texte}`,
    `${TEXTES.S06.affiche}  ${TEXTES.S07.surtitre} ${TEXTES.S07.texte}`,
    `${TEXTES.S11.paris} ${TEXTES.S11.tokyo}  ${TEXTES.S11.duree}  ${TEXTES.S10.chrono}`,
    'ABCDEFGHIJKLM',
    'NOPQRSTUVWXYZ',
    "0123456789 ≈ ° / … ÀÉÈÊÔ ' ? ! : , -",
    'C O G Q D 0  KG KM TOKYO RECORD',
  ],
  groupes(SOUS_TITRES_A_LIRE.slice(0, 17), 2),
  groupes(SOUS_TITRES_A_LIRE.slice(17), 2),
];
const PlancheLisibilite: React.FC<{ page: number }> = ({ page }) => {
  const lignes = TEXTES_A_LIRE[page] ?? TEXTES_A_LIRE[0];
  const fonds = ['prairie', 'centre', 'ile'];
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

export const TunnelTestHabillage: React.FC<{ planche?: number; auto?: number; cles?: number[] } & Reglages> = ({ planche, auto, cles, ...r }) => {
  const f = useCurrentFrame();
  if (planche !== undefined) return <PlancheLisibilite page={planche} />;
  if (auto !== undefined) return <Planche cles={CLES_AUTO[auto] ?? CLES_AUTO[0]} {...r} />;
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
