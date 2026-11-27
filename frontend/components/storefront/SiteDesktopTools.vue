<script setup lang="ts">
import { catalogVolume } from '~/shared/catalog-volume';
import { storefrontVariantPrice } from '~/shared/product-merchandising';

const props = defineProps<{ text: Record<string, string>; images: Record<string, string> }>();
const config = useRuntimeConfig();
const { t, formatPrice } = useHomeLocale();
const { storefrontMediaUrl } = useStorefrontContent();
const { addToCart } = useStorefront();
const tools = [
  { id: 'gel', search: 'гель' },
  { id: 'burr', search: 'фреза' },
  { id: 'scissors', search: 'ножницы' },
] as const;
type Tool = typeof tools[number];
const stage = ref<HTMLElement>();
const current = ref<Tool>(tools[0]);
const run = ref(0);
const revealed = ref(false);
const product = shallowRef<any>(null);
const adding = ref(false);
const added = ref(false);
const failure = ref(false);
let visible: IntersectionObserver | undefined;
let request: AbortController | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;
const variant = computed(() => {
  const variants = product.value?.variants?.filter((item: any) => item.isActive !== false) || [];
  return variants.find((item: any) => Number(item.stock || 0) > Number(item.reserved || 0)) || variants[0];
});
const stock = computed(() => Number(variant.value?.stock || 0) > Number(variant.value?.reserved || 0));
const price = computed(() => variant.value ? storefrontVariantPrice(variant.value, false) : Number(product.value?.basePrice || 0));
const size = computed(() => product.value ? catalogVolume(variant.value, product.value) : '');
const heading = computed(() => t(props.text.title).trim().split(/\s+/));
const desktop = '/storefront/desktop/';
const searchLink = computed(() => ({ path: '/catalog', query: { search: current.value.search } }));
const defaultImages = {
  gel: { gel: 'tool-gel.webp', closed: 'tool-closed.webp', lid: 'tool-lid.webp', empty: 'tool-empty.webp' },
  burr: { burr: 'tool-burr.webp' },
  scissors: { scissors: 'tool-scissors.webp' },
};
const hasPhotoOverrides = computed(() => Object.entries(defaultImages[current.value.id])
  .some(([key, file]) => props.images[key] !== undefined && props.images[key] !== desktop + file));

async function select(tool: Tool) {
  visible?.disconnect();
  clearTimeout(timer);
  request?.abort();
  current.value = tool;
  product.value = null;
  revealed.value = false;
  failure.value = false;
  added.value = false;
  run.value++;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) revealed.value = true;
  else timer = setTimeout(() => { revealed.value = true; }, 4400);
  const controller = request = new AbortController();
  try {
    const response = await $fetch<{ items: any[] }>('/products', {
      baseURL: config.public.apiBase,
      query: { search: tool.search, limit: 8 },
      signal: controller.signal,
    });
    if (request !== controller || controller.signal.aborted) return;
    product.value = response.items?.find(item => item.isActive !== false && item.productType !== 'GIFT_CARD' &&
      item.nameRu?.toLocaleLowerCase('ru').includes(tool.search.slice(0, -1))) || null;
  } catch {
    // The selector still links to the catalog if the product data is unavailable.
  }
}

async function purchase() {
  if (!product.value || !variant.value || !stock.value || adding.value) return;
  const id = current.value.id;
  adding.value = true;
  try {
    await addToCart(product.value, 1, variant.value.id);
    if (id === current.value.id) added.value = true;
  } catch {
    if (id === current.value.id) failure.value = true;
  } finally {
    adding.value = false;
  }
}

onMounted(() => {
  if (!stage.value) return;
  visible = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && !run.value) void select(current.value);
  }, { threshold: .35 });
  visible.observe(stage.value);
});
onUnmounted(() => {
  visible?.disconnect();
  clearTimeout(timer);
  request?.abort();
});
</script>

