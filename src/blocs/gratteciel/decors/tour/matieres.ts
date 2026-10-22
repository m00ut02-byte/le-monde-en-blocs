import * as THREE from 'three';

// Matières de la tour : boîtes instanciées dont le shader connaît la position « au repos » de chaque fragment
// (attributs aRest = centre, aSize = taille) : grain de blocs de 1 m façon Minecraft, fissures procédurales sur le béton
// plein, montants et lumières du mur-rideau. Les motifs s'estompent au loin (fwidth) : pas de moirage à 400 m.

export type CleMat = 'plein' | 'dalle' | 'noyau' | 'acier' | 'poutre' | 'vitre' | 'coffrage' | 'poussiere' | 'etincelle';

export const UNIFORMES = {
  uEcrase: { value: 0 },
  uLum: { value: 0 },
};

const COMMUN = /* glsl */ `
varying vec3 vRest; varying vec3 vNrmO;
uniform float uEcrase; uniform float uLum;
float h31(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
`;

type Opt = { couleur: string; rugo: number; metal: number; varBloc: number; grain: number; fissures?: boolean; etage?: boolean; soir?: boolean; vitre?: boolean; emissif?: string; emissifForce?: number; env?: number };

function fabrique(cle: CleMat, o: Opt): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    color: o.couleur,
    roughness: o.rugo,
    metalness: o.metal,
    emissive: o.emissif ?? '#000000',
    emissiveIntensity: o.emissifForce ?? 0,
    envMapIntensity: o.env ?? 0.9,
  });
  m.customProgramCacheKey = () => 'tourGC_' + cle;
  m.onBeforeCompile = (s) => {
    s.uniforms.uEcrase = UNIFORMES.uEcrase;
    s.uniforms.uLum = UNIFORMES.uLum;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aRest; attribute vec3 aSize;\nvarying vec3 vRest; varying vec3 vNrmO;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = aRest + position * aSize; vNrmO = normal;');
    let frag = `
      vec3 nA = abs(vNrmO);
      vec3 pr = vRest - vNrmO * 0.01;
      vec2 fuv = nA.x > 0.5 ? pr.zy : (nA.y > 0.5 ? pr.xz : pr.xy);
      float aa = length(fwidth(fuv));
      float bl = h31(floor(pr));
      float tx = h31(vec3(floor(fuv * 8.0), floor(pr.y) + nA.x * 3.0));
      float fondu = 1.0 - smoothstep(0.06, 0.25, aa);
      diffuseColor.rgb *= mix(1.0, ${o.soir ? '0.5' : '1.0'}, uLum);
      diffuseColor.rgb *= 1.0 + (bl - 0.5) * ${o.varBloc.toFixed(3)} + (tx - 0.5) * ${o.grain.toFixed(3)} * fondu;
    `;
    if (o.etage)
      frag += `
      float ye = fract(pr.y / 4.0);
      diffuseColor.rgb *= 0.9 + 0.2 * h31(vec3(floor(pr.y / 4.0), 1.0, 9.0));
      if (nA.y < 0.5) diffuseColor.rgb *= (ye < 0.07 || ye > 0.965) ? 0.55 : (ye < 0.11 ? 0.85 : 1.0);`;
    if (o.fissures)
      frag += `
      if (uEcrase > 0.001 && nA.y < 0.5 && pr.y < 48.0) {
        float k = floor(pr.y / 4.0);
        float seg = floor(fuv.x / 7.0);
        float hh = h31(vec3(k, seg, nA.x > 0.5 ? 1.0 : 2.0));
        float vis = uEcrase * 1.25 * (1.0 - k / 12.0) - hh * 1.1;
        if (vis > 0.0) {
          float up = floor(fuv.x * 3.0) / 3.0;
          float fr = 0.18 + 0.35 * h31(vec3(k, seg, 5.0));
          float zig = abs(fract(up * fr + hh * 7.0) * 2.0 - 1.0);
          float zig2 = h31(vec3(floor(up * 1.5), k, seg));
          float v0 = k * 4.0 + 0.9 + (1.2 + 1.2 * hh) * zig + 0.5 * zig2;
          if (fract(fuv.x / 7.0) > 0.25 + 0.7 * min(vis * 1.5, 1.0)) vis = -1.0;
          float vp = floor(pr.y * 3.0) / 3.0;
          float w = vis > 0.0 ? 0.12 + 0.16 * min(vis * 2.0, 1.0) : -1.0;
          float trait = 1.0 - smoothstep(w, w + 0.05 + aa, abs(vp - v0));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.15, 0.13), trait * 0.92);
        }
      }`;
    if (o.vitre)
      frag += `
      float uu = nA.x > 0.5 ? pr.z : pr.x;
      float vv = pr.y;
      float au = fwidth(uu) + 0.0001;
      float du = min(fract(uu / 2.0), 1.0 - fract(uu / 2.0)) * 2.0;
      float mont = 1.0 - smoothstep(0.07, 0.07 + au, du);
      float vl = mod(vv, 4.0);
      float trav = (vl < 0.62 || vl > 3.8) ? 1.0 : 0.0;
      float cadre = max(mont, trav);
      cadre = mix(cadre, 0.16, smoothstep(0.25, 0.7, au));
      float cell = floor(uu / 2.0); float etg = floor(vv / 4.0);
      diffuseColor.rgb *= (0.9 + 0.2 * h31(vec3(cell, etg, 3.0))) * mix(1.0, 0.2, uLum);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.16, 0.19), cadre);
      float allume = step(h31(vec3(cell, etg, 7.0)), uLum * 0.45) * step(0.01, uLum);
      vLumVitre = allume * (1.0 - cadre);
      `;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\n' + COMMUN + '\nfloat vLumVitre = 0.0;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + frag)
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n' + (o.vitre ? 'totalEmissiveRadiance += vec3(1.0, 0.5, 0.16) * 0.95 * vLumVitre;' : ''),
      );
  };
  return m;
}

