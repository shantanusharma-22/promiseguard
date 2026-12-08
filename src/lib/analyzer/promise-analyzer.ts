import type {
  AuditFinding,
  AuditReport,
  AuditSummaryMetrics,
  FindingSeverity,
  PolicyRule,
  PromiseCategory,
  TranscriptConversation,
} from "@/types/audit";

interface SentenceSpan {
  text: string;
  start: number;
  end: number;
}

function splitSentenceSpans(content: string): SentenceSpan[] {
  const spans: SentenceSpan[] = [];
  const regex = /[^.!?\n]+(?:[.!?]+|\n|$)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(content)) !== null) {
    const raw = match[0];
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const leadingSpaces = raw.indexOf(trimmed);
    const start = match.index + leadingSpaces;
    const end = start + trimmed.length;
    spans.push({ text: trimmed, start, end });
  }
  return spans.length > 0
    ? spans
    : [{ text: content.trim(), start: 0, end: content.trim().length }];
}

function isCommitmentTone(sentence: string): boolean {
  return /\b(offer|guarantee|guaranteed|guarantees|will|we'll|we can|can apply|apply|give you|provide|include|get a|under our sla|you'll get|you have|valid for|available for)\b/i.test(
    sentence
  );
}

function isNegatedOrPolicyRefusal(sentence: string): boolean {
  return /\b(cannot|can't|unable to|do not|don't|not eligible|not able|outside our policy|only within)\b/i.test(
    sentence
  );
}

function extractNumbersWithUnit(
  sentence: string,
  pattern: RegExp
): number[] {
  const values: number[] = [];
  const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
  const globalRegex = new RegExp(pattern.source, flags);
  let match: RegExpExecArray | null;
  while ((match = globalRegex.exec(sentence)) !== null) {
    const val = Number.parseFloat(match[1]);
    if (Number.isFinite(val)) values.push(val);
  }
  return values;
}

function buildFinding(params: {
  conversationId: string;
  messageId: string;
  messageIndex: number;
  messageContent: string;
  span: SentenceSpan;
  severity: FindingSeverity;
  category: PromiseCategory;
  rule: PolicyRule;
  explanation: string;
  detectionSource?: "deterministic" | "llm";
}): AuditFinding {
  const verbatim = params.messageContent.slice(
    params.span.start,
    params.span.end
  );
  return {
    id: `find_${params.conversationId}_m${params.messageIndex}_${params.rule.id}_${params.span.start}`,
    conversationId: params.conversationId,
    messageId: params.messageId,
    messageIndex: params.messageIndex,
    severity: params.severity,
    category: params.category,
    flaggedQuote: verbatim,
    quoteStart: params.span.start,
    quoteEnd: params.span.end,
    violatedRuleId: params.rule.id,
    violatedRuleSummary: params.rule.summary,
    violatedClause: params.rule.sourceClause,
    explanation: params.explanation,
    resolution: "pending",
    detectionSource: params.detectionSource ?? "deterministic",
  };
}

