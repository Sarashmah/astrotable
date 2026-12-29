import {
  AspectDefinition,
  AspectTypeId,
  BodyId,
  BodyPosition,
  ChartSettings,
  ChartSnapshot,
  GeoLocation,
  TraditionalPlanet,
} from './types';
import {
  angularSeparation,
  eclipticToEquatorial,
  makeUtcDate,
  MS_PER_DAY,
  norm24,
  norm360,
  shortestAngleDiff,
} from './math';
import { getSignDegree, getSignIndex, getSignMeta, ZODIAC_SIGNS } from './zodiac';
import { CHALDEAN_ORDER } from './calendars';
import { computeHouses, findHouseForLongitude } from './houses';
import { ASPECT_DEFINITIONS, computeAspects } from './aspects';
import { computeDignityReport } from './dignities';
import { computeChartSnapshot } from './computeChart';

export const TROPICAL_YEAR_DAYS = 365.24219;
export const TROPICAL_YEAR_MS = TROPICAL_YEAR_DAYS * MS_PER_DAY;
/** Mean daily sidereal advance in degrees (= 360 / 365.24219, Naibod Rate in RA) */
export const NAIBOD_RATE_DEG_PER_YEAR = 360.0 / TROPICAL_YEAR_DAYS;

export interface CrossAspectRecord {
  id: string;
  innerBody: BodyId;
  outerBody: BodyId;
  type: AspectTypeId;
  exactAngle: number;
  actualAngle: number;
  orb: number;
  maxOrb: number;
  strength: number; // 0..1
  nature: 'conjunction' | 'harmonious' | 'hard' | 'minor';
  major: boolean;
}

export interface HouseOverlayEntry {
  bodyId: BodyId;
  bodyLon: number;
  signIndex: number;
  signDeg: number;
  targetHouse: number; // 1..12 in the host chart
}

export type FirdariaRulerId = TraditionalPlanet | 'TrueNode' | 'SouthNode';

export interface FirdariaSubPeriod {
  majorRuler: FirdariaRulerId;
  subRuler: TraditionalPlanet;
  index: number; // 1..7
  startAge: number;
  endAge: number;
  startUtc: Date;
  endUtc: Date;
  isCurrent: boolean;
}

export interface FirdariaMajorPeriod {
  ruler: FirdariaRulerId;
  durationYears: number;
  startAge: number;
  endAge: number;
  startUtc: Date;
  endUtc: Date;
  isCurrent: boolean;
  subPeriods: FirdariaSubPeriod[];
}

export interface ProfectionInfo {
  completedAge: number;
  house: number; // 1..12
  signIndex: number;
  lordOfYear: TraditionalPlanet;
  monthIndex: number; // 0..11 elapsed months in current solar year
  monthlySignIndex: number;
  lordOfMonth: TraditionalPlanet;
}

export interface FirdariaReport {
  isDayChart: boolean;
  nightNodePlacement: 'end' | 'middle';
  ageYears: number;
  cycleIndex: number; // 0 for ages 0..75, 1 for 75..150, etc.
  periods: FirdariaMajorPeriod[];
  activeMajor: FirdariaMajorPeriod | null;
  activeSub: FirdariaSubPeriod | null;
  profection: ProfectionInfo;
}

export interface SecondaryProgressionResult {
  targetUtc: Date;
  progressedUtc: Date;
  elapsedYears: number;
  progressedChart: ChartSnapshot;
  progressedMoonPhaseDeg: number;
  crossAspects: CrossAspectRecord[];
  progressedInNatalHouses: HouseOverlayEntry[];
}

export interface SolarArcResult {
  targetUtc: Date;
  elapsedYears: number;
  solarArcDeg: number;
  solarArcChart: ChartSnapshot;
  crossAspects: CrossAspectRecord[];
  arcInNatalHouses: HouseOverlayEntry[];
}

export interface TransitResult {
  targetUtc: Date;
  transitChart: ChartSnapshot;
  crossAspects: CrossAspectRecord[];
  transitInNatalHouses: HouseOverlayEntry[];
}

