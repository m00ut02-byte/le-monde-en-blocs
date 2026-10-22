import React from 'react';
import * as THREE from 'three';
import { Box, Joint } from '../../kit/rig';
import type { V3 } from '../../kit/camera';
import { G } from './poses';
import type { Pose } from './poses';
import { bordTex, calotteTex, CHANTIER, COSTUME, estChantier, grainTex, MELON, PARAPLUIE_TONS, STETSON, varianteChantier } from './pontTextures';
import type { HabitsPont } from './pontTextures';

// Pièces en relief des tenues de la vidéo 5 : coiffes (chapeau de cow-boy, melon, casque de chantier), cravate qui
// ballotte et basques de la veste, parapluie fermé du gentleman. Tout est en pavés, comme le reste de l'humain.

const T = G.tete;
const [TW, TH, TD] = G.torse;

// ——— Coiffes ———
/** Dimensions utiles (blocs) : largeur hors tout et hauteur des coiffes. */
export const CHAPEAU_COWBOY = { largeur: 1.12, profondeur: 1.02, hauteur: 0.39 };
export const CHAPEAU_MELON = { largeur: 0.9, profondeur: 0.88, hauteur: 0.38 };
export const CASQUE_CHANTIER = { largeur: 0.76, profondeur: 0.92, hauteur: 0.36 };

