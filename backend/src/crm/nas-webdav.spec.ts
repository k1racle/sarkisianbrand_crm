import { mkdtemp, readFile, rm, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { NasWebdavService } from './nas-webdav.service';
import { CrmDriveService } from './drive.service';

const key = '11111111-1111-4111-8111-111111111111';
const integration = { id:'nas-1', key:'NAS_WEBDAV', isEnabled:true, config:{ baseUrl:'https://nas.example.test/webdav', remotePath:'/CRM-Files', username:'crm-service' }, encryptedSecrets:'opaque' };

describe('QNAP WebDAV storage', () => {
  afterEach(() => { jest.restoreAllMocks(); });
  function fixture(enabled = true) {
    const prisma: any = { ecosystemIntegration: {
      findUnique:jest.fn().mockResolvedValue(integration), update:jest.fn().mockResolvedValue({}), updateMany:jest.fn().mockResolvedValue({ count:1 }),
    } };
    const service = new NasWebdavService(prisma, { get:() => enabled ? 'true' : 'false' } as any, { decrypt:() => ({ password:'synthetic-password' }) } as any);
    return { service, prisma };
  }
  it('checks the existing folder with read-only PROPFIND and records the result', async () => {
    const f = fixture(), fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status:207 }));
    await expect(f.service.test()).resolves.toMatchObject({ success:true });
    const [url, options] = fetchMock.mock.calls[0] as any;
    expect(url).toBe('https://nas.example.test/webdav/CRM-Files/');
    expect(options).toMatchObject({ method:'PROPFIND', redirect:'error', headers:{ Depth:'0' } });
    expect(f.prisma.ecosystemIntegration.update).toHaveBeenCalledWith({ where:{ id:'nas-1' }, data:expect.objectContaining({ status:'CONNECTED' }) });
  });
  it('creates only the assigned directory and uploads the immutable storage key', async () => {
    const f = fixture(), fetchMock = jest.spyOn(globalThis, 'fetch').mockImplementation(async (_url, options: any) => new Response(null, { status:options.method === 'PUT' ? 201 : 201 }));
    await f.service.put(key, Buffer.from('synthetic-file'));
    const calls = fetchMock.mock.calls as any[];
    expect(calls.map(call => call[1].method)).toEqual(['MKCOL', 'PUT']);
    expect(calls[1][0]).toBe(`https://nas.example.test/webdav/CRM-Files/${key}`);
    expect(Buffer.from(calls[1][1].body).toString()).toBe('synthetic-file');
    await expect(f.service.activeBackend()).resolves.toBe('NAS_WEBDAV');
  });
  it('reads bytes and rejects non-HTTPS configuration before any request', async () => {
    const f = fixture();
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('abc', { status:200, headers:{ 'content-length':'3' } }));
    await expect(f.service.read(key)).resolves.toEqual(Buffer.from('abc'));
    const unsafe = new NasWebdavService({ ecosystemIntegration:{ findUnique:jest.fn().mockResolvedValue({ ...integration, config:{ ...integration.config, baseUrl:'http://nas.local/webdav' } }) } } as any, { get:() => 'true' } as any, { decrypt:() => ({ password:'synthetic-password' }) } as any);
    await expect(unsafe.put(key, Buffer.from('x'))).rejects.toThrow('HTTPS');
  });
  it('never calls NAS when external calls are explicitly disabled', async () => {
    const f = fixture(false), fetchMock = jest.spyOn(globalThis, 'fetch');
    await expect(f.service.activeBackend()).resolves.toBe('LOCAL');
    await expect(f.service.test()).rejects.toThrow('Внешние вызовы отключены');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('CRM drive NAS migration and reads', () => {
  it('copies an existing local file, marks its backend and retains the original', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'crm-nas-test-'));
    try {
      await writeFile(join(directory, key), 'local-original');
      const nas: any = { activeBackend:jest.fn().mockResolvedValue('NAS_WEBDAV'), put:jest.fn().mockResolvedValue(undefined) };
      const prisma: any = { crmDriveNode: {
        findMany:jest.fn().mockResolvedValue([{ id:'node-1', storageKey:key }]),
        updateMany:jest.fn().mockResolvedValue({ count:1 }), count:jest.fn().mockResolvedValue(0),
      } };
      const drive = new CrmDriveService(prisma, { get:() => directory } as any, {} as any, nas);
      await expect(drive.copyLocalToNas(true)).resolves.toEqual({ processed:1, remaining:0, originalsRetained:true });
      expect(nas.put).toHaveBeenCalledWith(key, Buffer.from('local-original'));
      await expect(readFile(join(directory, key), 'utf8')).resolves.toBe('local-original');
      await expect(drive.copyLocalToNas(false)).rejects.toThrow('Подтвердите');
    } finally { await rm(directory, { recursive:true, force:true }); }
  });

  it('uses the persisted backend without changing the authenticated content contract', async () => {
    const node = { id:'node-1', name:'Document.pdf', mime:'application/pdf', kind:'FILE', scope:'PERSONAL', ownerId:'actor', storageKey:key, storageBackend:'NAS_WEBDAV' };
    const db: any = { crmDriveNode:{ findFirst:jest.fn().mockResolvedValue(node) } };
    const prisma: any = { $transaction:jest.fn(async callback => callback(db)) };
    const policy: any = { actorId:'actor', allowed:() => false, company:() => false, tasks:() => ({}), leads:() => ({}) };
    const nas: any = { read:jest.fn().mockResolvedValue(Buffer.from('nas-content')) };
    const drive = new CrmDriveService(prisma, { get:() => undefined } as any, { resolve:jest.fn().mockResolvedValue(policy) } as any, nas);
    await expect(drive.content('node-1', 'actor')).resolves.toMatchObject({ name:'Document.pdf', buffer:Buffer.from('nas-content') });
    expect(nas.read).toHaveBeenCalledWith(key);
  });
});
