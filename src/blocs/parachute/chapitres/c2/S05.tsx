import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { Joint } from '../../../kit/rig';
import { Cam, camKeys, shake, V3 } from '../../../kit/camera';
import { E } from '../../../../anim/motion';
import { Castor } from '../../../castor/Castor';
import { Humain } from '../../../persos/Humain';
import type { Etape } from '../../../persos/Humain';
import { DETALE_PATINE, Mule, reperesMule, RUE, STUPEUR } from '../../../persos/Mule';
import type { MuleProps } from '../../../persos/Mule';
import { Sentier, REPERES_SENTIER as RS } from '../../decors/Sentier';
import { Caisse, CAISSE } from '../../objets';
import { motDe, SHOTS } from '../../timing';
import { ajoute, H, W } from './commun';

// S05 — LE GAG DE LA MULE (L05 « À dos de mule ? Les castors surchauffaient, les mules paniquaient. »)
// Le sentier n'est qu'un fond flou : la caméra reste serrée, de trois quarts avant, sur la mule et sa charge.
//   0. « À dos de mule ? » : la mule avance vers nous, chargée de deux vraies caisses, le garde marche derrière ;
//   1. « Les castors surchauffaient » : coupe en gros plan sur la caisse du flanc : le castor affalé, langue pendante,
//      gouttes de sueur, s'évente de la queue ; la mule s'arrête et son nez entre dans le cadre pour renifler ;
//   2. « les mules paniquaient » : coupe en plan moyen : elle renifle, yeux exorbités, rue, détale ; le garde sursaute
//      et court derrière, son chapeau s'envole.

const S = SHOTS.S05;

// ——— la partition (images GLOBALES) ———
const LES = motDe('L05', 'Les');
const SURCHAUFFAIENT = motDe('L05', 'surchauffaient');
const LES2 = motDe('L05', 'les', 1);
const MULES = motDe('L05', 'mules');
const PANIQUAIENT = motDe('L05', 'paniquaient');
/** coupe vers le gros plan du castor */
const COUPE_CASTOR = LES - 2;
/** coupe vers le plan moyen du gag */
const COUPE_GAG = LES2 - 6;
/** la mule s'arrête pendant le gros plan, tourne la tête vers la caisse et renifle */
const ARRET_A = SURCHAUFFAIENT - 4;
const RENIFLE_A = ARRET_A + 16;
/** yeux exorbités juste avant « mules » */
const STUPEUR_A = MULES - 7;
/** la ruade : la détente tombe sur « paniquaient » */
const RUE_A = PANIQUAIENT - 7;
/** à partir de la ruade la mule va plus vite que nature (panique) : son horloge est accélérée */
const VIF = 1.3;
/** elle détale dès le sommet de la ruade, sans prendre le temps de retomber */
const DETALE_A = RUE_A + 11;

/** la mule marche déjà depuis un moment à la coupe */
const ELAN = 20;
const horlogeMule = (f: number) => (f <= RUE_A ? f - S.from + ELAN : RUE_A - S.from + ELAN + (f - RUE_A) * VIF);
const AVANT = ARRET_A - S.from + ELAN;
const ETAPES = { renifle: RENIFLE_A - ARRET_A, stupeur: STUPEUR_A - ARRET_A, rue: RUE_A - ARRET_A, detale: RUE_A - ARRET_A + (DETALE_A - RUE_A) * VIF };

const SURSAUT = STUPEUR_A + STUPEUR.sursaut;
const DETENTE = RUE_A + Math.round(RUE.detente / VIF);
const GALOP = DETALE_A + Math.round(DETALE_PATINE / VIF);

// ——— la mule et sa charge : elle marche vers l'OUEST (−X), face au soleil ; son flanc gauche est côté caméra ———
const TAILLE_MULE = 1.3;
/** échelle de la vraie caisse DANS le repère de la mule (elle est encore multipliée par la taille de la mule) */
const ECH_CAISSE = 0.69;
/** la caisse est posée en travers : sa façade (la fenêtre) regarde vers l'extérieur du flanc */
const TAILLE_CAISSE: V3 = [CAISSE.profondeur * ECH_CAISSE, CAISSE.hauteur * ECH_CAISSE, CAISSE.largeur * ECH_CAISSE];
/** (l'arrêt se fait vers x = 6,5 : entre les rochers posés au bord du sentier, aucun n'est dans le champ) */
const MULE_AT: V3 = [8.7, 0, RS.ligne.point(6.5)[2]];
const propsMule = (f: number): Pick<MuleProps, 'f' | 'action' | 'at' | 'yaw' | 'taille' | 'graine' | 'cote' | 'avant' | 'etapes' | 'tailleCaisse'> => ({
  f: horlogeMule(f),
  action: 'gag',
  at: MULE_AT,
  yaw: -90,
  taille: TAILLE_MULE,
  graine: 'bat',
  cote: 1,
  avant: AVANT,
  etapes: ETAPES,
  tailleCaisse: TAILLE_CAISSE,
});
/** la caisse du castor reste FERMÉE sur la mule (demande de l'utilisateur) : on le voit par la fenêtre */
const OUVERTURE = 0;
const TAILLE_CASTOR = 0.72;

