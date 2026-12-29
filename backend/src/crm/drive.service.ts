import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { chmod, copyFile, mkdir, open, readFile, stat, unlink, writeFile } from 'fs/promises';
import { createReadStream } from 'node:fs';
import { Readable } from 'node:stream';
import { COPYFILE_EXCL } from 'node:constants';
import { resolve } from 'path';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CrmReadAccess } from './read-access';
import { driveReadPermission, driveWhere, DriveReadPermission, DriveWritePermission } from './drive-access';
import { recordCrmChange } from './history';
import { DriveFolderDto, DriveListDto, DriveLocationDto, DriveUpdateDto } from './drive.dto';
import { NasWebdavService } from './nas-webdav.service';
import { NasSmbService } from './nas-smb.service';

export const driveSelect = { id: true, name: true, kind: true, scope: true, ownerId: true, parentId: true, mime: true, size: true, storageBackend: true, restricted: true, deletedAt: true, createdAt: true, updatedAt: true } as const;
export function driveName(value: string) {
  const name = String(value || '').normalize('NFC').trim();
  if (!name || name.length > 180 || /[\x00-\x1f\x7f/\\<>:"|?*]/.test(name) || /^\.+$/.test(name)) throw new BadRequestException('Название: от 1 до 180 символов, без слешей и специальных символов');
  return name;
}
export function driveMime(name: string, buffer: Buffer) {
  const ext = name.split('.').pop()?.toLowerCase() || '';
  if (['png','jpg','jpeg','webp'].includes(ext)) {
    if (ext === 'png' && buffer.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return 'image/png';
    if (['jpg','jpeg'].includes(ext) && buffer.subarray(0, 3).equals(Buffer.from([255,216,255]))) return 'image/jpeg';
    if (ext === 'webp' && buffer.toString('ascii',0,4) === 'RIFF' && buffer.toString('ascii',8,12) === 'WEBP') return 'image/webp';
    throw new BadRequestException('Содержимое изображения не соответствует расширению');
  }
  if (ext === 'pdf') {
    if (buffer.toString('ascii', 0, 5) !== '%PDF-') throw new BadRequestException('Некорректный PDF');
    return 'application/pdf';
  }
  if (['txt','csv','md'].includes(ext)) return 'text/plain';
  // No active office/archive/media content is embedded in the origin of the CRM.
  return 'application/octet-stream';
}

@Injectable()
export class CrmDriveService {
  constructor(private readonly prisma: PrismaService, private readonly config: ConfigService, private readonly policies: CrmReadAccess, private readonly nas?: NasWebdavService, private readonly nasSmb?: NasSmbService) {}
  private storageScope(actor: string, scope: string) { return scope === 'TEAM' ? { scope: 'TEAM' } : { scope: 'PERSONAL', ownerId: actor }; }
  private read<T>(operation: (db: Prisma.TransactionClient) => Promise<T>) {
    return this.prisma.$transaction(operation, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead, timeout: 15000 });
  }
  private async access(db: Prisma.TransactionClient, actor: string, permission: DriveReadPermission | DriveWritePermission, scope?: string) {
    const read = await this.policies.resolve(db, actor, driveReadPermission(permission));
    const write = permission.endsWith('.write') ? await this.policies.resolve(db, actor, permission) : undefined;
    return driveWhere(read, permission.startsWith('content_plan.') ? 'TEAM' : scope, write);
  }
  private async node(db: any, id: string, access: Prisma.CrmDriveNodeWhereInput, includeTrash = false) {
    const node = await db.crmDriveNode.findFirst({ where: { AND: [access, { id, ...(includeTrash ? {} : { deletedAt: null }) }] } });
    if (!node) throw new NotFoundException('Файл или папка не найдены либо недоступны');
    return node;
  }
  private async folder(db: any, id: string | null | undefined, access: Prisma.CrmDriveNodeWhereInput, scope: string) {
    if (!id) return null;
    const folder = await this.node(db, id, access);
    if (folder.kind !== 'FOLDER' || folder.scope !== scope) throw new BadRequestException('Выберите папку в том же диске');
    return folder;
  }
  // Serialize tree/uniqueness/quota decisions, including concurrent moves/restores.
  private async write<T>(operation: (db: any) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(async db => {
        // Department/task editors take the department lock first as well.
        await db.$executeRaw`SELECT pg_advisory_xact_lock(73422112)`;
        await db.$executeRaw`SELECT pg_advisory_xact_lock(73422109)`;
        return operation(db);
      }, { timeout: 15000 });
    } catch (error: any) {
      if (error.code === 'P2002') throw new ConflictException('В этой папке уже есть файл или папка с таким именем');
      throw error;
    }
  }
  private root() { return resolve(this.config.get<string>('CRM_DRIVE_STORAGE_DIR') || 'private-crm-files'); }
  private quota() { return null; }

  list(dto: DriveListDto, actor: string, permission: DriveReadPermission = 'crm.read') {
    return this.read(async db => {
    const scope = permission === 'content_plan.read' ? 'TEAM' : dto.scope || 'PERSONAL', access = await this.access(db, actor, permission, scope);
    const crumbs: any[] = [];
    if (dto.parentId && !dto.search && dto.view !== 'trash' && dto.view !== 'recent') {
      let folder = await this.folder(db, dto.parentId, access, scope);
      while (folder && crumbs.length < 100) {
        crumbs.unshift({ id: folder.id, name: folder.name });
        folder = folder.parentId ? await this.folder(db, folder.parentId, access, scope) : null;
      }
    }
    const where: any = { AND: [access], deletedAt: dto.view === 'trash' ? { not: null } : null };
    if (dto.view === 'trash') where.OR = [{ parentId: null }, { parent: { deletedAt: null } }];
    else if (!dto.search && dto.view !== 'recent') where.parentId = dto.parentId || null;
    if (dto.view === 'recent') where.kind = 'FILE';
    if (dto.search?.trim()) where.name = { contains: dto.search.trim(), mode: 'insensitive' };
    const [items, total, used] = await Promise.all([
      db.crmDriveNode.findMany({ where, select: driveSelect, orderBy: [{ kind: 'desc' }, { [dto.sort || 'name']: dto.direction || 'asc' }, { id: 'asc' }], skip: dto.offset || 0, take: 100 }),
      db.crmDriveNode.count({ where }),
      db.crmDriveNode.aggregate({ where: access, _sum: { size: true } }),
    ]);
    return { items, total, crumbs, used: used._sum.size || 0, usageScope: 'visible', quota: this.quota(), maxFileSize: null };
    });
  }
  createFolder(dto: DriveFolderDto, actor: string) {
    return this.write(async db => {
      const access = await this.access(db, actor, 'crm.write', dto.scope);
      await this.folder(db, dto.parentId, access, dto.scope);
      return db.crmDriveNode.create({ data: { name: driveName(dto.name), kind: 'FOLDER', scope: dto.scope, ownerId: actor, parentId: dto.parentId || null }, select: driveSelect });
    });
  }
  private async activeStorageBackend() { return this.nasSmb ? await this.nasSmb.activeBackend() : this.nas ? await this.nas.activeBackend() : 'LOCAL'; }
  private remoteService(backend: string) { return backend === 'NAS_SMB' ? this.nasSmb : backend === 'NAS_WEBDAV' ? this.nas : undefined; }
  private async storeUpload<T>(file: any, save: (data: { name: string; mime: string; storageKey: string; size: number; storageBackend: string }) => Promise<T>) {
    const buffered = Buffer.isBuffer(file?.buffer), streamed = typeof file?.path === 'string';
    if (!buffered && !streamed) throw new BadRequestException('Выберите файл');
    const size = buffered ? file.buffer.length : (await stat(file.path)).size;
    if (!size) throw new BadRequestException('Выберите непустой файл');
    // Browsers send UTF-8 multipart filenames; Multer exposes them as latin1.
    const raw = String(file.originalname || 'Файл');
    const decoded = Buffer.from(raw, 'latin1').toString('utf8');
    const name = driveName(decoded.includes('\ufffd') || /[^\u0000-\u00ff]/.test(raw) ? raw : decoded);
    let prefix = file.buffer;
    if (streamed) {
      const handle = await open(file.path, 'r');
      try { prefix = Buffer.alloc(12); await handle.read(prefix, 0, 12, 0); }
      finally { await handle.close(); }
    }
    const mime = driveMime(name, prefix), storageKey = randomUUID();
    const storageBackend = await this.activeStorageBackend(), remote = this.remoteService(storageBackend);
    const path = resolve(this.root(), storageKey);
    try {
      if (remote) await remote.put(storageKey, buffered ? file.buffer : createReadStream(file.path));
      else {
        await mkdir(this.root(), { recursive: true });
        if (buffered) await writeFile(path, file.buffer, { flag: 'wx', mode: 0o600 });
        else { await copyFile(file.path, path, COPYFILE_EXCL); await chmod(path, 0o600); }
      }
      return await save({ name, mime, storageKey, size, storageBackend });
    } catch (error) {
      if (remote) await remote.remove(storageKey);
      else await unlink(path).catch(() => undefined);
      throw error;
    } finally {
      if (streamed) await unlink(file.path).catch(() => undefined);
    }
  }
  async upload(file: any, dto: DriveLocationDto, actor: string, permission: DriveWritePermission = 'crm.write') {
    const scope = permission === 'content_plan.write' ? 'TEAM' : dto.scope || 'PERSONAL';
    await this.read(async db => this.folder(db, dto.parentId, await this.access(db, actor, permission, scope), scope));
    return this.storeUpload(file, data => this.write(async db => {
      await this.folder(db, dto.parentId, await this.access(db, actor, permission, scope), scope);
      return db.crmDriveNode.create({ data: { ...data, kind: 'FILE', scope, ownerId: actor, parentId: dto.parentId || null }, select: driveSelect });
    }));
  }
  // Card uploads have no intermediate public TEAM record, even if linking fails.
  async uploadAttachment(kind: 'task' | 'lead', id: string, file: any, actor: string, permission: DriveWritePermission = 'crm.write') {
    await this.read(db => this.attachmentParent(db, kind, id, actor, permission));
    return this.storeUpload(file, data => this.write(async db => {
      await this.attachmentParent(db, kind, id, actor, permission);
      const node = await db.crmDriveNode.create({ data: { ...data, kind: 'FILE', scope: 'TEAM', restricted: true, ownerId: actor }, select: driveSelect });
      const result = kind === 'task'
        ? await db.crmTaskFile.create({ data: { taskId: id, nodeId: node.id }, include: { node: { select: driveSelect } } })
        : await db.crmLeadFile.create({ data: { leadId: id, nodeId: node.id }, include: { node: { select: driveSelect } } });
      await recordCrmChange(db, actor, kind === 'task' ? 'crm.task' : 'crm.lead', id, null, { file: node.name }, ['file'], 'Прикреплён файл');
      if (kind === 'task') await this.invalidatePublication(db, id);
      return result;
    }));
  }
  private async tree(db: Prisma.TransactionClient, root: { id: string; scope: string }) {
    const ids = new Set([root.id]);
    let frontier = [root.id];
    while (frontier.length) {
      const children = await db.crmDriveNode.findMany({ where: { scope: root.scope, parentId: { in: frontier }, deletedAt: null }, select: { id: true }, take: 10001 });
      frontier = children.map(row => row.id);
      if (frontier.some(id => ids.has(id)) || ids.size + frontier.length > 10000) throw new BadRequestException('Папка слишком большая или повреждена. Обратитесь к администратору.');
      frontier.forEach(id => ids.add(id));
    }
    return [...ids];
  }
  private async assertAll(db: Prisma.TransactionClient, selection: Prisma.CrmDriveNodeWhereInput, access: Prisma.CrmDriveNodeWhereInput) {
    if (await db.crmDriveNode.count({ where: { AND: [selection, { NOT: access }] } })) throw new NotFoundException('Операция недоступна: недостаточно прав на содержимое папки');
  }
  update(id: string, dto: DriveUpdateDto, actor: string) {
    return this.write(async db => {
      const access = await this.access(db, actor, 'crm.write');
      const node = await this.node(db, id, access);
      if (node.kind === 'FOLDER') await this.assertAll(db, { id: { in: await this.tree(db, node) } }, access);
      if (dto.parentId !== undefined) {
        let target = await this.folder(db, dto.parentId, access, node.scope);
        let depth = 0;
        while (target) {
          if (target.id === id) throw new BadRequestException('Нельзя переместить папку в саму себя или в её подпапку');
          if (++depth > 90) throw new BadRequestException('Слишком большая вложенность папок');
          target = target.parentId ? await this.folder(db, target.parentId, access, node.scope) : null;
        }
      }
      return db.crmDriveNode.update({ where: { id }, data: { name: dto.name === undefined ? undefined : driveName(dto.name), parentId: dto.parentId }, select: driveSelect });
    });
  }
  trash(id: string, actor: string) {
    return this.write(async db => {
      const access = await this.access(db, actor, 'crm.write');
      const node = await this.node(db, id, access), ids = await this.tree(db, node);
      await this.assertAll(db, { id: { in: ids } }, access);
      await db.crmDriveNode.updateMany({ where: { id: { in: ids } }, data: { deletedAt: new Date(), trashBatch: id } });
      return { ok: true };
    });
  }
  restore(id: string, actor: string) {
    return this.write(async db => {
      const access = await this.access(db, actor, 'crm.write');
      const node = await this.node(db, id, access, true);
      if (!node.deletedAt || node.trashBatch !== id) throw new BadRequestException('Восстановите родительскую папку из корзины');
      await this.folder(db, node.parentId, access, node.scope);
      const batch = { ...this.storageScope(actor, node.scope), trashBatch: id };
      await this.assertAll(db, batch, access);
      await db.crmDriveNode.updateMany({ where: batch, data: { deletedAt: null, trashBatch: null } });
      return { ok: true };
    });
  }
  testNas() {
    if (!this.nas) throw new BadRequestException('Подключение NAS недоступно');
    return this.nas.test();
  }
  testSmb() {
    if (!this.nasSmb) throw new BadRequestException('Подключение SMB NAS недоступно');
    return this.nasSmb.test();
  }
  async copyLocalToNas(confirm: boolean) {
    if (confirm !== true) throw new BadRequestException('Подтвердите копирование существующих файлов на NAS');
    const storageBackend = await this.activeStorageBackend(), remote = this.remoteService(storageBackend);
    if (!remote) throw new BadRequestException('Сначала включите и проверьте подключение NAS');
    const rows = await this.prisma.crmDriveNode.findMany({ where: { kind:'FILE', storageBackend:'LOCAL', storageKey:{ not:null } }, select:{ id:true, storageKey:true }, orderBy:{ createdAt:'asc' }, take:100 });
    let processed = 0;
    for (const row of rows) {
      if (!/^[a-f0-9-]{36}$/.test(row.storageKey || '')) throw new NotFoundException('Обнаружен некорректный storageKey; перенос остановлен');
      const buffer = await readFile(resolve(this.root(), row.storageKey!)).catch(() => { throw new NotFoundException('Локальный файл недоступен; перенос остановлен'); });
      await remote.put(row.storageKey!, buffer);
      const updated = await this.prisma.crmDriveNode.updateMany({ where:{ id:row.id, storageBackend:'LOCAL' }, data:{ storageBackend } });
      processed += updated.count;
    }
    const remaining = await this.prisma.crmDriveNode.count({ where:{ kind:'FILE', storageBackend:'LOCAL' } });
    return { processed, remaining, originalsRetained:true };
  }
  async content(id: string, actor: string, permission: DriveReadPermission = 'crm.read') {
    const visible = () => this.read(async db => this.node(db, id, await this.access(db, actor, permission)));
    const node = await visible();
    if (node.kind !== 'FILE' || !/^[a-f0-9-]{36}$/.test(node.storageKey || '')) throw new NotFoundException('Файл не найден');
    let buffer: Buffer;
    const remote = this.remoteService(node.storageBackend);
    try { buffer = remote ? await remote.read(node.storageKey!) : await readFile(resolve(this.root(), node.storageKey)); }
    catch { throw new NotFoundException('Содержимое файла недоступно. Обратитесь к администратору.'); }
    const fresh = await visible(); // Access may have changed during disk I/O.
    if (fresh.storageKey !== node.storageKey || fresh.storageBackend !== node.storageBackend) throw new NotFoundException('Содержимое файла изменилось. Повторите запрос.');
    return { name: fresh.name, mime: fresh.mime, buffer };
  }
  async contentStream(id: string, actor: string, permission: DriveReadPermission = 'crm.read') {
    const visible = () => this.read(async db => this.node(db, id, await this.access(db, actor, permission)));
    const node = await visible();
    if (node.kind !== 'FILE' || !/^[a-f0-9-]{36}$/.test(node.storageKey || '')) throw new NotFoundException('Файл не найден');
    let stream: Readable, size: number | null = null;
    const remote = this.remoteService(node.storageBackend);
    try {
      if (remote) ({ stream, size } = await remote.stream(node.storageKey!));
      else { size = (await stat(resolve(this.root(), node.storageKey))).size; stream = createReadStream(resolve(this.root(), node.storageKey)); }
    } catch { throw new NotFoundException('Содержимое файла недоступно. Обратитесь к администратору.'); }
    const fresh = await visible();
    if (fresh.storageKey !== node.storageKey || fresh.storageBackend !== node.storageBackend) { stream.destroy(); throw new NotFoundException('Содержимое файла изменилось. Повторите запрос.'); }
    return { name: fresh.name, mime: fresh.mime, stream, size };
  }
  // A file ID or a generic crm.write grant never authorizes access to its parent.
  // Attachment access and the durable file policy must both authorize the actor.
  private async attachmentParent(db: Prisma.TransactionClient, kind: 'task' | 'lead', id: string, actor: string, permission: 'crm.read' | 'crm.write' | 'content_plan.read' | 'content_plan.write') {
    const reading = permission.endsWith('.read');
    const readPermission = permission.startsWith('content_plan.') ? 'content_plan.read' : 'crm.read';
    const read = await this.policies.resolve(db, actor, readPermission);
    const write = reading ? null : await this.policies.resolve(db, actor, permission);
    const parent = kind === 'task'
      ? await db.task.findFirst({ where: { AND: [{ id, status: { not: 'CANCELLED' } }, read.tasks(), ...(write ? [write.tasks()] : [])] }, select: { id: true } })
      : await db.lead.findFirst({ where: { AND: [{ id }, read.leads(), ...(write ? [write.leads('crm.write')] : [])] }, select: { id: true } });
    if (!parent) throw new NotFoundException(kind === 'task' ? 'Задача не найдена или недоступна' : 'Сделка не найдена или недоступна');
  }
  taskFiles(taskId: string, actor: string, permission: 'crm.read' | 'content_plan.read' = 'crm.read') {
    return this.prisma.$transaction(async db => {
      await this.attachmentParent(db, 'task', taskId, actor, permission);
      const access = await this.access(db, actor, permission, 'TEAM');
      return db.crmTaskFile.findMany({ where: { taskId, node: { AND: [access, { deletedAt: null, scope: 'TEAM' }] } }, include: { node: { select: driveSelect } }, orderBy: [{ createdAt: 'desc' }, { nodeId: 'asc' }] });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  }
  link(taskId: string, nodeId: string, actor: string, permission: 'crm.write' | 'content_plan.write' = 'crm.write') {
    return this.write(async db => {
      await this.attachmentParent(db, 'task', taskId, actor, permission);
      const node = await this.node(db, nodeId, await this.access(db, actor, permission));
      if (node.kind !== 'FILE' || node.scope !== 'TEAM') throw new BadRequestException('К задачам можно прикреплять только файлы командного диска');
      const existing=await db.crmTaskFile.findUnique({where:{taskId_nodeId:{taskId,nodeId}}});
      const result=await db.crmTaskFile.upsert({ where: { taskId_nodeId: { taskId, nodeId } }, create: { taskId, nodeId }, update: {}, include: { node: { select: driveSelect } } });
      if(!existing){await recordCrmChange(db,actor,'crm.task',taskId,null,{file:node.name},['file'],'Прикреплён файл');await this.invalidatePublication(db,taskId);}
      return result;
    });
  }
  unlinkTask(taskId: string, nodeId: string, actor: string, permission: 'crm.write' | 'content_plan.write' = 'crm.write') {
    return this.write(async db => {
      await this.attachmentParent(db, 'task', taskId, actor, permission);
      const link = await db.crmTaskFile.findUnique({ where: { taskId_nodeId: { taskId, nodeId } }, include: { node: true } });
      if (link) {
        await this.node(db, nodeId, await this.access(db, actor, driveReadPermission(permission)), true);
        await db.crmTaskFile.deleteMany({ where: { taskId, nodeId } });
        await recordCrmChange(db, actor, 'crm.task', taskId, { file: link.node.name }, null, ['file'], 'Убрано вложение');
        await this.invalidatePublication(db, taskId);
      }
      return { ok: true };
    });
  }
  private async invalidatePublication(db:any,taskId:string){await db.$executeRaw`SELECT pg_advisory_xact_lock(73422111)`;await db.crmPublication.updateMany({where:{taskId,approvedAt:{not:null}},data:{approvedAt:null,approvedById:null,status:'REVIEW',version:{increment:1}}});}
  leadFiles(leadId: string, actor: string) {
    return this.prisma.$transaction(async db => {
      await this.attachmentParent(db, 'lead', leadId, actor, 'crm.read');
      const access = await this.access(db, actor, 'crm.read', 'TEAM');
      return db.crmLeadFile.findMany({ where: { leadId, node: { AND: [access, { scope: 'TEAM', deletedAt: null }] } }, include: { node: { select: driveSelect } }, orderBy: [{ createdAt: 'desc' }, { nodeId: 'asc' }] });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  }
  linkLead(leadId: string, nodeId: string, actor: string) {
    return this.write(async db => {
      await this.attachmentParent(db, 'lead', leadId, actor, 'crm.write');
      const node = await this.node(db, nodeId, await this.access(db, actor, 'crm.write'));
      if (node.kind !== 'FILE' || node.scope !== 'TEAM') throw new BadRequestException('Прикрепите файл командного диска');
      const existing = await db.crmLeadFile.findUnique({ where: { leadId_nodeId: { leadId, nodeId } } });
      const result = await db.crmLeadFile.upsert({ where: { leadId_nodeId: { leadId, nodeId } }, create: { leadId, nodeId }, update: {}, include: { node: { select: driveSelect } } });
      if (!existing) await recordCrmChange(db, actor, 'crm.lead', leadId, null, { file: node.name }, ['file'], 'Прикреплён файл');
      return result;
    });
  }
  unlinkLead(leadId: string, nodeId: string, actor: string) {
    return this.write(async db => {
      await this.attachmentParent(db, 'lead', leadId, actor, 'crm.write');
      const link = await db.crmLeadFile.findUnique({ where: { leadId_nodeId: { leadId, nodeId } }, include: { node: true } });
      if (link) {
        await this.node(db, nodeId, await this.access(db, actor, 'crm.read'), true);
        await db.crmLeadFile.deleteMany({ where: { leadId, nodeId } });
        await recordCrmChange(db, actor, 'crm.lead', leadId, { file: link.node.name }, null, ['file'], 'Убрано вложение');
      }
      return { ok: true };
    });
  }
}
