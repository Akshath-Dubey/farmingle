# 🌱 Farmingle: farmer-to-consumer marketplace

Farmingle is a full-stack web app that connects farmers directly with consumers. Farmers list their harvest at their own prices. Consumers order fresh groceries straight from the farm, with no middlemen.

It was built in four Scrum sprints. See [docs/SPRINT_PLAN.md](docs/SPRINT_PLAN.md).

## Quick start

Requires **Node.js 22.5 or newer**. Nothing else is needed: no database server, no accounts, no API keys.

```bash
npm install
npm run dev
```

Open http://localhost:3000. On first run the SQLite database is created at `data/farmingle.db` and filled with demo data.

| Role | Email | Password |
|---|---|---|
| Consumer | consumer@farmingle.dev | password123 |
| Farmer | ramesh@farmingle.dev (also lakshmi@, gurpreet@) | password123 |
| Admin | admin@farmingle.dev | password123 |

## Features

**Consumers**
- Browse the market with search, category filters, an organic-only toggle, and sorting (newest, top rated, price).
- Open a product page or farm page and see verified-farm badges.
- Use a persistent cart. A cart with produce from several farms is **split into one order per farm**. Each farm order gets free delivery above ₹499.
- Check out with cash on delivery.
- Track each order through a 5-step timeline, and cancel it while it is still pending.
- Leave a star rating and review, but only after the order is delivered and only once per product.

**Farmers**
- Dashboard with earnings, open orders, low-stock alerts, and best sellers.
- List, edit, unlist, and relist produce. Update price and stock inline.
- Order queue with tabs. Move each order through: accept → packed → out for delivery → delivered (or cancel).
- Edit the public farm profile.

**Admins**
- Marketplace KPIs: GMV, orders, farmers, consumers, live products.
- Verify or revoke farms. See recent orders and new users.

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| Framework | Next.js 15 (App Router), React 19, TypeScript | Server Components for reads, REST route handlers for writes |
| Styling | Tailwind CSS v4 | Custom design tokens (leaf, soil, sun palette) |
| Database | SQLite via Node's built-in `node:sqlite` | No native dependencies, no server, free |
| Auth | JWT (`jose`, HS256) in an httpOnly cookie, `bcryptjs` hashing | Self-hosted, Edge-compatible middleware |
| Validation | Zod | Shared request schemas, 400 responses that name the failing field |
| Testing | Vitest (unit and integration), Node HTTP smoke suite | 18 tests plus 49 end-to-end checks |
| CI | GitHub Actions | Lint → typecheck → test → build |

## Architecture

```
src/
├── middleware.ts          Route-level RBAC (farmer / consumer / admin), redirects to /login?next=
├── lib/
│   ├── db.ts              Connection singleton, schema, transaction helper, auto-seed
│   ├── order-logic.ts     Pure rules: status state machine, delivery fee, cart grouping
│   ├── orders.ts          placeOrder / updateOrderStatus / createReview (transactional)
│   ├── queries.ts         Read models for pages (joins, aggregates, stats)
│   ├── jwt.ts, session.ts Sign/verify sessions; requireUser(...roles) for API routes
│   └── validation.ts      Zod schemas for every request body
├── app/
│   ├── api/…              REST endpoints (see below)
│   ├── market, product, farms, cart, checkout, orders     Consumer pages
│   ├── farmer/…           Farmer dashboard, produce, orders, profile
│   └── admin/             Admin console
└── components/            UI building blocks (CartProvider, OrderCard, ProductForm…)
```

### Key design decisions
- **The server sets every price.** Checkout sends only `{productId, quantity}`. Prices come from the database inside the transaction.
- **No overselling.** Each stock decrement is a guarded `UPDATE … WHERE stock >= ?` inside `BEGIN IMMEDIATE`. If any line fails, the whole checkout rolls back.
- **Order state machine.** Each role can make only certain status changes. These live in a pure, unit-tested module. Cancelling an order restocks its items.
- **Defense in depth.** Middleware guards pages, and every API route re-checks the role and ownership.
- **Soft deletes.** Unlisted products stay in past orders. Order items also store a snapshot of name and price.
- **Money stored as integer paise**, so there are no floating-point rounding errors.

### REST API

| Method | Endpoint | Who |
|---|---|---|
| POST | `/api/auth/signup`, `/api/auth/login`, `/api/auth/logout` | Public |
| GET | `/api/products?q=&category=&organic=1&sort=` | Public |
| POST | `/api/products` | Farmer |
| PATCH / DELETE | `/api/products/:id` | Owning farmer |
| GET / POST | `/api/orders` | Consumer |
| PATCH | `/api/orders/:id/status` | Owning farmer or consumer |
| POST | `/api/reviews` | Consumer with a delivered purchase |
| PATCH | `/api/farmer/profile` | Farmer |
| PATCH | `/api/admin/farms/:id/verify` | Admin |

## Scripts

```bash
npm run dev        # start dev server
npm test           # unit and integration tests (in-memory SQLite)
npm run test:e2e   # HTTP smoke suite against a running server on :3000
npm run typecheck
npm run lint
npm run build && npm start
npm run db:reset   # delete the local DB; it is re-seeded on next start
```

## Deploying

Set `JWT_SECRET` (required in production; see `.env.example`). Any host with Node 22.5+ and a persistent disk will work, for example Render, Railway, Fly.io, or a VPS. Serverless platforms with read-only or ephemeral file systems would need the data layer swapped for a hosted database.
