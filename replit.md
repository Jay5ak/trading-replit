# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Contains a crypto futures trading assistant app powered by Binance order book data.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Artifacts

### Crypto Futures Trading Terminal (`artifacts/crypto-futures`)
- **URL**: `/`
- **Type**: react-vite
- Dark terminal-style trading UI
- Symbol selector (BTCUSDT, ETHUSDT, etc.)
- Four price point cards: Short Entry, Short Stop-Loss, Long Entry, Long Stop-Loss
- Order book depth chart with bid/ask walls visualized
- Analysis details: market bias, spread, risk ratios, wall prices
- Auto-refresh every 10 seconds

### API Server (`artifacts/api-server`)
- **Routes**: `/api/*`
- Proxies Binance US API (api.binance.us) — avoids geo-blocking
- `/api/futures/analysis?symbol=BTCUSDT&depth=100` — order book analysis with 4 price points
- `/api/futures/orderbook?symbol=BTCUSDT&depth=50` — raw order book data
- `/api/futures/symbols` — available trading symbols
- Analysis algorithm: clusters order book levels into price buckets, finds largest walls for support/resistance, computes stop-loss buffers at 0.8% distance

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

## Architecture Notes

- Binance international (`fapi.binance.com`, `api.binance.com`) is geo-blocked from Replit servers
- Solution: uses Binance US (`api.binance.us`) which has the same API format and is accessible
- The backend proxies all Binance calls — no direct browser-to-Binance calls needed
- Order book analysis: uses price bucket clustering (0.1% bucket size) to identify volume-weighted walls

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
