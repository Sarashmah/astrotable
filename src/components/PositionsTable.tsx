import React, { useState } from 'react';
import { ArrowLeftRight, Download } from 'lucide-react';
import {
  AyanamsaId,
  ChartSnapshot,
  EclipticEpoch,
  ObserverCenter,
  PlanetCenterId,
  ZodiacSystem,
} from '../engine/types';
import { formatDms, formatHms } from '../engine/math';
import { ZODIAC_SIGNS } from '../engine/zodiac';
import {
  AYANAMSA_LABELS,
  BODY_LABELS,
  EPOCH_LABELS,
  OBSERVER_CENTER_LABELS,
  UI_TEXT,
  ZODIAC_SYSTEM_LABELS,
} from '../i18n/translations';
import { useAstroStore } from '../store/useAstroStore';
import { BodyGlyph, ELEMENT_COLOR_VAR, SignGlyph } from './Glyphs';

interface PositionsTableProps {
  snapshot: ChartSnapshot;
}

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

const AYANAMSAS: AyanamsaId[] = [
  'lahiri',
  'fagan_bradley',
  'true_spica',
  'aldebaran_15tau',
  'raman',
  'krishnamurti',
  'custom',
];

export const PositionsTable: React.FC<PositionsTableProps> = ({ snapshot }) => {
  const {
    lang,
    labelMode,
    settings,
    hoveredBody,
    selectedBody,
    updateSettings,
    setHoveredBody,
    setSelectedBody,
  } = useAstroStore();
  const t = UI_TEXT[lang];

  const [showEquatorial, setShowEquatorial] = useState(true);
  const [showHorizontal, setShowHorizontal] = useState(false);
  const [showHelio, setShowHelio] = useState(false);
  const [showCusps, setShowCusps] = useState(true);

  const isTransformed =
    settings.zodiacSystem !== 'tropical' ||
    settings.observerCenter !== 'geocentric' ||
    settings.eclipticEpoch !== 'trueOfDate';

  const showBaselineCols = settings.compareBaselineTropical || isTransformed;
  const activeFocus = hoveredBody ?? selectedBody;

  const visibleBodies = snapshot.bodies.filter(
    (b) =>
      !settings.traditionalMode ||
      !['Uranus', 'Neptune', 'Pluto', 'MeanLilith'].includes(b.id)
  );

  const handleExportCsv = () => {
    const header = [
      'Body',
      'ActiveLonDeg',
      'ActiveSign',
      'ActiveSignDeg',
      'BaselineTropicalLonDeg',
      'DeltaLonDeg',
      'LatDeg',
      'SpeedDegPerDay',
      'Retrograde',
      'RA_Hours',
      'Dec_Deg',
      'OOB',
      'AltitudeDeg',
      'AzimuthDeg',
      'HelioLonDeg',
      'DistanceAU',
      'House',
      'Magnitude',
    ];
    const rows = visibleBodies.map((b) => [
      b.id,
      b.ecliptic.lon.toFixed(6),
      ZODIAC_SIGNS[b.ecliptic.signIndex].nameEn,
      b.ecliptic.signDeg.toFixed(4),
      b.baseline.lon.toFixed(6),
      b.deltaLon.toFixed(5),
      b.ecliptic.lat.toFixed(5),
      b.ecliptic.speedLon.toFixed(5),
      b.retrograde ? 'R' : 'D',
      b.equatorial.raHours.toFixed(5),
      b.equatorial.decDeg.toFixed(5),
      b.equatorial.isOutOfBounds ? 'OOB' : '',
      b.horizontal.altitudeDeg.toFixed(3),
      b.horizontal.azimuthDeg.toFixed(3),
      b.heliocentric.lon.toFixed(5),
      b.ecliptic.distanceAu.toFixed(5),
      b.house,
      b.magnitude !== null ? b.magnitude.toFixed(2) : '',
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `astrotable-positions-${snapshot.calendars.gregorian.formattedDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    const payload = {
      timestampUtc: snapshot.timestampUtc.toISOString(),
      location: snapshot.location,
      frame: snapshot.frameDescription,
      ayanamsaDeg: snapshot.ayanamsaDeg,
      calendars: {
        gregorian: snapshot.calendars.gregorian,
        julian: snapshot.calendars.julian,
        chinese: snapshot.calendars.chinese,
        islamic: snapshot.calendars.islamic,
        planetaryDay: snapshot.calendars.planetaryTime.planetaryDayRuler,
        planetaryHour: snapshot.calendars.planetaryTime.currentHourRuler,
      },
      bodies: visibleBodies,
      houses: snapshot.houses,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `astrotable-snapshot-${snapshot.calendars.gregorian.formattedDate}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Inline Zodiac & Reference Frame Transformation Ribbon */}
      <div className="px-3 py-2 border-b obs-border bg-[var(--bg-elevated)]/40 space-y-2 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="flex items-center gap-1 font-mono-num text-[10px] uppercase tracking-wider text-[var(--text-muted)] mr-1 whitespace-nowrap shrink-0">
              <ArrowLeftRight className="w-3 h-3 text-[var(--accent-primary)] shrink-0" />
              {lang === 'zh' ? '黄道/参考系变换' : 'Ecliptic Transform'}
            </span>

            {/* Zodiac System Segmented Control */}
            <div className="flex rounded border obs-border overflow-hidden">
              {(['tropical', 'sidereal', 'draconic'] as ZodiacSystem[]).map((z) => (
                <button
                  key={z}
                  onClick={() => updateSettings({ zodiacSystem: z })}
                  className={`px-2 py-0.5 text-[11px] cursor-pointer transition-colors ${
                    settings.zodiacSystem === z
                      ? 'bg-[var(--accent-primary)] text-white font-medium'
                      : 'obs-panel hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]'
                  }`}
                >
                  {ZODIAC_SYSTEM_LABELS[z][lang]}
                </button>
              ))}
            </div>

            {settings.zodiacSystem === 'sidereal' && (
              <select
                value={settings.ayanamsa}
                onChange={(e) => updateSettings({ ayanamsa: e.target.value as AyanamsaId })}
                className="obs-panel border obs-border rounded px-1.5 py-0.5 text-[11px] font-mono-num outline-none cursor-pointer"
              >
                {AYANAMSAS.map((a) => (
                  <option key={a} value={a}>
                    {AYANAMSA_LABELS[a][lang]}
                  </option>
                ))}
              </select>
            )}

            {/* Observer Center Segmented Control */}
            <div className="flex rounded border obs-border overflow-hidden">
              {(['geocentric', 'topocentric', 'heliocentric', 'planetocentric'] as ObserverCenter[]).map(
                (c) => (
                  <button
                    key={c}
                    onClick={() => updateSettings({ observerCenter: c })}
                    className={`px-2 py-0.5 text-[11px] cursor-pointer transition-colors ${
                      settings.observerCenter === c
                        ? 'bg-amber-400 text-[#0b0e11] font-semibold'
                        : 'obs-panel hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {OBSERVER_CENTER_LABELS[c][lang].split(' ')[0]}
                  </button>
                )
              )}
            </div>

            {settings.observerCenter === 'planetocentric' && (
              <select
                value={settings.centerPlanet}
                onChange={(e) => updateSettings({ centerPlanet: e.target.value as PlanetCenterId })}
                className="obs-panel border border-[var(--accent-amber)]/60 rounded px-1.5 py-0.5 text-[11px] font-mono-num outline-none cursor-pointer text-[var(--accent-amber)]"
              >
                {PLANET_CENTERS.map((p) => (
                  <option key={p} value={p}>
                    {BODY_LABELS[p][lang]}
                  </option>
                ))}
              </select>
            )}

            {/* Epoch */}
            <select
              value={settings.eclipticEpoch}
              onChange={(e) => updateSettings({ eclipticEpoch: e.target.value as EclipticEpoch })}
              className="obs-panel border obs-border rounded px-1.5 py-0.5 text-[11px] outline-none cursor-pointer"
            >
              {(['trueOfDate', 'meanOfDate', 'j2000'] as EclipticEpoch[]).map((ep) => (
                <option key={ep} value={ep}>
                  {EPOCH_LABELS[ep][lang]}
                </option>
              ))}
            </select>
          </div>

          {/* Column Group Toggles & Exports */}
          <div className="flex flex-wrap items-center gap-1 text-[11px]">
            {[
              {
                active: showBaselineCols,
                onClick: () => updateSettings({ compareBaselineTropical: !settings.compareBaselineTropical }),
                label: t.compareBaseline,
              },
              { active: showEquatorial, onClick: () => setShowEquatorial((v) => !v), label: 'RA/Dec' },
              { active: showHorizontal, onClick: () => setShowHorizontal((v) => !v), label: 'Alt/Az' },
              { active: showHelio, onClick: () => setShowHelio((v) => !v), label: 'Helio' },
            ].map((col) => (
              <button
                key={col.label}
                onClick={col.onClick}
                className={`px-2 py-0.5 rounded border font-mono-num cursor-pointer ${
                  col.active
                    ? 'border-[var(--accent-primary)]/60 bg-[var(--accent-primary)]/12 text-[var(--accent-primary)]'
                    : 'obs-border text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {col.label}
              </button>
            ))}

            <button
              onClick={handleExportCsv}
              className="flex items-center gap-1 px-2 py-0.5 rounded border obs-border hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
              title={t.exportCsv}
            >
              <Download className="w-3 h-3" />
              CSV
            </button>
            <button
              onClick={handleExportJson}
              className="flex items-center gap-1 px-2 py-0.5 rounded border obs-border hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
              title={t.exportJson}
            >
              JSON
            </button>
          </div>
        </div>

        {/* Active Transformation Offset Summary */}
        {isTransformed && (
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono-num text-[var(--text-secondary)] pt-1 border-t obs-border/60">
            <span>
              ACTIVE: <strong className="text-[var(--accent-primary)]">{snapshot.frameDescription}</strong>
            </span>
            {settings.zodiacSystem === 'sidereal' && (
              <span>
                AYANAMSA: <strong className="text-[var(--text-primary)]">-{formatDms(snapshot.ayanamsaDeg)}</strong>
              </span>
            )}
            {settings.zodiacSystem === 'draconic' && (
              <span>
                NORTH NODE ZERO: <strong className="text-[var(--text-primary)]">-{formatDms(snapshot.draconicOffsetDeg)}</strong>
              </span>
            )}
            <span className="text-[var(--text-muted)]">
              {lang === 'zh'
                ? '下表并排展示「回归地心基准」与「当前变换黄道」及经度差值 Δλ'
                : 'Comparing Tropical Geocentric baseline vs Active Transformed coordinates (Δλ)'}
            </span>
          </div>
        )}
      </div>

      {/* Scrollable Data Area */}
      <div className="flex-1 overflow-auto">
        <table className="w-full border-collapse text-xs whitespace-nowrap">
          <thead className="sticky top-0 z-10 obs-elevated border-b obs-border-strong text-[11px] text-[var(--text-secondary)]">
            <tr>
              <th className="text-left px-3 py-1.5 font-medium">{lang === 'zh' ? '天体' : 'Body'}</th>
              <th className="text-left px-2.5 py-1.5 font-medium">{t.transformedCol}</th>
              {showBaselineCols && (
                <>
                  <th className="text-left px-2.5 py-1.5 font-medium text-[var(--text-muted)]">
                    {t.baselineCol}
                  </th>
                  <th className="text-right px-2.5 py-1.5 font-medium text-[var(--accent-primary)]">
                    {t.deltaCol}
                  </th>
                </>
              )}
              <th className="text-right px-2.5 py-1.5 font-medium">{t.latCol}</th>
              <th className="text-right px-2.5 py-1.5 font-medium">{t.speedCol}</th>
              <th className="text-center px-2 py-1.5 font-medium">{t.houseCol}</th>
              <th className="text-center px-2 py-1.5 font-medium">{t.rulerCol}</th>
              {showEquatorial && (
                <>
                  <th className="text-right px-2.5 py-1.5 font-medium">{t.raCol}</th>
                  <th className="text-right px-2.5 py-1.5 font-medium">{t.decCol}</th>
                </>
              )}
              {showHorizontal && (
                <th className="text-right px-2.5 py-1.5 font-medium">{t.altAzCol}</th>
              )}
              {showHelio && <th className="text-right px-2.5 py-1.5 font-medium">{t.helioCol}</th>}
              <th className="text-right px-2.5 py-1.5 font-medium">{t.magCol}</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[var(--border-hairline)]">
            {visibleBodies.map((b) => {
              const sign = ZODIAC_SIGNS[b.ecliptic.signIndex];
              const baseSign = ZODIAC_SIGNS[b.baseline.signIndex];
              const isFocused = activeFocus === b.id;
              const rulerId = settings.traditionalMode ? b.traditionalRuler : b.modernRuler;

              return (
                <tr
                  key={b.id}
                  onMouseEnter={() => setHoveredBody(b.id)}
                  onMouseLeave={() => setHoveredBody(null)}
                  onClick={() => setSelectedBody(selectedBody === b.id ? null : b.id)}
                  className={`cursor-pointer transition-colors ${
                    isFocused
                      ? 'bg-[var(--accent-primary)]/14'
                      : 'hover:bg-[var(--bg-hover)]/65'
                  }`}
                >
                  {/* Body Name & Glyph */}
                  <td className="px-3 py-1.5">
                    <div className="flex items-center gap-1.5">
                      {labelMode !== 'text' && (
                        <BodyGlyph
                          id={b.id}
                          size={15}
                          color={
                            isFocused
                              ? 'var(--accent-primary)'
                              : b.id === 'Sun'
                                ? 'var(--accent-amber)'
                                : 'var(--text-primary)'
                          }
                        />
                      )}
                      {labelMode !== 'glyph' && (
                        <span className="font-medium text-[var(--text-primary)]">
                          {BODY_LABELS[b.id][lang]}
                        </span>
                      )}
                      {b.retrograde && (
                        <span className="font-mono-num text-[10px] px-1 rounded bg-[var(--accent-red)]/15 text-[var(--accent-red)] font-semibold">
                          R
                        </span>
                      )}
                      {b.stationary && (
                        <span className="font-mono-num text-[10px] px-1 rounded bg-[var(--accent-amber)]/15 text-[var(--accent-amber)] font-semibold">
                          St
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Active Transformed Longitude */}
                  <td className="px-2.5 py-1.5 font-mono-num">
                    <div className="flex items-center gap-1.5">
                      <SignGlyph
                        signIndex={sign.index}
                        size={13}
                        color={ELEMENT_COLOR_VAR[sign.element]}
                      />
                      <span className="text-[var(--text-primary)] font-medium">
                        {formatDms(b.ecliptic.signDeg)}
                      </span>
                      <span
                        className="text-[11px]"
                        style={{ color: ELEMENT_COLOR_VAR[sign.element] }}
                      >
                        {lang === 'zh' ? sign.nameZh.slice(0, 2) : sign.abbr}
                      </span>
                    </div>
                  </td>

                  {/* Baseline Tropical & Delta Comparison */}
                  {showBaselineCols && (
                    <>
                      <td className="px-2.5 py-1.5 font-mono-num text-[var(--text-secondary)]">
                        <div className="flex items-center gap-1">
                          <SignGlyph
                            signIndex={baseSign.index}
                            size={12}
                            color={ELEMENT_COLOR_VAR[baseSign.element]}
                          />
                          <span>{formatDms(b.baseline.signDeg, false, false)}</span>
                          <span className="text-[10px] text-[var(--text-muted)]">
                            {lang === 'zh' ? baseSign.nameZh.slice(0, 2) : baseSign.abbr}
                          </span>
                        </div>
                      </td>
                      <td
                        className={`px-2.5 py-1.5 text-right font-mono-num ${
                          Math.abs(b.deltaLon) > 0.001
                            ? 'text-[var(--accent-primary)] font-medium'
                            : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {b.deltaLon >= 0 ? '+' : ''}
                        {b.deltaLon.toFixed(3)}°
                      </td>
                    </>
                  )}

                  {/* Ecliptic Latitude */}
                  <td className="px-2.5 py-1.5 text-right font-mono-num text-[var(--text-secondary)]">
                    {b.ecliptic.lat >= 0 ? '+' : ''}
                    {b.ecliptic.lat.toFixed(2)}°
                  </td>

                  {/* Daily Speed */}
                  <td
                    className={`px-2.5 py-1.5 text-right font-mono-num ${
                      b.retrograde ? 'text-[var(--accent-red)]' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {b.ecliptic.speedLon >= 0 ? '+' : ''}
                    {b.ecliptic.speedLon.toFixed(3)}°
                  </td>

                  {/* House */}
                  <td className="px-2 py-1.5 text-center font-mono-num text-[var(--text-secondary)]">
                    {settings.observerCenter === 'geocentric' || settings.observerCenter === 'topocentric'
                      ? `${b.house}H`
                      : '—'}
                  </td>

                  {/* Dispositor / Sign Ruler */}
                  <td className="px-2 py-1.5 text-center">
                    <span title={BODY_LABELS[rulerId][lang]}>
                      <BodyGlyph id={rulerId} size={13} color="var(--text-secondary)" />
                    </span>
                  </td>

                  {/* Equatorial RA & Dec */}
                  {showEquatorial && (
                    <>
                      <td className="px-2.5 py-1.5 text-right font-mono-num text-[var(--text-secondary)]">
                        {formatHms(b.equatorial.raHours)}
                      </td>
                      <td className="px-2.5 py-1.5 text-right font-mono-num">
                        <span className="text-[var(--text-secondary)]">
                          {b.equatorial.decDeg >= 0 ? '+' : ''}
                          {formatDms(b.equatorial.decDeg, false, false)}
                        </span>
                        {b.equatorial.isOutOfBounds && (
                          <span className="ml-1 text-[9px] px-1 py-0.2 rounded bg-[var(--accent-violet)]/20 text-[var(--accent-violet)] font-semibold">
                            {t.oob}
                          </span>
                        )}
                      </td>
                    </>
                  )}

                  {/* Horizontal Alt/Az */}
                  {showHorizontal && (
                    <td className="px-2.5 py-1.5 text-right font-mono-num text-[var(--text-secondary)]">
                      <span
                        className={
                          b.horizontal.altitudeDeg >= 0
                            ? 'text-[var(--accent-green)]'
                            : 'text-[var(--text-muted)]'
                        }
                      >
                        {b.horizontal.altitudeDeg >= 0 ? '+' : ''}
                        {b.horizontal.altitudeDeg.toFixed(1)}°
                      </span>
                      <span className="text-[var(--text-muted)]"> / </span>
                      <span>{b.horizontal.azimuthDeg.toFixed(1)}°</span>
                    </td>
                  )}

                  {/* Heliocentric */}
                  {showHelio && (
                    <td className="px-2.5 py-1.5 text-right font-mono-num text-[var(--text-secondary)]">
                      {b.id === 'Sun' || b.heliocentric.distanceAu === 0
                        ? '—'
                        : `${b.heliocentric.lon.toFixed(2)}° · ${b.heliocentric.distanceAu.toFixed(3)} AU`}
                    </td>
                  )}

                  {/* Magnitude */}
                  <td className="px-2.5 py-1.5 text-right font-mono-num text-[var(--text-muted)]">
                    {b.magnitude !== null ? b.magnitude.toFixed(2) : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Collapsible 12 House Cusps & Special Angles Section */}
        {(settings.observerCenter === 'geocentric' || settings.observerCenter === 'topocentric') && (
          <div className="border-t obs-border-strong mt-2">
            <button
              onClick={() => setShowCusps((v) => !v)}
              className="w-full flex items-center justify-between px-3 py-1.5 obs-elevated/60 hover:bg-[var(--bg-hover)] text-[11px] font-mono-num uppercase tracking-wider text-[var(--text-secondary)] cursor-pointer"
            >
              <span>
                {t.houseCusps} ({snapshot.houses.system.replace('_', ' ')}) · ASC / MC / Vertex / East Point
              </span>
              <span>{showCusps ? '▾' : '▸'}</span>
            </button>

            {showCusps && (
              <div className="p-3 space-y-2.5">
                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-1.5">
                  {snapshot.houses.cusps.map((c) => {
                    const sign = ZODIAC_SIGNS[c.signIndex];
                    const isAngular = c.house === 1 || c.house === 4 || c.house === 7 || c.house === 10;
                    const tag =
                      c.house === 1
                        ? 'H1 · ASC'
                        : c.house === 4
                          ? 'H4 · IC'
                          : c.house === 7
                            ? 'H7 · DSC'
                            : c.house === 10
                              ? 'H10 · MC'
                              : `H${c.house}`;
                    return (
                      <div
                        key={c.house}
                        className={`px-2 py-1.5 rounded border font-mono-num text-[11px] flex items-center justify-between ${
                          isAngular
                            ? 'border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/6'
                            : 'obs-border obs-elevated/30'
                        }`}
                      >
                        <span className="text-[var(--text-muted)] font-semibold">{tag}</span>
                        <span className="flex items-center gap-1">
                          <SignGlyph
                            signIndex={sign.index}
                            size={11}
                            color={ELEMENT_COLOR_VAR[sign.element]}
                          />
                          <span>{formatDms(c.signDeg, false, false)}</span>
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Extra Points: Vertex, East Point, ARMC */}
                <div className="flex flex-wrap gap-3 text-[11px] font-mono-num text-[var(--text-secondary)] pt-1 border-t obs-border">
                  <span>
                    Vertex:{' '}
                    <strong className="text-[var(--text-primary)]">
                      {formatDms(snapshot.houses.vertex % 30, false, false)}{' '}
                      {ZODIAC_SIGNS[Math.floor(snapshot.houses.vertex / 30)].abbr}
                    </strong>
                  </span>
                  <span>
                    East Point:{' '}
                    <strong className="text-[var(--text-primary)]">
                      {formatDms(snapshot.houses.eastPoint % 30, false, false)}{' '}
                      {ZODIAC_SIGNS[Math.floor(snapshot.houses.eastPoint / 30)].abbr}
                    </strong>
                  </span>
                  <span>
                    ARMC: <strong className="text-[var(--text-primary)]">{snapshot.houses.armc.toFixed(3)}°</strong>
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