/** Chapeau de cow-boy crème. Origine : centre du dessous du bord ; +Z = l'avant. */
export const ChapeauCowboy: React.FC = () => {
  const bord = bordTex('stetson', STETSON.tons, STETSON.ombre, STETSON.clair, 26);
  const dessous = grainTex('stetsonDessous', STETSON.dessous);
  const skBord = { py: bord, ny: dessous, px: dessous, nx: dessous, pz: dessous, nz: dessous };
  const cal = calotteTex('stetson', STETSON.tons, STETSON.clair, 6);
  const haut = grainTex('stetsonHaut', STETSON.tons);
  const creux = grainTex('stetsonCreux', [STETSON.ombre, STETSON.dessous[0]]);
  const ruban = grainTex('stetsonRuban', STETSON.ruban);
  return (
    <>
      {/* bord : plat au milieu, relevé en aile de chaque côté */}
      <Box size={[0.72, 0.045, 1.02]} at={[0, 0.0225, 0]} skin={skBord} />
      {[1, -1].map((sx) => (
        <Joint key={sx} at={[sx * 0.355, 0.0225, 0]} rot={[0, 0, sx * 34]}>
          <Box size={[0.25, 0.045, 0.94]} at={[sx * 0.12, 0, 0]} skin={skBord} />
        </Joint>
      ))}
      {/* ruban rouge-brun à petite boucle dorée, calotte, deux bosses et le creux du dessus */}
      <Box size={[0.61, 0.07, 0.67]} at={[0, 0.08, 0]} skin={ruban} />
      <Box size={[0.08, 0.05, 0.02]} at={[0.17, 0.08, 0.34]} color={STETSON.boucle} />
      <Box size={[0.58, 0.19, 0.64]} at={[0, 0.21, 0]} skin={{ py: creux, px: cal, nx: cal, pz: cal, nz: cal }} />
      {/* le dessus : un étage plus étroit, pincé devant, et les deux bourrelets du creux */}
      <Box size={[0.52, 0.055, 0.56]} at={[0, 0.332, -0.02]} skin={{ py: creux, px: haut, nx: haut, pz: haut, nz: haut }} />
      {[1, -1].map((sx) => (
        <Box key={sx} size={[0.19, 0.04, 0.46]} at={[sx * 0.15, 0.378, -0.04]} skin={haut} />
      ))}
    </>
  );
};
/** Chapeau melon noir. Origine : centre du dessous du bord ; +Z = l'avant. */
export const ChapeauMelon: React.FC = () => {
  const bord = bordTex('melon', MELON.tons, MELON.ombre, MELON.clair, 22);
  const noir = grainTex('melon', MELON.tons);
  const cal = calotteTex('melon', MELON.tons, MELON.clair, 5);
  const ruban = grainTex('melonRuban', MELON.ruban);
  return (
    <>
      <Box size={[0.8, 0.04, 0.88]} at={[0, 0.02, 0]} skin={{ py: bord, ny: noir, px: noir, nx: noir, pz: noir, nz: noir }} />
      {[1, -1].map((sx) => (
        <Joint key={sx} at={[sx * 0.4, 0.02, 0]} rot={[0, 0, sx * 42]}>
          <Box size={[0.085, 0.04, 0.8]} at={[sx * 0.04, 0, 0]} skin={noir} />
        </Joint>
      ))}
      <Box size={[0.665, 0.055, 0.685]} at={[0, 0.0675, 0]} skin={ruban} />
      <Box size={[0.64, 0.16, 0.66]} at={[0, 0.175, 0]} skin={{ py: noir, px: cal, nx: cal, pz: cal, nz: cal }} />
      <Box size={[0.54, 0.085, 0.56]} at={[0, 0.297, 0]} skin={{ py: noir, px: cal, nx: cal, pz: cal, nz: cal }} />
      <Box size={[0.38, 0.04, 0.4]} at={[0, 0.36, 0]} skin={grainTex('melonHaut', [MELON.clair, MELON.tons[2], MELON.tons[0]])} />
    </>
  );
};
/** Casque de chantier (variante 0 jaune, 1 blanc, 2 orange). Origine : centre du dessous du rebord ; +Z = la visière. */
export const CasqueChantier: React.FC<{ variante?: number }> = ({ variante = 0 }) => {
  const c = CHANTIER.casques[variante % 3];
  const ton = grainTex(`casque${variante}`, c.tons);
  const cal = calotteTex(`casque${variante}`, c.tons, c.clair, 5);
  const ombre = grainTex(`casqueOmbre${variante}`, [c.ombre]);
  return (
    <>
      {/* coque en trois étages (arrondie), petite visière devant, arête sur le dessus : surtout pas de bord tout autour */}
      <Box size={[0.62, 0.035, 0.22]} at={[0, 0.03, 0.43]} skin={{ py: ton, ny: ombre, px: ombre, nx: ombre, pz: ombre, nz: ombre }} />
      <Box size={[0.7, 0.23, 0.72]} at={[0, 0.115, 0]} skin={{ py: ton, ny: ombre, px: cal, nx: cal, pz: cal, nz: cal }} />
      <Box size={[0.56, 0.09, 0.58]} at={[0, 0.275, 0]} skin={{ py: ton, px: ton, nx: ton, pz: ton, nz: ton }} />
      <Box size={[0.11, 0.04, 0.5]} at={[0, 0.34, 0]} skin={grainTex(`casqueArete${variante}`, [c.clair, c.tons[2]])} />
    </>
  );
};

/** Coiffe d'une tenue du pont, seule (chapeau tombé, posé…). `at` = centre du dessous du bord ; `rot` en degrés (YXZ). */
export const CoiffePont: React.FC<{ tenue: string; at?: V3; rot?: V3; taille?: number }> = ({ tenue, at = [0, 0, 0], rot = [0, 0, 0], taille = 1 }) => (
  <Joint at={at} rot={rot} scale={taille}>
    {tenue === 'acheteur' ? <ChapeauCowboy /> : tenue === 'gentleman' ? <ChapeauMelon /> : <CasqueChantier variante={varianteChantier(tenue)} />}
  </Joint>
);
/** Coiffe sur la tête (repère du centre de la tête) : un peu en arrière pour dégager le visage ; suit p.chapeau. */
export const CoiffeTetePont: React.FC<{ tenue: string; p: Pose }> = ({ tenue, p }) => {
  const c = p.chapeau;
  const [bas, penche, recul] = tenue === 'acheteur' ? [0.075, -10, -0.035] : tenue === 'gentleman' ? [0.07, -4, -0.01] : [0.1, -7, -0.02];
  return <CoiffePont tenue={tenue} at={[0, T / 2 - bas + c.dy, recul]} rot={[c.rx + penche, c.ry ?? 0, c.rz]} />;
};

