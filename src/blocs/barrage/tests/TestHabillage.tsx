import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { FILIGRANE_DEBUT, HABILLAGE_FIN, HOOK_DERNIERE_IMAGE, Habillage, PAQUETS } from '../Habillage';
import { ECLIPSES_FILIGRANE } from '../habillage/eclipses';
import { FIN_MARQUE, SHOTS, ShotId, VOIX, W, motAt } from '../timing';
import { FILIGRANE, FinDeVideo } from '../../marque';
import {
  BadgeRecord,
  BANDE_SOUS_TITRES,
  CompteurAnnees,
  CX_UTILE,
  Etiquette,
  HudSatellite,
  Interrogation,
  LigneMesure,
  PointEcran,
  SAFE,
  TAMPON_CHUTE,
  TamponDate,
} from '../habillage/ui';
import { PlanchePolices } from '../habillage/PlanchePolices';

// Composition BarrageTestHabillage (durée de toute la vidéo) : l'habillage global (hook, pastille, sous-titres,
// filigrane de la chaîne) sur fond neutre + une démonstration de chaque composant de habillage/ui.tsx calé sur
// le mot de la voix qui le déclenche. À partir de FIN_MARQUE.from : la vraie fin de marque (FinDeVideo), pour
// vérifier que l'habillage ne dessine plus rien par-dessus. La voix (un .wav par phrase, posé à VOIX[i].from) est
// jouée dans le rendu vidéo : on contrôle la synchro des sous-titres à l'oreille.
// Réglages (--props) :
//   {"planche":0|1}            planche de comparaison des polices installées ;
//   {"fond":"clair"|"ciel"|"sable"|"neige"|"sombre"}  le MÊME fond difficile sur toute la vidéo (contraste des textes) ;
//   {"zones":true}             zones couvertes par l'interface TikTok / Shorts + boîte réservée au filigrane ;
//   {"nu":true}                l'habillage global seul (sans les composants de démonstration).

const FONDS: Record<ShotId, string> = {
  S01: 'linear-gradient(180deg, #cfc3bb 0%, #b9a99a 45%, #8c8a5a 55%, #4b3b2d 100%)',
  S02: 'linear-gradient(180deg, #8EC3EA 0%, #F3D3A0 46%, #E9B577 52%, #6E9A48 53%, #3E6A2E 80%, #2B4A22 100%)',
  S03: 'linear-gradient(90deg, #3e6a35 0%, #4f7a3a 40%, #23476a 48%, #1d3d5e 100%)',
  S04: 'radial-gradient(circle at 50% 55%, #2f6fa8 0%, #1c3f66 22%, #05070f 40%, #02030a 100%)',
  S05: 'linear-gradient(180deg, #2a2f3a 0%, #3a4250 60%, #5a4a3a 100%)',
  // S06 : le ciel pâle du plan « forêt à perte de vue » descend jusque dans la bande des sous-titres (cas « NI SENTIER »)
  S06: 'linear-gradient(180deg, #F3E6C2 0%, #EDDCAE 72%, #C9C58A 80%, #3d6b35 100%)',
  S07: 'linear-gradient(180deg, #e8c48e 0%, #c98a52 50%, #5a3a22 100%)',
  S08: 'linear-gradient(180deg, #cfe3f0 0%, #b9d6ea 30%, #2f6f96 32%, #123a55 100%)',
  S09: 'linear-gradient(180deg, #f1f5f8 0%, #d6e6ee 50%, #8fb0c0 100%)',
  S10: 'linear-gradient(180deg, #a9b98a 0%, #6f8a52 50%, #3b4f2c 100%)',
  S11: 'linear-gradient(180deg, #cfc3bb 0%, #b9a99a 45%, #8c8a5a 55%, #4b3b2d 100%)',
};

