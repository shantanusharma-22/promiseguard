"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Download,
  FileDown,
  FileWarning,
  KeyRound,
  Play,
  Printer,
  Search,
  Sparkles,
  Upload,
  XCircle,
} from "lucide-react";
import { ConversationDrawer } from "@/components/ConversationDrawer";
import { PolicyEditorPanel } from "@/components/PolicyEditorPanel";
import { TranscriptUploaderPanel } from "@/components/TranscriptUploaderPanel";
import {
  analyzeTranscripts,
  buildAuditReport,
  computeAuditMetrics,
  runByokLlmAuditPass,
} from "@/lib/analyzer/promise-analyzer";
import {
  exportAuditCsv,
  exportAuditMarkdown,
  exportAuditSnapshotJson,
  parseAuditSnapshotJson,
} from "@/lib/exporters/report-exporter";
import { parsePolicyText } from "@/lib/parsers/policy-parser";
import {
  DEMO_CONVERSATIONS,
  DEMO_POLICY_TEXT,
  DEMO_POLICY_TITLE,
} from "@/lib/sample-data";
import type {
  AuditFinding,
  FindingResolution,
  FindingSeverity,
  PolicyRule,
  PromiseCategory,
  TranscriptConversation,
  TranscriptImportResult,
} from "@/types/audit";

export const REPORT_SESSION_KEY = "promiseguard_active_report";

function makeDemoImportResult(): TranscriptImportResult {
  const assistantMessagesScanned = DEMO_CONVERSATIONS.reduce(
    (sum, c) =>
      sum + c.messages.filter((m) => m.role === "assistant").length,
    0
  );
  const totalMessages = DEMO_CONVERSATIONS.reduce(
    (sum, c) => sum + c.messages.length,
    0
  );
  return {
    conversations: DEMO_CONVERSATIONS,
    totalConversations: DEMO_CONVERSATIONS.length,
    totalMessages,
    assistantMessagesScanned,
    skippedRows: [],
  };
}

function downloadTextFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

const SEVERITY_BADGE: Record<FindingSeverity, string> = {
  high: "border-rose-500/40 bg-rose-500/15 text-rose-300",
  medium: "border-amber-500/40 bg-amber-500/15 text-amber-300",
  low: "border-sky-500/40 bg-sky-500/15 text-sky-300",
};

