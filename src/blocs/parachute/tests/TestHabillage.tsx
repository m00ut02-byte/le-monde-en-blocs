import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { DECOUPE_SUIVIE, FILIGRANE_DEBUT, HABILLAGE_FIN, HOOK_DERNIERE_IMAGE, Habillage, IMPACT_HOOK_DEFAUT, PAQUETS } from '../Habillage';
import { FIN_MARQUE, H, SHOTS, VOIX, W, motDe } from '../timing';
import type { ShotId } from '../timing';
import { FILIGRANE, FinDeVideo } from '../../marque';
import { E, kf } from '../../../anim/motion';
import {
  BANDE_SOUS_TITRES,
  COULEURS,
  CX_UTILE,
  CompteurCastors,
  CompteurEssais,
  ETIQUETTE_IMPACT,
  EtiquetteSurtitre,
  FLECHE_TOUCHE,
  Fleches,
  Lettres,
  SAFE,
  TAMPON_CLAQUE,
  TEXTES,
  TamponAnnee,
  TamponSurplus,
  afficheMot,
  haloSombre,
  traitEncre,
  traitImage,
  traitPanneau,
} from '../habillage/index';

// Composition ParachuteTestHabillage (durée de toute la vidéo) : l'habillage global (hook, pastille « ANIMAUX »,
// sous-titres, filigrane) sur un fond neutre animé (des blocs qui dérivent : ciel, prairie, bois sombre, studio clair),
// + chaque calque de chapitre montré au moment prévu par le storyboard, calé sur la voix avec motDe.
// À partir de FIN_MARQUE.from : la vraie fin de marque, pour vérifier que l'habillage ne dessine plus rien.
// La voix est jouée dans le rendu vidéo (contrôle de la synchro à l'oreille).
// Réglages (--props) :
//   {"cles":[0,45,…]}   planche : jusqu'à 9 images clés à 360 × 640 (la taille d'un téléphone) dans une seule image ;
//   {"fond":"ciel"|"prairie"|"bois"|"studio"|"blanc"|"transparent"}  le MÊME fond sur toute la vidéo ;
//   {"zones":true}      zones couvertes par l'interface TikTok / Shorts + boîte réservée au filigrane ;
//   {"nu":true}         l'habillage global seul (sans les calques de chapitre) ;
//   {"propre":true}     sans les marques du test (bande, pied de page, zones réservées) ;
//   {"planche":0|1|2}   planche de lisibilité : tous les textes et tous les signes, sur trois fonds.

const S = SHOTS;
const blocs = (a: string, b: string, t: number, dx: number, dy: number) => `repeating-conic-gradient(${a} 0% 25%, ${b} 0% 50%) ${dx}px ${dy}px / ${t}px ${t}px`;
/** Fonds neutres ANIMÉS (les blocs dérivent lentement : le calque est jugé sur une image qui bouge). */
const fondDe = (nom: string, f: number): React.CSSProperties => {
  const d = f * 1.5;
  switch (nom) {
    case 'ciel': // plein ciel d'été, nuages clairs qui dérivent : le pire cas pour le blanc
      return { background: `${blocs('rgba(255,255,255,0.75)', 'rgba(255,255,255,0)', 420, d, 140)}, linear-gradient(180deg, #4E9BE3 0%, #9CCBF0 60%, #DDEEF7 100%)` };
    case 'prairie': // vallée à l'heure dorée
      return { background: `${blocs('#8DBB4A', '#7FAE3F', 120, -d, 0)}` };
    case 'bois': // hangar, intérieur sombre
      return { background: `${blocs('#4A3524', '#3E2C1D', 120, d * 0.5, d * 0.3)}` };
    case 'studio': // plan technique, fond clair
      return { background: `${blocs('#EEF1F2', '#E2E7E9', 160, -d * 0.6, 0)}` };
    case 'blanc':
      return { background: '#FFFDF6' };
    default:
      return {};
  }
};
/** Fond de chaque plan (celui du décor attendu). */
const FOND_DU_PLAN: Record<ShotId, string> = { S01: 'ciel', S02: 'prairie', S03: 'ciel', S04: 'studio', S05: 'prairie', S06: 'bois', S07: 'studio', S08: 'prairie', S09: 'prairie', S10: 'prairie', S11: 'ciel' };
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
const Reserve: React.FC<{ x: number; y: number; w: number; h: number; nom: string; clair?: boolean }> = ({ x, y, w, h, nom, clair }) => (
  <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, border: `3px dashed ${clair ? 'rgba(255,240,210,0.55)' : 'rgba(20,20,60,0.45)'}`, color: clair ? 'rgba(255,240,210,0.75)' : 'rgba(20,20,60,0.6)', fontFamily: 'monospace', fontSize: 24, padding: 6, boxSizing: 'border-box' }}>{nom}</div>
);

