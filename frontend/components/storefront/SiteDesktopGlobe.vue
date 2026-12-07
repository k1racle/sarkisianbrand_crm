<script setup lang="ts">
const props = defineProps<{ text: Record<string, string>; image?: string }>();
const { t } = useHomeLocale();
const { storefrontMediaUrl } = useStorefrontContent();
const route = useRoute();

type Pose = { lon: number; lat: number };
type Vector = { x: number; y: number; z: number };
type Globe = Awaited<ReturnType<typeof import('~/utils/storefront-globe').createStorefrontGlobe>>;

const section = ref<HTMLElement>();
const sphere = ref<HTMLElement>();
const canvas = ref<HTMLCanvasElement>();
const fallbackCanvas = ref<HTMLCanvasElement>();
const overlay = ref<HTMLCanvasElement>();
const rendererMode = ref<'webgl' | 'canvas'>();
const slider = ref(0);
const selectedPlace = ref('');
const label = ref<{ place: string; x: number; y: number; opacity: number; left: boolean }>();
const places = computed(() => [...new Set((props.text.places || '').split('\n').map(place => place.trim()).filter(Boolean))]);
const locations = new Map<string, [number, number]>(Object.entries({
  Краснодар: [39, 45], Москва: [37.6, 55.8], 'Санкт-Петербург': [30.3, 59.9], Армения: [44.5, 40.2],
  Дубай: [55.3, 25.2], 'Дубай, ОАЭ': [55.3, 25.2], Испания: [-3.7, 40.4], Франция: [2.3, 47.5],
  Германия: [10.2, 51.3], Польша: [19.5, 52], Италия: [12.5, 42.2], 'Нью-Йорк': [-74, 40.7],
  Майами: [-80.2, 25.8], 'Лос-Анджелес': [-118.2, 34],
} satisfies Record<string, [number, number]>));
const stops = [
  { title: 'Россия', lon: 46, lat: 53, places: ['Краснодар', 'Москва', 'Санкт-Петербург'] },
  { title: 'Армения', lon: 49, lat: 43, places: ['Армения'] },
  { title: 'ОАЭ', lon: 57, lat: 29, places: ['Дубай, ОАЭ', 'Дубай'] },
  { title: 'Европа', lon: 6, lat: 43, places: ['Испания', 'Франция', 'Германия', 'Польша', 'Италия'] },
  { title: 'США', lon: -96, lat: 35, places: ['Нью-Йорк', 'Майами', 'Лос-Анджелес'] },
];
const overview = { lon: stops[0]!.lon, lat: stops[0]!.lat };
const degrees = Math.PI / 180;
const tourLength = 23_000;
const steps = 1000;
const overlaySize = 512;
const radius = overlaySize / 2;
const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n));
const ease = (value: number) => {
  const x = clamp(value);
  return x * x * x * (10 + x * (6 * x - 15));
};
const shortestAngle = (from: number, to: number) => ((to - from + 540) % 360) - 180;
const motionAllowed = ref(false);
const sliderDescription = computed(() => {
  const name = selectedPlace.value;
  return name || (slider.value ? t(tourStep(slider.value).stop.title) : t(props.text.slider));
});

const points = new Map([...locations].map(([name, coords]) => [name, worldPoint(...coords)]));
const trails = new Map([...points].map(([name, point]) => [name, greatCircle(points.get('Краснодар')!, point)]));
const light = stops.map(() => 0);
let globe: Globe | undefined;
let resizeObserver: ResizeObserver | undefined;
let observer: IntersectionObserver | undefined;
let reducedMotion: MediaQueryList | undefined;
let frame = 0;
let lastTime = 0;
let shown = false;
let nearCenter = false;
let controlled = false;
let targetProgress = Math.round(.71 / stops.length * steps);
let clickedPlace = '';
let camera: Pose = { ...overview };
let activeLabel = '';
let labelOpacity = 0;
let drag: { pointer: number; x: number; progress: number; width: number } | undefined;

function worldPoint(lon: number, lat: number): Vector {
  return {
    x: Math.cos(lat * degrees) * Math.sin(lon * degrees),
    y: Math.sin(lat * degrees),
    z: Math.cos(lat * degrees) * Math.cos(lon * degrees),
  };
}

