import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { versEcran } from '../../../marque';
import { FUSEE, Fusee, LOOKS_SITE, Paratonnerres, Pinces, SolPasDeTir, TourOmbilicale } from '../../decors/index';
import type { EtatFusee } from '../../decors/index';
import { Flamme } from '../../objets/index';
import { POSITIONS_DEFAUT } from '../../habillage/index';
import type { PositionNom } from '../../habillage/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { ECART_PINCES, FUSEE_C3, SOL_C3, cam, camEntre, entre, lineaire } from './commun';

// S08 — L08 « Mais si un moteur démarre mal, la fusée part de travers. Alors tu la retiens avec des pinces,
//            qui ne la lâchent que quand tout pousse à fond. »
// 1re prise (le gag) : base de trois quarts, les bras de la tour se replient (retrait 1) ; mise à feu, la tuyère 2
//   toussote sur « moteur » ; sur « part » la caméra recule d'un coup et la fusée bascule vers −X sur « travers ».
// Rebobinage (12 images) : l'image REJOUE la 1re prise à l'envers en accéléré (teinte froide, lignes de balayage,
//   léger sautillement, double flèche ◀◀), sans aucun flash, et retombe sur la base propre, moteurs éteints.
// 2e prise : les pinces jaillissent de la table sur « retiens », se referment sur la jupe avec un clac sur « pinces »,
//   la poussée monte (flamme pleine dans le déflecteur, la fusée vibre mais tient), les pinces s'ouvrent en grand sur
//   « fond » et la fusée se soulève à peine.

const S = SHOTS.S08;
const MOTEUR = motDe('L08', 'moteur');
const PART = motDe('L08', 'part');
const TRAVERS = motDe('L08', 'travers');
const ALORS = motDe('L08', 'Alors');
const RETIENS = motDe('L08', 'retiens');
const PINCES = motDe('L08', 'pinces');
const LACHENT = motDe('L08', 'lâchent');
const POUSSE = motDe('L08', 'pousse');
const FOND = motDe('L08', 'fond');

/** rebobinage : de REW_A à REW_B, l'image recule jusqu'à REW_CIBLE (avant la mise à feu) */
const REW_A = ALORS - 3;
const REW_B = REW_A + 12;
const REW_CIBLE = MOTEUR - 14;
/** clac des pinces sur la jupe */
const CLAC = PINCES + 2;
export const T08 = { moteur: MOTEUR, part: PART, travers: TRAVERS, alors: ALORS, retiens: RETIENS, pinces: PINCES, lachent: LACHENT, pousse: POUSSE, fond: FOND, rewA: REW_A, rewB: REW_B, clac: CLAC };

type EtatS08 = {
  fs: number;
  fusee: EtatFusee;
  retrait: number;
  moteurs: number;
  flammeDefl: number;
  flammeLibre: number;
  toussote: number;
  pincesSortie: number;
  ferme: number;
  ouvre: number;
  cam: Cam;
};

const BASE: Cam = cam([11, 6, 17], [-1.2, 1.1, -10], 50);
const LARGE: Cam = cam([18, 26, 82], [-12, 25, -12], 50);

/** 1re prise (le gag) ; `fs` = image (globale) de la prise rejouée */
function prise1(fs: number): EtatS08 {
  const bascule = Math.pow(lineaire(fs, PART, TRAVERS + 12), 2);
  const libre = entre(fs, PART - 2, PART + 6);
  const allume = entre(fs, MOTEUR - 8, MOTEUR + 3);
  return {
    fs,
    fusee: { f: fs, tremble: 0.4 * allume * (1 - 0.5 * bascule), bascule },
    retrait: entre(fs, S.from + 1, S.from + 15),
    moteurs: allume,
    flammeDefl: 0.55 * allume * (1 - libre),
    flammeLibre: 0.45 * libre,
    toussote: fs >= MOTEUR - 2 ? 1 : 0,
    pincesSortie: 0,
    ferme: 0,
    ouvre: 0,
    cam: camEntre(BASE, LARGE, entre(fs, PART - 5, PART + 7)),
  };
}

/** 2e prise : les pinces tiennent la fusée pendant que la poussée monte */
function prise2(f: number): EtatS08 {
  const pousse = entre(f, CLAC + 4, POUSSE);
  const ouvre = entre(f, FOND - 3, FOND + 5);
  const libere = entre(f, FOND + 1, S.to + 6);
  const tremble = (0.1 * entre(f, CLAC + 2, CLAC + 8) + 0.35 * pousse) * (1 - 0.6 * ouvre);
  // la caméra suit un peu la poussée (petite secousse, déterministe)
  const sec = 0.05 * pousse * Math.sin(f * 0.9);
  const base = camEntre(BASE, cam([9.5, 6.4, 15], [-1.2, 1.4, -10], 50), entre(f, REW_B, S.to));
  return {
    fs: f,
    fusee: { f, tremble, decolle: 0.075 * libere },
    retrait: 1,
    moteurs: entre(f, CLAC + 2, CLAC + 12),
    flammeDefl: entre(f, CLAC + 3, CLAC + 10) * (0.35 + 0.65 * pousse),
    flammeLibre: 0,
    toussote: 0,
    pincesSortie: entre(f, RETIENS - 3, RETIENS + 5),
    ferme: entre(f, PINCES - 5, CLAC),
    ouvre,
    cam: { ...base, pos: [base.pos[0] + sec, base.pos[1] + sec * 0.6, base.pos[2]] },
  };
}

