import {test} from 'node:test';
import assert from 'node:assert/strict';
import { counterFor, cleanReferrer, createGoalTracker } from '../src/mvp/analytics-core.ts';

test('only clean staging HTTPS MVP routes can load the test tag',()=>{
  const base='https://staging.dachametr.online';
  for(const path of ['/','/kalkulyator-grunta/','/kalkulyator-peska/','/kalkulyator-shchebnya/','/o-proekte/','/politika-konfidencialnosti/','/404.html','#main','/kalkulyator-grunta/#result']) assert.equal(counterFor(new URL(base+path)),115800744,path);
  for(const url of ['http://staging.dachametr.online/','https://www.staging.dachametr.online/','https://staging.dachametr.online.evil.test/','http://localhost:4173/','https://staging.dachametr.online/proekt/','https://staging.dachametr.online/#dm=PRIVATE_TOKEN','https://staging.dachametr.online/?q=PRIVATE_TOKEN','https://staging.dachametr.online/#%64%6d%3DPRIVATE_TOKEN']) assert.equal(counterFor(new URL(url)),null,url);
});
test('production uses its distinct counter and fails closed on aliases, unsafe paths and private URL data',()=>{
 const base='https://dachametr.ru';
 for(const path of ['/','/index.html','/kalkulyator-grunta/','/kalkulyator-peska/','/kalkulyator-shchebnya/','/o-proekte/','/politika-konfidencialnosti/','/404.html','#main','/kalkulyator-grunta/#result']) assert.equal(counterFor(new URL(base+path)),115804985,path);
 for(const url of ['http://dachametr.ru/','https://www.dachametr.ru/','https://dachametr.ru.xsph.ru/','https://dachametr.ru.evil.test/','https://dachametr.ru/proekt/','https://dachametr.ru/#dm=PRIVATE_TOKEN','https://dachametr.ru/?q=PRIVATE_TOKEN','https://dachametr.ru/#%64%6d%3DPRIVATE_TOKEN','https://user:pass@dachametr.ru/']) assert.equal(counterFor(new URL(url)),null,url);
});
test('referrer retains origin only and rejects malformed/unsafe URLs',()=>{
  assert.equal(cleanReferrer('https://yandex.ru/search/?text=private#token'),'https://yandex.ru/');
  for (const raw of ['', 'not a url','file:///private','https://user:pass@example.org/']) assert.equal(cleanReferrer(raw),'');
});
test('demo and restore are excluded, custom input produces one event per type',()=>{
  const calls=[];const g=createGoalTracker(goal=>{calls.push(goal);return true;});
  g.render(true);g.copy();g.example();g.render(true);g.copy();
  assert.deepEqual(calls,[]);
  g.edit();g.render(false);g.render(true);g.render(true);g.edit();g.render(true);g.copy();g.copy();
  assert.deepEqual(calls,['calc_start','calc_success','calc_copy']);
  g.reset();g.render(true);g.copy();assert.equal(calls.length,3);
});
test('denied analytics does not consume dedup and does not retrospectively report demo',()=>{
  const calls=[];let allowed=false;const g=createGoalTracker(goal=>{if(!allowed)return false;calls.push(goal);return true;});
  g.edit();g.render(true);g.copy();allowed=true;g.example();g.render(true);g.copy();assert.deepEqual(calls,[]);
  g.edit();g.render(true);g.copy();assert.deepEqual(calls,['calc_start','calc_success','calc_copy']);
});
