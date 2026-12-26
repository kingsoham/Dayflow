import { describe, expect, it } from "vitest";
import {
  escapeCsvCell,
  formatShortDate,
  getGreeting,
  safeExternalUrl,
  toLocalIsoDate,
} from "@/lib/utils";

describe("getGreeting", () => {
  it("returns morning before 12:00", () => {
    expect(getGreeting(new Date(2026, 0, 1, 9, 30))).toBe("Good morning");
  });

  it("returns afternoon between 12:00 and 16:59", () => {
    expect(getGreeting(new Date(2026, 0, 1, 14, 0))).toBe("Good afternoon");
  });

  it("returns evening from 17:00 onward", () => {
    expect(getGreeting(new Date(2026, 0, 1, 21, 15))).toBe("Good evening");
  });
});

describe("toLocalIsoDate", () => {
  it("formats local calendar date without UTC shift", () => {
    expect(toLocalIsoDate(new Date(2026, 0, 5, 0, 15))).toBe("2026-01-05");
    expect(toLocalIsoDate(new Date(2026, 11, 25, 23, 59))).toBe("2026-12-25");
  });
});

describe("formatShortDate", () => {
  it("formats YYYY-MM-DD cleanly", () => {
    expect(formatShortDate("2026-12-25")).toBe("Dec 25");
  });

  it("returns empty string for null, undefined, or invalid input", () => {
    expect(formatShortDate(null)).toBe("");
    expect(formatShortDate(undefined)).toBe("");
    expect(formatShortDate("not-a-date")).toBe("");
  });
});

describe("safeExternalUrl", () => {
  it("allows http and https URLs", () => {
    expect(safeExternalUrl("https://github.com/example/repo")).toBe(
      "https://github.com/example/repo"
    );
    expect(safeExternalUrl("http://localhost:3000/docs")).toBe(
      "http://localhost:3000/docs"
    );
  });

  it("blocks javascript, data, vbscript, and invalid URLs", () => {
    expect(safeExternalUrl("javascript:alert(1)")).toBeNull();
    expect(safeExternalUrl("JAVASCRIPT:alert(1)")).toBeNull();
    expect(safeExternalUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(safeExternalUrl("vbscript:msgbox(1)")).toBeNull();
    expect(safeExternalUrl("not a url")).toBeNull();
    expect(safeExternalUrl("")).toBeNull();
    expect(safeExternalUrl(null)).toBeNull();
  });
});

describe("escapeCsvCell", () => {
  it("quotes normal values and escapes embedded quotes", () => {
    expect(escapeCsvCell('Read "Clean Code"')).toBe('"Read ""Clean Code"""');
    expect(escapeCsvCell("Simple task")).toBe('"Simple task"');
  });

  it("neutralizes CSV formula injection prefixes", () => {
    expect(escapeCsvCell("=SUM(A1:A2)")).toBe(`"'=SUM(A1:A2)"`);
    expect(escapeCsvCell("+1+1")).toBe(`"'+1+1"`);
    expect(escapeCsvCell("-100")).toBe(`"'-100"`);
    expect(escapeCsvCell("@cmd")).toBe(`"'@cmd"`);
  });
});
