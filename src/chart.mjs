import {housesAt,ayanamsa as lahiriAyanamsa,bodyAt,nodeLongitude} from './ephemeris.mjs';
import {TROPICAL_YEAR_MS} from './time-constants.mjs';
import { baziFromInput } from './baziInput.mjs';
import * as Astronomy from 'astronomy-engine';
import { ashtakoota } from './ashtakoota.mjs';
import { birthCorrections,resolveBirthTime } from './birth.mjs';
import { ziweiChart } from './ziwei.mjs';
import { analyze } from './analysis.mjs';
import { localToUtc, offsetLabel } from './tz.mjs';
import { lunarToSolar } from './lunar.mjs';
const SIGNS=['白羊座','金牛座','双子座','巨蟹座','狮子座','处女座','天秤座','天蝎座','射手座','摩羯座','水瓶座','双鱼座'];
const ELEMENT=['火','土','风','水','火','土','风','水','火','土','风','水'];
const PLANETS=[['sun','太阳'],['moon','月亮'],['mercury','水星'],['venus','金星'],['mars','火星'],['jupiter','木星'],['saturn','土星'],['uranus','天王星'],['neptune','海王星'],['pluto','冥王星']];
const BODIES={sun:Astronomy.Body.Sun,moon:Astronomy.Body.Moon,mercury:Astronomy.Body.Mercury,venus:Astronomy.Body.Venus,mars:Astronomy.Body.Mars,jupiter:Astronomy.Body.Jupiter,saturn:Astronomy.Body.Saturn,uranus:Astronomy.Body.Uranus,neptune:Astronomy.Body.Neptune,pluto:Astronomy.Body.Pluto};
const ASPECTS=[[0,'合相',8],[60,'六分相',5],[90,'四分相',6],[120,'三分相',6],[180,'对分相',8]];
const NAK=['阿沙维尼','巴拉尼','吉利蒂卡','罗希尼','米伽希拉','阿尔德拉','普纳瓦苏','普希亚','阿什丽沙','摩诃','前法尔古尼','后法尔古尼','哈斯塔','奇特拉','斯瓦提','维沙卡','阿奴拉达','杰什塔','摩罗','前阿沙达','后阿沙达','斯罗瓦纳','达尼什塔','沙塔比沙','前巴德拉帕达','后巴德拉帕达','列瓦蒂'];
const LORD=['计都','金星','太阳','月亮','火星','罗睺','木星','土星','水星'];
const LORD_YEARS=[7,20,6,10,7,18,16,19,17];
const LORD_INDEX=[0,1,2,3,4,5,6,7,8,0,1,2,3,4,5,6,7,8,0,1,2,3,4,5,6,7,8];
const d2r=Math.PI/180,r2d=180/Math.PI,n360=x=>((x%360)+360)%360,jd=d=>d.getTime()/86400000+2440587.5;
const sign=x=>Math.floor(n360(x)/30), deg=x=>{const z=n360(x)%30;return {degrees:Math.floor(z),minutes:Math.round((z%1)*60)}};
function bodyLon(k,date){if(k==='sun')return n360(Astronomy.SunPosition(date).elon);if(k==='moon')return n360(Astronomy.EclipticGeoMoon(date).lon);const v=Astronomy.GeoVector(BODIES[k],date,true);if(Astronomy.Rotation_EQJ_EQD&&Astronomy.Rotation_EQD_ECT){const q=Astronomy.RotateVector(Astronomy.Rotation_EQJ_EQD(date),v),e=Astronomy.RotateVector(Astronomy.Rotation_EQD_ECT(date),q);return n360(Math.atan2(e.y,e.x)*r2d);}return n360(Astronomy.Ecliptic(v).elon+(jd(date)-2451545)/365.25*.0139694);}
function nodeLon(date){const T=(jd(date)-2451545)/36525,D=297.85036+445267.111480*T,M=357.52772+35999.050340*T,Mp=134.96298+477198.867398*T,F=93.27191+483202.017538*T;let o=125.04452-1934.136261*T+.0020708*T*T+T*T*T/450000;const s=x=>Math.sin(x*d2r);o+=-1.4979*s(2*(D-F))-.1500*s(M)-.1226*s(2*D)+.1176*s(2*F)-.0801*s(2*(Mp-F));return n360(o);}
function angles(date,lat,lon,system='placidus'){
 const h=housesAt(date,{lat,lon},system);
 return {asc:h.asc,mc:h.mc,cusps:h.cusps,houseSystem:h.system,requestedHouseSystem:h.requestedSystem,warning:h.warning};
}
function house(lon,cusps){const x=n360(lon-cusps[0]);for(let i=1;i<=12;i++){const d=n360(cusps[i-1]-cusps[0]),next=i<12?n360(cusps[i]-cusps[0]):360.0000001;if(x>=d&&x<next)return i;}return 1;}
function aspects(planets){const out=[];for(let i=0;i<planets.length;i++)for(let j=i+1;j<planets.length;j++){let sep=Math.abs(n360(planets[i].lon)-n360(planets[j].lon))%360;if(sep>180)sep=360-sep;for(const [angle,name,orb] of ASPECTS)if(Math.abs(sep-angle)<=orb){out.push({a:planets[i].name,b:planets[j].name,type:name,angle,orb:Math.abs(sep-angle)});break;}}return out;}
function positionsOf(date){const o={};const next=new Date(+date+86400000);for(const [key] of PLANETS)o[key]={lon:bodyLon(key,date),next:bodyLon(key,next)};return o;}
function western(date,lat,lon,system,pos){pos=pos||positionsOf(date);const a=angles(date,lat,lon,system),planets=PLANETS.map(([key,name])=>{const x=pos[key].lon,tom=pos[key].next,diff=n360(tom-x);return {key,name,lon:x,sign:SIGNS[sign(x)],degree:deg(x),house:house(x,a.cusps),retro:!['sun','moon'].includes(key)&&diff>180};});const node=nodeLon(date),nodes={north:{name:'北交点',lon:node,sign:SIGNS[sign(node)],degree:deg(node),house:house(node,a.cusps)},south:{name:'南交点',lon:n360(node+180),sign:SIGNS[sign(node+180)],degree:deg(node+180),house:house(n360(node+180),a.cusps)}},axes={asc:a.asc,dsc:n360(a.asc+180),mc:a.mc,ic:n360(a.mc+180)};return {utc:date.toISOString(),houseSystem:a.houseSystem,requestedHouseSystem:a.requestedHouseSystem,houseWarning:a.warning,asc:{lon:a.asc,sign:SIGNS[sign(a.asc)],degree:deg(a.asc)},mc:{lon:a.mc,sign:SIGNS[sign(a.mc)],degree:deg(a.mc)},axes,cusps:a.cusps,planets,nodes,aspects:aspects(planets)};}
function ayan(date){return lahiriAyanamsa(date,'lahiri');}
function vedic(date,lat,lon,pos){pos=pos||positionsOf(date);const a=angles(date,lat,lon),ayanamsa=ayan(date),ascSid=n360(a.asc-ayanamsa),lagna=sign(ascSid),planets=PLANETS.filter(p=>['sun','moon','mercury','venus','mars','jupiter','saturn'].includes(p[0])).map(([key,name])=>{const sid=n360(pos[key].lon-ayanamsa),tom=n360(pos[key].next-ayanamsa),ni=Math.floor(sid/(360/27));return {key,name,sid,sign:SIGNS[sign(sid)],signIndex:sign(sid),degree:deg(sid),nakshatra:NAK[ni],nakIndex:ni,pada:Math.floor(sid/(360/108))%4+1,retro:!['sun','moon'].includes(key)&&n360(tom-sid)>180,house:(sign(sid)-lagna+12)%12+1};});const rahu=nodeLongitude(date,'lahiri');for(const [key,name,sid] of [['rahu','罗睺',rahu],['ketu','计都',n360(rahu+180)]]){const ni=Math.floor(sid/(360/27));planets.push({key,name,sid,sign:SIGNS[sign(sid)],signIndex:sign(sid),degree:deg(sid),nakshatra:NAK[ni],nakIndex:ni,pada:Math.floor(sid/(360/108))%4+1,retro:true,house:(sign(sid)-lagna+12)%12+1});}
 const moonSid=n360(pos.moon.lon-ayanamsa),ni=Math.floor(moonSid/(360/27)),lord=LORD_INDEX[ni],elapsed=(moonSid-ni*(360/27))/(360/27);let cursor=+date-elapsed*LORD_YEARS[lord]*TROPICAL_YEAR_MS;const dashas=[];for(let i=0;i<9;i++){const ix=(lord+i)%9, end=cursor+LORD_YEARS[ix]*TROPICAL_YEAR_MS;dashas.push({lord:LORD[ix],years:LORD_YEARS[ix],start:new Date(cursor).toISOString(),end:new Date(end).toISOString()});cursor=end;}const houseSigns=Array.from({length:12},(_,i)=>SIGNS[(lagna+i)%12]);return {ayanamsa,lagna:SIGNS[lagna],lagnaIndex:lagna,ascSid,houseSigns,planets,dashas};}
