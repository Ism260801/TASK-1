# Shelfmark — Inventory Intelligence Platform

Shelfmark helps specialty grocers and independent retailers prevent perishable inventory losses through real-date batch expiry monitoring, configurable urgency prioritization, transparent rule-based discount recommendations, and strict owner-approval governance.

## Core Modules

1. **Overview Dashboard** — Live KPI cards, Recharts valuation & urgency charts, and a filterable Critical Expiry Action Queue.
2. **Product Catalog & Detail View** — Add, edit, delete, search, filter, and inspect products with studio photography, pricing economics, active batches, and stock history.
3. **Inventory & Batch Ledger** — Receive lots with expiry dates, adjust stock with audit reasons, and review chronological movements.
4. **Expiry Intelligence** — Dynamic calendar urgency classification (`Expired`, `Critical`, `High`, `Moderate`, `Healthy`) with configurable day thresholds.
5. **Smart Discount Engine** — Transparent rule-based markdown proposals with margin floor protection, customer shelf-tag preview, and mandatory Store Owner approval before publishing.
6. **Sales & Performance** — Distinguishes actual recovered cash revenue from estimated inventory loss avoided.
7. **Analytics & Reports** — Inventory ageing, category risk exposure, discount governance metrics, and CSV export.
8. **Settings & RBAC** — Configurable thresholds, discount rules, and Owner / Manager / Staff access controls.
9. **Public Landing Page** — Complete brand presentation with a live interactive dashboard preview.

## Local Development

```bash
npm install
npm run dev
```

The application serves on `http://localhost:3000`.

## Testing & Verification

```bash
npm test          # Run domain intelligence & RBAC unit tests
npm run lint      # TypeScript type-checking
npm run build     # Production Vite build
```

## Docker Deployment

```bash
docker build -t shelfmark .
docker run -p 3000:3000 shelfmark
```
