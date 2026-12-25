import * as Astronomy from 'astronomy-engine';
import {
  ArabicLot,
  AspectRecord,
  BodyPosition,
  DignityKind,
  DignityReport,
  EclipticEpoch,
  ElementType,
  HouseCusp,
  MutualReceptionPair,
  PlanetDignity,
  PrenatalNewMoonInfo,
  SolarCondition,
  TraditionalPlanet,
  ZodiacSystem,
} from './types';
import { angularSeparation, MS_PER_DAY, norm360, shortestAngleDiff } from './math';
import { getSignDegree, getSignIndex, transformLongitudeToZodiac, ZODIAC_SIGNS } from './zodiac';
import { findHouseForLongitude } from './houses';
import { CHALDEAN_ORDER } from './calendars';

export const TRADITIONAL_PLANETS: readonly TraditionalPlanet[] = [
  'Sun',
  'Moon',
  'Mercury',
  'Venus',
  'Mars',
  'Jupiter',
  'Saturn',
];

/** Dorothean Triplicity Rulers: [Day Ruler, Night Ruler, Participating Ruler] */
export const DOROTHEAN_TRIPLICITY: Record<ElementType, [TraditionalPlanet, TraditionalPlanet, TraditionalPlanet]> = {
  fire: ['Sun', 'Jupiter', 'Saturn'],
  earth: ['Venus', 'Moon', 'Mars'],
  air: ['Saturn', 'Mercury', 'Jupiter'],
  water: ['Venus', 'Mars', 'Moon'],
};

/** Egyptian Terms (Bounds): [planet, upperDegreeBound (exclusive)] per sign 0..11 */
export const EGYPTIAN_TERMS: readonly Array<readonly [TraditionalPlanet, number]>[] = [
  // Aries
  [['Jupiter', 6], ['Venus', 12], ['Mercury', 20], ['Mars', 25], ['Saturn', 30]],
  // Taurus
  [['Venus', 8], ['Mercury', 14], ['Jupiter', 22], ['Saturn', 27], ['Mars', 30]],
  // Gemini
  [['Mercury', 6], ['Jupiter', 12], ['Venus', 17], ['Mars', 24], ['Saturn', 30]],
  // Cancer
  [['Mars', 7], ['Venus', 13], ['Mercury', 19], ['Jupiter', 26], ['Saturn', 30]],
  // Leo
  [['Jupiter', 6], ['Venus', 11], ['Saturn', 18], ['Mercury', 24], ['Mars', 30]],
  // Virgo
  [['Mercury', 7], ['Venus', 17], ['Jupiter', 21], ['Mars', 28], ['Saturn', 30]],
  // Libra
  [['Saturn', 6], ['Mercury', 14], ['Jupiter', 21], ['Venus', 28], ['Mars', 30]],
  // Scorpio
  [['Mars', 7], ['Venus', 11], ['Mercury', 19], ['Jupiter', 24], ['Saturn', 30]],
  // Sagittarius
  [['Jupiter', 12], ['Venus', 17], ['Mercury', 21], ['Saturn', 26], ['Mars', 30]],
  // Capricorn
  [['Mercury', 7], ['Jupiter', 14], ['Venus', 22], ['Saturn', 26], ['Mars', 30]],
  // Aquarius
  [['Mercury', 7], ['Venus', 13], ['Jupiter', 20], ['Mars', 25], ['Saturn', 30]],
  // Pisces
  [['Venus', 12], ['Jupiter', 16], ['Mercury', 19], ['Mars', 28], ['Saturn', 30]],
];

export interface TermBand {
  ruler: TraditionalPlanet;
  startDeg: number;
  endDeg: number;
}

export interface FaceBand {
  ruler: TraditionalPlanet;
  decanIndex: 1 | 2 | 3;
  startDeg: number;
  endDeg: number;
}

/** Return all 5 Egyptian Term (Bound) intervals for a given sign (0..11) */
export function getSignTerms(signIndex: number): TermBand[] {
  const terms = EGYPTIAN_TERMS[((signIndex % 12) + 12) % 12];
  let prev = 0;
  return terms.map(([ruler, upper]) => {
    const band: TermBand = { ruler, startDeg: prev, endDeg: upper };
    prev = upper;
    return band;
  });
}

