export const DEG2RAD = Math.PI / 180;
export const RAD2DEG = 180 / Math.PI;
export const J2000_JD = 2451545.0;
export const MS_PER_DAY = 86400000;

export function norm360(deg: number): number {
  const r = deg % 360;
  return r < 0 ? r + 360 : r === 0 ? 0 : r;
}

export function norm180(deg: number): number {
  let r = norm360(deg);
  if (r > 180) r -= 360;
  return r === 0 ? 0 : r;
}

export function norm24(hours: number): number {
  const r = hours % 24;
  return r < 0 ? r + 24 : r === 0 ? 0 : r;
}

/** Signed shortest angle from a to b in (-180, +180] */
export function shortestAngleDiff(fromDeg: number, toDeg: number): number {
  return norm180(toDeg - fromDeg);
}

/** Unsigned angular separation in [0, 180] */
export function angularSeparation(aDeg: number, bDeg: number): number {
  return Math.abs(shortestAngleDiff(aDeg, bDeg));
}

export function degToRad(deg: number): number {
  return deg * DEG2RAD;
}

export function radToDeg(rad: number): number {
  return rad * RAD2DEG;
}

export function sinD(deg: number): number {
  return Math.sin(deg * DEG2RAD);
}

export function cosD(deg: number): number {
  return Math.cos(deg * DEG2RAD);
}

export function tanD(deg: number): number {
  return Math.tan(deg * DEG2RAD);
}

export function asinD(x: number): number {
  return Math.asin(Math.max(-1, Math.min(1, x))) * RAD2DEG;
}

export function acosD(x: number): number {
  return Math.acos(Math.max(-1, Math.min(1, x))) * RAD2DEG;
}

export function atan2D(y: number, x: number): number {
  return Math.atan2(y, x) * RAD2DEG;
}

/** Convert JavaScript Date (UTC) to Julian Day (UT) */
export function dateToJd(date: Date): number {
  return date.getTime() / MS_PER_DAY + 2440587.5;
}

/** Convert Julian Day (UT) to JavaScript Date (UTC) */
export function jdToDate(jd: number): Date {
  return new Date((jd - 2440587.5) * MS_PER_DAY);
}

/** Modified Julian Date */
export function jdToMjd(jd: number): number {
  return jd - 2400000.5;
}

/**
 * Estimate Delta T (TT - UT) in seconds (Espenak & Meeus polynomials).
 */
export function estimateDeltaT(yearDecimal: number): number {
  const y = yearDecimal;
  if (y >= 2005 && y < 2050) {
    const t = y - 2000;
    return 62.92 + 0.32217 * t + 0.005589 * t * t;
  }
  if (y >= 1986 && y < 2005) {
    const t = y - 2000;
    return 63.86 + 0.3345 * t - 0.060374 * t * t + 0.0017275 * t ** 3 + 0.000651814 * t ** 4 + 0.00002373599 * t ** 5;
  }
  if (y >= 1961 && y < 1986) {
    const t = y - 1975;
    return 45.45 + 1.067 * t - (t * t) / 260 - (t ** 3) / 718;
  }
  if (y >= 1900 && y < 1961) {
    const t = y - 1900;
    return -2.79 + 1.494119 * t - 0.0598939 * t * t + 0.0061966 * t ** 3 - 0.000197 * t ** 4;
  }
  if (y >= 2050 && y <= 2150) {
    return -20 + 32 * ((y - 1820) / 100) ** 2 - 0.5628 * (2150 - y);
  }
  const u = (y - 1820) / 100;
  return -20 + 32 * u * u;
}

export function julianCenturies(jd: number): number {
  return (jd - J2000_JD) / 36525.0;
}

/**
 * Mean obliquity of the ecliptic (Meeus Ch. 22 / Laskar 1986), degrees.
 */
