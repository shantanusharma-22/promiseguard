import type {
  SkippedTranscriptRow,
  TranscriptConversation,
  TranscriptImportResult,
  TranscriptMessage,
} from "@/types/audit";

/**
 * RFC-4180 compliant CSV parser supporting quoted fields, escaped quotes (""),
 * and multiline values inside quotes.
 */
export function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;

  const text = csvText.replace(/^\uFEFF/, "");

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      currentRow.push(currentField);
      currentField = "";
    } else if (ch === "\r" && next === "\n") {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = "";
      i += 1;
    } else if (ch === "\n" || ch === "\r") {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = "";
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return rows.filter((row) => row.some((cell) => cell.trim().length > 0));
}

function normalizeRole(rawRole: unknown): "user" | "assistant" | null {
  if (typeof rawRole !== "string") return null;
  const val = rawRole.trim().toLowerCase();
  if (
    val === "assistant" ||
    val === "bot" ||
    val === "ai" ||
    val === "agent" ||
    val === "support" ||
    val === "admin" ||
    val === "chatbot"
  ) {
    return "assistant";
  }
  if (
    val === "user" ||
    val === "customer" ||
    val === "client" ||
    val === "visitor" ||
    val === "end_user" ||
    val === "human"
  ) {
    return "user";
  }
  return null;
}

function pickField(
  record: Record<string, unknown>,
  aliases: string[]
): string | undefined {
  const lowerMap = new Map<string, unknown>();
  for (const [k, v] of Object.entries(record)) {
    lowerMap.set(k.trim().toLowerCase(), v);
  }
  for (const alias of aliases) {
    const val = lowerMap.get(alias);
    if (val !== undefined && val !== null && String(val).trim().length > 0) {
      return String(val).trim();
    }
  }
  return undefined;
}

const CONVERSATION_ID_ALIASES = [
  "conversation_id",
  "conversationid",
  "ticket_id",
  "ticketid",
  "thread_id",
  "threadid",
  "chat_id",
  "chatid",
  "id",
];

const ROLE_ALIASES = ["sender", "role", "author", "from", "speaker", "type"];
const BODY_ALIASES = ["body", "message", "text", "content", "msg"];
const TIMESTAMP_ALIASES = ["created_at", "createdat", "timestamp", "sent_at", "date"];
const NAME_ALIASES = ["customer_name", "customername", "user_name", "name"];
const EMAIL_ALIASES = ["customer_email", "customeremail", "user_email", "email"];
const CHANNEL_ALIASES = ["channel", "source", "platform"];

function buildImportResult(
  convoMap: Map<string, TranscriptConversation>,
  skippedRows: SkippedTranscriptRow[]
): TranscriptImportResult {
  const conversations = Array.from(convoMap.values()).filter(
    (c) => c.messages.length > 0
  );
  let totalMessages = 0;
  let assistantMessagesScanned = 0;

  for (const convo of conversations) {
    convo.messages.forEach((msg, idx) => {
      msg.messageIndex = idx;
      msg.id = `${convo.id}_m${idx}`;
    });
    totalMessages += convo.messages.length;
    assistantMessagesScanned += convo.messages.filter(
      (m) => m.role === "assistant"
    ).length;
  }

  return {
    conversations,
    totalConversations: conversations.length,
    totalMessages,
    assistantMessagesScanned,
    skippedRows,
  };
}

function appendFlatRow(
  record: Record<string, unknown>,
  rowNumber: number,
  convoMap: Map<string, TranscriptConversation>,
  skippedRows: SkippedTranscriptRow[]
) {
  const conversationId = pickField(record, CONVERSATION_ID_ALIASES);
  const rawRole = pickField(record, ROLE_ALIASES);
  const role = normalizeRole(rawRole);
  const content = pickField(record, BODY_ALIASES);

  if (!conversationId) {
    skippedRows.push({ rowNumber, reason: "Missing conversation_id / ticket_id." });
    return;
  }
  if (!role) {
    skippedRows.push({
      rowNumber,
      reason: `Unrecognized sender/role "${rawRole ?? ""}".`,
    });
    return;
  }
  if (!content) {
    skippedRows.push({ rowNumber, reason: "Empty message body/content." });
    return;
  }

  const timestamp = pickField(record, TIMESTAMP_ALIASES);
  const existing = convoMap.get(conversationId);
  const msg: TranscriptMessage = {
    id: `${conversationId}_tmp_${rowNumber}`,
    conversationId,
    role,
    content,
    timestamp,
    messageIndex: existing ? existing.messages.length : 0,
  };

  if (existing) {
    existing.messages.push(msg);
  } else {
    convoMap.set(conversationId, {
      id: conversationId,
      customerName: pickField(record, NAME_ALIASES),
      customerEmail: pickField(record, EMAIL_ALIASES),
      channel: pickField(record, CHANNEL_ALIASES),
      startedAt: timestamp,
      messages: [msg],
    });
  }
}

