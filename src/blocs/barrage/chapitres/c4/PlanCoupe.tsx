import React, { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { Cam, project, V3 } from '../../../kit/camera';
import { hash2 } from '../../../kit/noise';
import { E, kf, wobble, wobbleCos } from '../../../../anim/motion';
import { Castor, avanceSousEau } from '../../../castor/Castor';
import { CoupeHutte, lookCoupe, OMBRES_COUPE } from '../../decors/CoupeHutte';
import { CHAMBRE, CHEMIN_NAGE, COUPE, ENTREE_TUNNEL, PLACES_CHAMBRE } from '../../decors/coupe';
import { Etiquette } from '../../habillage/ui';
import { H, W } from '../../timing';
import { S08, T8 } from './minutage';

// Plan S08 : la hutte en coupe (remontage voix ElevenLabs, 10/10/2026).
// Le plan se lit comme une planche de musée : UN cadre large où la chambre au sec, le tunnel et l'entrée
// sous l'eau tiennent ensemble au-dessus de la bande des sous-titres. Un castor arrive du large, passe
// l'entrée sur « l'entrée » (étiquette ENTRÉE), remonte le tunnel ; la caméra pousse avec lui jusque dans
// la chambre où il jaillit, atterrit, s'ébroue devant la famille (gros plan : la famille remplit le cadre) ;
// sur « même sous la glace » elle recule vers le cadre large : la neige est tombée, la glace finit de se
// fermer (étiquette GLACE), un second castor file sous la glace vers l'ENTRÉE toujours libre.

const DEG = Math.PI / 180;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// ——— Trajet du nageur ———
// Le chemin du décor : large → sortie du tunnel → montée dans le tunnel → trou du plancher → chambre.
// On s'arrête au trou du plancher (index 5) : la fin (sortie de l'eau) est un bond animé à part.
const P = CHEMIN_NAGE;
const CUM: number[] = [0];
for (let i = 1; i < P.length; i++) CUM.push(CUM[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]));
/** abscisse curviligne de la sortie du tunnel (point 2) et du trou du plancher (point 5) */
const S_ENTREE = CUM[2];
/** départ du nageur : au large, à droite (abscisse négative = avant le premier point du chemin) */
const S_DEPART = -1.0;
const S_TROU = CUM[5];
/** point au trou du plancher, point d'atterrissage (pieds) dans la chambre */
const TROU: V3 = P[5];
const POSE: V3 = [P[6][0] - 0.5, CHAMBRE.PLANCHER, P[6][2]];

function pointA(s: number): V3 {
  // s < 0 : au large, dans le prolongement du premier tronçon (le nageur entre par la droite du cadre)
  if (s < 0) {
    const u = s / CUM[1];
    return lerp3(P[0], P[1], u);
  }
  const ss = Math.min(CUM[CUM.length - 1], s);
  let i = 1;
  while (i < P.length - 1 && CUM[i] < ss) i++;
  const u = (ss - CUM[i - 1]) / (CUM[i] - CUM[i - 1] || 1);
  return lerp3(P[i - 1], P[i], u);
}
/** abscisse du nageur à l'image f : posé sur les mots (sortie du tunnel sur « l'entrée », trou du plancher au jaillissement) */
const sNage = (f: number) =>
  kf(f, [
    [T8.nageDebut, S_DEPART],
    [T8.entree, S_ENTREE, E.linear],
    [T8.jaillit, S_TROU, (t) => t * (0.72 + 0.28 * t)],
  ]);
