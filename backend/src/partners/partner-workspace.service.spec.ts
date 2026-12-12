import { PartnerWorkspaceService } from './partner-workspace.service';

const signer = { id: 'vladimir', firstName: 'Владимир', lastName: '', email: 'vladimir@example.invalid', role: 'EXECUTIVE', isActive: true };
const actor = { id: 'manager', firstName: 'Менеджер', lastName: '', email: 'manager@example.invalid', role: 'ADMIN', isActive: true };

function fixture() {
  const state: any = { request: null, task: null, notifications: [], events: [] };
  const tx: any = {
    $queryRaw: jest.fn(async () => [{ id: 'request' }]),
    partnerParticipant: { findFirst: jest.fn(async () => ({ id: 'participant', userId: 'customer', kind: 'BLOGGER', status: 'ACTIVE', displayName: 'Автор', code: 'P1', user: { email: 'author@example.invalid' } })) },
    user: {
      findMany: jest.fn(async () => [signer]),
      findUnique: jest.fn(async ({ where }) => where.id === signer.id ? signer : actor),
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
    auditLog: { create: jest.fn(async () => ({})) },
    crmTaskComment: { create: jest.fn(async () => ({})) },
  };
  const prisma: any = {
    $transaction: jest.fn(async callback => callback(tx)),
    partnerParticipant: tx.partnerParticipant,
    partnerContentItem: { findMany: jest.fn(async () => []) },
    partnerEvent: { findMany: jest.fn(async () => []) },
    task: { findMany: jest.fn(async () => []) },
    partnerShipmentRequest: { findUnique: jest.fn(async () => state.request), findMany: jest.fn(async () => []) },
    partnerGeneratedDocument: { findMany: jest.fn(async () => []) },
    user: tx.user,
    partnerLegalEntity: { findMany: jest.fn(async () => []) },
    partnerLegalProfile: { findUnique: jest.fn(async () => null) },
    order: { findMany: jest.fn(async () => []) },
  };
  const gifts: any = {
    createIn: jest.fn(async (_tx, _actor, dto) => { expect(dto.requestKey).toBe(state.request.id); return { id: 'order', orderNumber: 'GIFT-1', repeated: false }; }),
    workspace: jest.fn(async () => ({ products: [], shipments: [] })),
  };
  const service = new PartnerWorkspaceService(prisma, gifts);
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
  it('returns the same memo for a repeated creation request', async () => {
    const f = fixture(); const first = await f.service.createMemo(actor.id, 'participant', f.dto);
    f.prisma.$transaction.mockClear();
    const repeated = await f.service.createMemo(actor.id, 'participant', f.dto);
    expect(repeated).toMatchObject({ id: first.id, repeated: true }); expect(f.prisma.$transaction).not.toHaveBeenCalled();
  });
});
