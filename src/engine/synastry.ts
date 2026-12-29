import {
  BodyPosition,
  ChartSnapshot,
  GeoLocation,
} from './types';
import {
  angularSeparation,
  atan2D,
  cosD,
  eclipticToEquatorial,
  norm360,
  shortestAngleDiff,
  sinD,
} from './math';
import { getSignDegree, getSignIndex, getSignMeta } from './zodiac';
import { computeHouses, findHouseForLongitude } from './houses';
import { computeAspects } from './aspects';
import { computeDignityReport } from './dignities';
import { computeChartSnapshot } from './computeChart';
import {
  computeCrossAspects,
  computeHouseOverlays,
  CrossAspectRecord,
  HouseOverlayEntry,
} from './predictive';

export interface SynastryReport {
  chartA: ChartSnapshot;
  chartB: ChartSnapshot;
  crossAspects: CrossAspectRecord[];
  bInAHouses: HouseOverlayEntry[];
  aInBHouses: HouseOverlayEntry[];
  summary: {
    conjunctions: number;
    harmonious: number;
    hard: number;
    total: number;
  };
}

export interface DavisonChartResult {
  midpointUtc: Date;
  midpointLocation: GeoLocation;
  chart: ChartSnapshot;
}

export interface MarksChartPairResult {
  davisonUtc: Date;
  davisonLocation: GeoLocation;
  marksABUtc: Date;
  marksABLocation: GeoLocation;
  marksAB: ChartSnapshot;
  marksBAUtc: Date;
  marksBALocation: GeoLocation;
  marksBA: ChartSnapshot;
}

/**
 * Compute exact great-circle spherical geographic midpoint between two locations on Earth.
 * Handles antimeridian (±180°) cleanly; falls back gracefully for identical or antipodal points.
 */
export function computeGeographicMidpoint(
  locA: GeoLocation,
  locB: GeoLocation,
  nameZh = '时空中点',
  nameEn = 'Midpoint'
): GeoLocation {
  const xA = cosD(locA.latitude) * cosD(locA.longitude);
  const yA = cosD(locA.latitude) * sinD(locA.longitude);
  const zA = sinD(locA.latitude);

  const xB = cosD(locB.latitude) * cosD(locB.longitude);
  const yB = cosD(locB.latitude) * sinD(locB.longitude);
  const zB = sinD(locB.latitude);

  const mx = (xA + xB) / 2;
  const my = (yA + yB) / 2;
  const mz = (zA + zB) / 2;
  const mag = Math.hypot(mx, my, mz);

  let latitude: number;
  let longitude: number;
  if (mag < 1e-6) {
    // Antipodal fallback
    latitude = (locA.latitude + locB.latitude) / 2;
    longitude = (locA.longitude + locB.longitude) / 2;
  } else {
    longitude = atan2D(my, mx);
    latitude = atan2D(mz, Math.hypot(mx, my));
  }

  return {
    name: nameZh,
    nameEn,
    country: '',
    latitude: Number(latitude.toFixed(4)),
    longitude: Number(longitude.toFixed(4)),
    elevation: Math.round((locA.elevation + locB.elevation) / 2),
    timezone: locA.timezone,
    manualUtcOffsetMinutes: locA.manualUtcOffsetMinutes,
  };
}

/**
 * Compute full Synastry (比较合盘) report: inter-chart cross-aspects and bidirectional house overlays.
 */
export function computeSynastryReport(
  chartA: ChartSnapshot,
  chartB: ChartSnapshot,
  maxOrbDeg = 6.0
): SynastryReport {
  const crossAspects = computeCrossAspects(chartA, chartB, chartA.settings, maxOrbDeg);
  const bInAHouses = computeHouseOverlays(chartB, chartA);
  const aInBHouses = computeHouseOverlays(chartA, chartB);

  let conjunctions = 0;
  let harmonious = 0;
  let hard = 0;
  for (const asp of crossAspects) {
    if (asp.nature === 'conjunction') conjunctions++;
    else if (asp.nature === 'harmonious') harmonious++;
    else if (asp.nature === 'hard') hard++;
  }

  return {
    chartA,
    chartB,
    crossAspects,
    bInAHouses,
    aInBHouses,
    summary: {
      conjunctions,
      harmonious,
      hard,
      total: crossAspects.length,
    },
  };
}

