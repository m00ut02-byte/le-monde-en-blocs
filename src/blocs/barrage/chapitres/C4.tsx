import React from 'react';
import { Cue } from '../timing';
import { valeurCompteur } from '../habillage/ui';
import { S08, S09, T8, T9 } from './c4/minutage';
import { PlanCoupe } from './c4/PlanCoupe';
import { anneeA, PlanAccelere, popTroncon } from './c4/PlanAccelere';
import { nombreTroncons } from './c4/mondeAccelere';

// Chapitre C4 (plans S08, S09) de la vidéo « le plus grand barrage de castors ».
//  S08 : la hutte en coupe (cadre large chambre + tunnel + entrée, gros plan de la famille, l'hiver et la glace) — c4/PlanCoupe.tsx
//  S09 : l'accéléré 1980 → 1990 (le barrage pousse, complet sur « il était là », les trois générations) — c4/PlanAccelere.tsx
// Minutage : c4/minutage.ts (tout dérive de SHOTS / motAt). Une seule coupe : à SHOTS.S09.from.
// f = numéro d'image GLOBAL de la vidéo (de CHAPITRES.C4.from à CHAPITRES.C4.to).
export const C4: React.FC<{ f: number }> = ({ f }) => (f < S08.to ? <PlanCoupe f={f} /> : <PlanAccelere f={f} />);

export { T8, T9 } from './c4/minutage';

// ——— Repères sonores (images globales ; noms de src/blocs/barrage/sons.json) ———
const repereS = (s: number) => Math.round(s * 30);

/** Images où l'année affichée par le compteur change (tic du compteur). */
function ticsCompteur(): number[] {
  const out: number[] = [];
  let prec = Math.round(valeurCompteur(T9.roule, 1980, 1990, T9.roule, T9.compteurFin));
  for (let f = T9.roule + 1; f <= T9.compteurFin; f++) {
    const v = f >= T9.compteurFin ? 1990 : Math.round(valeurCompteur(f, 1980, 1990, T9.roule, T9.compteurFin));
    if (v !== prec) out.push(f);
    prec = v;
  }
  return out;
}
/** Images où l'on entre dans l'hiver ou dans l'été (un « whoosh-tic » par demi-année : pas de mitraillette). */
function changementsSaison(): number[] {
  const out: number[] = [];
  let prec = Math.floor(anneeA(T9.saisonsDebut) * 2 + 0.25);
  for (let f = T9.saisonsDebut + 1; f <= T9.saisonsFin; f++) {
    const q = Math.floor(anneeA(f) * 2 + 0.25);
    if (q !== prec) out.push(f);
    prec = q;
  }
  return out;
}

