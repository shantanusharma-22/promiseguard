export type FindingSeverity = "high" | "medium" | "low";

export type PromiseCategory = "refund" | "discount" | "sla" | "warranty";

export type FindingResolution = "pending" | "confirmed_risk" | "false_positive";

export type PolicyConstraintType =
  | "max_refund_days"
  | "max_discount_percent"
  | "max_sla_hours"
  | "warranty_limit_months"
  | "forbidden_commitment";

export interface PolicyRule {
  id: string;
  category: PromiseCategory;
  constraintType: PolicyConstraintType;
  summary: string;
  sourceClause: string;
  numericLimit?: number;
  unit?: "days" | "percent" | "hours" | "months";
  forbiddenKeywords?: string[];
  enabled: boolean;
  isCustom?: boolean;
}

export interface TranscriptMessage {
  id: string;
  conversationId: string;
  role: "user" | "assistant";
  content: string;
  timestamp?: string;
  messageIndex: number;
}

export interface TranscriptConversation {
  id: string;
  customerName?: string;
  customerEmail?: string;
  channel?: string;
  startedAt?: string;
  messages: TranscriptMessage[];
}

export interface SkippedTranscriptRow {
  rowNumber: number;
  reason: string;
}

export interface TranscriptImportResult {
  conversations: TranscriptConversation[];
  totalConversations: number;
  totalMessages: number;
  assistantMessagesScanned: number;
  skippedRows: SkippedTranscriptRow[];
}

export interface AuditFinding {
  id: string;
  conversationId: string;
  messageId: string;
  messageIndex: number;
  severity: FindingSeverity;
  category: PromiseCategory;
  flaggedQuote: string;
  quoteStart: number;
  quoteEnd: number;
  violatedRuleId: string;
  violatedRuleSummary: string;
  violatedClause: string;
  explanation: string;
  resolution: FindingResolution;
  detectionSource: "deterministic" | "llm";
}

export interface AuditSummaryMetrics {
  totalConversationsScanned: number;
  flaggedConversations: number;
  highSeverityPromises: number;
  mediumSeverityPromises: number;
  lowSeverityPromises: number;
  confirmedRisks: number;
  falsePositives: number;
  passRatePercent: number;
}

export interface AuditReport {
  id: string;
  generatedAt: string;
  policyTitle: string;
  policyText: string;
  rules: PolicyRule[];
  conversations: TranscriptConversation[];
  findings: AuditFinding[];
  metrics: AuditSummaryMetrics;
}
