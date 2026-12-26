import { describe, it, expect } from "vitest";
import Decimal from "decimal.js";
import { unitEngine } from "./UnitEngine";
import { unitPackRegistry } from "./UnitPackRegistry";
import { BUILTIN_AREA_UNITS, BUILTIN_LENGTH_UNITS } from "../lib/unitConversion";

const pack = unitPackRegistry.getPack("regional_references").data;
const convert = (fromUnitId, toUnitId, value = 1) =>
  unitEngine.convertExact({ fromUnitId, toUnitId, value }, { entitlementContext: { isGuest: true } });

describe("Documented regional conversion factors", () => {
  it("has unique IDs and uses the cited basis in both pickers and the converter", () => {
    const all = [...BUILTIN_AREA_UNITS, ...BUILTIN_LENGTH_UNITS];
    expect(new Set(all.map(u => u.unit_id)).size).toBe(all.length);
    const base = { m: "METER", "m²": "SQM", "ft²": "SQFT", "yd²": "SQYD", ft: "FOOT", in: "INCH", ac: "ACRE" };
    for (const u of pack.variants) {
      const [value, symbol] = u.basis.split(" ");
      const [n, d = "1"] = value.split("/");
      expect(pack.sources.find(s => s.id === u.sourceId)?.url).toMatch(/^https:\/\//);
      const result = new Decimal(convert(u.id, base[symbol], d));
      expect(result.minus(n).abs().lt("1e-27"), u.name).toBe(true);
      expect(all.find(a => a.unit_id === u.id && a.unit_type === u.dimension)?.factor_to_base).toBe(Number(u.factorToBase));
    }
  });
  it("distinguishes district records, rounded tables and settlement standards", () => {
    const sikar = BUILTIN_AREA_UNITS.filter(u => u.districts?.includes("Sikar") && u.unit_name.startsWith("Bigha"));
    expect(sikar.map(u => u.districtNotes.Sikar).sort()).toEqual(["Jaipur", "Thikana Sikar"]);
    expect(convert("REF_IN_RJ_BIGHA110", "SQFT")).toBe("12100");
    expect(convert("REF_IN_HP_BIGHA400", "SQM")).toBe("809.288704");
    expect(convert("REF_IN_HP_BIGHA56", "SQFT")).toBe("8712");
    expect(convert("REF_IN_HP_BIGHA54", "SQFT")).toBe("8100");
    expect(convert("REF_IN_BR_KATTHA", "SQFT")).toBe("1361.25");
    expect(convert("REF_IN_PB_BIGHA99", "REF_IN_PB_BISWA99")).toBe("20");
    expect(convert("REF_IN_HR_KANAL", "REF_IN_HR_MARLA")).toBe("20");
    expect(convert("REF_IN_CH_KANAL", "REF_IN_CH_MARLA")).toBe("20");
    expect(convert("REF_IN_CH_MARLA", "SQFT")).toBe("225");
    expect(convert("REF_IN_HP_KANAL66", "SQFT")).toBe("5445");
    expect(convert("REF_IN_UP_BIGHA_VAR", "SQFT")).toBe("28224");
    expect(convert("REF_IN_UP_BIGHA_AGR", "SQYD")).toBe("2756.25");
    expect(convert("REF_IN_BR_RASHI", "REF_IN_BR_LAGGA")).toBe("20");
    expect(convert("REF_IN_TN_KANI", "REF_IN_TN_GROUND")).toBe("24");
    expect(convert("REF_IN_DANDA", "REF_IN_ANGULA")).toBe("96");
    expect(convert("REF_IN_RAJJU", "REF_IN_DANDA")).toBe("8");
    expect(convert("REF_CY_DONUM", "REF_CY_EVLECK")).toBe("4");
    expect(convert("REF_SE_TUNN", "REF_SE_KAPP")).toBe("32");
  });
  it("keeps local conventions separate", () => {
    expect(convert("REF_IN_AS_BIGHA", "REF_IN_AS_KATHA")).toBe("5");
    expect(convert("REF_IN_AS_KATHA", "REF_IN_AS_LESSA")).toBe("20");
    expect(convert("REF_IN_WB_BIGHA", "REF_IN_WB_KATHA")).toBe("20");
    expect(convert("REF_NP_BIGHA", "REF_NP_DHUR")).toBe("400");
    expect(convert("REF_PK_PB_MARLA25", "SQFT")).toBe("225");
    expect(convert("REF_PK_PB_MARLA30", "SQFT")).toBe("272.25");
    expect(convert("REF_IN_PB_KARAM66", "INCH")).toBe("66");
    expect(convert("REF_IN_PB_KARAM60", "INCH")).toBe("60");
    expect(() => unitEngine.resolveUnit("Bigha")).toThrow();
    expect(() => convert("REF_TH_WA", "REF_TH_SQWA")).toThrow();
  });
});
