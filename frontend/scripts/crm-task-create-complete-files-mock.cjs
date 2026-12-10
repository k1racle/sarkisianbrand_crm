// Create-with-attachments and complete-task acceptance. All writes are synthetic.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright-core');
const { isolatedContext } = require('./admin-design-mock.cjs');
const { fixtures: base, person } = require('./crm-rich-fixtures.cjs');
const origin = new URL(process.env.ADMIN_DESIGN_URL || 'http://127.0.0.1:3001').origin;
const output = path.resolve(__dirname, '../.screenshots/crm-task-create-complete-files');
async function main() {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch(require('./crm-test-browser.cjs'));
  try {
    const fixtures = new Map(base), writes = { creates: 0, uploads: [], complete: null };
    let created = null;
    const f = await isolatedContext(browser, 1440, false, false, { fixtures, allowFixtureForms: true });
    const cors = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS' };
    await f.context.route('**/api/v1/crm/tasks**', async route => {
      const req = route.request(), url = new URL(req.url()), reply = (body, status = 200) => route.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      if (req.method() === 'GET' && created) {
        if (url.pathname === '/api/v1/crm/tasks/new-task') return reply(created);
        if (url.pathname === '/api/v1/crm/tasks') return reply([created]);
        if (url.pathname.endsWith('/history')) return reply({ items: [], more: false });
        if (url.pathname.endsWith('/files')) return reply([]);
      }
      if (req.method() === 'GET') return route.fallback();
      if (url.pathname.endsWith('/files/upload')) {
        const node = { id: 'new-file', name: 'design.psd', mime: 'application/octet-stream', size: 2048, scope: 'TEAM', restricted: true };
        writes.uploads.push(node.name); return reply({ nodeId: node.id, node }, 201);
      }
      if (req.method() === 'POST' && url.pathname === '/api/v1/crm/tasks') {
        const body = req.postDataJSON(); writes.creates++;
        created = { id: 'new-task', title: body.title, status: 'TODO', priority: 'MEDIUM', progress: 0, position: 0, pipelineId: body.pipelineId, assignedToId: body.assignedToId, assignedTo: person, children: [], labels: body.labels || [], comments: [], _count: { comments: 0, children: 0, files: 1 } };
        return reply(created, 201);
      }
      if (req.method() === 'PATCH' && url.pathname === '/api/v1/crm/tasks/new-task') {
        const body = req.postDataJSON(); writes.complete = body;
        Object.assign(created, body, body.status === 'DONE' ? { progress: 100 } : {});
        return reply(created);
      }
      return reply({});
    });
    try {
      const p = f.page;
      await p.goto(origin + '/crm/tasks', { waitUntil: 'networkidle' });
      await p.getByRole('button', { name: 'Новая задача', exact: true }).click();
      const dialog = p.getByRole('dialog', { name: 'Создать задачу', exact: true });
      await dialog.getByLabel('Название', { exact: true }).fill('Подготовить исходники');
      await dialog.getByLabel('Добавить вложения к новой задаче', { exact: true }).setInputFiles([
        { name: 'design.psd', mimeType: 'application/octet-stream', buffer: Buffer.alloc(2048) },
        { name: 'remove.ai', mimeType: 'application/octet-stream', buffer: Buffer.alloc(512) },
      ]);
      await dialog.getByRole('button', { name: 'Убрать файл', exact: true }).last().click();
      assert.equal(await dialog.locator('.crm-create-file').count(), 1);
      await p.screenshot({ path: path.join(output, '1440-create.png') });
      await dialog.getByRole('button', { name: 'Создать задачу', exact: true }).click();
      await dialog.waitFor({ state: 'hidden' });
      assert.equal(writes.creates, 1); assert.deepEqual(writes.uploads, ['design.psd']);
      await p.goto(origin + '/crm/tasks?task=new-task', { waitUntil: 'networkidle' });
      const complete = p.getByRole('button', { name: 'Выполнить задачу', exact: true });
      await complete.waitFor(); await complete.click();
      await p.waitForFunction(() => document.querySelector('.task-card')?.textContent.includes('Подготовить исходники'));
      assert.equal(writes.complete.status, 'DONE');
      assert.equal(await p.getByRole('button', { name: 'Выполнить задачу', exact: true }).count(), 0);
      assert.deepEqual(f.errors, []); assert.deepEqual(f.traffic.prohibitedWrites, []); assert.deepEqual(f.traffic.externalRequests, []);
      console.log('Create with attachments and complete task PASS');
    } finally { await f.context.close(); }
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
