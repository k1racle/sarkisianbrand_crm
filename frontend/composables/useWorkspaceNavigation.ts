import { crmDestination, crmLegacyPath, CRM_DESTINATIONS } from '~/shared/crm-workspace';
/** Navigation is presentation only. Backend permissions remain authoritative. */
export type WorkspaceLeaf = {
  id: string;
  label: string;
  to: string;
  roles: readonly string[];
  keywords?: string;
  permission?: string;
  requires?: readonly string[];
  anyOf?: readonly string[];
};
export type WorkspaceGroup = {
  id: string;
  label: string;
  description: string;
  icon: string;
  items: readonly WorkspaceLeaf[];
};
export type WorkspaceDestination = WorkspaceLeaf & { groupId: string; groupLabel: string };
export type WorkspacePreferences = { favorites: string[]; recent: string[]; start: string | null };

/** Shared by the workspace selector and the home screen, in business order. */
export const WORKSPACE_AREAS = [
  { id: 'crm', label: 'CRM', description: 'Продажи, команда, маркетинг, поддержка и настройки', icon: 'Users', groupIds: ['crm', 'sales', 'loyalty', 'referral', 'bloggers', 'partner-documents', 'marketing', 'courses', 'studio', 'support', 'channels', 'reports', 'settings'] },
  { id: 'site', label: 'Админка сайта', description: 'Каталог, страницы, витрина и изображения', icon: 'ShoppingBag', groupIds: ['catalog', 'site', 'media'] },
] as const;

const INTERNAL = ['ADMIN', 'CONTENT_MANAGER', 'MANAGER_B2B', 'MANAGER_SALES', 'MARKETPLACE_MANAGER', 'SUPERVISOR', 'EXECUTIVE', 'IT_SUPPORT', 'CURATOR', 'WAREHOUSE'];
const WEB = ['ADMIN', 'MANAGER_SALES', 'SUPERVISOR', 'WAREHOUSE', 'EXECUTIVE'];
const CATALOG = ['ADMIN', 'CONTENT_MANAGER', 'MANAGER_SALES', 'SUPERVISOR', 'WAREHOUSE', 'EXECUTIVE'];
const CRM = ['ADMIN', 'MANAGER_B2B', 'MANAGER_SALES', 'SUPERVISOR'];
const CRM_READ = [...CRM, 'EXECUTIVE'];
const MARKETING = ['ADMIN', 'MANAGER_SALES', 'SUPERVISOR', 'EXECUTIVE'];
const SITE = ['ADMIN', 'CONTENT_MANAGER', 'SUPERVISOR', 'EXECUTIVE'];
const CHANNELS = ['ADMIN', 'MARKETPLACE_MANAGER', 'SUPERVISOR', 'EXECUTIVE', 'WAREHOUSE'];
const SUPPORT = ['ADMIN', 'IT_SUPPORT', 'SUPERVISOR', 'EXECUTIVE'];
const REPORTS = ['ADMIN', 'EXECUTIVE', 'SUPERVISOR'];
const ADMIN = ['ADMIN'];

/** One registry for rail, toolbar, command search, breadcrumbs and the workspace hub.
 * site-content is the only coordinated new section: parent wires its actual editor.
 * No hypothetical warehouse/refund routes are exposed.
 * Every protected data section uses the same permission keys as its API.
 */
