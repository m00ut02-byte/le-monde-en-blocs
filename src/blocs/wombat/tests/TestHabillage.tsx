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
  CompteurCubes,
  ETIQUETTE_IMPACT,
  EtiquetteFleche,
  EtiquetteSurtitre,
  GrandInterrogation,
  Lettres,
  LigneMetres,
  RegleCm,
  SAFE,
  SeparateurMoities,
  TAMPON_CLAQUE,
  TEXTES,
  TamponRate,
  haloSombre,
  textePaquet,
  traitEncre,
  traitImage,
  traitPanneau,
} from '../habillage/index';

// Composition WombatTestHabillage (durée de toute la vidéo) : l'habillage global (hook, pastille « ANIMAUX »,
// sous-titres, filigrane) sur un fond neutre animé (des blocs qui dérivent, aux teintes du décor attendu : crépuscule,
// nuit de lune, studio, aube), + chaque calque de chapitre montré au moment prévu par le storyboard, calé sur la voix
// avec motDe. À partir de FIN_MARQUE.from : la vraie fin de marque (l'habillage ne dessine plus rien).
// La voix est jouée dans le rendu vidéo (contrôle de la synchro à l'oreille).
// Réglages (--props) :
//   {"cles":[0,45,…]}   planche : jusqu'à 9 images clés à 360 × 640 (la taille d'un téléphone) dans une seule image ;
//   {"fond":"crepuscule"|"nuit"|"studio"|"aube"|"ciel"|"blanc"|"transparent"}  le MÊME fond sur toute la vidéo ;
//   {"zones":true}      zones couvertes par l'interface TikTok / Shorts + boîte réservée au filigrane ;
//   {"nu":true}         l'habillage global seul (sans les calques de chapitre) ;
//   {"propre":true}     sans les marques du test (bande, pied de page, places réservées) ;
//   {"vertical":true}   S02 : la règle « 2 CM » posée à droite du cube (arête verticale) ;
//   {"planche":0|1|2}   planche de lisibilité : tous les textes et tous les signes, sur trois fonds.

const S = SHOTS;
const blocs = (a: string, b: string, t: number, dx: number, dy: number) => `repeating-conic-gradient(${a} 0% 25%, ${b} 0% 50%) ${dx}px ${dy}px / ${t}px ${t}px`;
/** Fonds neutres ANIMÉS (les blocs dérivent lentement : le calque est jugé sur une image qui bouge). */
const fondDe = (nom: string, f: number): React.CSSProperties => {
  const d = f * 1.5;
  switch (nom) {
    case 'crepuscule': // bush au soleil bas : ciel doré, herbe blonde (clair et chaud : le pire cas pour le jaune)
      return { background: `${blocs('rgba(255,236,170,0.5)', 'rgba(255,236,170,0)', 380, d, 120)}, linear-gradient(180deg, #F2B45E 0%, #F6D08A 38%, #D8B66A 62%, #B8924A 100%)` };
    case 'nuit': // nuit de lune claire et bleutée
      return { background: `${blocs('#3B5C8E', '#33527F', 140, -d * 0.6, d * 0.2)}` };
    case 'studio': // plans d'explication, fond clair
      return { background: `${blocs('#EEF1F2', '#E2E7E9', 160, -d * 0.6, 0)}` };
    case 'aube': // rose et bleu pâle
      return { background: `${blocs('rgba(255,255,255,0.55)', 'rgba(255,255,255,0)', 420, d, 160)}, linear-gradient(180deg, #9EC3E6 0%, #F6CDBE 55%, #CDB98A 100%)` };
    case 'ciel': // plein ciel d'été, nuages clairs : le pire cas pour le blanc
      return { background: `${blocs('rgba(255,255,255,0.75)', 'rgba(255,255,255,0)', 420, d, 140)}, linear-gradient(180deg, #4E9BE3 0%, #9CCBF0 60%, #DDEEF7 100%)` };
    case 'blanc':
      return { background: '#FFFDF6' };
    default:
      return {};
  }
};
/** Fond de chaque plan (celui du décor attendu). */
const FOND_DU_PLAN: Record<ShotId, string> = { S01: 'crepuscule', S02: 'crepuscule', S03: 'nuit', S04: 'nuit', S05: 'studio', S06: 'studio', S07: 'studio', S08: 'studio', S09: 'studio', S10: 'studio', S11: 'aube' };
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
/** S02 : le cube en vitrine (très gros plan), qui respire. */
const cubeS02 = (f: number) => ({ cx: 498, cy: 790 + 6 * Math.sin(f / 9), cote: 400 });
/** S03 : les deux piédestaux coiffés de leur pile. */
const PIERRE_S03 = { x: 300, y: 930 };
const SOUCHE_S03 = { x: 700, y: 820 };
/** S04 : le cube, dans la moitié droite. */
const CUBE_S04 = { x: 745, y: 800 };
/** S07 : le tube en serpentin de la planche en coupe (4 lacets). */
const SERPENTIN_S07 = [
  { x: 170, y: 760 },
  { x: 800, y: 760 },
  { x: 800, y: 870 },
  { x: 200, y: 870 },
  { x: 200, y: 980 },
  { x: 800, y: 980 },
  { x: 800, y: 1090 },
  { x: 330, y: 1090 },
];
/** S08 / S09 : la coupe ronde du tube, face caméra. */
const COUPE = { x: 498, y: 800, r: 250 };

