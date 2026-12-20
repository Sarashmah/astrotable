import React, { useMemo, useRef, useState } from 'react';
import { Printer, X } from 'lucide-react';
import { AspectRecord, ChartSnapshot } from '../engine/types';
import { analyzeAllHouses, analyzeAllSigns } from '../engine/inspector';
import { findBracketingEclipses } from '../engine/eclipses';
import {
  formatClockHours,
  formatDms,
  formatHms,
  formatLocalDateTime,
  formatUtcOffset,
} from '../engine/math';
import { ZODIAC_SIGNS } from '../engine/zodiac';
import {
  ASPECT_LABELS,
  BODY_LABELS,
  HOUSE_SYSTEM_LABELS,
  LOT_LABELS,
  PLANETARY_DAY_LABELS,
  UI_TEXT,
} from '../i18n/translations';
import { useAstroStore } from '../store/useAstroStore';
import { AspectGlyph, BodyGlyph, SignGlyph } from './Glyphs';

interface PdfExportModalProps {
  open: boolean;
  onClose: () => void;
  snapshot: ChartSnapshot;
}

const PRINT_ELEMENT_COLORS = {
  fire: '#c2410c',
  earth: '#15803d',
  air: '#0369a1',
  water: '#4338ca',
} as const;

function printAspectColor(nature: AspectRecord['nature']): string {
  switch (nature) {
    case 'conjunction':
      return '#b45309';
    case 'harmonious':
      return '#047857';
    case 'hard':
      return '#dc2626';
    default:
      return '#6d28d9';
  }
}

