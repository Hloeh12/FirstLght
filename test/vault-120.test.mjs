import test from 'node:test';
import assert from 'node:assert/strict';
import {mergeBackup} from '../assets/console/case-space.js';
import {snapshotPayload,snapshotSignature,vaultSupported,vaultPut,vaultAuto,vaultList,vaultGet} from '../assets/console/vault.js';

/* v1.2.0 备份与自动快照
   两条主线：
   1. 快照仓在无 IndexedDB 环境（node / 老 WebView）必须静默降级，绝不能抛错打断主流程。
   2. 跨设备合并按 updatedAt 判新旧——较新才覆盖，无法判新旧时保守跳过。 */

const caseOf = (id, updatedAt, extra = {}) => ({
  id,
  name: '测试' + id.slice(-2),
  updatedAt,
  fields: {dateStr: '1998-11-21', city: {lat: 30.36, lon: 109.49, tz: 8}},
  ...extra,
});

const emptyState = () => ({cases: [], profile: null, groups: [], recent: []});
const emptySpace = () => ({links: [], notes: {}, reminders: {}});
const backupOf = cases => ({format: 'firstlight-cases', version: 5, cases, groups: [], space: {}});

test('快照只带可恢复的最小集，不含排盘结果', () => {
  const state = {cases: [caseOf('c-1', '2026-11-01T00:00:00Z')], profile: {id: 'c-1'}, groups: ['亲人'], recent: ['c-1'], reading: {huge: 'x'.repeat(1000)}};
  const snap = snapshotPayload(state, emptySpace(), []);
  assert.deepEqual(Object.keys(snap).sort(), ['at', 'cases', 'groups', 'planBook', 'profile', 'recent', 'space']);
  assert.equal(snap.reading, undefined);
  assert.equal(snap.cases.length, 1);
});

test('内容签名只看案例 id 与 updatedAt，界面状态变化不产生新快照', () => {
  const a = snapshotPayload({cases: [caseOf('c-1', '2026-11-01T00:00:00Z'), caseOf('c-2', '2026-11-02T00:00:00Z')], groups: [], recent: []}, emptySpace(), []);
  const b = snapshotPayload({cases: [caseOf('c-2', '2026-11-02T00:00:00Z'), caseOf('c-1', '2026-11-01T00:00:00Z')], groups: ['我的'], recent: ['c-2']}, emptySpace(), []);
  const c = snapshotPayload({cases: [caseOf('c-1', '2026-11-01T00:00:00Z'), caseOf('c-2', '2026-11-05T00:00:00Z')], groups: [], recent: []}, emptySpace(), []);
  assert.equal(snapshotSignature(a), snapshotSignature(b), '顺序与界面状态不应改变签名');
  assert.notEqual(snapshotSignature(a), snapshotSignature(c), '案例修改时间变了必须换签名');
});

test('无 IndexedDB 环境静默降级，不抛错且返回空', async () => {
  assert.equal(vaultSupported(), false);
  assert.equal(await vaultPut(snapshotPayload({cases: [], groups: [], recent: []}, emptySpace(), [])), null);
  assert.deepEqual(await vaultList(), []);
  assert.equal(await vaultGet('snap-x'), null);
  const r = await vaultAuto(snapshotPayload({cases: [caseOf('c-1', '2026-11-01T00:00:00Z')], groups: [], recent: []}, emptySpace(), []), {sig: '', at: ''});
  assert.equal(r.saved, false);
  assert.equal(r.reason, 'unsupported');
});

test('备份侧案例较新时覆盖本机，并计入 updated', () => {
  const state = {...emptyState(), cases: [caseOf('c-1', '2026-11-01T00:00:00Z', {name: '旧名'})]};
  const r = mergeBackup(backupOf([caseOf('c-1', '2026-11-10T00:00:00Z', {name: '新名'})]), state, emptySpace());
  assert.equal(r.updated, 1);
  assert.equal(r.skipped, 0);
  assert.equal(r.cases.length, 1, '同 id 不应产生两条');
  assert.equal(r.cases[0].name, '新名');
});

test('备份侧案例较旧时跳过，本机数据不被回退', () => {
  const state = {...emptyState(), cases: [caseOf('c-1', '2026-11-10T00:00:00Z', {name: '较新'})]};
  const r = mergeBackup(backupOf([caseOf('c-1', '2026-11-01T00:00:00Z', {name: '较旧'})]), state, emptySpace());
  assert.equal(r.updated, 0);
  assert.equal(r.skipped, 1);
  assert.equal(r.cases[0].name, '较新');
});

test('任一侧缺 updatedAt 时保守跳过，不覆盖', () => {
  const noStamp = caseOf('c-1', undefined, {name: '无时间戳'});
  const state = {...emptyState(), cases: [caseOf('c-1', undefined, {name: '本机'})]};
  const r = mergeBackup(backupOf([noStamp]), state, emptySpace());
  assert.equal(r.updated, 0);
  assert.equal(r.skipped, 1);
  assert.equal(r.cases[0].name, '本机');
});

test('新案例照常合入并计入新增（用 cases 长度差表示）', () => {
  const state = {...emptyState(), cases: [caseOf('c-1', '2026-11-01T00:00:00Z')]};
  const r = mergeBackup(backupOf([caseOf('c-1', '2026-11-01T00:00:00Z'), caseOf('c-2', '2026-11-02T00:00:00Z')]), state, emptySpace());
  assert.equal(r.cases.length, 2);
  assert.equal(r.updated, 0, '同时间戳不算更新');
  assert.equal(r.skipped, 1);
});

test('从快照恢复不会抹掉比快照更新的案例（恢复复用同一合并口径）', () => {
  // 快照里 c-2 是三天前的版本，本机 c-2 已被改过；恢复后应保留本机的较新版本。
  const snap = backupOf([caseOf('c-1', '2026-11-01T00:00:00Z'), caseOf('c-2', '2026-11-02T00:00:00Z', {name: '三天前'})]);
  const state = {...emptyState(), cases: [caseOf('c-1', '2026-11-01T00:00:00Z'), caseOf('c-2', '2026-11-20T00:00:00Z', {name: '本机最新'}), caseOf('c-3', '2026-11-21T00:00:00Z')]};
  const r = mergeBackup(snap, state, emptySpace());
  assert.equal(r.cases.length, 3, '快照里没有的 c-3 必须留着');
  assert.equal(r.cases.find(c => c.id === 'c-2').name, '本机最新');
  assert.equal(r.skipped, 2);
});
