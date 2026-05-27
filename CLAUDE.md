# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

### Backend (project root)
```bash
npm run dev      # nodemon — hot reload
npm start        # node src/server.js — production
```

### Frontend (`frontend/` directory)
```bash
cd frontend
npm install      # first time only
npm run dev      # Next.js dev server — http://localhost:3001
npm run build    # production build
npm run lint     # ESLint
```

No test runner is configured. Endpoint validation can be done with `curl` against `http://localhost:3000`.

---

## Architecture

This is a **monorepo with two separate projects**:
- `/` — Express.js backend (Node.js, CommonJS)
- `/frontend/` — Next.js 15 frontend (App Router, React 19, Tailwind CSS)

The frontend proxies all `/api/*` requests to the backend via `next.config.js` rewrites. In production, set `NEXT_PUBLIC_API_URL`.

### Backend layer diagram

```
Request
  └─► src/routes/*.js          (Express Router + asyncHandler)
        └─► src/utils/validators.js   (assertValid* — throws ValidationError)
        └─► src/services/*.js         (business logic, no try/catch in meta/finance)
              ├─► Meta Graph API      (via axios + response interceptor)
              ├─► Anthropic API       (via @anthropic-ai/sdk)
              └─► Supabase            (via @supabase/supabase-js)
        └─► src/middlewares/errorHandler.js  (globalErrorHandler — last middleware)
```

### Error hierarchy

| Class | Location | HTTP |
|---|---|---|
| `ValidationError` | `src/errors/ValidationError.js` | 400 |
| `MetaApiError` | `src/errors/MetaApiError.js` | 401/403/429/400 based on Meta code |
| Generic `Error` | thrown by aiService/financeService | 500 |

`globalErrorHandler` checks `err.name` — `ValidationError` → `err.toJSON()`, `MetaApiError` → `resolveMetaError(err)`, everything else → 500. In non-production, the raw `err.message` is exposed.

### Validators pattern (`src/utils/validators.js`)

The file is divided into three sections:
- **§A** — Meta API: `assertValidAccessToken`, `assertValidCampaignId`
- **§B** — AI strategy: `assertValidStrategyParams(industry, targetAudience, productDetails)` — trims before length check (3–500 chars)
- **§C** — Finance: `assertValidFinanceParams(type, amount)` — amount must be `Number`, finite, > 0

**Convention:** Routes call `assertValid*` on **already-trimmed** values. Services contain only a final `if (!param)` guard, not full validation logic. Do not duplicate validation between route and service.

### asyncHandler convention

Every route file defines its own local `asyncHandler`:
```js
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
```
No shared utility — intentionally kept local per route file.

### Route → Service contract

- **`campaigns.js`** — GET/POST routes for individual campaigns; delegates to `metaService`
- **`metaRoutes.js`** — `PATCH /campaigns/:id/status`; validates with `assertValidCampaignId` + `ALLOWED_STATUSES` Set before calling `updateCampaignStatus`
- **`aiRoutes.js`** — `POST /ai/generate-strategy`; trims inputs first, then validates with `assertValidStrategyParams`
- **`financeRoutes.js`** — `POST /finance` normalises `type` to uppercase before validator; `GET /finance` has no validation

### Services

**`metaService.js`** — Axios instance with response interceptor: all 4xx/5xx → `fromAxiosError()` → `MetaApiError`. No try/catch in service functions.

**`aiService.js`** — Model: `claude-sonnet-4-6`, temperature: `0.3`. System prompt cached with `cache_control: { type: 'ephemeral' }`. Response text stripped of markdown fences before `JSON.parse`. Anthropic typed errors (`AuthenticationError`, `RateLimitError`, `APIError`) converted to plain `Error` with Turkish user messages.

**`financeService.js`** — Raw Supabase client calls. `addFinanceRecord` uses `.select().single()` to return the inserted row. Both functions throw errors directly without catching.

**`supabaseClient.js`** (`src/utils/`) — Singleton. Throws at module load time if `SUPABASE_URL` or `SUPABASE_KEY` is missing, listing both missing keys in one error.

---

## Environment Variables

### Backend (`.env`)
| Variable | Required | Notes |
|---|---|---|
| `META_ACCESS_TOKEN` | ✓ | Long-lived system user token; must start with `EAA`, min 50 chars |
| `META_API_VERSION` | — | Defaults to `v21.0` |
| `ANTHROPIC_API_KEY` | ✓ | From console.anthropic.com/settings/keys |
| `SUPABASE_URL` | ✓ | `https://<ref>.supabase.co` |
| `SUPABASE_KEY` | ✓ | Anon/public key |
| `PORT` | — | Defaults to `3000` |

All validated at startup in `validateConfig()` — server exits with a clear message if any required variable is missing.

### Frontend (`frontend/.env.local`)
| Variable | Notes |
|---|---|
| `NEXT_PUBLIC_API_URL` | Backend URL for production; dev uses proxy |
| `NEXT_PUBLIC_CANVA_TEMPLATE_URL` | Canva Make template link for AIStrategyCard button |

---

## Frontend Architecture

**App Router pages:** `/ai-strategy`, `/campaigns`, `/finance`. Root `/` redirects to `/ai-strategy`.

**Component contracts:**
- `Sidebar.jsx` — reads `usePathname()` for active state; nav items defined in `NAV_ITEMS` array at top of file
- `AIStrategyCard.jsx` — receives `{ visualConcept, adCopy, hashtags, suggestedDailyBudget }` spread directly from `strategy` response object
- `CampaignToggle.jsx` — receives `onToggle(campaignId, currentStatus)` callback; manages its own `pending` state
- `FinanceTable.jsx` — manages form state internally; calls `onAdd({ type, amount, description })` prop; normalises `type` to uppercase before calling

**`src/services/api.js`** — All string inputs `.trim()`ed before sending. `type` also `.toUpperCase()`ed. Uses axios instance with `baseURL: '/api'` (proxied by Next.js).

**Tailwind design tokens** (`tailwind.config.js`):
- `bg-surface` / `bg-surface-card` / `bg-surface-input` for layered backgrounds
- `brand` / `brand-hover` for emerald accent
- Reusable classes `.card`, `.input-base`, `.btn-primary`, `.btn-ghost` defined in `globals.css` `@layer components`