export function meanObliquityDeg(jde: number): number {
  const U = (jde - J2000_JD) / 3652500.0; // Julian 10,000 years
  const arcsec =
    84381.448 -
    4680.93 * U -
    1.55 * U ** 2 +
    1999.25 * U ** 3 -
    51.38 * U ** 4 -
    249.67 * U ** 5 -
    39.05 * U ** 6 +
    7.12 * U ** 7 +
    27.87 * U ** 8 +
    5.79 * U ** 9 +
    2.45 * U ** 10;
  return arcsec / 3600.0;
}

/**
 * Nutation in longitude (deltaPsi, arcsec) and obliquity (deltaEps, arcsec).
 * Meeus Ch. 22 (primary IAU 1980 terms, accurate to ~0.5").
 */
export function nutationArcsec(jde: number): { deltaPsi: number; deltaEps: number } {
  const T = julianCenturies(jde);
  const T2 = T * T;
  const T3 = T2 * T;

  // Mean elongation of Moon from Sun
  const D = norm360(297.85036 + 445267.11148 * T - 0.0019142 * T2 + T3 / 189474);
  // Mean anomaly of Sun
  const M = norm360(357.52772 + 35999.05034 * T - 0.0001603 * T2 - T3 / 300000);
  // Mean anomaly of Moon
  const Mp = norm360(134.96298 + 477198.867398 * T + 0.0086972 * T2 + T3 / 56250);
  // Moon's argument of latitude
  const F = norm360(93.27191 + 483202.017538 * T - 0.0036825 * T2 + T3 / 327270);
  // Longitude of ascending node of Moon's mean orbit
  const Om = norm360(125.04452 - 1934.136261 * T + 0.0020708 * T2 + T3 / 450000);

  const terms: Array<[number, number, number, number, number, number, number, number, number]> = [
    [0, 0, 0, 0, 1, -171996, -174.2, 92025, 8.9],
    [-2, 0, 0, 2, 2, -13187, -1.6, 5736, -3.1],
    [0, 0, 0, 2, 2, -2274, -0.2, 977, -0.5],
    [0, 0, 0, 0, 2, 2062, 0.2, -895, 0.5],
    [0, 1, 0, 0, 0, 1426, -3.4, 54, -0.1],
    [0, 0, 1, 0, 0, 712, 0.1, -7, 0],
    [-2, 1, 0, 2, 2, -517, 1.2, 224, -0.6],
    [0, 0, 0, 2, 1, -386, -0.4, 200, 0],
    [0, 0, 1, 2, 2, -301, 0, 129, -0.1],
    [-2, -1, 0, 2, 2, 217, -0.5, -95, 0.3],
    [-2, 0, 1, 0, 0, -158, 0, 0, 0],
    [-2, 0, 0, 2, 1, 129, 0.1, -70, 0],
    [0, 0, -1, 2, 2, 123, 0, -53, 0],
    [2, 0, 0, 0, 0, 63, 0, 0, 0],
    [0, 0, 1, 0, 1, 63, 0.1, -33, 0],
    [2, 0, -1, 2, 2, -59, 0, 26, 0],
    [0, 0, -1, 0, 1, -58, -0.1, 32, 0],
    [0, 0, 1, 2, 1, -51, 0, 27, 0],
    [-2, 0, 2, 0, 0, 48, 0, 0, 0],
    [0, 0, -2, 2, 1, 46, 0, -24, 0],
  ];

  let dPsi = 0;
  let dEps = 0;
  for (const [cD, cM, cMp, cF, cOm, s0, s1, c0, c1] of terms) {
    const arg = cD * D + cM * M + cMp * Mp + cF * F + cOm * Om;
    dPsi += (s0 + s1 * T) * sinD(arg);
    dEps += (c0 + c1 * T) * cosD(arg);
  }

  return {
    deltaPsi: dPsi * 0.0001,
    deltaEps: dEps * 0.0001,
  };
}

export function trueObliquityDeg(jde: number): number {
  const mean = meanObliquityDeg(jde);
  const { deltaEps } = nutationArcsec(jde);
  return mean + deltaEps / 3600.0;
}

