<script setup lang="ts">
import { crmDestination } from '~/shared/crm-workspace';
import {
  Activity,
  KeyRound,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  UserRoundCheck,
  UserRoundX,
  X,
} from "@lucide/vue";
const config = useRuntimeConfig();
const route = useRoute();
const props = defineProps<{ pageSection?: string }>();
const { token, user } = useWorkspaceSession();
const { openContextMenu, copyText } = useContextMenu();
const section = computed(() => props.pageSection || String(route.query.section || "overview"));
const dashboard = ref<any>(null);
const staff = ref<any[]>([]);
const access = ref<any>({ roles: [], permissions: [] });
const departments = ref<any[]>([]);
const employeeAvatarFile = ref<File | null>(null);
const employeeAvatarPreview = ref("");
const employeeAvatarInput = ref<HTMLInputElement | null>(null);
const selectedAvatarEmployeeId = ref("");
const accessTab = ref('matrix');
const audit = ref<any[]>([]);
const logs = ref<any>({
  sync: [],
  integrations: [],
  recentAudit: [],
  jobs: [],
  queue: { connected: false, counts: {} },
});
const busy = ref(false);
const mutating = ref(false), mutationError = ref('');
const loadError = ref('');
const pageLoaded = ref(false);
let loadVersion = 0;
let componentAlive = true;
let loadController: AbortController | undefined;
const notice = ref("");
const retrying = ref<string[]>([]);
const search = ref("");
const showCreate = ref(false);
const ownsRefresh = computed(() => ['overview', 'staff', 'access', 'audit', 'logs'].includes(section.value));
const selectedEmployeeId = ref("");
const showAccessReview = ref(false);
const employee = reactive({
  firstName: "",
  lastName: "",
  position: "",
  departmentId: "",
  phone: "",
  birthDate: "",
  email: "",
  password: "",
  role: "MANAGER_SALES",
});
const menu: Record<string, { title: string; kicker: string; description: string }> = {
  overview: { title: "Настройки экосистемы", kicker: "УПРАВЛЕНИЕ ПЛАТФОРМОЙ", description: "Центральное управление доступом, аудитом и техническим состоянием" },
  staff: { title: "Сотрудники", kicker: "УЧЁТНЫЕ ЗАПИСИ", description: "Команда, роли, блокировки и активные сессии" },
  accounts: { title: "Учётные записи", kicker: "ЕДИНЫЙ РЕЕСТР", description: "Сотрудники, клиенты B2C, партнёры B2B и восстановление доступа" },
  trash: { title: "Корзина данных", kicker: "ЖИЗНЕННЫЙ ЦИКЛ", description: "Восстановление и контролируемое окончательное удаление данных" },
  access: { title: "Роли и права", kicker: "БЕЗОПАСНОСТЬ ДОСТУПА", description: "Роли команды и разрешения на рабочие операции" },
  integrations: { title: "Интеграции", kicker: "ЦЕНТР ПОДКЛЮЧЕНИЙ", description: "Маркетплейсы, доставка, 1С, платежи, касса, сообщения и боты" },
  "bot-commands": { title: "Команды ботов", kicker: "СЦЕНАРИИ КОММУНИКАЦИЙ", description: "Команды Telegram, MAX и VK для сотрудников, B2C и B2B" },
  audit: { title: "Журнал действий", kicker: "АУДИТ ИЗМЕНЕНИЙ", description: "Единая история критических действий во всех рабочих пространствах" },
  logs: { title: "Технические журналы", kicker: "СОСТОЯНИЕ ИНТЕГРАЦИЙ", description: "Фоновые операции, синхронизации, ошибки и повторы" },
};
const title = computed(() => { const page = menu[section.value] || menu.overview; return { ...page, title: crmDestination(route.path)?.label || page.title }; });
const roleLabels = computed<Record<string, string>>(() => Object.fromEntries(access.value.roles.map((role: string) => [role, access.value.roleDetails?.find((item: any) => item.id === role)?.label || role])));
const actionLabels: Record<string, string> = {
  LOGIN: "Вход",
  CREATE: "Создание",
  UPDATE: "Изменение",
  ARCHIVE: "Архивация",
  STATUS_CHANGE: "Смена статуса",
  COMMENT: "Комментарий",
  IMPORT: "Импорт",
  TEST: "Проверка",
};
const resourceLabels: Record<string, string> = {
  admin: "Админка сайта",
  crm: "CRM",
  marketplaces: "Маркетплейсы",
  oms: "Заказы",
  inventory: "Товары и остатки",
  helpdesk: "Helpdesk",
  "system-settings": "Настройки экосистемы",
  auth: "Авторизация",
  "1c-sync": "Интеграция 1С",
};
const jobLabels: Record<string, string> = {
  "1C_PRODUCTS_IMPORT": "Импорт товаров из 1С",
  "1C_FULL_EXCHANGE": "Полный обмен с 1С",
  "1C_ORDER_EXPORT": "Выгрузка заказа в 1С",
  BOT_WEBHOOK_PROCESS: "Обработка события бота",
  MARKETPLACE_ORDERS_IMPORT: "Импорт заказов маркетплейсов",
};
const jobStatusLabels: Record<string, string> = {
  WAITING: "В очереди",
  ACTIVE: "Выполняется",
  RETRYING: "Ожидает повтора",
  COMPLETED: "Завершена",
  FAILED: "Ошибка",
  CANCELLED: "Отменена",
};
const filteredStaff = computed(() =>
  staff.value.filter(
    (item) =>
      !search.value ||
      `${item.firstName || ""} ${item.lastName || ""} ${item.email} ${item.phone || ""} ${item.position || ""} ${item.department?.name || ""} ${roleLabels.value[item.role] || ""}`
        .toLowerCase()
        .includes(search.value.toLowerCase()),
  ),
);
const headers = computed(() => ({ Authorization: `Bearer ${token.value}` }));
async function load() {
  if (!token.value) return;
  const version = ++loadVersion, identity = token.value;
  loadController?.abort(); const controller = new AbortController(); loadController = controller;
  busy.value = true;
  loadError.value = '';
  try {
    const options = { baseURL: config.public.apiBase, headers: { Authorization: `Bearer ${identity}` }, signal: controller.signal, timeout: 20000 };
    const request = (sections: string[], endpoint: string) => sections.includes(section.value) ? $fetch<any>(endpoint, options) : Promise.resolve(null);
    const [nextDashboard, nextStaff, nextAccess, nextAudit, nextLogs, nextDepartments] = await Promise.all([
      request(['overview'], '/system-settings/dashboard'),
      request(['staff'], '/system-settings/staff'),
      request(['staff', 'access'], '/system-settings/access'),
      request(['audit'], '/audit'),
      request(['overview', 'logs'], '/system-settings/logs'),
      request(['staff'], '/system-settings/departments'),
    ]);
    if (version !== loadVersion || token.value !== identity) return;
    if (nextDashboard) dashboard.value = nextDashboard;
    if (nextStaff) staff.value = nextStaff;
    if (nextAccess) access.value = nextAccess;
    if (nextAudit) audit.value = nextAudit;
    if (nextLogs) logs.value = nextLogs;
    if (nextDepartments) departments.value = nextDepartments;
    pageLoaded.value = true;
  } catch (error: any) {
    if (version === loadVersion && token.value === identity && !controller.signal.aborted) loadError.value = typeof error?.data?.message === 'string' ? error.data.message : 'Не удалось загрузить настройки. Повторите попытку.';
  } finally {
    if (version === loadVersion) busy.value = false;
  }
}
function reviewEmployee(item: any) {
  selectedEmployeeId.value = item.id;
  showAccessReview.value = true;
}
async function createEmployee() {
  if (mutating.value) return;
  mutating.value = true; mutationError.value = '';
  try {
    const body: Record<string, any> = { ...employee };
    for (const key of ['position', 'departmentId', 'phone', 'birthDate']) if (!body[key]) delete body[key];
    const created = await $fetch<any>("/system-settings/staff", {
      baseURL: config.public.apiBase,
      method: "POST",
      headers: headers.value,
      body,
    });
    if (employeeAvatarFile.value) {
      const form = new FormData();
      form.append('file', employeeAvatarFile.value);
      await $fetch(`/system-settings/staff/${created.id}/avatar`, {
        baseURL: config.public.apiBase,
        method: 'POST',
        headers: headers.value,
        body: form,
      });
    }
    Object.assign(employee, {
      firstName: "",
      lastName: "",
      position: "",
      departmentId: "",
      phone: "",
      birthDate: "",
      email: "",
      password: "",
      role: "MANAGER_SALES",
    });
    employeeAvatarFile.value = null;
    if (employeeAvatarPreview.value) URL.revokeObjectURL(employeeAvatarPreview.value);
    employeeAvatarPreview.value = '';
    showCreate.value = false;
    await load();
    showNotice("Сотрудник создан");
  } catch (error: any) { mutationError.value = actionError(error); }
  finally { mutating.value = false; }
}
async function changeEmployee(item: any, change: any) {
  if (mutating.value || busy.value) return;
  mutating.value = true; mutationError.value = '';
  try { await $fetch(`/system-settings/staff/${item.id}`, {
    baseURL: config.public.apiBase,
    method: "PATCH",
    headers: headers.value,
    body: change,
  });
  await load();
  showNotice(
    change.isActive === false
      ? "Доступ сотрудника заблокирован"
      : "Данные сотрудника обновлены",
  );
  } catch (error: any) { mutationError.value = actionError(error); }
  finally { mutating.value = false; }
}
async function revokeSessions(item: any) {
  if (mutating.value || busy.value) return;
  mutating.value = true; mutationError.value = '';
  try { const result = await $fetch<any>(
    `/system-settings/staff/${item.id}/sessions`,
    {
      baseURL: config.public.apiBase,
      method: "DELETE",
      headers: headers.value,
    },
  );
  await load();
  showNotice(`Отозвано сессий: ${result.revoked}`);
  } catch (error: any) { mutationError.value = actionError(error); }
  finally { mutating.value = false; }
}
const actionError = (error: any) => Array.isArray(error?.data?.message) ? error.data.message.join(' · ') : error?.data?.message || 'Изменение не подтверждено. Проверьте данные и повторите попытку.';
async function changeRole(event: Event, item: any) { const input = event.target as HTMLSelectElement; await changeEmployee(item, { role: input.value }); input.value = staff.value.find(row => row.id === item.id)?.role || item.role; }
function chooseEmployeeAvatar(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0] || null;
  employeeAvatarFile.value = file;
  if (employeeAvatarPreview.value) URL.revokeObjectURL(employeeAvatarPreview.value);
  employeeAvatarPreview.value = file ? URL.createObjectURL(file) : '';
}
function chooseExistingAvatar(item: any) {
  selectedAvatarEmployeeId.value = item.id;
  nextTick(() => employeeAvatarInput.value?.click());
}
async function uploadExistingEmployeeAvatar(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0] || null;
  input.value = '';
  const id = selectedAvatarEmployeeId.value;
  if (!file || !id) return;
  mutating.value = true; mutationError.value = '';
  try {
    const form = new FormData();
    form.append('file', file);
    await $fetch(`/system-settings/staff/${id}/avatar`, {
      baseURL: config.public.apiBase,
      method: 'POST',
      headers: headers.value,
      body: form,
    });
    await load();
    showNotice('Аватар обновлён');
  } catch (error: any) { mutationError.value = actionError(error); }
  finally { mutating.value = false; selectedAvatarEmployeeId.value = ''; }
}
async function removeEmployeeAvatar(item: any) {
  if (mutating.value || busy.value) return;
  mutating.value = true; mutationError.value = '';
  try {
    await $fetch(`/system-settings/staff/${item.id}/avatar`, {
      baseURL: config.public.apiBase,
      method: 'DELETE',
      headers: headers.value,
    });
    await load();
    showNotice('Аватар удалён');
  } catch (error: any) { mutationError.value = actionError(error); }
  finally { mutating.value = false; }
}
const createDirty = computed(() => Boolean(employee.firstName || employee.lastName || employee.position || employee.departmentId || employee.phone || employee.birthDate || employee.email || employee.password || employeeAvatarFile.value));
function closeCreate() { if (!mutating.value && (!createDirty.value || window.confirm('Закрыть форму без создания сотрудника?'))) showCreate.value = false; }
const { panel: createPanel, keyboard: createKeys } = useCatalogDialog(computed(() => showCreate.value), closeCreate);
onBeforeRouteLeave(() => !mutating.value && (!showCreate.value || !createDirty.value || window.confirm('Уйти без создания сотрудника?')));
function canRetryJob(entry: any) {
  return componentAlive && !loadError.value && entry.canRetry === true
    && logs.value.jobs.some((row: any) => row.id === entry.id && row.canRetry === true)
    && !busy.value && !retrying.value.includes(entry.id);
}
async function retryJob(entry: any) {
  if (!canRetryJob(entry)) return;
  const identity = token.value;
  retrying.value = [...retrying.value, entry.id];
  try {
    const result = await $fetch<any>("/system-settings/jobs/" + entry.id + "/retry", {
      baseURL: config.public.apiBase, method: "POST", headers: headers.value,
    });
    if (!componentAlive || token.value !== identity) return;
    await load();
    showNotice(result.reused ? "Повтор уже создан — новый запуск не добавлен" : "Повтор создан. Выполнение начнётся, когда автоматика включена");
  } catch (error: any) {
    if (!componentAlive || token.value !== identity) return;
    showNotice(error?.data?.message || "Повтор не подтверждён. Обновите журнал");
    await load();
  } finally { retrying.value = retrying.value.filter(id => id !== entry.id); }
}
function showNotice(value: string) {
  notice.value = value;
  setTimeout(() => (notice.value = ""), 2600);
}
function fieldNames(entry: any) {
  return entry.payload?.fields?.length
    ? entry.payload.fields.join(", ")
    : "без полей";
}
function employeeMenu(event: MouseEvent, item: any) {
  const name =
    [item.firstName, item.lastName].filter(Boolean).join(" ") || item.email;
  openContextMenu(
    event,
    name,
    [
      {
        label: "Проверить права сотрудника",
        icon: "open",
        action: () => reviewEmployee(item),
      },
      {
        label: "Заменить аватар",
        icon: "open",
        action: () => chooseExistingAvatar(item),
      },
      ...(item.avatarUrl
        ? [{
            label: "Удалить аватар",
            icon: "block" as const,
            danger: true,
            confirm: `Удалить аватар сотрудника «${name}»?`,
            action: () => removeEmployeeAvatar(item),
          }]
        : []),
      {
        label: "Копировать email",
        icon: "copy",
        action: () => copyText(item.email, "Email скопирован"),
      },
      {
        label: "Отозвать все сессии",
        icon: "block",
        separator: true,
        confirm: `Завершить все сессии сотрудника «${name}»?`,
        action: () => revokeSessions(item),
      },
      ...(item.id !== user.value?.id
        ? [
            {
              label: item.isActive ? "Заблокировать" : "Разблокировать",
              icon: "block" as const,
              danger: item.isActive,
              confirm: item.isActive
                ? `Заблокировать доступ сотрудника «${name}»?`
                : undefined,
              action: () => changeEmployee(item, { isActive: !item.isActive }),
            },
          ]
        : []),
    ],
    roleLabels.value[item.role],
  );
}
function auditMenu(event: MouseEvent, entry: any) {
  openContextMenu(
    event,
    actionLabels[entry.action] || entry.action,
    [
      {
        label: "Копировать идентификатор запроса",
        icon: "copy",
        action: () =>
          copyText(entry.correlationId || entry.id, "Идентификатор скопирован"),
      },
      {
        label: "Копировать ID объекта",
        icon: "copy",
        disabled: !entry.resourceId,
        action: () => copyText(entry.resourceId, "ID объекта скопирован"),
      },
    ],
    `${resourceLabels[entry.resource] || entry.resource} · ${new Date(entry.createdAt).toLocaleString("ru-RU")}`,
  );
}
function jobMenu(event: MouseEvent, entry: any) {
  openContextMenu(
    event,
    jobLabels[entry.jobName] || entry.jobName,
    [
      {
        label: "Копировать идентификатор запуска",
        icon: "copy",
        action: () => copyText(entry.id, "Идентификатор скопирован"),
      },
      {
        label: "Копировать идентификатор цепочки",
        icon: "copy",
        action: () =>
          copyText(entry.correlationId, "Идентификатор цепочки скопирован"),
      },
      ...(canRetryJob(entry)
        ? [
            {
              label: "Повторить операцию",
              icon: "refresh" as const,
              separator: true,
              action: () => retryJob(entry),
            },
          ]
        : []),
    ],
    `${jobStatusLabels[entry.status] || entry.status} · попыток ${entry.attempts}/${entry.maxAttempts}`,
  );
}
onMounted(load);
onUnmounted(() => { componentAlive = false; ++loadVersion; loadController?.abort(); });
watch(section, () => {
  if (process.client) nextTick(() => window.scrollTo({ top: 0, behavior: "auto" }));
});
</script>

