import React, { useState } from 'react';
import { BookOpen, Table2 } from 'lucide-react';
import { ChartSnapshot, DignityKind, SolarCondition, TraditionalPlanet } from '../engine/types';
import { getDegreeEssentialRulers } from '../engine/dignities';
import { formatDms, formatLocalDateTime, pad2 } from '../engine/math';
import { ZODIAC_SIGNS } from '../engine/zodiac';
import {
  ASPECT_LABELS,
  BODY_LABELS,
  LOT_LABELS,
  SOLAR_CONDITION_LABELS,
  UI_TEXT,
} from '../i18n/translations';
import { useAstroStore } from '../store/useAstroStore';
import { AspectGlyph, BodyGlyph, ELEMENT_COLOR_VAR, SignGlyph } from './Glyphs';
import { ClassicalReferenceSheet } from './ClassicalReferenceSheet';

interface DignitiesTableProps {
  snapshot: ChartSnapshot;
}

function solarBadgeClass(cond: SolarCondition): string {
  switch (cond) {
    case 'cazimi':
      return 'bg-amber-500/20 text-amber-400 border-amber-500/50 font-semibold';
    case 'combust':
      return 'bg-red-500/15 text-red-400 border-red-500/40';
    case 'under_beams':
      return 'bg-orange-500/12 text-orange-400 border-orange-500/35';
    default:
      return 'obs-elevated text-[var(--text-secondary)] obs-border';
  }
}

function formatDignityKinds(kinds: DignityKind[], lang: 'zh' | 'en'): string {
  return kinds
    .map((k) => {
      switch (k) {
        case 'domicile':
          return lang === 'zh' ? '庙' : 'Dom';
        case 'exaltation':
          return lang === 'zh' ? '旺' : 'Exalt';
        case 'triplicity':
          return lang === 'zh' ? '三分' : 'Trip';
        case 'term':
          return lang === 'zh' ? '界' : 'Term';
        case 'face':
          return lang === 'zh' ? '面' : 'Face';
      }
    })
    .join('+');
}

