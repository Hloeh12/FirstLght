// 印度占星深度知识库：面向专业 Jyotish 审计系统级别的详批。
// 行星力量评级（庙旺陷逆焦战）、Yoga 命格检测、九曜落宫 108 断语、
// Vimshottari 大运逐运详批、D9/D10 分盘、人生格局四大领域结论——全部由盘面证据驱动。
import {planetStates,divisional,VARGAS} from '../../src/vargas.mjs';
import {EXALTATION} from '../../src/vedic-strong.mjs';
import {jaiminiKarakas,karakaHouseReading,charaDasha,arudhaLagna} from '../../src/jaimini.mjs';

const SIGN_LIST=['白羊座','金牛座','双子座','巨蟹座','狮子座','处女座','天秤座','天蝎座','射手座','摩羯座','水瓶座','双鱼座'];
const SIGN_LORD=['火星','金星','水星','月亮','太阳','水星','金星','火星','木星','土星','土星','木星'];
const SIGN_INDEX=Object.fromEntries(SIGN_LIST.map((s,i)=>[s,i]));
const HOUSE_THEME={1:'自我与体魄',2:'财货与家声',3:'勇气与同业',4:'居所与心境',5:'智识与子女',6:'竞争与债务',7:'伴侣与合作',8:'隐秘与转化',9:'信念与远行',10:'事业与名誉',11:'社群与收益',12:'损耗与灵修'};
const LAGAN_THEME={
 白羊座:'行动先锋型上升——人生主轴是「开创」：敢于第一个吃螃蟹，课题是急躁与莽撞',
 金牛座:'稳健积累型上升——人生主轴是「耕耘」：重视安全感与实感，课题是固执与变化恐惧',
 双子座:'机敏学习型上升——人生主轴是「沟通」：一生都在收集信息与表达，课题是散光不聚焦',
 巨蟹座:'情感滋养型上升——人生主轴是「照料」：以家庭与情感为圆心，课题是情绪牵动',
 狮子座:'王者风范型上升——人生主轴是「领舞台」：天生的存在感与责任感，课题是面子与骄傲',
 处女座:'精工细作型上升——人生主轴是「完善」：分析力与服务心，课题是挑剔与焦虑',
 天秤座:'协调美学型上升——人生主轴是「平衡」：天生的外交与审美，课题是选择困难',
 天蝎座:'深潜转化型上升——人生主轴是「淬炼」：危机中重生的强者命，课题是执念与多疑',
 射手座:'远见弘道型上升——人生主轴是「求道」：信念与远方，课题是好高骛远',
 摩羯座:'登峰务实型上升——人生主轴是「成事」：大器晚成的攀登者，课题是压抑与孤寒',
 水瓶座:'革新博爱型上升——人生主轴是「破格」：前瞻与人道精神，课题是疏离',
 双鱼座:'慈悲灵感型上升——人生主轴是「渡人」：艺术与灵性天赋，课题是边界模糊'
};
const PLANET_NATURE={太阳:'中性偏吉（自我、生命力、父亲、权威）',月亮:'吉（心智、情绪、母亲、记忆）',火星:'凶（行动、胆识、竞争、兄弟）',水星:'中性（智力、表达、商业、技艺）',木星:'大吉（智慧、扩张、贵人、财富）',金星:'吉（美、爱、享受、艺术）',土星:'凶而终吉（纪律、时间、结构、考验）',罗睺:'影曜（欲望、颠覆、外来机遇）',计都:'影曜（超脱、灵性、既往业力）'};
const PLANET_HOUSE={
 太阳:['自我意识极强，人生舞台感重；防自我中心','才华生财，声名与家世互相成就','勇气可嘉，与同辈争先；防与权威口角','向内扎根，家世与不动产是底气','掌权的气质，与子女晚辈缘分深','竞争与诉讼之象，职场多对手','公开的对手或强势伴侣，合作需对等','深沉内敛，研究玄学之才','信念坚定，远方扬名；利高教涉外','事业心极强，天生的管理者与公众人物','社群中的领袖地位，收益与名望并至','幕后运作者，宜灵修、疗愈、幕后顾问'],
 月亮:['情绪写在脸上，人缘随月盈亏波动','口才与财缘顺，重视家庭供养','心思敏捷多变，手足缘深','宅心仁厚，家是能量补给站','慈爱之心，子女缘佳，教学有天分','情绪内耗与服务型岗位；饮食须规律','伴侣即情绪归宿，关系敏感须沟通','直觉心理学天赋，探索幽微之事','信仰之心柔软，远方生慧','公众形象亲和，事业多与人群打交道','人脉即财库，社交中得机会','喜欢独处充电，梦境丰富，直觉力强'],
 火星:['行动力爆表，天生的先锋；防急躁头颈伤','敢赚敢花，财从竞争中来','短兵相接的执行力，与同辈易摩擦','家宅多动象（装修搬迁），护家心切','竞争型才华，与子女须温和相处','火落本宫如鱼得水——竞技、医疗、工程利器','感情热烈如焰，防争吵与闪聚闪散','意志淬炼，危机处理专家','为信念而战，远方开拓','事业冲劲十足，敢啃硬骨头；防职场树敌','圈内竞技生财，敢为人先','幕后之火，精力暗耗，宜冥想泄洪'],
 水星:['思维即人格，表达力是天赋','理财与商业头脑，口生金','信息枢纽，手足同侪中的智囊','房产文书顺遂，学习力在家养成','教育之心，与子女教学相长','精密分析型岗位（法务、审计、医技）','合作谈判高手，伴侣是智性交流对象','侦探式思维，研究与玄学分析','高等教育与外语利，著述远传','以智谋得位，事业多文书演讲','社群运营与收益计算的天才','直觉思维，梦境研究，宜日记与冥想'],
 木星:['自带福气与导师气质，乐观豁达','财库之星入财帛——积累型富格','贵人多于同辈中出，言传身教','家宅安稳兴旺，长辈庇荫深','最经典的子女福配置，儿女有出息','债务与竞争被智慧化解，化凶为吉','伴侣贤贵，婚姻带资源','玄学哲学天赋，深研之才','九宫主落九宫式大吉——远行、高教、宗教缘极深','事业大器之象，德望与地位并至','收益丰厚，圈层高端，目标易达成','慈悲隐修，精神世界的富翁'],
 金星:['魅力四射，美与爱是人生主题','财自美来——艺术、设计、奢侈品行业','表达优雅，同辈中人缘之花','家居审美极佳，家是作品','恋爱享乐之心，子女缘浪漫','服务型审美岗位；防享乐过度','婚姻爱情的正位——伴侣美貌有品位','深度的亲密与信任课题','异域之恋或在远方遇美','事业带光——公众形象讨喜，宜台前','社交生财，人脉即钱脉','暗恋与幕后之爱，艺术灵修天赋'],
 土星:['自律早熟，人生课题从「自我要求」开始','财富积累缓慢但根基极深，大器晚成','同辈相处严肃，须练松弛感','家宅责任重，早离家宅得成长','对子女严苛，缘分晚而深','土星入本宫正位——以纪律化解竞争债务，服务业医疗业大将','婚姻课题：晚婚或伴侣年长务实','深陷之土——生死研究的哲人','传统信仰，学术苦修，远方多磨砺','事业正位！权威是熬出来的，越老越高','朋友少而精，收益靠时间复利','隐退修心之星，孤寂中出真功夫'],
 罗睺:['自我意识叛逆，不走寻常路','偏财之象，来去皆快','口才犀利，同辈中异军突起','家宅多变动与非常规安排','子女缘独特，晚辈个性强','竞争暗流，防小人口舌','伴侣特立独行，关系打破常规','深研神秘学的天赋，直觉锐利','异教远方之缘，海外突破','事业野心极大，敢走偏门成大事','圈层混杂，机会与风险并至','灵性直觉极强，出世之才'],
 计都:['超脱淡然，人生课题是「我执」','财如流水，钱须过手不留','表达跳跃，同辈缘清冷','家宅漂泊感，心安即是家','子女缘分清浅，晚辈缘精神交流','化解竞争之道是退出与独辟蹊','伴侣间需要空间，关系去繁就简','神秘学大师之配——前世今生的直觉','灵性信仰，苦行远方','事业中幕后军师，功成不必在我','圈层中的独行者，收益去留随缘','解脱之星正位——冥想、疗愈、出世修行的大配置']
};
const YOGA_LIB={
 GajaKesari:{name:'大象狮子格 Gaja Kesari',form:'木星与月亮成四角（1/4/7/10 相位关系）',text:'印占最著名的贵格之一：智慧（木）与情感（月亮）互持，主声望持久、口碑载道、逢难有贵人。人前自带分量，是「德高望重」的底盘。'},
 BudhaAditya:{name:'智日同辉格 Budha-Aditya',form:'太阳与水星同宫',text:'太阳的舞台力与水星的智力合一：聪慧外显、表达杰出，天然适合管理、写作、讲台与一切「以脑成名」的领域。'},
 ChandraMangala:{name:'月火生财格 Chandra-Mangala',form:'月亮与火星同宫',text:'情绪与行动力绑在一起的赚钱组合：敢想敢干，财从冲劲中来；同时情绪起伏直接牵动财务决策，须设冷静期。'},
 Sunapha:{name:'后月聚富格 Sunapha',form:'月亮顺行第二宫有星（除日月罗计）',text:'月亮身后有星：白手起家、自造资产之象，财务独立早。'},
 Anapha:{name:'前月荫贵格 Anapha',form:'月亮逆行第十二宫（即月亮前一宫）有星（除日月罗计）',text:'月亮身前有星：气质沉稳有威仪，健康与名利皆有后盾。'},
 Durudhara:{name:'双月环护格 Durudhara',form:'月亮前后两宫皆有星（除日月罗计）',text:'月亮被环抱：富足有仆使运的现代版——资源左右逢源，一生难陷绝境。'},
 Kemadruma:{name:'孤月格 Kemadruma',form:'月亮前后两宫皆无星且月亮无合相',text:'月亮独悬：早年心绪易孤立无援，宜刻意经营情感支持系统；一旦度过整合期，独处反而淬炼出独立人格。'},
 Amala:{name:'清誉格 Amala',form:'月亮起第十宫有吉星',text:'声誉清白持久：行业里「口碑就是人」的配置，宜走长期主义品牌路线。'},
 Dhana:{name:'财富格 Dhana Yoga',form:'第二宫主与第十一宫主相互关联',text:'财库（2宫）与进账（11宫）打通：正路财富格局，收入结构随大运逐年增厚。'},
 Raja:{name:'王者格 Raja Yoga',form:'角宫（1/4/7/10）之主与三角宫（1/5/9）之主相互关联',text:'掌权之格：平台（角宫）与福报（三角宫）联手，主管理实权与身份跃迁。'},
 NeechaBhanga:{name:'陷而复兴格 Neecha Bhanga',form:'落陷行星的守护星或对宫星成有力配置',text:'「跌到底反而弹起」的逆转格：早年某领域的挫败，反成后半生专业的资本。'},
 Vargottama:{name:'倍数升格 Vargottama',form:'行星在本命与 D9 分盘同星座',text:'力量翻倍确认：该行星所主领域「说到做到」，力量稳定不虚。'}
};
const DASHA_THEME={
 计都:{best:'灵性觉醒、退出旧局、断舍离',watch:'莫名迷失、方向感丢失——不宜重大扩张'},
 金星:{best:'感情婚姻、艺术享受、财务顺境',watch:'享乐与惰性膨胀'},
 太阳:{best:'地位提升、掌权、与权威结缘',watch:'自负与父辈议题'},
 月亮:{best:'情感滋养、安居、人缘上扬',watch:'情绪主导决策'},
 火星:{best:'行动突破、置业、竞争得胜',watch:'急躁冲突与意外'},
 罗睺:{best:'破格逆袭、异域与新兴领域',watch:'欲望膨胀、是非口舌'},
 木星:{best:'贵人、学识、财富与家庭全面扩张',watch:'过度乐观、盲目扩张'},
 土星:{best:'苦功成事、身份确认、长期资产',watch:'压力、拖延与孤独感'},
 水星:{best:'学习、商业、文书与沟通的丰收',watch:'思虑反复、信息过载'}
};

