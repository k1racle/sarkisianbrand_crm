<script setup lang="ts">
import { ArrowLeft, ArrowRight, CalendarDays, Check, ChevronLeft, ChevronRight, Download, Eye, EyeOff, FileCheck2, FileText, Link2, LockKeyhole, LogOut, MessageSquare, Package, Plus, RefreshCw, Save, Send, Upload, UserRound, Video } from '@lucide/vue';

type Tab = 'calendar' | 'documents' | 'shipments' | 'profile';
const config = useRuntimeConfig(), route = useRoute(), router = useRouter();
const { user, authReady, loadMe, login, logout, authHeaders } = useStorefront();
const loading = ref(true), busy = ref(''), error = ref(''), notice = ref('');
const me = ref<any>(null), workspace = ref<any>(null), profile = ref<any>(null);
const tab = ref<Tab>(['calendar', 'documents', 'shipments', 'profile'].includes(String(route.query.tab)) ? String(route.query.tab) as Tab : 'calendar');
const authMode = ref<'login' | 'reset'>('login'), showPassword = ref(false), resetSent = ref(false);
const form = reactive({ email: '', password: '' });
const profileDraft = reactive<any>({ displayName: '', phone: '', shippingAddress: '', description: '', channels: [] });
const channelDraft = reactive({ platform: 'INSTAGRAM', url: '' });
const calendarMonth = ref(new Date().toISOString().slice(0, 7)), selectedContentId = ref('');
const contentDraft = reactive({ title: '', dueDate: new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10), platforms: [] as string[] });
const submissionUrl = ref(''), videoFile = ref<File | null>(null), contentComment = ref('');
const videoInput = ref<HTMLInputElement | null>(null);
const statusLabels: Record<string, string> = { PENDING: 'Ожидается материал', SUBMITTED: 'Материал на проверке', PUBLISHED: 'Опубликовано', NEW: 'Новый', CONFIRMED: 'Подтверждён', ASSEMBLING: 'Собирается', SHIPPED: 'Отправлен', DELIVERED: 'Доставлен', CANCELLED: 'Отменён' };
const categoryLabels: Record<string, string> = { SIGNED_CONTRACT: 'Подписанный договор', SIGNED_MEMO: 'Подписанная служебная записка', CDEK_RECEIPT: 'Квитанция СДЭК' };
const platformLabels: Record<string, string> = { INSTAGRAM: 'Instagram', YOUTUBE: 'YouTube', TELEGRAM: 'Telegram', VK: 'VK', MAX: 'MAX' };
const platformIcon = (platform: string) => platform === 'MAX' ? '/blogger-platforms/max.png' : `/blogger-platforms/${platform.toLowerCase()}.svg`;
const participant = computed(() => me.value?.participant || null);
const content = computed(() => workspace.value?.content || []);
const documents = computed(() => workspace.value?.documents || []);
const attachments = computed(() => (workspace.value?.attachments || []).filter((file: any) => file.category !== 'UGC_VIDEO'));
const shipments = computed(() => workspace.value?.shipments || []);
const selectedContent = computed(() => content.value.find((row: any) => row.id === selectedContentId.value) || null);
const selectedComments = computed(() => (workspace.value?.contentComments || []).filter((entry: any) => entry.payload?.contentId === selectedContentId.value));
const selectedVideos = computed(() => (workspace.value?.attachments || []).filter((file: any) => file.category === 'UGC_VIDEO' && file.requestId === selectedContentId.value));
const verifiedChannels = computed(() => (profile.value?.channels || []).filter((channel: any) => channel.verified));
const verifiedPlatforms = computed(() => [...new Set(verifiedChannels.value.map((channel: any) => channel.platform))] as string[]);
const upcoming = computed(() => content.value.filter((row: any) => row.status !== 'PUBLISHED').slice(0, 6));
const monthContent = computed(() => content.value.filter((row: any) => String(row.dueDate).slice(0, 7) === calendarMonth.value));
const monthDone = computed(() => monthContent.value.filter((row: any) => row.status !== 'PENDING').length);
const monthLabel = computed(() => new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' }).format(new Date(`${calendarMonth.value}-01T00:00:00`)));
const calendarCells = computed(() => {
  const [year, month] = calendarMonth.value.split('-').map(Number), count = new Date(year, month, 0).getDate();
  const offset = (new Date(year, month - 1, 1).getDay() + 6) % 7, cells: any[] = Array.from({ length: offset }, () => null);
  for (let dayNumber = 1; dayNumber <= count; dayNumber++) {
    const key = `${calendarMonth.value}-${String(dayNumber).padStart(2, '0')}`;
    cells.push({ day: dayNumber, key, items: content.value.filter((row: any) => String(row.dueDate).slice(0, 10) === key) });
  }
  return cells;
});
const displayName = computed(() => participant.value?.displayName || [user.value?.firstName, user.value?.lastName].filter(Boolean).join(' ') || user.value?.email || 'Блогер');
const avatarUrl = computed(() => {
  if (!user.value?.avatarUrl) return '';
  try { const base = new URL(String(config.public.apiBase), String(config.public.siteUrl)), url = new URL(user.value.avatarUrl, base); return ['http:', 'https:'].includes(url.protocol) ? url.href : ''; } catch { return ''; }
});
useHead({ title: 'Кабинет блогера — SARKISIAN', meta: [{ name: 'robots', content: 'noindex,nofollow' }, { name: 'referrer', content: 'no-referrer' }] });
function api(path: string, options: any = {}) { return $fetch<any>(`/partners/${path}`, { baseURL: config.public.apiBase, headers: authHeaders.value, timeout: 60000, ...options }); }
function message(exception: any) { return Array.isArray(exception?.data?.message) ? exception.data.message.join(' · ') : exception?.data?.message || 'Не удалось выполнить действие. Повторите запрос.'; }
const date = (value?: string) => value ? new Date(value).toLocaleDateString('ru-RU') : '—';
const dateTime = (value?: string) => value ? new Date(value).toLocaleString('ru-RU', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
function syncProfile() { Object.assign(profileDraft, { displayName: profile.value?.displayName || '', phone: profile.value?.phone || '', shippingAddress: profile.value?.shippingAddress || '', description: profile.value?.description || '', channels: (profile.value?.channels || []).map((channel: any) => ({ ...channel })) }); }
function selectContent(item: any) { selectedContentId.value = item.id; submissionUrl.value = item.publishedUrl || ''; videoFile.value = null; contentComment.value = ''; if (videoInput.value) videoInput.value.value = ''; }
async function load() {
  if (!user.value) { loading.value = false; return; }
  loading.value = true; error.value = '';
  try {
    me.value = await api('me/BLOGGER');
    if (['ACTIVE', 'PENDING'].includes(participant.value?.status)) [workspace.value, profile.value] = await Promise.all([api('documents/BLOGGER'), api('me/profile')]);
    syncProfile();
    if (!content.value.some((row: any) => row.id === selectedContentId.value)) {
      const item = content.value.find((row: any) => row.status === 'PENDING') || content.value[0];
      if (item) selectContent(item);
    }
    if (!contentDraft.platforms.length && verifiedPlatforms.value.length) contentDraft.platforms = [verifiedPlatforms.value[0]];
  } catch (exception) { error.value = message(exception); }
  finally { loading.value = false; }
}
async function submitLogin() {
  busy.value = 'auth'; error.value = ''; notice.value = '';
  try { await login(form.email.trim(), form.password); form.password = ''; await load(); }
  catch (exception) { error.value = message(exception); }
  finally { busy.value = ''; }
}
async function requestReset() {
  busy.value = 'reset'; error.value = ''; notice.value = ''; resetSent.value = false;
  try { const result = await $fetch<any>('/auth/password-reset/request', { baseURL: config.public.apiBase, method: 'POST', body: { email: form.email.trim() } }); notice.value = result.message; resetSent.value = true; }
  catch (exception) { error.value = message(exception); }
  finally { busy.value = ''; }
}
async function action(key: string, callback: () => Promise<any>, success: string) {
  if (busy.value) return false;
  busy.value = key; error.value = ''; notice.value = '';
  try { await callback(); [workspace.value, profile.value] = await Promise.all([api('documents/BLOGGER'), api('me/profile')]); syncProfile(); notice.value = success; return true; }
  catch (exception) { error.value = message(exception); return false; }
  finally { busy.value = ''; }
}
async function addContent() {
  const ok = await action('content', () => api('content', { method: 'POST', body: contentDraft }), 'Материал добавлен в календарь');
  if (ok) contentDraft.title = '';
}
function chooseVideo(event: Event) {
  const input = event.target as HTMLInputElement, file = input.files?.[0] || null;
  if (file && file.size > 200 * 1024 * 1024) { error.value = 'Размер видео не должен превышать 200 МБ.'; input.value = ''; videoFile.value = null; return; }
  videoFile.value = file; error.value = '';
}
async function submitContent(item: any) {
  const ok = await action('submit', async () => {
    if (videoFile.value) { const body = new FormData(); body.append('file', videoFile.value); await api(`content/${item.id}/video`, { method: 'POST', body, timeout: 120000 }); }
    await api(`content/${item.id}/submit`, { method: 'POST', body: { publishedUrl: submissionUrl.value.trim() } });
  }, 'Материал отправлен менеджеру на проверку');
  if (ok) { videoFile.value = null; if (videoInput.value) videoInput.value.value = ''; }
}
async function addContentComment() {
  const ok = await action('comment', () => api(`content/${selectedContentId.value}/comments`, { method: 'POST', body: { body: contentComment.value.trim() } }), 'Комментарий добавлен');
  if (ok) contentComment.value = '';
}
function addChannel() { if (channelDraft.url.trim()) { profileDraft.channels.push({ ...channelDraft, url: channelDraft.url.trim() }); channelDraft.url = ''; } }
async function saveProfile() {
  await action('profile', () => api('me/profile', { method: 'PATCH', body: { ...profileDraft, channels: profileDraft.channels.map((channel: any) => ({ platform: channel.platform, url: channel.url })) } }), 'Данные сохранены. Новые соцсети переданы менеджеру на проверку.');
}
function shiftMonth(offset: number) {
  const [year, month] = calendarMonth.value.split('-').map(Number), index = year * 12 + month - 1 + offset;
  calendarMonth.value = `${Math.floor(index / 12)}-${String(((index % 12) + 12) % 12 + 1).padStart(2, '0')}`;
}
async function download(path: string, fileName: string, key: string) {
  busy.value = key; error.value = '';
  try {
    const response = await fetch(`${config.public.apiBase}${path}`, { headers: authHeaders.value });
    if (!response.ok) throw new Error('download');
    const url = URL.createObjectURL(await response.blob()), anchor = document.createElement('a');
    anchor.href = url; anchor.download = fileName; document.body.appendChild(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(url);
  } catch { error.value = 'Не удалось скачать файл. Повторите попытку.'; }
  finally { busy.value = ''; }
}
function signOut() { logout(); me.value = null; workspace.value = null; profile.value = null; selectedContentId.value = ''; form.password = ''; authMode.value = 'login'; loading.value = false; error.value = ''; notice.value = ''; }
watch(tab, value => { if (import.meta.client) router.replace({ query: value === 'calendar' ? {} : { tab: value } }); });
onMounted(async () => { await loadMe(); await load(); });
</script>

<template>
  <div class="blogger-office">
    <main v-if="loading || !authReady" class="blogger-office__loading" role="status"><RefreshCw :size="24" /><span>Открываем кабинет блогера…</span></main>

    <main v-else-if="!user" class="blogger-auth">
      <section class="blogger-auth__card">
        <div class="blogger-auth__intro">
          <div class="blogger-brand"><span class="blogger-brand__mark">S</span><span>SARKISIAN<small>Кабинет блогера</small></span></div>
          <div><p class="blogger-kicker">Работа с брендом</p><h1>Материалы и документы в одном месте</h1><p>Добавляйте контент в календарь, отмечайте отправку видео и скачивайте документы без доступа к CRM.</p></div>
          <ul><li><CalendarDays :size="18" />Личный контентный календарь</li><li><Video :size="18" />Быстрая отметка об отправке видео</li><li><FileCheck2 :size="18" />Договоры и подписанные файлы</li></ul>
        </div>
        <div class="blogger-auth__form-wrap">
          <header><span class="blogger-auth__icon"><LockKeyhole :size="21" /></span><h2>{{ authMode === 'reset' ? 'Восстановить пароль' : 'Войти в кабинет' }}</h2><p>{{ authMode === 'reset' ? 'Отправим ссылку для смены пароля на ваш email.' : 'Используйте email и пароль от аккаунта SARKISIAN.' }}</p></header>
          <form v-if="authMode === 'login'" class="blogger-form" @submit.prevent="submitLogin">
            <label>Email<input v-model="form.email" type="email" autocomplete="email" required maxlength="254" placeholder="name@example.ru" /></label>
            <label>Пароль<div class="blogger-password"><input v-model="form.password" :type="showPassword ? 'text' : 'password'" autocomplete="current-password" required placeholder="Ваш пароль" /><button type="button" :aria-label="showPassword ? 'Скрыть пароль' : 'Показать пароль'" @click="showPassword = !showPassword"><EyeOff v-if="showPassword" :size="17" /><Eye v-else :size="17" /></button></div></label>
            <button class="blogger-link" type="button" @click="authMode = 'reset'; error = ''; notice = ''">Забыли пароль?</button>
            <p v-if="error" class="blogger-alert" role="alert">{{ error }}</p><p v-if="notice" class="blogger-notice" role="status">{{ notice }}</p>
            <button class="blogger-button blogger-button--primary" type="submit" :disabled="busy === 'auth'">{{ busy === 'auth' ? 'Входим…' : 'Войти' }}<ArrowRight :size="17" /></button>
          </form>
          <form v-else class="blogger-form" @submit.prevent="requestReset">
            <label>Email<input v-model="form.email" type="email" autocomplete="email" required maxlength="254" placeholder="name@example.ru" /></label>
            <p v-if="error" class="blogger-alert" role="alert">{{ error }}</p><p v-if="notice" class="blogger-notice" role="status">{{ notice }}</p>
            <button class="blogger-button blogger-button--primary" type="submit" :disabled="busy === 'reset'">{{ busy === 'reset' ? 'Отправляем…' : resetSent ? 'Отправить ещё раз' : 'Отправить ссылку' }}<Send :size="16" /></button>
            <button class="blogger-button" type="button" @click="authMode = 'login'; error = ''; notice = ''"><ArrowLeft :size="16" />Вернуться ко входу</button>
          </form>
        </div>
      </section>
    </main>

    <template v-else>
      <header class="blogger-office__header">
        <div class="blogger-brand"><span class="blogger-brand__mark">S</span><span>SARKISIAN<small>Кабинет блогера</small></span></div>
        <div class="blogger-office__account"><span class="blogger-office__avatar"><img v-if="avatarUrl" :src="avatarUrl" alt="" /><UserRound v-else :size="18" /></span><span><strong>{{ displayName }}</strong><small>{{ user.email }}</small></span><button class="blogger-button blogger-button--icon" type="button" aria-label="Выйти из кабинета" title="Выйти" @click="signOut"><LogOut :size="17" /></button></div>
      </header>

      <main v-if="!participant || !['ACTIVE', 'PENDING'].includes(participant.status)" class="blogger-office__main">
        <section class="blogger-access"><span class="blogger-auth__icon"><UserRound :size="22" /></span><h1>{{ participant?.status === 'SUSPENDED' ? 'Доступ приостановлен' : 'Кабинет ещё не подключен' }}</h1><p>{{ participant?.status === 'SUSPENDED' ? 'Материалы и документы сохранены. Обратитесь к менеджеру, чтобы восстановить доступ.' : participant?.status === 'INVITED' ? 'Примите приглашение в основном аккаунте SARKISIAN. После подтверждения заявки здесь появятся календарь и документы.' : 'Для этого аккаунта программа блогеров ещё не активна. Обратитесь к менеджеру или войдите в другой аккаунт.' }}</p><button class="blogger-button" type="button" @click="signOut">Войти в другой аккаунт</button></section>
      </main>

      <main v-else class="blogger-office__main">
        <section class="blogger-office__welcome"><div><p class="blogger-kicker">Рабочее пространство</p><h1>Здравствуйте, {{ displayName }}</h1><p>Планируйте материалы и скачивайте документы в личном кабинете.</p></div><button class="blogger-button" type="button" :disabled="loading" @click="load"><RefreshCw :size="16" />Обновить</button></section>
        <p v-if="participant.status === 'PENDING'" class="blogger-notice">Заявка находится на проверке. Календарь и документы доступны для просмотра; добавление и отправка материалов откроются после активации.</p>
        <p v-if="error" class="blogger-alert" role="alert">{{ error }}</p><p v-if="notice" class="blogger-notice" role="status">{{ notice }}</p>
        <nav class="blogger-office__tabs" aria-label="Разделы кабинета"><button type="button" :aria-pressed="tab === 'calendar'" :class="{ active: tab === 'calendar' }" @click="tab = 'calendar'"><CalendarDays :size="17" />Календарь<span>{{ content.length }}</span></button><button type="button" :aria-pressed="tab === 'documents'" :class="{ active: tab === 'documents' }" @click="tab = 'documents'"><FileText :size="17" />Документы<span>{{ documents.length + attachments.length }}</span></button><button type="button" :aria-pressed="tab === 'shipments'" :class="{ active: tab === 'shipments' }" @click="tab = 'shipments'"><Package :size="17" />Отправки<span>{{ shipments.length }}</span></button><button type="button" :aria-pressed="tab === 'profile'" :class="{ active: tab === 'profile' }" @click="tab = 'profile'"><UserRound :size="17" />Профиль</button></nav>

        <template v-if="tab === 'calendar'">
          <form v-if="participant.status === 'ACTIVE'" class="blogger-panel blogger-content-form" @submit.prevent="addContent">
            <div class="blogger-content-form__fields"><label>Новый материал<input v-model="contentDraft.title" required minlength="2" maxlength="240" placeholder="Например, обзор новой коллекции" /></label><label>Дата сдачи<input v-model="contentDraft.dueDate" type="date" required /></label></div>
            <fieldset class="blogger-platforms"><legend>Площадки для публикации</legend><label v-for="channel in verifiedChannels" :key="channel.id" :class="{ selected: contentDraft.platforms.includes(channel.platform) }"><input v-model="contentDraft.platforms" type="checkbox" :value="channel.platform" /><img :src="platformIcon(channel.platform)" alt="" /><span>{{ channel.label }}</span></label><p v-if="!verifiedChannels.length">Добавьте соцсеть в профиле и дождитесь её проверки менеджером.</p></fieldset>
            <button class="blogger-button blogger-button--primary" type="submit" :disabled="!!busy || !contentDraft.platforms.length"><Plus :size="16" />Добавить</button>
          </form>
          <div class="blogger-calendar-layout">
            <section class="blogger-panel blogger-calendar-panel">
              <header><div><h2>Контентный календарь</h2><p>Получено {{ monthDone }} из {{ monthContent.length }} за {{ monthLabel }}</p></div><div class="blogger-calendar-nav"><button class="blogger-button blogger-button--icon" type="button" aria-label="Предыдущий месяц" @click="shiftMonth(-1)"><ChevronLeft :size="17" /></button><button class="blogger-button" type="button" @click="calendarMonth = new Date().toISOString().slice(0, 7)">Сегодня</button><button class="blogger-button blogger-button--icon" type="button" aria-label="Следующий месяц" @click="shiftMonth(1)"><ChevronRight :size="17" /></button></div></header>
              <div class="blogger-calendar" aria-label="Календарь материалов"><span v-for="weekday in ['Пн','Вт','Ср','Чт','Пт','Сб','Вс']" :key="weekday" class="blogger-calendar__weekday">{{ weekday }}</span><template v-for="(cell,index) in calendarCells" :key="cell?.key || `empty-${index}`"><span v-if="!cell" class="blogger-calendar__empty" /><div v-else class="blogger-calendar__day"><time>{{ cell.day }}</time><button v-for="item in cell.items" :key="item.id" type="button" class="blogger-calendar__item" :data-status="item.status" :class="{ selected: selectedContentId === item.id }" @click="selectContent(item)"><span>{{ item.title }}</span><small class="blogger-post-platforms"><img v-for="platform in item.platforms" :key="platform" :src="platformIcon(platform)" :alt="platformLabels[platform]" :title="platformLabels[platform]" /><span>{{ statusLabels[item.status] }}</span></small></button></div></template></div>
            </section>
            <aside class="blogger-office__calendar-side">
              <section v-if="selectedContent" class="blogger-panel blogger-selected-content"><p class="blogger-kicker">Выбранный материал</p><h2>{{ selectedContent.title }}</h2><div class="blogger-selected-content__platforms"><span v-for="platform in selectedContent.platforms" :key="platform"><img :src="platformIcon(platform)" alt="" />{{ platformLabels[platform] }}</span></div><dl><div><dt>Дата сдачи</dt><dd>{{ date(selectedContent.dueDate) }}</dd></div><div><dt>Статус</dt><dd>{{ statusLabels[selectedContent.status] }}</dd></div><div v-if="selectedContent.submittedAt"><dt>Отправлено</dt><dd>{{ dateTime(selectedContent.submittedAt) }}</dd></div><div v-if="selectedContent.movedFromDate"><dt>Перенесено</dt><dd>с {{ date(selectedContent.movedFromDate) }}</dd></div></dl>
                <form v-if="selectedContent.status === 'PENDING' && participant.status === 'ACTIVE'" class="blogger-submission" @submit.prevent="submitContent(selectedContent)"><label>Ссылка на видео<div class="blogger-input-icon"><Link2 :size="15" /><input v-model="submissionUrl" type="url" maxlength="1000" placeholder="https://…" /></div></label><label class="blogger-file"><input ref="videoInput" type="file" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm" @change="chooseVideo" /><Upload :size="16" /><span>{{ videoFile?.name || 'Или прикрепить MP4, MOV, WebM' }}</span><small>до 200 МБ</small></label><button class="blogger-button blogger-button--primary" type="submit" :disabled="!!busy || (!submissionUrl.trim() && !videoFile && !selectedVideos.length)"><Send :size="16" />{{ busy === 'submit' ? 'Отправляем…' : 'Отправить на проверку' }}</button><small>Нужна ссылка на видео или файл. Можно добавить оба.</small></form>
                <div v-if="selectedVideos.length" class="blogger-video-list"><button v-for="file in selectedVideos" :key="file.id" class="blogger-button" type="button" :disabled="!!busy" @click="download(`/partners/attachments/${file.id}/download`, file.fileName, `video-${file.id}`)"><Video :size="15" /><span>{{ file.fileName }}</span><Download :size="14" /></button></div>
                <a v-if="selectedContent.publishedUrl" class="blogger-button" :href="selectedContent.publishedUrl" target="_blank" rel="noopener noreferrer">Открыть ссылку на видео<ArrowRight :size="15" /></a>
                <section class="blogger-post-comments"><h3><MessageSquare :size="15" />Обсуждение<span>{{ selectedComments.length }}</span></h3><p v-if="!selectedComments.length" class="blogger-empty">Комментариев к этому материалу пока нет.</p><article v-for="entry in selectedComments" :key="entry.id"><strong>{{ entry.actorName }}</strong><time>{{ dateTime(entry.createdAt) }}</time><p>{{ entry.payload.body }}</p></article><form v-if="participant.status === 'ACTIVE'" @submit.prevent="addContentComment"><textarea v-model="contentComment" rows="3" minlength="1" maxlength="3000" required placeholder="Написать менеджеру…" /><button class="blogger-button" type="submit" :disabled="!!busy || !contentComment.trim()"><Send :size="14" />Отправить</button></form></section>
              </section>
              <section class="blogger-panel blogger-upcoming"><header><h2>Ближайшие материалы</h2><span>{{ upcoming.length }}</span></header><p v-if="!upcoming.length" class="blogger-empty">Добавьте первый материал в календарь.</p><button v-for="item in upcoming" :key="item.id" type="button" :class="{ active: selectedContentId === item.id }" @click="selectContent(item)"><span><strong>{{ item.title }}</strong><small>{{ date(item.dueDate) }} · {{ statusLabels[item.status] }}</small></span><ArrowRight :size="14" /></button></section>
            </aside>
          </div>
        </template>

        <template v-else-if="tab === 'documents'">
          <section class="blogger-panel blogger-documents"><header><div><h2>Документы</h2><p>Скачивайте договоры, акты и подписанные файлы.</p></div><span>{{ documents.length + attachments.length }}</span></header>
            <div v-if="!documents.length && !attachments.length" class="blogger-empty"><FileText :size="26" /><h3>Документов пока нет</h3><p>Файлы появятся после формирования или загрузки менеджером.</p></div>
            <article v-for="doc in documents" :key="doc.id" class="blogger-document"><span class="blogger-document__icon"><FileText :size="20" /></span><div><strong>{{ doc.title }}</strong><small>{{ doc.entity.legalName }} · {{ date(doc.createdAt) }}</small><span>{{ doc.status === 'SIGNED' ? 'Подписан' : 'Черновик для проверки' }}</span></div><button class="blogger-button" type="button" :disabled="!!busy" @click="download(`/partners/documents/download/${doc.id}`, doc.fileName, `doc-${doc.id}`)"><Download :size="16" />Скачать .doc</button></article>
            <article v-for="file in attachments" :key="file.id" class="blogger-document"><span class="blogger-document__icon blogger-document__icon--signed"><FileCheck2 :size="20" /></span><div><strong>{{ file.fileName }}</strong><small>{{ categoryLabels[file.category] || 'Подписанный документ' }} · {{ date(file.createdAt) }}</small><span>Загружено менеджером</span></div><button class="blogger-button" type="button" :disabled="!!busy" @click="download(`/partners/attachments/${file.id}/download`, file.fileName, `attachment-${file.id}`)"><Download :size="16" />Скачать</button></article>
          </section>
        </template>

        <template v-else-if="tab === 'shipments'">
          <section class="blogger-panel blogger-documents"><header><div><h2>Товары для тестирования</h2><p>Состав отправок, статус и трек-номер.</p></div><span>{{ shipments.length }}</span></header><div v-if="!shipments.length" class="blogger-empty"><Package :size="26" /><h3>Отправок пока нет</h3><p>Здесь появятся товары, которые бренд отправил для съёмок и тестирования.</p></div><article v-for="gift in shipments" :key="gift.id" class="blogger-shipment"><header><div><strong>{{ gift.order.orderNumber }}</strong><small>{{ dateTime(gift.createdAt) }}</small></div><span>{{ statusLabels[gift.order.warehouseExecution?.status] || statusLabels[gift.order.status] || gift.order.status }}</span></header><ul><li v-for="item in gift.order.items" :key="`${item.productName}-${item.variantName}`"><span>{{ item.productName }}<small>{{ item.variantName }}</small></span><b>{{ item.quantity }} шт.</b></li></ul><p v-if="gift.order.trackingNumber"><Package :size="15" />Трек-номер: <strong>{{ gift.order.trackingNumber }}</strong></p><small v-else>Трек-номер появится после передачи заказа в доставку.</small></article></section>
        </template>

        <template v-else>
          <form class="blogger-panel blogger-profile-form" @submit.prevent="saveProfile"><header><div><h2>Мои данные</h2><p>Укажите актуальные контакты и адрес для отправки товаров.</p></div><UserRound :size="22" /></header><div class="blogger-profile-form__grid"><label>Имя и фамилия<input v-model="profileDraft.displayName" required maxlength="120" /></label><label>Телефон<input v-model="profileDraft.phone" maxlength="40" placeholder="+7…" /></label><label class="blogger-profile-form__wide">Адрес доставки<textarea v-model="profileDraft.shippingAddress" rows="3" maxlength="500" placeholder="Страна, город, улица, дом, пункт выдачи" /></label><label class="blogger-profile-form__wide">О себе<textarea v-model="profileDraft.description" rows="4" maxlength="2000" /></label></div>
            <section class="blogger-social-editor"><header><div><h3>Социальные сети</h3><p>Новые и изменённые ссылки станут доступны для публикаций после проверки менеджером.</p></div></header><article v-for="(channel, index) in profileDraft.channels" :key="`${channel.platform}-${index}`"><img :src="platformIcon(channel.platform)" alt="" /><span><strong>{{ platformLabels[channel.platform] }}</strong><input v-model="channel.url" type="url" required maxlength="500" :aria-label="`Ссылка ${platformLabels[channel.platform]}`" /><small :data-verified="channel.verified">{{ channel.verified ? 'Подтверждено менеджером' : 'Ожидает проверки менеджером' }}</small></span><button class="blogger-button blogger-button--icon" type="button" :aria-label="`Удалить ${platformLabels[channel.platform]}`" :disabled="['INSTAGRAM', 'TELEGRAM'].includes(channel.platform)" @click="profileDraft.channels.splice(index, 1)">×</button></article><div class="blogger-social-editor__add"><select v-model="channelDraft.platform" aria-label="Новая социальная сеть"><option v-for="(label, platform) in platformLabels" :key="platform" :value="platform">{{ label }}</option></select><input v-model="channelDraft.url" type="url" maxlength="500" placeholder="https://…" aria-label="Ссылка на новую социальную сеть" /><button class="blogger-button" type="button" :disabled="!channelDraft.url.trim()" @click="addChannel"><Plus :size="15" />Добавить</button></div></section>
            <button class="blogger-button blogger-button--primary" type="submit" :disabled="!!busy || !profile?.canEdit"><Save :size="16" />Сохранить данные</button>
          </form>
        </template>
      </main>
    </template>
  </div>
</template>
