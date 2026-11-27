<script setup lang="ts">
const props = defineProps<{
  text: Record<string, string>;
  poster?: string;
}>();

type JarModule = typeof import('~/utils/desktop-jar-scene');
type JarScene = ReturnType<JarModule['createDesktopJarScene']>;
const { storefrontMediaUrl } = useStorefrontContent();
const { t } = useHomeLocale();
const artwork = ref<HTMLElement>();
const canvas = ref<HTMLCanvasElement>();
const phase = ref<'waiting' | 'playing' | 'open' | 'closed' | 'unavailable'>('waiting');
const visual = computed(() => storefrontMediaUrl(props.poster || '/storefront/desktop/tool-gel.webp'));
const label = computed(() => t(props.text.label || 'Банка геля Sarkisian'));

let scene: JarScene | undefined;
let visible = false;
let motion: MediaQueryList | undefined;
let frameId = 0;
let duration = 9800;
let maxLidAngle = 105 * Math.PI / 180;
let elapsed = 0;
let lastFrame: number | undefined;
let orbit = { azimuth: 0, elevation: 0 };
let lidAngle: number | undefined;
let swing: { from: number; to: number; elapsed: number } | undefined;
let pointer: { id: number; x: number; y: number; azimuth: number; elevation: number; moved: boolean } | undefined;

function schedule() {
  if (!frameId && scene && visible && !document.hidden) frameId = requestAnimationFrame(render);
}

function render(time: number) {
  frameId = 0;
  if (!scene || !visible || document.hidden) return;
  const delta = lastFrame === undefined ? 0 : time - lastFrame;
  lastFrame = time;
  if (phase.value === 'playing') {
    elapsed = motion?.matches ? duration : Math.min(elapsed + delta, duration);
    if (elapsed === duration) phase.value = 'open';
  }
  if (swing) {
    swing.elapsed += delta;
    const amount = motion?.matches ? 1 : Math.min(1, swing.elapsed / 900);
    const eased = amount * amount * (3 - 2 * amount);
    const openingBounce = swing.to > swing.from ? 0.13 * Math.sin(2 * Math.PI * amount) * amount : 0;
    lidAngle = swing.from + (swing.to - swing.from) * (eased - openingBounce);
    if (amount === 1) swing = undefined;
  }
  scene.render(elapsed, orbit.azimuth, orbit.elevation, lidAngle);
  if (phase.value === 'playing' || swing) schedule();
  else lastFrame = undefined;
}

function pause() {
  cancelAnimationFrame(frameId);
  frameId = 0;
  lastFrame = undefined;
}

function replay() {
  if (!scene) return;
  elapsed = 0;
  lidAngle = undefined;
  swing = undefined;
  phase.value = 'playing';
  lastFrame = undefined;
  schedule();
}

function toggleLid() {
  if (!scene || phase.value === 'playing' || swing) return;
  const opening = phase.value === 'closed';
  swing = { from: lidAngle ?? maxLidAngle, to: opening ? maxLidAngle : 0, elapsed: 0 };
  phase.value = opening ? 'open' : 'closed';
  schedule();
}

function startOrbit(event: PointerEvent) {
  if (!scene || event.button !== 0 || !event.isPrimary) return;
  pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, ...orbit, moved: false };
  canvas.value?.setPointerCapture(event.pointerId);
}

function moveOrbit(event: PointerEvent) {
  if (!pointer || event.pointerId !== pointer.id) return;
  const x = event.clientX - pointer.x;
  const y = event.clientY - pointer.y;
  if (Math.hypot(x, y) < 5 && !pointer.moved) return;
  pointer.moved = true;
  orbit.azimuth = pointer.azimuth - x * 0.008;
  orbit.elevation = Math.max(-14, Math.min(30, pointer.elevation + y * 0.15));
  schedule();
}

function endOrbit(event: PointerEvent) {
  if (!pointer || event.pointerId !== pointer.id) return;
  if (event.type === 'pointerup' && !pointer.moved) toggleLid();
  pointer = undefined;
}

function rotateWithKey(event: KeyboardEvent) {
  if (!scene) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    orbit.azimuth += event.key === 'ArrowLeft' ? -0.14 : 0.14;
    schedule();
  }
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    toggleLid();
  }
}

