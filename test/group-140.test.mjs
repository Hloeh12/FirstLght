import test from 'node:test';
import assert from 'node:assert/strict';
import {groupCompat,networkOf,triadsOf} from '../src/group.mjs';

/* v1.4.0：多人对照。核心不是「又出一种盘」，而是「不发明群体总分」——
 * 这里守的就是这条线：输出里不存在 total/score/percent 之类的合成量，
 * 只有两两方向 + 结构统计（边数、三角形态、缺项计数）。 */

const city={lat:31.23,lon:121.47,tz:8,tzName:'Asia/Shanghai',label:'上海'};
const city2={lat:30.36,lon:109.49,tz:8,tzName:'Asia/Shanghai',label:'恩施'};
const mk=(id,name,Y,M,D,h,mi,g,c=city)=>({id,name,birth:{Y,M,D,h,mi,gender:g,city:c,
 dateStr:`${Y}-${M}-${D}`,timeStr:`${String(h).padStart(2,'0')}:${String(mi).padStart(2,'0')}`}});

const people3=[mk('a','甲',1965,3,12,8,20,'男',city2),mk('b','乙',1968,9,2,14,10,'女',city2),mk('c','丙',1998,11,21,0,2,'男')];
let cache=null;
async function trio(){if(!cache)cache=groupCompat({people:people3});return cache;}

test('三人 → 三对，人数与对数自洽', async () => {
  const r=await trio();
  assert.equal(r.count,3);
  assert.equal(r.pairCount,3);
  assert.equal(r.pairs.length,3);
  // C(3,2)=3，且每对只出现一次
  const keys=new Set(r.pairs.map(p=>[p.i,p.j].sort().join('-')));
  assert.equal(keys.size,3);
});

test('输出里不存在任何合成的群体总分', async () => {
  const r=await trio();
  for(const bad of ['total','score','percent','overall','average'])
    assert.equal(bad in r,false,'群体层不应出现 '+bad+'：这是合成量的入口');
  for(const p of r.pairs){
    assert.equal('total' in p,false,'单对也不应有总分');
    assert.equal('weights' in p,false);
    // 八科分数只作为原生证据挂在 koota 上，不是跨对可比的总分
    assert.equal(typeof p.koota,'number');
  }
});

test('每对判定合法，且四维方向齐全', async () => {
  const r=await trio();
  const ok=['support','challenge','divergent','mixed','neutral','insufficient'];
  for(const p of r.pairs){
    assert(ok.includes(p.verdict),'非法判定: '+p.verdict);
    assert.equal(Object.keys(p.dims).sort().join(','),'bazi,vedic,west,ziwei');
    for(const d of Object.values(p.dims))
      assert(['support','mixed','challenge','unknown'].includes(d.verdict),'非法维度方向: '+d.verdict);
    // 共识计数必须与四维严格自洽，不能凭空多出一个助
    const s=Object.values(p.dims).filter(d=>d.verdict==='support').length;
    assert.equal(p.support,s,'助力计数与四维不一致');
  }
});

test('每人的边数等于可比对象数，四种方向加起来不丢边', async () => {
  const r=await trio();
  for(const n of r.network){
    assert.equal(n.peers,2,'三人时每人可比 2 人');
    assert.equal(n.support+n.challenge+n.divergent+n.flat,n.peers,'边数应守恒');
    assert(n.roleText.length>0);
  }
});

test('verdictTally 求和等于对数，headline 里的数字与之一致', async () => {
  const r=await trio();
  const sum=Object.values(r.verdictTally).reduce((a,b)=>a+b,0);
  assert.equal(sum,r.pairCount);
  for(const [k,n] of Object.entries(r.verdictTally)){
    if(!n)continue;
    const word={support:'助力',challenge:'耗散',divergent:'分歧',mixed:'两相抵消',neutral:'无明确方向',insufficient:'证据不足'}[k];
    assert(r.headline.includes(`${word} ${n} 对`),`headline 缺少「${word} ${n} 对」：${r.headline}`);
  }
});

test('方法说明明确否认「群体合盘」的存在', async () => {
  const r=await trio();
  assert(r.method.includes('没有传统意义上的「群体合盘」'));
  assert(r.method.includes('不合成总分')||r.method.includes('不合成'));
});

test('2 人时退化为单对，不产生三角', async () => {
  const r=groupCompat({people:people3.slice(0,2)});
  assert.equal(r.pairCount,1);
  assert.equal(r.triads.count,0);
  assert.equal(r.triads.items.length,0);
});

