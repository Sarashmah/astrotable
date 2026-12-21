import * as Astronomy from 'astronomy-engine';
import {
  BodyId,
  BodyPosition,
  ChartSettings,
  FixedStarConjunction,
  FixedStarPosition,
} from './types';
import {
  acosD,
  angularSeparation,
  cosD,
  eclipticToEquatorial,
  norm360,
  sinD,
} from './math';
import { getSignDegree, getSignIndex, transformLongitudeToZodiac } from './zodiac';

interface FixedStarCatalogEntry {
  id: string;
  nameEn: string;
  nameZh: string;
  bayer: string;
  constellation: string;
  /** J2000.0 Right Ascension in decimal hours */
  raJ2000Hours: number;
  /** J2000.0 Declination in decimal degrees */
  decJ2000Deg: number;
  /** Proper motion in RA*cos(Dec) (milliarcseconds / year) */
  pmRaMasYr: number;
  /** Proper motion in Dec (milliarcseconds / year) */
  pmDecMasYr: number;
  magnitude: number;
  nature: string;
  tier: 'royal' | 'behenian' | 'major';
}

function hms(h: number, m: number, s: number): number {
  return h + m / 60 + s / 3600;
}

function dms(sign: 1 | -1, d: number, m: number, s: number): number {
  return sign * (d + m / 60 + s / 3600);
}

/**
 * Curated IAU Hipparcos / FK5 Catalog of 28 Major Fixed Stars (+ Galactic Center):
 * includes all 4 Royal Stars of Persia, the 15 Behenian Stars, and brightest 1st-magnitude stars.
 */
