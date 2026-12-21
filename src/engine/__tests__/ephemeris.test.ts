import { describe, expect, it } from 'vitest';
import { computeChartSnapshot, DEFAULT_CHART_SETTINGS } from '../computeChart';
import { angularSeparation, shortestAngleDiff } from '../math';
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

describe('Ephemeris, Zodiac & Reference Frame Transformations', () => {
  const j2000Date = new Date('2000-01-01T12:00:00Z');

  it('matches JPL/Swiss Ephemeris benchmarks at J2000.0 (2000-01-01 12:00 UTC)', () => {
    const snap = computeChartSnapshot(j2000Date, GREENWICH, DEFAULT_CHART_SETTINGS);
    const byId = new Map(snap.bodies.map((b) => [b.id, b]));

    // Benchmark values at 2000-01-01 12:00 UTC (Tropical Geocentric True of Date):
    // Sun ~280.37°, Moon ~223.32°, Mercury ~271.9°, Venus ~241.5°, Mars ~327.9°, Jupiter ~25.25°, Saturn ~40.4°
    expect(byId.get('Sun')!.ecliptic.lon).toBeCloseTo(280.37, 1);
    expect(byId.get('Moon')!.ecliptic.lon).toBeCloseTo(223.32, 0);
    expect(byId.get('Jupiter')!.ecliptic.lon).toBeCloseTo(25.25, 1);
    expect(byId.get('Saturn')!.ecliptic.lon).toBeCloseTo(40.39, 1);
    // True North Node at J2000.0 ~123.9° (Leo 3°55')
    expect(byId.get('TrueNode')!.ecliptic.lon).toBeCloseTo(123.9, 0);
  });

  it('transforms Tropical -> Sidereal (Lahiri / Fagan-Bradley) and Draconic accurately', () => {
    const trop = computeChartSnapshot(j2000Date, GREENWICH, {
      ...DEFAULT_CHART_SETTINGS,
      zodiacSystem: 'tropical',
    });
    const lahiri = computeChartSnapshot(j2000Date, GREENWICH, {
      ...DEFAULT_CHART_SETTINGS,
      zodiacSystem: 'sidereal',
      ayanamsa: 'lahiri',
    });
    const fagan = computeChartSnapshot(j2000Date, GREENWICH, {
      ...DEFAULT_CHART_SETTINGS,
      zodiacSystem: 'sidereal',
      ayanamsa: 'fagan_bradley',
    });
    const draconic = computeChartSnapshot(j2000Date, GREENWICH, {
      ...DEFAULT_CHART_SETTINGS,
      zodiacSystem: 'draconic',
    });

    // Lahiri ayanamsa at J2000.0 ~ 23.857°
    expect(lahiri.ayanamsaDeg).toBeCloseTo(23.857, 2);
    // Fagan-Bradley at J2000.0 ~ 24.737°
    expect(fagan.ayanamsaDeg).toBeCloseTo(24.737, 2);

    const sunTrop = trop.bodies.find((b) => b.id === 'Sun')!.ecliptic.lon;
    const sunLah = lahiri.bodies.find((b) => b.id === 'Sun')!;
    expect(Math.abs(shortestAngleDiff(sunTrop, sunLah.ecliptic.lon) + lahiri.ayanamsaDeg)).toBeLessThan(0.001);
    expect(sunLah.deltaLon).toBeCloseTo(-lahiri.ayanamsaDeg, 3);

    // In Draconic zodiac, active North Node is EXACTLY at 0° Aries and stationary (speed ~ 0°/d)!
    const dracNode = draconic.bodies.find((b) => b.id === 'TrueNode')!;
    expect(angularSeparation(dracNode.ecliptic.lon, 0)).toBeLessThan(1e-6);
    expect(Math.abs(dracNode.ecliptic.speedLon)).toBeLessThan(0.005);

    // Draconic Sun speed equals Tropical Sun speed minus Tropical TrueNode speed
    const tropSunSpeed = trop.bodies.find((b) => b.id === 'Sun')!.ecliptic.speedLon;
    const tropNodeSpeed = trop.bodies.find((b) => b.id === 'TrueNode')!.ecliptic.speedLon;
    const dracSunSpeed = draconic.bodies.find((b) => b.id === 'Sun')!.ecliptic.speedLon;
    expect(dracSunSpeed).toBeCloseTo(tropSunSpeed - tropNodeSpeed, 2);

    // Lunar Nodes & Mean Lilith expose declination speeds for Applying/Separating Parallels
    for (const ptId of ['TrueNode', 'SouthNode', 'MeanLilith'] as const) {
      const pt = trop.bodies.find((b) => b.id === ptId)!;
      expect(typeof pt.equatorial.speedDecDegPerDay).toBe('number');
      expect(Number.isFinite(pt.equatorial.speedDecDegPerDay!)).toBe(true);
    }
    const meanNodeSnap = computeChartSnapshot(j2000Date, GREENWICH, {
      ...DEFAULT_CHART_SETTINGS,
      nodeType: 'mean',
    });
    const meanNodePt = meanNodeSnap.bodies.find((b) => b.id === 'MeanNode')!;
    expect(typeof meanNodePt.equatorial.speedDecDegPerDay).toBe('number');
    expect(Number.isFinite(meanNodePt.equatorial.speedDecDegPerDay!)).toBe(true);
  });

  it('transforms Geocentric <-> Topocentric <-> Heliocentric <-> Planetocentric accurately', () => {
    const geo = computeChartSnapshot(j2000Date, GREENWICH, {
      ...DEFAULT_CHART_SETTINGS,
      observerCenter: 'geocentric',
    });
    const topo = computeChartSnapshot(j2000Date, GREENWICH, {
      ...DEFAULT_CHART_SETTINGS,
      observerCenter: 'topocentric',
    });
    const helio = computeChartSnapshot(j2000Date, GREENWICH, {
      ...DEFAULT_CHART_SETTINGS,
      observerCenter: 'heliocentric',
    });
    const marsCentric = computeChartSnapshot(j2000Date, GREENWICH, {
      ...DEFAULT_CHART_SETTINGS,
      observerCenter: 'planetocentric',
      centerPlanet: 'Mars',
    });

    // Heliocentric Earth is 180° opposite Geocentric Sun
    const sunGeoLon = geo.bodies.find((b) => b.id === 'Sun')!.ecliptic.lon;
    const earthHelioLon = helio.bodies.find((b) => b.id === 'Earth')!.ecliptic.lon;
    expect(angularSeparation(earthHelioLon, (sunGeoLon + 180) % 360)).toBeLessThan(0.02);

    // Topocentric parallax shifts Moon appreciably (>0.01°), Saturn minimally (<0.002°)
    const moonGeo = geo.bodies.find((b) => b.id === 'Moon')!.ecliptic.lon;
    const moonTopo = topo.bodies.find((b) => b.id === 'Moon')!.ecliptic.lon;
    const satGeo = geo.bodies.find((b) => b.id === 'Saturn')!.ecliptic.lon;
    const satTopo = topo.bodies.find((b) => b.id === 'Saturn')!.ecliptic.lon;
    expect(angularSeparation(moonGeo, moonTopo)).toBeGreaterThan(0.01);
    expect(angularSeparation(satGeo, satTopo)).toBeLessThan(0.002);

    // Mars-centric omits Mars, includes Earth, and Earth seen from Mars is ~180° opposite Mars seen from Earth
    expect(marsCentric.bodies.find((b) => b.id === 'Mars')).toBeUndefined();
    const earthFromMars = marsCentric.bodies.find((b) => b.id === 'Earth')!.ecliptic.lon;
    const marsFromEarth = geo.bodies.find((b) => b.id === 'Mars')!.ecliptic.lon;
    expect(angularSeparation(earthFromMars, (marsFromEarth + 180) % 360)).toBeLessThan(0.05);
  });
});
