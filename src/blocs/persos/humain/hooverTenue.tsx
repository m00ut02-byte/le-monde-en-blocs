import React from 'react';
import { Box, Joint } from '../../kit/rig';
import type { V3 } from '../../kit/camera';
import { rnd } from '../../kit/textures';
import { G } from './poses';
import type { Pose } from './poses';
import { grainHoover, texHoover } from './hooverTextures';
import type { HabitsHoover } from './hooverTextures';

// Pièces en relief des personnages de la vidéo 10 (barrage, 1931) : casque rigide rond « bouilli » noir des ouvriers et
// des acrobates, chapeau mou clair de l'ingénieur, ceinture du baudrier ; et les accessoires dessinés par les gestes
// (selle de corde, marteau-piqueur, bâton de dynamite à mèche qui grésille, allumette, plan de l'ingénieur, tuyau d'air).
// Les mêmes objets existent seuls (exportés aussi par src/blocs/hoover/objets/Outils.tsx).

const T = G.tete;
const [TW, TH, TD] = G.torse;
const deg = (r: number) => (r * 180) / Math.PI;

/** Accessoire dessiné par un geste (repère de l'action). Voir ObjetsHoover. */
export type ObjetHoover = {
  type: 'selle' | 'marteau' | 'dynamite' | 'allumette' | 'plan' | 'brin';
  /** origine de l'objet (selle : centre du dessus de la planche ; marteau : la pointe ; dynamite : le pied du bâton ; plan : le centre) */
  p: V3;
  r: V3;
  /** brin : second bout */
  q?: V3;
  /** selle : hauteur de l'écarteur ; marteau : vibration 0…1 ; dynamite : mèche brûlée 0…1 ; allumette : flamme 0…1 ; plan : ouverture 0…1 ; brin : épaisseur */
  v?: number;
  /** image (étincelles, flamme) */
  f?: number;
  /** dynamite : mèche allumée ; brin : couleur */
  allume?: boolean;
  couleur?: string;
};
/** Ce que les gestes de la vidéo 10 ajoutent à la pose (lu par <Humain>). */
export type ExtraHoover = { objets?: ObjetHoover[] };
export type PoseHoover = Pose & { hoo?: ExtraHoover };

// ——— Coiffes ———
/** Casque rigide rond « bouilli » noir (1931), petit bord tout autour. Origine : centre du dessous du bord ; +Z = devant. */
export const CasqueBouilli: React.FC = () => {
  const n = grainHoover('casqueN', ['#1e1e21', '#232326', '#1a1a1c'], 8, 8);
  const cl = grainHoover('casqueC', ['#3c3d42', '#34353a', '#2c2d31'], 8, 4);
  return (
    <>
      <Box size={[0.78, 0.035, 0.84]} at={[0, 0.018, 0.01]} skin={{ py: cl, ny: n, px: n, nx: n, pz: n, nz: n }} />
      <Box size={[0.67, 0.13, 0.69]} at={[0, 0.1, 0]} skin={n} />
      <Box size={[0.58, 0.09, 0.6]} at={[0, 0.205, 0]} skin={{ py: cl, px: n, nx: n, pz: n, nz: n, ny: n }} />
      <Box size={[0.44, 0.06, 0.46]} at={[0, 0.275, 0]} skin={cl} />
      {/* nervure du dessus et reflet */}
      <Box size={[0.08, 0.03, 0.42]} at={[0, 0.315, 0]} color="#4a4b51" />
      <Box size={[0.1, 0.012, 0.14]} at={[0.12, 0.31, 0.08]} color="#6a6c74" />
    </>
  );
};
/** Chapeau mou clair de l'ingénieur (feutre beige à ruban brun). Origine : centre du dessous du bord. */
export const ChapeauIngenieur: React.FC = () => {
  const g = grainHoover('mouIng', ['#c8b48a', '#c0ac82', '#d0bc92'], 8, 8);
  return (
    <>
      <Joint rot={[8, 0, 0]}>
        <Box size={[0.9, 0.035, 0.88]} at={[0, 0.018, 0]} skin={g} />
      </Joint>
      <Box size={[0.62, 0.07, 0.62]} at={[0, 0.065, 0]} color="#4a3020" />
      <Box size={[0.6, 0.16, 0.6]} at={[0, 0.17, 0]} skin={g} />
      <Box size={[0.2, 0.05, 0.5]} at={[0.15, 0.27, 0]} skin={g} />
      <Box size={[0.2, 0.05, 0.5]} at={[-0.15, 0.27, 0]} skin={g} />
    </>
  );
};
/** Coiffe d'une tenue de la vidéo 10 (repère du centre de la tête) ; suit p.chapeau. */
export const CoiffeHoover: React.FC<{ cleTex: string; p: Pose; coiffe: boolean }> = ({ cleTex, p, coiffe }) => {
  if (!coiffe) return null;
  const c = p.chapeau;
  const n = cleTex.split(':')[0];
  return (
    <Joint at={[0, T / 2 - 0.05 + c.dy, -0.01]} rot={[c.rx - 3, c.ry ?? 0, c.rz]}>
      {n === 'ingenieur1931' ? <ChapeauIngenieur /> : <CasqueBouilli />}
    </Joint>
  );
};

