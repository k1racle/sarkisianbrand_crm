/* Global search and saved views: rendered production UI, isolated synthetic reads/localStorage only. */
const { chromium } = require('playwright-core');
const { isolatedContext } = require('./admin-design-mock.cjs');
const { fixtures: rich } = require('./crm-rich-fixtures.cjs');
const { assertWidth, assertTypography } = require('./crm-workspace-smoke.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const origin = new URL(process.env.ADMIN_DESIGN_URL || 'http://127.0.0.1:3001').origin;
const output = path.resolve(__dirname, '../.screenshots/crm-global-search');
const task = { id:'task-1', title:'Подготовить отчёт', description:'Синтетическая задача', status:'TODO', priority:'MEDIUM', progress:0, pipelineId:'00000000-0000-4000-8000-000000000001', startDate:null, dueDate:null, assignedToId:'mock-admin', assignedTo:{ id:'mock-admin', firstName:'Дизайн', lastName:'Проверка' }, participants:[], comments:[], children:[], _count:{ comments:0 } };

async function main() {
  fs.mkdirSync(output, { recursive:true });
  const browser = await chromium.launch(require('./crm-test-browser.cjs'));
  try {
    for (const [width, theme] of [[1440,'light'],[390,'dark']]) {
      const fixtures = new Map([...rich,
        ['/customer-360/customers', [{ id:'customer-1', firstName:'Анна', lastName:'Соколова', email:'anna@example.test' }]],
        ['/customer-360/organizations', [{ id:'organization-1', name:'Салон Анны', inn:'7712345678' }]],
        ['/crm/leads', [{ id:'lead-1', title:'Заказ для Анны', contactName:'Анна Соколова' }]],
        ['/oms/orders/list', { items:[{ id:'order-1', orderNumber:'QA-001', source:'B2B', organization:{ name:'Салон Анны' } }], total:1, pages:1 }],
        ['/crm/tasks', [task]], ['/crm/tasks/task-1', task], ['/crm/tasks/task-1/files', []],
        ['/crm/task-pipelines', { pipelines:[{ id:task.pipelineId, name:'Основная', labels:{} }], departments:[], canManage:false }],
        ['/crm/drive', [{ id:'file-1', name:'Презентация Анны.pdf', kind:'FILE', mime:'application/pdf' }]],
        ['/platform-chat/channels', []],
      ]);
      const f = await isolatedContext(browser, width, false, false, { fixtures });
      try {
        await f.context.addCookies([{ name:'sarkisian-crm-theme', value:theme, url:origin }]);
        await f.page.goto(origin + '/crm/', { waitUntil:'networkidle' });
        await f.page.keyboard.press('Control+k');
        const search = f.page.getByRole('searchbox', { name:'Поиск по CRM' });
        await search.fill('Анна');
        await f.page.locator('.crm-search-record-group').first().waitFor();
        assert.deepEqual(await f.page.locator('.crm-search-record-group > h3').allTextContents(), ['Клиенты','Организации','Сделки','Заказы','Задачи','Мои файлы','Файлы команды']);
        assert.equal(await f.page.locator('.crm-search-record[href^="/crm/customers"]').getAttribute('href'), '/crm/customers?customer=customer-1');
        const organizationHref = await f.page.locator('.crm-search-record[href^="/crm/organizations"]').getAttribute('href');
        assert.equal(new URL(organizationHref, origin).searchParams.get('search'), 'Салон Анны');
        await f.page.screenshot({ path:path.join(output, `search-${width}-${theme}.png`) });
        await f.page.locator('.crm-search-record[href^="/crm/tasks"]').click();
        await f.page.waitForURL(url => url.pathname === '/crm/tasks' && url.searchParams.get('task') === 'task-1');
        await f.page.getByRole('dialog').filter({ hasText:'Подготовить отчёт' }).waitFor();
        await f.page.keyboard.press('Escape');

        await f.page.goto(origin + '/crm/tasks', { waitUntil:'networkidle' });
        await f.page.getByRole('button', { name:'Мои задачи', exact:false }).click();
        await f.page.getByRole('button', { name:'Сохранить вид', exact:true }).click();
        await f.page.getByLabel('Название представления').fill('Мой рабочий вид');
        await f.page.locator('.crm-saved-view-editor').getByRole('button', { name:'Сохранить', exact:true }).click();
        const savedViewStorage = await f.page.evaluate(() => localStorage.getItem('sarkisian-crm-saved-views:v1:tasks:mock-admin'));
        await f.page.addInitScript(value => localStorage.setItem('sarkisian-crm-saved-views:v1:tasks:mock-admin', value), savedViewStorage);
        await f.page.reload({ waitUntil:'networkidle' });
        await f.page.getByLabel('Сохранённое представление').selectOption({ label:'Мой рабочий вид' });
        assert.equal(await f.page.getByRole('button', { name:'Мои задачи', exact:false }).getAttribute('aria-pressed'), 'true');
        assert.match(await f.page.evaluate(() => localStorage.getItem('sarkisian-crm-saved-views:v1:tasks:mock-admin')), /Мой рабочий вид/);
        f.page.removeAllListeners('dialog'); f.page.once('dialog', dialog => dialog.accept());
        await f.page.getByRole('button', { name:'Удалить сохранённый вид' }).click();
        assert.equal(await f.page.evaluate(() => JSON.parse(localStorage.getItem('sarkisian-crm-saved-views:v1:tasks:mock-admin')).length), 0);
        await assertWidth(f.page); await assertTypography(f.page);
        await f.page.screenshot({ path:path.join(output, `saved-${width}-${theme}.png`) });
        assert.deepEqual(f.traffic.unknownReads, []); assert.deepEqual(f.traffic.prohibitedWrites, []);
        assert.deepEqual(f.traffic.externalRequests, []); assert.deepEqual(f.traffic.credentialLeaks, []); assert.deepEqual(f.errors, []);
        console.log(`Global search + saved views ${width}px ${theme}: results, deep link, reload, apply/delete PASS`);
      } finally { await f.context.close(); }
    }
  } finally { await browser.close(); }
  console.log(`CRM global search browser PASS. Screenshots: ${output}`);
}
main().catch(error => { console.error(error); process.exitCode = 1; });