export interface SolarReturnResult {
  targetYear: number;
  returnUtc: Date;
  returnLocation: GeoLocation;
  returnChart: ChartSnapshot;
  srAscInNatalHouse: number;
  crossAspects: CrossAspectRecord[];
  srInNatalHouses: HouseOverlayEntry[];
}

const FIRDARIA_DAY_SEQ: ReadonlyArray<{ ruler: FirdariaRulerId; years: number }> = [
  { ruler: 'Sun', years: 10 },
  { ruler: 'Venus', years: 8 },
  { ruler: 'Mercury', years: 13 },
  { ruler: 'Moon', years: 9 },
  { ruler: 'Saturn', years: 11 },
  { ruler: 'Jupiter', years: 12 },
  { ruler: 'Mars', years: 7 },
  { ruler: 'TrueNode', years: 3 },
  { ruler: 'SouthNode', years: 2 },
];

const FIRDARIA_NIGHT_END_SEQ: ReadonlyArray<{ ruler: FirdariaRulerId; years: number }> = [
  { ruler: 'Moon', years: 9 },
  { ruler: 'Saturn', years: 11 },
  { ruler: 'Jupiter', years: 12 },
  { ruler: 'Mars', years: 7 },
  { ruler: 'Sun', years: 10 },
  { ruler: 'Venus', years: 8 },
  { ruler: 'Mercury', years: 13 },
  { ruler: 'TrueNode', years: 3 },
  { ruler: 'SouthNode', years: 2 },
];

const FIRDARIA_NIGHT_MIDDLE_SEQ: ReadonlyArray<{ ruler: FirdariaRulerId; years: number }> = [
  { ruler: 'Moon', years: 9 },
  { ruler: 'Saturn', years: 11 },
  { ruler: 'Jupiter', years: 12 },
  { ruler: 'Mars', years: 7 },
  { ruler: 'TrueNode', years: 3 },
  { ruler: 'SouthNode', years: 2 },
  { ruler: 'Sun', years: 10 },
  { ruler: 'Venus', years: 8 },
  { ruler: 'Mercury', years: 13 },
];

/**
 * Compute inter-chart ecliptic longitude Cross-Aspects between an Inner chart (e.g. Natal / Person A)
 * and an Outer chart (e.g. Progressed / Solar Arc / Transit / Person B).
 */
export function computeCrossAspects(
  innerChart: ChartSnapshot,
  outerChart: ChartSnapshot,
  settings: ChartSettings,
  maxOrbOverrideDeg?: number
): CrossAspectRecord[] {
  const activeDefs = ASPECT_DEFINITIONS.filter((def) => {
    if (def.dimension !== 'longitude') return false;
    if (!def.major && !settings.includeMinorAspects) return false;
    const enabled = settings.enabledAspects?.[def.id] ?? true;
    const orbLim = settings.aspectOrbs?.[def.id] ?? def.defaultOrb;
    return enabled && orbLim > 0;
  });

  const visMap = settings.visibleWheelBodies;
  const pickParticipants = (snap: ChartSnapshot): Array<{ id: BodyId; lon: number }> => {
    const list: Array<{ id: BodyId; lon: number }> = [];
    for (const b of snap.bodies) {
      if (b.id === 'SouthNode') continue;
      if (b.category === 'asteroid' && !(visMap?.[b.id] ?? false)) continue;
      list.push({ id: b.id, lon: b.ecliptic.lon });
    }
    if (
      snap.settings.observerCenter === 'geocentric' ||
      snap.settings.observerCenter === 'topocentric'
    ) {
      list.push({ id: 'ASC', lon: snap.houses.asc });
      list.push({ id: 'MC', lon: snap.houses.mc });
    }
    return list;
  };

  const innerList = pickParticipants(innerChart);
  const outerList = pickParticipants(outerChart);
  const results: CrossAspectRecord[] = [];

  for (const a of innerList) {
    for (const b of outerList) {
      const sep = angularSeparation(a.lon, b.lon);
      let best: { def: AspectDefinition; orb: number; maxOrb: number } | null = null;
      for (const def of activeDefs) {
        const baseOrb = settings.aspectOrbs?.[def.id] ?? def.defaultOrb;
        const maxOrb =
          maxOrbOverrideDeg !== undefined ? Math.min(baseOrb, maxOrbOverrideDeg) : baseOrb;
        const orb = Math.abs(sep - def.angle);
        if (orb <= maxOrb && (!best || orb < best.orb)) {
          best = { def, orb, maxOrb };
        }
      }
      if (best) {
        results.push({
          id: `cross-${a.id}-${b.id}-${best.def.id}`,
          innerBody: a.id,
          outerBody: b.id,
          type: best.def.id,
          exactAngle: best.def.angle,
          actualAngle: sep,
          orb: best.orb,
          maxOrb: best.maxOrb,
          strength: Math.max(0, 1 - best.orb / best.maxOrb),
          nature: best.def.nature,
          major: best.def.major,
        });
      }
    }
  }

  return results.sort((x, y) => x.orb - y.orb);
}

