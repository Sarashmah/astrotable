import { describe, expect, it } from 'vitest';
import { computeChartSnapshot, DEFAULT_CHART_SETTINGS } from '../computeChart';
import {
  computeFirdaria,
  computeSecondaryProgression,
  computeSolarArcChart,
  computeSolarReturnChart,
  computeTransitReport,
} from '../predictive';
import {
  computeCompositeChart,
  computeDavisonChart,
  computeGeographicMidpoint,
  computeMarksCharts,
  computeSynastryReport,
} from '../synastry';
import { angularSeparation, norm360, shortestAngleDiff } from '../math';
import { GeoLocation } from '../types';

const GREENWICH: GeoLocation = {
  name: '格林尼治',
  nameEn: 'Greenwich',
  country: 'GB',
  latitude: 51.4769,
  longitude: 0.0,
  elevation: 46,
  timezone: 'UTC',
};

const BEIJING: GeoLocation = {
  name: '北京',
  nameEn: 'Beijing',
  country: 'CN',
  latitude: 39.9042,
  longitude: 116.4074,
  elevation: 43,
  timezone: 'Asia/Shanghai',
};

const SHANGHAI: GeoLocation = {
  name: '上海',
  nameEn: 'Shanghai',
  country: 'CN',
  latitude: 31.2304,
  longitude: 121.4737,
  elevation: 4,
  timezone: 'Asia/Shanghai',
};

describe('Predictive Techniques: Firdaria, Profections, Secondary Progressions, Solar Arc & Solar Return', () => {
  const natalDay = computeChartSnapshot(
    new Date('2000-01-01T12:00:00Z'),
    GREENWICH,
    DEFAULT_CHART_SETTINGS
  );
  const natalNight = computeChartSnapshot(
    new Date('2000-01-01T00:00:00Z'),
    GREENWICH,
    DEFAULT_CHART_SETTINGS
  );

  it('computes 75-year Day & Night Firdaria periods, 7 Chaldean sub-periods & Annual Profections', () => {
    expect(natalDay.dignities.isDayChart).toBe(true);
    expect(natalNight.dignities.isDayChart).toBe(false);

    // Target mid-2026 -> age ~26.5 -> Day Chart: Sun(0-10), Venus(10-18), Mercury(18-31) -> Active Major = Mercury!
    const fDay = computeFirdaria(natalDay, new Date('2026-07-02T12:00:00Z'), 'end');
    expect(fDay.periods).toHaveLength(9);
    const sumYears = fDay.periods.reduce((acc, p) => acc + p.durationYears, 0);
    expect(sumYears).toBe(75);
    expect(fDay.periods[0].ruler).toBe('Sun');
    expect(fDay.periods[0].subPeriods).toHaveLength(7);
    expect(fDay.periods[0].subPeriods[0].subRuler).toBe('Sun');
    expect(fDay.periods[0].subPeriods[1].subRuler).toBe('Venus');
    expect(fDay.periods[7].ruler).toBe('TrueNode');
    expect(fDay.periods[7].subPeriods).toHaveLength(0);
    expect(fDay.activeMajor?.ruler).toBe('Mercury');
    expect(fDay.activeSub).not.toBeNull();
    // Age 26 completed -> Profection House = (26 % 12) + 1 = 3
    expect(fDay.profection.completedAge).toBe(26);
    expect(fDay.profection.house).toBe(3);

    // Night Chart: Moon(0-9), Saturn(9-20), Jupiter(20-32), Mars(32-39)
    const fNightEnd = computeFirdaria(natalNight, new Date('2041-01-01T00:00:00Z'), 'end');
    expect(fNightEnd.periods[0].ruler).toBe('Moon');
    expect(fNightEnd.periods[7].ruler).toBe('TrueNode');
    // At age 41: under Bonatti 'end', Sun rules 39-49; under Abu Ma'shar 'middle', TrueNode rules 39-42!
    expect(fNightEnd.activeMajor?.ruler).toBe('Sun');
    const fNightMid = computeFirdaria(natalNight, new Date('2041-01-01T00:00:00Z'), 'middle');
    expect(fNightMid.periods[4].ruler).toBe('TrueNode');
    expect(fNightMid.activeMajor?.ruler).toBe('TrueNode');
  });

  it('computes Secondary Progressions with smooth Naibod RA angles (no 180° half-year flip) & Solar Arc', () => {
    const p25 = computeSecondaryProgression(natalDay, new Date('2025-01-01T12:00:00Z'));
    const p25Half = computeSecondaryProgression(natalDay, new Date('2025-07-02T12:00:00Z'));

    // Naibod MC must advance smoothly by ~0.5° over half a year, NEVER flip by ~180°!
    const mcDeltaHalfYr = angularSeparation(
      p25.progressedChart.houses.mc,
      p25Half.progressedChart.houses.mc
    );
    expect(mcDeltaHalfYr).toBeGreaterThan(0.2);
    expect(mcDeltaHalfYr).toBeLessThan(1.5);

    // Progressed Sun at age 25 advances ~25° from natal Sun
    const natSun = natalDay.bodies.find((b) => b.id === 'Sun')!.ecliptic.lon;
    const progSun = p25.progressedChart.bodies.find((b) => b.id === 'Sun')!.ecliptic.lon;
    expect(norm360(progSun - natSun)).toBeCloseTo(25.4, 0);

    // Solar Arc shifts every body & angle by the exact same solarArcDeg
    const sa = computeSolarArcChart(natalDay, new Date('2025-01-01T12:00:00Z'));
    const natMoon = natalDay.bodies.find((b) => b.id === 'Moon')!.ecliptic.lon;
    const saMoon = sa.solarArcChart.bodies.find((b) => b.id === 'Moon')!.ecliptic.lon;
    expect(angularSeparation(saMoon, norm360(natMoon + sa.solarArcDeg))).toBeLessThan(1e-6);
    expect(
      angularSeparation(sa.solarArcChart.houses.asc, norm360(natalDay.houses.asc + sa.solarArcDeg))
    ).toBeLessThan(1e-6);
  });

  it('computes exact Solar Return (<0.001° Sun return accuracy) and Transits', () => {
    // Natal 2000-01-01 12:00 UTC -> 26th Solar Return occurs ~2025-12-31 19:08 UTC (due to 7 leap days in 2000..2024)
    const sr = computeSolarReturnChart(natalDay, 2026);
    const natSun = natalDay.bodies.find((b) => b.id === 'Sun')!.ecliptic.lon;
    const srSun = sr.returnChart.bodies.find((b) => b.id === 'Sun')!.ecliptic.lon;
    expect(angularSeparation(srSun, natSun)).toBeLessThan(0.001);
    const targetRefMs = Date.UTC(2026, 0, 1, 12, 0, 0);
    expect(Math.abs(sr.returnUtc.getTime() - targetRefMs)).toBeLessThan(2 * 86400000);
    expect(sr.srAscInNatalHouse).toBeGreaterThanOrEqual(1);
    expect(sr.srAscInNatalHouse).toBeLessThanOrEqual(12);

    // Mid-year natal chart -> Solar Return stays strictly in targetYear 2026
    const midNatal = computeChartSnapshot(
      new Date('1995-06-15T08:00:00Z'),
      BEIJING,
      DEFAULT_CHART_SETTINGS
    );
    const midSr = computeSolarReturnChart(midNatal, 2026);
    const midNatSun = midNatal.bodies.find((b) => b.id === 'Sun')!.ecliptic.lon;
    const midSrSun = midSr.returnChart.bodies.find((b) => b.id === 'Sun')!.ecliptic.lon;
    expect(angularSeparation(midSrSun, midNatSun)).toBeLessThan(0.001);
    expect(midSr.returnUtc.getUTCFullYear()).toBe(2026);

    const tr = computeTransitReport(natalDay, new Date('2026-12-29T12:00:00Z'));
    expect(tr.transitInNatalHouses.length).toBeGreaterThanOrEqual(10);
  });
});

