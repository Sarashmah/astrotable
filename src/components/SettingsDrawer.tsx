import React from 'react';
import { X } from 'lucide-react';
import {
  AyanamsaId,
  ChartSnapshot,
  EclipticEpoch,
  HouseSystemId,
  ObserverCenter,
  PlanetCenterId,
  ZodiacSystem,
} from '../engine/types';
import {
  AYANAMSA_LABELS,
  BODY_LABELS,
  EPOCH_LABELS,
  HOUSE_SYSTEM_GROUPS,
  HOUSE_SYSTEM_LABELS,
  OBSERVER_CENTER_LABELS,
  UI_TEXT,
  ZODIAC_SYSTEM_LABELS,
} from '../i18n/translations';
import { useAstroStore } from '../store/useAstroStore';
import { AspectOrbEditor } from './AspectOrbEditor';

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  snapshot: ChartSnapshot;
}

const AYANAMSAS: AyanamsaId[] = [
  'lahiri',
  'fagan_bradley',
  'true_spica',
  'aldebaran_15tau',
  'raman',
  'krishnamurti',
  'custom',
];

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

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({ open, onClose, snapshot }) => {
  const { settings, lang, updateSettings, applyPreset } = useAstroStore();
  const t = UI_TEXT[lang];

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[1px]">
      <div className="w-full max-w-md obs-panel border-l obs-border-strong h-full flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3 border-b obs-border">
          <h2 className="font-mono-num text-xs font-bold uppercase tracking-wider">
            {t.settings}
          </h2>
          <button onClick={onClose} className="p-1 rounded hover:bg-[var(--bg-hover)] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
          {/* Quick Presets */}
          <section className="space-y-2">
            <div className="font-mono-num text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              {lang === 'zh' ? '快捷体系预设' : 'Quick Presets'}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                onClick={() => applyPreset('modern')}
                className="px-2 py-1.5 rounded border obs-border hover:border-[var(--accent-primary)] hover:bg-[var(--bg-hover)] cursor-pointer font-medium"
              >
                {t.presetModern}
              </button>
              <button
                onClick={() => applyPreset('traditional')}
                className="px-2 py-1.5 rounded border obs-border hover:border-[var(--accent-amber)] hover:bg-[var(--bg-hover)] cursor-pointer font-medium"
              >
                {t.presetTraditional}
              </button>
              <button
                onClick={() => applyPreset('observatory')}
                className="px-2 py-1.5 rounded border obs-border hover:border-[var(--accent-green)] hover:bg-[var(--bg-hover)] cursor-pointer font-medium"
              >
                {t.presetAstro}
              </button>
            </div>
          </section>

          {/* Zodiac & Reference Frame Transformation */}
          <section className="space-y-3 pt-3 border-t obs-border">
            <div className="font-mono-num text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              {lang === 'zh' ? '黄道制与参考系变换' : 'Zodiac & Reference Frame'}
            </div>

            <label className="block space-y-1">
              <span className="text-[var(--text-secondary)]">
                {lang === 'zh' ? '黄道体系 (Zodiac)' : 'Zodiac System'}
              </span>
              <div className="grid grid-cols-3 gap-1">
                {(['tropical', 'sidereal', 'draconic'] as ZodiacSystem[]).map((z) => (
                  <button
                    key={z}
                    onClick={() => updateSettings({ zodiacSystem: z })}
                    className={`py-1.5 rounded border cursor-pointer font-medium ${
                      settings.zodiacSystem === z
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                        : 'obs-border hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    {ZODIAC_SYSTEM_LABELS[z][lang]}
                  </button>
                ))}
              </div>
            </label>

            {settings.zodiacSystem === 'sidereal' && (
              <div className="space-y-2 p-2.5 rounded obs-elevated border obs-border">
                <label className="block space-y-1">
                  <span className="text-[11px] text-[var(--text-secondary)]">
                    {lang === 'zh' ? '岁差体系 (Ayanamsa)' : 'Ayanamsa'}
                  </span>
                  <select
                    value={settings.ayanamsa}
                    onChange={(e) => updateSettings({ ayanamsa: e.target.value as AyanamsaId })}
                    className="w-full px-2 py-1.5 rounded obs-panel border obs-border outline-none"
                  >
                    {AYANAMSAS.map((a) => (
                      <option key={a} value={a}>
                        {AYANAMSA_LABELS[a][lang]}
                      </option>
                    ))}
                  </select>
                </label>

                {settings.ayanamsa === 'custom' && (
                  <label className="block space-y-1">
                    <span className="text-[11px] text-[var(--text-secondary)]">
                      {lang === 'zh' ? '自定义岁差偏移 (°)' : 'Custom Ayanamsa Offset (°)'}
                    </span>
                    <input
                      type="number"
                      step={0.01}
                      value={settings.customAyanamsaDeg}
                      onChange={(e) =>
                        updateSettings({ customAyanamsaDeg: Number(e.target.value) || 0 })
                      }
                      className="w-full px-2 py-1 rounded obs-panel border obs-border font-mono-num"
                    />
                  </label>
                )}
              </div>
            )}

            <label className="block space-y-1">
              <span className="text-[var(--text-secondary)]">
                {lang === 'zh' ? '观测中心 (Reference Center)' : 'Observer Center'}
              </span>
              <select
                value={settings.observerCenter}
                onChange={(e) => updateSettings({ observerCenter: e.target.value as ObserverCenter })}
                className="w-full px-2 py-1.5 rounded obs-elevated border obs-border outline-none"
              >
                {(['geocentric', 'topocentric', 'heliocentric', 'planetocentric'] as ObserverCenter[]).map(
                  (c) => (
                    <option key={c} value={c}>
                      {OBSERVER_CENTER_LABELS[c][lang]}
                    </option>
                  )
                )}
              </select>
            </label>

            {settings.observerCenter === 'planetocentric' && (
              <label className="block space-y-1">
                <span className="text-[var(--text-secondary)]">
                  {lang === 'zh' ? '行星心中心天体' : 'Center Planet'}
                </span>
                <select
                  value={settings.centerPlanet}
                  onChange={(e) => updateSettings({ centerPlanet: e.target.value as PlanetCenterId })}
                  className="w-full px-2 py-1.5 rounded obs-elevated border obs-border outline-none"
                >
                  {PLANET_CENTERS.map((p) => (
                    <option key={p} value={p}>
                      {BODY_LABELS[p][lang]}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="block space-y-1">
              <span className="text-[var(--text-secondary)]">
                {lang === 'zh' ? '分点历元 (Ecliptic Epoch)' : 'Ecliptic Epoch'}
              </span>
              <select
                value={settings.eclipticEpoch}
                onChange={(e) => updateSettings({ eclipticEpoch: e.target.value as EclipticEpoch })}
                className="w-full px-2 py-1.5 rounded obs-elevated border obs-border outline-none"
              >
                {(['trueOfDate', 'meanOfDate', 'j2000'] as EclipticEpoch[]).map((ep) => (
                  <option key={ep} value={ep}>
                    {EPOCH_LABELS[ep][lang]}
                  </option>
                ))}
              </select>
            </label>
          </section>

          {/* Houses & Nodes */}
          <section className="space-y-3 pt-3 border-t obs-border">
            <div className="font-mono-num text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              {lang === 'zh' ? '宫位制与虚点' : 'Houses & Nodes'}
            </div>

            <label className="block space-y-1">
              <span className="text-[var(--text-secondary)]">
                {lang === 'zh' ? '宫位制 (House System)' : 'House System'}
              </span>
              <select
                value={settings.houseSystem}
                onChange={(e) => updateSettings({ houseSystem: e.target.value as HouseSystemId })}
                className="w-full px-2 py-1.5 rounded obs-elevated border obs-border outline-none"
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
            </label>

            <div className="flex items-center justify-between">
              <span className="text-[var(--text-secondary)]">
                {lang === 'zh' ? '月亮交点算法' : 'Lunar Node Mode'}
              </span>
              <div className="flex rounded border obs-border overflow-hidden">
                {(['true', 'mean'] as const).map((nt) => (
                  <button
                    key={nt}
                    onClick={() => updateSettings({ nodeType: nt })}
                    className={`px-2.5 py-1 cursor-pointer ${
                      settings.nodeType === nt
                        ? 'bg-[var(--accent-primary)] text-white'
                        : 'obs-elevated hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    {nt === 'true'
                      ? lang === 'zh'
                        ? '真交点'
                        : 'True'
                      : lang === 'zh'
                        ? '平交点'
                        : 'Mean'}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Per-Aspect Orbs & Classical Rules */}
          <section className="space-y-3 pt-3 border-t obs-border">
            <AspectOrbEditor compact />

            <div className="pt-2 border-t obs-border space-y-2.5">
              <div className="font-mono-num text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                {lang === 'zh' ? '古典与历法规则' : 'Classical & Calendar Rules'}
              </div>
              {[
                {
                  key: 'traditionalMode' as const,
                  zh: '古典优先模式（星盘与定位星突出传统七曜）',
                  en: 'Traditional emphasis (Classical 7 rulers & display)',
                },
                {
                  key: 'sectFormulaForLots' as const,
                  zh: '阿拉伯点区分昼夜公式（夜盘反转福点）',
                  en: 'Use Day/Night sect formula for Arabic Lots',
                },
                {
                  key: 'useTrueSolarTimeForGanzhi' as const,
                  zh: '干支日/时柱使用当地真太阳时（含均时差）',
                  en: 'Use True Solar Time for Chinese Ganzhi Day/Hour pillars',
                },
                {
                  key: 'compareBaselineTropical' as const,
                  zh: '星表常驻显示回归基准对照列',
                  en: 'Always show Tropical baseline comparison column',
                },
                {
                  key: 'showEphemerisSource' as const,
                  zh: '在界面与 PDF 报表中显示星历表来源溯源',
                  en: 'Show ephemeris source & accuracy attribution in UI & PDF',
                },
              ].map((item) => (
                <label key={item.key} className="flex items-center justify-between gap-3 cursor-pointer">
                  <span className="text-[var(--text-secondary)]">{item[lang]}</span>
                  <input
                    type="checkbox"
                    checked={settings[item.key]}
                    onChange={(e) => updateSettings({ [item.key]: e.target.checked })}
                    className="w-4 h-4 accent-[var(--accent-primary)] cursor-pointer"
                  />
                </label>
              ))}
            </div>

            {/* Ephemeris Engine & Source Attribution Details */}
            <div className="pt-3 border-t obs-border space-y-1.5">
              <div className="font-mono-num text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                {lang === 'zh' ? '当前星历表与历算来源' : 'Active Ephemeris Source'}
              </div>
              <div className="p-2.5 rounded obs-elevated border obs-border space-y-1 text-[11px] text-[var(--text-secondary)]">
                <div className="font-mono-num font-semibold text-[var(--text-primary)]">
                  {snapshot.ephemerisSource.engineName}
                </div>
                <div>
                  {lang === 'zh'
                    ? snapshot.ephemerisSource.planetaryTheoryZh
                    : snapshot.ephemerisSource.planetaryTheoryEn}
                </div>
                <div>
                  {lang === 'zh'
                    ? snapshot.ephemerisSource.lunarTheoryZh
                    : snapshot.ephemerisSource.lunarTheoryEn}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--text-muted)]">
                  {snapshot.ephemerisSource.deltaTSource}
                </div>
                <div className="pt-1 border-t obs-border text-[var(--accent-primary)] text-[10.5px]">
                  {lang === 'zh'
                    ? snapshot.ephemerisSource.referenceComparisonZh
                    : snapshot.ephemerisSource.referenceComparisonEn}
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
