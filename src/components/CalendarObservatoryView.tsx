import React, { useEffect, useState } from 'react';
import { Calendar, Compass, Moon, Sun } from 'lucide-react';
import { ChartSnapshot } from '../engine/types';
import {
  formatClockHours,
  formatDms,
  formatHms,
  formatLocalDateTime,
  formatLocalTime,
  formatUtcOffset,
  jdToDate,
  pad2,
  wallClockToUtc,
} from '../engine/math';
import {
  ISLAMIC_MONTHS,
  islamicTabularToJdn,
  jdnToGregorian,
  julianToJdn,
  WEEKDAY_PLANET_RULER,
} from '../engine/calendars';
import {
  BODY_LABELS,
  MOON_PHASE_LABELS,
  PLANETARY_DAY_LABELS,
  UI_TEXT,
} from '../i18n/translations';
import { useAstroStore } from '../store/useAstroStore';
import { BodyGlyph } from './Glyphs';

interface CalendarObservatoryViewProps {
  snapshot: ChartSnapshot;
}

export const CalendarObservatoryView: React.FC<CalendarObservatoryViewProps> = ({ snapshot }) => {
  const { lang, location, setUtcMs } = useAstroStore();
  const t = UI_TEXT[lang];
  const { calendars, observatory } = snapshot;
  const { gregorian, julian, chinese, islamic, planetaryTime, timeScales } = calendars;

  // Bidirectional jump states for Julian Calendar, Islamic Hijri, and JD
  const [julInput, setJulInput] = useState(`${julian.year}-${pad2(julian.month)}-${pad2(julian.day)}`);
  const [hijriYear, setHijriYear] = useState(String(islamic.tabular.year));
  const [hijriMonth, setHijriMonth] = useState(String(islamic.tabular.month));
  const [hijriDay, setHijriDay] = useState(String(islamic.tabular.day));
  const [jdInput, setJdInput] = useState(timeScales.jd.toFixed(5));

  useEffect(() => {
    setJulInput(`${julian.year}-${pad2(julian.month)}-${pad2(julian.day)}`);
    setHijriYear(String(islamic.tabular.year));
    setHijriMonth(String(islamic.tabular.month));
    setHijriDay(String(islamic.tabular.day));
    setJdInput(timeScales.jd.toFixed(5));
  }, [julian.year, julian.month, julian.day, islamic.tabular.year, islamic.tabular.month, islamic.tabular.day, timeScales.jd]);

  const jumpToJdnPreservingTime = (jdn: number) => {
    const g = jdnToGregorian(jdn);
    const utc = wallClockToUtc(
      g.year,
      g.month,
      g.day,
      gregorian.hour,
      gregorian.minute,
      gregorian.second,
      location.timezone,
      location.manualUtcOffsetMinutes
    );
    if (!Number.isNaN(utc.getTime())) {
      setUtcMs(utc.getTime());
    }
  };

  const handleJumpJulian = (e: React.FormEvent) => {
    e.preventDefault();
    const m = julInput.trim().match(/^(-?\d+)-(\d{1,2})-(\d{1,2})$/);
    if (!m) return;
    const jdn = julianToJdn(Number(m[1]), Number(m[2]), Number(m[3]));
    jumpToJdnPreservingTime(jdn);
  };

  const handleJumpHijri = (e: React.FormEvent) => {
    e.preventDefault();
    const y = Number(hijriYear);
    const m = Number(hijriMonth);
    const d = Number(hijriDay);
    if (Number.isNaN(y) || Number.isNaN(m) || Number.isNaN(d) || m < 1 || m > 12 || d < 1 || d > 30) return;
    const jdn = islamicTabularToJdn(y, m, d);
    jumpToJdnPreservingTime(jdn);
  };

  const handleJumpJd = (e: React.FormEvent) => {
    e.preventDefault();
    const jd = Number(jdInput);
    if (Number.isNaN(jd)) return;
    const date = jdToDate(jd);
    if (!Number.isNaN(date.getTime())) setUtcMs(date.getTime());
  };

  const dayHours = planetaryTime.hours.slice(0, 12);
  const nightHours = planetaryTime.hours.slice(12, 24);
  const tz = location.timezone;
  const manOff = location.manualUtcOffsetMinutes;

  return (
    <div className="h-full overflow-auto p-3 space-y-4">
      {/* SECTION 1: MULTI-CALENDAR SYNCHRONIZATION & CONVERTER */}
      <section className="space-y-2">
        <div className="flex items-center gap-2 font-mono-num text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          <Calendar className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
          <span>{t.multiCalendarTitle}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {/* Card 1: Gregorian */}
          <div className="obs-elevated/45 border obs-border rounded-md p-3 space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[var(--text-secondary)]">{t.gregorianCal}</span>
              <span className="font-mono-num text-[10px] text-[var(--text-muted)]">
                ISO W{pad2(gregorian.isoWeek)} · D{gregorian.dayOfYear}
              </span>
            </div>
            <div className="font-mono-num text-base font-bold tracking-tight">
              {gregorian.formattedDate}{' '}
              <span className="text-sm font-medium text-[var(--accent-primary)]">
                {gregorian.formattedTime}
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
              <span>
                {lang === 'zh'
                  ? PLANETARY_DAY_LABELS[WEEKDAY_PLANET_RULER[gregorian.weekday]].weekdayZh
                  : PLANETARY_DAY_LABELS[WEEKDAY_PLANET_RULER[gregorian.weekday]].weekdayEn}
              </span>
              <span className="font-mono-num text-[10px] text-[var(--text-muted)]">
                {tz} ({formatUtcOffset(timeScales.utcOffsetMinutes)})
              </span>
            </div>
          </div>

          {/* Card 2: Julian Calendar + Bidirectional Jump */}
          <div className="obs-elevated/45 border obs-border rounded-md p-3 space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[var(--text-secondary)]">{t.julianCal}</span>
              <span className="font-mono-num text-[10px] px-1.5 py-0.2 rounded obs-panel border obs-border text-[var(--accent-amber)]">
                Δ {julian.gregorianMinusJulianDays >= 0 ? `+${julian.gregorianMinusJulianDays}` : julian.gregorianMinusJulianDays}d
                {julian.isBeforeReform ? ' · Pre-1582' : ''}
              </span>
            </div>
            <div className="font-mono-num text-base font-bold tracking-tight">
              {julian.formattedDate}{' '}
              <span className="text-[11px] font-normal text-[var(--text-muted)]">O.S.</span>
            </div>
            <form onSubmit={handleJumpJulian} className="flex items-center gap-1.5 pt-0.5">
              <input
                value={julInput}
                onChange={(e) => setJulInput(e.target.value)}
                placeholder="YYYY-MM-DD"
                className="flex-1 px-2 py-0.5 rounded obs-panel border obs-border font-mono-num text-[11px] outline-none focus:border-[var(--accent-primary)]"
              />
              <button
                type="submit"
                className="px-2 py-0.5 rounded bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/25 text-[11px] font-medium cursor-pointer"
              >
                {t.jumpDateBtn}
              </button>
            </form>
          </div>

          {/* Card 3: Chinese Lunar + Ganzhi + 24 Solar Terms */}
          <div className="obs-elevated/45 border obs-border rounded-md p-3 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[var(--text-secondary)]">{t.chineseCal}</span>
              <span className="font-mono-num text-[10px] px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-400">
                {lang === 'zh' ? chinese.solarTermNameZh : chinese.solarTermNameEn}
              </span>
            </div>
            <div className="text-sm font-bold">
              {lang === 'zh' ? chinese.lunarDateTextZh : chinese.lunarDateTextEn}
            </div>
            {/* Four Pillars Ganzhi */}
            <div className="grid grid-cols-4 gap-1 font-mono-num text-center">
              {[
                { label: lang === 'zh' ? '年柱' : 'Year', val: chinese.ganzhiYear },
                { label: lang === 'zh' ? '月柱' : 'Month', val: chinese.ganzhiMonth },
                { label: lang === 'zh' ? '日柱' : 'Day', val: chinese.ganzhiDay },
                { label: lang === 'zh' ? '时柱' : 'Hour', val: chinese.ganzhiHour },
              ].map((p) => (
                <div key={p.label} className="obs-panel border obs-border rounded py-1">
                  <div className="text-[9px] text-[var(--text-muted)]">{p.label}</div>
                  <div className="text-xs font-semibold text-[var(--text-primary)]">{p.val}</div>
                </div>
              ))}
            </div>
            {/* Solar term progress */}
            <div className="space-y-1 text-[10px] font-mono-num text-[var(--text-secondary)]">
              <div className="flex justify-between">
                <span>
                  {chinese.solarTermNameZh} {formatLocalDateTime(chinese.solarTermStartUtc, tz, manOff)}
                </span>
                <button
                  onClick={() => setUtcMs(chinese.nextSolarTermUtc.getTime())}
                  className="text-[var(--accent-primary)] hover:underline cursor-pointer"
                  title="Click to jump to exact next Solar Term"
                >
                  → {chinese.nextSolarTermNameZh} {formatLocalDateTime(chinese.nextSolarTermUtc, tz, manOff)}
                </button>
              </div>
              <div className="h-1 rounded-full bg-[var(--bg-panel)] overflow-hidden border obs-border">
                <div
                  className="h-full bg-[var(--accent-green)]"
                  style={{ width: `${Math.round(chinese.solarTermProgress * 100)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Card 4: Islamic (Hijri) + Bidirectional Jump */}
          <div className="obs-elevated/45 border obs-border rounded-md p-3 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[var(--text-secondary)]">{t.islamicCal}</span>
              <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                {islamic.tabular.monthNameAr}
              </span>
            </div>
            <div className="font-mono-num text-sm font-bold">
              {islamic.tabular.year} AH · {islamic.tabular.day}{' '}
              <span className="font-sans font-medium text-[var(--accent-primary)]">
                {lang === 'zh' ? islamic.tabular.monthNameZh : islamic.tabular.monthNameEn}
              </span>
            </div>
            {islamic.umalqura && (
              <div className="text-[11px] font-mono-num text-[var(--text-secondary)]">
                Umm al-Qura: {islamic.umalqura.formatted} (
                {lang === 'zh' ? islamic.umalqura.monthNameZh : islamic.umalqura.monthNameEn})
              </div>
            )}
            {islamic.afterLocalSunset && (
              <div className="text-[10px] px-2 py-0.5 rounded bg-violet-500/12 border border-violet-500/35 text-violet-300">
                ☾ {t.afterSunsetNote}
              </div>
            )}
            <form onSubmit={handleJumpHijri} className="flex items-center gap-1 pt-0.5">
              <input
                value={hijriYear}
                onChange={(e) => setHijriYear(e.target.value)}
                className="w-16 px-1.5 py-0.5 rounded obs-panel border obs-border font-mono-num text-[11px]"
                title="Hijri Year"
              />
              <select
                value={hijriMonth}
                onChange={(e) => setHijriMonth(e.target.value)}
                className="flex-1 px-1 py-0.5 rounded obs-panel border obs-border text-[11px]"
              >
                {ISLAMIC_MONTHS.map((m, idx) => (
                  <option key={m.en} value={idx + 1}>
                    {idx + 1}. {lang === 'zh' ? m.zh.replace(/（.*）/, '') : m.en}
                  </option>
                ))}
              </select>
              <input
                value={hijriDay}
                onChange={(e) => setHijriDay(e.target.value)}
                className="w-11 px-1.5 py-0.5 rounded obs-panel border obs-border font-mono-num text-[11px]"
                title="Hijri Day"
              />
              <button
                type="submit"
                className="px-2 py-0.5 rounded bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/25 text-[11px] font-medium cursor-pointer shrink-0"
              >
                {t.jumpDateBtn}
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* SECTION 2: PLANETARY DAY & 24 UNEQUAL PLANETARY HOURS */}
      <section className="space-y-2 pt-2 border-t obs-border-strong">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-mono-num text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            <Sun className="w-3.5 h-3.5 text-[var(--accent-amber)]" />
            <span>{t.planetaryDayHourTitle}</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono-num text-[11px] text-[var(--text-secondary)]">
            <span>
              {t.dayHourLen}: <strong>{planetaryTime.dayHourLengthMinutes.toFixed(1)}m</strong>
            </span>
            <span>
              {t.nightHourLen}: <strong>{planetaryTime.nightHourLengthMinutes.toFixed(1)}m</strong>
            </span>
          </div>
        </div>

        {/* Summary Banner */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="obs-elevated/45 border border-[var(--accent-amber)]/40 rounded-md px-3 py-2 flex items-center justify-between">
            <div>
              <div className="text-[10px] text-[var(--text-muted)] uppercase font-mono-num">
                {t.planetaryDay}
              </div>
              <div className="flex items-center gap-2 mt-0.5 font-semibold text-sm">
                <BodyGlyph id={planetaryTime.planetaryDayRuler} size={17} color="var(--accent-amber)" />
                <span>{PLANETARY_DAY_LABELS[planetaryTime.planetaryDayRuler][lang]}</span>
              </div>
            </div>
            <div className="text-right font-mono-num text-[10px] text-[var(--text-secondary)]">
              <div>↑ {formatLocalTime(planetaryTime.sunriseUtc, tz, manOff, true)}</div>
              <div>↓ {formatLocalTime(planetaryTime.sunsetUtc, tz, manOff, true)}</div>
            </div>
          </div>

          <div className="obs-elevated/45 border border-[var(--accent-primary)]/40 rounded-md px-3 py-2 flex items-center justify-between">
            <div>
              <div className="text-[10px] text-[var(--text-muted)] uppercase font-mono-num">
                {t.currentHour}
              </div>
              <div className="flex items-center gap-2 mt-0.5 font-semibold text-sm">
                <BodyGlyph id={planetaryTime.currentHourRuler} size={17} color="var(--accent-primary)" />
                <span>
                  {BODY_LABELS[planetaryTime.currentHourRuler][lang]} ·{' '}
                  {planetaryTime.isDayHour
                    ? lang === 'zh'
                      ? `昼第 ${planetaryTime.currentPeriodIndex} 时`
                      : `Day Hour ${planetaryTime.currentPeriodIndex}`
                    : lang === 'zh'
                      ? `夜第 ${planetaryTime.currentPeriodIndex} 时`
                      : `Night Hour ${planetaryTime.currentPeriodIndex}`}
                </span>
              </div>
            </div>
            <span className="font-mono-num text-[10px] text-[var(--text-muted)]">Chaldean Order</span>
          </div>
        </div>

        {planetaryTime.beforeSunrise && (
          <div className="text-[11px] px-2.5 py-1 rounded bg-amber-500/12 border border-amber-500/35 text-amber-400">
            ☀ {t.beforeSunriseNote}
          </div>
        )}

        {/* 12 Day Hours + 12 Night Hours Interactive Grid */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5">
          {[
            { title: lang === 'zh' ? '昼间 12 行星时 (日出 → 日落)' : '12 Day Planetary Hours', list: dayHours },
            { title: lang === 'zh' ? '夜间 12 行星时 (日落 → 次日日出)' : '12 Night Planetary Hours', list: nightHours },
          ].map((group) => (
            <div key={group.title} className="border obs-border rounded-md overflow-hidden">
              <div className="px-2.5 py-1 obs-elevated border-b obs-border text-[10px] font-mono-num uppercase text-[var(--text-secondary)]">
                {group.title}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 divide-x divide-y divide-[var(--border-hairline)]">
                {group.list.map((slot) => (
                  <button
                    key={slot.index}
                    onClick={() => setUtcMs(slot.startUtc.getTime() + 1000)}
                    className={`px-2 py-1.5 text-left transition-colors cursor-pointer ${
                      slot.isCurrent
                        ? 'bg-[var(--accent-primary)]/18 text-[var(--accent-primary)]'
                        : 'obs-panel hover:bg-[var(--bg-hover)]/70'
                    }`}
                    title={lang === 'zh' ? '点击跳转至该行星时起点' : 'Click to jump to start of this planetary hour'}
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="flex items-center gap-1 font-medium">
                        <BodyGlyph
                          id={slot.ruler}
                          size={12}
                          color={slot.isCurrent ? 'var(--accent-primary)' : 'var(--text-primary)'}
                        />
                        <span>{lang === 'zh' ? BODY_LABELS[slot.ruler].zh : BODY_LABELS[slot.ruler].abbr}</span>
                      </span>
                      <span className="font-mono-num text-[9.5px] text-[var(--text-muted)]">
                        #{slot.periodIndex}
                      </span>
                    </div>
                    <div className="font-mono-num text-[10px] text-[var(--text-secondary)] mt-0.5">
                      {formatLocalTime(slot.startUtc, tz, manOff)}–{formatLocalTime(slot.endUtc, tz, manOff)}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 3: TIME SCALES, TWILIGHT, MOON PHASE & ECLIPSES */}
      <section className="grid grid-cols-1 xl:grid-cols-3 gap-2.5 pt-2 border-t obs-border-strong">
        {/* Astronomical Time Scales + Direct JD Jump */}
        <div className="obs-elevated/45 border obs-border rounded-md p-3 space-y-2">
          <div className="flex items-center gap-1.5 font-mono-num text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            <Compass className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            <span>{t.timeScalesTitle}</span>
          </div>
          <div className="space-y-1 font-mono-num text-[11px]">
            {[
              ['UTC', timeScales.utcIso.replace('T', ' ').slice(0, 19)],
              ['JD (UT)', timeScales.jd.toFixed(6)],
              ['JDE (TT)', timeScales.jde.toFixed(6)],
              ['MJD', timeScales.mjd.toFixed(6)],
              ['ΔT', `${timeScales.deltaTSeconds.toFixed(2)} s`],
              ['GMST', formatHms(timeScales.gmstHours)],
              ['LST', formatHms(timeScales.lstHours)],
              ['LMT', formatClockHours(timeScales.lmtHours)],
              [lang === 'zh' ? '真太阳时 TST' : 'True Solar TST', formatClockHours(timeScales.tstHours)],
              [
                lang === 'zh' ? '均时差 EoT' : 'Eq. of Time',
                `${timeScales.equationOfTimeMinutes >= 0 ? '+' : ''}${timeScales.equationOfTimeMinutes.toFixed(2)} min`,
              ],
              ['True Obliquity ε', formatDms(timeScales.trueObliquityDeg)],
              ['Nutation Δψ', `${timeScales.nutationLonArcsec >= 0 ? '+' : ''}${timeScales.nutationLonArcsec.toFixed(2)}"`],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-2">
                <span className="text-[var(--text-muted)]">{k}</span>
                <span className="text-[var(--text-primary)]">{v}</span>
              </div>
            ))}
          </div>
          <form onSubmit={handleJumpJd} className="flex items-center gap-1 pt-1 border-t obs-border">
            <input
              value={jdInput}
              onChange={(e) => setJdInput(e.target.value)}
              className="flex-1 px-2 py-0.5 rounded obs-panel border obs-border font-mono-num text-[11px]"
              placeholder="Julian Day"
            />
            <button
              type="submit"
              className="px-2 py-0.5 rounded bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] text-[11px] font-medium cursor-pointer"
            >
              JD Jump
            </button>
          </form>
        </div>

        {/* Twilight & Solar Day */}
        <div className="obs-elevated/45 border obs-border rounded-md p-3 space-y-2">
          <div className="flex items-center gap-1.5 font-mono-num text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            <Sun className="w-3.5 h-3.5 text-[var(--accent-amber)]" />
            <span>{t.twilightTitle}</span>
          </div>
          <div className="space-y-1.5 font-mono-num text-[11px]">
            {[
              [lang === 'zh' ? '天文曙光 (-18°)' : 'Astro Dawn (-18°)', observatory.astroDawnUtc],
              [lang === 'zh' ? '航海曙光 (-12°)' : 'Nautical Dawn (-12°)', observatory.nauticalDawnUtc],
              [lang === 'zh' ? '民用曙光 (-6°)' : 'Civil Dawn (-6°)', observatory.civilDawnUtc],
              [lang === 'zh' ? '日出 Sunrise' : 'Sunrise', observatory.sunriseUtc],
              [lang === 'zh' ? '太阳中天 Noon' : 'Solar Noon', observatory.solarNoonUtc],
              [lang === 'zh' ? '日落 Sunset' : 'Sunset', observatory.sunsetUtc],
              [lang === 'zh' ? '民用昏影 (-6°)' : 'Civil Dusk (-6°)', observatory.civilDuskUtc],
              [lang === 'zh' ? '航海昏影 (-12°)' : 'Nautical Dusk (-12°)', observatory.nauticalDuskUtc],
              [lang === 'zh' ? '天文昏影 (-18°)' : 'Astro Dusk (-18°)', observatory.astroDuskUtc],
            ].map(([label, dt]) => (
              <div key={String(label)} className="flex justify-between">
                <span className="text-[var(--text-muted)]">{label as string}</span>
                <span>{formatLocalTime(dt as Date | null, tz, manOff, true)}</span>
              </div>
            ))}
            <div className="flex justify-between pt-1 border-t obs-border">
              <span className="text-[var(--text-muted)]">{lang === 'zh' ? '昼长' : 'Daylight'}</span>
              <span className="text-[var(--accent-amber)] font-semibold">
                {observatory.dayLengthMinutes !== null
                  ? `${Math.floor(observatory.dayLengthMinutes / 60)}h ${Math.round(observatory.dayLengthMinutes % 60)}m`
                  : '—'}
              </span>
            </div>
          </div>
        </div>

        {/* Moon Phase & Upcoming Eclipses */}
        <div className="obs-elevated/45 border obs-border rounded-md p-3 space-y-2.5">
          <div className="flex items-center gap-1.5 font-mono-num text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            <Moon className="w-3.5 h-3.5 text-[var(--accent-violet)]" />
            <span>{t.lunarEclipseTitle}</span>
          </div>

          <div className="flex items-center gap-3 p-2 rounded obs-panel border obs-border">
            <MoonPhaseDisc phaseDeg={observatory.moonPhaseDeg} />
            <div className="space-y-0.5 text-xs">
              <div className="font-semibold">{MOON_PHASE_LABELS[observatory.moonPhaseKey][lang]}</div>
              <div className="font-mono-num text-[11px] text-[var(--text-secondary)]">
                {lang === 'zh' ? '照亮' : 'Illum'}: {(observatory.moonIllumination * 100).toFixed(1)}% ·{' '}
                {observatory.moonPhaseDeg.toFixed(1)}°
              </div>
            </div>
          </div>

          <div className="space-y-1.5 font-mono-num text-[11px]">
            {[
              { label: lang === 'zh' ? '下次新月 (朔)' : 'Next New Moon', dt: observatory.nextNewMoonUtc },
              { label: lang === 'zh' ? '下次满月 (望)' : 'Next Full Moon', dt: observatory.nextFullMoonUtc },
              {
                label: lang === 'zh'
                  ? `下次日食 (${formatEclipseKindZh(observatory.nextSolarEclipse?.kind)})`
                  : `Solar Eclipse (${observatory.nextSolarEclipse?.kind ?? ''})`,
                dt: observatory.nextSolarEclipse?.peakUtc ?? null,
              },
              {
                label: lang === 'zh'
                  ? `下次月食 (${formatEclipseKindZh(observatory.nextLunarEclipse?.kind)})`
                  : `Lunar Eclipse (${observatory.nextLunarEclipse?.kind ?? ''})`,
                dt: observatory.nextLunarEclipse?.peakUtc ?? null,
              },
            ].map((ev) => (
              <div key={ev.label} className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-muted)] truncate">{ev.label}</span>
                {ev.dt ? (
                  <button
                    onClick={() => setUtcMs(ev.dt!.getTime())}
                    className="text-[var(--accent-primary)] hover:underline cursor-pointer shrink-0"
                    title={lang === 'zh' ? '点击跳转至该天象精确时刻' : 'Click to jump to event'}
                  >
                    {formatLocalDateTime(ev.dt, tz, manOff)}
                  </button>
                ) : (
                  <span>—</span>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 4: PLANETARY RISE / TRANSIT / SET TABLE */}
      <section className="space-y-2 pt-2 border-t obs-border-strong">
        <div className="font-mono-num text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          {t.riseSetTableTitle}
        </div>
        <div className="border obs-border rounded-md overflow-x-auto">
          <table className="w-full border-collapse text-xs whitespace-nowrap">
            <thead className="obs-elevated border-b obs-border-strong text-[11px] text-[var(--text-secondary)]">
              <tr>
                <th className="text-left px-3 py-1.5 font-medium">{lang === 'zh' ? '天体' : 'Body'}</th>
                <th className="text-center px-2 py-1.5 font-medium">{lang === 'zh' ? '地平状态' : 'Horizon'}</th>
                <th className="text-right px-2.5 py-1.5 font-medium">{lang === 'zh' ? '升起 Rise' : 'Rise'}</th>
                <th className="text-right px-2.5 py-1.5 font-medium">{lang === 'zh' ? '上中天 Transit' : 'Transit'}</th>
                <th className="text-right px-2.5 py-1.5 font-medium">{lang === 'zh' ? '中天高度' : 'Max Alt'}</th>
                <th className="text-right px-2.5 py-1.5 font-medium">{lang === 'zh' ? '落下 Set' : 'Set'}</th>
                <th className="text-right px-2.5 py-1.5 font-medium">{lang === 'zh' ? '视星等' : 'Mag'}</th>
                <th className="text-right px-2.5 py-1.5 font-medium">{lang === 'zh' ? '距地 (AU)' : 'Dist (AU)'}</th>
                <th className="text-right px-2.5 py-1.5 font-medium">{lang === 'zh' ? '被照比例' : 'Phase %'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)] font-mono-num">
              {observatory.bodies.map((b) => (
                <tr key={b.id} className="hover:bg-[var(--bg-hover)]/60">
                  <td className="px-3 py-1.5 font-sans">
                    <div className="flex items-center gap-1.5">
                      <BodyGlyph id={b.id} size={14} />
                      <span className="font-medium">{BODY_LABELS[b.id][lang]}</span>
                    </div>
                  </td>
                  <td className="px-2 py-1.5 text-center text-[10px]">
                    <span
                      className={`px-1.5 py-0.2 rounded ${
                        b.isUpNow
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'obs-elevated text-[var(--text-muted)]'
                      }`}
                    >
                      {b.isUpNow ? (lang === 'zh' ? '地平上' : 'UP') : lang === 'zh' ? '地平下' : 'BELOW'}
                    </span>
                  </td>
                  <td className="px-2.5 py-1.5 text-right">{formatLocalTime(b.riseUtc, tz, manOff)}</td>
                  <td className="px-2.5 py-1.5 text-right">{formatLocalTime(b.transitUtc, tz, manOff)}</td>
                  <td className="px-2.5 py-1.5 text-right text-[var(--text-secondary)]">
                    {b.transitAltitudeDeg !== null ? `${b.transitAltitudeDeg.toFixed(1)}°` : '—'}
                  </td>
                  <td className="px-2.5 py-1.5 text-right">{formatLocalTime(b.setUtc, tz, manOff)}</td>
                  <td className="px-2.5 py-1.5 text-right text-[var(--text-secondary)]">
                    {b.magnitude !== null ? b.magnitude.toFixed(2) : '—'}
                  </td>
                  <td className="px-2.5 py-1.5 text-right text-[var(--text-secondary)]">
                    {b.distanceAu.toFixed(4)}
                  </td>
                  <td className="px-2.5 py-1.5 text-right text-[var(--text-muted)]">
                    {b.illumination !== null ? `${(b.illumination * 100).toFixed(1)}%` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

function formatEclipseKindZh(kind?: string): string {
  switch (kind?.toLowerCase()) {
    case 'total':
      return '全食';
    case 'annular':
      return '环食';
    case 'partial':
      return '偏食';
    case 'penumbral':
      return '半影';
    default:
      return kind ?? '';
  }
}

/** Clean geometric SVG Moon phase disc */
const MoonPhaseDisc: React.FC<{ phaseDeg: number }> = ({ phaseDeg }) => {
  const rad = (phaseDeg * Math.PI) / 180;
  const rx = Math.abs(Math.cos(rad)) * 16;
  const waxing = phaseDeg <= 180;
  const gibbous = phaseDeg > 90 && phaseDeg < 270;

  return (
    <svg width="38" height="38" viewBox="0 0 40 40" className="shrink-0">
      <circle cx="20" cy="20" r="16" fill="#18202b" stroke="var(--border-strong)" strokeWidth="1" />
      {phaseDeg > 2 && phaseDeg < 358 && (
        <path
          d={`M 20 4 A 16 16 0 0 ${waxing ? 1 : 0} 20 36 A ${rx.toFixed(2)} 16 0 0 ${
            waxing ? (gibbous ? 1 : 0) : gibbous ? 0 : 1
          } 20 4 Z`}
          fill="#e2e8f0"
        />
      )}
    </svg>
  );
};
