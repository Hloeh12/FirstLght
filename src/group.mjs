import {baziPro} from './bazi-pro.mjs';
import {chart,crossAspects} from './chart.mjs';
import {ziweiChart} from './ziwei.mjs';
import {baziMatch,ziweiMatchCharts,westernKeyStars} from './match-making.mjs';
import {ashtakoota} from './ashtakoota.mjs';
import {dimBazi,dimZiwei,dimVedic,dimWest,consensusOf} from './compat-dims.mjs';
import {solarInput} from './solar-input.mjs';

/* v1.4.0：多案例对照（3 人以上关系网）。
 *
 * 为什么不是「三人合盘」：
 * 占星里两两合盘（synastry）有传统，三人以上没有。任何号称把三个人合成一张盘或一个总分的做法，
 * 都是把两两结构压扁——而多人关系的全部信息恰恰在「哪两对好、哪两对僵、谁夹在中间」里。
 * 所以这里只做两件事：
 *   ① N 人 → N(N-1)/2 对，每对仍走 v1.3.0 的四体系方向判定（不打分、不平均）；
 *   ② 在「对的集合」上做结构统计：每人的助/耗边数、三角闭合形态、群体五行缺失。
 * 结构统计用的是图论意义上的「度数」和「三角闭合」，不是玄学——但它只是把两两判定数一遍，
 * 不构成对某个人性格或人品的判断，也不预测关系走向。
 *
 * 关于把多个人的五行占比相加：命局五行配比是「一个人内部」的模型输出，跨人相加严格说没有守恒意义。
 * 这里只用它回答一个描述性问题——「这组人整体偏哪一行、哪一行常年没人补位」，
 * 并在文案里标明是描述性统计。真正可复核的是「N 人里有几人某行低于 5%」这个计数。
 */

const ELEMENTS=['木','火','土','金','水'];
const SIGN_ELEM={'白羊座':'火','狮子座':'火','射手座':'火','金牛座':'土','处女座':'土','摩羯座':'土',
 '双子座':'风','天秤座':'风','水瓶座':'风','巨蟹座':'水','天蝎座':'水','双鱼座':'水'};
/* 这里的键是 consensusOf 的 kind，不是维度方向：kind ∈ support|challenge|divergent|neutral|insufficient。
 * 早期版本漏了 divergent，导致「判定分歧」的对被回退成「证据不足」——两句话意思完全相反
 * （一个是「测出来互相矛盾」，一个是「什么都没测到」），这种回退必须在表里显式列出。 */
const HEADLINE={support:'偏助力',challenge:'偏耗散',divergent:'判定分歧',neutral:'无明确方向',
 insufficient:'证据不足',mixed:'两相抵消',unknown:'证据不足'};
const MAX_PEOPLE=6;

function elementOfSign(sign){return SIGN_ELEM[sign]||null;}

/* 单人一次性预排：紫微是全链路最重的一步（实测 ~196ms），
 * 6 人若每对都重排会算 30 次，这里只排 6 次。 */
function preparePerson(entry,i){
 const bazi=baziPro({birth:entry.birth});
 const solar=solarInput(entry.birth,bazi);
 const base=chart(solar,{baseOnly:true});
 let ziwei=null,ziweiError='';
 try{ziwei=ziweiChart(solar);}catch(e){ziweiError=e.message||'紫微排盘失败';}
 const sun=base.western.planets.find(p=>p.key==='sun');
 const moon=base.western.planets.find(p=>p.key==='moon');
 const five=bazi.strength?.percentages||{};
 const thin=ELEMENTS.filter(k=>Number(five[k]||0)<5);
 return {
  i,id:entry.id||('p'+i),name:entry.name||('第'+(i+1)+'人'),
  gender:entry.birth.gender||bazi.info?.gender||'',
  bazi,solar,western:base.western,vedic:base.vedic,ziwei,ziweiError,
  dayMaster:{stem:bazi.dayMaster?.stem||'',element:bazi.dayMaster?.element||''},
  five:{...five},
  triad:{sun:elementOfSign(sun?.sign),moon:elementOfSign(moon?.sign),asc:elementOfSign(base.western.asc?.sign)},
  thin,fiveTotal:ELEMENTS.reduce((t,k)=>t+Number(five[k]||0),0)
 };
}