test('人数与重复校验', () => {
  assert.throws(()=>groupCompat({people:[people3[0]]}),/至少需要 2 个案例/);
  assert.throws(()=>groupCompat({people:[people3[0],people3[0]]}),/案例重复/);
  const seven=Array.from({length:7},(_,i)=>mk('x'+i,'人'+i,1990,1,1+i,10,0,'男'));
  assert.throws(()=>groupCompat({people:seven}),/最多对照 6 人/);
});

/* —— 结构判定用合成数据测，避免被真实星盘的方向分布掩盖 —— */
const P=(i,name)=>({i,id:'p'+i,name});
const E=(i,j,verdict)=>({i,j,aId:'p'+i,bId:'p'+j,verdict,a:'',b:''});

test('三角闭合：三条全助 → 三方同盟', () => {
  const t=triadsOf([P(0,'甲'),P(1,'乙'),P(2,'丙')],[E(0,1,'support'),E(1,2,'support'),E(0,2,'support')]);
  assert.equal(t.counts.allSupport,1);
  assert.equal(t.counts.bridge,0);
  assert.equal(t.items.length,1);
  assert.match(t.items[0].text,/两两皆判助力/);
});

test('三角闭合：两助一耗 → 夹心，中间人是两条助力的公共端点', () => {
  // 甲–乙 助、乙–丙 助、甲–丙 耗 → 乙 是中间人
  const t=triadsOf([P(0,'甲'),P(1,'乙'),P(2,'丙')],[E(0,1,'support'),E(1,2,'support'),E(0,2,'challenge')]);
  assert.equal(t.counts.bridge,1);
  assert.equal(t.items[0].middle,'乙');
  assert.match(t.items[0].text,/乙 与另两人皆判助力/);
});

test('三角闭合：一助两耗 → 孤立一角，孤立点是两条耗散的公共端点', () => {
  const t=triadsOf([P(0,'甲'),P(1,'乙'),P(2,'丙')],[E(0,1,'challenge'),E(1,2,'challenge'),E(0,2,'support')]);
  assert.equal(t.counts.outcast,1);
  // 甲–乙 耗、乙–丙 耗、甲–丙 助 → 乙 落在两条耗散上，孤立点是乙
  assert.equal(t.items[0].middle,'乙');
  assert.match(t.items[0].text,/孤立位置/);
});

test('三角闭合：含分歧或证据不足时不判结构，只计数', () => {
  const t=triadsOf([P(0,'甲'),P(1,'乙'),P(2,'丙')],[E(0,1,'support'),E(1,2,'divergent'),E(0,2,'support')]);
  assert.equal(t.counts.mixed,1);
  assert.equal(t.items.length,0,'三条边没定下来时不应输出结构判断');
  assert.match(t.note,/不判结构/);
});

test('每人的角色判定：全助为连接点，耗散不少于助力为张力集中', () => {
  const net=networkOf([P(0,'甲'),P(1,'乙'),P(2,'丙')],[E(0,1,'support'),E(0,2,'support'),E(1,2,'challenge')]);
  const byName=Object.fromEntries(net.map(n=>[n.name,n]));
  assert.equal(byName['甲'].role,'sum');
  assert.match(byName['甲'].roleText,/连接点/);
  // 乙：与甲助（来自 0-1）、与丙耗（来自 1-2）→ 一助一耗，不应判成 sum
  assert.notEqual(byName['乙'].role,'sum');
  // 丙：与甲助、与乙耗 → 同上
  assert.equal(byName['乙'].challenge+byName['乙'].support,2);
});

test('群体缺项计数与个人配比一致，且不给因果结论', async () => {
  const r=await trio();
  for(const m of r.shared.missing){
    const expect=r.people.filter(p=>Number(p.five[m.element]||0)<5).length;
    assert.equal(m.count,expect,`${m.element} 缺项计数错误`);
  }
  // 每个人至少有一条 thin 记录字段（可能为空数组，但必须是数组）
  for(const p of r.people)assert(Array.isArray(p.thin));
  assert(r.shared.note.includes('跨人平均只能当描述'));
});

test('分歧对不得被报成「证据不足」——两句话意思相反', async () => {
  const r=await trio();
  const kinds=new Set(r.pairs.map(p=>p.verdict));
  assert(kinds.has('divergent'),'这组固定样本里应至少有一对判定分歧');
  for(const p of r.pairs){
    if(p.verdict==='divergent')assert.equal(p.headline,'判定分歧');
    if(p.verdict==='insufficient')assert.equal(p.headline,'证据不足');
    assert.equal(p.headline,p.headline,'headline 缺失: '+p.a+' × '+p.b);
    assert.notEqual(p.headline,undefined);
  }
});
