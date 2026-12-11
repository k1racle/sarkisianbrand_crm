// Task pipeline editor acceptance. Fixture reads and explicitly mocked writes only.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright-core');
const { isolatedContext } = require('./admin-design-mock.cjs');
const { fixtures: base } = require('./crm-rich-fixtures.cjs');
const origin = new URL(process.env.ADMIN_DESIGN_URL || 'http://127.0.0.1:3001').origin;
const output = path.resolve(__dirname, '../.screenshots/crm-task-pipeline-editor');
async function main() {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch(require('./crm-test-browser.cjs'));
  try {
    for (const width of [390, 1440]) {
      const fixtures = new Map(base), settings = fixtures.get('/crm/task-pipelines');
      const pipelines = settings.pipelines.map(item => ({ ...item }));
      fixtures.set('/crm/tasks', []);
      fixtures.set('/crm/task-pipelines', { ...settings, pipelines, canManage: true });
      const f = await isolatedContext(browser, width, false, false, { fixtures, allowFixtureForms: true }), writes = [], reorders = [];
      const cors = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS' };
      await f.context.route('**/api/v1/crm/task-pipelines**', async route => {
        const req = route.request(), url = new URL(req.url()), reply = (body, status = 200) => route.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
        if (req.method() === 'GET') return url.pathname === '/api/v1/crm/task-pipelines' ? reply({ ...settings, pipelines, canManage: true }) : route.fallback();
        if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        const body = req.postDataJSON();
        if (url.pathname.endsWith('/reorder')) {
          reorders.push(body.pipelineIds); const ordered = body.pipelineIds.map(id => pipelines.find(item => item.id === id)); pipelines.splice(0, pipelines.length, ...ordered);
          return reply({ pipelines, departments: [], canManage: true });
        }
        writes.push(body);
        if (req.method() === 'PATCH' && url.pathname.endsWith('/created-pipeline')) {
          const current = pipelines.find(item => item.id === 'created-pipeline');
          Object.assign(current, body, { version: current.version + 1, stageOrder: Object.keys(body.labels) });
          return reply(current);
        }
        const result = { id: 'created-pipeline', version: 1, ...body, stageOrder: Object.keys(body.labels) };
        pipelines.push(result);
        return reply(result, 201);
      });
      try {
        const p = f.page;
        await p.goto(origin + '/crm/tasks', { waitUntil: 'networkidle' });
        await p.getByRole('button', { name: 'Новая воронка', exact: true }).click();
        const dialog = p.getByRole('dialog', { name: 'Новая воронка задач', exact: true });
        const stages = dialog.locator('.crm-task-pipeline-stage');
        assert.equal(await stages.count(), 0, 'A new pipeline starts without predefined stages');
        assert.equal(await dialog.getByRole('button', { name: 'Сохранить воронку', exact: true }).isDisabled(), true);
        await p.screenshot({ path: path.join(output, `${width}-empty.png`) });
        const add = dialog.getByRole('button', { name: 'Добавить этап', exact: true });
        await add.click(); await add.click();
        assert.equal(await stages.count(), 2);
        assert.equal(await dialog.getByLabel('Тип этапа 1', { exact: true }).inputValue(), 'BACKLOG');
        assert.equal(await dialog.getByLabel('Тип этапа 2', { exact: true }).inputValue(), 'TODO');
        await dialog.getByLabel('Название воронки', { exact: true }).fill('Короткий процесс');
        await dialog.getByLabel('Название этапа 2', { exact: true }).fill('Сделать');
        await dialog.getByRole('button', { name: 'Удалить этап Бэклог', exact: true }).click();
        assert.equal(await stages.count(), 1);
        assert.equal(await dialog.getByLabel('Тип этапа 1', { exact: true }).inputValue(), 'TODO');
        await dialog.getByRole('button', { name: 'Сохранить воронку', exact: true }).click();
        await dialog.waitFor({ state: 'hidden' });
        assert.deepEqual(writes[0].labels, { TODO: 'Сделать' });
        await p.locator('.crm-board-column').first().waitFor({ state: 'attached' });
        assert.equal(await p.locator('.crm-board-column').count(), 1);
        assert.match(await p.locator('.crm-board-column').textContent(), /Сделать/);
        await p.getByRole('button', { name: 'Настроить статусы', exact: true }).click();
        const editor = p.getByRole('dialog', { name: 'Настройки воронки', exact: true });
        for (let index = 1; index < 6; index++) await editor.getByRole('button', { name: 'Добавить этап', exact: true }).click();
        assert.equal(await editor.locator('.crm-task-pipeline-stage').count(), 6);
        assert.equal(await editor.getByRole('button', { name: 'Добавить этап', exact: true }).isDisabled(), true);
        const stageHandle = editor.getByRole('button', { name: 'Переместить этап Сделать', exact: true });
        await stageHandle.click(); assert.equal(await editor.getByLabel('Название этапа 1', { exact: true }).inputValue(), 'Сделать', 'A simple click does not move a stage');
        await stageHandle.hover(); await p.mouse.down(); await p.mouse.move(600, 500, { steps: 6 });
        const lastStage = editor.locator('.crm-task-pipeline-stage').last(); await lastStage.scrollIntoViewIfNeeded();
        const stageBox = await lastStage.boundingBox(); await p.mouse.move(stageBox.x + stageBox.width / 2, stageBox.y + stageBox.height + 8, { steps: 6 }); await p.mouse.up();
        await p.waitForFunction(() => document.querySelector('input[aria-label="Название этапа 6"]')?.value === 'Сделать');
        assert.equal(await editor.getByLabel('Название этапа 6', { exact: true }).inputValue(), 'Сделать');
        await stageHandle.hover(); await p.mouse.down();
        const firstStage = editor.locator('.crm-task-pipeline-stage').first(), firstBox = await firstStage.boundingBox();
        await p.mouse.move(firstBox.x + firstBox.width / 2, firstBox.y + 6, { steps: 8 }); await p.mouse.up();
        await p.waitForFunction(() => document.querySelector('input[aria-label="Название этапа 1"]')?.value === 'Сделать');
        assert.equal(await editor.getByLabel('Название этапа 1', { exact: true }).inputValue(), 'Сделать');
        const pipelineHandle = editor.getByRole('button', { name: 'Переместить воронку Короткий процесс', exact: true });
        await pipelineHandle.hover(); await p.mouse.down();
        const pipelineTarget = editor.locator('.crm-pipeline-order-row').first(), targetBox = await pipelineTarget.boundingBox();
        await p.mouse.move(targetBox.x + targetBox.width / 2, targetBox.y + targetBox.height / 2, { steps: 8 }); await p.mouse.up();
        await p.waitForFunction(() => document.querySelector('select[aria-label="Воронка задач"] option')?.textContent === 'Короткий процесс');
        assert.deepEqual(reorders[0], ['created-pipeline', '00000000-0000-4000-8000-000000000001']);
        await stageHandle.focus(); await stageHandle.press('ArrowDown');
        await editor.getByRole('button', { name: 'Сохранить воронку', exact: true }).click(); await editor.waitFor({ state: 'hidden' });
        await p.getByRole('button', { name: 'Настроить статусы', exact: true }).click();
        assert.equal(await editor.getByLabel('Название этапа 1', { exact: true }).inputValue(), 'Бэклог');
        assert.equal(await editor.getByLabel('Название этапа 2', { exact: true }).inputValue(), 'Сделать');
        await p.reload({ waitUntil: 'networkidle' }); await p.getByRole('button', { name: 'Настроить статусы', exact: true }).click();
        assert.equal(await editor.getByLabel('Название этапа 1', { exact: true }).inputValue(), 'Бэклог', 'Saved stage order survives reload');
        assert.equal(await editor.getByLabel('Название этапа 2', { exact: true }).inputValue(), 'Сделать');
        await p.screenshot({ path: path.join(output, `${width}-six.png`) });
        assert.ok(await editor.evaluate(root => {
          const box = root.getBoundingClientRect();
          return [...root.querySelectorAll('button,input,select')].every(el => {
            const rect = el.getBoundingClientRect();
            return rect.left >= box.left - 1 && rect.right <= box.right + 1;
          });
        }), 'All stage controls fit the editor');
        assert.deepEqual(f.traffic.prohibitedWrites, []);
        assert.deepEqual(f.traffic.externalRequests, []);
        console.log(`CRM task pipeline editor ${width}px: empty start, add/rename/delete/save, six-stage limit PASS`);
      } finally { await f.context.close(); }
    }
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
