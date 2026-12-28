<script setup lang="ts">
import { Menu, X } from '@lucide/vue';
import { safeSiteContentUrl } from '~/shared/site-content';

const route = useRoute();
const scrolled = ref(false);
const menuOpen = ref(false);
let scrollFrame: number | undefined;
const { user, loadCart, loadMe, syncFavorites, bindCart } = useStorefront();
const { siteContent, loadStorefrontContent, storefrontMediaUrl } = useStorefrontContent();
await loadStorefrontContent();
const { blocks } = useSiteLayout('header');
const { t } = useHomeLocale();
const links = [
  { id: 'referrals', to: '/club/referrals' },
  { id: 'about', to: '/about' },
  { id: 'booking', to: '/business#booking' },
  { id: 'catalog', to: '/catalog' },
  { id: 'partners', to: '/partnerships' },
  { id: 'courses', to: '/courses' },
];
const { catalogOpen, authOpen, cartOpen, favoritesOpen, menuOpen: menuDrawerOpen, businessRegistrationOpen, closeAll, openAuth, openCart, openBusinessRegistration } = useStorefrontPanels();
const panelOpen = computed(() => catalogOpen.value || authOpen.value || cartOpen.value || favoritesOpen.value || menuDrawerOpen.value || businessRegistrationOpen.value);
let previousOverflow = '';
let scrollLocked = false;
let returnFocus: HTMLElement | null = null;

function bookingLink(text: Record<string, string>) {
  return safeSiteContentUrl(text.bookingUrl) ? text.bookingUrl : '/booking';
}

function afterPanelLeave() {
  if (panelOpen.value || !scrollLocked) return;
  document.documentElement.style.overflow = previousOverflow;
  scrollLocked = false;
  if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
}

function activeDrawer() {
  const name = catalogOpen.value ? 'catalog' : authOpen.value ? 'auth' : cartOpen.value ? 'cart' : favoritesOpen.value ? 'favorites' : businessRegistrationOpen.value ? 'business-registration' : 'menu';
  return document.querySelector<HTMLElement>(`.sb-${name}-drawer`);
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && menuOpen.value) menuOpen.value = false;
  if (event.key === 'Escape' && panelOpen.value) closeAll();
  if (event.key !== 'Tab' || !panelOpen.value) return;
  const drawer = activeDrawer();
  const controls = [...(drawer?.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]') || [])].filter(el => el.getClientRects().length);
  const first = controls[0], last = controls[controls.length - 1];
  if (event.shiftKey && (document.activeElement === first || !drawer?.contains(document.activeElement))) { event.preventDefault(); last?.focus(); }
  else if (!event.shiftKey && (document.activeElement === last || !drawer?.contains(document.activeElement))) { event.preventDefault(); first?.focus(); }
}

function accountAction() {
  closeAll();
  if (user.value) navigateTo('/account');
  else openAuth();
}

function onScroll() {
  if (scrollFrame !== undefined) return;
  scrollFrame = window.requestAnimationFrame(() => {
    const scrollTop = window.scrollY;
    if (!scrolled.value && scrollTop > 56) scrolled.value = true;
    else if (scrolled.value && scrollTop < 4) scrolled.value = false;
    scrollFrame = undefined;
  });
}

async function syncRoutePanels() {
  menuOpen.value = false;
  closeAll();
  await nextTick();
  if (route.path === '/business' && route.query.registration === 'open') openBusinessRegistration();
}

watch([catalogOpen, authOpen, cartOpen, favoritesOpen, menuDrawerOpen, businessRegistrationOpen], async () => {
  if (!import.meta.client || !panelOpen.value) return;
  await nextTick();
  const drawer = activeDrawer();
  drawer?.setAttribute('role', 'dialog');
  drawer?.setAttribute('aria-modal', 'true');
  drawer?.querySelector<HTMLButtonElement>('button[aria-label="Закрыть"]')?.focus({ preventScroll: true });
});

watch(panelOpen, (open) => {
  if (!import.meta.client || !open || scrollLocked) return;
  previousOverflow = document.documentElement.style.overflow;
  returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  document.documentElement.style.overflow = 'hidden';
  scrollLocked = true;
});

watch(() => route.fullPath, () => { void syncRoutePanels(); });

onMounted(async () => {
  void syncRoutePanels();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('keydown', onKeydown);
  onScroll();
  loadStorefrontContent().catch(() => undefined);
  await loadMe().catch(() => undefined);
  if (user.value) await bindCart().catch(() => undefined);
  await loadCart().catch(() => undefined);
  await syncFavorites();
});

onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll);
  window.removeEventListener('keydown', onKeydown);
  if (scrollFrame !== undefined) window.cancelAnimationFrame(scrollFrame);
  if (scrollLocked) document.documentElement.style.overflow = previousOverflow;
});
</script>

<template>
  <div class="sb-site-head sb-home-head sb-home sd-home-reference" :class="{ 'is-scrolled': scrolled }">
    <header class="sh-navigation sh-container sd-navigation">
      <template v-for="block in blocks" :key="block.id">
        <NuxtLink v-if="block.id === 'logo'" to="/" class="sd-logo" data-site-block="logo" :aria-label="block.text.title">
          <img v-if="block.images.logo" :src="storefrontMediaUrl(block.images.logo)" :alt="block.text.title" width="215" height="38" />
          <span v-else>{{ block.text.title }}</span>
        </NuxtLink>
        <template v-else-if="block.id === 'menu'">
          <button class="sh-menu-toggle" type="button" :aria-expanded="menuOpen" aria-controls="home-navigation" :aria-label="t(menuOpen ? 'Закрыть меню' : 'Открыть меню')" @click="menuOpen = !menuOpen">
            <X v-if="menuOpen" :size="24" /><Menu v-else :size="24" />
          </button>
          <nav id="home-navigation" class="sh-navigation-links sd-menu" data-site-block="menu" :class="{ 'is-open': menuOpen }" :aria-label="siteContent.brand.name">
            <img v-if="block.images.photo" class="sd-menu-photo" :src="storefrontMediaUrl(block.images.photo)" alt="" />
            <NuxtLink v-for="link in links" :key="link.id" :to="link.id === 'booking' ? bookingLink(block.text) : link.to" @click="menuOpen = false">{{ t(block.text[link.id]) }}</NuxtLink>
            <button type="button" @click="menuOpen = false; accountAction()">{{ t(block.text.account) }}</button>
          </nav>
        </template>
        <SiteHomeRegion v-else data-site-block="region" :label="block.text.title" :russian-flag="storefrontMediaUrl(block.images.flag)" />
      </template>
    </header>

    <SiteCatalogDrawer :open="catalogOpen" @close="closeAll" @after-leave="afterPanelLeave" />
    <SiteAuthDrawer :open="authOpen" @close="authOpen = false" @after-leave="afterPanelLeave" />
    <SiteCartDrawer :open="cartOpen" @close="closeAll" @after-leave="afterPanelLeave" />
    <SiteFavoritesDrawer :open="favoritesOpen" @close="closeAll" @after-leave="afterPanelLeave" />
    <SiteMenuDrawer :open="menuDrawerOpen" @close="closeAll" @after-leave="afterPanelLeave" />
    <SiteBusinessRegistrationDrawer :open="businessRegistrationOpen" @close="closeAll" @after-leave="afterPanelLeave" />
  </div>
</template>
