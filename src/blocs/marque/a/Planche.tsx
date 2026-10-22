import React from 'react';
import { AbsoluteFill, Img, getInputProps, staticFile, useCurrentFrame } from 'remotion';
import { Cam, project } from '../../kit/camera';
import { POLICES, usePolicesHabillage } from '../../barrage/habillage/ui';
import { Explo } from './Explo';
import { FIN_IMPACT, ImageDeFin } from './Fin';
import { CubeCurieux, CubeCurieuxProps, Expr } from './Mascotte';
import { MARQUE, PEAU_VIOLET } from './palette';
import { Filigrane, IconePlate, Logotype, REGARD_LOGO } from './Plat';
import { Studio } from './Studio';
import { GOLDEN_HOUR, Look, Stage } from '../../kit/Stage';
import { Box } from '../../kit/rig';

// Proposition de marque A — « CUBE CURIEUX » (version corrigée).
// Mascotte = logo = photo de profil = filigrane = futur narrateur : un cube violet à grand visage
// en pixels, à qui il manque un coin. Le coin (un morceau violet de lui) flotte au-dessus de son
// logement, et par la cassure on voit l'intérieur du cube : une lumière dorée, sa curiosité.
//
// Rendus (dans l'ordre : la planche réutilise le logo rendu pour les photos de profil) :
//   npx remotion still src/index.ts MarqueALogo out/blocs/marque/a/logo.png --frame=0 --gl=angle --log=error
//   python src/blocs/marque/a/exporter.py        (avatar.png + copies dans public/blocs/marque/a/)
//   npx remotion still src/index.ts MarqueAPlanche out/blocs/marque/a/planche.png --frame=0 --gl=angle --log=error

const P = PEAU_VIOLET;
/** lacet de la pose officielle : presque de face, tourné vers son coin (l'encoche mord dans la silhouette) */
const LACET = 10;

// ---------------------------------------------------------------------------------------------
// LOGO (1080 × 1080) — presque de face, visage au centre du disque, tout tient dans le recadrage rond.
// ---------------------------------------------------------------------------------------------
const CAM_LOGO: Cam = { pos: [0.16, 1.772, 9.13], target: [0.16, 0.652, 0], fov: 11.7 };

