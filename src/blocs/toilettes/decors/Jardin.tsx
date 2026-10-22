import React from 'react';
import { Cam, V3, project } from '../../kit/camera';
import { orbiteMaison } from '../../maison/decors/index';
import { pose, ressort } from '../../maison/decors/maison/cotes';
import { Bouffee, Bouffees } from '../../maison/decors/maison/eau';
import { Cabane, TrouPeint } from './jardin/cabane';
import { drainsCoupe, filtrationCoupe, fosseCoupe, milieuTuyau, peigneDessus, tuyauCoupe } from './jardin/coupe';
import { Blocs, CJ, COUL, H, clamp01, collecteur, douce, lerp, seg, sortie } from './jardin/outils';

// BRIQUE « jardin » de la vidéo 15 : tout ce qui se passe sur et sous le jardin avant de la maison de la vidéo 14
// (à poser À CÔTÉ de <MaisonTerrain>, même repère). Cabane et trou, tuyau enterré à pente réglable, débordement,
// fosse septique en coupe, épandage en peigne, filtration jusqu'à la nappe. Le souterrain se lit en incrustation
// dans les faces coupées x = +4 et z = +9. Chaque état est une valeur 0…1 (fonction pure de l'image f).

export type PropsSousJardin = {
  /** image GLOBALE (vagues, mouches, bactéries, gouttes) */
  f: number;
  /** le trou se creuse (mottes qui volent, tas de terre) */
  trou?: number;
  /** la cabane tombe et se pose sur le trou (impact à 0,45, rebond, poussière) */
  cabane?: number;
  /** volutes vert pâle autour de la cabane */
  odeursCabane?: number;
  mouches?: number;
  /** neige sur le toit de la cabane (S02) */
  neige?: number;
  /** la porte de la cabane s'entrouvre (0…1) */
  porteCabane?: number;
  /** le tuyau se pose : remontée sous la dalle (0-0,15), sous la maison (0,15-0,55), sous le jardin (0,55-1) */
  tuyau?: number;
  /** −1 trop plat, 0 bonne pente douce, 1 trop penché (animable) */
  pente?: number;
  /** passage d'une chasse dans le tuyau (0 → 1) */
  ecoulement?: number;
  /** le tuyau se remplit et une flaque gris-brun s'étale autour de la cabane */
  deborde?: number;
  /** cabane + trou disparaissent (0-0,16), la cuve tombe du ciel et s'enterre (impact ≈ 0,4), la coupe apparaît, la cuve se remplit (0,62-1) */
  fosse?: number;
  /** dépôt au fond (0-0,4), eau qui s'éclaircit (0,2-0,7), croûte dessus (0,55-0,95) */
  couches?: number;
  /** bactéries pixel qui apparaissent une à une puis grignotent (dépôt et croûte baissent) */
  bacteries?: number;
  /** tranchées de gravier (une par une) puis tuyaux percés qui tombent dedans ; peigne de gravier vu d'en haut */
  drains?: number;
  suintement?: number;
  /** vidéo 15 S13 : eau gris-brun qui sort de la fosse par le tuyau en T vers les drains (0…1) */
  sortieFosse?: number;
  /** nappe bleue (0-0,25), puis l'eau descend sous les drains en s'éclaircissant (0,12-0,8) */
  filtration?: number;
};

const C = CJ.cabane, Fo = CJ.fosse;
const TAS: [number, number, number, number][] = (() => {
  const l: [number, number, number, number][] = [];
  for (let i = 0; i < 20; i++) {
    const a = H(i, 1, 121) * Math.PI * 2, r = 0.42 * Math.sqrt(H(i, 2, 121));
    const s = 0.15 + 0.08 * H(i, 3, 121);
    const y = s / 2 + (0.42 - r) * 0.55 * (i / 20 + 0.4);
    l.push([1.7 + Math.cos(a) * r, y, 6.85 + Math.sin(a) * r * 0.9, s]);
  }
  return l;
})();
const TERRE = ['#6f4b2e', '#5d3f27', '#7a5636', '#664429'];

