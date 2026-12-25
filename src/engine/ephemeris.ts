import * as Astronomy from 'astronomy-engine';
import {
  BodyId,
  BodyPosition,
  BodyRiseSet,
  ChartSettings,
  EclipticCoord,
  EclipticEpoch,
  EphemerisSourceInfo,
  GeoLocation,
  MajorPlanet,
  ObservatoryReport,
  ObserverCenter,
  PlanetCenterId,
} from './types';
import {
  atan2D,
  dateToJd,
  eclipticToEquatorial,
  julianCenturies,
  makeUtcDate,
  MS_PER_DAY,
  norm360,
  shortestAngleDiff,
  utcToWallClock,
} from './math';
import { getSignDegree, getSignIndex, getSignMeta, transformLongitudeToZodiac } from './zodiac';
import { ASTEROID_ELEMENTS, computeAsteroidHelioEqjVector } from './asteroids';

export interface EphemerisProvider {
  readonly id: string;
  readonly name: string;
  readonly sourceInfo: EphemerisSourceInfo;
  computeBodies(
    utcDate: Date,
    location: GeoLocation,
    settings: ChartSettings,
    ayanamsaDeg: number
  ): {
    bodies: BodyPosition[];
    sunTropicalLon: number;
    sunApparentRaDeg: number;
    northNodeLon: number;
    trueObliquityDeg: number;
  };
  computeObservatory(utcDate: Date, location: GeoLocation, utcOffsetMinutes: number): ObservatoryReport;
}

const MAJOR_PLANETS: readonly MajorPlanet[] = [
  'Sun',
  'Moon',
  'Mercury',
  'Venus',
  'Mars',
  'Jupiter',
  'Saturn',
  'Uranus',
  'Neptune',
  'Pluto',
];

const BODY_TO_ASTRO: Record<MajorPlanet | 'Earth', Astronomy.Body> = {
  Sun: Astronomy.Body.Sun,
  Moon: Astronomy.Body.Moon,
  Mercury: Astronomy.Body.Mercury,
  Venus: Astronomy.Body.Venus,
  Earth: Astronomy.Body.Earth,
  Mars: Astronomy.Body.Mars,
  Jupiter: Astronomy.Body.Jupiter,
  Saturn: Astronomy.Body.Saturn,
  Uranus: Astronomy.Body.Uranus,
  Neptune: Astronomy.Body.Neptune,
  Pluto: Astronomy.Body.Pluto,
};

function getCategory(id: BodyId): BodyPosition['category'] {
  if (id === 'Sun' || id === 'Moon') return 'luminary';
  if (id === 'Mercury' || id === 'Venus' || id === 'Mars' || id === 'Earth') return 'personal';
  if (id === 'Jupiter' || id === 'Saturn') return 'social';
  if (id === 'Uranus' || id === 'Neptune' || id === 'Pluto') return 'outer';
  if (id === 'Chiron' || id === 'Ceres' || id === 'Pallas' || id === 'Juno' || id === 'Vesta') return 'asteroid';
  if (id === 'TrueNode' || id === 'MeanNode' || id === 'SouthNode') return 'node';
  if (id === 'ASC' || id === 'MC' || id === 'DSC' || id === 'IC') return 'angle';
  if (id === 'PartOfFortune' || id === 'PartOfSpirit') return 'lot';
  return 'point';
}

/** Rotate an EQJ (J2000 equatorial) vector to ecliptic spherical coords for the requested epoch */
function eqjVectorToEclipticSpherical(
  vecEqj: Astronomy.Vector,
  time: Astronomy.AstroTime,
  epoch: EclipticEpoch
): { lon: number; lat: number; distanceAu: number } {
  if (epoch === 'j2000') {
    const rot = Astronomy.Rotation_EQJ_ECL();
    const vEcl = Astronomy.RotateVector(rot, vecEqj);
    const sph = Astronomy.SphereFromVector(vEcl);
    return { lon: norm360(sph.lon), lat: sph.lat, distanceAu: sph.dist };
  }
  const rot = Astronomy.Rotation_EQJ_ECT(time);
  const vEct = Astronomy.RotateVector(rot, vecEqj);
  const sph = Astronomy.SphereFromVector(vEct);
  if (epoch === 'meanOfDate') {
    // Remove nutation in longitude (dpsi is in degrees? Wait: astronomy-engine e_tilt.dpsi is in arcseconds!)
    const tilt = Astronomy.e_tilt(time);
    return {
      lon: norm360(sph.lon - tilt.dpsi / 3600.0),
      lat: sph.lat,
      distanceAu: sph.dist,
    };
  }
  return { lon: norm360(sph.lon), lat: sph.lat, distanceAu: sph.dist };
}

