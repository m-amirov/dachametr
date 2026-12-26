import { test, expect } from '@playwright/test';
import axe from 'axe-core';
const paths=['/kalkulyator-grunta/','/kalkulyator-shchebnya/','/kalkulyator-peska/'];
for(const width of [390,1440]) test(`MVP WCAG A/AA critical states at ${width}px`, async({page})=>{
 await page.setViewportSize({width,height:844});
 for(const path of paths){await page.goto(path);await page.addScriptTag({content:axe.source});
  const verify=async(state)=>{const findings=await page.evaluate(async()=>{const r=await window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}))});expect(findings,`${path} ${state}`).toEqual([]);};
  await verify('initial');await page.getByRole('button',{name:'Подставить пример'}).click();await verify('valid');await page.locator('#length').fill('bad');await verify('error');
 }
});
