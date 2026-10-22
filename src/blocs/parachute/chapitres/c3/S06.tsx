import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, bump, kf, wobble } from '../../../../anim/motion';
import { Cam, V3, camKeys, project, shake } from '../../../kit/camera';
import { hash2 } from '../../../kit/noise';
import { Box, Joint, squash } from '../../../kit/rig';
import { Stage } from '../../../kit/Stage';
import { Humain, ouverturePorte, repereHumain } from '../../../persos/Humain';
import type { Etape } from '../../../persos/Humain';
import { Poussiere } from '../../../pyramide/objets';
import { Hangar, LOOK_HANGAR, REPERES_HANGAR as RH } from '../../decors/Hangar';
import { TAMPON_CLAQUE, TamponSurplus, TEXTES } from '../../habillage/index';
import { Ampoule, REPERES_TAS, TasParachutes, allumageAmpoule, pointTas, texToile } from '../../objets';
import { H, SHOTS, W, motDe } from '../../timing';
import { lisse, mel, mel3, sat } from './commun';
import type { EssaiC3 } from './commun';

// S06 — LE HANGAR (L06 « Mais des parachutes de la guerre, il en restait plein. », 2,9 s : tout va vite)
// Contre-jour : la porte du fond est déjà entrouverte à la coupe, le garde entre de deux pas (son visage sort de
// l'embrasure surexposée), lève la tête vers l'énorme tas de parachutes au ballot marqué « SURPLUS · 1945 » ; le tas
// vacille, lui dégringole dessus sur « il en restait », la caméra file sur l'éboulis ; sa tête ressort, sonnée, sur
// « plein », l'ampoule de l'idée s'allume (ding) et le chapeau lui retombe de travers sur la tête.
// Tout est calé sur les mots de L06 (motDe) : aucun numéro d'image en dur.
//
// Mise en place (le tas de la brique « objets » dégringole le long de SON +Z et son éboulis s'étale de 2 à 5,4 devant
// lui : pour qu'il tombe sur un garde qui vient d'entrer par la porte du fond, le tas est tourné de plus de 90°) :
// la caméra voit donc le tas par le bout ; le ballot de la brique (côté chute, invisible d'ici) est remplacé par un
// ballot maison adossé au bout du tas, face à la caméra : c'est lui qui porte le tampon.

const S = SHOTS.S06;
const m = (fragment: string) => motDe('L06', fragment);

// ——— les instants (images GLOBALES) ———
/** l'action du garde a commencé K images avant la coupe : la porte est déjà entrouverte à la première image */
const K = 8;
const T_LEVE = m('parachutes') + 2; // il lève la tête vers le tas
const T_CHUTE = m('guerre') + 3; // le tas part
const DUREE_CHUTE = 30;
const T_CHOC = m('il') + 1; // les premiers paquets l'atteignent
const T_SORT = m('restait') + 6; // sa tête ressort
const T_DING = m('plein') + 2; // l'ampoule
const T_TAMPON = S.from + 3;
/** Instants exportés pour les repères sonores (CUES_C3). */
export const T06 = {
  porteButee: S.from + 9,
  tampon: T_TAMPON + TAMPON_CLAQUE,
  leve: T_LEVE,
  chute: T_CHUTE,
  choc: T_CHOC,
  sort: T_SORT,
  chapeau: T_SORT + 13,
  ding: T_DING,
};