export const DignitiesTable: React.FC<DignitiesTableProps> = ({ snapshot }) => {
  const { lang, hoveredBody, selectedBody, setHoveredBody, setSelectedBody } = useAstroStore();
  const [viewMode, setViewMode] = useState<'analysis' | 'reference'>('analysis');
  const t = UI_TEXT[lang];
  const { dignities } = snapshot;
  const activeFocus = hoveredBody ?? selectedBody;

  const syzSign = ZODIAC_SIGNS[Math.floor(dignities.prenatalSyzygyLon / 30) % 12];
  const almutenTooltip = (Object.entries(dignities.almutenScores) as Array<[TraditionalPlanet, number]>)
    .sort((a, b) => b[1] - a[1])
    .map(([p, sc]) => `${BODY_LABELS[p][lang]}: ${sc}`)
    .join(' · ');

  return (
    <div className="flex flex-col h-full overflow-auto">
      {/* Classical Sect & Chart Conditions Strip */}
      <div className="px-3 py-2 border-b obs-border bg-[var(--bg-elevated)]/40 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3 font-mono-num">
          <span className="flex items-center gap-1.5">
            <span className="text-[var(--text-muted)] uppercase text-[10px]">{t.sect}</span>
            <span
              className={`px-2 py-0.5 rounded border text-[11px] font-medium ${
                dignities.isDayChart
                  ? 'border-amber-500/40 bg-amber-500/12 text-amber-400'
                  : 'border-violet-500/40 bg-violet-500/12 text-violet-400'
              }`}
            >
              {dignities.isDayChart ? t.dayChart : t.nightChart} ·{' '}
              {BODY_LABELS[dignities.sectLight][lang]}
            </span>
          </span>

          <span className="flex items-center gap-1.5 text-[11px]">
            <span className="text-[var(--text-muted)]">
              {lang === 'zh' ? '七曜值日' : 'Day Ruler'}:
            </span>
            <BodyGlyph
              id={snapshot.calendars.planetaryTime.planetaryDayRuler}
              size={13}
              color="var(--accent-amber)"
            />
            <span className="font-medium">
              {BODY_LABELS[snapshot.calendars.planetaryTime.planetaryDayRuler][lang]}
            </span>
          </span>

          <span className="flex items-center gap-1.5 text-[11px]">
            <span className="text-[var(--text-muted)]">
              {lang === 'zh' ? '当前行星时' : 'Hour Ruler'}:
            </span>
            <BodyGlyph
              id={snapshot.calendars.planetaryTime.currentHourRuler}
              size={13}
              color="var(--accent-primary)"
            />
            <span className="font-medium">
              {BODY_LABELS[snapshot.calendars.planetaryTime.currentHourRuler][lang]}
            </span>
          </span>

          <span
            className="flex items-center gap-1.5 text-[11px] cursor-help"
            title={`${lang === 'zh' ? 'Ibn Ezra 五点法 Almuten Figuris 积分（含产前朔望）' : 'Ibn Ezra 5-point Almuten Figuris Scores'}:\n${almutenTooltip}`}
          >
            <span className="text-[var(--text-muted)]">Almuten:</span>
            <BodyGlyph id={dignities.almutenFigurisCandidate} size={13} color="var(--accent-green)" />
            <span className="font-medium">
              {BODY_LABELS[dignities.almutenFigurisCandidate][lang]} (
              {dignities.almutenScores[dignities.almutenFigurisCandidate]})
            </span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] text-[var(--text-muted)] font-mono-num">
            {lang === 'zh'
              ? `产前${dignities.prenatalSyzygyType === 'new' ? '朔' : '望'}: ${syzSign.nameZh.slice(0, 2)} ${formatDms(dignities.prenatalSyzygyLon % 30, false, false)}`
              : `SAN (${dignities.prenatalSyzygyType === 'new' ? 'New' : 'Full'}): ${syzSign.abbr} ${formatDms(dignities.prenatalSyzygyLon % 30, false, false)}`}
          </span>

          {/* Mode Toggle: Live Dignity Analysis vs Classical Knowledge Quick-Reference Sheet */}
          <div className="inline-flex rounded border obs-border obs-panel p-0.5 text-[10.5px]">
            <button
              type="button"
              onClick={() => setViewMode('analysis')}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded transition-colors cursor-pointer ${
                viewMode === 'analysis'
                  ? 'bg-[var(--accent-primary)]/20 text-[var(--accent-primary)] font-medium'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Table2 className="w-3 h-3" />
              <span>{lang === 'zh' ? '尊贵分析' : 'Analysis'}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('reference')}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded transition-colors cursor-pointer ${
                viewMode === 'reference'
                  ? 'bg-amber-500/20 text-amber-400 font-medium'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <BookOpen className="w-3 h-3" />
              <span>{lang === 'zh' ? '古典速查表' : 'Reference'}</span>
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'reference' ? (
        <ClassicalReferenceSheet snapshot={snapshot} />
      ) : (
        <>
          {/* Classical 7 Planets Dignity Matrix */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs whitespace-nowrap">
              <thead className="obs-elevated border-b obs-border-strong text-[11px] text-[var(--text-secondary)]">
                <tr>
                  <th className="text-left px-2.5 py-1.5 font-medium">{lang === 'zh' ? '传统七曜' : 'Planet'}</th>
                  <th className="text-left px-2 py-1.5 font-medium">{lang === 'zh' ? '位置' : 'Position'}</th>
                  <th className="text-left px-2 py-1.5 font-medium">{lang === 'zh' ? '先天尊贵' : 'Essential'}</th>
                  <th className="text-right px-2 py-1.5 font-medium">{t.score}</th>
                  <th className="text-left px-2 py-1.5 font-medium">
                    {lang === 'zh' ? '庙 · 旺' : 'Dom · Ex'}
                  </th>
                  <th className="text-left px-2 py-1.5 font-medium">
                    {lang === 'zh' ? '三分 (昼/夜/协)' : 'Triplicity (D/N/P)'}
                  </th>
                  <th className="text-left px-2 py-1.5 font-medium">
                    {lang === 'zh' ? '界 · 面 (度数区间)' : 'Term & Face Ranges'}
                  </th>
                  <th className="text-left px-2 py-1.5 font-medium">{t.solarCond}</th>
                  <th className="text-left px-2 py-1.5 font-medium">
                    {lang === 'zh' ? '区间/东出' : 'Sect/Phase'}
                  </th>
                  <th className="text-left px-2 py-1.5 font-medium">
                    {lang === 'zh' ? '受接纳 / 互容' : 'Reception / Mutual'}
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[var(--border-hairline)]">
                {dignities.planets.map((p) => {
                  const sign = ZODIAC_SIGNS[p.signIndex];
                  const isFocused = activeFocus === p.planet;
                  const tags: Array<{ label: string; cls: string; title?: string }> = [];
                  if (p.domicile) tags.push({ label: `${t.domicile} +5`, cls: 'bg-emerald-500/18 text-emerald-400 border-emerald-500/40' });
                  if (p.exaltation) tags.push({ label: `${t.exaltation} +4`, cls: 'bg-sky-500/18 text-sky-400 border-sky-500/40' });
                  if (p.triplicity) tags.push({ label: `${t.triplicity} +3`, cls: 'bg-teal-500/14 text-teal-400 border-teal-500/35' });
                  if (p.triplicityParticipating && !p.triplicity) {
                    tags.push({
                      label: lang === 'zh' ? '三分协管' : 'Trip(P)',
                      cls: 'bg-teal-500/8 text-teal-400/80 border-teal-500/25 border-dashed',
                      title:
                        lang === 'zh'
                          ? '多罗修斯三分协管主星（Participating），辅助支持，不计入主区间 +3 分'
                          : 'Dorothean Participating Triplicity ruler (supportive, +0 in strict sect scoring)',
                    });
                  }
                  if (p.term) tags.push({ label: `${t.term} +2`, cls: 'bg-indigo-500/14 text-indigo-400 border-indigo-500/35' });
                  if (p.face) tags.push({ label: `${t.face} +1`, cls: 'bg-slate-500/15 text-[var(--text-secondary)] obs-border' });
                  if (p.detriment) tags.push({ label: `${t.detriment} -5`, cls: 'bg-red-500/18 text-red-400 border-red-500/40' });
                  if (p.fall) tags.push({ label: `${t.fall} -4`, cls: 'bg-orange-500/18 text-orange-400 border-orange-500/40' });
                  if (p.peregrine && !p.detriment && !p.fall) {
                    tags.push({ label: t.peregrine, cls: 'obs-elevated text-[var(--text-muted)] obs-border' });
                  }

                  const [tripDay, tripNight, tripPart] = p.rulers.triplicity;
                  const [termStart, termEnd] = p.rulers.termRange;
                  const [faceStart, faceEnd] = p.rulers.faceRange;

              return (
                <tr
                  key={p.planet}
                  onMouseEnter={() => setHoveredBody(p.planet)}
                  onMouseLeave={() => setHoveredBody(null)}
                  onClick={() => setSelectedBody(selectedBody === p.planet ? null : p.planet)}
                  className={`cursor-pointer transition-colors ${
                    isFocused ? 'bg-[var(--accent-primary)]/14' : 'hover:bg-[var(--bg-hover)]/65'
                  }`}
                >
                  {/* Planet */}
                  <td className="px-2.5 py-2">
                    <div className="flex items-center gap-1.5">
                      <BodyGlyph
                        id={p.planet}
                        size={15}
                        color={isFocused ? 'var(--accent-primary)' : 'var(--text-primary)'}
                      />
                      <span className="font-medium">{BODY_LABELS[p.planet][lang]}</span>
                      {p.isPlanetaryDayRuler && (
                        <span
                          className="font-mono-num text-[9px] px-1 rounded bg-amber-500/20 text-amber-400 border border-amber-500/40"
                          title={t.planetaryDay}
                        >
                          DAY
                        </span>
                      )}
                      {p.isPlanetaryHourRuler && (
                        <span
                          className="font-mono-num text-[9px] px-1 rounded bg-sky-500/20 text-sky-400 border border-sky-500/40"
                          title={t.currentHour}
                        >
                          HR
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Position */}
                  <td className="px-2 py-2 font-mono-num">
                    <div className="flex items-center gap-1">
                      <SignGlyph signIndex={sign.index} size={13} color={ELEMENT_COLOR_VAR[sign.element]} />
                      <span>{formatDms(p.signDeg, false, false)}</span>
                      <span className="text-[11px]" style={{ color: ELEMENT_COLOR_VAR[sign.element] }}>
                        {lang === 'zh' ? sign.nameZh.slice(0, 2) : sign.abbr}
                      </span>
                    </div>
                  </td>

                  {/* Essential Tags */}
                  <td className="px-2 py-2">
                    <div className="flex flex-wrap gap-1">
                      {tags.map((tg) => (
                        <span
                          key={tg.label}
                          title={tg.title}
                          className={`font-mono-num text-[10px] px-1.5 py-0.2 rounded border ${tg.cls}`}
                        >
                          {tg.label}
                        </span>
                      ))}
                    </div>
                  </td>

                  {/* Score */}
                  <td className="px-2 py-2 text-right font-mono-num font-semibold">
                    <span
                      className={
                        p.essentialScore > 0
                          ? 'text-[var(--accent-green)]'
                          : p.essentialScore < 0
                            ? 'text-[var(--accent-red)]'
                            : 'text-[var(--text-muted)]'
                      }
                    >
                      {p.essentialScore > 0 ? `+${p.essentialScore}` : p.essentialScore}
                    </span>
                  </td>

                  {/* Domicile & Exaltation Rulers */}
                  <td className="px-2 py-2">
                    <div className="flex items-center gap-0.5 font-mono-num text-[10px]">
                      <span
                        title={`${lang === 'zh' ? '庙主' : 'Domicile'}: ${BODY_LABELS[p.rulers.domicile][lang]}`}
                        className={`inline-flex items-center px-1 py-0.5 rounded border ${
                          p.domicile
                            ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                            : 'obs-elevated obs-border'
                        }`}
                      >
                        <BodyGlyph id={p.rulers.domicile} size={11} />
                      </span>
                      <span
                        title={`${lang === 'zh' ? '旺主' : 'Exaltation'}: ${p.rulers.exaltation ? BODY_LABELS[p.rulers.exaltation][lang] : '—'}`}
                        className={`inline-flex items-center px-1 py-0.5 rounded border ${
                          p.exaltation
                            ? 'border-sky-500/50 bg-sky-500/15 text-sky-300'
                            : 'obs-elevated obs-border'
                        }`}
                      >
                        {p.rulers.exaltation ? (
                          <BodyGlyph id={p.rulers.exaltation} size={11} />
                        ) : (
                          <span className="text-[var(--text-muted)] px-0.5">·</span>
                        )}
                      </span>
                    </div>
                  </td>

                  {/* Triplicity (Day / Night / Participating) */}
                  <td className="px-2 py-2">
                    <div className="flex items-center gap-0.5 font-mono-num text-[10px]">
                      {[
                        { ruler: tripDay, roleZh: '昼', roleEn: 'D', active: dignities.isDayChart },
                        { ruler: tripNight, roleZh: '夜', roleEn: 'N', active: !dignities.isDayChart },
                        { ruler: tripPart, roleZh: '协', roleEn: 'P', active: false },
                      ].map((tr) => {
                        const isSelf = tr.ruler === p.planet;
                        return (
                          <span
                            key={tr.roleEn}
                            title={`${lang === 'zh' ? `三分${tr.roleZh}主` : `Triplicity (${tr.roleEn})`}: ${BODY_LABELS[tr.ruler][lang]}${tr.active ? (lang === 'zh' ? '（当前区间生效）' : ' (active sect)') : ''}`}
                            className={`inline-flex items-center gap-0.5 px-1 py-0.5 rounded border ${
                              tr.active && isSelf
                                ? 'border-teal-400 bg-teal-500/20 text-teal-300 font-semibold'
                                : tr.active
                                  ? 'border-teal-500/45 bg-teal-500/10 text-[var(--text-primary)]'
                                  : isSelf
                                    ? 'border-teal-500/35 border-dashed text-teal-400/90'
                                    : 'obs-elevated/60 obs-border text-[var(--text-muted)]'
                            }`}
                          >
                            <BodyGlyph id={tr.ruler} size={10} />
                            <span className="text-[8.5px] opacity-75">
                              {lang === 'zh' ? tr.roleZh : tr.roleEn}
                            </span>
                          </span>
                        );
                      })}
                    </div>
                  </td>

                  {/* Term & Face with Exact Degree Intervals */}
                  <td className="px-2 py-2">
                    <div className="flex items-center gap-1 font-mono-num text-[10px]">
                      <span
                        title={`${lang === 'zh' ? '埃及界主' : 'Egyptian Term'}: ${BODY_LABELS[p.rulers.term][lang]} (${pad2(termStart)}°–${pad2(termEnd)}° ${lang === 'zh' ? sign.nameZh : sign.nameEn})`}
                        className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border ${
                          p.term
                            ? 'border-indigo-400 bg-indigo-500/20 text-indigo-300 font-semibold'
                            : 'obs-elevated/70 obs-border text-[var(--text-secondary)]'
                        }`}
                      >
                        <span className="text-[9px] text-[var(--text-muted)]">
                          {lang === 'zh' ? '界' : 'T'}
                        </span>
                        <BodyGlyph id={p.rulers.term} size={10} />
                        <span>
                          {pad2(termStart)}–{pad2(termEnd)}°
                        </span>
                      </span>
                      <span
                        title={`${lang === 'zh' ? `迦勒底第${p.rulers.faceDecan}面/十度主` : `Chaldean Face Decan ${p.rulers.faceDecan}`}: ${BODY_LABELS[p.rulers.face][lang]} (${pad2(faceStart)}°–${pad2(faceEnd)}°)`}
                        className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border ${
                          p.face
                            ? 'border-amber-400/60 bg-amber-500/15 text-amber-300 font-semibold'
                            : 'obs-elevated/70 obs-border text-[var(--text-secondary)]'
                        }`}
                      >
                        <span className="text-[9px] text-[var(--text-muted)]">
                          {lang === 'zh' ? '面' : 'F'}
                        </span>
                        <BodyGlyph id={p.rulers.face} size={10} />
                        <span>
                          {pad2(faceStart)}–{pad2(faceEnd)}°
                        </span>
                      </span>
                    </div>
                  </td>

                  {/* Solar Condition */}
                  <td className="px-2 py-2 font-mono-num">
                    <div className="flex items-center gap-1.5">
                      <span className={`text-[10px] px-1.5 py-0.2 rounded border ${solarBadgeClass(p.solarCondition)}`}>
                        {SOLAR_CONDITION_LABELS[p.solarCondition][lang]}
                      </span>
                      {p.planet !== 'Sun' && (
                        <span className="text-[10px] text-[var(--text-muted)]">
                          {p.elongationFromSun.toFixed(1)}°
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Sect / Orientality / Hayz */}
                  <td className="px-2 py-2 font-mono-num text-[10px]">
                    <div className="flex items-center gap-1">
                      <span
                        className={`px-1.5 py-0.2 rounded border ${
                          p.sectStatus === 'in_sect'
                            ? 'border-emerald-500/35 text-emerald-400 bg-emerald-500/10'
                            : 'obs-border text-[var(--text-muted)]'
                        }`}
                      >
                        {p.sectStatus === 'in_sect' ? t.inSect : t.contrarySect}
                      </span>
                      {p.orientality !== 'none' && (
                        <span className="text-[var(--text-secondary)]">
                          {p.orientality === 'oriental' ? t.oriental : t.occidental}
                        </span>
                      )}
                      {p.hayz && (
                        <span
                          className="px-1 rounded bg-amber-500/15 text-amber-400 font-semibold"
                          title={lang === 'zh' ? '得时得位（合区间 · 主半球地平上 · 同性星座）' : 'In Hayz (In sect · Above horizon · Proper gender sign)'}
                        >
                          {t.hayz}
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Aspect-Aware Classical Receptions & Mutual Receptions */}
                  <td className="px-2 py-2 text-[11px]">
                    <div className="flex items-center gap-1 flex-wrap">
                      {p.receptions.length === 0 ? (
                        <span
                          className="text-[var(--text-muted)]"
                          title={lang === 'zh' ? '无成相位的古典接纳或互容' : 'No aspected reception or mutual reception'}
                        >
                          —
                        </span>
                      ) : (
                        p.receptions.map((rec, i) => {
                          const hostDigText = formatDignityKinds(rec.dignities, lang);
                          const mutDigText = rec.mutualDignities
                            ? formatDignityKinds(rec.mutualDignities, lang)
                            : '';
                          const aspText = rec.aspectType
                            ? ASPECT_LABELS[rec.aspectType][lang]
                            : lang === 'zh'
                              ? '无相位（星座互容）'
                              : 'Sign-only (no aspect)';

                          const tooltip = rec.mutual
                            ? lang === 'zh'
                              ? `互容：${BODY_LABELS[rec.host].zh}(${hostDigText})接纳${BODY_LABELS[p.planet].zh} ⇄ ${BODY_LABELS[p.planet].zh}(${mutDigText})接纳${BODY_LABELS[rec.host].zh} · ${aspText}`
                              : `Mutual Reception: ${BODY_LABELS[rec.host].en} (${hostDigText}) ⇄ ${BODY_LABELS[p.planet].en} (${mutDigText}) · ${aspText}`
                            : lang === 'zh'
                              ? `受接纳：${BODY_LABELS[rec.host].zh}以「${hostDigText}」尊贵通过${aspText}接纳${BODY_LABELS[p.planet].zh}`
                              : `Received by ${BODY_LABELS[rec.host].en} (${hostDigText}) via ${aspText}`;

                          return (
                            <span
                              key={`${rec.host}-${i}`}
                              title={tooltip}
                              className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded border font-mono-num text-[10px] ${
                                rec.mutual
                                  ? 'border-amber-500/55 bg-amber-500/14 text-amber-400 font-medium'
                                  : 'border-sky-500/40 bg-sky-500/10 text-sky-400'
                              }`}
                            >
                              <span>{rec.mutual ? (lang === 'zh' ? '互容' : 'MR') : lang === 'zh' ? '受' : 'By'}</span>
                              <BodyGlyph id={rec.host} size={11} />
                              <span>
                                ({hostDigText}
                                {rec.mutual && mutDigText ? `⇄${mutDigText}` : ''})
                              </span>
                              {rec.aspectType ? (
                                <AspectGlyph type={rec.aspectType} size={10} />
                              ) : (
                                <span className="text-[9px] opacity-75">
                                  {lang === 'zh' ? '无相' : 'no asp'}
                                </span>
                              )}
                            </span>
                          );
                        })
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Five Classical Key Points: Sun, Moon, Part of Fortune, ASC, Prenatal New Moon */}
      <div className="px-3 pt-3">
        <div className="obs-elevated/35 border obs-border rounded-md overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-b obs-border bg-[var(--bg-elevated)]/55">
            <span className="font-mono-num text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              {lang === 'zh'
                ? '五大核心点（日 · 月 · 福点 · 上升 · 出生前最后一次新月）'
                : '5 Classical Key Points (Sun · Moon · Fortune · ASC · Prenatal New Moon)'}
            </span>
            <span className="font-mono-num text-[10px] text-[var(--text-muted)]">
              {lang === 'zh' ? '含五重先天尊贵主星（庙/旺/三分/界/面）' : 'With 5-fold Essential Rulers'}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[11px] whitespace-nowrap">
              <thead className="border-b obs-border text-[10px] text-[var(--text-muted)]">
                <tr>
                  <th className="text-left px-2.5 py-1 font-medium">{lang === 'zh' ? '核心点' : 'Point'}</th>
                  <th className="text-left px-2 py-1 font-medium">{lang === 'zh' ? '星座与度数' : 'Sign & Deg'}</th>
                  <th className="text-center px-2 py-1 font-medium">{lang === 'zh' ? '宫位' : 'House'}</th>
                  <th className="text-left px-2 py-1 font-medium">{lang === 'zh' ? '庙 · 旺' : 'Dom · Ex'}</th>
                  <th className="text-left px-2 py-1 font-medium">{lang === 'zh' ? '三分 (昼/夜/协)' : 'Trip (D/N/P)'}</th>
                  <th className="text-left px-2 py-1 font-medium">{lang === 'zh' ? '界 · 面 (区间)' : 'Term & Face'}</th>
                  <th className="text-left px-2 py-1 font-medium">{lang === 'zh' ? '补充说明' : 'Notes'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)] font-mono-num">
                {(() => {
                  const sunBody = snapshot.bodies.find((b) => b.id === 'Sun');
                  const moonBody = snapshot.bodies.find((b) => b.id === 'Moon');
                  const pof = dignities.lots.find((l) => l.id === 'PartOfFortune');
                  const ascLon = snapshot.houses.asc;
                  const pnm = dignities.prenatalNewMoon;

                  const rows = [
                    sunBody
                      ? {
                          key: 'Sun',
                          glyphId: 'Sun' as const,
                          label: lang === 'zh' ? '太阳' : 'Sun',
                          lon: sunBody.ecliptic.lon,
                          house: sunBody.house,
                          rulers: getDegreeEssentialRulers(sunBody.ecliptic.lon),
                          note: dignities.isDayChart
                            ? lang === 'zh'
                              ? '昼生盘区间主光'
                              : 'Day Sect Light'
                            : lang === 'zh'
                              ? '夜生盘地平下'
                              : 'Below Horizon (Night)',
                          clickableId: 'Sun' as const,
                        }
                      : null,
                    moonBody
                      ? {
                          key: 'Moon',
                          glyphId: 'Moon' as const,
                          label: lang === 'zh' ? '月亮' : 'Moon',
                          lon: moonBody.ecliptic.lon,
                          house: moonBody.house,
                          rulers: getDegreeEssentialRulers(moonBody.ecliptic.lon),
                          note: !dignities.isDayChart
                            ? lang === 'zh'
                              ? '夜生盘区间主光'
                              : 'Night Sect Light'
                            : lang === 'zh'
                              ? `月相 ${snapshot.observatory.moonPhaseDeg.toFixed(0)}°`
                              : `Phase ${snapshot.observatory.moonPhaseDeg.toFixed(0)}°`,
                          clickableId: 'Moon' as const,
                        }
                      : null,
                    pof
                      ? {
                          key: 'PartOfFortune',
                          glyphId: 'PartOfFortune' as const,
                          label: lang === 'zh' ? '福点' : 'Part of Fortune',
                          lon: pof.lon,
                          house: pof.house,
                          rulers: getDegreeEssentialRulers(pof.lon),
                          note: pof.formulaLabel,
                          clickableId: 'PartOfFortune' as const,
                        }
                      : null,
                    {
                      key: 'ASC',
                      glyphId: 'ASC' as const,
                      label: lang === 'zh' ? '上升点 (ASC)' : 'Ascendant',
                      lon: ascLon,
                      house: 1,
                      rulers: getDegreeEssentialRulers(ascLon),
                      note:
                        lang === 'zh'
                          ? `命主星：${BODY_LABELS[getDegreeEssentialRulers(ascLon).domicile].zh}`
                          : `Chart Ruler: ${BODY_LABELS[getDegreeEssentialRulers(ascLon).domicile].en}`,
                      clickableId: 'ASC' as const,
                    },
                    pnm
                      ? {
                          key: 'PrenatalNewMoon',
                          glyphId: 'Moon' as const,
                          label: lang === 'zh' ? '产前最后一次新月' : 'Prenatal New Moon',
                          lon: pnm.lon,
                          house: pnm.house,
                          rulers: pnm.rulers,
                          note: `${formatLocalDateTime(pnm.utcDate, snapshot.location.timezone, snapshot.location.manualUtcOffsetMinutes)} (${lang === 'zh' ? `前 ${pnm.daysBeforeChart.toFixed(1)} 天` : `-${pnm.daysBeforeChart.toFixed(1)}d`})`,
                          clickableId: null,
                        }
                      : null,
                  ].filter((r): r is NonNullable<typeof r> => r !== null);

                  return rows.map((row) => {
                    const s = ZODIAC_SIGNS[Math.floor(row.lon / 30) % 12];
                    const sDeg = row.lon % 30;
                    const [tD, tN, tP] = row.rulers.triplicity;
                    return (
                      <tr
                        key={row.key}
                        onClick={() => row.clickableId && setSelectedBody(row.clickableId)}
                        className={row.clickableId ? 'hover:bg-[var(--bg-hover)]/55 cursor-pointer' : ''}
                      >
                        <td className="px-2.5 py-1.5 font-sans font-medium">
                          <span className="inline-flex items-center gap-1.5">
                            <BodyGlyph
                              id={row.glyphId}
                              size={12}
                              color={
                                row.key === 'Sun' || row.key === 'PartOfFortune'
                                  ? 'var(--accent-amber)'
                                  : 'var(--accent-primary)'
                              }
                            />
                            <span>{row.label}</span>
                          </span>
                        </td>
                        <td className="px-2 py-1.5">
                          <span className="inline-flex items-center gap-1">
                            <SignGlyph signIndex={s.index} size={12} color={ELEMENT_COLOR_VAR[s.element]} />
                            <span>{formatDms(sDeg, false, false)}</span>
                            <span style={{ color: ELEMENT_COLOR_VAR[s.element] }}>
                              {lang === 'zh' ? s.nameZh.slice(0, 2) : s.abbr}
                            </span>
                          </span>
                        </td>
                        <td className="px-2 py-1.5 text-center text-[var(--text-secondary)]">
                          H{row.house}
                        </td>
                        <td className="px-2 py-1.5">
                          <span className="inline-flex items-center gap-1">
                            <span title={BODY_LABELS[row.rulers.domicile][lang]}>
                              <BodyGlyph id={row.rulers.domicile} size={11} />
                            </span>
                            <span className="text-[var(--text-muted)]">/</span>
                            {row.rulers.exaltation ? (
                              <span title={BODY_LABELS[row.rulers.exaltation][lang]}>
                                <BodyGlyph id={row.rulers.exaltation} size={11} />
                              </span>
                            ) : (
                              <span className="text-[var(--text-muted)]">—</span>
                            )}
                          </span>
                        </td>
                        <td className="px-2 py-1.5">
                          <span className="inline-flex items-center gap-0.5 text-[10px]">
                            {[
                              { r: tD, act: dignities.isDayChart },
                              { r: tN, act: !dignities.isDayChart },
                              { r: tP, act: false },
                            ].map((tr, i) => (
                              <span
                                key={i}
                                className={`inline-flex items-center px-0.5 rounded ${
                                  tr.act ? 'text-teal-400 font-semibold' : 'text-[var(--text-muted)]'
                                }`}
                              >
                                <BodyGlyph id={tr.r} size={10} />
                              </span>
                            ))}
                          </span>
                        </td>
                        <td className="px-2 py-1.5 text-[10px]">
                          <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                            <span className="inline-flex items-center gap-0.5">
                              <span className="text-[var(--text-muted)]">{lang === 'zh' ? '界' : 'T'}</span>
                              <BodyGlyph id={row.rulers.term} size={10} />
                              <span>
                                {pad2(row.rulers.termRange[0])}–{pad2(row.rulers.termRange[1])}°
                              </span>
                            </span>
                            <span className="inline-flex items-center gap-0.5">
                              <span className="text-[var(--text-muted)]">{lang === 'zh' ? '面' : 'F'}</span>
                              <BodyGlyph id={row.rulers.face} size={10} />
                              <span>
                                {pad2(row.rulers.faceRange[0])}–{pad2(row.rulers.faceRange[1])}°
                              </span>
                            </span>
                          </span>
                        </td>
                        <td className="px-2 py-1.5 text-[10.5px] text-[var(--text-muted)] font-sans">
                          {row.note}
                        </td>
                      </tr>
                    );
                  });
                })()}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Lower Split: Mutual Receptions + Hellenistic/Arabic Lots */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 p-3 border-t obs-border-strong">
        {/* Mutual Receptions Card */}
        <div className="obs-elevated/40 border obs-border rounded-md p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono-num text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              {t.mutualReceptions} ({dignities.mutualReceptions.length})
            </span>
            <span className="font-mono-num text-[10px] text-[var(--text-muted)]">
              {lang === 'zh' ? '单向接纳需成托勒密相位' : 'One-way requires Ptolemaic aspect'}
            </span>
          </div>
          {dignities.mutualReceptions.length === 0 ? (
            <div className="text-xs text-[var(--text-muted)] py-2">{t.noMutualReceptions}</div>
          ) : (
            <div className="space-y-1.5">
              {dignities.mutualReceptions.map((mr) => {
                const pAInfo = dignities.planets.find((x) => x.planet === mr.planetA);
                const pBInfo = dignities.planets.find((x) => x.planet === mr.planetB);
                const signA = pAInfo ? ZODIAC_SIGNS[pAInfo.signIndex] : null;
                const signB = pBInfo ? ZODIAC_SIGNS[pBInfo.signIndex] : null;
                const bRecAText = formatDignityKinds(mr.bReceivesA, lang);
                const aRecBText = formatDignityKinds(mr.aReceivesB, lang);

                return (
                  <div
                    key={`${mr.planetA}-${mr.planetB}`}
                    className="px-2.5 py-2 rounded obs-panel border border-[var(--accent-amber)]/45 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 font-medium">
                        <BodyGlyph id={mr.planetA} size={14} color="var(--accent-amber)" />
                        <span>
                          {BODY_LABELS[mr.planetA][lang]}
                          {signA && (
                            <span className="ml-0.5 text-[10.5px] text-[var(--text-muted)]">
                              ({lang === 'zh' ? signA.nameZh.slice(0, 2) : signA.abbr})
                            </span>
                          )}
                        </span>
                        <span className="text-[var(--accent-amber)] font-mono-num">⇄</span>
                        <BodyGlyph id={mr.planetB} size={14} color="var(--accent-amber)" />
                        <span>
                          {BODY_LABELS[mr.planetB][lang]}
                          {signB && (
                            <span className="ml-0.5 text-[10.5px] text-[var(--text-muted)]">
                              ({lang === 'zh' ? signB.nameZh.slice(0, 2) : signB.abbr})
                            </span>
                          )}
                        </span>
                      </div>

                      {mr.aspectType ? (
                        <span className="inline-flex items-center gap-1 font-mono-num text-[10.5px] px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/35">
                          <AspectGlyph type={mr.aspectType} size={11} />
                          <span>{ASPECT_LABELS[mr.aspectType][lang]}</span>
                          {mr.aspectOrb !== null && <span>Δ{formatDms(mr.aspectOrb, false, false)}</span>}
                        </span>
                      ) : (
                        <span className="font-mono-num text-[10px] px-1.5 py-0.2 rounded obs-elevated border obs-border text-[var(--text-muted)]">
                          {lang === 'zh' ? '无相位 · 星座互容' : 'Sign-only (No Aspect)'}
                        </span>
                      )}
                    </div>

                    <div className="text-[11px] text-[var(--text-secondary)]">
                      {lang === 'zh'
                        ? `${BODY_LABELS[mr.planetB].zh}以「${bRecAText}」接纳${BODY_LABELS[mr.planetA].zh} · ${BODY_LABELS[mr.planetA].zh}以「${aRecBText}」接纳${BODY_LABELS[mr.planetB].zh}`
                        : `${BODY_LABELS[mr.planetB].en} receives ${BODY_LABELS[mr.planetA].en} (${bRecAText}) · ${BODY_LABELS[mr.planetA].en} receives ${BODY_LABELS[mr.planetB].en} (${aRecBText})`}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Arabic / Hellenistic Lots Card */}
        <div className="obs-elevated/40 border obs-border rounded-md p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono-num text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              {t.arabicLots}
            </span>
            <span className="font-mono-num text-[10px] text-[var(--text-muted)]">
              {snapshot.settings.sectFormulaForLots
                ? dignities.isDayChart
                  ? 'DAY FORMULA'
                  : 'NIGHT FORMULA'
                : 'DAY FORMULA FIXED'}
            </span>
          </div>
          <div className="divide-y divide-[var(--border-hairline)]">
            {dignities.lots.map((lot) => {
              const sign = ZODIAC_SIGNS[lot.signIndex];
              return (
                <div
                  key={lot.id}
                  className="flex items-center justify-between py-1.5 text-xs gap-2"
                >
                  <div className="min-w-0">
                    <span className="font-medium">{LOT_LABELS[lot.id][lang]}</span>
                    <span className="ml-2 font-mono-num text-[10px] text-[var(--text-muted)]">
                      {lot.formulaLabel}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 font-mono-num shrink-0">
                    <span className="flex items-center gap-1">
                      <SignGlyph signIndex={sign.index} size={12} color={ELEMENT_COLOR_VAR[sign.element]} />
                      <span>{formatDms(lot.signDeg, false, false)}</span>
                      <span style={{ color: ELEMENT_COLOR_VAR[sign.element] }}>
                        {lang === 'zh' ? sign.nameZh.slice(0, 2) : sign.abbr}
                      </span>
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">H{lot.house}</span>
                    <span title={BODY_LABELS[lot.ruler][lang]}>
                      <BodyGlyph id={lot.ruler} size={12} color="var(--text-secondary)" />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
        </>
      )}
    </div>
  );
};
