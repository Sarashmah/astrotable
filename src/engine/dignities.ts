import {
  ArabicLot,
  BodyPosition,
  DignityReport,
  ElementType,
  HouseCusp,
  PlanetDignity,
  ReceptionLink,
  SolarCondition,
  TraditionalPlanet,
} from './types';
import { angularSeparation, norm360, shortestAngleDiff } from './math';
import { getSignDegree, getSignIndex, ZODIAC_SIGNS } from './zodiac';
import { findHouseForLongitude } from './houses';
import { CHALDEAN_ORDER } from './calendars';

export const TRADITIONAL_PLANETS: readonly TraditionalPlanet[] = [
  'Sun',
  'Moon',
  'Mercury',
  'Venus',
  'Mars',
  'Jupiter',
  'Saturn',
];

/** Dorothean Triplicity Rulers: [Day Ruler, Night Ruler, Participating Ruler] */
const DOROTHEAN_TRIPLICITY: Record<ElementType, [TraditionalPlanet, TraditionalPlanet, TraditionalPlanet]> = {
  fire: ['Sun', 'Jupiter', 'Saturn'],
  earth: ['Venus', 'Moon', 'Mars'],
  air: ['Saturn', 'Mercury', 'Jupiter'],
  water: ['Venus', 'Mars', 'Moon'],
};

/** Egyptian Terms (Bounds): [planet, upperDegreeBound (exclusive)] per sign 0..11 */
const EGYPTIAN_TERMS: readonly Array<readonly [TraditionalPlanet, number]>[] = [
  // Aries
  [['Jupiter', 6], ['Venus', 12], ['Mercury', 20], ['Mars', 25], ['Saturn', 30]],
  // Taurus
  [['Venus', 8], ['Mercury', 14], ['Jupiter', 22], ['Saturn', 27], ['Mars', 30]],
  // Gemini
  [['Mercury', 6], ['Jupiter', 12], ['Venus', 17], ['Mars', 24], ['Saturn', 30]],
  // Cancer
  [['Mars', 7], ['Venus', 13], ['Mercury', 19], ['Jupiter', 26], ['Saturn', 30]],
  // Leo
  [['Jupiter', 6], ['Venus', 11], ['Saturn', 18], ['Mercury', 24], ['Mars', 30]],
  // Virgo
  [['Mercury', 7], ['Venus', 17], ['Jupiter', 21], ['Mars', 28], ['Saturn', 30]],
  // Libra
  [['Saturn', 6], ['Mercury', 14], ['Jupiter', 21], ['Venus', 28], ['Mars', 30]],
  // Scorpio
  [['Mars', 7], ['Venus', 11], ['Mercury', 19], ['Jupiter', 24], ['Saturn', 30]],
  // Sagittarius
  [['Jupiter', 12], ['Venus', 17], ['Mercury', 21], ['Saturn', 26], ['Mars', 30]],
  // Capricorn
  [['Mercury', 7], ['Jupiter', 14], ['Venus', 22], ['Saturn', 26], ['Mars', 30]],
  // Aquarius
  [['Mercury', 7], ['Venus', 13], ['Jupiter', 20], ['Mars', 25], ['Saturn', 30]],
  // Pisces
  [['Venus', 12], ['Jupiter', 16], ['Mercury', 19], ['Mars', 28], ['Saturn', 30]],
];

/** Chaldean Faces (Decans): Aries 0-10° starts with Mars (index 2 in Chaldean order) */
export function getFaceRuler(signIndex: number, signDeg: number): TraditionalPlanet {
  const decanInSign = Math.min(2, Math.floor(signDeg / 10));
  const totalDecan = signIndex * 3 + decanInSign;
  // Mars is index 2 in CHALDEAN_ORDER: ['Saturn','Jupiter','Mars','Sun','Venus','Mercury','Moon']
  return CHALDEAN_ORDER[(2 + totalDecan) % 7];
}

