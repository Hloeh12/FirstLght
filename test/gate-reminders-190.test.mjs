import test from 'node:test';
import assert from 'node:assert/strict';
import { baziPro } from '../src/bazi-pro.mjs';
import { gateReminderPlan, validGateReminder } from '../src/gate-reminders.mjs';
import { solarTerms } from '../src/bazi.mjs';
import { mergeBackup } from '../assets/console/case-space.js';

const NOW = Date.parse('2026-11-30T12:00:00Z');
const GATE = {
  items: [
    { year: 2024, level: 'high', kind: '岁运并临', evidence: '过去的关口', advice: '不该出现' },
    { year: 2028, level: 'high', kind: '岁运并临', evidence: '大运戊申与流年戊申全同', advice: '集中资源攻一件事' },
    { year: 2028, level: 'mid', kind: '反吟（日柱）', evidence: '流年戊申冲克本命日柱甲寅', advice: '宜守成' },
    { year: 2031, level: 'mid', kind: '交运之年', evidence: '本年为己酉大运起运年', advice: '上半年完成变化' },
    { year: 2035, level: 'low', kind: '六害（年柱）', evidence: '流年与本命相害', advice: '留书面记录' }
  ],
  byYear: {}, summary: { high: 1, mid: 2, low: 1 }, method: 'test'
};
const CYCLES = [{ startYear: 2031, startUtc: '2031-03-18T09:42:00.000Z', stem: '己', branch: '酉' }];
const plan = extra => gateReminderPlan({ gate: GATE, cycles: CYCLES, caseId: 'case-alpha', fromYear: 2026, years: 10, now: NOW, ...extra });

test('关口提醒：只排未来十年，过去的年份不补写', () => {
  const p = plan();
  assert.equal(p.length, 4);
  assert.ok(p.every(r => r.year >= 2026 && r.year < 2036));
  assert.ok(!p.some(r => r.year === 2024), '2024 是过去关口，不得补写');
});

test('关口提醒：立春日期取自节气实算，不是硬编码 2 月 4 日', () => {
  const p = plan();
  const lc = solarTerms(2028).find(t => t.name === '立春').date;
  const d = new Date(lc);
  const expected = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T09:00`;
  assert.equal(p.find(r => r.year === 2028 && r.kind === '岁运并临').when, expected);
  assert.equal(p.find(r => r.year === 2028 && r.kind === '岁运并临').basis, '立春为八字岁首 · 当日 09:00');
});

test('关口提醒：交运之年用大运 startUtc 精确时刻并标注来源', () => {
  const r = plan().find(x => x.kind === '交运之年');
  const local = new Date('2031-03-18T09:42:00.000Z');
  const stamp = `${local.getFullYear()}-${String(local.getMonth() + 1).padStart(2, '0')}-${String(local.getDate()).padStart(2, '0')}T${String(local.getHours()).padStart(2, '0')}:${String(local.getMinutes()).padStart(2, '0')}`;
  assert.equal(r.when, stamp);
  assert.equal(r.basis, '大运起运精确时刻');
});

test('关口提醒：无 startUtc 的交运之年回落到立春口径，不伪造精确时刻', () => {
  const r = gateReminderPlan({ gate: { items: [{ year: 2031, level: 'mid', kind: '交运之年', evidence: '起运', advice: '' }] }, cycles: [{ startYear: 2031 }], caseId: 'x', fromYear: 2026, now: NOW });
  assert.equal(r.length, 1);
  assert.equal(r[0].basis, '立春为八字岁首 · 当日 09:00');
});

test('关口提醒：id 稳定、符合 iOS 通知约束，同年多关口互不覆盖', () => {
  const p = plan();
  const ids = p.map(r => r.id);
  assert.equal(new Set(ids).size, ids.length, '每条关口的 id 必须唯一');
  for (const r of p) {
    assert.match(r.id, /^gate-[0-9a-f]{8}-\d{4}-[0-9a-f]{8}$/);
    assert.ok(r.id.length <= 64);
    assert.match(r.id, /^[A-Za-z0-9-]+$/);
    assert.ok(Array.from(r.message).length <= 80, `${r.kind} 文案超过 80 字`);
    assert.ok(r.message.includes(r.kind));
  }
  assert.deepEqual(plan(), p, '同参数重算必须得到同一批 id，重复点击不会塞满列表');
  assert.notEqual(plan({ caseId: 'case-beta' })[0].id, p[0].id, '不同案例不能共用同一条系统通知 id');
});

test('关口提醒：保留等级但不做加权求和，字段不串改原盘', () => {
  const before = JSON.stringify(GATE);
  const p = plan();
  assert.equal(JSON.stringify(GATE), before, '规划过程不得修改盘面数据');
  assert.deepEqual(p.map(r => r.levelLabel), ['强', '中', '中', '轻']);
  assert.ok(p.every(r => r.advice && r.evidence), '证据与建议须随提醒保留，便于逐条核对');
  assert.ok(!p.some(r => 'score' in r || 'weight' in r), '不得给关口制造分值');
});

test('关口提醒：尊重跨度边界与写入前校验', () => {
  assert.equal(plan({ years: 2 }).length, 0, '跨度 2 年只覆盖 2026–2027，样例关口最早在 2028');
  assert.equal(plan({ years: 3 }).length, 2, '跨度 3 年覆盖到 2028，应取到该年两条关口');
  assert.equal(gateReminderPlan({ gate: {}, caseId: 'x', fromYear: 2026, now: NOW }).length, 0);
  assert.ok(validGateReminder(plan()[0]));
  assert.equal(validGateReminder({ ...plan()[0], id: '关口-1' }), false, '中文 id 会被 iOS 拒绝');
  assert.equal(validGateReminder({ ...plan()[0], message: '一'.repeat(81) }), false);
});

test('关口提醒：备份导入保留元数据，不退化成一条裸提醒', () => {
  const id = 'c-gate', r = plan()[0];
  const row = {
    id: r.id, when: r.when, message: r.message, kind: 'gate', year: r.year,
    gateKind: r.kind, level: r.level, basis: r.basis, evidence: r.evidence, advice: r.advice
  };
  const state = {
    cases: [{ id, name: '测试', updatedAt: '2026-11-01T00:00:00Z', fields: { dateStr: '1998-11-21' } }],
    profile: null, groups: [], recent: []
  };
  const backup = { format: 'firstlight-cases', version: 5, cases: [], groups: [], space: { reminders: { [id]: [row] } } };
  const got = mergeBackup(backup, state, { links: [], notes: {}, reminders: {} }).space.reminders[id][0];
  assert.equal(got.kind, 'gate');
  assert.equal(got.year, r.year);
  assert.equal(got.gateKind, r.kind);
  assert.equal(got.level, r.level);
  assert.equal(got.basis, r.basis);
  assert.equal(got.evidence, r.evidence);
  assert.equal(got.advice, r.advice);
});

test('关口提醒：与真实排盘字段兼容，未来条目可直接写入', () => {
  const r = baziPro({ birth: { Y: 1998, M: 11, D: 21, h: 0, mi: 2, gender: '男', city: { label: '西安', lat: 34.34, lon: 108.94, tz: 8 }, calendar: 'solar' } });
  assert.ok(r.gate?.items?.length, '真实盘必须有关口');
  assert.ok(Array.isArray(r.cycles));
  const p = gateReminderPlan({ gate: r.gate, cycles: r.cycles, caseId: 'real-case', fromYear: 2027, years: 10, now: NOW });
  assert.ok(p.length > 0, '真实盘应有未来关口');
  assert.ok(p.every(validGateReminder));
});