/** Return the exact Egyptian Term band containing signDeg (0..30) */
export function getTermBand(signIndex: number, signDeg: number): TermBand {
  const bands = getSignTerms(signIndex);
  for (const band of bands) {
    if (signDeg < band.endDeg) return band;
  }
  return bands[bands.length - 1];
}

/** Return all 3 Chaldean Face (Decan) intervals (0-10°, 10-20°, 20-30°) for a given sign (0..11) */
export function getSignFaces(signIndex: number): FaceBand[] {
  const idx = ((signIndex % 12) + 12) % 12;
  return ([0, 1, 2] as const).map((d) => ({
    ruler: CHALDEAN_ORDER[(2 + idx * 3 + d) % 7],
    decanIndex: (d + 1) as 1 | 2 | 3,
    startDeg: d * 10,
    endDeg: (d + 1) * 10,
  }));
}

/** Return the exact Chaldean Face (Decan) band containing signDeg (0..30) */
export function getFaceBand(signIndex: number, signDeg: number): FaceBand {
  const decanIdx = Math.min(2, Math.max(0, Math.floor(signDeg / 10)));
  return getSignFaces(signIndex)[decanIdx];
}

/** Chaldean Faces (Decans): Aries 0-10° starts with Mars (index 2 in Chaldean order) */
export function getFaceRuler(signIndex: number, signDeg: number): TraditionalPlanet {
  return getFaceBand(signIndex, signDeg).ruler;
}

export function getTermRuler(signIndex: number, signDeg: number): TraditionalPlanet {
  return getTermBand(signIndex, signDeg).ruler;
}

function getSolarCondition(planet: TraditionalPlanet, sunLon: number, planetLon: number): {
  condition: SolarCondition;
  elongation: number;
} {
  if (planet === 'Sun') {
    return { condition: 'sun', elongation: 0 };
  }
  const elong = angularSeparation(sunLon, planetLon);
  if (elong <= 17 / 60) {
    // <= 0°17' Cazimi (in the heart of the Sun)
    return { condition: 'cazimi', elongation: elong };
  }
  if (elong <= 8.5) {
    return { condition: 'combust', elongation: elong };
  }
  if (elong <= 17.0) {
    return { condition: 'under_beams', elongation: elong };
  }
  return { condition: 'free', elongation: elong };
}

/**
 * Determine whether an ecliptic longitude lies above the geometric horizon (Houses 7..12).
 * In counter-clockwise zodiac order: ASC -> IC -> DSC is [0, 180) below horizon;
 * DSC -> MC -> ASC is [180, 360) above horizon.
 */
export function isLongitudeAboveHorizon(lon: number, ascLon: number): boolean {
  const rel = norm360(lon - ascLon);
  return rel >= 180 && rel < 360;
}

/**
 * Determine all classical receiving dignities held by each host planet at a given degree.
 * Merges multiple dignities held by the same host (e.g., Mercury holds both Domicile + Exaltation in Virgo).
 * Includes minor-dignity reception ('triplicity_term') when a host holds >= 2 of {Triplicity, Term, Face}.
 */
function getReceivingHostsAt(
  lon: number,
  isDayChart: boolean
): Map<TraditionalPlanet, DignityKind[]> {
  const signIndex = getSignIndex(lon);
  const signDeg = getSignDegree(lon);
  const signMeta = ZODIAC_SIGNS[signIndex];
  const triplicityRulers = DOROTHEAN_TRIPLICITY[signMeta.element];
  const activeTrip = isDayChart ? triplicityRulers[0] : triplicityRulers[1];
  const termRuler = getTermRuler(signIndex, signDeg);
  const faceRuler = getFaceRuler(signIndex, signDeg);

  const map = new Map<TraditionalPlanet, DignityKind[]>();
  const add = (host: TraditionalPlanet, kind: DignityKind) => {
    const arr = map.get(host) ?? [];
    if (!arr.includes(kind)) arr.push(kind);
    map.set(host, arr);
  };

  add(signMeta.traditionalRuler, 'domicile');
  if (signMeta.exaltation) {
    add(signMeta.exaltation, 'exaltation');
  }

  // Classical double minor dignity reception (any 2+ of active-sect Triplicity, Term, Face)
  for (const p of TRADITIONAL_PLANETS) {
    if (map.has(p)) continue;
    const minors: DignityKind[] = [];
    if (activeTrip === p) minors.push('triplicity');
    if (termRuler === p) minors.push('term');
    if (faceRuler === p) minors.push('face');
    if (minors.length >= 2) {
      for (const m of minors) add(p, m);
    }
  }

  return map;
}

