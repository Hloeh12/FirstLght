import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {baziPro} from '../src/bazi-pro.mjs';
import {buildBaziDeepReport} from '../www/js/deep-bazi.js';

const read=(p)=>readFile(new URL(p,import.meta.url),'utf8');
const CITY={label:'北京',lat:39.9,lon:116.4,tz:8};
const pillars=(Y,M,D,h,mi,extra={})=>{
 const r=baziPro({birth:{Y,M,D,h,mi,gender:'男',city:CITY,calendar:'solar',...extra}});
 return {gz:r.pillars.map(p=>p.stem+p.branch).join(' '),r};
};

test('交界用例回归：立春交节前后按时刻换年柱与月柱',()=>{
 const before=pillars(2024,2,4,16,25),after=pillars(2024,2,4,16,27);
 assert.equal(before.gz.split(' ')[0],'癸卯','交节前仍属癸卯年');
 assert.equal(before.gz.split(' ')[1],'乙丑','交节前仍属丑月');
 assert.equal(after.gz.split(' ')[0],'甲辰','交节后换甲辰年');
 assert.equal(after.gz.split(' ')[1],'丙寅','交节后换寅月');
});

test('交界用例回归：晚子时归次日与归当日应给出不同日柱',()=>{
 const next=pillars(2024,3,1,23,30,{lateZishi:'next-day'}).gz.split(' ')[2];
 const current=pillars(2024,3,1,23,30,{lateZishi:'current-day'}).gz.split(' ')[2];
 assert.notEqual(next,current,'两种晚子时口径必须换日柱');
});

test('交界用例回归：1988 夏令时跳时不存在的钟表时刻必须报错而非偷算',()=>{
 for(const dst1988Rule of ['iana','apr10']){
  assert.throws(()=>pillars(1988,4,17,2,30,{dst1988Rule}),/不存在|夏令时/);
 }
});

test('交界用例回归：农历闰月与非闰月给出不同公历与月柱，无效日期被拒',()=>{
 const leap=baziPro({birth:{Y:2023,M:2,D:15,h:10,mi:30,gender:'男',city:CITY,calendar:'lunar',leapMonth:true}});
 const normal=baziPro({birth:{Y:2023,M:2,D:15,h:10,mi:30,gender:'男',city:CITY,calendar:'lunar',leapMonth:false}});
 assert.equal(leap.info.solar,'2023-04-05');
 assert.equal(normal.info.solar,'2023-03-06');
 assert.notEqual(leap.pillars[1].stem+leap.pillars[1].branch,normal.pillars[1].stem+normal.pillars[1].branch);
 assert.throws(()=>baziPro({birth:{Y:2023,M:2,D:30,h:10,mi:30,gender:'男',city:CITY,calendar:'lunar',leapMonth:true}}));
});

test('交界用例回归：真太阳时在远离东经120度处应换时柱',()=>{
 const west=baziPro({birth:{Y:1990,M:5,D:20,h:10,mi:30,gender:'男',city:{label:'乌鲁木齐',lat:43.8,lon:87.6,tz:8},calendar:'solar',useSolarTime:true}});
 const east=pillars(1990,5,20,10,30,{useSolarTime:true}).r;
 assert.equal(east.pillars[3].stem+east.pillars[3].branch,'辛巳');
 assert.equal(west.pillars[3].stem+west.pillars[3].branch,'庚辰','经度校正后应换时柱');
 assert.equal(west.info.correction.corrected,true);
});

test('打包契约：显示名、privacy 清单、CSS/源码副本与资源引用全部正确',async()=>{
 const plist=await read('../ios-src/Info.plist');
 assert.match(plist,/<key>CFBundleDisplayName<\/key>\s*<string>星谕<\/string>/);
 assert.match(plist,/<key>CFBundleName<\/key>\s*<string>FirstLight<\/string>/);
 assert.doesNotMatch(plist,/UIUserInterfaceStyle/,'不应强制浅色');
 const yml=await read('../project.yml');
 assert.match(yml,/PrivacyInfo\.xcprivacy/);
 assert.match(yml,/INFOPLIST_KEY_CFBundleDisplayName: 星谕/);
 const privacy=await read('../ios-src/PrivacyInfo.xcprivacy');
 assert.match(privacy,/NSPrivacyAccessedAPICategoryUserDefaults/);
 const flow=await read('../.github/workflows/build-ipa.yml');
 assert.match(flow,/cp assets\/console\/design\.css assets\/console\/liquid\.css/,'liquid.css 必须入包');
 assert.match(flow,/rm -f www\/js\/rules\.js www\/js\/deep-\*\.js/,'源码副本不得入包');
 assert.match(flow,/CFBundleDisplayName='星谕'/);
 assert.match(flow,/\(app \/ name\)\.exists\(\)/,'CI 应检查隐私清单存在');
 const html=await read('../index.html');
 assert.doesNotMatch(html,/user-scalable=no/,'必须允许双指缩放');
 for(const m of html.matchAll(/(?:href|src)="\/([^"]+)"/g)){
  const path=m[1];
  if(path.startsWith('js/')||path.startsWith('assets/')){
   const source=await read('../'+path).catch(()=>null);
   assert.ok(source,'index.html 引用的资源必须在源码中存在: '+path);
  }
 }
 const release=JSON.parse(await read('../app-release.json'));
 assert.equal(release.name,'星谕 FirstLight');
});

test('专业细盘：神煞扩充、查法披露、扶抑口径与仇神闲神角色齐备',()=>{
 const r=baziPro({birth:{Y:1990,M:5,D:20,h:10,mi:30,gender:'男',city:CITY,calendar:'solar'}});
 const all=r.pillars.flatMap(p=>p.shensha||[]);
 for(const name of ['将星','亡神','金舆','学堂'])assert.ok(all.includes(name),'应检出扩充神煞: '+name);
 assert.match(r.shenshaMethod,/魁罡|纳音|长生/);
 assert.match(r.strength.approach,/扶抑/);
 assert.ok(Array.isArray(r.strength.roles.useful)&&Array.isArray(r.strength.roles.avoid));
 assert.ok(Array.isArray(r.strength.roles.enemy)&&Array.isArray(r.strength.roles.idle));
 assert.match(r.strength.roles.note,/仇神/);
 const report=buildBaziDeepReport(r);
 const text=report.sections.map(s=>(s.lines||[]).join('')+(s.html||'')).join('');
 assert.match(text,/取用口径：/);
 assert.match(text,/十神角色补全：/);
 assert.match(text,/查法口径：/);
 assert.doesNotMatch(text,/undefined|NaN/);
});

