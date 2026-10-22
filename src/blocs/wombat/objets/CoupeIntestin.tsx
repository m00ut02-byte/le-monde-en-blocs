import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { Joint } from '../../kit/rig';
import type { V3 } from '../../kit/camera';
import { Boite, Boites, construireBoites } from '../../parachute/decors/interieurs/outils';
import { Cube } from './Cube';
import { BRUN, clamp, cles, lerp, lisse, mat, matPure, melange, memo, ROSE, texGrain, texPate, versMonde } from './outils';

// LA COUPE DE L'INTESTIN (S08, S09) : le cœur de l'explication, en gros plan. Un tronçon de tube vu de FACE (dans le
// plan XY, il regarde +Z), posé sur un berceau de bois. La paroi a QUATRE secteurs en alternance :
//   0 = DROITE, DUR (sombre, épais)    1 = HAUT, SOUPLE (clair, fin)
//   2 = GAUCHE, DUR                    3 = BAS, SOUPLE
// Au centre, la pâte brune : sa section passe de RONDE à COUSSIN à CARRÉ net (`forme`). Les quatre coins naissent
// aux bouts des deux mâchoires dures (elles se referment en « [ ] » quand la paroi se contracte), les zones souples
// s'aplatissent entre elles. Puis le cube fini sort vers l'avant et se pose (`sortie`).
// Repère : origine sur la table, sous le milieu du tronçon ; le centre de la coupe est à y = COUPE.centreY.

const R0 = 0.8; // rayon de la pâte ronde
const JEU = 0.1; // jeu entre la pâte et la paroi au repos
const EP_DUR = 0.34, EP_SOUPLE = 0.17;
const DEMI_DUR = 52; // demi-angle d'un secteur dur, en degrés (les coins du carré, à 45°, tombent dedans)
const PROF = 1.0; // longueur du tronçon
const ZF = PROF / 2, ZB = -PROF / 2;
const CY = 1.24;
const K = 192; // pas angulaires sur un tour (multiple de 8 : les coins du carré tombent sur un sommet)

export type TypeSecteur = 'dur' | 'souple';
/** Les quatre secteurs : type, angle du milieu (degrés, 0 = droite, sens trigonométrique), demi-angle. */
export const SECTEURS_COUPE: { type: TypeSecteur; angle: number; demi: number; nom: string }[] = [
  { type: 'dur', angle: 0, demi: DEMI_DUR, nom: 'droite' },
  { type: 'souple', angle: 90, demi: 90 - DEMI_DUR, nom: 'haut' },
  { type: 'dur', angle: 180, demi: DEMI_DUR, nom: 'gauche' },
  { type: 'souple', angle: 270, demi: 90 - DEMI_DUR, nom: 'bas' },
];

// ——— la forme : superellipse d'aire constante, du rond (0) au carré net (1) ———
function exposant(forme: number) {
  return 2 * Math.pow(30, Math.pow(clamp(forme), 1.5));
}
function rayonBrut(th: number, forme: number): number {
  const c = Math.abs(Math.cos(th)), s = Math.abs(Math.sin(th));
  if (forme >= 0.995) return 1 / Math.max(c, s);
  const n = exposant(forme);
  return Math.pow(Math.pow(c, n) + Math.pow(s, n), -1 / n);
}
const normes = new Map<number, number>();
/** facteur qui garde l'aire de la section égale à celle du rond de rayon 1 */
function norme(forme: number): number {
  const q = Math.round(clamp(forme) * 400);
  let v = normes.get(q);
  if (v === undefined) {
    let aire = 0;
    const N = 96;
    for (let i = 0; i < N; i++) {
      const r = rayonBrut(((i + 0.5) / N) * (Math.PI / 4), q / 400);
      aire += 0.5 * r * r * (Math.PI / 4 / N);
    }
    normes.set(q, (v = Math.sqrt(Math.PI / (aire * 8))));
  }
  return v;
}
/** Rayon de la section de pâte dans la direction th (radians), pour une `forme` 0 (rond) … 1 (carré). */
export function rayonSection(th: number, forme: number, rayon = R0): number {
  return rayon * norme(forme) * rayonBrut(th, forme);
}
/** Demi-côté du carré final (aire égale à celle du rond) : le cube qui sort a pour côté 2 × ce nombre. */
export const DEMI_COTE_COUPE = (R0 * Math.sqrt(Math.PI)) / 2;

