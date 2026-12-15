/**
 * InnerSparx Supabase 轻量只写客户端（ES Module，零第三方依赖）
 * 使用公开 Publishable Key + 严格 INSERT-only RLS 策略，将全部 46 项量表分别直写至各自的独立数据表。
 */

export const SUPABASE_URL = "https://vxnfgvgbldbavgtdkbwr.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_pAXXAcumSOXlakHjXlzHtw_XTy92maI";

export const SCALE_TABLE_MAP = {
  // 01 综合与跨诊断筛查 (3)
  "DSM5-L1-Adult": "scale_01_dsm5_l1_adult",
  "SCL-90": "scale_01_scl90",
  BPRS: "scale_01_bprs",
  // 02 抑郁与情绪 (5)
  "PHQ-9": "scale_02_phq9",
  SDS: "scale_02_sds",
  "HAMD-17": "scale_02_hamd17",
  "PROMIS-Dep-8b": "scale_02_promis_dep_8b",
  "PROMIS-Dep-8a": "scale_02_promis_dep_8b",
  "PROMIS-Ang-5a": "scale_02_promis_ang_5a",
  // 03 焦虑、惊恐与恐惧 (9)
  "GAD-7": "scale_03_gad7",
  SAS: "scale_03_sas",
  HAMA: "scale_03_hama",
  "PROMIS-Anx-7a": "scale_03_promis_anx_7a",
  "DSM5-GAD-Adult": "scale_03_dsm5_gad_adult",
  "DSM5-PD-Adult": "scale_03_dsm5_pd_adult",
  "DSM5-AG-Adult": "scale_03_dsm5_ag_adult",
  "DSM5-SP-Adult": "scale_03_dsm5_sp_adult",
  "DSM5-SAD-Adult": "scale_03_dsm5_sad_adult",
  // 04 社交焦虑 (4)
  SAD: "scale_04_sad",
  SIAS: "scale_04_sias",
  SPS: "scale_04_sps",
  "DSM5-SocAD-Adult": "scale_04_dsm5_socad_adult",
  // 05 强迫相关 (4)
  "Y-BOCS": "scale_05_ybocs",
  "OCI-R": "scale_05_ocir",
  "OBQ-44": "scale_05_obq44",
  "FOCI-B": "scale_05_foci_b",
  // 06 创伤、应激与解离 (4)
  "PCL-5": "scale_06_pcl5",
  "NSESSS-PTSD": "scale_06_nsesss_ptsd",
  "NSESSS-ASD": "scale_06_nsesss_asd",
  "DES-B": "scale_06_des_b",
  // 07 双相谱系 (5)
  YMRS: "scale_07_ymrs",
  "HCL-32": "scale_07_hcl32",
  MDQ: "scale_07_mdq",
  BSDS: "scale_07_bsds",
  ASRM: "scale_07_asrm",
  // 08 睡眠与躯体 (5)
  AIS: "scale_08_ais",
  PSQI: "scale_08_psqi",
  "PROMIS-Sleep-8b": "scale_08_promis_sleep_8b",
  SSS: "scale_08_sss",
  "PHQ-15": "scale_08_phq15",
  // 09 物质使用 (1)
  "NIDA-ASSIST": "scale_09_nida_assist",
  // 10 人格与职业倾向 (5)
  "PID-5-BF": "scale_10_pid5_bf",
  "PID-5-Full": "scale_10_pid5_full",
  "Big-Five": "scale_10_bigfive",
  "ONET-IP": "scale_10_onet_ip",
  "Enneagram-Open": "scale_10_enneagram",
  // 11 情绪智力 (1)
  EIS: "scale_11_eis",
};

export function resolveScaleTable(scaleKey) {
  return SCALE_TABLE_MAP[String(scaleKey || "").trim()] || null;
}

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
  const cleanUserId = (String(userId ?? "").trim() || "匿名").slice(0, 128);
  const targetTable = resolveScaleTable(scaleKey);
  if (!targetTable) {
    throw new Error(`未配置数据表映射的量表键：${scaleKey}`);
  }

  if (isLocalPreviewBrowser()) {
    return { table: targetTable, userId: cleanUserId, skipped: true };
  }

  const payload = {
    submit_time: formatBeijingTimestamp(),
    user_id: cleanUserId,
    raw_answers: Array.isArray(answers) ? answers : [],
    total_score: Math.round(Number(totalScore)),
    severity: String(severity ?? "").slice(0, 500),
  };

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
