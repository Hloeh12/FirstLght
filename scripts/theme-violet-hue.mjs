// v1.0.0 液态紫罗兰主题 · 第二遍：色相统一。
// 第一遍按精确色值映射了主要粉色；这里把仍落在「粉/洋红」色相区间（290°–360°、0°–18°）
// 的颜色按 HSL 统一旋到紫罗兰区间（258°–278°），保持明度与饱和度 —— 让全站色调收敛一致。
import {readFileSync, writeFileSync} from 'node:fs';

const FILE = process.argv[2] || 'assets/console/design.css';
let css = readFileSync(FILE, 'utf8');

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  const l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn;
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  let h;
  if (mx === r) h = ((g - b) / d + (g < b ? 6 : 0));
  else if (mx === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [((h * 60) % 360 + 360) % 360, s, l];
}

function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs((h / 60) % 2 - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [
    Math.round(clamp((r + m) * 255, 0, 255)),
    Math.round(clamp((g + m) * 255, 0, 255)),
    Math.round(clamp((b + m) * 255, 0, 255)),
  ];
}

// 粉/洋红色相判定 + 目标色相
function remapHue(h, s, l) {
  if (s < 0.05) return null;                 // 近灰不动
  if (l < 0.03 || l > 0.97) return null;     // 近黑/近白不动
  let t = null;
  if (h >= 290 && h <= 360) t = (h - 290) / 70;        // 洋红→紫
  else if (h >= 0 && h <= 18) t = h / 18;              // 正红→紫
  if (t === null) return null;
  return h >= 290 ? 258 + t * 16 : 274 + t * 4;
}

// 保护名单：五行五色与四化等「语义色」不得改色相，否则盘面读不出来。
const PROTECT_HEX = new Set([
  'c53a2f', // 火 / 有用（红）
  '2f7d46', // 木（绿）
  'a87614', // 土（黄）
  '7a8391', // 金（灰）
  '2b5fa8', // 水（蓝）
  'b4813f', // 禄（棕金）
  '8a68d0', '8b6bd8', '6a4ac4', // 权/科/忌（紫系，已是目标色）
  'b0895c', // 中性（棕）
  'b3261e', // 报告表内「告警」红——语义警示，不可改色相
]);
const PROTECT_RGB = new Set([
  '197,58,47', '47,125,70', '168,118,20', '122,131,145', '43,95,168', '180,129,63', '176,137,92',
]);

let hexN = 0, rgbN = 0;
const samples = [];

// —— 0) 8 位 hex（#rrggbbaa）：只转前 6 位，保留 alpha ——
css = css.replace(/#([0-9a-fA-F]{6})([0-9a-fA-F]{2})\b/g, (m, hx, aa) => {
  if (PROTECT_HEX.has(hx.toLowerCase())) return m;
  const r = parseInt(hx.slice(0, 2), 16), g = parseInt(hx.slice(2, 4), 16), b = parseInt(hx.slice(4, 6), 16);
  const [h, s, l] = rgbToHsl(r, g, b);
  const nh = remapHue(h, s, l);
  if (nh === null) return m;
  const [nr, ng, nb] = hslToRgb(nh, s, l);
  hexN++;
  return '#' + [nr, ng, nb].map(v => v.toString(16).padStart(2, '0')).join('') + aa;
});

// —— 1) hex ——
css = css.replace(/#([0-9a-fA-F]{6})\b/g, (m, hx) => {
  if (PROTECT_HEX.has(hx.toLowerCase())) return m;
  const r = parseInt(hx.slice(0, 2), 16), g = parseInt(hx.slice(2, 4), 16), b = parseInt(hx.slice(4, 6), 16);
  const [h, s, l] = rgbToHsl(r, g, b);
  const nh = remapHue(h, s, l);
  if (nh === null) return m;
  const [nr, ng, nb] = hslToRgb(nh, s, l);
  hexN++;
  if (samples.length < 8) samples.push(`${m} → rgb(${nr},${ng},${nb})`);
  return '#' + [nr, ng, nb].map(v => v.toString(16).padStart(2, '0')).join('');
});

// —— 2) rgba( / rgb( ——
css = css.replace(/\brgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(\s*,\s*[0-9.]+)?\s*\)/g,
  (m, rs, gs, bs, alpha) => {
    if (PROTECT_RGB.has(`${+rs},${+gs},${+bs}`)) return m;
    const r = +rs, g = +gs, b = +bs;
    const [h, s, l] = rgbToHsl(r, g, b);
    const nh = remapHue(h, s, l);
    if (nh === null) return m;
    const [nr, ng, nb] = hslToRgb(nh, s, l);
    rgbN++;
    if (samples.length < 12) samples.push(`rgb(${r},${g},${b}) → rgb(${nr},${ng},${nb})`);
    return alpha ? `rgba(${nr},${ng},${nb}${alpha})` : `rgb(${nr},${ng},${nb})`;
  });

writeFileSync(FILE, css);
console.log(`色相统一：hex ${hexN} 处，rgb/a ${rgbN} 处`);
console.log(samples.join('\n'));
