import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { V3 } from '../../kit/camera';
import type { Look } from '../../kit/Stage';
import { hash2 } from '../../kit/noise';
import { arbusteCellule, butteGrille, buttesAutour, distanceButte, H_BUTTE, PAS_ARBUSTE, profil, R_BUTTE } from './paysage/commun';
import { geometrieButte, geometrieButteLoin, geometrieCaillou, geometrieTouffe, plantesCaatinga } from './paysage/geometries';
import { lookPaysage, NomLookPaysage, OMBRE_TEINTE } from './paysage/looks';
import { materiauSol, materiauxButte, materiauxPlante, nouveauxUniformsButte, nouveauxUniformsPaysage, UniformsPaysage } from './paysage/materiaux';

// Brique « paysage » de la vidéo 12 (termites) : plaine aux buttes jusqu'à l'horizon, caatinga, butte détaillée.
// Tout est une fonction pure de `f` et des props : les géométries sont construites une fois (cache de module),
// ce qui bouge passe par des uniforms (croissance, écorché, couches, défrichage, densité, vent, brume, soleil).

const LOD = { fin: 130, moyen: 450, gros: 1100 };
const RAYON_ARBUSTES_FINS = 110;
const RAYON_ARBUSTES = 380;
const RAYON_TOUFFES = 46;
/** clairière autour d'une butte détaillée (`sauf`) : pas d'arbuste à moins de R + 6,5 m (herbes gardées) */
const CLAIRIERE = 6.5;

function reglerUniforms(u: UniformsPaysage, o: { f: number; look: NomLookPaysage; lk: Look; densite: number; defriche: number; vent: number; brume: number; centre: V3; sauf: V3[] }) {
  const s = o.lk.sunDir;
  u.uSoleil.value.set(s[0], s[1], s[2]).normalize();
  u.uTemps.value = o.f / 30;
  u.uDensite.value = o.densite;
  u.uDefriche.value = o.defriche;
  u.uVent.value = o.vent;
  u.uBrume.value = o.brume;
  const t = OMBRE_TEINTE[o.look];
  // la nuit escamotée de l'accéléré : ombres moins profondes quand le soleil faiblit
  const k = Math.min(1, o.lk.sunIntensity / 3.4);
  u.uOmbreTeinte.value.set(1 - (1 - t[0]) * k, 1 - (1 - t[1]) * k, 1 - (1 - t[2]) * k);
  u.uCentre.value.set(o.centre[0], o.centre[1], o.centre[2]);
  u.uRayonMoyen.value = RAYON_ARBUSTES;
  for (let i = 0; i < 4; i++) {
    const p = o.sauf[i];
    u.uSauf.value[i].set(p ? p[0] : 0, p ? p[2] : 0, 0, p ? 1 : 0);
  }
}

/** Géométrie partagée + attribut d'instance aRang (densité pilotée dans le shader). */
function geoAvecRang(base: THREE.BufferGeometry, rangs: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  for (const nom of Object.keys(base.attributes)) g.setAttribute(nom, base.getAttribute(nom));
  g.setIndex(base.getIndex());
  g.setAttribute('aRang', new THREE.InstancedBufferAttribute(new Float32Array(rangs), 1));
  return g;
}

type Inst = { m: THREE.Matrix4[]; rang: number[] };
const nouvelInst = (): Inst => ({ m: [], rang: [] });
const mat4 = (x: number, y: number, z: number, rotY: number, sx: number, sy: number, sz: number) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY), new THREE.Vector3(sx, sy, sz));

// ——— Placement (cache par centre de LOD) ———

type Placement = { buttes: Inst[]; arbFins: Inst[]; arbGros: Inst[]; cacFins: Inst[]; cacGros: Inst[]; touffes: Inst; cailloux: Inst };
const cachePlacement = new Map<string, Placement>();