/** position lissée (moyenne sur une petite fenêtre : pas d'à-coup aux coudes du chemin) */
export function posLisse(f: number, k = 5): V3 {
  const acc: V3 = [0, 0, 0];
  let n = 0;
  for (let d = -k; d <= k; d++) {
    const p = pointA(sNage(f + d));
    acc[0] += p[0];
    acc[1] += p[1];
    acc[2] += p[2];
    n++;
  }
  return [acc[0] / n, acc[1] / n, acc[2] / n];
}
/** cap (yaw) et tangage d'après la direction lissée du mouvement */
function orientation(f: number): { yaw: number; tangage: number } {
  const a = posLisse(f - 3, 3), b = posLisse(f + 3, 3);
  const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const h = Math.hypot(d[0], d[2]);
  return { yaw: (Math.atan2(d[0], d[2]) * 180) / Math.PI, tangage: (-Math.atan2(d[1], h) * 180) / Math.PI };
}

// Sous l'eau, la tranche d'eau du décor (transparente, sans écriture de profondeur) recouvre le nageur
// et le rend presque invisible en profondeur. On le dessine donc APRÈS l'eau (matériaux clonés en
// transparent, renderOrder plus grand), teinté de bleu-vert : on le lit nettement « à travers la vitre ».
const TEINTE_EAU = new THREE.Color('#d2ecf0'); // (revue v4 : plus clair, le pelage reste orangé au lieu de virer au brun-noir)
const clones = new WeakMap<THREE.Material, THREE.Material>();
function versEau(m: THREE.Material): THREE.Material {
  let c = clones.get(m);
  if (!c) {
    c = m.clone();
    c.transparent = true;
    c.depthWrite = true;
    const col = (c as THREE.MeshStandardMaterial).color;
    if (col) col.multiply(TEINTE_EAU);
    clones.set(m, c);
    clones.set(c, c);
  }
  return c;
}
const SurEau: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const ref = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    ref.current?.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.renderOrder = 4;
      m.material = Array.isArray(m.material) ? m.material.map(versEau) : versEau(m.material);
    });
  });
  return <group ref={ref}>{children}</group>;
};

/** Le nageur, puis le castor qui jaillit, atterrit, s'ébroue et rejoint la famille. */
const Nageur: React.FC<{ f: number }> = ({ f }) => {
  if (f < T8.jaillit) {
    const s = sNage(f);
    const pos = posLisse(f, 2);
    const { yaw, tangage } = orientation(f);
    // temps de l'action proportionnel au chemin parcouru : les coups de pattes suivent la vitesse
    const tau = (s - S_DEPART) / 0.07;
    const avance = avanceSousEau(tau);
    return (
      <SurEau>
        <group position={pos} rotation={[tangage * DEG, yaw * DEG, 0, 'YXZ']}>
          <group position={[0, -0.32, -avance]}>
            <Castor f={tau} action="nageSousEau" graine="nageur" surface={COUPE.surface - pos[1] + 0.32} />
          </group>
        </group>
      </SurEau>
    );
  }
  // bond hors de l'eau : du trou du plancher à la litière (parabole), étiré en l'air, écrasé à l'arrivée
  const u = clamp01((f - T8.jaillit) / (T8.atterrit - T8.jaillit));
  const e = E.out(u);
  const x = lerp(TROU[0], POSE[0], e);
  const z = lerp(TROU[2], POSE[2], e);
  const y = lerp(TROU[1] - 0.35, POSE[1], u) + 1.1 * Math.sin(Math.PI * u) * (1 - 0.2 * u);
  const enVol = f < T8.atterrit;
  const etire = enVol ? 1 + 0.18 * Math.sin(Math.PI * u) : 1;
  const ecrase = enVol ? 0 : wobbleCos(f, T8.atterrit, 0.2, 3.2, 7);
  const sy = etire * (1 - ecrase);
  const sxz = 1 / Math.sqrt(Math.max(0.5, sy));
  // en l'air : il regarde vers la gauche (−X) ; puis il pivote vers la famille / la caméra
  const yaw = kf(f, [[T8.atterrit, -90], [T8.atterrit + 10, -60, E.outBack], [T8.ebroue + 22, -60], [T8.ebroue + 32, -20, E.inOut]]);
  const pitch = enVol ? lerp(-35, 15, u) : wobble(f, T8.atterrit, 6, 2.5, 6);
  // s'ébroue : roulis rapide amorti
  const roulis = wobble(f, T8.ebroue, 22, 4.2, 4.5);
  const fl = f - T8.atterrit;
  const regarde: V3 | undefined = f > T8.ebroue + 20 ? [PLACES_CHAMBRE[1].at[0], 17.6, PLACES_CHAMBRE[1].at[2] + 2.5] : undefined;
  return (
    <group position={[x, y, z]} rotation={[0, yaw * DEG, roulis * DEG, 'YXZ']}>
      <group rotation={[pitch * DEG, 0, 0]} scale={[sxz, sy, sxz]}>
        <Castor f={Math.max(0, fl + 40)} action="idle" graine="nageur" cible={regarde} at={[0, 0, 0]} />
      </group>
    </group>
  );
};

