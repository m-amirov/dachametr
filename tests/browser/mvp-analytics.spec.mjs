import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve, extname } from 'node:path';
const HOST='https://staging.dachametr.online';
const route=HOST+'/kalkulyator-grunta/';
const calls=page=>page.evaluate(()=>window.__metricaTestCalls || []);
async function fixture(page, host=HOST) {
 const external=[];
 await page.route('**/*',async r=>{
  const u=new URL(r.request().url());
  if(u.origin===host) {
   const relative=u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname;
   const extension=extname(relative); const contentType=({'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml'})[extension];
   if(!contentType){await r.abort();return;}
   await r.fulfill({contentType, body:readFileSync(resolve('dist-release','.'+relative))}); return;
  }
  external.push(r.request().url());
  if(u.origin==='https://mc.yandex.ru' && u.pathname==='/metrika/tag.js'){
   await r.fulfill({contentType:'application/javascript',body:'window.__metricaTestCalls=Array.from(window.ym.a||[],args=>Array.from(args)); window.ym=(...args)=>window.__metricaTestCalls.push(args);'});return;
  }
  await r.abort();
 });
 return external;
}
test('consent-free calculation and demonstration never contact Metrica; refusal survives reload',async({page})=>{
 const external=await fixture(page);await page.goto(route);
 await expect(page.getByRole('button',{name:'Разрешить аналитику'})).toBeVisible();
 await page.getByRole('button',{name:'Без аналитики'}).click();
 await page.getByRole('button',{name:'Подставить пример'}).click();
 await expect(page.locator('#result-primary')).toHaveText('600 л');
 await page.reload();await expect(page.locator('#result-primary')).toHaveText('600 л');
 expect(external).toEqual([]);await expect(page.getByRole('button',{name:'Разрешить аналитику'})).toBeHidden();
});
test('opt-in sends clean hit and once-only real goals, never values or demo',async({page})=>{
 const external=await fixture(page);await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:()=>Promise.resolve()},configurable:true}));
 await page.goto(route);await page.getByRole('button',{name:'Разрешить аналитику'}).click();
 await expect.poll(async()=> (await calls(page)).map(x=>x[1])).toContain('hit');
 const initial=await calls(page);expect(initial[0][1]).toBe('init');expect(initial[0][2]).toMatchObject({webvisor:false,clickmap:false,trackLinks:false,trackHash:false,defer:true,disableYtm:true});
 expect(initial.find(x=>x[1]==='hit')[2]).toBe(route);
 await page.getByRole('button',{name:'Подставить пример'}).click();await page.getByRole('button',{name:'Скопировать расчёт'}).click();
 expect((await calls(page)).filter(x=>x[1]==='reachGoal')).toEqual([]);
 await page.getByRole('button',{name:'Сбросить'}).click();await page.locator('#length').fill('123.456');await page.locator('#width').fill('1');await page.locator('#thickness').fill('20');
 await expect(page.locator('#result-valid')).toBeVisible();await page.locator('#length').fill('123.457');await page.getByRole('button',{name:'Скопировать расчёт'}).click();await expect(page.locator('#copy-status')).toContainText('Скопировано');
 expect((await calls(page)).filter(x=>x[1]==='reachGoal')).toEqual([[115800744,'reachGoal','calc_start'],[115800744,'reachGoal','calc_success'],[115800744,'reachGoal','calc_copy']]);
 expect(JSON.stringify(await calls(page))).not.toContain('123.45');expect(external).toEqual(['https://mc.yandex.ru/metrika/tag.js?id=115800744']);
 await page.getByRole('button',{name:'Настройки аналитики'}).click();await page.getByRole('button',{name:'Без аналитики'}).click();await expect(page.getByRole('button',{name:'Настройки аналитики'})).toBeVisible();await page.reload();
 expect(external).toHaveLength(1);
});
test('private fragment and query canaries fail closed with opted-in storage and calculator works',async({page})=>{
 const external=await fixture(page);await page.addInitScript(()=>localStorage.setItem('dachametr-analytics-v1','allow'));
 for(const path of ['#dm=SECRET_CANARY','?token=SECRET_CANARY','#%64%6d%3DSECRET_CANARY']){
  await page.goto(route+path);await page.getByRole('button',{name:'Подставить пример'}).click();await expect(page.locator('#result-primary')).toHaveText('600 л');
 }
 expect(external).toEqual([]);
});

test('production opt-in stays separate from staging and no private URL can load the tag',async({page})=>{
 const host='https://dachametr.ru', target=host+'/kalkulyator-grunta/';
 const external=await fixture(page,host);await page.goto(target);
 await expect(page.getByRole('button',{name:'Разрешить аналитику'})).toBeVisible();expect(external).toEqual([]);
 await page.getByRole('button',{name:'Разрешить аналитику'}).click();await expect.poll(async()=> (await calls(page)).map(x=>x[1])).toContain('hit');
 expect((await calls(page)).every(x=>x[0]===115804985)).toBe(true);expect(external).toEqual(['https://mc.yandex.ru/metrika/tag.js?id=115804985']);
 await page.goto(target+'#dm=SECRET_CANARY');await page.getByRole('button',{name:'Подставить пример'}).click();await expect(page.locator('#result-primary')).toHaveText('600 л');expect(external).toHaveLength(1);
});