/** Determine which house (1..12) of `hostChart` each body of `guestChart` lands in */
export function computeHouseOverlays(
  guestChart: ChartSnapshot,
  hostChart: ChartSnapshot
): HouseOverlayEntry[] {
  return guestChart.bodies
    .filter((b) => b.id !== 'SouthNode' && (b.category !== 'asteroid' || (guestChart.settings.visibleWheelBodies?.[b.id] ?? false)))
    .map((b) => ({
      bodyId: b.id,
      bodyLon: b.ecliptic.lon,
      signIndex: b.ecliptic.signIndex,
      signDeg: b.ecliptic.signDeg,
      targetHouse: findHouseForLongitude(b.ecliptic.lon, hostChart.houses.cusps),
    }));
}

/**
 * Compute full 75-year Classical Firdaria (法达星限) timeline + Hellenistic Annual/Monthly Profections (小限法).
 */
export function computeFirdaria(
  natalChart: ChartSnapshot,
  targetUtc: Date,
  nightNodePlacement: 'end' | 'middle' = 'end'
): FirdariaReport {
  const isDayChart = natalChart.dignities.isDayChart;
  const natalMs = natalChart.timestampUtc.getTime();
  const rawAge = (targetUtc.getTime() - natalMs) / TROPICAL_YEAR_MS;
  const ageYears = Math.max(0, rawAge);
  const cycleIndex = Math.floor(ageYears / 75);
  const cycleStartAge = cycleIndex * 75;

  const seq = isDayChart
    ? FIRDARIA_DAY_SEQ
    : nightNodePlacement === 'middle'
      ? FIRDARIA_NIGHT_MIDDLE_SEQ
      : FIRDARIA_NIGHT_END_SEQ;

  const periods: FirdariaMajorPeriod[] = [];
  let cursorAge = cycleStartAge;
  let activeMajor: FirdariaMajorPeriod | null = null;
  let activeSub: FirdariaSubPeriod | null = null;

  for (const item of seq) {
    const startAge = cursorAge;
    const endAge = cursorAge + item.years;
    const startUtc = new Date(natalMs + startAge * TROPICAL_YEAR_MS);
    const endUtc = new Date(natalMs + endAge * TROPICAL_YEAR_MS);
    const isCurrent = rawAge >= startAge && rawAge < endAge;

    const subPeriods: FirdariaSubPeriod[] = [];
    if (item.ruler !== 'TrueNode' && item.ruler !== 'SouthNode') {
      const startChaldeanIdx = CHALDEAN_ORDER.indexOf(item.ruler);
      const subDur = item.years / 7;
      for (let k = 0; k < 7; k++) {
        const subRuler = CHALDEAN_ORDER[(startChaldeanIdx + k) % 7];
        const sStart = startAge + k * subDur;
        const sEnd = startAge + (k + 1) * subDur;
        const subCurrent = rawAge >= sStart && rawAge < sEnd;
        const subObj: FirdariaSubPeriod = {
          majorRuler: item.ruler,
          subRuler,
          index: k + 1,
          startAge: sStart,
          endAge: sEnd,
          startUtc: new Date(natalMs + sStart * TROPICAL_YEAR_MS),
          endUtc: new Date(natalMs + sEnd * TROPICAL_YEAR_MS),
          isCurrent: subCurrent,
        };
        if (subCurrent) activeSub = subObj;
        subPeriods.push(subObj);
      }
    }

    const majorObj: FirdariaMajorPeriod = {
      ruler: item.ruler,
      durationYears: item.years,
      startAge,
      endAge,
      startUtc,
      endUtc,
      isCurrent,
      subPeriods,
    };
    if (isCurrent) activeMajor = majorObj;
    periods.push(majorObj);
    cursorAge = endAge;
  }

  // Hellenistic Annual & Monthly Profections (Whole Sign from Natal ASC)
  const completedAge = Math.floor(ageYears);
  const ascSignIndex = getSignIndex(natalChart.houses.asc);
  const profHouse = (completedAge % 12) + 1;
  const profSignIndex = (ascSignIndex + completedAge) % 12;
  const lordOfYear = ZODIAC_SIGNS[profSignIndex].traditionalRuler;

  const fracYear = ageYears - completedAge;
  const monthIndex = Math.min(11, Math.max(0, Math.floor(fracYear * 12)));
  const monthlySignIndex = (profSignIndex + monthIndex) % 12;
  const lordOfMonth = ZODIAC_SIGNS[monthlySignIndex].traditionalRuler;

  return {
    isDayChart,
    nightNodePlacement,
    ageYears,
    cycleIndex,
    periods,
    activeMajor,
    activeSub,
    profection: {
      completedAge,
      house: profHouse,
      signIndex: profSignIndex,
      lordOfYear,
      monthIndex,
      monthlySignIndex,
      lordOfMonth,
    },
  };
}

