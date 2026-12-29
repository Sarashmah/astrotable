import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Compass, Crown, Eclipse, Grid3x3, HeartHandshake, Sparkles } from 'lucide-react';
import { computeChartSnapshot } from './engine/computeChart';
import {
  computeSecondaryProgression,
  computeSolarArcChart,
  computeSolarReturnChart,
  computeTransitReport,
  CrossAspectRecord,
} from './engine/predictive';
import {
  computeCompositeChart,
  computeDavisonChart,
  computeMarksCharts,
  computeSynastryReport,
} from './engine/synastry';
import { UI_TEXT } from './i18n/translations';
import { useAstroStore, WorkbenchTab } from './store/useAstroStore';
import { TopControlBar } from './components/TopControlBar';
import { SpatiotemporalPanel } from './components/SpatiotemporalPanel';
import { ChartWheel, ChartWheelModeBadge } from './components/ChartWheel';
import { PositionsTable } from './components/PositionsTable';
import { DignitiesTable } from './components/DignitiesTable';
import { AspectarianView } from './components/AspectarianView';
import { CalendarObservatoryView } from './components/CalendarObservatoryView';
import { EclipsesStarsView } from './components/EclipsesStarsView';
import { PredictiveWorkbenchView } from './components/PredictiveWorkbenchView';
import { SynastryMarksView } from './components/SynastryMarksView';
import { ProfileModal } from './components/ProfileModal';
import { SettingsDrawer } from './components/SettingsDrawer';
import { PdfExportModal } from './components/PdfExportModal';