/** Fonds difficiles (le même sur toute la vidéo) pour juger le contraste des textes. */
const FONDS_DURS: Record<string, React.CSSProperties> = {
  clair: { background: '#F6F3EA' },
  ciel: { background: 'linear-gradient(180deg, #F3E6C2 0%, #EDDCAE 100%)' },
  // damier jaune (les blocs de sable / de feuilles d'automne) : le pire cas pour le mot surligné en jaune
  sable: { background: 'repeating-conic-gradient(#F2C640 0% 25%, #D9A521 0% 50%) 0 0 / 96px 96px' },
  // neige : blanc cassé avec des blocs à peine plus sombres
  neige: { background: 'repeating-conic-gradient(#FFFFFF 0% 25%, #E6EEF4 0% 50%) 0 0 / 128px 128px' },
  sombre: { background: '#06080F' },
};

const planDe = (f: number): ShotId => (Object.values(SHOTS).find((s) => f >= s.from && f < s.to) ?? SHOTS.S11).id;

/** Faux tracé du barrage en vue satellite (arc légèrement courbé, du haut vers le bas). */
const ARC: PointEcran[] = Array.from({ length: 13 }, (_, i) => {
  const u = i / 12;
  return { x: 560 - 120 * Math.sin(Math.PI * u) + 20 * u, y: 360 + u * 1180 };
});

/** Zones couvertes par l'interface de TikTok / Shorts (rouge) et boîte réservée au filigrane (bleu). */
const Zones: React.FC = () => (
  <>
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: SAFE.bas, background: 'rgba(255,0,60,0.22)' }} />
    <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: SAFE.droite, background: 'rgba(255,0,60,0.22)' }} />
    <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: SAFE.haut, background: 'rgba(255,0,60,0.22)' }} />
    <div
      style={{
        position: 'absolute',
        left: FILIGRANE.zone.x0,
        top: FILIGRANE.zone.y0,
        width: FILIGRANE.zone.x1 - FILIGRANE.zone.x0,
        height: FILIGRANE.zone.y1 - FILIGRANE.zone.y0,
        outline: '2px solid rgba(60,160,255,0.9)',
      }}
    />
  </>
);

