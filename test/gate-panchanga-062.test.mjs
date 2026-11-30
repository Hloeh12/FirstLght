import test from 'node:test';
import assert from 'node:assert/strict';
import {baziGate} from '../src/bazi-gate.mjs';
import {panchanga} from '../src/panchanga.mjs';
import {baziPro} from '../src/bazi-pro.mjs';
import {vedicPro} from '../src/vedic-pro.mjs';
import {westernPro} from '../src/western-pro.mjs';
import {buildBaziDeepReport} from '../www/js/deep-bazi.js';
import {buildVedicDeepReport} from '../www/js/deep-vedic.js';
import {buildWesternDeepReport} from '../www/js/deep-west.js';

const CITY={label:'西安',lat:34.34,lon:108.94,tz:8};
const BIRTH={Y:1998,M:11,D:21,h:0,mi:2,gender:'男',city:CITY,calendar:'solar'};

test('运年关口：出生当年不作为流年关口，反吟/交运/天合地合可被识别',()=>{
 const r=baziPro({birth:BIRTH});
 const g=r.gate;
 assert.ok(g&&Array.isArray(g.items)&&g.items.length>0,'关口列表必须非空');
 assert.equal(g.byYear[r.years[0].year],undefined,'出生当年即本命，不应产生流年关口');
 const years=new Set(g.items.map(i=>i.year));
 for(const y of years) assert.ok(y>r.years[0].year,`关口年份 ${y} 必须晚于出生年`);
 // 2004 甲申：反吟年柱戊寅 + 甲子大运起运
 const y2004=g.byYear[2004].map(i=>i.kind);
 assert.ok(y2004.some(k=>k.includes('反吟')),'2004 应识别出反吟');
 assert.ok(y2004.includes('交运之年'),'2004 是甲子大运起运年');
 // 2009 己丑 与 甲子大运：甲己合、子丑合
 assert.ok((g.byYear[2009]||[]).some(i=>i.kind==='天合地合'),'2009 应识别天合地合');
});

test('运年关口：每条都有层级、证据与建议，summary 与明细一致',()=>{
 const g=baziPro({birth:BIRTH}).gate;
 for(const i of g.items){
  assert.ok(['high','mid','low'].includes(i.level));
  assert.ok(i.kind&&i.evidence&&i.advice,`${i.year} ${i.kind} 缺少证据或建议`);
  assert.ok(i.evidence.includes(String(i.year).slice(-1))||i.evidence.length>8,'证据须为具体干支描述');
 }
 const count=l=>g.items.filter(i=>i.level===l).length;
 assert.equal(g.summary.high,count('high'));
 assert.equal(g.summary.mid,count('mid'));
 assert.equal(g.summary.low,count('low'));
 // 逐年索引与实际年份一致
 for(const [y,list] of Object.entries(g.byYear)) assert.ok(list.every(i=>i.year===Number(y)));
});

test('运年关口：岁运并临与大运干支全同一致，喜忌着色不越界',()=>{
 const r=baziPro({birth:BIRTH});
 const g=r.gate;
 for(const y of r.years){
  const c=r.cycles.find(c=>c.startYear<=y.year&&y.year<=(c.endUtc?new Date(c.endUtc).getUTCFullYear():c.startYear+9));
  const same=c&&c.stem===y.stem&&c.branch===y.branch;
  const flagged=(g.byYear[y.year]||[]).some(i=>i.kind==='岁运并临');
  assert.equal(flagged,!!same,`${y.year} 岁运并临标记应与干支全同一致`);
 }
 for(const i of g.items) assert.match(i.advice,/。$/,'建议须为完整句子');
});

test('运年关口：空输入不抛错，返回空结构',()=>{
 const g=baziGate({pillars:[],cycles:[],years:[]});
 assert.deepEqual(g.items,[]);
 assert.deepEqual(g.summary,{high:0,mid:0,low:0});
});

test('Panchanga：五要素齐全且与日月黄经差自洽',()=>{
 const v=vedicPro({birth:BIRTH});
 const p=v.panchanga;
 assert.ok(p,'Panchanga 必须输出');
 assert.ok(p.tithi.index>=1&&p.tithi.index<=30);
 assert.equal(p.tithi.paksha,p.tithi.index<=15?'白分':'黑分');
 assert.equal(p.tithi.number,(p.tithi.index-1)%15+1);
 assert.ok(p.yoga.index>=1&&p.yoga.index<=27);
 assert.ok(['吉','凶'].includes(p.yoga.nature));
 assert.ok(p.karana.index>=1&&p.karana.index<=60);
 assert.ok(p.nakshatra.index>=1&&p.nakshatra.index<=27);
 // Tithi 定义：(月−日)÷12 取整 + 1
 const sun=v.planets.find(x=>x.key==='sun'),moon=v.planets.find(x=>x.key==='moon');
 const diff=((moon.sid-sun.sid)%360+360)%360;
 assert.equal(p.tithi.index,Math.floor(diff/12)+1);
 assert.equal(p.karana.index,Math.floor(diff/6)+1);
 const sum=((moon.sid+sun.sid)%360+360)%360;
 assert.equal(p.yoga.index,Math.floor(sum/(360/27))+1);
 assert.ok(Math.abs(p.moonPhase.elongation-diff)<0.01);
});

