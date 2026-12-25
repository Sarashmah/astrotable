import * as Astronomy from 'astronomy-engine';
import { describe, expect, it } from 'vitest';
import { computeChartSnapshot, DEFAULT_CHART_SETTINGS, DEFAULT_VISIBLE_WHEEL_BODIES } from '../computeChart';
import { computeDignityReport, getFaceBand, getSignFaces, getSignTerms, getTermBand } from '../dignities';
import { computeHouses } from '../houses';
import { analyzeAllHouses, analyzeAllSigns, analyzeBodyOrAngle } from '../inspector';
import { angularSeparation, eclipticToEquatorial, norm360 } from '../math';
import { AspectRecord, BodyPosition, GeoLocation, HouseSystemId, TraditionalPlanet } from '../types';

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
  'koch',
  'topocentric',
  'regiomontanus',
  'campanus',
  'alcabitius',
  'porphyry',
  'krusinski',
  'whole_sign',
  'equal',
  'equal_mc',
  'vehlow',
  'morinus',
  'meridian',
  'horizontal',
  'sripati',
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
    expect(sunDig.rulers.termRange[0]).toBeLessThanOrEqual(sunDig.signDeg);
    expect(sunDig.signDeg).toBeLessThan(sunDig.rulers.termRange[1]);
    expect(sunDig.rulers.faceRange[0]).toBeLessThanOrEqual(sunDig.signDeg);
    expect(sunDig.signDeg).toBeLessThan(sunDig.rulers.faceRange[1]);
    expect(leoSun.dignities.lots).toHaveLength(5);

    // Verify Egyptian Terms & Chaldean Faces table helpers cover 0..30° contiguously for all 12 signs
    for (let s = 0; s < 12; s++) {
      const terms = getSignTerms(s);
      expect(terms).toHaveLength(5);
      expect(terms[0].startDeg).toBe(0);
      expect(terms[4].endDeg).toBe(30);
      for (let i = 1; i < terms.length; i++) {
        expect(terms[i].startDeg).toBe(terms[i - 1].endDeg);
      }
      const faces = getSignFaces(s);
      expect(faces).toHaveLength(3);
      expect(faces[0].startDeg).toBe(0);
      expect(faces[2].endDeg).toBe(30);
    }
    // Aries 0-10° Face is Mars; Pisces 20-30° Face is also Mars (36 faces = 5*7 + 1)
    expect(getFaceBand(0, 5).ruler).toBe('Mars');
    expect(getFaceBand(11, 25).ruler).toBe('Mars');
    // Virgo 7-17° Egyptian Term is Venus
    expect(getTermBand(5, 10)).toEqual({ ruler: 'Venus', startDeg: 7, endDeg: 17 });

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

  it('computes Aspect-Aware Receptions, Mutual Receptions, Nocturnal Hayz & Ibn Ezra Almuten', () => {
    // 1. Real chart: 2026-12-20 12:00 UTC -> Sun (~28° Sag, Jupiter's domicile) trine Jupiter (~26° Leo, Sun's domicile)
    const realSnap = computeChartSnapshot(new Date('2026-12-20T12:00:00Z'), GREENWICH, DEFAULT_CHART_SETTINGS);
    const sunJupMr = realSnap.dignities.mutualReceptions.find(
      (mr) =>
        (mr.planetA === 'Sun' && mr.planetB === 'Jupiter') ||
        (mr.planetA === 'Jupiter' && mr.planetB === 'Sun')
    );
    expect(sunJupMr).toBeDefined();
    expect(sunJupMr!.major).toBe(true);
    expect(sunJupMr!.bReceivesA).toContain('domicile');
    expect(sunJupMr!.aReceivesB).toContain('domicile');
    expect(sunJupMr!.aspectType).toBe('trine');

    // Almuten Figuris Ibn Ezra scores & Prenatal Syzygy check
    expect(realSnap.dignities.prenatalSyzygyLon).toBeGreaterThanOrEqual(0);
    expect(realSnap.dignities.prenatalSyzygyLon).toBeLessThan(360);
    expect(['new', 'full']).toContain(realSnap.dignities.prenatalSyzygyType);
    const maxAlmutenScore = Math.max(...Object.values(realSnap.dignities.almutenScores));
    expect(realSnap.dignities.almutenScores[realSnap.dignities.almutenFigurisCandidate]).toBe(
      maxAlmutenScore
    );

    // Prenatal New Moon strictly precedes the chart timestamp (< 30 days) with valid 5-fold rulers
    expect(realSnap.dignities.prenatalNewMoon).not.toBeNull();
    const pnm = realSnap.dignities.prenatalNewMoon!;
    expect(pnm.utcDate.getTime()).toBeLessThanOrEqual(new Date('2026-12-20T12:00:00Z').getTime());
    expect(pnm.daysBeforeChart).toBeGreaterThanOrEqual(0);
    expect(pnm.daysBeforeChart).toBeLessThan(30.5);
    expect(pnm.house).toBeGreaterThanOrEqual(1);
    expect(pnm.house).toBeLessThanOrEqual(12);

    // Part of Fortune is enabled by default on the chart wheel, and all 5 major asteroids are computed
    expect(DEFAULT_VISIBLE_WHEEL_BODIES.PartOfFortune).toBe(true);
    for (const astId of ['Chiron', 'Ceres', 'Pallas', 'Juno', 'Vesta'] as const) {
      const ast = realSnap.bodies.find((b) => b.id === astId);
      expect(ast).toBeDefined();
      expect(ast!.category).toBe('asteroid');
      expect(Number.isFinite(ast!.ecliptic.lon)).toBe(true);
    }

    // 2. Synthetic test for:
    //    - Unaspected dispositor is NOT a one-way reception
    //    - Merged Domicile+Exaltation for Mercury in Virgo (single entry, not duplicated)
    //    - Sign-only disconnected major Mutual Reception (Sun in Libra <-> Venus in Leo, 45° apart)
    //    - Nocturnal Hayz (nocturnal planet ABOVE horizon in Night chart in Feminine sign)
    const makeBody = (id: TraditionalPlanet, lon: number): BodyPosition => ({
      id,
      category: id === 'Sun' || id === 'Moon' ? 'luminary' : 'personal',
      baseline: { lon, lat: 0, distanceAu: 1, speedLon: 1, speedLat: 0, signIndex: Math.floor(lon / 30), signDeg: lon % 30 },
      ecliptic: { lon, lat: 0, distanceAu: 1, speedLon: 1, speedLat: 0, signIndex: Math.floor(lon / 30), signDeg: lon % 30 },
      deltaLon: 0,
      equatorial: { raHours: lon / 15, raDeg: lon, decDeg: 0, speedDecDegPerDay: 0, isOutOfBounds: false },
      horizontal: { altitudeDeg: 0, azimuthDeg: 180 },
      heliocentric: { lon, lat: 0, distanceAu: 1 },
      retrograde: false,
      stationary: false,
      house: 1,
      traditionalRuler: 'Mars',
      modernRuler: 'Mars',
      magnitude: null,
      illumination: null,
    });

    // ASC = 0° Aries -> Above horizon (H7..H12) is [180°, 360°), Below horizon (H1..H6) is [0°, 180°)
    // Sun at 190°? No, let's make a NIGHT chart: ASC = 180° Libra -> Below horizon is [180°, 360°), Above horizon is [0°, 180°)!
    // Wait: isLongitudeAboveHorizon(lon, asc=180): norm360(lon - 180) in [180, 360) => lon in [0, 180)!
    // Put Sun at 190° (10° Libra -> below horizon => Night Chart!)
    // Put Venus at 145° (25° Leo -> above horizon; masculine sign; 45° from Sun -> Sign-only MR Sun<->Venus!)
    // Put Moon at 100° (10° Cancer -> above horizon, feminine sign, nocturnal planet in night chart => HAYZ = true!)
    // Put Mars at 160° (10° Virgo -> Mercury's Domicile + Exaltation!)
    // Put Mercury at 40° (10° Taurus -> trine 120° to Mars! Mars has no domicile/exaltation in Taurus -> one-way reception!)
    // Put Jupiter at 128° (8° Leo -> Sun's domicile, 62° from Sun... let's put Jupiter at 28° Aries -> Mars domicile, 132° from Mars, NO major aspect!)
    // Put Saturn at 300° (0° Aquarius -> Saturn's own domicile, below horizon)
    const ascLon = 180;
    const syntheticBodies: BodyPosition[] = [
      makeBody('Sun', 190), // 10° Libra (Venus domicile) - below horizon -> Night Chart
      makeBody('Moon', 100), // 10° Cancer (feminine, above horizon -> Nocturnal Hayz!)
      makeBody('Mercury', 40), // 10° Taurus (Venus domicile, Moon exalt) - trine Mars at 160°
      makeBody('Venus', 145), // 25° Leo (Sun domicile) - 45° from Sun (no Ptolemaic aspect -> Sign-only MR!)
      makeBody('Mars', 160), // 10° Virgo (Mercury domicile + exaltation) - trine Mercury!
      makeBody('Jupiter', 28), // 28° Aries (Mars domicile, 132° from Mars -> NO aspect!)
      makeBody('Saturn', 300), // 0° Aquarius (below horizon)
    ];

    const syntheticAspects: AspectRecord[] = [
      {
        id: 'Mercury-Mars-trine',
        bodyA: 'Mercury',
        bodyB: 'Mars',
        type: 'trine',
        dimension: 'longitude',
        exactAngle: 120,
        actualAngle: 120,
        orb: 0,
        maxOrb: 8.5,
        strength: 1,
        applying: true,
        nature: 'harmonious',
        major: true,
      },
    ];

    const fakeCusps = Array.from({ length: 12 }, (_, i) => ({
      house: i + 1,
      lon: norm360(ascLon + i * 30),
      baselineLon: norm360(ascLon + i * 30),
      signIndex: Math.floor(norm360(ascLon + i * 30) / 30),
      signDeg: 0,
      traditionalRuler: 'Venus' as TraditionalPlanet,
      modernRuler: 'Venus' as TraditionalPlanet,
    }));

    const rep = computeDignityReport(
      syntheticBodies,
      fakeCusps,
      ascLon,
      'Moon',
      'Venus',
      true,
      syntheticAspects,
      new Date('2026-12-20T12:00:00Z')
    );

    expect(rep.isDayChart).toBe(false);

    // Nocturnal Hayz: Moon (nocturnal) in Cancer (feminine) ABOVE horizon in Night chart -> true!
    const moonRep = rep.planets.find((p) => p.planet === 'Moon')!;
    expect(moonRep.hayz).toBe(true);
    // Venus (nocturnal) in Leo (masculine) -> hayz must be false!
    const venusRep = rep.planets.find((p) => p.planet === 'Venus')!;
    expect(venusRep.hayz).toBe(false);

    // Mars in Virgo trine Mercury -> ONE merged reception entry with BOTH domicile & exaltation
    const marsRep = rep.planets.find((p) => p.planet === 'Mars')!;
    const marsByMerc = marsRep.receptions.filter((r) => r.host === 'Mercury');
    expect(marsByMerc).toHaveLength(1);
    expect(marsByMerc[0].dignities).toEqual(['domicile', 'exaltation']);
    expect(marsByMerc[0].mutual).toBe(false);
    expect(marsByMerc[0].aspectType).toBe('trine');

    // Jupiter in Aries (Mars's domicile) with NO aspect to Mars -> NO one-way reception!
    const jupRep = rep.planets.find((p) => p.planet === 'Jupiter')!;
    expect(jupRep.receptions.some((r) => r.host === 'Mars')).toBe(false);

    // Sun (Libra) <-> Venus (Leo) disconnected (45°) -> still detected as sign-only major Mutual Reception!
    const sunVenMr = rep.mutualReceptions.find(
      (mr) =>
        (mr.planetA === 'Sun' && mr.planetB === 'Venus') ||
        (mr.planetA === 'Venus' && mr.planetB === 'Sun')
    );
    expect(sunVenMr).toBeDefined();
    expect(sunVenMr!.major).toBe(true);
    expect(sunVenMr!.aspectType).toBeNull();
  });

  it('computes exact house cusps & Eastern Horizon ASC in Southern Hemisphere (Sydney) and High Latitude (Reykjavik)', () => {
    const locations: GeoLocation[] = [
      {
        name: '悉尼',
        nameEn: 'Sydney',
        country: 'AU',
        latitude: -33.8688,
        longitude: 151.2093,
        elevation: 19,
        timezone: 'Australia/Sydney',
      },
      {
        name: '雷克雅未克',
        nameEn: 'Reykjavik',
        country: 'IS',
        latitude: 64.1466,
        longitude: -21.9426,
        elevation: 14,
        timezone: 'Atlantic/Reykjavik',
      },
    ];

    for (const loc of locations) {
      const snap = computeChartSnapshot(testDate, loc, DEFAULT_CHART_SETTINGS);
      const ascEq = eclipticToEquatorial(snap.houses.tropicalAsc, 0, snap.houses.obliquity);
      const observer = new Astronomy.Observer(loc.latitude, loc.longitude, loc.elevation);
      const ascHor = Astronomy.Horizon(testDate, observer, ascEq.raDeg / 15, ascEq.decDeg);
      expect(Math.abs(ascHor.altitude)).toBeLessThan(0.05);
      expect(ascHor.azimuth).toBeGreaterThan(20);
      expect(ascHor.azimuth).toBeLessThan(160);

      for (const sys of ALL_HOUSE_SYSTEMS) {
        const h = computeHouses(
          snap.calendars.timeScales.lstHours,
          loc.latitude,
          snap.calendars.timeScales.trueObliquityDeg,
          sys,
          'tropical',
          0,
          0
        );
        expect(h.cusps).toHaveLength(12);
        let totalSpan = 0;
        for (let i = 0; i < 6; i++) {
          expect(angularSeparation(h.cusps[i].lon, h.cusps[i + 6].lon)).toBeCloseTo(180, 5);
        }
        for (let i = 0; i < 12; i++) {
          const span = norm360(h.cusps[(i + 1) % 12].lon - h.cusps[i].lon);
          expect(span).toBeGreaterThan(1);
          expect(span).toBeLessThan(165); // Near Arctic Circle (64.15°N), Campanus/Regiomontanus H1 can exceed 130°
          totalSpan += span;
        }
        expect(totalSpan).toBeCloseTo(360, 5);
      }
    }

    // Verify tropicalAsc / tropicalMc remain invariant across Whole Sign & Sidereal (protecting angle declinations!)
    const placidus = computeChartSnapshot(testDate, GREENWICH, {
      ...DEFAULT_CHART_SETTINGS,
      houseSystem: 'placidus',
      zodiacSystem: 'tropical',
    });
    const wholeSignSidereal = computeChartSnapshot(testDate, GREENWICH, {
      ...DEFAULT_CHART_SETTINGS,
      houseSystem: 'whole_sign',
      zodiacSystem: 'sidereal',
      ayanamsa: 'lahiri',
    });
    expect(wholeSignSidereal.houses.tropicalAsc).toBeCloseTo(placidus.houses.tropicalAsc, 6);
    expect(wholeSignSidereal.houses.tropicalMc).toBeCloseTo(placidus.houses.tropicalMc, 6);
  });
});
