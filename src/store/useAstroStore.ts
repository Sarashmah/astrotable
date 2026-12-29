import { create } from 'zustand';
import { createJSONStorage, persist, StateStorage } from 'zustand/middleware';
import {
  AspectTypeId,
  BodyId,
  ChartSettings,
  GeoLocation,
  SavedProfile,
} from '../engine/types';
import { DEFAULT_CHART_SETTINGS, DEFAULT_VISIBLE_WHEEL_BODIES } from '../engine/computeChart';
import { DEFAULT_ASPECT_ORBS, DEFAULT_ENABLED_ASPECTS } from '../engine/aspects';
import { CURATED_CITIES } from '../data/cities';
import { LabelMode, Language } from '../i18n/translations';

export type WorkbenchTab =
  | 'positions'
  | 'dignities'
  | 'aspects'
  | 'calendars'
  | 'eclipses_stars'
  | 'predictive'
  | 'synastry';

export type ActiveChartMode =
  | 'natal'
  | 'progressed_biwheel'
  | 'progressed_single'
  | 'solar_arc_biwheel'
  | 'transit_biwheel'
  | 'solar_return'
  | 'synastry_biwheel'
  | 'composite'
  | 'davison'
  | 'marks_ab'
  | 'marks_ba';

export type ThemeMode = 'dark' | 'light';

export type InspectedChartItem =
  | { kind: 'body'; id: BodyId }
  | { kind: 'house'; house: number }
  | { kind: 'sign'; signIndex: number }
  | { kind: 'aspect'; aspectId: string };

interface AstroState {
  // Core Spatiotemporal state
  utcMs: number;
  location: GeoLocation;
  settings: ChartSettings;

  // UI & Appearance
  theme: ThemeMode;
  lang: Language;
  labelMode: LabelMode;
  activeTab: WorkbenchTab;
  wheelCollapsed: boolean;
  spatioPanelOpen: boolean;

  // Interactive Cross-Highlighting & Inspector
  hoveredBody: BodyId | null;
  selectedBody: BodyId | null;
  hoveredAspectId: string | null;
  inspectedItem: InspectedChartItem | null;

  // Time Scrubber Playback
  isPlaying: boolean;
  playStepMinutes: number;

  // Saved Local Profiles
  profiles: SavedProfile[];
  activeProfileId: string | null;

  // Predictive & Relationship Chart State
  activeChartMode: ActiveChartMode;
  predictiveTargetMs: number;
  firdariaNightNodes: 'end' | 'middle';
  predictiveOrbDeg: number;
  solarReturnYear: number;
  partnerName: string;
  partnerUtcMs: number;
  partnerLocation: GeoLocation;
  synastryOrbDeg: number;

  // Actions
  setActiveChartMode: (mode: ActiveChartMode) => void;
  setPredictiveTargetMs: (ms: number) => void;
  setFirdariaNightNodes: (mode: 'end' | 'middle') => void;
  setPredictiveOrbDeg: (orb: number) => void;
  setSolarReturnYear: (year: number) => void;
  setPartnerName: (name: string) => void;
  setPartnerUtcMs: (ms: number) => void;
  setPartnerLocation: (loc: GeoLocation) => void;
  setSynastryOrbDeg: (orb: number) => void;
  swapPartnerWithNatal: () => void;
  setUtcMs: (ms: number) => void;
  stepTime: (deltaMs: number) => void;
  setNow: () => void;
  setLocation: (loc: GeoLocation) => void;
  updateSettings: (patch: Partial<ChartSettings>) => void;
  setAspectOrb: (type: AspectTypeId, orbDeg: number) => void;
  toggleAspectEnabled: (type: AspectTypeId) => void;
  resetAspectOrbs: () => void;
  applyPreset: (preset: 'modern' | 'traditional' | 'observatory') => void;
  toggleTheme: () => void;
  toggleLang: () => void;
  cycleLabelMode: () => void;
  setActiveTab: (tab: WorkbenchTab) => void;
  toggleWheelCollapsed: () => void;
  toggleSpatioPanel: () => void;
  setHoveredBody: (id: BodyId | null) => void;
  setSelectedBody: (id: BodyId | null) => void;
  setHoveredAspectId: (id: string | null) => void;
  setInspectedItem: (item: InspectedChartItem | null) => void;
  setIsPlaying: (playing: boolean) => void;
  setPlayStepMinutes: (minutes: number) => void;

  // Profile CRUD
  saveCurrentAsProfile: (name: string, notes: string) => void;
  loadProfile: (id: string) => void;
  deleteProfile: (id: string) => void;
  importProfiles: (incoming: SavedProfile[]) => void;
}

const DEFAULT_LOCATION: GeoLocation = CURATED_CITIES[0]; // Beijing
const DEFAULT_PARTNER_LOCATION: GeoLocation = CURATED_CITIES[1] ?? CURATED_CITIES[0]; // Shanghai

