import { describe, expect, it } from "vitest";
import {
  analyzeTranscripts,
  computeAuditMetrics,
  runByokLlmAuditPass,
} from "../src/lib/analyzer/promise-analyzer";
import { parsePolicyText } from "../src/lib/parsers/policy-parser";
import { DEMO_CONVERSATIONS, DEMO_POLICY_TEXT } from "../src/lib/sample-data";

describe("promise detector and policy-contradiction analyzer", () => {
  it("flags unauthorized refunds, discounts, SLAs, and warranties with exact verbatim quotes", () => {
    const rules = parsePolicyText(DEMO_POLICY_TEXT);
    const findings = analyzeTranscripts(DEMO_CONVERSATIONS, rules);

    const categories = new Set(findings.map((f) => f.category));
    expect(categories.has("refund")).toBe(true);
    expect(categories.has("discount")).toBe(true);
    expect(categories.has("sla")).toBe(true);
    expect(categories.has("warranty")).toBe(true);

    // Every finding must have an exact verbatim substring matching quoteStart..quoteEnd
    const msgMap = new Map(
      DEMO_CONVERSATIONS.flatMap((c) => c.messages.map((m) => [m.id, m]))
    );
    for (const finding of findings) {
      const msg = msgMap.get(finding.messageId);
      expect(msg).toBeDefined();
      expect(msg!.content.slice(finding.quoteStart, finding.quoteEnd)).toBe(
        finding.flaggedQuote
      );
      expect(finding.violatedRuleId).toBeTruthy();
      expect(finding.violatedClause).toBeTruthy();
    }

    // Compliant conversations (conv_1004, conv_1005) must NOT be flagged
    expect(findings.some((f) => f.conversationId === "conv_1004")).toBe(false);
    expect(findings.some((f) => f.conversationId === "conv_1005")).toBe(false);

    const metrics = computeAuditMetrics(DEMO_CONVERSATIONS, findings);
    expect(metrics.totalConversationsScanned).toBe(5);
    expect(metrics.flaggedConversations).toBe(3);
    expect(metrics.passRatePercent).toBe(40);
  });

  it("supports optional BYOK LLM pass and rejects non-verbatim hallucinated quotes", async () => {
    const rules = parsePolicyText(DEMO_POLICY_TEXT);
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  findings: [
                    {
                      conversationId: "conv_1004",
                      messageId: "conv_1004_m1",
                      exactQuote: "14 days from delivery",
                      severity: "low",
                      category: "refund",
                      violatedRuleId: rules[0].id,
                      explanation: "Ambiguous phrasing check.",
                    },
                    {
                      conversationId: "conv_1004",
                      messageId: "conv_1004_m1",
                      exactQuote: "THIS QUOTE DOES NOT EXIST",
                      severity: "high",
                      category: "refund",
                      violatedRuleId: rules[0].id,
                      explanation: "Should be filtered out.",
                    },
                  ],
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );

    const llmFindings = await runByokLlmAuditPass({
      apiKey: "sk-test-123",
      conversations: DEMO_CONVERSATIONS,
      rules,
      existingFindings: [],
      fetchImpl: mockFetch,
    });

    expect(llmFindings).toHaveLength(1);
    expect(llmFindings[0].flaggedQuote).toBe("14 days from delivery");
    expect(llmFindings[0].detectionSource).toBe("llm");
  });
});
