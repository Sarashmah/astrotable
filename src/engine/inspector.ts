import {
  AspectRecord,
  BodyId,
  BodyPosition,
  ChartSnapshot,
  HouseCusp,
  MajorPlanet,
  TraditionalPlanet,
} from './types';
import { norm360 } from './math';
import { SignMetadata, ZODIAC_SIGNS } from './zodiac';

export interface HouseRulerFlight {
  role: 'traditional' | 'modern' | 'intercepted_traditional';
  rulerId: MajorPlanet;
  placedHouse: number | null;
  placedSignIndex: number | null;
  placedSignDeg: number | null;
  retrograde: boolean;
  interceptedSignIndex?: number;
}

export interface HouseAnalysis {
  house: number; // 1..12
  cusp: HouseCusp;
  spanDeg: number;
  sign: SignMetadata;
  traditionalRuler: TraditionalPlanet;
  modernRuler: MajorPlanet;
  flights: HouseRulerFlight[];
  interceptedSigns: SignMetadata[];
  occupants: BodyPosition[];
}

export interface SignOccupancy {
  sign: SignMetadata;
  bodies: BodyPosition[];
  cusps: HouseCusp[];
  traditionalRulerBody: BodyPosition | null;
  modernRulerBody: BodyPosition | null;
}

export interface BodyInspection {
  id: BodyId;
  body: BodyPosition | null;
  angleLon: number | null;
  sign: SignMetadata;
  signDeg: number;
  house: number | null;
  ruledHousesTraditional: number[];
  ruledHousesModern: number[];
  aspects: AspectRecord[];
}

/**
 * Compute detailed house cusp, traditional/modern ruler flying-house destination,
 * intercepted signs, and occupant bodies for any house 1..12.
 */
export function analyzeHouse(snapshot: ChartSnapshot, houseNumber: number): HouseAnalysis {
  const idx = Math.max(0, Math.min(11, houseNumber - 1));
  const cusp = snapshot.houses.cusps[idx];
  const nextCusp = snapshot.houses.cusps[(idx + 1) % 12];
  const spanDeg = norm360(nextCusp.lon - cusp.lon);
  const sign = ZODIAC_SIGNS[cusp.signIndex];

  const byId = new Map<BodyId, BodyPosition>(snapshot.bodies.map((b) => [b.id, b]));

  // Detect any signs completely enclosed strictly inside [cusp.lon, nextCusp.lon) (Intercepted Signs)
  const interceptedSigns: SignMetadata[] = [];
  for (let s = 0; s < 12; s++) {
    const sStart = s * 30;
    const sEnd = (s + 1) * 30;
    const offStart = norm360(sStart - cusp.lon);
    const offEnd = norm360(sEnd - cusp.lon);
    // Completely contained strictly inside the house arc (not touching cusp start/end)
    if (offStart > 0.001 && offEnd > offStart && offEnd < spanDeg - 0.001) {
      interceptedSigns.push(ZODIAC_SIGNS[s]);
    }
  }

  const makeFlight = (
    role: HouseRulerFlight['role'],
    rulerId: MajorPlanet,
    interceptedSignIndex?: number
  ): HouseRulerFlight => {
    const rb = byId.get(rulerId);
    return {
      role,
      rulerId,
      placedHouse: rb ? rb.house : null,
      placedSignIndex: rb ? rb.ecliptic.signIndex : null,
      placedSignDeg: rb ? rb.ecliptic.signDeg : null,
      retrograde: rb ? rb.retrograde : false,
      interceptedSignIndex,
    };
  };

  const flights: HouseRulerFlight[] = [makeFlight('traditional', cusp.traditionalRuler)];
  if (cusp.modernRuler !== cusp.traditionalRuler) {
    flights.push(makeFlight('modern', cusp.modernRuler));
  }
  for (const icSign of interceptedSigns) {
    flights.push(makeFlight('intercepted_traditional', icSign.traditionalRuler, icSign.index));
  }

  const occupants = snapshot.bodies.filter(
    (b) => b.house === cusp.house && b.id !== 'SouthNode'
  );

  return {
    house: cusp.house,
    cusp,
    spanDeg,
    sign,
    traditionalRuler: cusp.traditionalRuler,
    modernRuler: cusp.modernRuler,
    flights,
    interceptedSigns,
    occupants,
  };
}

export function analyzeAllHouses(snapshot: ChartSnapshot): HouseAnalysis[] {
  return Array.from({ length: 12 }, (_, i) => analyzeHouse(snapshot, i + 1));
}

export function analyzeAllSigns(snapshot: ChartSnapshot): SignOccupancy[] {
  const byId = new Map<BodyId, BodyPosition>(snapshot.bodies.map((b) => [b.id, b]));
  return ZODIAC_SIGNS.map((sign) => ({
    sign,
    bodies: snapshot.bodies.filter(
      (b) => b.ecliptic.signIndex === sign.index && b.id !== 'SouthNode'
    ),
    cusps: snapshot.houses.cusps.filter((c) => c.signIndex === sign.index),
    traditionalRulerBody: byId.get(sign.traditionalRuler) ?? null,
    modernRulerBody: byId.get(sign.modernRuler) ?? null,
  }));
}

export function analyzeBodyOrAngle(snapshot: ChartSnapshot, id: BodyId): BodyInspection {
  const body = snapshot.bodies.find((b) => b.id === id) ?? null;
  let lon = body ? body.ecliptic.lon : 0;
  let angleLon: number | null = null;
  let house: number | null = body ? body.house : null;

  if (!body) {
    if (id === 'ASC') {
      lon = snapshot.houses.asc;
      angleLon = lon;
      house = 1;
    } else if (id === 'MC') {
      lon = snapshot.houses.mc;
      angleLon = lon;
      house = 10;
    } else if (id === 'DSC') {
      lon = snapshot.houses.dsc;
      angleLon = lon;
      house = 7;
    } else if (id === 'IC') {
      lon = snapshot.houses.ic;
      angleLon = lon;
      house = 4;
    } else if (id === 'Vertex') {
      lon = snapshot.houses.vertex;
      angleLon = lon;
      house = snapshot.houses.cusps.findIndex((_, i) => {
        const start = snapshot.houses.cusps[i].lon;
        const end = snapshot.houses.cusps[(i + 1) % 12].lon;
        return norm360(lon - start) < norm360(end - start);
      }) + 1;
    } else if (id === 'EastPoint') {
      lon = snapshot.houses.eastPoint;
      angleLon = lon;
      house = 1;
    } else if (id === 'PartOfFortune' || id === 'PartOfSpirit') {
      const lot = snapshot.dignities.lots.find((l) => l.id === id);
      if (lot) {
        lon = lot.lon;
        angleLon = lon;
        house = lot.house;
      }
    }
  }

  const signIndex = Math.floor(norm360(lon) / 30) % 12;
  const signDeg = norm360(lon) % 30;
  const sign = ZODIAC_SIGNS[signIndex];

  const ruledHousesTraditional = snapshot.houses.cusps
    .filter((c) => c.traditionalRuler === id)
    .map((c) => c.house);
  const ruledHousesModern = snapshot.houses.cusps
    .filter((c) => c.modernRuler === id)
    .map((c) => c.house);

  const aspects = snapshot.aspects.filter((a) => a.bodyA === id || a.bodyB === id);

  return {
    id,
    body,
    angleLon,
    sign,
    signDeg,
    house,
    ruledHousesTraditional,
    ruledHousesModern,
    aspects,
  };
}
