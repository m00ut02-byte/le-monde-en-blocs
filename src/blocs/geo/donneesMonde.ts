import { MONDE, MONDE_HAUTEUR, MONDE_LARGEUR } from './grilleMonde';

// Lecture du planisphère en caractères (grilleMonde.ts) : biome et « profondeur » de l'océan
// (distance à la côte, en cases) pour n'importe quelle latitude / longitude.

/** Biomes du planisphère (voir la légende de grilleMonde.ts). */
export type BiomeMonde = '~' | '#' | 'b' | 't' | 's' | 'd' | 'u' | 'i' | 'm' | 'n' | 'p';

const W = MONDE_LARGEUR, H = MONDE_HAUTEUR;

/** Case (colonne, ligne) d'une latitude / longitude en degrés. */
export function caseMonde(lat: number, lon: number): [number, number] {
  let c = Math.floor(((lon + 180) / 360) * W) % W;
  if (c < 0) c += W;
  const r = Math.max(0, Math.min(H - 1, Math.floor(((90 - lat) / 180) * H)));
  return [c, r];
}

export function biomeMonde(lat: number, lon: number): BiomeMonde {
  const [c, r] = caseMonde(lat, lon);
  return MONDE[r][c] as BiomeMonde;
}

let distances: Uint16Array | null = null;
/** Distance (en cases, 0 sur terre) de chaque case d'océan à la terre la plus proche (le planisphère boucle en longitude). */
function carteDistances(): Uint16Array {
  if (distances) return distances;
  const d = new Uint16Array(W * H).fill(65535);
  const file = new Int32Array(W * H);
  let tete = 0, queue = 0;
  for (let r = 0; r < H; r++)
    for (let c = 0; c < W; c++)
      if (MONDE[r][c] !== '~') {
        d[r * W + c] = 0;
        file[queue++] = r * W + c;
      }
  while (tete < queue) {
    const i = file[tete++];
    const r = Math.floor(i / W), c = i % W;
    const voisins = [r * W + ((c + 1) % W), r * W + ((c + W - 1) % W), r > 0 ? i - W : -1, r < H - 1 ? i + W : -1];
    for (const j of voisins) {
      if (j < 0 || d[j] !== 65535) continue;
      d[j] = d[i] + 1;
      file[queue++] = j;
    }
  }
  distances = d;
  return d;
}

/** Distance à la côte (0 = terre). Interpolée entre les cases pour un dégradé doux. */
export function distanceCote(lat: number, lon: number): number {
  const d = carteDistances();
  const fx = ((lon + 180) / 360) * W - 0.5, fy = ((90 - lat) / 180) * H - 0.5;
  const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
  const at = (c: number, r: number) => d[Math.max(0, Math.min(H - 1, r)) * W + (((c % W) + W) % W)];
  const a = at(x0, y0), b = at(x0 + 1, y0), c = at(x0, y0 + 1), e = at(x0 + 1, y0 + 1);
  return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + e * tx) * ty;
}
