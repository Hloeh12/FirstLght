/**
 * v1.2.0 自动快照仓（IndexedDB）
 *
 * 为什么不是 localStorage：一份完整案例库含 4 体系摘要，几十个案例就是几百 KB；
 * localStorage 全局配额只有 5 MB（README/诊断面板里也有这条），滚动保留多份必然写爆，
 * 写爆时 setItem 抛 QuotaExceededError，且失败是静默的——用户以为有备份，其实没有。
 * IndexedDB 配额按磁盘可用空间给（iOS 上远大于 5 MB），且写入是异步的，不卡主线程。
 *
 * 设计约束：
 * 1. 只存「可恢复的最小集」：cases / profile / groups / recent / space / planBook。
 *    不存 reading（整份排盘结果可由生辰重算），否则体积翻十倍。
 * 2. 滚动保留 6 份，超出的按时间淘汰。6 份足够覆盖「发现误删 → 往回找」的常见跨度。
 * 3. 内容签名去重：只改了界面状态（切标签、展开章节）不会产生新快照。
 * 4. 任何失败都不抛给调用方——快照是兜底功能，不能因为它把主流程搞崩。
 */

const DB_NAME = 'firstlight-vault';
const DB_VERSION = 1;
const STORE = 'snapshots';
const KEEP = 6;
const MIN_INTERVAL = 90 * 1000; // 两次自动快照最短间隔，避免连续打字式编辑刷满仓

let dbPromise = null;

export function vaultSupported() {
  try {
    return typeof indexedDB !== 'undefined' && indexedDB !== null;
  } catch {
    return false;
  }
}

function openDb() {
  if (!vaultSupported()) return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise(resolve => {
    let req;
    try {
      req = indexedDB.open(DB_NAME, DB_VERSION);
    } catch {
      resolve(null);
      return;
    }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'id' });
        store.createIndex('at', 'at');
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
    req.onblocked = () => resolve(null);
  });
  return dbPromise;
}

function tx(db, mode) {
  return db.transaction(STORE, mode).objectStore(STORE);
}

function wrap(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** 从 state 提出可恢复的最小集。纯函数，测试可直接调用。 */
export function snapshotPayload(state, space, plan) {
  return {
    at: new Date().toISOString(),
    cases: Array.isArray(state.cases) ? state.cases : [],
    profile: state.profile ?? null,
    groups: Array.isArray(state.groups) ? state.groups : [],
    recent: Array.isArray(state.recent) ? state.recent : [],
    space: space ?? null,
    planBook: plan ?? null,
  };
}

/**
 * 内容签名：案例 id + updatedAt 的有序拼接。
 * 用它判断「数据本身变没变」，界面状态变化不产生新快照。
 */
export function snapshotSignature(payload) {
  const rows = (payload?.cases || [])
    .map(c => `${c?.id ?? ''}@${c?.updatedAt ?? ''}`)
    .sort()
    .join('|');
  return `${(payload?.cases || []).length}:${rows.length}:${rows}`;
}

function bytesOf(payload) {
  try {
    return JSON.stringify(payload).length;
  } catch {
    return 0;
  }
}

async function prune(db) {
  try {
    const all = await wrap(tx(db, 'readonly').index('at').getAll());
    if (all.length <= KEEP) return;
    const extra = all.slice(0, all.length - KEEP);
    const store = tx(db, 'readwrite');
    for (const row of extra) store.delete(row.id);
  } catch {
    /* 淘汰失败不影响主流程 */
  }
}

/** 写入一份快照，返回 id 或 null。 */
export async function vaultPut(payload) {
  const db = await openDb();
  if (!db) return null;
  try {
    const id = `snap-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const row = {
      id,
      at: payload.at || new Date().toISOString(),
      cases: payload.cases?.length ?? 0,
      bytes: bytesOf(payload),
      sig: snapshotSignature(payload),
      data: payload,
    };
    await wrap(tx(db, 'readwrite').put(row));
    await prune(db);
    return id;
  } catch {
    return null;
  }
}

/**
 * 自动快照入口：签名未变则跳过；距上次不足 MIN_INTERVAL 则跳过。
 * last 由调用方持有（内存变量），避免每次读库。
 */
export async function vaultAuto(payload, last) {
  const sig = snapshotSignature(payload);
  if (last.sig === sig) return { saved: false, reason: 'unchanged' };
  if (last.at && Date.now() - Date.parse(last.at) < MIN_INTERVAL) return { saved: false, reason: 'throttled' };
  const id = await vaultPut(payload);
  if (!id) return { saved: false, reason: 'unsupported' };
  last.sig = sig;
  last.at = new Date().toISOString();
  return { saved: true, id };
}

/** 列表（不含正文），新的在前。 */
export async function vaultList() {
  const db = await openDb();
  if (!db) return [];
  try {
    const all = await wrap(tx(db, 'readonly').index('at').getAll());
    return all
      .slice()
      .reverse()
      .map(r => ({ id: r.id, at: r.at, cases: r.cases, bytes: r.bytes }));
  } catch {
    return [];
  }
}

/** 取回完整快照。 */
export async function vaultGet(id) {
  const db = await openDb();
  if (!db) return null;
  try {
    const row = await wrap(tx(db, 'readonly').get(id));
    return row?.data ?? null;
  } catch {
    return null;
  }
}

export async function vaultClear() {
  const db = await openDb();
  if (!db) return false;
  try {
    tx(db, 'readwrite').clear();
    return true;
  } catch {
    return false;
  }
}
