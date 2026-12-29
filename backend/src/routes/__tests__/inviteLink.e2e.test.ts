import request from 'supertest';
import { createTestApp } from '../../__tests__/helpers/test-app';
import { prisma, createTestUser, cleanupUsers, cleanupCampaigns, TEST_PASSWORD } from '../../__tests__/helpers/db';

const app = createTestApp();

describe('campaign direct invite link routes', () => {
  const createdUsers: string[] = [];
  const createdCampaigns: string[] = [];

  afterAll(async () => {
    await cleanupCampaigns(createdCampaigns);
    await cleanupUsers(createdUsers);
  });

  it('allows GM to generate, read, and revoke an invite link and lets another user preview and join', async () => {
    const [gm, player] = await Promise.all([
      createTestUser({ displayName: 'GmInviteLink' }),
      createTestUser({ displayName: 'PlayerInviteLink' }),
    ]);
    createdUsers.push(gm.id, player.id);

    const gmAgent = request.agent(app);
    const playerAgent = request.agent(app);
    await gmAgent.post('/api/auth/login').send({ email: gm.email, password: TEST_PASSWORD });
    await playerAgent.post('/api/auth/login').send({ email: player.email, password: TEST_PASSWORD });

    const created = await gmAgent.post('/api/campaigns').send({ name: 'Mesa Convite Direto' });
    expect(created.status).toBe(201);
    const campaignId = created.body.id as string;
    createdCampaigns.push(campaignId);

    // Non-GM cannot manage invite link
    const forbidden = await playerAgent.post(`/api/campaigns/${campaignId}/invite-link`);
    expect(forbidden.status).toBe(403);

    // GM reads empty code
    const initial = await gmAgent.get(`/api/campaigns/${campaignId}/invite-link`);
    expect(initial.status).toBe(200);
    expect(initial.body.inviteCode).toBeNull();

    // GM generates code
    const generated = await gmAgent.post(`/api/campaigns/${campaignId}/invite-link`);
    expect(generated.status).toBe(200);
    const inviteCode = generated.body.inviteCode as string;
    expect(typeof inviteCode).toBe('string');
    expect(inviteCode.length).toBeGreaterThanOrEqual(8);

    // Public preview without auth
    const preview = await request(app).get(`/api/invitations/link/${inviteCode}`);
    expect(preview.status).toBe(200);
    expect(preview.body.campaign.name).toBe('Mesa Convite Direto');

    // Player joins
    const joined = await playerAgent.post(`/api/invitations/link/${inviteCode}/join`);
    expect(joined.status).toBe(200);
    expect(joined.body.campaignId).toBe(campaignId);
    expect(joined.body.alreadyMember).toBe(false);

    // Joining again is idempotent
    const joinedAgain = await playerAgent.post(`/api/invitations/link/${inviteCode}/join`);
    expect(joinedAgain.status).toBe(200);
    expect(joinedAgain.body.alreadyMember).toBe(true);

    // GM revokes link
    const revoked = await gmAgent.delete(`/api/campaigns/${campaignId}/invite-link`);
    expect(revoked.status).toBe(200);
    expect(revoked.body.inviteCode).toBeNull();

    const afterRevoke = await request(app).get(`/api/invitations/link/${inviteCode}`);
    expect(afterRevoke.status).toBe(404);

    // Confirm membership persisted
    const membership = await prisma.campaignMembership.findUnique({
      where: { userId_campaignId: { userId: player.id, campaignId } },
    });
    expect(membership?.role).toBe('PLAYER');
  });
});
