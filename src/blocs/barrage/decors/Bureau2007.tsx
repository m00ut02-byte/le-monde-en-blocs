import React, { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { staticFile, useDelayRender } from 'remotion';
import '@fontsource/silkscreen/400.css';
import { Look, GOLDEN_HOUR } from '../../kit/Stage';
import { Cam, V3 } from '../../kit/camera';
import { rnd } from '../../kit/textures';
import { noise } from '../../../anim/motion';
import { tex } from './matieres';
import { chargerSatellite, dessinerEcran, ECRAN_H, ECRAN_W, CARTE, ecranDe } from './ecranTerre';
import { SAT } from './satellite';

// Décor S05 : la pièce du chercheur, de nuit, en 2007. Bureau en bois, moniteur cathodique beige
// dont l'écran affiche un globe virtuel générique (ecranTerre.ts) qui zoome sur le barrage,
// lampe de bureau chaude, fenêtre sur un ciel de nuit, tasse fumante, piles de papiers,
// tableau de liège avec une carte punaisée, calendrier « 2007 ».
//
// Repère : 1 unité = 1 bloc, Y vers le haut, sol en y = 0. Le bureau est contre le mur du fond (−Z) ;
// le chercheur, assis sur la chaise, regarde l'écran vers −Z (yaw 180°).

// ——— Emplacements exportés (pour le chercheur et la caméra) ———
export const BUREAU = {
  /** dessus de l'assise de la chaise (le bassin du chercheur s'y pose) ; il regarde vers −Z */
  assise: [-0.1, 0.55, -0.32] as V3,
  /** orientation (yaw, degrés) du chercheur assis face à l'écran */
  yaw: 180,
  /** centre de l'écran (surface de la dalle), normale +Z, taille de la dalle (largeur, hauteur) */
  ecran: { centre: [-0.1, 1.17, -1.352] as V3, normale: [0, 0, 1] as V3, taille: [0.5, 0.375] as [number, number] },
  /** centre du dessus du clavier (les mains s'y posent) */
  clavier: [-0.1, 0.87, -1.07] as V3,
  /** dessus de la souris */
  souris: [0.36, 0.87, -1.07] as V3,
  /** dessus du bureau (hauteur) */
  plateau: 0.83,
  /** bord avant du bureau (z) : les genoux passent dessous */
  bordBureau: -0.975,
  /** tasse (dessus) et ampoule de la lampe */
  tasse: [0.5, 0.95, -1.28] as V3,
  lampe: [0.5, 1.27, -1.3] as V3,
  /** tête du chercheur assis (estimation pour un humain ≈ 1,8 bloc) : cible des gros plans */
  tete: [-0.1, 1.47, -0.4] as V3,
};

/** Point de l'écran (u, v dans 0..1, origine en haut à gauche du canevas) → position monde. */
export function pointEcran(u: number, v: number): V3 {
  const [cx, cy, cz] = BUREAU.ecran.centre;
  const [w, h] = BUREAU.ecran.taille;
  return [cx + (u - 0.5) * w, cy + (0.5 - v) * h, cz + 0.002];
}
/** Position monde du barrage sur l'écran pour un zoom donné (pour un doigt qui pointe, une bulle…). */
export function barrageSurEcran(zoom: number): V3 {
  const [x, y] = ecranDe(zoom, SAT.barrage[0], SAT.barrage[1]);
  return pointEcran(x / ECRAN_W, y / ECRAN_H);
}

/** Lumière de nuit : la « lune » (soleil du Stage) entre par la fenêtre ; lampe et écran font le reste. */
export const LOOK_BUREAU: Look = {
  ...GOLDEN_HOUR,
  sunDir: [-0.35, 0.55, -1],
  sunColor: '#86a2ff',
  sunIntensity: 1.1,
  // v3 : ambiance débouchée (le fond n'est plus du noir pur derrière le perso en gros plan)
  skyLight: '#4a5f9e',
  groundLight: '#3a2716',
  hemiIntensity: 0.55,
  horizon: '#141c3a',
  zenith: '#060a18',
  fog: '#0d1020',
  fogNear: 40,
  fogFar: 140,
  exposure: 1.05,
  bloom: 0.75,
  vignette: 0.55,
  saturation: 0.12,
  contrast: 0.1,
};
/** Réglages d'ombre conseillés pour <Stage> (pièce petite : ombres fines). */
export const OMBRES_BUREAU = { shadowSize: 4.5, shadowCenter: [-0.6, 1, -1.2] as V3 };

export type PlanBureau = 'large' | 'epaule' | 'visage' | 'ecran';
/** Caméras conseillées (format 9:16). */
export const CAMS_BUREAU: Record<PlanBureau, Cam> = {
  /** plan large de la pièce : bureau, chaise, fenêtre, lampe, tableau */
  large: { pos: [2.25, 1.62, 0.85], target: [-0.75, 1.15, -1.25], fov: 52, bokeh: 0.6 },
  /** par-dessus l'épaule droite vers l'écran */
  epaule: { pos: [0.5, 1.72, 0.2], target: [-0.12, 1.12, -1.35], fov: 40, bokeh: 2.2, focus: 1.6 },
  /** gros plan du visage éclairé par l'écran (caméra juste à côté de l'écran) */
  visage: { pos: [0.55, 1.52, -1.48], target: [-0.1, 1.4, -0.4], fov: 50, bokeh: 4, focus: 1.2 },
  /** l'écran seul (la carte remplit l'image) */
  ecran: { pos: [-0.04, 1.19, -0.62], target: [-0.04, 1.17, -1.352], fov: 34, bokeh: 0 },
};

// ——— Matériaux ———
const mats = new Map<string, THREE.Material>();
function matTex(nom: string, rx = 1, ry = 1, rough = 0.85): THREE.Material {
  const k = `t:${nom}:${rx}:${ry}:${rough}`;
  let m = mats.get(k);
  if (!m) mats.set(k, (m = new THREE.MeshStandardMaterial({ map: tex(nom, rx, ry), roughness: rough, metalness: 0, envMapIntensity: 0.25 })));
  return m;
}
function matCol(c: string, rough = 0.8, emissive?: string, ei = 1): THREE.Material {
  const k = `c:${c}:${rough}:${emissive}:${ei}`;
  let m = mats.get(k);
  if (!m) mats.set(k, (m = new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: 0, emissive: emissive ?? '#000000', emissiveIntensity: ei, envMapIntensity: 0.25 })));
  return m;
}

