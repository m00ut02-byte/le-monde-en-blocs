import React from 'react';
import { EtatDeformation, HAUTEUR_TOUR, TREMBLE_PERIODE } from '../../decors/deformation';
import { ajoute, Bloc, Blocs, clamp01, decalageTour, h1, lisse, V3 } from './commun';

// TOURBILLONS : l'allée de tourbillons alternés (devant, derrière, devant…) qui se détachent derrière la tour (côté +X)
// et dérivent avec le vent, en spirales de blocs bleu-gris. Un tourbillon est une colonne de spirales à plusieurs hauteurs.
// Un détachement toutes les demi-périodes de `TREMBLE_PERIODE` : c'est leur alternance qui secoue la tour (etat.tremble).
// `vue` : 'cote' = spirales dessinées dans le plan de la caméra (flancs, lisibles de face) ; 'dessus' = spirales dans le
// plan horizontal (plan en plongée) ; 'deux' = les deux. `brise` → les grands tourbillons se cassent en petits remous
// désordonnés et faibles.

export type PropsTourbillons = {
  f: number;
  force?: number;
  /** 0…1 : les tourbillons se cassent en petits remous */
  brise?: number;
  etat?: EtatDeformation;
  hauteur?: number;
  at?: V3;
  vue?: 'cote' | 'dessus' | 'deux';
  /** images entre deux détachements du MÊME côté (défaut TREMBLE_PERIODE : un détachement à chaque demi-secousse) */
  periode?: number;
  /** dérive en m par image (défaut 2,6) */
  vitesse?: number;
  /** décalage en z des deux files (défaut 30) */
  ecart?: number;
  /** hauteurs des spirales (défaut : 6 niveaux de 12 % à 92 % de la hauteur ; vue de dessus : 3 niveaux, le plus haut au-dessus du toit) */
  niveaux?: number[];
  graine?: number;
};

export const COULEURS_TOURBILLON = { devant: '#8ea9c3', derriere: '#6d879f', remous: '#9db3c6' };

type Plan = 'cote' | 'dessus';

function spirale(out: Bloc[], c: V3, R: number, phase: number, sens: number, plan: Plan, epais: number, couleur: string, tours = 1.35, n = 24) {
  if (R < 0.4) return;
  const TH = tours * 2 * Math.PI;
  for (let j = 1; j <= n; j++) {
    const u = Math.sqrt(j / n);
    const th = u * TH;
    const r = R * u;
    const phi = sens * th + phase;
    const t = epais * (0.35 + 0.65 * u);
    const lg = Math.max(t, (R * 2 * Math.PI * tours) / n / 1.6) * (0.5 + 0.5 * u);
    if (plan === 'cote') out.push({ p: [c[0] + r * Math.cos(phi), c[1] + r * Math.sin(phi), c[2]], s: [lg, t, t * 0.5], r: [0, 0, phi + Math.PI / 2], c: couleur });
    else out.push({ p: [c[0] + r * Math.cos(phi), c[1], c[2] + r * Math.sin(phi)], s: [lg, t * 0.5, t], r: [0, -(phi + Math.PI / 2), 0], c: couleur });
  }
}

export function blocsTourbillons(p: PropsTourbillons): { grands: Bloc[]; remous: Bloc[] } {
  const grands: Bloc[] = [];
  const remous: Bloc[] = [];
  const force = clamp01(p.force ?? 1);
  if (force <= 0.01) return { grands, remous };
  const brise = clamp01(p.brise ?? 0);
  const H = p.hauteur ?? HAUTEUR_TOUR;
  const vue = p.vue ?? 'cote';
  const plans: Plan[] = vue === 'deux' ? ['cote', 'dessus'] : [vue];
  const P = p.periode ?? TREMBLE_PERIODE;
  const demi = P / 2;
  const v = p.vitesse ?? 2.6;
  const ecart = p.ecart ?? 30;
  const at = p.at ?? [0, 0, 0];
  const g = p.graine ?? 0;
  const vie = 64;
  const niveauxDe = (pl: Plan) => p.niveaux ?? (pl === 'cote' ? [0.12, 0.28, 0.44, 0.6, 0.76, 0.92].map((k) => k * H) : [H + 8, 0.72 * H, 0.42 * H]);
  const grand = 1 - lisse(0, 0.75, brise);
  if (grand > 0.01) {
    const k1 = Math.floor(p.f / demi);
    for (let k = k1 - Math.ceil(vie / demi); k <= k1; k++) {
      const age = p.f - k * demi;
      if (age < 0 || age > vie) continue;
      const cote = ((k % 2) + 2) % 2 === 0 ? 1 : -1;
      const env = lisse(0, 7, age) * (1 - lisse(vie * 0.65, vie, age)) * grand;
      const R = (6 + 15 * lisse(0, 36, age)) * (0.55 + 0.45 * force) * env;
      const zc = cote * (ecart + 2 + (((k % 4) + 4) % 4) * 0.8);
      for (const pl of plans) {
        niveauxDe(pl).forEach((y, l) => {
          const [dx, dy] = decalageTour(y, p.etat);
          const c: V3 = [24 + v * age + dx * (1 - lisse(0, 20, age)), y + dy + (pl === 'cote' ? 3 * Math.sin(age * 0.1 + l) : 0), zc];
          spirale(grands, ajoute(c, at), R, -cote * age * 0.2 + l * 0.9 + h1(k, g) * 6, -cote, pl, 3.4 * (0.6 + 0.4 * force) * Math.max(0.3, env), cote > 0 ? COULEURS_TOURBILLON.devant : COULEURS_TOURBILLON.derriere);
        });
      }
    }
  }
  // petits remous désordonnés et faibles
  const nr = Math.round(30 * lisse(0.1, 0.8, brise) * force);
  for (let e = 0; e < nr; e++) {
    const vieR = 20 + 10 * h1(e, g + 5);
    const dec = h1(e, g + 6) * vieR;
    const cyc = Math.floor((p.f + dec) / vieR);
    const age = p.f + dec - cyc * vieR;
    const r = (k: number) => h1(e * 7 + cyc * 31 + k, g + 9);
    const pl = plans[Math.floor(r(1) * plans.length) % plans.length];
    const nv = niveauxDe(pl);
    const y = nv[Math.floor(r(2) * nv.length) % nv.length] + (r(3) - 0.5) * 40;
    const [dx, dy] = decalageTour(y, p.etat);
    const c: V3 = [24 + dx + 140 * Math.pow(r(4), 0.8) + 0.8 * age, y + dy, (r(5) < 0.6 ? 1 : -1) * (6 + 36 * r(6))];
    const env = Math.sin((Math.PI * age) / vieR);
    spirale(remous, ajoute(c, at), (2.5 + 4 * r(7)) * env, r(8) * 6 + age * (0.15 + 0.2 * r(9)), r(10) < 0.5 ? 1 : -1, pl, 1.6 * env, COULEURS_TOURBILLON.remous, 0.9, 9);
  }
  return { grands, remous };
}

export const Tourbillons: React.FC<PropsTourbillons> = (p) => {
  const { grands, remous } = blocsTourbillons(p);
  return (
    <>
      <Blocs blocs={grands} opacite={0.72} ordre={5} max={4000} />
      <Blocs blocs={remous} opacite={0.42} ordre={5} max={800} />
    </>
  );
};
