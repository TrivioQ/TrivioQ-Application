# Friends & Social

## Friendship model

`Friendship { requesterId, addresseeId, status }` with unique `(requesterId, addresseeId)`. Status: `PENDING`, `ACCEPTED`, `BLOCKED`.

| Action | Endpoint | Rules |
| :-- | :-- | :-- |
| List | `GET /v1/friendships` | Returns accepted friends, incoming requests and outgoing requests with `username`, `displayName`, `profilePicture` |
| Send request | `POST /request` `{ addresseeId }` | Cannot target yourself; `400` if a relationship already exists; `403` if blocked |
| Accept | `POST /accept` `{ requestId }` | Only the addressee, only while `PENDING` |
| Decline | `POST /decline` `{ requestId }` | Only the addressee; deletes the record |
| Block | `POST /block` `{ addresseeId }` | Converts/creates a `BLOCKED` row with the blocker as requester |
| Remove | `DELETE /remove/:id` | Either party can remove |
| Find players | `GET /v1/users/search?q=` | Username/display-name search, ≤ 10 results with current relationship status; hides anyone involved in a block in either direction |

## Invite links & referrals

- Each user has a short, unique **`referralCode`** (8 characters, no look-alike characters such as `0/O/1/I`). Existing users were backfilled with a 10-character code derived from their id. `buildInviteLink(webUrl, referralCode)` produces `<WEB_URL>/signup?referral=<code>`. Old links that carry a raw user id are still accepted.
- Mobile (`friends-screen.tsx`) shares the link with the native share sheet; web (`/friends`) shows it with a copy button. `GET /v1/users/me/referrals` returns the code plus counters (`invitedCount`, `rewardedCount`, `pendingCount`, `maxRewards`, `streakTarget`, `tokensEarned`).
- On sign-up with a valid `referralCode`, `/auth/sync` — in **one transaction** — creates the user, a `Referral` row (`PENDING`) and an `ACCEPTED` friendship between referrer and new user, so the friends leaderboard isn't empty on day one. `User.referredById` is also set. An unknown code never blocks sign-up; the response carries `referralApplied: false` so clients can tell the user.
- **Admin visibility:** the admin portal shows referral data on the Users table (Referred By, Referrals count, referral filter) and in the user detail **Referrals** tab. See [Admin portal](admin-portal.md).
- **Reward:** the referrer earns **1 on-demand token**, once per referral, when the referred user reaches the streak target. See [Referral reward](streaks.md#referral-reward).
- **Google sign-in:** web carries the code across the OAuth round trip in a short-lived `tq_referral` cookie (set by `/api/auth/google?referral=`); mobile stores any code it sees and attaches it to the next `/auth/sync`, so Google sign-ups are attributed too.
- **Mobile deep links:** `trivioq://signup?referral=CODE` opens the sign-up screen and stores the code (`src/lib/referral.ts`); the code field is pre-filled and the app tells the user whether the code was applied. Invite links currently point at the **web** sign-up page; opening them in the app needs universal / app links (domain association files + app config) and Android install-referrer support, which are not set up yet — until then a user who installs from the store enters the code by hand.
- **Refer-a-friend UI:** the Friends tab (mobile) and `/friends` (web) show the invite link plus invited / awaiting-reward / rewarded counts and the reward rule.
- There is no same-device / same-IP abuse check — only the account-age gate and per-referrer cap (see Admin → Users → *Heavy referrers* / *At reward cap* to review).

## Friends leaderboard

`GET /v1/leaderboards/friends` and `/me?scope=friends` rank the user against their accepted friends over weekly/monthly/all-time. See [Scoring & leaderboards](scoring-and-leaderboards.md).

## Social notifications

"You moved up to #N" and "<friend> just passed you!" are delivered as `SOCIAL_ACTIVITY` pushes (rate-limited). Users can turn them off in notification preferences.

## Clients

- Web: `/friends` page, `FriendCard`, `use-friendships` hook, leaderboard tabs.
- Mobile: `friends-screen.tsx`, `api/friendships.ts`.
- Admin: the user detail page has a **Friends** tab; admins can inspect and remove friendships (server actions in `friendship-actions.ts`, and `GET /v1/admin/users/:id/friendships` / `DELETE /v1/admin/friendships/:id` in the API).