watch(canvas, (element, _, onCleanup) => {
  if (!element) return;
  let destroyed = false;
  let started = false;
  let resize: ResizeObserver | undefined;
  motion = matchMedia('(prefers-reduced-motion: reduce)');
  async function load() {
    if (started) return;
    started = true;
    try {
      const module = await import('~/utils/desktop-jar-scene');
      if (destroyed) return;
      scene = module.createDesktopJarScene(element!);
      duration = module.JAR_DURATION;
      maxLidAngle = module.JAR_MAX_LID_ANGLE;
      scene.size();
      resize = new ResizeObserver(() => { scene?.size(); schedule(); });
      resize.observe(element!);
      replay();
    } catch {
      phase.value = 'unavailable';
    }
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) {
      void load();
      schedule();
    } else pause();
  });
  const visibility = () => document.hidden ? pause() : schedule();
  const lost = (event: Event) => {
    event.preventDefault();
    pause();
    scene?.dispose();
    scene = undefined;
    phase.value = 'unavailable';
  };
  // The artwork has a stable box while its contents animate.
  observer.observe(artwork.value || element);
  document.addEventListener('visibilitychange', visibility);
  motion.addEventListener('change', schedule);
  element.addEventListener('webglcontextlost', lost);
  onCleanup(() => {
    destroyed = true;
    observer.disconnect();
    resize?.disconnect();
    document.removeEventListener('visibilitychange', visibility);
    motion?.removeEventListener('change', schedule);
    element.removeEventListener('webglcontextlost', lost);
    pause();
    scene?.dispose();
    scene = undefined;
    orbit = { azimuth: 0, elevation: 0 };
    phase.value = 'waiting';
  });
}, { flush: 'post' });
</script>

<template>
  <section class="sd-hero-jar sh-container" :data-jar-phase="poster ? 'image' : phase" :aria-label="label">
    <div class="sd-hero-jar-stage">
      <p v-if="!poster && phase !== 'unavailable'" class="sd-jar-hint">{{ t(text.hint || 'Нажмите на банку') }}</p>
      <div ref="artwork" class="sd-jar-artwork">
        <div class="sd-jar-visual" :class="{ 'is-rendered': phase !== 'waiting' }">
          <i class="sd-jar-orbit" aria-hidden="true" />
          <i class="sd-jar-orbit sd-jar-orbit--inner" aria-hidden="true" />
          <img v-if="poster || phase === 'unavailable'" class="sd-jar-poster" :src="visual" :alt="label" loading="lazy" />
          <canvas
            v-if="!poster"
            v-show="phase !== 'unavailable'"
            ref="canvas"
            class="sd-hero-jar-canvas"
            role="img"
            :tabindex="phase === 'waiting' ? -1 : 0"
            :aria-label="label"
            @pointerdown="startOrbit"
            @pointermove="moveOrbit"
            @pointerup="endOrbit"
            @pointercancel="endOrbit"
            @lostpointercapture="endOrbit"
            @keydown="rotateWithKey"
          />
        </div>
      </div>
      <template v-if="!poster && phase !== 'unavailable'">
        <button class="sd-jar-control sd-jar-replay" type="button" :disabled="phase === 'waiting'" @click="replay">
          {{ t(text.replay || 'Защитный слой') }}
        </button>
        <button
          class="sd-jar-control sd-jar-lid"
          type="button"
          :disabled="phase === 'waiting' || phase === 'playing'"
          :aria-pressed="phase === 'open'"
          @click="toggleLid"
        >
          {{ t(text.lid || 'Крышка') }}
        </button>
      </template>
    </div>
  </section>
</template>