export const BarrageTestHabillage: React.FC<{ planche?: number; fond?: string; zones?: boolean; nu?: boolean }> = ({ planche, fond, zones, nu }) => {
  const f = useCurrentFrame();
  if (planche !== undefined) return <PlanchePolices page={planche} />;
  const plan = planDe(f);
  const enFin = f >= FIN_MARQUE.from;
  const paquet = PAQUETS.find((p) => f >= p.a && f < p.b);
  const dur = fond ? FONDS_DURS[fond] : undefined;
  const demo = !nu && !enFin;
  return (
    <AbsoluteFill style={dur ?? { background: FONDS[plan] }}>
      {enFin ? <FinDeVideo f={f - FIN_MARQUE.from} /> : null}
      {/* repères de mise en page (test seulement) : bande des sous-titres */}
      {!enFin ? (
        <div style={{ position: 'absolute', left: 0, width: W, top: BANDE_SOUS_TITRES.haut, height: BANDE_SOUS_TITRES.bas - BANDE_SOUS_TITRES.haut, border: '2px dashed rgba(255,255,255,0.18)' }} />
      ) : null}
      {demo && plan === 'S03' ? <svg width={W} height={1920} style={{ position: 'absolute', inset: 0 }}><polyline points={ARC.map((p) => `${p.x},${p.y}`).join(' ')} stroke="#5b3d22" strokeWidth={34} fill="none" /></svg> : null}

      {/* S03 : HUD satellite + mesure 800 m + badge record */}
      {demo ? <HudSatellite f={f} debut={SHOTS.S03.from} fin={SHOTS.S03.to} /> : null}
      {demo && plan === 'S03' ? <LigneMesure f={f} points={ARC} debut={motAt('L02', 0) - 2} fin={motAt('L02', 1) + 4} valeur={800} unite="m" sortie={SHOTS.S03.to} /> : null}
      {demo && plan === 'S03' ? <BadgeRecord f={f} debut={motAt('L02', 3)} fin={SHOTS.S03.to - 8} /> : null}

      {/* S04 : « ? » sur « personne » */}
      {demo && plan === 'S04' ? <Interrogation f={f} x={CX_UTILE + 160} y={640} debut={motAt('L03', 2)} fin={SHOTS.S04.to - 6} /> : null}

      {/* S05 : 2007 tombe sur le mot « 2007 » */}
      {demo && plan === 'S05' ? <TamponDate f={f} annee={2007} debut={motAt('L04', 1) - TAMPON_CHUTE} fin={SHOTS.S05.to - 8} /> : null}

      {/* S06 : repère Wood Buffalo */}
      {demo && plan === 'S06' ? <Etiquette f={f} x={600} y={930} texte="WOOD BUFFALO" surtitre="PARC NATIONAL" debut={motAt('L05', 7) - 4} fin={SHOTS.S06.to - 8} /> : null}

      {/* S07 : dents orange durcies au fer */}
      {demo && plan === 'S07' ? <Etiquette f={f} x={520} y={860} dx={-60} dy={-230} texte="FER" surtitre="DENTS" couleur="#FF9A1F" debut={motAt('L06', 13)} fin={SHOTS.S07.to - 8} /> : null}

      {/* S08 : coupe de la hutte (deux étiquettes) */}
      {demo && plan === 'S08' ? <Etiquette f={f} x={330} y={1080} dx={60} dy={-300} texte="ENTRÉE" couleur="#FFFFFF" debut={motAt('L07', 8)} fin={SHOTS.S08.to - 8} /> : null}
      {demo && plan === 'S08' ? <Etiquette f={f} x={700} y={610} dx={0} dy={-170} texte="GLACE" couleur="#BDEBFF" debut={motAt('L07', 18) - 2} fin={SHOTS.S08.to - 8} /> : null}

      {/* S09 : compteur 1980 → 1990 */}
      {demo && plan === 'S09' ? <CompteurAnnees f={f} de={1980} a={1990} debut={motAt('L08', 1) - 3} roule={motAt('L08', 5)} fin={motAt('L08', 11)} sortie={SHOTS.S09.to - 8} /> : null}

      {/* S10 : 2014 + « ? » sur « dessus ? » */}
      {demo && plan === 'S10' ? <Interrogation f={f} x={CX_UTILE} y={760} px={14} debut={motAt('L10', 5)} fin={motAt('L10', 6) + 2} /> : null}
      {demo && plan === 'S10' ? <TamponDate f={f} annee={2014} debut={motAt('L10', 8) - TAMPON_CHUTE} /> : null}

      <Habillage f={f} />
      {zones ? <Zones /> : null}
      {/* la voix, phrase par phrase, exactement là où timing.ts la pose (contrôle de la synchro à l'oreille) */}
      {VOIX.map((l) => (
        <Sequence key={l.id} from={l.from} layout="none">
          <Audio src={staticFile(l.fichier)} />
        </Sequence>
      ))}

      <div style={{ position: 'absolute', left: 16, bottom: 12, fontFamily: 'monospace', fontSize: 26, color: 'rgba(255,255,255,0.75)', textShadow: '0 0 4px #000, 0 0 4px #000' }}>
        {enFin
          ? `f ${f} · FIN DE MARQUE (${f - FIN_MARQUE.from}) · habillage coupé à ${HABILLAGE_FIN}`
          : `f ${f} · ${plan} · ${paquet ? `${paquet.ligne} [${Math.round(paquet.a)}-${Math.round(paquet.b)}]` : '—'} · hook ≤ ${HOOK_DERNIERE_IMAGE} · filigrane ≥ ${FILIGRANE_DEBUT} · éclipses ${JSON.stringify(ECLIPSES_FILIGRANE)}`}
      </div>
    </AbsoluteFill>
  );
};
