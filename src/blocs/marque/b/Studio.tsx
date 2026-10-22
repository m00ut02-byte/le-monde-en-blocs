import React, { useMemo } from 'react';
import * as THREE from 'three';
import { GOLDEN_HOUR, Look, Stage } from '../../kit/Stage';
import { Cam, dist, V3 } from '../../kit/camera';
import { PAL_B, Schema, SCHEMA_ENCRE } from './palette';
import { SOL_COTE, texSol } from './textures';

// Piste B — le « studio » de marque : un sol de blocs bleu encre qui se fond (brume) dans une toile de
// fond dégradée, éclairé comme un plateau de film avec le soleil doré des vidéos :
//  - lumière principale de trois quarts (la face est éclairée, la tranche tombe dans l'ombre) ;
//  - rebond bleu du sol dans les ombres, contre-jour doré sur les arêtes ;
//  - halo doux derrière la tête (il détache la reliure sombre du fond), flaque de lumière au sol
//    (bleu clair : une flaque dorée virait au mauve sur le sol bleu) et ombre de contact sous les
//    pieds ; coins assombris.
//
// Astuce : le ciel du Stage reste chaud (on ne le voit pas, mais il donne l'ambiance et les reflets) ;
// le bleu vient d'une toile de fond non éclairée. Le papier de la mascotte reste donc crème.

/** Lumière du studio. `distance` = distance caméra → sujet (règle le départ de la brume). */
export function lookStudio(s: Schema, reglages: Partial<Look> = {}, distance = 6): Look {
  return {
    ...GOLDEN_HOUR,
    sunDir: [-0.78, 0.6, 0.5],
    sunColor: '#ffd29a',
    sunIntensity: 3.5,
    skyLight: '#ffe6c8',
    groundLight: '#8FA0D8', // rebond bleu du sol
    hemiIntensity: 0.26,
    horizon: '#ffd9a8',
    zenith: '#a9bfe8',
    // la brume commence juste derrière le sujet : le sol se fond dans la toile de fond
    fog: s.fond,
    fogNear: distance + 1.5,
    fogFar: distance + 20,
    exposure: 0.95,
    bloom: 0.07,
    vignette: 0.62,
    saturation: 0,
    contrast: 0.05,
    ...reglages,
  };
}

/** Toile de fond : grande sphère non éclairée, `bas` à l'horizon → `haut` vers 12° d'élévation. */
const Toile: React.FC<{ bas: string; haut: string }> = ({ bas, haut }) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: { bas: { value: new THREE.Color(bas) }, haut: { value: new THREE.Color(haut) } },
        vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform vec3 bas; uniform vec3 haut; varying vec3 vDir; void main(){ float e = asin(clamp(normalize(vDir).y, -1.0, 1.0)); float t = smoothstep(0.0, 0.21, e); gl_FragColor = vec4(mix(bas, haut, t), 1.0); }',
      }),
    [bas, haut],
  );
  return (
    <mesh material={mat} renderOrder={-0.5} frustumCulled={false}>
      <sphereGeometry args={[90, 48, 48]} />
    </mesh>
  );
};

/** Texture ronde douce (blanc, transparence en cloche) pour le halo, la flaque et l'ombre de contact. */
let cloche: THREE.DataTexture | null = null;
function texCloche(): THREE.DataTexture {
  if (cloche) return cloche;
  const N = 128;
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const r = Math.hypot((x + 0.5) / N - 0.5, (y + 0.5) / N - 0.5) * 2;
      const a = r >= 1 ? 0 : Math.pow(Math.cos((r * Math.PI) / 2), 2);
      data.set([255, 255, 255, Math.round(a * 255)], (y * N + x) * 4);
    }
  cloche = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  cloche.magFilter = THREE.LinearFilter;
  cloche.minFilter = THREE.LinearFilter;
  cloche.needsUpdate = true;
  return cloche;
}

