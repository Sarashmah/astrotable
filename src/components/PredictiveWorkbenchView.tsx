import React, { useMemo, useState } from 'react';
import { Calendar, ChevronDown, ChevronRight, Clock, Compass, Eye, Sparkles, Sun } from 'lucide-react';
import { ChartSnapshot } from '../engine/types';
import {
  computeFirdaria,
  computeSecondaryProgression,
  computeSolarArcChart,
  computeSolarReturnChart,
  computeTransitReport,
  CrossAspectRecord,
  HouseOverlayEntry,
} from '../engine/predictive';
import {
  formatDms,
  formatLocalDateTime,
  MS_PER_DAY,
  pad2,
  utcToWallClock,
  wallClockToUtc,
} from '../engine/math';
import { ZODIAC_SIGNS } from '../engine/zodiac';
import { ASPECT_LABELS, BODY_LABELS } from '../i18n/translations';
import { ActiveChartMode, useAstroStore } from '../store/useAstroStore';
import { AspectGlyph, BodyGlyph, ELEMENT_COLOR_VAR, SignGlyph } from './Glyphs';

interface PredictiveWorkbenchViewProps {
  natalSnapshot: ChartSnapshot;
}

type PredSubTab = 'firdaria' | 'progressed' | 'solar_arc' | 'transits' | 'solar_return';

function aspectColor(nature: CrossAspectRecord['nature']): string {
  switch (nature) {
    case 'conjunction':
      return 'var(--accent-amber)';
    case 'harmonious':
      return 'var(--accent-green)';
    case 'hard':
      return 'var(--accent-red)';
    default:
      return 'var(--accent-violet)';
  }
}

function formatDateOnly(
  d: Date,
  tz: string,
  manualOffset?: number | null
): string {
  const wc = utcToWallClock(d, tz, manualOffset);
  return `${wc.year}-${pad2(wc.month)}-${pad2(wc.day)}`;
}

