import request from 'supertest';
import { createTestApp } from '../../__tests__/helpers/test-app';
import { prisma, createTestUser, cleanupUsers, TEST_PASSWORD } from '../../__tests__/helpers/db';

const app = createTestApp();

describe('friends routes', () => {
  const createdUsers: string[] = [];

  afterAll(async () => {
    await prisma.friendship.deleteMany({
      where: {
        OR: [
          { requesterId: { in: createdUsers } },
          { addresseeId: { in: createdUsers } },
        ],
      },
    });
    await cleanupUsers(createdUsers);
  });

  it('supports presence, search, request, accept, list, and remove', async () => {
    const [alice, bob] = await Promise.all([
      createTestUser({ displayName: 'AliceFriendTest' }),
      createTestUser({ displayName: 'BobFriendTest' }),
    ]);
    createdUsers.push(alice.id, bob.id);

    const aliceAgent = request.agent(app);
    const bobAgent = request.agent(app);
    await aliceAgent.post('/api/auth/login').send({ email: alice.email, password: TEST_PASSWORD });
    await bobAgent.post('/api/auth/login').send({ email: bob.email, password: TEST_PASSWORD });

    const presence = await aliceAgent.post('/api/friends/presence').send({ state: 'online' });
    expect(presence.status).toBe(200);

    const search = await aliceAgent.get('/api/friends/search?q=BobFriendTest');
    expect(search.status).toBe(200);
    expect(search.body.users.some((u: { id: string }) => u.id === bob.id)).toBe(true);

    const sent = await aliceAgent.post('/api/friends/requests').send({ userId: bob.id });
    expect(sent.status).toBe(201);
    const friendshipId = sent.body.friendship.id as string;

    const accepted = await bobAgent.post(`/api/friends/requests/${friendshipId}/accept`).send({});
    expect(accepted.status).toBe(200);

    const list = await bobAgent.get('/api/friends');
    expect(list.status).toBe(200);
    expect(
      list.body.friends.some((f: { userId: string; status: string }) => f.userId === alice.id && f.status === 'online')
    ).toBe(true);

    const removed = await aliceAgent.delete(`/api/friends/${friendshipId}`);
    expect(removed.status).toBe(200);
  });
});
