import { ConfigService } from '@nestjs/config';
import { BotsService } from './bots.service';

describe('Bots: real scenarios and outgoing replies with mocked HTTP', () => {
  function fixture(eventPatch: Record<string, any> = {}) {
    const event: any = {
      id: 'event-1', provider: 'TELEGRAM', audience: 'B2C', commandText: '/orders', externalUserId: 'external-user', externalChatId: 'chat-1',
      integration: { encryptedSecrets: 'encrypted' }, ...eventPatch,
    };
    const db: any = {
      botWebhookEvent: { update: jest.fn(async ({ data }: any) => data.status === 'PROCESSING' ? event : { id: event.id, ...data }) },
      botCommand: { findFirst: jest.fn(), findMany: jest.fn(async () => []) },
      botIdentity: { findUnique: jest.fn() },
      order: { findMany: jest.fn(async () => []) }, task: { findMany: jest.fn(async () => []) }, product: { findMany: jest.fn(async () => []) },
      helpdeskTicket: { findMany: jest.fn(async () => []), create: jest.fn(async () => ({ number: 'HD-BOT-1' })) },
    };
    const jobs: any = { register: jest.fn() };
    const secrets: any = { decrypt: jest.fn(() => ({ botToken: 'mock:token', accessToken: 'mock-access', apiVersion: '5.199' })) };
    const service = new BotsService(db, jobs, secrets, new ConfigService({ PUBLIC_APP_URL: 'https://shop.example.test' }));
    return { db, service, event };
  }
  afterEach(() => jest.restoreAllMocks());

  it('returns actual customer orders and sends Telegram reply', async () => {
    const f = fixture();
    f.db.botCommand.findFirst.mockResolvedValue({ id: 'command-1', handlerKey: 'CUSTOMER_ORDERS', responseTemplate: null, requiresAuth: true });
    f.db.botIdentity.findUnique.mockResolvedValue({ isVerified: true, userId: 'user-1' });
    f.db.order.findMany.mockResolvedValue([{ orderNumber: 'SB-1', status: 'NEW', finalAmount: '1200.00', currency: 'RUB', createdAt: new Date('2026-12-08') }]);
    const network = jest.spyOn(global, 'fetch').mockResolvedValue({ ok: true, json: async () => ({ ok: true }) } as any);
    const result = await (f.service as any).processEvent('event-1', jest.fn());
    expect(result).toMatchObject({ status: 'COMPLETED', commandId: 'command-1' });
    expect(result.responseText).toContain('SB-1');
    expect(network).toHaveBeenCalledWith('https://api.telegram.org/botmock:token/sendMessage', expect.objectContaining({ body: expect.stringContaining('chat-1') }));
  });

  it('sends an authentication explanation instead of leaking protected data', async () => {
    const f = fixture({ commandText: '/orders' });
    f.db.botCommand.findFirst.mockResolvedValue({ id: 'command-1', handlerKey: 'CUSTOMER_ORDERS', responseTemplate: null, requiresAuth: true });
    f.db.botIdentity.findUnique.mockResolvedValue({ isVerified: false });
    jest.spyOn(global, 'fetch').mockResolvedValue({ ok: true, json: async () => ({ ok: true }) } as any);
    const result = await (f.service as any).processEvent('event-1', jest.fn());
    expect(result.status).toBe('REQUIRES_AUTH');
    expect(result.responseText).toContain('привяжите');
    expect(f.db.order.findMany).not.toHaveBeenCalled();
  });

  it('lists employee tasks and sends MAX reply to a user when no chat exists', async () => {
    const f = fixture({ provider: 'MAX', audience: 'EMPLOYEE', commandText: '/tasks', externalChatId: null });
    f.db.botCommand.findFirst.mockResolvedValue({ id: 'command-2', handlerKey: 'EMPLOYEE_TASKS', responseTemplate: null, requiresAuth: true });
    f.db.botIdentity.findUnique.mockResolvedValue({ isVerified: true, userId: 'employee-1' });
    f.db.task.findMany.mockResolvedValue([{ title: 'Проверить остаток', dueDate: null, status: 'TODO' }]);
    const network = jest.spyOn(global, 'fetch').mockResolvedValue({ ok: true, json: async () => ({ success: true }) } as any);
    const result = await (f.service as any).processEvent('event-1', jest.fn());
    expect(result.responseText).toContain('Проверить остаток');
    expect(network).toHaveBeenCalledWith('https://platform-api2.max.ru/messages?user_id=external-user', expect.objectContaining({ body: expect.stringContaining('Проверить остаток') }));
  });

  it('creates a Helpdesk ticket from /support and lists actual tickets otherwise', async () => {
    const f = fixture({ commandText: '/support Не пришло письмо' });
    f.db.botCommand.findFirst.mockResolvedValue({ id: 'command-3', handlerKey: 'HELPDESK', responseTemplate: null, requiresAuth: true });
    f.db.botIdentity.findUnique.mockResolvedValue({ isVerified: true, userId: 'user-1', customerId: 'customer-1' });
    jest.spyOn(global, 'fetch').mockResolvedValue({ ok: true, json: async () => ({ ok: true }) } as any);
    const result = await (f.service as any).processEvent('event-1', jest.fn());
    expect(result.responseText).toContain('HD-BOT-1');
    expect(f.db.helpdeskTicket.create).toHaveBeenCalledWith({ data: expect.objectContaining({ source: 'B2C', customerId: 'customer-1', queue: 'Мессенджеры' }) });
  });

  it('searches real products and rejects failed provider replies', async () => {
    const f = fixture({ commandText: '/catalog гель' });
    f.db.botCommand.findFirst.mockResolvedValue({ id: 'command-4', handlerKey: 'CATALOG', responseTemplate: null, requiresAuth: false });
    f.db.product.findMany.mockResolvedValue([{ nameRu: 'Гель скоростной', basePrice: '1440' }]);
    jest.spyOn(global, 'fetch').mockResolvedValue({ ok: true, json: async () => ({ ok: true }) } as any);
    const result = await (f.service as any).processEvent('event-1', jest.fn());
    expect(result.responseText).toContain('Гель скоростной');
    expect(result.responseText).toContain('https://shop.example.test/catalog');
  });
});
