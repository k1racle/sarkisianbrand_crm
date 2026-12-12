const {chromium}=require('playwright-core');
const {isolatedContext}=require('./admin-design-mock.cjs');
const {assertTypography,assertWidth}=require('./crm-workspace-smoke.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {stripTypeScriptTypes}=require('node:module');
async function main(){
 const registry=fs.readFileSync(path.resolve(__dirname,'../shared/crm-workspace.ts'),'utf8');
 const {CRM_DESTINATIONS}=await import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(registry)).toString('base64'));
 const {fixtures:operationalFixtures}=require('./crm-operational-workspace-mock.cjs');
 const {managementFixtures}=require('./crm-comfort-management-fixtures.cjs');
 const fixtures=operationalFixtures();
 for(const [key,value] of managementFixtures())if(key!=='/auth/access')fixtures.set(key,value);
 fixtures.set('/platform-chat/channels',[]);
 fixtures.set('/crm/drive',{items:[],total:0,crumbs:[],used:0,quota:1024**3});
 for(const kind of ['REFERRAL','BLOGGER'])for(const section of ['overview','participants','registrations','rewards','payouts','settings'])fixtures.set(`/partners/admin/${kind}/${section}`,{settings:{name:'Партнёрская программа',rewardPercent:5,attributionDays:30,holdDays:14,minimumOrderAmount:0,minimumPayout:1000,signupRewardAmount:0,signupHoldDays:14,signupRewardUnit:'RUB',termsText:'Условия',isEnabled:false},rows:[],total:0,page:1,pages:1,totals:[],summary:{participants:0,pending:0,uniqueVisitors:0,registrations:0}});
 const browser=await chromium.launch(require("./crm-test-browser.cjs")),failures=[],geometry=[];
 const output=path.resolve(__dirname,'../.screenshots/crm-pages');fs.mkdirSync(output,{recursive:true});
 const base=new URL(process.env.ADMIN_DESIGN_URL||'http://127.0.0.1:3001').origin;
 const destinations=process.env.CRM_AUDIT_ROUTES?CRM_DESTINATIONS.filter(item=>process.env.CRM_AUDIT_ROUTES.split(',').includes(item.id)):CRM_DESTINATIONS;
 const widths=(process.env.CRM_AUDIT_WIDTHS||'390,1440').split(',').map(Number);
 const theme=process.env.CRM_AUDIT_THEME||'light',suffix=theme==='light'?'':'-'+theme;
 assert.ok(widths.every(width=>Number.isInteger(width)&&width>=320&&width<=2560),'CRM_AUDIT_WIDTHS: integer widths from 320 to 2560');
 assert.ok(['light','dark'].includes(theme),'CRM_AUDIT_THEME: light or dark');
 try{for(const width of widths){
  const f=await isolatedContext(browser,width,false,false,{fixtures});
  await f.context.addCookies([{name:'sarkisian-crm-theme',value:theme,url:base}]);
  try{for(const item of destinations){
   await f.page.goto(base+item.path,{waitUntil:'networkidle'});
   try{
    await assertWidth(f.page);await assertTypography(f.page);assert.equal(await f.page.locator('.crm-frame h1').count(),1,'One page heading');
    const alignment=await f.page.locator('.crm-frame h1').evaluate(h=>{const header=h.closest('.crm-page-header');if(!header)return null;const first=header.firstElementChild;return {textAlign:getComputedStyle(h).textAlign,startDelta:first?Math.round(first.getBoundingClientRect().left-header.getBoundingClientRect().left):0};});
    if(alignment){assert.equal(alignment.textAlign,'left','Page heading aligns left');assert.ok(Math.abs(alignment.startDelta)<=1,'Page header content starts at the left edge');}
   }
   catch(error){failures.push({width,theme,path:item.path,error:error.message,details:error.actual});}
   geometry.push({width,theme,path:item.path,id:item.id,...await f.page.evaluate(()=>({
    heading:(()=>{const h=document.querySelector('.crm-frame h1'),p=h?.parentElement,header=h?.closest('header');return h?{textAlign:getComputedStyle(h).textAlign,width:Math.round(h.getBoundingClientRect().width),parentClass:p?.className,parentWidth:Math.round(p?.getBoundingClientRect().width||0),parentAlign:p?getComputedStyle(p).textAlign:'',headerClass:header?.className,headerWidth:Math.round(header?.getBoundingClientRect().width||0),headerAlign:header?getComputedStyle(header).textAlign:''}:null;})(),
    surfaces:[...document.querySelectorAll('.crm-page-content > *, .crm-main > *')].filter(el=>el.getBoundingClientRect().height).slice(0,40).map(el=>({tag:el.tagName,class:el.className,width:Math.round(el.getBoundingClientRect().width)})),
    controls:[...document.querySelectorAll('.crm-frame main :is(input,select,textarea,button)')].filter(el=>el.getBoundingClientRect().height).map(el=>({tag:el.tagName,type:el.type,class:el.className,height:Math.round(el.getBoundingClientRect().height),width:Math.round(el.getBoundingClientRect().width),radius:getComputedStyle(el).borderRadius,font:getComputedStyle(el).fontSize})),
    filters:[...document.querySelectorAll('.crm-frame main :is(form,.toolbar,.crm-toolbar)')].filter(el=>el.querySelector(':is(input,select)')&&el.getBoundingClientRect().height).map(el=>({class:el.className,height:Math.round(el.getBoundingClientRect().height),display:getComputedStyle(el).display,columns:getComputedStyle(el).gridTemplateColumns}))
   }))});
   await f.page.screenshot({path:path.join(output,`${item.id}-${width}${suffix}.png`),fullPage:true});
  }
  for(const key of ['unknownReads','prohibitedWrites','externalRequests','credentialLeaks'])if(f.traffic[key].length)failures.push({width,theme,key,items:f.traffic[key]});
  if(f.errors.length)failures.push({width,theme,errors:f.errors});
  console.log(width+'px '+theme+': visited '+destinations.length+' CRM pages');
  }finally{await f.context.close();}
 }}finally{await browser.close();}
 fs.writeFileSync(path.join(output,`audit${suffix}.json`),JSON.stringify(geometry,null,2));
 assert.deepEqual(failures,[],'All CRM pages: heading, computed type scale, width, isolated reads');
 console.log('CRM full-route style audit PASS, no business writes.');
}
main().catch(error=>{console.error(JSON.stringify(error.actual||error.message,null,2));process.exitCode=1;});
