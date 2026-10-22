import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { FILIGRANE_DEBUT, HABILLAGE_FIN, HOOK_DERNIERE_IMAGE, Habillage, IMPACT_HOOK_DEFAUT, PAQUETS } from '../Habillage';
import { DECOUPE_SUIVIE } from '../habillage/sousTitres';
import { Lettres, haloSombre, traitEncre, traitImage, traitPanneau } from '../habillage/texte';
import { FIN_MARQUE, H, SHOTS, VOIX, W, motAt, motDe } from '../timing';
import type { ShotId } from '../timing';
import { FILIGRANE, FinDeVideo } from '../../marque';
import { E, kf } from '../../../anim/motion';
import { camKeys, project } from '../../kit/camera';
import type { Cam, V3 } from '../../kit/camera';
import {
  BANDE_SOUS_TITRES,
  BadgeTexte,
  CADRE_VERROU,
  COULEURS,
  CX_UTILE,
  CadreVisee,
  CompteurAns,
  CompteurBlocs,
  ETIQUETTE_CHUTE,
  EtiquetteDouble,
  EtiquettePosee,
  Interrogation,
  LignePointillee,
  SAFE,
  TEXTES,
  TamponTexte,
  viser,
} from '../habillage/ui';
import type { PointEcran } from '../habillage/ui';

// Composition PyramideTestHabillage (durée de toute la vidéo) : l'habillage global (hook, pastille « CHANTIERS »,
// sous-titres, filigrane) sur un fond qui alterne beige très clair, ciel bleu et ombre brune, + la démonstration de
// chaque composant de habillage/ui.tsx au moment de son plan (calé sur le mot de la voix qui le déclenche), posée
// « comme un réalisateur » : vraie caméra du kit, points du monde, viser() et project().
// À partir de FIN_MARQUE.from : la vraie fin de marque, pour vérifier que l'habillage ne dessine plus rien.
// La voix est jouée dans le rendu vidéo (contrôle de la synchro à l'oreille).
// Réglages (--props) :
//   {"cles":[0,45,…]}          planche : jusqu'à 9 images clés à 360 × 640 (la taille d'un téléphone) dans une seule image ;
//   {"fond":"beige"|"ciel"|"ombre"|"blanc"|"sable"|"transparent"}  le MÊME fond sur toute la vidéo (contraste des textes) ;
//   {"zones":true}             zones couvertes par l'interface TikTok / Shorts + boîte réservée au filigrane ;
//   {"nu":true}                l'habillage global seul (sans les composants de démonstration) ;
//   {"propre":true}            sans les marques du test (bande, pied de page, faux cubes) ; avec {"fond":"transparent"} : calque
//                              seul sur fond transparent, à superposer sur une vraie image 3D (contrôle du contraste réel) ;
//   {"reserveTard":true}       S08 : variante du storyboard (la réserve « PAS PROUVÉ » n'entre qu'après « par deux ») ;
//   {"planche":0|1}            planche de lisibilité : tous les textes et tous les signes, sur les trois fonds.

/** Blocs de calcaire (damier doux) : le décor réel est beige, lumineux et fait de cubes. */
const blocs = (a: string, b: string, t = 120) => `repeating-conic-gradient(${a} 0% 25%, ${b} 0% 50%) 0 0 / ${t}px ${t}px`;
const FONDS: Record<string, React.CSSProperties> = {
  // calcaire blanc cassé en plein soleil : le pire cas pour le blanc et le jaune
  beige: { background: blocs('#F6EEDB', '#EDE2C6') },
  // ciel bleu en haut, terrasse beige en bas (l'horizon coupe la bande des sous-titres)
  ciel: { background: `linear-gradient(180deg, #5FA6E6 0%, #A9D3F2 52%, #E9DCBC 64%, #E2D2AC 68%, #D9C79C 100%)` },
  // face à l'ombre, carrière, labo
  ombre: { background: blocs('#4A3524', '#3E2C1D') },
  blanc: { background: '#FFFDF6' },
  sable: { background: blocs('#F2C640', '#D9A521', 96) },
  // aucun fond : PNG à fond transparent, à superposer (ffmpeg) sur une vraie image 3D d'une autre brique
  transparent: {},
};
/** Fond de chaque plan (alternance beige très clair / ciel bleu / ombre brune). */
const FOND_DU_PLAN: Record<ShotId, string> = { S01: 'ciel', S02: 'beige', S03: 'ciel', S04: 'ombre', S05: 'beige', S06: 'ciel', S07: 'beige', S08: 'ombre', S09: 'beige', S10: 'ciel', S11: 'ombre' };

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

