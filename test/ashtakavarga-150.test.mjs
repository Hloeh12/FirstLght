import test from 'node:test';
import assert from 'node:assert/strict';
import {ashtakavarga,bhavDetail,kakshaIndex,kakshaRange,KAKSHA_LORDS,KAKSHA_SPAN,KAKSHA_ZH,SAV_TOTAL,FIXED_TOTAL} from '../src/ashtakavarga.mjs';
import {vedicPro} from '../src/vedic-pro.mjs';

const CITY={lat:39.9042,lon:116.4074,tz:8};
const birth={Y:1990,M:6,D:15,h:6,mi:30,city:CITY,calendar:'solar'};
const v=vedicPro({birth,at:'2026-11-30T05:00:00.000Z'});
const a=v.ashtakavarga;

test('归并后逐宫贡献者之和必须等于该宫 SAV——拆得开才叫归并', () => {
  assert.equal(a.total,SAV_TOTAL);
  for(const h of a.byHouse){
    const sum=h.contributors.reduce((t,c)=>t+c.points,0);
    assert.equal(sum,h.points,`第${h.house}宫贡献者之和 ${sum} ≠ SAV ${h.points}`);
    // 贡献者按分数降序，且不含 0 分项（0 分不是「贡献」）
    for(let i=1;i<h.contributors.length;i++)
      assert(h.contributors[i-1].points>=h.contributors[i].points,'贡献者须降序');
    for(const c of h.contributors)assert(c.points>0,'0 分不该进贡献者列表');
    assert.equal(h.top?.key,h.contributors[0]?.key,'top 须为首位贡献者');
  }
});

test('perSign 明细与 bav 总数逐格互证——Kaksha 判据只能建在明细层', () => {
  for(const r of a.rows){
    assert.equal(r.perSign.length,12);
    for(let i=0;i<12;i++){
      assert.equal(r.perSign[i].length,r.bav[i],`${r.name} 星座${i}: 明细 ${r.perSign[i].length} ≠ bav ${r.bav[i]}`);
      assert.equal(new Set(r.perSign[i]).size,r.perSign[i].length,'同一给予者不得重复记分');
    }
    assert.equal(r.total,FIXED_TOTAL[r.key],`${r.name} 总分须吻合 BPHS 校验位`);
  }
  // bhavDetail 与 ashtakavarga().rows 同源，不能各算一套
  const direct=bhavDetail({lagnaIndex:v.lagnaIndex,planets:v.planets},'jupiter');
  const row=a.rows.find(r=>r.key==='jupiter');
  assert.deepEqual(direct.bav,row.bav);
  assert.deepEqual(direct.perSign,row.perSign);
});

test('Kaksha 分段：8 段各 3.75°，边界归属向右闭合', () => {
  assert.equal(KAKSHA_LORDS.length,8);
  assert.equal(KAKSHA_LORDS[0],'saturn','BPHS 次序以土星起');
  assert.deepEqual(KAKSHA_LORDS,['saturn','jupiter','mars','sun','venus','mercury','moon','lagna']);
  assert.equal(Math.round(KAKSHA_SPAN*1000)/1000,3.75);
  const cases=[[0,0],[3.7499,0],[3.75,1],[7.5,2],[11.25,3],[22.5,6],[29.9999,7],[30,0],[-0.0001,7],[359.99,7],[363.75,1]];
  for(const [lon,want] of cases)assert.equal(kakshaIndex(lon),want,`${lon}° 应落第 ${want+1} 段`);
  assert.equal(kakshaIndex(NaN),null);
  for(let i=0;i<8;i++){
    const r=kakshaRange(i);
    assert.equal(r.from,i*3.75);
    assert.equal(r.to,(i+1)*3.75);
  }
  assert.deepEqual(kakshaRange(9),kakshaRange(7),'越界须夹到第 8 段');
});