/** Pavé (centre, taille, matériau, rotation en degrés). */
const P: React.FC<{ at: V3; s: V3; m: THREE.Material | THREE.Material[]; r?: V3; ombre?: boolean }> = ({ at, s, m, r = [0, 0, 0], ombre = true }) => (
  <mesh position={at} rotation={[(r[0] * Math.PI) / 180, (r[1] * Math.PI) / 180, (r[2] * Math.PI) / 180]} material={m} castShadow={ombre} receiveShadow>
    <boxGeometry args={s} />
  </mesh>
);

// ——— Textures dessinées (ciel, carte, calendrier) ———
let cielTex: THREE.CanvasTexture | null = null;
function ciel(): THREE.CanvasTexture {
  if (cielTex) return cielTex;
  const W = 160, H = 120;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#050816');
  g.addColorStop(0.55, '#0f1a3c');
  g.addColorStop(1, '#25335e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // aurore discrète (bandes verdâtres ondulées)
  for (let x = 0; x < W; x++) {
    const y0 = 34 + 8 * Math.sin(x * 0.06) + 5 * Math.sin(x * 0.17 + 1);
    for (let y = 0; y < 30; y++) {
      const a = 0.34 * Math.sin((y / 26) * Math.PI) * (0.6 + 0.4 * Math.sin(x * 0.3));
      ctx.fillStyle = `rgba(80, 220, 160, ${a.toFixed(3)})`;
      ctx.fillRect(x, Math.round(y0 + y), 1, 1);
    }
  }
  // étoiles
  for (let i = 0; i < 140; i++) {
    const x = Math.floor(rnd('et', i, 0) * W), y = Math.floor(rnd('et', i, 1) * H * 0.75);
    const b = rnd('et', i, 2);
    ctx.fillStyle = b > 0.85 ? '#ffffff' : b > 0.5 ? '#b9c6ff' : '#6f7fb8';
    ctx.fillRect(x, y, 1, 1);
  }
  // lune
  ctx.fillStyle = '#f2ecd2';
  ctx.fillRect(92, 46, 8, 8);
  ctx.fillRect(90, 48, 12, 4);
  ctx.fillRect(94, 44, 4, 12);
  ctx.fillStyle = '#d6cfae';
  ctx.fillRect(93, 48, 2, 2);
  ctx.fillRect(97, 51, 2, 1);
  // épinettes en silhouette
  ctx.fillStyle = '#04060d';
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(rnd('ep', i, 0) * W), h = 6 + Math.floor(rnd('ep', i, 1) * 12);
    for (let y = 0; y < h; y++) {
      const w = Math.max(1, Math.round((y / h) * 6 - (y % 3 === 0 ? 1 : 0)));
      ctx.fillRect(x - w, 74 - h + y, w * 2 + 1, 1);
    }
  }
  ctx.fillRect(0, 74, W, H - 74);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  cielTex = t;
  return t;
}