// ——— Sur le buste (repère du buste : origine à la taille) ———
/** Ceinture en relief du baudrier (acrobate) avec son anneau d'acier devant. */
export const BusteHoover: React.FC<{ cleTex: string; hb: HabitsHoover }> = ({ cleTex, hb }) => {
  if (!cleTex.startsWith('acrobate')) return null;
  const s = grainHoover('sangle', hb.tons.baudrier, 8, 2);
  return (
    <>
      <Box size={[TW + 0.03, 0.1, TD + 0.03]} at={[0, 0.07, 0]} skin={s} />
      <Box size={[0.1, 0.1, 0.04]} at={[0, 0.06, TD / 2 + 0.03]} color="#8d9096" />
      <Box size={[0.05, 0.05, 0.045]} at={[0, 0.06, TD / 2 + 0.035]} color="#3a3c40" />
    </>
  );
};

// ——— Objets ———
const CHANVRE = ['#b39462', '#a88a58', '#bd9e6c', '#9c7f50'];
const ACIER = '#8d9096', ACIER_F = '#55585e', FONTE = '#2c2d31';
/** Brin droit (corde, sangle, tuyau) entre deux points. */
export const Brin: React.FC<{ de: V3; a: V3; ep?: number; couleur?: string; tons?: string[] }> = ({ de, a, ep = 0.035, couleur, tons = CHANVRE }) => {
  const d: V3 = [a[0] - de[0], a[1] - de[1], a[2] - de[2]];
  const L = Math.hypot(d[0], d[1], d[2]) || 1e-4;
  const yaw = deg(Math.atan2(d[0], d[2]));
  const pitch = deg(Math.atan2(Math.hypot(d[0], d[2]), d[1]));
  return (
    <Joint at={[(de[0] + a[0]) / 2, (de[1] + a[1]) / 2, (de[2] + a[2]) / 2]} rot={[0, yaw, 0]}>
      <Joint rot={[pitch, 0, 0]}>
        {couleur ? <Box size={[ep, L, ep]} color={couleur} /> : <Box size={[ep, L, ep]} skin={grainHoover(`brin${tons.join('')}`, tons, 2, 16)} />}
      </Joint>
    </Joint>
  );
};
/** Hauteurs de la selle de corde (bosun's chair) : planche, écarteur au-dessus de la tête, anneau d'accroche de la corde. */
export const SELLE = { largeur: 0.7, profondeur: 0.28, ecarteur: 1.8, anneau: 1.95 };
/**
 * Selle de corde des acrobates : planche sous les cuisses, deux sangles qui montent de chaque côté jusqu'à l'écarteur
 * au-dessus de la tête, puis un V jusqu'à l'anneau où s'accroche la corde (`<Corde a={anneau} />`). Origine = centre du
 * dessus de la planche ; `haut` = hauteur de l'écarteur (défaut SELLE.ecarteur).
 */
