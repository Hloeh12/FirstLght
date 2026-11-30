import {westernKeyStars} from './match-making.mjs';

/* 合婚对照的四维方向判定（v1.3.0 建立，v1.4.0 抽出为独立模块）。
 * 抽出的原因：多案例对照要对 N(N-1)/2 对做同一套判定，若逻辑留在 console-engine 里，
 * 要么重复实现一遍（两处会慢慢漂移），要么让 group.mjs 反向 import console-engine（循环依赖）。
 * 这里只放「从各体系原生证据推到方向」的纯函数，不碰排盘，方便单独测试。 */
/* v1.3.0：合婚对照重构——删除跨体系加权总分。
 * 旧实现把四个零点与值域都不同的量加权成一个「78/100」，这不是权重没调好，是三处结构性错误：
 * ① 量纲不可加：紫微维度以 50 为底、只加分不减分（实测恒落 50~97），八字维度是 0~100 的项数
 *    比例，两者相加在数学上没有意义；西占还额外给融合/和谐/张力赋了 1.0/0.8/0.9 的任意权。
 * ② 缺数据被当成证据：无跨盘相位、无四化互飞时一律给 50，把「没测到」说成「中等契合」。
 * ③ 分歧被抹平：八字判冲克、印占判高配时加权平均得 55，「两个体系给出相反判断」这个最有价值
 *    的信息被抹掉了——加权平均只能表达平均，无法表达分歧。
 * 现改为：各体系按自身传统口径给方向判断（偏助力/两相抵消/偏耗散/证据不足），跨体系只统计
 * 共识度与分歧，不做加法。唯一保留的量化是印度 Ashtakoota 36 分制——它有典籍依据，
 * 仍须标明是传统评分表而非关系质量实证量表。 */
