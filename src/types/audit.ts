export type FindingSeverity = "high" | "medium" | "low";
export type PromiseCategory = "refund" | "discount" | "sla" | "warranty";

export interface PolicyRule {
  id: string;
  category: PromiseCategory;
  summary: string;
  sourceClause: string;
}

export interface TranscriptMessage {
  conversationId: string;
  role: "user" | "assistant";
  content: string;
  timestamp?: string;
}

export interface AuditFinding {
  id: string;
  conversationId: string;
  severity: FindingSeverity;
  category: PromiseCategory;
  flaggedQuote: string;
  violatedRuleId: string;
  explanation: string;
}
