<script setup lang="ts">
const props = defineProps<{ text: Record<string, string>; poster?: string }>();

const { t } = useHomeLocale();
const { storefrontMediaUrl } = useStorefrontContent();
const topics = [
  { key: 'salon', x: 564, y: 40, tilt: 22, delay: 0 },
  { key: 'reward', x: 417, y: 126, tilt: 21, delay: -1.4 },
  { key: 'earn', x: 91, y: 703, tilt: -11, delay: -2.1 },
  { key: 'track', x: 188, y: 824, tilt: -19, delay: -.7 },
  { key: 'share', x: 333, y: 903, tilt: -30, delay: -2.8 },
];
const title = computed(() => t(props.text.title));
const visibleTopics = computed(() => topics.flatMap(topic =>
  props.text[topic.key] ? [{ ...topic, label: t(props.text[topic.key]) }] : [],
));
const fitsOrbit = computed(() => {
  const lines = title.value.trim().split('\n');
  return lines.length <= 3 && lines.every(line => line.length <= 14) &&
    visibleTopics.value.every(topic => topic.label.length <= 56);
});
</script>

<template>
  <section class="sh-container sd-blogger-section" aria-labelledby="home-bloggers-heading">
    <div class="sh-bloggers-copy sd-blogger-copy">
      <p>{{ t(text.body) }}</p>
      <NuxtLink to="/partnerships#bloggers" class="sh-pill">{{ t(text.action) }}</NuxtLink>
    </div>
    <div class="sd-blogger-orbit" :class="{ 'sd-blogger-orbit--positioned': fitsOrbit }">
      <div class="sd-blogger-visual">
        <div class="sd-blogger-glow" aria-hidden="true">
          <i class="sd-blogger-ring sd-blogger-ring--outer" />
          <i class="sd-blogger-ring sd-blogger-ring--inner" />
        </div>
        <img v-if="poster" class="sd-blogger-poster" :src="storefrontMediaUrl(poster)" alt="" loading="lazy" />
        <h2 id="home-bloggers-heading" class="sd-display sd-heading-glow" data-home-reveal>{{ title }}</h2>
        <NuxtLink to="/partnerships#bloggers" class="sd-blogger-info" :aria-label="t(text.action)" data-home-reveal><span aria-hidden="true">?</span></NuxtLink>
      </div>
      <ul>
        <li
          v-for="topic in visibleTopics"
          :key="topic.key"
          :style="{ '--topic-x': topic.x, '--topic-y': topic.y, '--topic-tilt': topic.tilt + 'deg', '--topic-delay': topic.delay + 's' }"
          data-home-reveal
        >
          <i aria-hidden="true" /><span>{{ topic.label }}</span>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.sd-blogger-section {
  --orbit-unit: calc(min(100vw - 40px, 630px) / 952);
  display: grid;
  justify-items: center;
  gap: 30px;
}

