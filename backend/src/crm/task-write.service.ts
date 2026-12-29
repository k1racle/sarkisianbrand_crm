import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, TaskStatus } from '@prisma/client';
import { createHash } from 'crypto';
import { CreateChecklistItemDto, CreateTaskMemoDto, RespondTaskMemoDto, UpdateChecklistItemDto } from './dto/task-workflows.dto';
import { PrismaService } from '../prisma/prisma.service';
import { CrmReadAccess, CrmReadPolicy } from './read-access';
import { CrmReadService } from './crm-read.service';
import { customerVisibility } from '../customer360/customer-access';
import { CrmService } from './crm.service';
import { CreateTaskCommentDto, CreateTaskDto, CreateTaskFromTemplateDto, UpdateTaskDto } from './dto/crm.dto';
import { DEFAULT_TASK_PIPELINE, taskPipelineScope } from './task-pipelines.service';
import { addTaskParticipants, taskParticipants, taskPeople, taskPerson, taskPersonName } from './task-collaboration';
import { recordCrmChange } from './history';
import { memoArchiveError, memoMutationError } from '../partners/partner-workspace.rules';

type Context = { db: Prisma.TransactionClient; read: CrmReadPolicy; write: CrmReadPolicy; core: CrmService; reader: CrmReadService };

/** HTTP task mutation boundary. Authorization, effects, reminders, audit and response share one transaction.
 * Never call the legacy core directly from a task endpoint. */