function greatCircle(from: Vector, to: Vector) {
  const angle = Math.acos(clamp(from.x * to.x + from.y * to.y + from.z * to.z, -1, 1));
  if (angle < .001) return [];
  const sin = Math.sin(angle);
  return Array.from({ length: 37 }, (_, i) => {
    const amount = i / 36;
    const a = Math.sin((1 - amount) * angle) / sin;
    const b = Math.sin(amount * angle) / sin;
    return { x: from.x * a + to.x * b, y: from.y * a + to.y * b, z: from.z * a + to.z * b };
  });
}

function tourStep(progress: number) {
  const time = progress / steps * stops.length;
  const index = Math.min(stops.length - 1, Math.floor(time));
  const amount = ease((time - index) / .71);
  const stop = stops[index]!;
  const previous = stops[index - 1] || overview;
  return {
    stop, index, amount,
    lon: previous.lon + shortestAngle(previous.lon, stop.lon) * amount,
    lat: previous.lat + (stop.lat - previous.lat) * amount,
  };
}

function paintPins(place: string, opacity: number) {
  const context = overlay.value?.getContext('2d');
  if (!context) return;
  const lon = camera.lon * degrees;
  const lat = camera.lat * degrees;
  const sinLon = Math.sin(lon);
  const cosLon = Math.cos(lon);
  const sinLat = Math.sin(lat);
  const cosLat = Math.cos(lat);

  function project(point: Vector) {
    const z = point.z * cosLon + point.x * sinLon;
    return {
      x: (1 + point.x * cosLon - point.z * sinLon) * radius,
      y: (1 - point.y * cosLat + z * sinLat) * radius,
      depth: clamp(point.y * sinLat + z * cosLat),
    };
  }

  context.clearRect(0, 0, overlaySize, overlaySize);
  const point = points.get(place);
  if (!point) {
    label.value = undefined;
    return;
  }
  const pin = project(point);
  const routePoints = places.value.includes('Краснодар') ? trails.get(place) : undefined;
  if (routePoints?.length && opacity > .01) {
    let previous = project(routePoints[0]!);
    context.lineWidth = 1.15;
    context.lineCap = 'round';
    for (const segment of routePoints.slice(1)) {
      const next = project(segment);
      const strength = ease(Math.min(previous.depth, next.depth) * 4) * opacity;
      if (strength > .01) {
        context.beginPath();
        context.moveTo(previous.x, previous.y);
        context.lineTo(next.x, next.y);
        context.strokeStyle = 'rgba(226, 172, 117, ' + strength * .52 + ')';
        context.stroke();
      }
      previous = next;
    }
  }
  for (const name of places.value) {
    const location = points.get(name);
    if (!location || name === place) continue;
    const other = project(location);
    if (other.depth <= .04) continue;
    context.beginPath();
    context.arc(other.x, other.y, 1.65, 0, Math.PI * 2);
    context.fillStyle = 'rgba(247, 221, 190, ' + (.18 + .3 * other.depth) + ')';
    context.fill();
  }
  const strength = ease(pin.depth * 3) * opacity;
  if (strength > .01) {
    const glow = context.createRadialGradient(pin.x, pin.y, 1, pin.x, pin.y, 17);
    glow.addColorStop(0, 'rgba(244, 190, 130, ' + strength * .58 + ')');
    glow.addColorStop(.23, 'rgba(232, 156, 88, ' + strength * .32 + ')');
    glow.addColorStop(1, 'rgba(232, 156, 88, 0)');
    context.fillStyle = glow;
    context.fillRect(pin.x - 17, pin.y - 17, 34, 34);
    context.fillStyle = 'rgba(255, 235, 205, ' + strength + ')';
    context.beginPath();
    context.arc(pin.x, pin.y, 3.1, 0, Math.PI * 2);
    context.fill();
  }

  const x = pin.x / overlaySize;
  const y = pin.y / overlaySize;
  const alpha = strength * ease((pin.depth - .35) * 4);
  label.value = alpha > .02 ? { place, x: x * 100, y: y * 100, opacity: alpha, left: x > .58 } : undefined;
}

