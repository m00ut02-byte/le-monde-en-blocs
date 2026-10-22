import React from 'react';
import { AbsoluteFill, Img, getInputProps, staticFile, useCurrentFrame } from 'remotion';
import type { Cam, V3 } from '../../kit/camera';
import { POLICES, usePolicesHabillage } from '../../barrage/habillage/ui';
import { DemoVie } from './DemoVie';
import { Filigrane } from './Filigrane';
import { FIN_IMPACT, FinDeVideo } from './Fin';
import { Lettrage } from './lettres';
import { Logotype } from './Logotype';
import { Mascotte, MascotteProps } from './Mascotte';
import { Mini } from './Mini';
import { MARQUE } from './palette';
import { LAMPE_JOUR, Studio } from './Studio';

// Piste C — « Le Monde en Blocs ». Deux compositions :
//  - MarqueCLogo (1080 × 1080) : le logo carré = la mascotte Mondo, de face, dans le studio jaune, cadrée
//    pour survivre au recadrage rond d'une photo de profil (tout tient sous 85 % du rayon).
//  - MarqueCPlanche (1600 × 2000) : la planche de présentation de l'identité.
// La planche affiche les fichiers exportés par outils/exporter.py (logo et avatars réellement réduits
// par Pillow, comme le fera la plateforme) : lancer ce script pour tout régénérer dans l'ordre.

// ---------------------------------------------------------------------------------------------
// Logo
// ---------------------------------------------------------------------------------------------

/** Mascotte de face (jamais plus de 8° de rotation dans les vues de marque), cadrée un peu à gauche et en bas : la lune a sa place en haut à droite. */
export const CAM_LOGO: Cam = { pos: [0.1, 1.9, 9.65], target: [0.1, 0.94, 0], fov: 13.9 };
/** Le point du cyclo situé derrière le centre de la mascotte, vu de la caméra. */
const HALO_LOGO: V3 = [-0.06, 0.26, -6];

/** La scène du logo (carrée). f anime la respiration ; la pose, le regard et la lune sont tenus. */
export const LogoScene: React.FC<{ taille: number; f?: number }> = ({ taille, f = 0 }) => (
  <Studio width={taille} height={taille} cam={CAM_LOGO} halo={HALO_LOGO} lampe={LAMPE_JOUR} contreJour={7} ombre={{ at: [0, 0, 0], taille: [1.25, 1.15], couleur: '#a84800', force: 0.42 }}>
    <Mascotte f={f} expression="joie" joues={false} vie={false} rot={[-2, -5, -5]} hauteur={0.14} />
  </Studio>
);

export const MarqueCLogo: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: MARQUE.jaune }}>
      <LogoScene taille={1080} f={f} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// Rangée de mascottes dans UN seul plateau (une seule scène 3D pour toute une rangée d'expressions)
// ---------------------------------------------------------------------------------------------

type Pose = Partial<MascotteProps> & { nom: string };

/** Une rangée de mascottes vues de loin au téléobjectif (presque sans perspective). `diametre` en pixels écran. */
const Rangee: React.FC<{ width: number; height: number; poses: Pose[]; diametre: number; f: number; bas?: number }> = ({ width, height, poses, diametre, f, bas = 0.16 }) => {
  const parUnite = diametre / 1.5;
  const pas = width / poses.length / parUnite;
  const d = 60;
  const fov = (2 * Math.atan(height / parUnite / 2 / d) * 180) / Math.PI;
  const cy = 0.75 + bas + 0.1;
  const xs = poses.map((_, i) => (i - (poses.length - 1) / 2) * pas);
  return (
    <Studio
      width={width}
      height={height}
      cam={{ pos: [0, cy + 1.2, d], target: [0, cy, 0], fov }}
      fond={{ halo: [[0, '#ffd250'], [0.45, '#ffc838'], [1, '#f08400']], bord: '#f08400', rayon: (width / parUnite) * 0.56, gain: 1.4 }}
      halo={[0, cy, -6]}
      contreJour={7}
      centre={[0, 0.9, 0]}
      ombres={(width / parUnite) * 0.55}
      ombre={xs.map((x) => ({ at: [x, 0, 0] as V3, taille: [1.3, 1.0] as [number, number], couleur: '#a84800', force: 0.4 }))}
    >
      {poses.map((p, i) => {
        const props: Partial<MascotteProps> = { ...p };
        return (
          <React.Fragment key={i}>
            <Mascotte f={f + i * 23} vie={false} hauteur={bas} {...props} at={[xs[i], 0, 0]} rot={[(props.rot?.[0] ?? 0) + 1, (props.rot?.[1] ?? 0) - Math.atan(xs[i] / d) * (180 / Math.PI), props.rot?.[2] ?? 0]} />
            <pointLight position={[xs[i] + LAMPE_JOUR.at[0], LAMPE_JOUR.at[1], LAMPE_JOUR.at[2]]} color="#ffe2b0" intensity={LAMPE_JOUR.intensite * 0.8} decay={2} distance={4.5} />
          </React.Fragment>
        );
      })}
    </Studio>
  );
};