let cache: Record<CleMat, THREE.MeshStandardMaterial> | null = null;

export function matieresTour(): Record<CleMat, THREE.MeshStandardMaterial> {
  if (cache) return cache;
  cache = {
    plein: fabrique('plein', { couleur: '#8b8479', rugo: 0.95, metal: 0, varBloc: 0.07, grain: 0.1, fissures: true, etage: true }),
    dalle: fabrique('dalle', { couleur: '#a8a296', rugo: 0.92, metal: 0, varBloc: 0.06, grain: 0.08, soir: true }),
    noyau: fabrique('noyau', { couleur: '#77716a', rugo: 0.9, metal: 0, varBloc: 0.08, grain: 0.1 }),
    acier: fabrique('acier', { couleur: '#4b5968', rugo: 0.45, metal: 0.55, varBloc: 0.04, grain: 0.03, soir: true }),
    poutre: fabrique('poutre', { couleur: '#425060', rugo: 0.5, metal: 0.5, varBloc: 0.04, grain: 0.03, soir: true }),
    vitre: fabrique('vitre', { couleur: '#5c9aa2', rugo: 0.12, metal: 0.82, varBloc: 0, grain: 0, vitre: true, env: 1.25 }),
    coffrage: fabrique('coffrage', { couleur: '#b8743e', rugo: 0.8, metal: 0, varBloc: 0.1, grain: 0.12 }),
    poussiere: fabrique('poussiere', { couleur: '#b6ad9e', rugo: 1, metal: 0, varBloc: 0.15, grain: 0 }),
    etincelle: fabrique('etincelle', { couleur: '#ffb347', rugo: 1, metal: 0, varBloc: 0, grain: 0, emissif: '#ff9a2e', emissifForce: 2.5 }),
  };
  return cache;
}
