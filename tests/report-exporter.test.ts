import { describe, expect, it } from "vitest";
import {
  analyzeTranscripts,
  buildAuditReport,
} from "../src/lib/analyzer/promise-analyzer";
import {
  exportAuditCsv,
  exportAuditMarkdown,
  exportAuditSnapshotJson,
  parseAuditSnapshotJson,
} from "../src/lib/exporters/report-exporter";
import { parsePolicyText } from "../src/lib/parsers/policy-parser";
import { DEMO_CONVERSATIONS, DEMO_POLICY_TEXT, DEMO_POLICY_TITLE } from "../src/lib/sample-data";

describe("audit report exporters", () => {
  it("excludes false positives from Markdown and CSV exports and round-trips JSON snapshots", () => {
    const rules = parsePolicyText(DEMO_POLICY_TEXT);
    const findings = analyzeTranscripts(DEMO_CONVERSATIONS, rules);
    expect(findings.length).toBeGreaterThanOrEqual(2);

    const markedFindings = findings.map((f, idx) =>
      idx === 0
        ? { ...f, resolution: "false_positive" as const }
        : { ...f, resolution: "confirmed_risk" as const }
    );

    const excludedQuote = markedFindings[0].flaggedQuote;
    const keptQuote = markedFindings[1].flaggedQuote;

    const report = buildAuditReport({
      policyTitle: DEMO_POLICY_TITLE,
      policyText: DEMO_POLICY_TEXT,
      rules,
      conversations: DEMO_CONVERSATIONS,
      findings: markedFindings,
      generatedAt: "2026-12-08T05:00:00.000Z",
    });

    const md = exportAuditMarkdown(report);
    expect(md).toContain(keptQuote);
    expect(md).not.toContain(excludedQuote);
    expect(md).toContain("False Positives Excluded**: 1");

    const csv = exportAuditCsv(report);
    expect(csv).toContain(keptQuote);
    expect(csv).not.toContain(excludedQuote);

    const snapshotJson = exportAuditSnapshotJson(report);
    const parsed = parseAuditSnapshotJson(snapshotJson);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.report.findings).toHaveLength(markedFindings.length);
      expect(parsed.report.metrics.falsePositives).toBe(1);
    }
  });
});
