import React from 'react';
import { AbsoluteFill, getInputProps, Img, staticFile, useCurrentFrame } from 'remotion';
import { Stage } from '../../kit/Stage';
import type { Cam } from '../../kit/camera';
import { POLICES, usePolicesHabillage } from '../../barrage/habillage/ui';
import { Dring, PoseDring } from './Dring';
import type { Expression } from './textures';
import { MARQUE } from './palette';
import { lookStudio, Plateau } from './Studio';
import { Filigrane, Logotype, Mot, POSITIONS_FILIGRANE } from './Icone';
import { FIN, FinDring } from './Fin';
import { VueDecor } from './Decor';

// Identité « DRING » (piste D) : le logo carré et la planche de présentation.
// Vues de contrôle sur MarqueDPlanche : --props='{"vue":"fin"}' (la fin de 30 images), '{"vue":"vie"}'
// (expressions animées), '{"vue":"decor"}' (Dring dans un décor de vidéo, à côté du castor).

// ——————————————————————————————————————————————————————————————————————————
// Logo
// ——————————————————————————————————————————————————————————————————————————

/**
 * Cadrage du logo = cadrage de la photo de profil : la tête seule, posée (pas de pieds, pas de mains),
 * presque de face. Le corps fait ~2/3 du diamètre du disque et les deux cloches tiennent dedans.
 */
export const CAM_LOGO: Cam = { pos: [-0.24, 1.17, 5.0], target: [0.05, 0.725, 0], fov: 18.4 };
/** Pose du logo : tête penchée, une cloche dressée comme un sourcil. */
const POSE_LOGO: Partial<PoseDring> = { assis: 1, incl: [0, 0, -4], clochesY: [0, 0.7], cloches: [0, -6], regard: [0, 0], paupieres: 0 };

export const SceneLogo: React.FC<{ f: number; taille: number }> = ({ f, taille }) => (
  <Stage width={taille} height={taille} cam={CAM_LOGO} look={lookStudio()} shadowSize={3} shadowCenter={[0, 0.6, 0]}>
    <Plateau halo={4} />
    <Dring f={f} rot={[0, -4, 0]} pose={POSE_LOGO} />
  </Stage>
);

export const MarqueDLogo: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: MARQUE.nuit }}>
      <SceneLogo f={f} taille={1080} />
    </AbsoluteFill>
  );
};

// ——————————————————————————————————————————————————————————————————————————
// Planche
// ——————————————————————————————————————————————————————————————————————————

const FOND = '#071A21';

const Titre: React.FC<{ x: number; y: number; children: React.ReactNode; couleur?: string }> = ({ x, y, children, couleur = MARQUE.or }) => (
  <div style={{ position: 'absolute', left: x, top: y, fontFamily: POLICES.titre, fontWeight: 700, fontSize: 24, letterSpacing: '0.02em', color: couleur, whiteSpace: 'nowrap' }}>{children}</div>
);
const Note: React.FC<{ x: number; y: number; children: React.ReactNode; couleur?: string; taille?: number; largeur?: number; centre?: boolean }> = ({ x, y, children, couleur = '#9DBAC2', taille = 17, largeur, centre }) => (
  <div style={{ position: 'absolute', left: x, top: y, width: largeur, textAlign: centre ? 'center' : 'left', fontFamily: POLICES.pixel, fontWeight: 400, fontSize: taille, lineHeight: 1.35, color: couleur, whiteSpace: largeur ? undefined : 'nowrap' }}>{children}</div>
);

const CAM_EXPR: Cam = { pos: [-0.75, 1.3, 7.6], target: [0, 0.74, 0], fov: 15.5 };
const EXPRESSIONS: { e: Expression; nom: string; parle?: number }[] = [
  { e: 'neutre', nom: 'NEUTRE' },
  { e: 'curieux', nom: 'CURIEUX' },
  { e: 'clin', nom: "CLIN D'OEIL" },
  { e: 'surpris', nom: 'SURPRIS : IL SONNE' },
  { e: 'inquiet', nom: 'SÉRIEUX (SUJETS GRAVES)' },
  { e: 'neutre', nom: 'IL PARLE (3 BOUCHES)', parle: 1 },
];

