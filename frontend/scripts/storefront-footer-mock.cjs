/**
 * Isolated canonical footer regression using actual production CSS.
 * Requires a fresh production build and the local server on 3001:
 *   node frontend/scripts/storefront-footer-mock.cjs
 * Safe preparation check (no browser/server/network): append --check.
 */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { parse, compileScript, compileTemplate } = require('@vue/compiler-sfc');
const { compile } = require('@vue/compiler-dom');
const { chromium } = require('playwright-core');
const frontend = path.resolve(__dirname, '..');
const ts = require(path.join(frontend, '../backend/node_modules/typescript'));
const footerFile = path.join(frontend, 'components/storefront/SiteFooter.vue');
const styleFiles = ['storefront-system.css', 'typography.css', 'site-home.css', 'site-desktop.css'].map(name => path.join(frontend, 'assets/css', name));
const publicDir = path.join(frontend, 'public');
const source = fs.readFileSync(footerFile, 'utf8');
const parsed = parse(source, { filename: footerFile });
assert.deepEqual(parsed.errors, [], 'Footer SFC parse');
const script = compileScript(parsed.descriptor, { id: 'footer-readonly-mock' });
const template = compileTemplate({ source: parsed.descriptor.template.content, filename: footerFile, id: 'footer-readonly-mock', compilerOptions: { bindingMetadata: script.bindings } });
assert.deepEqual(template.errors, [], 'Footer template compile');
const js = ts.transpileModule(script.content, { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS } }).outputText;
const siteContentJs = ts.transpileModule(fs.readFileSync(path.join(frontend, 'shared/site-content.ts'), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS } }).outputText;
const render = compile(parsed.descriptor.template.content, { mode: 'function', prefixIdentifiers: true, bindingMetadata: script.bindings }).code;
const renderFactory = ts.transpileModule(`function footerRenderFactory(Vue: any) { ${render} }`, { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.None } }).outputText;
const fixture = { settings: { announcementText: 'Mock storefront' }, banners: [], categories: [], menuItems: [], socialLinks: [] };

function localOrigin() {
  const base = new URL(process.env.STOREFRONT_URL || 'http://localhost:3001');
  assert(['localhost', '127.0.0.1'].includes(base.hostname) && base.protocol === 'http:' && ['3001', '3002'].includes(base.port) && !base.username && !base.password, 'Only private local HTTP production ports 3001 and 3002 are allowed');
  return base.origin;
}

async function productionStyles(origin) {
  const entry = path.join(frontend, '.output/server/index.mjs');
  assert(fs.existsSync(entry), 'Parent must build production before this test');
  const newestSource = Math.max(...[footerFile, ...styleFiles].map(file => fs.statSync(file).mtimeMs));
  assert(fs.statSync(entry).mtimeMs >= newestSource, 'Stale production build: wait for parent next build, never start a build here');
  const response = await fetch(origin + '/', { method: 'GET', credentials: 'omit', redirect: 'error', headers: { accept: 'text/html', 'cache-control': 'no-cache' }, signal: AbortSignal.timeout(10000) });
  assert.equal(response.status, 200, 'Anonymous local homepage GET failed');
  assert(response.headers.get('content-type')?.includes('text/html'), 'Homepage response is not HTML');
  const html = await response.text();
  assert(Buffer.byteLength(html) < 5_000_000, 'Unexpectedly large homepage response');
  const documentHtml = html.replace(/<!--[^]*?-->/g, '').replace(/<script\b[^>]*>[^]*?<\/script\s*>/gi, '');
  const blocks = [...documentHtml.matchAll(/<style\b[^>]*>([^]*?)<\/style\s*>/gi)].map(match => match[1]);
  const stylesheetHrefs = [...documentHtml.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*>/gi)]
    .map(match => match[0].match(/href="([^"]+)"/i)?.[1])
    .filter(href => href?.startsWith('/_nuxt/') && !href.includes('..'));
  const linkedStyles = await Promise.all(stylesheetHrefs.map(async href => {
    const linked = await fetch(origin + href, { credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(10000) });
    assert.equal(linked.status, 200, 'Local stylesheet GET failed: ' + href);
    return linked.text();
  }));
  const css = [...blocks, ...linkedStyles].join('\n');
  assert(css.includes('.sh-footer') && css.includes('.sd-footer'), 'Canonical footer styles are missing from production CSS');
  assert(css.includes('prefers-reduced-motion'), 'Footer motion rules missing from production CSS');
  assert(css.includes('--sb-font:') && css.includes('--sb-leading-body:') && css.includes('montserrat-'), 'Extracted CSS is not a complete global stylesheet');
  return { css, encoding: 'SSR_INLINE_AND_LINKED_STYLES', inlineStyleBlocks: blocks.length, stylesheetReads: stylesheetHrefs.length, homepageBytes: Buffer.byteLength(html), anonymousSsrReads: 1, buildFresh: true };
}

