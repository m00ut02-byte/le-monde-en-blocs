import React from 'react';
import type { V3 } from '../../kit/camera';
import { Humain, repereHumain } from '../../persos/Humain';
import { REPERES_INTERIEUR, FENETRE_CUISINE } from './interieur/cotes';
import { clamp01 } from './interieur/cubes';
import { AirNeuf, Brume, Chaleur, Feu, Fuite, Vapeur } from './interieur/effets';
import { BueeVitre } from './interieur/fenetre';
import { Lumieres, Mobilier, Silhouette } from './interieur/mobilier';
import { Vmc } from './interieur/vmc';

// Brique « intérieur » de la vidéo 14 : le mobilier des deux pièces vu par la maison ouverte (`MaisonTerrain coupe={1}`),
// le poêle et son feu, la fuite et le seau, la chaleur, la vapeur, la VMC, l'air neuf ; le gros plan de la fenêtre.
// Cotes et repères : interieur/cotes.ts (aux cotes du CONTRAT, sans dépendre de la brique maison).

export { REPERES_INTERIEUR } from './interieur/cotes';
export { FenetreCuisine } from './interieur/fenetre';
export type { PropsFenetreCuisine } from './interieur/fenetre';
export { Seau, impactFuite, COULEURS as COULEURS_INTERIEUR } from './interieur/effets';
export type { PropsSeau } from './interieur/effets';

export type NomLookInterieur = 'printemps' | 'hiver' | 'pluie' | 'nuitHiver' | 'interieur';

export type PropsInterieurMaison = {
  /** image courante (horloge des flammes, gouttes, volutes, ventilateur) */
  f: number;
  /** nom du look de la maison : 'nuitHiver' pousse les lampes, 'interieur' et 'pluie' ajoutent le jour gris des fenêtres */
  look?: NomLookInterieur | string;
  /** 0 → 1 : le feu s'allume (flammes, braises, lueur orange qui vit sur le sol et la pièce) */
  poele?: number;
  /** 0 → 1 : gouttes du plafond du salon (une toutes les 22 images), tache au plafond, seau qui se remplit, ploc et ronds */
  fuite?: number;
  /** image (même horloge que `f`) où une goutte tombe sur la tête de Mondo placé en `REPERES_INTERIEUR.mondo.s06` */
  goutteTete?: number;
  /** 0 → 1 : densité des cubes de chaleur orange qui montent du poêle */
  chaleur?: number;
  /** 0 : la chaleur traverse plafond, grenier et toit ; 1 : elle rebondit sous le plafond et reste en bas (nappe orange) */
  isolant?: number;
  /** 0 → 1 : douche (silhouette derrière le rideau), casserole et souffle de l'habitant fument ; la vapeur s'accumule sous le plafond ; la vitre de la cuisine s'embue */
  vapeur?: number;
  /** 0 → 1 : la VMC aspire la vapeur par les bouches, la rejette par le toit ; l'air neuf bleu clair entre au-dessus de la fenêtre ; la vitre se désembue */
  aspiration?: number;
  /** 0 → 1 : bouches, conduits, caisson, rejet et grille d'entrée d'air se posent ; le ventilateur tourne */
  vmc?: number;
  /** état du toit (comme `MaisonTerrain`) : le tuyau du poêle s'arrête juste au-dessus ; 'pente' (défaut) : 4,95 ; 'plat' ou 'aucun' : 3,62 */
  toit?: 'aucun' | 'plat' | 'pente';
};

const HABITANT = { tenue: 'chercheur' as const, action: 'assisRoulis' as const, graine: 'habitant14' };
const PERIODE_SOUFFLE = 46;

export const InterieurMaison: React.FC<PropsInterieurMaison> = ({ f, look = 'interieur', poele = 0, fuite = 0, goutteTete, chaleur = 0, isolant = 0, vapeur = 0, aspiration = 0, vmc = 0, toit = 'pente' }) => {
  const v = clamp01(vapeur);
  const a = clamp01(aspiration);
  const hab = REPERES_INTERIEUR.habitant;
  const q = { f, action: HABITANT.action, at: hab.at, yaw: hab.yaw, posture: 'assis' as const, roulis: 0, graine: HABITANT.graine };
  const bouche = v > 0.001 ? repereHumain('bouche', q) : null;
  const souffle = bouche ? { bouche, yaw: hab.yaw } : null;
  const s06 = REPERES_INTERIEUR.mondo.s06;
  const tete: V3 = [s06[0], s06[1] + 0.45, s06[2]];
  const souffleOuvert = f % PERIODE_SOUFFLE < 12;
  return (
    <group>
      <Mobilier tuyauHaut={toit === 'pente' ? REPERES_INTERIEUR.poele.tuyauHaut : REPERES_INTERIEUR.poele.tuyauHautPlat} />
      <Lumieres f={f} nuit={look === 'nuitHiver'} jour={look === 'interieur' || look === 'pluie'} />
      <Feu f={f} poele={poele} />
      <Fuite f={f} fuite={fuite} goutteTete={goutteTete} tete={tete} />
      <Chaleur f={f} chaleur={chaleur} isolant={isolant} />
      {v > 0.001 ? (
        <>
          <Silhouette f={f} />
          <Humain
            f={f}
            tenue={HABITANT.tenue}
            action={HABITANT.action}
            posture="assis"
            roulis={0}
            effets={false}
            at={hab.at}
            yaw={hab.yaw}
            graine={HABITANT.graine}
            expr="content"
            bouche={souffleOuvert ? 'O' : undefined}
          />
        </>
      ) : null}
      <Vapeur f={f} vapeur={v} aspiration={a} souffle={souffle} />
      <Brume quantite={v * (1 - a)} />
      <BueeVitre
        f={f}
        buee={v * 0.95}
        gouttes={Math.max(0, v - 0.4) * 1.4}
        desembue={a}
        lum={0.9}
        at={[(FENETRE_CUISINE.x0 + FENETRE_CUISINE.x1) / 2, (FENETRE_CUISINE.y0 + FENETRE_CUISINE.y1) / 2, FENETRE_CUISINE.zInt - 0.012]}
        taille={[FENETRE_CUISINE.x1 - FENETRE_CUISINE.x0, FENETRE_CUISINE.y1 - FENETRE_CUISINE.y0]}
      />
      <Vmc f={f} vmc={vmc} aspiration={a} />
      <AirNeuf f={f} force={a * Math.min(1, vmc * 1.2)} />
    </group>
  );
};