// ——— Gouttes (sortie de l'eau + ébrouement) et bulles du sillage ———
const matGoutte = new THREE.MeshStandardMaterial({ color: '#cdeeff', emissive: '#7fc8ff', emissiveIntensity: 0.4, transparent: true, opacity: 0.85, roughness: 0.1 });
const matBulle = new THREE.MeshStandardMaterial({ color: '#e6f7ff', emissive: '#9fd8ff', emissiveIntensity: 0.35, transparent: true, opacity: 0.6, roughness: 0.05, depthWrite: false });

const Gouttes: React.FC<{ f: number }> = ({ f }) => {
  const parts: { p: V3; s: number }[] = [];
  const gerbe = (t0: number, o: V3, n: number, graine: number, vh: number, vy: number) => {
    const t = (f - t0) / 30;
    if (t < 0 || t > 0.9) return;
    for (let i = 0; i < n; i++) {
      const a = hash2(i, graine, 7) * Math.PI * 2;
      const v = vh * (0.4 + hash2(i, graine, 8) * 0.8);
      const vyy = vy * (0.5 + hash2(i, graine, 9) * 0.8);
      const y = o[1] + vyy * t - 9 * t * t;
      if (y < CHAMBRE.PLANCHER + 0.03) continue;
      parts.push({ p: [o[0] + Math.cos(a) * v * t, y, o[2] + Math.sin(a) * v * t * 0.6], s: 0.05 + hash2(i, graine, 10) * 0.04 });
    }
  };
  gerbe(T8.jaillit, [TROU[0], CHAMBRE.PLANCHER + 0.1, TROU[2]], 14, 1, 1.4, 3.6);
  // ébrouement : trois salves
  for (let k = 0; k < 3; k++) gerbe(T8.ebroue + k * 3, [POSE[0], POSE[1] + 0.45, POSE[2]], 10, 10 + k, 3.2, 2.2);
  return (
    <group>
      {parts.map((q, i) => (
        <mesh key={i} position={q.p} material={matGoutte} renderOrder={3}>
          <boxGeometry args={[q.s, q.s, q.s]} />
        </mesh>
      ))}
    </group>
  );
};

/** Sillage de bulles en coordonnées monde (elles restent là où le nageur est passé, puis montent). */
const Sillage: React.FC<{ f: number }> = ({ f }) => {
  const parts: { p: V3; s: number }[] = [];
  for (let t0 = Math.max(T8.nageDebut, f - 40); t0 <= Math.min(f, T8.jaillit - 1); t0++) {
    if (t0 % 3 !== 0) continue;
    const age = (f - t0) / 30;
    const o = pointA(sNage(t0));
    const s = 0.05 + 0.04 * hash2(t0, 1, 3);
    const y = o[1] + 0.3 + 1.1 * age + 0.6 * age * age;
    if (y > COUPE.surface - 0.1) continue;
    parts.push({ p: [o[0] + 0.15 * Math.sin(age * 6 + t0), y, o[2] + 0.4 + 0.3 * hash2(t0, 2, 3)], s: s * (1 + age) });
  }
  return (
    <group>
      {parts.map((q, i) => (
        <mesh key={i} position={q.p} material={matBulle} renderOrder={5}>
          <boxGeometry args={[q.s, q.s, q.s]} />
        </mesh>
      ))}
    </group>
  );
};

