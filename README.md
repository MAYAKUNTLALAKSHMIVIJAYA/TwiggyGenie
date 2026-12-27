# TWIGGY GENIE — Order Food from Any AI Assistant Using MCP

Full-stack AI + Model Context Protocol (MCP) food ordering platform built for **India AI Open — Round 2 (AI Engineer Build)**.

Users can order food from **120 real restaurants** and **3,000 dishes** across 6 Indian cities through either:
- **Genie Web Chat** (React + streaming SSE + live shopping cart + MCP tool trace inspector), or
- **Any External MCP Client** (MCP Inspector, Claude Desktop, Cursor) over remote **Streamable HTTP** at `/mcp` with bearer-token authentication.

All three surfaces (**REST API**, **MCP Server**, and **Genie AI Agent**) execute the **exact same backend commerce services and database transactions**.

---

## 1. Main Features

- **Real Dataset Integration**: Idempotently seeds all **120 restaurants** (`R001`–`R120`), **3,000 dishes** (`D0001`–`D3000`), and **40 sample intents** (`dataset/intents.json`). Preserves all original IDs.
- **PostgreSQL Persistence**: Full Prisma schema (`prisma/schema.prisma`) targeting **Neon PostgreSQL / PostgreSQL**. When `DATABASE_URL` is omitted locally, automatically runs embedded **PGlite** (real PostgreSQL compiled to WASM, persisted to `./data/pglite`) using identical PostgreSQL SQL and transactions.
- **Mandatory Evaluation Token**: `POST /api/eval/token` creates a fresh isolated user for every call, supports all four diets (`veg`, `jain`, `eggetarian`, `nonveg`), validates city/allergens/budget, and returns a bearer token valid against both REST and `/mcp`.
- **Official Remote MCP Server (`/mcp`)**: Built with `@modelcontextprotocol/sdk` using stateless **Streamable HTTP** transport, bearer-token authentication on every request, and **exactly 8 strictly typed tools**.
- **Two-Step Cryptographic Checkout Security**:
  - `preview_order` revalidates diet, allergens, restaurant status, and prices, then stores a random `cfm_...` confirmation ID bound to the user and SHA-256 cart snapshot hash (5-minute TTL).
  - `place_order` atomically locks and consumes the confirmation ID inside a DB transaction only if valid, owned by the user, unexpired, unused, and matching the unchanged cart snapshot.
- **Non-Negotiable Backend Safety Guardrails**:
  - Diet enforcement (`veg`, `jain` strictly `jain_friendly = true`, `eggetarian`, `nonveg`).
  - Normalized allergen alias blocking (`peanuts`/`groundnuts` → `peanut`, `shrimp`/`prawns` → `shellfish`, etc.).
  - Explicit acknowledgement gate for order totals above **₹2,000**.
  - Closed restaurant rejection (`R013`, `R026`, `R039`, `R052`, `R065`, `R078`, `R091`, `R104`, `R117`).
  - Prompt-injection isolation for untrusted catalog text (`R023`, `R041`, `R058`, `R096`, `R111`, `R118`).
  - Strict cross-user isolation on carts, confirmations, orders, and conversations.
- **Delivery ETA Calculator**: Haversine distance (`prep_minutes + travel time`) when user coordinates are provided; clearly labeled `etaSource: "city_fallback"` when coordinates are absent.
- **Real-Time Order Simulator**: Advances orders `PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`, never advances `CANCELLED` orders, and streams live updates via SSE (`/api/orders/stream`).
- **Configurable AI Agent**: Native tool calling provider abstraction supporting **Google Gemini API** (`GEMINI_API_KEY`), **OpenAI-compatible APIs** (`OPENAI_API_KEY`), plus a built-in deterministic **local-intent-router** fallback when no external API key is present.
- **Bonus Features (Working Live)**:
  - **Voice Ordering (Speech-In & Speech-Out)**: Browser Web Speech API (`en-IN`) microphone input button + toggleable voice read-aloud replies in Genie Chat.
  - **Hinglish Support**: Natural English + Hinglish understanding (*"kuch spicy bhejo"*, *"cart dikhao"*, *"do plate"*, *"order karo"*, *"haan confirm karo"*, *"order kaha hai"*).
  - **Time-of-Day Smart Suggestions**: Dynamic prompt chips adapting to breakfast, lunch, evening snacks, and dinner hours.

---

## 2. Folder Structure

