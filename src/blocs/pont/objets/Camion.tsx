import React from 'react';
import * as THREE from 'three';
import type { V3 } from '../../kit/camera';
import { hash2 } from '../../kit/noise';
import { BlocC, BlocT, G, Panache, mat, memo, texPlaque, ton, versMonde } from './outils';
import { BlocGranit } from './BlocGranit';

// Camion américain à plateau des années 1960 (8 × 2,4 × 2,6) : long capot, ailes rondes, calandre chromée,
// cabine à toit clair, pot d'échappement vertical, plateau de planches, et UN gros bloc de granit numéroté
// (2 × 1 × 1) sanglé dessus. Roues qui tournent, cahots, suspension, poussière. Pensé pour rouler en FILE.
// Origine : au sol, sous le milieu du camion. L'avant regarde +X à lacet 0.

/** Couleurs de cabine pour une file (sarcelle, moutarde, rouge brique, bleu). */
export const COULEURS_CAMION = ['#2e8f88', '#d9a233', '#c4472f', '#3f6fb0'];
const CHROME = '#cfd3d6', NOIR = '#24262a', PNEU = '#2b2c30', CHASSIS = '#3a3c41', VITRE = '#3b5566', BOIS = '#9a7650', CREME = '#ece3c8';

export const CAMION = { longueur: 8, largeur: 2.4, hauteur: 2.6, plateau: 1.25, rayonRoue: 0.52 };
/** Repères dans le repère du camion (à convertir avec `pointCamion`). */
export const REPERES_CAMION = {
  /** centre de la base du bloc, sur le plateau */
  bloc: [-1.7, 1.25, 0] as V3,
  /** face du bloc tournée vers +Z : centre du numéro */
  numero: [-1.7, 1.75, 0.5] as V3,
  cabine: [1.65, 1.9, 0] as V3,
  pot: [0.82, 2.95, 0.95] as V3,
  /** points de contact des roues arrière (départ de la poussière) */
  roueArriere: [-2.6, 0, 1.0] as V3,
};

const geoRoue = memo(() => {
  const g = new THREE.CylinderGeometry(1, 1, 1, 10);
  g.rotateX(Math.PI / 2);
  return g;
});

const Roue: React.FC<{ at: V3; angle: number; double?: boolean; jante: string }> = ({ at, angle, double, jante }) => {
  const r = CAMION.rayonRoue, ep = double ? 0.62 : 0.34;
  return (
    <group position={at} rotation={[0, 0, angle]}>
      <mesh geometry={geoRoue()} material={mat(PNEU, { rugosite: 0.95 })} scale={[r, r, ep]} castShadow receiveShadow />
      <mesh geometry={geoRoue()} material={mat(jante, { rugosite: 0.6 })} scale={[r * 0.56, r * 0.56, ep + 0.04]} />
      {/* barre et boulon décentré : on VOIT la roue tourner */}
      <BlocC at={[0, 0, 0]} size={[r * 0.95, 0.09, ep + 0.07]} c={CHROME} metal={0.5} ombre={false} />
      <BlocC at={[r * 0.3, r * 0.3, 0]} size={[0.09, 0.09, ep + 0.08]} c={NOIR} ombre={false} />
      {/* crampons du pneu */}
      {[0, 1, 2, 3, 4].map((k) => (
        <G key={k} rot={[0, 0, k * 72]}>
          <BlocC at={[r * 0.98, 0, 0]} size={[0.08, 0.2, ep + 0.02]} c={ton(PNEU, 0.75)} ombre={false} />
        </G>
      ))}
    </group>
  );
};

/** Cahots à l'image f : hauteur (unités), tangage et roulis (degrés) du châssis ; `choc` 0…1 au passage d'une bosse. */
export function cahotsCamion(f: number, force = 1, graine = 0): { y: number; tangage: number; roulis: number; choc: number } {
  const g = graine * 2.3;
  // une bosse toutes les 19 à 27 images, propre à chaque camion
  const periode = 19 + Math.floor(hash2(graine, 3, 990) * 9);
  const t = (((f + graine * 7) % periode) + periode) % periode;
  const choc = Math.exp(-t / 3.2);
  const bosse = choc * Math.sin(t * 1.25);
  return {
    y: force * (0.018 * Math.sin(f * 0.9 + g) + 0.012 * Math.sin(f * 1.7 + g * 2) + 0.07 * bosse),
    tangage: force * (0.5 * Math.sin(f * 0.6 + g) + 2.1 * Math.exp(-t / 4) * Math.sin(t * 0.95)),
    roulis: force * (0.7 * Math.sin(f * 0.45 + g * 3) + 0.5 * Math.sin(f * 1.3 + g)),
    choc: t < 2 ? 1 : choc,
  };
}

