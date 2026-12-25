import React from 'react';
import {
  BookMarked,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  Globe2,
  MapPin,
  Moon,
  SlidersHorizontal,
  Sun,
  Type,
} from 'lucide-react';
import { ChartSnapshot, HouseSystemId, ObserverCenter, PlanetCenterId, ZodiacSystem } from '../engine/types';
import { formatUtcOffset, pad2 } from '../engine/math';
import {
  BODY_LABELS,
  HOUSE_SYSTEM_GROUPS,
  HOUSE_SYSTEM_LABELS,
  OBSERVER_CENTER_LABELS,
  PLANETARY_DAY_LABELS,
  UI_TEXT,
  ZODIAC_SYSTEM_LABELS,
} from '../i18n/translations';
import { useAstroStore } from '../store/useAstroStore';
import { BodyGlyph } from './Glyphs';

interface TopControlBarProps {
  snapshot: ChartSnapshot;
  onOpenProfiles: () => void;
  onOpenSettings: () => void;
  onOpenPdfExport: () => void;
}

const PLANET_CENTERS: PlanetCenterId[] = [
  'Mercury',
  'Venus',
  'Mars',
  'Jupiter',
  'Saturn',
  'Uranus',
  'Neptune',
  'Pluto',
];

export const TopControlBar: React.FC<TopControlBarProps> = ({
  snapshot,
  onOpenProfiles,
  onOpenSettings,
  onOpenPdfExport,
}) => {
  const {
    location,
    settings,
    theme,
    lang,
    labelMode,
    spatioPanelOpen,
    activeProfileId,
    profiles,
    updateSettings,
    toggleTheme,
    toggleLang,
    cycleLabelMode,
    setActiveTab,
    toggleSpatioPanel,
  } = useAstroStore();

  const t = UI_TEXT[lang];
  const activeProfile = profiles.find((p) => p.id === activeProfileId);
  const pTime = snapshot.calendars.planetaryTime;
  const chinese = snapshot.calendars.chinese;
  const jul = snapshot.calendars.julian;
  const hijri = snapshot.calendars.islamic.tabular;
  const greg = snapshot.calendars.gregorian;

  return (
    <header className="obs-panel border-b obs-border select-none shrink-0 z-30">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5">
        {/* Left: Brand + Profiles + Independent Spatiotemporal Module Toggle Pill */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 pr-2 border-r obs-border">
            <div className="w-2 h-2 rounded-full bg-sky-500 shadow-[0_0_8px_rgba(56,189,248,0.6)]" />
            <span className="font-mono-num text-[13px] font-bold tracking-[0.14em]">
              ASTROTABLE
            </span>
          </div>

          <button
            onClick={onOpenProfiles}
            className="flex items-center gap-1.5 px-2 py-1 rounded border obs-border hover:bg-[var(--bg-hover)] text-xs transition-colors cursor-pointer"
            title={t.profiles}
          >
            <BookMarked className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            <span className="max-w-[125px] truncate font-medium">
              {activeProfile ? activeProfile.name : t.profiles}
            </span>
          </button>

          {/* Toggle & Live Summary Chip for Independent Time & Location Module */}
          <button
            onClick={toggleSpatioPanel}
            className={`flex items-center gap-2 px-2.5 py-1 rounded border text-xs transition-colors cursor-pointer ${
              spatioPanelOpen
                ? 'border-[var(--accent-primary)]/60 bg-[var(--accent-primary)]/10 text-[var(--text-primary)]'
                : 'obs-border obs-elevated hover:bg-[var(--bg-hover)]'
            }`}
            title={lang === 'zh' ? '展开/收起独立时间与地点控制模块' : 'Toggle Time & Location Module'}
          >
            <Clock className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
            <span className="font-mono-num font-medium">
              {greg.formattedDate} {greg.formattedTime}
            </span>
            <span className="text-[var(--text-muted)]">·</span>
            <MapPin className="w-3.5 h-3.5 text-[var(--accent-amber)] shrink-0" />
            <span className="font-medium">
              {lang === 'zh' ? location.name : location.nameEn || location.name}
            </span>
            <span className="hidden md:inline font-mono-num text-[10px] text-[var(--text-muted)]">
              {formatUtcOffset(snapshot.calendars.timeScales.utcOffsetMinutes)}
            </span>
            {spatioPanelOpen ? (
              <ChevronUp className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            )}
          </button>

          {/* Always-Visible Prominent Julian Day (JD) Badge */}
          <button
            onClick={() => setActiveTab('calendars')}
            className="hidden sm:flex items-center gap-1 px-2 py-1 rounded border obs-border obs-elevated hover:border-[var(--accent-primary)]/60 font-mono-num text-[11px] cursor-pointer"
            title={`JD (UT): ${snapshot.calendars.timeScales.jd.toFixed(6)} · JDE (TT): ${snapshot.calendars.timeScales.jde.toFixed(6)} · MJD: ${snapshot.calendars.timeScales.mjd.toFixed(5)}`}
          >
            <span className="text-[var(--text-muted)] font-semibold">JD</span>
            <span className="text-[var(--accent-primary)] font-semibold">
              {snapshot.calendars.timeScales.jd.toFixed(5)}
            </span>
          </button>

          {/* Compact Planetary Day/Hour + Calendar Telemetry */}
          <button
            onClick={() => setActiveTab('calendars')}
            className="hidden 2xl:flex items-center gap-1.5 px-2 py-1 rounded border obs-border hover:border-[var(--accent-primary)]/60 bg-[var(--bg-elevated)]/50 font-mono-num text-[11px] cursor-pointer"
            title={t.planetaryDayHourTitle}
          >
            <BodyGlyph id={pTime.planetaryDayRuler} size={12} color="var(--accent-amber)" />
            <span>
              {lang === 'zh'
                ? PLANETARY_DAY_LABELS[pTime.planetaryDayRuler].zh.slice(0, 3)
                : PLANETARY_DAY_LABELS[pTime.planetaryDayRuler].en}
            </span>
            <span className="text-[var(--text-muted)]">·</span>
            <BodyGlyph id={pTime.currentHourRuler} size={12} color="var(--accent-primary)" />
            <span className="text-[var(--accent-primary)]">
              {lang === 'zh'
                ? `${BODY_LABELS[pTime.currentHourRuler].zh}时`
                : `${BODY_LABELS[pTime.currentHourRuler].abbr} H${pTime.currentPeriodIndex}`}
            </span>
            <span className="text-[var(--text-muted)]">|</span>
            <span className="text-[var(--text-secondary)]">
              {chinese.ganzhiYear}·{chinese.solarTermNameZh} · JUL {jul.formattedDate} · AH {hijri.year}-{pad2(hijri.month)}-{pad2(hijri.day)}
            </span>
          </button>
        </div>

        {/* Right: Quick House, Zodiac & Frame Switcher + Global Tools */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`hidden xl:inline font-mono-num text-[11px] px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] border obs-border ${
              snapshot.dignities.isDayChart ? 'text-[var(--accent-amber)]' : 'text-[var(--accent-violet)]'
            }`}
          >
            {snapshot.dignities.isDayChart ? t.dayChart : t.nightChart}
          </span>

          <select
            value={settings.houseSystem}
            onChange={(e) => updateSettings({ houseSystem: e.target.value as HouseSystemId })}
            className="obs-elevated border obs-border rounded px-2 py-1 text-xs outline-none cursor-pointer max-w-[148px]"
            title={lang === 'zh' ? '切换分宫制 (16种)' : 'House System (16 systems)'}
          >
            {HOUSE_SYSTEM_GROUPS.map((grp) => (
              <optgroup key={grp.labelEn} label={lang === 'zh' ? grp.labelZh : grp.labelEn}>
                {grp.systems.map((hs) => (
                  <option key={hs} value={hs}>
                    {HOUSE_SYSTEM_LABELS[hs][lang]}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>

          <select
            value={settings.zodiacSystem}
            onChange={(e) => updateSettings({ zodiacSystem: e.target.value as ZodiacSystem })}
            className="obs-elevated border obs-border rounded px-2 py-1 text-xs outline-none cursor-pointer"
            title="Zodiac System"
          >
            {(['tropical', 'sidereal', 'draconic'] as ZodiacSystem[]).map((z) => (
              <option key={z} value={z}>
                {ZODIAC_SYSTEM_LABELS[z][lang]}
              </option>
            ))}
          </select>

          <select
            value={settings.observerCenter}
            onChange={(e) => updateSettings({ observerCenter: e.target.value as ObserverCenter })}
            className="obs-elevated border obs-border rounded px-2 py-1 text-xs outline-none cursor-pointer"
            title="Observer Center"
          >
            {(['geocentric', 'topocentric', 'heliocentric', 'planetocentric'] as ObserverCenter[]).map(
              (c) => (
                <option key={c} value={c}>
                  {OBSERVER_CENTER_LABELS[c][lang]}
                </option>
              )
            )}
          </select>

          {settings.observerCenter === 'planetocentric' && (
            <select
              value={settings.centerPlanet}
              onChange={(e) => updateSettings({ centerPlanet: e.target.value as PlanetCenterId })}
              className="obs-elevated border border-[var(--accent-amber)]/60 rounded px-2 py-1 text-xs outline-none cursor-pointer text-[var(--accent-amber)] font-medium"
            >
              {PLANET_CENTERS.map((p) => (
                <option key={p} value={p}>
                  {lang === 'zh' ? `${BODY_LABELS[p].zh}中心` : `${BODY_LABELS[p].en}-centric`}
                </option>
              ))}
            </select>
          )}

          <button
            onClick={onOpenPdfExport}
            className="flex items-center gap-1 px-2 py-1 rounded border border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/12 text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/22 text-xs font-medium cursor-pointer"
            title={lang === 'zh' ? '预览与导出 PDF 报表' : 'Preview & Export PDF Report'}
          >
            <FileText className="w-3.5 h-3.5" />
            <span className="hidden md:inline">PDF</span>
          </button>

          <button
            onClick={onOpenSettings}
            className="flex items-center gap-1 px-2 py-1 rounded border obs-border hover:bg-[var(--bg-hover)] text-xs cursor-pointer"
            title={t.settings}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{t.settings}</span>
          </button>

          <button
            onClick={cycleLabelMode}
            className="flex items-center gap-1 px-2 py-1 rounded border obs-border hover:bg-[var(--bg-hover)] text-xs font-mono-num cursor-pointer"
            title="Glyph / Text Mode"
          >
            <Type className="w-3.5 h-3.5" />
            <span>{labelMode === 'glyph_text' ? '☉+T' : labelMode === 'glyph' ? '☉' : 'TXT'}</span>
          </button>

          <button
            onClick={toggleLang}
            className="flex items-center gap-1 px-2 py-1 rounded border obs-border hover:bg-[var(--bg-hover)] text-xs font-mono-num cursor-pointer"
            title="Language"
          >
            <Globe2 className="w-3.5 h-3.5" />
            <span>{lang === 'zh' ? '中' : 'EN'}</span>
          </button>

          <button
            onClick={toggleTheme}
            className="p-1.5 rounded border obs-border hover:bg-[var(--bg-hover)] cursor-pointer"
            title={theme === 'dark' ? 'Switch to Light' : 'Switch to Dark'}
          >
            {theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-sky-700" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