// ——— la mise en place ———
const REGLAGES = {
  /** lacet du tas (degrés) : direction de la dégringolade = (sin, cos) */
  lacet: 110,
  ech: 0.9,
  cx: -2.25,
  cz: -4.45,
  /** distance du garde enseveli au centre du tas, le long de la dégringolade */
  dist: 2.45,
  /** décalage du garde en travers de la dégringolade (vers la caméra) */
  travers: 0.35,
  yaw: -16,
  /** ballot du tampon : décalage le long du bout du tas, et écart */
  ballotZ: 0.4,
  tasY: 0.8,
};
type Reglages = typeof REGLAGES;
type Mise = ReturnType<typeof calculeMise>;
function calculeMise(r: Reglages) {
  const a = (r.lacet * Math.PI) / 180;
  const dir: V3 = [Math.sin(a), 0, Math.cos(a)];
  const centre: V3 = [r.cx, 0, r.cz];
  const garde: V3 = [centre[0] + dir[0] * r.dist + dir[2] * -r.travers, 0, centre[2] + dir[2] * r.dist + dir[0] * r.travers];
  const entree: V3 = [RH.porte.seuil[0] - 0.1, 0, RH.porte.z + 0.5];
  // ballot maison, dans le repère du tas : adossé au bout −X (le bout tourné vers la caméra), face vers −X
  const xBallot = -(REPERES_TAS.largeur / 2 + 0.3);
  const ballot: V3 = [xBallot, 0.8, r.ballotZ];
  const face = (dz: number): V3 => pointTas([xBallot - 0.26, 1.23, r.ballotZ + dz], centre, r.lacet, r.ech);
  return { r, dir, centre, garde, entree, ballot, tampon: face(0), tamponBords: [face(-0.98), face(0.98)] as [V3, V3], sommet: pointTas([0, REPERES_TAS.hauteur, 0.2], centre, r.lacet, r.ech) };
}
const mises = new Map<string, Mise>();
function mise(sur?: Record<string, number>): Mise {
  const cle = JSON.stringify(sur ?? {});
  let v = mises.get(cle);
  if (!v) mises.set(cle, (v = calculeMise({ ...REGLAGES, ...(sur ?? {}) } as Reglages)));
  return v;
}

// ——— le garde ———
const horloge = (f: number) => f - S.from + K;
const DE_ENSEVELI = horloge(T_CHOC) - 12;
const suite = (tasY: number): Etape[] => [
  { de: 0, action: 'ouvrePorte', cote: 1, cles: { main: 2, pousse: K - 1, leve: horloge(T_LEVE) } },
  { de: DE_ENSEVELI, action: 'enseveli', cote: 1, cles: { choc: 12, sort: horloge(T_SORT) - DE_ENSEVELI, idee: horloge(T_DING) - DE_ENSEVELI }, fondu: 4, tasY, tourne: 8 },
];
const suites = new Map<number, Etape[]>();
const laSuite = (tasY: number) => {
  let s = suites.get(tasY);
  if (!s) suites.set(tasY, (s = suite(tasY)));
  return s;
};
const FIN_ENTREE = S.from + 18;
/** Où est le garde : il entre de trois pas vifs (trois petits bonds) pendant que la porte finit de s'ouvrir. */
function placeGarde(f: number, M: Mise): V3 {
  const a = S.from, b = S.from + 6, c = S.from + 12, d = FIN_ENTREE;
  const u = kf(f, [[a, 0], [b, 0.36, E.inOut], [c, 0.7, E.inOut], [d, 1, E.inOut]]);
  const p = mel3(M.entree, M.garde, u);
  return [p[0], 0.07 * (bump(f, a, b) + bump(f, b, c) + bump(f, c, d)), p[2]];
}

