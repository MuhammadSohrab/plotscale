import { unitPackRegistry } from "../services/UnitPackRegistry";

export const SQM_PER_SQFT = 0.09290304;
const active = unitPackRegistry.getRuntimeUnits().filter(unit => unit.factorToBase !== null);
const regionNames = typeof Intl.DisplayNames === "function"
  ? new Intl.DisplayNames(["en"], { type: "region" }) : null;

export function asPickerUnit(u) {
  const { countryCode, admin1Code, districtNames = [], districtNotes = {} } = u.jurisdiction?.[0] ?? {};
  const regional = countryCode && countryCode !== "GLOBAL";
  const aliases = [...(u.aliases ?? [])];
  if (regional && /^[A-Z]{2}$/.test(countryCode)) aliases.push(regionNames?.of(countryCode));
  if (u.id === "GUNTERS_CHAIN") aliases.push("Jareeb");
  if (u.id === "GUNTERS_LINK") aliases.push("Kadi");
  return {
    unit_id: u.id, unit_name: u.name, unit_symbol: u.symbol, unit_type: u.dimension,
    factor_to_base: Number(u.factorToBase), country_code: countryCode,
    admin1: admin1Code, region_label: u.system, basis: u.basis,
    aliases: [...aliases, ...districtNames].join(" "), category: regional ? "regional" : "common",
    districts: districtNames, districtNotes, warning: u.warnings?.[0],
  };
}

function mapUnits(dimension) {
  return active.filter(u => u.dimension === dimension).map(asPickerUnit);
}

export const BUILTIN_LENGTH_UNITS = mapUnits("length");
export const BUILTIN_AREA_UNITS = mapUnits("area");

// Summary examples always name the convention used for local measures.
const perSqm = id => 1 / Number(active.find(unit => unit.id === id).factorToBase);
export const SUMMARY_CONVERSIONS = {
  sqft: perSqm("SQFT"), sqm: 1, gaj: perSqm("SQYD"), acre: perSqm("ACRE"),
  hectare: perSqm("HECTARE"), guntha: perSqm("REF_IN_KA_GUNTHA"),
  bigha: perSqm("REF_IN_WB_BIGHA"), katha: perSqm("REF_IN_WB_KATHA"),
};

export function lengthToMeters(value, unit) {
  if (!unit || !unit.factor_to_base) return value;
  return value * unit.factor_to_base;
}

export function sqmToUnit(sqm, unit) {
  if (!unit || !unit.factor_to_base) return sqm;
  return sqm / unit.factor_to_base;
}

export function unitToSqm(value, unit) {
  if (!unit || !unit.factor_to_base) return value;
  return value * unit.factor_to_base;
}

export function convertAreaUnit(value, fromUnit, toUnit) {
  const sqm = unitToSqm(value, fromUnit);
  return sqmToUnit(sqm, toUnit);
}

export function formatValue(value, precision = 4) {
  if (value === null || value === undefined || isNaN(value)) return '—';
  if (value === 0) return '0';
  if (value >= 1000) return Number(value.toFixed(2)).toLocaleString('en-IN');
  if (value >= 1) return Number(value.toFixed(precision)).toString();
  return Number(value.toFixed(6)).toString();
}

export function findUnit(units, unitId) {
  return units.find(u => u.unit_id === unitId || u.id === unitId);
}

export function mergeUnits(dbUnits = [], builtins = []) {
  const dbIds = new Set(dbUnits.map(u => u.unit_id));
  const extras = builtins.filter(b => !dbIds.has(b.unit_id));
  return [...dbUnits, ...extras];
}

export const UNIT_CATEGORY_ORDER = ['Common', 'Regional', 'Combos', 'Other'];

export function getUnitCategory(u) {
  if (u.category) {
    const map = { common: 'Common', regional: 'Regional', combo: 'Combos', other: 'Other' };
    return map[u.category] || 'Other';
  }
  return 'Other';
}

export function sortUnits(units = []) {
  return [...units].sort((a, b) => {
    const ca = getUnitCategory(a), cb = getUnitCategory(b);
    const pa = UNIT_CATEGORY_ORDER.indexOf(ca);
    const pb = UNIT_CATEGORY_ORDER.indexOf(cb);
    if (pa !== pb) return pa - pb;
    return (a.unit_name || a.label || '').localeCompare(b.unit_name || b.label || '');
  });
}

export function groupUnitsByCountry(units = []) {
  const groups = {};
  units.forEach(u => {
    const key = u.country_code || 'GLOBAL';
    if (!groups[key]) groups[key] = [];
    groups[key].push(u);
  });
  return groups;
}
