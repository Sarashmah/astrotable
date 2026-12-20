import React, { useMemo, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { AspectRecord, BodyId, ChartSnapshot } from '../engine/types';
import { formatDms } from '../engine/math';
import { ASPECT_LABELS, BODY_LABELS, UI_TEXT } from '../i18n/translations';
import { useAstroStore } from '../store/useAstroStore';
import { AspectGlyph, BodyGlyph } from './Glyphs';
import { AspectOrbEditor } from './AspectOrbEditor';

interface AspectarianViewProps {
  snapshot: ChartSnapshot;
}

function getNatureColor(nature: AspectRecord['nature']): string {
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

export const AspectarianView: React.FC<AspectarianViewProps> = ({ snapshot }) => {
  const {
    lang,
    settings,
    hoveredBody,
    hoveredAspectId,
    setHoveredBody,
    setHoveredAspectId,
  } = useAstroStore();
  const t = UI_TEXT[lang];
  const [natureFilter, setNatureFilter] = useState<'all' | 'declination' | AspectRecord['nature']>('all');
  const [showOrbEditor, setShowOrbEditor] = useState(true);

  const matrixBodies: BodyId[] = useMemo(() => {
    const base = snapshot.bodies
      .filter(
        (b) =>
          b.id !== 'SouthNode' &&
          (!settings.traditionalMode ||
            !['Uranus', 'Neptune', 'Pluto', 'MeanLilith'].includes(b.id))
      )
      .map((b) => b.id);
    if (settings.observerCenter === 'geocentric' || settings.observerCenter === 'topocentric') {
      base.push('ASC', 'MC');
    }
    return base;
  }, [snapshot.bodies, settings.traditionalMode, settings.observerCenter]);

  const filteredAspects = useMemo(() => {
    const allowed = new Set<BodyId>(matrixBodies);
    return snapshot.aspects.filter((a) => {
      if (!allowed.has(a.bodyA) || !allowed.has(a.bodyB)) return false;
      if (natureFilter === 'declination') return a.dimension === 'declination';
      if (natureFilter !== 'all' && a.nature !== natureFilter) return false;
      return true;
    });
  }, [snapshot.aspects, matrixBodies, natureFilter]);

  const aspectLookup = useMemo(() => {
    const map = new Map<string, AspectRecord[]>();
    for (const a of filteredAspects) {
      const k1 = `${a.bodyA}|${a.bodyB}`;
      const k2 = `${a.bodyB}|${a.bodyA}`;
      const l1 = map.get(k1) ?? [];
      l1.push(a);
      map.set(k1, l1);
      const l2 = map.get(k2) ?? [];
      l2.push(a);
      map.set(k2, l2);
    }
    return map;
  }, [filteredAspects]);

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Aspect Controls Bar */}
      <div className="px-3 py-2 border-b obs-border bg-[var(--bg-elevated)]/40 space-y-2 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded border obs-border overflow-hidden text-[11px]">
              {(
                [
                  { id: 'all', zh: '全部', en: 'All' },
                  { id: 'conjunction', zh: '合相', en: 'Conj' },
                  { id: 'harmonious', zh: '和谐', en: 'Harm' },
                  { id: 'hard', zh: '紧张', en: 'Hard' },
                  { id: 'minor', zh: '次相位', en: 'Minor' },
                  { id: 'declination', zh: '平行/赤纬', en: 'Parallel' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  onClick={() => setNatureFilter(f.id)}
                  className={`px-2 py-0.5 cursor-pointer ${
                    natureFilter === f.id
                      ? 'bg-[var(--accent-primary)] text-white font-medium'
                      : 'obs-panel hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]'
                  }`}
                >
                  {f[lang]}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowOrbEditor((v) => !v)}
            className={`flex items-center gap-1.5 px-2 py-0.5 rounded border text-[11px] font-medium cursor-pointer ${
              showOrbEditor
                ? 'border-[var(--accent-primary)]/60 bg-[var(--accent-primary)]/12 text-[var(--accent-primary)]'
                : 'obs-border obs-panel text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
            }`}
          >
            <SlidersHorizontal className="w-3 h-3" />
            <span>
              {lang === 'zh'
                ? showOrbEditor
                  ? '收起独立允许度 ▴'
                  : '展开独立允许度 ▾'
                : showOrbEditor
                  ? 'Hide Orb Controls ▴'
                  : 'Edit Individual Orbs ▾'}
            </span>
          </button>
        </div>

        {/* Per-Aspect Independent Orb Editor */}
        {showOrbEditor && (
          <div className="pt-2 border-t obs-border">
            <AspectOrbEditor />
          </div>
        )}
      </div>

      {/* Main Content: Lower-Triangular Aspectarian Grid + Sorted List */}
      <div className="flex-1 overflow-auto p-3 space-y-4">
        {/* Aspectarian Matrix */}
        <div>
          <div className="font-mono-num text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
            {t.aspectMatrix} ({filteredAspects.length})
          </div>
          <div className="overflow-x-auto pb-1">
            <table className="border-collapse font-mono-num text-[10px]">
              <tbody>
                {matrixBodies.map((rowBody, rIdx) => (
                  <tr key={rowBody}>
                    {matrixBodies.map((colBody, cIdx) => {
                      if (cIdx > rIdx) {
                        return <td key={colBody} className="w-11 h-10" />;
                      }
                      if (cIdx === rIdx) {
                        const isHov = hoveredBody === rowBody;
                        return (
                          <td
                            key={colBody}
                            onMouseEnter={() => setHoveredBody(rowBody)}
                            onMouseLeave={() => setHoveredBody(null)}
                            className={`w-11 h-10 border obs-border text-center cursor-pointer ${
                              isHov
                                ? 'bg-[var(--accent-primary)]/20 text-[var(--accent-primary)]'
                                : 'obs-elevated text-[var(--text-primary)]'
                            }`}
                            title={BODY_LABELS[rowBody][lang]}
                          >
                            <div className="flex flex-col items-center justify-center">
                              <BodyGlyph id={rowBody} size={14} />
                              <span className="text-[8px] text-[var(--text-muted)] leading-none mt-0.5">
                                {BODY_LABELS[rowBody].abbr}
                              </span>
                            </div>
                          </td>
                        );
                      }

                      const pairAspects = aspectLookup.get(`${rowBody}|${colBody}`) ?? [];
                      const asp =
                        pairAspects.find((x) => x.dimension === 'longitude') ?? pairAspects[0];
                      const decAsp = pairAspects.find(
                        (x) => x.dimension === 'declination' && x.id !== asp?.id
                      );
                      const isCellHovered =
                        pairAspects.some((x) => x.id === hoveredAspectId);
                      const isRowColHighlighted =
                        hoveredBody === rowBody || hoveredBody === colBody;

                      return (
                        <td
                          key={colBody}
                          onMouseEnter={() => asp && setHoveredAspectId(asp.id)}
                          onMouseLeave={() => setHoveredAspectId(null)}
                          className={`w-11 h-10 border obs-border text-center align-middle transition-colors ${
                            asp ? 'cursor-pointer' : ''
                          } ${
                            isCellHovered
                              ? 'bg-[var(--accent-primary)]/22'
                              : isRowColHighlighted
                                ? 'bg-[var(--bg-hover)]/65'
                                : 'obs-panel'
                          }`}
                          title={
                            pairAspects.length > 0
                              ? pairAspects
                                  .map(
                                    (x) =>
                                      `${BODY_LABELS[x.bodyA][lang]} ${ASPECT_LABELS[x.type][lang]} ${BODY_LABELS[x.bodyB][lang]} · Δ${formatDms(x.orb, false, false)}`
                                  )
                                  .join(' | ')
                              : undefined
                          }
                        >
                          {asp ? (
                            <div className="flex flex-col items-center justify-center leading-tight">
                              <div className="flex items-center gap-0.5">
                                <AspectGlyph
                                  type={asp.type}
                                  size={13}
                                  color={getNatureColor(asp.nature)}
                                />
                                {decAsp && (
                                  <span className="text-[9px] font-bold text-sky-400">
                                    {decAsp.type === 'parallel' ? '∥' : '∦'}
                                  </span>
                                )}
                              </div>
                              <span className="text-[8.5px] text-[var(--text-secondary)] mt-0.5">
                                {asp.orb.toFixed(1)}°
                                {asp.applying === true ? 'A' : asp.applying === false ? 'S' : ''}
                              </span>
                            </div>
                          ) : (
                            <span className="text-[var(--border-strong)]">·</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Sorted Exactness List */}
        <div>
          <div className="font-mono-num text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
            {t.aspectList}
          </div>
          <div className="border obs-border rounded overflow-hidden">
            <table className="w-full border-collapse text-xs">
              <thead className="obs-elevated border-b obs-border-strong text-[11px] text-[var(--text-secondary)]">
                <tr>
                  <th className="text-left px-3 py-1.5 font-medium">{lang === 'zh' ? '星体组合' : 'Pair'}</th>
                  <th className="text-left px-2.5 py-1.5 font-medium">{lang === 'zh' ? '相位' : 'Aspect'}</th>
                  <th className="text-right px-2.5 py-1.5 font-medium">{lang === 'zh' ? '实际角距' : 'Angle'}</th>
                  <th className="text-right px-2.5 py-1.5 font-medium">{t.exactness}</th>
                  <th className="text-right px-2.5 py-1.5 font-medium">{lang === 'zh' ? '允许度上限' : 'Max Orb'}</th>
                  <th className="text-center px-2.5 py-1.5 font-medium">{lang === 'zh' ? '动态' : 'Motion'}</th>
                  <th className="text-left px-3 py-1.5 font-medium w-28">{lang === 'zh' ? '精确度' : 'Strength'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {filteredAspects.map((asp) => {
                  const color = getNatureColor(asp.nature);
                  const isHov = hoveredAspectId === asp.id;
                  return (
                    <tr
                      key={asp.id}
                      onMouseEnter={() => setHoveredAspectId(asp.id)}
                      onMouseLeave={() => setHoveredAspectId(null)}
                      className={`cursor-pointer transition-colors ${
                        isHov ? 'bg-[var(--accent-primary)]/15' : 'hover:bg-[var(--bg-hover)]/60'
                      }`}
                    >
                      <td className="px-3 py-1.5">
                        <div className="flex items-center gap-1.5">
                          <BodyGlyph id={asp.bodyA} size={14} />
                          <span className="font-medium">{BODY_LABELS[asp.bodyA][lang]}</span>
                          <span className="text-[var(--text-muted)]">—</span>
                          <BodyGlyph id={asp.bodyB} size={14} />
                          <span className="font-medium">{BODY_LABELS[asp.bodyB][lang]}</span>
                        </div>
                      </td>
                      <td className="px-2.5 py-1.5">
                        <span className="inline-flex items-center gap-1.5 font-medium" style={{ color }}>
                          <AspectGlyph type={asp.type} size={13} color={color} />
                          {ASPECT_LABELS[asp.type][lang]}
                        </span>
                      </td>
                      <td className="px-2.5 py-1.5 text-right font-mono-num text-[var(--text-secondary)]">
                        {asp.dimension === 'declination'
                          ? `δ Δ${asp.orb.toFixed(2)}°`
                          : `${asp.actualAngle.toFixed(2)}°`}
                      </td>
                      <td className="px-2.5 py-1.5 text-right font-mono-num font-medium">
                        {formatDms(asp.orb, false, false)}
                      </td>
                      <td className="px-2.5 py-1.5 text-right font-mono-num text-[var(--text-muted)]">
                        {formatDms(asp.maxOrb, false, false)}
                      </td>
                      <td className="px-2.5 py-1.5 text-center font-mono-num text-[10px]">
                        {asp.applying === null ? (
                          <span className="text-[var(--text-muted)]">—</span>
                        ) : asp.applying ? (
                          <span className="px-1.5 py-0.2 rounded bg-sky-500/15 text-sky-400">
                            {t.applying}
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.2 rounded obs-elevated text-[var(--text-muted)]">
                            {t.separating}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-1.5">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${Math.round(asp.strength * 100)}%`, backgroundColor: color }}
                            />
                          </div>
                          <span className="font-mono-num text-[10px] text-[var(--text-muted)] w-7 text-right">
                            {Math.round(asp.strength * 100)}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
