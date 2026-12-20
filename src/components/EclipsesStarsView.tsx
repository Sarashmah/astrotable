import React, { useMemo, useState } from 'react';
import { Download, Eclipse, Sparkles } from 'lucide-react';
import { ChartSnapshot, EclipseEvent } from '../engine/types';
import { computeEclipseSeries, findBracketingEclipses } from '../engine/eclipses';
import {
  formatDms,
  formatHms,
  formatLocalDateTime,
  formatLocalTime,
  MS_PER_DAY,
} from '../engine/math';
import { ZODIAC_SIGNS } from '../engine/zodiac';
import { BODY_LABELS } from '../i18n/translations';
import { useAstroStore } from '../store/useAstroStore';
import { BodyGlyph, ELEMENT_COLOR_VAR, SignGlyph } from './Glyphs';

interface EclipsesStarsViewProps {
  snapshot: ChartSnapshot;
}

type EclipseRangeMode = 'around1y' | 'around2y' | 'next3y' | 'next5y' | 'next10y';
type EclipseFilter = 'all' | 'solar' | 'lunar' | 'local';
type StarTierFilter = 'all' | 'royal' | 'behenian';

function formatEclipseLabel(ev: EclipseEvent, lang: 'zh' | 'en'): string {
  if (lang === 'en') {
    const k = ev.kind.charAt(0).toUpperCase() + ev.kind.slice(1);
    return `${k} ${ev.category === 'solar' ? 'Solar' : 'Lunar'}`;
  }
  const prefix = ev.category === 'solar' ? '日' : '月';
  switch (ev.kind) {
    case 'total':
      return `${prefix}全食`;
    case 'annular':
      return '日环食';
    case 'penumbral':
      return '半影月食';
    default:
      return `${prefix}偏食`;
  }
}