function pairOf(p,q){
 const bm=baziMatch(p.bazi,q.bazi);
 const kf=ashtakoota(p.vedic,q.vedic),kr=ashtakoota(q.vedic,p.vedic);
 const bothKoota={
  forward:{total:kf.total,max:kf.max,items:kf.items,percent:kf.percent,doshas:kf.doshas||[],label:p.name+' × '+q.name},
  reverse:{total:kr.total,max:kr.max,items:kr.items,percent:kr.percent,doshas:kr.doshas||[],label:q.name+' × '+p.name}
 };
 const inter=crossAspects(p.western,q.western);
 const ks=westernKeyStars(inter);
 const zm=p.ziwei&&q.ziwei?ziweiMatchCharts(p.ziwei,q.ziwei):{ok:false,error:p.ziweiError||q.ziweiError||'紫微排盘失败'};
 const dims={bazi:dimBazi(bm),ziwei:dimZiwei(zm),vedic:dimVedic(bothKoota),west:dimWest(ks)};
 const consensus=consensusOf(dims);
 const kootaAvg=Math.round((kf.total+kr.total)/2*10)/10;
 return {
  i:p.i,j:q.i,aId:p.id,bId:q.id,a:p.name,b:q.name,
  verdict:consensus.kind,headline:HEADLINE[consensus.kind]||consensus.kind,
  support:consensus.support,challenge:consensus.challenge,
  mixed:consensus.mixed,unknown:consensus.unknown,
  ev:consensus.support+consensus.challenge,
  koota:kootaAvg,doshas:[...new Set([...(kf.doshas||[]).map(d=>d.key),...(kr.doshas||[]).map(d=>d.key)])],
  dims,text:consensus.text
 };
}

/* 每人的边数：把「有人对他判助力」「有人对他判耗散」两种边分开数。
 * 分歧（divergent）单独一栏，不并入助/耗——这是 v1.3.0 的同一原则：
 * 「两个体系说法相反」是一等公民信息，被折算成 0.5 就是重新犯一遍加权平均的错。 */
export function networkOf(people,pairs){
 const rows=people.map(p=>({id:p.id,name:p.name,support:0,challenge:0,divergent:0,flat:0,peers:0}));
 const byId=new Map(rows.map(r=>[r.id,r]));
 for(const pr of pairs){
  for(const id of [pr.aId,pr.bId]){
   const r=byId.get(id);if(!r)continue;
   r.peers++;
   if(pr.verdict==='support')r.support++;
   else if(pr.verdict==='challenge')r.challenge++;
   else if(pr.verdict==='divergent')r.divergent++;
   else r.flat++;
  }
 }
 for(const r of rows){
  if(!r.peers){r.role='alone';r.roleText='没有可比对象';continue;}
  if(r.support>0&&r.challenge===0&&r.divergent===0){r.role='sum';r.roleText='与所有人都判助力，是这组人的连接点';}
  else if(r.challenge>0&&r.challenge>=r.support){r.role='tension';r.roleText='耗散边不少于助力边，冲突更容易集中在他身上';}
  else if(r.divergent>0&&r.support===0&&r.challenge===0){r.role='gray';r.roleText='各对判定互相矛盾，没有统一方向';}
  else if(r.support===0&&r.challenge===0){r.role='thin';r.roleText='没有明确方向的对，线索太薄';}
  else{
   // 不能写死「既有助力也有耗散」：一个人可能只有助力边 + 一条分歧边，并没有耗散边。
   const bits=[];
   if(r.support)bits.push('助力 '+r.support+' 对');
   if(r.challenge)bits.push('耗散 '+r.challenge+' 对');
   if(r.divergent)bits.push('分歧 '+r.divergent+' 对');
   if(r.flat)bits.push('无明确方向 '+r.flat+' 对');
   r.role='mixed';r.roleText=bits.join('、')+'，关系因人而异';
  }
 }
 return rows;
}

/* 三角闭合：三人里三条边的方向组合。
 * 只用「助力/耗散」两种明确方向，含分歧或证据不足的三角不判结构——
 * 三条边都没测准的时候谈「谁夹在中间」是编故事。 */
