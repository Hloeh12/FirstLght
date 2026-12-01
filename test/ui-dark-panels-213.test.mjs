import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const violet=read('assets/console/liquid-violet.css');
const releases=read('assets/console/releases.js');

test('默认墨色：body 的 !important 深墨必须被 body.dark 同级压回',()=>{
 // design.css: body{color:#17141f!important}；没有这条，六爻等未单独设色的页面整页深字。
 assert.match(violet,/body\.dark\{color:#ece7f1!important\}/,'暗色默认墨色未覆盖');
});

test('深度报告：顶部栏、导语、速览卡与要点在暗色下必须是深底浅字',()=>{
 assert.match(violet,/body\.dark #reportSheet \.rpt-topbar\{[\s\S]*?background:rgba\(34,27,48,\.96\)!important/,'报告顶部栏仍是浅底');
 assert.match(violet,/body\.dark #reportSheet \.rpt-lead\{[\s\S]*?color:#d8d2e8!important/,'报告导语仍是浅底浅字');
 assert.match(violet,/body\.dark #reportSheet \.rpt-brief\{[\s\S]*?background:linear-gradient\(158deg,rgba\(46,38,60,\.96\)/,'速览卡仍是白底');
 assert.match(violet,/body\.dark #reportSheet \.rpt-point-t\{color:#e9e3f6!important\}/,'速览要点正文未提亮');
});

test('洞见：系统切换条与六维折叠卡在暗色下不能保留白底',()=>{
 assert.match(violet,/body\.dark #screen \.insight-system-tabs\{[\s\S]*?background:rgba\(46,38,60,\.90\)!important/,'洞见体系切换条仍是浅底');
 assert.match(violet,/body\.dark #screen \.is-dims\{[\s\S]*?background:rgba\(46,38,60,\.92\)!important/,'六维卡仍是白底');
 assert.match(violet,/body\.dark #screen \.is-dim-title\{color:#e6d0ff!important\}/,'六维标题仍是深紫');
 assert.match(violet,/body\.dark #screen \.is-dim-text p\{color:#cbc2d6!important\}/,'六维正文仍是浅灰压白底');
});

test('择日：日卡、摘要、时辰格与标签均按深底浅字收口',()=>{
 for(const [label,re] of [
  ['日卡',/body\.dark #screen \.cal-day\{[\s\S]*?background:linear-gradient\(155deg/],
  ['摘要',/body\.dark #screen \.cal-summary\{[\s\S]*?background:linear-gradient\(135deg/],
  ['基准条',/body\.dark #screen \.cal-basis\{[\s\S]*?background:rgba\(46,38,60,\.92\)!important/],
  ['时辰格',/body\.dark #screen \.cal-hour\{[\s\S]*?background:rgba\(255,255,255,\.06\)!important/],
 ])assert.match(violet,re,`择日${label}仍是浅底`);
 assert.match(violet,/body\.dark #screen \.cal-date b\{color:#eee9fb!important\}/,'日期数字未提亮');
 assert.match(violet,/body\.dark #screen \.cal-gz b\{color:#d8b4ff!important\}/,'干支未提亮');
});

test('六爻 / 合盘 / 出生资料：同根因页面的可读性守门',()=>{
 assert.match(violet,/body\.dark #screen \.liuyao-view\{color:#e9e3f6!important\}/,'六爻正文仍是深墨');
 assert.match(violet,/body\.dark #screen \.liuyao-view td\{[\s\S]*?color:#e9e3f6!important/,'六爻表格单元仍是深字');
 assert.match(violet,/body\.dark #screen \.pair-main-tabs button\[aria-selected=true\]\{[\s\S]*?color:#fff!important/,'合盘选中页签仍是白字浅底');
 assert.match(violet,/body\.dark #birthForm label>output\{[\s\S]*?background:#1e1a2e!important/,'出生日期/时刻仍是白底输入框');
});

test('版本面板不再出现 undefined：发布记录用 at/date 兼容读取',()=>{
 assert.match(releases,/String\(entry\?\.at\|\|entry\?\.date\|\|''\)/,'未兼容 at/date');
 assert.doesNotMatch(releases,/latest\.date/,'仍在读不存在的 latest.date');
 assert.doesNotMatch(releases,/entry\.date/,'仍在读不存在的 entry.date');
 assert.match(releases,/本次更新\$\{latest\.title\?/,'标题缺失时仍会渲染 undefined');
});
