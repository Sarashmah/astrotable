import * as Astronomy from 'astronomy-engine';
import {
  ChartSettings,
  ChartSnapshot,
  GeoLocation,
} from './types';
import { eclipticToEquatorial, J2000_JD, utcToWallClock } from './math';
import { computeAyanamsaDeg } from './zodiac';
import { defaultEphemerisProvider, EphemerisProvider } from './ephemeris';
import { computeCalendarBundle } from './calendars';
import { computeHouses, findHouseForLongitude } from './houses';
import { computeAspects, DEFAULT_ASPECT_ORBS, DEFAULT_ENABLED_ASPECTS } from './aspects';
import { computeDignityReport } from './dignities';
import { computeFixedStars, findFixedStarConjunctions } from './fixedStars';

export const DEFAULT_CHART_SETTINGS: ChartSettings = {
  zodiacSystem: 'tropical',
  ayanamsa: 'lahiri',
  customAyanamsaDeg: 24.0,
  observerCenter: 'geocentric',
  centerPlanet: 'Mars',
  eclipticEpoch: 'trueOfDate',
  houseSystem: 'placidus',
  nodeType: 'true',
  includeMinorAspects: false,
  aspectOrbs: { ...DEFAULT_ASPECT_ORBS },
  enabledAspects: { ...DEFAULT_ENABLED_ASPECTS },
  traditionalMode: false,
  sectFormulaForLots: true,
  useTrueSolarTimeForGanzhi: true,
  compareBaselineTropical: true,
  showEphemerisSource: true,
  fixedStarOrbDeg: 1.5,
  showFixedStarsOnWheel: true,
};

export function buildFrameDescription(settings: ChartSettings): string {
  const z =
    settings.zodiacSystem === 'tropical'
      ? 'Tropical'
      : settings.zodiacSystem === 'sidereal'
        ? `Sidereal (${settings.ayanamsa})`
        : 'Draconic';
  const c =
    settings.observerCenter === 'planetocentric'
      ? `${settings.centerPlanet}-centric`
      : settings.observerCenter;
  const e =
    settings.eclipticEpoch === 'trueOfDate'
      ? 'True of Date'
      : settings.eclipticEpoch === 'meanOfDate'
        ? 'Mean of Date'
        : 'J2000.0';
  return `${z} · ${c} · ${e}`;
}

/**
 * Master pure computation pipeline producing a complete ChartSnapshot
 * (Ephemeris + Zodiac/Frame Transforms + Multi-Calendars + Planetary Hours + Houses + Aspects + Dignities + Observatory).
 */
export function computeChartSnapshot(
  utcDate: Date,
  location: GeoLocation,
  settings: ChartSettings = DEFAULT_CHART_SETTINGS,
  provider: EphemerisProvider = defaultEphemerisProvider
): ChartSnapshot {
  const astroTime = Astronomy.MakeTime(utcDate);
  const jde = astroTime.tt + J2000_JD;

  const ayanamsaDeg =
    settings.zodiacSystem === 'sidereal'
      ? computeAyanamsaDeg(
          settings.ayanamsa,
          jde,
          settings.customAyanamsaDeg,
          settings.eclipticEpoch === 'trueOfDate'
        )
      : 0;

  // 1. Ephemeris & active reference frame coordinates
  const eph = provider.computeBodies(utcDate, location, settings, ayanamsaDeg);

  // 2. Multi-Calendar Bundle, Time Scales & Planetary Hours
  const calendars = computeCalendarBundle(
    utcDate,
    location,
    eph.sunTropicalLon,
    eph.sunApparentRaDeg,
    settings.useTrueSolarTimeForGanzhi
  );

  // 3. House Cusps & Angles
  const houses = computeHouses(
    calendars.timeScales.lstHours,
    location.latitude,
    eph.trueObliquityDeg,
    settings.houseSystem,
    settings.zodiacSystem,
    ayanamsaDeg,
    eph.northNodeLon
  );

  // 4. Populate house numbers for all computed bodies
  const bodiesWithHouses = eph.bodies.map((b) => ({
    ...b,
    house: findHouseForLongitude(b.ecliptic.lon, houses.cusps),
  }));

  // 5. Aspects (include ASC & MC with exact tropical equatorial declinations)
  const includeAngles =
    settings.observerCenter === 'geocentric' || settings.observerCenter === 'topocentric'
      ? [
          {
            id: 'ASC' as const,
            lon: houses.asc,
            decDeg: eclipticToEquatorial(houses.tropicalAsc, 0, eph.trueObliquityDeg).decDeg,
          },
          {
            id: 'MC' as const,
            lon: houses.mc,
            decDeg: eclipticToEquatorial(houses.tropicalMc, 0, eph.trueObliquityDeg).decDeg,
          },
        ]
      : undefined;
  const aspects = computeAspects(bodiesWithHouses, settings, includeAngles);

  // 6. Major Fixed Stars & Conjunctions
  const fixedStars = computeFixedStars(utcDate, settings, ayanamsaDeg, eph.northNodeLon);
  const starAngles =
    settings.observerCenter === 'geocentric' || settings.observerCenter === 'topocentric'
      ? [
          { id: 'ASC' as const, lon: houses.asc, tropicalLon: houses.tropicalAsc },
          { id: 'MC' as const, lon: houses.mc, tropicalLon: houses.tropicalMc },
          { id: 'DSC' as const, lon: houses.dsc, tropicalLon: houses.tropicalDsc },
          { id: 'IC' as const, lon: houses.ic, tropicalLon: houses.tropicalIc },
        ]
      : undefined;
  const fixedStarConjunctions = findFixedStarConjunctions(
    bodiesWithHouses,
    fixedStars,
    settings.fixedStarOrbDeg ?? 1.5,
    eph.trueObliquityDeg,
    starAngles
  );

  // 7. Traditional Dignities, Aspect-Aware Receptions, Mutual Receptions, Arabic Lots & Almuten Figuris
  const dignities = computeDignityReport(
    bodiesWithHouses,
    houses.cusps,
    houses.asc,
    calendars.planetaryTime.planetaryDayRuler,
    calendars.planetaryTime.currentHourRuler,
    settings.sectFormulaForLots,
    aspects,
    utcDate,
    settings.zodiacSystem,
    ayanamsaDeg,
    eph.northNodeLon,
    settings.eclipticEpoch
  );

  // 7. Observatory Report (Rise/Transit/Set, Twilight, Moon Phase, Eclipses)
  const wc = utcToWallClock(utcDate, location.timezone, location.manualUtcOffsetMinutes);
  const observatory = provider.computeObservatory(utcDate, location, wc.offsetMinutes);

  return {
    timestampUtc: utcDate,
    location,
    settings,
    ephemerisSource: provider.sourceInfo,
    ayanamsaDeg,
    draconicOffsetDeg: settings.zodiacSystem === 'draconic' ? eph.northNodeLon : 0,
    frameDescription: buildFrameDescription(settings),
    calendars,
    houses,
    bodies: bodiesWithHouses,
    aspects,
    dignities,
    observatory,
    fixedStars,
    fixedStarConjunctions,
  };
}
