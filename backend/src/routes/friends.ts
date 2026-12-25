import { Router, type Response } from 'express';
import { z } from 'zod';
import { prisma } from '../config/database';
import { authenticated } from '../middleware/compose';
import type { AuthenticatedRequest } from '../middleware/rbac';
import { clearPresence, getPresence, isInvisible, recordPresence } from '../services/presence';
import { INVITE_SEARCH_MAX_RESULTS, INVITE_SEARCH_MIN_LENGTH } from '../validators/inviteSearchLimits';
import logger from '../utils/logger';

const router = Router();

const FriendRequestSchema = z.object({
  userId: z.string().uuid(),
});

const PresenceUpdateSchema = z.object({
  state: z.enum(['online', 'in_campaign', 'offline']).optional(),
  invisible: z.boolean().optional(),
  campaignName: z.string().trim().max(120).nullable().optional(),
});

const STATUS_ORDER: Record<'in_campaign' | 'online' | 'offline', number> = {
  in_campaign: 0,
  online: 1,
  offline: 2,
};

/**
 * GET /api/friends
 * List accepted friends (with live presence), incoming requests, and outgoing requests.
 */
router.get('/', authenticated, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.session.userId!;

    const rows = await prisma.friendship.findMany({
      where: {
        OR: [{ requesterId: userId }, { addresseeId: userId }],
      },
      include: {
        requester: { select: { id: true, displayName: true, avatarUrl: true } },
        addressee: { select: { id: true, displayName: true, avatarUrl: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const friends = rows
      .filter((r) => r.status === 'ACCEPTED')
      .map((r) => {
        const other = r.requesterId === userId ? r.addressee : r.requester;
        const presence = getPresence(other.id);
        return {
          friendshipId: r.id,
          userId: other.id,
          displayName: other.displayName,
          avatarUrl: other.avatarUrl,
          status: presence.status,
          campaignName: presence.campaignName,
          since: r.updatedAt.toISOString(),
        };
      })
      .sort((a, b) => {
        const diff = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
        return diff !== 0 ? diff : a.displayName.localeCompare(b.displayName, 'pt-BR');
      });

    const incoming = rows
      .filter((r) => r.status === 'PENDING' && r.addresseeId === userId)
      .map((r) => ({
        friendshipId: r.id,
        userId: r.requester.id,
        displayName: r.requester.displayName,
        avatarUrl: r.requester.avatarUrl,
        createdAt: r.createdAt.toISOString(),
      }));

    const outgoing = rows
      .filter((r) => r.status === 'PENDING' && r.requesterId === userId)
      .map((r) => ({
        friendshipId: r.id,
        userId: r.addressee.id,
        displayName: r.addressee.displayName,
        avatarUrl: r.addressee.avatarUrl,
        createdAt: r.createdAt.toISOString(),
      }));

    return res.json({
      friends,
      incoming,
      outgoing,
      invisible: isInvisible(userId),
    });
  } catch (error) {
    logger.error('Error listing friends', { err: error });
    return res.status(500).json({ error: 'Internal Server Error', message: 'Falha ao carregar lista de amigos' });
  }
});

/**
 * GET /api/friends/search?q=name
 * Search accounts by display name (never exposes emails).
 */
router.get('/search', authenticated, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.session.userId!;
    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!rawQuery) {
      return res.json({ users: [], hasMore: false });
    }

    const existing = await prisma.friendship.findMany({
      where: {
        OR: [{ requesterId: userId }, { addresseeId: userId }],
      },
      select: { requesterId: true, addresseeId: true },
    });

    const excludedIds = new Set<string>([userId]);
    for (const row of existing) {
      excludedIds.add(row.requesterId);
      excludedIds.add(row.addresseeId);
    }

    const nameFilter =
      rawQuery.length >= INVITE_SEARCH_MIN_LENGTH
        ? { contains: rawQuery, mode: 'insensitive' as const }
        : { equals: rawQuery, mode: 'insensitive' as const };

    const matches = await prisma.user.findMany({
      where: {
        id: { notIn: [...excludedIds] },
        isApproved: true,
        displayName: nameFilter,
      },
      select: { id: true, displayName: true, avatarUrl: true },
      orderBy: { displayName: 'asc' },
      take: INVITE_SEARCH_MAX_RESULTS + 1,
    });

    const hasMore = matches.length > INVITE_SEARCH_MAX_RESULTS;
    return res.json({
      users: hasMore ? matches.slice(0, INVITE_SEARCH_MAX_RESULTS) : matches,
      hasMore,
    });
  } catch (error) {
    logger.error('Error searching users for friends', { err: error });
    return res.status(500).json({ error: 'Internal Server Error', message: 'Falha ao buscar jogadores' });
  }
});