function placement(centre: V3, rayon: number, sauf: V3[], degager: [number, number, number][]): Placement {
  const cle = `${Math.round(centre[0])},${Math.round(centre[2])},${rayon},${sauf.map((s) => `${s[0].toFixed(1)}:${s[2].toFixed(1)}`).join(';')},${degager.map((d) => d.join(':')).join(';')}`;
  const deja = cachePlacement.get(cle);
  if (deja) return deja;
  const [cx, , cz] = centre;
  const buttes = [nouvelInst(), nouvelInst(), nouvelInst(), nouvelInst()];
  for (const b of buttesAutour(cx, cz, rayon)) {
    if (sauf.some((s) => Math.hypot(s[0] - b.x, s[2] - b.z) < 1.5)) continue;
    const d = Math.hypot(b.x - cx, b.z - cz);
    const l = d < LOD.fin ? 0 : d < LOD.moyen ? 1 : d < LOD.gros ? 2 : 3;
    const sy = l === 3 ? b.sy * 0.95 : b.sy;
    const rot = l === 3 ? hash2(b.i, b.j, 77) * 1.5 : (b.quart * Math.PI) / 2;
    buttes[l].m.push(mat4(b.x, 0, b.z, rot, b.sxz, sy, b.sxz));
    buttes[l].rang.push(0);
  }
  const p = plantesCaatinga();
  const arbFins = p.arbustes.map(nouvelInst), arbGros = p.arbustes.map(nouvelInst);
  const cacFins = p.cactus.map(nouvelInst), cacGros = p.cactus.map(nouvelInst);
  const n = Math.ceil(RAYON_ARBUSTES / PAS_ARBUSTE) + 1;
  const a0 = Math.floor(cx / PAS_ARBUSTE), b0 = Math.floor(cz / PAS_ARBUSTE);
  for (let a = a0 - n; a <= a0 + n; a++)
    for (let b = b0 - n; b <= b0 + n; b++) {
      const c = arbusteCellule(a, b);
      const d = Math.hypot(c.x - cx, c.z - cz);
      if (d > RAYON_ARBUSTES) continue;
      if (distanceButte(c.x, c.z) < 0.6) continue;
      if (sauf.some((s) => Math.hypot(s[0] - c.x, s[2] - c.z) < R_BUTTE + CLAIRIERE)) continue;
      if (degager.some((g) => Math.hypot(g[0] - c.x, g[1] - c.z) < g[2])) continue;
      const fin = d < RAYON_ARBUSTES_FINS;
      if (c.genre < 0.13) {
        const v = c.genre < 0.065 ? 0 : 1;
        const s = 0.8 + 0.35 * (c.taille - 0.72);
        (fin ? cacFins : cacGros)[v].m.push(mat4(c.x, 0, c.z, c.rot, s, s, s));
        (fin ? cacFins : cacGros)[v].rang.push(c.rang);
      } else {
        const v = Math.min(3, Math.floor(((c.genre - 0.13) / 0.87) * 4));
        const s = (c.taille * 2.9) / Math.max(1.2, p.arbustes[v].hauteur);
        (fin ? arbFins : arbGros)[v].m.push(mat4(c.x, 0, c.z, c.rot, s, s, s));
        (fin ? arbFins : arbGros)[v].rang.push(c.rang);
      }
    }
  const touffes = nouvelInst(), cailloux = nouvelInst();
  const pt = 1.35, nt = Math.ceil(RAYON_TOUFFES / pt);
  for (let a = -nt; a <= nt; a++)
    for (let b = -nt; b <= nt; b++) {
      const A = a + Math.round(cx / pt) + 4096, Bb = b + Math.round(cz / pt) + 4096;
      const x = (A - 4096) * pt + (hash2(A, Bb, 61) - 0.5) * pt, z = (Bb - 4096) * pt + (hash2(A, Bb, 62) - 0.5) * pt;
      if (Math.hypot(x - cx, z - cz) > RAYON_TOUFFES) continue;
      const db = distanceButte(x, z);
      if (db < 0.15) continue;
      if (degager.some((g) => Math.hypot(g[0] - x, g[1] - z) < g[2] * 0.7)) continue;
      const h = hash2(A, Bb, 63);
      if (h < 0.08 && db < 3) {
        const s = 0.7 + hash2(A, Bb, 64) * 0.9;
        cailloux.m.push(mat4(x, 0, z, h * 80, s, s, s));
        cailloux.rang.push(0);
      } else if (h < 0.72) {
        const s = 0.7 + hash2(A, Bb, 64) * 0.8;
        touffes.m.push(mat4(x, 0, z, h * 40, s, s * (0.8 + 0.5 * hash2(A, Bb, 65)), s));
        touffes.rang.push(0);
      }
    }
  const res = { buttes, arbFins, arbGros, cacFins, cacGros, touffes, cailloux };
  cachePlacement.set(cle, res);
  return res;
}

