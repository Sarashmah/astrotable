import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Eye, HeartHandshake, MapPin, Search, Sparkles, Users } from 'lucide-react';
import { ChartSnapshot, GeoLocation } from '../engine/types';
import { computeChartSnapshot } from '../engine/computeChart';
import {
  computeCompositeChart,
  computeDavisonChart,
  computeMarksCharts,
  computeSynastryReport,
} from '../engine/synastry';
import { CrossAspectRecord } from '../engine/predictive';
import {
  formatDms,
  formatLocalDateTime,
  pad2,
  utcToWallClock,
  wallClockToUtc,
} from '../engine/math';
import { ZODIAC_SIGNS } from '../engine/zodiac';
import { searchCities } from '../data/cities';
import { ASPECT_LABELS, BODY_LABELS } from '../i18n/translations';
import { ActiveChartMode, useAstroStore } from '../store/useAstroStore';
import { AspectGlyph, BodyGlyph, ELEMENT_COLOR_VAR, SignGlyph } from './Glyphs';

interface SynastryMarksViewProps {
  chartA: ChartSnapshot;
}

type RelSubTab = 'synastry' | 'composite' | 'davison' | 'marks_ab' | 'marks_ba';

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

export const SynastryMarksView: React.FC<SynastryMarksViewProps> = ({ chartA }) => {
  const {
    lang,
    profiles,
    activeChartMode,
    setActiveChartMode,
    partnerName,
    setPartnerName,
    partnerUtcMs,
    setPartnerUtcMs,
    partnerLocation,
    setPartnerLocation,
    synastryOrbDeg,
    setSynastryOrbDeg,
    swapPartnerWithNatal,
    setHoveredAspectId,
  } = useAstroStore();

  const [subTab, setSubTab] = useState<RelSubTab>('synastry');
  const [cityQuery, setCityQuery] = useState('');
  const [cityResultsOpen, setCityResultsOpen] = useState(false);

  const cityMatches = useMemo(() => (cityQuery.trim() ? searchCities(cityQuery).slice(0, 6) : []), [cityQuery]);

  const partnerDate = useMemo(() => new Date(partnerUtcMs), [partnerUtcMs]);
  const partnerWc = useMemo(
    () =>
      utcToWallClock(
        partnerDate,
        partnerLocation.timezone,
        partnerLocation.manualUtcOffsetMinutes
      ),
    [partnerDate, partnerLocation]
  );

  const chartB = useMemo(
    () => computeChartSnapshot(partnerDate, partnerLocation, chartA.settings),
    [partnerDate, partnerLocation, chartA.settings]
  );

  const synastry = useMemo(
    () => (subTab === 'synastry' ? computeSynastryReport(chartA, chartB, synastryOrbDeg) : null),
    [subTab, chartA, chartB, synastryOrbDeg]
  );

  const compositeChart = useMemo(
    () => (subTab === 'composite' ? computeCompositeChart(chartA, chartB) : null),
    [subTab, chartA, chartB]
  );

  const davison = useMemo(
    () => (subTab === 'davison' ? computeDavisonChart(chartA, chartB) : null),
    [subTab, chartA, chartB]
  );

  const marks = useMemo(
    () => (subTab === 'marks_ab' || subTab === 'marks_ba' ? computeMarksCharts(chartA, chartB) : null),
    [subTab, chartA, chartB]
  );

  const handlePartnerDateChange = (dateStr: string) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
    if (!m) return;
    const d = wallClockToUtc(
      Number(m[1]),
      Number(m[2]),
      Number(m[3]),
      partnerWc.hour,
      partnerWc.minute,
      0,
      partnerLocation.timezone,
      partnerLocation.manualUtcOffsetMinutes
    );
    if (!Number.isNaN(d.getTime())) setPartnerUtcMs(d.getTime());
  };

  const handlePartnerTimeChange = (timeStr: string) => {
    const m = /^(\d{2}):(\d{2})$/.exec(timeStr.trim());
    if (!m) return;
    const d = wallClockToUtc(
      partnerWc.year,
      partnerWc.month,
      partnerWc.day,
      Number(m[1]),
      Number(m[2]),
      0,
      partnerLocation.timezone,
      partnerLocation.manualUtcOffsetMinutes
    );
    if (!Number.isNaN(d.getTime())) setPartnerUtcMs(d.getTime());
  };

  const loadPartnerFromProfile = (profileId: string) => {
    const p = profiles.find((x) => x.id === profileId);
    if (!p) return;
    const ms = Date.parse(p.utcIso);
    if (Number.isNaN(ms)) return;
    setPartnerName(p.name);
    setPartnerUtcMs(ms);
    setPartnerLocation({ ...p.location });
  };

  const renderWheelBtn = (mode: ActiveChartMode, labelZh: string, labelEn: string) => {
    const active = activeChartMode === mode;
    return (
      <button
        type="button"
        onClick={() => setActiveChartMode(active ? 'natal' : mode)}
        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[11px] font-medium cursor-pointer transition-colors ${
          active
            ? 'border-amber-500/65 bg-amber-500/20 text-amber-400'
            : 'border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/12 text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/22'
        }`}
      >
        <Eye className="w-3 h-3" />
        <span>
          {active
            ? lang === 'zh'
              ? `星盘显示中：${labelZh}`
              : `On Wheel: ${labelEn}`
            : lang === 'zh'
              ? `投射到主星盘：${labelZh}`
              : `Show on Wheel: ${labelEn}`}
        </span>
      </button>
    );
  };

  const renderSingleDerivedChartSummary = (
    snap: ChartSnapshot,
    titleZh: string,
    titleEn: string,
    descZh: string,
    descEn: string,
    mode: ActiveChartMode,
    metaTime?: Date,
    metaLoc?: GeoLocation
  ) => {
    const keyBodies = snap.bodies.filter((b) =>
      ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto', 'TrueNode', 'MeanNode'].includes(b.id)
    );
    const majorAspects = snap.aspects.filter((a) => a.dimension === 'longitude').slice(0, 30);

    return (
      <div className="p-3 space-y-3">
        <div className="obs-elevated/40 border obs-border rounded-md p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="space-y-0.5">
            <div className="font-semibold text-[var(--text-primary)]">
              {lang === 'zh' ? titleZh : titleEn}
            </div>
            <div className="text-[11px] text-[var(--text-secondary)]">
              {lang === 'zh' ? descZh : descEn}
            </div>
            <div className="font-mono-num text-[10.5px] text-[var(--text-muted)]">
              {metaTime && (
                <>
                  {lang === 'zh' ? '中点时间: ' : 'Time: '}
                  <strong className="text-[var(--text-primary)]">
                    {formatLocalDateTime(metaTime, chartA.location.timezone, chartA.location.manualUtcOffsetMinutes)}
                  </strong>
                  {' · '}
                </>
              )}
              {metaLoc && (
                <>
                  {Math.abs(metaLoc.latitude).toFixed(2)}°{metaLoc.latitude >= 0 ? 'N' : 'S'}{' '}
                  {Math.abs(metaLoc.longitude).toFixed(2)}°{metaLoc.longitude >= 0 ? 'E' : 'W'}
                  {' · '}
                </>
              )}
              ASC <strong className="text-amber-400">{formatDms(snap.houses.asc % 30, false, false)} {ZODIAC_SIGNS[Math.floor(snap.houses.asc / 30) % 12][lang === 'zh' ? 'nameZh' : 'abbr'].slice(0, 3)}</strong>
              {' · '}
              MC <strong className="text-sky-400">{formatDms(snap.houses.mc % 30, false, false)} {ZODIAC_SIGNS[Math.floor(snap.houses.mc / 30) % 12][lang === 'zh' ? 'nameZh' : 'abbr'].slice(0, 3)}</strong>
            </div>
          </div>
          {renderWheelBtn(mode, titleZh.split('（')[0], titleEn.split(' (')[0])}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
          {/* Planets & Houses */}
          <div className="border obs-border rounded-md overflow-hidden obs-elevated/25">
            <div className="px-2.5 py-1.5 border-b obs-border bg-[var(--bg-elevated)]/55 text-[11px] font-mono-num font-semibold text-[var(--text-secondary)]">
              {lang === 'zh' ? '行星星座与落宫' : 'Planets & Houses'}
            </div>
            <div className="max-h-[340px] overflow-y-auto divide-y divide-[var(--border-hairline)] font-mono-num text-[11px]">
              {keyBodies.map((b) => {
                const s = ZODIAC_SIGNS[b.ecliptic.signIndex];
                const dig = snap.dignities.planets.find((p) => p.planet === b.id);
                return (
                  <div
                    key={b.id}
                    className="px-2.5 py-1.5 flex items-center justify-between gap-2 hover:bg-[var(--bg-hover)]/45"
                  >
                    <span className="inline-flex items-center gap-1.5 font-sans font-medium">
                      <BodyGlyph
                        id={b.id}
                        size={12}
                        color={b.id === 'Sun' ? 'var(--accent-amber)' : 'var(--text-primary)'}
                      />
                      <span>{BODY_LABELS[b.id][lang]}</span>
                      {b.retrograde && <span className="text-[9.5px] text-red-400">R</span>}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1">
                        <SignGlyph signIndex={s.index} size={11} color={ELEMENT_COLOR_VAR[s.element]} />
                        <span>{formatDms(b.ecliptic.signDeg, false, false)}</span>
                        <span style={{ color: ELEMENT_COLOR_VAR[s.element] }}>
                          {lang === 'zh' ? s.nameZh.slice(0, 2) : s.abbr}
                        </span>
                      </span>
                      <span className="px-1.5 py-0.2 rounded obs-elevated border obs-border text-[10px] text-amber-400">
                        H{b.house}
                      </span>
                      {dig && (
                        <span
                          className={`text-[10px] w-6 text-right ${
                            dig.essentialScore > 0
                              ? 'text-emerald-400'
                              : dig.essentialScore < 0
                                ? 'text-red-400'
                                : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {dig.essentialScore > 0 ? `+${dig.essentialScore}` : dig.essentialScore}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Internal Aspects */}
          <div className="border obs-border rounded-md overflow-hidden obs-elevated/25">
            <div className="px-2.5 py-1.5 border-b obs-border bg-[var(--bg-elevated)]/55 text-[11px] font-mono-num font-semibold text-[var(--text-secondary)]">
              {lang === 'zh' ? `盘内相位 (${snap.aspects.length})` : `Chart Aspects (${snap.aspects.length})`}
            </div>
            <div className="max-h-[340px] overflow-y-auto divide-y divide-[var(--border-hairline)] font-mono-num text-[11px]">
              {majorAspects.map((asp) => {
                const col = aspectColor(asp.nature);
                return (
                  <div
                    key={asp.id}
                    className="px-2.5 py-1.5 flex items-center justify-between gap-2 hover:bg-[var(--bg-hover)]/45"
                  >
                    <div className="flex items-center gap-1.5">
                      <BodyGlyph id={asp.bodyA} size={12} />
                      <span>{BODY_LABELS[asp.bodyA][lang]}</span>
                      <span className="inline-flex items-center gap-0.5" style={{ color: col }}>
                        <AspectGlyph type={asp.type} size={11} color={col} />
                        <span className="text-[10px]">{ASPECT_LABELS[asp.type][lang].split(' ')[0]}</span>
                      </span>
                      <BodyGlyph id={asp.bodyB} size={12} />
                      <span>{BODY_LABELS[asp.bodyB][lang]}</span>
                    </div>
                    <span className="text-[10.5px] text-[var(--text-muted)]">
                      Δ{formatDms(asp.orb, false, false)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const partnerDateStr = `${String(partnerWc.year).padStart(4, '0')}-${pad2(partnerWc.month)}-${pad2(partnerWc.day)}`;
  const partnerTimeStr = `${pad2(partnerWc.hour)}:${pad2(partnerWc.minute)}`;

  const subTabs: Array<{ id: RelSubTab; zh: string; en: string }> = [
    { id: 'synastry', zh: '比较盘 (双盘)', en: 'Synastry' },
    { id: 'composite', zh: '组合中点盘', en: 'Composite' },
    { id: 'davison', zh: '时空中点盘', en: 'Davison' },
    { id: 'marks_ab', zh: '马克思盘 A→B', en: 'Marks A→B' },
    { id: 'marks_ba', zh: '马克思盘 B→A', en: 'Marks B→A' },
  ];

  return (
    <div className="flex flex-col h-full overflow-auto">
      {/* Partner B Spatiotemporal Input Bar */}
      <div className="px-3 py-2 border-b obs-border bg-[var(--bg-elevated)]/40 space-y-2 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5 font-mono-num">
            <span className="inline-flex items-center gap-1 text-sky-400 font-semibold text-[11px]">
              <Users className="w-3.5 h-3.5" />
              <span>{lang === 'zh' ? '对象 B:' : 'Person B:'}</span>
            </span>
            <input
              type="text"
              value={partnerName}
              onChange={(e) => setPartnerName(e.target.value)}
              className="w-20 obs-panel border obs-border rounded px-1.5 py-0.5 text-[11px] font-sans outline-none focus:border-[var(--accent-primary)]"
              placeholder={lang === 'zh' ? '称呼' : 'Name'}
            />
            <input
              type="date"
              value={partnerDateStr}
              onChange={(e) => handlePartnerDateChange(e.target.value)}
              className="obs-panel border obs-border rounded px-1.5 py-0.5 text-[11px] outline-none focus:border-[var(--accent-primary)]"
            />
            <input
              type="time"
              value={partnerTimeStr}
              onChange={(e) => handlePartnerTimeChange(e.target.value)}
              className="obs-panel border obs-border rounded px-1.5 py-0.5 text-[11px] outline-none focus:border-[var(--accent-primary)]"
            />

            {/* Quick City Search for Partner B */}
            <div className="relative">
              <div className="flex items-center gap-1 obs-panel border obs-border rounded px-1.5 py-0.5">
                <MapPin className="w-3 h-3 text-sky-400" />
                <input
                  type="text"
                  value={cityResultsOpen ? cityQuery : lang === 'zh' ? partnerLocation.name : partnerLocation.nameEn || partnerLocation.name}
                  onFocus={() => {
                    setCityQuery('');
                    setCityResultsOpen(true);
                  }}
                  onBlur={() => setTimeout(() => setCityResultsOpen(false), 180)}
                  onChange={(e) => setCityQuery(e.target.value)}
                  placeholder={lang === 'zh' ? '搜城市...' : 'City...'}
                  className="w-20 bg-transparent text-[11px] font-sans outline-none"
                />
                <Search className="w-2.5 h-2.5 text-[var(--text-muted)]" />
              </div>
              {cityResultsOpen && cityMatches.length > 0 && (
                <div className="absolute left-0 top-full mt-1 z-30 w-44 obs-panel border obs-border-strong rounded shadow-xl divide-y divide-[var(--border-hairline)]">
                  {cityMatches.map((c) => (
                    <button
                      key={`${c.name}-${c.latitude}`}
                      type="button"
                      onMouseDown={() => {
                        setPartnerLocation(c);
                        setCityResultsOpen(false);
                      }}
                      className="w-full text-left px-2 py-1 text-[11px] hover:bg-[var(--bg-hover)] flex items-center justify-between cursor-pointer"
                    >
                      <span>{lang === 'zh' ? c.name : c.nameEn || c.name}</span>
                      <span className="text-[9.5px] text-[var(--text-muted)]">{c.country}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {profiles.length > 0 && (
              <select
                value=""
                onChange={(e) => e.target.value && loadPartnerFromProfile(e.target.value)}
                className="obs-panel border obs-border rounded px-1.5 py-0.5 text-[10.5px] font-sans outline-none cursor-pointer text-[var(--text-secondary)]"
              >
                <option value="">{lang === 'zh' ? '从档案库载入 B...' : 'Load B from Profiles...'}</option>
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex items-center gap-1.5 font-mono-num text-[10.5px]">
            <button
              type="button"
              onClick={swapPartnerWithNatal}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded obs-elevated border obs-border hover:border-[var(--accent-primary)] cursor-pointer text-[var(--text-secondary)]"
              title={lang === 'zh' ? '互换本命 A 与对象 B 的时间与地点' : 'Swap Person A & Person B'}
            >
              <ArrowLeftRight className="w-3 h-3" />
              <span>A ⇄ B</span>
            </button>
            <span className="text-[var(--text-muted)]">{lang === 'zh' ? '容许度:' : 'Orb:'}</span>
            {[3, 5, 6, 8].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setSynastryOrbDeg(v)}
                className={`px-1.5 py-0.5 rounded border cursor-pointer ${
                  Math.abs(synastryOrbDeg - v) < 0.1
                    ? 'border-[var(--accent-primary)]/55 bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                    : 'obs-border text-[var(--text-muted)]'
                }`}
              >
                {v}°
              </button>
            ))}
          </div>
        </div>

        {/* Relationship Chart Sub-Tabs */}
        <div className="flex flex-wrap items-center gap-1">
          {subTabs.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setSubTab(st.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-[11px] font-medium cursor-pointer transition-colors ${
                subTab === st.id
                  ? 'border-amber-500/55 bg-amber-500/18 text-amber-400'
                  : 'obs-elevated/60 obs-border text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {st.id.startsWith('marks') ? (
                <Sparkles className="w-3 h-3" />
              ) : (
                <HeartHandshake className="w-3 h-3" />
              )}
              <span>{lang === 'zh' ? st.zh : st.en}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 1. SYNASTRY VIEW */}
      {subTab === 'synastry' && synastry && (
        <div className="p-3 space-y-3">
          <div className="obs-elevated/40 border obs-border rounded-md p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="space-y-0.5 font-mono-num">
              <div className="font-semibold text-[var(--text-primary)]">
                {lang === 'zh'
                  ? `比较合盘：本命 A（内盘）⇄ ${partnerName}（外盘）`
                  : `Synastry: Person A (Inner) ⇄ ${partnerName} (Outer)`}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="text-amber-400">
                  {lang === 'zh' ? `合相 ${synastry.summary.conjunctions}` : `Conj ${synastry.summary.conjunctions}`}
                </span>
                <span className="text-emerald-400">
                  {lang === 'zh' ? `调和 ${synastry.summary.harmonious}` : `Harm ${synastry.summary.harmonious}`}
                </span>
                <span className="text-red-400">
                  {lang === 'zh' ? `紧张 ${synastry.summary.hard}` : `Hard ${synastry.summary.hard}`}
                </span>
                <span className="text-[var(--text-muted)]">
                  · {lang === 'zh' ? `共 ${synastry.summary.total} 组相位 (≤${synastryOrbDeg}°)` : `${synastry.summary.total} aspects`}
                </span>
              </div>
            </div>
            {renderWheelBtn('synastry_biwheel', '比较双盘 (内A+外B)', 'Synastry Bi-Wheel')}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
            {/* Cross-Aspects */}
            <div className="border obs-border rounded-md overflow-hidden obs-elevated/25">
              <div className="px-2.5 py-1.5 border-b obs-border bg-[var(--bg-elevated)]/55 text-[11px] font-mono-num font-semibold text-[var(--text-secondary)]">
                {lang === 'zh'
                  ? `比较盘交叉相位（按紧密程度排序）`
                  : 'Synastry Cross-Aspects (by Tightest Orb)'}
              </div>
              <div className="max-h-[340px] overflow-y-auto divide-y divide-[var(--border-hairline)] font-mono-num text-[11px]">
                {synastry.crossAspects.map((asp) => {
                  const col = aspectColor(asp.nature);
                  return (
                    <div
                      key={asp.id}
                      onMouseEnter={() => setHoveredAspectId(asp.id)}
                      onMouseLeave={() => setHoveredAspectId(null)}
                      className="px-2.5 py-1.5 flex items-center justify-between gap-2 hover:bg-[var(--bg-hover)]/55"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="text-[9.5px] text-amber-400">A</span>
                        <BodyGlyph id={asp.innerBody} size={12} />
                        <span>{BODY_LABELS[asp.innerBody][lang]}</span>
                        <span className="inline-flex items-center gap-0.5" style={{ color: col }}>
                          <AspectGlyph type={asp.type} size={11} color={col} />
                          <span className="text-[10px]">{ASPECT_LABELS[asp.type][lang].split(' ')[0]}</span>
                        </span>
                        <span className="text-[9.5px] text-sky-400">B</span>
                        <BodyGlyph id={asp.outerBody} size={12} color="#38bdf8" />
                        <span className="text-sky-300">{BODY_LABELS[asp.outerBody][lang]}</span>
                      </div>
                      <span className="text-[10.5px] text-[var(--text-muted)]">
                        Δ{formatDms(asp.orb, false, false)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Bidirectional House Overlays */}
            <div className="border obs-border rounded-md overflow-hidden obs-elevated/25">
              <div className="px-2.5 py-1.5 border-b obs-border bg-[var(--bg-elevated)]/55 text-[11px] font-mono-num font-semibold text-[var(--text-secondary)]">
                {lang === 'zh' ? '双向宫位叠加（B 落 A 宫 / A 落 B 宫）' : 'Bidirectional House Overlays'}
              </div>
              <div className="max-h-[340px] overflow-y-auto divide-y divide-[var(--border-hairline)] font-mono-num text-[11px]">
                {synastry.bInAHouses.map((ovB, idx) => {
                  const ovA = synastry.aInBHouses[idx];
                  return (
                    <div
                      key={ovB.bodyId}
                      className="px-2.5 py-1.5 grid grid-cols-[1fr_auto_auto] items-center gap-2 hover:bg-[var(--bg-hover)]/45"
                    >
                      <span className="inline-flex items-center gap-1.5 font-sans font-medium">
                        <BodyGlyph id={ovB.bodyId} size={12} />
                        <span>{BODY_LABELS[ovB.bodyId][lang]}</span>
                      </span>
                      <span className="px-1.5 py-0.2 rounded bg-sky-500/12 border border-sky-500/35 text-sky-400 text-[10px]">
                        {lang === 'zh' ? `B落A·H${ovB.targetHouse}` : `B in A H${ovB.targetHouse}`}
                      </span>
                      {ovA && (
                        <span className="px-1.5 py-0.2 rounded bg-amber-500/12 border border-amber-500/35 text-amber-400 text-[10px]">
                          {lang === 'zh' ? `A落B·H${ovA.targetHouse}` : `A in B H${ovA.targetHouse}`}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. COMPOSITE MIDPOINT CHART */}
      {subTab === 'composite' &&
        compositeChart &&
        renderSingleDerivedChartSummary(
          compositeChart,
          '组合中点盘（Composite Midpoint）',
          'Composite Midpoint Chart',
          '取双方同名行星与 ARMC 的最短弧中点构建关系实体盘，反映两人关系的整体互动气质与外显主题。',
          'Shortest-arc planetary and ARMC midpoint chart representing the relationship as a unified entity.',
          'composite'
        )}

      {/* 3. DAVISON RELATIONSHIP CHART */}
      {subTab === 'davison' &&
        davison &&
        renderSingleDerivedChartSummary(
          davison.chart,
          '时空中点盘（Davison Chart）',
          'Davison Relationship Chart',
          '以双方出生时间精确中点与两地大圆球面几何中点起真实天象盘，反映关系的现实走向与命运轨迹。',
          'Real astronomical chart cast at the exact midpoint in time and spherical geographic midpoint.',
          'davison',
          davison.midpointUtc,
          davison.midpointLocation
        )}

      {/* 4. MARKS CHART A -> B */}
      {subTab === 'marks_ab' &&
        marks &&
        renderSingleDerivedChartSummary(
          marks.marksAB,
          `马克思盘 A → ${partnerName}（Marks A→B）`,
          `Marks Chart A → ${partnerName}`,
          `以「本命 A」与「时空中点 D」再次取时间与球面空间中点（(3A+B)/4），反映本命 A 在这段关系中对 ${partnerName} 的内在心理感受与态度。`,
          `Time-space midpoint between Person A and Davison midpoint D ((3A+B)/4), showing A's inner psychological experience of the relationship.`,
          'marks_ab',
          marks.marksABUtc,
          marks.marksABLocation
        )}

      {/* 5. MARKS CHART B -> A */}
      {subTab === 'marks_ba' &&
        marks &&
        renderSingleDerivedChartSummary(
          marks.marksBA,
          `马克思盘 ${partnerName} → A（Marks B→A）`,
          `Marks Chart ${partnerName} → A`,
          `以「${partnerName} (B)」与「时空中点 D」再次取时间与球面空间中点（(A+3B)/4），反映 ${partnerName} 在这段关系中对本命 A 的内在心理感受与态度。`,
          `Time-space midpoint between Person B and Davison midpoint D ((A+3B)/4), showing B's inner psychological experience of the relationship.`,
          'marks_ba',
          marks.marksBAUtc,
          marks.marksBALocation
        )}
    </div>
  );
};
