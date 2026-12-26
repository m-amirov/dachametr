import { counterFor, cleanReferrer, type CalcGoal } from './analytics-core.ts';

type Ym = ((...args: unknown[]) => void) & { a?: unknown[][]; l?: number };
const trackerWindow = window as unknown as Window & { ym?: Ym; [key: `disableYaCounter${number}`]: boolean | undefined };
const key = 'dachametr-analytics-v1';
const initialCounter = counterFor(new URL(location.href));
let active = false;
let choice: 'allow' | 'deny' | null = null;
try {
  const saved = localStorage.getItem(key);
  if (saved === 'allow' || saved === 'deny') choice = saved;
} catch { /* a storage restriction must not prevent use */ }
function saveChoice(next: 'allow' | 'deny') {
  choice = next;
  try { localStorage.setItem(key,next); } catch { /* session-only choice */ }
}
function enable() {
  const id = initialCounter;
  if (active || choice !== 'allow' || id === null || counterFor(new URL(location.href)) !== id) return;
  try {
    trackerWindow[`disableYaCounter${id}`] = false;
    const queue: Ym = (...args) => { (queue.a ??= []).push(args); };
    queue.l = Date.now();
    trackerWindow.ym = queue;
    const current = new URL(location.href);
    const url = current.origin + current.pathname;
    const referrer = cleanReferrer(document.referrer);
    trackerWindow.ym(id, 'init', { ssr:true, defer:true, webvisor:false, clickmap:false, trackLinks:false,
      trackHash:false, ecommerce:false, disableYtm:true, sendTitle:false, accurateTrackBounce:false, url, referrer });
    trackerWindow.ym(id, 'hit', url, {referer:referrer});
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://mc.yandex.ru/metrika/tag.js?id=${id}`;
    script.referrerPolicy = 'no-referrer';
    script.addEventListener('error', () => {active = false;}, {once:true});
    document.head.append(script);
    active = true;
  } catch { active = false; }
}
function disable() {
  if (initialCounter !== null) trackerWindow[`disableYaCounter${initialCounter}`] = true;
  active = false;
}
export function analyticsGoal(goal: CalcGoal): boolean {
  if (!active || choice !== 'allow' || initialCounter === null || counterFor(new URL(location.href)) !== initialCounter) return false;
  try { trackerWindow.ym?.(initialCounter,'reachGoal',goal); return typeof trackerWindow.ym === 'function'; } catch { return false; }
}
function mount() {
  if (initialCounter === null) return;
  const panel = document.getElementById('analytics-consent');
  const settings = document.getElementById('analytics-settings') as HTMLButtonElement | null;
  if (!panel || !settings) return;
  settings.hidden = false;
  panel.hidden = choice !== null;
  if (choice === 'allow') enable();
  panel.querySelector('#analytics-allow')?.addEventListener('click',() => {
    saveChoice('allow'); panel.hidden = true; enable();
  });
  panel.querySelector('#analytics-deny')?.addEventListener('click',() => {
    const reload = active || choice === 'allow';
    saveChoice('deny'); disable(); panel.hidden = true;
    // Unload the third-party library when a visitor revokes consent.
    if (reload) location.reload();
  });
  settings.addEventListener('click',() => {
    panel.hidden = false; panel.scrollIntoView({block:'nearest'});
    panel.querySelector<HTMLButtonElement>('#analytics-deny')?.focus();
  });
  window.addEventListener('hashchange', () => { if (counterFor(new URL(location.href)) !== initialCounter) disable(); });
  window.addEventListener('storage', event => { if(event.key === key && event.newValue !== 'allow' && active) { disable(); location.reload(); } });
}
mount();
