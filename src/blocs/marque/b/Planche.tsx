import React from 'react';
import { AbsoluteFill, getInputProps, Img, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Cam } from '../../kit/camera';
import { POLICES, usePolicesHabillage } from '../../barrage/habillage/ui';
import { FIN_CLIN, FIN_IMPACT, FinVideo } from './Fin';
import { CoinFiligrane, Filigrane, IconeMemo, Logotype, placeFiligrane } from './Habillage';
import { Memo, PoseMemo } from './Mascotte';
import { NarrateurScene } from './Narrateur';
import { PAL_B, SCHEMAS, SCHEMA_ENCRE } from './palette';
import { OmbreContact, Studio } from './Studio';
import type { Expression } from './visage';

// Piste B — « Bloc-Notes » : logo carré (MarqueBLogo) et planche de présentation (MarqueBPlanche).
//
// Ordre de fabrication des images (voir exporter.py) :
//   1. npx remotion still src/index.ts MarqueBLogo out/blocs/marque/b/logo.png --frame=0 --gl=angle --log=error
//   2. python src/blocs/marque/b/exporter.py        → avatar.png + copies dans public/blocs/marque/b/
//   3. npx remotion still src/index.ts MarqueBPlanche out/blocs/marque/b/planche.png --frame=0 --gl=angle --log=error
// La planche affiche le logo et les avatars à partir des fichiers de l'étape 2 (ce qu'on voit = les vrais fichiers).

/** Réglages d'exploration passés par --props (ex. {"essai":{"schema":"vermillon"}}) ; sans effet par défaut. */
type Essai = { schema?: string; expr?: Expression; yaw?: number; mains?: boolean; crayon?: boolean; cam?: Partial<Cam> };
type Props = { essai?: Essai; vue?: 'fin' | 'expressions' | 'narrateur' | 'filigrane'; f?: number; sobre?: boolean };

/**
 * Cadrage du logo, pensé pour le recadrage ROND des photos de profil : le visage est centré (50 % en
 * largeur), il occupe environ 62 % du diamètre, et le crayon reste à l'intérieur du cercle.
 * Pas de mains sur le logo (elles n'étaient que des taches à 40 px) ; les pieds peuvent être rognés.
 */
export const CAM_LOGO: Cam = { pos: [0.155, 1.08, 5.75], target: [-0.025, 0.655, 0], fov: 17.2, bokeh: 1.1, focus: 5.4 };
const YAW_LOGO = -9;

export const LogoScene: React.FC<{ taille: number; f: number; essai?: Essai; pose?: Partial<PoseMemo> }> = ({ taille, f, essai = {}, pose }) => {
  const schema = SCHEMAS[essai.schema ?? 'encre'] ?? SCHEMA_ENCRE;
  return (
    <Studio width={taille} height={taille} cam={{ ...CAM_LOGO, ...essai.cam }} schema={schema}>
      <OmbreContact />
      <Memo
        f={f}
        yaw={essai.yaw ?? YAW_LOGO}
        schema={schema}
        mains={essai.mains ?? false}
        crayon={essai.crayon ?? true}
        pose={{ expr: essai.expr ?? 'neutre', regard: [0, 0], jouesFortes: true, ...(f === 0 ? { clign: 1 } : {}), ...pose }}
      />
    </Studio>
  );
};

