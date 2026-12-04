# Resume entry: Farmingle

Every number below is real and can be checked in the repo.

## Option A: full (4 bullets)

**Farmingle: Farmer-to-Consumer Marketplace** | Next.js 15, TypeScript, React 19, PostgreSQL, Tailwind CSS, JWT, Zod, Vitest | Agile/Scrum
- Built a full-stack marketplace connecting farmers directly with consumers to order fresh groceries without middlemen, with role-based access for **3 user types** (consumer, farmer, admin) across **13 REST endpoints** and 17 pages.
- Engineered a **transactional checkout** that splits multi-farm carts into per-farmer orders, computes delivery fees from server-side prices, and prevents overselling through guarded stock updates with full rollback.
- Modeled order fulfilment as a **6-state, role-enforced state machine** (pending → accepted → packed → out for delivery → delivered/cancelled) with automatic restocking on cancellation, plus purchase-verified reviews and admin farm verification.
- Delivered the product over **4 two-week Scrum sprints** (24-story backlog, ~23.5 pts/sprint velocity), backed by **20 Vitest unit/integration tests**, a **49-check end-to-end suite**, and a GitHub Actions CI pipeline (lint, typecheck, test, build).

## Option B: compact (2 bullets)

**Farmingle: Farmer-to-Consumer Marketplace** | Next.js, TypeScript, PostgreSQL, JWT | Agile/Scrum
- Developed a full-stack app connecting farmers directly with consumers to order fresh groceries without middlemen. It features JWT auth with RBAC for 3 roles, farmer inventory dashboards, multi-farm cart splitting, and real-time order tracking.
- Worked in 4 two-week Scrum sprints. Built transactional, oversell-proof checkout and a role-enforced order state machine, covered by 18 automated tests and a 49-check E2E suite in CI.

## Option C: one line (for space-constrained resumes)

**Farmingle** | Next.js, TypeScript, PostgreSQL | Agile/Scrum: Full-stack farmer-to-consumer grocery marketplace with RBAC (3 roles), transactional multi-farm checkout, order-lifecycle tracking, and CI-tested REST API, delivered over 4 Scrum sprints.

## Interview talking points
- **Why split orders per farm?** Each farmer packs and delivers on their own, so one combined order would give no clear owner for status or payment.
- **How do you prevent overselling?** `BEGIN IMMEDIATE` plus `UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?`. If `changes !== 1`, throw, and the whole checkout rolls back.
- **How do you stop price tampering?** The client sends only product IDs and quantities. Prices are read inside the transaction and snapshotted into `order_items`.
- **Where is authorization enforced?** Twice: Edge middleware protects pages, and every API handler calls `requireUser(role)` and checks ownership of the row.
- **Why store money as integer paise?** It avoids floating-point rounding errors.
- **What would you add next?** UPI payments (Razorpay), delivery slots, SMS alerts for new orders, image uploads, and Postgres for horizontal scaling.
