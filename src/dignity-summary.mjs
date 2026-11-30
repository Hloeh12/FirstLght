/* 庙旺汇总（v1.8.0）：只汇总盘面已有的判定，不新增判据、不打分。
 * 西占古典七政有入庙/旺相/入弱/落陷四档；现代外行星只按现代守护关系判庙弱，
 * 没有旺相/落陷档——若把「旺相 0」呈现成数据缺失就是误读。
 * 紫微亮度按本盘所用表逐星取值，流派间逐宫有出入，只作结构标注。 */

const WEST_GRADES=['入庙','旺相','入弱','落陷'];
const ZIWEI_GRADES=[...'庙旺得利平不陷'];

export function westDignitySummary(analysis){
 const planets=analysis?.planets||[];
 const counts=Object.fromEntries(WEST_GRADES.map(g=>[g,0]));
 for(const p of planets)if(Object.hasOwn(counts,p.dignity))counts[p.dignity]++;
 const graded=Object.values(counts).reduce((a,b)=>a+b,0);
 return {
  total:planets.length,counts,neutral:planets.length-graded,
  modernOnly:planets.filter(p=>p.dignitySystem==='modern-domicile-only').length,
  ruler:analysis?.chartRuler?{
   planet:analysis.chartRuler.planet,sign:analysis.chartRuler.sign,
   house:analysis.chartRuler.house,dignity:analysis.chartRuler.dignity
  }:null,
  basis:'古典七政按入庙／旺相／入弱／落陷标注；现代外行星只有守护／陷两档。中性表示无对应判据，不是缺数据。',
  notice:'庙旺落陷是结构化标注，只描述发挥条件，不作吉凶预测。'
 };
}

export function ziweiBrightnessSummary(chart){
 const stars=(chart?.palaces||[]).flatMap(p=>p.majorStars||[]);
 const counts=Object.fromEntries(ZIWEI_GRADES.map(g=>[g,0]));
 for(const s of stars)if(Object.hasOwn(counts,s.brightness))counts[s.brightness]++;
 const covered=Object.values(counts).reduce((a,b)=>a+b,0);
 return {
  total:stars.length,covered,unrated:stars.length-covered,counts,
  source:chart?.rules?.brightness||'上游默认表',
  basis:'十四主星按本盘亮度表逐宫取值；不同流派逐宫亮度有出入。',
  notice:'亮度只作结构标注，不据此判吉凶或定应期。'
 };
}
