import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const liquid=read('assets/console/liquid.css');
const violet=read('assets/console/liquid-violet.css');
const design=read('assets/console/design.css');

test('紫微盘面不再被 clamp 撑出底部缺口：内容自适应',()=>{
 const m=liquid.match(/#screen \.zi-board\{([^}]*grid-auto-rows:minmax\(118px,auto\)[^}]*)\}/);
 assert.ok(m,'找不到 #screen .zi-board 规则');
 assert.match(m[1],/min-height:0!important/,'盘面最小高度未清零');
 assert.doesNotMatch(m[1],/min-height:clamp\(/,'高视口下会留下死白');
 assert.match(m[1],/grid-auto-rows:minmax\(118px,auto\)!important/,'宫格行高必须按内容自适应');
 assert.match(m[1],/align-content:start!important/,'行仍从顶部排布');
});

test('显式 body.dark 不依赖系统偏好：暗色修复必须由 body.dark 触发',()=>{
 // xy:appearance='dark' 只打 body.dark；写在 @media(prefers-color-scheme:dark) 里的修复
 // 在浅色系统的 iOS 上完全不生效，这正是本轮「深色看不清」的根因。
 assert.match(violet,/body\.dark #moduleSheet \.dialog-content\{[\s\S]*?background:[^;]*!important/,'模块面板未改深底');
 assert.match(violet,/body\.dark #moduleSheet \.mod-group h4\{color:#c3aef0!important\}/,'模块分组标题对比度不足');
 assert.match(violet,/body\.dark #moduleSheet \.mod-name\{color:#e2dbf2!important\}/,'模块瓦片文字对比度不足');
 assert.match(violet,/body\.dark #configSheet \.cfg-value,\s*body\.dark #configSheet \.cfg-side\{color:#d2c9e8!important\}/,'配置取值仍是不可读的深灰');
 assert.match(violet,/body\.dark #caseDrawer\{[\s\S]*?rgba\(34,27,48,\.995\)/,'案例抽屉仍透出底层图表');
 assert.match(violet,/body\.dark \.trend-block\{[\s\S]*?background:[^;]*!important/,'运势图表仍是白底');
 assert.match(violet,/body\.dark \.trend-head h3\{color:#eee9fb!important\}/,'图表标题未提亮');
 assert.match(violet,/body\.dark \.cm-seg b,[\s\S]*?body\.dark \.cm-foot\{color:#cfc6e6!important\}/,'大运索引文字未提亮');
 assert.match(violet,/body\.dark \.timeline \.time-row>strong\{color:#cfc6e6!important\}/,'左侧轨标签未提亮');
});

test('#screen p 的 ID 级 !important 必须用同级选择器压回',()=>{
 assert.match(design,/#screen p\{color:var\(--ink-secondary\)!important\}/,'前置条件变化，需重新评估优先级');
 assert.match(violet,/body\.dark #screen \.time-basis-note\{[\s\S]*?color:#d8d2e8!important/,'时间口径条仍是白底浅字');
 assert.match(violet,/body\.dark #screen \.trend-legend,\s*body\.dark #screen \.trend-cap\{color:#b8aecb!important\}/,'图例与说明未提亮');
});

test('配置行分隔线不是一摞胶囊，且保留 46px 触控高度',()=>{
 assert.match(violet,/#configSheet \.cfg-row\{border-radius:0!important\}/,'未清掉 999px 圆角');
 assert.match(violet,/#configSheet \.cfg-group\{margin-bottom:12px!important\}/,'未收紧分组间距');
 assert.match(design,/\.cfg-row\{[\s\S]*?min-height:46px!important/,'触控行高被压缩');
});