<style scoped>
.sd-hero-jar {
  display: grid;
  justify-items: center;
  isolation: isolate;
}
.sd-hero-jar-stage {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 31fr) minmax(0, 44.8fr) minmax(0, 24.2fr);
  align-items: center;
  width: min(100%, 853px);
  container-type: inline-size;
}
.sd-jar-artwork {
  position: relative;
  grid-area: 1 / 1 / 2 / -1;
  width: 100%;
  aspect-ratio: 853 / 800;
  overflow: clip;
  isolation: isolate;
}
.sd-jar-visual { position: absolute; inset: 0; }
.sd-jar-visual.is-rendered { animation: sd-jar-enter 1.4s cubic-bezier(.2,.8,.2,1) both; }
@keyframes sd-jar-enter {
  from { opacity: 0; transform: translateY(80px) scale(.85); }
}
.sd-hero-jar-canvas {
  position: absolute;
  z-index: 1;
  top: 0;
  left: 0;
  width: 100%;
  height: 94%;
  translate: none;
  display: block;
  cursor: grab;
  touch-action: pan-y;
}
.sd-hero-jar-canvas:active { cursor: grabbing; }
.sd-jar-poster {
  position: absolute;
  top: 50%;
  left: 50%;
  width: min(74%, 520px);
  height: 73%;
  translate: -50% -50%;
  object-fit: contain;
}
.sd-jar-orbit {
  position: absolute;
  top: 51.25%;
  left: 53%;
  width: 91.5%;
  aspect-ratio: 1;
  border: 1px solid #ffffff1a;
  border-radius: 50%;
  translate: -50% -50%;
  pointer-events: none;
}
.sd-jar-orbit--inner { width: 70%; border-style: dashed; }
.is-rendered .sd-jar-orbit { animation: sd-jar-orbit 40s linear infinite; }
.is-rendered .sd-jar-orbit--inner { animation: sd-jar-orbit 60s linear infinite reverse; }
.sd-jar-orbit::after {
  content: '';
  position: absolute;
  top: -4px;
  left: 50%;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #ffb05a;
  box-shadow: 0 0 14px 4px #ff963c;
}
@keyframes sd-jar-orbit { to { rotate: 1turn; } }
.sd-jar-hint, .sd-jar-control {
  color: #fff;
  text-transform: uppercase;
  letter-spacing: .2em;
  overflow-wrap: anywhere;
}
.sd-jar-hint {
  position: absolute;
  inset: 6.03cqw 6% auto;
  z-index: 3;
  pointer-events: none;
  font-size: 12px;
  font-weight: 700;
  text-align: center;
  text-shadow: 0 1px 10px #0009;
}
.sd-jar-control {
  --brand-font-ui: var(--brand-font-body);
  position: relative;
  z-index: 2;
  align-self: start;
  max-width: min(100%, 190px);
  border: 1px solid #ffffff4d;
  border-radius: 999px;
  background: #2b2c2e8c;
  padding: 8px 14px;
  font-size: 11px;
  font-weight: 500;
  line-height: 1;
  backdrop-filter: blur(8px);
}
.sd-jar-replay { grid-area: 1 / 1; justify-self: end; margin-top: 36.67cqw; }
.sd-jar-lid { grid-area: 1 / 3; justify-self: start; margin-top: 51.68cqw; }
.sd-jar-control:not(:disabled):hover { background: #ffffff29; border-color: #fff9; }
.sd-jar-control:disabled { opacity: .6; }
.sd-jar-control:focus-visible, .sd-hero-jar-canvas:focus-visible { outline: 2px solid #fff; outline-offset: 3px; }
.sd-hero-jar-canvas:focus-visible { outline-offset: -3px; }
@media (min-width: 761px) and (hover: hover) and (pointer: fine) {
  .sd-jar-control { transition: opacity .45s ease, background .25s ease, border-color .25s ease; }
  .sd-hero-jar-stage:not(:hover, :focus-within) .sd-jar-control { opacity: 0; }
}
@media (max-width: 760px) {
  .sd-hero-jar-stage { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  .sd-jar-hint { position: static; grid-area: 1 / 1 / 2 / -1; }
  .sd-jar-artwork { max-width: 560px; aspect-ratio: 853 / 824; justify-self: center; }
  .sd-hero-jar-stage:has(.sd-jar-hint) .sd-jar-artwork { grid-row: 2; }
  .sd-hero-jar-canvas { top: 50%; height: 91.26%; translate: 0 -50%; }
  .sd-jar-orbit { top: 50%; left: 50%; }
  .sd-jar-control { min-height: 44px; margin-top: 0; font-size: 10px; padding: 8px 12px; letter-spacing: .14em; }
  .sd-jar-replay { grid-area: 3 / 1; }
  .sd-jar-lid { grid-area: 3 / 2; }
}
@media (prefers-reduced-motion: reduce) {
  .sd-jar-control { transition: none; }
  .sd-jar-visual.is-rendered,
  .is-rendered .sd-jar-orbit { animation: none; }
}
</style>
