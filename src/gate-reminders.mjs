// 关口提醒计划：把 bazi-gate 的结构性关口转成可写入案例日程的提醒条目。
// 口径边界：
//   1. 只处理未来关口；过去的年份不补写（补写等于制造事后诸葛）。
//   2. 流年以立春为岁首，提醒设在立春当日 09:00 本地墙上时间；
//      日期取自节气实算而非硬编码 2 月 4 日（立春可能是 2 月 3 日或 5 日）。
//   3. 「交运之年」若该步大运带 startUtc，用其精确时刻（转本地墙上时间），
//      并在 basis 中标注来源；没有则用立春口径。
//   4. 只做结构性提醒，不把 high/mid/low 当吉凶分值，也不加权求和。
//   5. id 必须是 iOS UNNotificationRequest 允许的 ASCII（^[A-Za-z0-9-]+$，≤64），
//      且对同一案例同一关口稳定可复现，避免重复点击塞满提醒列表。
import {solarTerms} from './bazi.mjs';

const LEVEL_LABEL = { high: '强', mid: '中', low: '轻' };
const LEVEL_ORDER = { high: 0, mid: 1, low: 2 };
const pad = n => String(n).padStart(2, '0');

// FNV-1a 32 位：只为生成稳定 ASCII 短哈希，不用于任何安全用途。
function hash32(str) {
  let h = 0x811c9dc5;
  for (const ch of String(str)) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

function localStamp(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function lichunStamp(year) {
  const lc = solarTerms(year).find(t => t.name === '立春');
  if (!lc?.date) return null;
  const d = new Date(lc.date);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T09:00`;
}

/**
 * @param {object}  p
 * @param {object}  p.gate     baziPro().gate
 * @param {Array}   p.cycles   baziPro().cycles（含 startUtc）
 * @param {string}  p.caseId   案例 id，只参与通知 id 哈希，不写进正文
 * @param {number}  p.fromYear 起始年份，默认今年
 * @param {number}  p.years    跨度，默认 10 年
 * @param {number}  p.now      基准时刻，便于测试注入
 */
export function gateReminderPlan({ gate = {}, cycles = [], caseId = '', fromYear, years = 10, now = Date.now() } = {}) {
  const start = Number.isInteger(fromYear) ? fromYear : new Date(now).getFullYear();
  const span = Math.max(1, Math.min(40, Number(years) || 10));
  const base = new Date(now).getTime();
  const list = Array.isArray(gate.items) ? gate.items : [];
  const caseHash = hash32(caseId).slice(0, 8);
  const cache = new Map();
  const stampOf = year => {
    if (!cache.has(year)) cache.set(year, lichunStamp(year));
    return cache.get(year);
  };

  const out = [];
  for (const item of list) {
    if (!item || !Number.isInteger(item.year) || item.year < start || item.year >= start + span) continue;
    if (!['high', 'mid', 'low'].includes(item.level)) continue;
    const kind = String(item.kind || '').slice(0, 24);
    if (!kind) continue;

    const cycle = kind === '交运之年'
      ? cycles.find(c => c && c.startYear === item.year && c.startUtc && !Number.isNaN(Date.parse(c.startUtc)))
      : null;
    const when = cycle ? localStamp(Date.parse(cycle.startUtc)) : stampOf(item.year);
    if (!when || !(Date.parse(when) > base)) continue; // 只排未来

    const id = `gate-${caseHash}-${item.year}-${hash32(item.kind || '').slice(0, 8)}`;
    const evidence = String(item.evidence || '').replace(/\s+/g, ' ');
    const message = Array.from(`关口·${kind}（${item.year}）${evidence ? '·' + evidence : ''}`).slice(0, 80).join('');
    out.push({
      id, when, message,
      year: item.year, kind, level: item.level,
      levelLabel: LEVEL_LABEL[item.level] || '轻',
      basis: cycle ? '大运起运精确时刻' : '立春为八字岁首 · 当日 09:00',
      evidence, advice: String(item.advice || '')
    });
  }
  return out.sort((a, b) => a.when.localeCompare(b.when) || (LEVEL_ORDER[a.level] ?? 9) - (LEVEL_ORDER[b.level] ?? 9));
}

// 写提醒前再校验一次，防止旧备份或手工改存储塞进不合规的 id/文案。
export function validGateReminder(r) {
  if (!r || typeof r !== 'object') return false;
  return /^gate-[0-9a-f]{8}-\d{4}-[0-9a-f]{8}$/.test(r.id || '')
    && typeof r.when === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(r.when)
    && Number.isFinite(Date.parse(r.when))
    && typeof r.message === 'string' && r.message.length > 0 && Array.from(r.message).length <= 80;
}
