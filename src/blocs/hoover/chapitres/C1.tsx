import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../kit/Stage';
import { project } from '../../kit/camera';
import type { Cam } from '../../kit/camera';
import { Humain, repereHumain } from '../../persos/Humain';
import type { QuiQuand } from '../../persos/Humain';
import { Canyon, REPERES_CANYON as RC } from '../decors/index';
import { AirChaud, Corde, Explosion } from '../objets/index';
import { ETIQUETTE_IMPACT, EtiquetteTunnels, LigneMetres, TAMPON_CLAQUE } from '../habillage/index';
import { H, W, motDe } from '../timing';
import type { Cue } from '../timing';
import sons from '../sons.json';
import {
  ACROBATES_S04, BRULANT, CLES_ALLUME, CRETES_S04, DYNAMITE, EAU, ENGINS, ETIQUETTE, FLEUVE, KILOMETRE, LIGNE_KM, OUVRIER_S02, PERCE, REFROIDIR, RESSORT,
  S1, S2, S3, S4, TUNNELS, YAW_S02, ECHELLE_Z_S03, assechement, maquette, camS01, camS02, camS03, camS04, reflet,
} from './c1/cameras';
import { POINT_ETIQUETTE, TRACE_KM, TunnelsEcorche } from './c1/tunnels';

// Chapitre C1 de la vidéo 10 (le barrage, puis 1931) : S01 (le barrage fini au couchant, l'air tremble, reflet glacé
// sur « refroidir »), S02 (1931 : le canyon brûlant, un ouvrier au bord s'éponge le front sur « brûlant », le fleuve
// brun gronde en contrebas), S03 (plongée : les 4 bouches avalent le fleuve, le lit s'assèche, « 4 TUNNELS »),
// S04 (trois acrobates sur cordes, l'un allume la mèche, pousse du pied et s'écarte : « boum » sur « dynamite »).
// f = image GLOBALE. Aucun numéro d'image en dur (voir c1/cameras.ts). Le tampon 1931 est posé par le calque global.

const Plan: React.FC<{ f: number; cam: Cam; look: 'chaleur' | 'couchant'; children: React.ReactNode }> = ({ f, cam, look, children }) => (
  <Stage width={W} height={H} cam={cam} look={RC.look(look, cam)} frame={f} {...RC.ombres(cam)}>
    {children}
  </Stage>
);

// ———————————————————————————— S01 ————————————————————————————
const PlanS01: React.FC<{ f: number }> = ({ f }) => (
  <AirChaud f={f} force={0.35} zone={{ x: 0, y: 760, largeur: W, hauteur: 900 }}>
    <Plan f={f} cam={camS01(f)} look="couchant">
      <Canyon f={f} lac={1} barrage={{ lisse: 1, reflet: reflet(f) }} />
    </Plan>
  </AirChaud>
);

// ———————————————————————————— S02 ————————————————————————————
const e = BRULANT - S2.from;
const CLES_EPONGE = { regarde: e - 20, souleve: e - 9, essuie: e, secoue: e + 18, remet: e + 30 };
const PlanS02: React.FC<{ f: number }> = ({ f }) => (
  <AirChaud f={f} force={0.3} zone={{ x: 0, y: 1150, largeur: W, hauteur: 700 }}>
    <Plan f={f} cam={camS02(f)} look="chaleur">
      <Canyon f={f} />
      <Humain f={f - S2.from} action="epongeFront" cles={CLES_EPONGE} at={OUVRIER_S02} yaw={YAW_S02} tenue="ouvrier1931" variante="1" tourne={10} graine="hv_s02" />
    </Plan>
  </AirChaud>
);

// ———————————————————————————— S03 ————————————————————————————
// Maquette en écorché vue de très haut : les 4 tunnels se creusent dans la roche (« perce »), le fleuve les parcourt
// (« passe dans la montagne »), le lit du chantier s'assèche et les engins y roulent (« chantier »), l'eau ressort en
// aval (« ressort »), « 1,2 KM » se déroule le long d'un tunnel (« kilomètre »).
const lookS03 = (f: number) => {
  const l = RC.look('chaleur', camS03(f));
  return { ...l, exposure: l.exposure * 1.2 };
};
const PlanS03: React.FC<{ f: number }> = ({ f }) => (
  <Stage width={W} height={H} cam={camS03(f)} look={lookS03(f)} frame={f} {...RC.ombres(camS03(f))}>
    <group scale={[1, 1, ECHELLE_Z_S03]}>
      <Canyon f={f} assechement={assechement(f)} ecume={false} />
      <TunnelsEcorche f={f} />
    </group>
  </Stage>
);
/** « 1,2 KM » : ligne VERTICALE le long du tunnel est (de la sortie aval jusqu'à la bouche amont), étiquette à gauche */
const HabillageS03: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS03(f);
  const p = project(cam, maquette(POINT_ETIQUETTE), W, H);
  const [bas, haut] = TRACE_KM.map((q) => project(cam, maquette(q), W, H));
  return (
    <>
      <EtiquetteTunnels f={f} x={p.x} y={p.y} debut={ETIQUETTE.debut} fin={ETIQUETTE.fin} />
      <LigneMetres f={f} bas={bas} haut={haut} debut={LIGNE_KM.debut} fin={LIGNE_KM.fin} total={1.2} unite="KM" decimales={1} pas={0.2} px={10} cote="gauche" />
    </>
  );
};
/** vignette de maquette : le haut et le bas s'assombrissent, l'œil reste sur le trajet de l'eau */
const VignetteS03: React.FC = () => (
  <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(24,14,8,0.75) 0%, rgba(24,14,8,0.25) 20%, rgba(24,14,8,0) 26%, rgba(24,14,8,0) 60%, rgba(24,14,8,0.45) 68%, rgba(24,14,8,0.85) 100%)' }} />
);