function construireCues(): Cue[] {
  const c: Cue[] = [];
  // S08 — la coupe
  c.push({ id: 'c4-sous-marine', image: S08.from, son: 'ambiance_sous_marine', note: `boucle d'ambiance de ${S08.from} à ${S08.to} (fondu 8 images aux deux bouts ; baisser de 6 dB pendant le gros plan de la chambre, de ${T8.pousseeFin} à ${T8.reculDebut})` });
  c.push({ id: 'c4-bulles-1', image: S08.from + 6, son: 'bulles_eau', gain_db: -4, note: 'le castor arrive du large' });
  c.push({ id: 'c4-etiquette-entree', image: T8.etiquetteEntree + 6, son: 'repere_carte', gain_db: -8, note: "pop de l'étiquette ENTRÉE (panneau complet sur « l'entrée »)" });
  c.push({ id: 'c4-bulles-tunnel', image: T8.entree - 4, son: 'bulles_eau', note: "il s'engouffre dans le tunnel (« l'entrée »)" });
  c.push({ id: 'c4-jaillit', image: T8.jaillit, son: 'eclaboussure', note: 'il jaillit du trou du plancher dans la chambre (juste avant « reste »)' });
  c.push({ id: 'c4-atterrit', image: T8.atterrit, son: 'boue_tassee', gain_db: -10, note: 'atterrissage sur la litière (1re tape seulement, couper à 0,4 s)' });
  c.push({ id: 'c4-ebroue', image: T8.ebroue, son: 'eclats', gain_db: -6, note: "il s'ébroue : gouttes" });
  c.push({ id: 'c4-vent-hiver', image: T8.hiverDebut, son: 'vent_hiver', note: `boucle : fondu d'entrée sur 20 images, continue jusqu'à ${S08.to} puis fondu de sortie 10 images` });
  c.push({ id: 'c4-glace', image: T8.glace - repereS(1.3), son: 'glace_formation', note: '1er « piou » (1,3 s) calé sur « glace »' });
  c.push({ id: 'c4-bulles-2', image: T8.nageur2Debut + 4, son: 'bulles_eau', gain_db: -8, note: 'un second castor file sous la glace vers l’entrée' });
  c.push({ id: 'c4-etiquette-glace', image: T8.etiquetteGlace + 6, son: 'ding', gain_db: -6, note: 'pop de l’étiquette GLACE (panneau complet sur « glace »)' });
  c.push({ id: 'c4-etiquette-entree-2', image: T8.etiquetteEntree2 + 6, son: 'repere_carte', gain_db: -8, note: 'rappel de l’étiquette ENTRÉE, sous la glace' });
  // S09 — l'accéléré
  c.push({ id: 'c4-vent-altitude', image: S09.from, son: 'vent_altitude', gain_db: -4, note: `boucle de ${S09.from} à ${T9.plongeeFin} (fondu de sortie pendant la plongée, à partir de ${T9.plongeeDebut})` });
  c.push({ id: 'c4-compteur-pop', image: T9.compteurDebut + 3, son: 'compteur_annee_tic', note: 'le compteur apparaît sur « 1980 »' });
  c.push({ id: 'c4-fantome', image: T9.fantome, son: 'tics_mesure', gain_db: -8, note: `le tracé fantôme se dessine d'une rive à l'autre (couper avec un fondu à ${T9.fantomeFin})` });
  ticsCompteur().forEach((im, i) => c.push({ id: `c4-annee-${i + 1}`, image: im, son: i % 2 ? 'compteur_annee_tic_b' : 'compteur_annee_tic', note: `année ${1981 + i}` }));
  changementsSaison().forEach((im, i) => c.push({ id: `c4-saison-${i + 1}`, image: im - repereS(0.45), son: 'saisons_defilement', gain_db: im > T9.plongeeDebut ? -9 : -4, note: `${i % 2 ? 'été' : 'hiver'} arrive (tic à 0,45 s sur l'image ${im})` }));
  const n = nombreTroncons();
  c.push({ id: 'c4-barrage-debut', image: popTroncon(0, n), son: 'craquement_branches', gain_db: -4, note: 'premier tronçon du barrage qui pousse (« 10 ans »)' });
  c.push({ id: 'c4-barrage-milieu', image: popTroncon(Math.floor(n / 2), n), son: 'branches_portees', gain_db: -6, note: 'le barrage pousse (milieu)' });
  c.push({ id: 'c4-barrage-fin', image: popTroncon(n - 1, n), son: 'boue_tassee', gain_db: -6, note: 'dernier tronçon : le barrage touche l’autre rive (« il était »)' });
  c.push({ id: 'c4-lac', image: T9.lacDebut, son: 'activite_eau', gain_db: -8, note: "l'eau remonte derrière le barrage" });
  c.push({ id: 'c4-1990', image: T9.compteurFin, son: 'ding', gain_db: -3, note: '1990 sur « là » : le barrage est complet dans le cadre (flash du compteur)' });
  c.push({ id: 'c4-plongee', image: T9.plongeeFin - repereS(1.333), son: 'whoosh_envol', gain_db: -6, note: `plongée vers le pied du barrage, de ${T9.plongeeDebut} à ${T9.plongeeFin} (sommet du souffle à l'arrivée) — peut être joué à l'envers si dispo` });
  c.push({ id: 'c4-naissance-1', image: T9.naissance1, son: 'etincelle', gain_db: -7, note: 'la 2e génération éclot (pop) sur « des »' });
  c.push({ id: 'c4-huard', image: T9.plongeeFin, son: 'huard', gain_db: -8, note: 'ambiance du lac sur les générations' });
  c.push({ id: 'c4-naissance-2', image: T9.naissance2, son: 'etincelle', gain_db: -4, note: 'la 3e génération éclot (pop) sur « générations » : les trois sont ensemble' });
  c.push({ id: 'c4-saut', image: T9.saut + 11, son: 'boue_tassee', gain_db: -12, note: 'le petit retombe de son saut de joie (« castors ») — 1re tape seulement, couper à 0,3 s' });
  return c.sort((a, b) => a.image - b.image);
}

/** Repères sonores du chapitre (images globales), triés. */
export const CUES_C4: Cue[] = construireCues();