const Demo: React.FC<{ f: number; plan: ShotId; decor?: boolean; vertical?: boolean }> = ({ f, plan, decor = true, vertical }) => {
  if (plan === 'S01')
    // aucun calque de chapitre : le hook est seul (Mondo à gauche, le wombat et sa rangée de cubes au centre)
    return decor ? (
      <>
        <Reserve x={60} y={800} w={200} h={220} nom="MONDO" />
        <Reserve x={300} y={740} w={440} h={400} nom="WOMBAT (40 %) + CUBES" />
      </>
    ) : null;
  if (plan === 'S02') {
    // règle « 2 CM » sous le cube dès la coupe ; elle sort quand la caméra recule, puis le compteur monte sur « près de »
    // et claque sur « 100 » ; « PAR JOUR » se plaque sur « par »
    const c = cubeS02(f);
    const recul = motDe('L02', 'près') - 4;
    return (
      <>
        {decor && f < recul + 4 ? <div style={{ position: 'absolute', left: c.cx - c.cote / 2, top: c.cy - c.cote / 2, width: c.cote, height: c.cote, background: '#8A5530', outline: '6px solid #2A160A', boxShadow: 'inset 0 40px 0 #B4723E' }} /> : null}
        <RegleCm f={f} x={vertical ? c.cx + c.cote / 2 : c.cx} y={vertical ? c.cy : c.cy + c.cote / 2} orientation={vertical ? "verticale" : "horizontale"} longueur={c.cote} debut={S.S02.from + 4} fin={recul} texte={TEXTES.S02.regle} />
        <CompteurCubes f={f} debut={motDe('L02', 'près') - 2} fin={motDe('L02', '100') + 3} mentionDebut={motDe('L02', 'par')} total={TEXTES.S02.total} mention={TEXTES.S02.mention} />
      </>
    );
  }
  if (plan === 'S03')
    // deux étiquettes à pointe, chacune sur son mot
    return (
      <>
        {decor ? <div style={{ position: 'absolute', left: PIERRE_S03.x - 130, top: PIERRE_S03.y, width: 260, height: 110, background: '#8E97A6', outline: '5px solid #1A120C' }} /> : null}
        {decor ? <div style={{ position: 'absolute', left: SOUCHE_S03.x - 80, top: SOUCHE_S03.y, width: 160, height: 220, background: '#9B7A52', outline: '5px solid #1A120C' }} /> : null}
        <EtiquetteSurtitre f={f} x={PIERRE_S03.x} y={PIERRE_S03.y - 14} lignes={TEXTES.S03.pierre} px={7} entree="pop" pointe debut={motDe('L03', 'pierres') - ETIQUETTE_IMPACT} />
        <EtiquetteSurtitre f={f} x={SOUCHE_S03.x} y={SOUCHE_S03.y - 14} lignes={TEXTES.S03.souche} px={7} entree="pop" pointe debut={motDe('L03', 'souches') - ETIQUETTE_IMPACT} />
      </>
    );
  if (plan === 'S04')
    // la barre tombe dès la coupe ; « NE ROULE PAS » (deux rangs : une demi-image) pointe le cube sur « roule »
    return (
      <>
        {decor ? <Reserve x={70} y={640} w={400} h={420} nom="BOULETTE (elle roule)" clair /> : null}
        {decor ? <div style={{ position: 'absolute', left: CUBE_S04.x - 70, top: CUBE_S04.y, width: 140, height: 140, background: '#8A5530', outline: '5px solid #1A120C' }} /> : null}
        <SeparateurMoities f={f} debut={S.S04.from} />
        <EtiquetteSurtitre f={f} x={CUBE_S04.x} y={CUBE_S04.y - 14} lignes={TEXTES.S04.lignes} px={7} largeurMax={340} entree="pop" pointe debut={motDe('L04', 'roule') - ETIQUETTE_IMPACT} />
      </>
    );
  if (plan === 'S05')
    // le grand « ? » claque sur « tuyau » (la pâte sort… ronde)
    return (
      <>
        {decor ? <Reserve x={110} y={760} w={520} h={300} nom="TUYAU ROND + PÂTE" /> : null}
        {decor ? <Reserve x={650} y={860} w={260} h={240} nom="WOMBAT" /> : null}
        <GrandInterrogation f={f} x={720} y={600} debut={motDe('L05', 'tuyau')} />
      </>
    );
  if (plan === 'S06')
    // « SORTIE CARRÉE ? » sur « sortie », puis le tampon « RATÉ » qui s'abat DESSUS sur « Raté »
    return (
      <>
        {decor ? <Reserve x={150} y={720} w={700} h={420} nom="TABLEAU : SCHÉMA NAÏF" /> : null}
        <EtiquetteSurtitre f={f} x={CX_UTILE} y={690} lignes={TEXTES.S06.texte} debut={motDe('L06', 'sortie') - ETIQUETTE_IMPACT} poussiere={false} />
        <TamponRate f={f} x={CX_UTILE} y={640} debut={motDe('L06', 'Raté') - TAMPON_CLAQUE} texte={TEXTES.S06.tampon} />
      </>
    );
  if (plan === 'S07')
    // la ligne se déroule le long du tube à partir de « intestin » et arrive sur « 10 » (le nombre monte de 0 à 10)
    return (
      <>
        {decor ? <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}><polyline points={SERPENTIN_S07.map((p) => `${p.x},${p.y + 34}`).join(' ')} fill="none" stroke="#F2A9B4" strokeWidth={46} strokeLinejoin="round" /></svg> : null}
        <LigneMetres f={f} points={SERPENTIN_S07} debut={motDe('L07', 'intestin')} fin={motDe('L07', '10') + 4} texte={TEXTES.S07.texte} etiquette={{ x: CX_UTILE, y: 690 }} />
      </>
    );
  if (plan === 'S08')
    // « DUR » sur « dures », « SOUPLE » sur « souples » : chacune pointe sa zone de la paroi
    return (
      <>
        {decor ? <Reserve x={COUPE.x - COUPE.r} y={COUPE.y - COUPE.r} w={2 * COUPE.r} h={2 * COUPE.r} nom="COUPE DU TUBE" rond /> : null}
        <EtiquetteSurtitre f={f} x={COUPE.x - 210} y={COUPE.y - 190} lignes={TEXTES.S08.dur} px={8} entree="pop" pointe debut={motDe('L08', 'dures') - ETIQUETTE_IMPACT} />
        <EtiquetteSurtitre f={f} x={COUPE.x + 215} y={COUPE.y - 190} lignes={TEXTES.S08.souple} px={8} entree="pop" pointe debut={motDe('L08', 'souples') - ETIQUETTE_IMPACT} />
      </>
    );
  if (plan === 'S09')
    // « CONTRACTION » tombe sur le mot, « → COIN » se déplie sur « coins »
    return (
      <>
        {decor ? <Reserve x={COUPE.x - COUPE.r} y={COUPE.y - COUPE.r + 60} w={2 * COUPE.r} h={2 * COUPE.r} nom="COUPE : LA PÂTE DEVIENT CARRÉE" rond /> : null}
        {decor ? <Reserve x={690} y={300} w={230} h={230} nom="MONDO" /> : null}
        <EtiquetteFleche f={f} x={CX_UTILE} y={560} debut={motDe('L09', 'contraction') - ETIQUETTE_IMPACT} suite={motDe('L09', 'coins')} gauche={TEXTES.S09.gauche} droite={TEXTES.S09.droite} />
      </>
    );
  // S10, S11 : aucun calque d'information (la remise du prix, la chute)
  return null;
};