// ———————————————————————————— S04 ————————————————————————————
const YAW_ACRO = RC.ouvriers.s04.yaw;
/** les trois acrobates, chacun décalé d'un temps (graine, retard) */
const quiS04 = (i: number, l: number): QuiQuand =>
  i === 0
    ? { f: l, action: 'allumeMeche', at: ACROBATES_S04[0], yaw: YAW_ACRO, cles: CLES_ALLUME, cote: -1, graine: 'hv_a0' }
    : i === 1
      ? { f: l, action: 'marteauPiqueur', at: ACROBATES_S04[1], yaw: YAW_ACRO, retard: 9, graine: 'hv_a1' }
      : { f: l, action: 'suspenduCorde', at: ACROBATES_S04[2], yaw: YAW_ACRO, retard: 17, instants: [6, 52, 96], graine: 'hv_a2' };
const VARIANTES = ['0', '1', '2'] as const;
const PlanS04: React.FC<{ f: number }> = ({ f }) => {
  const l = f - S4.from;
  const boum = CLES_ALLUME.boum;
  const ou = repereHumain('dynamite', { ...quiS04(0, boum - 1) });
  return (
    <Plan f={f} cam={camS04(f)} look="chaleur">
      <Canyon f={f} assechement={1} />
      {[0, 1, 2].map((i) => {
        const q = quiS04(i, l);
        const an = repereHumain('anneau', q) ?? q.at!;
        return (
          <React.Fragment key={i}>
            <Corde de={CRETES_S04[i]} a={an} ep={0.06} />
            <Humain {...q} tenue="acrobate" variante={VARIANTES[i]} tourne={i === 0 ? 50 : 45} />
          </React.Fragment>
        );
      })}
      {l >= boum && ou ? <Explosion t={(f - DYNAMITE) / 90} position={ou} normale={[1, 0, 0]} echelle={0.55} rochers={10} graine={7} /> : null}
    </Plan>
  );
};

// ———————————————————————————— le chapitre ————————————————————————————
export const C1: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill style={{ background: '#5a3a28' }}>
    {f < S2.from ? <PlanS01 f={f} /> : f < S3.from ? <PlanS02 f={f} /> : f < S4.from ? <PlanS03 f={f} /> : <PlanS04 f={f} />}
    {f >= S3.from && f < S4.from ? <><VignetteS03 /><HabillageS03 f={f} /></> : null}
  </AbsoluteFill>
);

// ———————————————————————————— les repères sonores ————————————————————————————
type Son = { repere_s?: Record<string, number | number[]>; duree_s?: number; gain_db_conseille?: number };
const s = sons as unknown as Record<string, Son>;
const im = (x: number) => Math.round(x * 30);
const rep = (id: string, k: string) => {
  const v = s[id].repere_s?.[k] ?? 0;
  return im(Array.isArray(v) ? v[0] : v);
};
const gain = (id: string, d = 0) => (s[id].gain_db_conseille ?? 0) + d;