// ——— les sacs d'appoint : ceux qui lui tombent VRAIMENT dessus et font un éboulis opaque autour de lui ———
// (l'éboulis de la brique ne monte qu'à 0,84 par endroits et laisse des jours : sans eux on verrait le garde s'enfoncer)
const SAC: V3 = [0.86, 0.38, 0.56];
const VOL = 9; // images de chute d'un sac
type Sac = { fin: V3; de: V3; lacet: number; penche: number; blanc: boolean; pose: number; couche: number; vers: V3 };
const lesSacs = new Map<Mise, Sac[]>();
function sacs(M: Mise): Sac[] {
  let liste = lesSacs.get(M);
  if (liste) return liste;
  liste = [];
  const g = M.garde;
  const r = (i: number, k: number) => hash2(i * 7 + k, k * 13 + 3, 610 + k);
  const pousse = (couche: number, n: number, rx: number, rz: number, dec: number, t0: number, t1: number) => {
    for (let i = 0; i < n; i++) {
      const id = liste!.length;
      const an = ((i + dec) / n) * Math.PI * 2;
      const vers: V3 = [Math.cos(an), 0, Math.sin(an)];
      const k = couche === 2 ? (i ? 0.2 : -0.2) : 1;
      const fin: V3 = couche === 2 ? [g[0] + k * 0.9, SAC[1] * 2.5, g[2] + 0.06 - k * 0.3] : [g[0] + vers[0] * rx + (r(id, 1) - 0.5) * 0.08, SAC[1] * (couche + 0.5), g[2] + vers[2] * rz + (r(id, 2) - 0.5) * 0.08];
      const de: V3 = [M.sommet[0] + (r(id, 3) - 0.5) * 1.1 + M.dir[0] * 0.5, M.sommet[1] - 0.2 - r(id, 4) * 0.9, M.sommet[2] + (r(id, 5) - 0.5) * 0.8 + M.dir[2] * 0.5];
      liste!.push({
        fin,
        de,
        lacet: couche === 2 ? (i ? 104 : 22) : (-an * 180) / Math.PI + 90 + (r(id, 6) - 0.5) * 24,
        penche: (r(id, 7) - 0.5) * (couche ? 16 : 7),
        blanc: r(id, 8) < 0.4,
        pose: Math.round(mel(t0, t1, n > 1 ? i / (n - 1) : 0) + r(id, 9)),
        couche,
        vers: couche === 2 ? [i ? 1 : -1, 0, i ? -0.25 : 0.5] : vers,
      });
    }
  };
  pousse(0, 8, 0.8, 0.62, 0.3, -3, 1);
  pousse(1, 6, 0.55, 0.43, 0.75, 1, 4);
  pousse(2, 2, 0, 0, 0, 4, 5);
  lesSacs.set(M, liste);
  return liste;
}
const KAKI = ['#6b684a', '#646145', '#737050', '#5e5b40'];
const BLANC = ['#ebe8df', '#e3e0d6', '#f0ede5', '#dddad0'];
const SANGLE = '#48452f';
const SacAppoint: React.FC<{ s: Sac; f: number }> = ({ s, f }) => {
  const t = f - (T_CHOC + s.pose - VOL);
  if (t < 0) return null;
  const u = sat(t / VOL);
  const ap = Math.max(0, t - VOL);
  let p: V3 = [mel(s.de[0], s.fin[0], Math.pow(u, 1.15)), mel(s.de[1], s.fin[1], u * u) + 0.55 * Math.sin(Math.PI * u) * (1 - u), mel(s.de[2], s.fin[2], Math.pow(u, 1.15))];
  let tour = 360 * (1 - Math.pow(1 - u, 1.5)) * (s.blanc ? 1 : -1);
  let ecrase = u >= 1 ? 1 - 0.22 * Math.exp(-ap / 3) * Math.cos(ap * 0.9) : 1.06;
  p[1] += u >= 1 ? 0.09 * Math.exp(-ap / 3.5) * Math.abs(Math.sin(ap * 0.8)) : 0;
  if (s.couche === 2 && f >= T_SORT - 1) {
    // les deux sacs du dessus : la tête qui jaillit les fait voler
    const v = sat((f - (T_SORT - 1)) / 13);
    const loin = 1.5 * E.out(v);
    p = [s.fin[0] + s.vers[0] * loin, mel(s.fin[1], SAC[1] / 2, v * v) + 0.95 * Math.sin(Math.PI * Math.pow(v, 0.8)) * (1 - 0.4 * v), s.fin[2] + s.vers[2] * loin];
    tour += 380 * E.out(v) * s.vers[0];
    ecrase = v >= 1 ? 1 - 0.18 * Math.exp(-(f - T_SORT - 12) / 3) : 1.08;
  } else if (s.couche === 1) {
    // ceux d'autour s'écartent d'un rien et tressautent
    const w = wobble(f, T_SORT - 1, 0.07, 3, 6);
    p = [p[0] + s.vers[0] * (0.05 * lisse(T_SORT - 2, T_SORT + 2, f) + w), p[1] + Math.abs(w) * 0.6, p[2] + s.vers[2] * (0.05 * lisse(T_SORT - 2, T_SORT + 2, f) + w)];
  }
  const peau = texToile(s.blanc ? 'c3sacBlanc' : 'c3sacKaki', 15, 7, s.blanc ? BLANC : KAKI, s.blanc ? { bandes: { tous: 2, couleur: '#c8c7c3', sens: 'h' } } : { bord: '#55523a' });
  return (
    <Joint at={[p[0], p[1] - SAC[1] / 2, p[2]]}>
      <Joint at={[0, SAC[1] / 2, 0]} rot={[tour, s.lacet, s.penche * u]}>
        <Joint at={[0, -SAC[1] / 2, 0]} scale={squash(ecrase)}>
          <Box size={SAC} at={[0, SAC[1] / 2, 0]} skin={peau} />
          {[-0.2, 0.2].map((x) => (
            <Box key={x} size={[0.09, SAC[1] + 0.012, SAC[2] + 0.012]} at={[x, SAC[1] / 2, 0]} color={s.blanc ? '#77784c' : SANGLE} />
          ))}
        </Joint>
      </Joint>
    </Joint>
  );
};

