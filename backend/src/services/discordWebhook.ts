import logger from '../utils/logger';
import { publicUrl } from '../utils/publicUrl';
import type { RollResult } from '../utils/dice-parser';

/**
 * Discord Webhook notifications (optional).
 *
 * Reads DISCORD_WEBHOOK_URL from the environment. When unset, every helper is
 * a fast no-op. Errors are logged as warnings and never fail HTTP or socket
 * requests.
 */

function webhookUrl(): string | null {
  const url = process.env.DISCORD_WEBHOOK_URL?.trim();
  if (!url) return null;
  if (!url.startsWith('https://discord.com/api/webhooks/') && !url.startsWith('https://discordapp.com/api/webhooks/')) {
    return null;
  }
  return url;
}

export function isDiscordWebhookConfigured(): boolean {
  return webhookUrl() !== null;
}

interface DiscordEmbed {
  title: string;
  description: string;
  color: number;
  url?: string;
  fields?: Array<{ name: string; value: string; inline?: boolean }>;
  footer?: { text: string };
  timestamp?: string;
}

function sendEmbed(embed: DiscordEmbed): void {
  const url = webhookUrl();
  if (!url) return;

  void fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: 'Arcanasheet',
      embeds: [{ ...embed, timestamp: new Date().toISOString() }],
    }),
    signal: AbortSignal.timeout(5000),
  }).catch((err: unknown) => {
    logger.warn('Failed to send Discord webhook notification', { err });
  });
}

export function notifyDiscordSessionStarted(opts: {
  campaignId: string;
  campaignName: string;
  sessionNumber: number;
  gmName?: string | null;
}): void {
  const url = `${publicUrl()}/campaigns/${opts.campaignId}`;
  const fields: Array<{ name: string; value: string; inline?: boolean }> = [
    { name: 'Campanha', value: opts.campaignName, inline: true },
    { name: 'Sessão', value: `#${opts.sessionNumber}`, inline: true },
  ];
  if (opts.gmName) {
    fields.push({ name: 'Mestre', value: opts.gmName, inline: true });
  }

  sendEmbed({
    title: `🎲 Sessão #${opts.sessionNumber} iniciada!`,
    description: `A mesa **${opts.campaignName}** acabou de começar no Arcanasheet. Entre na mesa e na sala de voz!`,
    color: 0x2e8b57,
    url,
    fields,
    footer: { text: 'Arcanasheet · Clique no título para abrir a mesa' },
  });
}

/**
 * Return 20 or 1 if a kept d20 die rolled a natural 20 or 1 (preferring 20).
 */
export function extractNaturalD20(breakdown: RollResult): 20 | 1 | null {
  let sawOne = false;
  for (const roll of breakdown.rolls) {
    if (roll.type !== 'dice' || roll.sides !== 20 || !roll.kept) continue;
    for (const face of roll.kept) {
      if (face === 20) return 20;
      if (face === 1) sawOne = true;
    }
  }
  return sawOne ? 1 : null;
}

export function notifyDiscordCriticalRoll(opts: {
  campaignName: string;
  rollerName: string;
  expression: string;
  result: number;
  natural: 20 | 1;
  purpose?: string | null;
}): void {
  const isCrit = opts.natural === 20;
  const fields: Array<{ name: string; value: string; inline?: boolean }> = [
    { name: 'Campanha', value: opts.campaignName, inline: true },
    { name: 'Expressão', value: `\`${opts.expression}\``, inline: true },
    { name: 'Total', value: `**${opts.result}**`, inline: true },
  ];
  if (opts.purpose) {
    fields.push({ name: 'Propósito', value: opts.purpose, inline: false });
  }

  sendEmbed({
    title: isCrit ? '✨ 20 NATURAL — Crítico!' : '💀 1 NATURAL — Falha Crítica!',
    description: isCrit
      ? `**${opts.rollerName}** tirou um **20 natural** na mesa **${opts.campaignName}**!`
      : `**${opts.rollerName}** tirou um **1 natural** na mesa **${opts.campaignName}**!`,
    color: isCrit ? 0xd4af37 : 0xc0392b,
    fields,
    footer: { text: 'Arcanasheet · Rolagem ao vivo' },
  });
}
