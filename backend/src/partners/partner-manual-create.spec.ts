import { PartnersService } from './partners.service';

function fixture() {
  const state: any = { user: null, participant: null, events: [] };
  const existingUser = { id: 'existing-user', email: 'existing@example.invalid', phone: '+71111111111', birthDate: new Date('1990-01-01T00:00:00.000Z'), firstName: 'Иван', lastName: 'Иванов', role: 'CUSTOMER_B2C', isActive: true };
  const tx: any = {
    partnerProgramSetting: { findUnique: jest.fn(async () => null) },
    user: {
      findUnique: jest.fn(async () => null),
      create: jest.fn(async ({ data }) => { state.user = data; return { id: 'new-user', ...data }; }),
      update: jest.fn(async ({ data }) => { state.user = { ...existingUser, ...data }; return state.user; }),
    },
    partnerParticipant: {
      findUnique: jest.fn(async () => null),
      create: jest.fn(async ({ data }) => { state.participant = data; return { id: 'participant', ...data }; }),
    },
    partnerEvent: { create: jest.fn(async ({ data }) => { state.events.push(data); return data; }) },
  };
  const prisma: any = { $transaction: jest.fn(async callback => callback(tx)) };
  const service = new PartnersService(prisma, { get: () => 'false' } as any);
  return { state, tx, service, existingUser };
}

const dto: any = {
  displayName: 'Мария Александрова', email: 'MARIA@example.invalid', phone: '+70000000000', instagram: '@maria.author', nickname: 'maria-author', telegram: '@maria_tg',
  collaborationType: 'UGC_SARKISIAN', birthDate: '1998-04-12', shippingAddress: 'Москва, Тестовая улица, 1', description: 'Добавлена менеджером',
};

describe('Manual blogger creation', () => {
  it('creates an active customer and participant without an invitation link', async () => {
    const f = fixture();
    const result = await f.service.createManualBlogger(dto, 'manager');
    expect(result).toMatchObject({ id: 'participant', status: 'ACTIVE' });
    expect(f.state.user).toMatchObject({ email: 'maria@example.invalid', role: 'CUSTOMER_B2C', forcePasswordChange: true });
    expect(f.state.user.password).not.toBe(dto.email);
    expect(f.state.participant).toMatchObject({ status: 'ACTIVE', instagram: '@maria.author', nickname: 'maria-author', telegram: '@maria_tg', collaborationType: 'UGC_SARKISIAN' });
    expect(f.state.participant.acceptedTermsAt).toBeInstanceOf(Date);
    expect(f.state.participant.channels).toEqual([{ label: '@maria.author', url: 'https://instagram.com/maria.author' }, { label: '@maria_tg', url: 'https://t.me/maria_tg' }]);
    expect(f.state.events[0]).toMatchObject({ type: 'MANUAL_CREATED', actorId: 'manager' });
  });

  it('updates phone and birth date for an existing customer', async () => {
    const f = fixture();
    f.tx.user.findUnique.mockImplementation(async ({ where }: any) => where.email ? f.existingUser : null);
    await f.service.createManualBlogger({ ...dto, email: f.existingUser.email }, 'manager');
    expect(f.tx.user.create).not.toHaveBeenCalled();
    expect(f.tx.user.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: f.existingUser.id },
      data: { phone: dto.phone, birthDate: new Date('1998-04-12T00:00:00.000Z') },
    }));
  });

  it('preserves existing contact details when optional fields are omitted', async () => {
    const f = fixture();
    f.tx.user.findUnique.mockImplementation(async ({ where }: any) => where.email ? f.existingUser : null);
    await f.service.createManualBlogger({ ...dto, email: f.existingUser.email, phone: '', birthDate: '' }, 'manager');
    expect(f.tx.user.update).toHaveBeenCalledWith(expect.objectContaining({
      data: { phone: f.existingUser.phone, birthDate: f.existingUser.birthDate },
    }));
  });

  it('does not duplicate an existing blogger', async () => {
    const f = fixture();
    f.tx.user.findUnique.mockImplementation(async ({ where }: any) => where.email ? f.existingUser : null);
    f.tx.partnerParticipant.findUnique.mockResolvedValue({ id: 'already-there' });
    await expect(f.service.createManualBlogger({ ...dto, email: f.existingUser.email }, 'manager')).rejects.toMatchObject({ status: 409 });
    expect(f.tx.user.create).not.toHaveBeenCalled();
    expect(f.tx.partnerParticipant.create).not.toHaveBeenCalled();
  });

  it('rejects a malformed Instagram handle before creating records', async () => {
    const f = fixture();
    await expect(f.service.createManualBlogger({ ...dto, instagram: 'https://example.com/not-instagram' }, 'manager')).rejects.toMatchObject({ status: 400 });
    expect(f.tx.user.create).not.toHaveBeenCalled();
    expect(f.tx.partnerParticipant.create).not.toHaveBeenCalled();
  });
});
