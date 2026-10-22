import { getMonde } from '../monde';
import { project, V3, Cam } from '../../kit/camera';
const m = getMonde();
const pts: V3[] = [...m.family.map((p) => [p[0], p[1] + 0.35, p[2]] as V3), [m.hero[0], m.hero[1] + 0.35, m.hero[2]]];
const c: V3 = [0, 0, 0];
for (const p of m.family) for (let i = 0; i < 3; i++) c[i] += p[i] / m.family.length;
const rad = (d: number) => (d * Math.PI) / 180;
const res: [number, string][] = [];
for (let az = 10; az <= 80; az += 5) for (let el = -45; el <= -18; el += 3) for (let d = 14; d <= 34; d += 2) {
  const ca = Math.cos(rad(el));
  const dir = [ca * Math.sin(rad(az)), Math.sin(rad(el)), ca * Math.cos(rad(az))];
  const cam: Cam = { pos: [c[0] - dir[0] * d, c[1] - dir[1] * d, c[2] - dir[2] * d], target: c, fov: 40 };
  const s = m.family.map((p) => project(cam, [p[0], p[1] + 0.35, p[2]], 1080, 1920));
  const ok = s.every((q) => q.visible && q.x > 110 && q.x < 970 && q.y > 520 && q.y < 1600);
  if (!ok) continue;
  const xs = s.map((q) => q.x), ys = s.map((q) => q.y);
  const spread = (Math.max(...xs) - Math.min(...xs)) / 860 + (Math.max(...ys) - Math.min(...ys)) / 1080;
  const score = spread * 1 - d / 60 - Math.abs(Math.abs(100 - az) - 65) / 200;
  res.push([score, `az ${az} el ${el} d ${d} spread ${spread.toFixed(2)} ` + s.map((q) => `${q.x.toFixed(0)},${q.y.toFixed(0)}`).join(' ')]);
}
res.sort((a, b) => b[0] - a[0]);
console.log('centroid', c.map((v) => v.toFixed(1)).join(','));
for (const r of res.slice(0, 8)) console.log(r[0].toFixed(2), r[1]);
