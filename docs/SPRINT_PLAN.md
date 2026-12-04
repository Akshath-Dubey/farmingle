# Farmingle: Agile/Scrum delivery plan

## Product vision
> For **urban households** who want fresh, traceable groceries, and for **small farmers** who lose 30–50% of the retail price to intermediaries, **Farmingle** is a marketplace that connects them directly. Unlike aggregator apps, farmers set their own prices, own their customer relationships, and fulfil orders themselves.

## Scrum setup

| Item | Value |
|---|---|
| Sprint length | 2 weeks (4 sprints, about 8 weeks to MVP) |
| Roles | Product Owner (backlog and acceptance), Scrum Master (ceremonies, blockers), Dev Team (full-stack) |
| Ceremonies | Sprint Planning (2 h), Daily Stand-up (15 min), Backlog Refinement (1 h mid-sprint), Sprint Review and demo (1 h), Retrospective (45 min) |
| Estimation | Story points, Fibonacci scale (1, 2, 3, 5, 8, 13), Planning Poker |
| Board | To Do → In Progress → Code Review → QA → Done |
| Tracking | Sprint burndown and velocity chart |

### Definition of Ready
- The story follows "As a… I want… so that…" and has testable acceptance criteria.
- It is estimated, its dependencies are identified, and any UI sketch is attached where relevant.

### Definition of Done
- The code is merged through a reviewed PR, and CI is green (lint, typecheck, tests, build).
- The acceptance criteria pass, and the API validates inputs and enforces role permissions.
- Unit or integration tests cover the business rules.
- The feature works at mobile width and has been demoed to the PO in Sprint Review.

## Epics
| ID | Epic |
|---|---|
| E1 | Accounts and access control |
| E2 | Farmer catalogue management |
| E3 | Consumer discovery |
| E4 | Cart and checkout |
| E5 | Order fulfilment and tracking |
| E6 | Trust: reviews and farm verification |
| E7 | Insights: dashboards and admin |
| E8 | Engineering quality: tests, CI, docs |

## Product backlog (prioritized)

| ID | User story | Epic | Pts | Priority |
|---|---|---|---|---|
| FM-1 | As a visitor, I want to sign up as a consumer or a farmer so that I can use the right features | E1 | 5 | Must |
| FM-2 | As a user, I want to log in and stay logged in securely so that I don't re-enter credentials | E1 | 3 | Must |
| FM-3 | As the platform, I want role-based route and API protection so that users only access what they're allowed to | E1 | 5 | Must |
| FM-4 | As a farmer, I want to list produce with price, unit, stock and category so that buyers can find it | E2 | 5 | Must |
| FM-5 | As a farmer, I want to update price and stock quickly so that listings match my harvest | E2 | 3 | Must |
| FM-6 | As a farmer, I want to unlist and relist products without losing order history | E2 | 2 | Should |
| FM-7 | As a consumer, I want to browse and search produce by name, category and organic so that I find what I need | E3 | 5 | Must |
| FM-8 | As a consumer, I want product and farm pages so that I know who grew my food | E3 | 3 | Must |
| FM-9 | As a consumer, I want a cart that persists across visits | E4 | 3 | Must |
| FM-10 | As a consumer, I want to check out with cash on delivery | E4 | 8 | Must |
| FM-11 | As a consumer, I want a multi-farm cart split into one order per farm so that each farmer fulfils independently | E4 | 5 | Must |
| FM-12 | As a farmer, I want to see incoming orders and move them through accepted → packed → out for delivery → delivered | E5 | 8 | Must |
| FM-13 | As a consumer, I want to track order status and cancel while it's pending | E5 | 5 | Must |
| FM-14 | As the platform, I want stock to never oversell, and cancelled orders to restock | E5 | 5 | Must |
| FM-15 | As a consumer, I want to rate products I received so that others can trust quality | E6 | 5 | Should |
| FM-16 | As an admin, I want to verify farms so that buyers see a trust badge | E6 | 3 | Should |
| FM-17 | As a farmer, I want a dashboard with earnings, open orders, low stock and best sellers | E7 | 5 | Should |
| FM-18 | As an admin, I want marketplace KPIs (GMV, orders, users) | E7 | 3 | Should |
| FM-19 | As a farmer, I want to edit my public farm profile | E2 | 2 | Should |
| FM-20 | As a developer, I want automated tests and CI so that regressions are caught before merge | E8 | 5 | Must |
| FM-21 | As a new developer, I want one-command setup with seeded demo data | E8 | 3 | Should |
| FM-22 | As a consumer, I want online payments (UPI/cards) | E4 | 8 | Could (next release) |
| FM-23 | As a consumer, I want delivery-slot selection | E5 | 5 | Could (next release) |
| FM-24 | As a farmer, I want SMS/WhatsApp alerts for new orders | E5 | 5 | Could (next release) |

### Sample acceptance criteria

**FM-11: Split cart by farm**
- *Given* a cart with items from farms A and B, *when* I place the order, *then* two orders are created, each with its own subtotal, delivery fee and status.
- Each order gets free delivery once its subtotal reaches ₹499. Below that, a ₹30 fee applies.
- If any line is out of stock, no orders are created and I see which product failed.

