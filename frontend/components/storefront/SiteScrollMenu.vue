<script setup lang="ts">
import { Menu, X } from '@lucide/vue';

const route = useRoute();
const { blocks } = useSiteLayout('header');
const { t } = useHomeLocale();
const scrollY = ref(0);
const open = ref(false);
const trigger = ref<HTMLButtonElement | null>(null);
const visible = computed(() => scrollY.value > 320);
const links = [
  { id: 'referrals', to: '/club/referrals' },
  { id: 'about', to: '/about' },
  { id: 'booking', to: '/booking' },
  { id: 'catalog', to: '/catalog' },
  { id: 'partners', to: '/partnerships' },
  { id: 'courses', to: '/courses' },
  { id: 'account', to: '/account' },
];
function onScroll() {
  scrollY.value = window.scrollY;
  if (scrollY.value < 200) open.value = false;
}
function toggle() {
  open.value = !open.value;
}
function close() {
  open.value = false;
  trigger.value?.focus();
}
watch(() => route.fullPath, close);
onMounted(() => { onScroll(); window.addEventListener('scroll', onScroll, { passive: true }); });
onBeforeUnmount(() => window.removeEventListener('scroll', onScroll));
</script>

<template>
  <div v-if="visible" class="sd-scroll-menu" @keydown.esc="close">
    <button ref="trigger" class="sd-scroll-menu-toggle" type="button" :aria-expanded="open" aria-controls="site-scroll-navigation" :aria-label="open ? 'Закрыть меню' : 'Открыть меню'" @click="toggle">
      <X v-if="open" :size="22" aria-hidden="true" /><Menu v-else :size="22" aria-hidden="true" />
    </button>
    <nav v-if="open" id="site-scroll-navigation" class="sd-scroll-menu-panel" aria-label="Меню сайта">
      <NuxtLink v-for="link in links" :key="link.id" :to="link.to" :aria-current="route.path === link.to ? 'page' : undefined" @click="open = false">{{ t(blocks.find(block => block.id === 'menu')?.text[link.id]) }}</NuxtLink>
    </nav>
  </div>
</template>

<style scoped>
.sd-scroll-menu { position: fixed;z-index: 70; top: 24px;right: 24px; }
.sd-scroll-menu-toggle {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  margin-left: auto;
  padding: 0;
  border: 1px solid #ffffff38;
  border-radius: 50%;
  background: #0d0d0d75;
  color: #fff;
  box-shadow: 0 10px 30px #0004;
  -webkit-backdrop-filter: blur(18px);
  backdrop-filter: blur(18px);
  cursor: pointer;
}
.sd-scroll-menu-toggle:hover { background: #0d0d0da8; }
.sd-scroll-menu-toggle:focus-visible { outline: 2px solid #fff;outline-offset: 4px; }
.sd-scroll-menu-panel {
  position: absolute;
  top: 64px;
  right: 0;
  display: grid;
  width: min(320px,calc(100vw - 48px));
  padding: 10px;
  border: 1px solid #ffffff29;
  border-radius: 18px;
  background: #0d0d0d9e;
  box-shadow: 0 18px 48px #0006;
  -webkit-backdrop-filter: blur(18px);
  backdrop-filter: blur(18px);
}
.sd-scroll-menu-panel a {
  display: flex;
  align-items: center;
  min-height: 48px;
  padding: 10px 14px;
  border-radius: 10px;
  color: #f5f5f5;
  text-decoration: none;
}
.sd-scroll-menu-panel a:hover,.sd-scroll-menu-panel a[aria-current="page"] { background: #ffffff12; }
.sd-scroll-menu-panel a:focus-visible { outline: 2px solid #fff;outline-offset: 2px; }
@media (max-width: 1100px) { .sd-scroll-menu { display: none; } }
</style>
