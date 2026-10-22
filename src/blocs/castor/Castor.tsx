import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Box, Joint, squash } from '../kit/rig';
import type { V3 } from '../kit/camera';
import { BUCHE, cycleBranche, deplacementCastor, G, Particule, Pose, poseCastor } from './perso/poses';
import type { ActionCastor } from './perso/poses';
import { BRINDILLE, PERPLEXE_SIGNE } from './perso/constantes';
import {
  cheekTex,
  dentFerTex,
  dentTex,
  ecorceTex,
  boutTex,
  etincelleTex,
  faceTex,
  furTex,
  museauCote,
  museauTex,
  oreilleTex,
  patteTex,
  piedDessusTex,
  piedTex,
  queueBordTex,
  queueTex,
  LANGUE,
  sourcilDe,
} from './perso/textures';
import type { Sourcil, Variante } from './perso/textures';

// Castor « mob » en blocs : corps trapu, grosse tête au visage pixel, incisives orange,
// grande queue plate écailleuse. Tout est piloté par l'image locale f (fonction pure).

export type { ActionCastor } from './perso/poses';
export {
  IMPACT_POSE_BUCHE,
  DUREE_POSE_BUCHE,
  BUCHE_POSEE,
  BUCHE,
  CLIN_OEIL,
  DUREE_REGARDE_CAMERA,
  REGARD_CAMERA_YAW_DEPART,
  PORTE_BRANCHE_DEPART,
  PORTE_BRANCHE_CYCLE,
  PORTE_BRANCHE_CYCLE_PETIT,
  cycleBranche,
  PORTE_BRANCHE_PAS,
  PORTE_BRANCHE_VITESSE,
  NAGE_VITESSE,
  TASSE_BOUE_CYCLE,
  TASSE_BOUE_COUPS,
  deplacementCastor,
  poseCastor,
} from './perso/poses';
export type { OptionsAction, Pose, Particule } from './perso/poses';
// ——— ajouts « vidéo complète » ———
export {
  RONGE_DEBUT,
  RONGE_CHUTE_DEFAUT,
  RONGE_CRAC_AVANT,
  RONGE_IMPACT_APRES,
  RONGE_FIN_APRES,
  RONGE_TRONC_Z,
  RONGE_ENTAILLE_Y,
  RONGE_PAUSE_DUREE,
  pauseRonge,
  ARBRE,
  imagesRonge,
  entailleRonge,
  MONTRE_DENTS,
  BRINDILLE,
  MANGE_BRINDILLE_PASSE,
  NAGE_SOUS_EAU_VITESSE,
  NAGE_SOUS_EAU_CYCLE,
  avanceSousEau,
  PERPLEXE_SIGNE,
  GRANDIT_DUREE,
  GRANDIT_DEPART,
  echelleGrandit,
} from './perso/constantes';
export { ArbreRonge, etatArbre, ARBRE_ANGLE_SOL } from './perso/Arbre';
export type { ArbreRongeProps, EtatArbre } from './perso/Arbre';
export { EMPREINTE, empreinteCastor, centreEmpreinte, chevauchement, ecarterCastors } from './perso/empreinte';
export type { Occupant } from './perso/empreinte';
// ——— ajouts « castors parachutés » (vidéo 3) ———
export {
  ASSISE_CAISSE,
  ASSIS,
  SORT_CAISSE,
  avanceSortie,
  SOUPIR,
  RETOUR_DISTANCE,
  RETOUR_APPEL,
  RETOUR_VITESSE,
  imagesRetour,
  avanceRetour,
  ASSIS_CROISE,
  FIER,
  FILE_CYCLE,
} from './perso/constantesParachute';
export type { Variante } from './perso/textures';

const [BW, BH, BL] = G.corps;
const [HW, HH, HD] = G.tete;
const [MW, MH, MD] = G.museau;

/** Matériau « lumineux » de l'étincelle (déborde dans le halo). */
let sparkMat: THREE.MeshBasicMaterial | null = null;
const getSparkMat = () =>
  (sparkMat ??= new THREE.MeshBasicMaterial({ map: etincelleTex(), color: new THREE.Color(2.4, 2.2, 1.6), transparent: true, alphaTest: 0.5, toneMapped: false, depthWrite: false }));

