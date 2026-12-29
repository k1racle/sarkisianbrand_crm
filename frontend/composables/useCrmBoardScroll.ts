import type { Ref, WatchSource } from 'vue';

export function useCrmBoardScroll(board: Ref<HTMLElement | null>, sources: WatchSource[] = []) {
  const boardScrollLeft = ref(0), boardScrollMax = ref(0);
  let observer: ResizeObserver | null = null;

  function update() {
    boardScrollMax.value = board.value ? Math.max(0, board.value.scrollWidth - board.value.clientWidth) : 0;
    boardScrollLeft.value = board.value?.scrollLeft || 0;
  }

  function syncBoardScroll(source: 'top' | 'board') {
    if (!board.value) return;
    if (source === 'top') board.value.scrollLeft = boardScrollLeft.value;
    else boardScrollLeft.value = board.value.scrollLeft;
  }

  watch([board, ...sources], async () => {
    await nextTick();
    observer?.disconnect();
    if (board.value) {
      observer?.observe(board.value);
      for (const column of board.value.children) observer?.observe(column);
    }
    update();
  }, { flush: 'post' });

  onMounted(() => { observer = new ResizeObserver(update); update(); });
  onBeforeUnmount(() => { observer?.disconnect(); });

  return { boardScrollLeft, boardScrollMax, syncBoardScroll };
}
