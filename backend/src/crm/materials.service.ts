import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CrmReadAccess } from './read-access';
import { MaterialLinkDto, MaterialProjectDto, MaterialProjectUpdateDto } from './dto/material.dto';

const projectInclude = { links: { orderBy: [{ position: 'asc' as const }, { createdAt: 'asc' as const }, { id: 'asc' as const }] } } satisfies Prisma.CrmMaterialProjectInclude;

@Injectable()
export class CrmMaterialsService {
  constructor(private readonly prisma: PrismaService, private readonly access: CrmReadAccess) {}

  private async run<T>(actorId: string, permission: string, operation: (db: Prisma.TransactionClient) => Promise<T>) {
    return this.prisma.$transaction(async db => {
      await this.access.resolve(db, actorId, permission);
      return operation(db);
    });
  }
  private async detail(db: Prisma.TransactionClient, id: string) {
    const row = await db.crmMaterialProject.findUnique({ where: { id }, include: projectInclude });
    if (!row) throw new NotFoundException('Проект материалов не найден');
    return row;
  }
  private url(value: string) {
    const raw = value.trim();
    try {
      const url = new URL(raw);
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('unsafe');
      return url.toString();
    } catch { throw new BadRequestException('Укажите ссылку начиная с https:// или http://, без логина и пароля в адресе'); }
  }
  private async owner(db: Prisma.TransactionClient, id: string) {
    const row = await db.user.findUnique({ where: { id }, select: { firstName: true, lastName: true, email: true } });
    if (!row) throw new ForbiddenException('Пользователь недоступен');
    return [row.firstName, row.lastName].filter(Boolean).join(' ') || row.email;
  }
  list(actorId: string) {
    return this.run(actorId, 'crm.read', db => db.crmMaterialProject.findMany({ include: projectInclude, orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }], take: 200 }));
  }
  detailFor(actorId: string, id: string) { return this.run(actorId, 'crm.read', db => this.detail(db, id)); }
  create(actorId: string, dto: MaterialProjectDto) {
    return this.run(actorId, 'crm.write', async db => {
      const title = dto.title.trim();
      if (!title) throw new BadRequestException('Введите название проекта');
      return db.crmMaterialProject.create({ data: { ownerId: actorId, ownerName: await this.owner(db, actorId), title, description: dto.description?.trim() || '' }, include: projectInclude });
    });
  }
  update(actorId: string, id: string, dto: MaterialProjectUpdateDto) {
    return this.run(actorId, 'crm.write', async db => {
      await this.detail(db, id);
      if (dto.title !== undefined && !dto.title.trim()) throw new BadRequestException('Введите название проекта');
      return db.crmMaterialProject.update({ where: { id }, data: { title: dto.title?.trim(), description: dto.description?.trim() }, include: projectInclude });
    });
  }
  remove(actorId: string, id: string) {
    return this.run(actorId, 'crm.write', async db => { await this.detail(db, id); await db.crmMaterialProject.delete({ where: { id } }); return { deleted: true }; });
  }
  addLink(actorId: string, id: string, dto: MaterialLinkDto) {
    return this.run(actorId, 'crm.write', async db => {
      await this.detail(db, id);
      const title = dto.title.trim();
      if (!title) throw new BadRequestException('Введите название ссылки');
      const aggregate = await db.crmMaterialLink.aggregate({ where: { projectId: id }, _max: { position: true } });
      try {
        await db.crmMaterialLink.create({ data: { projectId: id, title, url: this.url(dto.url), note: dto.note?.trim() || '', position: (aggregate._max.position ?? -1) + 1 } });
      } catch (error) {
        if ((error as Prisma.PrismaClientKnownRequestError).code === 'P2002') throw new BadRequestException('Эта ссылка уже добавлена в проект');
        throw error;
      }
      return this.detail(db, id);
    });
  }
  updateLink(actorId: string, id: string, linkId: string, dto: MaterialLinkDto) {
    return this.run(actorId, 'crm.write', async db => {
      await this.detail(db, id);
      const link = await db.crmMaterialLink.findFirst({ where: { id: linkId, projectId: id } });
      if (!link) throw new NotFoundException('Ссылка не найдена');
      if (!dto.title.trim()) throw new BadRequestException('Введите название ссылки');
      try {
        await db.crmMaterialLink.update({ where: { id: linkId }, data: { title: dto.title.trim(), url: this.url(dto.url), note: dto.note?.trim() || '' } });
      } catch (error) {
        if ((error as Prisma.PrismaClientKnownRequestError).code === 'P2002') throw new BadRequestException('Эта ссылка уже добавлена в проект');
        throw error;
      }
      return this.detail(db, id);
    });
  }
  removeLink(actorId: string, id: string, linkId: string) {
    return this.run(actorId, 'crm.write', async db => {
      await this.detail(db, id);
      const link = await db.crmMaterialLink.findFirst({ where: { id: linkId, projectId: id }, select: { id: true } });
      if (!link) throw new NotFoundException('Ссылка не найдена');
      await db.crmMaterialLink.delete({ where: { id: linkId } });
      return this.detail(db, id);
    });
  }
}