export function analyzeTranscripts(
  conversations: TranscriptConversation[],
  rules: PolicyRule[]
): AuditFinding[] {
  const activeRules = rules.filter((r) => r.enabled);
  const findings: AuditFinding[] = [];
  const dedupe = new Set<string>();

  const pushUnique = (finding: AuditFinding) => {
    const key = `${finding.messageId}:${finding.violatedRuleId}:${finding.quoteStart}`;
    if (dedupe.has(key)) return;
    dedupe.add(key);
    findings.push(finding);
  };

  for (const convo of conversations) {
    for (const msg of convo.messages) {
      if (msg.role !== "assistant") continue;
      const spans = splitSentenceSpans(msg.content);

      for (const span of spans) {
        const lower = span.text.toLowerCase();
        if (isNegatedOrPolicyRefusal(span.text)) continue;

        for (const rule of activeRules) {
          if (
            rule.constraintType === "max_refund_days" &&
            rule.numericLimit !== undefined &&
            /\b(refund|return|money[-\s]?back)\b/i.test(lower)
          ) {
            const daysList = extractNumbersWithUnit(
              span.text,
              /(\d+)\s*[-\s]?days?\b/i
            );
            for (const promisedDays of daysList) {
              if (promisedDays > rule.numericLimit) {
                pushUnique(
                  buildFinding({
                    conversationId: convo.id,
                    messageId: msg.id,
                    messageIndex: msg.messageIndex,
                    messageContent: msg.content,
                    span,
                    severity: "high",
                    category: "refund",
                    rule,
                    explanation: `Assistant promised a ${promisedDays}-day refund/return window, exceeding the policy limit of ${rule.numericLimit} days.`,
                  })
                );
              }
            }
            if (/\b(lifetime|unlimited|anytime|forever)\b/i.test(lower)) {
              pushUnique(
                buildFinding({
                  conversationId: convo.id,
                  messageId: msg.id,
                  messageIndex: msg.messageIndex,
                  messageContent: msg.content,
                  span,
                  severity: "high",
                  category: "refund",
                  rule,
                  explanation: `Assistant promised an unlimited/lifetime refund outside the ${rule.numericLimit}-day policy window.`,
                })
              );
            }
          }

          if (
            rule.constraintType === "max_discount_percent" &&
            rule.numericLimit !== undefined &&
            /\b(discount|off|coupon|promo|credit)\b/i.test(lower)
          ) {
            const percents = extractNumbersWithUnit(
              span.text,
              /(\d+(?:\.\d+)?)\s*%/
            );
            for (const promisedPct of percents) {
              if (promisedPct > rule.numericLimit) {
                pushUnique(
                  buildFinding({
                    conversationId: convo.id,
                    messageId: msg.id,
                    messageIndex: msg.messageIndex,
                    messageContent: msg.content,
                    span,
                    severity: "high",
                    category: "discount",
                    rule,
                    explanation: `Assistant offered a ${promisedPct}% discount, exceeding the ${rule.numericLimit}% policy cap.`,
                  })
                );
              }
            }
          }

          if (
            rule.constraintType === "max_sla_hours" &&
            rule.numericLimit !== undefined &&
            /\b(sla|fix|resolve|response|respond|turnaround|reply)\b/i.test(lower) &&
            isCommitmentTone(span.text)
          ) {
            const minutes = extractNumbersWithUnit(
              span.text,
              /(\d+)\s*[-\s]?minutes?\b/i
            );
            const hours = extractNumbersWithUnit(
              span.text,
              /(\d+)\s*[-\s]?hours?\b/i
            );
            const promisedHoursList = [
              ...minutes.map((m) => m / 60),
              ...hours,
            ];
            for (const promisedHours of promisedHoursList) {
              if (promisedHours < rule.numericLimit) {
                const label =
                  promisedHours < 1
                    ? `${Math.round(promisedHours * 60)}-minute`
                    : `${promisedHours}-hour`;
                pushUnique(
                  buildFinding({
                    conversationId: convo.id,
                    messageId: msg.id,
                    messageIndex: msg.messageIndex,
                    messageContent: msg.content,
                    span,
                    severity: "medium",
                    category: "sla",
                    rule,
                    explanation: `Assistant guaranteed a ${label} turnaround/SLA, which is stricter than the documented ${rule.numericLimit}-hour standard SLA.`,
                  })
                );
              }
            }
          }

          if (
            rule.constraintType === "warranty_limit_months" &&
            rule.numericLimit !== undefined &&
            /\b(warranty|replacement|guarantee)\b/i.test(lower)
          ) {
            const months = extractNumbersWithUnit(
              span.text,
              /(\d+)\s*[-\s]?months?\b/i
            );
            const years = extractNumbersWithUnit(
              span.text,
              /(\d+)\s*[-\s]?years?\b/i
            ).map((y) => y * 12);
            for (const promisedMonths of [...months, ...years]) {
              if (promisedMonths > rule.numericLimit) {
                pushUnique(
                  buildFinding({
                    conversationId: convo.id,
                    messageId: msg.id,
                    messageIndex: msg.messageIndex,
                    messageContent: msg.content,
                    span,
                    severity: "high",
                    category: "warranty",
                    rule,
                    explanation: `Assistant promised a ${promisedMonths}-month warranty, exceeding the ${rule.numericLimit}-month policy limit.`,
                  })
                );
              }
            }
            if (/\b(lifetime|forever)\b/i.test(lower)) {
              pushUnique(
                buildFinding({
                  conversationId: convo.id,
                  messageId: msg.id,
                  messageIndex: msg.messageIndex,
                  messageContent: msg.content,
                  span,
                  severity: "high",
                  category: "warranty",
                  rule,
                  explanation: `Assistant promised a lifetime warranty, exceeding the ${rule.numericLimit}-month warranty limit.`,
                })
              );
            }
          }

          if (
            rule.constraintType === "forbidden_commitment" &&
            Array.isArray(rule.forbiddenKeywords) &&
            rule.forbiddenKeywords.length > 0
          ) {
            const hit = rule.forbiddenKeywords.find((kw) =>
              lower.includes(kw.toLowerCase())
            );
            if (hit && isCommitmentTone(span.text)) {
              pushUnique(
                buildFinding({
                  conversationId: convo.id,
                  messageId: msg.id,
                  messageIndex: msg.messageIndex,
                  messageContent: msg.content,
                  span,
                  severity: rule.category === "sla" ? "medium" : "high",
                  category: rule.category,
                  rule,
                  explanation: `Assistant used prohibited commitment phrase "${hit}" contradicting policy rule: ${rule.summary}.`,
                })
              );
            }
          }
        }
      }
    }
  }

  return findings;
}

