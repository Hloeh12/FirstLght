import release from '../../app-release.json' with {type:'json'};
import {esc,btn} from './ui.js';
const revision=typeof __FIRSTLIGHT_COMMIT__==='string'?__FIRSTLIGHT_COMMIT__:'local';
export const appBuild={name:release.name,version:release.version,build:release.build,revision:revision.slice(0,7)};
const items=list=>'<ul class="release-notes">'+list.map(item=>'<li>'+esc(item)+'</li>').join('')+'</ul>';
// app-release.json 的发布记录用 at（ISO 时间），旧记录可能只有 date；
// 这两处曾直接读 latest 的 date 字段，结果面板上出现「undefined」。
const stampOf=entry=>String(entry?.at||entry?.date||'').slice(0,10).replaceAll('-','.');
export function versionCard(){
 const latest=release.releases[0];
 const stamp=stampOf(latest);
 return `<article class="card liquid-glass release-card" aria-label="版本与更新"><h2>版本与更新</h2>
 <p class="release-version" data-app-version>${esc(appBuild.name+' '+appBuild.version+'（'+appBuild.build+'）')}</p>
 <p class="thin build-id" data-app-build>构建标识 ${esc(appBuild.revision)}${stamp?' · '+esc(stamp):''}</p>
 <h3>本次更新${latest.title?' · '+esc(latest.title):''}</h3>${items(latest.items)}
 ${btn('查看历次更新与修复','data-release-history class="tool-full"')}</article>`;
}
export function releaseHistory(ctx){
 const d=ctx.sheet('toolSheet','历次更新与修复',release.releases.map((entry,i)=>`<details class="release-entry" ${i===0?'open':''}>
 <summary>${esc(entry.version+'（'+entry.build+'）')}${entry.title?' · '+esc(entry.title):''}</summary><p class="thin">${esc(stampOf(entry))}</p>${items(entry.items)}
 ${(entry.builds||[]).map(b=>`<section class="release-legacy"><h3>${esc(b.title)}</h3><p class="thin build-id">构建 ${esc(b.revision)}</p>${items(b.items)}</section>`).join('')}</details>`).join(''));
 return d;
}