function instancie(geo: THREE.BufferGeometry, inst: Inst, mat: THREE.Material, ombre: THREE.Material | null, cast: boolean): THREE.InstancedMesh | null {
  if (inst.m.length === 0) return null;
  const im = new THREE.InstancedMesh(geoAvecRang(geo, inst.rang), mat, inst.m.length);
  inst.m.forEach((m, i) => im.setMatrixAt(i, m));
  im.instanceMatrix.needsUpdate = true;
  im.frustumCulled = false;
  im.castShadow = cast;
  im.receiveShadow = true;
  if (ombre) im.customDepthMaterial = ombre;
  return im;
}

// ——— Plaine ———

export type PlaineProps = {
  /** image (horloge du vent, de la brume et des herbes) */
  f: number;
  look?: NomLookPaysage;
  /** 0…1 : jours en accéléré (le même u doit aller au Stage : look={lookPaysage(look, u)}) */
  ombresAccelerees?: number;
  /** caatinga 0 (plaine nue) … 1 (forêt dense qui cache les buttes) */
  densite?: number;
  /** 0…1 : défrichage par bandes parallèles de 34 m qui avancent vers l'est (+X), haies de 6 m conservées */
  defriche?: number;
  /** brume de chaleur (frémissement au loin) 0…1 */
  brume?: number;
  /** vent dans les arbustes et les herbes 0…1 */
  vent?: number;
  /** centre des niveaux de détail (là où regarde la caméra) ; défaut : l'origine */
  centre?: V3;
  /** buttes de la grille à NE PAS dessiner (remplacées par une <Butte> détaillée), 4 au plus */
  sauf?: V3[];
  /** rayon de la plaine (m) */
  rayon?: number;
  /** herbes et cailloux de premier plan (rayon 46 m autour du centre) */
  touffes?: boolean;
  /** zones sans arbuste [x, z, rayon] (couloir de caméra) ; voir REPERES_PAYSAGE.degager */
  degager?: [number, number, number][];
};

