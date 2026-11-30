/* Ashtakavarga 八分点（BPHS 古典口径）
 * 七曜 + 上升(Lagna) 八个参照点，按固定「吉宫表」给十二星座各记 1 个 bindu。
 * 每颗行星的 Bhinnashtakavarga(BAV) 总分固定，七曜相加的 Sarvashtakavarga(SAV) 恒为 337，
 * 这两个总数是自检校验位——对不上即查表有误，宁可不显示也不给错分。
 *
 * 数据来源：Brihat Parashara Hora Shastra 吉宫表，与 jyotishganit/components/ashtakavarga.py
 * 及多家独立实现交叉核对一致。宫位从「给予者所在星座」起算 1。
 *
 * 口径边界（写进 method，供报告/面板披露）：
 * - 只用 D1 星座位置，不含罗睺/计都（BPHS 正统 SAV 只计七曜）。
 * - 只算 BAV 与 SAV，不做 Prastara/Trikona/Ekadhipati 的逐点还原与还原后加减。
 * - SAV 是「结构支撑度」而非吉凶断言：高分宫位表示承载该宫主题的结构较厚，低分需后天补。
 */
import {bodyAt} from './ephemeris.mjs';

export const SIGNS_ZH=['白羊','金牛','双子','巨蟹','狮子','处女','天秤','天蝎','射手','摩羯','水瓶','双鱼'];

// key 用项目行星英文键（vedic-pro planet.key），Lagna 单列
const GRAHA=['sun','moon','mars','mercury','jupiter','venus','saturn'];
export const GRAHA_ZH={sun:'太阳',moon:'月亮',mars:'火星',mercury:'水星',jupiter:'木星',venus:'金星',saturn:'土星'};

// BPHS 吉宫表：目标行星(行) 收到 给予者(列) 在其所在星座起算的这些宫位时，得 1 bindu。
const BENEFIC={
 sun:{sun:[1,2,4,7,8,9,10,11],moon:[3,6,10,11],mars:[1,2,4,7,8,9,10,11],mercury:[3,5,6,9,10,11,12],jupiter:[5,6,9,11],venus:[6,7,12],saturn:[1,2,4,7,8,9,10,11],lagna:[3,4,6,10,11,12]},
 moon:{sun:[3,6,7,8,10,11],moon:[1,3,6,7,10,11],mars:[2,3,5,6,9,10,11],mercury:[1,3,4,5,7,8,10,11],jupiter:[1,4,7,8,10,11,12],venus:[3,4,5,7,9,10,11],saturn:[3,5,6,11],lagna:[3,6,10,11]},
 mars:{sun:[3,5,6,10,11],moon:[3,6,11],mars:[1,2,4,7,8,10,11],mercury:[3,5,6,11],jupiter:[6,10,11,12],venus:[6,8,11,12],saturn:[1,4,7,8,9,10,11],lagna:[1,3,6,10,11]},
 mercury:{sun:[5,6,9,11,12],moon:[2,4,6,8,10,11],mars:[1,2,4,7,8,9,10,11],mercury:[1,3,5,6,9,10,11,12],jupiter:[6,8,11,12],venus:[1,2,3,4,5,8,9,11],saturn:[1,2,4,7,8,9,10,11],lagna:[1,2,4,6,8,10,11]},
 jupiter:{sun:[1,2,3,4,7,8,9,10,11],moon:[2,5,7,9,11],mars:[1,2,4,7,8,10,11],mercury:[1,2,4,5,6,9,10,11],jupiter:[1,2,3,4,7,8,10,11],venus:[2,5,6,9,10,11],saturn:[3,5,6,12],lagna:[1,2,4,5,6,7,9,10,11]},
 venus:{sun:[8,11,12],moon:[1,2,3,4,5,8,9,11,12],mars:[3,5,6,9,11,12],mercury:[3,5,6,9,11],jupiter:[5,8,9,10,11],venus:[1,2,3,4,5,8,9,10,11],saturn:[3,4,5,8,9,10,11],lagna:[1,2,3,4,5,8,9,11]},
 saturn:{sun:[1,2,4,7,8,10,11],moon:[3,6,11],mars:[3,5,6,10,11,12],mercury:[6,8,9,10,11,12],jupiter:[5,6,11,12],venus:[6,11,12],saturn:[3,5,6,11],lagna:[1,3,4,6,10,11]}
};
// 古典固定总分（校验位）
export const FIXED_TOTAL={sun:48,moon:49,mars:39,mercury:54,jupiter:56,venus:52,saturn:39};
export const SAV_TOTAL=337;