// ——— repères des plans (ce qu'un chapitre obtiendrait avec project(cam, p, W, H)) ———
/** S04 : le panneau de fin de route glisse dans l'image (la caméra suit le pointillé). */
const panneauS04 = (f: number) => ({ x: kf(f, [[S.S04.from, 700], [S.S04.to, 420, E.inOut]]), y: kf(f, [[S.S04.from, 900], [S.S04.to, 840, E.inOut]]) });
/** S07 : la caisse posée sur la table, ses deux charnières. */
const CAISSE_S07 = { x: 330, y: 760, w: 340, h: 250 };
const CHARNIERES_S07 = [
  { x: CAISSE_S07.x + 40, y: CAISSE_S07.y + CAISSE_S07.h },
  { x: CAISSE_S07.x + CAISSE_S07.w - 40, y: CAISSE_S07.y + CAISSE_S07.h },
];
/** S08 : les trois largages, et la tête de Geronimo (il tombe, rebondit : l'étiquette le suit). */
const ESSAIS_S08 = [motDe('L08', 'largué'), motDe('L08', 'encore'), motDe('L08', 'encore', 1)];
const teteS08 = (f: number) => {
  let y = 900;
  for (const t of ESSAIS_S08) if (f >= t) y = 900 - 260 * Math.max(0, 1 - (f - t) / 9) + 18 * Math.exp(-(f - t - 9) / 6) * Math.sin((f - t - 9) / 2.2) * (f >= t + 9 ? 1 : 0);
  return { x: 430 + 6 * Math.sin(f / 9), y };
};