export const MarqueALogo: React.FC = () => {
  const f = useCurrentFrame();
  // image 0 = la pose officielle (figée, il regarde son coin) ; ensuite il se met à vivre (respire, cligne, regarde)
  const vie = Math.min(1, f / 12);
  return (
    <AbsoluteFill style={{ background: '#FFCB3D' }}>
      <Studio width={1080} height={1080} cam={CAM_LOGO} ambiance="soleil">
        <CubeCurieux f={f} vie={vie} expr="curieux" rot={[0, LACET, 0]} regard={vie < 0.5 ? REGARD_LOGO : undefined} peau={P} />
      </Studio>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// PLANCHE (1600 × 2000)
// ---------------------------------------------------------------------------------------------
const FOND = '#140E33';
const PANNEAU = '#1F1650';

const Etiquette: React.FC<{ x: number; y: number; children: React.ReactNode; couleur?: string; taille?: number; largeur?: number; centre?: boolean }> = ({
  x,
  y,
  children,
  couleur = MARQUE.violetClair,
  taille = 18,
  largeur,
  centre,
}) => (
  <div
    style={{
      position: 'absolute',
      left: x,
      top: y,
      width: largeur,
      textAlign: centre ? 'center' : 'left',
      fontFamily: POLICES.pixel,
      fontWeight: 400,
      fontSize: taille,
      color: couleur,
      whiteSpace: 'nowrap',
      letterSpacing: '0.02em',
    }}
  >
    {children}
  </div>
);

const Pastille: React.FC<{ couleur: string; nom: string; code: string }> = ({ couleur, nom, code }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
    <div style={{ width: 44, height: 44, background: couleur, boxShadow: `4px 4px 0 #0A0620`, outline: '2px solid rgba(255,255,255,0.18)' }} />
    <div style={{ fontFamily: POLICES.pixel, fontSize: 15, lineHeight: 1.25, color: MARQUE.creme }}>
      <div>{nom}</div>
      <div style={{ color: MARQUE.violetClair }}>{code}</div>
    </div>
  </div>
);

/** Fausse ligne de fil d'actualité : avatar + pseudo + barres grises. */
const LigneFil: React.FC<{ x: number; y: number; taille: 96 | 40; sombre: boolean }> = ({ x, y, taille, sombre }) => {
  const texte = sombre ? '#FFFFFF' : '#111111';
  const gris = sombre ? '#3A3A3A' : '#D9D9D9';
  return (
    <div style={{ position: 'absolute', left: x, top: y, display: 'flex', alignItems: 'center', gap: taille === 96 ? 14 : 10 }}>
      <Img src={staticFile(`blocs/marque/a/avatar_${taille}.png`)} style={{ width: taille, height: taille, display: 'block' }} />
      <div style={{ fontFamily: '"Segoe UI", Arial, sans-serif', color: texte }}>
        <div style={{ fontWeight: 700, fontSize: taille === 96 ? 21 : 15 }}>{taille === 96 ? 'Cube Curieux' : 'cubecurieux'}</div>
        <div style={{ width: taille === 96 ? 120 : 150, height: taille === 96 ? 10 : 8, background: gris, marginTop: 7, borderRadius: 4 }} />
        {taille === 96 ? <div style={{ width: 84, height: 10, background: gris, marginTop: 7, borderRadius: 4 }} /> : null}
      </div>
    </div>
  );
};

// ——— rangée de mascottes sur le plateau de marque, avec légendes posées sous chaque cube ———
type Pose = { nom: string; m: Partial<CubeCurieuxProps> };
const Rangee: React.FC<{ x: number; y: number; largeur: number; hauteur: number; poses: Pose[]; pas: number; cibleY: number; etendue: number }> = ({
  x,
  y,
  largeur,
  hauteur,
  poses,
  pas,
  cibleY,
  etendue,
}) => {
  const d = 16;
  const cam: Cam = { pos: [0, cibleY + 1.5, d], target: [0, cibleY, 0], fov: (2 * Math.atan(etendue / 2 / d) * 180) / Math.PI };
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: largeur, height: hauteur }}>
      <Studio width={largeur} height={hauteur} cam={cam} ambiance="soleil" shadowSize={8} vignette={0.2}>
        {poses.map((p, i) => {
          const px = (i - (poses.length - 1) / 2) * pas;
          const at = p.m.at ?? [0, 0, 0];
          return <CubeCurieux key={i} f={0} vie={false} rot={[0, LACET, 0]} peau={P} {...p.m} at={[px + at[0], at[1], at[2]]} />;
        })}
      </Studio>
      {poses.map((p, i) => {
        const px = (i - (poses.length - 1) / 2) * pas;
        const e = project(cam, [px, 0, 0.5], largeur, hauteur);
        return (
          <div key={i} style={{ position: 'absolute', left: e.x - 150, width: 300, top: hauteur + 8, textAlign: 'center', fontFamily: POLICES.titre, fontWeight: 700, fontSize: 17, color: MARQUE.creme, whiteSpace: 'nowrap' }}>
            {p.nom}
          </div>
        );
      })}
    </div>
  );
};

const EXPRESSIONS: Pose[] = (
  [
    ['NEUTRE', 'neutre'],
    ['CURIEUX', 'curieux'],
    ["CLIN D'OEIL", 'clin'],
    ['SURPRIS', 'surpris'],
    ['JOIE', 'joie'],
  ] as [string, Expr][]
).map(([nom, expr]) => ({ nom, m: { expr, regard: expr === 'curieux' ? REGARD_LOGO : [0, 0] } }));

const VIE: Pose[] = [
  { nom: 'IL PARLE', m: { expr: 'neutre', parle: 3, etire: 1.04 } },
  { nom: 'CLIGNE', m: { expr: 'neutre', paupiere: 2 } },
  { nom: 'REGARDE', m: { expr: 'curieux', regard: [-1, 0], rot: [0, -22, 2] } },
  { nom: "S'ÉCRASE", m: { expr: 'surpris', etire: 0.66 } },
  { nom: "S'ÉTIRE", m: { expr: 'joie', etire: 1.22, at: [0, 0.2, 0], coinDecal: [0, 0.1, 0], rot: [0, LACET, -5] } },
  { nom: 'SON COIN POINTE', m: { expr: 'curieux', regard: [1, -1], rot: [0, 16, 0], coinDecal: [0.42, -0.02, 0.3] } },
  { nom: 'CLAC ! COMPRIS', m: { expr: 'joie', coin: 0 } },
];