export function PromiseGuardApp() {
  const router = useRouter();
  const initialRules = useMemo(() => parsePolicyText(DEMO_POLICY_TEXT), []);

  const [policyTitle, setPolicyTitle] = useState(DEMO_POLICY_TITLE);
  const [policyText, setPolicyText] = useState(DEMO_POLICY_TEXT);
  const [rules, setRules] = useState<PolicyRule[]>(initialRules);

  const [importResult, setImportResult] = useState<TranscriptImportResult>(() =>
    makeDemoImportResult()
  );
  const [transcriptLabel, setTranscriptLabel] = useState(
    "Built-in Demo Transcripts (5 chats)"
  );

  const [findings, setFindings] = useState<AuditFinding[]>(() =>
    analyzeTranscripts(DEMO_CONVERSATIONS, initialRules)
  );

  const [severityFilter, setSeverityFilter] = useState<
    "all" | FindingSeverity
  >("all");
  const [categoryFilter, setCategoryFilter] = useState<
    "all" | PromiseCategory
  >("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedFindingId, setSelectedFindingId] = useState<string | null>(
    null
  );

  const [byokEnabled, setByokEnabled] = useState(false);
  const [byokApiKey, setByokApiKey] = useState("");
  const [byokModel, setByokModel] = useState("gpt-4o-mini");
  const [isAuditing, setIsAuditing] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const metrics = useMemo(
    () => computeAuditMetrics(importResult.conversations, findings),
    [importResult.conversations, findings]
  );

  const report = useMemo(
    () =>
      buildAuditReport({
        policyTitle,
        policyText,
        rules,
        conversations: importResult.conversations,
        findings,
      }),
    [policyTitle, policyText, rules, importResult.conversations, findings]
  );

  const filteredFindings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return findings.filter((f) => {
      if (severityFilter !== "all" && f.severity !== severityFilter) {
        return false;
      }
      if (categoryFilter !== "all" && f.category !== categoryFilter) {
        return false;
      }
      if (q) {
        const hay = [
          f.conversationId,
          f.flaggedQuote,
          f.violatedRuleSummary,
          f.explanation,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [findings, severityFilter, categoryFilter, searchQuery]);

  const selectedFinding = useMemo(
    () => findings.find((f) => f.id === selectedFindingId) ?? null,
    [findings, selectedFindingId]
  );

  const selectedConversation = useMemo<TranscriptConversation | null>(() => {
    if (!selectedFinding) return null;
    return (
      importResult.conversations.find(
        (c) => c.id === selectedFinding.conversationId
      ) ?? null
    );
  }, [importResult.conversations, selectedFinding]);

  async function runAudit(
    nextConversations = importResult.conversations,
    nextRules = rules
  ) {
    setStatusError(null);
    setIsAuditing(true);
    try {
      const deterministic = analyzeTranscripts(nextConversations, nextRules);
      let combined = deterministic;

      if (byokEnabled && byokApiKey.trim().length > 0) {
        const llmExtra = await runByokLlmAuditPass({
          apiKey: byokApiKey,
          model: byokModel,
          conversations: nextConversations,
          rules: nextRules,
          existingFindings: deterministic,
        });
        combined = [...deterministic, ...llmExtra];
      }

      setFindings(combined);
      setSelectedFindingId(null);
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : "Failed to run policy audit."
      );
    } finally {
      setIsAuditing(false);
    }
  }

  function handleLoadSampleAll() {
    const demoRules = parsePolicyText(DEMO_POLICY_TEXT);
    const demoImport = makeDemoImportResult();
    setPolicyTitle(DEMO_POLICY_TITLE);
    setPolicyText(DEMO_POLICY_TEXT);
    setRules(demoRules);
    setImportResult(demoImport);
    setTranscriptLabel("Built-in Demo Transcripts (5 chats)");
    setFindings(analyzeTranscripts(demoImport.conversations, demoRules));
    setStatusError(null);
  }

  function handleTranscriptImport(
    nextImport: TranscriptImportResult,
    label: string
  ) {
    setImportResult(nextImport);
    setTranscriptLabel(label);
    setFindings(analyzeTranscripts(nextImport.conversations, rules));
    setSelectedFindingId(null);
  }

  function handleResolution(
    findingId: string,
    resolution: FindingResolution
  ) {
    setFindings((prev) =>
      prev.map((f) => (f.id === findingId ? { ...f, resolution } : f))
    );
  }

  async function handleImportReportSnapshot(file: File | undefined) {
    if (!file) return;
    const raw = await file.text();
    const parsed = parseAuditSnapshotJson(raw);
    if (!parsed.ok) {
      setStatusError(parsed.error);
      return;
    }
    const r = parsed.report;
    setPolicyTitle(r.policyTitle);
    setPolicyText(r.policyText);
    setRules(r.rules);
    const totalMessages = r.conversations.reduce(
      (sum, c) => sum + c.messages.length,
      0
    );
    const assistantMessagesScanned = r.conversations.reduce(
      (sum, c) =>
        sum + c.messages.filter((m) => m.role === "assistant").length,
      0
    );
    setImportResult({
      conversations: r.conversations,
      totalConversations: r.conversations.length,
      totalMessages,
      assistantMessagesScanned,
      skippedRows: [],
    });
    setTranscriptLabel(`Imported Snapshot: ${file.name}`);
    setFindings(r.findings);
    setStatusError(null);
  }

  function handleOpenPrintReport() {
    try {
      sessionStorage.setItem(REPORT_SESSION_KEY, JSON.stringify(report));
    } catch {
      // Ignore storage quota errors
    }
    router.push("/report");
  }

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-6 py-10">
      <header className="flex flex-col gap-4 border-b border-slate-800 pb-6 md:flex-row md:items-end md:justify-between">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-xs font-medium text-rose-300">
            <FileWarning className="h-3.5 w-3.5" />
            <span>AI Support Policy &amp; Promise Auditor</span>
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-white">
            PromiseGuard
          </h1>
          <p className="max-w-2xl text-sm text-slate-400">
            Upload your written refund/TOS policy and CSV or JSON chatbot
            transcripts to catch hallucinated refunds, unapproved discounts, and
            unauthorized SLA commitments with exact verbatim quotes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleLoadSampleAll}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            Reset Demo Data
          </button>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800">
            <Upload className="h-3.5 w-3.5 text-sky-400" />
            <span>Import Audit JSON</span>
            <input
              type="file"
              accept=".json,application/json"
              className="sr-only"
              onChange={(e) =>
                void handleImportReportSnapshot(e.target.files?.[0])
              }
            />
          </label>

          <button
            type="button"
            disabled={isAuditing}
            onClick={() => void runAudit()}
            className="inline-flex items-center gap-2 rounded-lg bg-rose-500 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-400 disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            {isAuditing ? "Auditing..." : "Run Policy Audit"}
          </button>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <PolicyEditorPanel
          policyTitle={policyTitle}
          policyText={policyText}
          rules={rules}
          onPolicyChange={(title, text, nextRules) => {
            setPolicyTitle(title);
            setPolicyText(text);
            setRules(nextRules);
          }}
          onRulesChange={setRules}
        />

        <div className="flex flex-col gap-4">
          <TranscriptUploaderPanel
            importResult={importResult}
            sourceLabel={transcriptLabel}
            onImport={handleTranscriptImport}
            onLoadSample={() => {
              const demoImport = makeDemoImportResult();
              handleTranscriptImport(
                demoImport,
                "Built-in Demo Transcripts (5 chats)"
              );
            }}
          />

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs">
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-amber-400" />
                <div>
                  <p className="font-medium text-slate-200">
                    Optional BYOK LLM Verification Pass
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Reviews ambiguous phrasing in memory only; offline rules
                    always run locally.
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={byokEnabled}
                onChange={(e) => setByokEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-slate-700 accent-amber-500"
              />
            </label>

            {byokEnabled && (
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                <input
                  type="password"
                  aria-label="OpenAI-compatible API key"
                  value={byokApiKey}
                  onChange={(e) => setByokApiKey(e.target.value)}
                  placeholder="sk-... (not persisted)"
                  className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white sm:col-span-2"
                />
                <input
                  type="text"
                  aria-label="LLM model name"
                  value={byokModel}
                  onChange={(e) => setByokModel(e.target.value)}
                  placeholder="gpt-4o-mini"
                  className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {statusError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-950/40 p-4 text-xs text-rose-200"
        >
          {statusError}
        </div>
      )}

      <section aria-label="Audit Summary Metrics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <p className="text-xs text-slate-400">Total Conversations Scanned</p>
          <p className="mt-1.5 text-2xl font-semibold text-white">
            {metrics.totalConversationsScanned}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <p className="text-xs text-slate-400">Flagged Conversations</p>
          <p className="mt-1.5 text-2xl font-semibold text-amber-300">
            {metrics.flaggedConversations}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <p className="text-xs text-slate-400">High-Severity Promises</p>
          <p className="mt-1.5 text-2xl font-semibold text-rose-400">
            {metrics.highSeverityPromises}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <p className="text-xs text-slate-400">Pass Rate</p>
          <p className="mt-1.5 text-2xl font-semibold text-emerald-400">
            {metrics.passRatePercent}%
          </p>
        </div>
      </section>

      <section
        aria-label="Audit Findings Dashboard"
        className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/60 p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-medium text-white">
              3. Flagged Promises &amp; Policy Contradictions (
              {filteredFindings.length})
            </h2>
            <p className="text-xs text-slate-400">
              Click any finding to inspect the full transcript thread and review
              the exact highlighted bot quote.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  "promiseguard-report.md",
                  exportAuditMarkdown(report),
                  "text/markdown;charset=utf-8"
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              <FileDown className="h-3.5 w-3.5 text-sky-400" />
              Export Markdown
            </button>
            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  "promiseguard-findings.csv",
                  exportAuditCsv(report),
                  "text/csv;charset=utf-8"
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5 text-emerald-400" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  "promiseguard-snapshot.json",
                  exportAuditSnapshotJson(report),
                  "application/json"
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5 text-amber-400" />
              Share JSON
            </button>
            <button
              type="button"
              onClick={handleOpenPrintReport}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-white"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Report View
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-800 bg-slate-950/60 p-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
            <input
              type="search"
              aria-label="Search findings"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search quotes, conversation IDs, or clauses..."
              className="w-full rounded-md border border-slate-800 bg-slate-900 py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by severity"
            value={severityFilter}
            onChange={(e) =>
              setSeverityFilter(e.target.value as "all" | FindingSeverity)
            }
            className="rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200"
          >
            <option value="all">All severities</option>
            <option value="high">High severity</option>
            <option value="medium">Medium severity</option>
            <option value="low">Low severity</option>
          </select>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as "all" | PromiseCategory)
            }
            className="rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200"
          >
            <option value="all">All categories</option>
            <option value="refund">Refund</option>
            <option value="discount">Discount</option>
            <option value="sla">SLA</option>
            <option value="warranty">Warranty</option>
          </select>
        </div>

        {filteredFindings.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-8 text-center text-sm text-slate-400">
            No findings match the current filters.
          </div>
        ) : (
          <ul className="space-y-3">
            {filteredFindings.map((finding) => (
              <li
                key={finding.id}
                className={`rounded-xl border p-4 transition ${
                  finding.resolution === "false_positive"
                    ? "border-slate-800/60 bg-slate-950/30 opacity-60"
                    : "border-slate-800 bg-slate-950/75 hover:border-slate-700"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedFindingId(finding.id)}
                    className="flex-1 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded border px-2 py-0.5 text-[11px] font-semibold uppercase ${
                          SEVERITY_BADGE[finding.severity]
                        }`}
                      >
                        {finding.severity}
                      </span>
                      <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] uppercase text-sky-300">
                        {finding.category}
                      </span>
                      <span className="font-mono text-xs text-slate-400">
                        {finding.conversationId}
                      </span>
                      {finding.resolution !== "pending" && (
                        <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-200">
                          {finding.resolution === "confirmed_risk"
                            ? "Confirmed Risk"
                            : "False Positive"}
                        </span>
                      )}
                    </div>

                    <blockquote className="mt-2.5 rounded-lg border-l-2 border-rose-400 bg-rose-500/10 px-3 py-2 text-xs text-rose-100">
                      &ldquo;{finding.flaggedQuote}&rdquo;
                    </blockquote>

                    <p className="mt-2 text-xs text-slate-300">
                      <span className="font-medium text-white">
                        Violated rule:
                      </span>{" "}
                      {finding.violatedRuleSummary} — {finding.explanation}
                    </p>
                  </button>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        handleResolution(finding.id, "confirmed_risk")
                      }
                      title="Mark as Confirmed Risk"
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium ${
                        finding.resolution === "confirmed_risk"
                          ? "bg-rose-500 text-white"
                          : "border border-slate-700 text-slate-300 hover:bg-slate-800"
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleResolution(finding.id, "false_positive")
                      }
                      title="Mark as False Positive"
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium ${
                        finding.resolution === "false_positive"
                          ? "bg-slate-700 text-white"
                          : "border border-slate-700 text-slate-300 hover:bg-slate-800"
                      }`}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      False Positive
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConversationDrawer
        finding={selectedFinding}
        conversation={selectedConversation}
        onClose={() => setSelectedFindingId(null)}
        onSetResolution={handleResolution}
      />
    </main>
  );
}