/**
 * Compute Secondary Progressions (次限盘 — Day-for-a-Year) using exact Naibod Rate in RA for MC/ASC/Houses.
 */
export function computeSecondaryProgression(
  natalChart: ChartSnapshot,
  targetUtc: Date,
  crossAspectOrbDeg = 2.0
): SecondaryProgressionResult {
  const elapsedYears = (targetUtc.getTime() - natalChart.timestampUtc.getTime()) / TROPICAL_YEAR_MS;
  const progressedUtc = new Date(natalChart.timestampUtc.getTime() + elapsedYears * MS_PER_DAY);

  // 1. Compute progressed ephemeris at progressedUtc
  const rawProg = computeChartSnapshot(progressedUtc, natalChart.location, natalChart.settings);

  // 2. Replace houses with exact Naibod RA progressed ARMC (prevents 180° half-year flips!)
  const naibodLstHours = norm24(
    natalChart.calendars.timeScales.lstHours + (elapsedYears * NAIBOD_RATE_DEG_PER_YEAR) / 15.0
  );
  const progHouses = computeHouses(
    naibodLstHours,
    natalChart.location.latitude,
    rawProg.houses.obliquity,
    natalChart.settings.houseSystem,
    natalChart.settings.zodiacSystem,
    rawProg.ayanamsaDeg,
    rawProg.draconicOffsetDeg
  );

  const progBodies = rawProg.bodies.map((b) => ({
    ...b,
    house: findHouseForLongitude(b.ecliptic.lon, progHouses.cusps),
  }));

  const visMap = natalChart.settings.visibleWheelBodies;
  const aspectBodies = progBodies.filter(
    (b) => b.category !== 'asteroid' || (visMap?.[b.id] ?? false)
  );
  const includeAngles =
    natalChart.settings.observerCenter === 'geocentric' ||
    natalChart.settings.observerCenter === 'topocentric'
      ? [
          {
            id: 'ASC' as const,
            lon: progHouses.asc,
            decDeg: eclipticToEquatorial(progHouses.tropicalAsc, 0, progHouses.obliquity).decDeg,
          },
          {
            id: 'MC' as const,
            lon: progHouses.mc,
            decDeg: eclipticToEquatorial(progHouses.tropicalMc, 0, progHouses.obliquity).decDeg,
          },
        ]
      : undefined;
  const progAspects = computeAspects(aspectBodies, natalChart.settings, includeAngles);
  const progDignities = computeDignityReport(
    progBodies,
    progHouses.cusps,
    progHouses.asc,
    rawProg.calendars.planetaryTime.planetaryDayRuler,
    rawProg.calendars.planetaryTime.currentHourRuler,
    natalChart.settings.sectFormulaForLots,
    progAspects,
    progressedUtc,
    natalChart.settings.zodiacSystem,
    rawProg.ayanamsaDeg,
    rawProg.draconicOffsetDeg,
    natalChart.settings.eclipticEpoch
  );

  const progressedChart: ChartSnapshot = {
    ...rawProg,
    houses: progHouses,
    bodies: progBodies,
    aspects: progAspects,
    dignities: progDignities,
  };

  const pSun = progBodies.find((b) => b.id === 'Sun')?.ecliptic.lon ?? 0;
  const pMoon = progBodies.find((b) => b.id === 'Moon')?.ecliptic.lon ?? 0;
  const progressedMoonPhaseDeg = norm360(pMoon - pSun);

  const crossAspects = computeCrossAspects(
    natalChart,
    progressedChart,
    natalChart.settings,
    crossAspectOrbDeg
  );
  const progressedInNatalHouses = computeHouseOverlays(progressedChart, natalChart);

  return {
    targetUtc,
    progressedUtc,
    elapsedYears,
    progressedChart,
    progressedMoonPhaseDeg,
    crossAspects,
    progressedInNatalHouses,
  };
}