export const PdfExportModal: React.FC<PdfExportModalProps> = ({ open, onClose, snapshot }) => {
  const { lang, profiles, activeProfileId } = useAstroStore();
  const t = UI_TEXT[lang];
  const reportRef = useRef<HTMLDivElement>(null);

  const [incWheel, setIncWheel] = useState(true);
  const [incBodies, setIncBodies] = useState(true);
  const [incHouses, setIncHouses] = useState(true);
  const [incSigns, setIncSigns] = useState(true);
  const [incAspects, setIncAspects] = useState(true);
  const [incStarsEclipses, setIncStarsEclipses] = useState(true);
  const [incSource, setIncSource] = useState(snapshot.settings.showEphemerisSource);

  const activeProfile = profiles.find((p) => p.id === activeProfileId);
  const houseAnalyses = useMemo(() => analyzeAllHouses(snapshot), [snapshot]);
  const signOccupancies = useMemo(() => analyzeAllSigns(snapshot), [snapshot]);
  const bracketEclipses = useMemo(
    () =>
      open
        ? findBracketingEclipses(snapshot.timestampUtc, snapshot.location, snapshot.settings)
        : null,
    [open, snapshot.timestampUtc, snapshot.location, snapshot.settings]
  );

  // Clone live SVG wheel and convert CSS variables to crisp light-paper print colors
  const printWheelSvgHtml = useMemo(() => {
    if (!open || !incWheel) return '';
    const liveSvg = document.getElementById('astrotable-chart-svg');
    if (!liveSvg) return '';
    const clone = liveSvg.cloneNode(true) as SVGSVGElement;
    clone.removeAttribute('id');
    clone.setAttribute('width', '360');
    clone.setAttribute('height', '360');
    clone.setAttribute('style', 'display:block;margin:0 auto;max-width:100%;height:auto;');
    let html = clone.outerHTML;
    // Replace theme CSS variables with crisp publication light-paper ink
    const varMap: Record<string, string> = {
      'var(--wheel-bg)': '#ffffff',
      'var(--bg-canvas)': '#ffffff',
      'var(--bg-surface)': '#ffffff',
      'var(--wheel-ring)': '#94a3b8',
      'var(--wheel-tick)': '#64748b',
      'var(--border-strong)': '#334155',
      'var(--border-hairline)': '#cbd5e1',
      'var(--text-primary)': '#0f172a',
      'var(--text-secondary)': '#334155',
      'var(--text-muted)': '#64748b',
      'var(--accent-primary)': '#0284c7',
      'var(--accent-amber)': '#b45309',
      'var(--accent-green)': '#047857',
      'var(--accent-red)': '#dc2626',
      'var(--accent-violet)': '#6d28d9',
      'var(--el-fire)': '#c2410c',
      'var(--el-earth)': '#15803d',
      'var(--el-air)': '#0369a1',
      'var(--el-water)': '#4338ca',
    };
    for (const [k, v] of Object.entries(varMap)) {
      html = html.split(k).join(v);
    }
    return html;
  }, [open, incWheel, snapshot]);

  if (!open) return null;

  const elementCounts = { fire: 0, earth: 0, air: 0, water: 0 };
  const modalityCounts = { cardinal: 0, fixed: 0, mutable: 0 };
  for (const b of snapshot.bodies) {
    if (['TrueNode', 'MeanNode', 'SouthNode', 'MeanLilith'].includes(b.id)) continue;
    const s = ZODIAC_SIGNS[b.ecliptic.signIndex];
    elementCounts[s.element] += 1;
    modalityCounts[s.modality] += 1;
  }

  const handlePrintPdf = () => {
    if (!reportRef.current) return;
    const contentHtml = reportRef.current.innerHTML;
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) {
      document.body.removeChild(iframe);
      return;
    }

    const title = `ASTROTABLE-${snapshot.calendars.gregorian.formattedDate}`;
    doc.open();
    doc.write(`<!doctype html>
<html lang="${lang === 'zh' ? 'zh-CN' : 'en'}">
<head>
  <meta charset="UTF-8" />
  <title>${title}</title>
  <style>
    @page { size: A4 portrait; margin: 10mm 11mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #0f172a;
      font-family: 'Inter', 'Noto Sans SC', 'Microsoft YaHei', 'PingFang SC', sans-serif;
      font-size: 10.5px;
      line-height: 1.42;
    }
    .mono { font-family: 'JetBrains Mono', 'Consolas', monospace; font-variant-numeric: tabular-nums; }
    .pdf-section { margin-bottom: 12px; page-break-inside: avoid; break-inside: avoid; }
    .pdf-section-flow { margin-bottom: 12px; }
    h1 { margin: 0; font-size: 16px; letter-spacing: 0.1em; }
    h2 {
      margin: 0 0 6px 0;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #0f172a;
      border-bottom: 1.2px solid #0f172a;
      padding-bottom: 2px;
    }
    table { width: 100%; border-collapse: collapse; font-size: 9.8px; }
    th, td { border: 0.6px solid #cbd5e1; padding: 3px 5px; text-align: left; vertical-align: middle; }
    th { background: #f1f5f9; font-weight: 600; color: #334155; }
    .num { text-align: right; font-family: 'JetBrains Mono', 'Consolas', monospace; font-variant-numeric: tabular-nums; }
    .center { text-align: center; }
    .meta-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-bottom: 10px; }
    .meta-box { border: 0.6px solid #cbd5e1; background: #f8fafc; padding: 5px 7px; border-radius: 3px; }
    .meta-label { font-size: 8.5px; color: #64748b; text-transform: uppercase; }
    .meta-val { font-size: 10.5px; font-weight: 600; color: #0f172a; }
    .hero-grid { display: grid; grid-template-columns: 330px 1fr; gap: 12px; align-items: start; }
    .pill { display: inline-block; padding: 1px 4px; border-radius: 2px; border: 0.5px solid #cbd5e1; font-size: 9px; margin-right: 3px; }
    .source-box { border: 0.7px solid #94a3b8; background: #f8fafc; padding: 6px 8px; border-radius: 3px; font-size: 9px; color: #334155; margin-top: 8px; }
    svg { display: inline-block; vertical-align: middle; }
  </style>
</head>
<body>${contentHtml}</body>
</html>`);
    doc.close();

    window.setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      window.setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }, 250);
  };

  const { gregorian, julian, chinese, islamic, planetaryTime, timeScales } = snapshot.calendars;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-[2px] p-3">
      <div className="w-full max-w-5xl h-[90vh] obs-panel border obs-border-strong rounded-md shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Header & Section Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b obs-border bg-[var(--bg-elevated)]/65 shrink-0">
          <div className="flex items-center gap-2">
            <Printer className="w-4 h-4 text-[var(--accent-primary)]" />
            <h2 className="font-mono-num text-xs font-bold uppercase tracking-wider">
              {lang === 'zh' ? 'PDF 矢量报表预览与导出 (A4)' : 'Vector PDF Report Preview & Export (A4)'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            {[
              { label: lang === 'zh' ? '星盘' : 'Wheel', checked: incWheel, set: setIncWheel },
              { label: lang === 'zh' ? '行星与虚点' : 'Bodies', checked: incBodies, set: setIncBodies },
              { label: lang === 'zh' ? '宫位与飞宫' : 'Houses', checked: incHouses, set: setIncHouses },
              { label: lang === 'zh' ? '星座列表' : 'Signs', checked: incSigns, set: setIncSigns },
              { label: lang === 'zh' ? '相位列表' : 'Aspects', checked: incAspects, set: setIncAspects },
              { label: lang === 'zh' ? '恒星与日月食' : 'Stars & Eclipses', checked: incStarsEclipses, set: setIncStarsEclipses },
              { label: lang === 'zh' ? '星历表来源' : 'Ephemeris Src', checked: incSource, set: setIncSource },
            ].map((opt) => (
              <label key={opt.label} className="flex items-center gap-1 cursor-pointer text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={opt.checked}
                  onChange={(e) => opt.set(e.target.checked)}
                  className="accent-[var(--accent-primary)]"
                />
                <span>{opt.label}</span>
              </label>
            ))}

            <button
              type="button"
              onClick={handlePrintPdf}
              className="flex items-center gap-1.5 px-3 py-1 rounded bg-[var(--accent-primary)] text-white text-xs font-semibold hover:opacity-90 cursor-pointer ml-1"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{lang === 'zh' ? '打印 / 保存为 PDF' : 'Print / Save as PDF'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Light-Paper A4 Preview Canvas */}
        <div className="flex-1 overflow-y-auto bg-neutral-900/60 p-4 sm:p-6">
          <div
            ref={reportRef}
            className="mx-auto max-w-[820px] bg-white text-[#0f172a] rounded shadow-xl p-6 sm:p-8 space-y-5 text-[11px]"
          >
            {/* REPORT HEADER */}
            <div className="pdf-section flex items-start justify-between border-b-2 border-[#0f172a] pb-3">
              <div>
                <h1 className="mono font-bold text-lg tracking-[0.14em] text-[#0f172a]">
                  ASTROTABLE
                </h1>
                <div className="text-[11px] text-[#475569]">
                  {activeProfile
                    ? activeProfile.name
                    : lang === 'zh'
                      ? '天文 / 占星精密星盘与数据报表'
                      : 'Precision Astronomy & Astrology Chart Report'}
                </div>
              </div>
              <div className="text-right mono text-[10px] text-[#334155] space-y-0.5">
                <div>
                  <strong>{gregorian.formattedDate} {gregorian.formattedTime}</strong> ({formatUtcOffset(timeScales.utcOffsetMinutes)})
                </div>
                <div>
                  {lang === 'zh' ? snapshot.location.name : snapshot.location.nameEn || snapshot.location.name}{' '}
                  · {Math.abs(snapshot.location.latitude).toFixed(3)}°{snapshot.location.latitude >= 0 ? 'N' : 'S'}{' '}
                  {Math.abs(snapshot.location.longitude).toFixed(3)}°{snapshot.location.longitude >= 0 ? 'E' : 'W'}
                </div>
                <div>
                  {snapshot.frameDescription} · {HOUSE_SYSTEM_LABELS[snapshot.settings.houseSystem][lang]}
                </div>
              </div>
            </div>

            {/* SPATIOTEMPORAL & MULTI-CALENDAR SUMMARY */}
            <div className="pdf-section meta-grid grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="meta-box border border-slate-300 bg-slate-50 rounded p-2">
                <div className="meta-label text-[9px] text-slate-500 uppercase">
                  {lang === 'zh' ? '天文时间标度' : 'Astronomical Time'}
                </div>
                <div className="mono text-[10px] space-y-0.5 mt-0.5">
                  <div>JD: <strong>{timeScales.jd.toFixed(5)}</strong> · LST: <strong>{formatHms(timeScales.lstHours)}</strong></div>
                  <div>TST: <strong>{formatClockHours(timeScales.tstHours)}</strong> · EoT: {timeScales.equationOfTimeMinutes.toFixed(1)}m</div>
                </div>
              </div>

              <div className="meta-box border border-slate-300 bg-slate-50 rounded p-2">
                <div className="meta-label text-[9px] text-slate-500 uppercase">
                  {lang === 'zh' ? '多元历法对照' : 'Calendars'}
                </div>
                <div className="mono text-[10px] space-y-0.5 mt-0.5">
                  <div>JUL: {julian.formattedDate} · AH: {islamic.tabular.year}-{islamic.tabular.month}-{islamic.tabular.day}</div>
                  <div>{chinese.ganzhiYear} {chinese.ganzhiMonth} {chinese.ganzhiDay} {chinese.ganzhiHour} · {chinese.solarTermNameZh}</div>
                </div>
              </div>

              <div className="meta-box border border-slate-300 bg-slate-50 rounded p-2">
                <div className="meta-label text-[9px] text-slate-500 uppercase">
                  {lang === 'zh' ? '行星曜日 / 行星时 / 昼夜' : 'Planetary Day / Hour / Sect'}
                </div>
                <div className="mono text-[10px] space-y-0.5 mt-0.5">
                  <div>
                    {PLANETARY_DAY_LABELS[planetaryTime.planetaryDayRuler][lang]} ·{' '}
                    {BODY_LABELS[planetaryTime.currentHourRuler][lang]}{lang === 'zh' ? '时' : ' Hr'}
                  </div>
                  <div>
                    {snapshot.dignities.isDayChart ? t.dayChart : t.nightChart} · ASC {formatDms(snapshot.houses.asc % 30, false, false)} {ZODIAC_SIGNS[Math.floor(snapshot.houses.asc / 30)].abbr} · MC {formatDms(snapshot.houses.mc % 30, false, false)} {ZODIAC_SIGNS[Math.floor(snapshot.houses.mc / 30)].abbr}
                  </div>
                </div>
              </div>
            </div>

            {/* HERO: VECTOR WHEEL + QUICK POINTS / ELEMENTS */}
            {incWheel && (
              <div className="pdf-section hero-grid grid grid-cols-1 md:grid-cols-[340px_1fr] gap-4 items-center">
                <div
                  className="border border-slate-300 rounded p-2 bg-white flex items-center justify-center"
                  dangerouslySetInnerHTML={{ __html: printWheelSvgHtml }}
                />

                <div className="space-y-3">
                  <div>
                    <h2 className="text-[11px] font-bold uppercase border-b border-slate-900 pb-0.5 mb-1.5">
                      {lang === 'zh' ? '四轴、特殊点与阿拉伯点' : 'Angles, Points & Arabic Lots'}
                    </h2>
                    <table className="w-full border-collapse text-[10px]">
                      <tbody>
                        {[
                          { label: 'ASC (上升)', lon: snapshot.houses.asc, extra: 'H1' },
                          { label: 'MC (中天)', lon: snapshot.houses.mc, extra: 'H10' },
                          { label: 'DSC (下降)', lon: snapshot.houses.dsc, extra: 'H7' },
                          { label: 'IC (天底)', lon: snapshot.houses.ic, extra: 'H4' },
                          { label: 'Vertex (宿命点)', lon: snapshot.houses.vertex, extra: '' },
                          { label: 'East Point (东升点)', lon: snapshot.houses.eastPoint, extra: '' },
                          ...snapshot.dignities.lots.slice(0, 2).map((l) => ({
                            label: LOT_LABELS[l.id][lang],
                            lon: l.lon,
                            extra: `H${l.house}`,
                          })),
                        ].map((pt) => {
                          const s = ZODIAC_SIGNS[Math.floor(pt.lon / 30) % 12];
                          return (
                            <tr key={pt.label} className="border-b border-slate-200">
                              <td className="py-1 px-1.5 font-medium">{pt.label}</td>
                              <td className="py-1 px-1.5 mono">
                                <span style={{ color: PRINT_ELEMENT_COLORS[s.element] }}>
                                  {lang === 'zh' ? s.nameZh : s.nameEn}
                                </span>{' '}
                                {formatDms(pt.lon % 30)}
                              </td>
                              <td className="py-1 px-1.5 mono text-right text-slate-500">{pt.extra}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Element & Modality Distribution */}
                  <div>
                    <h2 className="text-[11px] font-bold uppercase border-b border-slate-900 pb-0.5 mb-1.5">
                      {lang === 'zh' ? '元素与模式分布' : 'Element & Modality Balance'}
                    </h2>
                    <div className="grid grid-cols-2 gap-1.5 mono text-[10px]">
                      <div className="border border-slate-300 rounded px-2 py-1 flex justify-between">
                        <span style={{ color: PRINT_ELEMENT_COLORS.fire }}>{lang === 'zh' ? '火象 Fire' : 'Fire'}</span>
                        <strong>{elementCounts.fire}</strong>
                      </div>
                      <div className="border border-slate-300 rounded px-2 py-1 flex justify-between">
                        <span style={{ color: PRINT_ELEMENT_COLORS.earth }}>{lang === 'zh' ? '土象 Earth' : 'Earth'}</span>
                        <strong>{elementCounts.earth}</strong>
                      </div>
                      <div className="border border-slate-300 rounded px-2 py-1 flex justify-between">
                        <span style={{ color: PRINT_ELEMENT_COLORS.air }}>{lang === 'zh' ? '风象 Air' : 'Air'}</span>
                        <strong>{elementCounts.air}</strong>
                      </div>
                      <div className="border border-slate-300 rounded px-2 py-1 flex justify-between">
                        <span style={{ color: PRINT_ELEMENT_COLORS.water }}>{lang === 'zh' ? '水象 Water' : 'Water'}</span>
                        <strong>{elementCounts.water}</strong>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 mono text-[9.5px] mt-1.5 text-slate-700">
                      <div className="bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5 text-center">
                        {lang === 'zh' ? '开创' : 'Card'} <strong>{modalityCounts.cardinal}</strong>
                      </div>
                      <div className="bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5 text-center">
                        {lang === 'zh' ? '固定' : 'Fixed'} <strong>{modalityCounts.fixed}</strong>
                      </div>
                      <div className="bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5 text-center">
                        {lang === 'zh' ? '变动' : 'Mut'} <strong>{modalityCounts.mutable}</strong>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* SECTION 2: PLANETS & SENSITIVE POINTS LIST */}
            {incBodies && (
              <div className="pdf-section">
                <h2 className="text-[11px] font-bold uppercase border-b border-slate-900 pb-0.5 mb-1.5">
                  {lang === 'zh' ? '一、行星与虚点位置表' : '1. Planets & Sensitive Points'}
                </h2>
                <table className="w-full border-collapse text-[10px]">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700">
                      <th className="border border-slate-300 px-1.5 py-1 text-left">{lang === 'zh' ? '天体/虚点' : 'Body'}</th>
                      <th className="border border-slate-300 px-1.5 py-1 text-left">{lang === 'zh' ? '星座与度数' : 'Sign & Degree'}</th>
                      <th className="border border-slate-300 px-1.5 py-1 text-right">{lang === 'zh' ? '绝对黄经' : 'Lon λ'}</th>
                      <th className="border border-slate-300 px-1.5 py-1 text-center">{lang === 'zh' ? '宫位' : 'House'}</th>
                      <th className="border border-slate-300 px-1.5 py-1 text-right">{lang === 'zh' ? '日速 °/d' : 'Speed'}</th>
                      <th className="border border-slate-300 px-1.5 py-1 text-right">{lang === 'zh' ? '赤纬 Dec' : 'Dec'}</th>
                      <th className="border border-slate-300 px-1.5 py-1 text-left">{lang === 'zh' ? '定位星' : 'Ruler'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {snapshot.bodies.map((b) => {
                      const s = ZODIAC_SIGNS[b.ecliptic.signIndex];
                      return (
                        <tr key={b.id}>
                          <td className="border border-slate-300 px-1.5 py-1 font-medium">
                            <span className="inline-flex items-center gap-1">
                              <BodyGlyph id={b.id} size={11} color="#0f172a" />
                              <span>{BODY_LABELS[b.id][lang]}</span>
                              {b.retrograde && <strong className="text-red-600 text-[9px]">R</strong>}
                            </span>
                          </td>
                          <td className="border border-slate-300 px-1.5 py-1 mono">
                            <span className="inline-flex items-center gap-1">
                              <SignGlyph signIndex={s.index} size={11} color={PRINT_ELEMENT_COLORS[s.element]} />
                              <span style={{ color: PRINT_ELEMENT_COLORS[s.element] }}>
                                {lang === 'zh' ? s.nameZh : s.nameEn}
                              </span>
                              <span>{formatDms(b.ecliptic.signDeg)}</span>
                            </span>
                          </td>
                          <td className="border border-slate-300 px-1.5 py-1 num mono">
                            {b.ecliptic.lon.toFixed(3)}°
                          </td>
                          <td className="border border-slate-300 px-1.5 py-1 center mono">
                            H{b.house}
                          </td>
                          <td className={`border border-slate-300 px-1.5 py-1 num mono ${b.retrograde ? 'text-red-600' : ''}`}>
                            {b.ecliptic.speedLon >= 0 ? '+' : ''}
                            {b.ecliptic.speedLon.toFixed(3)}°
                          </td>
                          <td className="border border-slate-300 px-1.5 py-1 num mono">
                            {b.equatorial.decDeg >= 0 ? '+' : ''}
                            {formatDms(b.equatorial.decDeg, false, false)}
                            {b.equatorial.isOutOfBounds ? ' OOB' : ''}
                          </td>
                          <td className="border border-slate-300 px-1.5 py-1">
                            {BODY_LABELS[b.traditionalRuler][lang]}
                            {b.modernRuler !== b.traditionalRuler
                              ? ` / ${BODY_LABELS[b.modernRuler][lang]}`
                              : ''}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* SECTION 3: 12 HOUSES & RULER FLYING-HOUSE LIST */}
            {incHouses && (
              <div className="pdf-section">
                <h2 className="text-[11px] font-bold uppercase border-b border-slate-900 pb-0.5 mb-1.5">
                  {lang === 'zh' ? '二、十二宫位与宫主星飞宫列表' : '2. Houses & Ruler Flights'}
                </h2>
                <table className="w-full border-collapse text-[10px]">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700">
                      <th className="border border-slate-300 px-1.5 py-1 text-left">{lang === 'zh' ? '宫位' : 'House'}</th>
                      <th className="border border-slate-300 px-1.5 py-1 text-left">{lang === 'zh' ? '宫头星座与度数' : 'Cusp Sign & Deg'}</th>
                      <th className="border border-slate-300 px-1.5 py-1 text-right">{lang === 'zh' ? '跨度' : 'Span'}</th>
                      <th className="border border-slate-300 px-1.5 py-1 text-left">{lang === 'zh' ? '宫主星飞宫路径' : 'Ruler Flight'}</th>
                      <th className="border border-slate-300 px-1.5 py-1 text-left">{lang === 'zh' ? '宫内天体' : 'Occupants'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {houseAnalyses.map((h) => (
                      <tr key={h.house}>
                        <td className="border border-slate-300 px-1.5 py-1 mono font-semibold">
                          H{h.house}
                          {h.house === 1 ? ' (ASC)' : h.house === 4 ? ' (IC)' : h.house === 7 ? ' (DSC)' : h.house === 10 ? ' (MC)' : ''}
                        </td>
                        <td className="border border-slate-300 px-1.5 py-1 mono">
                          <span style={{ color: PRINT_ELEMENT_COLORS[h.sign.element] }}>
                            {lang === 'zh' ? h.sign.nameZh : h.sign.nameEn}
                          </span>{' '}
                          {formatDms(h.cusp.signDeg, false, false)}
                        </td>
                        <td className="border border-slate-300 px-1.5 py-1 num mono">
                          {h.spanDeg.toFixed(1)}°
                        </td>
                        <td className="border border-slate-300 px-1.5 py-1">
                          {h.flights.map((fl, i) => (
                            <span key={`${fl.rulerId}-${i}`} className="inline-block mr-2">
                              {fl.role === 'intercepted_traditional' ? (lang === 'zh' ? '[劫夺]' : '[Int]') : ''}
                              <strong>{BODY_LABELS[fl.rulerId][lang]}</strong>
                              {fl.placedHouse !== null
                                ? ` → H${fl.placedHouse}`
                                : ''}
                            </span>
                          ))}
                        </td>
                        <td className="border border-slate-300 px-1.5 py-1">
                          {h.occupants.length === 0
                            ? '—'
                            : h.occupants
                                .map(
                                  (o) =>
                                    `${BODY_LABELS[o.id][lang]}(${Math.floor(o.ecliptic.signDeg)}°${o.retrograde ? 'R' : ''})`
                                )
                                .join('、')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* SECTION 4: 12 ZODIAC SIGNS LIST */}
            {incSigns && (
              <div className="pdf-section">
                <h2 className="text-[11px] font-bold uppercase border-b border-slate-900 pb-0.5 mb-1.5">
                  {lang === 'zh' ? '三、十二星座分布列表' : '3. Zodiac Signs Distribution'}
                </h2>
                <table className="w-full border-collapse text-[10px]">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700">
                      <th className="border border-slate-300 px-1.5 py-1 text-left">{lang === 'zh' ? '星座' : 'Sign'}</th>
                      <th className="border border-slate-300 px-1.5 py-1 text-left">{lang === 'zh' ? '元素 / 模式' : 'Elem / Mod'}</th>
                      <th className="border border-slate-300 px-1.5 py-1 text-left">{lang === 'zh' ? '守护星' : 'Ruler'}</th>
                      <th className="border border-slate-300 px-1.5 py-1 text-left">{lang === 'zh' ? '落入宫头' : 'House Cusps'}</th>
                      <th className="border border-slate-300 px-1.5 py-1 text-left">{lang === 'zh' ? '落入行星与虚点' : 'Bodies & Points'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {signOccupancies.map((so) => (
                      <tr key={so.sign.key}>
                        <td className="border border-slate-300 px-1.5 py-1 font-medium">
                          <span className="inline-flex items-center gap-1" style={{ color: PRINT_ELEMENT_COLORS[so.sign.element] }}>
                            <SignGlyph signIndex={so.sign.index} size={11} color={PRINT_ELEMENT_COLORS[so.sign.element]} />
                            <span>{lang === 'zh' ? so.sign.nameZh : so.sign.nameEn}</span>
                          </span>
                        </td>
                        <td className="border border-slate-300 px-1.5 py-1 mono text-slate-600 uppercase text-[9.5px]">
                          {so.sign.element} · {so.sign.modality}
                        </td>
                        <td className="border border-slate-300 px-1.5 py-1">
                          {BODY_LABELS[so.sign.traditionalRuler][lang]}
                          {so.sign.modernRuler !== so.sign.traditionalRuler
                            ? ` / ${BODY_LABELS[so.sign.modernRuler][lang]}`
                            : ''}
                        </td>
                        <td className="border border-slate-300 px-1.5 py-1 mono">
                          {so.cusps.length === 0
                            ? '—'
                            : so.cusps.map((c) => `H${c.house} (${formatDms(c.signDeg, false, false)})`).join(', ')}
                        </td>
                        <td className="border border-slate-300 px-1.5 py-1">
                          {so.bodies.length === 0
                            ? '—'
                            : so.bodies
                                .map(
                                  (b) =>
                                    `${BODY_LABELS[b.id][lang]} ${formatDms(b.ecliptic.signDeg, false, false)}${b.retrograde ? 'R' : ''}`
                                )
                                .join('、')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* SECTION 5: ASPECTS OF PLANETS & POINTS LIST */}
            {incAspects && (
              <div className="pdf-section-flow">
                <h2 className="text-[11px] font-bold uppercase border-b border-slate-900 pb-0.5 mb-1.5">
                  {lang === 'zh'
                    ? `四、行星与虚点相位列表 (${snapshot.aspects.length})`
                    : `4. Aspects of Planets & Points (${snapshot.aspects.length})`}
                </h2>
                <table className="w-full border-collapse text-[10px]">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700">
                      <th className="border border-slate-300 px-1.5 py-1 text-left">{lang === 'zh' ? '天体 A' : 'Body A'}</th>
                      <th className="border border-slate-300 px-1.5 py-1 text-left">{lang === 'zh' ? '相位' : 'Aspect'}</th>
                      <th className="border border-slate-300 px-1.5 py-1 text-left">{lang === 'zh' ? '天体 B' : 'Body B'}</th>
                      <th className="border border-slate-300 px-1.5 py-1 text-right">{lang === 'zh' ? '实际角距' : 'Angle'}</th>
                      <th className="border border-slate-300 px-1.5 py-1 text-right">{lang === 'zh' ? '误差 Δ' : 'Orb'}</th>
                      <th className="border border-slate-300 px-1.5 py-1 text-right">{lang === 'zh' ? '允许度上限' : 'Max Orb'}</th>
                      <th className="border border-slate-300 px-1.5 py-1 text-center">{lang === 'zh' ? '入/出相' : 'Motion'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {snapshot.aspects.map((asp) => {
                      const col = printAspectColor(asp.nature);
                      return (
                        <tr key={asp.id}>
                          <td className="border border-slate-300 px-1.5 py-0.5 font-medium">
                            {BODY_LABELS[asp.bodyA][lang]}
                          </td>
                          <td className="border border-slate-300 px-1.5 py-0.5 font-medium" style={{ color: col }}>
                            <span className="inline-flex items-center gap-1">
                              <AspectGlyph type={asp.type} size={10} color={col} />
                              <span>{ASPECT_LABELS[asp.type][lang]}</span>
                            </span>
                          </td>
                          <td className="border border-slate-300 px-1.5 py-0.5 font-medium">
                            {BODY_LABELS[asp.bodyB][lang]}
                          </td>
                          <td className="border border-slate-300 px-1.5 py-0.5 num mono">
                            {asp.dimension === 'declination'
                              ? `δ Δ${asp.orb.toFixed(2)}°`
                              : `${asp.actualAngle.toFixed(2)}°`}
                          </td>
                          <td className="border border-slate-300 px-1.5 py-0.5 num mono font-semibold">
                            {formatDms(asp.orb, false, false)}
                          </td>
                          <td className="border border-slate-300 px-1.5 py-0.5 num mono text-slate-500">
                            {formatDms(asp.maxOrb, false, false)}
                          </td>
                          <td className="border border-slate-300 px-1.5 py-0.5 center mono text-[9.5px]">
                            {asp.applying === true ? t.applying : asp.applying === false ? t.separating : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* SECTION 6: FIXED STAR CONJUNCTIONS & BRACKETING ECLIPSES */}
            {incStarsEclipses && (
              <div className="pdf-section space-y-2">
                <h2 className="text-[11px] font-bold uppercase border-b border-slate-900 pb-0.5">
                  {lang === 'zh'
                    ? `五、合大恒星 (${snapshot.fixedStarConjunctions.length}) 与前后日月食`
                    : `5. Fixed Star Conjunctions (${snapshot.fixedStarConjunctions.length}) & Bracketing Eclipses`}
                </h2>
                {snapshot.fixedStarConjunctions.length > 0 ? (
                  <table className="w-full border-collapse text-[10px]">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700">
                        <th className="border border-slate-300 px-1.5 py-1 text-left">{lang === 'zh' ? '星体/四轴' : 'Body'}</th>
                        <th className="border border-slate-300 px-1.5 py-1 text-left">{lang === 'zh' ? '合相大恒星' : 'Fixed Star'}</th>
                        <th className="border border-slate-300 px-1.5 py-1 text-left">{lang === 'zh' ? '恒星位置' : 'Star Pos'}</th>
                        <th className="border border-slate-300 px-1.5 py-1 text-right">{lang === 'zh' ? '黄经误差' : 'Δλ'}</th>
                        <th className="border border-slate-300 px-1.5 py-1 text-left">{lang === 'zh' ? '星等 / 星性' : 'Mag / Nature'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {snapshot.fixedStarConjunctions.map((c) => {
                        const s = ZODIAC_SIGNS[c.star.signIndex];
                        return (
                          <tr key={c.id}>
                            <td className="border border-slate-300 px-1.5 py-0.5 font-medium">
                              {BODY_LABELS[c.bodyId][lang]}
                            </td>
                            <td className="border border-slate-300 px-1.5 py-0.5 font-medium">
                              ★ {lang === 'zh' ? `${c.star.nameZh} (${c.star.nameEn})` : c.star.nameEn} · {c.star.bayer}
                            </td>
                            <td className="border border-slate-300 px-1.5 py-0.5 mono">
                              {lang === 'zh' ? s.nameZh : s.nameEn} {formatDms(c.star.signDeg, false, false)}
                            </td>
                            <td className="border border-slate-300 px-1.5 py-0.5 num mono">
                              {formatDms(c.orbLon, false, false)}{c.isDeclinationParallel ? ' ∥' : ''}
                            </td>
                            <td className="border border-slate-300 px-1.5 py-0.5 mono text-slate-600">
                              m={c.star.magnitude.toFixed(2)} · {c.star.nature}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                ) : (
                  <div className="text-[10px] text-slate-500">
                    {lang === 'zh' ? '当前容许度内无行星或四轴合大恒星。' : 'No fixed star conjunctions within orb.'}
                  </div>
                )}

                {bracketEclipses && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 mono text-[9.5px]">
                    {[
                      { title: lang === 'zh' ? '上一次日食' : 'Prev Solar', ev: bracketEclipses.prevSolar },
                      { title: lang === 'zh' ? '下一次日食' : 'Next Solar', ev: bracketEclipses.nextSolar },
                      { title: lang === 'zh' ? '上一次月食' : 'Prev Lunar', ev: bracketEclipses.prevLunar },
                      { title: lang === 'zh' ? '下一次月食' : 'Next Lunar', ev: bracketEclipses.nextLunar },
                    ].map((x) => {
                      const s = x.ev ? ZODIAC_SIGNS[x.ev.signIndex] : null;
                      return (
                        <div key={x.title} className="border border-slate-300 bg-slate-50 rounded p-1.5">
                          <div className="text-[8.5px] text-slate-500">{x.title}</div>
                          {x.ev && s ? (
                            <>
                              <div className="font-semibold text-slate-900">
                                {formatLocalDateTime(x.ev.peakUtc, snapshot.location.timezone, snapshot.location.manualUtcOffsetMinutes)}
                              </div>
                              <div className="text-slate-700">
                                {x.ev.kind} · {lang === 'zh' ? s.nameZh.slice(0, 2) : s.abbr} {formatDms(x.ev.signDeg, false, false)}
                              </div>
                            </>
                          ) : (
                            <div>—</div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* EPHEMERIS SOURCE ATTRIBUTION FOOTER */}
            {incSource && (
              <div className="pdf-section source-box border border-slate-400 bg-slate-50 rounded p-2.5 text-[9.5px] text-slate-700 space-y-0.5">
                <div className="mono font-bold text-slate-900">
                  {lang === 'zh' ? '星历表与计算内核溯源' : 'Ephemeris & Calculation Kernel Attribution'} ·{' '}
                  {snapshot.ephemerisSource.engineName}
                </div>
                <div>
                  {lang === 'zh' ? '行星与月球理论：' : 'Ephemeris Models: '}
                  {lang === 'zh'
                    ? `${snapshot.ephemerisSource.planetaryTheoryZh}；${snapshot.ephemerisSource.lunarTheoryZh}`
                    : `${snapshot.ephemerisSource.planetaryTheoryEn}; ${snapshot.ephemerisSource.lunarTheoryEn}`}
                </div>
                <div>
                  {lang === 'zh' ? '时间与历法规范：' : 'Time & Calendars: '}
                  {snapshot.ephemerisSource.deltaTSource} ·{' '}
                  {lang === 'zh'
                    ? snapshot.ephemerisSource.calendarStandardZh
                    : snapshot.ephemerisSource.calendarStandardEn}
                </div>
                <div className="text-sky-800">
                  {lang === 'zh'
                    ? snapshot.ephemerisSource.referenceComparisonZh
                    : snapshot.ephemerisSource.referenceComparisonEn}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
