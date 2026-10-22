import React, { useMemo } from 'react';
import * as THREE from 'three';
import { random } from 'remotion';
import { Box, BoxSkin, FaceKey, Joint, squash } from '../../kit/rig';
import type { V3 } from '../../kit/camera';
import { noise, wobble } from '../../../anim/motion';
import { STYLE_DRING, StyleDring, TONS } from './palette';
import { boite, Bouche, clocheTex, Expression, matiere, Paupieres, PLAQUES, U, visageTex } from './textures';

// DRING — la mascotte-logo de la chaîne : un petit réveil en blocs.
// Une forme simple (un pavé aux coins arrondis en marches), un grand cadran-visage en pixels,
// deux cloches de laiton qui lui servent d'oreilles / de sourcils, un marteau qui fait tic-tac.
// Tout est une fonction pure de l'image f. Origine = le sol, entre les pieds ; regarde vers +Z.

export type { Expression, Bouche } from './textures';

/** Mesures (en pixels de texture ; 1 px = U bloc). */
export const DRING = {
  corps: [16, 16, 9] as V3,
  pied: 2,
  /** hauteur totale approximative, en blocs (pieds + corps + cloches) */
  hauteur: (2 + 16 + 5) * U,
  /** centre du visage, en blocs */
  visageY: (2 + 8) * U,
  /** inclinaison des cloches au repos (degrés, vers l'extérieur) */
  cloche: 30,
};

export type PoseDring = {
  /** hauteur du saut (blocs) */
  y: number;
  /** écrasement / étirement (1 = repos) */
  s: number;
  /** inclinaison du corps, degrés [x, y, z] */
  incl: V3;
  /** angle supplémentaire des cloches gauche / droite (degrés, + = se couche vers l'extérieur) */
  cloches: [number, number];
  /** levée des cloches (pixels) */
  clochesY: [number, number];
  /** angle du marteau (degrés) */
  marteau: number;
  /** mains gauche / droite : 0 = rangées (invisibles), 1 = sorties. Le logo n'a pas de mains. */
  mains: [number, number];
  /** angle des bras gauche / droite (degrés ; 0 = à l'horizontale, − = vers le bas) */
  bras: [number, number];
  /** bras vers l'avant (degrés) */
  brasAvant: [number, number];
  /** écartement des pieds (degrés) */
  pieds: number;
  /** 0 → 1 : posé sur le ventre, pieds rentrés (le logo et la photo de profil : la tête seule) */
  assis: number;
  paupieres: Paupieres;
  regard: [number, number];
  /** bouche du narrateur (0 = celle de l'expression) */
  bouche: Bouche;
};

export type DringProps = {
  /** image locale (pilote la vie : respiration, tic-tac, clignements, regards) */
  f: number;
  expression?: Expression;
  /** regard imposé [−1..1, −1..1] ; sinon petits regards automatiques */
  regard?: [number, number];
  /** images écoulées depuis le dernier changement d'expression (donne un petit rebond) */
  depuis?: number;
  /** 0 → 1 : le réveil sonne (cloches et marteau vibrent) */
  sonne?: number;
  /** 0 → 1 : il parle (ouverture de la bouche, à piloter par le minutage des mots de la voix) */
  parle?: number;
  /** désactive la vie automatique (pose parfaitement neutre, pour un logo figé) */
  fige?: boolean;
  /** corrections de pose ajoutées par-dessus (animations sur mesure) */
  pose?: Partial<PoseDring>;
  at?: V3;
  rot?: V3;
  scale?: number;
  style?: StyleDring;
  /** graine : décale les clignements / regards entre deux Dring à l'écran */
  graine?: string;
};

