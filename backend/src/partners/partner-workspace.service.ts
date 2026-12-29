import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';
import { mkdir, open, readFile, unlink, writeFile } from 'fs/promises';
import { resolve } from 'path';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { driveMime, driveName } from '../crm/drive.service';
import { PartnerGiftsService } from './partner-gifts.service';
import { PartnerCardTaskDto, PartnerChannelVerificationDto, PartnerClosingDocumentDto, PartnerCommentDto, PartnerCommonTaskDto, PartnerContentCreateDto, PartnerContentSubmitDto, PartnerContentUpdateDto, PartnerDocumentReviewDto, PartnerMemoCreateDto, PartnerPasswordDto, PartnerSelfProfileDto, PartnerWorkspaceProfileDto } from './partner-workspace.dto';
import { COLLABORATION_LABELS, chooseAccountant, chooseMemoSigner, collaborationCapabilities, instagramChannel, socialChannels, telegramChannel, memoLabel, participantLabel, staffName } from './partner-workspace.rules';
import { cashAvailable } from './partners.service';

const DEFAULT_PIPELINE = '00000000-0000-4000-8000-000000000001';
const staffWhere: Prisma.UserWhereInput = { isActive: true, role: { notIn: ['CUSTOMER_B2C', 'CUSTOMER_B2B'] } };
const staffSelect = { id: true, firstName: true, lastName: true, email: true, position: true, role: true, isActive: true } as const;
const esc = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!));
const money = (value: unknown) => `${Number(value || 0).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₽`;

@Injectable()
export class PartnerWorkspaceService {
  constructor(private readonly prisma: PrismaService, private readonly gifts: PartnerGiftsService, private readonly config: ConfigService) {}

  private async participant(id: string, db: Prisma.TransactionClient | PrismaService = this.prisma) {
    const row = await db.partnerParticipant.findFirst({ where: { id, kind: { in: ['BLOGGER', 'REFERRAL'] } }, include: { user: { select: { email: true, phone: true, firstName: true, lastName: true, avatarStorageKey: true } } } });
    if (!row) throw new NotFoundException('Участник не найден');
    return row;
  }

  private async signer(db: Prisma.TransactionClient | PrismaService = this.prisma) {
    const users = await db.user.findMany({ where: staffWhere, select: staffSelect });
    const signer = chooseMemoSigner(users, process.env.PARTNER_MEMO_SIGNER_ID || '');
    if (!signer) throw new ServiceUnavailableException('Не удалось однозначно определить Владимира для подписи. Укажите PARTNER_MEMO_SIGNER_ID в настройках сервера.');
    return signer;
  }

