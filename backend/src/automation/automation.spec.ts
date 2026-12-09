import { AutomationService } from './automation.service';

describe('CRM automation rules', () => {
  function fixture() {
    const rules = new Map<string, any>(), executions = new Map<string, any>(), tasks: any[] = [], tickets: any[] = [], events: any[] = [], audits: any[] = [];
    const db: any = {
      crmAutomationRule: {
        findMany:jest.fn(async () => [...rules.values()]), findUnique:jest.fn(async ({ where }) => rules.get(where.key) || null),
        upsert:jest.fn(async ({ where, create, update }) => { const row = { ...rules.get(where.key), ...create, ...update }; rules.set(where.key, row); return row; }),
      },
      crmAutomationExecution: {
        create:jest.fn(async ({ data }) => { if (executions.has(data.key)) throw Object.assign(new Error('duplicate'), { code:'P2002' }); executions.set(data.key, data); return data; }),
        groupBy:jest.fn(async () => [...new Set([...executions.values()].map(row => row.ruleKey))].map(ruleKey => ({ ruleKey, _count:{ _all:[...executions.values()].filter(row => row.ruleKey === ruleKey).length } }))),
      },
      user: { findFirst:jest.fn(async ({ where }) => where.id === 'manager' ? { id:'manager' } : null) },
      task: { create:jest.fn(async ({ data }) => { const row = { id:`task-${tasks.length + 1}` }; tasks.push({ ...row, ...data }); return row; }) },
      helpdeskTicket: { create:jest.fn(async ({ data }) => { const row = { id:`ticket-${tickets.length + 1}`, number:data.number }; tickets.push({ ...row, ...data }); return row; }) },
      crmNotificationEvent: { create:jest.fn(async ({ data }) => { events.push(data); return data; }) },
      auditLog: { create:jest.fn(async ({ data }) => { audits.push(data); return data; }) },
    };
    const prisma: any = { ...db, $transaction:jest.fn(async callback => callback(db)) };
    return { service:new AutomationService(prisma), rules, executions, tasks, tickets, events, audits, db };
  }
  it('lists disabled rules and audits every explicit toggle', async () => {
    const f = fixture();
    expect((await f.service.list()).every(rule => !rule.isEnabled)).toBe(true);
    await f.service.setEnabled('CUSTOMER_WELCOME_TASK', true, 'admin');
    expect(f.rules.get('CUSTOMER_WELCOME_TASK')).toMatchObject({ isEnabled:true, updatedById:'admin' });
    expect(f.audits[0]).toMatchObject({ action:'AUTOMATION_ENABLED', resourceId:'CUSTOMER_WELCOME_TASK' });
    await expect(f.service.setEnabled('UNKNOWN', true, 'admin')).rejects.toThrow('не найдено');
  });
  it('creates one assigned customer task and notification only when enabled', async () => {
    const f = fixture();
    const customer = { id:'customer-1', firstName:'Анна', lastName:'Соколова', accountManagerId:'manager' };
    expect(await f.service.customerCreated(f.db, 'creator', customer)).toBeNull();
    f.rules.set('CUSTOMER_WELCOME_TASK', { isEnabled:true });
    expect(await f.service.customerCreated(f.db, 'creator', customer)).toMatchObject({ taskId:'task-1' });
    expect(f.tasks).toHaveLength(1); expect(f.tasks[0]).toMatchObject({ assignedToId:'manager', createdById:'creator', customerId:'customer-1' });
    expect(f.events[0]).toMatchObject({ kind:'TASK_ASSIGNED', category:'TASK', recipientId:'manager', taskId:'task-1' });
    await expect(f.service.customerCreated(f.db, 'creator', customer)).rejects.toMatchObject({ code:'P2002' });
    expect(f.tasks).toHaveLength(1);
  });
  it('creates one safe support ticket per failed integration JobRun and never for unrelated jobs', async () => {
    const f = fixture();
    expect(await f.service.integrationFailed('run-1', '1C_FULL_EXCHANGE')).toBeNull();
    f.rules.set('INTEGRATION_FAILURE_TICKET', { isEnabled:true });
    expect(await f.service.integrationFailed('run-1', '1C_FULL_EXCHANGE')).toMatchObject({ id:'ticket-1' });
    expect(await f.service.integrationFailed('run-1', '1C_FULL_EXCHANGE')).toBeNull();
    expect(f.tickets).toHaveLength(1); expect(f.events).toHaveLength(1);
    expect(f.tickets[0].description).toContain('run-1');
    expect(f.tickets[0].description).not.toContain('secret');
    expect(f.events[0]).toMatchObject({ kind:'TICKET_CREATED', category:'SUPPORT', ticketId:'ticket-1' });
    expect(await f.service.integrationFailed('run-2', 'UNRELATED_JOB')).toBeNull();
    expect(f.tickets).toHaveLength(1);
  });
});