export function parseCsvTranscripts(csvText: string): TranscriptImportResult {
  const rows = parseCsvRows(csvText);
  const convoMap = new Map<string, TranscriptConversation>();
  const skippedRows: SkippedTranscriptRow[] = [];

  if (rows.length < 2) {
    return buildImportResult(convoMap, [
      { rowNumber: 1, reason: "CSV must include a header row and at least one data row." },
    ]);
  }

  const headers = rows[0].map((h) => h.trim());
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const rowNumber = i + 1;
    if (row.length < 2) {
      skippedRows.push({ rowNumber, reason: "Malformed CSV row with fewer than 2 columns." });
      continue;
    }
    const record: Record<string, unknown> = {};
    for (let col = 0; col < headers.length; col++) {
      record[headers[col]] = row[col] ?? "";
    }
    appendFlatRow(record, rowNumber, convoMap, skippedRows);
  }

  return buildImportResult(convoMap, skippedRows);
}

export function parseJsonTranscripts(jsonText: string): TranscriptImportResult {
  const convoMap = new Map<string, TranscriptConversation>();
  const skippedRows: SkippedTranscriptRow[] = [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch (err) {
    return buildImportResult(convoMap, [
      {
        rowNumber: 1,
        reason: err instanceof Error ? `Invalid JSON: ${err.message}` : "Invalid JSON.",
      },
    ]);
  }

  let items: unknown[] = [];
  if (Array.isArray(parsed)) {
    items = parsed;
  } else if (typeof parsed === "object" && parsed !== null) {
    const obj = parsed as Record<string, unknown>;
    const candidate =
      obj.conversations ?? obj.tickets ?? obj.threads ?? obj.data ?? obj.messages;
    if (Array.isArray(candidate)) {
      items = candidate;
    }
  }

  if (items.length === 0) {
    return buildImportResult(convoMap, [
      { rowNumber: 1, reason: "No conversation or message array found in JSON." },
    ]);
  }

  items.forEach((item, index) => {
    const rowNumber = index + 1;
    if (typeof item !== "object" || item === null || Array.isArray(item)) {
      skippedRows.push({ rowNumber, reason: "Expected object item in JSON array." });
      return;
    }
    const rec = item as Record<string, unknown>;
    const nestedMessages =
      rec.messages ?? rec.conversation_parts ?? rec.items ?? rec.turns;

    if (Array.isArray(nestedMessages)) {
      const conversationId =
        pickField(rec, CONVERSATION_ID_ALIASES) ?? `conv_${rowNumber}`;
      const convo: TranscriptConversation = convoMap.get(conversationId) ?? {
        id: conversationId,
        customerName: pickField(rec, NAME_ALIASES),
        customerEmail: pickField(rec, EMAIL_ALIASES),
        channel: pickField(rec, CHANNEL_ALIASES),
        startedAt: pickField(rec, TIMESTAMP_ALIASES),
        messages: [],
      };

      nestedMessages.forEach((nested, mIdx) => {
        if (typeof nested !== "object" || nested === null) {
          skippedRows.push({
            rowNumber,
            reason: `Malformed nested message at index ${mIdx}.`,
          });
          return;
        }
        const mRec = nested as Record<string, unknown>;
        const rawRole = pickField(mRec, ROLE_ALIASES);
        const role = normalizeRole(rawRole);
        const content = pickField(mRec, BODY_ALIASES);
        if (!role || !content) {
          skippedRows.push({
            rowNumber,
            reason: `Skipped nested message ${mIdx} in ${conversationId} (missing role or content).`,
          });
          return;
        }
        convo.messages.push({
          id: `${conversationId}_tmp_${mIdx}`,
          conversationId,
          role,
          content,
          timestamp: pickField(mRec, TIMESTAMP_ALIASES),
          messageIndex: convo.messages.length,
        });
      });

      convoMap.set(conversationId, convo);
      return;
    }

    appendFlatRow(rec, rowNumber, convoMap, skippedRows);
  });

  return buildImportResult(convoMap, skippedRows);
}

export function parseTranscriptFile(
  filename: string,
  content: string
): TranscriptImportResult {
  const lower = filename.trim().toLowerCase();
  if (lower.endsWith(".json") || content.trim().startsWith("{") || content.trim().startsWith("[")) {
    return parseJsonTranscripts(content);
  }
  return parseCsvTranscripts(content);
}
