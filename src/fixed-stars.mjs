// 固定星合相：只取有明确占星传统的五颗（四大王星 + 大陵五），不凑星表。
// 坐标来源：IAU J2000 / ICRS，逐颗取自 SIMBAD 汇总的 Wikipedia infobox（Hipparcos 视差）。
//   轩辕十四 Regulus  α Leo  RA 10h08m22.311s   Dec +11°58′01.95″   79.3 ly   V 1.40
//   毕宿五   Aldebaran α Tau  RA 04h35m55.23907s Dec +16°30′33.4885″ 67 ly     V 0.86 (0.75–0.95)
//   心宿二   Antares   α Sco  RA 16h29m24.45970s Dec −26°25′55.2094″ 550 ly    V 0.6–1.6
//   北落师门 Fomalhaut α PsA  RA 22h57m39.0465s  Dec −29°37′20.050″  25.13 ly  V 1.16
//   大陵五   Algol     β Per  RA 03h08m10.1315s  Dec +40°57′20.332″  93 ly     V 2.12 (2.1–3.4)
// 口径边界：
//   1. 用 astronomy-engine 的 J2000 赤道坐标定义恒星，GeoVector→Ecliptic 自动完成岁差，
//      得到的是「当日」黄道黄经，而不是把 J2000 黄经原样套用。
//   2. DefineStar 不接受自行。五颗中自行最大的是北落师门（约 329 mas/yr），
//      至 2026 年累计约 0.009°，远小于 1° 容许度；超出本世纪初几十年的跨度须另行评估。
//   3. 距离只用于地球视差修正，量级小于 0.04″。
//   4. 只判「合」，容许度默认 1°（传统固定星合相常用 1°，非行星相位的 6–8°）。
//      不判固定星之间的相位，也不判冲/刑——这些没有跨流派的共识口径。
//   5. 恒星时（sidereal）盘须把恒星黄经同步减去 offset，与行星、四轴同一 zodiac 口径。
//   6. 传统主题只作历史信仰记录，不作吉凶断语；大陵五的「凶」明确标注为中世纪传统说法。
import * as A from 'astronomy-engine';

const hms = s => { const [h, m, sec] = s.split(':').map(Number); return h + m / 60 + sec / 3600; };
const dms = s => { const sign = s.startsWith('-') ? -1 : 1; const [d, m, sec] = s.replace(/^[+-]/, '').split(':').map(Number); return sign * (d + m / 60 + sec / 3600); };
const norm = x => ((x % 360) + 360) % 360;
const signed = x => norm(x + 180) - 180;

export const STARS = [
  { key: 'regulus', name: '轩辕十四', west: 'Regulus', designation: 'α Leo', hms: '10:08:22.311', dms: '+11:58:01.95', dist: 79.3, mag: 1.40,
    theme: '王权、名誉、领导位', tradition: '波斯四王星之一；古典传统称「狮子之心」，与王者、成名相连。' },
  { key: 'aldebaran', name: '毕宿五', west: 'Aldebaran', designation: 'α Tau', hms: '04:35:55.23907', dms: '+16:30:33.4885', dist: 67, mag: 0.86,
    theme: '坚韧、声望、资源', tradition: '波斯四王星之一；阿拉伯语意为「追随者」，因其随昴星团之后升起。' },
  { key: 'antares', name: '心宿二', west: 'Antares', designation: 'α Sco', hms: '16:29:24.45970', dms: '-26:25:55.2094', dist: 550, mag: 1.06,
    theme: '竞争、意志、决断', tradition: '波斯四王星之一；希腊语意为「火星之敌」，因色红似火星。中国古称「大火」。' },
  { key: 'fomalhaut', name: '北落师门', west: 'Fomalhaut', designation: 'α PsA', hms: '22:57:39.0465', dms: '-29:37:20.050', dist: 25.13, mag: 1.16,
    theme: '远见、理想、声名', tradition: '波斯四王星之一；托勒密把它列入宝瓶座，今归南鱼座。' },
  { key: 'algol', name: '大陵五', west: 'Algol', designation: 'β Per', hms: '03:08:10.1315', dms: '+40:57:20.332', dist: 93, mag: 2.12,
    theme: '中世纪视为最不祥的恒星', tradition: '食变星，光变 2.1–3.4 等；阿拉伯语意为「食尸鬼」。「凶」是历史信仰记录，不作命运判断。' }
];