export const FIXED_STARS_CATALOG: readonly FixedStarCatalogEntry[] = [
  // Four Royal Stars of Persia
  {
    id: 'aldebaran',
    nameEn: 'Aldebaran',
    nameZh: '毕宿五',
    bayer: 'α Tau',
    constellation: 'Taurus',
    raJ2000Hours: hms(4, 35, 55.24),
    decJ2000Deg: dms(1, 16, 30, 33.5),
    pmRaMasYr: 62.78,
    pmDecMasYr: -189.36,
    magnitude: 0.85,
    nature: 'Mars',
    tier: 'royal',
  },
  {
    id: 'regulus',
    nameEn: 'Regulus',
    nameZh: '轩辕十四',
    bayer: 'α Leo',
    constellation: 'Leo',
    raJ2000Hours: hms(10, 8, 22.31),
    decJ2000Deg: dms(1, 11, 58, 1.95),
    pmRaMasYr: -248.73,
    pmDecMasYr: 5.59,
    magnitude: 1.35,
    nature: 'Mars / Jupiter',
    tier: 'royal',
  },
  {
    id: 'antares',
    nameEn: 'Antares',
    nameZh: '心宿二',
    bayer: 'α Sco',
    constellation: 'Scorpius',
    raJ2000Hours: hms(16, 29, 24.46),
    decJ2000Deg: dms(-1, 26, 25, 55.2),
    pmRaMasYr: -12.11,
    pmDecMasYr: -23.3,
    magnitude: 0.96,
    nature: 'Mars / Jupiter',
    tier: 'royal',
  },
  {
    id: 'fomalhaut',
    nameEn: 'Fomalhaut',
    nameZh: '北落师门',
    bayer: 'α PsA',
    constellation: 'Piscis Austrinus',
    raJ2000Hours: hms(22, 57, 39.05),
    decJ2000Deg: dms(-1, 29, 37, 20.1),
    pmRaMasYr: 328.95,
    pmDecMasYr: -164.67,
    magnitude: 1.16,
    nature: 'Venus / Mercury',
    tier: 'royal',
  },

  // Behenian & Brightest First-Magnitude Stars
  {
    id: 'alpheratz',
    nameEn: 'Alpheratz',
    nameZh: '壁宿二',
    bayer: 'α And',
    constellation: 'Andromeda',
    raJ2000Hours: hms(0, 8, 23.26),
    decJ2000Deg: dms(1, 29, 5, 25.55),
    pmRaMasYr: 137.46,
    pmDecMasYr: -163.44,
    magnitude: 2.06,
    nature: 'Jupiter / Venus',
    tier: 'major',
  },
  {
    id: 'algol',
    nameEn: 'Algol',
    nameZh: '大陵五',
    bayer: 'β Per',
    constellation: 'Perseus',
    raJ2000Hours: hms(3, 8, 10.13),
    decJ2000Deg: dms(1, 40, 57, 20.3),
    pmRaMasYr: 2.39,
    pmDecMasYr: -1.44,
    magnitude: 2.12,
    nature: 'Saturn / Jupiter',
    tier: 'behenian',
  },
  {
    id: 'alcyone',
    nameEn: 'Alcyone (Pleiades)',
    nameZh: '昴宿六',
    bayer: 'η Tau',
    constellation: 'Taurus',
    raJ2000Hours: hms(3, 47, 29.08),
    decJ2000Deg: dms(1, 24, 6, 18.5),
    pmRaMasYr: 19.34,
    pmDecMasYr: -43.67,
    magnitude: 2.87,
    nature: 'Moon / Mars',
    tier: 'behenian',
  },
  {
    id: 'capella',
    nameEn: 'Capella',
    nameZh: '五车二',
    bayer: 'α Aur',
    constellation: 'Auriga',
    raJ2000Hours: hms(5, 16, 41.36),
    decJ2000Deg: dms(1, 45, 59, 52.8),
    pmRaMasYr: 75.52,
    pmDecMasYr: -427.11,
    magnitude: 0.08,
    nature: 'Mars / Mercury',
    tier: 'behenian',
  },
  {
    id: 'rigel',
    nameEn: 'Rigel',
    nameZh: '参宿七',
    bayer: 'β Ori',
    constellation: 'Orion',
    raJ2000Hours: hms(5, 14, 32.27),
    decJ2000Deg: dms(-1, 8, 12, 5.9),
    pmRaMasYr: 1.31,
    pmDecMasYr: 0.5,
    magnitude: 0.12,
    nature: 'Jupiter / Saturn',
    tier: 'major',
  },
  {
    id: 'bellatrix',
    nameEn: 'Bellatrix',
    nameZh: '参宿五',
    bayer: 'γ Ori',
    constellation: 'Orion',
    raJ2000Hours: hms(5, 25, 7.86),
    decJ2000Deg: dms(1, 6, 20, 58.9),
    pmRaMasYr: -8.11,
    pmDecMasYr: -12.88,
    magnitude: 1.64,
    nature: 'Mars / Mercury',
    tier: 'major',
  },
  {
    id: 'betelgeuse',
    nameEn: 'Betelgeuse',
    nameZh: '参宿四',
    bayer: 'α Ori',
    constellation: 'Orion',
    raJ2000Hours: hms(5, 55, 10.31),
    decJ2000Deg: dms(1, 7, 24, 25.4),
    pmRaMasYr: 27.54,
    pmDecMasYr: 11.3,
    magnitude: 0.5,
    nature: 'Mars / Mercury',
    tier: 'major',
  },
  {
    id: 'canopus',
    nameEn: 'Canopus',
    nameZh: '老人星',
    bayer: 'α Car',
    constellation: 'Carina',
    raJ2000Hours: hms(6, 23, 57.11),
    decJ2000Deg: dms(-1, 52, 41, 44.4),
    pmRaMasYr: 19.93,
    pmDecMasYr: 23.24,
    magnitude: -0.72,
    nature: 'Saturn / Jupiter',
    tier: 'major',
  },
  {
    id: 'sirius',
    nameEn: 'Sirius',
    nameZh: '天狼星',
    bayer: 'α CMa',
    constellation: 'Canis Major',
    raJ2000Hours: hms(6, 45, 8.92),
    decJ2000Deg: dms(-1, 16, 42, 58.0),
    pmRaMasYr: -546.01,
    pmDecMasYr: -1223.07,
    magnitude: -1.46,
    nature: 'Jupiter / Mars',
    tier: 'behenian',
  },
  {
    id: 'castor',
    nameEn: 'Castor',
    nameZh: '北河二',
    bayer: 'α Gem',
    constellation: 'Gemini',
    raJ2000Hours: hms(7, 34, 35.87),
    decJ2000Deg: dms(1, 31, 53, 17.8),
    pmRaMasYr: -191.45,
    pmDecMasYr: -145.19,
    magnitude: 1.58,
    nature: 'Mercury',
    tier: 'major',
  },
  {
    id: 'procyon',
    nameEn: 'Procyon',
    nameZh: '南河三',
    bayer: 'α CMi',
    constellation: 'Canis Minor',
    raJ2000Hours: hms(7, 39, 18.12),
    decJ2000Deg: dms(1, 5, 13, 30.0),
    pmRaMasYr: -714.59,
    pmDecMasYr: -1036.8,
    magnitude: 0.38,
    nature: 'Mercury / Mars',
    tier: 'behenian',
  },
  {
    id: 'pollux',
    nameEn: 'Pollux',
    nameZh: '北河三',
    bayer: 'β Gem',
    constellation: 'Gemini',
    raJ2000Hours: hms(7, 45, 18.95),
    decJ2000Deg: dms(1, 28, 1, 34.3),
    pmRaMasYr: -626.55,
    pmDecMasYr: -45.8,
    magnitude: 1.14,
    nature: 'Mars',
    tier: 'major',
  },
  {
    id: 'denebola',
    nameEn: 'Denebola',
    nameZh: '五帝座一',
    bayer: 'β Leo',
    constellation: 'Leo',
    raJ2000Hours: hms(11, 49, 3.58),
    decJ2000Deg: dms(1, 14, 34, 19.4),
    pmRaMasYr: -497.68,
    pmDecMasYr: -114.67,
    magnitude: 2.14,
    nature: 'Saturn / Venus',
    tier: 'major',
  },
  {
    id: 'vindemiatrix',
    nameEn: 'Vindemiatrix',
    nameZh: '东次将',
    bayer: 'ε Vir',
    constellation: 'Virgo',
    raJ2000Hours: hms(13, 2, 10.6),
    decJ2000Deg: dms(1, 10, 57, 32.9),
    pmRaMasYr: -273.85,
    pmDecMasYr: 19.81,
    magnitude: 2.83,
    nature: 'Saturn / Mercury',
    tier: 'major',
  },
  {
    id: 'spica',
    nameEn: 'Spica',
    nameZh: '角宿一',
    bayer: 'α Vir',
    constellation: 'Virgo',
    raJ2000Hours: hms(13, 25, 11.58),
    decJ2000Deg: dms(-1, 11, 9, 40.75),
    pmRaMasYr: -42.35,
    pmDecMasYr: -30.67,
    magnitude: 0.98,
    nature: 'Venus / Mars',
    tier: 'behenian',
  },
  {
    id: 'arcturus',
    nameEn: 'Arcturus',
    nameZh: '大角星',
    bayer: 'α Boo',
    constellation: 'Boötes',
    raJ2000Hours: hms(14, 15, 39.67),
    decJ2000Deg: dms(1, 19, 10, 56.7),
    pmRaMasYr: -1093.45,
    pmDecMasYr: -1999.4,
    magnitude: -0.04,
    nature: 'Mars / Jupiter',
    tier: 'behenian',
  },
  {
    id: 'zubenelgenubi',
    nameEn: 'Zubenelgenubi',
    nameZh: '氐宿一',
    bayer: 'α² Lib',
    constellation: 'Libra',
    raJ2000Hours: hms(14, 50, 52.71),
    decJ2000Deg: dms(-1, 16, 2, 30.4),
    pmRaMasYr: -105.68,
    pmDecMasYr: -68.4,
    magnitude: 2.75,
    nature: 'Saturn / Mars',
    tier: 'major',
  },
  {
    id: 'zubeneschamali',
    nameEn: 'Zubeneschamali',
    nameZh: '氐宿四',
    bayer: 'β Lib',
    constellation: 'Libra',
    raJ2000Hours: hms(15, 17, 0.41),
    decJ2000Deg: dms(-1, 9, 22, 58.5),
    pmRaMasYr: -97.57,
    pmDecMasYr: -20.14,
    magnitude: 2.61,
    nature: 'Jupiter / Mercury',
    tier: 'major',
  },
  {
    id: 'alphecca',
    nameEn: 'Alphecca',
    nameZh: '贯索四',
    bayer: 'α CrB',
    constellation: 'Corona Borealis',
    raJ2000Hours: hms(15, 34, 41.27),
    decJ2000Deg: dms(1, 26, 42, 52.9),
    pmRaMasYr: 120.27,
    pmDecMasYr: -89.58,
    magnitude: 2.23,
    nature: 'Venus / Mercury',
    tier: 'behenian',
  },
  {
    id: 'galactic_center',
    nameEn: 'Galactic Center',
    nameZh: '银河系中心',
    bayer: 'Sgr A*',
    constellation: 'Sagittarius',
    raJ2000Hours: hms(17, 45, 40.04),
    decJ2000Deg: dms(-1, 29, 0, 28.1),
    pmRaMasYr: 0,
    pmDecMasYr: 0,
    magnitude: 0.0,
    nature: 'Jupiter / Sun',
    tier: 'major',
  },
  {
    id: 'vega',
    nameEn: 'Vega',
    nameZh: '织女一',
    bayer: 'α Lyr',
    constellation: 'Lyra',
    raJ2000Hours: hms(18, 36, 56.34),
    decJ2000Deg: dms(1, 38, 47, 1.3),
    pmRaMasYr: 200.94,
    pmDecMasYr: 286.23,
    magnitude: 0.03,
    nature: 'Venus / Mercury',
    tier: 'behenian',
  },
  {
    id: 'altair',
    nameEn: 'Altair',
    nameZh: '河鼓二（牛郎星）',
    bayer: 'α Aql',
    constellation: 'Aquila',
    raJ2000Hours: hms(19, 50, 47.0),
    decJ2000Deg: dms(1, 8, 52, 6.0),
    pmRaMasYr: 536.23,
    pmDecMasYr: 385.29,
    magnitude: 0.77,
    nature: 'Mars / Jupiter',
    tier: 'major',
  },
  {
    id: 'deneb_adige',
    nameEn: 'Deneb',
    nameZh: '天津四',
    bayer: 'α Cyg',
    constellation: 'Cygnus',
    raJ2000Hours: hms(20, 41, 25.92),
    decJ2000Deg: dms(1, 45, 16, 49.2),
    pmRaMasYr: 2.01,
    pmDecMasYr: 1.85,
    magnitude: 1.25,
    nature: 'Venus / Mercury',
    tier: 'major',
  },
  {
    id: 'scheat',
    nameEn: 'Scheat',
    nameZh: '室宿二',
    bayer: 'β Peg',
    constellation: 'Pegasus',
    raJ2000Hours: hms(23, 3, 46.46),
    decJ2000Deg: dms(1, 28, 4, 58.0),
    pmRaMasYr: 187.65,
    pmDecMasYr: 136.93,
    magnitude: 2.42,
    nature: 'Mars / Mercury',
    tier: 'major',
  },
  {
    id: 'achernar',
    nameEn: 'Achernar',
    nameZh: '水委一',
    bayer: 'α Eri',
    constellation: 'Eridanus',
    raJ2000Hours: hms(1, 37, 42.85),
    decJ2000Deg: dms(-1, 57, 14, 12.3),
    pmRaMasYr: 87.0,
    pmDecMasYr: -38.24,
    magnitude: 0.46,
    nature: 'Jupiter',
    tier: 'major',
  },
];