export const WORKSPACE_NAVIGATION: readonly WorkspaceGroup[] = [
  { id: 'courses', label: 'Обучение', description: 'Курсы, ученики, настройки и трансляции.', icon: 'BookOpen', items: [
    { id: 'courses', label: 'Курсы', to: '/crm/courses', permission: 'lms.read', roles: ['ADMIN', 'SUPERVISOR', 'CONTENT_MANAGER', 'EXECUTIVE'], keywords: 'обучение уроки тарифы программа видео презентации' },
    { id: 'course-students', label: 'Ученики', to: '/crm/course-students', permission: 'lms.read', roles: ['ADMIN', 'SUPERVISOR', 'CONTENT_MANAGER', 'EXECUTIVE'], keywords: 'обучение курсы ученики доступ зачисления прогресс' },
    { id: 'course-settings', label: 'Настройки', to: '/crm/course-settings', permission: 'lms.read', roles: ['ADMIN', 'SUPERVISOR', 'CONTENT_MANAGER', 'EXECUTIVE'], keywords: 'обучение курсы настройки оплата касса' },
    { id: 'course-live', label: 'Онлайн-трансляции', to: '/crm/course-live', permission: 'lms.read', requires: ['lms.write'], roles: ['ADMIN', 'SUPERVISOR', 'CONTENT_MANAGER', 'EXECUTIVE'], keywords: 'обучение курсы эфир трансляция видео ведущий' },
  ] },
  {id:'studio',label:'Игра и награды',description:'Условия обмена монет на скидки.',icon:'Gift',items:[{id:'studio-rewards',label:'Награды игры',to:'/crm/studio-rewards',permission:'promotions.read',roles:['ADMIN','CONTENT_MANAGER','MANAGER_SALES','SUPERVISOR','EXECUTIVE'],keywords:'игра студия скидки монеты промокоды награды'}]},
  { id: 'dashboard', label: 'Рабочий стол', description: 'Быстрые переходы и обзор интернет-магазина.', icon: 'LayoutDashboard', items: [
    { id: 'web-dashboard', label: 'Обзор магазина', to: '/admin-workspace/dashboard', permission: 'admin.read', roles: CATALOG },
  ] },
  { id: 'sales', label: 'Продажи', description: 'Заказы интернет-магазина.', icon: 'ShoppingBag', items: [
    { id: 'inventory', label: 'Товары и остатки', to: '/crm/inventory', permission: 'inventory.read', requires: ['oms.read'], roles: ['ADMIN', 'MANAGER_B2B', 'MANAGER_SALES', 'MARKETPLACE_MANAGER', 'SUPERVISOR', 'EXECUTIVE', 'WAREHOUSE'], keywords: 'склад товары артикул sku наличие остатки резервы отгрузить' },
    { id: 'b2b-orders', label: 'Заказы B2B', to: '/crm/b2b-orders', permission: 'oms.read', roles: ['ADMIN', 'MANAGER_B2B', 'MANAGER_SALES', 'MARKETPLACE_MANAGER', 'SUPERVISOR', 'EXECUTIVE', 'WAREHOUSE'], keywords: 'опт компании поставки заказы' },
    { id: 'order-fulfillment', label: 'Сборка и отгрузка', to: '/crm/fulfillment', permission: 'oms.read', roles: ['ADMIN', 'MANAGER_B2B', 'MANAGER_SALES', 'MARKETPLACE_MANAGER', 'SUPERVISOR', 'EXECUTIVE', 'WAREHOUSE'], keywords: 'склад сборка отгрузка исполнение' },
    { id: 'web-orders', label: 'Заказы интернет-магазина', to: '/admin-workspace/orders', permission: 'web_orders.read', roles: WEB, keywords: 'web продажи оплата доставка' },
  ] },
  { id: 'catalog', label: 'Каталог', description: 'Товары, варианты и карточки интернет-магазина.', icon: 'Boxes', items: [
    { id: 'products', label: 'Товары', to: '/admin-workspace/products', permission: 'catalog.read', roles: CATALOG, keywords: 'каталог sku артикул карточки остатки' },
    { id: 'categories', label: 'Категории', to: '/admin-workspace/categories', permission: 'catalog.read', roles: CATALOG, keywords: 'дерево подкатегории фото описание порядок' },
    { id: 'product-badges', label: 'Бейджи товаров', to: '/admin-workspace/product-badges', permission: 'catalog.read', roles: CATALOG, keywords: 'новинка популярное скидка метки' },
  ] },
  { id: 'crm', label: 'CRM', description: 'Клиенты, организации, воронка и задачи команды.', icon: 'Users', items: [
    { id: 'crm-dashboard', label: 'Обзор CRM', to: '/crm/', permission: 'crm.read', roles: INTERNAL },
    { id: 'pipeline', label: 'Воронка продаж', to: '/crm/deals', permission: 'crm.read', roles: CRM_READ, keywords: 'сделки лиды kanban' },
    { id: 'customers', label: 'Клиенты 360°', to: '/crm/customers', permission: 'customers.read', roles: CRM_READ },
    { id: 'web-customers', label: 'Клиенты интернет-магазина', to: '/admin-workspace/customers', permission: 'crm.read', roles: MARKETING },
    { id: 'organizations', label: 'Организации B2B', to: '/crm/organizations', permission: 'customers.read', roles: CRM_READ, keywords: 'компании партнеры' },
    { id: 'tasks', label: 'Задачи', to: '/crm/tasks', permission: 'crm.read', roles: INTERNAL, keywords: 'календарь gantt команда' },
    { id: 'crm-files', label: 'Файлы', to: '/crm/files', permission: 'crm.read', roles: INTERNAL, keywords: 'диск документы папки вложения загрузка' },
    { id: 'work-schedule', label: 'Графики работы', to: '/crm/work-schedule', permission: 'work_schedule.read', roles: INTERNAL, keywords: 'смены работа сотрудники календарь выходные отсутствие расписание' },
    { id: 'work-time', label: 'Рабочее время', to: '/crm/work-time', permission: 'work_time.read', roles: INTERNAL, keywords: 'начать завершить день перерыв фактическое время история часов' },
    { id: 'crm-chat', label: 'Чат команды', to: '/crm/chat', roles: INTERNAL, keywords: 'общение сообщения переписка сотрудники' },
    { id: 'crm-meetings', label: 'Календарь событий', to: '/crm/meetings', permission: 'meetings.read', roles: INTERNAL, keywords: 'мероприятия совещания планёрки собеседования расписание приглашения участие Google Яндекс Apple' },
    { id: 'payment-calendar', label: 'Календарь платежей', to: '/crm/payment-calendar', permission: 'payment_calendar.read', roles: INTERNAL, keywords: 'финансы расходы связь интернет сервер подписка сумма оплата периодичность' },
    { id: 'content-plan', label: 'Контент-план', to: '/crm/content-plan', permission: 'content_plan.read', roles: [...CRM_READ, 'CONTENT_MANAGER'], keywords: 'smm смм контент календарь рилс reels shorts шортс сценарий публикации' },
  ] },
  { id: 'loyalty', label: 'Бонусная программа', description: 'Правила клуба и бонусные счета клиентов.', icon: 'Award', items: [
    { id: 'loyalty-settings', label: 'Настройки программы', to: '/admin-workspace/loyalty-settings', permission: 'loyalty.read', roles: MARKETING, keywords: 'клуб баллы правила sarkisian club начисления' },
    { id: 'loyalty-members', label: 'Участники', to: '/admin-workspace/loyalty-members', permission: 'loyalty.read', roles: MARKETING, keywords: 'клуб счета баланс история бонусы' },
  ] },
  { id: 'referral', label: 'Реферальная программа', description: 'Персональные ссылки и бонусы частным клиентам.', icon: 'UserRoundPlus', items: [
    {id:'referral-settings',label:'Настройки программы',to:'/admin-workspace/referral-settings',roles:MARKETING,permission:'partners.read'},
    {id:'referral-participants',label:'Участники',to:'/admin-workspace/referral-participants',roles:MARKETING,permission:'partners.read'},
    {id:'referral-rewards',label:'Начисления',to:'/admin-workspace/referral-rewards',roles:MARKETING,permission:'partners.read'},
  ] },
  { id: 'bloggers', label: 'Авторы и блогеры', description: 'Партнёры, аналитика, привлечённые организации и выплаты.', icon: 'Users', items: [
    {id:'bloggers-overview',label:'Обзор',to:'/admin-workspace/bloggers-overview',roles:MARKETING,permission:'partners.read'},
    {id:'bloggers-participants',label:'Заявки и партнёры',to:'/admin-workspace/bloggers-participants',roles:MARKETING,permission:'partners.read'},
    {id:'bloggers-registrations',label:'Привлечённые организации',to:'/admin-workspace/bloggers-registrations',roles:MARKETING,permission:'partners.read'},
    {id:'bloggers-rewards',label:'Начисления',to:'/admin-workspace/bloggers-rewards',roles:MARKETING,permission:'partners.read',keywords:'блогеры начисления авторы вознаграждения'},
    {id:'bloggers-payouts',label:'Выплаты',to:'/admin-workspace/bloggers-payouts',roles:['ADMIN','EXECUTIVE'],permission:'partners.payouts',keywords:'выплаты блогерам авторам'},
    {id:'bloggers-settings',label:'Настройки программы',to:'/admin-workspace/bloggers-settings',roles:MARKETING,permission:'partners.read'},
    {id:'bloggers-gifts',label:'Подарки авторам',to:'/crm/bloggers/gifts',roles:['ADMIN','SUPERVISOR','EXECUTIVE'],permission:'partners.write',keywords:'товары подарок блогеру автору бесплатная отправка сборка склад'},
  ] },
  { id: 'partner-documents', label: 'Документы партнёров', description: 'Общие документы для блогеров и участников реферальной программы.', icon: 'FileSignature', items: [
    { id: 'partner-documents-settings', label: 'Шаблоны, генератор и подпись', to: '/crm/partners/documents', roles: ['ADMIN','SUPERVISOR','EXECUTIVE'], permission: 'partners.write', keywords: 'договоры документы шаблоны генератор SMS ПЭП ИП ООО рефералы блогеры' },
  ] },
  { id: 'marketing', label: 'Маркетинг', description: 'Промокоды и подарочные карты.', icon: 'Megaphone', items: [
    { id: 'contact-messages', label: 'Сообщения с сайта', to: '/admin-workspace/contact-messages', permission: 'crm.read', roles: MARKETING, keywords: 'контакты форма обратной связи письма обращения' },
    { id: 'promotions', label: 'Промокоды', to: '/admin-workspace/promotions', permission: 'promotions.read', roles: MARKETING, keywords: 'скидки акции' },
    { id: 'gift-cards', label: 'Подарочные карты', to: '/admin-workspace/gift-cards', anyOf: ['gift_card_product.read', 'gift_cards.read'], roles: MARKETING, keywords: 'сертификаты номиналы' },
  ] },
  { id: 'site', label: 'Сайт', description: 'Витрина, содержание страниц и навигация магазина.', icon: 'Palette', items: [
    { id: 'site-content', label: 'Контент сайта', to: '/admin-workspace/site-content', permission: 'catalog.read', roles: SITE, keywords: 'главная блоки тексты' },
    { id: 'pages', label: 'Страницы сайта', to: '/admin-workspace/pages', permission: 'catalog.read', roles: SITE, keywords: 'доставка контакты оферта политика' },
    { id: 'catalog-menu', label: 'Меню каталога', to: '/admin-workspace/catalog-menu', permission: 'catalog.read', roles: SITE, keywords: 'категории навигация' },
  ] },
  { id: 'support', label: 'Поддержка', description: 'Заявки, очереди и база знаний helpdesk.', icon: 'Headphones', items: [
    { id: 'helpdesk', label: 'Обзор поддержки', to: '/helpdesk/overview', permission: 'helpdesk.read', roles: SUPPORT },
    { id: 'tickets', label: 'Все заявки', to: '/helpdesk/tickets', permission: 'helpdesk.read', roles: SUPPORT },
    { id: 'queues', label: 'Очереди', to: '/helpdesk/queues', permission: 'helpdesk.read', roles: SUPPORT },
    { id: 'knowledge', label: 'База знаний', to: '/helpdesk/knowledge', permission: 'helpdesk.read', roles: SUPPORT },
  ] },
  { id: 'channels', label: 'Маркетплейсы', description: 'Обзор маркетплейсов и настройки подключений.', icon: 'Cable', items: [
    { id: 'channel-dashboard', label: 'Обзор маркетплейсов', to: '/crm-marketplaces/overview', permission: 'marketplace.read', roles: CHANNELS },
    { id: 'channel-orders', label: 'Заказы маркетплейсов', to: '/crm-marketplaces/orders', permission: 'marketplace.read', roles: CHANNELS, keywords: 'ozon wb wildberries каналы продажи' },
    { id: 'channel-integrations', label: 'Подключения каналов', to: '/crm-marketplaces/integrations', permission: 'marketplace.read', roles: CHANNELS },
  ] },
  { id: 'reports', label: 'Отчёты', description: 'Результаты компании, продажи и клиентская аналитика.', icon: 'BarChart3', items: [
    { id: 'leadership', label: 'Результаты компании', to: '/leadership/overview', permission: 'leadership.read', roles: REPORTS },
    { id: 'sales-report', label: 'Отчёт по продажам', to: '/leadership/sales', permission: 'leadership.read', roles: REPORTS },
    { id: 'customers-report', label: 'Отчёт по клиентам', to: '/leadership/customers', permission: 'leadership.read', roles: REPORTS },
  ] },
  { id: 'settings', label: 'Настройки', description: 'Доступ, сотрудники, интеграции и журналы экосистемы.', icon: 'Settings', items: [
    { id: 'system-overview', label: 'Обзор системы', to: '/system-settings/overview', permission: 'system.manage', roles: ADMIN },
    { id: 'salon-subscription', label: 'Подписка салонов', to: '/system-settings/salon-subscription', permission: 'system.manage', roles: ADMIN, keywords: 'тариф цена онлайн запись виджет салон подписка' },
    { id: 'accounts', label: 'Учётные записи', to: '/system-settings/accounts', permission: 'system.manage', roles: ADMIN },
    { id: 'trash', label: 'Корзина данных', to: '/system-settings/trash', permission: 'system.manage', roles: ADMIN },
    { id: 'departments', label: 'Отделы', to: '/crm/settings/departments', permission: 'system.manage', roles: ADMIN, keywords: 'команда структура руководитель подразделения' },
    { id: 'staff', label: 'Сотрудники', to: '/system-settings/staff', permission: 'system.manage', roles: ADMIN },
    { id: 'access', label: 'Роли и права', to: '/system-settings/access', permission: 'system.manage', roles: ADMIN },
    { id: 'integrations', label: 'Интеграции системы', to: '/system-settings/integrations', permission: 'system.manage', roles: ADMIN },
    { id: 'bot-commands', label: 'Команды ботов', to: '/system-settings/bot-commands', permission: 'system.manage', roles: ADMIN },
    { id: 'audit', label: 'Журнал действий', to: '/system-settings/audit', permission: 'system.manage', roles: ADMIN },
    { id: 'logs', label: 'Технические журналы', to: '/system-settings/logs', permission: 'system.manage', roles: ADMIN },
  ] },
  { id: 'media', label: 'Медиатека', description: 'Общие изображения и файлы для редакторов.', icon: 'Images', items: [
    { id: 'media-library', label: 'Медиатека', to: '/media-library', permission: 'media.read', roles: INTERNAL, keywords: 'файлы изображения фото загрузки' },
  ] },
];