function queueRender() {
  if (!frame && globe && shown && !document.hidden) frame = requestAnimationFrame(render);
}

function render(now: number) {
  frame = 0;
  if (!globe || !shown || document.hidden) return;
  const delta = lastTime ? Math.min(48, now - lastTime) : 16;
  lastTime = now;
  const auto = motionAllowed.value && nearCenter && !controlled && targetProgress < steps;
  if (auto) targetProgress = Math.min(steps, targetProgress + delta * steps / tourLength);

  const view = tourStep(targetProgress);
  const target = { lon: view.lon, lat: view.lat };
  const stop = view.amount >= .52 ? view.stop : stops[view.index - 1];
  const nextPlace = clickedPlace || stop?.places.find(place => places.value.includes(place)) || '';
  selectedPlace.value = nextPlace;

  const distance = Math.hypot(shortestAngle(camera.lon, target.lon), target.lat - camera.lat);
  const follow = motionAllowed.value && distance > .025 ? 1 - Math.exp(-delta / (auto ? 105 : 132)) : 1;
  camera.lon += shortestAngle(camera.lon, target.lon) * follow;
  camera.lat += (target.lat - camera.lat) * follow;
  if (auto) slider.value = Math.round(targetProgress);
  else if (clickedPlace) {
    const remaining = targetProgress - slider.value;
    slider.value = Math.abs(remaining) <= 1 || !motionAllowed.value ? targetProgress : slider.value + remaining * follow;
  }

  const settle = motionAllowed.value ? 1 - Math.exp(-delta / 155) : 1;
  let needsLight = false;
  for (let i = 0; i < light.length; i++) {
    const desired = i === view.index ? view.amount : i === view.index - 1 ? 1 - view.amount : 0;
    const weight = stops[i]!.places.some(place => places.value.includes(place)) ? desired : 0;
    const difference = weight - light[i]!;
    light[i] = Math.abs(difference) <= .003 ? weight : light[i]! + difference * settle;
    needsLight ||= Math.abs(difference) > .003;
  }

  if (!motionAllowed.value) {
    activeLabel = nextPlace;
    labelOpacity = 1;
  } else if (nextPlace !== activeLabel) {
    labelOpacity = Math.max(0, labelOpacity - delta / 145);
    if (!activeLabel || !labelOpacity) {
      activeLabel = nextPlace;
      labelOpacity = 0;
    }
  } else {
    labelOpacity = Math.min(1, labelOpacity + delta / 280);
  }

  globe.paint(camera, light, locations.get(activeLabel), labelOpacity);
  paintPins(activeLabel, labelOpacity);
  if (auto || follow < 1 || needsLight || labelOpacity < 1 || activeLabel !== nextPlace) queueRender();
  else lastTime = 0;
}

function focusAt(progress: number, place = '') {
  controlled = true;
  clickedPlace = place;
  targetProgress = clamp(progress, 0, steps);
  if (!place) slider.value = targetProgress;
  queueRender();
}

function seek(event: Event) {
  focusAt(Number((event.target as HTMLInputElement).value));
}

function startDrag(event: PointerEvent) {
  if (!event.isPrimary || event.button !== 0) return;
  const stage = event.currentTarget as HTMLElement;
  controlled = true;
  drag = { pointer: event.pointerId, x: event.clientX, progress: targetProgress, width: stage.clientWidth };
  stage.setPointerCapture(event.pointerId);
}

function rotate(event: PointerEvent) {
  if (drag && drag.pointer === event.pointerId && drag.width) {
    const distance = event.clientX - drag.x;
    if (Math.abs(distance) > 3) focusAt(drag.progress - distance / drag.width * steps * 1.5);
  }
}

function stopDrag(event: PointerEvent) {
  if (drag?.pointer === event.pointerId) drag = undefined;
}

function showPlace(place: string) {
  const index = stops.findIndex(stop => stop.places.includes(place));
  if (index >= 0) focusAt(Math.round((index + .84) / stops.length * steps), place);
}

function pause() {
  cancelAnimationFrame(frame);
  frame = 0;
  lastTime = 0;
}

