<script setup lang="ts">
const props = withDefaults(defineProps<{
  text: string;
  mode?: 'letters' | 'lines' | 'wipe';
  variant?: 'rise' | 'alternate' | 'wipe';
  as?: 'span' | 'h2' | 'p';
}>(), { mode: 'lines', variant: 'rise', as: 'span' });

const lines = computed(() => props.text.split('\n'));
const words = computed(() => {
  let index = 0;
  return props.text.split(/(\s+)/).filter(Boolean).map(word => {
    const space = /^\s+$/.test(word);
    return { word, space, letters: space ? [] : Array.from(word, letter => ({ letter, index: index++ })) };
  });
});
const effect = computed(() => props.mode === 'letters' && props.text.length > 46 ? 'wipe' : props.mode);
</script>

<template>
  <component :is="as" :data-home-reveal="effect" :data-home-lines="effect === 'lines' ? variant : undefined">
    <template v-if="effect === 'wipe'">{{ text }}</template>
    <template v-else>
      <span class="sb-visually-hidden">{{ text }}</span>
      <span v-if="effect === 'letters'" aria-hidden="true">
        <template v-for="(word, index) in words" :key="index">
          <template v-if="word.space">{{ word.word }}</template>
          <span v-else class="sh-reveal-word">
            <span v-for="{ letter, index: letterIndex } in word.letters" :key="letterIndex" class="sh-reveal-letter" :style="{ '--sh-letter': letterIndex, '--sh-letter-rise': (((letterIndex + 1) * 37) % 5) - 2 }">{{ letter }}</span>
          </span>
        </template>
      </span>
      <span v-else aria-hidden="true">
        <template v-for="(line, index) in lines" :key="index">
          <br v-if="index" />
          <span class="sh-reveal-line" :style="{ '--sh-line-index': index, '--sh-line-direction': index % 2 ? 1 : -1 }">{{ line }}</span>
        </template>
      </span>
    </template>
  </component>
</template>