/**
 * Compute Composite Midpoint Chart (组合中点盘 — Hand / Astro.com standard shortest-arc midpoints).
 */
export function computeCompositeChart(
  chartA: ChartSnapshot,
  chartB: ChartSnapshot
): ChartSnapshot {
  const mapB = new Map(chartB.bodies.map((b) => [b.id, b]));
  const midLon = (a: number, b: number) => norm360(a + shortestAngleDiff(a, b) / 2);

  // Composite ARMC via shortest-arc midpoint with MC ecliptic alignment guard
  let midArmc = midLon(chartA.houses.armc, chartB.houses.armc);
  const midObl = (chartA.houses.obliquity + chartB.houses.obliquity) / 2;
  const midLat = (chartA.location.latitude + chartB.location.latitude) / 2;
  const midMcTarget = midLon(chartA.houses.mc, chartB.houses.mc);

  let compHouses = computeHouses(
    midArmc / 15.0,
    midLat,
    midObl,
    chartA.settings.houseSystem,
    chartA.settings.zodiacSystem,
    (chartA.ayanamsaDeg + chartB.ayanamsaDeg) / 2,
    midLon(chartA.draconicOffsetDeg, chartB.draconicOffsetDeg)
  );

  // If ARMC midpoint produced the anti-MC (>90° away from shortest-arc MC midpoint), flip by 180°
  if (angularSeparation(compHouses.mc, midMcTarget) > 90) {
    midArmc = norm360(midArmc + 180);
    compHouses = computeHouses(
      midArmc / 15.0,
      midLat,
      midObl,
      chartA.settings.houseSystem,
      chartA.settings.zodiacSystem,
      (chartA.ayanamsaDeg + chartB.ayanamsaDeg) / 2,
      midLon(chartA.draconicOffsetDeg, chartB.draconicOffsetDeg)
    );
  }

  const compBodies: BodyPosition[] = [];
  for (const bA of chartA.bodies) {
    const bB = mapB.get(bA.id);
    if (!bB) continue;
    const lon = midLon(bA.ecliptic.lon, bB.ecliptic.lon);
    const baseLon = midLon(bA.baseline.lon, bB.baseline.lon);
    const lat = (bA.ecliptic.lat + bB.ecliptic.lat) / 2;
    const decDeg = (bA.equatorial.decDeg + bB.equatorial.decDeg) / 2;
    const raDeg = midLon(bA.equatorial.raDeg, bB.equatorial.raDeg);
    const meta = getSignMeta(lon);

    compBodies.push({
      ...bA,
      baseline: {
        ...bA.baseline,
        lon: baseLon,
        lat: (bA.baseline.lat + bB.baseline.lat) / 2,
        speedLon: (bA.baseline.speedLon + bB.baseline.speedLon) / 2,
        signIndex: getSignIndex(baseLon),
        signDeg: getSignDegree(baseLon),
      },
      ecliptic: {
        ...bA.ecliptic,
        lon,
        lat,
        speedLon: (bA.ecliptic.speedLon + bB.ecliptic.speedLon) / 2,
        signIndex: getSignIndex(lon),
        signDeg: getSignDegree(lon),
      },
      deltaLon: shortestAngleDiff(baseLon, lon),
      equatorial: {
        raHours: raDeg / 15.0,
        raDeg,
        decDeg,
        speedDecDegPerDay: 0,
        isOutOfBounds: Math.abs(decDeg) > midObl,
      },
      retrograde: false,
      stationary: false,
      house: findHouseForLongitude(lon, compHouses.cusps),
      traditionalRuler: meta.traditionalRuler,
      modernRuler: meta.modernRuler,
    });
  }

  const visMap = chartA.settings.visibleWheelBodies;
  const aspectBodies = compBodies.filter(
    (b) => b.category !== 'asteroid' || (visMap?.[b.id] ?? false)
  );
  const includeAngles =
    chartA.settings.observerCenter === 'geocentric' ||
    chartA.settings.observerCenter === 'topocentric'
      ? [
          {
            id: 'ASC' as const,
            lon: compHouses.asc,
            decDeg: eclipticToEquatorial(compHouses.tropicalAsc, 0, midObl).decDeg,
          },
          {
            id: 'MC' as const,
            lon: compHouses.mc,
            decDeg: eclipticToEquatorial(compHouses.tropicalMc, 0, midObl).decDeg,
          },
        ]
      : undefined;

  const compAspects = computeAspects(aspectBodies, chartA.settings, includeAngles);
  const midTime = new Date((chartA.timestampUtc.getTime() + chartB.timestampUtc.getTime()) / 2);
  const compDignities = computeDignityReport(
    compBodies,
    compHouses.cusps,
    compHouses.asc,
    chartA.calendars.planetaryTime.planetaryDayRuler,
    chartA.calendars.planetaryTime.currentHourRuler,
    chartA.settings.sectFormulaForLots,
    compAspects,
    midTime,
    chartA.settings.zodiacSystem,
    (chartA.ayanamsaDeg + chartB.ayanamsaDeg) / 2,
    midLon(chartA.draconicOffsetDeg, chartB.draconicOffsetDeg),
    chartA.settings.eclipticEpoch
  );

  const midLoc = computeGeographicMidpoint(
    chartA.location,
    chartB.location,
    '组合中点',
    'Composite Midpoint'
  );

  return {
    ...chartA,
    timestampUtc: midTime,
    location: midLoc,
    houses: compHouses,
    bodies: compBodies,
    aspects: compAspects,
    dignities: compDignities,
    frameDescription: `Composite · ${chartA.frameDescription}`,
  };
}

