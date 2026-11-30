// 运年关口判定：把大运、流年与本命四柱做交叉比对，输出「岁运并临 / 天克地冲 /
// 反吟 / 伏吟 / 三刑 / 会局 / 运交接 / 天合地合 / 六害」等结构性关口。
// 依据：天干四冲与五行相克、地支六冲六合六害、三合三会三刑、自刑。
// 只做干支关系的客观判定与喜忌着色，不臆造吉凶断语——吉凶由落宫五行是否为喜用决定。
const STEM_EL = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const EL_KE = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const STEM_CLASH = [['甲', '庚'], ['乙', '辛'], ['丙', '壬'], ['丁', '癸']];
const STEM_COMBINE = [['甲', '己'], ['乙', '庚'], ['丙', '辛'], ['丁', '壬'], ['戊', '癸']];
const BR_CLASH = [['子', '午'], ['丑', '未'], ['寅', '申'], ['卯', '酉'], ['辰', '戌'], ['巳', '亥']];
const BR_COMBINE = [['子', '丑'], ['寅', '亥'], ['卯', '戌'], ['辰', '酉'], ['巳', '申'], ['午', '未']];
const BR_HARM = [['子', '未'], ['丑', '午'], ['寅', '巳'], ['卯', '辰'], ['申', '亥'], ['酉', '戌']];
const SANHE = [['申', '子', '辰', '水'], ['亥', '卯', '未', '木'], ['寅', '午', '戌', '火'], ['巳', '酉', '丑', '金']];
const SANHUI = [['寅', '卯', '辰', '木'], ['巳', '午', '未', '火'], ['申', '酉', '戌', '金'], ['亥', '子', '丑', '水']];
const SANXING = [['寅', '巳', '申'], ['丑', '戌', '未'], ['子', '卯']];
const ZIXING = '辰午酉亥';

const isPair = (list, a, b) => list.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
const ke = (a, b) => STEM_EL[a] && STEM_EL[b] && (EL_KE[STEM_EL[a]] === STEM_EL[b] || EL_KE[STEM_EL[b]] === STEM_EL[a]);
const pureClash = (a, b) => isPair(STEM_CLASH, a, b);
const combined = (a, b) => isPair(STEM_COMBINE, a, b);

// 喜忌着色：成局五行为喜用→「助」，为忌→「耗」，无倾向→「动」
function tone(el, useful = [], caution = []) {
  if (!el) return '动';
  if (useful.some(x => String(x).includes(el))) return '助';
  if (caution.some(x => String(x).includes(el))) return '耗';
  return '动';
}

// 找出三个地支里能凑成的三合/三会局
function trioPattern(list) {
  const has = x => list.includes(x);
  const out = [];
  for (const [a, b, c, el] of SANHE) if (has(a) && has(b) && has(c)) out.push({ kind: '三合局', el, text: `${a}${b}${c}合${el}局` });
  for (const [a, b, c, el] of SANHUI) if (has(a) && has(b) && has(c)) out.push({ kind: '三会局', el, text: `${a}${b}${c}会${el}方` });
  return out;
}
// 找出三刑（含自刑）
function xingPattern(list) {
  const has = x => list.includes(x);
  const out = [];
  for (const [a, b, c] of SANXING) {
    if (c) { if (has(a) && has(b) && has(c)) out.push({ kind: '三刑', text: `${a}${b}${c}三刑` }); }
    else if (has(a) && has(b)) out.push({ kind: '相刑', text: `${a}${b}相刑` });
  }
  const dup = [...new Set(list)].filter(x => ZIXING.includes(x) && list.filter(y => y === x).length > 1);
  if (dup.length) out.push({ kind: '自刑', text: `${dup[0]}${dup[0]}自刑` });
  return out;
}

/**
 * @param {object} p
 * @param {Array}  p.pillars 本命四柱（含 stem/branch/name）
 * @param {Array}  p.cycles  大运（含 stem/branch/startYear/endUtc）
 * @param {Array}  p.years   流年（含 stem/branch/year/age）
 * @param {Array}  p.useful  喜用五行
 * @param {Array}  p.caution 忌神五行
 */
