import { ConfigService } from '@nestjs/config';
import { SmsService } from './sms.service';

describe('SMS Aero adapter with mocked HTTP', () => {
  const integration = { isEnabled: true, config: { email: 'sender@example.test', signature: 'SARKISIAN' }, encryptedSecrets: 'encrypted' };
  function make(flag = 'true') {
    const prisma: any = { ecosystemIntegration: { findUnique: jest.fn(async () => integration), update: jest.fn() } };
    return { prisma, service: new SmsService(prisma, new ConfigService({ STOREFRONT_EXTERNAL_CALLS_ENABLED: flag }), { decrypt: () => ({ apiKey: 'mock-key' }) } as any) };
  }
  afterEach(() => jest.restoreAllMocks());

  it('does not call the network while external calls are disabled', async () => {
    const network = jest.spyOn(global, 'fetch');
    await expect(make('false').service.send('+79990000000', 'test')).rejects.toMatchObject({ status: 503 });
    expect(network).not.toHaveBeenCalled();
  });

  it('sends number, sender signature and text, accepting only confirmed success', async () => {
    const network = jest.spyOn(global, 'fetch').mockResolvedValue({ ok: true, json: async () => ({ success: true, data: { id: 'sms-1' } }) } as any);
    const f = make();
    await expect(f.service.send('+7 (999) 000-00-00', 'Код 123456')).resolves.toMatchObject({ success: true, providerMessageId: 'sms-1' });
    expect(JSON.parse(network.mock.calls[0][1]!.body as string)).toEqual({ number: '79990000000', sign: 'SARKISIAN', text: 'Код 123456' });
    expect((network.mock.calls[0][1]!.headers as any).authorization).toBe('Bearer mock-key');
    expect(f.prisma.ecosystemIntegration.update).toHaveBeenCalledWith({ where: { key: 'SMS_AERO' }, data: expect.objectContaining({ status: 'CONNECTED' }) });
  });

  it('rejects unconfirmed provider responses', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue({ ok: true, json: async () => ({ success: false }) } as any);
    await expect(make().service.send('+79990000000', 'test')).rejects.toMatchObject({ status: 503 });
  });
});
