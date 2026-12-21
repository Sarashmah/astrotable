import * as Astronomy from 'astronomy-engine';
import {
  CalendarBundle,
  ChineseCalendarInfo,
  GregorianDateInfo,
  GeoLocation,
  IslamicDateInfo,
  JulianDateInfo,
  PlanetaryHourSlot,
  PlanetaryTimeInfo,
  TimeScalesInfo,
  TraditionalPlanet,
} from './types';
import {
  dateToJd,
  equationOfTimeMinutes,
  gmstHours,
  jdToMjd,
  makeUtcDate,
  MS_PER_DAY,
  norm24,
  norm360,
  pad2,
  utcToWallClock,
} from './math';

// ============================================================================
// 1. GREGORIAN & JULIAN CALENDARS (Exact Meeus / Fliegel-Van Flandern JDN)
// ============================================================================

/** Convert Gregorian civil date (year astronomical: 1 BCE = 0) to integer JDN (at noon) */
export function gregorianToJdn(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

/** Convert integer JDN to proleptic Gregorian civil date */
export function jdnToGregorian(jdn: number): { year: number; month: number; day: number } {
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  const day = e - Math.floor((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * Math.floor(m / 10);
  const year = 100 * b + d - 4800 + Math.floor(m / 10);
  return { year, month, day };
}

/** Convert Julian Calendar date (year astronomical: 1 BCE = 0) to integer JDN */
export function julianToJdn(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return day + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - 32083;
}

/** Convert integer JDN to Julian Calendar date */
export function jdnToJulian(jdn: number): { year: number; month: number; day: number } {
  const c = jdn + 32082;
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  const day = e - Math.floor((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * Math.floor(m / 10);
  const year = d - 4800 + Math.floor(m / 10);
  return { year, month, day };
}

/** Weekday from integer JDN: 0 = Sunday .. 6 = Saturday */
export function jdnToWeekday(jdn: number): number {
  return (((jdn + 1) % 7) + 7) % 7;
}

function getIsoWeekAndDayOfYear(year: number, month: number, day: number): { isoWeek: number; dayOfYear: number } {
  const d = makeUtcDate(year, month, day);
  const startOfYear = makeUtcDate(year, 1, 1);
  const dayOfYear = Math.floor((d.getTime() - startOfYear.getTime()) / MS_PER_DAY) + 1;

  const target = makeUtcDate(year, month, day);
  const dayNr = (target.getUTCDay() + 6) % 7; // Mon=0..Sun=6
  target.setUTCDate(target.getUTCDate() - dayNr + 3);
  const firstThursday = target.getTime();
  target.setUTCMonth(0, 1);
  if (target.getUTCDay() !== 4) {
    target.setUTCMonth(0, 1 + ((4 - target.getUTCDay() + 7) % 7));
  }
  const isoWeek = 1 + Math.ceil((firstThursday - target.getTime()) / 604800000);
  return { isoWeek, dayOfYear };
}

function formatCalDate(year: number, month: number, day: number): string {
  const yStr = year <= 0 ? `${Math.abs(year) + 1} BCE` : String(year).padStart(4, '0');
  return `${yStr}-${pad2(month)}-${pad2(day)}`;
}

// ============================================================================
// 2. ISLAMIC (HIJRI) CALENDAR (Tabular Civil Epoch + Umm al-Qura Reference)
// ============================================================================

export const ISLAMIC_MONTHS: readonly { en: string; zh: string; ar: string }[] = [
  { en: 'Muharram', zh: '穆哈兰姆月（圣月）', ar: 'مُحَرَّم' },
  { en: 'Safar', zh: '色法尔月', ar: 'صَفَر' },
  { en: "Rabi' al-Awwal", zh: '赖比尔·敖外鲁月', ar: 'رَبِيع ٱلْأَوَّل' },
  { en: "Rabi' al-Thani", zh: '赖比尔·阿色尼月', ar: 'رَبِيع ٱلثَّانِي' },
  { en: 'Jumada al-Ula', zh: '主马达·敖外鲁月', ar: 'جُمَادَىٰ ٱلْأُولَىٰ' },
  { en: 'Jumada al-Akhirah', zh: '主马达·阿色尼月', ar: 'جُمَادَىٰ ٱلْآخِرَة' },
  { en: 'Rajab', zh: '赖哲卜月', ar: 'رَجَب' },
  { en: "Sha'ban", zh: '舍尔邦月', ar: 'شَعْبَان' },
  { en: 'Ramadan', zh: '赖买丹月（斋月）', ar: 'رَمَضَان' },
  { en: 'Shawwal', zh: '闪瓦鲁月', ar: 'شَوَّال' },
  { en: "Dhu al-Qi'dah", zh: '都尔喀尔德月', ar: 'ذُو ٱلْقَعْدَة' },
  { en: 'Dhu al-Hijjah', zh: '都尔黑哲月（朝觐月）', ar: 'ذُو ٱلْحِجَّة' },
];

/**
 * Convert integer JDN to Islamic Tabular Calendar (Civil Epoch, Friday 16 July 622 CE Julian = JDN 1948440).
 * Standard 30-year cycle (10,631 days; leap years 2,5,7,10,13,16,18,21,24,26,29).
 */
export function jdnToIslamicTabular(jdn: number): { year: number; month: number; day: number } {
  const l = jdn - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  const l2 = l - 10631 * n + 354;
  const j =
    Math.floor((10985 - l2) / 5316) * Math.floor((50 * l2) / 17719) +
    Math.floor(l2 / 5670) * Math.floor((43 * l2) / 15238);
  const l3 =
    l2 -
    Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
    29;
  const month = Math.floor((24 * l3) / 709);
  const day = l3 - Math.floor((709 * month) / 24);
  const year = 30 * n + j - 30;
  return { year, month, day };
}

/** Convert Islamic Tabular date (Civil Epoch) to integer JDN */
export function islamicTabularToJdn(year: number, month: number, day: number): number {
  return (
    Math.floor((11 * year + 3) / 30) +
    354 * year +
    30 * month -
    Math.floor((month - 1) / 2) +
    day +
    1948440 -
    385
  );
}

function getUmalquraDate(date: Date, timeZone: string): IslamicDateInfo['umalqura'] {
  try {
    const fmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
      timeZone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
    });
    const parts = fmt.formatToParts(date);
    const year = Number(parts.find((p) => p.type === 'year')?.value);
    const month = Number(parts.find((p) => p.type === 'month')?.value);
    const day = Number(parts.find((p) => p.type === 'day')?.value);
    if (!year || !month || !day || month < 1 || month > 12) return null;
    const mInfo = ISLAMIC_MONTHS[month - 1];
    return {
      year,
      month,
      day,
      monthNameEn: mInfo.en,
      monthNameZh: mInfo.zh,
      formatted: `${year} AH · ${pad2(month)}-${pad2(day)}`,
    };
  } catch {
    return null;
  }
}

// ============================================================================
// 3. CHINESE LUNAR CALENDAR, GANZHI & 24 SOLAR TERMS (GB/T 33661-2017)
// ============================================================================

export const HEAVENLY_STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'] as const;
export const EARTHLY_BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'] as const;
export const ZODIAC_ANIMALS_ZH = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'] as const;
export const ZODIAC_ANIMALS_EN = [
  'Rat',
  'Ox',
  'Tiger',
  'Rabbit',
  'Dragon',
  'Snake',
  'Horse',
  'Goat',
  'Monkey',
  'Rooster',
  'Dog',
  'Pig',
] as const;

const LUNAR_MONTH_NAMES_ZH = [
  '正月',
  '二月',
  '三月',
  '四月',
  '五月',
  '六月',
  '七月',
  '八月',
  '九月',
  '十月',
  '冬月',
  '腊月',
] as const;

const LUNAR_DAY_NAMES_ZH = [
  '初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
  '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
  '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十',
] as const;

/** Indexed by Math.floor(sunTropicalLon / 15) from 0° (Vernal Equinox 春分) */
export const SOLAR_TERMS_24: readonly { deg: number; zh: string; en: string; isZhongqi: boolean }[] = [
  { deg: 0, zh: '春分', en: 'Vernal Equinox (Chunfen)', isZhongqi: true },
  { deg: 15, zh: '清明', en: 'Pure Brightness (Qingming)', isZhongqi: false },
  { deg: 30, zh: '谷雨', en: 'Grain Rain (Guyu)', isZhongqi: true },
  { deg: 45, zh: '立夏', en: 'Start of Summer (Lixia)', isZhongqi: false },
  { deg: 60, zh: '小满', en: 'Grain Buds (Xiaoman)', isZhongqi: true },
  { deg: 75, zh: '芒种', en: 'Grain in Ear (Mangzhong)', isZhongqi: false },
  { deg: 90, zh: '夏至', en: 'Summer Solstice (Xiazhi)', isZhongqi: true },
  { deg: 105, zh: '小暑', en: 'Minor Heat (Xiaoshu)', isZhongqi: false },
  { deg: 120, zh: '大暑', en: 'Major Heat (Dashu)', isZhongqi: true },
  { deg: 135, zh: '立秋', en: 'Start of Autumn (Liqiu)', isZhongqi: false },
  { deg: 150, zh: '处暑', en: 'End of Heat (Chushu)', isZhongqi: true },
  { deg: 165, zh: '白露', en: 'White Dew (Bailu)', isZhongqi: false },
  { deg: 180, zh: '秋分', en: 'Autumnal Equinox (Qiufen)', isZhongqi: true },
  { deg: 195, zh: '寒露', en: 'Cold Dew (Hanlu)', isZhongqi: false },
  { deg: 210, zh: '霜降', en: 'Frost Descent (Shuangjiang)', isZhongqi: true },
  { deg: 225, zh: '立冬', en: 'Start of Winter (Lidong)', isZhongqi: false },
  { deg: 240, zh: '小雪', en: 'Minor Snow (Xiaoxue)', isZhongqi: true },
  { deg: 255, zh: '大雪', en: 'Major Snow (Daxue)', isZhongqi: false },
  { deg: 270, zh: '冬至', en: 'Winter Solstice (Dongzhi)', isZhongqi: true },
  { deg: 285, zh: '小寒', en: 'Minor Cold (Xiaohan)', isZhongqi: false },
  { deg: 300, zh: '大寒', en: 'Major Cold (Dahan)', isZhongqi: true },
  { deg: 315, zh: '立春', en: 'Start of Spring (Lichun)', isZhongqi: false },
  { deg: 330, zh: '雨水', en: 'Rain Water (Yushui)', isZhongqi: true },
  { deg: 345, zh: '惊蛰', en: 'Awakening of Insects (Jingzhe)', isZhongqi: false },
];

const UTC8_OFFSET_MS = 8 * 3600 * 1000;

/** Convert a UTC Date into Beijing Time (UTC+8) integer day number (days since 1970-01-01 CST) */
function toCstDayNumber(utcDate: Date): number {
  return Math.floor((utcDate.getTime() + UTC8_OFFSET_MS) / MS_PER_DAY);
}

interface LunarMonthSpan {
  startCstDay: number;
  endCstDay: number; // exclusive
  lunarYear: number;
  month: number; // 1..12
  isLeap: boolean;
}

const suiCache = new Map<number, LunarMonthSpan[]>();

/**
 * Compute all lunar months for the Sui (冬至 to next 冬至) anchored at `wsYear` (Gregorian year of first Winter Solstice).
 * Strictly implements GB/T 33661-2017 astronomical rules in UTC+8 using true New Moons and true Major Solar Terms.
 */
function buildSuiMonths(wsYear: number): LunarMonthSpan[] {
  const cached = suiCache.get(wsYear);
  if (cached) return cached;

  // 1. Find Winter Solstice of wsYear (Dec ~21) and wsYear+1 (safe for years 0..99 via makeUtcDate)
  const ws1Time = Astronomy.SearchSunLongitude(270, makeUtcDate(wsYear, 12, 1), 35);
  const ws2Time = Astronomy.SearchSunLongitude(270, makeUtcDate(wsYear + 1, 12, 1), 35);
  if (!ws1Time || !ws2Time) {
    return [];
  }
  const ws1CstDay = toCstDayNumber(ws1Time.date);
  const ws2CstDay = toCstDayNumber(ws2Time.date);

  // 2. Find New Moon on or immediately before ws1CstDay
  let searchStart = new Date(ws1Time.date.getTime() - 32 * MS_PER_DAY);
  const newMoonDays: number[] = [];
  for (let i = 0; i < 16; i++) {
    const nm = Astronomy.SearchMoonPhase(0, searchStart, 35);
    if (!nm) break;
    const nmDay = toCstDayNumber(nm.date);
    if (newMoonDays.length === 0 || nmDay > newMoonDays[newMoonDays.length - 1]) {
      newMoonDays.push(nmDay);
    }
    searchStart = new Date(nm.date.getTime() + 26 * MS_PER_DAY);
    if (nmDay > ws2CstDay + 32) break;
  }

  // Locate M0 = last New Moon with nmDay <= ws1CstDay, and Mn = last New Moon with nmDay <= ws2CstDay
  let idxStart = 0;
  let idxEnd = newMoonDays.length - 1;
  for (let i = 0; i < newMoonDays.length; i++) {
    if (newMoonDays[i] <= ws1CstDay) idxStart = i;
    if (newMoonDays[i] <= ws2CstDay) idxEnd = i;
  }

  const suiNewMoons = newMoonDays.slice(idxStart, idxEnd + 1); // length is 13 (12 months) or 14 (13 months with leap)
  const monthCount = suiNewMoons.length - 1;

  // 3. Collect all Major Terms (Zhongqi, multiples of 30 deg) in this Sui in CST day numbers
  const zhongqiDays = new Set<number>();
  if (monthCount === 13) {
    // Only need Zhongqi check when there are 13 months between two Winter Solstices
    let curLon = 270;
    let curSearch = new Date(ws1Time.date.getTime() - 2 * MS_PER_DAY);
    for (let k = 0; k < 13; k++) {
      const zq = Astronomy.SearchSunLongitude(curLon, curSearch, 40);
      if (zq) {
        zhongqiDays.add(toCstDayNumber(zq.date));
        curSearch = new Date(zq.date.getTime() + 20 * MS_PER_DAY);
      }
      curLon = (curLon + 30) % 360;
    }
  }

  // Find first month index (1..12) lacking a Zhongqi when monthCount === 13
  let leapIdx = -1;
  if (monthCount === 13) {
    for (let i = 1; i < monthCount; i++) {
      const startD = suiNewMoons[i];
      const endD = suiNewMoons[i + 1];
      let hasZq = false;
      for (const zqDay of zhongqiDays) {
        if (zqDay >= startD && zqDay < endD) {
          hasZq = true;
          break;
        }
      }
      if (!hasZq) {
        leapIdx = i;
        break;
      }
    }
  }

  // 4. Assign month numbers starting from M0 = Month 11 of lunarYear = wsYear
  const spans: LunarMonthSpan[] = [];
  let curMonth = 11;
  let curLunarYear = wsYear;

  for (let i = 0; i < monthCount; i++) {
    const startCstDay = suiNewMoons[i];
    const endCstDay = suiNewMoons[i + 1];
    if (i === leapIdx) {
      // Repeat previous month number as leap month
      const prev = spans[spans.length - 1];
      spans.push({
        startCstDay,
        endCstDay,
        lunarYear: prev.lunarYear,
        month: prev.month,
        isLeap: true,
      });
    } else {
      spans.push({
        startCstDay,
        endCstDay,
        lunarYear: curLunarYear,
        month: curMonth,
        isLeap: false,
      });
      curMonth += 1;
      if (curMonth > 12) {
        curMonth = 1;
        curLunarYear += 1;
      }
    }
  }

  suiCache.set(wsYear, spans);
  return spans;
}

export function getGanzhiFromIndex(idx60: number): string {
  const n = ((idx60 % 60) + 60) % 60;
  return `${HEAVENLY_STEMS[n % 10]}${EARTHLY_BRANCHES[n % 12]}`;
}

/**
 * Compute Chinese Lunar date, 24 Solar Terms, and Ganzhi Four Pillars for a given UTC Date.
 */
export function computeChineseCalendar(
  utcDate: Date,
  sunTropicalLon: number,
  localClockHour: number,
  useTrueSolarTimeForGanzhi: boolean,
  localCivilJdn: number,
  longitudeDeg: number,
  eotMin: number
): ChineseCalendarInfo {
  const cstDay = toCstDayNumber(utcDate);
  const gregYear = utcDate.getUTCFullYear();

  // Search Sui of gregYear - 1, gregYear, gregYear - 2 to find the span containing cstDay
  let matched: LunarMonthSpan | null = null;
  for (const wsYear of [gregYear - 1, gregYear, gregYear - 2]) {
    const spans = buildSuiMonths(wsYear);
    const found = spans.find((s) => cstDay >= s.startCstDay && cstDay < s.endCstDay);
    if (found) {
      matched = found;
      break;
    }
  }

  const lunarYear = matched ? matched.lunarYear : gregYear;
  const lunarMonth = matched ? matched.month : 1;
  const lunarDay = matched ? cstDay - matched.startCstDay + 1 : 1;
  const isLeapMonth = matched ? matched.isLeap : false;

  // 24 Solar Terms from apparent solar longitude
  const lonNorm = norm360(sunTropicalLon);
  const termIdx = Math.floor(lonNorm / 15) % 24;
  const nextTermIdx = (termIdx + 1) % 24;
  const term = SOLAR_TERMS_24[termIdx];
  const nextTerm = SOLAR_TERMS_24[nextTermIdx];
  const progress = (lonNorm - termIdx * 15) / 15;

  // Exact timestamps for current term start and next term start
  const startSearchBase = new Date(utcDate.getTime() - (progress * 16 + 3) * MS_PER_DAY);
  const curTermEvent = Astronomy.SearchSunLongitude(term.deg, startSearchBase, 25);
  const nextTermEvent = Astronomy.SearchSunLongitude(
    nextTerm.deg,
    new Date(utcDate.getTime() - 1 * MS_PER_DAY),
    25
  );

  // Ganzhi Year Pillar switches at Lichun (315 deg) — safe for all years via makeUtcDate
  const lichunThisYear = Astronomy.SearchSunLongitude(315, makeUtcDate(gregYear, 1, 15), 35);
  const gzYearNum =
    lichunThisYear && utcDate.getTime() < lichunThisYear.date.getTime() ? gregYear - 1 : gregYear;
  const yearStemIdx = (((gzYearNum - 4) % 10) + 10) % 10;
  const yearBranchIdx = (((gzYearNum - 4) % 12) + 12) % 12;
  const ganzhiYear = `${HEAVENLY_STEMS[yearStemIdx]}${EARTHLY_BRANCHES[yearBranchIdx]}`;

  // Lunar year Zodiac animal & stem-branch (switches at Lunar New Year 正月初一)
  const lunarYearGz = getGanzhiFromIndex(lunarYear - 4);
  const zodiacIndex = (((lunarYear - 4) % 12) + 12) % 12;

  // Ganzhi Month Pillar: Lichun (315°) starts Yin month (branch 2, monthOffset 0)
  const angleFromLichun = norm360(lonNorm - 315);
  const gzMonthOffset = Math.floor(angleFromLichun / 30); // 0=寅 .. 11=丑
  const monthBranchIdx = (2 + gzMonthOffset) % 12;
  // Five Tigers Escape (五虎遁): 甲己之年丙作首 -> first month stem = ((yearStemIdx % 5) * 2 + 2) % 10
  const firstMonthStem = ((yearStemIdx % 5) * 2 + 2) % 10;
  const monthStemIdx = (firstMonthStem + gzMonthOffset) % 10;
  const ganzhiMonth = `${HEAVENLY_STEMS[monthStemIdx]}${EARTHLY_BRANCHES[monthBranchIdx]}`;

  // Ganzhi Day & Hour Pillar:
  // When using True Solar Time, derive BOTH True Solar Date (JDN) and True Solar Hour
  // from the continuous true-solar timestamp so midnight wraparound in far-West/far-East cities
  // (e.g., Urumqi 00:30 CST = 22:20 prev-day TST) is 100% exact!
  let baseJdnForGz = localCivilJdn;
  let effectiveHour = localClockHour;
  if (useTrueSolarTimeForGanzhi) {
    const tstMs = utcDate.getTime() + (longitudeDeg / 15.0) * 3600000 + eotMin * 60000;
    const tstDate = new Date(tstMs);
    baseJdnForGz = gregorianToJdn(
      tstDate.getUTCFullYear(),
      tstDate.getUTCMonth() + 1,
      tstDate.getUTCDate()
    );
    effectiveHour =
      tstDate.getUTCHours() +
      tstDate.getUTCMinutes() / 60 +
      tstDate.getUTCSeconds() / 3600;
  }
  // Late Zi hour (23:00-24:00) advances day stem-branch in traditional BaZi
  const dayJdnForGz = effectiveHour >= 23 ? baseJdnForGz + 1 : baseJdnForGz;
  const dayIdx60 = (((dayJdnForGz + 49) % 60) + 60) % 60;
  const dayStemIdx = dayIdx60 % 10;
  const ganzhiDay = getGanzhiFromIndex(dayIdx60);

  // Ganzhi Hour Pillar: Zi = 23:00-01:00 -> branch 0
  const hourBranchIdx = Math.floor(((effectiveHour + 1) % 24) / 2);
  // Five Rats Escape (五鼠遁): 甲己还加甲 -> Zi hour stem = ((dayStemIdx % 5) * 2) % 10
  const hourStemIdx = (((dayStemIdx % 5) * 2) + hourBranchIdx) % 10;
  const ganzhiHour = `${HEAVENLY_STEMS[hourStemIdx]}${EARTHLY_BRANCHES[hourBranchIdx]}`;

  const monthLabelZh = `${isLeapMonth ? '闰' : ''}${LUNAR_MONTH_NAMES_ZH[lunarMonth - 1] ?? `${lunarMonth}月`}`;
  const dayLabelZh = LUNAR_DAY_NAMES_ZH[Math.max(0, Math.min(29, lunarDay - 1))];
  const lunarDateTextZh = `${lunarYearGz}年（${ZODIAC_ANIMALS_ZH[zodiacIndex]}）${monthLabelZh}${dayLabelZh}`;
  const lunarDateTextEn = `${lunarYear} (${ZODIAC_ANIMALS_EN[zodiacIndex]}) ${isLeapMonth ? 'Leap ' : ''}M${lunarMonth} D${lunarDay}`;

  return {
    lunarYear,
    lunarMonth,
    lunarDay,
    isLeapMonth,
    zodiacIndex,
    ganzhiYear,
    ganzhiMonth,
    ganzhiDay,
    ganzhiHour,
    lunarDateTextZh,
    lunarDateTextEn,
    solarTermIndex: termIdx,
    solarTermNameZh: term.zh,
    solarTermNameEn: term.en,
    solarTermStartUtc: curTermEvent ? curTermEvent.date : utcDate,
    nextSolarTermNameZh: nextTerm.zh,
    nextSolarTermNameEn: nextTerm.en,
    nextSolarTermUtc: nextTermEvent ? nextTermEvent.date : utcDate,
    solarTermProgress: progress,
    sunTropicalLon: lonNorm,
  };
}

// ============================================================================
// 4. PLANETARY DAYS & EXACT UNEQUAL PLANETARY HOURS (CHALDEAN ORDER)
// ============================================================================

export const CHALDEAN_ORDER: readonly TraditionalPlanet[] = [
  'Saturn',
  'Jupiter',
  'Mars',
  'Sun',
  'Venus',
  'Mercury',
  'Moon',
];

/** Civil weekday 0=Sunday .. 6=Saturday -> Traditional Planetary Day Ruler */
export const WEEKDAY_PLANET_RULER: readonly TraditionalPlanet[] = [
  'Sun',
  'Moon',
  'Mars',
  'Mercury',
  'Jupiter',
  'Venus',
  'Saturn',
];

/**
 * Compute Planetary Day Ruler and all 24 exact unequal Planetary Hours (12 Day + 12 Night)
 * anchored to local astronomical Sunrise and Sunset.
 */
export function computePlanetaryTime(
  utcDate: Date,
  location: GeoLocation,
  localWeekday: number,
  utcOffsetMinutes: number
): PlanetaryTimeInfo {
  const observer = new Astronomy.Observer(location.latitude, location.longitude, location.elevation);

  // Local midnight UTC of current civil date
  const localShifted = new Date(utcDate.getTime() + utcOffsetMinutes * 60000);
  const localMidnightUtc = new Date(
    makeUtcDate(
      localShifted.getUTCFullYear(),
      localShifted.getUTCMonth() + 1,
      localShifted.getUTCDate()
    ).getTime() -
      utcOffsetMinutes * 60000
  );

  // Search sunrise/sunset around the civil day
  const todaySunriseEvent = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, +1, localMidnightUtc, 1.1);
  const beforeSunrise = todaySunriseEvent ? utcDate.getTime() < todaySunriseEvent.date.getTime() : false;

  let activeSunrise: Date | null = null;
  let activeSunset: Date | null = null;
  let nextSunrise: Date | null = null;

  if (beforeSunrise) {
    // Active planetary day started at yesterday's sunrise
    const prevMidnightUtc = new Date(localMidnightUtc.getTime() - MS_PER_DAY);
    const prevRise = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, +1, prevMidnightUtc, 1.1);
    activeSunrise = prevRise ? prevRise.date : null;
    if (activeSunrise) {
      const prevSet = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, -1, activeSunrise, 1.1);
      activeSunset = prevSet ? prevSet.date : null;
    }
    nextSunrise = todaySunriseEvent ? todaySunriseEvent.date : null;
  } else {
    activeSunrise = todaySunriseEvent ? todaySunriseEvent.date : null;
    if (activeSunrise) {
      const setEv = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, -1, activeSunrise, 1.1);
      activeSunset = setEv ? setEv.date : null;
      const nextRiseSearchStart = activeSunset
        ? new Date(activeSunset.getTime() + 60000)
        : new Date(activeSunrise.getTime() + 18 * 3600000);
      const nextRiseEv = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, +1, nextRiseSearchStart, 1.2);
      nextSunrise = nextRiseEv ? nextRiseEv.date : null;
    }
  }

  const civilWeekdayRuler = WEEKDAY_PLANET_RULER[localWeekday];
  const planetaryWeekday = beforeSunrise ? (localWeekday + 6) % 7 : localWeekday;
  const planetaryDayRuler = WEEKDAY_PLANET_RULER[planetaryWeekday];

  // Fallback for polar regions with no sunrise or sunset: equal 12h/12h around 06:00/18:00 local
  const effectiveSunrise =
    activeSunrise ?? new Date((beforeSunrise ? localMidnightUtc.getTime() - MS_PER_DAY : localMidnightUtc.getTime()) + 6 * 3600000);
  const effectiveSunset = activeSunset ?? new Date(effectiveSunrise.getTime() + 12 * 3600000);
  const effectiveNextSunrise = nextSunrise ?? new Date(effectiveSunrise.getTime() + 24 * 3600000);

  const dayDurationMs = Math.max(60000, effectiveSunset.getTime() - effectiveSunrise.getTime());
  const nightDurationMs = Math.max(60000, effectiveNextSunrise.getTime() - effectiveSunset.getTime());
  const dayHourMs = dayDurationMs / 12;
  const nightHourMs = nightDurationMs / 12;

  const startChaldeanIdx = CHALDEAN_ORDER.indexOf(planetaryDayRuler);
  const tMs = utcDate.getTime();
  const hours: PlanetaryHourSlot[] = [];

  let currentHourRuler: TraditionalPlanet = planetaryDayRuler;
  let currentPeriodIndex = 1;
  let isDayHour = true;

  for (let i = 0; i < 24; i++) {
    const isDay = i < 12;
    const periodIndex = isDay ? i + 1 : i - 11;
    const startMs = isDay
      ? effectiveSunrise.getTime() + i * dayHourMs
      : effectiveSunset.getTime() + (i - 12) * nightHourMs;
    const endMs = isDay ? startMs + dayHourMs : startMs + nightHourMs;
    const ruler = CHALDEAN_ORDER[(startChaldeanIdx + i) % 7];
    const isCurrent = tMs >= startMs && (i === 23 ? tMs <= endMs + 1000 : tMs < endMs);
    if (isCurrent) {
      currentHourRuler = ruler;
      currentPeriodIndex = periodIndex;
      isDayHour = isDay;
    }
    hours.push({
      index: i + 1,
      periodIndex,
      isDay,
      ruler,
      startUtc: new Date(startMs),
      endUtc: new Date(endMs),
      isCurrent,
    });
  }

  return {
    planetaryDayRuler,
    civilWeekdayRuler,
    beforeSunrise,
    currentHourRuler,
    currentPeriodIndex,
    isDayHour,
    dayHourLengthMinutes: dayHourMs / 60000,
    nightHourLengthMinutes: nightHourMs / 60000,
    sunriseUtc: activeSunrise,
    sunsetUtc: activeSunset,
    nextSunriseUtc: nextSunrise,
    hours,
  };
}

