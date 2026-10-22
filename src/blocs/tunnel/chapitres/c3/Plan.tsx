import React from 'react';
import * as THREE from 'three';
import { AbsoluteFill } from 'remotion';
import { E, bump, kf, wobble } from '../../../../anim/motion';
import { Cam, V3, camKeys } from '../../../kit/camera';
import { hash2 } from '../../../kit/noise';
import { mixCouleur } from '../../../kit/saisons';
import { Look, Stage } from '../../../kit/Stage';
import { GESTES as G, LUMIERE_MONDO, MondoGuide, extraitVoix } from '../../../marque';
import type { Geste, MondoGuideProps } from '../../../marque';
import { Humain } from '../../../persos/Humain';
import type { Etape } from '../../../persos/Humain';
import { LOOK_TUNNEL, Tunnel, chaleurTunnel, couleurStrate } from '../../decors/index';
import { CompteurVitesse, EtiquettePoids } from '../../habillage/index';
import { MedaillonCoupe } from '../../objets/index';
import { H, SHOTS, W, ligne, motDe } from '../../timing';
import { ARRET, CENTRE, CLAQUE, FREINE, RELANCE, VITESSE_MAX, clamp, etatChute } from './courbe';

// LA CHUTE À TRAVERS LA TERRE (S06, S07, S08) : un seul décor, une seule courbe (c3/courbe.ts).
//   S06 : il tombe tête en bas, les strates défilent de plus en plus vite, le compteur claque à 28 000 KM/H ;
//   S07 : sans coupe, la caméra recule et tout se suspend au centre blanc doré : il se retourne, « 0 KG », Mondo
//         flotte et court après sa lune ; sur « Mais tu fonces » tout repart d'un coup, vers le HAUT ;
//   S08 : coupe en contre-plongée : tête en haut, il ralentit, le ciel étoilé s'ouvre au-dessus de lui.
// Le voyageur orange est détaché des parois chaudes par une ombre douce sur la paroi du fond et par ses propres lampes.

const S6 = SHOTS.S06, S7 = SHOTS.S07, S8 = SHOTS.S08;
const L07 = ligne('L07');

// ——— les instants (images GLOBALES) ———
/** Mondo entre en flottant */
const MONDO = S7.from + 6;
/** sa lune part à la dérive… */
const DERIVE = motDe('L07', 'tu') - 2;
/** …il la rattrape juste avant la relance */
const RATTRAPE = RELANCE - 8;
/** « 0 KG » */
const POIDS = motDe('L07', 'plus') - 2;
/** le ciel étoilé s'ouvre en haut du conduit */
const CIEL = S8.to - 40;

export const T3 = { claque: CLAQUE, centre: CENTRE, relance: RELANCE, freine: FREINE, arret: ARRET, mondo: MONDO, derive: DERIVE, rattrape: RATTRAPE, poids: POIDS, ciel: CIEL };

// ——— le voyageur ———
const DEBUT_APESANTEUR = CENTRE + 2;
const SUITE: Etape[] = [
  { de: 0, action: 'chute' },
  { de: DEBUT_APESANTEUR - S6.from, action: 'apesanteur', fondu: 10, cles: { tour: RELANCE - DEBUT_APESANTEUR - 7, decolle: 9, rattrape: RELANCE - DEBUT_APESANTEUR - 24 } },
  { de: RELANCE - 3 - S6.from, action: 'remonte', fondu: 7 },
];

/** centre du corps du voyageur (monde) */
export function voyageurAt(f: number): V3 {
  const e = etatChute(f);
  // S06 : il tombe dans le cadre par le haut, puis ballotte de plus en plus
  const entree = kf(f, [[S6.from, 3.4], [S6.from + 9, -0.12, E.out], [S6.from + 16, 0, E.inOut]]);
  const ballotte = 0.04 + 0.07 * e.elan;
  let x = ballotte * Math.sin(f * 0.37) + 0.5 * ballotte * Math.sin(f * 0.83 + 1);
  let y = entree + ballotte * Math.sin(f * 0.51 + 2);
  if (f >= CENTRE) {
    // le centre : il dérive lentement ; à la relance il se ramasse puis part comme un bouchon
    const calme = kf(f, [[CENTRE, 0], [CENTRE + 14, 1, E.out], [RELANCE - 2, 1], [RELANCE + 4, 0, E.out]]);
    x = x * (1 - calme) + calme * 0.16 * Math.sin((f - CENTRE) * 0.045 + 0.4);
    y = y * (1 - calme) + calme * (0.1 * Math.sin((f - CENTRE) * 0.06) + 0.12);
    y += kf(f, [[RELANCE - 4, 0], [RELANCE, -0.26, E.out], [RELANCE + 6, 1.05, E.out], [RELANCE + 20, 0.35, E.inOut], [S7.to, 0.2, E.inOut]]);
  }
  if (f >= S8.from) {
    x = (0.03 + 0.05 * e.elan) * Math.sin(f * 0.31);
    y = 0.12 + (0.03 + 0.05 * e.elan) * Math.sin(f * 0.47) + kf(f, [[CIEL, 0], [S8.to, 0.55, E.inOut]]);
  }
  return [x, y, 0];
}

