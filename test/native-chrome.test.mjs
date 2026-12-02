import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {readFileSync} from 'node:fs';
import {buildConsole} from '../scripts/build-console.mjs';

test('native chrome state mirrors the active tab and accepts native navigation', async t => {
 const messages=[];
 const js=(await buildConsole(false)).outputFiles[0].text;
 const dom=new JSDOM(readFileSync('index.html','utf8'),{url:'https://offline.test',runScripts:'dangerously',pretendToBeVisual:true,beforeParse(window){
  window.webkit={messageHandlers:{nativeChromeState:{postMessage:state=>messages.push(state)}}};
 }});
 t.after(()=>dom.window.close());
 const script=dom.window.document.createElement('script');
 script.textContent=js;
 dom.window.document.body.append(script);
 assert(messages.some(state=>state.tab==='chart'));
 assert.equal(typeof messages.at(-1)?.dark,'boolean','native chrome must receive explicit dark state');
 assert.equal(typeof messages.at(-1)?.modal,'boolean','native chrome must receive explicit modal state');
 dom.window.dispatchEvent(new dom.window.CustomEvent('firstlight:nativeNavigate',{detail:{tab:'cases'}}));
 assert.equal(dom.window.document.querySelector('#bottomNav .nav-tab-item.active')?.dataset.tab,'cases');
 // 空案例库必须有新建与示例入口，不能只剩一句空提示和大片空白。
 assert(dom.window.document.querySelector('.case-empty'),'empty case library must render an onboarding card');
 assert.equal(dom.window.document.querySelectorAll('.case-empty [data-demo-load]').length,3,'empty case library must expose three demo cases');
 assert.equal(messages.at(-1)?.tab,'cases');
 dom.window.dispatchEvent(new dom.window.CustomEvent('firstlight:nativeNavigate',{detail:{system:'calendar'}}));
 assert.equal(dom.window.document.querySelector('#bottomNav .nav-tab-item.active')?.dataset.tab,'chart');
 assert.equal(messages.at(-1)?.tab,'chart');
 // 原生模块 Sheet 的「全部功能」入口必须能回到完整网页模块面板，
 // 否则出生资料、校正、多人对照、报告、分享与诊断在原生壳里没有入口。
 dom.window.dispatchEvent(new dom.window.CustomEvent('firstlight:nativeNavigate',{detail:{panel:'modules'}}));
 const moduleSheet=dom.window.document.querySelector('#moduleSheet');
 assert(moduleSheet?.hasAttribute('open'),'native panel action must open the full module sheet');
 assert.match(moduleSheet.textContent,/出生时间校正/);
 assert.equal(messages.at(-1)?.modal,true,'native tab bar must be told to hide while a web sheet is open');
 // 左缘返回手势：第一优先关掉最上层弹层（jsdom 未实现 dialog.close，
 // 这里只断言层数减少，真实关闭顺序由 Chromium/WebKit 冒烟覆盖）。
 assert.equal(typeof dom.window.__FL_NATIVE_BACK__,'function','native back entry must be exposed to the shell');
 const openBefore=dom.window.document.querySelectorAll('dialog[open]').length;
 assert(openBefore>0,'a sheet must be open before testing back');
 assert.equal(dom.window.__FL_NATIVE_BACK__(),true,'back must consume the gesture when a sheet is open');
 assert(dom.window.document.querySelectorAll('dialog[open]').length<openBefore,'back must close one sheet layer');
 for(const dialog of dom.window.document.querySelectorAll('dialog[open]'))dialog.removeAttribute('open');
 // 第二优先回上一个标签；返回动作本身不得再入栈，否则会来回弹跳。
 dom.window.dispatchEvent(new dom.window.CustomEvent('firstlight:nativeNavigate',{detail:{tab:'me'}}));
 const activeTab=()=>dom.window.document.querySelector('#bottomNav .nav-tab-item.active')?.dataset.tab;
 assert.equal(activeTab(),'me');
 for(let i=0;i<4&&activeTab()==='me';i++)assert.equal(dom.window.__FL_NATIVE_BACK__(),true);
 assert.equal(activeTab(),'chart','back must return to the previous tab');
 // 退到根页后必须停手，不能把左缘手势吃成「退出 App」。
 for(let i=0;i<8&&dom.window.__FL_NATIVE_BACK__();i++);
 assert.equal(dom.window.__FL_NATIVE_BACK__(),false,'back must stop at the chart root');
});

test('native chrome sheets stay clear of the native navigation bar', () => {
 const css=readFileSync('assets/console/liquid-violet.css','utf8');
 const sheet=css.match(/html\[data-native-chrome="true"\] dialog\.sheet:not\(#inputSheet\)\{([\s\S]*?)\}/);
 assert(sheet,'full-screen sheets must get a native-chrome inset rule');
 assert.match(sheet[1],/padding-top:calc\(var\(--native-top/,'sheet top padding must follow the measured native bar height');
 assert.doesNotMatch(sheet[1],/env\(safe-area-inset-top/,'WKWebView reports 0 for env(safe-area-inset-top)');
 assert.match(css,/html\[data-native-chrome="true"\] #caseDrawer\{[\s\S]*?padding-top:calc\(var\(--native-top/);
 const swift=readFileSync('ios-src/AppDelegate.swift','utf8');
 assert.match(swift,/UIScreenEdgePanGestureRecognizer/,'shell must own a left-edge back gesture');
 assert.match(swift,/func triggerNativeBack/,'shell must delegate back to the web layer');
});