/**
 * Find the Prenatal Syzygy (most recent New Moon or Full Moon immediately prior to utcDate)
 * and return its ecliptic longitude in the active zodiac.
 */
function computePrenatalSyzygy(
  utcDate: Date,
  zodiacSystem: ZodiacSystem,
  ayanamsaDeg: number,
  northNodeLon: number,
  eclipticEpoch: EclipticEpoch
): { lon: number; type: 'new' | 'full' } {
  try {
    const searchStart = new Date(utcDate.getTime() - 16 * MS_PER_DAY);
    const nm = Astronomy.SearchMoonPhase(0, searchStart, 20);
    const fm = Astronomy.SearchMoonPhase(180, searchStart, 20);

    const tNow = utcDate.getTime();
    let bestTime: Astronomy.AstroTime | null = null;
    let bestType: 'new' | 'full' = 'new';

    if (nm && nm.date.getTime() <= tNow) {
      bestTime = nm;
      bestType = 'new';
    }
    if (fm && fm.date.getTime() <= tNow) {
      if (!bestTime || fm.date.getTime() > bestTime.date.getTime()) {
        bestTime = fm;
        bestType = 'full';
      }
    }

    // If neither found (edge), search 32 days back
    if (!bestTime) {
      const nm2 = Astronomy.SearchMoonPhase(0, new Date(tNow - 32 * MS_PER_DAY), 35);
      if (nm2 && nm2.date.getTime() <= tNow) {
        bestTime = nm2;
        bestType = 'new';
      }
    }

    if (bestTime) {
      // For New Moon use Sun/Moon conjunction degree; for Full Moon use the Moon's degree (or Sun's if day; standard SAN uses the degree of the lunation light)
      const body = bestType === 'new' ? Astronomy.Body.Sun : Astronomy.Body.Moon;
      const vec = Astronomy.GeoVector(body, bestTime, true);
      const rot =
        eclipticEpoch === 'j2000'
          ? Astronomy.Rotation_EQJ_ECL()
          : Astronomy.Rotation_EQJ_ECT(bestTime);
      let lon = norm360(Astronomy.SphereFromVector(Astronomy.RotateVector(rot, vec)).lon);
      if (eclipticEpoch === 'meanOfDate') {
        lon = norm360(lon - Astronomy.e_tilt(bestTime).dpsi / 3600.0);
      }
      return {
        lon: transformLongitudeToZodiac(lon, zodiacSystem, ayanamsaDeg, northNodeLon),
        type: bestType,
      };
    }
  } catch {
    // Fallback below
  }
  return { lon: 0, type: 'new' };
}

/** Return the 5-fold essential dignity rulers (Domicile, Exaltation, Dorothean Triplicity, Egyptian Term, Chaldean Face) for any ecliptic longitude */
export function getDegreeEssentialRulers(lon: number): PrenatalNewMoonInfo['rulers'] {
  const signIndex = getSignIndex(lon);
  const signDeg = getSignDegree(lon);
  const signMeta = ZODIAC_SIGNS[signIndex];
  const termBand = getTermBand(signIndex, signDeg);
  const faceBand = getFaceBand(signIndex, signDeg);
  return {
    domicile: signMeta.traditionalRuler,
    exaltation: signMeta.exaltation,
    triplicity: DOROTHEAN_TRIPLICITY[signMeta.element],
    term: termBand.ruler,
    termRange: [termBand.startDeg, termBand.endDeg],
    face: faceBand.ruler,
    faceRange: [faceBand.startDeg, faceBand.endDeg],
  };
}

/**
 * Find the most recent New Moon strictly prior to `utcDate` (出生前最后一次新月)
 * and compute its exact active-zodiac longitude, house, and 5-fold essential dignity rulers.
 */
