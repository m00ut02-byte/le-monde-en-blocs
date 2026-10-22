import React, { useLayoutEffect } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../kit/Stage';
import type { Cam, V3 } from '../kit/camera';
import { project } from '../kit/camera';
import { Filigrane, GESTES as G, LUMIERE_MONDO, MondoGuide } from '../marque';
import { BureauSommet, LOOKS_SOL, Pendule, REPERES_SOMMET, SolVille, TourGratteCiel } from './decors/index';
import { matieresTour } from './decors/tour/matieres';
import { HookMaison, PastilleSerie, SERIE_CHANTIERS, hauteurHookMaison, largeursHookMaison } from './habillage/index';
import type { LigneHookMaison } from './habillage/index';

// MINIATURE (couverture) de la vidéo 17 « Comment 100 étages deviennent un gratte-ciel » : image fixe 1080 × 1920.
// Fond = la dernière image de S12 (même caméra FINAL_B, coucher, tour vitrée allumée, ville en bas), mais le tiers haut de
// la tour est ouvert en coupe (plans de découpe locaux sur les matières de la tour : z > 0 ET y > 268 retirés).
// Une LOUPE ronde, reliée à l'atrium, montre la boule-pendule dorée géante (Pendule aux cotes) avec Mondo émerveillé.
// Titre « POURQUOI UNE / BOULE DE 660 T ? » au style de la vidéo 14 (HookMaison), pastille CHANTIERS.
// Rendre : npx remotion still src/index.ts GratteCielMiniature out/blocs/gratteciel/publication/miniature.png --gl=angle

const W = 1080;
const H = 1920;
const F = 1800; // image de l'horloge (lumières, Mondo)
const E = { f: F };

// ——— fond : caméra de la dernière image de S12 (FINAL_B de chapitres/c4/plans.tsx) ———
const CAM_FOND: Cam = { pos: [198, 128, 212], target: [0, 236, -5], fov: 64, near: 2, far: 6000 };
const Y_COUPE = 4 * 67 - 0.03;
const PLANS = [new THREE.Plane(new THREE.Vector3(0, 0, -1), -0.015), new THREE.Plane(new THREE.Vector3(0, -1, 0), Y_COUPE)];

/** retire la moitié avant de la tour au-dessus de l'étage 67 (intersection des deux demi-espaces) */
const CoupeHaute: React.FC = () => {
  const gl = useThree((s) => s.gl);
  gl.localClippingEnabled = true;
  useLayoutEffect(() => {
    const ms = Object.values(matieresTour());
    for (const m of ms) {
      m.clippingPlanes = PLANS;
      m.clipIntersection = true;
      m.clipShadows = true;
      m.needsUpdate = true;
    }
    return () => {
      for (const m of ms) {
        m.clippingPlanes = null;
        m.clipIntersection = false;
        m.needsUpdate = true;
      }
    };
  }, []);
  return null;
};

// ——— loupe : gros plan du pendule ———
const LOUPE = { cx: 540, cy: 905, r: 300 };
const D = LOUPE.r * 2;
const CAM_LOUPE: Cam = { pos: [3.6, 350.6, 18], target: [0.9, 351.6, -1], fov: 44, near: 0.5, far: 6000 };
const SPHERE: V3 = REPERES_SOMMET.points.sphere;
const LOOK_FOND = { ...LOOKS_SOL.coucher, contrast: LOOKS_SOL.coucher.contrast + 0.06, saturation: LOOKS_SOL.coucher.saturation + 0.08, vignette: 0.35 };
const LOOK_LOUPE = { ...LOOKS_SOL.coucher, exposure: LOOKS_SOL.coucher.exposure * 1.3, contrast: LOOKS_SOL.coucher.contrast + 0.05, vignette: 0 };

// ——— titre ———
const LARGEUR_MAX = 960;
const tenir = (l: LigneHookMaison): LigneHookMaison => {
  const w = largeursHookMaison([l])[0];
  if (w <= LARGEUR_MAX) return l;
  const k = LARGEUR_MAX / w;
  return { ...l, px: Math.floor(l.px * k), mots: l.mots.map((m) => (m.px ? { ...m, px: Math.floor(m.px * k) } : m)) };
};
export const TITRE_MINIATURE: LigneHookMaison[] = [
  { mots: [{ texte: 'POURQUOI' }, { texte: 'UNE' }], px: 13, rot: -2 },
  { mots: [{ texte: 'BOULE', cle: true }, { texte: 'DE', px: 11 }, { texte: '660 T', cle: true }, { texte: '?' }], px: 16, rot: 1.5 },
].map(tenir);
const TITRE_HAUT = 1490 - hauteurHookMaison(TITRE_MINIATURE);