/** La bûche en blocs (écorce + bouts cernés), centrée sur son axe, posée le long de X. */
export const BucheCastor: React.FC<{ at?: V3; rot?: V3; scale?: V3 | number }> = ({ at = [0, 0, 0], rot = [0, 0, 0], scale = 1 }) => {
  const skin = useMemo(() => {
    const e = ecorceTex(), b = boutTex();
    return { px: b, nx: b, py: e, ny: e, pz: e, nz: e };
  }, []);
  return (
    <Joint at={at} rot={rot} scale={scale}>
      <Box size={[BUCHE.long, BUCHE.r * 2, BUCHE.r * 2]} skin={skin} />
      {/* petit chicot de branche coupée */}
      <Box size={[0.05, 0.06, 0.05]} at={[0.12, BUCHE.r + 0.02, 0.02]} skin={skin.py} />
    </Joint>
  );
};

/** Branche feuillue tenue en travers de la gueule. */
const Branche: React.FC<{ r: V3 }> = ({ r }) => (
  <Joint at={[0, -0.25, 0.3]} rot={r}>
    <Box size={[0.95, 0.045, 0.045]} at={[0.08, 0, 0]} color="#7a5c3a" />
    <Joint at={[0.32, 0, 0]} rot={[0, 30, 25]}>
      <Box size={[0.26, 0.035, 0.035]} at={[0.13, 0, 0]} color="#8a6a44" />
      <Box size={[0.09, 0.03, 0.07]} at={[0.24, 0.02, 0.02]} color="#4f7a26" />
      <Box size={[0.08, 0.03, 0.06]} at={[0.18, -0.02, -0.04]} color="#5f8a2c" />
    </Joint>
    {/* feuilles : petites plaques (saule/tremble), pas de gros cubes */}
    {([[0.55, 0.03, 0.03, 20], [0.48, -0.02, -0.05, -30], [0.42, 0.05, 0.04, 45], [-0.33, 0.03, 0.03, 10], [-0.27, -0.02, -0.03, -40]] as [number, number, number, number][]).map(([x, y, z, a], i) => (
      <Joint key={i} at={[x, y, z]} rot={[a * 0.5, a, 0]}>
        <Box size={[0.1, 0.025, 0.07]} color={['#4f7a26', '#5f8a2c', '#6c9a33', '#476e22', '#5a8430'][i]} />
      </Joint>
    ))}
  </Joint>
);

/** Bulle d'air : translucide, très réfléchissante (reflète le ciel), légèrement lumineuse. */
let bulleMat: THREE.MeshStandardMaterial | null = null;
const getBulleMat = () =>
  (bulleMat ??= new THREE.MeshStandardMaterial({
    color: '#e6f7ff',
    emissive: '#9fd8ff',
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.62,
    roughness: 0.05,
    metalness: 0.1,
    envMapIntensity: 1.6,
    depthWrite: false,
  }));

const Particules: React.FC<{ parts: Particule[] }> = ({ parts }) => (
  <>
    {parts.map((q, i) =>
      q.m === 'bulle' ? (
        <mesh key={i} position={q.p} material={getBulleMat()} renderOrder={2}>
          <boxGeometry args={[q.s, q.s, q.s]} />
        </mesh>
      ) : (
        <Joint key={i} at={q.p} rot={q.r ?? [0, 0, 0]}>
          <Box size={q.m === 'feuille' ? [q.s, q.s * 0.22, q.s * 0.75] : q.m === 'copeau' ? [q.s, q.s * 0.35, q.s * 0.6] : [q.s, q.s, q.s]} color={q.c} />
        </Joint>
      ),
    )}
  </>
);

