// Export d'une animation HTML (window.renderAt(t), window.DURATION, window.READY) en MP4 ou en images fixes.
//   node recettes/export.mjs recettes/lessive/index.html out/lessive.mp4
//   node recettes/export.mjs recettes/lessive/index.html --stills out/stills 1 3.5 5 ...
import puppeteer from 'puppeteer-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [, , html, target, ...rest] = process.argv;
const FPS = 30;
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--allow-file-access-from-files', '--hide-scrollbars', '--force-device-scale-factor=1', '--font-render-hinting=none'],
});
const page = await browser.newPage();
page.on('pageerror', (e) => console.error('page error:', e.message));
await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(path.resolve(html)).href + '?export=1', { waitUntil: 'networkidle0' });
await page.waitForFunction('window.READY === true', { timeout: 15000 });

if (target === '--stills') {
  const [dir, ...times] = rest;
  fs.mkdirSync(dir, { recursive: true });
  for (const t of times) {
    await page.evaluate((x) => window.renderAt(x), parseFloat(t));
    await page.screenshot({ path: path.join(dir, `t${String(t).padStart(5, '0')}.png`) });
  }
  console.log(`${times.length} images -> ${dir}`);
} else {
  const dur = await page.evaluate('window.DURATION');
  const N = Math.round(dur * FPS);
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '17', '-preset', 'medium', '-movflags', '+faststart', target],
    { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now();
  for (let i = 0; i < N; i++) {
    await page.evaluate((x) => window.renderAt(x), i / FPS);
    const buf = await page.screenshot({ type: 'png', optimizeForSpeed: true });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (i % 150 === 0) console.log(`image ${i}/${N}  (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  console.log(`MP4 -> ${target}  (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
}
await browser.close();