/** Tache douce : `additif` = lumière ajoutée (halo, flaque), sinon voile sombre (ombre de contact). */
const Tache: React.FC<{
  at: V3;
  taille: [number, number];
  couleur: string;
  force: number;
  additif?: boolean;
  couche?: boolean;
  ordre?: number;
  /**
   * true = lueur de fond : dessinée juste après la toile et le sol, avant les personnages, sans test de
   * profondeur (elle éclaire d'un seul tenant le fond et le sol lointain, sans ligne de coupure).
   */
  fond?: boolean;
}> = ({ at, taille, couleur, force, additif, couche, ordre = 1, fond = false }) => {
  const mat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: texCloche(),
        color: new THREE.Color(couleur).multiplyScalar(additif ? force : 1),
        transparent: !fond,
        opacity: additif ? 1 : force,
        blending: additif ? THREE.AdditiveBlending : THREE.NormalBlending,
        depthWrite: false,
        depthTest: !fond,
        fog: false,
      }),
    [couleur, force, additif, fond],
  );
  return (
    <mesh material={mat} position={at} rotation={couche ? [-Math.PI / 2, 0, 0] : [0, 0, 0]} renderOrder={ordre}>
      <planeGeometry args={taille} />
    </mesh>
  );
};

/** Ombre de contact sous un personnage (posée sur le sol ou sur un bloc). */
export const OmbreContact: React.FC<{ at?: V3; rayon?: number; force?: number }> = ({ at = [0, 0, 0], rayon = 0.62, force = 0.5 }) => (
  <Tache at={[at[0], at[1] + 0.006, at[2] + 0.02]} taille={[rayon * 2.3, rayon * 1.7]} couleur="#060A30" force={force} couche ordre={2} />
);

/** Sol mat (sans reflet du ciel, pour garder un bleu franc) qui reçoit les ombres. */
const Sol: React.FC<{ couleur: string }> = ({ couleur }) => {
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ map: texSol(couleur) }), [couleur]);
  return (
    <mesh material={mat} position={[0, -0.5, 0]} receiveShadow renderOrder={-0.45}>
      <boxGeometry args={[SOL_COTE, 1, SOL_COTE]} />
    </mesh>
  );
};

export const Studio: React.FC<{
  width: number;
  height: number;
  cam: Cam;
  schema?: Schema;
  look?: Partial<Look>;
  shadowSize?: number;
  shadowCenter?: V3;
  /** intensité du contre-jour doré */
  contreJour?: number;
  /** centre du halo derrière le sujet (défaut : derrière la tête d'un Mémo posé à l'origine) ; null = pas de halo */
  halo?: { at: V3; rayon: number; force?: number } | null;
  /** flaque de lumière au sol ; null = aucune */
  flaque?: { at: V3; rayon: number; force?: number } | null;
  children: React.ReactNode;
}> = ({
  width,
  height,
  cam,
  schema = SCHEMA_ENCRE,
  look,
  shadowSize = 3.2,
  shadowCenter = [0, 0.5, 0],
  contreJour = 0.9,
  halo = { at: [0, 1.0, -5], rayon: 3.4 },
  flaque = { at: [0, 0, 0.1], rayon: 2.0 },
  children,
}) => (
  <Stage width={width} height={height} cam={cam} look={lookStudio(schema, look, dist(cam.pos, cam.target))} shadowSize={shadowSize} shadowCenter={shadowCenter}>
    <Toile bas={schema.fond} haut={schema.fondHaut} />
    <Sol couleur={schema.sol} />
    {halo ? <Tache at={halo.at} taille={[halo.rayon * 2, halo.rayon * 2]} couleur={schema.halo} force={halo.force ?? 0.42} additif fond ordre={-0.4} /> : null}
    {flaque ? <Tache at={[flaque.at[0], flaque.at[1] + 0.004, flaque.at[2]]} taille={[flaque.rayon * 2, flaque.rayon * 1.5]} couleur={schema.halo} force={flaque.force ?? 0.16} additif couche ordre={1} /> : null}
    {/* contre-jour doré (sans ombre), placé derrière : liseré chaud sur le dessus et les arêtes */}
    <directionalLight position={[1.4, 5, -7]} color="#ffb45e" intensity={contreJour} />
    {children}
  </Stage>
);
