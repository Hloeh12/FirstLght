import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {westDignitySummary,ziweiBrightnessSummary} from '../src/dignity-summary.mjs';
import {analyze} from '../src/analysis.mjs';
import {ziweiChart} from '../src/ziwei.mjs';

test('西占四档计数与中性显式区分',()=>{
 const s=westDignitySummary({planets:[
  {name:'太阳',dignity:'入庙'},{name:'月亮',dignity:'旺相'},
  {name:'火星',dignity:'入弱'},{name:'金星',dignity:'落陷'},
  {name:'水星',dignity:'中性'}
 ],chartRuler:{planet:'太阳',sign:'狮子座',house:1,dignity:'入庙',ascendantSign:'狮子座'}});
 assert.equal(s.total,5);
 assert.deepEqual(s.counts,{入庙:1,旺相:1,入弱:1,落陷:1});
 assert.equal(s.neutral,1);
 assert.equal(s.modernOnly,0);
 assert.equal(s.ruler.dignity,'入庙');
 assert.equal(s.ruler.sign,'狮子座','命主星状态须取其所在星座，不是上升星座');
});

test('外行星只有庙弱两档，不当成数据缺失',()=>{
 const s=westDignitySummary({planets:[
  {name:'天王星',dignity:'入庙',dignitySystem:'modern-domicile-only'},
  {name:'海王星',dignity:'中性',dignitySystem:'modern-domicile-only'},
  {name:'冥王星',dignity:'入弱',dignitySystem:'modern-domicile-only'}
 ]});
 assert.equal(s.modernOnly,3);
 assert.equal(s.counts.旺相,0);
 assert.equal(s.counts.落陷,0);
 assert.match(s.basis,/不是缺数据/);
});

test('汇总不含评分与吉凶判断',()=>{
 const s=westDignitySummary({planets:[{name:'太阳',dignity:'入庙'}]});
 const blob=JSON.stringify(s);
 assert(!/score|totalScore|"grade"/.test(blob));
 assert.match(s.notice,/不作吉凶预测/);
});

test('真实西占分析输出可汇总且账目自洽',()=>{
 const w={planets:[{name:'太阳',sign:'狮子座',house:1},{name:'月亮',sign:'金牛座',house:10}],aspects:[],asc:{sign:'狮子座'}};
 const s=westDignitySummary(analyze(w));
 assert.equal(s.total,2);
 assert.equal(Object.values(s.counts).reduce((a,b)=>a+b,0)+s.neutral,s.total);
});

test('紫微十四主星亮度分布完整且标明来源',()=>{
 const z=ziweiChart({dateStr:'2000-08-16',timeIndex:6,gender:'女'});
 const s=ziweiBrightnessSummary(z);
 assert.equal(s.total,14);
 assert.equal(s.covered+s.unrated,14);
 assert.equal(Object.keys(s.counts).length,7);
 assert.equal(Object.values(s.counts).reduce((a,b)=>a+b,0),s.covered);
 assert.match(s.source,/QS/);
 assert.match(s.notice,/不据此判吉凶/);
});

test('两处盘面与样式已接入汇总条',async()=>{
 const west=await readFile(new URL('../assets/console/western.js',import.meta.url),'utf8');
 const zi=await readFile(new URL('../assets/console/ziwei.js',import.meta.url),'utf8');
 const css=await readFile(new URL('../assets/console/design.css',import.meta.url),'utf8');
 assert.match(west,/dignityStrip\(display\.analysis\)/);
 assert.match(zi,/brightnessStrip\(z\)/);
 assert.match(css,/\.dignity-strip/);
 assert.match(css,/body\.dark/);
});