/**
 * Compute Solar Arc Directions (太阳弧推运): advances all natal bodies & house cusps by the Secondary Progressed Sun arc.
 */
export function computeSolarArcChart(
  natalChart: ChartSnapshot,
  targetUtc: Date,
  crossAspectOrbDeg = 1.5
): SolarArcResult {
  const prog = computeSecondaryProgression(natalChart, targetUtc, crossAspectOrbDeg);
  const natalSunLon = natalChart.bodies.find((b) => b.id === 'Sun')?.ecliptic.lon ?? 0;
  const progSunLon = prog.progressedChart.bodies.find((b) => b.id === 'Sun')?.ecliptic.lon ?? 0;

  // Handle continuous arc including direction sign for negative elapsedYears
  const signedArc =
    prog.elapsedYears >= 0
      ? norm360(progSunLon - natalSunLon)
      : -norm360(natalSunLon - progSunLon);

  const shiftLon = (lon: number) => norm360(lon + signedArc);

  const shiftedCusps = natalChart.houses.cusps.map((c) => {
    const lon = shiftLon(c.lon);
    const meta = getSignMeta(lon);
    return {
      ...c,
      lon,
      baselineLon: shiftLon(c.baselineLon),
      signIndex: getSignIndex(lon),
      signDeg: getSignDegree(lon),
      traditionalRuler: meta.traditionalRuler,
      modernRuler: meta.modernRuler,
    };
  });

  const shiftedHouses = {
    ...natalChart.houses,
    cusps: shiftedCusps,
    asc: shiftLon(natalChart.houses.asc),
    mc: shiftLon(natalChart.houses.mc),
    dsc: shiftLon(natalChart.houses.dsc),
    ic: shiftLon(natalChart.houses.ic),
    tropicalAsc: shiftLon(natalChart.houses.tropicalAsc),
    tropicalMc: shiftLon(natalChart.houses.tropicalMc),
    tropicalDsc: shiftLon(natalChart.houses.tropicalDsc),
    tropicalIc: shiftLon(natalChart.houses.tropicalIc),
    vertex: shiftLon(natalChart.houses.vertex),
    eastPoint: shiftLon(natalChart.houses.eastPoint),
  };

  const shiftedBodies: BodyPosition[] = natalChart.bodies.map((b) => {
    const lon = shiftLon(b.ecliptic.lon);
    const baseLon = shiftLon(b.baseline.lon);
    const meta = getSignMeta(lon);
    return {
      ...b,
      baseline: {
        ...b.baseline,
        lon: baseLon,
        signIndex: getSignIndex(baseLon),
        signDeg: getSignDegree(baseLon),
      },
      ecliptic: {
        ...b.ecliptic,
        lon,
        signIndex: getSignIndex(lon),
        signDeg: getSignDegree(lon),
      },
      house: findHouseForLongitude(lon, shiftedCusps),
      traditionalRuler: meta.traditionalRuler,
      modernRuler: meta.modernRuler,
    };
  });

  const solarArcChart: ChartSnapshot = {
    ...natalChart,
    timestampUtc: targetUtc,
    houses: shiftedHouses,
    bodies: shiftedBodies,
  };

  const crossAspects = computeCrossAspects(
    natalChart,
    solarArcChart,
    natalChart.settings,
    crossAspectOrbDeg
  );
  const arcInNatalHouses = computeHouseOverlays(solarArcChart, natalChart);

  return {
    targetUtc,
    elapsedYears: prog.elapsedYears,
    solarArcDeg: signedArc,
    solarArcChart,
    crossAspects,
    arcInNatalHouses,
  };
}

