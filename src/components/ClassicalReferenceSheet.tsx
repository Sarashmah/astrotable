import React, { useMemo, useState } from 'react';
import { BookOpen, Compass, Flame, Shield, Sparkles, Sun } from 'lucide-react';
import { ChartSnapshot, ElementType, TraditionalPlanet } from '../engine/types';
import {
  DOROTHEAN_TRIPLICITY,
  getSignFaces,
  getSignTerms,
  TRADITIONAL_PLANETS,
} from '../engine/dignities';
import { CHALDEAN_ORDER } from '../engine/calendars';
import { ZODIAC_SIGNS } from '../engine/zodiac';
import { BODY_LABELS, PLANETARY_DAY_LABELS } from '../i18n/translations';
import { useAstroStore } from '../store/useAstroStore';
import { BodyGlyph, ELEMENT_COLOR_VAR, SignGlyph } from './Glyphs';

interface ClassicalReferenceSheetProps {
  snapshot: ChartSnapshot;
}

type RefSection = 'dignities_matrix' | 'triplicity_terms_faces' | 'sect_solar' | 'receptions_lots';

const ELEMENT_META: Record<
  ElementType,
  { zh: string; en: string; signsZh: string; signsEn: string }
> = {
  fire: { zh: '火象', en: 'Fire', signsZh: '白羊 · 狮子 · 射手', signsEn: 'Ari · Leo · Sag' },
  earth: { zh: '土象', en: 'Earth', signsZh: '金牛 · 处女 · 摩羯', signsEn: 'Tau · Vir · Cap' },
  air: { zh: '风象', en: 'Air', signsZh: '双子 · 天秤 · 水瓶', signsEn: 'Gem · Lib · Aqu' },
  water: { zh: '水象', en: 'Water', signsZh: '巨蟹 · 天蝎 · 双鱼', signsEn: 'Can · Sco · Pis' },
};

const WEEKDAY_ORDER: Array<{ dayZh: string; dayEn: string; ruler: TraditionalPlanet }> = [
  { dayZh: '周日 (日曜)', dayEn: 'Sunday', ruler: 'Sun' },
  { dayZh: '周一 (月曜)', dayEn: 'Monday', ruler: 'Moon' },
  { dayZh: '周二 (火曜)', dayEn: 'Tuesday', ruler: 'Mars' },
  { dayZh: '周三 (水曜)', dayEn: 'Wednesday', ruler: 'Mercury' },
  { dayZh: '周四 (木曜)', dayEn: 'Thursday', ruler: 'Jupiter' },
  { dayZh: '周五 (金曜)', dayEn: 'Friday', ruler: 'Venus' },
  { dayZh: '周六 (土曜)', dayEn: 'Saturday', ruler: 'Saturn' },
];

