/**
 * InnerSparx Supabase 轻量只写客户端（ES Module，零第三方依赖）
 * 使用公开 Publishable Key + 严格 INSERT-only RLS 策略直写 6 张量表记录表。
 */

export const SUPABASE_URL = "https://vxnfgvgbldbavgtdkbwr.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_pAXXAcumSOXlakHjXlzHtw_XTy92maI";

const LEGACY_TABLE_MAP = {
  "PHQ-9": "phq9_records",
  "GAD-7": "gad7_records",
  "SCL-90": "scl90_records",
  SDS: "sds_records",
  SAS: "sas_records",
};

export function formatBeijingTimestamp(date = new Date()) {
  const bjMs = date.getTime() + 8 * 3600 * 1000;
  const d = new Date(bjMs);
  const pad = (n) => String(n).padStart(2, "0");
  return (
    `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ` +
    `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`
  );
}

function isLocalPreviewBrowser() {
  if (typeof window === "undefined" || !window.location) return false;
  try {
    const params = new URLSearchParams(window.location.search || "");
    if (params.get("save_local") === "1") return false;
    const host = (window.location.hostname || "").toLowerCase();
    return (
      window.location.protocol === "file:" ||
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host === ""
    );
  } catch (_) {
    return false;
  }
}

export async function saveScaleRecord({ answers, totalScore, severity, userId, scaleKey }) {
  const cleanUserId = String(userId ?? "").trim() || "匿名";
  const targetTable = LEGACY_TABLE_MAP[scaleKey] || "general_scale_records";

  if (isLocalPreviewBrowser()) {
    return { table: targetTable, userId: cleanUserId, skipped: true };
  }

  const payload = {
    submit_time: formatBeijingTimestamp(),
    // phq9_records.raw_answers 为 text 列，其余 5 张表为 jsonb 列
    raw_answers: targetTable === "phq9_records" ? JSON.stringify(answers) : answers,
    total_score: Math.round(Number(totalScore)),
    severity: `${scaleKey}: ${severity}`,
    user_id: cleanUserId,
  };

  if (targetTable === "general_scale_records") {
    payload.scale_key = scaleKey;
  }

  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), 15000) : null;
  let resp;
  try {
    resp = await fetch(`${SUPABASE_URL}/rest/v1/${targetTable}`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify(payload),
      signal: controller ? controller.signal : undefined,
    });
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId);
  }

  if (!resp.ok) {
    let detail = `HTTP ${resp.status}`;
    try {
      const txt = await resp.text();
      if (txt) detail += ` ${txt.slice(0, 160)}`;
    } catch (_) {
      // ignore body read error
    }
    throw new Error(detail);
  }

  return { table: targetTable, userId: cleanUserId };
}
