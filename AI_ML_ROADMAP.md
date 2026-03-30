# LendAutomate — AI/ML Enhancement Roadmap

> Reference document. Updated as capabilities are built and shipped.

---

## Tier 1 — High Impact, Low Effort
*Can build with the existing `invokeLLM` helper. No new API keys required.*

- [ ] **1. AI Underwriting Assistant** ← *IN PROGRESS*
  Context-aware copilot on Deal/Loan pages. Knows the borrower's LTV, credit score, property type, loan purpose, and comparable deals. Answers underwriting questions and drafts conditional approval letters grounded in actual loan data.

- [ ] **2. Automated Deal Memo Generator**
  One-click generation of a full investment memo (property summary, borrower profile, risk factors, comparable transactions, recommended terms) formatted as a PDF ready for investor review. Saves 2–3 hours per deal.

- [ ] **3. Delinquency Risk Scoring**
  Nightly scoring model (rule-based + LLM) that assigns a risk score (1–10) to every active loan based on: DPD trend, payment consistency, LTV, loan age, and borrower history. Surfaces as a "Risk" column on the Loans list.

- [ ] **4. Collections Email Drafting**
  "Draft Notice" button in Collections that auto-writes delinquency notices, demand letters, and workout proposals — pre-filled with borrower name, loan number, amount owed, and due date — in a professional legal tone.

---

## Tier 2 — High Impact, Medium Effort
*Requires new UI + backend procedures.*

- [ ] **5. Lead Qualification Scoring**
  ML model scores each new lead 0–100 based on requested LTV, property type, loan purpose, credit score, source channel, and historical conversion rates. Hot (≥70) / Warm / Low Priority badges on the Leads list.

- [ ] **6. Pipeline Velocity Forecasting**
  Analyzes historical deal stage durations to predict estimated close dates. Surfaces as "Est. Close: Apr 15" on each deal card, helping fund managers plan capital deployment.

- [ ] **7. Borrower Sentiment Analysis on Notes**
  Parses notes and communications on loans/collection cases and surfaces a sentiment indicator (Cooperative / Neutral / Resistant) to help servicers prioritize outreach.

- [ ] **8. Document Intelligence (OCR + Extraction)**
  When a borrower uploads an appraisal, title report, or financial statement, automatically extracts key fields (appraised value, address, income, existing liens) and pre-fills the deal form.

---

## Tier 3 — Strategic Differentiators
*Longer build, high competitive moat.*

- [ ] **9. Automated Covenant Monitoring**
  For construction loans with draw schedules, compares inspection reports against draw requests and flags discrepancies (e.g., "Draw #3 requests $180K for framing but inspection shows 60% completion").

- [ ] **10. Investor Matching Engine**
  When a deal is funded, identifies which investors have the highest appetite for that deal type (based on stated preferences, past subscriptions, portfolio concentration) and drafts personalized deal summary emails.

- [ ] **11. Fraud & Anomaly Detection**
  Flags unusual patterns: duplicate property addresses across deals, bounced-then-resubmitted payments, suspiciously uniform broker submissions. Surfaces alerts in a dedicated "Anomaly" panel.

---

## Build Log

| Date | Feature | Status |
|---|---|---|
| 2026-03-30 | Roadmap created | ✓ |
| 2026-03-30 | AI Underwriting Assistant | In Progress |