const mod12=n=>((n%12)+12)%12;

/* Kaksha 八分：把 30° 星座等分为 8 段，每段 3°45'，依固定次序归八主。
 * 次序（BPHS）：土星 → 木星 → 火星 → 太阳 → 金星 → 水星 → 月亮 → 上升。
 * 这是 Ashtakavarga 的正统主用途——判行运。只说「行运土星进了金牛座」时，
 * 精度是一整个星座（土星过金牛约 2.5 年）；落到 kaksha 后精度是 3°45'
 * （太阳约 4 天、木星约 4 周、土星约 3.7 个月），才谈得上「何时」。
 * 判据：行运行星入某 kaksha，看该 kaksha 之主有没有给它所在的这个星座记过 bindu。
 * 有分＝该段可用；无分＝该段宜守成复核。不判「凶」——八段内有分无分是相对强弱，
 * 不是事件判决；写成吉凶就是把刻度当事实。 */
export const KAKSHA_LORDS=['saturn','jupiter','mars','sun','venus','mercury','moon','lagna'];
export const KAKSHA_SPAN=30/8;
export const KAKSHA_ZH={saturn:'土星',jupiter:'木星',mars:'火星',sun:'太阳',venus:'金星',mercury:'水星',moon:'月亮',lagna:'上升'};
export function kakshaIndex(lon){
 const v=Number(lon);
 if(!Number.isFinite(v))return null;
 const deg=((v%30)+30)%30,i=Math.floor(deg/KAKSHA_SPAN);
 return i>7?7:i;
}
export function kakshaRange(i){
 const k=Math.max(0,Math.min(7,Math.trunc(Number(i)||0)));
 return {from:Math.round(k*KAKSHA_SPAN*100)/100,to:Math.round((k+1)*KAKSHA_SPAN*100)/100};
}
// bodyAt 的 id 口径：0=日 1=月 2=水 3=金 4=火 5=木 6=土（与 ephemeris.mjs 的 bodies 顺序一致）。
const BODY_ID={sun:0,moon:1,mercury:2,venus:3,mars:4,jupiter:5,saturn:6};

/* 逐点还原：perSign[i] 记录星座 i 上「谁给这颗目标行星记了 bindu」。
 * 只算总数（bav）时 Kaksha 判不了——Kaksha 要回答的正是「这一段的宿主有没有给我这一分」，
 * 那是明细层的信息，一加总就没了。 */
export function bhavDetail(chart,target){
 const houses=BENEFIC[target];
 if(!houses)throw Error('未知 BAV 目标行星: '+target);
 const perSign=Array.from({length:12},()=>[]);
 for(const g of [...GRAHA,'lagna']){
  const from=natalSign(chart,g);
  if(from==null)continue;
  for(const h of houses[g]||[]){
   const sign=mod12(from+h-1);
   // 吉宫表内宫位不重复，去重只为防日后改表录重——重复记分会让 SAV 虚高且校验位失效。
   if(!perSign[sign].includes(g))perSign[sign].push(g);
  }
 }
 return {bav:perSign.map(a=>a.length),perSign};
}

/* 计算单颗目标行星的 BAV（12 星座 bindu 数）。
 * natal = {planets:[{key,signIndex}], lagnaIndex} */
export function bhav(chart,target){
 return bhavDetail(chart,target).bav;
}

function natalSign(chart,g){
 if(g==='lagna')return Number.isInteger(chart.lagnaIndex)?chart.lagnaIndex:null;
 const p=(chart.planets||[]).find(x=>x.key===g);
 return p&&Number.isInteger(p.signIndex)?p.signIndex:null;
}

