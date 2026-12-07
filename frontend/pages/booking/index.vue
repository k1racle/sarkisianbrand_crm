<script setup lang="ts">
const { storefrontMediaUrl } = useStorefrontContent();
useSeoMeta({ title: 'Приложение ТУТ — онлайн-запись SARKISIAN', description: 'Приложение ТУТ для онлайн-записи клиентов: услуги, мастера, расписание и страница записи вашего бренда.' });
</script>

<template>
  <SiteShell editorial>
    <article class="sd-booking-landing sh-container">
      <SiteLayoutFlow page="booking" photos>
        <template #hero="{ text, images }">
          <header class="sd-business-cover">
            <h1 class="sd-display sd-heading-glow">{{ text.title }}</h1>
            <div><p>{{ text.body }}</p><div class="sd-business-actions"><NuxtLink class="sh-pill" to="/business-registration">{{ text.action }}</NuxtLink><NuxtLink to="/b2b-login">{{ text.secondary }}</NuxtLink></div></div>
            <img v-if="images.photo" :src="storefrontMediaUrl(images.photo)" alt="" fetchpriority="high" />
          </header>
        </template>
        <template #features="{ text, images }">
          <section class="sd-editorial-section" aria-labelledby="booking-features-title">
            <header class="sd-editorial-heading"><h2 id="booking-features-title" class="sd-display sd-heading-glow">{{ text.title }}</h2><p>{{ text.body }}</p></header>
            <div class="sd-editorial-cards sd-editorial-cards--three">
              <article v-for="key in ['first','second','third']" :key="key"><img v-if="images[key]" :src="storefrontMediaUrl(images[key])" alt="" loading="lazy" /><h3>{{ text[key + 'Title'] }}</h3><p>{{ text[key + 'Body'] }}</p></article>
            </div>
          </section>
        </template>
        <template #steps="{ text }">
          <section class="sd-editorial-section"><header class="sd-editorial-heading"><h2 class="sd-display sd-heading-glow">{{ text.title }}</h2><p>{{ text.body }}</p></header><ol class="sd-editorial-steps"><li v-for="(key,index) in ['first','second','third']" :key="key"><span>0{{ index + 1 }}</span><p>{{ text[key] }}</p></li></ol></section>
        </template>
        <template #action="{ text, images }">
          <section class="sd-business-signup"><h2 class="sd-display sd-heading-glow">{{ text.title }}</h2><p>{{ text.body }}</p><NuxtLink class="sh-pill" to="/business-registration">{{ text.action }}</NuxtLink><img v-if="images.photo" :src="storefrontMediaUrl(images.photo)" alt="" loading="lazy" /></section>
        </template>
      </SiteLayoutFlow>
    </article>
  </SiteShell>
</template>
