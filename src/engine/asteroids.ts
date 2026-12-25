import * as Astronomy from 'astronomy-engine';
import { AsteroidId } from './types';
import { cosD, DEG2RAD, norm360, sinD } from './math';

interface KeplerianElements {
  id: AsteroidId;
  /** Epoch Julian Day (TT) */
  epochJd: number;
  /** Semi-major axis (AU) */
  a: number;
  /** Orbital eccentricity */
  e: number;
  /** Inclination to J2000 ecliptic (deg) */
  i: number;
  /** Longitude of ascending node (deg, J2000) */
  omegaNode: number;
  /** Argument of perihelion (deg, J2000) */
  argPeri: number;
  /** Mean anomaly at epoch (deg) */
  m0: number;
}

/**
 * Osculating J2000 Keplerian orbital elements (JPL Horizons / MPC) for the 5 major
 * astrological asteroids/centaur: Chiron, Ceres, Pallas, Juno, and Vesta.
 */
export const ASTEROID_ELEMENTS: readonly KeplerianElements[] = [
  {
    // 2060 Chiron (osculating epoch 2023-02-25 / JD 2460000.5, JPL Horizons)
    id: 'Chiron',
    epochJd: 2460000.5,
    a: 13.7102,
    e: 0.3792,
    i: 6.9293,
    omegaNode: 209.3055,
    argPeri: 339.5382,
    m0: 192.045,
  },
  {
    // 1 Ceres (JPL J2000.0)
    id: 'Ceres',
    epochJd: 2451545.0,
    a: 2.7675059,
    e: 0.0758228,
    i: 10.593386,
    omegaNode: 80.305532,
    argPeri: 73.597694,
    m0: 95.989176,
  },
  {
    // 2 Pallas (JPL J2000.0)
    id: 'Pallas',
    epochJd: 2451545.0,
    a: 2.773018,
    e: 0.2312736,
    i: 34.840998,
    omegaNode: 173.096248,
    argPeri: 310.048857,
    m0: 248.94366,
  },
  {
    // 3 Juno (JPL J2000.0)
    id: 'Juno',
    epochJd: 2451545.0,
    a: 2.6700912,
    e: 0.2554483,
    i: 12.982124,
    omegaNode: 169.871164,
    argPeri: 248.106954,
    m0: 33.43825,
  },
  {
    // 4 Vesta (JPL J2000.0)
    id: 'Vesta',
    epochJd: 2451545.0,
    a: 2.361418,
    e: 0.0887402,
    i: 7.140427,
    omegaNode: 103.851367,
    argPeri: 151.198528,
    m0: 20.86384,
  },
];

/** Gaussian gravitational constant in degrees/day: k * 180 / pi */
const GAUSS_K_DEG = 0.985607668601425;

/** Solve Kepler's equation M = E - e*sin(E) in radians via Newton-Raphson */
function solveKeplerRad(mRad: number, e: number): number {
  let E = mRad + e * Math.sin(mRad) * (1 + e * Math.cos(mRad));
  for (let iter = 0; iter < 12; iter++) {
    const f = E - e * Math.sin(E) - mRad;
    const fp = 1 - e * Math.cos(E);
    const dE = f / fp;
    E -= dE;
    if (Math.abs(dE) < 1e-12) break;
  }
  return E;
}

/**
 * Compute heliocentric J2000 equatorial vector (in AU) for a major asteroid/centaur at `time`.
 * Compatible with Astronomy.RotateVector and Earth heliocentric subtraction.
 */
export function computeAsteroidHelioEqjVector(
  id: AsteroidId,
  time: Astronomy.AstroTime
): Astronomy.Vector {
  const el = ASTEROID_ELEMENTS.find((x) => x.id === id)!;
  const jde = time.tt + 2451545.0;
  const dtDays = jde - el.epochJd;
  const nDegPerDay = GAUSS_K_DEG / Math.pow(el.a, 1.5);
  const mDeg = norm360(el.m0 + nDegPerDay * dtDays);
  const mRad = mDeg * DEG2RAD;
  const E = solveKeplerRad(mRad, el.e);

  const cosE = Math.cos(E);
  const sinE = Math.sin(E);
  const xOrb = el.a * (cosE - el.e);
  const yOrb = el.a * Math.sqrt(1 - el.e * el.e) * sinE;

  const cosO = cosD(el.omegaNode);
  const sinO = sinD(el.omegaNode);
  const cosW = cosD(el.argPeri);
  const sinW = sinD(el.argPeri);
  const cosI = cosD(el.i);
  const sinI = sinD(el.i);

  // Perifocal -> Heliocentric Ecliptic J2000
  const px = cosO * cosW - sinO * sinW * cosI;
  const py = sinO * cosW + cosO * sinW * cosI;
  const pz = sinW * sinI;

  const qx = -cosO * sinW - sinO * cosW * cosI;
  const qy = -sinO * sinW + cosO * cosW * cosI;
  const qz = cosW * sinI;

  const xEcl = px * xOrb + qx * yOrb;
  const yEcl = py * xOrb + qy * yOrb;
  const zEcl = pz * xOrb + qz * yOrb;

  // Rotate from Ecliptic J2000 to Equatorial J2000 (EQJ)
  const rotEclToEqj = Astronomy.Rotation_ECL_EQJ();
  return Astronomy.RotateVector(rotEclToEqj, new Astronomy.Vector(xEcl, yEcl, zEcl, time));
}