export function getTermRuler(signIndex: number, signDeg: number): TraditionalPlanet {
  const terms = EGYPTIAN_TERMS[signIndex];
  for (const [planet, upper] of terms) {
    if (signDeg < upper) return planet;
  }
  return terms[terms.length - 1][0];
}

function getSolarCondition(planet: TraditionalPlanet, sunLon: number, planetLon: number): {
  condition: SolarCondition;
  elongation: number;
} {
  if (planet === 'Sun') {
    return { condition: 'sun', elongation: 0 };
  }
  const elong = angularSeparation(sunLon, planetLon);
  if (elong <= 17 / 60) {
    // <= 0°17' Cazimi (in the heart of the Sun)
    return { condition: 'cazimi', elongation: elong };
  }
  if (elong <= 8.5) {
    return { condition: 'combust', elongation: elong };
  }
  if (elong <= 17.0) {
    return { condition: 'under_beams', elongation: elong };
  }
  return { condition: 'free', elongation: elong };
}

function isPlanetAboveHorizon(lon: number, ascLon: number): boolean {
  // Houses 7..12 are above the horizon: clockwise from ASC (i.e., DSC -> MC -> ASC)
  // In ecliptic order (counter-clockwise): ASC -> IC -> DSC is BELOW horizon (0..180 from ASC);
  // DSC -> MC -> ASC is ABOVE horizon (180..360 from ASC).
  const rel = norm360(lon - ascLon);
  return rel >= 180 && rel < 360;
}

/**
 * Compute full Traditional / Classical Dignity, Solar Condition, Sect, Mutual Receptions, and Arabic Lots.
 */