/* 结构诊断：同样是 SAV 32，可能七曜各给 4–5（分摊），也可能一曜独占 7–8（单点）。
 * 用「首供占比」和「首末差」区分，不用「几曜给分」——后者恒等于 7 左右，
 * 因为 bav[i] 是「几个给予者给这颗星记了分」，几乎不会为零，拿它当集中度是假指标。
 * 这不是传统判据，是本次实现加的读法提示，只在高分/低分两端说话，中间不注解。 */
function houseDiag(points,contributors){
 const top=contributors[0]?.points||0,last=contributors[contributors.length-1]?.points||0;
 const share=points?Math.round(top/points*100)/100:0,spread=top-last;
 const name=contributors[0]?.name||'—';
 if(points>=30&&share>=0.24)return {kind:'narrow',share,spread,text:`高分主要来自${name}（${top} 分），该曜受制时此宫资源会明显缩水`};
 if(points>=30&&spread<=2)return {kind:'broad',share,spread,text:'高分且分摊在多曜，不依赖单一星曜'};
 if(points<=22&&spread<=3)return {kind:'even',share,spread,text:'低分但七曜分摊均匀，属系统性偏薄而非某曜缺位，靠积累比靠时机更实'};
 if(points<=22)return {kind:'thin',share,spread,text:'结构偏薄，且集中在少数星曜'};
 return {kind:'normal',share,spread,text:''};
}

/* 出段估算：行运 kaksha 的剩余度数除以当日行速。retro=true 时是从下界退出，
 * 所以「剩余」取 deg − from。行速来自 bodyAt 的 longitudeSpeed（度/日，逆行时为负）；
 * 停滞（|speed|<0.0001）不给估算——那是驻留期，除以零或除以极小值都会给出假精确。 */
function exitInfo(key,at,deg,range){
 try{
  const raw=Number(bodyAt(at,BODY_ID[key],'lahiri').longitudeSpeed);
  if(!Number.isFinite(raw))return {speed:null,daysLeft:null};
  // 先把速度定到两位小数，再用它算天数——否则界面显示「0.04°/天」配「28 天」，
  // 用户一除是 30.5 天，数字之间自己打架。宁愿四舍五入后再算，让页面上能对得上。
  const sp=Math.round(raw*100)/100;
  if(Math.abs(sp)<0.01)return {speed:null,daysLeft:null}; // 驻留期：除以极小值只会得到假精确
  const left=sp>0?range.to-deg:deg-range.from;
  return {speed:sp,daysLeft:left<0?null:Math.round(left/Math.abs(sp)*10)/10};
 }catch{return {speed:null,daysLeft:null};}
}

function kakshaBlock(v,rows){
 const lagnaIdx=Number.isInteger(v?.lagnaIndex)?v.lagnaIndex:0;
 const at=Number.isFinite(+new Date(v?.at))?new Date(v.at):null;
 const judge=(p,role,transit)=>{
  const row=rows.find(r=>r.key===p?.key);
  const lon=Number(p?.sid);
  if(!row||!Number.isFinite(lon)||!Number.isInteger(p.signIndex))return null;
  const i=kakshaIndex(lon);
  if(i==null)return null;
  const lord=KAKSHA_LORDS[i],range=kakshaRange(i);
  const deg=Math.round((((lon%30)+30)%30)*100)/100;
  const out={key:p.key,name:p.name||GRAHA_ZH[p.key],sign:p.sign,signIndex:p.signIndex,index:i,
   lordKey:lord,lordName:KAKSHA_ZH[lord],from:range.from,to:range.to,deg,
   remain:null,
   // 判据只在明细层成立：该 kaksha 主在「这颗星自己的 BAV」里给这个星座记过分没有。
   hasBindu:(row.perSign[p.signIndex]||[]).includes(lord),
   bavAtSign:row.bav[p.signIndex],role};
  if(transit){
   out.natalHouse=mod12(p.signIndex-lagnaIdx)+1;
   // 「剩余」必须按运动方向取：顺行看离段末多远，逆行看离段首多远——
   // 一律用 to−deg 会让逆行星的剩余度数是错的（土星逆行时差得很明显）。
   out.remain=Math.round((range.to-deg)*100)/100;
   if(at){
    const ex=exitInfo(p.key,at,deg,range);
    out.speed=ex.speed;out.daysLeft=ex.daysLeft;
    if(ex.speed!=null&&ex.speed<0)out.remain=Math.round((deg-range.from)*100)/100;
   }
  }
  return out;
 };
 const natal=(v?.planets||[]).map(p=>judge(p,'natal',false)).filter(Boolean);
 const transit=(v?.atChart?.planets||[]).map(p=>judge(p,'transit',true)).filter(Boolean);
 return {
  span:Math.round(KAKSHA_SPAN*100)/100,
  order:KAKSHA_LORDS.map((k,i)=>({key:k,name:KAKSHA_ZH[k],index:i,...kakshaRange(i)})),
  natal,transit,
  withBindu:transit.filter(x=>x.hasBindu).length,
  method:'Kaksha 八分：星座 30° 等分八段，每段 3°45′，依 土→木→火→日→金→水→月→上升 定段主。判据取「段主是否在行运星自己的 BAV 里为该星座记过分」——有分则该段可用，无分宜守成。它把行运判断的精度从「一个星座」提到「3°45′」，但不改变结论强度：无分不等于凶，有分也不等于成事。'
 };
}

