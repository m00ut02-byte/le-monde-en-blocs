import React from 'react';
import type { V3 } from '../../../kit/camera';
import { Humain } from '../../../persos/Humain';
import type { ExprHumain, BoucheHumain } from '../../../persos/humain/textures';
import { COIN_EVIER, ETAGES_BUREAU, GAINE, PERIODE_BALANCE, PLATEAU, solBureau } from './cotes';
import { Bx, P, clamp01, hh, lisse } from './paves';

// Le bureau du sommet (étages 93 à 96), modélisé AU REPOS (Sommet.tsx l'enveloppe dans SuitTour).
// Rien à z ≥ −0,05 (plan de coupe), tout objet posé à +2 cm au moins de la moquette (dessus à 4n + 0,42).

const BOIS = '#9c7550';
const PIED = '#3b4047';
const MOQUETTE = ['#5a6470', '#5e6a66', '#5a6470', '#635f6c'];

/** Balancement commun (même période que `balance`) : + = tout part vers +X (inertie quand la tour revient). */
export const roulisBureau = (f: number, a: number, phase = 0) => a * Math.sin((2 * Math.PI * f) / PERIODE_BALANCE + phase);

// ----- mobilier -----

const Ecran: React.FC<{ p: V3; vers?: 1 | -1 }> = ({ p, vers = 1 }) => (
  <group position={p}>
    <P p={[0, 0.015, 0]} s={[0.24, 0.03, 0.16]} c={PIED} />
    <P p={[0, 0.17, -0.02 * vers]} s={[0.05, 0.28, 0.04]} c={PIED} />
    <P p={[0, 0.42, 0]} s={[0.62, 0.38, 0.05]} c="#23272d" />
    {/* dalle allumée, décollée de 1 cm du boîtier */}
    <P p={[0, 0.425, 0.035 * vers]} s={[0.56, 0.32, 0.01]} c="#2c5a66" emissif="#3e8a99" force={0.55} rug={0.3} ombre={false} />
  </group>
);

const Bureau: React.FC<{ x: number; z: number; Y: number; ecran?: 1 | -1 | 0; graine: number }> = ({ x, z, Y, ecran = -1, graine }) => {
  const h = Y + 0.74;
  return (
    <group>
      <Bx a={[x - 0.8, h, z - 0.4]} b={[x + 0.8, h + 0.04, z + 0.4]} c={BOIS} rug={0.65} />
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => <Bx key={`${sx}${sz}`} a={[x + sx * 0.74 - 0.03, Y + 0.02, z + sz * 0.34 - 0.03]} b={[x + sx * 0.74 + 0.03, h - 0.005, z + sz * 0.34 + 0.03]} c={PIED} />),
      )}
      {/* caisson à tiroirs */}
      <Bx a={[x + 0.25, Y + 0.02, z - 0.3]} b={[x + 0.65, Y + 0.62, z + 0.28]} c="#6d737b" />
      {ecran !== 0 ? <Ecran p={[x - 0.1, h + 0.045, z + (ecran === 1 ? -0.2 : 0.2)]} vers={ecran === 1 ? 1 : -1} /> : null}
      {/* clavier, papiers */}
      <Bx a={[x - 0.35, h + 0.045, z + (ecran === 1 ? 0.0 : -0.25)]} b={[x + 0.12, h + 0.07, z + (ecran === 1 ? 0.16 : -0.09)]} c="#2a2e33" />
      {hh(graine, 3) > 0.4 ? <Bx a={[x + 0.3, h + 0.045, z - 0.1]} b={[x + 0.6, h + 0.06 + hh(graine, 4) * 0.06, z + 0.14]} c="#d9d2c0" /> : null}
    </group>
  );
};

