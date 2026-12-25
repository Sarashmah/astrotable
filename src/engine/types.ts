export type TraditionalPlanet =
  | 'Sun'
  | 'Moon'
  | 'Mercury'
  | 'Venus'
  | 'Mars'
  | 'Jupiter'
  | 'Saturn';

export type OuterPlanet = 'Uranus' | 'Neptune' | 'Pluto';

export type AsteroidId = 'Chiron' | 'Ceres' | 'Pallas' | 'Juno' | 'Vesta';

export type MajorPlanet = TraditionalPlanet | OuterPlanet;

export type BodyId =
  | MajorPlanet
  | AsteroidId
  | 'Earth'
  | 'TrueNode'
  | 'MeanNode'
  | 'SouthNode'
  | 'MeanLilith'
  | 'ASC'
  | 'MC'
  | 'DSC'
  | 'IC'
  | 'Vertex'
  | 'EastPoint'
  | 'PartOfFortune'
  | 'PartOfSpirit';

export type ObserverCenter =
  | 'geocentric'
  | 'topocentric'
  | 'heliocentric'
  | 'planetocentric';

export type PlanetCenterId =
  | 'Mercury'
  | 'Venus'
  | 'Mars'
  | 'Jupiter'
  | 'Saturn'
  | 'Uranus'
  | 'Neptune'
  | 'Pluto';

export type ZodiacSystem = 'tropical' | 'sidereal' | 'draconic';

export type AyanamsaId =
  | 'lahiri'
  | 'fagan_bradley'
  | 'true_spica'
  | 'aldebaran_15tau'
  | 'raman'
  | 'krishnamurti'
  | 'custom';

export type EclipticEpoch = 'trueOfDate' | 'meanOfDate' | 'j2000';

export type HouseSystemId =
  | 'placidus'
  | 'koch'
  | 'topocentric'
  | 'regiomontanus'
  | 'campanus'
  | 'alcabitius'
  | 'porphyry'
  | 'krusinski'
  | 'whole_sign'
  | 'equal'
  | 'equal_mc'
  | 'vehlow'
  | 'morinus'
  | 'meridian'
  | 'horizontal'
  | 'sripati';

export type AspectTypeId =
  | 'conjunction'
  | 'opposition'
  | 'trine'
  | 'square'
  | 'sextile'
  | 'quincunx'
  | 'semisextile'
  | 'semisquare'
  | 'sesquisquare'
  | 'quintile'
  | 'biquintile'
  | 'parallel'
  | 'contraparallel';

export type ElementType = 'fire' | 'earth' | 'air' | 'water';
export type ModalityType = 'cardinal' | 'fixed' | 'mutable';

export interface GeoLocation {
  name: string;
  nameEn?: string;
  country?: string;
  latitude: number; // degrees North (+), South (-)
  longitude: number; // degrees East (+), West (-)
  elevation: number; // meters above sea level
  timezone: string; // IANA timezone e.g. 'Asia/Shanghai'
  manualUtcOffsetMinutes?: number | null; // Optional override for IANA tz
}

export interface ChartSettings {
  zodiacSystem: ZodiacSystem;
  ayanamsa: AyanamsaId;
  customAyanamsaDeg: number;
  observerCenter: ObserverCenter;
  centerPlanet: PlanetCenterId;
  eclipticEpoch: EclipticEpoch;
  houseSystem: HouseSystemId;
  nodeType: 'true' | 'mean';
  includeMinorAspects: boolean;
  /** Independent orb (in degrees) per aspect type; Ptolemaic majors default to 8.5° (8°30') */
  aspectOrbs: Record<AspectTypeId, number>;
  /** Individual enable/disable toggle per aspect type */
  enabledAspects: Record<AspectTypeId, boolean>;
  traditionalMode: boolean; // emphasizes classical 7 planets & traditional rulers
  sectFormulaForLots: boolean; // Day vs Night Part of Fortune reversal
  useTrueSolarTimeForGanzhi: boolean;
  compareBaselineTropical: boolean; // Show side-by-side comparison column against Tropical Geocentric
  showEphemerisSource: boolean; // Show ephemeris attribution badge on UI & PDF exports
  fixedStarOrbDeg: number; // Default 1.5° (1°30') conjunction orb for major fixed stars
  showFixedStarsOnWheel: boolean; // Highlight conjoined fixed stars on chart wheel rim
  /** Per-element visibility toggle on the Chart Wheel (PartOfFortune defaults to true) */
  visibleWheelBodies?: Partial<Record<BodyId, boolean>>;
}