export function buildWorkspaceNavigation(role?: string | null, can: (permission?: string) => boolean = () => true): WorkspaceGroup[] {
  if (!role || !INTERNAL.includes(role)) return [];
  const order = ['dashboard', 'sales', 'catalog', 'site', 'loyalty', 'referral', 'bloggers', 'partner-documents', 'marketing', 'crm', 'support', 'channels', 'reports', 'media', 'settings'];
  return WORKSPACE_NAVIGATION.map(group => ({ ...group, items: group.items.filter(item => item.roles.includes(role) && can(item.permission) && (item.requires || []).every(key => can(key)) && (!item.anyOf?.length || item.anyOf.some(key => can(key)))).map(item => {
    const destination = CRM_DESTINATIONS.find(destination => destination.id === item.id);
    return { ...item, label: destination?.label || item.label, keywords: `${item.keywords || ''} ${item.label} ${destination?.group || ''}`, to: destination?.path || item.to };
  }) })).filter(group => group.items.length).sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
}
export function flattenWorkspaceNavigation(groups: readonly WorkspaceGroup[]): WorkspaceDestination[] {
  return groups.flatMap(group => group.items.map(item => ({ ...item, groupId: group.id, groupLabel: group.label })));
}
const DEFAULT_SECTIONS: Record<string, string> = { '/admin-workspace': 'dashboard', '/crm-marketplaces': 'dashboard', '/helpdesk': 'overview', '/leadership': 'overview', '/system-settings': 'overview' };
export function findWorkspaceLeaf(groups: readonly WorkspaceGroup[], path: string, section?: unknown): WorkspaceDestination | null {
  const crm = crmDestination(crmLegacyPath(path, section) || path);
  if (crm) return flattenWorkspaceNavigation(groups).find(item => item.id === crm.id) || null;
  if (Array.isArray(section)) return null;
  const current = String(section || DEFAULT_SECTIONS[path] || '');
  const destination = DEFAULT_SECTIONS[path] ? `${path}/${path === '/crm-marketplaces' && ['dashboard', 'settings'].includes(current) ? current === 'settings' ? 'integrations' : 'overview' : current}` : path;
  return flattenWorkspaceNavigation(groups).find(item => {
    const [itemPath, query] = item.to.split('?');
    return itemPath === destination && (!query || (new URLSearchParams(query).get('section') || '') === current);
  }) || null;
}
export function searchWorkspaceLeaves(groups: readonly WorkspaceGroup[], query: string): WorkspaceDestination[] {
  const terms = query.trim().toLocaleLowerCase('ru-RU').replace(/ё/g, 'е').split(/\s+/).filter(Boolean);
  return flattenWorkspaceNavigation(groups).filter(item => {
    const text = `${item.label} ${item.groupLabel} ${item.keywords || ''}`.toLocaleLowerCase('ru-RU').replace(/ё/g, 'е');
    return terms.every(term => text.includes(term));
  });
}
export function sanitizeWorkspacePreferences(value: unknown, groups: readonly WorkspaceGroup[]): WorkspacePreferences {
  const allowed = new Set(flattenWorkspaceNavigation(groups).map(item => item.id));
  const source = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const ids = (data: unknown, limit: number) => Array.isArray(data) ? [...new Set(data.filter((id): id is string => typeof id === 'string' && allowed.has(id)))].slice(0, limit) : [];
  return { favorites: ids(source.favorites, 12), recent: ids(source.recent, 8), start: typeof source.start === 'string' && allowed.has(source.start) ? source.start : null };
}

