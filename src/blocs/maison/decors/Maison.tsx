import React from 'react';
import { Terrain, CielBlocs, niveauBeton } from './maison/terrain';
import { Batisse, poussieresMaison } from './maison/batisse';
import { Bouffee, Bouffees, Ecoulement, FlaqueToit, Pluie, Rideau, eclaboussuresRideau, eclaboussuresSortie, impactsPluie } from './maison/eau';
import { COTES, lerp, pose, ressort, seg } from './maison/cotes';
import { LOOKS_MAISON, LUM_INTERIEURE, LookMaison, REPERES_MAISON, limiteGelEcran, orbite } from './maison/vues';
import { matBrique, matHerbe, matMembrane, matPierre, matTuile } from './maison/matieres';
import { hash2 } from '../../kit/noise';
import * as THREE from 'three';

const AXE_BASCULE = new THREE.Vector3(-0.8, 0, 0.6);

// BRIQUE VEDETTE de la vidéo 14 : la maison de briques sur son terrain en bloc-diagramme coupé, unique décor de toute
// la vidéo. Chaque état est une valeur 0…1 ; chaque pièce se pose avec un rebond et un peu de poussière.
// Monde : 1 u = 1 m, herbe à y = 0, maison x ∈ [−4, 4], z ∈ [−3, 3] (façade vers +Z), faces coupées x = +4 et z = +9.

export type PropsMaisonTerrain = {
  /** image GLOBALE (pluie, eau, nuages, lueurs) */
  f: number;
  /** style du ciel en blocs et lumière intérieure ; le Look du Stage se choisit à part (LOOKS_MAISON[look]) */
  look?: LookMaison;
  /** les murs montent assise par assise (13 assises, la dernière posée à 0,92) */
  murs?: number;
  /** eau du sol → glace bleu pâle qui gonfle (+ flèches) */
  gel?: number;
  /** le coin avant-droit se soulève de 0,5 (bascule sur la diagonale, fente de jour dessous ; annulé par fondations) */
  soulevement?: number;
  /** fissure en zigzag sur le pignon droit (se referme avec fondations) */
  fissure?: number;
  /** tranchée sous les murs, vue dans la face coupée */
  tranchee?: number;
  /** le béton coule de −1 à 0,2 (0 → 0,7), puis la maison se repose droite avec rebond (0,62 → 1) */
  fondations?: number;
  /** ligne pointillée bleue à y = −0,8 tracée depuis le coin (4 ; 9) */
  limiteGel?: number;
  /** tache sombre qui grimpe brique par brique jusqu'à ~1,25 m */
  humidite?: number;
  moisissure?: number;
  /** la bande noire glisse sous les briques depuis l'avant-droit */
  bande?: number;
  /** le mur sèche du haut vers le bas (efface humidité et moisissure) */
  sechage?: number;
  toit?: 'aucun' | 'plat' | 'pente';
  /** chute du toit plat (et du plafond) avec rebond ; défaut 1 */
  poseToit?: number;
  /** le toit plat se plie en deux pentes de 40° (claquement) */
  pente?: number;
  /** rangées de tuiles du bas vers le faîte, puis faîtières */
  tuiles?: number;
  flaqueToit?: number;
  pluie?: number;
  rideau?: number;
  piedMouille?: number;
  gouttiere?: number;
  ecoulement?: number;
  neige?: number;
  fonteToit?: number;
  isolant?: number;
  /** maison ouverte : le pignon droit et le bout du toit (x > 3,7) s'envolent vers le haut */
  coupe?: number;
  porte?: number;
  volets?: number;
  paillasson?: number;
  lumiereFenetres?: number;
};

