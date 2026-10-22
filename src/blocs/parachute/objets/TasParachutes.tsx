import React from 'react';
import * as THREE from 'three';
import { Box, Joint, squash } from '../../kit/rig';
import type { V3 } from '../../kit/camera';
import { hash2 } from '../../kit/noise';
import { pixelTexture } from '../../kit/textures';
import { clamp, lerp, memoTex, plus, tourne } from './outils';

// Le gros tas de parachutes pliés des surplus de guerre : des sacs kaki sanglés et des toiles blanches pliées,
// empilés en pyramide bancale, avec un gros ballot de toile kaki posé devant (sa face avant, plate, reçoit le
// tampon « SURPLUS · 1945 »). Prop `degringole` 0 → 1 : le haut du tas vacille, bascule vers l'avant (+Z) et
// s'étale en éboulis ; chaque paquet part à son tour, culbute, tombe, rebondit.
// Origine : AU SOL, au centre de l'empreinte du tas. Le tas dégringole vers +Z.

const PAQUET: V3 = [0.95, 0.42, 0.62];
const [PW, PH, PD] = PAQUET;
const ETAGES: [number, number][] = [[5, 3], [5, 3], [4, 3], [4, 2], [3, 2], [2, 2], [2, 1], [1, 1]];
const PAS_X = PW + 0.03, PAS_Z = PD + 0.04;
const BALLOT: V3 = [2.3, 0.86, 0.5];
const Z_BALLOT = (3 * PAS_Z) / 2 + BALLOT[2] / 2 + 0.03;

/** Dimensions et repères (repère du tas ; convertir avec `pointTas`). */
export const REPERES_TAS = {
  largeur: 5 * PAS_X,
  profondeur: 3 * PAS_Z,
  hauteur: ETAGES.length * PH,
  /** centre de la face avant du ballot : place du tampon « SURPLUS · 1945 » (normale +Z) */
  tampon: [0, BALLOT[1] / 2, Z_BALLOT + BALLOT[2] / 2 + 0.01] as V3,
  /** largeur et hauteur utiles de cette face */
  tamponTaille: [BALLOT[0] - 0.2, BALLOT[1] - 0.16] as [number, number],
  /** où se tient celui qui reçoit le tas (il finit enseveli jusqu'aux épaules) */
  enseveli: [0, 0, Z_BALLOT + 1.55] as V3,
  /** hauteur de l'éboulis à cet endroit, une fois tout tombé */
  hauteurEboulis: 2 * PH,
  /** l'éboulis s'étend jusqu'à ce z */
  finEboulis: Z_BALLOT + 0.7 + 6 * (PD + 0.06),
  sommet: [0, ETAGES.length * PH, 0] as V3,
};

type Paquet = { repos: V3; lacet: number; blanc: boolean; k: number; tombe: null | { cible: V3; rot: V3; retard: number; duree: number; tours: number; saut: number } };
let PAQUETS: Paquet[] | null = null;
function paquets(): Paquet[] {
  if (PAQUETS) return PAQUETS;
  const liste: Paquet[] = [];
  ETAGES.forEach(([nx, nz], k) => {
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const r = (s: number) => hash2(i * 5 + k * 17 + s, j * 7 + k * 3 + s, 950 + s) * 2 - 1;
        // pose en quinconce : un étage sur deux est décalé d'un tiers de paquet
        const dec = (k % 2 ? 0.16 : -0.1) + r(1) * 0.05;
        liste.push({
          repos: [(i - (nx - 1) / 2) * PAS_X + dec, k * PH + PH / 2, (j - (nz - 1) / 2) * PAS_Z + r(2) * 0.04 - k * 0.03],
          lacet: r(3) * 6,
          blanc: hash2(i + k * 3, j + k * 5, 961) < 0.42,
          k,
          tombe: null,
        });
      }
  });
  // cases de l'éboulis : six rangées devant le ballot, une couche partout, une seconde près du tas
  const cases: V3[] = [];
  const rangs = [6, 6, 5, 5, 4, 3];
  for (let couche = 0; couche < 2; couche++)
    for (let r = rangs.length - 1; r >= 0; r--) {
      const n = rangs[r] - couche;
      if (couche === 1 && r > 1) continue;
      for (let c = 0; c < n; c++) {
        const q = (s: number) => hash2(c * 3 + r * 11 + s, couche * 7 + s, 970 + s) * 2 - 1;
        cases.push([(c - (n - 1) / 2) * (PW + 0.07) + q(1) * 0.12, couche * PH + PH / 2, Z_BALLOT + 0.7 + r * (PD + 0.06) + q(2) * 0.08]);
      }
    }
  // les paquets du haut partent les premiers et vont le plus loin
  const tombants = liste.filter((p) => p.k >= 2).sort((a, b) => b.k - a.k || b.repos[2] - a.repos[2]);
  tombants.forEach((p, n) => {
    const c = cases[Math.min(n, cases.length - 1)];
    const r = (s: number) => hash2(n * 13 + s, s * 5 + 1, 980 + s);
    const haut = c[1] > PH;
    p.tombe = {
      cible: c,
      rot: [(r(1) - 0.5) * 14, (r(2) - 0.5) * 70, (r(3) - 0.5) * (haut ? 26 : 10)],
      retard: 0.05 + 0.43 * (n / tombants.length) + r(4) * 0.04,
      duree: 0.3 + 0.1 * r(5),
      tours: r(6) < 0.5 ? 1 : 2,
      saut: 0.25 + 0.5 * r(7),
    };
  });
  return (PAQUETS = liste);
}

