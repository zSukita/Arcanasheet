// ============================================
// Soundboard handler: soundboard.play
// Synchronized Web Audio SFX triggered by the GM for the whole table.
// ============================================

import { Server } from 'socket.io';
import { AuthenticatedSocket } from '../auth';
import logger from '../../utils/logger';
import { withinCeiling } from '../shared';

export const ALLOWED_SOUNDBOARD_IDS = [
  'door_creak',
  'thunder',
  'sword_clash',
  'heartbeat',
  'fire_crackle',
  'glass_break',
  'footsteps',
  'dark_bell',
  'tavern_cheer',
  'distant_scream',
  'arcane_spell',
  'gold_coins',
] as const;

export type SoundboardEffectId = (typeof ALLOWED_SOUNDBOARD_IDS)[number];

const ALLOWED_SET = new Set<string>(ALLOWED_SOUNDBOARD_IDS);

export function registerSoundboardHandlers(io: Server, socket: AuthenticatedSocket): void {
  socket.on('soundboard.play', (data: { soundId?: unknown }) => {
    try {
      if (!socket.campaignId) return;
      if (!withinCeiling(socket, 'soundboard.play')) return;

      if (socket.role !== 'GM') {
        socket.emit('error', { message: 'Only the GM can trigger soundboard effects' });
        return;
      }

      const soundId = typeof data?.soundId === 'string' ? data.soundId : '';
      if (!ALLOWED_SET.has(soundId)) {
        socket.emit('error', { message: 'Unknown soundboard effect' });
        return;
      }

      io.to(socket.campaignId).emit('soundboard.played', {
        soundId,
        triggeredBy: socket.userId,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error('soundboard.play failed', { err: error });
    }
  });
}