// ——— Sur le buste (repère du buste : origine aux hanches) ———
/** Cravate rouge qui pend à la verticale et vole (p.pagne = angle vers l'avant, degrés), basques de la veste. */
export const HabitsBustePont: React.FC<{ tenue: string; p: Pose; hb: HabitsPont }> = ({ tenue, p, hb }) => {
  if (estChantier(tenue)) return null;
  if (tenue === 'gentleman')
    // veston boutonné : une basque fermée qui descend sur les hanches
    return <Box size={[TW + 0.03, 0.15, TD + 0.035]} at={[0, -0.055, 0]} skin={hb.tissu} />;
  const rouge = grainTex('cravate', COSTUME.cravate, 2, 8);
  const vol = Math.max(0, p.torse[0]) * 0.85 + Math.max(-4, p.pagne ?? 0);
  return (
    <>
      {/* veste ouverte : deux pans sur les côtés, le dos */}
      {[1, -1].map((sx) => (
        <Box key={sx} size={[0.18, 0.14, TD + 0.035]} at={[sx * 0.195, -0.05, 0]} skin={hb.tissu} />
      ))}
      <Box size={[TW + 0.03, 0.14, 0.04]} at={[0, -0.05, -TD / 2]} skin={hb.tissu} />
      <Joint at={[0, TH - 0.075, TD / 2 + 0.016]} rot={[-vol, 0, -p.torse[2] * 0.8]}>
        <Box size={[0.105, 0.055, 0.03]} at={[0, 0, 0]} color={COSTUME.cravateOmbre} />
        <Box size={[0.09, 0.3, 0.022]} at={[0, -0.17, 0]} skin={rouge} />
        <Box size={[0.055, 0.05, 0.022]} at={[0, -0.34, 0]} skin={rouge} />
      </Joint>
    </>
  );
};

// ——— Parapluie fermé ———
/** Longueur du parapluie, de la poignée (origine) à la pointe. */
export const PARAPLUIE = { longueur: 0.78, poignee: 0.14 };
const _q = new THREE.Quaternion();
const _a = new THREE.Vector3(0, -1, 0);
const _b = new THREE.Vector3();
/** Parapluie noir fermé, à poignée de bois recourbée : `de` = la main sur la poignée, `vers` = le point que vise la pointe. */
export const ParapluieFerme: React.FC<{ de: V3; vers: V3; taille?: number }> = ({ de, vers, taille = 1 }) => {
  _b.set(vers[0] - de[0], vers[1] - de[1], vers[2] - de[2]);
  if (_b.lengthSq() < 1e-8) _b.set(0, -1, 0);
  _q.setFromUnitVectors(_a, _b.normalize());
  const toile = grainTex('parapluie', PARAPLUIE_TONS.toile);
  const bois = grainTex('parapluieBois', PARAPLUIE_TONS.bois);
  return (
    <group position={de} quaternion={[_q.x, _q.y, _q.z, _q.w]} scale={taille}>
      <Box size={[0.05, 0.17, 0.05]} at={[0, 0.005, 0]} skin={bois} />
      <Box size={[0.05, 0.05, 0.15]} at={[0, 0.115, 0.05]} skin={bois} />
      <Box size={[0.05, 0.09, 0.05]} at={[0, 0.07, 0.1]} skin={bois} />
      <Box size={[0.085, 0.1, 0.085]} at={[0, -0.13, 0]} skin={toile} />
      <Box size={[0.105, 0.3, 0.105]} at={[0, -0.33, 0]} skin={toile} />
      <Box size={[0.115, 0.03, 0.115]} at={[0, -0.3, 0]} color={PARAPLUIE_TONS.pli} />
      <Box size={[0.08, 0.2, 0.08]} at={[0, -0.58, 0]} skin={toile} />
      <Box size={[0.03, 0.1, 0.03]} at={[0, -0.73, 0]} color={PARAPLUIE_TONS.metal} />
    </group>
  );
};