/** Petits chiffres pixel 3×5 (pour le calendrier). */
const CHIFFRES: Record<string, string[]> = {
  '0': ['###', '#.#', '#.#', '#.#', '###'],
  '2': ['###', '..#', '###', '#..', '###'],
  '7': ['###', '..#', '.#.', '.#.', '.#.'],
};
let calTex: THREE.CanvasTexture | null = null;
function calendrier(): THREE.CanvasTexture {
  if (calTex) return calTex;
  const W = 24, H = 30;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f1ece0';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#b8322a';
  ctx.fillRect(0, 0, W, 11);
  ctx.fillStyle = '#ffffff';
  '2007'.split('').forEach((ch, i) => {
    CHIFFRES[ch].forEach((l, y) => {
      for (let x = 0; x < 3; x++) if (l[x] === '#') ctx.fillRect(2 + i * 5 + x, 3 + y, 1, 1);
    });
  });
  // grille des jours
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = j === 2 && i === 3 ? '#b8322a' : '#8a8478';
      ctx.fillRect(2 + i * 3.5, 14 + j * 4, 2, 2);
    }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  calTex = t;
  return t;
}

let carteTex: THREE.CanvasTexture | null = null;
function cartePunaisee(): THREE.CanvasTexture {
  if (carteTex) return carteTex;
  const W = 48, H = 36;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const n = Math.sin(x * 0.31 + Math.sin(y * 0.2) * 2) + Math.sin(y * 0.27 + x * 0.05) + rnd('ca', x, y) * 0.5;
      ctx.fillStyle = n > 1.25 ? '#6f9cc0' : n > 1.05 ? '#9fbfd0' : rnd('ca2', x, y) > 0.9 ? '#c9d49e' : '#e3dcb8';
      ctx.fillRect(x, y, 1, 1);
    }
  ctx.strokeStyle = '#c0392b';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(31.5, 15.5, 5, 3.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#7d7466';
  ctx.fillRect(0, 0, W, 1);
  ctx.fillRect(0, H - 1, W, 1);
  ctx.fillRect(0, 0, 1, H);
  ctx.fillRect(W - 1, 0, 1, H);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  carteTex = t;
  return t;
}

// ——— Écran (canevas redessiné à chaque image) ———
let ecranCanvas: HTMLCanvasElement | null = null;
let ecranTex: THREE.CanvasTexture | null = null;
function surfaceEcran() {
  if (!ecranCanvas) {
    ecranCanvas = document.createElement('canvas');
    ecranCanvas.width = ECRAN_W;
    ecranCanvas.height = ECRAN_H;
    ecranTex = new THREE.CanvasTexture(ecranCanvas);
    ecranTex.magFilter = THREE.NearestFilter;
    ecranTex.minFilter = THREE.LinearMipmapLinearFilter;
    ecranTex.generateMipmaps = true;
    ecranTex.anisotropy = 8;
    ecranTex.colorSpace = THREE.SRGBColorSpace;
  }
  return { canvas: ecranCanvas, texture: ecranTex! };
}
/** Effet cathodique : lignes de balayage, coins assombris, léger reflet. */
function effetCRT(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = 'rgba(0,0,0,0.13)';
  for (let y = 1; y < ECRAN_H; y += 2) ctx.fillRect(0, y, ECRAN_W, 1);
  const g = ctx.createRadialGradient(ECRAN_W / 2, ECRAN_H / 2, ECRAN_H * 0.35, ECRAN_W / 2, ECRAN_H / 2, ECRAN_W * 0.62);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, ECRAN_W, ECRAN_H);
  const r = ctx.createLinearGradient(0, 0, ECRAN_W * 0.5, ECRAN_H * 0.5);
  r.addColorStop(0, 'rgba(255,255,255,0.07)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = r;
  ctx.fillRect(0, 0, ECRAN_W, ECRAN_H);
}

let matEcran: THREE.MeshBasicMaterial | null = null;

