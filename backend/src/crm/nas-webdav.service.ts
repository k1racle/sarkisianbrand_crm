import { BadRequestException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IntegrationStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { IntegrationSecretsService } from '../system-settings/integration-secrets.service';
import { Readable } from 'node:stream';

type NasConfig = { id: string; baseUrl: string; rootUrl: string; segments: string[]; authorization: string };

@Injectable()
export class NasWebdavService {
  private readonly logger = new Logger(NasWebdavService.name);
  private directorySignature = '';
  constructor(private readonly prisma: PrismaService, private readonly config: ConfigService, private readonly secrets: IntegrationSecretsService) {}

  private async configuration(requireEnabled = true): Promise<NasConfig> {
    const row = await this.prisma.ecosystemIntegration.findUnique({ where: { key:'NAS_WEBDAV' } });
    if (!row || (requireEnabled && !row.isEnabled)) throw new BadRequestException('Включите и настройте подключение QNAP NAS');
    const values = { ...((row.config || {}) as Record<string, unknown>), ...this.secrets.decrypt(row.encryptedSecrets) };
    const baseUrl = String(values.baseUrl || '').trim(), remotePath = String(values.remotePath || '').trim(), username = String(values.username || '').trim(), password = String(values.password || '');
    if (!baseUrl || !remotePath || !username || !password) throw new BadRequestException('Заполните адрес WebDAV, папку, пользователя и пароль NAS');
    let url: URL;
    try { url = new URL(baseUrl); } catch { throw new BadRequestException('Адрес WebDAV некорректен'); }
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) throw new BadRequestException('Для NAS требуется HTTPS URL без параметров и учётных данных в адресе');
    const segments = remotePath.split('/').filter(Boolean);
    if (!segments.length || segments.length > 20 || segments.some(segment => ['.', '..'].includes(segment) || /[\\\x00-\x1f]/.test(segment))) throw new BadRequestException('Укажите безопасный относительный путь к выделенной папке NAS');
    url.pathname = `${url.pathname.replace(/\/$/, '')}/`;
    let root = url.toString();
    for (const segment of segments) root = new URL(`${encodeURIComponent(segment)}/`, root).toString();
    return { id:row.id, baseUrl:url.toString(), rootUrl:root, segments, authorization:`Basic ${Buffer.from(`${username}:${password}`).toString('base64')}` };
  }
  private externalAllowed() {
    if (this.config.get<string>('STOREFRONT_EXTERNAL_CALLS_ENABLED') !== 'true') throw new ServiceUnavailableException('Внешние вызовы отключены. Разрешите их только на проверенном стенде');
  }
  private async request(config: NasConfig, url: string, method: 'GET' | 'PUT' | 'DELETE' | 'MKCOL' | 'PROPFIND', body?: Buffer | Readable) {
    this.externalAllowed();
    let response: Response;
    try {
      response = await fetch(url, { method, redirect:'error', signal:AbortSignal.timeout(15000), headers:{ Authorization:config.authorization, ...(method === 'PROPFIND' ? { Depth:'0' } : {}), ...(body ? { 'Content-Type':'application/octet-stream' } : {}) }, body:body as any, duplex:'half' } as RequestInit & { duplex: 'half' });
    } catch { throw new ServiceUnavailableException('Нет связи с QNAP WebDAV. Проверьте сеть, HTTPS и доступность NAS'); }
    const success = response.ok || (method === 'MKCOL' && response.status === 405) || (method === 'DELETE' && response.status === 404);
    if (!success) { await response.body?.cancel().catch(() => undefined); throw new ServiceUnavailableException(`QNAP WebDAV ответил HTTP ${response.status}`); }
    return response;
  }
  private async ensureDirectory(config: NasConfig) {
    const signature = `${config.baseUrl}:${config.rootUrl}`;
    if (this.directorySignature === signature) return;
    let current = config.baseUrl;
    for (const segment of config.segments) {
      current = new URL(`${encodeURIComponent(segment)}/`, current).toString();
      await this.request(config, current, 'MKCOL');
    }
    this.directorySignature = signature;
  }
  async activeBackend() {
    try { await this.configuration(); this.externalAllowed(); return 'NAS_WEBDAV'; } catch { return 'LOCAL'; }
  }
  async put(storageKey: string, data: Buffer | Readable) {
    const config = await this.configuration();
    await this.ensureDirectory(config);
    await this.request(config, new URL(encodeURIComponent(storageKey), config.rootUrl).toString(), 'PUT', data);
  }
  async stream(storageKey: string) {
    const config = await this.configuration(false);
    const response = await this.request(config, new URL(encodeURIComponent(storageKey), config.rootUrl).toString(), 'GET');
    return { stream: response.body ? Readable.fromWeb(response.body as any) : Readable.from([]), size: Number(response.headers.get('content-length') || 0) || null };
  }
  async read(storageKey: string) {
    const { stream } = await this.stream(storageKey), chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(Buffer.from(chunk));
    return Buffer.concat(chunks);
  }
  async remove(storageKey: string) {
    try {
      const config = await this.configuration(false);
      await this.request(config, new URL(encodeURIComponent(storageKey), config.rootUrl).toString(), 'DELETE');
    } catch { this.logger.warn('Не удалось удалить отменённую загрузку на NAS; требуется очистка по storageKey'); }
  }
  async test() {
    try {
      const config = await this.configuration();
      await this.request(config, config.rootUrl, 'PROPFIND');
      const message = 'QNAP WebDAV доступен; выделенная папка существует. Тестовые файлы не создавались.';
      await this.prisma.ecosystemIntegration.update({ where:{ id:config.id }, data:{ status:IntegrationStatus.CONNECTED, lastTestAt:new Date(), lastTestMessage:message } });
      return { success:true, message };
    } catch (error) {
      const message = String((error as Error)?.message || error).slice(0, 500);
      await this.prisma.ecosystemIntegration.updateMany({ where:{ key:'NAS_WEBDAV' }, data:{ status:IntegrationStatus.ERROR, lastTestAt:new Date(), lastTestMessage:message } });
      throw error;
    }
  }
}
