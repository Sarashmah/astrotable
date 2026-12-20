import {
  AspectDefinition,
  AspectRecord,
  AspectTypeId,
  BodyId,
  BodyPosition,
  ChartSettings,
} from './types';
import { angularSeparation, norm360 } from './math';

/** Default Ptolemaic major aspects orb: 8°30' = 8.5° */
export const DEFAULT_PTOLEMAIC_ORB = 8.5;

export const ASPECT_DEFINITIONS: readonly AspectDefinition[] = [
  { id: 'conjunction', angle: 0, defaultOrb: DEFAULT_PTOLEMAIC_ORB, major: true, dimension: 'longitude', nature: 'conjunction' },
  { id: 'opposition', angle: 180, defaultOrb: DEFAULT_PTOLEMAIC_ORB, major: true, dimension: 'longitude', nature: 'hard' },
  { id: 'trine', angle: 120, defaultOrb: DEFAULT_PTOLEMAIC_ORB, major: true, dimension: 'longitude', nature: 'harmonious' },
  { id: 'square', angle: 90, defaultOrb: DEFAULT_PTOLEMAIC_ORB, major: true, dimension: 'longitude', nature: 'hard' },
  { id: 'sextile', angle: 60, defaultOrb: DEFAULT_PTOLEMAIC_ORB, major: true, dimension: 'longitude', nature: 'harmonious' },
  { id: 'parallel', angle: 0, defaultOrb: 1.0, major: false, dimension: 'declination', nature: 'conjunction' },
  { id: 'contraparallel', angle: 0, defaultOrb: 1.0, major: false, dimension: 'declination', nature: 'hard' },
  { id: 'quincunx', angle: 150, defaultOrb: 3.0, major: false, dimension: 'longitude', nature: 'minor' },
  { id: 'semisquare', angle: 45, defaultOrb: 2.5, major: false, dimension: 'longitude', nature: 'hard' },
  { id: 'sesquisquare', angle: 135, defaultOrb: 2.5, major: false, dimension: 'longitude', nature: 'hard' },
  { id: 'semisextile', angle: 30, defaultOrb: 2.0, major: false, dimension: 'longitude', nature: 'minor' },
  { id: 'quintile', angle: 72, defaultOrb: 2.0, major: false, dimension: 'longitude', nature: 'harmonious' },
  { id: 'biquintile', angle: 144, defaultOrb: 2.0, major: false, dimension: 'longitude', nature: 'harmonious' },
];

export const DEFAULT_ASPECT_ORBS: Record<AspectTypeId, number> = {
  conjunction: 8.5,
  opposition: 8.5,
  trine: 8.5,
  square: 8.5,
  sextile: 8.5,
  parallel: 1.0,
  contraparallel: 1.0,
  quincunx: 3.0,
  semisquare: 2.5,
  sesquisquare: 2.5,
  semisextile: 2.0,
  quintile: 2.0,
  biquintile: 2.0,
};

export const DEFAULT_ENABLED_ASPECTS: Record<AspectTypeId, boolean> = {
  conjunction: true,
  opposition: true,
  trine: true,
  square: true,
  sextile: true,
  parallel: true,
  contraparallel: true,
  quincunx: true,
  semisquare: true,
  sesquisquare: true,
  semisextile: true,
  quintile: true,
  biquintile: true,
};

/**
 * Compute all ecliptic-longitude aspects AND optional declination parallels/contra-parallels
 * using exact per-aspect independent orbs (defaulting to 8°30' = 8.5° for all 5 Ptolemaic aspects,
 * and 1°00' for Parallel / Contra-Parallel when minor aspects are enabled).
 */