/** Chaise de bureau à roulettes (origine = sol sous l'axe). */
const Chaise: React.FC<{ p: V3; yaw?: number; penche?: number }> = ({ p, yaw = 0, penche = 0 }) => (
  <group position={p} rotation={[0, yaw, penche]}>
    {[0, 1, 2, 3, 4].map((i) => {
      const a = (i * 2 * Math.PI) / 5;
      return (
        <group key={i} rotation={[0, a, 0]}>
          <P p={[0.17, 0.08, 0]} s={[0.34, 0.04, 0.05]} c={PIED} />
          <P p={[0.32, 0.035, 0]} s={[0.06, 0.06, 0.05]} c="#1e2125" />
        </group>
      );
    })}
    <P p={[0, 0.27, 0]} s={[0.05, 0.36, 0.05]} c="#5c636b" metal={0.5} rug={0.4} />
    <P p={[0, 0.48, 0]} s={[0.5, 0.08, 0.48]} c="#2d4a6b" />
    <P p={[0, 0.84, -0.22]} s={[0.46, 0.56, 0.07]} c="#2d4a6b" />
  </group>
);

/** Plante en pot ; le feuillage se balance autour du haut du pot. */
const Plante: React.FC<{ p: V3; haute?: boolean; angle: number; graine: number }> = ({ p, haute, angle, graine }) => {
  const hp = haute ? 0.5 : 0.36;
  const verts = ['#4f8a3a', '#3e7230', '#5e9a44', '#467f35'];
  const n = haute ? 9 : 5;
  return (
    <group position={p}>
      <P p={[0, hp / 2, 0]} s={[0.42, hp, 0.42]} c="#a65a35" />
      <P p={[0, hp + 0.01, 0]} s={[0.36, 0.03, 0.36]} c="#4a3626" />
      <group position={[0, hp, 0]} rotation={[0, 0, angle]}>
        <P p={[0, haute ? 0.55 : 0.2, 0]} s={[0.05, haute ? 1.1 : 0.4, 0.05]} c="#5a4630" />
        {Array.from({ length: n }, (_, i) => {
          const r = hh(graine * 13 + i, 1);
          const y = (haute ? 0.55 : 0.18) + hh(graine + i, 2) * (haute ? 1.0 : 0.35);
          const s = (haute ? 0.42 : 0.3) + r * 0.18;
          return <P key={i} p={[(hh(i, graine) - 0.5) * (haute ? 0.6 : 0.4), y, (hh(i + 7, graine) - 0.5) * 0.5]} s={[s, s * 0.8, s]} c={verts[i % verts.length]} rug={0.9} />;
        })}
      </group>
    </group>
  );
};

/** Lampe suspendue : pivot au plafond (dessous de la dalle supérieure à 4n + 4). */
const Suspension: React.FC<{ p: V3; angle: number }> = ({ p, angle }) => (
  <group position={p} rotation={[0, 0, angle]}>
    <P p={[0, -0.03, 0]} s={[0.16, 0.05, 0.16]} c={PIED} ombre={false} />
    <P p={[0, -0.6, 0]} s={[0.025, 1.1, 0.025]} c="#22262a" ombre={false} />
    <P p={[0, -1.25, 0]} s={[0.56, 0.26, 0.56]} c="#2f5a4a" rug={0.5} ombre={false} />
    <P p={[0, -1.4, 0]} s={[0.3, 0.06, 0.3]} c="#e8b878" emissif="#ffb35c" force={1.3} ombre={false} />
  </group>
);

const Armoire: React.FC<{ a: V3; b: V3 }> = ({ a, b }) => (
  <group>
    <Bx a={a} b={b} c="#7a8088" />
    {[0.3, 0.6].map((t) => (
      <Bx key={t} a={[a[0] + 0.05, a[1] + (b[1] - a[1]) * t - 0.012, b[2] + 0.005]} b={[b[0] - 0.05, a[1] + (b[1] - a[1]) * t + 0.012, b[2] + 0.02]} c="#555b62" />
    ))}
  </group>
);