export const EclipsesStarsView: React.FC<EclipsesStarsViewProps> = ({ snapshot }) => {
  const {
    lang,
    location,
    settings,
    setUtcMs,
    updateSettings,
    setInspectedItem,
  } = useAstroStore();

  const [rangeMode, setRangeMode] = useState<EclipseRangeMode>('around2y');
  const [eclipseFilter, setEclipseFilter] = useState<EclipseFilter>('all');
  const [starTier, setStarTier] = useState<StarTierFilter>('all');

  const tz = location.timezone;
  const manOff = location.manualUtcOffsetMinutes;

  // Compute bracketing Solar & Lunar Eclipses around current chart date
  // Anchor by calendar day so dragging seconds doesn't recalculate eclipse search unnecessarily
  const dayKeyMs = Math.floor(snapshot.timestampUtc.getTime() / MS_PER_DAY) * MS_PER_DAY;

  const bracketing = useMemo(
    () => findBracketingEclipses(new Date(dayKeyMs), location, settings),
    [dayKeyMs, location, settings]
  );

  const eclipseSeries = useMemo(() => {
    const base = dayKeyMs;
    let startMs = base;
    let endMs = base;
    switch (rangeMode) {
      case 'around1y':
        startMs = base - 366 * MS_PER_DAY;
        endMs = base + 366 * MS_PER_DAY;
        break;
      case 'around2y':
        startMs = base - 731 * MS_PER_DAY;
        endMs = base + 731 * MS_PER_DAY;
        break;
      case 'next3y':
        startMs = base;
        endMs = base + 3 * 365.25 * MS_PER_DAY;
        break;
      case 'next5y':
        startMs = base;
        endMs = base + 5 * 365.25 * MS_PER_DAY;
        break;
      case 'next10y':
        startMs = base;
        endMs = base + 10 * 365.25 * MS_PER_DAY;
        break;
    }
    return computeEclipseSeries(new Date(startMs), new Date(endMs), location, settings);
  }, [dayKeyMs, rangeMode, location, settings]);

  const filteredEclipses = useMemo(() => {
    return eclipseSeries.filter((ev) => {
      if (eclipseFilter === 'solar') return ev.category === 'solar';
      if (eclipseFilter === 'lunar') return ev.category === 'lunar';
      if (eclipseFilter === 'local') return ev.localVisible;
      return true;
    });
  }, [eclipseSeries, eclipseFilter]);

  const filteredStars = useMemo(() => {
    return snapshot.fixedStars.filter((s) => {
      if (starTier === 'royal') return s.tier === 'royal';
      if (starTier === 'behenian') return s.tier === 'royal' || s.tier === 'behenian';
      return true;
    });
  }, [snapshot.fixedStars, starTier]);

  const conjoinedStarMap = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const c of snapshot.fixedStarConjunctions) {
      const list = map.get(c.star.id) ?? [];
      list.push(`${BODY_LABELS[c.bodyId][lang]} (${formatDms(c.orbLon, false, false)})`);
      map.set(c.star.id, list);
    }
    return map;
  }, [snapshot.fixedStarConjunctions, lang]);

  const handleExportEclipsesCsv = () => {
    const header = [
      'PeakUTC',
      'JD',
      'Category',
      'Kind',
      'ActiveLonDeg',
      'Sign',
      'SignDeg',
      'Obscuration',
      'DurationMin',
      'LocalVisible',
      'LocalPeakAltDeg',
    ];
    const rows = filteredEclipses.map((e) => [
      e.peakUtc.toISOString(),
      e.jd.toFixed(5),
      e.category,
      e.kind,
      e.eclipticLon.toFixed(4),
      ZODIAC_SIGNS[e.signIndex].nameEn,
      e.signDeg.toFixed(3),
      e.obscuration !== null ? e.obscuration.toFixed(3) : '',
      e.durationMinutes !== null ? e.durationMinutes.toFixed(1) : '',
      e.localVisible ? 'YES' : 'NO',
      e.localAltitudeDeg !== null ? e.localAltitudeDeg.toFixed(1) : '',
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `astrotable-eclipses-${rangeMode}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="h-full overflow-auto p-3 space-y-5">
      {/* ===================================================================== */}
      {/* SECTION 1: SOLAR & LUNAR ECLIPSE CALCULATOR                           */}
      {/* ===================================================================== */}
      <section className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-mono-num text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            <Eclipse className="w-3.5 h-3.5 text-[var(--accent-amber)]" />
            <span>
              {lang === 'zh'
                ? `日月食精密计算器 (${filteredEclipses.length})`
                : `Solar & Lunar Eclipse Calculator (${filteredEclipses.length})`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            {/* Range Selector */}
            <div className="flex rounded border obs-border overflow-hidden">
              {(
                [
                  { id: 'around1y', zh: '前后1年', en: '±1Y' },
                  { id: 'around2y', zh: '前后2年', en: '±2Y' },
                  { id: 'next3y', zh: '未来3年', en: '+3Y' },
                  { id: 'next5y', zh: '未来5年', en: '+5Y' },
                  { id: 'next10y', zh: '未来10年', en: '+10Y' },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRangeMode(r.id)}
                  className={`px-2 py-0.5 cursor-pointer ${
                    rangeMode === r.id
                      ? 'bg-[var(--accent-primary)] text-white font-medium'
                      : 'obs-panel text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  {r[lang]}
                </button>
              ))}
            </div>

            {/* Category Filter */}
            <div className="flex rounded border obs-border overflow-hidden">
              {(
                [
                  { id: 'all', zh: '全部', en: 'All' },
                  { id: 'solar', zh: '日食', en: 'Solar' },
                  { id: 'lunar', zh: '月食', en: 'Lunar' },
                  { id: 'local', zh: '当地可见', en: 'Local' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setEclipseFilter(f.id)}
                  className={`px-2 py-0.5 cursor-pointer ${
                    eclipseFilter === f.id
                      ? 'bg-amber-400 text-[#0b0e11] font-semibold'
                      : 'obs-panel text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  {f[lang]}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleExportEclipsesCsv}
              className="flex items-center gap-1 px-2 py-0.5 rounded border obs-border obs-panel hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
            >
              <Download className="w-3 h-3" />
              CSV
            </button>
          </div>
        </div>

        {/* 4 Bracketing Quick-Jump Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2">
          {[
            { label: lang === 'zh' ? '上一次日食' : 'Prev Solar Eclipse', ev: bracketing.prevSolar },
            { label: lang === 'zh' ? '下一次日食' : 'Next Solar Eclipse', ev: bracketing.nextSolar },
            { label: lang === 'zh' ? '上一次月食' : 'Prev Lunar Eclipse', ev: bracketing.prevLunar },
            { label: lang === 'zh' ? '下一次月食' : 'Next Lunar Eclipse', ev: bracketing.nextLunar },
          ].map((card) => {
            const ev = card.ev;
            const sign = ev ? ZODIAC_SIGNS[ev.signIndex] : null;
            return (
              <button
                key={card.label}
                type="button"
                disabled={!ev}
                onClick={() => ev && setUtcMs(ev.peakUtc.getTime())}
                className="text-left p-2.5 rounded-md obs-elevated/45 border obs-border hover:border-[var(--accent-primary)]/65 transition-colors cursor-pointer disabled:opacity-50 space-y-1"
                title={lang === 'zh' ? '点击跳转至该食甚精确时刻排盘' : 'Click to cast chart for this eclipse peak'}
              >
                <div className="flex items-center justify-between text-[10px] font-mono-num">
                  <span className="text-[var(--text-muted)] uppercase">{card.label}</span>
                  {ev && (
                    <span
                      className={`px-1.5 py-0.2 rounded ${
                        ev.category === 'solar'
                          ? 'bg-amber-500/18 text-amber-400'
                          : 'bg-violet-500/18 text-violet-300'
                      }`}
                    >
                      {formatEclipseLabel(ev, lang)}
                    </span>
                  )}
                </div>
                {ev && sign ? (
                  <>
                    <div className="font-mono-num text-xs font-semibold text-[var(--text-primary)]">
                      {formatLocalDateTime(ev.peakUtc, tz, manOff)}
                    </div>
                    <div className="flex items-center justify-between font-mono-num text-[10.5px]">
                      <span className="flex items-center gap-1">
                        <SignGlyph signIndex={sign.index} size={11} color={ELEMENT_COLOR_VAR[sign.element]} />
                        <span style={{ color: ELEMENT_COLOR_VAR[sign.element] }}>
                          {lang === 'zh' ? sign.nameZh.slice(0, 2) : sign.abbr}
                        </span>
                        <span>{formatDms(ev.signDeg, false, false)}</span>
                      </span>
                      <span className={ev.localVisible ? 'text-[var(--accent-green)]' : 'text-[var(--text-muted)]'}>
                        {ev.localVisible
                          ? lang === 'zh'
                            ? '当地可见'
                            : 'Visible'
                          : lang === 'zh'
                            ? '不可见'
                            : 'Not vis.'}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="text-xs text-[var(--text-muted)]">—</div>
                )}
              </button>
            );
          })}
        </div>

        {/* Eclipse Series Table */}
        <div className="border obs-border rounded-md overflow-x-auto">
          <table className="w-full border-collapse text-xs whitespace-nowrap">
            <thead className="obs-elevated border-b obs-border-strong text-[11px] text-[var(--text-secondary)]">
              <tr>
                <th className="text-left px-2.5 py-1.5 font-medium">
                  {lang === 'zh' ? '食甚时刻 (当地)' : 'Peak (Local)'}
                </th>
                <th className="text-right px-2 py-1.5 font-medium">JD</th>
                <th className="text-left px-2 py-1.5 font-medium">{lang === 'zh' ? '类型' : 'Type'}</th>
                <th className="text-left px-2 py-1.5 font-medium">
                  {lang === 'zh' ? '食相落座与度数' : 'Zodiac Degree'}
                </th>
                <th className="text-right px-2 py-1.5 font-medium">{lang === 'zh' ? '食分 / 遮蔽' : 'Obsc.'}</th>
                <th className="text-right px-2 py-1.5 font-medium">{lang === 'zh' ? '持续时长' : 'Dur.'}</th>
                <th className="text-left px-2 py-1.5 font-medium">
                  {lang === 'zh'
                    ? `${location.name}见食情况`
                    : `Local (${location.nameEn || location.name})`}
                </th>
                <th className="text-right px-2.5 py-1.5 font-medium">{lang === 'zh' ? '操作' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)] font-mono-num">
              {filteredEclipses.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-3 py-4 text-center text-[var(--text-muted)] font-sans">
                    {lang === 'zh' ? '当前筛选区间内无匹配日月食' : 'No matching eclipses in selected window'}
                  </td>
                </tr>
              ) : (
                filteredEclipses.map((ev) => {
                  const sign = ZODIAC_SIGNS[ev.signIndex];
                  const isNearCurrent =
                    Math.abs(ev.peakUtc.getTime() - snapshot.timestampUtc.getTime()) < 3600000;
                  return (
                    <tr
                      key={ev.id}
                      className={`hover:bg-[var(--bg-hover)]/65 ${
                        isNearCurrent ? 'bg-[var(--accent-primary)]/14' : ''
                      }`}
                    >
                      <td className="px-2.5 py-1.5 font-medium text-[var(--text-primary)]">
                        {formatLocalDateTime(ev.peakUtc, tz, manOff)}
                      </td>
                      <td className="px-2 py-1.5 text-right text-[11px] text-[var(--text-muted)]">
                        {ev.jd.toFixed(3)}
                      </td>
                      <td className="px-2 py-1.5 font-sans">
                        <span
                          className={`px-1.5 py-0.2 rounded text-[10.5px] font-medium ${
                            ev.category === 'solar'
                              ? 'bg-amber-500/18 text-amber-400'
                              : 'bg-violet-500/18 text-violet-300'
                          }`}
                        >
                          {formatEclipseLabel(ev, lang)}
                        </span>
                      </td>
                      <td className="px-2 py-1.5">
                        <span className="inline-flex items-center gap-1">
                          <SignGlyph
                            signIndex={sign.index}
                            size={12}
                            color={ELEMENT_COLOR_VAR[sign.element]}
                          />
                          <span style={{ color: ELEMENT_COLOR_VAR[sign.element] }}>
                            {lang === 'zh' ? sign.nameZh.slice(0, 2) : sign.abbr}
                          </span>
                          <span>{formatDms(ev.signDeg, false, false)}</span>
                        </span>
                      </td>
                      <td className="px-2 py-1.5 text-right text-[var(--text-secondary)]">
                        {ev.obscuration !== null ? `${(ev.obscuration * 100).toFixed(1)}%` : '—'}
                      </td>
                      <td className="px-2 py-1.5 text-right text-[var(--text-secondary)]">
                        {ev.durationMinutes !== null ? `${Math.round(ev.durationMinutes)}m` : '—'}
                      </td>
                      <td className="px-2 py-1.5 text-[11px]">
                        {ev.localVisible ? (
                          <span className="text-[var(--accent-green)]">
                            {lang === 'zh' ? '可见' : 'Vis'} ·{' '}
                            {formatLocalTime(ev.localStartUtc, tz, manOff)}–
                            {formatLocalTime(ev.localEndUtc, tz, manOff)}
                            {ev.localAltitudeDeg !== null ? ` (${ev.localAltitudeDeg.toFixed(0)}°)` : ''}
                          </span>
                        ) : (
                          <span className="text-[var(--text-muted)]">
                            {lang === 'zh' ? '地平下 / 偏离食带' : 'Not visible'}
                          </span>
                        )}
                      </td>
                      <td className="px-2.5 py-1.5 text-right">
                        <button
                          type="button"
                          onClick={() => setUtcMs(ev.peakUtc.getTime())}
                          className="px-2 py-0.5 rounded bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/25 font-sans text-[11px] font-medium cursor-pointer"
                        >
                          {lang === 'zh' ? '排盘 ↗' : 'Cast ↗'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* SECTION 2: MAJOR FIXED STARS CONJUNCTIONS & 28-STAR EPHEMERIS         */}
      {/* ===================================================================== */}
      <section className="space-y-2.5 pt-3 border-t obs-border-strong">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-mono-num text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>
              {lang === 'zh'
                ? `合大恒星检测 (${snapshot.fixedStarConjunctions.length}) · ${snapshot.fixedStars.length} 颗主要大恒星`
                : `Major Fixed Star Conjunctions (${snapshot.fixedStarConjunctions.length}) · ${snapshot.fixedStars.length} Stars`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            {/* Fixed Star Conjunction Orb Selector */}
            <label className="flex items-center gap-1.5 font-mono-num text-[var(--text-secondary)]">
              <span>{lang === 'zh' ? '合相容许度' : 'Star Orb'}</span>
              <input
                type="range"
                min={0.5}
                max={3.0}
                step={0.25}
                value={settings.fixedStarOrbDeg ?? 1.5}
                onChange={(e) => updateSettings({ fixedStarOrbDeg: Number(e.target.value) })}
                className="w-20 accent-[var(--accent-amber)] cursor-pointer"
              />
              <span className="w-11 text-right font-semibold text-[var(--accent-amber)] mr-1">
                {formatDms(settings.fixedStarOrbDeg ?? 1.5, false, false)}
              </span>
            </label>

            <label className="flex items-center gap-1 text-[var(--text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={settings.showFixedStarsOnWheel ?? true}
                onChange={(e) => updateSettings({ showFixedStarsOnWheel: e.target.checked })}
                className="accent-[var(--accent-amber)]"
              />
              <span>{lang === 'zh' ? '星盘标星 ★' : 'Wheel ★'}</span>
            </label>

            {/* Tier filter */}
            <div className="flex rounded border obs-border overflow-hidden">
              {(
                [
                  { id: 'all', zh: `全部 (${snapshot.fixedStars.length})`, en: `All (${snapshot.fixedStars.length})` },
                  { id: 'royal', zh: '四皇星', en: 'Royal 4' },
                  { id: 'behenian', zh: '贝亨星', en: 'Behenian' },
                ] as const
              ).map((tf) => (
                <button
                  key={tf.id}
                  type="button"
                  onClick={() => setStarTier(tf.id)}
                  className={`px-2 py-0.5 cursor-pointer ${
                    starTier === tf.id
                      ? 'bg-[var(--accent-primary)] text-white font-medium'
                      : 'obs-panel text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  {tf[lang]}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Active Conjunction Cards */}
        {snapshot.fixedStarConjunctions.length === 0 ? (
          <div className="p-3 rounded-md obs-elevated/40 border obs-border text-xs text-[var(--text-muted)]">
            {lang === 'zh'
              ? `当前 ${formatDms(settings.fixedStarOrbDeg ?? 1.5, false, false)} 容许度内无行星或四轴合大恒星（可调大容许度或拖动时间观察）`
              : `No planets or angles conjoin a major fixed star within ${formatDms(settings.fixedStarOrbDeg ?? 1.5, false, false)}.`}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
            {snapshot.fixedStarConjunctions.map((c) => {
              const sSign = ZODIAC_SIGNS[c.star.signIndex];
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setInspectedItem({ kind: 'body', id: c.bodyId })}
                  className="text-left p-2.5 rounded-md obs-panel border border-amber-500/40 hover:border-amber-400 transition-colors cursor-pointer space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-semibold text-xs">
                      <BodyGlyph id={c.bodyId} size={14} color="var(--accent-primary)" />
                      <span>{BODY_LABELS[c.bodyId][lang]}</span>
                      <span className="text-amber-400">☌ ★</span>
                      <span className="text-amber-300">
                        {lang === 'zh' ? c.star.nameZh : c.star.nameEn}
                      </span>
                    </div>
                    <span className="font-mono-num text-[10.5px] px-1.5 py-0.2 rounded bg-amber-500/18 text-amber-400 font-semibold">
                      Δ {formatDms(c.orbLon, false, false)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-1 font-mono-num text-[10.5px] text-[var(--text-secondary)]">
                    <span className="flex items-center gap-1">
                      <SignGlyph signIndex={sSign.index} size={11} color={ELEMENT_COLOR_VAR[sSign.element]} />
                      <span>{formatDms(c.star.signDeg, false, false)}</span>
                      <span className="text-[var(--text-muted)]">
                        {c.star.bayer} · m={c.star.magnitude.toFixed(2)}
                      </span>
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)]">{c.star.nature}</span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono-num text-[var(--text-muted)]">
                    <span>
                      {lang === 'zh' ? '三维真角距' : '3D Sep'}: {c.trueSeparationDeg.toFixed(2)}°
                    </span>
                    {c.isDeclinationParallel && (
                      <span className="px-1 rounded bg-sky-500/15 text-sky-400">
                        ∥ {lang === 'zh' ? '兼赤纬平行' : 'Dec Parallel'}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Full Live Precessed Fixed Stars Table */}
        <div className="border obs-border rounded-md overflow-x-auto">
          <table className="w-full border-collapse text-xs whitespace-nowrap">
            <thead className="obs-elevated border-b obs-border-strong text-[11px] text-[var(--text-secondary)]">
              <tr>
                <th className="text-left px-2.5 py-1.5 font-medium">{lang === 'zh' ? '大恒星' : 'Fixed Star'}</th>
                <th className="text-left px-2 py-1.5 font-medium">{lang === 'zh' ? '拜耳 / 级别' : 'Bayer / Tier'}</th>
                <th className="text-left px-2 py-1.5 font-medium">{lang === 'zh' ? '实时黄道位置' : 'Active Lon'}</th>
                <th className="text-right px-2 py-1.5 font-medium">{lang === 'zh' ? '黄纬 β' : 'Lat β'}</th>
                <th className="text-right px-2 py-1.5 font-medium">RA / Dec</th>
                <th className="text-right px-2 py-1.5 font-medium">{lang === 'zh' ? '星等' : 'Mag'}</th>
                <th className="text-left px-2 py-1.5 font-medium">{lang === 'zh' ? '古典星性' : 'Nature'}</th>
                <th className="text-left px-2.5 py-1.5 font-medium">{lang === 'zh' ? '当前合相' : 'Conjoined'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {filteredStars.map((star) => {
                const sign = ZODIAC_SIGNS[star.signIndex];
                const hits = conjoinedStarMap.get(star.id);
                return (
                  <tr
                    key={star.id}
                    className={hits ? 'bg-amber-500/10 hover:bg-amber-500/15' : 'hover:bg-[var(--bg-hover)]/55'}
                  >
                    <td className="px-2.5 py-1.5 font-medium">
                      <span>{lang === 'zh' ? star.nameZh : star.nameEn}</span>
                      <span className="ml-1.5 text-[10.5px] text-[var(--text-muted)]">
                        {lang === 'zh' ? star.nameEn : star.nameZh}
                      </span>
                    </td>
                    <td className="px-2 py-1.5 font-mono-num text-[10.5px]">
                      <span className="text-[var(--text-secondary)]">{star.bayer}</span>
                      {star.tier === 'royal' && (
                        <span className="ml-1.5 px-1 rounded bg-amber-500/20 text-amber-400 text-[9.5px]">
                          {lang === 'zh' ? '皇星' : 'ROYAL'}
                        </span>
                      )}
                      {star.tier === 'behenian' && (
                        <span className="ml-1.5 px-1 rounded bg-violet-500/15 text-violet-300 text-[9.5px]">
                          {lang === 'zh' ? '贝亨' : 'BEH'}
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-1.5 font-mono-num">
                      <span className="inline-flex items-center gap-1">
                        <SignGlyph signIndex={sign.index} size={12} color={ELEMENT_COLOR_VAR[sign.element]} />
                        <span>{formatDms(star.signDeg, false, false)}</span>
                        <span style={{ color: ELEMENT_COLOR_VAR[sign.element] }}>
                          {lang === 'zh' ? sign.nameZh.slice(0, 2) : sign.abbr}
                        </span>
                      </span>
                    </td>
                    <td className="px-2 py-1.5 text-right font-mono-num text-[var(--text-secondary)]">
                      {star.lat >= 0 ? '+' : ''}
                      {star.lat.toFixed(1)}°
                    </td>
                    <td className="px-2 py-1.5 text-right font-mono-num text-[11px] text-[var(--text-secondary)]">
                      {formatHms(star.raHours).slice(0, 7)} / {star.decDeg >= 0 ? '+' : ''}
                      {star.decDeg.toFixed(1)}°
                    </td>
                    <td className="px-2 py-1.5 text-right font-mono-num text-[var(--text-muted)]">
                      {star.magnitude.toFixed(2)}
                    </td>
                    <td className="px-2 py-1.5 font-mono-num text-[10.5px] text-[var(--text-secondary)]">
                      {star.nature}
                    </td>
                    <td className="px-2.5 py-1.5 font-mono-num text-[10.5px]">
                      {hits ? (
                        <span className="text-amber-400 font-semibold">{hits.join(', ')}</span>
                      ) : (
                        <span className="text-[var(--text-muted)]">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
