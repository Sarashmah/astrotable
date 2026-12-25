import { HouseCusp, HouseSystemId, HouseSystemResult, ZodiacSystem } from './types';
import {
  asinD,
  atan2D,
  cosD,
  eclipticToEquatorial,
  equatorialToEcliptic,
  norm360,
  RAD2DEG,
  shortestAngleDiff,
  sinD,
  tanD,
} from './math';
import { getSignDegree, getSignIndex, getSignMeta, transformLongitudeToZodiac } from './zodiac';

/** Midheaven ecliptic longitude from ARMC (deg) and true obliquity (deg) */
export function computeMcDeg(armcDeg: number, obliquityDeg: number): number {
  return norm360(atan2D(sinD(armcDeg), cosD(armcDeg) * cosD(obliquityDeg)));
}

/** Ascendant ecliptic longitude from ARMC (deg), geographic latitude (deg), and true obliquity (deg) */
export function computeAscDeg(armcDeg: number, latitudeDeg: number, obliquityDeg: number): number {
  const y = cosD(armcDeg);
  const x = -(sinD(armcDeg) * cosD(obliquityDeg) + tanD(latitudeDeg) * sinD(obliquityDeg));
  return norm360(atan2D(y, x));
}

/** East Point (Equatorial Ascendant) = Ascendant at latitude 0° */
export function computeEastPointDeg(armcDeg: number, obliquityDeg: number): number {
  return computeAscDeg(armcDeg, 0, obliquityDeg);
}

/**
 * Intersect a celestial great circle (defined by its 3D equatorial unit normal N)
 * with the ecliptic plane, selecting the intersection whose dot product with `preferDir` is positive.
 */
function intersectPlaneWithEcliptic(
  normal: [number, number, number],
  obliquityDeg: number,
  preferDir: [number, number, number]
): number {
  const [nx, ny, nz] = normal;
  const cosE = cosD(obliquityDeg);
  const sinE = sinD(obliquityDeg);
  // N . (cosL, sinL cosE, sinL sinE) = 0 => nx cosL + (ny cosE + nz sinE) sinL = 0
  const b = ny * cosE + nz * sinE;
  let lam = norm360(atan2D(-nx, b));
  // Check orientation with preferDir
  const px = cosD(lam);
  const py = sinD(lam) * cosE;
  const pz = sinD(lam) * sinE;
  const dot = px * preferDir[0] + py * preferDir[1] + pz * preferDir[2];
  if (dot < 0) {
    lam = norm360(lam + 180);
  }
  return lam;
}

