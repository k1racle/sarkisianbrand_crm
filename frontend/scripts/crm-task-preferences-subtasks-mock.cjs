// Task preferences and subtask ordering acceptance. All API writes are fixtures.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright-core');
const { isolatedContext } = require('./admin-design-mock.cjs');
const { fixtures: base, person } = require('./crm-rich-fixtures.cjs');
const origin = new URL(process.env.ADMIN_DESIGN_URL || 'http://127.0.0.1:3001').origin;
const output = path.resolve(__dirname, '../.screenshots/crm-task-preferences-subtasks');
async function main() {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch(require('./crm-test-browser.cjs'));
  try {
    const children = ['Первый шаг', 'Второй шаг', 'Третий шаг'].map((title, index) => ({ id: `child-${index + 1}`, title, status: 'TODO', progress: 0, position: index, assignedToId: person.id, assignedTo: person }));
    const parent = { ...base.get('/crm/tasks')[0], id: 'parent', title: 'Родительская задача', status: 'IN_PROGRESS', children, _count: { comments: 0, children: 3, files: 0 } };
    const fixtures = new Map(base);
    fixtures.set('/crm/tasks', [parent]); fixtures.set('/crm/tasks/parent', parent); fixtures.set('/crm/tasks/parent/history', { items: [], more: false }); fixtures.set('/crm/tasks/parent/files', []);
    const f = await isolatedContext(browser, 1440, false, false, { fixtures, allowFixtureForms: true }), moves = [];
    const cors = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS' };
    await f.context.route('**/api/v1/crm/tasks/*/move', async route => {
      const req = route.request(), body = req.postDataJSON(), id = req.url().split('/tasks/')[1].split('/')[0], index = children.findIndex(item => item.id === id), [moved] = children.splice(index, 1);
      const beforeIndex = body.beforeId ? children.findIndex(item => item.id === body.beforeId) : children.length;
      children.splice(beforeIndex < 0 ? children.length : beforeIndex, 0, moved);
      children.forEach((item, position) => { item.position = position; });
      moves.push({ id, ...body });
      return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify(moved) });
    });
    try {
      const p = f.page;
      await p.goto(origin + '/crm/tasks?task=parent', { waitUntil: 'networkidle' });
      const dialog = p.locator('.crm-detail-card').first();
      await dialog.getByRole('tab', { name: 'Подзадачи', exact: true }).click();
      const handle = p.getByRole('button', { name: 'Переместить подзадачу: Первый шаг', exact: true });
      await handle.hover(); await p.mouse.down(); await p.mouse.move(600, 500, { steps: 8 });
      const dropEnd = p.locator('.crm-subtask-drop-end'); await dropEnd.waitFor();
      const dropBox = await dropEnd.boundingBox(); await p.mouse.move(dropBox.x + dropBox.width / 2, dropBox.y + dropBox.height / 2, { steps: 8 }); await p.mouse.up();
      await p.waitForFunction(() => document.querySelectorAll('.crm-detail-subtask strong')[0]?.textContent === 'Второй шаг');
      assert.deepEqual(await p.locator('.crm-detail-subtask strong').allTextContents(), ['Второй шаг', 'Третий шаг', 'Первый шаг']);
      assert.deepEqual(moves, [{ id: 'child-1', status: 'TODO', beforeId: null }]);
      await p.screenshot({ path: path.join(output, '1440-subtasks.png') });
      await dialog.getByRole('button', { name: 'Закрыть задачу', exact: true }).click();
      await p.getByRole('button', { name: 'Новая задача', exact: true }).click();
      const create = p.getByRole('dialog', { name: 'Создать задачу', exact: true });
      assert.equal(await create.getByLabel('Начало', { exact: true }).getAttribute('type'), 'date');
      assert.equal(await create.getByLabel('Срок', { exact: true }).getAttribute('type'), 'date');
      assert.equal(await create.locator('input[type="datetime-local"]').count(), 0);
      await create.getByRole('button', { name: 'Закрыть создание задачи', exact: true }).click();
      await p.getByLabel('Вид задач', { exact: true }).selectOption('calendar');
      const taskDate = day => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`; };
      await p.getByRole('button', { name: 'Создать задачу на ' + new Date(taskDate(15) + 'T12:00:00').toLocaleDateString('ru-RU'), exact: true }).click();
      assert.equal(await p.getByRole('dialog', { name: 'Создать задачу', exact: true }).getByLabel('Срок', { exact: true }).inputValue(), taskDate(15));
      await p.getByRole('button', { name: 'Закрыть создание задачи', exact: true }).click();
      await p.getByRole('button', { name: 'Выбрать ' + new Date(taskDate(20) + 'T12:00:00').toLocaleDateString('ru-RU'), exact: true }).click();
      await p.getByRole('button', { name: 'Новая задача', exact: true }).click();
      assert.equal(await p.getByRole('dialog', { name: 'Создать задачу', exact: true }).getByLabel('Срок', { exact: true }).inputValue(), taskDate(20));
      await p.getByRole('button', { name: 'Закрыть создание задачи', exact: true }).click();
      const search = p.getByRole('textbox', { name: 'Поиск задач', exact: true });
      await search.fill('Альфа');
      await p.locator('.crm-ops-views').getByRole('button', { name: /Мои задачи/ }).click();
      await p.getByLabel('Вид задач', { exact: true }).selectOption('list');
      await p.locator('.crm-primary-navigation a[href="/crm/customers"]').click();
      await p.waitForURL('**/crm/customers');
      await p.locator('.crm-primary-navigation a[href="/crm/tasks"]').click();
      await p.waitForURL('**/crm/tasks');
      assert.equal(await p.getByRole('textbox', { name: 'Поиск задач', exact: true }).inputValue(), 'Альфа');
      assert.equal(await p.getByLabel('Вид задач', { exact: true }).inputValue(), 'list');
      assert.match(await p.locator('.crm-ops-views [aria-pressed="true"]').textContent(), /Мои задачи/);
      await p.reload({ waitUntil: 'networkidle' });
      assert.equal(await p.getByRole('textbox', { name: 'Поиск задач', exact: true }).inputValue(), 'Альфа');
      assert.equal(await p.getByLabel('Вид задач', { exact: true }).inputValue(), 'list');
      assert.match(await p.locator('.crm-ops-views [aria-pressed="true"]').textContent(), /Мои задачи/);
      assert.deepEqual(f.errors, []); assert.deepEqual(f.traffic.prohibitedWrites, []); assert.deepEqual(f.traffic.externalRequests, []);
      console.log('Task date-only inputs, persistent filters, drag-and-drop subtask order PASS');
    } finally { await f.context.close(); }
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