/** Une image de la vidéo (1080 × 1920) réduite, avec le filigrane à sa place : sous la pastille de série. */
const FIL = { x: 56, y: 216 };
const ImageVideo: React.FC<{ x: number; y: number; largeur: number; src: string }> = ({ x, y, largeur, src }) => {
  const k = largeur / 1080;
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: largeur, height: Math.round(1920 * k), overflow: 'hidden' }}>
      <Img src={src} style={{ width: largeur, height: Math.round(1920 * k), display: 'block' }} />
      <div style={{ position: 'absolute', left: FIL.x * k, top: FIL.y * k, transform: `scale(${k})`, transformOrigin: 'top left' }}>
        <Filigrane />
      </div>
    </div>
  );
};
/** Le coin haut gauche d'une image de la vidéo, à 100 % (taille réelle sur un téléphone 1080 px). */
const Recadrage: React.FC<{ x: number; y: number; largeur: number; hauteur: number; src: string; x0: number; y0: number }> = ({ x, y, largeur, hauteur, src, x0, y0 }) => (
  <div style={{ position: 'absolute', left: x, top: y, width: largeur, height: hauteur, overflow: 'hidden', outline: `2px solid ${MARQUE.violet}` }}>
    <Img src={src} style={{ position: 'absolute', left: -x0, top: -y0, width: 1080, height: 1920, maxWidth: 'none' }} />
    <div style={{ position: 'absolute', left: FIL.x - x0, top: FIL.y - y0 }}>
      <Filigrane />
    </div>
  </div>
);

