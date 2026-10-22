import * as THREE from 'three';
import { hash2 } from '../../../kit/noise';
import { pixelTexture } from '../../../kit/textures';

// Matières partagées des briques « ouest » (cercueil, train, charrette, décors) : bois à fil pixel, métal, satin.

let filBois: THREE.CanvasTexture | null = null;
/** Grain de bois 16 × 16 (fil horizontal, nœuds), en niveaux de gris : la couleur vient de la matière. */
export function texBois(): THREE.CanvasTexture {
  if (!filBois) {
    filBois = pixelTexture(16, 16, (x, y) => {
      const fil = Math.sin(y * 1.7 + Math.sin(x * 0.45) * 1.3) * 0.5 + 0.5;
      let v = 196 + 34 * fil + 22 * (hash2(x, y, 3) - 0.5);
      if (y % 8 === 7) v -= 70; // joint entre deux planches
      if (Math.hypot(x - 11, y - 4) < 1.3) v -= 45; // nœud
      const g = Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
      return `#${g}${g}${g}`;
    });
    filBois.wrapS = filBois.wrapT = THREE.RepeatWrapping;
    filBois.magFilter = THREE.NearestFilter;
  }
  return filBois;
}

const cache = new Map<string, THREE.Material>();
/** Bois éclairé de la couleur demandée (matière mise en cache par couleur). */
export function matBois(couleur: string): THREE.MeshStandardMaterial {
  const k = 'bois' + couleur;
  let m = cache.get(k) as THREE.MeshStandardMaterial | undefined;
  if (!m) {
    m = new THREE.MeshStandardMaterial({ map: texBois(), color: couleur, roughness: 0.82, metalness: 0, envMapIntensity: 0.3 });
    cache.set(k, m);
  }
  return m;
}
/** Couleur unie (métal, peinture, tissu). */
export function matUni(couleur: string, rugosite = 0.8, metal = 0, emissif?: string, emi = 0): THREE.MeshStandardMaterial {
  const k = `uni${couleur}${rugosite}${metal}${emissif ?? ''}${emi}`;
  let m = cache.get(k) as THREE.MeshStandardMaterial | undefined;
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: couleur, roughness: rugosite, metalness: metal, envMapIntensity: 0.5 });
    if (emissif) {
      m.emissive.set(emissif);
      m.emissiveIntensity = emi;
    }
    cache.set(k, m);
  }
  return m;
}
/** Matière lumineuse non éclairée (flammes, vitres éclairées, éclats). */
export function matLumiere(couleur: string): THREE.MeshBasicMaterial {
  const k = 'lum' + couleur;
  let m = cache.get(k) as THREE.MeshBasicMaterial | undefined;
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: couleur, toneMapped: false });
    cache.set(k, m);
  }
  return m;
}
