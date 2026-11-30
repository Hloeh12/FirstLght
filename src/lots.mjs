// 阿拉伯点（Arabic Parts / Lots）：由上升、发光体与行星黄经按固定公式推导的敏感点。
// 日间盘与夜间盘公式互为镜像，用「太阳是否在地平线上」判断（diurnal）。
// 只做位置与落宫、落座的结构标注，吉凶须结合该点主星与相位判断。
const norm = x => ((x % 360) + 360) % 360;
const SIGNS = ['白羊座', '金牛座', '双子座', '巨蟹座', '狮子座', '处女座', '天秤座', '天蝎座', '射手座', '摩羯座', '水瓶座', '双鱼座'];

const LOTS = [
  { key: 'fortune', name: '福点', theme: '身体、物质与运势的落点；传统视为「命主之财与福气」的所在', day: (asc, p) => asc + p.moon - p.sun, night: (asc, p) => asc + p.sun - p.moon },
  { key: 'spirit', name: '精神点', theme: '心智、意志与行动的方向；与福点互为镜像，一主身一主心', day: (asc, p) => asc + p.sun - p.moon, night: (asc, p) => asc + p.moon - p.sun },
  { key: 'eros', name: '爱欲点', theme: '情感投注与吸引力的来源，看「被什么打动」', day: (asc, p) => asc + p.venus - p.spirit, night: (asc, p) => asc + p.venus - p.spirit },
  { key: 'necessity', name: '必然点', theme: '不得不面对的压力与责任，传统视为「命定的功课」', day: (asc, p) => asc + p.fortune - p.mercury, night: (asc, p) => asc + p.fortune - p.mercury },
  { key: 'courage', name: '勇气点', theme: '胆量与抗压的支点，看「硬仗从哪里来力气」', day: (asc, p) => asc + p.mars - p.fortune, night: (asc, p) => asc + p.mars - p.fortune },
  { key: 'victory', name: '胜利点', theme: '竞争与博弈的胜机所在，利于判断「在哪个领域更容易赢」', day: (asc, p) => asc + p.jupiter - p.spirit, night: (asc, p) => asc + p.jupiter - p.spirit }
];

const houseOf = (lon, cusps) => {
  if (!Array.isArray(cusps) || cusps.length !== 12) return null;
  for (let i = 0; i < 12; i++) {
    const a = cusps[i], b = cusps[(i + 1) % 12];
    const span = norm(b - a) || 360;
    if (norm(lon - a) < span) return i + 1;
  }
  return 12;
};

/**
 * @param {object} p
 * @param {number} p.asc 上升黄经
 * @param {Array}  p.planets 含 key/lon 的行星
 * @param {Array}  p.cusps 十二宫头
 * @param {boolean} p.diurnal 是否日间盘
 * @param {string} p.gender 性别（婚姻点用）
 */
export function arabicLots({ asc, planets = [], cusps = [], diurnal = true, gender = '' }) {
  const by = Object.fromEntries(planets.map(p => [p.key, p.lon]));
  const need = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn'];
  if (need.some(k => typeof by[k] !== 'number')) return null;

  const fortune = norm(asc + (diurnal ? by.moon - by.sun : by.sun - by.moon));
  const spirit = norm(asc + (diurnal ? by.sun - by.moon : by.moon - by.sun));
  const p = { ...by, fortune, spirit };

  const out = [];
  const add = (key, name, lon, theme, formula) => {
    if (typeof lon !== 'number' || !Number.isFinite(lon)) return;
    const L = norm(lon), s = Math.floor(L / 30), deg = L % 30;
    out.push({
      key, name, lon: +L.toFixed(2), sign: SIGNS[s], signIndex: s,
      degree: { d: Math.floor(deg), m: Math.floor((deg % 1) * 60) },
      house: houseOf(L, cusps), theme, formula
    });
  };

  add('fortune', '福点', fortune, LOTS[0].theme, diurnal ? 'ASC + 月 − 日（日间盘）' : 'ASC + 日 − 月（夜间盘）');
  add('spirit', '精神点', spirit, LOTS[1].theme, diurnal ? 'ASC + 日 − 月（日间盘）' : 'ASC + 月 − 日（夜间盘）');
  add('eros', '爱欲点', asc + by.venus - spirit, LOTS[2].theme, 'ASC + 金星 − 精神点');
  add('necessity', '必然点', asc + fortune - by.mercury, LOTS[3].theme, 'ASC + 福点 − 水星');
  add('courage', '勇气点', asc + by.mars - fortune, LOTS[4].theme, 'ASC + 火星 − 福点');
  add('victory', '胜利点', asc + by.jupiter - spirit, LOTS[5].theme, 'ASC + 木星 − 精神点');
  add('illness', '疾病点', asc + by.mars - by.saturn, '身体易受攻击的部位与失衡方式，须与六宫、月亮合看', 'ASC + 火星 − 土星');

  // 婚姻点：男取「金−土」，女取「土−金」，古典以性别分阴阳
  const isMale = /男/.test(String(gender));
  add('marriage', '婚姻点', isMale ? asc + by.venus - by.saturn : asc + by.saturn - by.venus,
    isMale ? '伴侣吸引的类型与婚姻的触发方式（男取金−土）' : '伴侣吸引的类型与婚姻的触发方式（女取土−金）',
    isMale ? 'ASC + 金星 − 土星（男）' : 'ASC + 土星 − 金星（女）');

  return {
    diurnal, items: out,
    method: `阿拉伯点由上升与行星黄经按固定公式推导，日间盘与夜间盘公式互为镜像。本盘为${diurnal ? '日间盘（太阳在地平线上）' : '夜间盘（太阳在地平线下）'}，故福点取「${diurnal ? 'ASC+月−日' : 'ASC+日−月'}」。落宫按所选宫位制计算；点本身不主吉凶，须看其主星、相位与被哪颗星接纳。`
  };
}
