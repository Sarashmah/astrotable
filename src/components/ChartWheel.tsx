import React, { useMemo, useRef, useState } from 'react';
import { Download, Eye, EyeOff, FileText, Info, Layers, Maximize2, Minimize2, RotateCcw } from 'lucide-react';
import { AspectRecord, BodyId, ChartSnapshot } from '../engine/types';
import { CrossAspectRecord } from '../engine/predictive';
import { DEFAULT_VISIBLE_WHEEL_BODIES } from '../engine/computeChart';
import { analyzeHouse } from '../engine/inspector';
import {
  cosD,
  formatClockHours,
  formatDms,
  formatHms,
  norm360,
  shortestAngleDiff,
  sinD,
} from '../engine/math';
import { ZODIAC_SIGNS } from '../engine/zodiac';
import { BODY_LABELS, UI_TEXT } from '../i18n/translations';
import { useAstroStore } from '../store/useAstroStore';
import { AspectGlyph, BodyGlyph, ELEMENT_COLOR_VAR, SignGlyph } from './Glyphs';
import { ASPECT_LABELS } from '../i18n/translations';
import { ChartInspectorCard } from './ChartInspectorCard';

export interface ChartWheelModeBadge {
  label: string;
  innerLabel?: string;
  outerLabel?: string;
  isDerived: boolean;
  onResetToNatal: () => void;
}

interface ChartWheelProps {
  snapshot: ChartSnapshot;
  outerSnapshot?: ChartSnapshot | null;
  crossAspects?: CrossAspectRecord[] | null;
  modeBadge?: ChartWheelModeBadge;
  onOpenPdfExport: () => void;
}

const CX = 280;
const CY = 280;
const R_OUTER = 256;
const R_TICK_IN = 244;
const R_SIGN_IN = 216;
const R_HOUSE_OUT = 216;
const R_PLANET = 178;
const R_HOUSE_IN = 136;
const R_ASPECT = 132;

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

function polarToSvg(lonDeg: number, originLonDeg: number, radius: number): { x: number; y: number } {
  // Pin originLonDeg (ASC or 0° Ari) to 9 o'clock (180° in standard math where 0° is 3 o'clock)
  // Zodiacal longitude increases COUNTER-CLOCKWISE: in SVG (y down), CCW means DECREASING angle!
  // Wait: let's verify!
  // 9 o'clock is math angle 180° -> (cos 180 = -1, sin 180 = 0) -> Left!
  // Going counter-clockwise from 9 o'clock goes DOWN toward 6 o'clock (IC):
  // In SVG (+y is down), 6 o'clock is (0, +R), which is angle +90° (cos 90 = 0, sin 90 = +1)!
  // So angle_svg = 180° - (lon - originLon):
  //   delta = 0°   -> 180° -> (-R, 0)  = 9 o'clock (ASC)!
  //   delta = 90°  -> 90°  -> (0, +R)  = 6 o'clock (IC)!
  //   delta = 180° -> 0°   -> (+R, 0)  = 3 o'clock (DSC)!
  //   delta = 270° -> -90° -> (0, -R)  = 12 o'clock (MC)!
  const angleSvg = 180 - norm360(lonDeg - originLonDeg);
  return {
    x: CX + radius * cosD(angleSvg),
    y: CY + radius * sinD(angleSvg),
  };
}

