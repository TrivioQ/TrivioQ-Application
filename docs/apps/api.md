# API (`apps/api`)

Express 4 + TypeScript backend, run with `ts-node-dev` in development and compiled to `dist/` (`tsc`) for production. Default port **3013** (`PORT`).

## Stack

Express · Prisma (`@trivioq/database`) · BullMQ + ioredis · node-cron + cron-parser · Firebase Admin (auth + FCM) · web-push · SendGrid · zod · Pino · Sentry (`@sentry/node`) · multer, pdf-lib, sharp (+ Tesseract-based orientation, PDF→image) for ingestion · `@bull-board` for queue UI.

## Layout

```
src/
├─ index.ts                  HTTP server: Sentry → routes → /health → /v1/info → crons registered → leaderboard worker
├─ cron.ts                   Cron process (CronManager.initialize)
├─ worker.ts                 Convenience entry for drop + notification + email workers
├─ config/env.ts             zod-validated env (loads root .env)
├─ middleware/
│  ├─ firebase-auth.ts       verifyFirebaseToken · verifyAnyFirebaseToken · requireSession · requireAuth
│  ├─ require-admin.ts
│  ├─ rate-limit.ts          Redis-backed fixed-window limiter (fails open)
│  ├─ idempotency.ts         Idempotency-Key replay for retried POSTs
│  └─ app-version.ts         X-App-Version gate (426) + maintenance mode (503)
├─ routes/                   user, auth, drop, drop-routes, leaderboard, friendships, subscription-routes,
│                            onboarding-routes, notifications, categories-routes, faq, legal, stats, queues,
│                            admin.ts + admin/* (ai-providers, ai-models, ingestion, ingestion-stages, settings, cron-jobs)
├─ services/                 drop-orchestrator, drop-planner-service, notification-service, webpush-service,
│                            email-service, leaderboard-service, question-validation-service, referral-service,
│                            push-service (multi-device FCM), avatar-service (R2)
├─ workers/                  drop-worker, notification-worker, email-worker, dispatcher, leaderboard-worker, ingestion-worker
├─ crons/                    registry + notification, question-validation, account-deletion, audit-retention
├─ lib/cron-manager.ts, lib/redis.ts   shared fail-fast Redis client for request-path helpers
├─ ai-question-ingestion/    orchestrator, processes/, providers/, prompts.ts, utils/
└─ utils/                    scoring, settings (60 s cache), cache (Redis read-through), logger, error-reporter, shuffle, duplicate checks, workflow-logger
```

`recover-skipped.ts` (repo root of the app) is a one-off recovery script for ingestion.

## Conventions

- Handlers resolve the caller with `requireSession`, which attaches `req.userId` and `req.firebaseUid` and rejects `PENDING_DELETION` accounts with `403`.
- `index.ts` applies `helmet`, `compression`, a 1 MB JSON limit and the rate limiters (see [Endpoints](../api/endpoints.md#platform-behaviour-all-v1-routes)). Add per-route limits with `rateLimit({ name, max, windowSec })`.
- Hot public reads go through `utils/cache.ts` (`cached(key, ttl, loader)`, fails open). Request-path Redis use (rate limit, cache, idempotency, session-user lookup) goes through `lib/redis.ts`; BullMQ workers keep their own connections.
- Push delivery always goes through `services/push-service.ts` (`sendPushToUser`) so every device of a user is reached and dead tokens are cleaned up.
- Referral logic lives in `services/referral-service.ts` (code generation, resolving codes, the once-only reward, stats).
- Request bodies are validated with zod; errors return `{ error, details }`.
- Runtime tunables are read through `getSetting` / `getSettingNumber` (cached 60 s) – never hard-code limits.
- The process timezone is forced to UTC. Active windows are UTC time-of-day values.
- Non-critical follow-ups (score ledger, rank notifications) run **after** the response-critical transaction and must not fail the request.

## Scripts

| Script | Description |
| :-- | :-- |
| `dev` | `ts-node-dev src/index.ts` |
| `dev:ingestion-worker` | Ingestion worker on :3014 with `INGESTION_DIR=ingestion` |
| `build` / `start` | `tsc` / `node dist/index.js` |
| `start:cron`, `start:dispatcher`, `start:drop-worker`, `start:notification-worker`, `start:email-worker`, `start:scheduler` | Production entry points (one per container) |
| `clean` | Remove `dist` |

`pnpm ingest` (root) runs the `ingest` Turbo task for the api workspace.

## Docker

`apps/api/Dockerfile` builds one image (`trivioq-api`) reused by `api`, `migrate` and every `worker-*` service with a different `command`. See [Docker Deployment](../docker-deployment.md).

## Related docs

[Authentication](../api/authentication.md) · [Endpoints](../api/endpoints.md) · [Workers & queues](../api/workers-and-queues.md) · [Cron jobs](../api/cron-jobs.md) · [AI ingestion](../features/ai-ingestion.md)
