/* 主题取样脚本：逐页截图，用于比对配色/圆角/投影是否统一。
 * 用法：node scripts/shot-theme.mjs [port] [outdir] [light|dark]
 * 输出到 build/theme（已在 .gitignore 的 build/ 下，不会进仓库）。
 */
import {webkit} from 'playwright';
import {mkdir} from 'node:fs/promises';

const PORT = process.argv[2] || '8765';
const OUT  = process.argv[3] || 'build/theme';
const DARK = process.argv[4] === 'dark';
await mkdir(OUT, {recursive:true});

const browser = await webkit.launch({headless:true});
const context = await browser.newContext({viewport:{width:390,height:844}, isMobile:true, hasTouch:true, deviceScaleFactor:2,
  colorScheme: DARK ? 'dark' : 'light'});
await context.addInitScript(() => { try{localStorage.setItem('xy_onboarded','1');}catch{} });
const page = await context.newPage();
page.setDefaultTimeout(25000);
const errors = [];
page.on('pageerror', e => errors.push(e.message));

const shot = async (name) => {
  await page.waitForTimeout(400);
  await page.screenshot({path:`${OUT}/${name}.png`, animations:'disabled'});
  console.log('shot', name);
};

await page.goto(`http://127.0.0.1:${PORT}/`, {waitUntil:'networkidle'});
await page.waitForTimeout(600);

// 1) 起盘工作台弹层
await shot('01-newcase');

// 填表并生成命盘
await page.evaluate(() => {
  const f = document.getElementById('birthForm');
  const set = (n,v) => { const el=f.elements[n]; el.value=v;
    el.dispatchEvent(new Event('input',{bubbles:true}));
    el.dispatchEvent(new Event('change',{bubbles:true})); };
  set('name','液态取样'); set('date','1994-12-15'); set('clock','08:30');
  set('lat','30.66'); set('lon','104.06'); set('tz','8');
});
await page.getByRole('button',{name:'生成命盘',exact:true}).click();
await page.locator('.zi-board').waitFor();
await page.waitForTimeout(1000);
await shot('02-ziwei-chart');

// 模块面板
await page.locator('#moduleButton').click();
await shot('03-module-panel');
await page.locator('[data-module="vedic"]').click();
await page.locator('.vedic-chart').first().waitFor({state:'visible',timeout:20000});
await page.waitForTimeout(800);
await shot('04-vedic');
await page.keyboard.press('Escape').catch(()=>{});

// 底部滚动看 TabBar
await page.evaluate(() => { const s=document.getElementById('mainScrollView'); if(s) s.scrollTop = s.scrollHeight; });
await shot('05-scrolled-tabbar');

// 工具面板
try{
  await page.locator('#toolsButton').click();
  await page.waitForTimeout(700);
  await shot('06-tools');
  await page.keyboard.press('Escape').catch(()=>{});
}catch(e){ console.log('skip tools:', e.message); }

// 设置
try{
  await page.locator('#configButton').click();
  await page.waitForTimeout(700);
  await shot('07-config');
  await page.keyboard.press('Escape').catch(()=>{});
}catch(e){ console.log('skip config:', e.message); }

// 案例抽屉
try{
  await page.locator('#caseDrawerButton').click();
  await page.waitForTimeout(700);
  await shot('08-cases');
  await page.keyboard.press('Escape').catch(()=>{});
}catch(e){ console.log('skip cases:', e.message); }

// 时点 / 洞见 / 我 三个 tab
for(const [tab,name] of [['period','09-period'],['insights','10-insights'],['me','11-me']]){
  try{
    await page.locator(`.nav-tab-item[data-tab="${tab}"]`).click();
    await page.waitForTimeout(900);
    await shot(name);
  }catch(e){ console.log('skip', tab, e.message); }
}

// 深度报告（从洞见页进入，或直接点排名第一的深度报告入口）
try{
  await page.locator('#moduleButton').click();
  await page.waitForTimeout(300);
  const entry = page.locator('[data-module="deep"], [data-module="insight"], [data-deep-report]').first();
  if(await entry.count()){
    await entry.click();
    await page.waitForTimeout(1500);
    await shot('12-deep-report');
  } else {
    console.log('no deep entry found');
    await page.keyboard.press('Escape');
  }
}catch(e){ console.log('skip deep:', e.message); }

console.log('errors:', errors.length ? errors.join(' | ') : 'none');
await browser.close();