@Injectable()
export class CrmTaskWriteService {
  constructor(private readonly prisma: PrismaService, private readonly access: CrmReadAccess) {}
  private async run<T>(actorId: string, operation: (ctx: Context) => Promise<T>, permission = 'crm.write') {
    try {
      return await this.prisma.$transaction(async db => {
        // Same ordering for every task mutation and department editor. No multi-connection nested transactions.
        await db.$executeRaw`SELECT pg_advisory_xact_lock(73422112)`;
        await db.$executeRaw`SELECT pg_advisory_xact_lock(73422110)`;
        const read = await this.access.resolve(db, actorId, permission === 'content_plan.write' ? 'content_plan.read' : 'crm.read');
        const write = await this.access.resolve(db, actorId, permission);
        const bound = new Proxy(db, { get(target, key) {
          if (key === '$transaction') return (action: any) => typeof action === 'function' ? action(db) : Promise.all(action);
          const value = Reflect.get(target, key); return typeof value === 'function' ? value.bind(target) : value;
        } }) as unknown as PrismaService;
        return operation({ db, read, write, core: new CrmService(bound), reader: new CrmReadService(bound, this.access) });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 20000 });
    } catch (error) {
      if ((error as any)?.code === 'P2034') throw new ConflictException('Данные изменились во время сохранения. Обновите карточку и повторите действие.');
      throw error;
    }
  }
  private scope(ctx: Context): Prisma.TaskWhereInput { return { AND: [ctx.read.tasks(), ctx.write.tasks()] }; }
  private async task(ctx: Context, id: string) {
    const row = await ctx.db.task.findFirst({ where: { AND: [{ id }, this.scope(ctx)] } });
    if (!row) throw new NotFoundException('Задача не найдена или недоступна для изменения');
    return row;
  }
  private async assignee(ctx: Context, id: string) {
    if (!await ctx.db.user.findFirst({ where: { AND: [{ id }, ctx.write.assignees()] }, select: { id: true } })) throw new ForbiddenException('Нельзя назначить задачу этому сотруднику в вашей области доступа');
  }
  private async children(ctx: Context, id: string) {
    if (ctx.read.company(ctx.read.permission) && ctx.write.company(ctx.write.permission)) return;
    if (await ctx.db.task.count({ where: { parentId: id, status: { not: 'CANCELLED' }, NOT: this.scope(ctx) } })) throw new ForbiddenException('Изменение затрагивает подзадачи вне вашей области доступа');
  }
  private async parents(ctx: Context, parentId?: string | null) {
    const visited = new Set<string>(); let id = parentId;
    while (id) {
      if (visited.has(id) || visited.size >= 30) throw new BadRequestException('Циклическая или слишком глубокая вложенность подзадач');
      visited.add(id); const parent = await this.task(ctx, id); await this.children(ctx, id); id = parent.parentId;
    }
  }
  private async references(ctx: Context, dto: CreateTaskDto | UpdateTaskDto) {
    if (dto.leadId && !await ctx.db.lead.findFirst({ where: { AND: [{ id: dto.leadId }, ctx.read.leads(), ctx.write.leads('crm.write')] }, select: { id: true } })) throw new ForbiddenException('Связанная сделка недоступна для изменения');
    if (dto.customerId !== undefined || dto.organizationId !== undefined) {
      if (!ctx.read.allowed('customers.read')) throw new ForbiddenException('Связанная запись недоступна');
      const visible = await customerVisibility(ctx.db, ctx.read);
      for (const [field, model, where] of [['customerId', 'customer', visible.customers], ['organizationId', 'organization', visible.organizations]] as const) {
        const id = dto[field];
        if (id && !await (ctx.db[model] as any).findFirst({ where: { AND: [{ id }, where] }, select: { id: true } })) throw new ForbiddenException('Связанная запись недоступна');
      }
    }
    for (const [field, model, permission] of [['orderId', 'order', 'oms.read']] as const) {
      const id = dto[field];
      if (id && (!ctx.read.company(permission) || !await (ctx.db[model] as any).findUnique({ where: { id }, select: { id: true } }))) throw new ForbiddenException('Связанная запись недоступна');
    }
    if ('templateId' in dto && dto.templateId) {
      if (!ctx.read.company('crm.read') || !await ctx.db.crmTaskTemplate.findFirst({ where: { id: dto.templateId, isActive: true }, select: { id: true } })) throw new ForbiddenException('Шаблон недоступен');
    }
  }
  private async createIn(ctx: Context, dto: CreateTaskDto, actorId: string) {
    if (dto.parentId) throw new BadRequestException('Подзадачи создаются как пункты чек-листа внутри основной задачи');
    await this.assignee(ctx, dto.assignedToId || actorId); await this.references(ctx, dto); await this.parents(ctx, dto.parentId);
    const pipelineId = dto.pipelineId;
    await this.pipeline(ctx, pipelineId || DEFAULT_TASK_PIPELINE, dto.status);
    const task = await ctx.core.createTask(dto, actorId, true);
    if (dto.participantIds?.length) await addTaskParticipants(ctx.db, this.access, task.id, actorId, dto.participantIds);
    await this.task(ctx, task.id); // Verify effective ownership after defaults, not a client-provided owner.
    return ctx.reader.task(actorId, task.id);
  }
  create(actorId: string, dto: CreateTaskDto) { return this.run(actorId, ctx => this.createIn(ctx, dto, actorId)); }
  private async pipeline(ctx: Context, id: string, status?: TaskStatus) {
    const pipeline = await ctx.db.crmTaskPipeline.findFirst({ where: { AND: [{ id }, taskPipelineScope(ctx.read), taskPipelineScope(ctx.write)] }, select: { labels: true } });
    if (!pipeline) throw new NotFoundException('Воронка не найдена или недоступна');
    const labels = pipeline.labels;
    if (status && status !== 'CANCELLED' && labels && typeof labels === 'object' && !Array.isArray(labels) && Object.keys(labels).length && !Object.prototype.hasOwnProperty.call(labels, status)) throw new BadRequestException('Выбранный статус отсутствует в воронке. Добавьте его в настройках или выберите другой.');
  }
  update(actorId: string, id: string, dto: UpdateTaskDto, beforeId?: string | null) {
    return this.run(actorId, async ctx => {
      const current = await this.task(ctx, id);
      const memoError = memoMutationError(current, dto);
      if (memoError) throw new BadRequestException(memoError);
      if (dto.parentId) throw new BadRequestException('Нельзя создать вложенную задачу. Используйте чек-лист основной задачи');
      await this.memoGuard(ctx, current, dto);
      if (dto.status === 'DONE' && await ctx.db.crmTaskChecklistItem.count({ where: { taskId: id, completed: false } })) throw new BadRequestException('Сначала отметьте все пункты чек-листа');
      if (dto.progress !== undefined && await ctx.db.crmTaskChecklistItem.count({ where: { taskId: id } })) throw new BadRequestException('Прогресс меняется чекбоксами в чек-листе');
      const pipelineId = dto.pipelineId || current.pipelineId || DEFAULT_TASK_PIPELINE;
      if (dto.status || dto.pipelineId) await this.pipeline(ctx, pipelineId, dto.status || current.status);
      if (dto.pipelineId && dto.pipelineId !== current.pipelineId) {
        if (await ctx.db.task.count({ where: { parentId: id } })) throw new BadRequestException('Задачу с подзадачами нельзя перенести в другую воронку');
      }
      const parentId = dto.parentId === undefined ? current.parentId : dto.parentId;
      if (parentId) {
        const parent = await this.task(ctx, parentId);
        if ((parent.pipelineId || DEFAULT_TASK_PIPELINE) !== pipelineId) throw new BadRequestException('Подзадача должна находиться в воронке родительской задачи');
      }
      if (dto.assignedToId) await this.assignee(ctx, dto.assignedToId);
      await this.references(ctx, dto); await this.children(ctx, id);
      await this.parents(ctx, current.parentId); if (dto.parentId !== current.parentId) await this.parents(ctx, dto.parentId);
      if (beforeId === id) throw new BadRequestException('Нельзя переместить карточку перед самой собой');
      if (beforeId) await this.task(ctx, beforeId);
      await ctx.core.updateTask(id, dto, beforeId, actorId, { AND: [this.scope(ctx), current.parentId ? { parentId: current.parentId } : { pipelineId }] }, true);
      await this.task(ctx, id); // A mutation cannot transfer a record outside the allowed resulting scope.
      return ctx.reader.task(actorId, id);
    });
  }
  move(actorId: string, id: string, status: TaskStatus, beforeId?: string) {
    if (status === 'CANCELLED') throw new BadRequestException('Для архива используйте действие «Перенести в архив»');
    return this.update(actorId, id, { status }, beforeId || null);
  }
  archive(actorId: string, id: string) {
    return this.run(actorId, async ctx => {
      const task = await this.task(ctx, id);
      const archiveError = memoArchiveError(task.labels, task.status);
      if (archiveError) throw new BadRequestException(archiveError);
      if (await ctx.db.crmTaskMemo.findUnique({ where: { taskId: id, status: 'PENDING_APPROVAL' }, select: { taskId: true } })) throw new BadRequestException('Нельзя архивировать служебную записку во время согласования');
      await this.children(ctx, id); await this.parents(ctx, task.parentId);
      await ctx.core.archiveTask(id, actorId); return ctx.reader.task(actorId, id);
    });
  }
  comment(actorId: string, id: string, dto: CreateTaskCommentDto, permission = 'crm.write') {
    return this.run(actorId, async ctx => {
      await this.task(ctx, id);
      const mentionIds = [...new Set(dto.mentionIds || [])];
      if (mentionIds.length > 20) throw new BadRequestException('Можно упомянуть не более 20 сотрудников');
      const mentions: { id: string; name: string }[] = [];
      if (mentionIds.length) {
        if (permission !== 'crm.write') throw new BadRequestException('Упоминания доступны в карточке задачи');
        for (const userId of mentionIds) {
          const user = await ctx.db.user.findUnique({ where: { id: userId }, select: taskPerson });
          if (!user || !dto.body.includes('@' + taskPersonName(user))) throw new BadRequestException('Выберите сотрудника для упоминания заново');
          mentions.push({ id: userId, name: taskPersonName(user) });
        }
        // Sharing and the comment commit atomically. A mention sends one alert, not an extra invitation.
        await addTaskParticipants(ctx.db, this.access, id, actorId, mentionIds, false);
      }
      const comment = await ctx.core.addTaskComment(id, dto, actorId, mentions);
      return { ...comment, participants: await ctx.db.crmTaskParticipant.findMany({ where: { taskId: id }, ...taskParticipants }) };
    }, permission);
  }
  private async checklistProgress(ctx: Context, taskId: string) {
    const [total, completed] = await Promise.all([
      ctx.db.crmTaskChecklistItem.count({ where: { taskId } }),
      ctx.db.crmTaskChecklistItem.count({ where: { taskId, completed: true } }),
    ]);
    const progress = total ? Math.round(completed * 100 / total) : 0;
    await ctx.db.task.update({ where: { id: taskId }, data: { progress } });
    return progress;
  }
  createChecklistItem(actorId: string, taskId: string, dto: CreateChecklistItemDto) {
    return this.run(actorId, async ctx => {
      await this.task(ctx, taskId);
      const title = dto.title.trim();
      if (!title) throw new BadRequestException('Введите название подзадачи');
      const aggregate = await ctx.db.crmTaskChecklistItem.aggregate({ where: { taskId }, _max: { position: true } });
      const item = await ctx.db.crmTaskChecklistItem.create({ data: { taskId, title, comment: dto.comment?.trim() || '', position: (aggregate._max.position ?? -1) + 1 } });
      await this.checklistProgress(ctx, taskId);
      await recordCrmChange(ctx.db, actorId, 'crm.task', taskId, { checklist: '' }, { checklist: item.title }, ['checklist'], 'Добавлен пункт чек-листа');
      return item;
    });
  }
  updateChecklistItem(actorId: string, taskId: string, itemId: string, dto: UpdateChecklistItemDto) {
    return this.run(actorId, async ctx => {
      await this.task(ctx, taskId);
      const current = await ctx.db.crmTaskChecklistItem.findFirst({ where: { id: itemId, taskId } });
      if (!current) throw new NotFoundException('Пункт чек-листа не найден');
      if (dto.title !== undefined && !dto.title.trim()) throw new BadRequestException('Введите название подзадачи');
      let position: number | undefined;
      if (dto.beforeId !== undefined) {
        if (dto.beforeId === itemId) throw new BadRequestException('Нельзя переместить пункт перед самим собой');
        if (dto.beforeId) {
          const target = await ctx.db.crmTaskChecklistItem.findFirst({ where: { id: dto.beforeId, taskId }, select: { position: true } });
          if (!target) throw new NotFoundException('Позиция чек-листа не найдена');
          position = target.position;
          await ctx.db.crmTaskChecklistItem.updateMany({ where: { taskId, position: { gte: position } }, data: { position: { increment: 1 } } });
        } else {
          const aggregate = await ctx.db.crmTaskChecklistItem.aggregate({ where: { taskId }, _max: { position: true } });
          position = (aggregate._max.position ?? -1) + 1;
        }
      }
      const item = await ctx.db.crmTaskChecklistItem.update({ where: { id: itemId }, data: {
        title: dto.title?.trim(), comment: dto.comment?.trim(), completed: dto.completed,
        completedAt: dto.completed === undefined ? undefined : dto.completed ? new Date() : null,
        ...(position === undefined ? {} : { position }),
      } });
      await this.checklistProgress(ctx, taskId);
      await recordCrmChange(ctx.db, actorId, 'crm.task', taskId, { checklist: current.title, completed: current.completed }, { checklist: item.title, completed: item.completed }, ['checklist', 'completed'], 'Изменён пункт чек-листа');
      return item;
    });
  }
  deleteChecklistItem(actorId: string, taskId: string, itemId: string) {
    return this.run(actorId, async ctx => {
      await this.task(ctx, taskId);
      const current = await ctx.db.crmTaskChecklistItem.findFirst({ where: { id: itemId, taskId } });
      if (!current) throw new NotFoundException('Пункт чек-листа не найден');
      await ctx.db.crmTaskChecklistItem.delete({ where: { id: itemId } });
      await this.checklistProgress(ctx, taskId);
      await recordCrmChange(ctx.db, actorId, 'crm.task', taskId, { checklist: current.title }, { checklist: '' }, ['checklist'], 'Удалён пункт чек-листа');
      return { deleted: true };
    });
  }
  private async memoGuard(ctx: Context, current: any, dto: UpdateTaskDto) {
    const memo = await ctx.db.crmTaskMemo.findUnique({ where: { taskId: current.id }, select: { status: true } });
    if (!memo) return;
    if (dto.assignedToId && dto.assignedToId !== current.assignedToId) throw new BadRequestException('Исполнитель служебной записки фиксируется при создании');
    if (dto.status && dto.status !== current.status && memo.status !== 'APPROVED') throw new BadRequestException('Служебную записку переводит в работу только согласование всех указанных сотрудников');
  }
  private async memoNotify(ctx: Context, taskId: string, kind: string, actorId: string, version: number, recipients: string[]) {
    const ids = [...new Set(recipients)].filter(id => id !== actorId);
    if (ids.length) await ctx.db.crmNotificationEvent.createMany({ data: ids.map(recipientId => ({ sourceKey: `memo:${taskId}:${kind}:${version}:${recipientId}`, category: 'TASK', kind, actorId, recipientId, taskId })), skipDuplicates: true });
  }
  createMemo(actorId: string, dto: CreateTaskMemoDto) {
    return this.run(actorId, async ctx => {
      if (dto.approverIds.includes(actorId) || dto.approverIds.includes(dto.executorId)) throw new BadRequestException('Инициатор и исполнитель не могут согласовать служебную записку сами за себя');
      await this.assignee(ctx, dto.executorId);
      for (const id of dto.approverIds) await this.assignee(ctx, id);
      const requestHash = createHash('sha256').update(JSON.stringify({ title: dto.title.trim(), description: dto.description?.trim() || '', executorId: dto.executorId, approverIds: dto.approverIds, dueDate: dto.dueDate || '', priority: dto.priority || 'MEDIUM' })).digest('hex');
      const existing = await ctx.db.crmTaskMemo.findUnique({ where: { requestKey: dto.requestKey }, include: { task: true } });
      if (existing) {
        if (existing.requestHash !== requestHash || existing.task.createdById !== actorId) throw new ConflictException('Ключ запроса уже использован для другой служебной записки');
        return ctx.reader.task(actorId, existing.taskId);
      }
      const created = await this.createIn(ctx, { title: dto.title.trim(), description: dto.description?.trim() || '', assignedToId: actorId, status: 'REVIEW', priority: dto.priority || 'MEDIUM', dueDate: dto.dueDate, reminderBeforeMinutes: dto.reminderBeforeMinutes ?? 60, labels: ['TASK_MEMO_APPROVAL'] }, actorId);
      await ctx.db.crmTaskMemo.create({ data: { taskId: created.id, executorId: dto.executorId, requestKey: dto.requestKey, requestHash, approvals: { create: dto.approverIds.map(approverId => ({ approverId })) } } });
      await addTaskParticipants(ctx.db, this.access, created.id, actorId, dto.approverIds, false);
      await this.memoNotify(ctx, created.id, 'MEMO_APPROVAL_REQUESTED', actorId, 1, dto.approverIds);
      await recordCrmChange(ctx.db, actorId, 'crm.task', created.id, { memoStatus: '' }, { memoStatus: 'PENDING_APPROVAL', executorId: dto.executorId, approverIds: dto.approverIds }, ['memoStatus', 'executorId', 'approverIds'], 'Создана служебная записка');
      return ctx.reader.task(actorId, created.id);
    });
  }
  respondMemo(actorId: string, taskId: string, dto: RespondTaskMemoDto) {
    return this.run(actorId, async ctx => {
      await this.task(ctx, taskId);
      const memo = await ctx.db.crmTaskMemo.findUnique({ where: { taskId }, include: { task: true, approvals: true } });
      if (!memo) throw new NotFoundException('Служебная записка не найдена');
      if (memo.version !== dto.version) throw new ConflictException('Служебная записка изменилась. Обновите карточку перед ответом.');
      if (memo.status !== 'PENDING_APPROVAL') throw new ConflictException('Согласование уже завершено');
      const current = memo.approvals.find(row => row.approverId === actorId);
      if (!current) throw new ForbiddenException('Вы не указаны согласующим в этой служебной записке');
      const reason = dto.reason?.trim() || '';
      if (dto.decision === 'REJECTED' && !reason) throw new BadRequestException('Укажите причину отклонения');
      if (current.status !== 'PENDING') {
        if (current.status === dto.decision && current.comment === reason) return ctx.reader.task(actorId, taskId);
        throw new ConflictException('Ваш ответ уже сохранён');
      }
      await ctx.db.crmTaskMemoApproval.update({ where: { id: current.id }, data: { status: dto.decision, comment: reason, respondedAt: new Date() } });
      const approved = dto.decision === 'APPROVED' && memo.approvals.every(row => row.id === current.id || row.status === 'APPROVED');
      const rejected = dto.decision === 'REJECTED';
      const status = rejected ? 'REJECTED' : approved ? 'APPROVED' : 'PENDING_APPROVAL';
      const updated = await ctx.db.crmTaskMemo.update({ where: { taskId }, data: { status, rejectionReason: rejected ? reason : '', version: { increment: 1 } } });
      if (approved) await ctx.db.task.update({ where: { id: taskId }, data: { assignedToId: memo.executorId, status: 'TODO' } });
      await recordCrmChange(ctx.db, actorId, 'crm.task', taskId, { memoStatus: memo.status }, { memoStatus: status, comment: reason }, ['memoStatus', 'comment'], dto.decision === 'APPROVED' ? 'Согласование служебной записки' : 'Отклонение служебной записки');
      if (approved) {
        await this.memoNotify(ctx, taskId, 'MEMO_EXECUTION_READY', actorId, updated.version, [memo.executorId]);
        await this.memoNotify(ctx, taskId, 'MEMO_APPROVED', actorId, updated.version, [memo.task.createdById]);
      } else if (rejected) await this.memoNotify(ctx, taskId, 'MEMO_REJECTED', actorId, updated.version, [memo.task.createdById]);
      else await this.memoNotify(ctx, taskId, 'MEMO_APPROVAL_PROGRESS', actorId, updated.version, [memo.task.createdById]);
      return ctx.reader.task(actorId, taskId);
    }, 'crm.read');
  }
  people(actorId: string, query = '', taskId?: string) {
    return this.run(actorId, async ctx => {
      if (taskId) await this.task(ctx, taskId);
      return taskPeople(ctx.db, this.access, query, taskId);
    });
  }
  addParticipant(actorId: string, id: string, userId: string) {
    return this.run(actorId, async ctx => {
      await this.task(ctx, id);
      return addTaskParticipants(ctx.db, this.access, id, actorId, [userId]);
    });
  }
  removeParticipant(actorId: string, id: string, userId: string) {
    return this.run(actorId, async ctx => {
      await this.task(ctx, id);
      const before = await ctx.db.crmTaskParticipant.findMany({ where: { taskId: id }, ...taskParticipants });
      await ctx.db.crmTaskParticipant.deleteMany({ where: { taskId: id, userId } });
      // Do not let this mutation remove the caller's own remaining write scope.
      await this.task(ctx, id);
      const after = before.filter(row => row.userId !== userId);
      await recordCrmChange(ctx.db, actorId, 'crm.task', id, { participants: before.map(row => taskPersonName(row.user)) }, { participants: after.map(row => taskPersonName(row.user)) }, ['participants'], 'Удалён участник');
      return after;
    });
  }
  fromTemplate(actorId: string, id: string, dto: CreateTaskFromTemplateDto) {
    return this.run(actorId, async ctx => {
      // Template ownership is not modelled yet. Do not turn an unknown narrow scope into company access.
      if (!ctx.read.company('crm.read')) throw new ForbiddenException('Шаблон недоступен в этой области доступа');
      const template = await ctx.db.crmTaskTemplate.findFirst({ where: { id, isActive: true } });
      if (!template) throw new NotFoundException('Шаблон задачи не найден');
      return this.createIn(ctx, { ...dto, title: template.title, description: template.description || undefined,
        assignedToId: dto.assignedToId || template.defaultAssigneeId || actorId, priority: template.priority, labels: template.labels,
        estimateMinutes: template.estimateMinutes || undefined, dueDate: template.dueInHours ? new Date(Date.now() + template.dueInHours * 3600000).toISOString() : undefined,
        templateId: id, reminderBeforeMinutes: template.reminderBeforeMin ?? 60,
      }, actorId);
    });
  }
}