const Demo: React.FC<{ f: number; plan: ShotId; decor?: boolean }> = ({ f, plan, decor = true }) => {
  if (plan === 'S01')
    // tampon « 1948 » qui claque SUR le mot, parti quand la voix dit « des castors »
    return (
      <>
        {decor ? <Reserve x={70} y={760} w={210} h={230} nom="MONDO" /> : null}
        {decor ? <Reserve x={330} y={700} w={380} h={440} nom="CASTOR + CAISSE (35 %)" /> : null}
        <TamponAnnee f={f} debut={Math.max(0, motDe('L01', '1948') - TAMPON_CLAQUE)} fin={motDe('L01', 'des') - 8} />
      </>
    );
  if (plan === 'S02')
    // compteur de castors dès la coupe, ding sur « seize » (11 images après le début de « 76 » = « soixante-seize »)
    return <CompteurCastors f={f} debut={S.S02.from + 2} fin={motDe('L02', '76') + 11} />;
  if (plan === 'S03')
    return (
      <>
        {decor ? <Reserve x={620} y={520} w={300} h={300} nom="MONDO (« Pourquoi ? »)" /> : null}
        <EtiquetteSurtitre f={f} x={CX_UTILE - 120} y={470} lignes={TEXTES.S03.texte} debut={motDe('L03', 'Près') - ETIQUETTE_IMPACT} fin={S.S03.to - 8} poussiere={false} />
      </>
    );
  if (plan === 'S04') {
    // étiquette à pointe qui suit le panneau de fin de route
    const p = panneauS04(f);
    return (
      <>
        {decor ? <div style={{ position: 'absolute', left: p.x - 16, top: p.y, width: 32, height: 90, background: '#7A4E24', outline: '4px solid #1A120C' }} /> : null}
        <EtiquetteSurtitre f={f} x={p.x} y={p.y - 6} lignes={TEXTES.S04.texte} debut={motDe('L04', 'aucune') - ETIQUETTE_IMPACT} pointe />
      </>
    );
  }
  if (plan === 'S06')
    // pochoir « SURPLUS · 1945 » plaqué sur le tas dès l'ouverture du plan
    return (
      <>
        {decor ? <Reserve x={170} y={560} w={660} h={520} nom="TAS DE PARACHUTES" clair /> : null}
        <TamponSurplus f={f} debut={S.S06.from + 5} x={CX_UTILE} y={800} />
      </>
    );
  if (plan === 'S07') {
    // étiquette sur « s'ouvre », deux flèches sur les charnières sur « seule » (décalées de 4 images)
    return (
      <>
        {decor ? <div style={{ position: 'absolute', left: CAISSE_S07.x, top: CAISSE_S07.y, width: CAISSE_S07.w, height: CAISSE_S07.h, background: '#D9B37A', outline: '6px solid #1A120C' }} /> : null}
        <EtiquetteSurtitre f={f} x={CX_UTILE} y={560} lignes={TEXTES.S07.lignes} debut={motDe('L07', "s'ouvre") - ETIQUETTE_IMPACT} poussiere={false} />
        <Fleches
          f={f}
          debut={motDe('L07', 'seule') - FLECHE_TOUCHE}
          fleches={[
            { de: { x: CHARNIERES_S07[0].x - 150, y: CHARNIERES_S07[0].y + 130 }, vers: CHARNIERES_S07[0] },
            { de: { x: CHARNIERES_S07[1].x + 150, y: CHARNIERES_S07[1].y + 130 }, vers: CHARNIERES_S07[1] },
          ]}
        />
      </>
    );
  }
  if (plan === 'S08') {
    // « GERONIMO » accrochée à lui (pop, pointe, elle le suit), compteur d'essais qui claque à chaque largage
    const t = teteS08(f);
    return (
      <>
        {decor ? <Reserve x={640} y={230} w={280} h={280} nom="MONDO" /> : null}
        {decor ? <div style={{ position: 'absolute', left: t.x - 70, top: t.y, width: 140, height: 150, background: '#9A9186', outline: '6px solid #1A120C' }} /> : null}
        <EtiquetteSurtitre f={f} x={t.x} y={t.y - 14} lignes={TEXTES.S08.nom} px={6} entree="pop" pointe debut={motDe('L08', 'Geronimo') - ETIQUETTE_IMPACT} />
        <CompteurEssais f={f} essais={ESSAIS_S08} />
      </>
    );
  }
  if (plan === 'S10')
    // « ARRIVÉS VIVANTS / 75 SUR 76 » sur « seul » (le chiffre complète la voix, il a le temps d'être lu)
    return <EtiquetteSurtitre f={f} x={CX_UTILE} y={640} lignes={TEXTES.S10.texte} surtitre={TEXTES.S10.surtitre} px={11} debut={motDe('L10', 'seul') - ETIQUETTE_IMPACT} poussiere={false} />;
  // S05, S09, S11 : aucun calque d'information (le gag, le moment tendre, la chute)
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
const SOUS_TITRES_A_LIRE = PAQUETS.map((p) => p.rangs.map((r) => r.map((m, i) => afficheMot(m.mot, i === r.length - 1)).join(' ')).join(' '));
const groupes = (t: string[], n: number) => Array.from({ length: Math.ceil(t.length / n) }, (_, i) => t.slice(i * n, i * n + n).join('  '));
const TEXTES_A_LIRE: string[][] = [
  [TEXTES.hook.join(' '), TEXTES.serie, TEXTES.S03.texte, TEXTES.S04.texte, TEXTES.S06.texte, TEXTES.S07.lignes.join(' '), `${TEXTES.S08.essai} 1 2 3`, TEXTES.S08.nom, `${TEXTES.S10.surtitre} ${TEXTES.S10.texte}`, 'ABCDEFGHIJKLM', 'NOPQRSTUVWXYZ', "0123456789 ÀÂÉÈÊÔÙÛ N° Mc ' ? : · ,"],
  groupes(SOUS_TITRES_A_LIRE.slice(0, 18), 2).concat(['', '', '']).slice(0, 10),
  groupes(SOUS_TITRES_A_LIRE.slice(18), 2).concat(['', '', '', '', '']).slice(0, 10),
];
const PlancheLisibilite: React.FC<{ page: number }> = ({ page }) => {
  const lignes = TEXTES_A_LIRE[page] ?? TEXTES_A_LIRE[0];
  const fonds = ['ciel', 'prairie', 'bois'];
  return (
    <AbsoluteFill>
      {lignes.map((t, i) => {
        const h = H / lignes.length;
        const px = Math.min(7, Math.floor((1000 / Math.max(1, t.length * 6.6)) * 2) / 2);
        return (
          <div key={i} style={{ position: 'absolute', left: 0, top: i * h, width: W, height: h, ...fondDe(fonds[i % 3], 40 * i), display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 22, paddingLeft: 30, boxSizing: 'border-box' }}>
            {/* en haut : style sous-titre (contour + extrusion + halo) ; en bas : style panneau et style bandeau */}
            <div style={{ filter: haloSombre(px) }}>
              <Lettres texte={t} {...traitImage(px, i % 2 ? COULEURS.jaune : COULEURS.blanc)} />
            </div>
            <div style={{ display: 'flex', gap: 24, alignItems: 'center' }}>
              <div style={{ background: COULEURS.panneau, padding: '16px 14px 10px' }}>
                <Lettres texte={t} {...traitPanneau(Math.min(4.5, px * 0.6), COULEURS.jaune)} />
              </div>
              <div style={{ background: '#FFF1C9', padding: '16px 12px 10px' }}>
                <Lettres texte={t} {...traitEncre(Math.min(4, px * 0.55))} />
              </div>
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

export const ParachuteTestHabillage: React.FC<{ planche?: number; cles?: number[] } & Reglages> = ({ planche, cles, ...r }) => {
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
