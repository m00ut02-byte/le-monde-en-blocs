import React from 'react';
import { Box, Joint } from '../../kit/rig';
import type { V3 } from '../../kit/camera';
import { G } from './poses';
import type { Pose } from './poses';
import { TONS_TERRAIN, estTenueTermites, grainTerrain, texTerrain } from './termitesTextures';

// Pièces en relief du chercheur de terrain (vidéo 12) : chapeau de brousse, poches du gilet, carnet dans la poche,
// mètre ruban à la ceinture ; et les objets dessinés par ses gestes (mètre déroulé, carnet ouvert, crayon).

const T = G.tete;
const [TW, TH, TD] = G.torse;
const C = TONS_TERRAIN;

/** Accessoire dessiné par un geste (repère de l'action). */
export type ObjetTermites =
  /** mètre : boîtier en `p` (rotation `r`), ruban rigide qui sort vers `dir` (unitaire, repère de l'action) sur `longueur` (m), ondulation `onde` */
  | { type: 'metre'; p: V3; r: V3; dir: V3; longueur: number; onde?: number; f?: number }
  /** carnet ouvert (origine = dos du carnet, pages vers +Y) ; crayon (origine = milieu, +Z vers la mine) */
  | { type: 'carnet' | 'crayon'; p: V3; r: V3 };
/** Ce que les gestes de la vidéo 12 ajoutent à la pose (lu par <Humain>). */
export type ExtraTermites = { objets?: ObjetTermites[]; metreMain?: boolean; carnetMain?: boolean };
export type PoseTermites = Pose & { ter?: ExtraTermites };

// ——— Chapeau de brousse ———
/** Le chapeau seul. Origine : centre du dessous (le bord qui touche le front), +Z = devant. */
export const ChapeauBrousse: React.FC = () => {
  const g = grainTerrain('chap', C.chapeau, 8, 8);
  return (
    <>
      {/* large bord qui retombe un peu devant et derrière */}
      <Box size={[0.9, 0.032, 0.86]} at={[0, 0.016, 0]} skin={g} />
      <Box size={[0.78, 0.03, 0.08]} at={[0, -0.006, 0.44]} skin={g} />
      <Box size={[0.78, 0.03, 0.08]} at={[0, -0.006, -0.44]} skin={g} />
      {/* ruban, calotte creusée d'un pli */}
      <Box size={[0.6, 0.06, 0.58]} at={[0, 0.062, 0]} color={C.ruban} />
      <Box size={[0.58, 0.2, 0.56]} at={[0, 0.15, 0]} skin={g} />
      <Box size={[0.2, 0.05, 0.46]} at={[0.15, 0.27, 0]} skin={g} />
      <Box size={[0.2, 0.05, 0.46]} at={[-0.15, 0.27, 0]} skin={g} />
      <Box size={[0.12, 0.025, 0.4]} at={[0, 0.255, 0]} color={C.chapeau[3]} />
    </>
  );
};
/** Chapeau sur la tête (repère du centre de la tête) ; suit p.chapeau. */
export const CoiffeTermites: React.FC<{ cleTex: string; p: Pose; coiffe: boolean }> = ({ cleTex, p, coiffe }) => {
  if (!coiffe || !estTenueTermites(cleTex)) return null;
  const h = p.chapeau;
  return (
    <Joint at={[0, T / 2 - 0.05 + h.dy, -0.01]} rot={[h.rx - 3, h.ry ?? 0, h.rz]}>
      <ChapeauBrousse />
    </Joint>
  );
};

// ——— Sur le buste (repère du buste : origine à la taille) ———
export const BusteTermites: React.FC<{ p: Pose }> = ({ p }) => {
  const ex = (p as PoseTermites).ter;
  const poche = grainTerrain('poche', [C.poche, '#84704a', '#907a4e'], 4, 4);
  return (
    <>
      {[1, -1].map((sx) =>
        [TH - 0.2, TH - 0.42].map((y, k) => (
          <group key={`${sx}${k}`}>
            <Box size={[0.13, 0.12, 0.03]} at={[sx * 0.18, y, TD / 2 + 0.012]} skin={poche} />
            <Box size={[0.14, 0.035, 0.04]} at={[sx * 0.18, y + 0.07, TD / 2 + 0.016]} color={C.giletOmbre} />
          </group>
        )),
      )}
      {/* carnet vert qui dépasse de la poche de poitrine gauche (+X) */}
      {ex?.carnetMain ? null : <Box size={[0.1, 0.07, 0.025]} at={[0.18, TH - 0.12, TD / 2 + 0.02]} color={C.carnet} />}
      {/* stylo dans la poche droite */}
      <Box size={[0.018, 0.08, 0.018]} at={[-0.15, TH - 0.12, TD / 2 + 0.03]} color="#2a3a6a" />
      {/* mètre ruban jaune à la ceinture, côté droit (−X) */}
      {ex?.metreMain ? null : (
        <Joint at={[-TW / 2 + 0.02, 0.04, 0.06]}>
          <BoitierMetre />
        </Joint>
      )}
    </>
  );
};

