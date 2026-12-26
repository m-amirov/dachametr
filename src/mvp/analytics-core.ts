export type CalcGoal = 'calc_start' | 'calc_success' | 'calc_copy';
const STAGING_ORIGIN = 'https://staging.dachametr.online';
const STAGING_COUNTER = 115800744;
const ROUTES = new Set(['/', '/index.html', '/kalkulyator-grunta/', '/kalkulyator-peska/', '/kalkulyator-shchebnya/', '/o-proekte/', '/politika-konfidencialnosti/', '/404.html']);
export function counterFor(url: URL): number | null {
  // Production remains disabled until its own verified counter and launch authorization.
  if (url.origin !== STAGING_ORIGIN || url.username || url.password || url.search ||
      !['', '#main', '#result'].includes(url.hash) || !ROUTES.has(url.pathname)) return null;
  return STAGING_COUNTER;
}
export function cleanReferrer(raw: string): string {
  try {
    const url = new URL(raw);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.origin + '/' : '';
  } catch { return ''; }
}
export function createGoalTracker(emit: (goal: CalcGoal) => boolean) {
  const reported = new Set<CalcGoal>();
  let custom = false;
  let valid = false;
  const once = (goal: CalcGoal) => {
    if (!reported.has(goal) && emit(goal)) reported.add(goal);
  };
  return {
    edit() { custom = true; valid = false; once('calc_start'); },
    render(ok: boolean) { valid = ok; if (custom && ok) { once('calc_start'); once('calc_success'); } },
    example() { custom = false; valid = false; },
    reset() { custom = false; valid = false; },
    copy() { if (custom && valid && reported.has('calc_success')) once('calc_copy'); },
  };
}
