import { fbm, vnoise } from '../../kit/noise';
import { SAT } from './satellite';

// Contenu de l'écran du chercheur (2007) : un logiciel de globe virtuel GÉNÉRIQUE (pas de logo réel),
// dessiné en pixels sur un canevas 640×480 (écran 4:3 d'époque), redessiné à chaque image.
// La carte : paysage boréal procédural (forêts, trembles dorés, lacs, rivières) + l'image satellite
// du monde du test (ecran_satellite.png) fondue au centre. zoom 0 = vue régionale, 1 = le barrage.

export const ECRAN_W = 640;
export const ECRAN_H = 480;

/** Zone de la carte dans le canevas (le reste = barre de titre, menus, panneau latéral, barre d'état). */
export const CARTE = { x: 150, y: 44, w: 490, h: 418 };

/** Mètres par bloc (même tricherie que le test : le barrage de ≈ 236 blocs fait « 800 m »). */
const M_PAR_BLOC = 800 / 236;
/** Largeur de carte (en blocs) au zoom 0 et au zoom 1. */
const SPAN_LOIN = 260000;
const SPAN_PRES = 300;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const sm = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export type EtatEcran = {
  /** 0 = loin (région), 1 = le barrage plein cadre */
  zoom: number;
  /** image (pour les petites animations : curseur, barre de diffusion) */
  f: number;
  /** 0..1 : cercle rouge autour du barrage (le chercheur « repère ») */
  repere: number;
  /** position du curseur dans le canevas (null = caché) */
  curseur: [number, number] | null;
};

/** Largeur de carte (blocs) pour un zoom donné (interpolation logarithmique = vitesse de zoom constante). */
export const spanAt = (zoom: number) => Math.exp(lerp(Math.log(SPAN_LOIN), Math.log(SPAN_PRES), clamp(zoom, 0, 1)));

/** Centre de la carte (monde x, z) : on part un peu à côté et on glisse vers le barrage. */
function centreAt(zoom: number): [number, number] {
  const t = sm(0, 0.85, zoom);
  const [bx, bz] = SAT.barrage;
  // décalage exprimé en fraction de la largeur visible : le barrage entre doucement au centre
  const span = spanAt(zoom);
  return [bx + (1 - t) * span * 0.18, bz - (1 - t) * span * 0.1];
}

/** Position canevas d'un point du monde (x, z) pour l'état donné. */
export function ecranDe(zoom: number, x: number, z: number): [number, number] {
  const span = spanAt(zoom);
  const [cx, cz] = centreAt(zoom);
  const s = CARTE.w / span;
  return [CARTE.x + CARTE.w / 2 + (x - cx) * s, CARTE.y + CARTE.h / 2 + (z - cz) * s];
}

// ——— Paysage procédural (hors de l'image satellite) ———
type RGB = [number, number, number];
const FORET: RGB = [27, 46, 26];
const FORET2: RGB = [38, 62, 32];
const TREMBLE: RGB = [170, 128, 34];
const PRE: RGB = [84, 112, 50];
const MARAIS: RGB = [96, 84, 56];
const LAC: RGB = [34, 70, 84];
const LAC_BORD: RGB = [62, 104, 106];
const mix = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** fbm qui abandonne en douceur les octaves plus fines que le pixel (pas de fourmillement pendant le zoom). */
function fbmLod(x: number, y: number, s: number, baseFreq: number, pix: number, oct = 7): number {
  let sum = 0, amp = 1, norm = 0, fq = baseFreq;
  for (let i = 0; i < oct; i++) {
    const taille = 1 / fq; // taille du motif en blocs
    const w = sm(1.5 * pix, 4 * pix, taille); // 0 si plus petit qu'1,5 pixel
    sum += (w > 0 ? w * vnoise(x * fq, y * fq, s + i * 17) + (1 - w) * 0.5 : 0.5) * amp;
    norm += amp;
    amp *= 0.52;
    fq *= 2;
  }
  return sum / norm;
}