/* 从 vedicPro() 结果计算完整 Ashtakavarga。
 * 返回 {rows, sav, total, valid, byHouse, strongest, weakest, kaksha, method}
 * rows: [{key,name,bav:[12],perSign:[12][],total,expected}]  sav:[12]  total:sum(sav)
 * valid: total===337 且各行总分吻合 BPHS 校验位 */
export function ashtakavarga(v){
 const chart={lagnaIndex:v?.lagnaIndex,planets:v?.planets||[]};
 const rows=GRAHA.map(key=>{
  const {bav:arr,perSign}=bhavDetail(chart,key);
  return {key,name:GRAHA_ZH[key],bav:arr,perSign,total:arr.reduce((a,b)=>a+b,0),expected:FIXED_TOTAL[key]};
 });
 const sav=new Array(12).fill(0);
 for(const r of rows)for(let i=0;i<12;i++)sav[i]+=r.bav[i];
 const total=sav.reduce((a,b)=>a+b,0);
 const valid=total===SAV_TOTAL&&rows.every(r=>r.total===r.expected);
 // 上升/下降：整宫制下 lagnaIndex 即第 1 宫，宫 = 星座。
 const lagnaIdx=Number.isInteger(v?.lagnaIndex)?v.lagnaIndex:0;
 const byHouse=sav.map((points,i)=>{
  // 归并：把 SAV 拆回「谁给的」。总数只说厚薄，说不了厚在哪儿——
  // 事业宫的 32 分若全由木星支撑，与七曜平均支撑，应对方式完全不同。
  const contributors=rows.map(r=>({key:r.key,name:r.name,points:r.bav[i]}))
   .filter(x=>x.points>0).sort((a,b)=>b.points-a.points);
  return {house:mod12(i-lagnaIdx)+1,sign:SIGNS_ZH[i],signIndex:i,points,contributors,
   top:contributors[0]||null,diag:houseDiag(points,contributors)};
 });
 const strongest=[...byHouse].sort((a,b)=>b.points-a.points)[0];
 const weakest=[...byHouse].sort((a,b)=>a.points-b.points)[0];
 return {
  rows,sav,total,valid,byHouse,strongest,weakest,kaksha:kakshaBlock(v,rows),
  method:'BPHS 古典 Ashtakavarga：七曜+上升按固定吉宫表给十二星座记 bindu，逐曜成 Bhinnashtakavarga(BAV)，相加为 Sarvashtakavarga(SAV)。固定校验位：日48/月49/火39/水54/木56/金52/土39，SAV=337；校验不通过则 valid=false，前端不显示分数。只用 D1 星座位置，不计罗睺计都，不做 Prastara/Trikona/Ekadhipati 的逐点还原——减并口径各流派不一，施加后 SAV 不再等于 337、校验位失效，宁可保留可验证的原始记分。SAV 是结构支撑度（均值约28），高分宫承载该主题的结构较厚，低分需后天补，非吉凶断言。'
 };
}

// 供测试：仅校验 BPHS 表在任意一组位置下总分恒为校验位
export function selfCheck(sample){
 const a=ashtakavarga(sample);
 return {total:a.total,valid:a.valid,rowTotals:a.rows.map(r=>r.total)};
}