function houseOfSign(sign){
 if(sign==null)return null;
 const s=String(sign);
 return SIGN_INDEX[s] ?? SIGN_INDEX[s+'座'] ?? SIGN_INDEX[s.replace(/座$/,'')] ?? null;
}
function lordOfHouse(house,lagnaIndex){
 const sign=SIGN_LIST[(lagnaIndex+house-1+12)%12];
 return SIGN_LORD[SIGN_INDEX[sign]];
}
// 功能吉凶（Functional Nature）：按行星所主宫位相对上升判定，古典 Parashari 口径。
// 瑜伽主＝同主角宫(4/10)与三角宫(5/9)；命主＝主 1；功能凶＝只主浊宫(6/8/12)；杀主＝主 2/7 而无三角。
export function functionalNature(name,lagnaIndex){
 const ruled=SIGN_LIST.map((s,i)=>SIGN_LORD[i]===name?((i-lagnaIndex+12)%12)+1:null).filter(Boolean);
 if(!ruled.length)return {kind:'shadow',label:'影曜（无本命宫主，按自然吉凶读）',houses:[],detail:'罗睺计都不主星座，吉凶依落宫、相位与所影响之星而定'};
 const has=h=>ruled.includes(h),karma=[4,10].some(has),trikona=[5,9].some(has),dust=[6,8,12].filter(has);
 if(karma&&trikona)return {kind:'yogakaraka',label:'瑜伽主（功能大吉）',houses:ruled,detail:'同主角宫与三角宫——平台（角）与福报（三角）联手，是本盘最可靠的助力星'};
 if(has(1))return {kind:'lagna',label:'本命主（命主星）',houses:ruled,detail:'第一宫之主，自我与人生主轴；它的强弱直接决定「自我发力」的难易度'};
 if(dust.length&&!trikona&&!karma)return {kind:'malefic',label:'功能凶',houses:ruled,detail:`主 ${dust.join('/')} 宫（浊宫）——所主领域多耗损与课题，宜守成、忌猛攻`};
 if(trikona)return {kind:'benefic',label:'功能吉',houses:ruled,detail:`主 ${ruled.filter(h=>[5,9].includes(h)).join('/')} 宫（三角宫）——福报与信念之星，所主领域较易得助`};
 if([2,7].some(has))return {kind:'maraka',label:'杀主（关系宫之主）',houses:ruled,detail:`主 ${ruled.filter(h=>[2,7].includes(h)).join('/')} 宫——关系与合伙议题的开关，主得失转折，非一「凶」字可尽`};
 if(karma)return {kind:'kendra',label:'功能吉（角宫主）',houses:ruled,detail:`主 ${ruled.filter(h=>[4,10].includes(h)).join('/')} 宫（角宫）——掌平台与责任，吉凶随其力量与是否兼主他宫而定`};
 return {kind:'neutral',label:'中性（成长宫主）',houses:ruled,detail:`主 ${ruled.join('/')} 宫——3/11 成长宫，靠主动经营兑现，非天生助力或阻力`};
}
// 大运主星的 Ashtakavarga 兑现窗口：BAV 峰值星座→对应宫位→该宫 SAV 支撑度。
// 规则可核：BAV 峰值＝该星自身得分最高的星座；SAV≥30＝该宫结构支撑充足；行运触发该宫或进入同主小运＝兑现窗口。
export function dashaBavWindow(lord,lagnaIndex,astha){
 const row=astha?.valid&&astha.rows?.find(r=>r.name===lord);
 if(!row?.bav||row.bav.length!==12)return null;
 let peak=0,low=0;for(let i=1;i<12;i++){if(row.bav[i]>row.bav[peak])peak=i;if(row.bav[i]<row.bav[low])low=i;}
 const sav=astha.sav?.[peak];
 return {peakSign:SIGN_LIST[peak],peakHouse:((peak-lagnaIndex+12)%12)+1,peakLord:SIGN_LORD[peak],peakBav:row.bav[peak],
  lowSign:SIGN_LIST[low],lowHouse:((low-lagnaIndex+12)%12)+1,lowBav:row.bav[low],sav,
  support:!Number.isFinite(sav)?'na':sav>=30?'strong':sav>=28?'mid':'weak'};
}
// Jaimini 新增层的安全包装：任一子项异常都不拖垮整份报告。
function jaiminiSafe(fn){try{return fn();}catch{return null;}}
function planetsInHouse(planets,h){return planets.filter(p=>p.house===h);}
function sameSign(a,b){
 const ia=houseOfSign(a?.sign),ib=houseOfSign(b?.sign);
 return ia!=null&&ib!=null&&ia===ib;
}

const norm360=x=>((Number(x)%360)+360)%360;
const relHouse=(from,to)=>(((to??1)-(from??1))%12+12)%12+1; // 从 from 宫起算 to 宫（1-12）
// Neecha Bhanga（陷而复兴）：落陷星的守护星入角宫/同宫互照，或对宫有星照临，即构成解救。
// 只在有恒星黄经（sid）时检测，缺数据时宁可不报——不凭落宫猜落陷。
export function nechaBhanga(v){
 const planets=v?.planets||[],byName=n=>planets.find(p=>p.name===n);
 const moonHouse=byName('月亮')?.house;
 const out=[];
 for(const p of planets){
  const ex=EXALTATION[p.name];
  if(!Number.isFinite(ex)||!Number.isFinite(p.sid))continue;
  const fallSign=Math.floor(norm360(ex+180)/30);
  if(Math.floor(norm360(p.sid)/30)!==fallSign)continue;
  const lord=SIGN_LORD[fallSign],lp=byName(lord),reasons=[];
  let strong=false;
  if(lp?.house){
   const kendraLagna=[1,4,7,10].includes(lp.house);
   const kendraMoon=moonHouse&&[1,4,7,10].includes(relHouse(moonHouse,lp.house));
   const aspect=relHouse(p.house,lp.house);
   if(kendraLagna||kendraMoon){reasons.push(`${lord}为落陷星座主，落${kendraLagna?'本命角宫':'自月亮起角宫'}第${lp.house}宫`);strong=true;}
   else if(aspect===1||aspect===7){reasons.push(`${lord}与落陷星${aspect===1?'同宫':'对宫互照'}`);strong=true;}
  }
  const opposite=planets.filter(q=>q!==p&&!['罗睺','计都'].includes(q.name)&&relHouse(p.house,q.house)===7);
  if(opposite.length){
   const benefic=opposite.filter(q=>['月亮','木星','金星','水星'].includes(q.name));
   reasons.push(`对宫有${opposite.map(q=>q.name).join('、')}照临${benefic.length?'（含吉星，解救有力）':''}`);
   if(!strong&&benefic.length)strong=false; // 仅对宫照临按中等力度读取，不冒充角宫解救
  }
  if(reasons.length)out.push({name:p.name,fallSign,reasons,strength:strong?'强':'中'});
 }
 return out;
}

export function detectYogas(v){
 const planets=v?.planets||[];const byName=n=>planets.find(p=>p.name===n);
 const lagnaIndex=houseOfSign(v?.lagna)??0;
 const moon=byName('月亮'),jup=byName('木星'),sun=byName('太阳'),merc=byName('水星'),mars=byName('火星'),venus=byName('金星'),saturn=byName('土星');
 const found=[];
 const kendraFrom=(a,b)=>{if(!a||!b||!a.house||!b.house)return false;const d=((b.house-a.house)%12+12)%12+1;return [1,4,7,10].includes(d);};
 if(jup&&moon&&moon.house&&kendraFrom(moon,jup))found.push('GajaKesari');
 if(sun&&merc&&sameSign(sun,merc))found.push('BudhaAditya');
 if(moon&&mars&&sameSign(moon,mars))found.push('ChandraMangala');
 const core=planets.filter(p=>!['太阳','月亮','罗睺','计都'].includes(p.name));
 const secondFromMoon=core.filter(p=>((p.house-moon?.house)%12+12)%12===1);
 const twelfthFromMoon=core.filter(p=>((p.house-moon?.house)%12+12)%12===11);
 const conjMoon=core.filter(p=>sameSign(p,moon));
 if(moon&&secondFromMoon.length&&!twelfthFromMoon.length)found.push('Sunapha');
 if(moon&&twelfthFromMoon.length&&!secondFromMoon.length)found.push('Anapha');
 if(moon&&secondFromMoon.length&&twelfthFromMoon.length)found.push('Durudhara');
 if(moon&&!secondFromMoon.length&&!twelfthFromMoon.length&&!conjMoon.length)found.push('Kemadruma');
 const tenthFromMoon=planets.filter(p=>['木星','金星','水星'].includes(p.name)&&((p.house-(moon?.house??1))%12+12)%12===9);
 if(moon&&tenthFromMoon.length)found.push('Amala');
 // Dhana: 2主与11主同宫或互换
 const l2=byName(lordOfHouse(2,lagnaIndex)),l11=byName(lordOfHouse(11,lagnaIndex));
 if(l2&&l11&&sameSign(l2,l11))found.push('Dhana');
 // Raja: 角宫主与三角主同宫
 const kendra=[1,4,7,10],trikona=[1,5,9];let raja=false;
 for(const k of kendra)for(const t of trikona){
  const ka=byName(lordOfHouse(k,lagnaIndex)),ta=byName(lordOfHouse(t,lagnaIndex));
  if(ka&&ta&&sameSign(ka,ta))raja=true;
 }
 if(raja)found.push('Raja');
 // Neecha Bhanga：落陷星得守护星或对宫星解救——须有恒星黄经，缺数据不猜
 if(nechaBhanga(v).length)found.push('NeechaBhanga');
 return found;
}

