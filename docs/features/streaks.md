# Streaks & Milestones

## Rules

- `User.currentStreak` is the number of **consecutive correct answers**.
- A correct answer increments it; a wrong answer, or an answer after revealing the solution, resets it to **0** (done inside the answer transaction in `POST /v1/drops/:dropId/submit`).
- The streak is per answer, not per calendar day — there is no separate "daily streak" tracker in the schema.

## Milestones

`STREAK_MILESTONES = [3, 7, 14, 30, 50, 100, 200, 365]` (`@trivioq/shared-types/client-utils`). After a correct answer the clients call `reachedStreakMilestone(newStreak)`; when it returns a number they show the **milestone modal** (confetti dialog on web, full-screen celebration with accessibility announcement on mobile) with a share call-to-action.

## Streak at risk

- `GET /v1/users/me/today` returns `streakAtRisk = currentStreak > 0 && answeredToday === 0`, used for the warning state on the home screen/dashboard.
- The hourly **Streak At Risk Reminder** cron sends a `STREAK_REMINDER` push ("Your N-day streak is at risk 🔥") to users with a live streak, no answers today, and an active window that closes within ~2 hours — at most once per UTC day. Users can switch it off with the `streakReminder` notification preference.

## Mastery day

The planner marks `isMasteryDay` when `currentStreak > 0 && currentStreak % 7 === 0` and passes it in the `drops-queue` payload. The drop worker currently receives but does not act on the flag, so it has no gameplay effect yet.

## Referral reward

`grantReferralRewardIfEligible(userId)` in `services/referral-service.ts` is called (fire-and-forget) after every correct answer in `POST /v1/drops/:dropId/submit`. It rewards the referrer with **1 on-demand token** when **all** of these hold:

- the user has a `Referral` row with `status = PENDING`;
- `currentStreak >= referral_streak_target` (default **3** correct answers in a row — the streak counts consecutive correct answers, not calendar days);
- the referred account is at least `referral_min_account_age_hours` old (default **24**), so a brand-new throwaway account cannot trigger it instantly;
- the referrer has fewer than `referral_max_rewards_per_user` rewarded referrals (default **10**).

The `PENDING → REWARDED` change is an atomic claim inside a transaction, so each referral pays out **exactly once**, even if the streak is broken and rebuilt or two answers race. If the age gate or cap blocks the reward, it is retried on later correct answers (the streak check is `>=`). The referrer is notified through the normal notification pipeline as a `SOCIAL_ACTIVITY` notification with `data.kind = "REFERRAL_REWARD"` (in-app inbox + push, honouring their notification preferences). All three thresholds are `Setting` rows editable in **Admin → App Settings**; the defaults above apply when a row does not exist.