async function main() {
  if (process.argv.includes('--check')) {
    console.log(JSON.stringify({ preparation: 'PASS', sourceCompile: 'PASS', visualRun: 'NOT_RUN', requiresFreshParentBuild: true, actualNetworkRequests: 0 }));
    return;
  }
  if (process.argv.includes('--check-styles')) {
    const { css, ...metadata } = await productionStyles(localOrigin());
    console.log(JSON.stringify({ productionStylesCheck: 'PASS', ...metadata, cssBytes: Buffer.byteLength(css), visualRun: 'NOT_RUN', actualNetworkRequests: metadata.anonymousSsrReads + metadata.stylesheetReads, actualDirectBackendOrExternalCalls: 0, actualMutations: 0, serverInternalSsrReads: 'NOT_ASSESSED' }));
    return;
  }
  const origin = localOrigin();
  const styles = await productionStyles(origin);
  const cssPath = '/__footer_mock__.css';
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
  const results = [];
  try {
    for (const width of [1536, 390]) for (const reducedMotion of ['no-preference', 'reduce']) {
      const context = await browser.newContext({ viewport: { width, height: 1000 }, isMobile: width < 760, hasTouch: width < 760, reducedMotion, serviceWorkers: 'block' });
      const blocked = [], errors = [], servedCss = [];
      await context.route('**/*', async route => {
        const request = route.request(), url = new URL(request.url());
        if (url.origin === origin && request.method() === 'GET') {
          if (url.pathname === '/__footer_mock__') return route.fulfill({ contentType: 'text/html; charset=utf-8', body: `<!doctype html><html lang="ru"><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="${cssPath}"></head><body><main id="app" class="sb-storefront sb-home sd-site"></main></body></html>` });
          if (url.pathname === cssPath) { servedCss.push(url.pathname); return route.fulfill({ contentType: 'text/css; charset=utf-8', body: styles.css }); }
          const media = url.pathname === '/sarkisian-logo.png' || /^\/fonts\/[a-zA-Z0-9_-]+\.woff2$/.test(url.pathname) || /^\/storefront\//.test(url.pathname);
          if (media) {
            const file = path.resolve(publicDir, '.' + url.pathname);
            assert(file.startsWith(publicDir + path.sep) && fs.existsSync(file), 'Missing local media: ' + url.pathname);
            const contentType = url.pathname.endsWith('.woff2') ? 'font/woff2' : url.pathname.endsWith('.svg') ? 'image/svg+xml' : url.pathname.endsWith('.webp') ? 'image/webp' : url.pathname.endsWith('.jpg') || url.pathname.endsWith('.jpeg') ? 'image/jpeg' : 'image/png';
            return route.fulfill({ contentType, body: fs.readFileSync(file) });
          }
        }
        blocked.push(request.method() + ' ' + url.origin + url.pathname);
        return route.abort('blockedbyclient');
      });
      if (typeof context.routeWebSocket === 'function') await context.routeWebSocket('**/*', socket => { blocked.push('WEBSOCKET'); socket.close(); });
      const page = await context.newPage();
      page.on('pageerror', error => errors.push(error.message));
      try {
        await page.goto(origin + '/__footer_mock__', { waitUntil: 'load' });
        await page.addScriptTag({ content: fs.readFileSync(path.join(frontend, 'node_modules/vue/dist/vue.global.prod.js'), 'utf8') });
        await page.evaluate(({ js, siteContentJs, renderFactory, fixture }) => {
          Object.assign(window, Vue);
          window.footerCalls = { navigations: [] };
          const siteModule = {};
          new Function('exports', siteContentJs)(siteModule);
          window.useStorefrontContent = () => ({ content: Vue.ref(fixture), siteContent: Vue.ref(siteModule.mergeSiteContent(fixture.settings.siteContent)), storefrontMediaUrl: value => value, loadStorefrontContent: async () => fixture });
          window.useHomeLocale = () => ({ t: value => value });
          window.navigateTo = to => { window.footerCalls.navigations.push(to); };
          const footerBlocks = [
            { id: 'footer-marks', text: { title: 'SARKISIAN' }, images: { logo: '/sarkisian-logo.png' } },
            { id: 'footer-links', text: { referrals: 'Реферальная\nпрограмма', about: 'О бренде', partners: 'Сотрудничество', booking: 'Приложение\nТУТ', catalog: 'Каталог', courses: 'Курсы', contact: 'Связаться' }, images: {} },
            { id: 'footer-legal', text: { title: 'SARKISIAN BRAND' }, images: {} },
          ];
          const exports = {};
          new Function('exports', 'require', js)(exports, name => name === 'vue' ? Vue : name.includes('site-content') ? siteModule : {});
          exports.default.render = new Function(`${renderFactory}; return footerRenderFactory;`)()(Vue);
          const app = Vue.createApp({ render() { return Vue.h(Vue.Suspense, null, { default: () => Vue.h(exports.default) }); } });
          app.config.globalProperties.navigateTo = window.navigateTo;
          app.component('NuxtLink', { props: ['to'], render() { return Vue.h('a', { ...this.$attrs, href: this.to, onClick: event => { event.preventDefault(); window.navigateTo(this.to); } }, this.$slots.default?.()); } });
          app.component('SiteLayoutFlow', {
            setup(_props, { slots }) {
              return () => Vue.h(Vue.Fragment, null, footerBlocks.map(block => Vue.h('div', { class: 'site-layout-slot', 'data-site-block': block.id }, slots[block.id]?.({ text: block.text, images: block.images }))));
            },
          });
          app.mount('#app');
        }, { js, siteContentJs, renderFactory, fixture });
        await page.locator('.sh-footer').waitFor();
        await page.evaluate(async () => { await document.fonts.ready; });
        assert.equal(await page.locator('.sh-footer').count(), 1, 'Exactly one canonical footer');
        const links = page.locator('.sh-footer a');
        assert.equal(await links.count(), 14, 'All marks, navigation, contacts and legal links are present');
        assert.deepEqual(await links.evaluateAll(elements => elements.map(element => element.getAttribute('href'))), ['/', '/', '/club/referrals', '/about', '/partnerships', '/booking', '/catalog', '/courses', '/contacts', 'tel:+79184496394', 'mailto:info@sarkisianbrand.ru', '/privacy', '/oferta', '/returns']);
        const mainLinks = page.locator('.sh-footer-links a');
        const styles = await mainLinks.evaluateAll(elements => elements.map(element => {
          const style = getComputedStyle(element);
          return { font: style.fontFamily, size: parseFloat(style.fontSize), line: parseFloat(style.lineHeight), color: style.color, background: style.backgroundColor, visible: element.getClientRects().length > 0 };
        }));
        assert.equal(styles.length, 9);
        for (const style of styles) {
          assert(style.visible, 'Footer link is not rendered');
          assert(style.font === styles[0].font && style.size === styles[0].size && style.line === styles[0].line, 'Canonical footer typography differs between navigation links');
          assert(style.size > 0 && style.line > 0 && style.background === 'rgba(0, 0, 0, 0)', JSON.stringify(style));
        }
        const catalog = page.getByRole('link', { name: 'Каталог', exact: true });
        await catalog.focus();
        assert(await catalog.evaluate(element => element.matches(':focus-visible') && getComputedStyle(element).outlineStyle !== 'none' && parseFloat(getComputedStyle(element).outlineWidth) > 0), 'Keyboard focus is not visible');
        await catalog.click();
        await page.getByRole('link', { name: 'Курсы', exact: true }).click();
        await page.getByRole('link', { name: 'Связаться', exact: true }).click();
        assert.deepEqual(await page.evaluate(() => window.footerCalls.navigations), ['/catalog', '/courses', '/contacts']);
        const geometry = await page.evaluate(() => ({
          overflow: document.documentElement.scrollWidth > innerWidth + 1,
          linksOutside: [...document.querySelectorAll('.sh-footer-links a')].filter(element => { const rect = element.getBoundingClientRect(); return rect.left < -1 || rect.right > innerWidth + 1; }).map(element => element.textContent),
        }));
        assert(!geometry.overflow && !geometry.linksOutside.length, JSON.stringify(geometry));
        assert.deepEqual(blocked, [], 'Unexpected traffic was blocked, not forwarded');
        assert.deepEqual(errors, [], 'Footer browser errors');
        assert.equal(servedCss.length, 1, 'Expected exactly one mocked stylesheet request');
        results.push({ width, reducedMotion, passed: true, geometry, actualBackendOrExternalCalls: 0, mockedStylesheetRequests: servedCss.length });
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
  console.log(JSON.stringify({ results, anonymousSsrReads: styles.anonymousSsrReads, inlineStyleBlocks: styles.inlineStyleBlocks, stylesheetReads: styles.stylesheetReads, actualNetworkRequests: styles.anonymousSsrReads + styles.stylesheetReads, actualDirectBackendOrExternalCalls: 0, actualMutations: 0, serverInternalSsrReads: 'NOT_ASSESSED' }, null, 2));
}
main().catch(error => { console.error(error); process.exitCode = 1; });