/** Zone réservée par un autre calque (test seulement). */
const Reserve: React.FC<{ x: number; y: number; w: number; h: number; nom: string; clair?: boolean }> = ({ x, y, w, h, nom, clair }) => (
  <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, border: `3px dashed ${clair ? 'rgba(255,240,210,0.5)' : 'rgba(20,20,60,0.45)'}`, color: clair ? 'rgba(255,240,210,0.7)' : 'rgba(20,20,60,0.6)', fontFamily: 'monospace', fontSize: 24, padding: 6, boxSizing: 'border-box' }}>{nom}</div>
);

// ---------------------------------------------------------------------------------------------
// USAGE « COMME UN RÉALISATEUR » : chaque plan a une vraie caméra du kit (Cam, camKeys) et des points du MONDE ;
// les calques sont posés exactement comme le fera un chapitre : `viser(cam, p)` pour le cadre, `project(cam, p, W, H)`
// pour les étiquettes et la ligne, `motDe(...)` pour le minutage. Seul le décor est faux (cubes dessinés en 2D à
// partir des mêmes projections) : si le cadre n'entoure pas le cube, c'est l'API qui est fausse, pas le test.
// ---------------------------------------------------------------------------------------------

const S = SHOTS;
const ecran = (cam: Cam, p: V3) => project(cam, p, W, H);

/** Faux cube de calcaire (test) : les faces tournées vers la caméra, projetées avec la caméra du plan. */
const FauxCube: React.FC<{ cam: Cam; p: V3; cote?: number; clair?: boolean; trou?: boolean; montre?: boolean }> = ({ cam, p, cote = 1, clair, trou, montre = true }) => {
  if (!montre) return null;
  const h = cote / 2;
  const teintes = trou ? ['#2A1C10', '#1E140C', '#150D07'] : clair ? ['#D9C79C', '#FBF3DC', '#EFE2BE'] : ['#B9A47A', '#E6D7AE', '#D2C094'];
  const faces = [0, 1, 2].flatMap((a) =>
    [1, -1].map((sg) => {
      const b = (a + 1) % 3;
      const c = (a + 2) % 3;
      const centre: V3 = [p[0], p[1], p[2]];
      centre[a] += sg * h;
      const coins = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sb, sc]) => {
        const q: V3 = [centre[0], centre[1], centre[2]];
        q[b] += sb * h;
        q[c] += sc * h;
        return ecran(cam, q);
      });
      return { a, coins, visible: (cam.pos[a] - centre[a]) * sg > 0 && coins.every((q) => q.visible) };
    }),
  );
  return (
    <svg width={W} height={H} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
      {faces
        .filter((fa) => fa.visible)
        .map((fa) => (
          <polygon key={fa.a} points={fa.coins.map((q) => `${q.x},${q.y}`).join(' ')} fill={teintes[fa.a]} stroke="rgba(90,70,40,0.55)" strokeWidth={2} strokeLinejoin="round" />
        ))}
    </svg>
  );
};

// ——— S04 : dézoom par bonds, d'un cube à la pyramide entière (un tic du compteur par bond de caméra) ———
const CUBE_S04: V3 = [0, 0.5, 0];
const BONDS_S04 = [motDe('L04', 'Fais') + 2, motDe('L04', 'compte') - 1, motDe('L04', '2,3') - 1];
const camS04 = (f: number): Cam => {
  const [b1, b2, b3] = BONDS_S04;
  const d = kf(f, [[b1, 11], [b1 + 5, 26, E.outBack], [b2, 27, E.linear], [b2 + 5, 75, E.outBack], [b3, 78, E.linear], [b3 + 8, 330, E.out]]);
  return { pos: [0.45 * d, 0.5 + 0.35 * d, d], target: [0.02 * d, 0.5 + 0.012 * d, 0], fov: 30 };
};