const Planche: React.FC = () => {
  usePolicesHabillage();
  const L = 250; // largeur des images 9:16 du bas
  const Hf = Math.round((1920 * L) / 1080);
  const y4 = 1388;
  const image = (nom: string) => staticFile(`blocs/marque/a/${nom}.png`);
  return (
    <AbsoluteFill style={{ background: FOND }}>
      {/* ——— en-tête : nom de la piste + palette ——— */}
      <div style={{ position: 'absolute', left: 40, top: 26, fontFamily: POLICES.titre, fontWeight: 700, fontSize: 30, color: MARQUE.creme }}>
        PISTE A <span style={{ color: MARQUE.jaune }}>— CUBE CURIEUX</span>
      </div>
      <Etiquette x={40} y={66} taille={17}>
        IL LUI MANQUE UN COIN — ET DEDANS, ÇA BRILLE : C'EST SA CURIOSITÉ.
      </Etiquette>
      <div style={{ position: 'absolute', right: 40, top: 30, display: 'flex', gap: 22 }}>
        <Pastille couleur={MARQUE.violet} nom="VIOLET" code={MARQUE.violet} />
        <Pastille couleur={MARQUE.jaune} nom="JAUNE" code={MARQUE.jaune} />
        <Pastille couleur={MARQUE.creme} nom="CRÈME" code={MARQUE.creme} />
        <Pastille couleur={MARQUE.nuit} nom="NUIT" code={MARQUE.nuit} />
      </div>

      {/* ——— logo en grand ——— */}
      <Etiquette x={40} y={108}>LOGO 1080 × 1080 (= PHOTO DE PROFIL)</Etiquette>
      <Img src={staticFile('blocs/marque/a/logo.png')} style={{ position: 'absolute', left: 40, top: 134, width: 580, height: 580 }} />
      {/* repère du recadrage rond */}
      <div style={{ position: 'absolute', left: 40, top: 134, width: 580, height: 580, borderRadius: '50%', outline: '2px dashed rgba(30,20,80,0.4)', outlineOffset: -2 }} />

      {/* ——— logotype ——— */}
      <Etiquette x={660} y={108}>LOGOTYPE (LETTRES-BLOCS MAISON) — 2 LIGNES = PRINCIPAL, 1 LIGNE = BANDEAUX</Etiquette>
      <div style={{ position: 'absolute', left: 660, top: 134, width: 450, height: 170, background: MARQUE.creme, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Logotype hauteur={90} fond="clair" />
      </div>
      <div style={{ position: 'absolute', left: 1110, top: 134, width: 450, height: 170, background: MARQUE.nuit, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Logotype hauteur={90} fond="sombre" />
      </div>
      <div style={{ position: 'absolute', left: 660, top: 304, width: 450, height: 62, background: MARQUE.jaune, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Logotype hauteur={38} lignes={1} fond="jaune" />
      </div>
      <div style={{ position: 'absolute', left: 1110, top: 304, width: 450, height: 62, background: MARQUE.violet, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Logotype hauteur={38} lignes={1} fond="violet" />
      </div>

      {/* ——— photo de profil ronde : 320, 96 et 40 px, sur fil clair et sur fil sombre ——— */}
      <Etiquette x={660} y={380}>PHOTO DE PROFIL RONDE — 320, 96 ET 40 PX (FIL CLAIR / FIL SOMBRE)</Etiquette>
      <div style={{ position: 'absolute', left: 660, top: 406, width: 450, height: 308, background: '#FFFFFF' }} />
      <div style={{ position: 'absolute', left: 1110, top: 406, width: 450, height: 308, background: '#000000' }} />
      <Img src={staticFile('blocs/marque/a/avatar_320.png')} style={{ position: 'absolute', left: 950, top: 400, width: 320, height: 320 }} />
      <LigneFil x={680} y={440} taille={96} sombre={false} />
      <LigneFil x={680} y={612} taille={40} sombre={false} />
      <LigneFil x={1290} y={440} taille={96} sombre />
      <LigneFil x={1290} y={612} taille={40} sombre />
      <Etiquette x={680} y={672} couleur="#8A8A8A" taille={14}>
        96 PX · 40 PX
      </Etiquette>
      <Etiquette x={1290} y={672} couleur="#8A8A8A" taille={14}>
        96 PX · 40 PX
      </Etiquette>

      {/* ——— les expressions ——— */}
      <Etiquette x={40} y={734}>LES EXPRESSIONS (TEXTURE DU VISAGE + SOURCILS EN RELIEF + COIN QUI RÉAGIT)</Etiquette>
      <Rangee x={40} y={760} largeur={1520} hauteur={272} poses={EXPRESSIONS} pas={2.1} cibleY={0.84} etendue={1.86} />

      {/* ——— jamais figé ——— */}
      <Etiquette x={40} y={1084}>JAMAIS FIGÉ : IL PARLE, CLIGNE, REGARDE, S'ÉCRASE, S'ÉTIRE — ET SON COIN VIT SA VIE</Etiquette>
      <Rangee x={40} y={1110} largeur={1520} hauteur={212} poses={VIE} pas={2.0} cibleY={0.9} etendue={2.02} />

      {/* ——— filigrane ——— */}
      <Etiquette x={40} y={y4 - 26}>FILIGRANE ANTI-REPOST (SOUS LA PASTILLE DE SÉRIE)</Etiquette>
      <ImageVideo x={40} y={y4} largeur={L} src={staticFile('blocs/marque/0570_S07_dents.png')} />
      <Recadrage x={304} y={y4} largeur={470} hauteur={206} src={image('0440_S06_foret')} x0={36} y0={122} />
      <Etiquette x={304} y={y4 + 211} taille={14} couleur={MARQUE.creme}>
        TAILLE RÉELLE — IMAGE TRÈS JAUNE
      </Etiquette>
      <Recadrage x={304} y={y4 + 238} largeur={470} hauteur={206} src={image('0305_S05_scrute')} x0={36} y0={122} />
      <Etiquette x={304} y={y4 + Hf + 6} taille={14} couleur={MARQUE.creme}>
        TAILLE RÉELLE — IMAGE TRÈS SOMBRE
      </Etiquette>

      {/* ——— image de fin ——— */}
      <Etiquette x={800} y={y4 - 26}>FIN (1 S) SUR LA DERNIÈRE IMAGE : IL TOMBE · CLAC ! · « À DEMAIN ! »</Etiquette>
      {[
        [FIN_IMPACT - 2, 'IL TOMBE, ÉTIRÉ'],
        [FIN_IMPACT + 1, 'CLAC ! LE BOUTON S\'ALLUME'],
        [FIN_IMPACT + 18, 'ENFONCÉ · CLIN D\'OEIL'],
      ].map(([img, legende], i) => (
        <React.Fragment key={i}>
          <div style={{ position: 'absolute', left: 800 + i * 255, top: y4 }}>
            <ImageDeFin f={img as number} width={L} height={Hf} fond={image('derniere')} />
          </div>
          <Etiquette x={800 + i * 255} y={y4 + Hf + 6} taille={14} largeur={L} centre couleur={MARQUE.creme}>
            {legende}
          </Etiquette>
        </React.Fragment>
      ))}

      {/* ——— icône plate : le même dessin, de face ——— */}
      <Etiquette x={40} y={1872}>ICÔNE PLATE (MÊME DESSIN, DE FACE) : 56, 40, 24 ET 16 PX — ET LA SILHOUETTE SEULE</Etiquette>
      {(
        [
          [MARQUE.creme, 40],
          [PANNEAU, 420],
          [MARQUE.jaune, 800],
        ] as [string, number][]
      ).map(([fond, x]) => (
        <div key={x} style={{ position: 'absolute', left: x, top: 1898, width: 370, height: 84, background: fond, display: 'flex', alignItems: 'center', justifyContent: 'space-evenly' }}>
          {[56, 40, 24, 16].map((t) => (
            <IconePlate key={t} taille={t} contour pieds={false} />
          ))}
        </div>
      ))}
      <div style={{ position: 'absolute', left: 1180, top: 1898, width: 380, height: 84, background: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'space-evenly' }}>
        {[52, 32, 16].map((t) => (
          <IconePlate key={t} taille={t} silhouette="#000000" />
        ))}
      </div>
    </AbsoluteFill>
  );
};

/**
 * Vues de contrôle (props de rendu) : la composition fait 1600 × 2000, on rogne ensuite avec ffmpeg.
 *   {"vue":"fin"}   → l'image de fin animée sur la dernière image de la vidéo, 1080 × 1920 en haut à gauche (images 0 → 30)
 *   {"vue":"fin0"}  → la même sans image de fond (dégradé nuit)
 *   {"vue":"vie"}   → la mascotte qui vit (respire, cligne, regarde, change d'expression), 1080 × 1080 en haut à gauche
 *   {"vue":"doree"} → la mascotte sous la lumière dorée des vidéos (soleil bas, ciel du kit), 1080 × 1080
 *   {"explo":1}     → planche des variantes explorées
 */
const LOOK_DORE: Look = { ...GOLDEN_HOUR, sunDir: [0.94, 0.29, -0.17], sunColor: '#ffc27a', sunIntensity: 2.7, skyLight: '#8fb4f0', groundLight: '#4a3a28', hemiIntensity: 0.5, horizon: '#ffc884', zenith: '#8ea6d6', fog: '#e6c38f', fogNear: 70, fogFar: 520 };
const VueDoree: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <div style={{ width: 1080, height: 1080 }}>
        <Stage width={1080} height={1080} cam={{ pos: [-2.2, 1.5, 6.2], target: [0, 0.75, 0], fov: 22, bokeh: 2 }} look={LOOK_DORE} shadowSize={5}>
          <Box size={[400, 1, 400]} at={[0, -0.5, 0]} color="#5a4630" />
          <CubeCurieux f={f} vie={false} expr="curieux" regard={REGARD_LOGO} rot={[0, -8, 0]} peau={P} />
          <CubeCurieux f={f} vie={false} expr="joie" rot={[0, 20, 0]} at={[-1.7, 0, -1.2]} peau={P} coin={0} />
        </Stage>
      </div>
    </AbsoluteFill>
  );
};
const VueFin: React.FC<{ fond: boolean }> = ({ fond }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <ImageDeFin f={f} width={1080} height={1920} fond={fond ? staticFile('blocs/marque/a/derniere.png') : undefined} fondu={fond} />
    </AbsoluteFill>
  );
};
const VueVie: React.FC = () => {
  const f = useCurrentFrame();
  const etapes: [number, Expr][] = [[-99, 'neutre'], [30, 'curieux'], [55, 'surpris'], [70, 'clin']];
  let n = 0;
  for (let i = 0; i < etapes.length; i++) if (f >= etapes[i][0]) n = i;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Studio width={1080} height={1080} cam={CAM_LOGO} ambiance="soleil">
        <CubeCurieux f={f} expr={etapes[n][1]} exprDe={etapes[Math.max(0, n - 1)][1]} transition={(f - etapes[n][0]) / 4} rot={[0, LACET, 0]} peau={P} />
      </Studio>
    </AbsoluteFill>
  );
};


export const MarqueAPlanche: React.FC = () => {
  const props = getInputProps() as { explo?: number; vue?: string };
  if (props.explo) return <Explo />;
  if (props.vue === 'fin') return <VueFin fond />;
  if (props.vue === 'fin0') return <VueFin fond={false} />;
  if (props.vue === 'vie') return <VueVie />;
  if (props.vue === 'doree') return <VueDoree />;
  return <Planche />;
};
