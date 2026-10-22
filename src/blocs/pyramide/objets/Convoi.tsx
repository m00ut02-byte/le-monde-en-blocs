import React from 'react';
import type { V3 } from '../../kit/camera';
import { Joint } from '../../kit/rig';
import { avanceCorde, Humain, LEVIER_APPUI } from '../../persos/Humain';
import { Silhouette } from '../../persos/Silhouettes';
import { Corde } from './Corde';
import { Poussiere } from './particules';
import { PoseDuBloc } from './PoseDuBloc';
import { reperesTraineau, Traineau } from './Traineau';
import { avancePlan, avanceSequence, baseHaleur, baseLevier, etatConvoi, fondus, planConvoi, pointsCorde, redressement, sequenceHaleur, tenuHaleur } from './convoi/plan';
import type { Haleur, HommeLevier, OptionsConvoi, PlanConvoi } from './convoi/plan';
import { SilhouetteHaleur } from './convoi/SilhouetteHaleur';

// LE CONVOI : l'équipe de halage complète. Un traîneau (chargé ou vide), ses deux cordes tendues, deux files de
// haleurs (détaillés près de la caméra, silhouettes plus loin), deux hommes au levier en option.
//   – tout le monde tire PAR À-COUPS, ensemble, chacun décalé d'un temps (vague de la tête vers le traîneau) ;
//   – le traîneau avance d'un cran par à-coup en raclant (poussière aux talons et aux pointes des patins) ;
//   – les pieds ne patinent pas (la même loi, avanceCorde, déplace les hommes, la corde et le traîneau) ;
//   – la corde passe par les mains (les mains sont fixes sur une droite qui avance avec l'équipe) ;
//   – suites possibles : la pose intégrée (`pose`), le dégagement à vide (`degage`), la corde lâchée (`lache`).
// Le plan, les à-coups et les repères sont dans convoi/plan.ts ; tout est une fonction pure de l'image `f`.

export { aCoupsConvoi, instantsConvoi, reperesConvoi, planConvoi } from './convoi/plan';
export type { OptionsConvoi, PoseConvoi, IdHaleur, IdLevier, PhaseConvoi, ReperesConvoi, InstantsConvoi, PlanConvoi, Haleur } from './convoi/plan';

export type PropsConvoi = OptionsConvoi & {
  /** image de l'horloge du convoi (la même que celle des à-coups, de `degage`, de `lache`, de `pose.impact`) */
  f: number;
};

const rad = (d: number) => (d * Math.PI) / 180;

/** Pose un homme dans le repère du convoi : pivot au sol en `base`, redressé à la verticale autour du point qu'il tient. */
const Homme: React.FC<{ plan: PlanConvoi; base: V3; tenu: V3; lacet?: number; children: React.ReactNode }> = ({ plan, base, tenu, lacet = 0, children }) => {
  const { angle, dy, pivot } = redressement(plan, tenu, lacet);
  if (Math.abs(angle) < 0.01)
    return (
      <Joint at={base} rot={[0, lacet, 0]}>
        {children}
      </Joint>
    );
  return (
    <group position={base}>
      <Joint at={pivot} rot={[angle, 0, 0]}>
        <Joint at={[-pivot[0], dy - pivot[1], -pivot[2]]} rot={[0, lacet, 0]}>
          {children}
        </Joint>
      </Joint>
    </group>
  );
};

const UnHaleur: React.FC<{ plan: PlanConvoi; h: Haleur; f: number; avance: number }> = ({ plan, h, f, avance }) => {
  const base = baseHaleur(h, avance);
  if (h.detaille) {
    const seq = sequenceHaleur(plan, h);
    // <Humain> avance tout seul le long de son +Z : on l'en retire, c'est `base` qui le porte (le long de la pente)
    return (
      <Homme plan={plan} base={base} tenu={tenuHaleur(h)}>
        <Humain f={f} sequence={seq} retard={h.retard} tenue="ouvrier" graine={h.graine} at={[0, 0, -avanceSequence(seq, f)]} />
      </Homme>
    );
  }
  const { marche, debout } = fondus(plan, h, f);
  const avanceTire = avanceCorde(f, plan.aCoups, plan.pas);
  return (
    <Homme plan={plan} base={base} tenu={tenuHaleur(h)}>
      <Joint scale={h.taille}>
        <SilhouetteHaleur f={f - h.retard} graine={h.graine} cote={h.cote} aCoups={plan.aCoups} marche={marche} debout={debout} distance={avance} pas={plan.pas} avanceTire={avanceTire} regard={h.regard} contreJour={plan.options.contreJour ?? 0} />
      </Joint>
    </Homme>
  );
};

const UnLevier: React.FC<{ plan: PlanConvoi; l: HommeLevier; f: number }> = ({ plan, l, f }) => (
  <Homme plan={plan} base={baseLevier(plan, l, f)} tenu={LEVIER_APPUI} lacet={l.yaw}>
    {l.detaille ? (
      <Humain f={f} action="levier" tenue="ouvrier" graine={l.graine} instants={l.appuis} tient={l.tient} />
    ) : (
      <Silhouette f={f} type="levier" graine={l.graine} instants={l.appuis} contreJour={plan.options.contreJour ?? 0} />
    )}
  </Homme>
);