// ---------------------------------------------------------------------------------------------
// Planche
// ---------------------------------------------------------------------------------------------

const fichier = (nom: string) => staticFile(`blocs/marque/c/${nom}`);

const Titre: React.FC<{ x: number; y: number; children: React.ReactNode; couleur?: string }> = ({ x, y, children, couleur = MARQUE.jaune }) => (
  <div style={{ position: 'absolute', left: x, top: y, fontFamily: POLICES.titre, fontWeight: 700, fontSize: 21, letterSpacing: '-0.02em', color: couleur, whiteSpace: 'nowrap' }}>{children}</div>
);
const Note: React.FC<{ x: number; y: number; children: React.ReactNode; couleur?: string; largeur?: number; centre?: boolean; taille?: number }> = ({ x, y, children, couleur = '#9FB0DC', largeur, centre, taille = 15 }) => (
  <div style={{ position: 'absolute', left: x, top: y, width: largeur, textAlign: centre ? 'center' : 'left', fontFamily: POLICES.pixel, fontWeight: 400, fontSize: taille, color: couleur, whiteSpace: 'nowrap' }}>{children}</div>
);

/** Faux commentaire de fil (pour juger l'avatar de 40 px en situation). */
const Commentaire: React.FC<{ sombre: boolean; x: number; y: number }> = ({ sombre, x, y }) => {
  const texte = sombre ? '#F2F2F2' : '#161823';
  const gris = '#8A8B91';
  return (
    <div style={{ position: 'absolute', left: x, top: y, display: 'flex', gap: 12, alignItems: 'flex-start' }}>
      <Img src={fichier('avatar_40.png')} style={{ width: 40, height: 40 }} />
      <div style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: gris }}>mondeenblocs</div>
        <div style={{ fontSize: 16, color: texte, marginTop: 3 }}>À demain pour un nouveau bloc !</div>
        <div style={{ fontSize: 13, color: gris, marginTop: 4 }}>il y a 2 h · Répondre</div>
      </div>
    </div>
  );
};

/** Les 4 expressions demandées, en grand : chacune est portée par le corps (penché, écrasement, regard, lune). */
const GRANDES: Pose[] = [
  { nom: 'NEUTRE', expression: 'neutre', rot: [0, 0, 0], regard: [0, 0] },
  { nom: 'CURIEUX', expression: 'curieux', rot: [-5, 12, 9], regard: [1, -1], ecrase: 1.06 },
  { nom: "CLIN D'ŒIL", expression: 'clin', rot: [2, -8, -7], regard: [0, 0], ecrase: 0.95, joues: true },
  { nom: 'SURPRIS', expression: 'surpris', rot: [-4, 0, 0], regard: [0, 0], ecrase: 1.14, luneDecal: [0.05, 0.22, 0] },
];
/** Le reste du jeu, à 96 px (taille probable du narrateur en coin) : joie, registre grave, bouches de parole. */
const PETITES: Pose[] = [
  { nom: 'JOIE', expression: 'joie', rot: [0, 0, -4] },
  { nom: 'SÉRIEUX', expression: 'serieux' },
  { nom: 'INQUIET', expression: 'inquiet', rot: [0, 0, 5], regard: [-1, 0] },
  { nom: 'TRISTE', expression: 'triste', rot: [6, 0, 4], regard: [0, 1], ecrase: 0.95 },
  { nom: 'CHOQUÉ', expression: 'choque', ecrase: 1.1, rot: [-4, 0, 0] },
  { nom: 'PAROLE 0', expression: 'neutre', parole: 0 },
  { nom: 'PAROLE 1', expression: 'neutre', parole: 1 },
  { nom: 'PAROLE 2', expression: 'neutre', parole: 2, ecrase: 1.04 },
  { nom: 'PAROLE 3', expression: 'neutre', parole: 3 },
];

