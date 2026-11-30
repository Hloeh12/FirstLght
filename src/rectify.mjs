// 出生时间校正（Rectification）：用已发生的大事反推最可能的出生时刻。
// 原理：时辰一变，各体系的「时间敏感结构」随之改变——紫微命宫重排、西占上升/天顶移约 15°/时、
// 八字时柱更换。把候选时辰逐个重排，看哪一档能让这些结构与用户给出的大事年份对上。
// 明确立场：这是概率排序，不是定论。事件少于 3 件、或各候选分差过小时，必须提示「不足以判定」。
import {baziPro} from './bazi-pro.mjs';
import {ziweiChart} from './ziwei.mjs';
import {westernPro} from './western-pro.mjs';

const CHONG = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
// 紫微宫位 → 事件类型
const PALACE_EVENT = { 夫妻: 'marriage', 子女: 'child', 官禄: 'career', 迁移: 'move', 父母: 'loss', 疾厄: 'illness', 财帛: 'wealth' };
export const EVENT_KINDS = [
  { key: 'marriage', label: '结婚' }, { key: 'child', label: '生育' }, { key: 'move', label: '迁移/出国' },
  { key: 'career', label: '事业转折' }, { key: 'loss', label: '亲人离世' }, { key: 'illness', label: '重病/手术' }, { key: 'wealth', label: '财务突变' }
];
const KIND_LABEL = Object.fromEntries(EVENT_KINDS.map(k => [k.key, k.label]));

// 每个体系的单条判据权重；西占轴点最重（区分度最高：上升每小时移约 15°）
const W = { axis: 1.15, light: 0.7, ziweiPalace: 1.0, ziweiTurn: 0.5, luckChange: 0.9, gate: 0.7, chongDay: 0.65, chongHour: 0.6 };
const MAX_PER_EVENT = W.axis + W.ziweiPalace + W.luckChange + W.gate;

function baziHits(bz, ev) {
  const out = [];
  if ((bz.cycles || []).some(c => c.startYear === ev.year)) out.push({ sys: 'bazi', w: W.luckChange, note: `${ev.year} 年交入新大运` });
  const g = (bz.gate?.byYear?.[ev.year] || []);
  if (g.some(x => x.level === 'high')) out.push({ sys: 'bazi', w: W.gate, note: `${ev.year} 年高强关口（${g.filter(x => x.level === 'high').map(x => x.kind).join('、')}）` });
  const y = (bz.years || []).find(y => y.year === ev.year);
  if (y) {
    const day = bz.pillars?.[2], hour = bz.pillars?.[3];
    if (day && CHONG[day.branch] === y.branch && (ev.kind === 'marriage' || ev.kind === 'move')) out.push({ sys: 'bazi', w: W.chongDay, note: `${ev.year} 流年${y.branch}冲日支${day.branch}` });
    if (hour && CHONG[hour.branch] === y.branch && ev.kind === 'child') out.push({ sys: 'bazi', w: W.chongHour, note: `${ev.year} 流年${y.branch}冲时支${hour.branch}` });
  }
  return out;
}

function ziweiHits(zw, ev) {
  const d = (zw.decades || []).find(d => d.yearRange && ev.year >= d.yearRange[0] && ev.year <= d.yearRange[1]);
  if (!d) return [];
  const out = [];
  if (PALACE_EVENT[d.palaceName] === ev.kind) out.push({ sys: 'ziwei', w: W.ziweiPalace, note: `${ev.year} 年大限行${d.palaceName}宫` });
  if (d.yearRange[0] === ev.year) out.push({ sys: 'ziwei', w: W.ziweiTurn, note: `${ev.year} 年大限交接` });
  return out;
}

function westHits(arc, ev) {
  const hits = arc?.hits || [];
  const out = [];
  const axis = hits.find(h => ['上升', '天顶', '下降', '天底'].includes(h.natal) && (h.angle === 0 || h.angle === 180));
  if (axis) out.push({ sys: 'west', w: W.axis, note: `太阳弧 ${axis.arc} → 本命${axis.natal}（容许 ${axis.orb.toFixed(2)}°，${axis.angle === 0 ? '合' : '冲'}）` });
  const light = hits.find(h => ['太阳', '月亮'].includes(h.natal) && h.angle === 0);
  if (light) out.push({ sys: 'west', w: W.light, note: `太阳弧 ${light.arc} → 本命${light.natal}（容许 ${light.orb.toFixed(2)}°）` });
  return out;
}

const solarInput = (birth, bz) => {
  const [Y, M, D] = bz.info.solar.split('-').map(Number);
  return { ...birth, Y, M, D, h: birth.h, mi: birth.mi, dateStr: bz.info.solar, calendar: 'solar', dayBoundaryAt2300: birth.lateZishi !== 'current-day' };
};
const slotLabel = t => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
// 时辰索引：23:00–00:59 为子时，余每两小时进一位
const zhiOf = h => ZHI[Math.floor(((h + 1) % 24) / 2)];

/**
 * @param {object} p
 * @param {object} p.birth 已知出生资料（含大致时辰）
 * @param {Array}  p.events [{year, kind}]
 * @param {number} p.windowMin 窗口半宽（分钟）
 * @param {number} p.stepMin 步长（分钟）
 */
