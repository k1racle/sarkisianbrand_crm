<script setup lang="ts">
import { ChevronRight, LogOut, Menu, MessageCircle, PanelLeftClose, PanelLeftOpen, Search, Star, WifiOff, X } from '@lucide/vue';
const route = useRoute();
const router = useRouter();
const { user, token, endSession, request } = useWorkspaceSession();
const { items, groups, active, favorites, home, search, toggleFavorite } = useCrmNavigation();
const access = useWorkspaceAccess();
const { unread, toggleChat, isOpen: chatOpen, connectRealtime, refreshUnread, disconnectRealtime } = usePlatformChat();
const { openProfile } = useUserProfilePanel();
const { online } = useCrmPwa();
const signingOut = useState<boolean>('workspace-signing-out', () => false);
const menuOpen = ref(false);
const railCollapsed = useCookie<boolean>('sarkisian-crm-sidebar-compact', { default: () => false, sameSite: 'lax', maxAge: 60 * 60 * 24 * 180 });
const navigationCollapsed = useCookie<boolean>('sarkisian-crm-navigation-collapsed', { default: () => false, sameSite: 'lax', maxAge: 60 * 60 * 24 * 180 });
const searchOpen = ref(false);
const query = ref('');
const orderDestination = computed(() => items.value.find(item => item.id === 'b2b-orders') || items.value.find(item => item.id === 'web-orders'));
const primaryNavigation = computed(() => ['crm-dashboard', 'customers', 'pipeline', 'tasks', 'crm-meetings']
  .flatMap(id => items.value.filter(item => item.id === id)));
