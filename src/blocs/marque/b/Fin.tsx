import React from 'react';
import { random } from 'remotion';
import { Cam, shake } from '../../kit/camera';
import { Joint } from '../../kit/rig';
import { bump, E, kf, wobble, wobbleCos } from '../../../anim/motion';
import { TexteBlocs } from './Habillage';
import { Memo, PoseMemo } from './Mascotte';
import { PAL_B, SCHEMA_ENCRE } from './palette';
import { Pave } from './pave';
import { OmbreContact, Studio } from './Studio';
import { texAplat, texBlocAplat, texBlocBouton } from './textures';

// Piste B — fin de vidéo (1 s = 30 images) : Mémo tombe du ciel et CLAQUE le gros bouton « ABONNE-TOI »,
// construit en 5 × 2 blocs, de tout son poids ; la voix dit « À demain ! ».
// Fonction pure de l'image f (0 → 29). Pas de filigrane sur ce plan : la mascotte est déjà à l'image.

export const FIN_DUREE = 30;
/** image du choc sur le bouton (à caler sur le « clac » du son) */
export const FIN_IMPACT = 6;
/** image du clin d'œil */
export const FIN_CLIN = 13;

/** Les blocs du bouton : deux lettres par bloc, les joints tombent entre les lettres. */
const LETTRES = ['AB', 'ON', 'NE', '-T', 'OI'];
const BLOC = { l: 0.78, h: 0.6825, p: 0.78, jeu: 0.025 };
/** Texture d'un bloc : 16 × 14 px (2 lettres de 6 px, 2 px entre elles, 1 px de marge : l'écart reste le même d'un bloc à l'autre). */
const TW = 16, TH = 14;
const SOCLE = { h: 0.5, marge: 0.22 };
const TAILLE = 2.4;
const JOINT = '#E0A010';

/**
 * Enfoncement du bloc de la colonne i (0 → 4) : les trois blocs du milieu plongent au choc (0,45 sur 0,68
 * de haut), les deux du bord suivent deux images plus tard (cascade), puis tout remonte en deux rebonds.
 */
export function enfonceBloc(f: number, i: number): number {
  const bord = i === 0 || i === LETTRES.length - 1;
  const t0 = FIN_IMPACT + (bord ? 2 : 0);
  if (f < t0) return 0;
  return Math.max(-0.07, (bord ? 0.26 : 0.45) * wobbleCos(f, t0, 1, 2.3, 5.2));
}

/** Pose de Mémo pendant la fin. `sobre` = fin grave (catastrophes, guerre) : ni clin d'œil ni langue. */
export function poseFin(f: number, sobre = false): Partial<PoseMemo> {
  const t = f - FIN_IMPACT;
  const chute = kf(f, [
    [0, 2.6],
    [FIN_IMPACT, 0, E.in],
  ]);
  const rebond = 0.22 * bump(f, FIN_IMPACT + 3, FIN_IMPACT + 10);
  const etire =
    f < FIN_IMPACT
      ? kf(f, [
          [0, 1.12],
          [FIN_IMPACT - 1, 1.2],
        ])
      : kf(f, [
          [FIN_IMPACT, 0.62],
          [FIN_IMPACT + 1, 0.66],
          [FIN_IMPACT + 4, 1.15, E.out],
          [FIN_IMPACT + 8, 0.93],
          [FIN_IMPACT + 12, 1.03],
          [FIN_IMPACT + 16, 1],
        ]);
  const salut = f >= FIN_CLIN ? Math.min(1, (f - FIN_CLIN) / 3) : 0;
  const agite = Math.sin(((f - FIN_CLIN) / 6) * 2 * Math.PI);
  return {
    expr: sobre ? (f < FIN_IMPACT ? 'serieux' : 'neutre') : f < FIN_IMPACT ? 'surpris' : f < FIN_CLIN ? 'content' : 'clin',
    bouche: !sobre && f < FIN_IMPACT ? 'grande' : undefined,
    clign: 1,
    regard: f < FIN_IMPACT ? [0, -1] : [0, 0],
    saut: chute + rebond,
    etire,
    penche: [f < FIN_IMPACT ? 8 : wobble(f, FIN_IMPACT, 5, 2.2, 6), 0, -5 * salut + wobble(f, FIN_IMPACT, 4, 2.6, 5)],
    // mains : en l'air pendant la chute, plaquées au choc, puis la droite salue
    mainG: f < FIN_IMPACT ? [-0.1, 0.5, 0] : [-0.06 * Math.exp(-t / 4), -0.1 * Math.exp(-t / 3), 0.1],
    mainD: f < FIN_IMPACT ? [0.1, 0.5, 0] : [0.1 * salut + 0.07 * agite * salut, 0.5 * salut + 0.04 * agite * salut - 0.1 * Math.exp(-t / 3) * (1 - salut), 0.1],
    crayon: f < FIN_IMPACT ? 6 : wobble(f, FIN_IMPACT, 16, 3, 5),
    chapeau: f < FIN_IMPACT ? [0.05, 6] : [0.16 * bump(f, FIN_IMPACT + 1, FIN_IMPACT + 8), 16 * bump(f, FIN_IMPACT + 1, FIN_IMPACT + 8)],
    pieds: 0,
  };
}

/** Caméra de la fin (9:16) : le bouton vers 71 % de la hauteur, son bord droit sous x = 930 (icônes). */
export function camFin(f: number): Cam {
  const c: Cam = { pos: [0.27, 4.45, 18.4], target: [0.27, 2.75, 0], fov: 30, bokeh: 1.6, focus: 18.4 };
  return shake(c, f, FIN_IMPACT, 0.14, 8, 9);
}