/** Clignements : un toutes les ~3 s, parfois doublé. Renvoie l'état des paupières. */
export function clignement(f: number, graine = 'dring'): Paupieres {
  const cycle = 86;
  const n = Math.floor(f / cycle);
  const t0 = n * cycle + 18 + Math.floor(random(`${graine}cl${n}`) * 50);
  const double = random(`${graine}dbl${n}`) > 0.7;
  for (const t of double ? [t0, t0 + 9] : [t0]) {
    const u = f - t;
    if (u >= 0 && u < 6) return u < 1 || u >= 5 ? 1 : u < 4 ? 2 : 1;
  }
  return 0;
}

/** Petits regards : valeurs tenues (−1, 0, 1), le plus souvent au centre. */
export function regardAuto(f: number, graine = 'dring'): [number, number] {
  const n = Math.floor((f + 20) / 48);
  const r = random(`${graine}rg${n}`);
  if (r < 0.5) return [0, 0];
  if (r < 0.7) return [1, 0];
  if (r < 0.9) return [-1, 0];
  return [0, -1];
}

/** Tic-tac : le marteau bascule d'un côté à l'autre toutes les 15 images, sec, avec un petit dépassement. */
const ticTac = (f: number) => {
  const n = Math.floor(f / 15), u = f - n * 15;
  const dir = n % 2 ? 1 : -1;
  return dir * (1 - 2 * Math.exp(-u * 0.9) * Math.cos(u * 0.9));
};

/** Bouche du narrateur pour une ouverture 0 → 1. */
export const boucheParle = (ouverture: number): Bouche => (ouverture < 0.2 ? 1 : ouverture < 0.6 ? 2 : 3);

/** Pose complète de Dring à l'image f. */
export function poseDring(f: number, o: Pick<DringProps, 'expression' | 'regard' | 'depuis' | 'sonne' | 'parle' | 'fige' | 'graine'> = {}): PoseDring {
  const { expression = 'neutre', graine = 'dring', fige = false } = o;
  const sonne = o.sonne ?? (expression === 'surpris' ? 1 : 0);
  const vie = fige ? 0 : 1;
  const tt = ticTac(f) * vie;
  const n15 = Math.floor(f / 15), u15 = f - n15 * 15;
  const coup = Math.exp(-u15 * 0.5) * vie; // petite secousse à chaque tic
  const p: PoseDring = {
    y: 0,
    s: 1 + vie * (0.018 * Math.sin((2 * Math.PI * f) / 75) - 0.01 * coup),
    incl: [vie * 1.2 * noise(graine + 'ix', f / 50), vie * 2.5 * noise(graine + 'iy', f / 70), vie * 1.3 * Math.sin((2 * Math.PI * f) / 150)],
    cloches: [(n15 % 2 ? 0 : 3) * coup, (n15 % 2 ? 3 : 0) * coup],
    clochesY: [0, 0],
    marteau: 13 * tt,
    mains: [0, 0],
    bras: [-38 + vie * 3 * Math.sin((2 * Math.PI * f) / 75 + 1), -38 + vie * 3 * Math.sin((2 * Math.PI * f) / 75 + 2)],
    brasAvant: [0, 0],
    pieds: 12,
    assis: 0,
    paupieres: fige ? 0 : clignement(f, graine),
    regard: o.regard ?? (fige ? [0, 0] : regardAuto(f, graine)),
    bouche: o.parle === undefined ? 0 : boucheParle(o.parle),
  };
  // ——— attitudes : chaque expression a sa pose (jamais le même corps avec juste un autre visage) ———
  if (expression === 'curieux') {
    p.incl = [p.incl[0] + 4, p.incl[1] + 10, p.incl[2] - 8];
    p.clochesY = [2, 0]; // la cloche du côté du grand œil se dresse comme un sourcil
    p.cloches = [p.cloches[0] - 20, p.cloches[1] + 8];
    p.regard = o.regard ?? [1, 0];
  } else if (expression === 'clin') {
    p.incl = [p.incl[0], p.incl[1] - 6, p.incl[2] + 7];
    p.s *= 0.97;
    p.cloches = [p.cloches[0] - 6, p.cloches[1] + 22]; // la cloche du côté du clin d'œil se couche
    p.clochesY = [0.5, -0.5];
    p.regard = o.regard ?? [0, 0];
  } else if (expression === 'content') {
    p.s *= 0.96;
    p.cloches = [p.cloches[0] + 6, p.cloches[1] + 6];
  } else if (expression === 'inquiet') {
    // sujets graves : il se tasse, les cloches tombent comme des oreilles, le marteau se fige
    p.s *= 0.96;
    p.incl = [p.incl[0] + 5, p.incl[1], p.incl[2] * 0.5];
    p.cloches = [26 + 1.5 * Math.sin(f / 9), 26 + 1.5 * Math.sin(f / 9 + 1)];
    p.clochesY = [-1, -1];
    p.marteau = 4 * tt;
    p.regard = o.regard ?? [p.regard[0], 0];
  }
  if (sonne > 0) {
    // sonnerie : marteau très rapide, cloches qui tremblent, corps étiré, petits sauts
    const v = Math.sin(f * 2.6), w = Math.sin(f * 3.4 + 1);
    p.marteau = p.marteau * (1 - sonne) + sonne * 24 * v;
    p.cloches = [p.cloches[0] + sonne * (-8 + 6 * w), p.cloches[1] + sonne * (-8 - 6 * w)];
    p.clochesY = [p.clochesY[0] + sonne * (1.4 + 0.5 * w), p.clochesY[1] + sonne * (1.4 - 0.5 * w)];
    p.s *= 1 + sonne * (0.1 + 0.015 * v);
    p.y += sonne * (0.06 + 0.02 * Math.abs(v));
    p.incl = [p.incl[0] - 3 * sonne, p.incl[1], p.incl[2] + sonne * 1.5 * v];
    p.pieds += 8 * sonne;
    if (expression === 'surpris') p.paupieres = 0;
  }
  // rebond à chaque changement d'expression
  if (o.depuis !== undefined) p.s *= 1 + wobble(o.depuis, 0, 0.12, 3.2, 6);
  return p;
}