// ——— la caméra : plan presque fixe (elle glisse à peine), puis elle file sur l'éboulis pendant qu'il est enseveli ———
function cameras(M: Mise): { a: Cam; b: Cam; c: Cam; d: Cam } {
  const g = M.garde;
  return {
    a: { pos: [-0.2, 2.3, 8.1], target: [-0.72, 0.9, -5], fov: 42 },
    b: { pos: [-0.05, 2.25, 7.5], target: [-0.66, 0.92, -5], fov: 41 },
    c: { pos: [g[0] + 1.6, 1.75, g[2] + 5.7], target: [g[0] - 0.02, 1.17, g[2]], fov: 32, bokeh: 1.4 },
    d: { pos: [g[0] + 1.45, 1.72, g[2] + 5.3], target: [g[0], 1.2, g[2]], fov: 32, bokeh: 1.4 },
  };
}
export function camS06(f: number, M: Mise = mise()): Cam {
  const C = cameras(M);
  const base = camKeys(f, [
    [S.from, C.a],
    [T_CHOC - 2, C.b, E.linear],
    [T_SORT - 2, C.c, E.inOut],
    [S.to, C.d, E.linear],
  ]);
  // le choc de l'avalanche, puis le petit sursaut de la tête qui ressort
  return shake(shake(base, f, T_CHOC + 1, 0.07, 9, 8), f, T_SORT, 0.025, 10, 9);
}

const POUSSIERE_TOILE = ['#f1ecdf', '#e4dccb', '#d6ccb6', '#c9b996', '#fbf8ef'];

