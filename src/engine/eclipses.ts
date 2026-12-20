import * as Astronomy from 'astronomy-engine';
import {
  ChartSettings,
  EclipseEvent,
  GeoLocation,
} from './types';
import { dateToJd, estimateDeltaT, MS_PER_DAY, norm360 } from './math';
import { computeAyanamsaDeg, getSignDegree, getSignIndex, transformLongitudeToZodiac } from './zodiac';
import { computeMeanNorthNodeLon, computeTrueNorthNodeLon } from './ephemeris';

function normalizeEclipseKind(raw: string): EclipseEvent['kind'] {
  const k = raw.toLowerCase();
  if (k.includes('total')) return 'total';
  if (k.includes('annular')) return 'annular';
  if (k.includes('penumbral')) return 'penumbral';
  return 'partial';
}

function getBodyEclipticLonAt(
  body: Astronomy.Body,
  peakDate: Date,
  settings: ChartSettings
): { tropicalLon: number; activeLon: number } {
  const time = Astronomy.MakeTime(peakDate);
  const vec = Astronomy.GeoVector(body, time, true);
  const vEct = Astronomy.RotateVector(Astronomy.Rotation_EQJ_ECT(time), vec);
  const tropicalLon = norm360(Astronomy.SphereFromVector(vEct).lon);

  let epochLon = tropicalLon;
  if (settings.eclipticEpoch === 'j2000') {
    const vJ = Astronomy.RotateVector(Astronomy.Rotation_EQJ_ECL(), vec);
    epochLon = norm360(Astronomy.SphereFromVector(vJ).lon);
  } else if (settings.eclipticEpoch === 'meanOfDate') {
    const tilt = Astronomy.e_tilt(time);
    epochLon = norm360(tropicalLon - tilt.dpsi / 3600.0);
  }

  const jd = dateToJd(peakDate);
  const yearDec = peakDate.getUTCFullYear() + (peakDate.getUTCMonth() * 30 + peakDate.getUTCDate()) / 365.25;
  const jde = jd + estimateDeltaT(yearDec) / 86400.0;
  const ayan =
    settings.zodiacSystem === 'sidereal'
      ? computeAyanamsaDeg(
          settings.ayanamsa,
          jde,
          settings.customAyanamsaDeg,
          settings.eclipticEpoch === 'trueOfDate'
        )
      : 0;
  const nodeLon =
    settings.zodiacSystem === 'draconic'
      ? settings.nodeType === 'true'
        ? computeTrueNorthNodeLon(time, settings.eclipticEpoch)
        : computeMeanNorthNodeLon(time, settings.eclipticEpoch)
      : 0;

  const activeLon = transformLongitudeToZodiac(epochLon, settings.zodiacSystem, ayan, nodeLon);
  return { tropicalLon, activeLon };
}

/**
 * Compute all global Solar & Lunar Eclipses in [startDate, endDate] with exact zodiac degrees
 * and local visibility / peak timing for the active observer location.
 */