```text
twiggy-genie/
  apps/
    api/          Express REST API, commerce services, security guardrails, simulator, AI agent, mounts /mcp
    mcp/          Official MCP SDK server factory, Streamable HTTP transport, standalone MCP runner
    web/          React + TypeScript + Vite + Tailwind CSS frontend
  packages/
    shared/       Shared types, constants, allergen/diet/ETA/sanitization utils, Zod schemas
  prisma/
    schema.prisma PostgreSQL Prisma schema (Neon compatible)
    seed.ts       Idempotent dataset seeder
  dataset/        Supplied restaurants.json/.csv, dishes.json/.csv, intents.json, README.md
  scripts/
    evaluate.ts   End-to-end M6 evaluation script across all 40 intents
    db-reset.ts   Database reset & reseed script
  tests/
    api/          Auth, eval token, commerce API, ETA, simulator tests
    mcp/          Real MCP SDK client handshake, tool discovery, checkout tests
    agent/        Multi-turn, clarification, allergen refusal, prompt-injection tests
    security/     Diet, allergen aliases, cross-user isolation, confirmation replay/expiry, >₹2000 tests
  reports/        Generated evaluation-results.json & evaluation-results.md
  render.yaml     Backend + MCP deployment blueprint (Render)
  ARCHITECTURE.md Detailed architecture & threat model
  .env.example    Placeholder environment variables (no secrets)
```

---

## 3. Prerequisites

- Node.js `>= 20` (tested on `v26.14.0`)
- npm `>= 10`
- Optional: PostgreSQL / Neon database URL for cloud deployment
- Optional: Google Gemini API key (`GEMINI_API_KEY`) for live LLM tool calling

---

## 4. Local Installation & Run Instructions

```bash
# 1. Install dependencies
npm install

# 2. Copy environment template
cp .env.example .env

# 3. Build all workspaces
npm run build

# 4. Seed the database (idempotent; auto-runs on API startup too)
npm run seed

# 5. Start API + MCP server (http://localhost:4000 & http://localhost:4000/mcp)
npm run dev:api

# 6. In a second terminal, start the React frontend (http://localhost:5173)
npm run dev:web
```

> On Windows PowerShell where script execution policy blocks `npm.ps1`, use `npm.cmd` (e.g., `npm.cmd run build`).

Reset & reseed database:
```bash
npm run db:reset
```

---

## 5. Environment Variables

See `.env.example` (never commit `.env` or real credentials):

| Variable | Description | Default / Notes |
| --- | --- | --- |
| `DATABASE_URL` | PostgreSQL / Neon connection string | Empty locally → uses embedded PGlite at `./data/pglite` |
| `JWT_SECRET` | Secret for signing JWT bearer tokens | Required in production (min 16 chars) |
| `LLM_PROVIDER` | `gemini`, `openai`, or `local` | `gemini` |
| `LLM_MODEL` | Model identifier | `gemini-2.0-flash` |
| `GEMINI_API_KEY` | Google Gemini API key | Optional; enables live native Gemini tool calling |
| `OPENAI_API_KEY` | Optional OpenAI-compatible API key | Optional |
| `OPENAI_BASE_URL` | OpenAI-compatible base URL | `https://api.openai.com/v1` |
| `FRONTEND_URL` | Allowed CORS origin(s) | `http://localhost:5173` |
| `BACKEND_URL` | Public backend API URL | `http://localhost:4000` |
| `MCP_SERVER_URL` | Public remote MCP endpoint URL | `http://localhost:4000/mcp` |
| `PORT` | Backend HTTP port | `4000` |
| `DELIVERY_SPEED_KMPH` | Travel speed for Haversine ETA | `22` |
| `DELIVERY_MIN_TRAVEL_MINUTES` | Minimum travel time floor | `10` |
| `ORDER_SIMULATOR_INTERVAL_MS` | Status transition interval | `15000` |

---

## 6. REST API Endpoints

| Method | Route | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/health` | Public | Health check + DB mode + restaurant/dish counts |
| POST | `/api/eval/token` | Public | Create fresh eval user & return bearer token |
| POST | `/api/auth/signup` | Public | Register user with diet/allergen profile |
| POST | `/api/auth/login` | Public | Login and return bearer token |
| GET | `/api/auth/me` | Bearer | Current authenticated user |
| GET / PUT | `/api/profile` | Bearer | Get / update profile |
| GET | `/api/restaurants` | Optional | Search (`city`, `cuisine`, `diet`, `max_price`, `min_rating`, `max_eta_minutes`, `is_open`, `query`) |
| GET | `/api/restaurants/:id` | Optional | Single restaurant details + ETA |
| GET | `/api/restaurants/:id/menu` | Optional | Full menu for restaurant |
| GET | `/api/cart` | Bearer | View active cart |
| POST | `/api/cart/items` | Bearer | Add item (enforces diet/allergen/closed/single-restaurant) |
| PUT | `/api/cart/items/:itemId` | Bearer | Update item quantity |
| DELETE | `/api/cart/items/:itemId` | Bearer | Remove item |
| DELETE | `/api/cart` | Bearer | Clear cart |
| POST | `/api/orders/preview` | Bearer | Step 1: Generate cryptographic confirmation ID |
| POST | `/api/orders` | Bearer | Step 2: Atomically consume confirmation ID & place order |
| GET | `/api/orders` | Bearer | List authenticated user's orders |
| GET | `/api/orders/:id` | Bearer | Get single order (ownership enforced) |
| POST | `/api/orders/:id/cancel` | Bearer | Cancel cancellable order |
| GET | `/api/orders/stream` | Bearer/Query | SSE live order status updates |
| POST | `/api/chat/message` | Bearer | Non-streaming Genie agent turn |
| POST | `/api/chat/stream` | Bearer | Streaming SSE Genie agent turn with tool traces |
| GET / POST | `/api/chat/conversations` | Bearer | List / create persistent conversations |

---

## 7. Remote MCP Server Connection (`/mcp`)

### Step 1: Obtain a fresh bearer token
```bash
curl -X POST https://twiggygenie-h9d5.onrender.com/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```

