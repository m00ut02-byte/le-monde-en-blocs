// Contrôle hors rendu du plan D : projette chaque castor de famille() (pieds + haut de la tête + largeur)
// sur toute la durée du plan, et vérifie que les nageurs ne rentrent pas dans la hutte.
// Compiler puis lancer :
//   npx esbuild src/blocs/castor/tests/.check_assemblage.ts --bundle --platform=node --outfile=<scratch>/check.cjs --log-level=error && node <scratch>/check.cjs
import { getMonde, LODGE } from '../monde';
import { camAt } from '../camera';
import { project, V3 } from '../../kit/camera';
import { cycleBranche, deplacementCastor } from '../perso/poses';
import { famille } from '../famille';
import { SHOTS, W, H } from '../timing';

const m = getMonde();
const SOUS = [1300, 1460];
let alertes = 0;
for (const c of famille()) {
  const lignes: string[] = [];
  let minW = 1e9, maxW = 0, sortie = '';
  for (let f = SHOTS.D.from; f < SHOTS.D.to; f += 1) {
    const l = f - c.debut;
    const d = deplacementCastor(c.action, l, c.taille, cycleBranche(c.graine));
    const yr = (c.yaw * Math.PI) / 180;
    const px = c.at[0] + Math.sin(yr) * d, pz = c.at[2] + Math.cos(yr) * d;
    const y = c.action === 'nage' ? m.waterY : m.grid.top(Math.floor(px), Math.floor(pz), true) + 1;
    const cam = camAt(f);
    const pied = project(cam, [px, y, pz] as V3, W, H);
    const tete = project(cam, [px, y + 0.9 * c.taille, pz] as V3, W, H);
    // largeur : ±0,5 × taille perpendiculairement au regard de la caméra (approx. : selon X du monde)
    const g = project(cam, [px - 0.55 * c.taille, y + 0.4 * c.taille, pz] as V3, W, H);
    const dr = project(cam, [px + 0.55 * c.taille, y + 0.4 * c.taille, pz] as V3, W, H);
    const larg = Math.abs(dr.x - g.x);
    minW = Math.min(minW, larg);
    maxW = Math.max(maxW, larg);
    const hors = pied.x < 40 || pied.x > W - 40 || tete.y < 120 || pied.y > H - 40;
    const sousTitre = pied.y > SOUS[0] && tete.y < SOUS[1];
    if (hors && !sortie) sortie = `HORS CADRE dès f${f}`;
    if (c.action === 'nage') {
      const dh = Math.hypot(px - LODGE.x, pz - LODGE.z);
      if (dh < LODGE.r + 0.6 * c.taille && !sortie.includes('HUTTE')) {
        sortie += ` HUTTE f${f} (d=${dh.toFixed(2)})`;
      }
    }
    if ((f - SHOTS.D.from) % 24 === 0 || f === SHOTS.D.to - 1) {
      lignes.push(`f${f}:(${px.toFixed(1)},${pz.toFixed(1)}) pied ${pied.x.toFixed(0)},${pied.y.toFixed(0)} tête y${tete.y.toFixed(0)}${sousTitre ? ' [sous-titres]' : ''}`);
    }
  }
  if (sortie) alertes++;
  console.log(`${c.graine.padEnd(9)} larg ${minW.toFixed(0)}-${maxW.toFixed(0)} px ${sortie}\n   ${lignes.join('\n   ')}`);
}
const hutte = project(camAt(SHOTS.D.from), [LODGE.x, 24 + LODGE.h, LODGE.z] as V3, W, H);
console.log(`hutte (sommet) à f${SHOTS.D.from} : ${hutte.x.toFixed(0)},${hutte.y.toFixed(0)}`);
console.log(alertes ? `${alertes} alerte(s)` : 'OK : tout le monde dans le cadre, nageurs hors de la hutte');
