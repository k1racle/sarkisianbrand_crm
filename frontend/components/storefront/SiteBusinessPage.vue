<script setup lang="ts">
defineProps<{ page: any }>();
const { openBusinessRegistration } = useStorefrontPanels();
const { storefrontMediaUrl } = useStorefrontContent();
</script>

<template>
  <article class="sd-business-page sh-container">
    <SiteLayoutFlow page="business">
      <template #hero="{ text, images }">
        <header class="sd-business-cover">
          <h1 class="sd-display sd-heading-glow">{{ text.title }}</h1>
          <div><p>{{ text.body }}</p><div class="sd-business-actions"><button class="sh-pill" type="button" @click="openBusinessRegistration">{{ text.action }}</button><NuxtLink to="/b2b-login">{{ text.secondary }}</NuxtLink></div></div>
          <img v-if="images.photo" :src="storefrontMediaUrl(images.photo)" alt="" />
        </header>
      </template>
      <template #features="{ text, images }">
        <section class="sd-editorial-section" aria-labelledby="business-features-title">
          <header class="sd-editorial-heading"><h2 id="business-features-title" class="sd-display sd-heading-glow">{{ text.title }}</h2><p>{{ text.body }}</p></header>
          <div class="sd-editorial-cards sd-editorial-cards--three">
            <article v-for="key in ['first','second','third']" :key="key">
              <img v-if="images[key]" :src="storefrontMediaUrl(images[key])" alt="" loading="lazy" />
              <h3>{{ text[key + 'Title'] }}</h3><p>{{ text[key + 'Body'] }}</p>
            </article>
          </div>
        </section>
      </template>
      <template #spaces="{ text }">
        <header class="sd-editorial-heading sd-editorial-heading--wide"><h2 class="sd-display sd-heading-glow">{{ text.title }}</h2><p>{{ text.body }}</p></header>
      </template>
      <template #salon="{ text, images }">
        <section class="sd-business-detail">
          <img v-if="images.photo" :src="storefrontMediaUrl(images.photo)" alt="" loading="lazy" />
          <div><h2 class="sd-display sd-heading-glow">{{ text.title }}</h2><p>{{ text.body }}</p><NuxtLink class="sh-pill" to="/b2b">{{ text.action }}</NuxtLink></div>
        </section>
      </template>
      <template #purchases="{ text, images }">
        <section class="sd-business-detail">
          <div><h2 class="sd-display sd-heading-glow">{{ text.title }}</h2><p>{{ text.body }}</p><NuxtLink class="sh-pill" to="/b2b?section=catalog">{{ text.action }}</NuxtLink></div>
          <img v-if="images.photo" :src="storefrontMediaUrl(images.photo)" alt="" loading="lazy" />
        </section>
      </template>
      <template #booking="{ text, images }">
        <section id="booking" class="sd-business-detail"><img v-if="images.photo" :src="storefrontMediaUrl(images.photo)" alt="" loading="lazy" /><div><h2 class="sd-display sd-heading-glow">{{ text.title }}</h2><p>{{ text.body }}</p><NuxtLink class="sh-pill" to="/b2b?section=online-booking">{{ text.action }}</NuxtLink></div></section>
      </template>
      <template #supplies="{ text, images }">
        <section class="sd-business-detail"><div><h2 class="sd-display sd-heading-glow">{{ text.title }}</h2><p>{{ text.body }}</p><NuxtLink class="sh-pill" to="/b2b?section=catalog">{{ text.action }}</NuxtLink></div><img v-if="images.photo" :src="storefrontMediaUrl(images.photo)" alt="" loading="lazy" /></section>
      </template>
      <template #steps="{ text }">
        <section class="sd-editorial-section"><header class="sd-editorial-heading"><h2 class="sd-display sd-heading-glow">{{ text.title }}</h2><p>{{ text.body }}</p></header><ol class="sd-editorial-steps"><li v-for="(key,index) in ['first','second','third']" :key="key"><span>0{{ index + 1 }}</span><p>{{ text[key] }}</p></li></ol></section>
      </template>
      <template #faq="{ text }">
        <section class="sd-editorial-section"><header class="sd-editorial-heading"><h2 class="sd-display sd-heading-glow">{{ text.title }}</h2><p>{{ text.body }}</p></header><div class="sd-editorial-faq"><details v-for="key in ['first','second','third']" :key="key" name="business-faq"><summary>{{ text[key] }}</summary><p>{{ text[key + 'answer'] }}</p></details></div></section>
      </template>
      <template #signup="{ text, images }">
        <section class="sd-business-signup">
          <h2 class="sd-display sd-heading-glow">{{ text.title }}</h2><p>{{ text.body }}</p><button class="sh-pill" type="button" @click="openBusinessRegistration">{{ text.action }}</button>
          <img v-if="images.photo" :src="storefrontMediaUrl(images.photo)" alt="" loading="lazy" />
        </section>
      </template>
    </SiteLayoutFlow>
  </article>
</template>
