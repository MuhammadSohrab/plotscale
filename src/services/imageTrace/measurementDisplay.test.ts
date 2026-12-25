import { describe, expect, it } from "vitest";
import { interiorAngles, signedArea } from "./sketch-solver";
import { BUILTIN_AREA_UNITS, SQM_PER_SQFT, sqmToUnit } from "../../lib/unitConversion";

describe("Measurement display", () => {
  const plot = [{ x: 80, y: 244 }, { x: 277, y: 271 }, { x: 245, y: 480 }, { x: 90, y: 445 }];
  it("keeps unrounded triangle areas consistent with the four-corner drawing", () => {
    const [a,b,c,d] = plot;
    const scale = 20;
    const total = Math.abs(signedArea(plot)) / scale ** 2;
    const parts = [ [a,b,c], [a,c,d] ].map(points => Math.abs(signedArea(points)) / scale ** 2);
    expect(total.toFixed(2)).toBe("91.05");
    expect(parts[0] + parts[1]).toBeCloseTo(total, 10);
  });
  it("reports interior angles for either drawing direction", () => {
    const angles = interiorAngles(plot);
    expect(angles).toEqual([79.3, 89.1, 86, 105.6]);
    expect(interiorAngles([...plot].reverse()).reverse()).toEqual(angles);
  });
  it("keeps a concave corner reflex", () => {
    const concave = [{x:0,y:0},{x:4,y:0},{x:1,y:1},{x:0,y:4}];
    expect(interiorAngles(concave)[2]).toBeGreaterThan(180);
    expect(interiorAngles(concave.reverse())[1]).toBeGreaterThan(180);
  });
  it("uses the same square foot in the map conversions and plot dialogs", () => {
    const foot = BUILTIN_AREA_UNITS.find(unit => unit.unit_id === "SQFT");
    expect(SQM_PER_SQFT).toBeCloseTo(0.3048 ** 2, 12);
    expect(sqmToUnit(2059.55, foot).toFixed(2)).toBe((2059.55 / SQM_PER_SQFT).toFixed(2));
  });
});
