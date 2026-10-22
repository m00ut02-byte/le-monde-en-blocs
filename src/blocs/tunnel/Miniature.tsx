import React from 'react';
import * as THREE from 'three';
import { AbsoluteFill, getInputProps } from 'remotion';
import { Stage } from '../kit/Stage';
import type { Look } from '../kit/Stage';
import type { Cam } from '../kit/camera';
import { hash2 } from '../kit/noise';
import { Filigrane } from '../marque';
import { Humain } from '../persos/Humain';
import { LOOK_TUNNEL, Tunnel } from './decors/index';
import { COULEURS, Lettres, Pastille42, PastilleSerie, SERIE_ET_SI, TEXTES, coinsPixel, pxQuiTient } from './habillage/index';

// MINIATURE (couverture) de la vidéo 6 « et si on traversait la Terre ? » : image fixe 1080 × 1920, composition
// TunnelMiniature. Une AFFICHE composée avec les briques (Tunnel, Humain « voyageur ») et le lettrage de la chaîne.
//
// L'idée en une image : quelqu'un TOMBE à travers la Terre. Le voyageur orange en très gros, tête en bas, bras en croix,
// qui hurle ; autour de lui le conduit dont les parois montrent les couches d'un seul coup d'œil : roche grise en haut,
// manteau rouge puis orangé au milieu, noyau jaune incandescent en bas. Pour ça les bandes de strates du conduit sont
// RESSERRÉES (4 bandes dans le cadre au lieu d'une) et la roche brune est repeinte en rouge sombre : réglage posé sur la
// matière des parois le temps de l'image, remis en place ensuite.
//
// Props d'ENTRÉE (--props) : `guides` (true = carré central et zones sûres), `nu` (true = sans texte), `essai`
// (nombres : remplace un réglage de CFG).
//
// Rendre :
//   npx remotion still src/index.ts TunnelMiniature out/blocs/tunnel/miniature/miniature.png --frame=0 --gl=angle --log=error
//
// Règles de la couverture : l'essentiel (visage, titre) dans le carré central y 420 → 1500 ; rien d'important dans les
// 120 px du haut ni dans les 350 px du bas ; couleurs franches, lisible à 200 px de large.

const W = 1080;
const H = 1920;

type Entree = { guides?: boolean; nu?: boolean; essai?: Record<string, number> };
const ENTREE = getInputProps() as Entree;

const BASE = {
  /** le voyageur : image du geste, humeur (0 = moulinets de terreur, 1 = bras en croix), échelle, penché (degrés), place */
  fAction: 70, humeur: 1, echelle: 1.0, penche: -11, vx: 0, vy: 0.13,
  /** caméra : hauteur, hauteur visée, recul, champ */
  camY: 0, cibleY: 0.14, camZ: 4.6, fov: 56,
  /** strates : profondeur donnée au conduit (0,2025 = limite gris/rouge un peu au-dessus du milieu), bandes par unité, défilement */
  profondeur: 0.2025, serre: 0.64, defile: 3.1,
  /** lumière : profondeur du look (chaleur), exposition (× celle du look), force de l'ombre derrière lui */
  pLook: 0.25, expo: 1.0, ombre: 0.96,
};
type Reglages = typeof BASE;
const CFG: Reglages = { ...BASE, ...((ENTREE.essai ?? {}) as Partial<Reglages>) };

const CAM: Cam = { pos: [0, CFG.camY, CFG.camZ], target: [0, CFG.cibleY, 0], fov: CFG.fov };
const LOOK0: Look = LOOK_TUNNEL(CFG.pLook);
const LOOK: Look = { ...LOOK0, exposure: (LOOK0.exposure ?? 1) * CFG.expo, vignette: 0.34, saturation: (LOOK0.saturation ?? 0) + 0.1 };

// ---------------------------------------------------------------------------------------------
// Les strates resserrées (réglage de la matière des parois, le temps de l'image)
// ---------------------------------------------------------------------------------------------

