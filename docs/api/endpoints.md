# REST Endpoints

Base URL: `http://<host>:3013`. All routes are mounted in `apps/api/src/index.ts`. Unless marked **public**, an endpoint requires `Authorization: Bearer <ID token | session cookie>` (`requireSession`). Admin endpoints additionally require `role = ADMIN`.

Errors are JSON `{ error: string, ... }` with conventional status codes. Validation failures return `400` with zod `details`.

## Health & info

| Method | Path | Auth | Description |
| :-- | :-- | :-- | :-- |
| GET | `/health` | public | `SELECT 1` against Postgres → `{ status, database }` |
| GET | `/v1/info` | public | `{ supportEmail, maxDropsPremium, maxDropsFree, minAppVersion: { ios, android }, latestAppVersion, maintenance }` from settings. Cached 60 s. Mobile uses it at launch to show the "update required" screen |
| GET | `/v1/stats` | public | `{ activeLearners, questionsAnswered, activeCategories }` (landing-page counters) |
| GET | `/v1/categories/list` | public | `{ categories: [{ id, name, slug }] }` |
| GET | `/v1/faqs` | public | Active FAQs ordered by `order` |
| GET | `/v1/legal/:slug` | public | Terms (`terms`) or Privacy (`privacy`) document |

## Auth — `/v1/auth`

| Method | Path | Description |
| :-- | :-- | :-- |
| POST | `/sync` | Verify ID token; create/update user; return user + `sessionCookie`. Body (sign-up only): `username`, `displayName`, `dateOfBirth`, `referralCode`. The response includes `referralApplied` (`true`/`false`) when a `referralCode` was sent |
| DELETE | `/` | Schedule account deletion (30 days) |
| POST | `/reactivate` | Cancel a pending deletion |
| POST | `/change-password` | Change Firebase password |

## Users — `/v1/users`

| Method | Path | Description |
| :-- | :-- | :-- |
| GET | `/me` | Profile, tier, score, streak, preferences, active window (as ISO times), `referralCode` |
| GET | `/me/referrals` | Referral code and counters: `referralCode`, `invitedCount`, `rewardedCount`, `pendingCount`, `maxRewards`, `streakTarget`, `tokensEarned` |
| PUT | `/preferences` | Partial update/merge of preferences. Accepts `displayName`, `theme`, `notificationsEnabled`, `language`, `categoryPercentages` (sum 1.0), `difficultyPercentages` (sum 100), `activeWindowStart/End` (`HH:MM`, must be sent together), `targetDropsPerWeek` (1–100) |
| PUT | `/device-token` | `{ devicePushToken, platform? }` — register THIS device's FCM/APNs token. A user can have several devices; a token belongs to one user (re-registering moves it). `devicePushToken: null` only clears the legacy single-token column |
| DELETE | `/device-token` | `{ devicePushToken }` — remove one device's token (call on sign-out, before the session ends) |
| GET | `/me/bootstrap` | `{ me, today, unreadNotifications }` — everything the first screen needs in one request |
| POST | `/me/avatar/upload-url` | `{ contentType, size }` → presigned PUT URL (+ `key`, `headers`). JPEG/PNG/WebP, ≤ 2 MB. `503 AVATAR_UPLOAD_DISABLED` if R2 isn't configured. 10/hour |
| PUT | `/me/avatar` | `{ key }` — verify the uploaded object and set `profilePicture` (the previous file is deleted). 10/hour |
| DELETE | `/me/avatar` | Remove the profile picture |
| GET | `/me/today` | Daily progress ring, `streakAtRisk`, next scheduled drop, empty-state data |
| GET | `/me/recent-drops` | Answered drops, cursor-paginated (`limit`, `cursor`, `result=correct\|incorrect\|revealed`, `category`) |
| GET | `/me/score-history` | Last 12 months of weekly/monthly periods (`period=weekly\|monthly`) |
| GET | `/me/mistakes` | Questions answered wrong / given up on (no correct answer included) |
| POST | `/me/practice/:questionId` | `{ selectedOptionIndex }` — check an answer in review mode; no points or stats change; only previously answered questions |
| GET | `/search?q=` | Find players by username/display name (max 10, hides blocked users) |

## Onboarding — `/v1/onboarding`

