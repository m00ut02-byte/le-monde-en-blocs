import React from 'react';
import * as THREE from 'three';
import { AbsoluteFill } from 'remotion';
import { Look, Stage } from '../../../kit/Stage';
import { Cam, dist, project, V3 } from '../../../kit/camera';
import { VoxelWorld, worldMaterials } from '../../../kit/World';
import { brancherEau } from '../../../kit/matieres';
import { AUTOMNE, cycleSaisons, soleil } from '../../../kit/saisons';
import { E, kf, wobbleCos } from '../../../../anim/motion';
import { Castor } from '../../../castor/Castor';
import { CREST, CX, DAM_BEND, DAM_X0, DAM_X1, DAM_ZC, damZ, SX, SZ, TINT } from '../../../castor/monde';
import { COULEURS, CompteurAnnees } from '../../habillage/ui';
import { H, W } from '../../timing';
import { S09, T9 } from './minutage';
import { BASE_BARRAGE, getAccelere, NIVEAU_1980, NIVEAU_PLEIN, niveauLac, nombreTroncons, rangDeX } from './mondeAccelere';

// Plan S09 : l'accéléré 1980 → 1990 sur le monde du test (remontage voix ElevenLabs, 10/10/2026).
//  « En 1980, il n'existait pas » : le compteur éclot sur « 1980 » ; la vallée sans barrage (prairie humide,
//     ruisseau) ; le tracé fantôme du futur barrage se dessine d'une rive à l'autre ;
//  « 10 ans plus tard, il était là » : le compteur roule, les saisons défilent, le barrage pousse tronçon par
//     tronçon pendant que la caméra recule ; sur « il était là » le barrage est COMPLET, d'un bout à l'autre
//     dans le cadre, le lac est plein, 1990 claque sur « là » ;
//  « Bâti par des générations de castors » : la caméra plonge au pied du barrage, côté lac ; l'ancien est là,
//     le deuxième éclot sur « des », le petit sur « générations » : les trois générations côte à côte, trois
//     tailles, les pattes au ras de l'eau (le bas de l'image est le lac, plus une crête brune) ; sur
//     « castors » ils regardent la caméra et le petit saute.

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// ——— Temps du monde ———
/** avancement du barrage (0 → 1) */
export const avanceBarrage = (f: number) => clamp01((f - T9.barrageDebut) / (T9.barrageFin - T9.barrageDebut));
/** image où le tronçon de rang r (sur n) apparaît : la pousse accélère puis ralentit au bout */
export function popTroncon(r: number, n: number): number {
  const u = n <= 1 ? 0 : r / (n - 1);
  // inverse d'un easing doux : régulier au milieu, un peu plus lent aux extrémités
  const v = 0.5 - Math.sin(Math.asin(1 - 2 * u) / 3);
  return Math.round(T9.barrageDebut + v * (T9.barrageFin - T9.barrageDebut));
}
/** niveau du lac (y du dernier bloc d'eau, continu) */
export const niveauA = (f: number) => (f < T9.lacDebut ? NIVEAU_1980 : kf(f, [[T9.lacDebut, NIVEAU_1980 + 1], [T9.lacFin, NIVEAU_PLEIN, E.inOut]]));
/**
 * Moment de l'année (0 hiver, 0,25 printemps, 0,5 été, 0,75 automne) : de l'automne 1980, les saisons
 * défilent à vitesse régulière (deux hivers, pas de clignotement) ; le barrage complet (« il était là »)
 * tombe en plein été (le barrage et le lac se lisent le mieux) ;
 * l'été tient pendant la plongée (une plongée dans la neige ne se lisait pas), puis l'été glisse vers
 * l'automne doré sur les générations.
 */
export const anneeA = (f: number) =>
  kf(f, [
    [T9.saisonsDebut, 0.75],
    [T9.barrageFin, 2.5, E.linear],
    [T9.plongeeDebut, 2.5],
    // (revue v4) l'automne doré est atteint quand le trio apparaît, pas 10 images avant la coupe
    [T9.plongeeFin, 2.75, E.inOut],
  ]);