const Ecran: React.FC<{ f: number; zoom: number; repere: number; curseur: [number, number] | null }> = ({ f, zoom, repere, curseur }) => {
  const { delayRender, continueRender, cancelRender } = useDelayRender();
  const { advance } = useThree();
  const [pret, setPret] = useState(false);
  const [handle] = useState(() => delayRender('Écran du chercheur : image satellite + police'));
  useEffect(() => {
    let vivant = true;
    Promise.all([chargerSatellite(staticFile(SAT.fichier)), document.fonts.load('8px Silkscreen', "ÉÈ°'0123")])
      .then(() => vivant && setPret(true))
      .catch((e) => cancelRender(e));
    return () => {
      vivant = false;
    };
  }, [cancelRender]);
  const { canvas, texture } = surfaceEcran();
  useMemo(() => {
    if (!pret) return;
    const ctx = canvas.getContext('2d')!;
    dessinerEcran(ctx, { zoom, f, repere, curseur });
    effetCRT(ctx);
    texture.needsUpdate = true;
  }, [pret, zoom, f, repere, curseur, canvas, texture]);
  useEffect(() => {
    if (!pret) return;
    const raf = requestAnimationFrame(() => {
      advance(performance.now());
      continueRender(handle);
    });
    return () => cancelAnimationFrame(raf);
  }, [pret, advance, continueRender, handle]);
  matEcran ??= new THREE.MeshBasicMaterial({ map: texture, toneMapped: true });
  // léger scintillement de la luminosité (tube cathodique vivant) ; > 1 pour faire « briller » l'écran
  const b = 1.45 + 0.03 * noise('crt', f * 0.9);
  matEcran.color.setRGB(b, b, b * 1.02);
  const [w, h] = BUREAU.ecran.taille;
  return (
    <>
      <mesh position={BUREAU.ecran.centre} material={matEcran}>
        <planeGeometry args={[w, h]} />
      </mesh>
      {/* lumière de l'écran : bleutée, éclaire le clavier et le visage */}
      <pointLight position={[BUREAU.ecran.centre[0], BUREAU.ecran.centre[1], BUREAU.ecran.centre[2] + 0.25]} color="#a9c8ff" intensity={0.5 * b} distance={3} decay={2} />
    </>
  );
};

// ——— Mobilier ———
const Moniteur: React.FC = () => {
  const [cx, cy, cz] = BUREAU.ecran.centre;
  const beige = matTex('beige');
  const sombre = matTex('beigeSombre');
  return (
    <group>
      {/* pied */}
      <P at={[cx, 0.85, cz - 0.18]} s={[0.32, 0.04, 0.26]} m={sombre} />
      <P at={[cx, 0.9, cz - 0.2]} s={[0.14, 0.08, 0.12]} m={sombre} />
      {/* caisson arrière (tube) */}
      <P at={[cx, cy + 0.01, cz - 0.31]} s={[0.5, 0.44, 0.36]} m={[matTex('grille'), matTex('grille'), beige, sombre, beige, matTex('grille')]} />
      <P at={[cx, cy, cz - 0.55]} s={[0.34, 0.3, 0.16]} m={matTex('grille')} />
      {/* façade (cadre autour de la dalle) */}
      <P at={[cx, cy + 0.235, cz - 0.06]} s={[0.64, 0.07, 0.12]} m={beige} />
      <P at={[cx, cy - 0.245, cz - 0.06]} s={[0.64, 0.09, 0.12]} m={beige} />
      <P at={[cx - 0.285, cy, cz - 0.06]} s={[0.07, 0.42, 0.12]} m={beige} />
      <P at={[cx + 0.285, cy, cz - 0.06]} s={[0.07, 0.42, 0.12]} m={beige} />
      {/* fond noir derrière la dalle (bord du tube) */}
      <P at={[cx, cy, cz - 0.03]} s={[0.52, 0.4, 0.04]} m={matCol('#0b0d10', 0.4)} ombre={false} />
      {/* boutons et voyant vert */}
      <P at={[cx + 0.2, cy - 0.255, cz + 0.002]} s={[0.025, 0.018, 0.01]} m={matCol('#2bd45a', 0.3, '#2bd45a', 3)} ombre={false} />
      {[0, 1, 2].map((i) => (
        <P key={i} at={[cx + 0.08 + i * 0.035, cy - 0.255, cz + 0.002]} s={[0.022, 0.014, 0.012]} m={sombre} ombre={false} />
      ))}
      <P at={[cx - 0.18, cy - 0.255, cz + 0.002]} s={[0.12, 0.02, 0.006]} m={matCol('#a9a08a')} ombre={false} />
    </group>
  );
};