function computePrenatalNewMoon(
  utcDate: Date,
  cusps: HouseCusp[],
  zodiacSystem: ZodiacSystem,
  ayanamsaDeg: number,
  northNodeLon: number,
  eclipticEpoch: EclipticEpoch
): PrenatalNewMoonInfo | null {
  try {
    const tNow = utcDate.getTime();
    // Synodic month is ~29.53 days; search from 33 days prior with 36-day span
    const searchStart = new Date(tNow - 33 * MS_PER_DAY);
    let nm = Astronomy.SearchMoonPhase(0, searchStart, 36);
    // If there was another New Moon still before tNow (e.g. searchStart was 33d ago and NM happened at -31d and -1.5d), advance!
    if (nm && nm.date.getTime() <= tNow) {
      const nextTry = Astronomy.SearchMoonPhase(0, new Date(nm.date.getTime() + 10 * MS_PER_DAY), 32);
      if (nextTry && nextTry.date.getTime() <= tNow) {
        nm = nextTry;
      }
    }
    if (!nm || nm.date.getTime() > tNow) {
      return null;
    }

    const vec = Astronomy.GeoVector(Astronomy.Body.Sun, nm, true);
    const rot =
      eclipticEpoch === 'j2000'
        ? Astronomy.Rotation_EQJ_ECL()
        : Astronomy.Rotation_EQJ_ECT(nm);
    let lon = norm360(Astronomy.SphereFromVector(Astronomy.RotateVector(rot, vec)).lon);
    if (eclipticEpoch === 'meanOfDate') {
      lon = norm360(lon - Astronomy.e_tilt(nm).dpsi / 3600.0);
    }
    const activeLon = transformLongitudeToZodiac(lon, zodiacSystem, ayanamsaDeg, northNodeLon);
    return {
      utcDate: nm.date,
      lon: activeLon,
      signIndex: getSignIndex(activeLon),
      signDeg: getSignDegree(activeLon),
      house: findHouseForLongitude(activeLon, cusps),
      daysBeforeChart: (tNow - nm.date.getTime()) / MS_PER_DAY,
      rulers: getDegreeEssentialRulers(activeLon),
    };
  } catch {
    return null;
  }
}

/** Add essential dignity scores of all 7 planets at a given degree (for Ibn Ezra Almuten Figuris) */
function scoreEssentialPoint(
  lon: number,
  isDayChart: boolean,
  scores: Record<TraditionalPlanet, number>
): void {
  const signIndex = getSignIndex(lon);
  const signDeg = getSignDegree(lon);
  const signMeta = ZODIAC_SIGNS[signIndex];
  const trip = DOROTHEAN_TRIPLICITY[signMeta.element];
  const activeTrip = isDayChart ? trip[0] : trip[1];
  const termRuler = getTermRuler(signIndex, signDeg);
  const faceRuler = getFaceRuler(signIndex, signDeg);

  scores[signMeta.traditionalRuler] += 5;
  if (signMeta.exaltation) scores[signMeta.exaltation] += 4;
  scores[activeTrip] += 3;
  scores[termRuler] += 2;
  scores[faceRuler] += 1;
}

/**
 * Compute full Traditional / Classical Dignity, Solar Condition, Sect, Hayz,
 * Aspect-Aware Receptions & Mutual Receptions, Arabic Lots, and Ibn Ezra Almuten Figuris.
 */