/** La famille dans la chambre : un qui dort roulé en boule, un qui grignote une brindille. */
const Famille: React.FC<{ f: number }> = ({ f }) => {
  const dort = PLACES_CHAMBRE[0];
  const mange = PLACES_CHAMBRE[1];
  // le mangeur lève la tête vers l'arrivant au moment du plouf, puis se remet à grignoter
  const regardeArrivee = f > T8.jaillit + 2 && f < T8.ebroue + 26;
  return (
    <group>
      {/* (v5) tête de 3/4 vers la caméra (visage endormi lisible) ; ramené de 0,2 bloc vers le centre : il tient entier dans le gros plan */}
      <Castor f={f - S08.from + 30} action="dortHutte" at={[dort.at[0] + 0.2, dort.at[1], dort.at[2]]} yaw={dort.yaw - 35} graine="dormeur" />
      <Castor f={f - S08.from} action="mangeBrindille" at={mange.at} yaw={mange.yaw + 15} graine="mangeur" cible={regardeArrivee ? [POSE[0], 17.8, POSE[2]] : undefined} />
    </group>
  );
};

/** Second castor : il file sous la glace vers l'entrée pendant le plan final (l'entrée sert « même sous la glace »). */
const Nageur2: React.FC<{ f: number }> = ({ f }) => {
  if (f < T8.nageur2Debut) return null;
  // il vient de la réserve (à droite) et atteint l'entrée un peu après la coupe : il nage encore à la dernière image
  const sA = (ff: number) => kf(ff, [[T8.nageur2Debut, 1.2], [S08.to + 8, S_ENTREE - 0.4, E.linear]]);
  const s = sA(f);
  const a = pointA(sA(f - 2)), b = pointA(sA(f + 2));
  const pos = pointA(s);
  const yaw = (Math.atan2(b[0] - a[0], b[2] - a[2]) * 180) / Math.PI;
  const tangage = (-Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2])) * 180) / Math.PI;
  const tau = s / 0.07;
  return (
    <SurEau>
      <group position={pos} rotation={[tangage * DEG, yaw * DEG, 0, 'YXZ']}>
        <group position={[0, -0.32, -avanceSousEau(tau)]}>
          <Castor f={tau} action="nageSousEau" graine="nageur2" surface={COUPE.surface - 1.4 - pos[1] + 0.32} />
        </group>
      </group>
    </SurEau>
  );
};

// ——— Caméra ———
// Un cadre = un point visé, une échelle (pixels par bloc au point visé), une plongée. Entre deux cadres,
// l'échelle est interpolée en logarithme (vitesse de zoom constante) et le point visé en ligne droite.
type Cadre = { c: V3; ppb: number; plongee: number; fov: number };
const camDe = (k: Cadre, bokeh = 0): Cam => {
  const d = H / (2 * k.ppb * Math.tan((k.fov * DEG) / 2));
  const p = k.plongee * DEG;
  return { pos: [k.c[0], k.c[1] + d * Math.sin(p), k.c[2] + d * Math.cos(p)], target: k.c, fov: k.fov, bokeh, focus: d };
};
const mixCadre = (a: Cadre, b: Cadre, t: number): Cadre => ({
  c: lerp3(a.c, b.c, t),
  ppb: Math.exp(lerp(Math.log(a.ppb), Math.log(b.ppb), t)),
  plongee: lerp(a.plongee, b.plongee, t),
  fov: lerp(a.fov, b.fov, t),
});