export const Plaine: React.FC<PlaineProps> = ({ f, look = 'dore', ombresAccelerees, densite = 0.5, defriche = 0, brume = 1, vent = 0.3, centre = [0, 0, 0], sauf = [], rayon = 2800, touffes = true, degager = [] }) => {
  const cleSauf = sauf.map((s) => s.join(',')).join(';');
  const pl = placement(centre, rayon, sauf, degager);
  const scene = useMemo(() => {
    const u = nouveauxUniformsPaysage();
    const objets: THREE.Object3D[] = [];
    const sol = new THREE.Mesh(new THREE.PlaneGeometry(rayon * 2.4, rayon * 2.4).rotateX(-Math.PI / 2), materiauSol(u));
    sol.position.set(centre[0], 0, centre[2]);
    sol.receiveShadow = true;
    objets.push(sol);
    [0.25, 0.5, 1.0].forEach((c, l) => {
      const { mat, ombre } = materiauxButte(u, nouveauxUniformsButte(c), 'inst');
      const im = instancie(geometrieButte(c), pl.buttes[l], mat, ombre, l < 2);
      if (im) objets.push(im);
    });
    const loin = instancie(geometrieButteLoin(), pl.buttes[3], new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), null, false);
    if (loin) objets.push(loin);
    const p = plantesCaatinga();
    const fin = materiauxPlante(u, { defrichable: true, vent: 1, ombres: true }, 'fin');
    const gros = materiauxPlante(u, { defrichable: true, vent: 0.5, ombres: false }, 'gros');
    p.arbustes.forEach((pa, v) => {
      const a = instancie(pa.fine, pl.arbFins[v], fin.mat, fin.ombre, true);
      const b = instancie(pa.grossiere, pl.arbGros[v], gros.mat, gros.ombre, false);
      if (a) objets.push(a);
      if (b) objets.push(b);
    });
    p.cactus.forEach((pc, v) => {
      const a = instancie(pc.fine, pl.cacFins[v], fin.mat, fin.ombre, true);
      const b = instancie(pc.grossiere, pl.cacGros[v], gros.mat, gros.ombre, false);
      if (a) objets.push(a);
      if (b) objets.push(b);
    });
    if (touffes) {
      const herbe = materiauxPlante(u, { defrichable: false, vent: 6, ombres: true }, 'herbe');
      const t = instancie(geometrieTouffe(), pl.touffes, herbe.mat, herbe.ombre, true);
      const c = instancie(geometrieCaillou(), pl.cailloux, herbe.mat, herbe.ombre, true);
      if (t) objets.push(t);
      if (c) objets.push(c);
    }
    return { u, objets };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pl, touffes, rayon, centre[0], centre[2], cleSauf]);
  const lk = lookPaysage(look, ombresAccelerees);
  reglerUniforms(scene.u, { f, look, lk, densite, defriche, vent, brume, centre, sauf });
  return (
    <group>
      {scene.objets.map((o, i) => (
        <primitive key={i} object={o} />
      ))}
    </group>
  );
};

// ——— Butte détaillée ———

export type ButteProps = {
  f: number;
  /** pied de la butte ; défaut : la butte du premier plan (origine, à passer aussi en `sauf` à la Plaine) */
  position?: V3;
  /** quart de tour (0…3) : oriente la coupe ; la coupe s'ouvre vers +X +Z en repère local */
  quart?: number;
  /** 0…1 : la butte monte de 0 à 2,5 m (et s'élargit), des grains roulent sur ses flancs */
  croissance?: number;
  /** 0…1 : le quart (+X, +Z) s'enlève colonne par colonne, du bord vers le cœur : terre pleine tassée, aucune salle */
  ecorche?: number;
  /** 0…1 : les strates datées (5 couches en dômes emboîtés, plus vieilles en bas au cœur) apparaissent dans la coupe */
  couches?: number;
  look?: NomLookPaysage;
  ombresAccelerees?: number;
  /** grains qui roulent (défaut : pendant la croissance) */
  grains?: number;
  /** touffes et cailloux au pied */
  touffes?: boolean;
};

const graineGrille = (x: number, z: number) => hash2(Math.floor(x * 3.1 + 0.5) + 65536, Math.floor(z * 3.1 + 0.5) + 65536, 5);