// ——— S05 / S06 : notre bloc dans la carrière (S06 = raccord dans l'axe, plus serré) ———
const BLOC: V3 = [0, 0.5, 0];
const camS05 = (f: number): Cam => camKeys(f, [[S.S05.from, { pos: [3.6, 2.4, 9.8], target: [0.3, 0.6, 0], fov: 40 }], [S.S05.to, { pos: [3.0, 2.0, 8.2], target: [0.2, 0.55, 0], fov: 40 }, E.linear]]);
const camS06 = (f: number): Cam => camKeys(f, [[S.S06.from, { pos: [2.1, 1.0, 6.8], target: [0, 0.3, 0], fov: 40 }], [S.S06.to, { pos: [1.7, 0.95, 6.0], target: [0, 0.3, 0], fov: 40 }, E.linear]]);

// ——— S07 : de la carrière au pied de la pyramide (panoramique lent : la ligne suit la caméra) ———
const TRACE_S07: V3[] = [[-4, 0, 4], [-2, 0, 1.5], [0.5, 0, -1.5], [3.5, 0, -6]];
const camS07 = (f: number): Cam => camKeys(f, [[S.S07.from, { pos: [-1.5, 9, 30], target: [0, 0.5, 0], fov: 38 }], [S.S07.to, { pos: [1.5, 9.5, 31], target: [0.4, 0.5, 0], fov: 38 }]]);

// ——— S09 : notre bloc entre dans le champ par la gauche ; S10 : il est au fond, à droite ———
const blocS09 = (f: number): V3 => [kf(f, [[S.S09.from, -5.5], [motDe('L09', 'quelques') + 10, -1.5, E.out], [S.S09.to, -1.1, E.linear]]), 0.5, 0];
const CAM_S09: Cam = { pos: [0, 2.2, 12], target: [0, 0.9, 0], fov: 40 };
const BLOC_S10: V3 = [1.3, 0.5, -5];
const camS10 = (f: number): Cam => camKeys(f, [[S.S10.from, { pos: [-0.6, 1.7, 7], target: [0, 1.1, 0], fov: 38 }], [S.S10.to, { pos: [0.6, 1.7, 7], target: [0, 1.1, 0], fov: 38 }, E.linear]]);

// ——— S11 : le bloc au pied, l'envolée, le logement VIDE tout en haut ———
const LOGEMENT: V3 = [0, 30.5, 0];
const ENVOL = [motDe('L11', 'Comment'), motDe('L11', 'montaient') + 8];
const blocS11 = (f: number): V3 => [kf(f, [[S.S11.from, -1.4], [S.S11.from + 9, 0, E.out]]), 0.5, 0];
const camS11 = (f: number): Cam =>
  camKeys(f, [
    [S.S11.from, { pos: [2.4, 0.7, 10], target: [0, 0.55, 0], fov: 40 }],
    [ENVOL[0], { pos: [2.1, 0.9, 9.4], target: [0, 0.6, 0], fov: 40 }, E.linear],
    [ENVOL[1], { pos: [2.6, 33.0, 15], target: [0.4, 30.9, 0], fov: 40 }],
    [S.S11.to, { pos: [2.2, 32.8, 14], target: [0.4, 30.9, 0], fov: 40 }, E.linear],
  ]);