export const PredictiveWorkbenchView: React.FC<PredictiveWorkbenchViewProps> = ({
  natalSnapshot,
}) => {
  const {
    lang,
    activeChartMode,
    setActiveChartMode,
    predictiveTargetMs,
    setPredictiveTargetMs,
    firdariaNightNodes,
    setFirdariaNightNodes,
    predictiveOrbDeg,
    setPredictiveOrbDeg,
    solarReturnYear,
    setSolarReturnYear,
    setHoveredAspectId,
    setSelectedBody,
  } = useAstroStore();

  const [subTab, setSubTab] = useState<PredSubTab>('firdaria');
  const [expandedMajors, setExpandedMajors] = useState<Record<number, boolean>>({});

  const targetDate = useMemo(() => new Date(predictiveTargetMs), [predictiveTargetMs]);
  const targetWc = useMemo(
    () =>
      utcToWallClock(
        targetDate,
        natalSnapshot.location.timezone,
        natalSnapshot.location.manualUtcOffsetMinutes
      ),
    [targetDate, natalSnapshot.location]
  );

  const firdaria = useMemo(
    () => computeFirdaria(natalSnapshot, targetDate, firdariaNightNodes),
    [natalSnapshot, targetDate, firdariaNightNodes]
  );

  const progression = useMemo(
    () =>
      subTab === 'progressed'
        ? computeSecondaryProgression(natalSnapshot, targetDate, predictiveOrbDeg)
        : null,
    [subTab, natalSnapshot, targetDate, predictiveOrbDeg]
  );

  const solarArc = useMemo(
    () =>
      subTab === 'solar_arc'
        ? computeSolarArcChart(natalSnapshot, targetDate, predictiveOrbDeg)
        : null,
    [subTab, natalSnapshot, targetDate, predictiveOrbDeg]
  );

  const transit = useMemo(
    () =>
      subTab === 'transits'
        ? computeTransitReport(natalSnapshot, targetDate, predictiveOrbDeg)
        : null,
    [subTab, natalSnapshot, targetDate, predictiveOrbDeg]
  );

  const solarReturn = useMemo(
    () =>
      subTab === 'solar_return'
        ? computeSolarReturnChart(natalSnapshot, solarReturnYear, natalSnapshot.location, predictiveOrbDeg)
        : null,
    [subTab, natalSnapshot, solarReturnYear, predictiveOrbDeg]
  );

  const handleDateInputChange = (val: string) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(val.trim());
    if (!m) return;
    const d = wallClockToUtc(
      Number(m[1]),
      Number(m[2]),
      Number(m[3]),
      targetWc.hour,
      targetWc.minute,
      0,
      natalSnapshot.location.timezone,
      natalSnapshot.location.manualUtcOffsetMinutes
    );
    if (!Number.isNaN(d.getTime())) {
      setPredictiveTargetMs(d.getTime());
    }
  };

  const stepTargetDays = (days: number) => {
    setPredictiveTargetMs(predictiveTargetMs + days * MS_PER_DAY);
  };

  const renderWheelBtn = (mode: ActiveChartMode, labelZh: string, labelEn: string) => {
    const active = activeChartMode === mode;
    return (
      <button
        type="button"
        onClick={() => setActiveChartMode(active ? 'natal' : mode)}
        className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-medium cursor-pointer transition-colors ${
          active
            ? 'border-amber-500/65 bg-amber-500/20 text-amber-400'
            : 'border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/12 text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/22'
        }`}
      >
        <Eye className="w-3 h-3" />
        <span>{active ? (lang === 'zh' ? `已投射：${labelZh}` : `Showing: ${labelEn}`) : lang === 'zh' ? `星盘显示：${labelZh}` : `Show: ${labelEn}`}</span>
      </button>
    );
  };

  const renderCrossAndOverlaySplit = (
    outerLabelZh: string,
    outerLabelEn: string,
    overlays: HouseOverlayEntry[],
    crossAspects: CrossAspectRecord[]
  ) => (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
      {/* Cross-Aspects Table */}
      <div className="border obs-border rounded-md overflow-hidden obs-elevated/25">
        <div className="px-2.5 py-1.5 border-b obs-border bg-[var(--bg-elevated)]/55 flex items-center justify-between text-[11px] font-mono-num">
          <span className="font-semibold text-[var(--text-secondary)]">
            {lang === 'zh'
              ? `${outerLabelZh} ⇄ 本命交叉相位 (${crossAspects.length})`
              : `${outerLabelEn} ⇄ Natal Aspects (${crossAspects.length})`}
          </span>
          <span className="text-[10px] text-[var(--text-muted)]">≤ {predictiveOrbDeg.toFixed(1)}°</span>
        </div>
        <div className="max-h-[340px] overflow-y-auto divide-y divide-[var(--border-hairline)] text-xs">
          {crossAspects.length === 0 ? (
            <div className="p-3 text-[var(--text-muted)] text-[11px]">
              {lang === 'zh' ? '当前容许度内无成相位的推运交角，可适当调大容许度。' : 'No cross-aspects within current orb.'}
            </div>
          ) : (
            crossAspects.map((asp) => {
              const col = aspectColor(asp.nature);
              return (
                <div
                  key={asp.id}
                  onMouseEnter={() => setHoveredAspectId(asp.id)}
                  onMouseLeave={() => setHoveredAspectId(null)}
                  className="px-2.5 py-1.5 flex items-center justify-between gap-2 hover:bg-[var(--bg-hover)]/55 font-mono-num text-[11px]"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="inline-flex items-center gap-1 text-sky-400">
                      <BodyGlyph id={asp.outerBody} size={12} color="#38bdf8" />
                      <span>{BODY_LABELS[asp.outerBody][lang]}</span>
                    </span>
                    <span className="inline-flex items-center gap-0.5" style={{ color: col }}>
                      <AspectGlyph type={asp.type} size={11} color={col} />
                      <span className="text-[10px]">{ASPECT_LABELS[asp.type][lang].split(' ')[0]}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-[var(--text-primary)]">
                      <BodyGlyph id={asp.innerBody} size={12} />
                      <span>{BODY_LABELS[asp.innerBody][lang]}</span>
                    </span>
                  </div>
                  <span className="text-[10.5px] text-[var(--text-muted)] shrink-0">
                    Δ{formatDms(asp.orb, false, false)}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Positions & Natal House Overlays */}
      <div className="border obs-border rounded-md overflow-hidden obs-elevated/25">
        <div className="px-2.5 py-1.5 border-b obs-border bg-[var(--bg-elevated)]/55 text-[11px] font-mono-num font-semibold text-[var(--text-secondary)]">
          {lang === 'zh'
            ? `${outerLabelZh}星体位置 · 落入本命宫位`
            : `${outerLabelEn} Positions in Natal Houses`}
        </div>
        <div className="max-h-[340px] overflow-y-auto divide-y divide-[var(--border-hairline)] text-xs font-mono-num">
          {overlays.map((ov) => {
            const s = ZODIAC_SIGNS[ov.signIndex];
            return (
              <div
                key={ov.bodyId}
                className="px-2.5 py-1.5 flex items-center justify-between gap-2 hover:bg-[var(--bg-hover)]/45 text-[11px]"
              >
                <span className="inline-flex items-center gap-1.5 font-sans font-medium">
                  <BodyGlyph id={ov.bodyId} size={12} color="#38bdf8" />
                  <span>{BODY_LABELS[ov.bodyId][lang]}</span>
                </span>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1">
                    <SignGlyph signIndex={s.index} size={11} color={ELEMENT_COLOR_VAR[s.element]} />
                    <span>{formatDms(ov.signDeg, false, false)}</span>
                    <span style={{ color: ELEMENT_COLOR_VAR[s.element] }}>
                      {lang === 'zh' ? s.nameZh.slice(0, 2) : s.abbr}
                    </span>
                  </span>
                  <span className="px-1.5 py-0.2 rounded obs-elevated border obs-border text-[10px] text-amber-400">
                    {lang === 'zh' ? `本命 H${ov.targetHouse}` : `Nat H${ov.targetHouse}`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  const subTabs: Array<{ id: PredSubTab; zh: string; en: string; icon: React.ReactNode }> = [
    { id: 'firdaria', zh: '法达星限 · 小限', en: 'Firdaria & Profections', icon: <Sparkles className="w-3.5 h-3.5" /> },
    { id: 'progressed', zh: '次限盘', en: 'Secondary Prog.', icon: <Clock className="w-3.5 h-3.5" /> },
    { id: 'solar_arc', zh: '太阳弧', en: 'Solar Arc', icon: <Compass className="w-3.5 h-3.5" /> },
    { id: 'transits', zh: '流年行运', en: 'Transits', icon: <Calendar className="w-3.5 h-3.5" /> },
    { id: 'solar_return', zh: '太阳返照', en: 'Solar Return', icon: <Sun className="w-3.5 h-3.5" /> },
  ];

  const dateInputStr = `${String(targetWc.year).padStart(4, '0')}-${pad2(targetWc.month)}-${pad2(targetWc.day)}`;

  return (
    <div className="flex flex-col h-full overflow-auto">
      {/* Top Bar: Predictive Target Date & Sub-Tab Switcher */}
      <div className="px-3 py-2 border-b obs-border bg-[var(--bg-elevated)]/40 space-y-2 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5 font-mono-num">
            <span className="text-[11px] text-[var(--text-muted)]">
              {lang === 'zh' ? '推运目标日期:' : 'Target Date:'}
            </span>
            <input
              type="date"
              value={dateInputStr}
              onChange={(e) => handleDateInputChange(e.target.value)}
              className="obs-panel border obs-border rounded px-2 py-0.5 text-[11px] outline-none focus:border-[var(--accent-primary)]"
            />
            <button
              type="button"
              onClick={() => stepTargetDays(-365.2422)}
              className="px-1.5 py-0.5 rounded obs-elevated border obs-border hover:border-[var(--accent-primary)] text-[10.5px] cursor-pointer"
            >
              -1Y
            </button>
            <button
              type="button"
              onClick={() => stepTargetDays(-30)}
              className="px-1.5 py-0.5 rounded obs-elevated border obs-border hover:border-[var(--accent-primary)] text-[10.5px] cursor-pointer"
            >
              -1M
            </button>
            <button
              type="button"
              onClick={() => setPredictiveTargetMs(Date.now())}
              className="px-1.5 py-0.5 rounded border border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/12 text-[var(--accent-primary)] text-[10.5px] cursor-pointer"
            >
              {lang === 'zh' ? '今日' : 'Today'}
            </button>
            <button
              type="button"
              onClick={() => stepTargetDays(30)}
              className="px-1.5 py-0.5 rounded obs-elevated border obs-border hover:border-[var(--accent-primary)] text-[10.5px] cursor-pointer"
            >
              +1M
            </button>
            <button
              type="button"
              onClick={() => stepTargetDays(365.2422)}
              className="px-1.5 py-0.5 rounded obs-elevated border obs-border hover:border-[var(--accent-primary)] text-[10.5px] cursor-pointer"
            >
              +1Y
            </button>
            <span className="px-1.5 py-0.5 rounded obs-panel border obs-border text-[10.5px] text-amber-400">
              {lang === 'zh' ? `实岁 ${firdaria.ageYears.toFixed(2)}` : `Age ${firdaria.ageYears.toFixed(2)}y`}
            </span>
          </div>

          <div className="flex items-center gap-1.5 font-mono-num text-[10.5px]">
            <span className="text-[var(--text-muted)]">{lang === 'zh' ? '交角容许度:' : 'Orb:'}</span>
            {[1.0, 1.5, 2.0, 3.0].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setPredictiveOrbDeg(v)}
                className={`px-1.5 py-0.5 rounded border cursor-pointer ${
                  Math.abs(predictiveOrbDeg - v) < 0.05
                    ? 'border-[var(--accent-primary)]/55 bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                    : 'obs-border text-[var(--text-muted)]'
                }`}
              >
                {v}°
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {subTabs.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setSubTab(st.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-[11px] font-medium cursor-pointer transition-colors ${
                subTab === st.id
                  ? 'border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/18 text-[var(--accent-primary)]'
                  : 'obs-elevated/60 obs-border text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {st.icon}
              <span>{lang === 'zh' ? st.zh : st.en}</span>
            </button>
          ))}
        </div>
      </div>

      {/* SUB-TAB 1: FIRDARIA & ANNUAL PROFECTIONS */}
      {subTab === 'firdaria' && (
        <div className="p-3 space-y-3 text-xs">
          {/* Active Firdaria & Profection Summary Strip */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {/* Active Major Period */}
            <div className="obs-elevated/45 border border-amber-500/45 rounded-md p-2.5 space-y-1">
              <div className="font-mono-num text-[10px] uppercase tracking-wider text-amber-400">
                {lang === 'zh' ? '当前法达大限 (Major)' : 'Active Firdaria Major'}
              </div>
              {firdaria.activeMajor ? (
                <>
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <BodyGlyph id={firdaria.activeMajor.ruler} size={17} color="var(--accent-amber)" />
                    <span>{BODY_LABELS[firdaria.activeMajor.ruler][lang]}</span>
                    <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                      ({firdaria.activeMajor.durationYears}y)
                    </span>
                  </div>
                  <div className="font-mono-num text-[10.5px] text-[var(--text-secondary)]">
                    {formatDateOnly(firdaria.activeMajor.startUtc, natalSnapshot.location.timezone, natalSnapshot.location.manualUtcOffsetMinutes)}{' '}
                    →{' '}
                    {formatDateOnly(firdaria.activeMajor.endUtc, natalSnapshot.location.timezone, natalSnapshot.location.manualUtcOffsetMinutes)}
                  </div>
                </>
              ) : (
                <div className="text-[var(--text-muted)] text-[11px]">
                  {lang === 'zh' ? '目标日期早于本命时刻' : 'Target precedes natal time'}
                </div>
              )}
            </div>

            {/* Active Sub Period */}
            <div className="obs-elevated/45 border border-sky-500/45 rounded-md p-2.5 space-y-1">
              <div className="font-mono-num text-[10px] uppercase tracking-wider text-sky-400">
                {lang === 'zh' ? '当前法达小限 (Sub)' : 'Active Firdaria Sub'}
              </div>
              {firdaria.activeSub ? (
                <>
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <BodyGlyph id={firdaria.activeSub.subRuler} size={17} color="#38bdf8" />
                    <span>{BODY_LABELS[firdaria.activeSub.subRuler][lang]}</span>
                    <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                      (#{firdaria.activeSub.index}/7)
                    </span>
                  </div>
                  <div className="font-mono-num text-[10.5px] text-[var(--text-secondary)]">
                    {formatDateOnly(firdaria.activeSub.startUtc, natalSnapshot.location.timezone, natalSnapshot.location.manualUtcOffsetMinutes)}{' '}
                    →{' '}
                    {formatDateOnly(firdaria.activeSub.endUtc, natalSnapshot.location.timezone, natalSnapshot.location.manualUtcOffsetMinutes)}
                  </div>
                </>
              ) : (
                <div className="text-[var(--text-muted)] text-[11px]">
                  {lang === 'zh' ? '南北交点大限无子限划分' : 'Lunar Nodes have no sub-periods'}
                </div>
              )}
            </div>

            {/* Hellenistic Annual & Monthly Profection */}
            <div className="obs-elevated/45 border border-emerald-500/40 rounded-md p-2.5 space-y-1">
              <div className="font-mono-num text-[10px] uppercase tracking-wider text-emerald-400">
                {lang === 'zh' ? '希腊小限法 (年主星 / 月主星)' : 'Annual & Monthly Profection'}
              </div>
              <div className="flex items-center gap-2 text-sm font-semibold">
                <BodyGlyph id={firdaria.profection.lordOfYear} size={16} color="var(--accent-green)" />
                <span>
                  {lang === 'zh'
                    ? `年主 ${BODY_LABELS[firdaria.profection.lordOfYear].zh}`
                    : `Year: ${BODY_LABELS[firdaria.profection.lordOfYear].en}`}
                </span>
                <span className="font-mono-num text-[11px] px-1.5 rounded obs-panel border obs-border text-emerald-400">
                  H{firdaria.profection.house} · {ZODIAC_SIGNS[firdaria.profection.signIndex][lang === 'zh' ? 'nameZh' : 'abbr'].slice(0, 3)}
                </span>
              </div>
              <div className="font-mono-num text-[10.5px] text-[var(--text-secondary)] flex items-center gap-1.5">
                <span>
                  {lang === 'zh'
                    ? `月主星(第${firdaria.profection.monthIndex + 1}月):`
                    : `Month #${firdaria.profection.monthIndex + 1}:`}
                </span>
                <BodyGlyph id={firdaria.profection.lordOfMonth} size={11} />
                <span>{BODY_LABELS[firdaria.profection.lordOfMonth][lang]}</span>
              </div>
            </div>
          </div>

          {/* Firdaria Controls & Rule Note */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] px-1">
            <div className="font-mono-num text-[var(--text-secondary)]">
              {lang === 'zh'
                ? `本命区间：${firdaria.isDayChart ? '昼生盘（太阳起限 · 75年周期）' : '夜生盘（月亮起限 · 75年周期）'}`
                : `Sect: ${firdaria.isDayChart ? 'Day Chart (Sun start · 75y cycle)' : 'Night Chart (Moon start · 75y cycle)'}`}
            </div>
            {!firdaria.isDayChart && (
              <div className="inline-flex items-center gap-1 font-mono-num text-[10.5px]">
                <span className="text-[var(--text-muted)]">
                  {lang === 'zh' ? '夜盘交点序:' : 'Night Nodes:'}
                </span>
                <button
                  type="button"
                  onClick={() => setFirdariaNightNodes('end')}
                  className={`px-1.5 py-0.5 rounded border cursor-pointer ${
                    firdariaNightNodes === 'end'
                      ? 'border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                      : 'obs-border text-[var(--text-muted)]'
                  }`}
                >
                  {lang === 'zh' ? '置末 (Bonatti)' : 'End (Bonatti)'}
                </button>
                <button
                  type="button"
                  onClick={() => setFirdariaNightNodes('middle')}
                  className={`px-1.5 py-0.5 rounded border cursor-pointer ${
                    firdariaNightNodes === 'middle'
                      ? 'border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                      : 'obs-border text-[var(--text-muted)]'
                  }`}
                >
                  {lang === 'zh' ? '居中 (Abu Ma‘shar)' : 'Middle (Abu Ma‘shar)'}
                </button>
              </div>
            )}
          </div>

          {/* 75-Year Firdaria Timeline Table */}
          <div className="border obs-border rounded-md overflow-hidden">
            <div className="divide-y divide-[var(--border-hairline)]">
              {firdaria.periods.map((mp, idx) => {
                const isOpen = expandedMajors[idx] ?? mp.isCurrent;
                const natalBody = natalSnapshot.bodies.find((b) => b.id === mp.ruler);
                const natalDig = natalSnapshot.dignities.planets.find((p) => p.planet === mp.ruler);
                const sign = natalBody ? ZODIAC_SIGNS[natalBody.ecliptic.signIndex] : null;

                return (
                  <div key={`${mp.ruler}-${mp.startAge}`}>
                    <div
                      onClick={() =>
                        mp.subPeriods.length > 0 &&
                        setExpandedMajors((prev) => ({ ...prev, [idx]: !isOpen }))
                      }
                      className={`px-3 py-2 flex flex-wrap items-center justify-between gap-2 transition-colors ${
                        mp.subPeriods.length > 0 ? 'cursor-pointer' : ''
                      } ${
                        mp.isCurrent
                          ? 'bg-amber-500/12 border-l-2 border-l-amber-400'
                          : 'hover:bg-[var(--bg-hover)]/45'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {mp.subPeriods.length > 0 ? (
                          isOpen ? (
                            <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                          )
                        ) : (
                          <span className="w-3.5 inline-block" />
                        )}
                        <BodyGlyph
                          id={mp.ruler}
                          size={15}
                          color={mp.isCurrent ? 'var(--accent-amber)' : 'var(--text-primary)'}
                        />
                        <span className="font-semibold">
                          {BODY_LABELS[mp.ruler][lang]}
                          {lang === 'zh' ? '大限' : ' Major'}
                        </span>
                        <span className="font-mono-num text-[10.5px] px-1.5 py-0.2 rounded obs-elevated border obs-border text-[var(--text-secondary)]">
                          {mp.startAge}–{mp.endAge} {lang === 'zh' ? '岁' : 'y'} ({mp.durationYears}y)
                        </span>
                        {mp.isCurrent && (
                          <span className="font-mono-num text-[9.5px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-400 border border-amber-500/45 font-semibold">
                            {lang === 'zh' ? '当前大限' : 'ACTIVE'}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3 font-mono-num text-[11px]">
                        {natalBody && sign && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedBody(mp.ruler);
                            }}
                            className="inline-flex items-center gap-1 text-[10.5px] hover:underline cursor-pointer"
                            title={lang === 'zh' ? '点击高亮本命位置' : 'Click to inspect in natal chart'}
                          >
                            <SignGlyph signIndex={sign.index} size={11} color={ELEMENT_COLOR_VAR[sign.element]} />
                            <span style={{ color: ELEMENT_COLOR_VAR[sign.element] }}>
                              {lang === 'zh' ? sign.nameZh.slice(0, 2) : sign.abbr}
                            </span>
                            <span className="text-[var(--text-muted)]">H{natalBody.house}</span>
                            {natalDig && (
                              <span
                                className={
                                  natalDig.essentialScore > 0
                                    ? 'text-emerald-400'
                                    : natalDig.essentialScore < 0
                                      ? 'text-red-400'
                                      : 'text-[var(--text-muted)]'
                                }
                              >
                                ({natalDig.essentialScore > 0 ? `+${natalDig.essentialScore}` : natalDig.essentialScore})
                              </span>
                            )}
                          </button>
                        )}
                        <span className="text-[var(--text-secondary)]">
                          {formatDateOnly(mp.startUtc, natalSnapshot.location.timezone, natalSnapshot.location.manualUtcOffsetMinutes)}{' '}
                          ~{' '}
                          {formatDateOnly(mp.endUtc, natalSnapshot.location.timezone, natalSnapshot.location.manualUtcOffsetMinutes)}
                        </span>
                      </div>
                    </div>

                    {/* 7 Equal Chaldean Sub-Periods */}
                    {isOpen && mp.subPeriods.length > 0 && (
                      <div className="bg-[var(--bg-canvas)]/45 border-t obs-border px-6 py-1.5 divide-y divide-[var(--border-hairline)]/60">
                        {mp.subPeriods.map((sp) => (
                          <div
                            key={`${mp.ruler}-${sp.index}`}
                            className={`py-1 flex flex-wrap items-center justify-between gap-2 font-mono-num text-[11px] ${
                              sp.isCurrent ? 'text-sky-400 font-semibold' : 'text-[var(--text-secondary)]'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] text-[var(--text-muted)] w-4">
                                {sp.index}.
                              </span>
                              <BodyGlyph id={mp.ruler} size={11} />
                              <span>/</span>
                              <BodyGlyph
                                id={sp.subRuler}
                                size={12}
                                color={sp.isCurrent ? '#38bdf8' : 'var(--text-primary)'}
                              />
                              <span className="font-sans">
                                {BODY_LABELS[mp.ruler][lang]} – {BODY_LABELS[sp.subRuler][lang]}
                                {lang === 'zh' ? '小限' : ' Sub'}
                              </span>
                              {sp.isCurrent && (
                                <span className="text-[9.5px] px-1 rounded bg-sky-500/20 border border-sky-500/45 text-sky-400">
                                  {lang === 'zh' ? '当前小限' : 'NOW'}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-3 text-[10.5px]">
                              <span className="text-[var(--text-muted)]">
                                {sp.startAge.toFixed(1)}–{sp.endAge.toFixed(1)}y
                              </span>
                              <span>
                                {formatDateOnly(sp.startUtc, natalSnapshot.location.timezone, natalSnapshot.location.manualUtcOffsetMinutes)}{' '}
                                →{' '}
                                {formatDateOnly(sp.endUtc, natalSnapshot.location.timezone, natalSnapshot.location.manualUtcOffsetMinutes)}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: SECONDARY PROGRESSIONS */}
      {subTab === 'progressed' && progression && (
        <div className="p-3 space-y-3">
          <div className="obs-elevated/40 border obs-border rounded-md p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="space-y-0.5 font-mono-num">
              <div className="font-semibold text-[var(--text-primary)]">
                {lang === 'zh' ? '次限推进星历时刻（一日抵一年 · Naibod 宫位）' : 'Secondary Progressed Ephemeris (Day-for-a-Year · Naibod Angles)'}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                {lang === 'zh' ? '推算星历时刻：' : 'Progressed Time: '}
                <strong>
                  {formatLocalDateTime(
                    progression.progressedUtc,
                    natalSnapshot.location.timezone,
                    natalSnapshot.location.manualUtcOffsetMinutes
                  )}
                </strong>{' '}
                · {lang === 'zh' ? '次限月相角：' : 'Prog. Moon Phase: '}
                <strong className="text-sky-400">{progression.progressedMoonPhaseDeg.toFixed(1)}°</strong> ·{' '}
                ASC {formatDms(progression.progressedChart.houses.asc % 30, false, false)}{' '}
                {ZODIAC_SIGNS[Math.floor(progression.progressedChart.houses.asc / 30) % 12].abbr} · MC{' '}
                {formatDms(progression.progressedChart.houses.mc % 30, false, false)}{' '}
                {ZODIAC_SIGNS[Math.floor(progression.progressedChart.houses.mc / 30) % 12].abbr}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {renderWheelBtn('progressed_biwheel', '次限双盘', 'Prog. Bi-Wheel')}
              {renderWheelBtn('progressed_single', '次限单盘', 'Prog. Single')}
            </div>
          </div>

          {renderCrossAndOverlaySplit(
            '次限',
            'Progressed',
            progression.progressedInNatalHouses,
            progression.crossAspects
          )}
        </div>
      )}

      {/* SUB-TAB 3: SOLAR ARC DIRECTIONS */}
      {subTab === 'solar_arc' && solarArc && (
        <div className="p-3 space-y-3">
          <div className="obs-elevated/40 border obs-border rounded-md p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="space-y-0.5 font-mono-num">
              <div className="font-semibold text-[var(--text-primary)]">
                {lang === 'zh' ? '太阳弧推运（Solar Arc Directions）' : 'Solar Arc Directions'}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                {lang === 'zh' ? '太阳弧推进角度：' : 'Solar Arc Offset: '}
                <strong className="text-amber-400">
                  {solarArc.solarArcDeg >= 0 ? '+' : ''}
                  {formatDms(solarArc.solarArcDeg, false, false)}
                </strong>{' '}
                · SA ASC {formatDms(solarArc.solarArcChart.houses.asc % 30, false, false)}{' '}
                {ZODIAC_SIGNS[Math.floor(solarArc.solarArcChart.houses.asc / 30) % 12].abbr} · SA MC{' '}
                {formatDms(solarArc.solarArcChart.houses.mc % 30, false, false)}{' '}
                {ZODIAC_SIGNS[Math.floor(solarArc.solarArcChart.houses.mc / 30) % 12].abbr}
              </div>
            </div>
            {renderWheelBtn('solar_arc_biwheel', '太阳弧双盘', 'Solar Arc Bi-Wheel')}
          </div>

          {renderCrossAndOverlaySplit(
            '太阳弧',
            'Solar Arc',
            solarArc.arcInNatalHouses,
            solarArc.crossAspects
          )}
        </div>
      )}

      {/* SUB-TAB 4: TRANSITS */}
      {subTab === 'transits' && transit && (
        <div className="p-3 space-y-3">
          <div className="obs-elevated/40 border obs-border rounded-md p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="space-y-0.5 font-mono-num">
              <div className="font-semibold text-[var(--text-primary)]">
                {lang === 'zh' ? '流年行运盘（Transits vs Natal）' : 'Transits vs Natal'}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                {lang === 'zh' ? '行运时刻：' : 'Transit Time: '}
                <strong>
                  {formatLocalDateTime(
                    transit.targetUtc,
                    natalSnapshot.location.timezone,
                    natalSnapshot.location.manualUtcOffsetMinutes
                  )}
                </strong>
              </div>
            </div>
            {renderWheelBtn('transit_biwheel', '行运双盘', 'Transit Bi-Wheel')}
          </div>

          {renderCrossAndOverlaySplit(
            '行运',
            'Transit',
            transit.transitInNatalHouses,
            transit.crossAspects
          )}
        </div>
      )}

      {/* SUB-TAB 5: SOLAR RETURN */}
      {subTab === 'solar_return' && solarReturn && (
        <div className="p-3 space-y-3">
          <div className="obs-elevated/40 border obs-border rounded-md p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="space-y-1 font-mono-num">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[var(--text-primary)]">
                  {lang === 'zh' ? '太阳返照盘（Solar Return）' : 'Solar Return Chart'}
                </span>
                <button
                  type="button"
                  onClick={() => setSolarReturnYear(solarReturnYear - 1)}
                  className="px-1.5 py-0.5 rounded obs-panel border obs-border hover:border-[var(--accent-primary)] cursor-pointer text-[10.5px]"
                >
                  −1Y
                </button>
                <span className="px-2 py-0.5 rounded obs-panel border border-amber-500/45 text-amber-400 font-bold">
                  {solarReturnYear}
                </span>
                <button
                  type="button"
                  onClick={() => setSolarReturnYear(solarReturnYear + 1)}
                  className="px-1.5 py-0.5 rounded obs-panel border obs-border hover:border-[var(--accent-primary)] cursor-pointer text-[10.5px]"
                >
                  +1Y
                </button>
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                {lang === 'zh' ? '太阳精确回归时刻：' : 'Exact Return: '}
                <strong className="text-amber-400">
                  {formatLocalDateTime(
                    solarReturn.returnUtc,
                    natalSnapshot.location.timezone,
                    natalSnapshot.location.manualUtcOffsetMinutes
                  )}
                </strong>{' '}
                · {lang === 'zh' ? `返照上升落入本命第 ${solarReturn.srAscInNatalHouse} 宫` : `SR ASC in Natal H${solarReturn.srAscInNatalHouse}`}
              </div>
            </div>
            {renderWheelBtn('solar_return', `${solarReturnYear} 太阳返照盘`, `${solarReturnYear} Solar Return`)}
          </div>

          {renderCrossAndOverlaySplit(
            '返照',
            'Solar Return',
            solarReturn.srInNatalHouses,
            solarReturn.crossAspects
          )}
        </div>
      )}
    </div>
  );
};
