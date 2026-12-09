/* Synthetic 2FA acceptance. All API writes are intercepted locally; no accounts, tokens or DB changes. */
const { chromium } = require('playwright-core');
const { isolatedContext } = require('./admin-design-mock.cjs');
const { fixtures: rich } = require('./crm-rich-fixtures.cjs');
const { assertWidth, assertTypography } = require('./crm-workspace-smoke.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const origin = new URL(process.env.ADMIN_DESIGN_URL || 'http://127.0.0.1:3001').origin;
const output = path.resolve(__dirname, '../.screenshots/crm-two-factor');
const secret = 'JBSWY3DPEHPK3PXPFBSA5LKNV4UQ5SKM';
const recoveryCodes = ['ABC234DEFG','BCD345EFGH','CDE456FGHJ','DEF567GHJK','EFG678HJKL','FGH789JKLM','GHJ892KLMN','HJK923LMNP'];
const json = (route, body) => route.fulfill({ status:200, contentType:'application/json', headers:{ 'Access-Control-Allow-Origin':origin }, body:JSON.stringify(body) });

async function profileScenario(browser, width, theme) {
  const profile = { id:'mock-admin', email:'admin-design@example.invalid', firstName:'Дизайн', lastName:'Проверка', role:'ADMIN', isActive:true, forcePasswordChange:false, twoFactorEnabled:false, sessions:[], notificationPreferences:{ email:true, push:true, chat:true } };
  const fixtures = new Map([...rich, ['/auth/profile', profile], ['/platform-chat/channels', []]]);
  const f = await isolatedContext(browser, width, false, false, { fixtures, allowFixtureForms:true });
  const writes = [];
  await f.context.route('**/api/v1/auth/profile/two-factor/setup', route => {
    writes.push('setup');
    return json(route, { secret, otpauthUrl:`otpauth://totp/SARKISIAN?secret=${secret}&issuer=SARKISIAN`, issuer:'SARKISIAN CRM', account:profile.email });
  });
  await f.context.route('**/api/v1/auth/profile/two-factor/enable', route => {
    const body = route.request().postDataJSON(); writes.push(body);
    profile.twoFactorEnabled = true;
    return json(route, { enabled:true, recoveryCodes });
  });
  try {
    await f.context.addCookies([{ name:'sarkisian-crm-theme', value:theme, url:origin }]);
    await f.page.goto(origin + '/crm/', { waitUntil:'networkidle' });
    if (width < 1024) await f.page.getByRole('button', { name:'Открыть разделы CRM', exact:true }).click();
    await f.page.locator('.crm-sidebar-profile').click();
    const dialog = f.page.getByRole('dialog', { name:'Профиль пользователя' });
    await dialog.getByRole('tab', { name:'Безопасность', exact:true }).click();
    await dialog.getByRole('button', { name:'Настроить двухфакторную защиту' }).click();
    await dialog.locator('.two-factor-secret code').filter({ hasText:secret }).waitFor();
    assert.equal(await dialog.getByRole('link', { name:'Открыть authenticator-приложение' }).getAttribute('href'), `otpauth://totp/SARKISIAN?secret=${secret}&issuer=SARKISIAN`);
    await dialog.getByLabel('Код из приложения').fill('123456');
    await dialog.getByRole('button', { name:'Включить защиту', exact:true }).click();
    await dialog.locator('.two-factor-recovery').waitFor();
    assert.deepEqual(writes, ['setup', { code:'123456' }]);
    assert.equal(await dialog.locator('.two-factor-recovery code').count(), 8);
    assert.match(await dialog.textContent(), /Защита включена/);
    await assertWidth(f.page); await assertTypography(f.page);
    await f.page.screenshot({ path:path.join(output, `profile-${width}-${theme}.png`) });
    assert.deepEqual(f.traffic.prohibitedWrites, []); assert.deepEqual(f.traffic.unknownReads, []); assert.deepEqual(f.errors, []);
  } finally { await f.context.close(); }
}

async function loginScenario(browser, width, theme) {
  const f = await isolatedContext(browser, width, false, false, { fixtures:new Map([...rich, ['/platform-chat/channels', []]]), allowFixtureForms:true });
  const writes = [];
  await f.context.addInitScript(() => {
    localStorage.removeItem('sarkisian-workspace-token'); localStorage.removeItem('sarkisian-workspace-refresh'); localStorage.removeItem('sarkisian-workspace-user');
  });
  await f.context.route('**/api/v1/auth/login', route => { writes.push(route.request().postDataJSON()); return json(route, { requiresTwoFactor:true, challengeToken:'synthetic-challenge' }); });
  await f.context.route('**/api/v1/auth/login/two-factor', route => {
    writes.push(route.request().postDataJSON());
    return json(route, { accessToken:'mock-admin-design-not-a-valid-jwt', refreshToken:'synthetic-refresh', user:{ id:'mock-admin', email:'admin-design@example.invalid', firstName:'Дизайн', lastName:'Проверка', role:'ADMIN', isActive:true, twoFactorEnabled:true } });
  });
  try {
    await f.context.addCookies([{ name:'sarkisian-crm-theme', value:theme, url:origin }]);
    await f.page.goto(origin + '/crm/login', { waitUntil:'networkidle' });
    await f.page.getByLabel('Рабочая почта').fill('employee@example.test');
    await f.page.getByLabel('Пароль', { exact:true }).fill('synthetic-password');
    await f.page.getByRole('button', { name:'Войти в CRM', exact:true }).click();
    await f.page.getByLabel('Код из приложения', { exact:true }).waitFor();
    assert.equal(await f.page.evaluate(() => localStorage.getItem('sarkisian-workspace-token')), null);
    assert.equal(new URL(f.page.url()).pathname, '/crm/login');
    await f.page.screenshot({ path:path.join(output, `login-${width}-${theme}.png`) });
    await f.page.getByLabel('Код из приложения', { exact:true }).fill('123456');
    await f.page.getByRole('button', { name:'Подтвердить вход', exact:true }).click();
    await f.page.waitForURL(url => url.pathname === '/crm/');
    assert.deepEqual(writes, [
      { email:'employee@example.test', password:'synthetic-password' },
      { challengeToken:'synthetic-challenge', code:'123456' },
    ]);
    assert.equal(await f.page.evaluate(() => localStorage.getItem('sarkisian-workspace-token')), 'mock-admin-design-not-a-valid-jwt');
    assert.deepEqual(f.traffic.prohibitedWrites, []); assert.deepEqual(f.traffic.unknownReads, []); assert.deepEqual(f.errors, []);
  } finally { await f.context.close(); }
}

async function main() {
  fs.mkdirSync(output, { recursive:true });
  const browser = await chromium.launch(require('./crm-test-browser.cjs'));
  try {
    for (const [width, theme] of [[1440,'light'],[1440,'dark'],[390,'light'],[390,'dark']]) {
      await profileScenario(browser, width, theme); await loginScenario(browser, width, theme);
      console.log(`Two-factor ${width}px ${theme}: profile setup/recovery + login challenge PASS`);
    }
  } finally { await browser.close(); }
  console.log(`CRM two-factor browser PASS. Screenshots: ${output}`);
}
main().catch(error => { console.error(error); process.exitCode = 1; });