/** Tasse qui se renverse (vers +X) et son café. */
const Tasse: React.FC<{ p: V3; renverse: number; f: number; coule: number; flaque: number; flaqueSol: number; Y: number }> = ({ p, renverse, f, coule, flaque, flaqueSol, Y }) => {
  const r = lisse(0, 1, renverse);
  const ang = -r * (Math.PI / 2) * 1.05;
  const glisse = r * 0.12;
  const brun = '#4a2a14';
  return (
    <group>
      <group position={[p[0] + glisse + 0.05, p[1], p[2]]} rotation={[0, 0, ang]}>
        <group position={[-0.05, 0, 0]}>
          <P p={[0, 0.06, 0]} s={[0.1, 0.12, 0.1]} c="#a8432f" rug={0.4} />
          <P p={[0, 0.115, 0]} s={[0.08, 0.012, 0.08]} c={brun} rug={0.2} ombre={false} />
          <P p={[-0.065, 0.065, 0]} s={[0.03, 0.07, 0.03]} c="#a8432f" rug={0.4} />
        </group>
      </group>
      {/* flaque sur le bureau (dessus du plateau à p[1] − 0,005), 6 mm d'épaisseur décollée de 6 mm */}
      {flaque > 0 ? <P p={[p[0] + 0.05 + flaque * 0.06, p[1] + 0.004, p[2] - 0.02]} s={[0.06 + flaque * 0.3, 0.006, 0.08 + flaque * 0.2]} c={brun} rug={0.15} ombre={false} /> : null}
      {/* gouttes qui tombent du bord du bureau */}
      {coule > 0
        ? [0, 1, 2].map((i) => {
            const c = ((f + i * 7) % 21) / 21;
            const y = p[1] - c * (p[1] - Y);
            return <P key={i} p={[p[0] + 0.33 + (i - 1) * 0.015, y, p[2] + (i - 1) * 0.05]} s={[0.04, 0.07, 0.04]} c={brun} rug={0.2} ombre={false} />;
          })
        : null}
      {flaqueSol > 0 ? <P p={[p[0] + 0.4, Y + 0.008, p[2]]} s={[0.1 + flaqueSol * 0.5, 0.006, 0.1 + flaqueSol * 0.4]} c={brun} rug={0.15} ombre={false} /> : null}
    </group>
  );
};

/** Machine à café sur un comptoir (étage 95). */
const Cafe: React.FC<{ Y: number; f: number }> = ({ Y, f }) => (
  <group>
    <Bx a={[4.5, Y + 0.02, -13.6]} b={[7.6, Y + 0.9, -12.7]} c="#7b5a3e" />
    <Bx a={[4.45, Y + 0.9, -13.65]} b={[7.65, Y + 0.95, -12.65]} c="#3a3f45" />
    <Bx a={[5.0, Y + 0.97, -13.5]} b={[5.6, Y + 1.6, -12.95]} c="#2a2d31" metal={0.3} rug={0.4} />
    <Bx a={[5.12, Y + 1.38, -12.94]} b={[5.48, Y + 1.5, -12.92]} c="#2f4a3a" emissif="#46c46a" force={0.5 + 0.3 * Math.sin(f / 9)} />
    <Bx a={[5.25, Y + 0.97, -13.0]} b={[5.36, Y + 1.08, -12.9]} c="#c9c0ad" />
    <Bx a={[6.1, Y + 0.97, -13.4]} b={[6.5, Y + 1.3, -13.0]} c="#4a3a2a" />
  </group>
);

// ----- employés -----

type Employe = {
  etage: number;
  x: number;
  z: number;
  yaw: number;
  tenue: 'acheteur' | 'chercheur' | 'gentleman';
  action: 'idle' | 'mainsVides';
  graine: string;
  panique: [ExprHumain, BoucheHumain];
  phase: number;
};

const EMPLOYES: Employe[] = [
  { etage: 95, x: -4.7, z: -3.7, yaw: 12, tenue: 'acheteur', action: 'mainsVides', graine: 'emp1', panique: ['panique', 'ondule'], phase: 0 },
  { etage: 95, x: 1.4, z: -8.5, yaw: -18, tenue: 'chercheur', action: 'idle', graine: 'emp2', panique: ['inquiet', 'tremble'], phase: 0.5 },
  { etage: 94, x: -7.0, z: -3.5, yaw: 20, tenue: 'gentleman', action: 'idle', graine: 'emp3', panique: ['peur', 'grimace'], phase: 0.25 },
  { etage: 93, x: -3.2, z: -4.0, yaw: -6, tenue: 'chercheur', action: 'mainsVides', graine: 'emp5', panique: ['panique', 'tremble'], phase: 0.65 },
  { etage: 96, x: -2.4, z: -3.8, yaw: -10, tenue: 'acheteur', action: 'mainsVides', graine: 'emp4', panique: ['aie', 'ondule'], phase: 0.8 },
];

