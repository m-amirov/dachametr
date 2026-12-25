import { chromium } from '@playwright/test';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
const base=process.env.MVP_EVIDENCE_BASE_URL??'http://127.0.0.1:4186';
const out=path.resolve(process.env.MVP_EVIDENCE_DIR??'artifacts/mvp-evidence');
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
const sha=git('rev-parse','HEAD');const dirty=git('status','--porcelain=v1','--untracked-files=all');
if(dirty)throw new Error('Evidence requires a clean checkout: '+dirty);
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
async function manifest(dir,prefix=''){const result=[];for(const entry of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){const relative=prefix+entry.name, file=path.join(dir,entry.name);if(entry.isDirectory())result.push(...await manifest(file,relative+'/'));else{const bytes=await readFile(file);result.push({file:relative,sha256:hash(bytes),bytes:bytes.length});}}return result;}
const build=await manifest('dist-release');
await mkdir(out,{recursive:true});
const executable=process.env.MVP_CHROMIUM_EXECUTABLE;
const browser=await chromium.launch(executable?{executablePath:executable,args:['--no-sandbox','--disable-dev-shm-usage']}:{});
const checks=[];const routes=['kalkulyator-grunta','kalkulyator-shchebnya','kalkulyator-peska'];
for(const width of [320,390,768,1024,1440]){
  const height=width<=390?844:width===768?1024:900;
  for(const route of routes){const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});const errors=[],requests=[],statusErrors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('request',r=>requests.push(r.url()));page.on('response',r=>{if(r.status()>=400)statusErrors.push([r.status(),r.url()])});page.on('requestfailed',r=>errors.push(r.url()+' '+r.failure()?.errorText));await page.goto(base+'/'+route+'/');await page.locator('#quick-form').waitFor();
    const capture=async(state)=>{await page.evaluate(()=>{window.scrollTo(0,0);if(document.activeElement instanceof HTMLElement)document.activeElement.blur()});const file=`${route}-${width}-${state}.png`;await page.screenshot({path:path.join(out,file),fullPage:true,animations:'disabled'});const dimensions=await page.evaluate(()=>{const pos=(sel)=>{const x=document.querySelector(sel)?.getBoundingClientRect();return x?{top:x.top+scrollY,bottom:x.bottom+scrollY,height:x.height}:null};return {scrollWidth:document.documentElement.scrollWidth,innerWidth:innerWidth,firstField:pos('#length'),mobileResult:pos('#mobile-result'),pageHeight:document.documentElement.scrollHeight}});checks.push({route,width,height,state,file,pngSha256:hash(await readFile(path.join(out,file))),...dimensions,errors:[...errors],external:requests.filter(u=>!u.startsWith(base)&&!u.startsWith('blob:')),statusErrors:[...statusErrors]});};
    await capture('initial');await page.getByRole('button',{name:'Подставить пример'}).click();await capture('valid');if(width===390){await page.locator('#length').fill('bad');await capture('error');}await page.close();
  }
}
for(const width of [390,1440]){const p=await browser.newPage({viewport:{width,height:844},deviceScaleFactor:1});await p.goto(base+'/');const file=`home-${width}.png`;await p.screenshot({path:path.join(out,file),fullPage:true});checks.push({route:'/',width,state:'home',file,pngSha256:hash(await readFile(path.join(out,file)))});await p.close();}
const version=browser.version();await browser.close();
await writeFile(path.join(out,'checks.json'),JSON.stringify({commitSha:sha,dirty:false,browser:'Chromium '+version,base,releaseFiles:build,checks,notRun:['physical devices','real virtual keyboard','screen reader','production host','SEO indexing','field CWV']},null,2));
if(checks.some(x=>x.scrollWidth>x.innerWidth||x.errors?.length||x.statusErrors?.length||x.external?.length))process.exitCode=1;
console.log(`Captured ${checks.length} states from local release build ${sha}`);
