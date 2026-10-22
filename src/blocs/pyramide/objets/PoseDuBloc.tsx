import React from 'react';
import type { V3 } from '../../kit/camera';
import { hash2 } from '../../kit/noise';
import { BlocPierre, VarianteBloc } from './BlocPierre';
import { Cube, Cubes } from './pave';
import { Eclats, Poussiere } from './particules';
import { instantsPose, OptionsPose, poseBloc } from './pose';

// LA POSE, prête à l'emploi : le bloc (transformé par poseBloc) et tout ce que l'impact chasse :
//   – des grains qui tombent du bord du traîneau pendant que la pierre racle le bois ;
//   – au « toc » : un souffle de poussière au ras du sol, deux lames de poussière qui giclent des joints
//     verticaux, trois bouffées qui montent des joints du dessus, un nuage lent qui traîne, des éclats ;
//   – un bourrelet de mortier clair qui déborde sous le bloc et dans les joints, et RESTE (les blocs du
//     cœur étaient calés au mortier de gypse : pas de joints « ajustés à sec »).
// Le traîneau, les leviers, la secousse de caméra et le son restent au réalisateur : voir instantsPose.

export const COULEURS_MORTIER = ['#b3a196', '#a59184', '#978277', '#bdaea4'];

export type PropsPoseDuBloc = OptionsPose & {
  /** image courante (même repère que `impact`) */
  f: number;
  /** 'calcaire' (défaut), 'clair' ou 'moyen' ; `notreBloc` = la variante de « notre bloc » */
  variante?: VarianteBloc;
  notreBloc?: boolean;
  /** cellule et teinte du bloc (voir BlocPierre : la même cellule que sur le traîneau) */
  cellule?: V3;
  teinte?: number | V3;
  /** variante du tirage de la poussière et du mortier (défaut 0 ; en changer d'un bloc à l'autre) */
  graine?: number;
  /** quantité de poussière : 0 = aucune, 1 = normale (défaut), 2 = double */
  poussiere?: number;
  /** bourrelet de mortier qui déborde à l'impact et reste (défaut true) */
  mortier?: boolean;
  /** voisins du logement : la poussière gicle de leurs joints (défaut : gauche, droite et fond) */
  voisins?: { gauche?: boolean; droite?: boolean; fond?: boolean };
  /** couleur(s) de la poussière (défaut : COULEURS_POUSSIERE) */
  couleurPoussiere?: string | string[];
};

const abs3 = (v: V3, k: number, y = 0): V3 => [Math.abs(v[0]) * k, y, Math.abs(v[2]) * k];

