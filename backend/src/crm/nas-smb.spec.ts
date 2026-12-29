import { NasSmbService } from './nas-smb.service';
import { existsSync, writeFileSync } from 'node:fs';

describe('SMB NAS storage', () => {
  const key = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  function fixture() {
    const integration = { id: 'nas-1', key: 'NAS_SMB', isEnabled: true, config: { host: 'nas.local', share: 'CRM-Files', remotePath: '/sarkisian-crm', username: 'DOMAIN\\crm-user' }, encryptedSecrets: 'opaque' };
    const prisma: any = { ecosystemIntegration: { findUnique: jest.fn().mockResolvedValue(integration), update: jest.fn().mockResolvedValue({}), updateMany: jest.fn().mockResolvedValue({ count: 1 }) } };
    const service = new NasSmbService(prisma, { get: () => 'true' } as any, { decrypt: () => ({ password: 'fixture-secret' }) } as any);
    const calls: any[] = [], temporary: string[] = [];
    (service as any).exec = (command: string, args: string[], options: any, callback: (error: Error | null) => void) => {
      calls.push({ command, args, options });
      const action = args[4];
      const match = action.match(/^put "([^"]+)"|^get "[^"]+" "([^"]+)"/);
      const path = match?.[1] || match?.[2];
      if (path) { temporary.push(path); if (action.startsWith('get ')) writeFileSync(path, 'document'); }
      callback(null);
    };
    return { service, calls, temporary };
  }
  it('uploads, reads, checks and removes files without secrets in arguments', async () => {
    const { service, calls, temporary } = fixture();
    await service.put(key, Buffer.from('document'));
    expect(calls[0].command).toBe('smbclient');
    expect(calls[0].args[0]).toBe('//nas.local/CRM-Files');
    expect(calls[0].args[1]).toBe('-U');
    expect(calls[0].args[2]).toBe('DOMAIN\\crm-user');
    expect(calls[0].args[4]).toMatch(/^put ".+" "sarkisian-crm\/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"$/);
    expect(calls[0].args.join(' ')).not.toContain('fixture-secret');
    expect(calls[0].options.env.PASSWD).toBe('fixture-secret');
    expect(existsSync(temporary[0])).toBe(false);
    expect((await service.read(key)).toString()).toBe('document');
    expect(existsSync(temporary[1])).toBe(false);
    await service.test();
    expect(calls.at(-1).args[4]).toBe('cd "sarkisian-crm"');
    await service.remove(key);
    expect(calls.at(-1).args[4]).toBe('rm "sarkisian-crm/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"');
  });
  it('rejects traversal and falls back to local storage when external calls are disabled', async () => {
    const { service, calls } = fixture();
    await expect(service.put('../etc/passwd', Buffer.from('no'))).rejects.toThrow('Некорректный ключ файла');
    expect(calls.length).toBe(0);
    const disabled = new NasSmbService({} as any, { get: () => 'false' } as any, { decrypt: () => ({}) } as any);
    await expect(disabled.activeBackend()).resolves.toBe('LOCAL');
  });
});
