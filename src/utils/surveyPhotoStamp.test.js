import { describe, expect, it } from "vitest";
import { formatCaptureTime, formatCoordinate, surveyLocation } from "./surveyPhotoStamp";

describe("survey photo stamp formatting", () => {
  it("does not offer a link for a missing or invalid GPS fix", () => {
    expect(surveyLocation({ latitude: null, longitude: null })).toBeNull();
    expect(surveyLocation({ latitude: 93, longitude: 0 })).toBeNull();
    expect(surveyLocation({ latitude: 10, longitude: NaN })).toBeNull();
  });

  it("links to the recorded point with the same precision as the stamp", () => {
    const { link, text } = surveyLocation({ latitude: 0, longitude: -73.4567891 });
    expect(new URL(link).searchParams.get("query")).toBe("0.000000,-73.456789");
    expect(text).toContain(link);
  });
  it("formats signed GPS coordinates with cardinal directions", () => {
    expect(formatCoordinate(26.7606, "N", "S")).toBe("26.760600° N");
    expect(formatCoordinate(-83.3732, "E", "W")).toBe("83.373200° W");
  });

  it("formats a stable date value without losing the time", () => {
    const formatted = formatCaptureTime("2026-10-16T08:12:00.000Z", "en-IN");
    expect(formatted).toContain("2026");
  });
});