export const SousJardin: React.FC<PropsSousJardin> = (props) => {
  const {
    f, trou = 0, cabane = 0, odeursCabane = 0, mouches = 0, neige = 0, porteCabane = 0, tuyau = 0, pente = 0, ecoulement = 0, deborde = 0, fosse = 0, couches = 0,
    bacteries = 0, drains = 0, suintement = 0, filtration = 0, sortieFosse = 0,
  } = props;
  const { l, add } = collecteur();
  const bouffees: Bouffee[] = [];
  const parti = douce(seg(fosse, 0.02, 0.16));

  // — trou, tas de terre, mottes —
  const ouv = sortie(seg(trou, 0, 0.6)) * (1 - parti);
  if (trou > 0 && parti < 1) {
    TAS.forEach(([x, y, z, s], i) => {
      const a = seg(trou, 0.05 + (i / TAS.length) * 0.8, 0.12 + (i / TAS.length) * 0.8);
      if (a <= 0) return;
      const k = ressort(a) * (1 - parti);
      add('mat', [x, y * k, z], [s * k, s * k, s * k], TERRE[i % 4], 0, H(i, 4, 121) * 1.5);
    });
    if (trou < 0.95)
      for (let j = 0; j < 3; j++) {
        const t = (((f / 10 + j / 3) % 1) + 1) % 1;
        const x = lerp(C.x, 1.75, t), z = lerp(C.z, 6.85, t) + 0.15 * (j - 1), y = 0.1 + 1.3 * t * (1 - t) * 2;
        add('mat', [x, y, z], [0.13, 0.13, 0.13], TERRE[j], t * 4, t * 3);
      }
  }

  // — cabane —
  const pc = pose(cabane, 0.45);
  const hCab = pc.v < 0 ? pc.h * 6 : pc.h * 1.4;
  if (pc.v >= 0 && pc.v < 1)
    ([[-0.65, -0.65], [0.65, -0.65], [-0.65, 0.65], [0.65, 0.65], [0, 0.75]] as [number, number][]).forEach(([dx, dz], i) =>
      bouffees.push({ p: [C.x + dx, 0.02, C.z + dz], v: pc.v, n: 7, r: 0.55, c: '#b9a88e', s: 0.08, graine: 1200 + i, monte: 0.8 }),
    );
  {
    const v = seg(fosse, 0.04, 0.32);
    if (v > 0 && v < 1) for (let i = 0; i < 4; i++) bouffees.push({ p: [C.x + 0.3 * Math.cos(i * 1.6), 0.4 + i * 0.45, C.z + 0.3 * Math.sin(i * 1.6)], v, n: 9, r: 0.9, c: '#d9d2c4', s: 0.13, graine: 1300 + i, monte: 0.6 });
  }
  const ech = 1 - parti;
  const cabaneVisible = pc.vis && ech > 0.001;

  // — odeurs et mouches (suivent la cabane) —
  if (odeursCabane > 0 && cabaneVisible)
    for (let i = 0; i < 7; i++) {
      const t = (((f / 48 + i / 7) % 1) + 1) % 1;
      const env = Math.sin(Math.PI * t) * clamp01(odeursCabane * 1.5 - H(i, 1, 131) * 0.5);
      if (env <= 0.02) continue;
      const bx = C.x + (H(i, 2, 131) - 0.5) * 1.0, bz = C.z + 0.62 + H(i, 3, 131) * 0.15, by = 0.6 + H(i, 4, 131) * 1.4 + hCab;
      for (let k = 0; k < 3; k++) {
        const u = t - k * 0.04;
        const s = (0.1 + 0.22 * u) * env * (1 - 0.25 * k);
        add('voile', [bx + 0.22 * Math.sin(u * 7 + i) + k * 0.06, by + u * 1.5, bz + 0.25 * u + 0.18 * Math.cos(u * 6 + i)], [s, s * 0.8, s], COUL.odeur, u * 2, u * 3);
      }
    }
  if (mouches > 0 && cabaneVisible)
    for (let i = 0; i < 5; i++) {
      const a = clamp01(mouches * 2 - i * 0.2);
      if (a <= 0) continue;
      const w = 0.8 + 0.4 * H(i, 1, 141), ph = H(i, 2, 141) * 6.28;
      const p: [number, number, number] = [C.x + 0.85 * Math.sin(f * 0.19 * w + ph), 1.3 + hCab + 0.5 * Math.sin(f * 0.31 * w + ph * 2), C.z + 0.25 + 0.8 * Math.cos(f * 0.15 * w + ph)];
      const s = 0.055 * a;
      add('mat', p, [s, s * 0.8, s * 1.2], '#16181c');
      const bat = f % 2 ? 0.7 : -0.5;
      add('lum', [p[0] - 0.03 * a, p[1] + 0.03 * a, p[2]], [0.05 * a, 0.008, 0.035 * a], '#e8eef5', 0, 0.3 + bat);
      add('lum', [p[0] + 0.03 * a, p[1] + 0.03 * a, p[2]], [0.05 * a, 0.008, 0.035 * a], '#e8eef5', 0, -0.3 - bat);
    }

  // — débordement : flaque gris-brun autour de la cabane —
  const fl = sortie(seg(deborde, 0.35, 1)) * (1 - parti);
  if (fl > 0.01) {
    const R = lerp(0.55, 1.6, fl), cel = 0.17;
    for (let i = -10; i <= 10; i++)
      for (let j = -10; j <= 10; j++) {
        const x = C.x + i * cel, z = C.z + j * cel;
        if (x > 3.95 || z > 8.95 || Math.hypot(i * cel, j * cel * 1.1) > R * (0.8 + 0.35 * H(i + 20, j + 20, 151))) continue;
        add('eau', [x, 0.011, z], [cel + 0.002, 0.012, cel + 0.002], (i + j) % 3 ? '#5f5040' : '#6b5a45');
      }
  }

  // — la cuve tombe du ciel et s'enterre —
  const at = 0.55, f0 = 0.15, f1 = 0.6;
  const pf = pose(seg(fosse, f0, f1), at);
  const impact = f0 + (f1 - f0) * at;
  const yCuve = (Fo.haut + Fo.bas) / 2, xc = (Fo.x0 + Fo.x1) / 2, zc = (Fo.z0 + Fo.z1) / 2;
  if (pf.vis && pf.v < 0) {
    // une vraie cuve de béton : corps gris, arêtes, ceinture, couvercle débordant, deux tampons de regard, entrée et sortie
    const y = yCuve + pf.h * 4.5, hh = (Fo.haut - Fo.bas) * pf.sq, lx = Fo.x1 - Fo.x0, lz = Fo.z1 - Fo.z0, yh = y + hh / 2;
    add('mat', [xc, y, zc], [lx, hh, lz], '#8e8f8a');
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as [number, number][])
      add('mat', [xc + dx * (lx / 2 - 0.04), y, zc + dz * (lz / 2 - 0.04)], [0.1, hh + 0.01, 0.1], '#a7a8a2');
    for (const k of [-0.25, 0.2]) add('mat', [xc, y + hh * k, zc], [lx + 0.03, 0.06, lz + 0.03], '#7d7e79');
    add('mat', [xc, yh + 0.05, zc], [lx + 0.12, 0.1, lz + 0.12], '#a3a49e');
    add('mat', [xc, yh + 0.105, zc], [lx + 0.02, 0.012, lz + 0.02], '#8a8b86');
    for (const x of [2.1, 3.3]) {
      add('mat', [x, yh + 0.13, zc], [0.5, 0.05, 0.5], '#6f706b');
      add('mat', [x, yh + 0.16, zc], [0.42, 0.03, 0.42], '#b4b5af');
      add('mat', [x, yh + 0.178, zc], [0.28, 0.008, 0.05], '#5d5e5a');
    }
    // entrée (côté maison, −Z) et sortie (côté drains, +Z)
    add('mat', [CJ.tuyau.x, yh - 0.3, Fo.z0 - 0.15], [0.2, 0.2, 0.3], COUL.pvc);
    add('mat', [CJ.tuyau.x, yh - 0.3, Fo.z0 - 0.301], [0.13, 0.13, 0.004], COUL.interieurTuyau);
    add('mat', [2.6, yh - 0.25, Fo.z1 + 0.15], [0.16, 0.16, 0.3], COUL.pvc);
    add('mat', [2.6, yh - 0.25, Fo.z1 + 0.301], [0.1, 0.1, 0.004], COUL.interieurTuyau);
  }

  {
    const v = seg(fosse, impact, impact + 0.25);
    if (v > 0 && v < 1)
      ([[Fo.x0, Fo.z0], [Fo.x1, Fo.z0], [Fo.x0, Fo.z1], [Fo.x1, Fo.z1], [xc, Fo.z1 + 0.1], [3.98, zc]] as [number, number][]).forEach(([x, z], i) =>
        bouffees.push({ p: [x, 0.02, z], v, n: 8, r: 0.8, c: '#9c8f7c', s: 0.06, graine: 1400 + i, monte: 1.2 }),
      );
  }
  const regard = ressort(seg(fosse, impact, impact + 0.18));
  if (regard > 0.01)
    for (const x of [2.1, 3.3]) {
      add('mat', [x, 0.018 * regard, zc], [0.46 * regard, 0.036 * regard, 0.46 * regard], COUL.beton);
      add('mat', [x, 0.04 * regard, zc], [0.3 * regard, 0.008, 0.04 * regard], COUL.betonSombre);
    }
  const apparition = seg(fosse, impact, impact + 0.2);
  const remplissage = seg(fosse, 0.62, 1);

  // — tuyau, fosse, drains, filtration —
  const sortieEau = tuyauCoupe(add, f, { tuyau, pente, ecoulement, deborde: deborde * (1 - parti) });
  fosseCoupe(add, f, { apparition, remplissage, couches, bacteries, arrivee: Math.max(fosse > 0.62 ? sortieEau : 0, remplissage > 0 && remplissage < 1 ? 1 : 0), sortie: sortieFosse });
  drainsCoupe(add, f, { drains, suintement });
  peigneDessus(add, drains);
  filtrationCoupe(add, f, filtration);

  return (
    <group>
      <TrouPeint ouverture={ouv} />
      {cabaneVisible ? <Cabane h={hCab} sq={pc.sq} echelle={ech} porte={porteCabane} neige={neige} /> : null}
      <Blocs liste={l.mat} genre="mat" max={5000} ombre />
      <Blocs liste={l.lum} genre="lum" max={1500} />
      <Blocs liste={l.eau} genre="eau" max={600} />
      <Blocs liste={l.voile} genre="voile" max={800} />
      <Bouffees liste={bouffees} />
    </group>
  );
};