let defined = false;
function ensureDefined() {
  if (defined) return;
  STARS.forEach((s, i) => A.DefineStar(A.Body['Star' + (i + 1)], hms(s.hms), dms(s.dms), s.dist));
  defined = true;
}

const STAR_CACHE = new Map();
// 当日黄道黄经（不含 zodiac offset）。按 ISO 日期缓存，同一天的多次查询只算一次。
export function starLongitude(date, key, offset = 0) {
  ensureDefined();
  const idx = STARS.findIndex(s => s.key === key);
  if (idx < 0) return null;
  const at = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(+at)) return null;
  const day = at.toISOString().slice(0, 10);
  const ck = day + '|' + key;
  if (!STAR_CACHE.has(ck)) {
    const p = A.Ecliptic(A.GeoVector(A.Body['Star' + (idx + 1)], at, true));
    STAR_CACHE.set(ck, norm(p.elon));
  }
  return norm(STAR_CACHE.get(ck) - (Number(offset) || 0));
}
export const clearStarCache = () => STAR_CACHE.clear();

const dmsText = deg => {
  const d = norm(deg), a = Math.floor(d), m = Math.floor((d - a) * 60);
  return `${a}°${String(m).padStart(2, '0')}′`;
};

/**
 * @param {object} p
 * @param {Date|string} p.date 出生时刻（UTC）
 * @param {Array} p.planets 盘面行星，含 name/lon；lon 已是减去 offset 后的黄经
 * @param {object} p.axes 盘面四轴，含 asc/mc；同样已减 offset
 * @param {number} p.offset 恒星时偏移（ tropical 盘为 0）
 * @param {number} p.orb 容许度，默认 1°
 */
export function fixedStarContacts({ date, planets = [], axes = {}, offset = 0, orb = 1 } = {}) {
  const limit = Math.max(0.1, Math.min(3, Number(orb) || 1));
  // 盘面 planets 里本身已含「上升/天顶」等虚点，axes 是同一组数据的另一入口；按名称去重避免重复报同一合相。
  const targets = [], seen = new Set();
  const add = t => { if (!seen.has(t.label)) { seen.add(t.label); targets.push(t); } };
  for (const p of planets) if (p && Number.isFinite(p.lon) && p.name) add({ label: p.name, lon: p.lon, kind: 'planet', speed: Number.isFinite(p.speed) ? p.speed : null });
  if (Number.isFinite(axes.asc)) add({ label: '上升', lon: axes.asc, kind: 'angle' });
  if (Number.isFinite(axes.mc)) add({ label: '天顶', lon: axes.mc, kind: 'angle' });
  const hits = [], positions = [];
  for (const s of STARS) {
    const lon = starLongitude(date, s.key, offset);
    if (lon === null) continue;
    positions.push({ key: s.key, name: s.name, west: s.west, lon, text: dmsText(lon), mag: s.mag });
    for (const t of targets) {
      const delta = signed(lon - t.lon);
      if (Math.abs(delta) <= limit) hits.push({
        star: s.key, starName: s.name, west: s.west, designation: s.designation,
        target: t.label, targetKind: t.kind, delta: Math.abs(delta),
        deltaText: `${dmsText(Math.abs(delta))}`,
        // delta>0 表示恒星在对象前方。顺行对象从低黄经追上前方的星为入相；
        // 逆行对象从高黄经退回后方的星为入相。四轴无速度，留 null 让 UI 不显示方向。
        applying: Number.isFinite(t.speed) ? (t.speed > 0 ? delta > 0 : delta < 0) : null,
        starLonText: dmsText(lon), theme: s.theme, tradition: s.tradition
      });
    }
  }
  hits.sort((a, b) => a.delta - b.delta || a.star.localeCompare(b.star));
  return {
    hits, positions, orb: limit,
    method: `五颗有共识传统的固定星（四大王星＋大陵五）；J2000 ICRS 坐标经 astronomy-engine 岁差换算至出生当日黄道黄经，${limit}° 内只判合相。恒星自行未计入，本世纪内影响小于 0.01°。恒星时盘同步减 offset。传统主题为历史信仰记录，不作吉凶判断。`
  };
}
