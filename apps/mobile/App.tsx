import * as Sentry from '@sentry/react-native';

import { APP_ENV } from './src/lib/app-info';

Sentry.init({
  dsn: process.env.EXPO_PUBLIC_SENTRY_DSN, // no DSN → Sentry stays inert (local dev)
  environment: APP_ENV, // development | preview | production — keeps dev noise out of production issues
  // release / dist are filled in automatically from the native app version + build number.
  sendDefaultPii: false,
  enableNativeCrashHandling: true,
  patchGlobalPromise: true,
  tracesSampleRate: 0, // errors only; performance tracing would cost event quota for little value here
});

import React from 'react';
import { AppState, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { QueryClient, focusManager, onlineManager } from '@tanstack/react-query';
import { PersistQueryClientProvider, type PersistedClient } from '@tanstack/react-query-persist-client';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { NavigationContainer, LinkingOptions } from '@react-navigation/native';
import * as Linking from 'expo-linking';
import * as Notifications from 'expo-notifications';
import './src/i18n';

import { AuthProvider } from './src/context/auth-context';
import { env } from './src/config/env';
import { captureReferralFromUrl } from './src/lib/referral';
import { AppNavigator, RootStackParamList } from './src/navigation/app-navigator';
import { ConfirmProvider } from './src/components/confirm-modal';
import { OfflineBanner } from './src/components/offline-banner';
import './src/lib/push-notification-service'; // sets the foreground notification handler
import { Toaster } from 'sonner-native';
import { ErrorBoundary } from './src/components/error-boundary';
import { holdSplash } from './src/lib/splash';

// Keep the native splash up until the navigator knows what to render first (see lib/splash.ts).
holdSplash();

// Pause queries/mutations while offline and resume on reconnect.
onlineManager.setEventListener((setOnline) => NetInfo.addEventListener((state) => setOnline(!!state.isConnected)));

// React Query's "window focus" on mobile is the app being in the foreground. Wiring it to AppState makes
// the 30-60 s polling intervals pause while the app is backgrounded (saving battery, data and API load)
// and refetch when the user comes back.
focusManager.setEventListener((handleFocus) => {
  const subscription = AppState.addEventListener('change', (state) => handleFocus(state === 'active'));
  return () => subscription.remove();
});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Keep cached data around long enough to be useful on the next cold start.
      gcTime: 24 * 60 * 60 * 1000,
      networkMode: 'offlineFirst',
    },
  },
});

// Cached server data is restored on launch so screens render instantly (and
// offline) while fresh data loads. Bump `buster` when cached shapes change.
// The cache sits in plain AsyncStorage, so personal fields are stripped before it is written: the cached
// profile keeps what the UI needs offline but not the email address or date of birth.
const SENSITIVE_ME_FIELDS = ['email', 'dateOfBirth'];
function scrubClient(client: PersistedClient): string {
  const queries = client.clientState.queries.map((query) => {
    if (query.queryKey[0] !== 'userMe' || !query.state.data || typeof query.state.data !== 'object') return query;
    const data = { ...(query.state.data as Record<string, unknown>) };
    SENSITIVE_ME_FIELDS.forEach((field) => delete data[field]);
    return { ...query, state: { ...query.state, data } };
  });
  return JSON.stringify({ ...client, clientState: { ...client.clientState, queries } });
}

const persister = createAsyncStoragePersister({ storage: AsyncStorage, key: 'trivioq-query-cache', serialize: scrubClient });
const NEVER_PERSIST = new Set(['activeDrop', 'userSearch', 'publicStats']);

const prefix = Linking.createURL('/');

const linking: LinkingOptions<RootStackParamList> = {
  // The web origin only takes effect once universal / app links are configured for the domain.
  prefixes: [prefix, 'trivioq://', env.WEB_URL.replace(/\/+$/, '')],
  config: {
    screens: {
      Auth: {
        screens: {
          Login: 'login',
          Signup: 'signup',
        },
      },
      Onboarding: 'welcome',
      Main: {
        screens: {
          Home: {
            screens: {
              HomeDashboard: 'home',
              DropActive: 'drop/:dropId',
              Notifications: 'notifications',
            },
          },
          Leaderboard: 'leaderboard',
          History: {
            screens: {
              HistoryHome: 'history',
              ReviewMistakes: 'review',
            },
          },
          Friends: 'friends',
          Profile: {
            screens: {
              ProfileHome: 'profile',
              Preferences: 'preferences',
              Subscription: 'subscription',
              ScoreHistory: 'score-history',
              Account: 'account',
            },
          },
        },
      },
    },
  },
  async getInitialURL() {
    let url = await Linking.getInitialURL();
    if (url != null) {
      await captureReferralFromUrl(url); // invite link that launched the app
      return url;
    }

    // Check if the app was opened via a push notification
    const response = await Notifications.getLastNotificationResponseAsync();
    if (response) {
      return urlForNotificationData(response.notification.request.content.data);
    }
    return null;
  },
  subscribe(listener: (url: string) => void) {
    const onReceiveURL = ({ url }: { url: string }) => {
      captureReferralFromUrl(url).catch(() => undefined); // invite link opened while the app was running
      listener(url);
    };
    const linkingSubscription = Linking.addEventListener('url', onReceiveURL);

    // Tapping a notification opens the screen it points at (drop → question drop screen).
    const notificationSubscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const url = urlForNotificationData(response.notification.request.content.data);
      if (url) listener(url);
    });

    return () => {
      linkingSubscription.remove();
      notificationSubscription.remove();
    };
  },
};

/** Maps push payload `data` to a deep link (drop, leaderboard, home). */
function urlForNotificationData(data: Record<string, any> | undefined): string | null {
  if (!data) return null;
  if (data.dropId) return `${prefix}drop/${data.dropId}`;
  if (data.screen === 'leaderboard') return `${prefix}leaderboard`;
  if (data.screen === 'home') return `${prefix}home`;
  return null;
}

import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { DefaultTheme, DarkTheme as NavDarkTheme } from '@react-navigation/native';

function RootNavigation() {
  const { colorScheme } = useTheme();

  return (
    <NavigationContainer linking={linking} theme={colorScheme === 'dark' ? NavDarkTheme : DefaultTheme}>
      <AppNavigator />
      <OfflineBanner />
    </NavigationContainer>
  );
}

function App() {
  return (
    <ErrorBoundary>
      {/* sonner-native's toasts need a gesture-handler root (and react-native-reanimated, now a declared dependency) */}
      <GestureHandlerRootView style={styles.root}>
        <ThemeProvider>
          <PersistQueryClientProvider
            client={queryClient}
            persistOptions={{
              persister,
              maxAge: 24 * 60 * 60 * 1000,
              buster: 'v3', // v3: profile cache no longer stores email / date of birth — discards older caches that did
              dehydrateOptions: { shouldDehydrateQuery: (q) => q.state.status === 'success' && !NEVER_PERSIST.has(String(q.queryKey[0])) },
            }}
          >
            <AuthProvider>
              <ConfirmProvider>
                <RootNavigation />
                <Toaster />
              </ConfirmProvider>
            </AuthProvider>
          </PersistQueryClientProvider>
        </ThemeProvider>
      </GestureHandlerRootView>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });

export default Sentry.wrap(App);
