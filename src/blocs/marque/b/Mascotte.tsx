import React from 'react';
import { random } from 'remotion';
import { Joint, squash } from '../../kit/rig';
import type { V3 } from '../../kit/camera';
import { blinkAt, noise } from '../../../anim/motion';
import { PAL_B, Schema, SCHEMA_ENCRE } from './palette';
import { Pave } from './pave';
import { texCrayon, texKraft, texPage, texPageChiffre, texPageChiffreLueur, texReliure, texReliureDessus, texTranche, texVisage, texVisageLueur } from './textures';
import type { Bouche, EtatVisage, Expression } from './visage';

// Piste B — « Mémo », la mascotte de Bloc-Notes : un petit bloc de papier à spirale.
// Sa première page est son visage (dessiné au stylo bleu, avec la marge rose et les lignes du carnet),
// sa reliure lui sert de casquette (elle saute quand il sursaute), il garde un crayon derrière l'oreille,
// et il peut TOURNER SA PAGE pour changer de tête ou montrer le chiffre clé de la vidéo.
// Rig du kit (articulations `Joint`, écrasement `squash`) + pavés de papier mat (`Pave`) ;
// tout est une fonction pure de l'image `f`.
//
// Repère : pivot au sol sous le centre du corps, regarde +Z quand yaw = 0. Hauteur totale ≈ 1,2 bloc.

/** 1 pixel de texture = 1/16 de bloc. */
export const P = 1 / 16;
/** Dimensions utiles (en blocs, taille 1). */
export const MEMO = {
  largeur: 16 * P,
  /** dessus de la reliure */
  hauteur: 18 * P,
  /** hauteur du centre du visage */
  visage: 9 * P,
  /** dessus des anneaux */
  sommet: 19 * P,
};
/** Part de lueur de l'encre du visage (elle garde son bleu à l'ombre comme au soleil). */
const LUEUR = 0.28;

export type PoseMemo = {
  expr: Expression;
  bouche?: Bouche;
  /** 1 = yeux ouverts, 0 = fermés */
  clign: number;
  /** regard dans −1..1 : [x vers la droite de l'écran, y vers le haut] */
  regard: [number, number];
  /** joues de 2 × 2 px (logo, photo de profil) */
  jouesFortes?: boolean;
  /** hauteur du saut (les pieds suivent) */
  saut: number;
  /** étirement vertical à volume constant : 1 = normal, 1,15 = étiré, 0,8 = écrasé */
  etire: number;
  /** rotation du bloc en degrés : [x bascule en avant, y tourne, z penche] */
  penche: V3;
  /** décalage des mains par rapport à leur position de repos (gauche = −X, droite = +X) */
  mainG: V3;
  mainD: V3;
  /** balancement du crayon (degrés, suivi décalé) */
  crayon: number;
  /** écartement supplémentaire des pieds (écrasement) */
  pieds: number;
  /** la reliure se soulève comme un couvercle : [hauteur, ouverture en degrés] (sursaut, rebond) */
  chapeau: [number, number];
  /** page qui tourne : 0 = à plat, 1 = passée par-dessus la tête. Entre les deux, la feuille se soulève. */
  feuille: number;
  /** ce que montre la feuille qui s'en va (l'ancien visage) ; défaut : neutre */
  avant?: EtatVisage;
  /** si présent, la page du bloc montre ce nombre (chiffre clé) au lieu du visage */
  chiffre?: string;
};

export const REPOS: PoseMemo = {
  expr: 'neutre',
  clign: 1,
  regard: [0, 0],
  saut: 0,
  etire: 1,
  penche: [0, 0, 0],
  mainG: [0, 0, 0],
  mainD: [0, 0, 0],
  crayon: 0,
  pieds: 0,
  chapeau: [0, 0],
  feuille: 0,
};

/**
 * Petit mouvement de vie, sans aucune action : respiration (écrasement léger), clignements
 * irréguliers (parfois doubles), sauts de regard, balancement du corps, crayon et mains qui suivent.
 */
