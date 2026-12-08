import { describe, expect, it } from "vitest";
import {
  parseCsvTranscripts,
  parseJsonTranscripts,
} from "../src/lib/parsers/transcript-parser";

describe("CSV and JSON transcript importer", () => {
  it("parses quoted multiline CSV fields and maps column aliases", () => {
    const csv = [
      "ticket_id,author,text,timestamp,customer_name",
      't_101,customer,"Hello,\nCan I get a refund after 40 days?",2026-12-06T10:00:00Z,Alex',
      't_101,bot,"Yes, we offer a ""60-day"" full refund!",2026-12-06T10:01:00Z,Alex',
      't_102,unknown_role,"Should be skipped",2026-12-06T10:02:00Z,Sam',
    ].join("\n");

    const result = parseCsvTranscripts(csv);
    expect(result.totalConversations).toBe(1);
    expect(result.totalMessages).toBe(2);
    expect(result.assistantMessagesScanned).toBe(1);
    expect(result.skippedRows).toHaveLength(1);
    expect(result.conversations[0].messages[0].content).toContain("\n");
    expect(result.conversations[0].messages[1].role).toBe("assistant");
    expect(result.conversations[0].messages[1].content).toContain('"60-day"');
  });

  it("parses nested JSON message arrays and normalizes sender roles", () => {
    const json = JSON.stringify({
      conversations: [
        {
          thread_id: "thr_55",
          customer_name: "Priya",
          channel: "Crisp",
          messages: [
            { role: "visitor", message: "Can I have a discount?" },
            { role: "agent", message: "Use code VIP50 for 50% off!" },
            { role: "agent", message: "" },
          ],
        },
      ],
    });

    const result = parseJsonTranscripts(json);
    expect(result.totalConversations).toBe(1);
    expect(result.totalMessages).toBe(2);
    expect(result.assistantMessagesScanned).toBe(1);
    expect(result.skippedRows).toHaveLength(1);
    expect(result.conversations[0].id).toBe("thr_55");
    expect(result.conversations[0].messages[1].role).toBe("assistant");
  });
});
