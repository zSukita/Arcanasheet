import {
  extractNaturalD20,
  isDiscordWebhookConfigured,
  notifyDiscordCriticalRoll,
  notifyDiscordSessionStarted,
  notifyDiscordSessionEnded,
} from '../discordWebhook';
import type { RollResult } from '../../utils/dice-parser';

describe('discordWebhook', () => {
  const originalUrl = process.env.DISCORD_WEBHOOK_URL;
  const originalFetch = global.fetch;

  beforeEach(() => {
    delete process.env.DISCORD_WEBHOOK_URL;
    global.fetch = jest.fn().mockResolvedValue({ ok: true }) as unknown as typeof fetch;
  });

  afterAll(() => {
    if (originalUrl === undefined) delete process.env.DISCORD_WEBHOOK_URL;
    else process.env.DISCORD_WEBHOOK_URL = originalUrl;
    global.fetch = originalFetch;
  });

  describe('extractNaturalD20', () => {
    it('returns 20 for a kept natural 20', () => {
      const breakdown: RollResult = {
        expression: '2d20kh1+5',
        rolls: [
          { type: 'dice', notation: '2d20kh1', count: 2, sides: 20, results: [4, 20], kept: [20], total: 20, modifier: 'kh', modifierCount: 1 },
          { type: 'modifier', value: 5 },
        ],
        total: 25,
        formula: '[4, 20] + 5',
      };
      expect(extractNaturalD20(breakdown)).toBe(20);
    });

    it('returns 1 for a kept natural 1', () => {
      const breakdown: RollResult = {
        expression: '1d20+2',
        rolls: [
          { type: 'dice', notation: '1d20', count: 1, sides: 20, results: [1], kept: [1], total: 1 },
          { type: 'modifier', value: 2 },
        ],
        total: 3,
        formula: '[1] + 2',
      };
      expect(extractNaturalD20(breakdown)).toBe(1);
    });

    it('ignores dropped d20 rolls and non-d20 dice', () => {
      const breakdown: RollResult = {
        expression: '2d20kh1+1d6',
        rolls: [
          { type: 'dice', notation: '2d20kh1', count: 2, sides: 20, results: [1, 14], kept: [14], total: 14, modifier: 'kh', modifierCount: 1 },
          { type: 'dice', notation: '1d6', count: 1, sides: 6, results: [1], kept: [1], total: 1 },
        ],
        total: 15,
        formula: '[1, 14] + [1]',
      };
      expect(extractNaturalD20(breakdown)).toBeNull();
    });
  });

  describe('webhook calls', () => {
    it('is a no-op when DISCORD_WEBHOOK_URL is not set', () => {
      expect(isDiscordWebhookConfigured()).toBe(false);
      notifyDiscordSessionStarted({ campaignId: 'cid', campaignName: 'Valeverde', sessionNumber: 1 });
      notifyDiscordCriticalRoll({
        campaignName: 'Valeverde',
        rollerName: 'Aria',
        expression: '1d20',
        result: 20,
        natural: 20,
      });
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it('posts session ended recap embed with Nat 20/1 highlights', () => {
      process.env.DISCORD_WEBHOOK_URL = 'https://discord.com/api/webhooks/123/abc';
      notifyDiscordSessionEnded({
        campaignId: 'cid',
        campaignName: 'Valeverde',
        sessionNumber: 3,
        durationMinutes: 125,
        totalRolls: 28,
        nat20s: ['Lyra'],
        nat1s: ['Thoren'],
        notes: 'O grupo derrotou o necromante!',
      });
      expect(global.fetch).toHaveBeenCalledTimes(1);
      const [, init] = (global.fetch as jest.Mock).mock.calls[0];
      const payload = JSON.parse(init.body as string);
      expect(payload.embeds[0].title).toContain('Sessão #3');
      expect(payload.embeds[0].fields.some((f: { name: string }) => f.name.includes('20 Naturais'))).toBe(true);
    });

    it('posts session started embed when configured', () => {
      process.env.DISCORD_WEBHOOK_URL = 'https://discord.com/api/webhooks/123/abc';
      expect(isDiscordWebhookConfigured()).toBe(true);

      notifyDiscordSessionStarted({
        campaignId: 'cid-123',
        campaignName: 'Valeverde',
        sessionNumber: 4,
        gmName: 'Lucas',
      });

      expect(global.fetch).toHaveBeenCalledTimes(1);
      const [url, init] = (global.fetch as jest.Mock).mock.calls[0] as [string, RequestInit];
      expect(url).toBe('https://discord.com/api/webhooks/123/abc');
      const body = JSON.parse(init.body as string) as { embeds: Array<{ title: string; description: string }> };
      expect(body.embeds[0].title).toContain('Sessão #4');
      expect(body.embeds[0].description).toContain('Valeverde');
    });

    it('posts natural 20 / natural 1 embed when configured', () => {
      process.env.DISCORD_WEBHOOK_URL = 'https://discord.com/api/webhooks/123/abc';
      notifyDiscordCriticalRoll({
        campaignName: 'Valeverde',
        rollerName: 'Aria',
        expression: '1d20+5',
        result: 25,
        natural: 20,
        purpose: 'Ataque',
      });

      expect(global.fetch).toHaveBeenCalledTimes(1);
      const [, init] = (global.fetch as jest.Mock).mock.calls[0] as [string, RequestInit];
      const body = JSON.parse(init.body as string) as { embeds: Array<{ title: string; color: number }> };
      expect(body.embeds[0].title).toContain('20 NATURAL');
      expect(body.embeds[0].color).toBe(0xd4af37);
    });
  });
});