const Avatar: React.FC<{ t: number; x: number; y: number }> = ({ t, x, y }) => (
  <Img src={staticFile(`blocs/marque/d/avatar_${t}.png`)} style={{ position: 'absolute', left: x, top: y, width: t, height: t }} />
);

const Pastille: React.FC<{ couleur: string; nom: string; code: string; x: number; y: number; clair?: boolean }> = ({ couleur, nom, code, x, y, clair }) => (
  <div style={{ position: 'absolute', left: x, top: y, width: 150, height: 92, background: couleur, boxShadow: '0 0 0 3px rgba(255,241,210,0.18)', padding: '10px 12px', boxSizing: 'border-box', fontFamily: POLICES.pixel, color: clair ? MARQUE.encre : MARQUE.creme }}>
    <div style={{ fontSize: 14, fontWeight: 700 }}>{nom}</div>
    <div style={{ position: 'absolute', left: 12, bottom: 8, fontSize: 17 }}>{code}</div>
  </div>
);

/** Une ligne de fil (commentaire) : avatar de 40 px, nom, texte. */
const LigneFil: React.FC<{ x: number; y: number; clair?: boolean }> = ({ x, y, clair }) => (
  <>
    <Avatar t={40} x={x} y={y} />
    <div style={{ position: 'absolute', left: x + 52, top: y + 2, fontFamily: 'Arial, sans-serif', fontSize: 15, fontWeight: 700, color: clair ? '#111' : '#fff' }}>dring</div>
    <div style={{ position: 'absolute', left: x + 52, top: y + 21, fontFamily: 'Arial, sans-serif', fontSize: 14, color: clair ? '#555' : '#bbb' }}>À demain !</div>
  </>
);

/** Les cinq plans de la vidéo castor qui servent à contrôler le filigrane (bandes du haut, 1080 × 330). */
export const PLANS_FILIGRANE = [
  { fichier: 'plan_ciel.png', nom: 'CIEL CLAIR' },
  { fichier: 'plan_satellite.png', nom: 'SATELLITE' },
  { fichier: 'plan_nuit.png', nom: 'NUIT' },
  { fichier: 'plan_neige.png', nom: 'NEIGE' },
  { fichier: 'plan_eau.png', nom: 'EAU' },
];
/** Fenêtre « taille réelle » sur le filigrane : coin haut gauche de la zone montrée, dans la vidéo. */
const ZOOM_FILIGRANE = { x: 352, y: 119, l: 310, h: 90 };