const memoryFallback = new Map<string, string>();
const safeStorage: StateStorage = {
  getItem: (name) => {
    try {
      return window.localStorage.getItem(name);
    } catch {
      return memoryFallback.get(name) ?? null;
    }
  },
  setItem: (name, value) => {
    try {
      window.localStorage.setItem(name, value);
    } catch {
      memoryFallback.set(name, value);
    }
  },
  removeItem: (name) => {
    try {
      window.localStorage.removeItem(name);
    } catch {
      memoryFallback.delete(name);
    }
  },
};

export const useAstroStore = create<AstroState>()(
  persist(
    (set, get) => ({
      utcMs: Date.now(),
      location: DEFAULT_LOCATION,
      settings: { ...DEFAULT_CHART_SETTINGS },

      theme: 'dark',
      lang: 'zh',
      labelMode: 'glyph_text',
      activeTab: 'positions',
      wheelCollapsed: false,
      spatioPanelOpen: true,

      hoveredBody: null,
      selectedBody: null,
      hoveredAspectId: null,
      inspectedItem: null,

      isPlaying: false,
      playStepMinutes: 60, // default 1h/tick

      profiles: [
        {
          id: 'preset-j2000',
          name: 'J2000.0 标准历元 · 格林尼治',
          notes: '2000-01-01 12:00:00 UTC · 国际天文标准参考历元',
          utcIso: '2000-01-01T12:00:00.000Z',
          location: CURATED_CITIES.find((c) => c.nameEn === 'Greenwich') ?? DEFAULT_LOCATION,
          tags: ['epoch', 'benchmark'],
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
        {
          id: 'preset-solstice-2026',
          name: '2026 冬至节气入宫 · 北京',
          notes: '太阳进入摩羯座 0°00′（冬至精确交节时刻）',
          utcIso: '2026-12-21T20:50:00.000Z',
          location: DEFAULT_LOCATION,
          tags: ['solstice', 'ingress'],
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      activeProfileId: null,

      activeChartMode: 'natal',
      predictiveTargetMs: Date.now(),
      firdariaNightNodes: 'end',
      predictiveOrbDeg: 2.0,
      solarReturnYear: new Date().getFullYear(),
      partnerName: '对象 B',
      partnerUtcMs: Date.UTC(1996, 5, 15, 4, 0, 0),
      partnerLocation: DEFAULT_PARTNER_LOCATION,
      synastryOrbDeg: 6.0,

      setActiveChartMode: (activeChartMode) => set({ activeChartMode }),
      setPredictiveTargetMs: (predictiveTargetMs) => set({ predictiveTargetMs }),
      setFirdariaNightNodes: (firdariaNightNodes) => set({ firdariaNightNodes }),
      setPredictiveOrbDeg: (predictiveOrbDeg) =>
        set({ predictiveOrbDeg: Math.max(0.5, Math.min(8.5, predictiveOrbDeg)) }),
      setSolarReturnYear: (solarReturnYear) => set({ solarReturnYear }),
      setPartnerName: (partnerName) => set({ partnerName }),
      setPartnerUtcMs: (partnerUtcMs) => set({ partnerUtcMs }),
      setPartnerLocation: (partnerLocation) => set({ partnerLocation }),
      setSynastryOrbDeg: (synastryOrbDeg) =>
        set({ synastryOrbDeg: Math.max(1, Math.min(10, synastryOrbDeg)) }),
      swapPartnerWithNatal: () =>
        set((s) => ({
          utcMs: s.partnerUtcMs,
          location: s.partnerLocation,
          partnerUtcMs: s.utcMs,
          partnerLocation: s.location,
        })),

      setUtcMs: (ms) => set({ utcMs: ms, activeProfileId: null }),
      stepTime: (deltaMs) => set((s) => ({ utcMs: s.utcMs + deltaMs, activeProfileId: null })),
      setNow: () => set({ utcMs: Date.now(), activeProfileId: null, isPlaying: false }),
      setLocation: (location) => set({ location, activeProfileId: null }),
      updateSettings: (patch) =>
        set((s) => ({
          settings: { ...s.settings, ...patch },
        })),
      setAspectOrb: (type, orbDeg) =>
        set((s) => ({
          settings: {
            ...s.settings,
            aspectOrbs: {
              ...DEFAULT_ASPECT_ORBS,
              ...s.settings.aspectOrbs,
              [type]: Math.max(0, Math.min(15, orbDeg)),
            },
          },
        })),
      toggleAspectEnabled: (type) =>
        set((s) => ({
          settings: {
            ...s.settings,
            enabledAspects: {
              ...DEFAULT_ENABLED_ASPECTS,
              ...s.settings.enabledAspects,
              [type]: !(s.settings.enabledAspects?.[type] ?? true),
            },
          },
        })),
      resetAspectOrbs: () =>
        set((s) => ({
          settings: {
            ...s.settings,
            aspectOrbs: { ...DEFAULT_ASPECT_ORBS },
            enabledAspects: { ...DEFAULT_ENABLED_ASPECTS },
          },
        })),
      applyPreset: (preset) =>
        set((s) => {
          if (preset === 'traditional') {
            return {
              settings: {
                ...s.settings,
                zodiacSystem: 'tropical',
                observerCenter: 'geocentric',
                eclipticEpoch: 'trueOfDate',
                houseSystem: 'whole_sign',
                traditionalMode: true,
                includeMinorAspects: false,
                sectFormulaForLots: true,
              },
            };
          }
          if (preset === 'observatory') {
            return {
              settings: {
                ...s.settings,
                zodiacSystem: 'tropical',
                observerCenter: 'topocentric',
                eclipticEpoch: 'trueOfDate',
                traditionalMode: false,
                compareBaselineTropical: true,
              },
            };
          }
          return {
            settings: {
              ...s.settings,
              zodiacSystem: 'tropical',
              observerCenter: 'geocentric',
              eclipticEpoch: 'trueOfDate',
              houseSystem: 'placidus',
              traditionalMode: false,
              includeMinorAspects: false,
            },
          };
        }),

      toggleTheme: () => set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),
      toggleLang: () => set((s) => ({ lang: s.lang === 'zh' ? 'en' : 'zh' })),
      cycleLabelMode: () =>
        set((s) => ({
          labelMode:
            s.labelMode === 'glyph_text'
              ? 'glyph'
              : s.labelMode === 'glyph'
                ? 'text'
                : 'glyph_text',
        })),
      setActiveTab: (activeTab) => set({ activeTab }),
      toggleWheelCollapsed: () => set((s) => ({ wheelCollapsed: !s.wheelCollapsed })),
      toggleSpatioPanel: () => set((s) => ({ spatioPanelOpen: !s.spatioPanelOpen })),
      setHoveredBody: (hoveredBody) => set({ hoveredBody }),
      setSelectedBody: (selectedBody) =>
        set({
          selectedBody,
          inspectedItem: selectedBody ? { kind: 'body', id: selectedBody } : null,
        }),
      setHoveredAspectId: (hoveredAspectId) => set({ hoveredAspectId }),
      setInspectedItem: (inspectedItem) =>
        set({
          inspectedItem,
          selectedBody: inspectedItem?.kind === 'body' ? inspectedItem.id : null,
        }),
      setIsPlaying: (isPlaying) => set({ isPlaying }),
      setPlayStepMinutes: (playStepMinutes) => set({ playStepMinutes }),

      saveCurrentAsProfile: (name, notes) => {
        const s = get();
        const nowIso = new Date().toISOString();
        const id = `prof-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const entry: SavedProfile = {
          id,
          name: name.trim() || 'Untitled Chart',
          notes: notes.trim(),
          utcIso: new Date(s.utcMs).toISOString(),
          location: { ...s.location },
          tags: [],
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        set({
          profiles: [entry, ...s.profiles],
          activeProfileId: id,
        });
      },

      loadProfile: (id) => {
        const found = get().profiles.find((p) => p.id === id);
        if (!found) return;
        const ms = Date.parse(found.utcIso);
        if (Number.isNaN(ms)) return;
        set({
          utcMs: ms,
          location: { ...found.location },
          activeProfileId: found.id,
          isPlaying: false,
        });
      },

      deleteProfile: (id) =>
        set((s) => ({
          profiles: s.profiles.filter((p) => p.id !== id),
          activeProfileId: s.activeProfileId === id ? null : s.activeProfileId,
        })),

      importProfiles: (incoming) =>
        set((s) => {
          const existingIds = new Set(s.profiles.map((p) => p.id));
          const merged = [
            ...incoming.filter((p) => p && p.id && !existingIds.has(p.id)),
            ...s.profiles,
          ];
          return { profiles: merged };
        }),
    }),
    {
      name: 'astrotable-storage-v2',
      storage: createJSONStorage(() => safeStorage),
      partialize: (state) => ({
        location: state.location,
        settings: state.settings,
        theme: state.theme,
        lang: state.lang,
        labelMode: state.labelMode,
        spatioPanelOpen: state.spatioPanelOpen,
        profiles: state.profiles,
        partnerName: state.partnerName,
        partnerUtcMs: state.partnerUtcMs,
        partnerLocation: state.partnerLocation,
        firdariaNightNodes: state.firdariaNightNodes,
      }),
      merge: (persisted, current) => {
        const p = (persisted as Partial<AstroState>) || {};
        return {
          ...current,
          ...p,
          settings: {
            ...current.settings,
            ...(p.settings || {}),
            aspectOrbs: {
              ...DEFAULT_ASPECT_ORBS,
              ...(p.settings?.aspectOrbs || {}),
            },
            enabledAspects: {
              ...DEFAULT_ENABLED_ASPECTS,
              ...(p.settings?.enabledAspects || {}),
            },
            visibleWheelBodies: {
              ...DEFAULT_VISIBLE_WHEEL_BODIES,
              ...(p.settings?.visibleWheelBodies || {}),
            },
          },
        };
      },
    }
  )
);
