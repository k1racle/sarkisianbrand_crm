import { PartnerWorkspaceService } from './partner-workspace.service';
import { readFile, rm } from 'fs/promises';
import { resolve } from 'path';

const signer = { id: 'vladimir', firstName: 'Владимир', lastName: '', email: 'vladimir@example.invalid', role: 'EXECUTIVE', isActive: true };
const actor = { id: 'manager', firstName: 'Менеджер', lastName: '', email: 'manager@example.invalid', role: 'ADMIN', isActive: true };

function fixture() {
  const state: any = { request: null, task: null, notifications: [], events: [], attachments: [], content: [], document: { id: 'act-1', participantId: 'participant', documentType: 'SERVICE_ACT', status: 'DRAFT_LEGAL_REVIEW' } };
  const tx: any = {
    $queryRaw: jest.fn(async () => [{ id: 'request' }]),
    partnerContentItem: { create: jest.fn(async ({ data }) => { const row = { id: `content-${state.content.length + 1}`, ...data }; state.content.push(row); return row; }) },
    partnerParticipant: { findFirst: jest.fn(async () => ({ id: 'participant', userId: 'customer', kind: 'BLOGGER', status: 'ACTIVE', displayName: 'Автор', code: 'P1', user: { email: 'author@example.invalid' } })) },
    user: {
      findMany: jest.fn(async () => [signer]),
      findUnique: jest.fn(async ({ where }) => where.id === signer.id ? signer : actor),
      update: jest.fn(async () => ({})),
    },
    partnerShipmentRequest: {
      create: jest.fn(async ({ data }) => { state.request = { ...data, status: 'PENDING_SIGNATURE', orderId: null }; return state.request; }),
      findUnique: jest.fn(async () => state.request),
      update: jest.fn(async ({ data }) => { Object.assign(state.request, data); return state.request; }),
    },
    task: {
      create: jest.fn(async ({ data }) => { state.task = { ...data, status: 'TODO', progress: 0 }; return state.task; }),
      findUnique: jest.fn(async () => state.task),
      update: jest.fn(async ({ data }) => { Object.assign(state.task, data); return state.task; }),
    },
    crmNotificationEvent: { create: jest.fn(async ({ data }) => { state.notifications.push(data); }) },
    partnerEvent: { create: jest.fn(async ({ data }) => { state.events.push(data); }) },
    partnerAttachment: { create: jest.fn(async ({ data }) => { const row = { id: 'attachment-1', ...data }; state.attachments.push(row); return row; }) },
    partnerGeneratedDocument: { update: jest.fn(async ({ data }) => { Object.assign(state.document, data); return state.document; }) },
    auditLog: { create: jest.fn(async () => ({})) },
    session: { deleteMany: jest.fn(async () => ({ count: 1 })) },
    crmTaskComment: { create: jest.fn(async () => ({})) },
  };
  const prisma: any = {
    $transaction: jest.fn(async callback => callback(tx)),
    partnerParticipant: tx.partnerParticipant,
    partnerContentItem: { findMany: jest.fn(async () => state.content), findFirst: jest.fn(async ({ where }) => state.content.find(row => row.participantId === where.participantId && row.title.toLowerCase() === where.title.equals.toLowerCase() && row.dueDate.getTime() === where.dueDate.getTime()) || null), create: jest.fn(async ({ data }) => { const row = { id: `content-${state.content.length + 1}`, ...data }; state.content.push(row); return row; }) },
    partnerEvent: { findMany: jest.fn(async () => []) },
    task: { findMany: jest.fn(async () => []) },
    partnerShipmentRequest: { findUnique: jest.fn(async () => state.request), findMany: jest.fn(async () => []) },
    partnerGeneratedDocument: { findMany: jest.fn(async () => []), findUnique: jest.fn(async () => state.document) },
    partnerAttachment: { findMany: jest.fn(async () => state.attachments), findUnique: jest.fn(async ({ where }) => state.attachments.find(row => row.id === where.id) || null), findFirst: jest.fn(async ({ where }) => state.attachments.find(row => row.id === where.id) || null) },
    user: tx.user,
    partnerLegalEntity: { findMany: jest.fn(async () => []) },
    partnerLegalProfile: { findUnique: jest.fn(async () => null) },
    order: { findMany: jest.fn(async () => []) },
    partnerReward: { findMany: jest.fn(async () => []), groupBy: jest.fn(async () => []) },
    partnerPayout: { findMany: jest.fn(async () => []), aggregate: jest.fn(async () => ({ _sum: { amount: null } })) },
  };
  const gifts: any = {
    createIn: jest.fn(async (_tx, _actor, dto) => { expect(dto.requestKey).toBe(state.request.id); return { id: 'order', orderNumber: 'GIFT-1', repeated: false }; }),
    workspace: jest.fn(async () => ({ products: [], shipments: [] })),
  };
  const service = new PartnerWorkspaceService(prisma, gifts, { get: (key: string) => ['CRM_DRIVE_STORAGE_DIR', 'AVATAR_STORAGE_PATH'].includes(key) ? resolve(process.cwd(), '.test-uploads') : undefined } as any);
  const dto: any = { requestKey: '11111111-1111-4111-8111-111111111111', title: 'Набор для съёмки', recipientName: 'Автор', recipientPhone: '+70000000000', deliveryAddress: 'Москва, Тестовая улица, 1', deliveryService: 'СДЭК', items: [{ variantId: '22222222-2222-4222-8222-222222222222', quantity: 1 }] };
  return { state, tx, prisma, gifts, service, dto };
}

