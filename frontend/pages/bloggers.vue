<script setup lang="ts">
import { ArrowLeft, ArrowRight, CalendarDays, Camera, Check, ChevronLeft, ChevronRight, Download, Eye, EyeOff, FileCheck2, FileText, LockKeyhole, LogOut, Plus, RefreshCw, Send, UserRound, Video } from '@lucide/vue';

const config = useRuntimeConfig(), route = useRoute(), router = useRouter();
const { user, authReady, loadMe, login, logout, authHeaders } = useStorefront();
const loading = ref(true), busy = ref(''), error = ref(''), notice = ref('');
const me = ref<any>(null), workspace = ref<any>(null);
const tab = ref<'calendar' | 'documents'>(route.query.tab === 'documents' ? 'documents' : 'calendar');
const authMode = ref<'login' | 'reset'>('login'), showPassword = ref(false), resetSent = ref(false);
const form = reactive({ email: '', password: '' });
const calendarMonth = ref(new Date().toISOString().slice(0, 7)), selectedContentId = ref('');
const contentDraft = reactive({ title: '', dueDate: new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10) });
const statusLabels: Record<string, string> = { PENDING: 'Ожидается материал', SUBMITTED: 'Материал прислан', PUBLISHED: 'Опубликовано' };
const categoryLabels: Record<string, string> = { SIGNED_CONTRACT: 'Подписанный договор', SIGNED_MEMO: 'Подписанная служебная записка', CDEK_RECEIPT: 'Квитанция СДЭК' };
const participant = computed(() => me.value?.participant || null);
const content = computed(() => workspace.value?.content || []);
const documents = computed(() => workspace.value?.documents || []);
const attachments = computed(() => workspace.value?.attachments || []);
const selectedContent = computed(() => content.value.find((row: any) => row.id === selectedContentId.value) || null);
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
const initials = computed(() => displayName.value.split(/\s+/).filter(Boolean).slice(0, 2).map((part: string) => part[0]?.toUpperCase()).join(''));
const avatarUrl = computed(() => {
  if (!user.value?.avatarUrl) return '';
  try { const base = new URL(String(config.public.apiBase), String(config.public.siteUrl)), url = new URL(user.value.avatarUrl, base); return ['http:', 'https:'].includes(url.protocol) ? url.href : ''; } catch { return ''; }
});
useHead({ title: 'Кабинет блогера — SARKISIAN', meta: [{ name: 'robots', content: 'noindex,nofollow' }, { name: 'referrer', content: 'no-referrer' }] });
function api(path: string, options: any = {}) { return $fetch<any>(`/partners/${path}`, { baseURL: config.public.apiBase, headers: authHeaders.value, timeout: 20000, ...options }); }
function message(exception: any) { return Array.isArray(exception?.data?.message) ? exception.data.message.join(' · ') : exception?.data?.message || 'Не удалось выполнить действие. Повторите запрос.'; }
const date = (value?: string) => value ? new Date(value).toLocaleDateString('ru-RU') : '—';
const dateTime = (value?: string) => value ? new Date(value).toLocaleString('ru-RU', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
async function load() {
  if (!user.value) { loading.value = false; return; }
  loading.value = true; error.value = '';
  try {
    me.value = await api('me/BLOGGER');
    workspace.value = ['ACTIVE', 'PENDING'].includes(participant.value?.status) ? await api('documents/BLOGGER') : null;
    if (!content.value.some((row: any) => row.id === selectedContentId.value)) selectedContentId.value = content.value.find((row: any) => row.status === 'PENDING')?.id || content.value[0]?.id || '';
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
  try { await callback(); workspace.value = await api('documents/BLOGGER'); notice.value = success; if (!content.value.some((row: any) => row.id === selectedContentId.value)) selectedContentId.value = content.value[0]?.id || ''; return true; }
  catch (exception) { error.value = message(exception); return false; }
  finally { busy.value = ''; }
}
async function addContent() {
  const title = contentDraft.title.trim();
  const ok = await action('content', () => api('content', { method: 'POST', body: { title, dueDate: contentDraft.dueDate } }), 'Материал добавлен в календарь');
  if (ok) contentDraft.title = '';
}
function submitContent(item: any) { return action(item.id, () => api(`content/${item.id}/submit`, { method: 'POST' }), 'Менеджер увидит, что видео прислано'); }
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
function signOut() { logout(); me.value = null; workspace.value = null; selectedContentId.value = ''; form.password = ''; authMode.value = 'login'; loading.value = false; error.value = ''; notice.value = ''; }
watch(tab, value => { if (import.meta.client) router.replace({ query: value === 'documents' ? { tab: 'documents' } : {} }); });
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
        <nav class="blogger-office__tabs" aria-label="Разделы кабинета"><button type="button" :aria-pressed="tab === 'calendar'" :class="{ active: tab === 'calendar' }" @click="tab = 'calendar'"><CalendarDays :size="17" />Календарь<span>{{ content.length }}</span></button><button type="button" :aria-pressed="tab === 'documents'" :class="{ active: tab === 'documents' }" @click="tab = 'documents'"><FileText :size="17" />Документы<span>{{ documents.length + attachments.length }}</span></button></nav>

        <template v-if="tab === 'calendar'">
          <form v-if="participant.status === 'ACTIVE'" class="blogger-panel blogger-content-form" @submit.prevent="addContent"><label>Новый материал<input v-model="contentDraft.title" required minlength="2" maxlength="240" placeholder="Например, обзор новой коллекции" /></label><label>Дата сдачи<input v-model="contentDraft.dueDate" type="date" required /></label><button class="blogger-button blogger-button--primary" type="submit" :disabled="!!busy"><Plus :size="16" />Добавить</button></form>
          <div class="blogger-calendar-layout">
            <section class="blogger-panel blogger-calendar-panel">
              <header><div><h2>Контентный календарь</h2><p>Получено {{ monthDone }} из {{ monthContent.length }} за {{ monthLabel }}</p></div><div class="blogger-calendar-nav"><button class="blogger-button blogger-button--icon" type="button" aria-label="Предыдущий месяц" @click="shiftMonth(-1)"><ChevronLeft :size="17" /></button><button class="blogger-button" type="button" @click="calendarMonth = new Date().toISOString().slice(0, 7)">Сегодня</button><button class="blogger-button blogger-button--icon" type="button" aria-label="Следующий месяц" @click="shiftMonth(1)"><ChevronRight :size="17" /></button></div></header>
              <div class="blogger-calendar" aria-label="Календарь материалов"><span v-for="weekday in ['Пн','Вт','Ср','Чт','Пт','Сб','Вс']" :key="weekday" class="blogger-calendar__weekday">{{ weekday }}</span><template v-for="(cell,index) in calendarCells" :key="cell?.key || `empty-${index}`"><span v-if="!cell" class="blogger-calendar__empty" /><div v-else class="blogger-calendar__day"><time>{{ cell.day }}</time><button v-for="item in cell.items" :key="item.id" type="button" class="blogger-calendar__item" :data-status="item.status" :class="{ selected: selectedContentId === item.id }" @click="selectedContentId = item.id"><span>{{ item.title }}</span><small>{{ statusLabels[item.status] }}</small></button></div></template></div>
            </section>
            <aside class="blogger-office__calendar-side">
              <section v-if="selectedContent" class="blogger-panel blogger-selected-content"><p class="blogger-kicker">Выбранный материал</p><h2>{{ selectedContent.title }}</h2><dl><div><dt>Дата сдачи</dt><dd>{{ date(selectedContent.dueDate) }}</dd></div><div><dt>Статус</dt><dd>{{ statusLabels[selectedContent.status] }}</dd></div><div v-if="selectedContent.submittedAt"><dt>Отправлено</dt><dd>{{ dateTime(selectedContent.submittedAt) }}</dd></div><div v-if="selectedContent.movedFromDate"><dt>Перенесено</dt><dd>с {{ date(selectedContent.movedFromDate) }}</dd></div></dl><button v-if="selectedContent.status === 'PENDING' && participant.status === 'ACTIVE'" class="blogger-button blogger-button--primary" type="button" :disabled="!!busy" @click="submitContent(selectedContent)"><Camera :size="16" />{{ busy === selectedContent.id ? 'Отправляем…' : 'Видео прислано' }}</button><a v-if="selectedContent.publishedUrl" class="blogger-button" :href="selectedContent.publishedUrl" target="_blank" rel="noopener noreferrer">Открыть публикацию<ArrowRight :size="15" /></a></section>
              <section class="blogger-panel blogger-upcoming"><header><h2>Ближайшие материалы</h2><span>{{ upcoming.length }}</span></header><p v-if="!upcoming.length" class="blogger-empty">Добавьте первый материал в календарь.</p><button v-for="item in upcoming" :key="item.id" type="button" :class="{ active: selectedContentId === item.id }" @click="selectedContentId = item.id"><span><strong>{{ item.title }}</strong><small>{{ date(item.dueDate) }} · {{ statusLabels[item.status] }}</small></span><ArrowRight :size="14" /></button></section>
            </aside>
          </div>
        </template>

        <template v-else>
          <section class="blogger-panel blogger-documents"><header><div><h2>Документы</h2><p>Скачивайте договоры, акты и подписанные файлы.</p></div><span>{{ documents.length + attachments.length }}</span></header>
            <div v-if="!documents.length && !attachments.length" class="blogger-empty"><FileText :size="26" /><h3>Документов пока нет</h3><p>Файлы появятся после формирования или загрузки менеджером.</p></div>
            <article v-for="doc in documents" :key="doc.id" class="blogger-document"><span class="blogger-document__icon"><FileText :size="20" /></span><div><strong>{{ doc.title }}</strong><small>{{ doc.entity.legalName }} · {{ date(doc.createdAt) }}</small><span>{{ doc.status === 'SIGNED' ? 'Подписан' : 'Черновик для проверки' }}</span></div><button class="blogger-button" type="button" :disabled="!!busy" @click="download(`/partners/documents/download/${doc.id}`, doc.fileName, `doc-${doc.id}`)"><Download :size="16" />Скачать .doc</button></article>
            <article v-for="file in attachments" :key="file.id" class="blogger-document"><span class="blogger-document__icon blogger-document__icon--signed"><FileCheck2 :size="20" /></span><div><strong>{{ file.fileName }}</strong><small>{{ categoryLabels[file.category] || 'Подписанный документ' }} · {{ date(file.createdAt) }}</small><span>Загружено менеджером</span></div><button class="blogger-button" type="button" :disabled="!!busy" @click="download(`/partners/attachments/${file.id}/download`, file.fileName, `attachment-${file.id}`)"><Download :size="16" />Скачать</button></article>
          </section>
        </template>
      </main>
    </template>
  </div>
</template>