/** Ambiance de l'image f : neige et glace plafonnées (vue de haut, l'hiver ne doit pas tout blanchir). */
/** Soleil des générations (azimut, hauteur en degrés ; azimut 0 = +Z, côté lac / caméra). */
export const SOLEIL_GENERATIONS: [number, number] = [50, 12];

export function lookS09(f: number, distCam: number): Look {
  const base = f <= T9.saisonsDebut || f >= T9.saisonsFin ? AUTOMNE : cycleSaisons(anneeA(f));
  // générations (v3) : pendant la plongée, le soleil tourne vers le côté lac (côté caméra) : la face amont et
  // les visages des castors sont éclairés de 3/4 au lieu d'une dalle à l'ombre dans le tiers bas
  const w = E.inOut(clamp01((f - T9.plongeeDebut) / (T9.plongeeFin - T9.plongeeDebut)));
  const sd = soleil(SOLEIL_GENERATIONS[0], SOLEIL_GENERATIONS[1]);
  const sunDir: V3 = w > 0 ? [lerp(base.sunDir[0], sd[0], w), lerp(base.sunDir[1], sd[1], w), lerp(base.sunDir[2], sd[2], w)] : base.sunDir;
  return {
    ...base,
    sunDir,
    neige: Math.min(0.72, base.neige ?? 0),
    glace: Math.min(0.8, base.glace ?? 0),
    // brume repoussée selon la distance de la caméra (la vue d'ensemble reste nette) ; en bas, sur les générations,
    // brume proche et dorée (revue v4 : le fond net et saturé faisait « jeu », pas « film »)
    // (v5 : 14/70 noyait tout le fond dans un aplat beige ; 20/140 garde le marais et la forêt en silhouettes dorées)
    fogNear: lerp(Math.max(base.fogNear, distCam * 0.9), 20, w * w * w),
    fogFar: lerp(Math.max(base.fogFar, distCam * 3.4), 140, w * w * w),
  };
}

/** Tronçons du barrage : chacun apparaît avec un pop (monte depuis sa base, dépasse, se tasse). */
const Barrage: React.FC<{ f: number }> = ({ f }) => {
  const { troncons } = getAccelere();
  const mat = worldMaterials().solid;
  const n = troncons.length;
  return (
    <group>
      {troncons.map((t) => {
        const a = popTroncon(t.rang, n);
        if (f < a) return null;
        const k = f - a;
        const sy = k >= 9 ? 1 + wobbleCos(f, a + 9, 0.0, 1, 1) : kf(k, [[0, 0.05], [5, 1.14, E.out], [9, 1, E.inOut]]);
        const sxz = k >= 9 ? 1 : kf(k, [[0, 0.8], [5, 0.97, E.out], [9, 1]]);
        return (
          <group key={t.rang} position={[t.x0 + 0, BASE_BARRAGE, t.z0]} scale={[sxz, sy, sxz]}>
            <mesh geometry={t.geo} material={mat} position={[0, -BASE_BARRAGE, 0]} castShadow receiveShadow />
          </group>
        );
      })}
    </group>
  );
};

/**
 * Front de l'eau : la cuvette est plate, le lac la noierait d'un coup. L'eau « remonte » donc depuis le
 * barrage vers l'amont : on ne garde que l'eau à moins de `uFront` blocs de l'axe (arqué) du barrage,
 * avec un bord irrégulier par blocs, pendant que le niveau monte.
 */
