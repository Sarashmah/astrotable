import { describe, expect, it } from 'vitest';
import { computeChartSnapshot, DEFAULT_CHART_SETTINGS } from '../computeChart';
import { computeEclipseSeries, findBracketingEclipses } from '../eclipses';
import { angularSeparation } from '../math';
import { GeoLocation } from '../types';

const BEIJING: GeoLocation = {
  name: '北京',
  nameEn: 'Beijing',
  country: 'CN',
  latitude: 39.9042,
  longitude: 116.4074,
  elevation: 43,
  timezone: 'Asia/Shanghai',
};

describe('Declination Parallels, Major Fixed Stars & Solar/Lunar Eclipses', () => {
  it('computes Parallel and Contra-Parallel declination aspects only when minor aspects are enabled', () => {
    const dt = new Date('2026-12-20T14:00:00Z');
    const withoutMinor = computeChartSnapshot(dt, BEIJING, {
      ...DEFAULT_CHART_SETTINGS,
      includeMinorAspects: false,
    });
    expect(withoutMinor.aspects.some((a) => a.dimension === 'declination')).toBe(false);

    const withMinor = computeChartSnapshot(dt, BEIJING, {
      ...DEFAULT_CHART_SETTINGS,
      includeMinorAspects: true,
    });
    const decAspects = withMinor.aspects.filter((a) => a.dimension === 'declination');
    expect(decAspects.length).toBeGreaterThan(0);

    // Every declination aspect must respect its configured 1.0° default orb
    for (const asp of decAspects) {
      expect(asp.type === 'parallel' || asp.type === 'contraparallel').toBe(true);
      expect(asp.orb).toBeLessThanOrEqual(1.0 + 1e-9);
    }

    // Disabling parallel individually excludes parallel while keeping contraparallel
    const noParallel = computeChartSnapshot(dt, BEIJING, {
      ...DEFAULT_CHART_SETTINGS,
      includeMinorAspects: true,
      enabledAspects: {
        ...DEFAULT_CHART_SETTINGS.enabledAspects,
        parallel: false,
      },
    });
    expect(noParallel.aspects.some((a) => a.type === 'parallel')).toBe(false);
  });

  it('precesses major fixed stars accurately and aligns fiducial stars in Sidereal zodiacs', () => {
    // At J2000.0: Regulus ~29°50' Leo (149.83°), Spica ~23°50' Libra (203.84°), Sirius ~14°05' Cancer (104.08°)
    const j2000 = computeChartSnapshot(new Date('2000-01-01T12:00:00Z'), BEIJING, DEFAULT_CHART_SETTINGS);
    const regulus2000 = j2000.fixedStars.find((s) => s.id === 'regulus')!;
    const spica2000 = j2000.fixedStars.find((s) => s.id === 'spica')!;
    const sirius2000 = j2000.fixedStars.find((s) => s.id === 'sirius')!;

    expect(regulus2000.lon).toBeCloseTo(149.83, 1);
    expect(spica2000.lon).toBeCloseTo(203.84, 1);
    expect(sirius2000.lon).toBeCloseTo(104.08, 1);

    // In 2026: Regulus has precessed into early Virgo (~150.20°)
    const y2026 = computeChartSnapshot(new Date('2026-12-19T12:00:00Z'), BEIJING, DEFAULT_CHART_SETTINGS);
    const regulus2026 = y2026.fixedStars.find((s) => s.id === 'regulus')!;
    expect(regulus2026.signIndex).toBe(5); // Virgo
    expect(regulus2026.signDeg).toBeCloseTo(0.2, 0);

    // On Dec 19, 2026 Sun (~27°20' Sag) conjoins Galactic Center (~27°13' Sag) within 1.5°!
    const gcConj = y2026.fixedStarConjunctions.find(
      (c) => c.bodyId === 'Sun' && c.star.id === 'galactic_center'
    );
    expect(gcConj).toBeDefined();
    expect(gcConj!.orbLon).toBeLessThan(1.0);

    // Under True Spica Sidereal, Spica sits at 0°00' Libra (180.0°)
    const spicaSidereal = computeChartSnapshot(new Date('2026-12-20T12:00:00Z'), BEIJING, {
      ...DEFAULT_CHART_SETTINGS,
      zodiacSystem: 'sidereal',
      ayanamsa: 'true_spica',
    });
    const spicaSid = spicaSidereal.fixedStars.find((s) => s.id === 'spica')!;
    expect(angularSeparation(spicaSid.lon, 180)).toBeLessThan(0.05);

    // Under Aldebaran 15° Taurus Sidereal, Aldebaran sits at 15°00' Taurus (45.0°)
    const aldSidereal = computeChartSnapshot(new Date('2026-12-20T12:00:00Z'), BEIJING, {
      ...DEFAULT_CHART_SETTINGS,
      zodiacSystem: 'sidereal',
      ayanamsa: 'aldebaran_15tau',
    });
    const aldSid = aldSidereal.fixedStars.find((s) => s.id === 'aldebaran')!;
    expect(angularSeparation(aldSid.lon, 45)).toBeLessThan(0.05);
  });

  it('computes 2026 Solar & Lunar Eclipses matching NASA/JPL benchmarks', () => {
    const events2026 = computeEclipseSeries(
      new Date('2026-01-01T00:00:00Z'),
      new Date('2026-12-31T23:59:59Z'),
      BEIJING,
      DEFAULT_CHART_SETTINGS
    );

    // 2026 has 4 eclipses: Feb 17 Annular Solar, Mar 3 Total Lunar, Aug 12 Total Solar, Aug 28 Partial Lunar
    expect(events2026.length).toBe(4);

    // Mar 3, 2026 Total Lunar Eclipse (~11:33 UTC = 19:33 Beijing -> visible locally in Beijing!)
    const mar3Lunar = events2026.find(
      (e) => e.category === 'lunar' && e.peakUtc.toISOString().startsWith('2026-03-03')
    );
    expect(mar3Lunar).toBeDefined();
    expect(mar3Lunar!.kind).toBe('total');
    expect(mar3Lunar!.signIndex).toBe(5); // Virgo (~12°54' Virgo)
    expect(mar3Lunar!.localVisible).toBe(true);

    // Aug 12, 2026 Total Solar Eclipse (~17:47 UTC -> Leo ~20°)
    const aug12Solar = events2026.find(
      (e) => e.category === 'solar' && e.peakUtc.toISOString().startsWith('2026-08-12')
    );
    expect(aug12Solar).toBeDefined();
    expect(aug12Solar!.kind).toBe('total');
    expect(aug12Solar!.signIndex).toBe(4); // Leo (~20°02' Leo)

    // Bracketing check around mid-2026
    const bracket = findBracketingEclipses(
      new Date('2026-06-01T00:00:00Z'),
      BEIJING,
      DEFAULT_CHART_SETTINGS
    );
    expect(bracket.prevSolar?.peakUtc.toISOString().startsWith('2026-02-17')).toBe(true);
    expect(bracket.nextSolar?.peakUtc.toISOString().startsWith('2026-08-12')).toBe(true);
    expect(bracket.prevLunar?.peakUtc.toISOString().startsWith('2026-03-03')).toBe(true);
    expect(bracket.nextLunar?.peakUtc.toISOString().startsWith('2026-08-28')).toBe(true);
  });
});