export function baziGate({ pillars = [], cycles = [], years = [], useful = [], caution = [] }) {
  if (!pillars.length || !years.length) return { items: [], byYear: {}, summary: { high: 0, mid: 0, low: 0 }, method: '' };
  const natal = pillars.map(p => ({ name: p.name || '柱', stem: p.stem, branch: p.branch }));
  const cycleOf = year => {
    const hit = cycles.find(c => c.startYear <= year && year <= (c.endUtc ? new Date(c.endUtc).getUTCFullYear() : c.startYear + 9));
    return hit || null;
  };
  const items = [];
  const push = (year, level, kind, evidence, advice) => items.push({ year, level, kind, evidence, advice });

  for (const y of years) {
    if (y.year === years[0].year) continue; // 出生当年即本命，不作流年关口
    const c = cycleOf(y.year);
    const yGZ = y.stem + y.branch;
    const cGZ = c ? c.stem + c.branch : '';

    // 1. 岁运并临：大运与流年干支全同
    if (c && yGZ === cGZ) {
      push(y.year, 'high', '岁运并临', `大运${cGZ}与流年${yGZ}全同，同一组干支加倍叠加`,
        '十年一遇的结构性大年：该组干支所主的十神领域会被放大一倍，宜集中资源攻一件事，忌同时铺开多线。');
    }

    // 2. 天克地冲（流年 × 大运）：天干相克 + 地支六冲
    if (c && ke(y.stem, c.stem) && isPair(BR_CLASH, y.branch, c.branch)) {
      const pure = pureClash(y.stem, c.stem);
      push(y.year, 'high', pure ? '天克地冲（岁运）' : '克冲（岁运）',
        `流年${yGZ}与大运${cGZ}天干相克${pure ? '（四冲）' : ''}、地支${y.branch}${c.branch}相冲`,
        '运与本命同时被撼动的一年：环境剧变、岗位或居所易动。宜提前锁定合约与现金流，不做无退路的决定。');
    }

    // 3. 反吟：流年对本命柱天克地冲（最重者为日柱）
    for (const n of natal) {
      if (ke(y.stem, n.stem) && isPair(BR_CLASH, y.branch, n.branch)) {
        const heavy = n.name.includes('日') || n.name.includes('月');
        push(y.year, heavy ? 'high' : 'mid', `反吟（${n.name}）`,
          `流年${yGZ}冲克本命${n.name}${n.stem}${n.branch}，天干相克且地支相冲`,
          heavy ? '日/月柱被反吟，主体与家庭层面易有实质变动；宜守成、慎迁移与婚嫁大事的仓促决定。'
                : `${n.name}所主的领域（${n.name.includes('年') ? '长辈、根基' : '子女、下属'}）出现反向拉扯，宜以柔化刚。`);
      }
    }

    // 4. 伏吟：流年或大运与某柱干支全同
    for (const n of natal) {
      if (yGZ === n.stem + n.branch) push(y.year, 'mid', `伏吟（${n.name}）`, `流年${yGZ}与本命${n.name}全同，同气相叠`, '同一议题重演：旧人旧事回头，宜借此了结未竟之事，忌原地打转。');
      if (c && c.startYear === y.year && cGZ === n.stem + n.branch) push(y.year, 'mid', `运伏吟（${n.name}）`, `新起大运${cGZ}与本命${n.name}全同，十年基调与该柱重叠`, '这步大运的主题与本命该柱高度重合：该领域会被反复推到台前，成也在此、耗也在此。');
    }

    // 5. 三刑 / 自刑：流年 + 大运 + 本命支
    const set = [y.branch, ...(c ? [c.branch] : []), ...natal.map(n => n.branch)];
    for (const x of xingPattern(set)) if (x.text.includes(y.branch)) push(y.year, 'mid', x.kind, `${x.text}（含流年${y.branch}）`, '刑主磨与纠缠，多起于人际与手续：宜把话说清、把字签全，避免拖成官司或旧怨。');

    // 6. 会局：三合/三会成局（流年只引动一支，力量有限，忌神成局才升一级）
    for (const t of trioPattern(set)) {
      const tn = tone(t.el, useful, caution);
      push(y.year, tn === '耗' ? 'mid' : 'low', t.kind,
        `${t.text}（流年${y.branch}引动），成局五行属${t.el}，为${tn === '助' ? '喜用' : tn === '耗' ? '忌神' : '中性'}`,
        tn === '助' ? '喜用成局：该年该五行所主的领域有实质助力，可主动推进。'
          : tn === '耗' ? '忌神成局：力量被过度放大而成负担，宜泄不宜堵，避免硬碰。'
            : '成局主「聚」：人事易抱团，机会与牵扯同时到来，看清利益归属再入局。');
    }

    // 7. 大运交接：跨运之年
    if (c && c.startYear === y.year && y.year > years[0].year) {
      push(y.year, 'mid', '交运之年', `本年为${cGZ}大运起运年，旧运余气未散、新运未稳`,
        '换运的头一年是「断点」：节奏、人际与收入结构容易同时变。宜把变化放在上半年完成，下半年收口。');
    }

    // 8. 天合地合（流年 × 大运）：干支双合
    if (c && combined(y.stem, c.stem) && isPair(BR_COMBINE, y.branch, c.branch)) {
      push(y.year, 'mid', '天合地合', `流年${yGZ}与大运${cGZ}天干五合、地支六合`,
        '合主「绑定」：合作、婚恋、合约类事项容易在该年落定；也须防「合中带绊」，条款要看退出机制。');
    }

    // 9. 六害
    for (const n of natal) {
      if (isPair(BR_HARM, y.branch, n.branch)) push(y.year, 'low', `六害（${n.name}）`, `流年${y.branch}与本命${n.name}${n.branch}相害`, '害主暗损与误会：多出在信息不对称，重要沟通留书面记录。');
    }
  }

  // 同一年同一 kind 去重（多柱同时反吟只留最重）
  const seen = new Set();
  const uniq = items.filter(i => {
    const k = i.year + '|' + i.kind;
    if (seen.has(k)) return false;
    seen.add(k); return true;
  }).sort((a, b) => a.year - b.year || (a.level === 'high' ? -1 : 1));

  const byYear = {};
  for (const i of uniq) (byYear[i.year] ||= []).push(i);
  const summary = { high: uniq.filter(i => i.level === 'high').length, mid: uniq.filter(i => i.level === 'mid').length, low: uniq.filter(i => i.level === 'low').length };
  return {
    items: uniq,
    byYear,
    summary,
    method: '以流年、大运与本命四柱做干支交叉：天干取五行相克与四冲（甲庚/乙辛/丙壬/丁癸）、五合；地支取六冲六合六害、三合三会、三刑与自刑。吉凶不预设，由成局五行是否为喜用决定，喜用标「助」、忌神标「耗」、无倾向标「动」。'
  };
}
