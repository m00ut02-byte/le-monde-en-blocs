import React, { useMemo } from 'react';
import * as THREE from 'three';
import { VoxelWorld, worldMaterials } from '../../kit/World';
import { Cam, dist, V3 } from '../../kit/camera';
import type { Look } from '../../kit/Stage';
import { FOSSE, getTerrain, hauteurPiste, hauteurSol, LOINTAIN, NUANCE_ZONE, PISTE, PYR_DEMI, RAMPE, TEINTE_ZONE, texturesLointain, YOFF, ZONE } from './plateau/terrain';

// LE PLATEAU DE GIZEH : le monde autour de la pyramide, pour les grands reculs (S03, S04), la révélation
// de S07, la piste de S09 et le pied de S11. À poser tel quel dans un <Stage> (coordonnées monde, aucune
// position à donner) :
//   <Stage …><Plateau /><Pyramide … /></Stage>
// Ce qu'il contient :
//   - la ZONE DÉTAILLÉE en cubes (x −210…210, z 96…346, au sud de la pyramide) : roche claire, sable en
//     plaques (de grandes régions de roche nue, quelques régions ensablées), éclats, dalles rocheuses de
//     +1/+2 (jamais de dune), la FOSSE de la carrière (x −170…−14, z 180…280, fond à y = −12, parois en
//     gradins, contreforts sur le mur nord) et la PISTE de sol damé clair (9 de large, axe
//     x = −45,5) : elle part du fond, monte la chaussée de déblais (pente 1 pour 5, z 238 → 178) et file
//     jusqu'au pied sud de la pyramide (z = 120) ;
//   - le SOL LOINTAIN : un plan peint avec les mêmes règles (invisible raccord), jusqu'à ±3000 ;
//   - à l'EST seulement, en contrebas (x > 560), une bande vert sombre de vallée, sans fleuve ni port.
// Ni Sphinx, ni autre pyramide, ni rampe adossée, ni Nil. La place de la pyramide (carré de 240 centré à
// l'origine, y = 0) est libre et plane, avec 16 unités de marge.
// Grands reculs : passer le look dans REPERES_PLATEAU.lookRecul(look, cam) et les ombres par
// {...REPERES_PLATEAU.ombres(cam)} (sinon la brume des looks du désert noie la pyramide).

export type PropsPlateau = {
  /**
   * Creusement de la fosse, 0 → 1 (défaut 1 = fosse finie). À 0 le rocher est intact ; entre les deux la
   * fosse se creuse couche après couche (12 couches d'une unité, enlevées par tranches de 16 de large) :
   * l'accéléré de S03. Aucun maillage n'est reconstruit : des morceaux de roche s'effacent un par un.
   */
  creuse?: number;
  /** sol lointain + vallée (défaut true ; false pour un plan serré au fond de la fosse : un peu plus léger) */
  lointain?: boolean;
};

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

