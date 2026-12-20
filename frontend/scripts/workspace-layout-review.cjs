/* Rendered navigation/filter geometry acceptance. All API traffic is isolated. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { isolatedContext } = require('./admin-design-mock.cjs');
const { fixtures, origin } = require('./workspace-design-review.cjs');
const { fixtures: rich } = require('./crm-rich-fixtures.cjs');

const output = path.resolve(__dirname, '../.screenshots/workspace-layout');
const before = process.argv.includes('--before');
const widths = [390, 1440, 1503];
const localFixtures = new Map([...rich, ...fixtures]);
localFixtures.set('/auth/access', {
  ...rich.get('/auth/access'),
  permissions: [...new Set([...(rich.get('/auth/access')?.permissions || []), 'lms.read', 'lms.write'])],
});
localFixtures.set('/crm/task-pipelines', { ...rich.get('/crm/task-pipelines'), canManage:true });
localFixtures.set('/partners/admin/BLOGGER/overview', {
  ...rich.get('/partners/admin/BLOGGER/overview'),
  total:1,
  rows:[{
    id:'qa-author', displayName:'Мария Александрова', instagram:'@maria', collaborationType:'COMMERCIAL',
    user:{ email:'maria@example.ru' }, contentItems:[{ status:'PUBLISHED' }],
    shipmentRequests:[{ createdAt:'2026-12-13T12:00:00.000Z' }],
  }],
});

async function geometry(page, selectors) {
  return page.evaluate(selectors => Object.fromEntries(selectors.map(selector => {
    const element = document.querySelector(selector);
    if (!element) return [selector, null];
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return [selector, {
      x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height),
      right: Math.round(rect.right), bottom: Math.round(rect.bottom), display: style.display,
      overflowX: style.overflowX, overflowY: style.overflowY, borderTop: style.borderTopWidth,
      borderBottom: style.borderBottomWidth, padding: style.padding, fontSize: style.fontSize,
      scrollWidth: element.scrollWidth, clientWidth: element.clientWidth,
    }];
  })), selectors);
}

async function openMenu(page, width) {
  if (width < 1024 && !await page.locator('.crm-app-sidebar.is-open').count()) {
    await page.getByRole('button', { name:'Открыть разделы CRM', exact:true }).click();
  }
  for (const label of ['Партнёры и маркетинг', 'Контент и обучение', 'Сервис и аналитика', 'Система']) {
    const toggle = page.locator(`.crm-workspace-navigation section[aria-label="${label}"] .crm-nav-group-toggle`);
    if (await toggle.count() && await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click();
  }
}

function assertContained(report) {
  for (const [selector, box] of Object.entries(report)) {
    if (!box || box.display === 'none' || ['auto', 'scroll'].includes(box.overflowX)) continue;
    assert.ok(box.scrollWidth <= box.clientWidth + 1, `${selector} horizontally overflows: ${JSON.stringify(box)}`);
  }
}

async function main() {
  fs.mkdirSync(output, { recursive:true });
  const browser = await chromium.launch(require('./crm-test-browser.cjs'));
  try {
    for (const width of widths) {
      const f = await isolatedContext(browser, width, false, false, { fixtures:localFixtures });
      const page = f.page;
      page.setDefaultTimeout(10000);
      try {
        await page.goto(origin + '/crm/bloggers/overview', { waitUntil:'networkidle' });
        await page.locator('.partner-workspace').waitFor();
        await page.screenshot({ path:path.join(output, `authors-initial-${width}.png`), fullPage:false });
        if (width < 1024 && !before) {
          const mobileNavigation = await page.locator('.crm-mobile-tabs').evaluate(element => {
            const panel = element.getBoundingClientRect();
            const action = element.querySelector('.crm-navigation-action').getBoundingClientRect();
            return { width:document.documentElement.clientWidth, height:document.documentElement.clientHeight, panelLeft:panel.left, panelRight:panel.right, panelBottom:panel.bottom, actionLeft:action.left, actionRight:action.right, actionBottom:action.bottom };
          });
          assert.ok(mobileNavigation.panelLeft >= -1 && mobileNavigation.panelRight <= mobileNavigation.width + 1, `Mobile navigation fits the viewport: ${JSON.stringify(mobileNavigation)}`);
          assert.ok(mobileNavigation.actionLeft >= 0 && mobileNavigation.actionRight <= mobileNavigation.width + 1 && mobileNavigation.actionBottom <= mobileNavigation.height + 1, `Mobile menu action remains reachable: ${JSON.stringify(mobileNavigation)}`);
          assert.ok(mobileNavigation.panelBottom <= mobileNavigation.height + 1, `Mobile navigation stays above the bottom edge: ${JSON.stringify(mobileNavigation)}`);
        }
        await openMenu(page, width);
        const navigation = await geometry(page, [
          '.crm-brand', '.crm-sidebar-search', '.crm-navigation', '.crm-workspace-navigation',
          '.crm-navigation-collapse', '.crm-sidebar-footer', '.partner-command-roster',
          '.partner-command-search', '.partner-type-filters', '.partner-roster-list',
        ]);
        const rows = await page.locator('.partner-roster-row').evaluateAll(elements => elements.map(element => {
          const parent = element.parentElement.getBoundingClientRect(), own = element.getBoundingClientRect();
          return { left:own.left, right:own.right, parentLeft:parent.left, parentRight:parent.right, scrollWidth:element.scrollWidth, clientWidth:element.clientWidth };
        }));
        await page.screenshot({ path:path.join(output, `authors-${width}${before?'-before':''}.png`), fullPage:true });
        if (width < 1024) await page.keyboard.press('Escape');
        await page.goto(origin + '/crm/bloggers/participants', { waitUntil:'networkidle' });
        await page.locator('.partner-registry').waitFor();
        const registry = await geometry(page, ['.partner-registry', '.partner-registry-head', '.partner-search', '.partner-type-filters--registry', '.partner-table-wrap']);
        await page.screenshot({ path:path.join(output, `registry-${width}${before?'-before':''}.png`), fullPage:true });

        await page.goto(origin + '/crm/tasks', { waitUntil:'networkidle' });
        await page.locator('.crm-task-controls').waitFor();
        const tasks = await geometry(page, [
          '.crm-task-controls', '.crm-task-viewbar', '.crm-task-views', '.crm-ops-views',
          '.crm-saved-views', '.crm-saved-view-select', '.crm-task-filterbar',
          '.crm-task-pipeline-toolbar', '.crm-task-filterbar > .toolbar',
          '.crm-task-filterbar .crm-input-group', '.crm-task-view-select',
        ]);
        await page.screenshot({ path:path.join(output, `tasks-${width}${before?'-before':''}.png`), fullPage:true });
        console.log(JSON.stringify({ width, navigation, rows, registry, tasks }, null, 2));
        if (!before) {
          assertContained({ ...navigation, ...registry, ...tasks });
          for (const row of rows) {
            assert.ok(row.left >= row.parentLeft - 1 && row.right <= row.parentRight + 1, `Roster row is clipped: ${JSON.stringify(row)}`);
          }
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true, 'No page-level horizontal overflow');
        }
        for (const key of ['unknownReads', 'prohibitedWrites', 'externalRequests', 'credentialLeaks']) assert.deepEqual(f.traffic[key], [], key);
        assert.deepEqual(f.errors, []);
      } finally { await f.context.close(); }
    }
  } finally { await browser.close(); }
  console.log(`Workspace layout ${before ? 'diagnostics' : 'PASS'}: ${output}`);
}
main().catch(error => { console.error(error); process.exitCode = 1; });