const Demo: React.FC<{ f: number; plan: ShotId; reserveTard?: boolean; decor?: boolean }> = ({ f, plan, reserveTard, decor = true }) => {
  if (plan === 'S01')
    return !decor ? null : (
      <>
        {/* S01 : rien à poser ; on montre les zones que le hook doit laisser libres (Mondo, le bloc) */}
        <Reserve x={130} y={760} w={200} h={200} nom="MONDO" />
        <Reserve x={380} y={850} w={330} h={300} nom="LE BLOC" />
      </>
    );
  if (plan === 'S02')
    // badge « HYPOTHÈSE DE CALCUL » sur « En comptant », second rang allumé sur « tous »
    return <BadgeTexte f={f} debut={motAt('L02', 0) - 2} accent={motDe('L02', 'tous')} fin={S.S02.to - 8} />;
  if (plan === 'S03')
    // compteur 0 → 20 : passe 10 sur « vingtaine », surtitre sur « selon », claque « 20 ANS » sur « tradition »
    return (
      <CompteurAns
        f={f}
        debut={motDe('L03', 'Pendant') - 4}
        fin={motDe('L03', 'tradition')}
        valeur={kf(f, [[motDe('L03', 'Pendant'), 0], [motDe('L03', 'vingtaine'), 10, E.linear], [motDe('L03', 'tradition'), 20, E.linear]])}
        surtitreDebut={motDe('L03', 'selon')}
        sortie={S.S03.to - 8}
      />
    );
  if (plan === 'S04') {
    // cadre verrouillé sur un cube (tic), compteur à « 1 », un tic par bond de caméra, déroulé, blocage sur « millions »
    const cam = camS04(f);
    return (
      <>
        <FauxCube montre={decor} cam={cam} p={CUBE_S04} />
        <CadreVisee f={f} {...viser(cam, CUBE_S04)} debut={S.S04.from + 1} />
        <CompteurBlocs
          f={f}
          debut={S.S04.from + 1 + CADRE_VERROU}
          paliers={[
            { image: BONDS_S04[0], valeur: 200 },
            { image: BONDS_S04[1], valeur: 30_000 },
          ]}
          deroule={motDe('L04', '2,3')}
          fin={motDe('L04', 'millions')}
        />
      </>
    );
  }
  if (plan === 'S05') {
    // tampon avant la voix, parti avant « chariot » ; viseur + « NOTRE BLOC » sur « bois »
    const cam = camS05(f);
    return (
      <>
        <FauxCube montre={decor} cam={cam} p={BLOC} clair />
        <TamponTexte f={f} debut={S.S05.from} fin={motDe('L05', 'chariot') - 9} />
        <CadreVisee f={f} {...viser(cam, BLOC)} debut={motDe('L05', 'bois')} etiquette={TEXTES.notreBloc} />
      </>
    );
  }
  if (plan === 'S06') {
    // raccord : le viseur est déjà là, clignote une demi-seconde, s'efface ; « 2 À 3 TONNES » s'abat sur le DESSUS du bloc
    const cam = camS06(f);
    const dessus = ecran(cam, [BLOC[0], BLOC[1] + 0.5, BLOC[2]]);
    return (
      <>
        <FauxCube montre={decor} cam={cam} p={BLOC} clair />
        <CadreVisee f={f} {...viser(cam, BLOC)} debut={S.S06.from} verrouillage={false} clignote={[S.S06.from, S.S06.from + 15]} fin={S.S06.from + 15} />
        <EtiquettePosee f={f} x={dessus.x} y={dessus.y} lignes={TEXTES.S06.texte} surtitre={TEXTES.S06.surtitre} debut={motDe('L06', 'tonnes') - ETIQUETTE_CHUTE} fin={S.S06.to - 8} />
      </>
    );
  }
  if (plan === 'S07') {
    // ligne pointillée sans chiffre (points du monde projetés à chaque image) + étiquette « LA CARRIÈRE / JUSTE À CÔTÉ »
    const cam = camS07(f);
    const points: PointEcran[] = TRACE_S07.map((q) => ecran(cam, q));
    const appui = ecran(cam, [-0.4, 2.7, 0]);
    return (
      <>
        <LignePointillee f={f} points={points} debut={motDe('L07', 'juste')} fin={motDe('L07', 'côté')} sortie={S.S07.to} />
        <EtiquettePosee f={f} x={appui.x} y={appui.y} lignes={TEXTES.S07.texte} surtitre={TEXTES.S07.surtitre} debut={motDe('L07', 'juste') + 2 - ETIQUETTE_CHUTE} poussiere={false} />
      </>
    );
  }
  if (plan === 'S08')
    // « EN LABORATOIRE » tout le plan ; la RÉSERVE dès « mouillant » (note du conseiller historique : la voix est figée) ;
    // « EFFORT ÷ 2 » sur « par » vient s'intercaler au-dessus d'elle, « ENVIRON » sur « environ ».
    // (--props {"reserveTard":true} : variante du storyboard, la réserve n'entre qu'après « par deux »)
    return (
      <>
        {decor ? <Reserve x={500} y={460} w={360} h={300} nom="MONDO (taille 3)" clair /> : null}
        <EtiquetteDouble
          f={f}
          debut={S.S08.from + 3}
          secondeDebut={reserveTard ? Math.min(motDe('L08', 'deux') + 4, S.S08.to - 24) : motDe('L08', 'mouillant')}
          ligneDebut={motDe('L08', 'par')}
          complementDebut={motDe('L08', 'environ')}
        />
      </>
    );
  if (plan === 'S09') {
    // le viseur se verrouille quand le bloc entre dans le champ, clignote, s'efface ; étiquette « ESTIMATION » sur « 20 000 »
    const p = blocS09(f);
    const t = motDe('L09', 'quelques');
    return (
      <>
        <FauxCube montre={decor} cam={CAM_S09} p={p} clair />
        <CadreVisee f={f} {...viser(CAM_S09, p)} debut={t} clignote={[t + CADRE_VERROU, t + CADRE_VERROU + 15]} fin={t + CADRE_VERROU + 15} />
        <EtiquettePosee f={f} x={CX_UTILE} y={560} lignes={TEXTES.S09.lignes} surtitre={TEXTES.S09.surtitre} debut={motDe('L09', '20') - ETIQUETTE_CHUTE} poussiere={false} fin={S.S09.to - 8} />
      </>
    );
  }
  if (plan === 'S10') {
    // pas de calque : seulement le viseur une demi-seconde à la coupe (sur le bloc flou, au fond)
    const cam = camS10(f);
    return (
      <>
        <FauxCube montre={decor} cam={cam} p={BLOC_S10} clair />
        <CadreVisee f={f} {...viser(cam, BLOC_S10)} debut={S.S10.from} verrouillage={false} clignote={[S.S10.from, S.S10.from + 15]} fin={S.S10.from + 15} />
      </>
    );
  }
  // S11 : viseur + « NOTRE BLOC » au pied ; l'envolée ; le logement VIDE en tirets ; le grand « ? » sur « débat »
  const cam = camS11(f);
  const bloc = blocS11(f);
  const interro = ecran(cam, [LOGEMENT[0] - 0.1, LOGEMENT[1] + 1.9, LOGEMENT[2]]);
  return (
    <>
      <FauxCube montre={decor} cam={cam} p={bloc} clair />
      <FauxCube montre={decor} cam={cam} p={LOGEMENT} trou />
      <CadreVisee f={f} {...viser(cam, bloc)} debut={S.S11.from + 9} etiquette={TEXTES.notreBloc} fin={ENVOL[0] - 4} />
      <CadreVisee f={f} {...viser(cam, LOGEMENT)} vide debut={ENVOL[1]} />
      <Interrogation f={f} x={interro.x} y={interro.y} px={26} debut={motDe('L11', 'débat')} />
    </>
  );
};

