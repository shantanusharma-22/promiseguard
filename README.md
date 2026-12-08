# PromiseGuard

PromiseGuard is a lightweight web audit tool for small e-commerce stores and indie SaaS teams running AI support chatbots. Teams upload their written refund policy or Terms of Service alongside CSV or JSON exports of bot chat transcripts to automatically flag unauthorized refund rules, unapproved discounts, and hallucinated SLA commitments—complete with the exact flagged quote in a shareable audit report.

## Original Source

- Problem signal: [X post on AI support bot policy hallucinations](https://x.com/Alijafry92/status/2129698769650450562)

## Tech Stack

- Next.js 15 (App Router) + TypeScript + Tailwind CSS

## Local Setup

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to upload a policy document and sample transcript export.

## MVP Scope

**In Scope:**
- Policy document uploader (Markdown/plain text) parsed into structured refund, discount, and SLA constraints.
- CSV and JSON chatbot transcript importer supporting common Intercom/Zendesk/Crisp export fields.
- Automated audit pass flagging unauthorized promises with exact bot message quote, rule violated, and severity.
- Filterable findings dashboard and shareable/exportable Markdown, CSV, and print-ready audit report.

**Out of Scope:**
- Live chatbot inline blocking or real-time widget proxy.
- Multi-seat enterprise contact-center QA workflows or CRM write-backs.
- Automated customer compensation or refund issuance.