function cross(a: [number, number, number], b: [number, number, number]): [number, number, number] {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

/** Vertex: western intersection of Prime Vertical and Ecliptic */
export function computeVertexDeg(armcDeg: number, latitudeDeg: number, obliquityDeg: number): number {
  if (Math.abs(latitudeDeg) < 1e-4) {
    // At equator, Prime Vertical coincides with Celestial Equator (West point = DSC at 0° lat)
    return norm360(computeEastPointDeg(armcDeg, obliquityDeg) + 180);
  }
  const zenith: [number, number, number] = [
    cosD(latitudeDeg) * cosD(armcDeg),
    cosD(latitudeDeg) * sinD(armcDeg),
    sinD(latitudeDeg),
  ];
  const east: [number, number, number] = [-sinD(armcDeg), cosD(armcDeg), 0];
  const west: [number, number, number] = [sinD(armcDeg), -cosD(armcDeg), 0];
  const pvNormal = cross(east, zenith); // South horizon vector
  return intersectPlaneWithEcliptic(pvNormal, obliquityDeg, west);
}

/** Compute intermediate quadrant cusps (11, 12, 2, 3) in Tropical longitudes */
function computePorphyryCusps(asc: number, mc: number): number[] {
  const ic = norm360(mc + 180);
  const dsc = norm360(asc + 180);
  const arcMcToAsc = norm360(asc - mc);
  const arcAscToIc = norm360(ic - asc);

  const c10 = mc;
  const c11 = norm360(mc + arcMcToAsc / 3);
  const c12 = norm360(mc + (2 * arcMcToAsc) / 3);
  const c1 = asc;
  const c2 = norm360(asc + arcAscToIc / 3);
  const c3 = norm360(asc + (2 * arcAscToIc) / 3);
  const c4 = ic;
  const c5 = norm360(c11 + 180);
  const c6 = norm360(c12 + 180);
  const c7 = dsc;
  const c8 = norm360(c2 + 180);
  const c9 = norm360(c3 + 180);
  return [c1, c2, c3, c4, c5, c6, c7, c8, c9, c10, c11, c12];
}

function computePlacidusCusps(
  armc: number,
  lat: number,
  obl: number,
  asc: number,
  mc: number
): number[] | null {
  if (Math.abs(lat) >= 90 - obl - 0.1) {
    return null;
  }

  const solveCusp = (isDiurnal: boolean, frac: number): number | null => {
    // Initial guess on equator
    let ra = isDiurnal ? norm360(armc + frac * 90) : norm360(armc + 180 - frac * 90);
    for (let iter = 0; iter < 30; iter++) {
      const dec = atan2D(sinD(ra) * tanD(obl), 1);
      const val = tanD(lat) * tanD(dec);
      if (Math.abs(val) >= 0.9999) return null;
      const ad = asinD(val);
      const nextRa = isDiurnal
        ? norm360(armc + frac * (90 + ad))
        : norm360(armc + 180 - frac * (90 - ad));
      if (Math.abs(shortestAngleDiff(ra, nextRa)) < 1e-7) {
        ra = nextRa;
        break;
      }
      ra = nextRa;
    }
    return computeMcDeg(ra, obl);
  };

  const c11 = solveCusp(true, 1 / 3);
  const c12 = solveCusp(true, 2 / 3);
  const c2 = solveCusp(false, 2 / 3);
  const c3 = solveCusp(false, 1 / 3);
  if (c11 === null || c12 === null || c2 === null || c3 === null) {
    return null;
  }

  return [
    asc,
    c2,
    c3,
    norm360(mc + 180),
    norm360(c11 + 180),
    norm360(c12 + 180),
    norm360(asc + 180),
    norm360(c2 + 180),
    norm360(c3 + 180),
    mc,
    c11,
    c12,
  ];
}

function computeKochCusps(
  armc: number,
  lat: number,
  obl: number,
  asc: number,
  mc: number
): number[] | null {
  if (Math.abs(lat) >= 90 - obl - 0.1) {
    return null;
  }
  const decMc = asinD(sinD(mc) * sinD(obl));
  const val = tanD(lat) * tanD(decMc);
  if (Math.abs(val) >= 0.9999) return null;
  const adMc = asinD(val);
  const dsaMc = 90 + adMc;

  // Since dec(IC) = -dec(MC), IC's semi-nocturnal arc equals MC's semi-diurnal arc (dsaMc).
  const c11 = computeAscDeg(norm360(armc - (2 * dsaMc) / 3), lat, obl);
  const c12 = computeAscDeg(norm360(armc - dsaMc / 3), lat, obl);
  const c2 = computeAscDeg(norm360(armc + dsaMc / 3), lat, obl);
  const c3 = computeAscDeg(norm360(armc + (2 * dsaMc) / 3), lat, obl);

  return [
    asc,
    c2,
    c3,
    norm360(mc + 180),
    norm360(c11 + 180),
    norm360(c12 + 180),
    norm360(asc + 180),
    norm360(c2 + 180),
    norm360(c3 + 180),
    mc,
    c11,
    c12,
  ];
}

function computeRegiomontanusCusps(
  armc: number,
  lat: number,
  obl: number,
  asc: number,
  mc: number
): number[] {
  const south: [number, number, number] = [
    sinD(lat) * cosD(armc),
    sinD(lat) * sinD(armc),
    -cosD(lat),
  ];
  const east: [number, number, number] = [-sinD(armc), cosD(armc), 0];

  const solveH = (hDeg: number): number => {
    const raH = norm360(armc + hDeg);
    const q: [number, number, number] = [cosD(raH), sinD(raH), 0];
    const normal = cross(q, south);
    // Prefer the Eastern hemisphere (where cusps 11, 12, 1, 2, 3 lie)
    return intersectPlaneWithEcliptic(normal, obl, east);
  };

  const c11 = solveH(30);
  const c12 = solveH(60);
  const c2 = solveH(120);
  const c3 = solveH(150);

  return [
    asc,
    c2,
    c3,
    norm360(mc + 180),
    norm360(c11 + 180),
    norm360(c12 + 180),
    norm360(asc + 180),
    norm360(c2 + 180),
    norm360(c3 + 180),
    mc,
    c11,
    c12,
  ];
}

function computeCampanusCusps(
  armc: number,
  lat: number,
  obl: number,
  asc: number,
  mc: number
): number[] {
  const zenith: [number, number, number] = [
    cosD(lat) * cosD(armc),
    cosD(lat) * sinD(armc),
    sinD(lat),
  ];
  const east: [number, number, number] = [-sinD(armc), cosD(armc), 0];
  const south = cross(east, zenith);

  const solveH = (hDeg: number): number => {
    const p: [number, number, number] = [
      cosD(hDeg) * zenith[0] + sinD(hDeg) * east[0],
      cosD(hDeg) * zenith[1] + sinD(hDeg) * east[1],
      cosD(hDeg) * zenith[2] + sinD(hDeg) * east[2],
    ];
    const normal = cross(p, south);
    return intersectPlaneWithEcliptic(normal, obl, east);
  };

  const c11 = solveH(30);
  const c12 = solveH(60);
  const c2 = solveH(120);
  const c3 = solveH(150);

  return [
    asc,
    c2,
    c3,
    norm360(mc + 180),
    norm360(c11 + 180),
    norm360(c12 + 180),
    norm360(asc + 180),
    norm360(c2 + 180),
    norm360(c3 + 180),
    mc,
    c11,
    c12,
  ];
}

function computeAlcabitiusCusps(
  armc: number,
  obl: number,
  asc: number,
  mc: number
): number[] {
  const ascEq = eclipticToEquatorial(asc, 0, obl);
  const dsaAsc = norm360(ascEq.raDeg - armc);
  const nsaAsc = 180 - dsaAsc;

  const ra11 = norm360(armc + dsaAsc / 3);
  const ra12 = norm360(armc + (2 * dsaAsc) / 3);
  const ra2 = norm360(ascEq.raDeg + nsaAsc / 3);
  const ra3 = norm360(ascEq.raDeg + (2 * nsaAsc) / 3);

  const c11 = computeMcDeg(ra11, obl);
  const c12 = computeMcDeg(ra12, obl);
  const c2 = computeMcDeg(ra2, obl);
  const c3 = computeMcDeg(ra3, obl);

  return [
    asc,
    c2,
    c3,
    norm360(mc + 180),
    norm360(c11 + 180),
    norm360(c12 + 180),
    norm360(asc + 180),
    norm360(c2 + 180),
    norm360(c3 + 180),
    mc,
    c11,
    c12,
  ];
}

/** Topocentric / Polich-Page (1961): exact pole-elevation tangent trisection, valid at all latitudes */
function computeTopocentricCusps(
  armc: number,
  lat: number,
  obl: number,
  asc: number,
  mc: number
): number[] {
  const tLat = tanD(lat);
  const lat11 = Math.atan(tLat / 3) * RAD2DEG;
  const lat12 = Math.atan((2 * tLat) / 3) * RAD2DEG;

  const c11 = computeAscDeg(norm360(armc - 60), lat11, obl);
  const c12 = computeAscDeg(norm360(armc - 30), lat12, obl);
  const c2 = computeAscDeg(norm360(armc + 30), lat12, obl);
  const c3 = computeAscDeg(norm360(armc + 60), lat11, obl);

  return [
    asc,
    c2,
    c3,
    norm360(mc + 180),
    norm360(c11 + 180),
    norm360(c12 + 180),
    norm360(asc + 180),
    norm360(c2 + 180),
    norm360(c3 + 180),
    mc,
    c11,
    c12,
  ];
}

/** Krusinski-Pisa-Goelzer: trisects the great circle through Ascendant & Zenith, projected via hour circles */
function computeKrusinskiCusps(
  armc: number,
  lat: number,
  obl: number,
  asc: number,
  mc: number
): number[] {
  const zenith: [number, number, number] = [
    cosD(lat) * cosD(armc),
    cosD(lat) * sinD(armc),
    sinD(lat),
  ];
  const ascEq = eclipticToEquatorial(asc, 0, obl);
  const ascVec: [number, number, number] = [
    cosD(ascEq.decDeg) * cosD(ascEq.raDeg),
    cosD(ascEq.decDeg) * sinD(ascEq.raDeg),
    sinD(ascEq.decDeg),
  ];

  const solveAngle = (degFromAscTowardZenith: number): number => {
    const c = cosD(degFromAscTowardZenith);
    const s = sinD(degFromAscTowardZenith);
    const px = c * ascVec[0] + s * zenith[0];
    const py = c * ascVec[1] + s * zenith[1];
    const ra = norm360(atan2D(py, px));
    return computeMcDeg(ra, obl);
  };

  const c11 = solveAngle(60);
  const c12 = solveAngle(30);
  const c2 = solveAngle(-30);
  const c3 = solveAngle(-60);

  return [
    asc,
    c2,
    c3,
    norm360(mc + 180),
    norm360(c11 + 180),
    norm360(c12 + 180),
    norm360(asc + 180),
    norm360(c2 + 180),
    norm360(c3 + 180),
    mc,
    c11,
    c12,
  ];
}

/** Morinus: divides Celestial Equator into 30° segments from ARMC, projected perpendicular to Ecliptic */
function computeMorinusCusps(armc: number, obl: number): number[] {
  return Array.from({ length: 12 }, (_, i) => {
    const ra = norm360(armc + 90 + i * 30);
    return equatorialToEcliptic(ra, 0, obl).lon;
  });
}

/** Meridian / Axial Rotation (Zariel): divides Celestial Equator into 30° segments from ARMC via hour circles */
function computeMeridianCusps(armc: number, obl: number): number[] {
  return Array.from({ length: 12 }, (_, i) => {
    const ra = norm360(armc + 90 + i * 30);
    return computeMcDeg(ra, obl);
  });
}

/** Horizontal / Azimuthal: divides the local Horizon into 30° azimuth intervals projected via vertical circles */
function computeHorizontalCusps(armc: number, lat: number, obl: number): number[] {
  const zenith: [number, number, number] = [
    cosD(lat) * cosD(armc),
    cosD(lat) * sinD(armc),
    sinD(lat),
  ];
  const east: [number, number, number] = [-sinD(armc), cosD(armc), 0];
  const south = cross(east, zenith);
  // Upper meridian points South in Northern Hemisphere, North in Southern Hemisphere
  const upperMeridian: [number, number, number] =
    lat >= 0 ? south : [-south[0], -south[1], -south[2]];

  const solveAz = (degFromEastTowardUpper: number): number => {
    const c = cosD(degFromEastTowardUpper);
    const s = sinD(degFromEastTowardUpper);
    const dir: [number, number, number] = [
      c * east[0] + s * upperMeridian[0],
      c * east[1] + s * upperMeridian[1],
      c * east[2] + s * upperMeridian[2],
    ];
    const normal = cross(dir, zenith);
    return intersectPlaneWithEcliptic(normal, obl, dir);
  };

  const c1 = solveAz(0);
  const c2 = solveAz(-30);
  const c3 = solveAz(-60);
  const c4 = solveAz(-90);
  const c10 = solveAz(90);
  const c11 = solveAz(60);
  const c12 = solveAz(30);

  return [
    c1,
    c2,
    c3,
    c4,
    norm360(c11 + 180),
    norm360(c12 + 180),
    norm360(c1 + 180),
    norm360(c2 + 180),
    norm360(c3 + 180),
    c10,
    c11,
    c12,
  ];
}

/** Sripati (Vedic Bhava Chalit): cusps sit at midpoints between adjacent Porphyry Bhava Madhyas */
function computeSripatiCusps(asc: number, mc: number): number[] {
  const madhyas = computePorphyryCusps(asc, mc);
  return Array.from({ length: 12 }, (_, i) => {
    const prev = madhyas[(i + 11) % 12];
    const curr = madhyas[i];
    return norm360(prev + norm360(curr - prev) / 2);
  });
}

/**
 * Compute full House System cusps and angles, transformed into the active ZodiacSystem.
 */
export function computeHouses(
  lstHours: number,
  latitudeDeg: number,
  obliquityDeg: number,
  system: HouseSystemId,
  zodiacSystem: ZodiacSystem,
  ayanamsaDeg: number,
  northNodeLon: number
): HouseSystemResult {
  const armc = norm360(lstHours * 15.0);
  const mcTrop = computeMcDeg(armc, obliquityDeg);
  let ascTrop = computeAscDeg(armc, latitudeDeg, obliquityDeg);

  // Guard against polar horizon flip where ASC and MC reverse order
  let fallbackUsed = false;
  if (Math.abs(latitudeDeg) >= 90 - obliquityDeg - 0.1) {
    // Keep ASC on eastern ecliptic arc if possible
    if (norm360(ascTrop - mcTrop) > 180) {
      ascTrop = norm360(ascTrop + 180);
    }
  }

  const dscTrop = norm360(ascTrop + 180);
  const icTrop = norm360(mcTrop + 180);
  const vertexTrop = computeVertexDeg(armc, latitudeDeg, obliquityDeg);
  const eastPointTrop = computeEastPointDeg(armc, obliquityDeg);

  const xform = (lon: number) =>
    transformLongitudeToZodiac(lon, zodiacSystem, ayanamsaDeg, northNodeLon);

  const ascActive = xform(ascTrop);
  const mcActive = xform(mcTrop);
  const dscActive = xform(dscTrop);
  const icActive = xform(icTrop);
  const vertexActive = xform(vertexTrop);
  const eastPointActive = xform(eastPointTrop);

  let rawBaselineCusps: number[];
  let activeCusps: number[];

  if (system === 'whole_sign') {
    // Whole Sign anchors to 0° of the Ascendant's sign IN THE ACTIVE ZODIAC!
    const ascSignStartActive = Math.floor(ascActive / 30) * 30;
    activeCusps = Array.from({ length: 12 }, (_, i) => norm360(ascSignStartActive + i * 30));
    const ascSignStartBase = Math.floor(ascTrop / 30) * 30;
    rawBaselineCusps = Array.from({ length: 12 }, (_, i) => norm360(ascSignStartBase + i * 30));
  } else if (system === 'equal') {
    rawBaselineCusps = Array.from({ length: 12 }, (_, i) => norm360(ascTrop + i * 30));
    activeCusps = rawBaselineCusps.map(xform);
  } else if (system === 'equal_mc') {
    rawBaselineCusps = Array.from({ length: 12 }, (_, i) => norm360(mcTrop + (i - 9) * 30));
    activeCusps = rawBaselineCusps.map(xform);
  } else if (system === 'vehlow') {
    rawBaselineCusps = Array.from({ length: 12 }, (_, i) => norm360(ascTrop - 15 + i * 30));
    activeCusps = rawBaselineCusps.map(xform);
  } else {
    let solved: number[] | null = null;
    switch (system) {
      case 'placidus':
        solved = computePlacidusCusps(armc, latitudeDeg, obliquityDeg, ascTrop, mcTrop);
        break;
      case 'koch':
        solved = computeKochCusps(armc, latitudeDeg, obliquityDeg, ascTrop, mcTrop);
        break;
      case 'topocentric':
        solved = computeTopocentricCusps(armc, latitudeDeg, obliquityDeg, ascTrop, mcTrop);
        break;
      case 'regiomontanus':
        solved = computeRegiomontanusCusps(armc, latitudeDeg, obliquityDeg, ascTrop, mcTrop);
        break;
      case 'campanus':
        solved = computeCampanusCusps(armc, latitudeDeg, obliquityDeg, ascTrop, mcTrop);
        break;
      case 'alcabitius':
        solved = computeAlcabitiusCusps(armc, obliquityDeg, ascTrop, mcTrop);
        break;
      case 'porphyry':
        solved = computePorphyryCusps(ascTrop, mcTrop);
        break;
      case 'krusinski':
        solved = computeKrusinskiCusps(armc, latitudeDeg, obliquityDeg, ascTrop, mcTrop);
        break;
      case 'morinus':
        solved = computeMorinusCusps(armc, obliquityDeg);
        break;
      case 'meridian':
        solved = computeMeridianCusps(armc, obliquityDeg);
        break;
      case 'horizontal':
        solved = computeHorizontalCusps(armc, latitudeDeg, obliquityDeg);
        break;
      case 'sripati':
        solved = computeSripatiCusps(ascTrop, mcTrop);
        break;
    }

    if (!solved) {
      fallbackUsed = true;
      solved = computePorphyryCusps(ascTrop, mcTrop);
    }
    rawBaselineCusps = solved;
    activeCusps = solved.map(xform);
  }

  const cusps: HouseCusp[] = activeCusps.map((lon, idx) => {
    const signMeta = getSignMeta(lon);
    return {
      house: idx + 1,
      lon,
      baselineLon: rawBaselineCusps[idx],
      signIndex: getSignIndex(lon),
      signDeg: getSignDegree(lon),
      traditionalRuler: signMeta.traditionalRuler,
      modernRuler: signMeta.modernRuler,
    };
  });

  return {
    system,
    fallbackUsed,
    cusps,
    asc: ascActive,
    mc: mcActive,
    dsc: dscActive,
    ic: icActive,
    tropicalAsc: ascTrop,
    tropicalMc: mcTrop,
    tropicalDsc: dscTrop,
    tropicalIc: icTrop,
    vertex: vertexActive,
    eastPoint: eastPointActive,
    armc,
    obliquity: obliquityDeg,
  };
}

/** Determine which house (1..12) a given ecliptic longitude falls into */
export function findHouseForLongitude(lonDeg: number, cusps: HouseCusp[]): number {
  const lon = norm360(lonDeg);
  for (let i = 0; i < 12; i++) {
    const start = cusps[i].lon;
    const end = cusps[(i + 1) % 12].lon;
    const span = norm360(end - start);
    const offset = norm360(lon - start);
    if (offset < span || (span === 0 && offset === 0)) {
      return i + 1;
    }
  }
  return 1;
}
