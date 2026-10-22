import * as THREE from 'three';
import { EtatDeformation, deformePoint, penteFlexion } from '../deformation';
import { COTES_TOUR as C, Emprise, XS_POTEAUX, ZS_POTEAUX, contour, coupeRect, emprise, formeEtage, poteauValide, rectangles, trous } from './cotes';
import { CleMat, matieresTour } from './matieres';

// Construction de la tour image par image : une liste de boîtes par matière (fonction pure des props), posées
// étage par étage avec la transformation rigide de l'étage (même calcul que SuitTour de deformation.ts).

export type EtatTour = {
  f: number;
  deformation: EtatDeformation;
  etages: number;
  beton: number;
  ecrase: number;
  acier: number;
  noyau: number;
  forme: number;
  vitres: number;
  paratonnerre: number;
  coupe: number;
  lumieres: number;
};

const CAP: Record<CleMat, number> = { plein: 4000, dalle: 6000, noyau: 400, acier: 16000, poutre: 6000, vitre: 9000, coffrage: 8, poussiere: 900, etincelle: 400 };
const geoBase = new THREE.BoxGeometry(1, 1, 1);

export class Lot {
  mesh: THREE.InstancedMesh;
  rest: THREE.InstancedBufferAttribute;
  size: THREE.InstancedBufferAttribute;
  n = 0;
  constructor(public cle: CleMat) {
    const g = geoBase.clone();
    const cap = CAP[cle];
    this.rest = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    this.size = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    g.setAttribute('aRest', this.rest);
    g.setAttribute('aSize', this.size);
    this.mesh = new THREE.InstancedMesh(g, matieresTour()[cle], cap);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = cle !== 'etincelle' && cle !== 'poussiere';
    this.mesh.receiveShadow = cle !== 'etincelle';
  }
}

export type Lots = Record<CleMat, Lot>;
export const creeLots = (): Lots => {
  const r = {} as Lots;
  (Object.keys(CAP) as CleMat[]).forEach((k) => (r[k] = new Lot(k)));
  return r;
};

