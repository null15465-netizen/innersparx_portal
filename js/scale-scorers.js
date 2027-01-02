/**
 * InnerSparx 原生心理量表计分引擎与导出工具（ES Module，零依赖）
 * 覆盖全部 46 项在线量表：
 * - 配置驱动通用引擎：calculateFromConfig（含正反向计分、子量表、临床他评横幅）
 * - 9 项经典专用模块：PHQ-9, GAD-7, SDS, SAS, SCL-90, MDQ, PSQI, ONET-IP, Enneagram-Open
 * - 5 类 DSM-5-TR 专用引擎：Level 1 跨诊断 13 领域、PROMIS T 分查表、五级均分严重度、NIDA-ASSIST、PID-5 完整版 220 题
 */

export const SEVERITY_COLORS = {
  normal: "#a8bfae",
  mild: "#e0b86b",
  moderate: "#e8a87c",
  severe: "#e88c8c",
};

export function severityColor(level) {
  return SEVERITY_COLORS[level] || "#a8bfae";
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function round2(num) {
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

export function renderOfficialFooter(officialUrl = "", sourceNote = "", dsmMeta = null) {
  const hasDsm = Boolean(dsmMeta && dsmMeta.dsm5tr && dsmMeta.dsm5tr_source_url);
  if (!officialUrl && !sourceNote && !hasDsm) return "";
  const parts = ['<div class="official-footer">'];
  if (sourceNote) {
    parts.push(`<p style="margin: 0 0 8px 0;">${escapeHtml(sourceNote)}</p>`);
  }
  if (officialUrl && (!hasDsm || officialUrl !== dsmMeta.dsm5tr_source_url)) {
    const safeUrl = escapeHtml(officialUrl);
    parts.push(
      `<p style="margin: 0 0 ${hasDsm ? "6px" : "0"} 0;">参考与官方渠道：` +
        `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer">${safeUrl}</a></p>`
    );
  }
  if (hasDsm) {
    const safeSrc = escapeHtml(dsmMeta.dsm5tr_source_url);
    const pdfPart = dsmMeta.dsm5tr_pdf_url
      ? ` · <a href="${escapeHtml(dsmMeta.dsm5tr_pdf_url)}" target="_blank" rel="noopener noreferrer">APA 官方英文原版 PDF</a>`
      : "";
    parts.push(
      `<p style="margin: 0;"><strong>DSM-5-TR 收录源地址：</strong>` +
        `<a href="${safeSrc}" target="_blank" rel="noopener noreferrer">${safeSrc}</a>${pdfPart}</p>`
    );
  }
  parts.push("</div>");
  return parts.join("");
}

const SCALE_KEY_ALIASES = {
  promisdep8a: "promisdep8b",
};

export function resolveScaleKey(queryScale, scaleKeys) {
  if (!scaleKeys || !scaleKeys.length) return -1;
  const raw = String(queryScale ?? "").trim();
  if (!raw) return 0;
  const norm = (s) => String(s).toLowerCase().replace(/[\s_-]+/g, "");
  const normalized = norm(raw);
  const target = SCALE_KEY_ALIASES[normalized] || normalized;
  const idx = scaleKeys.findIndex((k) => norm(k) === target);
  return idx >= 0 ? idx : 0;
}

export function isKnownScaleKey(queryScale, scaleKeys) {
  if (!scaleKeys || !scaleKeys.length) return false;
  const raw = String(queryScale ?? "").trim();
  if (!raw) return true;
  const norm = (s) => String(s).toLowerCase().replace(/[\s_-]+/g, "");
  const normalized = norm(raw);
  const target = SCALE_KEY_ALIASES[normalized] || normalized;
  return scaleKeys.some((k) => norm(k) === target);
}

export function safeFilenamePart(text, fallback = "匿名") {
  const cleaned = String(text ?? "")
    .trim()
    .replace(/[\\/:*?"<>|\s]+/g, "_")
    .replace(/^[._]+|[._]+$/g, "");
  return cleaned ? cleaned.slice(0, 48) : fallback;
}

function parseCsvLines(text) {
  const rows = [];
  const src = String(text ?? "").trim();
  if (!src) return rows;
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r") {
      if (src[i + 1] === "\n") i += 1;
      row.push(field);
      field = "";
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
    } else if (ch === "\n") {
      row.push(field);
      field = "";
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  row.push(field);
  if (row.some((c) => c.trim() !== "")) rows.push(row);
  return rows;
}

function csvCell(val) {
  const s = val === null || val === undefined ? "" : String(val);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildCsvString(rows) {
  const lines = rows.map((row) => row.map(csvCell).join(","));
  return "\uFEFF" + lines.join("\n") + "\n";
}

export function assembleExportCsvRows(scaleName, userId, currentTime, result) {
  const rows = [
    ["评估量表", scaleName],
    ["被试代号", userId],
    ["评估时间", currentTime],
    ["总分", result.total_score],
    ["评估结果", result.severity],
  ];

  const parsedHeaders = parseCsvLines(result.csv_header || "");
  const extraHeaders = parsedHeaders.filter(
    (r) => r.length > 0 && !(r.length <= 2 && r[0].trim() === "评估量表")
  );
  const parsedBody = parseCsvLines(result.csv_rows || "");

  if (extraHeaders.length > 0) {
    rows.push([]);
    rows.push(...extraHeaders);
    rows.push(...parsedBody);
  } else {
    const detailRows = parsedBody.filter(
      (r) => !(r.length > 0 && r[0].trim() === "总分" && r.length <= 4)
    );
    if (detailRows.length > 0) {
      rows.push([]);
      rows.push(...detailRows);
    }
  }
  return rows;
}

function assertIntScores(scores, expectedLen, scaleName, minVal = null, maxVal = null) {
  if (!Array.isArray(scores) || scores.length !== expectedLen) {
    throw new Error(`${scaleName} 必须包含 ${expectedLen} 道题的回答，当前收到 ${scores?.length ?? 0} 题`);
  }
  for (let i = 0; i < scores.length; i += 1) {
    const v = scores[i];
    if (typeof v !== "number" || !Number.isInteger(v)) {
      throw new Error(`${scaleName} 第 ${i + 1} 题分值必须为整数`);
    }
    if (minVal !== null && maxVal !== null && (v < minVal || v > maxVal)) {
      throw new Error(`${scaleName} 单题分数必须在 ${minVal} 到 ${maxVal} 之间`);
    }
  }
}

function pickBand(score, bands) {
  if (!bands || !bands.length) {
    return {
      severity: "已完成评估",
      level: "normal",
      suggestion: "评估已完成，请结合临床实际与专业意见解读结果。",
    };
  }
  for (const band of bands) {
    if (band.max === null || band.max === undefined || score <= Number(band.max)) {
      return band;
    }
  }
  return bands[bands.length - 1];
}

export function calculateFromConfig(scores, scaleConfig) {
  const questions = scaleConfig.questions || [];
  const scaleName = scaleConfig.name || scaleConfig.key || "心理量表";
  assertIntScores(scores, questions.length, scaleName);

  const globalOptions = scaleConfig.options || [];
  for (let i = 0; i < questions.length; i += 1) {
    const opts = questions[i].options || globalOptions;
    const allowed = new Set(opts.map((o) => Number(o.score)));
    if (allowed.size > 0 && !allowed.has(scores[i])) {
      throw new Error(`${scaleName} 第 ${i + 1} 题分数 ${scores[i]} 超出合法选项范围`);
    }
  }

  const reverseSet = new Set((scaleConfig.reverse_items || []).map((n) => Number(n)));
  const reverseBase = Number(scaleConfig.reverse_base || 0);
  const adjusted = reverseSet.size
    ? scores.map((val, idx) => (reverseSet.has(idx + 1) ? reverseBase - val : val))
    : scores.slice();

  const scoringObj = scaleConfig.scoring || {};
  const subscalesCfg = scaleConfig.subscales || scoringObj.subscales || [];
  const bandsCfg = scaleConfig.bands || scoringObj.cutoffs || [];
  const scoringType =
    scaleConfig.scoring_type || (subscalesCfg.length > 0 ? "subscales" : "sum");
  const multiplier = Number(scaleConfig.multiplier ?? 1.0);
  const mode = scaleConfig.mode || "self";
  const officialUrl = scaleConfig.official_url || "";
  const sourceNote = scaleConfig.source_note || "";
  const scoringNote = scoringObj.note || "";

  const clinicianNote =
    mode === "clinician"
      ? `<div class="clinician-banner"><strong>他评 / 临床访谈量表说明：</strong>本量表设计为由受过专业训练的精神科医师或临床心理学工作人员结合访谈与观察进行评定，结果仅供科研与学习参考，不能替代临床诊断。</div>`
      : "";

  let subscaleRowsHtml = "";
  const csvLines = [];
  let totalScore = 0;
  let picked;

  const rawSum = adjusted.reduce((a, b) => a + b, 0);

  if (scoringType === "subscales") {
    const rowsHtml = [];
    for (const sub of subscalesCfg) {
      const subName = String(sub.name);
      const itemIndices = sub.items.map((n) => Number(n) - 1);
      const subSum = itemIndices.reduce((acc, idx) => acc + adjusted[idx], 0);
      const subMean = itemIndices.length ? round2(subSum / itemIndices.length) : 0.0;
      let subSev = "-";
      if (Array.isArray(sub.bands) && sub.bands.length > 0) {
        subSev = String(pickBand(subSum, sub.bands).severity);
      } else if (sub.cutoff !== undefined && sub.cutoff !== null) {
        subSev = subSum >= Number(sub.cutoff) ? `超出参考阈值 (>=${sub.cutoff})` : "参考范围内";
      } else if (sub.description) {
        subSev = String(sub.description);
      }
      rowsHtml.push(
        `<tr><td>${escapeHtml(subName)}</td><td>${subSum}</td><td>${subMean.toFixed(2)}</td><td>${escapeHtml(subSev)}</td></tr>`
      );
      csvLines.push(`${csvCell(`维度: ${subName}`)},${subSum},${subMean.toFixed(2)},${csvCell(subSev)}`);
    }

    totalScore = Math.round(rawSum * multiplier);
    picked = pickBand(totalScore, bandsCfg);
    subscaleRowsHtml = `
      <div class="report-section">
        <h2 class="report-section-title">各维度得分详情</h2>
        <div class="table-wrap">
          <table class="clinical-table">
            <thead>
              <tr>
                <th>维度</th>
                <th>维度总分</th>
                <th>题均分</th>
                <th>参考说明</th>
              </tr>
            </thead>
            <tbody>${rowsHtml.join("")}</tbody>
          </table>
        </div>
      </div>
    `;
  } else {
    totalScore = multiplier !== 1.0 ? Math.round(rawSum * multiplier) : rawSum;
    picked = pickBand(totalScore, bandsCfg);
  }

  const severity = String(picked.severity);
  const suggestion = String(picked.suggestion || picked.description || "");
  const accent = severityColor(String(picked.level || "normal"));
  const footerHtml = renderOfficialFooter(officialUrl, sourceNote, scaleConfig);
  const noteHtml = scoringNote
    ? `<p class="report-note"><strong>计分规则说明：</strong>${escapeHtml(scoringNote)}</p>`
    : "";

  const htmlReport = `
    <div class="clinical-report-container">
      ${clinicianNote}
      <div class="report-section">
        <h2 class="report-section-title">评估结果报告</h2>
        <div class="report-hero">
          <span class="report-score" style="color: ${accent};">${totalScore}</span>
          <span class="report-severity" style="color: ${accent};">${escapeHtml(severity)}</span>
        </div>
        <div class="report-desc">
          <p><strong>详细说明：</strong>${escapeHtml(suggestion)}</p>
          ${noteHtml}
        </div>
      </div>
      ${subscaleRowsHtml}
      ${footerHtml}
    </div>
  `;

  const csvRows =
    `总分,${totalScore},${csvCell(severity)},-\n` +
    (csvLines.length ? csvLines.join("\n") + "\n" : "");

  return {
    total_score: totalScore,
    severity,
    html_report: htmlReport,
    csv_header: `评估量表,${csvCell(scaleName)}\n`,
    csv_rows: csvRows,
  };
}

// ==========================================
// 专用计分模块（9 项）
// ==========================================

function calculatePHQ9(scores, cfg = {}) {
  assertIntScores(scores, 9, "PHQ-9", 0, 3);
  const totalScore = scores.reduce((a, b) => a + b, 0);
  let severity;
  let level;
  let suggestion;
  if (totalScore <= 4) {
    severity = "没有至轻微抑郁倾向";
    level = "normal";
    suggestion = "您的得分在正常范围内。您目前的心理防御机制运作良好。请继续保持现有的生活节奏，适度放松，享受生活。";
  } else if (totalScore <= 9) {
    severity = "轻度抑郁倾向";
    level = "mild";
    suggestion = "您的得分反映出轻微的抑郁倾向。建议关注近期情绪波动，适度运动、倾诉或通过书写日记释放压力。";
  } else if (totalScore <= 14) {
    severity = "中度抑郁倾向";
    level = "moderate";
    suggestion = "您的得分反映出中等程度的抑郁倾向。建议安排一次专业的心理咨询来梳理当前的情绪压力，平时可尝试增加户外运动与规律作息。";
  } else if (totalScore <= 19) {
    severity = "中重度抑郁倾向";
    level = "severe";
    suggestion = "您的得分反映出较明显的抑郁症状。建议您寻找专业的心理学从业人员或前往精神医学科进行专业评估和干预。";
  } else {
    severity = "重度抑郁倾向";
    level = "severe";
    suggestion = "您的得分反映出强烈的抑郁症状。这可能会严重影响您的日常功能、睡眠和食欲。请您务必尽快前往专业的三甲医院精神心理科就诊，寻求药物干预与专业的心理咨询。";
  }

  const accent = severityColor(level);
  const footerHtml = renderOfficialFooter(
    cfg.official_url || "https://www.phqscreeners.com/",
    cfg.source_note || "出处：Kroenke K, Spitzer R L, Williams J B W (2001). The PHQ-9: validity of a brief depression severity measure. Journal of General Internal Medicine, 16(9): 606-613. 基于 DSM-IV 抑郁发作诊断标准编制。",
    cfg
  );

  const htmlReport = `
    <div class="clinical-report-container">
      <div class="report-section">
        <h2 class="report-section-title">评估结果报告</h2>
        <div class="report-hero">
          <span class="report-score" style="color: ${accent};">${totalScore}</span>
          <span class="report-severity" style="color: ${accent};">${severity}</span>
        </div>
        <div class="report-desc">
          <p><strong>详细说明：</strong>${suggestion}</p>
        </div>
      </div>
      ${footerHtml}
    </div>
  `;

  return {
    total_score: totalScore,
    severity,
    html_report: htmlReport,
    csv_header: "评估量表,PHQ-9 抑郁筛查量表\n",
    csv_rows: `总分,${totalScore},${severity},-\n`,
  };
}

function calculateGAD7(scores, cfg = {}) {
  assertIntScores(scores, 7, "GAD-7", 0, 3);
  const totalScore = scores.reduce((a, b) => a + b, 0);
  let severity;
  let level;
  let suggestion;
  if (totalScore <= 4) {
    severity = "没有至轻微焦虑倾向";
    level = "normal";
    suggestion = "您的得分在正常范围内。您目前能较好地应对日常生活中的压力。请继续保持轻松的心态。";
  } else if (totalScore <= 9) {
    severity = "轻度焦虑倾向";
    level = "mild";
    suggestion = "您的得分反映出轻微的焦虑情绪。可能由于近期生活、工作或学习压力较大。建议尝试深呼吸、正念冥想或户外散步来缓解紧张感。";
  } else if (totalScore <= 14) {
    severity = "中度焦虑倾向";
    level = "moderate";
    suggestion = "您的得分反映出中等程度的焦虑状态。建议您寻求心理咨询师的帮助，学习焦虑管理技术，避免焦虑情绪进一步影响生理健康（如引发失眠等）。";
  } else {
    severity = "重度焦虑倾向";
    level = "severe";
    suggestion = "您的得分反映出强烈的焦虑症状，这可能已经显著影响了您的日常生活。建议您尽快前往专业医院心理科或精神科就诊，结合药物与专业治疗恢复心理平衡。";
  }

  const accent = severityColor(level);
  const footerHtml = renderOfficialFooter(
    cfg.official_url || "https://www.phqscreeners.com/",
    cfg.source_note || "出处：Spitzer R L, Kroenke K, Williams J B W, Löwe B (2006). A brief measure for assessing generalized anxiety disorder: the GAD-7. Archives of Internal Medicine, 166(10): 1092-1097."
  );

  const htmlReport = `
    <div class="clinical-report-container">
      <div class="report-section">
        <h2 class="report-section-title">评估结果报告</h2>
        <div class="report-hero">
          <span class="report-score" style="color: ${accent};">${totalScore}</span>
          <span class="report-severity" style="color: ${accent};">${severity}</span>
        </div>
        <div class="report-desc">
          <p><strong>详细说明：</strong>${suggestion}</p>
        </div>
      </div>
      ${footerHtml}
    </div>
  `;

  return {
    total_score: totalScore,
    severity,
    html_report: htmlReport,
    csv_header: "评估量表,GAD-7 广泛性焦虑量表\n",
    csv_rows: `总分,${totalScore},${severity},-\n`,
  };
}

function calculateSDS(scores, cfg = {}) {
  assertIntScores(scores, 20, "SDS", 1, 4);
  const reverseItems = new Set([2, 5, 6, 11, 12, 14, 16, 17, 18, 20]);
  const rawTotal = scores.reduce((acc, s, idx) => acc + (reverseItems.has(idx + 1) ? 5 - s : s), 0);
  const standardScore = Math.trunc(rawTotal * 1.25);

  let severity;
  let level;
  let suggestion;
  if (standardScore < 50) {
    severity = "无抑郁症状";
    level = "normal";
    suggestion = "您的分值在正常范围内，目前情绪状态良好，请继续保持健康的生活习惯。";
  } else if (standardScore <= 59) {
    severity = "轻度抑郁";
    level = "mild";
    suggestion = "您的分值处于轻度抑郁范围。可能是近期压力过载导致的短暂负性状态，建议多与人交流、适度倾诉，并进行户外放松。";
  } else if (standardScore <= 69) {
    severity = "中度抑郁";
    level = "moderate";
    suggestion = "您的分值处于中度抑郁范围。建议您安排一次专业的心理咨询以防情绪恶化。若持续无好转，请及时就医。";
  } else {
    severity = "重度抑郁";
    level = "severe";
    suggestion = "您的分值处于重度抑郁范围。这可能已严重阻碍了您的日常生活、睡眠与社交功能。建议您尽快前往专业精神医学科就诊，寻求专业干预与支持。";
  }

  const accent = severityColor(level);
  const footerHtml = renderOfficialFooter(
    cfg.official_url || "https://pubmed.ncbi.nlm.nih.gov/14221692/",
    cfg.source_note || "出处：Zung W W K (1965). A self-rating depression scale. Archives of General Psychiatry, 12: 63-70. 含 10 道正向题与 10 道反向题。"
  );

  const htmlReport = `
    <div class="clinical-report-container">
      <div class="report-section">
        <h2 class="report-section-title">评估结果报告</h2>
        <div class="report-hero">
          <span class="report-score" style="color: ${accent};">${standardScore}</span>
          <span class="report-severity" style="color: ${accent};">${severity} (标准分)</span>
        </div>
        <div class="report-desc">
          <p><strong>原始得分：</strong>${rawTotal} 分（转化后标准分为 ${standardScore} 分，临界值为 50 分）</p>
          <p><strong>详细说明：</strong>${suggestion}</p>
        </div>
      </div>
      ${footerHtml}
    </div>
  `;

  return {
    total_score: standardScore,
    severity,
    html_report: htmlReport,
    csv_header: "评估量表,抑郁自评量表 (SDS)\n",
    csv_rows: `原始分,${rawTotal},标准分,${standardScore},评估结果,${severity}\n`,
  };
}

function calculateSAS(scores, cfg = {}) {
  assertIntScores(scores, 20, "SAS", 1, 4);
  const reverseItems = new Set([5, 9, 13, 17, 19]);
  const rawTotal = scores.reduce((acc, s, idx) => acc + (reverseItems.has(idx + 1) ? 5 - s : s), 0);
  const standardScore = Math.trunc(rawTotal * 1.25);

  let severity;
  let level;
  let suggestion;
  if (standardScore < 50) {
    severity = "无焦虑症状";
    level = "normal";
    suggestion = "您的分值在正常范围内，目前情绪状态放松稳定。请继续保持心理弹性。";
  } else if (standardScore <= 59) {
    severity = "轻度焦虑";
    level = "mild";
    suggestion = "您的分值处于轻度焦虑范围。多由生活细节和临时压力诱发。建议尝试深呼吸、正念冥想，或者减少咖啡因摄入。";
  } else if (standardScore <= 69) {
    severity = "中度焦虑";
    level = "moderate";
    suggestion = "您的分值处于中度焦虑范围。建议您寻求心理咨询师的引导，学习情绪调节技巧，防止焦虑影响生理指标。";
  } else {
    severity = "重度焦虑";
    level = "severe";
    suggestion = "您的分值处于重度焦虑范围，建议您尽快寻求心理科或精神科专科医师的诊疗帮助，结合物理或药物干预缓解躯体焦虑不适。";
  }

  const accent = severityColor(level);
  const footerHtml = renderOfficialFooter(
    cfg.official_url || "https://pubmed.ncbi.nlm.nih.gov/5172928/",
    cfg.source_note || "出处：Zung W W K (1971). A rating instrument for anxiety disorders. Psychosomatics, 12(6): 371-379. 含 15 道正向题与 5 道反向题。"
  );

  const htmlReport = `
    <div class="clinical-report-container">
      <div class="report-section">
        <h2 class="report-section-title">评估结果报告</h2>
        <div class="report-hero">
          <span class="report-score" style="color: ${accent};">${standardScore}</span>
          <span class="report-severity" style="color: ${accent};">${severity} (标准分)</span>
        </div>
        <div class="report-desc">
          <p><strong>原始得分：</strong>${rawTotal} 分（转化后标准分为 ${standardScore} 分，临界值为 50 分）</p>
          <p><strong>详细说明：</strong>${suggestion}</p>
        </div>
      </div>
      ${footerHtml}
    </div>
  `;

  return {
    total_score: standardScore,
    severity,
    html_report: htmlReport,
    csv_header: "评估量表,焦虑自评量表 (SAS)\n",
    csv_rows: `原始分,${rawTotal},标准分,${standardScore},评估结果,${severity}\n`,
  };
}

function formatDiff(diff) {
  if (diff > 0) return `<span class="highlight-red">${diff.toFixed(2)} ↑</span>`;
  if (diff < 0) return `<span class="highlight-green">${Math.abs(diff).toFixed(2)} ↓</span>`;
  return "<span>0.00 持平</span>";
}

function calculateSCL90(scores, cfg = {}) {
  assertIntScores(scores, 90, "SCL-90", 1, 5);
  const totalScore = scores.reduce((a, b) => a + b, 0);
  const gsi = round2(totalScore / 90.0);
  const posCount = scores.filter((s) => s >= 2).length;
  const negCount = scores.filter((s) => s === 1).length;
  const psdi = posCount > 0 ? round2((totalScore - negCount) / posCount) : 1.0;

  let severity;
  if (gsi < 2.0) severity = "无明显症状";
  else if (gsi < 2.5) severity = "轻度";
  else if (gsi < 3.5) severity = "轻度~中度";
  else if (gsi < 4.5) severity = "中度~重度";
  else severity = "重度";

  const isTotalPos = totalScore > 160;
  const isCountPos = posCount > 43;
  const isOverallPos = isTotalPos || isCountPos;

  let level = "normal";
  if (gsi >= 3.5) level = "severe";
  else if (gsi >= 2.5) level = "moderate";
  else if (gsi >= 2.0 || isOverallPos) level = "mild";
  const accent = severityColor(level);

  const factorMapping = [
    ["躯体化", [1, 4, 12, 27, 40, 42, 48, 49, 52, 53, 56, 58]],
    ["强迫症状", [3, 9, 10, 28, 38, 45, 46, 51, 55, 65]],
    ["人际敏感", [6, 21, 34, 36, 37, 41, 61, 69, 73]],
    ["抑郁", [5, 14, 15, 20, 22, 26, 29, 30, 31, 32, 54, 71, 79]],
    ["焦虑", [2, 17, 23, 33, 39, 57, 72, 78, 80, 86]],
    ["敌对", [11, 24, 63, 67, 74, 81]],
    ["恐怖", [13, 25, 47, 50, 70, 75, 82]],
    ["偏执", [8, 18, 43, 68, 76, 83]],
    ["精神病性", [7, 16, 35, 62, 77, 84, 85, 87, 88, 90]],
    ["其它", [19, 44, 59, 60, 64, 66, 89]],
  ];

  const norms = {
    躯体化: [1.37, 0.48],
    强迫症状: [1.62, 0.58],
    人际敏感: [1.65, 0.61],
    抑郁: [1.50, 0.59],
    焦虑: [1.39, 0.43],
    敌对: [1.46, 0.55],
    恐怖: [1.23, 0.41],
    偏执: [1.43, 0.57],
    精神病性: [1.29, 0.42],
  };

  const normMeans = {
    总分: 129.96,
    躯体化: 1.37,
    强迫症状: 1.62,
    人际敏感: 1.65,
    抑郁: 1.50,
    焦虑: 1.39,
    敌对: 1.46,
    恐怖: 1.23,
    偏执: 1.43,
    精神病性: 1.29,
  };

  const factorsReport = {};
  let factorsHtml = "";
  let csvRows = `总分,${totalScore},${severity},-\n`;

  for (const [factorName, questions] of factorMapping) {
    const fTotal = questions.reduce((acc, qId) => acc + scores[qId - 1], 0);
    const fMean = round2(fTotal / questions.length);
    let fSeverity = "重度";
    if (fMean < 2.0) fSeverity = "无症状";
    else if (fMean < 3.0) fSeverity = "轻度";
    else if (fMean < 4.0) fSeverity = "中度";

    let isAbnormal = false;
    let normStr = "-";
    if (norms[factorName]) {
      const [m, sd] = norms[factorName];
      normStr = `${m}±${sd}`;
      if (fMean > m + sd) isAbnormal = true;
    }

    factorsReport[factorName] = { total: fTotal, mean: fMean, severity: fSeverity, norm: normStr, isAbnormal };

    if (factorName !== "其它") {
      const hlClass = isAbnormal ? "highlight-red" : "highlight-green";
      factorsHtml +=
        `<tr><td>${factorName}</td><td>${fTotal}</td>` +
        `<td class="${hlClass}">${fMean.toFixed(2)}</td>` +
        `<td class="${hlClass}">${fSeverity}</td><td>${normStr}</td></tr>`;
      csvRows += `因子: ${factorName},${fTotal},${fMean.toFixed(2)},${fSeverity}\n`;
    }
  }

  const otherData = factorsReport["其它"];
  factorsHtml += `<tr><td>其它 (睡眠与饮食)</td><td>${otherData.total}</td><td>${otherData.mean.toFixed(2)}</td><td>-</td><td>-</td></tr>`;
  csvRows += `因子: 其它,${otherData.total},${otherData.mean.toFixed(2)},-\n`;

  let compRowsHtml = "";
  const totalDiff = round2(totalScore - normMeans["总分"]);
  compRowsHtml += `<tr><td>总分</td><td>${normMeans["总分"].toFixed(2)}</td><td>${totalScore.toFixed(2)}</td><td>${formatDiff(totalDiff)}</td></tr>`;

  for (const [factorName] of factorMapping) {
    if (normMeans[factorName] === undefined) continue;
    const fData = factorsReport[factorName];
    const nAvg = normMeans[factorName];
    const fDiff = round2(fData.mean - nAvg);
    compRowsHtml += `<tr><td>${factorName}</td><td>${nAvg.toFixed(2)}</td><td>${fData.mean.toFixed(2)}</td><td>${formatDiff(fDiff)}</td></tr>`;
  }

  const descMapping = [
    ["躯体化", "12-60", "主要反映主观的身体不适感，包括心血管等系统的主诉不适及疼痛。得分在36分以上表明躯体上有较明显不适。"],
    ["强迫症状", "10-50", "反映临床上的强迫症状群，如强迫观念和仪式行为。高分个体常伴有注意力涣散、决策困难等认知阻碍。"],
    ["人际敏感", "9-45", "反映人际交往中的不自在和自卑感。在与他人比较时更为突出，表现为社交退缩、对他人言行过度敏感。"],
    ["抑郁", "13-65", "反映抑郁发作的精神状态，如悲观失望、缺乏动力、无价值感。"],
    ["焦虑", "10-50", "反映临床焦虑特征，如坐立不安、神经过敏、心跳加快等躯体焦虑征象。"],
    ["敌对", "6-30", "从思维、情感和行为上反映敌对表现，如易怒、摔东西、冲动。"],
    ["恐怖", "7-35", "反映传统的恐怖症状态，如害怕乘车、人群、高空等特定场合。"],
    ["偏执", "6-30", "主要反映猜疑、妄想、被动体验和夸大等偏执性思维基本特征。"],
    ["精神病性", "10-50", "反映幻听、被动体验、思维播散等急性精神病性临床症状。"],
    ["其它", "7-35", "主要反映睡眠及饮食情况，作为附加项目参与计分平衡。"],
  ];

  const descCardsHtml = descMapping
    .map(([fName, range, desc]) => {
      const fData = factorsReport[fName];
      return (
        `<div class="factor-desc-card">` +
        `<h3>${fName}</h3>` +
        `<p class="factor-score-line">您的得分为 ${fData.total} 分 (均分 ${fData.mean.toFixed(2)})</p>` +
        `<p class="factor-desc-text">总分范围在 ${range} 分之间。${desc}</p>` +
        `</div>`
      );
    })
    .join("");

  const totalClass = isTotalPos ? "highlight-red" : "highlight-green";
  const countClass = isCountPos ? "highlight-red" : "highlight-green";
  const gsiClass = gsi >= 2.0 ? "highlight-red" : "highlight-green";
  const overallLabel = isOverallPos ? "阳性" : "阴性";
  const footerHtml = renderOfficialFooter(
    cfg.official_url || "https://www.pearsonassessments.com/store/usassessments/en/Store/Professional-Assessments/Personality-%26-Biopsychosocial/Symptom-Checklist-90-Revised/p/100000645.html",
    cfg.source_note || "出处：Derogatis L R (1975/1977) SCL-90 症状自评量表；常模参考金华等（1986）中国正常人 SCL-90 评定结果（N=1388）。"
  );

  const htmlReport = `
    <div class="clinical-report-container">
      <div class="report-section">
        <h2 class="report-section-title">总评估结果报告</h2>
        <div class="report-hero">
          <span class="report-score" style="color: ${accent};">${totalScore}</span>
          <span class="report-severity" style="color: ${accent};">${severity}</span>
        </div>
        <div class="table-wrap">
          <table class="clinical-table">
            <thead>
              <tr><th>统计项目</th><th>得分结果</th><th>参考结果</th><th>数值范围</th></tr>
            </thead>
            <tbody>
              <tr><td>总分</td><td class="${totalClass}">${totalScore}</td><td class="${totalClass}">${isTotalPos ? "阳性" : "阴性"}</td><td>90~450</td></tr>
              <tr><td>总症状指数</td><td class="${gsiClass}">${gsi.toFixed(2)}</td><td class="${gsiClass}">${severity}</td><td>1~5</td></tr>
              <tr><td>阳性项目数</td><td class="${countClass}">${posCount}</td><td class="${countClass}">${isCountPos ? "阳性" : "阴性"}</td><td>0~90</td></tr>
              <tr><td>阴性项目数</td><td>${negCount}</td><td>-</td><td>0~90</td></tr>
              <tr><td>阳性症状均分</td><td>${psdi.toFixed(2)}</td><td>-</td><td>1~5</td></tr>
            </tbody>
          </table>
        </div>
        <p class="report-note">
          <strong>说明：</strong>按全国正常人 SCL-90 常模(N=1388)(1-5级评分)，当测试总分超过160分，或阳性项目数超过43项，需考虑筛选阳性。您的测试总分为 ${totalScore} 分，您的阳性项目数为 ${posCount} 项，综合以上结果，您的总评估结果为${overallLabel}，按总症状指数，总的测试评级为 ${severity}。
        </p>
      </div>

      <div class="report-section">
        <h2 class="report-section-title">各项症状评估结果报告</h2>
        <div class="table-wrap">
          <table class="clinical-table">
            <thead><tr><th>因子</th><th>总分</th><th>均分</th><th>结果</th><th>M±SD</th></tr></thead>
            <tbody>${factorsHtml}</tbody>
          </table>
        </div>
      </div>

      <div class="report-section">
        <h2 class="report-section-title">全国正常人常模对比（金华等，1986，N=1388）</h2>
        <div class="table-wrap">
          <table class="clinical-table">
            <thead><tr><th>项目 / 因子</th><th>常模均值</th><th>我的结果</th><th>差值</th></tr></thead>
            <tbody>${compRowsHtml}</tbody>
          </table>
        </div>
      </div>

      <div class="report-section">
        <h2 class="report-section-title">因子说明</h2>
        ${descCardsHtml}
      </div>
      ${footerHtml}
    </div>
  `;

  return {
    total_score: totalScore,
    severity,
    html_report: htmlReport,
    csv_header: "评估量表,症状自评量表 (SCL-90)\n",
    csv_rows: csvRows,
  };
}

function calculateMDQ(scores, cfg = {}) {
  assertIntScores(scores, 15, "MDQ");
  for (let idx = 0; idx < 15; idx += 1) {
    const val = scores[idx];
    if (idx < 14 && val !== 0 && val !== 1) {
      throw new Error(`MDQ 第 ${idx + 1} 题分值必须为 0 或 1`);
    }
    if (idx === 14 && (val < 0 || val > 3)) {
      throw new Error("MDQ 第 15 题分值必须在 0 到 3 之间");
    }
  }

  const symptomCount = scores.slice(0, 13).reduce((a, b) => a + b, 0);
  const coOccur = scores[13];
  const impairment = scores[14];

  const c1Pass = symptomCount >= 7;
  const c2Pass = coOccur === 1;
  const c3Pass = impairment >= 2;
  const isPositive = c1Pass && c2Pass && c3Pass;

  const impairmentLabels = { 0: "没有问题", 1: "轻度问题", 2: "中度问题", 3: "严重问题" };

  let severity;
  let level;
  let suggestion;
  if (isPositive) {
    severity = "MDQ 筛查阳性";
    level = "severe";
    suggestion =
      "您的结果同时满足 MDQ 全部三项阳性筛查标准（症状 >= 7 项、同一时期聚集发生且造成中度及以上影响）。筛查阳性并不等同于临床确诊，建议前往精神医学科进行系统心境障碍访谈与鉴别。";
  } else if (symptomCount >= 7) {
    severity = "MDQ 筛查阴性（症状条目达 7 项但未同时满足共现或功能影响阈值）";
    level = "mild";
    suggestion =
      "您的第 1 部分症状条目勾选达到或超过 7 项，但未同时满足“同一时期聚集发生”或“中度及以上功能影响”标准，按经典 MDQ 规则判定为筛查阴性。若您正承受情绪波动困扰，仍建议结合临床访谈评估。";
  } else {
    severity = "MDQ 筛查阴性";
    level = "normal";
    suggestion = "未同时满足 MDQ 三项联合阳性筛查条件，目前未见典型双相谱系筛查阳性提示。";
  }

  const accent = severityColor(level);
  const footerHtml = renderOfficialFooter(
    cfg.official_url || "https://pubmed.ncbi.nlm.nih.gov/11058490/",
    cfg.source_note || "出处：Hirschfeld R M, Williams J B, Spitzer R L, et al. (2000). Development and validation of a screening instrument for bipolar spectrum disorder: the Mood Disorder Questionnaire. American Journal of Psychiatry, 157(11): 1873-1875."
  );

  const htmlReport = `
    <div class="clinical-report-container">
      <div class="report-section">
        <h2 class="report-section-title">MDQ 三条件联合筛查结果</h2>
        <div class="report-hero">
          <span class="report-score" style="color: ${accent};">${symptomCount} / 13</span>
          <span class="report-severity" style="color: ${accent};">${severity}</span>
        </div>
        <div class="table-wrap">
          <table class="clinical-table">
            <thead><tr><th>MDQ 标准条件</th><th>您的结果</th><th>达标要求</th><th>判定</th></tr></thead>
            <tbody>
              <tr><td>1. 躁狂/轻躁狂症状条目数（第 1-13 题）</td><td>${symptomCount} 项</td><td>>= 7 项</td><td class="${c1Pass ? "highlight-red" : "highlight-green"}">${c1Pass ? "满足" : "未满足"}</td></tr>
              <tr><td>2. 多项症状是否同时期发生（第 14 题）</td><td>${coOccur === 1 ? "是" : "否"}</td><td>是</td><td class="${c2Pass ? "highlight-red" : "highlight-green"}">${c2Pass ? "满足" : "未满足"}</td></tr>
              <tr><td>3. 造成的问题与影响程度（第 15 题）</td><td>${impairmentLabels[impairment]}</td><td>中度或严重问题</td><td class="${c3Pass ? "highlight-red" : "highlight-green"}">${c3Pass ? "满足" : "未满足"}</td></tr>
            </tbody>
          </table>
        </div>
        <div class="report-desc"><p><strong>详细说明：</strong>${suggestion}</p></div>
      </div>
      ${footerHtml}
    </div>
  `;

  const csvRows =
    `症状条目数,${symptomCount},${c1Pass ? "满足" : "未满足"},0~13\n` +
    `同时期发生,${coOccur === 1 ? "是" : "否"},${c2Pass ? "满足" : "未满足"},-\n` +
    `功能影响,${impairmentLabels[impairment]},${c3Pass ? "满足" : "未满足"},-\n`;

  return {
    total_score: symptomCount,
    severity,
    html_report: htmlReport,
    csv_header: "评估量表,心境障碍问卷 (MDQ)\n",
    csv_rows: csvRows,
  };
}

function band0to3(val) {
  if (val === 0) return 0;
  if (val <= 2) return 1;
  if (val <= 4) return 2;
  return 3;
}

function disturbanceBand(val) {
  if (val === 0) return 0;
  if (val <= 9) return 1;
  if (val <= 18) return 2;
  return 3;
}

function calculatePSQI(scores, cfg = {}) {
  assertIntScores(scores, 18, "PSQI", 0, 3);
  const c1Quality = scores[13];
  const c2Latency = band0to3(scores[0] + scores[3]);
  const c3Duration = scores[1];
  const c4Efficiency = scores[2];
  const c5Disturbance = disturbanceBand(scores.slice(4, 13).reduce((a, b) => a + b, 0));
  const c6Medication = scores[14];
  const c7Daytime = band0to3(scores[15] + scores[16]);

  const components = [
    ["成分一：主观睡眠质量", c1Quality],
    ["成分二：入睡潜伏期", c2Latency],
    ["成分三：睡眠持续时长", c3Duration],
    ["成分四：习惯性睡眠效率", c4Efficiency],
    ["成分五：夜间睡眠干扰", c5Disturbance],
    ["成分六：催眠药物使用", c6Medication],
    ["成分七：日间功能障碍", c7Daytime],
  ];
  const totalScore = components.reduce((acc, [, v]) => acc + v, 0);

  let severity;
  let level;
  let suggestion;
  if (totalScore <= 5) {
    severity = "睡眠质量良好（<= 5 分）";
    level = "normal";
    suggestion = "PSQI 总分在 5 分及以下（Buysse 原版划界分 <=5 分，部分国内常模取 <=7 分），总体睡眠质量良好。";
  } else if (totalScore <= 10) {
    severity = "轻度至中度睡眠质量下降";
    level = "mild";
    suggestion = "PSQI 总分处于 6–10 分区间，提示存在轻至中度睡眠质量问题，建议重点查看上方各成分中得分达到 2–3 分的环节并调整作息。";
  } else if (totalScore <= 15) {
    severity = "中重度睡眠障碍倾向";
    level = "moderate";
    suggestion = "PSQI 总分处于 11–15 分区间，睡眠潜伏期、持续性或日间精力可能已受到明显影响，建议寻求睡眠门诊或专业心理支持。";
  } else {
    severity = "严重睡眠质量障碍倾向";
    level = "severe";
    suggestion = "PSQI 总分达到 16 分及以上，提示严重睡眠困扰与显著日间功能受损，建议尽快前往睡眠医学科或精神心理科系统评估。";
  }

  const rhythmMap = { 0: "非常规律", 1: "基本规律", 2: "较不规律", 3: "严重紊乱" };
  const rhythmLabel = rhythmMap[scores[17]];

  const csvLines = [];
  let rowsHtml = "";
  for (const [cname, cval] of components) {
    const hl = cval >= 2 ? "highlight-red" : "highlight-green";
    rowsHtml += `<tr><td>${cname}</td><td class="${hl}">${cval}</td><td>0~3</td></tr>`;
    csvLines.push(`${cname},${cval},0~3`);
  }
  rowsHtml += `<tr><td>辅助参考：就寝起床节律</td><td>${rhythmLabel}</td><td>不计入总分</td></tr>`;
  csvLines.push(`辅助参考：作息节律,${rhythmLabel},不计入总分`);

  const accent = severityColor(level);
  const footerHtml = renderOfficialFooter(
    cfg.official_url || "https://pubmed.ncbi.nlm.nih.gov/2748771/",
    cfg.source_note || "出处：Buysse D J, Reynolds C F, Monk T H, et al. (1989). The Pittsburgh Sleep Quality Index. Psychiatry Research, 28(2): 193-213."
  );

  const htmlReport = `
    <div class="clinical-report-container">
      <div class="report-section">
        <h2 class="report-section-title">PSQI 七成分评估结果</h2>
        <div class="report-hero">
          <span class="report-score" style="color: ${accent};">${totalScore} / 21</span>
          <span class="report-severity" style="color: ${accent};">${severity}</span>
        </div>
        <div class="table-wrap">
          <table class="clinical-table">
            <thead><tr><th>睡眠质量成分</th><th>成分得分</th><th>分值范围</th></tr></thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
        <div class="report-desc"><p><strong>详细说明：</strong>${suggestion}</p></div>
      </div>
      ${footerHtml}
    </div>
  `;

  return {
    total_score: totalScore,
    severity,
    html_report: htmlReport,
    csv_header: "评估量表,匹兹堡睡眠质量指数 (PSQI)\n",
    csv_rows: `总分,${totalScore},${severity}\n` + csvLines.join("\n") + "\n",
  };
}

const RIASEC_META = [
  ["R", "现实型 (Realistic)", [1, 7, 13, 19, 25], "偏爱动手操作、工具、机械、户外与具体可见的工程产出。"],
  ["I", "研究型 (Investigative)", [2, 8, 14, 20, 26], "偏爱观察、逻辑推理、科学实验、数据分析与独立探索规律。"],
  ["A", "艺术型 (Artistic)", [3, 9, 15, 21, 27], "偏爱自由创作、审美表达、文字音乐视觉设计与非结构化创新。"],
  ["S", "社会型 (Social)", [4, 10, 16, 22, 28], "偏爱教学、心理助人、沟通倾听、协作共情与服务他人成长。"],
  ["E", "企业型 (Enterprising)", [5, 11, 17, 23, 29], "偏爱组织领导、商业谈判、说服影响、资源整合与目标冲刺。"],
  ["C", "常规型 (Conventional)", [6, 12, 18, 24, 30], "偏爱秩序规范、账目数据管理、精准校对与系统化流程执行。"],
];

function calculateOnetIP(scores, cfg = {}) {
  assertIntScores(scores, 30, "O*NET-IP", 1, 5);
  const dimResults = RIASEC_META.map(([code, label, items, desc], order) => ({
    order,
    code,
    label,
    score: items.reduce((acc, qNum) => acc + scores[qNum - 1], 0),
    desc,
  }));

  const ranked = dimResults.slice().sort((a, b) => (b.score !== a.score ? b.score - a.score : a.order - b.order));
  const hollandCode = ranked.slice(0, 3).map((x) => x.code).join("");
  const totalScore = scores.reduce((a, b) => a + b, 0);
  const accent = severityColor("normal");

  const rowsHtml = ranked
    .map(
      (item) =>
        `<tr><td><strong>${item.code}</strong> - ${item.label}</td><td>${item.score} / 25</td><td>${item.desc}</td></tr>`
    )
    .join("");

  const footerHtml = renderOfficialFooter(
    cfg.official_url || "https://www.onetcenter.org/IP.html",
    cfg.source_note || "出处：U.S. Department of Labor / National Center for O*NET Development (2010), O*NET Interest Profiler Short Form (CC BY 4.0); 霍兰德 SDS 官方资料参阅 PAR Inc. (https://www.parinc.com/products/SDS)."
  );

  const htmlReport = `
    <div class="clinical-report-container">
      <div class="report-section">
        <h2 class="report-section-title">霍兰德 RIASEC 职业兴趣剖面</h2>
        <div class="report-hero">
          <span class="report-score" style="color: ${accent}; letter-spacing: 0.16em;">${hollandCode}</span>
          <span class="report-severity" style="color: ${accent};">三字母职业兴趣代码（按得分由高到低）</span>
        </div>
        <div class="table-wrap">
          <table class="clinical-table">
            <thead><tr><th>兴趣维度</th><th>得分 (5-25)</th><th>典型活动与工作偏好特征</th></tr></thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>
      <div class="report-section">
        <h2 class="report-section-title">职业规划参考建议</h2>
        <p class="report-suggestion">
          您的主导三位霍兰德兴趣代码为 <strong>${hollandCode}</strong>。得分最高的三个维度共同构成了您最容易获得内在心流与满足感的工作环境类型，可在 O*NET Career Exploration 中使用该代码检索匹配职业族。
        </p>
      </div>
      ${footerHtml}
    </div>
  `;

  const csvHeader = "总分,霍兰德代码," + dimResults.map((x) => x.code).join(",");
  const csvRows = [totalScore, hollandCode, ...dimResults.map((x) => x.score)].join(",");

  return {
    total_score: totalScore,
    severity: `霍兰德代码：${hollandCode}`,
    html_report: htmlReport,
    csv_header: csvHeader,
    csv_rows: csvRows,
  };
}

const ENNEAGRAM_TYPES = [
  [1, "完美主义者 / 改革者", "核心动机：做正确、公正且合乎原则之事；注重自我约束与改进。"],
  [2, "助人者 / 给予者", "核心动机：被需要、被爱与建立温暖联结；敏锐回应他人需求。"],
  [3, "成就者 / 实干家", "核心动机：创造价值、脱颖而出与赢得认可；注重高效表现。"],
  [4, "浪漫主义者 / 自我探索者", "核心动机：追寻真实独特的自我意义；情感深度与审美敏感度高。"],
  [5, "观察者 / 思想家", "核心动机：理解世界本质、保持独立与能力胜任；珍惜精力边界。"],
  [6, "忠诚怀疑者 / 守护者", "核心动机：获得安全、可靠指引与归属；善于风险预判。"],
  [7, "热情享乐者 / 探索家", "核心动机：保持自由、体验丰富可能与远离束缚枯燥。"],
  [8, "挑战者 / 保护者", "核心动机：自主掌控、保护弱者与直面现实；反感被动受制。"],
  [9, "和平调停者 / 整合者", "核心动机：保持内在平稳与环境和谐；包容多元视角。"],
];

function calculateEnneagram(scores, cfg = {}) {
  assertIntScores(scores, 36, "Enneagram", 1, 5);
  const typeScores = ENNEAGRAM_TYPES.map(([num, name, desc]) => {
    const indices = [num - 1, num + 8, num + 17, num + 26];
    const score = indices.reduce((acc, idx) => acc + scores[idx], 0);
    return { num, name, desc, score };
  });

  const ranked = typeScores.slice().sort((a, b) => (b.score !== a.score ? b.score - a.score : a.num - b.num));
  const primary = ranked[0];
  const pNum = primary.num;
  const leftWing = pNum === 1 ? 9 : pNum - 1;
  const rightWing = pNum === 9 ? 1 : pNum + 1;
  const wingNum =
    typeScores[leftWing - 1].score >= typeScores[rightWing - 1].score ? leftWing : rightWing;
  const wingCode = `${pNum}w${wingNum}`;
  const totalScore = scores.reduce((a, b) => a + b, 0);
  const accent = severityColor("normal");

  const rowsHtml = ranked
    .map((item) => {
      const badge =
        item.num === pNum ? "（主型）" : item.num === wingNum ? "（主导侧翼）" : "";
      return `<tr><td><strong>${item.num}号 - ${item.name}</strong>${badge}</td><td>${item.score} / 20</td><td>${item.desc}</td></tr>`;
    })
    .join("");

  const footerHtml = renderOfficialFooter(
    cfg.official_url || "https://www.enneagraminstitute.com/type-descriptions/",
    cfg.source_note || "出处：基于 Riso-Hudson 九型人格核心动机理论编制（参考 The Enneagram Institute 官方型格描述与翼型理论）。"
  );

  const htmlReport = `
    <div class="clinical-report-container">
      <div class="report-section">
        <h2 class="report-section-title">九型人格倾向剖面</h2>
        <div class="report-hero">
          <span class="report-score" style="color: ${accent};">${wingCode}</span>
          <span class="report-severity" style="color: ${accent};">主型：${pNum}号（${primary.name}）</span>
        </div>
        <div class="table-wrap">
          <table class="clinical-table">
            <thead><tr><th>人格型格</th><th>得分 (4-20)</th><th>核心动机与行为特征</th></tr></thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>
      <div class="report-section">
        <h2 class="report-section-title">探索提示</h2>
        <p class="report-suggestion">
          问卷得分最高的类型可作为九型人格自我观察的起点，本结果提示 <strong>${wingCode}</strong> 倾向最为突出。由于不同人的防御与整合水平不同，若得分接近（相差 1-2 分），建议对照各自“核心恐惧与核心渴望”进一步辨别主型。
        </p>
      </div>
      ${footerHtml}
    </div>
  `;

  const csvHeader = "总分,主型侧翼," + typeScores.map((t) => `${t.num}号`).join(",");
  const csvRows = [totalScore, wingCode, ...typeScores.map((t) => t.score)].join(",");

  return {
    total_score: totalScore,
    severity: `主型：${pNum}号（${wingCode}）`,
    html_report: htmlReport,
    csv_header: csvHeader,
    csv_rows: csvRows,
  };
}

// ==========================================
// DSM-5-TR 专用计分模块（5 类）
// ==========================================

function calculateDsm5Level1Adult(scores, cfg = {}) {
  const scaleName = cfg.name || "DSM-5-TR 一级跨诊断症状自评量表 (成人版)";
  assertIntScores(scores, 23, scaleName, 0, 4);
  const domains = (cfg.scoring && cfg.scoring.domains) || [];
  const totalScore = scores.reduce((a, b) => a + b, 0);

  const domainResults = domains.map((d) => {
    const itemScores = d.items.map((qNum) => scores[qNum - 1]);
    const highest = Math.max(...itemScores);
    const triggered = highest >= Number(d.threshold);
    return { ...d, highest, triggered };
  });

  const triggeredList = domainResults.filter((d) => d.triggered);
  const suicideFlag = domainResults.some((d) => d.code === "VI" && d.triggered);

  let level = "normal";
  let severity = "全部 13 个领域均未达进一步评估阈值";
  if (suicideFlag) {
    level = "severe";
    severity = `共 ${triggeredList.length} / 13 个领域达进一步评估阈值（含自杀意念警示）`;
  } else if (triggeredList.length >= 5) {
    level = "severe";
    severity = `共 ${triggeredList.length} / 13 个领域达进一步评估阈值`;
  } else if (triggeredList.length >= 2) {
    level = "moderate";
    severity = `共 ${triggeredList.length} / 13 个领域达进一步评估阈值`;
  } else if (triggeredList.length === 1) {
    level = "mild";
    severity = `共 1 / 13 个领域达进一步评估阈值（${triggeredList[0].name}）`;
  }

  const accent = severityColor(level);
  const safetyHtml = suicideFlag
    ? `<div class="clinician-banner"><strong>安全优先提示：</strong>您在「VI. 自杀意念」条目（第 11 题）得分 >= 1 分。依据 APA DSM-5-TR 临床指引，任何程度的自伤/自杀意念均应优先寻求专业精神科医师或心理危机干预热线支持。</div>`
    : "";

  const rowsHtml = domainResults
    .map((d) => {
      const statusCell = d.triggered
        ? `<span class="highlight-red">达到进一步评估阈值 (>=${d.threshold})</span>`
        : `<span class="highlight-green">未达阈值</span>`;
      let followupHtml = escapeHtml(d.level2_name || "结合临床访谈评估");
      if (d.triggered && d.level2_key) {
        followupHtml = `<a href="scale.html?scale=${encodeURIComponent(d.level2_key)}" style="color:#a8bfae;text-decoration:underline;">前往 ${escapeHtml(d.level2_name)}</a>`;
      }
      return `<tr><td>${escapeHtml(d.code)}. ${escapeHtml(d.name)}</td><td>${d.highest} / 4</td><td>>= ${d.threshold}</td><td>${statusCell}</td><td>${followupHtml}</td></tr>`;
    })
    .join("");

  const footerHtml = renderOfficialFooter(cfg.official_url || "", cfg.source_note || "", cfg);
  const htmlReport = `
    <div class="clinical-report-container">
      ${safetyHtml}
      <div class="report-section">
        <h2 class="report-section-title">跨诊断一级筛查总览</h2>
        <div class="report-hero">
          <span class="report-score" style="color: ${accent};">${triggeredList.length} / 13</span>
          <span class="report-severity" style="color: ${accent};">${escapeHtml(severity)}</span>
        </div>
        <div class="report-desc">
          <p><strong>计分说明：</strong>依据 APA DSM-5-TR 一级跨诊断量表手册，每个领域取该领域内各题的<strong>最高得分（0–4）</strong>进行判定。自杀意念（VI）、精神病性症状（VII）与物质使用（XIII）的阈值为 &gt;= 1 分（轻微及以上），其余 10 个领域阈值为 &gt;= 2 分（轻度及以上）。原始累计分：${totalScore} / 92。</p>
        </div>
      </div>
      <div class="report-section">
        <h2 class="report-section-title">13 领域最高分与二级追踪建议</h2>
        <div class="table-wrap">
          <table class="clinical-table">
            <thead>
              <tr>
                <th>跨诊断领域</th>
                <th>领域最高分</th>
                <th>触发阈值</th>
                <th>筛查状态</th>
                <th>对应二级 / 追踪量表</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>
      ${footerHtml}
    </div>
  `;

  const csvHeader = "领域编号与名称,领域最高分,触发阈值,筛查状态\n";
  const csvRows =
    domainResults
      .map(
        (d) =>
          `${csvCell(`${d.code}. ${d.name}`)},${d.highest},${d.threshold},${csvCell(d.triggered ? "达到进一步评估阈值" : "未达阈值")}`
      )
      .join("\n") + "\n";

  return {
    total_score: totalScore,
    severity,
    html_report: htmlReport,
    csv_header: csvHeader,
    csv_rows: csvRows,
  };
}

function calculatePromisTScore(scores, cfg = {}) {
  const scaleName = cfg.name || "PROMIS 简表";
  const questions = cfg.questions || [];
  assertIntScores(scores, questions.length, scaleName, 1, 5);
  const scoring = cfg.scoring || {};
  const rawSum = scores.reduce((a, b) => a + b, 0);
  const tTable = scoring.t_table || {};
  const entry = tTable[String(rawSum)];
  if (!entry) {
    throw new Error(`${scaleName} 原始总分 ${rawSum} 超出 PROMIS T 分换算表范围`);
  }
  const [tScore, se] = entry;
  const domainLabel = scoring.domain_label || "症状";

  let severity;
  let level;
  let desc;
  if (tScore < 55.0) {
    severity = `无至轻微${domainLabel}（T = ${tScore.toFixed(1)}）`;
    level = "normal";
    desc = `PROMIS 标准化 T 分为 ${tScore.toFixed(1)}（低于 55.0，标准误 SE = ${se.toFixed(1)}），处于无至轻微区间，提示过去 7 天内该维度症状总体平稳。`;
  } else if (tScore < 60.0) {
    severity = `轻度${domainLabel}（T = ${tScore.toFixed(1)}）`;
    level = "mild";
    desc = `PROMIS 标准化 T 分为 ${tScore.toFixed(1)}（55.0–59.9 区间，标准误 SE = ${se.toFixed(1)}），处于轻度区间，建议关注近一周情绪或睡眠节律变化并适度调节。`;
  } else if (tScore < 70.0) {
    severity = `中度${domainLabel}（T = ${tScore.toFixed(1)}）`;
    level = "moderate";
    desc = `PROMIS 标准化 T 分为 ${tScore.toFixed(1)}（60.0–69.9 区间，标准误 SE = ${se.toFixed(1)}），处于中度区间，提示症状已造成明显困扰，建议结合临床访谈进一步评估。`;
  } else {
    severity = `重度${domainLabel}（T = ${tScore.toFixed(1)}）`;
    level = "severe";
    desc = `PROMIS 标准化 T 分为 ${tScore.toFixed(1)}（>= 70.0 区间，标准误 SE = ${se.toFixed(1)}），处于重度区间，建议尽快寻求精神科医师或临床心理专业支持。`;
  }

  const accent = severityColor(level);
  const footerHtml = renderOfficialFooter(cfg.official_url || "", cfg.source_note || "", cfg);
  const htmlReport = `
    <div class="clinical-report-container">
      <div class="report-section">
        <h2 class="report-section-title">PROMIS 标准化 T 分评估报告</h2>
        <div class="report-hero">
          <span class="report-score" style="color: ${accent};">T = ${tScore.toFixed(1)}</span>
          <span class="report-severity" style="color: ${accent};">${escapeHtml(severity)}</span>
        </div>
        <div class="table-wrap">
          <table class="clinical-table">
            <thead>
              <tr>
                <th>原始总分（范围 ${scoring.min_raw}–${scoring.max_raw}）</th>
                <th>标准化 T 分</th>
                <th>标准误 (SE)</th>
                <th>APA DSM-5-TR 分级</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>${rawSum}</td>
                <td>${tScore.toFixed(1)}</td>
                <td>${se.toFixed(1)}</td>
                <td>${escapeHtml(severity)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="report-desc">
          <p><strong>详细说明：</strong>${escapeHtml(desc)}</p>
          <p class="report-note"><strong>换算标准：</strong>采用 PROMIS 官方常模 T 分换算表（常模均值 50，标准差 10）；APA DSM-5-TR 划界：&lt; 55 无至轻微，55.0–59.9 轻度，60.0–69.9 中度，&gt;= 70.0 重度。</p>
        </div>
      </div>
      ${footerHtml}
    </div>
  `;

  return {
    total_score: rawSum,
    severity,
    html_report: htmlReport,
    csv_header: "原始总分,PROMIS_T分,标准误SE,严重度分级\n",
    csv_rows: `${rawSum},${tScore.toFixed(1)},${se.toFixed(1)},${csvCell(severity)}\n`,
  };
}

function calculateDsm5AverageSeverity(scores, cfg = {}) {
  const scaleName = cfg.name || "DSM-5 严重程度量表";
  const questions = cfg.questions || [];
  assertIntScores(scores, questions.length, scaleName, 0, 4);
  const scoring = cfg.scoring || {};
  const totalScore = scores.reduce((a, b) => a + b, 0);
  const avgScore = questions.length > 0 ? round2(totalScore / questions.length) : 0;
  const picked = pickBand(avgScore, scoring.average_cutoffs || []);
  const severity = `${picked.severity}（均分 ${avgScore.toFixed(2)}）`;
  const accent = severityColor(String(picked.level || "normal"));

  let cutoffBanner = "";
  if (scoring.clinical_cutoff !== undefined && totalScore >= Number(scoring.clinical_cutoff)) {
    cutoffBanner = `<div class="clinician-banner"><strong>临床评估提示：</strong>${escapeHtml(scoring.clinical_cutoff_note || `总分已达到参考阈值 (>= ${scoring.clinical_cutoff} 分)。`)}</div>`;
  }

  const footerHtml = renderOfficialFooter(cfg.official_url || "", cfg.source_note || "", cfg);
  const htmlReport = `
    <div class="clinical-report-container">
      ${cutoffBanner}
      <div class="report-section">
        <h2 class="report-section-title">严重程度评估报告</h2>
        <div class="report-hero">
          <span class="report-score" style="color: ${accent};">${avgScore.toFixed(2)} / 4.00</span>
          <span class="report-severity" style="color: ${accent};">${escapeHtml(severity)}</span>
        </div>
        <div class="table-wrap">
          <table class="clinical-table">
            <thead>
              <tr>
                <th>原始总分（范围 0–${scoring.max_score || questions.length * 4}）</th>
                <th>五级平均总分（0–4）</th>
                <th>严重度分级</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>${totalScore}</td>
                <td>${avgScore.toFixed(2)}</td>
                <td>${escapeHtml(picked.severity)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="report-desc">
          <p><strong>详细说明：</strong>${escapeHtml(picked.description || "")}</p>
          ${scoring.note ? `<p class="report-note"><strong>计分规则：</strong>${escapeHtml(scoring.note)}</p>` : ""}
        </div>
      </div>
      ${footerHtml}
    </div>
  `;

  return {
    total_score: totalScore,
    severity,
    html_report: htmlReport,
    csv_header: "原始总分,五级平均分,严重度分级\n",
    csv_rows: `${totalScore},${avgScore.toFixed(2)},${csvCell(severity)}\n`,
  };
}

function calculateDsm5NidaAssist(scores, cfg = {}) {
  const scaleName = cfg.name || "物质与处方药非医疗使用筛查量表 (NIDA-Modified ASSIST)";
  const questions = cfg.questions || [];
  assertIntScores(scores, questions.length, scaleName, 0, 4);
  const freqLabels = ["完全没有", "一两天", "几天", "超过一周", "几乎每天"];
  const totalScore = scores.reduce((a, b) => a + b, 0);
  const positiveItems = [];

  const rowsHtml = questions
    .map((q, idx) => {
      const sc = scores[idx];
      if (sc > 0) positiveItems.push({ idx: idx + 1, text: q.text, score: sc, label: freqLabels[sc] });
      const statusHtml =
        sc > 0
          ? `<span class="highlight-red">阳性（${escapeHtml(freqLabels[sc])}）</span>`
          : `<span class="highlight-green">阴性（完全没有）</span>`;
      return `<tr><td>${idx + 1}. ${escapeHtml(q.text)}</td><td>${sc} / 4</td><td>${statusHtml}</td></tr>`;
    })
    .join("");

  let level = "normal";
  let severity = "近两周无非医疗处方药或违禁物质使用报告（0 项阳性）";
  let desc = "所有 10 类物质条目均为 0 分，提示过去两周内未报告非医疗用药或违禁物质使用。";
  if (positiveItems.length === 1) {
    level = "moderate";
    severity = `检出 1 类物质近期使用阳性（${positiveItems[0].text}）`;
    desc = `依据 APA / NIDA 计分说明，每一物质类别须独立解读；您有 1 项物质得分 > 0，建议在临床访谈中进一步了解使用情境、耐受与停药风险。`;
  } else if (positiveItems.length >= 2) {
    level = "severe";
    severity = `检出 ${positiveItems.length} 类物质近期使用阳性（多重物质风险）`;
    desc = `依据 APA / NIDA 计分说明，多项物质得分 > 0 提示更高的使用严重度与临床复杂性，建议尽快结合专业成瘾医学或精神科临床评估。`;
  }

  const accent = severityColor(level);
  const footerHtml = renderOfficialFooter(cfg.official_url || "", cfg.source_note || "", cfg);
  const htmlReport = `
    <div class="clinical-report-container">
      <div class="report-section">
        <h2 class="report-section-title">物质使用筛查结果总览</h2>
        <div class="report-hero">
          <span class="report-score" style="color: ${accent};">${positiveItems.length} / ${questions.length}</span>
          <span class="report-severity" style="color: ${accent};">${escapeHtml(severity)}</span>
        </div>
        <div class="report-desc">
          <p><strong>详细说明：</strong>${escapeHtml(desc)}</p>
          <p class="report-note"><strong>计分规则：</strong>${escapeHtml((cfg.scoring && cfg.scoring.note) || "")}（累计频次分：${totalScore} / 40）</p>
        </div>
      </div>
      <div class="report-section">
        <h2 class="report-section-title">10 类物质逐项独立筛查明细</h2>
        <div class="table-wrap">
          <table class="clinical-table">
            <thead>
              <tr><th>物质类别</th><th>得分 (0–4)</th><th>近两周筛查状态</th></tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>
      ${footerHtml}
    </div>
  `;

  const csvHeader = "物质类别,得分,近两周频率\n";
  const csvRows =
    questions
      .map((q, idx) => `${csvCell(q.text)},${scores[idx]},${csvCell(freqLabels[scores[idx]])}`)
      .join("\n") + "\n";

  return {
    total_score: totalScore,
    severity,
    html_report: htmlReport,
    csv_header: csvHeader,
    csv_rows: csvRows,
  };
}

function calculatePid5Full(scores, cfg = {}) {
  const scaleName = cfg.name || "DSM-5 人格特质量表完整版 (PID-5, 220 题)";
  assertIntScores(scores, 220, scaleName, 0, 3);
  const scoring = cfg.scoring || {};
  const reverseSet = new Set((scoring.reverse_items || []).map((n) => Number(n)));
  const adjusted = scores.map((val, idx) => (reverseSet.has(idx + 1) ? 3 - val : val));

  const facetResults = (scoring.facets || []).map((f) => {
    const raw = f.items.reduce((acc, qNum) => acc + adjusted[qNum - 1], 0);
    const avg = f.items.length > 0 ? round2(raw / f.items.length) : 0;
    return { ...f, raw, avg };
  });
  const facetByEn = new Map(facetResults.map((f) => [f.en, f]));

  const domainResults = (scoring.domains || []).map((d) => {
    const trio = d.facets.map((en) => facetByEn.get(en));
    const sumAvg = trio.reduce((acc, f) => acc + (f ? f.avg : 0), 0);
    const avg = trio.length > 0 ? round2(sumAvg / trio.length) : 0;
    return { ...d, trio, avg };
  });

  const totalScore = adjusted.reduce((a, b) => a + b, 0);
  const overallAvg = round2(totalScore / 220);
  const topDomain = domainResults.slice().sort((a, b) => b.avg - a.avg)[0];
  const maxDomainAvg = topDomain ? topDomain.avg : 0;

  let level = "normal";
  if (maxDomainAvg >= 2.0) level = "severe";
  else if (maxDomainAvg >= 1.5) level = "moderate";
  else if (maxDomainAvg >= 1.0) level = "mild";
  const severity = `总体均分 ${overallAvg.toFixed(2)} · 最高维度：${topDomain.zh}（${topDomain.avg.toFixed(2)} / 3.00）`;
  const accent = severityColor(level);

  const domainRowsHtml = domainResults
    .map((d) => {
      const facetNames = d.trio.map((f) => `${f.zh}(${f.avg.toFixed(2)})`).join("、");
      const cls = d.avg >= 1.5 ? "highlight-red" : "highlight-green";
      return `<tr><td><strong>${escapeHtml(d.zh)}</strong><br><span style="font-size:.82rem;color:#8fa196;">${escapeHtml(d.en)}</span></td><td class="${cls}">${d.avg.toFixed(2)} / 3.00</td><td>${escapeHtml(facetNames)}</td></tr>`;
    })
    .join("");

  const facetRowsHtml = facetResults
    .slice()
    .sort((a, b) => b.avg - a.avg)
    .map((f) => {
      const cls = f.avg >= 1.5 ? "highlight-red" : "highlight-green";
      return `<tr><td>${escapeHtml(f.zh)} (${escapeHtml(f.en)})</td><td>${f.items.length}</td><td>${f.raw} / ${f.items.length * 3}</td><td class="${cls}">${f.avg.toFixed(2)}</td></tr>`;
    })
    .join("");

  const footerHtml = renderOfficialFooter(cfg.official_url || "", cfg.source_note || "", cfg);
  const htmlReport = `
    <div class="clinical-report-container">
      <div class="report-section">
        <h2 class="report-section-title">PID-5 完整版五大维度与 25 特质面总览</h2>
        <div class="report-hero">
          <span class="report-score" style="color: ${accent};">${overallAvg.toFixed(2)} / 3.00</span>
          <span class="report-severity" style="color: ${accent};">${escapeHtml(severity)}</span>
        </div>
        <div class="report-desc">
          <p><strong>计分说明：</strong>严格遵循 APA DSM-5-TR PID-5 官方三步计分手册：① 对 16 道反向题（7, 30, 35, 58, 87, 90, 96, 97, 98, 131, 142, 155, 164, 177, 210, 215）执行 3-x 反向换算；② 计算全部 25 个特质面原始分与均分（0–3 分）；③ 按 APA 官方三元组公式，将各维度对应的 3 个核心特质面均分取平均得出五大高阶维度分。220 题反向校准后总分：${totalScore} / 660。</p>
        </div>
      </div>
      <div class="report-section">
        <h2 class="report-section-title">五大高阶人格特质维度（APA 三元组公式）</h2>
        <div class="table-wrap">
          <table class="clinical-table">
            <thead>
              <tr><th>高阶维度</th><th>维度均分 (0–3)</th><th>构成核心特质面及均分</th></tr>
            </thead>
            <tbody>${domainRowsHtml}</tbody>
          </table>
        </div>
      </div>
      <div class="report-section">
        <h2 class="report-section-title">25 个人格特质面明细（按均分由高到低）</h2>
        <div class="table-wrap">
          <table class="clinical-table">
            <thead>
              <tr><th>特质面</th><th>题数</th><th>原始分</th><th>特质面均分 (0–3)</th></tr>
            </thead>
            <tbody>${facetRowsHtml}</tbody>
          </table>
        </div>
      </div>
      ${footerHtml}
    </div>
  `;

  const csvHeader = "类型,名称,原始分,均分\n";
  const csvLines = [
    ...domainResults.map((d) => `维度,${csvCell(`${d.zh} (${d.en})`)},-,${d.avg.toFixed(2)}`),
    ...facetResults.map((f) => `特质面,${csvCell(`${f.zh} (${f.en})`)},${f.raw},${f.avg.toFixed(2)}`),
  ];

  return {
    total_score: totalScore,
    severity,
    html_report: htmlReport,
    csv_header: csvHeader,
    csv_rows: csvLines.join("\n") + "\n",
  };
}

const DEDICATED_SCORERS = {
  "PHQ-9": calculatePHQ9,
  "GAD-7": calculateGAD7,
  SDS: calculateSDS,
  SAS: calculateSAS,
  "SCL-90": calculateSCL90,
  MDQ: calculateMDQ,
  PSQI: calculatePSQI,
  "ONET-IP": calculateOnetIP,
  "Enneagram-Open": calculateEnneagram,
};

const SCORING_TYPE_HANDLERS = {
  dsm5_level1_adult: calculateDsm5Level1Adult,
  promis_tscore: calculatePromisTScore,
  dsm5_average_severity: calculateDsm5AverageSeverity,
  dsm5_nida_assist: calculateDsm5NidaAssist,
  pid5_full: calculatePid5Full,
};

export function scoreScale(scaleKey, scores, scaleConfig) {
  const fn = DEDICATED_SCORERS[scaleKey];
  if (fn) {
    return fn(scores, scaleConfig);
  }
  const scoringType = scaleConfig && scaleConfig.scoring && scaleConfig.scoring.type;
  if (scoringType && SCORING_TYPE_HANDLERS[scoringType]) {
    return SCORING_TYPE_HANDLERS[scoringType](scores, scaleConfig);
  }
  return calculateFromConfig(scores, scaleConfig);
}
