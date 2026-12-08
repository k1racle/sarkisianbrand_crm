import { ConfigService } from '@nestjs/config';
import { CdekProvider } from './cdek.provider';

describe('Адаптер СДЭК: исключительно mock HTTP', () => {
  let network: jest.SpyInstance;
  const address = { city: 'Москва', cityCode: 44, address: 'Тестовая', deliveryMethod: 'COURIER' as const };
  const integration = { isEnabled: true, environment: 'TEST', config: { clientId: 'mock-id', senderCityCode: '44' }, encryptedSecrets: 'mock' };
  const make = (flag: string | undefined = 'true', record: any = integration) => new CdekProvider({ ecosystemIntegration: { findUnique: jest.fn().mockResolvedValue(record) } } as any, new ConfigService(flag === undefined ? {} : { STOREFRONT_EXTERNAL_CALLS_ENABLED: flag }), { decrypt: () => ({ clientSecret: 'mock-secret' }) } as any);
  const response = (body: unknown, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
  beforeEach(() => { network = jest.spyOn(global, 'fetch').mockRejectedValue(new Error('No real network')); });
  afterEach(() => jest.restoreAllMocks());

  it('собирает OAuth/calculator запросы и кэширует токен, но не обращается к настоящей сети', async () => {
    network.mockResolvedValueOnce(response({ access_token: 'mock-token', expires_in: 3600 })).mockResolvedValue(response({ total_sum: 456.78, period_max: 4 }));
    const provider = make();
    expect(await provider.calculate(address, 200)).toMatchObject({ available: true, amount: 456.78, estimatedDays: 4, requiresConfirmation: false });
    await provider.calculate({ ...address, deliveryMethod: 'PICKUP_POINT' }, 200);
    expect(network).toHaveBeenCalledTimes(3);
    expect(network.mock.calls[0][0]).toBe('https://api.edu.cdek.ru/v2/oauth/token');
    expect(network.mock.calls[0][1].body.get('grant_type')).toBe('client_credentials');
    expect(network.mock.calls[1][0]).toBe('https://api.edu.cdek.ru/v2/calculator/tariff');
    expect(JSON.parse(network.mock.calls[1][1].body)).toMatchObject({ tariff_code: 137, packages: [{ weight: 200 }], from_location: { code: 44 }, to_location: { code: 44 } });
    expect(JSON.parse(network.mock.calls[2][1].body).tariff_code).toBe(136);
  });
  it('разрешает только точное true, отклоняет ненастроенные реквизиты и неверный вес', async () => {
    for (const flag of ['', 'false', 'TRUE', '1']) expect(await make(flag).calculate(address, 200)).toMatchObject({ amount: null, available: false });
    expect(await make('true', { ...integration, isEnabled: false }).calculate(address, 200)).toMatchObject({ amount: null });
    expect(await make().calculate(address, 0)).toMatchObject({ amount: null });
    expect(await make().calculate({ ...address, cityCode: undefined }, 200)).toMatchObject({ amount: null });
    expect(network).not.toHaveBeenCalled();
  });
  it('ошибки, таймауты и некорректные суммы не превращаются в бесплатную доставку', async () => {
    for (const body of [{ total_sum: -1 }, { total_sum: '391' }, { total_sum: 0, errors: [{ code: 'ERROR' }] }, {}]) {
      network.mockReset().mockResolvedValueOnce(response({ access_token: 'mock-token', expires_in: 3600 })).mockResolvedValueOnce(response(body));
      expect(await make().calculate(address, 200)).toMatchObject({ amount: null, available: false, requiresConfirmation: true });
    }
    network.mockReset().mockRejectedValue(new Error('Timeout'));
    expect(await make().calculate(address, 200)).toMatchObject({ amount: null, available: false });
  });
  it('возвращает только полученные ПВЗ без фиктивных точек', async () => {
    network.mockResolvedValueOnce(response({ access_token: 'mock-token', expires_in: 3600 })).mockResolvedValueOnce(response([{ code: 'MOCK', name: 'Тестовый', location: { address: 'Тестовая, 1', city_code: 44, latitude: 1, longitude: 2 } }, { code: 'NO_ADDRESS' }]));
    expect(await make().pickupPoints(44)).toMatchObject({ available: true, points: [{ code: 'MOCK', address: 'Тестовая, 1' }] });
    expect(network.mock.calls[1][0]).toBe('https://api.edu.cdek.ru/v2/deliverypoints?city_code=44&type=PVZ');
  });
});

describe('СДЭК: отправления, этикетки и статусы без реальной сети', () => {
  const uuid = '123e4567-e89b-42d3-a456-426614174001';
  const address = { city: 'Москва', cityCode: 44, address: 'Тестовая', deliveryMethod: 'COURIER' as const };
  const integration = { isEnabled: true, environment: 'TEST', config: { clientId: 'mock-id', senderCityCode: '44', senderName: 'Склад', senderPhone: '+79990000000' }, encryptedSecrets: 'mock' };
  const response = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
  function make(order: any) {
    const prisma: any = {
      ecosystemIntegration: { findUnique: jest.fn(async () => integration) },
      order: { findUnique: jest.fn(async () => order), update: jest.fn(async () => order) },
      auditLog: { create: jest.fn() },
    };
    return { prisma, provider: new CdekProvider(prisma, new ConfigService({ STOREFRONT_EXTERNAL_CALLS_ENABLED: 'true' }), { decrypt: () => ({ clientSecret: 'mock-secret' }) } as any) };
  }
  function order(): any {
    return { id: 'order-1', orderNumber: 'SB-1', status: 'NEW', buyerName: 'Анна Волкова', buyerPhone: '+79990000001', user: null,
      shippingAddress: { cityCode: 44, deliveryMethod: 'COURIER' }, shippingExternalId: null, shippingStatus: null,
      items: [{ id: 'line-1', productName: 'Гель', externalSku: 'GEL-1', price: '1000.00', quantity: 2, variant: { options: { weightGrams: 100 } } }] };
  }
  afterEach(() => jest.restoreAllMocks());

  it('creates a shipment from the actual order and does not mark it shipped', async () => {
    const network = jest.spyOn(global, 'fetch').mockResolvedValueOnce(response({ access_token: 'mock-token', expires_in: 3600 }) as any).mockResolvedValueOnce(response({ entity: { uuid, cdek_number: 'CDEK-1' } }) as any);
    const f = make(order());
    await expect(f.provider.createShipment('SB-1', address, 200)).resolves.toMatchObject({ provider: 'CDEK', trackingNumber: 'CDEK-1', status: 'CREATED', externalId: uuid });
    const body = JSON.parse(String(network.mock.calls[1][1]!.body));
    expect(body).toMatchObject({ number: 'SB-1', tariff_code: 137, from_location: { code: 44 }, to_location: { code: 44 }, recipient: { name: 'Анна Волкова' } });
    expect(body.packages[0]).toMatchObject({ weight: 200, items: [{ ware_key: 'GEL-1', weight: 100, amount: 2 }] });
    expect(f.prisma.order.update).toHaveBeenCalledWith({ where: { id: 'order-1' }, data: expect.objectContaining({ shippingExternalId: uuid, trackingNumber: 'CDEK-1', shippingStatus: 'CREATED' }) });
    expect(f.prisma.order.update.mock.calls[0][0].data.status).toBeUndefined();
    expect(f.prisma.auditLog.create).toHaveBeenCalledTimes(1);
  });

  it('rejects duplicates and missing sender/weight without network', async () => {
    const duplicate = order();duplicate.shippingExternalId = uuid;
    await expect(make(duplicate).provider.createShipment('SB-1', address, 200)).rejects.toMatchObject({ status: 409 });
    const noSender = make(order());noSender.prisma.ecosystemIntegration.findUnique.mockResolvedValue({ ...integration, config: { ...integration.config, senderName: '' } });
    await expect(noSender.provider.createShipment('SB-1', address, 200)).rejects.toMatchObject({ status: 400 });
    await expect(make(order()).provider.createShipment('SB-1', address, 0)).rejects.toMatchObject({ status: 400 });
  });

  it('returns only a real HTTPS label and refreshes carrier status separately', async () => {
    const current = order();current.shippingExternalId = uuid;current.shippingStatus = 'CREATED';current.trackingNumber = 'CDEK-1';
    const network = jest.spyOn(global, 'fetch').mockResolvedValueOnce(response({ access_token: 'mock-token', expires_in: 3600 }) as any).mockResolvedValueOnce(response({ entity: { url: 'https://cabinet.cdek.ru/label.pdf' } }) as any).mockResolvedValueOnce(response({ entity: { statuses: [{ code: 'ACCEPTED' }] } }) as any);
    const f = make(current);
    await expect(f.provider.label('SB-1')).resolves.toMatchObject({ url: 'https://cabinet.cdek.ru/label.pdf', trackingNumber: 'CDEK-1' });
    await expect(f.provider.refreshStatus('SB-1')).resolves.toMatchObject({ status: 'ACCEPTED', externalId: uuid });
    expect(f.prisma.order.update).toHaveBeenCalledWith({ where: { id: 'order-1' }, data: expect.objectContaining({ shippingStatus: 'ACCEPTED' }) });
  });
});