function vargaSign(id,lon){lon=n360(lon);const s=sign(lon),d=lon%30,odd=s%2===0;switch(id){case'D2':return d<15?(odd?4:3):(odd?3:4);case'D3':return(s+Math.floor(d/10)*4)%12;case'D4':return(s+Math.floor(d/7.5)*3)%12;case'D7':return((odd?s:(s+6)%12)+Math.floor(d/(30/7)))%12;case'D10':return((odd?s:(s+8)%12)+Math.floor(d/3))%12;case'D12':return(s+Math.floor(d/2.5))%12;case'D60':return(s+Math.floor(d/.5))%12;default:return s;}}
function d9Sign(lon){return Math.floor(n360(lon)/(30/9))%12;}
function makeVarga(v,id){const lag=id==='D9'?d9Sign(v.ascSid):vargaSign(id,v.ascSid),div={D2:15,D3:10,D4:7.5,D7:30/7,D10:3,D12:2.5,D60:.5}[id];return {id,lagna:SIGNS[lag],planets:v.planets.map(p=>{const s=id==='D9'?d9Sign(p.sid):vargaSign(id,p.sid);const size=id==='D9'?30/9:div,within=n360(p.sid)%size,dd=within/size*30;return {...p,sign:SIGNS[s],house:(s-lag+12)%12+1,degree:{degrees:Math.floor(dd),minutes:Math.round((dd%1)*60)}};})};}
function harmonic(w,n){const h=x=>n360(x*n),asc=h(w.asc.lon),planets=w.planets.map(p=>{const lon=h(p.lon);return {...p,lon,sign:SIGNS[sign(lon)],degree:deg(lon),house:Math.floor(n360(lon-asc)/30)%12+1};});return {n,asc:{lon:asc,sign:SIGNS[sign(asc)]},planets,aspects:aspects(planets)};}
function midpoint(a,b){let d=n360(b-a);if(d>180)d-=360;return n360(a+d/2);}
export function crossAspects(a,b){const out=[];for(const x of a.planets)for(const y of b.planets){let sep=Math.abs(n360(x.lon)-n360(y.lon))%360;if(sep>180)sep=360-sep;for(const [angle,type,orb] of ASPECTS)if(Math.abs(sep-angle)<=orb){out.push({a:x.name,b:y.name,type,angle,orb:Math.abs(sep-angle)});break;}}return out.sort((x,y)=>x.orb-y.orb);}
function composite(a,b){const asc=midpoint(a.asc.lon,b.asc.lon),mc=a.mc&&b.mc?midpoint(a.mc.lon,b.mc.lon):n360(asc+90),planets=a.planets.map((p,i)=>{const lon=midpoint(p.lon,b.planets[i].lon);return {...p,lon,sign:SIGNS[sign(lon)],degree:deg(lon),house:Math.floor(n360(lon-asc)/30)%12+1};});const axes={asc,dsc:n360(asc+180),mc,ic:n360(mc+180)},cusps=Array.from({length:12},(_,i)=>n360(asc+i*30));return {asc:{lon:asc,sign:SIGNS[sign(asc)],degree:deg(asc)},mc:{lon:mc,sign:SIGNS[sign(mc)],degree:deg(mc)},axes,cusps,planets,aspects:aspects(planets)};}
// v0.82.0：交盘（一方本命星叠另一方宫位）与马盘（一方盘相对化到另一方上升点）。
// overlay(主体,底座)：主体行星黄经不变，落到底座宫位/轴线系统——看主体星触发底座的生活领域。
function overlay(body,base){
 const planets=body.planets.map(p=>({...p,house:house(p.lon,base.cusps)}));
 return {asc:body.asc,mc:body.mc,axes:base.axes,cusps:base.cusps,planets,aspects:aspects(planets)};
}
// mars(基准,对方)：把对方盘行星整体平移，使对方上升点与基准上升点重合（delta=基准asc-对方asc），
// 宫位采用基准系统——看「对方行星」在「基准」上升点锚定下如何呈现给对方。
function mars(base,other){
 const delta=n360(base.asc.lon-other.asc.lon);
 const planets=other.planets.map(p=>{const lon=n360(p.lon+delta);return {...p,lon,sign:SIGNS[sign(lon)],degree:deg(lon),house:house(lon,base.cusps)};});
 return {asc:base.asc,mc:base.mc,axes:base.axes,cusps:base.cusps,planets,aspects:aspects(planets)};
}
export function synastry(aInput,bInput,mode='synastry'){const a=chart(aInput),b=chart(bInput),interAspects=crossAspects(a.western,b.western),comp=composite(a.western,b.western);let selected=comp;if(mode==='davison'){const d1=new Date(a.meta.utc),d2=new Date(b.meta.utc),date=new Date((+d1 + +d2)/2),lat=(aInput.city.lat+bInput.city.lat)/2,lon=midpoint(aInput.city.lon,bInput.city.lon),utc=date;selected=western(utc,lat,lon);}else if(mode==='cross-a'){selected=overlay(a.western,b.western);}else if(mode==='cross-b'){selected=overlay(b.western,a.western);}else if(mode==='mars-a'){selected=mars(a.western,b.western);}else if(mode==='mars-b'){selected=mars(b.western,a.western);}return {mode,persons:{a:a.raw||{western:a.western,vedic:a.vedic,ziwei:null},b:{western:b.western,vedic:b.vedic,ziwei:null}},western:{interAspects,chart:selected,composite:comp},vedic:{a:{d1:a.vedic,d9:a.vedicD9},b:{d1:b.vedic,d9:b.vedicD9},koota:ashtakoota(a.vedic,b.vedic)},ziwei:null,limitations:mode==='midpoint'?'Current midpoint preview aliases the midpoint-method placeholder to Composite; not equivalent to a server implementation.':mode==='cross-a'||mode==='cross-b'?'交盘：一方本命星叠入另一方宫位系统，星体位置不变、宫位取对方——看其星体触发对方生活领域；轴点显示对方上升/中天。':mode==='mars-a'||mode==='mars-b'?'马盘：把一方盘行星整体平移，使该方上升点与基准上升点重合，看对方心理层面如何呈现；宫位采用基准系统。':'Original server may apply additional configuration.'};}
function ziweiSafe(dateStr,timeIndex,gender){try{return ziweiChart({dateStr,timeIndex,gender:gender||'女'});}catch(e){return {error:'紫微排盘失败: '+e.message};}}
export function chart(input,{baseOnly=false}={}){let Y=Number(input.Y),M=Number(input.M),D=Number(input.D);let lunarMeta=null;if(input.calendar==='lunar'){const iso=lunarToSolar(Y,M,D,input.leapMonth);if(!iso)throw Error('农历日期无效或超出 1900–2100 范围');const p0=iso.split('-').map(Number);lunarMeta={lunar:{Y,M,D,leap:!!input.leapMonth},solar:{Y:p0[0],M:p0[1],D:p0[2]}};Y=p0[0];M=p0[1];D=p0[2];}const timeUnknown=!!input.timeUnknown;const h=timeUnknown?12:Number(input.h??12),mi=timeUnknown?0:Number(input.mi??0),lat=Number(input.city?.lat),lon=Number(input.city?.lon),tz=Number(input.city?.tz??8);if(![Y,M,D,h,mi,lat,lon,tz].every(Number.isFinite))throw Error('需要有效出生年月日时和城市经纬度/时区');if(M<1||M>12||D<1||D>31||h<0||h>23||mi<0||mi>59||lat< -90||lat>90||lon< -180||lon>180)throw Error('出生信息超出有效范围');let date,bcMeta,tzUsed=tz,tzLabel=null;
 const resolved=resolveBirthTime({Y,M,D,h,mi,city:input.city,dst1988Rule:input.dst1988Rule});
 date=resolved.utc;tzUsed=resolved.offsetMin/60;
 const bc=birthCorrections({Y,M,D,h,mi,tz,lon,city:input.city,dst1988Rule:input.dst1988Rule,useSolarTime:input.useSolarTime});
 bcMeta={tzdb:!!input.city?.tzName,...bc.meta,offsetMin:resolved.offsetMin,ziweiTimeIndex:bc.solar.timeIndex,solarClock:bc.solar.clock};
 const ziweiIdx=bcMeta.ziweiTimeIndex??0;const dateStr=(lunarMeta?'':input.dateStr)||`${Y}-${String(M).padStart(2,'0')}-${String(D).padStart(2,'0')}`;const pos=positionsOf(date),west=western(date,lat,lon,input.houseSystem,pos),v=vedic(date,lat,lon,pos),vargas={};
 const meta={utc:date.toISOString(),input:{dateStr,timeStr:input.timeStr||`${String(h).padStart(2,'0')}:${String(mi).padStart(2,'0')}`,timeUnknown,useSolarTime:!!input.useSolarTime,gender:input.gender||null,city:input.city,corrections:bcMeta,lunar:lunarMeta,reliability:{timeUnknown,note:timeUnknown?'出生时间未知，按正午 12:00 排盘：上升、中天、宫位与紫微命宫仅供参考':'时间已知'},ziweiTimeIndex:ziweiIdx,ziweiSolarClock:bcMeta.solarClock||null}};
 const analysis=analyze(west);
 if(baseOnly)return {western:west,analysis,vedic:v,meta};
 for(const id of ['D2','D3','D4','D7','D9','D10','D12','D60'])vargas[id]=makeVarga(v,id);
 const zw=input.skipZiwei?null:ziweiChart({...input,dateStr,h,mi});
 // 落盘紫微实际采用的有效日期/时辰；时间轴(timeline)复用它，确保与主盘同一张。
 if(zw)meta.ziweiEffective={date:zw.effectiveDate,timeIndex:zw.effectiveTimeIndex};
 return {bazi:baziFromInput({...input,Y,M,D,h,mi,calendar:'solar'}),western:west,analysis,vedic:v,vedicD9:vargas.D9,vedicVargas:vargas,westernHarmonics:Object.fromEntries(Array.from({length:12},(_,i)=>['H'+(i+1),harmonic(west,i+1)])),ziwei:zw,meta};}
