import { NextRequest, NextResponse } from 'next/server';
import { env } from 'env';

// ---------------------------------------------------------------------------
// GET /api/auth/google
//
// Initiates the Google OAuth 2.0 authorization code flow entirely server-side.
// Redirects the browser to Google's consent screen. No Firebase client SDK
// or API keys are ever sent to the browser.
//
// The tq_oauth_state cookie is set for CSRF protection and verified in the
// callback handler at /api/auth/google/callback.
// ---------------------------------------------------------------------------

const STATE_COOKIE = 'tq_oauth_state';
const REFERRAL_COOKIE = 'tq_referral';
const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
// Referral codes are short codes (or legacy user UUIDs); reject anything else before storing it.
const REFERRAL_RE = /^[A-Za-z0-9-]{1,64}$/;

export async function GET(req: NextRequest): Promise<NextResponse> {
  const state = crypto.randomUUID();
  const referral = req.nextUrl.searchParams.get('referral');

  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: `${env.APP_URL}/api/auth/google/callback`,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    access_type: 'online',
    prompt: 'select_account',
  });

  const response = NextResponse.redirect(`${GOOGLE_AUTH_URL}?${params.toString()}`);

  response.cookies.set(STATE_COOKIE, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 10, // 10 minutes
    path: '/',
  });

  // Carry the invite code across the Google round trip so a new account is attributed to its referrer.
  if (referral && REFERRAL_RE.test(referral)) {
    response.cookies.set(REFERRAL_COOKIE, referral, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', maxAge: 60 * 10, path: '/' });
  }

  return response;
}
