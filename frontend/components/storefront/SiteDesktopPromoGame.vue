<script setup lang="ts">
const props = defineProps<{ text: Record<string, string>; images: Record<string, string> }>();
const { t } = useHomeLocale();
const { storefrontMediaUrl } = useStorefrontContent();
const target = 10;
const missLimit = 5;
const phase = ref<'ready' | 'playing' | 'won' | 'lost'>('ready');
const caught = ref(0);
const missed = ref(0);
const board = ref<HTMLElement>();
const jarX = ref(50);
const drops = ref<{ id: number; x: number; y: number; speed: number }[]>([]);
const catches = ref<{ id: number; x: number }[]>([]);
let frame = 0;
let last = 0;
let spawnIn = 0;
let nextId = 0;
let aim = 50;
let reducedMotion: MediaQueryList;

function moveJar(x: number) {
  if (phase.value !== 'playing') return;
  aim = Math.max(9, Math.min(91, x));
}
function movePointer(event: PointerEvent) {
  if (phase.value !== 'playing' || !board.value) return;
  const rect = board.value.getBoundingClientRect();
  moveJar((event.clientX - rect.left) / rect.width * 100);
}
function tick(now: number) {
  if (phase.value !== 'playing') return;
  const elapsed = last ? Math.min((now - last) / 1000, .04) : 0;
  last = now;
  jarX.value = reducedMotion.matches ? aim : jarX.value + (aim - jarX.value) * (1 - Math.exp(-13 * elapsed));
  spawnIn -= elapsed;
  if (spawnIn <= 0) {
    drops.value.push({ id: ++nextId, x: 7 + Math.random() * 86, y: -4, speed: 32 + Math.random() * 21 + caught.value * 2.7 });
    spawnIn += (34 - Math.min(16, caught.value * 1.4)) / 60;
  }
  for (const drop of drops.value) {
    drop.y += elapsed * drop.speed;
    if (drop.y >= 80.35 && drop.y <= 87.5 && Math.abs(drop.x - jarX.value) < 9.65) {
      drop.y = 101;
      caught.value++;
      if (!reducedMotion.matches) catches.value = [...catches.value.slice(-5), { id: drop.id, x: drop.x }];
    } else if (drop.y >= 96.45) {
      drop.y = 101;
      missed.value++;
    }
    if (caught.value >= target || missed.value >= missLimit) break;
  }
  if (caught.value >= target || missed.value >= missLimit) {
    phase.value = caught.value >= target ? 'won' : 'lost';
    drops.value = [];
    return;
  }
  drops.value = drops.value.filter(drop => drop.y < 100);
  frame = requestAnimationFrame(tick);
}
async function start() {
  cancelAnimationFrame(frame);
  drops.value = [];
  catches.value = [];
  caught.value = missed.value = 0;
  jarX.value = aim = 50;
  last = 0;
  spawnIn = 1 / 6;
  phase.value = 'playing';
  await nextTick();
  board.value?.focus({ preventScroll: true });
  frame = requestAnimationFrame(tick);
}
function pauseWhenHidden() {
  if (document.hidden && phase.value === 'playing') {
    cancelAnimationFrame(frame);
    phase.value = 'ready';
    drops.value = [];
    caught.value = missed.value = 0;
  }
}
onMounted(() => {
  reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  document.addEventListener('visibilitychange', pauseWhenHidden);
});
onBeforeUnmount(() => {
  cancelAnimationFrame(frame);
  document.removeEventListener('visibilitychange', pauseWhenHidden);
});
</script>

<template>
  <section class="sd-game sh-container" aria-labelledby="desktop-game-heading">
    <div class="sd-game-copy">
      <h2 id="desktop-game-heading" class="sd-display sd-heading-glow">{{ t(props.text.title) }}</h2>
      <p>{{ t(props.text.body) }}</p>
      <span>{{ caught }} / {{ target }}</span>
    </div>
    <div
      ref="board" class="sd-game-board" :class="{ 'is-playing': phase === 'playing' }"
      tabindex="0" role="group" :aria-label="t(props.text.title)"
      @pointerdown="movePointer" @pointermove="movePointer"
      @keydown.left.prevent="moveJar(aim - 12.5)" @keydown.right.prevent="moveJar(aim + 12.5)"
    >
      <div class="sd-game-score" aria-live="off">
        <span><span :title="t(props.text.caught)">{{ t(props.text.caught) }}</span> {{ caught }} / {{ target }}</span>
        <span><span :title="t(props.text.missed)">{{ t(props.text.missed) }}</span> {{ missed }} / {{ missLimit }}</span>
      </div>
      <div class="sd-game-track" aria-hidden="true">
        <i v-for="drop in drops" :key="drop.id" class="sd-game-drop" :style="{ left: drop.x + '%', top: drop.y + '%' }" />
        <i v-for="spark in catches" :key="spark.id" class="sd-game-catch" :style="{ left: spark.x + '%' }" />
        <div class="sd-game-jar" :style="{ left: jarX + '%' }">
          <img v-if="props.images.jar" :src="storefrontMediaUrl(props.images.jar)" alt="" loading="lazy" />
          <template v-else><i /><i /></template>
        </div>
      </div>
      <div v-if="phase !== 'playing'" class="sd-game-controls" aria-live="polite">
        <p v-if="phase === 'won'">{{ t(props.text.win) }}</p>
        <p v-if="phase === 'lost'">{{ t(props.text.loss) }}</p>
        <NuxtLink v-if="phase === 'won'" to="/studio" class="sh-pill sd-light-pill">{{ t(props.text.studio) }}</NuxtLink>
        <button v-else class="sh-pill sd-light-pill" type="button" @click="start">{{ t(phase === 'lost' ? props.text.retry : props.text.action) }}</button>
        <small v-if="phase === 'ready'">{{ t(props.text.hint) }}</small>
      </div>
    </div>
  </section>
