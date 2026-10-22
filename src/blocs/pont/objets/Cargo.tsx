import React from 'react';
import type { V3 } from '../../kit/camera';
import { hash2 } from '../../kit/noise';
import { B, Grid } from '../../kit/voxel';
import { VoxelWorld } from '../../kit/World';
import type { EauStyle } from '../../kit/matieres';
import { BlocC, BlocT, G, Panache, Segment, texPlaque, ton, versMonde } from './outils';
import { BlocGranit } from './BlocGranit';

// Cargo des années 1960 (34 × 8) : coque sombre à ligne de flottaison rouge, étrave en gradins, château blanc
// à l'arrière, cheminée rouge qui fume en petits cubes, deux mâts de charge, et le pont couvert de blocs de
// granit NUMÉROTÉS. Il tangue et roule sur la houle ; écume à l'étrave et sillage.
// Origine : à la flottaison, au milieu du navire. La proue regarde +X à lacet 0.

const COQUE = '#27323f', ROUGE = '#a8392b', BLANC = '#e6e1d3', PONT = '#6f6457', VITRE = '#22303c', CHEMINEE = '#bb3f2c', NOIR = '#22252a', MAT = '#cfc6ad';

export const CARGO = { longueur: 34, largeur: 8, francBord: 2.6, tirant: 1.4, hauteur: 9.6 };
/** Repères dans le repère du cargo (à convertir avec `pointCargo`). */
export const REPERES_CARGO = {
  proue: [17, 2.6, 0] as V3,
  poupe: [-17, 2.6, 0] as V3,
  /** bouche de la cheminée */
  cheminee: [-11.2, 9.6, 0] as V3,
  /** milieu de la cargaison, au niveau du pont */
  cargaison: [2.4, 2.6, 0] as V3,
  passerelle: [-9.2, 7.6, 0] as V3,
};

/** Houle : tangage, roulis (degrés) et pilonnement (unités) du cargo à l'image f. */
export function houleCargo(f: number, force = 1, graine = 0): { tangage: number; roulis: number; pilonne: number } {
  const g = graine * 1.9;
  return {
    tangage: force * (1.5 * Math.sin(f * 0.062 + g) + 0.5 * Math.sin(f * 0.13 + g * 2)),
    roulis: force * (2.2 * Math.sin(f * 0.047 + 1 + g) + 0.6 * Math.sin(f * 0.11 + g)),
    pilonne: force * (0.2 * Math.sin(f * 0.062 + 1.2 + g)),
  };
}

export type PropsCargo = {
  /** point à la flottaison, au milieu du navire */
  position?: V3;
  /** 0 = la proue vers +X ; 90 = vers −Z */
  lacet?: number;
  /** image courante : houle, fumée, écume */
  f?: number;
  /** force de la houle (1 ; 0 = immobile) */
  houle?: number;
  /** fumée de la cheminée (1 ; 0 = aucune) */
  fumee?: number;
  /** écume d'étrave et sillage (1 ; 0 = à l'arrêt) */
  ecume?: number;
  /** 0…1 : part de la cargaison chargée (les blocs se posent un à un, du fond vers le haut) */
  charge?: number;
  /** numéro du premier bloc (défaut 1) */
  premierNumero?: number;
  /** `'loin'` : sans hublots ni numéros sur les blocs du dessous (vignette, globe) */
  detail?: 'pres' | 'loin';
  echelle?: number;
  graine?: number;
};

// ——— plan de chargement : deux cales, piles en gradins ———
type Place = { p: V3; rang: number };
const PLACES: Place[] = (() => {
  const l: Place[] = [];
  const cales = [-5.6, 3.8];
  cales.forEach((x0, c) => {
    for (let ix = 0; ix < 3; ix++)
      for (let iz = 0; iz < 5; iz++) {
        const haut = 1 + Math.floor(hash2(ix + c * 5, iz, 981) * 2.6) - (iz === 0 || iz === 4 ? (hash2(ix, c, 982) > 0.4 ? 1 : 0) : 0);
        for (let iy = 0; iy < Math.max(1, haut); iy++) {
          const dx = (hash2(ix, iz + iy * 3, 983 + c) - 0.5) * 0.08;
          l.push({ p: [x0 + ix * 2.12 + dx, iy * 1.0, (iz - 2) * 1.12], rang: iy * 100 + c * 40 + ix * 7 + iz });
        }
      }
  });
  return l.sort((a, b) => a.rang - b.rang);
})();
/** Nombre de blocs que porte le cargo plein. */
export const BLOCS_CARGO = PLACES.length;

