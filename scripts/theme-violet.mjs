// v1.0.0 液态紫罗兰主题：把 design.css 的粉色系精确映射为紫罗兰色系。
// 只在指定文件上做「整词」替换，逐条统计命中数，便于审查与回滚。
import {readFileSync, writeFileSync} from 'node:fs';

const FILE = process.argv[2] || 'assets/console/design.css';
let css = readFileSync(FILE, 'utf8');

// hex 映射：粉 → 紫（长串优先，避免前缀误伤）
const HEX = [
  // —— 品牌主粉 → 紫罗兰 ——
  ['#ff4f8b', '#7c5cd6'], // brand
  ['#ff77aa', '#9a7bea'],
  ['#ff8ab8', '#a98cf0'],
  ['#ff8fb6', '#a98cf0'],
  ['#ff7ba6', '#9b7de8'],
  ['#ffa3c7', '#b9a3f2'], // blush
  ['#ffb0d0', '#cdbcf3'],
  ['#ff9fc9', '#c3aef0'],
  ['#ffc3dc', '#d5c7f5'],
  ['#ffcee3', '#ddd2f7'],
  ['#ffdfed', '#ece5fb'], // rose
  ['#ffe0ee', '#eee7fc'],
  ['#ffe4f0', '#eee8fb'],
  ['#fff0f7', '#f3effc'],
  ['#fff1f8', '#f5f0ff'],
  ['#fff4fa', '#faf7ff'],
  ['#fff8fc', '#fbf9ff'],
  ['#fffafb', '#fdfcff'],
  ['#fffafd', '#fdfcff'],
  ['#fffdfd', '#fdfcff'],
  ['#ffd1e6', '#e6ddf9'],
  ['#ffe5ef', '#ece6fa'],
  // —— 深粉文字 → 深紫文字 ——
  ['#a8285d', '#4a2e9e'], // accent
  ['#b32657', '#55379f'],
  ['#c02a5f', '#5a3dad'],
  ['#e0568c', '#7c5cd6'],
  ['#e0357f', '#6f4fd0'],
  ['#8c2f5f', '#452c8c'],
  ['#7a2350', '#3f2879'],
  ['#8d2f5c', '#452c8c'],
  ['#a03a6c', '#4f3299'],
  ['#a51e52', '#41267e'],
  ['#85375e', '#4a2e8f'],
  ['#812650', '#3f2879'],
  ['#842b59', '#40297d'],
  ['#894785', '#5a3f94'],
  ['#8b2e45', '#4a2e8f'],
  ['#a01e4e', '#43287e'],
  ['#8f1c48', '#3e2575'],
  ['#55112f', '#2c1a5e'],
  // —— 四化徽标（保留可辨识差异，整体偏紫）——
  ['#c98746', '#b4813f'], // 禄：保持棕金
  ['#a666ad', '#8a68d0'], // 权
  ['#be65a0', '#8b6bd8'], // 科
  ['#c93673', '#6a4ac4'], // 忌
  // —— 粉灰中性 → 紫灰中性 ——
  ['#eee4ec', '#ebe6f5'],
  ['#f5eaf2', '#f0ecfa'],
  ['#f5ecf2', '#f1edfb'],
  ['#fbf5f8', '#faf8ff'],
  ['#f7f6fb', '#f5f3fc'],
  ['#f7f7fb', '#f4f2fa'],
  ['#f3d3e2', '#e2d9f7'],
  ['#e6afca', '#cdbff0'],
  ['#f2bfda', '#d8cbf4'],
  ['#dc9ab9', '#b7a5e0'],
  ['#dea9c5', '#c4b2ea'],
  ['#e8b5cc', '#cbb8ef'],
  ['#f493bb', '#a78ce8'],
  ['#bd739c', '#8f7ac2'],
  ['#ae6d96', '#8672bc'],
  ['#db8eae', '#9c86cc'],
  ['#a06d88', '#8b81a6'],
  ['#9c8c99', '#8d86a3'],
  ['#7a6a72', '#6f6880'],
  ['#b9a8b6', '#a79fb8'],
  ['#c8aabc', '#b6a9cf'],
  ['#d9c2cd', '#c6b9dd'],
  // —— 墨色微调（更偏冷紫，避免暖褐）——
  ['#262031', '#201c33'],
  ['#241d2b', '#1e1a2e'],
  ['#1b1719', '#17141f'],
  ['#1c171a', '#1a1526'],
  ['#4a3e45', '#453d54'],
  ['#8c7d86', '#8b83a0'],
];

// rgba 映射：按 RGB 三元组替换，保留 alpha 不变
const RGB = [
  ['255,79,139', '124,92,214'],   // brand
  ['255,119,170', '154,123,234'],
  ['255,138,184', '169,140,240'],
  ['255,143,182', '169,140,240'],
  ['255,182,206', '190,175,235'],
  ['255,163,199', '185,163,242'],
  ['255,192,220', '205,188,243'],
  ['255,223,237', '236,229,251'],
  ['255,241,248', '245,240,255'],
  ['255,240,247', '243,239,252'],
  ['168,40,93', '74,46,158'],
  ['179,38,87', '85,55,159'],
  ['224,53,127', '111,79,208'],
  ['200,170,188', '182,169,207'],
  ['219,142,174', '156,134,204'],
];

let hexHits = 0, rgbHits = 0;
const report = [];

for (const [from, to] of HEX) {
  const re = new RegExp(from.replace('#', '#'), 'gi');
  const n = (css.match(re) || []).length;
  if (n) { css = css.replace(re, to); hexHits += n; report.push(`${from} → ${to}  ×${n}`); }
}

for (const [from, to] of RGB) {
  const re = new RegExp(from.replace(/,\s*/g, '\\s*,\\s*'), 'g');
  const n = (css.match(re) || []).length;
  if (n) { css = css.replace(re, to); rgbHits += n; report.push(`rgba(${from}) → rgba(${to})  ×${n}`); }
}

writeFileSync(FILE, css);
console.log(`hex 替换 ${hexHits} 处，rgba 替换 ${rgbHits} 处`);
console.log(report.slice(0, 24).join('\n'));
console.log(`... 共 ${report.length} 类`);
