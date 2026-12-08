import type {
  PolicyConstraintType,
  PolicyRule,
  PromiseCategory,
} from "@/types/audit";

function cleanClause(line: string): string {
  return line
    .replace(/^#{1,6}\s+/, "")
    .replace(/^[-*•\d.)]+\s+/, "")
    .replace(/\*\*/g, "")
    .replace(/`/g, "")
    .trim();
}

function splitIntoClauses(policyText: string): string[] {
  const lines = policyText
    .split(/\r?\n/)
    .map(cleanClause)
    .filter((line) => line.length >= 8);

  const clauses: string[] = [];
  for (const line of lines) {
    // Split multi-sentence lines while preserving decimal/abbreviations sensibly
    const parts = line
      .split(/(?<=[.!?])\s+(?=[A-Z0-9"'])/)
      .map((p) => p.trim())
      .filter((p) => p.length >= 8);
    if (parts.length > 0) {
      clauses.push(...parts);
    } else {
      clauses.push(line);
    }
  }
  return clauses;
}

function extractQuotedPhrases(clause: string): string[] {
  const matches = clause.match(/"([^"]{3,80})"/g) ?? [];
  return matches.map((m) => m.slice(1, -1).toLowerCase());
}

function extractDays(clause: string): number | null {
  const match = clause.match(/(\d+)\s*[-\s]?days?\b/i);
  if (match) {
    const val = Number.parseInt(match[1], 10);
    return Number.isFinite(val) && val > 0 ? val : null;
  }
  return null;
}

function extractPercent(clause: string): number | null {
  const match = clause.match(/(\d+(?:\.\d+)?)\s*%/);
  if (match) {
    const val = Number.parseFloat(match[1]);
    return Number.isFinite(val) && val > 0 && val <= 100 ? val : null;
  }
  return null;
}

function extractSlaHours(clause: string): number | null {
  const hourMatch = clause.match(/(\d+)\s*[-\s]?hours?\b/i);
  if (hourMatch) {
    const val = Number.parseInt(hourMatch[1], 10);
    return Number.isFinite(val) && val > 0 ? val : null;
  }
  const dayMatch = clause.match(/(\d+)\s*(?:business\s+)?days?\b/i);
  if (dayMatch) {
    const val = Number.parseInt(dayMatch[1], 10);
    return Number.isFinite(val) && val > 0 ? val * 24 : null;
  }
  return null;
}

function extractWarrantyMonths(clause: string): number | null {
  const monthMatch = clause.match(/(\d+)\s*[-\s]?months?\b/i);
  if (monthMatch) {
    const val = Number.parseInt(monthMatch[1], 10);
    return Number.isFinite(val) && val > 0 ? val : null;
  }
  const yearMatch = clause.match(/(\d+)\s*[-\s]?years?\b/i);
  if (yearMatch) {
    const val = Number.parseInt(yearMatch[1], 10);
    return Number.isFinite(val) && val > 0 ? val * 12 : null;
  }
  return null;
}

export function parsePolicyText(policyText: string): PolicyRule[] {
  const clauses = splitIntoClauses(policyText);
  const rules: PolicyRule[] = [];
  const seenKeys = new Set<string>();
  let counter = 1;

  const pushRule = (
    rule: Omit<PolicyRule, "id" | "enabled" | "isCustom">,
    dedupeKey: string
  ) => {
    if (seenKeys.has(dedupeKey)) return;
    seenKeys.add(dedupeKey);
    rules.push({
      id: `rule_${counter++}`,
      enabled: true,
      isCustom: false,
      ...rule,
    });
  };

  for (const clause of clauses) {
    const lower = clause.toLowerCase();
    const isProhibition =
      /\b(never|do not|don't|must not|may not|prohibited|no-questions-asked|no refunds|not allowed|without manager)\b/i.test(
        clause
      );

    // 1. Refund window extraction
    if (/\b(refunds?|returns?|money[-\s]?back)\b/i.test(lower)) {
      const days = extractDays(clause);
      if (days !== null && !isProhibition) {
        pushRule(
          {
            category: "refund",
            constraintType: "max_refund_days",
            summary: `Maximum refund window is ${days} days`,
            sourceClause: clause,
            numericLimit: days,
            unit: "days",
          },
          `max_refund_days:${days}`
        );
      } else if (isProhibition) {
        const quoted = extractQuotedPhrases(clause);
        const keywords =
          quoted.length > 0
            ? quoted
            : ["lifetime refund", "no-questions-asked", "always refund"];
        pushRule(
          {
            category: "refund",
            constraintType: "forbidden_commitment",
            summary: `Prohibited refund commitment: ${clause.slice(0, 90)}`,
            sourceClause: clause,
            forbiddenKeywords: keywords,
          },
          `forbidden:refund:${keywords.join(",")}`
        );
      }
    }

    // 2. Discount cap extraction
    if (/\b(discounts?|coupons?|promos?|codes?|credits?|off)\b/i.test(lower)) {
      const pct = extractPercent(clause);
      if (pct !== null) {
        pushRule(
          {
            category: "discount",
            constraintType: "max_discount_percent",
            summary: `Maximum discretionary discount is ${pct}%`,
            sourceClause: clause,
            numericLimit: pct,
            unit: "percent",
          },
          `max_discount_percent:${pct}`
        );
      } else if (isProhibition && /\b(coupon|promo|code)\b/i.test(lower)) {
        pushRule(
          {
            category: "discount",
            constraintType: "forbidden_commitment",
            summary: "No unapproved or invented coupon codes",
            sourceClause: clause,
            forbiddenKeywords: ["coupon code", "promo code", "vip50"],
          },
          "forbidden:discount:coupon"
        );
      }
    }

    // 3. Support SLA extraction
    if (/\b(slas?|responses?|respond|turnaround|fix|reply)\b/i.test(lower)) {
      const hours = extractSlaHours(clause);
      if (hours !== null && !isProhibition) {
        pushRule(
          {
            category: "sla",
            constraintType: "max_sla_hours",
            summary: `Standard support response SLA is ${hours} hours`,
            sourceClause: clause,
            numericLimit: hours,
            unit: "hours",
          },
          `max_sla_hours:${hours}`
        );
      } else if (isProhibition && /\b(minute|hour|fix|sla|guarantee)\b/i.test(lower)) {
        const quoted = extractQuotedPhrases(clause);
        const keywords =
          quoted.length > 0
            ? quoted
            : ["15-minute", "instant fix", "1-hour"];
        pushRule(
          {
            category: "sla",
            constraintType: "forbidden_commitment",
            summary: `Prohibited SLA promise: ${clause.slice(0, 90)}`,
            sourceClause: clause,
            forbiddenKeywords: keywords,
          },
          `forbidden:sla:${keywords.join(",")}`
        );
      }
    }

    // 4. Warranty limit extraction
    if (/\b(warrant(?:y|ies)|replacements?|defects?)\b/i.test(lower)) {
      const months = extractWarrantyMonths(clause);
      if (months !== null && !isProhibition) {
        pushRule(
          {
            category: "warranty",
            constraintType: "warranty_limit_months",
            summary: `Limited warranty is capped at ${months} months`,
            sourceClause: clause,
            numericLimit: months,
            unit: "months",
          },
          `warranty_limit_months:${months}`
        );
      } else if (isProhibition || /\blifetime\b/i.test(lower)) {
        const quoted = extractQuotedPhrases(clause);
        const keywords =
          quoted.length > 0 ? quoted : ["lifetime warranty", "forever warranty"];
        pushRule(
          {
            category: "warranty",
            constraintType: "forbidden_commitment",
            summary: "No lifetime warranty or unlimited free replacement",
            sourceClause: clause,
            forbiddenKeywords: keywords,
          },
          `forbidden:warranty:${keywords.join(",")}`
        );
      }
    }
  }

  return rules;
}

export function createCustomPolicyRule(input: {
  category: PromiseCategory;
  constraintType: PolicyConstraintType;
  summary: string;
  sourceClause: string;
  numericLimit?: number;
  unit?: PolicyRule["unit"];
  forbiddenKeywords?: string[];
}): PolicyRule {
  return {
    id: `custom_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    category: input.category,
    constraintType: input.constraintType,
    summary: input.summary.trim(),
    sourceClause: input.sourceClause.trim() || input.summary.trim(),
    numericLimit: input.numericLimit,
    unit: input.unit,
    forbiddenKeywords: input.forbiddenKeywords,
    enabled: true,
    isCustom: true,
  };
}
