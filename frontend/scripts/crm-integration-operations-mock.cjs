/* Built UI + synthetic API. The only POST is intercepted locally; no provider, DB or business writes. */
const { chromium } = require('playwright-core');
const { isolatedContext } = require('./admin-design-mock.cjs');
const { assertWidth, assertTypography } = require('./crm-workspace-smoke.cjs');
const { textContrast } = require('./workspace-controls-review.cjs');
const { fixtures: rich } = require('./crm-rich-fixtures.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const origin = new URL(process.env.ADMIN_DESIGN_URL || 'http://127.0.0.1:3001').origin;
const output = path.resolve(__dirname, '../.screenshots/crm-integration-operations');
const field = (key, type = 'text') => ({ key, label: key, type, value: type === 'secret' ? undefined : '', configured: type === 'secret' });
const integrations = [
  { key:'ONE_C', name:'1С:Комплексная автоматизация', provider:'ONE_C', category:'ERP', description:'Синтетический обмен с учётной системой', isEnabled:true, environment:'TEST', status:'CONNECTED', lastTestAt:'2026-12-09T09:00:00Z', fields:[field('baseUrl','url'),field('password','secret')] },
  { key:'OZON_SELLER', name:'Ozon Seller', provider:'OZON', category:'MARKETPLACE', description:'Синтетический обмен заказами', isEnabled:true, environment:'TEST', status:'CONNECTED', fields:[field('clientId'),field('apiKey','secret')] },
  { key:'WILDBERRIES', name:'Wildberries', provider:'WILDBERRIES', category:'MARKETPLACE', description:'Синтетический обмен заказами', isEnabled:true, environment:'TEST', status:'CONFIGURED', fields:[field('apiToken','secret')] },
];

async function main() {
  fs.mkdirSync(output, { recursive:true });
  const browser = await chromium.launch(require('./crm-test-browser.cjs'));
  try {
    for (const [width, theme] of [[1440,'light'],[1440,'dark'],[390,'light'],[390,'dark']]) {
      const activity = {
        items: {
          ONE_C: { lastOperationAt:'2026-12-09T09:10:00Z', lastSuccessAt:'2026-12-09T09:10:00Z', latestStatus:'SUCCESS', pending:0, active:0, failed:0, message:null, jobs:[] },
          OZON_SELLER: { lastOperationAt:'2026-12-09T10:00:00Z', lastSuccessAt:'2026-12-09T08:00:00Z', latestStatus:'FAILED', pending:0, active:0, failed:1, message:'Обмен не завершён. Проверьте подключение и сопоставление товаров.', jobs:[{ id:'job-ozon', jobName:'MARKETPLACE_ORDERS_IMPORT', status:'FAILED', createdAt:'2026-12-09T10:00:00Z', canRetry:true, retryReason:null }] },
          WILDBERRIES: { lastOperationAt:'2026-12-09T09:30:00Z', lastSuccessAt:'2026-12-09T09:30:00Z', latestStatus:'SUCCESS', pending:0, active:0, failed:0, message:null, jobs:[] },
        },
        queue: { connected:true, workerEnabled:true, counts:{ active:0 } },
      };
      const fixtures = new Map([...rich,
        ['/system-settings/integrations', integrations],
        ['/system-settings/integration-operations', activity],
      ]);
      const f = await isolatedContext(browser, width, false, false, { fixtures, allowFixtureForms:true });
      let retryBody = null;
      await f.context.route('**/api/v1/system-settings/jobs/job-ozon/retry', async route => {
        if (route.request().method() !== 'POST') return route.fallback();
        retryBody = route.request().postData();
        activity.items.OZON_SELLER = { ...activity.items.OZON_SELLER, latestStatus:'WAITING', pending:1, message:null, jobs:[{ ...activity.items.OZON_SELLER.jobs[0], canRetry:false }] };
        return route.fulfill({ status:200, contentType:'application/json', headers:{ 'Access-Control-Allow-Origin':origin }, body:JSON.stringify({ reused:false }) });
      });
      try {
        await f.context.addCookies([{ name:'sarkisian-crm-theme', value:theme, url:origin }]);
        await f.page.goto(origin + '/crm/settings/integrations', { waitUntil:'networkidle' });
        await f.page.locator('.integration-card').first().waitFor();
        assert.equal(await f.page.locator('.integration-card').count(), 3);
        assert.equal(await f.page.locator('.integration-queue-notice').count(), 0);
        await f.page.getByRole('button', { name:'Требуют внимания', exact:true }).click();
        assert.equal(await f.page.locator('.integration-card').count(), 1);
        await f.page.locator('.integration-card').click();
        const dialog = f.page.getByRole('dialog', { name:'Настройки интеграции' });
        await dialog.getByRole('heading', { name:'Состояние операций' }).waitFor();
        assert.match(await dialog.textContent(), /Обмен не завершён/);
        assert.equal(await dialog.getByRole('link', { name:'Весь журнал' }).getAttribute('href'), '/crm/settings/logs');
        for (const selector of ['.integration-operation-heading h3', '.integration-operation-facts > span:first-child', '.integration-operation-message']) {
          const contrast = await textContrast(dialog.locator(selector));
          assert.ok(contrast.ratio >= 4.5, `${selector}: contrast ${contrast.ratio}`);
        }
        const controls = await dialog.locator('footer > button').evaluateAll(buttons => buttons.map(button => ({ text:button.textContent.trim(), ...button.getBoundingClientRect().toJSON() })));
        for (let i = 0; i < controls.length; i++) for (let j = i + 1; j < controls.length; j++) {
          assert.ok(controls[i].right <= controls[j].left || controls[j].right <= controls[i].left || controls[i].bottom <= controls[j].top || controls[j].bottom <= controls[i].top, `Buttons do not overlap: ${controls[i].text} / ${controls[j].text}`);
        }
        if (width < 1024) assert.ok(controls.every(control => control.height >= 44));
        await f.page.screenshot({ path:path.join(output, `${width}-${theme}-error.png`) });
        await dialog.getByRole('button', { name:'Повторить операцию', exact:true }).click();
        await f.page.locator('.integration-toast').filter({ hasText:'Операция поставлена' }).waitFor();
        assert.equal(retryBody, null, 'Retry carries no integration payload or credentials');
        assert.equal(await dialog.getByRole('button', { name:'Повторить операцию', exact:true }).count(), 0);
        assert.match(await dialog.locator('.integration-operation-facts').textContent(), /в очереди: 1/);
        await dialog.getByRole('button', { name:'Закрыть интеграцию' }).click();
        await f.page.getByRole('button', { name:'Все', exact:true }).click();
        const ozon = f.page.locator('.integration-card').filter({ hasText:'Ozon Seller' });
        assert.match(await ozon.locator('.integration-operation').textContent(), /В очереди: 1/);
        await assertWidth(f.page); await assertTypography(f.page);
        await f.page.screenshot({ path:path.join(output, `${width}-${theme}-retry.png`) });
        assert.deepEqual(f.traffic.unknownReads, []); assert.deepEqual(f.traffic.prohibitedWrites, []);
        assert.deepEqual(f.traffic.externalRequests, []); assert.deepEqual(f.traffic.credentialLeaks, []); assert.deepEqual(f.errors, []);
        console.log(`Integration operations ${width}px ${theme}: status/filter/details/safe retry/layout PASS`);
      } finally { await f.context.close(); }
    }
  } finally { await browser.close(); }
  console.log(`CRM integration operations browser PASS. Screenshots: ${output}`);
}
main().catch(error => { console.error(error); process.exitCode = 1; });
