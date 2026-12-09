import { ServiceUnavailableException } from '@nestjs/common';
import { SystemSettingsController } from './system-settings.controller';

describe('SMTP acceptance endpoint', () => {
  const settings: any = {};
  const departments: any = {};
  const dto = { recipient: 'admin@example.test' };

  it('sends only an explicit test message through the configured SMTP service', async () => {
    const smtp = { send: jest.fn().mockResolvedValue(undefined) };
    const controller = new SystemSettingsController(settings, departments, smtp as any, {} as any);
    await expect(controller.testSmtp(dto)).resolves.toEqual({ success: true, message: 'Тестовое письмо принято SMTP-сервером' });
    expect(smtp.send).toHaveBeenCalledWith({ recipient: dto.recipient, subject: 'SARKISIAN: проверка SMTP', text: 'Это тестовое письмо для проверки подключения SMTP. Заказы, записи и другие бизнес-операции не затронуты.' });
  });

  it('does not expose provider errors or claim delivery when SMTP rejects the message', async () => {
    const smtp = { send: jest.fn().mockRejectedValue(new Error('secret password and private host')) };
    const controller = new SystemSettingsController(settings, departments, smtp as any, {} as any);
    await expect(controller.testSmtp(dto)).rejects.toThrow(ServiceUnavailableException);
    await expect(controller.testSmtp(dto)).rejects.toThrow('Не удалось отправить тестовое письмо. Проверьте SMTP-настройки и доступность сервера.');
  });
});