/**
 * Compute precessed, proper-motion-adjusted positions of all 28 major fixed stars
 * in both Tropical True-of-Date and the active ChartSettings Zodiac/Epoch.
 */
export function computeFixedStars(
  utcDate: Date,
  settings: ChartSettings,
  ayanamsaDeg: number,
  northNodeLon: number
): FixedStarPosition[] {
  const time = Astronomy.MakeTime(utcDate);
  const yearsFromJ2000 = time.tt / 365.25;
  const rotEqjToEct = Astronomy.Rotation_EQJ_ECT(time);
  const rotEqjToEclJ2000 = Astronomy.Rotation_EQJ_ECL();
  const rotEqjToEqd = Astronomy.Rotation_EQJ_EQD(time);
  const tilt = Astronomy.e_tilt(time);

  return FIXED_STARS_CATALOG.map((star) => {
    // Apply proper motion in J2000 equatorial coordinates
    const cosDec0 = Math.max(0.01, cosD(star.decJ2000Deg));
    const dRaDeg = ((star.pmRaMasYr / 3600000.0) * yearsFromJ2000) / cosDec0;
    const dDecDeg = (star.pmDecMasYr / 3600000.0) * yearsFromJ2000;

    const ra0Deg = norm360(star.raJ2000Hours * 15.0 + dRaDeg);
    const dec0Deg = Math.max(-89.999, Math.min(89.999, star.decJ2000Deg + dDecDeg));

    const vecEqj = new Astronomy.Vector(
      cosD(dec0Deg) * cosD(ra0Deg),
      cosD(dec0Deg) * sinD(ra0Deg),
      sinD(dec0Deg),
      time
    );

    // True Ecliptic of Date (baseline tropical)
    const vEct = Astronomy.RotateVector(rotEqjToEct, vecEqj);
    const sphEct = Astronomy.SphereFromVector(vEct);
    const tropicalLon = norm360(sphEct.lon);

    // Active Epoch Ecliptic
    let epochLon = tropicalLon;
    let epochLat = sphEct.lat;
    if (settings.eclipticEpoch === 'j2000') {
      const sphJ2000 = Astronomy.SphereFromVector(Astronomy.RotateVector(rotEqjToEclJ2000, vecEqj));
      epochLon = norm360(sphJ2000.lon);
      epochLat = sphJ2000.lat;
    } else if (settings.eclipticEpoch === 'meanOfDate') {
      epochLon = norm360(tropicalLon - tilt.dpsi / 3600.0);
    }

    const activeLon = transformLongitudeToZodiac(
      epochLon,
      settings.zodiacSystem,
      ayanamsaDeg,
      northNodeLon
    );

    // True Equatorial of Date for Declination Parallel checks
    const vEqd = Astronomy.RotateVector(rotEqjToEqd, vecEqj);
    const eqd = Astronomy.EquatorFromVector(vEqd);

    return {
      id: star.id,
      nameEn: star.nameEn,
      nameZh: star.nameZh,
      bayer: star.bayer,
      constellation: star.constellation,
      magnitude: star.magnitude,
      nature: star.nature,
      tier: star.tier,
      tropicalLon,
      lon: activeLon,
      lat: epochLat,
      raHours: eqd.ra,
      decDeg: eqd.dec,
      signIndex: getSignIndex(activeLon),
      signDeg: getSignDegree(activeLon),
    };
  }).sort((a, b) => a.lon - b.lon);
}

