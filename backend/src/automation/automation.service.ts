import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { internalWorkspaceRoles } from '../auth/workspace-role-catalog';

export const automationCatalog = [
  { key:'CUSTOMER_WELCOME_TASK', name:'Новый клиент → задача ответственному', description:'После создания клиента назначает менеджеру задачу проверить контакт и следующий шаг в течение 24 часов.' },
  { key:'INTEGRATION_FAILURE_TICKET', name:'Сбой интеграции → заявка поддержке', description:'После ошибки фоновой операции 1С, маркетплейса или бота создаёт одну заявку с JobRun ID, без payload и секретов.' },
] as const;
type RuleKey = typeof automationCatalog[number]['key'];

@Injectable()
export class AutomationService {
  private readonly logger = new Logger(AutomationService.name);
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const [rows, executions] = await Promise.all([
      this.prisma.crmAutomationRule.findMany(),
      this.prisma.crmAutomationExecution.groupBy({ by:['ruleKey'], _count:{ _all:true } }),
    ]);
    const enabled = new Map(rows.map(row => [row.key, row]));
    const counts = new Map(executions.map(row => [row.ruleKey, row._count._all]));
    return automationCatalog.map(rule => ({ ...rule, isEnabled:enabled.get(rule.key)?.isEnabled === true, updatedAt:enabled.get(rule.key)?.updatedAt || null, executions:counts.get(rule.key) || 0 }));
  }
  async setEnabled(key: string, isEnabled: boolean, actorId: string) {
    if (!automationCatalog.some(rule => rule.key === key)) throw new NotFoundException('Правило автоматизации не найдено');
    return this.prisma.$transaction(async db => {
      const rule = await db.crmAutomationRule.upsert({ where:{ key }, create:{ key, isEnabled, updatedById:actorId }, update:{ isEnabled, updatedById:actorId } });
      await db.auditLog.create({ data:{ actorId, action:isEnabled ? 'AUTOMATION_ENABLED' : 'AUTOMATION_DISABLED', resource:'crm.automation', resourceId:key } });
      return rule;
    });
  }
  private async enabled(db: Prisma.TransactionClient, key: RuleKey) {
    return (await db.crmAutomationRule.findUnique({ where:{ key }, select:{ isEnabled:true } }))?.isEnabled === true;
  }
  async customerCreated(db: Prisma.TransactionClient, actorId: string, customer: { id:string; firstName?:string | null; lastName?:string | null; email?:string | null; accountManagerId?:string | null }) {
    if (!await this.enabled(db, 'CUSTOMER_WELCOME_TASK')) return null;
    const name = [customer.firstName, customer.lastName].filter(Boolean).join(' ') || customer.email || 'Без имени';
    const assignee = customer.accountManagerId || actorId;
    const validAssignee = await db.user.findFirst({ where:{ id:assignee, isActive:true, role:{ in:internalWorkspaceRoles } }, select:{ id:true } });
    const assignedToId = validAssignee?.id || actorId;
    const sourceId = customer.id;
    const execution = await db.crmAutomationExecution.create({ data:{ key:`CUSTOMER_WELCOME_TASK:${sourceId}`, ruleKey:'CUSTOMER_WELCOME_TASK', sourceId } });
    const task = await db.task.create({ data:{
      title:`Проверить нового клиента: ${name}`.slice(0, 200), description:'Проверьте контактные данные, ответственного и договоритесь о следующем контакте.',
      assignedToId, createdById:actorId, customerId:customer.id, dueDate:new Date(Date.now() + 86400000), labels:['Новый клиент'],
    }, select:{ id:true } });
    await db.crmNotificationEvent.create({ data:{ sourceKey:`CUSTOMER_WELCOME_TASK:${task.id}`, kind:'TASK_ASSIGNED', category:'TASK', actorId, recipientId:assignedToId, taskId:task.id } });
    return { executionId:execution.key, taskId:task.id };
  }
  async integrationFailed(jobRunId: string, jobName: string) {
    if (!/^(1C_|BOT_|MARKETPLACE_)/.test(jobName)) return null;
    try {
      return await this.prisma.$transaction(async db => {
        if (!await this.enabled(db, 'INTEGRATION_FAILURE_TICKET')) return null;
        await db.crmAutomationExecution.create({ data:{ key:`INTEGRATION_FAILURE_TICKET:${jobRunId}`, ruleKey:'INTEGRATION_FAILURE_TICKET', sourceId:jobRunId } });
        const ticket = await db.helpdeskTicket.create({ data:{
          number:`HD-${new Date().getFullYear()}-${randomUUID().replace(/-/g, '').slice(0, 16).toUpperCase()}`,
          subject:`Сбой фоновой интеграции: ${jobName}`, description:`Операция ${jobName} не выполнена. JobRun ID: ${jobRunId}. Проверьте центр интеграций и технический журнал. Повторяйте только после сверки результата.`,
          source:'EMPLOYEE', priority:'HIGH', queue:'Интеграции', affectedService:jobName,
          firstResponseDueAt:new Date(Date.now() + 7200000), resolutionDueAt:new Date(Date.now() + 28800000),
        }, select:{ id:true, number:true } });
        await db.crmNotificationEvent.create({ data:{ sourceKey:`INTEGRATION_FAILURE_TICKET:${jobRunId}`, kind:'TICKET_CREATED', category:'SUPPORT', ticketId:ticket.id } });
        return ticket;
      });
    } catch (error) {
      this.logger.warn(`Не удалось создать заявку об ошибке интеграции ${jobRunId}: ${error instanceof Error ? error.message : String(error)}`);
      return null;
    }
  }
}