export function vieMemo(f: number, graine = 'memo'): PoseMemo {
  const resp = Math.sin((f / 76) * 2 * Math.PI);
  // clignements : un par cycle de ~2,8 s, placé au hasard, doublé une fois sur trois
  const CYCLE = 84;
  const k = Math.floor(f / CYCLE);
  let clign = 1;
  for (const kk of [k - 1, k]) {
    if (kk < 0) continue;
    const t0 = kk * CYCLE + 24 + Math.floor(random(`${graine}:c:${kk}`) * 44);
    clign = Math.min(clign, blinkAt(f, t0));
    if (random(`${graine}:d:${kk}`) > 0.66) clign = Math.min(clign, blinkAt(f, t0 + 9));
  }
  // regard : tenu ~1,5 s, puis saute (souvent vers la caméra)
  const seg = Math.floor((f + 17) / 44);
  const r = random(`${graine}:r:${seg}`);
  const regard: [number, number] = seg === 0 || r < 0.5 ? [0, 0] : r < 0.68 ? [1, 0] : r < 0.86 ? [-1, 0] : [0, 1];
  const balance = noise(`${graine}:b`, f / 50);
  return {
    ...REPOS,
    clign,
    regard,
    etire: 1 + 0.022 * resp,
    penche: [1.2 * noise(`${graine}:x`, f / 64), regard[0] * 5 + 2 * noise(`${graine}:y`, f / 70), 1.6 * balance],
    mainG: [0, 0.02 * resp + 0.012 * noise(`${graine}:mg`, f / 30), 0],
    mainD: [0, 0.02 * Math.sin(((f - 9) / 76) * 2 * Math.PI) + 0.012 * noise(`${graine}:md`, f / 30), 0],
    crayon: -2.5 * noise(`${graine}:b`, (f - 5) / 50) + 1.2 * resp,
  };
}

/**
 * Bouche qui parle : pendant chaque mot [début, fin] (en images, à lire dans le minutage de la voix),
 * la bouche change de forme toutes les 3 images ; entre les mots elle revient à celle de l'expression.
 */
export function boucheParole(f: number, mots: [number, number][], graine = 'parle'): Bouche | undefined {
  if (!mots.some(([a, b]) => f >= a && f < b)) return undefined;
  const FORMES: Bouche[] = ['ouverte', 'o', 'grande', 'plate', 'ouverte', 'sourire'];
  return FORMES[Math.floor(random(`${graine}:${Math.floor(f / 3)}`) * FORMES.length)];
}

export type MemoProps = {
  /** numéro d'image (local) */
  f: number;
  at?: V3;
  /** rotation autour de Y en degrés (0 = regarde +Z) */
  yaw?: number;
  taille?: number;
  /** pose imposée (ce qui n'est pas précisé vient du mouvement de vie) */
  pose?: Partial<PoseMemo>;
  /** false = aucune vie ajoutée (pose exacte) */
  vivant?: boolean;
  graine?: string;
  schema?: Schema;
  /** affiche les mains (moufles de papier) : oui pour jouer, non pour le logo */
  mains?: boolean;
  /** crayon derrière l'oreille */
  crayon?: boolean;
};

/** Dimensions du bloc de papier, en pixels. */
const CW = 16, CH = 14, CD = 12;
/** Abscisses des 5 anneaux (pixels, depuis le centre). */
const ANNEAUX = [-6, -3, 0, 3, 6];

