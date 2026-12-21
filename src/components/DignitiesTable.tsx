import React from 'react';
import { ChartSnapshot, DignityKind, SolarCondition, TraditionalPlanet } from '../engine/types';
import { formatDms } from '../engine/math';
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

        <span className="text-[11px] text-[var(--text-muted)] font-mono-num">
          {lang === 'zh'
            ? `产前${dignities.prenatalSyzygyType === 'new' ? '朔' : '望'}: ${syzSign.nameZh.slice(0, 2)} ${formatDms(dignities.prenatalSyzygyLon % 30, false, false)}`
            : `SAN (${dignities.prenatalSyzygyType === 'new' ? 'New' : 'Full'}): ${syzSign.abbr} ${formatDms(dignities.prenatalSyzygyLon % 30, false, false)}`}
        </span>
      </div>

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
                {lang === 'zh' ? '五重主星' : '5 Rulers'}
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
              const tags: Array<{ label: string; cls: string }> = [];
              if (p.domicile) tags.push({ label: `${t.domicile} +5`, cls: 'bg-emerald-500/18 text-emerald-400 border-emerald-500/40' });
              if (p.exaltation) tags.push({ label: `${t.exaltation} +4`, cls: 'bg-sky-500/18 text-sky-400 border-sky-500/40' });
              if (p.triplicity) tags.push({ label: `${t.triplicity} +3`, cls: 'bg-teal-500/14 text-teal-400 border-teal-500/35' });
              if (p.term) tags.push({ label: `${t.term} +2`, cls: 'bg-indigo-500/14 text-indigo-400 border-indigo-500/35' });
              if (p.face) tags.push({ label: `${t.face} +1`, cls: 'bg-slate-500/15 text-[var(--text-secondary)] obs-border' });
              if (p.detriment) tags.push({ label: `${t.detriment} -5`, cls: 'bg-red-500/18 text-red-400 border-red-500/40' });
              if (p.fall) tags.push({ label: `${t.fall} -4`, cls: 'bg-orange-500/18 text-orange-400 border-orange-500/40' });
              if (p.peregrine && !p.detriment && !p.fall) {
                tags.push({ label: t.peregrine, cls: 'obs-elevated text-[var(--text-muted)] obs-border' });
              }

              const activeTripRuler = dignities.isDayChart
                ? p.rulers.triplicity[0]
                : p.rulers.triplicity[1];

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

                  {/* 5-Fold Dispositors */}
                  <td className="px-2 py-2">
                    <div className="flex items-center gap-0.5 font-mono-num text-[10px]">
                      <span
                        title={`${lang === 'zh' ? '庙主' : 'Domicile'}: ${BODY_LABELS[p.rulers.domicile][lang]}`}
                        className="inline-flex items-center px-0.5 rounded obs-elevated border obs-border"
                      >
                        <BodyGlyph id={p.rulers.domicile} size={11} />
                      </span>
                      <span
                        title={`${lang === 'zh' ? '旺主' : 'Exaltation'}: ${p.rulers.exaltation ? BODY_LABELS[p.rulers.exaltation][lang] : '—'}`}
                        className="inline-flex items-center px-0.5 rounded obs-elevated border obs-border"
                      >
                        {p.rulers.exaltation ? (
                          <BodyGlyph id={p.rulers.exaltation} size={11} />
                        ) : (
                          <span className="text-[var(--text-muted)] px-0.5">·</span>
                        )}
                      </span>
                      <span
                        title={`${lang === 'zh' ? '三分主星（昼/夜/共管）' : 'Dorothean Triplicity (Day/Night/Part)'}: ${p.rulers.triplicity.map((r) => BODY_LABELS[r][lang]).join(' / ')}`}
                        className="inline-flex items-center px-0.5 rounded obs-elevated border obs-border"
                      >
                        <BodyGlyph id={activeTripRuler} size={11} />
                      </span>
                      <span
                        title={`${lang === 'zh' ? '埃及界主' : 'Egyptian Term'}: ${BODY_LABELS[p.rulers.term][lang]}`}
                        className="inline-flex items-center px-0.5 rounded obs-elevated border obs-border"
                      >
                        <BodyGlyph id={p.rulers.term} size={11} />
                      </span>
                      <span
                        title={`${lang === 'zh' ? '迦勒底十度主' : 'Chaldean Face'}: ${BODY_LABELS[p.rulers.face][lang]}`}
                        className="inline-flex items-center px-0.5 rounded obs-elevated border obs-border"
                      >
                        <BodyGlyph id={p.rulers.face} size={11} />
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
    </div>
  );
};