// ——— le garde : il marche derrière, s'arrête, sursaute, puis court après la mule ———
const GARDE_AT: V3 = [MULE_AT[0] + 3.4, 0, MULE_AT[2] + 1.7];
const COURT_A = RUE_A + 4;
const COURT_DEPART = 8;
const horlogeGarde = (f: number) => f - S.from + ELAN;
const SUITE_GARDE: Etape[] = [
  { de: 0, action: 'marche' },
  { de: horlogeGarde(ARRET_A + 6), action: 'idle', fondu: 8 },
  { de: horlogeGarde(SURSAUT + 2), action: 'surpris', fondu: 3 },
  { de: horlogeGarde(COURT_A), action: 'court', fondu: 4, cles: { depart: COURT_DEPART }, allure: 1.4 },
];
const CHAPEAU = COURT_A + COURT_DEPART + 2;

export const S05_INSTANTS = { coupeCastor: COUPE_CASTOR, arret: ARRET_A, renifle: RENIFLE_A, coupeGag: COUPE_GAG, sursaut: SURSAUT, rue: RUE_A, detente: DETENTE, galop: GALOP, court: COURT_A + COURT_DEPART, chapeau: CHAPEAU };

// ——— caméras ———
/** plan 0 : de trois quarts avant, elle recule devant la mule */
function camMarche(f: number): Cam {
  const m = reperesMule(propsMule(f)).sol;
  const u = (f - S.from) / (COUPE_CASTOR - S.from);
  return { pos: ajoute(m, [-7.8 + 0.6 * u, 2.0, 4.9]), target: ajoute(m, [-1.3, 1.5, 0.4]), fov: 40, bokeh: 2.2 };
}
/** plan 1 : gros plan sur la caisse du flanc, presque de face, légèrement du côté de la tête de la mule */
function camCastor(f: number): Cam {
  const c = reperesMule(propsMule(f)).centreCaisseGauche;
  const u = E.out((f - COUPE_CASTOR) / (COUPE_GAG - COUPE_CASTOR));
  const d = 1 - 0.1 * u;
  return { pos: ajoute(c, [-1.3 * d, 0.4 * d, 3.5 * d]), target: ajoute(c, [-0.16, -0.14, 0]), fov: 38, bokeh: 3 };
}
/** plan 2 : plan moyen de trois quarts avant ; la mule file vers la gauche du cadre, le garde arrive derrière */
const ARRET_SOL: V3 = reperesMule(propsMule(COUPE_GAG)).sol;
const C_GAG: Cam = { pos: ajoute(ARRET_SOL, [-8.4, 2.1, 5.0]), target: ajoute(ARRET_SOL, [-0.5, 1.6, 0.4]), fov: 40, bokeh: 1.8 };
const C_GAG2: Cam = { pos: ajoute(ARRET_SOL, [-8.0, 2.0, 4.8]), target: ajoute(ARRET_SOL, [-0.5, 1.65, 0.4]), fov: 40, bokeh: 1.8 };
/** quand la mule est sortie du cadre : la caméra se recale sur le garde qui arrive en courant */
const C_FUITE: Cam = { pos: ajoute(ARRET_SOL, [-7.6, 1.9, 4.6]), target: ajoute(ARRET_SOL, [0.6, 1.4, 0.9]), fov: 40, bokeh: 1.8 };
function camGag(f: number): Cam {
  const c = camKeys(f, [[COUPE_GAG, C_GAG], [RUE_A, C_GAG2, E.linear], [GALOP + 8, C_FUITE, E.inOut], [S.to + 30, C_FUITE]]);
  return shake(shake(c, f, SURSAUT, 0.05, 11, 10), f, DETENTE, 0.1, 10, 9);
}
export function camS05(f: number): Cam {
  return f < COUPE_CASTOR ? camMarche(f) : f < COUPE_GAG ? camCastor(f) : camGag(f);
}

/** la vraie caisse posée en travers sur le bât (origine = centre du dessous) */
const CaisseBat: React.FC<{ ouverture?: number | [number, number]; children?: React.ReactNode }> = ({ ouverture = 0, children }) => (
  <Joint rot={[0, 90, 0]}>
    <Caisse echelle={ECH_CAISSE} ouverture={ouverture} sangles={ouverture === 0}>
      {children}
    </Caisse>
  </Joint>
);

export const PlanS05: React.FC<{ f: number; camEssai?: Cam }> = ({ f, camEssai }) => {
  const cam = camEssai ?? camS05(f);
  const l = f - S.from;
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={RS.look} frame={f} {...RS.ombres} shadowSize={f >= COUPE_CASTOR && f < COUPE_GAG ? 8 : 16} shadowCenter={[cam.target[0], 1, cam.target[2]]}>
        <Sentier />
        <Mule
          {...propsMule(f)}
          sangles={false}
          caisseGauche={
            <CaisseBat ouverture={OUVERTURE}>
              <Castor f={l + 30} action="surchauffe" at={[0, 0, 0.12]} taille={TAILLE_CASTOR} bord={[0.5, 0.55]} graine="cuit" />
            </CaisseBat>
          }
          caisseDroite={<CaisseBat />}
        />
        <Humain f={horlogeGarde(f)} sequence={SUITE_GARDE} tenue="garde" graine="elmo" at={GARDE_AT} yaw={-90} chapeauEnvol={horlogeGarde(CHAPEAU)} chapeauDerive={[-0.6, 0, -0.3]} />
      </Stage>
    </AbsoluteFill>
  );
};