/** la roche brune du conduit, repeinte en rouge sombre : gris → rouge → orangé → jaune */
const ROUGE_SOMBRE = '#b23216';
type Sauve = { mat: THREE.ShaderMaterial; kq: number; brun: THREE.Color };
let sauve: Sauve | null = null;
function resserrer(g: THREE.Group | null) {
  if (!g) {
    if (sauve) {
      sauve.mat.uniforms.kq.value = sauve.kq;
      (sauve.mat.uniforms.pal.value as THREE.Color[])[2].copy(sauve.brun);
      sauve = null;
    }
    return;
  }
  g.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.ShaderMaterial | undefined;
    if (!m || !m.uniforms || !m.uniforms.kq || !m.uniforms.pal) return;
    const pal = m.uniforms.pal.value as THREE.Color[];
    sauve ??= { mat: m, kq: m.uniforms.kq.value, brun: pal[2].clone() };
    m.uniforms.kq.value = CFG.serre;
    pal[2].set(ROUGE_SOMBRE);
  });
}

// ---------------------------------------------------------------------------------------------
// Ce qui détache le voyageur (ombre sur la paroi du fond) et la vitesse (gros traits blancs)
// ---------------------------------------------------------------------------------------------

const geoPlan = new THREE.PlaneGeometry(1, 1);
const geoCube = new THREE.BoxGeometry(1, 1, 1);
let matOmbre: THREE.ShaderMaterial | null = null;
const Ombre: React.FC = () => {
  matOmbre ??= new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { force: { value: CFG.ombre } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader:
      'uniform float force; varying vec2 vUv; void main(){ float r = length((vUv - 0.5) * 2.0); float a = smoothstep(1.0, 0.2, r); gl_FragColor = vec4(0.07, 0.02, 0.02, force * a); }',
  });
  return <mesh geometry={geoPlan} material={matOmbre} position={[CFG.vx * 0.8, CFG.vy * 0.8 - 0.1, -1.02]} scale={[5.4, 7.4, 1]} renderOrder={1} />;
};

let matFilet: THREE.MeshBasicMaterial | null = null;
const N_FILETS = 22;
const Filets: React.FC = () => {
  matFilet ??= new THREE.MeshBasicMaterial({ color: '#fff8e8', transparent: true, opacity: 0.85, depthWrite: false, fog: false, toneMapped: false });
  return (
    <>
      {Array.from({ length: N_FILETS }, (_, i) => {
        const cote = i % 2 ? 1 : -1;
        const x = cote * (0.98 + 0.45 * hash2(i, 1, 131));
        const z = -1.1 + 2.6 * hash2(i, 2, 131);
        const L = 1.1 + 2.6 * hash2(i, 3, 131);
        const y = -4.2 + 8.4 * hash2(i, 4, 131);
        return <mesh key={i} geometry={geoCube} material={matFilet!} position={[x, y, z]} scale={[0.075, L, 0.04]} renderOrder={3} />;
      })}
    </>
  );
};

// ---------------------------------------------------------------------------------------------
// Le titre (lettrage du hook : « LA TERRE ? » en jaune)
// ---------------------------------------------------------------------------------------------

/** Le titre exact de la couverture (les trois lignes du hook). */
export const TITRE_MINIATURE = TEXTES.hook;
const TITRE_HAUT = 432;
const LARGEUR_MAX = 960;
const LIGNES = [
  { texte: TITRE_MINIATURE[0], px: 10, couleur: COULEURS.blanc, rot: -2 },
  { texte: TITRE_MINIATURE[1], px: 12.5, couleur: COULEURS.blanc, rot: 1 },
  { texte: TITRE_MINIATURE[2], px: 17, couleur: COULEURS.jaune, rot: -1.5 },
].map((l) => ({ ...l, px: pxQuiTient(l.texte, l.px, LARGEUR_MAX) }));