/** étirement vertical du corps (1 = normal) */
const etire = (f: number) =>
  1 + 0.12 * bump(f, S6.from, S6.from + 12) - 0.1 * bump(f, RELANCE - 5, RELANCE + 1) + 0.2 * bump(f, RELANCE, RELANCE + 12) + 0.04 * Math.sin(f * 0.9) * etatChute(f).elan;

// ——— les caméras (x = 0 toujours ; z entre 4 et 8) ———
const CHUTE0: Cam = { pos: [0, -0.4, 4.9], target: [0, -0.62, 0], fov: 56 };
const CHUTE1: Cam = { pos: [0, -0.5, 4.4], target: [0, -0.62, 0], fov: 56 };
const CENTRE0: Cam = { pos: [0, -0.3, 5.7], target: [0, -0.42, 0], fov: 50 };
const CENTRE1: Cam = { pos: [0, -0.25, 5.4], target: [0, -0.4, 0], fov: 50 };
const RELANCE1: Cam = { pos: [0, -0.7, 5.2], target: [0, 0.1, 0], fov: 57 };
const MONTE0: Cam = { pos: [0, -1.7, 5.0], target: [0, -0.02, 0], fov: 56 };
const MONTE1: Cam = { pos: [0, -1.9, 4.8], target: [0, 0.05, 0], fov: 56 };
const MONTE2: Cam = { pos: [0, -2.5, 4.5], target: [0, 0.8, 0], fov: 58 };

export function camC3(f: number): Cam {
  const c =
    f < S8.from
      ? camKeys(f, [[S6.from, CHUTE0], [CLAQUE, CHUTE1, E.linear], [CENTRE - 2, CHUTE1], [CENTRE + 16, CENTRE0, E.out], [RELANCE - 2, CENTRE1, E.linear], [RELANCE + 9, RELANCE1, E.out], [S7.to, RELANCE1]])
      : camKeys(f, [[S8.from, MONTE0], [CIEL, MONTE1, E.linear], [S8.to, MONTE2, E.inOut]]);
  // secousse : d'autant plus forte qu'il va vite, coup à la relance (la caméra reste à x = 0, c'est la visée qui tremble)
  const e = etatChute(f);
  const amp = 0.035 * e.elan * e.elan + (f >= RELANCE ? 0.09 * Math.exp(-(f - RELANCE) / 5) : 0);
  const dx = amp * (Math.sin(f * 2.3) + 0.5 * Math.sin(f * 5.1 + 1)), dy = amp * (Math.cos(f * 1.9 + 0.5) + 0.5 * Math.sin(f * 4.3));
  return { ...c, target: [c.target[0] + dx, c.target[1] + dy, c.target[2]], pos: [0, c.pos[1] + 0.5 * dy, c.pos[2]] };
}

// ——— ce qui détache le voyageur des parois ———
let matOmbre: THREE.ShaderMaterial | null = null;
const geoPlan = new THREE.PlaneGeometry(1, 1);
/** Ombre douce sur la paroi du fond, derrière le voyageur : la roche chaude s'assombrit au centre du cadre. */
const OmbreFond: React.FC<{ at: V3; force: number; large?: number; haut?: number }> = ({ at, force, large = 3.6, haut = 5.4 }) => {
  matOmbre ??= new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { force: { value: 0.5 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader:
      'uniform float force; varying vec2 vUv; void main(){ float r = length((vUv - 0.5) * 2.0); float a = smoothstep(1.0, 0.18, r); gl_FragColor = vec4(0.10, 0.035, 0.02, force * a * a); }',
  });
  matOmbre.uniforms.force.value = force;
  return <mesh geometry={geoPlan} material={matOmbre} position={[at[0] * 0.8, at[1] * 0.8, -1.02]} scale={[large, haut, 1]} renderOrder={1} />;
};