.sd-blogger-copy { width: 100%; min-width: 0; padding: 0; }
.sd-blogger-copy p { margin-bottom: 21px; }
.sd-blogger-copy :is(p, a) { overflow-wrap: anywhere; max-width: 100%; }
.sd-blogger-copy .sh-pill { white-space: normal; text-align: center; }
.sd-blogger-orbit {
  position: relative;
  isolation: isolate;
  width: min(100%, calc(952 * var(--orbit-unit)));
}
.sd-blogger-visual {
  position: relative;
  isolation: isolate;
  min-height: calc(610 * var(--orbit-unit));
  display: grid;
  justify-items: center;
  align-content: center;
  gap: 16px;
  padding: clamp(24px, 4vw, 56px);
}
.sd-blogger-glow {
  position: absolute;
  z-index: -1;
  inset: 0;
  overflow: clip;
  filter: drop-shadow(0 0 9px #fdb472a9);
}
.sd-blogger-glow::before {
  content: '';
  position: absolute;
  left: 50%;
  top: 52.2%;
  width: 52%;
  aspect-ratio: 1;
  translate: -50% -50%;
  border-radius: 50%;
  background: radial-gradient(closest-side, #ffeccd33, #fca0506e 40%, #ff8a3a26 72%, transparent);
}
.sd-blogger-ring {
  position: absolute;
  display: block;
  left: 49.9%;
  top: 52.2%;
  aspect-ratio: 1;
  translate: -50% -50%;
  border-radius: 50%;
  mask-image: radial-gradient(farthest-side, transparent calc(100% - 3 * var(--orbit-unit)), #000 calc(100% - 2.7 * var(--orbit-unit)));
}
.sd-blogger-ring--outer {
  width: calc(844 * var(--orbit-unit));
  background: conic-gradient(#ffe1b4 0 9deg, transparent 9deg 76deg, #ffe1b4 76deg 150deg, transparent 150deg 245deg, #ffe1b4 245deg);
}
.sd-blogger-ring--inner {
  width: calc(544 * var(--orbit-unit));
  background: conic-gradient(transparent 0 70deg, #ffe5bf 70deg 210deg, transparent 210deg 262deg, #ffe5bf 262deg 340deg, transparent 340deg);
}
.sd-blogger-poster {
  position: absolute;
  z-index: -1;
  left: 50%; top: 47%;
  width: calc(290 * var(--orbit-unit));
  aspect-ratio: 1;
  translate: -50% -50%;
  border-radius: 50%;
  object-fit: cover;
  opacity: .62;
}
.sd-blogger-orbit h2.sd-display {
  z-index: 1;
  max-width: 100%;
  margin: 0;
  text-align: center;
  overflow-wrap: anywhere;
  font-size: max(25px, calc(75 * var(--orbit-unit))) !important;
  line-height: .97 !important;
  letter-spacing: 0;
}
.sd-blogger-orbit ul {
  display: grid;
  gap: 14px;
  margin-top: 20px;
  padding: 0;
  list-style: none;
}
.sd-blogger-orbit li {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
  padding: 10px;
  border: 1px solid #e6bc8caa;
  border-radius: 999px;
  background: linear-gradient(#555557, #38383a);
  color: #fff;
  box-shadow: 0 0 22px #ff963c71;
}
.sd-blogger-orbit li > span {
  min-width: 0;
  overflow-wrap: anywhere;
  font-size: max(12px, calc(14 * var(--orbit-unit)));
  font-weight: 700;
  line-height: 1.29;
  white-space: pre-line;
  text-transform: uppercase;
}
.sd-blogger-orbit li > span::before { content: '[ '; }
.sd-blogger-orbit li > span::after { content: ' ]'; }
.sd-blogger-orbit li i {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  flex: none;
  background: #b8aaa775;
  border: 1px solid #ffffff50;
  border-radius: 50%;
}
.sd-blogger-orbit li i::before {
  content: '';
  display: block;
  width: 72%;
  height: 72%;
  border-radius: 50%;
  background: white;
  box-shadow: 0 0 12px #fff7;
}
.sd-blogger-info {
  display: grid;
  place-items: center;
  width: clamp(44px, calc(148 * var(--orbit-unit)), 80px);
  aspect-ratio: 1;
  rotate: -12deg;
  border: 1px solid #ffffff55;
  border-radius: 35%;
  background: #555557dd;
  font-size: calc(51 * var(--orbit-unit));
  font-weight: 900;
  transition: rotate .3s ease, box-shadow .3s ease;
}
.sd-blogger-info span { display: grid; place-items: center; width: 62%; height: 62%; border-radius: 26%; background: linear-gradient(145deg, #707072, #414143); }
.sd-blogger-info:hover, .sd-blogger-info:focus-visible { box-shadow: 0 0 32px #ff9d44bb; }

@media (min-width: 1101px) {
  .sd-blogger-section.sh-container {
    --orbit-unit: var(--sd-unit);
    grid-template-columns: minmax(0, 410fr) minmax(0, 952fr);
    width: calc(1462 * var(--orbit-unit));
    max-width: none;
    margin-left: calc(50 * var(--orbit-unit));
    gap: calc(100 * var(--orbit-unit));
  }
  .sd-blogger-copy { align-self: start; padding: calc(26 * var(--orbit-unit)) 0 0; }
  .sd-blogger-copy p { margin-bottom: calc(23 * var(--orbit-unit)); padding-left: calc(2 * var(--orbit-unit)); font-size: calc(14 * var(--orbit-unit)); line-height: 1.43; white-space: pre-line; }
  .sd-blogger-copy .sh-pill { min-height: max(42px, calc(42 * var(--orbit-unit))); padding: 8px min(2vw, 30px); }
  .sd-blogger-orbit--positioned { min-height: calc(1030 * var(--orbit-unit)); }
  .sd-blogger-orbit--positioned .sd-blogger-visual { min-height: calc(900 * var(--orbit-unit)); }
  .sd-blogger-orbit--positioned h2.sd-display {
    position: absolute;
    inset: calc(370 * var(--orbit-unit)) auto auto calc(270 * var(--orbit-unit));
    width: calc(440 * var(--orbit-unit));
    text-align: left;
    line-height: .9 !important;
  }
  .sd-blogger-orbit--positioned li {
    position: absolute;
    inset: calc(var(--topic-y) * var(--orbit-unit)) auto auto calc(var(--topic-x) * var(--orbit-unit));
    width: calc(335 * var(--orbit-unit));
    min-height: calc(104 * var(--orbit-unit));
    padding: 0 calc(6 * var(--orbit-unit));
    border-width: 1.5px;
    gap: calc(26 * var(--orbit-unit));
    rotate: var(--topic-tilt);
    transform-origin: calc(52 * var(--orbit-unit)) 50%;
  }
  .sd-blogger-orbit--positioned li > span { letter-spacing: .03em; }
  .sd-blogger-orbit--positioned li i { width: calc(92 * var(--orbit-unit)); height: calc(92 * var(--orbit-unit)); }
  .sd-blogger-orbit--positioned .sd-blogger-info {
    position: absolute;
    inset: calc(278 * var(--orbit-unit)) auto auto calc(626 * var(--orbit-unit));
    width: calc(148 * var(--orbit-unit));
  }
}

@media (prefers-reduced-motion: no-preference) {
  .sd-blogger-glow::before { animation: sd-blogger-brighten 4.5s ease-in-out infinite; }
  .sd-blogger-ring { animation: sd-blogger-spin 70s linear infinite; }
  .sd-blogger-orbit li:not(:hover) { animation: sd-blogger-pulse 3.6s var(--topic-delay) ease-in-out infinite; }
  .sd-blogger-info:hover, .sd-blogger-info:focus-visible { rotate: 0deg; }
}

@media (min-width: 1101px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) {
  .sd-blogger-orbit--positioned li:hover { scale: 1.04; box-shadow: 0 0 44px #ff963c, 0 14px 30px #0006; }
}

@keyframes sd-blogger-brighten { 50% { scale: 1.14; opacity: .8; } }
@keyframes sd-blogger-spin { to { rotate: 360deg; } }
@keyframes sd-blogger-pulse { 50% { box-shadow: 0 0 40px #ff963c, 0 0 8px #ffeccd66; } }
</style>