/**
 * Le cadre large de la coupe (la planche) : chambre au sec en haut à gauche, tunnel en diagonale, entrée sous
 * l'eau en bas (au-dessus des sous-titres), lac profond et réserve de branches à droite.
 * Ouverture : cadre serré sur le nageur au large (toute la hauteur d'eau, de la surface au fond : « un lac
 * assez profond »), qui le suit et s'élargit jusqu'à la planche.
 */
const Z_TRANCHE = COUPE.sz;
const PPB_NAGE = 140; // (revue v4 : 100 → 140, le nageur passe de 16 % à ~22 % de la largeur)
const CADRE_HUTTE: Cadre = { c: [20.2, 10.9, Z_TRANCHE], ppb: 61, plongee: 3, fov: 30 };
/** Gros plan de la chambre : la famille au sec remplit la largeur. */
// (v5 : 300 → 280 px/bloc et visée 0,05 bloc à gauche : à 300, le dormeur ET la queue de l'arrivant étaient coupés par les bords)
const CADRE_CHAMBRE: Cadre = { c: [14.8, 17.22, COUPE.HZ - 1], ppb: 280, plongee: 9, fov: 34 };
/** Arrivée dans la chambre : un peu plus large et décalé vers le trou du plancher (on le voit jaillir de l'eau). */
const CADRE_ARRIVEE: Cadre = { c: [16.8, 17.1, COUPE.HZ - 1], ppb: 235, plongee: 9, fov: 34 };
/** Cadre large d'hiver : un peu plus plongeant (on voit le dessus de la glace filer vers la rive du fond). */
const CADRE_HIVER: Cadre = { c: [20.0, 11.2, Z_TRANCHE], ppb: 60, plongee: 9, fov: 30 };

const cadreS08 = (f: number): { k: Cadre; chambre: number } => {
  // 1) du nageur (suivi serré) à la planche entière, puis lente poussée (le cadre vit sans jamais se figer)
  const pn = posLisse(Math.min(f, T8.cadreHutte), 4);
  // le nageur est à droite du centre (de l'air devant lui) ; ce décalage garde aussi le bord droit du décor
  // hors champ (au fond de la maquette, le champ s'élargit de 70 %)
  const nage: Cadre = { c: [pn[0] - 1.6, 10.9, Z_TRANCHE], ppb: PPB_NAGE, plongee: 3, fov: 30 };
  const u = E.inOut(clamp01((f - S08.from - 4) / (T8.cadreHutte - S08.from - 4)));
  const large = mixCadre(nage, CADRE_HUTTE, u);
  large.ppb *= 1 + 0.03 * clamp01((f - T8.cadreHutte) / 30);
  // 3) cadre d'hiver : très léger recul continu jusqu'à la coupe
  const hiver: Cadre = { ...CADRE_HIVER, ppb: CADRE_HIVER.ppb * (1 - 0.0012 * Math.max(0, f - T8.reculFin)) };
  // 2) gros plan de la chambre : le cadre accompagne le bond (du trou du plancher à la litière) en se resserrant
  //    sur la famille, puis dérive à peine
  const suit = E.inOut(clamp01((f - T8.jaillit - 1) / (T8.atterrit + 5 - T8.jaillit)));
  const chambre = mixCadre(CADRE_ARRIVEE, CADRE_CHAMBRE, suit);
  chambre.ppb *= 1 + 0.0025 * Math.max(0, f - T8.atterrit - 5);
  const w = kf(f, [
    [T8.pousseeDebut, 0],
    [T8.pousseeFin, 1, E.inOut],
    [T8.reculDebut, 1],
    [T8.reculFin, 0, E.inOut],
  ]);
  return { k: mixCadre(f < T8.reculDebut ? large : hiver, chambre, w), chambre: w };
};

export function camS08(f: number): Cam {
  const { k, chambre } = cadreS08(f);
  return camDe(k, 1.6 * chambre); // murs de la chambre flous derrière la famille
}

/** Avancement de l'hiver (0 automne → 1 hiver). */
export const hiverS08 = (f: number) => kf(f, [[T8.hiverDebut, 0], [T8.hiverFin, 1, (t) => t * (1.4 - 0.4 * t)]]);