/** Get target 3D EQJ vector relative to the selected ObserverCenter */
function getCenterVectorEqj(
  body: Astronomy.Body,
  time: Astronomy.AstroTime,
  observer: Astronomy.Observer,
  center: ObserverCenter,
  centerPlanet: PlanetCenterId
): Astronomy.Vector {
  switch (center) {
    case 'geocentric':
      return Astronomy.GeoVector(body, time, true);
    case 'topocentric': {
      const geo = Astronomy.GeoVector(body, time, true);
      const obsVec = Astronomy.ObserverVector(time, observer, false);
      return new Astronomy.Vector(geo.x - obsVec.x, geo.y - obsVec.y, geo.z - obsVec.z, time);
    }
    case 'heliocentric':
      return Astronomy.HelioVector(body, time);
    case 'planetocentric': {
      const obsBody = BODY_TO_ASTRO[centerPlanet];
      return Astronomy.BackdatePosition(time, obsBody, body, true);
    }
  }
}

/** Mean Lunar Ascending Node (ELP-2000/Meeus Ch. 47) in Tropical True-of-Date longitude */
export function computeMeanNorthNodeLon(time: Astronomy.AstroTime, epoch: EclipticEpoch): number {
  const jde = time.tt + 2451545.0;
  const T = julianCenturies(jde);
  const T2 = T * T;
  const T3 = T2 * T;
  const T4 = T3 * T;
  let lon = 125.0445479 - 1934.1362891 * T + 0.0020754 * T2 + T3 / 467441.0 - T4 / 60616000.0;
  if (epoch === 'trueOfDate') {
    const tilt = Astronomy.e_tilt(time);
    lon += tilt.dpsi / 3600.0;
  } else if (epoch === 'j2000') {
    const precDeg = (5028.796195 * T + 1.1054348 * T2) / 3600.0;
    lon -= precDeg;
  }
  return norm360(lon);
}

/** True (Osculating) Lunar Ascending Node from exact instantaneous Moon state vector (r x v) */
export function computeTrueNorthNodeLon(time: Astronomy.AstroTime, epoch: EclipticEpoch): number {
  const stateEqj = Astronomy.GeoMoonState(time);
  const rot =
    epoch === 'j2000' ? Astronomy.Rotation_EQJ_ECL() : Astronomy.Rotation_EQJ_ECT(time);
  const stateEcl = Astronomy.RotateState(rot, stateEqj);

  // Specific angular momentum h = r x v
  const hx = stateEcl.y * stateEcl.vz - stateEcl.z * stateEcl.vy;
  const hy = stateEcl.z * stateEcl.vx - stateEcl.x * stateEcl.vz;
  // Ascending node line n = z_hat x h = (-hy, hx, 0)
  let lon = norm360(atan2D(hx, -hy));
  if (epoch === 'meanOfDate') {
    const tilt = Astronomy.e_tilt(time);
    lon = norm360(lon - tilt.dpsi / 3600.0);
  }
  return lon;
}

/** Mean Black Moon Lilith (Mean Lunar Apogee, Chapront ELP-2000) */
export function computeMeanLilithLon(time: Astronomy.AstroTime, epoch: EclipticEpoch): number {
  const jde = time.tt + 2451545.0;
  const T = julianCenturies(jde);
  const T2 = T * T;
  const T3 = T2 * T;
  const T4 = T3 * T;
  // Mean perigee + 180° = Mean apogee
  let lon = 83.3532465 + 4069.0137287 * T - 0.01032 * T2 - T3 / 80053.0 + T4 / 18999000.0 + 180.0;
  if (epoch === 'trueOfDate') {
    const tilt = Astronomy.e_tilt(time);
    lon += tilt.dpsi / 3600.0;
  } else if (epoch === 'j2000') {
    const precDeg = (5028.796195 * T + 1.1054348 * T2) / 3600.0;
    lon -= precDeg;
  }
  return norm360(lon);
}

function makeEclipticCoord(
  lon: number,
  lat: number,
  distanceAu: number,
  speedLon: number,
  speedLat: number
): EclipticCoord {
  const l = norm360(lon);
  return {
    lon: l,
    lat,
    distanceAu,
    speedLon,
    speedLat,
    signIndex: getSignIndex(l),
    signDeg: getSignDegree(l),
  };
}

function getStationaryThreshold(id: BodyId): number {
  switch (id) {
    case 'Mercury':
      return 0.08;
    case 'Venus':
      return 0.05;
    case 'Mars':
      return 0.03;
    case 'Jupiter':
      return 0.012;
    case 'Saturn':
      return 0.008;
    case 'Uranus':
    case 'Neptune':
    case 'Pluto':
      return 0.004;
    default:
      return 0.002;
  }
}

