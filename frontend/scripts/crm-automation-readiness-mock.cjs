/* Automation + setup readiness: production UI with synthetic API; only rule PATCH is locally intercepted. */
const { chromium } = require('playwright-core');
const { isolatedContext } = require('./admin-design-mock.cjs');
const { fixtures: rich } = require('./crm-rich-fixtures.cjs');
const { assertWidth, assertTypography } = require('./crm-workspace-smoke.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const origin = new URL(process.env.ADMIN_DESIGN_URL || 'http://127.0.0.1:3001').origin;
const output = path.resolve(__dirname, '../.screenshots/crm-automation-readiness');
const rule = { key:'CUSTOMER_WELCOME_TASK', name:'Новый клиент → задача ответственному', description:'Создаёт одну задачу ответственному после появления клиента.', isEnabled:false, executions:0, updatedAt:null };
const rules = [rule, { key:'INTEGRATION_FAILURE_TICKET', name:'Сбой интеграции → заявка поддержке', description:'Создаёт одну заявку без payload и секретов.', isEnabled:false, executions:0, updatedAt:null }];
const readiness = { canStart:true, attention:2, checkedAt:'2026-12-09T10:00:00Z', items:[
  ['admin','1. Администратор и первый вход','READY','Администратор активен.','/crm/settings/staff'],
  ['team','2. Команда и отделы','READY','Сотрудники и отделы настроены.','/crm/settings/staff'],
  ['integrations','3. Рабочие интеграции','ATTENTION','Одна интеграция требует проверки.','/crm/settings/integrations'],
  ['automation','4. Очередь и автоматизация','OPTIONAL','Правила пока выключены.','/crm/settings/logs'],
  ['storage','5. Файловое хранилище','READY','QNAP WebDAV проверен.','/crm/settings/integrations'],
  ['security','6. Двухфакторная защита','ATTENTION','Настройте 2FA в профиле.','/crm/'],
].map(([id,title,status,description,to]) => ({ id,title,status,description,to })) };

async function main() {
  fs.mkdirSync(output, { recursive:true });
  const browser = await chromium.launch(require('./crm-test-browser.cjs'));
  try {
    for (const [width, theme] of [[1440,'light'],[390,'dark']]) {
      const fixtures = new Map([...rich, ['/system-settings/readiness', readiness], ['/crm/automation-rules', rules], ['/platform-chat/channels',[]]]);
      const f = await isolatedContext(browser, width, false, false, { fixtures, allowFixtureForms:true });
      const writes = [];
      await f.context.route('**/api/v1/crm/automation-rules/CUSTOMER_WELCOME_TASK', route => {
        writes.push({ method:route.request().method(), body:route.request().postDataJSON() }); rule.isEnabled = true; rule.executions = 0;
        return route.fulfill({ status:200, contentType:'application/json', headers:{ 'Access-Control-Allow-Origin':origin }, body:JSON.stringify(rule) });
      });
      try {
        await f.context.addCookies([{ name:'sarkisian-crm-theme', value:theme, url:origin }]);
        await f.page.goto(origin + '/crm/settings/overview', { waitUntil:'networkidle' });
        await f.page.getByRole('heading', { name:'Мастер настройки', exact:true }).waitFor();
        assert.equal(await f.page.locator('.crm-setup-readiness li').count(), 6);
        assert.match(await f.page.locator('.crm-setup-readiness').textContent(), /Требуют внимания: 2/);
        await f.page.screenshot({ path:path.join(output, `readiness-${width}-${theme}.png`) });
        await f.page.goto(origin + '/crm/tasks', { waitUntil:'networkidle' });
        await f.page.getByRole('button', { name:'Автоматизация', exact:true }).click();
        const dialog = f.page.getByRole('dialog', { name:'Шаблоны и напоминания' });
        await dialog.getByRole('button', { name:'Правила', exact:false }).click();
        await dialog.getByRole('button', { name:'Включить правило: Новый клиент → задача ответственному', exact:true }).click();
        await dialog.getByRole('button', { name:'Выключить правило: Новый клиент → задача ответственному', exact:true }).waitFor();
        assert.deepEqual(writes, [{ method:'PATCH', body:{ isEnabled:true } }]);
        await assertWidth(f.page); await assertTypography(f.page);
        await f.page.screenshot({ path:path.join(output, `rules-${width}-${theme}.png`) });
        assert.deepEqual(f.traffic.unknownReads, []); assert.deepEqual(f.traffic.prohibitedWrites, []); assert.deepEqual(f.errors, []);
        console.log(`Automation/readiness ${width}px ${theme}: server checklist + rule toggle PASS`);
      } finally { await f.context.close(); }
      rule.isEnabled = false;
    }
    const access = rich.get('/auth/access');
    const fixtures = new Map([...rich, ['/auth/access', { ...access, role:'MANAGER_SALES', permissions:access.permissions.filter(key => key !== 'system.manage') }], ['/crm/automation-rules', rules]]);
    const f = await isolatedContext(browser, 1440, false, false, { fixtures, actor:{ role:'MANAGER_SALES' } });
    try {
      await f.page.goto(origin + '/crm/tasks', { waitUntil:'networkidle' });
      await f.page.getByRole('button', { name:'Автоматизация', exact:true }).click();
      const dialog = f.page.getByRole('dialog', { name:'Шаблоны и напоминания' });
      assert.equal(await dialog.getByRole('button', { name:'Правила', exact:false }).count(), 0);
      assert.equal(f.traffic.mockedReads.filter(endpoint => endpoint === '/crm/automation-rules').length, 0);
      assert.deepEqual(f.traffic.unknownReads, []); assert.deepEqual(f.errors, []);
      console.log('Automation rules remain admin-only and hidden without system.manage PASS');
    } finally { await f.context.close(); }
  } finally { await browser.close(); }
  console.log(`CRM automation/readiness browser PASS. Screenshots: ${output}`);
}
main().catch(error => { console.error(error); process.exitCode = 1; });