const Chaise: React.FC = () => {
  const [x, y, z] = BUREAU.assise;
  const tissu = matTex('tissu');
  const metal = matTex('metal', 1, 1, 0.5);
  return (
    <group>
      <P at={[x, y - 0.05, z]} s={[0.52, 0.1, 0.5]} m={tissu} />
      <P at={[x, y + 0.38, z + 0.27]} s={[0.48, 0.56, 0.08]} m={tissu} r={[-8, 0, 0]} />
      <P at={[x, y + 0.08, z + 0.24]} s={[0.06, 0.25, 0.05]} m={metal} r={[-8, 0, 0]} />
      {/* accoudoirs */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <P at={[x + s * 0.28, y + 0.2, z + 0.02]} s={[0.05, 0.04, 0.32]} m={matCol('#22262c', 0.6)} />
          <P at={[x + s * 0.28, y + 0.08, z + 0.1]} s={[0.04, 0.2, 0.04]} m={metal} />
        </group>
      ))}
      <P at={[x, 0.3, z]} s={[0.07, 0.42, 0.07]} m={metal} />
      {[0, 72, 144, 216, 288].map((a) => (
        <group key={a} position={[x, 0.07, z]} rotation={[0, (a * Math.PI) / 180, 0]}>
          <P at={[0, 0, 0.17]} s={[0.06, 0.04, 0.34]} m={metal} />
          <P at={[0, -0.035, 0.33]} s={[0.05, 0.05, 0.05]} m={matCol('#15171a', 0.5)} />
        </group>
      ))}
    </group>
  );
};

const Lampe: React.FC<{ f: number; cachee?: boolean }> = ({ f, cachee = false }) => {
  const [lx, ly, lz] = BUREAU.lampe;
  const metal = matCol('#2f5a3e', 0.45);
  // la lumière respire à peine (ampoule à incandescence)
  const k = 1 + 0.015 * noise('lampe', f * 0.4);
  const cible = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(lx - 0.05, 0.83, lz + 0.1);
    return o;
  }, [lx, lz]);
  return (
    <group>
      {/* cachee : seule la lampe (pied, bras, abat-jour) disparaît ; sa lumière reste (triche de cadrage) */}
      <group visible={!cachee}>
      <P at={[lx + 0.28, 0.85, lz - 0.2]} s={[0.2, 0.04, 0.2]} m={metal} />
      <P at={[lx + 0.28, 1.06, lz - 0.22]} s={[0.035, 0.42, 0.035]} m={metal} r={[-12, 0, 0]} />
      <P at={[lx + 0.15, 1.3, lz - 0.12]} s={[0.035, 0.035, 0.36]} m={metal} r={[0, 55, -10]} />
      {/* abat-jour (ouvert vers le bas) */}
      <group position={[lx, ly + 0.07, lz]} rotation={[0.25, 0, 0.35]}>
        <P at={[0, 0.03, 0]} s={[0.2, 0.05, 0.2]} m={metal} ombre={false} />
        <P at={[0, -0.03, 0.095]} s={[0.22, 0.08, 0.02]} m={metal} ombre={false} />
        <P at={[0, -0.03, -0.095]} s={[0.22, 0.08, 0.02]} m={metal} ombre={false} />
        <P at={[0.105, -0.03, 0]} s={[0.02, 0.08, 0.2]} m={metal} ombre={false} />
        <P at={[-0.105, -0.03, 0]} s={[0.02, 0.08, 0.2]} m={metal} ombre={false} />
        <P at={[0, -0.03, 0]} s={[0.07, 0.05, 0.07]} m={matCol('#fff1c8', 0.3, '#ffd28a', 6)} ombre={false} />
      </group>
      </group>
      <primitive object={cible} />
      <spotLight
        position={[lx, ly - 0.02, lz]}
        target={cible}
        color="#ffb46a"
        intensity={2.4 * k}
        distance={5}
        decay={1.6}
        angle={1.0}
        penumbra={0.75}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0008}
      />
      {/* lueur douce dans toute la pièce (rebond de la lampe sur le bureau) */}
      <pointLight position={[lx - 0.3, 1.0, lz + 0.6]} color="#ff9a52" intensity={0.9 * k} distance={6} decay={1.5} />
    </group>
  );
};

const Tasse: React.FC<{ f: number; vapeur?: boolean }> = ({ f, vapeur = true }) => {
  const [x, y, z] = BUREAU.tasse;
  const steam = useMemo(
    () => Array.from({ length: 5 }, () => new THREE.MeshBasicMaterial({ color: '#d8dde6', transparent: true, opacity: 0.3, depthWrite: false })),
    [],
  );
  return (
    <group>
      <P at={[x, y - 0.06, z]} s={[0.09, 0.12, 0.09]} m={matTex('tasse')} />
      <P at={[x, y + 0.001, z]} s={[0.075, 0.005, 0.075]} m={matTex('cafe')} ombre={false} />
      <P at={[x + 0.06, y - 0.06, z]} s={[0.025, 0.07, 0.02]} m={matTex('tasse')} />
      {/* vapeur : petits cubes qui montent en ondulant et s'effacent */}
      {(vapeur ? steam : []).map((m, i) => {
        const per = 48;
        const t = ((f + i * (per / steam.length)) % per) / per;
        m.opacity = 0.28 * Math.sin(Math.PI * t);
        const s = 0.018 + 0.02 * t;
        return (
          <mesh key={i} material={m} position={[x + 0.02 * Math.sin(t * 5 + i), y + 0.03 + t * 0.22, z + 0.015 * Math.cos(t * 4 + i * 2)]} rotation={[t, t * 2, 0]}>
            <boxGeometry args={[s, s, s]} />
          </mesh>
        );
      })}
    </group>
  );
};

