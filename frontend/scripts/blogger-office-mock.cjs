/* Blogger office acceptance with synthetic auth, content and document fixtures. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { isolatedContext } = require('./admin-design-mock.cjs');
const origin = new URL(process.env.ADMIN_DESIGN_URL || 'http://127.0.0.1:3001').origin;
const output = path.resolve(__dirname, '../.screenshots/blogger-office');
fs.mkdirSync(output, { recursive: true });
const customer = { id: 'blogger-user', email: 'author@example.invalid', firstName: 'Мария', lastName: 'Александрова', role: 'CUSTOMER_B2C', avatarUrl: null };
const participant = { id: 'blogger-participant', code: 'BLOGGER-QA', kind: 'BLOGGER', status: 'ACTIVE', displayName: 'Мария Александрова', channels: [], rewardPercent: 7, payoutVerified: false };
const initialContent = { id: 'content-1', title: 'Видеообзор коллекции', dueDate: '2026-12-20T00:00:00.000Z', status: 'PENDING', submittedAt: null, publishedUrl: '', movedFromDate: null, platforms: ['INSTAGRAM'] };
const profile = { displayName: participant.displayName, phone: '+79990000000', shippingAddress: 'Тестовый город, улица Примерная, 1', description: 'Автор видеообзоров', canEdit: true, channels: [{ id: 'instagram-1', platform: 'INSTAGRAM', label: 'Instagram', url: 'https://instagram.com/maria', verified: true }, { id: 'youtube-1', platform: 'YOUTUBE', label: 'YouTube', url: 'https://youtube.com/@maria', verified: false }] };
async function main() {
  const browser = await chromium.launch(require('./crm-test-browser.cjs'));
  let cases = 0;
  try {
    for (const width of [1440, 390]) {
      const f = await isolatedContext(browser, width, true, false, { allowFixtureForms: true }), p = f.page;
      const workspace = { content: [{ ...initialContent }], documents: [{ id: 'doc-1', title: 'Договор оказания услуг', fileName: 'contract.doc', status: 'SIGNED', createdAt: '2026-12-01T10:00:00Z', entity: { legalName: 'ООО «Студия»', entityType: 'LLC' } }], attachments: [{ id: 'attachment-1', category: 'SIGNED_CONTRACT', fileName: 'signed-contract.pdf', createdAt: '2026-12-02T10:00:00Z' }], contentComments: [], shipments: [{ id: 'gift-1', createdAt: '2026-12-10T10:00:00Z', order: { orderNumber: 'GIFT-QA-1', status: 'SHIPPED', trackingNumber: 'QA-TRACK-1', items: [{ productName: 'Гель для тестирования', variantName: '15 мл', quantity: 1 }] } }], capabilities: {}, legalProfile: null, entities: [], signingEnabled: false };
      const requests = [];
      await p.route('**/api/v1/**', async route => {
        const req = route.request(), url = new URL(req.url()), endpoint = url.pathname.replace('/api/v1/', '');
        const send = (body, status = 200, headers = {}) => route.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify(body) });
        const authorized = req.headers().authorization === 'Bearer blogger-access';
        requests.push({ endpoint, method: req.method() });
        if (endpoint === 'auth/password-reset/request' && req.method() === 'POST') { assert.equal(req.postDataJSON().email, customer.email); return send({ message: 'Ссылка для восстановления отправлена, если аккаунт существует' }); }
        if (endpoint === 'auth/login' && req.method() === 'POST') { assert.deepEqual(req.postDataJSON(), { email: customer.email, password: 'test-password' }); return send({ accessToken: 'blogger-access', refreshToken: 'blogger-refresh', user: customer }); }
        if (endpoint === 'storefront/cart/bind' && req.method() === 'POST') return send({ items: [] });
        if (endpoint === 'auth/logout' && req.method() === 'POST') return send({ success: true });
        if (!authorized) return send({ message: 'Unauthorized' }, 401);
        if (endpoint === 'auth/me' && req.method() === 'GET') return send(customer);
        if (endpoint === 'partners/me/BLOGGER' && req.method() === 'GET') return send({ participant, settings: {}, summary: {}, rewards: [], payouts: [] });
        if (endpoint === 'partners/documents/BLOGGER' && req.method() === 'GET') return send(workspace);
        if (endpoint === 'partners/me/profile' && req.method() === 'GET') return send(profile);
        if (endpoint === 'partners/me/profile' && req.method() === 'PATCH') { const body = req.postDataJSON(); assert.ok(body.channels.every(channel => !('verified' in channel))); Object.assign(profile, body, { channels: body.channels.map((channel, index) => ({ ...channel, id: `channel-${index}`, label: channel.platform, verified: profile.channels.find(old => old.url === channel.url)?.verified === true })) }); return send(profile); }
        if (endpoint === 'partners/content' && req.method() === 'POST') { const body = req.postDataJSON(); assert.deepEqual(body.platforms, ['INSTAGRAM']); const item = { id: 'content-new', title: body.title, dueDate: `${body.dueDate}T00:00:00.000Z`, status: 'PENDING', submittedAt: null, publishedUrl: '', movedFromDate: null, platforms: body.platforms }; workspace.content.push(item); return send(item, 201); }
        if (endpoint === 'partners/content/content-1/video' && req.method() === 'POST') { assert.match(req.postData() || '', /qa-video\.mp4/); const file = { id: 'video-1', requestId: 'content-1', category: 'UGC_VIDEO', fileName: 'qa-video.mp4', createdAt: new Date().toISOString() }; workspace.attachments.push(file); return send(file, 201); }
        if (endpoint === 'partners/content/content-1/comments' && req.method() === 'POST') { const comment = { id: 'comment-1', actorName: 'Мария Александрова', payload: { contentId: 'content-1', body: req.postDataJSON().body }, createdAt: new Date().toISOString() }; workspace.contentComments.push(comment); return send(comment, 201); }
        if (endpoint === 'partners/content/content-1/submit' && req.method() === 'POST') { assert.equal(req.postDataJSON().publishedUrl, 'https://youtube.com/watch?v=qa-video'); workspace.content[0].status = 'SUBMITTED'; workspace.content[0].publishedUrl = req.postDataJSON().publishedUrl; workspace.content[0].submittedAt = new Date().toISOString(); return send(workspace.content[0]); }
        if (endpoint === 'partners/documents/download/doc-1' && req.method() === 'GET') return route.fulfill({ status: 200, contentType: 'application/msword', body: '<html><body>Fixture contract</body></html>' });
        if (endpoint === 'partners/attachments/attachment-1/download' && req.method() === 'GET') return route.fulfill({ status: 200, contentType: 'application/pdf', body: Buffer.from('%PDF-1.7\nFixture signed contract') });
        return send({ message: `Unexpected ${req.method()} ${endpoint}` }, 404);
      });
      try {
        await p.goto(origin + '/bloggers', { waitUntil: 'networkidle' });
        await p.getByRole('heading', { name: 'Войти в кабинет', exact: true }).waitFor();
        await p.screenshot({ path: path.join(output, `${width}-login.png`), fullPage: true });
        await p.getByRole('button', { name: 'Забыли пароль?', exact: true }).click();
        await p.getByLabel('Email', { exact: true }).fill(customer.email);
        await p.getByRole('button', { name: 'Отправить ссылку', exact: true }).click();
        await p.getByRole('status').filter({ hasText: 'Ссылка для восстановления отправлена' }).waitFor();
        await p.getByRole('button', { name: 'Вернуться ко входу', exact: true }).click();
        await p.getByLabel('Email', { exact: true }).fill(customer.email);
        await p.getByLabel('Пароль', { exact: true }).fill('test-password');
        await p.getByRole('button', { name: 'Войти', exact: true }).click();
        await p.getByRole('heading', { name: `Здравствуйте, ${participant.displayName}`, exact: true }).waitFor();
        await p.locator('.blogger-calendar').waitFor();
        await p.screenshot({ path: path.join(output, `${width}-calendar.png`), fullPage: true });
        await p.getByLabel('Новый материал', { exact: true }).fill('Новый обзор');
        await p.getByLabel('Дата сдачи', { exact: true }).fill('2026-12-30');
        await p.getByRole('button', { name: 'Добавить', exact: true }).click();
        await p.getByRole('status').filter({ hasText: 'Материал добавлен в календарь' }).waitFor();
        assert.equal(workspace.content.length, 2, 'Author can add a calendar item');
        const submit = p.getByRole('button', { name: 'Отправить на проверку', exact: true });
        assert.equal(await submit.isDisabled(), true, 'Submission requires video or a link');
        await p.getByLabel('Ссылка на видео', { exact: true }).fill('https://youtube.com/watch?v=qa-video');
        await p.locator('.blogger-file input').setInputFiles({ name: 'qa-video.mp4', mimeType: 'video/mp4', buffer: Buffer.from([0, 0, 0, 24, 102, 116, 121, 112]) });
        await submit.click();
        await p.getByRole('status').filter({ hasText: 'Материал отправлен менеджеру на проверку' }).waitFor();
        assert.equal(workspace.content[0].status, 'SUBMITTED', 'Author submission is saved');
        await p.getByPlaceholder('Написать менеджеру…').fill('Проверьте, пожалуйста, этот дубль');
        await p.getByRole('button', { name: 'Отправить', exact: true }).click();
        await p.getByText('Проверьте, пожалуйста, этот дубль', { exact: true }).waitFor();
        assert.equal(workspace.contentComments.length, 1, 'Content discussion is saved');
        await p.getByRole('button', { name: /Отправки/ }).click();
        await p.getByText('QA-TRACK-1', { exact: true }).waitFor();
        await p.getByRole('button', { name: 'Профиль', exact: true }).click();
        await p.getByText('Ожидает проверки менеджером', { exact: true }).waitFor();
        await p.getByLabel('О себе', { exact: true }).fill('Обновлённое описание автора');
        await p.screenshot({ path: path.join(output, `${width}-profile.png`), fullPage: true });
        await p.getByRole('button', { name: 'Сохранить данные', exact: true }).click();
        await p.getByRole('status').filter({ hasText: 'Данные сохранены' }).waitFor();
        assert.equal(profile.description, 'Обновлённое описание автора');
        assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, 'No horizontal overflow');
        await p.getByRole('button', { name: /Документы/ }).click();
        await p.getByRole('heading', { name: 'Документы', exact: true }).waitFor();
        assert.equal(await p.locator('.blogger-document').count(), 2, 'Generated and uploaded documents are listed');
        await p.screenshot({ path: path.join(output, `${width}-documents.png`), fullPage: true });
        let downloadEvent = p.waitForEvent('download');
        await p.getByRole('button', { name: 'Скачать .doc', exact: true }).click();
        const generated = await downloadEvent;
        assert.equal(generated.suggestedFilename(), 'contract.doc');
        downloadEvent = p.waitForEvent('download');
        await p.getByRole('button', { name: 'Скачать', exact: true }).click();
        const attachment = await downloadEvent;
        assert.equal(attachment.suggestedFilename(), 'signed-contract.pdf');
        await p.getByRole('button', { name: 'Выйти из кабинета', exact: true }).click();
        await p.getByRole('heading', { name: 'Войти в кабинет', exact: true }).waitFor();
        assert.equal(requests.filter(item => item.endpoint.startsWith('partners/admin')).length, 0, 'Blogger office never calls admin APIs');
        for (const name of ['unknownReads', 'prohibitedWrites', 'externalRequests', 'credentialLeaks']) assert.deepEqual(f.traffic[name], [], name);
        assert.deepEqual(f.errors, []);
        console.log(`PASS blogger office ${width}px: reset, login, content create/submit, generated and private attachment downloads, logout`);
        cases++;
      } catch (error) {
        await p.screenshot({ path: path.join(output, `${width}-failure.png`), fullPage: true });
        throw error;
      } finally { await f.context.close(); }
    }
  } finally { await browser.close(); }
  console.log(`PASS ${cases}/2 blogger office variants`);
}
main().catch(error => { console.error(error); process.exitCode = 1; });