/** Incisives « fer » : matériau métallique (reflète le ciel) + reflet émissif qui balaie (halo). */
const dentFerCache = new Map<string, THREE.MeshStandardMaterial[]>();
function dentFerMats(cote: 0 | 1, k: number | null) {
  const key = `${cote}:${k}`;
  let m = dentFerCache.get(key);
  if (!m) {
    const face = new THREE.MeshStandardMaterial({
      map: dentFerTex(cote, k),
      emissiveMap: dentFerTex(cote, k, true),
      // reflet orangé (v3) : les dents se lisent orange pendant le balayage, plus blanc brûlé
      emissive: '#ffb347',
      emissiveIntensity: k === null ? 0 : 0.9,
      roughness: 0.32,
      metalness: 0.55,
      envMapIntensity: 1.2,
    });
    const cote2 = new THREE.MeshStandardMaterial({ map: dentFerTex(cote, null), roughness: 0.35, metalness: 0.5, envMapIntensity: 1.1 });
    m = [cote2, cote2, cote2, cote2, face, cote2];
    dentFerCache.set(key, m);
  }
  return m;
}

/** Brindille tenue (écorce verte, segments rongés clairs, quelques feuilles aux bouts). */
const BrindilleCastor: React.FC<{ b: NonNullable<Pose['brindille']> }> = ({ b }) => {
  const n = b.ronge.length;
  const L = BRINDILLE.long, r = BRINDILLE.r;
  const w = L / n;
  return (
    <Joint at={b.p} rot={b.r}>
      {b.ronge.map((mange, i) => (
        <Box
          key={i}
          size={[w + 0.001, mange ? r * 1.5 : r * 2, mange ? r * 1.5 : r * 2]}
          at={[-L / 2 + (i + 0.5) * w, 0, 0]}
          color={mange ? (i % 2 ? '#e3cf9c' : '#d6bd84') : i % 3 === 0 ? '#5e6b3a' : i % 3 === 1 ? '#6f5a36' : '#56632f'}
        />
      ))}
      <Box size={[0.07, 0.03, 0.03]} at={[L / 2 + 0.02, 0.015, 0]} color="#5e6b3a" />
      {([[L / 2 + 0.06, 0.03, 0.02, 25], [L / 2 + 0.03, -0.02, -0.03, -35], [-L / 2 - 0.02, 0.02, 0.02, 15]] as [number, number, number, number][]).map(([x, y, z, a], i) => (
        <Joint key={i} at={[x, y, z]} rot={[a, a * 0.6, 0]}>
          <Box size={[0.08, 0.016, 0.05]} color={['#7e9f30', '#93b23e', '#d9b23a'][i]} />
        </Joint>
      ))}
    </Joint>
  );
};

