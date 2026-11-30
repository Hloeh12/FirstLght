import test from 'node:test';
import assert from 'node:assert/strict';
import {rectify,EVENT_KINDS} from '../src/rectify.mjs';

const BIRTH={Y:1998,M:11,D:21,h:8,mi:0,gender:'女',city:{label:'西安',lat:34.34,lon:108.94,tz:8},calendar:'solar'};
const EVENTS=[{year:2021,kind:'marriage'},{year:2023,kind:'child'},{year:2017,kind:'move'}];

test('时间校正：候选落在窗口内，按分差降序，best 取前三',()=>{
 const r=rectify({birth:BIRTH,events:EVENTS,windowMin:30,stepMin:30});
 assert.equal(r.candidates.length,3,'±30 分钟 / 30 步长应有 3 档');
 const times=r.candidates.map(c=>c.time);
 assert.deepEqual(times,['07:30','08:00','08:30']);
 for(let i=1;i<r.candidates.length;i++)assert.ok(r.candidates[i-1].score>=r.candidates[i].score,'必须按得分降序');
 assert.equal(r.best.length,3);
 assert.equal(r.best[0].time,r.candidates[0].time);
});

test('时间校正：置信度分级与事件数、分差一致',()=>{
 const r=rectify({birth:BIRTH,events:EVENTS,windowMin:30});
 const gap=r.candidates[0].score-r.candidates[1].score;
 const expect=EVENTS.length>=3&&gap>=0.12?'high':gap>=0.05?'medium':'low';
 assert.equal(r.confidence,expect);
 assert.ok(r.note&&r.note.length>10);
});

test('时间校正：每个候选都给出四柱与命中明细结构',()=>{
 const r=rectify({birth:BIRTH,events:EVENTS,windowMin:30});
 for(const c of r.candidates){
  assert.match(c.pillars,/^[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥] /);
  assert.ok(c.hitCount<=EVENTS.length);
  for(const d of c.detail){
   assert.ok(d.hits.length>0);
   for(const h of d.hits) assert.ok(['bazi','ziwei','west'].includes(h.sys)&&h.w>0&&h.note);
  }
  assert.deepEqual(Object.keys(c.bySys).sort(),['bazi','west','ziwei']);
 }
});

test('时间校正：区分度反映各体系在候选间的得分差',()=>{
 const r=rectify({birth:BIRTH,events:EVENTS,windowMin:30});
 for(const k of ['bazi','ziwei','west']) assert.ok(r.discrimination[k]>=0);
 // 八字大运由月柱与性别决定，起运时刻微调不改变交运年份——本例应为 0 分辨力
 assert.equal(r.discrimination.bazi,0,'八字在本例无分辨力，须如实输出 0');
 assert.ok(r.method.includes('印占未纳入'));
});

test('时间校正：事件不足两件直接报错，非法年份被过滤',()=>{
 assert.throws(()=>rectify({birth:BIRTH,events:[{year:2021,kind:'marriage'}],windowMin:30}),/至少给出两件/);
 assert.throws(()=>rectify({birth:BIRTH,events:[],windowMin:30}),/至少给出两件/);
 const r=rectify({birth:BIRTH,events:[...EVENTS,{year:1800,kind:'marriage'},{year:2020,kind:'unknown'}],windowMin:30});
 assert.equal(r.events.length,3,'越界年份与未知类型必须被过滤');
});

test('时间校正：同一输入结果确定，事件类型枚举完整',()=>{
 const a=rectify({birth:BIRTH,events:EVENTS,windowMin:30});
 const b=rectify({birth:BIRTH,events:EVENTS,windowMin:30});
 assert.deepEqual(a.candidates.map(c=>c.time),b.candidates.map(c=>c.time));
 assert.deepEqual(a.candidates.map(c=>c.score),b.candidates.map(c=>c.score));
 assert.equal(EVENT_KINDS.length,7);
 assert.ok(EVENT_KINDS.every(k=>k.key&&k.label));
});
