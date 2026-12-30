import request from 'supertest';
import { createTestApp } from '../../__tests__/helpers/test-app';

const app = createTestApp();

describe('discord OAuth routes', () => {
  const origId = process.env.DISCORD_CLIENT_ID;
  const origSecret = process.env.DISCORD_CLIENT_SECRET;

  afterEach(() => {
    if (origId === undefined) delete process.env.DISCORD_CLIENT_ID;
    else process.env.DISCORD_CLIENT_ID = origId;
    if (origSecret === undefined) delete process.env.DISCORD_CLIENT_SECRET;
    else process.env.DISCORD_CLIENT_SECRET = origSecret;
  });

  it('reports enabled=false when env vars are unset and redirects login with not_configured', async () => {
    delete process.env.DISCORD_CLIENT_ID;
    delete process.env.DISCORD_CLIENT_SECRET;

    const status = await request(app).get('/api/auth/discord');
    expect(status.status).toBe(200);
    expect(status.body).toEqual({ enabled: false });

    const login = await request(app).get('/api/auth/discord/login');
    expect(login.status).toBe(302);
    expect(login.headers.location).toContain('discord_error=not_configured');
  });

  it('reports enabled=true when configured, redirects to Discord authorize, and rejects invalid callback state', async () => {
    process.env.DISCORD_CLIENT_ID = '1234567890';
    process.env.DISCORD_CLIENT_SECRET = 'test-secret';

    const status = await request(app).get('/api/auth/discord');
    expect(status.status).toBe(200);
    expect(status.body).toEqual({ enabled: true });

    const login = await request(app).get('/api/auth/discord/login?next=/dashboard');
    expect(login.status).toBe(302);
    expect(login.headers.location).toContain('https://discord.com/oauth2/authorize');
    expect(login.headers.location).toContain('client_id=1234567890');

    const callback = await request(app).get('/api/auth/discord/callback?code=abc&state=bad');
    expect(callback.status).toBe(302);
    expect(callback.headers.location).toContain('discord_error=invalid_state');
  });
});
