import React from 'react';
import { ArrowRight, X } from 'lucide-react';
import { AspectRecord, ChartSnapshot, TraditionalPlanet } from '../engine/types';
import { analyzeAllSigns, analyzeBodyOrAngle, analyzeHouse } from '../engine/inspector';
import { formatDms, formatHms, pad2 } from '../engine/math';
import { ZODIAC_SIGNS } from '../engine/zodiac';
import {
  ASPECT_LABELS,
  BODY_LABELS,
  SOLAR_CONDITION_LABELS,
  UI_TEXT,
} from '../i18n/translations';
import { InspectedChartItem, useAstroStore } from '../store/useAstroStore';
import { AspectGlyph, BodyGlyph, ELEMENT_COLOR_VAR, SignGlyph } from './Glyphs';

interface ChartInspectorCardProps {
  snapshot: ChartSnapshot;
  item: InspectedChartItem;
  onClose: () => void;
}

function getAspectColor(nature: AspectRecord['nature']): string {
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

export const ChartInspectorCard: React.FC<ChartInspectorCardProps> = ({
  snapshot,
  item,
  onClose,
}) => {
  const { lang, setInspectedItem } = useAstroStore();
  const t = UI_TEXT[lang];

  return (
    <div
      className="absolute inset-x-2 bottom-2 z-20 obs-panel/95 backdrop-blur-md border obs-border-strong rounded-md shadow-2xl max-h-[250px] flex flex-col overflow-hidden text-xs"
      onClick={(e) => e.stopPropagation()}
    >
      {/* BODY / ANGLE INSPECTION */}
      {item.kind === 'body' && (() => {
        const info = analyzeBodyOrAngle(snapshot, item.id);
        const body = info.body;
        const dignity = snapshot.dignities.planets.find(
          (p) => p.planet === (item.id as TraditionalPlanet)
        );
        const starConjs = snapshot.fixedStarConjunctions.filter((c) => c.bodyId === item.id);
        const absLon = body ? body.ecliptic.lon : info.angleLon ?? 0;

        return (
          <>
            <div className="flex items-center justify-between px-3 py-1.5 border-b obs-border bg-[var(--bg-elevated)]/85 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <BodyGlyph id={item.id} size={16} color="var(--accent-primary)" />
                <span className="font-semibold text-[var(--text-primary)]">
                  {BODY_LABELS[item.id][lang]}
                </span>
                <span className="flex items-center gap-1 font-mono-num text-[11px]">
                  <SignGlyph
                    signIndex={info.sign.index}
                    size={12}
                    color={ELEMENT_COLOR_VAR[info.sign.element]}
                  />
                  <span style={{ color: ELEMENT_COLOR_VAR[info.sign.element] }}>
                    {lang === 'zh' ? info.sign.nameZh : info.sign.nameEn}
                  </span>
                  <span>{formatDms(info.signDeg)}</span>
                </span>
                {info.house !== null && (
                  <button
                    type="button"
                    onClick={() => setInspectedItem({ kind: 'house', house: info.house! })}
                    className="font-mono-num text-[10px] px-1.5 py-0.2 rounded bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/25 cursor-pointer"
                  >
                    {lang === 'zh' ? `第 ${info.house} 宫` : `House ${info.house}`}
                  </button>
                )}
                {body?.retrograde && (
                  <span className="font-mono-num text-[10px] px-1 rounded bg-[var(--accent-red)]/18 text-[var(--accent-red)] font-semibold">
                    {t.retrograde}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-0.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] cursor-pointer"
                aria-label="Close Inspector"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-2.5 overflow-y-auto space-y-2">
              {/* Precision Coordinates Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono-num text-[10.5px]">
                <div className="obs-elevated/60 border obs-border rounded px-2 py-1">
                  <div className="text-[9px] text-[var(--text-muted)]">
                    {lang === 'zh' ? '绝对黄经' : 'Ecliptic λ'}
                  </div>
                  <div className="font-semibold">{absLon.toFixed(4)}°</div>
                </div>
                {body && (
                  <>
                    <div className="obs-elevated/60 border obs-border rounded px-2 py-1">
                      <div className="text-[9px] text-[var(--text-muted)]">
                        {lang === 'zh' ? '黄纬 / 日速' : 'Lat / Speed'}
                      </div>
                      <div>
                        {body.ecliptic.lat >= 0 ? '+' : ''}
                        {body.ecliptic.lat.toFixed(2)}° · {body.ecliptic.speedLon >= 0 ? '+' : ''}
                        {body.ecliptic.speedLon.toFixed(2)}°/d
                      </div>
                    </div>
                    <div className="obs-elevated/60 border obs-border rounded px-2 py-1">
                      <div className="text-[9px] text-[var(--text-muted)]">RA / Dec</div>
                      <div>
                        {formatHms(body.equatorial.raHours).slice(0, 7)} /{' '}
                        {body.equatorial.decDeg >= 0 ? '+' : ''}
                        {body.equatorial.decDeg.toFixed(1)}°
                      </div>
                    </div>
                    <div className="obs-elevated/60 border obs-border rounded px-2 py-1">
                      <div className="text-[9px] text-[var(--text-muted)]">
                        {lang === 'zh' ? '定位星' : 'Dispositor'}
                      </div>
                      <button
                        type="button"
                        onClick={() => setInspectedItem({ kind: 'body', id: body.traditionalRuler })}
                        className="inline-flex items-center gap-1 text-[var(--accent-primary)] hover:underline cursor-pointer"
                      >
                        <BodyGlyph id={body.traditionalRuler} size={11} />
                        <span>{BODY_LABELS[body.traditionalRuler][lang]}</span>
                      </button>
                    </div>
                  </>
                )}
              </div>

              {/* Ruled Houses (Flying From -> To) & Classical Dignity */}
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                {info.ruledHousesTraditional.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1 px-2 py-0.5 rounded obs-elevated border obs-border">
                    <span className="text-[var(--text-muted)]">
                      {lang === 'zh' ? '守护宫位 (传统):' : 'Rules (Trad):'}
                    </span>
                    {info.ruledHousesTraditional.map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setInspectedItem({ kind: 'house', house: h })}
                        className="font-mono-num text-[var(--accent-amber)] hover:underline font-medium cursor-pointer"
                      >
                        {lang === 'zh' ? `第${h}宫` : `H${h}`}
                      </button>
                    ))}
                    {info.house !== null && (
                      <span className="text-[var(--text-secondary)]">
                        → {lang === 'zh' ? `飞入第 ${info.house} 宫` : `flies to H${info.house}`}
                      </span>
                    )}
                  </div>
                )}

                {dignity && (
                  <div className="flex flex-wrap items-center gap-1.5 px-2 py-0.5 rounded obs-elevated border obs-border font-mono-num text-[10.5px]">
                    <span className="text-[var(--text-muted)]">{t.score}:</span>
                    <span
                      className={
                        dignity.essentialScore > 0
                          ? 'text-[var(--accent-green)] font-semibold'
                          : dignity.essentialScore < 0
                            ? 'text-[var(--accent-red)] font-semibold'
                            : 'text-[var(--text-secondary)]'
                      }
                    >
                      {dignity.essentialScore > 0 ? `+${dignity.essentialScore}` : dignity.essentialScore}
                    </span>
                    <span className="text-[var(--text-muted)]">·</span>
                    <span>{SOLAR_CONDITION_LABELS[dignity.solarCondition][lang]}</span>
                    {dignity.receptions.map((rec, i) => (
                      <button
                        key={`${rec.host}-${i}`}
                        type="button"
                        onClick={() => setInspectedItem({ kind: 'body', id: rec.host })}
                        className={`inline-flex items-center gap-0.5 px-1 rounded border text-[10px] cursor-pointer ${
                          rec.mutual
                            ? 'border-amber-500/50 bg-amber-500/15 text-amber-400'
                            : 'border-sky-500/40 bg-sky-500/10 text-sky-400'
                        }`}
                      >
                        <span>{rec.mutual ? (lang === 'zh' ? '互容' : 'MR') : lang === 'zh' ? '受接纳' : 'Rec'}</span>
                        <BodyGlyph id={rec.host} size={10} />
                      </button>
                    ))}
                  </div>
                )}

                {dignity && (
                  <div className="w-full flex flex-wrap items-center gap-1.5 px-2 py-1 rounded obs-elevated/55 border obs-border font-mono-num text-[10px] text-[var(--text-secondary)]">
                    <span className="inline-flex items-center gap-0.5">
                      <span className="text-[var(--text-muted)]">{lang === 'zh' ? '三分(昼/夜/协):' : 'Trip(D/N/P):'}</span>
                      {dignity.rulers.triplicity.map((tr, idx) => (
                        <span
                          key={`${tr}-${idx}`}
                          className={`inline-flex items-center ${
                            (snapshot.dignities.isDayChart && idx === 0) ||
                            (!snapshot.dignities.isDayChart && idx === 1)
                              ? 'text-teal-400 font-semibold'
                              : 'opacity-75'
                          }`}
                        >
                          <BodyGlyph id={tr} size={10} />
                          {idx < 2 ? '/' : ''}
                        </span>
                      ))}
                    </span>
                    <span className="text-[var(--text-muted)]">·</span>
                    <span className={`inline-flex items-center gap-0.5 ${dignity.term ? 'text-indigo-400 font-semibold' : ''}`}>
                      <span className="text-[var(--text-muted)]">{lang === 'zh' ? '界:' : 'Term:'}</span>
                      <BodyGlyph id={dignity.rulers.term} size={10} />
                      <span>
                        {pad2(dignity.rulers.termRange[0])}–{pad2(dignity.rulers.termRange[1])}°
                      </span>
                    </span>
                    <span className="text-[var(--text-muted)]">·</span>
                    <span className={`inline-flex items-center gap-0.5 ${dignity.face ? 'text-amber-400 font-semibold' : ''}`}>
                      <span className="text-[var(--text-muted)]">{lang === 'zh' ? '面:' : 'Face:'}</span>
                      <BodyGlyph id={dignity.rulers.face} size={10} />
                      <span>
                        {pad2(dignity.rulers.faceRange[0])}–{pad2(dignity.rulers.faceRange[1])}°
                      </span>
                    </span>
                  </div>
                )}
              </div>

              {/* Fixed Star Conjunctions for this body/angle */}
              {starConjs.length > 0 && (
                <div>
                  <div className="font-mono-num text-[10px] uppercase tracking-wider text-amber-400 mb-1">
                    ★ {lang === 'zh' ? `合大恒星 (${starConjs.length})` : `Fixed Star Conjunctions (${starConjs.length})`}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {starConjs.map((sc) => (
                      <span
                        key={sc.id}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/14 border border-amber-500/40 font-mono-num text-[10.5px] text-amber-300"
                        title={`${sc.star.bayer} · m=${sc.star.magnitude.toFixed(2)} · ${sc.star.nature}`}
                      >
                        <span>★ {lang === 'zh' ? sc.star.nameZh : sc.star.nameEn}</span>
                        <span className="text-[var(--text-secondary)]">
                          Δ{formatDms(sc.orbLon, false, false)}
                        </span>
                        {sc.isDeclinationParallel && <span className="text-sky-400">∥</span>}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Aspects Formed by This Body */}
              <div>
                <div className="font-mono-num text-[10px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  {lang === 'zh' ? `所成相位 (${info.aspects.length})` : `Aspects (${info.aspects.length})`}
                </div>
                {info.aspects.length === 0 ? (
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {lang === 'zh' ? '当前容许度内无显著相位' : 'No active aspects within current orbs'}
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1">
                    {info.aspects.map((asp) => {
                      const other = asp.bodyA === item.id ? asp.bodyB : asp.bodyA;
                      const col = getAspectColor(asp.nature);
                      return (
                        <button
                          key={asp.id}
                          type="button"
                          onClick={() => setInspectedItem({ kind: 'body', id: other })}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded obs-elevated border obs-border hover:border-[var(--accent-primary)] font-mono-num text-[10.5px] cursor-pointer"
                          title={ASPECT_LABELS[asp.type][lang]}
                        >
                          <AspectGlyph type={asp.type} size={11} color={col} />
                          <BodyGlyph id={other} size={11} />
                          <span>{BODY_LABELS[other][lang]}</span>
                          <span className="text-[var(--text-muted)]">
                            {formatDms(asp.orb, false, false)}
                            {asp.applying === true ? 'A' : asp.applying === false ? 'S' : ''}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </>
        );
      })()}

      {/* HOUSE INSPECTION (CUSP, RULERS, FLYING HOUSES, INTERCEPTED SIGNS, OCCUPANTS) */}
      {item.kind === 'house' && (() => {
        const hInfo = analyzeHouse(snapshot, item.house);
        const angleTag =
          hInfo.house === 1
            ? 'ASC'
            : hInfo.house === 4
              ? 'IC'
              : hInfo.house === 7
                ? 'DSC'
                : hInfo.house === 10
                  ? 'MC'
                  : null;

        return (
          <>
            <div className="flex items-center justify-between px-3 py-1.5 border-b obs-border bg-[var(--bg-elevated)]/85 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono-num px-1.5 py-0.2 rounded bg-[var(--accent-primary)]/18 text-[var(--accent-primary)] font-bold text-[11px]">
                  {lang === 'zh' ? `第 ${hInfo.house} 宫` : `House ${hInfo.house}`}
                  {angleTag ? ` · ${angleTag}` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => setInspectedItem({ kind: 'sign', signIndex: hInfo.sign.index })}
                  className="flex items-center gap-1 font-mono-num text-[11px] hover:underline cursor-pointer"
                >
                  <SignGlyph
                    signIndex={hInfo.sign.index}
                    size={12}
                    color={ELEMENT_COLOR_VAR[hInfo.sign.element]}
                  />
                  <span style={{ color: ELEMENT_COLOR_VAR[hInfo.sign.element] }}>
                    {lang === 'zh' ? hInfo.sign.nameZh : hInfo.sign.nameEn}
                  </span>
                  <span>{formatDms(hInfo.cusp.signDeg)}</span>
                </button>
                <span className="font-mono-num text-[10px] text-[var(--text-muted)]">
                  {lang === 'zh' ? `跨度 ${hInfo.spanDeg.toFixed(1)}°` : `Span ${hInfo.spanDeg.toFixed(1)}°`}
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-0.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-2.5 overflow-y-auto space-y-2">
              {/* House Rulers & Flying-House Paths */}
              <div>
                <div className="font-mono-num text-[10px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  {lang === 'zh' ? '宫主星飞宫路径' : 'House Ruler & Flying House'}
                </div>
                <div className="space-y-1">
                  {hInfo.flights.map((fl, idx) => {
                    const placedSign =
                      fl.placedSignIndex !== null ? ZODIAC_SIGNS[fl.placedSignIndex] : null;
                    const roleText =
                      fl.role === 'traditional'
                        ? lang === 'zh'
                          ? '传统宫主'
                          : 'Trad Ruler'
                        : fl.role === 'modern'
                          ? lang === 'zh'
                            ? '现代宫主'
                            : 'Mod Ruler'
                          : lang === 'zh'
                            ? `劫夺(${ZODIAC_SIGNS[fl.interceptedSignIndex ?? 0].nameZh.slice(0, 2)})主星`
                            : `Intercepted (${ZODIAC_SIGNS[fl.interceptedSignIndex ?? 0].abbr})`;

                    return (
                      <div
                        key={`${fl.role}-${fl.rulerId}-${idx}`}
                        className="flex flex-wrap items-center justify-between gap-2 px-2 py-1 rounded obs-elevated/65 border obs-border text-[11px]"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono-num text-[10px] text-[var(--text-muted)]">
                            {roleText}
                          </span>
                          <button
                            type="button"
                            onClick={() => setInspectedItem({ kind: 'body', id: fl.rulerId })}
                            className="inline-flex items-center gap-1 font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
                          >
                            <BodyGlyph id={fl.rulerId} size={13} />
                            <span>{BODY_LABELS[fl.rulerId][lang]}</span>
                            {fl.retrograde && (
                              <span className="text-[9px] text-[var(--accent-red)]">R</span>
                            )}
                          </button>
                        </div>

                        {fl.placedHouse !== null && placedSign && fl.placedSignDeg !== null ? (
                          <div className="flex items-center gap-1.5 font-mono-num text-[10.5px]">
                            <ArrowRight className="w-3 h-3 text-[var(--accent-amber)]" />
                            <button
                              type="button"
                              onClick={() => setInspectedItem({ kind: 'house', house: fl.placedHouse! })}
                              className="px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-400 font-semibold hover:bg-amber-500/25 cursor-pointer"
                            >
                              {lang === 'zh' ? `飞入第 ${fl.placedHouse} 宫` : `→ House ${fl.placedHouse}`}
                            </button>
                            <span className="text-[var(--text-secondary)]">
                              {lang === 'zh' ? placedSign.nameZh.slice(0, 2) : placedSign.abbr}{' '}
                              {formatDms(fl.placedSignDeg, false, false)}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[var(--text-muted)]">—</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Occupant Planets in This House */}
              <div>
                <div className="font-mono-num text-[10px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  {lang === 'zh'
                    ? `宫内落入天体 (${hInfo.occupants.length})`
                    : `Planets in House ${hInfo.house} (${hInfo.occupants.length})`}
                </div>
                {hInfo.occupants.length === 0 ? (
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {lang === 'zh' ? '本宫为空宫（无落入行星或虚点）' : 'Empty house (no bodies placed)'}
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1">
                    {hInfo.occupants.map((occ) => {
                      const s = ZODIAC_SIGNS[occ.ecliptic.signIndex];
                      return (
                        <button
                          key={occ.id}
                          type="button"
                          onClick={() => setInspectedItem({ kind: 'body', id: occ.id })}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded obs-elevated border obs-border hover:border-[var(--accent-primary)] font-mono-num text-[10.5px] cursor-pointer"
                        >
                          <BodyGlyph id={occ.id} size={12} />
                          <span className="font-sans font-medium">{BODY_LABELS[occ.id][lang]}</span>
                          <span style={{ color: ELEMENT_COLOR_VAR[s.element] }}>
                            {formatDms(occ.ecliptic.signDeg, false, false)}
                          </span>
                          {occ.retrograde && <span className="text-[var(--accent-red)]">R</span>}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </>
        );
      })()}

      {/* SIGN INSPECTION */}
      {item.kind === 'sign' && (() => {
        const occ = analyzeAllSigns(snapshot)[item.signIndex];
        return (
          <>
            <div className="flex items-center justify-between px-3 py-1.5 border-b obs-border bg-[var(--bg-elevated)]/85 shrink-0">
              <div className="flex items-center gap-2">
                <SignGlyph
                  signIndex={occ.sign.index}
                  size={15}
                  color={ELEMENT_COLOR_VAR[occ.sign.element]}
                />
                <span className="font-semibold">
                  {lang === 'zh' ? occ.sign.nameZh : occ.sign.nameEn}
                </span>
                <span className="font-mono-num text-[10px] text-[var(--text-muted)] uppercase">
                  {occ.sign.element} · {occ.sign.modality} · {occ.sign.polarity}
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-0.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="p-2.5 overflow-y-auto space-y-2 text-[11px]">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setInspectedItem({ kind: 'body', id: occ.sign.traditionalRuler })}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded obs-elevated border obs-border hover:border-[var(--accent-primary)] cursor-pointer"
                >
                  <span className="text-[var(--text-muted)]">
                    {lang === 'zh' ? '传统守护:' : 'Trad Ruler:'}
                  </span>
                  <BodyGlyph id={occ.sign.traditionalRuler} size={12} />
                  <span className="font-medium">{BODY_LABELS[occ.sign.traditionalRuler][lang]}</span>
                  {occ.traditionalRulerBody && (
                    <span className="font-mono-num text-[10px] text-[var(--accent-amber)]">
                      (H{occ.traditionalRulerBody.house})
                    </span>
                  )}
                </button>
                {occ.sign.modernRuler !== occ.sign.traditionalRuler && (
                  <button
                    type="button"
                    onClick={() => setInspectedItem({ kind: 'body', id: occ.sign.modernRuler })}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded obs-elevated border obs-border hover:border-[var(--accent-primary)] cursor-pointer"
                  >
                    <span className="text-[var(--text-muted)]">
                      {lang === 'zh' ? '现代守护:' : 'Mod Ruler:'}
                    </span>
                    <BodyGlyph id={occ.sign.modernRuler} size={12} />
                    <span className="font-medium">{BODY_LABELS[occ.sign.modernRuler][lang]}</span>
                    {occ.modernRulerBody && (
                      <span className="font-mono-num text-[10px] text-[var(--accent-amber)]">
                        (H{occ.modernRulerBody.house})
                      </span>
                    )}
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[var(--text-muted)] font-mono-num text-[10px]">
                  {lang === 'zh' ? '落入天体:' : 'Bodies:'}
                </span>
                {occ.bodies.length === 0 ? (
                  <span className="text-[var(--text-muted)]">—</span>
                ) : (
                  occ.bodies.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setInspectedItem({ kind: 'body', id: b.id })}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded obs-elevated border obs-border hover:border-[var(--accent-primary)] font-mono-num text-[10.5px] cursor-pointer"
                    >
                      <BodyGlyph id={b.id} size={11} />
                      <span>{BODY_LABELS[b.id][lang]}</span>
                      <span>{formatDms(b.ecliptic.signDeg, false, false)}</span>
                    </button>
                  ))
                )}
              </div>

              {occ.cusps.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[var(--text-muted)] font-mono-num text-[10px]">
                    {lang === 'zh' ? '落入宫头:' : 'Cusps:'}
                  </span>
                  {occ.cusps.map((c) => (
                    <button
                      key={c.house}
                      type="button"
                      onClick={() => setInspectedItem({ kind: 'house', house: c.house })}
                      className="px-1.5 py-0.5 rounded obs-elevated border obs-border hover:border-[var(--accent-primary)] font-mono-num text-[10.5px] cursor-pointer"
                    >
                      H{c.house} · {formatDms(c.signDeg, false, false)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        );
      })()}

      {/* ASPECT INSPECTION */}
      {item.kind === 'aspect' && (() => {
        const asp = snapshot.aspects.find((a) => a.id === item.aspectId);
        if (!asp) return null;
        const col = getAspectColor(asp.nature);
        return (
          <>
            <div className="flex items-center justify-between px-3 py-1.5 border-b obs-border bg-[var(--bg-elevated)]/85 shrink-0">
              <div className="flex items-center gap-2">
                <AspectGlyph type={asp.type} size={14} color={col} />
                <span className="font-semibold" style={{ color: col }}>
                  {ASPECT_LABELS[asp.type][lang]}
                </span>
                <span className="font-mono-num text-[11px]">
                  Δ {formatDms(asp.orb)}
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-0.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setInspectedItem({ kind: 'body', id: asp.bodyA })}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded obs-elevated border obs-border hover:border-[var(--accent-primary)] font-medium cursor-pointer"
                >
                  <BodyGlyph id={asp.bodyA} size={14} />
                  {BODY_LABELS[asp.bodyA][lang]}
                </button>
                <AspectGlyph type={asp.type} size={14} color={col} />
                <button
                  type="button"
                  onClick={() => setInspectedItem({ kind: 'body', id: asp.bodyB })}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded obs-elevated border obs-border hover:border-[var(--accent-primary)] font-medium cursor-pointer"
                >
                  <BodyGlyph id={asp.bodyB} size={14} />
                  {BODY_LABELS[asp.bodyB][lang]}
                </button>
              </div>
              <div className="font-mono-num text-[11px] text-[var(--text-secondary)]">
                {lang === 'zh' ? '实际角距' : 'Sep'}: {asp.actualAngle.toFixed(2)}° ·{' '}
                {lang === 'zh' ? '上限' : 'Max'}: {formatDms(asp.maxOrb, false, false)} ·{' '}
                {asp.applying === true ? t.applying : asp.applying === false ? t.separating : '—'}
              </div>
            </div>
          </>
        );
      })()}
    </div>
  );
};
