import React from 'react';
import * as THREE from 'three';
import { AbsoluteFill } from 'remotion';
import { E, kf, wobble } from '../../../../anim/motion';
import { Cam, V3, camKeys, dist } from '../../../kit/camera';
import { Stage } from '../../../kit/Stage';
import { GESTES as G, LUMIERE_MONDO, MondoGuide, ancreEcran, avanceCorde, dureeTraction, imagesTapes, poseMondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { Labo, LOOK_LABO, REPERES_LABO as RL } from '../../decors/Labo';
import { EtiquetteDouble } from '../../habillage/ui';
import { Corde, Poussiere } from '../../objets';
import { H, SHOTS, W, ligne, motDe } from '../../timing';

// S08 — LE LABO (L08 « Peut-être en mouillant le sable : en labo, l'effort est divisé par deux, environ. »)
// Rupture nette : look studio, une table, un bac à deux couloirs. Mondo, grand, au-dessus du bac, dit la phrase et
// FAIT l'expérience avec sa lune :
//   1. couloir SEC (au fond) : deux tractions pénibles, le traîneau laboure (bourrelet) et ne vient que par crans ;
//   2. « mouillant » : la lune lâche la corde, vient au-dessus du couloir de devant et tapote comme une pipette :
//      quatre gouttes tombent, le sable fonce en vague ;
//   3. « divisé » : nouvelle traction d'un trait, le traîneau file, Mondo part trop vite, manque de basculer ;
//   4. « par deux » : « EFFORT ÷ 2 » (ding), joie ; la réserve « SUR LE CHANTIER : PAS PROUVÉ » suit ; « ENVIRON ».
// Tout est calé sur les mots de L08 (motDe) : aucun numéro d'image en dur.

const S = SHOTS.S08;
const L08 = ligne('L08');
const m = (fragment: string) => motDe('L08', fragment);
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mix3 = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const plus = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const unite = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

// ——— les instants (images GLOBALES) ———
/** durée de la chute d'une goutte, de la lune au sable */
const CHUTE = 9;
const COUPS_SEC = [S.from + 1, S.from + 13]; // deux tractions à sec avant « mouillant »
// (tour 1 : la traction à sec dure 5 images de plus, la pipette commence 5 images plus tard : la comparaison sec / mouillé se lit mieux)
const LACHE_SEC = m('mouillant') + 4; // la lune lâche la corde du couloir sec
const TAPES = imagesTapes(m('mouillant') + 8, 4, 5); // quatre petits coups de pipette, une goutte à chacun
const IMPACTS = TAPES.map((t) => t + CHUTE);
const REPREND = m("l'effort") - 3; // elle saisit la corde du couloir mouillé
const COUP_MOUILLE = m('divisé') + 1; // la traction d'un trait
const LACHE_MOUILLE = m('par') + 2;
const LIGNE = m('par') - 3; // « EFFORT ÷ 2 » : le ding tombe 3 images après, pile sur « par deux »
// (tour 1, justesse) La réserve « SUR LE CHANTIER : PAS PROUVÉ » entre dès « labo » et reste à l'écran jusqu'à la coupe
// (2,5 s au lieu de 1 s) : le sable mouillé ne doit pas être pris pour une méthode établie du chantier.
const SECONDE = m('labo');
const COMPLEMENT = m('environ');
const JOIE = m('deux');
const CLIN = m('environ') + 2;

/** Instants exportés pour les repères sonores (CUES_C4). */
export const T08 = { coupsSec: COUPS_SEC, lacheSec: LACHE_SEC, tapes: TAPES, impacts: IMPACTS, reprend: REPREND, coupMouille: COUP_MOUILLE, ligne: LIGNE, ding: LIGNE + 3, seconde: SECONDE, complement: COMPLEMENT, joie: JOIE, clin: CLIN };

// ——— la caméra : légère plongée, elle glisse du couloir sec (au fond) au couloir mouillé (devant), sans jamais s'arrêter ———
// Plan SERRÉ : on ne montre pas tout le bac (son bout droit, vide, sort du cadre) pour que les mini-traîneaux se lisent
// sur un téléphone. Bord arrière du bac vers y 800, bord avant vers y 1175 (au ras de la bande des sous-titres).
const SEC_0: Cam = { pos: [-2.4, 29.3, 50.5], target: [-1.7, 0.8, -0.6], fov: 23.2 };
const SEC_1: Cam = { pos: [-2.1, 29.1, 50.2], target: [-1.5, 0.85, -0.55], fov: 23.2 };
const LARGE: Cam = { pos: [-1.2, 30, 52], target: [-1.0, 1.0, 0], fov: 23.4 };
const HUMIDE_0: Cam = { pos: [0, 27.8, 50.8], target: [-0.4, 1.0, 0.5], fov: 23.4 };
// (tour 1 : elle se resserre jusqu'à la coupe, focale 23,1 → 21,5 : la tenue de lecture n'est plus à l'arrêt)
const HUMIDE_1: Cam = { pos: [0.4, 27.4, 50.2], target: [-0.2, 1.0, 0.55], fov: 21.5 };
export const camS08 = (f: number): Cam => {
  const base = camKeys(f, [
    [S.from, SEC_0],
    [LACHE_SEC, SEC_1, E.linear],
    [m('labo'), LARGE, E.inOut],
    [COUP_MOUILLE + 10, HUMIDE_0, E.inOut],
    [S.to, HUMIDE_1, E.linear],
  ]);
  // le traîneau qui file tire la caméra d'un rien, le ding la fait tressaillir
  const dx = wobble(f, COUP_MOUILLE + 3, 0.22, 2.2, 6) + wobble(f, LIGNE + 3, 0.1, 5, 9);
  return { ...base, pos: [base.pos[0] + dx, base.pos[1], base.pos[2]], target: [base.target[0] + dx, base.target[1], base.target[2]] };
};

// ——— le couloir SEC : le traîneau laboure, il ne vient que par crans ———
const COURSE = RL.course.bout - RL.course.depart;
const U0_SEC = 0.02;
const VERS_SEC = unite([1, 0.2, 0]);
/** course de la lune à chaque traction (blocs) : la seconde va plus loin, mais elle est interrompue */
const COURSE_SEC = [0.85, 1.6];
const ATTACHE_SEC_0 = RL.attacheCorde('sec', U0_SEC);
const PRISE_SEC: V3 = plus(ATTACHE_SEC_0, [2.35, 1.4, 0.1]);
const LONGUEUR_SEC = dist(ATTACHE_SEC_0, PRISE_SEC);
/** Avance du traîneau sec (blocs) : il suit la corde quand elle tire, ne recule pas quand la lune la reprend. */
function avanceSec(f: number): number {
  const a = avanceCorde(Math.min(f, LACHE_SEC), COUPS_SEC, 1);
  return VERS_SEC[0] * Math.max(COURSE_SEC[0] * a[0], COURSE_SEC[1] * a[1]);
}
const AVANCE_SEC_MAX = avanceSec(LACHE_SEC);
const uSec = (f: number) => U0_SEC + avanceSec(f) / COURSE;

// ——— le couloir MOUILLÉ : d'un trait, il file et dépasse la corde ———
const U0_HUMIDE = 0.02;
const GLISSE = 5.3;
const VERS_MOUILLE = unite([1, 0.07, 0]);
const COURSE_MOUILLE = 2.6;
const ATTACHE_HUMIDE_0 = RL.attacheCorde('humide', U0_HUMIDE);
const PRISE_MOUILLE: V3 = plus(ATTACHE_HUMIDE_0, [2.5, 2.95, -0.4]);
const LONGUEUR_HUMIDE = dist(ATTACHE_HUMIDE_0, PRISE_MOUILLE);
const avanceHumide = (f: number) => GLISSE * E.out(clamp((f - COUP_MOUILLE) / 13));
const uHumide = (f: number) => U0_HUMIDE + avanceHumide(f) / COURSE;

// ——— les gouttes : la lune fait la pipette au-dessus du couloir de devant ———
const Y_SABLE = RL.bac.ySable;
/** point que la lune vient tapoter (dans l'air, au-dessus du point d'impact de la vague) */
const PIPETTE: V3 = [RL.impact[0], 3.9, RL.impact[2]];
/** où tombe chaque goutte, autour du point d'impact */
const ECARTS: [number, number][] = [[-0.5, 0.3], [0.55, -0.35], [-0.1, -0.5], [0.3, 0.45]];

/** images où le traîneau sec avance d'un cran (les trois marches de chaque traction pénible) */
const CRANS_SEC = COUPS_SEC.flatMap((c) => [0, 1, 2].map((k) => c + Math.round((k * dureeTraction(1)) / 3) + 1)).filter((t) => t <= LACHE_SEC);
const SABLE_SEC = ['#e3d3a0', '#d6c38c', '#eadfb6'];
const SABLE_MOUILLE = ['#8a6a35', '#a07c42', '#6f5328'];

// ——— Mondo ———
const PLACE = (() => {
  const x = 742, y = 630, largeur = 300;
  // sa profondeur : celle qui pose son centre DERRIÈRE le bac (z ≈ −5,6) : son ombre tombe sur la table, derrière le
  // bac, jamais sur le sable sec (une tache sombre s'y lirait comme du sable mouillé)
  let d0 = 40, d1 = 85;
  for (let i = 0; i < 30; i++) {
    const d = (d0 + d1) / 2;
    if (ancreEcran(SEC_0, x, y, { largeur, distance: d }).centre[2] > -5.6) d0 = d;
    else d1 = d;
  }
  return { x, y, largeur, distance: (d0 + d1) / 2 };
})();

export const propsMondoS08 = (f: number): MondoGuideProps => ({
  f,
  cam: camS08,
  depuis: S.from,
  ecran: PLACE,
  voix: L08,
  lumiere: LUMIERE_MONDO.studio,
  retard: 0.6,
  verve: 0.75,
  gestes: [
    // il tient déjà la corde à la coupe : deux tractions à sec, pénibles (étiré de 20 %, joues rouges, la lune tremble)
    G.tirer({ debut: S.from - 8, fin: LACHE_SEC, prise: PRISE_SEC, coups: COUPS_SEC, course: COURSE_SEC, vers: VERS_SEC, effort: 1 }),
    // « mouillant » : la lune lâche la corde et fait la pipette au-dessus du second couloir
    G.exprimer({ debut: TAPES[0] - 3, fin: REPREND - 6, expression: 'curieux' }),
    G.tapoter({ debut: TAPES[0], cible: PIPETTE, coups: TAPES.length, periode: TAPES[1] - TAPES[0], hauteur: 0.11 }),
    // il regarde le sable foncer
    G.regarder({ debut: TAPES[TAPES.length - 1] + 5, fin: REPREND - 7, vers: [RL.impact[0] + 2, Y_SABLE, RL.impact[2]] }),
    // « l'effort est divisé » : il saisit l'autre corde et tire d'un trait
    G.tirer({ debut: REPREND, fin: LACHE_MOUILLE, prise: PRISE_MOUILLE, coups: [COUP_MOUILLE], course: COURSE_MOUILLE, vers: VERS_MOUILLE, effort: 0 }),
    // ça part trop vite : il manque de basculer, se rattrape
    G.basculer({ a: COUP_MOUILLE + 2, vers: [1, 0, 0], force: 0.85 }),
    // « par deux » : joie ; « environ » : clin d'œil
    G.exprimer({ debut: JOIE, fin: CLIN, expression: 'joie', joues: true }),
    G.hocher({ a: JOIE + 2, fois: 1, periode: 8, amplitude: 9 }),
    G.clin({ a: CLIN, duree: Math.max(11, S.to - CLIN) }),
  ],
});

const posesEnCache = new Map<number, V3>();
/** Position de la lune (monde) à une image donnée (en cache : sert à lâcher la corde et les gouttes « d'où elle était »). */
function luneA(image: number): V3 {
  let p = posesEnCache.get(image);
  if (!p) {
    p = poseMondoGuide(propsMondoS08(image)).lune;
    posesEnCache.set(image, p);
  }
  return p;
}

/** Corde de `a` à `b`, de longueur L : droite si elle est tendue, sinon elle pend (un point bas, jamais sous le sable). */
function trace(a: V3, b: V3, L: number): V3[] {
  const d = dist(a, b);
  if (d >= L - 0.03) return [a, b];
  const fleche = 0.5 * Math.sqrt(L * L - d * d);
  return [a, [(a[0] + b[0]) / 2, Math.max(Y_SABLE + 0.09, (a[1] + b[1]) / 2 - fleche), (a[2] + b[2]) / 2 + 0.05], b];
}

const matGoutte = new THREE.MeshStandardMaterial({ color: '#58b6ff', emissive: '#1f74ff', emissiveIntensity: 0.9, roughness: 0.25, metalness: 0 });
const cube = new THREE.BoxGeometry(1, 1, 1);

/** Les quatre gouttes : chacune quitte la lune à son coup de pipette, s'étire en tombant, éclabousse (pas de flaque). */
const Gouttes: React.FC<{ f: number }> = ({ f }) => (
  <>
    {TAPES.map((t0, i) => {
      const t = f - t0;
      if (t < 0 || t > CHUTE + 6) return null;
      const depart = luneA(t0);
      const sol: V3 = [RL.impact[0] + ECARTS[i][0], Y_SABLE, RL.impact[2] + ECARTS[i][1]];
      if (t <= CHUTE) {
        const u = t / CHUTE;
        const p: V3 = [mix(depart[0], sol[0], u), mix(depart[1] - 0.75, Y_SABLE + 0.26, u * u), mix(depart[2], sol[2], u)];
        return <mesh key={i} geometry={cube} material={matGoutte} position={p} scale={[0.58, 0.58 * (1 + 0.6 * u), 0.58]} castShadow />;
      }
      const v = (t - CHUTE) / 6;
      return (
        <group key={i}>
          {[0, 1, 2, 3].map((e) => {
            const a = (e * Math.PI) / 2 + i;
            return <mesh key={e} geometry={cube} material={matGoutte} position={[sol[0] + Math.cos(a) * 0.6 * v, Y_SABLE + 0.08 + 1.1 * v * (1 - v), sol[2] + Math.sin(a) * 0.6 * v]} scale={0.32 * (1 - v)} />;
          })}
        </group>
      );
    })}
  </>
);

export const PlanS08: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS08(f);
  const props = propsMondoS08(f);
  const lune = poseMondoGuide(props).lune;
  const us = uSec(f), uh = uHumide(f);

  // ——— corde du couloir sec : tenue par la lune jusqu'à « mouillant », puis elle tombe sur le sable ———
  const attacheSec = RL.attacheCorde('sec', us);
  const reposSec: V3 = [attacheSec[0] + 3.1, Y_SABLE + 0.08, attacheSec[2] + 0.45];
  const tombeSec = clamp((f - LACHE_SEC) / 7);
  const boutSec = f <= LACHE_SEC ? lune : mix3(luneA(LACHE_SEC), reposSec, tombeSec * tombeSec);

  // ——— corde du couloir mouillé : posée sur le sable, saisie sur « l'effort », lâchée après « par » ———
  const attacheHumide = RL.attacheCorde('humide', uh);
  const reposHumide: V3 = [attacheHumide[0] + 3.4, Y_SABLE + 0.08, attacheHumide[2] + 0.3];
  const saisit = E.out(clamp((f - (REPREND - 6)) / 6));
  const tombeHumide = clamp((f - LACHE_MOUILLE) / 7);
  const boutHumide = f <= LACHE_MOUILLE ? mix3(reposHumide, lune, saisit) : mix3(luneA(LACHE_MOUILLE), reposHumide, tombeHumide * tombeHumide);

  // le bourrelet grossit avec l'avance, et tressaute à chaque cran
  const bourrelet = clamp(0.26 + 0.74 * (avanceSec(f) / AVANCE_SEC_MAX) + wobble(f, COUPS_SEC[0] + dureeTraction(1), 0.05, 4, 8));
  // la vague de sable mouillé part au premier impact
  const mouille = kf(f, [[IMPACTS[0], 0], [IMPACTS[0] + 3, 0.12, E.out], [IMPACTS[IMPACTS.length - 1] + 14, 1, E.inOut]]);

  return (
    <AbsoluteFill style={{ background: '#090b16' }}>
      <Stage width={W} height={H} cam={cam} look={LOOK_LABO} {...RL.ombres} frame={f}>
        <Labo sec={us} humide={uh} bourrelet={bourrelet} mouille={mouille} gouttes={0} boutSec={false} boutHumide={false} />
        <Corde points={trace(attacheSec, boutSec, LONGUEUR_SEC)} f={f} aCoups={COUPS_SEC} epaisseur={0.17} pas={0.3} fremissement={f <= LACHE_SEC ? 0.03 : 0} />
        <Corde points={trace(attacheHumide, boutHumide, LONGUEUR_HUMIDE)} f={f} aCoups={[COUP_MOUILLE]} epaisseur={0.17} pas={0.3} fremissement={f >= REPREND && f <= LACHE_MOUILLE ? 0.03 : 0} />
        <Gouttes f={f} />
        {/* à sec, chaque cran fait gicler du sable devant le nez ; mouillé, quelques grains sombres filent derrière les patins */}
        <Poussiere f={f} origine={(im) => [RL.positionTraineau('sec', uSec(im))[0] + RL.course.nez, Y_SABLE + 0.15, RL.couloirs.sec.z]} depart={CRANS_SEC} quantite={9} direction={[1, 0.9, 0]} ouverture={50} etendue={[0.1, 0.05, 0.7]} couleur={SABLE_SEC} taille={2.6} force={1.5} vie={13} pesanteur={9} sol={Y_SABLE} graine={8} />
        <Poussiere f={f} mode="trainee" origine={(im) => [RL.positionTraineau('humide', uHumide(im))[0] - RL.course.arriere, Y_SABLE + 0.1, RL.couloirs.humide.z]} depart={COUP_MOUILLE} duree={10} quantite={16} direction={[-1, 0.5, 0]} ouverture={30} etendue={[0.1, 0.03, 0.6]} couleur={SABLE_MOUILLE} taille={2.2} force={1.6} vie={11} pesanteur={8} sol={Y_SABLE} graine={9} />
        <MondoGuide {...props} />
      </Stage>
      <EtiquetteDouble f={f} debut={S.from} ligneDebut={LIGNE} secondeDebut={SECONDE} complementDebut={COMPLEMENT} />
    </AbsoluteFill>
  );
};
