import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, bump, kf, wobble } from '../../../../anim/motion';
import { Castor } from '../../../castor/Castor';
import { Cam, V3, camKeys, project, shake } from '../../../kit/camera';
import { Joint, squash } from '../../../kit/rig';
import { Stage } from '../../../kit/Stage';
import { Poussiere } from '../../../pyramide/objets';
import { LOOK_TABLE, REPERES_TABLE as RT, TableStudio } from '../../decors/TableStudio';
import { CX_UTILE, ETIQUETTE_IMPACT, EtiquetteSurtitre, FLECHE_TOUCHE, Fleches, TEXTES } from '../../habillage/index';
import { CAISSE, CaisseParachute, REPERES_CAISSE, etatDescente, instantsDescente, poseSuspendue } from '../../objets';
import type { OptionsDescente } from '../../objets';
import { H, SHOTS, W, motDe } from '../../timing';
import { lisse } from './commun';
import type { EssaiC3 } from './commun';

// S07 — LE PLAN TECHNIQUE (L07 « Un garde invente une caisse qui s'ouvre toute seule au sol. »)
// Look studio, la table d'atelier : la caisse fermée, sanglée, descend sous son parachute en se balançant (un castor
// regarde par la fenêtre, pas rassuré) ; l'étiquette « S'OUVRE À / L'ATTERRISSAGE » tombe sur « s'ouvre », deux flèches
// désignent les charnières sur « toute seule » ; elle touche le plateau sur « au », les sangles se détendent et les deux
// moitiés tombent comme une valise : le CLAC (première apparition du leitmotiv) claque sur « sol », dans le silence
// que la musique lui laisse. La caméra, qui s'était resserrée pendant la descente, recule d'un coup pour cadrer la
// caisse ouverte ; le castor sursaute, regarde à gauche, à droite. Tout est calé sur les mots de L07.

const S = SHOTS.S07;
const m = (fragment: string) => motDe('L07', fragment);

// ——— la toile : raccourcie et un peu plus petite que le parachute de plein ciel, pour entrer dans le plan du début ———
const HAUTEUR_TOILE = 3.7;
const DIAMETRE = 4.8;

// ——— la descente (images GLOBALES) ———
/** elle touche le plateau 3 images avant « sol » : le clac tombe pile sur le mot */
const CONTACT = m('sol') - 3;
const DESCENTE: OptionsDescente = {
  // elle est déjà en l'air à la coupe (largage fictif 10 images avant le plan)
  depart: [-1.0, 3.3, 0.1],
  arrivee: RT.contact,
  debut: S.from - 10,
  contact: CONTACT,
  amplitude: 7.5,
  periode: 50,
  retard: 5,
  delaiOuverture: 3,
  delaiAffaissement: 4,
  // la toile hésite longtemps : à la coupe elle penche à peine (elle ne se pose jamais sur la table dans ce plan)
  dureeAffaissement: 90,
  graine: 7,
};
const INS = instantsDescente(DESCENTE);
const T_ETIQUETTE = m("s'ouvre") - ETIQUETTE_IMPACT;
const T_FLECHES = m('toute') + 1;
/** le castor sursaute au clac, puis regarde le flanc tombé à gauche, puis celui de droite */
const T_SURSAUT = INS.clac + 1;

/** Instants exportés pour les repères sonores (CUES_C3). */
export const T07 = {
  contact: INS.contact,
  clac: INS.clac,
  aPlat: INS.aPlat,
  etiquette: T_ETIQUETTE + ETIQUETTE_IMPACT,
  fleches: [T_FLECHES + FLECHE_TOUCHE, T_FLECHES + 4 + FLECHE_TOUCHE],
  sursaut: T_SURSAUT,
};

// ——— la caméra : large au début (on voit la toile), elle se resserre sur la caisse, recule d'un coup au clac ———
const LARGE: Cam = { pos: [0.7, 5.0, 17.4], target: [-0.35, 2.75, 0], fov: 31 };
const SERRE: Cam = { pos: [0.45, 3.15, 11.4], target: [0, 0.52, 0], fov: 28, bokeh: 1.0 };
const OUVERTE: Cam = { pos: [0.5, 3.9, 14.6], target: [0, 0.66, 0], fov: 30, bokeh: 0.8 };
const FIN: Cam = { pos: [0.42, 3.75, 13.9], target: [0, 0.62, 0], fov: 30, bokeh: 0.8 };
export function camS07(f: number): Cam {
  const base = camKeys(f, [
    [S.from, LARGE],
    [CONTACT - 4, SERRE, E.inOut],
    [INS.clac, SERRE, E.linear],
    [INS.clac + 8, OUVERTE, E.out],
    [S.to, FIN, E.linear],
  ]);
  return shake(shake(base, f, CONTACT, 0.05, 9, 8), f, INS.aPlat, 0.04, 10, 9);
}

