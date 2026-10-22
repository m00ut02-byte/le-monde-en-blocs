// Spline Catmull-Rom échantillonnée + abscisse curviligne : la loutre « suit » ce chemin
// (le corps passe exactement là où la tête est passée → ondulation naturelle, sans articulation).
import { Vec } from './util';

export type PathPt = { x: number; y: number; tx: number; ty: number };

export function catmullRom(pts: Vec[], per = 40): Vec[] {
  const out: Vec[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      out.push({
        x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
      });
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

export class Polyline {
  pts: Vec[];
  cum: number[] = [0];
  total = 0;
  per: number;
  constructor(way: Vec[], per = 40) {
    this.per = per;
    this.pts = catmullRom(way, per);
    for (let i = 1; i < this.pts.length; i++) {
      this.cum.push(this.cum[i - 1] + Math.hypot(this.pts[i].x - this.pts[i - 1].x, this.pts[i].y - this.pts[i - 1].y));
    }
    this.total = this.cum[this.cum.length - 1];
  }
  /** abscisse curviligne du point de passage k */
  mark(k: number) {
    return this.cum[Math.min(this.cum.length - 1, k * this.per)];
  }
  /** point + tangente unitaire (dans le sens des d croissants) à l'abscisse d */
  at(d: number): PathPt {
    const c = this.cum;
    if (d <= 0) {
      const a = this.pts[0], b = this.pts[1];
      const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const tx = (b.x - a.x) / l, ty = (b.y - a.y) / l;
      return { x: a.x + tx * d, y: a.y + ty * d, tx, ty };
    }
    if (d >= this.total) {
      const n = this.pts.length;
      const a = this.pts[n - 2], b = this.pts[n - 1];
      const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const tx = (b.x - a.x) / l, ty = (b.y - a.y) / l;
      return { x: b.x + tx * (d - this.total), y: b.y + ty * (d - this.total), tx, ty };
    }
    let lo = 0, hi = c.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (c[mid] <= d) lo = mid;
      else hi = mid;
    }
    const a = this.pts[lo], b = this.pts[hi];
    const seg = c[hi] - c[lo] || 1;
    const u = (d - c[lo]) / seg;
    // tangente lissée sur les voisins
    const a2 = this.pts[Math.max(0, lo - 2)], b2 = this.pts[Math.min(this.pts.length - 1, hi + 2)];
    const l = Math.hypot(b2.x - a2.x, b2.y - a2.y) || 1;
    return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, tx: (b2.x - a2.x) / l, ty: (b2.y - a2.y) / l };
  }
}