export function useWorkspaceNavigation() {
  const route = useRoute();
  const { user } = useWorkspaceSession();
  const access = useWorkspaceAccess();
  const confirmedGroups = ref<WorkspaceGroup[]>([]);
  const navigationOwner = computed(() => `${user.value?.id || ''}:${user.value?.role || ''}`);
  watch(navigationOwner, () => { confirmedGroups.value = []; }, { flush: 'sync' });
  watch(access.ready, ready => {
    if (ready) confirmedGroups.value = buildWorkspaceNavigation(user.value?.role, access.can);
  }, { immediate: true, flush: 'sync' });
  const groups = computed(() => {
    const allowed = access.ready.value ? buildWorkspaceNavigation(user.value?.role, access.can) : confirmedGroups.value;
    const siteEditor = route.path.startsWith('/admin-workspace') || route.path === '/media-library';
    return siteEditor ? allowed.filter(group => ['dashboard', 'catalog', 'site', 'media'].includes(group.id)) : allowed;
  });
  const leaves = computed(() => flattenWorkspaceNavigation(groups.value));
  const active = computed(() => findWorkspaceLeaf(groups.value, route.path, route.query.section));
  const preferences = useState<WorkspacePreferences>('workspace-navigation-preferences', () => ({ favorites: [], recent: [], start: null }));
  const owner = useState<string>('workspace-navigation-preferences-owner', () => '');
  const paletteOpen = useState<boolean>('workspace-navigation-palette-open', () => false);
  const storageKey = () => user.value?.id ? `sarkisian-workspace-navigation:v1:${encodeURIComponent(user.value.id)}` : null;
  const resolved = computed(() => sanitizeWorkspacePreferences(preferences.value, groups.value));
  const favorites = computed(() => resolved.value.favorites.flatMap(id => leaves.value.filter(item => item.id === id)));
  const recent = computed(() => resolved.value.recent.flatMap(id => leaves.value.filter(item => item.id === id)));
  const start = computed(() => leaves.value.find(item => item.id === resolved.value.start) || null);
  const breadcrumbs = computed(() => active.value && active.value.id !== 'workspace' ? [
    { label: 'Админка сайта', to: '/admin-workspace/dashboard' },
    ...(active.value.groupLabel !== 'Рабочий стол' ? [{ label: active.value.groupLabel, to: groups.value.find(group => group.id === active.value!.groupId)?.items[0]?.to || '/workspace' }] : []),
    { label: active.value.label, to: active.value.to },
  ] : [{ label: 'Админка сайта', to: '/admin-workspace/dashboard' }]);
  function hydratePreferences() {
    if (!import.meta.client || !access.ready.value) return;
    const key = storageKey();
    if (owner.value === key) return;
    owner.value = key || '';
    let data: unknown = null;
    try { data = key ? JSON.parse(localStorage.getItem(key) || 'null') : null; } catch { /* Private browsing/storage failures are non-fatal. */ }
    preferences.value = sanitizeWorkspacePreferences(data, groups.value);
  }
  function persistPreferences() {
    if (!import.meta.client || !storageKey() || !access.ready.value) return;
    preferences.value = sanitizeWorkspacePreferences(preferences.value, groups.value);
    try { localStorage.setItem(storageKey()!, JSON.stringify(preferences.value)); } catch { /* No API fallback or personal-data writes. */ }
  }
  function toggleFavorite(id: string) {
    hydratePreferences();
    if (!leaves.value.some(item => item.id === id)) return;
    const ids = resolved.value.favorites;
    preferences.value = { ...resolved.value, favorites: ids.includes(id) ? ids.filter(value => value !== id) : [...ids.slice(0, 11), id] };
    persistPreferences();
  }
  function setStart(id: string | null) {
    hydratePreferences();
    if (id !== null && !leaves.value.some(item => item.id === id)) return;
    preferences.value = { ...resolved.value, start: id };
    persistPreferences();
  }
  function rememberCurrent() {
    if (!access.ready.value) return;
    hydratePreferences();
    if (!active.value || active.value.id === 'workspace') return;
    preferences.value = { ...resolved.value, recent: [active.value.id, ...resolved.value.recent.filter(id => id !== active.value!.id)].slice(0, 8) };
    persistPreferences();
  }
  onMounted(rememberCurrent);
  watch(() => `${user.value?.id || ''}:${user.value?.role || ''}:${route.fullPath}`, rememberCurrent);
  watch(access.ready, ready => { if (ready) rememberCurrent(); });
  return { groups, leaves, active, breadcrumbs, favorites, recent, start, paletteOpen, toggleFavorite, setStart, search: (query: string) => searchWorkspaceLeaves(groups.value, query) };
}