describe('Partner memo approval process', () => {
  beforeEach(() => { delete process.env.PARTNER_MEMO_SIGNER_ID; });
  it('creates a critical task for Vladimir before any order exists', async () => {
    const f = fixture();
    const result = await f.service.createMemo(actor.id, 'participant', f.dto);
    expect(result.status).toBe('PENDING_SIGNATURE');
    expect(f.state.request.orderId).toBeNull();
    expect(f.state.task).toMatchObject({ assignedToId: signer.id, priority: 'CRITICAL', labels: ['PARTNER:participant', `PARTNER_MEMO:${f.state.request.id}`] });
    expect(f.state.task.title).toContain('ЖЁСТКО КРИТИЧЕСКИ ВАЖНО');
    expect(f.state.notifications[0]).toMatchObject({ recipientId: signer.id, kind: 'TASK_ASSIGNED' });
    expect(f.gifts.createIn).not.toHaveBeenCalled();
  });
  it('signs once, completes the task and creates the gift in the same transaction', async () => {
    const f = fixture(); await f.service.createMemo(actor.id, 'participant', f.dto);
    const result = await f.service.signMemo(signer.id, f.state.request.id);
    expect(result).toMatchObject({ status: 'SENT_TO_WAREHOUSE', orderId: 'order', orderNumber: 'GIFT-1' });
    expect(f.state.task).toMatchObject({ status: 'DONE', progress: 100 });
    expect(f.gifts.createIn).toHaveBeenCalledTimes(1);
    expect(f.gifts.createIn.mock.calls[0][0]).toBe(f.tx);
    const repeated = await f.service.signMemo(signer.id, f.state.request.id);
    expect(repeated.repeated).toBe(true); expect(f.gifts.createIn).toHaveBeenCalledTimes(1);
  });
  it('rejects another employee and does not create an order', async () => {
    const f = fixture(); await f.service.createMemo(actor.id, 'participant', f.dto);
    await expect(f.service.signMemo('other', f.state.request.id)).rejects.toMatchObject({ status: 403 });
    expect(f.gifts.createIn).not.toHaveBeenCalled(); expect(f.state.task.status).toBe('TODO');
  });
  it('does not complete the approval when stock reservation or 1C staging fails', async () => {
    const f = fixture(); await f.service.createMemo(actor.id, 'participant', f.dto);
    f.gifts.createIn.mockRejectedValueOnce(new Error('reserve failed'));
    await expect(f.service.signMemo(signer.id, f.state.request.id)).rejects.toThrow('reserve failed');
    expect(f.tx.partnerShipmentRequest.update).not.toHaveBeenCalled(); expect(f.tx.task.update).not.toHaveBeenCalled();
    expect(f.state.request.status).toBe('PENDING_SIGNATURE'); expect(f.state.task.status).toBe('TODO');
  });
  it('keeps the participant card available when the signer is not configured', async () => {
    const f = fixture();
    f.tx.user.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    const result = await f.service.detail('participant');
    expect(result.participant.id).toBe('participant');
    expect(result.memoSigner).toBeNull();
    f.tx.user.findMany.mockResolvedValueOnce([]);
    await expect(f.service.createMemo(actor.id, 'participant', f.dto)).rejects.toMatchObject({ status: 503 });
    expect(f.gifts.createIn).not.toHaveBeenCalled();
  });
  it('returns actual rewards and available payment for the participant', async () => {
    const f = fixture();
    f.prisma.partnerReward.groupBy.mockResolvedValueOnce([{ unit: 'RUB', status: 'APPROVED', _sum: { amount: '5000.25' } }, { unit: 'RUB', status: 'PENDING', _sum: { amount: '1250.50' } }]);
    f.prisma.partnerPayout.aggregate.mockResolvedValueOnce({ _sum: { amount: '1250.25' } });
    const result = await f.service.detail('participant');
    expect(result.payment).toEqual({ earned: 5000.25, pending: 1250.5, reserved: 1250.25, payable: 3750 });
  });
  it('creates a common task on the selected date for the current employee', async () => {
    const f = fixture();
    f.tx.user.findFirst = jest.fn(async () => actor);
    const result = await f.service.createCommonTask(actor.id, { title: 'Запросить акты', dueDate: '2026-12-30', description: 'Собрать документы за декабрь' });
    expect(result).toMatchObject({ title: 'Запросить акты', assignedToId: actor.id, labels: ['BLOGGERS_COMMON'] });
    expect(result.dueDate!.toISOString()).toBe('2026-12-30T00:00:00.000Z');
    expect(f.state.notifications[0]).toMatchObject({ recipientId: actor.id, kind: 'TASK_ASSIGNED' });
  });
  it('returns the same memo for a repeated creation request', async () => {
    const f = fixture(); const first = await f.service.createMemo(actor.id, 'participant', f.dto);
    f.prisma.$transaction.mockClear();
    const repeated = await f.service.createMemo(actor.id, 'participant', f.dto);
    expect(repeated).toMatchObject({ id: first.id, repeated: true }); expect(f.prisma.$transaction).not.toHaveBeenCalled();
  });
});