const EmployeTitube: React.FC<{ e: Employe; f: number; a: number }> = ({ e, f, a }) => {
  const Y = solBureau(e.etage);
  const m = roulisBureau(f, a, -0.4 + e.phase);
  const tic = a * 0.35 * Math.sin((2 * Math.PI * f) / 23 + e.phase * 6);
  // il penche dans le sens de l'inertie, fait de petits pas de rattrapage, rebondit
  const lean = -(m * 0.26 + tic * 0.18);
  const pas = m * 0.38;
  const bond = Math.abs(Math.sin((2 * Math.PI * f) / 23 + e.phase * 6)) * 0.05 * a;
  const affole = a > 0.12;
  const [expr, bouche] = affole ? e.panique : (['content', 'sourire'] as [ExprHumain, BoucheHumain]);
  return (
    <group position={[e.x + pas, Y + 0.02 + bond, e.z]} rotation={[tic * 0.12, 0, lean]}>
      <Humain
        f={f}
        action={affole ? e.action : 'idle'}
        tenue={e.tenue}
        yaw={e.yaw + m * 25}
        graine={e.graine}
        expr={expr}
        bouche={bouche}
        chapeau={false}
        parapluie={false}
        tourne={affole ? -m * 40 : 0}
      />
    </group>
  );
};

// ----- un étage -----

const DANS_GAINE = (x: number, z: number, n: number) => n <= 95 && x > GAINE.x0 - 1.2 && x < GAINE.x1 + 1.2 && z > GAINE.z0 - 1 && z < GAINE.z1 + 1;
const DANS_COIN = (x: number, z: number, n: number) => n === COIN_EVIER.etage && x < COIN_EVIER.x1 + 1 && z < COIN_EVIER.z1 + 1;

const BUREAUX: [number, number][] = [
  [-8, -6], [-4.5, -6], [-1, -6], [2.5, -6],
  [-8, -11], [-4.5, -11], [-1, -11], [2.5, -11],
  [-12, -5], [-15.5, -5], [-19, -5],
  [-6, -16], [-2, -16], [2, -16], [-12, -16], [-16, -16],
];

/** Moquette en morceaux (laisse libres la gaine et, à l'étage 95, le coin de l'évier). */
function moquettes(n: number): [V3, V3][] {
  const Y = solBureau(n);
  const y0 = Y - 0.015;
  const { x0, x1, z0, z1 } = PLATEAU;
  const out: [V3, V3][] = [[[-9.95, y0, z0], [x1, Y, z1]]];
  const coin = n === COIN_EVIER.etage;
  const gaine = n <= 95;
  // bande x ∈ [−19,9 ; −10,05]
  out.push([[x0, y0, -7.95], [-10.05, Y, z1]]);
  if (gaine) {
    out.push([[-12.95, y0, -11.95], [-10.05, Y, -8.05]]);
    out.push([[x0, y0, -11.95], [-17.05, Y, -8.05]]);
  } else out.push([[x0, y0, -11.95], [-10.05, Y, -8.05]]);
  if (!coin) out.push([[x0, y0, z0], [-10.05, Y, -12.05]]);
  return out;
}