/** Logo carré 1080 × 1080 : Mémo sur le fond de marque. Animé (respiration, clignements) si on le rend en vidéo. */
export const MarqueBLogo: React.FC = () => {
  const f = useCurrentFrame();
  const { width } = useVideoConfig();
  const essai = (getInputProps() as Props).essai;
  return (
    <AbsoluteFill style={{ background: SCHEMA_ENCRE.fond }}>
      <LogoScene taille={width} f={f} essai={essai} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// Planche
// ---------------------------------------------------------------------------------------------

const FOND = '#0E1230';
const CARTE = '#161C46';
const TEXTE = '#C9D2FF';
const SANS = '"Segoe UI", Roboto, Arial, sans-serif';
/** Identifiant proposé : le prénom de la mascotte devant le nom (« blocnotes » seul est un nom commun). */
const IDENTIFIANT = '@memo.blocnotes';

const Titre: React.FC<{ x: number; y: number; children: React.ReactNode; note?: string }> = ({ x, y, children, note }) => (
  <div style={{ position: 'absolute', left: x, top: y, display: 'flex', alignItems: 'baseline', gap: 16, whiteSpace: 'nowrap' }}>
    <div style={{ fontFamily: POLICES.titre, fontWeight: 700, fontSize: 22, color: PAL_B.accent, letterSpacing: 1 }}>{children}</div>
    {note ? <div style={{ fontFamily: POLICES.pixel, fontSize: 15, color: TEXTE, opacity: 0.8 }}>{note}</div> : null}
  </div>
);

const Etiq: React.FC<{ children: React.ReactNode; couleur?: string; taille?: number; style?: React.CSSProperties }> = ({ children, couleur = TEXTE, taille = 16, style }) => (
  <div style={{ fontFamily: POLICES.pixel, fontSize: taille, color: couleur, whiteSpace: 'nowrap', ...style }}>{children}</div>
);

const FICHIERS = {
  logo: 'blocs/marque/b/logo.png',
  a320: 'blocs/marque/b/avatar_320.png',
  a96: 'blocs/marque/b/avatar_96.png',
  a40: 'blocs/marque/b/avatar_40.png',
  video: 'blocs/marque/0570_S07_dents.png',
  neige: 'blocs/marque/b/fond_neige.png',
  satellite: 'blocs/marque/b/fond_satellite.png',
  espace: 'blocs/marque/b/fond_espace.png',
};

/** Faux fil d'actualité (clair ou sombre) : l'avatar en 96 px et en 40 px, à côté d'un nom et de lignes grises. */
const Fil: React.FC<{ sombre?: boolean; w: number; h: number }> = ({ sombre, w, h }) => {
  const fg = sombre ? '#F1F1F1' : '#0F0F0F', gris = sombre ? '#3A3A3A' : '#DADADA', sub = sombre ? '#AAAAAA' : '#606060';
  return (
    <div style={{ width: w, height: h, background: sombre ? '#0F0F0F' : '#FFFFFF', position: 'relative', overflow: 'hidden' }}>
      <Img src={staticFile(FICHIERS.a96)} style={{ position: 'absolute', left: 18, top: 16, width: 96, height: 96 }} />
      <div style={{ position: 'absolute', left: 130, top: 26, fontFamily: SANS, fontWeight: 700, fontSize: 26, color: fg }}>Bloc-Notes</div>
      <div style={{ position: 'absolute', left: 130, top: 62, fontFamily: SANS, fontSize: 15, color: sub, whiteSpace: 'nowrap' }}>{IDENTIFIANT} · 1 histoire par jour</div>
      <div style={{ position: 'absolute', left: 130, top: 90, width: 120, height: 9, background: gris }} />
      <Img src={staticFile(FICHIERS.a40)} style={{ position: 'absolute', left: 18, top: 126, width: 40, height: 40 }} />
      <div style={{ position: 'absolute', left: 68, top: 126, fontFamily: SANS, fontWeight: 600, fontSize: 14, color: fg }}>Bloc-Notes</div>
      <div style={{ position: 'absolute', left: 68, top: 148, width: 250, height: 8, background: gris }} />
      <div style={{ position: 'absolute', right: 14, top: 12, fontFamily: POLICES.pixel, fontSize: 12, color: sub }}>{sombre ? 'FIL SOMBRE' : 'FIL CLAIR'} · 96 PX + 40 PX</div>
    </div>
  );
};

const NUANCES: { c: string; nom: string; role: string; clair?: boolean }[] = [
  { c: PAL_B.marque, nom: 'BLEU ENCRE', role: 'MARQUE' },
  { c: PAL_B.accent, nom: 'JAUNE CRAYON', role: 'ACCENT', clair: true },
  { c: PAL_B.papier, nom: 'PAPIER', role: 'NEUTRE', clair: true },
  { c: PAL_B.encre, nom: 'ENCRE NUIT', role: 'NEUTRE' },
  { c: PAL_B.stylo, nom: 'STYLO', role: 'VISAGE' },
  { c: PAL_B.joue, nom: 'JOUE', role: 'TOUCHE', clair: true },
];

const EXPRESSIONS: { nom: string; note: string; pose: Partial<PoseMemo>; yaw: number }[] = [
  { nom: 'NEUTRE', note: 'respire, cligne, regarde', pose: { expr: 'neutre', regard: [0, 0], clign: 1 }, yaw: -8 },
  { nom: 'CURIEUX', note: 'un sourcil levé, se penche', pose: { expr: 'curieux', regard: [1, 0], clign: 1, penche: [6, 12, -9], mainD: [0.04, 0.1, 0.0], etire: 1.04 }, yaw: 2 },
  { nom: "CLIN D'OEIL", note: 'complice, salue', pose: { expr: 'clin', regard: [0, 0], clign: 1, penche: [0, -4, 7], mainG: [-0.04, 0.46, 0], etire: 0.96 }, yaw: -4 },
  {
    nom: 'SURPRIS',
    note: 'sursaute, la reliure saute',
    pose: { expr: 'surpris', regard: [0, 0], clign: 1, saut: 0.1, etire: 1.14, chapeau: [0.07, 13], mainG: [-0.03, 0.42, 0], mainD: [0.03, 0.42, 0], crayon: -9 },
    yaw: 6,
  },
  {
    nom: 'TOURNE LA PAGE',
    note: 'nouvelle page = le chiffre clé',
    pose: { expr: 'neutre', clign: 1, regard: [0, 0], feuille: 0.6, avant: { expr: 'neutre' }, chiffre: '800', penche: [-3, 0, 0], mainD: [0.02, 0.5, 0.1] },
    yaw: -3,
  },
];
const EXPR_L = 1480, EXPR_H = 360, EXPR_PAS = 1.72;
const CAM_EXPR: Cam = { pos: [0, 1.72, 15.9], target: [0, 0.83, 0], fov: 8, bokeh: 0 };

const Expressions: React.FC<{ f: number }> = ({ f }) => (
  <Studio width={EXPR_L} height={EXPR_H} cam={CAM_EXPR} shadowSize={6} shadowCenter={[0, 0.5, 0]} halo={{ at: [0, 1.0, -6], rayon: 7, force: 0.3 }} flaque={{ at: [0, 0, 0.2], rayon: 6.5, force: 0.1 }}>
    {EXPRESSIONS.map((e, i) => {
      const x = (i - (EXPRESSIONS.length - 1) / 2) * EXPR_PAS;
      return (
        <React.Fragment key={e.nom}>
          <OmbreContact at={[x, 0, 0]} />
          <Memo f={f + i * 23} graine={`expr${i}`} at={[x, 0, 0]} yaw={e.yaw + ((EXPRESSIONS.length - 1) / 2 - i) * 4} pose={e.pose} />
        </React.Fragment>
      );
    })}
  </Studio>
);

/** Une image de la vidéo (1080 × 1920) avec le filigrane dans un des deux coins. */
const ImageVideo: React.FC<{ src: string; coin?: CoinFiligrane }> = ({ src, coin = 'haut-droit' }) => (
  <div style={{ position: 'relative', width: 1080, height: 1920 }}>
    <Img src={staticFile(src)} style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 1920 }} />
    <div style={placeFiligrane(coin)}>
      <Filigrane />
    </div>
  </div>
);