export const Memo: React.FC<MemoProps> = ({ f, at = [0, 0, 0], yaw = 0, taille = 1, pose, vivant = true, graine = 'memo', schema: s = SCHEMA_ENCRE, mains = true, crayon = true }) => {
  const v = vivant ? vieMemo(f, graine) : REPOS;
  const p: PoseMemo = { ...v, ...pose };
  if (pose?.etire !== undefined) p.etire = pose.etire * v.etire;
  if (pose?.penche) p.penche = [pose.penche[0] + v.penche[0] * 0.5, pose.penche[1] + v.penche[1] * 0.5, pose.penche[2] + v.penche[2] * 0.5];
  const etat: EtatVisage = { expr: p.expr, clign: p.clign, regard: p.regard, bouche: p.bouche, jouesFortes: p.jouesFortes };
  const page = p.chiffre ? { map: texPageChiffre(s, p.chiffre), lueur: texPageChiffreLueur(s, p.chiffre), force: LUEUR } : { map: texVisage(s, etat), lueur: texVisageLueur(s, etat), force: LUEUR };
  const tranche = texTranche(s, CD, CH);
  const kraft = texKraft(CW, CH);
  const haut = CH * P; // dessus du papier, dans le repère du corps
  const avant = (CD / 2) * P; // face avant
  const ecrase = Math.max(0, 1 - p.etire);
  const larg = 1 / Math.sqrt(Math.max(0.05, p.etire)); // le corps s'élargit quand il s'écrase : les mains s'écartent
  const tourne = p.feuille > 0.001 && p.feuille < 0.999;
  const feuilleAvant = p.avant ?? { expr: 'neutre' as Expression };
  return (
    <Joint at={at} rot={[0, yaw, 0]} scale={taille}>
      <Joint at={[0, p.saut, 0]}>
        {/* pieds */}
        {[-1, 1].map((sx) => (
          <Pave key={sx} size={[4 * P, 2 * P, 6 * P]} at={[sx * (4 * P + p.pieds + ecrase * 0.12), P, P]} couleur={s.pieds} />
        ))}
        {/* corps : pivot à la base, pour s'écraser sur le sol */}
        <Joint at={[0, 2 * P, 0]} rot={p.penche} scale={squash(p.etire)}>
          <Pave size={[CW * P, CH * P, CD * P]} at={[0, haut / 2, 0]} peau={{ pz: page, nz: kraft, ny: kraft, px: tranche, nx: tranche, py: texPage(s, CW, CD) }} />
          {/* les trous de la spirale, percés dans la page juste sous la reliure */}
          {ANNEAUX.map((x) => (
            <Pave key={x} size={[P, P, 0.2 * P]} at={[x * P, haut - 1.5 * P, avant]} couleur={s.reliureOmbre} ombre={false} reflet={0} />
          ))}
          {/* feuille qui tourne : charnière sous les anneaux, elle se soulève par le bas et passe par-dessus la tête */}
          {tourne ? (
            <Joint at={[0, haut - P, avant + 0.02]} rot={[-p.feuille * 205, 0, 0]}>
              <Pave
                size={[CW * P, (CH - 1) * P, 0.3 * P]}
                at={[0, -((CH - 1) / 2) * P, 0.15 * P]}
                peau={{ pz: { map: texVisage(s, feuilleAvant), lueur: texVisageLueur(s, feuilleAvant), force: LUEUR }, nz: texPage(s, CW, CH), px: texPage(s, 1, CH), nx: texPage(s, 1, CH), py: texPage(s, CW, 1), ny: texPage(s, CW, 1) }}
              />
            </Joint>
          ) : null}
          {/* reliure + anneaux : un couvercle articulé à l'arrière, qui peut se soulever */}
          <Joint at={[0, haut + p.chapeau[0], -avant]} rot={[-p.chapeau[1], 0, 0]}>
            <Joint at={[0, 0, avant]}>
              <Pave
                size={[CW * P, 2 * P, CD * P]}
                at={[0, P, 0]}
                peau={{ pz: texReliure(s, CW, 2), nz: texReliure(s, CW, 2), px: texReliure(s, CD, 2), nx: texReliure(s, CD, 2), py: texReliureDessus(s, CW, CD), ny: texReliure(s, CW, CD) }}
              />
              {ANNEAUX.map((x) => (
                <React.Fragment key={x}>
                  {/* le fil passe par-dessus la reliure et redescend devant, jusqu'au trou */}
                  <Pave size={[P, 3.5 * P, 0.7 * P]} at={[x * P, 0.75 * P, avant + 0.35 * P]} couleur={s.anneau} reflet={0.3} />
                  <Pave size={[P, 0.5 * P, 2.2 * P]} at={[x * P, 2.25 * P, avant - 0.75 * P]} couleur={s.anneau} reflet={0.3} />
                </React.Fragment>
              ))}
            </Joint>
          </Joint>
          {/* crayon derrière l'oreille : court, le long du côté droit, pointe en l'air, gomme en bas */}
          {crayon ? (
            <Joint at={[9.15 * P, 8.6 * P, -1.5 * P]} rot={[5, 0, -5 + p.crayon]}>
              <Pave size={[2 * P, 1.7 * P, 2 * P]} at={[0, -5.35 * P, 0]} couleur={PAL_B.gomme} />
              <Pave size={[2.3 * P, 1 * P, 2.3 * P]} at={[0, -4 * P, 0]} couleur={PAL_B.metal} reflet={0.3} />
              <Pave size={[2 * P, 7.5 * P, 2 * P]} at={[0, 0.25 * P, 0]} peau={texCrayon(s)} />
              <Pave size={[1.5 * P, 1.5 * P, 1.5 * P]} at={[0, 4.75 * P, 0]} couleur="#E9C79A" />
              <Pave size={[0.8 * P, 1.1 * P, 0.8 * P]} at={[0, 6.05 * P, 0]} couleur={s.reliure[0]} />
            </Joint>
          ) : null}
        </Joint>
        {/* mains flottantes : moufles de papier (un pouce d'un pixel, un poignet bleu) */}
        {mains
          ? ([-1, 1] as const).map((sx) => {
              const d = sx < 0 ? p.mainG : p.mainD;
              return (
                <Joint key={sx} at={[sx * (11.5 * P * larg) + d[0], 6 * P * p.etire + d[1], 3 * P + d[2]]} rot={[0, 0, -sx * (6 + 30 * Math.min(1, Math.max(0, d[1]) / 0.4))]}>
                  <Pave size={[4 * P, 4 * P, 3 * P]} couleur={s.mains} />
                  <Pave size={[P, 2 * P, 2 * P]} at={[-sx * 2.5 * P, 0.5 * P, 0.5 * P]} couleur={s.mains} />
                  <Pave size={[4.2 * P, P, 3.2 * P]} at={[0, -2.5 * P, 0]} couleur={PAL_B.marque} />
                </Joint>
              );
            })
          : null}
      </Joint>
    </Joint>
  );
};
