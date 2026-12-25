import { test, expect } from '@playwright/test';
const soil='/kalkulyator-grunta/';
const by=(page,n)=>page.locator(`[name="${n}"]`).first();
const open=async(page,route=soil)=>{await page.goto(route);await expect(page.locator('#quick-form')).toBeVisible();};
test('soil entry is neutral and calculates exact purchase without plot/zone form',async({page})=>{
 await open(page); await expect(page.getByRole('heading',{level:1})).toContainText('грунта'); await expect(page.locator('[aria-invalid="true"]')).toHaveCount(0); await expect(page.locator('#result-empty')).toBeVisible();
 await by(page,'length').fill('3');await by(page,'width').fill('1');await by(page,'thickness').fill('20');await by(page,'packageL').fill('50');
 await expect(page.locator('#result-primary')).toHaveText('600 л');await expect(page.locator('#result-packages')).toContainText('12');await expect(page.locator('#result-mass')).toHaveText('Не указана плотность');
 await expect(page.getByRole('button',{name:'Скопировать расчёт'})).toBeEnabled();
});
test('area mode, mm and entered density compute exact tonnes; invalid input removes old result',async({page})=>{
 await open(page,'/kalkulyator-shchebnya/');await page.locator('#mode-area').check();await by(page,'area').fill('10');await by(page,'thickness').fill('100');await by(page,'thicknessUnit').selectOption('mm');await by(page,'density').fill('1500');await page.locator('#advanced-fields summary').click();await by(page,'reserve').fill('5');
 await expect(page.locator('#result-primary')).toHaveText('1,05 м³');await expect(page.locator('#result-mass')).toContainText('1,575 т');
 await by(page,'area').fill('bad');await expect(page.locator('#result-valid')).toBeHidden();await expect(page.locator('#error-area')).toBeVisible();await expect(by(page,'area')).toHaveAttribute('aria-invalid','true');await expect(page.getByRole('button',{name:'Скопировать расчёт'})).toBeDisabled();
 await by(page,'area').fill('10');await expect(page.locator('#result-primary')).toHaveText('1,05 м³');
});
test('example is explicit, current valid draft survives reload; reset clears it',async({page})=>{
 await open(page);await page.getByRole('button',{name:'Подставить пример'}).click();await expect(page.locator('#result-primary')).toHaveText('600 л');await page.reload();await expect(page.locator('#result-primary')).toHaveText('600 л');await page.getByRole('button',{name:'Сбросить'}).click();await expect(page.locator('#result-valid')).toBeHidden();await expect(by(page,'length')).toHaveValue('');await page.reload();await expect(by(page,'length')).toHaveValue('');
});
test('each page has its own local formula and responsive working input at 320–1440px',async({page})=>{
 const paths=[soil,'/kalkulyator-shchebnya/','/kalkulyator-peska/'];
 for(const width of [320,390,768,1024,1440]){ await page.setViewportSize({width,height:844});for(const path of paths){await open(page,path);await page.getByRole('button',{name:'Подставить пример'}).click();await expect(page.locator('#result-valid')).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);const first=await by(page,'length').boundingBox();expect(first.y).toBeLessThan(844);await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href','https://dachametr.ru'+path);}}
});
test('no external requests, paste/error and keyboard focus do not lose input',async({page})=>{
 const external=[];page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:4173'))external.push(r.url())});await open(page);await by(page,'length').fill('1,');await expect(by(page,'length')).toHaveValue('1,');await expect(by(page,'length')).toBeFocused();await by(page,'length').fill('2,5');await by(page,'width').fill('1');await by(page,'thickness').fill('20');await expect(page.locator('#result-primary')).toHaveText('500 л');expect(external).toEqual([]);
});
test('clipboard copy returns exact result and announces success',async({page,context})=>{await context.grantPermissions(['clipboard-read','clipboard-write']);await open(page);await page.getByRole('button',{name:'Подставить пример'}).click();await page.getByRole('button',{name:'Скопировать расчёт'}).click();await expect(page.locator('#copy-status')).toContainText('Скопировано');expect(await page.evaluate(()=>navigator.clipboard.readText())).toContain('600 л');});
test('mobile result is visible near input within first viewport and never stale',async({page})=>{
 await page.setViewportSize({width:390,height:844});await open(page);await page.getByRole('button',{name:'Подставить пример'}).click();await expect(page.locator('#mobile-result')).toBeVisible();await expect(page.locator('#mobile-result-value')).toContainText('600 л');await expect(page.locator('#mobile-result-extra')).toContainText('12');const box=await page.locator('#mobile-result').boundingBox();expect(box.y+box.height).toBeLessThan(844);await by(page,'length').fill('bad');await expect(page.locator('#mobile-result')).toBeHidden();
});
test('clipboard denial announces failure and keeps the valid result',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:()=>Promise.reject(new Error('Denied'))},configurable:true}));await open(page);await page.getByRole('button',{name:'Подставить пример'}).click();await page.getByRole('button',{name:'Скопировать расчёт'}).click();await expect(page.locator('#copy-status')).toContainText('Не удалось скопировать');await expect(page.locator('#result-primary')).toHaveText('600 л');
});
