import { OzonSyncService } from './ozon-sync.service';
import { WildberriesFbsService } from './wildberries-fbs.service';

const response = (value: unknown) => new Response(JSON.stringify(value), { status: 200, headers: { 'content-type': 'application/json' } });

describe('Marketplace read-only connection acceptance', () => {
  beforeEach(() => { process.env.STOREFRONT_EXTERNAL_CALLS_ENABLED = 'true'; });
  afterEach(() => { delete process.env.STOREFRONT_EXTERNAL_CALLS_ENABLED; jest.restoreAllMocks(); });

  it('checks Ozon FBS without importing orders', async () => {
    const prisma: any = { ecosystemIntegration: {
      findUnique: jest.fn().mockResolvedValue({ isEnabled: true, config: { clientId: 'fixture' }, encryptedSecrets: 'opaque' }),
      update: jest.fn().mockResolvedValue({}), updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    } };
    const oms: any = { ingestMarketplace: jest.fn() };
    const service = new OzonSyncService(prisma, { decrypt: () => ({ apiKey: 'fixture-key' }) } as any, oms);
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(response({ postings: [], has_next: false }));
    await expect(service.testConnection()).resolves.toEqual({ success: true, message: 'Ozon Seller API доступен; страница FBS прочитана без импорта заказов' });
    expect(oms.ingestMarketplace).not.toHaveBeenCalled();
    expect(prisma.ecosystemIntegration.update).toHaveBeenCalledWith({ where: { key: 'OZON_SELLER' }, data: expect.objectContaining({ status: 'CONNECTED' }) });
  });

  it('checks WB orders and statuses without importing or polling', async () => {
    const prisma: any = { ecosystemIntegration: {
      findUnique: jest.fn().mockResolvedValue({ isEnabled: true, environment: 'TEST', encryptedSecrets: 'opaque' }),
      update: jest.fn().mockResolvedValue({}), updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    } };
    const oms: any = { ingestMarketplace: jest.fn(), assertMarketplaceImport: jest.fn() };
    const service = new WildberriesFbsService(prisma, oms, { decrypt: () => ({ apiToken: 'fixture-token' }) } as any);
    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(response({ orders: [], next: 0 }));
    await expect(service.testConnection()).resolves.toEqual({ success: true, message: 'Wildberries API доступен; заказы и статусы FBS прочитаны без импорта' });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(oms.ingestMarketplace).not.toHaveBeenCalled();
    expect(oms.assertMarketplaceImport).not.toHaveBeenCalled();
    expect(prisma.ecosystemIntegration.update).toHaveBeenCalledWith({ where: { key: 'WILDBERRIES' }, data: expect.objectContaining({ status: 'CONNECTED' }) });
  });

  it('does not call external APIs when explicit external opt-in is absent', async () => {
    delete process.env.STOREFRONT_EXTERNAL_CALLS_ENABLED;
    const fetchSpy = jest.spyOn(globalThis, 'fetch');
    const prisma: any = { ecosystemIntegration: { findUnique: jest.fn(), update: jest.fn(), updateMany: jest.fn().mockResolvedValue({ count: 1 }) } };
    const service = new OzonSyncService(prisma, { decrypt: () => ({}) } as any, {} as any);
    await expect(service.testConnection()).rejects.toThrow('Внешние вызовы отключены');
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
