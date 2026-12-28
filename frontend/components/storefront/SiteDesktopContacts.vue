<script setup lang="ts">
import { siteContentPhoneHref, safeSiteContentUrl } from '~/shared/site-content';
defineProps<{ page: { blocks: Array<{ id: string; title: string; body: string; images?: string[]; buttonLabel?: string; buttonUrl?: string }> } }>();
const { siteContent } = useStorefrontContent();
</script>

<template>
  <article class="sd-contacts sh-container">
    <SiteLayoutFlow page="contacts" photos>
      <template #hero="{ text }">
        <header class="sd-contacts-hero">
          <h1 class="sd-display sd-heading-glow sd-heading-glow--right">{{ text.title }}</h1>
          <div class="sd-contact-channels">
            <div><h2>{{ text.phone }}</h2><a :href="siteContentPhoneHref(siteContent.contacts.phone)">{{ siteContent.contacts.phone }}</a></div>
            <div><h2>{{ text.email }}</h2><a :href="'mailto:' + siteContent.contacts.email">{{ siteContent.contacts.email }}</a></div>
          </div>
          <p>{{ text.body }}</p>
          <a class="sh-pill sd-contact-email-action" :href="'mailto:' + siteContent.contacts.email">{{ text.action }}</a>
        </header>
      </template>
      <template #form="{ text }"><SiteContactForm :heading="text.title" :description="text.body" :submit-label="text.action" /></template>
      <template #details="{ text }">
        <section class="sd-contacts-details">
          <h2 class="sd-display sd-heading-glow sd-heading-glow--left">{{ text.title }}</h2><p v-if="text.body">{{ text.body }}</p>
          <div class="sd-contact-rows">
            <section v-for="block in page.blocks" :id="block.id" :key="block.id">
              <h3>{{ block.title }}</h3><p>{{ block.body }}</p><SitePageBlockImages :images="block.images" />
              <NuxtLink v-if="block.buttonLabel && safeSiteContentUrl(block.buttonUrl)" :to="block.buttonUrl" class="sh-pill">{{ block.buttonLabel }}</NuxtLink>
            </section>
          </div>
        </section>
      </template>
    </SiteLayoutFlow>
  </article>
</template>