const Papiers: React.FC<{ at: V3; n: number; graine: string; rot?: number }> = ({ at, n, graine, rot = 0 }) => (
  <group position={at} rotation={[0, (rot * Math.PI) / 180, 0]}>
    {Array.from({ length: n }, (_, i) => (
      <P
        key={i}
        at={[(rnd(graine, i, 0) - 0.5) * 0.03, 0.006 + i * 0.012, (rnd(graine, i, 1) - 0.5) * 0.03]}
        s={[0.21, 0.01, 0.29]}
        m={i % 5 === 3 ? matCol('#8fb3d9', 0.9) : matTex('papier')}
        r={[0, (rnd(graine, i, 2) - 0.5) * 14, 0]}
      />
    ))}
  </group>
);

const Fenetre: React.FC = () => {
  const cadre = matCol('#d9d2c0', 0.7);
  // ouverture : x ∈ [−2.3, −0.9], y ∈ [1.15, 2.45] dans le mur du fond (z = −1.9)
  const x0 = -2.3, x1 = -0.9, y0 = 1.15, y1 = 2.45, z = -1.9;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const verre = useMemo(() => new THREE.MeshStandardMaterial({ color: '#9fb4d9', transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.2, depthWrite: false }), []);
  const cielMat = useMemo(() => new THREE.MeshBasicMaterial({ map: ciel(), toneMapped: true, fog: false }), []);
  return (
    <group>
      {/* le ciel de nuit, dehors */}
      <mesh position={[cx, cy + 0.2, -3.6]} material={cielMat}>
        <planeGeometry args={[5.4, 4.05]} />
      </mesh>
      {/* cadre et croisillon */}
      <P at={[cx, y0 - 0.04, z + 0.05]} s={[x1 - x0 + 0.16, 0.08, 0.3]} m={cadre} />
      <P at={[cx, y1 + 0.04, z + 0.02]} s={[x1 - x0 + 0.16, 0.08, 0.16]} m={cadre} />
      <P at={[x0 - 0.04, cy, z + 0.02]} s={[0.08, y1 - y0, 0.16]} m={cadre} />
      <P at={[x1 + 0.04, cy, z + 0.02]} s={[0.08, y1 - y0, 0.16]} m={cadre} />
      <P at={[cx, cy, z]} s={[0.05, y1 - y0, 0.06]} m={cadre} />
      <P at={[cx, cy + 0.1, z]} s={[x1 - x0, 0.05, 0.06]} m={cadre} />
      <mesh position={[cx, cy, z - 0.01]} material={verre}>
        <planeGeometry args={[x1 - x0, y1 - y0]} />
      </mesh>
      {/* petit cactus sur le rebord */}
      <P at={[x0 + 0.3, y0 + 0.06, z + 0.1]} s={[0.1, 0.1, 0.1]} m={matCol('#a0522d', 0.9)} />
      <P at={[x0 + 0.3, y0 + 0.17, z + 0.1]} s={[0.05, 0.14, 0.05]} m={matCol('#3f7a3a', 0.8)} />
      <P at={[x0 + 0.33, y0 + 0.19, z + 0.1]} s={[0.04, 0.025, 0.025]} m={matCol('#3f7a3a', 0.8)} />
    </group>
  );
};