/**
 * Greenwich Mean Sidereal Time (GMST) in hours [0, 24).
 * IAU 1982 / Meeus Ch. 12.
 */
export function gmstHours(jdUt: number): number {
  const T = (jdUt - J2000_JD) / 36525.0;
  const theta0 =
    280.46061837 +
    360.98564736629 * (jdUt - J2000_JD) +
    0.000387933 * T * T -
    (T * T * T) / 38710000.0;
  return norm360(theta0) / 15.0;
}

/**
 * Greenwich Apparent Sidereal Time (GAST) in hours [0, 24).
 */
export function gastHours(jdUt: number, jde: number): number {
  const gmst = gmstHours(jdUt);
  const { deltaPsi } = nutationArcsec(jde);
  const eps = trueObliquityDeg(jde);
  const eqEquinoxHours = (deltaPsi * cosD(eps)) / 3600.0 / 15.0;
  return norm24(gmst + eqEquinoxHours);
}

/**
 * Convert equatorial coordinates (RA deg, Dec deg) to ecliptic (lon deg, lat deg).
 */
export function equatorialToEcliptic(
  raDeg: number,
  decDeg: number,
  obliquityDeg: number
): { lon: number; lat: number } {
  const sinLon = sinD(raDeg) * cosD(obliquityDeg) + tanD(decDeg) * sinD(obliquityDeg);
  const cosLon = cosD(raDeg);
  const lon = norm360(atan2D(sinLon, cosLon));
  const sinLat = sinD(decDeg) * cosD(obliquityDeg) - cosD(decDeg) * sinD(obliquityDeg) * sinD(raDeg);
  const lat = asinD(sinLat);
  return { lon, lat };
}

/**
 * Convert ecliptic coordinates (lon deg, lat deg) to equatorial (RA deg, Dec deg).
 */
export function eclipticToEquatorial(
  lonDeg: number,
  latDeg: number,
  obliquityDeg: number
): { raDeg: number; decDeg: number } {
  const sinRa = sinD(lonDeg) * cosD(obliquityDeg) - tanD(latDeg) * sinD(obliquityDeg);
  const cosRa = cosD(lonDeg);
  const raDeg = norm360(atan2D(sinRa, cosRa));
  const sinDec = sinD(latDeg) * cosD(obliquityDeg) + cosD(latDeg) * sinD(obliquityDeg) * sinD(lonDeg);
  const decDeg = asinD(sinDec);
  return { raDeg, decDeg };
}

/**
 * Precess a J2000 equatorial unit/position vector (x, y, z) to Mean Equatorial of Date (IAU 1976 / Lieske).
 */
export function precessJ2000EquatorialVector(
  v: { x: number; y: number; z: number },
  jde: number
): { x: number; y: number; z: number } {
  const T = julianCenturies(jde);
  const T2 = T * T;
  const T3 = T2 * T;
  const zeta = (2306.2181 * T + 0.30188 * T2 + 0.017998 * T3) / 3600.0;
  const z = (2306.2181 * T + 1.09468 * T2 + 0.018203 * T3) / 3600.0;
  const theta = (2004.3109 * T - 0.42665 * T2 - 0.041833 * T3) / 3600.0;

  const cz = cosD(z);
  const sz = sinD(z);
  const cth = cosD(theta);
  const sth = sinD(theta);
  const czeta = cosD(zeta);
  const szeta = sinD(zeta);

  const m00 = cz * cth * czeta - sz * szeta;
  const m01 = -cz * cth * szeta - sz * czeta;
  const m02 = -cz * sth;

  const m10 = sz * cth * czeta + cz * szeta;
  const m11 = -sz * cth * szeta + cz * czeta;
  const m12 = -sz * sth;

  const m20 = sth * czeta;
  const m21 = -sth * szeta;
  const m22 = cth;

  return {
    x: m00 * v.x + m01 * v.y + m02 * v.z,
    y: m10 * v.x + m11 * v.y + m12 * v.z,
    z: m20 * v.x + m21 * v.y + m22 * v.z,
  };
}