describe('Relationship Astrology: Synastry, Composite, Davison & Marks Charts (A→B / B→A)', () => {
  const chartA = computeChartSnapshot(
    new Date('1990-01-01T00:00:00Z'),
    BEIJING,
    DEFAULT_CHART_SETTINGS
  );
  const chartB = computeChartSnapshot(
    new Date('1994-01-01T00:00:00Z'),
    SHANGHAI,
    DEFAULT_CHART_SETTINGS
  );

  it('computes Synastry cross-aspects & bidirectional house overlays', () => {
    const syn = computeSynastryReport(chartA, chartB, 6.0);
    expect(syn.crossAspects.length).toBeGreaterThan(0);
    expect(syn.bInAHouses.length).toBeGreaterThanOrEqual(10);
    expect(syn.aInBHouses.length).toBeGreaterThanOrEqual(10);
    expect(syn.summary.total).toBe(syn.crossAspects.length);
  });

  it('computes Composite shortest-arc midpoint chart cleanly', () => {
    const comp = computeCompositeChart(chartA, chartB);
    const sunA = chartA.bodies.find((b) => b.id === 'Sun')!.ecliptic.lon;
    const sunB = chartB.bodies.find((b) => b.id === 'Sun')!.ecliptic.lon;
    const compSun = comp.bodies.find((b) => b.id === 'Sun')!.ecliptic.lon;
    const expectedMid = norm360(sunA + shortestAngleDiff(sunA, sunB) / 2);
    expect(angularSeparation(compSun, expectedMid)).toBeLessThan(1e-6);
    expect(comp.houses.cusps).toHaveLength(12);
  });

  it('computes exact Davison midpoint & Marks Charts (A→B at (3A+B)/4, B→A at (A+3B)/4)', () => {
    const tA = chartA.timestampUtc.getTime();
    const tB = chartB.timestampUtc.getTime();

    const dav = computeDavisonChart(chartA, chartB);
    expect(dav.midpointUtc.getTime()).toBe((tA + tB) / 2);
    expect(dav.midpointLocation.latitude).toBeGreaterThan(SHANGHAI.latitude);
    expect(dav.midpointLocation.latitude).toBeLessThan(BEIJING.latitude);

    const marks = computeMarksCharts(chartA, chartB);
    // Exact time midpoints: Marks A->B = (3*tA + tB)/4, Marks B->A = (tA + 3*tB)/4
    expect(marks.marksABUtc.getTime()).toBe((3 * tA + tB) / 4);
    expect(marks.marksBAUtc.getTime()).toBe((tA + 3 * tB) / 4);

    // Exact geographic hierarchy: Beijing > Marks A->B > Davison > Marks B->A > Shanghai
    expect(marks.marksABLocation.latitude).toBeLessThan(BEIJING.latitude);
    expect(marks.marksABLocation.latitude).toBeGreaterThan(marks.davisonLocation.latitude);
    expect(marks.marksBALocation.latitude).toBeLessThan(marks.davisonLocation.latitude);
    expect(marks.marksBALocation.latitude).toBeGreaterThan(SHANGHAI.latitude);

    // Spherical antimeridian midpoint check (170°E and 170°W -> ±180°, NOT 0°!)
    const midPacific = computeGeographicMidpoint(
      { ...BEIJING, latitude: 0, longitude: 170 },
      { ...SHANGHAI, latitude: 0, longitude: -170 }
    );
    expect(Math.abs(Math.abs(midPacific.longitude) - 180)).toBeLessThan(0.01);
  });
});
