// Rend plusieurs images dans UNE seule session (un seul empaquetage, un seul navigateur) : ~40 s gagnées par image.
// Usage (depuis la racine du projet) : node src/blocs/marque/c/outils/rendre.mjs <taches.json>
// taches.json : [{ "composition": "MarqueCLogo", "image": 0, "sortie": "out/…/logo.png", "props": {…}, "echelle": 1 }, …]
import { bundle } from '@remotion/bundler';
import { openBrowser, renderStill, selectComposition } from '@remotion/renderer';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../..');
const taches = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const gl = { gl: 'angle' };
const t0 = Date.now();
const serveUrl = await bundle({ entryPoint: path.join(racine, 'src/index.ts') });
console.log(`empaquetage : ${Math.round((Date.now() - t0) / 1000)} s`);
const navigateur = await openBrowser('chrome', { chromiumOptions: gl });
for (const t of taches) {
  const debut = Date.now();
  const inputProps = t.props ?? {};
  const composition = await selectComposition({ serveUrl, id: t.composition, inputProps, puppeteerInstance: navigateur, chromiumOptions: gl });
  const sortie = path.resolve(racine, t.sortie);
  fs.mkdirSync(path.dirname(sortie), { recursive: true });
  await renderStill({ composition, serveUrl, frame: t.image ?? 0, output: sortie, inputProps, puppeteerInstance: navigateur, chromiumOptions: gl, scale: t.echelle ?? 1, logLevel: 'error' });
  console.log(`${t.sortie} : ${Math.round((Date.now() - debut) / 1000)} s`);
}
await navigateur.close({ silent: true });