export const frontLac = (f: number) => kf(f, [[T9.lacDebut, -2], [T9.lacDebut + 0.7 * (T9.lacFin - T9.lacDebut), 190, (t) => E.inOut(t) * 0.5 + t * 0.5]]);
const U_FRONT = { value: 1000 };
let matLac: THREE.MeshStandardMaterial | null = null;
/** matériau d'eau du kit, cloné pour lui seul (front), mêmes réglages partagés (look.eau, vagues, gel) */
function materiauLac() {
  if (!matLac) {
    const m = worldMaterials().water.clone();
    brancherEau(m);
    const kit = m.onBeforeCompile;
    m.onBeforeCompile = (shader, renderer) => {
      kit(shader, renderer);
      shader.uniforms.uFront = U_FRONT;
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', 'uniform float uFront;\nvoid main() {')
        .replace(
          'float eauOmbre = 1.0;',
          `float eauOmbre = 1.0;
  {
    vec2 cel = floor(vEauW.xz);
    float u = (cel.x + 0.5 - ${CX.toFixed(1)}) / 118.0;
    float axe = ${DAM_ZC.toFixed(1)} + ${DAM_BEND.toFixed(1)} * u * u;
    float bord = (kitNoise(cel * 0.09) - 0.5) * 22.0 + (kitNoise(cel * 0.35 + 3.0) - 0.5) * 6.0;
    if (cel.y + 0.5 - axe > uFront + bord) discard;
  }`,
        );
    };
    m.customProgramCacheKey = () => 'c4-lac-front-v1';
    matLac = m;
  }
  return matLac;
}

/** L'eau du lac au niveau voulu (maillage du niveau entier supérieur, glissé vers le bas). */
const Lac: React.FC<{ f: number }> = ({ f }) => {
  const L = niveauA(f);
  const n = Math.min(NIVEAU_PLEIN, Math.max(NIVEAU_1980, Math.ceil(L - 1e-6)));
  const m = niveauLac(n);
  const dy = Math.min(0, L - n);
  U_FRONT.value = f < T9.lacDebut ? 1000 : frontLac(f);
  return <mesh geometry={m.geo} material={materiauLac()} position={[m.x0, dy, m.z0]} receiveShadow renderOrder={1} />;
};

// ——— Les trois générations, au pied du barrage côté lac ———
// Ils sont sur la marche amont du barrage (un bloc sous la crête, un bloc au-dessus de l'eau) : derrière eux
// le mur de boue de la crête éclairé par le soleil, sous leurs pattes un seul bloc de barrage puis le lac.
const Z_MARCHE = (x: number) => Math.floor(damZ(x) + 2) + 0.56;
const surMarche = (x: number): V3 => [x, CREST, Z_MARCHE(x)];
export const POS_ANCIEN = surMarche(209.08);
export const POS_PARENT = surMarche(210.04);
export const POS_PETIT = surMarche(210.86);
/** tailles finales : trois générations bien distinctes */
export const TAILLES_GENERATIONS = { ancien: 1.12, parent: 0.88, petit: 0.62 };

const matEtincelle = new THREE.MeshBasicMaterial({ color: '#ffe27a', toneMapped: false });
/** Petite gerbe d'étincelles en blocs à l'éclosion d'un castor. */
const Etincelles: React.FC<{ f: number; t0: number; at: V3; graine: number }> = ({ f, t0, at, graine }) => {
  const k = f - t0;
  if (k < 0 || k > 12) return null;
  const u = k / 12;
  return (
    <group position={[at[0], at[1] + 0.35, at[2] + 0.25]}>
      {Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * Math.PI * 2 + graine;
        const r = (0.35 + 0.1 * ((i * 7 + graine * 3) % 5)) * E.out(u) * 1.5;
        const c = 0.09 * (1 - u * u);
        return (
          <mesh key={i} position={[Math.cos(a) * r, Math.sin(a) * r * 0.9 + 0.25 * u, 0.1]} material={matEtincelle} rotation={[0, 0, a + u * 2]}>
            <boxGeometry args={[c, c, c]} />
          </mesh>
        );
      })}
    </group>
  );
};

/** éclosion : rien → dépasse → se tasse → en place */
const eclot = (f: number, t0: number) => (f < t0 ? 0 : kf(f - t0, [[0, 0.02], [5, 1.2, E.out], [9, 0.93, E.inOut], [13, 1, E.inOut]]));