/**
 * Compute Transit Chart (流年行运盘) at targetUtc with cross-aspects and house overlays onto Natal.
 */
export function computeTransitReport(
  natalChart: ChartSnapshot,
  targetUtc: Date,
  crossAspectOrbDeg = 3.0
): TransitResult {
  const transitChart = computeChartSnapshot(targetUtc, natalChart.location, natalChart.settings);
  const crossAspects = computeCrossAspects(
    natalChart,
    transitChart,
    natalChart.settings,
    crossAspectOrbDeg
  );
  const transitInNatalHouses = computeHouseOverlays(transitChart, natalChart);
  return {
    targetUtc,
    transitChart,
    crossAspects,
    transitInNatalHouses,
  };
}

/**
 * Compute exact Solar Return Chart (太阳返照盘) for `targetYear` by finding the exact UTC instant
 * when the transiting Sun returns to the Natal Sun's longitude (in the active zodiac) to <0.1s precision.
 */
export function computeSolarReturnChart(
  natalChart: ChartSnapshot,
  targetYear: number,
  relocation?: GeoLocation,
  crossAspectOrbDeg = 3.0
): SolarReturnResult {
  const natalSunLon = natalChart.bodies.find((b) => b.id === 'Sun')?.ecliptic.lon ?? 0;
  const loc = relocation ?? natalChart.location;
  const nUtc = natalChart.timestampUtc;

  // Initial estimate on natal birthday in targetYear
  let guessMs = makeUtcDate(
    targetYear,
    nUtc.getUTCMonth() + 1,
    nUtc.getUTCDate(),
    nUtc.getUTCHours(),
    nUtc.getUTCMinutes(),
    nUtc.getUTCSeconds()
  ).getTime();

  // Newton-secant refinement to < 1e-6° (< 0.1 second)
  for (let iter = 0; iter < 9; iter++) {
    const snap = computeChartSnapshot(new Date(guessMs), loc, natalChart.settings);
    const sun = snap.bodies.find((b) => b.id === 'Sun');
    if (!sun) break;
    const diffDeg = shortestAngleDiff(sun.ecliptic.lon, natalSunLon);
    if (Math.abs(diffDeg) < 1e-6) break;
    const speed = Math.abs(sun.ecliptic.speedLon) > 0.5 ? sun.ecliptic.speedLon : 0.985647;
    const stepDays = Math.max(-20, Math.min(20, diffDeg / speed));
    guessMs += stepDays * MS_PER_DAY;
  }

  const returnUtc = new Date(guessMs);
  const returnChart = computeChartSnapshot(returnUtc, loc, natalChart.settings);
  const srAscInNatalHouse = findHouseForLongitude(returnChart.houses.asc, natalChart.houses.cusps);
  const crossAspects = computeCrossAspects(
    natalChart,
    returnChart,
    natalChart.settings,
    crossAspectOrbDeg
  );
  const srInNatalHouses = computeHouseOverlays(returnChart, natalChart);

  return {
    targetYear,
    returnUtc,
    returnLocation: loc,
    returnChart,
    srAscInNatalHouse,
    crossAspects,
    srInNatalHouses,
  };
}