export const CUES_C1: Cue[] = [
  // S01 : le barrage au couchant
  { id: 'c1_couchant', image: S1.from, son: 'ambiance_couchant', gain_db: gain('ambiance_couchant'), note: 'fond de S01' },
  { id: 'c1_fleuve_loin', image: S1.from, son: 'fleuve_lointain', gain_db: gain('fleuve_lointain', -3), note: 'le fleuve sous le barrage, très bas' },
  { id: 's01_poussee', image: S1.from + 10, son: 'whoosh_recul', gain_db: gain('whoosh_recul', -4), note: 'poussée lente de caméra' },
  { id: 's01_reflet', image: REFROIDIR - rep('reflet_glace', 'debut'), son: 'reflet_glace', gain_db: gain('reflet_glace'), note: 'reflet bleu glacé sur « refroidir »' },
  // S02 : 1931, le canyon brûlant
  { id: 's02_coupe', image: S2.from - rep('whoosh_coupe_a', 'arrivee'), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -3), note: 'coupe S01 → S02' },
  { id: 's02_fleuve', image: S2.from, son: 'fleuve_gronde', gain_db: gain('fleuve_gronde', 2), note: 'le fleuve brun gronde (10 s : jusque dans S03)' },
  { id: 's02_vent', image: S2.from, son: 'vent_chaud_canyon', gain_db: gain('vent_chaud_canyon'), note: 'vent chaud' },
  { id: 's02_tampon', image: motDe('L02', '1931') - rep('tampon_claque', 'impact'), son: 'tampon_claque', gain_db: gain('tampon_claque'), note: `tampon « 1931 » du calque global (claque à debut + ${TAMPON_CLAQUE})` },
  { id: 's02_cigales', image: BRULANT - 24, son: 'cigales_chaleur', gain_db: gain('cigales_chaleur'), note: 'l’ouvrier s’éponge le front sur « brûlant »' },
  // S03 : les 4 tunnels (maquette en écorché)
  { id: 's03_coupe', image: S3.from - rep('whoosh_coupe_b', 'arrivee'), son: 'whoosh_coupe_b', gain_db: gain('whoosh_coupe_b', -3), note: 'coupe S02 → S03' },
  { id: 's03_perce', image: PERCE, son: 'marteau_piqueur_rafale', gain_db: gain('marteau_piqueur_rafale', -5), note: 'les foreuses creusent les 4 tunnels sur « perce »' },
  { id: 's03_etiquette', image: ETIQUETTE.debut + ETIQUETTE_IMPACT - rep('pop_etiquette_a', 'pop'), son: 'pop_etiquette_a', gain_db: gain('pop_etiquette_a'), note: '« 4 TUNNELS »' },
  { id: 's03_engouffre', image: FLEUVE - 4, son: 'tunnel_engouffre', gain_db: gain('tunnel_engouffre'), note: 'le fleuve entre dans les tunnels et les parcourt' },
  { id: 's03_flux', image: EAU.bouche, son: 'eau_glacee_tuyau', gain_db: gain('eau_glacee_tuyau', 4), note: 'écoulement dans les tubes (jusqu’à la coupe)' },
  { id: 's03_ressort', image: RESSORT - rep('grande_vague_eau', 'sommet'), son: 'grande_vague_eau', gain_db: gain('grande_vague_eau', -3), note: 'éclaboussure : l’eau ressort en aval sur « ressort »' },
  { id: 's03_engins', image: ENGINS + 2, son: 'pop_etiquette_c', gain_db: gain('pop_etiquette_c', -6), note: 'les engins sortent sur le lit à sec' },
  { id: 's03_ligne', image: LIGNE_KM.debut, son: 'scintillement_court', gain_db: gain('scintillement_court', -2), note: 'la ligne 1,2 KM se déroule' },
  { id: 's03_km', image: LIGNE_KM.fin - rep('pop_etiquette_b', 'pop'), son: 'pop_etiquette_b', gain_db: gain('pop_etiquette_b'), note: '« 1,2 KM » claque en tête de ligne' },
  // S04 : acrobates et dynamite
  { id: 's04_coupe', image: S4.from - rep('whoosh_coupe_a', 'arrivee'), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -3), note: 'coupe S03 → S04' },
  { id: 's04_cordes', image: S4.from, son: 'corde_balance', gain_db: gain('corde_balance'), note: 'cordes qui se balancent' },
  { id: 's04_marteau', image: S4.from + 9, son: 'marteau_piqueur_rafale', gain_db: gain('marteau_piqueur_rafale', -3), note: 'l’acrobate du milieu fore la roche' },
  { id: 's04_grince', image: S4.from + CLES_ALLUME.pousse, son: 'corde_grince', gain_db: gain('corde_grince', -2), note: 'il pousse la paroi du pied' },
  { id: 's04_meche', image: S4.from + CLES_ALLUME.allume - rep('meche_gresille', 'debut'), son: 'meche_gresille', gain_db: gain('meche_gresille'), note: 'la mèche grésille' },
  { id: 's04_boum', image: DYNAMITE - rep('dynamite_detonation', 'boom'), son: 'dynamite_detonation', gain_db: gain('dynamite_detonation'), note: '« boum » sur « dynamite »' },
  { id: 's04_poussiere', image: DYNAMITE + 2, son: 'souffle_poussiere', gain_db: gain('souffle_poussiere'), note: 'bouffée de poussière' },
  { id: 's04_rochers', image: DYNAMITE + rep('dynamite_detonation', 'rochers') - rep('rochers_roulent', 'rebond1'), son: 'rochers_roulent', gain_db: gain('rochers_roulent', -2), note: 'rochers qui dégringolent' },
  { id: 's04_eclats', image: DYNAMITE + 16, son: 'eclats_pierre', gain_db: gain('eclats_pierre', -4), note: 'éclats qui retombent' },
].sort((a, b) => a.image - b.image);

/** Temps forts du chapitre (images globales). */
export const REPERES_C1 = { refroidir: REFROIDIR, brulant: BRULANT, tunnels: TUNNELS, kilometre: KILOMETRE, dynamite: DYNAMITE, etiquette: ETIQUETTE };