export const App: React.FC = () => {
  const {
    utcMs,
    location,
    settings,
    theme,
    lang,
    activeTab,
    setActiveTab,
    activeChartMode,
    setActiveChartMode,
    predictiveTargetMs,
    predictiveOrbDeg,
    solarReturnYear,
    partnerName,
    partnerUtcMs,
    partnerLocation,
    synastryOrbDeg,
  } = useAstroStore();
  const [profilesOpen, setProfilesOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pdfOpen, setPdfOpen] = useState(false);

  // Sync dark/light class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const snapshot = useMemo(
    () => computeChartSnapshot(new Date(utcMs), location, settings),
    [utcMs, location, settings]
  );

  // Compute active wheel overlay or derived single chart ONLY when activeChartMode !== 'natal'
  const wheelDisplay = useMemo<{
    primary: typeof snapshot;
    outer: typeof snapshot | null;
    crossAspects: CrossAspectRecord[] | null;
    badge: ChartWheelModeBadge;
  }>(() => {
    const reset = () => setActiveChartMode('natal');
    if (activeChartMode === 'natal') {
      return {
        primary: snapshot,
        outer: null,
        crossAspects: null,
        badge: { label: '', isDerived: false, onResetToNatal: reset },
      };
    }

    const targetDate = new Date(predictiveTargetMs);

    if (activeChartMode === 'progressed_biwheel' || activeChartMode === 'progressed_single') {
      const prog = computeSecondaryProgression(snapshot, targetDate, predictiveOrbDeg);
      if (activeChartMode === 'progressed_single') {
        return {
          primary: prog.progressedChart,
          outer: null,
          crossAspects: null,
          badge: {
            label: lang === 'zh' ? '次限单盘 (Secondary)' : 'Secondary Progressed',
            isDerived: true,
            onResetToNatal: reset,
          },
        };
      }
      return {
        primary: snapshot,
        outer: prog.progressedChart,
        crossAspects: prog.crossAspects,
        badge: {
          label: lang === 'zh' ? '次限双盘 (内本命 · 外次限)' : 'Progressed Bi-Wheel',
          innerLabel: lang === 'zh' ? '本命' : 'Natal',
          outerLabel: lang === 'zh' ? '次限' : 'Prog.',
          isDerived: true,
          onResetToNatal: reset,
        },
      };
    }

    if (activeChartMode === 'solar_arc_biwheel') {
      const sa = computeSolarArcChart(snapshot, targetDate, predictiveOrbDeg);
      return {
        primary: snapshot,
        outer: sa.solarArcChart,
        crossAspects: sa.crossAspects,
        badge: {
          label: lang === 'zh' ? '太阳弧双盘 (内本命 · 外太阳弧)' : 'Solar Arc Bi-Wheel',
          innerLabel: lang === 'zh' ? '本命' : 'Natal',
          outerLabel: lang === 'zh' ? '太阳弧' : 'Solar Arc',
          isDerived: true,
          onResetToNatal: reset,
        },
      };
    }

    if (activeChartMode === 'transit_biwheel') {
      const tr = computeTransitReport(snapshot, targetDate, predictiveOrbDeg);
      return {
        primary: snapshot,
        outer: tr.transitChart,
        crossAspects: tr.crossAspects,
        badge: {
          label: lang === 'zh' ? '行运双盘 (内本命 · 外行运)' : 'Transit Bi-Wheel',
          innerLabel: lang === 'zh' ? '本命' : 'Natal',
          outerLabel: lang === 'zh' ? '行运' : 'Transit',
          isDerived: true,
          onResetToNatal: reset,
        },
      };
    }

    if (activeChartMode === 'solar_return') {
      const sr = computeSolarReturnChart(snapshot, solarReturnYear, location, predictiveOrbDeg);
      return {
        primary: sr.returnChart,
        outer: null,
        crossAspects: null,
        badge: {
          label: lang === 'zh' ? `${solarReturnYear} 太阳返照盘` : `${solarReturnYear} Solar Return`,
          isDerived: true,
          onResetToNatal: reset,
        },
      };
    }

    // Relationship charts require Partner B snapshot
    const chartB = computeChartSnapshot(new Date(partnerUtcMs), partnerLocation, settings);

    if (activeChartMode === 'synastry_biwheel') {
      const syn = computeSynastryReport(snapshot, chartB, synastryOrbDeg);
      return {
        primary: snapshot,
        outer: chartB,
        crossAspects: syn.crossAspects,
        badge: {
          label: lang === 'zh' ? `比较双盘 (内A · 外${partnerName})` : `Synastry (A + ${partnerName})`,
          innerLabel: lang === 'zh' ? '本命 A' : 'A',
          outerLabel: partnerName || 'B',
          isDerived: true,
          onResetToNatal: reset,
        },
      };
    }

    if (activeChartMode === 'composite') {
      return {
        primary: computeCompositeChart(snapshot, chartB),
        outer: null,
        crossAspects: null,
        badge: {
          label: lang === 'zh' ? `组合中点盘 (A + ${partnerName})` : `Composite (A + ${partnerName})`,
          isDerived: true,
          onResetToNatal: reset,
        },
      };
    }

    if (activeChartMode === 'davison') {
      const dav = computeDavisonChart(snapshot, chartB);
      return {
        primary: dav.chart,
        outer: null,
        crossAspects: null,
        badge: {
          label: lang === 'zh' ? `时空中点盘 (Davison)` : `Davison Midpoint`,
          isDerived: true,
          onResetToNatal: reset,
        },
      };
    }

    const marks = computeMarksCharts(snapshot, chartB);
    if (activeChartMode === 'marks_ab') {
      return {
        primary: marks.marksAB,
        outer: null,
        crossAspects: null,
        badge: {
          label: lang === 'zh' ? `马克思盘 A → ${partnerName}` : `Marks A → ${partnerName}`,
          isDerived: true,
          onResetToNatal: reset,
        },
      };
    }

    return {
      primary: marks.marksBA,
      outer: null,
      crossAspects: null,
      badge: {
        label: lang === 'zh' ? `马克思盘 ${partnerName} → A` : `Marks ${partnerName} → A`,
        isDerived: true,
        onResetToNatal: reset,
      },
    };
  }, [
    activeChartMode,
    snapshot,
    predictiveTargetMs,
    predictiveOrbDeg,
    solarReturnYear,
    location,
    partnerName,
    partnerUtcMs,
    partnerLocation,
    settings,
    synastryOrbDeg,
    lang,
    setActiveChartMode,
  ]);

  const t = UI_TEXT[lang];

  const tabs: Array<{ id: WorkbenchTab; label: string; icon: React.ReactNode }> = [
    { id: 'positions', label: t.tabPositions, icon: <Compass className="w-3.5 h-3.5" /> },
    { id: 'dignities', label: t.tabDignities, icon: <Crown className="w-3.5 h-3.5" /> },
    {
      id: 'predictive',
      label: lang === 'zh' ? '法达 · 次限推运' : 'Firdaria & Prog.',
      icon: <Sparkles className="w-3.5 h-3.5" />,
    },
    {
      id: 'synastry',
      label: lang === 'zh' ? '合盘 · 马克思盘' : 'Synastry & Marks',
      icon: <HeartHandshake className="w-3.5 h-3.5" />,
    },
    { id: 'aspects', label: t.tabAspects, icon: <Grid3x3 className="w-3.5 h-3.5" /> },
    { id: 'calendars', label: t.tabCalendars, icon: <CalendarDays className="w-3.5 h-3.5" /> },
    {
      id: 'eclipses_stars',
      label:
        lang === 'zh'
          ? `日月食 · 恒星${snapshot.fixedStarConjunctions.length > 0 ? ` (${snapshot.fixedStarConjunctions.length})` : ''}`
          : `Eclipses & Stars${snapshot.fixedStarConjunctions.length > 0 ? ` (${snapshot.fixedStarConjunctions.length})` : ''}`,
      icon: <Eclipse className="w-3.5 h-3.5" />,
    },
  ];

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Slim Instrument Header */}
      <TopControlBar
        snapshot={snapshot}
        onOpenProfiles={() => setProfilesOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenPdfExport={() => setPdfOpen(true)}
      />

      {/* Independent Time & Location Control Module */}
      <SpatiotemporalPanel snapshot={snapshot} />

      {/* Main Split Workbench */}
      <main className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-y-auto lg:overflow-hidden">
        {/* Left Pane: Interactive SVG Chart Wheel (Supports Natal, Derived Single & Dual Bi-Wheel) */}
        <ChartWheel
          snapshot={wheelDisplay.primary}
          outerSnapshot={wheelDisplay.outer}
          crossAspects={wheelDisplay.crossAspects}
          modeBadge={wheelDisplay.badge}
          onOpenPdfExport={() => setPdfOpen(true)}
        />

        {/* Right Pane: Synchronized Tabbed Tables & Observatory Workbench */}
        <section className="flex-1 flex flex-col min-w-0 min-h-[500px] lg:min-h-0 obs-panel">
          {/* Workbench Tabs Header */}
          <nav className="flex items-center gap-0.5 px-2 pt-1.5 border-b obs-border bg-[var(--bg-elevated)]/30 shrink-0 overflow-x-auto">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-t border-t border-x transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'obs-panel obs-border-strong border-b-[var(--bg-surface)] text-[var(--accent-primary)] -mb-px'
                      : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]/50'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Active Workbench View */}
          <div className="flex-1 min-h-0 overflow-hidden">
            {activeTab === 'positions' && <PositionsTable snapshot={wheelDisplay.primary} />}
            {activeTab === 'dignities' && <DignitiesTable snapshot={wheelDisplay.primary} />}
            {activeTab === 'predictive' && <PredictiveWorkbenchView natalSnapshot={snapshot} />}
            {activeTab === 'synastry' && <SynastryMarksView chartA={snapshot} />}
            {activeTab === 'aspects' && <AspectarianView snapshot={wheelDisplay.primary} />}
            {activeTab === 'calendars' && <CalendarObservatoryView snapshot={wheelDisplay.primary} />}
            {activeTab === 'eclipses_stars' && <EclipsesStarsView snapshot={wheelDisplay.primary} />}
          </div>
        </section>
      </main>

      {/* Modals & Drawers */}
      <ProfileModal open={profilesOpen} onClose={() => setProfilesOpen(false)} />
      <SettingsDrawer open={settingsOpen} onClose={() => setSettingsOpen(false)} snapshot={snapshot} />
      <PdfExportModal open={pdfOpen} onClose={() => setPdfOpen(false)} snapshot={wheelDisplay.primary} />
    </div>
  );
};

export default App;