  async detail(id: string) {
    const participant = await this.participant(id);
    const [content, events, tasks, requests, documents, attachments, team, entities, legalProfile, giftWorkspace, rewards, rewardTotals, payouts, payoutTotal, signer] = await Promise.all([
      this.prisma.partnerContentItem.findMany({ where: { participantId: id }, orderBy: [{ dueDate: 'asc' }, { createdAt: 'asc' }] }),
      this.prisma.partnerEvent.findMany({ where: { participantId: id }, orderBy: { createdAt: 'desc' }, take: 100 }),
      this.prisma.task.findMany({ where: { labels: { has: participantLabel(id) }, status: { not: 'CANCELLED' } }, select: { id: true, title: true, description: true, status: true, priority: true, dueDate: true, labels: true, createdAt: true, assignedToId: true, assignedTo: { select: staffSelect } }, orderBy: { createdAt: 'desc' }, take: 100 }),
      this.prisma.partnerShipmentRequest.findMany({ where: { participantId: id }, orderBy: { createdAt: 'desc' } }),
      this.prisma.partnerGeneratedDocument.findMany({ where: { participantId: id }, select: { id: true, documentType: true, title: true, fileName: true, status: true, templateVersion: true, createdAt: true, entity: { select: { id: true, legalName: true, entityType: true } } }, orderBy: { createdAt: 'desc' }, take: 100 }),
      this.prisma.partnerAttachment.findMany({ where: { participantId: id }, orderBy: { createdAt: 'desc' }, take: 200 }),
      this.prisma.user.findMany({ where: staffWhere, select: staffSelect, orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }] }),
      this.prisma.partnerLegalEntity.findMany({ where: { isActive: true }, select: { id: true, legalName: true, entityType: true, inn: true }, orderBy: { legalName: 'asc' } }),
      this.prisma.partnerLegalProfile.findUnique({ where: { userId: participant.userId } }),
      this.gifts.workspace(),
      this.prisma.partnerReward.findMany({ where: { participantId: id }, include: { order: { select: { orderNumber: true } }, registration: { select: { organization: { select: { name: true } } } } }, orderBy: { createdAt: 'desc' }, take: 100 }),
      this.prisma.partnerReward.groupBy({ by: ['unit', 'status'], where: { participantId: id }, _sum: { amount: true } }),
      this.prisma.partnerPayout.findMany({ where: { participantId: id }, orderBy: { createdAt: 'desc' }, take: 100 }),
      this.prisma.partnerPayout.aggregate({ where: { participantId: id, status: { in: ['REQUESTED', 'APPROVED', 'PAID'] } }, _sum: { amount: true } }),
      this.signer().catch(() => null),
    ]);
    const orders = await this.prisma.order.findMany({ where: { id: { in: requests.map(request => request.orderId).filter((orderId): orderId is string => Boolean(orderId)) } }, select: { id: true, orderNumber: true, status: true, trackingNumber: true, shippingStatus: true, shippingProvider: true, oneCStatus: true, isSynced1C: true, warehouseExecution: { select: { status: true, documentNumber: true, executorName: true, error: true, documents: true } }, items: { select: { productName: true, variantName: true, quantity: true } } } });
    const orderMap = new Map(orders.map(order => [order.id, order]));
    const requestViews = requests.map(request => ({ ...request, order: request.orderId ? orderMap.get(request.orderId) || null : null }));
    const actorNames = new Map(team.map(user => [user.id, staffName(user)]));
    const rewardSum = (status: string) => rewardTotals.filter(row => row.unit === 'RUB' && row.status === status).reduce((sum, row) => sum + Number(row._sum.amount || 0), 0);
    const earned = rewardSum('APPROVED'), pending = rewardSum('PENDING'), reserved = Number(payoutTotal._sum.amount || 0);
    const payment = { earned, pending, reserved, payable: cashAvailable(earned, reserved) };
    const channels = socialChannels([...(instagramChannel(participant.instagram)?.channels || []), ...(telegramChannel(participant.telegram)?.channels || []), ...(Array.isArray(participant.channels) ? participant.channels : [])], participant.channels, true);
    const participantView = { ...participant, channels, user: { email: participant.user.email, phone: participant.user.phone, firstName: participant.user.firstName, lastName: participant.user.lastName, avatarUrl: participant.user.avatarStorageKey ? this.avatarUrl(participant.userId, participant.user.avatarStorageKey) : null } };
    return {
      participant: participantView,
      rewards, payouts, payment,
      capabilities: collaborationCapabilities(participant.collaborationType),
      collaborationLabel: participant.collaborationType ? COLLABORATION_LABELS[participant.collaborationType] : 'Формат не указан',
      collaborationTypes: COLLABORATION_LABELS,
      content, documents, attachments, tasks, requests: requestViews, entities, legalProfile, team,
      products: giftWorkspace.products,
      shipments: giftWorkspace.shipments.filter((row: any) => row.participantId === id),
      comments: events.filter(event => event.type === 'COMMENT').map(event => ({ ...event, actorName: actorNames.get(event.actorId || '') || (event.actorId === participant.userId ? participant.displayName : 'Сотрудник') })),
      memoSigner: signer ? { id: signer.id, name: staffName(signer) } : null,
    };
  }

  async selfProfile(userId: string) {
    const participant = await this.prisma.partnerParticipant.findFirst({ where: { userId, kind: 'BLOGGER' }, include: { user: { select: { phone: true } } } });
    if (!participant) throw new NotFoundException('Участник не найден');
    const channels = socialChannels([...(instagramChannel(participant.instagram)?.channels || []), ...(telegramChannel(participant.telegram)?.channels || []), ...(Array.isArray(participant.channels) ? participant.channels : [])], participant.channels, true);
    return { displayName: participant.displayName, phone: participant.user.phone || '', shippingAddress: participant.shippingAddress, description: participant.description, channels, canEdit: participant.status === 'ACTIVE' };
  }

  async updateSelfProfile(userId: string, dto: PartnerSelfProfileDto) {
    const before = await this.prisma.partnerParticipant.findFirst({ where: { userId, kind: 'BLOGGER' } });
    if (!before || before.status !== 'ACTIVE') throw new ForbiddenException('Редактирование доступно только активному участнику');
    const dedicated = socialChannels([...(instagramChannel(before.instagram)?.channels || []), ...(telegramChannel(before.telegram)?.channels || [])], before.channels, true);
    const additional = socialChannels(dto.channels || [], before.channels, false).filter((channel: any) => !['INSTAGRAM', 'TELEGRAM'].includes(channel.platform));
    await this.prisma.$transaction(async tx => {
      await tx.partnerParticipant.update({ where: { id: before.id }, data: { displayName: dto.displayName.trim(), shippingAddress: dto.shippingAddress?.trim() || '', description: dto.description?.trim() || '', channels: [...dedicated, ...additional] as unknown as Prisma.InputJsonValue } });
      await tx.user.update({ where: { id: userId }, data: { phone: dto.phone?.trim() || null } });
      await tx.partnerEvent.create({ data: { participantId: before.id, actorId: userId, type: 'PROFILE_UPDATED_BY_AUTHOR', payload: { displayName: dto.displayName.trim(), channels: additional.map((channel: any) => channel.id) } } });
    });
    return this.selfProfile(userId);
  }

  async verifyChannel(actorId: string, participantId: string, channelId: string, dto: PartnerChannelVerificationDto) {
    const before = await this.participant(participantId), channels = socialChannels(before.channels, before.channels, true);
    if (!channels.some((channel: any) => channel.id === channelId)) throw new NotFoundException('Соцсеть не найдена');
    const updated = channels.map((channel: any) => channel.id === channelId ? { ...channel, verified: dto.verified } : channel);
    await this.prisma.$transaction(async tx => {
      await tx.partnerParticipant.update({ where: { id: participantId }, data: { channels: updated as unknown as Prisma.InputJsonValue } });
      await tx.partnerEvent.create({ data: { participantId, actorId, type: 'CHANNEL_VERIFICATION', payload: { channelId, verified: dto.verified, note: dto.note?.trim() || '' } } });
    });
    return { channels: updated };
  }

  async updateProfile(actorId: string, id: string, dto: PartnerWorkspaceProfileDto) {
    const before = await this.participant(id);
    const email = dto.email.trim().toLowerCase(), phone = dto.phone?.trim() || null, instagram = instagramChannel(dto.instagram), telegram = telegramChannel(dto.telegram);
    if (!instagram) throw new BadRequestException('Укажите Instagram как @username или ссылку на профиль');
    if (!telegram) throw new BadRequestException('Укажите Telegram как @username или ссылку на профиль');
    const previousChannels = (Array.isArray(before.channels) ? before.channels : []).filter((channel: any) => !/instagram\.com|(?:t|telegram)\.me/i.test(String(channel?.url || '')));
    const [emailOwner, phoneOwner] = await Promise.all([
      this.prisma.user.findUnique({ where: { email }, select: { id: true } }),
      phone ? this.prisma.user.findUnique({ where: { phone }, select: { id: true } }) : null,
    ]);
    if (emailOwner && emailOwner.id !== before.userId) throw new ConflictException('Этот email уже используется другим аккаунтом');
    if (phoneOwner && phoneOwner.id !== before.userId) throw new ConflictException('Этот телефон уже используется другим аккаунтом');
    return this.prisma.$transaction(async tx => {
      const result = await tx.partnerParticipant.update({ where: { id }, data: { displayName: dto.displayName.trim(), nickname: dto.nickname?.trim() || '', telegram: telegram.handle, collaborationType: dto.collaborationType || null, birthDate: dto.birthDate ? new Date(`${dto.birthDate.slice(0, 10)}T00:00:00.000Z`) : null, shippingAddress: dto.shippingAddress?.trim() || '', description: dto.description?.trim() || '', instagram: instagram.handle, channels: [...previousChannels, ...instagram.channels, ...telegram.channels] as unknown as Prisma.InputJsonValue } });
      await tx.user.update({ where: { id: before.userId }, data: { email, phone, birthDate: result.birthDate } });
      await tx.partnerEvent.create({ data: { participantId: id, actorId, type: 'PROFILE_UPDATED', payload: { before: { displayName: before.displayName, collaborationType: before.collaborationType }, after: { displayName: result.displayName, collaborationType: result.collaborationType } } } });
      return result;
    });
  }

  async setPassword(actorId: string, id: string, dto: PartnerPasswordDto) {
    const participant = await this.participant(id), password = dto.password;
    if (password.length < 10 || Buffer.byteLength(password, 'utf8') > 72 || !/[a-zа-я]/i.test(password) || !/\d/.test(password)) throw new BadRequestException('Пароль должен содержать 10–72 знака, буквы и цифры');
    const hash = await bcrypt.hash(password, 12);
    await this.prisma.$transaction(async tx => {
      await tx.user.update({ where: { id: participant.userId }, data: { password: hash, forcePasswordChange: false, passwordChangedAt: new Date() } });
      await tx.session.deleteMany({ where: { userId: participant.userId } });
      await tx.partnerEvent.create({
        data: { participantId: id, actorId, type: 'ACCESS_PASSWORD_CHANGED', payload: { userId: participant.userId } },
      });
      await tx.auditLog.create({
        data: { actorId, resource: 'partner-participant', resourceId: id, action: 'ACCESS_PASSWORD_CHANGED', payload: { userId: participant.userId } },
      });
    });
    return { updated: true };
  }

  async saveAvatar(actorId: string, participantId: string, file?: { buffer: Buffer; mimetype: string; size: number }) {
    const participant = await this.participant(participantId);
    if (!file || !Buffer.isBuffer(file.buffer) || !file.buffer.length) throw new BadRequestException('Выберите непустое изображение');
    if (file.size > 5 * 1024 * 1024 || file.buffer.length > 5 * 1024 * 1024) throw new BadRequestException('Размер изображения не должен превышать 5 МБ');
    const extension = this.imageExtension(file.buffer, file.mimetype || '');
    if (!extension) throw new BadRequestException('Поддерживаются изображения JPG, PNG и WEBP');
    const directory = this.avatarDirectory(), key = `${randomUUID()}.${extension}`, path = resolve(directory, key);
    await mkdir(directory, { recursive: true, mode: 0o700 });
    await writeFile(path, file.buffer, { flag: 'wx', mode: 0o600 });
    try {
      await this.prisma.$transaction(async tx => {
        await tx.user.update({ where: { id: participant.userId }, data: { avatarStorageKey: key } });
        await tx.partnerEvent.create({ data: { participantId, actorId, type: 'AVATAR_UPDATED', payload: { userId: participant.userId } } });
      });
    } catch (error) {
      await unlink(path).catch(() => undefined);
      throw error;
    }
    if (participant.user.avatarStorageKey) await this.removeAvatarFile(participant.user.avatarStorageKey);
    return { avatarUrl: this.avatarUrl(participant.userId, key) };
  }

  async removeAvatar(actorId: string, participantId: string) {
    const participant = await this.participant(participantId), key = participant.user.avatarStorageKey;
    await this.prisma.$transaction(async tx => {
      await tx.user.update({ where: { id: participant.userId }, data: { avatarStorageKey: null } });
      if (key) await tx.partnerEvent.create({ data: { participantId, actorId, type: 'AVATAR_REMOVED', payload: { userId: participant.userId } } });
    });
    if (key) await this.removeAvatarFile(key);
    return { removed: true };
  }

  async createContent(actorId: string, participantId: string, dto: PartnerContentCreateDto) {
    await this.participant(participantId);
    return this.prisma.partnerContentItem.create({ data: { participantId, title: dto.title.trim(), dueDate: new Date(`${dto.dueDate.slice(0, 10)}T00:00:00.000Z`), platforms: dto.platforms || [] } });
  }

  async createOwnContent(userId: string, dto: PartnerContentCreateDto) {
    const participant = await this.prisma.partnerParticipant.findFirst({ where: { userId, kind: 'BLOGGER' } });
    if (!participant || participant.status !== 'ACTIVE') throw new ForbiddenException('Календарь доступен только активному участнику программы');
    const allowed = new Set(socialChannels(participant.channels, participant.channels, true).filter((channel: any) => channel.verified).map((channel: any) => channel.platform));
    const platforms = [...new Set(dto.platforms || [])];
    if (!platforms.length) throw new BadRequestException('Выберите хотя бы одну площадку для публикации');
    if (platforms.some(platform => !allowed.has(platform))) throw new ForbiddenException('Площадка станет доступна после проверки менеджером');
    const title = dto.title.trim(), dueDate = new Date(`${dto.dueDate.slice(0, 10)}T00:00:00.000Z`);
    const existing = await this.prisma.partnerContentItem.findFirst({ where: { participantId: participant.id, dueDate, title: { equals: title, mode: 'insensitive' } } });
    if (existing) return existing;
    return this.prisma.$transaction(async tx => {
      const item = await tx.partnerContentItem.create({ data: { participantId: participant.id, title, dueDate, platforms } });
      await tx.partnerEvent.create({ data: { participantId: participant.id, actorId: userId, type: 'CONTENT_CREATED_BY_AUTHOR', payload: { contentId: item.id, title, dueDate, platforms } } });
      return item;
    });
  }

  async updateContent(actorId: string, id: string, dto: PartnerContentUpdateDto) {
    const before = await this.prisma.partnerContentItem.findUnique({ where: { id } });
    if (!before) throw new NotFoundException('Пункт контентного календаря не найден');
    const dueDate = dto.dueDate ? new Date(`${dto.dueDate.slice(0, 10)}T00:00:00.000Z`) : undefined;
    const moved = dueDate && dueDate.getTime() !== before.dueDate.getTime();
    const status = dto.status || before.status, publishedUrl = dto.publishedUrl === undefined ? before.publishedUrl : dto.publishedUrl.trim();
    const video = status === 'PUBLISHED' && !publishedUrl ? await this.prisma.partnerAttachment.findFirst({ where: { requestId: id, category: 'UGC_VIDEO' }, select: { id: true } }) : null;
    if (status === 'PUBLISHED' && !publishedUrl && !video) throw new BadRequestException('Добавьте ссылку или прикрепите видео перед публикацией');
    const result = await this.prisma.partnerContentItem.update({ where: { id }, data: { title: dto.title?.trim(), dueDate, movedFromDate: moved ? before.dueDate : before.movedFromDate, status, submittedAt: status === 'PENDING' ? null : before.submittedAt || new Date(), publishedUrl, platforms: dto.platforms === undefined ? before.platforms : dto.platforms } });
    await this.prisma.partnerEvent.create({ data: { participantId: before.participantId, actorId, type: 'CONTENT_UPDATED', payload: { contentId: id, before: { dueDate: before.dueDate, status: before.status }, after: { dueDate: result.dueDate, status: result.status } } } });
    return result;
  }

  async submitContent(userId: string, id: string, dto: PartnerContentSubmitDto = {}) {
    const row = await this.prisma.partnerContentItem.findFirst({ where: { id, participant: { userId, status: 'ACTIVE' } } });
    if (!row) throw new NotFoundException('Пункт календаря не найден');
    const publishedUrl = (dto.publishedUrl ?? row.publishedUrl).trim();
    const video = await this.prisma.partnerAttachment.findFirst({ where: { requestId: id, category: 'UGC_VIDEO' }, select: { id: true } });
    if (!publishedUrl && !video) throw new BadRequestException('Добавьте ссылку на видео или прикрепите файл перед отправкой');
    if (publishedUrl) {
      try { const url = new URL(publishedUrl); if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error(); }
      catch { throw new BadRequestException('Укажите ссылку на видео, начинающуюся с https:// или http://'); }
    }
    if (row.status !== 'PENDING') return row;
    const result = await this.prisma.partnerContentItem.update({ where: { id }, data: { status: 'SUBMITTED', submittedAt: row.submittedAt || new Date(), publishedUrl } });
    await this.prisma.partnerEvent.create({ data: { participantId: row.participantId, actorId: userId, type: 'CONTENT_SUBMITTED', payload: { contentId: id, title: row.title, hasVideo: Boolean(video), hasLink: Boolean(publishedUrl) } } });
    return result;
  }

  async comment(actorId: string, participantId: string, dto: PartnerCommentDto) {
    await this.participant(participantId);
    if (dto.contentId) {
      const content = await this.prisma.partnerContentItem.findFirst({ where: { id: dto.contentId, participantId }, select: { id: true } });
      if (!content) throw new NotFoundException('Материал не найден');
    }
    return this.prisma.partnerEvent.create({ data: { participantId, actorId, type: 'COMMENT', payload: { body: dto.body.trim(), contentId: dto.contentId || null } } });
  }

  async commentOwnContent(userId: string, contentId: string, dto: PartnerCommentDto) {
    const content = await this.prisma.partnerContentItem.findFirst({ where: { id: contentId, participant: { userId, status: 'ACTIVE' } } });
    if (!content) throw new NotFoundException('Материал не найден');
    return this.prisma.partnerEvent.create({ data: { participantId: content.participantId, actorId: userId, type: 'COMMENT', payload: { body: dto.body.trim(), contentId } } });
  }

  async createCommonTask(actorId: string, dto: PartnerCommonTaskDto) {
    const actor = await this.prisma.user.findFirst({ where: { id: actorId, ...staffWhere }, select: staffSelect });
    if (!actor) throw new ForbiddenException('Сотрудник не найден');
    return this.prisma.$transaction(async tx => {
      const task = await tx.task.create({ data: { pipelineId: DEFAULT_PIPELINE, title: dto.title.trim(), description: dto.description?.trim() || '', assignedToId: actorId, createdById: actorId, dueDate: new Date(dto.dueDate), labels: ['BLOGGERS_COMMON'] } });
      await tx.crmNotificationEvent.create({ data: { sourceKey: `BLOGGERS_COMMON:${task.id}`, kind: 'TASK_ASSIGNED', category: 'TASK', actorId, recipientId: actorId, taskId: task.id } });
      return task;
    });
  }

  async createTask(actorId: string, participantId: string, dto: PartnerCardTaskDto) {
    const participant = await this.participant(participantId);
    const assignee = await this.prisma.user.findFirst({ where: { id: dto.assignedToId, ...staffWhere }, select: staffSelect });
    if (!assignee) throw new BadRequestException('Выберите активного сотрудника');
    return this.prisma.$transaction(async tx => {
      const task = await tx.task.create({ data: { title: dto.title.trim(), description: dto.description?.trim() || `Участник: ${participant.displayName} (${participant.code})`, assignedToId: assignee.id, createdById: actorId, dueDate: dto.dueDate ? new Date(dto.dueDate) : null, priority: dto.priority || 'MEDIUM', labels: [participantLabel(participantId)] } });
      await tx.crmNotificationEvent.create({ data: { sourceKey: `PARTNER_TASK:${task.id}`, kind: 'TASK_ASSIGNED', category: 'TASK', actorId, recipientId: assignee.id, taskId: task.id } });
      await tx.partnerEvent.create({ data: { participantId, actorId, type: 'TASK_CREATED', payload: { taskId: task.id, title: task.title, assignee: staffName(assignee) } } });
      return task;
    });
  }

  async createMemo(actorId: string, participantId: string, dto: PartnerMemoCreateDto) {
    const existing = await this.prisma.partnerShipmentRequest.findUnique({ where: { requestKey: dto.requestKey } });
    if (existing) {
      if (existing.participantId !== participantId) throw new ConflictException('Ключ запроса уже использован для другой служебной записки');
      return { ...existing, repeated: true };
    }
    return this.prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext(${'partner-memo:' + dto.requestKey}))`;
      const repeated = await tx.partnerShipmentRequest.findUnique({ where: { requestKey: dto.requestKey } });
      if (repeated) {
        if (repeated.participantId !== participantId) throw new ConflictException('Ключ запроса уже использован для другой служебной записки');
        return { ...repeated, repeated: true };
      }
      const [participant, actor, signer] = await Promise.all([this.participant(participantId, tx), tx.user.findUnique({ where: { id: actorId }, select: staffSelect }), this.signer(tx)]);
      if (!actor) throw new NotFoundException('Сотрудник не найден');
      if (participant.status !== 'ACTIVE') throw new BadRequestException('Служебную записку можно создать только для активного участника');
      const id = randomUUID(), approvalTaskId = randomUUID();
      const memoNumber = `СЗ-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${id.slice(0, 6).toUpperCase()}`;
      const { requestKey, title, ...payload } = dto;
      const request = await tx.partnerShipmentRequest.create({ data: { id, requestKey, participantId, title: title.trim(), memoNumber, approvalTaskId, createdById: actorId, createdByName: staffName(actor), payload: payload as unknown as Prisma.InputJsonValue } });
      const description = [`ЖЁСТКО КРИТИЧЕСКИ ВАЖНО — требуется подпись служебной записки ${memoNumber}.`, `Отправка: ${title.trim()}`, `Получатель: ${participant.displayName} (${participant.code})`, `После подписи CRM автоматически создаст подарочный заказ и передаст его на склад через 1С.`].join('\n');
      await tx.task.create({ data: { id: approvalTaskId, pipelineId: DEFAULT_PIPELINE, title: `ЖЁСТКО КРИТИЧЕСКИ ВАЖНО: подписать ${memoNumber}`.slice(0, 200), description, priority: 'CRITICAL', assignedToId: signer.id, createdById: actorId, dueDate: new Date(Date.now() + 4 * 3600000), labels: [participantLabel(participantId), memoLabel(id)] } });
      await tx.crmNotificationEvent.create({ data: { sourceKey: `PARTNER_MEMO:${id}`, kind: 'TASK_ASSIGNED', category: 'TASK', actorId, recipientId: signer.id, taskId: approvalTaskId } });
      await tx.partnerEvent.create({ data: { participantId, actorId, type: 'MEMO_CREATED', payload: { requestId: id, memoNumber, signer: staffName(signer), taskId: approvalTaskId } } });
      await tx.auditLog.create({ data: { actorId, resource: 'partner-shipment-request', resourceId: id, action: 'MEMO_CREATED', payload: { participantId, approvalTaskId, signerId: signer.id } } });
      return { ...request, signer: { id: signer.id, name: staffName(signer) }, repeated: false };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, timeout: 30000 });
  }

  async signMemo(actorId: string, id: string) {
    return this.prisma.$transaction(async tx => {
      const locked = await tx.$queryRaw<any[]>`SELECT id FROM "PartnerShipmentRequest" WHERE id = ${id} FOR UPDATE`;
      if (!locked.length) throw new NotFoundException('Служебная записка не найдена');
      const request = await tx.partnerShipmentRequest.findUnique({ where: { id }, include: { participant: true } });
      if (!request) throw new NotFoundException('Служебная записка не найдена');
      const task = await tx.task.findUnique({ where: { id: request.approvalTaskId } });
      if (!task) throw new ConflictException('Задача на подпись не найдена. Операция остановлена.');
      if (task.assignedToId !== actorId) throw new ForbiddenException('Подписать служебную записку может только назначенный сотрудник');
      if (request.status === 'SENT_TO_WAREHOUSE' && request.orderId) return { ...request, repeated: true };
      if (request.status !== 'PENDING_SIGNATURE') throw new ConflictException('Служебная записка уже обработана');
      const signer = await tx.user.findUnique({ where: { id: actorId }, select: staffSelect });
      if (!signer) throw new ForbiddenException('Сотрудник не найден');
      const payload = request.payload as any;
      const order = await this.gifts.createIn(tx, request.createdById, { ...payload, participantId: request.participantId, requestKey: request.id });
      const signedAt = new Date();
      const updated = await tx.partnerShipmentRequest.update({ where: { id }, data: { status: 'SENT_TO_WAREHOUSE', signedById: actorId, signedByName: staffName(signer), signedAt, orderId: order.id } });
      await tx.task.update({ where: { id: task.id }, data: { status: 'DONE', progress: 100, completedAt: signedAt } });
      await tx.crmTaskComment.create({ data: { taskId: task.id, authorId: actorId, body: `Служебная записка ${request.memoNumber} подписана. Создан заказ ${order.orderNumber}; резерв и передача на склад через 1С подготовлены.` } });
      await tx.crmNotificationEvent.create({ data: { sourceKey: `PARTNER_MEMO_SIGNED:${id}`, kind: 'TASK_COMPLETED', category: 'TASK', actorId, recipientId: request.createdById, taskId: task.id, orderId: order.id } });
      await tx.partnerEvent.create({ data: { participantId: request.participantId, actorId, type: 'MEMO_SIGNED', payload: { requestId: id, memoNumber: request.memoNumber, orderId: order.id, orderNumber: order.orderNumber, signer: staffName(signer) } } });
      await tx.auditLog.create({ data: { actorId, resource: 'partner-shipment-request', resourceId: id, action: 'MEMO_SIGNED_AND_SENT', payload: { orderId: order.id, orderNumber: order.orderNumber } } });
      return { ...updated, orderNumber: order.orderNumber, repeated: false };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, timeout: 30000 });
  }

  async memoByTask(actorId: string, taskId: string) {
    const task = await this.prisma.task.findUnique({ where: { id: taskId }, select: { assignedToId: true } });
    if (!task) throw new NotFoundException('Задача не найдена');
    const request = await this.prisma.partnerShipmentRequest.findUnique({ where: { approvalTaskId: taskId } });
    if (!request) throw new NotFoundException('Служебная записка не найдена');
    return { ...request, canSign: task.assignedToId === actorId && request.status === 'PENDING_SIGNATURE' };
  }

  async printMemo(id: string) {
    const request = await this.prisma.partnerShipmentRequest.findUnique({ where: { id }, include: { participant: { include: { user: { select: { email: true, phone: true } } } } } });
    if (!request) throw new NotFoundException('Служебная записка не найдена');
    const payload = request.payload as any;
    const variants = await this.prisma.productVariant.findMany({ where: { id: { in: payload.items.map((line: any) => line.variantId) } }, select: { id: true, name: true, sku: true, product: { select: { nameRu: true } } } });
    const byId = new Map(variants.map(row => [row.id, row]));
    const lines = payload.items.map((line: any) => `<tr><td>${esc(byId.get(line.variantId)?.product.nameRu || line.variantId)}</td><td>${esc(byId.get(line.variantId)?.name || '')}</td><td>${esc(byId.get(line.variantId)?.sku || '')}</td><td>${line.quantity}</td></tr>`).join('');
    const signed = request.status === 'SENT_TO_WAREHOUSE';
    return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>${esc(request.memoNumber)}</title><style>body{font:14px Arial,sans-serif;color:#17202a;margin:40px;max-width:900px}h1{font-size:24px}table{width:100%;border-collapse:collapse;margin:24px 0}td,th{padding:10px;border:1px solid #aab2bd;text-align:left}.status{padding:12px;background:${signed ? '#e8f5ee' : '#fff4df'}}.sign{margin-top:48px;display:flex;justify-content:space-between;gap:40px}@media print{body{margin:16mm}}</style></head><body><p>SARKISIAN · внутренний документ</p><h1>Служебная записка ${esc(request.memoNumber)}</h1><p class="status"><b>${signed ? 'Подписана и передана на склад' : 'Ожидает подписи'}</b></p><p><b>Основание:</b> ${esc(request.title)}<br><b>Участник:</b> ${esc(request.participant.displayName)} (${esc(request.participant.code)})<br><b>Получатель:</b> ${esc(payload.recipientName)}, ${esc(payload.recipientPhone)}<br><b>Адрес:</b> ${esc(payload.deliveryAddress)}<br><b>Доставка:</b> ${esc(payload.deliveryService || 'не указана')}</p><table><thead><tr><th>Товар</th><th>Вариант</th><th>Артикул</th><th>Количество</th></tr></thead><tbody>${lines}</tbody></table><p><b>Примечание:</b> ${esc(payload.note || '—')}</p><p>Продажная стоимость: 0 ₽. После подписи формируется подарочный заказ, резервируются товары и задание передаётся на склад через 1С.</p><div class="sign"><span>Инициатор:<br><br>________________ / ${esc(request.createdByName)} /</span><span>Подпись:<br><br>________________ / ${esc(request.signedByName || 'Владимир')} /</span></div>${signed ? `<p>Подписано в CRM: ${esc(request.signedAt?.toLocaleString('ru-RU'))}</p>` : ''}</body></html>`;
  }

  async createClosingDocument(actorId: string, participantId: string, dto: PartnerClosingDocumentDto) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(dto.month)) throw new BadRequestException('Выберите месяц в формате ГГГГ-ММ');
    const participant = await this.participant(participantId);
    const capabilities = collaborationCapabilities(participant.collaborationType);
    if (dto.documentType === 'SERVICE_ACT' && !capabilities.canCreateAct) throw new ForbiddenException('Для этого формата сотрудничества акт не формируется');
    if (dto.documentType === 'INVOICE' && !capabilities.canCreateInvoice) throw new ForbiddenException('Для этого формата сотрудничества счёт не формируется');
    if (dto.documentType === 'INVOICE' && !dto.amount) throw new BadRequestException('Укажите сумму счёта');
    const [year, month] = dto.month.split('-').map(Number);
    const from = new Date(Date.UTC(year, month - 1, 1)), to = new Date(Date.UTC(year, month, 1));
    const [content, entity, profile] = await Promise.all([
      this.prisma.partnerContentItem.findMany({ where: { participantId, dueDate: { gte: from, lt: to } }, orderBy: { dueDate: 'asc' } }),
      this.prisma.partnerLegalEntity.findFirst({ where: { id: dto.entityId, isActive: true } }),
      this.prisma.partnerLegalProfile.findUnique({ where: { userId: participant.userId } }),
    ]);
    if (!entity) throw new BadRequestException('Выберите активные реквизиты SARKISIAN');
    if (!profile) throw new BadRequestException('Участник должен заполнить данные исполнителя в личном кабинете');
    if (dto.documentType === 'SERVICE_ACT' && (!content.length || content.some(row => !['SUBMITTED', 'PUBLISHED'].includes(row.status)))) throw new ConflictException('Акт доступен после выполнения всех пунктов календаря за выбранный месяц');
    return this.prisma.$transaction(async tx => {
      const users = await tx.user.findMany({ where: staffWhere, select: staffSelect });
      const accountant = chooseAccountant(users, process.env.PARTNER_ACCOUNTING_USER_ID || '');
      if (!accountant) throw new ServiceUnavailableException('Не удалось однозначно определить бухгалтера. Укажите PARTNER_ACCOUNTING_USER_ID в настройках сервера.');
      const id = randomUUID();
      const title = dto.documentType === 'SERVICE_ACT' ? `Акт оказанных услуг · ${dto.month}` : `Счёт на оплату · ${dto.month}`;
      const list = content.map(row => `<li>${esc(row.dueDate.toLocaleDateString('ru-RU'))} — ${esc(row.title)} (${row.status === 'PUBLISHED' ? 'опубликовано' : 'материал прислан'})</li>`).join('') || '<li>Состав работ уточняется по согласованному заданию.</li>';
      const html = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>${esc(title)}</title><style>body{font:12pt "Times New Roman",serif;margin:22mm;line-height:1.5}.draft{border:2px solid #b3261e;color:#b3261e;padding:10px;font:bold 10pt Arial}</style></head><body><p class="draft">ПРОЕКТ ДЛЯ ПРАВОВОЙ ПРОВЕРКИ</p><h1>${esc(title)}</h1><p>Заказчик: ${esc(entity.legalName)}, ИНН ${esc(entity.inn)}.<br>Исполнитель: ${esc(profile.fullName)}, ИНН ${esc(profile.inn)}.</p><p>Участник: ${esc(participant.displayName)}. Период: ${esc(dto.month)}.</p><ul>${list}</ul>${dto.documentType === 'INVOICE' ? `<p><b>Сумма к оплате: ${money(dto.amount)}</b></p>` : ''}<p>Документ сформирован по данным CRM. Перед подписанием необходима проверка реквизитов, суммы и фактически оказанных услуг.</p></body></html>`;
      const document = await tx.partnerGeneratedDocument.create({ data: { id, participantId, entityId: entity.id, documentType: dto.documentType, title, fileName: `${dto.documentType === 'INVOICE' ? 'invoice' : 'service-act'}-${participant.code}-${dto.month}.doc`, status: 'DRAFT_LEGAL_REVIEW', templateVersion: 'partner-closing-2026-12-v1-draft', contentHtml: html } });
      if (accountant) {
        const isInvoice = dto.documentType === 'INVOICE';
        const task = await tx.task.create({ data: { title: `${isInvoice ? 'Проверить счёт' : 'Проверить акт'}: ${participant.displayName} · ${dto.month}`.slice(0, 200), description: `${title}\n${isInvoice ? `Сумма: ${money(dto.amount)}\n` : ''}Документ ${id} доступен в карточке участника. После проверки менеджер примет или отклонит документ.`, priority: 'HIGH', assignedToId: accountant.id, createdById: actorId, labels: [participantLabel(participantId), `${isInvoice ? 'PARTNER_INVOICE' : 'PARTNER_ACT'}:${id}`] } });
        await tx.crmNotificationEvent.create({ data: { sourceKey: `${isInvoice ? 'PARTNER_INVOICE' : 'PARTNER_ACT'}:${id}`, kind: 'TASK_ASSIGNED', category: 'TASK', actorId, recipientId: accountant.id, taskId: task.id } });
      }
      await tx.partnerEvent.create({ data: { participantId, actorId, type: 'CLOSING_DOCUMENT_CREATED', payload: { documentId: id, documentType: dto.documentType, month: dto.month, amount: dto.amount || null, accountant: accountant ? staffName(accountant) : null } } });
      return document;
    });
  }

  private avatarDirectory() { return resolve(process.cwd(), this.config.get<string>('AVATAR_STORAGE_PATH', 'uploads/avatars')); }

  private avatarUrl(userId: string, key: string) { return `/api/v1/auth/avatar/${userId}?v=${encodeURIComponent(key)}`; }

  private async removeAvatarFile(key: string) {
    if (key !== key.split(/[\\/]/).pop()) return;
    try { await unlink(resolve(this.avatarDirectory(), key)); } catch { /* already removed */ }
  }

  private imageExtension(buffer: Buffer, mime: string) {
    if (mime === 'image/png' && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'png';
    if (mime === 'image/jpeg' && buffer[0] === 0xff && buffer[1] === 0xd8) return 'jpg';
    if (mime === 'image/webp' && buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP') return 'webp';
    return null;
  }

  private attachmentRoot() { return resolve(this.config.get<string>('CRM_DRIVE_STORAGE_DIR') || 'private-crm-files', 'partner-attachments'); }

  async uploadAttachment(actorId: string, participantId: string, category: string, requestId: string | undefined, file: any) {
    if (!['SIGNED_CONTRACT', 'SIGNED_MEMO', 'CDEK_RECEIPT', 'OTHER'].includes(category)) throw new BadRequestException('Неизвестный тип вложения');
    if (!Buffer.isBuffer(file?.buffer) || !file.buffer.length) throw new BadRequestException('Выберите непустой файл');
    if (file.buffer.length > 10 * 1024 * 1024) throw new BadRequestException('Размер файла не должен превышать 10 МБ');
    await this.participant(participantId);
    if (['SIGNED_MEMO', 'CDEK_RECEIPT'].includes(category)) {
      if (!requestId) throw new BadRequestException('Не указана отправка');
      const request = await this.prisma.partnerShipmentRequest.findFirst({ where: { id: requestId, participantId }, select: { id: true } });
      if (!request) throw new NotFoundException('Отправка не найдена');
    }
    const raw = String(file.originalname || 'Документ');
    const decoded = Buffer.from(raw, 'latin1').toString('utf8');
    const fileName = driveName(decoded.includes('\ufffd') || /[^\x00-ÿ]/.test(raw) ? raw : decoded);
    if (!/\.(pdf|png|jpe?g|webp|docx?)$/i.test(fileName)) throw new BadRequestException('Поддерживаются PDF, DOC, DOCX, JPG, PNG и WEBP');
    const mime = driveMime(fileName, file.buffer.subarray(0, 12));
    const actor = await this.prisma.user.findUnique({ where: { id: actorId }, select: staffSelect });
    if (!actor) throw new NotFoundException('Сотрудник не найден');
    const storageKey = randomUUID(), path = resolve(this.attachmentRoot(), storageKey);
    await mkdir(this.attachmentRoot(), { recursive: true, mode: 0o700 });
    await writeFile(path, file.buffer, { flag: 'wx', mode: 0o600 });
    try {
      return await this.prisma.$transaction(async tx => {
        const attachment = await tx.partnerAttachment.create({ data: { participantId, requestId: requestId || null, category, fileName, storageKey, mime, size: file.buffer.length, createdById: actorId, createdByName: staffName(actor) } });
        await tx.partnerEvent.create({ data: { participantId, actorId, type: 'ATTACHMENT_ADDED', payload: { attachmentId: attachment.id, category, requestId: requestId || null, fileName } } });
        return attachment;
      });
    } catch (error) {
      await unlink(path).catch(() => undefined);
      throw error;
    }
  }

  async uploadOwnVideo(userId: string, contentId: string, file: any) {
    const content = await this.prisma.partnerContentItem.findFirst({ where: { id: contentId, participant: { userId, status: 'ACTIVE' } }, include: { participant: { select: { displayName: true } } } });
    const cleanup = () => file?.path ? unlink(file.path).catch(() => undefined) : undefined;
    if (!content) { await cleanup(); throw new NotFoundException('Материал не найден'); }
    if (!file || !file.size || !file.filename) { await cleanup(); throw new BadRequestException('Выберите видеофайл'); }
    if (!['video/mp4', 'video/quicktime', 'video/webm'].includes(file.mimetype)) { await cleanup(); throw new BadRequestException('Поддерживаются MP4, MOV и WebM'); }
    let header: Buffer;
    try {
      const handle = await open(file.path, 'r');
      header = Buffer.alloc(12);
      try { await handle.read(header, 0, 12, 0); } finally { await handle.close(); }
    } catch { await cleanup(); throw new BadRequestException('Не удалось прочитать видеофайл'); }
    const valid = file.mimetype === 'video/webm' ? header.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])) : header.subarray(4, 8).toString() === 'ftyp';
    const fileName = driveName(file.originalname || 'video');
    if (!valid || !/\.(mp4|mov|webm)$/i.test(fileName)) { await cleanup(); throw new BadRequestException('Содержимое файла не соответствует MP4, MOV или WebM'); }
    try {
      return await this.prisma.$transaction(async tx => {
        const attachment = await tx.partnerAttachment.create({ data: { participantId: content.participantId, requestId: contentId, category: 'UGC_VIDEO', fileName, storageKey: file.filename, mime: file.mimetype, size: file.size, createdById: userId, createdByName: content.participant.displayName } });
        await tx.partnerEvent.create({ data: { participantId: content.participantId, actorId: userId, type: 'VIDEO_ATTACHED', payload: { contentId, attachmentId: attachment.id, fileName } } });
        return attachment;
      });
    } catch (error) { await cleanup(); throw error; }
  }

  async ownAttachmentContent(userId: string, id: string) {
    const owned = await this.prisma.partnerAttachment.findFirst({ where: { id, participant: { userId } }, select: { id: true } });
    if (!owned) throw new NotFoundException('Вложение не найдено');
    return this.attachmentContent(id);
  }

  async attachmentContent(id: string) {
    const attachment = await this.prisma.partnerAttachment.findUnique({ where: { id } });
    if (!attachment || !/^[a-f0-9-]{36}$/.test(attachment.storageKey)) throw new NotFoundException('Вложение не найдено');
    try { return { ...attachment, buffer: await readFile(resolve(this.attachmentRoot(), attachment.storageKey)) }; }
    catch { throw new NotFoundException('Содержимое файла недоступно'); }
  }

  async reviewDocument(actorId: string, id: string, dto: PartnerDocumentReviewDto) {
    if (dto.decision === 'REJECTED' && !dto.note?.trim()) throw new BadRequestException('Укажите причину отклонения');
    const document = await this.prisma.partnerGeneratedDocument.findUnique({ where: { id } });
    if (!document || document.documentType !== 'SERVICE_ACT') throw new NotFoundException('Акт не найден');
    if (document.status !== 'DRAFT_LEGAL_REVIEW') throw new ConflictException('По этому акту уже принято решение');
    const status = dto.decision === 'APPROVED' ? 'APPROVED' : 'REJECTED';
    return this.prisma.$transaction(async tx => {
      const result = await tx.partnerGeneratedDocument.update({ where: { id }, data: { status } });
      await tx.partnerEvent.create({ data: { participantId: document.participantId, actorId, type: 'ACT_REVIEWED', payload: { documentId: id, status, note: dto.note?.trim() || '' } } });
      return result;
    });
  }
}