| Method | Path | Description |
| :-- | :-- | :-- |
| POST | `/complete` | `{ categoryNames[≥30], activeWindowStart, activeWindowEnd, acceptTrial: true }` → starts the 7-day Premium trial, schedules today's drops, fires an immediate first drop |

## Drops — `/v1/drops`

Two routers are mounted at this prefix (`routes/drop.ts` and `routes/drop-routes.ts`).

| Method | Path | Description |
| :-- | :-- | :-- |
| GET | `/active` | Current unanswered, unexpired drop as `QuestionDropPayload` (choices without `isCorrect`); `204` if none |
| POST | `/:dropId/reveal-question` | Starts the per-difficulty answer timer (idempotent); returns `{ answerDeadline }` |
| POST | `/:dropId/hint` | Returns `{ hintText, hintCost }` and deducts `floor(points × hint_cost_percent%)` from scores. Once per drop |
| POST | `/:dropId/reveal-answer` | Returns `{ correctOptionIndex }`; marks the drop `revealedAnswer` — no points will be awarded |
| POST | `/:dropId/submit` | `{ selectedOptionIndex }` → `{ isCorrect, correctOptionIndex, pointsAwarded, explanation, newStreak, newTotalScore, category, difficulty }` |
| POST | `/on-demand` | Instantly create a drop (Premium / active Plus only). `403 UPGRADE_REQUIRED`, `429` over the daily cap |
| PATCH | `/:id/view` | Mark a drop as viewed |

Status codes: `404` not found/not yours, `400` already answered, `410` expired (past `answerDeadline` or `expirationTime`).

## Leaderboards — `/v1/leaderboards`

| Method | Path | Description |
| :-- | :-- | :-- |
| GET | `/global?period=weekly\|monthly\|alltime` | **Public.** Top 10 from the `UserScore` ledger |
| GET | `/friends?period=` | Top players among you and your accepted friends |
| GET | `/me?period=&scope=global\|friends` | Your rank, score and `pointsToNextRank` |

## Friendships — `/v1/friendships`

| Method | Path | Description |
| :-- | :-- | :-- |
| GET | `/` | Friends, incoming and outgoing requests |
| POST | `/request` | `{ addresseeId }` |
| POST | `/accept` | `{ requestId }` |
| POST | `/decline` | `{ requestId }` (deletes the record) |
| POST | `/block` | `{ addresseeId }` |
| DELETE | `/remove/:id` | Remove a friendship |

## Subscriptions — `/v1/subscriptions`

| Method | Path | Description |
| :-- | :-- | :-- |
| GET | `/status` | `{ currentStatus: PREMIUM\|PLUS\|TRIAL\|FREE, subscriptionExpiresAt, onDemandTokensAvailable, userTimezone, isAutoRenewalEnabled }` |
| POST | `/activate-vault` | `{ daysToActivate }` — burns that many on-demand tokens for Plus days; expiry snaps to 23:59:59 in the user's timezone. `402` if insufficient tokens |

## Notifications — `/v1/notifications`

