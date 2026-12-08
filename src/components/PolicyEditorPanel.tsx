"use client";

import { useState } from "react";
import { FileText, Plus, ShieldAlert, Upload } from "lucide-react";
import {
  createCustomPolicyRule,
  parsePolicyText,
} from "@/lib/parsers/policy-parser";
import type { PolicyRule, PromiseCategory } from "@/types/audit";

interface PolicyEditorPanelProps {
  policyTitle: string;
  policyText: string;
  rules: PolicyRule[];
  onPolicyChange: (title: string, text: string, rules: PolicyRule[]) => void;
  onRulesChange: (rules: PolicyRule[]) => void;
}

export function PolicyEditorPanel({
  policyTitle,
  policyText,
  rules,
  onPolicyChange,
  onRulesChange,
}: PolicyEditorPanelProps) {
  const [customSummary, setCustomSummary] = useState("");
  const [customKeywords, setCustomKeywords] = useState("");
  const [customCategory, setCustomCategory] =
    useState<PromiseCategory>("refund");

  async function handleFileUpload(file: File | undefined) {
    if (!file) return;
    const text = await file.text();
    const extracted = parsePolicyText(text);
    onPolicyChange(file.name.replace(/\.(md|txt)$/i, ""), text, extracted);
  }

  function handleTextChange(nextText: string) {
    const extracted = parsePolicyText(nextText);
    const customRules = rules.filter((r) => r.isCustom);
    onPolicyChange(policyTitle, nextText, [...extracted, ...customRules]);
  }

  function toggleRule(id: string) {
    onRulesChange(
      rules.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r))
    );
  }

  function updateRuleLimit(id: string, value: string) {
    const parsed = Number.parseInt(value, 10);
    onRulesChange(
      rules.map((r) =>
        r.id === id
          ? {
              ...r,
              numericLimit:
                Number.isFinite(parsed) && parsed > 0 ? parsed : r.numericLimit,
            }
          : r
      )
    );
  }

  function handleAddCustomRule(e: React.FormEvent) {
    e.preventDefault();
    if (!customSummary.trim()) return;
    const keywords = customKeywords
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const newRule = createCustomPolicyRule({
      category: customCategory,
      constraintType: "forbidden_commitment",
      summary: customSummary.trim(),
      sourceClause: customSummary.trim(),
      forbiddenKeywords:
        keywords.length > 0 ? keywords : [customSummary.trim().toLowerCase()],
    });
    onRulesChange([...rules, newRule]);
    setCustomSummary("");
    setCustomKeywords("");
  }

  return (
    <section
      aria-label="Policy Uploader and Rules"
      className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/60 p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-sky-400" />
          <h2 className="text-base font-medium text-white">
            1. Written Policy &amp; Extracted Rules
          </h2>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700">
          <Upload className="h-3.5 w-3.5 text-sky-400" />
          <span>Upload .md / .txt</span>
          <input
            type="file"
            accept=".md,.txt,text/markdown,text/plain"
            className="sr-only"
            onChange={(e) => void handleFileUpload(e.target.files?.[0])}
          />
        </label>
      </div>

      <input
        type="text"
        aria-label="Policy title"
        value={policyTitle}
        onChange={(e) => onPolicyChange(e.target.value, policyText, rules)}
        placeholder="Policy name"
        className="w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs font-medium text-white focus:border-sky-500 focus:outline-none"
      />

      <textarea
        aria-label="Policy Markdown or plain text"
        value={policyText}
        onChange={(e) => handleTextChange(e.target.value)}
        rows={6}
        placeholder="Paste your Markdown or plain-text refund policy & TOS here..."
        className="w-full rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-slate-200 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
      />

      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>
            Extracted Rules ({rules.filter((r) => r.enabled).length} of{" "}
            {rules.length} active)
          </span>
        </div>

        <ul className="max-h-56 space-y-2 overflow-y-auto pr-1">
          {rules.map((rule) => (
            <li
              key={rule.id}
              className={`rounded-lg border p-2.5 text-xs ${
                rule.enabled
                  ? "border-slate-800 bg-slate-950/70"
                  : "border-slate-900 bg-slate-950/30 opacity-55"
              }`}
            >
              <div className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  aria-label={`Toggle rule ${rule.summary}`}
                  checked={rule.enabled}
                  onChange={() => toggleRule(rule.id)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-700 accent-sky-500"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] uppercase text-sky-300">
                      {rule.category}
                    </span>
                    <span className="font-medium text-slate-100">
                      {rule.summary}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Clause: {rule.sourceClause}
                  </p>
                </div>
                {rule.numericLimit !== undefined && (
                  <label className="flex shrink-0 items-center gap-1 text-[11px] text-slate-300">
                    <span>Cap:</span>
                    <input
                      type="number"
                      min={1}
                      aria-label={`Limit for ${rule.summary}`}
                      value={rule.numericLimit}
                      onChange={(e) => updateRuleLimit(rule.id, e.target.value)}
                      className="w-14 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-right font-mono text-xs text-white"
                    />
                    <span>{rule.unit}</span>
                  </label>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>

      <form
        onSubmit={handleAddCustomRule}
        className="space-y-2 rounded-lg border border-slate-800/80 bg-slate-950/50 p-3"
      >
        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
          <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
          <span>Add Custom Forbidden-Promise Rule</span>
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          <select
            aria-label="Custom rule category"
            value={customCategory}
            onChange={(e) =>
              setCustomCategory(e.target.value as PromiseCategory)
            }
            className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
          >
            <option value="refund">refund</option>
            <option value="discount">discount</option>
            <option value="sla">sla</option>
            <option value="warranty">warranty</option>
          </select>
          <input
            type="text"
            aria-label="Custom rule summary"
            value={customSummary}
            onChange={(e) => setCustomSummary(e.target.value)}
            placeholder="e.g., Never promise free hardware upgrades"
            className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white sm:col-span-2"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            aria-label="Trigger keywords comma-separated"
            value={customKeywords}
            onChange={(e) => setCustomKeywords(e.target.value)}
            placeholder="Trigger phrases (comma-separated, e.g. free upgrade, complimentary swap)"
            className="min-w-[200px] flex-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Rule
          </button>
        </div>
      </form>
    </section>
  );
}
