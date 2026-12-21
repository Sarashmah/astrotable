import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  MapPin,
  Pause,
  Play,
  RotateCcw,
  Search,
} from 'lucide-react';
import { ChartSnapshot, GeoLocation } from '../engine/types';
import {
  formatClockHours,
  formatUtcOffset,
  jdToDate,
  makeUtcDate,
  MS_PER_DAY,
  pad2,
  utcToWallClock,
  wallClockToUtc,
} from '../engine/math';
import { jdnToGregorian, julianToJdn } from '../engine/calendars';
import { CURATED_CITIES, searchCities } from '../data/cities';
import { UI_TEXT } from '../i18n/translations';
import { useAstroStore } from '../store/useAstroStore';

interface SpatiotemporalPanelProps {
  snapshot: ChartSnapshot;
}

const QUICK_CITY_NAMES = ['北京', '上海', '香港', '东京', '格林尼治', '纽约'];

export const SpatiotemporalPanel: React.FC<SpatiotemporalPanelProps> = ({ snapshot }) => {
  const {
    utcMs,
    location,
    lang,
    isPlaying,
    playStepMinutes,
    spatioPanelOpen,
    setUtcMs,
    stepTime,
    setNow,
    setLocation,
    setIsPlaying,
    setPlayStepMinutes,
    toggleSpatioPanel,
  } = useAstroStore();

  const t = UI_TEXT[lang];

  // Input calendar mode: Gregorian or Julian directly inside Time module
  const [calMode, setCalMode] = useState<'gregorian' | 'julian'>('gregorian');

  const wc = useMemo(
    () => utcToWallClock(new Date(utcMs), location.timezone, location.manualUtcOffsetMinutes),
    [utcMs, location.timezone, location.manualUtcOffsetMinutes]
  );

  // Draft time fields so typing never jumps mid-keystroke
  const [dYear, setDYear] = useState(String(wc.year));
  const [dMonth, setDMonth] = useState(pad2(wc.month));
  const [dDay, setDDay] = useState(pad2(wc.day));
  const [dHour, setDHour] = useState(pad2(wc.hour));
  const [dMinute, setDMinute] = useState(pad2(wc.minute));
  const [dSecond, setDSecond] = useState(pad2(wc.second));
  const [dJd, setDJd] = useState(snapshot.calendars.timeScales.jd.toFixed(5));
  const [timeDirty, setTimeDirty] = useState(false);

  // Sync draft time fields whenever utcMs, location tz, or calMode changes externally
  useEffect(() => {
    const jul = snapshot.calendars.julian;
    if (calMode === 'julian') {
      setDYear(String(jul.year));
      setDMonth(pad2(jul.month));
      setDDay(pad2(jul.day));
    } else {
      setDYear(String(wc.year));
      setDMonth(pad2(wc.month));
      setDDay(pad2(wc.day));
    }
    setDHour(pad2(wc.hour));
    setDMinute(pad2(wc.minute));
    setDSecond(pad2(wc.second));
    setDJd(snapshot.calendars.timeScales.jd.toFixed(5));
    setTimeDirty(false);
  }, [
    wc.year,
    wc.month,
    wc.day,
    wc.hour,
    wc.minute,
    wc.second,
    calMode,
    snapshot.calendars.julian.year,
    snapshot.calendars.julian.month,
    snapshot.calendars.julian.day,
    snapshot.calendars.timeScales.jd,
  ]);

  // Draft location fields
  const [cityQuery, setCityQuery] = useState('');
  const [cityDropdownOpen, setCityDropdownOpen] = useState(false);
  const [dLocName, setDLocName] = useState(location.name);
  const [dLat, setDLat] = useState(location.latitude.toFixed(4));
  const [dLon, setDLon] = useState(location.longitude.toFixed(4));
  const [dElev, setDElev] = useState(String(location.elevation));
  const [dTz, setDTz] = useState(location.timezone);
  const [dUtcOff, setDUtcOff] = useState(
    location.manualUtcOffsetMinutes !== undefined && location.manualUtcOffsetMinutes !== null
      ? String(location.manualUtcOffsetMinutes / 60)
      : ''
  );
  const [locDirty, setLocDirty] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDLocName(lang === 'zh' ? location.name : location.nameEn || location.name);
    setDLat(location.latitude.toFixed(4));
    setDLon(location.longitude.toFixed(4));
    setDElev(String(location.elevation));
    setDTz(location.timezone);
    setDUtcOff(
      location.manualUtcOffsetMinutes !== undefined && location.manualUtcOffsetMinutes !== null
        ? String(location.manualUtcOffsetMinutes / 60)
        : ''
    );
    setLocDirty(false);
  }, [location, lang]);

  useEffect(() => {
    if (!cityDropdownOpen) return;
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setCityDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [cityDropdownOpen]);

  // Playback timer
  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      stepTime(playStepMinutes * 60000);
    }, 180);
    return () => window.clearInterval(id);
  }, [isPlaying, playStepMinutes, stepTime]);

  const filteredCities = useMemo(() => searchCities(cityQuery), [cityQuery]);

  const commitTimeDraft = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const y = parseInt(dYear, 10);
    const m = parseInt(dMonth, 10);
    const d = parseInt(dDay, 10);
    const hh = parseInt(dHour, 10);
    const mm = parseInt(dMinute, 10);
    const ss = parseInt(dSecond, 10);
    if ([y, m, d, hh, mm, ss].some(Number.isNaN)) return;

    const clampM = Math.max(1, Math.min(12, m));
    const clampD = Math.max(1, Math.min(31, d));
    const clampH = Math.max(0, Math.min(23, hh));
    const clampMin = Math.max(0, Math.min(59, mm));
    const clampS = Math.max(0, Math.min(59, ss));

    let gy = y;
    let gm = clampM;
    let gd = clampD;
    if (calMode === 'julian') {
      const jdn = julianToJdn(y, clampM, clampD);
      const g = jdnToGregorian(jdn);
      gy = g.year;
      gm = g.month;
      gd = g.day;
    }

    const nextUtc = wallClockToUtc(
      gy,
      gm,
      gd,
      clampH,
      clampMin,
      clampS,
      location.timezone,
      location.manualUtcOffsetMinutes
    );
    if (!Number.isNaN(nextUtc.getTime())) {
      setUtcMs(nextUtc.getTime());
      setTimeDirty(false);
    }
  };

  /** Step a specific calendar unit cleanly without broken date rollover */
  const adjustField = (unit: 'year' | 'month' | 'day' | 'hour' | 'minute' | 'second', delta: number) => {
    if (unit === 'hour') {
      stepTime(delta * 3600000);
      return;
    }
    if (unit === 'minute') {
      stepTime(delta * 60000);
      return;
    }
    if (unit === 'second') {
      stepTime(delta * 1000);
      return;
    }
    if (unit === 'day') {
      stepTime(delta * MS_PER_DAY);
      return;
    }
    // Calendar-aware year / month step preserving local wall clock time
    const targetY = wc.year + (unit === 'year' ? delta : 0);
    let targetM = wc.month + (unit === 'month' ? delta : 0);
    let adjY = targetY;
    while (targetM > 12) {
      targetM -= 12;
      adjY += 1;
    }
    while (targetM < 1) {
      targetM += 12;
      adjY -= 1;
    }
    const maxDay = makeUtcDate(adjY, targetM + 1, 0).getUTCDate();
    const targetD = Math.min(wc.day, maxDay);
    const nextUtc = wallClockToUtc(
      adjY,
      targetM,
      targetD,
      wc.hour,
      wc.minute,
      wc.second,
      location.timezone,
      location.manualUtcOffsetMinutes
    );
    if (!Number.isNaN(nextUtc.getTime())) {
      setUtcMs(nextUtc.getTime());
    }
  };

  const commitLocationDraft = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const lat = Number(dLat);
    const lon = Number(dLon);
    const elev = Number(dElev) || 0;
    if (Number.isNaN(lat) || Number.isNaN(lon) || lat < -89.9 || lat > 89.9 || lon < -180 || lon > 180) {
      return;
    }
    const offMinutes =
      dUtcOff.trim() === ''
        ? null
        : Number.isNaN(Number(dUtcOff))
          ? null
          : Math.round(Number(dUtcOff) * 60);

    const trimmedName = dLocName.trim() || `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`;
    const nextLoc: GeoLocation = {
      name: trimmedName,
      nameEn: trimmedName,
      latitude: lat,
      longitude: lon,
      elevation: elev,
      timezone: dTz.trim() || 'UTC',
      manualUtcOffsetMinutes: offMinutes,
    };
    setLocation(nextLoc);
    setLocDirty(false);
  };

  if (!spatioPanelOpen) {
    return null;
  }

  const ts = snapshot.calendars.timeScales;

  return (
    <section className="obs-panel border-b obs-border-strong shrink-0 bg-[var(--bg-elevated)]/35 select-none">
      <div className="grid grid-cols-1 xl:grid-cols-12 divide-y xl:divide-y-0 xl:divide-x divide-[var(--border-hairline)]">
        {/* LEFT MODULE: INDEPENDENT PRECISION TIME CONTROLLER */}
        <div className="xl:col-span-6 px-3 py-2 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span className="font-mono-num text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                {lang === 'zh' ? '时空基准 · 精密时间调节' : 'Time Control Module'}
              </span>

              {/* Gregorian / Julian Input Mode Switch */}
              <div className="flex rounded border obs-border overflow-hidden text-[10px]">
                <button
                  type="button"
                  onClick={() => setCalMode('gregorian')}
                  className={`px-1.5 py-0.5 cursor-pointer ${
                    calMode === 'gregorian'
                      ? 'bg-[var(--accent-primary)] text-white font-medium'
                      : 'obs-panel text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {lang === 'zh' ? '公历' : 'GREG'}
                </button>
                <button
                  type="button"
                  onClick={() => setCalMode('julian')}
                  className={`px-1.5 py-0.5 cursor-pointer ${
                    calMode === 'julian'
                      ? 'bg-amber-400 text-[#0b0e11] font-semibold'
                      : 'obs-panel text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {lang === 'zh' ? '儒略历' : 'JUL'}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 font-mono-num text-[10.5px]">
              <span className="text-[var(--text-muted)]">
                TST <strong className="text-[var(--text-secondary)]">{formatClockHours(ts.tstHours)}</strong>
              </span>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const parsed = Number(dJd);
                  if (!Number.isNaN(parsed)) {
                    const dt = jdToDate(parsed);
                    if (!Number.isNaN(dt.getTime())) setUtcMs(dt.getTime());
                  }
                }}
                className="flex items-center rounded border obs-border obs-panel overflow-hidden focus-within:border-[var(--accent-primary)]"
                title={`JDE (TT): ${ts.jde.toFixed(5)} · MJD: ${ts.mjd.toFixed(5)} · ΔT: ${ts.deltaTSeconds.toFixed(1)}s`}
              >
                <span className="px-1.5 py-0.2 text-[10px] font-semibold text-[var(--accent-primary)] bg-[var(--bg-elevated)]/80 border-r obs-border">
                  {lang === 'zh' ? '儒略日 JD' : 'JD'}
                </span>
                <input
                  value={dJd}
                  onChange={(e) => setDJd(e.target.value)}
                  className="w-[96px] px-1.5 py-0.2 bg-transparent outline-none text-[10.5px] text-[var(--text-primary)]"
                  aria-label="Julian Day"
                />
                <button
                  type="submit"
                  className="px-1.5 py-0.2 text-[10px] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/25 border-l obs-border cursor-pointer"
                >
                  GO
                </button>
              </form>
            </div>
          </div>

          {/* 6 Separated Precision Numeric Fields + Steppers */}
          <form onSubmit={commitTimeDraft} className="flex flex-wrap items-center gap-1.5">
            {(
              [
                {
                  key: 'year' as const,
                  label: lang === 'zh' ? '年' : 'Y',
                  val: dYear,
                  setVal: setDYear,
                  width: 'w-14',
                },
                {
                  key: 'month' as const,
                  label: lang === 'zh' ? '月' : 'M',
                  val: dMonth,
                  setVal: setDMonth,
                  width: 'w-9',
                },
                {
                  key: 'day' as const,
                  label: lang === 'zh' ? '日' : 'D',
                  val: dDay,
                  setVal: setDDay,
                  width: 'w-9',
                },
                {
                  key: 'hour' as const,
                  label: lang === 'zh' ? '时' : 'h',
                  val: dHour,
                  setVal: setDHour,
                  width: 'w-9',
                },
                {
                  key: 'minute' as const,
                  label: lang === 'zh' ? '分' : 'm',
                  val: dMinute,
                  setVal: setDMinute,
                  width: 'w-9',
                },
                {
                  key: 'second' as const,
                  label: lang === 'zh' ? '秒' : 's',
                  val: dSecond,
                  setVal: setDSecond,
                  width: 'w-9',
                },
              ] as const
            ).map((f) => (
              <div
                key={f.key}
                className="flex items-center rounded border obs-border obs-panel overflow-hidden focus-within:border-[var(--accent-primary)]"
              >
                <span className="px-1 text-[10px] text-[var(--text-muted)] bg-[var(--bg-elevated)]/70 border-r obs-border">
                  {f.label}
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={f.val}
                  onChange={(e) => {
                    f.setVal(e.target.value);
                    setTimeDirty(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      adjustField(f.key, +1);
                    } else if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      adjustField(f.key, -1);
                    }
                  }}
                  className={`${f.width} px-1 py-0.5 text-center font-mono-num text-xs bg-transparent outline-none text-[var(--text-primary)]`}
                />
                <div className="flex flex-col border-l obs-border">
                  <button
                    type="button"
                    onClick={() => adjustField(f.key, +1)}
                    className="px-0.5 leading-none hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    tabIndex={-1}
                    title={`+1 ${f.key}`}
                  >
                    <ChevronUp className="w-2.5 h-2.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustField(f.key, -1)}
                    className="px-0.5 leading-none hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer border-t obs-border"
                    tabIndex={-1}
                    title={`-1 ${f.key}`}
                  >
                    <ChevronDown className="w-2.5 h-2.5" />
                  </button>
                </div>
              </div>
            ))}

            <button
              type="submit"
              className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                timeDirty
                  ? 'bg-[var(--accent-primary)] text-white shadow-sm'
                  : 'border obs-border obs-panel hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]'
              }`}
              title={lang === 'zh' ? '应用时间 (Enter)' : 'Apply Time (Enter)'}
            >
              <Check className="w-3 h-3" />
              <span>{lang === 'zh' ? '应用' : 'Apply'}</span>
            </button>

            <button
              type="button"
              onClick={setNow}
              className="flex items-center gap-1 px-2 py-1 rounded bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/25 text-xs font-medium cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{t.now}</span>
            </button>
          </form>

          {/* Integrated Precision Time Scrubber & Playback */}
          <div className="flex flex-wrap items-center gap-1 text-[11px]">
            {[
              { label: '-1Y', fn: () => adjustField('year', -1) },
              { label: '-1M', fn: () => adjustField('month', -1) },
              { label: '-1D', fn: () => adjustField('day', -1) },
              { label: '-1h', fn: () => adjustField('hour', -1) },
              { label: '-15m', fn: () => stepTime(-15 * 60000) },
              { label: '-1m', fn: () => adjustField('minute', -1) },
            ].map((b) => (
              <button
                key={b.label}
                type="button"
                onClick={b.fn}
                className="px-1.5 py-0.5 rounded font-mono-num border obs-border obs-panel hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                {b.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setIsPlaying(!isPlaying)}
              className={`flex items-center gap-1 px-2 py-0.5 rounded font-mono-num border cursor-pointer ${
                isPlaying
                  ? 'border-[var(--accent-amber)] bg-[var(--accent-amber)]/15 text-[var(--accent-amber)]'
                  : 'obs-border obs-panel hover:bg-[var(--bg-hover)] text-[var(--accent-primary)]'
              }`}
            >
              {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              <span>{isPlaying ? 'STOP' : 'RUN'}</span>
            </button>

            <select
              value={playStepMinutes}
              onChange={(e) => setPlayStepMinutes(Number(e.target.value))}
              className="obs-panel border obs-border rounded px-1 py-0.5 font-mono-num text-[11px] outline-none cursor-pointer"
              title="Playback step"
            >
              <option value={1}>1m/tick</option>
              <option value={15}>15m/tick</option>
              <option value={60}>1h/tick</option>
              <option value={360}>6h/tick</option>
              <option value={1440}>1d/tick</option>
              <option value={10080}>7d/tick</option>
            </select>

            {[
              { label: '+1m', fn: () => adjustField('minute', +1) },
              { label: '+15m', fn: () => stepTime(+15 * 60000) },
              { label: '+1h', fn: () => adjustField('hour', +1) },
              { label: '+1D', fn: () => adjustField('day', +1) },
              { label: '+1M', fn: () => adjustField('month', +1) },
              { label: '+1Y', fn: () => adjustField('year', +1) },
            ].map((b) => (
              <button
                key={b.label}
                type="button"
                onClick={b.fn}
                className="px-1.5 py-0.5 rounded font-mono-num border obs-border obs-panel hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>

        {/* RIGHT MODULE: INDEPENDENT LOCATION, COORDINATES & TIMEZONE CONTROLLER */}
        <div className="xl:col-span-6 px-3 py-2 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-[var(--accent-amber)]" />
              <span className="font-mono-num text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                {lang === 'zh' ? '观测地点 · 坐标与时区' : 'Location & Timezone Module'}
              </span>
              <span className="font-mono-num text-[10px] px-1.5 py-0.2 rounded obs-panel border obs-border text-[var(--accent-primary)]">
                {formatUtcOffset(wc.offsetMinutes)}
              </span>
            </div>

            <div className="flex items-center gap-1">
              {/* Quick city shortcuts */}
              <div className="hidden sm:flex items-center gap-1">
                {QUICK_CITY_NAMES.map((cname) => {
                  const found = CURATED_CITIES.find((c) => c.name === cname);
                  if (!found) return null;
                  const active = location.name === found.name;
                  return (
                    <button
                      key={cname}
                      type="button"
                      onClick={() => setLocation({ ...found, manualUtcOffsetMinutes: null })}
                      className={`px-1.5 py-0.5 rounded text-[10px] border cursor-pointer transition-colors ${
                        active
                          ? 'border-[var(--accent-amber)]/60 bg-[var(--accent-amber)]/15 text-[var(--accent-amber)] font-medium'
                          : 'obs-border obs-panel text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {lang === 'zh' ? found.name : found.nameEn}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={toggleSpatioPanel}
                className="ml-1 px-1.5 py-0.5 rounded border obs-border obs-panel hover:bg-[var(--bg-hover)] text-[10px] font-mono-num text-[var(--text-muted)] cursor-pointer"
                title={lang === 'zh' ? '收起时空地点模块' : 'Collapse module'}
              >
                {lang === 'zh' ? '收起 ▴' : 'Hide ▴'}
              </button>
            </div>
          </div>

          {/* City Search + Always-Visible Direct Coordinate & Timezone Inputs */}
          <form onSubmit={commitLocationDraft} className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {/* Searchable Offline City Picker */}
              <div className="relative flex-1 min-w-[160px]" ref={dropdownRef}>
                <div className="flex items-center rounded border obs-border obs-panel px-2 py-0.5 focus-within:border-[var(--accent-primary)]">
                  <Search className="w-3 h-3 text-[var(--text-muted)] mr-1.5 shrink-0" />
                  <input
                    type="text"
                    value={cityDropdownOpen ? cityQuery : dLocName}
                    onFocus={() => {
                      setCityDropdownOpen(true);
                      setCityQuery('');
                    }}
                    onChange={(e) => {
                      setCityQuery(e.target.value);
                      setDLocName(e.target.value);
                      setLocDirty(true);
                    }}
                    placeholder={t.searchCityPlaceholder}
                    className="w-full bg-transparent text-xs outline-none text-[var(--text-primary)]"
                  />
                </div>

                {cityDropdownOpen && (
                  <div className="absolute left-0 top-full mt-1 w-full min-w-[260px] max-h-56 overflow-y-auto obs-panel border obs-border-strong rounded shadow-2xl z-50 divide-y divide-[var(--border-hairline)]">
                    {filteredCities.slice(0, 35).map((c) => (
                      <button
                        key={`${c.name}-${c.latitude}-${c.longitude}`}
                        type="button"
                        onClick={() => {
                          setLocation({ ...c, manualUtcOffsetMinutes: null });
                          setCityDropdownOpen(false);
                          setCityQuery('');
                        }}
                        className="w-full flex items-center justify-between px-2.5 py-1.5 text-left hover:bg-[var(--bg-hover)] text-xs cursor-pointer"
                      >
                        <span>
                          <strong className="font-medium">
                            {lang === 'zh' ? c.name : c.nameEn || c.name}
                          </strong>
                          <span className="ml-1.5 text-[10px] text-[var(--text-muted)]">
                            {lang === 'zh' ? c.nameEn : c.name} · {c.country}
                          </span>
                        </span>
                        <span className="font-mono-num text-[10px] text-[var(--text-secondary)]">
                          {c.latitude.toFixed(2)}°, {c.longitude.toFixed(2)}°
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Lat / Lon / Elev / TZ / Manual UTC Offset inline */}
              <div className="flex items-center rounded border obs-border obs-panel overflow-hidden">
                <span className="px-1.5 py-0.5 text-[10px] text-[var(--text-muted)] bg-[var(--bg-elevated)]/70 border-r obs-border">
                  {lang === 'zh' ? '纬' : 'Lat'}
                </span>
                <input
                  value={dLat}
                  onChange={(e) => {
                    setDLat(e.target.value);
                    setLocDirty(true);
                  }}
                  className="w-[64px] px-1.5 py-0.5 font-mono-num text-xs bg-transparent outline-none"
                  title="Latitude °N (+) / °S (-)"
                />
              </div>

              <div className="flex items-center rounded border obs-border obs-panel overflow-hidden">
                <span className="px-1.5 py-0.5 text-[10px] text-[var(--text-muted)] bg-[var(--bg-elevated)]/70 border-r obs-border">
                  {lang === 'zh' ? '经' : 'Lon'}
                </span>
                <input
                  value={dLon}
                  onChange={(e) => {
                    setDLon(e.target.value);
                    setLocDirty(true);
                  }}
                  className="w-[70px] px-1.5 py-0.5 font-mono-num text-xs bg-transparent outline-none"
                  title="Longitude °E (+) / °W (-)"
                />
              </div>

              <div className="flex items-center rounded border obs-border obs-panel overflow-hidden">
                <span className="px-1.5 py-0.5 text-[10px] text-[var(--text-muted)] bg-[var(--bg-elevated)]/70 border-r obs-border">
                  m
                </span>
                <input
                  value={dElev}
                  onChange={(e) => {
                    setDElev(e.target.value);
                    setLocDirty(true);
                  }}
                  className="w-[46px] px-1 py-0.5 font-mono-num text-xs bg-transparent outline-none"
                  title="Elevation (meters)"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <div className="flex items-center rounded border obs-border obs-panel overflow-hidden flex-1 min-w-[165px]">
                <span className="px-1.5 py-0.5 text-[10px] text-[var(--text-muted)] bg-[var(--bg-elevated)]/70 border-r obs-border whitespace-nowrap shrink-0">
                  IANA TZ
                </span>
                <input
                  value={dTz}
                  onChange={(e) => {
                    setDTz(e.target.value);
                    setLocDirty(true);
                  }}
                  className="w-full px-1.5 py-0.5 font-mono-num text-xs bg-transparent outline-none"
                  placeholder="Asia/Shanghai"
                />
              </div>

              <div className="flex items-center rounded border obs-border obs-panel overflow-hidden">
                <span className="px-1.5 py-0.5 text-[10px] text-[var(--text-muted)] bg-[var(--bg-elevated)]/70 border-r obs-border whitespace-nowrap shrink-0">
                  {lang === 'zh' ? '手动UTC(h)' : 'UTC(h)'}
                </span>
                <input
                  value={dUtcOff}
                  onChange={(e) => {
                    setDUtcOff(e.target.value);
                    setLocDirty(true);
                  }}
                  placeholder="auto"
                  className="w-[54px] px-1.5 py-0.5 font-mono-num text-xs bg-transparent outline-none"
                />
              </div>

              <button
                type="submit"
                className={`flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-medium cursor-pointer transition-colors ${
                  locDirty
                    ? 'bg-[var(--accent-primary)] text-white shadow-sm'
                    : 'border obs-border obs-panel hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]'
                }`}
              >
                <Check className="w-3 h-3" />
                <span>{t.applyLocation}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
};
