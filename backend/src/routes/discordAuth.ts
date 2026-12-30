/**
 * Discord OAuth 2.0 sign-in: /api/auth/discord
 *
 * Uses the authorization code flow with an encrypted short-lived state cookie
 * (matching routes/openid.ts) so CSRF is blocked and nothing is stored
 * server-side while the user authorizes in Discord.
 */

import type {} from '../types/express';
import { Router, type Request, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { randomBytes } from 'crypto';
import argon2 from 'argon2';
import { z } from 'zod';
import { prisma } from '../config/database';
import { recordSignIn } from './auth';
import { seal, unseal } from '../utils/sealed';
import { regenerateSession, saveSession } from '../utils/session';
import { isSameOriginPath } from '../utils/validation';
import { publicUrl } from '../utils/publicUrl';
import logger from '../utils/logger';

const router = Router();

const FLOW_COOKIE = 'arcanasheet.discord';
const FLOW_PATH = '/api/auth/discord';
const FLOW_MS = 10 * 60 * 1000;

export const discordAuthLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  message: { error: 'Rate Limited', message: 'Too many sign-in attempts, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
});

const FlowSchema = z.object({
  state: z.string(),
  next: z.string(),
  startedAt: z.number(),
});
type Flow = z.infer<typeof FlowSchema>;

function discordConfig(): { clientId: string; clientSecret: string; redirectUri: string } | null {
  const clientId = process.env.DISCORD_CLIENT_ID?.trim();
  const clientSecret = process.env.DISCORD_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  return {
    clientId,
    clientSecret,
    redirectUri: `${publicUrl()}/api/auth/discord/callback`,
  };
}

export function isDiscordAuthConfigured(): boolean {
  return discordConfig() !== null;
}

const cookieOptions = (req: Request) => ({
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: req.secure,
  path: FLOW_PATH,
});

function nextPage(value: unknown): string {
  if (typeof value !== 'string' || value.length > 1024 || !isSameOriginPath(value)) return '/dashboard';
  const url = URL.parse(value, 'http://here');
  return url && url.origin === 'http://here' && !url.pathname.startsWith('//')
    ? `${url.pathname}${url.search}${url.hash}`
    : '/dashboard';
}

function redirectWithError(res: Response, code: string): void {
  res.redirect(`/auth/login?discord_error=${encodeURIComponent(code)}`);
}

function readFlow(req: Request): Flow | null {
  const rawCookie = (req.headers.cookie ?? '')
    .split(';')
    .map((p) => p.trim())
    .find((p) => p.startsWith(`${FLOW_COOKIE}=`));
  if (!rawCookie) return null;
  const text = unseal(FLOW_COOKIE, rawCookie.slice(FLOW_COOKIE.length + 1));
  if (!text) return null;
  try {
    const parsed = FlowSchema.safeParse(JSON.parse(text));
    return parsed.success && Date.now() - parsed.data.startedAt <= FLOW_MS ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * GET /api/auth/discord
 * Public status indicating whether Discord sign-in is configured.
 */
router.get('/', (_req: Request, res: Response) => {
  return res.json({ enabled: isDiscordAuthConfigured() });
});

/**
 * GET /api/auth/discord/login?next=/page
 * Starts Discord OAuth 2.0 flow and redirects browser to Discord authorize page.
 */
router.get('/login', discordAuthLimiter, (req: Request, res: Response) => {
  const cfg = discordConfig();
  if (!cfg) {
    redirectWithError(res, 'not_configured');
    return;
  }

  const state = randomBytes(24).toString('base64url');
  const next = nextPage(req.query.next);
  const flow: Flow = { state, next, startedAt: Date.now() };
  res.cookie(FLOW_COOKIE, seal(FLOW_COOKIE, JSON.stringify(flow)), {
    ...cookieOptions(req),
    maxAge: FLOW_MS,
  });

  const authorizeUrl = new URL('https://discord.com/oauth2/authorize');
  authorizeUrl.searchParams.set('client_id', cfg.clientId);
  authorizeUrl.searchParams.set('response_type', 'code');
  authorizeUrl.searchParams.set('redirect_uri', cfg.redirectUri);
  authorizeUrl.searchParams.set('scope', 'identify email');
  authorizeUrl.searchParams.set('state', state);

  res.redirect(authorizeUrl.toString());
});

/**
 * GET /api/auth/discord/callback
 * Handles Discord OAuth 2.0 redirect, signs in or creates the account, and redirects to `next`.
 */
router.get('/callback', discordAuthLimiter, async (req: Request, res: Response) => {
  const flow = readFlow(req);
  res.clearCookie(FLOW_COOKIE, cookieOptions(req));

  const cfg = discordConfig();
  if (!cfg) {
    redirectWithError(res, 'not_configured');
    return;
  }

  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const state = typeof req.query.state === 'string' ? req.query.state : '';

  if (!flow || !code || !state || state !== flow.state) {
    redirectWithError(res, 'invalid_state');
    return;
  }

  try {
    const tokenRes = await fetch('https://discord.com/api/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        grant_type: 'authorization_code',
        code,
        redirect_uri: cfg.redirectUri,
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!tokenRes.ok) {
      logger.warn('Discord token exchange failed', { status: tokenRes.status });
      redirectWithError(res, 'failed');
      return;
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      redirectWithError(res, 'failed');
      return;
    }

    const userRes = await fetch('https://discord.com/api/users/@me', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
      signal: AbortSignal.timeout(8000),
    });

    if (!userRes.ok) {
      logger.warn('Discord user fetch failed', { status: userRes.status });
      redirectWithError(res, 'failed');
      return;
    }

    const discordUser = (await userRes.json()) as {
      id: string;
      username?: string;
      global_name?: string | null;
      email?: string | null;
      verified?: boolean;
      avatar?: string | null;
    };

    const email = discordUser.email?.trim().toLowerCase();
    if (!email || discordUser.verified === false) {
      redirectWithError(res, 'no_email');
      return;
    }

    let user = await prisma.user.findUnique({ where: { email } });
    if (user && !user.isApproved) {
      redirectWithError(res, 'pending_approval');
      return;
    }

    const avatarUrl = discordUser.avatar
      ? `https://cdn.discordapp.com/avatars/${discordUser.id}/${discordUser.avatar}.png?size=256`
      : null;

    if (!user) {
      const displayName = (discordUser.global_name || discordUser.username || 'Jogador')
        .trim()
        .slice(0, 50);
      const randomPasswordHash = await argon2.hash(randomBytes(32).toString('hex'));
      user = await prisma.user.create({
        data: {
          email,
          displayName,
          passwordHash: randomPasswordHash,
          avatarUrl,
          isApproved: true,
          platformRole: 'USER',
          mustChangePassword: false,
        },
      });
    } else if (!user.avatarUrl && avatarUrl) {
      await prisma.user.update({
        where: { id: user.id },
        data: { avatarUrl },
      });
    }

    await regenerateSession(req);
    req.session.userId = user.id;
    req.session.platformRole = user.platformRole;
    await recordSignIn(req, user.id);
    await saveSession(req);

    res.redirect(flow.next);
  } catch (error) {
    logger.error('Discord OAuth callback error', { err: error });
    redirectWithError(res, 'failed');
  }
});

export default router;
