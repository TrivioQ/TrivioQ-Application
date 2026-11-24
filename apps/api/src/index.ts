import './config/env'; // Trigger dev server reload after sync fallback update
import * as Sentry from '@sentry/node';
import { nodeProfilingIntegration } from '@sentry/profiling-node';
import { expressIntegration } from '@sentry/node';

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  integrations: [expressIntegration(), nodeProfilingIntegration(), Sentry.captureConsoleIntegration({ levels: ['error', 'warn'] })],
  sendDefaultPii: false,
  beforeSend(event) {
    const sensitiveKeys = ['email', 'firebaseUid', 'password'];
    function scrub(obj: unknown) {
      if (!obj || typeof obj !== 'object') return;
      for (const key of Object.keys(obj as Record<string, unknown>)) {
        if (sensitiveKeys.includes(key)) {
          (obj as Record<string, unknown>)[key] = '[Filtered]';
        } else {
          scrub((obj as Record<string, unknown>)[key]);
        }
      }
    }
    scrub(event);
    return event;
  },
});

import express, { Request, Response } from 'express';
import helmet from 'helmet';
import compression from 'compression';
import { rateLimit } from './middleware/rate-limit';
import { appVersionGate } from './middleware/app-version';
process.env.TZ = 'UTC';
import { prisma } from '@trivioq/database';

import userRoutes from './routes/user';
import dropRoutes from './routes/drop';
import dropLifecycleRoutes from './routes/drop-routes';
import leaderboardRoutes from './routes/leaderboard';
import authRoutes from './routes/auth';
import adminRoutes from './routes/admin';
import faqRoutes from './routes/faq';
import legalRoutes from './routes/legal';
import subscriptionRoutes from './routes/subscription-routes';
import notificationRoutes from './routes/notifications';
import categoriesRoutes from './routes/categories-routes';
import onboardingRoutes from './routes/onboarding-routes';
import statsRoutes from './routes/stats';
import friendshipsRoutes from './routes/friendships';
import { env } from './config/env';
import { getSetting, getSettingNumber } from './utils/settings';
import { initLeaderboardWorker } from './workers/leaderboard-worker';

const app = express();
const port = env.PORT;

// Behind Cloudflare Tunnel / a reverse proxy: trust one hop so req.ip is the client.
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet());
app.use(compression());
app.use(express.json({ limit: '1mb' }));

// Retire old app builds / maintenance mode (see middleware/app-version.ts).
app.use(appVersionGate);

// ── Rate limiting (Redis-backed, fails open) ─────────────────────────────────
// Admin traffic (ingestion SSE, uploads) is exempt from the general limiter.
const generalLimiter = rateLimit({ name: 'general', max: 300, windowSec: 60 });
app.use('/v1', (req, res, next) => (req.path.startsWith('/admin') ? next() : generalLimiter(req, res, next)));
app.use('/v1/auth', rateLimit({ name: 'auth', max: 30, windowSec: 60 }));
app.use('/v1/users/search', rateLimit({ name: 'user-search', max: 30, windowSec: 60 }));
app.use('/v1/friendships/request', rateLimit({ name: 'friend-request', max: 20, windowSec: 60 }));

app.use('/v1/auth', authRoutes);
app.use('/v1/users', userRoutes);
app.use('/v1/drops', dropRoutes);
app.use('/v1/drops', dropLifecycleRoutes);
app.use('/v1/leaderboards', leaderboardRoutes);
app.use('/v1/admin', adminRoutes);
app.use('/v1/faqs', faqRoutes);
app.use('/v1/legal', legalRoutes);
app.use('/v1/subscriptions', subscriptionRoutes);
app.use('/v1/notifications', notificationRoutes);
app.use('/v1/categories', categoriesRoutes);
app.use('/v1/onboarding', onboardingRoutes);
app.use('/v1/stats', statsRoutes);
app.use('/v1/friendships', friendshipsRoutes);
app.get('/health', async (req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ status: 'ok', database: 'connected' });
  } catch (error) {
    res.status(500).json({ status: 'error', database: 'disconnected', error: String(error) });
  }
});

// Public app metadata — consumed by mobile clients for support contact etc.
app.get('/v1/info', async (req: Request, res: Response) => {
  try {
    const supportEmail = await getSetting('support_email', 'support@trivioq.com');
    const maxDropsPremium = await getSettingNumber('max_drops_premium', 100);
    const maxDropsFree = await getSettingNumber('max_drops_free', 7);
    const [minVersionIos, minVersionAndroid, latestVersion, maintenance] = await Promise.all([
      getSetting('min_app_version_ios', '0.0.0'),
      getSetting('min_app_version_android', '0.0.0'),
      getSetting('latest_app_version', ''),
      getSetting('maintenance_mode', 'false'),
    ]);
    res.setHeader('Cache-Control', 'public, max-age=60');
    res.json({
      supportEmail,
      maxDropsPremium,
      maxDropsFree,
      // Mobile compares its own version against these to show a "please update" screen.
      minAppVersion: { ios: minVersionIos, android: minVersionAndroid },
      latestAppVersion: latestVersion || null,
      maintenance: maintenance === 'true',
    });
  } catch (error) {
    console.error('Failed to fetch app info:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

import { registerAllCrons } from './crons/registry';

Sentry.setupExpressErrorHandler(app);

// Register crons in API so manual triggers work
registerAllCrons();

initLeaderboardWorker();

app.listen(Number(port), () => {
  console.log(`API server listening on port ${port}`);
});