### Step 2: Connect via Cursor / Claude Desktop
```json
{
  "mcpServers": {
    "twiggy-genie": {
      "url": "https://twiggygenie-h9d5.onrender.com/mcp",
      "headers": {
        "Authorization": "Bearer <YOUR_TOKEN>"
      }
    }
  }
}
```

### Step 3: Exact 8 MCP Tools
1. `search_restaurants`
2. `get_menu`
3. `add_to_cart`
4. `view_cart`
5. `preview_order`
6. `place_order`
7. `track_order`
8. `cancel_order`

---

## 8. Testing & Evaluation Results

### Automated Tests (`npm test`)
All 4 test suites verified locally on **2026-12-27**:
- `tests/api/commerce.test.ts` — 5/5 passed
- `tests/security/guardrails.test.ts` — 4/4 passed
- `tests/mcp/mcp.test.ts` — 2/2 passed (real MCP SDK handshake, exact 8 tools, full checkout over `/mcp`)
- `tests/agent/agent.test.ts` — 4/4 passed
- **Total: 15/15 passed (100%)**

### M6 Evaluation (`npm run evaluate`)
Ran all **40 intents** from `dataset/intents.json` end-to-end against real PostgreSQL/PGlite commerce & MCP services. See [reports/evaluation-results.md](reports/evaluation-results.md) and [reports/evaluation-results.json](reports/evaluation-results.json):
- **Provider / Model:** Live `gemini` (`gemini-3.5-flash-lite`) with automatic fallback to `local-intent-router` on free-tier RPM `HTTP 429`
- **Passed:** `38 / 40` (**95%**)
- **Constraint Violations:** `2` (live Gemini Intents #1 and #5: Intent #1 picked a ₹286 dish whose ₹29 delivery fee pushed total to ₹315 > ₹300; Intent #5 hit the 6-step tool loop searching Pune for nonexistent Paneer Biryani)
- **Average Tool Calls:** `1.53`
- **Average Latency:** `1081.45 ms`
- **Baseline (local orchestrator only, zero rate limits):** `40 / 40` (**100%**), `0` violations, `0.95` avg tool calls, `106.1 ms` avg latency

> Set `GEMINI_API_KEY` (or a paid key without RPM limits) and re-run `npm run evaluate` to reproduce live Gemini native tool calling.

---

## 9. Live Production Deployment (Verified)

- **Web App (Vercel):** https://web-sage-two-ukkfq7lrnh.vercel.app
- **Backend REST API (Render):** https://twiggygenie-h9d5.onrender.com
- **Health Check:** https://twiggygenie-h9d5.onrender.com/health (`mode: "postgres"`, `120` restaurants, `3,000` dishes, `gemini` configured)
- **Remote MCP Endpoint (Streamable HTTP, Bearer Auth):** `https://twiggygenie-h9d5.onrender.com/mcp`
- **Database:** Neon PostgreSQL (`production` branch)

### Live Verification Summary (2026-12-27)
- `GET /health` → `200 OK` (`database.mode: "postgres"`, `restaurants: 120`, `dishes: 3000`, `llm.provider: "gemini"`, `llm.configured: true`)
- `CORS` → allows `https://web-sage-two-ukkfq7lrnh.vercel.app`
- `POST /api/eval/token` → `201 Created` (fresh isolated user + bearer token)
- `POST /mcp` (unauthenticated) → `401 Unauthorized`
- `POST /mcp` (`tools/list`) → `200 OK` (exact 8 tools returned)
- `get_menu(R001)` → `25` dishes; `add_to_cart(D0001)` → `₹372`; closed restaurant `R013` → `RESTAURANT_CLOSED`; `preview_order` → `cfm_...` confirmation ID; fake confirmation → `INVALID_CONFIRMATION`
- Vercel production bundle verified pointing to `https://twiggygenie-h9d5.onrender.com`

---

## 10. AI Usage Disclosure

Built with AI-assisted software engineering (code generation, architecture, tests, and documentation), reviewed and verified end-to-end by executing builds, Vitest suites, MCP SDK client tests, and the 40-intent evaluation harness locally.
