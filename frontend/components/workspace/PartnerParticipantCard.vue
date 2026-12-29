<script setup lang="ts">
import { ArrowLeft, ArrowUpRight, CalendarDays, Camera, Check, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, Clock3, Download, Eye, EyeOff, FileCheck2, FileText, Gift, AtSign, KeyRound, Link2, ListTodo, Mail, MapPin, MessageSquare, Package, Paperclip, Plus, RefreshCw, Save, Send, ShieldAlert, ShieldCheck, Trash2, Truck, Upload, UserRound, Video, Wallet, X } from '@lucide/vue';

const props = withDefaults(defineProps<{ participantId: string; kind: 'BLOGGER' | 'REFERRAL'; canWrite: boolean; canPay?: boolean; canManageAccess?: boolean }>(), { canPay: false, canManageAccess: false });
const emit = defineEmits<{ close: []; settings: [id: string]; verification: [id: string] }>();
const config = useRuntimeConfig();
const { token, user } = useWorkspaceSession();
const data = ref<any>(null), loading = ref(false), busy = ref(false), error = ref(''), notice = ref('');
const tab = ref<'general' | 'calendar' | 'contracts' | 'shipments' | 'closing'>('general');
const profileExpanded = ref(false);
const activityTab = ref<'comments' | 'tasks'>('comments');
const avatarInput = ref<HTMLInputElement | null>(null), avatarFailed = ref(false);
const passwordDraft = reactive({ password: '', confirmation: '' }), showPassword = ref(false);
const profile = reactive({ displayName: '', nickname: '', telegram: '', email: '', phone: '', instagram: '', collaborationType: '', birthDate: '', shippingAddress: '', description: '' });
const contentDraft = reactive({ title: '', dueDate: new Date().toISOString().slice(0, 10), platforms: [] as string[] });
const comment = ref(''), contentComment = ref(''), taskDraft = reactive({ title: '', description: '', assignedToId: '', dueDate: '', priority: 'MEDIUM' });
const memoOpen = ref(false), memoKey = ref('');
const memo = reactive<any>({ title: '', recipientName: '', recipientPhone: '', recipientEmail: '', deliveryAddress: '', deliveryService: 'СДЭК', note: '', items: [{ variantId: '', quantity: 1 }] });
const closing = reactive<any>({ entityId: '', documentType: 'SERVICE_ACT', month: new Date().toISOString().slice(0, 7), amount: undefined });
const calendarMonth = ref(new Date().toISOString().slice(0, 7)), selectedContentId = ref('');
const tabs = [{ id: 'general', label: 'Общее' }, { id: 'calendar', label: 'Календарь' }, { id: 'contracts', label: 'Договоры' }, { id: 'shipments', label: 'Отправки' }, { id: 'closing', label: 'Акты и счета' }] as const;
const statusLabels: Record<string, string> = { PENDING: 'Ожидает материал', SUBMITTED: 'Материал прислан', PUBLISHED: 'Опубликовано', PENDING_SIGNATURE: 'Ожидает подписи', SENT_TO_WAREHOUSE: 'Передано на склад', TODO: 'К выполнению', IN_PROGRESS: 'В работе', REVIEW: 'Проверка', DONE: 'Выполнено', BACKLOG: 'Бэклог', CANCELLED: 'Отменено', NEW: 'Новый', CONFIRMED: 'Подтверждён', ASSEMBLING: 'В сборке', SHIPPED: 'Отправлен', DELIVERED: 'Доставлен', DRAFT_LEGAL_REVIEW: 'На проверке', APPROVED: 'Принят', REJECTED: 'Отклонён' };
const documentLabels: Record<string, string> = { SERVICE_AGREEMENT: 'Договор', REWARD_SCHEDULE: 'Приложение', SERVICE_ACT: 'Акт', INVOICE: 'Счёт', PEP_CONSENT: 'Согласие ПЭП', PAYOUT_REQUEST: 'Заявление' };
const contracts = computed(() => (data.value?.documents || []).filter((doc: any) => !['SERVICE_ACT', 'INVOICE'].includes(doc.documentType)));
const closingDocuments = computed(() => (data.value?.documents || []).filter((doc: any) => ['SERVICE_ACT', 'INVOICE'].includes(doc.documentType)));
const signedContracts = computed(() => (data.value?.attachments || []).filter((file: any) => file.category === 'SIGNED_CONTRACT'));
const selectedContent = computed(() => (data.value?.content || []).find((row: any) => row.id === selectedContentId.value) || null);
const monthLabel = computed(() => new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' }).format(new Date(`${calendarMonth.value}-01T00:00:00`)));
const calendarCells = computed(() => {
  const [year, month] = calendarMonth.value.split('-').map(Number), count = new Date(year, month, 0).getDate();
  const offset = (new Date(year, month - 1, 1).getDay() + 6) % 7;
  const cells: any[] = Array.from({ length: offset }, () => null);
  for (let dayNumber = 1; dayNumber <= count; dayNumber++) {
    const key = `${calendarMonth.value}-${String(dayNumber).padStart(2, '0')}`;
    cells.push({ day: dayNumber, key, items: (data.value?.content || []).filter((row: any) => day(row.dueDate) === key) });
  }
  return cells;
});
const monthContent = computed(() => (data.value?.content || []).filter((row: any) => day(row.dueDate).startsWith(calendarMonth.value)));
const monthDone = computed(() => monthContent.value.filter((row: any) => ['SUBMITTED', 'PUBLISHED'].includes(row.status)).length);
const nextContent = computed(() => (data.value?.content || []).filter((row: any) => row.status !== 'PUBLISHED').slice(0, 4));
const signerName = computed(() => data.value?.memoSigner?.name || 'подписанта');
const person = (row: any) => [row?.firstName, row?.lastName].filter(Boolean).join(' ') || row?.email || 'Сотрудник';
const date = (value?: string) => value ? new Date(value).toLocaleDateString('ru-RU') : '—';
const dateTime = (value?: string) => value ? new Date(value).toLocaleString('ru-RU', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
const day = (value?: string) => value?.slice(0, 10) || '';
const money = (value: any) => Number(value || 0).toLocaleString('ru-RU', { maximumFractionDigits: 2 });
const payment = computed(() => data.value?.payment || { earned: 0, pending: 0, reserved: 0, payable: 0 });
const avatarUrl = computed(() => {
  const path = data.value?.participant?.user?.avatarUrl;
  if (!path) return '';
  try {
    const base = new URL(String(config.public.apiBase), String(config.public.siteUrl)), url = new URL(path, base);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch { return ''; }
});
const participantInitials = computed(() => (data.value?.participant?.displayName || 'А').split(/\s+/).filter(Boolean).slice(0, 2).map((part: string) => part[0]?.toUpperCase()).join(''));
watch(avatarUrl, () => { avatarFailed.value = false; });
const telegramLink = computed(() => data.value?.participant?.telegram ? `https://t.me/${data.value.participant.telegram.replace(/^@/, '')}` : '');
const instagramLink = computed(() => data.value?.participant?.instagram ? `https://instagram.com/${data.value.participant.instagram.replace(/^@/, '')}` : '');
const otherChannels = computed(() => (data.value?.participant?.channels || []).filter((channel: any) => {
  const label = String(channel.label || '');
  if (telegramLink.value && /telegram/i.test(label)) return false;
  if (instagramLink.value && /instagram/i.test(label)) return false;
  return !/instagram\.com|(?:t|telegram)\.me/i.test(channel.url || '');
}));
const platformLabels: Record<string, string> = { INSTAGRAM: 'Instagram', YOUTUBE: 'YouTube', TELEGRAM: 'Telegram', VK: 'VK', MAX: 'MAX' };
const platformIcon = (platform: string) => platform === 'MAX' ? '/blogger-platforms/max.png' : `/blogger-platforms/${platform.toLowerCase()}.svg`;
const socialChannels = computed(() => {
  const channels = new Map<string, any>();
  for (const channel of data.value?.participant?.channels || []) if (channel.platform && platformLabels[channel.platform]) channels.set(channel.id || channel.url, { ...channel, verified: channel.verified !== false });
  return [...channels.values()];
});
const verifiedPlatforms = computed(() => [...new Set(socialChannels.value.filter(channel => channel.verified).map(channel => channel.platform))] as string[]);
const selectedContentComments = computed(() => (data.value?.comments || []).filter((entry: any) => entry.payload?.contentId === selectedContentId.value));
const contentVideoAttachments = computed(() => (data.value?.attachments || []).filter((file: any) => file.category === 'UGC_VIDEO' && file.requestId === selectedContentId.value));
function api(path: string, options: any = {}) { return $fetch<any>(`/partners/admin/workspace/${path}`, { baseURL: config.public.apiBase, headers: { Authorization: `Bearer ${token.value}` }, timeout: 30000, ...options }); }
function message(e: any) { return Array.isArray(e?.data?.message) ? e.data.message.join(' · ') : e?.data?.message || 'Не удалось выполнить действие. Повторите запрос.'; }
async function load() {
  loading.value = true; error.value = '';
  try {
    const result = await api(`participants/${props.participantId}`);
    data.value = result;
    Object.assign(profile, { displayName: result.participant.displayName || '', nickname: result.participant.nickname || '', telegram: result.participant.telegram || '', email: result.participant.user.email || '', phone: result.participant.user.phone || '', instagram: result.participant.instagram || '', collaborationType: result.participant.collaborationType || '', birthDate: day(result.participant.birthDate), shippingAddress: result.participant.shippingAddress || '', description: result.participant.description || '' });
    if (!taskDraft.assignedToId) taskDraft.assignedToId = result.team.some((row: any) => row.id === user.value?.id) ? user.value!.id : result.team[0]?.id || '';
    if (!closing.entityId) closing.entityId = result.entities[0]?.id || '';
  } catch (e) { error.value = message(e); } finally { loading.value = false; }
}
async function run(action: () => Promise<any>, success: string) {
  if (busy.value) return false;
  busy.value = true; error.value = ''; notice.value = '';
  try { await action(); await load(); notice.value = success; return true; }
  catch (e) { error.value = message(e); return false; }
  finally { busy.value = false; }
}
async function saveProfile() { await run(() => api(`participants/${props.participantId}`, { method: 'PATCH', body: { ...profile, collaborationType: profile.collaborationType || null, birthDate: profile.birthDate || null } }), 'Профиль участника сохранён'); }
function pickAvatar() { if (props.canWrite && !busy.value) avatarInput.value?.click(); }
async function uploadAvatar(event: Event) {
  const input = event.target as HTMLInputElement, file = input.files?.[0];
  input.value = '';
  if (!file) return;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) { error.value = 'Выберите JPG, PNG или WebP размером до 5 МБ.'; return; }
  const body = new FormData(); body.append('file', file);
  await run(() => api(`participants/${props.participantId}/avatar`, { method: 'POST', body }), 'Фотография обновлена');
}
async function removeAvatar() { await run(() => api(`participants/${props.participantId}/avatar`, { method: 'DELETE' }), 'Фотография удалена'); }
async function copyBloggerOfficeLink() {
  try { await navigator.clipboard.writeText(`${location.origin}/bloggers`); error.value = ''; notice.value = 'Ссылка на кабинет блогера скопирована'; }
  catch { error.value = 'Не удалось скопировать ссылку автоматически. Откройте /bloggers и скопируйте адрес из строки браузера.'; }
}
async function setPassword() {
  if (passwordDraft.password.length < 10 || !/[a-zа-я]/i.test(passwordDraft.password) || !/\d/.test(passwordDraft.password)) { error.value = 'Пароль должен содержать не менее 10 знаков, включая буквы и цифры.'; return; }
  if (passwordDraft.password !== passwordDraft.confirmation) { error.value = 'Пароли не совпадают.'; return; }
  const ok = await run(() => api(`participants/${props.participantId}/password`, { method: 'PATCH', body: { password: passwordDraft.password } }), 'Новый пароль сохранён. Передайте его блогеру. Прежние сессии завершены.');
  if (ok) { passwordDraft.password = ''; passwordDraft.confirmation = ''; showPassword.value = false; }
}
async function addContent() {
  const ok = await run(() => api(`participants/${props.participantId}/content`, { method: 'POST', body: contentDraft }), 'Дата добавлена в контентный календарь');
  if (ok) { contentDraft.title = ''; selectedContentId.value = ''; }
}
function shiftMonth(offset: number) {
  const [year, month] = calendarMonth.value.split('-').map(Number);
  const index = year * 12 + month - 1 + offset;
  const nextYear = Math.floor(index / 12);
  const nextMonth = ((index % 12) + 12) % 12 + 1;
  calendarMonth.value = `${nextYear}-${String(nextMonth).padStart(2, '0')}`;
  selectedContentId.value = '';
}
function selectContent(row: any) { selectedContentId.value = row.id; contentComment.value = ''; }
async function saveContent(row: any) { const ok = await run(() => api(`content/${row.id}`, { method: 'PATCH', body: { title: row.title, dueDate: day(row.dueDate), status: row.status, publishedUrl: row.publishedUrl || '', platforms: row.platforms || [] } }), 'Пункт календаря обновлён'); if (ok && day(row.dueDate)) calendarMonth.value = day(row.dueDate).slice(0, 7); }
async function verifyChannel(channel: any, verified: boolean) { await run(() => api(`participants/${props.participantId}/channels/${channel.id}`, { method: 'PATCH', body: { verified } }), verified ? `${channel.label} подтверждён и доступен для публикаций` : `Подтверждение ${channel.label} отменено`); }
async function addContentComment() {
  if (!contentComment.value.trim() || !selectedContentId.value) return;
  const ok = await run(() => api(`participants/${props.participantId}/comments`, { method: 'POST', body: { body: contentComment.value.trim(), contentId: selectedContentId.value } }), 'Комментарий к материалу добавлен');
  if (ok) contentComment.value = '';
}
function requestAttachments(requestId: string, category: string) { return (data.value?.attachments || []).filter((file: any) => file.requestId === requestId && file.category === category); }
function pickAttachment(category: string, requestId?: string) {
  const input = document.createElement('input'); input.type = 'file'; input.accept = '.pdf,.doc,.docx,.jpg,.jpeg,.png,.webp';
  input.onchange = () => { const file = input.files?.[0]; if (file) void uploadAttachment(category, file, requestId); }; input.click();
}
async function uploadAttachment(category: string, file: File, requestId?: string) {
  const body = new FormData(); body.append('file', file);
  await run(() => api(`participants/${props.participantId}/attachments/${category}`, { method: 'POST', query: requestId ? { requestId } : undefined, body }), 'Файл прикреплён к карточке');
}
async function downloadAttachment(file: any) {
  error.value = '';
  try {
    const response = await fetch(`${config.public.apiBase}/partners/admin/workspace/attachments/${file.id}/download`, { headers: { Authorization: `Bearer ${token.value}` } });
    if (!response.ok) throw new Error('download');
    const url = URL.createObjectURL(await response.blob()), anchor = document.createElement('a'); anchor.href = url; anchor.download = file.fileName; document.body.appendChild(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(url);
  } catch { error.value = 'Не удалось скачать вложение.'; }
}
async function reviewDocument(doc: any, decision: 'APPROVED' | 'REJECTED') {
  const note = decision === 'REJECTED' ? window.prompt('Укажите причину отклонения акта') : '';
  if (decision === 'REJECTED' && !note?.trim()) return;
  await run(() => api(`documents/${doc.id}/review`, { method: 'POST', body: { decision, note: note || '' } }), decision === 'APPROVED' ? 'Акт принят' : 'Акт отклонён');
}
async function addComment() {
  if (!comment.value.trim()) return;
  const ok = await run(() => api(`participants/${props.participantId}/comments`, { method: 'POST', body: { body: comment.value.trim() } }), 'Комментарий добавлен');
  if (ok) comment.value = '';
}
async function addTask() {
  const ok = await run(() => api(`participants/${props.participantId}/tasks`, { method: 'POST', body: { ...taskDraft, dueDate: taskDraft.dueDate || undefined } }), 'Задача создана и назначена сотруднику');
  if (ok) Object.assign(taskDraft, { title: '', description: '', dueDate: '', priority: 'MEDIUM' });
}
function activityKeydown(event: KeyboardEvent) {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  const next = event.key === 'Home' ? 'comments' : event.key === 'End' ? 'tasks' : activityTab.value === 'comments' ? 'tasks' : 'comments';
  activityTab.value = next;
  document.getElementById(`participant-activity-${next}-tab`)?.focus();
}
function openMemo() {
  if (!data.value?.memoSigner) { error.value = 'Подписант ещё не настроен. Укажите PARTNER_MEMO_SIGNER_ID в настройках сервера.'; return; }
  const participant = data.value.participant;
  Object.assign(memo, { recipientName: participant.displayName || '', recipientPhone: participant.user.phone || '', recipientEmail: participant.user.email || '', deliveryAddress: participant.shippingAddress || '', title: memo.title || 'Подарочная отправка', items: memo.items?.length ? memo.items : [{ variantId: '', quantity: 1 }] });
  memoKey.value = crypto.randomUUID(); memoOpen.value = true; tab.value = 'shipments';
}
async function createMemo() {
  const ok = await run(() => api(`participants/${props.participantId}/memos`, { method: 'POST', body: { requestKey: memoKey.value || (memoKey.value = crypto.randomUUID()), ...memo, items: memo.items.map((line: any) => ({ variantId: line.variantId, quantity: Number(line.quantity) })) } }), `Служебная записка отправлена на подпись: ${data.value?.memoSigner?.name || 'Владимир'}`);
  if (ok) { memoOpen.value = false; memoKey.value = ''; memo.title = ''; memo.note = ''; memo.items = [{ variantId: '', quantity: 1 }]; }
}
async function printMemo(id: string) {
  error.value = '';
  try {
    const response = await fetch(`${config.public.apiBase}/partners/admin/workspace/memos/${id}/print`, { headers: { Authorization: `Bearer ${token.value}` } });
    if (!response.ok) throw new Error('print');
    const html = await response.text(), popup = window.open('', '_blank');
    if (!popup) throw new Error('popup');
    popup.opener = null;
    popup.document.open(); popup.document.write(html); popup.document.close(); popup.focus();
  } catch { error.value = 'Не удалось открыть служебную записку. Разрешите всплывающие окна и повторите.'; }
}
async function downloadDocument(doc: any) {
  error.value = '';
  try {
    const response = await fetch(`${config.public.apiBase}/partners/admin/documents/download/${doc.id}`, { headers: { Authorization: `Bearer ${token.value}` } });
    if (!response.ok) throw new Error('download');
    const url = URL.createObjectURL(await response.blob()), anchor = document.createElement('a');
    anchor.href = url; anchor.download = doc.fileName; document.body.appendChild(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(url);
  } catch { error.value = 'Не удалось скачать документ.'; }
}
async function createClosing() {
  await run(() => api(`participants/${props.participantId}/closing-documents`, { method: 'POST', body: { ...closing, amount: closing.documentType === 'INVOICE' ? Number(closing.amount) : undefined } }), closing.documentType === 'INVOICE' ? 'Счёт сформирован, задача бухгалтеру создана' : 'Акт сформирован и передан бухгалтеру на проверку');
}
function productName(id: string) { const item = data.value?.products?.find((row: any) => row.id === id); return item ? `${item.productName} · ${item.variantName}` : 'Товар'; }
watch(() => props.participantId, () => { data.value = null; memoOpen.value = false; selectedContentId.value = ''; profileExpanded.value = false; activityTab.value = 'comments'; passwordDraft.password = ''; passwordDraft.confirmation = ''; showPassword.value = false; tab.value = 'general'; load(); });
onMounted(load);
</script>

<template>
  <section class="participant-card" :aria-busy="loading || busy">
    <header class="participant-card__header">
      <button class="crm-button participant-card__back" type="button" aria-label="К списку" @click="emit('close')"><ArrowLeft :size="17" /><span>К списку</span></button>
      <div class="participant-card__identity">
        <span class="participant-card__avatar"><img v-if="avatarUrl && !avatarFailed" :src="avatarUrl" alt="" @error="avatarFailed = true" /><span v-else>{{ participantInitials }}</span></span>
        <div>
          <h2>{{ data?.participant?.displayName || 'Карточка участника' }}</h2>
          <p>{{ kind === 'BLOGGER' ? 'Автор и блогер' : 'Партнёр' }}<template v-if="data?.participant?.nickname"> · {{ data.participant.nickname }}</template></p>
        </div>
      </div>
      <div v-if="data" class="participant-card__header-meta">
        <span class="participant-card__format">{{ data.collaborationLabel }}</span>
        <small>{{ data.participant.code }}</small>
      </div>
      <button class="crm-button crm-button--icon" type="button" aria-label="Обновить карточку" :disabled="loading || busy" @click="load"><RefreshCw :size="18" /></button>
    </header>
    <p v-if="error" class="participant-card__alert" role="alert"><CircleAlert :size="17" />{{ error }}</p>
    <p v-if="notice" class="participant-card__notice" role="status"><Check :size="17" />{{ notice }}</p>
    <div v-if="loading && !data" class="participant-card__empty"><RefreshCw :size="24" />Загружаем карточку…</div>
    <div v-else-if="!data" class="participant-card__empty"><button class="crm-button" @click="load">Повторить загрузку</button></div>
    <div v-else class="participant-card__grid">
      <aside class="participant-profile crm-surface">
        <div class="participant-profile__heading">
          <div class="participant-profile__heading-title"><div><strong>Профиль</strong><small>Контакты и личные данные</small></div></div>
        </div>
        <div class="participant-profile__avatar-block">
          <button class="participant-profile__avatar crm-card-action" type="button" aria-label="Изменить фотографию участника" :disabled="!canWrite || busy" @click="pickAvatar">
            <img v-if="avatarUrl && !avatarFailed" :src="avatarUrl" alt="Фото участника" @error="avatarFailed = true" />
            <span v-else>{{ participantInitials }}</span>
            <i v-if="canWrite" aria-hidden="true"><Camera :size="15" /></i>
          </button>
          <div class="participant-profile__avatar-copy">
            <strong>Фото профиля</strong>
            <button class="participant-profile__avatar-action" type="button" :disabled="!canWrite || busy" @click="pickAvatar"><Camera :size="14" />{{ avatarUrl ? 'Изменить фото' : 'Добавить фото' }}</button>
            <button v-if="avatarUrl && canWrite" class="participant-profile__avatar-remove" type="button" :disabled="busy" @click="removeAvatar"><Trash2 :size="13" />Удалить</button>
            <small>JPG, PNG, WebP · до 5 МБ</small>
          </div>
          <input ref="avatarInput" type="file" accept="image/jpeg,image/png,image/webp" hidden @change="uploadAvatar" />
        </div>
        <div class="participant-profile__contact">
          <a class="participant-profile__email" :href="`mailto:${data.participant.user.email}`" :title="data.participant.user.email"><Mail :size="16" /><span>{{ data.participant.user.email }}</span></a>
          <div v-if="telegramLink || instagramLink || otherChannels.length" class="participant-profile__socials">
            <a v-if="telegramLink" :href="telegramLink" target="_blank" rel="noopener noreferrer"><Send :size="16" /><span>Telegram · {{ data.participant.telegram }}</span><ArrowUpRight :size="13" /></a>
            <a v-if="instagramLink" :href="instagramLink" target="_blank" rel="noopener noreferrer"><AtSign :size="16" /><span>Instagram · {{ data.participant.instagram }}</span><ArrowUpRight :size="13" /></a>
            <a v-for="channel in otherChannels" :key="channel.url" :href="channel.url" target="_blank" rel="noopener noreferrer"><Link2 :size="16" /><span>{{ channel.label }}</span><ArrowUpRight :size="13" /></a>
          </div>
        </div>
        <button class="crm-button participant-profile__toggle" type="button" aria-controls="participant-profile-details" :aria-expanded="profileExpanded" @click="profileExpanded = !profileExpanded"><span><UserRound :size="15" />{{ profileExpanded ? 'Скрыть данные профиля' : 'Показать данные профиля' }}</span><ChevronDown :size="16" /></button>
        <div v-show="profileExpanded" id="participant-profile-details" class="participant-profile__details">
          <p v-if="data.participant.shippingAddress" class="participant-profile__address"><MapPin :size="17" /><span><strong>Адрес доставки</strong>{{ data.participant.shippingAddress }}</span></p>
          <form class="participant-profile__form" @submit.prevent="saveProfile">
            <fieldset :disabled="!canWrite || busy">
              <section class="participant-form-section">
                <h3>Основная информация</h3>
                <label>Имя и фамилия<input v-model="profile.displayName" class="crm-input" required maxlength="120" /></label>
                <label>Никнейм<input v-model="profile.nickname" class="crm-input" maxlength="120" placeholder="Публичный ник" /></label>
                <label>Email<input v-model="profile.email" class="crm-input" type="email" required maxlength="254" /></label>
                <label>Телефон<input v-model="profile.phone" class="crm-input" maxlength="40" placeholder="+7…" /></label>
              </section>
              <section class="participant-form-section">
                <h3>Соцсети и сотрудничество</h3>
                <label>Telegram<input v-model="profile.telegram" class="crm-input" maxlength="200" placeholder="@username" /></label>
                <label>Instagram<input v-model="profile.instagram" class="crm-input" maxlength="200" placeholder="@username" /></label>
                <label>Формат сотрудничества<select v-model="profile.collaborationType" class="crm-input"><option value="">Не указан</option><option v-for="(label, key) in data.collaborationTypes" :key="key" :value="key">{{ label }}</option></select></label>
                <div class="participant-channel-review"><h3>Площадки блогера</h3><p class="participant-hint">Проверьте ссылку перед тем как разрешить публикации на площадке.</p><article v-for="channel in socialChannels" :key="channel.id"><img :src="platformIcon(channel.platform)" alt="" /><div><strong>{{ channel.label }}</strong><a :href="channel.url" target="_blank" rel="noopener noreferrer">{{ channel.url }}</a><small :data-verified="channel.verified">{{ channel.verified ? 'Подтверждено' : 'Ожидает проверки' }}</small></div><button v-if="canWrite" class="crm-button" type="button" :disabled="busy" @click="verifyChannel(channel, !channel.verified)"><Check v-if="!channel.verified" :size="13" />{{ channel.verified ? 'Отменить' : 'Проверить' }}</button></article></div>
              </section>
              <section class="participant-form-section">
                <h3>Дополнительно</h3>
                <label>Дата рождения<input v-model="profile.birthDate" class="crm-input" type="date" /></label>
                <label>Адрес доставки<textarea v-model="profile.shippingAddress" class="crm-input" rows="3" maxlength="500" placeholder="Город, улица, дом, пункт выдачи" /></label>
                <label>О участнике<textarea v-model="profile.description" class="crm-input" rows="4" maxlength="2000" /></label>
              </section>
              <footer class="participant-profile__footer">
                <button v-if="canWrite" class="crm-button crm-button--primary participant-wide" type="submit" :disabled="busy"><Save :size="16" />Сохранить изменения</button>
                <small>В программе с {{ date(data.participant.createdAt) }}</small>
              </footer>
            </fieldset>
          </form>
        </div>
      </aside>

      <section class="participant-main crm-surface">
        <nav class="participant-tabs" aria-label="Разделы карточки"><button v-for="item in tabs" :key="item.id" class="crm-button participant-tab" type="button" :class="{ active: tab === item.id }" :aria-pressed="tab === item.id" @click="tab = item.id">{{ item.label }}<span v-if="item.id === 'calendar'">{{ data.content.length }}</span><span v-if="item.id === 'shipments'">{{ data.requests.length + data.shipments.length }}</span></button></nav>
        <div class="participant-main__body">
          <template v-if="tab === 'general'">
            <section class="participant-section-heading">
              <div><p>Обзор сотрудничества</p><h3>Главное по автору</h3><span>Оплата, контент и документы в одном рабочем окне.</span></div>
              <div class="participant-section-heading__actions"><button class="crm-button" type="button" @click="copyBloggerOfficeLink"><Link2 :size="16" />Ссылка для блогера</button><button v-if="canWrite" class="crm-button crm-button--primary" type="button" :disabled="!data.memoSigner" @click="openMemo"><FileCheck2 :size="17" />Сформировать служебку</button></div>
            </section>
            <div class="participant-summary">
              <button class="crm-button crm-card-action participant-summary__card" type="button" @click="tab = 'calendar'"><span class="participant-summary__icon"><CalendarDays :size="19" /></span><span class="participant-summary__copy"><strong>Календарь</strong><small>{{ nextContent.length }} {{ nextContent.length % 10 === 1 && nextContent.length % 100 !== 11 ? 'требует' : 'требуют' }} внимания</small></span><span class="participant-summary__value">{{ data.content.length }}</span><ChevronRight class="participant-summary__arrow" :size="17" /></button>
              <button class="crm-button crm-card-action participant-summary__card" type="button" @click="tab = 'shipments'"><span class="participant-summary__icon"><Truck :size="19" /></span><span class="participant-summary__copy"><strong>Отправки</strong><small>{{ data.requests.filter((row:any) => row.status === 'PENDING_SIGNATURE').length }} ждут подписи</small></span><span class="participant-summary__value">{{ data.requests.length + data.shipments.length }}</span><ChevronRight class="participant-summary__arrow" :size="17" /></button>
              <button class="crm-button crm-card-action participant-summary__card" type="button" @click="tab = 'closing'"><span class="participant-summary__icon"><FileText :size="19" /></span><span class="participant-summary__copy"><strong>Акты и счета</strong><small>Документы по периодам</small></span><span class="participant-summary__value">{{ closingDocuments.length }}</span><ChevronRight class="participant-summary__arrow" :size="17" /></button>
            </div>
            <section class="participant-block">
              <header><div><h3>Ближайший контент</h3><p>Даты, сдача материалов и публикации</p></div><button class="crm-button" type="button" @click="tab = 'calendar'">Весь календарь</button></header>
              <div v-if="!nextContent.length" class="participant-empty participant-empty--action"><CalendarDays :size="22" /><strong>Материалов пока нет</strong><span>Запланируйте первую дату в контентном календаре.</span><button class="crm-button" type="button" @click="tab = 'calendar'"><Plus :size="15" />Добавить дату</button></div>
              <article v-for="row in nextContent" :key="row.id" class="participant-content-compact"><time>{{ date(row.dueDate) }}</time><div><strong>{{ row.title }}</strong><small v-if="row.movedFromDate">Перенесено с {{ date(row.movedFromDate) }}</small></div><span class="participant-status" :data-status="row.status">{{ statusLabels[row.status] }}</span></article>
            </section>
            <section class="participant-payment" aria-label="Оплата">
              <header>
                <div class="participant-payment__title"><span><Wallet :size="20" /></span><div><p>Доступно к выплате</p><h3>{{ money(payment.payable) }} ₽</h3></div></div>
              </header>
              <div class="participant-payment__grid">
                <div><span>Начислено</span><strong>{{ money(payment.earned) }} ₽</strong></div>
                <div><span>В ожидании</span><strong>{{ money(payment.pending) }} ₽</strong></div>
                <div><span>Заявки и выплаты</span><strong>{{ money(payment.reserved) }} ₽</strong></div>
                <div class="participant-payment__available" :data-negative="payment.payable < 0"><span>Доступно</span><strong>{{ money(payment.payable) }} ₽</strong></div>
              </div>
              <details class="participant-reward-history" :open="Boolean(data.rewards?.length)">
                <summary><span>Начисления за покупки</span><small>{{ data.rewards?.length || 0 }}</small><ChevronRight :size="16" /></summary>
                <div class="participant-reward-history__body">
                  <p v-if="!data.rewards?.length" class="participant-empty">Начислений пока нет.</p>
                  <article v-for="row in (data.rewards || []).slice(0, 4)" :key="row.id"><span><strong>{{ row.order?.orderNumber || row.registration?.organization?.name || 'Начисление' }}</strong><small>{{ date(row.createdAt) }} · {{ statusLabels[row.status] || row.status }}</small></span><b>{{ money(row.amount) }} {{ row.unit === 'BONUS' ? 'бонусов' : '₽' }}</b></article>
                </div>
              </details>
            </section>
          </template>

          <template v-else-if="tab === 'calendar'">
            <section class="participant-section-heading"><div><p>Контент-план</p><h3>Календарь публикаций и UGC</h3><p class="participant-calendar-progress">Получено {{ monthDone }} из {{ monthContent.length }} за {{ monthLabel }}</p></div><div class="participant-calendar-nav"><button class="crm-button crm-button--icon" type="button" aria-label="Предыдущий месяц" @click="shiftMonth(-1)"><ChevronLeft :size="18"/></button><button class="crm-button crm-button--icon" type="button" aria-label="Следующий месяц" @click="shiftMonth(1)"><ChevronRight :size="18"/></button></div></section>
            <form v-if="canWrite" class="participant-inline-form" @submit.prevent="addContent"><label>Новый материал<input v-model="contentDraft.title" class="crm-input" required minlength="2" maxlength="240" placeholder="Например, обзор новой коллекции" /></label><label>Дата сдачи<input v-model="contentDraft.dueDate" class="crm-input" type="date" required /></label><button class="crm-button crm-button--primary" type="submit" :disabled="busy"><Plus :size="16" />Добавить</button><fieldset class="participant-platform-picker"><legend>Площадки для публикации</legend><label v-for="(label, platform) in platformLabels" :key="platform" :class="{ selected: contentDraft.platforms.includes(platform) }"><input v-model="contentDraft.platforms" type="checkbox" :value="platform" /><img :src="platformIcon(platform)" alt="" /><span>{{ label }}</span></label></fieldset></form>
            <div class="participant-calendar" aria-label="Календарь контента"><span v-for="weekday in ['Пн','Вт','Ср','Чт','Пт','Сб','Вс']" :key="weekday" class="participant-calendar__weekday">{{ weekday }}</span><template v-for="(cell,index) in calendarCells" :key="cell?.key||`empty-${index}`"><span v-if="!cell" class="participant-calendar__empty"/><div v-else class="participant-calendar__day" :class="{selected:cell.items.some((row:any)=>row.id===selectedContentId)}"><time>{{ cell.day }}</time><button v-for="row in cell.items" :key="row.id" type="button" class="participant-calendar__item" :data-status="row.status" @click="selectContent(row)"><span>{{ row.title }}</span><small class="participant-post-platforms"><img v-for="platform in row.platforms" :key="platform" :src="platformIcon(platform)" :alt="platformLabels[platform]" :title="platformLabels[platform]" /><span>{{ statusLabels[row.status] }}</span></small></button></div></template></div>
            <p class="participant-hint participant-calendar-hint">Блогер отправляет ссылку или видеофайл в личном кабинете. Проверьте материал и обсудите правки в комментариях ниже.</p>
            <form v-if="selectedContent" class="participant-content-editor" @submit.prevent="saveContent(selectedContent)"><header><div><h3>{{ date(selectedContent.dueDate) }}</h3><p>Материал и публикация</p></div><button class="crm-button crm-button--icon" type="button" aria-label="Закрыть материал" @click="selectedContentId=''"><X :size="17"/></button></header><label>Название<input v-model="selectedContent.title" class="crm-input" required minlength="2" maxlength="240" :readonly="!canWrite" /></label><fieldset class="participant-platform-picker"><legend>Площадки</legend><label v-for="platform in verifiedPlatforms" :key="platform" :class="{ selected: selectedContent.platforms?.includes(platform) }"><input v-model="selectedContent.platforms" type="checkbox" :value="platform" :disabled="!canWrite" /><img :src="platformIcon(platform)" alt="" /><span>{{ platformLabels[platform] }}</span></label><small v-if="!verifiedPlatforms.length">Соцсети ещё не подтверждены.</small></fieldset><div class="participant-content-editor__grid"><label>Дата / перенос<input :value="day(selectedContent.dueDate)" class="crm-input" type="date" required :disabled="!canWrite" @input="selectedContent.dueDate=($event.target as HTMLInputElement).value" /></label><label>Статус<select v-model="selectedContent.status" class="crm-input" :disabled="!canWrite"><option value="PENDING">Ожидает материал</option><option value="SUBMITTED">Материал прислан</option><option value="PUBLISHED">Опубликовано</option></select></label></div><label>Ссылка на видео или публикацию<input v-model="selectedContent.publishedUrl" class="crm-input" type="url" :readonly="!canWrite" placeholder="https://…" /></label><div v-if="contentVideoAttachments.length" class="participant-content-videos"><button v-for="file in contentVideoAttachments" :key="file.id" class="crm-button" type="button" @click="downloadAttachment(file)"><Video :size="15" /><span>{{ file.fileName }}</span><Download :size="14" /></button></div><p v-if="selectedContent.status === 'SUBMITTED' && !contentVideoAttachments.length && !selectedContent.publishedUrl" class="participant-hint">Для проверки нужна ссылка на видео или прикреплённый файл.</p><footer><span v-if="selectedContent.submittedAt">Прислано {{ dateTime(selectedContent.submittedAt) }}</span><span v-if="selectedContent.movedFromDate">Перенесено с {{ date(selectedContent.movedFromDate) }}</span><a v-if="selectedContent.publishedUrl" :href="selectedContent.publishedUrl" target="_blank" rel="noopener noreferrer"><Link2 :size="14" />Открыть видео</a><button v-if="canWrite" class="crm-button crm-button--primary" type="submit" :disabled="busy||(selectedContent.status==='PUBLISHED'&&!selectedContent.publishedUrl&&!contentVideoAttachments.length)"><Save :size="16" />Сохранить</button></footer></form>
            <section v-if="selectedContent" class="participant-post-comments"><header><h3><MessageSquare :size="16" />Обсуждение материала</h3><span>{{ selectedContentComments.length }}</span></header><p v-if="!selectedContentComments.length" class="participant-empty">Комментариев пока нет. Напишите блогеру о правках или согласовании.</p><article v-for="entry in selectedContentComments" :key="entry.id"><strong>{{ entry.actorName }}</strong><time>{{ dateTime(entry.createdAt) }}</time><p>{{ entry.payload.body }}</p></article><form v-if="canWrite" @submit.prevent="addContentComment"><textarea v-model="contentComment" class="crm-input" rows="3" required maxlength="3000" placeholder="Комментарий к этому материалу…" /><button class="crm-button" type="submit" :disabled="busy || !contentComment.trim()"><Send :size="15" />Отправить блогеру</button></form></section>
            <div v-else-if="!monthContent.length" class="participant-empty">В этом месяце нет материалов. Добавьте первую дату выше.</div>
          </template>

          <template v-else-if="tab === 'contracts'">
            <section class="participant-section-heading"><div><p>Документооборот</p><h3>Договоры и приложения</h3></div></section>
            <p class="participant-hint">Здесь собраны сформированные документы и загруженные менеджером подписанные версии. Файлы доступны только сотрудникам с доступом к разделу.</p>
            <button v-if="canWrite" class="crm-button crm-button--primary participant-upload-button" type="button" :disabled="busy" @click="pickAttachment('SIGNED_CONTRACT')"><Upload :size="16"/>Прикрепить подписанный договор</button>
            <article v-for="file in signedContracts" :key="file.id" class="participant-document participant-document--signed"><span class="participant-document__icon"><FileCheck2 :size="19" /></span><div><strong>{{ file.fileName }}</strong><small>Подписанный документ · {{ file.createdByName }} · {{ dateTime(file.createdAt) }}</small></div><button class="crm-button" type="button" @click="downloadAttachment(file)"><Download :size="16"/>Скачать</button></article>
            <div v-if="!contracts.length&&!signedContracts.length" class="participant-empty">Договоры ещё не добавлены.</div>
            <article v-for="doc in contracts" :key="doc.id" class="participant-document"><span class="participant-document__icon"><FileText :size="19" /></span><div><strong>{{ doc.title }}</strong><small>{{ documentLabels[doc.documentType] || doc.documentType }} · {{ doc.entity.legalName }} · {{ date(doc.createdAt) }}</small><small>{{ doc.status === 'SIGNED' ? 'Подписан' : 'Проект для правовой проверки' }}</small></div><button class="crm-button" @click="downloadDocument(doc)"><Download :size="16" />Скачать</button></article>
          </template>

          <template v-else-if="tab === 'shipments'">
            <section class="participant-section-heading"><div><p>Подарки и товары</p><h3>Служебные записки и отправки</h3></div><button v-if="canWrite && !memoOpen" class="crm-button crm-button--primary" :disabled="!data.memoSigner" @click="openMemo"><Plus :size="17" />Сформировать служебку</button></section>
            <form v-if="memoOpen && canWrite" class="participant-memo" @submit.prevent="createMemo">
              <header><div><h3>Новая служебная записка</h3><p>Подписант: <strong>{{ signerName }}</strong>. Отправка будет создана только после подписи.</p></div><button type="button" class="crm-button crm-button--icon" aria-label="Закрыть форму" @click="memoOpen = false"><X :size="18" /></button></header>
              <fieldset :disabled="busy"><label class="participant-wide">Название отправки<input v-model="memo.title" class="crm-input" required minlength="2" maxlength="240" placeholder="Например, набор для съёмки контента" /></label><label>Получатель<input v-model="memo.recipientName" class="crm-input" required maxlength="180" /></label><label>Телефон<input v-model="memo.recipientPhone" class="crm-input" required maxlength="40" /></label><label class="participant-wide">Адрес доставки<textarea v-model="memo.deliveryAddress" class="crm-input" rows="2" required minlength="10" maxlength="500" /></label><label>Служба доставки<input v-model="memo.deliveryService" class="crm-input" maxlength="100" /></label><label>Комментарий<input v-model="memo.note" class="crm-input" maxlength="1000" /></label>
                <div class="participant-memo__lines participant-wide"><div><h4>Товары</h4><button type="button" class="crm-button" @click="memo.items.push({ variantId: '', quantity: 1 })"><Plus :size="15" />Добавить товар</button></div><div v-for="(line, index) in memo.items" :key="index" class="participant-memo__line"><select v-model="line.variantId" class="crm-input" required aria-label="Товар"><option value="" disabled>Выберите товар</option><option v-for="product in data.products" :key="product.id" :value="product.id">{{ product.productName }} · {{ product.variantName }} · {{ product.sku }}<template v-if="typeof product.available === 'number'"> · доступно {{ product.available }}</template></option></select><input v-model.number="line.quantity" class="crm-input" type="number" min="1" max="100" required aria-label="Количество" /><button type="button" class="crm-button crm-button--icon" :disabled="memo.items.length === 1" aria-label="Удалить товар" @click="memo.items.splice(index, 1)"><X :size="16" /></button></div></div>
                <div class="participant-memo__critical participant-wide"><ShieldAlert :size="20" /><span><strong>ЖЁСТКО КРИТИЧЕСКИ ВАЖНО</strong><small>Задача появится у {{ signerName }} сразу после формирования. Обычное завершение задачи не заменяет подпись.</small></span></div><button class="crm-button crm-button--primary participant-wide" type="submit" :disabled="busy"><Send :size="17" />{{ busy ? 'Формируем…' : 'Отправить на подпись' }}</button>
              </fieldset>
            </form>
            <div v-if="!data.requests.length && !data.shipments.length && !memoOpen" class="participant-empty">Сформируйте первую служебную записку. До подписи заказ и резерв не создаются.</div>
            <article v-for="request in data.requests" :key="request.id" class="participant-shipment">
              <header><div><span class="participant-status" :data-status="request.status">{{ statusLabels[request.status] }}</span><h3>{{ request.title }}</h3><p>{{ request.memoNumber }} · {{ dateTime(request.createdAt) }}</p></div><div class="participant-shipment__actions"><button class="crm-button" type="button" @click="printMemo(request.id)"><FileText :size="16" />Открыть служебку</button><button v-if="canWrite" class="crm-button" type="button" :disabled="busy" @click="pickAttachment('SIGNED_MEMO',request.id)"><Upload :size="16"/>Подписанная служебка</button></div></header>
              <div class="participant-shipment__flow"><span :class="{ done: true }">Записка создана</span><i /><span :class="{ done: request.status === 'SENT_TO_WAREHOUSE' }">Подпись</span><i /><span :class="{ done: request.order }">Склад</span></div>
              <div v-if="request.order" class="participant-shipment__order"><Package :size="19" /><div><strong>{{ request.order.orderNumber }}</strong><p v-for="item in request.order.items" :key="`${item.productName}-${item.variantName}`">{{ item.productName }} · {{ item.variantName }} — {{ item.quantity }} шт.</p><small>Склад: {{ statusLabels[request.order.warehouseExecution?.status] || request.order.warehouseExecution?.status || statusLabels[request.order.status] || request.order.status }}</small><small v-if="request.order.trackingNumber">СДЭК / трек: {{ request.order.trackingNumber }}</small><small v-else>Трек и квитанция ожидаются от склада.</small><small v-if="request.order.warehouseExecution?.documentNumber">Складской документ: {{ request.order.warehouseExecution.documentNumber }}</small></div><NuxtLink class="crm-button" :to="`/crm/fulfillment?order=${request.order.id}`">Монитор склада<ArrowUpRight :size="15" /></NuxtLink></div>
              <p v-else class="participant-hint">Ожидает подписи {{ signerName }}. Товары ещё не зарезервированы.</p>
              <div class="participant-shipment__files"><button v-for="file in requestAttachments(request.id,'SIGNED_MEMO')" :key="file.id" class="crm-button" type="button" @click="downloadAttachment(file)"><Paperclip :size="14"/>{{ file.fileName }}</button><div v-if="request.order" class="participant-shipment__receipt"><button v-if="canWrite" class="crm-button" type="button" :disabled="busy" @click="pickAttachment('CDEK_RECEIPT',request.id)"><Upload :size="15"/>Квитанция СДЭК</button><button v-for="file in requestAttachments(request.id,'CDEK_RECEIPT')" :key="file.id" class="crm-button" type="button" @click="downloadAttachment(file)"><Paperclip :size="14"/>{{ file.fileName }}</button></div></div>
            </article>
            <article v-for="gift in data.shipments" :key="gift.id" class="participant-shipment"><header><div><span class="participant-status" data-status="SENT_TO_WAREHOUSE">Подарочный заказ</span><h3>{{ gift.order.orderNumber }}</h3><p>{{ dateTime(gift.createdAt) }}</p></div><NuxtLink class="crm-button" :to="`/crm/fulfillment?order=${gift.order.id}`">Монитор склада<ArrowUpRight :size="15" /></NuxtLink></header><div class="participant-shipment__order"><Gift :size="19" /><div><p v-for="item in gift.order.items" :key="item.id">{{ item.productName }} · {{ item.variantName }} — {{ item.quantity }} шт.</p><small v-if="gift.order.trackingNumber">Трек: {{ gift.order.trackingNumber }}</small><small v-else>Трек и квитанция ожидаются от склада.</small></div></div></article>
          </template>

          <template v-else>
            <section class="participant-section-heading"><div><p>Закрывающие документы</p><h3>Акты и счета</h3></div></section>
            <div class="participant-capabilities"><span :data-enabled="data.capabilities.canCreateAct">Акт: {{ data.capabilities.canCreateAct ? 'доступен' : 'не предусмотрен форматом' }}</span><span :data-enabled="data.capabilities.canCreateInvoice">Счёт: {{ data.capabilities.canCreateInvoice ? 'доступен' : 'не формируется' }}</span></div>
            <form v-if="canWrite && (data.capabilities.canCreateAct || data.capabilities.canCreateInvoice)" class="participant-closing-form" @submit.prevent="createClosing"><label>Документ<select v-model="closing.documentType" class="crm-input"><option v-if="data.capabilities.canCreateAct" value="SERVICE_ACT">Акт</option><option v-if="data.capabilities.canCreateInvoice" value="INVOICE">Счёт</option></select></label><label>Период<input v-model="closing.month" class="crm-input" type="month" required /></label><label>Сторона SARKISIAN<select v-model="closing.entityId" class="crm-input" required><option v-for="entity in data.entities" :key="entity.id" :value="entity.id">{{ entity.legalName }}</option></select></label><label v-if="closing.documentType === 'INVOICE'">Сумма, ₽<input v-model.number="closing.amount" class="crm-input" type="number" min="0.01" step="0.01" required /></label><button class="crm-button crm-button--primary" type="submit" :disabled="busy || !data.legalProfile"><FileText :size="16" />Сформировать</button></form>
            <p v-if="!data.legalProfile" class="participant-hint">Для документов участнику нужно заполнить реквизиты исполнителя в личном кабинете.</p><p v-else class="participant-hint">Акт формируется только если все материалы за месяц присланы или опубликованы. Акт и счёт автоматически создают задачу бухгалтеру. После проверки менеджер принимает акт или отклоняет его с комментарием.</p>
            <div v-if="!closingDocuments.length" class="participant-empty">Закрывающих документов пока нет.</div><article v-for="doc in closingDocuments" :key="doc.id" class="participant-document participant-document--closing"><span class="participant-document__icon"><FileCheck2 :size="19" /></span><div><strong>{{ doc.title }}</strong><small>{{ documentLabels[doc.documentType] }} · {{ date(doc.createdAt) }}</small><span class="participant-status" :data-status="doc.status">{{ statusLabels[doc.status]||doc.status }}</span></div><div class="participant-document__actions"><button class="crm-button" type="button" @click="downloadDocument(doc)"><Download :size="16" />Скачать</button><template v-if="canWrite&&doc.documentType==='SERVICE_ACT'&&doc.status==='DRAFT_LEGAL_REVIEW'"><button class="crm-button crm-button--primary" type="button" :disabled="busy" @click="reviewDocument(doc,'APPROVED')"><Check :size="15"/>Принять</button><button class="crm-button" type="button" :disabled="busy" @click="reviewDocument(doc,'REJECTED')"><X :size="15"/>Отклонить</button></template></div></article>
          </template>
        </div>
      </section>

      <aside class="participant-side">
        <section class="participant-activity crm-surface">
          <header class="participant-activity__header"><span class="participant-side__icon"><ListTodo :size="19" /></span><div><h3>Активность</h3><p>Комментарии и задачи по автору</p></div></header>
          <nav class="participant-activity__tabs" role="tablist" aria-label="Разделы активности" @keydown="activityKeydown">
            <button id="participant-activity-comments-tab" class="crm-button crm-card-action participant-activity__tab" :class="{ active: activityTab === 'comments' }" type="button" role="tab" aria-controls="participant-activity-comments-panel" :aria-selected="activityTab === 'comments'" :tabindex="activityTab === 'comments' ? 0 : -1" @click="activityTab = 'comments'"><MessageSquare :size="16" /><span>Комментарии</span><small>{{ data.comments.length }}</small></button>
            <button id="participant-activity-tasks-tab" class="crm-button crm-card-action participant-activity__tab" :class="{ active: activityTab === 'tasks' }" type="button" role="tab" aria-controls="participant-activity-tasks-panel" :aria-selected="activityTab === 'tasks'" :tabindex="activityTab === 'tasks' ? 0 : -1" @click="activityTab = 'tasks'"><Clock3 :size="16" /><span>Задачи</span><small>{{ data.tasks.length }}</small></button>
          </nav>
          <div v-show="activityTab === 'comments'" id="participant-activity-comments-panel" class="participant-comments" role="tabpanel" aria-labelledby="participant-activity-comments-tab">
            <div class="participant-comments__list">
              <div v-if="!data.comments.length" class="participant-side__empty"><MessageSquare :size="20" /><strong>Комментариев пока нет</strong><span>Здесь появится рабочая переписка.</span></div>
              <article v-for="entry in data.comments" :key="entry.id"><strong>{{ entry.actorName }}</strong><time>{{ dateTime(entry.createdAt) }}</time><p>{{ entry.payload.body }}</p></article>
            </div>
            <form v-if="canWrite" class="participant-comment-form" @submit.prevent="addComment">
              <label>Новый комментарий<textarea v-model="comment" class="crm-input" rows="3" maxlength="3000" required aria-label="Комментарий участнику" placeholder="Напишите заметку по участнику…" /></label>
              <footer><small>{{ comment.length }} / 3000</small><button class="crm-button" type="submit" :disabled="busy || !comment.trim()"><Send :size="15" />Отправить</button></footer>
            </form>
          </div>
          <div v-show="activityTab === 'tasks'" id="participant-activity-tasks-panel" class="participant-tasks" role="tabpanel" aria-labelledby="participant-activity-tasks-tab">
            <div class="participant-tasks__list">
              <div v-if="!data.tasks.length" class="participant-side__empty"><Clock3 :size="20" /><strong>Связанных задач нет</strong><span>Создайте первую задачу ниже.</span></div>
              <NuxtLink v-for="task in data.tasks" :key="task.id" :to="`/crm/tasks?task=${task.id}`"><span class="participant-status" :data-status="task.status">{{ statusLabels[task.status] || task.status }}</span><strong>{{ task.title }}</strong><small>{{ person(task.assignedTo) }}<template v-if="task.dueDate"> · до {{ date(task.dueDate) }}</template></small></NuxtLink>
            </div>
            <form v-if="canWrite" class="participant-task-form" @submit.prevent="addTask">
              <div class="participant-task-form__heading"><strong>Новая задача</strong><Plus :size="16" /></div>
              <label>Название<input v-model="taskDraft.title" class="crm-input" required minlength="2" maxlength="200" aria-label="Название новой задачи" placeholder="Что нужно сделать?" /></label>
              <label>Описание<textarea v-model="taskDraft.description" class="crm-input" rows="2" maxlength="5000" aria-label="Описание новой задачи" placeholder="Детали, ссылки или ожидаемый результат" /></label>
              <label>Ответственный<select v-model="taskDraft.assignedToId" class="crm-input" required aria-label="Ответственный"><option v-for="member in data.team" :key="member.id" :value="member.id">{{ person(member) }}</option></select></label>
              <div class="participant-task-form__row"><label>Срок<input v-model="taskDraft.dueDate" class="crm-input" type="date" aria-label="Срок" /></label><label>Приоритет<select v-model="taskDraft.priority" class="crm-input" aria-label="Приоритет"><option value="LOW">Низкий</option><option value="MEDIUM">Обычный</option><option value="HIGH">Высокий</option><option value="CRITICAL">Критический</option></select></label></div>
              <button class="crm-button crm-button--primary participant-wide" type="submit" :disabled="busy"><Plus :size="15" />Создать задачу</button>
            </form>
          </div>
        </section>
        <div v-show="profileExpanded" class="participant-side__access">
          <section class="participant-access crm-surface">
            <header><KeyRound :size="18" /><div><h3>Доступ в кабинет</h3><p>Логин и ссылка для входа</p></div></header>
            <div class="participant-access__login"><span>Логин</span><strong>{{ data.participant.user.email }}</strong><small>Меняется в поле Email профиля.</small></div>
            <button class="crm-button participant-wide" type="button" @click="copyBloggerOfficeLink"><Link2 :size="15" />Скопировать ссылку</button>
            <form v-if="canManageAccess" class="participant-access__password" @submit.prevent="setPassword">
              <label>Новый пароль<div class="participant-password"><input v-model="passwordDraft.password" class="crm-input" :type="showPassword ? 'text' : 'password'" minlength="10" maxlength="72" autocomplete="new-password" required placeholder="10+ знаков, буквы и цифры" /><button type="button" :aria-label="showPassword ? 'Скрыть пароль' : 'Показать пароль'" @click="showPassword = !showPassword"><EyeOff v-if="showPassword" :size="15" /><Eye v-else :size="15" /></button></div></label>
              <label>Повторите пароль<input v-model="passwordDraft.confirmation" class="crm-input" :type="showPassword ? 'text' : 'password'" minlength="10" maxlength="72" autocomplete="new-password" required placeholder="Ещё раз" /></label>
              <small>Старые сессии завершатся. Пароль не показывается.</small>
              <button class="crm-button crm-button--primary participant-wide" type="submit" :disabled="busy || !passwordDraft.password || !passwordDraft.confirmation"><KeyRound :size="15" />Сохранить пароль</button>
            </form>
          </section>
          <section v-if="canWrite || canPay" class="participant-admin-actions crm-surface">
            <header><ShieldCheck :size="18" /><div><h3>Участие и выплаты</h3><p>Настройки автора</p></div></header>
            <button v-if="canWrite" class="crm-button crm-card-action participant-setting-action" type="button" @click="emit('settings', participantId)"><span>Условия участия<small>Статус, процент, примечание</small></span><ChevronRight :size="15" /></button>
            <button v-if="canPay" class="crm-button crm-card-action participant-setting-action" type="button" @click="emit('verification', participantId)"><span>Проверка выплат<small>Получатель и документы</small></span><ChevronRight :size="15" /></button>
          </section>
        </div>
      </aside>
    </div>
  </section>
</template>
