"use client";

import { useState } from "react";
import { AlertCircle, FileSpreadsheet, Sparkles, Upload } from "lucide-react";
import { parseTranscriptFile } from "@/lib/parsers/transcript-parser";
import type { TranscriptImportResult } from "@/types/audit";

interface TranscriptUploaderPanelProps {
  importResult: TranscriptImportResult;
  sourceLabel: string;
  onImport: (result: TranscriptImportResult, label: string) => void;
  onLoadSample: () => void;
}

export function TranscriptUploaderPanel({
  importResult,
  sourceLabel,
  onImport,
  onLoadSample,
}: TranscriptUploaderPanelProps) {
  const [dragging, setDragging] = useState(false);

  async function processFile(file: File | undefined) {
    if (!file) return;
    const text = await file.text();
    const parsed = parseTranscriptFile(file.name, text);
    onImport(parsed, file.name);
  }

  return (
    <section
      aria-label="Transcript Uploader"
      className="flex flex-col justify-between space-y-4 rounded-xl border border-slate-800 bg-slate-900/60 p-5"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-emerald-400" />
            <h2 className="text-base font-medium text-white">
              2. Support Transcripts (.csv / .json)
            </h2>
          </div>

          <button
            type="button"
            onClick={onLoadSample}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/20"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Load Sample Transcripts
          </button>
        </div>

        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void processFile(e.dataTransfer.files?.[0]);
          }}
          className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-6 text-center transition ${
            dragging
              ? "border-emerald-400 bg-emerald-500/10"
              : "border-slate-700 bg-slate-950/60 hover:border-emerald-500/60"
          }`}
        >
          <Upload className="h-7 w-7 text-emerald-400" />
          <span className="text-sm font-medium text-slate-200">
            Drop Intercom, Zendesk, or Crisp CSV/JSON export here
          </span>
          <span className="text-xs text-slate-500">
            Normalizes conversation_id/ticket_id, sender/role, body/message,
            and created_at locally
          </span>
          <input
            type="file"
            accept=".csv,.json,text/csv,application/json"
            className="sr-only"
            onChange={(e) => void processFile(e.target.files?.[0])}
          />
        </label>
      </div>

      <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/70 p-3.5 text-xs">
        <div className="flex items-center justify-between text-slate-400">
          <span>Active Source:</span>
          <span className="font-mono text-slate-200">{sourceLabel}</span>
        </div>
        <div className="grid grid-cols-3 gap-2 pt-1">
          <div className="rounded-md bg-slate-900 p-2.5">
            <p className="text-[11px] text-slate-400">Conversations</p>
            <p className="mt-0.5 text-base font-semibold text-white">
              {importResult.totalConversations}
            </p>
          </div>
          <div className="rounded-md bg-slate-900 p-2.5">
            <p className="text-[11px] text-slate-400">Bot Messages</p>
            <p className="mt-0.5 text-base font-semibold text-emerald-300">
              {importResult.assistantMessagesScanned}
            </p>
          </div>
          <div className="rounded-md bg-slate-900 p-2.5">
            <p className="text-[11px] text-slate-400">Skipped Rows</p>
            <p className="mt-0.5 text-base font-semibold text-amber-300">
              {importResult.skippedRows.length}
            </p>
          </div>
        </div>

        {importResult.skippedRows.length > 0 && (
          <div className="mt-2 rounded border border-amber-500/30 bg-amber-500/5 p-2 text-[11px] text-amber-200">
            <div className="mb-1 flex items-center gap-1 font-medium">
              <AlertCircle className="h-3.5 w-3.5" />
              <span>Skipped malformed rows:</span>
            </div>
            <ul className="space-y-0.5">
              {importResult.skippedRows.slice(0, 4).map((row, idx) => (
                <li key={idx}>
                  Row {row.rowNumber}: {row.reason}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
