import React, { useMemo } from 'react';
import * as THREE from 'three';
import { GOLDEN_HOUR, Look, Stage } from '../../kit/Stage';
import { Cam, V3, dist } from '../../kit/camera';
import { pixelTexture, rnd } from '../../kit/textures';

// « Studio de marque » : le plateau du kit (mêmes ombres douces, mêmes effets que les vidéos), réglé
// comme un petit plateau de cinéma :
//   - une lumière principale blanc neutre, de face (le visage est toujours éclairé, le violet reste violet) ;
//   - un contre-jour froid, derrière, qui détache les arêtes ;
//   - un sol en blocs texturé (deux tons) qui se perd dans la brume ;
//   - vignette, halo réservé à ce qui brille vraiment (l'or de l'intérieur du cube).
// Deux ambiances : « soleil » (fond jaune de la marque : logo, photo de profil, planches)
// et « nuit » (fond violet nuit : image de fin).

export type Ambiance = 'soleil' | 'nuit';

type Reglage = {
  /** couleur du lointain (brume, ciel) */
  fond: string;
  /** haut du ciel */
  haut: string;
  /** tons des blocs du sol */
  sol: string[];
  /** joints entre les blocs (clair / sombre) */
  joint: [string, string];
  ciel: string;
  rebond: string;
  hemi: number;
  cle: number;
  contre: string;
  contreForce: number;
};
export const AMBIANCES: Record<Ambiance, Reglage> = {
  soleil: {
    // couleurs de TEXTURE, plus orangées que le jaune de marque : éclairées puis passées par la courbe de
    // tons « film », elles ressortent jaune soleil (≈ #FFC83C mesuré)
    fond: '#FFA600',
    haut: '#FFAE00',
    sol: ['#F8B000', '#F3A900', '#FFB600'],
    joint: ['#FFB900', '#EDA200'],
    ciel: '#DCE0FF',
    rebond: '#A09AE0',
    hemi: 0.5,
    cle: 1.3,
    contre: '#BFD0FF',
    contreForce: 1.0,
  },
  // mêmes lumières que « soleil » (le violet de la mascotte ne doit pas changer d'une ambiance à l'autre) ;
  // seuls le ciel et le sol changent
  nuit: {
    fond: '#3B1E8F',
    haut: '#1B0F45',
    sol: ['#3B1E8F', '#341A82', '#42249A'],
    joint: ['#4A2CA8', '#2C1570'],
    ciel: '#DCE0FF',
    rebond: '#A09AE0',
    hemi: 0.5,
    cle: 1.3,
    contre: '#BFD0FF',
    contreForce: 1.0,
  },
};

// même tableau pour tous les looks : le kit ne recalcule l'environnement que si la référence change
const SOLEIL_DROITE: V3 = [0.72, 0.9, 0.5];
const SOLEIL_GAUCHE: V3 = [-0.72, 0.9, 0.5];

const memoLook = new Map<string, Look>();
export type OptionsStudio = { bloom?: number; vignette?: number; exposure?: number; brume?: [number, number]; lumiere?: 'droite' | 'gauche'; extra?: Partial<Look> };
/** Look du studio : lumière principale blanc neutre de face (3/4, en hauteur), ombres remplies par un ciel lavande. */
export function lookStudio(ambiance: Ambiance, d: number, o: OptionsStudio = {}): Look {
  const cle = `${ambiance}:${d.toFixed(2)}:${o.bloom}:${o.vignette}:${o.exposure}:${o.brume}:${o.lumiere}:${JSON.stringify(o.extra ?? {})}`;
  let l = memoLook.get(cle);
  if (!l) {
    const a = AMBIANCES[ambiance];
    l = {
      ...GOLDEN_HOUR,
      sunDir: o.lumiere === 'gauche' ? SOLEIL_GAUCHE : SOLEIL_DROITE,
      sunColor: '#FFFFFF',
      sunIntensity: a.cle,
      skyLight: a.ciel,
      groundLight: a.rebond,
      hemiIntensity: a.hemi,
      horizon: a.fond,
      zenith: a.haut,
      fog: a.fond,
      fogNear: d + (o.brume?.[0] ?? 40),
      fogFar: d + (o.brume?.[1] ?? 200),
      exposure: o.exposure ?? 0.95,
      bloom: o.bloom ?? 0.15,
      vignette: o.vignette ?? 0.28,
      saturation: 0.06,
      contrast: 0.05,
      ...(o.extra ?? {}),
    };
    memoLook.set(cle, l);
  }
  return l;
}

/** Sol en blocs : dalles de 1 bloc, trois tons proches tirés au hasard, joints d'un pixel. */
const sols = new Map<Ambiance, THREE.MeshStandardMaterial>();
function matiereSol(ambiance: Ambiance): THREE.MeshStandardMaterial {
  let m = sols.get(ambiance);
  if (!m) {
    const a = AMBIANCES[ambiance];
    const B = 8; // motif de 8 × 8 blocs, répété
    const t = pixelTexture(B * 16, B * 16, (x, y) => {
      const lx = x % 16, ly = y % 16;
      if (lx === 0 || ly === 0) return a.joint[0];
      if (lx === 15 || ly === 15) return a.joint[1];
      const ton = a.sol[Math.floor(rnd(`sol:${ambiance}`, x >> 4, y >> 4) * a.sol.length)];
      // quelques pixels plus sombres : le grain d'un bloc
      return rnd(`grain:${ambiance}`, x >> 1, y >> 1) > 0.93 ? a.sol[(Math.floor(rnd(`sol:${ambiance}`, x >> 4, y >> 4) * a.sol.length) + 1) % a.sol.length] : ton;
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(400 / B, 400 / B);
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    t.needsUpdate = true;
    m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.92, metalness: 0, envMapIntensity: 0.15 });
    sols.set(ambiance, m);
  }
  return m;
}

export const Studio: React.FC<
  OptionsStudio & {
    width: number;
    height: number;
    cam: Cam;
    ambiance?: Ambiance;
    /** false = pas de sol (image de fin : le bouton flotte devant la dernière image de la vidéo) */
    sol?: boolean;
    shadowSize?: number;
    shadowCenter?: V3;
    children: React.ReactNode;
  }
> = ({ width, height, cam, ambiance = 'soleil', sol = true, shadowSize = 3.2, shadowCenter = [0, 0.5, 0], children, ...options }) => {
  const d = dist(cam.pos, cam.target);
  const a = AMBIANCES[ambiance];
  const gauche = options.lumiere === 'gauche';
  const posContre = useMemo<V3>(() => [gauche ? 7 : -7, 5.5, -6], [gauche]);
  return (
    <Stage width={width} height={height} cam={cam} look={lookStudio(ambiance, d, options)} shadowSize={shadowSize} shadowCenter={shadowCenter}>
      {/* contre-jour froid, du côté opposé à la lumière principale (sans ombre portée) */}
      <directionalLight color={a.contre} intensity={a.contreForce} position={posContre} />
      {sol ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]} material={matiereSol(ambiance)} receiveShadow>
          <planeGeometry args={[400, 400]} />
        </mesh>
      ) : null}
      {children}
    </Stage>
  );
};