export function computeEclipseSeries(
  startDate: Date,
  endDate: Date,
  location: GeoLocation,
  settings: ChartSettings
): EclipseEvent[] {
  const startMs = startDate.getTime();
  const endMs = endDate.getTime();
  if (endMs <= startMs) return [];

  const observer = new Astronomy.Observer(location.latitude, location.longitude, location.elevation);
  const events: EclipseEvent[] = [];

  // 1. Collect all Local Solar Eclipses visible at observer location in [start - 1d, end + 1d]
  const localSolarList: Astronomy.LocalSolarEclipseInfo[] = [];
  try {
    let locSe = Astronomy.SearchLocalSolarEclipse(new Date(startMs - MS_PER_DAY), observer);
    let safety = 0;
    while (locSe && locSe.peak.time.date.getTime() <= endMs + MS_PER_DAY && safety < 60) {
      localSolarList.push(locSe);
      locSe = Astronomy.NextLocalSolarEclipse(locSe.peak.time, observer);
      safety++;
    }
  } catch {
    // Ignore edge search errors at extreme dates
  }

  // 2. Collect all Global Solar Eclipses in [startDate, endDate]
  try {
    let se = Astronomy.SearchGlobalSolarEclipse(startDate);
    let safety = 0;
    while (se && se.peak.date.getTime() <= endMs && safety < 80) {
      const peakUtc = se.peak.date;
      if (peakUtc.getTime() >= startMs) {
        const { tropicalLon, activeLon } = getBodyEclipticLonAt(Astronomy.Body.Sun, peakUtc, settings);

        // Match against local solar eclipses (within ±12 hours of global peak)
        const localMatch = localSolarList.find(
          (l) => Math.abs(l.peak.time.date.getTime() - peakUtc.getTime()) < 12 * 3600 * 1000
        );

        let localDurationMin: number | null = null;
        if (localMatch) {
          if (localMatch.total_begin && localMatch.total_end) {
            localDurationMin =
              (localMatch.total_end.time.date.getTime() - localMatch.total_begin.time.date.getTime()) / 60000;
          } else {
            localDurationMin =
              (localMatch.partial_end.time.date.getTime() - localMatch.partial_begin.time.date.getTime()) / 60000;
          }
        }

        events.push({
          id: `solar-${peakUtc.toISOString()}`,
          category: 'solar',
          kind: normalizeEclipseKind(String(se.kind)),
          peakUtc,
          jd: dateToJd(peakUtc),
          eclipticLon: activeLon,
          tropicalLon,
          signIndex: getSignIndex(activeLon),
          signDeg: getSignDegree(activeLon),
          obscuration: se.obscuration ?? null,
          durationMinutes: localDurationMin,
          globalLat: se.latitude ?? null,
          globalLon: se.longitude ?? null,
          localVisible: Boolean(localMatch),
          localPeakUtc: localMatch ? localMatch.peak.time.date : null,
          localStartUtc: localMatch ? localMatch.partial_begin.time.date : null,
          localEndUtc: localMatch ? localMatch.partial_end.time.date : null,
          localAltitudeDeg: localMatch ? localMatch.peak.altitude : null,
          localObscuration: localMatch ? localMatch.obscuration : null,
        });
      }
      se = Astronomy.NextGlobalSolarEclipse(se.peak);
      safety++;
    }
  } catch {
    // ignore
  }

  // 3. Collect all Lunar Eclipses in [startDate, endDate]
  try {
    let le = Astronomy.SearchLunarEclipse(startDate);
    let safety = 0;
    while (le && le.peak.date.getTime() <= endMs && safety < 80) {
      const peakUtc = le.peak.date;
      if (peakUtc.getTime() >= startMs) {
        const { tropicalLon, activeLon } = getBodyEclipticLonAt(Astronomy.Body.Moon, peakUtc, settings);

        // Check Moon's altitude at observer location at peak
        const moonEq = Astronomy.Equator(Astronomy.Body.Moon, peakUtc, observer, true, true);
        const moonHor = Astronomy.Horizon(peakUtc, observer, moonEq.ra, moonEq.dec, 'normal');
        const localVisible = moonHor.altitude > -0.5;

        const kind = normalizeEclipseKind(String(le.kind));
        const durationMin =
          le.sd_total > 0
            ? le.sd_total * 2
            : le.sd_partial > 0
              ? le.sd_partial * 2
              : le.sd_penum > 0
                ? le.sd_penum * 2
                : null;

        const halfMs = (le.sd_partial > 0 ? le.sd_partial : le.sd_penum) * 60000;

        events.push({
          id: `lunar-${peakUtc.toISOString()}`,
          category: 'lunar',
          kind,
          peakUtc,
          jd: dateToJd(peakUtc),
          eclipticLon: activeLon,
          tropicalLon,
          signIndex: getSignIndex(activeLon),
          signDeg: getSignDegree(activeLon),
          obscuration: le.obscuration,
          durationMinutes: durationMin,
          globalLat: null,
          globalLon: null,
          localVisible,
          localPeakUtc: localVisible ? peakUtc : null,
          localStartUtc: localVisible && halfMs > 0 ? new Date(peakUtc.getTime() - halfMs) : null,
          localEndUtc: localVisible && halfMs > 0 ? new Date(peakUtc.getTime() + halfMs) : null,
          localAltitudeDeg: moonHor.altitude,
          localObscuration: localVisible ? le.obscuration : null,
        });
      }
      le = Astronomy.NextLunarEclipse(le.peak);
      safety++;
    }
  } catch {
    // ignore
  }

  return events.sort((a, b) => a.peakUtc.getTime() - b.peakUtc.getTime());
}

/** Find immediate previous and next Solar & Lunar Eclipses bracketing utcDate */
export function findBracketingEclipses(
  utcDate: Date,
  location: GeoLocation,
  settings: ChartSettings
): {
  prevSolar: EclipseEvent | null;
  nextSolar: EclipseEvent | null;
  prevLunar: EclipseEvent | null;
  nextLunar: EclipseEvent | null;
} {
  const t = utcDate.getTime();
  const windowStart = new Date(t - 400 * MS_PER_DAY);
  const windowEnd = new Date(t + 400 * MS_PER_DAY);
  const all = computeEclipseSeries(windowStart, windowEnd, location, settings);

  const solars = all.filter((e) => e.category === 'solar');
  const lunars = all.filter((e) => e.category === 'lunar');

  const prevSolar = [...solars].reverse().find((e) => e.peakUtc.getTime() < t - 60000) ?? null;
  const nextSolar = solars.find((e) => e.peakUtc.getTime() >= t - 60000) ?? null;
  const prevLunar = [...lunars].reverse().find((e) => e.peakUtc.getTime() < t - 60000) ?? null;
  const nextLunar = lunars.find((e) => e.peakUtc.getTime() >= t - 60000) ?? null;

  return { prevSolar, nextSolar, prevLunar, nextLunar };
}