export const ClassicalReferenceSheet: React.FC<ClassicalReferenceSheetProps> = ({ snapshot }) => {
  const { lang, selectedBody } = useAstroStore();
  const [section, setSection] = useState<RefSection>('dignities_matrix');

  // Allow highlighting any of the 7 traditional planets across the entire reference table
  const initialHighlight: TraditionalPlanet | 'all' =
    selectedBody && (TRADITIONAL_PLANETS as readonly string[]).includes(selectedBody)
      ? (selectedBody as TraditionalPlanet)
      : 'all';
  const [focusPlanet, setFocusPlanet] = useState<TraditionalPlanet | 'all'>(initialHighlight);

  // Map signs occupied by traditional planets in the live chart
  const occupiedBySign = useMemo(() => {
    const map = new Map<number, TraditionalPlanet[]>();
    for (const p of snapshot.dignities.planets) {
      const list = map.get(p.signIndex) ?? [];
      list.push(p.planet);
      map.set(p.signIndex, list);
    }
    return map;
  }, [snapshot.dignities.planets]);

  const isHi = (p: TraditionalPlanet | null | undefined) =>
    focusPlanet !== 'all' && p === focusPlanet;

  const sections: Array<{ id: RefSection; labelZh: string; labelEn: string; icon: React.ReactNode }> = [
    {
      id: 'dignities_matrix',
      labelZh: '先天尊贵总表',
      labelEn: 'Essential Dignities',
      icon: <Shield className="w-3.5 h-3.5" />,
    },
    {
      id: 'triplicity_terms_faces',
      labelZh: '三分 · 界 · 面详解',
      labelEn: 'Triplicity, Terms & Faces',
      icon: <Flame className="w-3.5 h-3.5" />,
    },
    {
      id: 'sect_solar',
      labelZh: '日光 · 区间 · 得时',
      labelEn: 'Solar, Sect & Hayz',
      icon: <Sun className="w-3.5 h-3.5" />,
    },
    {
      id: 'receptions_lots',
      labelZh: '接纳 · 互容 · 希腊点 · 迦勒底序',
      labelEn: 'Receptions, Lots & Chaldean',
      icon: <Compass className="w-3.5 h-3.5" />,
    },
  ];

  return (
    <div className="flex flex-col h-full overflow-auto">
      {/* Sub-navigation + Interactive Planet Highlight Filter */}
      <div className="px-3 py-2 border-b obs-border bg-[var(--bg-elevated)]/35 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {sections.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => setSection(sec.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer border ${
                  section === sec.id
                    ? 'bg-[var(--accent-primary)]/18 text-[var(--accent-primary)] border-[var(--accent-primary)]/45'
                    : 'obs-elevated/60 text-[var(--text-secondary)] obs-border hover:text-[var(--text-primary)]'
                }`}
              >
                {sec.icon}
                <span>{lang === 'zh' ? sec.labelZh : sec.labelEn}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 text-[10.5px] font-mono-num">
            <BookOpen className="w-3.5 h-3.5 text-[var(--text-muted)] mr-0.5" />
            <span className="text-[var(--text-muted)] mr-1">
              {lang === 'zh' ? '高亮行星:' : 'Highlight:'}
            </span>
            <button
              type="button"
              onClick={() => setFocusPlanet('all')}
              className={`px-1.5 py-0.5 rounded border cursor-pointer ${
                focusPlanet === 'all'
                  ? 'border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                  : 'obs-border text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {lang === 'zh' ? '全部' : 'All'}
            </button>
            {TRADITIONAL_PLANETS.map((pl) => (
              <button
                key={pl}
                type="button"
                onClick={() => setFocusPlanet(focusPlanet === pl ? 'all' : pl)}
                title={BODY_LABELS[pl][lang]}
                className={`inline-flex items-center justify-center w-6 h-5 rounded border cursor-pointer ${
                  focusPlanet === pl
                    ? 'border-amber-500/60 bg-amber-500/20 text-amber-400'
                    : 'obs-border text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <BodyGlyph id={pl} size={12} />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* SECTION 1: COMPLETE 12-SIGN ESSENTIAL DIGNITIES MATRIX */}
      {section === 'dignities_matrix' && (
        <div className="p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
            <span>
              {lang === 'zh'
                ? '标准古典先天尊贵表（多罗修斯三分 · 埃及界 · 迦勒底面），标注当前星盘落入星座的行星。'
                : 'Classical Essential Dignities Matrix (Dorothean Triplicity · Egyptian Terms · Chaldean Faces).'}
            </span>
            <span className="font-mono-num text-[10px] text-[var(--text-muted)]">
              {lang === 'zh'
                ? '庙+5 · 旺+4 · 三分+3 · 界+2 · 面+1 · 陷-5 · 落-4'
                : 'Dom +5 · Exalt +4 · Trip +3 · Term +2 · Face +1 · Det -5 · Fall -4'}
            </span>
          </div>

          <div className="overflow-x-auto border obs-border rounded-md">
            <table className="w-full border-collapse text-[11px] whitespace-nowrap">
              <thead className="obs-elevated border-b obs-border-strong text-[10.5px] text-[var(--text-secondary)]">
                <tr>
                  <th className="text-left px-2 py-1.5 font-medium">{lang === 'zh' ? '星座' : 'Sign'}</th>
                  <th className="text-center px-1.5 py-1.5 font-medium text-emerald-400">
                    {lang === 'zh' ? '庙 +5' : 'Dom +5'}
                  </th>
                  <th className="text-center px-1.5 py-1.5 font-medium text-sky-400">
                    {lang === 'zh' ? '旺 +4' : 'Exalt +4'}
                  </th>
                  <th className="text-center px-1.5 py-1.5 font-medium text-teal-400">
                    {lang === 'zh' ? '三分 +3 (昼/夜/协)' : 'Trip +3 (D/N/P)'}
                  </th>
                  <th className="text-left px-2 py-1.5 font-medium text-indigo-400">
                    {lang === 'zh' ? '埃及界 +2 (Egyptian Terms)' : 'Egyptian Terms +2'}
                  </th>
                  <th className="text-left px-2 py-1.5 font-medium">
                    {lang === 'zh' ? '迦勒底面 +1 (0-10 / 10-20 / 20-30°)' : 'Chaldean Faces +1'}
                  </th>
                  <th className="text-center px-1.5 py-1.5 font-medium text-red-400">
                    {lang === 'zh' ? '陷 -5' : 'Det -5'}
                  </th>
                  <th className="text-center px-1.5 py-1.5 font-medium text-orange-400">
                    {lang === 'zh' ? '落 -4' : 'Fall -4'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)] font-mono-num">
                {ZODIAC_SIGNS.map((sign) => {
                  const trip = DOROTHEAN_TRIPLICITY[sign.element];
                  const terms = getSignTerms(sign.index);
                  const faces = getSignFaces(sign.index);
                  const occ = occupiedBySign.get(sign.index) ?? [];

                  return (
                    <tr key={sign.key} className="hover:bg-[var(--bg-hover)]/45">
                      {/* Sign + live chart occupants */}
                      <td className="px-2 py-1.5">
                        <div className="flex items-center gap-1.5">
                          <SignGlyph
                            signIndex={sign.index}
                            size={13}
                            color={ELEMENT_COLOR_VAR[sign.element]}
                          />
                          <span
                            className="font-medium"
                            style={{ color: ELEMENT_COLOR_VAR[sign.element] }}
                          >
                            {lang === 'zh' ? sign.nameZh.slice(0, 2) : sign.abbr}
                          </span>
                          <span className="text-[9.5px] text-[var(--text-muted)]">
                            {sign.polarity === 'masculine'
                              ? lang === 'zh'
                                ? '阳'
                                : '+'
                              : lang === 'zh'
                                ? '阴'
                                : '-'}
                          </span>
                          {occ.length > 0 && (
                            <span
                              className="inline-flex items-center gap-0.5 px-1 rounded bg-[var(--accent-primary)]/12 border border-[var(--accent-primary)]/30 text-[var(--accent-primary)]"
                              title={
                                lang === 'zh'
                                  ? `当前盘落入：${occ.map((x) => BODY_LABELS[x].zh).join('、')}`
                                  : `In chart: ${occ.map((x) => BODY_LABELS[x].en).join(', ')}`
                              }
                            >
                              {occ.map((x) => (
                                <BodyGlyph key={x} id={x} size={10} />
                              ))}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Domicile */}
                      <td className="px-1.5 py-1.5 text-center">
                        <span
                          className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border ${
                            isHi(sign.traditionalRuler)
                              ? 'border-emerald-400 bg-emerald-500/25 text-emerald-300 font-semibold'
                              : 'border-transparent text-[var(--text-primary)]'
                          }`}
                          title={BODY_LABELS[sign.traditionalRuler][lang]}
                        >
                          <BodyGlyph id={sign.traditionalRuler} size={12} />
                        </span>
                      </td>

                      {/* Exaltation + exact degree */}
                      <td className="px-1.5 py-1.5 text-center">
                        {sign.exaltation ? (
                          <span
                            className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border ${
                              isHi(sign.exaltation)
                                ? 'border-sky-400 bg-sky-500/25 text-sky-300 font-semibold'
                                : 'border-transparent text-[var(--text-primary)]'
                            }`}
                            title={`${BODY_LABELS[sign.exaltation][lang]} ${sign.exaltationDeg}°`}
                          >
                            <BodyGlyph id={sign.exaltation} size={12} />
                            <span className="text-[9.5px] text-[var(--text-muted)]">
                              {sign.exaltationDeg}°
                            </span>
                          </span>
                        ) : (
                          <span className="text-[var(--text-muted)]">—</span>
                        )}
                      </td>

                      {/* Dorothean Triplicity (Day / Night / Participating) */}
                      <td className="px-1.5 py-1.5 text-center">
                        <div className="inline-flex items-center gap-0.5">
                          {trip.map((r, idx) => {
                            const roleActive =
                              (snapshot.dignities.isDayChart && idx === 0) ||
                              (!snapshot.dignities.isDayChart && idx === 1);
                            return (
                              <span
                                key={`${r}-${idx}`}
                                title={
                                  idx === 0
                                    ? `${lang === 'zh' ? '昼主' : 'Day'}: ${BODY_LABELS[r][lang]}`
                                    : idx === 1
                                      ? `${lang === 'zh' ? '夜主' : 'Night'}: ${BODY_LABELS[r][lang]}`
                                      : `${lang === 'zh' ? '协管' : 'Participating'}: ${BODY_LABELS[r][lang]}`
                                }
                                className={`inline-flex items-center px-1 py-0.5 rounded border text-[10px] ${
                                  isHi(r)
                                    ? 'border-teal-400 bg-teal-500/25 text-teal-300 font-semibold'
                                    : roleActive
                                      ? 'border-teal-500/40 bg-teal-500/10 text-[var(--text-primary)]'
                                      : 'obs-border text-[var(--text-muted)]'
                                }`}
                              >
                                <BodyGlyph id={r} size={11} />
                              </span>
                            );
                          })}
                        </div>
                      </td>

                      {/* 5 Egyptian Terms */}
                      <td className="px-2 py-1.5">
                        <div className="flex items-center gap-1">
                          {terms.map((tb) => (
                            <span
                              key={`${tb.ruler}-${tb.endDeg}`}
                              title={`${BODY_LABELS[tb.ruler][lang]}: ${tb.startDeg}°–${tb.endDeg}°`}
                              className={`inline-flex items-center gap-0.5 px-1 py-0.5 rounded border text-[10px] ${
                                isHi(tb.ruler)
                                  ? 'border-indigo-400 bg-indigo-500/25 text-indigo-300 font-semibold'
                                  : 'obs-elevated/60 obs-border text-[var(--text-secondary)]'
                              }`}
                            >
                              <BodyGlyph id={tb.ruler} size={10} />
                              <span>{tb.endDeg}°</span>
                            </span>
                          ))}
                        </div>
                      </td>

                      {/* 3 Chaldean Faces */}
                      <td className="px-2 py-1.5">
                        <div className="flex items-center gap-1">
                          {faces.map((fb) => (
                            <span
                              key={fb.decanIndex}
                              title={`${lang === 'zh' ? `第${fb.decanIndex}十度` : `Decan ${fb.decanIndex}`} (${fb.startDeg}°–${fb.endDeg}°): ${BODY_LABELS[fb.ruler][lang]}`}
                              className={`inline-flex items-center gap-0.5 px-1 py-0.5 rounded border text-[10px] ${
                                isHi(fb.ruler)
                                  ? 'border-amber-400 bg-amber-500/25 text-amber-300 font-semibold'
                                  : 'obs-elevated/60 obs-border text-[var(--text-secondary)]'
                              }`}
                            >
                              <BodyGlyph id={fb.ruler} size={10} />
                              <span className="text-[9.5px] text-[var(--text-muted)]">
                                {fb.endDeg}°
                              </span>
                            </span>
                          ))}
                        </div>
                      </td>

                      {/* Detriment */}
                      <td className="px-1.5 py-1.5 text-center">
                        <span
                          className={`inline-flex items-center px-1.5 py-0.5 rounded border ${
                            isHi(sign.detriment)
                              ? 'border-red-400 bg-red-500/25 text-red-300 font-semibold'
                              : 'border-transparent text-red-400/85'
                          }`}
                          title={BODY_LABELS[sign.detriment][lang]}
                        >
                          <BodyGlyph id={sign.detriment} size={12} />
                        </span>
                      </td>

                      {/* Fall */}
                      <td className="px-1.5 py-1.5 text-center">
                        {sign.fall ? (
                          <span
                            className={`inline-flex items-center px-1.5 py-0.5 rounded border ${
                              isHi(sign.fall)
                                ? 'border-orange-400 bg-orange-500/25 text-orange-300 font-semibold'
                                : 'border-transparent text-orange-400/85'
                            }`}
                            title={BODY_LABELS[sign.fall][lang]}
                          >
                            <BodyGlyph id={sign.fall} size={12} />
                          </span>
                        ) : (
                          <span className="text-[var(--text-muted)]">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SECTION 2: TRIPLICITY, TERMS & FACES DEEP DIVE */}
      {section === 'triplicity_terms_faces' && (
        <div className="p-3 space-y-3 text-xs">
          {/* Dorothean Triplicity Table */}
          <div className="border obs-border rounded-md p-3 obs-elevated/35 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-teal-400">
                {lang === 'zh'
                  ? '一、多罗修斯三分主星（Dorothean Triplicity · +3）'
                  : '1. Dorothean Triplicity Rulers (+3)'}
              </h3>
              <span className="text-[10.5px] font-mono-num text-[var(--text-muted)]">
                {snapshot.dignities.isDayChart
                  ? lang === 'zh'
                    ? '当前为昼盘：取「昼主」计 +3'
                    : 'Current: Day Chart (Day Ruler +3)'
                  : lang === 'zh'
                    ? '当前为夜盘：取「夜主」计 +3'
                    : 'Current: Night Chart (Night Ruler +3)'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {(['fire', 'earth', 'air', 'water'] as ElementType[]).map((el) => {
                const [dayR, nightR, partR] = DOROTHEAN_TRIPLICITY[el];
                const meta = ELEMENT_META[el];
                return (
                  <div
                    key={el}
                    className="obs-panel border obs-border rounded p-2.5 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div
                        className="font-semibold text-xs"
                        style={{ color: ELEMENT_COLOR_VAR[el] }}
                      >
                        {lang === 'zh' ? meta.zh : meta.en}
                      </div>
                      <div className="text-[10.5px] text-[var(--text-muted)] font-mono-num">
                        {lang === 'zh' ? meta.signsZh : meta.signsEn}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 font-mono-num text-[10.5px]">
                      {[
                        { tagZh: '昼主', tagEn: 'Day', r: dayR, active: snapshot.dignities.isDayChart },
                        { tagZh: '夜主', tagEn: 'Night', r: nightR, active: !snapshot.dignities.isDayChart },
                        { tagZh: '协管', tagEn: 'Part', r: partR, active: false },
                      ].map((item) => (
                        <div
                          key={item.tagEn}
                          className={`flex flex-col items-center px-2 py-1 rounded border ${
                            isHi(item.r)
                              ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                              : item.active
                                ? 'border-teal-500/50 bg-teal-500/12 text-teal-300'
                                : 'obs-elevated obs-border text-[var(--text-secondary)]'
                          }`}
                        >
                          <span className="text-[9px] opacity-80">
                            {lang === 'zh' ? item.tagZh : item.tagEn}
                          </span>
                          <span className="inline-flex items-center gap-0.5 font-medium">
                            <BodyGlyph id={item.r} size={11} />
                            <span>{BODY_LABELS[item.r][lang]}</span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
              {lang === 'zh'
                ? '说明：三分尊贵象征同盟、资源支持与环境助力。经典计分（Lilly / Al-Biruni）仅对当前昼/夜区间主星计 +3 分；第三位「协管（Participating）」主星在希腊占星中兼管昼夜并用于划分人生早、中、晚三阶段运势。'
                : 'Note: Triplicity signifies support, allies, and material foundation. Standard scoring grants +3 to the active sect ruler (Day or Night), while the Participating ruler cooperates across both sects and governs the third period of life in Hellenistic timing.'}
            </p>
          </div>

          {/* Egyptian Terms & Chaldean Faces Explanations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="border obs-border rounded-md p-3 obs-elevated/35 space-y-2">
              <h3 className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-indigo-400">
                {lang === 'zh'
                  ? '二、埃及界（Egyptian Terms / Bounds · +2）'
                  : '2. Egyptian Terms / Bounds (+2)'}
              </h3>
              <ul className="space-y-1.5 text-[11px] text-[var(--text-secondary)] leading-relaxed list-disc pl-4">
                <li>
                  {lang === 'zh'
                    ? '每个 30° 星座划分为 5 段不等长区间（界），仅由五颗实体行星（水、金、火、木、土）执掌，太阳与月亮不入界。'
                    : 'Each 30° sign is divided into 5 unequal bounds ruled exclusively by the 5 planets (Mercury, Venus, Mars, Jupiter, Saturn); luminaries hold no terms.'}
                </li>
                <li>
                  {lang === 'zh'
                    ? '经典排序规律：每宫末尾数度多由凶星（火星或土星）把守，称为「凶星界」；行星落入自身界内得 +2 分，并可免于「游走（Peregrine）」。'
                    : 'Classical structure: the final degrees of every sign are typically bounded by Mars or Saturn. A planet in its own term gains +2 and avoids being peregrine.'}
                </li>
                <li>
                  {lang === 'zh'
                    ? '在接纳判断中，若宿主同时掌握该度数的「三分 + 界」或「界 + 面」，即构成古典双小尊贵接纳。'
                    : 'In reception theory, holding any 2 minor dignities (e.g., Triplicity + Term or Term + Face) qualifies as a valid classical minor reception.'}
                </li>
              </ul>
            </div>

            <div className="border obs-border rounded-md p-3 obs-elevated/35 space-y-2">
              <h3 className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-amber-400">
                {lang === 'zh'
                  ? '三、迦勒底面 / 十度（Chaldean Faces / Decans · +1）'
                  : '3. Chaldean Faces / Decans (+1)'}
              </h3>
              <ul className="space-y-1.5 text-[11px] text-[var(--text-secondary)] leading-relaxed list-disc pl-4">
                <li>
                  {lang === 'zh'
                    ? '每个星座均分为 3 个 10° 区间（0°–10°、10°–20°、20°–30°），全黄道共 36 面。'
                    : 'Each sign divides evenly into three 10° decans (0°–10°, 10°–20°, 20°–30°), totaling 36 faces around the zodiac.'}
                </li>
                <li>
                  {lang === 'zh'
                    ? '排列法则：自白羊座 0°–10° 的火星起，严格按迦勒底序（♂→☉→♀→☿→☽→♄→♃）循环。因 36 = 5×7 + 1，双鱼座 20°–30° 与白羊座 0°–10° 皆由火星执掌。'
                    : 'Sequence: starts with Mars at Aries 0°–10° and repeats in Chaldean order (♂→☉→♀→☿→☽→♄→♃). Since 36 = 5×7 + 1, both Pisces 20°–30° and Aries 0°–10° belong to Mars.'}
                </li>
                <li>
                  {lang === 'zh'
                    ? '古典比喻：行星居于本面得 +1 分，犹「人乘车舆或着礼服」，虽弱于庙旺三分，但仍保体面与基本自主权。'
                    : 'Classical metaphor: a planet in its own face (+1) is "like a person in their own chariot," preserving dignity and preventing peregrine status.'}
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: SOLAR CONDITIONS, SECT, ORIENTALITY & HAYZ */}
      {section === 'sect_solar' && (
        <div className="p-3 space-y-3 text-xs">
          {/* Solar Conditions */}
          <div className="border obs-border rounded-md p-3 obs-elevated/35 space-y-2">
            <h3 className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-amber-400">
              {lang === 'zh' ? '一、日光状态（Solar Conditions）' : '1. Solar Conditions (Distance from Sun)'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2">
              {[
                {
                  nameZh: '日心 (Cazimi)',
                  nameEn: 'Cazimi',
                  range: '≤ 0°17′',
                  cls: 'border-amber-500/50 bg-amber-500/12 text-amber-400',
                  descZh: '落入太阳核心，非但不受损，反获极大尊荣与王权加持。',
                  descEn: 'In the heart of the Sun; extraordinarily strengthened and dignified.',
                },
                {
                  nameZh: '灼伤 (Combust)',
                  nameEn: 'Combust',
                  range: '0°17′ – 8°30′',
                  cls: 'border-red-500/45 bg-red-500/12 text-red-400',
                  descZh: '被烈日强光吞没，行动受制、隐匿无力（若太阳接纳或在本庙可缓解）。',
                  descEn: 'Severely weakened and obscured by solar glare (mitigated if in Sun’s chariot/own sign).',
                },
                {
                  nameZh: '日光之下 (Under Beams)',
                  nameEn: 'Under Beams',
                  range: '8°30′ – 17°00′',
                  cls: 'border-orange-500/40 bg-orange-500/10 text-orange-400',
                  descZh: '距日尚近，肉眼难见，属轻度受蔽状态。',
                  descEn: 'Within 17° of the Sun; mildly obscured and less visible.',
                },
                {
                  nameZh: '免受灼伤 (Free)',
                  nameEn: 'Free of Beams',
                  range: '> 17°00′',
                  cls: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-400',
                  descZh: '脱离太阳光束，星光清晰可见，正常发挥力量。',
                  descEn: 'Clear of solar beams; fully visible and able to act freely.',
                },
              ].map((sc) => (
                <div key={sc.nameEn} className="obs-panel border obs-border rounded p-2.5 space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className={`px-1.5 py-0.5 rounded border text-[10.5px] font-semibold ${sc.cls}`}>
                      {lang === 'zh' ? sc.nameZh : sc.nameEn}
                    </span>
                    <span className="font-mono-num text-[10.5px] text-[var(--text-muted)]">
                      {sc.range}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                    {lang === 'zh' ? sc.descZh : sc.descEn}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Sect, Orientality & Hayz */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="border obs-border rounded-md p-3 obs-elevated/35 space-y-2">
              <h3 className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                {lang === 'zh' ? '二、昼夜区间（Sect）与东出西入' : '2. Sect & Orientality'}
              </h3>
              <div className="space-y-1.5 text-[11px] text-[var(--text-secondary)] leading-relaxed">
                <div className="obs-panel border obs-border rounded p-2">
                  <div className="font-semibold text-amber-400 mb-0.5">
                    {lang === 'zh' ? '昼生派系（Diurnal Team）' : 'Diurnal Team'}
                  </div>
                  <div>
                    {lang === 'zh'
                      ? '☉ 太阳（主光）· ♃ 木星（昼吉）· ♄ 土星（昼凶）· 东出 ☿ 水星。太阳位于几何地平之上（第 7–12 宫）为昼生盘。'
                      : '☉ Sun (Sect Light) · ♃ Jupiter · ♄ Saturn · Oriental ☿ Mercury. Sun above geometric horizon (H7–H12) = Day Chart.'}
                  </div>
                </div>
                <div className="obs-panel border obs-border rounded p-2">
                  <div className="font-semibold text-violet-400 mb-0.5">
                    {lang === 'zh' ? '夜生派系（Nocturnal Team）' : 'Nocturnal Team'}
                  </div>
                  <div>
                    {lang === 'zh'
                      ? '☽ 月亮（主光）· ♀ 金星（夜吉）· ♂ 火星（夜凶）· 西入 ☿ 水星。太阳位于几何地平之下（第 1–6 宫）为夜生盘。'
                      : '☽ Moon (Sect Light) · ♀ Venus · ♂ Mars · Occidental ☿ Mercury. Sun below geometric horizon (H1–H6) = Night Chart.'}
                  </div>
                </div>
                <div>
                  {lang === 'zh'
                    ? '东出（Oriental）：行星黄经落后于太阳（早于太阳升起，晨星）；西入（Occidental）：行星黄经领先于太阳（晚于太阳落下，昏星）。外行星喜东出，内行星及月亮多喜西入。'
                    : 'Oriental: rises before the Sun (morning star). Occidental: sets after the Sun (evening star). Superior planets prefer orientality; Moon/Venus prefer occidentality.'}
                </div>
              </div>
            </div>

            <div className="border obs-border rounded-md p-3 obs-elevated/35 space-y-2">
              <h3 className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-sky-400">
                {lang === 'zh' ? '三、得时得位（Hayz）判定表' : '3. Hayz Conditions'}
              </h3>
              <table className="w-full border-collapse text-[11px]">
                <thead className="obs-panel border-b obs-border text-[10px] text-[var(--text-muted)]">
                  <tr>
                    <th className="text-left px-2 py-1">{lang === 'zh' ? '盘型' : 'Chart'}</th>
                    <th className="text-left px-2 py-1">{lang === 'zh' ? '行星派系' : 'Planet Sect'}</th>
                    <th className="text-left px-2 py-1">{lang === 'zh' ? '地平半球' : 'Hemisphere'}</th>
                    <th className="text-left px-2 py-1">{lang === 'zh' ? '星座阴阳' : 'Sign Gender'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)] text-[var(--text-secondary)]">
                  <tr>
                    <td className="px-2 py-1.5 font-medium text-amber-400">
                      {lang === 'zh' ? '昼生盘' : 'Day'}
                    </td>
                    <td className="px-2 py-1.5">{lang === 'zh' ? '昼星 (☉♃♄+东出☿)' : 'Diurnal'}</td>
                    <td className="px-2 py-1.5 font-medium text-[var(--text-primary)]">
                      {lang === 'zh' ? '地平之上 (H7–12)' : 'Above (H7–12)'}
                    </td>
                    <td className="px-2 py-1.5">{lang === 'zh' ? '阳性 (火/风)' : 'Masculine'}</td>
                  </tr>
                  <tr>
                    <td className="px-2 py-1.5 font-medium text-violet-400">
                      {lang === 'zh' ? '夜生盘' : 'Night'}
                    </td>
                    <td className="px-2 py-1.5">{lang === 'zh' ? '夜星 (☽♀♂+西入☿)' : 'Nocturnal'}</td>
                    <td className="px-2 py-1.5 font-medium text-[var(--text-primary)]">
                      {lang === 'zh' ? '地平之上 (H7–12)' : 'Above (H7–12)'}
                    </td>
                    <td className="px-2 py-1.5">{lang === 'zh' ? '阴性 (土/水)' : 'Feminine'}</td>
                  </tr>
                </tbody>
              </table>
              <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                {lang === 'zh'
                  ? '古典注记（Abu Ma‘shar / Bonatti）：白天太阳在地平上，故昼星喜居地平上；夜晚太阳在地平下，夜空（地平上）成为夜星的主场，故夜星在夜盘亦以居地平之上且落阴性星座为得时得位（Hayz）。'
                  : 'Classical rule (Abu Ma‘shar / Bonatti): in a night chart, the sky above the horizon belongs to the nocturnal sect, so nocturnal planets achieve Hayz when ABOVE the horizon in a feminine sign.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 4: RECEPTIONS, MUTUAL RECEPTION, LOTS, ALMUTEN & CHALDEAN ORDER */}
      {section === 'receptions_lots' && (
        <div className="p-3 space-y-3 text-xs">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {/* Receptions & Mutual Receptions */}
            <div className="border obs-border rounded-md p-3 obs-elevated/35 space-y-2">
              <h3 className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{lang === 'zh' ? '一、接纳与互容（Reception & MR）' : '1. Reception & Mutual Reception'}</span>
              </h3>
              <ul className="space-y-1.5 text-[11px] text-[var(--text-secondary)] leading-relaxed list-disc pl-4">
                <li>
                  <strong className="text-[var(--text-primary)]">
                    {lang === 'zh' ? '单向接纳：' : 'One-way Reception: '}
                  </strong>
                  {lang === 'zh'
                    ? '行星 A 落入行星 B 的尊贵位置（庙、旺，或「三分/界/面」中任意两项以上），且 A 与 B 之间存在托勒密主要相位（0°/60°/90°/120°/180°），称「B 接纳 A」。无相位的仅称定位星关系。'
                    : 'Planet A sits in B’s dignity (Domicile, Exaltation, or ≥2 minor dignities) AND aspects B by a Ptolemaic aspect (0°/60°/90°/120°/180°).'}
                </li>
                <li>
                  <strong className="text-[var(--text-primary)]">
                    {lang === 'zh' ? '互容（Mutual Reception）：' : 'Mutual Reception: '}
                  </strong>
                  {lang === 'zh'
                    ? 'A 落于 B 的尊贵处，同时 B 亦落于 A 的尊贵处（如太阳在射手⇄木星在狮子为「庙⇄庙」）。有相位互容力量最强，可化解刑冲凶性；无相位之庙/旺互容标注为「无相位 · 星座互容」。'
                    : 'Both planets sit in each other’s dignities (Dom⇄Dom, Exalt⇄Exalt, or mixed). Aspected MR is strongest and mitigates hard aspects; unaspected major MR is flagged as sign-only.'}
                </li>
              </ul>
            </div>

            {/* Ibn Ezra Almuten & Arabic Lots */}
            <div className="border obs-border rounded-md p-3 obs-elevated/35 space-y-2">
              <h3 className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                {lang === 'zh'
                  ? '二、希腊点公式与 Ibn Ezra 盘主星'
                  : '2. Arabic Lots & Ibn Ezra Almuten'}
              </h3>
              <div className="space-y-1 text-[11px] font-mono-num text-[var(--text-secondary)]">
                <div>
                  {lang === 'zh' ? '福点 (Fortune)：' : 'Fortune: '}
                  <span className="text-[var(--text-primary)]">
                    {lang === 'zh' ? '昼 ASC+☽−☉ · 夜 ASC+☉−☽' : 'Day ASC+☽−☉ · Night ASC+☉−☽'}
                  </span>
                </div>
                <div>
                  {lang === 'zh' ? '精神点 (Spirit)：' : 'Spirit: '}
                  <span className="text-[var(--text-primary)]">
                    {lang === 'zh' ? '昼 ASC+☉−☽ · 夜 ASC+☽−☉' : 'Day ASC+☉−☽ · Night ASC+☽−☉'}
                  </span>
                </div>
                <div>
                  {lang === 'zh' ? '爱欲点 (Eros)：' : 'Eros: '}
                  <span className="text-[var(--text-primary)]">
                    {lang === 'zh' ? '昼 ASC+♀−Spirit · 夜翻转' : 'Day ASC+♀−Spirit · Night reversed'}
                  </span>
                </div>
                <div>
                  {lang === 'zh' ? '必然 / 勇气点：' : 'Necessity / Courage: '}
                  <span className="text-[var(--text-primary)]">
                    {lang === 'zh' ? '昼 ASC+Fortune−☿/♂ · 夜翻转' : 'Day ASC+Fortune−☿/♂ · Night reversed'}
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed pt-1 border-t obs-border">
                {lang === 'zh'
                  ? 'Almuten Figuris（Ibn Ezra 法）：累加 5 大生命点（太阳、月亮、上升、福点、产前朔望 SAN）的五重先天尊贵分（5/4/3/2/1），再加七曜值日主星 +7 与当前行星时主星 +6，总分最高者为全盘盘主星。'
                  : 'Almuten Figuris (Ibn Ezra): sums 5/4/3/2/1 essential dignities across 5 Hylegical points (Sun, Moon, ASC, Fortune, Prenatal Syzygy) plus +7 for Planetary Day ruler and +6 for Planetary Hour ruler.'}
              </p>
            </div>
          </div>

          {/* Chaldean Order & Planetary Days */}
          <div className="border obs-border rounded-md p-3 obs-elevated/35 space-y-2">
            <h3 className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-sky-400">
              {lang === 'zh'
                ? '三、迦勒底序（Chaldean Order）与七曜值日 / 24 行星时'
                : '3. Chaldean Order, Planetary Days & 24 Unequal Hours'}
            </h3>
            <div className="flex flex-wrap items-center gap-1.5 font-mono-num text-xs">
              <span className="text-[11px] text-[var(--text-muted)]">
                {lang === 'zh' ? '由慢至快：' : 'Slow → Fast:'}
              </span>
              {CHALDEAN_ORDER.map((pl, idx) => (
                <React.Fragment key={pl}>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border ${
                      isHi(pl)
                        ? 'border-amber-400 bg-amber-500/20 text-amber-300 font-semibold'
                        : 'obs-panel obs-border'
                    }`}
                  >
                    <BodyGlyph id={pl} size={12} />
                    <span>{BODY_LABELS[pl][lang]}</span>
                  </span>
                  {idx < CHALDEAN_ORDER.length - 1 && (
                    <span className="text-[var(--text-muted)]">→</span>
                  )}
                </React.Fragment>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1.5 pt-1">
              {WEEKDAY_ORDER.map((w) => (
                <div
                  key={w.dayEn}
                  className={`obs-panel border rounded px-2 py-1.5 text-center font-mono-num text-[10.5px] ${
                    snapshot.calendars.planetaryTime.planetaryDayRuler === w.ruler
                      ? 'border-amber-500/55 bg-amber-500/12 text-amber-300'
                      : 'obs-border text-[var(--text-secondary)]'
                  }`}
                >
                  <div className="text-[9.5px] text-[var(--text-muted)]">
                    {lang === 'zh' ? w.dayZh : w.dayEn}
                  </div>
                  <div className="inline-flex items-center gap-1 mt-0.5 font-medium text-[var(--text-primary)]">
                    <BodyGlyph id={w.ruler} size={11} />
                    <span>{PLANETARY_DAY_LABELS[w.ruler][lang].slice(0, lang === 'zh' ? 2 : 3)}</span>
                  </div>
                </div>
              ))}
            </div>

            <p className="text-[11px] text-[var(--text-secondary)]">
              {lang === 'zh'
                ? '行星日自当地天文日出起算（日出前仍属前一日曜日）；昼夜各自均分为 12 个不等长行星时，日出第 1 时由当日值日星主掌，其后逐时按迦勒底序循环（24 ≡ 3 mod 7，恰与七曜顺序吻合）。'
                : 'Each planetary day begins at local astronomical sunrise. Daylight and nighttime are each divided into 12 unequal hours; hour 1 is ruled by the day ruler, then rotates through the Chaldean order (24 ≡ 3 mod 7, producing the weekday sequence).'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