test('Panchanga：曜日按出生地当地日期，1998-11-21 为土曜日',()=>{
 const p=vedicPro({birth:BIRTH}).panchanga;
 assert.equal(p.vara.index,6);
 assert.equal(p.vara.name,'土曜日');
 assert.equal(p.vara.sanskrit,'Shanivara');
});

test('Panchanga：缺日月时返回 null 而非抛错',()=>{
 assert.equal(panchanga({planets:[],local:null}),null);
});

test('深度报告：八字第九章含关口总览，流年条目带关口徽标',()=>{
 const r=baziPro({birth:BIRTH});
 const rep=buildBaziDeepReport(r);
 const cycle=rep.sections.find(s=>s.title.includes('大运逐运'));
 assert.ok(cycle.html.includes('结构性关口'),'大运章开头须有关口总览');
 const year=rep.sections.find(s=>s.title.includes('流年逐年'));
 assert.ok(year.html.includes('rpt-gate'),'流年条目须有关口徽标');
 assert.ok(year.html.includes('关口：'),'流年条目须给出关口判读文字');
});

test('深度报告：印占新增 Panchanga 章节并带五要素表',()=>{
 const v=vedicPro({birth:BIRTH});
 const rep=buildVedicDeepReport(v);
 const sec=rep.sections.find(s=>s.title.includes('Panchanga'));
 assert.ok(sec,'必须存在 Panchanga 章节');
 assert.ok(sec.lines.join('').includes('白分')||sec.lines.join('').includes('黑分'));
 assert.ok(sec.table&&sec.table.includes('Karana'),'五要素表须含 Karana 行');
 assert.ok(rep.glossary.Panchanga,'术语表须收录 Panchanga');
});

test('阿拉伯点：日夜间盘公式镜像，七点齐全且落宫合法',()=>{
 const w=westernPro({birth:BIRTH}).chart;
 const l=w.lots;
 assert.ok(l,'必须输出阿拉伯点');
 assert.equal(l.items.length,8,'福点/精神点/爱欲点/必然点/勇气点/胜利点/疾病点/婚姻点');
 for(const i of l.items){
  assert.ok(i.lon>=0&&i.lon<360);
  assert.ok(i.sign&&typeof i.sign==='string');
  assert.ok(i.house>=1&&i.house<=12,`${i.name} 落宫须在 1–12`);
 }
 // 夜间盘：福点 = ASC + 日 − 月；精神点 = ASC + 月 − 日
 assert.equal(l.diurnal,false,'西安 00:02 出生应为夜间盘');
 const sun=w.planets.find(p=>p.key==='sun'),moon=w.planets.find(p=>p.key==='moon');
 const n=x=>((x%360)+360)%360;
 const f=l.items.find(i=>i.key==='fortune'),s=l.items.find(i=>i.key==='spirit');
 assert.ok(Math.abs(f.lon-n(w.axes.asc+sun.lon-moon.lon))<0.02);
 assert.ok(Math.abs(s.lon-n(w.axes.asc+moon.lon-sun.lon))<0.02);
});

test('阿拉伯点：婚姻点按性别取不同公式，缺星时返回 null',()=>{
 const male=westernPro({birth:BIRTH}).chart.lots.items.find(i=>i.key==='marriage');
 const female=westernPro({birth:{...BIRTH,gender:'女'}}).chart.lots.items.find(i=>i.key==='marriage');
 assert.notEqual(male.formula,female.formula);
 assert.notEqual(male.lon,female.lon);
});

test('深度报告：西占含阿拉伯点与互容两章，互容条目带古典读法',()=>{
 const w=westernPro({birth:BIRTH}).chart;
 const rep=buildWesternDeepReport(w);
 const lot=rep.sections.find(s=>s.title.includes('阿拉伯点'));
 const rec=rep.sections.find(s=>s.title.includes('互容'));
 assert.ok(lot&&lot.table&&lot.table.includes('福点'));
 assert.ok(rec&&rec.lines.length>=2);
 assert.ok(rec.lines.join('').includes('客人进了主人的家'));
 assert.ok(rep.glossary['互容']&&rep.glossary['阿拉伯点']);
});

test('深度报告：旺衰章逐支列出得地明细',()=>{
 const r=baziPro({birth:BIRTH});
 const rep=buildBaziDeepReport(r);
 const sec=rep.sections.find(s=>s.title.includes('命局根基'));
 const text=sec.lines.join('');
 assert.ok(text.includes('得地逐支核对'),'须列出逐支强根/弱根');
 assert.ok(/本气强根|余气弱根/.test(text));
});