export const GratteCielMiniature: React.FC = () => {
  const atrium = project(CAM_FOND, [0, 356, -1], W, H);
  const dx = LOUPE.cx - atrium.x;
  const dy = LOUPE.cy - atrium.y;
  const dist = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx);
  const tang = Math.asin(Math.min(0.99, (LOUPE.r - 28) / dist));
  const pt = (s: number, r: number, cx: number, cy: number) => [cx + r * Math.cos(ang + Math.PI + s * (Math.PI / 2 + tang)), cy + r * Math.sin(ang + Math.PI + s * (Math.PI / 2 + tang))];
  const a1 = pt(1, 28, atrium.x, atrium.y);
  const a2 = pt(-1, 28, atrium.x, atrium.y);
  const b1 = pt(1, LOUPE.r, LOUPE.cx, LOUPE.cy);
  const b2 = pt(-1, LOUPE.r, LOUPE.cx, LOUPE.cy);
  const cone = `M ${a1[0]} ${a1[1]} L ${b1[0]} ${b1[1]} L ${b2[0]} ${b2[1]} L ${a2[0]} ${a2[1]} Z`;
  return (
    <AbsoluteFill style={{ background: LOOK_FOND.horizon }}>
      <Stage width={W} height={H} cam={CAM_FOND} look={LOOK_FOND} frame={F} shadowSize={320}>
        <CoupeHaute />
        <SolVille f={F} pieux={1} radier={1} look="coucher" deformation={E} />
        <TourGratteCiel f={F} deformation={E} beton={1} acier={1} noyau={1} forme={1} coupe={0} vitres={1} paratonnerre={1} lumieres={1} />
        <Pendule f={F} deformation={E} pose={1} amortit={0} />
        <BureauSommet f={F} deformation={E} calme={1} />
      </Stage>
      {/* faisceau de la loupe */}
      <svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0 }}>
        <path d={cone} fill="rgba(255,214,120,0.16)" stroke="#2a1a08" strokeWidth={10} strokeLinejoin="round" />
        <path d={cone} fill="none" stroke="#ffcf5a" strokeWidth={5} strokeLinejoin="round" />
        <circle cx={atrium.x} cy={atrium.y} r={28} fill="none" stroke="#2a1a08" strokeWidth={12} />
        <circle cx={atrium.x} cy={atrium.y} r={28} fill="none" stroke="#ffcf5a" strokeWidth={6} />
      </svg>
      {/* la loupe */}
      <div style={{ position: 'absolute', left: LOUPE.cx - LOUPE.r - 14, top: LOUPE.cy - LOUPE.r - 14, width: D + 28, height: D + 28, borderRadius: '50%', background: '#2a1a08', boxShadow: '0 18px 40px rgba(20,8,30,0.55)' }} />
      <div style={{ position: 'absolute', left: LOUPE.cx - LOUPE.r - 8, top: LOUPE.cy - LOUPE.r - 8, width: D + 16, height: D + 16, borderRadius: '50%', background: '#ffcf5a' }} />
      <div style={{ position: 'absolute', left: LOUPE.cx - LOUPE.r, top: LOUPE.cy - LOUPE.r, width: D, height: D, borderRadius: '50%', overflow: 'hidden', background: LOOK_LOUPE.horizon }}>
        <Stage width={D} height={D} cam={CAM_LOUPE} look={LOOK_LOUPE} frame={F} shadowSize={18} shadowCenter={[0, 352, -6]}>
          <SolVille f={F} pieux={1} radier={1} look="coucher" deformation={E} />
          <TourGratteCiel f={F} deformation={E} beton={1} acier={1} noyau={1} forme={1} coupe={1} vitres={1} lumieres={1} />
          <Pendule f={F} deformation={E} pose={1} amortit={0} />
          <BureauSommet f={F} deformation={E} calme={1} />
          <MondoGuide
            f={F}
            cam={CAM_LOUPE}
            ecran={{ x: 475, y: 425, largeur: 165, distance: 10 }}
            retard={0}
            verve={0}
            W={D}
            H={D}
            lumiere={LUMIERE_MONDO.soir}
            expression="surpris"
            gestes={[G.regarder({ debut: 0, fin: F + 100, vers: SPHERE, tete: 1 })]}
            graine="affiche"
          />
        </Stage>
      </div>
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        <HookMaison f={40} lignes={TITRE_MINIATURE} sortie={100000} coupe={100000} haut={TITRE_HAUT} cx={540} />
        <PastilleSerie f={0} {...SERIE_CHANTIERS} range={100000} />
        <Filigrane f={60} visible={1} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