const PlancheComplete: React.FC<{ f: number }> = ({ f }) => {
  const VID_L = 378, VID_H = 672, kV = VID_L / 1080;
  const CELL = 246, PAS = 254.8;
  const Y3 = 1255;
  return (
    <AbsoluteFill style={{ background: FOND }}>
      {/* ——— en-tête ——— */}
      <div style={{ position: 'absolute', left: 40, top: 30, display: 'flex', alignItems: 'center', gap: 22 }}>
        <div style={{ background: MARQUE.rouge, color: MARQUE.creme, fontFamily: POLICES.titre, fontWeight: 700, fontSize: 22, padding: '8px 14px' }}>PISTE D</div>
        <Mot px={5} />
        <div style={{ fontFamily: POLICES.pixel, fontSize: 21, color: MARQUE.creme, marginLeft: 8 }}>LE RÉVEIL EN BLOCS — « {MARQUE.devise} »</div>
      </div>

      {/* ——— logo ——— */}
      <Titre x={40} y={100}>LOGO 1080 × 1080</Titre>
      <div style={{ position: 'absolute', left: 40, top: 140, width: 640, height: 640 }}>
        <SceneLogo f={f} taille={640} />
        {/* le recadrage rond des plateformes */}
        <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: '2px dashed rgba(255,241,210,0.55)', boxSizing: 'border-box' }} />
      </div>

      {/* ——— photo de profil ——— */}
      <Titre x={720} y={100}>PHOTO DE PROFIL RONDE : 320 · 96 · 40 PX</Titre>
      <div style={{ position: 'absolute', left: 720, top: 140, width: 560, height: 370, background: '#000000' }} />
      <Avatar t={320} x={745} y={165} />
      <Avatar t={96} x={1090} y={165} />
      <Avatar t={40} x={1210} y={165} />
      <Note x={1090} y={290} couleur="#8a8a8a">FIL SOMBRE</Note>
      <LigneFil x={1090} y={360} />
      <div style={{ position: 'absolute', left: 1300, top: 140, width: 260, height: 370, background: '#FFFFFF' }} />
      <Avatar t={96} x={1325} y={165} />
      <Avatar t={40} x={1445} y={165} />
      <Note x={1325} y={290} couleur="#777">FIL CLAIR</Note>
      <LigneFil x={1325} y={360} clair />

      {/* ——— logotype ——— */}
      <Titre x={720} y={535}>LOGOTYPE HORIZONTAL</Titre>
      <div style={{ position: 'absolute', left: 720, top: 575, width: 410, height: 205, background: MARQUE.nuit, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Logotype px={4} />
      </div>
      <div style={{ position: 'absolute', left: 1150, top: 575, width: 410, height: 205, background: MARQUE.creme, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Logotype px={4} clair />
      </div>

      {/* ——— expressions ——— */}
      <Titre x={40} y={815}>EXPRESSIONS : LE VISAGE CHANGE, LE CORPS ET LES CLOCHES AUSSI</Titre>
      {EXPRESSIONS.map((x, i) => (
        <React.Fragment key={x.nom}>
          <div style={{ position: 'absolute', left: 40 + i * PAS, top: 855, width: CELL, height: 300 }}>
            <Stage width={CELL} height={300} cam={CAM_EXPR} look={lookStudio()} shadowSize={3} shadowCenter={[0, 0.6, 0]}>
              <Plateau halo={5} />
              <Dring f={f + i * 7} rot={[0, -6, 0]} expression={x.e} parle={x.parle} graine={`e${i}`} regard={x.e === 'neutre' ? [0, 0] : undefined} pose={{ paupieres: 0 }} />
            </Stage>
          </div>
          <Note x={40 + i * PAS} y={1163} couleur={MARQUE.creme} taille={15} largeur={CELL} centre>{x.nom}</Note>
        </React.Fragment>
      ))}

      {/* ——— filigrane ——— */}
      <Titre x={40} y={Y3 - 40}>FILIGRANE ANTI-REPOST</Titre>
      <div style={{ position: 'absolute', left: 40, top: Y3, width: VID_L, height: VID_H, overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, transform: `scale(${kV})`, transformOrigin: '0 0' }}>
          <Img src={staticFile('blocs/marque/d/video.png')} style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 1920 }} />
          <Filigrane style={{ position: 'absolute', ...POSITIONS_FILIGRANE[0] }} />
        </div>
      </div>
      {/* taille réelle (1 px = 1 px de la vidéo) sur cinq plans de la vidéo castor */}
      {PLANS_FILIGRANE.map((p, i) => (
        <React.Fragment key={p.fichier}>
          <div style={{ position: 'absolute', left: 465, top: Y3 + i * 96, width: ZOOM_FILIGRANE.l, height: ZOOM_FILIGRANE.h, overflow: 'hidden', boxShadow: '0 0 0 2px rgba(255,241,210,0.25)' }}>
            <div style={{ position: 'absolute', left: -ZOOM_FILIGRANE.x, top: -ZOOM_FILIGRANE.y, width: 1080, height: 330 }}>
              <Img src={staticFile(`blocs/marque/d/${p.fichier}`)} style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 330 }} />
              <Filigrane style={{ position: 'absolute', ...POSITIONS_FILIGRANE[0] }} />
            </div>
            <div style={{ position: 'absolute', right: 5, bottom: 3, fontFamily: POLICES.pixel, fontSize: 11, color: '#fff', textShadow: '1px 1px 0 #000' }}>{p.nom}</div>
          </div>
        </React.Fragment>
      ))}
      <Note x={465} y={Y3 + 5 * 96 - 2} taille={14}>TAILLE RÉELLE, COLLÉ À LA PASTILLE</Note>

      {/* ——— palette ——— */}
      <Titre x={465} y={1768}>PALETTE</Titre>
      <Pastille couleur={MARQUE.rouge} nom="ROUGE RÉVEIL" code={MARQUE.rouge} x={465} y={1803} />
      <Pastille couleur={MARQUE.or} nom="OR CLOCHE" code={MARQUE.or} x={625} y={1803} clair />
      <Pastille couleur={MARQUE.nuit} nom="NUIT PÉTROLE" code={MARQUE.nuit} x={465} y={1899} />
      <div style={{ position: 'absolute', left: 625, top: 1899, width: 150, height: 92, display: 'flex' }}>
        <div style={{ flex: 1, background: MARQUE.creme, fontFamily: POLICES.pixel, fontSize: 12, color: MARQUE.encre, padding: 6, boxSizing: 'border-box' }}>CRÈME<br />{MARQUE.creme}</div>
        <div style={{ flex: 1, background: MARQUE.encre, fontFamily: POLICES.pixel, fontSize: 12, color: MARQUE.creme, padding: 6, boxSizing: 'border-box' }}>ENCRE<br />{MARQUE.encre}</div>
      </div>

      {/* ——— fin de vidéo ——— */}
      <Titre x={800} y={Y3 - 40}>FIN D'1 S : CLAC, DRING, À DEMAIN !</Titre>
      <div style={{ position: 'absolute', left: 800, top: Y3 }}>
        <FinDring f={FIN.impact + 4} largeur={VID_L} />
      </div>
      <Note x={800} y={Y3 + VID_H + 8} taille={15} largeur={VID_L} centre>{`IMAGE ${FIN.impact + 4} : IL SONNE`}</Note>
      {[
        { ff: 0, nom: 'IMAGE 0 : TEXTE + CHUTE' },
        { ff: FIN.impact, nom: `IMAGE ${FIN.impact} : CLAC !` },
        { ff: FIN.clin + 3, nom: `IMAGE ${FIN.clin + 3} : CLIN D'OEIL` },
        { ff: FIN.duree - 1, nom: `IMAGE ${FIN.duree - 1} : SALUT` },
      ].map(({ ff, nom }, i) => (
        <React.Fragment key={ff}>
          <div style={{ position: 'absolute', left: 1210 + (i % 2) * 180, top: Y3 + Math.floor(i / 2) * 348 }}>
            <FinDring f={ff} largeur={170} />
          </div>
          <Note x={1210 + (i % 2) * 180} y={Y3 + Math.floor(i / 2) * 348 + 305} taille={12} largeur={170} centre>
            {nom}
          </Note>
        </React.Fragment>
      ))}
    </AbsoluteFill>
  );
};