describe('Participant attachments', () => {
  afterEach(async () => { await rm(resolve(process.cwd(), '.test-uploads'), { recursive: true, force: true }); });

  it('stores a signed contract privately and reads the same bytes back', async () => {
    const f = fixture();
    const bytes = Buffer.from('%PDF-1.7\nSigned contract');
    const saved = await f.service.uploadAttachment(actor.id, 'participant', 'SIGNED_CONTRACT', undefined, { originalname: 'contract.pdf', buffer: bytes });
    expect(saved).toMatchObject({ id: 'attachment-1', participantId: 'participant', category: 'SIGNED_CONTRACT', fileName: 'contract.pdf', mime: 'application/pdf' });
    const content = await f.service.attachmentContent(saved.id);
    expect(content.buffer.equals(bytes)).toBe(true);
    expect(f.state.events.at(-1)).toMatchObject({ type: 'ATTACHMENT_ADDED', actorId: actor.id });
  });

  it('rejects a file whose content does not match its PDF extension', async () => {
    const f = fixture();
    await expect(f.service.uploadAttachment(actor.id, 'participant', 'SIGNED_CONTRACT', undefined, { originalname: 'fake.pdf', buffer: Buffer.from('not a pdf') })).rejects.toMatchObject({ status: 400 });
    expect(f.state.attachments).toEqual([]);
  });
});

describe('Participant avatar', () => {
  afterEach(async () => { await rm(resolve(process.cwd(), '.test-uploads'), { recursive: true, force: true }); });

  it('stores an image and returns the shared account avatar URL', async () => {
    const f = fixture(), bytes = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]);
    const result = await f.service.saveAvatar(actor.id, 'participant', { buffer: bytes, mimetype: 'image/png', size: bytes.length });
    const key = new URL(result.avatarUrl, 'http://localhost').searchParams.get('v')!;
    expect(result.avatarUrl).toContain('/api/v1/auth/avatar/customer?v=');
    expect(key).toMatch(/\.png$/);
    expect((await readFile(resolve(process.cwd(), '.test-uploads', key))).equals(bytes)).toBe(true);
    expect(f.tx.user.update).toHaveBeenCalledWith({ where: { id: 'customer' }, data: { avatarStorageKey: key } });
    expect(f.state.events.at(-1)).toMatchObject({ type: 'AVATAR_UPDATED', actorId: actor.id });
  });

  it('rejects a renamed non-image file', async () => {
    const f = fixture();
    await expect(f.service.saveAvatar(actor.id, 'participant', { buffer: Buffer.from('not an image'), mimetype: 'image/png', size: 12 })).rejects.toMatchObject({ status: 400 });
    expect(f.tx.user.update).not.toHaveBeenCalled();
    expect(f.state.events).toEqual([]);
  });

  it('removes the account avatar and records the action', async () => {
    const f = fixture();
    f.tx.partnerParticipant.findFirst.mockResolvedValueOnce({ id: 'participant', userId: 'customer', kind: 'BLOGGER', user: { avatarStorageKey: 'previous.png' } });
    await f.service.removeAvatar(actor.id, 'participant');
    expect(f.tx.user.update).toHaveBeenCalledWith({ where: { id: 'customer' }, data: { avatarStorageKey: null } });
    expect(f.state.events.at(-1)).toMatchObject({ type: 'AVATAR_REMOVED', actorId: actor.id });
  });
});

