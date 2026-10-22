import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Boite, Inst, Instances, h1, lisse, mat, seg, texGrain } from '../../decors/crawler/outils';
import { ChassisChenille, geoPatin, matPatin, patinsChenilles } from '../../decors/crawler/engin';
import { COUPE_ROUTE, CoupeRoute } from '../../decors/Crawler';

// Variante PROPRE AU CHAPITRE C4 (plan S11) de la coupe de la route : la brique `CoupeRoute` n'est pas modifiée.
// Retouche demandée : goudron gris-noir moyen sur un fond de fissures noir (les fentes se lisent), plaques qui basculent
// et s'enfoncent, chenille qui s'enfonce d'un demi-mètre, poussière, chenille et masse du crawler dans le tiers haut dès
// le début, horizon de marais lointain (tout entier derrière la coupe, z < −30). Les galets et le passage final
// restent ceux de la brique (prop `galets` / `passe` relayées telles quelles à `CoupeRoute`, goudron et fente à 0).

const { x0, x1, z0, zChenille } = COUPE_ROUTE;
const geoTuile = new THREE.BoxGeometry(1, 1, 1);
const geoEclat = new THREE.BoxGeometry(1, 1, 1);
const matGoudronS11 = () => mat('c4Goudron', '#5a5853', { tex: texGrain('#5a5853', 0.16, 41), rugo: 0.75 });
const matFissure = () => mat('c4Fissure', '#141312', { rugo: 1 });
const matTrainS11 = () => mat('c4Train', '#4c5154', { tex: texGrain('#4c5154', 0.08, 42, { h: 4 }), rugo: 0.7, metal: 0.2 });
const matPilierS11 = () => mat('c4Pilier', '#d0a134', { rugo: 0.6 });
const matPoussiere = new THREE.MeshStandardMaterial({ color: '#a8997f', roughness: 1, transparent: true, opacity: 0.42, depthWrite: false });
const matHerbe = () => mat('c4Herbe', '#6f8748', { tex: texGrain('#6f8748', 0.1, 43), rugo: 1 });
const matLisiere = () => mat('c4Lisiere', '#4d6a3e', { rugo: 1 });
const matTronc = () => mat('c4Tronc', '#7a6248', { rugo: 1 });
const matPalme = () => mat('c4Palme', '#4f7a3a', { rugo: 1 });

/** Horizon de marais très loin derrière la coupe (z < −30) : il ne touche jamais le bloc. */
const Horizon: React.FC = () => {
  const palmiers = useMemo(() => Array.from({ length: 14 }, (_, i) => ({ x: -90 + i * 13 + (h1(i, 51) - 0.5) * 8, z: -60 - h1(i, 52) * 90, h: 6 + h1(i, 53) * 5 })), []);
  return (
    <group>
      <Boite min={[-3000, -0.8, -3000]} max={[3000, -0.6, -30]} m={matHerbe()} t={1} ombre={false} />
      <Boite min={[-3000, -0.6, -460]} max={[3000, 7, -420]} m={matLisiere()} t={1} ombre={false} />
      {palmiers.map((p, i) => (
        <group key={i}>
          <Boite min={[p.x - 0.3, -0.6, p.z - 0.3]} max={[p.x + 0.3, -0.6 + p.h, p.z + 0.3]} m={matTronc()} t={1} ombre={false} />
          <Boite min={[p.x - 2.2, p.h - 1.1, p.z - 2.2]} max={[p.x + 2.2, p.h - 0.2, p.z + 2.2]} m={matPalme()} t={1} ombre={false} />
        </group>
      ))}
    </group>
  );
};