function visibilityChanged() {
  if (document.hidden) pause();
  else queueRender();
}

function syncMotion() {
  motionAllowed.value = !reducedMotion?.matches && route.query.layoutPreview !== '1';
  queueRender();
}

watch([canvas, fallbackCanvas], async ([target, fallback], _, cleanup) => {
  if (!target || !fallback) return;
  let disposed = false;
  cleanup(() => {
    disposed = true;
    pause();
    resizeObserver?.disconnect();
    globe?.dispose();
    globe = undefined;
    rendererMode.value = undefined;
  });

  try {
    const { createStorefrontGlobe } = await import('~/utils/storefront-globe');
    if (disposed) return;
    const renderer = await createStorefrontGlobe(target, fallback, mode => {
      if (!disposed) {
        rendererMode.value = mode;
        queueRender();
      }
    });
    if (disposed) {
      renderer.dispose();
      return;
    }
    globe = renderer;
    const resize = () => {
      if (!sphere.value) return;
      renderer.resize(sphere.value.clientWidth);
      queueRender();
    };
    if (sphere.value && 'ResizeObserver' in window) {
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(sphere.value);
    }
    resize();
  } catch {
    // The sphere's CSS lighting stays visible while canvas rendering is unavailable.
  }
}, { flush: 'post' });

watch(places, queueRender);

onMounted(() => {
  reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  reducedMotion.addEventListener('change', syncMotion);
  syncMotion();
  document.addEventListener('visibilitychange', visibilityChanged);
  if (section.value && 'IntersectionObserver' in window) {
    observer = new IntersectionObserver(([entry]) => {
      if (!entry) return;
      const proportion = entry.intersectionRect.height / Math.min(entry.boundingClientRect.height, innerHeight);
      shown = entry.isIntersecting;
      nearCenter = proportion >= .55;
      if (shown) queueRender();
      else pause();
    }, { threshold: [0, .05, .1, .2, .3, .4, .5, .6, .7, .8, .9, 1] });
    observer.observe(section.value);
  } else {
    shown = true;
    queueRender();
  }
});

onBeforeUnmount(() => {
  pause();
  observer?.disconnect();
  reducedMotion?.removeEventListener('change', syncMotion);
  document.removeEventListener('visibilitychange', visibilityChanged);
});
</script>

<template>
  <section ref="section" class="sd-world sh-container" :class="{ 'sd-world--interactive': !props.image }" aria-labelledby="desktop-world-heading">
    <div class="sd-world-scene">
      <div class="sd-world-copy">
        <h2 id="desktop-world-heading" class="sd-display sd-heading-glow">{{ t(props.text.title) }}</h2>
        <p v-if="props.text.body">{{ t(props.text.body) }}</p>
        <p class="sd-world-count"><strong>{{ places.length }}</strong> {{ t(props.text.count) }}</p>
        <ul>
          <li v-for="place in places" :key="place">
            <button v-if="!props.image && locations.has(place)" type="button" :data-place="place" :aria-current="selectedPlace === place || undefined" @click="showPlace(place)">{{ place }}</button>
            <span v-else>{{ place }}</span>
          </li>
        </ul>
        <label v-if="!props.image" class="sd-world-slider">
          <span>{{ t(props.text.rotate) }}</span>
          <input type="range" min="0" :max="steps" :value="slider" :aria-label="t(props.text.slider)" :aria-valuetext="sliderDescription" @input="seek" />
        </label>
      </div>
      <img v-if="props.image" class="sd-world-image" :src="storefrontMediaUrl(props.image)" alt="" loading="lazy" />
      <div v-else class="sd-world-stage" :data-renderer="rendererMode" aria-hidden="true" @pointerdown="startDrag" @pointermove="rotate" @pointerup="stopDrag" @pointercancel="stopDrag" @lostpointercapture="stopDrag">
        <span class="sd-world-territory">{{ t(tourStep(slider).stop.title) }}</span>
        <div class="sd-world-orbits">
          <i class="sd-world-orbit" />
        </div>
        <div ref="sphere" class="sd-world-sphere">
          <canvas v-show="rendererMode === 'webgl'" ref="canvas" class="sd-world-earth" />
          <canvas v-show="rendererMode === 'canvas'" ref="fallbackCanvas" class="sd-world-earth" />
          <canvas ref="overlay" class="sd-world-light" :width="overlaySize" :height="overlaySize" />
          <span v-if="label" class="sd-world-marker" :data-place="label.place" :class="{ 'is-left': label.left }"
            :style="{ left: label.x + '%', top: label.y + '%', opacity: label.opacity }">{{ label.place }}</span>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.sd-world.sh-container { display: block; }