const NUANCES: { nom: string; role: string; hex: string }[] = [
  { nom: 'BLEU PLANÈTE', role: 'marque', hex: MARQUE.bleu },
  { nom: 'JAUNE SOLEIL', role: 'accent', hex: MARQUE.jaune },
  { nom: 'BLEU NUIT', role: 'neutre', hex: MARQUE.nuit },
  { nom: 'CRÈME', role: 'neutre', hex: MARQUE.creme },
  { nom: 'VERT TERRE', role: 'mascotte', hex: MARQUE.vert },
];

const IMAGES_FIN: { f: number; nom: string }[] = [
  { f: 4, nom: "L'ÉLAN" },
  { f: FIN_IMPACT + 1, nom: 'CLAC' },
  { f: 22, nom: 'À DEMAIN' },
];

export const MarqueCPlanche: React.FC = () => {
  usePolicesHabillage();
  const f = useCurrentFrame();
  // vues de contrôle : --props='{"vue":"fin"}' = la fin de vidéo en 1080 × 1920 (en haut à gauche), image par image ;
  // '{"vue":"vie"}' = la mascotte vivante (3 s, 1080 × 1080 en haut à gauche)
  const props = getInputProps() as { vue?: string; f?: number };
  if (props.vue === 'fin')
    return (
      <AbsoluteFill style={{ background: '#000' }}>
        <FinDeVideo f={props.f ?? f} />
      </AbsoluteFill>
    );
  if (props.vue === 'vie')
    return (
      <AbsoluteFill style={{ background: '#000' }}>
        <DemoVie f={props.f ?? f} taille={1080} />
      </AbsoluteFill>
    );
  const LV = 281; // largeur des vignettes 9:16
  const HV = 500;
  const Y1 = 132, Y3 = 774, Y4 = 1006, Y5 = 1490;
  return (
    <AbsoluteFill style={{ background: '#0A1128' }}>
      {/* ——— En-tête ——— */}
      <div style={{ position: 'absolute', left: 40, top: 30 }}>
        <Logotype px={5} lignes={1} />
      </div>
      <Note x={1000} y={30}>PISTE C · IDENTITÉ DE CHAÎNE · MASCOTTE « MONDO »</Note>
      <Note x={1000} y={54} couleur="#6F80B0">
        UNE PETITE PLANÈTE EN BLOCS ET SA LUNE CARRÉE
      </Note>

      {/* ——— 1. Logo ——— */}
      <Titre x={40} y={Y1 - 32}>1 · LOGO (1080 × 1080)</Titre>
      <Img src={fichier('logo.png')} style={{ position: 'absolute', left: 40, top: Y1, width: 590, height: 590 }} />
      <div style={{ position: 'absolute', left: 40, top: Y1, width: 590, height: 590, borderRadius: '50%', boxSizing: 'border-box', border: '2px dashed rgba(14,24,54,0.5)' }} />

      {/* ——— 2. Photo de profil ——— */}
      <Titre x={670} y={Y1 - 32}>2 · PHOTO DE PROFIL (320 · 96 · 40 PX, TAILLE RÉELLE)</Titre>
      <div style={{ position: 'absolute', left: 670, top: Y1, width: 890, height: 340, background: '#000000' }} />
      <Img src={fichier('avatar_320.png')} style={{ position: 'absolute', left: 682, top: Y1 + 10, width: 320, height: 320 }} />
      <Img src={fichier('avatar_96.png')} style={{ position: 'absolute', left: 1040, top: Y1 + 22, width: 96, height: 96 }} />
      <Img src={fichier('avatar_40.png')} style={{ position: 'absolute', left: 1168, top: Y1 + 78, width: 40, height: 40 }} />
      <Commentaire sombre x={1040} y={Y1 + 152} />
      <Img src={fichier('avatar_40.png')} style={{ position: 'absolute', left: 1380, top: Y1 + 20, width: 160, height: 160, imageRendering: 'pixelated' }} />
      <Note x={1380} y={Y1 + 188} couleur="#8A8B91" largeur={160} centre>
        40 PX AGRANDI ×4
      </Note>
      <Note x={1040} y={Y1 + 306} couleur="#8A8B91">
        SUR FIL SOMBRE
      </Note>

      <div style={{ position: 'absolute', left: 670, top: Y1 + 340, width: 890, height: 250, background: '#FFFFFF' }} />
      <Img src={fichier('avatar_96.png')} style={{ position: 'absolute', left: 694, top: Y1 + 360, width: 96, height: 96 }} />
      <Img src={fichier('avatar_40.png')} style={{ position: 'absolute', left: 822, top: Y1 + 416, width: 40, height: 40 }} />
      <Commentaire sombre={false} x={694} y={Y1 + 486} />
      <Img src={fichier('avatar_40.png')} style={{ position: 'absolute', left: 1380, top: Y1 + 356, width: 160, height: 160, imageRendering: 'pixelated' }} />
      <Note x={1380} y={Y1 + 524} couleur="#8A8B91" largeur={160} centre>
        40 PX AGRANDI ×4
      </Note>
      <Note x={694} y={Y1 + 560} couleur="#8A8B91">
        SUR FIL CLAIR
      </Note>
      {/* la version à plat (icône, filigrane) : mêmes pixels que la 3D, couleurs exactes de la marque */}
      <div style={{ position: 'absolute', left: 1010, top: Y1 + 352, width: 340, height: 124, display: 'flex', alignItems: 'flex-end', gap: 14 }}>
        <Mini taille={96} />
        <Mini taille={60} />
        <Mini taille={36} detail="simple" />
        <Mini taille={24} detail="simple" />
      </div>
      <Note x={1016} y={Y1 + 492} couleur="#8A8B91">
        VERSION À PLAT : 96 · 60 · 36 · 24 PX
      </Note>
      <Note x={1016} y={Y1 + 514} couleur="#8A8B91">
        MÊMES PIXELS QUE LA 3D
      </Note>

      {/* ——— 3. Logotype + palette ——— */}
      <Titre x={40} y={Y3 - 32}>3 · LOGOTYPE (LETTRAGE MAISON, 7 PIXELS DE HAUT)</Titre>
      <div style={{ position: 'absolute', left: 40, top: Y3, width: 590, height: 180, background: MARQUE.nuit, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Logotype px={7} />
      </div>
      <div style={{ position: 'absolute', left: 630, top: Y3, width: 500, height: 180, background: MARQUE.jaune, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Logotype px={6} fond="clair" />
      </div>
      <Titre x={1170} y={Y3 - 32}>PALETTE</Titre>
      {NUANCES.map((n, i) => (
        <div key={n.hex} style={{ position: 'absolute', left: 1170 + i * 79, top: Y3, width: 74 }}>
          <div style={{ width: 74, height: i < 2 ? 110 : 80, marginTop: i < 2 ? 0 : 30, background: n.hex, boxSizing: 'border-box', border: n.hex === MARQUE.nuit ? '2px solid #2A3A70' : 'none' }} />
          <div style={{ fontFamily: POLICES.titre, fontWeight: 700, fontSize: 11, color: MARQUE.creme, marginTop: 7, lineHeight: 1.15 }}>{n.nom}</div>
          <div style={{ fontFamily: POLICES.pixel, fontSize: 11, color: '#9FB0DC', marginTop: 4 }}>{n.hex.toUpperCase()}</div>
          <div style={{ fontFamily: POLICES.pixel, fontSize: 10, color: '#6F80B0', marginTop: 3 }}>{n.role}</div>
        </div>
      ))}

      {/* ——— 4. Expressions ——— */}
      <Titre x={40} y={Y4 - 32}>4 · EXPRESSIONS (LE MÊME RIG : VISAGE EN PIXELS + ÉCRASEMENT, PENCHÉ, REGARD, LUNE)</Titre>
      <div style={{ position: 'absolute', left: 40, top: Y4, width: 1520, height: 280 }}>
        <Rangee width={1520} height={280} poses={GRANDES} diametre={196} f={f} />
        {GRANDES.map((p, i) => (
          <div key={p.nom} style={{ position: 'absolute', left: i * 380 + 14, bottom: 12, padding: '6px 9px 4px', background: MARQUE.nuit }}>
            <Lettrage texte={p.nom} px={3} />
          </div>
        ))}
      </div>
      <div style={{ position: 'absolute', left: 40, top: Y4 + 288, width: 1520, height: 132 }}>
        <Rangee width={1520} height={132} poses={PETITES} diametre={96} f={f} bas={0.12} />
        {PETITES.map((p, i) => (
          <div key={p.nom} style={{ position: 'absolute', left: (i * 1520) / 9 + 6, top: 5, padding: '4px 5px 3px', background: MARQUE.nuit }}>
            <Lettrage texte={p.nom} px={1.5} />
          </div>
        ))}
      </div>
      <Note x={40} y={Y4 + 426} couleur="#8A8B91">
        ↑ À 96 PX (NARRATEUR EN COIN) : JOIE · REGISTRE GRAVE SANS JOUES (SÉRIEUX, INQUIET, TRISTE, CHOQUÉ) · 4 BOUCHES DE PAROLE
      </Note>

      {/* ——— 5. Filigrane ——— */}
      <Titre x={40} y={Y5 - 32}>5 · FILIGRANE (HAUT-DROIT)</Titre>
      <div style={{ position: 'absolute', left: 40, top: Y5, width: LV, height: HV, overflow: 'hidden' }}>
        <div style={{ width: 1080, height: 1920, transform: `scale(${LV / 1080})`, transformOrigin: '0 0', position: 'relative' }}>
          <Img src={fichier('video_0570.png')} style={{ width: 1080, height: 1920 }} />
          <Filigrane />
        </div>
      </div>
      {/* le coin à l'échelle 1 (pixels réels d'une vidéo 1080 × 1920) */}
      <div style={{ position: 'absolute', left: 335, top: Y5, width: 320, height: 170, overflow: 'hidden', border: `2px solid ${MARQUE.nuitClair}`, boxSizing: 'border-box' }}>
        <div style={{ position: 'absolute', left: -724, top: -206, width: 1080, height: 1920 }}>
          <Img src={fichier('video_0570.png')} style={{ width: 1080, height: 1920 }} />
          <Filigrane />
        </div>
      </div>
      <Note x={335} y={Y5 + 178}>LE COIN À 100 % (CAPITALES : 28 PX)</Note>
      <div style={{ position: 'absolute', left: 335, top: Y5 + 212, width: 320, height: 170, overflow: 'hidden', border: `2px solid ${MARQUE.nuitClair}`, boxSizing: 'border-box' }}>
        <div style={{ position: 'absolute', left: -724, top: -206, width: 1080, height: 1920 }}>
          <Img src={fichier('video_0570.png')} style={{ width: 1080, height: 1920 }} />
          <Filigrane nom={false} />
        </div>
      </div>
      <Note x={335} y={Y5 + 390}>VARIANTE : MASCOTTE SEULE, 84 PX</Note>
      <Note x={335} y={Y5 + 426} couleur="#6F80B0" taille={13}>
        250 PX SOUS LE HAUT DE L'IMAGE :
      </Note>
      <Note x={335} y={Y5 + 446} couleur="#6F80B0" taille={13}>
        SOUS LA LOUPE DE SHORTS / TIKTOK
      </Note>
      <Note x={335} y={Y5 + 466} couleur="#6F80B0" taille={13}>
        (À VÉRIFIER SUR UN TÉLÉPHONE)
      </Note>

      {/* ——— 6. Fin de vidéo ——— */}
      <Titre x={670} y={Y5 - 32}>6 · FIN DE VIDÉO (1 S) : « À DEMAIN ! » + BOUTON CLAQUÉ</Titre>
      {IMAGES_FIN.map((im, i) => (
        <div key={im.f} style={{ position: 'absolute', left: 670 + i * (LV + 12), top: Y5 }}>
          <FinDeVideo f={im.f} width={LV} />
          <div style={{ position: 'absolute', left: 8, top: 8, padding: '4px 6px 3px', background: MARQUE.nuit, display: 'flex', gap: 6, alignItems: 'center' }}>
            <Lettrage texte={im.nom} px={2} />
            <span style={{ fontFamily: POLICES.pixel, fontSize: 12, color: '#9FB0DC' }}>IMAGE {im.f}</span>
          </div>
        </div>
      ))}
    </AbsoluteFill>
  );
};