/** Point du repère de la caisse → monde, pour une caisse suspendue (dessous en `base`, tournée de `rot` degrés YXZ). */
function pointSuspendu(local: V3, base: V3, rot: V3): V3 {
  const [rx, , rz] = rot.map((d) => (d * Math.PI) / 180);
  // rotations YXZ sans lacet : d'abord le roulis (Z), puis le tangage (X)
  const x1 = local[0] * Math.cos(rz) - local[1] * Math.sin(rz);
  const y1 = local[0] * Math.sin(rz) + local[1] * Math.cos(rz);
  const y2 = y1 * Math.cos(rx) - local[2] * Math.sin(rx);
  const z2 = y1 * Math.sin(rx) + local[2] * Math.cos(rx);
  return [base[0] + x1, base[1] + y2, base[2] + z2];
}

const COPEAUX = ['#e6cf9c', '#d9bd86', '#f0dfb6', '#c9a66c'];

export const PlanS07: React.FC<{ f: number; essai?: EssaiC3 }> = ({ f, essai }) => {
  const cam = essai?.cam ?? camS07(f);
  const etat = etatDescente(f, DESCENTE);
  const pose = poseSuspendue({ ...etat.props, hauteurToile: HAUTEUR_TOILE, diametre: DIAMETRE });
  const ouvert = f >= T_SURSAUT;
  // le castor : cramponné au bord pendant la descente ; au clac il sursaute (bond écrasé puis étiré), puis regarde autour de lui
  const tS = f - T_SURSAUT;
  const bond = ouvert ? 0.26 * bump(f, T_SURSAUT, T_SURSAUT + 9) + Math.abs(wobble(f, T_SURSAUT + 9, 0.04, 3.2, 7)) : 0;
  const etire = ouvert ? 1 + 0.16 * bump(f, T_SURSAUT, T_SURSAUT + 6) - 0.14 * bump(f, T_SURSAUT + 8, T_SURSAUT + 13) : 1 - 0.1 * bump(f, CONTACT, CONTACT + 5);
  const regard: [number, number] | undefined = !ouvert
    ? [0.25 * Math.sin(f / 9), -0.5 + 0.2 * lisse(CONTACT - 30, CONTACT - 6, f)]
    : tS < 5
      ? [0, 0.4]
      : [kf(tS, [[5, 0], [8, -1, E.out], [14, -1], [17, 1, E.inOut], [24, 1], [27, 0, E.inOut]]), -0.15];
  // les flèches suivent les charnières de la caisse qui se balance
  const charnieres = ([-1, 1] as const).map((sx) => project(cam, pointSuspendu([sx * (CAISSE.largeur / 2 + 0.02), REPERES_CAISSE.plancher[1] + 0.02, CAISSE.profondeur / 2], pose.base, pose.rotation), W, H));
  return (
    <AbsoluteFill style={{ background: '#080a15' }}>
      <Stage width={W} height={H} cam={cam} look={LOOK_TABLE} {...RT.ombres} frame={f}>
        <TableStudio f={f} />
        <CaisseParachute {...etat.props} f={f} hauteurToile={HAUTEUR_TOILE} diametre={DIAMETRE} epaisseurSuspentes={0.04}>
          <Joint at={[0, bond, 0]} scale={squash(etire)}>
            {ouvert ? (
              <Castor f={tS} action="idle" at={[0, 0, -0.08]} graine="essai" regard={regard} signe="!" signeA={0} />
            ) : (
              <Castor f={f - S.from} action="caisseVent" at={[0, 0, 0]} graine="essai" vent={0.4} bord={[CAISSE.seuil - CAISSE.plancher, CAISSE.profondeur / 2 - 0.06]} regard={regard} />
            )}
          </Joint>
        </CaisseParachute>
        {/* le choc sur le plateau, puis les deux flancs qui claquent à plat : copeaux et poussière de bois */}
        <Poussiere f={f} origine={[0, 0.04, 0]} depart={CONTACT} anneau={0.66} quantite={46} couleur={COPEAUX} taille={1.7} force={1.25} vie={20} sol={0} graine={71} />
        {([-1, 1] as const).map((sx) => (
          <Poussiere key={sx} f={f} origine={[sx * 1.75, 0.04, 0.1]} depart={INS.aPlat + (sx > 0 ? 2 : 0)} quantite={30} direction={[sx, 0.45, 0.2]} ouverture={48} etendue={[0.1, 0.02, 0.5]} couleur={COPEAUX} taille={1.8} force={1.5} vie={18} pesanteur={3} sol={0} graine={72 + sx} />
        ))}
        {/* une lampe d'appoint devant la caisse : le castor se lit dans l'ombre de la fenêtre */}
        <pointLight position={[0.8, pose.base[1] + 1.4, 3.2]} color="#ffe9cc" intensity={7} distance={7} decay={1.8} />
      </Stage>
      <EtiquetteSurtitre f={f} x={CX_UTILE} y={398} debut={T_ETIQUETTE} lignes={TEXTES.S07.lignes} poussiere={false} />
      <Fleches
        f={f}
        debut={T_FLECHES}
        fin={CONTACT - 5}
        fleches={charnieres.map((c, i) => {
          const sx = i ? 1 : -1;
          return { de: { x: c.x + sx * 165, y: c.y + 185 }, vers: { x: c.x + sx * 6, y: c.y + 4 } };
        })}
      />
    </AbsoluteFill>
  );
};