// ——— Objets ———
/** Boîtier du mètre ruban (jaune, 11 cm). Origine = centre ; le ruban sort par +Z en bas. */
export const METRE = { boitier: 0.11, sortie: [0, -0.035, 0.055] as V3, ruban: 0.045 };
export const BoitierMetre: React.FC = () => {
  const face = texTerrain('metreFace', 6, 6, (x, y) => (Math.hypot(x - 2.5, y - 2.5) < 1.7 ? (x + y) % 3 === 0 ? '#3a3a3a' : '#2a2a2a' : x === 0 || y === 0 ? C.metreOmbre : C.metre));
  return (
    <>
      <Box size={[0.07, METRE.boitier, METRE.boitier]} skin={{ px: face, nx: face }} color={C.metre} />
      <Box size={[0.075, 0.03, 0.05]} at={[0, -0.04, 0.035]} color="#2a2a2a" />
    </>
  );
};
const rubanTex = () => texTerrain('ruban', 2, 16, (_x, y) => (y % 4 === 0 ? '#1a1a1a' : y % 2 === 0 ? '#5a4a10' : '#f6d030'));
/** Ruban rigide du mètre (repère : son origine à la sortie du boîtier, le long de +Z), en tronçons de 0,25 m qui ondulent un peu. */
export const RubanMetre: React.FC<{ longueur: number; onde?: number; f?: number }> = ({ longueur, onde = 0, f = 0 }) => {
  const tx = rubanTex();
  const n = Math.max(1, Math.ceil(longueur / 0.25));
  const l = longueur / n;
  // crochet de métal au bout
  let enfant: React.ReactNode = (
    <Joint at={[0, 0, l]}>
      <Box size={[METRE.ruban + 0.01, 0.03, 0.012]} at={[0, -0.012, 0]} color="#8a8a8a" />
    </Joint>
  );
  for (let k = n - 1; k >= 0; k--) {
    const a = onde * (k / n) * Math.sin(f * 0.25 - k * 0.5);
    enfant = (
      <Joint at={k === 0 ? [0, 0, 0] : [0, 0, l]} rot={[a, a * 0.4, 0]}>
        <Box size={[METRE.ruban, 0.006, l]} at={[0, 0, l / 2]} skin={{ py: tx, ny: tx }} color="#f2c230" />
        {enfant}
      </Joint>
    );
  }
  return <>{enfant}</>;
};
const Carnet: React.FC = () => (
  <>
    {/* deux moitiés ouvertes en léger V, pages crème rayées */}
    {[1, -1].map((s) => (
      <Joint key={s} rot={[0, 0, s * -8]}>
        <Box size={[0.13, 0.012, 0.19]} at={[s * 0.066, 0, 0]} color={C.carnet} />
        <Box size={[0.12, 0.012, 0.18]} at={[s * 0.064, 0.01, 0]} skin={{ py: texTerrain('page', 6, 9, (_x, y) => (y % 2 === 1 && y > 0 ? '#9aa6c0' : C.page)) }} color={C.page} />
      </Joint>
    ))}
  </>
);
const Crayon: React.FC = () => (
  <>
    <Box size={[0.018, 0.018, 0.15]} color="#e8b830" />
    <Box size={[0.012, 0.012, 0.025]} at={[0, 0, 0.085]} color="#e6caa0" />
    <Box size={[0.006, 0.006, 0.012]} at={[0, 0, 0.1]} color="#222222" />
  </>
);
const deg = (r: number) => (r * 180) / Math.PI;
/** Objets dessinés par les gestes de la vidéo 12 (repère de l'action). */
export const ObjetsTermites: React.FC<{ objets: ObjetTermites[] }> = ({ objets }) => (
  <>
    {objets.map((o, i) => {
      if (o.type === 'metre') {
        const [dx, dy, dz] = o.dir;
        const lacet = deg(Math.atan2(dx, dz));
        const tangage = -deg(Math.asin(Math.max(-1, Math.min(1, dy))));
        return (
          <group key={i}>
            <Joint at={o.p} rot={o.r}>
              <BoitierMetre />
            </Joint>
            {o.longueur > 0.01 ? (
              <Joint at={o.p} rot={[tangage, lacet, 0]}>
                <RubanMetre longueur={o.longueur} onde={o.onde} f={o.f} />
              </Joint>
            ) : null}
          </group>
        );
      }
      return (
        <Joint key={i} at={o.p} rot={o.r}>
          {o.type === 'carnet' ? <Carnet /> : <Crayon />}
        </Joint>
      );
    })}
  </>
);
