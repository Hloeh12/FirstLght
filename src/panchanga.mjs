// Panchanga（五要素）：Tithi 月相日、Vara 曜日、Nakshatra 月宿、Yoga 日月会和、Karana 半日。
// 印占的仪轨择日、斋戒、婚礼定时，以及 Dasha 起算校验，都以出生时刻的 Panchanga 为准。
// 全部由恒星黄经差推导：Tithi 与 Karana 取「月－日」差，Yoga 取「月＋日」和。
const TITHI = ['初一日', '初二日', '初三日', '初四日', '初五日', '初六日', '初七日', '初八日', '初九日', '初十日',
  '十一日', '十二日', '十三日', '十四日', '十五日'];
const YOGA = [
  ['Vishkambha', '障碍', '凶'], ['Priti', '欢喜', '吉'], ['Ayushman', '长寿', '吉'], ['Saubhagya', '幸福', '吉'],
  ['Shobhana', '庄严', '吉'], ['Atiganda', '大难', '凶'], ['Sukarma', '善业', '吉'], ['Dhriti', '坚定', '吉'],
  ['Shula', '矛刺', '凶'], ['Ganda', '结节', '凶'], ['Vriddhi', '增长', '吉'], ['Dhruva', '稳固', '吉'],
  ['Vyaghata', '打击', '凶'], ['Harshana', '振奋', '吉'], ['Vajra', '金刚', '凶'], ['Siddhi', '成就', '吉'],
  ['Vyatipata', '灾变', '凶'], ['Variyana', '安适', '吉'], ['Parigha', '围障', '凶'], ['Shiva', '吉祥', '吉'],
  ['Siddha', '圆满', '吉'], ['Sadhya', '可成', '吉'], ['Shubha', '清净', '吉'], ['Shukla', '明净', '吉'],
  ['Brahma', '梵净', '吉'], ['Indra', '自在', '吉'], ['Vaidhriti', '离散', '凶']
];
const KARANA = ['Bava', 'Balava', 'Kaulava', 'Taitila', 'Gara', 'Vanija', 'Vishti'];
const VARA = ['日曜日', '月曜日', '火曜日', '水曜日', '木曜日', '金曜日', '土曜日'];
const VARA_SANSKRIT = ['Ravivara', 'Somavara', 'Mangalavara', 'Budhavara', 'Guruvara', 'Shukravara', 'Shanivara'];
const NAK = ['阿湿毗尼', '婆罗尼', '羯底迦', '卢醯尼', '摩利沙', '阿陀罗', '波那婆苏', '弗沙', '阿沙离沙',
  '摩伽', '前婆罗婆', '后婆罗婆', '诃斯多', '质多罗', '斯婆底', '毗沙迦', '阿奴罗陀', '逝瑟吒',
  '摩罗婆', '前阿沙陀', '后阿沙陀', '室罗婆那', '陀尼什陀', '舍多毗沙', '前婆陀罗', '后婆陀罗', '离婆底'];

const norm = x => ((x % 360) + 360) % 360;
const karanaName = i => i === 0 ? { name: 'Kimstughna', zh: '金须陀' }
  : i >= 57 ? [{ name: 'Shakuni', zh: '沙恭尼' }, { name: 'Chatushpada', zh: '四足' }, { name: 'Naga', zh: '龙' }][i - 57]
    : { name: KARANA[(i - 1) % 7], zh: ['婆瓦', '婆罗瓦', '迦罗瓦', '呾提罗', '迦罗', '婆尼奢', '毗湿底'][(i - 1) % 7] };

/**
 * @param {object} p
 * @param {Array} p.planets 含 sun/moon 的恒星黄经 sid
 * @param {object} p.local   出生地当地日期 {Y,M,D}
 */
export function panchanga({ planets = [], local = null }) {
  const sun = planets.find(p => p.key === 'sun'), moon = planets.find(p => p.key === 'moon');
  if (!sun || !moon) return null;
  const diff = norm(moon.sid - sun.sid);
  const sum = norm(moon.sid + sun.sid);

  const tithiIdx = Math.floor(diff / 12);            // 0..29
  const paksha = tithiIdx < 15 ? '白分' : '黑分';
  const tithiNum = (tithiIdx % 15) + 1;
  const tithiName = TITHI[tithiNum - 1];

  const yogaIdx = Math.floor(sum / (360 / 27));      // 0..26
  const yoga = YOGA[yogaIdx];

  const karanaIdx = Math.floor(diff / 6);            // 0..59
  const karana = karanaName(karanaIdx);

  const nakIdx = moon.nakIndex ?? Math.floor(norm(moon.sid) / (360 / 27));

  let vara = null;
  if (local) {
    const dow = new Date(Date.UTC(local.Y, local.M - 1, local.D)).getUTCDay();
    vara = { index: dow, name: VARA[dow], sanskrit: VARA_SANSKRIT[dow] };
  }

  // 月亮所处 Tithi 内的进度（用于判断是否临近边界——边界前后 1 小时内仪式含义不同）
  const tithiProgress = (diff % 12) / 12;
  // Karana 边界：同一日内可能跨两个 Karana，标出剩余比例供择时参考
  const karanaProgress = (diff % 6) / 6;

  return {
    tithi: { index: tithiIdx + 1, number: tithiNum, paksha, name: tithiName, progress: +tithiProgress.toFixed(3) },
    vara,
    nakshatra: { index: nakIdx + 1, name: NAK[nakIdx], pada: moon.pada ?? null, lord: moon.nakLord ?? null },
    yoga: { index: yogaIdx + 1, name: yoga[0], zh: yoga[1], nature: yoga[2] },
    karana: { index: karanaIdx + 1, name: karana.name, zh: karana.zh, progress: +karanaProgress.toFixed(3) },
    moonPhase: {
      elongation: +diff.toFixed(2),
      label: diff < 6 ? '新月前后' : diff < 174 ? '上弦渐盈' : diff < 186 ? '满月前后' : '下弦渐亏'
    },
    method: 'Tithi＝（月黄经−日黄经）÷12°，共 30 日分白黑两分；Karana＝同差÷6°，共 60 半日，第 1 为 Kimstughna、第 58–60 为 Shakuni/Chatushpada/Naga，余按七名循环；Yoga＝（月＋日）÷13°20′，共 27 名；Nakshatra 取月宿；Vara 按出生地当地日期取曜日。吉凶为传统分类，仅作择时参考。'
  };
}