export function triadsOf(people,pairs){
 if(people.length<3)return {count:0,counts:{allSupport:0,bridge:0,outcast:0,friction:0,mixed:0},items:[],note:''};
 const edge=new Map();
 for(const pr of pairs){edge.set(pr.i+'|'+pr.j,pr);edge.set(pr.j+'|'+pr.i,pr);}
 const get=(x,y)=>edge.get(x.i+'|'+y.i)||null;
 const counts={allSupport:0,bridge:0,outcast:0,friction:0,mixed:0};
 const items=[];
 for(let x=0;x<people.length;x++)for(let y=x+1;y<people.length;y++)for(let z=y+1;z<people.length;z++){
  const ps=[get(people[x],people[y]),get(people[y],people[z]),get(people[x],people[z])];
  if(ps.some(p=>!p))continue;
  const s=ps.filter(p=>p.verdict==='support').length;
  const c=ps.filter(p=>p.verdict==='challenge').length;
  let kind='mixed';
  if(s===3)kind='allSupport';
  else if(s===2&&c===1)kind='bridge';
  else if(s===1&&c===2)kind='outcast';
  else if(c===3)kind='friction';
  counts[kind]++;
  if(kind==='mixed')continue;
  // 找出结构位置：bridge 的中间人是两条助力的公共端点；outcast 的孤立点是两条耗散的公共端点。
  let middle=null;
  if(kind==='bridge'||kind==='outcast'){
   const want=kind==='bridge'?'support':'challenge';
   const hit=people.slice(0,people.length).filter(p=>{
    const n=ps.filter(e=>e.verdict===want&&(e.i===p.i||e.j===p.i)).length;return n===2;});
   middle=hit[0]||null;
  }
  items.push({kind,names:[people[x].name,people[y].name,people[z].name],
   middle:middle?middle.name:null,
   edges:ps.map(e=>({a:e.a,b:e.b,verdict:e.verdict})),
   text:kind==='allSupport'
    ? `${people[x].name}、${people[y].name}、${people[z].name} 三人两两皆判助力——三人成组时互相补位，不容易出现落单的一方。`
    : kind==='bridge'
    ? `${middle?.name||'其中一人'} 与另两人皆判助力，而另两人之间判耗散——${middle?.name||'这个人'}是这组唯一的连接点，那两人的张力会经由他传导。`
    : kind==='outcast'
    ? `${middle?.name||'其中一人'} 与另两人皆判耗散，另两人之间反而判助力——三方里${middle?.name||'这个人'}处在孤立位置。这只说明三条边的方向，不说明谁有问题。`
    : `三人两两皆判耗散——三个方向同时吃力，通常意味着一件事被反复碰上，比如三个人都回避同一种对话。`});
 }
 // 只报结构明确的，且最多 4 组：三角数量随人数立方增长，全列出来读者反而不看。
 const total=counts.allSupport+counts.bridge+counts.outcast+counts.friction+counts.mixed;
 return {count:total,counts,items:items.slice(0,4),
  note:counts.mixed
   ?`另有 ${counts.mixed} 组三人的边里有分歧或证据不足，不判结构——三条边都没定下来的时候谈「谁夹在中间」是编故事。`
   :''};
}

/* 群体描述性统计：五行缺项计数 + 太阳/月亮/上升的元素分布。
 * 只做「几人偏少」这种可复核的计数，不给「这组人缺什么、所以适合什么」的结论。 */
function sharedOf(people){
 const missing=ELEMENTS.map(k=>({element:k,count:people.filter(p=>Number(p.five[k]||0)<5).length,
  none:people.filter(p=>Number(p.five[k]||0)<=0.5).length}))
  .filter(x=>x.count>0).sort((a,b)=>b.count-a.count);
 const avg={};for(const k of ELEMENTS){avg[k]=Math.round(people.reduce((t,p)=>t+Number(p.five[k]||0),0)/people.length*10)/10;}
 const triadCount={火:0,土:0,风:0,水:0};
 for(const p of people)for(const key of ['sun','moon','asc'])if(p.triad[key])triadCount[p.triad[key]]++;
 const absent=Object.entries(triadCount).filter(([,n])=>n===0).map(([k])=>k);
 return {avg,missing,triad:triadCount,absent,
  note:`五行占比是「一个人命局内部」的配比，跨人平均只能当描述看，不能当合婚依据。可复核的是后面这个计数：${people.length} 人里有几人某一行低于 5%。`};
}

