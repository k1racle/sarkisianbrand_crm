export function useCrmPointerSort(options: {
  root: Ref<HTMLElement | null>;
  items: string;
  disabled: Ref<boolean>;
  move: (from: number, to: number) => void;
}) {
  const active = ref(''), over = ref<number | null>(null);
  let pointerId: number | null = null, handle: HTMLElement | null = null, source = -1;
  let startX = 0, startY = 0, pointY = 0, frame = 0;
  const dragging = () => pointerId !== null && active.value !== '';
  function target(y: number) {
    const rows = [...(options.root.value?.querySelectorAll<HTMLElement>(options.items) || [])].filter(row => row.getClientRects().length);
    if (!rows.length) return;
    const first = rows[0].getBoundingClientRect(), last = rows.at(-1)!.getBoundingClientRect();
    if (y <= first.top) { over.value = 0; return; }
    if (y >= last.bottom) { over.value = rows.length; return; }
    const index = rows.findIndex(row => { const rect = row.getBoundingClientRect(); return y >= rect.top && y <= rect.bottom; });
    if (index >= 0) { const rect = rows[index].getBoundingClientRect(); over.value = index + (y > rect.top + rect.height / 2 ? 1 : 0); }
  }
  function scroll() {
    if (!dragging()) return;
    const container = handle?.closest<HTMLElement>('.admin-dialog-body');
    if (container) {
      const rect = container.getBoundingClientRect();
      if (pointY < rect.top + 72) container.scrollTop -= 18;
      else if (pointY > rect.bottom - 72) container.scrollTop += 18;
      target(pointY);
    }
    frame = requestAnimationFrame(scroll);
  }
  function move(event: PointerEvent) {
    if (event.pointerId !== pointerId) return;
    pointY = event.clientY;
    if (!active.value && Math.hypot(event.clientX - startX, event.clientY - startY) < 7) return;
    event.preventDefault(); target(pointY);
  }
  function cleanup() {
    cancelAnimationFrame(frame);
    window.removeEventListener('pointermove', move, { capture: true });
    window.removeEventListener('pointerup', end, true);
    window.removeEventListener('pointercancel', cancel, true);
    if (handle && pointerId !== null && handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId);
    handle = null; pointerId = null; source = -1; active.value = ''; over.value = null;
  }
  function end(event: PointerEvent) {
    if (event.pointerId !== pointerId) return;
    const from = source, to = over.value;
    cleanup();
    if (from >= 0 && to !== null) options.move(from, to);
  }
  function cancel() { cleanup(); }
  function start(event: PointerEvent, id: string, index: number) {
    if (options.disabled.value || event.button !== 0 || pointerId !== null) return;
    handle = event.currentTarget as HTMLElement; pointerId = event.pointerId; source = index;
    startX = event.clientX; startY = event.clientY; pointY = startY;
    active.value = id; over.value = index;
    handle.setPointerCapture(event.pointerId);
    window.addEventListener('pointermove', move, { capture: true, passive: false });
    window.addEventListener('pointerup', end, true);
    window.addEventListener('pointercancel', cancel, true);
    frame = requestAnimationFrame(scroll);
  }
  onBeforeUnmount(cleanup);
  return { active, over, start, cancel };
}