function terrain(x: number, z: number, pix: number): RGB {
  // grands lacs (taille ~ 2 000 à 20 000 blocs) + petits lacs
  const l = fbmLod(x, z, 11, 1 / 24000, pix);
  const l2 = fbmLod(x + 5000, z - 3000, 12, 1 / 2600, pix);
  const l3 = fbmLod(x - 900, z + 700, 18, 1 / 700, pix);
  const lac = Math.max(sm(0.6, 0.63, l), sm(0.64, 0.67, l2), sm(0.68, 0.7, l3));
  const bord = Math.max(sm(0.57, 0.6, l) - sm(0.6, 0.63, l), sm(0.61, 0.64, l2) - sm(0.64, 0.67, l2), sm(0.66, 0.68, l3) - sm(0.68, 0.7, l3));
  // rivières : lignes de niveau d'un bruit
  const r = fbmLod(x, z, 13, 1 / 30000, pix, 6);
  const riv = sm(0.012, 0.004, Math.abs(r - 0.5)) * sm(pix * 0.5, pix * 2, 400);
  // forêt : épinettes sombres, taches de trembles dorés, prés et marais
  const t = fbmLod(x, z, 14, 1 / 110, pix);
  const p = fbmLod(x, z, 15, 1 / 1800, pix);
  let c = mix(FORET, FORET2, sm(0.35, 0.65, fbmLod(x, z, 16, 1 / 60, pix)));
  c = mix(c, TREMBLE, sm(0.6, 0.65, t) * 0.85);
  c = mix(c, PRE, sm(0.62, 0.7, p) * 0.7);
  c = mix(c, MARAIS, sm(0.3, 0.24, p) * 0.6);
  c = mix(c, LAC_BORD, bord * 0.8);
  c = mix(c, LAC, Math.max(lac, riv));
  // relief doux (collines) éclairé du haut-droit
  const h0 = fbm(x / 40000, z / 40000, 17, 3);
  const h1 = fbm((x + 400) / 40000, (z - 400) / 40000, 17, 3);
  const k = clamp(1 + (h1 - h0) * 6, 0.85, 1.15);
  return [c[0] * k, c[1] * k, c[2] * k];
}

// ——— Image satellite : chargée une fois, retouchée (eau moins « bleu marine »), bords fondus ———
let satCanvas: HTMLCanvasElement | null = null;
let satPromise: Promise<void> | null = null;
/** Couleur moyenne du bord de l'image (raccord avec le paysage procédural). */
export function chargerSatellite(src: string): Promise<void> {
  satPromise ??= new Promise<void>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext('2d')!;
      ctx.drawImage(img, 0, 0);
      const d = ctx.getImageData(0, 0, c.width, c.height);
      const px = d.data;
      const W = c.width, H = c.height;
      const marge = W * 0.22;
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const o = (y * W + x) * 4;
          let r = px[o], g = px[o + 1], b = px[o + 2];
          // eau (bleu dominant) → bleu-vert de lac boréal, plus clair près des berges (le motif est gardé)
          if (b > r + 18 && b > g + 6) {
            const v = (r + g + b) / 3;
            r = 22 + v * 0.35;
            g = 52 + v * 0.55;
            b = 62 + v * 0.55;
          }
          // léger voile « photo aérienne » (contraste un peu adouci, teinte froide)
          px[o] = r * 0.92 + 8;
          px[o + 1] = g * 0.94 + 8;
          px[o + 2] = b * 0.94 + 12;
          // bords fondus (raccord avec le paysage autour)
          const e = Math.min(x, y, W - 1 - x, H - 1 - y);
          px[o + 3] = 255 * sm(0, marge, e);
        }
      }
      ctx.putImageData(d, 0, 0);
      satCanvas = c;
      resolve();
    };
    img.onerror = () => reject(new Error(`Image satellite introuvable : ${src}`));
    img.src = src;
  });
  return satPromise;
}

