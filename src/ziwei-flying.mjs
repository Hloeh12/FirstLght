/**
 * 紫微飞宫四化增强（v0.67.0）
 * - laiYinPalace：来因宫（生年天干所落之宫）
 * - ziHua：自化（宫干四化落回本宫：自化禄/权/科/忌；离心/向心）
 * - flyingEnriched：每宫飞出四化 → 落宫名 + 自化标记
 * - borrowing：空宫借对宫实装（无主星宫位取对宫主星为 borrowedStars，标注来源）
 */
import {mutagensFor} from './ziwei-rules.mjs';

const BRANCHES='子丑寅卯辰巳午未申酉戌亥';
const TYPES='禄权科忌';

export function enrichFlying(palaces,natalYearStem,school){
  const byBranch=p=>palaces.find(q=>q.branch===p.branch);
  const nameOf=branch=>palaces.find(p=>p.branch===branch)?.name||'?';

  // 来因宫：生年干所在宫
  const laiYin=palaces.find(p=>p.heavenlyStem===natalYearStem)?.name||null;

  const enriched=palaces.map(p=>{
    const muts=mutagensFor(p.heavenlyStem,school.id);
    const flying=muts.map((star,i)=>{
      const type=TYPES[i];
      const target=palaces.find(q=>q.stars.some(s=>s.name===star));
      const self=target&&target.branch===p.branch;
      return {star,type,from:p.name,to:self?p.name:nameOf(target?.branch),branch:target?.branch??null,self:!!self};
    });
    // 自化细分：向心自化（宫干化出落本宫）按四化直接标注
    const ziHua=flying.filter(f=>f.self).map(f=>({star:f.star,type:`自化${f.type}`,palace:p.name}));
    return {...p,flyingEnriched:flying,ziHua};
  });

  return {palaces:enriched,laiYinPalace:laiYin};
}

/** 空宫借对宫：本宫无主星时，取对宫主星为 borrowedStars（对宫=branch±6） */
export function borrowForEmpty(palaces){
  return palaces.map(p=>{
    if(p.majorStars.length>0)return p;
    const opp=palaces.find(q=>q.branch===((p.branch+6)%12));
    if(!opp)return p;
    return {...p,borrowedStars:opp.majorStars.map(s=>({...s,borrowedFrom:opp.name})),borrowedFrom:opp.name};
  });
}

/* 宫际四化往来净收支（v1.7.0）
   口径：只取宫干四化（飞星之「因」）。生年四化是「果」，仅作对照，不进净额。
   禄、权、科、忌量纲不同，加权求和即伪精确——因此「净」= 方向性结构 + 事实计数。
   自化落回本宫不构成宫际往来，单列。忌出/忌入的吉凶解释有流派分歧，本表只标结构。 */
const has=(arr,t)=>arr.some(m=>m.type===t);

function classify(f,b){
  const terms=[];
  if(has(f,'禄')&&has(b,'禄'))terms.push('双禄交流');
  if(has(f,'权')&&has(b,'权'))terms.push('双权并立');
  if(has(f,'忌')&&has(b,'忌'))terms.push('双忌相磨');
  if((has(f,'禄')&&has(b,'忌'))||(has(f,'忌')&&has(b,'禄')))terms.push('禄忌对冲');
  if(!terms.length){
    if(f.length&&b.length)terms.push('往来交错');
    else{
      const all=[...f,...b];
      if(has(all,'禄'))terms.push('单向禄入');
      if(has(all,'权'))terms.push('单向权入');
      if(has(all,'科'))terms.push('单向科入');
      if(has(all,'忌'))terms.push('单向忌出');
    }
  }
  // kind 只取主结构供程序筛选，terms 保留全部命中项，避免多结构并存时丢信息。
  const kind=!f.length&&!b.length?'none'
    :terms.includes('双禄交流')?'mutual-lu'
    :terms.includes('双忌相磨')?'mutual-ji'
    :terms.includes('禄忌对冲')?'lu-ji'
    :terms.includes('双权并立')?'mutual-quan'
    :terms.length===1&&terms[0]==='单向忌出'?'one-way-ji'
    :terms.length===1&&terms[0]==='单向禄入'?'one-way-lu':'mixed';
  return {kind,terms};
}

function balanceOf(out,inc,self){
  if(!out.length&&!inc.length)return self.length?'自了':'无往来';
  if(out.length&&!inc.length)return '付';
  if(!out.length&&inc.length)return '收';
  return '往来';
}

export function netFlow(palaces,natal=[]){
  const list=Array.isArray(palaces)?palaces:palaces?.palaces||[];
  const byBranch=new Map(list.map(p=>[p.branch,p]));
  const nameOf=branch=>byBranch.get(branch)?.name||'待定位';
  const arcs=[];
  for(const p of list){
    for(const m of p.flyingEnriched||p.flying||[]){
      if(m.branch==null||m.self||m.branch===p.branch)continue;
      arcs.push({from:p.name,fromBranch:p.branch,to:nameOf(m.branch),branch:m.branch,star:m.star,type:m.type});
    }
  }
  const selfHua=list.flatMap(p=>(p.ziHua||[]).map(h=>({palace:p.name,star:h.star,type:h.type})));
  const pairs=new Map();
  for(const a of arcs){
    const lo=Math.min(a.fromBranch,a.branch),hi=Math.max(a.fromBranch,a.branch);
    const key=lo+'-'+hi;
    if(!pairs.has(key))pairs.set(key,{a:nameOf(lo),b:nameOf(hi),forward:[],backward:[]});
    pairs.get(key)[a.fromBranch===lo?'forward':'backward']
      .push({star:a.star,type:a.type,from:a.from,to:a.to});
  }
  const pairList=[...pairs.values()].map(e=>{
    const {kind,terms}=classify(e.forward,e.backward);
    return {...e,kind,terms,outCount:e.forward.length,backCount:e.backward.length};
  });
  const count=(arr,t)=>arr.filter(m=>m.type===t).length;
  const byPalace=list.map(p=>{
    const out=arcs.filter(a=>a.from===p.name),inc=arcs.filter(a=>a.to===p.name);
    const self=selfHua.filter(h=>h.palace===p.name);
    return {name:p.name,branch:p.branch,balance:balanceOf(out,inc,self),
      out:out.map(({star,type,to})=>({star,type,to})),
      in:inc.map(({star,type,from})=>({star,type,from})),
      selfHua:self,
      counts:{outLu:count(out,'禄'),outQuan:count(out,'权'),outKe:count(out,'科'),outJi:count(out,'忌'),
              inLu:count(inc,'禄'),inQuan:count(inc,'权'),inKe:count(inc,'科'),inJi:count(inc,'忌')}};
  });
  return {
    layer:'宫干四化',
    basis:'十二宫宫干各飞禄权科忌；生年四化为「果」，只作对照，不参与净额。',
    byPalace,pairs:pairList,selfHua,natal,
    notice:'「净」为方向性结构与事实计数；禄权科忌量纲不同，不作加减总分。忌出与忌入的吉凶解读存在流派分歧，本表只标结构不判吉凶。'
  };
}
