/* CRM design flow acceptance. All APIs are intercepted with synthetic fixtures.
 * No real credentials, database writes, SMS, mail, shipping or 1C calls.
 * ADMIN_DESIGN_URL can select an already running loopback frontend. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { isolatedContext } = require('./admin-design-mock.cjs');
const { fixtures: base } = require('./crm-rich-fixtures.cjs');
const origin = new URL(process.env.ADMIN_DESIGN_URL || 'http://127.0.0.1:3001').origin;
const output = path.resolve(__dirname, '../.screenshots/crm-partner-design');
fs.mkdirSync(output, { recursive: true });
const company = { id: 'design-entity', entityType: 'LLC', legalName: 'ООО «Студия»', inn: '0000000000', kpp: '000000000', ogrn: '0000000000000', address: 'Тестовый город, улица Примерная, 1', signerName: 'Анна Иванова', signerBasis: 'Устав', isActive: true };
const person = { id: 'design-partner', displayName: 'Мария Александрова', code: 'MARIA', kind: 'BLOGGER', taxStatus: 'SELF_EMPLOYED', user: { email: 'maria@example.invalid' } };
const product = { id: 'design-variant', productName: 'Гель моделирующий камуфлирующий № 201', variantName: '30 мл', sku: 'QA-201', availabilityStatus: 'CURRENT', available: 12 };
const template = { id: 'design-template', templateKey: 'service', documentType: 'SERVICE_AGREEMENT', title: 'Договор оказания информационных услуг', version: 2, audience: 'ALL', taxStatus: 'ALL', entityType: 'ALL', isActive: true, bodyHtml: '<p>Заказчик: {{company_name}}. Исполнитель: {{partner_name}}.</p><p>Вознаграждение: {{reward_terms}}.</p>' };
const settings = { pepEnabled: false, providerKey: 'SMS_AERO', codeTtlSeconds: 300, maxAttempts: 5, resendCooldownSeconds: 60, consentRequired: true, eligibleDocumentTypes: ['SERVICE_AGREEMENT','SERVICE_ACT'] };
function shipment(id, number) { return { id, createdAt: '2026-10-20T12:00:00Z', participant: person, order: { id: 'order-'+id, orderNumber: number, status: 'ASSEMBLING', buyerName: 'Мария Александрова', isSynced1C: false, items: [{ id: 'line-'+id, productName: product.productName, variantName: product.variantName, quantity: 2 }] } }; }
const ticket = { id: 'design-ticket', number: 'HD-2026-001', subject: 'Обновить реквизиты компании в документах', description: 'В новых документах нужно использовать актуальный адрес.', source: 'B2B', priority: 'MEDIUM', status: 'OPEN', requesterName: 'Мария Александрова', requesterEmail: 'maria@example.invalid', queue: 'Первая линия', createdAt: '2026-10-25T10:00:00Z', resolutionDueAt: '2099-01-01T00:00:00Z', canWrite: true, comments: [] };
async function checkLayout(page, label) {
  const measures = await page.evaluate(() => ({ body: document.documentElement.scrollWidth, viewport: innerWidth }));
  assert.ok(measures.body <= measures.viewport + 1, label + ': page must not overflow horizontally');
}
async function presentationTop(page) {
  // Capture the page at its natural starting position, after interaction assertions.
  // Do not remove focus indicators/skip links with CSS or change product elements.
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => { if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); window.scrollTo({top:0,left:0,behavior:'instant'}); });
  await page.waitForFunction(() => window.scrollY === 0);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}
async function main() {
  const browser = await chromium.launch(require('./crm-test-browser.cjs'));
  let cases = 0;
  try {
    for (const width of [1440,390,320]) for (const dark of [false,true]) {
      const fixtures = new Map(base), access = fixtures.get('/auth/access');
      fixtures.set('/auth/access', { ...access, permissions: [...new Set([...access.permissions, 'partners.read','partners.write','partners.payouts','leadership.read','helpdesk.read','helpdesk.write'])] });
      fixtures.set('/partners/admin/documents/participants',[person]);
      fixtures.set('/partners/admin/legal-entities',[company]);
      fixtures.set('/partners/admin/BLOGGER/participants',{...base.get('/partners/admin/BLOGGER/participants'),rows:[{...person,user:{...person.user},status:'ACTIVE',payoutVerified:true,rewardPercent:7,channels:[{label:'Канал партнёра',url:'https://example.invalid/channel'}],_count:{clicks:23,attributions:8,registrations:1}}],total:1});
      fixtures.set('/partners/admin/BLOGGER/overview',{...base.get('/partners/admin/BLOGGER/overview'),rows:[{...person,user:{...person.user},status:'ACTIVE',payoutVerified:true,rewardPercent:7,channels:[{label:'Канал партнёра',url:'https://example.invalid/channel'}],_count:{clicks:23,attributions:8,registrations:1}}],total:1,summary:{participants:1,active:1,pending:0,uniqueVisitors:23,registrations:1,pendingRegistrations:1,payoutRequests:1,totals:[{unit:'RUB',status:'APPROVED',_sum:{amount:5000}},{unit:'RUB',status:'PENDING',_sum:{amount:1200}},{unit:'BONUS',status:'APPROVED',_sum:{amount:40}},{unit:'BONUS',status:'PENDING',_sum:{amount:10}}]}});
      fixtures.set('/partners/admin/BLOGGER/rewards',{...base.get('/partners/admin/BLOGGER/rewards'),rows:[{id:'reward-design',participant:person,amount:500,unit:'RUB',status:'APPROVED',order:{orderNumber:'SB-2026-008'},readyAt:'2026-10-25T10:00:00Z'}],total:1});
      fixtures.set('/helpdesk/tickets',[ticket]);
      fixtures.set('/helpdesk/agents',[]);
      fixtures.set('/helpdesk/dashboard',{ total:1,new:0,inWork:1,waiting:0,overdue:0 });
      fixtures.set('/leadership/overview',{ access:{sales:true,customers:true,inventory:true,crm:true,helpdesk:true},sales:{revenue:284000,orders:84,averageOrder:3381,previousRevenue:240000,growth:18.3},customers:{total:328,new:42},operations:{lowStock:4,helpdeskOverdue:0,helpdeskOpen:8,activeTasks:17,openLeads:12},channels:[{channel:'WEB',orders:60,revenue:210000},{channel:'B2B',orders:24,revenue:74000}] });
      const f = await isolatedContext(browser,width,false,false,{ fixtures,allowFixtureForms:true }), p = f.page;
      const requests=[];
      let templates=[{...template}], shipments=[shipment('gift-first','GIFT-2026-001')];
      const detail={participant:{...person,status:'ACTIVE',userId:'design-user',user:{email:person.user.email,phone:'+70000000000',avatarUrl:null},channels:[{label:'Instagram',url:'https://example.invalid/channel'}],description:'Тестовый профиль',collaborationType:'UGC_SARKISIAN',nickname:'maria-author',telegram:'@maria_tg',instagram:'@maria.author',birthDate:null,shippingAddress:'Тестовый город, улица Примерная, 1',createdAt:'2026-10-01T10:00:00Z'},capabilities:{canCreateAct:true,canCreateInvoice:true,requiresVideoSubmission:true},collaborationLabel:'UGC для SARKISIAN',collaborationTypes:{UGC_SARKISIAN:'UGC для SARKISIAN'},content:[{id:'content-design',title:'Видеообзор',dueDate:'2026-12-20T00:00:00.000Z',status:'PENDING',submittedAt:null,publishedUrl:'',movedFromDate:null}],documents:[],tasks:[],requests:[],entities:[company],legalProfile:{fullName:'Мария Александрова'},team:[{id:'vladimir',firstName:'Владимир',lastName:'',email:'vladimir@example.invalid'}],products:[product],shipments,comments:[],rewards:[{id:'reward-design',amount:'1250.50',unit:'RUB',status:'APPROVED',createdAt:'2026-12-01T10:00:00Z',order:{orderNumber:'SB-TEST-001'}}],payouts:[],payment:{earned:5000,pending:1250.5,reserved:1250,payable:3750},memoSigner:{id:'vladimir',name:'Владимир'}};
      await f.context.route('**/api/v1/auth/avatar/design-user*',route=>route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="104" height="104"><rect width="104" height="104" rx="22" fill="#376fe5"/><text x="24" y="62" fill="white" font-size="34">MA</text></svg>'}));
      await p.route('**/api/v1/partners/admin/**', async route => {
        const req=route.request(), url=new URL(req.url()), endpoint=url.pathname.replace('/api/v1','');
        const send=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
        if (endpoint==='/partners/admin/documents/workspace') return send({ templates,settings,entities:[company],smsIntegration:{configured:false,isEnabled:false} });
        if (endpoint==='/partners/admin/gifts' && req.method()==='GET') return send({ participants:[person],products:[product],shipments });
        if (endpoint==='/partners/admin/workspace/participants/design-partner' && req.method()==='GET') return send(detail);
        if (endpoint==='/partners/admin/workspace/participants/design-partner/avatar' && req.method()==='POST') { assert.match(req.postData()||'',/avatar\.png/);detail.participant.user.avatarUrl='/api/v1/auth/avatar/design-user?v=fixture';requests.push({endpoint,body:'avatar-upload'});return send({avatarUrl:detail.participant.user.avatarUrl}); }
        if (endpoint==='/partners/admin/workspace/participants/design-partner/avatar' && req.method()==='DELETE') { detail.participant.user.avatarUrl=null;requests.push({endpoint,body:'avatar-remove'});return send({removed:true}); }
        if (endpoint==='/partners/admin/workspace/participants/design-partner/password' && req.method()==='PATCH') { assert.deepEqual(req.postDataJSON(),{password:'NewPassword123'});requests.push({endpoint,body:'password-update'});return send({updated:true}); }
        if (endpoint==='/partners/admin/workspace/memos/memo-design/print' && req.method()==='GET') return route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:'<!doctype html><html lang="ru"><head><title>СЗ-20261213-TEST</title></head><body><h1>Служебная записка СЗ-20261213-TEST</h1><p>Ожидает подписи Владимира</p></body></html>'});
        if (endpoint==='/partners/admin/workspace/common-tasks') { const body=req.postDataJSON();requests.push({endpoint,body});return send({id:'common-task',...body}); }
        if (req.method()==='GET') return route.fallback();
        requests.push({endpoint,body:req.postDataJSON()});
        if (endpoint==='/partners/admin/documents/templates') { const b=req.postDataJSON(); assert.ok(b.bodyHtml.includes('{{partner_name}}')); assert.equal(b.bodyText,undefined);templates.push({...template,...b,id:'template-new',version:3});return send(templates.at(-1)); }
        if (endpoint==='/partners/admin/documents/generate') { assert.deepEqual(req.postDataJSON(),{participantId:person.id,entityId:company.id});return send([{id:'doc-ready',title:template.title,documentType:'SERVICE_AGREEMENT',templateVersion:3,fileName:'contract.doc'}]); }
        if (endpoint==='/partners/admin/documents/settings') { assert.equal(req.postDataJSON().pepEnabled,false);return send(req.postDataJSON()); }
        if (endpoint==='/partners/admin/workspace/participants/design-partner/memos') { const b=req.postDataJSON();assert.deepEqual(b.items,[{variantId:product.id,quantity:1}]);assert.match(b.requestKey,/^[0-9a-f-]{36}$/);const memo={id:'memo-design',requestKey:b.requestKey,title:b.title,memoNumber:'СЗ-20261213-TEST',status:'PENDING_SIGNATURE',createdAt:new Date().toISOString(),order:null};detail.requests.unshift(memo);return send({...memo,signer:detail.memoSigner}); }
        throw Error('Unexpected partner mutation '+endpoint);
      });
      await f.context.addCookies([{name:'sarkisian-crm-theme',value:dark?'dark':'light',url:origin}]);
      const shot=async name=>{await presentationTop(p);await checkLayout(p,name);await p.screenshot({path:path.join(output,`${width}-${dark?'dark':'light'}-${name}.png`),fullPage:true});};
      try {
        await f.context.grantPermissions(['clipboard-read','clipboard-write'],{origin});
        await p.goto(origin+'/crm/bloggers/participants',{waitUntil:'networkidle'});
        await p.getByRole('heading',{name:'Блогеры',exact:true}).waitFor();
        assert.equal(await p.locator('.partner-onboarding-help').count(),0,'Author help hint is removed');
        await p.getByRole('button',{name:'Общая задача',exact:true}).click();
        const commonDialog=p.getByRole('dialog');await commonDialog.getByLabel('Название задачи',{exact:true}).fill('Запросить акты');await commonDialog.getByLabel('Дата',{exact:true}).fill('2026-12-30');await commonDialog.getByRole('button',{name:'Подтвердить',exact:true}).click();
        await p.getByRole('status').filter({hasText:'Общая задача создана'}).waitFor();
        await p.getByRole('button',{name:'Открыть',exact:true}).click();
        await p.locator('.participant-card__grid').waitFor();
        assert.equal(await p.locator('.participant-card__identity h2').innerText(),'Мария Александрова','Blogger list opens the participant workspace');
        await p.getByLabel('Оплата',{exact:true}).waitFor();assert.ok((await p.locator('.participant-payment__available').innerText()).replace(/\s/g,'').includes('3750'));
        await p.getByRole('button',{name:'Ссылка для блогера',exact:true}).click();
        assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),origin+'/bloggers','Manager can copy the lightweight blogger office link');
        await p.getByRole('link',{name:'Telegram · @maria_tg',exact:true}).waitFor();await p.getByRole('link',{name:'Instagram · @maria.author',exact:true}).waitFor();
        assert.equal(await p.locator('.participant-profile__heading .crm-badge').count(),0,'Profile status badge is removed');
        assert.equal(await p.locator('.participant-process').count(),0,'Informational shipment block is removed');
        assert.ok(await p.locator('.participant-payment').evaluate(el=>el===el.parentElement?.lastElementChild),'Payment is the last overview block');
        if(width>1320){const positions=await p.evaluate(()=>({side:getComputedStyle(document.querySelector('.participant-side')).position,profile:getComputedStyle(document.querySelector('.participant-profile')).position,sideTop:getComputedStyle(document.querySelector('.participant-side')).top,profileTop:getComputedStyle(document.querySelector('.participant-profile')).top}));assert.deepEqual(positions,{side:'sticky',profile:'sticky',sideTop:'96px',profileTop:'96px'},'Both side panels stay pinned together');}
        for(const copy of await p.locator('.participant-summary__copy').all())assert.equal(await copy.evaluate(el=>getComputedStyle(el).textAlign),'left','Summary actions are left aligned');
        assert.equal(Math.round(await p.locator('.participant-profile__avatar').evaluate(el=>el.getBoundingClientRect().width)),104,'Participant avatar has a large click target');
        await p.locator('.participant-profile__avatar-block input[type=file]').setInputFiles({name:'avatar.png',mimeType:'image/png',buffer:Buffer.from([137,80,78,71,13,10,26,10,1,2,3])});
        await p.getByRole('status').filter({hasText:'Фотография обновлена'}).waitFor();
        await p.waitForFunction(()=>{const img=document.querySelector('.participant-profile__avatar img');return img&&img.complete&&img.naturalWidth>0;});
        await shot('participant-avatar');
        await p.getByRole('button',{name:'Удалить',exact:true}).click();
        await p.getByRole('status').filter({hasText:'Фотография удалена'}).waitFor();
        await p.locator('.participant-profile__avatar img').waitFor({state:'detached'});
        assert.equal(await p.locator('.participant-activity').count(),1,'Comments and tasks share one activity panel');
        for(const label of await p.locator('.participant-activity__tab>span').all()){
          const metrics=await label.evaluate(el=>{const button=el.closest('button'),style=getComputedStyle(el),buttonStyle=getComputedStyle(button);return{text:el.textContent,scrollWidth:el.scrollWidth,clientWidth:el.clientWidth,buttonWidth:button.getBoundingClientRect().width,buttonPadding:buttonStyle.padding,font:style.font,gap:buttonStyle.gap};});
          assert.ok(await label.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Activity tab labels are not truncated: '+JSON.stringify(metrics));
        }
        assert.equal(await p.locator('#participant-profile-details').isVisible(),false,'Profile details start collapsed');
        await p.getByRole('button',{name:'Показать данные профиля',exact:true}).click();
        await p.locator('#participant-profile-details').waitFor({state:'visible'});
        await p.locator('.participant-profile').evaluate(el=>el.scrollTop=el.scrollHeight);await p.locator('.participant-card-dialog').evaluate(el=>el.scrollTop=el.scrollHeight);
        await p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        await p.screenshot({path:path.join(output,`${width}-${dark?'dark':'light'}-participant-access-bottom.png`),fullPage:false});
        await p.locator('.participant-profile').evaluate(el=>el.scrollTop=0);await p.locator('.participant-card-dialog').evaluate(el=>el.scrollTop=0);
        assert.equal(await p.getByLabel('Никнейм',{exact:true}).inputValue(),'maria-author');
        await p.getByLabel('Новый пароль',{exact:true}).fill('NewPassword123');
        await p.getByLabel('Повторите пароль',{exact:true}).fill('NewPassword123');
        await p.getByRole('button',{name:'Сохранить новый пароль',exact:true}).click();
        await p.getByRole('status').filter({hasText:'Новый пароль сохранён'}).waitFor();
        assert.equal(await p.getByLabel('Новый пароль',{exact:true}).inputValue(),'','Password field clears after saving');
        await p.getByRole('button',{name:'Скрыть данные профиля',exact:true}).click();
        await p.locator('#participant-profile-details').waitFor({state:'hidden'});
        await p.locator('.participant-activity__tab').filter({hasText:'Задачи'}).click();
        assert.equal(await p.locator('.participant-tasks').isVisible(),true,'Task section opens inside the activity panel');
        assert.equal(await p.locator('.participant-comments').isVisible(),false,'Comments close when tasks are selected');
        await p.locator('.participant-activity__tab').filter({hasText:'Комментарии'}).click();
        assert.equal(await p.locator('.participant-comments').isVisible(),true,'Comments can be selected again');
        await p.locator('#participant-activity-comments-tab').focus();await p.keyboard.press('ArrowRight');
        assert.equal(await p.locator('.participant-tasks').isVisible(),true,'Arrow key opens tasks');
        assert.equal(await p.locator('#participant-activity-tasks-tab').evaluate(el=>el===document.activeElement),true,'Arrow key moves tab focus');
        await p.keyboard.press('ArrowLeft');assert.equal(await p.locator('.participant-comments').isVisible(),true,'Arrow key returns to comments');
        await p.getByRole('button',{name:'К списку',exact:true}).click();
        await p.locator('.partner-table').waitFor();
        await shot('bloggers-list');
        await p.goto(origin+'/crm/partners/documents',{waitUntil:'networkidle'});
        assert.equal(await p.locator('html').getAttribute('data-crm-theme'),dark?'dark':'light','Requested theme is actually applied');
        await p.getByRole('button',{name:'Открыть шаблон'}).waitFor();
        assert.equal(await p.locator('.pds-excerpt').innerText().then(x=>x.includes('{{')),false,'Template summaries use human field labels');
        const tab=p.getByRole('tab',{name:'Шаблоны',exact:true});assert.equal(await tab.getAttribute('aria-selected'),'true');
        const activeTab=await tab.evaluate(el=>{const s=getComputedStyle(el);return{background:s.backgroundColor,color:s.color,radius:parseFloat(s.borderRadius)};});
        const inactiveTab=await p.getByRole('tab',{name:'Генератор',exact:true}).evaluate(el=>{const s=getComputedStyle(el);return{background:s.backgroundColor,color:s.color};});
        assert.ok(activeTab.radius===8&&activeTab.background!==inactiveTab.background&&activeTab.color!==inactiveTab.color,'Active section uses the shared segmented-tab surface and text in either theme');
        await shot('documents');
        await p.getByRole('button',{name:'Открыть шаблон'}).click();
        await p.getByRole('heading',{name:'Новая версия шаблона'}).waitFor();
        assert.equal(await p.getByLabel('Название документа').evaluate(el=>el===document.activeElement),true);
        const program=p.getByLabel('Программа',{exact:true});
        assert.deepEqual(await program.locator('option').allTextContents(),['Обе программы','Программа авторов и блогеров','Реферальная программа']);
        await program.selectOption('BLOGGER');assert.equal(await program.inputValue(),'BLOGGER');
        await program.selectOption('REFERRAL');assert.equal(await program.inputValue(),'REFERRAL');
        await program.selectOption('ALL');
        await p.getByRole('heading',{name:'Новая версия шаблона'}).waitFor();
        await p.getByText('Выбрать поле для вставки',{exact:true}).click();
        const editor=p.getByLabel('Текст документа',{exact:true});await editor.fill('Договор с ');await editor.evaluate(el=>el.setSelectionRange(el.value.length,el.value.length));
        await p.locator('.pds-token').filter({hasText:'ФИО партнёра'}).click();assert.equal(await editor.inputValue(),'Договор с {{partner_name}}');
        await p.getByText('Пример заполненного документа',{exact:true}).click();await p.getByText('Договор с Анна Иванова',{exact:true}).waitFor();
        await shot('document-editor');
        await p.getByRole('button',{name:'Сохранить новую версию',exact:true}).click();await p.getByRole('status').filter({hasText:'Сохранена новая версия'}).waitFor();
        await p.getByRole('tab',{name:'Генератор',exact:true}).click();
        const generate=p.getByRole('button',{name:'Сформировать комплект'});assert.equal(await generate.isDisabled(),true);
        await p.locator('.pds-people>button').first().click();await p.getByLabel('Реквизиты компании',{exact:true}).selectOption(company.id);assert.equal(await generate.isEnabled(),true);
        await shot('document-generator');await generate.click();await p.getByRole('heading',{name:'Документы готовы'}).waitFor();
        await p.getByRole('tab',{name:'SMS-подпись',exact:true}).click();await p.getByText('Подписание пока недоступно',{exact:true}).waitFor();
        assert.equal(await p.locator('.pds-doc-checks input[role=switch]').count(),0,'Document selection uses checkboxes');assert.equal(await p.locator('.pds-doc-checks input').first().evaluate(el=>getComputedStyle(el,'::before').width),'20px','Checkboxes have a square selection box');await shot('document-signature');
        await p.getByRole('tab',{name:'Реквизиты',exact:true}).click();assert.equal(await p.locator('h1').count(),1,'Embedded entity settings do not add a second page heading');await p.getByRole('button',{name:'Изменить',exact:true}).click();await p.getByLabel('Полное юридическое наименование').waitFor();await shot('document-entity');
        await p.goto(origin+'/crm/bloggers/gifts',{waitUntil:'networkidle'});await p.getByRole('heading',{name:'Отправки',exact:true}).waitFor();assert.equal(await p.locator('.gift-create').count(),0,'History is the initial view');
        await presentationTop(p);
        const freshGift=await p.evaluate(()=>{const bar=document.querySelector('.crm-topbar').getBoundingClientRect(),h1=document.querySelector('h1').getBoundingClientRect(),skip=document.querySelector('.crm-skip-link'),link=skip.getBoundingClientRect(),tabs=document.querySelector('.crm-section-links'),current=tabs.querySelector('[aria-current=page]'),tb=tabs.getBoundingClientRect(),active=current.getBoundingClientRect();return{scrollY,headerTop:bar.top,headerBottom:bar.bottom,headingTop:h1.top,skipFocused:skip.matches(':focus'),skipBottom:link.bottom,tabBar:{left:tb.left,right:tb.right},activeTab:{left:active.left,right:active.right}};});
        const expectedHeaderTop=!dark?(width>=1024?16:10):0;
        assert.equal(freshGift.scrollY,0);assert.ok(Math.abs(freshGift.headerTop-expectedHeaderTop)<=1,'Fresh header keeps the Aurora floating offset');assert.ok(freshGift.headingTop>=freshGift.headerBottom,'Fresh gift heading is below the header');assert.equal(freshGift.skipFocused,false);assert.ok(freshGift.skipBottom<=0,'Unfocused skip link stays offscreen');
        assert.ok(freshGift.activeTab.left>=freshGift.tabBar.left-1&&freshGift.activeTab.right<=freshGift.tabBar.right+1,'Current section stays visible after fonts load');
        fs.writeFileSync(path.join(output,`${width}-${dark?'dark':'light'}-gifts-fresh-layout.json`),JSON.stringify(freshGift,null,2));await p.screenshot({path:path.join(output,`${width}-${dark?'dark':'light'}-gifts-fresh-viewport.png`)});
        await p.getByLabel('Поиск отправок').fill('не существует');await p.getByRole('heading',{name:'Отправки не найдены'}).waitFor();await p.getByRole('button',{name:'Сбросить поиск'}).click();await shot('gifts');
        assert.equal(await p.getByRole('button',{name:'Новая отправка',exact:true}).count(),0,'Direct warehouse gifts require a signed memo');await shot('gifts-monitor');
        await p.goto(origin+'/crm/bloggers/participants',{waitUntil:'networkidle'});await p.locator('.partner-table tbody tr').waitFor();await shot('partner-participants');
        assert.equal(await p.getByRole('button',{name:'Изменить',exact:true}).count(),0,'Row keeps only the clear Open action');assert.equal(await p.getByRole('button',{name:'Получатель',exact:true}).count(),0,'Recipient verification is moved inside the card');
        await p.getByRole('button',{name:'Открыть',exact:true}).click();await p.locator('.participant-card__grid').waitFor();
        await p.getByRole('button',{name:'Показать данные профиля',exact:true}).click();await p.getByRole('button',{name:/Условия участия/}).click();await p.getByRole('heading',{name:'Решение по участнику',exact:true}).waitFor();await p.keyboard.press('Escape');await p.locator('.partner-dialog').waitFor({state:'hidden'});
        await p.getByRole('button',{name:/Проверка выплат/}).click();await p.getByRole('heading',{name:'Проверка получателя',exact:true}).waitFor();await p.keyboard.press('Escape');await p.locator('.partner-dialog').waitFor({state:'hidden'});
        await p.getByRole('button',{name:'К списку',exact:true}).click();await p.locator('.partner-table').waitFor();
        await p.getByRole('button',{name:'Открыть',exact:true}).click();await p.locator('.participant-card__grid').waitFor();await shot('participant-card');
        if(width>=1250)assert.equal(await p.locator('.participant-card__grid').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),3,'Desktop card keeps profile, workspace and activity columns');
        await p.getByRole('button',{name:'Сформировать служебку',exact:true}).click();await p.getByRole('button',{name:'Отправить на подпись',exact:true}).waitFor();await p.getByLabel('Товар',{exact:true}).selectOption(product.id);await shot('participant-memo');
        await p.getByRole('button',{name:'Отправить на подпись',exact:true}).click();await p.locator('.participant-shipment').filter({hasText:'СЗ-20261213-TEST'}).waitFor();assert.equal(detail.requests[0].status,'PENDING_SIGNATURE');assert.equal(detail.requests[0].order,null,'Memo creation never creates an order before approval');
        const printed=p.waitForEvent('popup');await p.getByRole('button',{name:'Открыть служебку',exact:true}).click();const memoPrint=await printed;await memoPrint.waitForLoadState('domcontentloaded');assert.ok((await memoPrint.locator('body').innerText()).includes('Служебная записка СЗ-20261213-TEST'));assert.equal(await memoPrint.evaluate(()=>window.opener),null,'Printed memo has no access to the CRM window');await memoPrint.close();
        await p.goto(origin+'/crm/bloggers/rewards',{waitUntil:'networkidle'});await p.locator('.partner-table tbody tr').waitFor();assert.equal(await p.locator('.partner-table th').filter({hasText:'Действия'}).count(),0,'Read-only reward rows do not waste an empty actions column');await shot('partner-rewards');
        await p.goto(origin+'/crm/bloggers/settings',{waitUntil:'networkidle'});await p.getByRole('switch',{name:'Программа открыта для участия'}).waitFor();assert.equal(await p.getByRole('switch').count(),3,'Program boolean preferences are switches');assert.equal(await p.getByRole('switch').first().evaluate(el=>getComputedStyle(el,'::before').width),'44px');
        await p.goto(origin+'/crm/support/tickets',{waitUntil:'networkidle'});await p.getByRole('status').filter({hasText:'Заявок: 1'}).waitFor();
        await p.getByLabel('Поиск заявок').fill('не существует');await p.getByText(/По заданным условиям заявок нет/).waitFor();await p.getByRole('button',{name:'Сбросить',exact:true}).click();
        const row=p.locator('.ticket-row[role=button]').first();await row.focus();await p.keyboard.press('Enter');const ticketDetail=p.getByRole('dialog');await ticketDetail.getByRole('heading',{name:ticket.subject}).waitFor();await p.keyboard.press('Escape');await ticketDetail.waitFor({state:'hidden'});assert.equal(await row.evaluate(el=>el===document.activeElement),true,'Keyboard returns to the opened ticket');await shot('support');
        await p.getByRole('button',{name:'Новая заявка',exact:true}).click();await p.getByLabel('Тема',{exact:true}).waitFor();assert.equal(await p.getByLabel('Тема',{exact:true}).evaluate(el=>el===document.activeElement),true,'New ticket focuses its first field');await p.keyboard.press('Shift+Tab');assert.ok(await p.getByRole('dialog').evaluate(el=>el.contains(document.activeElement)),'Tab stays inside the dialog');await p.keyboard.press('Escape');await p.getByRole('dialog').waitFor({state:'hidden'});
        await p.goto(origin+'/crm/reports/sales',{waitUntil:'networkidle'});await p.locator('.sales-row:not(.head)').first().waitFor();assert.equal(await p.locator('.report-context>span').innerText(),'Последние 30 дней');await shot('reports');
        assert.deepEqual(requests.map(x=>x.endpoint),['/partners/admin/workspace/common-tasks','/partners/admin/workspace/participants/design-partner/avatar','/partners/admin/workspace/participants/design-partner/avatar','/partners/admin/workspace/participants/design-partner/password','/partners/admin/documents/templates','/partners/admin/documents/generate','/partners/admin/workspace/participants/design-partner/memos']);
        for(const name of ['unknownReads','prohibitedWrites','externalRequests','credentialLeaks'])assert.deepEqual(f.traffic[name],[],name);
        assert.deepEqual(f.errors,[]);console.log(`PASS CRM partner/service design ${width}px ${dark?'dark':'light'}: templates/edit/autofill/preview/generate/requisites/signing, gifts/monitor, participant card/memo approval handoff, support/filter/keyboard, report/mobilefields`);cases++;
      } catch (error) { await p.screenshot({path:path.join(output,`${width}-${dark?'dark':'light'}-failure.png`),fullPage:true}); console.error(await p.locator('.pds-generator label').allTextContents()); throw error; } finally { await f.context.close(); }
    }
  } finally { await browser.close(); }
  console.log(`PASS ${cases}/6 design flow variants; all writes were intercepted fixtures.`);
}
main().catch(error=>{console.error(error);process.exitCode=1;});
