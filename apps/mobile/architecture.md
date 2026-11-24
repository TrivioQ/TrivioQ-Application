# TrivioQ Mobile (`apps/mobile`)

The Mobile app is the primary client for end-users to participate in trivia drops on iOS and Android devices.

## Technical Stack

- **Framework:** React Native 0.83 with Expo SDK 55 (New Architecture, React 19), built with EAS — see `docs/apps/mobile.md`
- **Navigation:** React Navigation 7 (Native Stack, Bottom Tabs)
- **Key Dependencies:** Firebase, React Query (data fetching), i18next (localization), AsyncStorage (query cache) and expo-secure-store (Firebase session), React Native Markdown Display (questions with LaTeX via `markdown-it-math` + `react-native-math-view`).

## Key Functionalities

- **Authentication:** Login and Signup screens (including Google Sign-In).
- **Home Dashboard:** Displays current status, active drops, and upcoming trivia sessions.
- **Drop Active:** The core game screen where users answer trivia questions during a live drop.
- **History:** Displays a user's past performance and answered drops.
- **Leaderboard:** Shows global and potentially local rankings.
- **Notifications:** In-app inbox for system alerts and drop reminders.
- **Profile & Preferences:** User account settings, avatar management, and app preferences (like theme/language).
- **Subscription:** Screen for users to purchase and manage premium features or access.
- **Legal:** Viewing Privacy Policy and Terms of Service.