/** Signe flottant en voxels (« ? » ou « ! ») avec une ombre décalée : lisible sous tous les angles. */
const SIGNES: Record<'?' | '!', string[]> = {
  '?': ['.###.', '#...#', '....#', '..##.', '..#..', '.....', '..#..'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
};
let signeMat: THREE.MeshStandardMaterial | null = null;
let signeOmbreMat: THREE.MeshStandardMaterial | null = null;
const SigneVoxel: React.FC<{ signe: '?' | '!'; t: number }> = ({ signe, t }) => {
  signeMat ??= new THREE.MeshStandardMaterial({ color: '#fff4c2', emissive: '#ffd34d', emissiveIntensity: 0.55, roughness: 0.6 });
  signeOmbreMat ??= new THREE.MeshStandardMaterial({ color: '#3a2412', roughness: 0.9 });
  if (t < 0) return null;
  // apparition : jaillit avec dépassement amorti, puis flotte en se balançant
  const pop = t < 12 ? Math.max(0.001, 1 - Math.exp(-t / 1.6) * Math.cos(t * 0.9)) : 1;
  const px = 0.055;
  const cells: [number, number][] = [];
  SIGNES[signe].forEach((row, y) => [...row].forEach((ch, x) => ch === '#' && cells.push([x, y])));
  const balance = 18 * Math.exp(-t / 5) * Math.sin(t * 0.9) + 8 * Math.sin(t * 0.13);
  return (
    <Joint at={[0, 0.05 * Math.sin(t * 0.18), 0]} rot={[0, 12 * Math.sin(t * 0.09), balance]} scale={pop}>
      {cells.map(([x, y], i) => (
        <group key={i}>
          <mesh position={[(x - 2) * px, (3 - y) * px, 0]} material={signeMat!} castShadow>
            <boxGeometry args={[px, px, px]} />
          </mesh>
          <mesh position={[(x - 2) * px + px * 0.35, (3 - y) * px - px * 0.35, -px * 0.5]} material={signeOmbreMat!}>
            <boxGeometry args={[px, px, px]} />
          </mesh>
        </group>
      ))}
    </Joint>
  );
};

type Skins = ReturnType<typeof makeSkins>;
/** v : undefined = castor d'origine (mêmes textures, mêmes clés de cache) ; 'geronimo' = le vieux castor grisonnant. */
function makeSkins(v?: Variante) {
  const furTop = furTex('dos', 15, 18, {}, v);
  const side = furTex('flanc', 18, 12, { belly: 4 }, v);
  const side2 = furTex('flanc2', 18, 12, { belly: 4 }, v);
  const belly = furTex('ventre', 15, 18, { light: true }, v);
  const chest = furTex('poitrail', 15, 12, { chest: true }, v);
  const back = furTex('croupe', 15, 12, { belly: 2 }, v);
  const headTop = furTex('crane', 16, 12, {}, v);
  const headBack = furTex('nuque', 16, 12, {}, v);
  const chin = furTex('menton', 16, 12, { light: true }, v);
  const cheekL = cheekTex('joueG', 12, 12, v);
  const cheekR = cheekTex('joueD', 12, 12, v);
  const muzSide = museauCote(v);
  const arm = patteTex(3, 6, v);
  const hand = piedTex(4, 4);
  const leg = patteTex(4, 4, v);
  const foot = piedDessusTex(5, 7);
  const tail = queueTex(9, 12);
  const tailEdge = queueBordTex();
  const ear = oreilleTex(false, v), earIn = oreilleTex(true, v);
  return {
    bajoue: chin,
    body: { px: side, nx: side2, py: furTop, ny: belly, pz: chest, nz: back },
    head: { px: cheekR, nx: cheekL, py: headTop, ny: chin, nz: headBack },
    muzSide,
    arm,
    hand,
    leg,
    foot,
    tail: { py: tail, ny: tail, px: tailEdge, nx: tailEdge, pz: tailEdge, nz: tailEdge },
    ear: { pz: earIn, px: ear, nx: ear, py: ear, ny: ear, nz: ear },
    dent: dentTex(),
  };
}

/** Queue plate en deux segments (la pointe suit en retard). `long` étire les segments (1 = d'origine). */
const Queue: React.FC<{ q: Pose['queue']; sk: Skins; long?: number }> = ({ q, sk, long = 1 }) => (
  <>
    <Box size={[0.3, 0.07, 0.24 * long]} at={[0, 0, -0.12 * long]} skin={sk.tail} />
    <Joint at={[0, 0, -0.23 * long]} rot={q[1]}>
      <Box size={[0.44, 0.07, 0.34 * long]} at={[0, 0, -0.17 * long]} skin={sk.tail} />
    </Joint>
  </>
);

/** Sourcils en relief du vieux castor : rangée de pixels (0 = haut du visage) et inclinaison (deg, > 0 = l'intérieur remonte). */
const SOURCIL_3D: Record<Sourcil, [number, number]> = {
  plat: [2.1, 0],
  haut: [1.0, 4],
  bas: [2.9, 0],
  fache: [2.5, -17],
  arc: [1.5, 8],
  triste: [2.4, 17],
  tresHaut: [0.5, 15],
};
const BLANC = '#f3f0ea';
const BLANC_OMBRE = '#dcd6cb';

const Corps: React.FC<{ p: Pose; sk: Skins; grosseTete: number; variante?: Variante }> = ({ p, sk, grosseTete, variante }) => {
  const face = faceTex(p.expr, p.paupiere, Math.round(p.regard[0]), Math.round(p.regard[1]), variante);
  const headSkin = useMemo(() => ({ ...sk.head, pz: face }), [sk, face]);
  const muz = museauTex(p.bouche, variante);
  const muzSkin = useMemo(() => ({ pz: muz, px: sk.muzSide, nx: sk.muzSide, py: sk.muzSide, ny: sk.muzSide, nz: sk.muzSide }), [muz, sk]);
  const respire = 1 + 0.025 * p.respire;
  const al = p.allonge ?? 1;
  const L = p.dents ?? 1;
  // la tête ne subit qu'une partie de l'écrasement : le visage reste lisible à l'impact
  const sq = squash(p.s);
  const teteScale: V3 = [grosseTete * sq[0] ** -0.6, grosseTete * sq[1] ** -0.6, grosseTete * sq[2] ** -0.6];
  const dentY = -HH / 2 - 0.045 - 0.05 * (L - 1);
  // teteYaw : la tête tourne autour de la VERTICALE (corps redressé), par trois pivots emboîtés ; absent = cou d'origine
  const teteMonde = p.teteYaw !== undefined;
  return (
    <>
      {/* pattes arrière (repère racine) : cuisse + grand pied palmé */}
      {[1, -1].map((sx, i) => (
        <Joint key={sx} at={[sx * G.hancheArr[0], G.hancheArr[1], G.hancheArr[2]]} rot={[p.jambes[i], 0, 0]}>
          <Box size={[0.14, 0.14, 0.16]} at={[0, -0.07, 0]} skin={sk.leg} />
          <Box size={[0.17, 0.05, 0.26]} at={[0, -0.155, 0.04]} skin={{ py: sk.foot }} fallback={sk.leg} />
        </Joint>
      ))}
      {/* queue « éventail » (surchauffe) : attachée dans le repère racine, étirée */}
      {p.queueRacine ? (
        <Joint at={p.queueRacine.at} rot={p.queueRacine.rot}>
          <Joint rot={p.queue[0]}>
            <Queue q={p.queue} sk={sk} long={p.queueRacine.long} />
          </Joint>
        </Joint>
      ) : null}
      {/* corps : pivot à l'arrière-bas (allonge : étiré vers l'avant depuis l'arrière) */}
      <Joint at={G.hanche} rot={[p.pitch, 0, 0]}>
        <Joint scale={[1, 1, al]}>
          <Joint at={[0, 0, BL / 2]} scale={[p.torse, respire, p.torse]}>
            <Box size={[BW, BH, BL]} at={[0, BH / 2, 0]} skin={sk.body} />
          </Joint>
        </Joint>
        {/* queue en deux segments (la pointe suit en retard) */}
        {p.queueRacine ? null : (
          <Joint at={G.queue} rot={p.queue[0]}>
            <Queue q={p.queue} sk={sk} />
          </Joint>
        )}
        {/* bras avant (ou bras croisés sur le poitrail : deux avant-bras en croix, une patte à chaque bout) */}
        {p.brasCroises
          ? (
            <Joint at={[0, -0.02, G.epaule[2] * al - 0.13]} scale={[0.35 + 0.65 * p.brasCroises, 1, 1]}>
              {[1, -1].map((sx) => (
                <Box key={sx} size={[0.11, 0.13, 0.15]} at={[sx * 0.275 * p.torse, 0.0, 0.05]} skin={sk.arm} />
              ))}
              <Joint at={[0, -0.05, 0.04]} rot={[0, 15, 0]}>
                <Box size={[0.46, 0.1, 0.11]} skin={sk.arm} />
                <Box size={[0.1, 0.11, 0.125]} at={[-0.2, -0.004, 0]} skin={sk.hand} />
              </Joint>
              <Joint at={[0, -0.085, -0.04]} rot={[0, -15, 0]}>
                <Box size={[0.46, 0.1, 0.11]} skin={sk.arm} />
                <Box size={[0.1, 0.11, 0.125]} at={[0.2, -0.004, 0]} skin={sk.hand} />
              </Joint>
            </Joint>
          )
          : [1, -1].map((sx, i) => (
          <Joint key={sx} at={[sx * G.epaule[0] * p.torse, G.epaule[1], G.epaule[2] * al]} rot={p.bras[i].rot} scale={[1, p.bras[i].len, 1]}>
            <Box size={[0.12, 0.2, 0.12]} at={[0, -0.1, 0]} skin={sk.arm} />
            <Box size={[0.13, 0.05, 0.14]} at={[0, -0.2, 0.015]} skin={sk.hand} />
          </Joint>
        ))}
        {/* tête */}
        <Joint at={[0, G.cou[1] * respire, G.cou[2] * al]} rot={teteMonde ? [-p.pitch, 0, 0] : p.cou}>
         <Joint rot={teteMonde ? [0, p.teteYaw ?? 0, 0] : [0, 0, 0]}>
         <Joint rot={teteMonde ? [p.pitch + p.cou[0], p.cou[1], p.cou[2]] : [0, 0, 0]}>
          <Joint at={G.teteC} scale={teteScale}>
            <Box size={[HW, HH, HD]} skin={headSkin} />
            {/* museau en relief + incisives orange */}
            <Joint at={[0, -HH / 2 + MH / 2, HD / 2 + MD / 2 - 0.0]} scale={[p.museau, p.museau, 1]}>
              <Box size={[MW, MH, MD]} skin={muzSkin} />
            </Joint>
            {p.dentsMetal
              ? ([-1, 1] as const).map((sx) => (
                  <mesh key={sx} position={[sx * 0.037, dentY, HD / 2 + MD - 0.03]} material={dentFerMats(sx < 0 ? 0 : 1, p.dentsMetal!.reflet)} castShadow>
                    <boxGeometry args={[0.07, 0.1 * L, 0.035]} />
                  </mesh>
                ))
              : [-1, 1].map((sx) => <Box key={sx} size={[0.07, 0.1 * L, 0.035]} at={[sx * 0.037, dentY, HD / 2 + MD - 0.03]} skin={sk.dent} />)}
            {/* oreilles */}
            {[1, -1].map((sx, i) => (
              <Joint key={sx} at={[sx * 0.23, HH / 2 - 0.01, -0.06]} rot={p.oreilles[i]}>
                <Box size={[0.11, 0.09, 0.06]} at={[0, 0.045, 0]} skin={sk.ear} />
              </Joint>
            ))}
            {/* ——— vidéo 3 : langue pendante, joues battues par le vent, attributs du vieux castor ——— */}
            {p.langue ? (
              <Joint at={[0.085, -HH / 2 + 0.03, HD / 2 + MD + 0.004]} rot={[0, 0, 7 * Math.sin(p.langue * 9)]}>
                <Box size={[0.085, 0.17 * p.langue, 0.03]} at={[0, -0.085 * p.langue, 0]} color={LANGUE[0]} />
                <Box size={[0.014, 0.12 * p.langue, 0.032]} at={[0, -0.07 * p.langue, 0]} color={LANGUE[1]} />
              </Joint>
            ) : null}
            {p.joues
              ? [-1, 1].map((sx, i) => (
                  <Joint key={sx} at={[sx * (HW / 2 - 0.012), -0.075, HD / 2 - 0.05]} rot={[0, -sx * p.joues![i], sx * p.joues![i] * 0.25]}>
                    <Box size={[0.06, 0.2, 0.24]} at={[sx * 0.03, -0.03, -0.12]} skin={sk.bajoue} />
                  </Joint>
                ))
              : null}
            {variante === 'geronimo' ? (
              <>
                {/* sourcils blancs broussailleux, en surplomb */}
                {([['g', -1], ['d', 1]] as const).map(([cote, sx]) => {
                  const [rang, incl] = SOURCIL_3D[sourcilDe(p.expr, cote)];
                  const y = HH / 2 - (rang + 0.5 + (p.paupiere === 2 ? 0.35 : 0)) * 0.0375;
                  return (
                    <Joint key={cote} at={[sx * 0.15, y, HD / 2 + 0.022]} rot={[0, 0, -sx * incl]}>
                      <Box size={[0.2, 0.062, 0.055]} color={BLANC} />
                      <Box size={[0.05, 0.05, 0.045]} at={[sx * 0.105, -0.012, -0.004]} color={BLANC_OMBRE} />
                    </Joint>
                  );
                })}
                {/* moustaches blanches (elles frémissent avec les oreilles) et favoris */}
                {[1, -1].map((sx, i) => (
                  <group key={sx}>
                    {[14, -12].map((a, j) => (
                      <Joint key={j} at={[sx * (MW / 2 - 0.01), -HH / 2 + MH * (j ? 0.38 : 0.62), HD / 2 + MD * 0.55]} rot={[0, -sx * 18, sx * (a + p.oreilles[i][0] * 0.25)]}>
                        <Box size={[0.16, 0.016, 0.016]} at={[sx * 0.08, 0, 0]} color={BLANC} />
                      </Joint>
                    ))}
                    <Box size={[0.05, 0.13, 0.15]} at={[sx * (HW / 2 + 0.018), -HH / 2 + 0.085, 0.07]} color={BLANC_OMBRE} />
                  </group>
                ))}
              </>
            ) : null}
            {p.branche ? <Branche r={p.branche.r} /> : null}
            {p.etincelle ? (
              <mesh position={p.etincelle.at ?? [0.36, 0.2, HD / 2 + 0.06]} rotation={[0, 0, (p.etincelle.r * Math.PI) / 180]} scale={p.etincelle.s} material={getSparkMat()} renderOrder={3}>
                <planeGeometry args={[0.2, 0.2]} />
              </mesh>
            ) : null}
          </Joint>
         </Joint>
         </Joint>
        </Joint>
      </Joint>
      {p.brindille ? <BrindilleCastor b={p.brindille} /> : null}
    </>
  );
};

export type CastorProps = {
  /** image LOCALE de l'action (0 = début) */
  f: number;
  action: ActionCastor;
  /** position du pivot (au sol sous le centre du corps ; pour 'nage' : à la surface de l'eau ; pour 'nageSousEau' : sous le ventre, dans l'eau) */
  at?: V3;
  /** rotation autour de Y en degrés (0 = regarde +Z) */
  yaw?: number;
  /** 1 = adulte (≈ 1,2 bloc de long), 0,6 = jeune */
  taille?: number;
  /** décale les micro-mouvements (clignements, regards, oreilles…) */
  graine?: string;
  /** impose la direction du regard : [x, y] dans −1..1 (x > 0 vers +X local, y > 0 vers le haut) ; tourne aussi un peu la tête */
  regard?: [number, number];
  // ——— ajouts « vidéo complète » (tous optionnels) ———
  /** regarde ce point du monde (calcule `regard` à partir de at/yaw ; ignoré si `regard` est donné) */
  cible?: V3;
  /** 'ronge' : image locale où l'arbre bascule (même valeur que <ArbreRonge chuteA>) */
  chuteA?: number;
  /** 'ronge' : côté où tombe l'arbre (+1 = +X local, −1 = −X local), même valeur que <ArbreRonge cote> */
  cote?: 1 | -1;
  /** 'grandit' : durée de la croissance 0,5 → 1 (images) */
  duree?: number;
  /** 'nageSousEau' : hauteur MONDE de la surface de l'eau (les bulles disparaissent dessous) */
  surface?: number;
  /** petit signe en voxels au-dessus de la tête (« ? » perplexe, « ! » surpris) */
  signe?: '?' | '!';
  /** image locale d'apparition du signe (défaut : PERPLEXE_SIGNE pour 'perplexe', 0 sinon) */
  signeA?: number;
  // ——— ajouts « castors parachutés » (tous optionnels) ———
  /** 'geronimo' : le vieux castor (pelage grisonnant plus clair, sourcils, moustaches et favoris blancs, paupières lourdes) */
  variante?: Variante;
  /** 'sortCaisse', 'blase' : niveau de « blasé », 1 (un peu sonné), 2 (paupières mi-closes), 3 (totalement résigné) */
  niveau?: 1 | 2 | 3;
  /** 'retourCaisse' : distance (taille 1) jusqu'au centre de la caisse, derrière lui (défaut RETOUR_DISTANCE) */
  distance?: number;
  /** actions assises dans une caisse : [hauteur, z] (taille 1) du dessus du bord avant où s'agrippent les pattes (défaut ASSISE_CAISSE.bord) */
  bord?: [number, number];
  /** 'caisseVent' : force du vent, 0 à 1 (défaut 1) */
  vent?: number;
};

/** Regard (−1..1) vers un point du monde, pour un castor posé en `at` et tourné de `yaw` (deg). */
export function regardVers(at: V3, yaw: number, taille: number, cible: V3): [number, number] {
  const dx = cible[0] - at[0], dz = cible[2] - at[2];
  const dy = cible[1] - (at[1] + 0.8 * taille);
  const a = (yaw * Math.PI) / 180;
  const lx = dx * Math.cos(a) - dz * Math.sin(a);
  const lz = dx * Math.sin(a) + dz * Math.cos(a);
  const ang = (Math.atan2(lx, lz) * 180) / Math.PI;
  const el = (Math.atan2(dy, Math.hypot(lx, lz)) * 180) / Math.PI;
  return [Math.max(-1, Math.min(1, ang / 55)), Math.max(-1, Math.min(1, el / 35))];
}

export const Castor: React.FC<CastorProps> = ({ f, action, at = [0, 0, 0], yaw = 0, taille = 1, graine = 'castor', regard: regardProp, cible, chuteA, cote, duree, surface, signe, signeA, variante, niveau, distance, bord, vent }) => {
  const v = variante === 'geronimo' ? variante : undefined;
  const sk = useMemo(() => makeSkins(v), [v]);
  // l'échelle de 'grandit' est connue avant la pose (pour ramener la surface dans le repère local)
  const p0 = action === 'grandit' ? poseCastor(action, f, graine, { duree }) : null;
  const ech = p0?.echelle ?? 1;
  const surfaceLocale = surface === undefined ? undefined : (surface - at[1]) / (taille * ech);
  const p = p0 ?? poseCastor(action, f, graine, { chuteA, cote, duree, surface: surfaceLocale, niveau, distance, bord, vent });
  const regard = regardProp ?? (cible ? regardVers(at, yaw, taille * ech, cible) : undefined);
  if (regard) {
    p.regard = [Math.max(-1, Math.min(1, regard[0] * 1.5)), Math.max(-1, Math.min(1, regard[1] * 1.5))];
    if (p.teteYaw !== undefined) {
      p.teteYaw += regard[0] * 22;
      p.cou = [p.cou[0] - regard[1] * 12, p.cou[1], p.cou[2]];
    } else p.cou = [p.cou[0] - regard[1] * 12, p.cou[1] + regard[0] * 22, p.cou[2]];
  }
  const avance = deplacementCastor(action, f, 1, cycleBranche(graine), distance);
  // les petits ont une tête proportionnellement plus grosse ; 'grandit' passe d'une proportion à l'autre
  const grosseTete = action === 'grandit' ? 1.16 - 0.16 * Math.max(0, Math.min(1, (taille * ech - 0.5) / 0.4)) : taille < 0.85 ? 1.14 : 1;
  const tSigne = f - (signeA ?? (action === 'perplexe' ? PERPLEXE_SIGNE : 0));
  return (
    <Joint at={at} rot={[0, yaw, 0]} scale={taille * ech}>
      <Joint at={[0, 0, avance]}>
        <Joint at={p.pos} rot={[0, p.yaw, p.roll]} scale={squash(p.s)}>
          <Corps p={p} sk={sk} grosseTete={grosseTete} variante={v} />
        </Joint>
        <Particules parts={p.particules} />
        {signe ? (
          <Joint at={[p.pos[0] + 0.12, p.pos[1] + 1.2, p.pos[2] + 0.3]}>
            <SigneVoxel signe={signe} t={tSigne} />
          </Joint>
        ) : null}
      </Joint>
      {p.buche ? <BucheCastor at={p.buche.p} rot={p.buche.r} scale={p.buche.s} /> : null}
    </Joint>
  );
};