export interface EphemerisSourceInfo {
  providerId: string;
  engineName: string;
  shortBadgeZh: string;
  shortBadgeEn: string;
  planetaryTheoryZh: string;
  planetaryTheoryEn: string;
  lunarTheoryZh: string;
  lunarTheoryEn: string;
  deltaTSource: string;
  calendarStandardZh: string;
  calendarStandardEn: string;
  referenceComparisonZh: string;
  referenceComparisonEn: string;
  precisionSummaryZh: string;
  precisionSummaryEn: string;
}

export interface EclipticCoord {
  lon: number; // 0..360 deg
  lat: number; // -90..90 deg
  distanceAu: number;
  speedLon: number; // deg / day
  speedLat: number; // deg / day
  signIndex: number; // 0..11 (0=Aries)
  signDeg: number; // 0..30
}

export interface EquatorialCoord {
  raHours: number; // 0..24
  raDeg: number; // 0..360
  decDeg: number; // -90..90
  speedDecDegPerDay?: number; // deg / day declination rate for Parallel applying/separating
  isOutOfBounds: boolean; // |dec| > true obliquity
}

export interface HorizontalCoord {
  altitudeDeg: number;
  azimuthDeg: number; // 0=N, 90=E, 180=S, 270=W
}

export interface BodyPosition {
  id: BodyId;
  category: 'luminary' | 'personal' | 'social' | 'outer' | 'asteroid' | 'node' | 'point' | 'angle' | 'lot';
  /** Reference Tropical Geocentric True-of-Date position (baseline for comparison) */
  baseline: EclipticCoord;
  /** Active transformed position (respects ZodiacSystem + ObserverCenter + EclipticEpoch) */
  ecliptic: EclipticCoord;
  /** Signed shortest angular difference: ecliptic.lon - baseline.lon (-180..+180) */
  deltaLon: number;
  equatorial: EquatorialCoord;
  horizontal: HorizontalCoord;
  heliocentric: {
    lon: number;
    lat: number;
    distanceAu: number;
  };
  retrograde: boolean;
  stationary: boolean;
  house: number; // 1..12
  traditionalRuler: TraditionalPlanet;
  modernRuler: MajorPlanet;
  magnitude: number | null;
  illumination: number | null; // 0..1
}

export interface HouseCusp {
  house: number; // 1..12
  lon: number; // 0..360 in active zodiac
  baselineLon: number; // Tropical geocentric cusp
  signIndex: number;
  signDeg: number;
  traditionalRuler: TraditionalPlanet;
  modernRuler: MajorPlanet;
}

export interface HouseSystemResult {
  system: HouseSystemId;
  fallbackUsed: boolean; // e.g., polar latitudes falling back to Porphyry/Equal
  cusps: HouseCusp[]; // 12 items, index 0 = House 1
  asc: number;
  mc: number;
  dsc: number;
  ic: number;
  tropicalAsc: number; // Always Tropical True-of-Date ASC (for equatorial declinations)
  tropicalMc: number;
  tropicalDsc: number;
  tropicalIc: number;
  vertex: number;
  eastPoint: number;
  armc: number; // Right Ascension of MC in deg
  obliquity: number; // True obliquity in deg
}

export interface AspectDefinition {
  id: AspectTypeId;
  angle: number;
  defaultOrb: number;
  major: boolean;
  dimension: 'longitude' | 'declination';
  nature: 'conjunction' | 'harmonious' | 'hard' | 'minor';
}

