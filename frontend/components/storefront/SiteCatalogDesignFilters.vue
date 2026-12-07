<script setup lang="ts">
import { Funnel } from '@lucide/vue';
const props = defineProps<{ model: any; facets: any }>();
const emit = defineEmits<{ apply: [value: any]; reset: [] }>();
const { t } = useHomeLocale();
const copy = () => ({ ...props.model, categories: [...props.model.categories], volumes: [...props.model.volumes], purposes: [...props.model.purposes], features: [...props.model.features] });
const draft = reactive(copy());
const priceError = ref('');
const expanded = ref(Boolean(props.model.search || props.model.purposes.length || props.model.features.length || props.model.inStock || props.model.sort !== 'new'));
watch(() => props.model, () => { Object.assign(draft, copy()); priceError.value = ''; }, { deep: true });
const volumes = computed(() => [...new Set<string>(['15', '20', '30', ...(props.facets.volumes || []), ...props.model.volumes])].sort((a, b) => Number(a) - Number(b)));
const priceBounds = computed(() => {
  const min = Math.max(0, Number(props.facets.price?.min) || 0);
  const max = Math.max(min + 1, Number(props.facets.price?.max) || 10000);
  return { min, max };
});
const minValue = computed(() => Math.min(priceBounds.value.max, Math.max(priceBounds.value.min, Number(draft.minPrice || priceBounds.value.min))));
const maxValue = computed(() => Math.min(priceBounds.value.max, Math.max(priceBounds.value.min, Number(draft.maxPrice || priceBounds.value.max))));
const rangeStyle = computed(() => {
  const span = priceBounds.value.max - priceBounds.value.min || 1;
  return {
    left: `${((minValue.value - priceBounds.value.min) / span) * 100}%`,
    right: `${100 - ((maxValue.value - priceBounds.value.min) / span) * 100}%`,
  };
});
function setMin(event: Event) {
  draft.minPrice = String(Math.min(Number((event.target as HTMLInputElement).value), maxValue.value));
}
function setMax(event: Event) {
  draft.maxPrice = String(Math.max(Number((event.target as HTMLInputElement).value), minValue.value));
}
function apply() {
  priceError.value = '';
  if (draft.minPrice !== '' && draft.maxPrice !== '' && Number(draft.minPrice) > Number(draft.maxPrice)) { priceError.value = 'Цена «от» не должна быть больше цены «до».'; return; }
  emit('apply', { ...draft, minPrice: String(draft.minPrice), maxPrice: String(draft.maxPrice), page: 1 });
}
function reset() { Object.assign(draft, { search: '', categories: [], volumes: [], purposes: [], features: [], minPrice: '', maxPrice: '', inStock: false, sort: 'new', page: 1 }); priceError.value = ''; emit('reset'); }
</script>

<template>
  <form class="sc-filters" @submit.prevent="apply">
    <div class="sc-filter-main">
      <button type="button" class="sc-filter-toggle" :aria-label="t('Фильтры и сортировка')" :aria-expanded="expanded" aria-controls="catalog-extra-filters" @click="expanded = !expanded"><Funnel :stroke-width="1" /></button>
      <fieldset class="sc-filter-price">
        <legend>{{ t('Цена, ₽') }}</legend>
        <label><span>{{ t('от') }}</span><input v-model="draft.minPrice" :aria-label="t('Цена от')" type="number" min="0" max="100000000" step="0.01" inputmode="decimal" @change="apply" /></label>
        <span class="sc-filter-price-dash" aria-hidden="true">—</span>
        <label><span>{{ t('до') }}</span><input v-model="draft.maxPrice" :aria-label="t('Цена до')" type="number" min="0" max="100000000" step="0.01" inputmode="decimal" @change="apply" /></label>
        <span class="sc-filter-range" aria-hidden="true">
          <i class="sc-filter-range-track"><b :style="rangeStyle" /></i>
          <input :value="minValue" type="range" :min="priceBounds.min" :max="priceBounds.max" step="1" tabindex="-1" @input="setMin" @change="apply" />
          <input :value="maxValue" type="range" :min="priceBounds.min" :max="priceBounds.max" step="1" tabindex="-1" @input="setMax" @change="apply" />
        </span>
      </fieldset>
      <fieldset class="sc-filter-volumes">
        <legend>{{ t('Объём') }}</legend>
        <div class="sc-filter-pills">
          <label v-for="volume in volumes" :key="volume" class="sc-filter-option"><span>{{ volume }} {{ t('гр') }}</span><input v-model="draft.volumes" type="checkbox" :value="volume" :aria-label="`${t('Объём')} ${volume}`" @change="apply" /></label>
        </div>
      </fieldset>
      <fieldset class="sc-filter-categories">
        <legend>{{ t('Категория') }}</legend>
        <div class="sc-filter-pills">
          <label v-for="category in facets.categories" :key="category.slug" class="sc-filter-option"><span>{{ category.nameRu }}</span><input v-model="draft.categories" type="checkbox" :value="category.slug" @change="apply" /></label>
          <span v-if="!facets.categories.length" class="sc-filter-note">{{ t('Все товары') }}</span>
        </div>
      </fieldset>
    </div>
    <div v-show="expanded" id="catalog-extra-filters" class="sc-filter-extra">
      <label>{{ t('Поиск') }}<input v-model="draft.search" type="search" :placeholder="t('Название или артикул')" maxlength="200" @change="apply" /></label>
      <label>{{ t('Сортировка') }}<select v-model="draft.sort" @change="apply"><option value="new">{{ t('Сначала новинки') }}</option><option value="popular">{{ t('По популярности') }}</option><option value="price-asc">{{ t('Сначала дешевле') }}</option><option value="price-desc">{{ t('Сначала дороже') }}</option><option value="name">{{ t('По названию') }}</option></select></label>
      <label class="sc-filter-option"><span>{{ t('Только в наличии') }}</span><input v-model="draft.inStock" type="checkbox" @change="apply" /></label>
      <fieldset v-if="facets.purposes.length"><legend>{{ t('Для чего') }}</legend><label v-for="purpose in facets.purposes" :key="purpose" class="sc-filter-option"><span>{{ purpose }}</span><input v-model="draft.purposes" type="checkbox" :value="purpose" @change="apply" /></label></fieldset>
      <fieldset v-if="facets.features.length"><legend>{{ t('Особенности') }}</legend><label v-for="feature in facets.features" :key="feature" class="sc-filter-option"><span>{{ feature }}</span><input v-model="draft.features" type="checkbox" :value="feature" @change="apply" /></label></fieldset>
    </div>
    <p v-if="priceError" class="sc-filter-error" role="alert">{{ t(priceError) }}</p>
    <div class="sc-filter-buttons"><button type="button" class="sb-design-button" @click="reset">{{ t('Сбросить') }}</button></div>
  </form>
</template>
