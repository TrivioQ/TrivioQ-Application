import type { ConfigContext, ExpoConfig } from 'expo/config';
import fs from 'fs';

/**
 * Expo app config (replaces app.json so ids, plugins and secrets can come from the environment).
 *
 * - Local dev: `pnpm --filter mobile start` loads the repo-root `.env` (dotenv) before this file runs.
 * - EAS builds: set the variables below as EAS environment variables (`eas env:create`), or in eas.json
 *   `env`. APP_ENV is set per build profile in eas.json.
 *
 * Nothing secret belongs in this file. SENTRY_AUTH_TOKEN, for example, is read from the build
 * environment by the Sentry plugin and never written into the config.
 */

type AppEnv = 'development' | 'preview' | 'production';
const APP_ENV: AppEnv = (['development', 'preview', 'production'] as const).find((e) => e === process.env.APP_ENV) ?? 'development';
const isProd = APP_ENV === 'production';

// Application ids are permanent once an app is published to a store — change the default here BEFORE the
// first store submission if `com.trivioq.app` is not the id you registered. Non-production builds get a
// suffix so dev / preview / production can be installed side by side.
const BASE_ID = process.env.APP_IDENTIFIER ?? 'com.trivioq.app';
const SUFFIX = isProd ? '' : `.${APP_ENV === 'preview' ? 'preview' : 'dev'}`;
const NAME = isProd ? 'TrivioQ' : `TrivioQ (${APP_ENV === 'preview' ? 'Preview' : 'Dev'})`;

const BRAND_COLOR = '#EA6B4A'; // average colour of the app icon; used for the adaptive-icon background
const EAS_PROJECT_ID = process.env.EAS_PROJECT_ID; // `eas init` prints it; also set it in the EAS environment
const WEB_HOST = process.env.UNIVERSAL_LINK_HOST; // e.g. "trivioq.com" — enables universal / app links (see docs)

// Google Sign-In (without @react-native-firebase): iOS needs the *reversed* iOS OAuth client id as a URL scheme.
// EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID looks like "1234-abc.apps.googleusercontent.com".
const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
const googleIosUrlScheme = iosClientId ? `com.googleusercontent.apps.${iosClientId.replace('.apps.googleusercontent.com', '')}` : undefined;

// Optional Firebase native config files (only needed if @react-native-firebase is added, e.g. for Analytics).
// Provide them as EAS *file* environment variables; they are ignored when absent.
const fileIfExists = (envName: string, fallback: string): string | undefined => {
  const candidate = process.env[envName] ?? fallback;
  return candidate && fs.existsSync(candidate) ? candidate : undefined;
};
const googleServicesJson = fileIfExists('GOOGLE_SERVICES_JSON', './google-services.json');
const googleServicesPlist = fileIfExists('GOOGLE_SERVICE_INFO_PLIST', './GoogleService-Info.plist');

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: NAME,
  slug: 'trivioq',
  owner: 'trivioq',
  // Marketing version shown in the stores and sent as X-App-Version. Build numbers / version codes are
  // managed remotely by EAS (eas.json → appVersionSource: remote, production autoIncrement).
  version: '1.0.0',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  scheme: 'trivioq',
  icon: './assets/icon.png',
  // OTA updates: a JS update is only delivered to builds with the same runtime version, i.e. the same app version.
  runtimeVersion: { policy: 'appVersion' },
  updates: EAS_PROJECT_ID ? { url: `https://u.expo.dev/${EAS_PROJECT_ID}`, fallbackToCacheTimeout: 0 } : { enabled: false },
  ios: {
    bundleIdentifier: `${BASE_ID}${SUFFIX}`,
    supportsTablet: true,
    googleServicesFile: googleServicesPlist,
    associatedDomains: WEB_HOST ? [`applinks:${WEB_HOST}`] : undefined,
    infoPlist: {
      // The app only uses the OS's standard HTTPS; declaring this skips the export-compliance questionnaire on every upload.
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    package: `${BASE_ID}${SUFFIX}`,
    googleServicesFile: googleServicesJson,
    adaptiveIcon: { foregroundImage: './assets/adaptive-icon.png', backgroundColor: BRAND_COLOR },
    intentFilters: WEB_HOST
      ? [
          {
            action: 'VIEW',
            autoVerify: true,
            data: [{ scheme: 'https', host: WEB_HOST, pathPrefix: '/signup' }],
            category: ['BROWSABLE', 'DEFAULT'],
          },
        ]
      : undefined,
  },
  plugins: [
    'expo-secure-store',
    // Google Sign-In's Swift pods (AppCheckCore) need these dependencies built with module maps; without this
    // `pod install` fails on iOS with "Swift pods cannot yet be integrated as static libraries".
    [
      'expo-build-properties',
      {
        ios: {
          extraPods: [
            { name: 'GoogleUtilities', modular_headers: true },
            { name: 'RecaptchaInterop', modular_headers: true },
          ],
        },
      },
    ],
    ['expo-notifications', { icon: './assets/notification-icon.png', color: BRAND_COLOR }],
    ['expo-image-picker', { photosPermission: 'TrivioQ needs access to your photos so you can choose a profile picture.', cameraPermission: false, microphonePermission: false }],
    [
      'expo-splash-screen',
      {
        image: './assets/splash-icon.png',
        imageWidth: 200,
        resizeMode: 'contain',
        backgroundColor: '#FFFFFF',
        dark: { image: './assets/splash-icon.png', backgroundColor: '#0B1220' },
      },
    ],
    // Skipped (with a warning) until the iOS OAuth client id is configured; Google sign-in then fails on iOS only.
    ...(googleIosUrlScheme ? [['@react-native-google-signin/google-signin', { iosUrlScheme: googleIosUrlScheme }] as [string, object]] : []),
    // Source-map upload for crash reports (GlitchTip is Sentry-compatible; point SENTRY_URL at your instance).
    // The auth token is read from the SENTRY_AUTH_TOKEN build environment variable, never from this file.
    ...(process.env.SENTRY_ORG && process.env.SENTRY_PROJECT ? [['@sentry/react-native/expo', { organization: process.env.SENTRY_ORG, project: process.env.SENTRY_PROJECT, url: process.env.SENTRY_URL ?? 'https://sentry.io/' }] as [string, object]] : []),
    'expo-font',
  ],
  extra: {
    appEnv: APP_ENV,
    eas: EAS_PROJECT_ID ? { projectId: EAS_PROJECT_ID } : undefined,
  },
});