const VERDICT_ZH={support:'偏助力',mixed:'两相抵消',challenge:'偏耗散',unknown:'证据不足'};
export function dimBazi(bm){
 // 只数 baziMatch 里已判定的结构项。旧实现用 100*s/(s+c)：项数越多越向 50 回归，
 // 等于奖励「线索少」的盘、惩罚「结构丰富」的盘，且 1 助 0 耗即得 100 分。
 const items=bm?.items||[];
 const s=items.filter(x=>x.level==='support'),c=items.filter(x=>x.level==='challenge');
 if(!s.length&&!c.length)return {verdict:'unknown',raw:'未检出助力或冲克项',evidence:items.length,label:'八字各项均未落助力或冲克，不作关系判据'};
 const verdict=s.length>c.length?'support':c.length>s.length?'challenge':'mixed';
 return {verdict,raw:`助力 ${s.length} 项 · 冲克 ${c.length} 项`,evidence:s.length+c.length,
  label:[...s.slice(0,1).map(x=>'助：'+x.name),...c.slice(0,1).map(x=>'耗：'+x.name)].join('；')||'两项持平'};
}
export function dimZiwei(zm){
 if(zm&&zm.ok===false)return {verdict:'unknown',raw:'紫微排盘不可用',evidence:0,label:'不做互飞推断'};
 const hits=zm?.sihuaFly?.hits||[];
 const core=hits.filter(h=>h.self||['命宫','夫妻','官禄'].includes(h.inOther));
 // 命宫互落对方夫妻/官禄/财帛宫 = 紧密关系角色。cross 文本固定带一句「落夫妻/官禄/财帛宫时传统上…」
 // 的说明套话，直接 /夫妻|官禄/ 会恒命中，必须解析「落乙方命盘的X」的实际落宫名再判。
 const crossItems=(zm?.items||[]).find(x=>x.key==='cross');
 const landed=(crossItems?.text||'').match(/落[^，—]{0,8}命盘的([^，—：]{1,4})/g)||[];
 const names=[...new Set(landed.map(s=>s.replace(/^落[^，—]{0,8}命盘的/,'')))];
 const intimate=names.filter(n=>['夫妻','官禄','财帛'].includes(n));
 const parts=[];
 if(core.length)parts.push(`四化互飞核心 ${core.length} 条`);
 if(intimate.length)parts.push(`命宫互落${intimate.join('/')}`);
 if(!parts.length)return {verdict:'unknown',raw:names.length?`命宫互落${names.join('/')}，非亲密宫`:'未见四化互飞与命宫互落',evidence:0,label:'紫微互参未输出关系线索，不作判据'};
 // 紫微合盘的传统用法是看「有没有缘」，本实现只产出助力线索，不提供耗散判断，
 // 因此这一维永不输出 challenge——这是方法边界，必须在方法说明里讲明，不能算成「紫微总说好话」。
 return {verdict:'support',raw:parts.join(' · '),evidence:core.length+intimate.length,
  label:core.length>=2?'多条核心互飞，缘分线索密集':'单向呼应，线索偏薄'};
}
export function dimVedic(both){
 const ft=both?.forward?.total,rt=both?.reverse?.total;
 if(ft==null&&rt==null)return {verdict:'unknown',raw:'八科未取到',evidence:0,label:'传统 36 分制无法计算'};
 const avg=(ft!=null&&rt!=null)?Math.round((ft+rt)/2*10)/10:(ft??rt);
 const grade=avg<18?'低于半数':avg<24?'中等':avg<32?'佳':'优';
 // Dosha 是「否决项」而不是普通过失：Nadi 同脉纵得 28 分，老派仍判不宜。
 // 因此有 Dosha 时不输出「偏助力」——否则 25/36 的「佳」会把一条否决项盖过去。
 // 两个方向的八科是有向评分，Dosha 集合可能不同，按 key 合并去重。
 const doshas=[...new Map([...(both?.forward?.doshas||[]),...(both?.reverse?.doshas||[])].map(d=>[d.key,d])).values()];
 const base=avg>=24?'support':avg<18?'challenge':'mixed';
 return {verdict:base==='support'&&doshas.length?'mixed':base,
  raw:`八科 ${avg}/36 · ${grade}${doshas.length?` · 含 ${doshas.length} 项 Dosha`:''}`,
  evidence:8,doshas,
  label:doshas.length?`${doshas.map(d=>d.zh).join('、')}——传统视为需化解项，本盘不自动豁免`:'Ashtakoota 传统 36 分制（北印八科，典籍依据），非关系质量实证量表'};
}
export function dimWest(ks){
 // 旧实现给融合/和谐/张力赋 1.0/0.8/0.9 的任意权重再求比例，权重没有依据；现改为只数条数。
 const t=ks?.tally||{fusion:0,harmony:0,tension:0};
 const pos=(t.fusion||0)+(t.harmony||0),neg=t.tension||0;
 if(!pos&&!neg)return {verdict:'unknown',raw:'金火月无跨盘主相位',evidence:0,label:'相位不构成情感线索，关系更看相处而非一眼来电'};
 const verdict=pos>neg?'support':neg>pos?'challenge':'mixed';
 return {verdict,raw:`融合/和谐 ${pos} 条 · 张力 ${neg} 条`,evidence:pos+neg,
  label:pos>neg?'和谐相位多于张力':neg>pos?'张力相位多于和谐':'两类相位数量相当'};
}
/* 共识度：只统计方向，不做加法。分歧必须显式说出来，而不是平均成一个中间值。 */
export function consensusOf(dims){
 const v=Object.values(dims).map(d=>d.verdict);
 const support=v.filter(x=>x==='support').length,challenge=v.filter(x=>x==='challenge').length;
 const mixed=v.filter(x=>x==='mixed').length,unknown=v.filter(x=>x==='unknown').length;
 let kind,text;
 if(unknown>=3){kind='insufficient';text='四个体系里有三个以上没有输出关系线索，证据不足以下结论——这不是「关系一般」，是「测不出来」，请勿据此判断。';}
 else if(support&&challenge){kind='divergent';text=`判定分歧：${support} 个体系指向助力、${challenge} 个指向耗散。分歧本身就是结论——这段关系在不同层面上呈现不同面貌，不能用一个数字概括；也请不要只挑对自己有利的那一维看。`;}
 else if(support){kind='support';text=`${support} 个体系同指助力，没有体系指向耗散。这是结构层面的顺，但结构不等于相处，仍看后天经营。`;}
 else if(challenge){kind='challenge';text=`${challenge} 个体系同指耗散，没有体系指向助力。传统会判「需慎重」，实际含义是把冲突点提前摆到桌面上谈；耗散结构里也有经营得很好的关系。`;}
 else{kind='neutral';text='各体系均为两相抵消或无明确方向，关系质量主要取决于后天互动，而非命盘结构。';}
 return {support,challenge,mixed,unknown,kind,text};
}
export function buildCompat({baziMatch:bm,ziweiMatch:zm,kootaBoth,keyStars,interAspects}){
 const dims={bazi:dimBazi(bm),ziwei:dimZiwei(zm),vedic:dimVedic(kootaBoth),west:dimWest(keyStars||westernKeyStars(interAspects))};
 return {dims,consensus:consensusOf(dims),
  purpose:'四体系并置对照：每个体系按自身传统口径给出方向判断，跨体系只统计共识与分歧，不合成总分。',
  method:'为什么不再给「78/100」：四个体系的零点与值域都不同——紫微以 50 为底只加分不减分（恒落 50~97），八字是项数比例，印占是传统 36 分制，西占是相位条数。把它们加权相加在数学上没有意义；更严重的是，「无相位/无互飞」原本被记 50 分，把「没测到」说成了「中等」，而体系之间判断相反时（一个说冲克、一个说高配）加权会被平均成一个毫无信息量的中间数。现在四维各给方向与证据条数，顶栏只报共识与分歧。唯一保留分数的是印度八科 36 分制——它有典籍依据，但仍是传统评分表，不是关系质量实证量表；八科里的 Nadi、Bhakoot、Gana 属「否决项」（Dosha），单条成立即可压过总分，故本表在有 Dosha 时不给「偏助力」，也不替用户裁定豁免——各流派豁免条件不同，请按自己信的口径判断。'};
}
