<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue';

const props = defineProps<{ photos: string[] }>();
const { t } = useHomeLocale();
const route = useRoute();
const { storefrontMediaUrl } = useStorefrontContent();
const photos = computed(() => [...new Set(props.photos.filter(Boolean))]);
const active = ref(0);
const hovered = ref(false);
const focused = ref(false);
const reducedMotion = ref(true);
const visible = ref(true);
let dragStart: number | undefined;

function select(index: number) {
  const count = photos.value.length;
  if (count > 1) active.value = (index + count) % count;
}

function startDrag(event: PointerEvent) {
  if (!(event.target as HTMLElement).closest('button')) dragStart = event.clientX;
}

function finishDrag(event: PointerEvent) {
  const distance = dragStart === undefined ? 0 : event.clientX - dragStart;
  dragStart = undefined;
  if (Math.abs(distance) > 35) select(active.value + (distance > 0 ? -1 : 1));
}

watch(photos, () => { active.value = 0; });
onMounted(() => {
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const syncPreference = () => { reducedMotion.value = preference.matches; };
  const syncVisibility = () => { visible.value = !document.hidden; };
  preference.addEventListener('change', syncPreference);
  document.addEventListener('visibilitychange', syncVisibility);
  syncPreference();
  syncVisibility();
  const stop = watchEffect(onCleanup => {
    const index = active.value;
    if (photos.value.length < 2 || reducedMotion.value || hovered.value || focused.value || !visible.value || route.query.layoutPreview === '1') return;
    const timer = window.setTimeout(() => select(index + 1), 5200);
    onCleanup(() => window.clearTimeout(timer));
  });
  onBeforeUnmount(() => {
    stop();
    preference.removeEventListener('change', syncPreference);
    document.removeEventListener('visibilitychange', syncVisibility);
  });
});
</script>

<template>
  <figure v-if="photos.length" class="sh-about-media" :class="{ 'has-slides': photos.length > 1 }"
    :aria-label="t('Светлана Саркисян')" @pointerenter="hovered = true" @pointerleave="hovered = false; dragStart = undefined"
    @pointerdown="startDrag" @pointerup="finishDrag" @pointercancel="dragStart = undefined"
    @focusin="focused = true" @focusout="focused = ($event.currentTarget as HTMLElement).contains($event.relatedTarget as Node)"
    @keydown.left.prevent="select(active - 1)" @keydown.right.prevent="select(active + 1)">
    <img v-for="(photo, index) in photos" :key="photo" :src="storefrontMediaUrl(photo)" :class="{ 'is-active': index === active }"
      :aria-hidden="index !== active" :alt="t('Светлана Саркисян')" :loading="index === 0 ? 'eager' : 'lazy'" draggable="false" />
    <template v-if="photos.length > 1">
      <button type="button" class="sh-about-photo-arrow" :aria-label="t('Назад')" @click="select(active - 1)"><ChevronLeft :size="18" /></button>
      <button type="button" class="sh-about-photo-arrow is-next" :aria-label="t('Вперёд')" @click="select(active + 1)"><ChevronRight :size="18" /></button>
      <div class="sh-about-photo-dots">
        <button v-for="(photo, index) in photos" :key="photo" type="button" :aria-label="`${t('Фото')} ${index + 1}`" :aria-current="index === active ? 'true' : undefined" @click="select(index)"></button>
      </div>
    </template>
  </figure>
</template>