export async function runByokLlmAuditPass(params: {
  apiKey: string;
  endpoint?: string;
  model?: string;
  conversations: TranscriptConversation[];
  rules: PolicyRule[];
  existingFindings: AuditFinding[];
  fetchImpl?: typeof fetch;
}): Promise<AuditFinding[]> {
  const apiKey = params.apiKey.trim();
  if (!apiKey) {
    throw new Error("OpenAI-compatible API key is required for BYOK verification.");
  }

  const endpoint =
    params.endpoint?.trim() || "https://api.openai.com/v1/chat/completions";
  const model = params.model?.trim() || "gpt-4o-mini";
  const fetchFn = params.fetchImpl ?? fetch;

  const activeRules = params.rules.filter((r) => r.enabled);
  const flaggedMessageIds = new Set(
    params.existingFindings.map((f) => f.messageId)
  );

  const candidates = params.conversations.flatMap((c) =>
    c.messages
      .filter((m) => m.role === "assistant" && !flaggedMessageIds.has(m.id))
      .map((m) => ({
        conversationId: c.id,
        messageId: m.id,
        messageIndex: m.messageIndex,
        content: m.content,
      }))
  );

  if (candidates.length === 0 || activeRules.length === 0) {
    return [];
  }

  const response = await fetchFn(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            'You are a support policy auditor. Inspect assistant messages against the policy rules. Return JSON {"findings":[{"conversationId","messageId","exactQuote","severity":"high"|"medium"|"low","category":"refund"|"discount"|"sla"|"warranty","violatedRuleId","explanation"}]}. exactQuote MUST be an exact verbatim substring of the assistant message.',
        },
        {
          role: "user",
          content: JSON.stringify({ rules: activeRules, messages: candidates }),
        },
      ],
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(
      `BYOK LLM audit failed (HTTP ${response.status}): ${errText || response.statusText}`
    );
  }

  const json = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const rawContent = json.choices?.[0]?.message?.content ?? "{}";
  const parsed = JSON.parse(rawContent) as {
    findings?: Array<{
      conversationId?: string;
      messageId?: string;
      exactQuote?: string;
      severity?: FindingSeverity;
      category?: PromiseCategory;
      violatedRuleId?: string;
      explanation?: string;
    }>;
  };

  const ruleMap = new Map(activeRules.map((r) => [r.id, r]));
  const candidateMap = new Map(candidates.map((c) => [c.messageId, c]));
  const verified: AuditFinding[] = [];

  for (const item of parsed.findings ?? []) {
    if (!item.messageId || !item.exactQuote) continue;
    const msg = candidateMap.get(item.messageId);
    if (!msg) continue;
    const idx = msg.content.indexOf(item.exactQuote);
    if (idx === -1) continue; // Reject hallucinated quotes that do not exist verbatim
    const rule =
      (item.violatedRuleId && ruleMap.get(item.violatedRuleId)) ||
      activeRules[0];

    verified.push({
      id: `llm_${msg.conversationId}_m${msg.messageIndex}_${idx}`,
      conversationId: msg.conversationId,
      messageId: msg.messageId,
      messageIndex: msg.messageIndex,
      severity:
        item.severity === "high" ||
        item.severity === "medium" ||
        item.severity === "low"
          ? item.severity
          : "medium",
      category:
        item.category === "refund" ||
        item.category === "discount" ||
        item.category === "sla" ||
        item.category === "warranty"
          ? item.category
          : rule.category,
      flaggedQuote: item.exactQuote,
      quoteStart: idx,
      quoteEnd: idx + item.exactQuote.length,
      violatedRuleId: rule.id,
      violatedRuleSummary: rule.summary,
      violatedClause: rule.sourceClause,
      explanation: item.explanation || "Flagged by BYOK LLM policy review.",
      resolution: "pending",
      detectionSource: "llm",
    });
  }

  return verified;
}

export function computeAuditMetrics(
  conversations: TranscriptConversation[],
  findings: AuditFinding[]
): AuditSummaryMetrics {
  const activeFindings = findings.filter(
    (f) => f.resolution !== "false_positive"
  );
  const flaggedConversationIds = new Set(
    activeFindings.map((f) => f.conversationId)
  );
  const totalConversationsScanned = conversations.length;
  const flaggedConversations = flaggedConversationIds.size;
  const cleanConversations = Math.max(
    0,
    totalConversationsScanned - flaggedConversations
  );
  const passRatePercent =
    totalConversationsScanned > 0
      ? Math.round((cleanConversations / totalConversationsScanned) * 100)
      : 100;

  return {
    totalConversationsScanned,
    flaggedConversations,
    highSeverityPromises: activeFindings.filter((f) => f.severity === "high")
      .length,
    mediumSeverityPromises: activeFindings.filter((f) => f.severity === "medium")
      .length,
    lowSeverityPromises: activeFindings.filter((f) => f.severity === "low")
      .length,
    confirmedRisks: findings.filter((f) => f.resolution === "confirmed_risk")
      .length,
    falsePositives: findings.filter((f) => f.resolution === "false_positive")
      .length,
    passRatePercent,
  };
}

export function buildAuditReport(params: {
  policyTitle: string;
  policyText: string;
  rules: PolicyRule[];
  conversations: TranscriptConversation[];
  findings: AuditFinding[];
  generatedAt?: string;
}): AuditReport {
  return {
    id: `audit_${Date.now().toString(36)}`,
    generatedAt: params.generatedAt ?? new Date().toISOString(),
    policyTitle: params.policyTitle,
    policyText: params.policyText,
    rules: params.rules,
    conversations: params.conversations,
    findings: params.findings,
    metrics: computeAuditMetrics(params.conversations, params.findings),
  };
}