// ============================================================================
// 5. MASTER CALENDAR & TIME SCALES BUNDLE
// ============================================================================

export function computeCalendarBundle(
  utcDate: Date,
  location: GeoLocation,
  sunTropicalLon: number,
  sunApparentRaDeg: number,
  useTrueSolarTimeForGanzhi: boolean
): CalendarBundle {
  const wc = utcToWallClock(utcDate, location.timezone, location.manualUtcOffsetMinutes);
  const civilJdn = gregorianToJdn(wc.year, wc.month, wc.day);
  const { isoWeek, dayOfYear } = getIsoWeekAndDayOfYear(wc.year, wc.month, wc.day);

  const gregorian: GregorianDateInfo = {
    year: wc.year,
    month: wc.month,
    day: wc.day,
    hour: wc.hour,
    minute: wc.minute,
    second: wc.second,
    weekday: wc.weekday,
    isoWeek,
    dayOfYear,
    formattedDate: formatCalDate(wc.year, wc.month, wc.day),
    formattedTime: `${pad2(wc.hour)}:${pad2(wc.minute)}:${pad2(wc.second)}`,
  };

  // Julian calendar conversion
  const jul = jdnToJulian(civilJdn);
  // 1582-10-15 Gregorian = JDN 2299161
  const reformJdn = 2299161;
  const gregorianMinusJulianDays = julianToJdn(wc.year, wc.month, wc.day) - civilJdn;
  const julian: JulianDateInfo = {
    year: jul.year,
    month: jul.month,
    day: jul.day,
    weekday: jdnToWeekday(civilJdn),
    gregorianMinusJulianDays,
    isBeforeReform: civilJdn < reformJdn,
    formattedDate: formatCalDate(jul.year, jul.month, jul.day),
  };

  // Time scales: unified single-source-of-truth with Astronomy Engine (IAU nutation + full Espenak/Meeus ΔT)
  const astroTime = Astronomy.MakeTime(utcDate);
  const jd = dateToJd(utcDate);
  const deltaTSeconds = (astroTime.tt - astroTime.ut) * 86400.0;
  const jde = astroTime.tt + 2451545.0;
  const mjd = jdToMjd(jd);
  const gmst = gmstHours(jd);
  const gast = norm24(Astronomy.SiderealTime(astroTime));
  const lstHours = norm24(gast + location.longitude / 15.0);

  const utcHours =
    utcDate.getUTCHours() +
    utcDate.getUTCMinutes() / 60 +
    utcDate.getUTCSeconds() / 3600 +
    utcDate.getUTCMilliseconds() / 3600000;
  const lmtHours = norm24(utcHours + location.longitude / 15.0);
  const eotMin = equationOfTimeMinutes(jde, sunApparentRaDeg);
  const tstHours = norm24(lmtHours + eotMin / 60.0);
  const tilt = Astronomy.e_tilt(astroTime);
  const obl = tilt.tobl;
  const deltaPsi = tilt.dpsi;

  const timeScales: TimeScalesInfo = {
    utcDate,
    utcIso: utcDate.toISOString(),
    timezone: location.timezone,
    utcOffsetMinutes: wc.offsetMinutes,
    jd,
    jde,
    mjd,
    deltaTSeconds,
    gmstHours: gmst,
    lstHours,
    lmtHours,
    tstHours,
    equationOfTimeMinutes: eotMin,
    trueObliquityDeg: obl,
    nutationLonArcsec: deltaPsi,
  };

  // Planetary Day & Exact Unequal Planetary Hours
  const planetaryTime = computePlanetaryTime(utcDate, location, wc.weekday, wc.offsetMinutes);

  // Islamic (Hijri) Calendar
  const afterLocalSunset =
    planetaryTime.sunsetUtc !== null && utcDate.getTime() >= planetaryTime.sunsetUtc.getTime();
  const hijri = jdnToIslamicTabular(civilJdn);
  const hMonth = ISLAMIC_MONTHS[Math.max(0, Math.min(11, hijri.month - 1))];
  const islamic: IslamicDateInfo = {
    tabular: {
      year: hijri.year,
      month: hijri.month,
      day: hijri.day,
      monthNameEn: hMonth.en,
      monthNameZh: hMonth.zh,
      monthNameAr: hMonth.ar,
      formatted: `${hijri.year} AH · ${pad2(hijri.month)}-${pad2(hijri.day)}`,
    },
    umalqura: getUmalquraDate(utcDate, location.timezone),
    afterLocalSunset,
  };

  // Chinese Lunar Calendar, 24 Solar Terms, Ganzhi Four Pillars
  const localClockHour = wc.hour + wc.minute / 60 + wc.second / 3600;
  const chinese = computeChineseCalendar(
    utcDate,
    sunTropicalLon,
    localClockHour,
    useTrueSolarTimeForGanzhi,
    civilJdn,
    location.longitude,
    eotMin
  );

  return {
    gregorian,
    julian,
    chinese,
    islamic,
    planetaryTime,
    timeScales,
  };
}