type Reglages = { fond?: string; zones?: boolean; nu?: boolean; reserveTard?: boolean; propre?: boolean };

/** Une image de la vidéo de test (fonction pure de f). */
const Scene: React.FC<{ f: number } & Reglages> = ({ f, fond, zones, nu, reserveTard, propre }) => {
  const plan = planDe(f);
  const enFin = f >= FIN_MARQUE.from;
  const paquet = PAQUETS.find((p) => f >= p.a && f < p.b);
  return (
    <AbsoluteFill style={FONDS[fond ?? FOND_DU_PLAN[plan]] ?? FONDS.beige}>
      {enFin ? <FinDeVideo f={f - FIN_MARQUE.from} /> : null}
      {/* repère de mise en page (test seulement) : bande des sous-titres */}
      {!enFin && !propre ? <div style={{ position: 'absolute', left: 0, width: W, top: BANDE_SOUS_TITRES.haut, height: BANDE_SOUS_TITRES.bas - BANDE_SOUS_TITRES.haut, border: '2px dashed rgba(40,40,80,0.25)', boxSizing: 'border-box' }} /> : null}
      {!nu && !enFin ? <Demo f={f} plan={plan} reserveTard={reserveTard} decor={!propre} /> : null}
      <Habillage f={f} />
      {zones ? <Zones /> : null}
      <div style={{ position: 'absolute', left: 16, bottom: 12, fontFamily: 'monospace', fontSize: 26, color: 'rgba(255,255,255,0.85)', textShadow: '0 0 4px #000, 0 0 4px #000', display: propre ? 'none' : undefined }}>
        {enFin
          ? `f ${f} · FIN DE MARQUE (${f - FIN_MARQUE.from}) · habillage coupé à ${HABILLAGE_FIN}`
          : `f ${f} · ${plan} · ${paquet ? `${paquet.ligne} [${Math.round(paquet.a)}-${Math.round(paquet.b)}] px ${paquet.px}` : '—'} · hook ≤ ${HOOK_DERNIERE_IMAGE} · toc ${IMPACT_HOOK_DEFAUT} · filigrane ≥ ${FILIGRANE_DEBUT}${Object.values(DECOUPE_SUIVIE).every(Boolean) ? '' : ' · DÉCOUPE AUTO !'}`}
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

// ——— planche de lisibilité : tous les textes, tous les signes, sur les trois fonds ———
const TEXTES_A_LIRE: string[][] = [
  ['ENVIRON 1 BLOC', 'TOUTES LES 2 MINUTES', 'CHANTIERS · NOTRE BLOC', 'HYPOTHÈSE DE CALCUL', '10 H PAR JOUR · TOUS LES JOURS', 'SELON LA TRADITION 20 ANS', '≈ 2 300 000', 'IL Y A PLUS DE 4 500 ANS', '2 À 3 TONNES EN MOYENNE', 'LA CARRIÈRE JUSTE À CÔTÉ'],
  ['EN LABORATOIRE', 'EFFORT ÷ 2 ENVIRON', 'SUR LE CHANTIER : PAS PROUVÉ', 'ESTIMATION', 'QUELQUES MILLIERS', 'À 20 000 HOMMES', "D'ANNÉES L'EFFORT ?", 'PEUT-ÊTRE ÉGYPTIENS', 'MOBILISÉS CÔTÉ DÉBAT', 'ENVIRON 2,3 0123456789', 'ABCDEFGHIJKLM', 'NOPQRSTUVWXYZ'],
];
const PlancheLisibilite: React.FC<{ page: number }> = ({ page }) => {
  const lignes = TEXTES_A_LIRE[page] ?? TEXTES_A_LIRE[0];
  const fonds = ['beige', 'ciel', 'ombre'];
  return (
    <AbsoluteFill>
      {lignes.map((t, i) => {
        const h = H / lignes.length;
        const fond = fonds[i % 3];
        return (
          <div key={i} style={{ position: 'absolute', left: 0, top: i * h, width: W, height: h, ...(fond === 'ciel' ? { background: '#8CC2EE' } : FONDS[fond]), display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 22, paddingLeft: 30, boxSizing: 'border-box' }}>
            {/* en haut : style sous-titre (contour + extrusion + halo), blanc ou jaune ; en bas : style panneau et style bandeau */}
            <div style={{ filter: haloSombre(7) }}>
              <Lettres texte={t} {...traitImage(7, i % 2 ? COULEURS.jaune : COULEURS.blanc)} />
            </div>
            <div style={{ display: 'flex', gap: 24, alignItems: 'center' }}>
              <div style={{ background: COULEURS.panneau, padding: '16px 14px 10px' }}>
                <Lettres texte={t} {...traitPanneau(4.5, COULEURS.jaune)} />
              </div>
              <div style={{ background: '#FFF1C9', padding: '16px 12px 10px' }}>
                <Lettres texte={t} {...traitEncre(4)} />
              </div>
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

export const PyramideTestHabillage: React.FC<{ planche?: number; cles?: number[] } & Reglages> = ({ planche, cles, ...r }) => {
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
