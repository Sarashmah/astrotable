import { describe, expect, it } from 'vitest';
import {
  computeCalendarBundle,
  gregorianToJdn,
  islamicTabularToJdn,
  jdnToGregorian,
  jdnToIslamicTabular,
  jdnToJulian,
  julianToJdn,
} from '../calendars';
import { computeChartSnapshot, DEFAULT_CHART_SETTINGS } from '../computeChart';
import { wallClockToUtc } from '../math';
import { GeoLocation } from '../types';

const BEIJING: GeoLocation = {
  name: '北京',
  nameEn: 'Beijing',
  country: 'CN',
  latitude: 39.9042,
  longitude: 116.4074,
  elevation: 43,
  timezone: 'Asia/Shanghai',
};

describe('Multi-Calendar Conversions', () => {
  it('converts Gregorian <-> JDN <-> Julian accurately across 1582 reform and modern era', () => {
    // 1582-10-15 Gregorian is JDN 2299161 = 1582-10-05 Julian (10 day shift)
    const reformJdn = gregorianToJdn(1582, 10, 15);
    expect(reformJdn).toBe(2299161);
    expect(jdnToJulian(reformJdn)).toEqual({ year: 1582, month: 10, day: 5 });
    expect(julianToJdn(1582, 10, 5)).toBe(reformJdn);

    // 2000-01-01 Gregorian is JDN 2451545 = 1999-12-19 Julian (13 day shift)
    const j2000 = gregorianToJdn(2000, 1, 1);
    expect(j2000).toBe(2451545);
    expect(jdnToGregorian(j2000)).toEqual({ year: 2000, month: 1, day: 1 });
    expect(jdnToJulian(j2000)).toEqual({ year: 1999, month: 12, day: 19 });

    // 2026-12-20 Gregorian = 2026-12-07 Julian
    const j2026 = gregorianToJdn(2026, 12, 20);
    expect(jdnToJulian(j2026)).toEqual({ year: 2026, month: 12, day: 7 });
  });

  it('converts Islamic Tabular Hijri <-> JDN accurately', () => {
    // Epoch: 1 AH Muharram 1 = JDN 1948440 (Civil Epoch Friday 16 Jul 622 Julian)
    expect(islamicTabularToJdn(1, 1, 1)).toBe(1948440);
    expect(jdnToIslamicTabular(1948440)).toEqual({ year: 1, month: 1, day: 1 });

    // Round trip for 2026-12-20
    const jdn = gregorianToJdn(2026, 12, 20);
    const hijri = jdnToIslamicTabular(jdn);
    expect(hijri.year).toBe(1448);
    expect(islamicTabularToJdn(hijri.year, hijri.month, hijri.day)).toBe(jdn);
  });

  it('computes Chinese Lunar dates, leap months (2025 闰六月), 24 Solar Terms and Ganzhi pillars', () => {
    // 2024-02-10 12:00 CST = 2024 Lunar New Year (甲辰年 正月初一)
    const cny2024 = computeChartSnapshot(new Date('2024-02-10T04:00:00Z'), BEIJING);
    expect(cny2024.calendars.chinese.lunarYear).toBe(2024);
    expect(cny2024.calendars.chinese.lunarMonth).toBe(1);
    expect(cny2024.calendars.chinese.lunarDay).toBe(1);
    expect(cny2024.calendars.chinese.isLeapMonth).toBe(false);
    expect(cny2024.calendars.chinese.ganzhiYear).toBe('甲辰');

    // 2025-07-25 12:00 CST = 2025 Leap 6th Month Day 1 (乙巳年 闰六月初一)
    const leap2025 = computeChartSnapshot(new Date('2025-07-25T04:00:00Z'), BEIJING);
    expect(leap2025.calendars.chinese.lunarYear).toBe(2025);
    expect(leap2025.calendars.chinese.lunarMonth).toBe(6);
    expect(leap2025.calendars.chinese.lunarDay).toBe(1);
    expect(leap2025.calendars.chinese.isLeapMonth).toBe(true);

    // 2026-02-17 12:00 CST = 2026 Lunar New Year (丙午年 正月初一)
    const cny2026 = computeChartSnapshot(new Date('2026-02-17T04:00:00Z'), BEIJING);
    expect(cny2026.calendars.chinese.lunarYear).toBe(2026);
    expect(cny2026.calendars.chinese.lunarMonth).toBe(1);
    expect(cny2026.calendars.chinese.lunarDay).toBe(1);

    // Known Day Pillar check: 2000-01-01 12:00 CST = 戊午日
    const y2k = computeChartSnapshot(new Date('2000-01-01T04:00:00Z'), BEIJING);
    expect(y2k.calendars.chinese.ganzhiDay).toBe('戊午');

    // 1949-10-01 12:00 CST = 甲子日
    const d1949 = computeChartSnapshot(new Date('1949-10-01T04:00:00Z'), BEIJING);
    expect(d1949.calendars.chinese.ganzhiDay).toBe('甲子');

    // 2026-12-20 21:30 CST is just before Winter Solstice (冬至), so current solar term is 大雪 (Daxue)
    const now2026 = computeChartSnapshot(new Date('2026-12-20T13:30:00Z'), BEIJING);
    expect(now2026.calendars.chinese.solarTermNameZh).toBe('大雪');
    expect(now2026.calendars.chinese.nextSolarTermNameZh).toBe('冬至');
    expect(now2026.calendars.chinese.ganzhiYear).toBe('丙午');
    expect(now2026.calendars.chinese.ganzhiMonth).toBe('庚子');
  });

  it('computes Planetary Day & 24 exact Unequal Planetary Hours with pre-sunrise rule', () => {
    // 2026-12-20 is Sunday -> Sun rules Planetary Day after sunrise
    const sunNoon = computeCalendarBundle(
      new Date('2026-12-20T04:00:00Z'), // 12:00 Beijing Sunday
      BEIJING,
      268.5,
      268.3,
      true
    );
    expect(sunNoon.planetaryTime.beforeSunrise).toBe(false);
    expect(sunNoon.planetaryTime.planetaryDayRuler).toBe('Sun');
    expect(sunNoon.planetaryTime.hours).toHaveLength(24);
    expect(sunNoon.planetaryTime.hours[0].ruler).toBe('Sun');
    expect(sunNoon.planetaryTime.hours.filter((h) => h.isCurrent)).toHaveLength(1);
    // Winter in Beijing: day hours < 60 min, night hours > 60 min
    expect(sunNoon.planetaryTime.dayHourLengthMinutes).toBeLessThan(55);
    expect(sunNoon.planetaryTime.nightHourLengthMinutes).toBeGreaterThan(65);

    // 2026-12-21 03:00 Beijing is Monday civilly, BEFORE sunrise -> Planetary Day is still Sunday (Sun)!
    const monPreDawn = computeChartSnapshot(
      new Date('2026-12-20T19:00:00Z'), // 2026-12-21 03:00 CST
      BEIJING,
      DEFAULT_CHART_SETTINGS
    );
    expect(monPreDawn.calendars.planetaryTime.beforeSunrise).toBe(true);
    expect(monPreDawn.calendars.planetaryTime.civilWeekdayRuler).toBe('Moon');
    expect(monPreDawn.calendars.planetaryTime.planetaryDayRuler).toBe('Sun');
  });

  it('handles True Solar Time Ganzhi midnight wraparound (Urumqi & Harbin) without off-by-one day bugs', () => {
    const URUMQI: GeoLocation = {
      name: '乌鲁木齐',
      nameEn: 'Urumqi',
      country: 'CN',
      latitude: 43.8256,
      longitude: 87.6168,
      elevation: 800,
      timezone: 'Asia/Shanghai',
    };
    const HARBIN: GeoLocation = {
      name: '哈尔滨',
      nameEn: 'Harbin',
      country: 'CN',
      latitude: 45.8038,
      longitude: 126.535,
      elevation: 150,
      timezone: 'Asia/Shanghai',
    };

    // Baseline Day Pillars at noon on 2026-12-19 and 2026-12-20 in Beijing
    const day19 = computeChartSnapshot(new Date('2026-12-19T04:00:00Z'), BEIJING).calendars.chinese.ganzhiDay;
    const day20 = computeChartSnapshot(new Date('2026-12-20T04:00:00Z'), BEIJING).calendars.chinese.ganzhiDay;
    expect(day19).not.toBe(day20);

    // Urumqi 2026-12-20 00:30 CST (= 2026-12-19 16:30 UTC):
    // Longitude 87.62°E is ~2h09m behind 120°E -> TST is ~22:22 on PREVIOUS day (2026-12-19)!
    const urumqiTst = computeChartSnapshot(new Date('2026-12-19T16:30:00Z'), URUMQI, {
      ...DEFAULT_CHART_SETTINGS,
      useTrueSolarTimeForGanzhi: true,
    });
    expect(urumqiTst.calendars.chinese.ganzhiDay).toBe(day19);
    expect(urumqiTst.calendars.chinese.ganzhiHour.endsWith('亥')).toBe(true);

    // With civil clock instead of TST, 00:30 CST belongs to 2026-12-20 (子时)
    const urumqiCivil = computeChartSnapshot(new Date('2026-12-19T16:30:00Z'), URUMQI, {
      ...DEFAULT_CHART_SETTINGS,
      useTrueSolarTimeForGanzhi: false,
    });
    expect(urumqiCivil.calendars.chinese.ganzhiDay).toBe(day20);
    expect(urumqiCivil.calendars.chinese.ganzhiHour.endsWith('子')).toBe(true);

    // Harbin 2026-12-19 23:50 CST (= 2026-12-19 15:50 UTC):
    // Longitude 126.54°E is ~26m ahead of 120°E -> TST is ~00:18 on NEXT day (2026-12-20)!
    const harbinTst = computeChartSnapshot(new Date('2026-12-19T15:50:00Z'), HARBIN, {
      ...DEFAULT_CHART_SETTINGS,
      useTrueSolarTimeForGanzhi: true,
    });
    expect(harbinTst.calendars.chinese.ganzhiDay).toBe(day20);
    expect(harbinTst.calendars.chinese.ganzhiHour.endsWith('子')).toBe(true);
  });

  it('preserves historical years 0..99 CE and matches Equation of Time with Solar Noon', () => {
    const year50 = wallClockToUtc(50, 6, 15, 12, 0, 0, 'UTC');
    expect(year50.getUTCFullYear()).toBe(50);
    expect(year50.getUTCMonth()).toBe(5);
    expect(year50.getUTCDate()).toBe(15);

    const GREENWICH: GeoLocation = {
      name: '格林尼治',
      nameEn: 'Greenwich',
      country: 'GB',
      latitude: 51.4769,
      longitude: 0,
      elevation: 46,
      timezone: 'UTC',
    };
    const snap50 = computeChartSnapshot(year50, GREENWICH, DEFAULT_CHART_SETTINGS);
    expect(snap50.calendars.gregorian.year).toBe(50);
    expect(Number.isFinite(snap50.calendars.timeScales.jd)).toBe(true);

    // Equation of Time verification: at Greenwich (0°E) on Nov 3 (near annual peak +16.4m),
    // mean noon (12:00 UTC) minus solar noon UTC equals EoT within 0.1 min
    const nov3 = computeChartSnapshot(new Date('2026-11-03T12:00:00Z'), GREENWICH, DEFAULT_CHART_SETTINGS);
    expect(nov3.observatory.solarNoonUtc).not.toBeNull();
    const meanNoonMs = Date.UTC(2026, 10, 3, 12, 0, 0);
    const eotFromNoonMin = (meanNoonMs - nov3.observatory.solarNoonUtc!.getTime()) / 60000;
    expect(Math.abs(nov3.calendars.timeScales.equationOfTimeMinutes - eotFromNoonMin)).toBeLessThan(0.15);
  });
});
