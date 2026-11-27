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
      <template #signup="{ text, images }">
        <section class="sd-business-signup">
          <h2 class="sd-display sd-heading-glow">{{ text.title }}</h2><p>{{ text.body }}</p><button class="sh-pill" type="button" @click="openBusinessRegistration">{{ text.action }}</button>
          <img v-if="images.photo" :src="storefrontMediaUrl(images.photo)" alt="" loading="lazy" />
        </section>
      </template>
    </SiteLayoutFlow>
  </article>
</template>
