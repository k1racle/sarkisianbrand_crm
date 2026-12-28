<script setup lang="ts">
import { ArrowLeft, ArrowRight, BookOpen, ImageIcon, Play } from '@lucide/vue';
import { courseDescription, coursePrice, safeCourseCover, type PublicCourse } from '~/shared/course-types';
import { safeSiteContentUrl } from '~/shared/site-content';
import { siteMediaAttributes } from '~/shared/site-layout';

const config = useRuntimeConfig();
const { blocks, storefrontMediaUrl } = useSiteLayout('courses');
const mediaAttrs = (mediaMeta: Parameters<typeof siteMediaAttributes>[0], key: string, alt = '') => siteMediaAttributes(mediaMeta, key, alt);
const page = ref(1);
const { data, status, error, refresh } = await useAsyncData('course-catalog', () =>
  $fetch<{ items: PublicCourse[]; page: number; pages: number }>('/lms/catalog', {
    baseURL: config.public.apiBase, query: { page: page.value, limit: 20 },
  }), { watch: [page] });
const featured = computed(() => data.value?.items[0]);
const tariffs = computed(() => featured.value?.tariffs || []);
const hero = computed(() => blocks.value.find(block => block.id === 'hero'));
const applicationUrl = computed(() => {
  if (blocks.value.some(block => block.id === 'application')) return { hash: '#course-application' };
  if (blocks.value.some(block => block.id === 'courses')) return { hash: '#course-list' };
  return '/contacts';
});
const startDate = computed(() => {
  const date = blocks.value.find(block => block.id === 'countdown')?.text.date?.trim();
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const utc = Date.parse(date);
  if (!Number.isFinite(utc) || new Date(utc).toISOString().slice(0, 10) !== date) return null;
  return Date.parse(date + 'T00:00:00+03:00');
});
const startLabel = computed(() => startDate.value ? new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric', month: 'long', timeZone: 'Europe/Moscow',
}).format(startDate.value) : '');
const now = ref(0);
let timer: ReturnType<typeof setInterval> | undefined;
onMounted(() => {
  now.value = Date.now();
  timer = setInterval(() => { now.value = Date.now(); }, 15_000);
});
onBeforeUnmount(() => clearInterval(timer));
const remainingMinutes = computed(() => now.value && startDate.value ? Math.max(0, Math.ceil((startDate.value - now.value) / 60_000)) : 0);
const countdown = computed(() => [
  ['days', Math.floor(remainingMinutes.value / 1440)],
  ['hours', Math.floor(remainingMinutes.value / 60) % 24],
  ['minutes', remainingMinutes.value % 60],
] as const);
const workTiles = [
  [111, 665, 182, 746], [244, 665, 374, 814], [378, 665, 449, 746], [454, 665, 517, 730], [577, 665, 647, 746],
  [108, 834, 179, 915], [184, 834, 254, 915], [316, 834, 374, 901], [379, 834, 571, 1040], [575, 834, 646, 915],
  [114, 1063, 240, 1211], [245, 1063, 307, 1145], [312, 1063, 374, 1145], [453, 1147, 515, 1211], [519, 1131, 580, 1211], [585, 1118, 647, 1211],
].map(([left, top, right, bottom]) => ({
  '--work-x': (left - 25) / 706 * 100 + '%',
  '--work-y': (top - 665) / 546 * 100 + '%',
  '--work-width': (right - left) / 706 * 100 + '%',
  '--work-height': (bottom - top) / 546 * 100 + '%',
}));
const reviewsRail = ref<HTMLElement>();
const faq = ['first', 'second', 'third', 'fourth'];
const accessLength = new Intl.NumberFormat('ru-RU', { style: 'unit', unit: 'day', unitDisplay: 'long' });
const tariffAccess = (days: number | null) => days ? accessLength.format(days) : 'Без ограничения срока';
const coursePath = (id: string) => '/courses/' + encodeURIComponent(id);
function reviewVideo(link: string | undefined) {
  const value = link?.trim();
  return value && /\.(mp4|webm)(?:[?#]|$)/i.test(value) && safeSiteContentUrl(value) ? storefrontMediaUrl(value) : '';
}
function advanceReviews() {
  const rail = reviewsRail.value;
  if (!rail) return;
  const atEnd = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 4;
  rail.scrollTo({
    left: atEnd ? 0 : rail.scrollLeft + rail.clientWidth * .76,
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  });
}
useSeoMeta({ title: 'Курсы — SARKISIAN', description: 'Обучение для мастеров от SARKISIAN.' });
</script>

<template>
  <SiteShell editorial>
    <div class="sd-course-landing">
      <NuxtLink to="/" class="sh-pill sd-course-shop"><ArrowLeft :size="15" />{{ hero?.text.back || 'Вернуться в магазин' }}</NuxtLink>
      <SiteLayoutFlow page="courses" photos>
        <template #hero="{ text, images, mediaMeta }">
          <header class="sd-course-intro sh-container">
            <p class="sd-course-kicker">{{ text.body }}</p>
            <div class="sd-course-start">
              <p v-if="startDate && (!now || startDate > now)">{{ text.start }}<br />{{ startLabel }}</p>
              <NuxtLink v-if="text.student" to="/courses/my">{{ text.student }}</NuxtLink>
            </div>
            <div class="sd-course-photo sd-course-photo--left">
              <img v-if="images.left" :src="storefrontMediaUrl(images.left)" v-bind="mediaAttrs(mediaMeta, 'left')" fetchpriority="high" />
            </div>
            <h1 class="sd-display sd-heading-glow">{{ text.title }}</h1>
            <NuxtLink class="sh-pill sd-light-pill sd-course-cta" :to="applicationUrl">{{ text.action }}</NuxtLink>
            <div class="sd-course-photo sd-course-photo--right">
              <img v-if="images.right || safeCourseCover(featured?.coverImageUrl)" :src="images.right ? storefrontMediaUrl(images.right) : safeCourseCover(featured?.coverImageUrl)!" v-bind="mediaAttrs(mediaMeta, 'right')" />
            </div>
            <p class="sd-course-caption">{{ text.note }}</p>
            <div class="sd-course-notes"><p v-for="key in ['first', 'second', 'third'].filter(key => text[key])" :key="key">{{ text[key] }}</p></div>
          </header>
        </template>

        <template #countdown="{ text }">
          <section v-if="remainingMinutes" class="sd-course-countdown sh-container" aria-label="До старта обучения">
            <div class="sd-course-glass">
              <div><h2 class="sd-heading-glow">{{ text.title }}</h2><p>{{ text.body }}</p></div>
              <dl><div v-for="[key, value] in countdown" :key="key"><dt>{{ text[key] }}</dt><dd>{{ String(value).padStart(2, '0') }}</dd></div></dl>
            </div>
          </section>
        </template>

        <template #works="{ text, images, mediaMeta }">
          <section class="sd-course-works sh-container" aria-labelledby="course-works-heading">
            <h2 id="course-works-heading" class="sd-display"><span class="sd-heading-glow">{{ text.title }}</span><span class="sd-heading-glow">{{ text.second }}</span></h2>
            <figure v-for="(style, index) in workTiles" :key="index" class="sd-course-photo" :style="style">
              <img v-if="images['work' + (index + 1)]" :src="storefrontMediaUrl(images['work' + (index + 1)])" v-bind="mediaAttrs(mediaMeta, 'work' + (index + 1), 'Отработка ученицы ' + (index + 1))" loading="lazy" />
            </figure>
          </section>
        </template>

        <template #reviews="{ text, images, mediaMeta }">
          <section class="sd-course-reviews sh-container" aria-labelledby="course-reviews-heading">
            <div ref="reviewsRail" class="sd-course-review-rail" role="region" :aria-label="text.title" tabindex="0">
              <template v-for="index in 4" :key="index">
                <figure class="sd-course-review sd-course-photo">
                  <video v-if="reviewVideo(text['video' + index])" :src="reviewVideo(text['video' + index])" :poster="storefrontMediaUrl(images['poster' + index]) || undefined" :aria-label="text.video" controls playsinline preload="none" />
                  <img v-else-if="images['poster' + index]" :src="storefrontMediaUrl(images['poster' + index])" v-bind="mediaAttrs(mediaMeta, 'poster' + index, text.video)" loading="lazy" />
                  <div v-else><Play :size="42" aria-hidden="true" /><span>{{ text.video }}</span></div>
                </figure>
                <figure class="sd-course-review sd-course-photo">
                  <img v-if="images['photo' + index]" :src="storefrontMediaUrl(images['photo' + index])" v-bind="mediaAttrs(mediaMeta, 'photo' + index, text.photo)" loading="lazy" />
                  <div v-else><ImageIcon :size="42" aria-hidden="true" /><span>{{ text.photo }}</span></div>
                </figure>
              </template>
            </div>
            <button type="button" class="sh-pill sd-course-next" aria-label="Листать отзывы" @click="advanceReviews"><ArrowRight :size="24" /></button>
            <div class="sd-course-section-title"><h2 id="course-reviews-heading" class="sd-display sd-heading-glow">{{ text.title }}</h2><p>{{ text.body }}</p></div>
          </section>
        </template>

        <template #courses="{ text }">
          <section class="sh-container sd-courses-catalog" aria-labelledby="course-list">
            <div class="sd-course-section-title"><h2 id="course-list" class="sd-heading-glow">{{ text.title }}</h2><p>{{ text.body }}</p></div>
            <p v-if="status === 'pending'" class="site-courses-state" role="status">Загружаем курсы…</p>
            <div v-else-if="error" class="site-courses-state" role="alert"><p>Не удалось загрузить курсы.</p><button type="button" class="sh-pill" @click="refresh()">Повторить</button></div>
            <div v-else-if="!data?.items?.length" class="site-courses-state"><BookOpen :size="26" aria-hidden="true" /><h3>Курсы скоро появятся</h3></div>
            <div v-else class="site-courses-grid">
              <article v-for="course in data.items" :key="course.id" class="site-course-card">
                <img v-if="safeCourseCover(course.coverImageUrl)" class="site-course-cover" :src="safeCourseCover(course.coverImageUrl)!" :alt="'Обложка курса ' + course.titleRu" loading="lazy" />
                <div><h3 class="sd-heading-glow"><NuxtLink :to="coursePath(course.id)">{{ course.titleRu }}</NuxtLink></h3><p v-if="courseDescription(course.description)">{{ courseDescription(course.description) }}</p></div>
                <div class="site-course-card-bottom"><span>{{ course.tariffs.length ? 'от ' + coursePrice(Math.min(...course.tariffs.map(tariff => Number(tariff.price)))) : 'Условия уточняются' }}</span><NuxtLink :to="coursePath(course.id)" :aria-label="'Подробнее о курсе ' + course.titleRu"><ArrowRight :size="20" /></NuxtLink></div>
              </article>
            </div>
            <nav v-if="data && data.pages > 1" class="site-courses-pagination" aria-label="Страницы каталога курсов"><button type="button" class="sh-pill" :disabled="page <= 1 || status === 'pending'" @click="page--">Назад</button><span aria-live="polite">{{ data.page }} / {{ data.pages }}</span><button type="button" class="sh-pill" :disabled="page >= data.pages || status === 'pending'" @click="page++">Далее</button></nav>
          </section>
        </template>

        <template #tariffs="{ text }">
          <section class="sh-container sd-course-tariffs" aria-labelledby="course-tariffs-heading">
            <div class="sd-course-section-title sd-course-section-title--reverse"><h2 id="course-tariffs-heading" class="sd-display sd-heading-glow">{{ text.title }}</h2><p>{{ text.body }}</p></div>
            <div v-if="featured && tariffs.length" class="sd-course-tariff-grid">
              <article v-for="(tariff, index) in tariffs" :key="tariff.id" class="sd-course-glass sd-course-tariff">
                <div><span aria-hidden="true">{{ String(index + 1).padStart(2, '0') }}</span><span>{{ tariffAccess(tariff.accessDays) }}</span></div>
                <h3 class="sd-heading-glow">{{ tariff.title }}</h3>
                <strong>{{ coursePrice(tariff.price) }}</strong>
                <NuxtLink class="sh-pill sd-light-pill" :to="coursePath(featured.id) + '#tariffs'">{{ text.action }} <ArrowRight :size="16" /></NuxtLink>
              </article>
            </div>
            <p v-else class="sd-course-glass sd-course-tariff-empty">{{ text.empty }}</p>
          </section>
        </template>

        <template #comparison="{ text }">
          <section v-if="tariffs.length > 1" class="sh-container sd-course-comparison" aria-labelledby="course-compare-heading">
            <div class="sd-course-glass">
              <h2 id="course-compare-heading" class="sd-heading-glow">{{ text.title }}</h2>
              <div class="sd-course-table-scroll" tabindex="0">
                <table>
                  <thead><tr><td /><th v-for="tariff in tariffs" :key="tariff.id" scope="col">{{ tariff.title }}</th></tr></thead>
                  <tbody>
                    <tr><th scope="row">{{ text.price }}</th><td v-for="tariff in tariffs" :key="tariff.id">{{ coursePrice(tariff.price) }}</td></tr>
                    <tr><th scope="row">{{ text.access }}</th><td v-for="tariff in tariffs" :key="tariff.id">{{ tariffAccess(tariff.accessDays) }}</td></tr>
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </template>

        <template #faq="{ text }">
          <section class="sh-container sd-course-faq" aria-labelledby="course-faq-heading">
            <h2 id="course-faq-heading" class="sd-display sd-heading-glow">{{ text.title }}</h2>
            <div class="sd-faq-list">
              <details v-for="key in faq.filter(key => text[key])" :key="key"><summary>{{ text[key] }}</summary><p>{{ text[key + 'answer'] }}</p></details>
            </div>
          </section>
        </template>

        <template #application="{ text }">
          <div id="course-application" class="sd-course-application sh-container">
            <SiteContactForm :heading="text.title" :description="text.body" :submit-label="text.action" :application-message="text.subject?.trim().length >= 10 ? text.subject.trim() : 'Заявка на обучение SARKISIAN'" />
          </div>
        </template>
      </SiteLayoutFlow>
    </div>
  </SiteShell>
</template>
