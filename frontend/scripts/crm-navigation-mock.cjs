/* Built local UI + synthetic sessions. All API traffic isolated; no business writes. */
const { chromium } = require('playwright-core');
const { isolatedContext } = require('./admin-design-mock.cjs');
const { assertWidth, assertTypography } = require('./crm-workspace-smoke.cjs');
const { fixtures: rich } = require('./crm-rich-fixtures.cjs');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const base = new URL(process.env.ADMIN_DESIGN_URL || 'http://127.0.0.1:3001').origin;
const output = path.resolve(__dirname, '../.screenshots/crm-navigation');
const fixtures = new Map([...rich, ['/platform-chat/channels', []]]);
fixtures.set('/auth/access', { ...fixtures.get('/auth/access'), permissions: [...fixtures.get('/auth/access').permissions, 'lms.read', 'lms.write'] });
const expectedGroups = ['Продажи','Команда','Контент и обучение','Партнёры и маркетинг','Сервис и аналитика','Система'];
const expectedPrimary = ['Мой день','Клиенты','Сделки','Задачи','Календарь'];
async function menu(page, width) {
  if (width < 1024 && await page.locator('.crm-app-sidebar.is-open').count() === 0) await page.getByRole('button', { name:'Открыть разделы CRM', exact:true }).click();
}
async function openGroup(page, label, width) {
  await menu(page, width);
  const section = page.locator(`.crm-workspace-navigation section[aria-label="${label}"]`);
  const toggle = section.locator('.crm-nav-group-toggle');
  if (await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click();
  return section;
}
async function search(page, value) {
  const toolbarSearch = page.getByRole('button', { name:'Найти раздел CRM', exact:true });
  if (await toolbarSearch.isVisible()) await toolbarSearch.click();
  else {
    if (!(await page.locator('.crm-sidebar-search').isVisible())) await page.getByRole('button', { name:'Открыть разделы CRM', exact:true }).click();
    await page.locator('.crm-sidebar-search').click();
  }
  await page.getByRole('searchbox', { name:'Поиск по CRM' }).fill(value);
}
async function clean(f) {
  assert.deepEqual(f.errors, [], 'No browser errors');
  for (const key of ['unknownReads','prohibitedWrites','externalRequests','credentialLeaks']) assert.deepEqual(f.traffic[key], [], key);
}
async function main() {
  fs.mkdirSync(output, { recursive:true });
  const browser = await chromium.launch(require('./crm-test-browser.cjs'));
  let scenarios = 0;
  try {
    for (const width of [390, 1440]) {
      const f = await isolatedContext(browser, width, false, false, { fixtures });
      const page = f.page;
      try {
        await page.goto(base + '/crm/', { waitUntil:'networkidle' });
        await menu(page, width);
        await page.locator('.crm-primary-navigation > a').first().waitFor();
        assert.deepEqual(await page.locator('.crm-primary-navigation > a').allTextContents(), expectedPrimary);
        const learning = await openGroup(page, 'Контент и обучение', width);
        assert.deepEqual(await learning.locator('a').allTextContents(), ['Обучение']);
        assert.deepEqual(await learning.locator('a').evaluateAll(links => links.map(link => link.getAttribute('href'))), ['/crm/courses']);
        assert.deepEqual(await page.locator('.crm-workspace-navigation > section > h2').allTextContents(), expectedGroups);
        assert.equal(await page.locator('.crm-navigation a[href="/crm/buyers"]').count(), 0);
        assert.equal(await page.locator('.crm-navigation details, .crm-all-sections').count(), 0, 'Native buttons provide keyboard-accessible groups');
        assert.equal(await page.locator('.crm-nav-group-toggle').count(), 6);
        assert.ok(await learning.locator('a').evaluateAll(links => links.every(link => {
          const style = getComputedStyle(link), bounds = link.getBoundingClientRect();
          return style.display !== 'none' && style.visibility !== 'hidden' && bounds.width > 0 && bounds.height > 0;
        })), 'Expanded child links are rendered and visible');
        const fontSizes = await page.locator('.crm-navigation a:visible').evaluateAll(links => [...new Set(links.map(link => getComputedStyle(link).fontSize))]);
        assert.equal(fontSizes.length, 1, `All navigation links share one font size: ${fontSizes.join(', ')}`);
        assert.ok(await page.locator('.crm-nav-group-toggle').evaluateAll(buttons => buttons.every(button => button.getBoundingClientRect().height >= 44)), 'Every group has a full-height keyboard/touch target');
        await openGroup(page, 'Партнёры и маркетинг', width);
        assert.equal(await page.locator('.crm-nav-group-toggle[aria-expanded="true"]').count(), 1, 'Opening another group closes the previous group');
        assert.equal(await learning.locator('.crm-nav-group-toggle').getAttribute('aria-expanded'), 'false');
        const moduleLabel = page.locator('[data-module="bloggers"] > .crm-nav-module-label');
        const minimumLabelHeight = await page.evaluate(() => document.documentElement.dataset.crmDensity === 'compact' && innerWidth >= 1024 ? 36 : 44);
        assert.ok((await moduleLabel.boundingBox()).height >= minimumLabelHeight, 'Group header respects the selected density');
        const collapseSections = page.getByRole('button', { name:'Свернуть разделы', exact:true });
        const collapseBox = await collapseSections.boundingBox();
        assert.ok(collapseBox.width <= 44 && collapseBox.height <= 44, 'Section collapse is a compact icon, not a wide banner');
        await collapseSections.click();
        assert.equal(await page.locator('.crm-workspace-navigation').isVisible(), false);
        assert.equal((await f.context.cookies()).find(cookie => cookie.name === 'sarkisian-crm-navigation-collapsed')?.value, 'true');
        await page.getByRole('button', { name:'Показать разделы', exact:true }).click();
        assert.equal(await page.locator('.crm-workspace-navigation').isVisible(), true);
        if (width >= 1024) {
          await page.getByRole('button', { name:'Свернуть меню CRM' }).click();
          assert.equal(await page.locator('.crm-app--compact').count(), 1);
          assert.equal(await page.locator('.crm-workspace-navigation').isVisible(), true, 'Rail compaction retains icon access to the catalogue');
          assert.equal(await page.locator('.crm-navigation h2:visible').count(), 0, 'Compact mode hides group captions');
          assert.equal(await page.locator('.crm-primary-navigation a:visible').count(), expectedPrimary.length);
          await page.screenshot({ path:path.join(output, `menu-compact-${width}.png`) });
          await page.getByRole('button', { name:'Развернуть меню CRM' }).click();
        }
        assert.equal(await moduleLabel.getAttribute('href'), '/crm/bloggers/participants', 'Sidebar module opens its default subsection');
        assert.equal(await page.locator('.crm-nav-children').count(), 0, 'Sidebar does not duplicate subsection links');
        await moduleLabel.click();
        await page.waitForURL('**/crm/bloggers/participants');
        await page.locator('.crm-section-links a[href="/crm/bloggers/settings"]').click();
        await page.waitForURL('**/crm/bloggers/settings');
        await page.locator('.crm-frame h1').filter({ hasText:'Настройки авторов' }).waitFor();
        assert.equal(await page.locator('.crm-app-sidebar.is-open').count(), 0, 'Mobile menu closes on navigation');
        assert.equal(await page.locator('.crm-breadcrumbs [aria-current="page"]').textContent(), 'Настройки авторов');
        assert.match(await page.locator('.crm-breadcrumbs').textContent(), /Партнёры и маркетинг[\s\S]*Блогеры[\s\S]*Настройки авторов/);
        assert.equal(await page.locator('.crm-section-links [aria-current="page"]').textContent(), 'Настройки авторов');
        assert.equal(await page.locator('.crm-section-links a').last().getAttribute('href'), '/crm/bloggers/settings', 'Author settings stay last, after gifts');
        assert.equal(await page.locator('.crm-section-links a').last().getAttribute('aria-label'), 'Настройки авторов');
        assert.equal(await page.locator('.crm-section-links a').last().getAttribute('title'), 'Настройки авторов');
        assert.equal(await page.locator('.crm-section-links a').last().locator('svg').count(), 1, 'Author settings use a compact gear icon');
        const currentStyle = await page.locator('.crm-section-links [aria-current="page"]').evaluate(el => { const s = getComputedStyle(el); return { color: s.color, background: s.backgroundColor, radius: parseFloat(s.borderRadius) }; });
        const otherStyle = await page.locator('.crm-section-links a:not([aria-current="page"])').first().evaluate(el => { const s = getComputedStyle(el); return { color: s.color, background: s.backgroundColor }; });
        assert.equal(currentStyle.radius, 8, 'Active subsection uses the shared segmented-tab geometry');
        assert.notEqual(currentStyle.background, otherStyle.background, 'Active subsection has a distinct surface');
        assert.notEqual(currentStyle.color, otherStyle.color, 'Active subsection has a distinct accessible color');
        assert.ok(await page.locator('.crm-section-links').evaluate(bar => {
          const bounds = bar.getBoundingClientRect(), item = bar.querySelector('[aria-current="page"]').getBoundingClientRect();
          return item.left >= bounds.left - 1 && item.right <= bounds.right + 1;
        }), 'Active subsection stays in horizontal view');
        await assertWidth(page); await assertTypography(page);
        await page.screenshot({ path:path.join(output, `program-${width}.png`) });
        await menu(page, width);
        await page.locator('[data-module="bloggers"][data-active]').waitFor();
        assert.equal(await page.locator('[data-module="bloggers"] > .crm-nav-module-label').getAttribute('href'), '/crm/bloggers/participants');
        assert.equal(await page.locator('.crm-navigation a[aria-current="page"]').count(), 0, 'Parent module stays active without impersonating the current subsection');
        await page.screenshot({ path:path.join(output, `menu-${width}.png`) });
        if (width < 1024) {
          assert.equal(await page.locator('.crm-frame').getAttribute('inert'), '');
          const last = page.locator('.crm-sidebar-footer button').last();
          await last.focus(); await last.press('Tab');
          assert.ok(await page.locator('.crm-brand a').evaluate(el => el === document.activeElement), 'Focus wraps inside mobile menu');
          await page.keyboard.press('Escape');
          await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Открыть разделы CRM');
          assert.ok(await page.getByRole('button', { name:'Открыть разделы CRM', exact:true }).evaluate(el => el === document.activeElement), 'Focus restored');
        }
        await search(page, 'блогеры начисления');
        const results = page.locator('.crm-search-dialog nav a');
        assert.equal(await results.count(), 1);
        assert.equal(await results.first().getAttribute('href'), '/crm/bloggers/rewards');
        await results.first().click();
        await page.waitForURL('**/crm/bloggers/rewards');
        if (width >= 1024) {
          await page.getByRole('button', { name:'Добавить в избранное', exact:true }).click();
          assert.ok(await page.evaluate(() => JSON.parse(localStorage.getItem('sarkisian-workspace-navigation:v1:mock-admin')).favorites.includes('bloggers-rewards')), 'Stable favorite id');
          assert.equal(await page.locator('.crm-primary-navigation + .crm-shortcuts a[href="/crm/bloggers/rewards"]').count(), 1, 'Favorite rises directly below primary navigation');
          assert.equal(await page.locator('[data-module="bloggers"] a[href="/crm/bloggers/rewards"]').count(), 0, 'Favorite moves out of its former module');
          assert.equal(await page.locator('.crm-navigation a[href="/crm/bloggers/rewards"]').count(), 1, 'Favorite is not duplicated');
        }
        const menuScroll = width >= 1024 ? await page.locator('.crm-navigation').evaluate(nav => { nav.scrollTop = nav.scrollHeight; return nav.scrollTop; }) : 0;
        await page.locator('.crm-section-links a[href="/crm/bloggers/participants"]').click();
        await page.waitForURL('**/crm/bloggers/participants');
        if (width >= 1024) {
          assert.equal(await page.locator('.crm-shortcuts a').first().getAttribute('href'), '/crm/bloggers/rewards');
          await page.waitForTimeout(400);
          assert.equal(await page.locator('.crm-navigation').evaluate(nav => nav.scrollTop), menuScroll, 'Navigation keeps its scroll position during access recheck');
        }
        for (const [path, module, tabCount] of [
          ['/crm/marketplaces/overview', 'marketplaces', 2],
          ['/crm/loyalty/members', 'loyalty', 2],
          ['/crm/referrals/participants', 'referrals', 3],
          ['/crm/bloggers/participants', 'bloggers', 6],
          ['/crm/courses', 'training', 4],
          ['/crm/support/overview', 'support', 4],
          ['/crm/reports/overview', 'reports', 3],
          ['/crm/settings/overview', 'system', 10],
          ['/crm/settings/integrations', 'connections', 2],
        ]) {
          await page.goto(base + path, { waitUntil:'networkidle' });
          assert.equal(await page.locator('.crm-section-links a').count(), tabCount, `${module}: every subsection is available in the top tabs`);
          assert.equal(await page.locator(`[data-module="${module}"] > .crm-nav-module-label`).count(), 1, `${module}: one parent link remains in the sidebar`);
          assert.equal(await page.locator('.crm-nav-children').count(), 0, `${module}: no duplicated sidebar subsections`);
        }
        await page.goto(base + '/admin-workspace/referral-settings?keep=1#rules', { waitUntil:'networkidle' });
        assert.equal(new URL(page.url()).pathname, '/crm/referrals/settings');
        assert.equal(new URL(page.url()).searchParams.get('keep'), '1');
        assert.equal(new URL(page.url()).hash, '#rules');
        await page.goto(base + '/crm/buyers', { waitUntil:'networkidle' });
        assert.equal(await page.locator('.crm-legacy-navigation a').getAttribute('href'), '/crm/customers');
        await page.locator('.crm-legacy-navigation a').click();
        await page.waitForURL('**/crm/customers');
        await page.goto(base + '/crm/chat', { waitUntil:'networkidle' });
        await page.locator('.platform-chat').waitFor();
        assert.equal(new URL(page.url()).pathname, '/crm/');
        await clean(f); scenarios++;
        console.log(`CRM navigation ${width}px: groups, keyboard, search, favorites, legacy links, chat PASS`);
      } finally { await f.context.close(); }
    }
    for (const variant of ['payout-deny','finance-deny','schedule-deny','content-role','customer-fallback','chat-only']) {
      const access = fixtures.get('/auth/access');
      const permissions = variant === 'schedule-deny' ? access.permissions.filter(p => !p.startsWith('work_schedule.')) : variant === 'finance-deny' ? access.permissions.filter(p => !p.startsWith('payment_calendar.')) : variant === 'payout-deny' ? access.permissions.filter(p => p !== 'partners.payouts') : variant === 'customer-fallback' ? access.permissions.filter(p => p !== 'customers.read') : variant === 'chat-only' ? [] : ['content_plan.read'];
      const role = variant === 'content-role' ? 'CONTENT_MANAGER' : variant === 'chat-only' ? 'CURATOR' : 'ADMIN';
      const f = await isolatedContext(browser, 1440, false, false, { fixtures:new Map([...fixtures, ['/auth/access', { role, permissions }]]), actor:{ role } });
      try {
        const page = f.page;
        if (variant === 'chat-only') {
          await page.goto(base + '/crm/chat', { waitUntil:'networkidle' });
          await page.locator('.platform-chat').waitFor();
          assert.equal(new URL(page.url()).pathname, '/crm/', 'Chat shortcut returns to the stable workspace route');
          await page.waitForTimeout(500);
          assert.equal(new URL(page.url()).pathname, '/crm/', 'Chat-only workspace remains stable');
          assert.equal(await page.locator('.platform-chat').isVisible(), true, 'Chat-only role can use the team chat');
        } else {
          await page.goto(base + (variant === 'content-role' ? '/crm/content-plan' : '/crm/'), { waitUntil:'networkidle' });
          if (variant === 'schedule-deny') {
            assert.equal(await page.locator('.crm-navigation a[href="/crm/work-schedule"]').count(), 0);
            await search(page, 'графики работы');
            assert.equal(await page.locator('.crm-search-dialog nav a').count(), 0);
            await page.goto(base + '/crm/work-schedule', { waitUntil:'networkidle' });
            assert.notEqual(new URL(page.url()).pathname, '/crm/work-schedule');
            assert.ok(!f.traffic.mockedReads.some(value => value.startsWith('/crm/work-schedule')));
          } else if (variant === 'finance-deny') {
            assert.equal(await page.locator('.crm-navigation a[href="/crm/payment-calendar"]').count(), 0);
            await search(page, 'календарь платежей');
            assert.equal(await page.locator('.crm-search-dialog nav a').count(), 0);
            await page.goto(base + '/crm/payment-calendar', { waitUntil:'networkidle' });
            assert.notEqual(new URL(page.url()).pathname, '/crm/payment-calendar');
            assert.ok(!f.traffic.mockedReads.some(value => value.startsWith('/crm/payment-calendar')));
          } else if (variant === 'payout-deny') {
            assert.equal(await page.locator('.crm-navigation a[href="/crm/bloggers/payouts"]').count(), 0);
            await page.goto(base + '/crm/bloggers/settings', { waitUntil:'networkidle' });
            assert.equal(await page.locator('.crm-section-links a[href="/crm/bloggers/payouts"]').count(), 0);
            await search(page, 'выплаты блогерам');
            assert.equal(await page.locator('.crm-search-dialog nav a').count(), 0);
            await page.goto(base + '/crm/bloggers/payouts', { waitUntil:'networkidle' });
            assert.notEqual(new URL(page.url()).pathname, '/crm/bloggers/payouts');
            assert.ok(!f.traffic.mockedReads.includes('/partners/admin/BLOGGER/payouts'));
          } else if (variant === 'content-role') {
            assert.deepEqual(await page.locator('.crm-workspace-navigation > section > h2').allTextContents(), ['Команда','Партнёры и маркетинг']);
            assert.equal(await page.locator('.crm-navigation a[href="/crm/orders"]').count(), 0);
            await search(page, 'заказы');
            assert.equal(await page.locator('.crm-search-dialog nav a').count(), 0);
          } else {
            assert.equal(await page.locator('.crm-navigation a[href="/crm/buyers"]').count(), 1);
            assert.equal(await page.locator('.crm-navigation a[href="/crm/customers"]').count(), 0);
            await page.goto(base + '/crm/buyers', { waitUntil:'networkidle' });
            assert.equal(await page.locator('.crm-legacy-navigation').count(), 0);
          }
        }
        await clean(f); scenarios++;
        console.log(`CRM navigation ${variant}: PASS`);
      } finally { await f.context.close(); }
    }
  } finally { await browser.close(); }
  console.log(`CRM navigation browser PASS: ${scenarios} scenarios, zero business writes/external requests. Screenshots: ${output}`);
}
main().catch(error => { console.error(error); process.exitCode = 1; });
