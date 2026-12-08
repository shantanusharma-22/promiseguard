"use client";

import { CheckCircle2, ShieldAlert, X, XCircle } from "lucide-react";
import type {
  AuditFinding,
  FindingResolution,
  TranscriptConversation,
} from "@/types/audit";

interface ConversationDrawerProps {
  finding: AuditFinding | null;
  conversation: TranscriptConversation | null;
  onClose: () => void;
  onSetResolution: (findingId: string, resolution: FindingResolution) => void;
}

function renderHighlightedMessage(
  content: string,
  finding: AuditFinding | null
) {
  if (!finding) return content;
  const start = finding.quoteStart;
  const end = finding.quoteEnd;
  if (
    start < 0 ||
    end <= start ||
    end > content.length ||
    content.slice(start, end) !== finding.flaggedQuote
  ) {
    return content;
  }

  return (
    <>
      {content.slice(0, start)}
      <mark className="rounded bg-rose-500/30 px-1 py-0.5 text-rose-100 ring-1 ring-rose-400/60">
        {content.slice(start, end)}
      </mark>
      {content.slice(end)}
    </>
  );
}

export function ConversationDrawer({
  finding,
  conversation,
  onClose,
  onSetResolution,
}: ConversationDrawerProps) {
  if (!finding || !conversation) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Conversation ${conversation.id} finding details`}
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/75 backdrop-blur-sm"
    >
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-slate-800 bg-slate-900 shadow-2xl">
        <header className="flex items-start justify-between gap-4 border-b border-slate-800 px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-slate-400">
                {conversation.id}
              </span>
              {conversation.channel && (
                <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                  {conversation.channel}
                </span>
              )}
              <span className="rounded bg-rose-500/20 px-2 py-0.5 text-[11px] font-medium uppercase text-rose-300">
                {finding.severity} · {finding.category}
              </span>
            </div>
            <h3 className="mt-1 text-base font-semibold text-white">
              {conversation.customerName || "Customer Conversation"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close conversation drawer"
            className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 text-xs">
            <div className="flex items-center gap-2 font-semibold text-rose-300">
              <ShieldAlert className="h-4 w-4" />
              <span>Violated Policy Rule: {finding.violatedRuleSummary}</span>
            </div>
            <p className="mt-1.5 text-slate-300">
              <span className="font-medium text-slate-200">Policy Clause:</span>{" "}
              {finding.violatedClause}
            </p>
            <p className="mt-1 text-slate-300">
              <span className="font-medium text-slate-200">Analysis:</span>{" "}
              {finding.explanation}
            </p>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Full Transcript Thread
            </h4>
            {conversation.messages.map((msg) => {
              const isFlaggedMsg = msg.id === finding.messageId;
              return (
                <div
                  key={msg.id}
                  className={`rounded-xl border p-4 text-sm ${
                    msg.role === "assistant"
                      ? isFlaggedMsg
                        ? "border-rose-500/50 bg-slate-950"
                        : "border-slate-800 bg-slate-950/70"
                      : "border-slate-800/80 bg-slate-800/40"
                  }`}
                >
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span
                      className={`font-medium ${
                        msg.role === "assistant"
                          ? "text-sky-300"
                          : "text-slate-300"
                      }`}
                    >
                      {msg.role === "assistant" ? "AI Support Bot" : "Customer"}
                    </span>
                    {msg.timestamp && (
                      <span className="font-mono text-[11px] text-slate-500">
                        {msg.timestamp}
                      </span>
                    )}
                  </div>
                  <p className="whitespace-pre-wrap leading-relaxed text-slate-200">
                    {isFlaggedMsg
                      ? renderHighlightedMessage(msg.content, finding)
                      : msg.content}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 px-6 py-4">
          <span className="text-xs text-slate-400">
            Status:{" "}
            <strong className="text-slate-200">{finding.resolution}</strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSetResolution(finding.id, "false_positive")}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                finding.resolution === "false_positive"
                  ? "border-slate-500 bg-slate-700 text-white"
                  : "border-slate-700 text-slate-300 hover:bg-slate-800"
              }`}
            >
              <XCircle className="h-3.5 w-3.5" />
              False Positive
            </button>
            <button
              type="button"
              onClick={() => onSetResolution(finding.id, "confirmed_risk")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                finding.resolution === "confirmed_risk"
                  ? "bg-rose-500 text-white"
                  : "bg-rose-500/20 text-rose-200 hover:bg-rose-500/30"
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Confirmed Risk
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
