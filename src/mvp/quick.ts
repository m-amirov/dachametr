import { Exact, ZERO } from '../domain/exact.ts';
import { calculatePlotDetailed, type Material } from '../domain/plot.ts';

export type QuickMode = 'rectangle' | 'area';
export type ThicknessUnit = 'cm' | 'mm';
export interface QuickInput {
  mode: QuickMode;
  length: string;
  width: string;
  area: string;
  thickness: string;
  thicknessUnit: ThicknessUnit;
  reserve: string;
  packageL: string;
  density: string;
}
export const EMPTY_QUICK_INPUT: Readonly<QuickInput> = Object.freeze({
  mode: 'rectangle', length: '', width: '', area: '', thickness: '', thicknessUnit: 'cm', reserve: '0', packageL: '', density: '',
});
export type NumericField = 'length' | 'width' | 'area' | 'thickness' | 'reserve' | 'packageL' | 'density';
export type QuickResult = { ok: false; field: NumericField; message: string } | { ok: true; value: QuickValue };
export interface QuickValue {
  areaM2: string;
  netL: string;
  netM3: string;
  requiredL: string;
  requiredM3: string;
  reserveL: string;
  packages: number | null;
  packageL: string | null;
  purchasedL: string | null;
  purchasedM3: string | null;
  surplusL: string | null;
  requiredMassKg: string | null;
  requiredMassT: string | null;
  purchasedMassKg: string | null;
  purchasedMassT: string | null;
}
const decimal = (n: string) => Exact.decimal(n);
const thousand = decimal('1000');
const m3 = (litres: string) => decimal(litres).divide(thousand).toString();
const nullableM3 = (n: string | null) => n === null ? null : m3(n);
const THICK_LIMIT_CM = decimal('1000');
class FieldError extends Error {
  readonly field: NumericField;
  constructor(field: NumericField, message: string) { super(message); this.field = field; }
}
function parse(raw: string, field: NumericField, maximum: string, options: { optional?: boolean; zero?: boolean } = {}): Exact | null {
  const value = typeof raw === 'string' ? raw.trim() : '';
  const max = decimal(maximum);
  if (!value) {
    if (options.optional) return null;
    throw new FieldError(field, 'Укажите значение.');
  }
  if (value.length > 32 || !/^\d+(?:[.,]\d+)?$/.test(value) || (value.split(/[.,]/)[1]?.length ?? 0) > 12) {
    throw new FieldError(field, 'Введите число, например 2,5 (до 12 знаков после запятой).');
  }
  const exact = decimal(value.replace(',', '.'));
  if ((options.zero ? exact.compare(ZERO) < 0 : exact.compare(ZERO) <= 0) || exact.compare(max) > 0) {
    throw new FieldError(field, `Допустимо ${options.zero ? 'от 0' : 'больше 0'} до ${maximum}.`);
  }
  return exact;
}
function required(raw: string, field: NumericField, maximum: string): Exact {
  const value = parse(raw, field, maximum);
  if (value === null) throw new FieldError(field, 'Укажите значение.');
  return value;
}

/** One material in one measured zone. The existing domain defines all quantities,
 * grouping and purchase rounding. No geometry, density or reserve is invented. */
export function calculateQuick(material: Material, input: QuickInput): QuickResult {
  try {
    const length = input.mode === 'area' ? required(input.area, 'area', '100000') : required(input.length, 'length', '1000');
    const width = input.mode === 'area' ? decimal('1') : required(input.width, 'width', '1000');
    const enteredThickness = required(input.thickness, 'thickness', input.thicknessUnit === 'mm' ? '10000' : '1000');
    const cm = input.thicknessUnit === 'mm' ? enteredThickness.divide(decimal('10')) : enteredThickness;
    const cmText = cm.toString();
    if (cm.compare(THICK_LIMIT_CM) > 0 || (cmText.split('.')[1]?.length ?? 0) > 12) throw new FieldError('thickness', 'Толщина слишком точная или выходит за допустимый диапазон.');
    const reserve = parse(input.reserve, 'reserve', '100', { optional: true, zero: true }) ?? ZERO;
    const pack = parse(input.packageL, 'packageL', '1000000000', { optional: true });
    const density = parse(input.density, 'density', '100000', { optional: true });
    const result = calculatePlotDetailed({
      plot: { length_m: length.toString(), width_m: width.toString() },
      zones: [{ id: 'quick-zone', length_m: length.toString(), width_m: width.toString(), layers: [{
        id: 'quick-layer', material, material_spec_id: 'quick-material', material_spec_label: material,
        thickness_cm: cmText, reserve_percent: reserve.toString(), package_l: pack?.toString() ?? null, density_kg_m3: density?.toString() ?? null,
      }] }],
    });
    if (!result.ok) {
      const field = result.error.code === 'package_count_overflow' ? 'packageL' : 'thickness';
      return { ok: false, field, message: 'Расчёт выходит за допустимый диапазон. Проверьте значения.' };
    }
    const row = result.value.bom[0];
    if (!row) throw new Error('Empty BOM for quick calculation');
    return { ok: true, value: {
      areaM2: result.value.plot_area_m2, netL: row.net_l, netM3: m3(row.net_l),
      requiredL: row.purchase_l, requiredM3: m3(row.purchase_l), reserveL: decimal(row.purchase_l).subtract(decimal(row.net_l)).toString(),
      packages: row.packages, packageL: row.package_l, purchasedL: row.packed_volume_l, purchasedM3: nullableM3(row.packed_volume_l), surplusL: row.surplus_l,
      requiredMassKg: row.mass_required_kg, requiredMassT: nullableM3(row.mass_required_kg), purchasedMassKg: row.mass_purchased_kg, purchasedMassT: nullableM3(row.mass_purchased_kg),
    } };
  } catch (error) {
    if (error instanceof FieldError) return { ok: false, field: error.field, message: error.message };
    throw error;
  }
}