type Reglages = { fond?: string; zones?: boolean; nu?: boolean; propre?: boolean; vertical?: boolean };

/** Une image de la vidéo de test (fonction pure de f). */
const Scene: React.FC<{ f: number } & Reglages> = ({ f, fond, zones, nu, propre, vertical }) => {
  const plan = planDe(f);
  const enFin = f >= FIN_MARQUE.from;
  const paquet = PAQUETS.find((p) => f >= p.a && f < p.b);
  return (
    <AbsoluteFill style={fondDe(fond ?? FOND_DU_PLAN[plan], f)}>
      {enFin ? <FinDeVideo f={f - FIN_MARQUE.from} /> : null}
      {!enFin && !propre ? <div style={{ position: 'absolute', left: 0, width: W, top: BANDE_SOUS_TITRES.haut, height: BANDE_SOUS_TITRES.bas - BANDE_SOUS_TITRES.haut, border: '2px dashed rgba(40,40,80,0.25)', boxSizing: 'border-box' }} /> : null}
      {!nu && !enFin ? <Demo f={f} plan={plan} decor={!propre} vertical={vertical} /> : null}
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
    `${TEXTES.serie}  ${TEXTES.S02.regle}  ≈ ${TEXTES.S02.total} ${TEXTES.S02.mention}`,
    `${TEXTES.S03.pierre}  ${TEXTES.S03.souche}  ${TEXTES.S04.texte}`,
    `${TEXTES.S06.texte}  ${TEXTES.S06.tampon}`,
    `${TEXTES.S07.texte}  ${TEXTES.S08.dur}  ${TEXTES.S08.souple}`,
    TEXTES.S09.texte,
    'ABCDEFGHIJKLM',
    'NOPQRSTUVWXYZ',
    "0123456789 ÀÂÇÉÈÊÔÙÛ ≈ → ' ? : · ,",
    'C O G Q D  CUBES COIN COQ  REÇU ÇA',
  ],
  groupes(SOUS_TITRES_A_LIRE.slice(0, 20), 2),
  groupes(SOUS_TITRES_A_LIRE.slice(20), 2),
];
const PlancheLisibilite: React.FC<{ page: number }> = ({ page }) => {
  const lignes = TEXTES_A_LIRE[page] ?? TEXTES_A_LIRE[0];
  const fonds = ['crepuscule', 'nuit', 'studio'];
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

export const WombatTestHabillage: React.FC<{ planche?: number; cles?: number[] } & Reglages> = ({ planche, cles, ...r }) => {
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