export function computeAspects(
  bodies: BodyPosition[],
  settings: ChartSettings,
  includeAngles?: Array<{ id: BodyId; lon: number; decDeg?: number }>
): AspectRecord[] {
  const activeLonDefs = ASPECT_DEFINITIONS.filter((def) => {
    if (def.dimension !== 'longitude') return false;
    if (!def.major && !settings.includeMinorAspects) return false;
    const enabled = settings.enabledAspects?.[def.id] ?? true;
    const orbLimit = settings.aspectOrbs?.[def.id] ?? def.defaultOrb;
    return enabled && orbLimit > 0;
  });

  const activeDecDefs = ASPECT_DEFINITIONS.filter((def) => {
    if (def.dimension !== 'declination') return false;
    if (!settings.includeMinorAspects) return false;
    const enabled = settings.enabledAspects?.[def.id] ?? true;
    const orbLimit = settings.aspectOrbs?.[def.id] ?? def.defaultOrb;
    return enabled && orbLimit > 0;
  });

  interface AspectParticipant {
    id: BodyId;
    lon: number;
    speedLon: number | null;
    decDeg: number | null;
    speedDec: number | null;
  }

  const participants: AspectParticipant[] = bodies
    .filter((b) => b.id !== 'SouthNode')
    .map((b) => ({
      id: b.id,
      lon: b.ecliptic.lon,
      speedLon: b.ecliptic.speedLon,
      decDeg: b.equatorial.decDeg,
      speedDec: b.equatorial.speedDecDegPerDay ?? null,
    }));

  if (includeAngles) {
    for (const a of includeAngles) {
      participants.push({
        id: a.id,
        lon: a.lon,
        speedLon: null,
        decDeg: a.decDeg ?? null,
        speedDec: null,
      });
    }
  }

  const results: AspectRecord[] = [];
  const dt = 0.01; // ~14.4 minutes forward check for Applying vs Separating

  for (let i = 0; i < participants.length; i++) {
    for (let j = i + 1; j < participants.length; j++) {
      const a = participants[i];
      const b = participants[j];

      // Skip angle-to-angle aspects (ASC-MC square is structural)
      if (a.speedLon === null && b.speedLon === null) continue;

      // 1. Ecliptic Longitude Aspects
      const sepNow = angularSeparation(a.lon, b.lon);
      let bestMatch: { def: AspectDefinition; orb: number; maxOrb: number } | null = null;
      for (const def of activeLonDefs) {
        const maxOrb = settings.aspectOrbs?.[def.id] ?? def.defaultOrb;
        const orb = Math.abs(sepNow - def.angle);
        if (orb <= maxOrb) {
          if (!bestMatch || orb < bestMatch.orb) {
            bestMatch = { def, orb, maxOrb };
          }
        }
      }

      if (bestMatch) {
        const { def, orb, maxOrb } = bestMatch;
        let applying: boolean | null = null;
        if (a.speedLon !== null && b.speedLon !== null) {
          const sepNext = angularSeparation(
            norm360(a.lon + a.speedLon * dt),
            norm360(b.lon + b.speedLon * dt)
          );
          const orbNext = Math.abs(sepNext - def.angle);
          if (Math.abs(orbNext - orb) > 1e-7) {
            applying = orbNext < orb;
          }
        }

        results.push({
          id: `${a.id}-${b.id}-${def.id}`,
          bodyA: a.id,
          bodyB: b.id,
          type: def.id,
          dimension: 'longitude',
          exactAngle: def.angle,
          actualAngle: sepNow,
          orb,
          maxOrb,
          strength: Math.max(0, 1 - orb / maxOrb),
          applying,
          nature: def.nature,
          major: def.major,
        });
      }

      // 2. Declination Parallel / Contra-Parallel Aspects (independent of longitude aspect)
      if (activeDecDefs.length > 0 && a.decDeg !== null && b.decDeg !== null) {
        const decA = a.decDeg;
        const decB = b.decDeg;
        let bestDec: { def: AspectDefinition; orb: number; maxOrb: number; actualDiff: number } | null = null;

        for (const def of activeDecDefs) {
          const maxOrb = settings.aspectOrbs?.[def.id] ?? def.defaultOrb;
          if (def.id === 'parallel') {
            // Same hemisphere (or both near 0° equator) and |decA - decB| <= maxOrb
            const sameSide = decA * decB >= 0 || (Math.abs(decA) < maxOrb && Math.abs(decB) < maxOrb);
            const orb = Math.abs(decA - decB);
            if (sameSide && orb <= maxOrb) {
              if (!bestDec || orb < bestDec.orb) {
                bestDec = { def, orb, maxOrb, actualDiff: Math.abs(decA - decB) };
              }
            }
          } else if (def.id === 'contraparallel') {
            // Opposite hemispheres and |decA + decB| <= maxOrb
            const oppSide = decA * decB < 0;
            const orb = Math.abs(decA + decB);
            if (oppSide && orb <= maxOrb) {
              if (!bestDec || orb < bestDec.orb) {
                bestDec = { def, orb, maxOrb, actualDiff: Math.abs(decA - decB) };
              }
            }
          }
        }

        if (bestDec) {
          const { def, orb, maxOrb, actualDiff } = bestDec;
          let applying: boolean | null = null;
          if (a.speedDec !== null && b.speedDec !== null) {
            const nextA = decA + a.speedDec * dt;
            const nextB = decB + b.speedDec * dt;
            const nextOrb =
              def.id === 'parallel' ? Math.abs(nextA - nextB) : Math.abs(nextA + nextB);
            if (Math.abs(nextOrb - orb) > 1e-7) {
              applying = nextOrb < orb;
            }
          }

          results.push({
            id: `${a.id}-${b.id}-${def.id}`,
            bodyA: a.id,
            bodyB: b.id,
            type: def.id,
            dimension: 'declination',
            exactAngle: 0,
            actualAngle: actualDiff,
            orb,
            maxOrb,
            strength: Math.max(0, 1 - orb / maxOrb),
            applying,
            nature: def.nature,
            major: false,
          });
        }
      }
    }
  }

  return results.sort((x, y) => x.orb - y.orb);
}

export function getAspectDef(id: AspectTypeId): AspectDefinition {
  return ASPECT_DEFINITIONS.find((d) => d.id === id) ?? ASPECT_DEFINITIONS[0];
}
