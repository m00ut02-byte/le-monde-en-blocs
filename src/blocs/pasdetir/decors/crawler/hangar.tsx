import React from 'react';
import { Boite, V3, lisse, mat, seg, texGrain } from './outils';

// Hangar d'assemblage géant (160 m de haut) : cube gris clair chaud, grande porte de 46 × 140 m en 7 panneaux qui
// coulissent vers le haut (le plus bas part le premier et passe derrière les autres), une grande bande bleue sur la façade.
// Repère : centre du pied de la façade (face +Z) à `at` ; le bâtiment s'étend vers −Z.

export const HANGAR = {
  largeur: 160,
  hauteur: 160,
  profondeur: 160,
  porte: { largeur: 46, hauteur: 140, panneaux: 7 },
};

const matFacade = () => mat('hangarFacade', '#bdb6a8', { tex: texGrain('#bdb6a8', 0.035, 11, { v: 4, h: 16, k: 0.9 }), rugo: 0.9 });
const matToit = () => mat('hangarToit', '#9d978b', { tex: texGrain('#9d978b', 0.05, 12, { h: 8, k: 0.9 }), rugo: 0.9 });
const matPanneau = () => mat('hangarPanneau', '#aaa598', { tex: texGrain('#aaa598', 0.04, 13, { h: 4, k: 0.86 }), rugo: 0.8, metal: 0.1 });
const matInterieur = () => mat('hangarInterieur', '#3d3a36', { tex: texGrain('#3d3a36', 0.1, 14, { v: 8, k: 0.8 }), rugo: 0.95 });
const matBande = () => mat('hangarBande', '#34557f', { tex: texGrain('#34557f', 0.04, 15, { h: 16, k: 0.92 }), rugo: 0.85 });
const matLiseré = () => mat('hangarLisere', '#8e887c', { rugo: 0.9 });

export const Hangar: React.FC<{
  f: number;
  /** 0…1 : les panneaux de la porte coulissent vers le haut, du bas vers le haut */
  ouvre?: number;
  at?: V3;
}> = ({ f, ouvre = 0, at = [0, 0, 0] }) => {
  const L = HANGAR.largeur / 2, H = HANGAR.hauteur, P = HANGAR.profondeur;
  const pl = HANGAR.porte.largeur / 2, ph = HANGAR.porte.hauteur, n = HANGAR.porte.panneaux;
  const hp = ph / n;
  const ep = 40; // profondeur de la tranche avant percée par la porte
  // panneau i (0 = le plus bas) : il monte jusqu'à se ranger en haut, derrière les panneaux d'au-dessus
  const panneaux = Array.from({ length: n }, (_, i) => {
    const course = (n - 1 - i) * hp;
    const t = lisse(seg(ouvre, (i * 0.45) / n, (i * 0.45) / n + 0.55));
    const rebond = t > 0.98 ? 0 : Math.sin(t * Math.PI) * 0.0; // course franche, le clac est donné par le son
    return { y0: i * hp + course * t + rebond, z: -1.2 - (n - 1 - i) * 0.7 };
  });
  const vibre = ouvre > 0 && ouvre < 1 ? 0.04 * Math.sin(f * 2.1) : 0;
  return (
    <group position={at}>
      {/* corps du bâtiment, derrière la tranche percée */}
      <Boite min={[-L, 0, -P]} max={[L, H, -ep]} m={matFacade()} t={4} />
      {/* tranche avant : deux piles et le linteau autour de la porte */}
      <Boite min={[-L, 0, -ep]} max={[-pl, H, 0]} m={matFacade()} t={4} />
      <Boite min={[pl, 0, -ep]} max={[L, H, 0]} m={matFacade()} t={4} />
      <Boite min={[-pl, ph, -ep]} max={[pl, H, 0]} m={matFacade()} t={4} />
      {/* intérieur sombre : fond à 39 m, plafond de l'ouverture habillé */}
      <Boite min={[-pl + 0.05, 0.02, -ep - 0.5]} max={[pl - 0.05, ph - 0.05, -ep + 0.98]} m={matInterieur()} t={4} ombre={false} />
      {/* toit plus sombre et acrotère */}
      <Boite min={[-L - 0.6, H, -P - 0.6]} max={[L + 0.6, H + 2.5, 0.6]} m={matToit()} t={4} />
      {/* poteaux en relief sur la façade (lignes verticales) */}
      {[-70, -58, -46, -34, 34, 46, 58, 70].map((x) => (
        <Boite key={x} min={[x - 0.8, 0, -0.2]} max={[x + 0.8, H - 0.2, 0.5]} m={matLiseré()} t={4} ombre={false} />
      ))}
      {/* cadre de la porte */}
      <Boite min={[-pl - 2.5, 0, -0.3]} max={[-pl + 0.05, ph + 2.4, 0.8]} m={matLiseré()} t={4} />
      <Boite min={[pl - 0.05, 0, -0.3]} max={[pl + 2.5, ph + 2.4, 0.8]} m={matLiseré()} t={4} />
      <Boite min={[-pl - 2.5, ph - 0.05, -0.35]} max={[pl + 2.5, ph + 2.5, 0.86]} m={matLiseré()} t={4} />
      {/* grande bande de couleur (verticale, à gauche de la porte), en saillie de 0,9 m */}
      <Boite min={[-30, 18, 0.55]} max={[-26.6, 150, 0.9]} m={matBande()} t={4} />
      <Boite min={[-56, 18, 0.55]} max={[-36, 150, 0.9]} m={matBande()} t={4} />
      {/* panneaux de la porte (dans l'ouverture, chacun à sa profondeur) */}
      {panneaux.map((p, i) => (
        <group key={i} position={[vibre, p.y0, p.z]}>
          <Boite min={[-pl + 0.1, 0.05, -0.3]} max={[pl - 0.1, hp - 0.05, 0.3]} m={matPanneau()} t={2} />
          {/* nervures horizontales en relief */}
          {[0.25, 0.5, 0.75].map((k) => (
            <Boite key={k} min={[-pl + 0.6, hp * k - 0.4, 0.28]} max={[pl - 0.6, hp * k + 0.4, 0.55]} m={matLiseré()} t={2} ombre={false} />
          ))}
        </group>
      ))}
      {/* aile basse accolée à gauche */}
      <Boite min={[-L - 50, 0, -90]} max={[-L + 0.5, 34, -10]} m={matFacade()} t={4} />
      <Boite min={[-L - 50.4, 34, -90.4]} max={[-L + 0.3, 35.5, -9.6]} m={matToit()} t={4} />
      {/* rangées de fenêtres sombres de l'aile */}
      {[8, 18, 27].map((y) => (
        <Boite key={y} min={[-L - 48, y, -10.06]} max={[-L - 3, y + 3, -9.9]} m={matInterieur()} t={4} ombre={false} />
      ))}
    </group>
  );
};