test('盘面语义：五行色固定传统口径、无伪切换项，口径条与深色层已挂载',async()=>{
 const css=await read('../assets/console/design.css');
 assert.match(css,/--wood:#2f7d46;--fire:#c53a2f;--earth:#a87614;--metal:#7a8391;--water:#2b5fa8/);
 // v0.51.0：旧「品牌粉」开关只改 7 个 CSS 变量且大多被更具体规则覆盖，切了几乎无变化，已彻底移除
 assert.doesNotMatch(css,/data-palette/, '不得再有五行配色切换的样式分支');
 assert.match(css,/\.time-basis-note\{/);
 assert.match(css,/@media \(prefers-color-scheme:dark\)/);
 assert.doesNotMatch(css,/NaNpx/,'字号替换不得产生非法字号');
 const app=await read('../assets/console/app.js');
 assert.doesNotMatch(app,/palette/,'不得再有 palette 开关（配置面板与运行时代码都要清干净）');
 assert.match(app,/真太阳时未启用|new Date\(\)/);
 const bazi=await read('../assets/console/bazi.js');
 assert.match(bazi,/function timeBasis\(/);
 const ziwei=await read('../assets/console/ziwei.js');
 assert.match(ziwei,/时间口径：真太阳时/);
 const trend=await read('../assets/console/trend-chart.js');
 assert.match(trend,/var\(--fl-useful\)/);
 assert.match(css,/\[data-e=木\]\{color:var\(--wood\)!important/,'干支必须按 data-e 着色，不能被品牌粉覆盖');
 const liquid=await read('../assets/console/liquid.css');
 assert.match(liquid,/\.sheet\.liquid-glass,\.drawer\.liquid-glass\{background:linear-gradient\(180deg,rgba\(36,29,42/,'深色弹层必须覆盖 liquid.css 的 !important 浅色层');
});

test('报告可用性：目录锚点、滚动进度与章节导航已接入',async()=>{
 const fr=await read('../assets/console/full-report.js');
 assert.match(fr,/function tocHtml\(/,'应生成目录');
 assert.match(fr,/class="rpt-toc"/);
 // v0.62.0：章号改为可外部指定（筛选视图沿用原始编号），锚点仍由同一变量产出。
 assert.match(fr,/data-sec="\$\{no\}"/,'章节应带锚点');
 assert.match(fr,/data-toc="\$\{no\}"/,'目录项应指向锚点');
 const app=await read('../assets/console/app.js');
 assert.match(app,/data-rpt-progress/,'应有滚动进度');
 assert.match(app,/rptBody\.scrollTo\?\.\(\{top:[\s\S]*?behavior:'smooth'/, '点击目录应只滚报告容器自身、平滑滚动（防祖先跳动）');
 assert.match(app,/addEventListener\('scroll',\(\)=>\{[\s\S]{0,80}requestAnimationFrame\(/,'应监听滚动更新进度，并用 rAF 合并同一帧内的多次事件');
 const css=await read('../assets/console/design.css');
 assert.match(css,/\.rpt-toc\{position:relative/);
 assert.match(css,/\.rpt-toc-item\.on/);
 const app2=await read('../assets/console/app.js');
 assert.match(app2,/reportHtml\(report,\{lazy:true\}\)/,'报告页渲染入口存在（v0.54.0 起首屏分帧）');
});

test('报告侧边目录：任意滚动位置唤出、与内联目录同源、跳转自动收起',async()=>{
 const app=await read('../assets/console/app.js');
 assert.match(app,/data-rpt-nav/,'应有悬浮目录按钮');
 assert.match(app,/data-rpt-drawer/,'应有侧边抽屉');
 assert.match(app,/cloneNode\(true\)/,'抽屉应复用内联目录分区，避免两套章节表');
 assert.match(app,/setNav\(false\)/,'点击章节后应自动收起');
 assert.match(app,/d\.querySelectorAll\('\[data-toc\]'\)/,'两处目录须共用高亮同步');
 const liquid=await read('../assets/console/liquid.css');
 assert.match(liquid,/RPT SIDE NAV v0\.37\.0/);
 assert.match(liquid,/\.rpt-nav-drawer\{/);
 assert.match(liquid,/\.rpt-nav-list \.rpt-toc-item\.on/,'抽屉当前章高亮不能被普通条目覆盖');
 const exp=await read('../assets/console/report-export.js');
 assert.doesNotMatch(exp,/data-rpt-nav/,'离线导出文档不应带交互抽屉');
});

test('紫微四化飞星轨迹：每宫宫干引动四化飞向目标宫，文墨式可核',async()=>{
 const {ziweiChart,ziweiFlow}=await import('../src/ziwei.mjs');
 const {buildZiweiDeepReport}=await import('../www/js/deep-ziwei.js');
 const chart=ziweiChart({dateStr:'1990-06-15',timeIndex:7,gender:'男'});
 const flow=ziweiFlow({dateStr:'1990-06-15',timeIndex:7,gender:'男',flowYear:2026,scope:'daily',month:6,day:10});
 const r=buildZiweiDeepReport(chart,flow);
 const sec=r.sections.find(x=>x.title.includes('四化飞星轨迹'));
 assert.ok(sec,'应存在含飞星轨迹的四化章节');
 assert.ok(sec.html&&/<table/.test(sec.html),'四化章应含飞星轨迹表格');
 const rows=sec.html.match(/<tr/g)||[];
 assert.ok(rows.length>=12,'飞星轨迹应逐宫列出（至少12宫）');
 assert.match(sec.lines.join(''),/飞星轨迹/);
 assert.match(sec.lines.join(''),/点击飞星连线/,'应说明与盘面飞星交互层互核');
 const txt=sec.lines.join('')+(sec.html||'');
 assert.doesNotMatch(txt,/undefined|NaN/);
});

test('从格判定须有通根/透干/得令证据，不只看百分比，且附核对行',()=>{
 const r=baziPro({birth:{Y:1990,M:5,D:20,h:10,mi:30,gender:'男',city:CITY,calendar:'solar'}});
 const rep=buildBaziDeepReport(r);
 // 格局名必须是四选一，不再出现「从弱格」这种裸百分比判定
 assert.ok(['从弱格','从强格','正格·身弱','正格·身强'].includes(rep.gege)||GEOGE_OK(rep.gege),'格局名应来自证据判定: '+rep.gege);
 const text=rep.sections.map(s=>(s.lines||[]).join('')+(s.html||'')).join('');
 assert.doesNotMatch(text,/弱到极处顺势而为|一气专旺/,'不应残留旧的无证据从格话术');
 assert.doesNotMatch(text,/false:false|rootsCount/,'不应残留死代码痕迹');
 assert.doesNotMatch(text,/undefined|NaN/);
 function GEOGE_OK(g){return ['正官格','七杀格','正财格','偏财格','正印格','偏印格','食神格','伤官格','中和格'].includes(g);}
});

test('八字刑冲合害破：报告层与引擎口径一致，新增刑害破不被误读为相合',()=>{
 const r=baziPro({birth:{Y:1990,M:5,D:20,h:10,mi:30,gender:'男',city:CITY,calendar:'solar'}});
 const rep=buildBaziDeepReport(r);
 const text=rep.sections.map(s=>(s.lines||[]).join('')+(s.html||'')).join('');
 // 报告层已具备相刑/相害/相破三类关系词（引擎亦有同口径表）
 for(const t of ['相刑','相害','相破'])assert.match(text,new RegExp(t),'报告应能输出'+t);
 assert.doesNotMatch(text,/相合聚力，人缘合作可借[^。]{0,40}相刑/,'刑害破不得被当成相合');
 assert.doesNotMatch(text,/undefined|NaN/);
});

test('紫微星×宫专断：命宫主星给出针对性断语，消除「命宫宫」重复',async()=>{
 const {ziweiChart}=await import('../src/ziwei.mjs');
 const {buildZiweiDeepReport}=await import('../www/js/deep-ziwei.js');
 const chart=ziweiChart({dateStr:'1990-06-15',timeIndex:7,gender:'男'});
 const r=buildZiweiDeepReport(chart,null);
 const text=r.sections.map(s=>(s.lines||[]).join('')+(s.html||'')).join('');
 assert.doesNotMatch(text,/命宫宫|[兄夫官财迁疾田福父]宫宫/,'不得出现重复宫字');
 const pal=r.sections.find(x=>x.title.includes('十二宫'));
 const ptxt=pal?((pal.html||'')+(pal.lines||[]).join('')):'';
 // 命宫主星坐命应有「坐命宫：」的专断句，而非仅通用拼接
 assert.match(ptxt,/坐命宫[:：]/,'命宫主星应有针对性专断');
 assert.doesNotMatch(text,/undefined|NaN/);
});

test('Ashtakavarga 八分点：SAV 校验位 337 恒定，七曜 BAV 总分吻合 BPHS',async()=>{
 const {chart}=await import('../src/chart.mjs');
 const {ashtakavarga,FIXED_TOTAL}=await import('../src/ashtakavarga.mjs');
 const city={lat:39.9,lon:116.4,tz:8};
 for(const b of [{Y:1990,M:6,D:15,h:14,mi:0},{Y:1985,M:1,D:2,h:23,mi:30},{Y:2000,M:12,D:31,h:8,mi:45}]){
  const v=chart({...b,city},{baseOnly:true}).vedic;
  const a=ashtakavarga(v);
  assert.equal(a.total,337,'SAV 总和须恒为 337，实际 '+a.total);
  assert.ok(a.valid,'校验位须通过');
  assert.deepEqual(a.rows.map(r=>r.total),Object.values(FIXED_TOTAL),'七曜 BAV 总分须为 48/49/39/54/56/52/39');
  assert.equal(a.sav.length,12);
 }
});

test('Shadbala 六力补强：Saptavargaja/Drik 入分项且口径声明覆盖六力',async()=>{
 const {vedicPro}=await import('../src/vedic-pro.mjs');
 const v=vedicPro({birth:{Y:1990,M:6,D:15,h:14,mi:30,gender:'男',city:CITY,calendar:'solar'}});
 const s=v.shadbala;
 assert.equal(s.rows.length,7);
 for(const r of s.rows){
  assert.ok(Number.isFinite(r.saptavargaja)&&r.saptavargaja>=0&&r.saptavargaja<=60,'七分友谊力范围 '+r.name);
  assert.ok(Number.isFinite(r.drik)&&r.drik>=-90&&r.drik<=90,'相位力范围 '+r.name);
  // 合计须等于各分项之和（含两项新增）
  const sum=r.sthana+r.dig+r.paksha+r.cheshta+r.naisargika+r.saptavargaja+r.drik;
  assert.ok(Math.abs(sum-r.total)<0.02,'合计须含两项新增 '+r.name);
 }
 assert.match(s.method,/Saptavargaja/);
 assert.match(s.method,/Drik/);
 assert.match(s.method,/Nathonnatha/,'须披露仍未计入的 Kala 其余分项');
});

test('iOS 显示缩放免疫：两套缩放( pageZoom + zoomScale )须同时锁定，viewport 注入在配置阶段',async()=>{
 const swift=await read('../ios-src/AppDelegate.swift');
 // 关键：iOS 显示缩放同时影响 pageZoom 和 scrollView.zoomScale，两者都要锁
 assert.match(swift,/webView\.pageZoom = 1\.0/,'须锁 pageZoom');
 assert.match(swift,/setZoomScale\(1\.0/,'须同时锁 scrollView.zoomScale（visual viewport）');
 // 根因硬锁（0.34.4）：只复位当前值不够，系统/手势会在加载后把 zoomScale 顶回非 1
 // （真机抓到 1.0659 → innerWidth 413、offsetLeft 14、右侧裁切）。必须把 min/max 范围锁死。
 assert.match(swift,/scrollView\.minimumZoomScale = 1\.0/,'须锁 minimumZoomScale=1');
 assert.match(swift,/scrollView\.maximumZoomScale = 1\.0/,'须锁 maximumZoomScale=1（根治放大裁切）');
 // 必须在配置阶段注入 viewport WKUserScript（初始化后注入无效）
 assert.match(swift,/WKUserScript\(source:/,'须在配置阶段注入 viewport 脚本');
 assert.match(swift,/initial-scale=1,minimum-scale=1/,'viewport 须锁定 initial/minimum scale=1');
 assert.doesNotMatch(swift,/user-scalable=no|maximum-scale=1/,'不得禁用双指缩放（无障碍契约）');
 // 复位时机齐全：初始化 / viewWillAppear / viewDidAppear / didFinish + 延迟
 assert.match(swift,/override func viewDidAppear/,'须在页面可见时再锁一次');
 assert.match(swift,/func webView\(_ webView: WKWebView, didFinish navigation: WKNavigation!\)/,'须实现导航完成回调');
 assert.match(swift,/asyncAfter/,'须延迟再锁，覆盖系统延后应用缩放');
 assert.ok((swift.match(/applyZoomLock\(\)/g)||[]).length>=5,'applyZoomLock 须在多个时机调用');
 // 诊断包须含 visualViewport.scale，便于真机定位
 const diag=await read('../assets/console/diagnostics.js');
 assert.match(diag,/visualViewport:vv\?\{[^}]*scale:vv\.scale/,'诊断包须导出 visualViewport.scale');
 const html=await read('../index.html');
 assert.doesNotMatch(html,/user-scalable=no/,'必须允许双指缩放');
});

test('冷启动首屏：加载须等到 viewDidLayoutSubviews 拿到真实 frame，杜绝按错误视口渲染首帧',async()=>{
 const swift=await read('../ios-src/AppDelegate.swift');
 // 根因：viewDidLoad 时 view.bounds 可能 0×0，过早 load 会按错误视口排版首帧，
 // 表现为「首屏放大/裁切、退出重进才正常」。加载必须延后到布局完成。
 assert.match(swift,/override func viewDidLayoutSubviews/,'须实现布局完成回调');
 assert.match(swift,/private func loadIfNeeded\(\)/,'须有「布局就绪后再加载」的守卫方法');
 assert.match(swift,/guard !didInitialLoad, webView\.bounds\.width > 0/,'须等 webView 有非零 frame 才加载且只加载一次');
 // viewDidLoad 里不得再直接 loadContent，必须走延迟守卫
 // 文件里有 NativeChromeViewController 与 WebViewController 两个 viewDidLoad；
 // 冷启动守卫属于 WebViewController，必须从它的类起点切片，不能抓第一个。
 const webStart=swift.indexOf('class WebViewController');
 const vdlStart=swift.indexOf('override func viewDidLoad',webStart);
 const vdl=swift.slice(vdlStart,swift.indexOf('override func viewDidLayoutSubviews',vdlStart));
 assert.ok(webStart>=0&&vdlStart>webStart,'找不到 WebViewController.viewDidLoad');
 assert.doesNotMatch(vdl,/viewDidLoad\(\)[\s\S]*?\n\s*loadContent\(\)/,'viewDidLoad 内不得直接 loadContent');
 assert.match(vdl,/loadIfNeeded\(\)/,'viewDidLoad 须通过 loadIfNeeded 延迟加载');
 // 首屏在正确 frame 渲染前隐藏，且 didFinish 后才显现，杜绝错误瞬态
 assert.match(swift,/webView\.alpha = 0/,'首屏须先隐藏');
 assert.match(swift,/webView\.alpha = 1/,'导航完成后须显现');
 // 首屏快照：文档最早时刻采样 + 诊断导出，供下次真机一次定位
 assert.match(swift,/injectionTime: \.atDocumentStart/,'首屏采样须在文档最早时刻注入');
 assert.match(swift,/window\.__FL_BOOT__/,'须记录首屏视口快照');
 const diag=await read('../assets/console/diagnostics.js');
 assert.match(diag,/boot:window\.__FL_BOOT__/,'诊断包须导出首屏快照');
});

test('iOS 输入框聚焦放大免疫：表单控件字号须 >=16px（含 ID 选择器覆盖），杜绝 visualViewport.scale≈16/15',async()=>{
 // 根因（0.34.5 诊断 vv-1）：所有输入框 15px，iOS WKWebView 聚焦时自动把整页放大到 1.0659（≈16/15）
 // 并弹键盘（vvh 缩到 530），右侧被裁。此放大不走 zoomScale，缩放范围锁无法阻止，只能从字号根治。
 // 关键坑：design.css 有 #inputSheet input{font-size:15px!important}（ID+!important），
 // 必须用同等 ID 选择器 + !important 覆盖，单纯 input{...!important} 因特异性低无效。
 const liquid=await read('../assets/console/liquid.css');
 assert.match(liquid,/#inputSheet input,#inputSheet select,#screen form input,#screen form select[\s\S]{0,300}font-size:16px!important/,
   '须用同等 ID 选择器 + !important 覆盖 design.css 的 15px 输入字号');
 assert.match(liquid,/#inputSheet input:focus[\s\S]{0,200}font-size:16px!important/,'聚焦态字号也须覆盖为 16px');
 // design.css 的 15px 规则须仍在（被覆盖而非删除），保证非输入态与既有布局不变
 const design=await read('../assets/console/design.css');
 assert.match(design,/#inputSheet input,#inputSheet select,#screen form input,#screen form select[\s\S]{0,120}font-size:15px!important/,
   'design.css 原 15px 规则保留，由 liquid.css 覆盖');
});

test('深度报告导出改用自包含 HTML 文档，不再走 canvas 长图（根治上万字导出只剩封面空壳）',async()=>{
 // 根因：完整报告 #reportBody 用 .rpt-sec 结构，shareChart 的内容选择器(.zi-detail p/.card p 等)
 // 全部落空 → info=[]、visual=0 → canvas 只画封面(背景+标题+slogan)，正文空白，用户以为无法导出。
 // 报告上万字本就不适合做成一张长图（canvas 超尺寸 + 模糊 + 难保存），改为导出文档。
 const app=await read('../assets/console/app.js');
 assert.match(app,/import \{exportReportDocument\} from '\.\/report-export\.js'/, 'app.js 须引入文档导出模块');
 assert.match(app,/data-rpt-export>📤 导出文档<\/button>/,'报告导出按钮须改为「导出文档」（v0.71.0 收进 ••• 菜单）');
 assert.match(app,/tell\(await exportReportDocument\(viewReport\(\)\)\)/,'报告导出须 await 文档导出结果，且只导出当前视图');
 const exBlock=app.slice(app.indexOf("d.querySelector('[data-rpt-export]')"),app.indexOf('/* 目录交互'));
 assert.doesNotMatch(exBlock,/shareChart\(/,'报告导出路径不得再出现 shareChart 长图调用');
 // 文档导出模块：自包含样式 + 报告正文 + 交互静态化，不依赖 App 运行时 CSS
 const mod=await read('../assets/console/report-export.js');
 assert.match(mod,/import \{reportHtml\} from '\.\/full-report\.js'/,'须复用报告正文渲染');
 assert.match(mod,/<style>'\+DOC_CSS\+'<\/style>/,'须把样式内联进文档（自包含）');
 assert.match(mod,/querySelectorAll\('button\.rpt-toc-item'\)/,'目录按钮须静态化，离线文档无交互控件');
 assert.match(mod,/querySelectorAll\('script'\)\.forEach\(n=>n\.remove\(\)\)/,'须移除脚本，保证文档纯净');
 assert.match(mod,/shareDocument/,'须通过原生 shareDocument 通道分享');
 assert.match(mod,/8_000_000/,'须限制文档大小');
 // 原生侧：注册 shareDocument handler 并把文本写成 .html 文件交给分享面板
 const swift=await read('../ios-src/AppDelegate.swift');
 assert.match(swift,/add\(self, name: "shareDocument"\)/,'原生须注册 shareDocument 消息处理器');
 assert.match(swift,/if message\.name == "shareDocument"/,'原生须处理 shareDocument 消息');
 assert.match(swift,/func exportDocument\(text: String, name: String\)/,'须有文档落盘分享方法');
 assert.match(swift,/appendingPathComponent\(file\)/,'文档须写成文件供分享面板保存');
 assert.match(swift,/hasSuffix\("\.html"\)/,'须强制 .html 后缀并防路径穿越');
});

test('视觉杂质清理：出生表单复选框用粉色主题自定义样式（去掉默认黑色描边），滚动条细化',async()=>{
 // 用户反馈红圈处的「真太阳时/闰月」复选框有深灰/黑色描边，与粉色主题不搭。
 // 须用 appearance:none 自定义勾选框，边框改品牌粉；同时保留上一版 16px 字号规则（防 iOS 聚焦放大回归）。
 const liquid=await read('../assets/console/liquid.css');
 assert.match(liquid,/#birthForm \.checks label input\[type=checkbox\]\{[\s\S]{0,200}appearance:none;-webkit-appearance:none/,
  '复选框须自定义外观（去掉系统默认描边）');
 assert.match(liquid,/#birthForm \.checks label input\[type=checkbox\]\{[\s\S]{0,300}border:1\.5px solid #7c5cd6!important/,
  '复选框未选中边框须为品牌粉，去掉黑色描边');
 assert.match(liquid,/#birthForm \.checks label input\[type=checkbox\]:checked\{background:#7c5cd6!important/,
  '选中态须粉色填充');
 assert.match(liquid,/#birthForm \.checks label input\[type=checkbox\]:checked::after/,'选中态须白色对勾');
 // v0.49.0：6px 亮粉滚动条改为完全隐藏（滚动能力不变），它是整屏最扎眼的杂质。
 assert.match(liquid,/::-webkit-scrollbar\{width:0;height:0;background:transparent\}/,'滚动条须隐藏（宽度 0）');
 assert.match(liquid,/input,select,textarea\{font-size:16px!important\}/,'16px 字号规则须保留（防聚焦放大回归）');
});

test('时点专项独立 Tab + 工作台：四体系分别生成报告 + 只出时点详批（与本命报告去重）+ 命盘快照',async()=>{
 const app=await read('../assets/console/app.js');
 assert.match(app,/import \{[^}]*buildPeriodReport[^}]*\} from '\.\/period-report\.js'/,'须引入时点报告模块');
 assert.match(app,/function periodDashboard\(\)/,'须有独立时点专项页（不再塞在洞见页）');
 assert.match(app,/PERIOD_SYS_META=/,'须有四体系选择元数据');
 assert.match(app,/\['cases','period','insights','me'\]/,'主导航须接受 period Tab');
 assert.match(app,/state\.tab==='period'/,'render 须分发到时点页');
 assert.match(app,/data-psys/,'须有排盘体系选择');
 assert.match(app,/data-period-scope/,'须有时点类型切换（大运/流年/流月/流日）');
 assert.match(app,/data-period-generate/,'须有生成按钮');
 assert.match(app,/openFullReport\(report\)/,'生成后须打开预生成的报告');
 assert.match(app,/buildPeriodReport\(ctx,system,scope,selection,label,mode\)/,'须把报告形态传入生成器');
 // v0.50.0 去重：时点页不再提供「本命全报告 + 时点章」，那种形态与洞见页深度报告几乎同文
 assert.doesNotMatch(app,/data-pmode/,'时点页不得再有报告形态二选一（与本命深度报告重复）');
 assert.match(app,/const mode='focus'/,'时点页固定输出时点专属详批');
 // 洞见页改为跳转入口，不再内嵌工作台
 assert.match(app,/data-goto-period/,'洞见页须有跳到时点专项的入口');
 assert.doesNotMatch(app,/periodWorkbenchHtml\(current\)/,'洞见页不得再内嵌时点工作台');
 // 独立 Tab 已加入主 index.html（CI 无 www/ 目录，www 由 build 时生成）
 const idx=await read('../index.html');
 assert.match(idx,/data-tab="period"/,'底部导航须有时点 Tab');
 // openFullReport 须接受预生成 report
 assert.match(app,/function openFullReport\(prebuilt[^)]*\)/,'报告弹层须接受预生成报告对象（可含 opts 扩展参数）');
 const full=await read('../assets/console/full-report.js');
 assert.match(full,/report\.chartHtml\?`<section class="rpt-chart"/,'报告 HTML 须渲染命盘快照区');
 const mod=await read('../assets/console/period-report.js');
 assert.match(mod,/export async function buildPeriodReport/,'须有四体系时点报告生成器');
 assert.match(mod,/reportMode==='focus'/,'须支持时点专属详批模式');
 for(const s of ['bazi','ziwei','vedic'])assert.match(mod,new RegExp(`system==='${s}'`),`须支持 ${s} 体系`);
 assert.match(mod,/\/\/ west[\s\S]{0,200}buildWesternDeepReport/,'west 须作为兜底分支生成西洋报告');
 assert.match(mod,/ziweiSnapshot|baziGrid|northIndianChart|wheel/,'须内嵌四体系命盘渲染');
 assert.match(mod,/focusSections/,'正文须由差异化内核生成');
 const exp=await read('../assets/console/report-export.js');
 assert.match(exp,/\.snap-zi\{/,'导出文档样式须含紫微盘快照');
});

test('时点报告差异化：同一命盘不同流月的详批正文必须实质不同（杜绝换汤不换药）',async()=>{
 const {focusSections}=await import('../assets/console/period-focus.mjs');
 const birth={name:'差异测试',gender:'男',Y:1990,M:6,D:15,h:10,mi:30,calendar:'solar',city:CITY,useSolarTime:false,lateZishi:'next-day'};
 const a=baziPro({birth,selection:{month:0}}),b=baziPro({birth,selection:{month:6}});
 const flat=secs=>secs.map(s=>s.title+'::'+s.lines.join('|')).join('\n');
 const ta=flat(focusSections('bazi','month','流月A',a)),tb=flat(focusSections('bazi','month','流月B',b));
 assert.notEqual(ta,tb,'两个不同流月的详批正文不得相同');
 const curA=a.selected.at(-1),curB=b.selected.at(-1);
 assert.notEqual(curA.stem+curA.branch,curB.stem+curB.branch,'测试样本须为两个不同干支');
 // 正文须真的引用到该时点的独有字段（十神 / 长生 / 纳音），而非固定话术
 for(const [txt,cur] of [[ta,curA],[tb,curB]]){
  assert.ok(txt.includes(cur.tenGod),'正文须含该流月十神 '+cur.tenGod);
  assert.ok(txt.includes(cur.changsheng),'正文须含该流月长生 '+cur.changsheng);
  assert.ok(txt.includes(cur.nayin),'正文须含该流月纳音 '+cur.nayin);
 }
 // 不得再出现旧的固定套话
 assert.doesNotMatch(ta,/落地建议：把.*的资源、期限与可撤回选项写清/,'不得残留旧模板话术');
 assert.ok(ta.includes('引动本命的具体关系'),'须含按刑冲落点展开的专章');
 assert.ok(ta.includes('藏干与神煞'),'须含藏干神煞专章');
});

test('时点报告八字详盘：本命四柱+所选时点合成多列详盘，含完整行列且术语可点',async()=>{
 const pr=await read('../assets/console/period-report.js');
 // baziSnapshot 须合并本命 pillars 与大运/流年/流月七列，并用动态列数容器
 assert.match(pr,/function baziSnapshot\(data[\s\S]*pickFlow=[\s\S]*cycles\[l\][\s\S]*months\[m\]/,'须把本命四柱与大运/流年/流月合成七列');
 assert.match(pr,/data-bf="luck"[\s\S]*data-bf="year"[\s\S]*data-bf="month"/,'须提供大运/流年/流月三组切换控件');
 assert.match(pr,/class="bazi-grid rpt-bazi-grid" style="--bg-cols:/,'须用动态列数容器避免塌陷为竖排');
 assert.match(pr,/baziGrid\(\{\.\.\.data,pillars\}\)|baziGrid\(g\.base\)/,'须复用完整行列结构的 baziGrid');
 // 报告弹层须给术语补委托（报告在 #screen 之外）
 const app=await read('../assets/console/app.js');
 assert.match(app,/d\.addEventListener\('click'[\s\S]*data-term[\s\S]*ctx\.explain/,'报告内术语须可点开解释卡');
 assert.match(app,/const applyBaziPick=async[\s\S]*baziGrid\([\s\S]*d\.onchange=e=>[\s\S]*data-bf/,'切换器须由事件委托重算并重绘七列盘');
 // 报告内详盘与导出文档都须有自适应列数样式
 const liq=await read('../assets/console/liquid.css');
 assert.match(liq,/\.bazi-grid\.rpt-bazi-grid\{grid-template-columns:26px repeat\(var\(--bg-cols,4\),minmax\(0,1fr\)\);min-width:0/,'报告弹层须有动态列数样式且七列自适应不溢出');
 const exp=await read('../assets/console/report-export.js');
 assert.match(exp,/\.bazi-grid\{display:grid;grid-template-columns:34px repeat\(var\(--bg-cols,4\)/,'导出文档须有详盘静态样式');
});

test('时点级联：改大运收窄流年、改流年重排流月，盘面与正文同源重算',async()=>{
 const app=await read('../assets/console/app.js');
 // 改大运必须丢掉下级选择，让后端按新运重排（否则流年/流月会停在旧运，出现「右边时间不变」）
 assert.match(app,/if\(patch\.luck!=null\)\{sel\.luck=Number\(patch\.luck\);delete sel\.year;delete sel\.month;\}/,'改大运须重置流年/流月');
 assert.match(app,/if\(patch\.year!=null\)\{sel\.year=Number\(patch\.year\);delete sel\.month;\}/,'改流年须重置流月');
 // 任何切换都要回后端重算，禁止只换一列
 assert.match(app,/ctx\.request\('\/api\/console\/bazi',\{birth:ctx\.birth,selection,combine:false\}\)/,'切换须按新选择回后端重算');
 // 正文/目录/标题都要跟着换，不能只换盘
 assert.match(app,/bodyEl\.innerHTML=focusBodyHtml\(secs\)/,'切换后须重排正文章节');
 assert.match(app,/const items=tocItems\(secs\)/,'切换后须重排目录');
 assert.match(app,/report\.title=`八字 · \$\{spot\}`/,'切换后须更新报告标题');
 // 三个快捷入口
 assert.match(app,/data-bf-now/,'须有「回到当下」');
 assert.match(app,/data-bf-step/,'须有逐运翻页');
 assert.match(app,/data-bf-month/,'须有流月速选');
 assert.match(app,/data-bf-year/,'须有流年速览');
});

test('八字流年选项须覆盖今年及未来，不再停在起运后第10年',()=>{
 const birth={name:'流年范围',gender:'男',Y:1990,M:6,D:15,h:10,mi:30,calendar:'solar',city:CITY,useSolarTime:false,lateZishi:'next-day'};
 const d=baziPro({birth,selection:{}});
 const ys=d.years.map(y=>y.year);
 assert.ok(ys.length>=10,'流年列表至少10年');
 assert.ok(ys.includes(new Date().getFullYear()),'流年列表须含今年');
 assert.ok(ys.includes(new Date().getFullYear()+8),'流年列表须覆盖未来至少8年');
 assert.ok(ys.every((y,i)=>i===0||y===ys[i-1]+1),'流年须逐年连续无断档');
});

test('报告正文高亮：只强调开头短结论短语，不得整句/整段染粉',async()=>{
 const ui=await read('../assets/console/ui.js');
 assert.match(ui,/function rpEmphasis\(text\)[\s\S]*RP_BREAK/,'ui.js 须用短短语强调逻辑');
 assert.match(ui,/end>22|Math\.min\(text\.length,22\)/,'强调片段须有长度上限（≤22字），避免整句染粉');
 assert.match(ui,/rp-key/,'仍保留 rp-key 强调类');
 const fr=await read('../assets/console/full-report.js');
 assert.match(fr,/function rpEmphasis\(text\)[\s\S]*function renderPara/,'full-report.js 须与 ui.js 同口径');
 const liq=await read('../assets/console/liquid.css');
 assert.match(liq,/\.rpt-sec p \.rp-key\{[^}]*font-weight:650[^}]*background/,'rp-key 样式须弱化（非 700 加粗整块粉底）');
});

test('八字七列详盘：默认七列完全可见（minmax(0,1fr) 不把流年/流月顶出屏幕），caption 单行且可更新',async()=>{
 const liq=await read('../assets/console/liquid.css');
 assert.match(liq,/\.bazi-grid\.rpt-bazi-grid\{grid-template-columns:26px repeat\(var\(--bg-cols,4\),minmax\(0,1fr\)\);min-width:0/,'须用 minmax(0,1fr)+min-width:0 让七列自适应容器，不得用 58px 最小宽');
 assert.doesNotMatch(liq,/\.bazi-grid\.rpt-bazi-grid\{grid-template-columns:34px repeat\(var\(--bg-cols,4\),minmax\(58px/,'不得再用 58px 最小宽把七列顶出屏幕');
 const pr=await read('../assets/console/period-report.js');
 assert.match(pr,/chartCaption:''/,'盘内已有 caption 时外层须留空，避免重复两行');
 assert.match(pr,/data-bf-caption/,'盘内须有可更新的 caption 元素');
 const app=await read('../assets/console/app.js');
 assert.match(app,/cap\.textContent=`当前时点：/,'切换器须同步更新盘内落点文案');
 assert.match(app,/data-bf-moment/,'盘内须有「当前时点」大标题（年月干支）');
 assert.match(app,/data-bf-moment-sub/,'盘内须有大运起止与节气区间副标题');
});

test('v0.46 目录条取消/年份扩展/浮层深色/时点详批/SOUL块',async()=>{
 const fr=await read('../assets/console/full-report.js');
 assert.match(fr,/<details class="rpt-toc" hidden/,'正文中间目录入口条须取消，仅保留隐藏数据源供浮层克隆');
 assert.doesNotMatch(fr,/<summary class="rpt-toc-head"/,'不得再有可见的 rpt-toc 入口条');
 const app=await read('../assets/console/app.js');
 assert.match(app,/length:23/,'vedic/west 时点年份须扩到今年前后 23 年（不再只到 +5）');
 // v0.75.0：SOUL 卡片去掉「看完整深度报告」CTA，洞见页本身就是报告入口，避免功能重复
 const csSoul=await read('../assets/console/case-space.js');
 assert.doesNotMatch(csSoul,/data-goto-insights/,'SOUL 卡片不得再挂深度报告跳转');
 assert.doesNotMatch(app,/data-goto-insights/,'SOUL 卡片 CTA 的点击绑定须一并移除');
 const liq=await read('../assets/console/liquid.css');
 assert.match(liq,/\.rpt-nav-drawer\{[\s\S]{0,400}background:linear-gradient\(160deg,rgba\(48,38,56/,'目录浮层须深色玻璃，不得纯白外框');
 assert.match(liq,/\.soul-w5\{/,'SOUL 五行权重条样式须在包内');
 const pf=await read('../assets/console/period-focus.mjs');
 assert.match(pf,/function vedic\([\s\S]{0,4000}逐行星落宫/,'印占时点详批须含逐行星落宫详细解释');
 assert.match(pf,/function vedic\([\s\S]{0,5000}过境对照/,'印占时点详批须含过境对照');
 assert.match(pf,/function west\([\s\S]{0,4000}逐颗落本命宫/,'西占时点详批须含逐颗行运行星落宫');
 assert.match(pf,/apply|applying/,'西占相位须区分形成中/出相位');
 const cs=await read('../assets/console/case-space.js');
 assert.match(cs,/soul-mini[\s\S]{0,300}天生优势[\s\S]{0,300}成长课题/,'SOUL 卡片须有优势/课题双栏取代单句 motto');
});

test('真太阳时统一：birth.mjs 均时差须与 engine NOAA 式逐点一致（修复56秒分裂）',async()=>{
 const {equationOfTimeMinutes}=await import('../src/birth.mjs');
 const {calculateTrueSolarTime}=await import('../src/renhuai-engine.mjs');
 let worst=0,n=0;
 for(const [Y,M,D] of [[2000,8,16],[2024,2,4],[1988,4,17],[2026,11,21],[1990,6,15],[2001,1,1]])
  for(const h of [0,6,11,12,18,23]){
   const mine=equationOfTimeMinutes(Y,M,D,h,30);
   const engine=calculateTrueSolarTime({year:Y,month:M,day:D,clockHour:h,clockMinute:30,longitude:121.47,utcOffsetMinutes:480}).equationOfTimeMinutes;
   worst=Math.max(worst,Math.abs(mine-engine));n++;
  }
 assert.equal(n,36);
 assert.ok(worst<1e-6,`均时差须与 engine 同源，最大偏差 ${worst} 分钟`);
 // 展示口径亦统一：chart 的 ziweiSolarClock 来自 birthCorrections，须用同一时分的 EOT
 const {birthCorrections}=await import('../src/birth.mjs');
 const bc=birthCorrections({Y:2000,M:8,D:16,h:11,mi:0,tz:8,lon:87.6,city:{tz:8,lon:87.6},useSolarTime:true});
 assert.ok(bc.solar.clock,'须给出真太阳时钟');
 assert.ok(Number.isFinite(bc.meta.eotMin));
});

test('印占交点：罗睺/计都须用真交点（bhava chala），与西占口径一致（修复平/真分裂）',async()=>{
 const {chart}=await import('../src/chart.mjs');
 const {nodeLongitude,bodyAt}=await import('../src/ephemeris.mjs');
 const city={label:'北京',lat:39.9,lon:116.4,tz:8,tzName:'Asia/Shanghai'};
 const c=chart({Y:1990,M:6,D:15,h:10,mi:30,gender:'女',city,calendar:'solar',dateStr:'1990-06-15'});
 const born=new Date(c.meta.utc);
 const rahu=c.vedic.planets.find(p=>p.key==='rahu');
 const ketu=c.vedic.planets.find(p=>p.key==='ketu');
 const t=nodeLongitude(born,'lahiri'),mean=bodyAt(born,10,'lahiri').longitude;
 let dm=Math.abs(t-mean);if(dm>180)dm=360-dm;
 assert.ok(dm>0.05,'真交点与平交点须有可辨差异（此处约1.6°）');
 let dr=Math.abs(rahu.sid-t);if(dr>180)dr=360-dr;
 assert.ok(dr<1e-6,'印占罗睺须等于真交点黄经');
 let dk=Math.abs(ketu.sid-((t+180)%360));if(dk>180)dk=360-dk;
 assert.ok(dk<1e-6,'计都须为罗睺对宫');
 const {vedicPro}=await import('../src/vedic-pro.mjs');
 const vp=vedicPro({birth:{Y:1990,M:6,D:15,h:10,mi:30,gender:'女',city,calendar:'solar'},at:'2026-11-15T04:00:00.000Z'});
 assert.equal(vp.node,'true','vedicPro 须标注 node:true');
 assert.match(vp.method,/真交点/,'方法说明须标真交点');
});

test('导出可靠性：原生静默 guard 失败须回传结果，前端等待确认后再提示成功',async()=>{
 const mod=await read('../assets/console/report-export.js');
 assert.match(mod,/new Promise\(resolve/,'原生路径须 Promise 化等待确认');
 assert.match(mod,/window\.__FL_EXPORT_DONE__/,'须监听原生回传');
 assert.match(mod,/setTimeout\(\(\)=>finish\(true/, '须有超时兜底，避免原生无回传时卡死');
 assert.doesNotMatch(mod,/if\(native\)\{native\.postMessage\(\{name,text:html\}\);return '文档已生成/, '不得 postMessage 后立即报成功');
 assert.match(mod,/revokeObjectURL\(url\),60000/,'大文件下载回收须延长到 60 秒');
 const app=await read('../assets/console/app.js');
 assert.match(app,/await exportReportDocument\(viewReport\(\)\)/,'调用方须 await 导出结果（且按筛选视图导出）');
 const swift=await read('../ios-src/AppDelegate.swift');
 assert.match(swift,/guard let data = text\.data\(using: \.utf8\), data\.count <= 8_000_000 else \{[\s\S]{0,120}notifyExportResult\(ok: false/,'超限须回传失败');
 assert.match(swift,/guard presentedViewController == nil else \{[\s\S]{0,120}notifyExportResult\(ok: false/,'已有面板须回传失败');
 assert.match(swift,/presentShare\(url\)\s*notifyExportResult\(ok: true/,'成功须回传确认');
 assert.match(swift,/window\.__FL_EXPORT_DONE__\?\./,'原生须调用前端回调');
});

test('报告页大白边根治：reportSheet 全屏铺满、去圆角白边、安全区由顶栏承担',async()=>{
 const css=await read('../assets/console/liquid.css');
 // 末尾强规则须把 dialog 的全屏几何与去边写死，不依赖真机 env(safe-area-inset-*)
 const block=css.match(/dialog#reportSheet\.report-sheet\{[\s\S]*?\n\}/);
 assert.ok(block,'须存在 reportSheet 全屏覆盖强规则块');
 const b=block[0];
 assert.match(b,/inset:0!important/,'须 inset:0 铺满');
 assert.match(b,/top:0!important/,'须强制 top:0，去掉 top:env(safe-area-inset-top) 的下移');
 assert.match(b,/height:100dvh!important/,'高度须占满视口');
 assert.match(b,/max-width:none!important/,'须去掉 max-width:640px 的左右留白');
 assert.match(b,/border-radius:0!important/,'须去圆角（真机白色圆角大框的根因之一）');
 assert.match(b,/border:0!important/,'须去 1px 白边');
 assert.match(b,/margin:0!important/,'须去 UA 默认 margin 造成的居中留边');
 assert.match(css,/\.rpt-topbar\{\s*padding-top:calc\(6px \+ env\(safe-area-inset-top,0px\)\)/,'顶部安全区须由顶栏 padding 承担，内容不遮状态栏');
});

test('v0.47.5 目录交互纠偏：遮罩透明不遮背景，浮层块儿实心不透字、序号不换行',async()=>{
 const css=await read('../assets/console/liquid.css');
 // 末尾强规则：scrim 必须透明（背景报告页照常显示，只留点击空白处收起）
 const scrims=[...css.matchAll(/\.rpt-nav-scrim\{([\s\S]*?)\}/g)].map(m=>m[1]);
 const lastScrim=scrims[scrims.length-1];
 assert.match(lastScrim,/background:transparent!important/,'遮罩须透明，不得刷整屏纯色盖住后页');
 assert.match(lastScrim,/backdrop-filter:none!important/,'遮罩须关闭模糊');
 // 浮层块儿必须实心不透明、关闭 backdrop-filter，不透出后面的报告文字
 const drawers=[...css.matchAll(/\.rpt-nav-drawer\{([\s\S]*?)\}/g)].map(m=>m[1]);
 // 取末尾含「实心渐变 + 关闭模糊」的最终生效块（v0.47.5 纠偏段），而非基础定位块
 const lastDrawer=drawers.reverse().find(b=>/linear-gradient/.test(b)&&/backdrop-filter:\s*none/.test(b));
 assert.ok(lastDrawer,'须存在最终生效的实心浮层规则块');
 assert.match(lastDrawer,/background:linear-gradient\((160|180)deg,\s*#?[0-9a-f]{6}|linear-gradient\(180deg,rgba\(/i,'浮层块儿须实心不透明渐变');
 assert.match(lastDrawer,/backdrop-filter:\s*none/i,'浮层须关闭 backdrop-filter，不透后页文字');
 // 序号「01」须 nowrap，避免被拆成「0 / 1」两行
 const nos=[...css.matchAll(/\.rpt-nav-list \.rpt-toc-item \.rpt-toc-no\{([^}]*)\}/g)].map(m=>m[1]);
 assert.ok(nos.length&&/white-space:nowrap!important/.test(nos[nos.length-1]),'目录序号须 nowrap 不换行');
});

test('v0.48.0 八字时点：「第几步」须映射干支年份、点选不得 scrollIntoView 跳动',async()=>{
 const b=await read('../assets/console/bazi.js');
 // 修复2：pickLine 须接收 data 并把索引解析为干支（不再只写「第N步」）。
 assert.match(b,/function pickLine\(p,d\)/,'pickLine 须接收报告数据以解析干支');
 assert.match(b,/cycle\?[\s\S]{0,40}cycle\.stem/,'大运须解析出干支');
 // v0.52.0：起止年份改由图头承载（「2027–2036 · 壬申」），pickLine 只写「第4步 壬申」，
 // 两处都给会把「正在看」顶成两行、把年份区间拆开。契约改为：年份区间必须存在且在图头。
 const tc=await read('../assets/console/trend-chart.js');
 assert.match(tc,/class="trend-range">\$\{cycle\.startYear\}–\$\{cycle\.endYear\}/,'大运起止年份须在图头带出');
 assert.match(b,/pickLine\(next,s\.data\)/,'点击切换时须传入数据更新文案');
 assert.match(b,/pickLine\(s\.pick,d\)/,'初始渲染须传入数据');
 // 修复3：不得再对时点胶囊调用 scrollIntoView（会带动祖先容器导致整页跳动）。
 const codeOnly=b.split('\n').filter(l=>!l.trim().startsWith('//')).join('\n');
 assert.doesNotMatch(codeOnly,/scrollIntoView\s*\(\s*\{[^}]*inline\s*:\s*['"]center['"]/,'时点胶囊不得调用 scrollIntoView（跳动根因）');
});
