import React from 'react';
import type { V3 } from '../../kit/camera';
import { BlocC, BlocT, G, Panache, texPlaque, ton, versMonde } from './outils';

// Petit bateau à moteur (3 × 1,2) : coque blanche à liston rouge, pont d'acajou, pare-brise, hors-bord,
// fanion, pilote à casquette. Nez levé, il tape sur l'eau ; sillage en V et gerbe d'étrave en petits cubes.
// Origine : à la flottaison, au milieu. La proue regarde +X à lacet 0.

const BLANC = '#efeadb', ROUGE = '#c3291f', ACAJOU = '#9a5a2e', NOIR = '#26282c', VITRE = '#8fc3d6';

export const BATEAU = { longueur: 3, largeur: 1.2, hauteur: 1.25 };
export const REPERES_BATEAU = { proue: [1.5, 0.45, 0] as V3, poupe: [-1.5, 0.3, 0] as V3, pilote: [-0.35, 0.95, 0] as V3 };

export type PropsBateau = {
  /** point à la flottaison, au milieu */
  position?: V3;
  /** 0 = la proue vers +X ; 90 = vers −Z */
  lacet?: number;
  /** image courante : il tape sur l'eau, le sillage défile */
  f?: number;
  /** allure 0…1 : 0 = à l'arrêt (il danse), 1 = plein gaz (nez levé, grand sillage) */
  allure?: number;
  pilote?: boolean;
  echelle?: number;
  graine?: number;
};

export const Bateau: React.FC<PropsBateau> = ({ position = [0, 0, 0], lacet = 0, f = 0, allure = 1, pilote = true, echelle = 1, graine = 0 }) => {
  const a = Math.max(0, Math.min(1, allure));
  const tape = Math.abs(Math.sin(f * 0.42 + graine));
  const nez = 2 + 6 * a + 3.5 * a * tape + 1.5 * Math.sin(f * 0.11 + graine);
  const y = 0.02 + 0.05 * a * tape + 0.03 * Math.sin(f * 0.13 + graine);
  const roulis = 3 * Math.sin(f * 0.17 + graine) * (1 - 0.5 * a);
  const coque = texPlaque('bateau', 24, 4, BLANC, { bruit: 0.03, dessin: (_x, yy) => (yy === 1 ? ROUGE : null) });
  const pont = texPlaque('pontBateau', 20, 8, ACAJOU, { bruit: 0.08, pasY: 2, joint: ton(ACAJOU, 0.78) });
  const ecume = ['#f6f9f8', '#dcecee', '#ffffff'];
  return (
    <G at={position} rot={[0, lacet, 0]} scale={echelle}>
      <G at={[-0.5, y, 0]} rot={[roulis, 0, nez]}>
        <group position={[0.5, 0, 0]}>
          {/* coque : trois gradins vers la proue, carène rouge sombre */}
          <BlocT at={[-0.35, 0.2, 0]} size={[2.3, 0.5, 1.2]} t={coque} />
          <BlocC at={[1.0, 0.24, 0]} size={[0.44, 0.42, 0.9]} c={BLANC} />
          <BlocC at={[1.33, 0.29, 0]} size={[0.26, 0.32, 0.5]} c={BLANC} />
          <BlocC at={[-0.2, -0.1, 0]} size={[2.4, 0.14, 0.9]} c={ton(ROUGE, 0.75)} />
          <BlocT at={[0.55, 0.46, 0]} size={[1.2, 0.04, 1.1]} t={pont} />
          <BlocC at={[-0.9, 0.3, 0]} size={[1.1, 0.06, 0.96]} c={ton(ACAJOU, 0.8)} ombre={false} />
          {/* pare-brise, volant, banquette */}
          <BlocC at={[0.02, 0.68, 0]} size={[0.06, 0.4, 1.0]} c={VITRE} rugosite={0.2} />
          <BlocC at={[0.02, 0.9, 0]} size={[0.08, 0.05, 1.04]} c={BLANC} />
          <BlocC at={[-0.12, 0.6, 0.2]} size={[0.05, 0.2, 0.2]} c={NOIR} />
          <BlocC at={[-0.7, 0.42, 0]} size={[0.3, 0.26, 0.9]} c={ROUGE} />
          {/* hors-bord et fanion */}
          <BlocC at={[-1.56, 0.5, 0]} size={[0.3, 0.42, 0.34]} c={NOIR} />
          <BlocC at={[-1.6, 0.1, 0]} size={[0.12, 0.5, 0.12]} c="#55585e" />
          <BlocC at={[1.3, 0.62, 0]} size={[0.04, 0.36, 0.04]} c={BLANC} />
          <G at={[1.28, 0.74, 0]} rot={[0, 14 * Math.sin(f * 0.7), 0]}>
            <BlocC at={[-0.14, 0, 0]} size={[0.26, 0.16, 0.03]} c={ROUGE} />
          </G>
          {pilote ? (
            <G at={[-0.4, 0.42, 0.2]} rot={[0, 0, -4 - 3 * a * tape]}>
              <BlocC at={[0, 0.2, 0]} size={[0.26, 0.4, 0.36]} c="#2f4f7a" />
              <BlocC at={[0.02, 0.54, 0]} size={[0.3, 0.3, 0.3]} c="#e0ab84" />
              <BlocC at={[0.03, 0.72, 0]} size={[0.34, 0.1, 0.34]} c={BLANC} />
              <BlocC at={[0.2, 0.68, 0]} size={[0.14, 0.04, 0.3]} c={NOIR} />
              <BlocC at={[0.2, 0.3, 0]} size={[0.3, 0.1, 0.1]} c="#2f4f7a" />
            </G>
          ) : null}
        </group>
      </G>
      {/* sillage : deux moustaches qui s'écartent, remous du moteur, gerbe sous l'étrave */}
      {a > 0.02 ? (
        <>
          {[-1, 1].map((s) => (
            <Panache key={s} f={f} origine={[0.7, 0.04, s * 0.45]} n={12} vie={34} vitesse={[-3.4, 0.5, s * 1.25]} disperse={[0.4, 0.35, 0.25]} pesanteur={1.2} taille={[0.2, 0.09]} couleurs={ecume} graine={graine + 3 + s} debit={a} sol={-0.05} />
          ))}
          <Panache f={f} origine={[-1.7, 0.03, 0]} etendue={[0.1, 0, 0.2]} n={14} vie={40} vitesse={[-3.0, 0.2, 0]} disperse={[0.5, 0.25, 0.5]} taille={[0.26, 0.08]} couleurs={ecume} graine={graine + 7} debit={a} />
          <Panache f={f} origine={[1.0, 0.1, 0]} n={7} vie={16} vitesse={[-0.6, 1.9, 0]} disperse={[0.6, 0.6, 1.4]} pesanteur={7} taille={[0.12, 0.1]} couleurs={ecume} graine={graine + 11} debit={a * tape} sol={-0.05} />
        </>
      ) : null}
    </G>
  );
};

/** Point du repère du bateau → point du monde (sans le tangage). */
export const pointBateau = (local: V3, position: V3 = [0, 0, 0], lacet = 0, echelle = 1): V3 => versMonde(local, position, lacet, echelle);
