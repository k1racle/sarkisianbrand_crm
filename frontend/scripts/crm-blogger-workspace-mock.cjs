/* Blogger workspace acceptance. Every API write is intercepted; no production data or files are used. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { isolatedContext } = require('./admin-design-mock.cjs');
const { fixtures: base } = require('./crm-rich-fixtures.cjs');
const origin = new URL(process.env.ADMIN_DESIGN_URL || 'http://127.0.0.1:3001').origin;
const output = path.resolve(__dirname, '../.screenshots/crm-blogger-workspace');
fs.mkdirSync(output, { recursive: true });
const company = { id: 'entity', legalName: 'ООО «Студия»', entityType: 'LLC', inn: '0000000000', isActive: true };
const person = { id: 'blogger-1', displayName: 'Мария Александрова', code: 'MARIA', kind: 'BLOGGER', status: 'ACTIVE', instagram: '@maria.author', collaborationType: 'UGC_SARKISIAN', user: { email: 'maria@example.invalid', phone: '+70000000000' }, channels: [{ label: '@maria.author', url: 'https://instagram.com/maria.author' }], _count: { clicks: 0, attributions: 0, registrations: 0 }, contentItems: [], shipmentRequests: [] };
const detail = {
  participant: { ...person, userId: 'customer-1', birthDate: '1998-04-12', shippingAddress: 'Москва, Тестовая улица, 1', description: 'UGC-автор', createdAt: '2026-12-01T10:00:00Z' },
  capabilities: { canCreateAct: true, canCreateInvoice: true, requiresVideoSubmission: true }, collaborationLabel: 'UGC для SARKISIAN', collaborationTypes: { UGC_SARKISIAN: 'UGC для SARKISIAN' },
  content: [{ id: 'content-1', title: 'Видеообзор', dueDate: '2026-12-20T00:00:00.000Z', status: 'PENDING', submittedAt: null, publishedUrl: '', movedFromDate: null }],
  documents: [{ id: 'act-1', documentType: 'SERVICE_ACT', title: 'Акт оказанных услуг · 2026-12', fileName: 'act.doc', status: 'DRAFT_LEGAL_REVIEW', createdAt: '2026-12-14T09:00:00Z', entity: company }], attachments: [], tasks: [], requests: [], entities: [company], legalProfile: { fullName: person.displayName }, team: [{ id: 'manager', firstName: 'Менеджер', lastName: '', email: 'manager@example.invalid' }], products: [], shipments: [], comments: [], memoSigner: null,
};
async function main() {
  const browser = await chromium.launch(require('./crm-test-browser.cjs'));
  try {
    for (const width of [1440, 390]) {
      detail.content[0].status = 'PENDING'; detail.content[0].title = 'Видеообзор'; detail.documents[0].status = 'DRAFT_LEGAL_REVIEW'; detail.attachments = [];
      const fixtures = new Map(base), access = fixtures.get('/auth/access');
      fixtures.set('/auth/access', { ...access, permissions: [...new Set([...access.permissions, 'partners.read', 'partners.write'])] });
      fixtures.set('/partners/admin/BLOGGER/overview', { settings: {}, summary: { participants: 1, active: 1, pending: 0, uniqueVisitors: 0, registrations: 0, pendingRegistrations: 0, payoutRequests: 0, totals: [] }, rows: [person], total: 1, page: 1, pages: 1 });
      const f = await isolatedContext(browser, width, false, false, { fixtures, allowFixtureForms: true }), p = f.page;
      const mutations = [];
      await p.route('**/api/v1/partners/admin/**', async route => {
        const req = route.request(), url = new URL(req.url()), endpoint = url.pathname.replace('/api/v1', '');
        const send = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
        if (endpoint === '/partners/admin/workspace/participants/blogger-1' && req.method() === 'GET') return send(detail);
        if (endpoint === '/partners/admin/bloggers/manual' && req.method() === 'POST') {
          const body = req.postDataJSON(); assert.equal(body.displayName, person.displayName); assert.equal(body.instagram, person.instagram); mutations.push(endpoint); return send({ id: person.id, status: 'ACTIVE' });
        }
        if (endpoint === '/partners/admin/workspace/content/content-1' && req.method() === 'PATCH') {
          const body = req.postDataJSON(); Object.assign(detail.content[0], body, { submittedAt: '2026-12-14T10:00:00Z' }); mutations.push(endpoint); return send(detail.content[0]);
        }
        if (endpoint.startsWith('/partners/admin/workspace/participants/blogger-1/attachments/') && req.method() === 'POST') {
          const category = endpoint.split('/').at(-1), file = { id: `file-${detail.attachments.length + 1}`, participantId: person.id, requestId: url.searchParams.get('requestId'), category, fileName: 'signed-contract.pdf', createdByName: 'Менеджер', createdAt: '2026-12-14T10:00:00Z' };
          assert.match(req.postData() || '', /signed-contract\.pdf/); detail.attachments.unshift(file); mutations.push(endpoint); return send(file);
        }
        if (endpoint === '/partners/admin/workspace/documents/act-1/review' && req.method() === 'POST') {
          assert.deepEqual(req.postDataJSON(), { decision: 'APPROVED', note: '' }); detail.documents[0].status = 'APPROVED'; mutations.push(endpoint); return send(detail.documents[0]);
        }
        if (req.method() === 'GET') return route.fallback();
        throw Error(`Unexpected mutation ${req.method()} ${endpoint}`);
      });
      try {
        await p.goto(origin + '/crm/bloggers/overview', { waitUntil: 'networkidle' });
        await p.getByRole('button', { name: 'Добавить автора', exact: true }).click();
        const dialog = p.getByRole('dialog', { name: 'Добавить автора' });
        await dialog.getByLabel('Имя и фамилия').fill(person.displayName);
        await dialog.getByLabel('Email', { exact: true }).fill(person.user.email);
        await dialog.getByLabel('Телефон', { exact: true }).fill(person.user.phone);
        await dialog.getByLabel('Instagram', { exact: true }).fill(person.instagram);
        await dialog.getByLabel('Формат сотрудничества').selectOption('UGC_SARKISIAN');
        if (width === 1440) await p.screenshot({ path: path.join(output, 'manual-create.png'), fullPage: true });
        await dialog.getByRole('button', { name: 'Создать карточку', exact: true }).click();
        await p.locator('.participant-card__grid').waitFor();
        await p.locator('.participant-tab').filter({ hasText: 'Календарь' }).click();
        assert.equal(await p.locator('.participant-calendar__day').count() >= 28, true);
        assert.match(await p.locator('.participant-calendar-progress').innerText(), /декабрь 2026/);
        await p.getByRole('button', { name: 'Следующий месяц', exact: true }).click();
        assert.match(await p.locator('.participant-calendar-progress').innerText(), /январь 2027/);
        assert.equal(await p.locator('.participant-calendar__day').count(), 31);
        await p.getByRole('button', { name: 'Предыдущий месяц', exact: true }).click();
        assert.match(await p.locator('.participant-calendar-progress').innerText(), /декабрь 2026/);
        await p.locator('.participant-calendar__item').click();
        await p.locator('.participant-content-editor').waitFor();
        await p.locator('.participant-content-editor').getByLabel('Название').fill('Видеообзор новой коллекции');
        await p.locator('.participant-content-editor').getByLabel('Статус').selectOption('SUBMITTED');
        if (width === 1440) await p.screenshot({ path: path.join(output, 'calendar-editor.png'), fullPage: true });
        await p.getByRole('button', { name: 'Сохранить', exact: true }).click();
        await p.locator('.participant-calendar__item').filter({ hasText: 'Материал прислан' }).waitFor();
        await p.locator('.participant-tab').filter({ hasText: 'Договоры' }).click();
        const chooser = p.waitForEvent('filechooser');
        await p.getByRole('button', { name: 'Прикрепить подписанный договор', exact: true }).click();
        await (await chooser).setFiles({ name: 'signed-contract.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7\nfixture') });
        await p.getByText('signed-contract.pdf', { exact: true }).waitFor();
        await p.locator('.participant-tab').filter({ hasText: 'Акты и счета' }).click();
        await p.getByRole('button', { name: 'Принять', exact: true }).click();
        await p.getByText('Принят', { exact: true }).waitFor();
        if (width === 1440) await p.screenshot({ path: path.join(output, 'closing-approved.png'), fullPage: true });
        const dimensions = await p.evaluate(() => ({ page: document.documentElement.scrollWidth, viewport: innerWidth }));
        assert.ok(dimensions.page <= dimensions.viewport + 1, 'No horizontal overflow');
        assert.deepEqual(f.errors, []);
        assert.deepEqual(f.traffic.externalRequests, []);
        assert.deepEqual(f.traffic.prohibitedWrites, []);
        assert.deepEqual(mutations, [
          '/partners/admin/bloggers/manual', '/partners/admin/workspace/content/content-1',
          '/partners/admin/workspace/participants/blogger-1/attachments/SIGNED_CONTRACT', '/partners/admin/workspace/documents/act-1/review',
        ]);
        console.log(`PASS blogger workspace ${width}px: manual create, year-safe calendar, signed upload, act approval`);
      } catch (error) {
        await p.screenshot({ path: path.join(output, `${width}-failure.png`), fullPage: true });
        throw error;
      } finally { await f.context.close(); }
    }
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