/** Build an SVG annular sector path from startLon to endLon (counter-clockwise on chart wheel) */
function annularSectorPath(
  startLonDeg: number,
  spanDeg: number,
  originLonDeg: number,
  rInner: number,
  rOuter: number
): string {
  const endLonDeg = norm360(startLonDeg + spanDeg);
  const pOut1 = polarToSvg(startLonDeg, originLonDeg, rOuter);
  const pOut2 = polarToSvg(endLonDeg, originLonDeg, rOuter);
  const pIn2 = polarToSvg(endLonDeg, originLonDeg, rInner);
  const pIn1 = polarToSvg(startLonDeg, originLonDeg, rInner);
  const largeArc = spanDeg > 180 ? 1 : 0;
  return [
    `M ${pOut1.x.toFixed(2)} ${pOut1.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 0 ${pOut2.x.toFixed(2)} ${pOut2.y.toFixed(2)}`,
    `L ${pIn2.x.toFixed(2)} ${pIn2.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 1 ${pIn1.x.toFixed(2)} ${pIn1.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function getAspectStroke(nature: AspectRecord['nature']): string {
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

/**
 * Iterative circular angular repulsion so tightly conjunct glyphs never overlap
 * while keeping exact radial degree pointer ticks on the zodiac ring.
 */
function resolveLabelAngles(
  items: Array<{ id: BodyId; lon: number }>,
  minSepDeg = 10.2
): Map<BodyId, number> {
  if (items.length === 0) return new Map();
  const nodes = items
    .map((it) => ({ id: it.id, orig: norm360(it.lon), pos: norm360(it.lon) }))
    .sort((a, b) => a.orig - b.orig);

  for (let iter = 0; iter < 60; iter++) {
    let moved = false;
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      const b = nodes[(i + 1) % nodes.length];
      const gap = norm360(b.pos - a.pos);
      if (nodes.length === 1) break;
      if (gap < minSepDeg) {
        const push = (minSepDeg - gap) * 0.52;
        a.pos = norm360(a.pos - push);
        b.pos = norm360(b.pos + push);
        moved = true;
      }
    }
    // Gentle spring pull toward true longitude so clusters stay centered
    for (const n of nodes) {
      const diff = shortestAngleDiff(n.pos, n.orig);
      if (Math.abs(diff) > 18) {
        n.pos = norm360(n.pos + Math.sign(diff) * 0.5);
      }
    }
    if (!moved) break;
  }

  return new Map(nodes.map((n) => [n.id, n.pos]));
}

export const ChartWheel: React.FC<ChartWheelProps> = ({
  snapshot,
  outerSnapshot = null,
  crossAspects = null,
  modeBadge,
  onOpenPdfExport,
}) => {
  const {
    lang,
    hoveredBody,
    selectedBody,
    hoveredAspectId,
    inspectedItem,
    wheelCollapsed,
    setHoveredBody,
    setSelectedBody,
    setHoveredAspectId,
    setInspectedItem,
    toggleWheelCollapsed,
    setActiveTab,
    updateSettings,
  } = useAstroStore();

  const t = UI_TEXT[lang];
  const svgRef = useRef<SVGSVGElement>(null);
  const [showAspects, setShowAspects] = useState(true);
  const [showHouses, setShowHouses] = useState(true);
  const [showMiniGrid, setShowMiniGrid] = useState(true);
  const [hoveredHouse, setHoveredHouse] = useState<number | null>(null);
  const [hoveredSign, setHoveredSign] = useState<number | null>(null);
  const [sourceInfoOpen, setSourceInfoOpen] = useState(false);
  const [elementsMenuOpen, setElementsMenuOpen] = useState(false);

  const isGeoLike =
    snapshot.settings.observerCenter === 'geocentric' ||
    snapshot.settings.observerCenter === 'topocentric';

  // Anchor ASC to 9 o'clock for geocentric/topocentric; 0° Aries to 9 o'clock for helio/planetocentric
  const originLon = isGeoLike ? snapshot.houses.asc : 0;

  const visMap = useMemo(
    () => ({
      ...DEFAULT_VISIBLE_WHEEL_BODIES,
      ...(snapshot.settings.visibleWheelBodies || {}),
    }),
    [snapshot.settings.visibleWheelBodies]
  );

  const toggleWheelBody = (id: BodyId) => {
    const next = { ...visMap, [id]: !visMap[id] };
    // Keep North Node toggle synced between TrueNode and MeanNode
    if (id === 'TrueNode' || id === 'MeanNode') {
      next.TrueNode = !visMap[id];
      next.MeanNode = !visMap[id];
    }
    updateSettings({ visibleWheelBodies: next });
  };

  const applyWheelPreset = (preset: 'default' | 'traditional' | 'all_with_asteroids' | 'planets_only') => {
    const base: Record<BodyId, boolean> = { ...DEFAULT_VISIBLE_WHEEL_BODIES };
    if (preset === 'traditional') {
      (['Uranus', 'Neptune', 'Pluto', 'Chiron', 'Ceres', 'Pallas', 'Juno', 'Vesta', 'TrueNode', 'MeanNode', 'SouthNode', 'MeanLilith', 'PartOfSpirit', 'Vertex', 'EastPoint'] as BodyId[]).forEach(
        (id) => {
          base[id] = false;
        }
      );
      base.PartOfFortune = true;
    } else if (preset === 'all_with_asteroids') {
      (['Chiron', 'Ceres', 'Pallas', 'Juno', 'Vesta', 'SouthNode', 'PartOfFortune', 'PartOfSpirit', 'Vertex', 'EastPoint'] as BodyId[]).forEach(
        (id) => {
          base[id] = true;
        }
      );
    } else if (preset === 'planets_only') {
      (['Chiron', 'Ceres', 'Pallas', 'Juno', 'Vesta', 'TrueNode', 'MeanNode', 'SouthNode', 'MeanLilith', 'PartOfFortune', 'PartOfSpirit', 'Vertex', 'EastPoint'] as BodyId[]).forEach(
        (id) => {
          base[id] = false;
        }
      );
    }
    updateSettings({ visibleWheelBodies: base });
  };

  interface WheelRenderItem {
    id: BodyId;
    lon: number;
    signIndex: number;
    signDeg: number;
    house: number;
    retrograde: boolean;
    isLotOrPoint?: boolean;
  }

  const displayBodies = useMemo<WheelRenderItem[]>(() => {
    const items: WheelRenderItem[] = [];
    for (const b of snapshot.bodies) {
      if (!visMap[b.id]) continue;
      items.push({
        id: b.id,
        lon: b.ecliptic.lon,
        signIndex: b.ecliptic.signIndex,
        signDeg: b.ecliptic.signDeg,
        house: b.house,
        retrograde: b.retrograde,
        isLotOrPoint: b.category === 'node' || b.category === 'point',
      });
    }
    if (isGeoLike) {
      const pof = snapshot.dignities.lots.find((l) => l.id === 'PartOfFortune');
      if (pof && visMap.PartOfFortune) {
        items.push({
          id: 'PartOfFortune',
          lon: pof.lon,
          signIndex: pof.signIndex,
          signDeg: pof.signDeg,
          house: pof.house,
          retrograde: false,
          isLotOrPoint: true,
        });
      }
      const pos = snapshot.dignities.lots.find((l) => l.id === 'PartOfSpirit');
      if (pos && visMap.PartOfSpirit) {
        items.push({
          id: 'PartOfSpirit',
          lon: pos.lon,
          signIndex: pos.signIndex,
          signDeg: pos.signDeg,
          house: pos.house,
          retrograde: false,
          isLotOrPoint: true,
        });
      }
      if (visMap.Vertex) {
        const vLon = snapshot.houses.vertex;
        const vH =
          snapshot.houses.cusps.findIndex((_, i) => {
            const start = snapshot.houses.cusps[i].lon;
            const end = snapshot.houses.cusps[(i + 1) % 12].lon;
            return norm360(vLon - start) < norm360(end - start);
          }) + 1;
        items.push({
          id: 'Vertex',
          lon: vLon,
          signIndex: Math.floor(norm360(vLon) / 30) % 12,
          signDeg: norm360(vLon) % 30,
          house: vH || 1,
          retrograde: false,
          isLotOrPoint: true,
        });
      }
      if (visMap.EastPoint) {
        const epLon = snapshot.houses.eastPoint;
        items.push({
          id: 'EastPoint',
          lon: epLon,
          signIndex: Math.floor(norm360(epLon) / 30) % 12,
          signDeg: norm360(epLon) % 30,
          house: 1,
          retrograde: false,
          isLotOrPoint: true,
        });
      }
    }
    return items;
  }, [snapshot.bodies, snapshot.dignities.lots, snapshot.houses, isGeoLike, visMap]);

  const visibleIdSet = useMemo(() => {
    const set = new Set<BodyId>(displayBodies.map((d) => d.id));
    if (isGeoLike) {
      set.add('ASC');
      set.add('MC');
      set.add('DSC');
      set.add('IC');
    }
    return set;
  }, [displayBodies, isGeoLike]);

  const isBiWheel = Boolean(outerSnapshot);
  const rPlanetInner = isBiWheel ? 156 : R_PLANET;
  const rPlanetOuter = 197;
  const rDivider = 176;
  const rHouseIn = isBiWheel ? 128 : R_HOUSE_IN;
  const rAspect = isBiWheel ? 124 : R_ASPECT;

  const outerDisplayBodies = useMemo<WheelRenderItem[]>(() => {
    if (!outerSnapshot) return [];
    const items: WheelRenderItem[] = [];
    for (const b of outerSnapshot.bodies) {
      if (!visMap[b.id]) continue;
      items.push({
        id: b.id,
        lon: b.ecliptic.lon,
        signIndex: b.ecliptic.signIndex,
        signDeg: b.ecliptic.signDeg,
        house: b.house,
        retrograde: b.retrograde,
        isLotOrPoint: b.category === 'node' || b.category === 'point',
      });
    }
    if (isGeoLike) {
      const pof = outerSnapshot.dignities.lots.find((l) => l.id === 'PartOfFortune');
      if (pof && visMap.PartOfFortune) {
        items.push({
          id: 'PartOfFortune',
          lon: pof.lon,
          signIndex: pof.signIndex,
          signDeg: pof.signDeg,
          house: pof.house,
          retrograde: false,
          isLotOrPoint: true,
        });
      }
    }
    return items;
  }, [outerSnapshot, isGeoLike, visMap]);

  const outerLabelAngles = useMemo(
    () =>
      resolveLabelAngles(
        outerDisplayBodies.map((b) => ({ id: b.id, lon: b.lon })),
        outerDisplayBodies.length > 13 ? 8.6 : 9.6
      ),
    [outerDisplayBodies]
  );

  const outerLonMap = useMemo(() => {
    const map = new Map<BodyId, number>();
    if (!outerSnapshot) return map;
    for (const b of outerDisplayBodies) map.set(b.id, b.lon);
    map.set('ASC', outerSnapshot.houses.asc);
    map.set('MC', outerSnapshot.houses.mc);
    map.set('DSC', outerSnapshot.houses.dsc);
    map.set('IC', outerSnapshot.houses.ic);
    return map;
  }, [outerSnapshot, outerDisplayBodies]);

  const outerVisibleIdSet = useMemo(() => {
    const set = new Set<BodyId>(outerDisplayBodies.map((d) => d.id));
    if (outerSnapshot && isGeoLike) {
      set.add('ASC');
      set.add('MC');
      set.add('DSC');
      set.add('IC');
    }
    return set;
  }, [outerDisplayBodies, outerSnapshot, isGeoLike]);

  const labelAngles = useMemo(
    () =>
      resolveLabelAngles(
        displayBodies.map((b) => ({ id: b.id, lon: b.lon })),
        displayBodies.length > 14 ? 8.8 : displayBodies.length > 11 ? 9.6 : 10.5
      ),
    [displayBodies]
  );

  const bodyLonMap = useMemo(() => {
    const map = new Map<BodyId, number>();
    for (const b of displayBodies) map.set(b.id, b.lon);
    map.set('ASC', snapshot.houses.asc);
    map.set('MC', snapshot.houses.mc);
    map.set('DSC', snapshot.houses.dsc);
    map.set('IC', snapshot.houses.ic);
    return map;
  }, [displayBodies, snapshot.houses]);

  const activeFocusBody = hoveredBody ?? selectedBody;

  // Highlight house rulers when inspecting a house so flying-house relationships light up on the wheel
  const highlightedHouseRulers = useMemo(() => {
    if (inspectedItem?.kind !== 'house') return new Set<BodyId>();
    const hInfo = analyzeHouse(snapshot, inspectedItem.house);
    return new Set<BodyId>(hInfo.flights.map((f) => f.rulerId));
  }, [inspectedItem, snapshot]);

  // Compact bodies list for the bottom-left Aspectarian Grid
  const miniGridBodies = useMemo(() => {
    const core = displayBodies
      .filter((b) => !b.isLotOrPoint)
      .map((b) => b.id);
    if (isGeoLike) {
      return [...core, 'ASC' as BodyId, 'MC' as BodyId];
    }
    return core;
  }, [displayBodies, isGeoLike]);

  const miniAspectLookup = useMemo(() => {
    const map = new Map<string, AspectRecord>();
    for (const a of snapshot.aspects) {
      map.set(`${a.bodyA}|${a.bodyB}`, a);
      map.set(`${a.bodyB}|${a.bodyA}`, a);
    }
    return map;
  }, [snapshot.aspects]);

  const hoveredAspectObj = useMemo(
    () => (hoveredAspectId ? snapshot.aspects.find((a) => a.id === hoveredAspectId) ?? null : null),
    [hoveredAspectId, snapshot.aspects]
  );

  const handleExportSvg = () => {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    let source = serializer.serializeToString(svgRef.current);
    if (!source.includes('xmlns=')) {
      source = source.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `astrotable-wheel-${snapshot.calendars.gregorian.formattedDate}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const ts = snapshot.calendars.timeScales;

  return (
    <section className="obs-panel border-b lg:border-b-0 lg:border-r flex flex-col shrink-0 lg:w-[440px] xl:w-[490px] 2xl:w-[530px]">
      {/* Wheel Header */}
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b obs-border text-xs">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-mono-num text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] whitespace-nowrap shrink-0">
            {lang === 'zh' ? '黄道星盘' : 'Wheel'}
          </span>
          <span
            className="font-mono-num text-[10px] px-1.5 py-0.2 rounded obs-elevated border obs-border text-[var(--accent-primary)] truncate"
            title={snapshot.frameDescription}
          >
            {snapshot.frameDescription}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0 relative">
          <button
            onClick={() => setElementsMenuOpen((v) => !v)}
            className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono-num border cursor-pointer ${
              elementsMenuOpen
                ? 'border-amber-500/60 text-amber-400 bg-amber-500/15'
                : 'border-[var(--accent-primary)]/45 text-[var(--accent-primary)] bg-[var(--accent-primary)]/10'
            }`}
            title={lang === 'zh' ? '自由选择星盘上显示的行星、小行星、虚点与福点' : 'Customize Visible Wheel Elements'}
          >
            <Layers className="w-3 h-3" />
            <span>{lang === 'zh' ? `星体(${displayBodies.length})` : `Elem(${displayBodies.length})`}</span>
          </button>

          {elementsMenuOpen && (
            <div className="absolute right-0 top-full mt-1 z-40 w-[305px] obs-panel border obs-border-strong rounded-md shadow-2xl p-2.5 space-y-2 text-[11px]">
              <div className="flex items-center justify-between border-b obs-border pb-1.5">
                <span className="font-mono-num text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-primary)]">
                  {lang === 'zh' ? '星盘显示元素配置' : 'Wheel Elements'}
                </span>
                <button
                  type="button"
                  onClick={() => setElementsMenuOpen(false)}
                  className="text-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {lang === 'zh' ? '收起' : 'Close'}
                </button>
              </div>

              {/* Quick Presets */}
              <div className="flex flex-wrap gap-1 font-mono-num text-[10px]">
                {[
                  { id: 'default' as const, zh: '默认(含福点)', en: 'Default+PoF' },
                  { id: 'traditional' as const, zh: '古典七曜+福点', en: 'Trad 7+PoF' },
                  { id: 'all_with_asteroids' as const, zh: '全选+小行星', en: 'All+Asteroids' },
                  { id: 'planets_only' as const, zh: '仅行星', en: 'Planets Only' },
                ].map((pr) => (
                  <button
                    key={pr.id}
                    type="button"
                    onClick={() => applyWheelPreset(pr.id)}
                    className="px-1.5 py-0.5 rounded obs-elevated border obs-border hover:border-[var(--accent-primary)]/60 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {lang === 'zh' ? pr.zh : pr.en}
                  </button>
                ))}
              </div>

              {/* Grouped Element Toggles */}
              {[
                {
                  titleZh: '传统七曜',
                  titleEn: 'Traditional 7',
                  ids: ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'] as BodyId[],
                },
                {
                  titleZh: '三王星',
                  titleEn: 'Outer Planets',
                  ids: ['Uranus', 'Neptune', 'Pluto'] as BodyId[],
                },
                {
                  titleZh: '小行星与凯龙',
                  titleEn: 'Asteroids & Chiron',
                  ids: ['Chiron', 'Ceres', 'Pallas', 'Juno', 'Vesta'] as BodyId[],
                },
                {
                  titleZh: '虚点与阿拉伯点',
                  titleEn: 'Points & Lots',
                  ids: [
                    snapshot.settings.nodeType === 'true' ? 'TrueNode' : 'MeanNode',
                    'SouthNode',
                    'MeanLilith',
                    'PartOfFortune',
                    'PartOfSpirit',
                    'Vertex',
                    'EastPoint',
                  ] as BodyId[],
                },
              ].map((grp) => (
                <div key={grp.titleEn} className="space-y-1">
                  <div className="font-mono-num text-[9.5px] uppercase tracking-wider text-[var(--text-muted)]">
                    {lang === 'zh' ? grp.titleZh : grp.titleEn}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {grp.ids.map((id) => {
                      const on = Boolean(visMap[id]);
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => toggleWheelBody(id)}
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border font-mono-num text-[10px] transition-colors cursor-pointer ${
                            on
                              ? 'border-[var(--accent-primary)]/55 bg-[var(--accent-primary)]/15 text-[var(--text-primary)] font-medium'
                              : 'obs-elevated/40 obs-border text-[var(--text-muted)] opacity-70 hover:opacity-100'
                          }`}
                        >
                          <BodyGlyph id={id} size={11} />
                          <span>{BODY_LABELS[id][lang]}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          <button
            onClick={() => setShowAspects((v) => !v)}
            className={`px-1.5 py-0.5 rounded text-[10px] font-mono-num border cursor-pointer ${
              showAspects
                ? 'border-[var(--accent-primary)]/50 text-[var(--accent-primary)] bg-[var(--accent-primary)]/10'
                : 'obs-border text-[var(--text-muted)]'
            }`}
            title="Toggle Aspect Lines"
          >
            {showAspects ? <Eye className="w-3 h-3 inline mr-0.5" /> : <EyeOff className="w-3 h-3 inline mr-0.5" />}
            ASP
          </button>
          {isGeoLike && (
            <button
              onClick={() => setShowHouses((v) => !v)}
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono-num border cursor-pointer ${
                showHouses
                  ? 'border-[var(--accent-primary)]/50 text-[var(--accent-primary)] bg-[var(--accent-primary)]/10'
                  : 'obs-border text-[var(--text-muted)]'
              }`}
              title="Toggle House Cusps"
            >
              HSE
            </button>
          )}
          <button
            onClick={() =>
              updateSettings({ showFixedStarsOnWheel: !(snapshot.settings.showFixedStarsOnWheel ?? true) })
            }
            className={`px-1.5 py-0.5 rounded text-[10px] font-mono-num border cursor-pointer ${
              snapshot.settings.showFixedStarsOnWheel ?? true
                ? 'border-amber-500/50 text-amber-400 bg-amber-500/12'
                : 'obs-border text-[var(--text-muted)]'
            }`}
            title={lang === 'zh' ? '在星盘外圈标出当前合相大恒星' : 'Toggle Conjoined Fixed Stars on Wheel'}
          >
            ★{snapshot.fixedStarConjunctions.length > 0 ? snapshot.fixedStarConjunctions.length : ''}
          </button>
          <button
            onClick={() => setShowMiniGrid((v) => !v)}
            className={`px-1.5 py-0.5 rounded text-[10px] font-mono-num border cursor-pointer ${
              showMiniGrid
                ? 'border-[var(--accent-primary)]/50 text-[var(--accent-primary)] bg-[var(--accent-primary)]/10'
                : 'obs-border text-[var(--text-muted)]'
            }`}
            title={lang === 'zh' ? '显隐左下角相位表' : 'Toggle Bottom-Left Aspect Table'}
          >
            GRID
          </button>
          <button
            onClick={onOpenPdfExport}
            className="flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono-num border border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/12 text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/22 cursor-pointer"
            title={lang === 'zh' ? '预览与导出 PDF 报表' : 'Preview & Export PDF Report'}
          >
            <FileText className="w-3 h-3" />
            <span>PDF</span>
          </button>
          <button
            onClick={handleExportSvg}
            className="p-1 rounded border obs-border hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
            title={t.exportSvg}
          >
            <Download className="w-3 h-3" />
          </button>
          <button
            onClick={toggleWheelCollapsed}
            className="lg:hidden p-1 rounded border obs-border hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
            title="Toggle Wheel"
          >
            {wheelCollapsed ? <Maximize2 className="w-3 h-3" /> : <Minimize2 className="w-3 h-3" />}
          </button>
        </div>
      </div>

      {/* Derived / Bi-Wheel Mode Status Banner */}
      {modeBadge && modeBadge.isDerived && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1 border-b obs-border bg-amber-500/10 text-[11px] font-mono-num">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-1.5 py-0.2 rounded bg-amber-500/20 border border-amber-500/45 text-amber-400 font-semibold truncate">
              {modeBadge.label}
            </span>
            {isBiWheel && (
              <span className="flex items-center gap-2 text-[10px] text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-amber-400 inline-block" />
                  {modeBadge.innerLabel ?? (lang === 'zh' ? '内盘' : 'Inner')}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-sky-400 inline-block" />
                  {modeBadge.outerLabel ?? (lang === 'zh' ? '外盘' : 'Outer')}
                </span>
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={modeBadge.onResetToNatal}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-amber-500/40 bg-[var(--bg-surface)] text-amber-400 hover:bg-amber-500/15 text-[10px] cursor-pointer shrink-0"
          >
            <RotateCcw className="w-2.5 h-2.5" />
            <span>{lang === 'zh' ? '返回本命盘' : 'Back to Natal'}</span>
          </button>
        </div>
      )}

      {/* Main SVG Wheel Canvas */}
      {!wheelCollapsed && (
        <div className="relative flex-1 flex items-center justify-center p-1.5 obs-grid-bg overflow-hidden min-h-[260px]">
          <svg
            id="astrotable-chart-svg"
            ref={svgRef}
            viewBox="0 0 560 560"
            className="w-full h-full max-w-[440px] max-h-[440px] select-none"
            onClick={() => setInspectedItem(null)}
          >
            {/* Outer Disc Background */}
            <circle
              cx={CX}
              cy={CY}
              r={R_OUTER}
              fill="var(--wheel-bg)"
              stroke="var(--border-strong)"
              strokeWidth="1.25"
            />

            {/* Precision 1° / 5° / 10° Graduation Ticks */}
            <g stroke="var(--wheel-tick)">
              {Array.from({ length: 360 }, (_, deg) => {
                const isMajor = deg % 30 === 0;
                const is10 = deg % 10 === 0;
                const is5 = deg % 5 === 0;
                const rIn = isMajor ? R_SIGN_IN : is10 ? R_OUTER - 9 : is5 ? R_OUTER - 6 : R_OUTER - 3.5;
                const p1 = polarToSvg(deg, originLon, R_OUTER);
                const p2 = polarToSvg(deg, originLon, rIn);
                return (
                  <line
                    key={deg}
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    strokeWidth={isMajor ? 1 : is10 ? 0.85 : 0.45}
                    opacity={isMajor ? 0.9 : is10 ? 0.75 : 0.45}
                  />
                );
              })}
            </g>

            {/* Sign Ring Inner Border */}
            <circle
              cx={CX}
              cy={CY}
              r={R_TICK_IN}
              fill="none"
              stroke="var(--border-hairline)"
              strokeWidth="0.6"
              opacity="0.7"
            />
            <circle
              cx={CX}
              cy={CY}
              r={R_SIGN_IN}
              fill="none"
              stroke="var(--border-strong)"
              strokeWidth="1"
            />

            {/* 12 Interactive Zodiac Sign Sectors + Glyphs */}
            {ZODIAC_SIGNS.map((sign) => {
              const startLon = sign.index * 30;
              const midLon = startLon + 15;
              const center = polarToSvg(midLon, originLon, (R_TICK_IN + R_SIGN_IN) / 2);
              const elColor = ELEMENT_COLOR_VAR[sign.element];
              const isSignSelected =
                inspectedItem?.kind === 'sign' && inspectedItem.signIndex === sign.index;
              const isSignActive = isSignSelected || hoveredSign === sign.index;
              return (
                <g
                  key={sign.key}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredSign(sign.index)}
                  onMouseLeave={() => setHoveredSign(null)}
                  onClick={(e) => {
                    e.stopPropagation();
                    setInspectedItem(
                      isSignSelected ? null : { kind: 'sign', signIndex: sign.index }
                    );
                  }}
                >
                  <path
                    d={annularSectorPath(startLon, 30, originLon, R_SIGN_IN, R_TICK_IN)}
                    fill={isSignActive ? elColor : 'transparent'}
                    fillOpacity={isSignSelected ? 0.2 : isSignActive ? 0.1 : 0}
                  />
                  <g transform={`translate(${center.x - 8}, ${center.y - 8})`} className="pointer-events-none">
                    <SignGlyph signIndex={sign.index} size={16} color={elColor} strokeWidth={isSignActive ? 2 : 1.65} />
                  </g>
                  <title>{`${lang === 'zh' ? sign.nameZh : sign.nameEn} (${lang === 'zh' ? '点击查看详情' : 'Click to inspect'})`}</title>
                </g>
              );
            })}

            {/* Interactive House Sectors, Cusps & Angles (Geocentric / Topocentric) */}
            {isGeoLike && showHouses && (
              <g>
                {snapshot.houses.cusps.map((cusp, idx) => {
                  const isAngle = idx === 0 || idx === 3 || idx === 6 || idx === 9;
                  const pOut = polarToSvg(cusp.lon, originLon, isAngle ? R_OUTER : R_HOUSE_OUT);
                  const pIn = polarToSvg(cusp.lon, originLon, rHouseIn);

                  const nextLon = snapshot.houses.cusps[(idx + 1) % 12].lon;
                  const span = norm360(nextLon - cusp.lon);
                  const midPos = polarToSvg(norm360(cusp.lon + span / 2), originLon, rHouseIn + 11);
                  const isHouseSelected =
                    inspectedItem?.kind === 'house' && inspectedItem.house === cusp.house;
                  const isHouseActive = isHouseSelected || hoveredHouse === cusp.house;

                  return (
                    <g
                      key={cusp.house}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredHouse(cusp.house)}
                      onMouseLeave={() => setHoveredHouse(null)}
                      onClick={(e) => {
                        e.stopPropagation();
                        setInspectedItem(
                          isHouseSelected ? null : { kind: 'house', house: cusp.house }
                        );
                      }}
                    >
                      <path
                        d={annularSectorPath(cusp.lon, span, originLon, rHouseIn, R_HOUSE_OUT)}
                        fill={isHouseActive ? 'var(--accent-primary)' : 'transparent'}
                        fillOpacity={isHouseSelected ? 0.14 : isHouseActive ? 0.07 : 0}
                      />
                      <line
                        x1={pOut.x}
                        y1={pOut.y}
                        x2={pIn.x}
                        y2={pIn.y}
                        stroke={
                          isHouseActive
                            ? 'var(--accent-primary)'
                            : isAngle
                              ? 'var(--text-secondary)'
                              : 'var(--wheel-ring)'
                        }
                        strokeWidth={isHouseSelected ? 1.6 : isAngle ? 1.35 : 0.75}
                        strokeDasharray={isAngle || isHouseSelected ? undefined : '2,2'}
                      />
                      <text
                        x={midPos.x}
                        y={midPos.y + 3}
                        textAnchor="middle"
                        fontSize={isHouseActive ? '9.5' : '8.5'}
                        fontWeight={isHouseActive ? '700' : '400'}
                        fontFamily="JetBrains Mono, monospace"
                        fill={isHouseActive ? 'var(--accent-primary)' : 'var(--text-muted)'}
                      >
                        {ROMAN[idx]}
                      </text>
                      <title>{`${lang === 'zh' ? `第 ${cusp.house} 宫` : `House ${cusp.house}`} · ${formatDms(cusp.signDeg, false, false)} ${ZODIAC_SIGNS[cusp.signIndex].abbr} (${lang === 'zh' ? '点击查看宫主星飞宫' : 'Click for house ruler & flight'})`}</title>
                    </g>
                  );
                })}

                {/* Explicit ASC / DSC / MC / IC Angle Callouts */}
                {[
                  { id: 'ASC' as const, lon: snapshot.houses.asc, label: 'ASC' },
                  { id: 'DSC' as const, lon: snapshot.houses.dsc, label: 'DSC' },
                  { id: 'MC' as const, lon: snapshot.houses.mc, label: 'MC' },
                  { id: 'IC' as const, lon: snapshot.houses.ic, label: 'IC' },
                ].map((ang) => {
                  const pos = polarToSvg(ang.lon, originLon, R_OUTER + 13);
                  const isHighlighted = activeFocusBody === ang.id;
                  return (
                    <g
                      key={ang.id}
                      onMouseEnter={() => setHoveredBody(ang.id)}
                      onMouseLeave={() => setHoveredBody(null)}
                      onClick={(e) => {
                        e.stopPropagation();
                        setInspectedItem({ kind: 'body', id: ang.id });
                      }}
                      className="cursor-pointer"
                    >
                      <text
                        x={pos.x}
                        y={pos.y + 3}
                        textAnchor="middle"
                        fontSize="9"
                        fontWeight="700"
                        fontFamily="JetBrains Mono, monospace"
                        fill={isHighlighted ? 'var(--accent-primary)' : 'var(--text-secondary)'}
                      >
                        {ang.label}
                      </text>
                    </g>
                  );
                })}
              </g>
            )}

            {/* Bi-Wheel Divider Ring separating Outer Chart and Inner Natal Chart */}
            {isBiWheel && (
              <circle
                cx={CX}
                cy={CY}
                r={rDivider}
                fill="none"
                stroke="var(--border-strong)"
                strokeWidth="0.7"
                strokeDasharray="3,2"
                opacity="0.7"
              />
            )}

            {/* Inner House Ring & Aspect Ring */}
            <circle
              cx={CX}
              cy={CY}
              r={rHouseIn}
              fill="none"
              stroke="var(--border-strong)"
              strokeWidth="0.9"
            />
            <circle
              cx={CX}
              cy={CY}
              r={rAspect}
              fill="var(--bg-canvas)"
              stroke="var(--border-hairline)"
              strokeWidth="0.6"
            />

            {/* Subtle Crosshair in Center (Observatory Reticle) */}
            <line x1={CX - 8} y1={CY} x2={CX + 8} y2={CY} stroke="var(--border-strong)" strokeWidth="0.7" />
            <line x1={CX} y1={CY - 8} x2={CX} y2={CY + 8} stroke="var(--border-strong)" strokeWidth="0.7" />
            <circle cx={CX} cy={CY} r="3" fill="none" stroke="var(--border-strong)" strokeWidth="0.7" />

            {/* Aspect Chords inside Inner Circle (Single-Wheel Internal Aspects OR Bi-Wheel Cross-Aspects) */}
            {showAspects && (
              <g>
                {isBiWheel && crossAspects
                  ? crossAspects.map((asp) => {
                      const lonA = bodyLonMap.get(asp.innerBody);
                      const lonB = outerLonMap.get(asp.outerBody);
                      if (lonA === undefined || lonB === undefined) return null;
                      if (!visibleIdSet.has(asp.innerBody) || !outerVisibleIdSet.has(asp.outerBody)) {
                        return null;
                      }
                      const pA = polarToSvg(lonA, originLon, rAspect - 1);
                      const pB = polarToSvg(lonB, originLon, rAspect - 1);
                      const isDirectHover = hoveredAspectId === asp.id;
                      const isBodyRelated =
                        activeFocusBody !== null &&
                        (asp.innerBody === activeFocusBody || asp.outerBody === activeFocusBody);
                      const dimmed =
                        (activeFocusBody !== null && !isBodyRelated) ||
                        (hoveredAspectId !== null && !isDirectHover);
                      const baseOpacity = 0.25 + asp.strength * 0.55;
                      const strokeColor = getAspectStroke(asp.nature);

                      return (
                        <line
                          key={asp.id}
                          x1={pA.x}
                          y1={pA.y}
                          x2={pB.x}
                          y2={pB.y}
                          stroke={strokeColor}
                          strokeWidth={isDirectHover || isBodyRelated ? 1.9 : asp.major ? 1.05 : 0.75}
                          strokeDasharray={asp.major ? undefined : '3,3'}
                          opacity={dimmed ? 0.07 : isDirectHover || isBodyRelated ? 0.98 : baseOpacity}
                          className="cursor-pointer transition-opacity duration-150"
                          onMouseEnter={() => setHoveredAspectId(asp.id)}
                          onMouseLeave={() => setHoveredAspectId(null)}
                        >
                          <title>
                            {`${modeBadge?.innerLabel ?? 'A'} ${BODY_LABELS[asp.innerBody][lang]} ${ASPECT_LABELS[asp.type][lang]} ${modeBadge?.outerLabel ?? 'B'} ${BODY_LABELS[asp.outerBody][lang]} (Δ${asp.orb.toFixed(2)}°)`}
                          </title>
                        </line>
                      );
                    })
                  : snapshot.aspects.map((asp) => {
                      const lonA = bodyLonMap.get(asp.bodyA);
                      const lonB = bodyLonMap.get(asp.bodyB);
                      if (lonA === undefined || lonB === undefined) return null;

                      // Only render aspect lines between currently visible wheel elements
                      if (!visibleIdSet.has(asp.bodyA) || !visibleIdSet.has(asp.bodyB)) {
                        return null;
                      }

                      const pA = polarToSvg(lonA, originLon, rAspect - 1);
                      const pB = polarToSvg(lonB, originLon, rAspect - 1);

                      const isDirectHover = hoveredAspectId === asp.id;
                      const isBodyRelated =
                        activeFocusBody !== null &&
                        (asp.bodyA === activeFocusBody || asp.bodyB === activeFocusBody);
                      const dimmed =
                        (activeFocusBody !== null && !isBodyRelated) ||
                        (hoveredAspectId !== null && !isDirectHover);

                      const baseOpacity = 0.25 + asp.strength * 0.55;
                      const strokeColor = getAspectStroke(asp.nature);

                      return (
                        <line
                          key={asp.id}
                          x1={pA.x}
                          y1={pA.y}
                          x2={pB.x}
                          y2={pB.y}
                          stroke={strokeColor}
                          strokeWidth={isDirectHover || isBodyRelated ? 1.9 : asp.major ? 1.05 : 0.75}
                          strokeDasharray={asp.major ? undefined : '3,3'}
                          opacity={dimmed ? 0.08 : isDirectHover || isBodyRelated ? 0.98 : baseOpacity}
                          className="cursor-pointer transition-opacity duration-150"
                          onMouseEnter={() => setHoveredAspectId(asp.id)}
                          onMouseLeave={() => setHoveredAspectId(null)}
                          onClick={(e) => {
                            e.stopPropagation();
                            setInspectedItem({ kind: 'aspect', aspectId: asp.id });
                          }}
                        >
                          <title>
                            {`${BODY_LABELS[asp.bodyA][lang]} ${asp.type} ${BODY_LABELS[asp.bodyB][lang]} (orb ${asp.orb.toFixed(2)}°)`}
                          </title>
                        </line>
                      );
                    })}
              </g>
            )}

            {/* Outer Rim Conjoined Major Fixed Star Markers (★) */}
            {(snapshot.settings.showFixedStarsOnWheel ?? true) &&
              snapshot.fixedStarConjunctions.length > 0 && (
                <g>
                  {Array.from(
                    new Map(snapshot.fixedStarConjunctions.map((c) => [c.star.id, c])).values()
                  ).map((conj) => {
                    const pRim = polarToSvg(conj.star.lon, originLon, R_OUTER);
                    const pStar = polarToSvg(conj.star.lon, originLon, R_OUTER + 7.5);
                    return (
                      <g
                        key={conj.star.id}
                        className="cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          setInspectedItem({ kind: 'body', id: conj.bodyId });
                        }}
                      >
                        <line
                          x1={pRim.x}
                          y1={pRim.y}
                          x2={pStar.x}
                          y2={pStar.y}
                          stroke="var(--accent-amber)"
                          strokeWidth="0.9"
                        />
                        <polygon
                          points={`${pStar.x},${pStar.y - 3.6} ${pStar.x + 1.1},${pStar.y - 1.1} ${pStar.x + 3.6},${pStar.y} ${pStar.x + 1.1},${pStar.y + 1.1} ${pStar.x},${pStar.y + 3.6} ${pStar.x - 1.1},${pStar.y + 1.1} ${pStar.x - 3.6},${pStar.y} ${pStar.x - 1.1},${pStar.y - 1.1}`}
                          fill="var(--accent-amber)"
                        />
                        <title>
                          {`★ ${lang === 'zh' ? conj.star.nameZh : conj.star.nameEn} (${conj.star.bayer}) · ${formatDms(conj.star.signDeg, false, false)} ${ZODIAC_SIGNS[conj.star.signIndex].abbr} · ☌ ${BODY_LABELS[conj.bodyId][lang]} (Δ ${formatDms(conj.orbLon, false, false)})`}
                        </title>
                      </g>
                    );
                  })}
                </g>
              )}

            {/* Planets, Asteroids, Virtual Points & Lots with Exact Tick Pointers (Inner Chart) */}
            <g>
              {displayBodies.map((body) => {
                const exactLon = body.lon;
                const displayLon = labelAngles.get(body.id) ?? exactLon;

                const tickOuter = polarToSvg(exactLon, originLon, isBiWheel ? rDivider : R_SIGN_IN);
                const tickInner = polarToSvg(exactLon, originLon, isBiWheel ? rDivider - 6 : R_SIGN_IN - 8);
                const leaderEnd = polarToSvg(displayLon, originLon, rPlanetInner + (isBiWheel ? 11 : 14));
                const glyphPos = polarToSvg(displayLon, originLon, rPlanetInner);
                const degPos = polarToSvg(displayLon, originLon, rPlanetInner - (isBiWheel ? 15 : 18));
                const aspectDot = polarToSvg(exactLon, originLon, rAspect);

                const isFocused = activeFocusBody === body.id;
                const isRulerOfInspectedHouse = highlightedHouseRulers.has(body.id);
                const isRelatedToHoveredAspect =
                  hoveredAspectId !== null &&
                  snapshot.aspects.some(
                    (a) => a.id === hoveredAspectId && (a.bodyA === body.id || a.bodyB === body.id)
                  );
                const active = isFocused || isRelatedToHoveredAspect || isRulerOfInspectedHouse;
                const signMeta = ZODIAC_SIGNS[body.signIndex];
                const color = isRulerOfInspectedHouse
                  ? 'var(--accent-amber)'
                  : active
                    ? 'var(--accent-primary)'
                    : body.id === 'Sun' || body.id === 'PartOfFortune'
                      ? 'var(--accent-amber)'
                      : 'var(--text-primary)';

                return (
                  <g
                    key={body.id}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredBody(body.id)}
                    onMouseLeave={() => setHoveredBody(null)}
                    onClick={(e) => {
                      e.stopPropagation();
                      const alreadySelected =
                        inspectedItem?.kind === 'body' && inspectedItem.id === body.id;
                      setInspectedItem(alreadySelected ? null : { kind: 'body', id: body.id });
                    }}
                  >
                    {/* Exact degree marker on inner zodiac rim */}
                    <line
                      x1={tickOuter.x}
                      y1={tickOuter.y}
                      x2={tickInner.x}
                      y2={tickInner.y}
                      stroke={active ? 'var(--accent-primary)' : ELEMENT_COLOR_VAR[signMeta.element]}
                      strokeWidth={active ? 2 : 1.3}
                    />
                    {/* Subtle connector from exact tick to relaxed glyph position */}
                    <line
                      x1={tickInner.x}
                      y1={tickInner.y}
                      x2={leaderEnd.x}
                      y2={leaderEnd.y}
                      stroke={active ? 'var(--accent-primary)' : 'var(--border-strong)'}
                      strokeWidth={active ? 1 : 0.6}
                      opacity={active ? 0.9 : 0.55}
                    />
                    {/* Aspect ring anchor dot */}
                    <circle
                      cx={aspectDot.x}
                      cy={aspectDot.y}
                      r={active ? 3 : 1.8}
                      fill={active ? 'var(--accent-primary)' : 'var(--text-muted)'}
                    />

                    {/* Highlight halo */}
                    {active && (
                      <circle
                        cx={glyphPos.x}
                        cy={glyphPos.y}
                        r="13"
                        fill="var(--accent-primary)"
                        opacity="0.16"
                        stroke="var(--accent-primary)"
                        strokeWidth="1"
                      />
                    )}

                    {/* Planet SVG Glyph */}
                    <g transform={`translate(${glyphPos.x - 8.5}, ${glyphPos.y - 8.5})`}>
                      <BodyGlyph id={body.id} size={17} color={color} strokeWidth={active ? 2 : 1.65} />
                    </g>

                    {/* Degree readout & Rx marker */}
                    <text
                      x={degPos.x}
                      y={degPos.y + 3}
                      textAnchor="middle"
                      fontSize="8.2"
                      fontFamily="JetBrains Mono, monospace"
                      fill={active ? 'var(--accent-primary)' : 'var(--text-secondary)'}
                    >
                      {Math.floor(body.signDeg)}°
                      {body.retrograde ? 'R' : ''}
                    </text>

                    <title>
                      {`${BODY_LABELS[body.id][lang]} · ${formatDms(body.signDeg)} ${lang === 'zh' ? signMeta.nameZh : signMeta.nameEn} · H${body.house}${body.retrograde ? ' (Rx)' : ''}`}
                    </title>
                  </g>
                );
              })}
            </g>

            {/* Outer Ring Planets for Dual Bi-Wheel Modes (Progressed / Solar Arc / Transit / Synastry B) */}
            {isBiWheel && (
              <g>
                {outerDisplayBodies.map((body) => {
                  const exactLon = body.lon;
                  const displayLon = outerLabelAngles.get(body.id) ?? exactLon;
                  const tickOuter = polarToSvg(exactLon, originLon, R_SIGN_IN);
                  const tickInner = polarToSvg(exactLon, originLon, R_SIGN_IN - 6);
                  const glyphPos = polarToSvg(displayLon, originLon, rPlanetOuter);
                  const degPos = polarToSvg(displayLon, originLon, rPlanetOuter - 14);
                  const aspectDot = polarToSvg(exactLon, originLon, rAspect);
                  const signMeta = ZODIAC_SIGNS[body.signIndex];
                  const active = activeFocusBody === body.id;

                  return (
                    <g
                      key={`outer-${body.id}`}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredBody(body.id)}
                      onMouseLeave={() => setHoveredBody(null)}
                    >
                      <line
                        x1={tickOuter.x}
                        y1={tickOuter.y}
                        x2={tickInner.x}
                        y2={tickInner.y}
                        stroke="#38bdf8"
                        strokeWidth={active ? 2 : 1.2}
                      />
                      <circle
                        cx={aspectDot.x}
                        cy={aspectDot.y}
                        r={active ? 2.6 : 1.5}
                        fill="#38bdf8"
                        opacity="0.85"
                      />
                      <g transform={`translate(${glyphPos.x - 7.5}, ${glyphPos.y - 7.5})`}>
                        <BodyGlyph
                          id={body.id}
                          size={15}
                          color={active ? '#f59e0b' : '#38bdf8'}
                          strokeWidth={active ? 2 : 1.6}
                        />
                      </g>
                      <text
                        x={degPos.x}
                        y={degPos.y + 2.5}
                        textAnchor="middle"
                        fontSize="7.4"
                        fontFamily="JetBrains Mono, monospace"
                        fill="#7dd3fc"
                      >
                        {Math.floor(body.signDeg)}°{body.retrograde ? 'R' : ''}
                      </text>
                      <title>
                        {`${modeBadge?.outerLabel ?? (lang === 'zh' ? '外盘' : 'Outer')} · ${BODY_LABELS[body.id][lang]} · ${formatDms(body.signDeg)} ${lang === 'zh' ? signMeta.nameZh : signMeta.nameEn}${body.retrograde ? ' (Rx)' : ''}`}
                      </title>
                    </g>
                  );
                })}
              </g>
            )}
          </svg>

          {/* Interactive Click Inspector Card Overlay */}
          {inspectedItem && (
            <ChartInspectorCard
              snapshot={snapshot}
              item={inspectedItem}
              onClose={() => setInspectedItem(null)}
            />
          )}
        </div>
      )}

      {/* Bottom Split: Left = Compact Triangular Aspect Table (星盘左下角相位表), Right = Telemetry */}
      <div className="border-t obs-border px-2.5 py-2 bg-[var(--bg-elevated)]/45 shrink-0">
        {snapshot.houses.fallbackUsed && (
          <div className="mb-1.5 text-[10px] font-mono-num text-[var(--accent-amber)] bg-[var(--accent-amber)]/10 border border-[var(--accent-amber)]/30 rounded px-2 py-0.5">
            ⚠ {t.polarFallbackWarn}
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-start justify-between gap-2.5">
          {/* Bottom-Left Compact Triangular Aspectarian Table */}
          {showMiniGrid && (
            <div className="shrink-0">
              <div className="flex items-center justify-between mb-1">
                <span className="font-mono-num text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  {lang === 'zh' ? '相位表' : 'Aspects'} ({snapshot.aspects.length})
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('aspects')}
                  className="font-mono-num text-[9.5px] text-[var(--accent-primary)] hover:underline cursor-pointer"
                >
                  {lang === 'zh' ? '调容许度 ↗' : 'Orbs ↗'}
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="border-collapse font-mono-num">
                  <tbody>
                    {miniGridBodies.map((rowBody, rIdx) => (
                      <tr key={rowBody}>
                        {miniGridBodies.map((colBody, cIdx) => {
                          if (cIdx > rIdx) {
                            return <td key={colBody} className="w-[21px] h-[17px]" />;
                          }
                          if (cIdx === rIdx) {
                            const isHov = activeFocusBody === rowBody;
                            return (
                              <td
                                key={colBody}
                                onMouseEnter={() => setHoveredBody(rowBody)}
                                onMouseLeave={() => setHoveredBody(null)}
                                onClick={() => setSelectedBody(selectedBody === rowBody ? null : rowBody)}
                                className={`w-[21px] h-[17px] border obs-border text-center align-middle cursor-pointer ${
                                  isHov
                                    ? 'bg-[var(--accent-primary)]/20 text-[var(--accent-primary)]'
                                    : 'obs-elevated text-[var(--text-primary)]'
                                }`}
                                title={BODY_LABELS[rowBody][lang]}
                              >
                                <div className="flex items-center justify-center">
                                  <BodyGlyph id={rowBody} size={11} strokeWidth={1.7} />
                                </div>
                              </td>
                            );
                          }
                          const asp = miniAspectLookup.get(`${rowBody}|${colBody}`);
                          const isCellHov = asp && hoveredAspectId === asp.id;
                          const isLineHov = activeFocusBody === rowBody || activeFocusBody === colBody;
                          return (
                            <td
                              key={colBody}
                              onMouseEnter={() => asp && setHoveredAspectId(asp.id)}
                              onMouseLeave={() => setHoveredAspectId(null)}
                              onClick={() => asp && setInspectedItem({ kind: 'aspect', aspectId: asp.id })}
                              className={`w-[21px] h-[17px] border obs-border text-center align-middle transition-colors ${
                                asp ? 'cursor-pointer' : ''
                              } ${
                                isCellHov
                                  ? 'bg-[var(--accent-primary)]/25'
                                  : isLineHov
                                    ? 'bg-[var(--bg-hover)]/75'
                                    : 'obs-panel'
                              }`}
                              title={
                                asp
                                  ? `${BODY_LABELS[asp.bodyA][lang]} ${ASPECT_LABELS[asp.type][lang]} ${BODY_LABELS[asp.bodyB][lang]} · ${formatDms(asp.orb, false, false)}`
                                  : undefined
                              }
                            >
                              {asp ? (
                                <div className="flex items-center justify-center">
                                  <AspectGlyph
                                    type={asp.type}
                                    size={10}
                                    color={getAspectStroke(asp.nature)}
                                    strokeWidth={1.9}
                                  />
                                </div>
                              ) : null}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Bottom-Right Telemetry & Active Aspect Readout */}
          <div className="flex-1 w-full min-w-[155px] font-mono-num text-[10.5px] space-y-1">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
              {lang === 'zh' ? '核心指标' : 'Telemetry'}
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--text-muted)]">ASC</span>
              <span>
                {formatDms(snapshot.houses.asc % 30, false, false)}{' '}
                <span style={{ color: ELEMENT_COLOR_VAR[ZODIAC_SIGNS[Math.floor(snapshot.houses.asc / 30)].element] }}>
                  {ZODIAC_SIGNS[Math.floor(snapshot.houses.asc / 30)].abbr}
                </span>
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--text-muted)]">MC</span>
              <span>
                {formatDms(snapshot.houses.mc % 30, false, false)}{' '}
                <span style={{ color: ELEMENT_COLOR_VAR[ZODIAC_SIGNS[Math.floor(snapshot.houses.mc / 30)].element] }}>
                  {ZODIAC_SIGNS[Math.floor(snapshot.houses.mc / 30)].abbr}
                </span>
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--text-muted)]">JD</span>
              <span>{ts.jd.toFixed(4)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--text-muted)]">LST</span>
              <span>{formatHms(ts.lstHours)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--text-muted)]">TST</span>
              <span>{formatClockHours(ts.tstHours)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--text-muted)]">
                {snapshot.settings.zodiacSystem === 'sidereal' ? 'AYAN' : 'OBL ε'}
              </span>
              <span>
                {snapshot.settings.zodiacSystem === 'sidereal'
                  ? formatDms(snapshot.ayanamsaDeg, false, false)
                  : formatDms(ts.trueObliquityDeg, false, false)}
              </span>
            </div>

            {/* Live Hovered Aspect Detail Box */}
            <div className="pt-1.5 mt-1.5 border-t obs-border">
              {hoveredAspectObj ? (
                <div className="p-1.5 rounded obs-panel border border-[var(--accent-primary)]/45 space-y-0.5 text-[10px]">
                  <div className="flex items-center gap-1 font-semibold text-[var(--text-primary)]">
                    <BodyGlyph id={hoveredAspectObj.bodyA} size={11} />
                    <span>{BODY_LABELS[hoveredAspectObj.bodyA].abbr}</span>
                    <AspectGlyph
                      type={hoveredAspectObj.type}
                      size={11}
                      color={getAspectStroke(hoveredAspectObj.nature)}
                    />
                    <BodyGlyph id={hoveredAspectObj.bodyB} size={11} />
                    <span>{BODY_LABELS[hoveredAspectObj.bodyB].abbr}</span>
                  </div>
                  <div className="flex justify-between text-[var(--text-secondary)]">
                    <span>Δ {formatDms(hoveredAspectObj.orb, false, false)}</span>
                    <span>
                      {hoveredAspectObj.applying === true
                        ? t.applying
                        : hoveredAspectObj.applying === false
                          ? t.separating
                          : '—'}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="text-[9.5px] text-[var(--text-muted)] leading-snug">
                  {lang === 'zh'
                    ? '点击星盘行星/宫位/星座查看详情，悬停相位格查容许度'
                    : 'Click wheel planets, houses or signs to inspect'}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Ephemeris Source Attribution Footer (Toggleable via Settings) */}
        {snapshot.settings.showEphemerisSource && (
          <div className="mt-2 pt-1.5 border-t obs-border">
            <button
              type="button"
              onClick={() => setSourceInfoOpen((v) => !v)}
              className="w-full flex items-center justify-between gap-2 text-left text-[10px] font-mono-num text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              title={lang === 'zh' ? '点击展开星历表算法来源与精度对比详情' : 'Click for ephemeris source & accuracy details'}
            >
              <span className="flex items-center gap-1 truncate">
                <Info className="w-3 h-3 text-[var(--accent-primary)] shrink-0" />
                <span className="truncate">
                  {lang === 'zh'
                    ? snapshot.ephemerisSource.shortBadgeZh
                    : snapshot.ephemerisSource.shortBadgeEn}
                </span>
              </span>
              <span className="shrink-0 text-[var(--accent-primary)]">
                {sourceInfoOpen ? '▾' : 'ⓘ'}
              </span>
            </button>

            {sourceInfoOpen && (
              <div className="mt-1.5 p-2 rounded obs-panel border obs-border-strong text-[10.5px] space-y-1 text-[var(--text-secondary)]">
                <div className="font-mono-num font-semibold text-[var(--text-primary)]">
                  {snapshot.ephemerisSource.engineName}
                </div>
                <div>
                  <strong className="text-[var(--text-primary)]">
                    {lang === 'zh' ? '行星历表：' : 'Planetary: '}
                  </strong>
                  {lang === 'zh'
                    ? snapshot.ephemerisSource.planetaryTheoryZh
                    : snapshot.ephemerisSource.planetaryTheoryEn}
                </div>
                <div>
                  <strong className="text-[var(--text-primary)]">
                    {lang === 'zh' ? '月球与交点：' : 'Lunar & Nodes: '}
                  </strong>
                  {lang === 'zh'
                    ? snapshot.ephemerisSource.lunarTheoryZh
                    : snapshot.ephemerisSource.lunarTheoryEn}
                </div>
                <div>
                  <strong className="text-[var(--text-primary)]">
                    {lang === 'zh' ? '历法与时间：' : 'Time & Calendars: '}
                  </strong>
                  {snapshot.ephemerisSource.deltaTSource} ·{' '}
                  {lang === 'zh'
                    ? snapshot.ephemerisSource.calendarStandardZh
                    : snapshot.ephemerisSource.calendarStandardEn}
                </div>
                <div className="pt-1 border-t obs-border text-[var(--accent-primary)]">
                  {lang === 'zh'
                    ? snapshot.ephemerisSource.referenceComparisonZh
                    : snapshot.ephemerisSource.referenceComparisonEn}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
