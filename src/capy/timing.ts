// Grille de temps du storyboard (storyboards/capybara-crottes/STORYBOARD.md)
// 100 BPM, 30 i/s → 1 temps = 18 images, 1 mesure = 72 images. 19 mesures = 1 368 images (45,6 s).

export const FPS = 30;
export const BPM = 100;
export const BEAT = 18;
export const BAR = 72;
export const TOTAL = 19 * BAR;

/** Image GLOBALE de la mesure `bar`, temps `beat` (1-4), + `sub` fractions de temps (0.5 = croche). */
export const at = (bar: number, beat = 1, sub = 0) => (bar - 1) * BAR + (beat - 1 + sub) * BEAT;

export type ChapterId = 1 | 2 | 3 | 4 | 5 | 6;
export const CHAPTERS: { id: ChapterId; startBar: number; endBar: number; from: number; duration: number }[] = [
  { id: 1, startBar: 1, endBar: 2 },
  { id: 2, startBar: 3, endBar: 6 },
  { id: 3, startBar: 7, endBar: 10 },
  { id: 4, startBar: 11, endBar: 13 },
  { id: 5, startBar: 14, endBar: 16 },
  { id: 6, startBar: 17, endBar: 19 },
].map((c) => ({ ...c, id: c.id as ChapterId, from: at(c.startBar), duration: (c.endBar - c.startBar + 1) * BAR }));

/**
 * Dans un chapitre (où useCurrentFrame() est LOCAL au chapitre) :
 * const t = beatClock(startBar); t(5, 3) → image locale de M5.3.
 */
export const beatClock = (startBar: number) => (bar: number, beat = 1, sub = 0) => at(bar, beat, sub) - at(startBar);