<template>
  <main data-v-ui-c4cc81726fbf class="system-console crm-standard crm-management-workspace">
    <header data-v-ui-c4cc81726fbf class="system-header crm-page-header">
      <div data-v-ui-c4cc81726fbf>
        <p data-v-ui-c4cc81726fbf class="kicker">{{ title.kicker }}</p>
        <h1 data-v-ui-c4cc81726fbf>{{ title.title }}</h1>
        <span data-v-ui-c4cc81726fbf>{{ title.description }}</span>
      </div>
      <button class="crm-button crm-button--refresh" data-v-ui-c4cc81726fbf v-if="ownsRefresh" :disabled="busy || mutating" @click="load">
        <RefreshCw data-v-ui-c4cc81726fbf :size="16" :class="{ spin: busy }" /> Обновить
      </button>
    </header>
    <p v-if="mutationError" class="operation-error" role="alert">{{ mutationError }}</p>
    <WorkspaceLoading
      v-if="busy && !pageLoaded"
      label="Загружаем настройки экосистемы"
    />
    <div data-v-ui-c4cc81726fbf v-else-if="loadError" class="system-body crm-page-content"><p data-v-ui-c4cc81726fbf class="operation-error" role="alert">{{ loadError }}</p><button class="crm-button" data-v-ui-c4cc81726fbf type="button" @click="load">Повторить загрузку</button></div>
    <div data-v-ui-c4cc81726fbf v-else-if="pageLoaded" class="system-body crm-page-content">
      <template v-if="section === 'overview'"
        ><CrmSetupReadiness /><section data-v-ui-c4cc81726fbf class="kpis">
          <article class="crm-surface" data-v-ui-c4cc81726fbf>
            <span data-v-ui-c4cc81726fbf>Сотрудники</span
            ><strong data-v-ui-c4cc81726fbf
              >{{ dashboard.activeStaff
              }}<small data-v-ui-c4cc81726fbf>/ {{ dashboard.staff }}</small></strong
            >
            <p data-v-ui-c4cc81726fbf>активных учётных записей</p>
          </article>
          <article class="crm-surface" data-v-ui-c4cc81726fbf>
            <span data-v-ui-c4cc81726fbf>Активные сессии</span
            ><strong data-v-ui-c4cc81726fbf>{{ dashboard.sessions }}</strong>
            <p data-v-ui-c4cc81726fbf>входов в рабочие кабинеты</p>
          </article>
          <article class="crm-surface" data-v-ui-c4cc81726fbf>
            <span data-v-ui-c4cc81726fbf>Разрешения</span><strong data-v-ui-c4cc81726fbf>{{ dashboard.permissions }}</strong>
            <p data-v-ui-c4cc81726fbf>операций в матрице доступа</p>
          </article>
          <article class="crm-surface" data-v-ui-c4cc81726fbf>
            <span data-v-ui-c4cc81726fbf>Действия сегодня</span
            ><strong data-v-ui-c4cc81726fbf>{{ dashboard.auditToday }}</strong>
            <p data-v-ui-c4cc81726fbf>записей в журнале аудита</p>
          </article>
        </section>
        <section data-v-ui-c4cc81726fbf class="overview-grid">
          <article data-v-ui-c4cc81726fbf class="panel crm-surface">
            <div data-v-ui-c4cc81726fbf class="panel-head">
              <div data-v-ui-c4cc81726fbf>
                <p data-v-ui-c4cc81726fbf class="kicker">БЕЗОПАСНОСТЬ</p>
                <h2 data-v-ui-c4cc81726fbf>Контур доступа</h2>
              </div>
              <ShieldCheck data-v-ui-c4cc81726fbf :size="22" />
            </div>
            <div data-v-ui-c4cc81726fbf class="health">
              <i data-v-ui-c4cc81726fbf></i
              ><span data-v-ui-c4cc81726fbf
                ><strong data-v-ui-c4cc81726fbf>Матрица прав включена</strong
                ><small data-v-ui-c4cc81726fbf
                  >Каждая критическая операция проверяется сервером</small
                ></span
              >
            </div>
            <div data-v-ui-c4cc81726fbf class="health">
              <i data-v-ui-c4cc81726fbf></i
              ><span data-v-ui-c4cc81726fbf
                ><strong data-v-ui-c4cc81726fbf>Аудит включён</strong
                ><small data-v-ui-c4cc81726fbf
                  >Изменения получают автора и идентификатор запроса</small
                ></span
              >
            </div>
            <div data-v-ui-c4cc81726fbf class="health">
              <i data-v-ui-c4cc81726fbf
                :class="{ warn: dashboard.staff !== dashboard.activeStaff }"
              ></i
              ><span data-v-ui-c4cc81726fbf
                ><strong data-v-ui-c4cc81726fbf
                  >{{ dashboard.staff - dashboard.activeStaff }} заблокированных
                  записей</strong
                ><small data-v-ui-c4cc81726fbf
                  >Их активные сессии автоматически отзываются</small
                ></span
              >
            </div>
          </article>
          <article data-v-ui-c4cc81726fbf class="panel crm-surface">
            <div data-v-ui-c4cc81726fbf class="panel-head">
              <div data-v-ui-c4cc81726fbf>
                <p data-v-ui-c4cc81726fbf class="kicker">ИНТЕГРАЦИИ</p>
                <h2 data-v-ui-c4cc81726fbf>Техническое состояние</h2>
              </div>
              <Activity data-v-ui-c4cc81726fbf :size="22" />
            </div>
            <div data-v-ui-c4cc81726fbf class="metric">
              <span data-v-ui-c4cc81726fbf>Подключённые каналы</span
              ><b data-v-ui-c4cc81726fbf>{{ dashboard.integrations }}</b>
            </div>
            <div data-v-ui-c4cc81726fbf class="metric">
              <span data-v-ui-c4cc81726fbf>Операции синхронизации</span><b data-v-ui-c4cc81726fbf>{{ logs.sync.length }}</b>
            </div>
            <div data-v-ui-c4cc81726fbf class="metric">
              <span data-v-ui-c4cc81726fbf>Последний аудит</span
              ><b data-v-ui-c4cc81726fbf>{{
                audit[0]
                  ? new Date(audit[0].createdAt).toLocaleTimeString("ru-RU", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : "—"
              }}</b>
            </div>
          </article>
        </section></template
      >
      <EcosystemAccounts v-else-if="section === 'accounts'" />
      <EcosystemTrash v-else-if="section === 'trash'" />
      <section data-v-ui-c4cc81726fbf v-else-if="section === 'staff'" class="panel crm-surface">
        <div data-v-ui-c4cc81726fbf class="panel-head">
          <div data-v-ui-c4cc81726fbf>
            <p data-v-ui-c4cc81726fbf class="kicker">КОМАНДА</p>
            <h2 data-v-ui-c4cc81726fbf>Сотрудники и доступ</h2>
            <span data-v-ui-c4cc81726fbf>{{ filteredStaff.length }} учётных записей</span>
          </div>
          <div data-v-ui-c4cc81726fbf class="actions">
            <label data-v-ui-c4cc81726fbf class="search crm-input-group"
              ><Search data-v-ui-c4cc81726fbf :size="16" /><input class="crm-input" data-v-ui-c4cc81726fbf
                v-model="search"
                  type="search" aria-label="Поиск сотрудников" placeholder="Имя, email или роль" /></label
            ><button data-v-ui-c4cc81726fbf class="primary crm-button crm-button--primary" :disabled="mutating || busy" @click="mutationError = ''; showCreate = true">
              <Plus data-v-ui-c4cc81726fbf :size="16" /> Добавить
            </button>
          </div>
        </div>
        <div data-v-ui-c4cc81726fbf class="staff-table">
          <div data-v-ui-c4cc81726fbf class="staff-row head crm-table-head">
            <span data-v-ui-c4cc81726fbf>Сотрудник</span><span data-v-ui-c4cc81726fbf>Роль</span><span data-v-ui-c4cc81726fbf>Сессии</span
            ><span data-v-ui-c4cc81726fbf>Состояние</span><span data-v-ui-c4cc81726fbf>Действия</span>
          </div>
          <div data-v-ui-c4cc81726fbf
            v-for="item in filteredStaff"
            :key="item.id"
            class="staff-row crm-data-row crm-table-row"
            @contextmenu.prevent="employeeMenu($event, item)"
          >
            <div data-v-ui-c4cc81726fbf>
              <i class="staff-avatar" data-v-ui-c4cc81726fbf><img data-v-ui-c4cc81726fbf v-if="item.avatarUrl" :src="item.avatarUrl" alt="" /><template v-else>{{ (item.firstName || item.email).slice(0, 1).toUpperCase() }}</template></i>
              <span data-v-ui-c4cc81726fbf><strong data-v-ui-c4cc81726fbf>{{ [item.firstName, item.lastName].filter(Boolean).join(" ") || "Без имени" }}</strong>
                <small data-v-ui-c4cc81726fbf :title="item.email">{{ item.email }}</small>
                <small data-v-ui-c4cc81726fbf v-if="item.position">{{ item.position }}</small>
                <small data-v-ui-c4cc81726fbf v-if="item.department?.name">Отдел: {{ item.department.name }}</small>
                <small data-v-ui-c4cc81726fbf v-if="item.phone">Телефон: {{ item.phone }}</small>
                <small data-v-ui-c4cc81726fbf v-if="item.birthDate">Дата рождения: {{ new Date(item.birthDate).toLocaleDateString("ru-RU") }}</small>
              </span>
            </div>
            <select class="crm-input" data-v-ui-c4cc81726fbf
              :value="item.role"
              :disabled="mutating || busy || item.id === user?.id" aria-label="Роль сотрудника"
              @change="changeRole($event, item)"
            >
              <option data-v-ui-c4cc81726fbf v-for="role in access.roles" :key="role" :value="role">
                {{ roleLabels[role] }}
              </option></select
            ><span data-v-ui-c4cc81726fbf>{{ item._count.sessions }}</span
            ><span data-v-ui-c4cc81726fbf :class="item.isActive ? 'active' : 'blocked'">{{
              item.isActive ? "Активен" : "Заблокирован"
            }}</span>
            <div data-v-ui-c4cc81726fbf class="row-actions">
              <button type="button" class="crm-button" title="Проверить права сотрудника" aria-label="Проверить права сотрудника" @click="reviewEmployee(item)">
                <ShieldCheck :size="18" />
              </button>
              <button class="crm-button" data-v-ui-c4cc81726fbf :disabled="mutating || busy" title="Отозвать сессии" :aria-label="'Отозвать сессии: ' + (item.firstName || item.email)" @click="revokeSessions(item)">
                <KeyRound data-v-ui-c4cc81726fbf :size="15" /></button
              ><button class="crm-button" data-v-ui-c4cc81726fbf
                v-if="item.id !== user?.id"
                  :disabled="mutating || busy" :aria-label="(item.isActive ? 'Заблокировать: ' : 'Разблокировать: ') + (item.firstName || item.email)" :title="item.isActive ? 'Заблокировать' : 'Разблокировать'"
                @click="changeEmployee(item, { isActive: !item.isActive })"
              >
                <UserRoundX data-v-ui-c4cc81726fbf v-if="item.isActive" :size="15" /><UserRoundCheck data-v-ui-c4cc81726fbf
                  v-else
                  :size="15"
                />
              </button>
            </div>
          </div>
        </div>
        <p v-if="!filteredStaff.length" class="crm-management-empty" role="status">{{ search ? 'Сотрудники не найдены. Измените запрос.' : 'Сотрудников пока нет. Добавьте первую учётную запись.' }}</p>
      </section>
      <section v-else-if="section === 'access'" class="crm-stack">
        <CrmCardTabs v-model="accessTab" prefix="access-settings" :tabs="[['matrix', 'Действующие роли'], ['profiles', 'Профили доступа']]" label="Настройка ролей" />
        <article v-show="accessTab === 'matrix'" id="access-settings-matrix-panel" role="tabpanel" aria-labelledby="access-settings-matrix-tab" data-v-ui-c4cc81726fbf class="panel crm-surface">
          <div data-v-ui-c4cc81726fbf class="panel-head">
            <div data-v-ui-c4cc81726fbf>
              <p data-v-ui-c4cc81726fbf class="kicker">БАЗОВЫЕ ПРАВА</p>
              <h2 data-v-ui-c4cc81726fbf>Матрица ролей</h2>
              <span data-v-ui-c4cc81726fbf>Разрешения каждой роли. Фактические права конкретного человека можно проверить в разделе «Сотрудники».</span>
            </div>
            <NuxtLink to="/crm/settings/staff" class="crm-button">Сотрудники</NuxtLink>
          </div>
          <div class="crm-matrix-scroll" role="region" aria-label="Матрица разрешений ролей — горизонтальная прокрутка" tabindex="0">
            <table class="crm-matrix-table" :style="{ '--crm-matrix-role-count': access.roles.length }" aria-label="Матрица ролей">
              <thead>
                <tr>
                  <th scope="col">Разрешение</th>
                  <th v-for="role in access.roles" :key="role" scope="col">{{ roleLabels[role] }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="permission in access.permissions" :key="permission.key">
                  <th scope="row">
                    <strong>{{ permission.description }}</strong>
                    <small>{{ permission.resource }} · {{ permission.action }}</small>
                  </th>
                  <td v-for="role in access.roles" :key="role">
                    <span class="crm-matrix-grant" :data-granted="permission.roles.includes(role)" role="img" :aria-label="permission.roles.includes(role) ? 'Разрешено' : 'Не выдано'">
                      {{ permission.roles.includes(role) ? '●' : '—' }}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="crm-matrix-note">Ранее назначенные личные разрешения и запреты сохранены. Матрица показывает базовые права роли, без этих исключений.</p>
        </article>
        <section v-if="accessTab === 'profiles'" id="access-settings-profiles-panel" role="tabpanel" aria-labelledby="access-settings-profiles-tab"><CrmAccessProfiles /></section>
      </section>
      <EcosystemIntegrations v-else-if="section === 'integrations'" />
      <BotCommandsSettings v-else-if="section === 'bot-commands'" />
      <section data-v-ui-c4cc81726fbf v-else-if="section === 'audit'" class="panel crm-surface">
        <div data-v-ui-c4cc81726fbf class="panel-head">
          <div data-v-ui-c4cc81726fbf>
            <p data-v-ui-c4cc81726fbf class="kicker">ЦЕНТРАЛЬНАЯ ИСТОРИЯ</p>
            <h2 data-v-ui-c4cc81726fbf>Журнал действий</h2>
            <span data-v-ui-c4cc81726fbf>Последние {{ audit.length }} записей</span>
          </div>
        </div>
        <div data-v-ui-c4cc81726fbf class="audit-table">
          <div data-v-ui-c4cc81726fbf class="audit-row head crm-table-head">
            <span data-v-ui-c4cc81726fbf>Дата</span><span data-v-ui-c4cc81726fbf>Сотрудник</span><span data-v-ui-c4cc81726fbf>Действие</span
            ><span data-v-ui-c4cc81726fbf>Раздел</span><span data-v-ui-c4cc81726fbf>Объект</span><span data-v-ui-c4cc81726fbf>Запрос</span>
          </div>
          <div data-v-ui-c4cc81726fbf
            v-for="entry in audit"
            :key="entry.id"
            class="audit-row crm-data-row crm-table-row"
            @contextmenu.prevent="auditMenu($event, entry)"
          >
            <span data-v-ui-c4cc81726fbf>{{ new Date(entry.createdAt).toLocaleString("ru-RU") }}</span>
            <div data-v-ui-c4cc81726fbf>
              <strong data-v-ui-c4cc81726fbf>{{
                [entry.actor?.firstName, entry.actor?.lastName]
                  .filter(Boolean)
                  .join(" ") || "Система / клиент"
              }}</strong
              ><small data-v-ui-c4cc81726fbf>{{ entry.actor?.email || "Без учётной записи" }}</small>
            </div>
            <span data-v-ui-c4cc81726fbf>{{ actionLabels[entry.action] || entry.action }}</span
            ><span data-v-ui-c4cc81726fbf>{{ resourceLabels[entry.resource] || entry.resource }}</span
            ><span data-v-ui-c4cc81726fbf
              >{{ entry.resourceId || "—"
              }}<small data-v-ui-c4cc81726fbf>{{ fieldNames(entry) }}</small></span
            ><code data-v-ui-c4cc81726fbf>{{ entry.correlationId?.slice(0, 8) || "—" }}</code>
          </div>
          <p data-v-ui-c4cc81726fbf v-if="!audit.length" class="empty">Действий пока нет</p>
        </div>
      </section>
      <section data-v-ui-c4cc81726fbf v-else class="logs-grid">
        <article data-v-ui-c4cc81726fbf class="panel jobs-panel crm-surface">
          <div data-v-ui-c4cc81726fbf class="panel-head">
            <div data-v-ui-c4cc81726fbf>
              <p data-v-ui-c4cc81726fbf class="kicker">ФОНОВЫЕ ОПЕРАЦИИ</p>
              <h2 data-v-ui-c4cc81726fbf>Очередь и выполнения</h2>
              <span data-v-ui-c4cc81726fbf>{{
                logs.queue?.connected ? "Redis подключён" : "Redis недоступен"
              }}</span>
            </div>
            <span data-v-ui-c4cc81726fbf class="queue-health" :class="{ off: !logs.queue?.connected || logs.queue?.workerEnabled === false }">
              <i data-v-ui-c4cc81726fbf></i>{{ !logs.queue?.connected ? "Нет связи" : logs.queue?.workerEnabled === false ? "Автоматика приостановлена" : "Работает" }}
            </span>
          </div>
          <div data-v-ui-c4cc81726fbf class="job-row head crm-table-head crm-responsive-row crm-responsive-head">
            <span data-v-ui-c4cc81726fbf>Операция</span><span data-v-ui-c4cc81726fbf>Состояние</span><span data-v-ui-c4cc81726fbf>Прогресс</span
            ><span data-v-ui-c4cc81726fbf>Попытки</span><span data-v-ui-c4cc81726fbf>Запущена</span><span data-v-ui-c4cc81726fbf></span>
          </div>
          <div data-v-ui-c4cc81726fbf
            v-for="entry in logs.jobs"
            :key="entry.id"
            class="job-row crm-table-row crm-responsive-row"
            @contextmenu.prevent="jobMenu($event, entry)"
          >
            <div data-v-ui-c4cc81726fbf class="crm-responsive-main">
              <strong data-v-ui-c4cc81726fbf>{{ jobLabels[entry.jobName] || entry.jobName }}</strong
              ><small data-v-ui-c4cc81726fbf
                >{{ entry.correlationId.slice(0, 8) }} ·
                {{
                  entry.retryReason || "Подробные данные скрыты в общем журнале"
                }}</small
              >
            </div>
            <span class="crm-responsive-cell" data-label="Состояние" data-v-ui-c4cc81726fbf :class="`job-${entry.status.toLowerCase()}`">{{
              jobStatusLabels[entry.status] || entry.status
            }}</span>
            <div class="crm-responsive-cell" data-label="Прогресс"><div data-v-ui-c4cc81726fbf class="job-progress">
              <i data-v-ui-c4cc81726fbf><em data-v-ui-c4cc81726fbf :style="{ width: `${entry.progress}%` }"></em></i
              ><b data-v-ui-c4cc81726fbf>{{ entry.progress }}%</b>
            </div></div>
            <span class="crm-responsive-cell" data-label="Попытки" data-v-ui-c4cc81726fbf>{{ entry.attempts }} / {{ entry.maxAttempts }}</span>
            <time class="crm-responsive-cell" data-label="Запущена" data-v-ui-c4cc81726fbf>{{ new Date(entry.createdAt).toLocaleString("ru-RU") }}</time>
            <button class="crm-button crm-button--icon crm-responsive-action" data-v-ui-c4cc81726fbf
              v-if="entry.canRetry === true"
              :disabled="!canRetryJob(entry)"
              title="Повторить постановку в очередь"
              aria-label="Повторить постановку в очередь"
              @click="retryJob(entry)"
            >
              <RotateCcw data-v-ui-c4cc81726fbf :size="14" />
            </button>
            <span class="crm-responsive-action" data-v-ui-c4cc81726fbf v-else></span>
          </div>
          <p data-v-ui-c4cc81726fbf v-if="!logs.jobs.length" class="empty">
            Фоновых операций пока не запускалось
          </p>
        </article>
        <article data-v-ui-c4cc81726fbf class="panel crm-surface">
          <div data-v-ui-c4cc81726fbf class="panel-head">
            <div data-v-ui-c4cc81726fbf>
              <p data-v-ui-c4cc81726fbf class="kicker">ОБМЕН ДАННЫМИ</p>
              <h2 data-v-ui-c4cc81726fbf>Журнал синхронизаций</h2>
            </div>
          </div>
          <div data-v-ui-c4cc81726fbf v-for="entry in logs.sync" :key="entry.id" class="log-row crm-data-row">
            <div data-v-ui-c4cc81726fbf>
              <strong data-v-ui-c4cc81726fbf>{{ entry.system }}</strong
              ><small data-v-ui-c4cc81726fbf>{{ entry.action }}</small>
            </div>
            <span data-v-ui-c4cc81726fbf :class="entry.status === 'SUCCESS' ? 'active' : 'blocked'">{{
              entry.status === "SUCCESS" ? "Успешно" : "Ошибка"
            }}</span
            ><time data-v-ui-c4cc81726fbf>{{
              new Date(entry.createdAt).toLocaleString("ru-RU")
            }}</time>
          </div>
          <p data-v-ui-c4cc81726fbf v-if="!logs.sync.length" class="empty">Синхронизаций пока нет</p>
        </article>
        <article data-v-ui-c4cc81726fbf class="panel crm-surface">
          <div data-v-ui-c4cc81726fbf class="panel-head">
            <div data-v-ui-c4cc81726fbf>
              <p data-v-ui-c4cc81726fbf class="kicker">ВНЕШНИЕ КАНАЛЫ</p>
              <h2 data-v-ui-c4cc81726fbf>Подключения</h2>
            </div>
          </div>
          <div data-v-ui-c4cc81726fbf
            v-for="entry in logs.integrations"
            :key="entry.id"
            class="integration-row"
          >
            <i data-v-ui-c4cc81726fbf :class="{ off: !entry.isActive }"></i>
            <div data-v-ui-c4cc81726fbf>
              <strong data-v-ui-c4cc81726fbf>{{ entry.shopName || entry.channel }}</strong
              ><small data-v-ui-c4cc81726fbf>{{ entry.lastError || "Ошибок не зафиксировано" }}</small>
            </div>
            <span data-v-ui-c4cc81726fbf>{{ entry.isActive ? "Подключено" : "Отключено" }}</span>
          </div>
          <p data-v-ui-c4cc81726fbf v-if="!logs.integrations.length" class="empty">
            Подключений пока нет
          </p>
        </article>
      </section>
    </div>
    <input ref="employeeAvatarInput" class="sb-visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" aria-label="Выбрать аватар сотрудника" @change="uploadExistingEmployeeAvatar" />
    <Teleport :disabled="!route.path.startsWith('/crm/')" to="body"><aside data-v-ui-c4cc81726fbf
      v-if="showCreate"
      class="drawer-backdrop admin-dialog-backdrop crm-management-backdrop"
      @click.self="closeCreate"
    >
      <form data-v-ui-c4cc81726fbf ref="createPanel" tabindex="-1" @keydown="createKeys" class="drawer admin-dialog admin-dialog--drawer crm-management-dialog" role="dialog" aria-modal="true" aria-label="Добавить сотрудника" @submit.prevent="createEmployee">
        <header data-v-ui-c4cc81726fbf><div data-v-ui-c4cc81726fbf><p data-v-ui-c4cc81726fbf class="kicker">НОВАЯ УЧЁТНАЯ ЗАПИСЬ</p><h2 data-v-ui-c4cc81726fbf>Добавить сотрудника</h2></div><button class="crm-button crm-button--icon" data-v-ui-c4cc81726fbf type="button" aria-label="Закрыть создание сотрудника" :disabled="mutating" @click="closeCreate"><X data-v-ui-c4cc81726fbf :size="18" /></button></header>
        <div data-v-ui-c4cc81726fbf class="admin-dialog-body fields"><p v-if="mutationError" class="operation-error" role="alert">{{ mutationError }}</p><fieldset class="ui-fieldset-reset crm-stack" :disabled="mutating">
        <label data-v-ui-c4cc81726fbf>Имя<input class="crm-input" data-v-ui-c4cc81726fbf v-model="employee.firstName" required /></label
        ><label data-v-ui-c4cc81726fbf>Фамилия<input class="crm-input" data-v-ui-c4cc81726fbf v-model="employee.lastName" /></label
        ><label data-v-ui-c4cc81726fbf>Должность<input class="crm-input" data-v-ui-c4cc81726fbf v-model="employee.position" placeholder="Например, менеджер продаж" /></label
        ><label data-v-ui-c4cc81726fbf>Отдел<select class="crm-input" data-v-ui-c4cc81726fbf v-model="employee.departmentId"><option data-v-ui-c4cc81726fbf value="">Без отдела</option><option data-v-ui-c4cc81726fbf v-for="department in departments" :key="department.id" :value="department.id">{{ department.name }}</option></select></label
        ><label data-v-ui-c4cc81726fbf>Телефон<input class="crm-input" data-v-ui-c4cc81726fbf v-model="employee.phone" type="tel" placeholder="+7 (999) 000-00-00" /></label
        ><label data-v-ui-c4cc81726fbf>Дата рождения<input class="crm-input" data-v-ui-c4cc81726fbf v-model="employee.birthDate" type="date" /></label
        ><label data-v-ui-c4cc81726fbf>Email<input class="crm-input" data-v-ui-c4cc81726fbf v-model="employee.email" type="email" required /></label
        ><label data-v-ui-c4cc81726fbf>Аватар<input class="crm-input" data-v-ui-c4cc81726fbf type="file" accept="image/jpeg,image/png,image/webp" @change="chooseEmployeeAvatar" /></label
        ><div data-v-ui-c4cc81726fbf v-if="employeeAvatarPreview" class="employee-avatar-preview"><img data-v-ui-c4cc81726fbf :src="employeeAvatarPreview" alt="Предпросмотр аватара" /></div
        ><label data-v-ui-c4cc81726fbf
          >Временный пароль<input class="crm-input" data-v-ui-c4cc81726fbf
            v-model="employee.password"
            type="password"
            minlength="10"
            required /></label
        ><label data-v-ui-c4cc81726fbf
          >Роль<select class="crm-input" data-v-ui-c4cc81726fbf v-model="employee.role">
            <option data-v-ui-c4cc81726fbf v-for="role in access.roles" :key="role" :value="role">
              {{ roleLabels[role] }}
            </option>
          </select></label></fieldset></div><footer data-v-ui-c4cc81726fbf><button class="crm-button" data-v-ui-c4cc81726fbf type="button" :disabled="mutating" @click="closeCreate">Отмена</button><button data-v-ui-c4cc81726fbf class="primary crm-button crm-button--primary" type="submit" :disabled="mutating">{{ mutating ? 'Создаём…' : 'Создать сотрудника' }}</button></footer>
      </form>
    </aside></Teleport>
    <div data-v-ui-c4cc81726fbf v-if="notice" class="toast">{{ notice }}</div>
    <CrmEmployeeAccessReview v-if="showAccessReview && selectedEmployeeId" :employee-id="selectedEmployeeId" @close="showAccessReview = false" />
  </main>
</template>
