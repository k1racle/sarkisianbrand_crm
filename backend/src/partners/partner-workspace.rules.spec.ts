import { chooseAccountant, chooseMemoSigner, collaborationCapabilities, memoArchiveError, memoMutationError } from './partner-workspace.rules';

const executive = (id: string, firstName = 'Владимир') => ({ id, firstName, role: 'EXECUTIVE', isActive: true, email: `${id}@example.invalid` });

describe('Partner workspace rules', () => {
  it('uses the explicitly configured active signer', () => {
    expect(chooseMemoSigner([executive('one'), executive('two', 'Другой')], 'two')?.id).toBe('two');
    expect(chooseMemoSigner([{ ...executive('one'), isActive: false }], 'one')).toBeNull();
  });
  it('selects Vladimir, then a single executive, and never a random person', () => {
    expect(chooseMemoSigner([executive('vladimir'), executive('other', 'Александр')])?.id).toBe('vladimir');
    expect(chooseMemoSigner([executive('only', 'Александр')])?.id).toBe('only');
    expect(chooseMemoSigner([])).toBeNull();
    expect(chooseMemoSigner([executive('one', 'Александр'), executive('two', 'Александр')])).toBeNull();
    expect(chooseMemoSigner([executive('one'), executive('two')])).toBeNull();
  });
  it('selects accounting only when the recipient is unambiguous', () => {
    expect(chooseAccountant([{ ...executive('accountant'), position: 'Главный бухгалтер' }])?.id).toBe('accountant');
    expect(chooseAccountant([{ ...executive('one'), position: 'Бухгалтер' }, { ...executive('two'), position: 'Бухгалтер' }])).toBeNull();
    expect(chooseAccountant([executive('one')], 'one')?.id).toBe('one');
  });
  it.each([
    ['COMMERCIAL', true, true], ['NONCOMMERCIAL', true, false], ['UGC_SARKISIAN', true, true],
    ['UGC_SVETLANA', true, true], ['ONE_OFF', false, false], ['BEAUTY_DAY', false, false], [null, false, false],
  ])('applies closing-document capabilities for %s', (type, act, invoice) => {
    expect(collaborationCapabilities(type)).toMatchObject({ canCreateAct: act, canCreateInvoice: invoice });
  });
  it('blocks archiving an unsigned memo but allows a signed one', () => {
    expect(memoArchiveError(['PARTNER_MEMO:request'], 'TODO')).toContain('Нельзя архивировать');
    expect(memoArchiveError(['PARTNER_MEMO:request'], 'DONE')).toBe('');
    expect(memoArchiveError([], 'TODO')).toBe('');
  });
  it('blocks every manual mutation that could bypass memo approval', () => {
    const current = { labels: ['PARTNER_MEMO:request'], status: 'TODO', assignedToId: 'vladimir', pipelineId: 'pipeline' };
    expect(memoMutationError(current, { status: 'DONE' })).toContain('только через подпись');
    expect(memoMutationError(current, { status: 'CANCELLED' })).toContain('только через подпись');
    expect(memoMutationError(current, { assignedToId: 'other' })).toContain('сменить подписанта');
    expect(memoMutationError(current, { priority: 'LOW' })).toContain('критический приоритет');
    expect(memoMutationError(current, { labels: [] })).toContain('служебную метку');
    expect(memoMutationError(current, { pipelineId: 'other' })).toContain('другую воронку');
    expect(memoMutationError(current, { title: 'Уточнение', status: 'TODO', assignedToId: 'vladimir', priority: 'CRITICAL', labels: current.labels, pipelineId: 'pipeline' })).toBe('');
  });
});