</template>

<style scoped>
.sd-game { padding-block: 0; color: #f7f4ee; }
.sd-game .sd-game-copy .sd-display {
  margin-inline-start: -2px;
  font-size: clamp(30px, 5.2vw, 76px) !important;
  letter-spacing: normal;
  overflow-wrap: anywhere;
}
.sd-game .sd-game-copy p {
  max-width: 52ch;
  margin-block: 26px 28px !important;
  font-size: clamp(16px, 1.5vw, 20px);
  line-height: 1.5;
  text-wrap: balance;
  overflow-wrap: anywhere;
}
.sd-game-copy > span { font-weight: 500; }
@media (min-width: 1101px) {
  .sd-game {
    grid-template-columns: minmax(0, 1.1fr) minmax(0, .9fr);
    column-gap: clamp(24px, 5vw, 80px);
  }
}
@media (max-width: 860px) {
  .sd-game { grid-template-columns: minmax(0, 1fr); gap: 24px; }
}

.sd-game-board {
  border-radius: clamp(20px, 2.1vw, 30px);
  background: radial-gradient(70% 50% at 50% 100%, #ff963c9e, transparent 70%), #0003;
}

.sd-game-score > span {
  display: flex;
  gap: .35em;
  min-width: 0;
  white-space: nowrap;
}
.sd-game-score > span > span { overflow: hidden; text-overflow: ellipsis; }
.sd-game-controls {
  inset: 21% 7%;
  align-content: safe center;
  gap: clamp(5px, 1vw, 14px);
  overflow: auto;
  overflow-wrap: anywhere;
}
.sd-game-controls:has(small) {
  grid-template-rows: minmax(0, 1fr) auto minmax(0, 1fr);
  align-content: normal;
  row-gap: clamp(5px, 1.4vw, 21px);
}
.sd-game .sd-game-controls .sh-pill {
  --brand-font-ui: var(--brand-font-body);
  max-width: 100%;
  min-height: clamp(44px, 3.4vw, 50px);
  padding: 10px clamp(10px, 3vw, 38px);
  font-family: var(--brand-font-body);
  font-size: clamp(13px, 1.06vw, 16px);
  font-weight: 500;
  line-height: 1.125;
  letter-spacing: .04em;
  white-space: normal;
  text-transform: uppercase;
}
.sd-game-controls:has(small) button { grid-row: 2; }
.sd-game-controls small {
  grid-row: 3;
  align-self: start;
  color: #f7f4eea6;
  font-size: clamp(10px, .9vw, 13px);
  line-height: 1.55;
}

.sd-game-track .sd-game-drop {
  width: 5.2%;
  aspect-ratio: .86;
  rotate: none;
  border-radius: 0;
  clip-path: polygon(50% 0, 72% 23%, 90% 47%, 97% 65%, 91% 82%, 74% 95%, 50% 100%, 26% 95%, 9% 82%, 3% 65%, 10% 47%, 28% 23%);
  background: radial-gradient(circle at 39% 39%, #ffe1b8, #ff8a2b 75%);
  box-shadow: none;
}

.sd-game-catch {
  position: absolute;
  top: 81%;
  width: 2.5%;
  aspect-ratio: 1;
  border: 1px solid #fff5da;
  border-radius: 50%;
  box-shadow: 0 0 14px #ffae61;
  animation: sd-catch-glow .42s ease-out both;
}

@keyframes sd-catch-glow {
  from { translate: -50% -50%; scale: .4; opacity: 1; }
  to { translate: -50% -95%; scale: 3.2; opacity: 0; }
}

@media (prefers-reduced-motion: reduce) {
  .sd-game-catch { display: none; }
}
</style>
