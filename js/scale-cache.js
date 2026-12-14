/**
 * InnerSparx 本地测评结果缓存模块（ES Module，零依赖，纯浏览器 localStorage）
 * 仅保存用户当前设备上的最近一次各量表作答记录，便于下次直接查看上次评估报告与导出离线文件。
 */

export const CACHE_STORAGE_KEY = "innersparx_scale_results_v1";

const KEY_MIGRATION_MAP = {
  "PROMIS-Dep-8a": "PROMIS-Dep-8b",
};

function canonicalKey(scaleKey) {
  const k = String(scaleKey || "").trim();
  return KEY_MIGRATION_MAP[k] || k;
}

function getStorage() {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage;
    }
  } catch (_) {
    // 隐私模式或禁用存储时静默降级
  }
  return null;
}

function readAllRaw() {
  const storage = getStorage();
  if (!storage) return {};
  try {
    const raw = storage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const normalized = {};
    for (const [k, rec] of Object.entries(parsed)) {
      if (!rec || typeof rec !== "object" || !Array.isArray(rec.answers)) continue;
      const ck = canonicalKey(rec.scaleKey || k);
      if (!ck) continue;
      // 新旧别名（如 PROMIS-Dep-8a 与 PROMIS-Dep-8b）同时存在时保留较新的一条
      const prev = normalized[ck];
      if (prev && Number(prev.savedAt || 0) > Number(rec.savedAt || 0)) continue;
      normalized[ck] = { ...rec, scaleKey: ck };
    }
    return normalized;
  } catch (_) {
    return {};
  }
}

function writeAllRaw(map) {
  const storage = getStorage();
  if (!storage) return false;
  try {
    const keys = Object.keys(map);
    if (keys.length === 0) {
      storage.removeItem(CACHE_STORAGE_KEY);
    } else {
      storage.setItem(CACHE_STORAGE_KEY, JSON.stringify(map));
    }
    return true;
  } catch (_) {
    return false;
  }
}

export function saveLocalResult({ scaleKey, scaleName, userId, submitTime, answers, totalScore, severity }) {
  const ck = canonicalKey(scaleKey);
  if (!ck || !Array.isArray(answers) || answers.length === 0) return false;
  // 仅缓存完整作答：任一题为空或非数值时拒绝写入，避免 null 被 Number() 静默转成 0 分
  if (answers.some((v) => v === null || v === undefined || v === "" || !Number.isFinite(Number(v)))) return false;
  const all = readAllRaw();
  all[ck] = {
    scaleKey: ck,
    scaleName: String(scaleName || ck),
    userId: String(userId || "匿名").trim() || "匿名",
    submitTime: String(submitTime || ""),
    answers: answers.map((v) => Number(v)),
    totalScore: Number(totalScore),
    severity: String(severity || ""),
    savedAt: Date.now(),
  };
  return writeAllRaw(all);
}

export function getLocalResult(scaleKey) {
  const ck = canonicalKey(scaleKey);
  if (!ck) return null;
  const all = readAllRaw();
  return all[ck] || null;
}

export function getAllLocalResults() {
  return readAllRaw();
}

export function listLocalResultsSorted() {
  const all = readAllRaw();
  return Object.values(all).sort((a, b) => {
    const ta = Number(a.savedAt || 0);
    const tb = Number(b.savedAt || 0);
    if (tb !== ta) return tb - ta;
    return String(b.submitTime || "").localeCompare(String(a.submitTime || ""));
  });
}

export function removeLocalResult(scaleKey) {
  const ck = canonicalKey(scaleKey);
  if (!ck) return false;
  const all = readAllRaw();
  if (!(ck in all)) return false;
  delete all[ck];
  return writeAllRaw(all);
}

export function clearAllLocalResults() {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.removeItem(CACHE_STORAGE_KEY);
    return true;
  } catch (_) {
    return false;
  }
}