const geoCube = new THREE.BoxGeometry(1, 1, 1);
let matFilet: THREE.MeshBasicMaterial | null = null;
const N_FILETS = 14;
/** Gros traits de vitesse le long des parois : ils filent dans le sens du défilement, plus longs quand il va vite. */
const Filets: React.FC<{ defile: number; elan: number; couleur: string }> = ({ defile, elan, couleur }) => {
  matFilet ??= new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, fog: false });
  matFilet.color.set(mixCouleur(couleur, '#ffffff', 0.75));
  matFilet.opacity = 0.75 * clamp((elan - 0.12) / 0.5);
  if (elan < 0.13) return null;
  return (
    <>
      {Array.from({ length: N_FILETS }, (_, i) => {
        const cote = i % 2 ? 1 : -1;
        const x = cote * (0.82 + 0.6 * hash2(i, 1, 97)), z = -1.0 + 1.5 * hash2(i, 2, 97);
        const L = (0.5 + 2.4 * elan) * (0.6 + 0.8 * hash2(i, 3, 97));
        const y = ((((hash2(i, 4, 97) * 11 + defile * (1.7 + 0.8 * hash2(i, 5, 97))) % 11) + 11) % 11) - 5.5;
        return <mesh key={i} geometry={geoCube} material={matFilet!} position={[x, y, z]} scale={[0.07, L, 0.04]} renderOrder={3} />;
      })}
    </>
  );
};

let matsEclat: THREE.MeshBasicMaterial[] | null = null;
const N_ECLATS = 22;
/** Gros éclats dorés qui flottent dans le noyau et la graine (ils meublent le bas du cadre et donnent l'échelle de la suspension). */
const Eclats: React.FC<{ f: number; defile: number; force: number }> = ({ f, defile, force }) => {
  matsEclat ??= ['#fff7c8', '#ffd24a', '#ffffff'].map((c) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.5), fog: false, toneMapped: false }));
  if (force < 0.02) return null;
  return (
    <>
      {Array.from({ length: N_ECLATS }, (_, i) => {
        if (hash2(i, 9, 113) > force) return null;
        const cote = i % 2 ? 1 : -1, bas = i % 3 !== 0;
        const x = cote * (0.55 + 0.85 * hash2(i, 1, 113)) + 0.08 * Math.sin(f * 0.05 + i);
        const z = -0.9 + 2.2 * hash2(i, 2, 113);
        const y0 = bas ? -4.6 + 2.6 * hash2(i, 3, 113) : -2 + 5 * hash2(i, 3, 113);
        const y = ((((y0 + 5 + f * (0.006 + 0.012 * hash2(i, 4, 113)) + defile * 0.6) % 10) + 10) % 10) - 5;
        const s = 0.1 + 0.16 * hash2(i, 5, 113);
        return <mesh key={i} geometry={geoCube} material={matsEclat![i % 3]} position={[x, y, z]} scale={s} rotation={[f * 0.02 + i, f * 0.027 + 2 * i, i]} />;
      })}
    </>
  );
};

// ——— Mondo (moment 3) : il flotte, sa lune part à la dérive, il la rattrape, puis suit le voyageur, bouche bée ———
/** apesanteur : il ballotte et penche doucement ; sa lune s'en va en tournoyant, il s'étire pour la rattraper */
const flotte: Geste = (c) => {
  const t = c.f - MONDO;
  const k = kf(c.f, [[DERIVE, 0], [RATTRAPE - 6, 1, E.inOut], [RATTRAPE, 1.06, E.linear], [RATTRAPE + 6, 0, E.inOut]]);
  const saisit = bump(c.f, RATTRAPE - 5, RATTRAPE + 7);
  const calme = c.f < RELANCE ? 1 : Math.exp(-(c.f - RELANCE) / 6);
  return {
    dep: [0.05 * Math.sin(t * 0.07) * calme + 0.2 * saisit, 0.08 * Math.sin(t * 0.09 + 1) * calme + 0.16 * saisit, 0],
    roulis: (9 * Math.sin(t * 0.06 + 0.5) - 14 * saisit) * calme,
    tangage: -4 * Math.sin(t * 0.05) * calme,
    ecrase: 0.14 * saisit + wobble(c.f, RATTRAPE + 6, -0.1, 3, 7),
    lune: k > 0.001 ? { local: [9.6 + 15 * k, 8.8 + 13 * k + 1.2 * Math.sin(t * 0.3), 10.6 - 2 * k], poids: clamp(k * 5), rot: [40 * k, 60 * k, 150 * k] } : undefined,
    regard: c.f >= DERIVE + 12 && c.f < RATTRAPE + 4 ? [1, 1] : undefined,
    expression: c.f >= DERIVE + 12 && c.f < RATTRAPE ? 'surpris' : c.f >= RATTRAPE && c.f < RELANCE ? 'joie' : undefined,
  };
};

