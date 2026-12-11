import { normalizeTaskPipeline, taskColumnLabels, CrmTaskPipelinesService } from './task-pipelines.service';

describe('Task pipeline settings', () => {
 it('rejects missing, blank, oversized and duplicate column labels', () => {
  for (const labels of [{}, { ...taskColumnLabels, TODO: ' ' }, { ...taskColumnLabels, TODO: 'x'.repeat(61) }, { ...taskColumnLabels, TODO: ' готово ' }]) {
   expect(() => normalizeTaskPipeline({ name: 'Отдел', labels })).toThrow();
  }
 });
 it('accepts a partial ordered set of stages', () => {
  expect(normalizeTaskPipeline({ name: 'Короткая воронка', labels: { BACKLOG: 'Идеи', DONE: 'Завершено' } })).toEqual({ name: 'Короткая воронка', labels: { BACKLOG: 'Идеи', DONE: 'Завершено' }, stageOrder: ['BACKLOG', 'DONE'], departmentId: null });
  expect(() => normalizeTaskPipeline({ name: 'Ошибка', labels: { UNKNOWN: 'Неизвестно' } })).toThrow('неизвестный тип');
 });
 it('rejects stale settings without overwriting another editor', async () => {
  const db: any = { $executeRaw: jest.fn(), crmTaskPipeline: { findUnique: jest.fn().mockResolvedValue({ version: 2 }), update: jest.fn() } };
  db.$transaction = (fn: any) => fn(db);
  const access: any = { resolve: jest.fn().mockResolvedValue({ company: () => true }) };
  await expect(new CrmTaskPipelinesService(db, access).save('actor', { name: 'Отдел', labels: taskColumnLabels, expectedVersion: 1 }, 'pipeline')).rejects.toThrow('уже изменены');
  expect(db.crmTaskPipeline.update).not.toHaveBeenCalled();
 });
 it('does not remove a stage while tasks still occupy it', async () => {
  const db: any = { $executeRaw: jest.fn(), crmTaskPipeline: { findUnique: jest.fn().mockResolvedValue({ version: 3 }), update: jest.fn() }, task: { findFirst: jest.fn().mockResolvedValue({ id: 'occupied' }) } };
  db.$transaction = (fn: any) => fn(db);
  const access: any = { resolve: jest.fn().mockResolvedValue({ company: () => true }) };
  await expect(new CrmTaskPipelinesService(db, access).save('actor', { name: 'Отдел', labels: { TODO: 'К выполнению' }, expectedVersion: 3 }, 'pipeline')).rejects.toThrow('в нём есть задачи');
  expect(db.crmTaskPipeline.update).not.toHaveBeenCalled();
 });
 it('stores a complete authorized pipeline order and audits it', async () => {
  const db: any = { $executeRaw: jest.fn(), crmTaskPipeline: { findMany: jest.fn().mockResolvedValue([{ id: 'a' }, { id: 'b' }]), update: jest.fn() }, crmDepartment: { findMany: jest.fn().mockResolvedValue([]) }, auditLog: { create: jest.fn() } };
  db.$transaction = (fn: any) => fn(db);
  const access: any = { resolve: jest.fn().mockResolvedValue({ company: () => true }) };
  const result = await new CrmTaskPipelinesService(db, access).reorder('actor', { pipelineIds: ['b', 'a'] });
  expect(db.crmTaskPipeline.update.mock.calls.map(call => [call[0].where.id, call[0].data.sortOrder])).toEqual([['b', 0], ['a', 1]]);
  expect(db.auditLog.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ action: 'Изменён порядок воронок задач' }) }));
  expect(result.pipelines).toHaveLength(2);
 });
 it('rejects a stale or incomplete order before updates', async () => {
  const db: any = { $executeRaw: jest.fn(), crmTaskPipeline: { findMany: jest.fn().mockResolvedValue([{ id: 'a' }, { id: 'b' }]), update: jest.fn() } };
  db.$transaction = (fn: any) => fn(db);
  const access: any = { resolve: jest.fn().mockResolvedValue({ company: () => true }) };
  await expect(new CrmTaskPipelinesService(db, access).reorder('actor', { pipelineIds: ['a'] })).rejects.toThrow('изменился');
  expect(db.crmTaskPipeline.update).not.toHaveBeenCalled();
 });
 it('does not broaden write scope because read access is company-wide', async () => {
  const db: any = { $executeRaw: jest.fn(), crmTaskPipeline: { create: jest.fn() } }; db.$transaction = (fn: any) => fn(db);
  const access: any = { resolve: jest.fn().mockResolvedValueOnce({ company: () => true }).mockResolvedValueOnce({ company: () => false }) };
  await expect(new CrmTaskPipelinesService(db, access).save('actor', { name: 'Отдел', labels: taskColumnLabels })).rejects.toThrow('всей компании');
  expect(db.crmTaskPipeline.create).not.toHaveBeenCalled();
 });
});
