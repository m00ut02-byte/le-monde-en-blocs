// Géométrie souple : formes « tube » autour d'une colonne vertébrale, lissage de contours.

export type P = { x: number; y: number };
export const add = (a: P, b: P): P => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a: P, b: P): P => ({ x: a.x - b.x, y: a.y - b.y });
export const mul = (a: P, k: number): P => ({ x: a.x * k, y: a.y * k });
export const mid = (a: P, b: P): P => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
export const len = (a: P) => Math.hypot(a.x, a.y);
export const norm = (a: P): P => { const l = len(a) || 1; return { x: a.x / l, y: a.y / l }; };
export const rot = (p: P, a: number): P => ({ x: p.x * Math.cos(a) - p.y * Math.sin(a), y: p.x * Math.sin(a) + p.y * Math.cos(a) });

/** Points le long d'une Bézier quadratique. */
export function quadPts(a: P, c: P, b: P, n: number): P[] {
  return Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1), u = 1 - t;
    return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
  });
}

/** Contour fermé lissé (Catmull-Rom → Bézier cubiques). */
export function closedSmooth(pts: P[]): string {
  const n = pts.length;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)} `;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += `C ${c1.x.toFixed(1)} ${c1.y.toFixed(1)} ${c2.x.toFixed(1)} ${c2.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)} `;
  }
  return d + 'Z';
}

/** Normale « gauche » d'une colonne à l'indice i (vers le bas si la colonne va vers la droite). */
export function normalAt(spine: P[], i: number): P {
  const a = spine[Math.max(0, i - 1)], b = spine[Math.min(spine.length - 1, i + 1)];
  const t = norm(sub(b, a));
  return { x: -t.y, y: t.x };
}

/** Contour d'un tube à rayons variables, bouts arrondis. */
export function tube(spine: P[], radii: number[], cap = 6): P[] {
  const n = spine.length;
  const left: P[] = [], right: P[] = [];
  for (let i = 0; i < n; i++) {
    const nm = normalAt(spine, i);
    left.push(add(spine[i], mul(nm, radii[i])));
    right.push(sub(spine[i], mul(nm, radii[i])));
  }
  const tangent = (i: number) => norm(sub(spine[Math.min(n - 1, i + 1)], spine[Math.max(0, i - 1)]));
  const endCap: P[] = [], startCap: P[] = [];
  const te = tangent(n - 1), ne = normalAt(spine, n - 1);
  const ts = tangent(0), ns = normalAt(spine, 0);
  for (let k = 1; k < cap; k++) {
    const th = (Math.PI * k) / cap;
    endCap.push(add(spine[n - 1], mul(add(mul(ne, Math.cos(th)), mul(te, Math.sin(th))), radii[n - 1])));
    startCap.push(add(spine[0], mul(add(mul(ns, -Math.cos(th)), mul(ts, -Math.sin(th))), radii[0])));
  }
  return [...left, ...endCap, ...right.reverse(), ...startCap];
}

/** Ellipse en chemin SVG. */
export const ellD = (cx: number, cy: number, rx: number, ry: number) =>
  `M ${cx - rx} ${cy} C ${cx - rx} ${cy - ry * 0.552} ${cx - rx * 0.552} ${cy - ry} ${cx} ${cy - ry} C ${cx + rx * 0.552} ${cy - ry} ${cx + rx} ${cy - ry * 0.552} ${cx + rx} ${cy} C ${cx + rx} ${cy + ry * 0.552} ${cx + rx * 0.552} ${cy + ry} ${cx} ${cy + ry} C ${cx - rx * 0.552} ${cy + ry} ${cx - rx} ${cy + ry * 0.552} ${cx - rx} ${cy} Z`;