// ——— textures ———
const KAKI = ['#6b684a', '#646145', '#737050', '#5e5b40'];
const BLANC = ['#ebe8df', '#e3e0d6', '#f0ede5', '#dddad0'];
function texSac(face: 'cote' | 'dessus' | 'bout', blanc: boolean): THREE.Texture {
  const [w, h] = face === 'cote' ? [15, 7] : face === 'dessus' ? [15, 10] : [10, 7];
  return memoTex(`sac:${face}:${blanc}`, () =>
    pixelTexture(w, h, (x, y) => {
      const t = hash2(x * 3 + (blanc ? 40 : 0), y * 5 + w, 990);
      if (blanc) {
        // toile pliée : plis horizontaux gris, un cordon de suspentes roulées, ficelle kaki
        if (face !== 'dessus' && y % 2 === 1 && t > 0.25) return '#c3c2c0';
        if (face === 'dessus' && x % 3 === 2 && t > 0.3) return '#c9c8c5';
        if (x === 4 || x === w - 5) return '#77784c';
        return BLANC[Math.floor(t * 4)];
      }
      // sac kaki : deux sangles plus sombres, une boucle claire, coutures
      if (x === 3 || x === 4 || x === w - 4 || x === w - 5) return y === (face === 'dessus' ? 5 : 3) ? '#c3c5c9' : '#48452f';
      if (y === 0 || y === h - 1) return '#55523a';
      return KAKI[Math.floor(t * 4)];
    }),
  );
}
function peauSac(blanc: boolean) {
  const c = texSac('cote', blanc), d = texSac('dessus', blanc), b = texSac('bout', blanc);
  return { px: b, nx: b, py: d, ny: d, pz: c, nz: c };
}
function texBallot(face: 'avant' | 'autre'): THREE.Texture {
  return memoTex(`ballot:${face}`, () =>
    pixelTexture(face === 'avant' ? 37 : 8, 14, (x, y) => {
      const t = hash2(x * 3, y * 5, 995);
      if (face === 'avant') {
        // grande face de toile claire (le tampon s'y lit), cousue sur le pourtour, deux sangles aux bouts
        if (x === 2 || x === 3 || x === 33 || x === 34) return '#48452f';
        if (x === 0 || y === 0 || x === 36 || y === 13) return '#7d7b56';
        if ((x === 5 || x === 31 || y === 1 || y === 12) && (x + y) % 2 === 0) return '#8b8962';
        return ['#bdb78f', '#b5af87', '#c3bd96', '#b0aa82'][Math.floor(t * 4)];
      }
      if (y === 0 || y === 13) return '#55523a';
      return KAKI[Math.floor(t * 4)];
    }),
  );
}

const SACS = { kaki: null as ReturnType<typeof peauSac> | null, blanc: null as ReturnType<typeof peauSac> | null };

export type PropsTasParachutes = {
  /** point au sol, au centre de l'empreinte du tas */
  position?: V3;
  /** rotation autour de Y (0 = le tas dégringole vers +Z) */
  lacet?: number;
  /** 0 = tas debout … 1 = tout est tombé et posé */
  degringole?: number;
  /** image courante : le haut du tas vacille (jamais d'objet figé) ; sans elle le tas ne bouge que par `degringole` */
  f?: number;
  /** amplitude du vacillement avant la chute (défaut 1 ; 0 = aucun) */
  vacille?: number;
  /** le ballot du tampon (défaut true) */
  ballot?: boolean;
  /** contenu collé sur la face avant du ballot (origine REPERES_TAS.tampon, face à +Z) : un tampon en 3D, une étiquette */
  children?: React.ReactNode;
  echelle?: number;
};

