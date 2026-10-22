import React, { useMemo } from 'react';
import { Box, Joint, squash } from '../../kit/rig';
import type { V3 } from '../../kit/camera';
import { clamp, matTex, plus, texPlanches, texToile, tourne } from './outils';

// LA caisse des castors parachutés : bois clair, deux moitiés (gauche et droite) articulées par des charnières
// au bas des flancs, tenues fermées par deux sangles ; trous d'aération ; une fenêtre sur le devant d'où
// dépassent la tête et les pattes avant du castor. Elle s'ouvre « comme une valise » : les deux moitiés
// tombent chacune de son côté et le castor reste assis au milieu, sur le plancher fixe, face à +Z.
// Origine : AU SOL sous le centre du plancher. Le devant (fenêtre) regarde +Z à lacet 0.

const PX = 1 / 16;
/** Dimensions de la caisse (unités monde ; 1 pixel = 1/16). */
export const CAISSE = {
  /** largeur (x) */
  largeur: 1.375,
  /** hauteur totale, patins compris (y) */
  hauteur: 1.25,
  /** profondeur (z) */
  profondeur: 1.125,
  /** épaisseur des planches */
  planche: PX,
  /** hauteur du dessus du plancher (là où le castor pose son derrière) */
  plancher: 0.125,
  /** bas de la fenêtre du devant (le « seuil » où reposent les pattes avant) */
  seuil: 0.5,
  /** haut de la fenêtre */
  linteau: 1.0625,
  /** largeur de la fenêtre */
  fenetre: 1.0,
  /** angle (degrés) d'une moitié complètement ouverte : son flanc repose alors sur le sol */
  angleOuvert: 96.4,
} as const;
const { largeur: L, hauteur: H, profondeur: P, planche: EP, plancher: YC, seuil: SEUIL } = CAISSE;
const HS = H - YC; // hauteur d'une moitié au-dessus des charnières
const Z_SANGLE = 0.25;

/**
 * Repères dans le repère de la caisse (origine au sol sous le centre) :
 * où asseoir le castor, où passent sa tête et ses pattes, où s'accrochent les sangles.
 */
export const REPERES_CAISSE = {
  /** centre du dessus du plancher : c'est l'origine de `children` */
  plancher: [0, YC, 0] as V3,
  /** point d'assise conseillé (le derrière du castor), un peu en arrière pour que la tête passe la fenêtre */
  assise: [0, YC, -0.12] as V3,
  /** centre de la fenêtre du devant (plan extérieur de la caisse) */
  fenetre: [0, (SEUIL + CAISSE.linteau) / 2, P / 2] as V3,
  /** milieu du seuil : là où reposent les pattes avant */
  seuil: [0, SEUIL, P / 2 - EP / 2] as V3,
  /** centre du volume intérieur */
  centre: [0, YC + HS / 2, 0] as V3,
  /** centre du dessus du couvercle (caisse fermée) */
  dessus: [0, H, 0] as V3,
  /** axes des charnières (gauche = −X, droite = +X), le long de Z */
  charniereGauche: [-L / 2, YC, 0] as V3,
  charniereDroite: [L / 2, YC, 0] as V3,
  /** volume intérieur libre (largeur, hauteur, profondeur) */
  interieur: [L - 2 * EP, HS - EP, P - 2 * EP] as V3,
};

/** Ouverture : un nombre pour les deux moitiés, ou [gauche, droite] (0 = fermée, 1 = à plat). */
export type Ouverture = number | [number, number];
export const lesOuvertures = (o: Ouverture | undefined): [number, number] => (o === undefined ? [0, 0] : typeof o === 'number' ? [o, o] : o);

/**
 * Les 4 points d'accroche des sangles sur le couvercle (repère de la caisse), dans l'ordre
 * [gauche-avant, gauche-arrière, droite-avant, droite-arrière] ; ils suivent l'ouverture des moitiés.
 */
export function attachesCaisse(ouverture?: Ouverture): V3[] {
  const [og, od] = lesOuvertures(ouverture);
  const out: V3[] = [];
  ([-1, 1] as const).forEach((sx) => {
    const a = clamp(sx < 0 ? og : od) * CAISSE.angleOuvert;
    for (const z of [Z_SANGLE, -Z_SANGLE]) {
      const local: V3 = [-sx * 0.36, HS + 0.02, z];
      out.push(plus([(sx * L) / 2, YC, 0], tourne(local, [0, 0, -sx * a])));
    }
  });
  return out;
}

/** Point du repère de la caisse → point du monde (caisse posée en `position`, tournée de `lacet` degrés). */
export function pointCaisse(local: V3, position: V3 = [0, 0, 0], lacet = 0): V3 {
  return plus(position, tourne(local, [0, lacet, 0]));
}

