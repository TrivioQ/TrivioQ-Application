# Mobile (`apps/mobile`)

The primary player client for iOS and Android, built with **Expo SDK 55** / React Native 0.83 (New Architecture, React 19) and React Navigation 7. Native projects are generated (`expo prebuild` / EAS Build) and never committed.

## Stack

React Native · Expo (`expo-notifications`, `expo-device`, `expo-haptics`, `expo-linking`, `expo-localization`, `expo-sharing`, `expo-clipboard`, `expo-image-picker`, `expo-font`) · `lucide-react-native` icons · React Navigation (native stack + bottom tabs) · TanStack Query with async-storage persistence · Firebase JS SDK · axios · `i18next`/`react-i18next` · `react-native-markdown-display` + math rendering · `react-native-svg` · `react-native-view-shot` · `sonner-native` · `@sentry/react-native`.

## App bootstrap (`App.tsx`)

Sentry (`environment` = build profile, errors only, no tracing) → native splash held (`lib/splash.ts`) → `ErrorBoundary` → `GestureHandlerRootView` (needed by `sonner-native`) → `ThemeProvider` → `PersistQueryClientProvider` (AsyncStorage persister; `onlineManager` wired to NetInfo so cached data shows offline, `focusManager` wired to `AppState` so polling pauses in the background) → `AuthProvider` → `NavigationContainer` with deep-link config → `ConfirmProvider` → `Toaster` → `OfflineBanner`. Importing `push-notification-service` sets the foreground notification handler. The entry point is `index.ts` (`registerRootComponent`).

- **Splash:** the native splash stays up until the app knows what to show first — auth state restored and, when signed in, the profile loaded — then `hideSplash()` runs (with a 10 s safety timeout).
- **Error boundary:** a render error shows a "Something went wrong / Try again" screen and is reported to Sentry. It depends on no context, so it still works if the theme or auth provider is what crashed.
- **Sentry:** `Sentry.setUser({ id })` is set on sign-in (opaque id only, never email or name) and cleared on sign-out.
- **Persisted query cache:** stored in AsyncStorage, so personal fields are stripped before writing — the cached profile omits `email` and `dateOfBirth`. Bump `buster` in `App.tsx` when cached shapes change.

## Navigation (`src/navigation/app-navigator.tsx`)

```
Root stack
├─ Auth stack: Login · Signup · Terms · Privacy · FAQ (public)
└─ (signed in)
   ├─ Onboarding           — shown while me.onboardingComplete === false
   └─ Main tabs
      ├─ Home stack:    HomeDashboard · DropActive · Notifications
      ├─ Leaderboard
      ├─ History stack: HistoryHome · ReviewMistakes
      ├─ Friends        — tab badge shows pending friend requests (polled every 60 s)
      └─ Profile stack: ProfileHome · Subscription · Terms · Privacy · Notifications ·
                        Preferences · FAQ · ScoreHistory · Account
```

## Screens (`src/screens`)

| Screen | Purpose |
| :-- | :-- |
| `login-screen`, `signup-screen` | Email/password + Google; sign-up collects username, display name, DOB and optional referral (pre-filled from an invite link). Both link to the public Terms / Privacy screens (also reachable signed-out) |
| `reactivate-screen` | Shown instead of the app when the account is in its 30-day deletion grace period: reactivate or sign out |
| `onboarding-screen` | Categories (≥ 30, with bundles), active window, trial acceptance → `POST /v1/onboarding/complete` |
| `home-dashboard` | Active drop with countdown, streak/at-risk state, the day's drops on a strip, weekly rank, next milestone, "Get a drop now" (paywall when not entitled) |
| `drop-active` | Question UI: reveal + timer, hint, reveal answer, submit, explanation, haptics, milestone modal, share card |
| `history-screen`, `review-mistakes-screen` | Past drops with filters; practice mode |
| `leaderboard-screen` | Global/Friends × Weekly/Monthly/All-time with pinned "your position" |
| `friends-screen` | Friends, requests, search, invite sharing, referral progress (invited / awaiting / rewarded) |
| `notifications-screen` | Inbox with deep-link routing |
| `profile-screen`, `Preferences`, `account-screen` | Profile (with profile-photo upload), categories/difficulty/window/theme, password, delete account |
| `subscription-screen` | Status, token balance, vault activation. **Free-only release:** no upgrade link or plan comparison; points free users at referrals |
| `score-history-screen` | Period history with trend chart |
| `faq-screen`, `terms-screen`, `privacy-screen` | Content from the API |

## Key modules

