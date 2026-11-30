import {compositePro} from './composite.mjs';
import {vedicReading,vedicPro} from './vedic-pro.mjs';
import {resonance} from './resonance.mjs';
import {ashtakoota} from './ashtakoota.mjs';
import {chart,synastry} from './chart.mjs';
import {ziweiChart,ziweiFlow} from './ziwei.mjs';
import {baziMatch,ziweiMatch,mangalDosh,westernKeyStars} from './match-making.mjs';
import {pairCycle} from './pair-cycle.mjs';
import {localTemplateReport,pairReport} from './report-template.mjs';
import {westernPro} from './western-pro.mjs';
import {baziPro,reverseBazi,convertBirth,relations} from './bazi-pro.mjs';
import {boneWeight,qizheng,yijing,almanac} from './traditions.mjs';
import {qiGuaByTime} from './liuyao.mjs';
import {suggestNames} from './bazi-naming.mjs';
import {yearAgenda} from './almanac.mjs';
import {timingCross} from './timing-cross.mjs';
import {searchPlaces,resolvePlace} from './geo.mjs';
import {lunarToSolar} from './lunar.mjs';
import {todaySky,dailyGuidance} from './today-sky.mjs';

function solarInput(birth,bazi=baziPro({birth})){
 const [Y,M,D]=bazi.info.solar.split('-').map(Number);
 const h=birth.timeUnknown?12:birth.h,mi=birth.timeUnknown?0:birth.mi;
 return {...birth,Y,M,D,h,mi,dateStr:bazi.info.solar,calendar:'solar',dayBoundaryAt2300:birth.lateZishi!=='current-day'};
}
function consoleReading({birth}){
 const bazi=baziPro({birth}),standard=solarInput(birth,bazi);
 const ziwei=ziweiChart(standard);
 // 印占走 vedicPro：附 Shadbala 六力、Bhava Bala 与 Varshaphala 岁运——报告与面板依赖这些字段
 const vedic=vedicPro({birth:standard});
 const full=chart(standard,{baseOnly:true});
 return {bazi,ziwei,western:full.western,vedic,analysis:full.analysis,meta:full.meta,
  report:localTemplateReport({...full,ziwei})};
}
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
function dimBazi(bm){
 // 只数 baziMatch 里已判定的结构项。旧实现用 100*s/(s+c)：项数越多越向 50 回归，
 // 等于奖励「线索少」的盘、惩罚「结构丰富」的盘，且 1 助 0 耗即得 100 分。
 const items=bm?.items||[];
 const s=items.filter(x=>x.level==='support'),c=items.filter(x=>x.level==='challenge');
 if(!s.length&&!c.length)return {verdict:'unknown',raw:'未检出助力或冲克项',evidence:items.length,label:'八字各项均未落助力或冲克，不作关系判据'};
 const verdict=s.length>c.length?'support':c.length>s.length?'challenge':'mixed';
 return {verdict,raw:`助力 ${s.length} 项 · 冲克 ${c.length} 项`,evidence:s.length+c.length,
  label:[...s.slice(0,1).map(x=>'助：'+x.name),...c.slice(0,1).map(x=>'耗：'+x.name)].join('；')||'两项持平'};
}
function dimZiwei(zm){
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
function dimVedic(both){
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
function dimWest(ks){
 // 旧实现给融合/和谐/张力赋 1.0/0.8/0.9 的任意权重再求比例，权重没有依据；现改为只数条数。
 const t=ks?.tally||{fusion:0,harmony:0,tension:0};
 const pos=(t.fusion||0)+(t.harmony||0),neg=t.tension||0;
 if(!pos&&!neg)return {verdict:'unknown',raw:'金火月无跨盘主相位',evidence:0,label:'相位不构成情感线索，关系更看相处而非一眼来电'};
 const verdict=pos>neg?'support':neg>pos?'challenge':'mixed';
 return {verdict,raw:`融合/和谐 ${pos} 条 · 张力 ${neg} 条`,evidence:pos+neg,
  label:pos>neg?'和谐相位多于张力':neg>pos?'张力相位多于和谐':'两类相位数量相当'};
}
/* 共识度：只统计方向，不做加法。分歧必须显式说出来，而不是平均成一个中间值。 */
function consensusOf(dims){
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
function buildCompat({baziMatch:bm,ziweiMatch:zm,kootaBoth,keyStars,interAspects}){
 const dims={bazi:dimBazi(bm),ziwei:dimZiwei(zm),vedic:dimVedic(kootaBoth),west:dimWest(keyStars||westernKeyStars(interAspects))};
 return {dims,consensus:consensusOf(dims),
  purpose:'四体系并置对照：每个体系按自身传统口径给出方向判断，跨体系只统计共识与分歧，不合成总分。',
  method:'为什么不再给「78/100」：四个体系的零点与值域都不同——紫微以 50 为底只加分不减分（恒落 50~97），八字是项数比例，印占是传统 36 分制，西占是相位条数。把它们加权相加在数学上没有意义；更严重的是，「无相位/无互飞」原本被记 50 分，把「没测到」说成了「中等」，而体系之间判断相反时（一个说冲克、一个说高配）加权会被平均成一个毫无信息量的中间数。现在四维各给方向与证据条数，顶栏只报共识与分歧。唯一保留分数的是印度八科 36 分制——它有典籍依据，但仍是传统评分表，不是关系质量实证量表；八科里的 Nadi、Bhakoot、Gana 属「否决项」（Dosha），单条成立即可压过总分，故本表在有 Dosha 时不给「偏助力」，也不替用户裁定豁免——各流派豁免条件不同，请按自己信的口径判断。'};
}
function pairReading({a,b,mode,config}){
 if(mode!==undefined&&!['synastry','composite','midpoint','davison','cross-a','cross-b','mars-a','mars-b'].includes(mode))throw Error('无效合盘类型');
 const ba=baziPro({birth:a}),bb=baziPro({birth:b});
 const solarA=solarInput(a,ba),solarB=solarInput(b,bb);
 const result=synastry({...solarA,skipZiwei:true},{...solarB,skipZiwei:true},mode||'synastry'); // 多体系合婚：八字干支/十神/喜用 + 紫微命宫夫妻宫互参（不虚构契合度，分数仍取八科）
 const bm=baziMatch(ba,bb),zm=ziweiMatch(solarA,solarB);
 const md=mangalDosh(result.vedic?.a?.d1,result.vedic?.b?.d1);
 const {total:forward,max}=result.vedic.koota;
 const revKoota=ashtakoota(result.vedic.b.d1,result.vedic.a.d1);
 const reverse=revKoota.total;
 const total=(forward+reverse)/2;
 // 双向八科明细：前端可切换查看「以当前案例为基准」与「反向」两套分科得分
 const bothKoota={
  forward:{total:forward,max,items:result.vedic.koota.items,percent:result.vedic.koota.percent,doshas:result.vedic.koota.doshas||[],label:'当前案例 × 第二人'},
  reverse:{total:reverse,max:revKoota.max,items:revKoota.items,percent:revKoota.percent,doshas:revKoota.doshas||[],label:'第二人 × 当前案例'}
 };
 const pillars=[...ba.pillars.map(p=>({...p,name:'当前案例'+p.name})),...bb.pillars.map(p=>({...p,name:'关联案例'+p.name}))];
 const cross=relations(pillars).filter(r=>r.ids.some(i=>i<4)&&r.ids.some(i=>i>=4));
 const supportive=cross.find(r=>['天干五合','六合','三合局'].includes(r.type));
 const challenging=cross.find(r=>['六冲','相刑','相害','相破'].includes(r.type));
 const aspects=[...result.western.interAspects].sort((x,y)=>x.orb-y.orb);
 const key=aspects.find(x=>[0,60,120].includes(x.angle)),tension=aspects.find(x=>[90,180].includes(x.angle));
 const label=r=>r.pattern+' · '+r.type;
 const aspect=x=>x.a+'与'+x.b+x.type+'（'+x.orb.toFixed(2)+'°）';
 const insights=[
  {name:'互动助力',text:[supportive?label(supportive):'',key?aspect(key):''].filter(Boolean).join('；')||'当前规则未检出突出的相合线索。'},
  {name:'相处留意',text:[challenging?label(challenging):'',tension?aspect(tension):''].filter(Boolean).join('；')||'当前规则未检出突出的冲克线索。'}
 ];
 const fit={total,max,percent:Math.round(100*total/max),kootaBoth:bothKoota,highlight:supportive?label(supportive):challenging?label(challenging):key?aspect(key):'',insights};
 const combined=mode==='composite'?compositePro({a,b,config}):null;
 // 西占重点星：只筛金星/火星/月亮的跨盘相位，按融合/和谐/张力归类，不并入八科总分
 const keyStars=westernKeyStars(result.western.interAspects);
 // 关系周期与婚期应期：流月/流年干支 × 双方婚姻宫
 const cycle=pairCycle({ba,bb});
 const base={ok:true,...result,ziwei:zm,baziMatch:bm,ziweiMatch:zm,mangal:md,keyStars,cycle,
  western:combined?{...result.western,chart:combined.chart,composite:combined.chart}:result.western,fit,crossRelations:cross,composite:combined};
 // v0.86.0：合婚量化评分（可解释加权模型）。四维各自归一化到 0~100，再按权重合成总分与分维度雷达数据。
 // 设计原则：每维只取该体系自己已输出的结构化证据，不再虚构吉凶；权重可在前端调整并持久化，
 // 这里给默认权重（八字/紫微/印度八科/西占），缺某维时自动重分配权重，保证总分仍为 0~100。
 const compat=buildCompat({baziMatch:bm,ziweiMatch:zm,kootaBoth:bothKoota,keyStars,interAspects:result.western.interAspects});
 // 核心结论摘要：每条都指向一项可复核证据，不给笼统好话
 const firstSentence=t=>{const s=String(t||'');const i=s.indexOf('。');return (i>0?s.slice(0,i):s).replace(/。$/,'');};
 const bestBm=bm.items.find(x=>x.level==='support'),worstBm=bm.items.find(x=>x.level==='challenge');
 const fly=zm.sihuaFly?.hits?.[0];
 const summary=[
  {key:'fit',label:'契合结构',text:`印度八科双向平均 ${fit.percent}%（${total}/${max}）；八科只量星宿结构，不等于关系质量。`},
  {key:'bazi',label:'八字取向',text:[bestBm?'最有利的一项：'+bestBm.name+'——'+firstSentence(bestBm.text):'八字各项均无明显助力项',
    worstBm?'最需磨合的一项：'+worstBm.name+'——'+firstSentence(worstBm.text):'八字未见明显冲克项'].join('；')},
  {key:'ziwei',label:'紫微动力',text:fly?`${fly.side==='a'?'甲方':'乙方'}${fly.scope==='life'?'命宫':'夫妻宫'}宫干化${fly.type}（${fly.star}）${fly.self?'自化于本宫':'飞入对方「'+fly.inOther+'」'}——这是两人关系里最直接的「谁在给、给到哪」的线索。`:zm.ok?'双方命宫/夫妻宫四化未互飞入关键宫位，关系动力更多来自后天互动。':'紫微排盘不可用，不做互飞推断。'},
  {key:'west',label:'情感三角',text:keyStars.core?.length?keyStars.top.text:keyStars.text}
 ];
 const report=pairReport({...base,summary},a.name||'当前案例',b.name||'第二人');
 // v0.96.0：合盘行运触发（timing）——复用 pairPeriod 在「报告生成时点」算双方行运×对方本命的跨盘相位，
 // 写进合盘深报告。静态合盘回答「两人契合结构如何」，这段回答「当下关系会被什么星触发」——补上时间维度。
 // 只列可核的星历相位证据（行运星×对方本命星×相位×容许度），不虚构吉凶、不打分。
 let pairTiming=null;
 try{
  const pp=pairPeriod({a,b,at:new Date().toISOString(),mode:'transit'});
  pairTiming={at:pp.at,aOnB:pp.aOnB,bOnA:pp.bOnA};
 }catch{/* 行运触发计算异常时静默跳过，不影响主报告 */}
 // v0.81.0 生辰合盘：双方八字详细对比数据（四柱十神/纳音/藏干/五行占比/命卦/日主），供前端「生辰合盘」分区渲染。
 const elementOf=p=>p?.stemElement||p?.element||'';
 const pillarRow=p=>({name:p.name,stem:p.stem,branch:p.branch,tenGod:p.tenGod,nayin:p.nayin,changsheng:p.changsheng,
  stemElement:p.stemElement,branchElement:p.branchElement,hidden:(p.hidden||[]).map(h=>({stem:h.stem,element:h.element,rank:h.rank,god:h.god}))});
 const baziSide=(pro)=>({
  name:pro?.info?.gender||'',
  dayMaster:pro?.dayMaster||null,
  pillars:(pro?.pillars||[]).map(pillarRow),
  percentages:pro?.strength?.percentages||null,
  tenGods:(pro?.pillars||[]).filter(p=>p.name!=='日柱').map(p=>({pillar:p.name,tenGod:p.tenGod,stem:p.stem,branch:p.branch,hidden:p.hidden})),
  traditional:pro?.traditional||null,
  lunarYear:pro?.info?.lunarYear||'',
  lunar:pro?.info?.lunar||'',
  nayin:(pro?.pillars||[]).map(p=>p.nayin),
  strength:pro?.strength?.kind||''
 });
 const bazi={a:baziSide(ba),b:baziSide(bb)};
 return {...base,summary,report,bazi,compat,pairTiming};
}
/* v0.84.0：合盘时点专项——在给定时刻，双方各自出「本命 + 行运」双圈盘，
 * 并计算两对跨盘相位：A行运×B本命（A的当下星触发B的领域）与 B行运×A本命。
 * 这是「双人合盘时点专项报告」的数据源：正文按该时刻逐条推导，不重复本命全文。
 * 复用 westernPro(mode='transit') 拿各自行运，再用 chart.mjs 的 crossAspects 思想算跨盘。
 * 不虚构吉凶，只列可核的星历相位证据。 */
function pairPeriod({a,b,at,mode='transit'}){
 if(!['transit','secondary','tertiary','solar','lunar'].includes(mode))throw Error('合盘时点专项不支持此盘类');
 const cfg={};
 const side=(birth)=>{
  const natal=westernPro({birth,config:cfg,mode:'natal'}).chart;
  const prog=westernPro({birth,config:cfg,mode,at});
  // transit/secondary/tertiary 返回 {chart:natal,outer:progressed,cross}；
  // solar/lunar 返照返回 {chart:progressed,natalCross,returnEvent}，逐类取「推进盘」与「自有跨盘相位」。
  const transit=prog.outer||prog.chart;
  const crossOwn=prog.cross||prog.natalCross||[];
  return {natal,transit,crossOwn};
 };
 const A=side(a),B=side(b);
 const cross=(aP,bP)=>{const out=[];for(const x of aP)for(const y of bP){let sep=Math.abs(x.lon-y.lon)%360;if(sep>180)sep=360-sep;for(const [angle,name,orb] of [[0,'合相',8],[60,'六分相',5],[90,'四分相',6],[120,'三分相',6],[180,'对分相',8]])if(Math.abs(sep-angle)<=orb){out.push({a:x.name,b:y.name,type:name,angle,orb:Math.abs(sep-angle)});break;}}return out.sort((x,y)=>x.orb-y.orb);};
 return {
  mode,at,
  a:A,b:B,
  // 跨盘：A行运×B本命（A的当下星触发B的生活领域）+ B行运×A本命
  aOnB:cross(A.transit.planets,B.natal.planets),
  bOnA:cross(B.transit.planets,A.natal.planets)
 };
}

export const consoleRoutes={
 '/api/console/vedic':vedicPro,'/api/console/resonance':resonance,'/api/console/reading':consoleReading,'/api/console/western':westernPro,'/api/console/bazi':baziPro,
 '/api/console/reverse-bazi':reverseBazi,'/api/console/convert':convertBirth,
 '/api/console/bones':({birth})=>boneWeight(birth),'/api/console/qizheng':({birth})=>qizheng(birth),
 '/api/console/yijing':yijing,'/api/console/calendar':almanac,'/api/console/year-agenda':yearAgenda,'/api/console/timing-cross':timingCross,
 '/api/console/liuyao':({date})=>qiGuaByTime({date}),
 '/api/console/naming':data=>suggestNames(data),
 '/api/console/today-sky':todaySky,'/api/console/daily-guidance':dailyGuidance,
 '/api/console/relationship':data=>pairReading(data).fit,
 '/api/console/pair-period':pairPeriod
};

export function localRequest(path, data) {
 const url = new URL(path, 'https://firstlight.local');
 if (Object.hasOwn(consoleRoutes, url.pathname)) return consoleRoutes[url.pathname](data);
 switch (url.pathname) {
  case '/api/geo/search': return {items:searchPlaces(url.searchParams.get('q'))};
  case '/api/geo/resolve': {
   const place = resolvePlace(Object.fromEntries(url.searchParams));
   if (!place) throw Error('未找到该地区坐标');
   return place;
  }
  case '/api/ziwei': {
   const dateStr = data.calendar === 'lunar' ? lunarToSolar(data.Y,data.M,data.D,!!data.leapMonth) : data.dateStr;
   if (!dateStr) throw Error('农历日期无效');
   return ziweiChart({...data,dateStr});
  }
  case '/api/ziwei-flow': return ziweiFlow({...data,timeIndex:data.ziweiTimeIndex??data.timeIndex??0});
  case '/api/synastry/chart': return pairReading(data);
  default: throw Error('本机不支持此计算');
 }
}
