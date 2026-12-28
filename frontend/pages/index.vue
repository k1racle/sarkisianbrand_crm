<script setup lang="ts">
import '~/assets/css/site-home-reference.css';
import { siteMediaAttributes } from '~/shared/site-layout';

const config = useRuntimeConfig();
const { openAuth } = useStorefrontPanels();
const { user } = useStorefront();
const { t, language, region, rates, ratesLoading, ratesError, loadRates } = useHomeLocale();
onMounted(() => { void loadRates(); });
useHead(() => ({ htmlAttrs: { lang: language.value } }));
const { content, siteContent, loadStorefrontContent, storefrontMediaUrl } = useStorefrontContent();
await loadStorefrontContent();
const home = computed(() => siteContent.value.home);
const { blocks } = useSiteLayout('home');
const mediaAttrs = (mediaMeta: Parameters<typeof siteMediaAttributes>[0], key: string, alt = '') => siteMediaAttributes(mediaMeta, key, alt);
const productQuery = computed(() => home.value.bestsellers.mode === 'manual' ? { limit: 8, ids: home.value.bestsellers.productIds.join(','), sort: 'new' } : { limit: 6, sort: 'popular' });
const apiBase = import.meta.server ? config.seoApiBase : config.public.apiBase;
const { data, pending, error, refresh } = await useFetch<any>('/products', { baseURL: apiBase, query: productQuery });
const products = computed(() => {
  const items = (data.value?.items || []).filter((item: any) => item.isActive !== false);
  if (home.value.bestsellers.mode !== 'manual') return items.slice(0, 6);
  const byId = new Map<string, any>(items.map((item: any) => [item.id, item]));
  return home.value.bestsellers.productIds.flatMap(id => byId.has(id) ? [byId.get(id)] : []);
});
const joinClub = () => user.value ? navigateTo('/account?tab=loyalty') : openAuth('register');
const questions = ['first', 'second', 'third', 'fourth', 'fifth'];
const clubTitleUsesWords = (text: Record<string, string>) =>
  ['first', 'second', 'third'].some(key => (text[key] || '').trim().length > 8);
function benefitLine(value: string) {
  const [first, ...rest] = t(value).trim().split(/\s+/);
  return rest.length ? [first, rest.join(' ')] : [first];
}
const seoHero = computed(() => blocks.value.find(block => block.id === 'hero'));
useStorefrontSeo({ title: () => (seoHero.value?.text.title || siteContent.value.brand.name) + ' — профессиональные материалы для маникюра', description: () => seoHero.value?.text.body || 'Официальный интернет-магазин SARKISIAN BRAND.', image: '/storefront/desktop/brand-portrait.webp' });
</script>