const Generations: React.FC<{ f: number; cam: Cam }> = ({ f, cam }) => {
  if (f < T9.plongeeDebut) return null;
  const camPos = cam.pos;
  // lumière d'appoint côté caméra : les visages se détachent du mur de boue (même teinte que le pelage)
  const appoint = clamp01((f - (T9.plongeeFin - 8)) / 8);
  const p1 = eclot(f, T9.naissance1);
  const p2 = eclot(f, T9.naissance2);
  // regards : la caméra ; quand un plus jeune éclot, les aînés se tournent vers lui ; sur « castors », tous vers la caméra
  const vers = (p: V3): V3 => [p[0], p[1] + 0.4, p[2] + 0.2];
  const regardAines: V3 = f >= T9.saut - 3 ? camPos : f >= T9.naissance2 ? vers(POS_PETIT) : f >= T9.naissance1 && f < T9.naissance1 + 9 ? vers(POS_PARENT) : camPos;
  const rel = (c: V3, o: V3): V3 => [c[0] - o[0], c[1] - o[1], c[2] - o[2]];
  // saut de joie du petit sur « castors » : anticipation (écrasé), bond étiré, atterrissage amorti
  const k = f - T9.saut;
  const enLair = k >= 3 && k < 11;
  const uSaut = clamp01((k - 3) / 8);
  const ySaut = enLair ? 0.42 * Math.sin(Math.PI * uSaut) : 0;
  const sySaut = k < 0 ? 1 : k < 3 ? lerp(1, 0.8, k / 3) : enLair ? 1 + 0.16 * Math.sin(Math.PI * uSaut) : 1 - wobbleCos(f, T9.saut + 11, 0.18, 3.4, 7);
  const sxzSaut = 1 / Math.sqrt(sySaut);
  // l'ancien salue chaque éclosion d'un petit rebond du corps
  const hoche = wobbleCos(f, T9.naissance1 + 2, 0.05, 3, 6) + wobbleCos(f, T9.naissance2 + 2, 0.06, 3, 6);
  return (
    <group>
      <pointLight position={[210, CREST + 1.4, Z_MARCHE(210) + 2.5]} color="#ffe0b0" intensity={1.4 * appoint} distance={6} decay={1.6} />
      {/* l'ancien (le plus grand) */}
      <group position={POS_ANCIEN} scale={[1 + hoche * 0.5, 1 - hoche, 1 + hoche * 0.5]}>
        <Castor f={f - T9.plongeeDebut + 50} action="idle" taille={TAILLES_GENERATIONS.ancien} at={[0, 0, 0]} yaw={14} graine="ancien" cible={rel(regardAines, POS_ANCIEN)} />
      </group>
      {/* la deuxième génération : éclot sur « des », grandit jusqu'à sa taille pendant « générations » */}
      {p1 > 0 ? (
        <group position={POS_PARENT} scale={p1}>
          <Castor
            f={f - T9.naissance1}
            action="grandit"
            duree={T9.naissance2 - T9.naissance1 + 14}
            taille={TAILLES_GENERATIONS.parent}
            at={[0, 0, 0]}
            yaw={-2}
            graine="petit2"
            cible={rel(f >= T9.naissance2 && f < T9.saut - 3 ? vers(POS_PETIT) : camPos, POS_PARENT)}
          />
        </group>
      ) : null}
      {/* la troisième : éclot sur « générations », grandit un peu, saute sur « castors » */}
      {p2 > 0 ? (
        <group position={[POS_PETIT[0], POS_PETIT[1] + ySaut, POS_PETIT[2]]} scale={[p2 * sxzSaut, p2 * sySaut, p2 * sxzSaut]}>
          <Castor f={f - T9.naissance2} action="grandit" duree={T9.saut - T9.naissance2} taille={TAILLES_GENERATIONS.petit} at={[0, 0, 0]} yaw={-16} graine="bebe" cible={rel(camPos, POS_PETIT)} />
        </group>
      ) : null}
      <Etincelles f={f} t0={T9.naissance1} at={POS_PARENT} graine={1} />
      <Etincelles f={f} t0={T9.naissance2} at={POS_PETIT} graine={2} />
    </group>
  );
};

/**
 * Ceinture de forêt autour du monde : au cadre le plus large (barrage complet), un coin du monde entre dans
 * le champ ; au lieu du vide, on y voit un sol vert sombre (été), pris dans le vignettage.
 */
