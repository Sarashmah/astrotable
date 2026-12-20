import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Compass, Crown, Eclipse, Grid3x3 } from 'lucide-react';
import { computeChartSnapshot } from './engine/computeChart';
import { UI_TEXT } from './i18n/translations';
import { useAstroStore, WorkbenchTab } from './store/useAstroStore';
import { TopControlBar } from './components/TopControlBar';
import { SpatiotemporalPanel } from './components/SpatiotemporalPanel';
import { ChartWheel } from './components/ChartWheel';
import { PositionsTable } from './components/PositionsTable';
import { DignitiesTable } from './components/DignitiesTable';
import { AspectarianView } from './components/AspectarianView';
import { CalendarObservatoryView } from './components/CalendarObservatoryView';
import { EclipsesStarsView } from './components/EclipsesStarsView';
import { ProfileModal } from './components/ProfileModal';
import { SettingsDrawer } from './components/SettingsDrawer';
import { PdfExportModal } from './components/PdfExportModal';

export const App: React.FC = () => {
  const { utcMs, location, settings, theme, lang, activeTab, setActiveTab } = useAstroStore();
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

  const t = UI_TEXT[lang];

  const tabs: Array<{ id: WorkbenchTab; label: string; icon: React.ReactNode }> = [
    { id: 'positions', label: t.tabPositions, icon: <Compass className="w-3.5 h-3.5" /> },
    { id: 'dignities', label: t.tabDignities, icon: <Crown className="w-3.5 h-3.5" /> },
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
        {/* Left Pane: Interactive SVG Chart Wheel */}
        <ChartWheel snapshot={snapshot} onOpenPdfExport={() => setPdfOpen(true)} />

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
            {activeTab === 'positions' && <PositionsTable snapshot={snapshot} />}
            {activeTab === 'dignities' && <DignitiesTable snapshot={snapshot} />}
            {activeTab === 'aspects' && <AspectarianView snapshot={snapshot} />}
            {activeTab === 'calendars' && <CalendarObservatoryView snapshot={snapshot} />}
            {activeTab === 'eclipses_stars' && <EclipsesStarsView snapshot={snapshot} />}
          </div>
        </section>
      </main>

      {/* Modals & Drawers */}
      <ProfileModal open={profilesOpen} onClose={() => setProfilesOpen(false)} />
      <SettingsDrawer open={settingsOpen} onClose={() => setSettingsOpen(false)} snapshot={snapshot} />
      <PdfExportModal open={pdfOpen} onClose={() => setPdfOpen(false)} snapshot={snapshot} />
    </div>
  );
};

export default App;
