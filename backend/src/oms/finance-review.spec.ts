import { randomUUID } from 'crypto';
import { OmsFinanceService } from './oms-finance.service';

jest.mock('../common/operational-access', () => ({
  withOperationalAccess: jest.fn(async (_db, _access, _actor, _domain, mutation, action) => action({
    db: _db,
    read: { orders: () => ({}) },
    write: mutation ? { orders: () => ({}) } : undefined,
    visible: {},
  })),
}));

describe('OMS finance review workbench', () => {
  function fixture() {
    const paymentId = randomUUID(), orderId = randomUUID();
    const order: any = {
      id: orderId, orderNumber: 'QA-REVIEW', status: 'REFUNDED', currency: 'RUB', updatedAt: new Date(),
      items: [], executionOperations: [], oneCRequests: [], oneCFinance: null, execution: null,
      _count: { financeEntries: 0 },
      payments: [{ id: paymentId, provider: 'YOOKASSA', status: 'SUCCEEDED', amount: '100.00', currency: 'RUB', createdAt: new Date(), metadata: {
        refundReconciliation: { state: 'FULL', refundedAmount: '100.00', accountingReview: true, observedAt: new Date().toISOString() },
      } }],
    };
    const tx: any = {
      $queryRaw: jest.fn(),
      order: {
        findFirst: jest.fn(async () => order), count: jest.fn(async () => 1), findMany: jest.fn(async () => [order]),
        update: jest.fn(async ({ data }: any) => { if (data.updatedAt) order.updatedAt = data.updatedAt; return order; }),
      },
      payment: { update: jest.fn(async ({ data }: any) => { order.payments[0].metadata = data.metadata; return order.payments[0]; }) },
      orderStatusHistory: { create: jest.fn() }, auditLog: { create: jest.fn() },
      user: { findUniqueOrThrow: jest.fn(async () => ({ firstName: 'Анна', lastName: 'Соколова' })) },
    };
    const access: any = { resolve: jest.fn(async () => ({})) };
    const service = new OmsFinanceService(tx, access);
    return { order, tx, service, paymentId, orderId };
  }

  it('lists provider refunds and cancellation reasons without exposing raw payment metadata', async () => {
    const f = fixture();
    const result = await f.service.list('admin', { reviewOnly: 'true', channel: 'ALL' });
    expect(result.items[0].review.required).toBe(true);
    expect(result.items[0].review.reasons.join(' ')).toContain('провайдера');
    expect(result.items[0].refunds[0]).toMatchObject({ id: f.paymentId, state: 'FULL', accountingReview: true });
    expect(result.items[0].refunds[0].metadata).toBeUndefined();
    expect(f.tx.order.count.mock.calls[0][0].where.AND.some((item: any) => item.OR)).toBe(true);
    expect(f.tx.order.count.mock.calls[0][0].where.AND.some((item: any) => item.source)).toBe(false);
  });

  it('keeps the legacy B2B default channel', async () => {
    const f = fixture();
    await f.service.list('admin', {});
    expect(f.tx.order.count.mock.calls[0][0].where.AND).toContainEqual({ source: 'B2B' });
  });

  it('marks a verified provider refund reviewed with history and audit, without money operations', async () => {
    const f = fixture();
    const dto = { paymentId: f.paymentId, requestKey: randomUUID(), expectedUpdatedAt: f.order.updatedAt.toISOString(), note: 'Проверены операция, чек и документ 1С' };
    await expect(f.service.reviewRefund('admin', f.orderId, dto)).resolves.toMatchObject({ reviewed: true, repeated: false });
    const metadata = f.order.payments[0].metadata.refundReconciliation;
    expect(metadata.accountingReview).toBe(false);
    expect(metadata.reviewNote).toBe(dto.note);
    expect(metadata.reviewRequestKey).toBe(dto.requestKey);
    expect(f.tx.orderStatusHistory.create).toHaveBeenCalledTimes(1);
    expect(f.tx.auditLog.create).toHaveBeenCalledWith({ data: expect.objectContaining({ action: 'REFUND_REVIEWED', resourceId: f.orderId }) });
    await expect(f.service.reviewRefund('admin', f.orderId, { ...dto, expectedUpdatedAt: new Date(0).toISOString() })).resolves.toMatchObject({ repeated: true });
    expect(f.tx.payment.update).toHaveBeenCalledTimes(1);
  });

  it('rejects stale versions, unknown payments and a second conflicting review', async () => {
    const f = fixture();
    const dto = { paymentId: f.paymentId, requestKey: randomUUID(), expectedUpdatedAt: f.order.updatedAt.toISOString(), note: 'Сверено' };
    await expect(f.service.reviewRefund('admin', f.orderId, { ...dto, expectedUpdatedAt: new Date(0).toISOString() })).rejects.toMatchObject({ status: 409 });
    await expect(f.service.reviewRefund('admin', f.orderId, { ...dto, paymentId: randomUUID() })).rejects.toMatchObject({ status: 404 });
    await f.service.reviewRefund('admin', f.orderId, dto);
    await expect(f.service.reviewRefund('admin', f.orderId, { ...dto, requestKey: randomUUID() })).rejects.toMatchObject({ status: 409 });
    expect(f.tx.orderStatusHistory.create).toHaveBeenCalledTimes(1);
  });

  it('does not allow review when the provider has not supplied a refund reconciliation', async () => {
    const f = fixture();f.order.payments[0].metadata = {};
    await expect(f.service.reviewRefund('admin', f.orderId, { paymentId: f.paymentId, requestKey: randomUUID(), expectedUpdatedAt: f.order.updatedAt.toISOString(), note: 'Проверка' })).rejects.toMatchObject({ status: 400 });
    expect(f.tx.payment.update).not.toHaveBeenCalled();
  });
});