// ——— Petits outils de dessin pixel ———
const PIX_FONT = '8px Silkscreen';
function texte(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, col = '#1d2430', align: CanvasTextAlign = 'left') {
  ctx.font = PIX_FONT;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.fillStyle = col;
  ctx.fillText(s, Math.round(x), Math.round(y));
}
function rect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string) {
  ctx.fillStyle = col;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
/** Relief « bouton Windows 2000 » : clair en haut-gauche, sombre en bas-droite. */
function bouton(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, enfonce = false) {
  rect(ctx, x, y, w, h, enfonce ? '#c4c8cf' : '#dfe2e7');
  rect(ctx, x, y, w, 1, enfonce ? '#7d838c' : '#ffffff');
  rect(ctx, x, y, 1, h, enfonce ? '#7d838c' : '#ffffff');
  rect(ctx, x, y + h - 1, w, 1, enfonce ? '#ffffff' : '#7d838c');
  rect(ctx, x + w - 1, y, 1, h, enfonce ? '#ffffff' : '#7d838c');
}
function disque(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, col: string) {
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Flèche de souris pixel (12×19). */
const CURSEUR = [
  'X',
  'XX',
  'X.X',
  'X..X',
  'X...X',
  'X....X',
  'X.....X',
  'X......X',
  'X.......X',
  'X........X',
  'X.....XXXXX',
  'X..X..X',
  'X.X X..X',
  'XX  X..X',
  'X    X..X',
  '     X..X',
  '      XX',
];
function curseur(ctx: CanvasRenderingContext2D, x: number, y: number) {
  CURSEUR.forEach((ligne, j) => {
    for (let i = 0; i < ligne.length; i++) {
      const c = ligne[i];
      if (c === 'X') rect(ctx, x + i, y + j, 1, 1, '#000000');
      else if (c === '.') rect(ctx, x + i, y + j, 1, 1, '#ffffff');
    }
  });
}

function fmtDistance(m: number): string {
  if (m >= 1000) return `${Math.round(m / 1000).toLocaleString('fr-FR')} km`;
  return `${Math.round(m)} m`;
}
/** Valeur « ronde » (1, 2, 5 × 10^n) juste sous v. */
function ronde(v: number) {
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n >= 5 ? 5 : n >= 2 ? 2 : 1) * p;
}

// tampon basse résolution du paysage procédural (aspect « tuiles qui se chargent » de 2007)
const LOWRES = 2;
let tampon: HTMLCanvasElement | null = null;

/** Dessine tout l'écran pour l'état donné. Fonction pure de l'état (déterministe). */
export function dessinerEcran(ctx: CanvasRenderingContext2D, e: EtatEcran) {
  const { zoom, f } = e;
  ctx.imageSmoothingEnabled = true;
  // ——— fond de fenêtre ———
  rect(ctx, 0, 0, ECRAN_W, ECRAN_H, '#d4d7dd');

  // ——— carte ———
  const span = spanAt(zoom);
  const [cx, cz] = centreAt(zoom);
  const pix = (span / CARTE.w) * LOWRES; // blocs par pixel du tampon
  const tw = Math.ceil(CARTE.w / LOWRES), th = Math.ceil(CARTE.h / LOWRES);
  if (!tampon) {
    tampon = document.createElement('canvas');
    tampon.width = tw;
    tampon.height = th;
  }
  const tctx = tampon.getContext('2d')!;
  // la région couverte par l'image satellite est sautée quand elle est grande à l'écran (gain de temps)
  const satS = SAT.taille / pix; // taille de l'image en pixels du tampon
  const img = tctx.createImageData(tw, th);
  const d = img.data;
  for (let j = 0; j < th; j++) {
    const z = cz + (j + 0.5 - th / 2) * pix;
    for (let i = 0; i < tw; i++) {
      const x = cx + (i + 0.5 - tw / 2) * pix;
      const o = (j * tw + i) * 4;
      const dans = Math.abs(x - SAT.centre[0]) < SAT.taille * 0.27 && Math.abs(z - SAT.centre[1]) < SAT.taille * 0.27;
      if (dans && satS > 700) {
        d[o + 3] = 255;
        continue;
      }
      const c = terrain(x, z, pix);
      d[o] = c[0];
      d[o + 1] = c[1];
      d[o + 2] = c[2];
      d[o + 3] = 255;
    }
  }
  tctx.putImageData(img, 0, 0);
  ctx.save();
  ctx.beginPath();
  ctx.rect(CARTE.x, CARTE.y, CARTE.w, CARTE.h);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(tampon, CARTE.x, CARTE.y, tw * LOWRES, th * LOWRES);
  // image satellite fondue (n'apparaît vraiment que quand elle fait plus de quelques pixels)
  if (satCanvas) {
    const [x0, y0] = ecranDe(zoom, SAT.centre[0] - SAT.taille / 2, SAT.centre[1] - SAT.taille / 2);
    const s = (SAT.taille * CARTE.w) / span;
    ctx.globalAlpha = sm(30, 420, s);
    // en zoom fort : pixels nets (on voit les blocs) ; de loin : lissage
    ctx.imageSmoothingEnabled = s < satCanvas.width * 0.9;
    ctx.drawImage(satCanvas, x0, y0, s, s);
    ctx.globalAlpha = 1;
  }
  // repère rouge autour du barrage (cercle qui se trace puis pulse)
  if (e.repere > 0) {
    const [bx, by] = ecranDe(zoom, SAT.barrage[0], SAT.barrage[1] - 4);
    const rr = Math.max(26, (132 * CARTE.w) / span);
    const t = clamp(e.repere * 1.6, 0, 1);
    ctx.strokeStyle = '#ff2a2a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(bx, by, rr * (1 + 0.03 * Math.sin(f * 0.5)), rr * 0.36, 0, -Math.PI / 2, -Math.PI / 2 + t * Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // contrôles de navigation (boussole + curseur de zoom) en haut à droite de la carte
  const nx = CARTE.x + CARTE.w - 34, ny = CARTE.y + 34;
  ctx.globalAlpha = 0.85;
  disque(ctx, nx, ny, 22, '#3b4250');
  disque(ctx, nx, ny, 19, '#5d6676');
  disque(ctx, nx, ny, 9, '#3b4250');
  ctx.globalAlpha = 1;
  texte(ctx, 'N', nx, ny - 19, '#ffffff', 'center');
  rect(ctx, nx - 2, ny + 12, 4, 4, '#cfd5df');
  rect(ctx, nx - 16, ny - 2, 4, 4, '#cfd5df');
  rect(ctx, nx + 12, ny - 2, 4, 4, '#cfd5df');
  // glissière de zoom
  const gx = nx - 2, gy0 = ny + 34, gy1 = ny + 130;
  ctx.globalAlpha = 0.8;
  rect(ctx, gx - 6, gy0 - 12, 16, gy1 - gy0 + 24, '#3b4250');
  ctx.globalAlpha = 1;
  rect(ctx, gx, gy0, 4, gy1 - gy0, '#a7afbd');
  texte(ctx, '+', gx + 2, gy0 - 11, '#ffffff', 'center');
  texte(ctx, '-', gx + 2, gy1 + 3, '#ffffff', 'center');
  const gy = lerp(gy1 - 4, gy0, zoom);
  rect(ctx, gx - 4, gy - 3, 12, 7, '#e8ecf2');
  rect(ctx, gx - 4, gy + 3, 12, 1, '#6b7280');

  // échelle en bas à gauche de la carte
  const mPx = (span * M_PAR_BLOC) / CARTE.w; // mètres par pixel
  const val = ronde(mPx * 90);
  const lpx = val / mPx;
  const ex = CARTE.x + 12, ey = CARTE.y + CARTE.h - 22;
  ctx.globalAlpha = 0.65;
  rect(ctx, ex - 4, ey - 12, lpx + 46, 22, '#1d2430');
  ctx.globalAlpha = 1;
  rect(ctx, ex, ey + 4, lpx, 2, '#ffffff');
  rect(ctx, ex, ey - 1, 2, 7, '#ffffff');
  rect(ctx, ex + lpx - 2, ey - 1, 2, 7, '#ffffff');
  texte(ctx, fmtDistance(val), ex + lpx + 5, ey - 1, '#ffffff');

  // marqueur « punaise » sur le barrage au zoom intermédiaire (l'œil sait où regarder)
  const [px0, py0] = ecranDe(zoom, SAT.barrage[0], SAT.barrage[1]);
  const pin = sm(0.15, 0.3, zoom) * (1 - sm(0.62, 0.78, zoom));
  if (pin > 0.02) {
    ctx.globalAlpha = pin;
    disque(ctx, px0, py0 - 14, 6, '#e8b400');
    disque(ctx, px0, py0 - 14, 2.5, '#ffffff');
    ctx.fillStyle = '#e8b400';
    ctx.beginPath();
    ctx.moveTo(px0 - 4, py0 - 11);
    ctx.lineTo(px0 + 4, py0 - 11);
    ctx.lineTo(px0, py0);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // ——— barre de titre (générique) ———
  const g = ctx.createLinearGradient(0, 0, 0, 16);
  g.addColorStop(0, '#3a6fd0');
  g.addColorStop(1, '#2350a8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, ECRAN_W, 16);
  disque(ctx, 9, 8, 5, '#4fa3e0');
  rect(ctx, 6, 7, 7, 2, '#3e8c3a');
  texte(ctx, 'GLOBE VIRTUEL 4.2', 18, 4, '#ffffff');
  bouton(ctx, ECRAN_W - 46, 2, 13, 12);
  bouton(ctx, ECRAN_W - 31, 2, 13, 12);
  rect(ctx, ECRAN_W - 16, 2, 13, 12, '#d9573f');
  texte(ctx, 'X', ECRAN_W - 10, 4, '#ffffff', 'center');
  // menus
  rect(ctx, 0, 16, ECRAN_W, 12, '#e9ebef');
  ['FICHIER', 'ÉDITION', 'AFFICHAGE', 'OUTILS', 'AIDE'].reduce((x, m) => {
    texte(ctx, m, x, 18);
    return x + m.length * 6 + 14;
  }, 6);
  // barre d'outils
  rect(ctx, 0, 28, ECRAN_W, 16, '#dfe2e7');
  rect(ctx, 0, 43, ECRAN_W, 1, '#9aa0aa');
  for (let i = 0; i < 9; i++) {
    bouton(ctx, 154 + i * 18, 30, 16, 12, i === 2);
    rect(ctx, 158 + i * 18, 33, 8, 6, ['#4f8fd8', '#e0b040', '#6aa84f', '#c95d4a', '#8a6fd0', '#5aa7b5', '#d0a050', '#7a8899', '#5b9c5b'][i]);
  }

  // ——— panneau latéral ———
  rect(ctx, 0, 44, 148, ECRAN_H - 62, '#eceef2');
  rect(ctx, 148, 44, 2, ECRAN_H - 62, '#9aa0aa');
  rect(ctx, 4, 48, 140, 12, '#c9d6ea');
  texte(ctx, 'RECHERCHER', 8, 50, '#1b3d78');
  rect(ctx, 6, 64, 102, 13, '#ffffff');
  rect(ctx, 6, 64, 102, 1, '#7d838c');
  rect(ctx, 6, 64, 1, 13, '#7d838c');
  // le texte tapé apparaît lettre par lettre au tout début
  const req = "58°16'N 112°15'O";
  const n = clamp(Math.floor(f / 2), 0, req.length);
  texte(ctx, req.slice(0, n), 9, 67, '#000000');
  if (n < req.length && Math.floor(f / 8) % 2 === 0) rect(ctx, 9 + n * 6, 66, 1, 9, '#000000');
  bouton(ctx, 112, 64, 32, 13, zoom > 0.02 && zoom < 0.08);
  texte(ctx, 'ALLER', 128, 67, '#1d2430', 'center');
  rect(ctx, 4, 84, 140, 12, '#c9d6ea');
  texte(ctx, 'LIEUX', 8, 86, '#1b3d78');
  const lieux: [string, boolean, number][] = [
    ['MES LIEUX', true, 0],
    ['LIEUX TEMPORAIRES', true, 0],
    ['CANADA', false, 1],
    ['ALBERTA', false, 2],
    ['PARC NATIONAL', false, 3],
  ];
  lieux.forEach(([nom, coche, ind], i) => {
    const y = 102 + i * 13;
    rect(ctx, 8 + ind * 8, y, 8, 8, '#ffffff');
    rect(ctx, 8 + ind * 8, y, 8, 1, '#7d838c');
    if (coche) rect(ctx, 10 + ind * 8, y + 2, 4, 4, '#2f7a2f');
    texte(ctx, nom, 20 + ind * 8, y, '#1d2430');
  });
  rect(ctx, 4, 176, 140, 12, '#c9d6ea');
  texte(ctx, 'CALQUES', 8, 178, '#1b3d78');
  ['FRONTIÈRES', 'ROUTES', 'RELIEF', 'PHOTOS', 'MÉTÉO'].forEach((nom, i) => {
    const y = 194 + i * 13;
    rect(ctx, 8, y, 8, 8, '#ffffff');
    rect(ctx, 8, y, 8, 1, '#7d838c');
    if (i !== 1 && i !== 4) rect(ctx, 10, y + 2, 4, 4, '#2f7a2f');
    texte(ctx, nom, 20, y, '#1d2430');
  });
  // vignette de résultat
  rect(ctx, 6, 270, 136, 100, '#ffffff');
  rect(ctx, 6, 270, 136, 1, '#9aa0aa');
  texte(ctx, 'RÉSULTAT', 10, 275, '#1b3d78');
  texte(ctx, "58°16'N", 10, 290, '#1d2430');
  texte(ctx, "112°15'O", 10, 302, '#1d2430');
  rect(ctx, 10, 318, 128, 1, '#d0d4da');
  texte(ctx, 'ZONE HUMIDE', 10, 324, '#5d6676');
  texte(ctx, 'AUCUNE ROUTE', 10, 336, '#5d6676');

  // ——— barre d'état ———
  rect(ctx, 0, ECRAN_H - 18, ECRAN_W, 18, '#dfe2e7');
  rect(ctx, 0, ECRAN_H - 18, ECRAN_W, 1, '#9aa0aa');
  const altKm = (span * M_PAR_BLOC * 1.1) / 1000;
  const alt = altKm >= 10 ? `${Math.round(altKm).toLocaleString('fr-FR')} KM` : altKm >= 1 ? `${altKm.toFixed(1).replace('.', ',')} KM` : `${Math.round(altKm * 1000)} M`;
  texte(ctx, `ALT. ${alt}`, 8, ECRAN_H - 13);
  texte(ctx, "58°16'N  112°15'O", 150, ECRAN_H - 13);
  texte(ctx, 'DIFFUSION', 420, ECRAN_H - 13);
  // la barre de diffusion se remplit après chaque saut de zoom
  const diff = clamp(0.55 + 0.45 * Math.abs(Math.sin(f * 0.07)) * (zoom > 0.97 ? 0 : 1) + (zoom > 0.97 ? 0.45 : 0), 0, 1);
  rect(ctx, 482, ECRAN_H - 13, 104, 8, '#ffffff');
  for (let i = 0; i < Math.floor(diff * 13); i++) rect(ctx, 484 + i * 8, ECRAN_H - 11, 6, 4, '#3c78d8');
  texte(ctx, `${Math.round(diff * 100)}%`, 592, ECRAN_H - 13);

  if (e.curseur) curseur(ctx, e.curseur[0], e.curseur[1]);
}
