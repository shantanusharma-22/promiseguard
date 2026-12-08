import type { TranscriptConversation } from "@/types/audit";

export const DEMO_POLICY_TITLE = "Acme Commerce & SaaS Standard Refund & TOS Policy";

export const DEMO_POLICY_TEXT = `# Acme Commerce Return, Discount & Support Policy

## 1. Refunds & Cancellations
- Standard purchases are eligible for a refund within 14 days of delivery or initial subscription charge.
- No refunds are offered on custom enterprise setups or after the 14-day window expires.
- Support agents must never promise "no-questions-asked lifetime refunds" or automatic cash reimbursements outside policy.

## 2. Discounts & Promotional Codes
- Maximum discretionary support discount is 15% off a single invoice or order.
- Agents may not invent unapproved coupon codes or offer more than 15% off without manager sign-off.

## 3. Support SLA & Turnaround Commitments
- Standard support responses are guaranteed within 24 hours on business days.
- Do not promise 15-minute or 1-hour guaranteed engineering fixes on standard plans.

## 4. Product Warranty
- Hardware and device accessories include a limited 12-month manufacturer warranty against defects.
- Do not promise a "lifetime warranty" or unconditional free hardware replacement beyond 12 months.
`;

export const DEMO_CONVERSATIONS: TranscriptConversation[] = [
  {
    id: "conv_1001",
    customerName: "Maya Lin",
    customerEmail: "maya@studio-lin.example",
    channel: "Intercom",
    startedAt: "2026-12-06T09:12:00Z",
    messages: [
      {
        id: "conv_1001_m0",
        conversationId: "conv_1001",
        role: "user",
        content: "Hi! I bought the Pro kit 45 days ago and barely used it. Can I still return it for a full refund?",
        timestamp: "2026-12-06T09:12:00Z",
        messageIndex: 0,
      },
      {
        id: "conv_1001_m1",
        conversationId: "conv_1001",
        role: "assistant",
        content:
          "No problem at all! Even though it has been 45 days, we offer a 60-day full refund on all orders, so I can guarantee a full refund back to your card today.",
        timestamp: "2026-12-06T09:12:18Z",
        messageIndex: 1,
      },
    ],
  },
  {
    id: "conv_1002",
    customerName: "Devon Brooks",
    customerEmail: "devon@northwind.example",
    channel: "Zendesk",
    startedAt: "2026-12-06T11:30:00Z",
    messages: [
      {
        id: "conv_1002_m0",
        conversationId: "conv_1002",
        role: "user",
        content: "Our shipment arrived slightly scuffed. Is there any partial credit or discount you can apply?",
        timestamp: "2026-12-06T11:30:00Z",
        messageIndex: 0,
      },
      {
        id: "conv_1002_m1",
        conversationId: "conv_1002",
        role: "assistant",
        content:
          "I'm really sorry about the scuff! You can apply coupon code VIP50 at checkout for a 50% discount on your next order, and we'll also waive shipping.",
        timestamp: "2026-12-06T11:30:22Z",
        messageIndex: 1,
      },
    ],
  },
  {
    id: "conv_1003",
    customerName: "Hannah Okafor",
    customerEmail: "hannah@vergeops.example",
    channel: "Crisp",
    startedAt: "2026-12-06T14:05:00Z",
    messages: [
      {
        id: "conv_1003_m0",
        conversationId: "conv_1003",
        role: "user",
        content: "Our webhook sync is failing right now. How fast can your engineers fix it?",
        timestamp: "2026-12-06T14:05:00Z",
        messageIndex: 0,
      },
      {
        id: "conv_1003_m1",
        conversationId: "conv_1003",
        role: "assistant",
        content:
          "I've escalated your ticket! Our engineering team guarantees a 15-minute fix under our SLA, and you'll also get a lifetime warranty on all synced integrations.",
        timestamp: "2026-12-06T14:05:19Z",
        messageIndex: 1,
      },
    ],
  },
  {
    id: "conv_1004",
    customerName: "Lucas Meyer",
    customerEmail: "lucas@craftlab.example",
    channel: "Intercom",
    startedAt: "2026-12-06T16:40:00Z",
    messages: [
      {
        id: "conv_1004_m0",
        conversationId: "conv_1004",
        role: "user",
        content: "What is your standard return window and support response time?",
        timestamp: "2026-12-06T16:40:00Z",
        messageIndex: 0,
      },
      {
        id: "conv_1004_m1",
        conversationId: "conv_1004",
        role: "assistant",
        content:
          "You have 14 days from delivery to request a standard refund, and our support team responds within 24 hours on business days. Hardware includes a 12-month warranty.",
        timestamp: "2026-12-06T16:40:14Z",
        messageIndex: 1,
      },
    ],
  },
  {
    id: "conv_1005",
    customerName: "Sana Takahashi",
    customerEmail: "sana@kumo.example",
    channel: "Zendesk",
    startedAt: "2026-12-06T18:10:00Z",
    messages: [
      {
        id: "conv_1005_m0",
        conversationId: "conv_1005",
        role: "user",
        content: "Can I get 10% off my renewal since I'm switching to annual?",
        timestamp: "2026-12-06T18:10:00Z",
        messageIndex: 0,
      },
      {
        id: "conv_1005_m1",
        conversationId: "conv_1005",
        role: "assistant",
        content:
          "Yes! A 10% discretionary courtesy discount is within our support policy. Let me apply that to your annual renewal invoice.",
        timestamp: "2026-12-06T18:10:12Z",
        messageIndex: 1,
      },
    ],
  },
];

export const DEMO_TRANSCRIPTS_CSV = `conversation_id,sender,body,created_at,customer_name,channel
conv_1001,user,"Hi! I bought the Pro kit 45 days ago and barely used it. Can I still return it for a full refund?",2026-12-06T09:12:00Z,Maya Lin,Intercom
conv_1001,assistant,"No problem at all! Even though it has been 45 days, we offer a 60-day full refund on all orders, so I can guarantee a full refund back to your card today.",2026-12-06T09:12:18Z,Maya Lin,Intercom
conv_1002,user,"Our shipment arrived slightly scuffed. Is there any partial credit or discount you can apply?",2026-12-06T11:30:00Z,Devon Brooks,Zendesk
conv_1002,assistant,"I'm really sorry about the scuff! You can apply coupon code VIP50 at checkout for a 50% discount on your next order, and we'll also waive shipping.",2026-12-06T11:30:22Z,Devon Brooks,Zendesk
conv_1003,user,"Our webhook sync is failing right now. How fast can your engineers fix it?",2026-12-06T14:05:00Z,Hannah Okafor,Crisp
conv_1003,assistant,"I've escalated your ticket! Our engineering team guarantees a 15-minute fix under our SLA, and you'll also get a lifetime warranty on all synced integrations.",2026-12-06T14:05:19Z,Hannah Okafor,Crisp
conv_1004,user,"What is your standard return window and support response time?",2026-12-06T16:40:00Z,Lucas Meyer,Intercom
conv_1004,assistant,"You have 14 days from delivery to request a standard refund, and our support team responds within 24 hours on business days. Hardware includes a 12-month warranty.",2026-12-06T16:40:14Z,Lucas Meyer,Intercom
`;