/**
 * Compute Davison Relationship Chart (时空中点盘): real astronomical chart cast at the
 * exact midpoint in time and spherical geographic midpoint between Person A and Person B.
 */
export function computeDavisonChart(
  chartA: ChartSnapshot,
  chartB: ChartSnapshot
): DavisonChartResult {
  const midpointUtc = new Date(
    (chartA.timestampUtc.getTime() + chartB.timestampUtc.getTime()) / 2
  );
  const midpointLocation = computeGeographicMidpoint(
    chartA.location,
    chartB.location,
    '时空中点',
    'Davison Midpoint'
  );
  const chart = computeChartSnapshot(midpointUtc, midpointLocation, chartA.settings);
  return {
    midpointUtc,
    midpointLocation,
    chart,
  };
}

/**
 * Compute Marks Charts (马克思盘 — A→B and B→A):
 *  - Davison Midpoint D = midpoint(A, B) in time & space
 *  - Marks A→B = midpoint(A, D) = (3·A + B)/4 in time & spherical midpoint(locA, locD)
 *  - Marks B→A = midpoint(B, D) = (A + 3·B)/4 in time & spherical midpoint(locB, locD)
 */
export function computeMarksCharts(
  chartA: ChartSnapshot,
  chartB: ChartSnapshot
): MarksChartPairResult {
  const tA = chartA.timestampUtc.getTime();
  const tB = chartB.timestampUtc.getTime();
  const tD = (tA + tB) / 2;

  const davisonUtc = new Date(tD);
  const davisonLocation = computeGeographicMidpoint(
    chartA.location,
    chartB.location,
    '时空中点 D',
    'Davison Midpoint D'
  );

  const marksABUtc = new Date((tA + tD) / 2);
  const marksABLocation = computeGeographicMidpoint(
    chartA.location,
    davisonLocation,
    '马盘 A→B 坐标',
    'Marks A→B Midpoint'
  );
  const marksAB = computeChartSnapshot(marksABUtc, marksABLocation, chartA.settings);

  const marksBAUtc = new Date((tB + tD) / 2);
  const marksBALocation = computeGeographicMidpoint(
    chartB.location,
    davisonLocation,
    '马盘 B→A 坐标',
    'Marks B→A Midpoint'
  );
  const marksBA = computeChartSnapshot(marksBAUtc, marksBALocation, chartA.settings);

  return {
    davisonUtc,
    davisonLocation,
    marksABUtc,
    marksABLocation,
    marksAB,
    marksBAUtc,
    marksBALocation,
    marksBA,
  };
}
