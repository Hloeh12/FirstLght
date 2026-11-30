import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
const release=JSON.parse(await readFile(new URL('../app-release.json',import.meta.url),'utf8'));
import {chromium,webkit} from 'playwright';
const engine=process.env.FIRSTLIGHT_BROWSER||'chromium';
const browserType={chromium,webkit}[engine];
if(!browserType)throw Error('Unknown smoke-test browser');

const processServer=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:'18824'},stdio:['ignore','pipe','pipe']});
let browser;
await mkdir('build',{recursive:true});
try{
 await new Promise((resolve,reject)=>{
  processServer.stdout.once('data',resolve);
  processServer.once('error',reject);
  processServer.once('exit',code=>reject(Error('server exit '+code)));
 });
 browser=await browserType.launch({headless:true,executablePath:process.env.FIRSTLIGHT_BROWSER_EXECUTABLE||undefined});
 // 默认三视口全跑（CI 走默认）；本地排查单个断点时可 FIRSTLIGHT_VIEWPORTS=390x844 只跑一档。
 const viewports=(process.env.FIRSTLIGHT_VIEWPORTS||'390x844,320x568,844x390')
  .split(',').map(s=>s.trim().split('x').map(Number)).filter(([w,h])=>w>0&&h>0);
 for(const [index,[width,height]] of viewports.entries()){
  // WebKit 在 macOS runner 上连着跑多个视口会卡死：同一份代码本地三视口全过，runner 上却会在
  // 随机位置停在「performing click action」，主线程完全不动（截图等字体、#moduleButton 点击、
  // 抽屉 summary 各遇到一次）。每视口重建浏览器进程，切断跨视口的状态累积。
  if(index>0&&engine==='webkit'){
   await browser.close();
   browser=await browserType.launch({headless:true,executablePath:process.env.FIRSTLIGHT_BROWSER_EXECUTABLE||undefined});
  }
  const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  const page=await context.newPage(),errors=[],api=[];
  // GitHub macOS runner 上的 WebKit 跑完两个视口后明显变慢：同一份代码本地（Windows WebKit
  // 同版本）三视口 8 分 50 秒全过，runner 上却会在随机位置触发 30s 默认超时（截图等字体、
  // #moduleButton 点击、抽屉 summary 定位各失败过一次，本地均无法复现）。
  // 这些超时是「等得不够久」而不是「元素不存在」，所以 WebKit 放宽到 90s；chromium 维持 30s，
  // 不因为这条改动放松对真实实现的判定。
  if(engine==='webkit')page.setDefaultTimeout(90000);
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',request=>{if(new URL(request.url()).pathname.startsWith('/api/'))api.push(request.url());});
  // v0.71.0 新手引导：冒烟测试走完整交互链，预置「已引导」标记避免 toolSheet 遮罩挡住点击。
  await context.addInitScript(()=>{try{localStorage.setItem('xy_onboarded','1');}catch{}});
  await page.goto('http://127.0.0.1:18824/',{waitUntil:'networkidle'});
  const viewportGap=await page.evaluate(()=>{
   const scroll=document.getElementById('mainScrollView').getBoundingClientRect();
   const nav=document.getElementById('bottomNav').getBoundingClientRect();
   return {scrollBottom:scroll.bottom,navTop:nav.top};
  });
  assert(viewportGap.scrollBottom<=viewportGap.navTop-8,'scroll viewport must end above navigation: '+JSON.stringify(viewportGap));
  const checkSheet=async()=>{
   await page.locator('dialog[open]').evaluateAll(nodes=>Promise.all(nodes.flatMap(n=>n.getAnimations().map(a=>a.finished.catch(()=>{})))));
   const boxes=await page.locator('dialog[open]').evaluateAll(nodes=>nodes.map(n=>{
    const b=n.getBoundingClientRect(),s=n.querySelector('.sheet-body');
    return {drawer:n.id==='caseDrawer',width:b.width,top:b.top,bottom:b.bottom,height:b.height,viewport:innerHeight,viewportWidth:innerWidth,scroll:s&&getComputedStyle(s).overflowY};
   }));
   assert(boxes.length>0);
   for(const b of boxes){assert(b.top>=-.5&&b.bottom<=b.viewport+.5,JSON.stringify(b));if(b.drawer){assert(Math.abs(b.height-b.viewport)<1);assert(b.width<=Math.min(b.viewportWidth*.82,340)+1);}else assert(b.height<=b.viewport*.80+1||b.height>=b.viewport*.99-1,JSON.stringify(b));assert.equal(b.scroll,'auto');}
  };
  await checkSheet();
  // Simulate the iOS visual viewport shrinking while the layout viewport stays fixed.
  await page.locator('#inputSheet input').first().focus();
  await page.evaluate(()=>{
   Object.defineProperty(visualViewport,'height',{value:innerHeight*.5,configurable:true});
   visualViewport.dispatchEvent(new Event('resize'));
  });
  await page.waitForFunction(()=>document.documentElement.style.getPropertyValue('--sheet-limit')!=='');
  const keyboard=await page.locator('#inputSheet').evaluate(n=>{
   const b=n.getBoundingClientRect(),head=n.querySelector('.sheet-head').getBoundingClientRect();
   return {top:b.top,bottom:b.bottom,height:b.height,limit:visualViewport.height,closeTop:head.top,closeBottom:head.bottom};
  });
  assert(keyboard.height<=keyboard.limit*.88+1,JSON.stringify(keyboard));
  assert(keyboard.top>=0&&keyboard.closeTop>=0&&keyboard.closeBottom<=keyboard.limit+1,JSON.stringify(keyboard));
  await page.evaluate(()=>{delete visualViewport.height;visualViewport.dispatchEvent(new Event('resize'));});
  await page.waitForFunction(()=>document.documentElement.style.getPropertyValue('--sheet-limit')==='');
  await page.locator('#inputSheet').getByLabel('命主姓名',{exact:true}).fill('布局示例');
  async function chooseBirthTime(year,month,day,minute){
   const picker=page.locator('#inputSheet .civil-picker');
   await picker.locator('summary').click();
   for(const [key,value] of [['Y',year],['M',month],['D',day],['minute',minute]]){
    const wheel=picker.locator('[data-wheel="'+key+'"]');
    const selector='[data-wheel-value="'+value+'"]';
    await wheel.locator(selector).waitFor({state:'attached'});
    await wheel.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await wheel.evaluate((node,value)=>{const index=[...node.children].findIndex(option=>Number(option.dataset.wheelValue)===value);node.scrollTop=index*36;},value);
    await wheel.locator(selector+'[aria-selected="true"]').waitFor({state:'attached'});
   }
   await picker.locator('[data-wheel-apply]').click();
  }
  // v0.49.0：原生 date/time 控件退居数据层（display:none 但保留提交与读值），
  // 显示交给 civil-picker 注入的 <output>，避免同义信息重复出现四层。
  assert.equal(await page.locator('#inputSheet .native-civil-input').count(),2);
  assert.equal(await page.locator('#inputSheet .native-civil-input').first().isVisible(),false);
  const civilOutputs=page.locator('#inputSheet #birthForm label>output');
  assert.equal(await civilOutputs.count(),2);
  assert(await civilOutputs.first().isVisible());
  assert(await civilOutputs.nth(1).isVisible());
  await chooseBirthTime(1998,11,21,2);
  assert.equal(await page.locator('#birthForm [name=date]').inputValue(),'1998-11-21');
  assert.equal(await page.locator('#birthForm [name=clock]').inputValue(),'00:02');
  await page.locator('#inputSheet').getByLabel('纬度',{exact:true}).fill('30.361448');
  await page.locator('#inputSheet').getByLabel('经度',{exact:true}).fill('109.492552');
  if(width<=390){
   const layout=await page.locator('#birthForm').evaluate(form=>{
    const sheet=form.closest('dialog').getBoundingClientRect();
    const fields=[...form.querySelectorAll(':scope > label')].map(n=>n.getBoundingClientRect());
    return {sheet:{left:sheet.left,right:sheet.right},fields:fields.map(r=>({left:r.left,right:r.right,top:r.top,bottom:r.bottom}))};
   });
   for(const [i,r] of layout.fields.entries()){
    assert(r.left>=layout.sheet.left-1&&r.right<=layout.sheet.right+1,'birth field outside sheet '+i);
    if(i)assert(r.top>=layout.fields[i-1].bottom-1,'birth fields overlap '+(i-1)+'/'+i);
   }
  }
  await context.setOffline(true);
  await page.getByRole('button',{name:'生成命盘',exact:true}).click();
  await page.locator('.zi-board').waitFor();
  assert.equal(await page.locator('[data-palace]').count(),12);
  await page.screenshot({path:'build/mobile-'+engine+'-ziwei-'+width+'.png'});
  const useSystem=async(id,sub)=>{
   await page.getByRole('button',{name:'快捷案例',exact:true}).click();
   await checkSheet();
   await page.locator('summary').filter({hasText:'天机排盘工坊'}).click();
   await page.locator('summary').filter({hasText:sub}).click();
   await page.locator('[data-destination="'+id+'"]').click();
  };
  await page.getByRole('button',{name:'快捷案例',exact:true}).click();
  await checkSheet();
  assert.equal(await page.locator('#mainScrollView').evaluate(n=>getComputedStyle(n).overflowY),'hidden');
  await page.screenshot({path:'build/mobile-'+engine+'-drawer-'+width+'.png'});
  await page.locator('#caseDrawer summary').filter({hasText:'命理口径与算法配置'}).click();
  await page.locator('#prefs [name=place]').focus();
  await page.evaluate(()=>{Object.defineProperty(visualViewport,'height',{value:innerHeight*.5,configurable:true});visualViewport.dispatchEvent(new Event('resize'));});
  await page.waitForFunction(()=>document.documentElement.style.getPropertyValue('--drawer-content-height')!=='');
  const drawerKeyboard=await page.locator('#caseDrawer .dialog-content').evaluate(n=>({bottom:n.getBoundingClientRect().bottom,limit:visualViewport.height}));
  assert(drawerKeyboard.bottom<=drawerKeyboard.limit+1,JSON.stringify(drawerKeyboard));
  await page.evaluate(()=>{delete visualViewport.height;visualViewport.dispatchEvent(new Event('resize'));});
  await page.waitForFunction(()=>document.documentElement.style.getPropertyValue('--drawer-content-height')==='');

  await page.locator('#caseDrawer [data-close]').click();
  const shareSnapshot=async(kind)=>{
   await page.evaluate(()=>{
    window.__sharedChart=null;
    Object.defineProperty(window,'webkit',{configurable:true,value:{messageHandlers:{shareChart:{postMessage:data=>{window.__sharedChart=data;}}}}});
   });
   await page.getByRole('button',{name:'配置',exact:true}).click();
   await page.locator('#configSheet [data-config=share]').click();
   await page.locator('[data-share-current]').click();
   try{await page.waitForFunction(()=>typeof window.__sharedChart==='string',null,{timeout:15000});}catch(error){throw Error(kind+' share: '+await page.locator('[data-share-status]').textContent()+' | '+error.message);}
   const data=Buffer.from((await page.evaluate(()=>window.__sharedChart)).split(',')[1],'base64');
   assert.equal(data.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.equal(data.readUInt32BE(16),1440);assert(data.readUInt32BE(20)>500);
   await writeFile('build/mobile-'+engine+'-share-'+kind+'-'+width+'.png',data);
   await page.locator('#toolSheet [data-close]').click();
  };
  await page.locator('[data-mode=flying]').click();
  await shareSnapshot('ziwei');
  await useSystem('bazi','东方盘');
  const natalPeriod=await page.evaluate(()=>document.querySelector('[data-period-guidance]')?.textContent||'');
  await page.locator('[data-bazi-rails] [data-rail="流年"]').first().click();
  await page.locator('.period-guidance:not(.knowledge-report)').waitFor();
  const firstPeriod=await page.locator('[data-period-guidance]').textContent();
  if(natalPeriod)assert.notEqual(firstPeriod,natalPeriod,'period report must follow the timeline selection');
  await page.locator('[data-tab=insights]').click();
  assert.equal(await page.locator('#screen .knowledge-report').count(),0);
  assert.equal(await page.locator('[data-natal-background]').count(),1);
  assert.equal(await page.locator('[data-lifecycle-report]').count(),1);
  assert.equal(await page.locator('.current-period-report').count(),0);
  await page.locator('[data-tab=chart]').click();
  await page.locator('[data-bazi-rails] [data-rail="流年"]').nth(1).click();
  await page.waitForFunction(previous=>document.querySelector('[data-period-guidance]')?.textContent!==previous,firstPeriod);
  await page.locator('[data-tab=insights]').click();
  assert.equal(await page.locator('#screen .knowledge-report').count(),0);
  assert.equal(await page.locator('[data-period-guidance]').count(),0);
  await page.locator('[data-tab=chart]').click();
  assert.equal(await page.locator('.bazi-ghost').count(),0);
  await page.locator('[data-bazi-data]').evaluate(n=>Promise.all(n.getAnimations().map(a=>a.finished.catch(()=>{}))));
  await page.screenshot({path:'build/mobile-'+engine+'-bazi-'+width+'.png'});
  await page.locator('#moduleButton').click();
  await page.locator('#moduleSheet[open]').evaluate(n=>Promise.all(n.getAnimations().map(a=>a.finished.catch(()=>{}))));
  await page.locator('#moduleSheet [data-module=share]').click();
  await checkSheet();
  // 工具面板内容在分享模块点击后才挂载——显式等待条目出现，避免 CI 上动画竞态读到 0
  await page.locator('#toolSheet[open] [data-bazi-tool]').first().waitFor({state:'attached',timeout:15000});
  assert.equal(await page.locator('#toolSheet [data-bazi-tool]').count(),5);
  await page.locator('#toolSheet [data-close]').click();
  await shareSnapshot('bazi');
  await page.locator('[data-bazi-rails]').locator('xpath=preceding-sibling::div[contains(@class,"period-control-head")]').count().catch(()=>0);
  await page.locator('.period-master-reset').click();
  await page.waitForTimeout(500);
  const railsDbg=await page.evaluate(()=>[...document.querySelectorAll('[data-bazi-rails] .rail')].map(r=>[r.getAttribute('aria-label'),[...r.querySelectorAll('[aria-pressed=true]')].map(b=>b.textContent)]));
  console.log('rails-after-reset',JSON.stringify(railsDbg));
  assert(Array.isArray(railsDbg)&&railsDbg.length>=2,'rail timeline must stay rendered after reset');
  await page.locator('[data-tab=insights]').click();
  // v0.51.0 洞见页重做：本命内容改为「主轴摘要 + 六维结构」，用六维段标题做锚点更稳定
  assert((await page.locator('#screen').textContent()).includes('本命结构拆解'));
  await page.locator('[data-tab=chart]').click();
  await useSystem('vedic','印度盘');
  await page.locator('.vedic-chart').waitFor();assert.equal(await page.locator('[data-vedic-house]').count(),12);
  await page.locator('#moduleButton').click();
  await page.locator('#moduleSheet [data-module=share]').click();
  assert.equal(await page.locator('[data-vedic-action]').count(),10);
  await page.locator('[data-vedic-action=yogini]').click();
  assert((await page.locator('[data-vedic-yogini]').textContent()).includes('36 年'),'yogini dasha panel must render');
  await page.locator('#moduleButton').click();
  await page.locator('#moduleSheet [data-module=share]').click();
  await page.locator('[data-vedic-action=states]').click();
  assert(await page.locator('[data-vedic-states] .term').count()>0);
  // 点击 action 会关闭 toolSheet，切换面板前须重新打开
  await page.locator('#moduleButton').click();
  await page.locator('#moduleSheet [data-module=share]').click();
  await page.locator('[data-vedic-action=ashtakavarga]').click();
  assert((await page.locator('[data-vedic-ashtakavarga]').textContent()).includes('337'),'ashtakavarga panel must render with SAV check');
  // v1.5.0：SAV 归并到「主要支撑」+ Kaksha 八分。矩阵 12×7 在折叠里，Kaksha 两张表默认展开。
  assert((await page.locator('[data-vedic-ashtakavarga] table').first().textContent()).includes('主要支撑'),'SAV 表须给出 bindu 来源');
  assert.equal(await page.locator('[data-vedic-ashtakavarga] .kx-bav tr').count(),8,'BAV 明细应 7 曜 + 表头');
  assert.equal(await page.locator('[data-vedic-kaksha]').count(),1,'须有 Kaksha 卡');
  assert.equal(await page.locator('[data-vedic-kaksha] .kx-bite').count(),14,'Kaksha 应给本命 7 + 行运 7 条判定');
  for(const t of await page.locator('[data-vedic-kaksha] .kx-bite').evaluateAll(ns=>ns.map(n=>n.dataset.b)))
   assert(t==='yes'||t==='no','Kaksha 判定值只能是有分/无分：'+t);
  assert(/第\d+段\s*·\s*(土星|木星|火星|太阳|金星|水星|月亮|上升)/.test(await page.locator('[data-vedic-kaksha]').textContent()),'须标出段位与段主');
  if(process.env.FIRSTLIGHT_SNAP){
   // 元素截图在长弹层里会被裁到可视区，改用「滚到中间 + 视口截图」，看到的就是用户看到的
   await page.locator('[data-vedic-ashtakavarga]').evaluate(n=>n.scrollIntoView({block:'start'}));
   await page.waitForTimeout(300);
   await page.screenshot({path:'build/astha-150.png'});
   await page.locator('[data-vedic-kaksha]').evaluate(n=>n.scrollIntoView({block:'start'}));
   await page.waitForTimeout(300);
   await page.screenshot({path:'build/kaksha-150.png'});
  }
  await page.locator('#moduleButton').click();
  await page.locator('#moduleSheet [data-module=share]').click();
  await page.locator('[data-vedic-action=shadbala]').click();
  assert(await page.locator('[data-vedic-shadbala] table').count()>0,'shadbala audit panel must render');
  await page.locator('#moduleButton').click();
  await page.locator('#moduleSheet [data-module=share]').click();
  await page.locator('[data-vedic-action=varsha]').click();
  assert((await page.locator('[data-vedic-varsha]').textContent()).includes('Muntha'),'varshaphala panel must render');
  await page.locator('[data-layout=south]').click();assert.equal(await page.locator('[data-vedic-house]').count(),12);await page.locator('[data-varga="60"]').click();assert((await page.locator('#vedic h2').first().textContent()).includes('D60'));assert.equal(await page.locator('.vedic-dasha').count(),4);await page.locator('[data-dasha]').last().click();
  const south=await page.locator('.south-chart').evaluate(n=>({chart:n.getBoundingClientRect().toJSON(),houses:[...n.querySelectorAll('.south-house')].map(h=>({box:h.getBoundingClientRect().toJSON(),scroll:h.scrollWidth,client:h.clientWidth}))}));
  assert(south.houses.every(h=>h.box.left>=south.chart.left-1&&h.box.right<=south.chart.right+1&&h.scroll<=h.client+1),'south chart must contain every house');
  assert((await page.locator('[data-dasha-detail]').textContent()).includes('大运'));
  const vedicPeriod=await page.locator('[data-vedic-period-report]').textContent();
  assert(vedicPeriod.includes('主星落点'),'vedic period report must name the ruling planet');
  await page.locator('[data-v-time="1"]').click();await page.waitForTimeout(600);
  await page.screenshot({path:'build/mobile-'+engine+'-vedic-'+width+'.png'});
  await shareSnapshot('vedic');
  await useSystem('west','西洋盘');
  await page.locator('#westernChart').waitFor();
  await page.locator('[data-mode=transit]').click();await page.waitForFunction(()=>document.querySelector('[data-period-guidance]')?.textContent.includes('当前推运专属分析'));
  const westPeriod=await page.locator('[data-period-guidance]').textContent();await page.locator('[data-unit=month][data-step="1"]').click();await page.waitForFunction(previous=>document.querySelector('[data-period-guidance]')?.textContent!==previous,westPeriod);
  await page.locator('[data-astro-date]').click();
  await page.locator('#toolSheet .civil-picker[open] [data-wheel=minute]').waitFor();
  await page.locator('#toolSheet [data-wheel-now]').click();
  await page.locator('#toolSheet [data-wheel-apply]').click();
  await page.locator('#toolSheet[open]').waitFor({state:'detached'});
  await page.locator('[data-tab=insights]').click();assert((await page.locator('#screen').textContent()).includes('西洋'));
  await page.locator('[data-tab=chart]').click();
  assert(await page.getByRole('meter').count()>0);
  // v0.99.0 起能量条品牌渐变取自 liquid-violet.css：淡紫 #cdb9f5 → #a98cf0
  assert((await page.locator('.energy-fill').first().evaluate(n=>getComputedStyle(n).backgroundImage)).includes('205, 185, 245'));
  await page.screenshot({path:'build/mobile-'+engine+'-western-'+width+'.png'});
  await page.locator('[data-wheel-focus="inner-sun"]').click();
  await page.locator('[data-wheel-card]:not([hidden])').waitFor();
  assert((await page.locator('[data-wheel-card]').textContent()).includes('太阳'));
  assert((await page.locator('.aspect-detail').first().textContent()).includes('标准角'));
  assert(await page.locator('.aspect-detail').count()<=12);
  await page.locator('[data-aspect-filter=all]').click();assert(await page.locator('.aspect-detail').count()>12);
  await page.locator('[data-aspect-toggle]').click();assert(await page.locator('.aspect-detail').count()<=12);
  await page.locator('[data-aspect-filter=tight]').click();
  await page.locator('[data-aspect-filter=main]').click();
  await page.locator('#moduleButton').click();
  await page.locator('#moduleSheet [data-module=share]').click();
  await page.locator('[data-astro-config]').click();
  await checkSheet();
  const internal=await page.locator('#toolSheet .sheet-body').evaluate(n=>({height:n.clientHeight,content:n.scrollHeight}));
  assert(internal.content>internal.height,'settings must scroll inside the bounded sheet');
  await page.locator('#toolSheet [data-close]').click();
  await page.locator('#instantTop').click();await page.locator('#instantToggle[data-chart-action=restore]').waitFor({state:'attached'});const instantClock=(await page.locator('#chartBasisTime').textContent()).split(' · ')[1];
  assert((await page.locator('#chartBasisTime').textContent()).includes(instantClock));
  assert((await page.locator('[data-profile-name]').textContent()).includes('即刻天象'));
  assert((await page.locator('#chartBasisTime').textContent()).includes('即刻天象'));
  await page.locator('#instantTop').click();
  await page.waitForFunction(() => document.querySelector('#chartBasisTime').textContent.includes('本命基准'), null, {timeout: 15000});
  assert((await page.locator('[data-profile-name]').textContent()).includes('布局示例'));
  assert((await page.locator('#chartBasisTime').textContent()).includes('1998-11-21 00:02'));
  await page.locator('#mainScrollView').evaluate(n=>n.scrollTop=500);await page.locator('#appTopBar').evaluate(n=>n.dispatchEvent(new MouseEvent('click',{bubbles:true})));await page.waitForFunction(()=>document.querySelector('#mainScrollView').scrollTop<5);
  assert(await page.locator('[data-tab=cases]').isVisible(),JSON.stringify(await page.evaluate(()=>({body:document.body.className,dialogs:[...document.querySelectorAll('dialog[open]')].map(n=>n.id),nav:getComputedStyle(document.querySelector('#bottomNav')).visibility,instant:document.querySelector('#instantToggle').hidden}))));
  await page.locator('[data-tab=cases]').click();await page.waitForTimeout(400);
  const samples=await page.evaluate(async()=>{
   const nav=document.querySelector('#bottomNav'),pill=document.querySelector('#tabLiquidPill'),button=nav.querySelector('[data-tab=me]');
   button.click();const positions=[];
   for(let i=0;i<25;i++){
    await new Promise(resolve=>requestAnimationFrame(resolve));const p=pill.getBoundingClientRect(),b=button.getBoundingClientRect();
    positions.push({x:p.left,y:b.top,animations:pill.getAnimations().map(a=>a.effect.getKeyframes().map(k=>k.scale))});
   }
   return positions;
  });
  assert(samples.every((s,i)=>!i||s.x>=samples[i-1].x-.6),'pill must never rebound');
  assert(Math.max(...samples.map(s=>s.y))-Math.min(...samples.map(s=>s.y))<=1.6,'selected tab moves only 1.5 px');
  assert(samples.every(s=>s.animations.flat().every(scale=>scale===undefined)),'pill has no scale keyframes');
  for(const tab of ['cases','chart','insights','me']){
   await page.locator('[data-tab="'+tab+'"]').click();
   // 等胶囊过渡真正结束再量：洞见页内容变多后，布局会晚一拍触发 ResizeObserver，
   // 固定 500ms 有时会量到行进中的位置（曾出现 right 超出 tabRight 0.45px 的假失败）。
   await page.locator('#tabLiquidPill').evaluate(n=>Promise.all(n.getAnimations().map(a=>a.finished.catch(()=>{}))));
   await page.waitForTimeout(80);
   const pill=await page.locator('#tabLiquidPill').evaluate(n=>{
    const p=n.getBoundingClientRect(),b=document.querySelector('#bottomNav [aria-current=page]').getBoundingClientRect();
    return {left:p.left,right:p.right,top:p.top,bottom:p.bottom,tabLeft:b.left,tabRight:b.right,tabTop:b.top,tabBottom:b.bottom};
   });
   assert(pill.left>=pill.tabLeft-1&&pill.right<=pill.tabRight+1,JSON.stringify(pill));
  }
  await page.locator('[data-tab="me"]').click();
  await page.locator('[data-maintenance]>summary').click();
  assert.equal(await page.locator('[data-app-version]').textContent(),`星谕 FirstLight ${release.version}（${release.build}）`);
  if(process.env.GITHUB_SHA)assert((await page.locator('[data-app-build]').textContent()).includes(process.env.GITHUB_SHA.slice(0,7)));
  assert((await page.locator('[data-app-build]').textContent()).includes('构建标识'));
  await page.locator('[data-release-history]').click();
  await checkSheet();
  await page.locator('.release-entry').nth(1).locator('summary').click();
  assert((await page.locator('#toolSheet').textContent()).includes('9903fbf'));
  await page.screenshot({path:'build/mobile-'+engine+'-releases-'+width+'.png'});
  await page.locator('#toolSheet [data-close]').click();
  await page.locator('[data-draw-guide]').click();
  await page.getByText('今日能量天平',{exact:true}).waitFor();
  const metrics=await page.evaluate(()=>{
   const main=document.querySelector('#mainScrollView');
   main.scrollTop=main.scrollHeight;
   const footer=document.querySelector('.soul-footer').getBoundingClientRect();
   const tab=document.querySelector('#bottomNav').getBoundingClientRect();
   const body=getComputedStyle(document.body);
   return {root:document.documentElement.scrollTop,bodyY:document.body.scrollTop,overflow:body.overflow,position:body.position,scroll:main.scrollTop,
    footer:footer.bottom,tab:tab.top,z:getComputedStyle(document.querySelector('#bottomNav')).zIndex,wide:document.documentElement.scrollWidth,viewport:innerWidth};
  });
  assert.equal(metrics.root,0);assert.equal(metrics.bodyY,0);
  assert.equal(metrics.overflow,'hidden');assert.equal(metrics.position,'fixed');assert.equal(metrics.z,'300');
  assert(metrics.scroll>0);assert(metrics.footer<=metrics.tab+1);
  assert(metrics.wide<=metrics.viewport);
  const layers=await page.evaluate(()=>{
   const top=document.querySelector('#appTopBar').getBoundingClientRect(),main=document.querySelector('#mainScrollView').getBoundingClientRect(),nav=document.querySelector('#bottomNav').getBoundingClientRect();
   const buttons=[...document.querySelectorAll('#appTopBar button')].filter(b=>b.getClientRects().length).map(b=>{const r=b.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom};});
   return {top:top.bottom,main:main.top,navHeight:nav.height,buttons,width:innerWidth,rootX:document.documentElement.getBoundingClientRect().left};
  });
  assert(layers.top<=layers.main+.5);assert.equal(layers.navHeight,56);assert.equal(layers.rootX,0);
  for(let i=0;i<layers.buttons.length;i++){
   const b=layers.buttons[i];assert(b.left>=0&&b.right<=layers.width);if(i)assert(b.left>=layers.buttons[i-1].right);
  }
  await page.getByRole('button',{name:'快捷案例',exact:true}).click();
  await checkSheet();
  assert.equal(await page.locator('#mainScrollView').evaluate(n=>n.style.pointerEvents),'none');
  await page.locator('#caseDrawer [data-diagnostics]').click();
  assert.equal(await page.locator('#mainScrollView').evaluate(n=>n.style.pointerEvents),'auto');
  await checkSheet();
  await page.locator('[data-check-device]').click();
  await page.getByText('5/5 项通过',{exact:true}).waitFor();
  console.log(engine+' '+width+'×'+height+' 离线自检：'+(await page.locator('[data-diagnostic-checks] li').allTextContents()).join(' | '));
  await page.locator('#toolSheet [data-close]').click();
  await page.locator('#configButton').click();
  // 配置弹层有 .22s 上滑动画：慢速 runner 上若立即点击，手指会落在滑动中的行外，
  // 出生资料弹层便不会打开（表现为「纬度」输入框一直不可见）。先等动画收敛再点。
  await page.locator('#configSheet').evaluate(n=>Promise.all(n.getAnimations().map(a=>a.finished.catch(()=>{}))));
  await page.locator('#configSheet [data-config=edit]').first().click();
  await page.locator('#inputSheet[open]').waitFor({state:'visible',timeout:10000});
  await checkSheet();
  await page.locator('#inputSheet').getByLabel('纬度',{exact:true}).fill('70');
  await page.getByRole('button',{name:'生成命盘',exact:true}).click();
  await useSystem('west','西洋盘');
  await page.locator('.house-warning').waitFor();
  assert((await page.locator('.house-warning').textContent()).includes('高纬度'));
  await page.screenshot({path:'build/mobile-'+engine+'-polar-'+width+'.png'});
  assert.deepEqual(api,[]);assert.deepEqual(errors,[]);
  await page.locator('[data-tab=cases]').click();
  await page.locator('[data-create]').click();
  await page.locator('#inputSheet[open]').waitFor({state:'visible',timeout:10000});
  await page.locator('#inputSheet').getByLabel('命主姓名',{exact:true}).fill('跨组同伴');
  await chooseBirthTime(2001,5,4,720);
  await page.locator('#birthForm [name=category]').selectOption({label:'亲人'});
  await page.locator('#inputSheet').getByLabel('纬度',{exact:true}).fill('31.23');
  await page.locator('#inputSheet').getByLabel('经度',{exact:true}).fill('121.47');
  await page.getByRole('button',{name:'生成命盘',exact:true}).click();await page.waitForFunction(()=>!document.querySelector('#inputSheet').open&&document.querySelector('[data-profile-name]').textContent.includes('跨组同伴'));
  await page.locator('[data-tab=cases]').click();await page.locator('[data-group=我的]').click();
  await page.locator('#caseSearch').fill('跨组同伴');
  assert.equal(await page.locator('[data-case]').count(),1);assert((await page.locator('.case-group-badge').textContent()).includes('亲人'));
  await page.locator('[data-action=delete]').click();await checkSheet();await page.locator('[data-cancel-delete]').click();
  assert.equal(await page.locator('[data-case]').count(),1);
  await page.locator('[data-clear-search]').click();assert((await page.locator('[data-case]').first().textContent()).includes('布局示例'));
  await page.locator('[data-tab=chart]').click();await page.getByRole('button',{name:'快捷案例',exact:true}).click();await page.locator('summary').filter({hasText:'关系星系'}).click();await page.locator('[data-destination=synastry]').click();
  await page.locator('[data-select-other]').click();await page.locator('[data-other]').first().click();
  await page.getByText(/契合度 \d+%/).first().waitFor();
  // v1.3.0：合婚对照卡——四体系并置，不再有加权总分与雷达图。
  await page.locator('.compat-card').waitFor();
  assert.equal(await page.locator('.compat-dir').count(),4,'四维方向行应齐全');
  assert.equal(await page.locator('.compat-total').count(),0,'加权总分已移除');
  assert.equal(await page.locator('.compat-radar').count(),0,'雷达图随归一化分数一并移除');
  const compatKind=await page.locator('.compat-cons').getAttribute('data-k');
  assert(['support','challenge','mixed','neutral','divergent','insufficient'].includes(compatKind),'共识类型不合法: '+compatKind);
  for(const v of await page.locator('.compat-dir').evaluateAll(ns=>ns.map(n=>n.dataset.v)))assert(['support','mixed','challenge','unknown'].includes(v),'方向值不合法: '+v);
  if(process.env.FIRSTLIGHT_SNAP)await page.locator('.compat-card').screenshot({path:'build/compat-130.png'});
  // v1.4.0：多人对照——N 人两两矩阵，不产生群体总分。
  for(const d of await page.locator('dialog[open]').all())await d.evaluate(n=>n.close());
  await page.locator('#moduleButton').click();
  await page.locator('#moduleSheet [data-module=group]').click();
  await page.locator('#grpPicks .grp-pick').first().waitFor();
  const grpN=await page.locator('#grpPicks input:checked').count();
  assert(grpN>=2,'多人对照默认应至少选中 2 人');
  await page.locator('#grpGo').click();
  await page.locator('#grpOut .grp-matrix').waitFor({state:'visible',timeout:30000});
  assert.equal(await page.locator('.grp-matrix td[data-gpair]').count(),grpN*(grpN-1),'矩阵格数应为 N×(N-1)');
  assert.equal(await page.locator('.grp-total').count(),0,'多人对照不得产生群体总分');
  assert((await page.locator('.grp-legend').textContent()).includes('判定分歧'),'矩阵图例应说明分歧格');
  assert(await page.locator('.grp-net-row').count()>=grpN,'每人应各有一行位置说明');
  await page.locator('.grp-matrix td[data-gpair]').first().click();
  await page.locator('.grp-dim').first().waitFor();
  assert.equal(await page.locator('.grp-dim').count(),4,'单对详情应列出四维依据');
  if(process.env.FIRSTLIGHT_SNAP)await page.locator('#toolSheet').screenshot({path:'build/group-140.png'});
  for(const d of await page.locator('dialog[open]').all())await d.evaluate(n=>n.close());
  await page.waitForTimeout(200);
  await page.locator('[data-pair-picker-toggle]').click();await page.locator('.pair-picker-item[data-pair-mode=composite]').waitFor({state:'visible',timeout:10000});
  await page.locator('.pair-picker-item[data-pair-mode=composite]').click();await page.locator('.pair-reading').waitFor();assert.equal(await page.locator('#westernChart').count(),1);
  await page.screenshot({path:'build/mobile-'+engine+'-composite-'+width+'.png'});await shareSnapshot('composite');
  await useSystem('west','西洋盘');const active=await page.evaluate(()=>localStorage.getItem('xy_active_profile'));await page.locator('#instantTop').click();
  await page.locator('[data-mode=sky][aria-pressed=true]').waitFor();await page.locator('#westernChart').waitFor();
  assert.equal(await page.evaluate(()=>localStorage.getItem('xy_active_profile')),active);
  assert((await page.locator('[data-instant-caption]').textContent()).includes('本地'));await shareSnapshot('instant');
  assert.deepEqual(api,[]);assert.deepEqual(errors,[]);
  await page.screenshot({path:'build/mobile-'+engine+'-'+width+'.png'});
  console.log('PASS',width+'px','offline charts, Chinese aspects, sheet limits and TabBar clearance');
  await context.close();
 }
} catch(error){
 if(browser)for(const context of browser.contexts())for(const page of context.pages()){
  await page.screenshot({path:'build/mobile-'+engine+'-failure.png'}).catch(()=>{});
 }
 throw error;
} finally{
 await browser?.close();
 processServer.kill();
}