/**
 * Convert an equatorial Cartesian vector (x, y, z) to spherical ecliptic coordinates (lon, lat, distance).
 */
export function equatorialVectorToEcliptic(
  v: { x: number; y: number; z: number },
  obliquityDeg: number
): { lon: number; lat: number; distanceAu: number } {
  const dist = Math.hypot(v.x, v.y, v.z);
  if (dist === 0) {
    return { lon: 0, lat: 0, distanceAu: 0 };
  }
  const cosE = cosD(obliquityDeg);
  const sinE = sinD(obliquityDeg);
  const xe = v.x;
  const ye = v.y * cosE + v.z * sinE;
  const ze = -v.y * sinE + v.z * cosE;
  const lon = norm360(atan2D(ye, xe));
  const lat = asinD(ze / dist);
  return { lon, lat, distanceAu: dist };
}

/**
 * Compute Equation of Time in minutes (True Solar Time - Mean Solar Time).
 * Uses apparent Sun RA vs Mean Sun longitude (Meeus Ch. 28).
 */
export function equationOfTimeMinutes(jde: number, apparentSunRaDeg: number): number {
  const tau = (jde - J2000_JD) / 365250.0; // Julian millennia
  const L0 = norm360(
    280.4664567 +
      360007.6982779 * tau +
      0.03032028 * tau ** 2 +
      tau ** 3 / 49931 -
      tau ** 4 / 15300 -
      tau ** 5 / 2000000
  );
  const { deltaPsi } = nutationArcsec(jde);
  const eps = trueObliquityDeg(jde);
  // E = L0 - 0.0057183 - alpha + deltaPsi * cos(eps)
  const diffDeg = norm180(L0 - 0.0057183 - apparentSunRaDeg + (deltaPsi / 3600.0) * cosD(eps));
  return diffDeg * 4.0; // 1 deg = 4 minutes
}

/**
 * Compute IANA timezone offset in minutes (East positive, e.g. Asia/Shanghai -> +480)
 * for a given UTC Date. Completely offline using Intl.DateTimeFormat.
 */
export function getTimezoneOffsetMinutes(date: Date, timeZone: string): number {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour12: false,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const parts = formatter.formatToParts(date);
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? '0');
    let hour = get('hour');
    if (hour === 24) hour = 0;
    const asUtc = makeUtcDate(get('year'), get('month'), get('day'), hour, get('minute'), get('second')).getTime();
    const utcTrunc = Math.floor(date.getTime() / 1000) * 1000;
    return Math.round((asUtc - utcTrunc) / 60000);
  } catch {
    return 0;
  }
}

/**
 * Create a UTC Date safely for ANY astronomical year (including 0..99 CE and BCE negative years),
 * avoiding JavaScript's notorious Date.UTC(0..99) -> 1900..1999 remapping.
 */
export function makeUtcDate(
  year: number,
  month1Based: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0
): Date {
  const d = new Date(0);
  d.setUTCFullYear(year, month1Based - 1, day);
  d.setUTCHours(hour, minute, second, 0);
  return d;
}

/**
 * Convert local wall-clock parts in an IANA timezone (or manual offset) to a UTC Date.
 */
export function wallClockToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  timeZone: string,
  manualUtcOffsetMinutes?: number | null
): Date {
  const naiveUtcMs = makeUtcDate(year, month, day, hour, minute, second).getTime();
  if (manualUtcOffsetMinutes !== undefined && manualUtcOffsetMinutes !== null) {
    return new Date(naiveUtcMs - manualUtcOffsetMinutes * 60000);
  }
  // Historical years prior to ~1850 lack standard IANA zone offsets; avoid Intl quirk for year < 100
  if (year < 100) {
    return new Date(naiveUtcMs);
  }
  // Three-pass fixed-point iteration handles DST transitions cleanly
  let guess = new Date(naiveUtcMs);
  for (let i = 0; i < 3; i++) {
    const offset = getTimezoneOffsetMinutes(guess, timeZone);
    guess = new Date(naiveUtcMs - offset * 60000);
  }
  return guess;
}