.sd-world-scene {
  --world-slider-arrows: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M5.5 4 2 8l3.5 4M10.5 4 14 8l-3.5 4' fill='none' stroke='%23222' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  display: grid;
  grid-template-columns: minmax(0, .55fr) minmax(0, 1fr);
  align-items: center;
  gap: 3%;
}

.sd-world-sphere {
  position: relative;
  width: 72%;
  aspect-ratio: 1;
  border-radius: 50%;
  background: radial-gradient(circle at 36% 28%, #395871, #182d45 52%, #0b1828 84%);
  box-shadow: 0 24px 64px #080d1890, 0 0 0 1px #a6bbce32, 0 0 56px #c78e5d26;
}

.sd-world-sphere :is(.sd-world-earth, .sd-world-light) {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  background: none;
  box-shadow: none;
  pointer-events: none;
}

.sd-world-stage::before { opacity: .27; }
.sd-world-orbits {
  position: absolute;
  inset: 0;
  overflow: clip;
  pointer-events: none;
}
.sd-world-orbits .sd-world-orbit { z-index: auto; border-color: #e0c1a527; }

.sd-world-copy { min-width: 0; }
.sd-world-copy :is(.sd-display, .sd-world-count).sh-motion-pending:not(:focus-within) {
  translate: 0 14px;
  scale: none;
  filter: none;
}
.sd-world.sh-container .sd-world-copy :is(h2, p, label span) { overflow-wrap: anywhere; }
.sd-world-copy ul { grid-template-columns: repeat(3, minmax(0, auto)); }
.sd-world .sd-world-copy li > :is(button, span) {
  border: 1px solid #cbb9a64b;
  color: #f4ece2;
  background: #241f1be3;
}
.sd-world .sd-world-copy li > :is(button, span)::before {
  width: 5px;
  height: 5px;
  background: #c9ab91;
  box-shadow: none;
}
.sd-world .sd-world-copy li > button { transition: background-color .24s ease, border-color .24s ease; }
.sd-world .sd-world-copy li > button:hover { background: #43342a; border-color: #dbac7b99; }
.sd-world .sd-world-copy li > button[aria-current="true"] {
  background: #4b3829;
  border-color: #ff912c;
}
.sd-world .sd-world-copy li > button[aria-current="true"]::before { background: #ff912c; }
.sd-world .sd-world-copy :is(button, input):focus-visible { outline: 2px solid #f4cb9d; outline-offset: 3px; }

.sd-world-slider { flex-wrap: wrap; gap: 14px; }
.sd-world-slider input { cursor: ew-resize; flex: 1 1 100px; }
.sd-world-slider input::-webkit-slider-thumb {
  width: 27px;
  height: 27px;
  margin-top: -12px;
  border: 1px solid #e7c3a0;
  background: #f0e2d1 var(--world-slider-arrows) center / 13px no-repeat;
}
.sd-world-slider input::-moz-range-thumb {
  width: 27px;
  height: 27px;
  border: 1px solid #e7c3a0;
  background: #f0e2d1 var(--world-slider-arrows) center / 13px no-repeat;
}
.sd-world-slider input::-webkit-slider-runnable-track { height: 3px; background: #c9af9870; }
.sd-world-slider input::-moz-range-track { height: 3px; background: #c9af9870; }

.sd-world-marker {
  position: absolute;
  z-index: 2;
  translate: 11px -50%;
  max-width: min(144px, 36vw);
  padding: 5px 9px;
  border: 1px solid #f1c99a60;
  border-radius: 5px;
  color: #fff0de;
  background: #161c26f2;
  box-shadow: 0 4px 18px #070b14a8;
  font-size: clamp(10px, .85vw, 14px);
  font-weight: 600;
  line-height: 1.2;
  overflow-wrap: anywhere;
  pointer-events: none;
}
.sd-world-marker.is-left { translate: calc(-100% - 11px) -50%; }

@media (min-width: 1101px) {
  .sd-world.sh-container { padding: 0; }
  .sd-world--interactive { min-height: 128svh; }
  .sd-world--interactive .sd-world-scene {
    position: sticky;
    top: 0;
    min-height: 100svh;
    padding-block: calc(104 * var(--sd-unit)) calc(28 * var(--sd-unit));
    grid-template-columns: minmax(0, 486fr) minmax(0, 902fr);
    column-gap: calc(24 * var(--sd-unit));
  }
  .sd-world--interactive .sd-world-stage { aspect-ratio: auto; min-height: max(340px, calc(100svh - 132 * var(--sd-unit))); }
  .sd-world--interactive .sd-world-sphere { width: min(70%, calc(612 * var(--sd-unit)), max(220px, calc(100svh - 180 * var(--sd-unit)))); }
  .sd-world--interactive .sd-world-copy {
    display: grid;
    align-content: center;
    gap: 18px;
    padding: 0;
  }
  .sd-world.sh-container .sd-world-copy { color: #f7f4ee; }
  .sd-world.sh-container .sd-world-copy h2.sd-display {
    font-size: clamp(30px,5.2vw,76px) !important;
    line-height: .96 !important;
    letter-spacing: .01em;
  }
  .sd-world--interactive .sd-world-copy > p {
    margin: 0 !important;
    font-size: 16px;
  }
  .sd-world .sd-world-count { gap: 12px; }
  .sd-world .sd-world-count strong { font-size: clamp(40px,5vw,72px); }
  .sd-world-copy ul {
    grid-template-columns: repeat(3,auto);
    justify-content: start;
    gap: 8px 10px;
    margin: 0;
  }
  .sd-world .sd-world-copy li > :is(button, span),
  .sd-world .sd-world-copy li > button[aria-current="true"] {
    min-height: 0;
    padding: 7px 14px;
    border-color: #fff;
    color: #202020;
    background: #fff;
    font-size: 14px;
    font-weight: 600;
    line-height: 1.55;
  }
  .sd-world .sd-world-copy li > :is(button, span)::before,
  .sd-world .sd-world-copy li > button[aria-current="true"]::before {
    width: 7px;
    height: 7px;
    background: #ff9234;
    box-shadow: 0 0 10px #ff9234;
  }
  .sd-world-slider {
    position: absolute;
    z-index: 7;
    left: calc(2 * var(--sd-unit));
    bottom: clamp(64px,14vh,126px);
    width: min(calc(390.25 * var(--sd-unit)),483px);
    min-height: 56px;
    margin: 0;
    padding: 0 24px 0 28px;
    box-shadow: 0 12px 32px #0006;
    background: #1e1e1ff0;
  }
  .sd-world-slider span { font: 800 11px/1 var(--brand-font-body); letter-spacing: .2em; }
  .sd-world-territory {
    position: absolute;
    z-index: 2;
    top: 7%;
    left: 50%;
    translate: -50% 0;
    color: #fff;
    font: 900 clamp(22px,2.4vw,34px)/1 var(--sd-display);
    letter-spacing: .02em;
    text-shadow: 0 2px 18px #0000008c;
    white-space: nowrap;
  }
  .sd-world-territory::after {
    content: '';
    display: block;
    width: 46%;
    height: 3px;
    margin: 8px auto 0;
    border-radius: 3px;
    background: linear-gradient(90deg,#ff7a1a,#ffd08a,#ff5a4f);
  }
  .sd-world-orbit { inset: 4% 0; }
}

@media (max-width: 860px) {
  .sd-world-scene { grid-template-columns: minmax(0, 1fr); gap: 28px; }
  .sd-world-stage { width: min(100%, 460px); justify-self: center; }
}

@media (prefers-reduced-motion: reduce) {
  .sd-world .sd-world-copy li > button { transition: none; }
}
</style>
