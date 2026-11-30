// v1.1.0：童限三补（八字小运 / 紫微小限 / 印占细运）+ 报告目录自动生成 + 古法接线
import test from 'node:test';
import assert from 'node:assert/strict';
import {baziPro} from '../src/bazi-pro.mjs';
import {ziweiChart} from '../src/ziwei.mjs';
import {vedicPro} from '../src/vedic-pro.mjs';
import {westernPro} from '../src/western-pro.mjs';
import {buildBaziDeepReport} from '../www/js/deep-bazi.js';
import {buildZiweiDeepReport} from '../www/js/deep-ziwei.js';
import {buildVedicDeepReport} from '../www/js/deep-vedic.js';
import {buildWesternDeepReport} from '../www/js/deep-west.js';
import {chapterLead} from '../assets/console/full-report.js';

const BIRTH={Y:1998,M:11,D:21,h:0,mi:2,gender:'男',city:{label:'西安',lat:34.34,lon:108.94,tz:8},calendar:'solar'};
const birth=(g)=>({...BIRTH,gender:g});

test('八字小运：一岁起时柱，男顺女逆，行至交运之年',()=>{
 const m=baziPro({birth:birth('男')}), f=baziPro({birth:birth('女')});
 const hour=m.pillars[3], hourGZ=hour.stem+hour.branch;
 assert.ok(m.minorLuck.length>=1,'须输出小运');
 assert.equal(m.minorLuck[0].gz,hourGZ,'一岁小运即本命时柱');
 assert.equal(m.minorLuck[0].year,1998,'一岁对应出生当年');
 // 男顺：六十甲子进一位 → 庚子之后为辛丑
 assert.equal(m.minorLuck[1].gz,'辛丑');
 // 女逆：退一位 → 庚子之前为己亥
 assert.equal(f.minorLuck[1].gz,'己亥');
 // 长度＝起运前的年数（起运 5.56 岁 → 1–5 岁共 5 位），不超过 12
 const until=Math.max(1,Math.min(12,Math.ceil(m.cycles[0].exactAge)-1));
 assert.equal(m.minorLuck.length,until);
 for(let i=1;i<m.minorLuck.length;i++)assert.equal(m.minorLuck[i].age,m.minorLuck[i-1].age+1,'年龄须连续');
});

test('紫微小限：一岁在命宫，十二年一轮，男顺女逆',()=>{
 const m=ziweiChart({dateStr:'1998-11-21',timeIndex:0,gender:'男',astroType:'heaven'});
 const f=ziweiChart({dateStr:'1998-11-21',timeIndex:0,gender:'女',astroType:'heaven'});
 assert.equal(m.minorLimits.length,120);
 assert.equal(m.minorLimits[0].palace,'命宫','一岁落命宫');
 assert.equal(m.minorLimits[12].palace,'命宫','十三岁回到命宫（十二岁一轮）');
 assert.equal(m.minorLimits[0].year,1998);
 // 相邻两年必落相邻宫位，且男女方向相反
 const b=n=>((n%12)+12)%12;
 assert.equal(b(m.minorLimits[1].branch-m.minorLimits[0].branch),1,'男顺行');
 assert.equal(b(f.minorLimits[1].branch-f.minorLimits[0].branch),11,'女逆行');
 // 小限宫必是本盘十二宫之一，且带主星字段
 for(const x of m.minorLimits.slice(0,24)){
  assert.ok(m.palaces.some(p=>p.branch===x.branch),'小限宫须存在');
  assert.ok(Array.isArray(x.majors));
 }
});

test('童限：边界取第一部大限的起限年龄减一',()=>{
 const c=ziweiChart({dateStr:'1998-11-21',timeIndex:0,gender:'男',astroType:'heaven'});
 const first=c.decades[0].ageRange[0];
 if(first<=1){assert.equal(c.childhood.untilAge,0);}
 else{
  assert.equal(c.childhood.untilAge,first-1);
  assert.match(c.childhood.note,/童限/);
  assert.ok(c.childhood.note.includes(String(first)));
 }
});