export const PlanS06: React.FC<{ f: number; essai?: EssaiC3 }> = ({ f, essai }) => {
  const M = mise(essai?.r);
  const cam = essai?.cam ?? camS06(f, M);
  const c = horloge(f);
  const porte = ouverturePorte(c, laSuite(M.r.tasY)[0].cles);
  const seq = laSuite(M.r.tasY);
  const at = f < FIN_ENTREE ? placeGarde(f, M) : M.garde;
  // il regarde le tas (en haut, sur sa droite) dès qu'il a levé la tête, jusqu'à ce qu'il se protège
  const voit = lisse(T_LEVE + 3, T_LEVE + 9, f) * (1 - lisse(T_CHOC - 12, T_CHOC - 8, f));
  // le tas : il vacille de plus en plus fort dès que le garde a levé la tête, puis part
  const menace = 1 + 4 * lisse(T_LEVE, T_CHUTE, f);
  const degringole = sat((f - T_CHUTE) / DUREE_CHUTE);
  // l'ampoule : au-dessus de sa tête, tournée vers la caméra
  const lampe = f >= T_DING ? repereHumain('ampoule', { f: c, sequence: seq, at: M.garde, yaw: M.r.yaw, graine: 'elmo' }) : null;
  const al = allumageAmpoule(f - T_DING);
  // le tampon : sur la face du ballot, à sa taille et incliné comme elle à l'écran
  const camTampon = essai?.cam ?? camS06(T06.tampon, M);
  const [bg, bd] = M.tamponBords.map((p) => project(camTampon, p, W, H));
  const tp = project(cam, M.tampon, W, H);
  const largeurFace = Math.hypot(bd.x - bg.x, bd.y - bg.y);
  const penteFace = (Math.atan2(bd.y - bg.y, bd.x - bg.x) * 180) / Math.PI;
  return (
    <AbsoluteFill style={{ background: '#0c0906' }}>
      <Stage width={W} height={H} cam={cam} look={LOOK_HANGAR} {...RH.ombres} frame={f}>
        <Hangar f={f} porte={porte} appoint={false} />
        {/* les lampes d'appoint du décor, refaites ici : son rebond de soleil (34) brûlait le garde à deux pas de la porte */}
        <directionalLight position={[3, 5, 16]} color="#8fa6da" intensity={0.3} />
        <pointLight position={[-4.6, 4.0, 0.9]} color="#ffb060" intensity={16} distance={11} decay={2} />
        <pointLight position={[2.1, 1.0, RH.porte.z + 3.2]} color="#ffcf96" intensity={9 * lisse(0.05, 0.9, porte)} distance={13} decay={2} />
        <TasParachutes position={M.centre} lacet={M.r.lacet} echelle={M.r.ech} degringole={degringole} f={f} vacille={menace} ballot={false} />
        {/* le ballot du tampon, adossé au bout du tas, face à la caméra ; il encaisse le départ de l'avalanche */}
        <Joint at={M.centre} rot={[0, M.r.lacet, 0]} scale={M.r.ech}>
          <Joint at={M.ballot} rot={[0, -90, wobble(f, T_CHUTE + 4, 2.5, 3, 5)]} scale={squash(1 - 0.06 * bump(f, T_CHUTE + 2, T_CHUTE + 14))}>
            {/* un second ballot dessous : le tampon monte au-dessus de la bande des sous-titres */}
            <Box size={[2.4, 0.8, 0.56]} at={[0.06, -0.4, -0.02]} skin={texToile('c3ballotCote', 8, 14, KAKI, { bord: '#55523a' })} />
            <Box size={[2.3, 0.86, 0.5]} at={[0, 0.43, 0]} skin={{ pz: texToile('c3ballotFace', 37, 14, ['#c3bd96', '#bbb58d', '#c9c39d', '#b6b088'], { bord: '#7d7b56' }) }} fallback={texToile('c3ballotCote', 8, 14, KAKI, { bord: '#55523a' })} />
            {[-0.98, 0.98].map((x) => (
              <Box key={x} size={[0.1, 0.875, 0.515]} at={[x, 0.43, 0]} color={SANGLE} />
            ))}
          </Joint>
        </Joint>
        <Humain f={c} sequence={seq} tenue="garde" graine="elmo" at={at} yaw={M.r.yaw} regard={voit > 0.05 ? [-0.75 * voit, 0.3 * voit] : undefined} />
        {sacs(M).map((s, i) => (
          <SacAppoint key={i} s={s} f={f} />
        ))}
        {/* poussière de toile : le choc, les sacs qui roulent, la tête qui ressort */}
        <Poussiere f={f} origine={[M.garde[0], 0.25, M.garde[2]]} depart={T_CHOC + 1} anneau={0.85} quantite={70} couleur={POUSSIERE_TOILE} taille={2.6} force={1.5} vie={26} sol={0} graine={61} />
        <Poussiere f={f} origine={[M.garde[0], M.r.tasY + 0.1, M.garde[2]]} depart={T_SORT} quantite={26} etendue={[0.3, 0.05, 0.3]} ouverture={50} couleur={POUSSIERE_TOILE} taille={2.2} force={1.7} vie={18} pesanteur={7} sol={0} graine={63} />
        {/* un peu de lumière sur son visage (sans elle, le contre-jour de la porte le laisse dans le noir) */}
        <pointLight position={[at[0] - 1.3, 1.9, at[2] + 3.2]} color="#ffe3c2" intensity={2.2 + 2.2 * lisse(T_SORT - 6, T_SORT + 2, f)} distance={8} decay={1.8} />
        {lampe ? <Ampoule position={[lampe[0], lampe[1] + 0.05, lampe[2]]} allume={al.allume} echelle={al.echelle * 1.15} f={f} rotation={[0, -4, 0]} lumiere={0.45} /> : null}
      </Stage>
      <TamponSurplus f={f} debut={T_TAMPON} fin={T_CHOC - 6} x={tp.x} y={tp.y} texte={TEXTES.S06.texte} px={8} largeurMax={Math.max(260, largeurFace * 0.8)} rot={penteFace - 2} />
    </AbsoluteFill>
  );
};

/** Aides de contrôle : où sont le garde et le ballot (monde) dans la mise en place par défaut. */
export const REPERES_S06 = { garde: mise().garde, tampon: mise().tampon, centre: mise().centre };