/** Vue de contrôle : le filigrane sur 4 images (sombre, neige, chargée, espace) à l'échelle d'un téléphone, puis en taille réelle. */
const TestFiligrane: React.FC = () => {
  const cas: { src: string; nom: string; coin: CoinFiligrane }[] = [
    { src: FICHIERS.video, nom: 'GROS PLAN CHAUD', coin: 'haut-droit' },
    { src: FICHIERS.neige, nom: 'NEIGE (CLAIR)', coin: 'haut-gauche' },
    { src: FICHIERS.satellite, nom: 'SATELLITE (CHARGÉ)', coin: 'haut-droit' },
    { src: FICHIERS.espace, nom: 'ESPACE (NOIR)', coin: 'haut-gauche' },
  ];
  const TEL = 390;
  return (
    <AbsoluteFill style={{ background: FOND }}>
      <Titre x={20} y={14} note="largeur d'un téléphone (390 px), puis coin en taille réelle (1080 px)">
        FILIGRANE
      </Titre>
      {cas.map((c, i) => (
        <React.Fragment key={c.nom}>
          <div style={{ position: 'absolute', left: 14 + i * 396, top: 56, width: TEL, height: Math.round((TEL * 16) / 9), overflow: 'hidden' }}>
            <div style={{ transform: `scale(${TEL / 1080})`, transformOrigin: '0 0' }}>
              <ImageVideo src={c.src} coin={c.coin} />
            </div>
          </div>
          <Etiq style={{ position: 'absolute', left: 14 + i * 396, top: 56 + 698 }} taille={15}>
            {c.nom} · {c.coin.toUpperCase()}
          </Etiq>
          <div style={{ position: 'absolute', left: 14 + i * 396, top: 800, width: TEL, height: 420, overflow: 'hidden' }}>
            <div style={{ position: 'absolute', left: c.coin === 'haut-droit' ? -(1080 - TEL) : 0, top: -90 }}>
              <ImageVideo src={c.src} coin={c.coin} />
            </div>
          </div>
        </React.Fragment>
      ))}
      <Titre x={20} y={1250} note="clair / bleu / sombre : grand (crayon-tiret), moyen, petit">
        LOGOTYPES
      </Titre>
      {['#F4F1E8', PAL_B.marque, '#0F0F0F'].map((bg, i) => (
        <div key={bg} style={{ position: 'absolute', left: 14 + i * 528, top: 1290, width: 516, height: 330, background: bg, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-evenly' }}>
          <div style={{ transform: 'scale(0.7)' }}>
            <Logotype px={8.6} surClair={i === 0} promesse />
          </div>
          <Logotype px={5} surClair={i === 0} />
          <Logotype px={3} surClair={i === 0} />
        </div>
      ))}
      <Titre x={20} y={1650} note="registre léger puis grave, icône 2D">
        VISAGES
      </Titre>
      <div style={{ position: 'absolute', left: 14, top: 1690, display: 'flex', gap: 22 }}>
        {(['neutre', 'curieux', 'clin', 'surpris', 'content', 'inquiet', 'serieux', 'sidere'] as Expression[]).map((e) => (
          <div key={e} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, background: PAL_B.marque, padding: 14 }}>
            <IconeMemo px={7} etat={{ expr: e }} />
            <Etiq taille={15} couleur="#FFFFFF">
              {e.toUpperCase()}
            </Etiq>
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

const GRAVES: { expr: Expression; nom: string }[] = [
  { expr: 'inquiet', nom: 'INQUIET' },
  { expr: 'serieux', nom: 'SÉRIEUX' },
  { expr: 'sidere', nom: 'SIDÉRÉ' },
];

export const MarqueBPlanche: React.FC = () => {
  usePolicesHabillage();
  const f = useCurrentFrame();
  const props = getInputProps() as Props;
  // vues de contrôle en pleine taille (fin de vidéo 1080 × 1920, à recadrer) : --props {"vue":"fin","f":7}
  if (props.vue === 'fin')
    return (
      <AbsoluteFill style={{ background: '#000' }}>
        <FinVideo f={props.f ?? f} width={1080} sobre={props.sobre} />
      </AbsoluteFill>
    );
  if (props.vue === 'narrateur')
    return (
      <AbsoluteFill style={{ background: '#000' }}>
        <NarrateurScene f={props.f ?? f} width={1080} height={1920} />
      </AbsoluteFill>
    );
  if (props.vue === 'expressions')
    return (
      <AbsoluteFill style={{ background: FOND }}>
        <Expressions f={props.f ?? f} />
      </AbsoluteFill>
    );
  if (props.vue === 'filigrane') return <TestFiligrane />;

  const PW = 284, PH = Math.round((PW * 16) / 9), PG = 15; // panneaux 9:16 du bas
  const Y1 = 96, Y2 = 808, Y3 = 1296;
  const X0 = 60, XR = 760, WR = 780;
  const ZOOM = 0.8;
  return (
    <AbsoluteFill style={{ background: FOND }}>
      {/* en-tête */}
      <div style={{ position: 'absolute', left: X0, top: 26, display: 'flex', alignItems: 'baseline', gap: 22, whiteSpace: 'nowrap' }}>
        <div style={{ fontFamily: POLICES.titre, fontWeight: 700, fontSize: 34, color: PAL_B.papier }}>PISTE B — BLOC-NOTES</div>
        <Etiq taille={17}>Mémo, le petit bloc à spirale qui note une histoire par jour.</Etiq>
      </div>

      {/* 1. logo en grand */}
      <Img src={staticFile(FICHIERS.logo)} style={{ position: 'absolute', left: X0, top: Y1, width: 660, height: 660 }} />
      <Etiq style={{ position: 'absolute', left: X0 + 12, top: Y1 + 630 }} couleur="#FFFFFF" taille={14}>
        LOGO 1080 × 1080
      </Etiq>

      {/* 2. photo de profil ronde : 320, 96, 40 px */}
      <div style={{ position: 'absolute', left: XR, top: Y1, width: 352, height: 352, background: '#FFFFFF' }}>
        <Img src={staticFile(FICHIERS.a320)} style={{ position: 'absolute', left: 16, top: 16, width: 320, height: 320 }} />
        <Etiq style={{ position: 'absolute', left: 10, top: 6 }} couleur="#606060" taille={12}>
          320 PX
        </Etiq>
      </div>
      <div style={{ position: 'absolute', left: XR + 364, top: Y1 }}>
        <Fil w={WR - 364} h={172} />
      </div>
      <div style={{ position: 'absolute', left: XR + 364, top: Y1 + 180 }}>
        <Fil sombre w={WR - 364} h={172} />
      </div>

      {/* 3. logotype horizontal avec sa promesse, sur fond de marque ; puis variantes fond clair et fond sombre */}
      <div style={{ position: 'absolute', left: XR, top: Y1 + 364, width: WR, height: 132, background: PAL_B.marque, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Logotype px={8.6} promesse />
      </div>
      <div style={{ position: 'absolute', left: XR, top: Y1 + 504, width: WR / 2 - 4, height: 60, background: '#F4F1E8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Logotype px={4.4} surClair />
      </div>
      <div style={{ position: 'absolute', left: XR + WR / 2 + 4, top: Y1 + 504, width: WR / 2 - 4, height: 60, background: '#0F0F0F', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Logotype px={4.4} />
      </div>

      {/* palette */}
      <div style={{ position: 'absolute', left: XR, top: Y1 + 572, width: WR, height: 88, display: 'flex', gap: 8 }}>
        {NUANCES.map((n, i) => (
          <div key={n.c} style={{ flex: i < 2 ? 1.45 : 1, background: n.c, padding: '9px 10px', boxSizing: 'border-box', border: n.c === PAL_B.encre ? `2px solid ${CARTE}` : undefined }}>
            <Etiq couleur={n.clair ? PAL_B.encre : '#FFFFFF'} taille={11} style={{ opacity: 0.75 }}>
              {n.role}
            </Etiq>
            <div style={{ fontFamily: POLICES.titre, fontWeight: 700, fontSize: i < 2 ? 15 : 13, color: n.clair ? PAL_B.encre : '#FFFFFF', marginTop: 3, whiteSpace: 'nowrap' }}>{n.nom}</div>
            <div style={{ fontFamily: POLICES.chiffres, fontSize: 11, color: n.clair ? PAL_B.encre : '#FFFFFF', marginTop: 9 }}>{n.c.toUpperCase()}</div>
          </div>
        ))}
      </div>

      {/* 4. les expressions */}
      <Titre x={X0} y={Y2 - 34} note="même rig, le visage = une texture 16 × 14 px par expression ; le corps joue aussi, et la page se tourne">
        4 EXPRESSIONS + LA PAGE
      </Titre>
      <div style={{ position: 'absolute', left: X0, top: Y2, width: EXPR_L, height: EXPR_H, overflow: 'hidden' }}>
        <Expressions f={f} />
      </div>
      {EXPRESSIONS.map((e, i) => (
        <div key={e.nom} style={{ position: 'absolute', left: X0 + (i * EXPR_L) / EXPRESSIONS.length, top: Y2 + EXPR_H + 8, width: EXPR_L / EXPRESSIONS.length, textAlign: 'center' }}>
          <div style={{ fontFamily: POLICES.titre, fontWeight: 700, fontSize: 19, color: i === 4 ? PAL_B.accent : PAL_B.papier, whiteSpace: 'nowrap' }}>{e.nom}</div>
          <Etiq taille={12} style={{ opacity: 0.75, marginTop: 2 }}>
            {e.note}
          </Etiq>
        </div>
      ))}

      {/* 5. filigrane dans la vidéo */}
      <Titre x={X0} y={Y3 - 34}>FILIGRANE</Titre>
      <div style={{ position: 'absolute', left: X0, top: Y3, width: PW, height: PH, overflow: 'hidden' }}>
        <div style={{ transform: `scale(${PW / 1080})`, transformOrigin: '0 0' }}>
          <ImageVideo src={FICHIERS.video} />
        </div>
        {/* zoom du coin haut-droit */}
        <div style={{ position: 'absolute', left: 0, bottom: 0, width: PW, height: 150, overflow: 'hidden', borderTop: `4px solid ${PAL_B.accent}`, boxSizing: 'border-box' }}>
          <div style={{ position: 'absolute', left: PW - 1080 * ZOOM, top: -172 * ZOOM, transform: `scale(${ZOOM})`, transformOrigin: '0 0' }}>
            <ImageVideo src={FICHIERS.video} />
          </div>
          <Etiq style={{ position: 'absolute', left: 8, bottom: 5 }} couleur="#FFFFFF" taille={11}>
            LE COIN À 80 % DE LA TAILLE RÉELLE
          </Etiq>
        </div>
      </div>
      <Etiq style={{ position: 'absolute', left: X0, top: Y3 + PH + 8, width: PW, textAlign: 'center' }} taille={13}>
        290 PX DE LARGE · CHANGE DE COIN
      </Etiq>

      {/* 6. narrateur : Mémo dans le monde et la lumière des vidéos */}
      <Titre x={X0 + PW + PG} y={Y3 - 34}>NARRATEUR</Titre>
      <div style={{ position: 'absolute', left: X0 + PW + PG, top: Y3, width: PW, height: PH, overflow: 'hidden' }}>
        <NarrateurScene f={f} width={PW} height={PH} />
      </div>
      <Etiq style={{ position: 'absolute', left: X0 + PW + PG, top: Y3 + PH + 8, width: PW, textAlign: 'center' }} taille={13}>
        DANS LA LUMIÈRE DES VIDÉOS
      </Etiq>

      {/* 7. fin de vidéo : 3 instants de la seconde */}
      <Titre x={X0 + 2 * (PW + PG)} y={Y3 - 34} note="1 s : il tombe, CLAQUE les blocs du bouton, clin d'oeil">
        FIN DE VIDÉO
      </Titre>
      {[
        { f: 3, nom: 'IMAGE 3 · IL ARRIVE' },
        { f: FIN_IMPACT, nom: `IMAGE ${FIN_IMPACT} · CLAC` },
        { f: FIN_CLIN + 9, nom: `IMAGE ${FIN_CLIN + 9} · À DEMAIN` },
      ].map((p, i) => (
        <div key={p.f} style={{ position: 'absolute', left: X0 + (i + 2) * (PW + PG), top: Y3 }}>
          <FinVideo f={p.f} width={PW} />
          <Etiq style={{ position: 'absolute', left: 0, top: PH + 8, width: PW, textAlign: 'center' }} taille={13}>
            {p.nom}
          </Etiq>
        </div>
      ))}

      {/* pied de planche : l'idée, et le registre grave */}
      <div style={{ position: 'absolute', left: X0, top: Y3 + PH + 46, width: 1480, borderTop: `3px solid ${CARTE}`, paddingTop: 14, display: 'flex', gap: 36 }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: POLICES.titre, fontWeight: 700, fontSize: 18, color: PAL_B.accent, marginBottom: 6 }}>L'IDÉE</div>
          <div style={{ fontFamily: SANS, fontSize: 18, lineHeight: 1.32, color: TEXTE }}>
            Mémo est un bloc-notes à spirale : sa première page est son visage, dessiné au stylo bleu (la couleur de la marque voyage avec lui). Sa reliure saute quand il sursaute, il
            tourne sa page pour montrer le chiffre clé, et son crayon ne le quitte jamais.
          </div>
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: POLICES.titre, fontWeight: 700, fontSize: 18, color: PAL_B.accent, marginBottom: 8 }}>REGISTRE GRAVE (CATASTROPHES, HISTOIRE)</div>
          <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
            {GRAVES.map((g) => (
              <div key={g.nom} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ background: PAL_B.marque, padding: '7px 9px 5px' }}>
                  <IconeMemo px={3.7} etat={{ expr: g.expr }} simple />
                </div>
                <Etiq taille={14}>{g.nom}</Etiq>
              </div>
            ))}
            <div style={{ fontFamily: SANS, fontSize: 15, lineHeight: 1.3, color: TEXTE, opacity: 0.85, width: 215 }}>Fin sobre : même chute, visage neutre, ni clin d'œil ni langue.</div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