export type PropsCamion = {
  /** point au sol sous le milieu du camion */
  position?: V3;
  /** 0 = l'avant vers +X ; 90 = vers −Z */
  lacet?: number;
  /** image courante : cahots, fumée du pot, poussière */
  f?: number;
  /** distance parcourue (unités) : fait tourner les roues. Défaut : `f × vitesse` */
  avance?: number;
  /** vitesse en unités par image (défaut 0,2 ; 0 = à l'arrêt : ni poussière ni cahots de route) */
  vitesse?: number;
  /** numéro peint sur le bloc (absent : bloc nu ; `bloc={false}` : plateau vide) */
  n?: number | string;
  bloc?: boolean;
  /** couleur de la cabine (voir COULEURS_CAMION) */
  couleur?: string;
  /** force des cahots (1) */
  cahots?: number;
  /** quantité de poussière (1 ; 0 = aucune) */
  poussiere?: number;
  couleurPoussiere?: string[];
  /** désynchronise deux camions (cahots, poussière) */
  graine?: number;
  echelle?: number;
};

export const Camion: React.FC<PropsCamion> = ({
  position = [0, 0, 0], lacet = 0, f = 0, avance, vitesse = 0.2, n, bloc = true, couleur = COULEURS_CAMION[0], cahots = 1, poussiere = 1,
  couleurPoussiere = ['#d9b585', '#cba571', '#e3c69b'], graine = 0, echelle = 1,
}) => {
  const roule = vitesse !== 0 ? 1 : 0;
  const c = cahotsCamion(f, cahots * (roule ? 1 : 0.15), graine);
  const cRetard = cahotsCamion(f - 2, cahots * (roule ? 1 : 0.15), graine);
  const dist = avance ?? f * vitesse;
  const R = CAMION.rayonRoue, angle = -dist / R;
  const tole = (cle: string, w: number, h: number) => texPlaque(`camion:${cle}:${couleur}`, w, h, couleur, { bruit: 0.04, bord: ton(couleur, 0.82) });
  const planches = texPlaque('plateau', 40, 20, BOIS, { bruit: 0.08, pasY: 4, joint: ton(BOIS, 0.72) });
  const ralenti = 0.012 * Math.sin(f * 2.6 + graine); // le moteur fait trembler la cabine
  const blocSaute = Math.max(0, -cRetard.y * 0.6) + 0.03 * cRetard.choc * Math.abs(Math.sin(f * 0.9));
  return (
    <G at={position} rot={[0, lacet, 0]} scale={echelle}>
      {/* roues : elles restent au sol, seules elles ne cahotent pas */}
      {[-1, 1].map((s) => (
        <React.Fragment key={s}>
          <Roue at={[2.75, R, s * 0.98]} angle={angle + s} jante={CREME} />
          <Roue at={[-2.0, R, s * 0.9]} angle={angle + 1.1 + s} double jante={CREME} />
          <Roue at={[-3.15, R, s * 0.9]} angle={angle + 2.3 + s} double jante={CREME} />
        </React.Fragment>
      ))}
      {/* châssis + caisse sur leurs ressorts */}
      <G at={[0, c.y, 0]} rot={[c.roulis, 0, c.tangage]}>
        <BlocC at={[-0.3, 0.72, 0]} size={[7.0, 0.22, 1.0]} c={CHASSIS} />
        <BlocC at={[-2.58, 0.6, 0]} size={[1.9, 0.2, 1.3]} c={NOIR} />
        {/* réservoir et marchepied */}
        <BlocC at={[0.3, 0.62, 1.0]} size={[1.1, 0.42, 0.4]} c={CHROME} metal={0.5} rugosite={0.5} />
        <BlocC at={[0.3, 0.62, -1.0]} size={[1.1, 0.42, 0.4]} c={CHROME} metal={0.5} rugosite={0.5} />
        {[-1, 1].map((s) => (
          <BlocC key={s} at={[1.6, 0.62, s * 1.12]} size={[1.0, 0.1, 0.24]} c={NOIR} />
        ))}

        {/* plateau de planches, ridelle avant, garde-boue arrière */}
        <BlocT at={[-1.55, 1.15, 0]} size={[4.9, 0.2, 2.4]} t={planches} />
        <BlocC at={[-1.55, 1.02, 0]} size={[4.96, 0.1, 2.44]} c={ton(couleur, 0.8)} />
        <BlocC at={[0.82, 1.75, 0]} size={[0.14, 1.1, 2.3]} c={ton(couleur, 0.9)} />
        <BlocC at={[0.82, 2.33, 0]} size={[0.18, 0.1, 2.36]} c={CHROME} metal={0.4} />
        {[-1, 1].map((s) => (
          <React.Fragment key={s}>
            <BlocC at={[-2.58, 1.0, s * 1.02]} size={[2.3, 0.08, 0.5]} c={NOIR} />
            <BlocC at={[-3.96, 0.86, s * 0.95]} size={[0.06, 0.2, 0.26]} c="#c3291f" lueur={0.4} />
          </React.Fragment>
        ))}
        <BlocC at={[-3.98, 0.92, 0]} size={[0.08, 0.16, 2.3]} c={CHASSIS} />

        {/* cabine (elle tremble au ralenti et pique du nez avec un temps de retard) */}
        <G at={[1.65, 0.85 + ralenti, 0]} rot={[0, 0, (cRetard.tangage - c.tangage) * 0.6]}>
          <BlocT at={[0, 0.5, 0]} size={[1.4, 1.0, 2.2]} t={tole('porte', 12, 8)} />
          <BlocC at={[0, 1.28, 0]} size={[1.3, 0.62, 2.1]} c={VITRE} rugosite={0.25} />
          {/* montants et toit crème, visière */}
          {[-1, 1].map((s) => (
            <React.Fragment key={s}>
              <BlocC at={[0.62, 1.28, s * 1.02]} size={[0.1, 0.64, 0.1]} c={couleur} />
              <BlocC at={[-0.62, 1.28, s * 1.02]} size={[0.14, 0.64, 0.1]} c={couleur} />
              <BlocC at={[0, 0.62, s * 1.11]} size={[0.5, 0.09, 0.04]} c={CHROME} metal={0.5} ombre={false} />
              {/* rétroviseur */}
              <BlocC at={[0.72, 1.2, s * 1.3]} size={[0.06, 0.34, 0.2]} c={CHROME} metal={0.5} />
            </React.Fragment>
          ))}
          <BlocC at={[0.66, 1.28, 0]} size={[0.06, 0.64, 0.08]} c={couleur} />
          <BlocC at={[0, 1.66, 0]} size={[1.5, 0.16, 2.26]} c={CREME} />
          <BlocC at={[0, 1.77, 0]} size={[1.2, 0.08, 1.9]} c={CREME} />
          <BlocC at={[0.84, 1.56, 0]} size={[0.26, 0.06, 2.1]} c={ton(couleur, 0.85)} />
          {/* capot long, plus étroit, nez arrondi par un gradin */}
          <BlocT at={[1.45, 0.42, 0]} size={[1.5, 0.84, 1.5]} t={tole('capot', 12, 7)} />
          <BlocC at={[1.4, 0.87, 0]} size={[1.36, 0.1, 1.2]} c={ton(couleur, 1.08)} />
          <BlocC at={[1.45, 0.9, 0]} size={[1.3, 0.06, 0.1]} c={CHROME} metal={0.5} />
          {/* calandre chromée à barres, pare-chocs, phares ronds (carrés !) dans les ailes */}
          <BlocC at={[2.22, 0.42, 0]} size={[0.06, 0.74, 1.16]} c={CHROME} metal={0.55} rugosite={0.4} />
          {[0.2, 0.36, 0.52, 0.68].map((y) => (
            <BlocC key={y} at={[2.26, y, 0]} size={[0.03, 0.06, 1.04]} c={NOIR} ombre={false} />
          ))}
          <BlocC at={[2.34, -0.08, 0]} size={[0.2, 0.22, 2.36]} c={CHROME} metal={0.55} rugosite={0.4} />
          {[-1, 1].map((s) => (
            <React.Fragment key={s}>
              {/* aile : deux gradins au-dessus de la roue avant */}
              <BlocC at={[1.1, 0.34, s * 0.98]} size={[1.9, 0.14, 0.46]} c={ton(couleur, 0.92)} />
              <BlocC at={[1.1, 0.46, s * 0.98]} size={[1.3, 0.12, 0.46]} c={couleur} />
              <BlocC at={[2.02, 0.16, s * 0.98]} size={[0.14, 0.4, 0.46]} c={ton(couleur, 0.92)} />
              <BlocC at={[2.12, 0.5, s * 0.92]} size={[0.1, 0.3, 0.3]} c="#fff3c4" lueur={0.7} />
              <BlocC at={[2.1, 0.5, s * 0.92]} size={[0.08, 0.38, 0.38]} c={CHROME} metal={0.5} />
            </React.Fragment>
          ))}
        </G>

        {/* pot d'échappement vertical, derrière la cabine */}
        <BlocC at={[0.82, 1.9, 0.95]} size={[0.14, 2.0, 0.14]} c={CHROME} metal={0.55} rugosite={0.4} />
        <BlocC at={[0.82, 2.2, 0.95]} size={[0.2, 0.6, 0.2]} c={NOIR} />

        {/* le bloc numéroté et ses deux sangles ; il tressaute un temps après le châssis */}
        {bloc ? (
          <G at={[REPERES_CAMION.bloc[0], REPERES_CAMION.bloc[1] + blocSaute, 0]} rot={[0, 0, (cRetard.tangage - c.tangage) * 0.35]}>
            <BlocGranit n={n} graine={graine} ecrase={1 - 0.05 * cRetard.choc * (roule ? 1 : 0)} />
            {[-0.72, 0.72].map((x) => (
              <React.Fragment key={x}>
                <BlocC at={[x, 0.52, 0]} size={[0.1, 1.07, 1.06]} c="#c9862c" />
                <BlocC at={[x, 0.2, 0.55]} size={[0.16, 0.14, 0.05]} c={CHROME} metal={0.5} ombre={false} />
              </React.Fragment>
            ))}
            {/* cales de bois */}
            <BlocC at={[-1.12, 0.09, 0]} size={[0.16, 0.18, 0.9]} c={ton(BOIS, 0.8)} />
            <BlocC at={[1.12, 0.09, 0]} size={[0.16, 0.18, 0.9]} c={ton(BOIS, 0.8)} />
          </G>
        ) : null}
        <Panache f={f} origine={REPERES_CAMION.pot} n={5} vie={22} vitesse={[-1.6 * roule - 0.2, 1.3, 0]} disperse={0.3} taille={[0.1, 0.34]} couleurs={['#4a4c50', '#6a6c70', '#8a8b8e']} graine={graine + 1} opacite={0.85} />
      </G>

      {/* poussière : elle reste derrière (repère de la route, pas du châssis) */}
      {roule && poussiere > 0
        ? [-1, 1].map((s) => (
            <React.Fragment key={s}>
              <Panache f={f} origine={[-3.5, 0.12, s * 0.9]} n={11} vie={38} vitesse={[-4.6 * Math.sign(vitesse), 0.9, s * 0.35]} disperse={[1.2, 0.5, 0.5]} frein={1.6} taille={[0.14, 0.46]} couleurs={couleurPoussiere} graine={graine * 3 + 5 + s} debit={poussiere} opacite={0.72} />
              <Panache f={f} origine={[2.4, 0.1, s * 0.98]} n={4} vie={20} vitesse={[-3.2 * Math.sign(vitesse), 0.5, s * 0.5]} disperse={[0.8, 0.3, 0.3]} frein={2} taille={[0.08, 0.22]} couleurs={couleurPoussiere} graine={graine * 3 + 8 + s} debit={poussiere} opacite={0.72} />
            </React.Fragment>
          ))
        : null}
    </G>
  );
};