const propsMondo = (f: number): MondoGuideProps => ({
  f,
  cam: camC3,
  depuis: S6.from,
  retard: 0.35,
  ecran: { x: 185, y: 985, largeur: 255, distance: 3 },
  voix: extraitVoix(L07, 0, 'rien'),
  verve: 0.6,
  lumiere: LUMIERE_MONDO.soir,
  ombre: false,
  gestes: [
    G.surgir({ a: MONDO, coucou: false, de: [-1.7, -0.5, 0] }),
    flotte,
    G.sursauter({ a: RELANCE + 1, force: 1, expression: null }),
    G.regarder({ debut: RELANCE + 1, fin: S7.to + 10, vers: [0, 1] }),
    G.exprimer({ debut: RELANCE + 1, fin: S7.to + 10, expression: 'choque', regard: [0, 1] }),
  ],
});

// ——— le plan ———
export const PlanChute: React.FC<{ f: number }> = ({ f }) => {
  const e = etatChute(f);
  const cam = camC3(f);
  const at = voyageurAt(f);
  const p = e.profondeur, ch = chaleurTunnel(p), coul = couleurStrate(p);
  const base = LOOK_TUNNEL(p);
  const look: Look = { ...base, vignette: 0.5, bloom: (base.bloom ?? 0.3) * 0.85, exposure: (base.exposure ?? 1) * (1 - 0.06 * ch) };
  const sy = etire(f), sx = 1 / Math.sqrt(sy);
  const haut = f >= S8.from;
  const bout = haut ? kf(f, [[CIEL - 6, 22], [S8.to, 3.3, E.out]]) : null;
  const ciel = haut ? kf(f, [[CIEL, 0], [S8.to - 8, 1, E.inOut]]) : 0;
  const humeur = kf(f, [[S6.from + 20, 0], [S6.from + 46, 1, E.inOut]]);
  const frein = kf(f, [[S8.from + 6, 0], [S8.to - 6, 1, E.inOut]]);
  const eclair = f >= RELANCE ? 0.55 * Math.exp(-(f - RELANCE) / 2.2) : 0;
  const medaillon = kf(f, [[S6.from + 4, 0], [S6.from + 11, 1, E.outBack]]);
  return (
    <AbsoluteFill style={{ background: '#1a0d08' }}>
      <Stage width={W} height={H} cam={cam} look={look} frame={f} shadowSize={6}>
        <Tunnel profondeur={p} defile={e.defile} vitesse={e.elan} f={f} bout={bout} lampes={false} />
        <OmbreFond at={at} force={0.58 + 0.3 * ch} />
        <Eclats f={f} defile={e.defile} force={clamp((ch - 0.55) / 0.3)} />
        <Filets defile={e.defile} elan={e.elan} couleur={coul} />
        {/* ses lampes à lui : une clé blanche de face (l'orange reste orange, le casque blanc), la paroi ne le teinte qu'un peu */}
        <pointLight position={[-1.7, 1.1, 3.4]} color="#fff6ea" intensity={1.55} decay={0} />
        <pointLight position={[1.6, -0.8, 2.8]} color={mixCouleur(coul, '#ffffff', 0.55)} intensity={0.6 + 0.15 * ch} decay={0} />
        <pointLight position={[0, 0.6, -1.1]} color={mixCouleur(coul, '#ffffff', 0.25)} intensity={0.7 + 0.5 * ch} decay={0} />
        {ciel > 0 ? <pointLight position={[0, 4.5, 0.6]} color="#a9c6ff" intensity={2.4 * ciel} decay={0} /> : null}
        <group position={at} scale={[sx, sy, sx]}>
          <Humain f={f - S6.from} sequence={SUITE} tenue="voyageur" at={[0, 0, 0]} humeur={humeur} frein={frein} graine="zoe" />
        </group>
        {f >= S7.from && f < S8.from ? <MondoGuide {...propsMondo(f)} /> : null}
      </Stage>
      {eclair > 0.01 ? <AbsoluteFill style={{ background: '#fff6d8', opacity: eclair }} /> : null}
      <MedaillonCoupe f={f} t={p} taille={196} x={52} y={232} apparition={medaillon} />
      {f < S8.from ? (
        <CompteurVitesse f={f} valeur={e.vitesse} max={VITESSE_MAX} debut={S6.from + 5} claque={CLAQUE} x={612} y={306} px={9} />
      ) : (
        <CompteurVitesse f={f} valeur={e.vitesse} max={VITESSE_MAX} sortie={ARRET + 4} x={612} y={306} px={9} />
      )}
      <EtiquettePoids f={f} x={800} y={1160} debut={POIDS} fin={RELANCE - 3} px={11} />
    </AbsoluteFill>
  );
};