export function computeDignityReport(
  bodies: BodyPosition[],
  cusps: HouseCusp[],
  ascLon: number,
  planetaryDayRuler: TraditionalPlanet,
  planetaryHourRuler: TraditionalPlanet,
  sectFormulaForLots: boolean
): DignityReport {
  const byId = new Map<TraditionalPlanet, BodyPosition>();
  for (const b of bodies) {
    if ((TRADITIONAL_PLANETS as readonly string[]).includes(b.id)) {
      byId.set(b.id as TraditionalPlanet, b);
    }
  }

  const sunBody = byId.get('Sun');
  const sunLon = sunBody ? sunBody.ecliptic.lon : 0;
  // Day chart if Sun is above the horizon (using horizontal altitude if geocentric, else ASC-DSC axis)
  const isDayChart = sunBody
    ? sunBody.horizontal.altitudeDeg !== 0
      ? sunBody.horizontal.altitudeDeg >= 0
      : isPlanetAboveHorizon(sunLon, ascLon)
    : true;

  const diurnalTeam = new Set<TraditionalPlanet>(['Sun', 'Jupiter', 'Saturn']);
  const nocturnalTeam = new Set<TraditionalPlanet>(['Moon', 'Venus', 'Mars']);

  const planetReports: PlanetDignity[] = [];

  for (const planet of TRADITIONAL_PLANETS) {
    const body = byId.get(planet);
    if (!body) continue;

    const lon = body.ecliptic.lon;
    const signIndex = getSignIndex(lon);
    const signDeg = getSignDegree(lon);
    const signMeta = ZODIAC_SIGNS[signIndex];

    const domicileRuler = signMeta.traditionalRuler;
    const exaltationRuler = signMeta.exaltation;
    const triplicityRulers = DOROTHEAN_TRIPLICITY[signMeta.element];
    const termRuler = getTermRuler(signIndex, signDeg);
    const faceRuler = getFaceRuler(signIndex, signDeg);

    const domicile = domicileRuler === planet;
    const exaltation = exaltationRuler === planet;
    // Active sect triplicity ruler (or participating ruler)
    const primaryTrip = isDayChart ? triplicityRulers[0] : triplicityRulers[1];
    const triplicity = primaryTrip === planet || triplicityRulers[2] === planet;
    const term = termRuler === planet;
    const face = faceRuler === planet;
    const detriment = signMeta.detriment === planet;
    const fall = signMeta.fall === planet;
    const peregrine = !domicile && !exaltation && !triplicity && !term && !face;

    let essentialScore = 0;
    if (domicile) essentialScore += 5;
    if (exaltation) essentialScore += 4;
    if (triplicity) essentialScore += 3;
    if (term) essentialScore += 2;
    if (face) essentialScore += 1;
    if (detriment) essentialScore -= 5;
    if (fall) essentialScore -= 4;

    const { condition: solarCondition, elongation: elongationFromSun } = getSolarCondition(
      planet,
      sunLon,
      lon
    );

    // Orientality: rises before Sun (planet longitude is behind Sun in zodiacal order, i.e., sun - planet in (0, 180))
    let orientality: PlanetDignity['orientality'] = 'none';
    if (planet !== 'Sun') {
      const diff = shortestAngleDiff(lon, sunLon); // positive if Sun is ahead in zodiac -> planet rises BEFORE Sun (Oriental)
      orientality = diff > 0 ? 'oriental' : 'occidental';
    }

    // Sect status (Mercury aligns with Sun if oriental, Moon if occidental)
    let sectStatus: PlanetDignity['sectStatus'] = 'neutral';
    let isDiurnalPlanet = diurnalTeam.has(planet);
    if (planet === 'Mercury') {
      isDiurnalPlanet = orientality === 'oriental';
    }
    if (isDiurnalPlanet) {
      sectStatus = isDayChart ? 'in_sect' : 'contrary';
    } else if (nocturnalTeam.has(planet) || planet === 'Mercury') {
      sectStatus = !isDayChart ? 'in_sect' : 'contrary';
    }

    // Hayz: diurnal planet above horizon in day chart in masculine sign; nocturnal planet below horizon in night chart in feminine sign
    const above = isPlanetAboveHorizon(lon, ascLon);
    const hayz =
      (isDiurnalPlanet && isDayChart && above && signMeta.polarity === 'masculine') ||
      (!isDiurnalPlanet && !isDayChart && !above && signMeta.polarity === 'feminine');

    planetReports.push({
      planet,
      lon,
      signIndex,
      signDeg,
      domicile,
      exaltation,
      triplicity,
      term,
      face,
      detriment,
      fall,
      peregrine,
      essentialScore,
      rulers: {
        domicile: domicileRuler,
        exaltation: exaltationRuler,
        triplicity: triplicityRulers,
        term: termRuler,
        face: faceRuler,
      },
      solarCondition,
      elongationFromSun,
      orientality,
      sectStatus,
      hayz,
      isPlanetaryDayRuler: planet === planetaryDayRuler,
      isPlanetaryHourRuler: planet === planetaryHourRuler,
      receptions: [],
    });
  }

  // Compute Receptions & Mutual Receptions (Domicile / Exaltation / Triplicity+Term)
  const reportByPlanet = new Map<TraditionalPlanet, PlanetDignity>(
    planetReports.map((r) => [r.planet, r])
  );
  const mutualReceptions: DignityReport['mutualReceptions'] = [];
  const seenMutual = new Set<string>();

  for (const pA of planetReports) {
    const checkTargets: Array<{ target: TraditionalPlanet; type: ReceptionLink['type'] }> = [];
    if (pA.rulers.domicile !== pA.planet) {
      checkTargets.push({ target: pA.rulers.domicile, type: 'domicile' });
    }
    if (pA.rulers.exaltation && pA.rulers.exaltation !== pA.planet) {
      checkTargets.push({ target: pA.rulers.exaltation, type: 'exaltation' });
    }

    for (const item of checkTargets) {
      const pB = reportByPlanet.get(item.target);
      if (!pB) continue;
      let bReceivesA: string | null = null;
      if (pB.rulers.domicile === pA.planet) bReceivesA = 'domicile';
      else if (pB.rulers.exaltation === pA.planet) bReceivesA = 'exaltation';

      const mutual = bReceivesA !== null;
      pA.receptions.push({
        target: item.target,
        type: item.type,
        mutual,
      });

      if (mutual && bReceivesA) {
        const key = [pA.planet, pB.planet].sort().join('-');
        if (!seenMutual.has(key)) {
          seenMutual.add(key);
          mutualReceptions.push({
            planetA: pA.planet,
            planetB: pB.planet,
            dignityAtoB: item.type,
            dignityBtoA: bReceivesA,
          });
        }
      }
    }
  }

  // Compute Major Arabic / Hellenistic Lots
  const moonLon = byId.get('Moon')?.ecliptic.lon ?? 0;
  const venusLon = byId.get('Venus')?.ecliptic.lon ?? 0;
  const mercuryLon = byId.get('Mercury')?.ecliptic.lon ?? 0;
  const marsLon = byId.get('Mars')?.ecliptic.lon ?? 0;

  const useDayFormula = !sectFormulaForLots || isDayChart;

  const fortuneLon = useDayFormula
    ? norm360(ascLon + moonLon - sunLon)
    : norm360(ascLon + sunLon - moonLon);
  const spiritLon = useDayFormula
    ? norm360(ascLon + sunLon - moonLon)
    : norm360(ascLon + moonLon - sunLon);
  const erosLon = useDayFormula
    ? norm360(ascLon + venusLon - spiritLon)
    : norm360(ascLon + spiritLon - venusLon);
  const necessityLon = useDayFormula
    ? norm360(ascLon + fortuneLon - mercuryLon)
    : norm360(ascLon + mercuryLon - fortuneLon);
  const courageLon = useDayFormula
    ? norm360(ascLon + fortuneLon - marsLon)
    : norm360(ascLon + marsLon - fortuneLon);

  const makeLot = (
    id: ArabicLot['id'],
    lon: number,
    formulaLabel: string
  ): ArabicLot => {
    const signIndex = getSignIndex(lon);
    return {
      id,
      lon,
      signIndex,
      signDeg: getSignDegree(lon),
      house: findHouseForLongitude(lon, cusps),
      ruler: ZODIAC_SIGNS[signIndex].traditionalRuler,
      formulaLabel,
    };
  };

  const lots: ArabicLot[] = [
    makeLot('PartOfFortune', fortuneLon, useDayFormula ? 'ASC + ☽ - ☉' : 'ASC + ☉ - ☽'),
    makeLot('PartOfSpirit', spiritLon, useDayFormula ? 'ASC + ☉ - ☽' : 'ASC + ☽ - ☉'),
    makeLot('PartOfEros', erosLon, useDayFormula ? 'ASC + ♀ - Spirit' : 'ASC + Spirit - ♀'),
    makeLot('PartOfNecessity', necessityLon, useDayFormula ? 'ASC + Fortune - ☿' : 'ASC + ☿ - Fortune'),
    makeLot('PartOfCourage', courageLon, useDayFormula ? 'ASC + Fortune - ♂' : 'ASC + ♂ - Fortune'),
  ];

  // Quick Almuten candidate: highest combined essential score + planetary day/hour weight
  let almuten: TraditionalPlanet = 'Sun';
  let bestScore = -999;
  for (const r of planetReports) {
    const score = r.essentialScore + (r.isPlanetaryDayRuler ? 7 : 0) + (r.isPlanetaryHourRuler ? 6 : 0);
    if (score > bestScore) {
      bestScore = score;
      almuten = r.planet;
    }
  }

  return {
    isDayChart,
    sectLight: isDayChart ? 'Sun' : 'Moon',
    almutenFigurisCandidate: almuten,
    planets: planetReports,
    mutualReceptions,
    lots,
  };
}