function peaux() {
  const SANGLE = ['#8a7d52', '#82754c', '#928558', '#7c6f47'];
  const sangle = texToile('sangle', 2, 16, SANGLE, { bandes: { tous: 4, couleur: '#665b3a', sens: 'h' } });
  const sangleH = texToile('sangleH', 12, 2, SANGLE, { bandes: { tous: 4, couleur: '#665b3a', sens: 'v' } });
  const metal = texToile('ferrure', 4, 4, ['#4b4d52', '#55585e', '#3f4146'], { bord: '#2f3034' });
  const boucle = texToile('boucle', 4, 4, ['#b9bcc2', '#a7abb2', '#c8cbd0'], { bord: '#6d7077' });
  const tasseau = texPlanches({ w: 2, h: 18, sens: 'v', planche: 3, graine: 9, ton: 0.86 });
  const flanc = (g: number) =>
    texPlanches({ w: 18, h: 18, sens: 'h', planche: 6, graine: g, trous: [[4, 8], [12, 8]] });
  const dedans = (w: number, h: number, g: number) => texPlanches({ w, h, sens: 'h', planche: 6, graine: g, ton: 0.62 });
  return {
    sangle,
    sangleH,
    metal,
    boucle,
    tasseau,
    flanc: [flanc(1), flanc(2)],
    flancDedans: dedans(18, 18, 3),
    couvercle: [texPlanches({ w: 11, h: 18, sens: 'v', planche: 4, graine: 4 }), texPlanches({ w: 11, h: 18, sens: 'v', planche: 4, graine: 5 })],
    couvercleDedans: texPlanches({ w: 11, h: 18, sens: 'v', planche: 4, graine: 6, ton: 0.6 }),
    fond: [
      texPlanches({ w: 10, h: 17, sens: 'h', planche: 6, graine: 7, trous: [[4, 6]] }),
      texPlanches({ w: 10, h: 17, sens: 'h', planche: 6, graine: 8, trous: [[5, 6]] }),
    ],
    fondDedans: dedans(10, 17, 10),
    bas: [texPlanches({ w: 10, h: 6, sens: 'h', planche: 3, graine: 11 }), texPlanches({ w: 10, h: 6, sens: 'h', planche: 3, graine: 12 })],
    basDedans: dedans(10, 6, 13),
    linteau: texPlanches({ w: 10, h: 2, sens: 'h', planche: 3, graine: 14 }),
    montant: texPlanches({ w: 2, h: 7, sens: 'v', planche: 3, graine: 15 }),
    plancher: texPlanches({ w: 22, h: 18, sens: 'v', planche: 4, graine: 16, ton: 0.8 }),
    patin: texPlanches({ w: 18, h: 2, sens: 'h', planche: 3, graine: 17, ton: 0.7 }),
    simple: texPlanches({ w: 22, h: 20, sens: 'h', planche: 5, graine: 18, trous: [[5, 8], [15, 8]] }),
    simpleDessus: texPlanches({ w: 22, h: 18, sens: 'v', planche: 4, graine: 19 }),
  };
}
let PEAUX: ReturnType<typeof peaux> | null = null;

export type PropsCaisse = {
  /** point AU SOL sous le centre du plancher */
  position?: V3;
  /** rotation autour de Y, degrés (0 = le devant regarde +Z) */
  lacet?: number;
  /** rotation complète en degrés [tangage, lacet, roulis] (prioritaire sur `lacet`) ; pivot = l'origine */
  rotation?: V3;
  /** ouverture : 0 = fermée, 1 = les deux moitiés à plat ; [gauche, droite] pour les décaler */
  ouverture?: Ouverture;
  /** écrasement à volume constant (1 = repos ; 0,85 = écrasée de 15 % à l'atterrissage ; 1,06 = étirée) */
  ecrase?: number;
  /** sangles et boucle (défaut true) */
  sangles?: boolean;
  /** 'loin' : un simple pavé de planches (ribambelle de parachutes au loin) */
  detail?: 'pres' | 'loin';
  echelle?: number;
  /** contenu posé sur le plancher (le castor) : son origine est REPERES_CAISSE.plancher, il regarde +Z */
  children?: React.ReactNode;
};