const px = (v: V3): V3 => [v[0] * U, v[1] * U, v[2] * U];

// ——— pavés à matière propre (le Box du kit n'a qu'une matière mate) ———
type Matiere = { roughness: number; metalness: number; env: number; lueur?: number };
const FACES: FaceKey[] = ['px', 'nx', 'py', 'ny', 'pz', 'nz'];
const matCache = new Map<string, THREE.MeshStandardMaterial>();
function mat(t: THREE.Texture, m: Matiere, lueur = 0): THREE.MeshStandardMaterial {
  const cle = `${t.uuid}:${m.roughness}:${m.metalness}:${m.env}:${lueur}`;
  let x = matCache.get(cle);
  if (!x) {
    x = new THREE.MeshStandardMaterial({ map: t, roughness: m.roughness, metalness: m.metalness, envMapIntensity: m.env });
    if (lueur > 0) {
      x.emissive = new THREE.Color('#ffffff');
      x.emissiveMap = t;
      x.emissiveIntensity = lueur;
    }
    matCache.set(cle, x);
  }
  return x;
}
/** Laiton poli des cloches et des pieds : c'est son reflet qui fait « film ». */
const LAITON: Matiere = { roughness: 0.36, metalness: 0, env: 0.9 };
const EMAIL: Matiere = { roughness: 0.7, metalness: 0, env: 0.4 };
/** Pieds : même or, mais satiné (un reflet ponctuel au ras du sol ferait « défaut »). */
const SATIN: Matiere = { roughness: 0.65, metalness: 0, env: 0.5 };
const MAT: Matiere = { roughness: 0.85, metalness: 0, env: 0.35 };

