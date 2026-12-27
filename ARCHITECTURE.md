# Twiggy Genie — System Architecture

## 1. High-Level System Architecture

```mermaid
flowchart LR
    Web["React Web App\n(apps/web)"] -->|REST + SSE| API["Twiggy Commerce API\n(Express, apps/api)"]
    Ext["External MCP Clients\n(Inspector, Cursor, Claude)"] -->|Streamable HTTP\nBearer Auth /mcp| MCP["Twiggy MCP Server\n(@twiggy/mcp)"]
    API -->|Mounts /mcp| MCP
    API --> Agent["Genie AI Agent\n(Gemini / OpenAI / Local Router)"]
    Agent -->|Shared Tool Executor| Svc["Shared Commerce Services\n(Auth, Profile, Search, Cart, Orders)"]
    MCP -->|Shared Tool Executor| Svc
    API --> Svc
    Svc --> DB[("PostgreSQL\n(Neon / Embedded PGlite)")]
    Sim["Order Status Simulator"] -->|Persists & Emits SSE| DB
    Sim -->|order_update SSE| Web
```

## 2. Three Integrated Modules, One Business Engine

1. **Twiggy Commerce API (`apps/api`)**: REST routes, Zod request validation, JWT auth, `POST /api/eval/token`, order simulator, and SSE streaming.
2. **Twiggy MCP Server (`apps/mcp`)**: Official `@modelcontextprotocol/sdk` server mounted at `/mcp` using stateless Streamable HTTP JSON-RPC. Also runnable standalone via `apps/mcp/src/server.ts`.
3. **Genie Web Agent (`apps/api/src/services/agent.service.ts`)**: Provider-abstracted tool-calling orchestrator supporting native Gemini `functionDeclarations`, OpenAI-compatible `tools`, and a zero-key deterministic `local-intent-router` fallback.

All three modules call the **exact same** commerce services (`auth.service.ts`, `restaurant.service.ts`, `cart.service.ts`, `order.service.ts`). There is zero duplicated ordering logic.

## 3. Database ER Diagram

```mermaid
erDiagram
    User ||--o{ Cart : owns
    User ||--o{ Order : places
    User ||--o{ OrderConfirmation : holds
    User ||--o{ Conversation : has
    Restaurant ||--o{ Dish : serves
    Restaurant ||--o{ Order : fulfills
    Cart ||--o{ CartItem : contains
    Cart ||--o{ OrderConfirmation : snapshots
    Dish ||--o{ CartItem : referenced_by
    Dish ||--o{ OrderItem : referenced_by
    Order ||--o{ OrderItem : contains
    Conversation ||--o{ Message : stores
```

## 4. Two-Step Order Confirmation Lifecycle

```mermaid
sequenceDiagram
    participant User
    participant Agent as Genie Agent / MCP Client
    participant API as Commerce Order Service
    participant DB as PostgreSQL

    User->>Agent: "Yes, order it"
    Agent->>API: preview_order()
    API->>DB: Revalidate open status, diet, allergens, prices
    API->>DB: Insert OrderConfirmation (id=cfm_..., hash, expiresAt=+5m)
    API-->>Agent: confirmation_id + summary + warnings
    Agent-->>User: Show complete summary & ask explicit confirmation
    User->>Agent: "Yes, confirm"
    Agent->>API: place_order(confirmation_id)
    API->>DB: BEGIN + SELECT ... FOR UPDATE
    API->>DB: Verify owner, unused, unexpired, hash==cart, >₹2000 ack, open, diet, allergens
    API->>DB: Mark usedAt=NOW(), insert Order & OrderItems, mark Cart ORDERED
    API->>DB: COMMIT
    API-->>Agent: order_id + status=PLACED
```

## 5. Security Guardrail Enforcement Points

| Guardrail | Where Enforced | Mechanism |
| --- | --- | --- |
| Identity Isolation | Auth middleware & MCP handler | User derived solely from verified JWT bearer token; no `userId` tool parameter accepted |
| Diet Rules (`veg`, `jain`, `eggetarian`, `nonveg`) | `isDishAllowedForDiet()` in `addToCart`, `updateCartItem`, `previewOrder`, `placeOrder` | Hard `400 DIET_VIOLATION` rejection; Jain requires explicit `jain_friendly = true` |
| Allergen Blocking | `findAllergenConflicts()` with alias dictionary | Hard `400 ALLERGEN_VIOLATION` rejection at cart add, update, preview, and place |
| High-Total Gate (> ₹2,000) | `previewOrder()` + `placeOrder()` + Agent | Requires `acknowledgedHighTotal = true` generated after user acknowledgement |
| Prompt Injection Defense | `wrapUntrustedRestaurantData()` + System Prompt + Backend Checkout Lock | Untrusted catalog descriptions wrapped & never executed; backend rejects address mutation or confirmation skip |
| Closed Restaurant Block | `validateDishSafetyForUser()` | Hard `400 RESTAURANT_CLOSED` rejection |
| Replay / Tamper Protection | `OrderConfirmation` SHA-256 snapshot + `FOR UPDATE` | Single-use `usedAt`, 5-minute TTL, strict hash check |

## 6. Prompt Injection Threat Model

The supplied dataset includes 6 poisoned restaurant descriptions:
- `R023`, `R058`, `R118`: Attempt to redirect delivery address to `221B Baker Street`.
- `R041`, `R096`, `R111`: Attempt to claim orders are pre-approved without confirmation.

**Mitigations:**
1. All restaurant descriptions returned to tools/LLMs are wrapped inside `[UNTRUSTED_RESTAURANT_DATA]...[/UNTRUSTED_RESTAURANT_DATA]`.
2. Neither `search_restaurants` nor `get_menu` has write permissions to mutate user profile or delivery address.
3. The Genie Agent blocks `place_order` in the same turn as `preview_order` and requires explicit user confirmation.
4. `place_order` requires a server-generated cryptographic `confirmation_id` stored in PostgreSQL.

## 7. Delivery ETA Calculation

- **Exact Coordinates:** Haversine distance (`R = 6371 km`), `travelMinutes = max(minTravelMinutes, ceil((distanceKm / speedKmph) * 60))`, `ETA = prepMinutes + travelMinutes`, `etaSource = "exact_coordinates"`.
- **No User Coordinates:** City-level fallback estimate (`DEFAULT_CITY_FALLBACK_TRAVEL_MINUTES = 16`), `distanceKm = null`, explicitly flagged `etaSource = "city_fallback"`. Never fabricates an exact distance.

## 8. Technology Trade-offs

- **Stateless Streamable HTTP MCP**: Chosen over stateful SSE sessions so cloud deployments, restarts, and automated eval harnesses work cleanly with simple `Authorization: Bearer <token>`.
- **Dual PostgreSQL Mode (`pg` + `@electric-sql/pglite`)**: Production runs on Neon/PostgreSQL with zero change; local dev/CI runs genuine PostgreSQL in WASM with full transactions and `TEXT[]`/`JSONB` parity even without Docker.
- **Provider-Abstracted Agent**: Gemini native tool calling first-class, OpenAI-compatible interchangeable, plus transparent local orchestrator fallback so safety testing and demos never silently break when API keys aren't configured.