<template>
  <section class="sd-picker sh-container">
    <header class="sd-picker-heading">
      <p>{{ t(text.body) }}</p>
      <h2 class="sd-heading-glow">{{ heading[0] }}<em v-if="heading.length > 1">{{ ' ' + heading.slice(1).join(' ') }}</em></h2>
    </header>
    <div class="sd-picker-layout">
      <ul class="sd-picker-options">
        <li v-for="(tool, index) in tools" :key="tool.id">
          <button type="button" :aria-pressed="current.id === tool.id" @click="select(tool)">
            <span>0{{ index + 1 }}</span>
            <span class="sd-picker-tool-name">{{ t(text[tool.id]) }}</span>
            <span class="sd-picker-description"><span>{{ t(text[tool.id + 'text']) }}</span></span>
          </button>
        </li>
      </ul>

      <div ref="stage" class="sd-picker-stage" :class="{ 'is-revealed': revealed }">
        <div :key="run" class="sd-picker-preview" aria-hidden="true">
          <SiteDesktopToolDiagram v-if="run && !hasPhotoOverrides" :tool="current.id" />
          <div v-else-if="run && current.id === 'gel'" class="sd-picker-jar">
            <img class="jar-empty" :src="storefrontMediaUrl(images.empty || desktop + 'tool-empty.webp')" alt="" />
            <img v-if="images.gel" class="jar-full" :src="storefrontMediaUrl(images.gel)" alt="" />
            <i class="jar-pour" />
            <i class="jar-ripple" />
            <img v-if="images.lid" class="jar-lid" :src="storefrontMediaUrl(images.lid)" alt="" />
            <img v-if="images.closed" class="jar-closed" :src="storefrontMediaUrl(images.closed)" alt="" />
          </div>
          <div v-else-if="run && current.id === 'burr' && images.burr" class="sd-picker-burr">
            <img :src="storefrontMediaUrl(images.burr)" alt="" />
            <i :style="{ '--sd-burr-mask': 'url(' + JSON.stringify(storefrontMediaUrl(images.burr)) + ')' }" />
          </div>
          <div v-else-if="run && current.id === 'scissors' && images.scissors" class="sd-picker-scissors">
            <img class="scissors-assembled" :src="storefrontMediaUrl(images.scissors)" alt="" />
          </div>
        </div>
        <div class="sd-picker-info" :inert="!revealed" :aria-hidden="!revealed">
          <p class="sd-picker-type">{{ t(text[current.id]) }}<template v-if="size"> · {{ size }}</template></p>
          <h3 v-if="product">{{ product.nameRu }}</h3>
          <p>{{ t(text[current.id + 'text']) }}</p>
          <strong v-if="product" class="sd-picker-price">{{ formatPrice(price, product.currency) }}</strong>
          <div class="sd-picker-actions">
            <NuxtLink :to="product ? storefrontProductLink(product) : searchLink" class="sh-pill sd-light-pill">
              {{ t(product ? text.details || 'Подробнее' : text.action) }}
              <span class="sd-picker-arrow" aria-hidden="true">→</span>
            </NuxtLink>
            <button v-if="product && stock" class="sh-pill" type="button" :disabled="adding" @click="purchase">
              {{ t(added ? text.added || 'В корзине' : text.add || 'В корзину') }}
            </button>
          </div>
          <p v-if="failure" role="alert">{{ t('Не удалось добавить товар. Попробуйте ещё раз.') }}</p>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.sd-picker { color: #f7f4ee; }
.sd-picker-heading { display: grid; gap: 14px; margin-bottom: clamp(16px, 2.65vw, 40px); }
.sd-picker-heading p { font-size: 12px; font-weight: 500; line-height: 1.3; letter-spacing: .04em; text-transform: uppercase; }
.sd-picker-heading h2 {
  --sb-font-heading: var(--sd-display);
  --sb-weight-heading: 900;
  font-size: clamp(30px, 5.2vw, 76px);
  line-height: .96;
  letter-spacing: .01em;
  text-transform: uppercase;
  text-wrap: balance;
  overflow-wrap: anywhere;
}
.sd-picker-heading h2 em { font-size: .97em; font-style: normal; }
.sd-picker-layout { display: grid; grid-template-columns: minmax(0, .9fr) minmax(0, 1.1fr); gap: clamp(24px, 4vw, 60px); }
.sd-picker-options { align-self: start; list-style: none; margin: 0; padding: 0; border-bottom: 1px solid var(--sh-line); }
.sd-picker-options button {
  --brand-font-ui: var(--brand-font-body);
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: baseline;
  gap: 6px 18px;
  width: 100%;
  padding: 24px 0;
  border: 0;
  border-top: 1px solid var(--sh-line);
  background: none;
  color: inherit;
  text-align: left;
}
.sd-picker-options button > span:first-child { font-size: 13px; line-height: 1.4; letter-spacing: .04em; color: #bab6ad; }
@layer heading-typography {
  .sd-picker-options .sd-picker-tool-name {
    font-family: var(--sd-display) !important;
    font-weight: 900 !important;
  }
}
.sd-picker-tool-name { font-size: clamp(34px, 4vw, 58px); line-height: 1; text-transform: uppercase; overflow-wrap: anywhere; transition: padding .5s cubic-bezier(.2,.8,.2,1); }
.sd-picker-options button:hover .sd-picker-tool-name, .sd-picker-options button[aria-pressed='true'] .sd-picker-tool-name { padding-left: 14px; }
.sd-picker-description { grid-column: 2; display: grid; grid-template-rows: 0fr; max-width: 44ch; opacity: 0; color: #bab6ad; font-size: 16px; line-height: 1.55; overflow-wrap: anywhere; transition: grid-template-rows .55s, opacity .45s; }
.sd-picker-description > span { min-height: 0; overflow: hidden; }
.sd-picker-options button:is(:hover, :focus-visible, [aria-pressed='true']) .sd-picker-description { grid-template-rows: 1fr; opacity: 1; }
.sd-picker-stage {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, .984fr) minmax(0, 1.016fr);
  min-height: 480px;
  overflow: hidden;
  border: 1px solid var(--sh-line);
  border-radius: 32px;
  background: radial-gradient(70% 55% at 50% 105%, #ffa046, transparent 70%), #0000008c;
}
.sd-picker-preview {
  display: grid;
  place-items: center;
  grid-area: 1 / 1;
  min-width: 0;
  overflow: clip;
  transform: translateX(51.6%);
  transition: transform 1.1s cubic-bezier(.2,.8,.2,1);
}
.sd-picker-stage.is-revealed .sd-picker-preview { transform: translateX(-.4%); }
.sd-picker-preview :deep(.sd-tool-diagram) { width: min(100%, 300px); max-height: 420px; }
.sd-picker-preview :deep(.diagram-gel) { width: min(100%, 210px); }
.sd-picker-info {
  position: relative;
  grid-area: 1 / 2;
  display: grid;
  align-content: center;
  gap: 14px;
  padding: clamp(16px, 2.1vw, 32px);
  min-width: 0;
  overflow-wrap: anywhere;
  transform: translateX(30px);
  opacity: 0;
  transition: opacity .7s cubic-bezier(.2,.8,.2,1), transform .7s cubic-bezier(.2,.8,.2,1);
}
.sd-picker-stage.is-revealed .sd-picker-info { opacity: 1; transform: none; }
.sd-picker-info h3 { --sb-font-heading: var(--sd-display); --sb-weight-heading: 900; line-height: 1.1; font-size: clamp(16px, 2vw, 30px); letter-spacing: .01em; text-transform: uppercase; }
.sd-picker-type { font-size: 13px; letter-spacing: .04em; text-transform: uppercase; }
.sd-picker-info > p { color: #bab6ad; line-height: 1.55; }
.sd-picker-info > p:not(.sd-picker-type) { font-size: 16px; }
.sd-picker-price { font-family: var(--sd-display); font-size: 28px; font-weight: 900; }
.sd-picker-actions { display: flex; flex-wrap: wrap; gap: 14px; }
.sd-picker .sd-picker-actions .sh-pill {
  --brand-font-ui: var(--brand-font-body);
  gap: 12px;
  padding: 11px 18px;
  min-width: 0;
  min-height: 35px;
  max-width: 100%;
  font-family: var(--brand-font-body);
  font-size: 11px;
  font-weight: 500;
  line-height: 1;
  letter-spacing: .04em;
  text-transform: uppercase;
}
.sd-picker-arrow { flex: none; transition: translate .45s cubic-bezier(.2,.8,.2,1); }
.sd-picker-actions a:is(:hover, :focus-visible) .sd-picker-arrow { translate: 6px 0; }
.sd-picker-preview > div { position: relative; }
.sd-picker-preview img { display: block; position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; }

.sd-picker-jar { width: min(62%, 290px); aspect-ratio: 630 / 750; margin-top: 70px; }
.jar-empty { animation: sd-tool-empty 4.4s linear both; }
.jar-full { animation: sd-tool-fill 4.4s linear both; }
.jar-closed { animation: sd-tool-closed 4.4s linear both; }
.jar-lid { animation: sd-tool-screw 4.4s cubic-bezier(.5,0,.3,1) both; }
.jar-pour {
  position: absolute;
  top: -36%;
  left: 48%;
  width: 4%;
  height: 74%;
  background: linear-gradient(90deg, #a46c56, #ffdfcc, #d0806b);
  border-radius: 50% 80% 45% 35%;
  transform: rotate(-.7deg);
  animation: sd-tool-pour 4.4s linear both;
}
.jar-ripple {
  position: absolute;
  top: 28%;
  left: 25%;
  width: 50%;
  height: 16%;
  border: 1px solid #ffffffb3;
  border-radius: 50%;
  animation: sd-tool-ripple 4.4s ease-out both;
}
@keyframes sd-tool-empty { 0%, 81.5% { opacity: 1; } 81.6%, 100% { opacity: 0; } }
@keyframes sd-tool-fill {
  0%, 7% { clip-path: ellipse(0% 0% at 50.3% 37%); opacity: 1; }
  36%, 81.5% { clip-path: ellipse(46% 22% at 50.3% 37%); opacity: 1; }
  81.6%, 100% { clip-path: ellipse(46% 22% at 50.3% 37%); opacity: 0; }
}
@keyframes sd-tool-closed { 0%, 81.5% { opacity: 0; } 81.6%, 100% { opacity: 1; } }
@keyframes sd-tool-screw {
  0%, 50% { opacity: 0; transform: translateY(-62%) rotate(-9deg); }
  56% { opacity: 1; }
  76% { transform: translateY(1.5%); }
  81.5% { opacity: 1; transform: none; }
  81.6%, 100% { opacity: 0; transform: none; }
}
@keyframes sd-tool-pour {
  0%, 4% { clip-path: inset(0 0 100%); }
  11%, 40% { clip-path: inset(0); }
  48%, 100% { clip-path: inset(100% 0 0); }
}
@keyframes sd-tool-ripple {
  0%, 12% { opacity: 0; scale: .1; }
  15% { opacity: .8; }
  42%, 100% { opacity: 0; scale: 1.15; }
}
.sd-picker-burr { height: 360px; aspect-ratio: 145 / 1425; transform-origin: 50% 14%; animation: sd-tool-burr 4.4s cubic-bezier(.5,0,.2,1) both; }
.sd-picker-burr i {
  position: absolute;
  inset: 0 0 auto;
  height: 30%;
  mask: var(--sd-burr-mask) top / 100% auto no-repeat;
  background: repeating-linear-gradient(100deg, #fff0 0 4px, #fff6 5px 7px, #0005 8px 11px, #fff0 12px 16px);
  background-size: 16px 100%;
  animation: sd-tool-flute .32s linear 14;
}
@keyframes sd-tool-flute { to { background-position: 16px 0; } }
@keyframes sd-tool-burr {
  0% { opacity: 0; transform: translate(110px, 30px) rotate(-34deg); }
  14%, 34% { opacity: 1; transform: rotate(-14deg); }
  66%, 100% { opacity: 1; transform: translateY(200px) rotate(-8deg) scale(3); }
}
.sd-picker-scissors { height: 400px; aspect-ratio: 687 / 1260; }
.scissors-assembled { transform-origin: 19.4% 22.9%; animation: sd-tool-scissors 4.4s cubic-bezier(.5,0,.2,1) both; }
@keyframes sd-tool-scissors {
  0%, 4% { opacity: 0; transform: rotate(8deg); }
  14%, 100% { opacity: 1; }
  44%, 60%, 74%, 100% { transform: none; }
  54%, 66% { transform: rotate(-4deg); }
}
@media (max-width: 900px) {
  .sd-picker-layout { grid-template-columns: minmax(0, 1fr); gap: 14px; }
  .sd-picker-options button { padding-block: 12px; }
  .sd-picker-tool-name { font-size: 24px; }
  .sd-picker-description { font-size: 13px; }
  .sd-picker-stage { grid-template-columns: minmax(0, 1fr); min-height: 0; }
  .sd-picker-stage .sd-picker-preview { min-height: clamp(210px, 60vw, 310px); transform: none; }
  .sd-picker-stage.is-revealed .sd-picker-preview { transform: none; }
  .sd-picker-preview :deep(.sd-tool-diagram) { max-height: clamp(190px, 54vw, 270px); }
  .sd-picker-info { grid-area: 2 / 1; align-content: start; padding: 18px; gap: 9px; }
  .sd-picker-jar { margin-top: 0; max-width: 205px; }
  .sd-picker-burr { height: 200px; }
  .sd-picker-scissors { height: 250px; }
}
@media (prefers-reduced-motion: reduce) {
  .sd-picker-options *, .sd-picker-preview, .sd-picker-info, .sd-picker-arrow { transition: none; }
  .sd-picker-preview *, .sd-picker-preview > div { animation-duration: .01s; }
  .sd-picker-preview .sd-picker-burr i { animation: none; }
}
</style>
