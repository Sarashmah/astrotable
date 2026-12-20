import React from 'react';
import { RotateCcw } from 'lucide-react';
import { ASPECT_DEFINITIONS, DEFAULT_ASPECT_ORBS } from '../engine/aspects';
import { AspectDefinition, AspectTypeId } from '../engine/types';
import { ASPECT_LABELS, UI_TEXT } from '../i18n/translations';
import { useAstroStore } from '../store/useAstroStore';
import { AspectGlyph } from './Glyphs';

interface AspectOrbEditorProps {
  compact?: boolean;
}

function getNatureColor(nature: AspectDefinition['nature']): string {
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

function splitDegMin(degFloat: number): { deg: number; min: number } {
  const clamped = Math.max(0, Math.min(15, degFloat));
  let deg = Math.floor(clamped + 1e-7);
  let min = Math.round((clamped - deg) * 60);
  if (min === 60) {
    deg += 1;
    min = 0;
  }
  return { deg, min };
}

export const AspectOrbEditor: React.FC<AspectOrbEditorProps> = ({ compact = false }) => {
  const {
    lang,
    settings,
    updateSettings,
    setAspectOrb,
    toggleAspectEnabled,
    resetAspectOrbs,
  } = useAstroStore();
  const t = UI_TEXT[lang];

  const defs = ASPECT_DEFINITIONS.filter((d) => d.major || settings.includeMinorAspects);

  const handleDegChange = (type: AspectTypeId, rawDeg: string, curMin: number) => {
    const d = Math.max(0, Math.min(15, parseInt(rawDeg, 10) || 0));
    const next = d === 15 ? 15 : d + curMin / 60;
    setAspectOrb(type, next);
  };

  const handleMinChange = (type: AspectTypeId, curDeg: number, rawMin: string) => {
    const m = Math.max(0, Math.min(59, parseInt(rawMin, 10) || 0));
    const next = Math.min(15, curDeg + m / 60);
    setAspectOrb(type, next);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-3">
          <span className="font-mono-num font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            {lang === 'zh' ? '各相位允许度独立调节' : 'Per-Aspect Independent Orbs'}
          </span>
          <label className="flex items-center gap-1.5 text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={settings.includeMinorAspects}
              onChange={(e) => updateSettings({ includeMinorAspects: e.target.checked })}
              className="accent-[var(--accent-primary)] cursor-pointer"
            />
            {t.includeMinor}
          </label>
        </div>

        <button
          type="button"
          onClick={resetAspectOrbs}
          className="flex items-center gap-1 px-2 py-0.5 rounded border obs-border obs-panel hover:bg-[var(--bg-hover)] text-[10.5px] font-mono-num text-[var(--text-secondary)] cursor-pointer"
          title={lang === 'zh' ? '恢复托勒密主相位 8°30′ 默认值' : 'Reset Ptolemaic defaults (8°30′)'}
        >
          <RotateCcw className="w-3 h-3" />
          <span>{lang === 'zh' ? "重置默认 (托勒密 8°30')" : "Reset (Ptolemaic 8°30')"}</span>
        </button>
      </div>

      <div
        className={`grid gap-1.5 ${
          compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2 2xl:grid-cols-3'
        }`}
      >
        {defs.map((def) => {
          const enabled = settings.enabledAspects?.[def.id] ?? true;
          const orbDeg = settings.aspectOrbs?.[def.id] ?? DEFAULT_ASPECT_ORBS[def.id];
          const { deg, min } = splitDegMin(orbDeg);
          const color = getNatureColor(def.nature);

          return (
            <div
              key={def.id}
              className={`flex items-center justify-between gap-2 px-2 py-1 rounded border obs-border transition-opacity ${
                enabled ? 'obs-panel' : 'obs-elevated/40 opacity-55'
              }`}
            >
              {/* Toggle + Glyph + Name */}
              <label className="flex items-center gap-1.5 min-w-[92px] cursor-pointer text-[11px]">
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={() => toggleAspectEnabled(def.id)}
                  className="accent-[var(--accent-primary)] cursor-pointer"
                />
                <AspectGlyph type={def.id} size={13} color={color} />
                <span className="font-medium truncate">
                  {ASPECT_LABELS[def.id][lang]}
                </span>
              </label>

              {/* Slider */}
              <input
                type="range"
                min={0}
                max={15}
                step={0.25}
                disabled={!enabled}
                value={orbDeg}
                onChange={(e) => setAspectOrb(def.id, Number(e.target.value))}
                className="flex-1 min-w-[54px] accent-[var(--accent-primary)] cursor-pointer"
              />

              {/* Degree & Arcminute Exact Inputs (e.g. 8°30') */}
              <div className="flex items-center gap-0.5 font-mono-num text-[11px] shrink-0">
                <input
                  type="text"
                  inputMode="numeric"
                  disabled={!enabled}
                  value={String(deg)}
                  onChange={(e) => handleDegChange(def.id, e.target.value, min)}
                  className="w-8 px-1 py-0.5 text-center rounded obs-elevated border obs-border outline-none focus:border-[var(--accent-primary)]"
                  aria-label={`${def.id} degrees`}
                />
                <span className="text-[var(--text-muted)]">°</span>
                <input
                  type="text"
                  inputMode="numeric"
                  disabled={!enabled}
                  value={String(min).padStart(2, '0')}
                  onChange={(e) => handleMinChange(def.id, deg, e.target.value)}
                  className="w-8 px-1 py-0.5 text-center rounded obs-elevated border obs-border outline-none focus:border-[var(--accent-primary)]"
                  aria-label={`${def.id} arcminutes`}
                />
                <span className="text-[var(--text-muted)]">&apos;</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