export const PoseDuBloc: React.FC<PropsPoseDuBloc> = (p) => {
  const { f } = p;
  const pose = poseBloc(f, p);
  const ins = instantsPose(p);
  const c = p.taille ?? 1;
  const I = p.impact;
  const L = p.logement;
  const d = pose.direction;
  const perp: V3 = [d[2], 0, -d[0]]; // vers la gauche quand on regarde dans le sens de la glisse
  const q = Math.max(0, p.poussiere ?? 1);
  const n = (k: number) => Math.round(k * q);
  const v = { gauche: true, droite: true, fond: true, ...(p.voisins ?? {}) };
  const g = p.graine ?? 0;
  const col = p.couleurPoussiere;
  /** point du logement : `a` le long de la glisse (0 = centre, −0,5 = bouche), `b` en travers, `h` en hauteur */
  const P = (a: number, b: number, h: number): V3 => [L[0] + (d[0] * a + perp[0] * b) * c, L[1] + h * c, L[2] + (d[2] * a + perp[2] * b) * c];
  const bouche = P(-0.5, 0, 0.04);
  const recul: V3 = [-d[0], 0, -d[2]]; // de la rangée vers le traîneau
  const bordTraineau: V3 = [p.depart[0] + d[0] * 0.5625 * c, p.depart[1] - 0.02, p.depart[2] + d[2] * 0.5625 * c];

  // ——— mortier : petits pavés gris-rosé qui sortent sous l'arête avant et au bas des joints, avec un dépassement élastique ———
  const mortier: Cube[] = [];
  if ((p.mortier ?? true) && f >= I) {
    const t = f - I;
    const sortie = Math.min(1, t / 3) * (1 + 0.35 * Math.exp(-0.5 * t) * Math.sin(1.1 * t));
    const r = (i: number, k: number) => hash2(i * 13 + k, g * 7 + k * 3, 90 + k);
    const boite = (larg: number, haut: number, prof: number): V3 => [Math.abs(perp[0]) * larg + Math.abs(d[0]) * prof, haut, Math.abs(perp[2]) * larg + Math.abs(d[2]) * prof];
    for (let i = 0; i < 10; i++) {
      if (r(i, 5) < 0.2) continue; // bourrelet irrégulier : des manques
      const lat = -0.47 + (i + r(i, 0) * 0.8) * 0.097;
      const prof = (0.035 + 0.085 * r(i, 1) * r(i, 1)) * sortie;
      const larg = 0.06 + 0.1 * r(i, 2), haut = (0.03 + 0.045 * r(i, 3)) * (0.6 + 0.4 * sortie);
      const at = P(-0.5 - prof / 2 + 0.01, lat, haut / 2);
      mortier.push({ p: at, t: boite(larg * c, haut * c, prof * c), couleur: COULEURS_MORTIER[Math.floor(r(i, 4) * COULEURS_MORTIER.length)] });
    }
    // dans les deux joints verticaux : quelques coulures basses
    for (const cote of [-1, 1]) {
      if ((cote > 0 && !v.gauche) || (cote < 0 && !v.droite)) continue;
      for (let i = 0; i < 3; i++) {
        const k = 20 + i + (cote > 0 ? 0 : 7);
        if (r(k, 5) < 0.4) continue;
        const prof = (0.025 + 0.04 * r(k, 1)) * sortie;
        const haut = 0.05 + 0.07 * r(k, 3);
        const y = 0.05 + i * 0.13 + 0.06 * r(k, 0);
        const at = P(-0.5 - prof / 2 + 0.008, cote * 0.5, y);
        mortier.push({ p: at, t: boite(0.03 * c, haut * c, prof * c), couleur: COULEURS_MORTIER[Math.floor(r(k, 4) * COULEURS_MORTIER.length)] });
      }
    }
  }

  return (
    <>
      <BlocPierre pose={pose} variante={p.variante} notreBloc={p.notreBloc} cellule={p.cellule} teinte={p.teinte} taille={c} />
      <Cubes cubes={mortier} lueur={0.05} />
      {q > 0 ? (
        <>
          {/* la pierre racle le bois : des grains tombent du bord du traîneau pendant les deux poussées */}
          <Poussiere f={f} mode="trainee" depart={ins.debutGlisse} duree={Math.max(2, I - ins.debutGlisse)} quantite={n(22)} origine={bordTraineau} etendue={abs3(perp, 0.46 * c)} direction={[d[0] * 0.5, -0.4, d[2] * 0.5]} ouverture={50} taille={0.6 * c} force={0.55} vie={13} pesanteur={7} sol={L[1]} couleur={col} graine={11 + g} />
          {/* première poussée : petite bouffée sous l'arête qui racle */}
          <Poussiere f={f} depart={ins.debutGlisse + 1} quantite={n(9)} origine={[p.depart[0], p.depart[1] + 0.02, p.depart[2]]} etendue={abs3(perp, 0.45 * c)} direction={[-d[0], 0.35, -d[2]]} ouverture={45} taille={0.6 * c} force={0.5} vie={14} couleur={col} graine={15 + g} />
          {/* LE SOUFFLE : poussière chassée au ras du sol, de la bouche du logement vers le traîneau et le long de la rangée */}
          <Poussiere f={f} depart={I} quantite={n(80)} origine={bouche} etendue={abs3(perp, 0.52 * c, 0.03)} direction={[recul[0], 0.2, recul[2]]} ouverture={68} taille={0.85 * c} force={2.0 * c} vie={26} frein={5.2} sol={L[1]} couleur={col} graine={21 + g} />
          {/* nuage plus lent, qui roule au sol et traîne : gros cubes de voile translucide et grains opaques */}
          <Poussiere f={f} depart={I} quantite={n(22)} origine={bouche} etendue={abs3(perp, 0.5 * c, 0.05)} direction={[recul[0], 0.45, recul[2]]} ouverture={46} taille={2.8 * c} force={0.8 * c} vie={34} voile={0.17} sol={L[1]} couleur={col} graine={35 + g} />
          <Poussiere f={f} depart={I + 1} quantite={n(18)} origine={bouche} etendue={abs3(perp, 0.55 * c, 0.02)} direction={[recul[0], 0.3, recul[2]]} ouverture={42} taille={1.1 * c} force={0.8 * c} vie={38} sol={L[1]} couleur={col} graine={31 + g} />
          {/* quelques éclats de pierre sautent de l'arête */}
          <Eclats f={f} depart={I} quantite={n(7)} origine={P(-0.5, 0, 0.14)} direction={[recul[0], 1.2, recul[2]]} ouverture={52} taille={0.9 * c} force={0.8} vie={24} sol={L[1]} graine={71 + g} />
          {/* l'air chassé gicle des deux joints verticaux, en lames, vers le traîneau */}
          {v.gauche ? <Poussiere f={f} depart={I} quantite={n(18)} origine={P(-0.5, 0.5, 0.5)} etendue={[0, 0.44 * c, 0]} direction={[recul[0] + perp[0] * 0.12, 0.18, recul[2] + perp[2] * 0.12]} ouverture={14} taille={0.7 * c} force={1.5 * c} vie={19} couleur={col} graine={81 + g} /> : null}
          {v.droite ? <Poussiere f={f} depart={I} quantite={n(18)} origine={P(-0.5, -0.5, 0.5)} etendue={[0, 0.44 * c, 0]} direction={[recul[0] - perp[0] * 0.12, 0.18, recul[2] - perp[2] * 0.12]} ouverture={14} taille={0.7 * c} force={1.5 * c} vie={19} couleur={col} graine={91 + g} /> : null}
          {/* … et des joints du dessus, vers le haut */}
          {v.gauche ? <Poussiere f={f} depart={I} quantite={n(10)} origine={P(0, 0.5, 1)} etendue={abs3(d, 0.42 * c)} direction={[perp[0] * 0.15, 1, perp[2] * 0.15]} ouverture={20} taille={0.75 * c} force={1.05 * c} vie={21} couleur={col} graine={41 + g} /> : null}
          {v.droite ? <Poussiere f={f} depart={I} quantite={n(10)} origine={P(0, -0.5, 1)} etendue={abs3(d, 0.42 * c)} direction={[-perp[0] * 0.15, 1, -perp[2] * 0.15]} ouverture={20} taille={0.75 * c} force={1.05 * c} vie={21} couleur={col} graine={51 + g} /> : null}
          {v.fond ? <Poussiere f={f} depart={I} quantite={n(8)} origine={P(0.5, 0, 1)} etendue={abs3(perp, 0.42 * c)} direction={[d[0] * 0.2, 1, d[2] * 0.2]} ouverture={20} taille={0.7 * c} force={0.9 * c} vie={19} couleur={col} graine={61 + g} /> : null}
        </>
      ) : null}
    </>
  );
};