export function buildVedicDeepReport(v){
 const gloss={};
 const planets=v?.planets||[];
 const rawLagna=String(v?.lagna||'待定');
 const lagna=rawLagna.endsWith('座')?rawLagna:rawLagna+'座';
 const lagnaIndex=houseOfSign(lagna)??0;
 const byName=n=>planets.find(p=>p.name===n);
 const moon=byName('月亮'),sun=byName('太阳');
 const yogas=detectYogas(v);
 const states=p=>{try{return planetStates(p,planets);}catch{return [];}};

 /* 一、上升与人生主轴 */
 const ascLord=SIGN_LORD[lagnaIndex],ascLordP=byName(ascLord);
 const overview=[
  `上升（Lagna，即第一宫起点）落于${lagna}：${LAGAN_THEME[lagna]||'上升星座定人生主轴'}。上升主星为${ascLord}${ascLordP?`，落第${ascLordP.house}宫（${HOUSE_THEME[ascLordP.house]}）`:''}——命主星所在的宫位，就是这张盘持续兑现的主战场。`,
  `月亮（心智与情绪的指针）在${moon?.sign||'—'}第${moon?.house||'—'}宫，${moon?.nakshatra||'—'}宿 Pada ${moon?.pada??'—'}（宿主${moon?.nakLord||'—'}）：安全感与情绪节奏由该宿的节奏展开。太阳（生命力与自我）在${sun?.sign||'—'}第${sun?.house||'—'}宫：${HOUSE_THEME[sun?.house]||'—'}是你投入生命力的领域。`,
  `印占读盘顺序：先上升定「人生的壳」，再月亮定「情绪的芯」，再逐宫主与大运定「何时兑现哪一域」。本报告按此顺序展开，专业术语均附白话。`,
  `盘面采用 ${v?.ayan||'Lahiri'} 恒星黄道、整宫制（Whole Sign：上升所在星座即第一宫，依次排满十二宫）。`
 ];

 /* 二、行星力量评级 */
 const powerRows=planets.map(p=>{
  const st=states(p);
  const dign=st.find(x=>x.startsWith('庙')||x.startsWith('旺'))?'强':st.find(x=>x.startsWith('陷'))?'弱':st.length?'中':'中';
  return {p,st,dign};
 });
 const gradeOf=pw=>{
  const bad=(pw.st.filter(x=>x.startsWith('陷')||x.startsWith('焦')||x.startsWith('战'))).length;
  const good=(pw.st.filter(x=>x.startsWith('庙')||x.startsWith('旺')||x.startsWith('根'))).length;
  const score=good*2-bad*2+(pw.st.some(x=>x.startsWith('逆'))?-1:0);
  return score>=2?['强','■■■■■']:score>=1?['中强','■■■■□']:score===0?['中','■■■□□']:score>=-1?['中弱','■■□□□']:['弱','■□□□□'];
 };
 const powerTable=`<table class="rpt-table"><thead><tr><th>行星</th><th>落宫</th><th>状态</th><th>评级</th><th>力量</th></tr></thead><tbody>${powerRows.map(pw=>{
  const [label,bar]=gradeOf(pw);
  return `<tr><td>${pw.p.name}${pw.p.retro?' ℞':''}</td><td>第${pw.p.house}宫</td><td>${pw.st.join('、')||'平常'}</td><td>${label}</td><td>${bar}</td></tr>`;
 }).join('')}</tbody></table>`;
 const strongs=powerRows.map(pw=>({pw,label:gradeOf(pw)[0]})).filter(x=>x.label==='强'||x.label==='中强').map(x=>x.pw.p.name);
 const weaks=powerRows.map(pw=>({pw,label:gradeOf(pw)[0]})).filter(x=>x.label==='弱').map(x=>x.pw.p.name);
 const powerLines=[
  `行星力量（Sthana Bala 简化版）按庙（自己星座）、旺（入庙）、陷（落陷）、根（Moolatrikona）、逆行、燃烧（离太阳过近）、行星战逐项评估。上表即你的九曜体检单。`,
  strongs.length?`力量最强的行星：${strongs.join('、')}——它们所主的宫位与主题，是你「不费力就比别人好」的领域，选行业、选赛道优先从这里出发。`:'本盘无高力量行星——成败更依赖大运时序与后天深耕，宜走专业积累路线。',
  weaks.length?`需要后天补强的行星：${weaks.join('、')}——其所主领域（${weaks.map(n=>PLANET_NATURE[n]?.slice(0,8)).join('、')}）易成短板，重大决策前多核对事实。`:'本盘无明显落陷行星，底盘平均。',
  `「逆行」（℞）不是坏词：该行星的能量向内走——适合深耕、复盘与内在打磨，不宜外放冒进。`
 ];

 /* 三、Shadbala 六力审计 */
const shad=v?.shadbala||null;
const housesOfPlanet=name=>SIGN_LIST.map((s,i)=>SIGN_LORD[i]===name?((i-lagnaIndex+12)%12)+1:null).filter(Boolean);
gloss['Shadbala']='六力评分：位置、方向、时间月相、动势、自然、七分友谊、相位——判断一颗行星「有没有力气把所主宫位兑现出来」的经典体系';
gloss['Rupas']='Shadbala 的计分单位，60 virupa = 1 Rupa；「参考线」是本实现按经典最低要求保留的对照值，非绝对吉凶分数线';
gloss['Saptavargaja']='七分盘友谊力：行星在 D1/D2/D3/D7/D9/D10/D12 的星座主与它是友是敌，友则助力、敌则耗力';
gloss['Drik']='相位力：火星/木星/土星的特殊相位及其它行星照到本星，吉星加分、凶星减分';
const shadTable=shad?`<table class="rpt-table rpt-shad"><thead><tr><th>行星</th><th>位置</th><th>方向</th><th>时间</th><th>动势</th><th>自然</th><th>七分</th><th>相位</th><th>Rupas/参考</th><th>位次</th><th>判定</th></tr></thead><tbody>${shad.rows.map(r=>`<tr><td>${r.name}${r.retro?' ℞':''}</td><td>${r.sthana.toFixed(0)}</td><td>${r.dig.toFixed(0)}</td><td>${r.paksha.toFixed(0)}</td><td>${r.cheshta}</td><td>${r.naisargika.toFixed(0)}</td><td>${r.saptavargaja.toFixed(0)}</td><td>${r.drik.toFixed(0)}</td><td><b>${r.rupas.toFixed(2)}</b><small>/${Number(r.minimum??0).toFixed(1)}</small></td><td>${r.rank}/7</td><td${r.meets?'':' class="rpt-warn"'}>${r.meets?'足':'补 '+(r.shortfall??0).toFixed(2)}</td></tr>`).join('')}</tbody></table>`:'';
const shadWeak=shad?[...shad.rows].sort((a,b)=>a.rupas-b.rupas):[];
const shadUnder=shad?shad.rows.filter(r=>!r.meets):[];
const shadAllUnder=!!shad&&shad.rows.length>0&&shadUnder.length===shad.rows.length;
const shadUnderText=shadAllUnder
 ?`本盘七曜均未达经典参考线——这不是「全盘无力」的结论：本实现未计 Kala Bala 的 Nathonnatha/Ayana 等分项（合计约 2–4 Rupas），与经典满分口径不同。请按位次与分项短板读取；缺口最大的三颗：${[...shadUnder].sort((a,b)=>Number(b.shortfall)-Number(a.shortfall)).slice(0,3).map(r=>`${r.name} 差 ${Number(r.shortfall).toFixed(2)}（主管第 ${housesOfPlanet(r.name).join('、')||'—'} 宫，短板在${r.weakestPart?.[0]||'分项'}）`).join('；')}。`
 :shadUnder.length
 ?`低于参考线的行星：${shadUnder.map(r=>`${r.name} ${r.rupas.toFixed(2)}/${Number(r.minimum).toFixed(1)}（差 ${Number(r.shortfall).toFixed(2)}；主管第 ${housesOfPlanet(r.name).join('、')||'—'} 宫：${housesOfPlanet(r.name).map(h=>HOUSE_THEME[h]).join('、')||'无本命主管宫'}；短板在${r.weakestPart?.[0]||'分项'} ${Number(r.weakestPart?.[1]??0).toFixed(0)}/60）`).join('；')}。这些领域不是「没有」，而是兑现更依赖外部资源与长期训练——把强宫当杠杆去补，别在弱项上硬碰硬。`
 :'七曜均达到本实现保留的参考线：整体底盘较均衡，仍以位次高低决定资源投放优先级。';
const shadLines=shad?[
 `Shadbala 回答的是「这颗星有没有力气办事」：分数越高，它主管的宫位越能在现实里兑现。60 virupa = 1 Rupa；表中每项为分项 virupa，末列「判定」以本实现保留的经典参考线作对照——它是量纲内的参照，不是绝对吉凶判决，须与位次和短板合看。`,
 `最强 ${shad.strongest}（${shad.rows.find(r=>r.name===shad.strongest)?.rupas.toFixed(2)} Rupas）——它主管的第 ${housesOfPlanet(shad.strongest).join('、')||'—'} 宫，是你本命最「不费力就比别人好」的领域，选赛道优先从这里出发。最弱 ${shad.weakest}（${shad.rows.find(r=>r.name===shad.weakest)?.rupas.toFixed(2)} Rupas），对应领域宜借力、宜后补，不宜强攻。`,
 shadUnderText,
 `相对最弱的三颗，以及各自短在哪一项：${shadWeak.slice(0,3).map(r=>`${r.name}（${r.rupas.toFixed(2)}，第${r.rank}位，短板在${r.weakestPart[0]} ${r.weakestPart[1].toFixed(0)}/60，主管第 ${housesOfPlanet(r.name).join('、')||'—'} 宫——${housesOfPlanet(r.name).map(h=>HOUSE_THEME[h]).join('、')||'本命无主管宫位'}）`).join('；')}。短板项告诉你「该补什么」：庙旺度低宜换战场、方向力低宜借位置、月相力低宜养情绪、动势力低宜主动出击。`,
 `位次与参考线交叉读：${shadAllUnder?'本盘整体低于参考线（量纲差异），位次是唯一可靠的横向刻度——把前三名当资源入口、后三名当预约补短板。':`${shad.rows.filter(r=>r.rank>=5&&r.meets).map(r=>r.name).length?`${shad.rows.filter(r=>r.rank>=5&&r.meets).map(r=>r.name).join('、')} 位次靠后但已过参考线——所主领域仍可用，只是不如头部星省力。`:''}${shadUnder.filter(r=>r.rank<=3).length?`${shadUnder.filter(r=>r.rank<=3).map(r=>r.name).join('、')} 排名靠前却未过参考线——说明全盘整体偏低，宜从命格与大运借势，不宜单靠某一颗星。`:''}${!shadUnder.length&&!shad.rows.filter(r=>r.rank>=5&&r.meets).length?'本盘位次与参考线一致，按排名调度即可。':''}`}`,
 `读法：力量强而所主宫位一般的星，是「有余力可调用的资源」；力量弱而所主宫位关键的星，是「必须提前布防的短板」。两者合看，才是完整的资源调度图。`,
 `口径：${shad.method}`
 ]:['Shadbala 数据待排盘后生成。'];

/* 三附、Graha Yuddha（行星战）专项
 * 口径：水星/金星/火星/木星/土星两两经度差 <1° 即入战（Parashari 标准）。
 * 经度高者胜、低者败——胜者力量增强、败者所主宫位被遮蔽削弱。太阳月亮罗计不参与。
 * 只陈述结构位置（谁与谁战、谁胜谁败、败者所主宫），不给吉凶断言与分数。 */
const WAR_PLANETS=['火星','水星','木星','金星','土星'];
const WAR_ORDER=['火星','水星','木星','金星','土星','罗睺','计都','太阳','月亮'];
const warPairs=[];
for(let i=0;i<planets.length;i++)for(let j=i+1;j<planets.length;j++){
 const a=planets[i],b=planets[j];
 if(!WAR_PLANETS.includes(a.name)||!WAR_PLANETS.includes(b.name))continue;
 const sep=Math.abs(((a.sid-b.sid+540)%360)-180);
 if(sep<1){
  const winner=a.sid>b.sid?a:b,loser=a.sid>b.sid?b:a;
  warPairs.push({a,b,sep,winner,loser,winnerHouse:winner.house,loserHouse:loser.house});
 }
}
const warRows=warPairs.map(w=>{
 const wl=housesOfPlanet(w.loser.name).map(h=>`第${h}宫（${HOUSE_THEME[h]||HOUSE_THEME_ZH[h-1]}）`).join('、')||'无本命主管宫';
 return `<tr><td>${w.a.name}</td><td>${w.b.name}</td><td>${w.sep.toFixed(2)}°</td><td><b>${w.winner.name}</b></td><td>${w.loser.name}</td><td>${wl}</td></tr>`;
}).join('');
const WAR_TABLE_HTML=warRows?`<table class="rpt-table rpt-war"><thead><tr><th>行星A</th><th>行星B</th><th>经度差</th><th>胜者</th><th>败者</th><th>败者所主宫</th></tr></thead><tbody>${warRows}</tbody></table>`:'';
const warIntro=warPairs.length?[
 `Graha Yuddha（行星战）是印占里最常被忽略、却极其关键的力量修正项：当两颗行星在天球上经度接近（本实现按 Parashari 标准口径，经度差小于 1°），它们被认为「打了一仗」。判法是经度高者胜、低者败——胜者的力量被强化，败者的力量被遮蔽削弱。`,
 `【本盘战况】${warPairs.map(w=>`${w.a.name} 与 ${w.b.name} 经度仅差 ${w.sep.toFixed(2)}°，${w.winner.name}（经度更高）胜出，${w.loser.name} 战败`).join('；')}。战败的 ${warPairs.map(w=>w.loser.name).join('、')} 所主管的宫位——${warPairs.map(w=>housesOfPlanet(w.loser.name).map(h=>`第${h}宫（${HOUSE_THEME[h]||HOUSE_THEME_ZH[h-1]}）`).join('、')||'无本命主管宫').join('；')}——其事项更容易反复受阻、需要额外后天补强，不能只按行星自身的庙旺与 Shadbala 分数读。`,
 `怎么用：行星战不是「凶」，而是「力量被重新分配」——胜者那颗星所主的主题此刻更有底气，败者那颗星所主的主题需要你投入更多意识去经营。尤其当战败星同时是命主星或大运主星时，其影响力被削弱这件事要格外留意。本节只陈述结构与联动，不下吉凶断言。`,
 `口径：本实现按 Parashari 标准（经度差 <1° 入战、经度高者胜）识别战对；太阳、月亮、罗睺、计都不参与行星战。行星战只修正力量，不改变行星的庙旺、星宿与所主宫位归属。`
]:[
 `本盘未检出行星战（Graha Yuddha）——七曜中两两经度差均大于 1°，没有行星彼此遮蔽削弱。这是相对顺的配置：每颗星的 Shadbala 分数可直接对应其兑现能力，不需要做行星战的力量修正。`
];
gloss['Graha Yuddha']='行星战：两颗行星经度接近（<1°）即入战，经度高者胜、低者败——胜者力量强化、败者所主宫位被遮蔽削弱，是印占关键的力量修正项';
gloss['行星战胜者']='行星战里经度更高的一方：其力量被强化，所主主题更有底气兑现';

/* 三附、Ashtakavarga 八分点（SAV 校验位 337） */
const astha=v?.ashtakavarga||null;
const HOUSE_THEME_ZH=['自我与身体','财帛与家人','勇气与同辈','家宅与内心','子女与智慧','竞争与服务','婚姻与合作','转化与他财','运势与师长','事业与名望','收益与人脉','消耗与远行'];
gloss['Ashtakavarga']='八分点：七曜按古典吉宫表给十二星座记分，叠加成 Sarvashtakavarga(SAV)，衡量每个宫位的「结构支撑度」——分数高表示承载该主题的资源厚，非吉凶断言';
// v1.5.0：SAV 归并到「谁给的」。只给分数等于说「这宫厚」，说不出「厚在哪儿」——
// 事业宫 32 分由木星独占，与七曜平摊，应对方式完全不同，所以补「主要支撑」一列。
const savTable=astha?.valid?`<div class="rpt-table-wrap"><table class="rpt-table rpt-astha"><thead><tr><th>宫位</th><th>星座</th><th>SAV</th><th>主要支撑（前二曜）</th><th>结构支撑</th></tr></thead><tbody>${astha.byHouse.map(r=>`<tr><td>第${r.house}宫 · ${HOUSE_THEME_ZH[r.house-1]}</td><td>${r.sign}</td><td><b>${r.points}</b></td><td>${(r.contributors||[]).slice(0,2).map(c=>c.name+' '+c.points).join(' · ')||'—'}</td><td>${r.points>=32?'强':r.points>=30?'较强':r.points>=28?'略高':r.points>=25?'中等':r.points>=22?'偏弱':'弱'}${r.diag?.kind==='narrow'?'（单曜）':r.diag?.kind==='broad'?'（分摊）':''}</td></tr>`).join('')}</tbody></table></div>`:'';
// 逐行星 BAV（Bhinnashtakavarga）：SAV 只是叠加结果，行运判断真正用的是「这颗星自己在哪些星座得分高」。
const bavPeak=astha?.valid?astha.rows.map(r=>{
 const top=r.bav.map((v,i)=>({v,i})).sort((a,b)=>b.v-a.v).slice(0,2)
  .map(x=>`${astha.byHouse[x.i].sign}${x.v}分（第${astha.byHouse[x.i].house}宫／SAV ${astha.byHouse[x.i].points}）`);
 return {name:r.name,total:r.total,top:top.join('、')};
}):[];
const bavTable=astha?.valid?`<div class="rpt-table-wrap"><table class="rpt-table rpt-bav"><caption>逐行星 BAV：本盘七曜在十二星座的 bindu 数（≥5 高亮，≤2 低分），行运过境按各星自身一行读取</caption><thead><tr><th>行星</th>${astha.byHouse.map(r=>`<th>${r.sign}</th>`).join('')}<th>合计</th></tr></thead><tbody>${astha.rows.map(r=>`<tr><td>${r.name}</td>${r.bav.map(v=>`<td class="${v>=5?'rpt-bindu-hi':v<=2?'rpt-bindu-lo':''}">${v}</td>`).join('')}<td><b>${r.total}</b>/${r.expected}</td></tr>`).join('')}</tbody></table></div>`:'';
// v1.5.0 Kaksha：星座 30° 等分八段（3°45′），依 土→木→火→日→金→水→月→上升 定段主。
// 这是 Ashtakavarga 的正统主用途——判行运。只说「行运土星在金牛座」精度是一整个星座
// （约 2.5 年），落到 kaksha 才有「何时」可言；判据是段主有没有给这颗星在该星座记过分。
const kxs=astha?.kaksha;
const kxBite=x=>x.hasBindu?'<b>有分</b>':'无分';
const kakshaTable=kxs?.natal?.length?`<div class="rpt-table-wrap"><table class="rpt-table rpt-kaksha"><caption>Kaksha 八分：本命七曜各在自己星座的第几段，以及该段之主有没有给它这一分（时点 ${kxs.transit?.length?'行运见下行':'—'}）</caption><thead><tr><th>曜</th><th>星座</th><th>段 · 段主</th><th>段范围</th><th>判定</th><th>该星座 BAV</th></tr></thead><tbody>${kxs.natal.map(x=>`<tr><td>${x.name}</td><td>${x.sign}</td><td>第 ${x.index+1} 段 · ${x.lordName}</td><td>${x.from}°–${x.to}°</td><td>${kxBite(x)}</td><td>${x.bavAtSign}</td></tr>`).join('')}</tbody></table></div>${kxs.transit?.length?`<div class="rpt-table-wrap"><table class="rpt-table rpt-kaksha"><caption>当前时点行运 Kaksha：${kxs.transit.length} 曜中 ${kxs.withBindu} 曜落「有分」段。无分段的读法是「这段别硬推」，不是「这段会出事」</caption><thead><tr><th>行运曜</th><th>落点</th><th>段 · 段主</th><th>段范围</th><th>判定</th><th>出段</th></tr></thead><tbody>${kxs.transit.map(x=>`<tr><td>${x.name}</td><td>${x.sign} · 本命第 ${x.natalHouse} 宫</td><td>第 ${x.index+1} 段 · ${x.lordName}</td><td>${x.from}°–${x.to}°</td><td>${kxBite(x)}</td><td>${x.daysLeft==null?'—':`约 ${x.daysLeft} 天${x.speed<0?'（逆行）':''}`}${x.remain!=null?' · 余 '+x.remain+'°':''}</td></tr>`).join('')}</tbody></table></div>`:''}`:'';
const asthaHtml=savTable+bavTable+kakshaTable;
const asthaLines=astha?.valid?[
 `Ashtakavarga 是印占自己的「结构评分」：七曜各自按 BPHS 吉宫表给十二星座记 1 分，叠加成 Sarvashtakavarga（SAV），本盘总分 ${astha.total}（校验位 337，已通过）。每宫基准约 28 分，高者结构厚、低者需后天补。第一张表看结构，第二张表看逐星自身的得分分布。`,
 `最厚是第 ${astha.strongest.house} 宫（${astha.strongest.sign} ${astha.strongest.points} 分，主${HOUSE_THEME_ZH[astha.strongest.house-1]}）——这块领域天生的支撑资源较足，起步相对省力。最薄是第 ${astha.weakest.house} 宫（${astha.weakest.sign} ${astha.weakest.points} 分，主${HOUSE_THEME_ZH[astha.weakest.house-1]}）——不是凶，而是结构偏薄，宜以习惯、团队与长期经营补足。`,
 `逐星 BAV 与行运落点：${bavPeak.map(x=>`${x.name} 的高分星座为 ${x.top}`).join('；')}。按 BPHS 过境用法，行运行星进入自己 BAV 高的星座时，其主管事项推进较顺；若该星座同时 SAV≥30，则是「自身助力 × 舞台支撑」叠加，优先把重要动作放在这类时段；落在自己 BAV≤2 的星座时宜守成、复核细节。`,
 `三张表合看：SAV 回答「哪个宫的资源厚」，BAV 回答「哪颗星走到哪里能借力」，Kaksha 回答「这个月在星座的哪一段」。前两者是长期底盘与时机选择，Kaksha 才是古典 Ashtakavarga 的主用途——把行运判断从「进了哪个星座」缩到 3°45′。只讲 SAV 不讲 BAV 与 Kaksha，等于把印占最实用的一套过境工具丢掉了一半。`,
 `段主判据：当前行运 ${kxs?.transit?.length||0} 曜中有 ${kxs?.withBindu??0} 曜落在「有分」段。所谓有分，是该段之主在这颗星自己的 BAV 里为它所在的星座记过 1 分；无分即该段没有这份支撑，宜守成、复核细节、把动作推后到下一段，而不是判定此段出事。`, 
 `读法：SAV/BAV 均为「结构支撑度与相对助力」而非事件预测。它与 Shadbala（行星自身力气）互补——一个看「舞台厚不厚」，一个看「演员强不强」，合看才是完整判断。`,
 `口径：${astha.method}。本表只给 D1 的 BAV/SAV，未做 Prastara/Trikona/Ekadhipati 还原，故过境读法只作相对参考，不与还原后数值混用。`
]:['Ashtakavarga 数据待排盘后生成，或本盘校验未通过（总分不等于 337）——校验不过不显示分数，避免错误查表误导。'];

/* 四、Yoga 命格识别 */
 const nb=nechaBhanga(v);
 const yogaLines=yogas.map(k=>{const y=YOGA_LIB[k];gloss[y.name.split(' ')[0]]=y.form;return `【${y.name}】构成：${y.form}。判读：${y.text}`;});
 if(yogas.includes('NeechaBhanga')&&nb.length)yogaLines.push(`本盘解救路径：${nb.map(x=>`${x.name}落陷于${SIGN_LIST[x.fallSign]}——${x.reasons.join('；')}（${x.strength}解救）`).join('；')}。即「跌到底反而弹起」有具体凭据，不是套话。`);
 const yogaSec=yogaLines.length?[...yogaLines,`Yoga 是印占「命格」的核心——多格成立时看相互是否同主题（同主星、同宫位）叠加；不同主题则各有兑现年份，随大运轮播。`]:['本盘按传统 12 式常见 Yoga 逐项检测：未检出成立条件。这不代表命差——无 Yoga 之盘成败更看行星力量评级与大运配合，后天选择权重更大。'];

 /* 四、九曜逐星落宫详解 */
 const planetRows=planets.map(p=>`<li><b>${p.name}${p.retro?' ℞':''} · ${p.sign} · 第${p.house}宫（${HOUSE_THEME[p.house]}）${p.nakshatra?` · ${p.nakshatra}宿`:''}</b><span>${PLANET_NATURE[p.name]}。${(PLANET_HOUSE[p.name]||[])[(p.house||1)-1]||'落宫主题见宫位详解'}${states(p).length?`（状态：${states(p).join('、')}）`:''}。宿主${p.nakLord||'—'}所落的宫，是该行星能量的现实落点。</span></li>`).join('');
 const planetSec=`<ul class="rpt-list">${planetRows||'<li>九曜数据待排盘后生成。</li>'}</ul>`;

 /* 五、Vimshottari 大运逐运详批 */
 const dashas=v?.dashas||[];
 const dashaRows=dashas.map(d=>{
  const lordP=byName(d.lord),theme=DASHA_THEME[d.lord]||{};
  const house=lordP?.house,houseTheme=HOUSE_THEME[house]||'';
  const dign=lordP?gradeOf({p:lordP,st:states(lordP)})[0]:'—';
  const fn=functionalNature(d.lord,lagnaIndex),bw=dashaBavWindow(d.lord,lagnaIndex,astha);
  const fnTag=fn.kind==='yogakaraka'?'★瑜伽主':fn.kind==='malefic'?'▲功能凶':fn.kind==='benefic'?'☆功能吉':fn.kind==='maraka'?'◇杀主':fn.kind==='lagna'?'◆命主':fn.label;
  const savText=bw?`【兑现窗口】${d.lord}在本命 BAV 峰值落${bw.peakSign}（${bw.peakBav}分，满分7），对应第${bw.peakHouse}宫（${HOUSE_THEME[bw.peakHouse]}），该宫 SAV ${bw.sav??'—'}${bw.support==='strong'?'（≥30，结构支撑厚，此运主题较易落地）':bw.support==='mid'?'（中等支撑，兑现须借流年触发）':bw.support==='weak'?'（＜30，结构偏薄，主题打折、宜放低预期）':''}；行运行星过${bw.peakSign}或入${bw.peakLord}小运时，是该运主题的高概率触发点。`:'';
  return `<li class="${d.active?'rpt-now':''}"><b>${d.lord}大运 · ${(d.start||'').slice(0,10)} 至 ${(d.end||'').slice(0,10)} · ${d.years||''}年${d.active?' · 【当前大运】':''}</b><span>主星落第${house||'—'}宫（${houseTheme}），力量评级${dign}。该运主轴：${theme.best||''}${theme.watch?'；须防：'+theme.watch:''}。<b class="rpt-dasha-fn fn-${fn.kind}">${fnTag}</b>：${fn.detail}${fn.houses.length?`（${d.lord}主第${fn.houses.join('、')}宫）`:''}。${savText}${dign==='弱'?'　主星偏弱，此运主题打折呈现，宜稳不宜攻。':''}</span></li>`;
 }).join('');
 const dashaSec=dashaRows?`<ul class="rpt-list rpt-decades">${dashaRows}</ul>`:'大运数据待排盘后生成。';
 const dashaIntro=[
  `Vimshottari（毗姆沙达里）大运：以月亮出生星宿起排，九曜轮值共 120 年——印占最重要的「人生时刻表」。当前余额：出生大运还余 ${Number(v?.balanceYears||0).toFixed(2)} 年（按月亮在宿内的位置折算）。`,
  `大运判读四步：①主星本命落宫＝此运舞台；②主星力量评级＝演出质量；③功能吉凶（瑜伽主/功能凶/杀主）＝这颗星「站在哪一边」，由它所主宫位相对上升决定；④Ashtakavarga 兑现窗口＝主星 BAV 峰值星座对应的宫位、该宫 SAV 支撑度，指出此运主题最可能落地的领域与触发点。副运（Antar）主星再定该运内的波段，可四级下钻到细运与微运。`,
  `功能吉凶不是自然吉凶：木星「自然吉」，但若它主上升的 6/8/12 宫，在本盘就是功能凶——判运以「为这个上升做了什么」为准，不背经典标签。瑜伽主（同主角宫与三角宫）是公认最稳的助力配置；杀主（主 2/7 宫）司关系与得失转折。`
 ];

 /* 五b、当前与下一大运的 Antardasha（小运）细分 */
 const SEQ=['计都','金星','太阳','月亮','火星','罗睺','木星','土星','水星'];
 const SEQ_YEARS={计都:7,金星:20,太阳:6,月亮:10,火星:7,罗睺:18,木星:16,土星:19,水星:17}; // 合计 120 年
 const antarLines=[];
 try{
  const fmt=d=>d instanceof Date?d.toISOString().slice(0,10):String(d||'').slice(0,10);
  const activeIdx=dashas.findIndex(d=>d.active);
  const pickIdxs=[activeIdx,activeIdx+1].filter(i=>i>=0&&i<dashas.length);
  for(const mi of pickIdxs){
   const M=dashas[mi];
   const s=new Date(M.start).getTime(),e=new Date(M.end).getTime();
   if(!Number.isFinite(s)||!Number.isFinite(e))continue;
   const T=e-s;
   const startIdx=SEQ.indexOf(M.lord);
   const subs=SEQ.map((_,i)=>SEQ[(startIdx+i)%9]).map((lord,i,all)=>{
    const ratio=SEQ_YEARS[lord]/120;
    const prev=all.slice(0,i).reduce((sum,x)=>sum+SEQ_YEARS[x]/120,0);
    return {lord,start:new Date(s+T*prev),end:new Date(s+T*(prev+ratio)),years:(T*ratio)/(365.2425*86400000)};
   });
   const subLordP=byName(subs[0].lord);
   // 当前小运锚点：优先跟随所选时点 v.at，避免时点报告出现「当前大运=所选时点、当前小运=系统现在」的自相矛盾
   const anchorMs=v?.at?Date.parse(v.at):Date.now();
   const now2=Number.isFinite(anchorMs)?anchorMs:Date.now();
   const dBw=dashaBavWindow(M.lord,lagnaIndex,astha);
   const rows=subs.map(x=>{
    const lp=byName(x.lord),theme=DASHA_THEME[x.lord]||{};
    const isNow=x.start.getTime()<=now2&&now2<x.end.getTime();
    const isWindow=!!(dBw&&x.lord===dBw.peakLord);
    return `<li class="${isNow?'rpt-now':''}"><b>${M.lord}运之${x.lord}小运 · ${fmt(x.start)} 至 ${fmt(x.end)}${isNow?' · 【当前小运】':''}${isWindow?' · ★兑现波段':''}</b><span>${x.lord}主星${lp?`落第${lp.house}宫（${HOUSE_THEME[lp.house]}）`:''}。主轴：${theme.best||''}${theme.watch?'；防：'+theme.watch:''}。判读＝大运舞台（${M.lord}）×小运波段（${x.lord}）：${M.lord===x.lord?`小运与大运同主——该波段大运主题以最强音呈现，是整段大运的定点年。`:`以${x.lord}的方式兑现${M.lord}的议题（如${M.lord}运遇${x.lord}小运：${theme.best||'见上'}）。`}${isWindow?`【★兑现波段】${x.lord}主${dBw.peakSign}——正是${M.lord}大运主星 BAV 峰值星座（对应第${dBw.peakHouse}宫，SAV ${dBw.sav??'—'}），此小运最可能把本运主题落地，重点把握。`:''}</span></li>`;
   }).join('');
   antarLines.push(`<li class="rpt-group"><b>${M.lord}大运（${fmt(M.start)} 至 ${fmt(M.end)}）内的九段小运</b><ul class="rpt-list">${rows}</ul></li>`);
   /* 细运 Pratyantar：把「当前小运」再切九段。印占实务里「定到月」靠的就是这一层——
      大运定十年主题、小运定一两年波段、细运定到两三个月，三级叠加才谈得上应期。 */
   const curSub=subs.find(x=>x.start.getTime()<=now2&&now2<x.end.getTime());
   if(mi===activeIdx&&curSub){
    const ppT=curSub.end.getTime()-curSub.start.getTime(),ppIdx=SEQ.indexOf(curSub.lord);
    if(Number.isFinite(ppT)&&ppT>0&&ppIdx>=0){
     const pps=SEQ.map((_,i)=>SEQ[(ppIdx+i)%9]).map((lord,i,all)=>{
      const ratio=SEQ_YEARS[lord]/120;
      const prev=all.slice(0,i).reduce((sum,x)=>sum+SEQ_YEARS[x]/120,0);
      const st=new Date(curSub.start.getTime()+ppT*prev),en=new Date(curSub.start.getTime()+ppT*(prev+ratio));
      return {lord,start:st,end:en,isNow:st.getTime()<=now2&&now2<en.getTime()};
     });
     const ppRows=pps.map(x=>`<li class="${x.isNow?'rpt-now':''}"><b>${x.lord} · ${fmt(x.start)} 至 ${fmt(x.end)}${x.isNow?' · 【当前细运】':''}</b><span>${x.isNow?'当下这两三个月的主调星：小事看它落宫，大事看它是否有本命吉瑜伽或凶克——细运只定「近月触发」，不改大运给出的人生主题。':`${x.lord}值班——该星所在宫位的议题在这两三个月里被提到台前。`}</span></li>`).join('');
     antarLines.push(`<li class="rpt-group"><b>细运 Pratyantar · ${curSub.lord}小运（${fmt(curSub.start)} 至 ${fmt(curSub.end)}）内的九段</b><ul class="rpt-list">${ppRows}</ul></li>`);
    }
   }
  }
 }catch{/* 小运计算异常时静默跳过，不影响主报告 */}
 const antarSec=antarLines.length?`<ul class="rpt-list rpt-decades">${antarLines.join('')}</ul>`:'小运数据待排盘后生成。';
 const antarIntro=[
  `Antardasha（小运/副运）：每段大运内部再按九曜比例切分为九段小运——小运主星落宫决定「这一两年的波段剧情」。上表列出当前大运与下一大运的全部小运及起止日期，【当前小运】即当下所在波段。`,
  `判读：大运定舞台（十年之约），小运定剧目（一两年之内）——木星大运里的土星小运，扩张主题暂时让位于验收与责任；土星大运里的金星小运，苦功之中开一扇享受与感情的窗。重叠看：小运主星若与命格（Yoga）之星同星，该波段即命格兑现期。`,
  `【★兑现波段】是交叉验证的结果：该小运主星所主的星座，恰是大运主星 BAV 得分最高的星座（且该宫 SAV 支撑已在大运章列出）。「运的主题」与「星的强宫」在此重合，是传统 Ashtakavarga 判定「何时兑现」的核心方法，比单看小运落宫更进一层。`
 ];
 /* 六、分盘与专项 */
 const vargaLines=[];
 let vargaTable='';
 // 十三种经典分盘各自的专项读法：命主落宫 × 该分盘主题，逐盘成句而非同一模板复读。
 const VARGA_FOCUS={
  2:'财帛的根基与家族资源——命主落宫定「钱从哪里长出来」',
  3:'手足同侪与勇气——命主落宫定同辈助力还是竞争',
  4:'不动产、家宅与母亲——命主落宫定安身之所的成色',
  7:'子女、创作与智力——命主落宫定才华与子息的兑现',
  9:'婚姻内在与后半生——命主落宫定亲密关系里的真我',
  10:'事业与公众身份——命主落宫定事业表达的实际舞台',
  12:'父母与传承——命主落宫定长辈缘与根基滋养',
  16:'享乐、情感与床笫——命主落宫定愉悦能力与该守的分寸',
  20:'灵修、解脱与因果——命主落宫定出离倾向与精神归处',
  24:'学问、言语与记忆——命主落宫定学习能力与表达的厚度',
  27:'潜能与内在力量——命主落宫定性格底色与暗藏的驱动力',
  30:'灾厄与考验——命主落宫定易受冲击的领域与化解方向',
  60:'因果与整体命格——命主落宫定全盘气势的落点（D60 亦用于校验各分盘）'
 };
 const VARGA_ORDER=[2,3,4,7,9,10,12,16,20,24,27,30,60];
 if(Number.isFinite(v?.ascSid)){
  try{
   const vargaRows=[];
   for(const n of VARGA_ORDER){
    const d=divisional(v,n);
    const lordName=SIGN_LORD[d.lagnaIndex];
    const lordP=d.planets.find(p=>p.name===lordName);
    const occ=d.planets.filter(p=>p.house===1&&!['罗睺','计都'].includes(p.name)).map(p=>p.name);
    const vargottama=planets.filter(p=>{const q=d.planets.find(x=>x.key===p.key);return q&&houseOfSign(p.sign)===houseOfSign(q.sign);}).map(p=>p.name);
    const grade=lordP?([1,4,7,10].includes(lordP.house)?'角宫·有力':[2,5,8,11].includes(lordP.house)?'续宫·中平':'果宫·偏弱'):'—';
    vargaRows.push({n,lagna:d.lagna,lordName,lordHouse:lordP?.house??null,occ,vargottama,grade});
   }
   // 表格：十三盘一览（含当前高亮 D9/D10 两个重点盘）
   vargaTable=`<table class="rpt-table rpt-varga"><thead><tr><th>分盘</th><th>主题</th><th>上升</th><th>命主·落宫</th><th>宫力</th><th>本宫星</th></tr></thead><tbody>${
    vargaRows.map(r=>`<tr class="${r.n===9||r.n===10?'rpt-now':''}"><td><b>D${r.n}</b></td><td>${VARGAS[r.n]||'—'}</td><td>${r.lagna}</td><td>${r.lordName}${r.lordHouse?` · 第${r.lordHouse}宫`:''}</td><td>${r.grade}</td><td>${r.occ.join('、')||'—'}</td></tr>`).join('')
   }</tbody></table>`;
   gloss['D9 分盘']='把每个星座九等分重排的盘，专看婚姻、内在成熟度与后半生兑现度';
   gloss['D10 分盘']='十等分重排，专看事业表达的盘';
   gloss['Vargottama']='行星在本命与某分盘落在同一星座，力量在此领域「加倍确认」，说到做到';
   // 重点盘 D9/D10 保留原有深解；其余盘按专项逐条成句
   const d9=vargaRows.find(r=>r.n===9),d10=vargaRows.find(r=>r.n===10);
   vargaLines.push(`D9（${VARGAS[9]}）：上升${d9.lagna}，命主${d9.lordName}${d9.lordHouse?`落第${d9.lordHouse}宫（${HOUSE_THEME[d9.lordHouse]}）`:''}。D9 与 D1 命主不同宫时，人前形象与亲密关系中的真我并不一致：伴侣认的是 D9 里那个你。`);
   vargaLines.push(`D10（${VARGAS[10]}）：上升${d10.lagna}，命主${d10.lordName}${d10.lordHouse?`落第${d10.lordHouse}宫（${HOUSE_THEME[d10.lordHouse]}）`:''}。事业表达的真正落点看 D10：D1 十宫定方向，D10 定成色。`);
   for(const r of vargaRows.filter(r=>r.n!==9&&r.n!==10)){
    vargaLines.push(`D${r.n}（${VARGAS[r.n]}）：${VARGA_FOCUS[r.n]}——本盘上升${r.lagna}，命主${r.lordName}${r.lordHouse?`落第${r.lordHouse}宫（${HOUSE_THEME[r.lordHouse]}），${r.grade}`:'，落宫待考'}。${r.occ.length?`本宫坐${r.occ.join('、')}——该专项的核心动力就落在这里。`:'本宫无星，主题靠宫主星从别处牵引。'}${r.vargottama.length?`　${r.vargottama.join('、')}在本命与本盘同星座（Vargottama），此领域力量得到加倍确认。`:''}`);
   }
  }catch{
   vargaLines.push('分盘计算异常，已跳过（不影响其余章节）。');
  }
 }else{
  vargaLines.push('分盘数据待完整星历支持后生成（D9 关系与 D10 事业专项）。');
 }
 const vargaSec=[...vargaLines,'分盘原则：D1 是前提，分盘只回答专项问题——D9 断婚姻内在，D10 断事业成色，D7 断子息；脱离 D1 单看分盘必失其准。'];

 /* 八、十二宫力量审计（Bhava Bala） */
const bhava=v?.bhavaBala||null;
gloss['Bhava Bala']='宫位力量：把宫主星的六力得分、宫内吉凶星与罗计干扰合成一个分数，用来比较十二宫谁强谁弱、资源该往哪投';
const bhavaTable=bhava?`<table class="rpt-table rpt-bhava"><thead><tr><th>宫位</th><th>星座</th><th>宫主</th><th>宫内</th><th>宫主力</th><th>评分</th><th>评级</th></tr></thead><tbody>${bhava.rows.map(r=>`<tr${r.grade==='弱'?' class="rpt-warn"':''}><td>${r.house} · ${r.theme}</td><td>${r.sign}</td><td>${r.lord}</td><td>${r.occupants.join('、')||'—'}</td><td>${r.lordPower.toFixed(1)}</td><td><b>${r.score.toFixed(1)}</b></td><td>${r.grade}</td></tr>`).join('')}</tbody></table>`:'';
const bhavaTop=bhava?[...bhava.rows].sort((a,b)=>b.score-a.score):[];
const bhavaLines=bhava?[
 `同一个盘里，十二宫不是一样「厚」的。宫主星有力量、宫内有吉星，这一宫的事就办得顺；宫主弱、宫内凶星多，这一宫就得多花力气。`,
 `最强的三宫：${bhavaTop.slice(0,3).map(r=>`第${r.house}宫（${r.theme}，${r.score.toFixed(1)}，${r.grade}）`).join('；')}——这是你本命的资源富集区，重大目标优先借这三股力。`,
 `最弱的三宫：${[...bhavaTop].reverse().slice(0,3).map(r=>`第${r.house}宫（${r.theme}，${r.score.toFixed(1)}，${r.grade}）`).join('；')}——不是「没有」，而是要靠规划、搭档与时间来补，别指望一蹴而就。`,
 `用法：把「最强宫」当杠杆——用强宫的资源去补弱宫的缺口（例如十宫强而七宫弱，就以事业平台去经营关系）；这是印占里最实用的一条资源调度原则。`,
 `口径：${bhava.method}`
]:['宫位力量数据待排盘后生成。'];

/* 八b、Yogini Dasha 八女神短周期运（与 Vimshottari 并行互参） */
const yg=v?.yogini||null;
const ygValid=!!(yg?.valid&&yg.list?.length);
const ygCur=ygValid?yg.current:null;
const ygCurIdx=ygCur?.i??-1;
// 起运依据说明：把「宿序 +3 取余 8」与余额口径写成可核的步骤
const ygIntro=ygValid?[
 `Yogini Dasha（八女神大运）是与 Vimshottari 并行的一套短周期宿曜运：八位 Yogini 各主 1–8 年，一轮 36 年，终身反复。它同样从月亮出生星宿起排，但周期短、转段快，北印度许多师承拿它与 Vimshottari 交叉验证同一件事的应期——两套表在某年「指同一宫、同一星」时，那个时间点的分量就加重。`,
 `本盘起运：月亮在${yg.nakNo}宿（${moon?.nakshatra||'—'}），宿序 ${yg.nakNo} + 3 = ${yg.nakNo+3}，除以 8 取余${yg.start.index===7?'为 0（当第 8 位 Sankata）':'得 '+((yg.nakNo+3)%8)}，故出生起运为${yg.start.zh}（${yg.start.name}，主${yg.start.lord}）。月亮在该宿内已行 ${yg.nakDegree}°／13°20′，尚余 ${(yg.remainRatio*100).toFixed(0)}%，折算出生后这段还余 ${yg.balanceYears.toFixed(2)} 年。`,
 `判读方法：Yogini 主星决定这一段的「气质」，仍回到本命看它的落宫、力量与功能吉凶（同第七章四步法）；段内八小运（Antardasha）按时长比例再切，用来把 1–8 年缩小到月级窗口。它不取代 Vimshottari——两表一致处加权，冲突处各依自身口径，不混着套。`
]:['Yogini 大运数据待排盘后生成。'];
// 八段大运表（当前一轮 8 段，取含当前段的那一轮）
const ygRound=ygValid?Math.floor(Math.max(0,ygCurIdx)/8):0;
const ygSlice=ygValid?yg.list.slice(ygRound*8,ygRound*8+8):[];
const ygRows=ygSlice.map(s=>{
 const lordP=byName(s.lord),fn=functionalNature(s.lord,lagnaIndex);
 const fnTag=fn.kind==='yogakaraka'?'★瑜伽主':fn.kind==='malefic'?'▲功能凶':fn.kind==='benefic'?'☆功能吉':fn.kind==='maraka'?'◇杀主':fn.kind==='lagna'?'◆命主':fn.label;
 return `<tr class="${s.active?'rpt-now':''}"><td><b>${s.zh}</b></td><td>${s.name}</td><td>${s.lord}${lordP?` · 第${lordP.house}宫`:''}</td><td>${s.years} 年</td><td>${s.ageStart}–${s.ageEnd} 岁</td><td><span class="rpt-dasha-fn fn-${fn.kind}">${fnTag}</span></td></tr>`;
}).join('');
const ygTable=ygRows?`<table class="rpt-table rpt-yogini"><thead><tr><th>Yogini</th><th>名称</th><th>主星·落宫</th><th>年数</th><th>年龄区间</th><th>功能</th></tr></thead><tbody>${ygRows}</tbody></table>`:'';
// 当前段与下一段的八小运
const ygAntarHtml=ygValid?(()=>{
 const picks=[ygCurIdx,ygCurIdx+1].filter(i=>i>=0&&i<yg.list.length);
 return picks.map(mi=>{
  const M=yg.list[mi];
  const rows=M.antardashas.map(a=>`<li class="${a.active?'rpt-now':''}"><b>${a.zh}（${a.lord}）小运 · ${a.ageStart}–${a.ageEnd} 岁${a.active?' · 【当前小运】':''}</b><span>${a.years.toFixed(2)} 年。以${a.lord}的方式兑现${M.zh}（${M.lord}）这一段的主题。${M.lord===a.lord?'主运与小运同主——本段主题最强音。':''}</span></li>`).join('');
  return `<li class="rpt-group"><b>${M.zh}（${M.name} · ${M.ageStart}–${M.ageEnd} 岁）段内八小运</b><ul class="rpt-list">${rows}</ul></li>`;
 }).join('');
})():'';
const ygSecHtml=ygAntarHtml?`<ul class="rpt-list rpt-decades">${ygAntarHtml}</ul>`:'';
const ygLines=ygValid&&ygCur?[
 `当前 Yogini：${ygCur.zh}（${ygCur.name}，主${ygCur.lord}），${ygCur.ageStart}–${ygCur.ageEnd} 岁——${ygCur.theme}。把这段落到本命：${byName(ygCur.lord)?`主星${ygCur.lord}落第${byName(ygCur.lord).house}宫（${HOUSE_THEME[byName(ygCur.lord).house]}），力量${gradeOf({p:byName(ygCur.lord),st:states(byName(ygCur.lord))})[0]}`:'主星数据待排盘后生成'}，即这一段的主轴落点。`,
 `对照 Vimshottari：${dashas.find(d=>d.active)?.lord||'当前大运'}大运（${(dashas.find(d=>d.active)?.start||'').slice(0,10)} 起）与${ygCur.zh}段并行。两表若都指向同一宫或同一主星，该主题的双重加持更明确；若指向不同领域，则以 Vimshottari 为主轴、Yogini 为节奏参照，勿强行合并。`,
 `口径：${yg.method}`
]:[];

/* 九、岁运 Varshaphala */
const vs=v?.varshaphala||null;
gloss['Varshaphala']='太阳返照岁运：太阳回到出生时所在黄经的那一刻重新起盘，专门看「这一年」的主题';
gloss['Muntha']='岁运盘里的年度敏感点：自本命上升每年进一宫，指这一年的关注落在哪一域';
const vsLocal=vs?(()=>{const tz=Number(vs.tz??8);const d=new Date(+new Date(vs.returnUtc)+tz*3600000);return d.toISOString().slice(0,16).replace('T',' ');})():'';
const vsLordRow=vs&&shad?shad.rows.find(r=>r.name===vs.yearLord.name):null;
const vsSec=vs?[
 `岁运盘于 ${vsLocal}（出生地时间）起盘——太阳回到你出生时所在的黄经，这一年的「年度命盘」由此成立。本命回答「你是谁」，岁运回答「今年轮到什么」。`,
 `返照上升 ${vs.chart.lagna}：这一年的整体气质与出手方式。年度主星为${vs.yearLord.name}${vs.yearLord.house?`，在返照盘落第${vs.yearLord.house}宫（${HOUSE_THEME[vs.yearLord.house]}）`:''}${vs.yearLord.retro?'，且逆行——今年的主题偏向内省、复盘与延迟兑现':''}${vsLordRow?`；其本命六力为 ${vsLordRow.rupas.toFixed(2)} Rupas，在七曜中排第 ${vsLordRow.rank} 位`:''}。${vsLordRow?(vsLordRow.rank<=3?'年主星力量靠前，这一年的计划推得动，适合主动出击。':vsLordRow.rank>=6?'年主星在七曜中偏弱，今年宜守成、宜调整，把资源留给下一个强运年。':'年主星力量居中，成败看你投入的节奏与执行密度。'):''}`,
 `Muntha 落第 ${vs.muntha.house} 宫（${vs.muntha.sign}）：今年的焦点在「${vs.muntha.theme}」。Muntha 每年进一宫，十二年走完一圈——它指的那一宫，就是这一年最容易发生实质变化的生活领域。`,
 `怎么用：把年度目标对着 Muntha 的宫位定，用年主星的方式去推进。${vs.muntha.house===1?'Muntha 在命宫：今年是「重启自我」的一年，形象、健康与人生方向都会有实质调整。':vs.muntha.house===10?'Muntha 在事业宫：今年事业与公开身份是主战场，值得把资源压过来。':vs.muntha.house===7?'Muntha 在伴侣宫：今年关系与合作是主线，单身者易有实质进展。':vs.muntha.house===4?'Muntha 在家宅宫：今年重心回到家人、居所与内心，宜安定。':vs.muntha.house===2||vs.muntha.house===11?'Muntha 在财帛/收益宫：今年是财务结构变化年，收入与支出都值得重新规划。':vs.muntha.house===5?'Muntha 在子女与智慧宫：今年利创作、学习与添丁。':vs.muntha.house===6?'Muntha 在竞争与健康宫：今年宜处理旧账、整顿身体与工作节奏。':vs.muntha.house===8?'Muntha 在转化宫：今年是深水区，宜研究、宜转型，不宜冒进。':vs.muntha.house===9?'Muntha 在运势宫：今年利远行、进修、拜师与信念升级。':vs.muntha.house===3?'Muntha 在勇气宫：今年利学习、表达与短途奔波。':'Muntha 在消耗宫：今年宜收尾、宜休养、宜幕后布局。'}`,
 `口径：${vs.method}`
]:['岁运盘数据待排盘后生成。'];

/* 十、人生格局总结 */
 const t10=planets.filter(p=>p.house===10).map(p=>p.name),t2=planets.filter(p=>p.house===2).map(p=>p.name),t7=planets.filter(p=>p.house===7).map(p=>p.name),t6=planets.filter(p=>p.house===6).map(p=>p.name);
 const lordHouseOf=h=>{const lord=byName(lordOfHouse(h,lagnaIndex));return lord?`第${lord.house}宫（${HOUSE_THEME[lord.house]}）`:'待考';};
 const lifePattern=[
  `事业格局：第10宫（事业与公开身份）${t10.length?'坐'+t10.join('、'):`为空宫——宫主${lordOfHouse(10,lagnaIndex)}落${lordHouseOf(10)}`}。${t10.length?`十宫之星所主：${t10.map(n=>PLANET_HOUSE[n]?.[9]).filter(Boolean).join('；')}。`:''}配合 D10 命主落宫，即为你的事业赛道坐标。`,
  `财富格局：第2宫（财库）${t2.length?'坐'+t2.join('、'):`空宫——宫主${lordOfHouse(2,lagnaIndex)}`}；第11宫（进账）主为${lordOfHouse(11,lagnaIndex)}，落${lordHouseOf(11)}${yogas.includes('Dhana')?'；【财富格成立】财库与进账之主已关联——收入结构有复利基因':'；未见经典财富格——财富靠行星力量与大运逐段积累'}。`,
  `婚姻格局：第7宫（伴侣与合作）${t7.length?'坐'+t7.join('、'):`空宫——宫主${lordOfHouse(7,lagnaIndex)}`}。${t7.length?t7.map(n=>PLANET_HOUSE[n]?.[6]).filter(Boolean).join('；'):''}D9 的命主落宫进一步定婚姻成熟度（见第六章）。金星与月亮的力量评级是感情质量的两个总开关。`,
  `健康格局：第6宫（竞争与债务，传统兼看病厄）${t6.length?'坐'+t6.join('、'):'空宫'}。土星、太阳与上升主星的力量评级决定底盘精力；落陷或燃烧之行星所主的身体功能宜早做长期保养。此为传统象意，不替代医疗诊断。`,
  `总评：本盘以${lagna}立命，${yogas.length?`成立 ${yogas.length} 组命格（${yogas.map(k=>YOGA_LIB[k].name.split(' ')[0]).join('、')}）`:'无经典命格成立'}，力量最强领域为${strongs[0]||'综合均衡'}。人生节奏遵循 Vimshottari 时刻表——在强运进取、弱运蓄力，即为「知命而后善用其命」。`,
  `本报告由盘面行星、宫位、星宿、Yoga 与大运数据逐条推导。Jyotish 为传统术数文化，供自我观察与时机参考，不构成事实预测、投资、医疗或婚姻决策依据。`
 ];

 /* 十二·五、Jaimini 派专项：Karaka / Chara Dasha / Arudha Lagna（与 Parashari 并行的另一套读法） */
 const jK=jaiminiSafe(()=>jaiminiKarakas(planets));
 const jReading=jaiminiSafe(()=>karakaHouseReading(jK,lagnaIndex));
 const jDasha=jaiminiSafe(()=>charaDasha(jK,planets,lagnaIndex));
 const jAL=jaiminiSafe(()=>arudhaLagna(lagnaIndex,planets));
 const jKRows=(jK?.list||[]).map(k=>{
  const rd=jReading?.find(x=>x.karaka===k.karaka);
  return `<tr><td><b>${k.karaka}</b></td><td>${k.name.replace(' Karaka','')}</td><td>${k.name&&k.karaka==='AK'?'灵魂':k.karaka==='DK'?'配偶':k.theme.split('/')[0].trim()}</td><td>${k.name} ${k.sign||'—'}${k.retro?' ℞':''}</td><td>第${rd?.house??k.house??'—'}宫</td></tr>`;
 }).join('');
 const jKTable=jKRows?`<table class="rpt-table rpt-jaimini"><thead><tr><th>代号</th><th>karaka</th><th>主管</th><th>落星·星座</th><th>落宫</th></tr></thead><tbody>${jKRows}</tbody></table>`:'';
 const jDashaRows=(jDasha?.sequence||[]).slice(0,12).map((s,i)=>`<tr class="${s.sign===jDasha?.akSign?'rpt-now':''}"><td>第${i+1}段</td><td>${s.sign}</td><td>${s.lord}</td><td>${s.ageStart}–${s.ageEnd} 岁</td><td>${s.years} 年</td></tr>`).join('');
 const jDashaTable=jDashaRows?`<table class="rpt-table rpt-charadasha"><thead><tr><th>段</th><th>星座大运</th><th>宫主</th><th>年龄区间</th><th>年数</th></tr></thead><tbody>${jDashaRows}</tbody></table>`:'';
 const akRead=jReading?.find(x=>x.karaka==='AK'),dkRead=jReading?.find(x=>x.karaka==='DK');
 const jaiminiLines=[
  `Jaimini 是印占另一套独立方法，与前面用的 Parashari（Vimshottari 大运、功能吉凶）不是一回事——它不看月亮宿主的固定大运表，而是按「哪颗星度数最高」定角色，再按星座轮转定阶段。两派结论可互参，冲突时以各自口径自洽为先，不混着套。`,
  jK?.ak?`Atma Karaka（AK，灵魂指标星）为${jK.ak.name}，落${jK.ak.sign}第${akRead?.house??jK.ak.house??'—'}宫——${String(akRead?.text||'AK 落宫定此生主轴').replace(/。$/,'')}。AK 是整盘的「我是谁、为何而来」，它的落宫与落座是 Jaimini 读盘的第一锚点。`:'AK 数据待排盘后生成。',
  jK?.dk?`Dara Karaka（DK，配偶指标星）为${jK.dk.name}，落${jK.dk.sign}第${dkRead?.house??jK.dk.house??'—'}宫——${String(dkRead?.text||'DK 定关系课题').replace(/。$/,'')}。DK 与第 7 宫、D9 合看，才是 Jaimini 的婚姻判法；单看 DK 不成定论。`:'DK 数据待排盘后生成。',
  jDasha?`Chara Dasha（星座大运）自 AK 所在${jDasha.akSign}起，${jDasha.direction}，一轮 ${jDasha.totalYears} 年。方向依据：AK 宫主${jDasha.l1}落${jDasha.l1Sign}、第 7 宫主${jDasha.l7}落${jDasha.l7Sign}，两者阴阳${jDasha.direction.startsWith('逆')?'相同':'相异'}故取${jDasha.direction}。每宫年数由「该宫主落点」决定，与 Vimshottari 的固定年数表不同——下表为前 12 段（一轮）的年龄区间。`:'Chara Dasha 数据待排盘后生成。',
  jAL?`Arudha Lagna（AL，社会呈现像）落${jAL.sign}第${jAL.house}宫：上升主${jAL.lord}落${jAL.steps===1?'本宫':`第 ${jAL.steps} 步`}，自该处${jAL.direction} ${jAL.steps} 宫得 AL${jAL.halo?'（落点触上升/对宫，已按 halo 修正移一位）':''}。AL 说的是「别人眼中的你、你的社会身份」，与本命上升的「真实的我」并读——两者不一致时，往往一生都在学习把外在角色与内在自我对齐。`:'Arudha Lagna 数据待排盘后生成。'
 ];

/* 十二b、Gochara 行运联动（时点行运盘九曜落本命宫 × 当前大运主星联动）
 * 守口径：只描述「行运行星此刻落在你本命第几宫、该宫主题、是否触大运主星宫位」，
 * 不给吉凶断言、不打分。行运按 Parashari 标准口径——行运星以天空星座位置，
 * 对照本命上升所在星座起算第几宫（非以行运盘自身上升起宫）。 */
/* Gochara 章节计算：行运星按其星座相对本命上升星座起算宫位（Parashari 整宫制 Gochara），
 * 联动当前大运主星本命宫。只描述结构位置，不给吉凶断言。 */
// 古典整宫 drishti（照射）：各行星自其所在宫起照若干宫位。对冲(7)人人皆照；
// 火星另照 4/8、木星另照 5/9、土星另照 3/10（Parashari 标准特殊相位）；罗睺/计都仅对冲。
function gocharaAspects(fromHouse,name){
 const s=new Set([7]);
 if(name==='火星'){s.add(4);s.add(8);}
 else if(name==='木星'){s.add(5);s.add(9);}
 else if(name==='土星'){s.add(3);s.add(10);}
 return [...s].map(o=>((fromHouse-1+o-1)%12)+1);
}
const transit=v?.atChart;
const activeDasha=dashas.find(d=>d.active)||null;
const activeLordHouse=activeDasha?byName(activeDasha.lord)?.house??null:null;
const transitRows=(transit?.planets||[]).map(p=>{
 const signIdx=typeof p.signIndex==='number'?p.signIndex:houseOfSign(p.sign);
 if(signIdx==null)return null;
 const gh=((signIdx-lagnaIndex)%12+12)%12+1;           // 行运星落本命第几宫
 const transitRetro=p.retro?`（${p.sign}，逆行）`:`（${p.sign}）`;
 const theme=HOUSE_THEME[gh]||'—';
 const asp=gocharaAspects(gh,p.name);
 const hitsDashaLord=activeLordHouse&&gh===activeLordHouse;
 const hitsAspect=activeLordHouse&&asp.includes(activeLordHouse);
 let link='';
 if(activeDasha&&hitsDashaLord)link=`<b>★正落当前${activeDasha.lord}大运主星本命宫（第${activeLordHouse}宫）</b>`;
 else if(activeDasha&&hitsAspect)link=`<b>照拂当前${activeDasha.lord}大运主星本命宫（第${activeLordHouse}宫）</b>`;
 return `<tr><td>${p.name}</td><td>${transitRetro}</td><td>第${gh}宫</td><td>${theme}</td><td>${link||'—'}</td></tr>`;
}).filter(Boolean).join('');
const transitHits=(transit?.planets||[]).filter(p=>{
 const si=typeof p.signIndex==='number'?p.signIndex:houseOfSign(p.sign);
 if(si==null||!activeLordHouse)return false;
 const gh=((si-lagnaIndex)%12+12)%12+1;
 return gh===activeLordHouse||gocharaAspects(gh,p.name).includes(activeLordHouse);
}).length;
const transitTime=transit?.utc||v?.at;
const transitWhen=transitTime?new Date(transitTime).toISOString().replace('T',' ').slice(0,16):'所选时点';
const gocharaIntro=transit?.planets?.length?[
 `Gochara（行运）看的是「此刻天上的星，正照到你本命第几宫」。与前面的大运/小运不同——大运回答「这十年属于谁」，Gochara 回答「当下这几周，天上哪些力正在你哪一域活动」。本节取报告生成时点 ${transitWhen}（UTC）的九曜实时位置，对照你的本命上升${lagna}起算整宫。`,
 `行运行星落本命某宫，传统读法是该宫所主之事此刻被「点亮」，主题更活跃、更值得投入注意力；但它不预示吉凶——同是行运土星过第 10 宫，有人是「扛责任的上升期」，有人是「被考核期」，取决于本命十宫状态与当下大运是否同主题。本节只陈述位置与联动，不下吉凶判断。`,
 activeDasha?`联动锚点：你当前处于【${activeDasha.lord}大运】，其主星${activeDasha.lord}本命落在第${activeLordHouse}宫（${HOUSE_THEME[activeLordHouse]||'—'}）。当某颗行运行星正好行经第${activeLordHouse}宫（★标注），或按古典整宫 drishti 照拂第${activeLordHouse}宫（对冲人皆有之；火星另照 4/8、木星另照 5/9、土星另照 3/10），即「大运主题被行运点燃」的高敏感时刻。`:`当前大运数据不可用，故仅列行运落宫，不作大运联动。`
]:['行运盘数据待排盘后生成。'];
const gocharaSummary=transit?.planets?.length?`本时点九曜中，有 ${transitHits} 颗正与大运主星${activeDasha?activeDasha.lord:''}宫位产生联动。行运是短周期信号，宜与大运（十年之约）、小运（一两年波段）三层合看：三层同指一域时，该领域此刻最值得投入注意力；三层指向不一，则各自按其周期强度分别处理。`:'';
const GOCHARA_TABLE_HTML=`<table class="rpt-table rpt-gochara"><thead><tr><th>行运星</th><th>当前星座</th><th>落本命宫</th><th>宫位主题</th><th>大运联动</th></tr></thead><tbody>${transitRows}</tbody></table>`;
const gocharaSec=[...gocharaIntro];
if(gocharaSummary)gocharaSec.push(gocharaSummary);
gloss['Gochara']='行运：行星此刻在天空的实时位置，对照本命上升起整宫落宫，看当下哪些生活领域正被「点亮」；短周期信号，须与大运/小运合看';
gloss['Panchanga']='五要素历：Tithi 月相日、Vara 曜日、Nakshatra 月宿、Yoga 日月会和、Karana 半日。印占择日与仪式的底座，由出生时刻日月黄经推导';
gloss['Tithi']='月相日：日月黄经差每 12° 为一日，30 日分白分（渐盈）与黑分（渐亏）各十五日';
gloss['Karana']='半日：日月黄经差每 6° 为一个 Karana，一日之内两个，共 60 个，用于择时的小时内精度';
gloss['整宫制 Gochara']='行运行星按其所在星座相对本命上升星座起算第几宫（非按行运盘自身上升），是 Parashari 标准过境口径';

/* 一附、出生 Panchanga 五要素 */
const pn=v.panchanga;
const PANCHA_TABLE_HTML=pn?`<table class="rpt-table rpt-panchanga"><thead><tr><th>要素</th><th>本命取值</th><th>传统含义</th></tr></thead><tbody>
<tr><td>Tithi 月相日</td><td>${pn.tithi.paksha}·${pn.tithi.name}（第 ${pn.tithi.index}/30 日）</td><td>${pn.tithi.paksha==='白分'?'白分渐盈，主「生长与开启」——起事、求学、置产、缔约的首选半月':'黑分渐亏，主「收束与内修」——清账、断舍、疗养、复盘更合节律'}；本日进度 ${Math.round((pn.tithi.progress||0)*100)}%</td></tr>
<tr><td>Vara 曜日</td><td>${pn.vara?`${pn.vara.name}（${pn.vara.sanskrit}）`:'—'}</td><td>以出生当日的 planetary ruler 定一周节奏的底色；与生日主星同气者，该日所主之事天生顺手</td></tr>
<tr><td>Nakshatra 月宿</td><td>${pn.nakshatra.name} · Pada ${pn.nakshatra.pada??'—'}（宿主${pn.nakshatra.lord||'—'}）</td><td>印占读人最细的一层：月宿定心智质地、情绪节律与本能反应方式，比月亮星座更贴身</td></tr>
<tr><td>Yoga 日月会和</td><td>${pn.yoga.name}（${pn.yoga.zh}）· ${pn.yoga.nature}</td><td>日月黄经之和所成的 27 名，${pn.yoga.nature==='吉'?'吉名主顺遂，宜在此气场内推进要事':'凶名主阻滞，宜守成、宜化解，不宜在此气内硬启动新局'}</td></tr>
<tr><td>Karana 半日</td><td>${pn.karana.name}（${pn.karana.zh}）· 第 ${pn.karana.index}/60</td><td>半日单元，用于择时的「小时内」精度；本 Karana 已过 ${Math.round((pn.karana.progress||0)*100)}%</td></tr>
</tbody></table>`:'';
const panchaLines=pn?[
 `Panchanga（五要素历）是印占一切仪式与择日的底座——婚礼、开市、迁居、斋戒，乃至 Dasha 起算的校验，都先落在出生当日的这五项上。本命为【${pn.tithi.paksha}${pn.tithi.name}·${pn.vara?pn.vara.name:'—'}·${pn.nakshatra.name}宿·${pn.yoga.zh}瑜伽·${pn.karana.zh}半日】。`,
 `读法：Tithi 定「力度」（宜开启还是宜收束），Vara 定「底色」（哪颗星当值），Nakshatra 定「质地」（月亮的落点，最贴身的一层），Yoga 定「气场」（吉凶名），Karana 定「刻度」（半日，用于精确择时）。五者合看，才是一张完整的出生历。`,
 `当下月相：黄经差 ${pn.moonPhase.elongation}°，${pn.moonPhase.label}。若要在自己的生日、换运日或重要节点择时，优先取同 Paksha 的白分日、避开 Yogini 凶名与 Vishti（毗湿底）半日。`,
 pn.method
]:['Panchanga 五要素待排盘后生成。'];

const sections=[
  {title:'一、上升与人生主轴',lines:overview},
  {title:'一附、出生 Panchanga 五要素（择时底座）',lines:panchaLines,table:PANCHA_TABLE_HTML||undefined},
  {title:'二、行星力量评级',lines:powerLines,table:powerTable},
  {title:'三、Shadbala 六力审计',lines:shadLines,table:shadTable},
  {title:'三附、Graha Yuddha 行星战（力量修正）',lines:warIntro,table:WAR_TABLE_HTML||undefined},
  {title:'四、Ashtakavarga 八分点（SAV 337 校验）',lines:asthaLines,html:asthaHtml},
  {title:'五、Yoga 命格识别',lines:yogaSec},
  {title:'六、九曜逐星落宫详解',lines:[],html:planetSec},
  {title:'七、Vimshottari 大运逐运详批',lines:dashaIntro,html:dashaSec},
  {title:'八、小运细分（当前与下一大运的九段 Antardasha）',lines:antarIntro,html:antarSec},
  {title:'九、Yogini Dasha 八女神短周期运',lines:[...ygIntro,...ygLines],table:ygTable,html:ygSecHtml},
  {title:'十、分盘专项（十三盘 D2–D60）',lines:vargaSec,table:vargaTable},
  {title:'十一、十二宫力量审计（Bhava Bala）',lines:bhavaLines,table:bhavaTable},
  {title:'十二、岁运 Varshaphala（今年年度盘）',lines:vsSec},
  {title:'十二b、Gochara 行运联动（当前九曜过境本命宫）',lines:gocharaSec,table:GOCHARA_TABLE_HTML},
  {title:'十三、Jaimini 派专项（Karaka·Chara Dasha·Arudha）',lines:jaiminiLines,table:jKTable,html:jDashaTable},
  {title:'十四、人生格局总结',lines:lifePattern}
 ];
 gloss['Yogini Dasha']='八女神短周期大运：八位 Yogini 各主 1–8 年、一轮 36 年，同样从月亮出生宿起排，与 Vimshottari 交叉验证应期';
 gloss['Antardasha']='小运/副运：每段大运内部再按比例切分的子时段，决定这一两年内的「波段剧情」，可下钻到月级窗口';
 gloss['Atma Karaka']='Jaimini 派「灵魂指标星」：七曜中恒星黄经最高者，代表此生的核心自我与方向，落入的宫位是最想活出的领域';
 gloss['Dara Karaka']='Jaimini 派「配偶指标星」：七曜中经度第 7 高者，与第 7 宫、D9 合看婚姻，单看不成定论';
 gloss['Chara Dasha']='Jaimini 星座大运：自 AK 星座起顺行或逆行逐宫轮转，每宫年数由该宫主的落点决定，与 Vimshottari 固定年数表不同';
 gloss['Arudha Lagna']='Jaimini「社会呈现像」：由上升主落宫反推，代表他人眼中的你与社会身份，与本命上升的「真实自我」并读';
 return {title:'印度占星 · Jyotish 终身详批',sections,glossary:gloss,kind:'vedic',yogas};
}