export function rectify({ birth, events = [], windowMin = 90, stepMin = 30 }) {
  const evs = events.filter(e => Number.isInteger(+e.year) && e.year >= 1900 && e.year <= 2200 && KIND_LABEL[e.kind]);
  if (evs.length < 2) throw Error('至少给出两件有明确年份的大事（建议 3–5 件）');
  const h0 = birth.timeUnknown ? 12 : birth.h, m0 = birth.timeUnknown ? 0 : birth.mi;
  const base = h0 * 60 + m0;
  const from = Math.max(0, base - windowMin), to = Math.min(1439, base + windowMin);
  const slots = [];
  for (let t = from; t <= to; t += stepMin) slots.push(t);
  if (!slots.includes(base)) slots.push(base), slots.sort((a, b) => a - b);

  const candidates = [];
  for (const t of slots) {
    const cand = { ...birth, h: Math.floor(t / 60), mi: t % 60, timeUnknown: false };
    let bz, zw;
    try {
      bz = baziPro({ birth: cand });
      zw = ziweiChart(solarInput(cand, bz));
    } catch { continue; }
    const detail = [];
    let score = 0;
    for (const ev of evs) {
      const hits = [...baziHits(bz, ev), ...ziweiHits(zw, ev)];
      try {
        const arc = westernPro({ birth: cand, mode: 'arc', at: `${ev.year}-06-15T00:00:00Z` }).arc;
        hits.push(...westHits(arc, ev));
      } catch { /* 星历越界时跳过该事件 */ }
      if (hits.length) {
        score += hits.reduce((s, h) => s + h.w, 0);
        detail.push({ year: ev.year, kind: ev.kind, label: KIND_LABEL[ev.kind], hits });
      }
    }
    const norm = score / (evs.length * MAX_PER_EVENT);
    const bySys = { bazi: 0, ziwei: 0, west: 0 };
    for (const d of detail) for (const h of d.hits) bySys[h.sys] += h.w;
    candidates.push({
      time: slotLabel(t), h: Math.floor(t / 60), mi: t % 60, zhi: zhiOf(Math.floor(t / 60)) + '时',
      score: +norm.toFixed(4), hitCount: detail.length, detail, bySys,
      pillars: bz.pillars.map(p => p.stem + p.branch).join(' ')
    });
  }
  if (!candidates.length) throw Error('候选时辰均无法排盘，请检查出生日期');

  // 按时辰聚合：同一时辰内四柱与紫微盘完全相同，差异只来自西占上升的细分，
  // 用户真正要的是「哪个时辰」，所以必须给出时辰级的排名
  const zhiMap = new Map();
  for (const c of candidates) {
    const g = zhiMap.get(c.zhi) || { zhi: c.zhi, times: [], best: c, score: 0 };
    g.times.push(c.time);
    if (c.score > g.best.score) g.best = c;
    g.score = Math.max(g.score, c.score);
    zhiMap.set(c.zhi, g);
  }
  const byZhi = [...zhiMap.values()].sort((a, b) => b.score - a.score)
    .map(g => ({ zhi: g.zhi, times: g.times, best: g.best.time, score: +g.score.toFixed(4) }));

  const sorted = [...candidates].sort((a, b) => b.score - a.score || b.hitCount - a.hitCount);
  const gap = sorted.length > 1 ? sorted[0].score - sorted[1].score : sorted[0].score;
  const confidence = evs.length >= 3 && gap >= 0.12 ? 'high' : gap >= 0.05 ? 'medium' : 'low';
  // 区分度：若某体系在所有候选上的得分完全相同，说明它对本例没有分辨力
  const spread = sys => {
    const vals = candidates.map(c => c.bySys[sys]);
    return +(Math.max(...vals) - Math.min(...vals)).toFixed(2);
  };

  return {
    window: { from: slotLabel(from), to: slotLabel(to), stepMin, slots: slots.length },
    candidates: sorted,
    best: sorted.slice(0, 3),
    byZhi,
    confidence,
    discrimination: { ziwei: spread('ziwei'), west: spread('west'), bazi: spread('bazi') },
    events: evs.map(e => ({ ...e, label: KIND_LABEL[e.kind] })),
    note: confidence === 'high'
      ? `最佳候选领先次佳 ${(gap * 100).toFixed(0)} 个百分点，且事件数不少于 3 件——这个结果可以作为主要参考，但仍建议用它排一遍盘、核对上升星座与命宫是否符合本人外形与性格。`
      : confidence === 'medium'
        ? `领先幅度 ${(gap * 100).toFixed(0)} 个百分点，方向有了但不够硬。补 1–2 件年份明确的大事（尤其是生育、迁移、重病这类强触发事件）可以显著收紧。`
        : `各候选差距过小（${(gap * 100).toFixed(0)} 个百分点），现有事件不足以定盘。请补充更多有明确年份的事件，或缩小时间窗口后重试。`,
    method: '候选时刻按步长逐个重排三套体系：紫微看该年大限所行之宫是否与事件类型相合（结婚→夫妻宫、生育→子女宫等），西占看太阳弧是否精确到本命上升/天顶/日月（容许 1°），八字看该年是否交运、是否为高强关口、流年是否冲日支或时支。各判据按区分度赋权（西占轴点最高，因上升每小时移动约 15°），加权后归一化排序。印占未纳入：月亮每小时仅移约 0.5°，对「年」级事件几乎没有分辨力。注意同一时辰内的候选四柱与紫微盘完全相同，差异只来自西占上升的细分（每 30 分钟约 7.5°）。'
  };
}
