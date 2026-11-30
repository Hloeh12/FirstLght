import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {netFlow} from '../src/ziwei-flying.mjs';
import {ziweiChart} from '../src/ziwei.mjs';

const NAMES=['命宫','兄弟','夫妻','子女','财帛','疾厄','迁移','仆役','官禄','田宅','福德','父母'];
const mk=(flows={},ziHua={})=>NAMES.map((name,i)=>({
  name,branch:i,heavenlyStem:'甲',stars:[],majorStars:[],
  flyingEnriched:(flows[i]||[]).map(([star,type,to])=>({star,type,from:name,to:NAMES[to],branch:to,self:to===i})),
  flying:(flows[i]||[]).map(([star,type,to])=>({star,type,branch:to})),
  ziHua:ziHua[i]||[]
}));

test('双向化禄判为双禄交流',()=>{
 const n=netFlow(mk({0:[['天同','禄',1]],1:[['天机','禄',0]]}));
 assert.equal(n.pairs.length,1);
 assert.equal(n.pairs[0].kind,'mutual-lu');
 assert(n.pairs[0].terms.includes('双禄交流'));
});

test('禄入与忌回判为禄忌对冲',()=>{
 const n=netFlow(mk({0:[['天同','禄',1]],1:[['天机','忌',0]]}));
 assert.equal(n.pairs[0].kind,'lu-ji');
 assert(n.pairs[0].terms.includes('禄忌对冲'));
});

test('双向化忌判为双忌相磨',()=>{
 const n=netFlow(mk({0:[['天同','忌',1]],1:[['天机','忌',0]]}));
 assert.equal(n.pairs[0].kind,'mutual-ji');
});

test('单向忌出给出方向而非吉凶评分',()=>{
 const n=netFlow(mk({0:[['天同','忌',1]]}));
 assert.equal(n.pairs[0].kind,'one-way-ji');
 assert.equal(n.byPalace[0].balance,'付');
 assert.equal(n.byPalace[0].counts.outJi,1);
 assert.equal(n.byPalace[1].balance,'收');
 assert.equal(n.byPalace[1].counts.inJi,1);
 assert(!('score' in n.byPalace[0]));
});

test('自化不进宫对往来，单列为本宫自了',()=>{
 const n=netFlow(mk({0:[['天同','忌',0]]},{0:[{star:'天同',type:'自化忌',palace:'命宫'}]}));
 assert.equal(n.pairs.length,0);
 assert.equal(n.selfHua.length,1);
 assert.equal(n.byPalace[0].balance,'自了');
});

test('多结构并存时 terms 保留全部命中项',()=>{
 const n=netFlow(mk({0:[['天同','禄',1]],1:[['天机','禄',0],['紫微','忌',0]]}));
 assert.equal(n.pairs[0].kind,'mutual-lu');
 assert(n.pairs[0].terms.includes('双禄交流'));
 assert(n.pairs[0].terms.includes('禄忌对冲'));
});

test('生年四化只作对照，不混入宫干净额',()=>{
 const natal=[{star:'天同',type:'禄',palace:'命宫'}];
 const n=netFlow(mk({0:[['天同','忌',1]]}),natal);
 assert.deepEqual(n.natal,natal);
 assert.equal(n.layer,'宫干四化');
 assert.match(n.basis,/生年四化/);
 assert.equal(n.byPalace[0].counts.outLu,0,'生年禄落入宫干计数即口径混淆');
 assert.equal(n.byPalace[0].counts.outJi,1);
});

test('真实命盘 twelve 宫可全量计算且无加权总分',()=>{
 const z=ziweiChart({dateStr:'2000-08-16',timeIndex:6,gender:'女'});
 const n=netFlow(z.palaces,z.sihua);
 assert.equal(n.byPalace.length,12);
 assert.ok(n.pairs.length>0);
 assert.equal(n.natal.length,4);
 assert.match(n.notice,/不作加减总分/);
 assert(!/"score"|"total"|"weight"/.test(JSON.stringify(n)));
 const kinds=new Set(['none','mutual-lu','mutual-ji','lu-ji','mutual-quan','one-way-ji','one-way-lu','mixed']);
 for(const p of n.pairs)assert.ok(kinds.has(p.kind),'未知结构 '+p.kind);
});

test('口径声明留在源码中防回归',async()=>{
 const src=await readFile(new URL('../src/ziwei-flying.mjs',import.meta.url),'utf8');
 assert.match(src,/生年四化是「果」/);
 assert.match(src,/量纲不同，加权求和即伪精确/);
});
