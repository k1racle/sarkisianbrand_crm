<script setup lang="ts">
import { GlassFilter } from '@wxperia/liquid-glass-vue';

const props = withDefaults(defineProps<{
  displacement?: number;
  blur?: number;
  saturation?: number;
  aberration?: number;
  mode?: 'standard' | 'polar' | 'prominent';
  tone?: 'neutral' | 'accent';
}>(), {
  displacement: 42,
  blur: 6,
  saturation: 155,
  aberration: 1.5,
  mode: 'standard',
  tone: 'neutral',
});

const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
const filterId = `crm-liquid-${uid}`;
const root = ref<HTMLElement | null>(null);
const lightX = ref(28);
const lightY = ref(0);
const lightOpacity = ref(0.65);
const materialStyle = computed(() => ({
  '--crm-liquid-filter': `url(#${filterId})`,
  '--crm-liquid-blur': `${props.blur}px`,
  '--crm-liquid-saturation': `${props.saturation}%`,
  '--crm-liquid-light-x': `${lightX.value}%`,
  '--crm-liquid-light-y': `${lightY.value}%`,
  '--crm-liquid-light-opacity': lightOpacity.value,
}));

const opticsStyle = computed(() => ({
  backdropFilter: `url(#${filterId}) blur(${props.blur}px) saturate(${props.saturation}%)`,
  WebkitBackdropFilter: `url(#${filterId}) blur(${props.blur}px) saturate(${props.saturation}%)`,
}));

function trackLight(event: PointerEvent) {
  if (!root.value || event.pointerType === 'touch') return;
  const bounds = root.value.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  lightX.value = Math.max(0, Math.min(100, (event.clientX - bounds.left) / bounds.width * 100));
  lightY.value = Math.max(0, Math.min(100, (event.clientY - bounds.top) / bounds.height * 100));
  lightOpacity.value = 1;
}

function settleLight() {
  lightX.value = 28;
  lightY.value = 0;
  lightOpacity.value = 0.65;
}

let parent: HTMLElement | null = null;
onMounted(() => {
  parent = root.value?.parentElement || null;
  parent?.addEventListener('pointermove', trackLight, { passive: true });
  parent?.addEventListener('pointerleave', settleLight, { passive: true });
});
onBeforeUnmount(() => {
  parent?.removeEventListener('pointermove', trackLight);
  parent?.removeEventListener('pointerleave', settleLight);
});
</script>

<template>
  <div ref="root" class="crm-liquid-material" :class="`crm-liquid-material--${tone}`" :style="materialStyle" aria-hidden="true">
    <GlassFilter :id="filterId" :displacement-scale="displacement" :aberration-intensity="aberration" width="100%" height="100%" :mode="mode" />
    <span class="crm-liquid-material__optics" :style="opticsStyle" />
    <span class="crm-liquid-material__rim" />
    <span class="crm-liquid-material__light" />
  </div>
</template>