/** True 3D spherical angular distance between two points (lon1, lat1) and (lon2, lat2) in degrees */
function sphericalDistanceDeg(lon1: number, lat1: number, lon2: number, lat2: number): number {
  const cosDVal =
    sinD(lat1) * sinD(lat2) + cosD(lat1) * cosD(lat2) * cosD(lon1 - lon2);
  return acosD(cosDVal);
}

/**
 * Find all conjunctions between active bodies (+ ASC/MC/DSC/IC) and Major Fixed Stars
 * within `orbDeg` (default 1.5° = 1°30').
 */
export function findFixedStarConjunctions(
  bodies: BodyPosition[],
  stars: FixedStarPosition[],
  orbDeg: number,
  obliquityDeg: number,
  angles?: Array<{ id: BodyId; lon: number; tropicalLon?: number }>
): FixedStarConjunction[] {
  interface CheckTarget {
    id: BodyId;
    lon: number;
    lat: number;
    decDeg: number;
  }

  const targets: CheckTarget[] = bodies.map((b) => ({
    id: b.id,
    lon: b.ecliptic.lon,
    lat: b.ecliptic.lat,
    decDeg: b.equatorial.decDeg,
  }));

  if (angles) {
    for (const a of angles) {
      const eq = eclipticToEquatorial(a.tropicalLon ?? a.lon, 0, obliquityDeg);
      targets.push({ id: a.id, lon: a.lon, lat: 0, decDeg: eq.decDeg });
    }
  }

  const matches: FixedStarConjunction[] = [];
  for (const target of targets) {
    for (const star of stars) {
      const orbLon = angularSeparation(target.lon, star.lon);
      if (orbLon <= orbDeg) {
        const trueSep = sphericalDistanceDeg(target.lon, target.lat, star.lon, star.lat);
        const isDeclinationParallel = Math.abs(target.decDeg - star.decDeg) <= 1.5;
        matches.push({
          id: `${target.id}-${star.id}`,
          bodyId: target.id,
          star,
          orbLon,
          trueSeparationDeg: trueSep,
          isDeclinationParallel,
        });
      }
    }
  }

  return matches.sort((a, b) => a.orbLon - b.orbLon);
}
