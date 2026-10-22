import * as THREE from 'three';
import { pixelTexture } from '../../../kit/textures';
import { hash2 } from '../../../kit/noise';

// Textures pixel du chalet de rondins (16 pixels par unité), créées à la demande et mémorisées.

const cache = new Map<string, THREE.CanvasTexture>();
const memo = (cle: string, w: number, h: number, peint: (x: number, y: number) => string): THREE.CanvasTexture => {
  let t = cache.get(cle);
  if (!t) cache.set(cle, (t = pixelTexture(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), peint)));
  return t;
};
const choix = (liste: string[], r: number) => liste[Math.min(liste.length - 1, Math.floor(r * liste.length))];

const RONDIN = ['#8a5f38', '#7d5531', '#94683e', '#855a34'];
/** Mur de rondins couchés (un rondin = 8 pixels de haut) : dessus clair, ventre brun, joint sombre ; w, h en unités. */
export const texRondins = (w: number, h: number, graine = 0) =>
  memo(`rondins:${w}:${h}:${graine}`, w * 16, h * 16, (x, y) => {
    const H = Math.round(h * 16);
    const yy = H - 1 - y; // 0 en bas
    const rang = Math.floor(yy / 8), k = yy % 8;
    const r = hash2(x + rang * 37, rang * 11 + graine, 861);
    if (k === 0) return '#2e2016';
    if (k === 7) return r > 0.5 ? '#b08a58' : '#a57f50';
    if (k === 1) return '#5c3e24';
    // nœuds et fentes
    if (hash2(Math.floor(x / 3) + rang * 5, rang + graine, 862) > 0.95 && k > 2 && k < 6) return '#4a3220';
    return choix(RONDIN, hash2(Math.floor(x / 2) + rang * 13, k + graine * 3, 863) * 0.7 + r * 0.3);
  });

/** Bout de rondin (section ronde, cernes). */
export const texBoutRondin = () =>
  memo('bout', 8, 8, (x, y) => {
    const d = Math.hypot(x - 3.5, y - 3.5);
    if (d > 3.9) return '#4a321c';
    if (d > 2.9) return '#6b4a2a';
    return d > 1.6 ? '#c9a06a' : d > 0.8 ? '#b88d58' : '#a07848';
  });

const BARDEAU = ['#6e5c4a', '#7b6753', '#5f4f40', '#857059', '#665544'];
/** Toit de bardeaux de bois grisés, rangs décalés ; w, h en unités. */
export const texBardeaux = (w: number, h: number, graine = 0) =>
  memo(`bardeaux:${w}:${h}:${graine}`, w * 16, h * 16, (x, y) => {
    const rang = Math.floor(y / 5), k = y % 5;
    const xx = x + (rang % 2) * 3 + graine * 5;
    const col = Math.floor(xx / 6);
    if (k === 4) return '#3d3229';
    if (xx % 6 === 0) return '#4a3d32';
    const c = choix(BARDEAU, hash2(col, rang + graine * 7, 864));
    return k === 0 && hash2(x, y, 865) > 0.4 ? '#948068' : c;
  });

/** Planches (porte, ponton, volets) : `vertical` = planches debout ; teinte de base au choix. */
export const texPlanches = (w: number, h: number, vertical: boolean, base: string[] = ['#9a7b52', '#8d7049', '#a5855a', '#84683f'], graine = 0) =>
  memo(`planches:${w}:${h}:${vertical}:${base[0]}:${graine}`, w * 16, h * 16, (x, y) => {
    const a = vertical ? x : y, b = vertical ? y : x;
    const planche = Math.floor(a / 5);
    if (a % 5 === 0) return '#3a2a1c';
    const r = hash2(planche + graine * 3, Math.floor(b / 4), 866);
    if (hash2(planche * 7 + graine, Math.floor(b / 9), 867) > 0.93) return '#5a4028';
    return choix(base, r * 0.6 + hash2(planche, graine, 868) * 0.4);
  });

/** Porte de planches sombres avec traverses et poignée (1,1 × 2,1). */
export const texPorte = () =>
  memo('porte', 18, 34, (x, y) => {
    if (x === 0 || x === 17 || y === 0) return '#2a1c12';
    if ((y >= 5 && y <= 7) || (y >= 25 && y <= 27)) return x % 6 === 0 ? '#3a2616' : '#6a452a';
    if (x >= 13 && x <= 14 && y >= 16 && y <= 18) return '#d9b24a';
    if (x % 6 === 0) return '#33210f';
    return choix(['#5a3a22', '#63402a', '#523420', '#6b472e'], hash2(Math.floor(x / 6), Math.floor(y / 5), 869));
  });

/** Fenêtre à quatre carreaux (cadre clair, vitres sombres avec un reflet). */
export const texFenetre = () =>
  memo('fenetre', 18, 18, (x, y) => {
    if (x < 2 || y < 2 || x > 15 || y > 15) return '#d8cbac';
    if (x === 8 || x === 9 || y === 8 || y === 9) return '#c4b694';
    const reflet = (x + y) % 9 < 2;
    return reflet ? '#7f9db0' : y > 9 ? '#2a3944' : '#34485a';
  });

/** Tas de bûches vu en bout : des sections rondes empilées (8 pixels chacune) ; w, h en unités. */
export const texTasBois = (w: number, h: number) =>
  memo(`tas:${w}:${h}`, w * 16, h * 16, (x, y) => {
    const rang = Math.floor(y / 8);
    const xx = x + (rang % 2) * 4;
    const d = Math.hypot((xx % 8) - 3.5, (y % 8) - 3.5);
    const r = hash2(Math.floor(xx / 8), rang, 881);
    if (d > 3.9) return '#2a1c12';
    if (d > 2.9) return r > 0.5 ? '#6b4a2a' : '#5a3d22';
    return d > 1.5 ? (r > 0.4 ? '#c9a06a' : '#bb9058') : '#a07848';
  });

/** Maçonnerie de pierres (cheminée, soubassement) ; w, h en unités. */
export const texPierres = (w: number, h: number, graine = 0) =>
  memo(`pierres:${w}:${h}:${graine}`, w * 16, h * 16, (x, y) => {
    const rang = Math.floor(y / 5);
    const xx = x + (rang % 2) * 4 + graine * 3;
    if (y % 5 === 0 || xx % 8 === 0) return '#57514a';
    const c = choix(['#8d877d', '#9a9388', '#7d776e', '#a39a8c', '#868075'], hash2(Math.floor(xx / 8), rang + graine, 870));
    return hash2(x, y + graine, 871) > 0.9 ? '#b3ab9d' : c;
  });