export interface AspectRecord {
  id: string;
  bodyA: BodyId;
  bodyB: BodyId;
  type: AspectTypeId;
  dimension: 'longitude' | 'declination';
  exactAngle: number;
  actualAngle: number;
  orb: number; // |actualAngle - exactAngle| (or |decA - decB| / |decA + decB| for declination parallels)
  maxOrb: number;
  strength: number; // 0..1 (1 = exact)
  applying: boolean | null; // true = applying, false = separating, null = stationary/unknown
  nature: 'conjunction' | 'harmonious' | 'hard' | 'minor';
  major: boolean;
}

export interface FixedStarPosition {
  id: string;
  nameEn: string;
  nameZh: string;
  bayer: string;
  constellation: string;
  magnitude: number;
  nature: string; // Classical planetary nature e.g. 'Mars / Jupiter'
  tier: 'royal' | 'behenian' | 'major';
  tropicalLon: number;
  lon: number; // Active zodiac longitude
  lat: number; // Ecliptic latitude
  raHours: number;
  decDeg: number;
  signIndex: number;
  signDeg: number;
}

export interface FixedStarConjunction {
  id: string;
  bodyId: BodyId;
  star: FixedStarPosition;
  orbLon: number; // Ecliptic longitude separation (deg)
  trueSeparationDeg: number; // 3D spherical angular separation (deg)
  isDeclinationParallel: boolean; // Also parallel in declination within 1.5°
}

export interface EclipseEvent {
  id: string;
  category: 'solar' | 'lunar';
  kind: 'total' | 'annular' | 'partial' | 'penumbral';
  peakUtc: Date;
  jd: number;
  eclipticLon: number; // Active zodiac longitude of Sun (solar) or Moon (lunar)
  tropicalLon: number;
  signIndex: number;
  signDeg: number;
  obscuration: number | null; // 0..1
  durationMinutes: number | null; // Totality (if total) or partial duration
  globalLat: number | null;
  globalLon: number | null;
  localVisible: boolean;
  localPeakUtc: Date | null;
  localStartUtc: Date | null;
  localEndUtc: Date | null;
  localAltitudeDeg: number | null;
  localObscuration: number | null;
}

export type SolarCondition = 'sun' | 'cazimi' | 'combust' | 'under_beams' | 'free';

export type DignityKind = 'domicile' | 'exaltation' | 'triplicity' | 'term' | 'face';

export interface ReceptionLink {
  /** The host planet whose dignity receives this planet */
  host: TraditionalPlanet;
  /** All dignities the host holds at this planet's degree (merged if e.g. domicile + exaltation) */
  dignities: DignityKind[];
  /** Whether a Mutual Reception exists between this planet and host */
  mutual: boolean;
  /** If mutual, the dignities this planet holds at the host's degree */
  mutualDignities?: DignityKind[];
  /** Ptolemaic aspect connecting the two planets, if any */
  aspectType: AspectTypeId | null;
  aspectOrb: number | null;
}

export interface MutualReceptionPair {
  planetA: TraditionalPlanet;
  planetB: TraditionalPlanet;
  /** Dignities planetB holds over planetA's position (how B receives A) */
  bReceivesA: DignityKind[];
  /** Dignities planetA holds over planetB's position (how A receives B) */
  aReceivesB: DignityKind[];
  /** Connecting Ptolemaic aspect, if any (null = sign-only / disconnected mutual reception) */
  aspectType: AspectTypeId | null;
  aspectOrb: number | null;
  /** True if at least one side is domicile or exaltation on both sides */
  major: boolean;
}

