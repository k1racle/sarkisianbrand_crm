/* QNAP connection UI acceptance. All configuration/test/migration HTTP writes are local mocks. */
const { chromium } = require('playwright-core');
const { isolatedContext } = require('./admin-design-mock.cjs');
const { fixtures: rich } = require('./crm-rich-fixtures.cjs');
const { assertWidth, assertTypography } = require('./crm-workspace-smoke.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const origin = new URL(process.env.ADMIN_DESIGN_URL || 'http://127.0.0.1:3001').origin;
const output = path.resolve(__dirname, '../.screenshots/crm-nas-webdav');

async function main() {
  fs.mkdirSync(output, { recursive:true });
  const browser = await chromium.launch(require('./crm-test-browser.cjs'));
  try {
    for (const [width, theme] of [[1440,'light'],[390,'dark']]) {
      const integration = { key:'NAS_WEBDAV', name:'Файлы CRM на QNAP NAS', provider:'QNAP', category:'STORAGE', description:'Синтетическое WebDAV-подключение', isEnabled:true, environment:'TEST', status:'CONFIGURED', fields:[
        { key:'baseUrl', label:'Адрес WebDAV QNAP', type:'url', required:true, value:'https://nas.example.test/webdav' },
        { key:'remotePath', label:'Выделенная папка на NAS', type:'text', required:true, value:'/CRM-Files' },
        { key:'username', label:'Служебный пользователь NAS', type:'text', required:true, value:'crm-service' },
        { key:'password', label:'Пароль служебного пользователя', type:'secret', required:true, configured:true },
      ] };
      const fixtures = new Map([...rich, ['/system-settings/integrations',[integration]], ['/system-settings/integration-operations',{ items:{}, queue:{ connected:true, workerEnabled:true, counts:{} } }], ['/platform-chat/channels',[]]]);
      const f = await isolatedContext(browser, width, false, false, { fixtures, allowFixtureForms:true });
      const calls = [];
      const reply = (route, body) => route.fulfill({ status:200, contentType:'application/json', headers:{ 'Access-Control-Allow-Origin':origin }, body:JSON.stringify(body) });
      await f.context.route('**/api/v1/system-settings/integrations/NAS_WEBDAV', route => { calls.push({ method:route.request().method(), body:route.request().postDataJSON() }); return reply(route, integration); });
      await f.context.route('**/api/v1/crm/drive/nas/test', route => { calls.push({ method:'POST', endpoint:'test' }); integration.status = 'CONNECTED'; integration.lastTestAt = new Date().toISOString(); integration.lastTestMessage = 'QNAP WebDAV доступен'; return reply(route, { success:true, message:'QNAP WebDAV доступен' }); });
      await f.context.route('**/api/v1/crm/drive/nas/migrate', route => { calls.push({ method:'POST', endpoint:'migrate', body:route.request().postDataJSON() }); return reply(route, { processed:2, remaining:0, originalsRetained:true }); });
      try {
        await f.context.addCookies([{ name:'sarkisian-crm-theme', value:theme, url:origin }]);
        await f.page.goto(origin + '/crm/settings/integrations', { waitUntil:'networkidle' });
        await f.page.locator('.integration-card').click();
        const dialog = f.page.getByRole('dialog', { name:'Настройки интеграции' });
        await dialog.getByRole('button', { name:'Проверить подключение', exact:true }).click();
        await dialog.getByRole('button', { name:'Перенести существующие', exact:true }).waitFor();
        assert.match(await dialog.locator('.last-check').textContent(), /QNAP WebDAV доступен/);
        f.page.removeAllListeners('dialog'); f.page.once('dialog', prompt => prompt.accept());
        await dialog.getByRole('button', { name:'Перенести существующие', exact:true }).click();
        await f.page.locator('.integration-toast').filter({ hasText:'Скопировано файлов: 2' }).waitFor();
        assert.equal(calls[0].method, 'PUT');
        assert.equal(calls[1].endpoint, 'test'); assert.equal(calls[2].endpoint, 'migrate');
        assert.deepEqual(calls[2].body, { confirm:true });
        await assertWidth(f.page); await assertTypography(f.page);
        await f.page.screenshot({ path:path.join(output, `${width}-${theme}.png`) });
        assert.deepEqual(f.traffic.prohibitedWrites, []); assert.deepEqual(f.traffic.unknownReads, []); assert.deepEqual(f.errors, []);
        console.log(`NAS WebDAV ${width}px ${theme}: save/test/migrate UI PASS`);
      } finally { await f.context.close(); }
    }
  } finally { await browser.close(); }
  console.log(`CRM NAS browser PASS. Screenshots: ${output}`);
}
main().catch(error => { console.error(error); process.exitCode = 1; });
