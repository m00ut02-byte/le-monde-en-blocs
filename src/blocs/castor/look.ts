import { GOLDEN_HOUR, Look } from '../kit/Stage';
import { worldMaterials } from '../kit/World';
import { dist } from '../kit/camera';
import { camAt } from './camera';

// Lumière du test « barrage de castors » : heure dorée d'automne boréal.
// Soleil bas (17°) venant de +X (légèrement côté aval −Z) :
//  - gros plans A/E (caméra côté aval, regard vers +Z) → lumière de côté qui sculpte les blocs
//    (faces +X éclairées en plein, faces avant rasées, dessus dorés, ombres longues bleutées vers −X) ;
//  - fin du plan B (caméra tournée vers +X) → contre-jour : l'eau du lac scintille ;
//  - vue satellite C (haut de l'image = +X) → lumière qui vient du haut de l'image, relief lisible.

const SUN_AZ = 100; // degrés, 0 = vers +Z, 90 = vers +X
const SUN_EL = 17;
const rad = (d: number) => (d * Math.PI) / 180;

export const LOOK: Look = {
  ...GOLDEN_HOUR,
  sunDir: [Math.cos(rad(SUN_EL)) * Math.sin(rad(SUN_AZ)), Math.sin(rad(SUN_EL)), Math.cos(rad(SUN_EL)) * Math.cos(rad(SUN_AZ))],
  sunColor: '#ffc27a',
  sunIntensity: 2.7,
  skyLight: '#8fb4f0',
  groundLight: '#4a3a28',
  hemiIntensity: 0.5, // v2 : ombres plus marquées et plus froides (le héros orange ressort)
  // v2 : zénith pervenche (plus complémentaire de l'horizon : le dégradé ne passe plus par le gris)
  horizon: '#ffc884',
  zenith: '#8ea6d6',
  fog: '#e6c38f',
  fogNear: 70,
  fogFar: 520,
  exposure: 0.92,
  bloom: 0.45,
  vignette: 0.42,
  saturation: 0.14,
  contrast: 0.08,
};

/**
 * Look de l'image f : LOOK + brume adaptée à la distance de la caméra
 * (proche : brume douce sur le lointain ; vue satellite : voile léger seulement).
 * La brume cache aussi le bord du monde pendant le grand recul.
 * Les autres champs (et la référence de sunDir) sont ceux de LOOK : l'environnement n'est pas recalculé.
 */
export function lookAt(f: number): Look {
  const cam = camAt(f);
  const d = dist(cam.pos, cam.target);
  // altitude au-dessus du sol moyen (le lointain devient visible quand on monte)
  const alt = Math.max(0, cam.pos[1] - 30);
  const near = 70 + 0.9 * d + 0.5 * alt;
  const far = 380 + 2.4 * d + 0.6 * alt;
  if (near === LOOK.fogNear && far === LOOK.fogFar) return LOOK;
  return { ...LOOK, fogNear: near, fogFar: far };
}

let eauReglee = false;
/**
 * Réglage de l'eau partagée du kit (à appeler une fois, dans le rendu, avant <VoxelWorld>) :
 * moins de reflet du ciel (sinon, en vue rasante, le lac devient un miroir blanc et les objets
 * posés dessus semblent flotter), un peu plus opaque (le fond ne fait plus de taches vu du ciel),
 * reflet du soleil un peu plus large (scintillement). Idempotent.
 * (Modifie le matériau renvoyé par worldMaterials() : voir le rapport, à intégrer au kit.)
 */
export function reglerEau() {
  if (eauReglee) return;
  const { water } = worldMaterials();
  water.envMapIntensity = 0.2;
  water.roughness = 0.2;
  water.opacity = 0.93;
  water.color.set('#6e9a9e'); // v2 : sarcelle sombre de lac boréal (plus de bleu marine saturé vu du ciel)
  water.needsUpdate = true;
  eauReglee = true;
}
