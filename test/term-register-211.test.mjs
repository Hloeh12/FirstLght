import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DICTIONARY} from '../assets/console/dictionary-data.js';
import {MORE_DICTIONARY} from '../assets/console/dictionary-more.js';
import {normalizeRegister,registerView,sameContentAcrossRegisters,REGISTER_OPTIONS} from '../src/term-register.mjs';
import {termCard} from '../assets/console/term-card.js';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const ALL = {...DICTIONARY, ...MORE_DICTIONARY};
const DISCLAIMER = '无任何科学依据，仅供传统文化学习与生活哲学参考，不构成现实预测或专业建议。';

test('语域：非法值一律回落现代白话，不把未知值当古籍', () => {
  assert.equal(normalizeRegister(undefined), 'modern');
  assert.equal(normalizeRegister(''), 'modern');
  assert.equal(normalizeRegister('classicX'), 'modern');
  assert.equal(normalizeRegister('modern'), 'modern');
  assert.equal(normalizeRegister('classic'), 'classic');
  assert.deepEqual(REGISTER_OPTIONS, [['modern','现代白话'],['classic','古籍原文']]);
});

test('语域：86 条词典全部有典籍原文，切到古籍不会得到空页', () => {
  const keys = Object.keys(ALL);
  assert.ok(keys.length >= 80, `词典条目数异常：${keys.length}`);
  for (const key of keys) {
    const v = registerView(ALL[key], {word: key, register: 'classic'});
    assert.ok(v.original.length > 4, `${key} 古籍语域缺原文`);
    assert.match(v.kicker, /^古籍 · /, `${key} 古籍语域未标注`);
  }
});

test('语域切换只换先后与标题，不增删任何白话正文', () => {
  for (const [key, entry] of Object.entries(ALL)) {
    assert.equal(sameContentAcrossRegisters(entry, {word: key, text: '本盘线索'}), true, `${key} 两语域内容不一致`);
    const modern = registerView(entry, {word: key, register: 'modern'});
    const classic = registerView(entry, {word: key, register: 'classic'});
    assert.equal(modern.originalFirst, false);
    assert.equal(classic.originalFirst, true);
    assert.equal(modern.original, classic.original);
    assert.equal(modern.own, classic.own);
    assert.equal(modern.disclaimer, classic.disclaimer);
    assert.ok(classic.blocks.every(([label]) => label.endsWith('（白话疏解）')), `${key} 未标明白话疏解`);
  }
});

test('证据不足不等于中性：未收录词在古籍语域明确说明，不补造出处', () => {
  const modern = registerView(null, {word: '某词', register: 'modern'});
  const classic = registerView(null, {word: '某词', register: 'classic'});
  assert.equal(modern.original, '');
  assert.equal(classic.original, '');
  assert.equal(modern.note, '');
  assert.match(classic.note, /未收录典籍原文/);
  assert.match(classic.note, /不据此补造古籍出处/);
  assert.equal(modern.disclaimer, DISCLAIMER);
  assert.equal(classic.disclaimer, DISCLAIMER);
});

test('渲染：两个语域都有切换控件，古籍原文前置且状态互斥', () => {
  for (const mode of ['modern','classic']) {
    const html = termCard('劫煞', '本盘见劫煞', '', '', mode);
    assert.match(html, /data-register-mode="(modern|classic)"/);
    assert.equal((html.match(/data-register="/g)||[]).length, 2, `${mode} 切换按钮数异常`);
    assert.equal((html.match(/aria-pressed="true"/g)||[]).length, 1, `${mode} 选中态不唯一`);
    assert.equal((html.match(/class="tc-block(?: tc-nature)?"/g)||[]).length, 4, `${mode} 白话段落丢失`);
    assert.ok(html.includes(DISCLAIMER), `${mode} 免责声明丢失`);
  }
  const modern = termCard('劫煞', '', '', '', 'modern');
  const classic = termCard('劫煞', '', '', '', 'classic');
  assert.ok(modern.indexOf('典籍原文') > modern.indexOf('为喜用时'), '白话语域原文应在白话之后');
  assert.ok(classic.indexOf('典籍原文') < classic.indexOf('为喜用时'), '古籍语域原文应在白话之前');
  assert.match(classic, /data-register-mode="classic"/);
  assert.match(classic, /为喜用时（白话疏解）/);
});

test('渲染：原文内容做 HTML 转义，不把词典文本当标记注入', () => {
  const entry = {title: '测试', category: '凶煞', origin: '<script>alert(1)</script> 《古籍》', nature: '性质', pros: '吉', cons: '凶', advice: '提示'};
  const html = registerView(entry, {word: '测试', register: 'classic'}).original;
  assert.equal(html, '<script>alert(1)</script> 《古籍》'); // 纯函数只做 trim，转义在渲染层
  const rendered = termCard('不存在的词', '', '<script>alert(1)</script>', '', 'classic');
  assert.doesNotMatch(rendered, /<script>/);
  assert.match(rendered, /&lt;script&gt;/);
});

test('接入：设置项、配置入口与术语卡点击处理三处齐全', () => {
  const app = read('assets/console/app.js');
  assert.match(app, /name="register"/, '设置表单缺语域选项');
  assert.match(app, /register:normalizeRegister\(f\.get\('register'\)\)/, '保存时未持久化语域');
  assert.match(app, /configRow\('register','断语语域'/, '配置面板缺快捷入口');
  assert.match(app, /d\.querySelectorAll\('\[data-register\]'\)/, '术语卡未安装切换点击');
  assert.match(app, /save\(SETTINGS,state\.settings\)/, '语域未随设置落盘');
  const css = read('assets/console/design.css');
  assert.match(css, /\.tc-registers\{/, '缺切换控件样式');
  assert.match(css, /\.tc-quote\.tc-original\{/, '缺古籍原文样式');
  // design.css 的 dialog#termSheet 是 ID 级 !important 浅底，暗色必须同级后加载覆盖，
  // 否则术语卡在暗色主题下是「浅底浅字」，肉眼几乎读不出来。
  const violet = read('assets/console/liquid-violet.css');
  assert.match(violet, /body\.dark dialog#termSheet\{[\s\S]*?background:[^;]*!important/, '暗色弹层背景未收口');
  assert.match(violet, /body\.dark #termSheet \.tc-block h4\{color:#cbb2f5!important\}/, '暗色段落标题对比度未修');
});

test('打包产物：console.js 含语域切换，历史哨兵仍在', () => {
  const bundle = read('js/console.js');
  for (const needle of ['断语语域','data-register','典籍原文','未收录典籍原文','白话疏解']) {
    assert.ok(bundle.includes(needle), `bundle 缺 ${needle}，请重跑 build-console`);
  }
  for (const old of ['宫际往来净额','庙旺汇总','关口只表示结构被撼动的年份','经典格局']) {
    assert.ok(bundle.includes(old), `bundle 丢历史哨兵 ${old}`);
  }
});