/** Point du repère du camion → point du monde (sans les cahots). */
export const pointCamion = (local: V3, position: V3 = [0, 0, 0], lacet = 0, echelle = 1): V3 => versMonde(local, position, lacet, echelle);

export type OptionsFile = {
  /** position du camion de TÊTE à l'image `debut` */
  depart: V3;
  /** cap de la file (degrés ; 0 = vers +X, 90 = vers −Z) */
  lacet?: number;
  /** nombre de camions (défaut 3) */
  nombre?: number;
  /** distance entre deux camions, de milieu à milieu (défaut 11) */
  ecart?: number;
  /** unités par image (défaut 0,2) */
  vitesse?: number;
  debut?: number;
  /** numéro du bloc du camion de tête (défaut 1), puis +1 par camion */
  premierNumero?: number;
  echelle?: number;
};
/**
 * File de camions : renvoie les props de chaque camion à l'image f (le premier est celui de tête).
 * `fileCamions(f, o).map((p, i) => <Camion key={i} {...p} />)`.
 */
export function fileCamions(f: number, o: OptionsFile): Required<Pick<PropsCamion, 'position' | 'lacet' | 'f' | 'avance' | 'vitesse' | 'n' | 'couleur' | 'graine' | 'echelle'>>[] {
  const lacet = o.lacet ?? 0, v = o.vitesse ?? 0.2, ecart = o.ecart ?? 11, e = o.echelle ?? 1;
  const dir = versMonde([1, 0, 0], [0, 0, 0], lacet);
  return Array.from({ length: o.nombre ?? 3 }, (_, i) => {
    const d = v * (f - (o.debut ?? 0)) - i * ecart * e;
    return {
      position: [o.depart[0] + dir[0] * d, o.depart[1], o.depart[2] + dir[2] * d] as V3,
      lacet,
      f,
      avance: (v * f) / e + i * 1.7,
      vitesse: v,
      n: (o.premierNumero ?? 1) + i,
      couleur: COULEURS_CAMION[i % COULEURS_CAMION.length],
      graine: i * 3 + 1,
      echelle: e,
    };
  });
}