/** progression du rebobinage 0…1 (0 hors rebobinage) */
export const rembobine = (f: number) => (f >= REW_A && f < REW_B ? (f - REW_A) / (REW_B - REW_A) : 0);

export function etatS08(f: number): EtatS08 {
  if (f < REW_A) return prise1(f);
  if (f < REW_B) {
    const u = (f - REW_A) / (REW_B - REW_A);
    const k = u * u * (3 - 2 * u);
    return prise1(Math.round(REW_A - (REW_A - REW_CIBLE) * k));
  }
  return prise2(f);
}
export const camS08 = (f: number): Cam => etatS08(f).cam;

/** pince visée par l'étiquette « BRAS DE MAINTIEN » (pince +X, à mi-hauteur) */
const PINCE_VISEE: V3 = [5.3, 2.2, -9.4];
export const POSITION_PINCES_C3 = (f: number): PositionNom => {
  const p = versEcran(camS08(Math.max(f, REW_B)), PINCE_VISEE);
  return { ...POSITIONS_DEFAUT.pinces, pointe: { x: p.x, y: p.y - 30 } };
};

/** Les pinces jaillissent de la table : échelle verticale autour de y = 0, avec un petit dépassement. */
const SortiePinces: React.FC<{ s: number; children: React.ReactNode }> = ({ s, children }) => {
  if (s < 0.06) return null;
  const k = s < 1 ? s + 0.18 * Math.sin(Math.PI * s) : 1;
  return <group scale={[1, k, 1]}>{children}</group>;
};

/** Pinces écartées de ECART_PINCES autour de l'axe de la fusée (anti-clignotement bec / jupe, voir commun.ts). */
export const AutourAxe: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <group position={[FUSEE.x, 0, FUSEE.z]}>
    <group scale={[ECART_PINCES, 1, ECART_PINCES]}>
      <group position={[-FUSEE.x, 0, -FUSEE.z]}>{children}</group>
    </group>
  </group>
);

/** Calque du rebobinage : teinte froide, lignes de balayage qui défilent, double flèche ◀◀ (dessinée, pas de texte). */
export const CalqueRembobinage: React.FC<{ f: number }> = ({ f }) => {
  const u = rembobine(f);
  if (u <= 0) return null;
  const a = Math.sin(Math.PI * Math.min(1, u * 1.15));
  const decale = ((f - REW_A) * 37) % 24;
  const tri = (x: number) => (
    <div style={{ position: 'absolute', left: x, top: 0, width: 0, height: 0, borderTop: '46px solid transparent', borderBottom: '46px solid transparent', borderRight: '70px solid rgba(232,238,246,0.92)' }} />
  );
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <AbsoluteFill style={{ background: '#2a4f86', mixBlendMode: 'color', opacity: 0.55 * a }} />
      <AbsoluteFill style={{ background: '#0d1830', opacity: 0.18 * a }} />
      <AbsoluteFill style={{ backgroundImage: 'repeating-linear-gradient(0deg, rgba(10,20,40,0.32) 0px, rgba(10,20,40,0.32) 3px, transparent 3px, transparent 24px)', backgroundPositionY: decale, opacity: a }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 640 + ((f * 53) % 300), height: 26, background: 'rgba(200,215,235,0.16)', opacity: a }} />
      <div style={{ position: 'absolute', left: 120, top: 560, width: 150, height: 92, opacity: a, filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.5))' }}>
        {tri(0)}
        {tri(66)}
      </div>
    </AbsoluteFill>
  );
};

export const PlanS08: React.FC<{ f: number }> = ({ f }) => {
  const e = etatS08(f);
  const u = rembobine(f);
  const saut = u > 0 ? 7 * Math.sin(f * 4.1) : 0;
  return (
    <AbsoluteFill style={{ background: '#9fc2e4' }}>
      <AbsoluteFill style={{ transform: `translateY(${saut}px)` }}>
        <Stage width={W} height={H} cam={e.cam} look={LOOKS_SITE.jour} shadowSize={60} shadowCenter={[-6, 4, -10]} frame={e.fs}>
          <SolPasDeTir f={e.fs} {...SOL_C3} look="jour" sansOcean />
          <Fusee f={e.fs} etat={e.fusee} {...FUSEE_C3} moteurs={e.moteurs} />
          <TourOmbilicale f={e.fs} monte={1} bras={1} retrait={e.retrait} etat={e.fusee} />
          <Paratonnerres f={e.fs} sortie={1} />
          <SortiePinces s={e.pincesSortie}>
            <AutourAxe>
              <Pinces f={e.fs} ferme={e.ferme} ouvre={e.ouvre} etat={e.fusee} />
            </AutourAxe>
          </SortiePinces>
          {e.flammeDefl > 0.01 ? <Flamme f={e.fs} etat={e.fusee} force={e.flammeDefl} mode="deflecteur" toussote={e.toussote} /> : null}
          {e.flammeLibre > 0.01 ? <Flamme f={e.fs} etat={e.fusee} force={e.flammeLibre} mode="libre" toussote={e.toussote} lumiere={false} /> : null}
        </Stage>
      </AbsoluteFill>
      <CalqueRembobinage f={f} />
    </AbsoluteFill>
  );
};