/**
 * Extract local wall-clock components in an IANA timezone or manual offset.
 */
export function utcToWallClock(
  date: Date,
  timeZone: string,
  manualUtcOffsetMinutes?: number | null
): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number;
  offsetMinutes: number;
} {
  const offsetMinutes =
    manualUtcOffsetMinutes !== undefined && manualUtcOffsetMinutes !== null
      ? manualUtcOffsetMinutes
      : date.getUTCFullYear() < 100
        ? 0
        : getTimezoneOffsetMinutes(date, timeZone);

  const shifted = new Date(date.getTime() + offsetMinutes * 60000);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    second: shifted.getUTCSeconds(),
    weekday: shifted.getUTCDay(),
    offsetMinutes,
  };
}

export function pad2(n: number): string {
  return String(Math.floor(Math.abs(n))).padStart(2, '0');
}

export function formatDms(deg: number, includeSign = false, includeSeconds = true): string {
  const sign = deg < 0 ? '-' : includeSign ? '+' : '';
  const abs = Math.abs(deg);
  let d = Math.floor(abs);
  const minFloat = (abs - d) * 60;
  let m = Math.floor(minFloat);
  let s = Math.round((minFloat - m) * 60);
  if (s === 60) {
    s = 0;
    m += 1;
  }
  if (m === 60) {
    m = 0;
    d += 1;
  }
  if (includeSeconds) {
    return `${sign}${String(d).padStart(2, '0')}°${pad2(m)}'${pad2(s)}"`;
  }
  return `${sign}${String(d).padStart(2, '0')}°${pad2(m)}'`;
}

export function formatHms(hours: number): string {
  const hNorm = norm24(hours);
  let h = Math.floor(hNorm);
  const mFloat = (hNorm - h) * 60;
  let m = Math.floor(mFloat);
  let s = Math.round((mFloat - m) * 60);
  if (s === 60) {
    s = 0;
    m += 1;
  }
  if (m === 60) {
    m = 0;
    h = (h + 1) % 24;
  }
  return `${pad2(h)}h ${pad2(m)}m ${pad2(s)}s`;
}

export function formatClockHours(hours: number): string {
  const hNorm = norm24(hours);
  let h = Math.floor(hNorm);
  const mFloat = (hNorm - h) * 60;
  let m = Math.floor(mFloat);
  let s = Math.round((mFloat - m) * 60);
  if (s === 60) {
    s = 0;
    m += 1;
  }
  if (m === 60) {
    m = 0;
    h = (h + 1) % 24;
  }
  return `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
}

export function formatLocalTime(
  date: Date | null,
  timeZone: string,
  manualUtcOffsetMinutes?: number | null,
  includeSeconds = false
): string {
  if (!date || Number.isNaN(date.getTime())) return '—';
  const wc = utcToWallClock(date, timeZone, manualUtcOffsetMinutes);
  return includeSeconds
    ? `${pad2(wc.hour)}:${pad2(wc.minute)}:${pad2(wc.second)}`
    : `${pad2(wc.hour)}:${pad2(wc.minute)}`;
}

export function formatLocalDateTime(
  date: Date | null,
  timeZone: string,
  manualUtcOffsetMinutes?: number | null
): string {
  if (!date || Number.isNaN(date.getTime())) return '—';
  const wc = utcToWallClock(date, timeZone, manualUtcOffsetMinutes);
  const yStr = wc.year < 0 ? `-${String(Math.abs(wc.year)).padStart(4, '0')}` : String(wc.year).padStart(4, '0');
  return `${yStr}-${pad2(wc.month)}-${pad2(wc.day)} ${pad2(wc.hour)}:${pad2(wc.minute)}`;
}

export function formatUtcOffset(offsetMinutes: number): string {
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMinutes);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return `UTC${sign}${pad2(h)}:${pad2(m)}`;
}