export const CoupeRouteS11: React.FC<{
  f: number;
  /** 0…1 : le goudron se pose (de gauche à droite) */
  goudron: number;
  /** 0…1 : position de la chenille à l'arrivée (cx −8 → 0), déjà dans le champ au début du plan */
  arrive: number;
  /** 0…1 : le goudron se fend, les plaques basculent et s'enfoncent */
  ecrase: number;
  /** relayés à la brique : 0 → 0,2 la chenille repart (ici), puis les lits de galets (brique) */
  galets: number;
  passe: number;
}> = ({ f, goudron, arrive, ecrase, galets, passe }) => {
  const enleve = seg(galets, 0, 0.2);
  // —— chenille : arrivée lente puis enfoncement de 0,55 m ; elle repart à droite au début de « galets » ——
  let cx = -8 + 8 * lisse(arrive);
  let cy = -0.55 * lisse(ecrase);
  if (galets > 0) {
    cx = 26 * lisse(enleve);
    cy *= 1 - enleve;
  }
  const visible = passe <= 0 && enleve < 1;
  const secoue = ecrase > 0 && ecrase < 1 ? 0.04 * Math.sin(f * 2.7) : 0;

  // —— tuiles de goudron 1 × 1, regroupées en plaques de 2 × 2 qui basculent ensemble ——
  const tuiles: Inst[] = [];
  if (goudron > 0 && enleve < 1) {
    let i = 0;
    for (let x = x0; x < x1; x++)
      for (let z = z0; z < 0; z++) {
        i++;
        const xm = x + 0.5, zm = z + 0.5;
        const pose = lisse(seg(goudron, ((xm - x0) / (x1 - x0)) * 0.6, ((xm - x0) / (x1 - x0)) * 0.6 + 0.4));
        if (pose <= 0) continue;
        const h = 0.5 * pose;
        const plaque = Math.floor((x - x0) / 2) * 31 + Math.floor((z - z0) / 2);
        // tout le goudron autour de la chenille casse (devant elle aussi, pour que la caméra le voie)
        const sous = Math.max(0, 1 - Math.abs(xm - cx) / 8.5) * (Math.abs(zm - zChenille) < 2.6 ? 1 : 0.8);
        const fente = ecrase * (0.08 + 0.05 * h1(i, 21) + 0.14 * sous);
        const enfonce = -0.62 * ecrase * sous * (0.75 + 0.25 * h1(plaque, 22));
        const bourrelet = ecrase * 0.12 * Math.max(0, 1 - Math.abs(Math.abs(xm - cx) - 6.6) / 1.5);
        const incl: [number, number, number] = [(h1(plaque, 23) - 0.5) * 0.7 * ecrase * sous, 0, (h1(plaque, 24) - 0.5) * 0.7 * ecrase * sous];
        const e = lisse(seg(enleve, h1(i, 25) * 0.5, h1(i, 25) * 0.5 + 0.5));
        if (e >= 1) continue;
        const front = z === -1;
        tuiles.push({
          p: [xm + e * 6, -0.5 + h / 2 + enfonce + bourrelet + e * 5, front ? -0.5 - fente / 2 : zm],
          r: [incl[0] + e * 1.5, e * 0.8, incl[2]],
          s: [(1 - fente) * (1 - e), h * (1 - e * 0.5), (1 - fente) * (1 - e)],
          c: 0.85 + h1(i, 26) * 0.3,
        });
      }
  }

  // —— éclats et poussière quand ça casse ——
  const eclats: Inst[] = [];
  const poussiere: Inst[] = [];
  if (ecrase > 0 && galets === 0) {
    for (let k = 0; k < 46; k++) {
      const tk = ecrase * 1.2 - h1(k, 31) * 0.5;
      if (tk <= 0 || tk >= 0.6) continue;
      const u = tk / 0.6;
      const vx = (h1(k, 32) - 0.5) * 9, vy = 2.5 + h1(k, 33) * 3;
      const side = h1(k, 34) > 0.5 ? 1 : -1;
      eclats.push({ p: [cx + side * (5.6 + u * Math.abs(vx)), Math.max(-0.1, 0.1 + vy * u - 9 * u * u), -0.4 - h1(k, 35) * 6], r: [u * 8, u * 5, 0], s: [0.2, 0.13, 0.18], c: 0.95 });
    }
    for (let k = 0; k < 26; k++) {
      const tk = ecrase * 1.3 - h1(k, 61) * 0.3;
      if (tk <= 0 || tk >= 1) continue;
      const side = h1(k, 62) > 0.5 ? 1 : -1;
      const tail = 0.5 + 1.6 * tk;
      poussiere.push({
        p: [cx + side * (5.2 + 2.2 * tk + h1(k, 63) * 1.2), 0.2 + 1.4 * tk + h1(k, 64) * 0.4, -0.6 - h1(k, 65) * 5.5],
        r: [h1(k, 66) * 3, h1(k, 67) * 3, 0],
        s: [tail, tail * 0.8, tail],
      });
    }
  }

  return (
    <group>
      <Horizon />
      {/* strates, galets et passage final : la brique telle quelle (goudron et fente à 0 ; galets < 0,2 → 0, sinon elle dessinerait sa propre chenille qui repart) */}
      <CoupeRoute f={f} goudron={0} fend={0} galets={galets < 0.2 ? 0 : galets} passe={passe} />
      {/* fond de fissures noir au pied du goudron (fine couche 1 cm au-dessus du cailloutis, seulement quand ça casse) : il se lit au fond des fentes */}
      {ecrase > 0 && galets === 0 ? <Boite min={[x0 + 0.02, -0.49, z0 + 0.02]} max={[x1 - 0.02, -0.46, -0.02]} m={matFissure()} t={1} ombre={false} /> : null}
      <Instances geo={geoTuile} m={matGoudronS11()} items={tuiles} max={28 * 7} />
      <Instances geo={geoEclat} m={matGoudronS11()} items={eclats} max={46} ombre={false} />
      {poussiere.length ? <Instances geo={geoEclat} m={matPoussiere} items={poussiere} max={26} ombre={false} /> : null}
      {visible ? (
        <group position={[cx, cy + secoue, zChenille]} rotation={[0, Math.PI / 2, 0]}>
          <Instances geo={geoPatin()} m={matPatin()} items={patinsChenilles([[0, 0]], cx)} max={46} />
          <ChassisChenille x={0} z={0} avance={cx} />
          <Boite min={[-1.6, 3.08, -5.2]} max={[1.6, 3.7, 5.2]} m={matTrainS11()} t={1} />
          <Boite min={[-1.2, 3.6, -1.5]} max={[1.2, 12, 1.5]} m={matPilierS11()} t={1} />
          <Boite min={[-1.7, 9, -7]} max={[1.7, 14, 7]} m={matTrainS11()} t={1} />
          {/* masse du crawler derrière le pilier (repère tourné : local −x = monde +z ; z local = x monde) */}
          <Boite min={[1.9, 5, -20]} max={[9.5, 15, 20]} m={matTrainS11()} t={1} />
        </group>
      ) : null}
    </group>
  );
};