const Etage: React.FC<{ n: number; f: number; a: number; tangue: number; calme: number }> = ({ n, f, a, tangue }) => {
  const Y = solBureau(n);
  const plafond = 4 * n + 4 - 0.03;
  const m = roulisBureau(f, a);
  const est95 = n === 95;
  return (
    <group>
      {moquettes(n).map(([p, q], i) => (
        <Bx key={i} a={p} b={q} c={MOQUETTE[n % 4]} rug={0.95} ombre={false} />
      ))}
      {BUREAUX.map(([x, z], i) => {
        if (DANS_GAINE(x, z, n) || DANS_COIN(x, z, n)) return null;
        if (hh(i, n) < 0.18 && !(est95 && x === -4.5 && z === -6)) return null;
        const g = i * 7 + n;
        const chaiseMobile = est95 && x === -1 && z === -6;
        return (
          <group key={i}>
            <Bureau x={x} z={z} Y={Y} ecran={z < -9 ? -1 : 1} graine={g} />
            {chaiseMobile ? null : <Chaise p={[x - 0.1, Y + 0.02, z - 0.85]} yaw={(hh(g, 5) - 0.5) * 0.8 + roulisBureau(f, a * 0.25, i)} />}
          </group>
        );
      })}
      {/* chaise qui roule (étage 95) */}
      {est95 ? (
        <Chaise p={[-0.6 + 1.5 * roulisBureau(f, a, -0.7), Y + 0.02, -4.2 + 0.25 * roulisBureau(f, a, 0.9)]} yaw={0.4 + 1.6 * roulisBureau(f, a, -1.2)} penche={-0.08 * m} />
      ) : null}
      {/* plantes */}
      <Plante p={[-9.6, Y + 0.02, -2.0]} haute angle={-m * 0.28} graine={n} />
      <Plante p={[4.6, Y + 0.02, -3.2]} haute={n % 2 === 0} angle={-roulisBureau(f, a, 0.3) * 0.3} graine={n + 3} />
      <Plante p={[-2.8, Y + 0.02, -18.8]} haute angle={-roulisBureau(f, a, 0.6) * 0.22} graine={n + 5} />
      {n !== 95 ? <Plante p={[-18.6, Y + 0.02, -18.6]} haute angle={-m * 0.2} graine={n + 9} /> : null}
      <Plante p={[7.2, Y + 0.79, -16.2]} angle={-m * 0.35} graine={n + 11} />
      {/* imprimante sur meuble, au premier plan */}
      {n !== 94 ? (
        <group>
          <Bx a={[-8.7, Y + 0.02, -2.7]} b={[-7.7, Y + 0.72, -1.9]} c="#6d737b" />
          <Bx a={[-8.6, Y + 0.72, -2.6]} b={[-7.8, Y + 1.02, -2.0]} c="#c4beb0" />
          <Bx a={[-8.45, Y + 1.02, -2.45]} b={[-7.95, Y + 1.05, -2.15]} c="#3a3f45" />
        </group>
      ) : null}
      {/* armoires contre le fond */}
      <Armoire a={[5.0, Y + 0.02, -19.6]} b={[7.6, Y + 1.3, -18.9]} />
      <Armoire a={[-9.6, Y + 0.02, -19.6]} b={[-7.6, Y + 1.3, -18.9]} />
      {/* suspensions */}
      {[-7, -3, 1].map((x, i) => (
        <Suspension key={i} p={[x, plafond, -8.5]} angle={roulisBureau(f, a, -0.9 + i * 0.15) * 0.5} />
      ))}
      {est95 ? <Cafe Y={Y} f={f} /> : null}
      {est95 ? (
        <Tasse
          p={[-4.0, Y + 0.785, -5.75]}
          Y={Y}
          f={f}
          renverse={lisse(0.25, 0.5, tangue)}
          flaque={lisse(0.45, 0.9, tangue)}
          coule={tangue > 0.55 && a > 0.2 ? 1 : 0}
          flaqueSol={lisse(0.6, 1, tangue)}
        />
      ) : null}
      {/* lumière intérieure (chaude, sans ombre) */}
      <pointLight position={[-6, Y + 1.9, -7]} color="#ffd6a6" intensity={5} distance={10} decay={1.6} />
      <pointLight position={[0.5, Y + 1.9, -10]} color="#ffd6a6" intensity={4.5} distance={10} decay={1.6} />
      <pointLight position={[-4, Y + 1.6, -1.0]} color="#ffe4c4" intensity={3.5} distance={7} decay={1.6} />
    </group>
  );
};

export type BureauProps = {
  f: number;
  /** 0…1 : les employés titubent, la chaise roule, le café se renverse, plantes et lampes se balancent */
  tangue?: number;
  /** 0…1 : tout se calme (le café reste renversé) */
  calme?: number;
};

export const BureauRepos: React.FC<BureauProps> = ({ f, tangue = 0, calme = 0 }) => {
  const a = clamp01(tangue) * (1 - clamp01(calme));
  return (
    <group>
      {ETAGES_BUREAU.map((n) => (
        <Etage key={n} n={n} f={f} a={a} tangue={tangue} calme={calme} />
      ))}
      {EMPLOYES.map((e) => (
        <EmployeTitube key={e.graine} e={e} f={f} a={a} />
      ))}
    </group>
  );
};