/** Poussière du traîneau qui racle : traînées aux talons, petites gerbes aux pointes, voile ; puis filet continu au dégagement. */
const PoussiereTraineau: React.FC<{ plan: PlanConvoi; f: number }> = ({ plan, f }) => {
  const q = plan.options.poussiere ?? 1;
  if (q <= 0) return null;
  const loin = !!plan.options.loin;
  const n = (k: number) => Math.max(1, Math.round(k * q));
  const rep = (im: number) => reperesTraineau([0, 0, avancePlan(plan, im - 1)], 0);
  const vifs = plan.aCoups.filter((t) => f >= t && f <= t + 60);
  const g = plan.aCoups.length;
  return (
    <>
      {vifs.length ? (
        <>
          <Poussiere f={f} mode="trainee" depart={vifs} duree={9} quantite={n(loin ? 6 : 16)} origine={(im) => rep(im).talonGauche} direction={[0.3, 0.5, -1]} taille={loin ? 1.5 : 1.05} sol={0} graine={g + 1} />
          <Poussiere f={f} mode="trainee" depart={vifs} duree={9} quantite={n(loin ? 6 : 16)} origine={(im) => rep(im).talonDroit} direction={[-0.3, 0.5, -1]} taille={loin ? 1.5 : 1.05} sol={0} graine={g + 2} />
          {loin ? null : (
            <>
              <Poussiere f={f} depart={vifs.map((t) => t + 1)} quantite={n(8)} origine={(im) => rep(im).pointeGauche} direction={[0.7, 0.5, 0.6]} taille={0.9} force={0.6} sol={0} graine={g + 3} />
              <Poussiere f={f} depart={vifs.map((t) => t + 1)} quantite={n(8)} origine={(im) => rep(im).pointeDroite} direction={[-0.7, 0.5, 0.6]} taille={0.9} force={0.6} sol={0} graine={g + 4} />
              <Poussiere f={f} depart={vifs.map((t) => t + 2)} quantite={n(7)} origine={(im) => rep(im).arriere} etendue={[0.5, 0.05, 0.15]} direction={[0, 0.45, -1]} taille={2.7} force={0.6} vie={32} voile={0.15} sol={0} graine={g + 5} />
            </>
          )}
        </>
      ) : null}
      {plan.degage !== undefined && f > plan.degage ? (
        <>
          <Poussiere f={f} mode="trainee" depart={plan.degage} duree={900} quantite={n(450)} origine={(im) => rep(im).talonGauche} direction={[0.3, 0.6, -1]} taille={0.7} force={0.6} sol={0} graine={g + 6} />
          <Poussiere f={f} mode="trainee" depart={plan.degage} duree={900} quantite={n(450)} origine={(im) => rep(im).talonDroit} direction={[-0.3, 0.6, -1]} taille={0.7} force={0.6} sol={0} graine={g + 7} />
        </>
      ) : null}
    </>
  );
};

/** Bouffée sous le pied qui pousse de chaque silhouette (les ouvriers détaillés ont la leur). */
const PoussierePieds: React.FC<{ plan: PlanConvoi; f: number }> = ({ plan, f }) => {
  const q = plan.options.poussiere ?? 1;
  if (q <= 0 || plan.options.loin) return null;
  return (
    <>
      {plan.haleurs
        .filter((h) => !h.detaille && !(plan.options.caches ?? []).includes(h.id))
        .map((h, i) => {
          const vifs = plan.aCoups.map((t) => t + 1 + h.retard).filter((t) => f >= t && f <= t + 40);
          if (!vifs.length) return null;
          return <Poussiere key={h.id} f={f} depart={vifs} quantite={Math.max(1, Math.round(4 * q))} origine={(im) => [h.x + h.cote * 0.15, 0.03, h.z - 0.2 + avancePlan(plan, im - 1 - h.retard)]} direction={[0, 0.5, -1]} etendue={[0.08, 0.01, 0.06]} taille={0.8} force={0.5} vie={16} sol={0} graine={20 + i} />;
        })}
    </>
  );
};

export const Convoi: React.FC<PropsConvoi> = (props) => {
  const { f } = props;
  const plan = planConvoi(props);
  const e = etatConvoi(plan, f);
  const o = plan.options;
  const charge = o.charge ?? 'calcaire';
  const loin = !!o.loin;
  const caches = new Set(o.caches ?? []);
  return (
    <>
      <group position={plan.origine} rotation={[rad(-plan.pente), rad(plan.cap), 0, 'YXZ']}>
        <Traineau position={e.traineau.position} rotation={e.traineau.rotation} charge={e.charge ? charge : false} arrime={o.arrime} celluleBloc={o.celluleBloc} teinteBloc={o.teinteBloc} />
        {(['G', 'D'] as const).map((file) => (
          <Corde key={file} points={pointsCorde(plan, file, f, e)} f={f} aCoups={plan.aCoups} pas={loin ? 0.3 : undefined} epaisseur={o.epaisseurCorde ?? (loin ? 0.1 : undefined)} />
        ))}
        {plan.haleurs.map((h) => (caches.has(h.id) ? null : <UnHaleur key={h.id} plan={plan} h={h} f={f} avance={e.avance} />))}
        {plan.leviers.map((l) => (caches.has(l.id) ? null : <UnLevier key={l.id} plan={plan} l={l} f={f} />))}
        <PoussiereTraineau plan={plan} f={f} />
        <PoussierePieds plan={plan} f={f} />
      </group>
      {plan.pose && f >= plan.pose.instants.leviers && charge ? (
        <group position={[-plan.direction[0] * e.restePose, -plan.direction[1] * e.restePose, -plan.direction[2] * e.restePose]}>
        <PoseDuBloc
          f={f}
          {...plan.pose.options}
          variante={charge === 'notre' ? undefined : charge}
          notreBloc={charge === 'notre'}
          cellule={o.celluleBloc}
          teinte={o.teinteBloc}
          graine={o.pose?.graine}
          poussiere={o.pose?.poussiere}
          mortier={o.pose?.mortier}
          voisins={o.pose?.voisins}
        />
        </group>
      ) : null}
    </>
  );
};
