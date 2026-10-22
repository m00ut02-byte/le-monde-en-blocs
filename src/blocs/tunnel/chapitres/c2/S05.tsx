import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { Cam, camKeys, shake, V3 } from '../../../kit/camera';
import { E, kf, noise } from '../../../../anim/motion';
import { AJUSTE_CLES, Humain, PLONGE_CLES, visiereAjuste } from '../../../persos/Humain';
import type { Etape } from '../../../persos/Humain';
import { GESTES as G, LUMIERE_MONDO, MondoGuide, ancreEcran, extraitVoix, imageMot, versEcran } from '../../../marque';
import type { Geste, MondoGuideProps } from '../../../marque';
import { LOOK_PRAIRIE, Prairie, REPERES_DECORS as RD } from '../../decors/index';
import { SHOTS, ligne, motDe } from '../../timing';
import { Bouffee, H, W, lisse } from './commun';

// S05 — « Mais imaginons que le tunnel tienne. Tu sautes ! » (3,3 s)
//   La prairie, de trois quarts depuis le nord-ouest, SERRÉ sur le voyageur (40 % de la largeur) au bord sud du trou.
//   Sur « que le tunnel tienne » il attrape ses lunettes relevées et les baisse (clac), poings serrés, décidé.
//   Sur « Tu » il se ramasse et prend deux foulées ; sur « sautes » son pied quitte la margelle : plongeon bras en
//   avant, la caméra bascule vers le trou, il disparaît dans le noir ; poussière au bord, le trou reste vide.
//   MONDO (moment 2), en haut à gauche : il dit « Mais imaginons que le tunnel tienne », clin d'œil complice ;
//   quand le voyageur saute il se cache les yeux derrière sa lune, puis l'écarte pour regarder dans le trou.

const S = SHOTS.S05;
const L05 = ligne('L05');
const m = (fragment: string, occurrence = 0) => motDe('L05', fragment, occurrence);

// ——— la partition (images GLOBALES) ———
/** son pied quitte la margelle : sur « sautes » */
const APPEL = m('sautes');
/** début du geste « plonge » (il se ramasse), ses deux foulées à partir de ELAN */
const PLONGE = APPEL - PLONGE_CLES.appel;
const ELAN = PLONGE + PLONGE_CLES.elan;
/** il ajuste ses lunettes : sur « que le tunnel tienne » */
const AJUSTE = Math.min(m('que') - 4, PLONGE - 28);
const CLAC = AJUSTE + AJUSTE_CLES.baisse;
/** après l'appel le vol est joué 1,5 fois plus vite (trajectoire de la brique inchangée) : plus sec, et il a disparu avant la coupe */
const VIF = 1.5;
/** son centre passe au niveau du sol, puis il est tout entier dans le noir */
const ENTRE = APPEL + Math.round(23 / VIF);
const DISPARU = ENTRE + 4;
/** Mondo : en place, clin d'œil, se cache les yeux, écarte la lune */
const SURGIT = S.from + 6;
const CACHE = APPEL - 3;
const ECARTE = APPEL + 16;
const CLIN = Math.min(imageMot(L05, 'tienne', true) + 1, CACHE - 14);

export const S05_INSTANTS = { surgit: SURGIT, ajuste: AJUSTE, clac: CLAC, clin: CLIN, elan: ELAN, appel: APPEL, cache: CACHE, entre: ENTRE, disparu: DISPARU, ecarte: ECARTE };

// ——— le voyageur ———
const PLACE = RD.voyageur.at;
const suite: Etape[] = [
  { de: 0, action: 'idle' },
  { de: AJUSTE - S.from, action: 'ajusteLunettes' },
  { de: PLONGE - S.from, action: 'plonge' },
];
/** image locale du voyageur : le temps s'accélère après l'appel */
const fVoyageur = (f: number) => (f <= APPEL ? f - S.from : APPEL - S.from + (f - APPEL) * VIF);
const visiere = (f: number) => (f < AJUSTE ? 0 : f < PLONGE ? visiereAjuste(f - AJUSTE) : 1);
const TETE: V3 = [PLACE[0], 1.6, PLACE[2]];
const TROU: V3 = [0, -0.4, 0.2];

// ——— caméras : de trois quarts depuis le nord-ouest (le soleil est au nord-est, il éclaire son visage) ———
/** serré : le voyageur à droite du centre, visage vers y ≈ 750 px ; le trou en bas à gauche */
const SERRE_A: Cam = { pos: [-3.75, 1.95, -2.35], target: [0.33, 1.1, 1.92], fov: 40 };
const SERRE_B: Cam = { pos: [-3.55, 1.9, -2.15], target: [0.3, 1.12, 1.92], fov: 39 };
/** le plongeon : la caméra recule un peu et bascule vers le trou */
const SAUT: Cam = { pos: [-4.2, 2.9, -3.6], target: [0.05, 0.45, 0.55], fov: 44 };
const VIDE: Cam = { pos: [-4.0, 3.1, -3.4], target: [0, 0.1, 0.25], fov: 42 };

