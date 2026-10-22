import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { V3 } from '../../kit/camera';
import { pixelTexture } from '../../kit/textures';
import { hash2 } from '../../kit/noise';

// Pièces de BOIS équarri (patins, traverses) : pavés à texture pixel dessinée en code avec l'outil du kit
// (pixelTexture), à la densité du monde (16 pixels par unité). Le fil court dans la longueur de la pièce,
// les deux bouts montrent les cernes. Les bruns reprennent ceux des tuiles de bois du kit (écorce pour
// les veines, cernes de `logTop` pour les bouts), nettement grisés : le soleil rasant du désert réchauffe
// tout, et un brun franc y vire à l'orange vif. On obtient un bois sec, patiné par le sable, qui ne se
// confond ni avec la peau des ouvriers ni avec le calcaire.

export type Essence = {
  /** tons du bois (les fibres) */
  tons: string[];
  /** veines sombres, dans le fil */
  veine: string;
  /** nœuds */
  noeud: string;
  /** bout de la pièce : [cerne clair, cerne sombre, cœur] */
  bout: [string, string, string];
};

/** Patins : bois dur, brun. */
export const BOIS_PATIN: Essence = { tons: ['#6a594a', '#615143', '#746252', '#5b4c3f', '#6f5d4d'], veine: '#42362c', noeud: '#352b23', bout: ['#a89780', '#8f7e68', '#6a5946'] };
/** Traverses : bois plus clair (elles portent le bloc : polies par la pierre). */
export const BOIS_TRAVERSE: Essence = { tons: ['#897763', '#806e5b', '#93816c', '#786754', '#8d7b66'], veine: '#58493b', noeud: '#463a2f', bout: ['#b3a288', '#9a8970', '#75644e'] };

const PX = 16; // pixels par unité
const textures = new Map<string, THREE.Texture>();
const memo = (cle: string, fab: () => THREE.Texture) => {
  let t = textures.get(cle);
  if (!t) textures.set(cle, (t = fab()));
  return t;
};
const pick = (l: string[], t: number) => l[Math.min(l.length - 1, Math.floor(t * l.length))];

/** Face longue : `long` pixels dans le fil, `larg` pixels en travers. `sens` : le fil court le long de u ('u') ou de v ('v'). */
function texFil(e: Essence, nom: string, graine: number, long: number, larg: number, sens: 'u' | 'v'): THREE.Texture {
  return memo(`fil:${nom}:${graine}:${long}:${larg}:${sens}`, () =>
    pixelTexture(sens === 'u' ? long : larg, sens === 'u' ? larg : long, (x, y) => {
      const l = sens === 'u' ? x : y, t = sens === 'u' ? y : x; // l : le long du fil ; t : en travers
      const r = (a: number, b: number, k: number) => hash2(a * 7 + graine * 31, b * 13 + k, 600 + k);
      // nœud : un point sombre cerné d'un pixel plus clair, rare
      const nl = Math.floor(l / 9), centre = 3 + Math.floor(r(nl, 1, 0) * 4) + nl * 9, ct = Math.floor(r(nl, 2, 1) * larg);
      if (r(nl, 3, 2) > 0.6 && l === centre && t === ct) return e.noeud;
      // veine : une ligne sombre dans le fil, qui s'interrompt ; au plus une ligne sur deux
      const ligne = r(t, 0, 3);
      if (ligne > 0.58 && t % 2 === (graine + Math.floor(l / 14)) % 2 && r(t, Math.floor((l + ligne * 20) / 5), 4) > 0.3) return e.veine;
      // fibres : le ton change par longs traits de 3 à 6 pixels, différents d'une ligne à l'autre
      const pas = 3 + Math.floor(r(t, 5, 5) * 4);
      return pick(e.tons, r(t, Math.floor((l + r(t, 6, 6) * pas) / pas), 7));
    }),
  );
}
/** Bout : cernes concentriques autour d'un cœur décentré. */
function texBout(e: Essence, nom: string, graine: number, w: number, h: number): THREE.Texture {
  return memo(`bout:${nom}:${graine}:${w}:${h}`, () => {
    const cx = (w - 1) / 2 + (hash2(graine, 1, 610) - 0.5) * 1.2, cy = (h - 1) / 2 + (hash2(graine, 2, 611) - 0.5) * 0.8;
    return pixelTexture(w, h, (x, y) => {
      const d = Math.max(Math.abs(x - cx), Math.abs(y - cy));
      if (d < 0.6) return e.bout[2];
      return Math.floor(d + 0.5) % 2 ? e.bout[0] : e.bout[1];
    });
  });
}

