import {
  AyanamsaId,
  ElementType,
  MajorPlanet,
  ModalityType,
  TraditionalPlanet,
  ZodiacSystem,
} from './types';
import { julianCenturies, norm360, nutationArcsec } from './math';

export interface SignMetadata {
  index: number; // 0..11
  key: string;
  abbr: string;
  nameEn: string;
  nameZh: string;
  symbol: string;
  element: ElementType;
  modality: ModalityType;
  polarity: 'masculine' | 'feminine';
  traditionalRuler: TraditionalPlanet;
  modernRuler: MajorPlanet;
  exaltation: TraditionalPlanet | null;
  exaltationDeg: number | null;
  detriment: TraditionalPlanet;
  fall: TraditionalPlanet | null;
}

export const ZODIAC_SIGNS: readonly SignMetadata[] = [
  {
    index: 0,
    key: 'aries',
    abbr: 'Ari',
    nameEn: 'Aries',
    nameZh: '白羊座',
    symbol: '♈',
    element: 'fire',
    modality: 'cardinal',
    polarity: 'masculine',
    traditionalRuler: 'Mars',
    modernRuler: 'Mars',
    exaltation: 'Sun',
    exaltationDeg: 19,
    detriment: 'Venus',
    fall: 'Saturn',
  },
  {
    index: 1,
    key: 'taurus',
    abbr: 'Tau',
    nameEn: 'Taurus',
    nameZh: '金牛座',
    symbol: '♉',
    element: 'earth',
    modality: 'fixed',
    polarity: 'feminine',
    traditionalRuler: 'Venus',
    modernRuler: 'Venus',
    exaltation: 'Moon',
    exaltationDeg: 3,
    detriment: 'Mars',
    fall: null,
  },
  {
    index: 2,
    key: 'gemini',
    abbr: 'Gem',
    nameEn: 'Gemini',
    nameZh: '双子座',
    symbol: '♊',
    element: 'air',
    modality: 'mutable',
    polarity: 'masculine',
    traditionalRuler: 'Mercury',
    modernRuler: 'Mercury',
    exaltation: null,
    exaltationDeg: null,
    detriment: 'Jupiter',
    fall: null,
  },
  {
    index: 3,
    key: 'cancer',
    abbr: 'Can',
    nameEn: 'Cancer',
    nameZh: '巨蟹座',
    symbol: '♋',
    element: 'water',
    modality: 'cardinal',
    polarity: 'feminine',
    traditionalRuler: 'Moon',
    modernRuler: 'Moon',
    exaltation: 'Jupiter',
    exaltationDeg: 15,
    detriment: 'Saturn',
    fall: 'Mars',
  },
  {
    index: 4,
    key: 'leo',
    abbr: 'Leo',
    nameEn: 'Leo',
    nameZh: '狮子座',
    symbol: '♌',
    element: 'fire',
    modality: 'fixed',
    polarity: 'masculine',
    traditionalRuler: 'Sun',
    modernRuler: 'Sun',
    exaltation: null,
    exaltationDeg: null,
    detriment: 'Saturn',
    fall: null,
  },
  {
    index: 5,
    key: 'virgo',
    abbr: 'Vir',
    nameEn: 'Virgo',
    nameZh: '处女座',
    symbol: '♍',
    element: 'earth',
    modality: 'mutable',
    polarity: 'feminine',
    traditionalRuler: 'Mercury',
    modernRuler: 'Mercury',
    exaltation: 'Mercury',
    exaltationDeg: 15,
    detriment: 'Jupiter',
    fall: 'Venus',
  },
  {
    index: 6,
    key: 'libra',
    abbr: 'Lib',
    nameEn: 'Libra',
    nameZh: '天秤座',
    symbol: '♎',
    element: 'air',
    modality: 'cardinal',
    polarity: 'masculine',
    traditionalRuler: 'Venus',
    modernRuler: 'Venus',
    exaltation: 'Saturn',
    exaltationDeg: 21,
    detriment: 'Mars',
    fall: 'Sun',
  },
  {
    index: 7,
    key: 'scorpio',
    abbr: 'Sco',
    nameEn: 'Scorpio',
    nameZh: '天蝎座',
    symbol: '♏',
    element: 'water',
    modality: 'fixed',
    polarity: 'feminine',
    traditionalRuler: 'Mars',
    modernRuler: 'Pluto',
    exaltation: null,
    exaltationDeg: null,
    detriment: 'Venus',
    fall: 'Moon',
  },
  {
    index: 8,
    key: 'sagittarius',
    abbr: 'Sag',
    nameEn: 'Sagittarius',
    nameZh: '射手座',
    symbol: '♐',
    element: 'fire',
    modality: 'mutable',
    polarity: 'masculine',
    traditionalRuler: 'Jupiter',
    modernRuler: 'Jupiter',
    exaltation: null,
    exaltationDeg: null,
    detriment: 'Mercury',
    fall: null,
  },
  {
    index: 9,
    key: 'capricorn',
    abbr: 'Cap',
    nameEn: 'Capricorn',
    nameZh: '摩羯座',
    symbol: '♑',
    element: 'earth',
    modality: 'cardinal',
    polarity: 'feminine',
    traditionalRuler: 'Saturn',
    modernRuler: 'Saturn',
    exaltation: 'Mars',
    exaltationDeg: 28,
    detriment: 'Moon',
    fall: 'Jupiter',
  },
  {
    index: 10,
    key: 'aquarius',
    abbr: 'Aqu',
    nameEn: 'Aquarius',
    nameZh: '水瓶座',
    symbol: '♒',
    element: 'air',
    modality: 'fixed',
    polarity: 'masculine',
    traditionalRuler: 'Saturn',
    modernRuler: 'Uranus',
    exaltation: null,
    exaltationDeg: null,
    detriment: 'Sun',
    fall: null,
  },
  {
    index: 11,
    key: 'pisces',
    abbr: 'Pis',
    nameEn: 'Pisces',
    nameZh: '双鱼座',
    symbol: '♓',
    element: 'water',
    modality: 'mutable',
    polarity: 'feminine',
    traditionalRuler: 'Jupiter',
    modernRuler: 'Neptune',
    exaltation: 'Venus',
    exaltationDeg: 27,
    detriment: 'Mercury',
    fall: 'Mercury',
  },
] as const;