export const Cargo: React.FC<PropsCargo> = ({ position = [0, 0, 0], lacet = 0, f = 0, houle = 1, fumee = 1, ecume = 1, charge = 1, premierNumero = 1, detail = 'pres', echelle = 1, graine = 0 }) => {
  const h = houleCargo(f, houle, graine);
  const FB = CARGO.francBord;
  const tole = (l: number) => texPlaque(`coque${Math.round(l * 4)}`, Math.max(4, Math.round(l * 4)), 12, COQUE, { bruit: 0.05, pasX: 12, pasY: 6, joint: ton(COQUE, 0.84) });
  const blanc = (l: number, ht: number, vitres: boolean) =>
    texPlaque(`chateau${l}:${ht}:${vitres}`, Math.round(l * 5), Math.round(ht * 5), BLANC, {
      bruit: 0.03,
      dessin: (x, y) => (vitres && y >= 3 && y <= 5 && x % 4 !== 3 && x > 0 && x < Math.round(l * 5) - 1 ? VITRE : y === 0 ? ton(BLANC, 0.82) : null),
    });
  const pontTex = texPlaque('pontCargo', 104, 28, PONT, { bruit: 0.06, pasY: 4, joint: ton(PONT, 0.86) });
  // tronçons de coque : [x0, x1, largeur, relèvement du pont]
  const troncons: [number, number, number, number][] = [
    [-17, -15, 6.4, 0.5], [-15, 11, 8, 0], [11, 13, 6.6, 0.3], [13, 14.8, 4.8, 0.6], [14.8, 16.2, 2.8, 0.9], [16.2, 17, 1.1, 1.1],
  ];
  const n = Math.round(Math.min(1, Math.max(0, charge)) * PLACES.length);
  const chargeF = Math.min(1, Math.max(0, charge)) * PLACES.length;
  return (
    <G at={position} rot={[0, lacet, 0]} scale={echelle}>
      <G at={[0, h.pilonne, 0]} rot={[h.roulis, 0, h.tangage]}>
        {troncons.map(([x0, x1, lg, rel], i) => (
          <React.Fragment key={i}>
            {/* œuvres mortes (sombres), bande rouge de flottaison, carène */}
            <BlocT at={[(x0 + x1) / 2, (FB + rel) / 2 + 0.25, 0]} size={[x1 - x0, FB + rel - 0.5, lg]} t={tole(x1 - x0)} />
            <BlocC at={[(x0 + x1) / 2, -0.2, 0]} size={[x1 - x0 + 0.02, 1.4, lg + 0.04]} c={ROUGE} />
            <BlocC at={[(x0 + x1) / 2, -1.15, 0]} size={[x1 - x0, 0.5, lg * 0.8]} c={ton(ROUGE, 0.8)} />
            {/* liston blanc et pavois */}
            <BlocC at={[(x0 + x1) / 2, FB + rel - 0.08, 0]} size={[x1 - x0 + 0.03, 0.14, lg + 0.06]} c={BLANC} />
            {[-1, 1].map((s) => (
              <BlocC key={s} at={[(x0 + x1) / 2, FB + rel + 0.28, s * (lg / 2 - 0.08)]} size={[x1 - x0, 0.56, 0.16]} c={ton(COQUE, 1.15)} />
            ))}
          </React.Fragment>
        ))}
        <BlocT at={[-2, FB + 0.01, 0]} size={[26, 0.04, 7.7]} t={pontTex} ombre={false} />
        {/* ancre et écubier, nom du navire en pavé clair */}
        {[-1, 1].map((s) => (
          <React.Fragment key={s}>
            <BlocC at={[13.8, 2.2, s * 2.42]} size={[0.5, 0.7, 0.08]} c={NOIR} />
            <BlocC at={[-15.9, 2.1, s * 3.22]} size={[1.4, 0.3, 0.06]} c={BLANC} />
            {detail === 'pres' ? [-12, -9, -6, -3, 0, 3, 6, 9].map((x) => <BlocC key={x} at={[x, 1.75, s * 4.01]} size={[0.34, 0.34, 0.04]} c={VITRE} ombre={false} />) : null}
          </React.Fragment>
        ))}
        {/* gaillard d'avant : treuil */}
        <BlocC at={[13.4, FB + 0.95, 0]} size={[1.0, 0.6, 1.6]} c={NOIR} />
        <BlocC at={[15.2, FB + 1.25, 0]} size={[0.3, 0.7, 0.3]} c={MAT} />

        {/* château arrière : trois niveaux en retrait, bandes de vitres, passerelle débordante */}
        <BlocT at={[-11.4, FB + 1.15, 0]} size={[6.2, 2.3, 6.8]} t={blanc(6.2, 2.3, true)} />
        <BlocT at={[-11.2, FB + 3.15, 0]} size={[5.2, 1.7, 5.6]} t={blanc(5.2, 1.7, true)} />
        <BlocT at={[-10.4, FB + 4.75, 0]} size={[3.4, 1.5, 7.4]} t={blanc(3.4, 1.5, true)} />
        <BlocC at={[-10.4, FB + 5.56, 0]} size={[3.7, 0.14, 7.7]} c={ton(BLANC, 0.86)} />
        <BlocC at={[-8.65, FB + 4.85, 0]} size={[0.06, 0.7, 6.6]} c={VITRE} ombre={false} />
        {/* canots de sauvetage orange (accent) */}
        {[-1, 1].map((s) => (
          <React.Fragment key={s}>
            <BlocC at={[-12.4, FB + 4.35, s * 2.2]} size={[2.0, 0.55, 0.8]} c="#e08a2c" />
            <BlocC at={[-12.4, FB + 4.68, s * 2.2]} size={[1.6, 0.14, 0.6]} c={BLANC} />
          </React.Fragment>
        ))}
        {/* cheminée : rouge, anneau blanc, tête noire, légèrement penchée vers l'arrière */}
        <G at={[-11.6, FB + 4.0, 0]} rot={[0, 0, 7]}>
          <BlocC at={[0, 1.5, 0]} size={[1.9, 3.0, 1.7]} c={CHEMINEE} />
          <BlocC at={[0, 2.25, 0]} size={[1.94, 0.4, 1.74]} c={BLANC} />
          <BlocC at={[0, 2.95, 0]} size={[2.0, 0.6, 1.8]} c={NOIR} />
        </G>
        {fumee > 0 ? (
          <Panache f={f} origine={[-12.0, FB + 7.3, 0]} n={13} vie={78} vitesse={[-2.3, 2.0, 0.35]} disperse={[0.5, 0.45, 0.5]} frein={0.25} taille={[0.55, 2.3]} couleurs={['#d9d6cf', '#c4c1bb', '#ebe8e2', '#aeaba6']} graine={graine + 3} debit={fumee} opacite={0.93} />
        ) : null}

        {/* mâts de charge : un entre les deux cales, un à l'avant ; cornes et haubans */}
        {[1.0, 10.4].map((x, i) => (
          <React.Fragment key={x}>
            <BlocC at={[x, FB + 3.2, 0]} size={[0.34, 6.4, 0.34]} c={MAT} />
            <BlocC at={[x, FB + 5.3, 0]} size={[0.24, 0.24, 3.4]} c={MAT} />
            <BlocC at={[x, FB + 0.45, 0]} size={[0.9, 0.9, 0.9]} c={ton(MAT, 0.8)} />
            <Segment a={[x, FB + 5.2, 0]} b={[x + (i ? -3.4 : 3.6), FB + 3.4, 1.6]} ep={0.16} couleur={MAT} />
            <Segment a={[x, FB + 5.2, 0]} b={[x - (i ? -2.2 : 3.6), FB + 3.4, -1.6]} ep={0.16} couleur={MAT} />
            <Segment a={[x, FB + 6.3, 0]} b={[x, FB + 0.5, 3.8]} ep={0.05} couleur={NOIR} ombre={false} />
            <Segment a={[x, FB + 6.3, 0]} b={[x, FB + 0.5, -3.8]} ep={0.05} couleur={NOIR} ombre={false} />
          </React.Fragment>
        ))}
        <BlocC at={[1.0, FB + 6.6, 0]} size={[0.5, 0.34, 0.06]} c="#c3291f" />

        {/* la cargaison : blocs de granit numérotés ; le dernier posé arrive avec un petit écrasement */}
        {PLACES.slice(0, Math.min(PLACES.length, n + 1)).map((pl, i) => {
          const u = chargeF - i;
          if (u <= 0) return null;
          const arrive = Math.min(1, u);
          const y = FB + 0.03 + pl.p[1] + (1 - arrive) * (1 - arrive) * 2.2;
          const ecrase = arrive < 1 ? 1 : 1 - 0.12 * Math.exp(-(u - 1) * 3) * Math.cos((u - 1) * 9);
          const visible = detail === 'pres' || pl.p[1] > 0.5 || Math.abs(pl.p[2]) > 2;
          return <BlocGranit key={i} position={[pl.p[0], y, pl.p[2]]} n={visible ? premierNumero + i : undefined} graine={i} ecrase={ecrase} />;
        })}
        {/* sangles d'arrimage par-dessus chaque cale */}
        {charge >= 1
          ? [-5.6 + 2.12, 3.8 + 2.12].map((x) => [-1.1, 1.1].map((dz) => <BlocC key={`${x}${dz}`} at={[x + dz * 1.5, FB + 0.12, 0]} size={[0.12, 0.2, 7.3]} c="#3d3a36" ombre={false} />))
          : null}
      </G>

      {/* écume : moustaches d'étrave, remous le long de la coque, sillage (au niveau de l'eau, hors houle) */}
      {ecume > 0 ? (
        <>
          {[-1, 1].map((s) => (
            <React.Fragment key={s}>
              <Panache f={f} origine={[16.4, 0.15, s * 0.5]} n={12} vie={34} vitesse={[-3.6, 1.5, s * 2.3]} disperse={[0.8, 0.6, 0.6]} pesanteur={3.4} taille={[0.5, 0.95]} couleurs={['#f4f7f6', '#dcecee', '#ffffff']} graine={graine + 10 + s} debit={ecume} sol={-0.15} />
              <Panache f={f} origine={[4, 0.05, s * 4.3]} etendue={[9, 0, 0.2]} n={10} vie={40} vitesse={[-2.2, 0.12, s * 0.5]} disperse={[0.5, 0.1, 0.2]} taille={[0.45, 0.2]} couleurs={['#eef5f4', '#d6e8ea']} graine={graine + 20 + s} debit={ecume} />
            </React.Fragment>
          ))}
          <Panache f={f} origine={[-17.6, 0.05, 0]} etendue={[0.3, 0, 2.6]} n={22} vie={70} vitesse={[-3.8, 0.1, 0]} disperse={[0.8, 0.12, 0.9]} taille={[0.8, 0.25]} couleurs={['#f4f7f6', '#d6e8ea', '#c2dde2']} graine={graine + 30} debit={ecume} />
        </>
      ) : null}
    </G>
  );
};