// ————————————————— repères —————————————————
const CAMERAS = {
  /** S01-S02 : 3/4 avant-droite sur le fond du jardin, la cabane au-dessus des sous-titres, faces coupées dessous */
  jardin: orbiteMaison([2.3, 0.6, 6.4], 38, 15, 11.5, 38),
  /** S09-S10 : presque de face sur la face x = +4, le tuyau enterré de la semelle au bout */
  tuyauCoupe: orbiteMaison([4.0, -1.0, 4.75], 80, 4, 9.2, 36),
  /** S12 (et fin de S11) : la fosse en coupe, ≈ 50 % de la largeur ; pour la cabane qui déborde et la cuve qui tombe, prendre `jardin` */
  fosse: orbiteMaison([4.0, -1.7, 6.8], 70, 8, 6.6, 38),
  /** S13-S14 : le coin avant-droit : sections des tranchées (x = +4), tranchée en long (z = +9), nappe */
  drains: orbiteMaison([2.8, -2.35, 8.4], 38, 6, 9.6, 38),
  /** S15 : tout le circuit (maison, tuyau, fosse, drains, nappe) */
  circuit: orbiteMaison([1.2, -0.3, 4.2], 52, 15, 25, 40),
} satisfies Record<string, Cam>;

const POINTS = {
  /** milieu du tuyau visible à pente douce (voir milieuTuyau(pente) pour suivre la pente) */
  pente: milieuTuyau(0),
  /** centre de la fosse dans la face coupée */
  fosse: [4.02, (Fo.haut + Fo.bas) / 2, (Fo.z0 + Fo.z1) / 2] as V3,
  /** haut de la cabane */
  cabane: [C.x, C.hAvant + 0.1, C.z] as V3,
  trou: [CJ.trou.x, 0, CJ.trou.z] as V3,
  /** sections des tranchées (face x = +4) */
  drains: [4.02, CJ.drains.yTuyau, CJ.drains.z[1]] as V3,
  /** nappe (coin des faces) */
  nappe: [4.02, (CJ.nappe.haut + CJ.nappe.bas) / 2, 8.0] as V3,
  /** pied de la colonne de chute (départ du tuyau) */
  departTuyau: [CJ.tuyau.x, CJ.tuyau.yCharniere, CJ.tuyau.zDepart] as V3,
};

/** Position écran (pixels) d'un point nommé ou d'un point du monde pour une caméra. */
export function ecranJardin(cam: Cam, p: keyof typeof POINTS | V3, largeur = 1080, hauteur = 1920) {
  return project(cam, typeof p === 'string' ? POINTS[p] : p, largeur, hauteur);
}

export const REPERES_JARDIN = {
  cameras: CAMERAS,
  /** demi-largeur des ombres conseillée par caméra (prop shadowSize du Stage) */
  ombres: { jardin: 8, tuyauCoupe: 7, fosse: 6, drains: 9, circuit: 18 },
  points: POINTS,
  mondo: {
    /** S02 : dans la neige devant la porte de la cabane (pieds sur la neige de MaisonTerrain neige = 1), taille conseillée 0,7 */
    s02: [2.95, 0.07, 8.05] as V3,
    /** orientation conseillée (rad, autour de Y) : tourné vers la caméra jardin */
    s02Rotation: 0.65,
  },
  /** milieu du tuyau visible pour une pente donnée (étiquette « 1 À 3 CM / M ») */
  milieuTuyau,
  ecranJardin,
  cotes: CJ,
};