export const SelleCorde: React.FC<{ haut?: number }> = ({ haut = SELLE.ecarteur }) => {
  const bois = grainHoover('selleBois', ['#7a5434', '#71502f', '#84603d'], 8, 3);
  const W = SELLE.largeur / 2;
  const anneau = haut + (SELLE.anneau - SELLE.ecarteur);
  return (
    <>
      <Box size={[SELLE.largeur, 0.05, SELLE.profondeur]} at={[0, -0.025, 0]} skin={bois} />
      {[1, -1].map((sx) => (
        <React.Fragment key={sx}>
          <Brin de={[sx * (W - 0.03), -0.02, 0.02]} a={[sx * (W - 0.03), haut, 0.02]} ep={0.04} />
          <Brin de={[sx * (W - 0.03), haut, 0.02]} a={[0, anneau, 0.02]} ep={0.04} />
        </React.Fragment>
      ))}
      <Box size={[SELLE.largeur + 0.04, 0.05, 0.05]} at={[0, haut, 0.02]} skin={bois} />
      <Box size={[0.08, 0.08, 0.03]} at={[0, anneau, 0.02]} color={ACIER} />
    </>
  );
};
/** Longueurs du marteau-piqueur (origine = la pointe, +Y vers les poignées). */
export const MARTEAU = { pointe: 0.2, corps: 0.56, poignees: 0.7, largeur: 0.5 };
/** Marteau-piqueur pneumatique (fleuret, corps, culasse, poignées en T, départ du tuyau d'air). Origine = la pointe ; +Y vers les poignées. */
export const MarteauPiqueur: React.FC<{ tuyau?: boolean }> = ({ tuyau = true }) => {
  const corps = grainHoover('mpCorps', ['#3a3c42', '#34363b', '#40424a'], 4, 10);
  return (
    <>
      <Box size={[0.035, MARTEAU.pointe, 0.035]} at={[0, MARTEAU.pointe / 2, 0]} color="#b7bac0" />
      <Box size={[0.02, 0.05, 0.02]} at={[0, 0.02, 0]} color="#d8dade" />
      <Box size={[0.09, 0.06, 0.09]} at={[0, MARTEAU.pointe + 0.03, 0]} color={ACIER_F} />
      <Box size={[0.14, MARTEAU.corps - MARTEAU.pointe - 0.06, 0.14]} at={[0, (MARTEAU.corps + MARTEAU.pointe + 0.06) / 2, 0]} skin={corps} />
      {[0.36, 0.43, 0.5].map((y) => (
        <Box key={y} size={[0.155, 0.02, 0.155]} at={[0, y, 0]} color={FONTE} />
      ))}
      <Box size={[0.17, 0.1, 0.17]} at={[0, MARTEAU.corps + 0.05, 0]} color={ACIER_F} />
      <Box size={[MARTEAU.largeur, 0.05, 0.05]} at={[0, MARTEAU.poignees, 0]} color={ACIER} />
      {[1, -1].map((sx) => (
        <Box key={sx} size={[0.12, 0.065, 0.065]} at={[sx * (MARTEAU.largeur / 2 - 0.04), MARTEAU.poignees, 0]} color="#1a1a1a" />
      ))}
      {tuyau ? <Box size={[0.05, 0.05, 0.14]} at={[0, MARTEAU.corps - 0.02, -0.12]} color="#2a2a2a" /> : null}
    </>
  );
};
/** Bâton de dynamite : `meche` = part brûlée (0…1), `allume` = la mèche grésille (étincelles, fumée). Origine = pied du bâton, +Y vers la mèche. */
export const BatonDynamite: React.FC<{ meche?: number; allume?: boolean; f?: number }> = ({ meche = 0, allume = false, f = 0 }) => {
  const papier = texHoover('dynamite', 4, 12, (x, y) => (y === 2 || y === 9 ? '#7a1e18' : y >= 4 && y <= 7 ? (x % 2 ? '#e8dcc0' : '#d8cba8') : x === 0 ? '#9a2a22' : '#b8352a'));
  const L = 0.18 * (1 - Math.max(0, Math.min(1, meche)));
  const H = 0.26;
  // mèche : un premier brin qui monte puis un second qui se courbe
  const a: V3 = [0, H, 0];
  const b: V3 = [0.02, H + Math.min(L, 0.08), 0.01];
  const fin: V3 = L > 0.08 ? [0.02 + (L - 0.08) * 0.7, H + 0.08 + (L - 0.08) * 0.5, 0.01] : b;
  const parts: React.ReactNode[] = [];
  if (allume && L > 0.004) {
    for (let i = 0; i < 9; i++) {
      const s = `${Math.floor(f)}:${i}`;
      const ang = rnd('dyn' + s, i, 1) * Math.PI * 2;
      const r = 0.02 + 0.07 * rnd('dyn' + s, i, 2);
      const y = 0.08 * (rnd('dyn' + s, i, 3) - 0.3);
      parts.push(<Box key={i} size={[0.018, 0.018, 0.018]} at={[fin[0] + Math.cos(ang) * r, fin[1] + y, fin[2] + Math.sin(ang) * r]} color={i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#ffe36a' : '#ff9a2e'} />);
    }
    parts.push(<Box key="c" size={[0.035, 0.035, 0.035]} at={fin} color="#fff2b0" />);
    for (let i = 0; i < 3; i++) {
      const t = ((f * 0.04 + i / 3) % 1 + 1) % 1;
      parts.push(<Box key={`fu${i}`} size={[0.03 + 0.05 * t, 0.03 + 0.05 * t, 0.03 + 0.05 * t]} at={[fin[0] + 0.03 * Math.sin(f * 0.2 + i), fin[1] + 0.05 + 0.35 * t, fin[2]]} color={t < 0.5 ? '#9a958c' : '#c8c4bc'} />);
    }
  }
  return (
    <>
      <Box size={[0.07, H, 0.07]} at={[0, H / 2, 0]} skin={papier} />
      <Box size={[0.072, 0.012, 0.072]} at={[0, H - 0.004, 0]} color="#e8dcc0" />
      {L > 0.004 ? <Brin de={a} a={b} ep={0.016} couleur="#5a4028" /> : null}
      {L > 0.08 ? <Brin de={b} a={fin} ep={0.016} couleur="#5a4028" /> : null}
      {parts}
    </>
  );
};
/** Allumette (bois clair, tête rouge) : `flamme` 0…1. Origine = le bout tenu, +Y vers la tête. */
export const Allumette: React.FC<{ flamme?: number; f?: number }> = ({ flamme = 0, f = 0 }) => (
  <>
    <Box size={[0.014, 0.1, 0.014]} at={[0, 0.05, 0]} color="#e6d2a0" />
    <Box size={[0.022, 0.022, 0.022]} at={[0, 0.1, 0]} color="#b8352a" />
    {flamme > 0.02 ? (
      <>
        <Box size={[0.045 * flamme, (0.07 + 0.015 * Math.sin(f * 1.7)) * flamme, 0.045 * flamme]} at={[0, 0.13, 0]} color="#ffb23a" />
        <Box size={[0.022 * flamme, 0.05 * flamme, 0.022 * flamme]} at={[0, 0.125, 0]} color="#fff4c0" />
      </>
    ) : null}
  </>
);
/** Plan de l'ingénieur (bleu, dessin du barrage en colonnes) : `ouvert` 0 = roulé … 1 = déroulé. Origine = centre ; la face dessinée regarde +Z. */
export const PLAN_ING = { largeur: 0.66, hauteur: 0.46 };
const planTex = () =>
  texHoover('plan', 30, 21, (x, y) => {
    if (x === 0 || x === 29 || y === 0 || y === 20) return '#d8e6f2';
    // le barrage : un trapèze de colonnes en damier, hauteurs décalées, entre deux falaises
    const sol = 17;
    if (y === sol && x >= 2 && x <= 27) return '#eef6ff';
    if ((x <= 4 || x >= 25) && y >= 3 && y < sol) return (x + y) % 3 === 0 ? '#9cc0e0' : '#2f5f93';
    if (x >= 6 && x <= 23 && y < sol) {
      const col = Math.floor((x - 6) / 3);
      const top = 5 + ((col * 5) % 4);
      if (y >= top) return x % 3 === 0 || y === top ? '#eef6ff' : (y - top) % 3 === 0 ? '#b8d4ee' : '#3a6aa0';
    }
    if (y === 2 && x >= 9 && x <= 20) return x % 2 ? '#eef6ff' : '#9cc0e0'; // titre
    return (x + y) % 7 === 0 ? '#3a6aa0' : '#2f5f93';
  });
export const PlanIngenieur: React.FC<{ ouvert?: number }> = ({ ouvert = 0 }) => {
  const o = Math.max(0, Math.min(1, ouvert));
  const w = 0.08 + (PLAN_ING.largeur - 0.08) * o;
  const bleu = grainHoover('planDos', ['#2f5f93', '#2a588a', '#35669a'], 4, 4);
  return (
    <>
      {o > 0.05 ? <Box size={[w, PLAN_ING.hauteur, 0.012]} skin={{ pz: planTex(), nz: bleu, px: bleu, nx: bleu, py: bleu, ny: bleu }} /> : null}
      {[1, -1].map((sx) => (
        <Box key={sx} size={[0.07 - 0.02 * o, PLAN_ING.hauteur + 0.02, 0.07 - 0.02 * o]} at={[sx * (w / 2), 0, 0]} skin={bleu} />
      ))}
    </>
  );
};

/** Accessoires dessinés par les gestes de la vidéo 10 (repère de l'action). */
export const ObjetsHoover: React.FC<{ objets: ObjetHoover[] }> = ({ objets }) => (
  <>
    {objets.map((o, i) => {
      if (o.type === 'brin' && o.q) return <Brin key={i} de={o.p} a={o.q} ep={o.v ?? 0.05} couleur={o.couleur ?? '#2a2a2a'} />;
      return (
        <Joint key={i} at={o.p} rot={o.r}>
          {o.type === 'selle' ? (
            <SelleCorde haut={o.v} />
          ) : o.type === 'marteau' ? (
            <MarteauPiqueur />
          ) : o.type === 'dynamite' ? (
            <BatonDynamite meche={o.v} allume={o.allume} f={o.f} />
          ) : o.type === 'allumette' ? (
            <Allumette flamme={o.v} f={o.f} />
          ) : o.type === 'plan' ? (
            <PlanIngenieur ouvert={o.v} />
          ) : null}
        </Joint>
      );
    })}
  </>
);
// (TH sert aux calculs des gestes : exporté pour le banc d'essai)
export const BUSTE_HOOVER = { largeur: TW, hauteur: TH, profondeur: TD };