/** Pose d'un paquet du tas (repère du tas) pour une valeur de `degringole`. */
function posePaquet(p: Paquet, i: number, d: number, f: number, vacille: number): { at: V3; rot: V3; ecrase: number } {
  // avant de partir : les paquets du haut vacillent, de plus en plus fort quand la chute approche
  const hautDuTas = clamp((p.k - 3) / 4);
  const menace = 1 + 5 * clamp(d * 6) * (p.tombe ? 1 : 0.3);
  const vz = vacille * hautDuTas * menace * 0.9 * Math.sin(f * 0.13 + i * 1.7);
  const vx = vacille * hautDuTas * menace * 0.6 * Math.sin(f * 0.17 + i * 0.9);
  if (!p.tombe) {
    // les paquets qui restent tressautent au passage de l'avalanche
    const secousse = Math.sin(Math.PI * clamp(d)) * 0.02 * Math.sin(f * 1.3 + i);
    return { at: [p.repos[0], p.repos[1] + Math.abs(secousse), p.repos[2]], rot: [vx * 0.3, p.lacet, vz * 0.3], ecrase: 1 };
  }
  const tb = p.tombe;
  const t = clamp((d - tb.retard) / tb.duree);
  if (t <= 0) return { at: p.repos, rot: [vx, p.lacet, vz], ecrase: 1 };
  // il glisse d'abord (anticipation), puis part en avant en culbutant ; la chute accélère
  const e = Math.pow(t, 1.5);
  const y = lerp(p.repos[1], tb.cible[1], t * t) + tb.saut * Math.sin(Math.PI * Math.pow(t, 0.7)) * (1 - t * 0.3);
  // après l'arrivée : un rebond amorti et un écrasement de sac mou
  const apres = Math.max(0, d - tb.retard - tb.duree);
  const rebond = 0.2 * Math.exp(-apres / 0.035) * Math.abs(Math.sin(apres * 55));
  const ecrase = 1 - 0.22 * Math.exp(-apres / 0.03) * Math.cos(apres * 60) * (t >= 1 ? 1 : 0);
  const tour = 360 * tb.tours * (1 - Math.pow(1 - t, 1.6));
  return {
    at: [lerp(p.repos[0], tb.cible[0], e), y + rebond, lerp(p.repos[2], tb.cible[2], e)],
    rot: [tb.rot[0] * t + tour, lerp(p.lacet, tb.rot[1], t), tb.rot[2] * t],
    ecrase,
  };
}

export const TasParachutes: React.FC<PropsTasParachutes> = ({ position = [0, 0, 0], lacet = 0, degringole = 0, f = 0, vacille = 1, ballot = true, children, echelle = 1 }) => {
  SACS.kaki ??= peauSac(false);
  SACS.blanc ??= peauSac(true);
  const d = clamp(degringole);
  // le ballot encaisse l'avalanche : il s'écrase un peu puis reprend sa forme
  const choc = 1 - 0.07 * Math.sin(Math.PI * clamp((d - 0.1) / 0.5));
  return (
    <Joint at={position} rot={[0, lacet, 0]} scale={echelle}>
      {paquets().map((p, i) => {
        const q = posePaquet(p, i, d, f, vacille);
        return (
          <Joint key={i} at={[q.at[0], q.at[1] - PH / 2, q.at[2]]}>
            <Joint at={[0, PH / 2, 0]} rot={q.rot}>
              <Joint at={[0, -PH / 2, 0]} scale={squash(q.ecrase)}>
                <Box size={PAQUET} at={[0, PH / 2, 0]} skin={p.blanc ? SACS.blanc! : SACS.kaki!} />
              </Joint>
            </Joint>
          </Joint>
        );
      })}
      {ballot ? (
        <Joint at={[0, 0, Z_BALLOT]} scale={squash(choc)}>
          <Box size={BALLOT} at={[0, BALLOT[1] / 2, 0]} skin={{ pz: texBallot('avant') }} fallback={texBallot('autre')} />
          {children ? <group position={[0, BALLOT[1] / 2, BALLOT[2] / 2 + 0.01]}>{children}</group> : null}
        </Joint>
      ) : null}
    </Joint>
  );
};

/** Point du repère du tas → point du monde. */
export function pointTas(local: V3, position: V3 = [0, 0, 0], lacet = 0, echelle = 1): V3 {
  return plus(position, tourne([local[0] * echelle, local[1] * echelle, local[2] * echelle], [0, lacet, 0]));
}

/** Images marquantes d'une dégringolade jouée de `debut` à `fin` (pour caler sons, poussière, tête qui ressort). */
export function instantsTas(debut: number, fin: number): { vacille: number; premier: number; grosDuTas: number; dernier: number; pose: number } {
  const a = (u: number) => Math.round(debut + (fin - debut) * u);
  return { vacille: debut, premier: a(0.05), grosDuTas: a(0.55), dernier: a(0.88), pose: fin };
}