const matieres = new Map<THREE.Texture, THREE.MeshStandardMaterial>();
const mat = (t: THREE.Texture) => {
  let m = matieres.get(t);
  if (!m) matieres.set(t, (m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, metalness: 0, envMapIntensity: 0.3 })));
  return m;
};
const geometries = new Map<string, THREE.BoxGeometry>();
const boite = (s: V3) => {
  const cle = s.join('/');
  let g = geometries.get(cle);
  if (!g) geometries.set(cle, (g = new THREE.BoxGeometry(s[0], s[1], s[2])));
  return g;
};

export type PropsPlanche = {
  /** dimensions (x, y, z) en unités monde */
  taille: V3;
  /** centre de la pièce, dans le repère du parent */
  at?: V3;
  /** rotation en degrés, ordre YXZ */
  rot?: V3;
  /** axe du fil : 0 = x, 2 = z (la longueur de la pièce) */
  fil: 0 | 2;
  essence?: Essence;
  /** nom de l'essence pour le cache (changer si l'on passe une essence maison) */
  nom?: string;
  /** variante déterministe du dessin */
  graine?: number;
  ombre?: boolean;
};

/** Pièce de bois équarri : le fil dans la longueur, les cernes aux deux bouts. */
export const Planche: React.FC<PropsPlanche> = ({ taille, at = [0, 0, 0], rot = [0, 0, 0], fil, essence = BOIS_PATIN, nom, graine = 0, ombre = true }) => {
  const cle = nom ?? (essence === BOIS_TRAVERSE ? 'traverse' : essence === BOIS_PATIN ? 'patin' : essence.tons.join(''));
  const [tx, ty, tz] = taille;
  const materiaux = useMemo(() => {
    const px = (v: number) => Math.max(1, Math.round(v * PX));
    const [nx, ny, nz] = [px(tx), px(ty), px(tz)];
    // ordre des faces d'une BoxGeometry : +x, −x, +y, −y, +z, −z ; u court le long de z (faces ±x) ou de x (faces ±y, ±z)
    if (fil === 2) {
      const flanc = (g: number) => mat(texFil(essence, cle, graine * 10 + g, nz, ny, 'u'));
      const plat = (g: number) => mat(texFil(essence, cle, graine * 10 + g, nz, nx, 'v'));
      const bout = (g: number) => mat(texBout(essence, cle, graine * 10 + g, nx, ny));
      return [flanc(1), flanc(2), plat(3), plat(4), bout(5), bout(6)];
    }
    const flanc = (g: number) => mat(texFil(essence, cle, graine * 10 + g, nx, ny, 'u'));
    const plat = (g: number) => mat(texFil(essence, cle, graine * 10 + g, nx, nz, 'u'));
    const bout = (g: number) => mat(texBout(essence, cle, graine * 10 + g, nz, ny));
    return [bout(5), bout(6), plat(3), plat(4), flanc(1), flanc(2)];
  }, [tx, ty, tz, fil, essence, cle, graine]);
  const r = rot.map((d) => (d * Math.PI) / 180) as V3;
  return <mesh geometry={boite(taille)} material={materiaux} position={at} rotation={[r[0], r[1], r[2], 'YXZ']} castShadow={ombre} receiveShadow />;
};