const Murs: React.FC = () => {
  const pp = (w: number, h: number) => matTex('papierPeint', w, h, 0.95);
  const z = -2.0; // mur du fond (face intérieure en −1.9)
  return (
    <group>
      {/* sol */}
      <P at={[0, -0.05, 0.75]} s={[6.4, 0.1, 5.5]} m={matTex('parquet', 6.4, 5.5, 0.8)} />
      {/* mur du fond, percé de la fenêtre x ∈ [−2.3, −0.9], y ∈ [1.15, 2.45] */}
      <P at={[-2.75, 1.5, z]} s={[0.9, 3, 0.2]} m={pp(0.9, 3)} />
      <P at={[1.15, 1.5, z]} s={[4.1, 3, 0.2]} m={pp(4.1, 3)} />
      <P at={[-1.6, 0.575, z]} s={[1.4, 1.15, 0.2]} m={pp(1.4, 1.15)} />
      <P at={[-1.6, 2.725, z]} s={[1.4, 0.55, 0.2]} m={pp(1.4, 0.55)} />
      {/* murs latéraux et plafond */}
      <P at={[-3.3, 1.5, 0.75]} s={[0.2, 3, 5.5]} m={pp(5.5, 3)} />
      <P at={[3.3, 1.5, 0.75]} s={[0.2, 3, 5.5]} m={pp(5.5, 3)} />
      <P at={[0, 3.05, 0.75]} s={[6.8, 0.1, 5.5]} m={matTex('plafond', 6.8, 5.5)} />
      {/* plinthes */}
      <P at={[0, 0.06, -1.88]} s={[6.4, 0.12, 0.04]} m={matTex('plinthe', 6, 1)} />
      <P at={[-3.18, 0.06, 0.75]} s={[0.04, 0.12, 5.5]} m={matTex('plinthe', 6, 1)} />
    </group>
  );
};

const BureauMeuble: React.FC = () => {
  const bois = matTex('bois', 2, 1);
  const bois1 = matTex('bois');
  return (
    <group>
      <P at={[0, 0.78, -1.45]} s={[2.4, 0.1, 0.95]} m={bois} />
      <P at={[-1.14, 0.365, -1.45]} s={[0.08, 0.73, 0.9]} m={bois1} />
      {/* caisson à tiroirs */}
      <P at={[0.92, 0.365, -1.45]} s={[0.52, 0.73, 0.9]} m={bois1} />
      {[0, 1, 2].map((i) => (
        <group key={i}>
          <P at={[0.92, 0.6 - i * 0.22, -0.995]} s={[0.46, 0.19, 0.02]} m={matCol('#6f4a2c', 0.75)} />
          <P at={[0.92, 0.62 - i * 0.22, -0.98]} s={[0.12, 0.025, 0.02]} m={matCol('#b8a26a', 0.35)} />
        </group>
      ))}
      <P at={[-0.1, 0.5, -1.85]} s={[2.1, 0.5, 0.03]} m={bois1} />
      {/* unité centrale beige sous le bureau, voyant qui clignote */}
      <P at={[0.42, 0.24, -1.45]} s={[0.22, 0.48, 0.5]} m={matTex('beige')} />
      <P at={[0.42, 0.4, -1.198]} s={[0.15, 0.03, 0.01]} m={matCol('#3a3a36')} ombre={false} />
      <P at={[0.42, 0.33, -1.198]} s={[0.15, 0.03, 0.01]} m={matCol('#3a3a36')} ombre={false} />
    </group>
  );
};

const Tableau: React.FC = () => {
  const z = -1.88;
  const carte = useMemo(() => new THREE.MeshStandardMaterial({ map: cartePunaisee(), roughness: 0.9 }), []);
  const cal = useMemo(() => new THREE.MeshStandardMaterial({ map: calendrier(), roughness: 0.9 }), []);
  return (
    <group>
      {/* tableau de liège */}
      <P at={[0.95, 1.85, z]} s={[1.3, 0.85, 0.04]} m={matTex('liege', 3, 2)} />
      <P at={[0.95, 2.29, z + 0.01]} s={[1.36, 0.05, 0.06]} m={matTex('cadreBois')} />
      <P at={[0.95, 1.41, z + 0.01]} s={[1.36, 0.05, 0.06]} m={matTex('cadreBois')} />
      <P at={[0.28, 1.85, z + 0.01]} s={[0.05, 0.9, 0.06]} m={matTex('cadreBois')} />
      <P at={[1.62, 1.85, z + 0.01]} s={[0.05, 0.9, 0.06]} m={matTex('cadreBois')} />
      {/* carte punaisée */}
      <mesh position={[0.82, 1.87, z + 0.025]} rotation={[0, 0, -0.03]} material={carte}>
        <planeGeometry args={[0.72, 0.54]} />
      </mesh>
      {[[0.48, 2.12], [1.16, 2.12], [0.48, 1.62], [1.16, 1.62]].map(([x, y], i) => (
        <P key={i} at={[x, y, z + 0.04]} s={[0.025, 0.025, 0.025]} m={matCol('#d03a2a', 0.4)} ombre={false} />
      ))}
      {/* post-it et photo */}
      <P at={[1.38, 2.05, z + 0.025]} s={[0.15, 0.15, 0.005]} m={matTex('papierJaune')} r={[0, 0, 6]} />
      <P at={[1.4, 1.7, z + 0.025]} s={[0.16, 0.2, 0.005]} m={matTex('papier')} r={[0, 0, -5]} />
      {/* calendrier 2007 */}
      <mesh position={[2.05, 1.8, z + 0.02]} material={cal}>
        <planeGeometry args={[0.4, 0.5]} />
      </mesh>
    </group>
  );
};