export function camS05(f: number): Cam {
  let c = camKeys(f, [[S.from, SERRE_A], [PLONGE, SERRE_B, E.linear], [APPEL - 4, SERRE_B], [APPEL + 9, SAUT, E.inOut], [Math.max(DISPARU + 2, S.to), VIDE, E.out]]);
  c = shake(c, f, CLAC, 0.03, 8, 7);
  c = shake(c, f, APPEL, 0.06, 8, 7);
  const d: V3 = [0.012 * noise('s05x', f / 19), 0.01 * noise('s05y', f / 23), 0];
  return { ...c, pos: [c.pos[0] + d[0], c.pos[1] + d[1], c.pos[2]] };
}

// ——— Mondo ———
const MONDO = { x: 192, y: 512, largeur: 226, tailleMax: 0.9, sol: 0.35 };
/**
 * Geste maison : il se cache les yeux derrière sa lune (elle vient devant son visage, grossie), se tasse ; puis il
 * l'écarte d'un côté pour regarder dans le trou.
 */
const cacheYeux: Geste = (c) => {
  if (c.f < CACHE - 6) return null;
  const poids = kf(c.f, [[CACHE - 6, 0], [CACHE, 1, E.outBack]]);
  const u = kf(c.f, [[ECARTE, 0], [ECARTE + 6, 1, E.outBack]]);
  const e = versEcran(c.cam, c.centre, c.W, c.H);
  const k = MONDO.largeur;
  // devant les yeux, puis écartée vers la droite et un peu plus bas (elle dégage le regard vers le trou)
  const x = e.x + 0.02 * k + 0.6 * k * u, y = e.y - 0.1 * k + 0.2 * k * u;
  const cachee = c.f < ECARTE;
  const tremble = cachee ? 1.4 * Math.sin(c.f * 2.1) * lisse(CACHE, CACHE + 4, c.f) : 0;
  return {
    lune: { monde: ancreEcran(c.cam, x, y, e.profondeur - 0.62 * c.diametre, c.W, c.H).centre, poids, grossit: 2.5 - 1.2 * u, rot: [0, 0, 0] },
    expression: cachee && c.f >= CACHE - 2 ? 'inquiet' : undefined,
    ecrase: -0.1 * poids * (1 - u),
    tangage: 5 * poids * (1 - u),
    roulis: tremble,
    dep: [0, -0.03 * poids * (1 - u), 0],
  };
};
const propsMondo = (f: number): MondoGuideProps => ({
  f,
  cam: camS05,
  depuis: S.from,
  ecran: MONDO,
  voix: extraitVoix(L05, 'Mais', 'tienne'),
  verve: 0.9,
  lumiere: LUMIERE_MONDO.desert,
  ombre: false,
  luneDegagee: f < CACHE - 6,
  gestes: [
    G.surgir({ a: SURGIT, de: [-1.5, 0.3, 0], coucou: false }),
    G.hocher({ a: m('imaginons') + 2, fois: 1 }),
    // il jette un œil au voyageur qui baisse ses lunettes
    G.regarder({ debut: CLAC - 2, fin: CLIN - 4, vers: TETE, tete: 0.6 }),
    G.clin({ a: CLIN, duree: 10 }),
    G.sursauter({ a: APPEL - 6, force: 0.5, duree: 6, expression: null }),
    G.pencher({ debut: ECARTE + 1, fin: S.to + 40, vers: TROU, angle: 20, expression: 'curieux' }),
    cacheYeux,
  ],
});

/** Le puits de la brique est un fût noir où un personnage reste éclairé : des voiles noirs le font fondre dans le noir. */
const VOILES: [number, number][] = [[-0.34, 0.4], [-0.6, 0.5], [-0.9, 0.65], [-1.25, 1]];
const NoirDuPuits: React.FC = () => (
  <>
    {VOILES.map(([y, o], i) => (
      <mesh key={i} position={[0, y, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={5 + i}>
        <planeGeometry args={[2.97, 2.97]} />
        <meshBasicMaterial color="#000000" transparent={o < 1} opacity={o} depthWrite={o >= 1} fog={false} toneMapped={false} />
      </mesh>
    ))}
  </>
);

export const PlanS05: React.FC<{ f: number }> = ({ f }) => {
  const c = camS05(f);
  const avantAjuste = f < AJUSTE;
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={c} look={LOOK_PRAIRIE} frame={f} shadowSize={11} shadowCenter={[0, 0, 1]}>
        <Prairie f={f} />
        <NoirDuPuits />
        <Humain
          f={fVoyageur(f)}
          sequence={suite}
          tenue="voyageur"
          at={PLACE}
          yaw={RD.voyageur.lacet}
          graine="zoe"
          visiere={visiere(f)}
          expr={avantAjuste ? 'surpris' : undefined}
          bouche={avantAjuste ? 'O' : undefined}
        />
        {/* poussière : au bord quand son pied quitte la margelle, puis des grains qui tombent dans le trou derrière lui */}
        <Bouffee t={f - APPEL} at={[0, 0.3, 1.7]} n={16} etal={[0.45, 0.03, 0.15]} vers={[0, 0.9, 0.5]} force={1.5} duree={40} sol={0.26} graine={3} />
        <Bouffee t={f - APPEL - 2} at={[0, 0.2, 1.45]} n={9} etal={[0.5, 0.03, 0.05]} vers={[0, 0.3, -0.7]} force={0.9} duree={34} taille={0.8} graine={7} />
        <MondoGuide {...propsMondo(f)} />
      </Stage>
    </AbsoluteFill>
  );
};
