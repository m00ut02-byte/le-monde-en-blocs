import React, { useMemo } from 'react';
import { useCurrentFrame } from 'remotion';
import { V3 } from '../../kit/camera';
import { boites, matiereBoites } from '../../tunnel/decors/commun';
import { matLumiere } from '../../mccurdy/objets/ouest/bois';
import { Poussiere } from '../../mccurdy/decors/ouest/elements';
import { FENETRES, REPERES_TRIBUNAL, SALLE, SOLEIL_TRIBUNAL, salle } from './tribunal/salle';
import { Applique, Chandelier, Lustre, Rai } from './tribunal/effets';
import { MarteauJuge } from './tribunal/marteau';

// LE TRIBUNAL DE PHILADELPHIE, 1842 (S11, S12) : salle de boiseries sombres à panneaux en relief sous un plâtre clair,
// plafond à caissons, quatre hautes fenêtres à l'ouest d'où tombent des rais de soleil poussiéreux, estrade du juge
// (pupitre, fauteuil à haut dossier, draperie rouge, drapeau à étoiles sans marque, chandeliers), box des jurés à
// l'est (12 places sur 2 rangs), box de l'accusé au centre, barre et bancs du public, deux lustres à chandelles.
// Géométrie, repères, caméras et look : ./tribunal/salle.ts. Monde : 1 unité = 1 m.

export { CAMERAS_TRIBUNAL, LOOK_TRIBUNAL, OMBRES_TRIBUNAL, REPERES_TRIBUNAL, SALLE as SALLE_TRIBUNAL } from './tribunal/salle';
export { MarteauJuge, angleMarteau, IMPACT_MARTEAU } from './tribunal/marteau';

const LUM_DIR: V3 = [-SOLEIL_TRIBUNAL[0], -SOLEIL_TRIBUNAL[1], -SOLEIL_TRIBUNAL[2]];

export type PropsTribunal = {
  f?: number;
  /** force des rais de lumière 0…1 (défaut 1) */
  rais?: number;
  /** force des chandelles et lustres 0…1 (défaut 1) */
  chandelles?: number;
  /** poussière dorée dans les rais (défaut true) */
  poussiere?: boolean;
  /** `coup` du marteau posé sur le pupitre (défaut 0, au repos) ; null = pas de marteau (le plan pose le sien) */
  marteau?: number | null;
  /** main noire du juge sur le marteau (défaut false : la main du personnage s'en charge, ou le marteau est posé seul) */
  mainMarteau?: boolean;
};

export const Tribunal: React.FC<PropsTribunal> = ({ f, rais = 1, chandelles = 1, poussiere = true, marteau = 0, mainMarteau = false }) => {
  const courant = useCurrentFrame();
  const t = f ?? courant;
  const geo = useMemo(() => boites(salle()), []);
  const { x0, x1, plafond, pupitre } = SALLE;
  const M = REPERES_TRIBUNAL.marteau;
  return (
    <group>
      <mesh geometry={geo} material={matiereBoites()} castShadow receiveShadow />
      {/* vitres lumineuses (sans ombre : le soleil passe) et rais de lumière */}
      {FENETRES.z.map((z, k) => (
        <group key={k}>
          <mesh position={[x0 - 0.2, (FENETRES.y0 + FENETRES.y1) / 2, z]} material={matLumiere(k % 2 ? '#fff1d4' : '#ffeccb')}>
            <boxGeometry args={[0.02, FENETRES.y1 - FENETRES.y0, FENETRES.demi * 2]} />
          </mesh>
          <Rai x0={x0 - 0.1} z={z} y0={FENETRES.y0} y1={FENETRES.y1} demi={FENETRES.demi} dir={LUM_DIR} longueur={10} force={rais * (0.85 + 0.15 * Math.sin(t * 0.021 + k * 1.9))} f={t + k * 40} />
        </group>
      ))}
      {poussiere ? <Poussiere centre={[-2.2, 2.6, -1.0]} etendue={[2.6, 1.9, 4.6]} f={t} n={170} taille={0.012} force={0.9 * rais} /> : null}
      {/* lumières des chandelles */}
      <Lustre at={[0, 4.3, -2.6]} f={t} plafond={plafond} force={chandelles} graine={1} />
      <Lustre at={[0, 4.3, 3.4]} f={t} plafond={plafond} force={chandelles} graine={2} />
      <Chandelier at={[-1.95, pupitre, -4.95]} f={t} graine={1} force={chandelles} />
      <Chandelier at={[1.95, pupitre, -4.95]} f={t} graine={2} force={chandelles} />
      {[-3.5, -0.5, 2.5].map((z, k) => (
        <Applique key={k} at={[x1 - 0.17, 2.9, z]} f={t} normale={[-1, 0, 0]} graine={k + 4} force={chandelles} />
      ))}
      <Applique at={[-2.6, 3.0, SALLE.z0 + 0.12]} f={t} normale={[0, 0, 1]} graine={8} force={chandelles} />
      <Applique at={[2.6, 3.0, SALLE.z0 + 0.12]} f={t} normale={[0, 0, 1]} graine={9} force={chandelles} />
      {marteau !== null ? <MarteauJuge coup={marteau} at={M.at} yaw={M.yaw} main={mainMarteau} f={t} /> : null}
    </group>
  );
};