export const Butte: React.FC<ButteProps> = ({ f, position = [0, 0, 0], quart = 0, croissance = 1, ecorche = 0, couches = 0, look = 'dore', ombresAccelerees, grains, touffes = true }) => {
  const scene = useMemo(() => {
    const u = nouveauxUniformsPaysage();
    const b = nouveauxUniformsButte(0.25);
    const { mat, ombre } = materiauxButte(u, b, 'seule');
    const m = new THREE.Mesh(geometrieButte(0.25), mat);
    m.customDepthMaterial = ombre;
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
    const herbe = materiauxPlante(u, { defrichable: false, vent: 6, ombres: true }, 'herbe-b');
    const deco: THREE.Mesh[] = [];
    for (let k = 0; k < 22; k++) {
      const a = k * 2.399 + 0.3, r = R_BUTTE + 0.05 + 1.3 * hash2(k, 3, 71);
      const caillou = k % 3 === 0;
      const d = new THREE.Mesh(caillou ? geometrieCaillou() : geometrieTouffe(), herbe.mat);
      d.customDepthMaterial = herbe.ombre;
      d.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      d.rotation.y = a * 3;
      const s = caillou ? 0.8 + hash2(k, 4, 71) : 0.8 + 0.6 * hash2(k, 5, 71);
      d.scale.set(s, s, s);
      d.castShadow = true;
      d.receiveShadow = true;
      deco.push(d);
    }
    const grain = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), new THREE.MeshStandardMaterial({ color: '#c0683a', roughness: 0.95 }), 14);
    grain.castShadow = true;
    grain.frustumCulled = false;
    return { u, b, m, deco, grain };
  }, []);
  const lk = lookPaysage(look, ombresAccelerees);
  reglerUniforms(scene.u, { f, look, lk, densite: 1, defriche: 0, vent: 0.3, brume: 0, centre: position, sauf: [] });
  scene.b.uCroissance.value = croissance;
  scene.b.uEcorche.value = ecorche;
  scene.b.uCouches.value = couches;
  scene.b.uGraine.value = graineGrille(position[0], position[2]);
  // grains qui roulent sur les flancs (croissance en accéléré)
  const g = grains ?? (croissance > 0.01 && croissance < 0.999 ? 1 : 0);
  const cr = Math.max(0, Math.min(1, croissance));
  const rc = R_BUTTE * (0.3 + 0.7 * Math.sqrt(cr));
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 14; i++) {
    const P = 34 + (i % 4) * 5;
    const t = (((f + i * 11) % P) + P) % P / P;
    const a = i * 2.399 + Math.floor((f + i * 11) / P) * 0.9;
    const r = 0.3 + (rc - 0.3) * Math.pow(t, 1.5);
    const y = H_BUTTE * cr * profil(r / rc) + 0.06;
    const s = g * (t < 0.85 ? Math.min(1, t * 12) : (1 - t) / 0.15) * (0.7 + 0.5 * hash2(i, 9, 3));
    const visible = !(ecorche > 0 && Math.cos(a) > 0 && Math.sin(a) > 0);
    m4.compose(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), new THREE.Quaternion().setFromEuler(new THREE.Euler(t * 9, a, t * 6)), new THREE.Vector3(1, 1, 1).multiplyScalar(visible ? Math.max(0, s) : 0));
    scene.grain.setMatrixAt(i, m4);
  }
  scene.grain.instanceMatrix.needsUpdate = true;
  const montre = Math.min(1, croissance * 1.5);
  return (
    <group position={position} rotation={[0, (quart * Math.PI) / 2, 0]}>
      <primitive object={scene.m} />
      <primitive object={scene.grain} />
      {touffes
        ? scene.deco.map((d, i) => {
            d.visible = montre > 0.6;
            return <primitive key={i} object={d} />;
          })
        : null}
    </group>
  );
};

// ——— Caatinga de premier plan ———

export type CaatingaProps = {
  f: number;
  /** centre du bosquet */
  position?: V3;
  /** rayon du bosquet (m) */
  rayon?: number;
  /** arbustes épineux */
  nombre?: number;
  /** cactus colonnes */
  cactus?: number;
  /** vent 0…1 (branches qui frémissent, plus fort en haut) */
  vent?: number;
  graine?: number;
  look?: NomLookPaysage;
  ombresAccelerees?: number;
  /** 0…1 : comme la Plaine, le bosquet tombe quand le front de défrichage le traverse */
  defriche?: number;
};

