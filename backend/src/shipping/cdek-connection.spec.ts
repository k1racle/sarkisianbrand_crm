import { ConfigService } from '@nestjs/config';
import { CdekProvider } from './cdek.provider';

describe('CDEK read-only connection acceptance', () => {
  const prisma: any = {
    ecosystemIntegration: {
      findUnique: jest.fn().mockResolvedValue({ isEnabled: true, environment: 'TEST', config: { clientId: 'mock-id', senderCityCode: '44' }, encryptedSecrets: 'mock' }),
      update: jest.fn().mockResolvedValue({}), updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
  const config = new ConfigService({ STOREFRONT_EXTERNAL_CALLS_ENABLED: 'true' });
  const secrets: any = { decrypt: () => ({ clientSecret: 'mock-secret' }) };
  beforeEach(() => jest.clearAllMocks());

  it('records CONNECTED only after a valid tariff response and never creates a shipment', async () => {
    const provider = new CdekProvider(prisma, config, secrets);
    const request = jest.spyOn(provider as any, 'request').mockResolvedValue({ total_sum: 0 });
    await expect(provider.testConnection()).resolves.toEqual({ success: true, message: 'API СДЭК доступен; тестовый расчёт выполнен без создания отправления' });
    expect(request).toHaveBeenCalledWith('/calculator/tariff', expect.anything(), expect.objectContaining({ packages: [{ weight: 100 }] }));
    expect(prisma.ecosystemIntegration.update).toHaveBeenCalledWith({ where: { key: 'CDEK' }, data: expect.objectContaining({ status: 'CONNECTED' }) });
  });

  it('records a safe ERROR when the provider does not confirm the tariff', async () => {
    const provider = new CdekProvider(prisma, config, secrets);
    jest.spyOn(provider as any, 'request').mockResolvedValue({ errors: [{ message: 'rejected' }] });
    await expect(provider.testConnection()).rejects.toThrow('не подтвердил тестовый расчёт');
    expect(prisma.ecosystemIntegration.updateMany).toHaveBeenCalledWith({ where: { key: 'CDEK' }, data: expect.objectContaining({ status: 'ERROR' }) });
  });
});
