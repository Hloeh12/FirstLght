// v1.11.0 语域切换：术语卡「现代白话 ↔ 古籍原文」的呈现结构。
//
// 边界（重要）：
// 1. 只改变原文的先后位置与段落标题，不增删任何断语、不改盘面判定、不制造总分。
// 2. 「证据不足」不等于「中性」：没有 origin 的条目在古籍语域明确写「未收录典籍原文」，
//    绝不补造出处，也不把通用白话伪装成古籍。
// 3. 免责声明在任何语域都保留。
// 本模块不碰 DOM、不读 localStorage，便于单元测试；持久化由调用方（设置项）负责。

export const REGISTER_MODERN = 'modern';
export const REGISTER_CLASSIC = 'classic';
export const REGISTER_OPTIONS = [
  [REGISTER_MODERN, '现代白话'],
  [REGISTER_CLASSIC, '古籍原文']
];

export function normalizeRegister(value){
  return value === REGISTER_CLASSIC ? REGISTER_CLASSIC : REGISTER_MODERN;
}

const DISCLAIMER = '无任何科学依据，仅供传统文化学习与生活哲学参考，不构成现实预测或专业建议。';
const GENERIC = '这是传统术数的辅助标记，需要结合所在宫位、干支以及同盘的其他条件一起理解，不能单独断吉凶。';

/**
 * @param {object|null} entry 词典条目（含 origin/nature/pros/cons/advice）
 * @param {object} opts {word,text,source,fallback,register}
 * @returns {{mode,kicker,title,own,original,originalFirst,blocks,note,source,disclaimer}}
 */
export function registerView(entry, opts = {}){
  const {word = '', text = '', source = '', fallback = '', register = REGISTER_MODERN} = opts;
  const mode = normalizeRegister(register);
  // 有词典条目但无本盘线索时不造「在你的命盘里」——通用兜底不能冒充个人解读。
  const own = text || fallback || (entry ? '' : GENERIC);
  const base = {mode, title: (entry && entry.title) || word, own, source, disclaimer: DISCLAIMER};

  if(!entry){
    return {
      ...base,
      kicker: '术语',
      original: '',
      originalFirst: false,
      blocks: [],
      note: mode === REGISTER_CLASSIC
        ? '该词未收录典籍原文，以下为通用白话说明；不据此补造古籍出处。'
        : ''
    };
  }

  const original = typeof entry.origin === 'string' && entry.origin.trim() ? entry.origin.trim() : '';
  const modernBlocks = [
    ['性质', entry.nature],
    ['为喜用时', entry.pros],
    ['为忌偏时', entry.cons],
    ['取用提示', entry.advice]
  ].filter(([, body]) => typeof body === 'string' && body.trim());

  if(mode === REGISTER_CLASSIC){
    return {
      ...base,
      kicker: '古籍 · ' + (entry.category || '术语'),
      original,
      originalFirst: true,
      // 同一批白话段落，古籍语域只在标题上标明是后人的疏解，不混充原文。
      blocks: modernBlocks.map(([label, body]) => [label + '（白话疏解）', body]),
      note: original
        ? '语域切换只调整原文与白话的先后和标题，不增删断语、不改变盘面判定。'
        : '该条未收录典籍原文，不补造出处；以下仅为白话说明。'
    };
  }

  return {
    ...base,
    kicker: entry.category || '术语',
    original,
    originalFirst: false,
    blocks: modernBlocks.map(([label, body]) => [label, body]),
    note: ''
  };
}

/** 两个语域必须包含完全相同的白话正文，切换只许换位置/标题。 */
export function sameContentAcrossRegisters(entry, opts = {}){
  const modern = registerView(entry, {...opts, register: REGISTER_MODERN});
  const classic = registerView(entry, {...opts, register: REGISTER_CLASSIC});
  const bodies = v => v.blocks.map(([, body]) => body);
  return modern.original === classic.original
    && modern.own === classic.own
    && modern.disclaimer === classic.disclaimer
    && JSON.stringify(bodies(modern)) === JSON.stringify(bodies(classic));
}
