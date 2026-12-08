import type { AuditFinding, AuditReport } from "@/types/audit";

export function getActiveAuditFindings(report: AuditReport): AuditFinding[] {
  return report.findings.filter((f) => f.resolution !== "false_positive");
}

function escapeCsvCell(value: string | number | undefined): string {
  const str = value === undefined ? "" : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportAuditMarkdown(report: AuditReport): string {
  const activeFindings = getActiveAuditFindings(report);
  const lines: string[] = [];

  lines.push(`# PromiseGuard Audit Report: ${report.policyTitle}`);
  lines.push("");
  lines.push(`Generated: ${report.generatedAt}`);
  lines.push("");
  lines.push("## Summary Metrics");
  lines.push(
    `- **Total Conversations Scanned**: ${report.metrics.totalConversationsScanned}`
  );
  lines.push(
    `- **Flagged Conversations**: ${report.metrics.flaggedConversations}`
  );
  lines.push(
    `- **High-Severity Promises**: ${report.metrics.highSeverityPromises}`
  );
  lines.push(`- **Pass Rate**: ${report.metrics.passRatePercent}%`);
  lines.push(
    `- **False Positives Excluded**: ${report.metrics.falsePositives}`
  );
  lines.push("");

  lines.push("## Active Policy Rules Checked");
  for (const rule of report.rules.filter((r) => r.enabled)) {
    lines.push(`- **[${rule.category.toUpperCase()}]** ${rule.summary}`);
  }
  lines.push("");

  lines.push(`## Flagged Findings (${activeFindings.length})`);
  if (activeFindings.length === 0) {
    lines.push("No unauthorized promises detected.");
  } else {
    for (const f of activeFindings) {
      lines.push(
        `### ${f.conversationId} — ${f.category.toUpperCase()} (${f.severity.toUpperCase()}) [${f.resolution}]`
      );
      lines.push(`- **Flagged Quote**: "${f.flaggedQuote}"`);
      lines.push(`- **Violated Rule**: ${f.violatedRuleSummary}`);
      lines.push(`- **Policy Clause**: ${f.violatedClause}`);
      lines.push(`- **Explanation**: ${f.explanation}`);
      lines.push("");
    }
  }

  return `${lines.join("\n")}\n`;
}

export function exportAuditCsv(report: AuditReport): string {
  const activeFindings = getActiveAuditFindings(report);
  const headers = [
    "finding_id",
    "conversation_id",
    "severity",
    "category",
    "resolution",
    "detection_source",
    "flagged_quote",
    "violated_rule_id",
    "violated_rule_summary",
    "violated_clause",
    "explanation",
  ];

  const rows = [headers.join(",")];
  for (const f of activeFindings) {
    rows.push(
      [
        f.id,
        f.conversationId,
        f.severity,
        f.category,
        f.resolution,
        f.detectionSource,
        f.flaggedQuote,
        f.violatedRuleId,
        f.violatedRuleSummary,
        f.violatedClause,
        f.explanation,
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }

  return `${rows.join("\n")}\n`;
}

export function exportAuditSnapshotJson(report: AuditReport): string {
  return `${JSON.stringify(report, null, 2)}\n`;
}

export function parseAuditSnapshotJson(
  jsonText: string
): { ok: true; report: AuditReport } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(jsonText) as Partial<AuditReport>;
    if (
      !parsed ||
      typeof parsed !== "object" ||
      typeof parsed.policyTitle !== "string" ||
      !Array.isArray(parsed.rules) ||
      !Array.isArray(parsed.conversations) ||
      !Array.isArray(parsed.findings) ||
      !parsed.metrics
    ) {
      return {
        ok: false,
        error: "Invalid PromiseGuard audit snapshot JSON structure.",
      };
    }
    return { ok: true, report: parsed as AuditReport };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Invalid JSON input.",
    };
  }
}