export type EtatCoupe = {
  forme: number;
  contraction: number;
  enfonce: [number, number, number, number];
  pate: number;
};
const ecartAngle = (a: number, b: number) => {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};
/** creux radial dû aux appuis du curseur : le souple s'enfonce (0,3), le dur résiste (0,02) */
function creux(th: number, enfonce: number[]): number {
  let c = 0;
  for (let i = 0; i < 4; i++) {
    const e = clamp(enfonce[i] ?? 0);
    if (e <= 0) continue;
    const s = SECTEURS_COUPE[i], d = ecartAngle(th, (s.angle * Math.PI) / 180) / ((s.type === 'dur' ? 30 : 21) * (Math.PI / 180));
    c += e * (s.type === 'dur' ? 0.02 : 0.3) * Math.exp(-d * d);
  }
  return c;
}
/** rayon de la pâte seule (sans la paroi) */
function rayonPate(th: number, e: EtatCoupe): number {
  return rayonSection(th, e.forme) * (1 - 0.035 * e.contraction) * lerp(0.5, 1, lisse(e.pate));
}
/** rayon INTÉRIEUR de la paroi : ronde au repos, elle épouse la pâte quand elle se contracte ; les appuis la creusent */
function rayonInterieur(th: number, e: EtatCoupe): number {
  const repos = R0 + JEU;
  const serre = e.pate > 0.5 ? rayonSection(th, e.forme) * (1 - 0.035 * e.contraction) + 0.012 : repos * 0.86;
  return lerp(repos, serre, e.contraction) - creux(th, e.enfonce);
}
function epaisseur(i: number, e: EtatCoupe): number {
  return SECTEURS_COUPE[i].type === 'dur' ? EP_DUR + 0.035 * e.contraction : EP_SOUPLE - 0.02 * e.contraction;
}

// ——— géométries (petites, refaites quand l'état change) ———
type Tampon = { pos: number[]; uv: number[]; idx: number[]; n: number };
function quad(t: Tampon, p: V3[], uv: [number, number][]) {
  for (let k = 0; k < 4; k++) {
    t.pos.push(...p[k]);
    t.uv.push(...uv[k]);
  }
  t.idx.push(t.n, t.n + 1, t.n + 2, t.n, t.n + 2, t.n + 3);
  t.n += 4;
}
function finir(t: Tampon): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(t.pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(t.uv, 2));
  g.setIndex(t.idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}
const U = 1; // 16 pixels de grain par unité

/** un secteur de paroi : bande entre rin(th) et rin + ep, de z0 (arrière) à z1 (face avant), fermée aux deux bouts */
function geoSecteur(i: number, e: EtatCoupe): THREE.BufferGeometry {
  const s = SECTEURS_COUPE[i];
  const a0 = ((s.angle - s.demi) * Math.PI) / 180, a1 = ((s.angle + s.demi) * Math.PI) / 180;
  const n = Math.round((s.demi * 2 * K) / 360);
  const ep = epaisseur(i, e);
  const t: Tampon = { pos: [], uv: [], idx: [], n: 0 };
  const pt = (th: number, r: number, z: number): V3 => [r * Math.cos(th), r * Math.sin(th), z];
  let arc = 0;
  for (let k = 0; k < n; k++) {
    const t0 = lerp(a0, a1, k / n), t1 = lerp(a0, a1, (k + 1) / n);
    const i0 = rayonInterieur(t0, e), i1 = rayonInterieur(t1, e), o0 = i0 + ep, o1 = i1 + ep;
    const fa = pt(t0, i0, ZF), fb = pt(t0, o0, ZF), fc = pt(t1, o1, ZF), fd = pt(t1, i1, ZF);
    // face avant (la coupe)
    quad(t, [fa, fb, fc, fd], [[fa[0] * U, fa[1] * U], [fb[0] * U, fb[1] * U], [fc[0] * U, fc[1] * U], [fd[0] * U, fd[1] * U]]);
    const da = (o0 + o1) / 2 * (t1 - t0);
    // flanc extérieur et flanc intérieur
    quad(t, [pt(t0, o0, ZF), pt(t0, o0, ZB), pt(t1, o1, ZB), pt(t1, o1, ZF)], [[arc, 0], [arc, PROF], [arc + da, PROF], [arc + da, 0]]);
    quad(t, [pt(t1, i1, ZF), pt(t1, i1, ZB), pt(t0, i0, ZB), pt(t0, i0, ZF)], [[arc + da, 0], [arc + da, PROF], [arc, PROF], [arc, 0]]);
    arc += da;
  }
  // les deux bouts du secteur (la marche entre une zone dure, épaisse, et une zone souple, fine)
  const ia = rayonInterieur(a0, e), ib = rayonInterieur(a1, e);
  quad(t, [pt(a0, ia, ZF), pt(a0, ia, ZB), pt(a0, ia + ep, ZB), pt(a0, ia + ep, ZF)], [[0, 0], [0, PROF], [ep, PROF], [ep, 0]]);
  quad(t, [pt(a1, ib + ep, ZF), pt(a1, ib + ep, ZB), pt(a1, ib, ZB), pt(a1, ib, ZF)], [[0, 0], [0, PROF], [ep, PROF], [ep, 0]]);
  return finir(t);
}