export const Caatinga: React.FC<CaatingaProps> = ({ f, position = [0, 0, 0], rayon = 5, nombre = 7, cactus = 2, vent = 0.4, graine = 1, look = 'dore', ombresAccelerees, defriche = 0 }) => {
  const scene = useMemo(() => {
    const u = nouveauxUniformsPaysage();
    const p = plantesCaatinga();
    const { mat, ombre } = materiauxPlante(u, { defrichable: true, vent: 1, ombres: true }, 'bosquet');
    const objets: THREE.Mesh[] = [];
    const tot = nombre + cactus;
    for (let k = 0; k < tot; k++) {
      const est = k < cactus;
      const a = k * 2.399 + graine * 1.7, r = rayon * Math.sqrt((k + 0.5) / tot) * (0.8 + 0.4 * hash2(k, graine, 81));
      const geo = est ? p.cactusEpines[k % 2].fine : p.arbustesEpines[(k + graine) % 4].fine;
      const h = est ? p.cactusEpines[k % 2].hauteur : p.arbustesEpines[(k + graine) % 4].hauteur;
      const m = new THREE.Mesh(geo, mat);
      m.customDepthMaterial = ombre;
      m.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      m.rotation.y = hash2(k, graine, 82) * Math.PI * 2;
      const s = est ? 0.85 + 0.3 * hash2(k, graine, 83) : ((2.2 + 1.6 * hash2(k, graine, 83)) / Math.max(1.2, h));
      m.scale.set(s, s, s);
      m.castShadow = true;
      m.receiveShadow = true;
      objets.push(m);
    }
    return { u, objets };
  }, [rayon, nombre, cactus, graine]);
  const lk = lookPaysage(look, ombresAccelerees);
  reglerUniforms(scene.u, { f, look, lk, densite: 1, defriche, vent, brume: 0, centre: position, sauf: [] });
  return (
    <group position={position}>
      {scene.objets.map((o, i) => (
        <primitive key={i} object={o} />
      ))}
    </group>
  );
};

// ——— Poussière dorée en suspension ———

export type PoussiereProps = { f: number; centre: V3; rayon?: number; hauteur?: number; nombre?: number; couleur?: string; taille?: number };

/** Grains de poussière qui flottent et dérivent lentement (à poser entre la caméra et le sujet, contre-jour idéal). */
export const Poussiere: React.FC<PoussiereProps> = ({ f, centre, rayon = 10, hauteur = 4, nombre = 320, couleur = '#ffe0a8', taille = 0.028 }) => {
  const im = useMemo(() => {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: couleur, transparent: true, opacity: 0.75, depthWrite: false }), nombre);
    m.frustumCulled = false;
    return m;
  }, [nombre, couleur]);
  const m4 = new THREE.Matrix4();
  const t = f / 30;
  for (let i = 0; i < nombre; i++) {
    const a = hash2(i, 1, 91) * Math.PI * 2, r = Math.sqrt(hash2(i, 2, 91)) * rayon;
    const y = ((hash2(i, 3, 91) * hauteur + t * (0.05 + 0.08 * hash2(i, 4, 91))) % hauteur) + 0.15;
    const x = centre[0] + Math.cos(a) * r + 0.35 * Math.sin(t * (0.3 + hash2(i, 5, 91) * 0.5) + i);
    const z = centre[2] + Math.sin(a) * r + 0.35 * Math.cos(t * (0.25 + hash2(i, 6, 91) * 0.5) + i * 1.7);
    const s = taille * (0.6 + 0.8 * hash2(i, 7, 91)) * (0.6 + 0.4 * Math.sin(t * 2 + i));
    m4.compose(new THREE.Vector3(x, centre[1] + y, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s));
    im.setMatrixAt(i, m4);
  }
  im.instanceMatrix.needsUpdate = true;
  return <primitive object={im} />;
};

export { butteGrille };