export interface PlanetDignity {
  planet: TraditionalPlanet;
  lon: number;
  signIndex: number;
  signDeg: number;
  domicile: boolean;
  exaltation: boolean;
  triplicity: boolean;
  /** True if planet is the 3rd Dorothean Participating triplicity ruler of its sign */
  triplicityParticipating: boolean;
  term: boolean;
  face: boolean;
  detriment: boolean;
  fall: boolean;
  peregrine: boolean;
  essentialScore: number;
  rulers: {
    domicile: TraditionalPlanet;
    exaltation: TraditionalPlanet | null;
    triplicity: [TraditionalPlanet, TraditionalPlanet, TraditionalPlanet];
    term: TraditionalPlanet;
    termRange: [number, number];
    face: TraditionalPlanet;
    faceRange: [number, number];
    faceDecan: 1 | 2 | 3;
  };
  solarCondition: SolarCondition;
  elongationFromSun: number;
  orientality: 'oriental' | 'occidental' | 'none';
  sectStatus: 'in_sect' | 'contrary' | 'neutral';
  hayz: boolean;
  isPlanetaryDayRuler: boolean;
  isPlanetaryHourRuler: boolean;
  receptions: ReceptionLink[];
}

export interface ArabicLot {
  id: 'PartOfFortune' | 'PartOfSpirit' | 'PartOfEros' | 'PartOfNecessity' | 'PartOfCourage';
  lon: number;
  signIndex: number;
  signDeg: number;
  house: number;
  ruler: TraditionalPlanet;
  formulaLabel: string;
}

export interface PrenatalNewMoonInfo {
  utcDate: Date;
  lon: number;
  signIndex: number;
  signDeg: number;
  house: number;
  daysBeforeChart: number;
  rulers: {
    domicile: TraditionalPlanet;
    exaltation: TraditionalPlanet | null;
    triplicity: [TraditionalPlanet, TraditionalPlanet, TraditionalPlanet];
    term: TraditionalPlanet;
    termRange: [number, number];
    face: TraditionalPlanet;
    faceRange: [number, number];
  };
}

export interface DignityReport {
  isDayChart: boolean;
  sectLight: 'Sun' | 'Moon';
  almutenFigurisCandidate: TraditionalPlanet;
  almutenScores: Record<TraditionalPlanet, number>;
  prenatalSyzygyLon: number;
  prenatalSyzygyType: 'new' | 'full';
  /** Most recent New Moon strictly prior to the chart timestamp */
  prenatalNewMoon: PrenatalNewMoonInfo | null;
  planets: PlanetDignity[];
  mutualReceptions: MutualReceptionPair[];
  lots: ArabicLot[];
}

export interface GregorianDateInfo {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number; // 0=Sunday..6=Saturday
  isoWeek: number;
  dayOfYear: number;
  formattedDate: string;
  formattedTime: string;
}

export interface JulianDateInfo {
  year: number;
  month: number;
  day: number;
  weekday: number;
  gregorianMinusJulianDays: number;
  isBeforeReform: boolean; // before 1582-10-15 Gregorian
  formattedDate: string;
}

export interface ChineseCalendarInfo {
  lunarYear: number;
  lunarMonth: number; // 1..12
  lunarDay: number; // 1..30
  isLeapMonth: boolean;
  zodiacIndex: number; // 0=Rat..11=Pig
  ganzhiYear: string;
  ganzhiMonth: string;
  ganzhiDay: string;
  ganzhiHour: string;
  lunarDateTextZh: string;
  lunarDateTextEn: string;
  solarTermIndex: number; // 0..23 (0=Spring Equinox / or Xiaohan - we use 0=Chunfen/0deg ecliptic mapped cleanly)
  solarTermNameZh: string;
  solarTermNameEn: string;
  solarTermStartUtc: Date;
  nextSolarTermNameZh: string;
  nextSolarTermNameEn: string;
  nextSolarTermUtc: Date;
  solarTermProgress: number; // 0..1
  sunTropicalLon: number;
}

export interface IslamicDateInfo {
  tabular: {
    year: number;
    month: number; // 1..12
    day: number; // 1..30
    monthNameEn: string;
    monthNameZh: string;
    monthNameAr: string;
    formatted: string;
  };
  umalqura: {
    year: number;
    month: number;
    day: number;
    monthNameEn: string;
    monthNameZh: string;
    formatted: string;
  } | null;
  afterLocalSunset: boolean; // Islamic day begins at sunset
}

