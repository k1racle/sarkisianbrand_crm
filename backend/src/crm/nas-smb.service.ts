import { BadRequestException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IntegrationStatus } from '@prisma/client';
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, stat, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { PrismaService } from '../prisma/prisma.service';
import { IntegrationSecretsService } from '../system-settings/integration-secrets.service';

type SmbConfig = { id: string; unc: string; username: string; password: string; remotePath: string };

@Injectable()
export class NasSmbService {
  private readonly logger = new Logger(NasSmbService.name);
  private exec = execFile;
  constructor(private readonly prisma: PrismaService, private readonly config: ConfigService, private readonly secrets: IntegrationSecretsService) {}

  private async configuration(requireEnabled = true): Promise<SmbConfig> {
    const row = await this.prisma.ecosystemIntegration.findUnique({ where: { key: 'NAS_SMB' } });
    if (!row || (requireEnabled && !row.isEnabled)) throw new BadRequestException('Включите и настройте подключение SMB NAS');
    const values = { ...((row.config || {}) as Record<string, unknown>), ...this.secrets.decrypt(row.encryptedSecrets) };
    const host = String(values.host || '').trim(), share = String(values.share || '').trim(), remotePath = String(values.remotePath || '').trim(), username = String(values.username || '').trim(), password = String(values.password || '');
    if (!host || !share || !remotePath || !username || !password) throw new BadRequestException('Заполните сервер, общую папку, путь, пользователя и пароль SMB NAS');
    if (!/^[a-z0-9.-]+$/i.test(host) || /[\\/\x00-\x1f]/.test(share) || /[\x00-\x1f]/.test(username)) throw new BadRequestException('Некорректные сервер, общая папка или пользователь SMB');
    const segments = remotePath.split('/').filter(Boolean);
    if (!segments.length || segments.length > 20 || segments.some(segment => ['.', '..', '"'].includes(segment) || /[\\\x00-\x1f]/.test(segment))) throw new BadRequestException('Укажите безопасный относительный путь внутри общей папки SMB');
    return { id: row.id, unc: `//${host}/${share}`, username, password, remotePath: segments.join('/') };
  }
  private externalAllowed() {
    if (this.config.get<string>('STOREFRONT_EXTERNAL_CALLS_ENABLED') !== 'true') throw new ServiceUnavailableException('Внешние вызовы отключены. Разрешите их только на проверенном стенде');
  }
  private async command(config: SmbConfig, command: string) {
    this.externalAllowed();
    return new Promise<string>((resolve, reject) => {
      this.exec('smbclient', [config.unc, '-U', config.username, '-c', command], { env: { ...process.env, PASSWD: config.password }, timeout: 15000, maxBuffer: 64 * 1024, windowsHide: true }, error => {
        if (error) reject(new ServiceUnavailableException('SMB NAS недоступен. Проверьте сеть, сервер, общую папку и права пользователя'));
        else resolve('');
      });
    });
  }
  private async temporary() {
    const path = resolve(tmpdir(), `sarkisian-smb-${randomUUID()}`);
    await mkdir(tmpdir(), { recursive: true });
    return path;
  }
  private remote(config: SmbConfig, key: string) {
    if (!/^[a-f0-9-]{36}$/.test(key)) throw new BadRequestException('Некорректный ключ файла');
    return `${config.remotePath}/${key}`;
  }
  async activeBackend() {
    try { await this.configuration(); this.externalAllowed(); return 'NAS_SMB'; } catch { return 'LOCAL'; }
  }
  async put(storageKey: string, data: Buffer | Readable) {
    const config = await this.configuration(), path = await this.temporary();
    try {
      if (Buffer.isBuffer(data)) await writeFile(path, data, { flag: 'wx', mode: 0o600 });
      else await pipeline(data, createWriteStream(path, { flags: 'wx', mode: 0o600 }));
      await this.command(config, `put "${path}" "${this.remote(config, storageKey)}"`);
    } finally { await unlink(path).catch(() => undefined); }
  }
  async stream(storageKey: string) {
    const config = await this.configuration(false), path = await this.temporary();
    try {
      await this.command(config, `get "${this.remote(config, storageKey)}" "${path}"`);
      const size = (await stat(path)).size;
      const stream = createReadStream(path);
      stream.once('close', () => { void unlink(path).catch(() => undefined); });
      return { stream, size };
    } catch (error) { await unlink(path).catch(() => undefined); throw error; }
  }
  async read(storageKey: string) {
    const { stream } = await this.stream(storageKey), chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(Buffer.from(chunk));
    return Buffer.concat(chunks);
  }
  async remove(storageKey: string) {
    try {
      const config = await this.configuration(false);
      await this.command(config, `rm "${this.remote(config, storageKey)}"`);
    } catch { this.logger.warn('Не удалось удалить отменённую загрузку на SMB NAS; требуется очистка по storageKey'); }
  }
  async test() {
    try {
      const config = await this.configuration();
      await this.command(config, `cd "${config.remotePath}"`);
      const message = 'SMB NAS доступен; выделенная папка существует. Тестовые файлы не создавались.';
      await this.prisma.ecosystemIntegration.update({ where: { id: config.id }, data: { status: IntegrationStatus.CONNECTED, lastTestAt: new Date(), lastTestMessage: message } });
      return { success: true, message };
    } catch (error) {
      const message = String((error as Error)?.message || error).slice(0, 500);
      await this.prisma.ecosystemIntegration.updateMany({ where: { key: 'NAS_SMB' }, data: { status: IntegrationStatus.ERROR, lastTestAt: new Date(), lastTestMessage: message } });
      throw error;
    }
  }
}