/** prisme plein de section r(th), de z0 à z1 : face avant (éventail) et flanc */
function geoPrisme(r: (th: number) => number, z0: number, z1: number, flanc = true): THREE.BufferGeometry {
  const t: Tampon = { pos: [], uv: [], idx: [], n: 0 };
  let arc = 0;
  for (let k = 0; k < K; k++) {
    const t0 = (k / K) * Math.PI * 2, t1 = ((k + 1) / K) * Math.PI * 2;
    const r0 = r(t0), r1 = r(t1);
    const a: V3 = [r0 * Math.cos(t0), r0 * Math.sin(t0), z1], b: V3 = [r1 * Math.cos(t1), r1 * Math.sin(t1), z1];
    t.pos.push(0, 0, z1, ...a, ...b);
    t.uv.push(0, 0, a[0] * U, a[1] * U, b[0] * U, b[1] * U);
    t.idx.push(t.n, t.n + 1, t.n + 2);
    t.n += 3;
    if (flanc) {
      const da = Math.hypot(b[0] - a[0], b[1] - a[1]);
      quad(t, [a, [a[0], a[1], z0], [b[0], b[1], z0], b], [[arc, 0], [arc, z1 - z0], [arc + da, z1 - z0], [arc + da, 0]]);
      arc += da;
    }
  }
  return finir(t);
}

