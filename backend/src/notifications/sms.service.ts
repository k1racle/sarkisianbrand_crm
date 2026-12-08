import { BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { IntegrationSecretsService } from '../system-settings/integration-secrets.service';

@Injectable()
export class SmsService {
  constructor(private readonly prisma: PrismaService, private readonly config: ConfigService, private readonly secrets: IntegrationSecretsService) {}

  async send(phone: string, text: string) {
    if (this.config.get<string>('STOREFRONT_EXTERNAL_CALLS_ENABLED') !== 'true') throw new ServiceUnavailableException('Внешние запросы отключены. Включите их только на проверенном стенде после настройки SMS Aero');
    const integration = await this.prisma.ecosystemIntegration.findUnique({ where: { key: 'SMS_AERO' } });
    const values = { ...(integration?.config as Record<string, unknown> || {}), ...this.secrets.decrypt(integration?.encryptedSecrets) } as Record<string, string>;
    if (!integration?.isEnabled || !values.email || !values.apiKey || !values.signature) throw new BadRequestException('Заполните и включите SMS Aero: email, API-ключ и подпись отправителя');
    const number = phone.replace(/\D/g, '');
    if (number.length < 8 || number.length > 15 || !text.trim()) throw new BadRequestException('Некорректный телефон или пустой текст SMS');
    const response = await fetch('https://gate.smsaero.ru/v2/sms/send', {
      method: 'POST', headers: { authorization: `Bearer ${values.apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ number, sign: values.signature, text: text.trim() }), signal: AbortSignal.timeout(10000), redirect: 'error',
    });
    const result = await response.json().catch(() => null) as any;
    if (!response.ok || result?.success !== true) throw new ServiceUnavailableException('SMS Aero не подтвердила отправку сообщения');
    await this.prisma.ecosystemIntegration.update({ where: { key: 'SMS_AERO' }, data: { status: 'CONNECTED', lastTestAt: new Date(), lastTestMessage: 'SMS Aero подтвердила отправку сообщения' } });
    return { success: true, providerMessageId: result?.data?.id || result?.id || null };
  }
}
