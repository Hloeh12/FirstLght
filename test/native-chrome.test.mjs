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
});