const Moitie: React.FC<{ sx: 1 | -1; angle: number; sangles: boolean; sk: ReturnType<typeof peaux> }> = ({ sx, angle, sangles, sk }) => {
  const i = sx < 0 ? 0 : 1;
  const dehors = sx > 0 ? 'px' : 'nx';
  const dedansK = sx > 0 ? 'nx' : 'px';
  const lf = L / 2 - EP; // largeur d'un demi-panneau de face
  const xf = -sx * (L / 2 + EP) * 0.5;
  const hBas = SEUIL - YC;
  const hMontant = CAISSE.linteau - SEUIL;
  const peauFlanc = useMemo(() => ({ [dehors]: sk.flanc[i], [dedansK]: sk.flancDedans }), [dehors, dedansK, i, sk]);
  return (
    <Joint at={[(sx * L) / 2, YC, 0]} rot={[0, 0, -sx * angle]}>
      {/* flanc (planches horizontales, trous d'aération) */}
      <Box size={[EP, HS, P]} at={[(-sx * EP) / 2, HS / 2, 0]} skin={peauFlanc} fallback={sk.tasseau} />
      {/* tasseaux de renfort sur les arêtes du flanc */}
      {[1, -1].map((sz) => (
        <Box key={sz} size={[0.03, HS, 0.125]} at={[sx * 0.015, HS / 2, sz * (P / 2 - 0.0625)]} skin={sk.tasseau} />
      ))}
      {/* demi-couvercle */}
      <Box size={[L / 2 - 0.004, EP, P]} at={[-sx * (L / 4 + 0.002), HS - EP / 2, 0]} skin={{ py: sk.couvercle[i], ny: sk.couvercleDedans }} fallback={sk.linteau} />
      {/* demi-fond (arrière) */}
      <Box size={[lf - 0.004, HS - EP, EP]} at={[xf - sx * 0.002, (HS - EP) / 2, -(P / 2 - EP / 2)]} skin={{ nz: sk.fond[i], pz: sk.fondDedans }} fallback={sk.montant} />
      {/* devant : allège, montant et linteau autour de la fenêtre */}
      <Box size={[lf - 0.004, hBas, EP]} at={[xf - sx * 0.002, hBas / 2, P / 2 - EP / 2]} skin={{ pz: sk.bas[i], nz: sk.basDedans }} fallback={sk.linteau} />
      <Box size={[0.125, hMontant, EP]} at={[-sx * (EP + 0.0625), hBas + hMontant / 2, P / 2 - EP / 2]} skin={sk.montant} />
      <Box size={[lf - 0.004, HS - EP - hBas - hMontant, EP]} at={[xf - sx * 0.002, (hBas + hMontant + HS - EP) / 2, P / 2 - EP / 2]} skin={sk.linteau} />
      {/* rebord du seuil : une baguette qui déborde (les pattes s'y posent) */}
      <Box size={[lf - 0.004, 0.05, 0.05]} at={[xf - sx * 0.002, hBas - 0.025, P / 2 + 0.02]} skin={sk.tasseau} />
      {sangles
        ? [Z_SANGLE, -Z_SANGLE].map((z) => (
            <React.Fragment key={z}>
              <Box size={[0.014, HS + 0.014, 0.125]} at={[sx * 0.008, HS / 2 + 0.007, z]} skin={sk.sangle} />
              <Box size={[L / 2 - 0.004, 0.014, 0.125]} at={[-sx * (L / 4 + 0.002), HS + 0.007, z]} skin={sk.sangleH} />
              {/* anneau d'accroche de la suspente */}
              <Box size={[0.07, 0.045, 0.07]} at={[-sx * 0.36, HS + 0.03, z]} skin={sk.boucle} />
            </React.Fragment>
          ))
        : null}
      {sangles && sx > 0 ? <Box size={[0.08, 0.03, 0.15]} at={[-L / 2 + 0.05, HS + 0.02, Z_SANGLE]} skin={sk.boucle} /> : null}
      {sangles && sx < 0 ? <Box size={[0.08, 0.03, 0.15]} at={[L / 2 - 0.05, HS + 0.02, -Z_SANGLE]} skin={sk.boucle} /> : null}
    </Joint>
  );
};

export const Caisse: React.FC<PropsCaisse> = ({ position = [0, 0, 0], lacet = 0, rotation, ouverture, ecrase = 1, sangles = true, detail = 'pres', echelle = 1, children }) => {
  const sk = (PEAUX ??= peaux());
  const [og, od] = lesOuvertures(ouverture);
  const rot: V3 = rotation ?? [0, lacet, 0];
  if (detail === 'loin') {
    return (
      <Joint at={position} rot={rot} scale={echelle}>
        <Joint scale={squash(ecrase)}>
          <Box size={[L, H, P]} at={[0, H / 2, 0]} skin={{ py: sk.simpleDessus }} fallback={sk.simple} />
        </Joint>
      </Joint>
    );
  }
  return (
    <Joint at={position} rot={rot} scale={echelle}>
      <Joint scale={squash(ecrase)}>
        {/* plancher fixe sur deux patins */}
        <Box size={[L, EP, P]} at={[0, YC - EP / 2, 0]} skin={{ py: sk.plancher }} fallback={sk.patin} />
        {[1, -1].map((sx) => (
          <Box key={sx} size={[0.125, YC - EP, P]} at={[sx * 0.45, (YC - EP) / 2, 0]} skin={sk.patin} />
        ))}
        {/* charnières : deux ferrures sombres par côté, sur l'axe */}
        {[1, -1].map((sx) =>
          [0.42, -0.42].map((z) => <Box key={`${sx}${z}`} size={[0.045, 0.11, 0.15]} at={[sx * (L / 2 + 0.012), YC + 0.01, z]} skin={sk.metal} />),
        )}
        <Moitie sx={-1} angle={clamp(og) * CAISSE.angleOuvert} sangles={sangles} sk={sk} />
        <Moitie sx={1} angle={clamp(od) * CAISSE.angleOuvert} sangles={sangles} sk={sk} />
        {children ? <group position={[0, YC, 0]}>{children}</group> : null}
      </Joint>
    </Joint>
  );
};

/** Matière de planche prête à l'emploi (pour un accessoire maison assorti à la caisse). */
export const matiereBoisCaisse = (w = 16, h = 16, graine = 0) => matTex(texPlanches({ w, h, sens: 'h', planche: 5, graine }));