**FM-12: Fulfilment state machine**
- A farmer can only move an order to the next step: pending → accepted → packed → out for delivery → delivered.
- A farmer can cancel only from pending or accepted. A consumer can cancel only from pending.
- A farmer cannot view or change another farm's orders (403).

**FM-14: Stock integrity**
- Prices and stock are read from the database inside a transaction. Client-supplied prices are ignored.
- Two concurrent orders for the last unit: one succeeds and the other gets 409.
- Cancelling restores the ordered quantities to stock.

## Sprint breakdown

### Sprint 1: Foundations and accounts (velocity: 21 pts)
**Goal:** A user can sign up as a farmer or consumer, log in, and only reach pages for their role.

| Story | Pts | Key tasks |
|---|---|---|
| FM-21 | 3 | Next.js 15 + TS + Tailwind scaffold, SQLite schema, auto-seed script |
| FM-1 | 5 | Signup API with Zod validation, bcrypt hashing, farm record for farmers, signup UI with role toggle |
| FM-2 | 3 | Login and logout API, JWT in httpOnly cookie, login UI with demo hints |
| FM-3 | 5 | Edge middleware RBAC, `requireUser(...roles)` helper for API routes, redirect with `?next=` |
| FM-20 (part) | 5 | Vitest setup, GitHub Actions pipeline (lint → typecheck → test → build) |

**Review demo:** register a farmer → land on the farmer dashboard. A consumer who tries `/farmer` is redirected.
**Retro action:** agree on a shared API error shape (`{ error, fields }`) before Sprint 2.

### Sprint 2: Catalogue and discovery (velocity: 23 pts)
**Goal:** Farmers can list produce and consumers can find it.

| Story | Pts | Key tasks |
|---|---|---|
| FM-4 | 5 | Product schema (integer paise), POST /api/products, ProductForm with emoji picker |
| FM-5 | 3 | Inline price and stock editing, PATCH with ownership check |
| FM-6 | 2 | Soft delete with an `active` flag, relist |
| FM-7 | 5 | Market page: search, category chips, organic filter, sort, public GET API |
| FM-8 | 3 | Product detail and farm pages, verified badge |
| FM-19 | 2 | Farm profile editing |
| FM-9 | 3 | CartProvider (React context + localStorage), quantity stepper capped at stock |

**Review demo:** a farmer lists "Black Grapes", and a consumer finds it with "grape" + organic filter and adds it to the cart.
**Retro action:** product cards were too dense on mobile, so add a mobile-first check to the DoD.

### Sprint 3: Checkout and fulfilment (velocity: 26 pts)
**Goal:** A consumer can place an order and a farmer can deliver it end to end.

| Story | Pts | Key tasks |
|---|---|---|
| FM-10 | 8 | Checkout form (address, phone, COD), POST /api/orders, success state |
| FM-11 | 5 | `groupByFarmer`, per-order delivery-fee rule, `checkout_id` linking split orders |
| FM-14 | 5 | `BEGIN IMMEDIATE` transaction, guarded stock decrement, restock on cancel |
| FM-12 | 8 | Role-based status state machine (pure module), farmer order queue with tabs |

**Review demo:** a 2-farm cart produces 2 orders. One farmer delivers. Ordering 50 kg of a 3 kg stock is rejected with a clear message.
**Retro action:** business rules were tangled with SQL, so move them into a pure `order-logic.ts` with unit tests (done in this sprint).

### Sprint 4: Trust, insights and hardening (velocity: 24 pts)
**Goal:** Make the marketplace trustworthy and observable, then ship.

| Story | Pts | Key tasks |
|---|---|---|
| FM-13 | 5 | Consumer order timeline, cancel-while-pending |
| FM-15 | 5 | Reviews gated on a delivered purchase, one per product, star UI |
| FM-16 | 3 | Admin farm verification endpoint and UI |
| FM-17 | 5 | Farmer dashboard: earnings, open orders, low stock, best sellers chart |
| FM-18 | 3 | Admin KPIs: GMV, orders, users, recent activity |
| FM-20 (rest) | 3 | Integration tests on in-memory SQLite, HTTP smoke suite covering role guards |

**Review demo:** the full journey across all three roles, with a CI badge green.
**Retro action:** next release should prioritise online payments (FM-22) and order notifications (FM-24).

## Velocity

| Sprint | Committed | Completed |
|---|---|---|
| 1 | 21 | 21 |
| 2 | 23 | 23 |
| 3 | 26 | 26 |
| 4 | 24 | 24 |
| **Avg** | | **23.5 pts/sprint** |

## Risks and mitigations
| Risk | Mitigation |
|---|---|
| Overselling under concurrent checkouts | Transactional guarded `UPDATE`, integration-tested |
| Price tampering from the client | Server-side pricing only |
| Farmers without smartphones or tech skills | Minimal inline stock/price editing, emoji icons instead of photo uploads |
| Scope creep (payments, logistics) | Kept in "Could" for the next release, with COD for the MVP |