export function computeDignityReport(
  bodies: BodyPosition[],
  cusps: HouseCusp[],
  ascLon: number,
  planetaryDayRuler: TraditionalPlanet,
  planetaryHourRuler: TraditionalPlanet,
  sectFormulaForLots: boolean,
  aspects: AspectRecord[] = [],
  utcDate: Date = new Date(),
  zodiacSystem: ZodiacSystem = 'tropical',
  ayanamsaDeg = 0,
  northNodeLon = 0,
  eclipticEpoch: EclipticEpoch = 'trueOfDate'
): DignityReport {
  const byId = new Map<TraditionalPlanet, BodyPosition>();
  for (const b of bodies) {
    if ((TRADITIONAL_PLANETS as readonly string[]).includes(b.id)) {
      byId.set(b.id as TraditionalPlanet, b);
    }
  }

  const sunBody = byId.get('Sun');
  const sunLon = sunBody ? sunBody.ecliptic.lon : 0;

  // Strictly anchor Sect to geometric ASC-DSC horizon axis (Houses 7..12 = Day, Houses 1..6 = Night)
  // so atmospheric refraction near sunrise/sunset never contradicts wheel placement or Hayz.
  const isDayChart = sunBody ? isLongitudeAboveHorizon(sunLon, ascLon) : true;

  const diurnalTeam = new Set<TraditionalPlanet>(['Sun', 'Jupiter', 'Saturn']);
  const nocturnalTeam = new Set<TraditionalPlanet>(['Moon', 'Venus', 'Mars']);

  const planetReports: PlanetDignity[] = [];

  for (const planet of TRADITIONAL_PLANETS) {
    const body = byId.get(planet);
    if (!body) continue;

    const lon = body.ecliptic.lon;
    const signIndex = getSignIndex(lon);
    const signDeg = getSignDegree(lon);
    const signMeta = ZODIAC_SIGNS[signIndex];

    const domicileRuler = signMeta.traditionalRuler;
    const exaltationRuler = signMeta.exaltation;
    const triplicityRulers = DOROTHEAN_TRIPLICITY[signMeta.element];
    const termBand = getTermBand(signIndex, signDeg);
    const faceBand = getFaceBand(signIndex, signDeg);
    const termRuler = termBand.ruler;
    const faceRuler = faceBand.ruler;

    const domicile = domicileRuler === planet;
    const exaltation = exaltationRuler === planet;
    // Active Sect Triplicity ruler gets +3 (matches classical Lilly/Al-Biruni & 5-Rulers display!)
    const activeTrip = isDayChart ? triplicityRulers[0] : triplicityRulers[1];
    const triplicity = activeTrip === planet;
    const triplicityParticipating = triplicityRulers[2] === planet;
    const term = termRuler === planet;
    const face = faceRuler === planet;
    const detriment = signMeta.detriment === planet;
    const fall = signMeta.fall === planet;
    const peregrine = !domicile && !exaltation && !triplicity && !term && !face;

    let essentialScore = 0;
    if (domicile) essentialScore += 5;
    if (exaltation) essentialScore += 4;
    if (triplicity) essentialScore += 3;
    if (term) essentialScore += 2;
    if (face) essentialScore += 1;
    if (detriment) essentialScore -= 5;
    if (fall) essentialScore -= 4;

    const { condition: solarCondition, elongation: elongationFromSun } = getSolarCondition(
      planet,
      sunLon,
      lon
    );

    // Orientality: planet rises before Sun (Sun is ahead of planet by 0..180° in zodiacal order)
    let orientality: PlanetDignity['orientality'] = 'none';
    if (planet !== 'Sun') {
      const diff = shortestAngleDiff(lon, sunLon);
      orientality = diff > 0 ? 'oriental' : 'occidental';
    }

    // Sect status (Mercury aligns with Sun when Oriental, Moon when Occidental)
    let sectStatus: PlanetDignity['sectStatus'] = 'neutral';
    let isDiurnalPlanet = diurnalTeam.has(planet);
    if (planet === 'Mercury') {
      isDiurnalPlanet = orientality === 'oriental';
    }
    if (isDiurnalPlanet) {
      sectStatus = isDayChart ? 'in_sect' : 'contrary';
    } else if (nocturnalTeam.has(planet) || planet === 'Mercury') {
      sectStatus = !isDayChart ? 'in_sect' : 'contrary';
    }

    // Classical Hayz (Abu Ma'shar / Al-Biruni / Bonatti):
    // - Diurnal planet in Day chart, ABOVE horizon, in Masculine sign
    // - Nocturnal planet in Night chart, ABOVE horizon (nocturnal hemisphere!), in Feminine sign
    const above = isLongitudeAboveHorizon(lon, ascLon);
    const hayz =
      (isDiurnalPlanet && isDayChart && above && signMeta.polarity === 'masculine') ||
      (!isDiurnalPlanet && !isDayChart && above && signMeta.polarity === 'feminine');

    planetReports.push({
      planet,
      lon,
      signIndex,
      signDeg,
      domicile,
      exaltation,
      triplicity,
      triplicityParticipating,
      term,
      face,
      detriment,
      fall,
      peregrine,
      essentialScore,
      rulers: {
        domicile: domicileRuler,
        exaltation: exaltationRuler,
        triplicity: triplicityRulers,
        term: termRuler,
        termRange: [termBand.startDeg, termBand.endDeg],
        face: faceRuler,
        faceRange: [faceBand.startDeg, faceBand.endDeg],
        faceDecan: faceBand.decanIndex,
      },
      solarCondition,
      elongationFromSun,
      orientality,
      sectStatus,
      hayz,
      isPlanetaryDayRuler: planet === planetaryDayRuler,
      isPlanetaryHourRuler: planet === planetaryHourRuler,
      receptions: [],
    });
  }

  // Index major Ptolemaic longitude aspects between traditional planets
  const majorAspectMap = new Map<string, AspectRecord>();
  for (const asp of aspects) {
    if (asp.dimension !== 'longitude' || !asp.major) continue;
    majorAspectMap.set(`${asp.bodyA}|${asp.bodyB}`, asp);
    majorAspectMap.set(`${asp.bodyB}|${asp.bodyA}`, asp);
  }

  // Compute host dignities map for each planet's position
  const hostsByPlanet = new Map<TraditionalPlanet, Map<TraditionalPlanet, DignityKind[]>>();
  for (const p of planetReports) {
    hostsByPlanet.set(p.planet, getReceivingHostsAt(p.lon, isDayChart));
  }

  // Compute Classical Aspect-Aware Receptions & Mutual Receptions
  const mutualReceptions: MutualReceptionPair[] = [];
  const seenMutualPairs = new Set<string>();

  for (const pA of planetReports) {
    const hostsAtA = hostsByPlanet.get(pA.planet)!;

    for (const [host, bReceivesA] of hostsAtA.entries()) {
      if (host === pA.planet) continue;
      const hostsAtB = hostsByPlanet.get(host);
      if (!hostsAtB) continue;

      const aReceivesB = hostsAtB.get(pA.planet) ?? [];
      const connectingAspect = majorAspectMap.get(`${pA.planet}|${host}`) ?? null;

      const isMajorDignity = (d: DignityKind) => d === 'domicile' || d === 'exaltation';
      const isMutual = aReceivesB.length > 0;
      const hasMajorBoth =
        isMutual &&
        bReceivesA.some(isMajorDignity) &&
        aReceivesB.some(isMajorDignity);

      if (isMutual && (hasMajorBoth || connectingAspect !== null)) {
        // Mutual Reception: recorded on both planets' receptions AND deduplicated in mutualReceptions
        pA.receptions.push({
          host,
          dignities: bReceivesA,
          mutual: true,
          mutualDignities: aReceivesB,
          aspectType: connectingAspect ? connectingAspect.type : null,
          aspectOrb: connectingAspect ? connectingAspect.orb : null,
        });

        const pairKey = [pA.planet, host].sort().join('-');
        if (!seenMutualPairs.has(pairKey)) {
          seenMutualPairs.add(pairKey);
          mutualReceptions.push({
            planetA: pA.planet,
            planetB: host,
            bReceivesA,
            aReceivesB,
            aspectType: connectingAspect ? connectingAspect.type : null,
            aspectOrb: connectingAspect ? connectingAspect.orb : null,
            major: hasMajorBoth,
          });
        }
      } else if (!isMutual && connectingAspect !== null) {
        // One-way Classical Reception: requires connecting Ptolemaic aspect!
        pA.receptions.push({
          host,
          dignities: bReceivesA,
          mutual: false,
          aspectType: connectingAspect.type,
          aspectOrb: connectingAspect.orb,
        });
      }
    }

    // Sort: mutual receptions first, then by tightest aspect orb
    pA.receptions.sort((x, y) => {
      if (x.mutual !== y.mutual) return x.mutual ? -1 : 1;
      return (x.aspectOrb ?? 99) - (y.aspectOrb ?? 99);
    });
  }

  // Sort mutual receptions: major + aspected first
  mutualReceptions.sort((x, y) => {
    const scoreX = (x.major ? 2 : 0) + (x.aspectType ? 1 : 0);
    const scoreY = (y.major ? 2 : 0) + (y.aspectType ? 1 : 0);
    return scoreY - scoreX;
  });

  // Compute Major Hellenistic / Arabic Lots (Paulus Alexandrinus)
  const moonLon = byId.get('Moon')?.ecliptic.lon ?? 0;
  const venusLon = byId.get('Venus')?.ecliptic.lon ?? 0;
  const mercuryLon = byId.get('Mercury')?.ecliptic.lon ?? 0;
  const marsLon = byId.get('Mars')?.ecliptic.lon ?? 0;

  const useDayFormula = !sectFormulaForLots || isDayChart;

  const fortuneLon = useDayFormula
    ? norm360(ascLon + moonLon - sunLon)
    : norm360(ascLon + sunLon - moonLon);
  const spiritLon = useDayFormula
    ? norm360(ascLon + sunLon - moonLon)
    : norm360(ascLon + moonLon - sunLon);
  const erosLon = useDayFormula
    ? norm360(ascLon + venusLon - spiritLon)
    : norm360(ascLon + spiritLon - venusLon);
  const necessityLon = useDayFormula
    ? norm360(ascLon + fortuneLon - mercuryLon)
    : norm360(ascLon + mercuryLon - fortuneLon);
  const courageLon = useDayFormula
    ? norm360(ascLon + fortuneLon - marsLon)
    : norm360(ascLon + marsLon - fortuneLon);

  const makeLot = (
    id: ArabicLot['id'],
    lon: number,
    formulaLabel: string
  ): ArabicLot => {
    const signIndex = getSignIndex(lon);
    return {
      id,
      lon,
      signIndex,
      signDeg: getSignDegree(lon),
      house: findHouseForLongitude(lon, cusps),
      ruler: ZODIAC_SIGNS[signIndex].traditionalRuler,
      formulaLabel,
    };
  };

  const lots: ArabicLot[] = [
    makeLot('PartOfFortune', fortuneLon, useDayFormula ? 'ASC + ☽ - ☉' : 'ASC + ☉ - ☽'),
    makeLot('PartOfSpirit', spiritLon, useDayFormula ? 'ASC + ☉ - ☽' : 'ASC + ☽ - ☉'),
    makeLot('PartOfEros', erosLon, useDayFormula ? 'ASC + ♀ - Spirit' : 'ASC + Spirit - ♀'),
    makeLot('PartOfNecessity', necessityLon, useDayFormula ? 'ASC + Fortune - ☿' : 'ASC + ☿ - Fortune'),
    makeLot('PartOfCourage', courageLon, useDayFormula ? 'ASC + Fortune - ♂' : 'ASC + ♂ - Fortune'),
  ];

  // Ibn Ezra Almuten Figuris: score essential dignities at 5 Hylegical points
  // (Sun, Moon, ASC, Part of Fortune, Prenatal Syzygy) + Planetary Day (+7) & Hour (+6)
  const syzygy = computePrenatalSyzygy(
    utcDate,
    zodiacSystem,
    ayanamsaDeg,
    northNodeLon,
    eclipticEpoch
  );

  const prenatalNewMoon = computePrenatalNewMoon(
    utcDate,
    cusps,
    zodiacSystem,
    ayanamsaDeg,
    northNodeLon,
    eclipticEpoch
  );

  const almutenScores: Record<TraditionalPlanet, number> = {
    Sun: 0,
    Moon: 0,
    Mercury: 0,
    Venus: 0,
    Mars: 0,
    Jupiter: 0,
    Saturn: 0,
  };

  for (const ptLon of [sunLon, moonLon, ascLon, fortuneLon, syzygy.lon]) {
    scoreEssentialPoint(ptLon, isDayChart, almutenScores);
  }
  almutenScores[planetaryDayRuler] += 7;
  almutenScores[planetaryHourRuler] += 6;

  let almuten: TraditionalPlanet = 'Sun';
  let bestScore = -1;
  for (const p of TRADITIONAL_PLANETS) {
    if (almutenScores[p] > bestScore) {
      bestScore = almutenScores[p];
      almuten = p;
    }
  }

  return {
    isDayChart,
    sectLight: isDayChart ? 'Sun' : 'Moon',
    almutenFigurisCandidate: almuten,
    almutenScores,
    prenatalSyzygyLon: syzygy.lon,
    prenatalSyzygyType: syzygy.type,
    prenatalNewMoon,
    planets: planetReports,
    mutualReceptions,
    lots,
  };
}