/** Vue de contrôle : la mascotte en grand, l'expression change toutes les 15 images (rebond à chaque changement). */
const VueVie: React.FC<{ f: number }> = ({ f }) => {
  const ordre: Expression[] = ['neutre', 'curieux', 'clin', 'surpris', 'inquiet', 'neutre'];
  const n = Math.floor(f / 15) % ordre.length;
  return (
    <AbsoluteFill style={{ background: MARQUE.nuit }}>
      <Stage width={1600} height={2000} cam={{ pos: [-1.6, 1.5, 9], target: [0, 0.8, 0], fov: 15 }} look={lookStudio()} shadowSize={3} shadowCenter={[0, 0.6, 0]}>
        <Plateau halo={5} />
        <Dring f={f} rot={[0, -8, 0]} expression={ordre[n]} depuis={f >= 15 ? f % 15 : undefined} parle={n === 5 ? 0.5 + 0.5 * Math.sin(f * 1.3) : undefined} />
      </Stage>
    </AbsoluteFill>
  );
};

export const MarqueDPlanche: React.FC = () => {
  usePolicesHabillage();
  const f = useCurrentFrame();
  const vue = (getInputProps() as { vue?: string }).vue;
  if (vue === 'fin')
    return (
      <AbsoluteFill style={{ background: '#000' }}>
        <FinDring f={f} largeur={1080} />
      </AbsoluteFill>
    );
  if (vue === 'vie') return <VueVie f={f} />;
  if (vue === 'decor' || vue === 'decor-studio') return <VueDecor f={f} largeur={1600} hauteur={2000} studio={vue === 'decor-studio'} />;
  return <PlancheComplete f={f} />;
};