test('本命 Kaksha 判据与 BAV 明细严格互证（逐曜、双向）', () => {
  assert.equal(a.kaksha.natal.length,7);
  for(const k of a.kaksha.natal){
    const row=a.rows.find(r=>r.key===k.key);
    const expect=(row.perSign[k.signIndex]||[]).includes(k.lordKey);
    assert.equal(k.hasBindu,expect,`${k.name} 第${k.index+1}段 判定与明细不符`);
    assert.equal(k.lordName,KAKSHA_ZH[k.lordKey]);
    assert.equal(k.bavAtSign,row.bav[k.signIndex]);
    // 段主必须与「取到的段」一致，否则整条判据都建在错的段上
    assert.equal(KAKSHA_LORDS[k.index],k.lordKey);
    const lon=v.planets.find(p=>p.key===k.key).sid;
    assert.equal(kakshaIndex(lon),k.index);
    assert(k.deg>=k.from&&k.deg<k.to,`${k.name} 度数须落在本段范围内`);
  }
});

test('行运 Kaksha：给出落本命宫、剩余度数与出段估算，且不靠幻想字段', () => {
  const t=a.kaksha.transit;
  assert.equal(t.length,7,'行运七曜须齐');
  for(const k of t){
    assert(k.natalHouse>=1&&k.natalHouse<=12,`${k.name} 落宫越界`);
    assert(k.remain>=0&&k.remain<3.75,`${k.name} 段内剩余 ${k.remain}° 越界`);
    // 逆行时剩余度须从段首算（deg−from），顺行从段末算（to−deg）——
    // 一律用 to−deg 会让逆行星的剩余度数是错的。
    const want=k.speed!=null&&k.speed<0?(k.deg-k.from):(k.to-k.deg);
    assert(Math.abs(k.remain-want)<0.011,`${k.name} 剩余度方向不对：${k.remain} vs ${want}`);
    if(k.daysLeft!=null&&k.speed&&Math.abs(k.speed)>=1e-4)
      assert(Math.abs(k.daysLeft-k.remain/Math.abs(k.speed))<=0.15,`${k.name} 出段天数与速度不自洽`);
  }
  assert(a.kaksha.withBindu<=t.length);
  assert.equal(a.kaksha.withBindu,t.filter(x=>x.hasBindu).length);
});

test('没有行运盘时 kaksha 只出本命段，不凭空造行运', () => {
  const bare=ashtakavarga({lagnaIndex:v.lagnaIndex,planets:v.planets});
  assert.equal(bare.valid,true);
  assert.equal(bare.kaksha.transit.length,0);
  assert.equal(bare.kaksha.withBindu,0);
  assert.equal(bare.kaksha.natal.length,7);
  // 无行运盘时本命段不得带出段天数（本命位置不会「走完」）
  for(const k of bare.kaksha.natal)assert.equal(k.daysLeft,undefined);
});

test('结构诊断只在两端说话：中间段不给结论，避免把「正常」写成一堆话', () => {
  const kinds=new Set(a.byHouse.map(h=>h.diag.kind));
  for(const h of a.byHouse){
    assert(['broad','narrow','even','thin','normal'].includes(h.diag.kind),'诊断类型越界: '+h.diag.kind);
    if(h.diag.kind==='normal')assert.equal(h.diag.text,'','normal 不应带文案');
    else assert(h.diag.text.length>0,'非 normal 须给出说明');
    // 首供占比恒在 (0,1]，且等于首位贡献者 / SAV
    assert(h.diag.share>0&&h.diag.share<=1,'首供占比越界');
    assert(Math.abs(h.diag.share-h.top.points/h.points)<0.011);
  }
  assert(kinds.size>=1);
});

test('成文报告里八分点章含归并与 Kaksha 两张表，读数与盘面一致', async () => {
  const {buildVedicDeepReport}=await import('../www/js/deep-vedic.js');
  const r=buildVedicDeepReport(v);
  const sec=r.sections.find(s=>s.title.includes('Ashtakavarga'));
  assert(sec,'须有 Ashtakavarga 章（不新增章节，避免章节数漂移）');
  assert.match(sec.html,/主要支撑/,'SAV 表须给出 bindu 来源');
  assert.match(sec.html,/rpt-kaksha/,'须有 Kaksha 表');
  assert.match(sec.html,/第 \d+ 段 · (土星|木星|火星|太阳|金星|水星|月亮|上升)/,'须标出段与段主');
  assert.match(sec.html,/有分|无分/,'须给分段判定');
  const joined=sec.lines.join('\n');
  assert.match(joined,/Kaksha 回答/,'正文须解释三张表各答什么');
  assert.match(joined,/不是判定此段出事/,'须写明无分不等于凶');
  assert.match(joined,/Prastara|校验位/,'口径边界仍须披露');
});
