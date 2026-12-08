import { LmsLiveService } from './lms-live.service';

describe('LMS live moderation', () => {
  function fixture() {
    const session = { id: 'session-1', hostId: 'host-1', status: 'LIVE', startsAt: new Date(Date.now() - 60000), endsAt: new Date(Date.now() + 3600000) };
    const db: any = {
      lmsLiveSession: { findFirst: jest.fn(async () => session) },
      lmsLiveMessage: {
        findFirst: jest.fn(async () => ({ id: 'message-1', sessionId: 'session-1' })),
        update: jest.fn(async () => ({})),
      },
      auditLog: { create: jest.fn() },
    };
    const media: any = { revokeParticipant: jest.fn() };
    const service = new LmsLiveService(db, { get: () => 'false' } as any, media);
    (service as any).settings = jest.fn();
    return { db, media, service, session };
  }

  it('hides a message with a reason and writes an audit event', async () => {
    const f = fixture();
    await expect(f.service.moderateMessage('host-1', 'session-1', 'message-1', true, 'Нарушение правил')).resolves.toEqual({ id: 'message-1', hidden: true });
    expect(f.db.lmsLiveMessage.update).toHaveBeenCalledWith({ where: { id: 'message-1' }, data: expect.objectContaining({ hiddenBy: 'host-1', hiddenReason: 'Нарушение правил' }) });
    expect(f.db.auditLog.create).toHaveBeenCalledWith({ data: expect.objectContaining({ action: 'CHAT_MESSAGE_HIDDEN' }) });
  });

  it('requires a reason for hiding and allows restoring', async () => {
    const f = fixture();
    await expect(f.service.moderateMessage('host-1', 'session-1', 'message-1', true, '')).rejects.toMatchObject({ status: 400 });
    await expect(f.service.moderateMessage('host-1', 'session-1', 'message-1', false)).resolves.toEqual({ id: 'message-1', hidden: false });
  });

  it('revokes and removes a participant only for the assigned host during a live session', async () => {
    const f = fixture();
    await expect(f.service.removeParticipant('host-1', 'session-1', '123e4567-e89b-42d3-a456-426614174001')).resolves.toMatchObject({ removed: true });
    expect(f.media.revokeParticipant).toHaveBeenCalledWith('session-1', '123e4567-e89b-42d3-a456-426614174001');
    f.session.status = 'ENDED';
    await expect(f.service.removeParticipant('host-1', 'session-1', '123e4567-e89b-42d3-a456-426614174001')).rejects.toMatchObject({ status: 409 });
  });
});