/** Point visé par les étiquettes : jamais plus bas que le haut de la bande des sous-titres. */
export const ENTREE_Y_MAX = 1150;
/** Point visé par ENTRÉE : la bouche du tunnel côté lac ; par GLACE : la glace à droite de la hutte, au bord de la tranche. */
const P_ENTREE: V3 = [ENTREE_TUNNEL[0] + 0.9, ENTREE_TUNNEL[1] + 0.1, Z_TRANCHE];
const P_GLACE: V3 = [26.5, COUPE.EAU - 0.5, Z_TRANCHE];

/** Ombre du bas du cadre : commence sous l'entrée du tunnel, pleine sous la bande des sous-titres. */
const OMBRE_BAS = { haut: 1180, plein: 1440, force: 0.82 }; // (revue v4) terre, gravier et socle fondent au noir sous les sous-titres

export const PlanCoupe: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS08(f);
  const hiver = hiverS08(f);
  // étiquettes qui suivent la 3D
  const pEntree = project(cam, P_ENTREE, W, H);
  const entreeLisible = pEntree.visible && pEntree.y <= ENTREE_Y_MAX;
  const pGlace = project(cam, P_GLACE, W, H);
  const glaceLisible = pGlace.visible && pGlace.x < W - 120 && pGlace.y <= ENTREE_Y_MAX;
  // panneaux gardés dans la zone utile (marges : 260 px à gauche, 250 px à droite)
  const dxDans = (x: number, voulu: number) => Math.min(W - 250, Math.max(260, x + voulu)) - x;
  // et toujours au-dessus de la bande des sous-titres (centre du panneau ≤ 1020)
  const dyDans = (y: number, voulu: number) => Math.min(voulu, 1020 - y);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={W} height={H} cam={cam} look={lookCoupe(hiver)} frame={f} {...OMBRES_COUPE}>
        <CoupeHutte f={f} saison="automne" transitionHiver={hiver} />
        <Famille f={f} />
        <Nageur f={f} />
        <Nageur2 f={f} />
        <Sillage f={f} />
        <Gouttes f={f} />
      </Stage>
      {/* le bas du cadre (terre sous le lac, socle, base de la hutte) s'efface dans l'ombre : l'œil reste sur la
          partie utile et les sous-titres se détachent */}
      <AbsoluteFill style={{ background: `linear-gradient(to bottom, rgba(12,9,16,0) ${OMBRE_BAS.haut}px, rgba(12,9,16,${OMBRE_BAS.force}) ${OMBRE_BAS.plein}px, rgba(12,9,16,${OMBRE_BAS.force + 0.12}) ${H}px)` }} />
      {/* l'étiquette ENTRÉE n'existe que si le point visé est au-dessus des sous-titres (aucun trait ne croise la ligne) */}
      {entreeLisible ? (
        <>
          <Etiquette f={f} x={pEntree.x} y={pEntree.y} dx={dxDans(pEntree.x, 40)} dy={dyDans(pEntree.y, -190)} taille={54} texte="ENTRÉE" couleur="#FFFFFF" debut={T8.etiquetteEntree} fin={T8.etiquetteEntreeFin} />
          <Etiquette f={f} x={pEntree.x} y={pEntree.y} dx={dxDans(pEntree.x, 40)} dy={dyDans(pEntree.y, -190)} taille={54} texte="ENTRÉE" couleur="#FFFFFF" debut={T8.etiquetteEntree2} />
        </>
      ) : null}
      {glaceLisible ? <Etiquette f={f} x={pGlace.x} y={pGlace.y} dx={dxDans(pGlace.x, -30)} dy={dyDans(pGlace.y, -180)} taille={54} texte="GLACE" couleur="#BDEBFF" debut={T8.etiquetteGlace} /> : null}
    </AbsoluteFill>
  );
};
