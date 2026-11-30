/* v1.6.0：八字神煞断语覆盖。
 * 引擎 gods() 会算出 25 个神煞，此前词典只收了 12 个，其余点开只有通用兜底文案；
 * 天德贵人/月德贵人与词典键「天德/月德」不一致，同样是兜底。
 * 本测试从引擎源码提取真实的 shensha.add('…') 名单，逐个要求结构化详解。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {DICTIONARY} from '../assets/console/dictionary-data.js';
import {MORE_DICTIONARY} from '../assets/console/dictionary-more.js';
import {termCard} from '../assets/console/term-card.js';

const ALL={...DICTIONARY,...MORE_DICTIONARY};
const src=await readFile(new URL('../src/bazi-pro.mjs',import.meta.url),'utf8');
// 名单按 gods() 逐条核对（2026-11-30）：表驱动 10 个 + add() 字面量 15 个。
// 正则自动提取会把三合局「申子辰」和地支值「丑未」误当神煞，脆弱且难读，
// 因此显式列名单，再逐条验证它们确实出现在 gods() 里——引擎新增神煞时此处需同步维护。
const gods=src.slice(src.indexOf('function gods('),src.indexOf('const lifecycle='));
const NAMES=['天乙贵人','太极贵人','文昌','驿马','咸池桃花','华盖','劫煞','将星','灾煞','亡神',
 '羊刃','天医','孤辰','寡宿','红鸾','天喜','天罗','地网','金舆','魁罡','十恶大败',
 '天德贵人','月德贵人','学堂','词馆'];

test('引擎实际命中的神煞名单须完整可提取',()=>{
 assert.ok(NAMES.length>=20,`实际神煞数 ${NAMES.length} 异常`);
 for(const n of NAMES)assert.ok(gods.includes(n),`引擎源码里找不到 ${n}`);
 for(const n of ['天乙贵人','文昌','驿马','华盖','羊刃','孤辰','寡宿','红鸾','天喜','金舆','魁罡','学堂','词馆','天医','天德贵人','月德贵人'])
  assert.ok(NAMES.includes(n),`引擎名单漏了 ${n}`);
});

test('每一个可命中的神煞都须有专属详解，不得落到兜底文案',()=>{
 for(const n of NAMES){
  const html=termCard(n);
  assert.doesNotMatch(html,/这是传统术数的辅助标记/,`${n} 落到通用兜底文案`);
  assert.match(html,/tc-nature/,`${n} 缺性质说明`);
  assert.match(html,/为喜用时/,`${n} 缺「为喜用时」分栏`);
  assert.match(html,/为忌偏时/,`${n} 缺「为忌偏时」分栏`);
 }
});

test('新增神煞词条结构完整，出处只描述查法不伪造古籍引文',()=>{
 const added=['将星','亡神','灾煞','孤辰','寡宿','红鸾','天喜','天罗','地网','金舆','魁罡','十恶大败','学堂','词馆','天医'];
 for(const n of added){
  const e=DICTIONARY[n];
  assert.ok(e,`词典缺 ${n}`);
  for(const k of ['title','origin','nature','pros','cons','advice'])
   assert.ok(typeof e[k]==='string'&&e[k].length>4,`${n}.${k} 内容不足`);
  assert.ok(['吉神','凶煞','神煞'].includes(e.category),`${n}.category 分类非法`);
  assert.match(e.origin,/传统|子平|歌诀|查法/,`${n} 出处须标明口径来源`);
 }
});

test('神煞断语不得作绝对吉凶判决',()=>{
 for(const n of NAMES){
  const key=ALL[n]?n:(n==='天德贵人'?'天德':n==='月德贵人'?'月德':null);
  if(!key)continue;
  const e=ALL[key],blob=[e.pros,e.cons,e.advice].join('');
  for(const bad of ['必凶','必吉','必定离婚','一定会','必然发财'])
   assert.doesNotMatch(blob,new RegExp(bad),`${n} 出现绝对断语「${bad}」`);
 }
});

test('八字网格里可点的神煞钩子仍在，重打包产物须含新词条',async()=>{
 const bazi=await readFile(new URL('../assets/console/bazi.js',import.meta.url),'utf8');
 const ui=await readFile(new URL('../assets/console/ui.js',import.meta.url),'utf8');
 assert.match(bazi,/term\(x,/,'八字神煞须仍走 term() 可点入口');
 assert.match(ui,/data-term=/,'term() 须生成 data-term 钩子');
 const bundle=await readFile(new URL('../js/console.js',import.meta.url),'utf8');
 for(const n of ['将星','天医','魁罡','天德贵人'])
  assert.ok(bundle.includes(n),`打包产物缺 ${n}`);
});