export interface PlanetaryHourSlot {
  index: number; // 1..24 overall
  periodIndex: number; // 1..12 within day or night
  isDay: boolean;
  ruler: TraditionalPlanet;
  startUtc: Date;
  endUtc: Date;
  isCurrent: boolean;
}

export interface PlanetaryTimeInfo {
  planetaryDayRuler: TraditionalPlanet; // Classical day (sunrise -> next sunrise)
  civilWeekdayRuler: TraditionalPlanet; // Civil midnight-based weekday ruler
  beforeSunrise: boolean;
  currentHourRuler: TraditionalPlanet;
  currentPeriodIndex: number; // 1..12
  isDayHour: boolean;
  dayHourLengthMinutes: number;
  nightHourLengthMinutes: number;
  sunriseUtc: Date | null;
  sunsetUtc: Date | null;
  nextSunriseUtc: Date | null;
  hours: PlanetaryHourSlot[];
}

export interface TimeScalesInfo {
  utcDate: Date;
  utcIso: string;
  timezone: string;
  utcOffsetMinutes: number;
  jd: number;
  jde: number;
  mjd: number;
  deltaTSeconds: number;
  gmstHours: number;
  lstHours: number;
  lmtHours: number;
  tstHours: number;
  equationOfTimeMinutes: number;
  trueObliquityDeg: number;
  nutationLonArcsec: number;
}

export interface CalendarBundle {
  gregorian: GregorianDateInfo;
  julian: JulianDateInfo;
  chinese: ChineseCalendarInfo;
  islamic: IslamicDateInfo;
  planetaryTime: PlanetaryTimeInfo;
  timeScales: TimeScalesInfo;
}

export interface BodyRiseSet {
  id: MajorPlanet;
  riseUtc: Date | null;
  transitUtc: Date | null;
  transitAltitudeDeg: number | null;
  setUtc: Date | null;
  magnitude: number | null;
  distanceAu: number;
  illumination: number | null;
  isUpNow: boolean;
}

export interface ObservatoryReport {
  sunriseUtc: Date | null;
  solarNoonUtc: Date | null;
  sunsetUtc: Date | null;
  dayLengthMinutes: number | null;
  civilDawnUtc: Date | null;
  civilDuskUtc: Date | null;
  nauticalDawnUtc: Date | null;
  nauticalDuskUtc: Date | null;
  astroDawnUtc: Date | null;
  astroDuskUtc: Date | null;
  moonPhaseDeg: number; // 0=New, 90=First Quarter, 180=Full, 270=Last Quarter
  moonIllumination: number; // 0..1
  moonPhaseKey:
    | 'new'
    | 'waxing_crescent'
    | 'first_quarter'
    | 'waxing_gibbous'
    | 'full'
    | 'waning_gibbous'
    | 'last_quarter'
    | 'waning_crescent';
  nextNewMoonUtc: Date | null;
  nextFullMoonUtc: Date | null;
  nextSolarEclipse: { peakUtc: Date; kind: string } | null;
  nextLunarEclipse: { peakUtc: Date; kind: string } | null;
  bodies: BodyRiseSet[];
}

export interface ChartSnapshot {
  timestampUtc: Date;
  location: GeoLocation;
  settings: ChartSettings;
  ephemerisSource: EphemerisSourceInfo;
  ayanamsaDeg: number; // active ayanamsa offset (0 if tropical)
  draconicOffsetDeg: number; // active north node longitude if draconic, else 0
  frameDescription: string;
  calendars: CalendarBundle;
  houses: HouseSystemResult;
  bodies: BodyPosition[];
  aspects: AspectRecord[];
  dignities: DignityReport;
  observatory: ObservatoryReport;
  fixedStars: FixedStarPosition[];
  fixedStarConjunctions: FixedStarConjunction[];
}

export interface SavedProfile {
  id: string;
  name: string;
  notes: string;
  utcIso: string;
  location: GeoLocation;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}
