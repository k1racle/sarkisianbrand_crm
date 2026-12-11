// Publication brands/platforms, current assignee, menu collapse and arbitrary attachments.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright-core');
const { isolatedContext } = require('./admin-design-mock.cjs');
const { fixtures: base, person } = require('./crm-rich-fixtures.cjs');
const origin = new URL(process.env.ADMIN_DESIGN_URL || 'http://127.0.0.1:3001').origin;
const output = path.resolve(__dirname, '../.screenshots/crm-publication-preferences');
async function main() {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch(require('./crm-test-browser.cjs'));
  try {
    const other = { id: 'first-admin', firstName: 'Администратор', lastName: 'Первый', email: 'first@example.invalid' };
    const fixtures = new Map(base), writes = [];
    let createdRow = null;
    fixtures.set('/crm/content-plan/team', [other, person]); fixtures.set('/crm/team', [other, person]);
    const f = await isolatedContext(browser, 1440, false, false, { fixtures, allowFixtureForms: true });
    const cors = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS' };
    await f.context.route('**/api/v1/crm/content-plan**', async route => {
      const req = route.request(), url = new URL(req.url()), reply = (body, status = 200) => route.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
      if (req.method() === 'GET' && createdRow) {
        if (url.pathname.endsWith('/comments') || url.pathname.endsWith('/files')) return reply([]);
        if (url.pathname.endsWith('/created-publication')) return reply(createdRow);
        if (url.pathname === '/api/v1/crm/content-plan') return reply({ items: [createdRow], total: 1 });
      }
      if (req.method() === 'GET' || req.method() === 'OPTIONS') return req.method() === 'OPTIONS' ? route.fulfill({ status: 204, headers: cors }) : route.fallback();
      if (url.pathname.endsWith('/files/upload')) {
        const node = { id: 'psd-node', name: 'design.psd', mime: 'application/octet-stream', size: 1024, scope: 'TEAM', restricted: true };
        return reply({ nodeId: node.id, node }, 201);
      }
      if (req.method() === 'POST' && url.pathname === '/api/v1/crm/content-plan') {
        const body = req.postDataJSON(); writes.push(body);
        createdRow = { id: 'created-publication', taskId: 'created-task', ideaId: 'created-idea', version: 1, status: 'IDEA', platform: body.platforms[0], platforms: body.platforms, brand: body.brand, format: body.format, campaign: body.campaign || '', brief: body.brief || '', script: body.script || '', caption: body.caption || '', cta: body.cta || '', timezone: body.timezone, scheduledAt: body.scheduledAt || null, publishedUrl: '', approvedAt: null, archivedAt: null, task: { id: 'created-task', title: body.title, status: 'TODO', progress: 0, dueDate: body.scheduledAt || null, assignedToId: body.assignedToId, assignedTo: person, _count: { comments: 0, files: 0, children: 0 } } };
        return reply(createdRow, 201);
      }
      return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '{}' });
    });
    try {
      const p = f.page;
      await p.goto(origin + '/crm/content-plan', { waitUntil: 'networkidle' });
      const collapse = p.locator('.crm-navigation-collapse');
      await collapse.click();
      assert.equal(await p.locator('.crm-workspace-navigation').isVisible(), false);
      assert.equal(await collapse.isVisible(), true);
      assert.match(await collapse.textContent(), /Показать разделы/);
      assert.ok(await collapse.evaluate(el => { const style = getComputedStyle(el); return parseFloat(style.borderTopWidth) >= 1 && style.backgroundColor !== 'rgba(0, 0, 0, 0)' && style.borderTopColor !== 'rgba(0, 0, 0, 0)'; }), 'Collapsed-menu control remains visible');
      await collapse.click();
      await p.getByRole('button', { name: 'Новая публикация', exact: true }).click();
      const editor = p.getByRole('dialog', { name: 'Карточка публикации', exact: true });
      assert.equal(await editor.getByLabel('Ответственный', { exact: true }).inputValue(), person.id);
      assert.equal(await editor.getByText('Время выше относится к этому поясу', { exact: true }).count(), 0);
      await editor.getByLabel('Тема публикации', { exact: true }).fill('Запуск коллекции');
      await editor.getByLabel('Бренд', { exact: true }).fill('SARKISIAN');
      await editor.getByLabel('ВКонтакте', { exact: true }).check();
      await editor.getByLabel('Новая площадка', { exact: true }).fill('Facebook');
      await editor.getByRole('button', { name: 'Добавить', exact: true }).click();
      assert.equal(await editor.getByLabel('Facebook', { exact: true }).isChecked(), true);
      await editor.getByRole('button', { name: 'Удалить площадку Facebook', exact: true }).click();
      assert.equal(await editor.getByLabel('Facebook', { exact: true }).count(), 0);
      await editor.getByLabel('Новая площадка', { exact: true }).fill('Facebook');
      await editor.getByRole('button', { name: 'Добавить', exact: true }).click();
      await p.setViewportSize({ width: 390, height: 844 });
      await p.screenshot({ path: path.join(output, '390-editor.png') });
      assert.ok(await editor.evaluate(root => root.scrollWidth <= root.clientWidth + 1));
      await p.setViewportSize({ width: 1440, height: 960 });
      await editor.getByRole('button', { name: 'Сохранить', exact: true }).click();
      await p.waitForFunction(() => document.querySelector('.crm-content-editor h2')?.textContent === 'Публикация');
      assert.deepEqual(writes[0].platforms, ['INSTAGRAM', 'VK', 'Facebook']);
      assert.equal(writes[0].brand, 'SARKISIAN'); assert.equal(writes[0].assignedToId, person.id);
      await editor.getByRole('button', { name: 'Загрузить', exact: true }).click();
      await editor.getByLabel('Выбрать вложения к карточке', { exact: true }).setInputFiles({ name: 'design.psd', mimeType: 'application/octet-stream', buffer: Buffer.alloc(1024) });
      await editor.getByText(/design\.psd/).waitFor();
      await editor.getByRole('button', { name: 'Закрыть публикацию', exact: true }).click();
      await p.goto(origin + '/crm/tasks', { waitUntil: 'networkidle' });
      await p.getByRole('button', { name: 'Новая задача', exact: true }).click();
      assert.equal(await p.getByRole('dialog', { name: 'Создать задачу', exact: true }).getByLabel('Ответственный', { exact: true }).inputValue(), person.id);
      assert.deepEqual(f.errors, []); assert.deepEqual(f.traffic.prohibitedWrites, []); assert.deepEqual(f.traffic.externalRequests, []);
      console.log('Publication brand/multi-platforms, current assignee, PSD upload and pinned menu collapse PASS');
    } finally { await f.context.close(); }
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
