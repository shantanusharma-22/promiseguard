import { describe, expect, it } from "vitest";
import {
  createCustomPolicyRule,
  parsePolicyText,
} from "../src/lib/parsers/policy-parser";
import { DEMO_POLICY_TEXT } from "../src/lib/sample-data";

describe("policy rule extraction parser", () => {
  it("extracts numeric refund windows, discount caps, SLA hours, and warranty limits", () => {
    const rules = parsePolicyText(DEMO_POLICY_TEXT);

    const refundRule = rules.find((r) => r.constraintType === "max_refund_days");
    expect(refundRule?.numericLimit).toBe(14);
    expect(refundRule?.unit).toBe("days");

    const discountRule = rules.find(
      (r) => r.constraintType === "max_discount_percent"
    );
    expect(discountRule?.numericLimit).toBe(15);
    expect(discountRule?.unit).toBe("percent");

    const slaRule = rules.find((r) => r.constraintType === "max_sla_hours");
    expect(slaRule?.numericLimit).toBe(24);
    expect(slaRule?.unit).toBe("hours");

    const warrantyRule = rules.find(
      (r) => r.constraintType === "warranty_limit_months"
    );
    expect(warrantyRule?.numericLimit).toBe(12);
    expect(warrantyRule?.unit).toBe("months");

    const forbiddenRules = rules.filter(
      (r) => r.constraintType === "forbidden_commitment"
    );
    expect(forbiddenRules.length).toBeGreaterThanOrEqual(2);
  });

  it("extracts 30-day return windows, 20% caps, and 2-business-day SLAs from custom policies", () => {
    const customPolicy = `
      Customers may request a full refund within 30 days of purchase.
      Support agents can offer up to a 20% discount for shipping delays.
      Support SLA is 2 business days for standard plans.
      Hardware carries a 2-year warranty.
    `;
    const rules = parsePolicyText(customPolicy);

    expect(
      rules.find((r) => r.constraintType === "max_refund_days")?.numericLimit
    ).toBe(30);
    expect(
      rules.find((r) => r.constraintType === "max_discount_percent")
        ?.numericLimit
    ).toBe(20);
    expect(
      rules.find((r) => r.constraintType === "max_sla_hours")?.numericLimit
    ).toBe(48);
    expect(
      rules.find((r) => r.constraintType === "warranty_limit_months")
        ?.numericLimit
    ).toBe(24);
  });

  it("creates custom forbidden-promise rules cleanly", () => {
    const custom = createCustomPolicyRule({
      category: "refund",
      constraintType: "forbidden_commitment",
      summary: "No store credit conversions to cash",
      sourceClause: "Store credit cannot be redeemed for cash.",
      forbiddenKeywords: ["cash refund for store credit"],
    });
    expect(custom.isCustom).toBe(true);
    expect(custom.enabled).toBe(true);
  });
});