/** liseré de la pâte : une bande le long du contour (arête claire en haut à gauche, sombre en bas à droite) */
function geoLisere(r: (th: number) => number, z: number, largeur: number, moitie: 'clair' | 'sombre'): THREE.BufferGeometry {
  const t: Tampon = { pos: [], uv: [], idx: [], n: 0 };
  for (let k = 0; k < K; k++) {
    const t0 = (k / K) * Math.PI * 2, t1 = ((k + 1) / K) * Math.PI * 2;
    // clair : de −45° à 135° en passant par le haut… non : le haut-gauche (45° → 225°) ; sombre : le reste
    const milieu = (t0 + t1) / 2;
    const estClair = milieu > Math.PI / 4 && milieu < (5 * Math.PI) / 4;
    if (estClair !== (moitie === 'clair')) continue;
    const r0 = r(t0), r1 = r(t1), q0 = (r0 - largeur) / r0, q1 = (r1 - largeur) / r1;
    const a: V3 = [r0 * Math.cos(t0), r0 * Math.sin(t0), z], b: V3 = [r1 * Math.cos(t1), r1 * Math.sin(t1), z];
    quad(t, [[a[0] * q0, a[1] * q0, z], a, b, [b[0] * q1, b[1] * q1, z]], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }
  return finir(t);
}

function useGeo(fabrique: () => THREE.BufferGeometry, cle: string): THREE.BufferGeometry {
  const g = useMemo(fabrique, [cle]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => g.dispose(), [g]);
  return g;
}

const lotBerceau = memo(() => {
  const B: Boite[] = [];
  B.push({ at: [0, 0.07, 0], size: [2.9, 0.14, PROF * 0.86], c: '#8a6238', fil: 0 });
  B.push({ at: [0, 0.17, 0], size: [0.9, 0.08, PROF * 0.7], c: '#96703f', fil: 0 });
  for (const sx of [-1, 1]) {
    B.push({ at: [sx * 1.22, 0.36, 0], size: [0.3, 0.46, PROF * 0.7], c: '#a67c4c', fil: 2 });
    B.push({ at: [sx * 1.0, 0.24, 0], size: [0.22, 0.2, PROF * 0.7], c: '#96703f', fil: 2 });
  }
  return construireBoites(B);
});

export type PropsCoupeIntestin = {
  /** point de contact sur la table, sous le milieu du tronçon */
  position?: V3;
  lacet?: number;
  /** appui du curseur sur chaque secteur [droite DUR, haut SOUPLE, gauche DUR, bas SOUPLE], 0 … 1 : le dur résiste, le souple s'enfonce */
  enfonce?: [number, number, number, number];
  /** contraction de la paroi 0 … 1 (un à-coup : elle se resserre sur la pâte, les mâchoires dures s'épaississent et rougissent) */
  contraction?: number;
  /** section de la pâte : 0 = RONDE, ≈ 0,4 = coussin, 1 = CARRÉ net */
  forme?: number;
  /** présence de la pâte : 0 = tube vide, 1 = pâte en place (elle arrive du fond en grossissant) ; défaut 1 */
  pate?: number;
  /** sortie du cube fini : 0 = dans le tube … 1 = posé devant (voir `trajectoireCubeCoupe`) ; dès que > 0, le cube remplace la pâte */
  sortie?: number;
  /** où le cube se pose (repère local, centre de sa base) ; défaut : juste devant le tube */
  cible?: V3;
  /** une nouvelle pâte RONDE arrive dans le tube après la sortie du cube, 0 … 1 (défaut 0) */
  suivante?: number;
  /** secteurs colorés : 0 = paroi rose uniforme … 1 = durs sombres et souples clairs (défaut 1 ; pour « la paroi se colore ») */
  couleurs?: number;
  /** image courante : la paroi respire à peine (0 = immobile) */
  f?: number;
  /** berceau de bois (défaut true) */
  berceau?: boolean;
  echelle?: number;
};

const q = (v: number, pas = 200) => Math.round(v * pas) / pas;

export const CoupeIntestin: React.FC<PropsCoupeIntestin> = ({ position = [0, 0, 0], lacet = 0, enfonce = [0, 0, 0, 0], contraction = 0, forme = 0, pate = 1, sortie = 0, cible, suivante = 0, couleurs = 1, f = 0, berceau = true, echelle = 1 }) => {
  const sorti = sortie > 0.0005;
  const respire = f ? 0.012 * (0.5 + 0.5 * Math.sin(f * 0.16)) : 0;
  const e: EtatCoupe = {
    forme: q(clamp(forme), 400),
    contraction: q(clamp(contraction + respire)),
    enfonce: [q(clamp(enfonce[0])), q(clamp(enfonce[1])), q(clamp(enfonce[2])), q(clamp(enfonce[3]))],
    pate: q(clamp(pate)),
  };
  // quand le cube est sorti, la paroi se referme sur le vide, ou sur la pâte suivante (ronde)
  const eParoi: EtatCoupe = sorti ? { ...e, forme: e.forme * (1 - lisse(sortie / 0.5)), pate: Math.max(q(clamp(suivante)), sortie < 0.45 ? 1 : 0) } : e;
  const cleParoi = JSON.stringify(eParoi);
  const g0 = useGeo(() => geoSecteur(0, eParoi), `0${cleParoi}`);
  const g1 = useGeo(() => geoSecteur(1, eParoi), `1${cleParoi}`);
  const g2 = useGeo(() => geoSecteur(2, eParoi), `2${cleParoi}`);
  const g3 = useGeo(() => geoSecteur(3, eParoi), `3${cleParoi}`);
  const gFond = useGeo(() => geoPrisme((th) => rayonInterieur(th, eParoi) + 0.03, 0, ZF - 0.34, false), `f${cleParoi}`);
  // la pâte (ou la suivante, ronde)
  const ePate: EtatCoupe = sorti ? { forme: 0, contraction: e.contraction, enfonce: e.enfonce, pate: q(clamp(suivante)) } : e;
  const clePate = JSON.stringify(ePate);
  const rP = (th: number) => Math.min(rayonPate(th, ePate), rayonInterieur(th, sorti ? { ...eParoi, pate: 1 } : e) - 0.012);
  const zPate = ZF + 0.07 - (1 - lisse(ePate.pate)) * 0.55;
  const gPate = useGeo(() => geoPrisme(rP, ZB + 0.02, zPate), `p${clePate}${cleParoi}`);
  const gClair = useGeo(() => geoLisere(rP, zPate + 0.004, 0.075, 'clair'), `lc${clePate}${cleParoi}`);
  const gSombre = useGeo(() => geoLisere(rP, zPate + 0.004, 0.075, 'sombre'), `ls${clePate}${cleParoi}`);

  const c = clamp(couleurs), k = e.contraction;
  const grain = texGrain(3, 0.11);
  // les mâchoires dures rougissent quand elles serrent
  const cDur = melange(melange(ROSE.moyen, ROSE.dur, c), '#d27890', 0.6 * k * c);
  const cSouple = melange(ROSE.moyen, ROSE.clair, c);
  const mDur = mat(cDur, { map: grain, rugosite: 0.6, env: 0.4, lueur: 0.1 * q(k * c, 10), couleurLueur: cDur });
  const mSouple = mat(cSouple, { map: grain, rugosite: 0.6, env: 0.4, lueur: 0.1, couleurLueur: cSouple });
  const visible = ePate.pate > 0.02;
  const ton = lisse(ePate.pate);
  const mPate = mat(melange('#5a3a26', '#ffffff', ton), { map: texPate(), rugosite: 0.5, env: 0.5, lueur: 0.1 * ton, couleurLueur: '#ffffff' });
  const cubeSorti = trajectoireCubeCoupe(sortie, cible);
  return (
    <Joint at={position} rot={[0, lacet, 0]} scale={echelle}>
      {berceau ? <Boites lot={lotBerceau()} /> : null}
      <group position={[0, CY, 0]}>
        <mesh geometry={gFond} material={matPure(ROSE.interieur)} />
        <mesh geometry={g0} material={mDur} castShadow receiveShadow />
        <mesh geometry={g2} material={mDur} castShadow receiveShadow />
        <mesh geometry={g1} material={mSouple} castShadow receiveShadow />
        <mesh geometry={g3} material={mSouple} castShadow receiveShadow />
        {visible ? (
          <>
            <mesh geometry={gPate} material={mPate} castShadow receiveShadow />
            {ton > 0.6 ? (
              <>
                <mesh geometry={gClair} material={mat(BRUN.reflet, { rugosite: 0.5, lueur: 0.25 })} />
                <mesh geometry={gSombre} material={mat(BRUN.ombre, { rugosite: 0.6 })} />
              </>
            ) : null}
          </>
        ) : null}
      </group>
      {sorti ? <Cube position={cubeSorti.position} rotation={cubeSorti.rotation} cote={2 * DEMI_COTE_COUPE} ecrase={cubeSorti.ecrase} graine={2} /> : null}
    </Joint>
  );
};

/** Durée conseillée de la sortie du cube, en images : `sortie = (f - debut) / DUREE_SORTIE_COUPE`. */
export const DUREE_SORTIE_COUPE = 30;

/**
 * Trajectoire du cube fini (repère local de la coupe) pour `sortie` 0 … 1 : il glisse hors du tube vers l'avant
 * (petit recul d'élan, puis poussée), bascule du nez, tombe, se tasse, rebondit et se pose sur `cible`.
 * `position` = centre de sa BASE ; à passer à `<Cube position rotation ecrase cote={2 * DEMI_COTE_COUPE} />`.
 */
export function trajectoireCubeCoupe(sortie: number, cible?: V3): { position: V3; rotation: V3; ecrase: number; phase: 'dedans' | 'glisse' | 'chute' | 'pose'; pose: boolean } {
  const u = clamp(sortie), a = DEMI_COTE_COUPE;
  const but: V3 = cible ?? [0, 0, ZF + a + 0.3];
  const zDedans = ZF + 0.07 - a, zDehors = ZF + a + 0.05, yHaut = CY - a;
  const U_GLISSE = 0.46, U_CHUTE = 0.72;
  if (u <= 0) return { position: [0, yHaut, zDedans], rotation: [0, 0, 0], ecrase: 1, phase: 'dedans', pose: false };
  if (u < U_GLISSE) {
    const z = cles(u / U_GLISSE, [[0, zDedans], [0.22, zDedans - 0.07], [1, zDehors]]);
    return { position: [0, yHaut, z], rotation: [0, 0, 0], ecrase: 1, phase: 'glisse', pose: false };
  }
  if (u < U_CHUTE) {
    const t = (u - U_GLISSE) / (U_CHUTE - U_GLISSE);
    const y = lerp(yHaut, but[1], t * t);
    return { position: [lerp(0, but[0], t), y, lerp(zDehors, but[2], t)], rotation: [14 * Math.sin(Math.PI * t), 0, 0], ecrase: 1 + 0.1 * Math.sin(Math.PI * t), phase: 'chute', pose: false };
  }
  const t = (u - U_CHUTE) / (1 - U_CHUTE);
  return { position: but, rotation: [0, 0, 0], ecrase: cles(t, [[0, 1.04], [0.2, 0.76], [0.5, 1.1], [0.76, 0.96], [1, 1]]), phase: 'pose', pose: true };
}
/** `sortie` au moment où le cube touche la table (pour le « pop », la poussière, la secousse). */
export const SORTIE_CONTACT_COUPE = 0.72;

// ——— repères ———
const dir = (deg: number, r: number, z = ZF): V3 => [r * Math.cos((deg * Math.PI) / 180), CY + r * Math.sin((deg * Math.PI) / 180), z];
/**
 * Point de la surface EXTÉRIEURE du secteur i en son milieu, là où le curseur appuie (repère local) :
 * il suit l'enfoncement (`enfonce` 0 … 1 de ce secteur) et la contraction.
 */
export function surfaceSecteur(i: number, enfonce = 0, contraction = 0): V3 {
  const s = SECTEURS_COUPE[i];
  const e: EtatCoupe = { forme: 0, contraction: clamp(contraction), enfonce: [0, 0, 0, 0], pate: 1 };
  e.enfonce[i] = clamp(enfonce);
  const th = (s.angle * Math.PI) / 180;
  return dir(s.angle, rayonInterieur(th, e) + epaisseur(i, e), ZF);
}

/** Repères de la coupe (repère local, échelle 1). */
export const COUPE = {
  /** hauteur du centre de la coupe au-dessus de la table */
  centreY: CY,
  centre: [0, CY, ZF] as V3,
  /** rayon de la pâte ronde, rayon extérieur maximal (zones dures), profondeur du tronçon */
  rayonPate: R0,
  rayonExterieur: R0 + JEU + EP_DUR,
  profondeur: PROF,
  /** z de la face avant (la coupe) */
  face: ZF,
  /** encombrement : largeur, hauteur, profondeur */
  taille: [2.9, CY + R0 + JEU + EP_SOUPLE, PROF] as V3,
};
/**
 * Ancres des étiquettes : `pointe` = sur la paroi (milieu de l'épaisseur du secteur, face avant),
 * `etiquette` = où poser le texte, dehors. `dur` : [droite, gauche] ; `souple` : [haut, bas].
 */
export const ANCRES_COUPE = {
  dur: [
    { secteur: 0, pointe: dir(0, R0 + JEU + EP_DUR / 2), etiquette: dir(0, R0 + JEU + EP_DUR + 0.55) },
    { secteur: 2, pointe: dir(180, R0 + JEU + EP_DUR / 2), etiquette: dir(180, R0 + JEU + EP_DUR + 0.55) },
  ],
  souple: [
    { secteur: 1, pointe: dir(90, R0 + JEU + EP_SOUPLE / 2), etiquette: dir(90, R0 + JEU + EP_SOUPLE + 0.5) },
    { secteur: 3, pointe: dir(270, R0 + JEU + EP_SOUPLE / 2), etiquette: dir(270, R0 + JEU + EP_SOUPLE + 0.5) },
  ],
  /** les quatre coins du carré final (repère local), dans l'ordre haut-droite, haut-gauche, bas-gauche, bas-droite */
  coins: [45, 135, 225, 315].map((d) => dir(d, DEMI_COTE_COUPE * Math.SQRT2, ZF + 0.07)),
};
/** Point du repère de la coupe → monde. */
export const pointCoupe = (local: V3, position: V3 = [0, 0, 0], lacet = 0, echelle = 1): V3 => versMonde(local, position, lacet, echelle);