const matCeinture = new THREE.MeshStandardMaterial({ color: '#2c5527', roughness: 1, metalness: 0 });
const Ceinture: React.FC = () => {
  const L = 1600, h = 32;
  const pan = (x: number, z: number, lx: number, lz: number, k: string) => (
    <mesh key={k} position={[x, h - 20, z]} material={matCeinture} receiveShadow>
      <boxGeometry args={[lx, 40, lz]} />
    </mesh>
  );
  return (
    <group>
      {pan(-L / 2, SZ / 2, L, SZ + 2 * L, 'ouest')}
      {pan(SX + L / 2, SZ / 2, L, SZ + 2 * L, 'est')}
      {pan(SX / 2, -L / 2, SX, L, 'sud')}
      {pan(SX / 2, SZ + L / 2, SX, L, 'nord')}
    </group>
  );
};

// ——— Caméra ———
/**
 * Grand plan en hauteur. D'abord de 3/4 sur la vallée de 1980 (lente avancée) ; pendant que le barrage pousse,
 * la caméra recule et se redresse : sur « il était là » l'arc entier tient dans le cadre, d'une rive à l'autre.
 */
const camHaut = (f: number): Cam => {
  const u1 = clamp01((f - S09.from) / (T9.roule - S09.from));
  const u2 = E.inOut(clamp01((f - T9.roule) / (T9.barrageFin + 2 - T9.roule)));
  const u3 = Math.max(0, f - T9.barrageFin - 2);
  // cadre final (cherché par projection) : l'arc suit la diagonale de l'écran, du bas à droite (rive proche)
  // au haut à gauche (rive lointaine), entièrement au-dessus de la bande des sous-titres, bords du monde hors champ
  // 1980 : avancée franche vers l'endroit où il n'y a encore rien (orbite + poussée), puis grand recul
  const a = lerp(lerp(1.1, 0.99, E.out(u1) * 0.4 + u1 * 0.6), 0.95, u2) - u3 * 0.0008;
  const d = lerp(lerp(385, 305, E.out(u1) * 0.5 + u1 * 0.5), 440, u2) - u3 * 0.35;
  const el = lerp(0.95, 1.05, u2);
  const t: V3 = [lerp(200, 160, u2), 22, lerp(184, 160, u2)];
  return { pos: [t[0] - Math.sin(a) * d * Math.cos(el), t[1] + d * Math.sin(el), t[2] - Math.cos(a) * d * Math.cos(el)], target: t, fov: 40, bokeh: 0 };
};
/** Plan rapproché des générations : côté lac, légère plongée ; pattes juste au-dessus de la bande des sous-titres. */
const camCrete = (f: number): Cam => {
  const k = f - T9.plongeeFin;
  // lente avancée + petite dérive latérale : le cadre contient les trois places sans jamais se figer
  const D = 7.8 - 0.012 * k;
  // (v5 : le poteau de la crête (CX − 3), masse sombre sous la pastille en haut à gauche, est retiré des tronçons : mondeAccelere.ts)
  const p = 17 * (Math.PI / 180), y = (4 + 0.05 * k) * (Math.PI / 180);
  const t: V3 = [209.97, CREST + 0.43, Z_MARCHE(210) + 0.05];
  return { pos: [t[0] + D * Math.cos(p) * Math.sin(y), t[1] + D * Math.sin(p), t[2] + D * Math.cos(p) * Math.cos(y)], target: t, fov: 37, bokeh: 1.8, focus: D };
};
/** Plongée continue de l'un à l'autre (distance interpolée en logarithme : la vitesse d'échelle reste constante). */
function plongee(a: Cam, b: Cam, s: number): Cam {
  const oa: V3 = [a.pos[0] - a.target[0], a.pos[1] - a.target[1], a.pos[2] - a.target[2]];
  const ob: V3 = [b.pos[0] - b.target[0], b.pos[1] - b.target[1], b.pos[2] - b.target[2]];
  const la = Math.hypot(...oa), lb = Math.hypot(...ob);
  const st = E.inOut(clamp01(s * 1.25));
  const dir: V3 = [lerp(oa[0] / la, ob[0] / lb, s), lerp(oa[1] / la, ob[1] / lb, s), lerp(oa[2] / la, ob[2] / lb, s)];
  const ld = Math.hypot(...dir);
  const dist = Math.exp(lerp(Math.log(la), Math.log(lb), s));
  const t: V3 = [lerp(a.target[0], b.target[0], st), lerp(a.target[1], b.target[1], st), lerp(a.target[2], b.target[2], st)];
  return { pos: [t[0] + (dir[0] / ld) * dist, t[1] + (dir[1] / ld) * dist, t[2] + (dir[2] / ld) * dist], target: t, fov: lerp(a.fov, b.fov, s), bokeh: lerp(0, b.bokeh ?? 0, s * s), focus: dist };
}
export function camS09(f: number): Cam {
  if (f < T9.plongeeDebut) return camHaut(f);
  if (f >= T9.plongeeFin) return camCrete(f);
  const s = E.inOut((f - T9.plongeeDebut) / (T9.plongeeFin - T9.plongeeDebut));
  return plongee(camHaut(T9.plongeeDebut), camCrete(T9.plongeeFin), s);
}