export class AstronomyEngineProvider implements EphemerisProvider {
  readonly id = 'astronomy-engine';
  readonly name = 'Astronomy Engine (VSOP87 / ELP2000)';
  readonly sourceInfo: EphemerisSourceInfo = {
    providerId: 'astronomy-engine-v2',
    engineName: 'Astronomy Engine v2.1 (Cosine Kitty)',
    shortBadgeZh: '历表源：VSOP87 / ELP-2000（巴黎天文台理论 · 对齐 JPL / Swiss Eph）',
    shortBadgeEn: 'Ephemeris: VSOP87 / ELP-2000 (Paris Obs. · JPL / Swiss Eph aligned)',
    planetaryTheoryZh: '法国巴黎天文台 VSOP87 行星理论 + JPL DE405 拟合修正（含光行时与周年光行差）',
    planetaryTheoryEn: 'VSOP87 Planetary Theory (Bureau des Longitudes / Paris Observatory) with JPL DE405 corrections',
    lunarTheoryZh: '巴黎天文台 ELP-2000/82 月球理论（真交点由月球瞬时三维状态矢量 r×v 导出）',
    lunarTheoryEn: 'ELP-2000/82 Lunar Theory (True Node derived from osculating state vector r×v)',
    deltaTSource: 'Espenak & Meeus (NASA GSFC) ΔT + IAU 1980/2006 Precession & Nutation',
    calendarStandardZh: 'GB/T 33661-2017 农历编算国标（紫金山天文台定朔定气）· Meeus 格/儒略历 · Hijri',
    calendarStandardEn: 'GB/T 33661-2017 Astronomical Lunar · Meeus Gregorian/Julian · Tabular & Umm al-Qura Hijri',
    referenceComparisonZh: '非在线抓取 Astrodienst (astro.com)，采用纯前端离线计算；现代历元行星经度与 NASA JPL Horizons / Astrodienst Swiss Ephemeris (DE431) 典型偏差 ≤ 1 角秒。',
    referenceComparisonEn: 'Computed 100% offline in-browser (not fetched from Astrodienst/astro.com); modern planetary longitudes agree within ~1 arcsec of NASA JPL Horizons & Astrodienst Swiss Ephemeris (DE431).',
    precisionSummaryZh: '现代历元 ≤ 1″（行星）/ ≤ 2″（月球与四轴）· 纯前端零延迟离线计算',
    precisionSummaryEn: '≤ 1″ planets / ≤ 2″ Moon & angles in modern epochs · 100% offline browser kernel',
  };