const Pave: React.FC<{ size: V3; at?: V3; skin: Partial<Record<FaceKey, THREE.Texture>>; matiere: Matiere; lueurAvant?: number }> = ({ size, at = [0, 0, 0], skin, matiere: m, lueurAvant = 0 }) => {
  const materials = useMemo(() => FACES.map((k) => mat(skin[k] as THREE.Texture, m, k === 'pz' ? lueurAvant : 0)), [skin, m, lueurAvant]);
  return (
    <mesh position={at} material={materials} castShadow receiveShadow>
      <boxGeometry args={size} />
    </mesh>
  );
};

/** Corps : quatre pavés croisés = un carré aux coins ronds en marches de pixels (largeur × hauteur). */
const CORPS: [number, number][] = [
  [16, 8],
  [14, 12],
  [12, 14],
  [8, 16],
];

export const Dring: React.FC<DringProps> = (props) => {
  const { f, expression = 'neutre', at = [0, 0, 0], rot = [0, 0, 0], scale = 1, style = STYLE_DRING } = props;
  const base = poseDring(f, props);
  const p: PoseDring = { ...base, ...props.pose };
  const sonne = props.sonne ?? (expression === 'surpris' ? 1 : 0);
  const [, H, D] = DRING.corps;

  const skins = useMemo(() => {
    const s = style;
    const dome: BoxSkin = { ...boite('dome', 7, 3, 7, s.cloches, false), pz: clocheTex('domeF', 7, 3, s.cloches), nz: clocheTex('domeD', 7, 3, s.cloches, false), px: clocheTex('domeC', 7, 3, s.cloches, false), nx: clocheTex('domeC2', 7, 3, s.cloches) };
    return {
      // seul le pavé le plus haut porte l'arête claire, seuls les plus bas portent le bord sombre
      corps: CORPS.map(([w, h], i) => boite(`corps${i}`, w, h, D, s.corps, i === 3, i >= 2)),
      tranche: matiere('tranche', 12, 1, { ...s.cadran, base: [s.cadran.sombre] }, false),
      dome,
      calotte: boite('calotte', 5, 1, 5, s.cloches, false),
      bouton: boite('bouton', 1, 1, 1, s.cloches, false),
      tige: boite('tige', 1, 2, 1, TONS.encre, false),
      tete: boite('tete', 3, 2, 2, TONS.encre, true, false),
      pied: boite('pied', 4, 2, 5, s.pieds),
      bras: boite('bras', 3, 1, 1, TONS.rougeSombre, false),
      eclat: boite('eclat', 2, 1, 1, { ...s.cloches, base: [s.cloches.clair] }, false),
      gant: boite('gant', 3, 3, 3, s.gants),
    } as const;
  }, [style, D]);

  const rx = Math.round(p.regard[0]), ry = Math.round(p.regard[1]);
  const plaques = PLAQUES.map((pl) => ({ pl, tex: visageTex(style, expression, p.paupieres, rx, ry, p.bouche, pl) }));

  const cloche = (cote: -1 | 1, i: 0 | 1) => {
    const leve = Math.max(0, p.clochesY[i]);
    return (
      <Joint key={cote} at={px([cote * 5.5, H - 1.5 + p.clochesY[i], 0])} rot={[0, 0, -cote * (DRING.cloche + p.cloches[i])]}>
        <Box size={px([1, 2 + leve, 1])} at={px([0, -leve / 2, 0])} skin={skins.tige} />
        {/* dôme trapu : 7 × 3 px, seuls les deux coins du haut sont rognés (5 × 1), puis un bouton d'1 px */}
        <Pave size={px([7, 3, 7])} at={px([0, 2.5, 0])} skin={skins.dome as Record<FaceKey, THREE.Texture>} matiere={LAITON} />
        <Pave size={px([5, 1, 5])} at={px([0, 4.5, 0])} skin={skins.calotte as Record<FaceKey, THREE.Texture>} matiere={LAITON} />
        <Pave size={px([1, 1, 1])} at={px([0, 5.5, 0])} skin={skins.bouton as Record<FaceKey, THREE.Texture>} matiere={LAITON} />
      </Joint>
    );
  };
  const main = (cote: -1 | 1, i: 0 | 1) =>
    p.mains[i] > 0.02 ? (
      <Joint key={cote} at={px([cote * 7.5, 6, 0])} rot={[0, -cote * p.brasAvant[i], cote * p.bras[i]]} scale={p.mains[i]}>
        <Box size={px([3, 1, 1])} at={px([cote * 1.5, 0, 0])} skin={skins.bras} />
        <Box size={px([3, 3, 3])} at={px([cote * 4, 0, 0])} skin={skins.gant} />
      </Joint>
    ) : null;

  return (
    <Joint at={at} rot={rot} scale={scale}>
      {/* veilleuse : le cadran éclaire doucement le sol devant lui et le dessous des cloches */}
      {style.veilleuse > 0 ? <pointLight color="#ffe2b0" intensity={style.veilleuse} position={[0, 0.4 + p.y, 1.6]} distance={5} decay={1.8} /> : null}
      {/* pieds : suivent le saut, s'écartent à l'atterrissage */}
      {p.assis < 0.98
        ? ([-1, 1] as const).map((c) => (
            <Joint key={c} at={px([c * 4, p.y / U, 0])} rot={[0, c * p.pieds, 0]} scale={1 - p.assis}>
              <Pave size={px([4, 2, 5])} at={px([0, 1, 0.5])} skin={skins.pied as Record<FaceKey, THREE.Texture>} matiere={SATIN} />
            </Joint>
          ))
        : null}
      {/* corps : pivot sous le corps → l'écrasement part du sol */}
      <Joint at={[0, DRING.pied * U * (1 - p.assis) + p.y, 0]} rot={p.incl} scale={squash(p.s)}>
        {CORPS.map(([w, h], i) => (
          <Pave key={i} size={px([w, h, D - i * 0.12])} at={px([0, H / 2, 0])} skin={skins.corps[i] as Record<FaceKey, THREE.Texture>} matiere={EMAIL} />
        ))}
        {/* cadran-visage : trois plaques croisées (coins ronds), légèrement lumineuses */}
        {plaques.map(({ pl, tex }, i) => (
          <Pave
            key={i}
            size={px([pl[2], pl[3], 1 - i * 0.08])}
            at={px([0, H / 2, D / 2])}
            skin={{ px: skins.tranche, nx: skins.tranche, py: skins.tranche, ny: skins.tranche, pz: tex, nz: skins.tranche }}
            matiere={MAT}
            lueurAvant={style.lueur}
          />
        ))}
        {cloche(-1, 0)}
        {cloche(1, 1)}
        {/* marteau : tige et tête sombres → le haut se lit « or, noir, or » */}
        <Joint at={px([0, H, 0])} rot={[0, 0, -p.marteau]}>
          <Box size={px([1, 2, 1])} at={px([0, 1, 0])} skin={skins.tige} />
          <Box size={px([3, 2, 2])} at={px([0, 3, 0])} skin={skins.tete} />
        </Joint>
        {main(-1, 0)}
        {main(1, 1)}
        {/* éclats de sonnerie : trois petits traits d'or qui battent de chaque côté des cloches */}
        {sonne > 0.25
          ? ([-1, 1] as const).flatMap((c) =>
              [10, 38, 66].map((a, i) => {
                const battement = ((f * 0.22 + i * 0.33 + (c > 0 ? 0.5 : 0)) % 1 + 1) % 1;
                const r = 7.5 + 4 * battement;
                const rad = (a * Math.PI) / 180;
                const t = Math.sin(Math.PI * battement) * sonne;
                return (
                  <Joint key={`${c}${i}`} at={px([c * (7.5 + r * Math.cos(rad)), H + 1.5 + r * Math.sin(rad), 0])} rot={[0, 0, c * a]} scale={Math.max(0.01, t)}>
                    <Box size={px([2.4, 1, 1])} skin={skins.eclat} />
                  </Joint>
                );
              }),
            )
          : null}
      </Joint>
    </Joint>
  );
};