const primaryName: Record<string, string> = { 'crm-dashboard': 'Мой день', customers: 'Клиенты', pipeline: 'Сделки', 'b2b-orders': 'Заказы', 'web-orders': 'Заказы', tasks: 'Задачи', 'crm-meetings': 'Календарь', courses: 'Обучение' };
const favoriteShortcuts = computed(() => favorites.value.filter(favorite => !primaryNavigation.value.some(item => item.id === favorite.id)));
const shortcutItems = computed(() => favoriteShortcuts.value);
const remainingGroups = computed(() => {
  const pinned = new Set([...primaryNavigation.value, ...shortcutItems.value].map(item => item.id));
  return groups.value.map(group => ({
    ...group,
    entries: group.entries.flatMap(entry => {
      if (entry.item) return pinned.has(entry.item.id) ? [] : [entry];
      const children = (entry.children || []).filter(item => !pinned.has(item.id));
      return children.length ? [{ ...entry, children }] : [];
    }),
  })).filter(group => group.entries.length);
});
const expandedGroup = ref('');
watch(() => active.value?.id, () => {
  const current = active.value;
  const pinned = new Set([...primaryNavigation.value, ...shortcutItems.value].map(item => item.id));
  expandedGroup.value = current?.group && current.group !== 'Мой день' && !pinned.has(current.id) ? current.group : '';
}, { immediate: true });
function toggleGroup(label: string) {
  expandedGroup.value = expandedGroup.value === label ? '' : label;
}
const initials = computed(() => [user.value?.firstName?.[0], user.value?.lastName?.[0]].filter(Boolean).join('').toLocaleUpperCase('ru-RU') || user.value?.email?.[0]?.toLocaleUpperCase('ru-RU') || 'Я');
const { panel: menuPanel, keyboard: menuKeys } = useCatalogDialog(computed(() => menuOpen.value), () => { menuOpen.value = false; });
const { panel: searchPanel, keyboard: searchKeys } = useCatalogDialog(computed(() => searchOpen.value), () => { searchOpen.value = false; });
const searchInput = ref<HTMLInputElement | null>(null);
const results = computed(() => search(query.value));
const recordGroups = ref<any[]>([]);
const recordsLoading = ref(false);
const recordsError = ref('');
let recordsVersion = 0;
let recordsTimer: ReturnType<typeof setTimeout> | undefined;
const hasDestination = (...ids: string[]) => ids.some(id => items.value.some(item => item.id === id));
const personName = (row: any) => [row.firstName, row.lastName].filter(Boolean).join(' ') || row.email || row.phone || 'Без имени';
function orderLink(row: any) {
  if (['OZON', 'WILDBERRIES'].includes(row.source) && hasDestination('channel-orders')) return { path:'/crm/marketplaces/orders', query:{ order:row.id } };
  if (row.source === 'WEB' && hasDestination('web-orders')) return { path:'/crm/orders', query:{ order:row.id } };
  return { path:'/crm/b2b-orders', query:{ order:row.id } };
}
async function loadRecords(text: string) {
  const version = ++recordsVersion;
  recordsLoading.value = true; recordsError.value = '';
  const sources: any[] = [
    hasDestination('customers') && { key:'customers', label:'Клиенты', icon:'ContactRound', run:() => request('/customer-360/customers', { query:{ search:text, limit:5 } }), map:(row:any) => ({ id:row.id, title:personName(row), detail:[row.email,row.phone].filter(Boolean).join(' · '), to:{ path:'/crm/customers', query:{ customer:row.id } } }) },
    hasDestination('organizations') && { key:'organizations', label:'Организации', icon:'Building2', run:() => request('/customer-360/organizations', { query:{ search:text, limit:5 } }), map:(row:any) => ({ id:row.id, title:row.name, detail:[row.legalName,row.inn && `ИНН ${row.inn}`].filter(Boolean).join(' · '), to:{ path:'/crm/organizations', query:{ search:row.name } } }) },
    hasDestination('pipeline') && { key:'deals', label:'Сделки', icon:'Kanban', run:() => request('/crm/leads', { query:{ search:text, limit:5 } }), map:(row:any) => ({ id:row.id, title:row.title, detail:row.contactName || row.contactEmail || row.contactPhone || 'Сделка', to:{ path:'/crm/deals', query:{ lead:row.id } } }) },
    hasDestination('b2b-orders','web-orders','channel-orders') && { key:'orders', label:'Заказы', icon:'ShoppingBag', run:() => request('/oms/orders/list', { query:{ search:text, limit:5, page:1 } }), map:(row:any) => ({ id:row.id, title:row.orderNumber || row.externalId, detail:row.organization?.name || row.buyerName || row.buyerEmail || 'Заказ', to:orderLink(row) }) },
    hasDestination('tasks') && { key:'tasks', label:'Задачи', icon:'ListTodo', run:() => request('/crm/tasks', { query:{ search:text, limit:5 } }), map:(row:any) => ({ id:row.id, title:row.title, detail:row.assignedTo ? personName(row.assignedTo) : 'Без ответственного', to:{ path:'/crm/tasks', query:{ task:row.id } } }) },
    ...(['PERSONAL','TEAM'] as const).filter(() => hasDestination('crm-files')).map(scope => ({ key:`files-${scope}`, label:scope === 'TEAM' ? 'Файлы команды' : 'Мои файлы', icon:'FolderOpen', run:() => request('/crm/drive', { query:{ search:text, scope, view:'files' } }), map:(row:any) => ({ id:row.id, title:row.name, detail:row.kind === 'FOLDER' ? 'Папка' : row.mime, to:{ path:'/crm/files', query:{ search:row.name, scope } } }) })),
  ].filter(Boolean);
  const responses = await Promise.allSettled(sources.map(source => source.run()));
  if (version !== recordsVersion || query.value.trim() !== text) return;
  recordGroups.value = sources.flatMap((source, index) => {
    const response = responses[index];
    if (response.status !== 'fulfilled') return [];
    const rows = Array.isArray(response.value) ? response.value : response.value?.items || [];
    return [{ key:source.key, label:source.label, icon:source.icon, items:rows.slice(0, 5).map(source.map) }];
  }).filter(group => group.items.length);
  if (responses.some(response => response.status === 'rejected')) recordsError.value = 'Часть источников сейчас недоступна. Показаны доступные результаты.';
  recordsLoading.value = false;
}
watch(query, value => {
  if (recordsTimer) clearTimeout(recordsTimer);
  const text = value.trim();
  recordsVersion++;
  if (text.length < 2) { recordGroups.value = []; recordsLoading.value = false; recordsError.value = ''; return; }
  recordsTimer = setTimeout(() => void loadRecords(text), 300);
});
const tabs = computed(() => {
  const priority = ['crm-dashboard', 'customers', orderDestination.value?.id].filter(Boolean);
  const primary = priority.flatMap(id => items.value.filter(item => item.id === id));
  return [...primary, ...search('').filter(item => !priority.includes(item.id))].slice(0, 3);
});
const tabName: Record<string, string> = { ...primaryName };
const fullName = computed(() => [user.value?.firstName, user.value?.lastName].filter(Boolean).join(' ') || 'Мой профиль');
function openSearch() { menuOpen.value = false; query.value = ''; searchOpen.value = true; }
async function signOut() {
  if (signingOut.value) return;
  signingOut.value = true;
  try {
    const failure = await router.push('/crm/login');
    if (!failure) { disconnectRealtime(); await endSession(); }
  } finally { signingOut.value = false; }
}
function shortcuts(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    if (searchOpen.value) { searchInput.value?.focus(); return; }
    if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
    openSearch();
  }
}
function resize() { if (window.innerWidth >= 1024) menuOpen.value = false; }
watch(() => route.fullPath, () => { menuOpen.value = false; searchOpen.value = false; });
watch(searchOpen, async open => { if (open) { await nextTick(); searchInput.value?.focus(); } });
watch(() => user.value?.forcePasswordChange, required => { if (required) openProfile(); });
watch(() => `${user.value?.id || ''}:${token.value}`, () => { void access.refresh(); if (token.value) connectRealtime(); else disconnectRealtime(); });
let poll: ReturnType<typeof setInterval> | undefined;
onMounted(() => {
  void access.ensure(); connectRealtime(); void refreshUnread();
  if (user.value?.forcePasswordChange) openProfile();
  poll = setInterval(refreshUnread, 60000);
  window.addEventListener('keydown', shortcuts);
  window.addEventListener('resize', resize);
});
onBeforeUnmount(() => { recordsVersion++; if (recordsTimer) clearTimeout(recordsTimer); if (poll) clearInterval(poll); window.removeEventListener('keydown', shortcuts); window.removeEventListener('resize', resize); });
</script>
<template>
  <div class="crm-app" :class="{ 'crm-app--compact': railCollapsed }">
    <a href="#crm-content" class="crm-skip-link">Перейти к содержимому</a>
    <div v-if="menuOpen" class="crm-menu-backdrop" @click="menuOpen = false" />
    <aside ref="menuPanel" class="crm-app-sidebar" :class="{ 'is-open': menuOpen, 'crm-sidebar--collapsed': navigationCollapsed }" :role="menuOpen ? 'dialog' : undefined" :aria-modal="menuOpen ? true : undefined" aria-label="Разделы CRM" tabindex="-1" @keydown="menuOpen && menuKeys($event)">
      <CrmLiquidMaterial class="crm-sidebar-material" :displacement="52" :blur="7" :saturation="160" mode="prominent" />
      <header class="crm-brand"><NuxtLink :to="home" aria-label="SARKISIAN CRM — рабочий стол"><img class="crm-brand-mark" src="/crm/pwa/icon.svg?v=brand2" width="42" height="42" alt="" /><span>SARKISIAN<small>Рабочее пространство</small></span></NuxtLink><button type="button" class="crm-icon-button crm-rail-toggle" :aria-label="railCollapsed ? 'Развернуть меню CRM' : 'Свернуть меню CRM'" :title="railCollapsed ? 'Развернуть меню' : 'Свернуть меню'" :aria-expanded="!railCollapsed" @click="railCollapsed = !railCollapsed"><PanelLeftOpen v-if="railCollapsed" :size="18" /><PanelLeftClose v-else :size="18" /></button><button type="button" class="crm-icon-button crm-close-menu" aria-label="Закрыть разделы CRM" @click="menuOpen = false"><X :size="20" /></button></header>
      <button class="crm-sidebar-search" type="button" title="Найти раздел CRM · Ctrl K" @click="openSearch"><Search :size="17" /><span>Найти в CRM</span><kbd>Ctrl K</kbd></button>
      <nav class="crm-navigation" aria-label="Основная навигация CRM">
        <section class="crm-primary-navigation" aria-label="Основные разделы">
          <NuxtLink v-for="item in primaryNavigation" :key="item.id" :to="item.to" :title="primaryName[item.id] || item.label" :aria-current="active?.id === item.id ? 'page' : undefined" @click="menuOpen = false"><WorkspaceSectionIcon :name="item.icon" :size="18" /><span>{{ primaryName[item.id] || item.label }}</span></NuxtLink>
        </section>
        <section v-if="shortcutItems.length" class="crm-shortcuts"><h2><Star v-if="favorites.length" :size="14" />{{ favorites.length ? 'Избранное' : 'Быстрый доступ' }}</h2><NuxtLink v-for="item in shortcutItems" :key="item.id" :to="item.to" :title="item.label" :aria-current="active?.id === item.id ? 'page' : undefined" @click="menuOpen = false"><WorkspaceSectionIcon :name="item.icon" :size="18" /><span>{{ item.label }}</span></NuxtLink></section>
        <div class="crm-workspace-navigation">
          <section v-for="(group, groupIndex) in remainingGroups" :key="group.label" :aria-label="group.label" :data-expanded="expandedGroup === group.label">
            <h2><button class="crm-button crm-nav-group-toggle" type="button" :aria-expanded="expandedGroup === group.label" :aria-controls="`crm-nav-group-${groupIndex}`" @click="toggleGroup(group.label)"><span>{{ group.label }}</span><ChevronRight :size="16" :class="{ 'is-expanded': expandedGroup === group.label }" /></button></h2>
            <div v-show="expandedGroup === group.label" :id="`crm-nav-group-${groupIndex}`" class="crm-nav-group-items">
            <template v-for="entry in group.entries" :key="entry.id">
              <NuxtLink v-if="entry.item" :to="entry.item.to" :title="entry.label" :aria-current="active?.id === entry.item.id ? 'page' : undefined" @click="menuOpen = false"><WorkspaceSectionIcon :name="entry.icon" :size="20" /><span>{{ entry.label }}</span></NuxtLink>
              <div v-else class="crm-nav-module" :data-module="entry.id" :data-active="active?.parent === entry.id || undefined">
                <div class="crm-nav-module-label" :title="entry.label"><WorkspaceSectionIcon :name="entry.icon" :size="20" /><span>{{ entry.label }}</span></div>
                <div class="crm-nav-children"><NuxtLink v-for="item in entry.children" :key="item.id" :to="item.to" :title="item.label" :aria-current="active?.id === item.id ? 'page' : undefined" @click="menuOpen = false"><WorkspaceSectionIcon :name="item.icon" :size="18" /><span>{{ item.label }}</span></NuxtLink></div>
              </div>
            </template>
            </div>
          </section>
        </div>
        <p v-if="!items.length" class="crm-menu-empty">Для вашей роли пока нет доступных разделов CRM.</p>
      </nav>
      <button class="crm-button crm-navigation-collapse" type="button" :aria-expanded="!navigationCollapsed" :title="navigationCollapsed ? 'Показать разделы' : 'Свернуть разделы'" @click="navigationCollapsed = !navigationCollapsed"><ChevronRight :size="18" :class="{ 'is-collapsed': navigationCollapsed }" /><span>{{ navigationCollapsed ? 'Показать разделы' : 'Свернуть разделы' }}</span></button>
      <div class="crm-sidebar-tools"><CrmInstallButton /></div>
      <footer class="crm-sidebar-footer"><button class="crm-sidebar-profile" type="button" :title="fullName" @click="openProfile"><span class="crm-profile-avatar" aria-hidden="true">{{ initials }}</span><span>{{ fullName }}<small>Мой профиль</small></span></button><button class="crm-sidebar-signout" type="button" aria-label="Выйти из CRM" title="Выйти из CRM" :disabled="signingOut" @click="signOut"><LogOut :size="18" /></button></footer>
    </aside>
    <div class="workspace-frame crm-frame" :inert="menuOpen || searchOpen || undefined">
      <header class="crm-topbar">
        <CrmLiquidMaterial class="crm-topbar-material" :displacement="40" :blur="5" :saturation="155" mode="prominent" />
        <NuxtLink :to="home" class="crm-mobile-brand" aria-label="SARKISIAN CRM — рабочий стол"><img src="/crm/pwa/icon.svg?v=brand2" width="32" height="32" alt="" /><span>CRM</span></NuxtLink>
        <button class="crm-icon-button crm-topbar-menu" type="button" aria-label="Открыть главное меню" :aria-expanded="menuOpen" @click="menuOpen = true"><Menu :size="20" /></button>
        <div class="crm-section-title"><span class="crm-topbar-wordmark">SARKISIAN CRM</span><ChevronRight class="crm-topbar-divider" :size="14" /><CrmSectionNavigation mode="breadcrumb" /></div>
        <div class="crm-topbar-actions"><CrmDensityToggle /><CrmThemeToggle /><button type="button" class="crm-icon-button crm-search-button" aria-label="Найти раздел CRM" @click="openSearch"><Search :size="20" /><span>Найти раздел</span><kbd>⌘ / Ctrl K</kbd></button><button type="button" class="crm-icon-button" aria-label="Открыть чат команды" :aria-expanded="chatOpen" @click="toggleChat"><MessageCircle :size="20" /><span v-if="unread" class="crm-unread">{{ unread > 99 ? '99+' : unread }}</span></button><CrmNotificationCenter /><button v-if="active" type="button" class="crm-icon-button crm-favorite-button" :aria-label="favorites.some(item => item.id === active!.id) ? 'Убрать из избранного' : 'Добавить в избранное'" :aria-pressed="favorites.some(item => item.id === active!.id)" @click="toggleFavorite(active.id)"><Star :size="20" /></button><CrmInstallButton /></div>
      </header>
      <p v-if="!online" class="crm-offline-notice" role="status"><WifiOff :size="18" />Нет соединения. Проверьте интернет перед сохранением изменений.</p>
      <div id="crm-content" tabindex="-1" class="crm-content-anchor" />
      <CrmAccessBoundary>
        <div class="crm-workspace-content">
        <CrmSectionNavigation mode="tabs" />
        <slot />
        </div>
      </CrmAccessBoundary>
    </div>
    <nav class="crm-mobile-tabs" aria-label="Быстрая навигация CRM" :inert="menuOpen || searchOpen || undefined"><CrmLiquidMaterial class="crm-mobile-material" :displacement="42" :blur="6" :saturation="155" mode="prominent" /><NuxtLink v-for="item in tabs" :key="item.id" :to="item.to" :aria-label="tabName[item.id] || item.label" :title="tabName[item.id] || item.label" :aria-current="active?.id === item.id ? 'page' : undefined"><WorkspaceSectionIcon :name="item.icon" :size="21" /><span :class="{'crm-mobile-label-full--day':item.id==='crm-dashboard'}">{{ tabName[item.id] || item.label }}</span><span v-if="item.id==='crm-dashboard'" class="crm-mobile-label-short" aria-hidden="true">День</span></NuxtLink><button class="crm-navigation-action" type="button" aria-label="Открыть разделы CRM" :aria-expanded="menuOpen" @click="menuOpen = true"><Menu :size="21" /><span>Ещё</span></button></nav>
    <WorkspaceContextMenu />
    <PlatformChatDrawer />
    <UserProfileDrawer mode="workspace" />
    <Teleport to="body"><div v-if="searchOpen" class="crm-dialog-backdrop" @click.self="searchOpen = false"><section ref="searchPanel" class="crm-search-dialog" role="dialog" aria-modal="true" aria-labelledby="crm-search-title" tabindex="-1" @keydown="searchKeys">
      <header><h2 id="crm-search-title">Поиск по CRM</h2><button type="button" class="crm-icon-button" aria-label="Закрыть поиск" @click="searchOpen = false"><X :size="22" /></button></header>
      <label class="crm-search-field"><Search :size="20" /><input class="crm-input" ref="searchInput" v-model="query" type="search" aria-label="Поиск по CRM" placeholder="Раздел, клиент, номер заказа, задача…" /></label>
      <nav aria-label="Результаты поиска CRM">
        <NuxtLink v-for="item in results" :key="item.id" :to="item.to" @click="searchOpen = false"><span><strong>{{ item.label }}</strong><small>{{ [item.group, item.parentLabel].filter(Boolean).join(' / ') }}</small></span><ChevronRight :size="18" /></NuxtLink>
        <div v-if="query.trim().length >= 2" class="crm-search-records">
          <p v-if="recordsLoading" role="status">Ищем данные в доступных разделах…</p>
          <section v-for="group in recordGroups" :key="group.key" class="crm-search-record-group" :aria-label="group.label"><h3><WorkspaceSectionIcon :name="group.icon" :size="16" />{{ group.label }}</h3><NuxtLink v-for="record in group.items" :key="record.id" :to="record.to" class="crm-search-record" @click="searchOpen = false"><span><strong>{{ record.title }}</strong><small>{{ record.detail }}</small></span><ChevronRight :size="18" /></NuxtLink></section>
          <p v-if="recordsError" role="status">{{ recordsError }}</p>
          <p v-if="!recordsLoading && !results.length && !recordGroups.length && !recordsError">Ничего не найдено. Проверьте запрос.</p>
        </div>
      </nav>
    </section></div></Teleport>
  </div>
</template>