/** Point du repère du cargo → point du monde (sans la houle). */
export const pointCargo = (local: V3, position: V3 = [0, 0, 0], lacet = 0, echelle = 1): V3 => versMonde(local, position, lacet, echelle);

// ——— petit carré d'océan (eau du kit) pour la vignette du cargo ———
const TAILLE_OCEAN = 128;
let grilleOcean: Grid | null = null;
function ocean(): Grid {
  if (grilleOcean) return grilleOcean;
  const g = new Grid(TAILLE_OCEAN, 7, TAILLE_OCEAN);
  g.fill(0, 0, 0, TAILLE_OCEAN - 1, 0, TAILLE_OCEAN - 1, B.stone);
  g.fill(0, 1, 0, TAILLE_OCEAN - 1, 6, TAILLE_OCEAN - 1, B.water);
  return (grilleOcean = g);
}
const teinteOcean = () => 1;

/** Réglage d'eau « grand large » à mettre dans le look : `look={{ ...LOOK, eau: EAU_OCEAN }}`. */
export const EAU_OCEAN: Partial<EauStyle> = {
  peu: '#2f8fb0',
  profond: '#0f3f6e',
  profondeur: 2.2,
  alphaPeu: 0.9,
  alphaProfond: 0.97,
  ecumeForce: 0,
  vagues: 1.5,
  scintille: 1.3,
  vitesse: 1.25,
  rive: 0,
};

/**
 * Carré d'océan de 128 × 128 (eau du kit, fond à −6), surface à y = 0 autour de `position`.
 * La grille est créée une seule fois (cache du kit).
 */
export const Ocean: React.FC<{ position?: V3 }> = ({ position = [0, 0, 0] }) => (
  <VoxelWorld grid={ocean()} tint={teinteOcean} position={[position[0] - TAILLE_OCEAN / 2, position[1] - 6.875, position[2] - TAILLE_OCEAN / 2]} />
);
export const TAILLE_CARRE_OCEAN = TAILLE_OCEAN;