// ——— Calque : le tracé fantôme du futur barrage (« il n'existait pas ») ———
// Pointillés de pixels jaunes le long de l'axe du barrage (projetés depuis la 3D) : ils se dessinent un à un
// d'une rive à l'autre pendant « 1980, il n'existait pas », clignotent doucement, et chaque point s'éteint
// quand son tronçon pousse.
const PAS_FANTOME = 7;
const POINTS_FANTOME: { p: V3; rang: number }[] = [];
for (let x = DAM_X0 + 3; x <= DAM_X1 - 3; x += PAS_FANTOME) POINTS_FANTOME.push({ p: [x, CREST + 1.2, damZ(x)], rang: rangDeX(x) });
const TraceFantome: React.FC<{ f: number; cam: Cam }> = ({ f, cam }) => {
  if (f < T9.fantome || f > T9.barrageFin + 10) return null;
  const n = nombreTroncons();
  // il se dessine d'une rive à l'autre pendant « 1980, il n'existait pas » (un point après l'autre)
  const N = POINTS_FANTOME.length;
  const duree = Math.max(1, T9.fantomeFin - T9.fantome);
  const trace = clamp01((f - T9.fantome) / duree);
  const vus = Math.min(N, Math.floor(N * trace) + 1);
  const clign = 0.75 + 0.25 * Math.cos(((f - T9.fantome) / 18) * Math.PI * 2);
  return (
    <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
      {POINTS_FANTOME.slice(0, vus).map((q, i) => {
        const a = q.rang >= 0 ? popTroncon(q.rang, n) : Infinity;
        const ne = T9.fantome + (i / N) * duree; // image où ce point apparaît (pop)
        const s = f < a ? kf(f, [[ne, 1.9], [ne + 5, 1, E.out]]) : kf(f, [[a, 1.6, E.out], [a + 5, 0, E.in]]);
        if (s <= 0.01) return null;
        const e = project(cam, q.p, W, H);
        if (!e.visible) return null;
        const c = 10 * s;
        return (
          <g key={i} opacity={clign}>
            <rect x={e.x - c - 3} y={e.y - c - 3} width={2 * c + 6} height={2 * c + 6} fill={COULEURS.encre} />
            <rect x={e.x - c} y={e.y - c} width={2 * c} height={2 * c} fill={COULEURS.jaune} />
          </g>
        );
      })}
    </svg>
  );
};

export const PlanAccelere: React.FC<{ f: number }> = ({ f }) => {
  const A = getAccelere();
  const cam = camS09(f);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={W} height={H} cam={cam} look={lookS09(f, dist(cam.pos, cam.target))} frame={f}>
        <VoxelWorld grid={A.vallee} tint={TINT} />
        {/* la ceinture (plateau vert uni) ferme l'horizon comme un mur quand la caméra est basse : on l'enlève en fin de plongée */}
        {f < T9.plongeeFin - 8 ? <Ceinture /> : null}
        <Barrage f={f} />
        <Lac f={f} />
        <Generations f={f} cam={cam} />
      </Stage>
      <TraceFantome f={f} cam={cam} />
      <CompteurAnnees f={f} de={1980} a={1990} debut={T9.compteurDebut} roule={T9.roule} fin={T9.compteurFin} sortie={T9.compteurSortie} />
    </AbsoluteFill>
  );
};
