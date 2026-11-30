import {DICTIONARY} from './dictionary-data.js';
import {MORE_DICTIONARY} from './dictionary-more.js';
import {registerView,REGISTER_OPTIONS} from '../../src/term-register.mjs';

const ALL={...DICTIONARY,...MORE_DICTIONARY};
const ALIAS={桃花:'咸池桃花',咸池:'咸池桃花',咸池桃花:'咸池桃花',文昌贵人:'文昌',天乙:'天乙贵人',太极:'太极贵人',华盖星:'华盖',驿马星:'驿马',羊刃星:'羊刃',
 // 八字引擎输出「天德贵人/月德贵人」，词典条目用「天德/月德」——补别名，否则点开只能看到兜底文案
 天德贵人:'天德',月德贵人:'月德',
 // 西占相位/尊贵度别名
 刑:'四分相',冲:'对相',拱:'三分相',hex:'六分相',六合:'合相',trine:'三分相',square:'四分相',opposition:'对相',conjunction:'合相',
 exaltation:'旺相',domicile:'入庙',fall:'落陷',detriment:'入弱',orb:'容许度',
 // 印占别名
 rahu:'罗睺',ketu:'计都',navamsha:'分盘',dasha:'大运',nakshatra:'纳克沙特',
 // 紫微别名
 紫微星:'紫微',天机星:'天机',廉贞星:'廉贞',贪狼星:'贪狼',破军星:'破军'};
const DISCLAIMER='无任何科学依据，仅供传统文化学习与生活哲学参考，不构成现实预测或专业建议。';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const stageNotes={
 长生:'力量刚刚生发，宜开始、宜积累。',沐浴:'处于变化期，宜适应与转换，不宜定形。',冠带:'逐渐成形、开始显露，宜整理对外形象。',
 临官:'条件齐备、开始承担职责。',帝旺:'力量处在高点，宜守成，忌过刚。',衰:'达到高点后开始回落，宜收敛。',
 病:'力量受到牵制，适合观察与休整。',死:'一个阶段结束，宜清理旧事。',墓:'力量归藏、暂未显露，宜储藏积累。',
 绝:'旧阶段与新阶段的转折点。',胎:'新阶段开始孕育，宜养不宜发。',养:'积累条件，准备进入下一阶段。'
};
const elementNotes={木:'生发、条达、仁与计划',火:'炎上、明亮、礼与表达',土:'承载、守中、信与稳定',金:'收敛、肃杀、义与决断',水:'流动、润下、智与变通'};

/* 语域切换控件：只改呈现顺序与标题，点击处理由调用方安装。 */
function registerBar(mode){
 return `<div class="tc-registers" role="group" aria-label="断语语域切换">${REGISTER_OPTIONS.map(([id,label])=>
  `<button type="button" class="tc-register" data-register="${id}" aria-pressed="${mode===id}">${esc(label)}</button>`).join('')}</div>`;
}

export function termCard(word,text='',source='',fallback='',register='modern'){
 const key=ALL[word]?word:ALIAS[word];
 const entry=key?ALL[key]:null;
 const v=registerView(entry,{word,text,source,fallback,register});
 const own=v.own?`<section class="tc-block tc-own"><h4>在你的命盘里</h4><p>${esc(v.own)}</p></section>`:'';
 const blocks=v.blocks.map(([label,body])=>`<section class="tc-block${label.startsWith('性质')?' tc-nature':''}"><h4>${esc(label)}</h4><p>${esc(body)}</p></section>`).join('');
 const original=v.original?`<blockquote class="tc-quote${v.originalFirst?' tc-original':''}"><span class="tc-quote-label">典籍原文</span>${esc(v.original)}</blockquote>`:'';
 const note=v.note?`<p class="tc-note">${esc(v.note)}</p>`:'';
 const parts=v.originalFirst
  ? [own,original,note,blocks]
  : [own,blocks,original,note];
 return `<article class="term-card" data-register-mode="${v.mode}">
  ${registerBar(v.mode)}
  <p class="tc-kicker">${esc(v.kicker)}</p>
  <h3 class="tc-title">${esc(v.title)}</h3>
  ${parts.filter(Boolean).join('')}
  <div class="tc-facts">${source?`<p><b>出处</b>${esc(source)}</p>`:''}</div>
  <p class="tc-disclaimer">${esc(DISCLAIMER)}</p>
 </article>`;
}

export function stageCard(name,context=''){
 return `<article class="term-card"><p class="tc-kicker">十二长生</p><h3 class="tc-title">${esc(name)}</h3>
 <p class="tc-nature">${esc(stageNotes[name]||'该阶段描述的是气势强弱，不表示寿命或吉凶。')}</p>
 ${context?`<section class="tc-block"><h4>本盘</h4><p>${esc(context)}</p></section>`:''}
 <p class="tc-disclaimer">${esc(DISCLAIMER)}</p></article>`;
}

export function elementCard(name,context=''){
 return `<article class="term-card"><p class="tc-kicker">五行</p><h3 class="tc-title">${esc(name)}</h3>
 <p class="tc-nature">${esc(elementNotes[name]||'五行是传统对事物属性的分类方式。')}</p>
 ${context?`<section class="tc-block"><h4>本盘</h4><p>${esc(context)}</p></section>`:''}
 <p class="tc-disclaimer">${esc(DISCLAIMER)}</p></article>`;
}
