import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { SystemSettingsController } from './system-settings.controller';
import { SystemSettingsService } from './system-settings.service';
import { DepartmentsService } from './departments.service';
import { SmtpMailService } from '../notifications/smtp-mail.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CompanyScopeGuard } from '../common/guards/company-scope.guard';
import { IntegrationOperationsService } from './integration-operations.service';

describe('SMTP acceptance: loopback HTTP contract', () => {
  let app: INestApplication, base: string;
  const smtp = { send: jest.fn().mockResolvedValue(undefined) };
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [SystemSettingsController],
      providers: [{ provide: SystemSettingsService, useValue: {} }, { provide: DepartmentsService, useValue: {} }, { provide: SmtpMailService, useValue: smtp }, { provide: IntegrationOperationsService, useValue: {} }],
    }).overrideGuard(JwtAuthGuard).useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard).useValue({ canActivate: () => true })
      .overrideGuard(CompanyScopeGuard).useValue({ canActivate: () => true }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.listen(0, '127.0.0.1');
    const address = app.getHttpServer().address(); base = `http://127.0.0.1:${address.port}`;
  });
  afterAll(async () => { await app?.close(); });
  beforeEach(() => smtp.send.mockClear());

  it('accepts a valid recipient and invokes the SMTP service', async () => {
    const response = await fetch(`${base}/system-settings/integrations/smtp/test`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ recipient: 'admin@example.test' }) });
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ success: true, message: 'Тестовое письмо принято SMTP-сервером' });
    expect(smtp.send).toHaveBeenCalledTimes(1);
  });

  it('rejects invalid input without calling SMTP', async () => {
    const response = await fetch(`${base}/system-settings/integrations/smtp/test`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ recipient: 'not-an-email', unexpected: true }) });
    expect(response.status).toBe(400);
    expect(smtp.send).not.toHaveBeenCalled();
  });
});
