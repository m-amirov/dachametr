import { calculateQuick, EMPTY_QUICK_INPUT, type NumericField, type QuickInput, type QuickValue } from './quick.ts';
import type { Material } from '../domain/plot.ts';
import { Exact } from '../domain/exact.ts';
import { formatRuNumber } from '../ui/format.ts';
import { createGoalTracker } from './analytics-core.ts';
import { analyticsGoal } from './analytics.ts';

const numericFields: readonly NumericField[] = ['length', 'width', 'area', 'thickness', 'reserve', 'packageL', 'density'];
const labels: Record<Material, string> = { soil: 'Грунт', sand: 'Песок', gravel: 'Щебень' };
const examples: Record<Material, QuickInput> = {
  soil: { ...EMPTY_QUICK_INPUT, length: '3', width: '1', thickness: '20', packageL: '50' },
  gravel: { ...EMPTY_QUICK_INPUT, length: '2', width: '5', thickness: '10', reserve: '5', density: '1500' },
  sand: { ...EMPTY_QUICK_INPUT, length: '4', width: '1', thickness: '10', reserve: '5' },
};
function element<T extends HTMLElement = HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing calculator element: ${id}`);
  return node as T;
}
function litToM3(value: string): string {
  return Exact.decimal(value).divide(new Exact(1000n)).toString();
}
function formatLitres(n: string, material: Material): string {
  return material === 'soil' ? `${formatRuNumber(n)} л` : `${formatRuNumber(litToM3(n))} м³`;
}
function formatWeight(kg: string | null, t: string | null, material: Material): string {
  if (kg === null || t === null) return 'Не указана плотность';
  return material === 'soil' ? `${formatRuNumber(kg)} кг` : `${formatRuNumber(t)} т (${formatRuNumber(kg)} кг)`;
}
function inputValue(form: HTMLFormElement, name: string): HTMLInputElement {
  const field = form.elements.namedItem(name);
  if (!(field instanceof HTMLInputElement)) throw new Error(`Missing input ${name}`);
  return field;
}
function parseStored(raw: string | null): QuickInput | null {
  if (!raw || raw.length > 1000) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const p = parsed as Record<string, unknown>;
    if (p.mode !== 'rectangle' && p.mode !== 'area') return null;
    if (p.thicknessUnit !== 'cm' && p.thicknessUnit !== 'mm') return null;
    const result: QuickInput = { ...EMPTY_QUICK_INPUT, mode: p.mode, thicknessUnit: p.thicknessUnit };
    for (const field of numericFields) {
      const val = p[field];
      if (typeof val !== 'string' || val.length > 32) return null;
      result[field] = val;
    }
    return result;
  } catch { return null; }
}
function summary(material: Material, value: QuickValue): string {
  const details = [
    `Дачаметр · ${labels[material]}`,
    `Площадь: ${formatRuNumber(value.areaM2)} м²`,
    `Чистый объём: ${formatRuNumber(value.netL)} л (${formatRuNumber(value.netM3)} м³)`,
    `Объём с запасом: ${formatRuNumber(value.requiredL)} л (${formatRuNumber(value.requiredM3)} м³)`,
  ];
  if (value.packages !== null && value.packageL !== null) {
    details.push(`Упаковок: ${formatRuNumber(value.packages)} × ${formatRuNumber(value.packageL)} л`);
    details.push(`Объём закупки: ${formatRuNumber(value.purchasedL)} л; остаток: ${formatRuNumber(value.surplusL)} л`);
  }
  if (value.requiredMassKg !== null) details.push(`Масса с запасом: ${formatRuNumber(value.requiredMassKg)} кг`);
  if (value.packages !== null && value.purchasedMassKg !== null) details.push(`Масса целых упаковок: ${formatRuNumber(value.purchasedMassKg)} кг`);
  return details.join('\n');
}
function mount(): void {
  const layout = document.querySelector<HTMLElement>('.calculator-layout');
  const kind = layout?.dataset.kind;
  if (kind !== 'soil' && kind !== 'sand' && kind !== 'gravel') return;
  const material: Material = kind;
  const form = element<HTMLFormElement>('quick-form');
  const modeRectangle = element<HTMLInputElement>('mode-rectangle');
  const modeArea = element<HTMLInputElement>('mode-area');
  const unit = form.elements.namedItem('thicknessUnit') as HTMLSelectElement;
  const resultValid = element('result-valid');
  const resultEmpty = element('result-empty');
  const advanced = element<HTMLDetailsElement>('advanced-fields');
  const example = element<HTMLButtonElement>('example-btn');
  const reset = element<HTMLButtonElement>('reset-btn');
  const calculate = element<HTMLButtonElement>('calculate-btn');
  const copy = element<HTMLButtonElement>('copy-btn');
  const storageStatus = element('storage-status');
  const copyStatus = element('copy-status');
  const touched = new Set<NumericField>();
  const goals = createGoalTracker(analyticsGoal);
  let submitted = false;
  let value: QuickValue | null = null;
  let lastAnnounced = '';
  const storageKey = `dachametr-mvp-v1:${material}`;
  function read(): QuickInput {
    const next: QuickInput = { ...EMPTY_QUICK_INPUT, mode: modeArea.checked ? 'area' : 'rectangle', thicknessUnit: unit.value === 'mm' ? 'mm' : 'cm' };
    for (const field of numericFields) next[field] = inputValue(form, field).value;
    return next;
  }
  function apply(next: QuickInput): void {
    modeArea.checked = next.mode === 'area';
    modeRectangle.checked = next.mode === 'rectangle';
    unit.value = next.thicknessUnit;
    for (const field of numericFields) inputValue(form, field).value = next[field];
  }
  function save(next: QuickInput): void {
    try { sessionStorage.setItem(storageKey, JSON.stringify(next)); storageStatus.textContent = 'Черновик сохранён в этой вкладке. Расчёт локальный.'; }
    catch { storageStatus.textContent = 'Локальный расчёт. Черновик не сохранён — браузер ограничивает хранение.'; }
  }
  function showMode(next: QuickInput): void {
    element('rectangle-fields').hidden = next.mode !== 'rectangle';
    element('area-fields').hidden = next.mode !== 'area';
    inputValue(form,'length').disabled = next.mode !== 'rectangle';
    inputValue(form,'width').disabled = next.mode !== 'rectangle';
    inputValue(form,'area').disabled = next.mode !== 'area';
  }
  function text(id: string, content: string): void { element(id).textContent = content; }
  function render(options: { focusError?: boolean; persist?: boolean } = {}): void {
    const next = read();
    showMode(next);
    for(const field of numericFields){ const input = inputValue(form, field); input.removeAttribute('aria-invalid'); const error = element(`error-${field}`); error.hidden = true; error.textContent = ''; }
    const result = calculateQuick(material, next);
    copyStatus.textContent = '';
    if (!result.ok) {
      value = null; resultValid.hidden = true; resultEmpty.hidden = false; element('mobile-result').hidden = true; copy.disabled = true; lastAnnounced = '';
      text('result-announcement', '');
      text('result-note', submitted || touched.has(result.field) ? 'Проверьте выделенное поле, затем продолжите расчёт.' : 'Введите размеры и толщину слоя.');
      if (submitted || touched.has(result.field)) {
        const field = inputValue(form, result.field), error = element(`error-${result.field}`);
        field.setAttribute('aria-invalid','true'); error.textContent = result.message; error.hidden = false;
        if (options.focusError) { if (advanced.contains(field)) advanced.open = true; field.focus(); }
      }
    } else {
      value = result.value; resultValid.hidden = false; resultEmpty.hidden = true; copy.disabled = false;
      element('mobile-result').hidden = false;
      text('mobile-result-value', formatLitres(value.requiredL,material));
      text('mobile-result-extra', value.packages === null ? (value.requiredMassKg === null ? 'Объём материала' : formatWeight(value.requiredMassKg,value.requiredMassT,material)) : `${formatRuNumber(value.packages)} уп. × ${formatRuNumber(value.packageL)} л`);
      text('result-primary', formatLitres(value.requiredL, material));
      text('result-equivalent', material === 'soil' ? `${formatRuNumber(value.requiredM3)} м³` : `${formatRuNumber(value.requiredL)} л`);
      text('result-area', `${formatRuNumber(value.areaM2)} м²`);
      text('result-net', formatLitres(value.netL, material));
      text('result-reserve', formatLitres(value.reserveL, material));
      text('result-packages', value.packages === null ? 'Не указана фасовка' : `${formatRuNumber(value.packages)} уп. × ${formatRuNumber(value.packageL)} л`);
      text('result-purchased', value.purchasedL === null ? '—' : formatLitres(value.purchasedL, material));
      text('result-surplus', value.surplusL === null ? '—' : formatLitres(value.surplusL, material));
      text('result-mass', formatWeight(value.requiredMassKg, value.requiredMassT, material));
      element('mass-purchased-row').hidden = value.packages === null || value.purchasedMassKg === null;
      text('result-mass-purchased', formatWeight(value.purchasedMassKg, value.purchasedMassT, material));
      const announcement = `Нужно ${formatLitres(value.requiredL,material)}`;
      if (announcement !== lastAnnounced) { text('result-announcement', announcement); lastAnnounced = announcement; }
    }
    goals.render(result.ok);
    if (options.persist) save(next);
  }
  try {const stored = parseStored(sessionStorage.getItem(storageKey)); if (stored) {apply(stored); storageStatus.textContent = 'Черновик восстановлен из текущей вкладки.';}} catch { /* local-only calculator still works */ }
  for (const button of [example, reset, calculate]) button.disabled = false;
  form.addEventListener('submit', event => {event.preventDefault();submitted=true;render({focusError:true,persist:true});});
  form.addEventListener('input', event => {
    if (event.target instanceof HTMLInputElement && numericFields.includes(event.target.name as NumericField)) {
      if (event.isTrusted && ['length','width','area','thickness'].includes(event.target.name)) goals.edit();
      touched.add(event.target.name as NumericField); render({persist:true});
    }
  });
  form.addEventListener('change', event => {
    if (event.target === modeArea || event.target === modeRectangle || event.target === unit) {
      if(event.isTrusted && event.target === unit) goals.edit(); render({persist:true});
    }
  });
  form.addEventListener('focusout', event => {
    if (event.target instanceof HTMLInputElement && numericFields.includes(event.target.name as NumericField) && event.target.value.trim() !== '') { touched.add(event.target.name as NumericField); render(); }
  });
  calculate.addEventListener('click',()=> {submitted=true;render({focusError:true,persist:true});});
  example.addEventListener('click',()=> {goals.example();apply(examples[material]);submitted=false;touched.clear();advanced.open = material !== 'soil';render({persist:true});});
  reset.addEventListener('click',()=> {goals.reset();apply({...EMPTY_QUICK_INPUT});submitted=false;touched.clear();advanced.open=false;
    try {sessionStorage.removeItem(storageKey);} catch { /* still reset on screen */ } storageStatus.textContent='Черновик сброшен. Расчёт локальный.';render();inputValue(form,'length').focus();});
  copy.addEventListener('click', () => {
    if (!value) return;
    const payload = summary(material,value);
    try {
      if (!navigator.clipboard?.writeText) {copyStatus.textContent='Буфер обмена недоступен. Выделите текст результата и скопируйте вручную.';return;}
      void navigator.clipboard.writeText(payload).then(()=>{goals.copy();copyStatus.textContent='Скопировано.';},()=>{copyStatus.textContent='Не удалось скопировать. Проверьте разрешение браузера.';});
    } catch {copyStatus.textContent='Не удалось скопировать. Скопируйте результат вручную.';}
  });
  render();
}
mount();