test('深度报告：紫微新增小限章，逐岁列出宫位与主星',()=>{
 const c=ziweiChart({dateStr:'1998-11-21',timeIndex:0,gender:'男',astroType:'heaven'});
 const rep=buildZiweiDeepReport(c,null);
 const sec=rep.sections.find(s=>s.title.includes('小限'));
 assert.ok(sec,'须有小限章');
 assert.match(sec.html,/小限宫/);
 const rows=(sec.html.match(/<tr/g)||[]).length;
 assert.equal(rows,11,'表头 1 行 + 当前大限十年 10 行');
 assert.ok(rep.glossary['小限']&&rep.glossary['童限'],'术语须入词典');
});

test('印占细运：当前小运内切九段，日期首尾相接且含当前标记',()=>{
 const v=vedicPro({birth:birth('男')});
 const rep=buildVedicDeepReport(v);
 const sec=rep.sections.find(s=>s.title.includes('小运细分'));
 assert.match(sec.html,/Pratyantar/,'须出现细运层');
 // 取「细运」小标题之后的列表本体：标题行自带「（起 至 止）」日期，会把连续性断言多算一段
 const block=((sec.html.split('细运 Pratyantar')[1]||'').split('<ul class="rpt-list">')[1]||'').split('</ul></li>')[0];
 assert.equal((block.match(/<li/g)||[]).length,9,'细运须九段');
 assert.match(block,/当前细运/,'须标出当下所在段');
 // 日期连续性：第 n 段结束＝第 n+1 段开始
 const dates=[...block.matchAll(/(\d{4}-\d{2}-\d{2}) 至 (\d{4}-\d{2}-\d{2})/g)];
 assert.equal(dates.length,9);
 for(let i=1;i<dates.length;i++)assert.equal(dates[i][1],dates[i-1][2],'细运日期须首尾相接');
});

test('古法参看：八字报告接入五部古籍，出据且不臆造',()=>{
 const r=baziPro({birth:birth('男')});
 const rep=buildBaziDeepReport(r);
 const sec=rep.sections.find(s=>s.title.includes('古法'));
 assert.ok(sec,'须有古法章');
 const text=sec.lines.join('');
 for(const book of ['子平真诠','滴天髓','穷通宝鉴','渊海子平','三命通会'])assert.ok(text.includes(book),`须引${book}`);
 assert.ok(sec.lines.length>=15,'五部并参，篇幅不可敷衍');
 assert.match(text,/古法旁参/,'须声明与前面各章的关系');
 // lines 必须纯文本（渲染层会转义）
 for(const l of sec.lines)assert.ok(!/<[a-z][^>]*>/i.test(l),'lines 不得含标签');
});

test('报告导语：章数与章名由 sections 生成，四体系一致',()=>{
 const r={bazi:baziPro({birth:birth('男')}),vedic:vedicPro({birth:birth('男')})};
 const w=westernPro({birth:birth('男')});
 const z=ziweiChart({dateStr:'1998-11-21',timeIndex:0,gender:'男',astroType:'heaven'});
 const reps={
  bazi:buildBaziDeepReport(r.bazi),
  ziwei:buildZiweiDeepReport(z,null),
  vedic:buildVedicDeepReport(r.vedic),
  west:buildWesternDeepReport(w)
 };
 const CN=['零','一','二','三','四','五','六','七','八','九','十','十一','十二','十三','十四','十五','十六','十七','十八','十九','二十'];
 for(const [k,rep] of Object.entries(reps)){
  const lead=chapterLead(rep);
  assert.ok(lead.startsWith(`全文${CN[rep.sections.length]}章：`),`${k} 章数须与实际一致（${rep.sections.length}）`);
  const names=lead.slice(lead.indexOf('章：')+2).split('、');
  assert.equal(names.length,rep.sections.length,`${k} 章名数量须等于章节数`);
  for(const n of names)assert.ok(!/^[一二三四五六七八九十]+[附b]?、/.test(n),'章名须去掉序号');
 }
});