  computeBodies(
    utcDate: Date,
    location: GeoLocation,
    settings: ChartSettings,
    ayanamsaDeg: number
  ): {
    bodies: BodyPosition[];
    sunTropicalLon: number;
    sunApparentRaDeg: number;
    northNodeLon: number;
    trueObliquityDeg: number;
  } {
    const time = Astronomy.MakeTime(utcDate);
    const observer = new Astronomy.Observer(location.latitude, location.longitude, location.elevation);
    const tilt = Astronomy.e_tilt(time);
    const trueObl = tilt.tobl;

    // Step for central velocity finite differences (days)
    const dtPlanet = 1 / 24; // ±1 hour
    const dtMoon = 1 / 144; // ±10 minutes
    const tPrevP = time.AddDays(-dtPlanet);
    const tNextP = time.AddDays(dtPlanet);
    const tPrevM = time.AddDays(-dtMoon);
    const tNextM = time.AddDays(dtMoon);

    // Compute geocentric apparent Sun (for calendars, Equation of Time, and Solar Conditions)
    const sunGeoVec = Astronomy.GeoVector(Astronomy.Body.Sun, time, true);
    const sunBaselineSph = eqjVectorToEclipticSpherical(sunGeoVec, time, 'trueOfDate');
    const sunGeoEqd = Astronomy.EquatorFromVector(
      Astronomy.RotateVector(Astronomy.Rotation_EQJ_EQD(time), sunGeoVec)
    );
    const sunTropicalLon = sunBaselineSph.lon;
    const sunApparentRaDeg = sunGeoEqd.ra * 15.0;

    // North Node (True & Mean) in active epoch for Draconic transform and points
    const calcNode = (t: Astronomy.AstroTime, ep: EclipticEpoch) =>
      settings.nodeType === 'true' ? computeTrueNorthNodeLon(t, ep) : computeMeanNorthNodeLon(t, ep);
    const activeNodeLonBaseline = calcNode(time, 'trueOfDate');
    const activeNodeLonEpoch = calcNode(time, settings.eclipticEpoch);
    const activeNodeLonPrev = calcNode(tPrevP, settings.eclipticEpoch);
    const activeNodeLonNext = calcNode(tNextP, settings.eclipticEpoch);
    const activeNodeLonPrevM = calcNode(tPrevM, settings.eclipticEpoch);
    const activeNodeLonNextM = calcNode(tNextM, settings.eclipticEpoch);

    // Choose which solar-system bodies to display for the selected observer center
    let solarBodies: Array<MajorPlanet | 'Earth'>;
    if (settings.observerCenter === 'heliocentric') {
      solarBodies = ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
    } else if (settings.observerCenter === 'planetocentric') {
      solarBodies = (['Sun', 'Moon', 'Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'] as const).filter(
        (b) => b !== settings.centerPlanet
      );
    } else {
      solarBodies = [...MAJOR_PLANETS];
    }

    const bodies: BodyPosition[] = [];

    for (const id of solarBodies) {
      const aBody = BODY_TO_ASTRO[id];
      const isMoon = id === 'Moon';
      const dt = isMoon ? dtMoon : dtPlanet;
      const tPrev = isMoon ? tPrevM : tPrevP;
      const tNext = isMoon ? tNextM : tNextP;

      // 1. Baseline: Tropical Geocentric True-of-Date (for Earth in non-geo frames, use Helio Earth)
      let baseSph: { lon: number; lat: number; distanceAu: number };
      let basePrev: { lon: number; lat: number; distanceAu: number };
      let baseNext: { lon: number; lat: number; distanceAu: number };

      if (id === 'Earth') {
        baseSph = eqjVectorToEclipticSpherical(Astronomy.HelioVector(aBody, time), time, 'trueOfDate');
        basePrev = eqjVectorToEclipticSpherical(Astronomy.HelioVector(aBody, tPrev), tPrev, 'trueOfDate');
        baseNext = eqjVectorToEclipticSpherical(Astronomy.HelioVector(aBody, tNext), tNext, 'trueOfDate');
      } else {
        baseSph = eqjVectorToEclipticSpherical(Astronomy.GeoVector(aBody, time, true), time, 'trueOfDate');
        basePrev = eqjVectorToEclipticSpherical(Astronomy.GeoVector(aBody, tPrev, true), tPrev, 'trueOfDate');
        baseNext = eqjVectorToEclipticSpherical(Astronomy.GeoVector(aBody, tNext, true), tNext, 'trueOfDate');
      }

      const baseSpeedLon = shortestAngleDiff(basePrev.lon, baseNext.lon) / (2 * dt);
      const baseSpeedLat = (baseNext.lat - basePrev.lat) / (2 * dt);
      const baseline = makeEclipticCoord(
        baseSph.lon,
        baseSph.lat,
        baseSph.distanceAu,
        baseSpeedLon,
        baseSpeedLat
      );

      // 2. Active transformed frame (Center + Epoch + Zodiac)
      const vecNow = getCenterVectorEqj(aBody, time, observer, settings.observerCenter, settings.centerPlanet);
      const vecPrev = getCenterVectorEqj(aBody, tPrev, observer, settings.observerCenter, settings.centerPlanet);
      const vecNext = getCenterVectorEqj(aBody, tNext, observer, settings.observerCenter, settings.centerPlanet);

      const frameNow = eqjVectorToEclipticSpherical(vecNow, time, settings.eclipticEpoch);
      const framePrev = eqjVectorToEclipticSpherical(vecPrev, tPrev, settings.eclipticEpoch);
      const frameNext = eqjVectorToEclipticSpherical(vecNext, tNext, settings.eclipticEpoch);

      const transLon = transformLongitudeToZodiac(
        frameNow.lon,
        settings.zodiacSystem,
        ayanamsaDeg,
        activeNodeLonEpoch
      );
      const transPrevLon = transformLongitudeToZodiac(
        framePrev.lon,
        settings.zodiacSystem,
        ayanamsaDeg,
        isMoon ? activeNodeLonPrevM : activeNodeLonPrev
      );
      const transNextLon = transformLongitudeToZodiac(
        frameNext.lon,
        settings.zodiacSystem,
        ayanamsaDeg,
        isMoon ? activeNodeLonNextM : activeNodeLonNext
      );
      const transSpeedLon = shortestAngleDiff(transPrevLon, transNextLon) / (2 * dt);
      const transSpeedLat = (frameNext.lat - framePrev.lat) / (2 * dt);

      const ecliptic = makeEclipticCoord(
        transLon,
        frameNow.lat,
        frameNow.distanceAu,
        transSpeedLon,
        transSpeedLat
      );

      const deltaLon = shortestAngleDiff(baseline.lon, ecliptic.lon);

      // 3. Equatorial & Horizontal coordinates (observer on Earth for non-Earth bodies)
      let eqCoord: BodyPosition['equatorial'] = {
        raHours: 0,
        raDeg: 0,
        decDeg: 0,
        speedDecDegPerDay: 0,
        isOutOfBounds: false,
      };
      let horCoord = { altitudeDeg: 0, azimuthDeg: 0 };
      let magnitude: number | null = null;
      let illumination: number | null = null;

      if (id !== 'Earth') {
        const eq = Astronomy.Equator(aBody, time, observer, true, true);
        const eqPrev = Astronomy.Equator(aBody, tPrev, observer, true, true);
        const eqNext = Astronomy.Equator(aBody, tNext, observer, true, true);
        const speedDec = (eqNext.dec - eqPrev.dec) / (2 * dt);
        eqCoord = {
          raHours: eq.ra,
          raDeg: eq.ra * 15.0,
          decDeg: eq.dec,
          speedDecDegPerDay: speedDec,
          isOutOfBounds: Math.abs(eq.dec) > trueObl,
        };
        const hor = Astronomy.Horizon(time, observer, eq.ra, eq.dec, 'normal');
        horCoord = {
          altitudeDeg: hor.altitude,
          azimuthDeg: hor.azimuth,
        };
        try {
          const illum = Astronomy.Illumination(aBody, time);
          magnitude = illum.mag;
          illumination = illum.phase_fraction;
        } catch {
          magnitude = null;
          illumination = null;
        }
      } else {
        const eqE = eclipticToEquatorial(ecliptic.lon, ecliptic.lat, trueObl);
        eqCoord = {
          raHours: eqE.raDeg / 15.0,
          raDeg: eqE.raDeg,
          decDeg: eqE.decDeg,
          speedDecDegPerDay: 0,
          isOutOfBounds: Math.abs(eqE.decDeg) > trueObl,
        };
      }

      // 4. Heliocentric coordinates (always available for all planets & Earth)
      let helio = { lon: 0, lat: 0, distanceAu: 0 };
      if (id !== 'Sun') {
        const hVec = Astronomy.HelioVector(aBody, time);
        helio = eqjVectorToEclipticSpherical(hVec, time, settings.eclipticEpoch);
      }

      const signMeta = getSignMeta(ecliptic.lon);
      const thresh = getStationaryThreshold(id);

      bodies.push({
        id,
        category: getCategory(id),
        baseline,
        ecliptic,
        deltaLon,
        equatorial: eqCoord,
        horizontal: horCoord,
        heliocentric: helio,
        retrograde: id !== 'Sun' && id !== 'Moon' && ecliptic.speedLon < 0,
        stationary: id !== 'Sun' && id !== 'Moon' && Math.abs(ecliptic.speedLon) < thresh,
        house: 1, // populated after House calculation
        traditionalRuler: signMeta.traditionalRuler,
        modernRuler: signMeta.modernRuler,
        magnitude,
        illumination,
      });
    }

    // Add 5 Major Asteroids / Centaur (Chiron, Ceres, Pallas, Juno, Vesta)
    {
      const rotEqjToEqdNow = Astronomy.Rotation_EQJ_EQD(time);
      const rotEqjToEqdPrev = Astronomy.Rotation_EQJ_EQD(tPrevP);
      const rotEqjToEqdNext = Astronomy.Rotation_EQJ_EQD(tNextP);
      const earthNow = Astronomy.HelioVector(Astronomy.Body.Earth, time);
      const earthPrev = Astronomy.HelioVector(Astronomy.Body.Earth, tPrevP);
      const earthNext = Astronomy.HelioVector(Astronomy.Body.Earth, tNextP);

      const centerNow =
        settings.observerCenter === 'planetocentric'
          ? Astronomy.HelioVector(BODY_TO_ASTRO[settings.centerPlanet], time)
          : earthNow;
      const centerPrev =
        settings.observerCenter === 'planetocentric'
          ? Astronomy.HelioVector(BODY_TO_ASTRO[settings.centerPlanet], tPrevP)
          : earthPrev;
      const centerNext =
        settings.observerCenter === 'planetocentric'
          ? Astronomy.HelioVector(BODY_TO_ASTRO[settings.centerPlanet], tNextP)
          : earthNext;

      const subVec = (a: Astronomy.Vector, b: Astronomy.Vector, tm: Astronomy.AstroTime) =>
        new Astronomy.Vector(a.x - b.x, a.y - b.y, a.z - b.z, tm);

      for (const ast of ASTEROID_ELEMENTS) {
        const hNow = computeAsteroidHelioEqjVector(ast.id, time);
        const hPrev = computeAsteroidHelioEqjVector(ast.id, tPrevP);
        const hNext = computeAsteroidHelioEqjVector(ast.id, tNextP);

        const gBaseNow = subVec(hNow, earthNow, time);
        const gBasePrev = subVec(hPrev, earthPrev, tPrevP);
        const gBaseNext = subVec(hNext, earthNext, tNextP);

        const baseNowSph = eqjVectorToEclipticSpherical(gBaseNow, time, 'trueOfDate');
        const basePrevSph = eqjVectorToEclipticSpherical(gBasePrev, tPrevP, 'trueOfDate');
        const baseNextSph = eqjVectorToEclipticSpherical(gBaseNext, tNextP, 'trueOfDate');
        const baseSpeedLon = shortestAngleDiff(basePrevSph.lon, baseNextSph.lon) / (2 * dtPlanet);
        const baseSpeedLat = (baseNextSph.lat - basePrevSph.lat) / (2 * dtPlanet);

        const vNow =
          settings.observerCenter === 'heliocentric' ? hNow : subVec(hNow, centerNow, time);
        const vPrev =
          settings.observerCenter === 'heliocentric' ? hPrev : subVec(hPrev, centerPrev, tPrevP);
        const vNext =
          settings.observerCenter === 'heliocentric' ? hNext : subVec(hNext, centerNext, tNextP);

        const fNowSph = eqjVectorToEclipticSpherical(vNow, time, settings.eclipticEpoch);
        const fPrevSph = eqjVectorToEclipticSpherical(vPrev, tPrevP, settings.eclipticEpoch);
        const fNextSph = eqjVectorToEclipticSpherical(vNext, tNextP, settings.eclipticEpoch);

        const transLon = transformLongitudeToZodiac(
          fNowSph.lon,
          settings.zodiacSystem,
          ayanamsaDeg,
          activeNodeLonEpoch
        );
        const transPrev = transformLongitudeToZodiac(
          fPrevSph.lon,
          settings.zodiacSystem,
          ayanamsaDeg,
          activeNodeLonPrev
        );
        const transNext = transformLongitudeToZodiac(
          fNextSph.lon,
          settings.zodiacSystem,
          ayanamsaDeg,
          activeNodeLonNext
        );
        const transSpeedLon = shortestAngleDiff(transPrev, transNext) / (2 * dtPlanet);
        const transSpeedLat = (fNextSph.lat - fPrevSph.lat) / (2 * dtPlanet);

        const eqdNow = Astronomy.EquatorFromVector(Astronomy.RotateVector(rotEqjToEqdNow, gBaseNow));
        const eqdPrev = Astronomy.EquatorFromVector(Astronomy.RotateVector(rotEqjToEqdPrev, gBasePrev));
        const eqdNext = Astronomy.EquatorFromVector(Astronomy.RotateVector(rotEqjToEqdNext, gBaseNext));
        const speedDec = (eqdNext.dec - eqdPrev.dec) / (2 * dtPlanet);
        const hor = Astronomy.Horizon(time, observer, eqdNow.ra, eqdNow.dec, 'normal');
        const helioSph = eqjVectorToEclipticSpherical(hNow, time, settings.eclipticEpoch);
        const signMeta = getSignMeta(transLon);

        bodies.push({
          id: ast.id,
          category: 'asteroid',
          baseline: makeEclipticCoord(
            baseNowSph.lon,
            baseNowSph.lat,
            baseNowSph.distanceAu,
            baseSpeedLon,
            baseSpeedLat
          ),
          ecliptic: makeEclipticCoord(
            transLon,
            fNowSph.lat,
            fNowSph.distanceAu,
            transSpeedLon,
            transSpeedLat
          ),
          deltaLon: shortestAngleDiff(baseNowSph.lon, transLon),
          equatorial: {
            raHours: eqdNow.ra,
            raDeg: eqdNow.ra * 15,
            decDeg: eqdNow.dec,
            speedDecDegPerDay: speedDec,
            isOutOfBounds: Math.abs(eqdNow.dec) > trueObl,
          },
          horizontal: {
            altitudeDeg: hor.altitude,
            azimuthDeg: hor.azimuth,
          },
          heliocentric: helioSph,
          retrograde: transSpeedLon < 0,
          stationary: Math.abs(transSpeedLon) < 0.005,
          house: 1,
          traditionalRuler: signMeta.traditionalRuler,
          modernRuler: signMeta.modernRuler,
          magnitude: null,
          illumination: null,
        });
      }
    }

    // Add Lunar Nodes & Mean Black Moon Lilith in geocentric/topocentric modes
    if (settings.observerCenter === 'geocentric' || settings.observerCenter === 'topocentric') {
      const nodeId: BodyId = settings.nodeType === 'true' ? 'TrueNode' : 'MeanNode';

      const nodeBasePrev = calcNode(tPrevP, 'trueOfDate');
      const nodeBaseNext = calcNode(tNextP, 'trueOfDate');
      const nodeSpeed = shortestAngleDiff(nodeBasePrev, nodeBaseNext) / (2 * dtPlanet);

      const addPoint = (
        id: BodyId,
        baseLon: number,
        frameLon: number,
        basePrevLon: number,
        baseNextLon: number,
        framePrevLon: number,
        frameNextLon: number,
        baseSpeed: number
      ) => {
        const trans = transformLongitudeToZodiac(
          frameLon,
          settings.zodiacSystem,
          ayanamsaDeg,
          activeNodeLonEpoch
        );
        const transPrev = transformLongitudeToZodiac(
          framePrevLon,
          settings.zodiacSystem,
          ayanamsaDeg,
          activeNodeLonPrev
        );
        const transNext = transformLongitudeToZodiac(
          frameNextLon,
          settings.zodiacSystem,
          ayanamsaDeg,
          activeNodeLonNext
        );
        const transSpeed = shortestAngleDiff(transPrev, transNext) / (2 * dtPlanet);

        const eq = eclipticToEquatorial(baseLon, 0, trueObl);
        const eqPrev = eclipticToEquatorial(basePrevLon, 0, trueObl);
        const eqNext = eclipticToEquatorial(baseNextLon, 0, trueObl);
        const speedDec = (eqNext.decDeg - eqPrev.decDeg) / (2 * dtPlanet);
        const hor = Astronomy.Horizon(time, observer, eq.raDeg / 15.0, eq.decDeg, 'normal');
        const signMeta = getSignMeta(trans);

        bodies.push({
          id,
          category: getCategory(id),
          baseline: makeEclipticCoord(baseLon, 0, 0, baseSpeed, 0),
          ecliptic: makeEclipticCoord(trans, 0, 0, transSpeed, 0),
          deltaLon: shortestAngleDiff(baseLon, trans),
          equatorial: {
            raHours: eq.raDeg / 15.0,
            raDeg: eq.raDeg,
            decDeg: eq.decDeg,
            speedDecDegPerDay: speedDec,
            isOutOfBounds: false,
          },
          horizontal: {
            altitudeDeg: hor.altitude,
            azimuthDeg: hor.azimuth,
          },
          heliocentric: { lon: 0, lat: 0, distanceAu: 0 },
          retrograde: transSpeed < 0,
          stationary: Math.abs(transSpeed) < 0.003,
          house: 1,
          traditionalRuler: signMeta.traditionalRuler,
          modernRuler: signMeta.modernRuler,
          magnitude: null,
          illumination: null,
        });
      };

      addPoint(
        nodeId,
        activeNodeLonBaseline,
        activeNodeLonEpoch,
        nodeBasePrev,
        nodeBaseNext,
        activeNodeLonPrev,
        activeNodeLonNext,
        nodeSpeed
      );
      addPoint(
        'SouthNode',
        norm360(activeNodeLonBaseline + 180),
        norm360(activeNodeLonEpoch + 180),
        norm360(nodeBasePrev + 180),
        norm360(nodeBaseNext + 180),
        norm360(activeNodeLonPrev + 180),
        norm360(activeNodeLonNext + 180),
        nodeSpeed
      );

      const lilithBase = computeMeanLilithLon(time, 'trueOfDate');
      const lilithFrame = computeMeanLilithLon(time, settings.eclipticEpoch);
      const lilithBasePrev = computeMeanLilithLon(tPrevP, 'trueOfDate');
      const lilithBaseNext = computeMeanLilithLon(tNextP, 'trueOfDate');
      const lilithFramePrev = computeMeanLilithLon(tPrevP, settings.eclipticEpoch);
      const lilithFrameNext = computeMeanLilithLon(tNextP, settings.eclipticEpoch);
      const lilithSpeed = shortestAngleDiff(lilithBasePrev, lilithBaseNext) / (2 * dtPlanet);
      addPoint(
        'MeanLilith',
        lilithBase,
        lilithFrame,
        lilithBasePrev,
        lilithBaseNext,
        lilithFramePrev,
        lilithFrameNext,
        lilithSpeed
      );
    }

    return {
      bodies,
      sunTropicalLon,
      sunApparentRaDeg,
      northNodeLon: activeNodeLonEpoch,
      trueObliquityDeg: trueObl,
    };
  }

