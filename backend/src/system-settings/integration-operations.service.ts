import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BackgroundJobsService } from '../background-jobs/background-jobs.service';
import { jobSummary } from '../background-jobs/job-policy';

type OperationState = {
  lastOperationAt: Date | null;
  lastSuccessAt: Date | null;
  latestStatus: string | null;
  pending: number;
  active: number;
  failed: number;
  message: string | null;
  jobs: Array<ReturnType<typeof jobSummary> & { canRetry: boolean; retryReason: string | null }>;
};

const emptyState = (): OperationState => ({ lastOperationAt: null, lastSuccessAt: null, latestStatus: null, pending: 0, active: 0, failed: 0, message: null, jobs: [] });
const validDate = (value: unknown) => value instanceof Date && Number.isFinite(value.getTime()) ? value : null;
const newest = (left: Date | null, right: unknown) => {
  const date = validDate(right);
  return date && (!left || date > left) ? date : left;
};

export function marketplaceJobKeys(input: any): string[] {
  const values = [input?.channel, ...(Array.isArray(input?.orders) ? input.orders.map((order: any) => order?.source) : [])];
  return [...new Set(values.map(value => value === 'OZON' ? 'OZON_SELLER' : value === 'WILDBERRIES' ? 'WILDBERRIES' : null).filter(Boolean))] as string[];
}

@Injectable()
export class IntegrationOperationsService {
  constructor(private readonly prisma: PrismaService, private readonly jobs: BackgroundJobsService) {}

  async list(actorId: string) {
    const [sync, listedRuns, runSources, cursors, events, queue] = await Promise.all([
      this.prisma.syncLog.findMany({ select: { system: true, action: true, status: true, createdAt: true }, orderBy: { createdAt: 'desc' }, take: 200 }),
      this.jobs.list(actorId) as Promise<any[]>,
      this.prisma.jobRun.findMany({ where: { queueName: 'ecosystem-operations' }, select: { id: true, input: true }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 100 }),
      this.prisma.marketplaceSyncCursor.findMany({ select: { key: true, lastSuccessAt: true, lastError: true, leaseUntil: true, updatedAt: true } }),
      this.prisma.botWebhookEvent.findMany({ select: { id: true, status: true, receivedAt: true, processedAt: true, integration: { select: { key: true } } }, orderBy: { receivedAt: 'desc' }, take: 200 }),
      this.jobs.health(),
    ]);
    const inputs = new Map(runSources.map(run => [run.id, run.input]));
    const runs = listedRuns.map(run => ({ ...run, input: inputs.get(run.id) }));
    const items: Record<string, OperationState> = {};
    const state = (key: string) => items[key] ||= emptyState();
    const record = (key: string, at: unknown, status: string, message: string | null = null, successAt?: unknown) => {
      const current = state(key), date = validDate(at);
      current.lastSuccessAt = newest(current.lastSuccessAt, successAt);
      if (date && (!current.lastOperationAt || date >= current.lastOperationAt)) {
        current.lastOperationAt = date;
        current.latestStatus = status;
        current.message = message;
      }
      if (['WAITING', 'RETRYING', 'RECEIVED', 'QUEUED'].includes(status)) current.pending++;
      if (['ACTIVE', 'PROCESSING'].includes(status)) current.active++;
      if (['FAILED', 'ERROR'].includes(status)) current.failed++;
    };

    for (const row of sync) {
      const key = row.system === '1C_KA' ? 'ONE_C' : row.system === 'OZON' || row.system === 'OZON_SELLER' ? 'OZON_SELLER' : ['WB', 'WILDBERRIES'].includes(row.system) ? 'WILDBERRIES' : null;
      if (!key) continue;
      const failed = ['ERROR', 'FAILED'].includes(row.status), warning = row.status === 'WARNING';
      record(key, row.createdAt, row.status, failed ? 'Последняя операция завершилась с ошибкой' : warning ? 'Результат последней операции требует сверки' : null, row.status === 'SUCCESS' ? row.createdAt : null);
    }
    for (const row of cursors) {
      const key = row.key.startsWith('OZON:') ? 'OZON_SELLER' : row.key.startsWith('WB:') || row.key.startsWith('WILDBERRIES:') ? 'WILDBERRIES' : null;
      if (!key) continue;
      const running = !!row.leaseUntil && row.leaseUntil > new Date();
      record(key, row.updatedAt, running ? 'ACTIVE' : row.lastError ? 'ERROR' : row.lastSuccessAt ? 'SUCCESS' : 'WAITING', row.lastError || null, row.lastSuccessAt);
    }
    const eventIntegrations = new Map(events.map(event => [event.id, event.integration.key]));
    for (const event of events) {
      const message = event.status === 'FAILED' ? 'Последнее событие бота не обработано' : null;
      record(event.integration.key, event.processedAt || event.receivedAt, event.status, message, event.status === 'COMPLETED' ? event.processedAt || event.receivedAt : null);
    }
    for (const run of runs) {
      const keys = run.jobName.startsWith('1C_') ? ['ONE_C']
        : run.jobName === 'MARKETPLACE_ORDERS_IMPORT' ? marketplaceJobKeys(run.input)
          : run.jobName === 'BOT_WEBHOOK_PROCESS' ? [eventIntegrations.get(run.input?.eventId)].filter(Boolean) as string[] : [];
      for (const key of keys) {
        record(key, run.finishedAt || run.startedAt || run.createdAt, run.status, run.status === 'FAILED' ? run.retryReason || 'Операция не выполнена' : null, run.status === 'COMPLETED' ? run.finishedAt : null);
        if (state(key).jobs.length < 5) state(key).jobs.push({ ...jobSummary(run), canRetry: run.canRetry === true, retryReason: run.retryReason || null });
      }
    }
    return { items, queue: { connected: queue.connected, workerEnabled: queue.workerEnabled, counts: queue.counts } };
  }
}