const Titre: React.FC = () => (
  <div style={{ position: 'absolute', left: 0, width: W, top: TITRE_HAUT, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
    {LIGNES.map((l, i) => {
      const c = Math.max(4, Math.round(l.px * 0.5));
      return (
        <div
          key={i}
          style={{
            marginTop: i === 0 ? 0 : Math.round(l.px * 0.75),
            display: 'flex',
            justifyContent: 'center',
            transform: `rotate(${l.rot}deg)`,
            transformOrigin: '50% 90%',
            filter: `drop-shadow(0 ${c}px ${Math.round(c * 2.2)}px rgba(20,6,4,0.6)) drop-shadow(0 0 ${c * 6}px rgba(20,6,4,0.4))`,
          }}
        >
          <Lettres texte={l.texte} px={l.px} couleur={l.couleur} contour={c} couleurContour={COULEURS.encre} relief={Math.round(l.px * 0.75)} couleurRelief={COULEURS.relief} reflet />
        </div>
      );
    })}
  </div>
);

/** voile sombre sous le titre : il reste lisible sur la roche grise comme sur le manteau */
const Assise: React.FC = () => (
  <div style={{ position: 'absolute', left: 0, top: TITRE_HAUT - 150, width: W, height: 620, background: 'linear-gradient(180deg, rgba(24,8,6,0) 0%, rgba(24,8,6,0.42) 32%, rgba(24,8,6,0.42) 66%, rgba(24,8,6,0) 100%)', clipPath: coinsPixel(0) }} />
);

/** Repères de contrôle : carré central (ce que garde une grille de profil), 120 px du haut, 350 px du bas. */
const Guides: React.FC = () => (
  <AbsoluteFill style={{ pointerEvents: 'none' }}>
    <div style={{ position: 'absolute', left: 0, top: 420, width: 1080, height: 1080, boxSizing: 'border-box', border: '4px dashed #ff2bd6' }} />
    <div style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 120, background: 'rgba(255,0,0,0.22)' }} />
    <div style={{ position: 'absolute', left: 0, top: H - 350, width: 1080, height: 350, background: 'rgba(255,0,0,0.22)' }} />
  </AbsoluteFill>
);

// ---------------------------------------------------------------------------------------------
// La composition
// ---------------------------------------------------------------------------------------------

export const TunnelMiniature: React.FC = () => {
  const guides = ENTREE.guides ?? false;
  const nu = ENTREE.nu ?? false;
  const e = CFG.echelle;
  return (
    <AbsoluteFill style={{ background: '#1a0d08' }}>
      <Stage width={W} height={H} cam={CAM} look={LOOK} frame={0} shadowSize={6}>
        <group ref={resserrer}>
          <Tunnel profondeur={CFG.profondeur} defile={CFG.defile} vitesse={0.9} f={40} bout={null} lampes={false} />
        </group>
        <Ombre />
        <Filets />
        {/* ses lampes à lui (celles de la chute, c3) : clé blanche de face, la paroi ne le teinte qu'un peu, liseré chaud de dos */}
        <pointLight position={[-1.7, 1.1, 3.4]} color="#fff6ea" intensity={1.7} decay={0} />
        <pointLight position={[1.6, -0.8, 2.8]} color="#ffd9b8" intensity={0.7} decay={0} />
        <pointLight position={[0, 0.6, -1.1]} color="#ffb070" intensity={1.0} decay={0} />
        <group position={[CFG.vx, CFG.vy, 0]} rotation={[0, 0, (CFG.penche * Math.PI) / 180]} scale={[e, e, e]}>
          <Humain f={CFG.fAction} action="chute" tenue="voyageur" at={[0, 0, 0]} humeur={CFG.humeur} expr="panique" bouche="cri" graine="zoe" />
        </group>
      </Stage>
      {nu ? null : (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>
          <Assise />
          <Titre />
          <Pastille42 f={1000} debut={0} x={893} y={1452} px={7} pointe={false} />
          <PastilleSerie f={0} {...SERIE_ET_SI} range={100000} />
          {/* image 60 du filigrane : Mondo a les yeux ouverts */}
          <Filigrane f={60} visible={1} />
        </AbsoluteFill>
      )}
      {guides ? <Guides /> : null}
    </AbsoluteFill>
  );
};