- `src/api/client.ts` – axios instance (20 s timeout, app-version headers) whose request interceptor attaches `auth.currentUser.getIdToken()`; `api/queries.ts` and `api/friendships.ts` wrap endpoints in React Query hooks.
- `src/context/auth-context.tsx` – Firebase auth state, `/v1/auth/sync`, referral handling, deletion/reactivation (`pendingDeletion`, `reactivateAccount()`); sign-out first unregisters this device's push token and clears the outbox.
- `src/lib/push-notification-service.ts` – permission, device token registration (`PUT /v1/users/device-token`), badge count; `notification-routing.ts` maps push `data` to screens.
- `src/lib/app-info.ts`, `app-status.ts` + `components/app-status-screen.tsx` – every request carries `X-App-Version` / `X-App-Platform`. At launch the app asks `GET /v1/info` for the minimum supported version, and the API client flips the same state on any `426` / `503 MAINTENANCE`, replacing the app with a blocking *Update required* (opens the store) or *Maintenance* screen. Set the minimums in Admin → App Settings.
- `src/lib/outbox.ts` – offline outbox. `sendOrQueue` sends a write; if there is no connection it is persisted and replayed in order on reconnect / sign-in with the same `Idempotency-Key`. Used for notification mark-as-read, notification preferences and friend request/accept/decline (those mutations use `networkMode: 'always'` so they reach the outbox instead of pausing in memory). Items are per-user and wiped on sign-out. **Not** used for answering drops — the answer timer is server-side — which instead send deterministic idempotency keys. Writes the server rejects (4xx) are dropped; network failures retry; 5xx retry up to 5 times.
- `src/lib/referral.ts` – captures `?referral=CODE` from deep links (`trivioq://signup?referral=CODE`) into storage; the auth context attaches it to `/v1/auth/sync` (so Google sign-ups count) and clears it once the API accepted it.
- `useMe()` calls `GET /v1/users/me/bootstrap` (profile + today + unread count in one request) and seeds the `today` and `notifications-unread` queries; the tab badge polls the cheap `GET /v1/notifications/unread-count`.
- `src/config/env.ts` – reads `EXPO_PUBLIC_*`; throws if `EXPO_PUBLIC_API_URL` is missing; rewrites localhost to `10.0.2.2` on Android.
- `src/theme` + `context/ThemeContext.tsx` – light/dark/system tokens: `colors.ts` (same names and values as the web app's CSS variables), `radius.ts`, `fonts.ts`. Every text pair is at least 4.5:1; keep it that way when changing a colour.
- Fonts are Gabarito (headings) and Figtree (text), loaded in `App.tsx` before the first render. Each weight is its own font family, so pick a `Text` variant instead of setting `fontWeight`.
- Icons come from `components/icons.ts`, which imports each Lucide icon by path so the bundle only holds the ones in use. Use these instead of emojis.
- `useConfirm()` inside a screen presented as a modal needs a `ConfirmProvider` in that screen (see `drop-active.tsx`): iOS won't show the app-level dialog while a modal is open.
- `src/i18n` – English strings (`en.json`).
- Components: `ui` (buttons, cards, fields, dialogs), `day-strip`, `drop-row`, `notification-row`, `paywall-dialog`, `legal-document`, `logo`, `score-trend-chart`, `milestone-modal`, `share-card`, `confirm-modal`, `offline-banner`, `category-picker`, `time-picker-field`, `markdown-text`, `notification-bell`, `push-notification-settings`.

## Environment

Client config comes from `EXPO_PUBLIC_*` variables (inlined into the JS bundle at build time — **never put a secret in one**). Locally they are read from the root `.env` (`dotenv -e ../../.env -- expo …`); in EAS builds they come from EAS environment variables (below). See [Getting Started](../getting-started.md#variable-reference) for the list. `app.config.ts` additionally reads these **build-time** variables:

| Variable | Purpose |
| :-- | :-- |
| `APP_ENV` | `development` / `preview` / `production`. Set per profile in `eas.json`. Controls the app name, application id suffix and Sentry `environment` |
| `APP_IDENTIFIER` | Base iOS bundle id / Android package. Default `com.trivioq.app`. **Permanent once published — set it before the first store submission** |
| `EAS_PROJECT_ID` | From `eas init`. Enables OTA updates (`updates.url`) |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | iOS OAuth client id. Used by `GoogleSignin.configure` and, reversed, as the iOS URL scheme. Without it Google sign-in doesn't work on iOS |
| `UNIVERSAL_LINK_HOST` | e.g. `trivioq.com`. Adds the iOS associated domain and an Android verified `https://<host>/signup` intent filter (the web host must also serve `apple-app-site-association` / `assetlinks.json` — not done yet) |
| `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_URL`, `SENTRY_AUTH_TOKEN` | Source-map upload for crash reports (GlitchTip is Sentry-compatible). The plugin is only added when org and project are set; the **token is read from the build environment and never written to the config** |
| `GOOGLE_SERVICES_JSON`, `GOOGLE_SERVICE_INFO_PLIST` | Optional Firebase native config files — only needed if `@react-native-firebase` is added (e.g. Analytics). Ignored when absent |

Debug and preview builds get a different application id (`….dev`, `….preview`) and name, so all three can be installed side by side.

## Running locally

```bash
pnpm --filter mobile ios       # build + run a development build on a simulator / device (needs Xcode)
pnpm --filter mobile android   # same for Android (needs Android Studio / a device)
pnpm --filter mobile start     # start only the Metro dev server for an installed dev build
```

The app cannot run in Expo Go (native modules). Point `EXPO_PUBLIC_API_URL` at an address the device can reach (LAN IP; the Android emulator's `localhost` is rewritten to `10.0.2.2` automatically). Useful checks:

```bash
pnpm --filter mobile typecheck          # tsc
pnpm --filter mobile exec expo install --check   # dependency versions match the SDK
npx expo-doctor                          # project health (20 checks)
pnpm --filter mobile exec expo export --platform android --platform ios --output-dir /tmp/out   # production Hermes bundle
```

The last one is also run in CI (`mobile-bundle` job): it compiles to Hermes bytecode like a store build and catches dependencies that only break in production.

## Building & releasing

Builds and updates run on [EAS](https://docs.expo.dev/eas/). One-time setup:

1. `npm i -g eas-cli`, `eas login`, then `eas init` in `apps/mobile` (prints the project id → set `EAS_PROJECT_ID`).
2. Create the environment variables per environment (`development`, `preview`, `production`): `eas env:create` for each `EXPO_PUBLIC_*` value above plus `APP_IDENTIFIER`, `EAS_PROJECT_ID`, Sentry values (the token as a *secret*).
3. Register the app in App Store Connect and Google Play Console with the same ids; `eas credentials` manages signing keys. For Google sign-in add the app's SHA-1 (Android) and iOS client id to the Google Cloud OAuth consent / credentials.

| Profile (`eas.json`) | Use | Notes |
| :-- | :-- | :-- |
| `development` | Dev client on a device, hot reload | `distribution: internal`, Android APK, channel `development` |
| `preview` | Internal testers (TestFlight / APK link) | `distribution: internal`, channel `preview` |
| `production` | Store release | Android App Bundle, `autoIncrement` build number / version code (managed remotely), channel `production` |

```bash
pnpm --filter mobile build:dev        # eas build --profile development
pnpm --filter mobile build:preview
pnpm --filter mobile build:prod
pnpm --filter mobile submit:ios       # eas submit (Android: submit:android, internal track, draft)
pnpm --filter mobile update:preview -- "Fix typo"   # OTA JS update to the preview channel
```

**Versions:** the marketing version (`version` in `app.config.ts`, currently `1.0.0`) is what users see and what the app sends as `X-App-Version`; build numbers are handled by EAS. `runtimeVersion` uses the `appVersion` policy, so an OTA update only reaches builds with the same app version — bump `version` whenever native code or dependencies change. To force old builds to update, raise `min_app_version_ios` / `min_app_version_android` in Admin → App Settings ([Database](../database.md#runtime-settings)).

## Security notes

- The Firebase session (including the refresh token) is stored in the OS keychain / keystore via `expo-secure-store` (`lib/secure-persistence.ts`): keys are encoded, values chunked, an older AsyncStorage session is migrated on first launch (existing users stay signed in), and on a fresh install the stored session is wiped (iOS keeps keychain items across uninstall).
- Notification permission is requested **once, after onboarding, with an explanation** (`components/push-prompt.tsx`), not right after sign-in. Sign-in only registers the device if permission was already granted, the OS token-rotation listener re-registers new tokens, and sign-out removes this device's token.
- Links inside rendered question content only open `http`, `https` and `mailto` (`isSafeLink` in `components/markdown-text.tsx`).

## Math rendering

Questions can contain LaTeX (`$…$`, `$$…$$`). `markdown-it-math/no-default-renderer` only *tokenises* the markdown; `react-native-math-view` draws it. **Do not use `markdown-it-mathjax3`**: v5 is Node-only (it requires `node:util` and a native `deasync` addon) and pulls MathJax's speech engine into the bundle, which uses top-level `await` and makes the Hermes compile fail — a production-only failure that dev mode hides. The default `markdown-it-math` entry has the same top-level-`await` problem, which is why the `no-default-renderer` entry is imported. `react-native-math-view` is unmaintained (see Known gaps).

## Known gaps

- **Only run on an iOS simulator, with a stubbed sign-in and a mock API.** Every screen was checked there in light and dark. Still to do on real devices: `pnpm --filter mobile build:dev`, then walk through sign-in (email + Google), push and avatar upload. Android has never been launched (its production bundle builds).
- **Local iOS builds with Xcode 27 fail** because some pods target iOS versions below 15, which that Xcode rejects. Building with `IPHONEOS_DEPLOYMENT_TARGET=15.1` works; the project itself doesn't set this yet.
- `react-native-math-view` (math drawing) is unmaintained. It draws correctly on the iOS simulator under the New Architecture but is untested on Android; if it misbehaves, replace it (e.g. a WebView-based KaTeX renderer).
- The app icon source (`assets/logo.png`) is only 512 px; `icon.png`, `adaptive-icon.png` and `splash-icon.png` were derived from it by upscaling. Replace them with proper 1024 px masters before the store listing.
- Universal / app links for invite URLs and Android install-referrer capture are not set up; invite codes only arrive via the `trivioq://` scheme or manual entry. `UNIVERSAL_LINK_HOST` already adds the app side — the web host still needs to serve the association files.
- Avatars are shown on the profile screen only (not friends / leaderboards), and need the `R2_*` API configuration plus a CORS rule allowing `PUT` on the bucket.
- Expo SDK 55 is two releases behind the latest (58); upgrade with `npx expo install expo@latest --fix` once a build pipeline is verified.