User routes (registered first so `/inbox` isn't captured by `/:id`):

| Method | Path | Description |
| :-- | :-- | :-- |
| GET | `/unread-count` | `{ unreadCount }` — cheap badge poll (use instead of `/inbox?limit=1`) |
| GET | `/inbox` | Your notifications. `limit` is clamped to 1–100 (default 50), `offset` ≥ 0 |
| POST | `/:id/read`, `/read-all` | Mark read |
| GET / PUT | `/preferences` | Per-type and per-channel preferences |
| POST / DELETE | `/webpush/subscribe` | Register / remove a Web Push subscription |
| GET | `/webpush/public-key` | VAPID public key |

Admin routes in the same router (`requireAdmin`): `GET /`, `GET /templates`, `POST /`, `POST /from-template`, `POST /:id/send`, `GET /:id`, `GET /:id/analytics`, `PUT /:id`, `DELETE /:id`, `POST /templates`, `PUT /templates/:id`.

> The admin portal manages notifications through its own Next.js handlers (`/api/admin/notifications/*`) backed by Prisma rather than these routes.

## FAQs — `/v1/faqs` (admin write)

`GET /admin`, `POST /`, `PATCH /:id`, `DELETE /:id` (admin). Legal documents: `PUT /v1/legal/:slug` (admin).

## Admin — `/v1/admin`

All routes pass `verifyAnyFirebaseToken` + `requireAdmin`.

| Prefix | Description |
| :-- | :-- |
| `PUT /users/:id/tier` | Set tier to `FREE` or `PREMIUM` |
| `GET /users/:id/friendships`, `DELETE /friendships/:id` | Inspect / remove a user's friendships |
| `/cron-jobs` | `GET /`, `GET /:id/executions`, `POST /:id/toggle`, `POST /:id/trigger`, `POST /:id/terminate` |
| `/settings` | `GET /`, `PUT /` — runtime `Setting` rows |
| `/ai-providers` | CRUD + `POST /:id/test` (connection test) |
| `/ai-models` | CRUD |
| `/ingestion-stages` | `GET /`, `PUT /:stage` |
| `/ingestion` | `POST /upload-chunk`, `POST /jobs/finalize` (chunked PDF upload); `GET/POST /jobs`; `GET /jobs/:id`, `/artifact`, `/logs` (SSE stream); `POST /jobs/:id/retry`, `/pause`; `DELETE /jobs/:id` |

## Queue dashboard

`routes/queues.ts` builds a **Bull Board** UI (base path `/admin/queues`) for `drops-queue` and `weekly-leaderboard`. The admin portal's *System → Queues* page embeds `${API_URL}/admin/queues` in an iframe, but the router is **not mounted** in `index.ts` at the time of writing, so the page will not load until it is mounted. The router guards itself with a `tq_auth` cookie admin check.

## Platform behaviour (all `/v1` routes)

- **Rate limits** (Redis-backed, per caller, fixed one-minute windows; callers are identified by a hash of their bearer token / cookie, falling back to IP): **300 req/min** general (the `/v1/admin` tree is exempt), **30/min** on `/v1/auth/*` and `/v1/users/search`, **20/min** on `/v1/friendships/request`. Over the limit → `429 { error: "RATE_LIMITED", retryAfterSec }` with `Retry-After`; responses carry `RateLimit-Limit` / `RateLimit-Remaining`. If Redis is unreachable the limiter lets requests through.
- **Hardening:** `helmet` security headers, gzip/deflate `compression`, JSON bodies limited to **1 MB**, `trust proxy` = 1 hop (Cloudflare Tunnel / reverse proxy), `X-Powered-By` disabled.
- **Pending-deletion accounts:** every `requireSession` route returns `403 { error: "ACCOUNT_PENDING_DELETION" }` for an account scheduled for deletion, even with a still-valid token. `/auth/reactivate` is the way back.
- **App version gate:** mobile sends `X-App-Version` (e.g. `1.2.0`) and `X-App-Platform` (`ios`/`android`). If the version is below the `min_app_version_<platform>` setting the API answers `426 { error: "UPGRADE_REQUIRED", minVersion }`. With `maintenance_mode = true` every non-admin request gets `503 { error: "MAINTENANCE", message }`. `/health`, `/v1/info`, `/v1/legal/*` and `/v1/faqs` are always reachable. Requests without the headers (web, admin) are never blocked by the version check.
- **Idempotency:** send `Idempotency-Key` (8–128 chars of `A-Za-z0-9_-:.`) on `POST /v1/drops/:dropId/{reveal-question,hint,reveal-answer,submit}`, `POST /v1/drops/on-demand` and `POST /v1/friendships/{request,accept,decline,block}`. The first successful (2xx) response is stored for 24 h per user + route + key and replayed on retries (`Idempotent-Replay: true`); a duplicate that arrives while the first is running gets `409 REQUEST_IN_PROGRESS`. Errors are not stored. Without the header behaviour is unchanged. Redis down → fails open.
- **Caching:** `/v1/stats`, `/v1/categories/list`, `/v1/faqs` (unfiltered), `/v1/leaderboards/global` are cached in Redis (30–300 s) and send `Cache-Control: public, max-age=…`; admin edits made directly through the admin portal can take up to 5 minutes to appear. Express adds weak `ETag`s, so clients can revalidate with `If-None-Match`. The user lookup done by `requireSession` is cached for 30 s (cleared immediately on account deletion / reactivation).