const Etagere: React.FC = () => {
  const x = -3.05;
  return (
    <group>
      <P at={[x, 1.0, -0.9]} s={[0.3, 2.0, 1.2]} m={matTex('bois', 1, 2)} />
      {[0.45, 0.95, 1.45].map((y, i) => (
        <group key={i}>
          <P at={[x + 0.16, y + 0.17, -0.9]} s={[0.22, 0.32, 1.05]} m={matTex('livres', 1, 1)} />
        </group>
      ))}
      <P at={[x + 0.2, 1.97, -1.1]} s={[0.12, 0.12, 0.12]} m={matCol('#3d6b8a', 0.4)} />
    </group>
  );
};

/**
 * La pièce du chercheur (à placer dans un <Stage look={LOOK_BUREAU} {...OMBRES_BUREAU}>).
 * f : image (animations : vapeur, lampe, écran) ; zoomEcran 0..1 : zoom du globe virtuel ;
 * repere 0..1 : cercle rouge autour du barrage ; curseur : position du pointeur sur l'écran
 * (pixels du canevas 640×480 ; null = caché).
 */
export const Bureau2007: React.FC<{ f: number; zoomEcran: number; repere?: number; curseur?: [number, number] | null; lampeCachee?: boolean; /** vapeur de la tasse (à couper quand la tasse est au premier plan devant l'écran) */ vapeur?: boolean }> = ({
  f,
  zoomEcran,
  repere = 0,
  curseur = null,
  lampeCachee = false,
  vapeur = true,
}) => (
  <group>
    <Murs />
    <Fenetre />
    <Tableau />
    <Etagere />
    <BureauMeuble />
    <Moniteur />
    <Ecran f={f} zoom={zoomEcran} repere={repere} curseur={curseur} />
    {/* clavier, souris */}
    <P at={[BUREAU.clavier[0], 0.85, BUREAU.clavier[2]]} s={[0.5, 0.035, 0.17]} m={[matTex('beige'), matTex('beige'), matTex('clavier'), matTex('beige'), matTex('beige'), matTex('beige')]} r={[4, 0, 0]} />
    <P at={[BUREAU.souris[0], 0.835, BUREAU.souris[2]]} s={[0.22, 0.006, 0.19]} m={matCol('#24364f', 0.9)} />
    <P at={[BUREAU.souris[0], 0.855, BUREAU.souris[2]]} s={[0.06, 0.035, 0.1]} m={matTex('beige')} />
    <Lampe f={f} cachee={lampeCachee} />
    <Tasse f={f} vapeur={vapeur} />
    <Papiers at={[-0.82, 0.83, -1.5]} n={9} graine="pile1" rot={8} />
    <Papiers at={[-0.78, 0.83, -1.05]} n={3} graine="pile2" rot={-14} />
    <Papiers at={[-2.2, 0.0, -1.2]} n={12} graine="pile3" rot={22} />
    <Chaise />
    {/* tapis */}
    <P at={[-0.1, 0.012, -0.3]} s={[1.8, 0.024, 1.5]} m={matTex('tapis', 2, 2)} ombre={false} />
    {/* corbeille et boules de papier */}
    <P at={[-1.45, 0.17, -1.4]} s={[0.26, 0.34, 0.26]} m={matTex('metal')} />
    <P at={[-1.25, 0.04, -1.0]} s={[0.08, 0.07, 0.08]} m={matTex('papier')} r={[20, 30, 10]} />
    <P at={[-1.6, 0.04, -0.9]} s={[0.07, 0.06, 0.07]} m={matTex('papier')} r={[40, 10, 30]} />
  </group>
);

/** Pavé témoin (à la place du chercheur) pour vérifier les volumes et l'éclairage. */
export const TemoinChercheur: React.FC = () => {
  const [x, y, z] = BUREAU.assise;
  return (
    <group>
      <P at={[x, y + 0.38, z + 0.02]} s={[0.5, 0.75, 0.28]} m={matCol('#4a7fbf', 0.7)} />
      <P at={[x, BUREAU.tete[1], BUREAU.tete[2]]} s={[0.46, 0.46, 0.46]} m={matCol('#e0b28a', 0.7)} />
      <P at={[x, y + 0.08, z - 0.3]} s={[0.46, 0.18, 0.55]} m={matCol('#3a4458', 0.7)} />
    </group>
  );
};
