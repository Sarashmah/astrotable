import * as Astronomy from 'astronomy-engine';
import { describe, expect, it } from 'vitest';
import { computeChartSnapshot, DEFAULT_CHART_SETTINGS } from '../computeChart';
import { computeHouses } from '../houses';
import { analyzeAllHouses, analyzeAllSigns, analyzeBodyOrAngle } from '../inspector';
import { angularSeparation, eclipticToEquatorial, norm360 } from '../math';
import { GeoLocation, HouseSystemId } from '../types';

const GREENWICH: GeoLocation = {
  name: '格林尼治',
  nameEn: 'Greenwich',
  country: 'GB',
  latitude: 51.4769,
  longitude: 0.0,
  elevation: 46,
  timezone: 'UTC',
};

const ALL_HOUSE_SYSTEMS: HouseSystemId[] = [
  'placidus',
  'whole_sign',
  'equal',
  'koch',
  'regiomontanus',
  'alcabitius',
  'campanus',
  'porphyry',
];

describe('House Systems, Angles, Aspects & Traditional Dignities', () => {
  const testDate = new Date('2000-01-01T12:00:00Z');

  it('computes accurate ASC, MC and monotonic opposite cusps for all 8 House Systems', () => {
    const base = computeChartSnapshot(testDate, GREENWICH, DEFAULT_CHART_SETTINGS);
    // At 2000-01-01 12:00 UTC Greenwich: LST ~ 18.697h (ARMC ~ 280.46°), MC ~ 279.6° (Capricorn ~9°36'), ASC ~ 24.27° Aries
    expect(base.houses.mc).toBeCloseTo(279.6, 0);
    expect(base.houses.asc).toBeCloseTo(24.27, 1);

    // Physical ground-truth verification: ASC must lie on the Eastern Horizon (geometric altitude ~ 0°, azimuth in East)
    const ascEq = eclipticToEquatorial(base.houses.asc, 0, base.houses.obliquity);
    const observer = new Astronomy.Observer(GREENWICH.latitude, GREENWICH.longitude, GREENWICH.elevation);
    const ascHor = Astronomy.Horizon(testDate, observer, ascEq.raDeg / 15, ascEq.decDeg);
    expect(Math.abs(ascHor.altitude)).toBeLessThan(0.05);
    expect(ascHor.azimuth).toBeGreaterThan(45);
    expect(ascHor.azimuth).toBeLessThan(135);

    // Physical ground-truth verification: MC must lie on the Southern Meridian (azimuth ~ 180°)
    const mcEq = eclipticToEquatorial(base.houses.mc, 0, base.houses.obliquity);
    const mcHor = Astronomy.Horizon(testDate, observer, mcEq.raDeg / 15, mcEq.decDeg);
    expect(Math.abs(mcHor.azimuth - 180)).toBeLessThan(0.1);

    for (const sys of ALL_HOUSE_SYSTEMS) {
      const h = computeHouses(
        base.calendars.timeScales.lstHours,
        GREENWICH.latitude,
        base.calendars.timeScales.trueObliquityDeg,
        sys,
        'tropical',
        0,
        0
      );
      expect(h.cusps).toHaveLength(12);
      expect(h.fallbackUsed).toBe(false);

      // Every opposite cusp pair must be exactly 180° apart
      for (let i = 0; i < 6; i++) {
        const diff = angularSeparation(h.cusps[i].lon, h.cusps[i + 6].lon);
        expect(diff).toBeCloseTo(180, 5);
      }

      // House spans must be strictly positive and sum to 360°
      let totalSpan = 0;
      for (let i = 0; i < 12; i++) {
        const span = norm360(h.cusps[(i + 1) % 12].lon - h.cusps[i].lon);
        expect(span).toBeGreaterThan(5);
        expect(span).toBeLessThan(85);
        totalSpan += span;
      }
      expect(totalSpan).toBeCloseTo(360, 5);

      if (sys === 'whole_sign') {
        expect(h.cusps[0].signDeg).toBeCloseTo(0, 6);
      }
    }
  });

  it('falls back cleanly at extreme polar latitudes (78°N Svalbard) without NaN', () => {
    const polar = computeHouses(18.7, 78.22, 23.44, 'placidus', 'tropical', 0, 0);
    expect(polar.fallbackUsed).toBe(true);
    for (const c of polar.cusps) {
      expect(Number.isFinite(c.lon)).toBe(true);
    }
  });

  it('computes Traditional Dignities, Sect, Solar Conditions and Arabic Lots accurately', () => {
    // 2026-08-05 12:00 UTC Greenwich: Sun in Leo (~13° Leo = Domicile +5!), Day Chart
    const leoSun = computeChartSnapshot(new Date('2026-08-05T12:00:00Z'), GREENWICH, DEFAULT_CHART_SETTINGS);
    expect(leoSun.dignities.isDayChart).toBe(true);
    const sunDig = leoSun.dignities.planets.find((p) => p.planet === 'Sun')!;
    expect(sunDig.signIndex).toBe(4); // Leo
    expect(sunDig.domicile).toBe(true);
    expect(sunDig.triplicity).toBe(true); // Sun is Day ruler of Fire triplicity
    expect(sunDig.essentialScore).toBeGreaterThanOrEqual(8);
    expect(leoSun.dignities.lots).toHaveLength(5);

    // 2026-10-10 12:00 UTC: Sun in Libra -> Fall (-4)
    const libraSun = computeChartSnapshot(new Date('2026-10-10T12:00:00Z'), GREENWICH, DEFAULT_CHART_SETTINGS);
    const sunLibra = libraSun.dignities.planets.find((p) => p.planet === 'Sun')!;
    expect(sunLibra.signIndex).toBe(6); // Libra
    expect(sunLibra.fall).toBe(true);
    expect(sunLibra.essentialScore).toBeLessThan(0);
  });

  it('detects aspects with 8°30′ Ptolemaic default orbs and independent per-aspect adjustment', () => {
    const snap = computeChartSnapshot(testDate, GREENWICH, DEFAULT_CHART_SETTINGS);
    expect(snap.aspects.length).toBeGreaterThan(0);

    // Verify default Ptolemaic aspects are exactly 8.5° (8°30')
    for (const majorType of ['conjunction', 'opposition', 'trine', 'square', 'sextile'] as const) {
      expect(DEFAULT_CHART_SETTINGS.aspectOrbs[majorType]).toBe(8.5);
    }
    for (const a of snap.aspects) {
      expect(a.maxOrb).toBe(8.5);
      expect(a.orb).toBeLessThanOrEqual(8.5 + 1e-9);
    }

    // Independently tightening trine orb to 1° and disabling square only affects those aspect types
    const customSnap = computeChartSnapshot(testDate, GREENWICH, {
      ...DEFAULT_CHART_SETTINGS,
      aspectOrbs: {
        ...DEFAULT_CHART_SETTINGS.aspectOrbs,
        trine: 1.0,
      },
      enabledAspects: {
        ...DEFAULT_CHART_SETTINGS.enabledAspects,
        square: false,
      },
    });
    expect(customSnap.aspects.some((a) => a.type === 'square')).toBe(false);
    for (const a of customSnap.aspects) {
      if (a.type === 'trine') {
        expect(a.orb).toBeLessThanOrEqual(1.0 + 1e-9);
        expect(a.maxOrb).toBe(1.0);
      } else {
        expect(a.maxOrb).toBe(8.5);
      }
    }

    expect(snap.observatory.sunriseUtc).not.toBeNull();
    expect(snap.observatory.sunsetUtc).not.toBeNull();
    expect(snap.observatory.nextSolarEclipse).not.toBeNull();
    expect(snap.observatory.nextLunarEclipse).not.toBeNull();
  });

  it('analyzes house ruler flights, sign occupancies, body inspections, and ephemeris source metadata', () => {
    const snap = computeChartSnapshot(testDate, GREENWICH, DEFAULT_CHART_SETTINGS);
    expect(snap.ephemerisSource.engineName).toContain('Astronomy Engine');
    expect(snap.ephemerisSource.shortBadgeZh).toContain('VSOP87');

    const houses = analyzeAllHouses(snap);
    expect(houses).toHaveLength(12);
    for (const h of houses) {
      expect(h.flights.length).toBeGreaterThanOrEqual(1);
      expect(h.flights[0].placedHouse).toBeGreaterThanOrEqual(1);
      expect(h.flights[0].placedHouse).toBeLessThanOrEqual(12);
    }

    const signs = analyzeAllSigns(snap);
    expect(signs).toHaveLength(12);

    const sunInfo = analyzeBodyOrAngle(snap, 'Sun');
    expect(sunInfo.body?.id).toBe('Sun');
    expect(sunInfo.house).toBeGreaterThanOrEqual(1);
    expect(sunInfo.aspects.length).toBeGreaterThan(0);
  });
});
