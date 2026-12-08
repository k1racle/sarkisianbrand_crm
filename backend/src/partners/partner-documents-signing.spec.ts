import { ConfigService } from '@nestjs/config';
import { PartnerDocumentsService } from './partner-documents.service';

describe('Partner SMS document signing', () => {
  function fixture() {
    const document: any = { id: 'document-1', documentType: 'SERVICE_AGREEMENT', status: 'DRAFT_LEGAL_REVIEW', participantId: 'participant-1', participant: { userId: 'user-1', user: { phone: '+79990000000' } } };
    const latest: any = null;
    const state: any = { document, latest, sentCode: '' };
    const db: any = {
      partnerGeneratedDocument: { findFirst: jest.fn(async () => document), update: jest.fn(async ({ data }: any) => { Object.assign(document, data); return document; }) },
      partnerDocumentSettings: { findUnique: jest.fn(async () => ({ pepEnabled: true, eligibleDocumentTypes: ['SERVICE_AGREEMENT'], resendCooldownSeconds: 60, maxAttempts: 5, codeTtlSeconds: 300 })) },
      ecosystemIntegration: { findUnique: jest.fn(async () => ({ isEnabled: true, configuredSecretKeys: ['apiKey'], config: { email: 'sender@example.test', signature: 'SARKISIAN' } })) },
      partnerDocumentSigning: {
        findFirst: jest.fn(async () => state.latest),
        create: jest.fn(async ({ data }: any) => { state.latest = { id: 'signing-1', attempts: 0, ...data, status: 'PENDING', lastSentAt: new Date() }; return state.latest; }),
        update: jest.fn(async ({ data }: any) => { Object.assign(state.latest, data); return state.latest; }),
      },
      auditLog: { create: jest.fn() },
      $transaction: jest.fn(async (fn: any) => fn(db)),
      $queryRaw: jest.fn(),
    };
    const sms: any = { send: jest.fn(async (_phone, text) => { state.sentCode = text.match(/(\d{6})/)?.[1] || ''; }) };
    const service = new PartnerDocumentsService(db, new ConfigService({ INTEGRATION_ENCRYPTION_KEY: 'signing-secret' }), sms);
    return { db, service, state, document };
  }

  it('sends a one-time code and signs only after valid verification', async () => {
    const f = fixture();
    await expect(f.service.requestSigning('user-1', 'document-1', '11111111-1111-4111-8111-111111111111')).resolves.toMatchObject({ status: 'SENT', repeated: false });
    expect(f.state.sentCode).toMatch(/^\d{6}$/);
    expect(f.db.sms?.send).toBeUndefined();
    await expect(f.service.verifySigning('user-1', 'document-1', f.state.sentCode)).resolves.toMatchObject({ status: 'SIGNED', repeated: false });
    expect(f.state.latest.status).toBe('VERIFIED');
    expect(f.db.partnerGeneratedDocument.update).toHaveBeenCalledWith({ where: { id: 'document-1' }, data: { status: 'SIGNED' } });
    expect(f.db.auditLog.create).toHaveBeenCalledWith({ data: expect.objectContaining({ action: 'SMS_SIGNING_VERIFIED' }) });
    await expect(f.service.requestSigning('user-1', 'document-1', '11111111-1111-4111-8111-111111111111')).resolves.toMatchObject({ status: 'SIGNED', repeated: true });
  });

  it('does not sign with a wrong code and counts attempts', async () => {
    const f = fixture();
    await f.service.requestSigning('user-1', 'document-1', '11111111-1111-4111-8111-111111111111');
    f.state.latest.status = 'SENT';
    await expect(f.service.verifySigning('user-1', 'document-1', '000000')).rejects.toMatchObject({ status: 400 });
    expect(f.state.latest.attempts).toBe(1);
    expect(f.document.status).not.toBe('SIGNED');
  });

  it('rejects resend during cooldown and never exposes the code in the response', async () => {
    const f = fixture();
    const result = await f.service.requestSigning('user-1', 'document-1', '11111111-1111-4111-8111-111111111111');
    expect(JSON.stringify(result)).not.toContain(f.state.sentCode);
    f.state.latest.status = 'SENT';
    await expect(f.service.requestSigning('user-1', 'document-1', '22222222-2222-4222-8222-222222222222')).rejects.toMatchObject({ status: 409 });
  });
});