const cl = (v: number) => Math.max(0, Math.min(1, v));
const ss = (v: number) => {
  const t = cl(v);
  return t * t * (3 - 2 * t);
};
const backOut = (t: number) => {
  const s = 1.7;
  const u = cl(t) - 1;
  return 1 + (s + 1) * u * u * u + s * u * u;
};
const h1 = (i: number, s = 0) => {
  const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/** Petit rebond amorti après un impact (q de 0 à 1). */
const rebond = (q: number) => (q <= 0 || q >= 1 ? 0 : Math.sin(Math.PI * q * 2) * (1 - q) * 0.5 + Math.sin(Math.PI * q) * (1 - q) * 0.5);

const M = new THREE.Matrix4();
const T = new THREE.Matrix4();
const DEG = Math.PI / 180;

/** Avancement local d'une prop qui se propage de bas en haut (fenêtre de `larg` pour chaque étage). */
export const local = (v: number, n: number, larg = 0.15) => cl((v - (1 - larg) * (n / 99)) / larg);

/** Hauteur au repos du sommet de la pile (pour qu'une caméra monte avec les étages). */
export function hautPile(etages: number): number {
  let h = 0;
  for (let n = 0; n < 100; n++) if ((etages - 0.96 * (n / 100)) / 0.04 >= 1) h = 4 * n + 4;
  return h;
}

/** Matrice rigide de l'étage n (repère au repos → monde), identique à SuitTour(y = 4n + 2). */
function matriceEtage(y: number, e: EtatDeformation, out: THREE.Matrix4) {
  const [ox, oy] = deformePoint([0, y, 0], e);
  const a = -(e.penche ?? 0) * DEG - penteFlexion(y, e);
  const c = Math.cos(a);
  const s = Math.sin(a);
  // T(ox, oy) · Rz(a) · T(0, −y)
  out.set(c, -s, 0, ox + s * y, s, c, 0, oy - c * y, 0, 0, 1, 0, 0, 0, 0, 1);
}

export function construit(L: Lots, p: EtatTour) {
  for (const k in L) L[k as CleMat].n = 0;
  const etages = matricesEtages(p.deformation);
  let Mn = etages[0];
  let dyEtage = 0; // décalage vertical au repos de l'étage (chute, tassement)
  let fc = 0; // avancement de la coupe pour l'étage (moitié avant)
  let sxz = 1; // gonflement des étages écrasés

  /** Ajoute une boîte : centre au repos (cx, cy, cz), taille (sx, sy, sz), décalage d'animation (ox, oy, oz). */
  const boite = (cle: CleMat, cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, avant = false, ox = 0, oy = 0, oz = 0, k = 1) => {
    const L1 = L[cle];
    if (L1.n >= CAP[cle]) return;
    let kk = k;
    let px = cx * sxz + ox;
    let py = cy + oy + dyEtage;
    let pz = cz * sxz + oz;
    if (avant && fc > 0) {
      if (fc >= 0.999) return;
      pz += 26 * fc * fc; // rideau : l'étage glisse vers +Z juste avant de s'effacer
    }
    if (kk <= 0.002) return;
    T.makeScale(sx * kk * sxz, sy * kk, sz * kk * sxz);
    T.setPosition(px, py, pz);
    M.multiplyMatrices(Mn, T);
    const i = L1.n++;
    L1.mesh.setMatrixAt(i, M);
    L1.rest.setXYZ(i, cx, cy, cz);
    L1.size.setXYZ(i, sx, sy, sz);
  };

  // ——— tassement (écrasement des étages du bas, annulé étage par étage quand l'acier les remplace) ———
  const tasse: number[] = [];
  let cumul = 0;
  const chute: number[] = [];
  for (let n = 0; n < 100; n++) {
    chute[n] = cumul;
    const a = local(p.acier, n);
    const c = n < 12 && p.beton >= 0.5 ? p.ecrase * 0.3 * Math.pow(1 - n / 12, 1.2) * (1 - ss(a / 0.25)) : 0;
    tasse[n] = c;
    cumul += 4 * c;
  }

  for (let n = 0; n < 100; n++) {
    // ——— empilement : chute depuis 40 m, impact, écrasement-rebond ———
    const s = (p.etages - 0.96 * (n / 100)) / 0.04;
    if (s < 0) break;
    const y0 = 4 * n;
    Mn = etages[n];
    let squash = 1;
    let dyAnim = 0;
    if (s < 1) dyAnim = 40 * (1 - s * s);
    else if (s < 1.6 && p.etages < 1) {
      const q = (s - 1) / 0.6;
      squash = 1 - 0.13 * Math.sin(Math.PI * q) * (1 - q);
      dyAnim = 0.5 * rebond(q);
    }
    dyEtage = dyAnim - chute[n];
    fc = p.coupe <= 0 ? 0 : p.coupe >= 1 ? 1 : cl((y0 + 14 - 418 * (1 - p.coupe)) / 14); // ligne qui descend du sommet au pied
    const fk = formeEtage(p.forme, n);
    const e = emprise(n, fk);
    const t = trous(n);
    const cleT = t.map((r) => r.x0).join(',');
    const a = local(p.acier, n);
    const acierPose = p.beton >= 0.5 ? a : 1; // avancement de l'ossature pour cet étage
    const tas = tasse[n];

    // ——— béton plein ———
    if (p.beton >= 0.5 && a < 0.3) {
      const k = 1 - ss(a / 0.3);
      const hp = 3.96 * (1 - tas) * squash * k;
      sxz = 1 + tas * 0.08;
      const yc = y0 + 0.02 + hp / 2;
      for (const r of rectangles(e, e.zb, 0, [], '')) boite('plein', (r.x0 + r.x1) / 2, yc, (r.z0 + Math.min(r.z1, -0.02)) / 2, r.x1 - r.x0, hp, Math.min(r.z1, -0.02) - r.z0);
      for (const r of rectangles(e, 0, e.zf, [], '')) boite('plein', (r.x0 + r.x1) / 2, yc, (Math.max(r.z0, -0.01) + r.z1) / 2, r.x1 - r.x0, hp, r.z1 - Math.max(r.z0, -0.01), true);
      sxz = 1;
      if (a > 0) poussiere(n, a / 0.3, e, 10, 5);
    }
    if (tas > 0.01 && p.ecrase > 0 && p.ecrase < 1) poussiereEcrase(n, e);
    if (s >= 1 && s < 2 && p.etages < 1) poussiere(n, s - 1, e, 12, 7);

    // ——— ossature : dalle, poteaux en I, poutres ———
    if (acierPose > 0.15) {
      const aP = cl((acierPose - 0.15) / 0.4); // chute des poteaux
      const dyP = 14 * (1 - aP * aP) + 0.35 * rebond(cl((acierPose - 0.55) / 0.2));
      const aB = cl((acierPose - 0.35) / 0.35);
      const dyB = 10 * (1 - aB * aB) + 0.3 * rebond(cl((acierPose - 0.7) / 0.2));
      const kD = backOut(cl((acierPose - 0.5) / 0.3));
      const hD = 0.38 * squash;
      // dalle
      if (acierPose > 0.5) {
        for (const r of rectangles(e, e.zb, 0, t, cleT)) {
          const z1 = Math.min(r.z1, -0.02);
          boite('dalle', (r.x0 + r.x1) / 2, y0 + 0.02 + hD / 2, (r.z0 + z1) / 2, (r.x1 - r.x0) * kD, hD, (z1 - r.z0) * kD);
        }
        const tAv = t.filter((r) => r.z1 > 0);
        for (const r of rectangles(e, 0, e.zf, tAv, tAv.length ? 'a' : '')) {
          const z0 = Math.max(r.z0, -0.01);
          boite('dalle', (r.x0 + r.x1) / 2, y0 + 0.02 + hD / 2, (z0 + r.z1) / 2, (r.x1 - r.x0) * kD, hD, (r.z1 - z0) * kD, true);
        }
      }
      // poteaux (profil en I : deux semelles + âme), du dessus de la dalle au dessous de la suivante
      const hP = 3.53 * squash;
      const yP = y0 + 0.42 + hP / 2;
      const valides: boolean[][] = [];
      XS_POTEAUX.forEach((x, i) => {
        valides[i] = [];
        ZS_POTEAUX.forEach((z, j) => {
          const ok = poteauValide(n, e, x, z);
          valides[i][j] = ok;
          if (!ok || aP <= 0) return;
          const av = z > 0;
          boite('acier', x, yP, z - 0.38, 0.9, hP, 0.14, av, 0, dyP);
          boite('acier', x, yP, z + 0.38, 0.9, hP, 0.14, av, 0, dyP);
          boite('acier', x, yP, z, 0.16, hP, 0.62, av, 0, dyP);
          if (acierPose > 0.55 && acierPose < 0.75) etincelles(n, x, z, (acierPose - 0.55) / 0.2);
        });
      });
      // poutres sous la dalle suivante
      if (aB > 0) {
        const yB = y0 + 3.97 - 0.3 * squash;
        const hB = 0.6 * squash;
        const ok = (x0: number, x1: number, z0: number, z1: number) => {
          const r = { x0, x1, z0, z1 };
          if (x0 < 5.7 && x1 > -5.7 && z0 < 5.7 && z1 > -5.7) return false;
          return !t.some((h) => coupeRect(h, r));
        };
        for (let j = 0; j < ZS_POTEAUX.length; j++)
          for (let i = 0; i + 1 < XS_POTEAUX.length; i++) {
            if (!valides[i][j] || !valides[i + 1][j]) continue;
            const z = ZS_POTEAUX[j];
            const xa = XS_POTEAUX[i] + 0.45;
            const xb = XS_POTEAUX[i + 1] - 0.45;
            if (!ok(xa, xb, z - 0.2, z + 0.2)) continue;
            boite('poutre', (xa + xb) / 2, yB, z, xb - xa, hB, j === 2 ? 0.3 : 0.36, z > 0, 0, dyB);
          }
        for (let i = 0; i < XS_POTEAUX.length; i++)
          for (let j = 0; j + 1 < ZS_POTEAUX.length; j++) {
            if (!valides[i][j] || !valides[i][j + 1]) continue;
            const za = ZS_POTEAUX[j] + 0.45;
            const zb = ZS_POTEAUX[j + 1] - 0.45;
            if (za < 0 && zb > 0) continue; // ne traverse pas le plan de coupe
            const x = XS_POTEAUX[i];
            if (!ok(x - 0.2, x + 0.2, za, zb)) continue;
            boite('poutre', x, yB + 0.01, (za + zb) / 2, 0.34, hB - 0.02, zb - za, za > 0, 0, dyB);
          }
      }
    }

    // ——— mur-rideau ———
    const v = local(p.vitres, n);
    if (v > 0 && acierPose >= 1) {
      const kv = ss(v / 0.7);
      const dyV = 3.5 * (1 - kv) + 0.2 * rebond(cl((v - 0.7) / 0.3));
      for (const ar of contour(e)) {
        const longX = ar.axe === 'x';
        let a0 = ar.a0;
        let a1 = ar.a1;
        // pas de recouvrement au plan de coupe ; petit débord aux angles ailleurs
        if (!longX) {
          a0 = a0 === 0 && ar.avant ? -0.01 : a0 - 0.08;
          a1 = a1 === 0 && !ar.avant ? -0.04 : a1 + 0.08;
        } else {
          a0 -= 0.08;
          a1 += 0.08;
        }
        const pos = ar.pos + ar.dehors * 0.08;
        const h = longX ? 3.56 : 3.54;
        const yc = y0 + 0.42 + (longX ? 1.78 : 1.79);
        if (longX) boite('vitre', (a0 + a1) / 2, yc, pos, a1 - a0, h * kv, 0.06, ar.avant, 0, dyV);
        else boite('vitre', pos, yc, (a0 + a1) / 2, 0.06, h * kv, a1 - a0, ar.avant, 0, dyV);
      }
    }

    // ——— terrasse quand l'étage suivant recule (gradins, couronne) : 3 cm en retrait de chaque face ———
    if (n < 99 && acierPose > 0.5) {
      const e2 = emprise(n + 1, formeEtage(p.forme, n + 1));
      if (e2.x1 !== e.x1 || e2.zf !== e.zf || e2.r !== e.r) {
        const yT = y0 + 4.17;
        for (const r of rectangles(e, e.zb, 0, t, cleT)) {
          const z1 = Math.min(r.z1 - 0.03, -0.05);
          boite('dalle', (r.x0 + r.x1) / 2, yT, (r.z0 + 0.03 + z1) / 2, r.x1 - r.x0 - 0.06, 0.37, z1 - r.z0 - 0.03);
        }
        for (const r of rectangles(e, 0, e.zf, [], '')) {
          const z0 = Math.max(r.z0 + 0.03, 0.02);
          boite('dalle', (r.x0 + r.x1) / 2, yT, (z0 + r.z1 - 0.03) / 2, r.x1 - r.x0 - 0.06, 0.37, r.z1 - 0.03 - z0, true);
        }
      }
    }

    // ——— noyau (dos jusqu'à z = +0,03, avant à partir de +0,04) ———
    const hN = p.noyau * C.noyau.yHaut;
    if (hN > y0 && y0 < C.noyau.yHaut) {
      const hs = Math.min(4.02, hN - y0) * (y0 + 4 <= hN ? 1 : 1);
      const yc = y0 + hs / 2;
      boite('noyau', 0, yc, -2.485, 10, hs, 5.03);
      boite('noyau', 0, yc, 2.52, 10, hs, 4.96, true);
      if (p.noyau < 1 && hN - y0 <= 4.02) {
        const yt = hN - 0.5;
        boite('coffrage', 0, yt, -5.25, 11, 1.4, 0.5);
        boite('coffrage', 0, yt + 0.01, 5.25, 11, 1.4, 0.5, true);
        boite('coffrage', -5.25, yt + 0.02, -2.78, 0.5, 1.38, 5.44);
        boite('coffrage', 5.25, yt + 0.02, -2.78, 0.5, 1.38, 5.44);
      }
    }

    // ——— toit et paratonnerre ———
    if (n === 99) {
      const eT = e;
      for (const r of rectangles(eT, eT.zb, 0, [], '')) boite('dalle', (r.x0 + r.x1) / 2, 400.2, (r.z0 + Math.min(r.z1, -0.02)) / 2, r.x1 - r.x0, 0.4, Math.min(r.z1, -0.02) - r.z0);
      for (const r of rectangles(eT, 0, eT.zf, [], '')) boite('dalle', (r.x0 + r.x1) / 2, 400.2, (Math.max(r.z0, -0.01) + r.z1) / 2, r.x1 - r.x0, 0.4, r.z1 - Math.max(r.z0, -0.01), true);
      if (p.paratonnerre > 0) {
        const P = C.paratonnerre;
        const k = backOut(p.paratonnerre);
        const lg = P.longueur * k;
        boite('poutre', P.x, C.toit + P.socle / 2, P.z, 1.8, P.socle * ss(p.paratonnerre / 0.3), 1.8);
        boite('acier', P.x, C.toit + P.socle + lg / 2, P.z, 0.32, lg, 0.32);
        boite('acier', P.x, C.toit + P.socle + lg + 0.25, P.z, 0.6 * k, 0.6 * k, 0.6 * k);
      }
    }
  }

  for (const k in L) {
    const l = L[k as CleMat];
    l.mesh.count = l.n;
    l.mesh.instanceMatrix.needsUpdate = true;
    l.rest.needsUpdate = true;
    l.size.needsUpdate = true;
  }

  // ——— particules ———
  function poussiere(n: number, q: number, e: Emprise, nb: number, portee: number) {
    if (q <= 0 || q >= 1) return;
    for (let i = 0; i < nb; i++) {
      const cote = i % 4;
      const u = h1(i, n) * 2 - 1;
      const out = 1 + portee * Math.sqrt(q) * (0.6 + 0.4 * h1(i, n + 7));
      let x = 0;
      let z = 0;
      if (cote === 0) (x = e.x1 + out), (z = u * e.zf);
      else if (cote === 1) (x = e.x0 - out), (z = u * e.zf);
      else if (cote === 2) (x = u * e.x1), (z = e.zf + out);
      else (x = u * e.x1), (z = e.zb - out);
      const sz = 1.7 * (1 - q) * (0.5 + 0.5 * h1(i, n + 3));
      boite('poussiere', x, 4 * n + 0.6 + 2.2 * q * h1(i, n + 5), z, sz, sz, sz);
    }
  }
  function poussiereEcrase(n: number, e: Emprise) {
    const A = Math.sin(Math.PI * cl(p.ecrase));
    for (let i = 0; i < 6; i++) {
      const ph = (p.ecrase * 3 + h1(i, n * 13)) % 1;
      const cote = i % 3;
      const u = h1(i, n + 11) * 2 - 1;
      const out = 0.6 + 5 * ph;
      const x = cote === 0 ? e.x1 + out : cote === 1 ? e.x0 - out : u * e.x1;
      const z = cote === 2 ? e.zf + out : u * 18;
      const sz = 1.5 * (1 - ph) * A;
      if (sz > 0.05) boite('poussiere', x, 4 * n + 1 + 3 * ph, z, sz, sz, sz);
    }
  }
  function etincelles(n: number, x: number, z: number, q: number) {
    for (let i = 0; i < 4; i++) {
      const ang = h1(i, n + x * 3 + z) * Math.PI * 2;
      const r = 0.4 + 2.6 * q;
      const sz = 0.32 * (1 - q);
      boite('etincelle', x + Math.cos(ang) * r, 4 * n + 4 + 1.2 * q - 2.5 * q * q, z + Math.sin(ang) * r * 0.6, sz, sz, sz, z > 0);
    }
  }
}

function matricesEtages(e: EtatDeformation): THREE.Matrix4[] {
  const r: THREE.Matrix4[] = [];
  for (let n = 0; n < 100; n++) {
    const m = new THREE.Matrix4();
    matriceEtage(4 * n + 2, e, m);
    r.push(m);
  }
  return r;
}