describe('Blogger self-service', () => {
  afterEach(async () => { await rm(resolve(process.cwd(), '.test-uploads'), { recursive: true, force: true }); });

  it('creates own content once and records the author action', async () => {
    const f = fixture(), dto = { title: 'Обзор коллекции', dueDate: '2027-01-15' };
    const first = await f.service.createOwnContent('customer', dto);
    const repeated = await f.service.createOwnContent('customer', { title: 'обзор коллекции', dueDate: '2027-01-15' });
    expect(repeated.id).toBe(first.id);
    expect(f.state.content).toHaveLength(1);
    expect(f.state.events.at(-1)).toMatchObject({ type: 'CONTENT_CREATED_BY_AUTHOR', actorId: 'customer' });
  });

  it('rejects content creation for a non-active participant', async () => {
    const f = fixture();
    f.tx.partnerParticipant.findFirst.mockResolvedValueOnce({ id: 'participant', userId: 'customer', status: 'PENDING' });
    await expect(f.service.createOwnContent('customer', { title: 'Видео', dueDate: '2027-01-15' })).rejects.toMatchObject({ status: 403 });
    expect(f.state.content).toEqual([]);
  });

  it('returns an owned attachment and rejects another user', async () => {
    const f = fixture(), bytes = Buffer.from('%PDF-1.7\nSigned');
    const saved = await f.service.uploadAttachment(actor.id, 'participant', 'SIGNED_CONTRACT', undefined, { originalname: 'contract.pdf', buffer: bytes });
    expect((await f.service.ownAttachmentContent('customer', saved.id)).buffer.equals(bytes)).toBe(true);
    f.prisma.partnerAttachment.findFirst.mockResolvedValueOnce(null);
    await expect(f.service.ownAttachmentContent('other-user', saved.id)).rejects.toMatchObject({ status: 404 });
  });
});

describe('Participant access password', () => {
  it('hashes the new password, revokes sessions and never logs the secret', async () => {
    const f = fixture();
    await f.service.setPassword(actor.id, 'participant', { password: 'NewPassword123' });
    const update = f.tx.user.update.mock.calls[0][0];
    expect(update.where.id).toBe('customer');
    expect(update.data.password).not.toBe('NewPassword123');
    expect(update.data.password).toMatch(/^\$2/);
    expect(update.data.forcePasswordChange).toBe(false);
    expect(f.tx.session.deleteMany).toHaveBeenCalledWith({ where: { userId: 'customer' } });
    expect(f.state.events.at(-1)).toMatchObject({ type: 'ACCESS_PASSWORD_CHANGED', actorId: actor.id });
    expect(JSON.stringify(f.state.events)).not.toContain('NewPassword123');
  });

  it('rejects a weak password without changing the account', async () => {
    const f = fixture();
    await expect(f.service.setPassword(actor.id, 'participant', { password: '12345678' })).rejects.toMatchObject({ status: 400 });
    expect(f.tx.user.update).not.toHaveBeenCalled();
    expect(f.tx.session.deleteMany).not.toHaveBeenCalled();
  });
});

describe('Act review', () => {
  it('accepts an act only while it awaits legal review', async () => {
    const f = fixture();
    const result = await f.service.reviewDocument(actor.id, 'act-1', { decision: 'APPROVED', note: '' });
    expect(result.status).toBe('APPROVED');
    expect(f.state.events.at(-1)).toMatchObject({ type: 'ACT_REVIEWED', actorId: actor.id });
  });

  it('rejects a repeated decision without writing another event', async () => {
    const f = fixture();
    f.state.document.status = 'APPROVED';
    await expect(f.service.reviewDocument(actor.id, 'act-1', { decision: 'REJECTED', note: 'Повторное решение' })).rejects.toMatchObject({ status: 409 });
    expect(f.tx.partnerGeneratedDocument.update).not.toHaveBeenCalled();
    expect(f.state.events).toEqual([]);
  });
});
