import { FileWarning } from "lucide-react";

export default function HomePage() {
  return (
    <main className="mx-auto max-w-5xl space-y-6 px-6 py-12">
      <div className="flex items-center gap-3">
        <FileWarning className="h-7 w-7 text-rose-400" />
        <h1 className="text-2xl font-semibold tracking-tight">PromiseGuard</h1>
      </div>
      <p className="text-sm text-slate-300">
        Upload your written refund/TOS policy and CSV or JSON AI support transcripts to surface
        hallucinated refunds, discounts, and SLA promises with exact quotes.
      </p>
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-5 text-sm text-slate-300">
        Starter workspace initialized. Follow the sequential GitHub Issues to build policy parsing,
        transcript ingestion, quote-level promise auditing, and report exports.
      </div>
    </main>
  );
}