/** Éclats en blocs projetés au choc : ils partent sur les côtés (jamais devant le visage). */
const Eclats: React.FC<{ f: number; y: number }> = ({ f, y }) => {
  const t = f - FIN_IMPACT;
  if (t < 0 || t > 16) return null;
  const N = 14;
  return (
    <>
      {Array.from({ length: N }, (_, i) => {
        const cote = i % 2 ? 1 : -1;
        const v = 0.1 + random(`ecl:v:${i}`) * 0.13;
        const up = 0.2 + random(`ecl:u:${i}`) * 0.2;
        const x = cote * (1.75 + random(`ecl:x:${i}`) * 0.3 + v * t);
        const z = -0.5 + random(`ecl:z:${i}`) * 1.5;
        const yy = y - 0.2 + up * t - 0.015 * t * t;
        const s = Math.max(0, 0.24 * (1 - t / 16));
        const c = i % 3 === 0 ? PAL_B.blanc : i % 3 === 1 ? PAL_B.accent : PAL_B.papier;
        return (
          <Joint key={i} at={[x, yy, z]} rot={[t * 23 * cote, t * 31, 0]} scale={s / 0.2}>
            <Pave size={[0.2, 0.2, 0.2]} couleur={c} />
          </Joint>
        );
      })}
    </>
  );
};

/** Le gros bouton : 5 × 2 blocs jaunes posés dans un socle sombre. Chaque colonne s'enfonce à son tour. */
export const BoutonAbonne: React.FC<{ f: number }> = ({ f }) => {
  const n = LETTRES.length;
  const eclair = f >= FIN_IMPACT && f < FIN_IMPACT + 2;
  const dessusC = eclair ? '#FFF3B0' : '#FFD65C';
  const largeur = n * BLOC.l, profondeur = 2 * BLOC.p;
  return (
    <>
      <Pave size={[largeur + 2 * SOCLE.marge, SOCLE.h, profondeur + 2 * SOCLE.marge]} at={[0, SOCLE.h / 2, 0]} peau={texAplat('socle', SCHEMA_ENCRE.pieds, 40, 6, 0.1)} />
      {LETTRES.map((lettres, i) => {
        const e = enfonceBloc(f, i);
        const x = (i - (n - 1) / 2) * BLOC.l;
        const dessus = texBlocAplat(`bd${eclair ? 1 : 0}`, dessusC, JOINT, TW, TW);
        const cote = texBlocAplat('bc', PAL_B.accentSombre, '#B06C06', TW, TH);
        return [1, -1].map((rang) => (
          <Pave
            key={`${i}:${rang}`}
            size={[BLOC.l - BLOC.jeu, BLOC.h, BLOC.p - BLOC.jeu]}
            at={[x, SOCLE.h + BLOC.h / 2 - e, (rang * BLOC.p) / 2]}
            peau={{ pz: rang > 0 ? texBlocBouton(lettres, PAL_B.accent, PAL_B.encre, JOINT, TW, TH, eclair) : cote, py: dessus, px: cote, nx: cote, nz: cote, ny: cote }}
          />
        ));
      })}
    </>
  );
};

/** La scène 3D de la fin. */
export const FinScene: React.FC<{ f: number; width: number; height: number; sobre?: boolean }> = ({ f, width, height, sobre }) => {
  const dessus = SOCLE.h + BLOC.h - enfonceBloc(f, 2);
  return (
    <Studio
      width={width}
      height={height}
      cam={camFin(f)}
      shadowSize={5.5}
      shadowCenter={[0, 1.8, 0]}
      halo={{ at: [0.2, 2.9, -6], rayon: 6.5, force: 0.4 }}
      flaque={{ at: [0, 0, 0.6], rayon: 4.6, force: 0.12 }}
    >
      <BoutonAbonne f={f} />
      {f >= FIN_IMPACT ? <OmbreContact at={[0, dessus, 0.1]} rayon={1.25} force={0.42} /> : null}
      <Memo f={f} at={[0, dessus, 0.05]} yaw={-8} taille={TAILLE} pose={poseFin(f, sobre)} vivant={false} />
      <Eclats f={f} y={SOCLE.h + BLOC.h} />
    </Studio>
  );
};

/** Calque 2D de la fin, dessiné pour 1080 × 1920 : « À DEMAIN ! » qui claque au choc. */
export const FinTexte: React.FC<{ f: number }> = ({ f }) => {
  // le texte jaillit AU choc (pas avant : Mémo traverse l'image en tombant), puis vibre
  const s =
    kf(f, [
      [FIN_IMPACT - 1, 0],
      [FIN_IMPACT + 3, 1, E.outBack],
    ]) *
    (1 + 0.1 * wobble(f, FIN_IMPACT + 3, 1, 3, 7));
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 1920 }}>
      <div style={{ position: 'absolute', left: 0, width: 1000, top: 318, display: 'flex', justifyContent: 'center', transform: `rotate(-4deg) scale(${s})`, transformOrigin: '50% 60%' }}>
        <TexteBlocs texte="À DEMAIN !" px={14} couleur={(_c, i) => (i === 0 ? PAL_B.papier : PAL_B.accent)} contour={0.5} marches={3} couleurRelief={PAL_B.marqueSombre} />
      </div>
    </div>
  );
};

/** Fin de vidéo complète (3D + texte), à n'importe quelle taille 9:16. */
export const FinVideo: React.FC<{ f: number; width: number; sobre?: boolean }> = ({ f, width, sobre }) => {
  const height = Math.round((width * 16) / 9);
  return (
    <div style={{ position: 'relative', width, height, overflow: 'hidden' }}>
      <FinScene f={f} width={width} height={height} sobre={sobre} />
      <div style={{ position: 'absolute', left: 0, top: 0, transform: `scale(${width / 1080})`, transformOrigin: '0 0' }}>
        <FinTexte f={f} />
      </div>
    </div>
  );
};