// ——— sol lointain ———
function geometrieCadre(): THREE.BufferGeometry {
  // 4 rectangles autour de la zone détaillée (le plan ne passe pas sous la fosse)
  const X0 = -3000, X1 = 560, Z0 = -3000, Z1 = 3000;
  const zx0 = ZONE.x0, zx1 = ZONE.x0 + ZONE.sx, zz0 = ZONE.z0, zz1 = ZONE.z0 + ZONE.sz;
  const rects: [number, number, number, number][] = [
    [X0, Z0, X1, zz0], // nord (dont la place de la pyramide)
    [X0, zz1, X1, Z1], // sud
    [X0, zz0, zx0, zz1], // ouest
    [zx1, zz0, X1, zz1], // est
  ];
  const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [];
  const u = (x: number) => (x - (LOINTAIN.cx - LOINTAIN.etendue / 2)) / LOINTAIN.etendue;
  const v = (z: number) => (z - (LOINTAIN.cz - LOINTAIN.etendue / 2)) / LOINTAIN.etendue;
  rects.forEach(([x0, z0, x1, z1], r) => {
    const coins: [number, number][] = [[x0, z0], [x0, z1], [x1, z1], [x1, z0]];
    for (const [x, z] of coins) {
      pos.push(x, 0, z);
      nor.push(0, 1, 0);
      uv.push(u(x), v(z));
    }
    idx.push(r * 4, r * 4 + 1, r * 4 + 2, r * 4, r * 4 + 2, r * 4 + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Champs de la vallée : bandes vert sombre, quelques jachères ; ni fleuve ni port. */
function textureVallee(): THREE.CanvasTexture {
  const n = 64;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  const VERTS = ['#33522f', '#2c4a2b', '#3d5c33', '#2f4f33', '#46603a', '#3a5530'];
  let graine = 7;
  const alea = () => ((graine = (graine * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < n; y += 4)
    for (let x = 0; x < n; ) {
      const w = 2 + Math.floor(alea() * 5);
      g.fillStyle = alea() > 0.93 ? '#6b6a44' : VERTS[Math.floor(alea() * VERTS.length)];
      g.fillRect(x, y, w, 4);
      x += w;
    }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 12);
  return t;
}

const SolLointain: React.FC = () => {
  const m = useMemo(() => {
    const { carte, grain } = texturesLointain();
    const sol = new THREE.MeshStandardMaterial({ map: carte, roughness: 0.95, metalness: 0, envMapIntensity: 0.3 });
    sol.onBeforeCompile = (shader) => {
      shader.uniforms.uGrain = { value: grain };
      shader.uniforms.uGrainRep = { value: LOINTAIN.etendue / 8 };
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', 'uniform sampler2D uGrain;\nuniform float uGrainRep;\nvoid main() {')
        .replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.rgb *= texture2D(uGrain, vMapUv * uGrainRep).r * 2.0;');
    };
    sol.customProgramCacheKey = () => 'plateau-sol-lointain-v1';
    return {
      cadre: geometrieCadre(),
      sol,
      vallee: new THREE.MeshStandardMaterial({ map: textureVallee(), roughness: 1, metalness: 0, envMapIntensity: 0.2 }),
      talus: new THREE.MeshStandardMaterial({ color: '#a8905f', roughness: 1, metalness: 0 }),
    };
  }, []);
  return (
    <group>
      <mesh geometry={m.cadre} material={m.sol} receiveShadow />
      {/* la vallée, à l'est, 16 unités en contrebas du plateau, et le petit escarpement qui y descend */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[560 + 1400, -16, 0]} material={m.vallee}>
        <planeGeometry args={[2800, 6400]} />
      </mesh>
      <mesh rotation={[0, Math.PI / 2, 0]} position={[560, -8, 0]} material={m.talus}>
        <planeGeometry args={[6400, 16]} />
      </mesh>
    </group>
  );
};

/** La roche qui remplit encore la fosse quand `creuse` < 1. */
const Remplissage: React.FC<{ creuse: number }> = ({ creuse }) => {
  const ms = getTerrain().morceaux();
  const mat = worldMaterials().solid;
  const enleves = clamp(creuse, 0, 1) * ms.length;
  return (
    <>
      {ms.map((m, n) => {
        // le morceau n s'enfonce (il s'aplatit vers son pied) pendant que `enleves` passe de n à n + 1
        const reste = clamp(n + 1 - enleves, 0, 1);
        if (reste <= 0.001) return null;
        return <mesh key={n} geometry={m.geo} material={mat} position={m.pos} scale={[1, reste, 1]} castShadow receiveShadow />;
      })}
    </>
  );
};

export const Plateau: React.FC<PropsPlateau> = ({ creuse = 1, lointain = true }) => {
  const t = getTerrain();
  const mat = worldMaterials().solid;
  return (
    <group>
      <VoxelWorld grid={t.grille} position={[ZONE.x0, -YOFF, ZONE.z0]} tint={TEINTE_ZONE} nuance={NUANCE_ZONE} />
      <mesh geometry={t.dalles} material={mat} castShadow receiveShadow />
      {creuse < 0.999 ? <Remplissage creuse={creuse} /> : null}
      {lointain ? <SolLointain /> : null}
    </group>
  );
};

// ——— Repères ———
/** Point de l'axe de la piste : u = 0 au départ (fond de la fosse), 1 au pied sud de la pyramide. */
function pointPiste(u: number): { at: V3; pente: number } {
  const z0 = RAMPE.zBas + 8, z1 = PYR_DEMI + 1;
  const z = z0 + (z1 - z0) * clamp(u, 0, 1);
  const surRampe = z > RAMPE.zHaut && z < RAMPE.zBas;
  return { at: [PISTE.axe, hauteurPiste(z), z], pente: surRampe ? (Math.atan(RAMPE.pente) * 180) / Math.PI : 0 };
}

/**
 * Recale la brume d'un look du désert sur la distance caméra → cible : en deçà de 150 unités le look est rendu tel
 * quel (même référence) ; au-delà, la brume commence à 55 % de la distance et ne pose qu'un voile léger sur le sujet
 * (sans cela la pyramide se noie dans le doré et le sol vire au beige uni).
 */
function lookRecul(look: Look, cam: Cam): Look {
  const d = dist(cam.pos, cam.target);
  const pres = d * 0.55, loin = d * 3.4;
  if (pres <= look.fogNear && loin <= look.fogFar) return look;
  // continu avec la distance (aucun saut pendant un mouvement de caméra qui sort de la fosse) : environ 16 % de voile sur le sujet
  return { ...look, fogNear: Math.max(look.fogNear, pres), fogFar: Math.max(look.fogFar, loin) };
}
/** Props d'ombres du Stage adaptées à la caméra : zone large centrée entre la fosse et la pyramide pour un grand recul. */
function ombresPour(cam: Cam): { shadowSize: number; shadowCenter?: V3 } {
  const d = dist(cam.pos, cam.target);
  if (d <= 150) return { shadowSize: Math.max(60, d * 0.8) };
  return { shadowSize: Math.min(OMBRES_RECUL, Math.max(120, d * 0.8)), shadowCenter: [0, 0, 150] };
}
const OMBRES_RECUL = 420;

export const REPERES_PLATEAU = {
  /** la pyramide (rappel du contrat) : centre, côté, milieu du pied sud */
  pyramide: { centre: [0, 0, 0] as V3, cote: 2 * PYR_DEMI, piedSud: [0, 0, PYR_DEMI] as V3 },
  fosse: {
    /** centre de l'ouverture, au niveau du plateau */
    centre: [(FOSSE.x0 + FOSSE.x1) / 2, 0, (FOSSE.z0 + FOSSE.z1) / 2] as V3,
    /** milieu du fond (sol libre, au soleil) */
    fond: [-95, FOSSE.fond, 236] as V3,
    /** emprise au niveau du plateau : x de x0 à x1, z de z0 (bord nord, côté pyramide) à z1 */
    x0: FOSSE.x0, x1: FOSSE.x1, z0: FOSSE.z0, z1: FOSSE.z1,
    /** altitude du fond et profondeur */
    yFond: FOSSE.fond, profondeur: -FOSSE.fond,
    /** bord nord de la fosse, dans l'axe de la piste (départ de la ligne « JUSTE À CÔTÉ ») */
    bordNord: [PISTE.axe, 0, FOSSE.z0] as V3,
    /** bord ouest (où Mondo peut surgir en S07) et coin nord-ouest */
    bordOuest: [FOSSE.x0, 0, 230] as V3,
    /** front de taille des plans rapprochés (voir REPERES_CARRIERE) */
    frontDeTaille: [-137, -10, 215] as V3,
  },
  piste: {
    /** x de l'axe et largeur */
    axe: PISTE.axe, largeur: PISTE.largeur,
    /** départ du traîneau sur le fond de la fosse, bas et haut de la rampe, arrivée au pied sud de la pyramide */
    depart: [PISTE.axe, FOSSE.fond, RAMPE.zBas + 8] as V3,
    bas: [PISTE.axe, FOSSE.fond, RAMPE.zBas] as V3,
    haut: [PISTE.axe, 0, RAMPE.zHaut] as V3,
    pied: [PISTE.axe, 0, PYR_DEMI + 1] as V3,
    /** tracé (ligne brisée) du départ jusqu'au pied : la piste est droite, plein nord (vers −Z) */
    trace: [[PISTE.axe, FOSSE.fond, RAMPE.zBas + 8], [PISTE.axe, FOSSE.fond, RAMPE.zBas], [PISTE.axe, 0, RAMPE.zHaut], [PISTE.axe, 0, PYR_DEMI + 1]] as V3[],
    /** cap d'un convoi qui monte vers la pyramide (degrés, 0 = +Z) et pente de la rampe (degrés) */
    cap: 180, penteRampe: (Math.atan(RAMPE.pente) * 180) / Math.PI,
    /** hauteur LISSE de l'axe (ligne des nez de marche) à l'abscisse z : pour faire glisser un traîneau */
    hauteur: hauteurPiste,
    /** point de l'axe : u = 0 départ, 1 pied de la pyramide ; pente en degrés */
    point: pointPiste,
  },
  /** hauteur exacte du sol (dessus des cubes, marches comprises) au point (x, z), fosse creusée */
  hauteurSol,
  /** la vallée (bande vert sombre) est à l'EST : à droite quand on regarde la pyramide depuis le sud */
  vallee: { cote: 'est' as const, x: 560 },
  /** zone détaillée en cubes : en dehors, le sol est un plan (éviter les très gros plans au sol hors de cette zone) */
  zoneDetail: { x0: ZONE.x0, x1: ZONE.x0 + ZONE.sx, z0: ZONE.z0, z1: ZONE.z0 + ZONE.sz },
  /** Caméras conseillées (vérifiées dans PyramideTestPlateau avec la vraie pyramide et de vrais ouvriers). */
  cameras: {
    /**
     * S03, début : de trois quarts depuis le SUD-OUEST, grand-angle, la FOSSE au premier plan (elle occupe le bas du
     * cadre, sous la pyramide) ; une seule assise sur le rocher. Le matin la face ouest est à l'ombre (volume lisible),
     * le soir c'est l'intérieur de la fosse qui passe à l'ombre. La pyramide finie fait environ 80 % de la largeur.
     */
    s03Debut: { pos: [-235, 62, 410], target: [-20, 40, 40], fov: 72 } as Cam,
    /** S03, fin : la caméra a reculé et basculé vers le haut (sommet de la pyramide à y = 150, vers y ≈ 720 à l'écran) */
    s03Fin: { pos: [-250, 70, 440], target: [-20, 58, 40], fov: 72 } as Cam,
    /** S03, variante lointaine depuis le SUD-EST (focale plus longue, pyramide à 70 % ; la fosse n'est qu'un liseré à gauche) */
    s03DebutLoin: { pos: [165, 80, 610], target: [-25, 40, 40], fov: 54 } as Cam,
    s03FinLoin: { pos: [185, 95, 665], target: [-25, 62, 40], fov: 54 } as Cam,
    /**
     * S07, départ : au fond de la fosse, caméra à l'est du bas de la rampe, tournée vers l'OUEST-NORD-OUEST : le traîneau
     * au premier plan, les haleurs qui montent vers la droite, le fond de la carrière derrière. La pyramide est hors champ
     * (à droite) : ne pas tourner la caméra de plus de 15° vers le nord avant la révélation.
     */
    s07Fond: { pos: [-33.5, -9.3, 248.5], target: [-45.8, -10.3, 237.2], fov: 52 } as Cam,
    /** S07, fin du premier temps : la même, après une lente dérive (la caméra vit pendant la question de Mondo) */
    s07Fond2: { pos: [-33.0, -9.05, 249.1], target: [-45.8, -10.3, 237.2], fov: 52 } as Cam,
    /** S07, milieu : la caméra s'élève hors de la fosse en reculant vers le sud-ouest et en tournant vers la droite (le nord) : la pyramide entre dans le champ */
    s07Sortie: { pos: [-120, 22, 318], target: [-38, 18, 120], fov: 62 } as Cam,
    /**
     * S07, fin : le MÊME point de vue que S03 (trois quarts depuis le sud-ouest, grand-angle) : la fosse et sa rampe au
     * premier plan, la piste, la pyramide en chantier sous son contour (environ 78 % de la largeur ; base vers y 1150,
     * terrasse vers y 850, pointe du contour vers y 650). L'après-midi (journeeDesert(0.7 à 0.8)), les faces sud et ouest
     * sont au soleil et l'ouest de la fosse est à l'ombre.
     */
    s07Fin: { pos: [-255, 64, 445], target: [-20, 38, 40], fov: 72 } as Cam,
    /** S07, fin, variante lointaine et presque de face (pyramide à 75 % de la largeur, la fosse n'est qu'une bande mince) */
    s07FinLoin: { pos: [-130, 115, 660], target: [-22, 32, 60], fov: 50 } as Cam,
    /**
     * S09, option B du conseiller (vers la pyramide, sans contre-jour) : sur la piste en haut de la rampe, caméra à l'EST
     * de la file, tournée vers le NORD-OUEST ; les haleurs de trois quarts dos au milieu du cadre, la face sud de la
     * pyramide monte derrière eux et son arête sud-ouest se découpe sur le ciel (un tiers du cadre). Convoi vers z = 166.
     * Ne pas viser plein nord : la face sud remplirait tout le cadre (mur uni).
     */
    s09: { pos: [-38.5, 1.6, 172], target: [-45.6, 0.9, 163.5], fov: 46, bokeh: 2, focus: 10 } as Cam,
    /**
     * S09, option A (visages et vrai contre-jour, DESERT_SOIR) : sur la piste du plateau, caméra tournée vers le SUD ; les
     * haleurs viennent vers nous, ombres très longues en travers de la piste, au fond le bord de la fosse. Pas de pyramide
     * dans le champ (elle est dans le dos de la caméra). Convoi vers z = 152.
     */
    s09ContreJour: { pos: [-43, 1.7, 140], target: [-46, 1.9, 160], fov: 38, bokeh: 2.5, focus: 6 } as Cam,
    /**
     * S11, premier temps : contre-plongée au pied sud, caméra tournée vers l'OUEST-NORD-OUEST le long du pied ; le traîneau
     * arrive contre le premier gradin (z ≈ 124), la face en gradins fuit vers la droite, le ciel du soir à gauche.
     */
    s11Pied: { pos: [-33.5, 1.15, 129.5], target: [-52, 4, 118.5], fov: 52 } as Cam,
  },
  /** demi-largeur des ombres conseillée pour les grands reculs (Stage shadowSize) */
  ombresRecul: OMBRES_RECUL,
  /** look recalé pour la caméra : lookRecul(look, cam) (à appeler à chaque image d'un mouvement : sans coût) */
  lookRecul,
  /** props d'ombres du Stage pour la caméra : <Stage {...REPERES_PLATEAU.ombres(cam)} /> */
  ombres: ombresPour,
};
