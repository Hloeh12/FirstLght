import test from 'node:test';
import assert from 'node:assert/strict';
import {localRequest} from '../src/console-engine.mjs';

/* v1.3.0 合婚对照：删除跨体系加权总分后的契约。
   旧实现把四个零点/值域不同的量加权成「78/100」，且无数据一律记 50（把「没测到」说成「中等」），
   体系分歧时又被平均成无信息的中间值。新契约：只输出方向判断 + 共识统计，不做加法。 */

const city1 = {lat: 30.36, lon: 109.49, tz: 8, tzName: 'Asia/Shanghai', label: '恩施'};
const city2 = {lat: 31.23, lon: 121.47, tz: 8, tzName: 'Asia/Shanghai', label: '上海'};
const birthA = {Y: 1998, M: 11, D: 21, h: 0, mi: 2, gender: '女', city: city1, dateStr: '1998-11-21', timeStr: '00:02'};
const birthB = {Y: 1996, M: 4, D: 8, h: 14, mi: 30, gender: '男', city: city2, dateStr: '1996-04-08', timeStr: '14:30'};
const pair = (a, b) => localRequest('/api/synastry/chart', {a, b, mode: 'synastry'});
const VERDICTS = new Set(['support', 'mixed', 'challenge', 'unknown']);

test('合婚对象不再输出加权总分与权重', async () => {
  const {compat} = await pair(birthA, birthB);
  assert.equal('total' in compat, false, '跨体系加权总分已删除');
  assert.equal('weights' in compat, false, '权重随总分一并删除');
  assert.equal('dims' in compat, true);
  assert.equal('consensus' in compat, true);
});

test('四维各自只给方向与原生口径，不给 0~100 虚分', async () => {
  const {compat} = await pair(birthA, birthB);
  for (const key of ['bazi', 'ziwei', 'vedic', 'west']) {
    const d = compat.dims[key];
    assert(d, `${key} 维度缺失`);
    assert(VERDICTS.has(d.verdict), `${key} 方向值不合法：${d.verdict}`);
    assert.equal('score' in d, false, `${key} 不应再有归一化分数`);
    assert.equal(typeof d.raw, 'string', `${key} 缺少原生口径文本`);
  }
  // 唯一保留的量化是印度八科 36 分制，且必须写明是传统评分表
  assert.match(compat.dims.vedic.raw, /\/36/, '八科应保留 36 分制原生口径');
  assert.match(compat.dims.vedic.label, /传统|典籍/, '八科须标明传统依据');
});

test('共识计数与四维方向严格一致', async () => {
  const {compat} = await pair(birthA, birthB);
  const v = Object.values(compat.dims).map(d => d.verdict);
  const c = compat.consensus;
  assert.equal(c.support, v.filter(x => x === 'support').length);
  assert.equal(c.challenge, v.filter(x => x === 'challenge').length);
  assert.equal(c.mixed, v.filter(x => x === 'mixed').length);
  assert.equal(c.unknown, v.filter(x => x === 'unknown').length);
  assert.equal(c.support + c.challenge + c.mixed + c.unknown, 4);
});

test('体系判断冲突时显式报「分歧」，而不是平均成中间分', async () => {
  const {compat} = await pair(birthA, birthB);
  const {support, challenge, kind, text} = compat.consensus;
  assert(support > 0 && challenge > 0, '本组样本应同时存在助力与耗散判断');
  assert.equal(kind, 'divergent');
  assert.match(text, /分歧/);
  assert.match(text, /不能用一个数字概括/);
});

test('同盘双人：有助力判断时给「同指助力」，且不谎称耗散', async () => {
  const {compat} = await pair(birthA, birthA);
  const c = compat.consensus;
  assert.equal(c.challenge, 0, '同一张盘不应判出耗散');
  assert(c.support >= 1, '同盘至少紫微/西占应给出线索');
  assert.equal(c.kind, 'support');
});

test('方法说明写清为什么不再给总分（三条结构性理由）', async () => {
  const {compat} = await pair(birthA, birthB);
  for (const kw of ['零点', '没测到', '分歧']) assert.match(compat.method, new RegExp(kw), `说明缺少：${kw}`);
});

test('八字维度项数相同时判「两相抵消」而非 50 分', async () => {
  const {compat} = await pair(birthA, birthB);
  const d = compat.dims.bazi;
  // 助/耗项数相同 → mixed；不同 → 按多寡定向。这里只断言两者互斥且与 raw 一致。
  const m = d.raw.match(/助力 (\d+) 项 · 冲克 (\d+) 项/);
  assert(m, '八字原生口径应给出助/耗项数');
  const [s, c] = [Number(m[1]), Number(m[2])];
  if (s === c) assert.equal(d.verdict, s === 0 ? 'unknown' : 'mixed');
  else assert.equal(d.verdict, s > c ? 'support' : 'challenge');
});

test('八科 Dosha 单列，且存在时不得判「偏助力」', async () => {
  // 同一张盘 → 月亮同脉 → 必然触发 Nadi Dosha，这是最稳的样本。
  const {compat} = await pair(birthA, birthA);
  const v = compat.dims.vedic;
  assert(Array.isArray(v.doshas), '八科须单列 doshas');
  assert(v.doshas.some(d => d.key === 'nadi'), '同盘应触发 Nadi Dosha');
  for (const d of v.doshas) {
    assert(typeof d.zh === 'string' && typeof d.note === 'string', 'Dosha 须带名称与说明');
    assert.match(d.note, /传统|豁免/, 'Dosha 说明须交代传统口径与豁免边界');
  }
  assert.match(v.raw, /Dosha/, '原生口径须标出 Dosha 数量');
  assert.notEqual(v.verdict, 'support', 'Dosha 是否决项，不能给偏助力');
});

test('Dosha 与否决关系一致：八科 nadi 项 0 分 ⇔ 出现 nadi Dosha', async () => {
  for (const [x, y] of [[birthA, birthA], [birthA, birthB]]) {
    const r = await localRequest('/api/synastry/chart', {a: x, b: y, mode: 'synastry'});
    const items = r.vedic.koota.items;
    const nadi = items.find(i => i.key === 'nadi');
    const hasDosha = (r.vedic.koota.doshas || []).some(d => d.key === 'nadi');
    assert.equal(hasDosha, nadi.score === 0, `nadi 得分 ${nadi.score} 与 Dosha 标记不一致`);
  }
});