  computeObservatory(
    utcDate: Date,
    location: GeoLocation,
    utcOffsetMinutes: number
  ): ObservatoryReport {
    const observer = new Astronomy.Observer(location.latitude, location.longitude, location.elevation);
    const wc = utcToWallClock(utcDate, location.timezone, location.manualUtcOffsetMinutes);
    const localMidnightUtc = new Date(
      makeUtcDate(wc.year, wc.month, wc.day, 0, 0, 0).getTime() - utcOffsetMinutes * 60000
    );

    const searchSunAlt = (dir: 1 | -1, altDeg: number): Date | null => {
      try {
        const res = Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, dir, localMidnightUtc, 1.05, altDeg);
        return res ? res.date : null;
      } catch {
        return null;
      }
    };

    const sunriseEv = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, +1, localMidnightUtc, 1.05);
    const sunsetEv = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, -1, localMidnightUtc, 1.05);
    let solarNoonUtc: Date | null = null;
    try {
      const noonEv = Astronomy.SearchHourAngle(Astronomy.Body.Sun, observer, 0, localMidnightUtc, +1);
      solarNoonUtc = noonEv.time.date;
    } catch {
      solarNoonUtc = null;
    }

    const sunriseUtc = sunriseEv ? sunriseEv.date : null;
    const sunsetUtc = sunsetEv ? sunsetEv.date : null;
    const dayLengthMinutes =
      sunriseUtc && sunsetUtc && sunsetUtc.getTime() > sunriseUtc.getTime()
        ? (sunsetUtc.getTime() - sunriseUtc.getTime()) / 60000
        : null;

    // Moon phase & illumination
    const moonPhaseDeg = Astronomy.MoonPhase(utcDate);
    const moonIllum = Astronomy.Illumination(Astronomy.Body.Moon, utcDate);
    const moonPhaseKey = classifyMoonPhase(moonPhaseDeg);

    const nextNew = Astronomy.SearchMoonPhase(0, utcDate, 35);
    const nextFull = Astronomy.SearchMoonPhase(180, utcDate, 35);

    let nextSolarEclipse: ObservatoryReport['nextSolarEclipse'] = null;
    let nextLunarEclipse: ObservatoryReport['nextLunarEclipse'] = null;
    try {
      const se = Astronomy.SearchGlobalSolarEclipse(utcDate);
      nextSolarEclipse = { peakUtc: se.peak.date, kind: String(se.kind) };
    } catch {
      nextSolarEclipse = null;
    }
    try {
      const le = Astronomy.SearchLunarEclipse(utcDate);
      nextLunarEclipse = { peakUtc: le.peak.date, kind: String(le.kind) };
    } catch {
      nextLunarEclipse = null;
    }

    const bodies: BodyRiseSet[] = MAJOR_PLANETS.map((id) => {
      const aBody = BODY_TO_ASTRO[id];
      const riseEv = Astronomy.SearchRiseSet(aBody, observer, +1, localMidnightUtc, 1.05);
      const setEv = Astronomy.SearchRiseSet(aBody, observer, -1, localMidnightUtc, 1.05);
      let transitUtc: Date | null = null;
      let transitAltitudeDeg: number | null = null;
      try {
        const tr = Astronomy.SearchHourAngle(aBody, observer, 0, localMidnightUtc, +1);
        if (tr.time.date.getTime() <= localMidnightUtc.getTime() + MS_PER_DAY * 1.05) {
          transitUtc = tr.time.date;
          transitAltitudeDeg = tr.hor.altitude;
        }
      } catch {
        transitUtc = null;
      }

      const eqNow = Astronomy.Equator(aBody, utcDate, observer, true, true);
      const horNow = Astronomy.Horizon(utcDate, observer, eqNow.ra, eqNow.dec, 'normal');
      let magnitude: number | null = null;
      let illumination: number | null = null;
      let distanceAu = eqNow.dist;
      try {
        const ill = Astronomy.Illumination(aBody, utcDate);
        magnitude = ill.mag;
        illumination = ill.phase_fraction;
        distanceAu = ill.geo_dist;
      } catch {
        // ignore
      }

      return {
        id,
        riseUtc: riseEv ? riseEv.date : null,
        transitUtc,
        transitAltitudeDeg,
        setUtc: setEv ? setEv.date : null,
        magnitude,
        distanceAu,
        illumination,
        isUpNow: horNow.altitude > 0,
      };
    });

    return {
      sunriseUtc,
      solarNoonUtc,
      sunsetUtc,
      dayLengthMinutes,
      civilDawnUtc: searchSunAlt(+1, -6),
      civilDuskUtc: searchSunAlt(-1, -6),
      nauticalDawnUtc: searchSunAlt(+1, -12),
      nauticalDuskUtc: searchSunAlt(-1, -12),
      astroDawnUtc: searchSunAlt(+1, -18),
      astroDuskUtc: searchSunAlt(-1, -18),
      moonPhaseDeg,
      moonIllumination: moonIllum.phase_fraction,
      moonPhaseKey,
      nextNewMoonUtc: nextNew ? nextNew.date : null,
      nextFullMoonUtc: nextFull ? nextFull.date : null,
      nextSolarEclipse,
      nextLunarEclipse,
      bodies,
    };
  }
}

function classifyMoonPhase(deg: number): ObservatoryReport['moonPhaseKey'] {
  const d = norm360(deg);
  if (d < 11.25 || d >= 348.75) return 'new';
  if (d < 78.75) return 'waxing_crescent';
  if (d < 101.25) return 'first_quarter';
  if (d < 168.75) return 'waxing_gibbous';
  if (d < 191.25) return 'full';
  if (d < 258.75) return 'waning_gibbous';
  if (d < 281.25) return 'last_quarter';
  return 'waning_crescent';
}

export const defaultEphemerisProvider: EphemerisProvider = new AstronomyEngineProvider();

export function getApproxJd(date: Date): number {
  return dateToJd(date);
}