/**
 * POST /api/friends/requests
 * Send a friend request (auto-accepts if the other user already requested you).
 */
router.post('/requests', authenticated, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const parsed = FriendRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Bad Request', message: 'ID de usuário inválido' });
    }

    const userId = req.session.userId!;
    const targetId = parsed.data.userId;

    if (targetId === userId) {
      return res.status(400).json({ error: 'Bad Request', message: 'Você não pode adicionar a si mesmo' });
    }

    const target = await prisma.user.findUnique({
      where: { id: targetId },
      select: { id: true, isApproved: true },
    });
    if (!target || !target.isApproved) {
      return res.status(404).json({ error: 'Not Found', message: 'Usuário não encontrado' });
    }

    const existing = await prisma.friendship.findFirst({
      where: {
        OR: [
          { requesterId: userId, addresseeId: targetId },
          { requesterId: targetId, addresseeId: userId },
        ],
      },
    });

    if (existing) {
      if (existing.status === 'PENDING' && existing.requesterId === targetId) {
        const accepted = await prisma.friendship.update({
          where: { id: existing.id },
          data: { status: 'ACCEPTED' },
        });
        return res.status(200).json({ friendship: accepted, autoAccepted: true });
      }
      return res.status(409).json({
        error: 'Conflict',
        message: existing.status === 'ACCEPTED' ? 'Vocês já são amigos' : 'Já existe um pedido pendente',
      });
    }

    const friendship = await prisma.friendship.create({
      data: { requesterId: userId, addresseeId: targetId, status: 'PENDING' },
    });
    return res.status(201).json({ friendship, autoAccepted: false });
  } catch (error) {
    logger.error('Error sending friend request', { err: error });
    return res.status(500).json({ error: 'Internal Server Error', message: 'Falha ao enviar pedido de amizade' });
  }
});

/**
 * POST /api/friends/requests/:id/accept
 * Accept an incoming friend request.
 */
router.post('/requests/:id/accept', authenticated, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.session.userId!;
    const { id } = req.params;

    const existing = await prisma.friendship.findUnique({ where: { id } });
    if (!existing || existing.addresseeId !== userId || existing.status !== 'PENDING') {
      return res.status(404).json({ error: 'Not Found', message: 'Pedido de amizade não encontrado' });
    }

    const friendship = await prisma.friendship.update({
      where: { id },
      data: { status: 'ACCEPTED' },
    });
    return res.json({ friendship });
  } catch (error) {
    logger.error('Error accepting friend request', { err: error });
    return res.status(500).json({ error: 'Internal Server Error', message: 'Falha ao aceitar pedido de amizade' });
  }
});

/**
 * DELETE /api/friends/:id
 * Remove a friend or decline/cancel a pending friend request.
 */
router.delete('/:id', authenticated, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.session.userId!;
    const { id } = req.params;

    const existing = await prisma.friendship.findUnique({ where: { id } });
    if (!existing || (existing.requesterId !== userId && existing.addresseeId !== userId)) {
      return res.status(404).json({ error: 'Not Found', message: 'Amizade ou pedido não encontrado' });
    }

    await prisma.friendship.delete({ where: { id } });
    return res.json({ ok: true });
  } catch (error) {
    logger.error('Error removing friend', { err: error });
    return res.status(500).json({ error: 'Internal Server Error', message: 'Falha ao remover amizade' });
  }
});

/**
 * POST /api/friends/presence
 * Heartbeat / update the authenticated user's online presence.
 */
router.post('/presence', authenticated, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const parsed = PresenceUpdateSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return res.status(400).json({ error: 'Bad Request', message: 'Dados de presença inválidos' });
    }

    const userId = req.session.userId!;
    const { state = 'online', invisible, campaignName } = parsed.data;

    if (state === 'offline') {
      clearPresence(userId);
      return res.json({ ok: true, invisible: invisible ?? false });
    }

    recordPresence(userId, { state, invisible, campaignName });
    return res.json({ ok: true, invisible: isInvisible(userId) });
  } catch (error) {
    logger.error('Error updating presence', { err: error });
    return res.status(500).json({ error: 'Internal Server Error', message: 'Falha ao atualizar presença' });
  }
});

export default router;