function extremesOf(pairs){
 if(!pairs.length)return null;
 const score=p=>p.support*10-p.challenge*3+p.ev;
 const sorted=[...pairs].sort((a,b)=>score(b)-score(a));
 const best=sorted[0],worst=sorted[sorted.length-1];
 const detail=p=>({a:p.a,b:p.b,verdict:p.verdict,headline:p.headline,
  support:p.support,challenge:p.challenge,divergent:p.verdict==='divergent',
  text:p.text,ev:p.ev,koota:p.koota,doshas:p.doshas});
 return {best:best&&best.verdict==='support'?detail(best):null,
  worst:worst&&worst.verdict==='challenge'?detail(worst):null};
}

export function groupCompat({people}={}){
 if(!Array.isArray(people)||people.length<2)throw Error('至少需要 2 个案例才能对照');
 if(people.length>MAX_PEOPLE)throw Error('一次最多对照 '+MAX_PEOPLE+' 人');
 const seen=new Set();
 for(const p of people){
  const id=p.id||p.name;
  if(seen.has(id))throw Error('案例重复：'+id);
  seen.add(id);
  if(!p.birth?.city)throw Error('案例「'+(p.name||'未命名')+'」缺少出生城市');
 }
 const prepared=people.map((p,i)=>preparePerson(p,i));
 const failed=prepared.filter(p=>p.ziweiError);
 const pairs=[];
 for(let i=0;i<prepared.length;i++)for(let j=i+1;j<prepared.length;j++)pairs.push(pairOf(prepared[i],prepared[j]));
 const network=networkOf(prepared,pairs);
 const triads=triadsOf(prepared,pairs);
 const shared=sharedOf(prepared);
 const extremes=extremesOf(pairs);
 const verdictTally={support:0,challenge:0,divergent:0,mixed:0,neutral:0,insufficient:0};
 for(const p of pairs)verdictTally[p.verdict]=(verdictTally[p.verdict]||0)+1;
 // 群体层面的一句话结论：只在「对的分布」上说事，不给整体吉凶。
 let headline;
 if(pairs.every(p=>p.verdict==='insufficient'||p.verdict==='neutral'))
  headline=`${pairs.length} 对里没有一对取到明确方向，证据不足以下任何结论。`;
 else if(verdictTally.divergent>=Math.ceil(pairs.length/2))
  headline=`${pairs.length} 对里有 ${verdictTally.divergent} 对判定分歧——这组人的关系不能用一个整体印象概括，要一对一对看。`;
 else{
  // 只报真正出现的类别，避免「耗散 0 对 · 分歧 0 对」这种把空项也念一遍的句子。
  const bits=[];
  if(verdictTally.support)bits.push('助力 '+verdictTally.support+' 对');
  if(verdictTally.challenge)bits.push('耗散 '+verdictTally.challenge+' 对');
  if(verdictTally.divergent)bits.push('分歧 '+verdictTally.divergent+' 对');
  if(verdictTally.mixed)bits.push('两相抵消 '+verdictTally.mixed+' 对');
  if(verdictTally.neutral)bits.push('无明确方向 '+verdictTally.neutral+' 对');
  if(verdictTally.insufficient)bits.push('证据不足 '+verdictTally.insufficient+' 对');
  headline=`${pairs.length} 对：${bits.join(' · ')}。`;
 }
 return {
  ok:true,count:prepared.length,pairCount:pairs.length,
  people:prepared.map(p=>({id:p.id,name:p.name,gender:p.gender,dayMaster:p.dayMaster,
   triad:{...p.triad},five:{...p.five},thin:p.thin,ziweiOk:!p.ziweiError,ziweiError:p.ziweiError||''})),
  pairs,network,triads,shared,extremes,verdictTally,headline,
  warnings:failed.length?[`${failed.map(p=>p.name).join('、')} 的紫微排盘失败，相关对照的紫微一维记为「证据不足」，其余三维照常。`]:[],
  method:'多人对照没有传统意义上的「群体合盘」。这里只做两两合盘（N 人 → N(N-1)/2 对，每对仍按四体系各自传统口径给方向，不合成总分），再在两两结果上做结构统计：每人的助力/耗散边数、三人一组的闭合形态（三方同盟/夹心/孤立/互耗）、群体五行缺项计数。结构统计回答的是「这组人的关系怎么分布」，不是「这个群体好不好」；三条边都是方向判定，任何一个人被标成「孤立」，也只代表三条边的方向，不代表这个人有问题。分歧对单独计数、不折算成半分——「两个体系说法相反」本身就是要传达的信息。'
 };
}
