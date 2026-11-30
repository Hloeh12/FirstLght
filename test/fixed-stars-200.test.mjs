import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { STARS, starLongitude, clearStarCache, fixedStarContacts } from '../src/fixed-stars.mjs';
import { MORE_DICTIONARY } from '../assets/console/dictionary-more.js';

const WHEN = '2026-11-30T00:00:00Z';
const LON = Object.fromEntries(STARS.map(s => [s.key, starLongitude(WHEN, s.key)]));

test('固定星：只收五颗有共识传统的星，坐标与来源完整可审计', () => {
  assert.equal(STARS.length, 5);
  assert.deepEqual(STARS.map(s => s.key), ['regulus', 'aldebaran', 'antares', 'fomalhaut', 'algol']);
  for (const s of STARS) {
    assert.match(s.hms, /^\d{2}:\d{2}:\d{2}(\.\d+)?$/);
    assert.match(s.dms, /^[+-]\d{2}:\d{2}:\d{2}(\.\d+)?$/);
    assert.ok(s.dist > 0 && s.mag > 0 && s.tradition.length > 10 && s.theme.length > 2);
  }
  assert.match(STARS[4].tradition, /不作命运判断/, '大陵五的凶必须标为历史信仰记录');
});

test('固定星：当日黄经与古典位置一致，证明岁差已换算而非套用 J2000', () => {
  // 容许区间按传统占星位置给宽到 ±2°，只为锁住「坐标/换算没有整体错位」。
  const expected = { regulus: 150, aldebaran: 70, antares: 250, fomalhaut: 334, algol: 56 };
  for (const [k, v] of Object.entries(expected)) assert.ok(Math.abs(LON[k] - v) < 2, `${k} = ${LON[k]}，应在 ${v}° 附近`);
  const later = starLongitude('2126-11-30T00:00:00Z', 'regulus');
  assert.ok(Math.abs(later - LON.regulus) > 1 && Math.abs(later - LON.regulus) < 2.5, '百年岁差约 1.4°，必须体现出来');
});

test('固定星：恒星时盘的 offset 与行星同口径扣减', () => {
  const offset = 24;
  const tropical = LON.regulus;
  const sidereal = starLongitude(WHEN, 'regulus', offset);
  assert.ok(Math.abs((tropical - sidereal) - offset) < 1e-9);
  const hit = fixedStarContacts({ date: WHEN, planets: [{ name: '测试星', lon: sidereal }], offset });
  assert.equal(hit.hits.length, 1);
  assert.equal(hit.hits[0].star, 'regulus');
});

test('固定星：合相按 1° 容许度判定，冲相不报', () => {
  const near = fixedStarContacts({ date: WHEN, planets: [{ name: '测试星', lon: LON.regulus + 0.5 }] });
  assert.equal(near.hits.length, 1);
  assert.ok(near.hits[0].delta <= 1);
  assert.equal(near.hits[0].target, '测试星');
  const outside = fixedStarContacts({ date: WHEN, planets: [{ name: '测试星', lon: LON.regulus + 1.5 }] });
  assert.equal(outside.hits.length, 0, '超过 1° 不报');
  const wide = fixedStarContacts({ date: WHEN, planets: [{ name: '测试星', lon: LON.regulus + 1.5 }], orb: 2 });
  assert.equal(wide.hits.length, 1);
  const opposite = fixedStarContacts({ date: WHEN, planets: [{ name: '测试星', lon: LON.regulus + 180 }] });
  assert.equal(opposite.hits.length, 0, '固定星只判合，不判冲');
});

test('固定星：四轴与 planets 里的同名虚点不重复计数，且能命中', () => {
  const asc = LON.antares;
  const hit = fixedStarContacts({ date: WHEN, planets: [{ name: '上升', lon: asc }], axes: { asc, mc: 0 } });
  assert.equal(hit.hits.length, 1, '同一上升点只能报一次');
  assert.equal(hit.hits[0].target, '上升');
  assert.equal(hit.hits[0].targetKind, 'planet');
});

test('固定星：五颗星当前位置全部列出，零命中也不当成缺数据', () => {
  const r = fixedStarContacts({ date: WHEN, planets: [] });
  assert.equal(r.positions.length, 5);
  assert.equal(r.hits.length, 0);
  assert.ok(r.positions.every(p => p.text && p.lon >= 0 && p.lon < 360));
  assert.ok(/自行未计入/.test(r.method) && /不作吉凶判断/.test(r.method));
  assert.ok(!r.hits.some(h => 'score' in h || 'fortune' in h), '不得给合相造吉凶分值');
});

test('固定星：入相/出相按对象速度判，四轴不猜方向', () => {
  const target = LON.regulus;
  const direct = fixedStarContacts({ date: WHEN, planets: [{ name: '顺行星', lon: target - 0.4, speed: 1 }] });
  assert.equal(direct.hits[0].applying, true, '顺行且尚未追上恒星为入相');
  const retro = fixedStarContacts({ date: WHEN, planets: [{ name: '逆行星', lon: target + 0.4, speed: -1 }] });
  assert.equal(retro.hits[0].applying, true, '逆行且尚未退回恒星也为入相');
  const angle = fixedStarContacts({ date: WHEN, axes: { asc: target + 0.2 } });
  assert.equal(angle.hits[0].applying, null, '四轴无速度，不得猜入相/出相');
});

test('固定星：五颗星都有可点术语卡，五段式完整且无绝对断语', async () => {
  for (const s of STARS) {
    const e = MORE_DICTIONARY[s.name];
    assert.ok(e, `${s.name} 缺词典条目`);
    for (const k of ['title', 'category', 'origin', 'nature', 'pros', 'cons', 'advice'])
      assert.ok(typeof e[k] === 'string' && e[k].length > 4, `${s.name}.${k} 内容不足`);
    const blob = Object.values(e).join('');
    for (const bad of ['必凶', '必吉', '一定会', '必然发财'])
      assert.ok(!blob.includes(bad), `${s.name} 出现绝对断语「${bad}」`);
  }
  const west = await readFile(new URL('../assets/console/western.js', import.meta.url), 'utf8');
  assert.match(west, /data-fixed-stars/, '西占盘面须渲染固定星卡片');
  assert.match(west, /data-term="\$\{esc\(h\.starName\)\}"/, '星名须走术语卡而不是裸文本');
  const css = await readFile(new URL('../assets/console/design.css', import.meta.url), 'utf8');
  assert.match(css, /\.fx-card \.fx-hits/, '暗色样式须接入');
  const bundle = await readFile(new URL('../js/console.js', import.meta.url), 'utf8');
  assert.ok(bundle.includes('固定星合相') || bundle.includes('\\u56fa\\u5b9a\\u661f\\u5408\\u76f8'));
});

test('固定星：非法输入与缓存清理不抛错', () => {
  assert.equal(starLongitude(WHEN, 'nonexistent'), null);
  assert.equal(starLongitude('bad-date', 'regulus'), null);
  const r = fixedStarContacts({ date: WHEN, planets: [{ name: '无黄经' }, null], axes: { asc: NaN } });
  assert.equal(r.hits.length, 0);
  clearStarCache();
  assert.ok(Math.abs(starLongitude(WHEN, 'regulus') - LON.regulus) < 1e-9, '清缓存后结果须一致');
});