<template>
  <SiteShell editorial home-reference>
    <h1 v-if="!seoHero" class="sb-visually-hidden">{{ siteContent.brand.name }}</h1>
    <SiteLayoutFlow page="home" photos>
      <template #hero="{ text }">
        <SiteDesktopHero :title="text.title" :body="text.body" :slogan="text.slogan" heading-glow />
      </template>

      <template #manifesto="{ text, images, mediaMeta }">
        <section id="about" class="sh-about sh-container" aria-labelledby="home-about-title">
          <h2 id="home-about-title" class="sh-about-label"><span v-for="(part, index) in t(text.title).split(' ')" :key="index">{{ part }}</span></h2>
          <div class="sh-about-intro"><span v-if="text.mark" aria-hidden="true">{{ text.mark }}</span><SiteHomeRevealText as="p" :text="t(text.body)" mode="lines" /></div>
          <SiteHomeRevealText as="p" class="sh-about-body" :text="t(text.note)" mode="lines" variant="alternate" />
          <SiteHomePortraitGallery :photos="[images.portrait, images.second, images.third]" />
        </section>
      </template>

      <template #story="{ text, images, mediaMeta }">
        <section class="sh-founder sh-container" :class="{
          'sh-founder--horizontal-name': [text.first, text.last].some(part => t(part).trim().length > 10),
          'sh-founder--source-portrait': images.portrait === '/storefront/desktop/founder-portrait.webp',
        }" aria-labelledby="founder-heading">
          <h2 id="founder-heading"><span class="sh-founder-first sd-heading-glow" data-home-reveal>{{ t(text.first) }}</span><span class="sh-founder-last sd-heading-glow" data-home-reveal>{{ t(text.last) }}</span></h2>
          <SiteHomeRevealText as="p" class="sh-founder-intro" :text="t(text.body)" mode="lines" variant="wipe" />
          <img v-if="images.portrait" class="sh-founder-portrait" :src="storefrontMediaUrl(images.portrait)" v-bind="mediaAttrs(mediaMeta, 'portrait', text.first + ' ' + text.last)" width="606" height="909" loading="lazy" />
          <ul class="sh-founder-roles"><li>{{ t(text.role) }}</li><li>{{ t(text.blogger) }}</li><li>{{ t(text.master) }}</li></ul>
          <div class="sh-founder-story"><p>{{ t(text.title) }}</p><SiteHomeRevealText as="p" :text="t(text.story)" mode="lines" /></div>
          <SiteHomeRevealText as="p" class="sh-founder-caption" :text="t(text.note)" mode="lines" />
        </section>
      </template>

      <template #bestsellers="{ text }">
        <section id="products" class="sh-products sh-container" aria-labelledby="products-heading">
          <div class="sh-product-grid" :data-product-count="pending || error ? 0 : products.length">
            <h2 id="products-heading" class="sh-products-title sd-heading-glow" :class="{ 'sh-products-title--horizontal': t(text.title).trim().length > 9 }">{{ t(text.title) }}</h2>
            <SiteHomeRevealText as="p" class="sh-products-intro" :text="t(text.body)" mode="lines" />
            <div v-if="region.currency !== 'RUB'" class="sh-products-currency" role="status">
              <span>{{ t(rates ? 'Приблизительный пересчёт. Оплата в рублях.' : ratesLoading ? 'Загружаем курсы. Пока цены в рублях.' : 'Курсы недоступны — цены показаны в рублях.') }}</span>
              <a v-if="rates" href="https://www.cbr.ru/currency_base/daily/" target="_blank" rel="noopener noreferrer">{{ t('Курс ЦБ от') }} {{ rates.date }}</a>
              <button v-if="ratesError" @click="loadRates">{{ t('Обновить курсы') }}</button>
            </div>
            <div v-if="pending" class="sh-products-state" role="status">{{ t('Загружаем каталог…') }}</div>
            <div v-else-if="error" class="sh-products-state" role="alert"><p>{{ t('Не удалось загрузить товары.') }}</p><button class="sh-pill" @click="refresh()">{{ t('Попробовать ещё раз') }}</button></div>
            <div v-else-if="!products.length" class="sh-products-state">{{ t('Товары подборки пока недоступны.') }}</div>
            <template v-else>
              <ProductCard v-for="product in products" :key="product.id" :product="product" editorial home-selection />
            </template>
            <div class="sh-products-outro"><NuxtLink to="/catalog" class="sh-pill">{{ t(text.action) }}</NuxtLink><SiteHomeRevealText as="p" :text="t(text.note)" mode="lines" /></div>
          </div>
        </section>
      </template>

      <template #benefits="{ text }">
        <section class="sh-benefits sh-container" aria-labelledby="benefits-heading">
          <h2 id="benefits-heading" :aria-label="[t(text.title), t(text.second)].join(' ')">
            <SiteHomeRevealText class="sd-heading-glow" :text="t(text.title)" mode="letters" />
            <span class="sd-benefits-line">
              <SiteHomeRevealText v-for="(part, index) in benefitLine(text.second)" :key="index" class="sd-heading-glow" :text="part" mode="letters" />
            </span>
          </h2>
          <div class="sh-benefit-grid">
            <article v-for="index in 4" :key="index">
              <span class="sh-benefit-number" aria-hidden="true">{{ String(index).padStart(2, '0') }}</span>
              <h3>{{ t(text['title-' + (index - 1)]) }}</h3><SiteHomeRevealText as="p" :text="t(text['body-' + (index - 1)])" mode="lines" />
            </article>
            <NuxtLink to="/catalog" class="sh-pill">{{ t(text.action) }}</NuxtLink>
          </div>
        </section>
      </template>

      <template #jar="{ text, images, mediaMeta }">
        <SiteDesktopJar :text="text" :poster="images.poster" />
      </template>

      <template #tools="{ text, images, mediaMeta }">
        <SiteDesktopTools :text="text" :images="images" />
      </template>

      <template #game="{ text, images, mediaMeta }">
        <SiteDesktopPromoGame :text="text" :images="images" />
      </template>

      <template #business="{ text, images, mediaMeta }">
        <section class="sh-business sd-business sh-container" aria-labelledby="business-heading">
          <div class="sh-business-swatches">
            <img v-for="key in ['gel', 'base', 'tools'].filter(key => images[key])" :key="key" :src="storefrontMediaUrl(images[key])" v-bind="mediaAttrs(mediaMeta, key)" loading="lazy" />
          </div>
          <div class="sh-business-copy"><p>{{ t(text.body) }}</p><p>{{ t(text.note) }}</p><SiteHomeRevealText id="business-heading" as="h2" class="sd-heading-glow" :text="t(text.title)" mode="wipe" /></div>
          <nav class="sh-business-directions" aria-label="Решения для бизнеса"><NuxtLink to="/b2b">{{ t(text.salon) }}</NuxtLink><NuxtLink to="/b2b?section=catalog">{{ t(text.purchases) }}</NuxtLink></nav>
          <div class="sh-business-media"><img v-if="images.main" :src="storefrontMediaUrl(images.main)" v-bind="mediaAttrs(mediaMeta, 'main')" loading="lazy" /></div>
          <NuxtLink to="/business" class="sh-pill sh-business-open">{{ t(text.action) }}</NuxtLink>
        </section>
      </template>

      <template #club="{ text }">
        <section class="sh-club sh-container" aria-labelledby="club-heading">
          <ul><li>{{ t(text.balance) }}</li><li>{{ t(text.level) }}</li><li>{{ t(text.bonus) }}</li></ul>
          <p class="sh-club-lead">{{ t(text.body) }}</p>
          <h2 id="club-heading" class="sd-club-word" :class="{ 'sd-club-word--words': clubTitleUsesWords(text) }"
            :aria-label="[text.first, text.second, text.third].join(' ')">
            <span v-for="key in ['first', 'second', 'third']" :key="key" class="sd-heading-glow"><SiteHomeRevealText :text="text[key]" mode="letters" /></span>
          </h2>
          <p>{{ t(text.note) }}</p>
          <div class="sh-club-actions"><NuxtLink to="/club/referrals" class="sh-pill">{{ t(text.secondary) }}</NuxtLink><button type="button" class="sh-pill" @click="joinClub">{{ t(text.action) }}</button></div>
        </section>
      </template>

      <template #referral="{ text, images, mediaMeta }">
        <SiteDesktopReferralBand :text="text" :images="images" :media-meta="mediaMeta" to="/club/referrals" />
      </template>

      <template #bloggers="{ text, images, mediaMeta }">
        <SiteHomeBloggers :text="text" :poster="images.poster" />
      </template>

      <template #world="{ text, images, mediaMeta }">
        <SiteDesktopGlobe :text="text" :image="images.globe" />
      </template>

      <template #faq="{ text }">
        <section class="sd-faq sh-container">
          <div><p>{{ t(text.body) }}</p><SiteHomeRevealText as="h2" class="sd-display sd-heading-glow" :text="t(text.title)" mode="wipe" /></div>
          <div class="sd-faq-list">
            <details v-for="key in questions.filter(key => text[key])" :key="key" name="home-faq">
              <summary><span>{{ t(text[key]) }}</span><i aria-hidden="true" /></summary><p>{{ t(text[key + 'answer']) }}</p>
            </details>
          </div>
        </section>
      </template>

      <template #categories="{ text }">
        <section class="sh-categories sh-container">
          <h2 class="sd-heading-glow">{{ t(text.title) }}</h2><p v-if="text.body">{{ t(text.body) }}</p>
          <div><NuxtLink v-for="category in storefrontActiveCategories(content.categories).filter(item => !item.parentId)" :key="category.id" class="sh-pill" :to="storefrontCatalogLink(category.slug)">{{ category.nameRu }}</NuxtLink><NuxtLink to="/catalog" class="sh-pill">{{ t(text.action) }}</NuxtLink></div>
        </section>
      </template>
    </SiteLayoutFlow>
  </SiteShell>
</template>
