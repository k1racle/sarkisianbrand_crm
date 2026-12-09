import { IntegrationOperationsService, marketplaceJobKeys } from './integration-operations.service';

const at = (minute: number) => new Date(`2026-12-09T10:${String(minute).padStart(2, '0')}:00.000Z`);

describe('IntegrationOperationsService', () => {
  it('aggregates operational state without exposing payloads or credentials', async () => {
    const prisma: any = {
      syncLog: { findMany: jest.fn().mockResolvedValue([
        { system: '1C_KA', action: 'FULL_EXCHANGE', status: 'SUCCESS', createdAt: at(1) },
        { system: 'UNKNOWN', action: 'PRIVATE', status: 'ERROR', createdAt: at(8) },
      ]) },
      jobRun: { findMany: jest.fn().mockResolvedValue([
        { id: 'job-1', input: { password: 'synthetic-secret' } },
        { id: 'job-2', input: { orders: [{ source: 'OZON' }], apiKey: 'synthetic-key' } },
        { id: 'job-3', input: { eventId: 'event-1' } },
      ]) },
      marketplaceSyncCursor: { findMany: jest.fn().mockResolvedValue([
        { key: 'OZON:FBS', lastSuccessAt: at(2), lastError: 'Требуется сверка заказов', leaseUntil: null, updatedAt: at(3) },
        { key: 'WB:FBS', lastSuccessAt: at(4), lastError: null, leaseUntil: null, updatedAt: at(4) },
      ]) },
      botWebhookEvent: { findMany: jest.fn().mockResolvedValue([
        { id: 'event-1', status: 'FAILED', receivedAt: at(6), processedAt: at(6), integration: { key: 'BOT_TELEGRAM_EMPLOYEE' } },
      ]) },
    };
    const jobs: any = {
      list: jest.fn().mockResolvedValue([
        { id: 'job-1', jobName: '1C_FULL_EXCHANGE', status: 'FAILED', createdAt: at(5), finishedAt: at(5), canRetry: true, retryReason: null },
        { id: 'job-2', jobName: 'MARKETPLACE_ORDERS_IMPORT', status: 'ACTIVE', createdAt: at(7), startedAt: at(7), canRetry: false, retryReason: null },
        { id: 'job-3', jobName: 'BOT_WEBHOOK_PROCESS', status: 'FAILED', createdAt: at(6), finishedAt: at(6), canRetry: false, retryReason: 'Нет доступа к исходной операции' },
      ]),
      health: jest.fn().mockResolvedValue({ connected: true, workerEnabled: true, counts: { active: 1 } }),
    };
    const result = await new IntegrationOperationsService(prisma, jobs).list('admin');

    expect(jobs.list).toHaveBeenCalledWith('admin');
    expect(result.items.ONE_C).toMatchObject({ latestStatus: 'FAILED', lastSuccessAt: at(1), lastOperationAt: at(5), failed: 1 });
    expect(result.items.ONE_C.jobs[0]).toMatchObject({ id: 'job-1', canRetry: true });
    expect(result.items.OZON_SELLER).toMatchObject({ active: 1, lastSuccessAt: at(2), latestStatus: 'ACTIVE' });
    expect(result.items.WILDBERRIES).toMatchObject({ latestStatus: 'SUCCESS', lastSuccessAt: at(4), failed: 0 });
    expect(result.items.BOT_TELEGRAM_EMPLOYEE).toMatchObject({ latestStatus: 'FAILED', failed: 2, message: 'Нет доступа к исходной операции' });
    expect(result.items.UNKNOWN).toBeUndefined();
    expect(result.queue).toEqual({ connected: true, workerEnabled: true, counts: { active: 1 } });
    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain('synthetic-secret');
    expect(serialized).not.toContain('synthetic-key');
    expect(serialized).not.toContain('PRIVATE');
  });

  it('recognizes marketplace channels without treating unrelated values as integrations', () => {
    expect(marketplaceJobKeys({ channel: 'OZON' })).toEqual(['OZON_SELLER']);
    expect(marketplaceJobKeys({ orders: [{ source: 'WILDBERRIES' }, { source: 'OZON' }, { source: 'SITE' }] })).toEqual(['WILDBERRIES', 'OZON_SELLER']);
    expect(marketplaceJobKeys({ orders: [{ source: 'ONE_C' }] })).toEqual([]);
  });
});
