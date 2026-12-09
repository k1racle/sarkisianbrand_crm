import { SystemSettingsService } from './system-settings.service';

describe('CRM setup readiness', () => {
  it('builds actionable checks from actual account, integration, queue, NAS and 2FA state', async () => {
    const prisma: any = {
      user:{ count:jest.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(0).mockResolvedValueOnce(1) },
      crmDepartment:{ count:jest.fn().mockResolvedValue(0) },
      ecosystemIntegration:{ count:jest.fn().mockResolvedValueOnce(0).mockResolvedValueOnce(1), findUnique:jest.fn().mockResolvedValue({ isEnabled:true, status:'ERROR' }) },
      crmAutomationRule:{ count:jest.fn().mockResolvedValue(2) },
    };
    const jobs: any = { health:jest.fn().mockResolvedValue({ connected:false, workerEnabled:false }) };
    const service = new SystemSettingsService(prisma, jobs, {} as any, {} as any);
    jest.spyOn(service as any, 'ensureIntegrationCatalog').mockResolvedValue(undefined);
    const result = await service.readiness();
    expect(result.canStart).toBe(true);
    expect(result.items.map(item => [item.id, item.status])).toEqual([
      ['admin','READY'], ['team','ATTENTION'], ['integrations','ATTENTION'], ['automation','ATTENTION'], ['storage','ATTENTION'], ['security','ATTENTION'],
    ]);
    expect(result.attention).toBe(5);
    expect(result.items.every(item => typeof item.description === 'string' && item.to.startsWith('/crm/'))).toBe(true);
    expect(jobs.health).toHaveBeenCalled();
  });
});
