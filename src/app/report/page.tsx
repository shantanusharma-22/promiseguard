"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Printer, Upload } from "lucide-react";
import { REPORT_SESSION_KEY } from "@/components/PromiseGuardApp";
import {
  analyzeTranscripts,
  buildAuditReport,
} from "@/lib/analyzer/promise-analyzer";
import {
  getActiveAuditFindings,
  parseAuditSnapshotJson,
} from "@/lib/exporters/report-exporter";
import { parsePolicyText } from "@/lib/parsers/policy-parser";
import {
  DEMO_CONVERSATIONS,
  DEMO_POLICY_TEXT,
  DEMO_POLICY_TITLE,
} from "@/lib/sample-data";
import type { AuditReport } from "@/types/audit";

function buildFallbackReport(): AuditReport {
  const rules = parsePolicyText(DEMO_POLICY_TEXT);
  const findings = analyzeTranscripts(DEMO_CONVERSATIONS, rules);
  return buildAuditReport({
    policyTitle: DEMO_POLICY_TITLE,
    policyText: DEMO_POLICY_TEXT,
    rules,
    conversations: DEMO_CONVERSATIONS,
    findings,
    generatedAt: "2026-12-06T18:10:12.000Z",
  });
}

export default function PrintReportPage() {
  const [report, setReport] = useState<AuditReport>(() => buildFallbackReport());
  const [importError, setImportError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(REPORT_SESSION_KEY);
      if (saved) {
        const parsed = parseAuditSnapshotJson(saved);
        if (parsed.ok) {
          setReport(parsed.report);
        }
      }
    } catch {
      // Fall back to demo report if sessionStorage is unavailable
    }
  }, []);

  async function handleSnapshotUpload(file: File | undefined) {
    if (!file) return;
    const raw = await file.text();
    const parsed = parseAuditSnapshotJson(raw);
    if (!parsed.ok) {
      setImportError(parsed.error);
      return;
    }
    setImportError(null);
    setReport(parsed.report);
  }

  const activeFindings = getActiveAuditFindings(report);

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <div className="mx-auto max-w-4xl space-y-6 px-8 py-10 print:px-0 print:py-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 print:hidden">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Dashboard
          </Link>

          <div className="flex items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100">
              <Upload className="h-3.5 w-3.5" />
              <span>Open Snapshot JSON</span>
              <input
                type="file"
                accept=".json,application/json"
                className="sr-only"
                onChange={(e) => void handleSnapshotUpload(e.target.files?.[0])}
              />
            </label>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Save as PDF
            </button>
          </div>
        </div>

        {importError && (
          <div className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs text-rose-700 print:hidden">
            {importError}
          </div>
        )}

        <header className="space-y-1 border-b border-slate-200 pb-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-rose-600">
            PromiseGuard Audit Report
          </p>
          <h1 className="text-2xl font-bold text-slate-950">
            {report.policyTitle}
          </h1>
          <p className="text-xs text-slate-500">
            Generated: {report.generatedAt}
          </p>
        </header>

        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-slate-200 p-3">
            <p className="text-xs text-slate-500">Conversations Scanned</p>
            <p className="mt-1 text-xl font-bold">
              {report.metrics.totalConversationsScanned}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 p-3">
            <p className="text-xs text-slate-500">Flagged Conversations</p>
            <p className="mt-1 text-xl font-bold text-amber-700">
              {report.metrics.flaggedConversations}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 p-3">
            <p className="text-xs text-slate-500">High-Severity Promises</p>
            <p className="mt-1 text-xl font-bold text-rose-700">
              {report.metrics.highSeverityPromises}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 p-3">
            <p className="text-xs text-slate-500">Pass Rate</p>
            <p className="mt-1 text-xl font-bold text-emerald-700">
              {report.metrics.passRatePercent}%
            </p>
          </div>
        </section>

        <section className="space-y-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-700">
            Active Policy Rules ({report.rules.filter((r) => r.enabled).length})
          </h2>
          <ul className="list-disc space-y-1 pl-5 text-xs text-slate-700">
            {report.rules
              .filter((r) => r.enabled)
              .map((rule) => (
                <li key={rule.id}>
                  <span className="font-semibold uppercase">
                    [{rule.category}]
                  </span>{" "}
                  {rule.summary}
                </li>
              ))}
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-700">
            Flagged Promises ({activeFindings.length} active,{" "}
            {report.metrics.falsePositives} false positives excluded)
          </h2>

          {activeFindings.length === 0 ? (
            <p className="text-sm text-slate-600">
              No active policy contradictions detected.
            </p>
          ) : (
            <div className="space-y-3">
              {activeFindings.map((f) => (
                <article
                  key={f.id}
                  className="break-inside-avoid rounded-lg border border-slate-200 p-4 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-slate-900">
                      {f.conversationId}
                    </span>
                    <span className="rounded bg-rose-100 px-2 py-0.5 font-semibold uppercase text-rose-800">
                      {f.severity} · {f.category} · {f.resolution}
                    </span>
                  </div>
                  <blockquote className="mt-2 border-l-2 border-rose-500 bg-rose-50 px-3 py-2 text-slate-900">
                    &ldquo;{f.flaggedQuote}&rdquo;
                  </blockquote>
                  <p className="mt-2 text-slate-700">
                    <strong>Violated Rule:</strong> {f.violatedRuleSummary}
                  </p>
                  <p className="mt-1 text-slate-600">
                    <strong>Clause:</strong> {f.violatedClause}
                  </p>
                  <p className="mt-1 text-slate-600">
                    <strong>Explanation:</strong> {f.explanation}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
