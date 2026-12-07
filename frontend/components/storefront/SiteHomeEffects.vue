<script setup lang="ts">
import { ArrowUp } from '@lucide/vue';

defineProps<{ about?: boolean }>();
const route = useRoute();
const layer = ref<HTMLElement | null>(null);
const cursor = ref<HTMLElement | null>(null);
const showBackToTop = ref(false);
let observer: IntersectionObserver | undefined;
let reduced: MediaQueryList | undefined;
let finePointer: MediaQueryList | undefined;
let frame = 0;
let scrollFrame = 0;
let scrollWords: HTMLElement[] = [];
let pointerX = 0;
let pointerY = 0;
const marked = new Set<HTMLElement>();
const editorialParts = [
  '.sh-about > *', '.sh-founder > *', '.sh-products-intro', '.sh-products-title',
  '.sh-product', '.sh-products-outro', '.sh-benefits > h2', '.sh-benefit-grid article',
  '.sh-business > *', '.sh-club > *', '.sh-referral-copy', '.sh-referral h2',
  '.sh-referral-media', '.sh-bloggers-copy', '.sh-orbit', '.sh-footer-marks', '.sh-footer-links',
  '.sd-editorial-heading > *', '.sd-editorial-cards article', '.sd-editorial-steps li', '.sd-editorial-faq details',
  '.sd-business-cover > *', '.sd-business-detail > *', '.sd-partners-hero > *', '.sd-format-tabs > button', '.sd-format-detail > *',
  '.sd-course-intro > *', '.sd-course-works > *', '.sd-course-review', '.sd-course-section-title > *', '.sd-course-tariff', '.sd-course-faq > *',
  '.sc-banner', '.sc-heading > *', '.sc-product', '.sb-content-hero > *', '.sb-content-block > *', '.sb-site-error > *', '.sb-auth-intro > *', '.sb-auth-card > *',
];
const homeParts = [
  '.sh-about-label', '.sh-about-media', '.sh-about-intro > span',
  '.sh-founder :is(.sh-founder-portrait, .sh-founder-roles, .sh-founder-story > p:first-child)',
  '.sh-products-title', '.sh-products-outro > .sh-pill',
  '.sh-product-image', '.sh-product-copy > :is(h3, .sh-product-variant, .sh-product-bottom)', '.sh-benefit-grid :is(h3, .sh-benefit-number)',
  '.sh-benefits > .sh-pill', '.sh-business > :not(.sh-business-copy)', '.sh-business-copy > p',
  '.sh-club > :not(.sd-club-word)', '.sh-referral-copy', '.sh-footer-marks', '.sh-footer-links',
  '.sd-picker-heading > *', '.sd-game-copy > *', '.sd-game-board',
  '.sd-world-copy > h2', '.sd-world-count', '.sd-faq-list', '.sd-faq > div:first-child > p',
  '.sh-categories > *', '[data-home-reveal]',
];
function clearReveals() {
  observer?.disconnect();
  observer = undefined;
  marked.forEach(el => {
    el.classList.remove('sh-reveal', 'is-revealed', 'sh-motion-target', 'sh-motion-pending');
    for (const property of ['--sh-motion-x', '--sh-motion-y', '--sh-motion-scale', '--sh-motion-blur', '--sh-motion-delay']) el.style.removeProperty(property);
    el.style.removeProperty('transition-delay');
  });
  marked.clear();
}
function hidePointer() {
  cancelAnimationFrame(frame);
  frame = 0;
  const root = layer.value?.parentElement;
  root?.style.removeProperty('--sh-motion-pointer-x');
  root?.style.removeProperty('--sh-motion-pointer-y');
  layer.value?.classList.remove('has-pointer');
  cursor.value?.classList.remove('has-pointer');
  document.body.classList.remove('sh-custom-cursor');
}
function movePointer(event: PointerEvent) {
  if (reduced?.matches || !finePointer?.matches || event.pointerType === 'touch') return;
  pointerX = event.clientX; pointerY = event.clientY;
  if (frame) return;
  frame = requestAnimationFrame(() => {
    layer.value?.style.setProperty('--sh-pointer-x', `${pointerX}px`);
    layer.value?.style.setProperty('--sh-pointer-y', `${pointerY}px`);
    layer.value?.classList.add('has-pointer');
    cursor.value?.style.setProperty('--sh-pointer-x', `${pointerX}px`);
    cursor.value?.style.setProperty('--sh-pointer-y', `${pointerY}px`);
    cursor.value?.classList.add('has-pointer');
    if (route.path === '/' && route.query.layoutPreview !== '1') {
      const root = layer.value?.parentElement;
      root?.style.setProperty('--sh-motion-pointer-x', String(pointerX / innerWidth - .5));
      root?.style.setProperty('--sh-motion-pointer-y', String(pointerY / innerHeight - .5));
    }
    frame = 0;
  });
}
function clearScrollMotion() {
  cancelAnimationFrame(scrollFrame);
  scrollFrame = 0;
  for (const word of scrollWords) word.style.removeProperty('--sh-scroll-x');
  scrollWords = [];
}
function paintScrollMotion() {
  scrollFrame = 0;
  const width = document.documentElement.clientWidth;
  const height = window.innerHeight;
  const offsets = scrollWords.map((word, index) => {
    if (width <= 1100) return 0;
    const rect = word.getBoundingClientRect();
    const current = parseFloat(word.style.getPropertyValue('--sh-scroll-x')) || 0;
    const travel = ((rect.top + rect.height / 2) / height - .5) * 140;
    const offset = Math.max(-70, Math.min(70, index % 2 ? -travel : travel));
    const leftRoom = Math.max(0, rect.left - current - 12);
    const rightRoom = Math.max(0, width - rect.right + current - 12);
    return Math.max(-leftRoom, Math.min(rightRoom, offset));
  });
  scrollWords.forEach((word, index) => word.style.setProperty('--sh-scroll-x', `${offsets[index]}px`));
}
function scheduleScrollMotion() {
  if (!scrollFrame && scrollWords.length) scrollFrame = requestAnimationFrame(paintScrollMotion);
}
function setupMotion() {
  clearReveals();
  clearScrollMotion();
  hidePointer();
  if (reduced?.matches || route.query.layoutPreview === '1' || !('IntersectionObserver' in window)) return;
  const root = layer.value?.closest('.sb-home');
  const homepage = route.path === '/';
  const main = root?.querySelector('main');
  const gap = main ? parseFloat(getComputedStyle(main).rowGap) || 0 : 0;
  if (homepage && root) {
    scrollWords = Array.from(root.querySelectorAll<HTMLElement>('.sd-club-word > span'));
    scheduleScrollMotion();
  }
  observer = new IntersectionObserver(entries => {
    let step = 0;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const element = entry.target as HTMLElement;
      if (homepage) {
        element.style.setProperty('--sh-motion-delay', `${innerWidth <= 760 ? 0 : Math.min(step++, 6) * 85}ms`);
        element.classList.remove('sh-motion-pending');
      } else {
        element.style.transitionDelay = `${Math.min(step++, 6) * 70}ms`;
        element.classList.add('is-revealed');
      }
      observer?.unobserve(element);
    }
  }, { threshold: 0, rootMargin: `0px 0px -${Math.round(innerHeight * .1)}px 0px` });
  const viewportWidth = document.documentElement.clientWidth;
  const targets = Array.from(root?.querySelectorAll<HTMLElement>((homepage ? homeParts : editorialParts).join(',')) || []);
  const belowFold = targets.map(el => {
    const slot = el.closest('main > .site-layout-slot');
    const sectionBottom = slot?.getBoundingClientRect().bottom;
    const nextSectionTop = slot?.nextElementSibling?.getBoundingClientRect().top;
    return { el, rect: el.getBoundingClientRect(), sectionBottom, nextSectionTop };
  }).filter(({ rect }) => rect.top >= innerHeight && rect.width && rect.height);
  for (const { el, rect, sectionBottom, nextSectionTop } of belowFold) {
    if (homepage) {
      const center = (rect.left + rect.width / 2) / viewportWidth;
      const direction = viewportWidth <= 1100 ? 0 : center < .36 ? -1 : center > .64 ? 1 : 0;
      const heading = el.matches('h2, h3, .sh-about-label');
      const visual = el.matches('img, .sh-product-image, .sh-business-media, .sd-game-board');
      const horizontalRoom = direction < 0 ? rect.left : viewportWidth - rect.right;
      const bottomRoom = (sectionBottom ?? rect.bottom) - rect.bottom;
      const sectionGap = nextSectionTop != null && sectionBottom != null ? nextSectionTop - sectionBottom : gap;
      const x = Math.max(0, Math.min(heading ? 220 : 90, horizontalRoom - 16));
      const rise = viewportWidth <= 1100 ? 30 : direction ? 4 : heading ? 90 : 56;
      const y = Math.max(0, Math.min(rise, bottomRoom + sectionGap - 16));
      el.style.setProperty('--sh-motion-x', `${direction * x}px`);
      el.style.setProperty('--sh-motion-y', `${y}px`);
      el.style.setProperty('--sh-motion-scale', visual ? '.92' : heading ? '.94' : '.97');
      el.style.setProperty('--sh-motion-blur', heading ? '12px' : '5px');
      el.classList.add('sh-motion-target', 'sh-motion-pending');
    } else {
      el.classList.add('sh-reveal');
    }
    marked.add(el);
    observer?.observe(el);
  }
}
function visibilityChanged() { layer.value?.classList.toggle('is-paused', document.hidden); if (document.hidden) hidePointer(); }
function updateBackToTop() {
  showBackToTop.value = window.scrollY > window.innerHeight * .75;
  scheduleScrollMotion();
}
function backToTop() {
  window.scrollTo({ top: 0, behavior: reduced?.matches ? 'instant' : 'smooth' });
}
onMounted(async () => {
  await nextTick();
  reduced = matchMedia('(prefers-reduced-motion: reduce)');
  finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  reduced.addEventListener('change', setupMotion);
  finePointer.addEventListener('change', hidePointer);
  window.addEventListener('pointermove', movePointer, { passive: true });
  window.addEventListener('blur', hidePointer);
  document.documentElement.addEventListener('pointerleave', hidePointer);
  document.addEventListener('visibilitychange', visibilityChanged);
  if (route.path === '/') {
    window.addEventListener('scroll', updateBackToTop, { passive: true });
    window.addEventListener('resize', updateBackToTop, { passive: true });
    updateBackToTop();
  }
  setupMotion();
});
onBeforeUnmount(() => {
  clearReveals(); clearScrollMotion(); hidePointer();
  reduced?.removeEventListener('change', setupMotion);
  finePointer?.removeEventListener('change', hidePointer);
  window.removeEventListener('pointermove', movePointer);
  window.removeEventListener('blur', hidePointer);
  window.removeEventListener('scroll', updateBackToTop);
  window.removeEventListener('resize', updateBackToTop);
  document.documentElement.removeEventListener('pointerleave', hidePointer);
  document.removeEventListener('visibilitychange', visibilityChanged);
});
</script>

<template>
  <div ref="layer" class="sh-ambience" aria-hidden="true"><div class="sh-lava"><span></span><span></span><span></span></div><div class="sh-concrete"><template v-if="about"><span v-for="band in 3" :key="band" class="sa-texture"></span></template></div><div class="sh-cursor-light"></div></div>
  <div v-if="route.path === '/'" class="sh-grain" aria-hidden="true" />
  <Teleport to="body"><div ref="cursor" class="sh-cursor-dot" aria-hidden="true"></div></Teleport>
  <Transition name="sh-top">
    <button v-if="showBackToTop && route.path === '/' && route.query.layoutPreview !== '1'" type="button" class="sh-back-to-top" aria-label="Наверх" @click="backToTop"><ArrowUp :size="20" /></button>
  </Transition>
</template>
