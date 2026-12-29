// ============================================
// Handout presentation handler: handout.present
// Allows the GM to reveal a campaign document to every connected player.
// ============================================

import { Server } from 'socket.io';
import { AuthenticatedSocket } from '../auth';
import logger from '../../utils/logger';
import { withinCeiling } from '../shared';

export function registerHandoutHandlers(io: Server, socket: AuthenticatedSocket): void {
  socket.on('handout.present', (data: { documentId?: unknown; name?: unknown; filename?: unknown }) => {
    try {
      if (!socket.campaignId) return;
      if (!withinCeiling(socket, 'handout.present')) return;

      if (socket.role !== 'GM') {
        socket.emit('error', { message: 'Only the GM can present handouts to the table' });
        return;
      }

      const documentId = typeof data?.documentId === 'string' ? data.documentId.trim() : '';
      const name = typeof data?.name === 'string' ? data.name.trim().slice(0, 160) : '';
      const filename = typeof data?.filename === 'string' ? data.filename.trim().slice(0, 200) : '';

      if (!documentId || documentId.length > 100 || !name || !filename) {
        socket.emit('error', { message: 'Invalid handout payload' });
        return;
      }

      io.to(socket.campaignId).emit('handout.presented', {
        documentId,
        name,
        filename,
        presentedBy: socket.userId,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error('handout.present failed', { err: error });
    }
  });
}