export const MaisonTerrain: React.FC<PropsMaisonTerrain> = (props) => {
  const {
    f, look = 'printemps', murs = 1, gel = 0, soulevement = 0, fissure = 0, tranchee = 0, fondations = 0, limiteGel = 0, humidite = 0, moisissure = 0, bande = 0,
    sechage = 0, toit = 'aucun', poseToit = 1, pente = 0, tuiles = 0, flaqueToit = 0, pluie = 0, rideau = 0, piedMouille = 0, gouttiere = 0, ecoulement = 0,
    neige = 0, fonteToit = 0, isolant = 0, coupe = 0, porte = 0, volets = 0, paillasson = 0, lumiereFenetres = 0,
  } = props;

  // la maison : posée sur l'herbe (−0,2) et penchée tant que le béton n'est pas coulé
  const qF = seg(fondations, 0.62, 1);
  const r = ressort(qF);
  const dy = -0.2 * (1 - r);
  const pen = soulevement * (1 - r);
  // bascule autour de la diagonale (4 ; −3) → (−4 ; 3) : seul le coin avant-droit monte (0,5 au plus, exagéré)
  const qBascule = new THREE.Quaternion().setFromAxisAngle(AXE_BASCULE, Math.asin((0.5 * pen) / 4.8));

  // surfaces mouillées sous la pluie
  matHerbe().roughness = lerp(0.95, 0.42, pluie);
  matHerbe().color.setRGB(1 - 0.2 * pluie, 1 - 0.16 * pluie, 1 - 0.14 * pluie);
  matTuile().roughness = lerp(0.72, 0.28, pluie);
  matMembrane().roughness = lerp(0.8, 0.2, pluie);
  matPierre().roughness = lerp(0.85, 0.35, pluie);
  matBrique().roughness = lerp(0.88, 0.6, pluie);

  const nuit = look === 'nuitHiver';
  const lumInt = LUM_INTERIEURE[look] * Math.max(coupe, lumiereFenetres * (nuit ? 1 : 0.5));
  const etat = {
    f, murs, soulevement, fissure, fondations, humidite, moisissure, bande, sechage, toit, poseToit, pente, tuiles, neige, fonteToit, isolant, coupe, gouttiere,
    porte, volets, paillasson, lumiereFenetres, lumInt,
  };

  // poussières et éclaboussures
  const bouffees: Bouffee[] = [];
  const ajoute = (x: Bouffee) => bouffees.push(x);
  poussieresMaison(etat, ajoute);
  if (tranchee > 0 && tranchee < 0.97)
    for (let j = 0; j < 2; j++) {
      const u = tranchee * 7 + j * 0.5, c = Math.floor(u);
      ajoute({ p: [3.92, 0.02, -2.6 + 5.2 * hash2(c, j, 41)], v: u - c, n: 6, r: 0.55, c: '#6f4b2e', s: 0.07, graine: 700 + c * 3 + j, monte: 1.5 });
    }
  if (fondations > 0.03 && fondations < 0.72) {
    const u = fondations * 12, c = Math.floor(u);
    ajoute({ p: [3.95, niveauBeton(fondations), -2.6 + 5.2 * hash2(c, 1, 42)], v: u - c, n: 5, r: 0.35, c: '#a2a6aa', s: 0.06, graine: 760 + c, monte: 1.2 });
  }
  {
    const v = seg(fondations, 0.7, 1);
    if (v > 0 && v < 1) ([[-4, -3], [4, -3], [-4, 3], [4, 3], [0, 3.1]] as [number, number][]).forEach(([x, z], i) => ajoute({ p: [x, 0.2, z], v, n: 6, r: 0.6, c: '#c8c2b4', s: 0.07, graine: 800 + i }));
  }
  if (pluie > 0) impactsPluie(f, pluie, toit, neige, coupe, ajoute);
  if (rideau > 0) eclaboussuresRideau(f, rideau, ajoute);
  if (ecoulement > 0) eclaboussuresSortie(f, ecoulement, ajoute);

  const pt = pose(poseToit, 0.45);
  return (
    <group>
      <CielBlocs f={f} style={look} />
      <Terrain f={f} gel={gel} soulevement={pen} tranchee={tranchee} fondations={fondations} limiteGel={limiteGel} piedMouille={piedMouille} neige={neige} nuit={nuit} />
      <group position={[0, dy, 0]}>
        <group position={[4, 0.2, -3]} quaternion={qBascule}>
          <group position={[-4, -0.2, 3]}>
            <Batisse {...etat} />
            {toit === 'plat' && flaqueToit > 0 ? <FlaqueToit flaque={flaqueToit} coupe={coupe} dy={pt.h * 2.2} /> : null}
          </group>
        </group>
      </group>
      {pluie > 0 ? <Pluie f={f} pluie={pluie} toit={toit} neige={neige} coupe={coupe} /> : null}
      {rideau > 0 ? <Rideau f={f} rideau={rideau} /> : null}
      {ecoulement > 0 ? <Ecoulement f={f} ecoulement={ecoulement} /> : null}
      <Bouffees liste={bouffees} />
      {/* appoint côté caméra pour la maison ouverte (toujours monté) */}
      <pointLight position={[9, 2.8, 0.6]} color={nuit ? '#ffb877' : '#ffe8d0'} intensity={coupe * (nuit ? 9 : 14)} distance={16} decay={1.3} />
    </group>
  );
};

/**
 * État de la maison à la FIN de chaque plan (à reprendre comme base du plan suivant, puis animer les changements).
 * Les chapitres restent libres ; ces valeurs garantissent la continuité d'un plan à l'autre.
 */
export const ETATS_MAISON: Record<string, Partial<PropsMaisonTerrain>> = (() => {
  const s01 = { murs: 1 };
  const s02 = { ...s01, gel: 1, soulevement: 1, fissure: 1, neige: 1 };
  const s03 = { ...s01, tranchee: 1, fondations: 1, limiteGel: 1 };
  const s04 = { ...s03, limiteGel: 0, humidite: 1, moisissure: 1 };
  const s05 = { ...s04, bande: 1, sechage: 1 };
  const s06 = { ...s05, toit: 'plat' as const, pluie: 1, flaqueToit: 1, coupe: 1 };
  const s07 = { ...s05, toit: 'pente' as const, pente: 1, tuiles: 1, pluie: 1 };
  const s08 = { ...s07, rideau: 1, piedMouille: 1 };
  const s09 = { ...s07, pluie: 0.25, gouttiere: 1, ecoulement: 1 };
  const s10 = { ...s07, pluie: 0, gouttiere: 1, neige: 1, fonteToit: 1, coupe: 1, lumiereFenetres: 1 };
  const s11 = { ...s10, isolant: 1, fonteToit: 0 };
  const s12 = { ...s11, lumiereFenetres: 0 };
  const s15 = { ...s07, pluie: 0, gouttiere: 1, isolant: 1, porte: 1, volets: 1, paillasson: 1 };
  return { S01: s01, S02: s02, S03: s03, S04: s04, S05: s05, S06: s06, S07: s07, S08: s08, S09: s09, S10: s10, S11: s11, S12: s12, S13: s12, S14: s12, S15: s15 };
})();

export { REPERES_MAISON, LOOKS_MAISON, limiteGelEcran, orbite as orbiteMaison, COTES as COTES_MAISON, LUM_INTERIEURE as LUM_INTERIEURE_MAISON };
export type { LookMaison };
