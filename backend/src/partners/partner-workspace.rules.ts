export const COLLABORATION_TYPES = ['COMMERCIAL', 'NONCOMMERCIAL', 'UGC_SARKISIAN', 'UGC_SVETLANA', 'ONE_OFF', 'BEAUTY_DAY'] as const;
export const COLLABORATION_LABELS: Record<string, string> = {
  COMMERCIAL: 'Коммерческое сотрудничество',
  NONCOMMERCIAL: 'Некоммерческое сотрудничество',
  UGC_SARKISIAN: 'UGC для SARKISIAN',
  UGC_SVETLANA: 'UGC для Светланы',
  ONE_OFF: 'Разовая интеграция',
  BEAUTY_DAY: 'День красоты',
};

export function collaborationCapabilities(type: string | null | undefined) {
  const known = Boolean(type && COLLABORATION_TYPES.includes(type as any));
  return {
    canCreateAct: known && !['ONE_OFF', 'BEAUTY_DAY'].includes(type!),
    canCreateInvoice: known && ['COMMERCIAL', 'UGC_SARKISIAN', 'UGC_SVETLANA'].includes(type!),
    requiresVideoSubmission: Boolean(type?.startsWith('UGC_')),
  };
}

export function instagramChannel(value: string | null | undefined) {
  const input = value?.trim() || '';
  if (!input) return { handle: '', channels: [] as { label: string; url: string }[] };
  const handle = input.replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').split(/[/?#]/)[0];
  if (!/^[A-Za-z0-9._]{2,100}$/.test(handle)) return null;
  return { handle: `@${handle}`, channels: [{ label: `@${handle}`, url: `https://instagram.com/${handle}` }] };
}

export function telegramChannel(value: string | null | undefined) {
  const input = value?.trim() || '';
  if (!input) return { handle: '', channels: [] as { label: string; url: string }[] };
  const handle = input.replace(/^https?:\/\/(www\.)?(?:t|telegram)\.me\//i, '').replace(/^@/, '').split(/[/?#]/)[0];
  if (!/^[A-Za-z0-9_]{3,100}$/.test(handle)) return null;
  return { handle: `@${handle}`, channels: [{ label: `@${handle}`, url: `https://t.me/${handle}` }] };
}

export type StaffChoice = { id: string; firstName?: string | null; lastName?: string | null; email?: string | null; position?: string | null; role: string; isActive: boolean };

export function staffName(user: Partial<StaffChoice> | null | undefined) {
  return [user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.email || 'Сотрудник';
}

/** Never pick a random employee: approval and accounting require an unambiguous recipient. */
export function chooseMemoSigner(users: StaffChoice[], configuredId = '') {
  const active = users.filter(user => user.isActive);
  if (configuredId) {
    const configured = active.find(user => user.id === configuredId);
    return configured && configured.role !== 'CUSTOMER_B2C' && configured.role !== 'CUSTOMER_B2B' ? configured : null;
  }
  const executives = active.filter(user => user.role === 'EXECUTIVE');
  const vladimir = executives.filter(user => user.firstName?.trim().toLocaleLowerCase('ru-RU') === 'владимир');
  if (vladimir.length === 1) return vladimir[0];
  if (vladimir.length > 1) return null;
  return executives.length === 1 ? executives[0] : null;
}

export function chooseAccountant(users: StaffChoice[], configuredId = '') {
  const active = users.filter(user => user.isActive);
  if (configuredId) {
    const configured = active.find(user => user.id === configuredId);
    return configured && !['CUSTOMER_B2C', 'CUSTOMER_B2B'].includes(configured.role) ? configured : null;
  }
  const accountants = active.filter(user => user.position?.toLocaleLowerCase('ru-RU').includes('бухгалтер'));
  return accountants.length === 1 ? accountants[0] : null;
}

export const memoLabel = (requestId: string) => `PARTNER_MEMO:${requestId}`;
export const participantLabel = (participantId: string) => `PARTNER:${participantId}`;
export const memoRequestId = (labels: string[] | null | undefined) => labels?.find(label => label.startsWith('PARTNER_MEMO:'))?.slice('PARTNER_MEMO:'.length) || '';

export function memoArchiveError(labels: string[], status: string) {
  return memoRequestId(labels) && status !== 'DONE' ? 'Нельзя архивировать служебную записку до подписи и передачи на склад' : '';
}

export function memoMutationError(current: { labels: string[]; status: string; assignedToId: string; pipelineId: string }, dto: any) {
  const id = memoRequestId(current.labels);
  if (!id) return '';
  if (dto.status && dto.status !== current.status) return 'Статус служебной записки меняется только через подпись назначенного сотрудника';
  if (dto.assignedToId && dto.assignedToId !== current.assignedToId) return 'Нельзя сменить подписанта служебной записки';
  if (dto.priority && dto.priority !== 'CRITICAL') return 'Нельзя снизить критический приоритет служебной записки';
  if (dto.labels && !dto.labels.includes(memoLabel(id))) return 'Нельзя удалить служебную метку задачи';
  if (dto.pipelineId && dto.pipelineId !== current.pipelineId) return 'Задачу подписи служебной записки нельзя перенести в другую воронку';
  return '';
}
