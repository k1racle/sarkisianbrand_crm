<script setup lang="ts">
import { Bell, Camera, Check, Copy, Laptop, LoaderCircle, LockKeyhole, MapPin, ShieldCheck, Trash2, UserRound, X } from '@lucide/vue';
import { normalizeMediaImageUrl } from '~/shared/product-images';

const props = defineProps<{ mode: 'workspace' | 'b2b' }>();
const config = useRuntimeConfig();
const workspace = useWorkspaceSession();
const b2b = useB2BSession();
const { isOpen, closeProfile } = useUserProfilePanel();
const { copyText } = useContextMenu();
const tab = ref('profile');
const profileTabs = [['profile', 'Профиль'], ['security', 'Безопасность'], ['notifications', 'Уведомления']] as const;
const profile = ref<any>(null);
const loading = ref(false);
const saving = ref(false);
const notice = ref('');
const error = ref('');
const fileInput = ref<HTMLInputElement | null>(null);
const photoFailed = ref(false);
const basic = reactive({ city: '', country: 'RU', timezone: 'Europe/Moscow' });
const requested = reactive({ firstName: '', lastName: '', phone: '' });
const passwords = reactive({ currentPassword: '', newPassword: '', repeatPassword: '' });
const twoFactorSetup = ref<any>(null);
const twoFactorCode = ref('');
const recoveryCodes = ref<string[]>([]);
const twoFactorDisable = reactive({ password: '', code: '', recoveryMode: false });
const notifications = reactive({ email: true, push: true, chat: true });
const baseline = reactive({ basic: '', requested: '', notifications: '' });
const dirty = computed(() => Boolean(profile.value) && (JSON.stringify(basic) !== baseline.basic || JSON.stringify(requested) !== baseline.requested || JSON.stringify(notifications) !== baseline.notifications || Object.values(passwords).some(Boolean) || Boolean(twoFactorCode.value || twoFactorDisable.password || twoFactorDisable.code)));
const currentUserId = computed(() => props.mode === 'workspace' ? workspace.user.value?.id : b2b.user.value?.id);
let loadGeneration = 0;
const { panel, keyboard } = useCatalogDialog(computed(() => isOpen.value), tryClose);
const activeToken = computed(() => props.mode === 'workspace' ? workspace.token.value : b2b.token.value);
const currentSessionId = computed(() => {
  try { return JSON.parse(atob(activeToken.value.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sid || ''; }
  catch { return ''; }
});
const avatarUrl = computed(() => normalizeMediaImageUrl(profile.value?.avatarUrl, String(config.public.apiBase), String(config.public.siteUrl)));
watch(avatarUrl, () => { photoFailed.value = false; });
const displayName = computed(() => [profile.value?.firstName, profile.value?.lastName].filter(Boolean).join(' ') || 'Пользователь');
const headers = computed(() => ({ Authorization: `Bearer ${activeToken.value}` }));
const request = <T = any>(path: string, options: any = {}) => props.mode === 'b2b' ? b2b.request<T>(path, options) : workspace.request<T>(path, options);

function fill(data: any) {
  profile.value = data;
  Object.assign(basic, { city: data.city || '', country: data.country || 'RU', timezone: data.timezone || 'Europe/Moscow' });
  Object.assign(requested, { firstName: data.firstName || '', lastName: data.lastName || '', phone: data.phone || '' });
  Object.assign(notifications, { email: data.notificationPreferences?.email !== false, push: data.notificationPreferences?.push !== false, chat: data.notificationPreferences?.chat !== false });
  baseline.basic = JSON.stringify(basic); baseline.requested = JSON.stringify(requested); baseline.notifications = JSON.stringify(notifications);
  const session = props.mode === 'workspace' ? workspace : b2b;
  if (session.user.value) Object.assign(session.user.value, data);
  session.persist();
}

async function load(preserveDrafts = true) {
  if (!activeToken.value) return;
  const generation = ++loadGeneration, owner = currentUserId.value;
  const drafts = { basic: { ...basic }, requested: { ...requested }, notifications: { ...notifications } };
  const changed = Object.fromEntries(Object.entries(drafts).map(([key, value]) => [key, preserveDrafts && Boolean(profile.value) && JSON.stringify(value) !== baseline[key as keyof typeof baseline]]));
  if (!preserveDrafts) { profile.value = null; notice.value = ''; Object.assign(passwords, { currentPassword: '', newPassword: '', repeatPassword: '' }); }
  loading.value = true; error.value = '';
  try {
    const data = await request('/auth/profile', { baseURL: config.public.apiBase, headers: headers.value });
    if (generation !== loadGeneration || owner !== currentUserId.value || !isOpen.value) return;
    if (data.id && data.id !== owner) throw new Error('Не удалось проверить владельца профиля. Закройте профиль и откройте его снова.');
    fill(data);
    if (changed.basic) Object.assign(basic, drafts.basic);
    if (changed.requested) Object.assign(requested, drafts.requested);
    if (changed.notifications) Object.assign(notifications, drafts.notifications);
  }
  catch (exception: any) { if (generation === loadGeneration && owner === currentUserId.value) error.value = messageOf(exception); }
  finally { if (generation === loadGeneration) loading.value = false; }
}

async function saveBasic() {
  const payload = { ...basic };
  await act(async () => {
    await request('/auth/profile', { baseURL: config.public.apiBase, method: 'PATCH', headers: headers.value, body: payload });
    baseline.basic = JSON.stringify(payload);
    await load(); showNotice('Настройки профиля сохранены');
  });
}

async function submitChangeRequest() {
  const payload = { ...requested };
  await act(async () => {
    await request('/auth/profile/change-request', { baseURL: config.public.apiBase, method: 'POST', headers: headers.value, body: payload });
    baseline.requested = JSON.stringify(payload);
    await load(); showNotice('Запрос отправлен администратору');
  });
}

async function saveNotifications() {
  const payload = { ...notifications };
  await act(async () => {
    await request('/auth/profile', { baseURL: config.public.apiBase, method: 'PATCH', headers: headers.value, body: { notificationPreferences: payload } });
    baseline.notifications = JSON.stringify(payload);
    await load(); showNotice('Каналы уведомлений сохранены');
  });
}

async function changePassword() {
  if (passwords.newPassword !== passwords.repeatPassword) { error.value = 'Новые пароли не совпадают'; return; }
  await act(async () => {
    await request('/auth/profile/password', { baseURL: config.public.apiBase, method: 'POST', headers: headers.value, body: { currentPassword: passwords.currentPassword, newPassword: passwords.newPassword } });
    props.mode === 'workspace' ? workspace.logout() : b2b.logout();
    closeProfile();
    await navigateTo(props.mode === 'workspace' ? '/workspace-login' : '/b2b-login');
  });
}

async function startTwoFactor() {
  await act(async () => {
    twoFactorSetup.value = await request('/auth/profile/two-factor/setup', { method:'POST' });
    recoveryCodes.value = []; twoFactorCode.value = '';
  });
}
async function enableTwoFactor() {
  await act(async () => {
    const result = await request('/auth/profile/two-factor/enable', { method:'POST', body:{ code:twoFactorCode.value } });
    recoveryCodes.value = result.recoveryCodes || [];
    twoFactorSetup.value = null; twoFactorCode.value = '';
    await load(false); showNotice('Двухфакторная защита включена');
  });
}
async function disableTwoFactor() {
  await act(async () => {
    await request('/auth/profile/two-factor/disable', { method:'POST', body:{ password:twoFactorDisable.password, ...(twoFactorDisable.recoveryMode ? { recoveryCode:twoFactorDisable.code.toUpperCase() } : { code:twoFactorDisable.code }) } });
    workspace.logout(); closeProfile();
    await navigateTo('/crm/login');
  });
}
function copyRecoveryCodes() { copyText(recoveryCodes.value.join('\n'), 'Резервные коды скопированы'); }

async function uploadAvatar(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) return;
  const body = new FormData(); body.append('file', file);
  await act(async () => {
    await request('/auth/profile/avatar', { baseURL: config.public.apiBase, method: 'POST', headers: headers.value, body });
    await load(); showNotice('Фотография обновлена');
  });
  if (fileInput.value) fileInput.value.value = '';
}

async function removeAvatar() {
  await act(async () => {
    await request('/auth/profile/avatar', { baseURL: config.public.apiBase, method: 'DELETE', headers: headers.value });
    await load(); showNotice('Фотография удалена');
  });
}

async function revokeSession(session: any) {
  await act(async () => {
    await request(`/auth/profile/sessions/${session.id}`, { baseURL: config.public.apiBase, method: 'DELETE', headers: headers.value });
    if (session.id === currentSessionId.value) {
      props.mode === 'workspace' ? workspace.logout() : b2b.logout();
      closeProfile();
      await navigateTo(props.mode === 'workspace' ? '/workspace-login' : '/b2b-login');
      return;
    }
    await load(); showNotice('Сессия завершена');
  });
}

async function act(callback: () => Promise<void>) {
  if (saving.value) return;
  saving.value = true; error.value = '';
  try { await callback(); } catch (exception: any) { error.value = messageOf(exception); }
  finally { saving.value = false; }
}
function messageOf(exception: any) { return exception?.data?.message || exception?.message || 'Не удалось выполнить действие'; }
function showNotice(value: string) { notice.value = value; setTimeout(() => notice.value = '', 2500); }
function tryClose() {
  if (profile.value?.forcePasswordChange || saving.value) return false;
  if (dirty.value && !window.confirm('Закрыть профиль без сохранения изменений?')) return false;
  closeProfile(); return true;
}
const removeNavigationGuard = useRouter().beforeEach(() => !isOpen.value || tryClose());
function beforeUnload(event: BeforeUnloadEvent) { if (isOpen.value && (dirty.value || saving.value)) { event.preventDefault(); event.returnValue = ''; } }
onMounted(() => window.addEventListener('beforeunload', beforeUnload));
onBeforeUnmount(() => { removeNavigationGuard(); window.removeEventListener('beforeunload', beforeUnload); });
watch(currentUserId, (id, previousId) => {
  ++loadGeneration; profile.value = null; loading.value = false;
  if (previousId) closeProfile();
  else if (id && isOpen.value) void load(false);
});
function deviceName(value?: string) {
  if (!value) return 'Неизвестное устройство';
  if (/Mobile|Android|iPhone/i.test(value)) return 'Мобильное устройство';
  if (/Windows/i.test(value)) return 'Компьютер Windows';
  if (/Macintosh|Mac OS/i.test(value)) return 'Компьютер Mac';
  return 'Браузер';
}
watch(isOpen, (value) => { if (value) { tab.value = 'profile'; void load(false); } else ++loadGeneration; });
watch([loading, error], async () => {
  await nextTick();
  if (isOpen.value && panel.value && !panel.value.contains(document.activeElement)) panel.value.focus({ preventScroll: true });
});
</script>

<template>
  <Teleport to="body">
    <Transition name="profile-fade">
      <div data-v-ui-6d8134092fd8 v-if="isOpen" class="profile-backdrop admin-dialog-backdrop" @mousedown.self="tryClose">
        <aside ref="panel" tabindex="-1" @keydown="keyboard" data-v-ui-6d8134092fd8 class="profile-drawer admin-dialog admin-dialog--drawer" role="dialog" aria-modal="true" aria-label="Профиль пользователя">
          <header data-v-ui-6d8134092fd8 class="profile-head admin-dialog-head">
            <div data-v-ui-6d8134092fd8><h2 data-v-ui-6d8134092fd8>Мой профиль</h2></div>
            <button data-v-ui-6d8134092fd8 class="icon-button crm-button crm-button--icon" aria-label="Закрыть" :disabled="profile?.forcePasswordChange" @click="tryClose"><X data-v-ui-6d8134092fd8 :size="19" /></button>
          </header>
          <div data-v-ui-6d8134092fd8 v-if="loading && !profile" class="profile-loading"><LoaderCircle data-v-ui-6d8134092fd8 :size="24" class="spin" /><span data-v-ui-6d8134092fd8>Загружаем профиль</span></div>
          <template v-else-if="profile">
            <section data-v-ui-6d8134092fd8 class="identity">
              <button data-v-ui-6d8134092fd8 class="avatar crm-button crm-card-action" title="Загрузить фотографию" @click="fileInput?.click()">
                <img data-v-ui-6d8134092fd8 v-if="avatarUrl && !photoFailed" :src="avatarUrl" width="64" height="64" alt="Фото профиля" @error="photoFailed = true" />
                <span data-v-ui-6d8134092fd8 v-else>{{ (profile.firstName || profile.email).slice(0, 1).toUpperCase() }}</span>
                <Camera data-v-ui-6d8134092fd8 :size="14" />
              </button>
              <div data-v-ui-6d8134092fd8><strong data-v-ui-6d8134092fd8>{{ displayName }}</strong><span data-v-ui-6d8134092fd8>{{ profile.email }}</span><small data-v-ui-6d8134092fd8>{{ profile.role === 'CUSTOMER_B2B' ? 'Партнёр B2B' : 'Сотрудник SARKISIAN' }}</small></div>
              <button data-v-ui-6d8134092fd8 v-if="avatarUrl" class="remove-photo crm-button" title="Удалить фотографию" @click="removeAvatar"><Trash2 data-v-ui-6d8134092fd8 :size="15" /></button>
              <input data-v-ui-6d8134092fd8 ref="fileInput" type="file" accept="image/jpeg,image/png,image/webp" hidden @change="uploadAvatar" />
            </section>
            <div data-v-ui-6d8134092fd8 v-if="profile.forcePasswordChange" class="profile-alert"><LockKeyhole data-v-ui-6d8134092fd8 :size="17" /><span data-v-ui-6d8134092fd8><strong data-v-ui-6d8134092fd8>Требуется сменить пароль</strong><small data-v-ui-6d8134092fd8>Администратор выдал временный пароль. Задайте постоянный во вкладке «Безопасность».</small></span></div>
            <CrmCardTabs v-model="tab" class="profile-tabs admin-dialog-tabs" :tabs="profileTabs" :prefix="mode + '-profile'" label="Настройки профиля" />
            <div data-v-ui-6d8134092fd8 class="profile-content admin-dialog-body" :id="mode + '-profile-' + tab + '-panel'" role="tabpanel" :aria-labelledby="mode + '-profile-' + tab + '-tab'" tabindex="0">
              <template v-if="tab === 'profile'">
                <section data-v-ui-6d8134092fd8 class="profile-section">
                  <div data-v-ui-6d8134092fd8 class="section-title"><div data-v-ui-6d8134092fd8><h3 data-v-ui-6d8134092fd8>Основные данные</h3><p data-v-ui-6d8134092fd8>Имя и телефон изменяются после подтверждения администратором.</p></div></div>
                  <div data-v-ui-6d8134092fd8 v-if="profile.pendingChangeRequest" class="pending"><Check data-v-ui-6d8134092fd8 :size="16" /><span data-v-ui-6d8134092fd8>Запрос от {{ new Date(profile.pendingChangeRequest.createdAt).toLocaleDateString('ru-RU') }} ожидает рассмотрения</span></div>
                  <div data-v-ui-6d8134092fd8 class="field-grid"><label data-v-ui-6d8134092fd8><span data-v-ui-6d8134092fd8>Имя</span><input class="crm-input" data-v-ui-6d8134092fd8 v-model.trim="requested.firstName" /></label><label data-v-ui-6d8134092fd8><span data-v-ui-6d8134092fd8>Фамилия</span><input class="crm-input" data-v-ui-6d8134092fd8 v-model.trim="requested.lastName" /></label><label data-v-ui-6d8134092fd8 class="wide"><span data-v-ui-6d8134092fd8>Телефон</span><input class="crm-input" data-v-ui-6d8134092fd8 v-model.trim="requested.phone" placeholder="+7 999 000-00-00" /></label></div>
                  <button data-v-ui-6d8134092fd8 class="secondary crm-button" :disabled="saving || profile.pendingChangeRequest" @click="submitChangeRequest">Отправить запрос на изменение</button>
                </section>
                <section data-v-ui-6d8134092fd8 class="profile-section">
                  <div data-v-ui-6d8134092fd8 class="section-title"><div data-v-ui-6d8134092fd8><h3 data-v-ui-6d8134092fd8>Регион и время</h3><p data-v-ui-6d8134092fd8>Используется в календарях, задачах и отчётах.</p></div><MapPin data-v-ui-6d8134092fd8 :size="18" /></div>
                  <div data-v-ui-6d8134092fd8 class="field-grid"><label data-v-ui-6d8134092fd8><span data-v-ui-6d8134092fd8>Город</span><input class="crm-input" data-v-ui-6d8134092fd8 v-model.trim="basic.city" /></label><label data-v-ui-6d8134092fd8><span data-v-ui-6d8134092fd8>Страна</span><input class="crm-input" data-v-ui-6d8134092fd8 v-model.trim="basic.country" maxlength="2" /></label><label data-v-ui-6d8134092fd8 class="wide"><span data-v-ui-6d8134092fd8>Часовой пояс</span><select class="crm-input" data-v-ui-6d8134092fd8 v-model="basic.timezone"><option data-v-ui-6d8134092fd8 value="Europe/Moscow">Москва (UTC+3)</option><option data-v-ui-6d8134092fd8 value="Europe/Kaliningrad">Калининград (UTC+2)</option><option data-v-ui-6d8134092fd8 value="Asia/Yekaterinburg">Екатеринбург (UTC+5)</option><option data-v-ui-6d8134092fd8 value="Asia/Novosibirsk">Новосибирск (UTC+7)</option><option data-v-ui-6d8134092fd8 value="Asia/Vladivostok">Владивосток (UTC+10)</option></select></label></div>
                  <button data-v-ui-6d8134092fd8 class="primary crm-button crm-button--primary" :disabled="saving" @click="saveBasic">Сохранить настройки</button>
                </section>
              </template>
              <template v-else-if="tab === 'security'">
                <section v-if="mode === 'workspace'" class="profile-section two-factor-settings">
                  <div class="section-title"><div><h3>Двухфакторная защита</h3><p>После пароля потребуется код из authenticator-приложения.</p></div><ShieldCheck :size="18" /></div>
                  <template v-if="profile.twoFactorEnabled">
                    <p class="two-factor-enabled"><Check :size="16" /> Защита включена. Отключение завершит все активные сессии.</p>
                    <div class="field-grid single">
                      <label><span>Текущий пароль</span><input v-model="twoFactorDisable.password" class="crm-input" type="password" autocomplete="current-password" /></label>
                      <label><span>{{ twoFactorDisable.recoveryMode ? 'Резервный код' : 'Текущий код из приложения' }}</span><input v-model.trim="twoFactorDisable.code" class="crm-input" :inputmode="twoFactorDisable.recoveryMode ? 'text' : 'numeric'" :maxlength="twoFactorDisable.recoveryMode ? 10 : 6" autocomplete="off" /></label>
                    </div>
                    <div class="two-factor-actions"><button type="button" class="crm-button" :disabled="saving" @click="twoFactorDisable.recoveryMode = !twoFactorDisable.recoveryMode; twoFactorDisable.code = ''">{{ twoFactorDisable.recoveryMode ? 'Использовать код приложения' : 'Использовать резервный код' }}</button><button type="button" class="crm-button danger" :disabled="saving || !twoFactorDisable.password || !twoFactorDisable.code" @click="disableTwoFactor">Отключить защиту</button></div>
                  </template>
                  <button v-else-if="!twoFactorSetup" type="button" class="crm-button crm-button--primary" :disabled="saving" @click="startTwoFactor">Настроить двухфакторную защиту</button>
                  <div v-else class="two-factor-setup">
                    <p>Добавьте учётную запись в приложение по ссылке или введите ключ вручную. Ключ показывается только на этом шаге.</p>
                    <a class="crm-button" :href="twoFactorSetup.otpauthUrl">Открыть authenticator-приложение</a>
                    <div class="two-factor-secret"><code>{{ twoFactorSetup.secret }}</code><button type="button" class="crm-button crm-button--icon" aria-label="Копировать ключ настройки" @click="copyText(twoFactorSetup.secret, 'Ключ настройки скопирован')"><Copy :size="16" /></button></div>
                    <label><span>Код из приложения</span><input v-model.trim="twoFactorCode" class="crm-input" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" placeholder="000000" /></label>
                    <div class="two-factor-actions"><button type="button" class="crm-button" :disabled="saving" @click="twoFactorSetup = null; twoFactorCode = ''">Отменить</button><button type="button" class="crm-button crm-button--primary" :disabled="saving || !/^\d{6}$/.test(twoFactorCode)" @click="enableTwoFactor">Включить защиту</button></div>
                  </div>
                  <div v-if="recoveryCodes.length" class="two-factor-recovery"><strong>Сохраните резервные коды</strong><p>Каждый код можно использовать один раз. После закрытия профиля показать их снова нельзя.</p><div><code v-for="code in recoveryCodes" :key="code">{{ code }}</code></div><button type="button" class="crm-button" @click="copyRecoveryCodes"><Copy :size="16" /> Скопировать коды</button></div>
                </section>
                <section data-v-ui-6d8134092fd8 class="profile-section">
                  <div data-v-ui-6d8134092fd8 class="section-title"><div data-v-ui-6d8134092fd8><h3 data-v-ui-6d8134092fd8>Смена пароля</h3><p data-v-ui-6d8134092fd8>После смены пароля вход будет завершён на всех устройствах.</p></div></div>
                  <div data-v-ui-6d8134092fd8 class="field-grid single"><label data-v-ui-6d8134092fd8><span data-v-ui-6d8134092fd8>Текущий пароль</span><input class="crm-input" data-v-ui-6d8134092fd8 v-model="passwords.currentPassword" type="password" autocomplete="current-password" /></label><label data-v-ui-6d8134092fd8><span data-v-ui-6d8134092fd8>Новый пароль</span><input class="crm-input" data-v-ui-6d8134092fd8 v-model="passwords.newPassword" type="password" autocomplete="new-password" placeholder="Не менее 10 символов, буквы и цифры" /></label><label data-v-ui-6d8134092fd8><span data-v-ui-6d8134092fd8>Повторите новый пароль</span><input class="crm-input" data-v-ui-6d8134092fd8 v-model="passwords.repeatPassword" type="password" autocomplete="new-password" /></label></div>
                  <button data-v-ui-6d8134092fd8 class="primary crm-button crm-button--primary" :disabled="saving || !passwords.currentPassword || !passwords.newPassword" @click="changePassword">Сменить пароль</button>
                </section>
                <section data-v-ui-6d8134092fd8 class="profile-section">
                  <div data-v-ui-6d8134092fd8 class="section-title"><div data-v-ui-6d8134092fd8><h3 data-v-ui-6d8134092fd8>Активные сессии</h3><p data-v-ui-6d8134092fd8>Завершите доступ на незнакомом или потерянном устройстве.</p></div><Laptop data-v-ui-6d8134092fd8 :size="18" /></div>
                  <div data-v-ui-6d8134092fd8 class="sessions"><article data-v-ui-6d8134092fd8 v-for="session in profile.sessions" :key="session.id"><Laptop data-v-ui-6d8134092fd8 :size="17" /><span data-v-ui-6d8134092fd8><strong data-v-ui-6d8134092fd8>{{ deviceName(session.userAgent) }} <em data-v-ui-6d8134092fd8 v-if="session.id === currentSessionId">текущая</em></strong><small data-v-ui-6d8134092fd8>{{ session.ipAddress || 'IP не определён' }} · вход {{ new Date(session.createdAt).toLocaleString('ru-RU') }}</small></span><button class="crm-button" data-v-ui-6d8134092fd8 title="Завершить сессию" @click="revokeSession(session)"><X data-v-ui-6d8134092fd8 :size="16" /></button></article></div>
                </section>
              </template>
              <section data-v-ui-6d8134092fd8 v-else class="profile-section">
                <div data-v-ui-6d8134092fd8 class="section-title"><div data-v-ui-6d8134092fd8><h3 data-v-ui-6d8134092fd8>Каналы уведомлений</h3><p data-v-ui-6d8134092fd8>Обязательные сообщения безопасности отключить нельзя.</p></div><Bell data-v-ui-6d8134092fd8 :size="18" /></div>
                <div data-v-ui-6d8134092fd8 class="notification-list"><label class="crm-toggle-row" data-v-ui-6d8134092fd8><span data-v-ui-6d8134092fd8><strong data-v-ui-6d8134092fd8>Email</strong><small data-v-ui-6d8134092fd8>Заказы, задачи, обращения и системные события</small></span><input class="crm-check" data-v-ui-6d8134092fd8 v-model="notifications.email" type="checkbox" role="switch" /></label><label class="crm-toggle-row" data-v-ui-6d8134092fd8><span data-v-ui-6d8134092fd8><strong data-v-ui-6d8134092fd8>Внутри платформы</strong><small data-v-ui-6d8134092fd8>Уведомления в рабочих кабинетах</small></span><input class="crm-check" data-v-ui-6d8134092fd8 v-model="notifications.push" type="checkbox" role="switch" /></label><label class="crm-toggle-row" data-v-ui-6d8134092fd8><span data-v-ui-6d8134092fd8><strong data-v-ui-6d8134092fd8>Чат платформы</strong><small data-v-ui-6d8134092fd8>Новые сообщения и упоминания</small></span><input class="crm-check" data-v-ui-6d8134092fd8 v-model="notifications.chat" type="checkbox" role="switch" /></label></div>
                <button data-v-ui-6d8134092fd8 class="primary crm-button crm-button--primary" :disabled="saving" @click="saveNotifications">Сохранить уведомления</button>
              </section>
            </div>
          </template>
          <p data-v-ui-6d8134092fd8 v-if="error" class="profile-error" role="alert">{{ error }}<button v-if="!profile && !loading" class="crm-button" @click="load(false)">Повторить</button></p><p data-v-ui-6d8134092fd8 v-if="notice" class="profile-notice" role="status"><Check data-v-ui-6d8134092fd8 :size="15" />{{ notice }}</p>
        </aside>
      </div>
    </Transition>
  </Teleport>
</template>