export function getSignIndex(lonDeg: number): number {
  return Math.floor(norm360(lonDeg) / 30) % 12;
}

export function getSignDegree(lonDeg: number): number {
  return norm360(lonDeg) % 30;
}

export function getSignMeta(lonDeg: number): SignMetadata {
  return ZODIAC_SIGNS[getSignIndex(lonDeg)];
}

/**
 * Accumulated general precession in ecliptic longitude from J2000.0 (IAU 2006 / Capitaine),
 * in degrees.
 */
export function accumulatedPrecessionLonDeg(jde: number): number {
  const T = julianCenturies(jde);
  const arcsec = 5028.796195 * T + 1.1054348 * T * T + 0.00007964 * T * T * T;
  return arcsec / 3600.0;
}

/**
 * Compute Ayanamsa (Tropical longitude - Sidereal longitude) in degrees for the given JDE.
 * Values at J2000.0 align with Swiss Ephemeris standard benchmarks.
 */
export function computeAyanamsaDeg(
  ayanamsa: AyanamsaId,
  jde: number,
  customAyanamsaDeg = 24.0,
  includeNutation = true
): number {
  if (ayanamsa === 'custom') {
    return customAyanamsaDeg;
  }

  const T = julianCenturies(jde);
  const precDeg = accumulatedPrecessionLonDeg(jde);
  const nutDeg = includeNutation ? nutationArcsec(jde).deltaPsi / 3600.0 : 0;

  switch (ayanamsa) {
    case 'lahiri': {
      // Swiss Ephemeris SE_SIDM_LAHIRI at J2000.0: 23°51'25.5324"
      return 23.85709233 + precDeg + nutDeg;
    }
    case 'fagan_bradley': {
      // Western sidereal standard at J2000.0: 24°44'11.7"
      return 24.73658333 + precDeg + nutDeg;
    }
    case 'true_spica': {
      // Spica (alpha Vir) J2000 ecliptic lon ~203°50'32.3", proper motion in ecliptic lon -4.2"/century
      const spicaPmDeg = (-4.2 * T) / 3600.0;
      return 203.84231 - 180.0 + precDeg + spicaPmDeg + nutDeg;
    }
    case 'aldebaran_15tau': {
      // Aldebaran (alpha Tau) J2000 ecliptic lon ~69°47'22.8", proper motion +6.3"/century -> fixed at 15° Taurus (45°)
      const aldPmDeg = (6.3 * T) / 3600.0;
      return 69.78967 - 45.0 + precDeg + aldPmDeg + nutDeg;
    }
    case 'raman': {
      // B.V. Raman at J2000.0: 22°24'39.0"
      return 22.41083333 + precDeg + nutDeg;
    }
    case 'krishnamurti': {
      // KP Ayanamsa at J2000.0: 23°45'36.0"
      return 23.76 + precDeg + nutDeg;
    }
  }
}

/**
 * Transform a Tropical longitude into the active ZodiacSystem (Tropical / Sidereal / Draconic).
 */
export function transformLongitudeToZodiac(
  tropicalLonDeg: number,
  zodiacSystem: ZodiacSystem,
  ayanamsaDeg: number,
  northNodeLonDeg: number
): number {
  switch (zodiacSystem) {
    case 'tropical':
      return norm360(tropicalLonDeg);
    case 'sidereal':
      return norm360(tropicalLonDeg - ayanamsaDeg);
    case 'draconic':
      return norm360(tropicalLonDeg - northNodeLonDeg);
  }
}
