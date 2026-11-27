import { resolveSiteLayout, type SiteLayoutPage, type SiteLayouts } from '~/shared/site-layout';
import { normalizeSiteLayouts } from '~/shared/site-content';

export function useSiteLayout(page: SiteLayoutPage) {
  const { siteContent, storefrontMediaUrl } = useStorefrontContent();
  const preview = useState<SiteLayouts | null>('storefront-layout-preview', () => null);
  const overrides = computed(() => preview.value ?? siteContent.value.layouts);
  const allBlocks = computed(() => resolveSiteLayout(page, siteContent.value, overrides.value));
  const blocks = computed(() => allBlocks.value.filter(block => block.visible));
  return { blocks, allBlocks, overrides, storefrontMediaUrl };
}

/** Receives an unsaved draft only from the same-origin editor hosting this iframe. */
export function useSiteLayoutPreview() {
  const route = useRoute();
  const preview = useState<SiteLayouts | null>('storefront-layout-preview', () => null);
  function onPreviewMessage(event: MessageEvent) {
    if (event.origin !== window.location.origin || event.source !== window.parent || event.data?.type !== 'site-layout:draft') return;
    preview.value = normalizeSiteLayouts(event.data.layouts);
    if (typeof event.data.block === 'string' && /^[a-z][a-z0-9-]*$/.test(event.data.block)) {
      const id = event.data.block;
      nextTick(() => {
        const section = document.querySelector('[data-site-block="' + id + '"]');
        (section?.firstElementChild || section)?.scrollIntoView({ behavior: 'instant', block: 'start' });
      });
    }
  }
  function preventAction(event: Event) {
    if (!(event.target instanceof Element) || !event.target.closest('a,button,form,input,select,textarea')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }
  let embedded = false;
  onMounted(() => {
    if (route.query.layoutPreview !== '1' || window.parent === window) return;
    embedded = true;
    window.addEventListener('message', onPreviewMessage);
    document.addEventListener('click', preventAction, true);
    document.addEventListener('submit', preventAction, true);
    window.parent.postMessage({ type: 'site-layout:ready' }, window.location.origin);
  });
  onBeforeUnmount(() => {
    if (!embedded) return;
    preview.value = null;
    window.removeEventListener('message', onPreviewMessage);
    document.removeEventListener('click', preventAction, true);
    document.removeEventListener('submit', preventAction, true);
  });
}
