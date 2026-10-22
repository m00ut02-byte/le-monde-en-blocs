import type { V3 } from '../../kit/camera';
import type { ActionCastor } from './poses';

// Empreinte au sol d'un castor (disque dans le plan XZ) pour placer une famille sans chevauchement.
// Le disque est centré un peu en arrière du pivot (la queue dépasse plus que la tête) et son rayon
// dépend de l'action (branche portée en travers, queue étendue à la nage, etc.). Valeurs pour taille 1.

/** Rayon (blocs) et décalage du centre le long de +Z local (blocs), par action, pour taille 1. */
export const EMPREINTE: Record<ActionCastor, { r: number; dz: number }> = {
  idle: { r: 0.58, dz: -0.12 },
  poseBuche: { r: 0.62, dz: 0.05 },
  porteBranche: { r: 0.66, dz: 0.0 }, // la branche dépasse de ~0,5 de chaque côté de la tête
  nage: { r: 0.72, dz: -0.2 },
  tasseBoue: { r: 0.62, dz: -0.15 },
  regardeCamera: { r: 0.6, dz: -0.1 },
  ronge: { r: 0.62, dz: 0.0 }, // ne compte pas l'arbre (voir ARBRE.portee)
  montreDents: { r: 0.58, dz: -0.12 },
  dortHutte: { r: 0.46, dz: 0.0 },
  mangeBrindille: { r: 0.55, dz: -0.1 },
  nageSousEau: { r: 0.78, dz: -0.15 },
  perplexe: { r: 0.58, dz: -0.12 },
  grandit: { r: 0.58, dz: -0.12 },
  // vidéo 3 (assis dans une caisse : l'empreinte est celle de la caisse, à compter à part)
  caisseVent: { r: 0.5, dz: 0.0 },
  caisseSerein: { r: 0.5, dz: 0.0 },
  surchauffe: { r: 0.6, dz: 0.0 },
  sortCaisse: { r: 0.6, dz: -0.1 },
  blase: { r: 0.58, dz: -0.12 },
  soupir: { r: 0.58, dz: -0.12 },
  retourCaisse: { r: 0.6, dz: -0.1 },
  assisCroise: { r: 0.5, dz: 0.0 },
  fier: { r: 0.58, dz: -0.2 },
  file: { r: 0.6, dz: -0.05 },
};

/** Rayon d'occupation au sol (blocs) d'un castor de cette taille pendant cette action. */
export function empreinteCastor(taille = 1, action: ActionCastor = 'idle'): number {
  return EMPREINTE[action].r * taille;
}

export type Occupant = { at: V3; yaw?: number; taille?: number; action?: ActionCastor };

/** Centre [x, z] (monde) du disque d'empreinte. */
export function centreEmpreinte(o: Occupant): [number, number] {
  const t = o.taille ?? 1;
  const dz = EMPREINTE[o.action ?? 'idle'].dz * t;
  const a = ((o.yaw ?? 0) * Math.PI) / 180;
  return [o.at[0] + Math.sin(a) * dz, o.at[2] + Math.cos(a) * dz];
}

/** Recouvrement (blocs) entre deux castors : > 0 = ils se chevauchent (marge comprise). */
export function chevauchement(a: Occupant, b: Occupant, marge = 0.05): number {
  const [ax, az] = centreEmpreinte(a), [bx, bz] = centreEmpreinte(b);
  const ra = empreinteCastor(a.taille ?? 1, a.action ?? 'idle'), rb = empreinteCastor(b.taille ?? 1, b.action ?? 'idle');
  return ra + rb + marge - Math.hypot(ax - bx, az - bz);
}

/**
 * Écarte les castors qui se chevauchent (relaxation déterministe, dans le plan XZ ; Y inchangé).
 * `fixes` : indices des castors à ne pas bouger (ex. le héros). Renvoie des copies (l'entrée n'est pas modifiée).
 * Pour des castors en mouvement, appeler sur les positions de départ ET vérifier avec chevauchement()
 * à quelques images du plan.
 */
export function ecarterCastors<T extends Occupant>(liste: T[], opts: { marge?: number; fixes?: number[]; iterations?: number } = {}): T[] {
  const marge = opts.marge ?? 0.05;
  const fixes = new Set(opts.fixes ?? []);
  const out = liste.map((o) => ({ ...o, at: [...o.at] as V3 }));
  for (let it = 0; it < (opts.iterations ?? 40); it++) {
    let bouge = false;
    for (let i = 0; i < out.length; i++)
      for (let j = i + 1; j < out.length; j++) {
        const d = chevauchement(out[i], out[j], marge);
        if (d <= 0) continue;
        const [ax, az] = centreEmpreinte(out[i]), [bx, bz] = centreEmpreinte(out[j]);
        let nx = bx - ax, nz = bz - az;
        const n = Math.hypot(nx, nz);
        if (n < 1e-6) {
          // superposés : on écarte le long de X (déterministe)
          nx = 1;
          nz = 0;
        } else {
          nx /= n;
          nz /= n;
        }
        const fi = fixes.has(i), fj = fixes.has(j);
        if (fi && fj) continue;
        const ki = fi ? 0 : fj ? 1 : 0.5, kj = fj ? 0 : fi ? 1 : 0.5;
        out[i].at[0] -= nx * d * ki;
        out[i].at[2] -= nz * d * ki;
        out[j].at[0] += nx * d * kj;
        out[j].at[2] += nz * d * kj;
        bouge = true;
      }
    if (!bouge) break;
  }
  return out;
}
